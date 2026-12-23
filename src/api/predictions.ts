import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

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
  // Its sport, for the slide to buy's ball and ground: "football" is the world's game.
  sport?: PredictionSport | null;
  // On the market page: its event with every option in it, likeliest first (a league's teams).
  event?: { eventId: string; title: string; markets: PredictionMarket[] } | null;
};
export type PredictionSport = 'basketball' | 'football' | 'american-football';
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
// Answers are kept per request for this run, so a topic never shows another topic's list, a topic
// opened before shows at once, and two screens asking for the same list share one request.
type Listing = { markets: PredictionMarket[]; events: PredictionEvent[] | null };
// Each list's state is replaced whole and announced, and screens subscribe to it. The React Compiler
// remembers what a render reads from a plain Map, so a list that landed later was never drawn: Football
// and every search spun until you left and came back (2026-12-22).
type ListingState = { at: number; value: Listing | null; error: string | null; loading: boolean };
const NO_LISTING: ListingState = { at: 0, value: null, error: null, loading: false };
const listings = new Map<string, ListingState>();
const listingRuns = new Map<string, { at: number; run: Promise<void> }>();
const listingListeners = new Set<() => void>();
function subscribeListings(listener: () => void) {
  listingListeners.add(listener);
  return () => { listingListeners.delete(listener); };
}
function setListing(path: string, change: Partial<ListingState>) {
  listings.set(path, { ...(listings.get(path) ?? NO_LISTING), ...change });
  listingListeners.forEach((listener) => listener());
}
// A request older than this isn't joined; a fresh one starts (it should have answered by now).
const LISTING_STUCK_MS = 25_000;
// The whole load, sign-in token included, gives up after this, so a spinner always ends.
const LISTING_DEADLINE_MS = 30_000;
const LISTING_FRESH_MS = 60_000;
const listingPath = (query: string, topic: string, country: string | null) =>
  '/v1/predictions/markets?q=' + encodeURIComponent(query.trim()) + '&topic=' + encodeURIComponent(topic)
  + (country ? '&country=' + encodeURIComponent(country) : '');
function loadListing(path: string, token: () => Promise<string | null>, force = false): Promise<void> {
  const kept = listings.get(path);
  if (!force && kept?.value && Date.now() - kept.at < LISTING_FRESH_MS) return Promise.resolve();
  const running = listingRuns.get(path);
  if (running && !force && Date.now() - running.at < LISTING_STUCK_MS) return running.run;
  const entry = { at: Date.now() } as { at: number; run: Promise<void> };
  entry.run = (async () => {
    try {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const deadline = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Markets are taking too long. Try again.')), LISTING_DEADLINE_MS);
      });
      const data = await Promise.race([
        (async () => engineGet<{ markets: PredictionMarket[]; events?: PredictionEvent[] }>(path, await token(), { timeoutMs: 20_000, retries: 1 }))(),
        deadline,
      ]).finally(() => clearTimeout(timer));
      setListing(path, { at: Date.now(), value: { markets: data.markets, events: data.events ?? null }, error: null,
        ...(listingRuns.get(path) === entry ? { loading: false } : {}) });
    } catch (e) {
      // A newer try is running: this one's error isn't shown.
      if (listingRuns.get(path) === entry) setListing(path, { error: e instanceof Error ? e.message : 'Markets could not load.', loading: false });
    } finally { if (listingRuns.get(path) === entry) listingRuns.delete(path); }
  })();
  listingRuns.set(path, entry);
  // A new try isn't shown as the last one's error while it runs.
  setListing(path, { error: null, loading: true });
  return entry.run;
}
// `enabled` false: nothing is asked (For you is showing, and its own feed is what's on the screen).
export function usePredictionMarkets(query: string, topic = '', country: string | null = null, enabled = true) {
  const { authenticated, getAccessToken } = useAtlasAuth();
  const path = listingPath(query, topic, country);
  const state = useSyncExternalStore(subscribeListings, () => listings.get(path) ?? NO_LISTING, () => NO_LISTING);
  const token = useRef(getAccessToken);
  useEffect(() => { token.current = getAccessToken; });
  useEffect(() => {
    if (!authenticated || !enabled) return;
    let active = true;
    // A list that failed the first time (Polymarket's football list is large and slow when nobody
    // asked for it lately) is asked once more by itself before the error shows.
    const timer = setTimeout(() => {
      void loadListing(path, () => token.current())
        .then(() => (active && !listings.get(path)?.value ? loadListing(path, () => token.current(), true) : undefined));
    }, query ? 500 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [authenticated, enabled, path, query]);
  const { value } = state;
  const error = value ? null : state.error;
  return {
    markets: value?.markets ?? null,
    events: value?.events ?? null,
    error,
    loading: state.loading || (!value && !error),
    reload: () => { void loadListing(path, () => token.current(), true); },
  };
}
// Loads the first topic chips' lists quietly, one at a time, once For you is on the screen, so tapping
// one shows its list at once. Only a few: every list is megabytes for the engine to read, and reading
// them all at once made the one actually tapped wait.
export function usePrefetchTopics(topics: string[], country: string | null, ready: boolean) {
  const { authenticated, getAccessToken } = useAtlasAuth();
  const token = useRef(getAccessToken);
  useEffect(() => { token.current = getAccessToken; });
  const key = topics.join(',');
  useEffect(() => {
    if (!authenticated || !ready) return;
    let active = true;
    const queue = key.split(',').filter(Boolean);
    const next = (): Promise<void> => {
      const topic = queue.shift();
      return active && topic ? loadListing(listingPath('', topic, country), () => token.current()).then(next) : Promise.resolve();
    };
    const timer = setTimeout(() => { void next(); }, 500);
    return () => { active = false; clearTimeout(timer); };
  }, [authenticated, key, country, ready]);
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

// A shared bet card: its short link, and the sharer's @handle shown on it.
export async function createPredictionShare(token: string | null, marketId: string, tokenId: string, backed: boolean) {
  return enginePost<{ code: string; url: string; handle: string | null }>('/v1/prediction-shares', token, { marketId, tokenId, backed }, { timeoutMs: 20_000 });
}
// What a shared card says, as it was when shared: anyone can open its link.
export type SharedBet = {
  code: string; url: string; marketId: string; tokenId: string; question: string; outcome: string; probability: string;
  iconUrl: string | null; endDate: string | null; handle: string | null; points: number[];
  // Whether the sharer held this side when they shared it.
  backed?: boolean;
};
export function useSharedBet(code: string) {
  const [bet, setBet] = useState<SharedBet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const valid = /^[A-Za-z0-9_-]{8}$/.test(code);
  useEffect(() => {
    if (!valid) return;
    let live = true;
    engineGet<SharedBet>('/v1/prediction-shares/' + encodeURIComponent(code), null, { auth: false, timeoutMs: 20_000 })
      .then((b) => { if (live) setBet(b); }, (e) => { if (live) setError(e instanceof Error ? e.message : 'This bet could not load.'); });
    return () => { live = false; };
  }, [code, valid]);
  return { bet, error: valid ? error : "This bet isn't on Atlas." };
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
