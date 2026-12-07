import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { colors, spacing, themedStyles } from '@/theme';
import { DesktopColumns } from '@/components/web/columns';
import { SpendableCard } from '@/components/send/spendable-card';

// Send hub on the website: the same four ways out as the phone's Send sheet.
export default function SendScreen() {
  return (
    <Screen>
      <Text variant="title" style={styles.header}>
        Send
      </Text>
      <SpendableCard />

      <DesktopColumns>
      <SendOption
        href="/send/payout"
        tile={<IconTile icon="globe-outline" tone="blue" />}
        title="Pay out"
        subtitle="Banks in Nigeria, local money in 15 more countries"
      />
      <SendOption
        href="/send/friend"
        tile={<IconTile icon="paper-plane-outline" />}
        title="Atlas Friends"
        subtitle="To any @handle, instant and free"
      />
      <SendOption
        href="/send/link"
        tile={<IconTile icon="link-outline" tone="blue" />}
        title="Atlas Link"
        subtitle="Share a link anyone can claim"
      />
      <SendOption
        href="/send/wallet"
        tile={<IconTile icon="wallet-outline" />}
        title="Withdraw to wallet"
        subtitle="USDC, USDT, SOL, BTC and more"
      />
      </DesktopColumns>
    </Screen>
  );
}

function SendOption({ href, tile, title, subtitle }: { href: Href; tile: React.ReactNode; title: string; subtitle: string }) {
  return (
    <Pressable onPress={() => router.push(href)} accessibilityRole="button" accessibilityLabel={title}>
      {({ pressed }) => (
        <Card style={[styles.option, pressed && { backgroundColor: colors.bgSurfaceAlt }]}>
          <View style={styles.optionTop}>
            {tile}
            <Icon name="chevron-forward" size={20} color="textSecondary" />
          </View>
          <View style={styles.optionText}>
            <Text variant="heading">{title}</Text>
            <Text color="textSecondary">{subtitle}</Text>
          </View>
        </Card>
      )}
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  header: {
    marginBottom: spacing.sm,
  },
  option: {
    gap: spacing.lg,
    borderRadius: 28,
    paddingVertical: spacing.xxl,
  },
  optionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  optionText: {
    gap: spacing.xxs,
  },
}));
