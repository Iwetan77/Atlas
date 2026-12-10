import { useEffect, useRef } from 'react';

// The landing page's globe: the world's land drawn in dots, and money arcing between cities on
// every continent. Hand-traced outlines (longitude, latitude), coarse on
// purpose: at this dot size they read as the real coastline.
type Ring = [number, number][];
const LAND: Ring[] = [
  // Africa
  [[-17.5, 14.7], [-16.5, 19.5], [-17, 21], [-13, 27.5], [-9.8, 29.5], [-9.5, 32.5], [-6, 35.8], [-1, 35.2], [3, 36.8], [10, 37.2], [11, 35.5], [10.5, 33.5], [15, 32.5], [20, 31], [20.3, 32.2], [25, 31.7], [29, 31], [32.3, 31.3], [34, 27.5], [35.5, 24], [37.3, 21], [38.8, 17.5], [39.5, 15.5], [42, 13], [43.3, 12.3], [44.5, 10.5], [51.2, 11.8], [51, 10.5], [49, 6], [46, 2], [42, -1], [40.3, -3], [39.2, -6], [40.5, -10.5], [40.6, -15], [35.5, -20], [35.4, -24], [32.8, -26], [32.4, -28.8], [30, -31.3], [27.5, -33.5], [22.5, -34], [20, -34.8], [18.4, -34.2], [18, -32], [17, -28.5], [15.2, -27], [14.5, -22.5], [11.8, -17.2], [12.2, -13.5], [13.3, -9], [12.2, -6], [9.5, -2.5], [9.3, 0.5], [9.8, 3.8], [8.5, 4.6], [6, 4.3], [4.5, 6.3], [1.5, 6.2], [-2, 4.8], [-4.5, 5.2], [-7.5, 4.4], [-11, 6.8], [-13.2, 8.5], [-15, 11], [-16.7, 12.3]],
  // Madagascar
  [[49.3, -12], [50.5, -15.5], [49.5, -17.5], [47.2, -25], [45, -25.5], [43.3, -22], [44.2, -17], [46.5, -15.5]],
  // Eurasia
  [[-9.5, 37], [-9.3, 43], [-8, 43.7], [-1.5, 43.4], [-1.2, 46.2], [-4.5, 48], [-1.5, 48.7], [1.5, 50.5], [4, 51.5], [5, 53.3], [8.5, 53.6], [8.3, 55.5], [8.2, 57], [10.5, 57.6], [10.6, 56.2], [12.6, 55.7], [10, 54.2], [14, 54], [18.5, 54.8], [21, 56.5], [23.5, 59.3], [28, 59.7], [30.3, 59.9], [26.5, 60.4], [22.9, 59.9], [21.4, 60.7], [21.5, 63.2], [25, 65], [24.5, 65.8], [28, 70.5], [31, 69.8], [41, 67.5], [44, 68.5], [54, 68.5], [60, 69.8], [68, 68.5], [72.5, 72.5], [80, 73.5], [87, 74.5], [100, 76], [105, 77.5], [113, 73.5], [127, 73], [140, 72.5], [150, 71.5], [160, 70], [170, 70], [180, 68.5], [180, 65], [177, 62.5], [170, 60], [163, 59], [160, 54], [156.5, 51], [156, 57], [153, 59.2], [143, 59.3], [137, 54], [140.5, 52], [141, 48.5], [138, 46], [135, 43.3], [131, 42.5], [129.5, 40.5], [128, 38.5], [129.3, 35.2], [126.5, 34.5], [126.4, 37.5], [124.5, 39.8], [121.5, 39], [122, 40.5], [117.8, 39.1], [119, 37.2], [122.5, 37], [120.5, 36], [119, 34.5], [121.8, 31.5], [121.5, 28.5], [119.5, 25.5], [116.5, 22.9], [113.5, 22.2], [110.5, 20.8], [109.5, 21.5], [106.5, 20], [105.8, 18.5], [109.3, 13], [109, 11.3], [105, 8.7], [104.8, 10.5], [103, 10.5], [100.5, 13.5], [99.2, 10], [100.3, 6.5], [101.3, 2.8], [103.5, 1.3], [104.2, 1.4], [103.4, 4.5], [102.2, 6.2], [100.6, 7.1], [99.5, 9.5], [98.3, 8], [97.5, 16.5], [94.5, 16], [94.2, 18.8], [92.3, 20.7], [91.8, 22.4], [90.5, 22], [89, 21.8], [86.9, 20.8], [85.2, 19.5], [82.3, 17], [80.3, 15.5], [80.2, 13], [79.8, 10.3], [77.5, 8.1], [76.3, 9.8], [74.8, 12.8], [73.3, 16.5], [72.8, 19.2], [72.6, 21.5], [70.3, 22.8], [68.5, 23.5], [66.6, 25.4], [61.6, 25.2], [57.3, 25.8], [56.3, 27.2], [54.5, 26.6], [51.5, 27.9], [50, 30], [48.5, 29.9], [48.8, 27.6], [50.2, 26.3], [51.6, 25.3], [51.5, 24.2], [54.2, 24.1], [56.3, 26.3], [56.5, 24.5], [58.8, 23.5], [59.8, 22.4], [57.8, 19], [55, 17], [52.2, 15.6], [48.6, 14], [45, 12.8], [43.4, 12.7], [42.8, 15.3], [40.8, 19.5], [39, 21.8], [38.5, 23.7], [35.2, 28], [34.6, 28], [34.3, 31.2], [35.5, 33.9], [35.9, 35.5], [36.1, 36.7], [32.5, 36.1], [29, 36.6], [27.3, 37.5], [26.3, 39.4], [26.1, 40.6], [29, 41.1], [26, 40.9], [23.8, 40.4], [24, 38], [22.5, 36.5], [21.2, 37.9], [19.4, 40.4], [19.4, 41.8], [16.2, 43.5], [13.6, 45.5], [12.3, 45.3], [12.5, 44.1], [16, 41.4], [18.5, 40.1], [16.6, 38.4], [15.7, 38], [15.6, 40.1], [12.4, 41.8], [10.5, 42.9], [8.8, 44.4], [7.5, 43.8], [4.8, 43.4], [3.1, 43], [3.2, 41.9], [0.8, 41], [-0.3, 39.5], [0.2, 38.7], [-0.7, 37.6], [-2.1, 36.7], [-4.4, 36.7], [-5.6, 36], [-6.3, 36.8], [-7.4, 37.2], [-8.9, 37]],
  // Scandinavia
  [[5, 58], [5.3, 60.5], [5, 62], [8, 63.5], [12.5, 66], [15, 68.5], [18, 69.8], [23, 70.6], [28, 71], [29.5, 69.5], [28.5, 66], [25.3, 65.5], [22, 65.6], [21, 63.8], [18.5, 62.5], [17.3, 61], [19, 59.8], [16.5, 57], [14.5, 56], [12.8, 55.5], [11, 58.5], [8, 58]],
  // Britain, Ireland, Iceland
  [[-5.7, 50], [1.4, 51.2], [1.7, 52.7], [0.2, 53.5], [-1.6, 55.6], [-2.1, 57.7], [-3.7, 58.6], [-5, 58.6], [-6.2, 56.8], [-5, 55.2], [-3, 54.9], [-3.3, 54], [-3, 53.3], [-4.6, 53.2], [-4.2, 52.4], [-5.2, 51.7], [-3.2, 51.4]],
  [[-6, 52], [-6.2, 54], [-7.5, 55.2], [-10, 54.2], [-10.3, 51.8], [-8, 51.6]],
  [[-22.5, 64], [-24, 65.5], [-22, 66.5], [-15, 66.5], [-13.5, 65], [-18, 63.4]],
  // North America
  [[-168, 65.5], [-166, 68.8], [-156.5, 71.3], [-148, 70.3], [-141, 69.6], [-133, 69.4], [-125, 69.5], [-115, 68.6], [-108, 68.5], [-98, 68], [-94, 68], [-89, 68.8], [-94.5, 61], [-93, 58.8], [-88, 56.5], [-82.3, 55], [-79.5, 52], [-78.8, 55.5], [-77.5, 58.5], [-78, 62.3], [-73, 62], [-70, 61], [-64.5, 60.3], [-61.5, 56.5], [-57.5, 54], [-56, 52], [-59.5, 48], [-64.5, 49], [-66, 45.2], [-61, 45.5], [-65.6, 43.5], [-66.5, 44.8], [-70, 43.7], [-70.5, 41.8], [-74, 40.6], [-75.5, 38.8], [-76, 36.9], [-75.5, 35.2], [-77.9, 33.9], [-81, 31.8], [-80.2, 27], [-80.4, 25.2], [-81.8, 26.1], [-82.8, 28], [-84.2, 30.1], [-86.5, 30.4], [-89.5, 30.2], [-90.5, 29.1], [-94, 29.6], [-97.2, 27.7], [-97.5, 25], [-97.8, 22.2], [-96.5, 19.3], [-94.5, 18.2], [-91.5, 18.5], [-90.5, 21], [-87.2, 21.5], [-88.3, 18.5], [-88.2, 16], [-84, 15.8], [-83.3, 13], [-83.8, 11], [-81.5, 8.8], [-79.5, 9.5], [-77.4, 8.6], [-77.9, 7.4], [-80.5, 7.2], [-82.5, 8.3], [-85.7, 10], [-87.5, 13], [-91.5, 14], [-94, 16], [-96.5, 15.7], [-101, 17.5], [-105.5, 20.5], [-105.2, 22.5], [-109.4, 23.2], [-112, 27], [-114.5, 30], [-117.1, 32.5], [-120.6, 34.5], [-122.5, 37.5], [-124.2, 40.4], [-124.1, 46.2], [-124.7, 48.4], [-123, 49], [-125, 50], [-128, 51], [-130.3, 54.6], [-133, 57], [-136.5, 58.3], [-140, 59.8], [-146, 60.8], [-151.5, 59.2], [-154, 57.2], [-158, 56.6], [-163, 54.8], [-157.5, 58.7], [-162, 59.8], [-165, 61.5], [-164.8, 63.2], [-161, 64.4]],
  [[-80, 73], [-70, 70], [-62, 66.5], [-66, 62.5], [-78, 64.3], [-85, 69.5], [-90, 72.5]],
  [[-120, 71], [-105, 73.5], [-95, 76], [-80, 80], [-65, 82.8], [-90, 82], [-110, 78], [-122, 75]],
  [[-73, 78], [-66, 81], [-45, 82.5], [-25, 82.5], [-18, 80], [-19, 75], [-22, 71], [-25, 69.5], [-32, 68.3], [-40, 65.2], [-43.2, 60], [-48.5, 61], [-52, 64.5], [-54, 67.5], [-55, 71], [-58, 75.5], [-66, 76.5]],
  [[-84.9, 21.9], [-80.5, 23.1], [-77, 21.9], [-74.1, 20.2], [-77.7, 19.9], [-80.5, 21.5]],
  [[-74.4, 18.4], [-72.8, 19.9], [-69, 19.6], [-68.4, 18.6], [-71.5, 17.6]],
  // South America
  [[-77.4, 8.6], [-75.5, 10.6], [-72, 11.8], [-71.5, 10.6], [-68.5, 10.6], [-64, 10.6], [-61.5, 10.4], [-60, 8.5], [-57, 6], [-52.5, 5], [-50, 1.8], [-48.5, -1], [-44.5, -2.5], [-41, -3], [-37.2, -4.8], [-35.2, -5.5], [-34.8, -7.5], [-35.3, -9.4], [-37.2, -11.5], [-39, -13.5], [-39.2, -17.5], [-40.8, -21.5], [-42, -23], [-44.5, -23.3], [-48.5, -26], [-48.6, -28.5], [-50.5, -31], [-53.4, -33.8], [-55, -34.9], [-57.5, -35.3], [-56.8, -36.4], [-57.6, -38.2], [-62.3, -38.8], [-62.3, -40.6], [-65, -41], [-64.4, -42.7], [-65.5, -45], [-67.5, -46.5], [-65.8, -47.8], [-68.3, -50.2], [-68.4, -52.3], [-68.6, -54.9], [-72, -54], [-74.5, -52.5], [-75.5, -48.5], [-74, -44], [-73.6, -41.5], [-73.5, -37], [-71.6, -33], [-71.4, -30], [-70.3, -26], [-70.2, -23], [-70.4, -18.4], [-75.2, -15.3], [-76.3, -13.5], [-78, -11], [-79.7, -7.2], [-81.2, -5.8], [-80.3, -3.4], [-80.9, -1.9], [-80, 0.5], [-78.9, 1.6], [-77.4, 3.8], [-77.3, 6.6]],
  // Australia, New Zealand
  [[113.5, -22], [114, -26.3], [115, -34.2], [118, -35], [123.5, -33.9], [126, -32.3], [131, -31.5], [135.5, -34.8], [137.7, -33], [138, -35.6], [140.5, -38], [144, -38.3], [146.3, -39], [150, -37.4], [151.3, -33.8], [153.5, -28.5], [153.1, -25.5], [150.8, -22.5], [149, -20.3], [146.3, -18.9], [145.3, -15], [143.5, -14], [142.5, -10.7], [141.6, -12.8], [141.5, -16.5], [139.3, -17.5], [136.5, -15.5], [136.9, -12.3], [132.5, -11.5], [130.1, -13], [129.4, -15], [126.5, -14], [124.5, -16.4], [122.2, -17.9], [121, -19.7], [116.7, -20.6]],
  [[172.7, -34.5], [178.5, -37.7], [177, -39.5], [175, -41.5], [171, -44.5], [167.5, -46.2], [166.5, -45.5], [170.5, -42.5], [172.5, -40.5], [174.5, -38.5]],
  // Japan, Southeast Asia's islands, Sri Lanka
  [[130, 31.3], [131.5, 31.5], [133, 33.8], [135.3, 33.7], [137, 34.6], [139.8, 35], [141, 38], [142, 39.8], [141.5, 41.4], [141.8, 42.5], [145.5, 43.3], [144.5, 44.5], [141.8, 45.4], [140, 43], [140.3, 41.5], [139.8, 40], [138, 37], [136.7, 37.3], [133, 35.5], [130.9, 34], [129.6, 33.3]],
  [[95.3, 5.6], [98, 4], [104, -1.5], [106, -5.9], [104.5, -5.9], [101, -2.5], [98.6, 1.8]],
  [[109, 1.8], [111, 1.6], [115.5, 4.8], [117.6, 6.9], [119.2, 5], [118, 1], [116.5, -3.5], [114.5, -4], [111, -3], [109.2, -0.5]],
  [[105.2, -6.8], [108, -6.3], [112.5, -6.9], [114.6, -7.8], [111, -8.3], [106.5, -7.4]],
  [[131, -1.4], [135, -3.3], [138, -1.6], [141, -2.6], [145.8, -5.3], [147.5, -6.2], [150.5, -10.5], [147, -10.1], [143.5, -9], [141, -9.2], [138, -8.3], [137.5, -5], [133, -4]],
  [[120.5, 18.5], [122.3, 18.4], [122, 15], [124, 12.5], [126, 9.5], [125.5, 6], [122, 7], [123, 10], [121.8, 13.8], [120, 14.5]],
  [[79.8, 6.2], [81.8, 7.5], [80.2, 9.8]],
];
// Seas inside the traced land.
const WATER: Ring[] = [
  [[28, 41.3], [31, 41.1], [36, 41.7], [41.5, 41.5], [41.7, 42.5], [40, 43.5], [37.5, 44.8], [35, 45], [33, 44.5], [33.5, 46], [31, 46.6], [30, 45.5], [28.7, 44]],
  [[47, 44.8], [49, 46.5], [52.5, 46.5], [53, 42], [52.8, 40], [54, 37.5], [51, 36.8], [49, 37.5], [49.5, 40.4], [48, 42]],
];
// Cities money moves between, as [from, to]: every continent, no one centre.
const CITY: Record<string, [number, number]> = {
  lagos: [3.4, 6.5], london: [-0.1, 51.5], newYork: [-74, 40.7], saoPaulo: [-46.6, -23.5], lisbon: [-9.1, 38.7],
  dubai: [55.3, 25.2], mumbai: [72.9, 19.1], singapore: [103.8, 1.35], sydney: [151.2, -33.9], nairobi: [36.8, -1.3],
  tokyo: [139.7, 35.7], sanFrancisco: [-122.4, 37.8], mexico: [-99.1, 19.4], madrid: [-3.7, 40.4], johannesburg: [28, -26.2],
  toronto: [-79.4, 43.7], paris: [2.35, 48.85], accra: [-0.2, 5.6], cairo: [31.2, 30], berlin: [13.4, 52.5],
};
const ROUTES: [string, string][] = [
  ['lagos', 'london'], ['newYork', 'london'], ['saoPaulo', 'lisbon'], ['dubai', 'mumbai'], ['singapore', 'sydney'],
  ['nairobi', 'dubai'], ['sanFrancisco', 'tokyo'], ['mexico', 'madrid'], ['johannesburg', 'london'], ['toronto', 'paris'],
  ['accra', 'newYork'], ['cairo', 'berlin'], ['mumbai', 'singapore'], ['lagos', 'johannesburg'], ['newYork', 'saoPaulo'],
];

function inside(ring: Ring, lon: number, lat: number) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

type Dot = { x: number; y: number; z: number };
let DOTS: Dot[] | null = null;
// Every land dot as a point on the unit sphere, worked out once.
function dots(): Dot[] {
  if (DOTS) return DOTS;
  const out: Dot[] = [];
  const step = 1.35;
  for (let lat = -58; lat <= 84; lat += step) {
    const r = Math.cos((lat * Math.PI) / 180);
    const n = Math.max(1, Math.round((360 * r) / step));
    for (let i = 0; i < n; i++) {
      const lon = -180 + (i + (Math.round(lat / step) % 2 ? 0.5 : 0)) * (360 / n);
      if (!LAND.some((ring) => inside(ring, lon, lat)) || WATER.some((ring) => inside(ring, lon, lat))) continue;
      out.push(unit(lon, lat));
    }
  }
  DOTS = out;
  return out;
}
function unit(lon: number, lat: number) {
  const a = (lon * Math.PI) / 180;
  const b = (lat * Math.PI) / 180;
  return { x: Math.cos(b) * Math.sin(a), y: Math.sin(b), z: Math.cos(b) * Math.cos(a) };
}

export function Globe({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const css = getComputedStyle(canvas);
    const color = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
    const land = color('--globe-land', '#B9C6F7');
    const pink = color('--globe-pink', '#FF2E7E');
    const blue = color('--globe-blue', '#338CED');
    const rim = color('--globe-rim', '#3A3D4C');
    const sea = color('--globe-sea', '#2E3139');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const points = dots();
    const arcs = ROUTES.map(([from, to], i) => ({ from: unit(...CITY[from]), to: unit(...CITY[to]), phase: (i * 0.37) % 1, speed: 0.09 + (i % 4) * 0.015 }));
    let size = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = canvas.clientWidth;
      canvas.width = canvas.height = Math.round(size * dpr);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    let visible = true;
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    seen.observe(canvas);

    // Starts over the Atlantic (Africa, Europe and the Americas in view), tipped to show more north.
    const tilt = (16 * Math.PI) / 180;
    let spin = (12 * Math.PI) / 180;
    const project = (p: { x: number; y: number; z: number }, lift = 1) => {
      const x = p.x * Math.cos(spin) + p.z * Math.sin(spin);
      const z0 = -p.x * Math.sin(spin) + p.z * Math.cos(spin);
      const y = p.y * Math.cos(tilt) - z0 * Math.sin(tilt);
      const z = p.y * Math.sin(tilt) + z0 * Math.cos(tilt);
      return { x: x * lift, y: y * lift, z: z * lift };
    };
    // A point along the great circle from a to b, t in 0..1.
    const along = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, t: number) => {
      const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
      const w = Math.acos(dot);
      const s = Math.sin(w) || 1;
      const k1 = Math.sin((1 - t) * w) / s;
      const k2 = Math.sin(t * w) / s;
      return { p: { x: a.x * k1 + b.x * k2, y: a.y * k1 + b.y * k2, z: a.z * k1 + b.z * k2 }, w };
    };

    let last = performance.now();
    let clock = 0;
    let frame = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      if (!visible || document.hidden || !size) return;
      if (!still) {
        spin -= dt * 0.12;
        clock += dt;
      }
      const s = size * dpr;
      const R = s * 0.44;
      const cx = s / 2;
      const cy = s / 2;
      ctx.clearRect(0, 0, s, s);
      // The sphere: a soft body with a lit edge.
      const body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.45, R * 0.1, cx, cy, R);
      body.addColorStop(0, rim);
      body.addColorStop(1, sea);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = land;
      ctx.globalAlpha = 0.14;
      ctx.lineWidth = 1 * dpr;
      ctx.stroke();

      const dotSize = Math.max(1.4, R / 130);
      ctx.fillStyle = land;
      for (const d of points) {
        const p = project(d);
        if (p.z <= 0) continue;
        ctx.globalAlpha = (0.18 + 0.82 * p.z) * 0.85;
        ctx.fillRect(cx + p.x * R - dotSize / 2, cy - p.y * R - dotSize / 2, dotSize, dotSize);
      }

      // Each route: a faint path that draws itself, a bright head that travels it, and a dot at
      // either end. Only the part on the near side is drawn, so nothing hangs past the rim.
      for (const a of arcs) {
        const { w } = along(a.from, a.to, 0);
        const height = 0.04 + w * 0.06;
        const t = still ? 1 : (clock * a.speed + a.phase) % 1.5;
        const end = Math.min(1, t);
        const fade = t > 1 ? Math.max(0, 1 - (t - 1) / 0.5) : 1;
        ctx.lineWidth = 1.3 * dpr;
        ctx.strokeStyle = blue;
        ctx.globalAlpha = 0.7 * fade;
        ctx.beginPath();
        let open = false;
        let head: { x: number; y: number; z: number } | null = null;
        const steps = 56;
        for (let i = 0; i <= Math.floor(steps * end); i++) {
          const u = i / steps;
          const at = along(a.from, a.to, u).p;
          if (project(at).z < 0.02) { open = false; head = null; continue; }
          const p = project(at, 1 + Math.sin(Math.PI * u) * height);
          const X = cx + p.x * R;
          const Y = cy - p.y * R;
          if (open) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
          open = true;
          head = p;
        }
        ctx.stroke();
        if (head && t < 1) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = pink;
          ctx.beginPath();
          ctx.arc(cx + head.x * R, cy - head.y * R, 2.6 * dpr, 0, Math.PI * 2);
          ctx.fill();
        }
        for (const [end, k] of [[a.from, 1], [a.to, t >= 1 ? 1 : 0.45]] as const) {
          const p = project(end);
          if (p.z <= 0.02) continue;
          ctx.globalAlpha = k * fade * (0.4 + 0.6 * p.z);
          ctx.fillStyle = end === a.to && t >= 1 ? pink : blue;
          ctx.beginPath();
          ctx.arc(cx + p.x * R, cy - p.y * R, 2.4 * dpr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      seen.disconnect();
    };
  }, []);
  return <canvas ref={ref} className={className} role="img" aria-label="A globe with money moving between cities around the world" />;
}
