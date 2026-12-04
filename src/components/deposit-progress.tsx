import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import type { DepositJourney, DepositState } from '@/api/contract';
import { DepositSteps } from '@/components/deposit-steps';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { colors, radii, spacing, themedStyles } from '@/theme';

// What the deposit is doing now, in a word or two.
const NOW: Partial<Record<DepositState, string>> = {
  processing: 'Converting…',
  done: 'Arrived',
};

const TROUBLE: Partial<Record<DepositState, string>> = {
  incomplete: 'Less than the minimum arrived. Send the rest to this address.',
  refunded: 'It couldn’t be converted, so it went back to your NEAR account.',
  failed: 'Something went wrong. Contact support with this address.',
};

// A deposit's progress as one line that changes as it moves. Tapping it shows each step.
export function DepositProgress({ state, journey, network, asset }: {
  state: DepositState; journey: DepositJourney | null; network: string; asset: string;
}) {
  const [open, setOpen] = useState(false);
  const trouble = TROUBLE[state];
  const done = state === 'done';
  const line = trouble ?? NOW[state] ?? `Waiting for your ${asset}…`;
  return (
    <Pressable
      onPress={() => setOpen((o) => !o)}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${line}. ${open ? 'Hide' : 'Show'} the steps`}
      style={[styles.box, done && styles.done, trouble && styles.trouble]}>
      <View style={styles.row}>
        {trouble ? (
          <Icon name="alert-circle" size={20} color="danger" />
        ) : done ? (
          <Icon name="checkmark-circle" size={20} color="success" />
        ) : (
          <ActivityIndicator size="small" color={colors.accentPink} />
        )}
        <Text variant={trouble ? 'body' : 'bodyStrong'} color={trouble ? 'danger' : 'textPrimary'} style={styles.flex}>
          {line}
        </Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={16} color="textSecondary" />
      </View>
      {open ? <DepositSteps journey={journey} network={network} /> : null}
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  box: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.bgSurfaceAlt,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  done: {
    backgroundColor: colors.successDim,
  },
  trouble: {
    backgroundColor: colors.dangerDim,
  },
  flex: {
    flex: 1,
  },
}));
