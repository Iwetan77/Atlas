import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, useWindowDimensions } from 'react-native';

import { FADE_MS, LONGEST_MS, OPENING, OPENING_BACKGROUND as OPENING_BACKGROUND_COLOR, START_MS } from './opening-shared';

export { OPENING_BACKGROUND, opensWithAnimation } from './opening-shared';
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
  overlay: { backgroundColor: OPENING_BACKGROUND_COLOR, zIndex: 1000, elevation: 1000 },
});
