import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, type LayoutChangeEvent, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, type SharedValue, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { coverStatusBar, finishOpening, FADE_MS, LONGEST_MS, OPENING_BACKGROUND, OPENING_PINK } from './opening-shared';

export { OPENING_BACKGROUND, opensWithAnimation } from './opening-shared';

// The Atlas logo, drawn: a planet, its tilted ring (behind it at the top, in front at the bottom, with
// a gap in the background colour where it crosses), and a moon on the ring. Measured against the
// original clip's frames, so it looks the same, sharp at any size.
const VIEW = { x: 24, y: 36, width: 552, height: 310 };
const PLANET = { cx: 297, cy: 191, r: 146 };
const RING = { cx: 300, cy: 184, rx: 268, ry: 90, tilt: 18, width: 22, gap: 12 };
const MOON_R = 36;
const MOON = (() => {
  const theta = (-36 * Math.PI) / 180, tilt = (RING.tilt * Math.PI) / 180;
  const x = RING.rx * Math.cos(theta), y = RING.ry * Math.sin(theta);
  return { cx: RING.cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy: RING.cy + x * Math.sin(tilt) + y * Math.cos(tilt) };
})();
// The whole ring from its top, clockwise; and its front half (in front of the planet).
const RING_PATH = `M${RING.cx} ${RING.cy - RING.ry} A${RING.rx} ${RING.ry} 0 1 1 ${RING.cx} ${RING.cy + RING.ry} A${RING.rx} ${RING.ry} 0 1 1 ${RING.cx} ${RING.cy - RING.ry}`;
const FRONT_PATH = `M${RING.cx + RING.rx} ${RING.cy} A${RING.rx} ${RING.ry} 0 0 1 ${RING.cx - RING.rx} ${RING.cy}`;
const RING_LENGTH = Math.PI * (3 * (RING.rx + RING.ry) - Math.sqrt((3 * RING.rx + RING.ry) * (RING.rx + 3 * RING.ry)));
const TILT = `rotate(${RING.tilt} ${RING.cx} ${RING.cy})`;
// How far the ring's front, with its gap, reaches from the logo's centre (the flood's centre too), in
// the drawing's units: the pink flood has to cover this before the gap can turn pink.
const GAP_REACH = (() => {
  const tilt = (RING.tilt * Math.PI) / 180, ox = VIEW.x + VIEW.width / 2, oy = VIEW.y + VIEW.height / 2;
  let far = 0;
  for (let i = 0; i <= 180; i++) {
    const theta = (i * Math.PI) / 180, x = RING.rx * Math.cos(theta), y = RING.ry * Math.sin(theta);
    far = Math.max(far, Math.hypot(RING.cx + x * Math.cos(tilt) - y * Math.sin(tilt) - ox, RING.cy + x * Math.sin(tilt) + y * Math.cos(tilt) - oy));
  }
  return far + RING.width / 2 + RING.gap;
})();

// The timeline (ms), as in the original: the ring draws itself and its moon appears, the planet pops in,
// pink floods out from it, the logo moves aside for "atlas" letter by letter, then everything folds
// into the app icon, which shrinks away.
const T = {
  ringFrom: 200, ringTo: 1050, moonFrom: 900, moonTo: 1150, planetFrom: 1050, planetTo: 1400,
  floodFrom: 1600, floodTo: 2050, asideFrom: 2050, asideTo: 2450, lettersFrom: 2350, letterStep: 90,
  backFrom: 4250, backTo: 4600, foldFrom: 4500, foldTo: 4900, shrinkFrom: 4950, shrinkTo: 5300,
};
const TOTAL = 5350;
const WORD = ['a', 't', 'l', 'a', 's'];

// 0 → 1 across [from, to], eased; 0 before, 1 after.
function seg(t: number, from: number, to: number, ease: (v: number) => number = (v) => v) {
  'worklet';
  if (t <= from) return 0;
  if (t >= to) return 1;
  return ease((t - from) / (to - from));
}
function mix(a: number, b: number, v: number) {
  'worklet';
  return a + (b - a) * v;
}
const out = Easing.out(Easing.cubic);
const inOut = Easing.inOut(Easing.cubic);
const pop = Easing.out(Easing.back(1.8));

// On the phone app every shape that changes is a view moved by a transform, drawn on the GPU; only the
// ring drawing itself is an animated drawing. Changing drawings every frame (a screen-sized pink circle,
// the planet and moon growing) made Android redraw them on the main thread and drop frames. The website
// keeps the drawings, which browsers animate smoothly.
const VIEWS = Platform.OS !== 'web';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedRect = Animated.createAnimatedComponent(Rect);

export function OpeningAnimation({ onDone }: { onDone: () => void }) {
  // Sized to the opening itself as laid out (on an iPhone Home Screen app the page can be taller than
  // the window it reports); the window until then.
  const screen = useWindowDimensions();
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const W = box?.width ?? screen.width, H = box?.height ?? screen.height;
  const t = useSharedValue(0);
  const fade = useSharedValue(1);
  const [leaving, setLeaving] = useState(false);
  const [wordWidth, setWordWidth] = useState(0);
  const left = useRef(false);

  // Sizes: the logo alone, then beside "atlas", then inside the app-icon tile.
  const logoW = Math.min(W * 0.62, 340);
  const logoH = (logoW * VIEW.height) / VIEW.width;
  const small = 0.42;
  const fontSize = logoH * small * 0.78;
  const space = fontSize * 0.28;
  const word = wordWidth || fontSize * 2.3;
  const tile = Math.min(W, H) * 0.24;
  const inTile = (tile * 0.72) / logoW;
  // Side by side, the pair is centred: the logo sits left of centre by half the word and the gap.
  const shift = -(word + space) / 2;
  const reach = Math.hypot(W, H);

  const leave = useCallback(() => {
    if (left.current) return;
    left.current = true;
    setLeaving(true);
    finishOpening();
    fade.set(withTiming(0, { duration: FADE_MS }));
    setTimeout(onDone, FADE_MS);
  }, [fade, onDone]);

  // The status-bar area is part of the opening until it has faded out and gone.
  useEffect(() => coverStatusBar(), []);

  useEffect(() => {
    // It ends when the animation does. On the phone the clock waits two frames, for the app mounting
    // underneath to be drawn once: started together, the ring's first moments were skipped.
    const play = () => t.set(withTiming(TOTAL, { duration: TOTAL, easing: Easing.linear }, (finished) => {
      'worklet';
      if (finished) scheduleOnRN(leave);
    }));
    let frame = 0;
    if (VIEWS) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(play); });
    else play();
    const longest = setTimeout(leave, LONGEST_MS);
    // Someone who asked their phone for less motion goes straight in.
    if (Platform.OS !== 'web') {
      AccessibilityInfo.isReduceMotionEnabled().then((reduced) => { if (reduced) leave(); }).catch(() => {});
    }
    return () => { clearTimeout(longest); cancelAnimationFrame(frame); };
  }, [t, leave]);

  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: RING_LENGTH * (1 - seg(t.value, T.ringFrom, T.ringTo, inOut)),
  }));
  const moonProps = useAnimatedProps(() => ({ r: MOON_R * seg(t.value, T.moonFrom, T.moonTo, pop) }));
  const planetProps = useAnimatedProps(() => ({ r: PLANET.r * seg(t.value, T.planetFrom, T.planetTo, pop) }));
  // The ring's front only exists once there's a planet to pass in front of.
  const frontProps = useAnimatedProps(() => ({ opacity: seg(t.value, T.planetFrom, T.planetFrom + 120) }));
  // Its gap is the background's colour: dark, then pink in the frame the flood covers all of it. Faded
  // in over time instead, it showed as a pink arc beyond the flood whenever a frame came early, and the
  // dark gap left under the pink one drew a dark edge along it.
  const gapReach = (GAP_REACH * logoW) / VIEW.width;
  const covered = (now: number) => {
    'worklet';
    return now >= T.floodTo || reach * seg(now, T.floodFrom, T.floodTo, out) >= gapReach;
  };
  const darkGapProps = useAnimatedProps(() => ({
    opacity: covered(t.value) ? 0 : seg(t.value, T.planetFrom, T.planetFrom + 120),
  }));
  const pinkGapProps = useAnimatedProps(() => ({ opacity: covered(t.value) ? 1 : 0 }));

  // The pink flood, and then the pink screen folding into the app icon's tile, which shrinks away: shapes
  // in one drawing the size of the screen. As boxes resized every frame, Safari on iPhone sometimes left
  // an edge of an earlier frame behind (a faint pink line under the tile); a drawing repaints whole.
  const floodProps = useAnimatedProps(() => {
    const grow = seg(t.value, T.floodFrom, T.floodTo, out);
    // Not drawn at all until it grows.
    return { r: reach * grow, opacity: grow > 0 && t.value < T.floodTo ? 1 : 0 };
  });
  const panelProps = useAnimatedProps(() => {
    const fold = seg(t.value, T.foldFrom, T.foldTo, inOut);
    const shrink = seg(t.value, T.shrinkFrom, T.shrinkTo, Easing.in(Easing.cubic));
    const width = mix(W, tile, fold) * (1 - shrink), height = mix(H, tile, fold) * (1 - shrink);
    const corner = mix(0, tile * 0.225, fold) * (1 - shrink);
    return {
      x: (W - width) / 2, y: (H - height) / 2, width, height, rx: corner, ry: corner,
      opacity: t.value >= T.floodTo ? 1 - shrink : 0,
    };
  });
  // The same, as views: the flood a circle the size of its reach, scaled up from nothing; the panel a
  // tile-sized square stretched to the screen, then let back to its own size and shrunk away.
  const floodStyle = useAnimatedStyle(() => {
    const grow = seg(t.value, T.floodFrom, T.floodTo, out);
    return { opacity: grow > 0 && t.value < T.floodTo ? 1 : 0, transform: [{ scale: grow }] };
  });
  const panelStyle = useAnimatedStyle(() => {
    const fold = seg(t.value, T.foldFrom, T.foldTo, inOut);
    const shrink = seg(t.value, T.shrinkFrom, T.shrinkTo, Easing.in(Easing.cubic));
    // A pixel over on each side, so the stretched square's edges never show.
    const sx = mix(W + 2, tile, fold) / tile, sy = mix(H + 2, tile, fold) / tile;
    return {
      opacity: t.value >= T.floodTo ? 1 - shrink : 0,
      borderRadius: mix(0, tile * 0.225, fold) / Math.sqrt(sx * sy),
      transform: [{ scaleX: sx * (1 - shrink) }, { scaleY: sy * (1 - shrink) }],
    };
  });
  const planetStyle = useAnimatedStyle(() => ({ transform: [{ scale: seg(t.value, T.planetFrom, T.planetTo, pop) }] }));
  const moonStyle = useAnimatedStyle(() => ({ transform: [{ scale: seg(t.value, T.moonFrom, T.moonTo, pop) }] }));
  const frontStyle = useAnimatedStyle(() => ({ opacity: seg(t.value, T.planetFrom, T.planetFrom + 120) }));
  const darkGapStyle = useAnimatedStyle(() => ({ opacity: covered(t.value) ? 0 : 1 }));
  const pinkGapStyle = useAnimatedStyle(() => ({ opacity: covered(t.value) ? 1 : 0 }));

  const logo = useAnimatedStyle(() => {
    const aside = seg(t.value, T.asideFrom, T.asideTo, inOut);
    const back = seg(t.value, T.backFrom, T.backTo, inOut);
    const fold = seg(t.value, T.foldFrom, T.foldTo, inOut);
    const shrink = seg(t.value, T.shrinkFrom, T.shrinkTo, Easing.in(Easing.cubic));
    const scale = mix(mix(1, small, aside), inTile, fold) * (1 - shrink);
    return {
      opacity: 1 - shrink,
      transform: [{ translateX: shift * aside * (1 - back) }, { scale }],
    };
  });

  const measure = useCallback((e: LayoutChangeEvent) => setWordWidth(e.nativeEvent.layout.width), []);
  const all = useAnimatedStyle(() => ({ opacity: fade.value }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.overlay, all]} pointerEvents={leaving ? 'none' : 'auto'}
      onLayout={(e: LayoutChangeEvent) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) setBox({ width, height });
      }}>
      <StatusBar style="light" />
      <Pressable style={StyleSheet.absoluteFill} onPress={leave} accessibilityRole="button" accessibilityLabel="Skip the opening animation">
        {VIEWS ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Animated.View style={[styles.pink, { left: W / 2 - reach, top: H / 2 - reach, width: 2 * reach, height: 2 * reach, borderRadius: reach }, floodStyle]} />
            <Animated.View style={[styles.pink, { left: (W - tile) / 2, top: (H - tile) / 2, width: tile, height: tile }, panelStyle]} />
          </View>
        ) : (
          <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
            <AnimatedCircle cx={W / 2} cy={H / 2} fill={OPENING_PINK} animatedProps={floodProps} />
            <AnimatedRect fill={OPENING_PINK} animatedProps={panelProps} />
          </Svg>
        )}
        <View style={styles.center} pointerEvents="none">
          <Animated.View style={[{ width: logoW, height: logoH }, logo]}>
            {VIEWS ? <LogoViews width={logoW} height={logoH} ring={ringProps} planet={planetStyle} moon={moonStyle}
              front={frontStyle} darkGap={darkGapStyle} pinkGap={pinkGapStyle} /> : <Svg width={logoW} height={logoH} viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}>
              <G transform={TILT}>
                <AnimatedPath d={RING_PATH} fill="none" stroke="#fff" strokeWidth={RING.width} strokeLinecap="round"
                  strokeDasharray={[RING_LENGTH, RING_LENGTH]} animatedProps={ringProps} />
              </G>
              <AnimatedCircle cx={PLANET.cx} cy={PLANET.cy} fill="#fff" animatedProps={planetProps} />
              <G transform={TILT}>
                <AnimatedPath d={FRONT_PATH} fill="none" stroke={OPENING_BACKGROUND} strokeWidth={RING.width + 2 * RING.gap} animatedProps={darkGapProps} />
                <AnimatedPath d={FRONT_PATH} fill="none" stroke={OPENING_PINK} strokeWidth={RING.width + 2 * RING.gap} animatedProps={pinkGapProps} />
                <AnimatedPath d={FRONT_PATH} fill="none" stroke="#fff" strokeWidth={RING.width} animatedProps={frontProps} />
              </G>
              <AnimatedCircle cx={MOON.cx} cy={MOON.cy} fill="#fff" animatedProps={moonProps} />
            </Svg>}
          </Animated.View>
        </View>
        <View style={styles.center} pointerEvents="none">
          <View style={[styles.word, { transform: [{ translateX: (logoW * small + space) / 2 }] }]} onLayout={measure}>
            {WORD.map((letter, i) => <Letter key={i} letter={letter} index={i} t={t} size={fontSize} />)}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// The logo in layers for the phone: the ring drawing behind, the planet, the ring's front with its gap,
// the moon. Only the ring's stroke is animated inside a drawing; the rest move as views.
type Style = ReturnType<typeof useAnimatedStyle>;
function LogoViews({ width, height, ring, planet, moon, front, darkGap, pinkGap }: {
  width: number; height: number; ring: ReturnType<typeof useAnimatedProps>;
  planet: Style; moon: Style; front: Style; darkGap: Style; pinkGap: Style;
}) {
  const k = width / VIEW.width;
  const disc = (cx: number, cy: number, r: number) => ({
    left: (cx - VIEW.x - r) * k, top: (cy - VIEW.y - r) * k, width: 2 * r * k, height: 2 * r * k, borderRadius: r * k,
  });
  const box = `${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`;
  const frontPath = (stroke: string, strokeWidth: number) => (
    <Svg width={width} height={height} viewBox={box} style={StyleSheet.absoluteFill}>
      <G transform={TILT}><Path d={FRONT_PATH} fill="none" stroke={stroke} strokeWidth={strokeWidth} /></G>
    </Svg>
  );
  return (
    <>
      <Svg width={width} height={height} viewBox={box} style={StyleSheet.absoluteFill}>
        <G transform={TILT}>
          <AnimatedPath d={RING_PATH} fill="none" stroke="#fff" strokeWidth={RING.width} strokeLinecap="round"
            strokeDasharray={[RING_LENGTH, RING_LENGTH]} animatedProps={ring} />
        </G>
      </Svg>
      <Animated.View style={[styles.white, disc(PLANET.cx, PLANET.cy, PLANET.r), planet]} />
      <Animated.View style={[StyleSheet.absoluteFill, front]}>
        <Animated.View style={[StyleSheet.absoluteFill, darkGap]}>{frontPath(OPENING_BACKGROUND, RING.width + 2 * RING.gap)}</Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, pinkGap]}>{frontPath(OPENING_PINK, RING.width + 2 * RING.gap)}</Animated.View>
        {frontPath('#fff', RING.width)}
      </Animated.View>
      <Animated.View style={[styles.white, disc(MOON.cx, MOON.cy, MOON_R), moon]} />
    </>
  );
}

// One letter of "atlas": rises in on its turn, and leaves in reverse order.
function Letter({ letter, index, t, size }: { letter: string; index: number; t: SharedValue<number>; size: number }) {
  const style = useAnimatedStyle(() => {
    const from = T.lettersFrom + index * T.letterStep;
    const show = seg(t.value, from, from + 220, out);
    const goFrom = T.backFrom + (WORD.length - 1 - index) * 50;
    const hide = seg(t.value, goFrom, goFrom + 160);
    return { opacity: show * (1 - hide), transform: [{ translateY: (1 - show) * size * 0.35 }] };
  });
  return <Animated.Text style={[styles.letter, { fontSize: size, lineHeight: size * 1.2 }, style]}>{letter}</Animated.Text>;
}

const styles = StyleSheet.create({
  overlay: { zIndex: 1000, backgroundColor: OPENING_BACKGROUND, overflow: 'hidden' },
  center: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  pink: { position: 'absolute', backgroundColor: OPENING_PINK },
  white: { position: 'absolute', backgroundColor: '#fff' },
  word: { flexDirection: 'row', alignItems: 'center' },
  letter: { color: '#fff', fontFamily: 'Inter_600SemiBold', letterSpacing: -0.5 },
});
