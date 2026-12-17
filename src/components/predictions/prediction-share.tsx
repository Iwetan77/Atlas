import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createPredictionShare, usePredictionChart, type PredictionMarket } from '@/api/predictions';
import { errorMessage, useAtlasAuth } from '@/auth/context';
import { BET_CARD_ASPECT, BetCard, type BetCardData } from '@/components/predictions/bet-card';
import { percent } from '@/components/predictions/market-card';
import { ShareImageSheet } from '@/components/share/share-image-sheet';
import { useShareImage } from '@/components/share/use-share-image';
import { Icon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { Text } from '@/components/ui/text';
import { colors, radii, spacing, themedStyles } from '@/theme';

// The question a card asks: inside an event the market is one option ("Arsenal"), so the event says it.
export function cardQuestion(market: PredictionMarket) {
  return market.label && market.event?.title ? `${market.event.title}: ${market.label}` : market.question;
}
export function betCaption(question: string, outcome: string, probability: string, backed: boolean) {
  return backed ? `Join me in this bet on Atlas. ${question} I'm backing ${outcome} at ${percent(probability)}.`
    : `${question} ${outcome} is at ${percent(probability)} on Atlas. What's your call?`;
}

// Share the side you back: a card with the market, your side, its chance and its week, and a short
// link that opens the market on Atlas (its preview in chats is the same card, drawn by the engine).
// Anyone can share a market; `held` is the sides the sharer holds, so the card says "Join me" only then.
export function PredictionShare({ market, tokenId, held, visible, onClose }: {
  market: PredictionMarket; tokenId: string; held: string[]; visible: boolean; onClose: () => void;
}) {
  const { getAccessToken } = useAtlasAuth();
  const insets = useSafeAreaInsets();
  // The side picked here; until one is, the side picked on the market.
  const [picked, setPicked] = useState<string | null>(null);
  const side = picked ?? tokenId;
  const close = () => { setPicked(null); onClose(); };
  const [link, setLink] = useState<{ key: string; url: string; handle: string | null } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const card = useRef<View>(null);
  const { chart } = usePredictionChart(visible ? market.marketId : '', '1W');
  const outcome = market.outcomes.find((o) => o.tokenId === side) ?? market.outcomes[0];
  const backed = held.includes(outcome.tokenId);
  const key = market.marketId + ':' + outcome.tokenId + ':' + backed;
  useEffect(() => {
    if (!visible) return;
    let live = true;
    void Promise.resolve().then(async () => {
      if (!live) return;
      setNotice(null); setPreparing(true);
      try {
        const made = await createPredictionShare(await getAccessToken(), market.marketId, outcome.tokenId, backed);
        if (live) setLink({ key, url: made.url, handle: made.handle });
      } catch (e) { if (live) setNotice(errorMessage(e)); }
      finally { if (live) setPreparing(false); }
    });
    return () => { live = false; };
  }, [visible, key, market.marketId, outcome.tokenId, backed, getAccessToken, retry]);
  const url = link?.key === key ? link.url : null;
  // A side with no history of its own is the other side's complement.
  const own = chart?.series.find((s) => s.tokenId === outcome.tokenId)?.points ?? [];
  const other = chart?.series.find((s) => s.tokenId !== outcome.tokenId)?.points ?? [];
  const points = own.length >= 2 ? own.map(([, p]) => p)
    : market.outcomes.length === 2 && other.length >= 2 ? other.map(([, p]) => 1 - p) : [];
  const question = cardQuestion(market);
  const data: BetCardData = { question, iconUrl: market.iconUrl, outcome: outcome.label, probability: outcome.probability,
    points, handle: link?.handle ?? null, backed };
  const caption = betCaption(question, outcome.label, outcome.probability, backed);
  const message = caption + '\n' + (url ?? '');
  const image = useShareImage(card, BET_CARD_ASPECT, 'atlas-bet.png', 'Share your bet');
  const copy = async () => {
    if (!url) return;
    try { await Clipboard.setStringAsync(message); setNotice('Caption and link copied'); }
    catch { setNotice('Copy failed. Try again.'); }
  };
  const share = () => {
    if (!url) return;
    setNotice(null);
    // The link is made before this tap, so Safari still counts the tap as the user's.
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.share) {
        void navigator.share({ title: backed ? 'Join me in this bet' : "What's your call?", text: caption, url }).catch((e: unknown) => {
          if (!(e instanceof Error && e.name === 'AbortError')) setNotice('Choose an app below or copy the link.');
        });
      } else void copy();
    } else {
      void Share.share({ title: backed ? 'Join me in this bet' : "What's your call?", message, ...(Platform.OS === 'ios' ? { url } : {}) })
        .catch(() => setNotice('Choose an app below or copy the link.'));
    }
  };
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
    <View style={[styles.backdrop, { paddingTop: Math.max(insets.top, spacing.lg), paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
      <View style={styles.sheet}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Text variant="heading" style={styles.flex}>{backed ? 'Share your bet' : 'Share this market'}</Text>
            <Pressable onPress={close} accessibilityLabel="Close" accessibilityRole="button"
              style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
              <Icon name="close" size={22} color="textSecondary" />
            </Pressable>
          </View>
          {market.outcomes.length > 1 ? <View style={styles.sides}>{market.outcomes.map((o) => {
            const on = o.tokenId === outcome.tokenId;
            return <Pressable key={o.tokenId} onPress={() => setPicked(o.tokenId)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={({ pressed }) => [styles.sideChip, on && styles.sideOn, pressed && styles.pressed]}>
              <Text variant="label" color={on ? 'accentPinkTint' : 'textPrimary'} numberOfLines={1}>{o.label} · {percent(o.probability)}</Text>
            </Pressable>;
          })}</View> : null}
          <BetCard ref={card} card={data} />
          <PillButton label="Share" icon="share-social-outline" disabled={!url} loading={preparing && !url} onPress={share} />
          <View style={styles.row}>
            <Pressable style={({ pressed }) => [styles.app, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Share on WhatsApp" disabled={!url}
              onPress={() => void Linking.openURL('https://wa.me/?text=' + encodeURIComponent(message))}>
              <Icon name="logo-whatsapp" size={22} /><Text variant="label">WhatsApp</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [styles.app, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Post on X" disabled={!url}
              onPress={() => void Linking.openURL('https://twitter.com/intent/tweet?text=' + encodeURIComponent(caption) + '&url=' + encodeURIComponent(url ?? ''))}>
              <Text style={styles.x}>𝕏</Text><Text variant="label">Post on X</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [styles.app, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Copy caption and link" disabled={!url}
              onPress={() => void copy()}>
              <Icon name="copy-outline" size={21} /><Text variant="label">Copy link</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [styles.app, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Save the card as an image" disabled={!url}
              onPress={() => void image.share()}>
              <Icon name="image-outline" size={21} /><Text variant="label">Image</Text>
            </Pressable>
          </View>
          {notice ? <Text variant="caption" color="textSecondary" accessibilityLiveRegion="polite">{notice}</Text> : null}
          {!url && !preparing && notice ? <PillButton label="Try again" tone="secondary" size="sm" onPress={() => setRetry((n) => n + 1)} /> : null}
        </ScrollView>
      </View>
    </View>
    <ShareImageSheet options={image.menu} title="Your bet card" />
  </Modal>;
}

const styles = themedStyles(() => ({
  backdrop: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'center', padding: spacing.lg },
  sheet: { width: '100%', maxWidth: 420, maxHeight: '100%', alignSelf: 'center', borderRadius: radii.lg, backgroundColor: colors.bgSurface, overflow: 'hidden' },
  content: { padding: spacing.lg, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  close: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill },
  pressed: { opacity: 0.75, transform: [{ scale: 0.97 }] },
  sides: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  sideChip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border, maxWidth: '100%' },
  sideOn: { backgroundColor: colors.accentPinkMuted, borderColor: colors.accentPinkTint },
  row: { flexDirection: 'row', gap: spacing.sm },
  app: { flex: 1, minHeight: 68, backgroundColor: colors.bgBase, borderWidth: 1, borderColor: colors.border,
    borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, padding: spacing.xs },
  x: { fontSize: 22, lineHeight: 26 },
  flex: { flex: 1 },
}));
