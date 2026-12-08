import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { bankTransferStatus, openBankTransfer, quoteBankTransfer } from '@/api/bank-transfer';
import { EngineTimeout, EngineUnreachable } from '@/api/client';
import type { BankTransfer, BankTransferQuote, BankTransferState } from '@/api/contract';
import { errorMessage, useAtlasAuth } from '@/auth/context';
import { AmountInput } from '@/components/amount-input';
import { MoneyError } from '@/components/money-error';
import { BackHeader } from '@/components/ui/back-header';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { formatExactMoney, formatMoney } from '@/format/money';
import { useAddMoney } from '@/funding/add-money';
import { useSettings } from '@/settings/context';
import { colors, radii, spacing, themedStyles } from '@/theme';

const PROGRESS: Record<BankTransferState, string> = {
  waiting: 'Waiting for your transfer',
  received: 'Transfer received',
  processing: 'Adding it to your balance',
  review: 'This payment is being checked',
  completed: 'Added to your balance',
  failed: 'This transfer didn’t go through',
  expired: 'This account has expired',
};
const FINAL: BankTransferState[] = ['completed', 'failed', 'expired'];

// Add money from any Nigerian bank: a one-time account for an exact amount, and what's
// paid into it lands in the balance as dollars.
export default function AddByBankScreen() {
  const { getAccessToken } = useAtlasAuth();
  const { displayCurrency } = useSettings();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const openAddMoney = useAddMoney();
  const [naira, setNaira] = useState('');
  const [quote, setQuote] = useState<{ naira: string; quote: BankTransferQuote } | null>(null);
  // `blocks`: a refusal (too small) holds the button; a slow or lost connection only says so.
  const [quoteError, setQuoteError] = useState<{ naira: string; message: string; blocks: boolean } | null>(null);
  const [transfer, setTransfer] = useState<BankTransfer | null>(null);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  // They said they've paid: the screen waits on their bank instead of showing the account.
  const [sent, setSent] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Opened from the Add money sheet: leaving before an account opens goes back to that list.
  const opened = useRef(false);
  useEffect(
    () => () => {
      if (from === 'add-money' && !opened.current) openAddMoney();
    },
    [from, openAddMoney],
  );

  // Whole naira only: the one-time accounts take a whole-naira amount.
  const amount = String(Math.floor(Number(naira) || 0));
  const ready = Number(amount) > 0;

  // A preview as the amount settles; nothing opens until the button is pressed.
  useEffect(() => {
    if (!ready || transfer) return;
    let live = true;
    const id = setTimeout(() => {
      quoteBankTransfer(getAccessToken, amount, displayCurrency).then(
        (q) => live && setQuote({ naira: amount, quote: q }),
        (e) => live && setQuoteError({ naira: amount, message: errorMessage(e), blocks: !(e instanceof EngineTimeout || e instanceof EngineUnreachable) }),
      );
    }, 400);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [ready, amount, displayCurrency, getAccessToken, transfer]);
  const preview = quote?.naira === amount ? quote.quote : null;
  const previewError = quoteError?.naira === amount ? quoteError.message : null;
  const refused = quoteError?.naira === amount && quoteError.blocks;

  // Follow the account until the money is in, and count down its lock.
  useEffect(() => {
    if (!transfer || FINAL.includes(transfer.state)) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(async () => {
      try {
        setTransfer(await bankTransferStatus(getAccessToken, transfer.id, displayCurrency));
      } catch {
        // A missed check is retried on the next tick.
      }
    }, 5000);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [transfer, getAccessToken, displayCurrency]);

  const open = async () => {
    setOpening(true);
    setProblem(null);
    try {
      setTransfer(await openBankTransfer(getAccessToken, amount, displayCurrency));
      opened.current = true;
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setOpening(false);
    }
  };

  const copy = async (key: string, value: string) => {
    await Clipboard.setStringAsync(value);
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
  };

  const secondsLeft = transfer ? Math.max(0, Math.floor((transfer.expiresAtUnixMs - now) / 1000)) : 0;

  return (
    <Screen>
      <BackHeader title="Bank transfer" />
      {!transfer ? (
        <>
          <AmountInput label="How much do you want to add?" value={naira} onChange={setNaira} currency="NGN" />
          {preview ? (
            <Card style={styles.card}>
              {/* What's typed is what lands; everything else is one fee on top, so the lines add
                  up: the partner's fee, its delivery to the wallet and the rate, together. */}
              <Row label="You transfer" value={formatMoney(preview.pay)} strong />
              <Row label="You get" value={formatMoney(preview.receive)} />
              <Row
                label="Fee"
                value={preview.receive.currency === preview.pay.currency
                  ? formatMoney({ amount: Math.max(0, Number(preview.pay.amount) - Number(preview.receive.amount)).toFixed(2), currency: preview.pay.currency })
                  : preview.totalFee ? formatMoney(preview.totalFee) : `${formatMoney(preview.fee)} + ${preview.networkFee}`}
              />
              <Row label="Rate" value={preview.rate} />
            </Card>
          ) : null}
          {previewError ? <Text color="danger">{previewError}</Text> : null}
          {problem ? <MoneyError message={problem} /> : null}
          {/* The preview only shows the numbers: the account is priced again when it opens, so a slow
              or missing preview never holds the button back. A refusal (too small) does. */}
          <PillButton label="Get account details" loading={opening} disabled={!ready || refused || opening} onPress={open} />
          <Text variant="caption" color="textSecondary">
            You’ll get a one-time account for this exact amount. The rate is locked for about 20 minutes.
          </Text>
        </>
      ) : (
        <TransferPanel
          transfer={transfer}
          secondsLeft={secondsLeft}
          copied={copied}
          onCopy={copy}
          sent={sent}
          onSent={setSent}
          onRestart={() => {
            setSent(false);
            setTransfer(null);
          }}
        />
      )}
    </Screen>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text color="textSecondary">{label}</Text>
      <Text variant={strong ? 'bodyStrong' : 'body'}>{value}</Text>
    </View>
  );
}

// The account to pay while it waits; then the money on its way (a pink arrow) and in (a green check).
export function TransferPanel({
  transfer,
  secondsLeft,
  copied,
  onCopy,
  sent,
  onSent,
  onRestart,
}: {
  transfer: BankTransfer;
  secondsLeft: number;
  copied: string | null;
  onCopy: (key: string, value: string) => void;
  sent: boolean;
  onSent: (sent: boolean) => void;
  onRestart: () => void;
}) {
  if (transfer.state === 'waiting' && !sent) {
    return (
      <>
        <View style={styles.hero}>
          <Text variant="caption" color="textSecondary">
            Send exactly
          </Text>
          <Text selectable variant="title">
            {formatExactMoney(transfer.pay)}
          </Text>
          <CopyChip label="Copy amount" copied={copied === 'amount'} onPress={() => onCopy('amount', transfer.pay.amount)} />
        </View>
        <Card style={styles.card}>
          <View>
            <Text variant="bodyStrong">{transfer.bankName}</Text>
            <Text variant="caption" color="textSecondary">
              {transfer.accountName}
            </Text>
          </View>
          <Pressable
            onPress={() => onCopy('account', transfer.accountNumber)}
            accessibilityRole="button"
            accessibilityLabel={`Copy ${transfer.accountNumber}`}
            style={({ pressed }) => [styles.copy, pressed && styles.pressed]}>
            <Text selectable variant="heading" style={styles.copyText}>
              {grouped(transfer.accountNumber)}
            </Text>
            <Icon
              name={copied === 'account' ? 'checkmark-circle' : 'copy-outline'}
              size={20}
              color={copied === 'account' ? 'success' : 'accentPinkTint'}
            />
          </Pressable>
          <Row label="You get" value={formatMoney(transfer.receive)} strong />
        </Card>
        <Text variant="caption" color={secondsLeft < 300 ? 'danger' : 'textSecondary'} style={styles.center}>
          {secondsLeft > 0
            ? `Send within ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')} from your own account. Fidelity Bank won’t work.`
            : 'The time to send has run out. Don’t send to this account.'}
        </Text>
        {secondsLeft > 0 ? <PillButton label="I’ve sent it" onPress={() => onSent(true)} /> : null}
      </>
    );
  }
  const stopped = transfer.state === 'failed' || transfer.state === 'expired';
  const done = transfer.state === 'completed';
  return (
    <>
      <View style={styles.hero}>
        <View style={[styles.badge, done && styles.badgeDone, stopped && styles.badgeFailed]}>
          <Icon name={stopped ? 'close' : done ? 'checkmark' : 'arrow-down'} size={30} color="textOnAccent" />
        </View>
        <Text variant="caption" color="textSecondary">
          {transfer.state === 'waiting' ? 'Waiting for your bank' : PROGRESS[transfer.state]}
        </Text>
        <Text variant="title">{formatMoney(transfer.receive)}</Text>
      </View>
      <Card style={styles.card}>
        <Row label="You sent" value={formatExactMoney(transfer.pay)} />
        <Row label="To" value={`${transfer.bankName} · ${transfer.accountNumber.slice(-4)}`} />
      </Card>
      {transfer.message ? <Text color="textSecondary">{transfer.message}</Text> : null}
      {stopped ? <PillButton label="Start again" tone="secondary" onPress={onRestart} /> : null}
      {done ? <PillButton label="Done" onPress={() => router.navigate('/')} /> : null}
      {transfer.state === 'waiting' ? (
        <Pressable onPress={() => onSent(false)} hitSlop={8} accessibilityRole="button" style={styles.link}>
          <Text variant="label" color="accentPinkTint">
            See account details
          </Text>
        </Pressable>
      ) : null}
    </>
  );
}

function CopyChip({ label, copied, onPress }: { label: string; copied: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
      <Icon name={copied ? 'checkmark' : 'copy-outline'} size={14} color={copied ? 'success' : 'accentPinkTint'} />
      <Text variant="label" color={copied ? 'success' : 'accentPinkTint'}>
        {copied ? 'Copied' : label}
      </Text>
    </Pressable>
  );
}

// "9189269390" → "918 926 9390", easier to read out; copying keeps the plain digits.
const grouped = (n: string) => (n.length === 10 ? `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}` : n);

const styles = themedStyles(() => ({
  card: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  copy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.bgSurfaceAlt,
  },
  copyText: {
    flex: 1,
  },
  pressed: {
    opacity: 0.8,
  },
  hero: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    marginTop: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.bgSurface,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    backgroundColor: colors.accentPink,
  },
  badgeDone: {
    backgroundColor: colors.success,
  },
  badgeFailed: {
    backgroundColor: colors.danger,
  },
  center: {
    textAlign: 'center',
  },
  link: {
    alignSelf: 'center',
    paddingVertical: spacing.xs,
  },
}));
