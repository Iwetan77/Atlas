import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

// The opening's dark and the brand pink, as the logo animation was made in.
export const OPENING_BACKGROUND = '#100A0F';
export const OPENING_PINK = '#FF3D87';
// The animation runs about 5.4 s. Whatever happens, the app is let through by LONGEST_MS.
export const LONGEST_MS = 7_000;
export const FADE_MS = 200;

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

// On the website the page keeps a strip in the app's colour over the iPhone status bar, above
// everything (+html.tsx). The opening covers the whole screen, so the strip steps aside while it
// plays: hidden, not removed, since its height is how the page knows it is under the status bar.
// Returns what puts it back.
export function coverStatusBar() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return () => {};
  const backdrop = document.getElementById('atlas-statusbar-backdrop');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const before = themeColor?.getAttribute('content');
  if (backdrop) backdrop.style.visibility = 'hidden';
  themeColor?.setAttribute('content', OPENING_BACKGROUND);
  return () => {
    if (backdrop) backdrop.style.visibility = '';
    // The app may have changed it meanwhile (its theme loading); only undo our own colour.
    if (before && themeColor?.getAttribute('content') === OPENING_BACKGROUND) themeColor.setAttribute('content', before);
  };
}

// Whether the opening is still on screen. The PIN lock waits for it: it's a modal, so shown earlier it
// sat above the animation and the animation only played after the PIN.
let playing: boolean | null = null;
const listeners = new Set<() => void>();
function openingPlaying() {
  if (playing === null) playing = opensWithAnimation();
  return playing;
}
export function finishOpening() {
  if (playing === false) return;
  playing = false;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function useOpeningPlaying() {
  return useSyncExternalStore(subscribe, openingPlaying, () => false);
}
