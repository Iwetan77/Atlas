import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { engineGet, enginePost, SAFE_TO_REPLAY } from '@/api/client';
import type { ExecutionPlan, Money } from '@/api/contract';
import { useAtlasAuth } from '@/auth/context';

export type PredictionOutcome = { label: string; tokenId: string; probability: string };
export type PredictionMarket = {
  marketId: string; question: string; description: string; conditionId: string;
  outcomes: PredictionOutcome[]; iconUrl: string | null; endDate: string | null;
  volumeUsd: string; tradeable: boolean; closed: boolean; negRisk: boolean;
  // The short name inside its event: a team, "Draw", a price ("↑ 70,000").
  label?: string | null;
  // On the market page: its event with every option in it, likeliest first (a league's teams).
  event?: { eventId: string; title: string; markets: PredictionMarket[] } | null;
};
export type PredictionTopic = 'africa' | 'football' | 'crypto' | 'economy' | 'esports' | 'us' | 'tech' | 'culture' | 'world' | 'other';
// A whole event (a match, Bitcoin's December price) with its main markets, as For you ranks them.
export type PredictionEvent = {
  eventId: string; title: string; topic: PredictionTopic; iconUrl: string | null; endDate: string | null;
  volumeUsd: string; marketCount: number; markets: PredictionMarket[];
};
export type PredictionPosition = {
  positionId: string; tokenId: string; marketId: string; conditionId: string; question: string;
  outcome: string; shares: string; value: Money; pnl: Money; redeemable: boolean; iconUrl: string | null;
};
export type PredictionAccount = { wallet: string; cash: Money; cashUnits: string; deployed: boolean; positions: PredictionPosition[] };
export type PredictionQuote = {
  quoteId: string; marketId: string | null; tokenId: string | null; side: 'buy' | 'sell' | 'withdraw' | 'redeem';
  question: string; outcome: string | null; shares: string | null; pay: Money; receive: Money;
  potentialPayout: Money | null; price: Money; fee: Money; gasReserve: Money; expiresAtUnixMs: number;
};
export type PredictionAvailability = { configured: boolean; serverAllowed: boolean; deviceSubmission?: boolean; deviceAllowed?: boolean; serviceCountry?: string | null; blockedBy?: 'service_region' | 'builder_setup' | null; reason: string | null };
type Token = () => Promise<string | null>;

// Check the user's own connection too. A server in an allowed country cannot override a blocked user.
export async function predictionGeo(): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch('https://polymarket.com/api/geoblock', { signal: controller.signal });
    if (!response.ok) throw new Error('Prediction availability could not be checked. Try again.');
    const body = await response.json();
    if (typeof body.blocked !== 'boolean') throw new Error('Prediction availability could not be checked.');
    return !body.blocked;
  } finally { clearTimeout(timeout); }
}

// A search (`query`), a topic (Polymarket's tag, ranked for `country`), or neither: today's busiest.
// Each answer belongs to its own request: switching topics shows a spinner, never the last topic's
// list. Topics loaded this run show at once when picked again, and refresh after a minute.
type Listing = { markets: PredictionMarket[]; events: PredictionEvent[] | null };
const listings = new Map<string, { at: number; value: Listing }>();
const LISTING_FRESH_MS = 60_000;
export function usePredictionMarkets(query: string, topic = '', country: string | null = null) {
  const { authenticated, getAccessToken } = useAtlasAuth();
  const path = '/v1/predictions/markets?q=' + encodeURIComponent(query.trim()) + '&topic=' + encodeURIComponent(topic)
    + (country ? '&country=' + encodeURIComponent(country) : '');
  const [answer, setAnswer] = useState<{ path: string; value: Listing } | null>(null);
  const [failed, setFailed] = useState<{ path: string; message: string } | null>(null);
  const [fetching, setFetching] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const value = answer?.path === path ? answer.value : listings.get(path)?.value ?? null;
  const error = failed?.path === path && !value ? failed.message : null;
  useEffect(() => {
    if (!authenticated) return;
    const kept = listings.get(path);
    if (kept && refresh === 0 && Date.now() - kept.at < LISTING_FRESH_MS) return;
    let active = true;
    const timer = setTimeout(async () => {
      setFetching(path);
      try {
        const data = await engineGet<{ markets: PredictionMarket[]; events?: PredictionEvent[] }>(path, await getAccessToken(), { timeoutMs: 20_000 });
        const fresh = { markets: data.markets, events: data.events ?? null };
        listings.set(path, { at: Date.now(), value: fresh });
        if (active) { setAnswer({ path, value: fresh }); setFailed(null); }
      } catch (e) { if (active) setFailed({ path, message: e instanceof Error ? e.message : 'Markets could not load.' }); }
      finally { if (active) setFetching(null); }
    }, query ? 350 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [authenticated, getAccessToken, path, query, refresh]);
  return {
    markets: value?.markets ?? null,
    events: value?.events ?? null,
    error,
    loading: fetching === path || (!value && !error),
    reload: () => setRefresh((v) => v + 1),
  };
}
// For you: open events ranked for the user's country (football and home politics first in Lagos).
// The last feed is kept on the device, so For you shows at once and refreshes underneath; an error
// only counts when there's nothing to show.
const FEED_KEY = (country: string | null) => `atlas.predictions.feed.v1:${country ?? 'any'}`;
export function usePredictionFeed(country: string | null, enabled: boolean) {
  const { authenticated, getAccessToken } = useAtlasAuth();
  const [events, setEvents] = useState<PredictionEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!authenticated || !enabled) return;
    let active = true;
    let fresh = false;
    let kept = false;
    AsyncStorage.getItem(FEED_KEY(country)).then((raw) => {
      if (!active || fresh || !raw) return;
      try { const held = JSON.parse(raw) as PredictionEvent[]; if (Array.isArray(held) && held.length) { kept = true; setEvents(held); } } catch { /* refetch below */ }
    }).catch(() => {});
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await engineGet<{ events: PredictionEvent[] }>(
          '/v1/predictions/feed' + (country ? '?country=' + encodeURIComponent(country) : ''), await getAccessToken(), { timeoutMs: 20_000 });
        fresh = true;
        if (active) { setEvents(data.events); setError(null); }
        AsyncStorage.setItem(FEED_KEY(country), JSON.stringify(data.events)).catch(() => {});
      } catch (e) { if (active && !kept) setError(e instanceof Error ? e.message : 'Markets could not load.'); }
      finally { if (active) setLoading(false); }
    }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [authenticated, getAccessToken, country, enabled, refresh]);
  return { events, error, loading, reload: () => setRefresh((v) => v + 1) };
}
export async function predictionQuote(token: Token, input: {
  side: 'buy' | 'sell' | 'withdraw' | 'redeem'; marketId?: string; tokenId?: string; shares?: string;
  amount: Money; from?: 'base' | 'solana';
}): Promise<PredictionQuote> {
  const geoAllowed = await predictionGeo();
  if (!geoAllowed) throw new Error('Predictions trading is not available in your location.');
  return enginePost('/v1/predictions/quotes', await token(), { ...input, geoAllowed, deviceSubmission: true }, SAFE_TO_REPLAY);
}
export async function executePrediction(token: Token, id: string): Promise<ExecutionPlan> {
  if (!await predictionGeo()) throw new Error('Predictions trading is not available in your location.');
  return enginePost('/v1/predictions/quotes/' + encodeURIComponent(id) + '/execute', await token(), {}, SAFE_TO_REPLAY);
}
export function usePredictionAccount(currency: string) {
  const { authenticated, getAccessToken } = useAtlasAuth();
  const [account, setAccount] = useState<PredictionAccount | null>(null);
  const [availability, setAvailability] = useState<PredictionAvailability | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    if (!authenticated) return;
    try {
    const token = await getAccessToken();
    const [a, ready, location] = await Promise.allSettled([
      engineGet<PredictionAccount>('/v1/predictions/account?currency=' + currency, token, { timeoutMs: 20_000 }),
      engineGet<PredictionAvailability>('/v1/predictions/availability', token, { timeoutMs: 15_000 }),
      predictionGeo(),
    ]);
    if (a.status === 'fulfilled') { setAccount(a.value); setError(null); }
    else setError(a.reason instanceof Error ? a.reason.message : 'Predictions balance unavailable.');
    if (ready.status === 'fulfilled') {
      const deviceAllowed = location.status === 'fulfilled' && location.value;
      const reason = !ready.value.configured ? 'Atlas Predictions is waiting for its trading credentials.'
        : !ready.value.deviceSubmission ? 'Update Atlas to trade Predictions from your device.'
        : location.status === 'rejected' ? 'Your trading location could not be checked. Pull to refresh.'
        : !deviceAllowed ? 'Predictions trading is not available from your device connection.' : null;
      setAvailability({ ...ready.value, deviceAllowed, reason });
    }
    else setAvailability({ configured: false, serverAllowed: false, reason: 'Trading availability could not be checked. Pull to refresh.' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign in again to load Predictions.');
      setAvailability({ configured: false, serverAllowed: false, reason: 'Trading availability could not be checked. Pull to refresh.' });
    }
  }, [authenticated, getAccessToken, currency]);
  useEffect(() => { const timer = setTimeout(() => { reload(); }, 0); return () => clearTimeout(timer); }, [reload]);
  return { account, availability, error, reload };
}

// Comments on a market, signed with each writer's @handle. GET pages newest first (30 at a time);
// POST needs the user's own handle; only your own can be deleted.
export type PredictionComment = { id: string; handle: string; body: string; createdAtUnixMs: number; mine: boolean };
export async function marketComments(token: Token, marketId: string, before?: number): Promise<{ comments: PredictionComment[]; nextBefore: number | null }> {
  return engineGet('/v1/predictions/markets/' + encodeURIComponent(marketId) + '/comments' + (before ? '?before=' + before : ''), await token());
}
export async function postComment(token: Token, marketId: string, body: string): Promise<PredictionComment> {
  return enginePost('/v1/predictions/markets/' + encodeURIComponent(marketId) + '/comments', await token(), { body });
}
export async function deleteComment(token: Token, id: string): Promise<void> {
  await enginePost('/v1/predictions/comments/' + encodeURIComponent(id) + '/delete', await token(), {}, SAFE_TO_REPLAY);
}

export type PredictionChartRange = '1D' | '1W' | '1M' | 'ALL';
export type PredictionChartData = {
  marketId: string; range: PredictionChartRange;
  series: { tokenId: string; label: string; points: [number, number][] }[];
};
export function usePredictionChart(marketId: string, range: PredictionChartRange) {
  const { authenticated, getAccessToken } = useAtlasAuth();
  const [answer, setAnswer] = useState<PredictionChartData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!authenticated || !marketId) return;
    let live = true;
    const load = async () => {
      setLoading(true);
      try {
        const next = await engineGet<PredictionChartData>(
          '/v1/predictions/markets/' + encodeURIComponent(marketId) + '/chart?range=' + range,
          await getAccessToken(), { timeoutMs: 20_000 });
        if (live) { setAnswer(next); setError(null); }
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : 'Chart could not load.');
      } finally { if (live) setLoading(false); }
    };
    void load();
    const timer = setInterval(load, 60_000);
    return () => { live = false; clearInterval(timer); };
  }, [authenticated, getAccessToken, marketId, range]);
  const chart = answer?.marketId === marketId && answer.range === range ? answer : null;
  return { chart, loading: loading || (!chart && !error), error };
}
