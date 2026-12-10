import { Children, createContext, isValidElement, type ReactElement, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Keyboard, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View, type GestureResponderEvent, type ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { goBack } from '@/components/ui/back-header';
import { Icon } from '@/components/ui/icon';
import { useTabBar } from '@/components/ui/tab-bar';
import { Text } from '@/components/ui/text';
import { colors, maxContentWidth, radii, spacing, themedStyles } from '@/theme';

// `onRefresh`: pulling the screen down runs it, with a spinner while `refreshing`.
// `stickyTitle`: once the screen's own back button and title scroll away, a slim bar with them
// fades in at the top, so leaving never means scrolling back up.
type Props = ViewProps & { scroll?: boolean; refreshing?: boolean; onRefresh?: () => void; stickyTitle?: string };

// Room above the pinned copy, so it never touches the screen's edge or the title bar.
const PINNED_GAP = spacing.sm;

// Pull to refresh on the website: browsers draw nothing for RefreshControl, and the iPhone Home
// Screen app has no pull-to-refresh of its own. How far to pull (after the drag is halved), the most
// it stretches, and the room the spinner keeps while refreshing.
const PULL_TRIGGER = 64;
const PULL_MAX = 96;
const PULL_SPINNER = 48;

function touchY(e: GestureResponderEvent): number | null {
  const n = e.nativeEvent as unknown as { touches?: ArrayLike<{ pageY: number }>; pageY?: number };
  return n.touches?.[0]?.pageY ?? n.pageY ?? null;
}

// The page's top edge follows the finger down; past PULL_TRIGGER, letting go refreshes. Only from
// the very top of the page, so scrolling back up never refreshes by accident.
function useWebPull(enabled: boolean, refreshing: boolean, onRefresh: (() => void) | undefined) {
  const [pull] = useState(() => new Animated.Value(0));
  const [armed, setArmed] = useState(false);
  const top = useRef(0);
  const start = useRef<number | null>(null);
  const distance = useRef(0);
  const busy = useRef(refreshing);

  useEffect(() => {
    busy.current = refreshing;
    if (!enabled) return;
    Animated.timing(pull, { toValue: refreshing ? PULL_SPINNER : 0, duration: 180, useNativeDriver: false }).start();
  }, [enabled, refreshing, pull]);

  const settle = () => Animated.timing(pull, { toValue: busy.current ? PULL_SPINNER : 0, duration: 180, useNativeDriver: false }).start();

  const handlers = enabled
    ? {
        onTouchStart: (e: GestureResponderEvent) => {
          start.current = top.current <= 0 && !busy.current ? touchY(e) : null;
          distance.current = 0;
        },
        onTouchMove: (e: GestureResponderEvent) => {
          const y = touchY(e);
          if (start.current === null || y === null) return;
          const d = top.current > 0 ? 0 : Math.min(Math.max(0, (y - start.current) / 2), PULL_MAX);
          distance.current = d;
          pull.setValue(d);
          if (d >= PULL_TRIGGER !== armed) setArmed(d >= PULL_TRIGGER);
        },
        onTouchEnd: () => {
          if (start.current === null) return;
          start.current = null;
          setArmed(false);
          if (distance.current >= PULL_TRIGGER && onRefresh) {
            Animated.timing(pull, { toValue: PULL_SPINNER, duration: 120, useNativeDriver: false }).start();
            onRefresh();
            // A screen that doesn't report `refreshing` still lets go of the spinner.
            setTimeout(settle, 900);
          } else {
            settle();
          }
          distance.current = 0;
        },
      }
    : {};
  const onTouchCancel = enabled ? () => { start.current = null; setArmed(false); settle(); } : undefined;

  const indicator = enabled ? (
    <Animated.View style={[pullStyles.area, { height: pull }]} pointerEvents="none">
      {refreshing ? (
        <ActivityIndicator color={colors.accentPink} />
      ) : (
        <Animated.View
          style={{
            opacity: pull.interpolate({ inputRange: [0, PULL_TRIGGER], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [{ rotate: armed ? '180deg' : '0deg' }],
          }}>
          <Icon name="arrow-down" size={20} color="accentPink" />
        </Animated.View>
      )}
    </Animated.View>
  ) : null;
  const scrolledTo = (y: number) => {
    top.current = y;
  };
  return { handlers: { ...handlers, onTouchCancel }, indicator, scrolledTo };
}

const pullStyles = StyleSheet.create({
  area: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

// Where a screen's <Pinned> section sits in the scroll (its top, in content coordinates).
const PinnedSpot = createContext<((y: number) => void) | null>(null);

// A screen's search and filters: they scroll with the page until they reach the top, then stay
// there (a copy takes over at exactly that spot, under the slim title bar when there is one), so
// searching never means scrolling back up. Give it as a direct child of <Screen>.
// `aside`: what scrolled away above it, kept small beside the search (its first child) only while
// it's pinned: Trade's balance. The search gives it a little room.
type PinnedProps = { children: ReactNode; aside?: ReactNode };
export function Pinned({ children }: PinnedProps) {
  const report = useContext(PinnedSpot);
  return (
    <View style={styles.pinned} onLayout={report ? (e) => report(e.nativeEvent.layout.y) : undefined}>
      {children}
    </View>
  );
}

// The pinned copy: with an aside, the search and the aside share the first row.
function PinnedContent({ children, aside }: PinnedProps) {
  if (!aside) return <>{children}</>;
  const [first, ...rest] = Children.toArray(children);
  return (
    <>
      <View style={styles.pinnedRow}>
        <View style={styles.pinnedMain}>{first}</View>
        {aside}
      </View>
      {rest}
    </>
  );
}

// Every screen keeps what you're typing in sight: a scrolling screen moves the focused field above
// the keyboard (iOS insets for it, then scrolls it into view); a fixed one shrinks to make room.
// The Android keyboard's height while it's up (0 when it's down), including when the screen opens
// with it already showing.
function useAndroidKeyboard(enabled: boolean) {
  const [height, setHeight] = useState(() => (enabled && Keyboard.isVisible() ? (Keyboard.metrics()?.height ?? 0) : 0));
  useEffect(() => {
    if (!enabled) return;
    const shown = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [enabled]);
  return height;
}
// How much of the form below the field stays in sight above the keyboard (the quote, the button).
const KEYBOARD_GAP = 140;
// For a ScrollView on Android: room below its content while the keyboard is up, and the focused
// field (with what follows it) scrolled above the keyboard, the way the website keeps it in sight.
export function useAndroidKeyboardRoom(enabled: boolean) {
  const scrollRef = useRef<ScrollView>(null);
  const keyboard = useAndroidKeyboard(Platform.OS === 'android' && enabled);
  useEffect(() => {
    if (keyboard <= 0) return;
    // After the room below is laid out, bring the focused field above the keyboard.
    const id = setTimeout(() => {
      const field = TextInput.State.currentlyFocusedInput();
      if (field) scrollRef.current?.getScrollResponder()?.scrollResponderScrollNativeHandleToKeyboard(field as never, KEYBOARD_GAP, true);
    }, 60);
    return () => clearTimeout(id);
  }, [keyboard]);
  return { scrollRef, room: keyboard > 0 ? { paddingBottom: keyboard + KEYBOARD_GAP } : null };
}

export function Screen({ scroll = true, refreshing = false, onRefresh, stickyTitle, children, style, ...rest }: Props) {
  const [scrolled, setScrolled] = useState(false);
  const { scrollRef, room: keyboardRoom } = useAndroidKeyboardRoom(scroll);
  // The pinned section: what's in it, where it sits, the title bar's height above it, and whether
  // it has reached the top.
  const pinned = Children.toArray(children).find(
    (c): c is ReactElement<PinnedProps> => isValidElement(c) && c.type === Pinned,
  );
  const [pinnedY, setPinnedY] = useState<number | null>(null);
  const [barHeight, setBarHeight] = useState(0);
  const [stuck, setStuck] = useState(false);
  const [viewport, setViewport] = useState(0);
  const watching = stickyTitle !== undefined || pinned !== undefined;
  const webPull = useWebPull(Platform.OS === 'web' && scroll && !!onRefresh, refreshing, onRefresh);
  // In a tab, the page runs under the floating tab bar: room below so its end clears the bar, and
  // its scrolling shrinks the bar.
  const tabBar = useTabBar();
  const tracking = watching || Platform.OS === 'web' || tabBar !== null;
  // While pinned, the page keeps a screen's worth of room below the pinned spot: typing a search
  // that leaves a few results can't shorten it so much that the bar (and its keyboard) goes away.
  const room = stuck && pinnedY !== null && viewport > 0 ? { minHeight: pinnedY + viewport } : null;
  const clear = tabBar ? { paddingBottom: Number(StyleSheet.flatten([styles.content, style]).paddingBottom ?? 0) + tabBar.room } : null;
  const content = <View style={[styles.content, style, clear, room]} {...rest}>{children}</View>;
  const scroller = scroll ? (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[styles.scroll, keyboardRoom]}
      // Browsers re-anchor the scroll when the list above the fold changes, which threw the page back
      // to the top as a search narrowed it (and closed the pinned search). Phones don't do this.
      style={pinned && Platform.OS === 'web' ? ({ overflowAnchor: 'none' } as object) : undefined}
      onLayout={pinned ? (e) => setViewport(e.nativeEvent.layout.height) : undefined}
      scrollEventThrottle={tracking ? 16 : undefined}
      {...webPull.handlers}
      onScroll={
        !tracking
          ? undefined
          : (e) => {
              const y = e.nativeEvent.contentOffset.y;
              webPull.scrolledTo(y);
              tabBar?.scrolled(y);
              if (!watching) return;
              const past = y > 56;
              if (past !== scrolled) setScrolled(past);
              // Stuck once the section's top meets the bottom of the title bar (or the screen's top).
              const reached =
                pinned !== undefined &&
                pinnedY !== null &&
                y >= pinnedY - PINNED_GAP - (stickyTitle !== undefined && past ? barHeight : 0);
              if (reached !== stuck) setStuck(reached);
            }
      }
      showsVerticalScrollIndicator={false}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      // On the web "on-drag" fires on any scroll, including the one a narrowing search causes, and
      // would drop the pinned search's cursor mid-word.
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : Platform.OS === 'web' && pinned ? 'none' : 'on-drag'}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accentPink}
            colors={[colors.accentPink]}
            progressBackgroundColor={colors.bgSurface}
          />
        ) : undefined
      }>
      {webPull.indicator}
      <PinnedSpot.Provider value={pinned ? setPinnedY : null}>{content}</PinnedSpot.Provider>
    </ScrollView>
  ) : null;
  const top = stickyTitle !== undefined && scrolled ? barHeight : 0;
  // The pinned copy lines up with the page's own column (wider on the desktop website).
  const column = StyleSheet.flatten(style);
  // Android draws edge to edge, so it no longer shrinks the app for the keyboard: a scrolling screen
  // makes room below and scrolls the field up (above), a fixed one shrinks to the space above it. iOS
  // scrolling screens inset themselves (automaticallyAdjustKeyboardInsets); fixed ones pad.
  const avoid = Platform.OS === 'android' ? (scroller ? undefined : 'height') : Platform.OS === 'ios' && !scroller ? 'padding' : undefined;
  const body = scroller && watching ? (
        <View style={styles.root}>
          {scroller}
          {pinned && stuck ? (
            // Its background runs up to the screen's top, under the title bar: while that bar fades
            // in (or the phone holds its animation mid-flick) the list can't show through above.
            <View style={[styles.pinnedBar, { paddingTop: top }]}>
              <View
                style={[
                  styles.pinnedInner,
                  styles.pinned,
                  column?.maxWidth !== undefined && { maxWidth: column.maxWidth },
                  column?.paddingHorizontal !== undefined && { paddingHorizontal: column.paddingHorizontal },
                ]}>
                <PinnedContent aside={pinned.props.aside}>{pinned.props.children}</PinnedContent>
              </View>
            </View>
          ) : null}
          {stickyTitle !== undefined ? (
            <StickyBar title={stickyTitle} visible={scrolled} joined={pinned !== undefined && stuck} onHeight={setBarHeight} />
          ) : null}
        </View>
      ) : scroller ? (
        scroller
      ) : (
        content
      );
  return (
    <SafeAreaView style={styles.root} edges={tabBar ? TAB_EDGES : EDGES}>
      {avoid ? <KeyboardAvoidingView style={styles.root} behavior={avoid}>{body}</KeyboardAvoidingView> : body}
    </SafeAreaView>
  );
}

// On phones the screen also stops above Android's nav keys or gesture bar (and the iPhone's home
// indicator), so its last button is never under them; in a tab only the tab bar is down there, so
// nothing is added. The website keeps drawing to the bottom edge.
const EDGES = Platform.OS === 'web' ? (['top', 'left', 'right'] as const) : (['top', 'left', 'right', 'bottom'] as const);
// A tab page runs to the bottom edge, under the floating tab bar (its room covers the indicator).
const TAB_EDGES = ['top', 'left', 'right'] as const;

// `joined`: the pinned search sits right under it, so the two read as one bar (one line, below both).
function StickyBar({
  title,
  visible,
  joined,
  onHeight,
}: {
  title: string;
  visible: boolean;
  joined: boolean;
  onHeight: (h: number) => void;
}) {
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(shown, { toValue: visible ? 1 : 0, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [visible, shown]);
  return (
    <Animated.View
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
      pointerEvents={visible ? 'auto' : 'none'}
      style={[styles.bar, joined && styles.barJoined, { opacity: shown, transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }] }]}>
      <View style={styles.barInner}>
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          style={({ pressed }) => [styles.barBack, pressed && { backgroundColor: colors.accentPinkDim }]}>
          <Icon name="chevron-back" size={18} color="accentPink" />
        </Pressable>
        <Text variant="heading" numberOfLines={1} style={styles.barTitle}>
          {title}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = themedStyles(() => ({
  pinned: {
    gap: spacing.md,
  },
  pinnedRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  pinnedMain: {
    flex: 1,
    minWidth: 0,
  },
  // The pinned copy: the page's own background, a hairline and a soft shadow, so the list slides
  // under it.
  pinnedBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.bgBase,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  pinnedInner: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: PINNED_GAP,
    paddingBottom: spacing.md,
  },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.bgBase,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  // Same height (the pinned bar sits exactly below it), just no line.
  barJoined: {
    borderBottomColor: 'transparent',
  },
  barInner: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  barBack: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barTitle: {
    flex: 1,
  },
  root: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  scroll: {
    flexGrow: 1,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
}));
