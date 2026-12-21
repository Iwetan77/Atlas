import type { DisplayCurrency } from '@/api/contract';

// The display currencies Atlas offers (the engine prices every one). `country` is where its flag comes
// from (EU for the euro), `name` how a sentence says it ("your money shows in naira"), `quick` the
// amount buttons under an amount input.
export type CurrencyInfo = {
  code: DisplayCurrency; label: string; country: string; symbol: string; name: string;
  // 0 for currencies without cents (yen, CFA francs, shillings in East Africa).
  decimals: 0 | 2;
  quick: [number, number, number];
};
export const CURRENCIES: CurrencyInfo[] = [
  { code: 'NGN', label: 'Nigerian naira', country: 'NG', symbol: '₦', name: 'naira', decimals: 2, quick: [5_000, 10_000, 50_000] },
  { code: 'USD', label: 'US dollar', country: 'US', symbol: '$', name: 'dollars', decimals: 2, quick: [5, 10, 50] },
  { code: 'EUR', label: 'Euro', country: 'EU', symbol: '€', name: 'euros', decimals: 2, quick: [5, 10, 50] },
  { code: 'GBP', label: 'British pound', country: 'GB', symbol: '£', name: 'pounds', decimals: 2, quick: [5, 10, 50] },
  { code: 'ZAR', label: 'South African rand', country: 'ZA', symbol: 'R', name: 'rand', decimals: 2, quick: [100, 200, 1_000] },
  { code: 'KES', label: 'Kenyan shilling', country: 'KE', symbol: 'KSh', name: 'shillings', decimals: 2, quick: [500, 1_000, 5_000] },
  { code: 'GHS', label: 'Ghanaian cedi', country: 'GH', symbol: 'GH₵', name: 'cedis', decimals: 2, quick: [50, 100, 500] },
  { code: 'XOF', label: 'West African CFA franc', country: 'SN', symbol: 'CFA', name: 'CFA francs', decimals: 0, quick: [2_000, 5_000, 20_000] },
  { code: 'XAF', label: 'Central African CFA franc', country: 'CM', symbol: 'FCFA', name: 'CFA francs', decimals: 0, quick: [2_000, 5_000, 20_000] },
  { code: 'EGP', label: 'Egyptian pound', country: 'EG', symbol: 'E£', name: 'Egyptian pounds', decimals: 2, quick: [200, 500, 2_000] },
  { code: 'MAD', label: 'Moroccan dirham', country: 'MA', symbol: 'MAD', name: 'dirhams', decimals: 2, quick: [50, 100, 500] },
  { code: 'UGX', label: 'Ugandan shilling', country: 'UG', symbol: 'USh', name: 'shillings', decimals: 0, quick: [10_000, 20_000, 100_000] },
  { code: 'TZS', label: 'Tanzanian shilling', country: 'TZ', symbol: 'TSh', name: 'shillings', decimals: 0, quick: [10_000, 20_000, 100_000] },
  { code: 'RWF', label: 'Rwandan franc', country: 'RW', symbol: 'RF', name: 'francs', decimals: 0, quick: [5_000, 10_000, 50_000] },
  { code: 'ZMW', label: 'Zambian kwacha', country: 'ZM', symbol: 'K', name: 'kwacha', decimals: 2, quick: [100, 200, 1_000] },
  { code: 'ETB', label: 'Ethiopian birr', country: 'ET', symbol: 'Br', name: 'birr', decimals: 2, quick: [500, 1_000, 5_000] },
  { code: 'CAD', label: 'Canadian dollar', country: 'CA', symbol: 'CA$', name: 'Canadian dollars', decimals: 2, quick: [5, 10, 50] },
  { code: 'AUD', label: 'Australian dollar', country: 'AU', symbol: 'A$', name: 'Australian dollars', decimals: 2, quick: [5, 10, 50] },
  { code: 'CHF', label: 'Swiss franc', country: 'CH', symbol: 'CHF', name: 'Swiss francs', decimals: 2, quick: [5, 10, 50] },
  { code: 'SEK', label: 'Swedish krona', country: 'SE', symbol: 'SEK', name: 'kronor', decimals: 2, quick: [50, 100, 500] },
  { code: 'NOK', label: 'Norwegian krone', country: 'NO', symbol: 'NOK', name: 'kroner', decimals: 2, quick: [50, 100, 500] },
  { code: 'DKK', label: 'Danish krone', country: 'DK', symbol: 'DKK', name: 'kroner', decimals: 2, quick: [50, 100, 500] },
  { code: 'PLN', label: 'Polish złoty', country: 'PL', symbol: 'zł', name: 'złoty', decimals: 2, quick: [20, 50, 200] },
  { code: 'TRY', label: 'Turkish lira', country: 'TR', symbol: '₺', name: 'lira', decimals: 2, quick: [200, 500, 2_000] },
  { code: 'AED', label: 'UAE dirham', country: 'AE', symbol: 'AED', name: 'dirhams', decimals: 2, quick: [20, 50, 200] },
  { code: 'SAR', label: 'Saudi riyal', country: 'SA', symbol: 'SAR', name: 'riyals', decimals: 2, quick: [20, 50, 200] },
  { code: 'INR', label: 'Indian rupee', country: 'IN', symbol: '₹', name: 'rupees', decimals: 2, quick: [500, 1_000, 5_000] },
  { code: 'PKR', label: 'Pakistani rupee', country: 'PK', symbol: 'Rs', name: 'rupees', decimals: 2, quick: [1_000, 2_000, 10_000] },
  { code: 'PHP', label: 'Philippine peso', country: 'PH', symbol: '₱', name: 'pesos', decimals: 2, quick: [200, 500, 2_000] },
  { code: 'IDR', label: 'Indonesian rupiah', country: 'ID', symbol: 'Rp', name: 'rupiah', decimals: 0, quick: [50_000, 100_000, 500_000] },
  { code: 'JPY', label: 'Japanese yen', country: 'JP', symbol: '¥', name: 'yen', decimals: 0, quick: [500, 1_000, 5_000] },
  { code: 'CNY', label: 'Chinese yuan', country: 'CN', symbol: 'CN¥', name: 'yuan', decimals: 2, quick: [20, 50, 200] },
  { code: 'SGD', label: 'Singapore dollar', country: 'SG', symbol: 'S$', name: 'Singapore dollars', decimals: 2, quick: [5, 10, 50] },
  { code: 'HKD', label: 'Hong Kong dollar', country: 'HK', symbol: 'HK$', name: 'Hong Kong dollars', decimals: 2, quick: [50, 100, 500] },
  { code: 'BRL', label: 'Brazilian real', country: 'BR', symbol: 'R$', name: 'reais', decimals: 2, quick: [20, 50, 200] },
  { code: 'MXN', label: 'Mexican peso', country: 'MX', symbol: 'MX$', name: 'pesos', decimals: 2, quick: [100, 200, 1_000] },
  { code: 'ARS', label: 'Argentine peso', country: 'AR', symbol: 'AR$', name: 'pesos', decimals: 2, quick: [10_000, 20_000, 100_000] },
  { code: 'COP', label: 'Colombian peso', country: 'CO', symbol: 'COL$', name: 'pesos', decimals: 0, quick: [20_000, 50_000, 200_000] },
];

const BY_CODE = new Map(CURRENCIES.map((c) => [c.code, c]));
export function currencyInfo(code: DisplayCurrency): CurrencyInfo {
  return BY_CODE.get(code) ?? CURRENCIES[1];
}
