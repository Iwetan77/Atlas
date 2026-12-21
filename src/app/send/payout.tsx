import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import type { PayoutCountry } from '@/api/contract';
import { listPayoutCountries } from '@/api/payouts';
import { errorMessage } from '@/auth/context';
import { MoneyError } from '@/components/money-error';
import { BackHeader } from '@/components/ui/back-header';
import { Card } from '@/components/ui/card';
import { FlagStack } from '@/components/ui/flag-stack';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { currencyInfo } from '@/format/currencies';
import { colors, spacing, themedStyles } from '@/theme';

// Pay out: pick the country. Nigeria goes to a bank; every other country gets its own stablecoin
// (KESm, GHSm, …) or USDT in a Celo wallet. Countries sharing a coin (the euro, the CFA franc) are one
// row with their flags stacked; it opens to its countries.
export default function PayoutCountriesScreen() {
  const [countries, setCountries] = useState<PayoutCountry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => (countries ? grouped(countries) : []), [countries]);
  // A country's screen opens on top; back from it returns here.

  useEffect(() => {
    let live = true;
    listPayoutCountries().then(
      (r) => { if (live) setCountries(r.countries); },
      (e) => { if (live) setLoadError(errorMessage(e)); },
    );
    return () => { live = false; };
  }, []);

  const pick = (c: PayoutCountry) => {
    if (c.to === 'bank') router.push({ pathname: '/send/bank', params: { from: 'payout' } });
    else router.push({ pathname: '/send/abroad', params: { country: c.code, from: 'payout' } });
  };

  return (
    <Screen>
      <BackHeader title="Pay out" />
      {!countries ? (
        loadError ? <MoneyError message={loadError} /> : <ActivityIndicator color={colors.accentPink} />
      ) : (
        <Card style={styles.list}>
          {rows.map((row, i) => {
            if (row.kind === 'country') return <CountryRow key={row.country.code} c={row.country} first={i === 0} onPress={() => pick(row.country)} />;
            const expanded = open === row.currency;
            return (
              <View key={row.currency}>
                <Pressable
                  onPress={() => setOpen(expanded ? null : row.currency)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  accessibilityLabel={`${row.title}, ${row.countries.length} countries, ${where(row.countries[0])}`}
                  style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && styles.pressed]}>
                  <View style={styles.flag}><FlagStack codes={row.flags} size={FLAG} /></View>
                  <View style={styles.text}>
                    <Text variant="bodyStrong">{row.title}</Text>
                    <Text variant="caption" color="textSecondary">
                      {`${row.countries.length} countries, ${where(row.countries[0])}`}
                    </Text>
                  </View>
                  <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color="textSecondary" />
                </Pressable>
                {expanded ? row.countries.map((c) => <CountryRow key={c.code} c={c} nested onPress={() => pick(c)} />) : null}
              </View>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}

const FLAG = 26;

function CountryRow({ c, first, nested, onPress }: { c: PayoutCountry; first?: boolean; nested?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${c.name}, ${where(c)}`}
      style={({ pressed }) => [styles.row, !first && styles.divider, nested && styles.nested, pressed && styles.pressed]}>
      <View style={styles.flag}><FlagStack codes={[c.code]} size={FLAG} /></View>
      <View style={styles.text}>
        <Text variant="bodyStrong">{c.name}</Text>
        {nested ? null : (
          <Text variant="caption" color="textSecondary">
            {where(c)}
          </Text>
        )}
      </View>
      <Icon name="chevron-forward" size={18} color="textSecondary" />
    </Pressable>
  );
}

type Row =
  | { kind: 'country'; country: PayoutCountry }
  | { kind: 'group'; currency: string; title: string; flags: string[]; countries: PayoutCountry[] };

// What each shared currency's row is called, and the flags it leads with.
const GROUPS: Record<string, { title: string; flags?: string[] }> = {
  EUR: { title: 'Euro countries', flags: ['EU', 'FR', 'DE'] },
  XOF: { title: 'West African CFA countries' },
  CHF: { title: 'Swiss franc countries' },
};

// One row per country, except wallet countries sharing a currency: one row for them all, where
// the first of them was.
function grouped(countries: PayoutCountry[]): Row[] {
  const by = new Map<string, PayoutCountry[]>();
  for (const c of countries) if (c.to === 'wallet') by.set(c.currency, [...(by.get(c.currency) ?? []), c]);
  const rows: Row[] = [];
  const done = new Set<string>();
  for (const c of countries) {
    const members = c.to === 'wallet' ? by.get(c.currency) ?? [] : [];
    if (members.length < 2) { rows.push({ kind: 'country', country: c }); continue; }
    if (done.has(c.currency)) continue;
    done.add(c.currency);
    const known = GROUPS[c.currency];
    rows.push({
      kind: 'group',
      currency: c.currency,
      title: known?.title ?? currencyInfo(c.currency).label,
      flags: known?.flags ?? members.slice(0, 3).map((m) => m.code),
      countries: [...members].sort((a, b) => a.name.localeCompare(b.name)),
    });
  }
  return rows;
}

// Where it lands: a bank, or the coins a Celo wallet there can get ("KESm or USDT on Celo").
const where = (c: PayoutCountry) => {
  if (c.to === 'bank') return 'Bank';
  const coins = c.coins?.length ? c.coins : c.coin ? [c.coin] : [];
  return coins.length ? `${coins.join(' or ')} on Celo` : currencyInfo(c.currency).label;
};

const styles = themedStyles(() => ({
  list: {
    paddingVertical: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  pressed: {
    opacity: 0.7,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  // Wide enough for three stacked flags, so every name starts at the same place.
  flag: {
    width: 68,
  },
  nested: {
    paddingLeft: spacing.lg,
  },
}));
