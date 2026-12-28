import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import QRCodeStyled from 'react-native-qrcode-styled';

import { engineGet, enginePost, SAFE_TO_REPLAY } from '@/api/client';
import type { DepositAddress, DepositJourney as Journey, DepositNetwork, DepositState } from '@/api/contract';
import { useBalance } from '@/api/balance';
import { celoAmount, pocketsLive } from '@/api/pockets';
import { errorMessage, useAtlasAuth } from '@/auth/context';
import { AmountInput } from '@/components/amount-input';
import { MoneyError } from '@/components/money-error';
import { BackHeader } from '@/components/ui/back-header';
import { DepositProgress } from '@/components/deposit-progress';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { Screen } from '@/components/ui/screen';
import { TokenChainLogo } from '@/components/token-chain-logo';
import { SelectSheet } from '@/components/ui/select-sheet';
import { Text } from '@/components/ui/text';
import { formatMoney, hiddenMoney } from '@/format/money';
import { useAddMoney } from '@/funding/add-money';
import { openMove } from '@/funding/move-money';
import { useSettings } from '@/settings/context';
import { colors, radii, spacing, themedStyles } from '@/theme';

// Base and Solana USDC go straight to the user's own wallets: Base is Spendable, where deposits
// belong, so it comes first; Solana is Trading. Every other network gets a one-off deposit address
// that turns what arrives into USDC in Spendable. USDT on Celo goes to their own address there (the
// Base one): no deposit service takes it, so it's moved into Spendable once it lands.
const LOGOS = 'https://cdn.layerswap.io/layerswap';
const OWN: { id: 'base' | 'solana' | 'celo'; asset: 'USDC' | 'USDT'; label: string; network: string; chainIcon: string; lands: string }[] = [
  { id: 'base', asset: 'USDC', label: 'USDC on Base', network: 'Base', chainIcon: `${LOGOS}/networks/base_mainnet.png`, lands: 'Spendable' },
  { id: 'solana', asset: 'USDC', label: 'USDC on Solana', network: 'Solana', chainIcon: `${LOGOS}/networks/solana_mainnet.png`, lands: 'Trading' },
  { id: 'celo', asset: 'USDT', label: 'USDT on Celo', network: 'Celo', chainIcon: `${LOGOS}/networks/celo_mainnet.png`, lands: '' },
];

// Receive money from a wallet or an exchange, on the network the user picks. Chain names show only
// here, because sending on the wrong network is how people lose money.
export default function DepositScreen() {
  const { wallets, getAccessToken } = useAtlasAuth();
  const { displayCurrency, stealthMode } = useSettings();
  const { data: balance } = useBalance();
  const [networks, setNetworks] = useState<DepositNetwork[]>([]);
  const [picked, setPicked] = useState<string>('base');
  const [amount, setAmount] = useState('');
  const [deposit, setDeposit] = useState<DepositAddress | null>(null);
  const [state, setState] = useState<DepositState>('waiting');
  const [journey, setJourney] = useState<Journey | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState<'address' | 'amount' | null>(null);
  const { from } = useLocalSearchParams<{ from?: string }>();
  const openAddMoney = useAddMoney();

  // Opened from the Add money sheet: leaving goes back to that list, not to Home.
  useEffect(
    () => () => {
      if (from === 'add-money') openAddMoney();
    },
    [from, openAddMoney],
  );

  useEffect(() => {
    getAccessToken()
      .then((token) => engineGet<{ networks: DepositNetwork[] }>('/v1/deposit/networks', token))
      .then((r) => setNetworks(r.networks))
      .catch(() => setNetworks([]));
  }, [getAccessToken]);

  // Follow a deposit address until the money is in the balance.
  useEffect(() => {
    if (!deposit || state === 'done' || state === 'refunded' || state === 'failed') return;
    const id = setInterval(async () => {
      try {
        const query = `address=${encodeURIComponent(deposit.address)}${deposit.memo ? `&memo=${encodeURIComponent(deposit.memo)}` : ''}`;
        const r = await engineGet<{ state: DepositState; journey?: Journey }>(
          `/v1/deposit/status?${query}`,
          await getAccessToken(),
        );
        setState(r.state);
        if (r.journey) setJourney(r.journey);
      } catch {
        // A missed check is retried on the next tick.
      }
    }, 5000);
    return () => clearInterval(id);
  }, [deposit, state, getAccessToken]);

  const own = OWN.find((o) => o.id === picked);
  const other = networks.find((n) => n.id === picked);
  const address = own ? wallets[own.id === 'celo' ? 'base' : own.id] : deposit?.address;
  // What's already at their Celo address, waiting to be moved.
  const onCelo = picked === 'celo' && balance ? celoAmount(balance) : 0;

  const choose = (id: string) => {
    setPicked(id);
    setDeposit(null);
    setProblem(null);
    setState('waiting');
    setJourney(null);
  };

  const getAddress = async () => {
    if (!other) return;
    setBusy(true);
    setProblem(null);
    try {
      const d = await enginePost<DepositAddress>(
        '/v1/deposit/quote',
        await getAccessToken(),
        // What's typed is what lands; the coin to send carries the fees on top.
        { networkId: other.id, amount: { amount: (Number(amount) || 0).toFixed(2), currency: displayCurrency }, receive: true },
        SAFE_TO_REPLAY,
      );
      setDeposit(d);
      setState('waiting');
      setJourney(null);
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const copy = async (value: string, what: 'address' | 'amount') => {
    await Clipboard.setStringAsync(value);
    setCopied(what);
    setTimeout(() => setCopied((c) => (c === what ? null : c)), 2000);
  };

  // What arrives, what it costs, how long: one line under the amount to send.
  const fee = deposit?.sendValue && deposit.sendValue.currency === deposit.receive.currency
    ? Number(deposit.sendValue.amount) - Number(deposit.receive.amount) : 0;
  const facts = deposit ? [
    `You get ≈ ${formatMoney(deposit.receive)}`,
    fee > 0 ? `fee ${formatMoney({ amount: String(fee), currency: deposit.receive.currency })}` : null,
    deposit.timeEstimateSec ? `~${Math.max(1, Math.round(deposit.timeEstimateSec / 60))} min` : null,
  ].filter(Boolean).join(' · ') : '';
  const only = deposit ? `${deposit.asset} on ${deposit.network}` : own?.label;

  const ownItem = (o: (typeof OWN)[number]) => ({
    key: o.id as string,
    label: o.label,
    ...(o.lands ? { detail: o.lands } : {}),
    leadingNode: <TokenChainLogo symbol={o.asset} iconUrl={null} chainIconUrl={o.chainIcon} size={28} />,
  });
  // The two Celo dollars sit together, USDC first.
  const celo = ownItem(OWN[2]);
  const items = [
    ...OWN.slice(0, 2).map(ownItem),
    ...networks.flatMap((n) => {
      const item = {
        key: n.id,
        label: n.label,
        leadingNode: <TokenChainLogo symbol={n.asset} iconUrl={n.assetIcon} chainIconUrl={n.chainIcon} size={28} />,
        more: n.featured === false,
      };
      return n.id === 'celo-usdc' ? [item, celo] : [item];
    }),
    ...(networks.some((n) => n.id === 'celo-usdc') ? [] : [celo]),
  ];

  return (
    <Screen>
      <BackHeader title="Deposit" />
      <SelectSheet
        compact
        centered
        title="Network"
        value={picked}
        onChange={choose}
        moreLabel="More coins"
        items={items}
      />

      {other && !deposit ? (
        <View style={styles.card}>
          <AmountInput label="Amount" value={amount} onChange={setAmount} currency={displayCurrency} />
          {problem ? <MoneyError message={problem} /> : null}
          <PillButton label="Get address" loading={busy} disabled={!(Number(amount) > 0)} onPress={getAddress} />
        </View>
      ) : null}

      {address && (own || deposit) ? (
        <Card style={styles.card}>
          {deposit ? (
            <View style={styles.hero}>
              <Text variant="label" color="textSecondary">Send exactly</Text>
              <Pressable
                onPress={() => copy(deposit.sendAmount, 'amount')}
                accessibilityRole="button"
                accessibilityLabel={`Copy amount ${deposit.sendAmount} ${deposit.asset}`}
                style={styles.amount}>
                <Text variant="title" selectable>{deposit.sendAmount} {deposit.asset}</Text>
                <Icon name={copied === 'amount' ? 'checkmark-circle' : 'copy-outline'} size={18} color={copied === 'amount' ? 'success' : 'textSecondary'} />
              </Pressable>
              <Text variant="caption" color="textSecondary" style={styles.center}>{facts}</Text>
            </View>
          ) : null}
          <View style={styles.qr}>
            <QRCodeStyled
              data={address}
              pieceSize={5}
              padding={12}
              // Always dark on the white card, in both themes (the page colour vanished in light mode).
              color={colors.textOnLight}
              outerEyesOptions={{ borderRadius: 6, color: colors.accentPink }}
              innerEyesOptions={{ borderRadius: 3, color: colors.textOnLight }}
            />
          </View>
          <Text selectable variant="caption" color="textSecondary" style={styles.center}>
            {address}
          </Text>
          {deposit?.memo ? (
            <Text selectable variant="bodyStrong" style={styles.center}>
              Memo (required): {deposit.memo}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <PillButton
              label={copied === 'address' ? 'Copied' : 'Copy'}
              icon={copied === 'address' ? 'checkmark-circle' : 'copy-outline'}
              tone={copied === 'address' ? 'success' : 'primary'}
              onPress={() => copy(address, 'address')}
              style={styles.action}
            />
            <PillButton label="Share" icon="share-outline" tone="secondary" onPress={() => Share.share({ message: address })} style={styles.action} />
          </View>
          {onCelo >= 0.01 && balance && pocketsLive(balance) ? (
            <PillButton
              label={`Move ${stealthMode ? hiddenMoney(balance.total.currency) : formatMoney({ amount: onCelo.toFixed(2), currency: balance.total.currency })} to Spendable`}
              icon="swap-horizontal"
              tone="secondary"
              onPress={() => openMove('from_celo')}
            />
          ) : null}
          {deposit ? <DepositProgress state={state} journey={journey} network={deposit.network} asset={deposit.asset} /> : null}
        </Card>
      ) : own ? (
        <Text color="textSecondary" style={styles.center}>Setting up your wallet…</Text>
      ) : null}

      {only && (own || deposit) ? (
        <View style={styles.note}>
          <Icon name="alert-circle-outline" size={16} color="textSecondary" />
          <Text variant="caption" color="textSecondary">
            Only {only}{deposit ? ' · expires in 2 h' : ''}
          </Text>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  card: {
    gap: spacing.md,
  },
  qr: {
    alignSelf: 'center',
    backgroundColor: colors.qrBackground,
    borderRadius: radii.md,
    padding: spacing.sm,
  },
  hero: {
    alignItems: 'center',
    gap: spacing.xxs,
  },
  amount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  center: {
    textAlign: 'center',
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  action: {
    flex: 1,
  },
}));
