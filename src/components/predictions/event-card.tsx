import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { PredictionEvent, PredictionMarket } from '@/api/predictions';
import { MarketArt } from '@/components/predictions/market-art';
import { endsLabel, percent } from '@/components/predictions/market-card';
import { Text } from '@/components/ui/text';
import { colors, radii, spacing, themedStyles } from '@/theme';

const LADDER = 4;
const open = (m: PredictionMarket, tokenId?: string) =>
  router.push({ pathname: '/predictions/[marketId]', params: tokenId ? { marketId: m.marketId, tokenId } : { marketId: m.marketId } });
const chance = (m: PredictionMarket) => Number(m.outcomes[0]?.probability ?? 0);
// "Bologna FC 1909" → "Bologna", "Draw (Bologna FC 1909 vs. AS Roma)" → "Draw": a block has room for a
// name, not a registration.
const short = (m: PredictionMarket) => (m.label ?? m.question)
  .replace(/\s*\(.*\)\s*$/, '').replace(/\s+(FC|CF|SC|AFC)(\s+\d{4})?$/i, '').trim();
// Today's trading, in dollars as Polymarket reports it.
export function todayLabel(volumeUsd: string): string | null {
  const v = Number(volumeUsd);
  if (!Number.isFinite(v) || v < 1000) return null;
  const [n, unit] = v >= 1e6 ? [v / 1e6, 'M'] : [v / 1e3, 'K'];
  return `$${n >= 100 ? Math.round(n) : n.toFixed(1).replace(/\.0$/, '')}${unit} today`;
}

// One event: its picture and title, then its markets drawn the way they read best. A yes-or-no
// question gets a split bar and both answers; a match its two or three results side by side, each as
// wide as its chance; a price question a short ladder of its likeliest answers. `hero` is the big card
// at the top of For you.
export function EventCard({ event: e, hero, overline }: { event: PredictionEvent; hero?: boolean; overline?: string }) {
  const meta = [endsLabel(e.endDate), todayLabel(e.volumeUsd)].filter(Boolean).join(' · ');
  const single = e.markets.length === 1 ? e.markets[0] : null;
  return (
    <View style={[styles.card, hero && styles.hero]}>
      {overline ? <Text variant="label" color="accentPinkTint">{overline}</Text> : null}
      <Pressable onPress={() => open(e.markets[0])} accessibilityRole="button" accessibilityLabel={e.title} style={styles.top}>
        <MarketArt uri={e.iconUrl} question={e.title} size={hero ? 48 : 40} />
        <View style={styles.text}>
          <Text variant={hero ? 'heading' : 'bodyStrong'} numberOfLines={3}>{e.title}</Text>
          {meta ? <Text variant="caption" color="textSecondary" numberOfLines={1}>{meta}</Text> : null}
        </View>
      </Pressable>
      {single ? <YesNo market={single} /> : e.markets.length <= 3 ? <Match markets={e.markets} hero={hero} />
        : <Ladder markets={e.markets} more={e.marketCount - Math.min(LADDER, e.markets.length)} onMore={() => open(e.markets[0])} />}
    </View>
  );
}

function YesNo({ market: m }: { market: PredictionMarket }) {
  const p = Math.round(chance(m) * 100);
  return (
    <View style={styles.gap}>
      <View style={styles.split} accessibilityLabel={`${percent(String(chance(m)))} chance`}>
        <View style={[styles.splitYes, { flex: Math.max(p, 2) }]} />
        <View style={[styles.splitNo, { flex: Math.max(100 - p, 2) }]} />
      </View>
      <View style={styles.answers}>
        {m.outcomes.map((o, i) => (
          <Pressable key={o.tokenId} onPress={() => open(m, o.tokenId)} accessibilityRole="button"
            accessibilityLabel={`${o.label}, ${percent(o.probability)}`}
            style={({ pressed }) => [styles.answer, i === 0 ? styles.answerYes : styles.answerNo, pressed && styles.pressed]}>
            <Text variant="label" color={i === 0 ? 'accentPinkTint' : 'tileBlue'} numberOfLines={1} style={styles.shrink}>{o.label}</Text>
            <Text variant="label" color={i === 0 ? 'accentPinkTint' : 'tileBlue'}>{percent(o.probability)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Match({ markets, hero }: { markets: PredictionMarket[]; hero?: boolean }) {
  const best = markets.reduce((a, b) => (chance(b) > chance(a) ? b : a));
  return (
    <View style={styles.blocks}>
      {markets.map((m) => {
        const lead = m === best;
        const yes = m.outcomes[0];
        return (
          <Pressable key={m.marketId} onPress={() => open(m, yes?.tokenId)} accessibilityRole="button"
            accessibilityLabel={`${short(m)}, ${percent(String(chance(m)))}`}
            style={({ pressed }) => [styles.block, { flex: 0.6 + chance(m) },
              lead ? (hero ? styles.blockLeadHero : styles.blockLead) : styles.blockOther, pressed && styles.pressed]}>
            <Text variant="caption" color={lead && hero ? 'textOnAccent' : 'textSecondary'} numberOfLines={1}>{short(m)}</Text>
            <Text variant="heading" color={lead && hero ? 'textOnAccent' : lead ? 'accentPinkTint' : 'textPrimary'}>{percent(String(chance(m)))}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// `onMore`: the event's page, where every option is listed.
function Ladder({ markets, more, onMore }: { markets: PredictionMarket[]; more: number; onMore: () => void }) {
  return (
    <View style={styles.ladder}>
      {markets.slice(0, LADDER).map((m, i) => (
        <Pressable key={m.marketId} onPress={() => open(m, m.outcomes[0]?.tokenId)} accessibilityRole="button"
          accessibilityLabel={`${short(m)}, ${percent(String(chance(m)))}`}
          style={({ pressed }) => [styles.rung, i > 0 && styles.rungLine, pressed && styles.pressed]}>
          <Text variant="label" numberOfLines={1} style={styles.rungLabel}>{short(m)}</Text>
          <View style={styles.track}><View style={[styles.fill, { width: `${Math.max(2, chance(m) * 100)}%` }]} /></View>
          <Text variant="label" style={styles.rungValue}>{percent(String(chance(m)))}</Text>
        </Pressable>
      ))}
      {more > 0 ? (
        <Pressable onPress={onMore} accessibilityRole="button" hitSlop={6} style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
          <Text variant="label" color="accentPinkTint">+{more} more</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => ({
  card: { width: '100%', gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.bgSurface },
  hero: { backgroundColor: colors.accentPinkMuted, padding: spacing.xl, borderRadius: 24 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  text: { flex: 1, gap: spacing.xxs },
  gap: { gap: spacing.sm },
  pressed: { opacity: 0.8 },
  shrink: { flexShrink: 1 },
  split: { flexDirection: 'row', height: 8, borderRadius: radii.pill, overflow: 'hidden', gap: 3 },
  splitYes: { backgroundColor: colors.accentPink, borderRadius: radii.pill },
  splitNo: { backgroundColor: colors.tileBlue, opacity: 0.55, borderRadius: radii.pill },
  answers: { flexDirection: 'row', gap: spacing.sm },
  answer: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2, borderRadius: radii.pill },
  answerYes: { backgroundColor: colors.accentPinkMuted },
  answerNo: { backgroundColor: colors.bgTabBar },
  blocks: { flexDirection: 'row', gap: spacing.xs + 2 },
  block: { minWidth: 0, gap: 2, paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2, borderRadius: 14 },
  blockLeadHero: { backgroundColor: colors.accentPink },
  blockLead: { backgroundColor: colors.accentPinkMuted },
  blockOther: { backgroundColor: colors.bgTabBar },
  ladder: { borderRadius: 14, backgroundColor: colors.bgTabBar, paddingHorizontal: spacing.md },
  rung: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm + 2 },
  rungLine: { borderTopWidth: 1, borderTopColor: colors.bgBase },
  rungLabel: { width: 120 },
  track: { flex: 1, height: 6, borderRadius: radii.pill, backgroundColor: colors.bgBase, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radii.pill, backgroundColor: colors.success },
  rungValue: { width: 40, textAlign: 'right' },
  more: { alignItems: 'center', paddingTop: spacing.xs, paddingBottom: spacing.sm },
}));
