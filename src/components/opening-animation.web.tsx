import { Asset } from 'expo-asset';
import { useCallback, useEffect, useRef, useState } from 'react';

import { FADE_MS, LONGEST_MS, OPENING, OPENING_BACKGROUND, START_MS } from './opening-shared';

export { OPENING_BACKGROUND, opensWithAnimation } from './opening-shared';

// The website's opening animation: a plain <video> with autoplay, muted and playsinline written as
// attributes before it loads, the one combination Safari on iPhone always lets play by itself (a
// player that only sets them from script was left on its first, plain dark, frame). A tap skips it,
// and a browser that still refuses to play it (Low Power Mode) goes straight in.
export function OpeningAnimation({ onDone }: { onDone: () => void }) {
  const video = useRef<HTMLVideoElement | null>(null);
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false);
  const leave = useCallback(() => {
    if (left.current) return;
    left.current = true;
    setLeaving(true);
    setTimeout(onDone, FADE_MS);
  }, [onDone]);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    let started = false;
    const playing = () => { started = true; };
    element.addEventListener('playing', playing);
    element.addEventListener('ended', leave);
    element.addEventListener('error', leave);
    element.muted = true;
    element.play()?.catch(() => leave());
    const unstarted = setTimeout(() => { if (!started) leave(); }, START_MS);
    const longest = setTimeout(leave, LONGEST_MS);
    return () => {
      element.removeEventListener('playing', playing);
      element.removeEventListener('ended', leave);
      element.removeEventListener('error', leave);
      clearTimeout(unstarted);
      clearTimeout(longest);
    };
  }, [leave]);

  // Attributes, not React props: React keeps `muted` off the element, and Safari reads the markup.
  const attach = useCallback((element: HTMLVideoElement | null) => {
    if (element) {
      for (const name of ['muted', 'playsinline', 'webkit-playsinline', 'autoplay']) element.setAttribute(name, '');
      element.defaultMuted = true;
      element.muted = true;
    }
    video.current = element;
  }, []);

  // The clip is portrait: it fills a phone, and sits whole in the middle of a wide window.
  const fit = typeof window !== 'undefined' && window.innerHeight / Math.max(window.innerWidth, 1) >= 1.4
    ? 'cover' : 'contain';

  return (
    <div
      role="button"
      aria-label="Skip the opening animation"
      onClick={leave}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000, background: OPENING_BACKGROUND,
        opacity: leaving ? 0 : 1, transition: `opacity ${FADE_MS}ms`, pointerEvents: leaving ? 'none' : 'auto',
      }}
    >
      <video
        ref={attach}
        src={Asset.fromModule(OPENING).uri}
        muted
        autoPlay
        playsInline
        preload="auto"
        disablePictureInPicture
        style={{ width: '100%', height: '100%', objectFit: fit, pointerEvents: 'none', background: OPENING_BACKGROUND }}
      />
    </div>
  );
}
