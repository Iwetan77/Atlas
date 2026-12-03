import { Platform } from 'react-native';

export const OPENING = require('../../assets/videos/atlas-opening.mp4');
// The video's own background, so its edges never show against the screen.
export const OPENING_BACKGROUND = '#100A0F';
// The clip runs 5.8 s. A video that never starts or stalls still lets the app through.
export const LONGEST_MS = 8_000;
// A browser that refuses to autoplay leaves the clip on its first frame (plain dark): go in instead.
export const START_MS = 2_000;
export const FADE_MS = 250;

// Pages someone opens from a shared link go straight to what they came for.
export const PUBLIC_PAGE = /^\/(install|claim|invite|asset|a)(\/|$)/;

function standaloneWebApp() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(display-mode: standalone)').matches
    || !!(navigator as Navigator & { standalone?: boolean }).standalone;
}

// Decided once per launch: the phone app always opens with it; the website only when it was opened
// from the Home Screen like an app (iPhone users), never in a browser tab or on a shared link.
let decided: boolean | null = null;
export function opensWithAnimation() {
  if (decided !== null) return decided;
  if (Platform.OS !== 'web') return (decided = true);
  if (typeof window === 'undefined') return false;
  const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (decided = standaloneWebApp() && !reduced && !PUBLIC_PAGE.test(window.location.pathname));
}
