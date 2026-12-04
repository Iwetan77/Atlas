import type { DisplayCurrency } from '@/api/contract';

// The display currencies Atlas offers, with their flags.
export const CURRENCIES: {
  code: DisplayCurrency;
  label: string;
  flag: string;
  // Where its flag comes from (EU for the euro).
  country: string;
}[] = [
  { code: 'NGN', label: 'Nigerian naira', flag: '🇳🇬', country: 'NG' },
  { code: 'USD', label: 'US dollar', flag: '🇺🇸', country: 'US' },
  { code: 'EUR', label: 'Euro', flag: '🇪🇺', country: 'EU' },
  { code: 'GBP', label: 'British pound', flag: '🇬🇧', country: 'GB' },
  { code: 'ZAR', label: 'South African rand', flag: '🇿🇦', country: 'ZA' },
  { code: 'KES', label: 'Kenyan shilling', flag: '🇰🇪', country: 'KE' },
  { code: 'GHS', label: 'Ghanaian cedi', flag: '🇬🇭', country: 'GH' },
];
