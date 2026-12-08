import type { Tabs } from 'expo-router';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Animated, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/ui/icon';
import { colors, PaletteContext } from '@/theme';

export type TabItem = { name: string; title: string; icon: IconName; iconActive: IconName };
type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const HEIGHT = 60;
const PAD = 6;
const SLOT = 56;
// Scrolled down, the bar shrinks to this; scrolling up, reaching the top or resting grows it back.
const SMALL = 0.84;
const REST_MS = 900;
const web = Platform.OS === 'web';

// The floating bar's offset from the bottom edge: just above the home indicator or gesture bar. The
// iPhone web app's full inset leaves a tall gap; 20 points clear the indicator.
function useLift() {
  const insets = useSafeAreaInsets();
  return (web ? Math.min(insets.bottom, 20) : insets.bottom) + 10;
}

type Shared = { room: number; size: Animated.Value; scrolled: (y: number) => void; reset: () => void };
const TabBarContext = createContext<Shared | null>(null);

// Tab screens scroll under the floating bar: the room to keep below their content so the last of it
// clears the bar, and where to report scrolling so the bar can shrink. Null outside the tabs.
export function useTabBar() {
  return useContext(TabBarContext);
}

export function TabBarProvider({ children }: { children: ReactNode }) {
  const lift = useLift();
  const [size] = useState(() => new Animated.Value(1));
  const last = useRef(0);
  const small = useRef(false);
  const rest = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (rest.current) clearTimeout(rest.current); }, []);

  const shared = useMemo<Shared>(() => {
    const to = (s: boolean) => {
      if (s === small.current) return;
      small.current = s;
      Animated.spring(size, { toValue: s ? SMALL : 1, useNativeDriver: !web, speed: 20, bounciness: 4 }).start();
    };
    const reset = () => {
      if (rest.current) clearTimeout(rest.current);
      last.current = 0;
      to(false);
    };
    const scrolled = (y: number) => {
      const moved = y - last.current;
      if (Math.abs(moved) < 4) return;
      last.current = y;
      to(y > 40 && moved > 0);
      if (rest.current) clearTimeout(rest.current);
      rest.current = setTimeout(() => to(false), REST_MS);
    };
    return { room: HEIGHT + lift + 16, size, scrolled, reset };
  }, [lift, size]);

  return <TabBarContext.Provider value={shared}>{children}</TabBarContext.Provider>;
}

// A rounded bar floating over the screen, only as wide as its icons, with a pink pill sliding to the
// open tab. It shrinks while the page scrolls down.
export function TabBar({ state, navigation, tabs }: BarProps & { tabs: TabItem[] }) {
  const palette = useContext(PaletteContext) ?? colors;
  const shared = useTabBar();
  const lift = useLift();
  const shown = tabs.filter((t) => state.routes.some((r) => r.name === t.name));
  const current = state.routes[state.index]?.name;
  const at = shown.findIndex((t) => t.name === current);
  const [x] = useState(() => new Animated.Value(Math.max(at, 0) * SLOT));

  useEffect(() => {
    if (at < 0) return;
    Animated.spring(x, { toValue: at * SLOT, useNativeDriver: !web, speed: 18, bounciness: 6 }).start();
  }, [at, x]);
  // A new tab starts with the bar full size.
  const reset = shared?.reset;
  useEffect(() => { reset?.(); }, [current, reset]);

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: lift, alignItems: 'center' }}>
      <Animated.View
        style={[
          {
            width: shown.length * SLOT + PAD * 2 + 2,
            height: HEIGHT,
            borderRadius: HEIGHT / 2,
            padding: PAD,
            flexDirection: 'row',
            // A little see-through, so the page shows as it slides under (blurred on the website).
            backgroundColor: `${palette.bgTabBar}EB`,
            borderWidth: 1,
            borderColor: palette.border,
            shadowColor: '#000',
            shadowOpacity: 0.35,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
            elevation: 10,
            transform: [{ scale: shared?.size ?? 1 }],
          },
          web && ({ backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)' } as object),
        ]}>
        {at >= 0 ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: PAD,
              left: PAD,
              width: SLOT,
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
              style={{ width: SLOT, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={focused ? t.iconActive : t.icon} size={24} color={focused ? 'textOnAccent' : 'textSecondary'} />
            </Pressable>
          );
        })}
      </Animated.View>
    </View>
  );
}
