import { Fragment } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { PredictionSport } from '@/api/predictions';
import { darkColors } from '@/theme';

// Drawings for the slide to buy: the ball under your thumb, the ground it rolls over, and what it
// scores in. Art, so its colours are its own (a court is orange in either theme); the pink is Atlas's.
const PINK = darkColors.accentPink;
const LINE = 'rgba(255,255,255,0.82)';
const COURT = '#DE7430', COURT_PAINT = '#C55A26', COURT_SEAM = 'rgba(120,52,14,0.22)';
const PITCH = '#2B9455', PITCH_STRIPE = '#31A15E';
const FIELD = '#2E8649', FIELD_STRIPE = '#33904F', FIELD_END = '#25703C';
const GOLD = '#F2C230';
const EDGE = 'rgba(20,22,30,0.22)';

export const TRACK = 64;

// The ground, drawn the full width of the track.
export function SportScene({ sport, width, height = TRACK }: { sport: PredictionSport | null; width: number; height?: number }) {
  if (width <= 0) return null;
  const w = width, h = height, mid = h / 2;
  if (sport === 'basketball') {
    const key = 58;
    // The three-point line and the key, at both ends.
    const end = (flip: boolean) => {
      const x = (v: number) => (flip ? w - v : v);
      const s = flip ? -1 : 1;
      return <G>
        <Rect x={flip ? w - key : 0} y={mid - 14} width={key} height={28} fill={COURT_PAINT} stroke={LINE} strokeWidth={1.5} />
        <Path d={`M${x(key)},${mid - 14} C${x(key) + s * 18},${mid - 12} ${x(key) + s * 18},${mid + 12} ${x(key)},${mid + 14}`} fill="none" stroke={LINE} strokeWidth={1.5} />
        <Path d={`M${x(0)},3 L${x(40)},3 C${x(40) + s * 70},3 ${x(40) + s * 70},${h - 3} ${x(40)},${h - 3} L${x(0)},${h - 3}`} fill="none" stroke={LINE} strokeWidth={1.5} />
      </G>;
    };
    return <Svg width={w} height={h}>
      <Defs><LinearGradient id="courtShine" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.14} /><Stop offset="1" stopColor="#000000" stopOpacity={0.08} />
      </LinearGradient></Defs>
      <Rect width={w} height={h} fill={COURT} />
      {Array.from({ length: Math.ceil(w / 22) }, (_, i) => <Line key={i} x1={i * 22} y1={0} x2={i * 22} y2={h} stroke={COURT_SEAM} strokeWidth={1} />)}
      {end(false)}{end(true)}
      <Line x1={w / 2} y1={0} x2={w / 2} y2={h} stroke={LINE} strokeWidth={1.5} />
      <Circle cx={w / 2} cy={mid} r={14} fill="none" stroke={LINE} strokeWidth={1.5} />
      <Rect width={w} height={h} fill="url(#courtShine)" />
    </Svg>;
  }
  if (sport === 'football') {
    const end = (flip: boolean) => {
      const x = (v: number) => (flip ? w - v : v);
      const s = flip ? -1 : 1;
      return <G>
        <Rect x={flip ? w - 50 : 3} y={11} width={47} height={h - 22} fill="none" stroke={LINE} strokeWidth={1.5} />
        <Rect x={flip ? w - 21 : 3} y={mid - 10} width={18} height={20} fill="none" stroke={LINE} strokeWidth={1.5} />
        <Circle cx={x(36)} cy={mid} r={1.8} fill={LINE} />
        <Path d={`M${x(50)},${mid - 9} C${x(50) + s * 10},${mid - 7} ${x(50) + s * 10},${mid + 7} ${x(50)},${mid + 9}`} fill="none" stroke={LINE} strokeWidth={1.5} />
      </G>;
    };
    return <Svg width={w} height={h}>
      <Rect width={w} height={h} fill={PITCH} />
      {Array.from({ length: Math.ceil(w / 36) }, (_, i) => i % 2 ? <Rect key={i} x={i * 36} width={36} height={h} fill={PITCH_STRIPE} /> : null)}
      <Rect x={3} y={3} width={w - 6} height={h - 6} rx={2} fill="none" stroke={LINE} strokeWidth={1.5} />
      {end(false)}{end(true)}
      <Line x1={w / 2} y1={3} x2={w / 2} y2={h - 3} stroke={LINE} strokeWidth={1.5} />
      <Circle cx={w / 2} cy={mid} r={13} fill="none" stroke={LINE} strokeWidth={1.5} />
      <Circle cx={w / 2} cy={mid} r={1.8} fill={LINE} />
    </Svg>;
  }
  if (sport === 'american-football') {
    const zone = 46, field = w - zone * 2, step = field / 10;
    return <Svg width={w} height={h}>
      <Rect width={w} height={h} fill={FIELD} />
      {Array.from({ length: 10 }, (_, i) => i % 2 ? <Rect key={i} x={zone + i * step} width={step} height={h} fill={FIELD_STRIPE} /> : null)}
      <Rect width={zone} height={h} fill={FIELD_END} />
      {/* The end zone you score in is Atlas pink. */}
      <Rect x={w - zone} width={zone} height={h} fill={PINK} />
      {Array.from({ length: 7 }, (_, i) => <Line key={i} x1={w - zone + i * 9 - 12} y1={h} x2={w - zone + i * 9 + 12} y2={0} stroke="#FFFFFF" strokeOpacity={0.16} strokeWidth={3} />)}
      {Array.from({ length: 11 }, (_, i) => <Line key={i} x1={zone + i * step} y1={0} x2={zone + i * step} y2={h} stroke={LINE} strokeWidth={i === 0 || i === 10 ? 2.5 : 1.2} />)}
      {Array.from({ length: 50 }, (_, i) => i % 5 ? <Fragment key={i}>
        <Line x1={zone + i * step / 5} y1={12} x2={zone + i * step / 5} y2={16} stroke={LINE} strokeWidth={1} />
        <Line x1={zone + i * step / 5} y1={h - 16} x2={zone + i * step / 5} y2={h - 12} stroke={LINE} strokeWidth={1} />
      </Fragment> : null)}
    </Svg>;
  }
  return <Svg width={w} height={h}>
    <Defs><LinearGradient id="plainFill" x1="0" y1="0" x2="1" y2="0">
      <Stop offset="0" stopColor={darkColors.accentPinkDeep} /><Stop offset="1" stopColor={PINK} />
    </LinearGradient></Defs>
    <Rect width={w} height={h} fill="url(#plainFill)" />
  </Svg>;
}

// The thumb: the sport's ball, or a white disc with Atlas's arrow.
export function SportBall({ sport, size }: { sport: PredictionSport | null; size: number }) {
  if (sport === 'basketball') return <Svg width={size} height={size} viewBox="0 0 52 52">
    <Defs><RadialGradient id="bball" cx="36%" cy="30%" r="78%">
      <Stop offset="0" stopColor="#F9A75C" /><Stop offset="1" stopColor="#D0591A" />
    </RadialGradient></Defs>
    <Circle cx={26} cy={26} r={25} fill="url(#bball)" stroke="#5A2A0E" strokeWidth={1} />
    <G stroke="#3B1D0C" strokeWidth={1.7} fill="none" strokeLinecap="round">
      <Path d="M26,1.5 L26,50.5" /><Path d="M1.5,26 L50.5,26" />
      <Path d="M9,7.5 C19,17 19,35 9,44.5" /><Path d="M43,7.5 C33,17 33,35 43,44.5" />
    </G>
  </Svg>;
  if (sport === 'football') {
    const at = (r: number, deg: number) => [26 + r * Math.cos(deg * Math.PI / 180), 26 + r * Math.sin(deg * Math.PI / 180)] as const;
    const pentagon = (cx: number, cy: number, r: number, turn: number) =>
      Array.from({ length: 5 }, (_, k) => { const a = (turn + 72 * k) * Math.PI / 180; return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`; }).join(' ');
    return <Svg width={size} height={size} viewBox="0 0 52 52">
      <Defs><RadialGradient id="sball" cx="38%" cy="32%" r="80%">
        <Stop offset="0" stopColor="#FFFFFF" /><Stop offset="1" stopColor="#D9DADF" />
      </RadialGradient></Defs>
      <Circle cx={26} cy={26} r={25} fill="url(#sball)" stroke="#1B1B1F" strokeWidth={1} />
      <Polygon points={pentagon(26, 26, 8, -90)} fill="#1B1B1F" />
      {Array.from({ length: 5 }, (_, k) => {
        const a = -90 + 72 * k, [x1, y1] = at(8, a), [x2, y2] = at(16, a), [px, py] = at(23, a + 36);
        return <Fragment key={k}>
          <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#1B1B1F" strokeWidth={1.4} />
          <Polygon points={pentagon(px, py, 6, a + 36 + 180)} fill="#1B1B1F" />
        </Fragment>;
      })}
      <Circle cx={26} cy={26} r={25} fill="none" stroke="#1B1B1F" strokeWidth={1} />
    </Svg>;
  }
  if (sport === 'american-football') return <Svg width={size} height={size} viewBox="0 0 52 52">
    <Defs><RadialGradient id="aball" cx="40%" cy="35%" r="75%">
      <Stop offset="0" stopColor="#A9623A" /><Stop offset="1" stopColor="#6A3418" />
    </RadialGradient></Defs>
    <G rotation={-35} origin="26, 26">
      <Ellipse cx={26} cy={26} rx={24.5} ry={14.5} fill="url(#aball)" stroke="#3A1B0C" strokeWidth={1} />
      <Path d="M8.5,15.5 C11,20 11,32 8.5,36.5" fill="none" stroke="#FFFFFF" strokeWidth={2} />
      <Path d="M43.5,15.5 C41,20 41,32 43.5,36.5" fill="none" stroke="#FFFFFF" strokeWidth={2} />
      <Line x1={17} y1={21} x2={35} y2={21} stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" />
      {[19, 22.5, 26, 29.5, 33].map((x) => <Line key={x} x1={x} y1={18.5} x2={x} y2={23.5} stroke="#FFFFFF" strokeWidth={1.4} strokeLinecap="round" />)}
    </G>
  </Svg>;
  return <Svg width={size} height={size} viewBox="0 0 52 52">
    <Circle cx={26} cy={26} r={26} fill="#FFFFFF" />
    <Path d="M19,26 L32,26 M26.5,19.5 L33,26 L26.5,32.5" fill="none" stroke={PINK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

// What the ball scores in, drawn above the end of the track. `layer` splits it so the ball can pass
// behind the front of the net: "back" sits under the ball, "front" over it.
export const GOAL_SIZE: Record<PredictionSport, { width: number; height: number }> = {
  basketball: { width: 64, height: 84 },
  football: { width: 84, height: 62 },
  'american-football': { width: 66, height: 98 },
};
export function SportGoal({ sport, layer }: { sport: PredictionSport; layer: 'back' | 'front' }) {
  const { width, height } = GOAL_SIZE[sport];
  if (sport === 'basketball') return <Svg width={width} height={height}>
    {layer === 'back' ? <G>
      <Rect x={5} y={1} width={54} height={36} rx={4} fill="#FFFFFF" stroke="#D5D6DD" strokeWidth={1} />
      <Rect x={22} y={15} width={20} height={15} fill="none" stroke={PINK} strokeWidth={2.2} />
      <Rect x={29} y={37} width={6} height={5} fill="#9A9FAA" />
      <Path d="M14,44 A18,3.6 0 0 1 50,44" fill="none" stroke="#B8441A" strokeWidth={3} />
    </G> : <G>
      {/* A faint dark edge under the white, so the net still reads on a light page. */}
      {Array.from({ length: 7 }, (_, i) => <Line key={'e' + i} x1={14 + i * 6} y1={44} x2={21 + i * 3.7} y2={68} stroke={EDGE} strokeWidth={2.6} />)}
      {Array.from({ length: 7 }, (_, i) => <Line key={i} x1={14 + i * 6} y1={44} x2={21 + i * 3.7} y2={68} stroke="#FFFFFF" strokeOpacity={0.92} strokeWidth={1.2} />)}
      <Path d="M16,50 L48,50 M18,56 L46,56 M20,62 L44,62" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1} />
      <Path d="M14,44 A18,3.6 0 0 0 50,44" fill="none" stroke="#E2561C" strokeWidth={3} />
    </G>}
  </Svg>;
  if (sport === 'football') return <Svg width={width} height={height}>
    {layer === 'back' ? <G>
      <Rect x={7} y={8} width={70} height={50} fill="#1D1F26" fillOpacity={0.1} />
      <Ellipse cx={42} cy={60} rx={40} ry={2.5} fill="#000000" fillOpacity={0.18} />
    </G> : <G>
      {Array.from({ length: 12 }, (_, i) => <Line key={'v' + i} x1={12 + i * 5.6} y1={9} x2={12 + i * 5.6} y2={58} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={0.8} />)}
      {Array.from({ length: 8 }, (_, i) => <Line key={'h' + i} x1={7} y1={14 + i * 6} x2={77} y2={14 + i * 6} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={0.8} />)}
      <Path d="M6,59 L6,7 L78,7 L78,59" fill="none" stroke={EDGE} strokeWidth={6} strokeLinejoin="round" />
      <Path d="M6,59 L6,7 L78,7 L78,59" fill="none" stroke="#FFFFFF" strokeWidth={3.5} strokeLinejoin="round" />
    </G>}
  </Svg>;
  return <Svg width={width} height={height}>
    {layer === 'back' ? <G>
      <Path d={`M33,${height} L33,62 M10,62 L56,62 M10,62 L10,4 M56,62 L56,4`} fill="none" stroke={GOLD} strokeWidth={3.5} strokeLinecap="round" />
    </G> : null}
  </Svg>;
}
