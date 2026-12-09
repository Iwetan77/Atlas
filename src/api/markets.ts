import { useCallback, useEffect, useRef, useState } from 'react';

import { engineGet, enginePost, EngineTimeout, SAFE_TO_REPLAY } from '@/api/client';
import type {
  AssetCategory,
  AssetChart,
  AssetStats,
  AssetsResponse,
  ChartRange,
  ExecutionPlan,
  MarketAsset,
  Quote,
  QuoteRequest,
} from '@/api/contract';
import { errorMessage, useAtlasAuth } from '@/auth/context';
import { useSettings } from '@/settings/context';
import { createReadCache } from '@/api/read-cache';

type Token = () => Promise<string | null>;

// How long a search may take before it's called slow (the engine answers within a few seconds, leaving
// out any source that's slow).
const SEARCH_TIMEOUT_MS = 15_000;
// Cold catalog/price refreshes can legitimately outlive a search. Keep them bounded
// without declaring the list failed before its server-side deadline.
const LIST_TIMEOUT_MS = 35_000;
const assetReads = createReadCache<AssetsResponse>(10_000, 48, value => value.searchComplete !== false);

export function useAssets(category: AssetCategory, query: string) {
  const { getAccessToken, userId } = useAtlasAuth();
  const { displayCurrency } = useSettings();
  const [assets, setAssets] = useState<MarketAsset[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [incomplete, setIncomplete] = useState(false);
  // A search's second part (other chains, Base coins by name) is still on its way.
  const [more, setMore] = useState(false);
  const search = query.trim();
  const key = JSON.stringify([userId, displayCurrency, category, search]);
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Only the latest request may update the list: a slow answer for "bon" never replaces "bonk".
  const latest = useRef(0);

  const cancel = useCallback(() => {
    if (debounce.current !== null) clearTimeout(debounce.current);
    debounce.current = null;
    latest.current++;
  }, []);

  const load = useCallback(async (refresh = false) => {
    // Submitting with the keyboard cancels the pending automatic search.
    cancel();
    const ticket = latest.current;
    const stale = () => ticket !== latest.current;
    setLoading(true);
    setError(null);
    setMore(false);
    const url = (part?: 'listed' | 'other') => {
      const params = new URLSearchParams({ currency: displayCurrency, category });
      if (search) params.set('q', search);
      if (part) params.set('part', part);
      return `/v1/assets?${params}`;
    };
    try {
      const token = await getAccessToken();
      if (stale()) return;
      const read = (part?: 'listed' | 'other', fresh = refresh) => {
        const path = url(part);
        return assetReads.read(JSON.stringify([userId, path]),
          () => engineGet<AssetsResponse>(path, token, { timeoutMs: search ? SEARCH_TIMEOUT_MS : LIST_TIMEOUT_MS }),
          fresh);
      };
      if (!search) {
        const res = await read();
        if (stale()) return;
        setAssets(res.assets);
        setIncomplete(false);
        return;
      }
      // A search answers in two parts: Atlas's own coins show as soon as they're found, and other
      // chains (and Base coins by name) join the list when they arrive.
      const other = () =>
        read('other').catch((e: unknown) => e as Error);
      const pending = other();
      setMore(true);
      let listed: MarketAsset[] = [];
      let listedError: unknown = null;
      try {
        listed = (await read('listed')).assets;
      } catch (e) {
        listedError = e;
      }
      if (stale()) return;
      setAssets(listed);
      setSettledKey(key);
      setLoading(false);
      let rest = await pending;
      if (stale()) return;
      // A chain that was slow to answer is asked again quietly (twice at most), so a search
      // fills in on its own instead of asking you to try again.
      for (const wait of [750, 2000]) {
        if (!(rest instanceof Error) && rest.searchComplete !== false) break;
        await new Promise((resolve) => setTimeout(resolve, wait));
        if (stale()) return;
        const again = await read('other', true).catch((e: unknown) => e as Error);
        if (stale()) return;
        if (!(again instanceof Error) || rest instanceof Error) rest = again;
      }
      const found = rest instanceof Error ? [] : rest.assets.filter((a) => !listed.some((l) => l.assetId === a.assetId));
      const all = [...listed, ...found];
      setAssets(all);
      setIncomplete(rest instanceof Error || rest.searchComplete === false);
      // Atlas's own list answered and nothing matched: that's no results, even when another chain
      // was too slow to say (the page offers to look again). Only a failed main list is an error.
      if (all.length === 0 && listedError) {
        setError(listedError instanceof EngineTimeout ? 'Search is taking too long. Try again.' : errorMessage(listedError));
      }
    } catch (e) {
      if (stale()) return;
      setError(e instanceof EngineTimeout ? 'Search is taking too long. Try again.' : errorMessage(e));
    } finally {
      if (!stale()) {
        setSettledKey(key);
        setLoading(false);
        setMore(false);
      }
    }
  }, [getAccessToken, userId, displayCurrency, category, search, key, cancel]);

  useEffect(() => {
    // Typing shouldn't fire a request per keystroke; the keyboard's Search key runs it at once.
    debounce.current = setTimeout(() => void load(), search ? 350 : 0);
    // Retire the old request as soon as typing changes, before the next debounce fires.
    return cancel;
  }, [load, search, cancel]);

  const current = settledKey === key;
  return {
    assets: current ? assets : null,
    error: current ? error : null,
    loading: loading || !current,
    incomplete: current && incomplete,
    searchingMore: current && more,
    reload: () => load(true),
  };
}

// Switching range can keep this asset's last chart; another asset or currency must never reuse it.
export function useAssetChart(assetId: string, range: ChartRange) {
  const { getAccessToken } = useAtlasAuth();
  const { displayCurrency } = useSettings();
  const [chart, setChart] = useState<AssetChart | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const key = `${assetId}:${range}:${displayCurrency}`;

  useEffect(() => {
    let live = true;
    getAccessToken()
      .then((token) =>
        engineGet<AssetChart>(
          `/v1/assets/${encodeURIComponent(assetId)}/chart?range=${range}&currency=${displayCurrency}`,
          token,
          { timeoutMs: 60_000 },
        ),
      )
      .then(
        (next) => live && setChart(next),
        (e) => live && setError({ key, message: errorMessage(e) }),
      );
    return () => {
      live = false;
    };
  }, [assetId, range, displayCurrency, getAccessToken, key]);

  const sameAsset = chart?.assetId === assetId && chart.currency === displayCurrency ? chart : null;
  const current = sameAsset?.range === range ? sameAsset : null;
  return { chart: current ?? sameAsset, loading: !current && error?.key !== key, error: error?.key === key ? error.message : null };
}

// Optional display data is independent of quotes and is refreshed while this asset is open.
export function useAssetStats(assetId: string) {
  const { getAccessToken } = useAtlasAuth();
  const { displayCurrency } = useSettings();
  const key = JSON.stringify([assetId, displayCurrency]);
  const [answer, setAnswer] = useState<{ key: string; stats: AssetStats | null } | null>(null);
  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const token = await getAccessToken();
        if (!live) return;
        const stats = await engineGet<AssetStats>(
          '/v1/assets/' + encodeURIComponent(assetId) + '/stats?currency=' + displayCurrency, token,
          { timeoutMs: 10_000 },
        );
        if (live && stats.assetId === assetId) {
          const sameCurrency = [stats.marketCap, stats.volume24h, stats.liquidity]
            .every(value => !value || value.currency === displayCurrency);
          setAnswer({ key, stats: sameCurrency ? stats : null });
        }
      } catch { if (live) setAnswer({ key, stats: null }); }
    };
    void load();
    const timer = setInterval(load, 60_000);
    return () => { live = false; clearInterval(timer); };
  }, [assetId, displayCurrency, getAccessToken, key]);
  return { stats: answer?.key === key ? answer.stats : null, loading: answer?.key !== key };
}

export async function requestQuote(token: Token, req: QuoteRequest): Promise<Quote> {
  return enginePost<Quote>('/v1/quotes', await token(), req, SAFE_TO_REPLAY);
}

export async function executeQuote(token: Token, quoteId: string): Promise<ExecutionPlan> {
  return enginePost<ExecutionPlan>(`/v1/quotes/${encodeURIComponent(quoteId)}/execute`, await token(), {}, SAFE_TO_REPLAY);
}
