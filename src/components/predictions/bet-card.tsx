import { LinearGradient } from 'expo-linear-gradient';
import { forwardRef, useState } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { MarketArt } from '@/components/predictions/market-art';
import { percent } from '@/components/predictions/market-card';
import { Text } from '@/components/ui/text';
import { darkColors, fonts, PaletteContext, radii, spacing, themedStyles } from '@/theme';

export type BetCardData = {
  question: string; iconUrl: string | null; outcome: string; probability: string;
  // The side's chance over the last week, oldest first, each 0 to 1.
  points: number[]; handle?: string | null;
  // Whether the sharer holds this side: "Join me in this bet" then, an open question otherwise.
  backed?: boolean;
};
// The card is 4:5, the shape a status or a feed shows whole; the image is drawn at 1080 by 1350.
export const BET_CARD_ASPECT = 0.8;
const INK = '#0D0A0F';

// What a winning dollar on this side returns at this price ($1 pays $1.61), when it means something.
export function payoutValue(probability: string) {
  const p = Number(probability);
  return p >= 0.01 && p <= 0.99 ? (1 / p).toFixed(2) : null;
}

// A smooth line through every point (Catmull-Rom), as an SVG path.
export function smoothPath(at: (readonly [number, number])[]) {
  let d = `M${at[0][0].toFixed(1)},${at[0][1].toFixed(1)}`;
  for (let i = 0; i < at.length - 1; i++) {
    const p0 = at[Math.max(0, i - 1)], p1 = at[i], p2 = at[i + 1], p3 = at[Math.min(at.length - 1, i + 2)];
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)}`
      + ` ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

// The week across the card's whole width, glowing over a fill that runs to the bottom edge.
// Each point the average of its stretch of the week, so the line reads as a trend, not noise.
export function weekTrend(points: number[], count = 40) {
  if (points.length <= count) return points;
  return Array.from({ length: count }, (_, i) => {
    const a = Math.floor(i * points.length / count), b = Math.max(a + 1, Math.floor((i + 1) * points.length / count));
    const part = points.slice(a, b);
    return part.reduce((x, y) => x + y, 0) / part.length;
  });
}

function Week({ points: raw, width, height, top, bottom }: { points: number[]; width: number; height: number; top: number; bottom: number }) {
  const points = weekTrend(raw);
  if (points.length < 2 || width <= 0 || bottom - top < 24) return null;
  const lo0 = Math.min(...points), hi0 = Math.max(...points);
  // A flat week still draws as a gentle line, not a ruler.
  const pad = Math.max((hi0 - lo0) * 0.15, 0.04);
  const lo = Math.max(0, lo0 - pad), hi = Math.min(1, hi0 + pad);
  const d = smoothPath(points.map((v, i) => [width * i / (points.length - 1),
    bottom - (bottom - top) * (v - lo) / Math.max(hi - lo, 1e-6)] as const));
  return <Svg width={width} height={height} style={styles.week} pointerEvents="none">
    <Defs><SvgGradient id="betArea" x1="0" y1="0" x2="0" y2="1">
      <Stop offset="0" stopColor={darkColors.accentPink} stopOpacity={0.5} />
      <Stop offset="1" stopColor={darkColors.accentPink} stopOpacity={0} />
    </SvgGradient></Defs>
    <Path d={`${d} L${width},${height} L0,${height} Z`} fill="url(#betArea)" />
    {/* The glow: one soft, wide stroke under the line (drawn the same in every renderer). */}
    <Path d={d} fill="none" stroke={darkColors.accentPink} strokeWidth={8} strokeOpacity={0.18} strokeLinecap="round" strokeLinejoin="round" />
    <Path d={d} fill="none" stroke={darkColors.accentPinkTint} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

// The picture people share: who's in, the market, the side and its chance, and its week.
export const BetCard = forwardRef<View, { card: BetCardData }>(function BetCard({ card }, ref) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  // The week fills the space between the chance and the footer, never under either.
  const [band, setBand] = useState({ top: 0, bottom: 0 });
  const payout = payoutValue(card.probability);
  const chance = percent(card.probability);
  const digits = chance.replace(/%$/, '');
  return <PaletteContext.Provider value={darkColors}>
    <View ref={ref} collapsable={false} style={styles.frame}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <LinearGradient colors={['#0D0A0F', '#1A0D16', '#4A1030']} locations={[0, 0.5, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }}
        style={styles.fill} />
      <Week points={card.points} width={size.width} height={size.height} top={band.top} bottom={band.bottom} />
      <LinearGradient colors={['rgba(13,10,15,0)', 'rgba(13,10,15,0.85)']} style={styles.shade} pointerEvents="none" />
      <View style={styles.top}>
        <Text style={styles.brand}>atlas.</Text>
        {card.handle ? <View style={styles.who}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{card.handle.slice(0, 1).toUpperCase()}</Text></View>
          <Text variant="label" numberOfLines={1} style={styles.whoText}>{card.backed ? `@${card.handle} is in` : `from @${card.handle}`}</Text>
        </View> : null}
      </View>
      <View style={styles.market}>
        <MarketArt uri={card.iconUrl} question={card.question} size={44} />
        <View style={styles.flex}>
          <Text variant="label" color="accentPinkTint">{card.backed ? 'Join me in this bet' : "What's your call?"}</Text>
          <Text numberOfLines={4} style={styles.question}>{card.question}</Text>
        </View>
      </View>
      <View style={styles.pick} onLayout={(e) => {
        const bottom = e.nativeEvent.layout.y + e.nativeEvent.layout.height;
        setBand((b) => ({ ...b, top: bottom + 20 }));
      }}>
        <View style={styles.side}><Text numberOfLines={1} style={styles.sideText}>{card.outcome.toUpperCase()}</Text></View>
        <Text style={styles.chance} numberOfLines={1} adjustsFontSizeToFit>
          {digits}{chance.endsWith('%') ? <Text style={[styles.chance, styles.percent]}>%</Text> : null}
        </Text>
      </View>
      <View style={styles.footer} onLayout={(e) => {
        const top = e.nativeEvent.layout.y;
        setBand((b) => ({ ...b, bottom: top - 28 }));
      }}>
        {payout ? <Text numberOfLines={1} style={styles.pay}>$1 pays <Text style={[styles.pay, styles.payValue]}>${payout}</Text> if right</Text>
          : <Text style={styles.pay}>Predictions on Atlas</Text>}
        <Text variant="label" style={styles.site}>justatlas.xyz</Text>
      </View>
    </View>
  </PaletteContext.Provider>;
});

const styles = themedStyles(() => ({
  frame: { width: '100%', aspectRatio: BET_CARD_ASPECT, borderRadius: radii.lg, overflow: 'hidden', backgroundColor: INK,
    padding: spacing.xl, gap: spacing.xl },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  week: { position: 'absolute', left: 0, top: 0 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '22%' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  brand: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26, letterSpacing: -0.4, color: darkColors.accentPink },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  avatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: darkColors.accentPink, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.display, fontSize: 12, lineHeight: 14, color: '#FFFFFF' },
  whoText: { color: '#FFFFFF' },
  market: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1, gap: spacing.xs },
  question: { fontFamily: fonts.display, fontSize: 24, lineHeight: 27, letterSpacing: -0.6, color: '#FFFFFF' },
  pick: { alignItems: 'flex-start', gap: spacing.xs },
  side: { backgroundColor: '#FFFFFF', borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: 5, maxWidth: '80%' },
  sideText: { fontFamily: fonts.display, fontSize: 13, lineHeight: 16, letterSpacing: 0.4, color: INK },
  chance: { fontFamily: fonts.display, fontSize: 104, lineHeight: 104, letterSpacing: -5, color: '#FFFFFF' },
  percent: { color: darkColors.accentPinkTint },
  footer: { position: 'absolute', left: spacing.xl, right: spacing.xl, bottom: spacing.xl,
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.md },
  pay: { fontFamily: fonts.display, fontSize: 18, lineHeight: 22, color: '#FFFFFF', flexShrink: 1 },
  payValue: { color: darkColors.accentPinkTint },
  site: { color: 'rgba(255,255,255,0.75)' },
}));
