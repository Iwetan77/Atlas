import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';


import type { EarnAction, EarnQuote } from '@/api/contract';
import { executeEarnQuote, requestEarnQuote, useEarn } from '@/api/earn';
import { StillSettling, useRunIntent } from '@/api/intents';
import { useLiveQuote } from '@/api/use-live-quote';
import { useAtlasAuth } from '@/auth/context';
import { AmountInput } from '@/components/amount-input';
import { ResultView } from '@/components/result-view';
import { AssetAvatar } from '@/components/trade/asset-avatar';
import { BackHeader } from '@/components/ui/back-header';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { Screen } from '@/components/ui/screen';
import { SelectSheet } from '@/components/ui/select-sheet';
import { Text } from '@/components/ui/text';
import { MoneyError } from '@/components/money-error';
import { type Part, Projection } from '@/components/savings/projection';
import { currencyInfo } from '@/format/currencies';
import { formatMoney, hiddenMoney } from '@/format/money';
import { useSettings } from '@/settings/context';
import { friendlyTxError } from '@/signing/errors';
import { colors, radii, spacing, themedStyles } from '@/theme';

type Phase =
  | { kind: 'edit' }
  | { kind: 'working' }
  | { kind: 'done'; quote: EarnQuote }
  | { kind: 'failed'; message: string };

const CHAIN_NAMES: Record<string, string> = { base: 'Base', solana: 'Solana', stellar: 'Stellar' };
const ASSET_NAMES: Record<string, string> = {
  USDC: 'US dollar coin',
  USDT: 'Tether dollar',
  USDS: 'Sky dollar',
  JupUSD: 'Jupiter dollar',
  EURC: 'Euro coin · moves with the euro',
};

// Savings: put cash from the balance into a lending market and take it out, at its live (variable)
// rate. Each option uses the cash on its own chain; the best rate comes first.
export default function EarnScreen() {
  const { getAccessToken } = useAtlasAuth();
  const { displayCurrency, stealthMode, update } = useSettings();
  const { options, positions, reload } = useEarn();
  const runIntent = useRunIntent();
  const [picked, setPicked] = useState<string | null>(null);
  const option = options?.find((o) => o.optionId === picked) ?? options?.[0];
  const position = positions?.find((p) => p.optionId === option?.optionId);
  const chainName = option ? (CHAIN_NAMES[option.chain] ?? option.chain) : '';
  const [action, setAction] = useState<EarnAction>('deposit');
  const choose = (id: string) => {
    setPicked(id);
    // Nothing to take out of an option you haven't used.
    if (!positions?.some((p) => p.optionId === id)) setAction('deposit');
  };
  const [amount, setAmount] = useState('');
  const [phase, setPhase] = useState<Phase>({ kind: 'edit' });
  const value = Number(amount) || 0;

  const request = useCallback(
    () =>
      requestEarnQuote(getAccessToken, {
        optionId: option?.optionId ?? '',
        action,
        amount: { amount: value.toFixed(2), currency: displayCurrency },
      }),
    [getAccessToken, option?.optionId, action, value, displayCurrency],
  );
  const { quote, quoting, error, clear } = useLiveQuote(value > 0 && option ? request : null, phase.kind === 'edit');

  const go = async () => {
    if (!quote) return;
    setPhase({ kind: 'working' });
    try {
      const final = await runIntent(() => executeEarnQuote(getAccessToken, quote.quoteId));
      if (!final) setPhase({ kind: 'edit' });
      else if (final.state === 'filled') {
        setPhase({ kind: 'done', quote });
        reload();
      } else setPhase({ kind: 'failed', message: final.error ?? "That didn't go through." });
    } catch (e) {
      setPhase({
        kind: 'failed',
        message: e instanceof StillSettling ? `Still confirming on ${chainName}. Check your balance in a minute.` : friendlyTxError(e),
      });
    }
  };

  if (phase.kind === 'done') {
    const q = phase.quote;
    return (
      <ResultView
        moment={q.action === 'deposit' ? 'save' : undefined}
        title={q.action === 'deposit' ? `${formatMoney(q.amount)} is earning` : `${formatMoney(q.amount)} is back in your balance`}
        subtitle={q.action === 'deposit' ? `At ${q.apyPct}% a year right now. The rate moves with demand.` : 'Interest included.'}>
        <PillButton label="Done" onPress={() => router.navigate('/')} />
        <PillButton
          label={q.action === 'deposit' ? 'Put in more' : 'Take out more'}
          tone="secondary"
          onPress={() => {
            setAmount('');
            clear();
            setPhase({ kind: 'edit' });
          }}
        />
      </ResultView>
    );
  }

  // The savings balance: what's in every savings option, interest included. It shows only here, never
  // in the Home total.
  const saved = (positions ?? []).reduce((sum, p) => sum + Number(p.value.amount), 0);
  const yearly = (positions ?? []).reduce((sum, p) => sum + Number(p.value.amount) * (Number(p.apyPct) / 100), 0);
  const money = (amount: number) => (stealthMode ? hiddenMoney(displayCurrency) : formatMoney({ amount: amount.toFixed(2), currency: displayCurrency }));
  // The projection grows what's saved, plus what's being put in now. With nothing yet, a sample of
  // about $100 in their currency.
  const parts: Part[] = (positions ?? []).map((p) => ({ amount: Number(p.value.amount), apyPct: Number(p.apyPct) }));
  if (action === 'deposit' && value > 0 && option) parts.push({ amount: value, apyPct: Number(option.apyPct) });
  // Before anything is saved or typed: a round amount people save in their currency (₦100,000, $100).
  const example = !parts.length && option ? currencyInfo(displayCurrency).quick[2] * 2 : undefined;

  return (
    <Screen>
      <BackHeader title="Savings" />

      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Text variant="label" color="textSecondary">Savings balance</Text>
          <Pressable onPress={() => update({ stealthMode: !stealthMode })} hitSlop={10} accessibilityRole="button"
            accessibilityLabel={stealthMode ? 'Show balance' : 'Hide balance'}>
            <Icon name={stealthMode ? 'eye-off-outline' : 'eye-outline'} size={18} color="textSecondary" />
          </Pressable>
        </View>
        <Text variant="display" adjustsFontSizeToFit numberOfLines={1}>{positions ? money(saved) : '…'}</Text>
        {yearly > 0 ? (
          <View style={styles.earning}>
            <Icon name="trending-up" size={14} color="success" />
            <Text variant="label" color="success">About {money(yearly / 12)} a month in interest</Text>
          </View>
        ) : null}
      </View>

      {option && (parts.length || example) ? (
        <Projection parts={example ? [{ amount: example, apyPct: Number(option.apyPct) }] : parts}
          currency={displayCurrency} stealth={stealthMode} example={example}
          adding={action === 'deposit' && value > 0 ? value : undefined} />
      ) : null}

      <Text variant="overline" color="textSecondary">Where it earns</Text>
      {options && option ? (
        <SelectSheet
          title="Where it earns"
          searchable={options.length > 6}
          value={option.optionId}
          onChange={choose}
          items={options.map((o) => {
            const held = positions?.find((p) => p.optionId === o.optionId);
            return {
              key: o.optionId,
              label: o.market ? `${o.venue} · ${o.market}` : `${o.venue} · ${o.asset}`,
              detail: held ? `${money(Number(held.value.amount))} saved` : `${ASSET_NAMES[o.asset] ?? 'Dollar coin'} · ${CHAIN_NAMES[o.chain] ?? o.chain}`,
              leadingNode: <AssetAvatar symbol={o.venue} iconUrl={o.venueIconUrl ?? o.iconUrl ?? null} size={32} />,
              trailing: `${o.apyPct}%`,
              trailingColor: 'success' as const,
            };
          })}
        />
      ) : (
        <View style={styles.busy}>
          <ActivityIndicator color={colors.accentPink} />
          <Text color="textSecondary">Getting rates…</Text>
        </View>
      )}

      <View style={styles.segment}>
        {(['deposit', 'withdraw'] as EarnAction[]).map((a) => (
          <Pressable
            key={a}
            onPress={() => setAction(a)}
            disabled={a === 'withdraw' && !position}
            accessibilityRole="tab"
            accessibilityState={{ selected: action === a, disabled: a === 'withdraw' && !position }}
            style={[styles.segmentItem, action === a && styles.segmentActive]}>
            <Text variant="bodyStrong" color={action === a ? 'textOnAccent' : 'textSecondary'}>
              {a === 'deposit' ? 'Put in' : 'Take out'}
            </Text>
          </Pressable>
        ))}
      </View>

      <AmountInput
        label={action === 'deposit' ? 'From Spendable' : `From ${option?.venue ?? 'savings'}`}
        value={amount}
        onChange={setAmount}
        currency={displayCurrency}
      />

      {quote ? (
        <Card variant="outlined" style={styles.quote}>
          <Row
            label={action === 'deposit' ? 'Into savings' : `Back to ${option?.chain === 'solana' ? 'Trading' : 'Spendable'}`}
            value={quote.all ? 'Everything, with interest' : formatMoney(quote.amount)}
          />
          <Row label="Rate now" value={`${quote.apyPct}% a year`} />
        </Card>
      ) : quoting ? (
        <View style={styles.busy}>
          <ActivityIndicator color={colors.accentPink} />
          <Text color="textSecondary">Checking…</Text>
        </View>
      ) : error ? (
        <MoneyError message={error} />
      ) : null}

      {phase.kind === 'failed' ? <Text color="danger">{phase.message}</Text> : null}
      <PillButton
        label={action === 'deposit' ? 'Put in savings' : 'Take out'}
        disabled={!quote || quoting}
        loading={phase.kind === 'working'}
        onPress={go}
      />
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text color="textSecondary">{label}</Text>
      <Text variant="bodyStrong">{value}</Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  hero: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.accentPinkMuted,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  earning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  segment: {
    flexDirection: 'row',
    padding: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.bgSurface,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
  },
  segmentActive: {
    backgroundColor: colors.accentPink,
  },
  quote: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  busy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
}));
