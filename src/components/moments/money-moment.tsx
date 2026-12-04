import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { useSettings } from '@/settings/context';
import { type MoneySound, playMoneySound } from '@/sound/money-sounds';
import { colors, themedStyles } from '@/theme';

export type MomentKind = MoneySound;

const native = Platform.OS !== 'web';
const COIN = '#FFC83D';
const COIN_EDGE = '#E5A800';

function run(value: Animated.Value, duration: number, delay = 0, easing = Easing.out(Easing.cubic), useNativeDriver = native) {
  return Animated.timing(value, { toValue: 1, duration, delay, easing, useNativeDriver });
}

// The moment money moves, played once in place of a plain tick: a comet around the Atlas planet for a
// send, a coin hopping between balances for a move, a jar filling for savings. With a short sound,
// unless it's off in Profile, and still when the device asks for less motion.
export function MoneyMoment({ kind }: { kind: MomentKind }) {
  const { sounds } = useSettings();
  const played = useRef(false);
  useEffect(() => {
    if (played.current) return;
    played.current = true;
    if (sounds) playMoneySound(kind);
  }, [kind, sounds]);
  return (
    <View style={styles.stage} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {kind === 'send' ? <Send /> : kind === 'move' ? <Move /> : <Save />}
    </View>
  );
}

function useReducedMotion(values: Animated.Value[]) {
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) values.forEach((v) => v.setValue(1));
    }).catch(() => {});
  }, [values]);
}

function Send() {
  const [orbit] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(0));
  const [burst] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.parallel([
      run(orbit, 1100, 0, Easing.bezier(0.5, 0, 0.3, 1)),
      run(pop, 500, 750, Easing.inOut(Easing.quad)),
      run(burst, 700, 800),
    ]).start();
  }, [orbit, pop, burst]);
  useReducedMotion([orbit, pop, burst]);
  const rotate = orbit.interpolate({ inputRange: [0, 0.7, 1], outputRange: ['0deg', '300deg', '380deg'] });
  const scale = pop.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.15, 1] });
  return (
    <View style={styles.center}>
      <Animated.View style={[styles.planet, { transform: [{ scale }] }]}>
        <View style={styles.ring} />
      </Animated.View>
      <Animated.View style={[styles.orbit, { transform: [{ rotate }] }]}>
        <Animated.View style={[styles.comet, {
          opacity: orbit.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateX: orbit.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0, 0, 114] }) },
            { scale: orbit.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0.3] }) },
          ],
        }]} />
      </Animated.View>
      {[[-34, -30], [36, -26], [0, -44]].map(([x, y]) => (
        <Animated.View key={`${x}${y}`} style={[styles.spark, {
          opacity: burst.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 1, 0] }),
          transform: [
            { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
            { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) },
          ],
        }]} />
      ))}
    </View>
  );
}

function Move() {
  const [hop] = useState(() => new Animated.Value(0));
  const [squish] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.parallel([run(hop, 1000, 100, Easing.bezier(0.4, 0, 0.2, 1)), run(squish, 400, 950, Easing.inOut(Easing.quad))]).start();
  }, [hop, squish]);
  useReducedMotion([hop, squish]);
  return (
    <View style={styles.pockets}>
      <View style={styles.pocket}><Icon name="wallet-outline" size={18} color="textSecondary" /></View>
      <Animated.View style={[styles.pocket, styles.pocketTo, {
        transform: [{ scaleY: squish.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 0.88, 1] }) }],
      }]}>
        <Icon name="trending-up" size={18} color="accentPinkTint" />
      </Animated.View>
      <Animated.View style={[styles.coin, {
        transform: [
          { translateX: hop.interpolate({ inputRange: [0, 0.5, 0.85, 1], outputRange: [0, 61, 122, 122] }) },
          { translateY: hop.interpolate({ inputRange: [0, 0.5, 0.85, 1], outputRange: [0, -60, 6, 0] }) },
          { rotate: hop.interpolate({ inputRange: [0, 0.5, 0.85, 1], outputRange: ['0deg', '180deg', '360deg', '360deg'] }) },
        ],
      }]} />
    </View>
  );
}

function Save() {
  const [level] = useState(() => new Animated.Value(0));
  const [drops] = useState(() => [new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]);
  const [sprout] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.parallel([
      // A height can't run on the native driver.
      run(level, 1000, 400, Easing.out(Easing.cubic), false),
      ...drops.map((d, i) => run(d, 600, i * 250, Easing.in(Easing.quad))),
      run(sprout, 500, 1100, Easing.out(Easing.back(2))),
    ]).start();
  }, [level, drops, sprout]);
  useReducedMotion([level, sprout, ...drops]);
  return (
    <View style={styles.center}>
      <Animated.View style={[styles.sprout, {
        opacity: sprout,
        transform: [{ scale: sprout.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
      }]}>
        <Icon name="leaf" size={24} color="success" />
      </Animated.View>
      <View style={styles.jar}>
        <Animated.View style={[styles.fill, { height: level.interpolate({ inputRange: [0, 1], outputRange: [10, 62] }) }]} />
        {drops.map((d, i) => (
          <Animated.View key={i} style={[styles.drop, {
            opacity: d.interpolate({ inputRange: [0, 0.01, 0.9, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, 95] }) },
              { scale: d.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }) },
            ],
          }]} />
        ))}
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  stage: { width: 220, height: 150, alignItems: 'center', justifyContent: 'center' },
  center: { width: 220, height: 150, alignItems: 'center', justifyContent: 'center' },
  planet: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.accentPink },
  ring: { position: 'absolute', left: -14, top: 22, width: 82, height: 10, borderRadius: 41, borderWidth: 2,
    borderColor: colors.accentPinkTint, transform: [{ rotate: '-18deg' }] },
  orbit: { position: 'absolute', width: 120, height: 120, left: 50, top: 15 },
  comet: { position: 'absolute', left: 60 + 46 - 5, top: 55, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.textPrimary },
  spark: { position: 'absolute', left: 107, top: 62, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  pockets: { width: 188, height: 120, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  pocket: { width: 66, height: 84, borderRadius: 16, backgroundColor: colors.bgSurfaceAlt, alignItems: 'center',
    justifyContent: 'flex-end', paddingBottom: 10 },
  pocketTo: { backgroundColor: colors.accentPinkMuted },
  coin: { position: 'absolute', left: 20, top: 46, width: 26, height: 26, borderRadius: 13, backgroundColor: COIN,
    borderWidth: 3, borderColor: COIN_EDGE },
  sprout: { position: 'absolute', top: 2 },
  jar: { width: 86, height: 100, marginTop: 30, borderWidth: 3, borderTopWidth: 0, borderColor: colors.success,
    borderBottomLeftRadius: 22, borderBottomRightRadius: 22, overflow: 'hidden' },
  fill: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.successDim },
  drop: { position: 'absolute', left: 31, top: -24, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.success },
}));
