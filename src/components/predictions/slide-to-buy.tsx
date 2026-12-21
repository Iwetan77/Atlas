import { useEffect, useEffectEvent, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat,
  withSequence, withSpring, withTiming, Extrapolation,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { PredictionSport } from '@/api/predictions';
import { GOAL_SIZE, SportBall, SportGoal, SportScene, TRACK } from '@/components/predictions/sport-art';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { colors, fonts, radii, themedStyles } from '@/theme';

const INSET = 6;
const THUMB = TRACK - INSET * 2;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
// The ball falling: it gathers speed, as a dropped ball does.
const FALL = Easing.bezier(0.55, 0, 1, 0.45);
const SNAP_BACK = { duration: 400, dampingRatio: 0.8 };

// Where the ball ends up, from where it sat at the end of the track: up and into the goal, smaller
// because the goal is further away.
type Flight = { dy: number[]; times: number[]; scale: number; spin: number };
const FLIGHTS: Record<PredictionSport, Flight> = {
  // Up over the rim, then down through it and into the net.
  basketball: { dy: [-100, -72, -54], times: [320, 170, 150], scale: 0.58, spin: -220 },
  // Struck into the top of the net.
  football: { dy: [-61, -58, -58], times: [360, 90, 60], scale: 0.48, spin: 540 },
  // End over end, between the posts and on over them.
  'american-football': { dy: [-100, -118, -118], times: [460, 160, 40], scale: 0.42, spin: 720 },
};

type Props = {
  label: string;
  sport: PredictionSport | null;
  disabled?: boolean;
  // What's happening while the purchase runs, written across the track.
  progress?: string;
  // Called once the thumb reaches the end. True when it went through: the ball scores (if
  // `celebrate`), then onScored. False springs the thumb back.
  onSlide: () => Promise<boolean>;
  celebrate?: boolean;
  onScored?: () => void;
};

// Slide to pay: the thumb is the market's ball (an arrow when it isn't a sport), the ground shows
// under it as it goes, and a buy that goes through ends with the ball scoring.
export function SlideToBuy({ label, sport, disabled, progress, onSlide, celebrate = true, onScored }: Props) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'busy' | 'scoring'>('idle');
  const busy = phase !== 'idle';
  const x = useSharedValue(0);
  const max = useSharedValue(0);
  const full = useSharedValue(0);
  const press = useSharedValue(1);
  const spin = useSharedValue(0);
  const dy = useSharedValue(0);
  const scale = useSharedValue(1);
  const turn = useSharedValue(0);
  const fade = useSharedValue(1);
  const goal = useSharedValue(0);
  const swish = useSharedValue(1);
  // Only a clock: when it reaches 1 the moment is over.
  const done = useSharedValue(0);

  // While it's paying, the ball turns slowly in place at the end of the track.
  useEffect(() => {
    if (phase !== 'busy' || !sport || reduced) return;
    spin.set(withRepeat(withTiming(spin.get() + 360, { duration: 1600, easing: Easing.linear }), -1, false));
    return () => {
      cancelAnimation(spin);
      spin.set(withTiming(Math.round(spin.get() / 360) * 360, { duration: 200, easing: EASE_OUT }));
    };
  }, [phase, sport, reduced, spin]);

  const reset = () => {
    x.set(0); dy.set(0); scale.set(1); turn.set(0); fade.set(1); goal.set(0); swish.set(1); spin.set(0); done.set(0);
    setPhase('idle');
  };
  const scored = () => {
    onScored?.();
    // Back to the start behind the receipt, ready for the next one.
    setTimeout(reset, 400);
  };
  const score = () => {
    setPhase('scoring');
    if (!sport || reduced) {
      // No ball to fly: the arrow becomes a tick and holds a moment.
      goal.set(withTiming(1, { duration: 200, easing: EASE_OUT }));
      done.set(withDelay(650, withTiming(1, { duration: 1 }, (finished) => { 'worklet'; if (finished) scheduleOnRN(scored); })));
      return;
    }
    const f = FLIGHTS[sport];
    goal.set(withTiming(1, { duration: 220, easing: EASE_OUT }));
    const lift = 160;
    dy.set(withDelay(lift, withSequence(
      withTiming(f.dy[0], { duration: f.times[0], easing: EASE_OUT }),
      withTiming(f.dy[1], { duration: f.times[1], easing: sport === 'basketball' ? FALL : EASE_OUT }),
      withTiming(f.dy[2], { duration: f.times[2], easing: EASE_OUT }),
    )));
    scale.set(withDelay(lift, withTiming(f.scale, { duration: f.times[0], easing: EASE_OUT })));
    turn.set(withDelay(lift, withTiming(f.spin, { duration: f.times[0] + f.times[1], easing: EASE_OUT })));
    const arrive = lift + f.times[0] + f.times[1];
    // The net takes the ball; posts just stand there.
    if (sport !== 'american-football') swish.set(withDelay(arrive - 40, withSequence(
      withTiming(sport === 'basketball' ? 1.14 : 1.06, { duration: 110, easing: EASE_OUT }),
      withTiming(1, { duration: 260, easing: EASE_OUT }),
    )));
    fade.set(withDelay(arrive + f.times[2] + (sport === 'basketball' ? 0 : 160), withTiming(0, { duration: 180 })));
    done.set(withDelay(arrive + 520, withTiming(1, { duration: 1 }, (finished) => { 'worklet'; if (finished) scheduleOnRN(scored); })));
  };
  // The thumb reached the end: pay, once.
  const settle = useEffectEvent((ok: boolean) => {
    if (ok && celebrate) score();
    else { setPhase('idle'); x.set(withSpring(0, SNAP_BACK)); }
  });
  const pay = useEffectEvent(() => onSlide());
  useEffect(() => {
    if (phase !== 'busy') return;
    let live = true;
    pay().catch(() => false).then((ok) => { if (live) settle(ok); });
    return () => { live = false; };
  }, [phase]);

  const enabled = !disabled && !busy && width > 0;
  const pan = Gesture.Pan()
    .enabled(enabled)
    .activeOffsetX([-8, 8])
    .failOffsetY([-14, 14])
    .onBegin(() => { press.set(withTiming(0.94, { duration: 120, easing: EASE_OUT })); })
    .onUpdate((e) => { x.set(Math.min(Math.max(e.translationX, 0), max.get())); })
    .onEnd((e) => {
      const m = max.get(), p = m > 0 ? x.get() / m : 0;
      // Most of the way, or a flick past halfway: it goes. Anything less rolls back.
      if (p > 0.9 || (p > 0.5 && e.velocityX > 900)) {
        x.set(withTiming(m, { duration: 140, easing: EASE_OUT }));
        scheduleOnRN(setPhase, 'busy');
      } else x.set(withSpring(0, { ...SNAP_BACK, velocity: e.velocityX }));
    })
    .onFinalize(() => { press.set(withTiming(1, { duration: 150, easing: EASE_OUT })); });

  // The ground shows from the start up to the middle of the ball, and all of it once the ball is home.
  const edge = (at: number, m: number) => {
    'worklet';
    return at + INSET + THUMB / 2 + (m > 0 ? at / m : 0) * (THUMB / 2 + INSET);
  };
  const revealOuter = useAnimatedStyle(() => ({
    opacity: interpolate(x.get(), [0, 10], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateX: -full.get() + edge(x.get(), max.get()) }],
  }));
  const revealInner = useAnimatedStyle(() => ({ transform: [{ translateX: full.get() - edge(x.get(), max.get()) }] }));
  const hint = useAnimatedStyle(() => ({
    opacity: interpolate(x.get(), [0, Math.max(max.get() * 0.45, 1)], [1, 0], Extrapolation.CLAMP),
  }));
  const thumb = useAnimatedStyle(() => ({
    opacity: fade.get(),
    transform: [
      { translateX: x.get() }, { translateY: dy.get() },
      // A ball rolls as far as it travels; the arrow just slides.
      { rotate: `${(sport ? x.get() / (THUMB / 2) * 180 / Math.PI : 0) + spin.get() + turn.get()}deg` },
      { scale: scale.get() * press.get() },
    ],
  }));
  const goalStyle = useAnimatedStyle(() => ({
    opacity: goal.get(),
    transform: [{ translateY: interpolate(goal.get(), [0, 1], [10, 0]) }, { scale: interpolate(goal.get(), [0, 1], [0.92, 1]) }],
  }));
  const netStyle = useAnimatedStyle(() => ({
    opacity: goal.get(),
    transform: [{ translateY: interpolate(goal.get(), [0, 1], [10, 0]) }, { scaleY: swish.get() * interpolate(goal.get(), [0, 1], [0.92, 1]) },
      { scaleX: interpolate(goal.get(), [0, 1], [0.92, 1]) }],
  }));

  const goalBox = sport ? GOAL_SIZE[sport] : null;
  const goalLeft = goalBox ? width - INSET - THUMB / 2 - goalBox.width / 2 : 0;
  const goalPlace = goalBox ? { left: goalLeft, top: -goalBox.height, width: goalBox.width, height: goalBox.height } : null;
  const tick = phase === 'scoring' && (!sport || reduced);

  return <GestureHandlerRootView style={[styles.root, disabled && !busy && styles.off]}>
    <View
      accessible accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled, busy }}
      accessibilityActions={[{ name: 'activate', label }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName !== 'activate' || !enabled) return;
        x.set(withTiming(max.get(), { duration: 200, easing: EASE_OUT }));
        setPhase('busy');
      }}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        setWidth(w); full.set(w); max.set(Math.max(0, w - THUMB - INSET * 2));
      }}>
      <View style={styles.track}>
        {/* At rest: the ground faintly, under the label. */}
        {sport ? <View style={styles.faint} pointerEvents="none"><SportScene sport={sport} width={width} /></View> : null}
        <Animated.View style={[styles.reveal, revealOuter]} pointerEvents="none">
          <Animated.View style={[styles.fill, revealInner]}><SportScene sport={sport} width={width} /></Animated.View>
        </Animated.View>
        <Animated.View style={[styles.hint, hint]} pointerEvents="none">
          <Text variant="bodyStrong" numberOfLines={1} style={styles.label}>{label}</Text>
          <View style={styles.chevrons}>
            <Icon name="chevron-forward" size={16} color="textSecondary" />
            <View style={styles.chevron}><Icon name="chevron-forward" size={16} color="textPrimary" /></View>
          </View>
        </Animated.View>
        {busy && progress && !tick ? <View style={styles.progress} pointerEvents="none">
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.progressText}>{progress}</Text>
        </View> : null}
      </View>
      {goalPlace && sport ? <Animated.View style={[styles.goal, goalPlace, goalStyle]} pointerEvents="none">
        <SportGoal sport={sport} layer="back" />
      </Animated.View> : null}
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.thumb, thumb]}>
          {tick ? <View style={styles.tick}><Icon name="checkmark" size={26} color="accentPink" /></View> : <SportBall sport={sport} size={THUMB} />}
        </Animated.View>
      </GestureDetector>
      {goalPlace && sport ? <Animated.View style={[styles.goal, goalPlace, netStyle, styles.netOrigin]} pointerEvents="none">
        <SportGoal sport={sport} layer="front" />
      </Animated.View> : null}
    </View>
  </GestureHandlerRootView>;
}

const FILL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;
const styles = themedStyles(() => ({
  // Sized by the track, never stretched or squeezed (flex: 0 collapses it to nothing on the web).
  root: { flexGrow: 0, flexShrink: 0 },
  off: { opacity: 0.45 },
  track: { height: TRACK, borderRadius: radii.pill, overflow: 'hidden', backgroundColor: colors.bgTabBar, justifyContent: 'center' },
  faint: { ...FILL, opacity: 0.16 },
  reveal: { ...FILL, overflow: 'hidden' },
  fill: { ...FILL },
  hint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingLeft: THUMB + INSET * 2, paddingRight: INSET * 3 },
  label: { flexShrink: 1 },
  chevrons: { flexDirection: 'row' },
  chevron: { marginLeft: -9 },
  progress: { ...FILL, justifyContent: 'center', paddingLeft: 22, paddingRight: THUMB + INSET * 3 },
  progressText: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20, color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  thumb: { position: 'absolute', left: INSET, top: INSET, width: THUMB, height: THUMB },
  tick: { width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  goal: { position: 'absolute' },
  netOrigin: { transformOrigin: 'top' },
}));
