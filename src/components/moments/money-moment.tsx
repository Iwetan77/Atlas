import { memo, type ReactElement, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { currencySymbol } from '@/format/money';
import { useSettings } from '@/settings/context';
import { type MoneySound, playMoneySound } from '@/sound/money-sounds';
import { colors } from '@/theme';

export type MomentKind = MoneySound;

// The moment money moves, played once in place of a plain tick: a rocket for a send, a comet that
// closes into a tick when a bank transfer lands, arrows and a coin for a move, a coin into a jar for
// savings. Each ends on a badge. With a short sound unless it's off in Profile.
export function MoneyMoment({ kind, size = 200 }: { kind: MomentKind; size?: number }) {
  const { sounds, displayCurrency } = useSettings();
  const symbol = currencySymbol(displayCurrency);
  const t = useClock(END);
  const played = useRef(false);
  useEffect(() => {
    if (played.current) return;
    played.current = true;
    if (sounds) playMoneySound(kind);
  }, [kind, sounds]);
  const Scene = SCENES[kind];
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 8 220 220">
        <Gradients />
        <Scene t={t} symbol={symbol} />
      </Svg>
    </View>
  );
}

// Seconds since the moment began, a frame at a time, until it ends. Someone who asked for less motion
// sees the last frame.
const END = 3.2;
function useClock(until: number) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let frame = 0, stopped = false;
    const start = Date.now();
    const tick = () => {
      if (stopped) return;
      const now = Math.min(until, (Date.now() - start) / 1000);
      setT(now);
      if (now < until) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!reduce) return;
      stopped = true;
      setT(until);
    }).catch(() => {});
    return () => { stopped = true; cancelAnimationFrame(frame); };
  }, [until]);
  return t;
}

// ── Easing ──────────────────────────────────────────────────────────────────────────────────────
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const outCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const inCubic = (x: number) => x * x * x;
const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const spring = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-6 * x) * Math.cos(12 * x));
const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
// The same "random" every time, so a scene is a function of its clock.
function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

const PINK = '#FF2D87', GOLD = '#FFC83D', MINT = '#3DDC97';

const Gradients = memo(function Gradients() {
  const stops = (list: [number, string, number?][]) =>
    list.map(([offset, color, opacity = 1]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />);
  return (
    <Defs>
      <LinearGradient id="mmBody" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#B0145A'], [0.35, '#FF4F9C'], [0.55, '#FF8BC2'], [1, '#C0125E']])}</LinearGradient>
      <LinearGradient id="mmFin" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#7E0E44'], [1, '#D81B6E']])}</LinearGradient>
      <RadialGradient id="mmGlass" cx="35%" cy="30%" r="80%">{stops([[0, '#E8F3FF'], [0.35, '#7FB5FF'], [1, '#20305A']])}</RadialGradient>
      <RadialGradient id="mmFlameO" cx="50%" cy="10%" r="90%">{stops([[0, '#FFB347'], [0.6, '#FF4F7A'], [1, PINK, 0]])}</RadialGradient>
      <RadialGradient id="mmFlameI" cx="50%" cy="15%" r="80%">{stops([[0, '#FFFFFF'], [0.45, '#FFE58A'], [1, '#FFB347', 0]])}</RadialGradient>
      <RadialGradient id="mmSmoke" cx="45%" cy="40%" r="60%">{stops([[0, '#8A8898'], [1, '#5A5868', 0]])}</RadialGradient>
      <RadialGradient id="mmPink" cx="35%" cy="30%" r="75%">{stops([[0, '#FF8BC2'], [0.55, PINK], [1, '#B0145A']])}</RadialGradient>
      <RadialGradient id="mmGold" cx="35%" cy="30%" r="75%">{stops([[0, '#FFF0B3'], [0.5, GOLD], [1, '#C98A00']])}</RadialGradient>
      <RadialGradient id="mmHalo" cx="50%" cy="50%" r="50%">{stops([[0, PINK, 0.45], [1, PINK, 0]])}</RadialGradient>
      <RadialGradient id="mmHaloG" cx="50%" cy="50%" r="50%">{stops([[0, GOLD, 0.45], [1, GOLD, 0]])}</RadialGradient>
      <LinearGradient id="mmArrA" x1="0" y1="0" x2="1" y2="0">{stops([[0, GOLD, 0], [1, GOLD]])}</LinearGradient>
      <LinearGradient id="mmArrB" x1="1" y1="0" x2="0" y2="0">{stops([[0, PINK, 0], [1, '#FF8BC2']])}</LinearGradient>
      <LinearGradient id="mmJarGlass" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#FFFFFF', 0.1], [0.5, '#FFFFFF', 0.03], [1, '#FFFFFF', 0.09]])}</LinearGradient>
      <LinearGradient id="mmJarEdge" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#8E8CA0'], [0.5, '#4A4858'], [1, '#8E8CA0']])}</LinearGradient>
      <LinearGradient id="mmLid" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#C98A00'], [0.3, '#FFE08A'], [0.6, GOLD], [1, '#A06E00']])}</LinearGradient>
      <LinearGradient id="mmLiquid" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#7DF5C2'], [0.25, MINT], [1, '#14895A']])}</LinearGradient>
      <LinearGradient id="mmShine" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#fff', 0], [0.5, '#fff', 0.55], [1, '#fff', 0]])}</LinearGradient>
      <ClipPath id="mmJar"><Path d={JAR} /></ClipPath>
    </Defs>
  );
});

// ── Pieces ──────────────────────────────────────────────────────────────────────────────────────

// A gold coin with the user's currency on it.
function Coin({ r, symbol }: { r: number; symbol: string }) {
  return (
    <>
      <Circle r={r} fill="url(#mmGold)" />
      <Circle r={r - 2.2} fill="none" stroke="#B07A00" strokeWidth={1.4} opacity={0.8} />
      <SvgText y={r * 0.38} textAnchor="middle" fontSize={(r * 1.05) / Math.max(1, symbol.length * 0.6)} fontWeight="800" fill="#B07A00">{symbol}</SvgText>
      <Ellipse cx={-r * 0.35} cy={-r * 0.45} rx={r * 0.35} ry={r * 0.18} fill="#fff" opacity={0.55} transform="rotate(-30)" />
    </>
  );
}

// A four-pointed twinkle.
const twinkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;

// The ending every moment shares: a ball springs in with a halo and two ripples, its tick draws
// itself, and a glint passes over it. `t` counts from when it starts.
function Badge({ t, cx, cy, r, fill, halo, check }: { t: number; cx: number; cy: number; r: number; fill: string; halo: string; check: string }) {
  if (t <= 0) return null;
  const len = r * 2.2;
  return (
    <>
      <Circle cx={cx} cy={cy} r={r * 2.2} fill={`url(#${halo})`} opacity={seg(t, 0, 0.25) * (1 - seg(t, 0.9, 1.8) * 0.6)} />
      {[0, 0.15].map((delay, i) => {
        const q = seg(t, delay, delay + 0.8);
        return q > 0 ? <Circle key={i} cx={cx} cy={cy} r={r * (1 + q * 0.9)} fill="none" stroke={colors.textPrimary} strokeWidth={2 - i * 0.5} opacity={(1 - q) * 0.5} /> : null;
      })}
      <G transform={`translate(${cx} ${cy}) scale(${spring(seg(t, 0, 0.9))})`}>
        <Circle r={r} fill={`url(#${fill})`} />
        <Defs><ClipPath id="mmBall"><Circle r={r} /></ClipPath></Defs>
        <G clipPath="url(#mmBall)">
          <Rect x={lerp(-r * 2, r * 1.4, inOut(seg(t, 0.4, 1)))} y={-r * 1.5} width={r * 0.8} height={r * 3} fill="url(#mmShine)" transform="rotate(25)" />
        </G>
        <Path d={`M${-r * 0.42} ${r * 0.02}L${-r * 0.1} ${r * 0.34}L${r * 0.46} ${-r * 0.3}`} fill="none" stroke={check} strokeWidth={r * 0.2}
          strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[len, len]} strokeDashoffset={len * (1 - outCubic(seg(t, 0.18, 0.48)))} />
      </G>
    </>
  );
}

type SceneProps = { t: number; symbol: string };

// ── Send: the rocket shakes, lights up and leaves in a column of smoke while the stars streak, then a
// badge lands where it stood. ────────────────────────────────────────────────────────────────────
const STARS = (() => {
  const r = seeded(7);
  return Array.from({ length: 34 }, () => ({ x: r() * 220, y: r() * 300, s: 0.4 + r() * 1.2, o: 0.25 + r() * 0.5 }));
})();
const PUFFS = (() => {
  const r = seeded(11);
  return Array.from({ length: 30 }, (_, i) => ({ born: 0.15 + (i / 30) * 0.95 + r() * 0.02, dx: (r() - 0.5) * 12, vx: (r() - 0.5) * 70 }));
})();
const rocketUp = (t: number) => seg(t, 0.45, 1.15);
const starSpeed = (t: number) => (t < 1.15 ? lerp(6, 900, inCubic(rocketUp(t))) : 6 + 894 * Math.exp(-(t - 1.15) * 4));
// How far the stars have travelled by `t`.
const starTravel = (t: number) => {
  let d = 0;
  for (let x = 0; x < t; x += 1 / 120) d += starSpeed(x) / 120;
  return d;
};

function Rocket({ t }: SceneProps) {
  const ign = seg(t, 0.1, 0.45), up = rocketUp(t);
  const shake = t > 0.1 && t < 0.6 ? Math.sin(t * 90) * 1.6 * (1 - up) : 0;
  const flame = ign * (1 + Math.sin(t * 55) * 0.12 + Math.sin(t * 31) * 0.08) * (1 + up * 0.8);
  const travel = starTravel(t), speed = starSpeed(t);
  return (
    <>
      {STARS.map((s, i) => {
        const y = ((s.y + travel * (0.5 + s.s)) % 310) - 10;
        return <Line key={i} x1={s.x} y1={y} x2={s.x} y2={y + 0.1 + speed * 0.03 * s.s} stroke={colors.textPrimary} strokeWidth={s.s} strokeLinecap="round" opacity={s.o} />;
      })}
      {PUFFS.map((p, i) => {
        const age = t - p.born;
        if (age <= 0 || age > 1.3) return null;
        const y0 = p.born < 0.45 ? 164 : 150 - inCubic(rocketUp(p.born)) * 340 + 20;
        const vy = p.born < 0.45 ? 20 : 60;
        return <Circle key={i} cx={110 + p.dx + (p.vx * (1 - Math.exp(-2.45 * age))) / 2.45} cy={Math.min(y0 + vy * age, 190)}
          r={5 + age * 38} fill="url(#mmSmoke)" opacity={clamp(1 - age / 1.3) * 0.9} />;
      })}
      {up < 1 ? (
        <G transform={`translate(${110 + shake} ${150 - inCubic(up) * 340})`}>
          <G transform={`scale(${1 - up * 0.08} ${1 + up * 0.12})`}>
            {flame > 0 ? (
              <G transform={`translate(0 6) scale(${0.6 + flame * 0.5} ${flame})`}>
                <Path d="M-11 0Q0 46 11 0Z" fill="url(#mmFlameO)" />
                <Path d="M-6 0Q0 28 6 0Z" fill="url(#mmFlameI)" />
              </G>
            ) : null}
            <RocketBody />
          </G>
        </G>
      ) : null}
      <Badge t={t - 1.2} cx={110} cy={118} r={34} fill="mmPink" halo="mmHalo" check="#fff" />
    </>
  );
}
const RocketBody = memo(function RocketBody() {
  return (
    <>
      <Path d="M-16 -6L-30 14L-30 22L-12 10Z" fill="url(#mmFin)" />
      <Path d="M16 -6L30 14L30 22L12 10Z" fill="url(#mmFin)" />
      <Path d="M0 -78C18 -60 22 -30 18 0H-18C-22 -30 -18 -60 0 -78Z" fill="url(#mmBody)" />
      <Path d="M0 -78C8 -70 12 -62 14 -54H-14C-12 -62 -8 -70 0 -78Z" fill="#7E0E44" opacity={0.55} />
      <Rect x={-15} y={-4} width={30} height={6} rx={3} fill="#7E0E44" />
      <Path d="M-3 0V8M3 0V8" stroke="#4A0A28" strokeWidth={3} />
      <Circle cy={-36} r={10.5} fill="#5E0B36" />
      <Circle cy={-36} r={8} fill="url(#mmGlass)" />
      <Path d="M-5 -39a6 6 0 0 1 6 -4" stroke="#fff" strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.85} />
      <Path d="M-9 -64C-12 -44 -12 -22 -10 -6" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" fill="none" opacity={0.35} />
    </>
  );
});

// ── A bank transfer lands: a comet chases its tail round the circle, catches it, and the circle fills
// and ticks. ─────────────────────────────────────────────────────────────────────────────────────
const TWINKLES: [number, number, number][] = [[52, 70, 6], [170, 82, 5], [160, 168, 7], [58, 160, 4.5], [110, 58, 4]];
function Comet({ t }: SceneProps) {
  const cx = 110, cy = 118, r = 40, C = 2 * Math.PI * r;
  const sp = seg(t, 0, 1.05);
  const angle = inOut(sp) * 720 - 90 + sp * 90;
  const len = C * lerp(0.08, 0.98, inOut(sp));
  const hx = cx + r * Math.cos(len / r), hy = cy + r * Math.sin(len / r);
  const head = 1 - seg(t, 1, 1.1);
  return (
    <>
      <Circle cx={cx} cy={cy} r={r} fill="none" stroke={colors.bgSurfaceAlt} strokeWidth={6} />
      <G transform={`rotate(${angle} ${cx} ${cy})`}>
        <Circle cx={cx} cy={cy} r={r} fill="none" stroke={PINK} strokeWidth={6} strokeLinecap="round" strokeDasharray={[len, C]} opacity={1 - seg(t, 1.05, 1.25)} />
        {head > 0 ? <><Circle cx={hx} cy={hy} r={11} fill="url(#mmHalo)" opacity={head} /><Circle cx={hx} cy={hy} r={5} fill="#fff" opacity={head} /></> : null}
      </G>
      {TWINKLES.map(([x, y, s], i) => {
        const q = seg(t, 1.15 + i * 0.07, 1.75 + i * 0.07);
        return q > 0 && q < 1 ? <Path key={i} d={twinkle(x, y, s)} fill={GOLD} opacity={Math.sin(q * Math.PI)} transform={`rotate(${q * 90} ${x} ${y})`} /> : null;
      })}
      <Badge t={t - 1.05} cx={cx} cy={cy} r={r} fill="mmPink" halo="mmHalo" check="#fff" />
    </>
  );
}

// ── Move: two arrows chase each other round and speed up while a coin hops from Spendable to
// Trading, then they fold into a gold badge. ─────────────────────────────────────────────────────
function Pocket({ x, label, fill, sx = 1, sy = 1, opacity }: { x: number; label: string; fill: string; sx?: number; sy?: number; opacity: number }) {
  return (
    <G transform={`translate(${x} 214) scale(${sx} ${sy})`} opacity={opacity}>
      <Rect x={-36} y={-16} width={72} height={32} rx={12} fill={fill} />
      <SvgText y={5} textAnchor="middle" fontSize={11} fontWeight="600" fill={colors.textPrimary}>{label}</SvgText>
    </G>
  );
}
function Move({ t, symbol }: SceneProps) {
  const cx = 110, cy = 118, r = 38;
  const s = seg(t, 0, 1), turn = inCubic(s) * 540, shrink = 1 - seg(t, 0.85, 1) * 0.9;
  const f = seg(t, 0.15, 0.95), fx = lerp(66, 154, inOut(f)), fy = 214 - Math.sin(f * Math.PI) * 70;
  const land = Math.sin(seg(t, 0.95, 1.4) * Math.PI), leave = Math.sin(seg(t, 0.12, 0.4) * Math.PI);
  const pockets = 1 - seg(t, 1.05, 1.3);
  const arrows = 1 - seg(t, 0.9, 1.05);
  return (
    <>
      <Pocket x={66} label="Spendable" fill={colors.bgSurface} sx={1 - leave * 0.06} sy={1 - leave * 0.06} opacity={pockets} />
      <Pocket x={154} label="Trading" fill={colors.accentPinkMuted} sx={1 + land * 0.12} sy={1 - land * 0.1} opacity={pockets} />
      {arrows > 0 ? (
        <G transform={`translate(${cx} ${cy}) rotate(${turn}) scale(${shrink}) translate(${-cx} ${-cy})`} opacity={arrows}>
          <Path d={`M${cx - r} ${cy}A${r} ${r} 0 0 1 ${cx + r * 0.82} ${cy - r * 0.57}`} fill="none" stroke="url(#mmArrA)" strokeWidth={8} strokeLinecap="round" />
          <Path d="M0 -9L11 0L0 9Z" fill={GOLD} transform={`translate(${cx + r * 0.82} ${cy - r * 0.57}) rotate(125)`} />
          <Path d={`M${cx + r} ${cy}A${r} ${r} 0 0 1 ${cx - r * 0.82} ${cy + r * 0.57}`} fill="none" stroke="url(#mmArrB)" strokeWidth={8} strokeLinecap="round" />
          <Path d="M0 -9L11 0L0 9Z" fill="#FF8BC2" transform={`translate(${cx - r * 0.82} ${cy + r * 0.57}) rotate(-55)`} />
        </G>
      ) : null}
      {f > 0 && f < 1 ? <G transform={`translate(${fx} ${fy}) scale(${Math.cos(f * Math.PI * 4) || 0.01} 1)`}><Coin r={9} symbol={symbol} /></G> : null}
      <Badge t={t - 1} cx={cx} cy={cy} r={r} fill="mmGold" halo="mmHaloG" check="#2A1B00" />
    </>
  );
}

// ── Save: a coin spins down into a glass jar, splashes, the level rises, bubbles float up and a plus
// drifts off. ────────────────────────────────────────────────────────────────────────────────────
const L = 58, R = 162, T = 72, B = 206;
const JAR = `M${L + 12} ${T}H${R - 12}V${T + 10}C${R + 4} ${T + 18} ${R} ${T + 30} ${R} ${T + 44}V${B - 16}C${R} ${B - 4} ${R - 10} ${B} ${R - 22} ${B}H${L + 22}C${L + 10} ${B} ${L} ${B - 4} ${L} ${B - 16}V${T + 44}C${L} ${T + 30} ${L - 4} ${T + 18} ${L + 12} ${T + 10}Z`;
const SPLASH = 0.62;
const DROPS = (() => {
  const r = seeded(5);
  return Array.from({ length: 12 }, () => {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.2, v = 60 + r() * 80;
    return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 1.5 + r() * 2 };
  });
})();
const BUBBLES = (() => {
  const r = seeded(3);
  return Array.from({ length: 30 }, (_, i) => ({ born: SPLASH + (i / 30) * 1.55 + r() * 0.03, x: L + 18 + r() * (R - L - 36), size: 1.5 + r() * 2.5, v: 30 + r() * 40 }));
})();
const SPARKS: [number, number, number][] = [[74, 60, 5], [150, 52, 6], [168, 120, 4.5]];

function Save({ t, symbol }: SceneProps) {
  const f = seg(t, 0.05, SPLASH), fallY = lerp(10, B - 36, f * f);
  const splashed = t >= SPLASH, after = t - SPLASH;
  const level = splashed ? lerp(B - 30, B - 78, outCubic(seg(t, SPLASH, 1.6))) : B - 30;
  const amp = splashed ? 1.2 + 5.8 * Math.exp(-1.8 * after) : 1.2;
  let fill = `M${L - 6} ${B + 4}V${level}`, surface = `M${L - 6} ${level}`;
  for (let x = L - 6; x <= R + 6; x += 4) {
    const y = level + Math.sin(x * 0.09 + t * 7) * amp + Math.sin(x * 0.05 - t * 4) * amp * 0.5;
    fill += `L${x} ${y}`;
    surface += `L${x} ${y}`;
  }
  // The coin under the surface sinks slowly to the bottom.
  const sunkY = Math.min(B - 30 + (30 * (1 - Math.pow(0.97, after * 60))) / (-60 * Math.log(0.97)), B - 14);
  const lid = Math.sin(seg(t, 0.58, 0.95) * Math.PI) * 5;
  const plus = seg(t, 0.75, 1.8);
  return (
    <>
      <Ellipse cx={110} cy={B + 6} rx={58} ry={7} fill="#000" opacity={0.25} />
      <Path d={JAR} fill={colors.bgSurface} />
      <G clipPath="url(#mmJar)">
        <Path d={`${fill}V${B + 4}Z`} fill="url(#mmLiquid)" />
        <Path d={surface} fill="none" stroke="#B9FFE0" strokeWidth={2} opacity={0.8} />
        {BUBBLES.map((b, i) => {
          const age = t - b.born, y = B - 6 - b.v * age;
          return age > 0 && y >= level + 4 ? <Circle key={i} cx={b.x} cy={y} r={b.size} fill="none" stroke="#E4FFF3" strokeWidth={1} opacity={0.7} /> : null;
        })}
        {splashed ? <G transform={`translate(110 ${sunkY}) rotate(${t * 40}) scale(0.85 0.55)`} opacity={0.85}><Coin r={12} symbol={symbol} /></G> : null}
      </G>
      <JarGlass />
      <G transform={`translate(0 ${-lid})`}><JarLid /></G>
      {f < 1 ? <G transform={`translate(110 ${fallY}) scale(${Math.cos(t * 16) || 0.01} 1)`}><Coin r={12} symbol={symbol} /></G> : null}
      {splashed ? DROPS.map((d, i) => {
        const age = after, o = clamp(1 - age / 0.7);
        return o > 0 ? <Circle key={i} cx={110 + d.vx * age} cy={B - 34 + d.vy * age + 210 * age * age} r={d.size} fill="#7DF5C2" opacity={o} /> : null;
      }) : null}
      {plus > 0 && plus < 1 ? <SvgText x={150} y={96 - plus * 30} fontSize={16} fontWeight="700" fill={MINT} opacity={Math.sin(plus * Math.PI)}>+{symbol}</SvgText> : null}
      {SPARKS.map(([x, y, s], i) => {
        const q = seg(t, 0.8 + i * 0.12, 1.4 + i * 0.12);
        return q > 0 && q < 1 ? <Path key={i} d={twinkle(x, y, s)} fill={MINT} opacity={Math.sin(q * Math.PI)} /> : null;
      })}
    </>
  );
}
const JarGlass = memo(function JarGlass() {
  return (
    <>
      <Path d={JAR} fill="url(#mmJarGlass)" stroke="url(#mmJarEdge)" strokeWidth={3} />
      <Path d={`M${L + 9} ${T + 48}C${L + 7} ${T + 80} ${L + 7} ${B - 40} ${L + 10} ${B - 22}`} stroke="#fff" strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.18} />
      <Path d={`M${R - 12} ${T + 56}V${T + 74}`} stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.14} />
    </>
  );
});
const JarLid = memo(function JarLid() {
  return (
    <>
      <Rect x={L + 8} y={T - 14} width={R - L - 16} height={16} rx={5} fill="url(#mmLid)" />
      {Array.from({ length: 7 }, (_, i) => <Line key={i} x1={L + 16 + i * 13} y1={T - 12} x2={L + 16 + i * 13} y2={T} stroke="#A06E00" strokeWidth={1.2} opacity={0.6} />)}
      <Rect x={94} y={T - 12} width={32} height={4} rx={2} fill="#5A3E00" />
    </>
  );
});

const SCENES: Record<MomentKind, (props: SceneProps) => ReactElement> = { send: Rocket, paid: Comet, move: Move, save: Save };
