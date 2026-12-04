// Phone apps: no sound yet. It needs an audio module, which comes with the next app release (an
// over-the-air update can't add one). The website plays them (money-sounds.web.ts).
export type MoneySound = 'send' | 'move' | 'save';

export function playMoneySound(_kind: MoneySound) {}
