import type { Tabs } from 'expo-router';
import { useContext, useEffect, useRef, useState, type ComponentProps } from 'react';
import { Animated, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/ui/icon';
import { colors, PaletteContext } from '@/theme';

export type TabItem = { name: string; title: string; icon: IconName; iconActive: IconName };
type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const HEIGHT = 60;
const PAD = 6;

// A rounded bar that floats above the screen's edge, with a pink pill sliding to the open tab.
export function TabBar({ state, navigation, tabs }: BarProps & { tabs: TabItem[] }) {
  const palette = useContext(PaletteContext) ?? colors;
  const insets = useSafeAreaInsets();
  const web = Platform.OS === 'web';
  // The iPhone web app's full home-indicator inset leaves a tall empty band; 20 points clear it.
  const bottom = web ? Math.min(insets.bottom, 20) : insets.bottom;
  const [width, setWidth] = useState(0);
  const shown = tabs.filter((t) => state.routes.some((r) => r.name === t.name));
  const current = state.routes[state.index]?.name;
  const at = shown.findIndex((t) => t.name === current);
  // Inside the 1-point border.
  const slot = width > 0 ? (width - 2 - PAD * 2) / shown.length : 0;
  const [x] = useState(() => new Animated.Value(0));
  const placed = useRef(false);

  useEffect(() => {
    if (!slot || at < 0) return;
    if (!placed.current) {
      placed.current = true;
      x.setValue(at * slot);
      return;
    }
    Animated.spring(x, { toValue: at * slot, useNativeDriver: !web, speed: 18, bounciness: 6 }).start();
  }, [at, slot, x, web]);

  return (
    <View style={{ backgroundColor: palette.bgBase, paddingHorizontal: 20, paddingTop: 6, paddingBottom: bottom + (web ? 8 : 10), alignItems: 'center' }}>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{
          width: '100%',
          maxWidth: 420,
          height: HEIGHT,
          borderRadius: HEIGHT / 2,
          padding: PAD,
          flexDirection: 'row',
          backgroundColor: palette.bgTabBar,
          borderWidth: 1,
          borderColor: palette.border,
        }}>
        {slot > 0 && at >= 0 ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: PAD,
              left: PAD,
              width: slot,
              height: HEIGHT - 2 - PAD * 2,
              borderRadius: (HEIGHT - 2 - PAD * 2) / 2,
              backgroundColor: palette.accentPink,
              transform: [{ translateX: x }],
            }}
          />
        ) : null}
        {shown.map((t) => {
          const route = state.routes.find((r) => r.name === t.name)!;
          const focused = t.name === current;
          const press = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
          };
          return (
            <Pressable
              key={t.name}
              accessibilityRole="tab"
              accessibilityLabel={t.title}
              accessibilityState={{ selected: focused }}
              onPress={press}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={focused ? t.iconActive : t.icon} size={24} color={focused ? 'textOnAccent' : 'textSecondary'} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
