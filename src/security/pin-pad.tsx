import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, View, type DimensionValue, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { usePinKeyboard } from '@/security/pin-keyboard';
import { keyAt, type KeyRect } from '@/security/pin-touch';
import { colors, fonts, radii, spacing, themedStyles } from '@/theme';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'blank', '0', 'delete'] as const;
// Between keys and rows. Taps in a gap go to the nearer key.
const GAP = 10;
const SLACK = GAP / 2 + 1;

// Digits stay in this mounted keypad only: never device storage, receipts or logs.
// `screen`: a whole screen's keypad (the lock), the PIN boxes in the middle with `header` above them and
// the keys along the bottom. `sheet` (default): compact, inside a sheet. `children` go under the PIN
// boxes (a problem, a spinner), `footer` under the keys; `aside` fills the empty key left of 0.
type Props = {
  onComplete: (pin: string) => void; disabled?: boolean; resetKey?: number; label?: string;
  variant?: 'sheet' | 'screen'; header?: ReactNode; children?: ReactNode; footer?: ReactNode;
  // `caption` is the word under its icon ("Face ID"), so it isn't a mystery symbol. Without an aside the
  // 0 key is twice as wide.
  aside?: { icon: IconName; label: string; caption?: string; onPress: () => void };
};
export function PinPad(props: Props) { return <PinPadEntry key={props.resetKey ?? 0} {...props} />; }
function PinPadEntry({
  onComplete, disabled = false, label = 'Payment PIN', variant = 'sheet', header, children, footer, aside,
}: Props) {
  const [digits, setDigits] = useState('');
  // Keys under a finger right now, by touch: each lights up until its finger lifts.
  const [down, setDown] = useState<Record<string, string>>({});
  const submitted = useRef(false);
  // React may batch several taps/keystrokes before drawing. Keep the current entry synchronously.
  const entry = useRef('');
  const rects = useRef<Record<string, KeyRect>>({});
  const keypad = useRef<View>(null);
  const clear = () => { entry.current = ''; setDigits(''); submitted.current = false; };
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') { entry.current = ''; setDigits(''); submitted.current = false; }
    });
    return () => subscription.remove();
  }, []);
  const press = (key: string) => {
    if (disabled || submitted.current) return;
    const next = key === 'Backspace' || key === 'delete'
      ? entry.current.slice(0, -1) : (entry.current + key).replace(/[^0-9]/g, '').slice(0, 4);
    entry.current = next;
    setDigits(next);
    if (next.length === 4) { submitted.current = true; entry.current = ''; setDigits(''); onComplete(next); }
  };
  usePinKeyboard(press, clear);

  // A key counts the moment a finger lands on it, each finger on its own. As buttons, a key counted
  // when its finger lifted, and only one touch at a time could press: typing fast with two thumbs,
  // a key pressed before the last one was let go didn't count. The keypad takes every touch itself
  // and finds the key under each finger (on Android every finger of a gesture is reported against the
  // first one's view, so a handler per key would hear the wrong key).
  const land = (touch: string, x: number, y: number) => {
    const key = keyAt(rects.current, x, y, SLACK);
    if (!key || (key === 'blank' && !aside)) return;
    setDown((now) => ({ ...now, [touch]: key }));
    if (key === 'blank') aside?.onPress();
    else press(key);
  };
  const lift = (touch: string) => setDown((now) => {
    if (!(touch in now)) return now;
    const rest = { ...now };
    delete rest[touch];
    return rest;
  });
  const touchStart = (e: GestureResponderEvent) => {
    for (const t of e.nativeEvent.changedTouches) land(String(t.identifier), t.locationX, t.locationY);
  };
  const touchEnd = (e: GestureResponderEvent) => {
    for (const t of e.nativeEvent.changedTouches) lift(String(t.identifier));
  };
  // The web: pointer events, which a mouse makes too.
  const landOnWeb = useEffectEvent(land);
  const liftOnWeb = useEffectEvent(lift);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = keypad.current as unknown as HTMLElement | null;
    if (!node) return;
    const pointerDown = (event: PointerEvent) => {
      if (event.button > 0) return;
      // No focus ring, text selection or double-tap zoom from a tap.
      event.preventDefault();
      const box = node.getBoundingClientRect();
      landOnWeb(`p${event.pointerId}`, event.clientX - box.left, event.clientY - box.top);
    };
    const pointerUp = (event: PointerEvent) => liftOnWeb(`p${event.pointerId}`);
    node.addEventListener('pointerdown', pointerDown);
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) node.addEventListener(type, pointerUp);
    return () => {
      node.removeEventListener('pointerdown', pointerDown);
      for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) node.removeEventListener(type, pointerUp);
    };
  }, []);
  const lit = new Set(Object.values(down));
  const screen = variant === 'screen';
  // Three keys a row with a gap between, sized from the keypad's width.
  const [width, setWidth] = useState(0);
  const keyWidth: DimensionValue = width ? (width - 2 * GAP) / 3 : '31%';
  const keyHeight = screen ? 62 : 54;

  const boxes = (
    <View style={styles.boxes} accessible accessibilityLabel={label + ', ' + digits.length + ' of 4 digits entered'}>
      {[0, 1, 2, 3].map((i) => <View key={i}
        style={[styles.box, digits.length === i && !disabled && styles.boxNext, digits.length > i && styles.boxFilled]}>
        {digits.length > i ? <View style={styles.dot} /> : null}
      </View>)}
    </View>
  );
  const keys = (
    <View ref={keypad} style={[styles.keys, screen && styles.keysScreen]}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      // The keypad, not a key, is what every touch lands on: positions are then the keypad's own.
      pointerEvents="box-only"
      onTouchStart={Platform.OS === 'web' ? undefined : touchStart}
      onTouchEnd={Platform.OS === 'web' ? undefined : touchEnd}
      onTouchCancel={Platform.OS === 'web' ? undefined : touchEnd}>
      {KEYS.map((key) => {
        // With nothing in the corner left of 0, the 0 takes that space too.
        const wide = key === '0' && !aside;
        const size = { width: wide ? (width ? 2 * (width - 2 * GAP) / 3 + GAP : '65%') as DimensionValue : keyWidth, height: keyHeight };
        if (key === 'blank' && !aside) return null;
        const name = key === 'blank' ? aside!.label : key === 'delete' ? 'Delete PIN digit' : key;
        return <View key={key} style={[styles.key, size, key === 'blank' || key === 'delete' ? styles.plain : null,
            lit.has(key) && styles.pressed, disabled && styles.disabled]}
          onLayout={(e: LayoutChangeEvent) => { rects.current[key] = e.nativeEvent.layout; }}
          // Screen readers still see a button per key, and activate it. On the web a key never takes focus:
          // the lock screen's modal focused its first button, the 1, and the browser ringed it in blue.
          // A keyboard types digits straight in (usePinKeyboard).
          accessible accessibilityRole="button" accessibilityState={{ disabled }} accessibilityLabel={name}
          focusable={Platform.OS !== 'web'}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName !== 'activate') return;
            if (key === 'blank') aside?.onPress(); else press(key);
          }}>
          {key === 'delete' ? <Icon name="backspace-outline" size={24} color="textSecondary" />
            : key === 'blank' ? <View style={styles.aside}>
              <Icon name={aside!.icon} size={aside!.caption ? 22 : 26} color="accentPinkTint" />
              {aside!.caption ? <Text variant="caption" color="textSecondary" numberOfLines={1}>{aside!.caption}</Text> : null}
            </View>
            : <Text style={[styles.number, screen && styles.numberScreen]}>{key}</Text>}
        </View>;
      })}
    </View>
  );

  if (screen) {
    return (
      <View style={styles.screen}>
        <View style={styles.top}>
          {header}
          {boxes}
          <View style={styles.below}>{children}</View>
        </View>
        {keys}
        {footer}
      </View>
    );
  }
  return (
    <View style={styles.pad}>
      {header}
      {boxes}
      {children}
      {keys}
      {footer}
    </View>
  );
}
const styles = themedStyles(() => ({
  pad: { alignItems: 'center', gap: 20, width: '100%' },
  screen: { flex: 1, width: '100%', alignItems: 'center' },
  top: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', gap: spacing.xl },
  // Room for a line (a problem, a spinner) without the boxes jumping when it shows.
  below: { minHeight: 24, alignItems: 'center', justifyContent: 'center' },
  boxes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  box: { width: 54, height: 58, borderRadius: 16, backgroundColor: colors.bgTabBar,
    borderWidth: 1.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  boxNext: { borderColor: colors.border },
  boxFilled: { borderColor: colors.accentPink },
  dot: { width: 12, height: 12, borderRadius: radii.pill, backgroundColor: colors.accentPink },
  keys: { flexDirection: 'row', flexWrap: 'wrap', width: '100%', maxWidth: 300, gap: GAP,
    ...Platform.select({ web: { touchAction: 'manipulation', userSelect: 'none', cursor: 'pointer', outlineStyle: 'none',
      WebkitTapHighlightColor: 'transparent' } as object }) },
  keysScreen: { maxWidth: 420 },
  key: { alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: colors.bgTabBar,
    ...Platform.select({ web: { outlineStyle: 'none', WebkitTapHighlightColor: 'transparent' } as object }) },
  plain: { backgroundColor: 'transparent' },
  pressed: { backgroundColor: colors.bgSurface },
  number: { fontFamily: fonts.displaySemi, fontSize: 24, lineHeight: 30, color: colors.textPrimary },
  numberScreen: { fontSize: 27, lineHeight: 34 },
  disabled: { opacity: 0.4 },
  aside: { alignItems: 'center', gap: 2 },
}));
