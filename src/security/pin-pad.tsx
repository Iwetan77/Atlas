import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, Platform, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { usePinKeyboard } from '@/security/pin-keyboard';
import { keyAt, type KeyRect } from '@/security/pin-touch';
import { colors, radii, spacing, themedStyles } from '@/theme';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'blank', '0', 'delete'] as const;
// Taps between two keys go to the nearer one: the gap between keys is 10.
const SLACK = 6;

// Digits stay in this mounted keypad only: never device storage, receipts or logs.
type Props = {
  onComplete: (pin: string) => void; disabled?: boolean; resetKey?: number; label?: string;
};
export function PinPad(props: Props) { return <PinPadEntry key={props.resetKey ?? 0} {...props} />; }
function PinPadEntry({ onComplete, disabled = false, label = 'Payment PIN' }: Props) {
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
    if (!key || key === 'blank') return;
    setDown((now) => ({ ...now, [touch]: key }));
    press(key);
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

  return (
    <View style={styles.pad}>
      <View style={styles.dots} accessible accessibilityLabel={label + ', ' + digits.length + ' of 4 digits entered'}>
        {[0, 1, 2, 3].map((i) => <View key={i} style={[styles.slot, digits.length > i && styles.slotFilled]}>
          <View style={[styles.dot, digits.length > i && styles.dotFilled]} />
        </View>)}
      </View>
      <View ref={keypad} style={styles.keys}
        // The keypad, not a key, is what every touch lands on: positions are then the keypad's own.
        pointerEvents="box-only"
        onTouchStart={Platform.OS === 'web' ? undefined : touchStart}
        onTouchEnd={Platform.OS === 'web' ? undefined : touchEnd}
        onTouchCancel={Platform.OS === 'web' ? undefined : touchEnd}>
        {KEYS.map((key) => key === 'blank'
          ? <View key={key} style={styles.keySpace} />
          : <View key={key}
              onLayout={(e: LayoutChangeEvent) => { rects.current[key] = e.nativeEvent.layout; }}
              // Screen readers still see a button per key, and activate it.
              accessible accessibilityRole="button" accessibilityState={{ disabled }}
              accessibilityLabel={key === 'delete' ? 'Delete PIN digit' : key}
              accessibilityActions={[{ name: 'activate' }]}
              onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'activate') press(key); }}
              style={[styles.key, key === 'delete' && styles.deleteKey, lit.has(key) && styles.pressed, disabled && styles.disabled]}>
              {key === 'delete' ? <Icon name="backspace-outline" size={23} color="textSecondary" />
                : <Text variant="title" style={styles.number}>{key}</Text>}
            </View>)}
      </View>
    </View>
  );
}
const styles = themedStyles(() => ({
  pad: { alignItems: 'center', gap: 20, width: '100%' },
  dots: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  slot: { width: 50, height: 54, borderRadius: radii.md, backgroundColor: colors.bgTabBar,
    borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  slotFilled: { backgroundColor: colors.accentPinkMuted, borderColor: colors.accentPinkTint },
  dot: { width: 9, height: 9, borderRadius: radii.pill, backgroundColor: colors.textDisabled },
  dotFilled: { backgroundColor: colors.accentPinkTint },
  keys: { flexDirection: 'row', flexWrap: 'wrap', width: '100%', maxWidth: 288, justifyContent: 'space-between', rowGap: 10,
    ...Platform.select({ web: { touchAction: 'manipulation', userSelect: 'none', cursor: 'pointer' } as object }) },
  keySpace: { width: '30%', height: 54 },
  key: { width: '30%', height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgTabBar },
  deleteKey: { backgroundColor: 'transparent', borderColor: 'transparent' },
  pressed: { backgroundColor: colors.accentPinkMuted, borderColor: colors.accentPinkTint },
  number: { fontSize: 25, lineHeight: 32 },
  disabled: { opacity: 0.4 },
}));
