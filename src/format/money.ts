import type { DisplayCurrency, Money } from '@/api/contract';
import { currencyInfo } from '@/format/currencies';

// Constructing an Intl formatter for every market row is costly on native. The finite
// currency/precision combinations share their formatter across list renders.
const FORMATTERS = new Map<string, Intl.NumberFormat>();
function numberFormat(currency: DisplayCurrency, smallPrice = false) {
  const key = currency + (smallPrice ? ':price' : ':money');
  let formatter = FORMATTERS.get(key);
  if (!formatter) {
    const { country, decimals } = currencyInfo(currency);
    formatter = new Intl.NumberFormat(`en-${country === 'EU' ? 'IE' : country}`, {
      style: 'currency',
      currency,
      ...(smallPrice ? { maximumSignificantDigits: 4 } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
    });
    FORMATTERS.set(key, formatter);
  }
  return formatter;
}

// Display only. Amounts arrive as decimal strings from the engine; nothing here does arithmetic.
export function formatMoney(money: Money): string {
  return numberFormat(money.currency).format(Number(money.amount));
}

// Money in a currency that isn't the user's own: always its full symbol, "CA$50.00", never a bare "$".
export function formatForeignMoney(money: Money): string {
  return `${currencySymbol(money.currency)}${groupDigits(Number(money.amount).toFixed(currencyInfo(money.currency).decimals))}`;
}

// Gains and losses: always signed, "+₦1,500.00" / "−₦1,500.00".
export function formatSignedMoney(money: Money): string {
  const n = Number(money.amount);
  const sign = n > 0 ? '+' : n < 0 ? '−' : '';
  return `${sign}${formatMoney({ ...money, amount: String(Math.abs(n)) })}`;
}

export function formatUsd(amount: string): string {
  return formatMoney({ amount, currency: 'USD' });
}

// Token amounts: trim trailing zeros, cap at 6 decimals ("0.100000" → "0.1").
export function formatTokenNumber(amount: string): string {
  const n = Number(amount);
  const digits = n !== 0 && Math.abs(n) < 0.0001 ? 8 : 6;
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(n);
}

export function formatTokenAmount(amount: string, symbol: string): string {
  return `${formatTokenNumber(amount)} ${symbol}`;
}

export const HIDDEN = '••••';

// "₦", "$", "KSh"… for amount inputs that show the symbol beside a bare number.
// Spelled out rather than read from Intl: Hermes on iOS has no NumberFormat.formatToParts.
export function currencySymbol(currency: DisplayCurrency): string {
  return currencyInfo(currency).symbol;
}

// Unit prices: memecoins trade far below 1, so small prices keep significant digits
// (₦0.02830) instead of rounding to ₦0.03.
export function formatPrice(money: Money): string {
  const n = Number(money.amount);
  if (n === 0 || Math.abs(n) >= 1) return formatMoney(money);
  return numberFormat(money.currency, true).format(n);
}

// "10000.5" → "10,000.5" for amount inputs; keeps a trailing "." or decimals the user is typing.
export function groupDigits(raw: string): string {
  const [whole, frac] = raw.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac === undefined ? grouped : `${grouped}.${frac}`;
}

// Shows the engine's amount digit for digit (grouped, never rounded). Used where the value must
// match the engine exactly, e.g. a perp's liquidation price.
export function formatExactMoney(money: Money): string {
  const negative = money.amount.startsWith('-');
  const digits = negative ? money.amount.slice(1) : money.amount;
  return `${negative ? '-' : ''}${currencySymbol(money.currency)}${groupDigits(digits)}`;
}

// Short form for tight spaces: ₦85,343,731.37 → ₦85.34M. Display only; never for values that must
// match the engine exactly.
export function formatCompactMoney(money: Money): string {
  const amount = Number(money.amount);
  const absolute = Math.abs(amount);
  if (!Number.isFinite(amount) || absolute < 1_000) return formatMoney(money);
  // Hermes versions can silently ignore Intl's compact notation. Explicit units keep
  // the same readable figures on Android, iOS and browsers.
  const units = ['', 'K', 'M', 'B', 'T'] as const;
  let unit = Math.min(Math.floor(Math.log10(absolute) / 3), units.length - 1);
  let rounded = Number((absolute / (1_000 ** unit)).toFixed(2));
  if (rounded >= 1_000 && unit < units.length - 1) {
    unit += 1;
    rounded = Number((absolute / (1_000 ** unit)).toFixed(2));
  }
  return (amount < 0 ? '−' : '') + currencySymbol(money.currency) + rounded + units[unit];
}

// A hidden amount keeps its currency symbol ("₦••••"), so it still says what it's in.
export function hiddenMoney(currency: DisplayCurrency): string {
  return `${currencySymbol(currency)}${HIDDEN}`;
}
