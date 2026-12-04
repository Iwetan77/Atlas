import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { DisplayCurrency } from '@/api/contract';
import { Text } from '@/components/ui/text';
import { formatMoney, hiddenMoney } from '@/format/money';
import { colors, radii, spacing, themedStyles } from '@/theme';

// One amount and the yearly rate it earns at (a percentage, e.g. 7.27).
export type Part = { amount: number; apyPct: number };

const HORIZONS = [
  { key: '6m', label: '6M', months: 6 },
  { key: '1y', label: '1Y', months: 12 },
  { key: '3y', label: '3Y', months: 36 },
  { key: '5y', label: '5Y', months: 60 },
] as const;
const BARS = 12;

const grown = (parts: Part[], months: number) =>
  parts.reduce((sum, p) => sum + p.amount * Math.pow(1 + p.apyPct / 100, months / 12), 0);
const monthName = (monthsAhead: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() + monthsAhead);
  return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
};

// What savings could grow to: the value at the end of the chosen time, and twelve bars of the interest
// earned along the way, each taller than the last. Rates are variable, so it's an estimate.
export function Projection({ parts, currency, stealth, example }: {
  parts: Part[]; currency: DisplayCurrency; stealth: boolean;
  // Set when there's nothing saved yet and the chart shows a sample amount.
  example?: number;
}) {
  const [horizon, setHorizon] = useState<(typeof HORIZONS)[number]>(HORIZONS[1]);
  const start = parts.reduce((sum, p) => sum + p.amount, 0);
  const end = grown(parts, horizon.months);
  const gains = Array.from({ length: BARS }, (_, i) => grown(parts, (horizon.months * (i + 1)) / BARS) - start);
  const top = Math.max(gains[BARS - 1], 0.000001);
  const money = (amount: number) => (stealth ? hiddenMoney(currency) : formatMoney({ amount: amount.toFixed(2), currency }));
  const rate = start > 0 ? (parts.reduce((s, p) => s + p.amount * p.apyPct, 0) / start).toFixed(2) : '0';

  return (
    <View style={styles.card}>
      <Text variant="label" color="textSecondary">
        {example ? `If you saved ${money(example)}` : 'Your savings could be'}
      </Text>
      <Text variant="title" adjustsFontSizeToFit numberOfLines={1}>{money(end)}</Text>
      <Text variant="bodyStrong" color="success">+{money(end - start)} by {monthName(horizon.months)}</Text>

      <View style={styles.chart} accessibilityLabel={`Grows by ${money(end - start)} in ${horizon.label}`}>
        {gains.map((gain, i) => (
          <View key={i} style={styles.slot}>
            <View style={[styles.bar, { height: `${Math.max(6, (gain / top) * 100)}%`, opacity: 0.35 + (0.65 * (i + 1)) / BARS },
              i === BARS - 1 && styles.barLast]} />
          </View>
        ))}
      </View>
      <View style={styles.axis}>
        <Text variant="caption" color="textSecondary">{monthName(horizon.months / BARS)}</Text>
        <Text variant="caption" color="textSecondary">{monthName(horizon.months)}</Text>
      </View>

      <View style={styles.chips}>
        {HORIZONS.map((h) => {
          const on = h.key === horizon.key;
          return (
            <Pressable key={h.key} onPress={() => setHorizon(h)} accessibilityRole="tab" accessibilityState={{ selected: on }}
              style={[styles.chip, on && styles.chipOn]}>
              <Text variant="label" color={on ? 'textPrimary' : 'textSecondary'}>{h.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text variant="caption" color="textSecondary">At today’s {rate}% variable rate. Rates move, so this will too.</Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  card: { gap: spacing.xs, padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.bgSurface },
  chart: { height: 132, flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: spacing.md },
  slot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottomLeftRadius: 2, borderBottomRightRadius: 2,
    backgroundColor: colors.success },
  barLast: { backgroundColor: colors.accentPink, opacity: 1 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: spacing.xs,
    borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: colors.border },
  chips: { flexDirection: 'row', gap: spacing.xs, padding: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.bgBase,
    marginTop: spacing.md, marginBottom: spacing.xs },
  chip: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radii.pill },
  chipOn: { backgroundColor: colors.bgSurfaceAlt },
}));
