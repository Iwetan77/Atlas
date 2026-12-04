// Short sounds for money moments, made on the spot with Web Audio (no files to load). Off in Profile.
export type MoneySound = 'send' | 'move' | 'save';

let audio: AudioContext | null = null;
function context(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  audio = audio ?? new Ctor();
  if (audio.state === 'suspended') void audio.resume();
  return audio;
}

function note(ctx: AudioContext, freq: number, at: number, length: number, type: OscillatorType = 'triangle', volume = 0.16) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

export function playMoneySound(kind: MoneySound) {
  try {
    const ctx = context();
    if (!ctx) return;
    if (kind === 'send') {
      // A rising whoosh as it leaves, then two bright notes as it lands.
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.setValueAtTime(300, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.7);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.75);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.8);
      note(ctx, 1318, 0.8, 0.5, 'triangle', 0.18);
      note(ctx, 1760, 0.92, 0.6, 'triangle', 0.14);
    } else if (kind === 'move') {
      note(ctx, 660, 0.05, 0.12, 'square', 0.04);
      note(ctx, 880, 0.5, 0.15, 'square', 0.04);
      note(ctx, 990, 0.85, 0.25, 'triangle', 0.14);
    } else {
      note(ctx, 523, 0.05, 0.2);
      note(ctx, 659, 0.3, 0.2);
      note(ctx, 784, 0.55, 0.2);
      note(ctx, 1047, 1.1, 0.6, 'sine', 0.18);
    }
  } catch {
    // A sound is never worth an error.
  }
}
