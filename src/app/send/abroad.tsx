import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import type { Money, PayoutCountry, PayoutQuote, SendQuote } from '@/api/contract';
import { StillSettling, useRunIntent } from '@/api/intents';
import { executePayout, listPayoutCountries, requestPayoutQuote } from '@/api/payouts';
import { executeSend, HANDLE_RE, normaliseHandle, requestSendQuote } from '@/api/send';
import { useHandleLookup } from '@/api/use-handle-lookup';
import { useLiveQuote } from '@/api/use-live-quote';
import { errorMessage, useAtlasAuth } from '@/auth/context';
import { AmountInput } from '@/components/amount-input';
import { MoneyError } from '@/components/money-error';
import { ProfileAvatar } from '@/components/profile-avatar';
import { QuoteTimer } from '@/components/quote-timer';
import { ResultView } from '@/components/result-view';
import { oneFee } from '@/components/send/send-review';
import { SpendableCard } from '@/components/send/spendable-card';
import { BackHeader } from '@/components/ui/back-header';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Flag } from '@/components/ui/flag';
import { PillButton } from '@/components/ui/pill-button';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { formatForeignMoney, formatMoney, hiddenMoney } from '@/format/money';
import { useBackToWithdraw } from '@/funding/withdraw';
import { useSettings } from '@/settings/context';
import { friendlyTxError } from '@/signing/errors';
import { colors, radii, spacing, themedStyles } from '@/theme';

type Phase =
  | { kind: 'edit' }
  | { kind: 'sending' }
  | { kind: 'done'; arrived: boolean; label: string }
  | { kind: 'failed'; message: string };

const short = (address: string) => (address.length > 14 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address);
const WALLET = /^0x[0-9a-fA-F]{40}$/;
// Addresses of chains a country's coin can't reach: Sui and Aptos (0x + 64), Solana, Stellar, NEAR.
const OTHER_CHAIN = /^(0x[0-9a-fA-F]{64}|[1-9A-HJ-NP-Za-km-z]{32,44}|G[A-Z2-7]{55}|[a-z0-9_-]+\.near)$/;

// Someone on Atlas is paid with a send to their Spendable; anyone else with a payout on Celo.
type Quote = { expiresAtUnixMs: number } & ({ via: 'atlas'; q: SendQuote } | { via: 'celo'; q: PayoutQuote });

// Pay out abroad, in the country's own currency: to an @handle on Atlas (dollars in their Spendable,
// ready for anything) or to a Celo address (the country's coin: KESm, CADm, …). One amount, one confirm.
export default function PayoutAbroadScreen() {
  const { country: code } = useLocalSearchParams<{ country?: string }>();
  const { getAccessToken } = useAtlasAuth();
  const { displayCurrency, stealthMode } = useSettings();
  const runIntent = useRunIntent();

  const [country, setCountry] = useState<PayoutCountry | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [address, setAddress] = useState('');
  const [amount, setAmount] = useState('');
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

  const coin = country?.coin ?? null;
  const unit = country?.currency ?? displayCurrency;
  const to = address.trim();
  const valid = WALLET.test(to);
  // "@ada" or "ada"; the start of an address isn't a handle.
  const handle = /^0x/i.test(to) ? '' : normaliseHandle(to);
  const isHandle = HANDLE_RE.test(handle);
  const lookup = useHandleLookup(isHandle ? handle : null);
  const recipient = lookup.state === 'found' ? lookup.recipient : null;
  const value = Number(amount) || 0;
  const request = useCallback(async (): Promise<Quote> => {
    const money: Money = { amount: value.toFixed(2), currency: unit };
    if (recipient) {
      const q = await requestSendQuote(getAccessToken, {
        destination: { type: 'atlas', handle: recipient.handle },
        amount: money,
        displayCurrency,
      });
      return { via: 'atlas', q, expiresAtUnixMs: q.expiresAtUnixMs };
    }
    const q = await requestPayoutQuote(getAccessToken, { country: country?.code ?? '', address: to, amount: money, displayCurrency });
    return { via: 'celo', q, expiresAtUnixMs: q.expiresAtUnixMs };
  }, [getAccessToken, country, recipient, to, unit, value, displayCurrency]);
  const { quote, quoting, error, secondsLeft, reload } = useLiveQuote(
    country && value > 0 && (valid || recipient) ? request : null,
    phase.kind === 'edit',
  );

  const paste = async () => {
    const text = (await Clipboard.getStringAsync()).trim();
    if (text) setAddress(text);
  };

  const show = (m: Money) =>
    stealthMode ? hiddenMoney(m.currency) : m.currency === displayCurrency ? formatMoney(m) : formatForeignMoney(m);

  const send = async () => {
    if (!quote) return;
    const who = quote.via === 'atlas' ? quote.q.destinationLabel : short(quote.q.address);
    const label = `${show(quote.q.receive)} to ${who}`;
    setPhase({ kind: 'sending' });
    try {
      const final = await runIntent(() =>
        quote.via === 'atlas' ? executeSend(getAccessToken, quote.q.quoteId) : executePayout(getAccessToken, quote.q.quoteId));
      if (!final) setPhase({ kind: 'edit' });
      else if (final.state === 'failed') setPhase({ kind: 'failed', message: final.error ?? "The payout didn't go through. Nothing left your balance." });
      else setPhase({ kind: 'done', arrived: final.state === 'filled', label });
    } catch (e) {
      if (e instanceof StillSettling) setPhase({ kind: 'done', arrived: false, label });
      else setPhase({ kind: 'failed', message: friendlyTxError(e) });
    }
  };

  const feeOf = (from: Quote) => {
    const fee = from.via === 'atlas' ? oneFee(from.q.fee, from.q.networkFee) : from.q.fee;
    return Number(fee.amount) > 0 ? show(fee) : 'Free';
  };

  if (phase.kind === 'done' && country) {
    return (
      <ResultView
        moment="send"
        title={phase.arrived ? 'Paid out' : 'On its way'}
        subtitle={`${phase.label}.`}>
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
                placeholder="@handle or Celo address"
                value={address}
                onChangeText={setAddress}
                autoCapitalize="none"
                autoCorrect={false}
                clearable
                clearLabel="Clear"
                accessibilityLabel="Their @handle or Celo address"
              />
            </View>
            <Pressable onPress={paste} accessibilityRole="button" style={({ pressed }) => [styles.paste, pressed && styles.pressed]}>
              <Text variant="label" color="accentPinkTint">Paste</Text>
            </Pressable>
          </View>
          {recipient ? (
            <Card style={styles.friend}>
              <ProfileAvatar photo={recipient.avatar} initial={(recipient.displayName || recipient.handle)[0].toUpperCase()}
                label={`Profile photo of @${recipient.handle}`} size={44} />
              <View style={styles.friendText}>
                <Text variant="bodyStrong" numberOfLines={1}>{recipient.displayName ?? `@${recipient.handle}`}</Text>
                <Text variant="caption" color="textSecondary">{`@${recipient.handle}`}</Text>
              </View>
            </Card>
          ) : lookup.state === 'looking' ? (
            <Text color="textSecondary">{`Looking up @${handle}…`}</Text>
          ) : lookup.state === 'none' || lookup.state === 'error' ? (
            <Text color={lookup.state === 'none' ? 'textSecondary' : 'danger'}>{lookup.message}</Text>
          ) : to.length > 2 && !valid ? (
            <Text color="danger">
              {OTHER_CHAIN.test(to)
                ? `${coin ?? country.currency} only arrives on Celo. Use a Celo address.`
                : 'That isn’t a handle or a Celo address.'}
            </Text>
          ) : null}
          <AmountInput label="They get" value={amount} onChange={setAmount} currency={unit} />

          {quote ? (
            <Card variant="outlined" style={styles.review}>
              <View style={styles.head}>
                <Flag code={country.code} size={20} />
                <Text variant="bodyStrong">{quote.via === 'atlas' ? quote.q.destinationLabel : short(quote.q.address)}</Text>
              </View>
              <Row label="They get" value={show(quote.q.receive)} strong />
              <Row label="Arrives in" value={quote.via === 'atlas' ? 'Their Atlas balance' : `${quote.q.coin} on Celo`} />
              <Row label="Fee" value={feeOf(quote)} />
              {quote.via === 'atlas' && quote.q.gasTopup && Number(quote.q.gasTopup.amount) > 0
                ? <Row label="Gas top-up (one time)" value={show(quote.q.gasTopup)} /> : null}
              <Row label="You pay" value={show(quote.q.send)} strong />
              {quote.via === 'celo' ? <Row label="Rate" value={quote.q.rate} /> : null}
              <QuoteTimer
                text={quoting ? 'Updating…' : quote.via === 'celo' ? `${quote.q.eta} · held for ${secondsLeft}s` : `Held for ${secondsLeft}s`}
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
            label={quote ? `Pay ${show(quote.q.receive)}` : 'Pay out'}
            icon="arrow-up"
            disabled={!quote || quoting}
            loading={phase.kind === 'sending'}
            onPress={send}
            style={styles.cta}
          />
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
  friend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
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
