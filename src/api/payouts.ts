import { engineGet, enginePost, SAFE_TO_REPLAY } from '@/api/client';
import type { DisplayCurrency, ExecutionPlan, Money, PayoutCountry, PayoutQuote } from '@/api/contract';
import { createReadCache } from '@/api/read-cache';

type Token = () => Promise<string | null>;

const countryReads = createReadCache<{ countries: PayoutCountry[] }>(10 * 60_000, 1);
export function listPayoutCountries(): Promise<{ countries: PayoutCountry[] }> {
  return countryReads.read('/v1/payouts/countries', () =>
    engineGet<{ countries: PayoutCountry[] }>('/v1/payouts/countries', null, { auth: false, timeoutMs: 15_000, retries: 0 }));
}

export async function requestPayoutQuote(
  token: Token,
  req: { country: string; address?: string; handle?: string; coin?: string; amount: Money; displayCurrency: DisplayCurrency },
): Promise<PayoutQuote> {
  return enginePost<PayoutQuote>('/v1/payouts/quote', await token(), req, SAFE_TO_REPLAY);
}

export async function executePayout(token: Token, quoteId: string): Promise<ExecutionPlan> {
  return enginePost<ExecutionPlan>(`/v1/payouts/quotes/${encodeURIComponent(quoteId)}/execute`, await token(), {}, SAFE_TO_REPLAY);
}
