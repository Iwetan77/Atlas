import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import {
  executePrediction, predictionQuote, usePredictionAccount, usePredictionFeed, usePredictionMarkets, usePrefetchTopics,
  type PredictionEvent, type PredictionPosition, type PredictionTopic,
} from '@/api/predictions';
import { useRunIntent } from '@/api/intents';
import { useAtlasAuth } from '@/auth/context';
import { EventCard } from '@/components/predictions/event-card';
import { MarketArt } from '@/components/predictions/market-art';
import { MarketCard } from '@/components/predictions/market-card';
import { TradingBalancePill } from '@/components/trade/trading-balance';
import { BackHeader } from '@/components/ui/back-header';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { Pinned, Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { formatMoney } from '@/format/money';
import { countryName } from '@/onboarding/countries';
import { useSettings } from '@/settings/context';
import { colors, radii, spacing, themedStyles } from '@/theme';
import { useDesktop } from '@/web/use-desktop';

// One sideways row of topics; each is Polymarket's own tag ("soccer" is football, not the NFL), with
// its events ranked for the user's country. For you is today's events ranked for the user's country;
// All is today's busiest anywhere, ranked the same way.
const FOR_YOU = '\u0000for-you';
const TOPICS: { label: string; tag: string }[] = [
  { label: 'For you', tag: FOR_YOU },
  { label: 'Football', tag: 'soccer' },
  { label: 'Crypto', tag: 'crypto' },
  { label: 'Africa', tag: 'africa' },
  { label: 'Nigeria', tag: 'nigeria' },
  { label: 'Politics', tag: 'politics' },
  { label: 'Economy', tag: 'economy' },
  { label: 'Bitcoin', tag: 'bitcoin' },
  { label: 'Elections', tag: 'elections' },
  { label: 'Fed rates', tag: 'fed-rates' },
  { label: 'AI', tag: 'ai' },
  { label: 'Tech', tag: 'tech' },
  { label: 'World', tag: 'geopolitics' },
  { label: 'Culture', tag: 'pop-culture' },
  { label: 'All', tag: '' },
];
// Read ahead: the first chips after For you (the engine reads the same two ahead).
const READ_AHEAD = TOPICS.map((t) => t.tag).filter((t) => t && t !== FOR_YOU).slice(0, 2);
// For you's sections, in the order their first event ranks.
const SECTION: Record<PredictionTopic, string> = {
  africa: 'Around Africa', football: 'Football', crypto: 'Crypto', economy: 'Economy', esports: 'Esports',
  us: 'United States', tech: 'Tech and AI', culture: 'Culture', world: 'World', other: 'More to predict',
};
function sections(events: PredictionEvent[]): { topic: PredictionTopic; events: PredictionEvent[] }[] {
  const out: { topic: PredictionTopic; events: PredictionEvent[] }[] = [];
  for (const e of events) {
    const found = out.find((s) => s.topic === e.topic);
    if (found) found.events.push(e); else out.push({ topic: e.topic, events: [e] });
  }
  return out;
}

// Atlas Predictions' home: its own tab (with the tab bar) and the /predictions page (with a back
// button, for links from elsewhere and the website).
export function PredictionsHome({ inTab = false }: { inTab?: boolean }) {
  const desktop = useDesktop();
  const { getAccessToken } = useAtlasAuth();
  const runIntent = useRunIntent();
  const [claiming, setClaiming] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const { displayCurrency, country } = useSettings();
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState(TOPICS[0]);
  const [tab, setTab] = useState<'discover' | 'positions'>('discover');
  // A search starts from two letters.
  const search = query.trim().length >= 2 ? query : '';
  const forYou = topic.tag === FOR_YOU && !search;
  const feed = usePredictionFeed(country, forYou);
  // For you falls back to today's busiest if the ranked feed can't load.
  const tag = search || topic.tag === FOR_YOU ? '' : topic.tag;
  const { markets, events, loading, error, reload } = usePredictionMarkets(search, tag, country, !forYou || !!feed.error);
  usePrefetchTopics(READ_AHEAD, country, !feed.loading || !!feed.events?.length);
  // Whole events, drawn like For you's, when the engine sends them; else one card per market.
  const count = events ? events.length : markets?.length;
  const [scrolled, setScrolled] = useState(false);
  const home = countryName(country);
  const { account, availability, error: accountError, reload: reloadAccount } = usePredictionAccount(displayCurrency);
  const claim = async (p: PredictionPosition) => {
    setClaiming(p.positionId); setClaimError(null);
    try {
      const q = await predictionQuote(getAccessToken, { side: 'redeem', tokenId: p.tokenId, amount: { amount: '1', currency: displayCurrency } });
      const final = await runIntent(() => executePrediction(getAccessToken, q.quoteId));
      if (final?.state === 'failed') setClaimError(final.error ?? 'Claim did not settle.');
      reloadAccount();
    } catch (e) { setClaimError(e instanceof Error ? e.message : 'Claim could not finish.'); }
    finally { setClaiming(null); }
  };
  const heading = search ? 'Search results' : tag ? topic.label : 'Top markets';
  // The note and history link wait until there is something on the screen above them.
  const busy = tab === 'discover'
    ? (forYou && !feed.error ? feed.loading && !feed.events?.length : loading && !count && !error)
    : !account;
  const fade = colors.bgBase.length === 7 ? colors.bgBase + '00' : 'transparent';
  return (
    <Screen stickyTitle="Predictions" onRefresh={() => { reload(); feed.reload(); reloadAccount(); }}>
      {inTab ? <Text variant="title">Predictions</Text> : <BackHeader title="Predictions" />}

      <View style={styles.brandRow}>
        <Image source={require('../../../assets/images/icon.png')} style={styles.brand} contentFit="cover" />
        <Text variant="caption" color="textSecondary" style={styles.byline}>Atlas Predictions · Powered by Polymarket</Text>
      </View>

      <View style={styles.tabs}>
        {(['discover', 'positions'] as const).map((key) => (
          <Pressable key={key} onPress={() => setTab(key)} accessibilityRole="tab"
            accessibilityState={{ selected: tab === key }} style={[styles.tab, tab === key && styles.tabActive]}>
            <Text variant="bodyStrong" color={tab === key ? 'textPrimary' : 'textSecondary'}>
              {key === 'discover' ? 'Explore' : 'Your predictions'}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Search and topics stay at the top while the markets scroll, with the trading balance (what
          predictions are paid from) beside the search. */}
      {tab === 'discover' ? (
        <Pinned aside={<TradingBalancePill />}>
          <Field clearable value={query} onChangeText={setQuery} placeholder="Search events, teams or topics"
            accessibilityLabel="Search prediction markets" autoCapitalize="none"
            prefix={<Icon name="search" color="textSecondary" />} />
          {/* The row runs to the screen's edges and fades there, so it reads as one you swipe. */}
          <View style={styles.topicsBleed}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.topics}
            scrollEventThrottle={32} onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.x > 4)}>
            {TOPICS.map((t) => {
              const on = t.label === topic.label && !search;
              return (
                <Pressable key={t.label} onPress={() => { setTopic(t); setQuery(''); }}
                  accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={({ pressed }) => [styles.chip, on && styles.chipActive, pressed && styles.pressed]}>
                  <Text variant="label" color={on ? 'textOnAccent' : 'textSecondary'}>{t.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {scrolled ? <LinearGradient pointerEvents="none" colors={[colors.bgBase, fade]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={[styles.edge, styles.edgeLeft]} /> : null}
          <LinearGradient pointerEvents="none" colors={[fade, colors.bgBase]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={[styles.edge, styles.edgeRight]} />
          </View>
        </Pinned>
      ) : null}

      {tab === 'discover' && forYou && !feed.error ? <>
        {feed.loading && !feed.events?.length ? <ActivityIndicator color={colors.accentPink} style={styles.loading} /> : null}
        {feed.events?.length ? <EventCard event={feed.events[0]} hero overline={home ? `Big today in ${home}` : 'Big today'} /> : null}
        {feed.events ? sections(feed.events.slice(1)).map((section) => (
          <View key={section.topic} style={styles.section}>
            <Text variant="heading">{SECTION[section.topic]}</Text>
            <View style={styles.markets}>
              {section.events.slice(0, 3).map((e) => <View key={e.eventId} style={desktop ? styles.half : styles.full}><EventCard event={e} /></View>)}
            </View>
          </View>
        )) : null}
      </> : tab === 'discover' ? <>
        <View style={styles.sectionHeading}>
          <Text variant="heading">{heading}</Text>
          {count ? <Text variant="caption" color="textSecondary">{count} open</Text> : null}
        </View>
        {loading && !count ? <ActivityIndicator color={colors.accentPink} style={styles.loading} /> : null}
        {error ? <Card style={styles.gap}><Text color="danger">{error}</Text><PillButton label="Try again" onPress={reload} size="sm" /></Card> : null}
        {!loading && !error && count === 0 ? (
          <Card style={styles.empty}>
            <Icon name="search" size={22} color="accentPinkTint" />
            <Text color="textSecondary" style={styles.center}>No open markets match this yet. Try another name or topic.</Text>
          </Card>
        ) : null}
        <View style={styles.markets}>
          {events ? events.map((e) => <View key={e.eventId} style={desktop ? styles.half : styles.full}><EventCard event={e} /></View>)
            : markets?.map((m) => <MarketCard key={m.marketId} market={m} wide={desktop} />)}
        </View>
      </> : <>
        <View style={styles.cash}>
          <View style={styles.cashTop}>
            <View style={styles.cashIcon}><Icon name="wallet-outline" color="accentPinkTint" size={18} /></View>
            <Text variant="label" color="textSecondary">Predictions cash</Text>
          </View>
          <Text variant="title" style={styles.cashValue}>{account ? formatMoney(account.cash) : '—'}</Text>
          <Text variant="caption" color="textSecondary">Ready for your next prediction, or to return to your Atlas balance.</Text>
          <PillButton label="Return cash to Atlas" icon="arrow-down" tone="secondary" size="sm"
            disabled={!account || Number(account.cashUnits) <= 0}
            onPress={() => router.push('/predictions/cash')} />
        </View>
        {accountError ? <Text color="danger">{accountError}</Text> : null}
        {claimError ? <Text color="danger">{claimError}</Text> : null}
        {availability?.reason ? <Text variant="caption" color="textSecondary">{availability.reason}</Text> : null}
        {!account ? <ActivityIndicator color={colors.accentPink} style={styles.loading} /> : account.positions.length === 0 ? (
          <Card style={styles.empty}>
            <View style={styles.emptyIcon}><Icon name="planet-outline" size={26} color="accentPinkTint" /></View>
            <Text variant="bodyStrong" style={styles.center}>Your first prediction starts here.</Text>
            <Text color="textSecondary" style={styles.center}>Explore an event and pick the outcome you believe in.</Text>
            <PillButton label="Explore markets" onPress={() => setTab('discover')} />
          </Card>
        ) : account.positions.map((p) => {
          const up = Number(p.pnl.amount) >= 0;
          return (
            <Pressable key={p.positionId} disabled={!p.marketId}
              onPress={() => router.push({ pathname: '/predictions/[marketId]', params: { marketId: p.marketId, tokenId: p.tokenId } })}
              style={({ pressed }) => [styles.position, pressed && styles.pressed]}>
              <View style={styles.positionTop}>
                <MarketArt uri={p.iconUrl} question={p.question} size={40} />
                <View style={styles.positionText}>
                  <Text variant="bodyStrong" numberOfLines={2}>{p.question}</Text>
                  <View style={styles.positionMeta}>
                    <View style={styles.outcomeChip}><Text variant="label" color="accentPinkTint">{p.outcome}</Text></View>
                    <Text variant="caption" color="textSecondary">{Number(p.shares).toFixed(2)} shares</Text>
                  </View>
                </View>
              </View>
              <View style={styles.positionNumbers}>
                <View>
                  <Text variant="caption" color="textSecondary">Worth now</Text>
                  <Text variant="bodyStrong">{formatMoney(p.value)}</Text>
                </View>
                <View style={styles.right}>
                  <Text variant="caption" color="textSecondary">Return</Text>
                  <Text variant="bodyStrong" color={up ? 'success' : 'danger'}>{up ? '+' : ''}{formatMoney(p.pnl)}</Text>
                </View>
              </View>
              {p.redeemable ? <PillButton label="Claim winnings" size="sm" loading={claiming === p.positionId} disabled={claiming !== null} onPress={() => claim(p)} /> : null}
            </Pressable>
          );
        })}
      </>}

      {busy ? null : <View style={styles.footer}>
        <View style={styles.risk}>
          <Text variant="caption" color="textSecondary" style={styles.flex}>
            A winning share pays out; a losing one can become worth nothing. Prices show the market&apos;s view, not a promise.
          </Text>
        </View>
        <Pressable onPress={() => router.push('/transactions')} accessibilityRole="button" style={styles.historyLink}>
          <Icon name="time-outline" color="accentPinkTint" size={16} />
          <Text variant="label" color="accentPinkTint">Your transaction history</Text>
        </Pressable>
      </View>}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: -spacing.xs },
  brand: { width: 18, height: 18, borderRadius: 5 },
  // Wraps under itself on a narrow phone instead of running off the edge.
  byline: { flexShrink: 1 },
  tabs: { flexDirection: 'row', gap: spacing.xs, padding: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.bgTabBar },
  tab: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm + 2, borderRadius: radii.pill },
  tabActive: { backgroundColor: colors.bgSurface },
  // The topic row runs to the screen's edges, so it reads as scrollable.
  topicsBleed: { marginHorizontal: -spacing.lg },
  edge: { position: 'absolute', top: 0, bottom: 0, width: 36 },
  edgeLeft: { left: 0 },
  edgeRight: { right: 0 },
  section: { gap: spacing.md, marginTop: spacing.sm },
  full: { width: '100%' },
  half: { width: '48%', flexGrow: 1 },
  topics: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  chip: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radii.pill, backgroundColor: colors.bgTabBar },
  chipActive: { backgroundColor: colors.accentPink },
  pressed: { opacity: 0.85 },
  sectionHeading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.xs },
  loading: { marginVertical: spacing.xl },
  gap: { gap: spacing.md },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
  emptyIcon: { width: 52, height: 52, borderRadius: radii.pill, backgroundColor: colors.accentPinkMuted, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  markets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cash: { gap: spacing.sm, padding: spacing.xl, borderRadius: radii.lg, backgroundColor: colors.bgTabBar },
  cashTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cashIcon: { width: 32, height: 32, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentPinkMuted },
  cashValue: { fontSize: 32, lineHeight: 38 },
  position: { gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.bgSurface },
  positionTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  positionText: { flex: 1, gap: spacing.sm },
  positionMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  outcomeChip: { backgroundColor: colors.accentPinkMuted, borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xxs },
  positionNumbers: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  right: { alignItems: 'flex-end' },
  footer: { gap: spacing.md, marginTop: spacing.sm },
  risk: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  flex: { flex: 1 },
  historyLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
}));
