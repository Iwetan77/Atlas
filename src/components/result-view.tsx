import type { ReactNode } from 'react';
import { View } from 'react-native';

import { type MomentKind, MoneyMoment } from '@/components/moments/money-moment';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { colors, spacing, themedStyles } from '@/theme';

// Full-screen outcome of a money action: what happened, in one line, and where to go next. With
// `moment`, a short animation (and sound) instead of the tick.
export function ResultView({ title, subtitle, moment, children }: {
  title: string; subtitle?: string; moment?: MomentKind; children?: ReactNode;
}) {
  return (
    <Screen style={styles.center}>
      {moment ? <MoneyMoment kind={moment} /> : (
        <View style={styles.icon}>
          <Icon name="checkmark" size={38} color="bgDeep" />
        </View>
      )}
      <Text variant="title" style={styles.text}>
        {title}
      </Text>
      {subtitle ? (
        <Text color="textSecondary" style={styles.text}>
          {subtitle}
        </Text>
      ) : null}
      <View style={styles.actions}>{children}</View>
    </Screen>
  );
}

const styles = themedStyles(() => ({
  center: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.lg,
  },
  icon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.accentPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    textAlign: 'center',
  },
  actions: {
    alignSelf: 'stretch',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
}));
