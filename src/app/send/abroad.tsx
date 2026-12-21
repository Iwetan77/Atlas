import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import type { PayoutCountry, PayoutQuote } from '@/api/contract';
import { StillSettling, useRunIntent } from '@/api/intents';
import { executePayout, listPayoutCountries, requestPayoutQuote } from '@/api/payouts';
import { useLiveQuote } from '@/api/use-live-quote';
import { errorMessage, useAtlasAuth } from '@/auth/context';
import { AmountInput } from '@/components/amount-input';
import { MoneyError } from '@/components/money-error';
import { QuoteTimer } from '@/components/quote-timer';
import { ResultView } from '@/components/result-view';
import { SpendableCard } from '@/components/send/spendable-card';
import { BackHeader } from '@/components/ui/back-header';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Flag } from '@/components/ui/flag';
import { Icon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { formatMoney, hiddenMoney } from '@/format/money';
import { useBackToWithdraw } from '@/funding/withdraw';
import { useSettings } from '@/settings/context';
import { friendlyTxError } from '@/signing/errors';
import { colors, radii, spacing, themedStyles } from '@/theme';

type Phase =
  | { kind: 'edit' }
  | { kind: 'sending' }
  | { kind: 'done'; arrived: boolean; quote: PayoutQuote }
  | { kind: 'failed'; message: string };

const short = (address: string) => (address.length > 14 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address);
const WALLET = /^0x[0-9a-fA-F]{40}$/;
// Addresses of chains a country's coin can't reach: Sui and Aptos (0x + 64), Solana, Stellar, NEAR.
const OTHER_CHAIN = /^(0x[0-9a-fA-F]{64}|[1-9A-HJ-NP-Za-km-z]{32,44}|G[A-Z2-7]{55}|[a-z0-9_-]+\.near)$/;
const HANDLE = /^@[A-Za-z0-9_]{3,20}$/;

// Pay out abroad: their Celo wallet, their own coin (KESm, GHSm, …) or USDT, the amount, one
// confirm. Both are paid on Celo, so only a Celo address can receive them; USDT is counted in dollars.
// Someone on Atlas is paid with Send instead: dollars in their Spendable, ready for anything.
export default function PayoutAbroadScreen() {
  const { country: code } = useLocalSearchParams<{ country?: string }>();
  const { getAccessToken } = useAtlasAuth();
  const { displayCurrency, stealthMode } = useSettings();
  const runIntent = useRunIntent();

  const [country, setCountry] = useState<PayoutCountry | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [address, setAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'edit' });
  useBackToWithdraw(phase.kind === 'done');

  useEffect(() => {
    let live = true;
    listPayoutCountries().then(
      (r) => {
        if (!live) return;
        const found = r.countries.find((c) => c.code === code && c.to === 'wallet');
        if (found) setCountry(found);
        else setLoadError("Paying out there isn't available.");
      },
      (e) => { if (live) setLoadError(errorMessage(e)); },
    );
    return () => { live = false; };
  }, [code]);

  const coins = country?.coins?.length ? country.coins : country?.coin ? [country.coin] : [];
  const coin = picked && coins.includes(picked) ? picked : coins[0];
  const dollars = coin === 'USDT';
  const unit = dollars ? 'USD' : (country?.currency ?? displayCurrency);
  const pick = (next: string) => {
    if (next === coin) return;
    // An amount in shillings isn't one in dollars: start it again.
    setPicked(next);
    setAmount('');
  };
  const to = address.trim();
  const isHandle = HANDLE.test(to);
  const valid = WALLET.test(to);
  const value = Number(amount) || 0;
  const request = useCallback(
    () =>
      requestPayoutQuote(getAccessToken, {
        country: country?.code ?? '',
        address: to,
        ...(coin ? { coin } : {}),
        amount: { amount: value.toFixed(2), currency: unit },
        displayCurrency,
      }),
    [getAccessToken, country, to, coin, unit, value, displayCurrency],
  );
  const { quote, quoting, error, secondsLeft, reload } = useLiveQuote(
    country && value > 0 && valid ? request : null,
    phase.kind === 'edit',
  );

  const paste = async () => {
    const text = (await Clipboard.getStringAsync()).trim();
    if (text) setAddress(text);
  };

  const send = async () => {
    if (!quote) return;
    setPhase({ kind: 'sending' });
    try {
      const final = await runIntent(() => executePayout(getAccessToken, quote.quoteId));
      if (!final) setPhase({ kind: 'edit' });
      else if (final.state === 'failed') setPhase({ kind: 'failed', message: final.error ?? "The payout didn't go through. Nothing left your balance." });
      else setPhase({ kind: 'done', arrived: final.state === 'filled', quote });
    } catch (e) {
      if (e instanceof StillSettling) setPhase({ kind: 'done', arrived: false, quote });
      else setPhase({ kind: 'failed', message: friendlyTxError(e) });
    }
  };

  const show = (m: PayoutQuote['receive']) => (stealthMode ? hiddenMoney(m.currency) : formatMoney(m));
  const who = (q: PayoutQuote) => q.handle ?? short(q.address);

  if (phase.kind === 'done' && country) {
    const q = phase.quote;
    return (
      <ResultView
        moment="send"
        title={phase.arrived ? 'Paid out' : 'On its way'}
        subtitle={`${show(q.receive)} to ${who(q)}.`}>
        <PillButton label="Done" onPress={() => router.navigate('/')} />
      </ResultView>
    );
  }

  return (
    <Screen>
      <BackHeader title={country ? `Pay out to ${country.name}` : 'Pay out'} />
      <SpendableCard />
      {!country ? (
        loadError ? <MoneyError message={loadError} /> : <ActivityIndicator color={colors.accentPink} />
      ) : (
        <>
          <View style={styles.addressRow}>
            <View style={styles.addressField}>
              <Field
                placeholder="Celo address (0x…)"
                value={address}
                onChangeText={setAddress}
                autoCapitalize="none"
                autoCorrect={false}
                clearable
                clearLabel="Clear address"
                accessibilityLabel="Celo address"
              />
            </View>
            <Pressable onPress={paste} accessibilityRole="button" style={({ pressed }) => [styles.paste, pressed && styles.pressed]}>
              <Text variant="label" color="accentPinkTint">Paste</Text>
            </Pressable>
          </View>
          {to.length > 0 && !valid && !to.startsWith('@') ? (
            <Text color="danger">
              {OTHER_CHAIN.test(to)
                ? `${coin ?? country.currency} only arrives on Celo. Use a Celo address.`
                : 'That isn’t a Celo address.'}
            </Text>
          ) : null}
          {isHandle ? (
            <Pressable
              onPress={() => router.replace({ pathname: '/send/friend', params: { to: to.slice(1), from: 'withdraw' } })}
              accessibilityRole="button"
              accessibilityLabel={`Send to ${to} with Atlas Friends`}
              style={({ pressed }) => [styles.friend, pressed && styles.pressed]}>
              <View style={styles.friendIcon}>
                <Icon name="paper-plane-outline" size={18} color="textOnAccent" />
              </View>
              <View style={styles.friendText}>
                <Text variant="bodyStrong">{`Send to ${to}`}</Text>
                <Text variant="caption" color="textSecondary">Atlas Friends, instant and free</Text>
              </View>
              <Icon name="chevron-forward" size={18} color="textSecondary" />
            </Pressable>
          ) : (
          <>
          {coins.length > 1 ? (
            <View style={styles.coins} accessibilityRole="radiogroup" accessibilityLabel="They get it as">
              {coins.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => pick(c)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: c === coin }}
                  style={({ pressed }) => [styles.chip, c === coin && styles.chipOn, pressed && styles.pressed]}>
                  <Text variant="label" color={c === coin ? 'textOnAccent' : 'textPrimary'}>{c}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <AmountInput label="They get" value={amount} onChange={setAmount} currency={unit} />

          {quote ? (
            <Card variant="outlined" style={styles.review}>
              <View style={styles.head}>
                <Flag code={country.code} size={20} />
                <Text variant="bodyStrong">{who(quote)}</Text>
              </View>
              <Row label="They get" value={show(quote.receive)} strong />
              <Row label="Arrives as" value={`${quote.coin} on Celo`} />
              <Row label="Fee" value={show(quote.fee)} />
              <Row label="You pay" value={show(quote.send)} strong />
              <Row label="Rate" value={quote.rate} />
              <QuoteTimer
                text={quoting ? 'Updating…' : `${quote.eta} · held for ${secondsLeft}s`}
                onReload={phase.kind === 'edit' ? reload : undefined}
                busy={quoting}
              />
            </Card>
          ) : quoting ? (
            <View style={styles.busy}>
              <ActivityIndicator color={colors.accentPink} />
              <Text color="textSecondary">Getting the rate…</Text>
            </View>
          ) : error ? (
            <MoneyError message={error} />
          ) : null}

          {phase.kind === 'failed' ? <MoneyError message={phase.message} /> : null}
          <PillButton
            label={quote ? `Pay ${show(quote.receive)}` : 'Pay out'}
            icon="arrow-up"
            disabled={!quote || quoting}
            loading={phase.kind === 'sending'}
            onPress={send}
            style={styles.cta}
          />
          </>
          )}
        </>
      )}
    </Screen>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text color="textSecondary">{label}</Text>
      <Text variant={strong ? 'heading' : 'bodyStrong'} style={styles.value} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  addressField: {
    flex: 1,
  },
  paste: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.accentPinkMuted,
  },
  pressed: {
    opacity: 0.8,
  },
  coins: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.bgSurfaceAlt,
  },
  chipOn: {
    backgroundColor: colors.accentPink,
  },
  friend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.bgSurface,
  },
  friendIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentPink,
  },
  friendText: {
    flex: 1,
    gap: 2,
  },
  review: {
    gap: spacing.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.lg,
  },
  value: {
    flexShrink: 1,
    textAlign: 'right',
  },
  busy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  cta: {
    marginTop: spacing.sm,
  },
}));
