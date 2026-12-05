import Slider from '@react-native-community/slider';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import type { DisplayCurrency } from '@/api/contract';
import { Text } from '@/components/ui/text';
import { formatMoney, hiddenMoney } from '@/format/money';
import { colors, radii, spacing, themedStyles } from '@/theme';

// One amount and the yearly rate it earns at (a percentage, e.g. 7.27).
export type Part = { amount: number; apyPct: number };

const MAX_MONTHS = 60;
const grown = (parts: Part[], months: number) =>
  parts.reduce((sum, p) => sum + p.amount * Math.pow(1 + p.apyPct / 100, months / 12), 0);
const span = (months: number) => {
  if (months < 12) return months === 1 ? '1 month' : `${months} months`;
  const years = months / 12;
  return `${Number.isInteger(years) ? years : years.toFixed(1)} ${years === 1 ? 'year' : 'years'}`;
};

// The jar: a lid, a rounded body, and inside it the money saved (pink) with the interest stacked on top
// (green). The jar is full at five years' interest.
const BODY = 'M28 18h64v8c10 6 14 14 14 26v78c0 10-6 16-16 16H30c-10 0-16-6-16-16V52c0-12 4-20 14-26z';
const FLOOR = 146;
const SAVED_HEIGHT = 60;
const INTEREST_ROOM = 66;

// A number that glides to `target` (ease-out, `ms` long) instead of jumping there, starting from `from`.
// Frame by frame in JS, so it moves the same on the website and on phones.
function useGlide(target: number, ms: number, from = 0) {
  const [shown, setShown] = useState(from);
  const now = useRef(from);
  useEffect(() => {
    const start = now.current, began = Date.now();
    let frame = 0;
    const step = () => {
      const t = Math.min(1, (Date.now() - began) / ms);
      now.current = start + (target - start) * (1 - Math.pow(1 - t, 3));
      setShown(now.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, ms]);
  return shown;
}

// What savings could grow to: slide from a month to five years and watch the jar fill. It's your own
// savings, plus whatever you're typing in to add; a round sample amount before there's either. Rates
// are variable, so it's an estimate.
export function Projection({ parts, currency, stealth, example, adding }: {
  parts: Part[]; currency: DisplayCurrency; stealth: boolean;
  // Set when there's nothing saved yet and the jar shows a sample amount.
  example?: number;
  // What's being typed in to save now, already counted in `parts`.
  adding?: number;
}) {
  const [months, setMonths] = useState(12);
  const start = parts.reduce((sum, p) => sum + p.amount, 0);
  const end = grown(parts, months);
  const most = Math.max(grown(parts, MAX_MONTHS) - start, 0.000001);
  const interest = Math.max(0, ((end - start) / most) * INTEREST_ROOM);
  const money = (amount: number) => (stealth ? hiddenMoney(currency) : formatMoney({ amount: amount.toFixed(2), currency }));
  // The jar fills up from empty when it first shows, and rises or settles whenever the amount or the
  // time changes: your money first, then the interest on top.
  const saved = useGlide(SAVED_HEIGHT, 600);
  const grownBy = useGlide(interest, 450);
  const savedTop = FLOOR - saved;
  const heading = example ? `If you saved ${money(example)} for`
    : adding ? (start > adding ? `With ${money(adding)} more, after` : `If you save ${money(adding)}, after`)
    : 'Your savings after';

  return (
    <View style={styles.card}>
      <Text variant="label" color="textSecondary">{heading}</Text>
      <Text variant="bodyStrong">{span(months)}</Text>
      <View style={styles.row}>
        <Svg width={120} height={150} viewBox="0 0 120 150" accessibilityLabel={`Grows by ${money(end - start)} in ${span(months)}`}>
          <Defs><ClipPath id="jar"><Path d={BODY} /></ClipPath></Defs>
          <Rect x={22} y={6} width={76} height={12} rx={5} fill={colors.bgSurfaceAlt} />
          <Path d={BODY} fill={colors.bgBase} stroke={colors.bgSurfaceAlt} strokeWidth={3} />
          <G clipPath="url(#jar)">
            <Rect x={0} y={savedTop} width={120} height={saved} fill={colors.accentPink} opacity={0.6} />
            <Rect x={0} y={savedTop - grownBy} width={120} height={grownBy} fill={colors.success} />
          </G>
        </Svg>
        <View style={styles.numbers}>
          <Text variant="title" adjustsFontSizeToFit numberOfLines={1}>{money(end)}</Text>
          <View style={styles.key}>
            <View style={[styles.swatch, styles.interest]} />
            <Text variant="label" color="success" style={styles.flex} numberOfLines={1}>+{money(end - start)} interest</Text>
          </View>
          <View style={styles.key}>
            <View style={[styles.swatch, styles.saved]} />
            <Text variant="label" color="textSecondary" style={styles.flex} numberOfLines={1}>{money(start)} yours</Text>
          </View>
        </View>
      </View>
      <Slider minimumValue={1} maximumValue={MAX_MONTHS} step={1} value={months}
        onValueChange={(v) => setMonths(Math.round(v))}
        minimumTrackTintColor={colors.accentPink} maximumTrackTintColor={colors.bgSurfaceAlt} thumbTintColor={colors.accentPink}
        accessibilityLabel="How long you save" />
      <View style={styles.ends}>
        <Text variant="caption" color="textSecondary">1 month</Text>
        <Text variant="caption" color="textSecondary">5 years</Text>
      </View>
      <Text variant="caption" color="textSecondary">Returns aren’t fixed. This updates as rates change.</Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  card: { gap: spacing.xs, padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.bgSurface },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.lg, marginVertical: spacing.sm },
  numbers: { flex: 1, gap: spacing.sm, paddingBottom: spacing.sm },
  key: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  interest: { backgroundColor: colors.success },
  saved: { backgroundColor: colors.accentPink, opacity: 0.6 },
  flex: { flex: 1 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xs },
}));
