import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable } from 'react-native';

import { colors, themedStyles } from '@/theme';

const WIDTH = 52;
const HEIGHT = 32;
const INSET = 3;
const KNOB = HEIGHT - INSET * 2;
const TRAVEL = WIDTH - KNOB - INSET * 2;

// An on/off switch: a thick rounded track with a white knob that fills its height, pink when on.
// Drawn here instead of React Native's Switch, which is a thin line with a small dot on the website.
export function Toggle({ value, onChange, disabled, accessibilityLabel }: {
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const [on] = useState(() => new Animated.Value(value ? 1 : 0));
  useEffect(() => {
    Animated.timing(on, { toValue: value ? 1 : 0, duration: 180, easing: Easing.bezier(0.23, 1, 0.32, 1), useNativeDriver: false }).start();
  }, [on, value]);
  const track = on.interpolate({ inputRange: [0, 1], outputRange: [colors.textDisabled, colors.accentPink] });
  const x = on.interpolate({ inputRange: [0, 1], outputRange: [0, TRAVEL] });
  return (
    <Pressable
      onPress={() => onChange(!value)}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [disabled && styles.disabled, pressed && styles.pressed]}>
      <Animated.View style={[styles.track, { backgroundColor: track }]}>
        <Animated.View style={[styles.knob, { transform: [{ translateX: x }] }]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  track: {
    width: WIDTH,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    padding: INSET,
    justifyContent: 'center',
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.surfaceLight,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
  disabled: {
    opacity: 0.5,
  },
}));
