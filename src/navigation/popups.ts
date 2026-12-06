import { colors } from '@/theme';

// Screens that are one task (send money, add money, a receipt). On a laptop they open as a window over
// the page they were opened from, which blurs behind them, instead of replacing it. On a phone they
// stay full screens.
const POPUPS = new Set([
  'send/friend', 'send/bank', 'send/link', 'send/wallet', 'send/payout', 'send/abroad', 'deposit', 'add-bank', 'move',
  'transaction/[id]', 'predictions/cash', 'perps/close/[positionId]', 'payment-pin', 'handle',
]);
const POPUP_PATH = /^\/(send\/(friend|bank|link|wallet|payout|abroad)|deposit|add-bank|move|transaction\/[^/]+|predictions\/cash|perps\/close\/[^/]+|payment-pin|handle)$/;

export const isPopupScreen = (name: string) => POPUPS.has(name);
export const isPopupPath = (path: string) => POPUP_PATH.test(path);

// Read when the stack draws, so the window follows the theme.
export function popupOptions() {
  return {
    presentation: 'modal' as const,
    webModalStyle: {
      width: 'min(520px, calc(100vw - 48px))',
      minWidth: 'min(520px, calc(100vw - 48px))',
      // As tall as what's in it, up to most of the screen; longer screens scroll inside.
      height: 'auto',
      minHeight: 'min(320px, calc(100dvh - 64px))',
      border: '1px solid ' + colors.border,
      overlayBackground: 'rgba(10, 8, 14, 0.38)',
      shadow: 'drop-shadow(0 24px 40px rgb(0 0 0 / 0.35))',
    },
    sheetAllowedDetents: 'fitToContents' as const,
    sheetCornerRadius: 28,
  };
}
