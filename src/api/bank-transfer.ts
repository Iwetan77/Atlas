import { engineGet, enginePost, SAFE_TO_REPLAY } from '@/api/client';
import type { BankTransfer, BankTransferQuote, DisplayCurrency } from '@/api/contract';

type Token = () => Promise<string | null>;

// What to transfer for `naira` to land in the balance (the fees go on top); nothing is opened yet.
export async function quoteBankTransfer(token: Token, naira: string, currency: DisplayCurrency): Promise<BankTransferQuote> {
  // A hung request would leave the preview blank with no word why; past this it says so.
  return enginePost<BankTransferQuote>('/v1/onramp/bank/quote', await token(), { amount: naira, currency, receive: true }, { ...SAFE_TO_REPLAY, timeoutMs: 15_000 });
}

// Opens a one-time account. Not replayed: a retry would open a second one.
export async function openBankTransfer(token: Token, naira: string, currency: DisplayCurrency): Promise<BankTransfer> {
  return enginePost<BankTransfer>('/v1/onramp/bank', await token(), { amount: naira, currency, receive: true });
}

export async function bankTransferStatus(token: Token, id: string, currency: DisplayCurrency): Promise<BankTransfer> {
  return engineGet<BankTransfer>(`/v1/onramp/bank/${encodeURIComponent(id)}?currency=${currency}`, await token());
}
