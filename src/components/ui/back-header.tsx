import { router, usePathname } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { isPopupPath } from '@/navigation/popups';
import { colors, radii, spacing, themedStyles } from '@/theme';
import { useDesktop } from '@/web/use-desktop';

// Back where you came from, or Home when the screen was opened directly.
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

// `onBack` replaces leaving the screen (a page shown inside the same screen closes instead).
export function BackHeader({ title, onBack }: { title?: string; onBack?: () => void }) {
  // A window over the page on a laptop: its title, and a close button on the right.
  const desktop = useDesktop();
  const path = usePathname();
  const popup = desktop && isPopupPath(path) && !onBack;
  if (popup) return (
    <View style={styles.row}>
      {title ? <Text variant="heading" style={styles.popupTitle}>{title}</Text> : <View style={styles.popupTitle} />}
      <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} onPress={goBack}
        style={({ pressed }) => [styles.close, pressed && { backgroundColor: colors.bgSurfaceAlt }]}>
        <Icon name="close" size={20} color="textPrimary" />
      </Pressable>
    </View>
  );
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={8}
        style={({ pressed }) => [styles.back, pressed && { backgroundColor: colors.accentPinkDim }]}
        onPress={onBack ?? goBack}>
        <Icon name="chevron-back" size={20} color="accentPink" />
      </Pressable>
      {title ? <Text variant="title">{title}</Text> : null}
    </View>
  );
}

const styles = themedStyles(() => ({
  popupTitle: { flex: 1, fontSize: 20, lineHeight: 26 },
  close: { width: 40, height: 40, borderRadius: radii.pill, backgroundColor: colors.bgSurface, alignItems: 'center', justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
