import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { engineGet, enginePost, SAFE_TO_REPLAY } from '@/api/client';
import type { EarnAction, EarnOption, EarnPosition, EarnQuote, ExecutionPlan } from '@/api/contract';
import { errorMessage, useAtlasAuth } from '@/auth/context';
import { useSettings } from '@/settings/context';

type Token = () => Promise<string | null>;
type Saved = { key: string; options: EarnOption[]; positions: EarnPosition[] };

const STORE_KEY = 'atlas.earn.v1';
// The last answer, for this user in this currency: Home and Earn open showing it while the
// engine reads every venue again.
let last: Saved | null = null;
let restoring: Promise<void> | null = null;
const restore = () =>
  (restoring ??= AsyncStorage.getItem(STORE_KEY)
    .then((raw) => {
      if (raw && !last) last = JSON.parse(raw) as Saved;
    })
    .catch(() => {}));

// What Atlas can earn on, and what the user already has earning.
export function useEarn() {
  const { authenticated, userId, getAccessToken } = useAtlasAuth();
  const { displayCurrency } = useSettings();
  const key = `${userId ?? ''}:${displayCurrency}`;
  const saved = last?.key === key ? last : null;
  const [options, setOptions] = useState<EarnOption[] | null>(saved?.options ?? null);
  const [positions, setPositions] = useState<EarnPosition[] | null>(saved?.positions ?? null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    restore().then(() => {
      if (live && last?.key === key) {
        setOptions((o) => o ?? last!.options);
        setPositions((p) => p ?? last!.positions);
      }
    });
    return () => {
      live = false;
    };
  }, [key]);

  const reload = useCallback(() => {
    if (!authenticated || !userId) return Promise.resolve();
    return getAccessToken()
      .then((token) =>
        Promise.all([
          engineGet<{ options: EarnOption[] }>(`/v1/earn/options?currency=${displayCurrency}`, token),
          engineGet<{ positions: EarnPosition[] }>(`/v1/earn/positions?currency=${displayCurrency}`, token),
        ]),
      )
      .then(
        ([o, p]) => {
          setOptions(o.options);
          setPositions(p.positions);
          setError(null);
          last = { key: `${userId}:${displayCurrency}`, options: o.options, positions: p.positions };
          AsyncStorage.setItem(STORE_KEY, JSON.stringify(last)).catch(() => {});
        },
        (e) => setError(errorMessage(e)),
      );
  }, [authenticated, userId, getAccessToken, displayCurrency]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { options, positions, error, reload };
}

export async function requestEarnQuote(
  token: Token,
  req: { optionId: string; action: EarnAction; amount: { amount: string; currency: string } },
): Promise<EarnQuote> {
  return enginePost<EarnQuote>('/v1/earn/quotes', await token(), req, SAFE_TO_REPLAY);
}

export async function executeEarnQuote(token: Token, quoteId: string): Promise<ExecutionPlan> {
  return enginePost<ExecutionPlan>(`/v1/earn/quotes/${encodeURIComponent(quoteId)}/execute`, await token(), {}, SAFE_TO_REPLAY);
}
