import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

// Short sounds for money moments: a launch and two bells for a send, ticks into a chime when a bank
// transfer lands, a whoosh and clink for a move, a plop and rising bells for savings. Off in Profile,
// and quiet when the phone is on silent.
export type MoneySound = 'send' | 'paid' | 'move' | 'save';

const FILES: Record<MoneySound, number> = {
  send: require('../../assets/sounds/send.wav'),
  paid: require('../../assets/sounds/paid.wav'),
  move: require('../../assets/sounds/move.wav'),
  save: require('../../assets/sounds/save.wav'),
};

let ready: Promise<void> | null = null;
let playing: AudioPlayer | null = null;

export function playMoneySound(kind: MoneySound) {
  ready = ready ?? setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  void ready.then(() => {
    try {
      playing?.remove();
      const player = createAudioPlayer(FILES[kind]);
      playing = player;
      const done = player.addListener('playbackStatusUpdate', (status) => {
        if (!status.didJustFinish) return;
        done.remove();
        player.remove();
        if (playing === player) playing = null;
      });
      player.play();
    } catch {
      // A sound is a nicety; never let it stop the screen.
    }
  });
}
