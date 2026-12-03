import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, useWindowDimensions } from 'react-native';

const OPENING = require('../../assets/videos/atlas-opening.mp4');
// The video's own background, so its edges never show against the screen.
export const OPENING_BACKGROUND = '#100A0F';
// The clip runs 5.8 s. A video that never starts or stalls still lets the app through.
const LONGEST_MS = 8_000;
// A browser that refuses to autoplay leaves the clip on its first frame (plain dark): go in instead.
const START_MS = 2_000;
const FADE_MS = 250;

// Pages someone opens from a shared link go straight to what they came for.
const PUBLIC_PAGE = /^\/(install|claim|invite|asset|a)(\/|$)/;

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

// The Atlas logo animation, played over the app while it starts underneath. A tap skips it.
export function OpeningAnimation({ onDone }: { onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const [opacity] = useState(() => new Animated.Value(1));
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false);
  const player = useVideoPlayer(OPENING, (p) => {
    p.loop = false;
    p.muted = true;
  });

  const leave = useCallback(() => {
    if (left.current) return;
    left.current = true;
    setLeaving(true);
    Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: Platform.OS !== 'web' })
      .start(() => onDone());
  }, [opacity, onDone]);

  useEffect(() => {
    const ended = player.addListener('playToEnd', () => leave());
    const status = player.addListener('statusChange', ({ status }) => {
      if (status === 'error') leave();
    });
    let started = false;
    const playing = player.addListener('playingChange', ({ isPlaying }) => {
      if (isPlaying) started = true;
    });
    // Play once the video is on screen: on the web the player only starts videos already mounted,
    // and the view mounts its video before this effect runs.
    player.play();
    const unstarted = setTimeout(() => { if (!started) leave(); }, START_MS);
    const longest = setTimeout(() => leave(), LONGEST_MS);
    // Someone who asked their phone for less motion goes straight in.
    if (Platform.OS !== 'web') {
      AccessibilityInfo.isReduceMotionEnabled().then((reduced) => { if (reduced) leave(); }).catch(() => {});
    }
    return () => {
      ended.remove();
      status.remove();
      playing.remove();
      clearTimeout(unstarted);
      clearTimeout(longest);
    };
  }, [player, leave]);

  // The clip is portrait. On a phone it fills the screen; on a wide window it sits whole in the middle.
  const fit = height / Math.max(width, 1) >= 1.4 ? 'cover' : 'contain';

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.overlay, { opacity }]} pointerEvents={leaving ? 'none' : 'auto'}>
      <StatusBar style="light" />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={leave}
        accessibilityRole="button"
        accessibilityLabel="Skip the opening animation"
      >
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit={fit}
          nativeControls={false}
          // iPhone autoplays a muted video only when it plays inside the page.
          playsInline
          allowsPictureInPicture={false}
          pointerEvents="none"
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { backgroundColor: OPENING_BACKGROUND, zIndex: 1000, elevation: 1000 },
});
