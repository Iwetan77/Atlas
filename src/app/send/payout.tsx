import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import type { PayoutCountry } from '@/api/contract';
import { listPayoutCountries } from '@/api/payouts';
import { errorMessage } from '@/auth/context';
import { MoneyError } from '@/components/money-error';
import { BackHeader } from '@/components/ui/back-header';
import { Card } from '@/components/ui/card';
import { Flag } from '@/components/ui/flag';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { currencyInfo } from '@/format/currencies';
import { colors, spacing, themedStyles } from '@/theme';

// Pay out: pick the country. Nigeria goes to a bank; every other country gets its own stablecoin
// (KESm, GHSm, …) or USDT in a Celo wallet.
export default function PayoutCountriesScreen() {
  const [countries, setCountries] = useState<PayoutCountry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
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
          {countries.map((c, i) => (
            <Pressable
              key={c.code}
              onPress={() => pick(c)}
              accessibilityRole="button"
              accessibilityLabel={`${c.name}, ${where(c)}`}
              style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && styles.pressed]}>
              <Flag code={c.code} size={24} />
              <View style={styles.text}>
                <Text variant="bodyStrong">{c.name}</Text>
                <Text variant="caption" color="textSecondary">
                  {where(c)}
                </Text>
              </View>
              <Icon name="chevron-forward" size={18} color="textSecondary" />
            </Pressable>
          ))}
        </Card>
      )}
    </Screen>
  );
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
}));
