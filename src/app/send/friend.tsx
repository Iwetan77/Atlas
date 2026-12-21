import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import type { Recipient } from '@/api/contract';
import { useRunIntent } from '@/api/intents';
import { executeSend, HANDLE_RE, listFriends, normaliseHandle, requestSendQuote, resolveHandle, starFriend, type AtlasFriend } from '@/api/send';
import { useLiveQuote } from '@/api/use-live-quote';
import { errorMessage, useAtlasAuth } from '@/auth/context';
import { AmountInput } from '@/components/amount-input';
import { ProfileAvatar } from '@/components/profile-avatar';
import { ResultView } from '@/components/result-view';
import { SendReview } from '@/components/send/send-review';
import { BackHeader } from '@/components/ui/back-header';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { SpendableCard } from '@/components/send/spendable-card';
import { formatMoney } from '@/format/money';
import { useSettings } from '@/settings/context';
import { friendlyTxError } from '@/signing/errors';
import { colors, radii, spacing, themedStyles } from '@/theme';
import { useBackToWithdraw } from '@/funding/withdraw';

type Lookup = { state: 'idle' | 'looking' } | { state: 'found'; recipient: Recipient } | { state: 'none' | 'error'; message: string };
type Phase = { kind: 'edit' } | { kind: 'sending' } | { kind: 'done'; label: string } | { kind: 'failed'; message: string };

export default function SendToFriendScreen() {
  const { getAccessToken } = useAtlasAuth();
  const { displayCurrency } = useSettings();
  const runIntent = useRunIntent();

  // Pay out hands someone on Atlas over here with their handle filled in.
  const { to } = useLocalSearchParams<{ to?: string }>();
  const [raw, setRaw] = useState(() => to ?? '');
  // The last lookup, tagged with the handle it's for. Anything newer is still being looked up.
  const [answer, setAnswer] = useState<{ handle: string; lookup: Lookup } | null>(null);
  const [amount, setAmount] = useState('');
  const [phase, setPhase] = useState<Phase>({ kind: 'edit' });
  useBackToWithdraw(phase.kind === 'done');
  // Friends you've paid or starred, to tap instead of typing (none if they can't load).
  const [friends, setFriends] = useState<AtlasFriend[] | null>(null);
  const [tab, setTab] = useState<'recents' | 'favorites'>('recents');
  useEffect(() => {
    let live = true;
    listFriends(getAccessToken).then((list) => { if (live) setFriends(list); }, () => { if (live) setFriends([]); });
    return () => { live = false; };
  }, [getAccessToken]);
  const star = (friend: string, favorite: boolean) => {
    setFriends((now) => now?.map((f) => (f.handle === friend ? { ...f, favorite } : f)) ?? now);
    starFriend(getAccessToken, friend, favorite).then(setFriends, () => {});
  };

  const handle = normaliseHandle(raw);
  const valid = HANDLE_RE.test(handle);
  const lookup: Lookup = !valid ? { state: 'idle' } : answer?.handle === handle ? answer.lookup : { state: 'looking' };
  const recipient = lookup.state === 'found' ? lookup.recipient : null;
  const starred = !!recipient && !!friends?.find((f) => f.handle === recipient.handle)?.favorite;
  const shown = (friends ?? []).filter((f) => (tab === 'favorites' ? f.favorite : f.lastUsedAtUnixMs > 0)).slice(0, 8);
  const value = Number(amount) || 0;

  // Look the handle up once typing pauses.
  useEffect(() => {
    if (!valid) return;
    let live = true;
    const id = setTimeout(async () => {
      let next: Lookup;
      try {
        const found = await resolveHandle(getAccessToken, handle);
        next = found ? { state: 'found', recipient: found } : { state: 'none', message: `No one on Atlas is @${handle}` };
      } catch (e) {
        next = { state: 'error', message: errorMessage(e) };
      }
      if (live) setAnswer({ handle, lookup: next });
    }, 400);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [handle, valid, getAccessToken]);

  const request = useCallback(
    () =>
      requestSendQuote(getAccessToken, {
        destination: { type: 'atlas', handle },
        amount: { amount: value.toFixed(2), currency: displayCurrency },
      }),
    [getAccessToken, handle, value, displayCurrency],
  );
  const { quote, quoting, error, secondsLeft, reload } = useLiveQuote(
    recipient && value > 0 ? request : null,
    phase.kind === 'edit',
  );

  const send = async () => {
    if (!quote || !recipient) return;
    setPhase({ kind: 'sending' });
    try {
      const final = await runIntent(() => executeSend(getAccessToken, quote.quoteId));
      if (!final) setPhase({ kind: 'edit' });
      else if (final.state === 'filled')
        setPhase({ kind: 'done', label: `${formatMoney(quote.receive)} sent to @${recipient.handle}` });
      else setPhase({ kind: 'failed', message: final.error ?? 'The send did not go through.' });
    } catch (e) {
      setPhase({ kind: 'failed', message: friendlyTxError(e) });
    }
  };

  if (phase.kind === 'done') {
    return (
      <ResultView moment="send" title={phase.label} subtitle="It's already in their Atlas balance.">
        <PillButton label="Done" onPress={() => router.navigate('/')} />
      </ResultView>
    );
  }

  return (
    <Screen>
      <BackHeader title="Atlas Friends" />
      <SpendableCard />
      <Field
        prefix="@"
        placeholder="their handle"
        value={raw}
        onChangeText={setRaw}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        accessibilityLabel="Friend's Atlas handle"
      />

      {recipient ? (
        <Card style={styles.recipient}>
          <ProfileAvatar photo={recipient.avatar} initial={(recipient.displayName || recipient.handle)[0].toUpperCase()}
            label={'Profile photo of @' + recipient.handle} size={44} />
          <View style={styles.recipientText}>
            <Text variant="bodyStrong">{recipient.displayName ?? `@${recipient.handle}`}</Text>
            <Text variant="caption" color="textSecondary">
              @{recipient.handle}
            </Text>
          </View>
          <Pressable onPress={() => star(recipient.handle, !starred)} hitSlop={10} accessibilityRole="button"
            accessibilityLabel={starred ? 'Remove from favourites' : 'Add to favourites'}>
            <Icon name={starred ? 'star' : 'star-outline'} size={22} color={starred ? 'accentPink' : 'textSecondary'} />
          </Pressable>
        </Card>
      ) : lookup.state === 'looking' ? (
        <Text color="textSecondary">Looking up @{handle}…</Text>
      ) : lookup.state === 'none' || lookup.state === 'error' ? (
        <Text color={lookup.state === 'none' ? 'textSecondary' : 'danger'}>{lookup.message}</Text>
      ) : raw && !HANDLE_RE.test(handle) ? (
        <Text variant="caption" color="textSecondary">
          Handles are 3–20 letters, numbers or underscores.
        </Text>
      ) : !raw ? (
        <>
          <View style={styles.tabs}>
            {(['recents', 'favorites'] as const).map((t) => (
              <Pressable key={t} onPress={() => setTab(t)} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}
                style={[styles.tab, tab === t && styles.tabOn]}>
                <Text variant="label" color={tab === t ? 'textPrimary' : 'textSecondary'}>{t === 'recents' ? 'Recents' : 'Favourites'}</Text>
              </Pressable>
            ))}
          </View>
          {friends === null ? <ActivityIndicator color={colors.accentPink} />
            : shown.length === 0 ? (
              <Text color="textSecondary">
                {tab === 'favorites' ? 'Tap the star on a friend to keep them here.' : 'Friends you send to show up here.'}
              </Text>
            ) : (
              <Card style={styles.list}>
                {shown.map((f, i) => (
                  <Pressable key={f.handle} onPress={() => setRaw(f.handle)} accessibilityRole="button"
                    accessibilityLabel={`Send to @${f.handle}`}
                    style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && styles.pressed]}>
                    <ProfileAvatar photo={f.avatar} initial={(f.displayName || f.handle)[0].toUpperCase()}
                      label={'Profile photo of @' + f.handle} size={36} />
                    <View style={styles.recipientText}>
                      <Text variant="bodyStrong" numberOfLines={1}>{f.displayName ?? `@${f.handle}`}</Text>
                      <Text variant="caption" color="textSecondary" numberOfLines={1}>@{f.handle}</Text>
                    </View>
                    <Pressable onPress={() => star(f.handle, !f.favorite)} hitSlop={10} accessibilityRole="button"
                      accessibilityLabel={f.favorite ? `Remove @${f.handle} from favourites` : `Add @${f.handle} to favourites`}>
                      <Icon name={f.favorite ? 'star' : 'star-outline'} size={20} color={f.favorite ? 'accentPink' : 'textSecondary'} />
                    </Pressable>
                  </Pressable>
                ))}
              </Card>
            )}
        </>
      ) : null}

      {recipient ? (
        <>
          <AmountInput label="You send" value={amount} onChange={setAmount} currency={displayCurrency} />
          <SendReview quote={quote} quoting={quoting} error={error} secondsLeft={secondsLeft} onReload={phase.kind === 'edit' ? reload : undefined} />
          {phase.kind === 'failed' ? <Text color="danger">{phase.message}</Text> : null}
          <PillButton
            label={`Send to @${recipient.handle}`}
            disabled={!quote || quoting}
            loading={phase.kind === 'sending'}
            onPress={send}
          />
        </>
      ) : null}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  recipient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  recipientText: {
    flex: 1,
    gap: spacing.xxs,
  },
  tabs: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tab: { paddingVertical: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radii.pill },
  tabOn: { backgroundColor: colors.bgSurface },
  list: { paddingVertical: spacing.xs, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  pressed: { opacity: 0.7 },
}));
