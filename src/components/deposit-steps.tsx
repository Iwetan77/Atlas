import * as WebBrowser from 'expo-web-browser';
import { Pressable, View } from 'react-native';

import type { DepositHopTx, DepositJourney as Journey } from '@/api/contract';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { colors, radii, spacing, themedStyles } from '@/theme';

const short = (hash: string) => (hash.length > 14 ? `${hash.slice(0, 6)}…${hash.slice(-6)}` : hash);

// Every hop a deposit takes: sent on its own network, swapped on NEAR Intents, paid out as USDC to the
// user's Base wallet (Spendable). Each transaction opens in its explorer. Shown under the status line.
export function DepositSteps({ journey, network }: { journey: Journey | null; network: string }) {
  const hops: { key: keyof Journey; title: string }[] = [
    { key: 'deposit', title: `Sent on ${network}` },
    { key: 'swap', title: 'Converted to dollars' },
    { key: 'payout', title: 'Added to your balance' },
  ];
  return (
    <View style={styles.hops}>
      {hops.map((hop, i) => {
        const txs = journey?.[hop.key] ?? [];
        const done = txs.length > 0;
        return (
          <View key={hop.key} style={styles.hop}>
            <View style={styles.rail}>
              <View style={[styles.dot, done && styles.dotDone]} />
              {i < hops.length - 1 ? <View style={styles.line} /> : null}
            </View>
            <View style={styles.body}>
              <Text variant="bodyStrong" color={done ? 'textPrimary' : 'textSecondary'}>
                {hop.title}
              </Text>
              {txs.map((tx) => <TxLink key={tx.hash} tx={tx} />)}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function TxLink({ tx }: { tx: DepositHopTx }) {
  if (!tx.url) {
    return (
      <Text variant="caption" color="textSecondary">
        {short(tx.hash)}
      </Text>
    );
  }
  const url = tx.url;
  return (
    <Pressable
      onPress={() => WebBrowser.openBrowserAsync(url)}
      accessibilityRole="link"
      accessibilityLabel={`Open transaction ${short(tx.hash)}`}
      hitSlop={6}
      style={styles.link}>
      <Text variant="caption" color="accentPinkTint">
        {short(tx.hash)}
      </Text>
      <Icon name="open-outline" size={12} color="accentPinkTint" />
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  hops: {
    paddingTop: spacing.sm,
  },
  hop: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  rail: {
    alignItems: 'center',
    width: 12,
  },
  dot: {
    width: 10,
    height: 10,
    marginTop: 5,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
  },
  dotDone: {
    borderColor: colors.success,
    backgroundColor: colors.success,
  },
  line: {
    flex: 1,
    width: 2,
    marginVertical: 2,
    backgroundColor: colors.border,
  },
  body: {
    flex: 1,
    gap: spacing.xxs,
    paddingBottom: spacing.md,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    alignSelf: 'flex-start',
  },
}));
