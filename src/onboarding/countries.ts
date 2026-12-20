import type { DisplayCurrency } from '@/api/contract';
import { currencyInfo } from '@/format/currencies';
import { countryOfTimeZone } from '@/onboarding/time-zones';

// Every country and territory, by ISO code, in English name order.
export const COUNTRIES: readonly (readonly [code: string, name: string])[] = [
  ['AF', 'Afghanistan'], ['AX', 'Åland Islands'], ['AL', 'Albania'], ['DZ', 'Algeria'],
  ['AS', 'American Samoa'], ['AD', 'Andorra'], ['AO', 'Angola'], ['AI', 'Anguilla'],
  ['AG', 'Antigua & Barbuda'], ['AR', 'Argentina'], ['AM', 'Armenia'], ['AW', 'Aruba'], ['AU', 'Australia'],
  ['AT', 'Austria'], ['AZ', 'Azerbaijan'], ['BS', 'Bahamas'], ['BH', 'Bahrain'], ['BD', 'Bangladesh'],
  ['BB', 'Barbados'], ['BY', 'Belarus'], ['BE', 'Belgium'], ['BZ', 'Belize'], ['BJ', 'Benin'],
  ['BM', 'Bermuda'], ['BT', 'Bhutan'], ['BO', 'Bolivia'], ['BA', 'Bosnia & Herzegovina'], ['BW', 'Botswana'],
  ['BR', 'Brazil'], ['VG', 'British Virgin Islands'], ['BN', 'Brunei'], ['BG', 'Bulgaria'],
  ['BF', 'Burkina Faso'], ['BI', 'Burundi'], ['KH', 'Cambodia'], ['CM', 'Cameroon'], ['CA', 'Canada'],
  ['CV', 'Cape Verde'], ['BQ', 'Caribbean Netherlands'], ['KY', 'Cayman Islands'],
  ['CF', 'Central African Republic'], ['TD', 'Chad'], ['CL', 'Chile'], ['CN', 'China'],
  ['CX', 'Christmas Island'], ['CC', 'Cocos (Keeling) Islands'], ['CO', 'Colombia'], ['KM', 'Comoros'],
  ['CG', 'Congo - Brazzaville'], ['CD', 'Congo - Kinshasa'], ['CK', 'Cook Islands'], ['CR', 'Costa Rica'],
  ['CI', 'Côte d’Ivoire'], ['HR', 'Croatia'], ['CU', 'Cuba'], ['CW', 'Curaçao'], ['CY', 'Cyprus'],
  ['CZ', 'Czechia'], ['DK', 'Denmark'], ['DJ', 'Djibouti'], ['DM', 'Dominica'], ['DO', 'Dominican Republic'],
  ['EC', 'Ecuador'], ['EG', 'Egypt'], ['SV', 'El Salvador'], ['GQ', 'Equatorial Guinea'], ['ER', 'Eritrea'],
  ['EE', 'Estonia'], ['SZ', 'Eswatini'], ['ET', 'Ethiopia'], ['FK', 'Falkland Islands'],
  ['FO', 'Faroe Islands'], ['FJ', 'Fiji'], ['FI', 'Finland'], ['FR', 'France'], ['GF', 'French Guiana'],
  ['PF', 'French Polynesia'], ['GA', 'Gabon'], ['GM', 'Gambia'], ['GE', 'Georgia'], ['DE', 'Germany'],
  ['GH', 'Ghana'], ['GI', 'Gibraltar'], ['GR', 'Greece'], ['GL', 'Greenland'], ['GD', 'Grenada'],
  ['GP', 'Guadeloupe'], ['GU', 'Guam'], ['GT', 'Guatemala'], ['GG', 'Guernsey'], ['GN', 'Guinea'],
  ['GW', 'Guinea-Bissau'], ['GY', 'Guyana'], ['HT', 'Haiti'], ['HN', 'Honduras'], ['HK', 'Hong Kong'],
  ['HU', 'Hungary'], ['IS', 'Iceland'], ['IN', 'India'], ['ID', 'Indonesia'], ['IR', 'Iran'], ['IQ', 'Iraq'],
  ['IE', 'Ireland'], ['IM', 'Isle of Man'], ['IL', 'Israel'], ['IT', 'Italy'], ['JM', 'Jamaica'],
  ['JP', 'Japan'], ['JE', 'Jersey'], ['JO', 'Jordan'], ['KZ', 'Kazakhstan'], ['KE', 'Kenya'],
  ['KI', 'Kiribati'], ['XK', 'Kosovo'], ['KW', 'Kuwait'], ['KG', 'Kyrgyzstan'], ['LA', 'Laos'],
  ['LV', 'Latvia'], ['LB', 'Lebanon'], ['LS', 'Lesotho'], ['LR', 'Liberia'], ['LY', 'Libya'],
  ['LI', 'Liechtenstein'], ['LT', 'Lithuania'], ['LU', 'Luxembourg'], ['MO', 'Macao'], ['MG', 'Madagascar'],
  ['MW', 'Malawi'], ['MY', 'Malaysia'], ['MV', 'Maldives'], ['ML', 'Mali'], ['MT', 'Malta'],
  ['MH', 'Marshall Islands'], ['MQ', 'Martinique'], ['MR', 'Mauritania'], ['MU', 'Mauritius'],
  ['YT', 'Mayotte'], ['MX', 'Mexico'], ['FM', 'Micronesia'], ['MD', 'Moldova'], ['MC', 'Monaco'],
  ['MN', 'Mongolia'], ['ME', 'Montenegro'], ['MS', 'Montserrat'], ['MA', 'Morocco'], ['MZ', 'Mozambique'],
  ['MM', 'Myanmar'], ['NA', 'Namibia'], ['NR', 'Nauru'], ['NP', 'Nepal'], ['NL', 'Netherlands'],
  ['NC', 'New Caledonia'], ['NZ', 'New Zealand'], ['NI', 'Nicaragua'], ['NE', 'Niger'], ['NG', 'Nigeria'],
  ['NU', 'Niue'], ['NF', 'Norfolk Island'], ['KP', 'North Korea'], ['MK', 'North Macedonia'],
  ['MP', 'Northern Mariana Islands'], ['NO', 'Norway'], ['OM', 'Oman'], ['PK', 'Pakistan'], ['PW', 'Palau'],
  ['PS', 'Palestine'], ['PA', 'Panama'], ['PG', 'Papua New Guinea'], ['PY', 'Paraguay'], ['PE', 'Peru'],
  ['PH', 'Philippines'], ['PN', 'Pitcairn Islands'], ['PL', 'Poland'], ['PT', 'Portugal'],
  ['PR', 'Puerto Rico'], ['QA', 'Qatar'], ['RE', 'Réunion'], ['RO', 'Romania'], ['RU', 'Russia'],
  ['RW', 'Rwanda'], ['WS', 'Samoa'], ['SM', 'San Marino'], ['ST', 'São Tomé & Príncipe'],
  ['SA', 'Saudi Arabia'], ['SN', 'Senegal'], ['RS', 'Serbia'], ['SC', 'Seychelles'], ['SL', 'Sierra Leone'],
  ['SG', 'Singapore'], ['SX', 'Sint Maarten'], ['SK', 'Slovakia'], ['SI', 'Slovenia'],
  ['SB', 'Solomon Islands'], ['SO', 'Somalia'], ['ZA', 'South Africa'], ['KR', 'South Korea'],
  ['SS', 'South Sudan'], ['ES', 'Spain'], ['LK', 'Sri Lanka'], ['BL', 'St. Barthélemy'], ['SH', 'St. Helena'],
  ['KN', 'St. Kitts & Nevis'], ['LC', 'St. Lucia'], ['MF', 'St. Martin'], ['PM', 'St. Pierre & Miquelon'],
  ['VC', 'St. Vincent & Grenadines'], ['SD', 'Sudan'], ['SR', 'Suriname'], ['SJ', 'Svalbard & Jan Mayen'],
  ['SE', 'Sweden'], ['CH', 'Switzerland'], ['SY', 'Syria'], ['TW', 'Taiwan'], ['TJ', 'Tajikistan'],
  ['TZ', 'Tanzania'], ['TH', 'Thailand'], ['TL', 'Timor-Leste'], ['TG', 'Togo'], ['TK', 'Tokelau'],
  ['TO', 'Tonga'], ['TT', 'Trinidad & Tobago'], ['TN', 'Tunisia'], ['TR', 'Türkiye'], ['TM', 'Turkmenistan'],
  ['TC', 'Turks & Caicos Islands'], ['TV', 'Tuvalu'], ['VI', 'U.S. Virgin Islands'], ['UG', 'Uganda'],
  ['UA', 'Ukraine'], ['AE', 'United Arab Emirates'], ['GB', 'United Kingdom'], ['US', 'United States'],
  ['UY', 'Uruguay'], ['UZ', 'Uzbekistan'], ['VU', 'Vanuatu'], ['VA', 'Vatican City'], ['VE', 'Venezuela'],
  ['VN', 'Vietnam'], ['WF', 'Wallis & Futuna'], ['EH', 'Western Sahara'], ['YE', 'Yemen'], ['ZM', 'Zambia'],
  ['ZW', 'Zimbabwe'],
];

// The euro countries, and the places that use it without being in the euro area.
const EURO = new Set(['AD', 'AT', 'AX', 'BE', 'BL', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GF', 'GP', 'GR', 'HR', 'IE', 'IT',
  'LT', 'LU', 'LV', 'MC', 'ME', 'MF', 'MQ', 'MT', 'NL', 'PM', 'PT', 'RE', 'SI', 'SK', 'SM', 'VA', 'XK', 'YT']);
const OWN: Record<string, DisplayCurrency> = {
  NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', GB: 'GBP', GG: 'GBP', JE: 'GBP', IM: 'GBP',
  EG: 'EGP', MA: 'MAD', UG: 'UGX', TZ: 'TZS', RW: 'RWF', ZM: 'ZMW', ET: 'ETB',
  BJ: 'XOF', BF: 'XOF', CI: 'XOF', GW: 'XOF', ML: 'XOF', NE: 'XOF', SN: 'XOF', TG: 'XOF',
  CM: 'XAF', CF: 'XAF', TD: 'XAF', CG: 'XAF', GQ: 'XAF', GA: 'XAF',
  CA: 'CAD', AU: 'AUD', CH: 'CHF', LI: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', TR: 'TRY',
  AE: 'AED', SA: 'SAR', IN: 'INR', PK: 'PKR', PH: 'PHP', ID: 'IDR', JP: 'JPY', CN: 'CNY', SG: 'SGD',
  HK: 'HKD', BR: 'BRL', MX: 'MXN', AR: 'ARS', CO: 'COP',
};

// The currency Atlas shows money in for someone living in `country`: their own when Atlas has it, dollars otherwise.
export function currencyFor(country: string): DisplayCurrency {
  return OWN[country] ?? (EURO.has(country) ? 'EUR' : 'USD');
}

export function countryName(code: string | null | undefined): string | null {
  return COUNTRIES.find(([c]) => c === code)?.[1] ?? null;
}

// "naira (₦)": how a sentence names the currency.
export function currencyName(code: DisplayCurrency): string {
  const c = currencyInfo(code);
  return `${c.name} (${c.symbol})`;
}

// Where the device seems to be: its time zone's country (Africa/Lagos is Nigeria, Europe/London the UK),
// else the region in its language setting ("en-GH"). "en-US" is what most phones ship with wherever
// they're sold, so it alone isn't taken as the US. Null when neither says: nothing is picked for you.
export function guessCountry(): string | null {
  const known = (code: string | null | undefined) => (code && COUNTRIES.some(([c]) => c === code) ? code : null);
  try {
    const zone = known(countryOfTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''));
    if (zone) return zone;
    const locales = [
      ...(typeof navigator !== 'undefined' && Array.isArray(navigator.languages) ? navigator.languages : []),
      Intl.DateTimeFormat().resolvedOptions().locale,
    ];
    for (const locale of locales) {
      const region = known(/[-_]([A-Z]{2})(?:$|[-_])/.exec(locale)?.[1]);
      if (region && region !== 'US') return region;
    }
  } catch {}
  return null;
}

// The country's flag as an emoji, drawn from its code (phones and Macs draw these; the website uses
// images instead, see components/ui/flag).
export function flagEmoji(code: string): string {
  return String.fromCodePoint(...[...code].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}
