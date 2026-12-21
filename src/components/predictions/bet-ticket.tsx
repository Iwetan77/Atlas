import { useEffect, useState } from 'react';
import { Modal, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line, Path } from 'react-native-svg';

import type { Money } from '@/api/contract';
import { MarketArt } from '@/components/predictions/market-art';
import { PillButton } from '@/components/ui/pill-button';
import { Text } from '@/components/ui/text';
import { formatMoney } from '@/format/money';
import { colors, fonts, lightColors, PaletteContext, radii, spacing, themedStyles } from '@/theme';

export type BetTicketData = {
  // The event it belongs to ("NBA: 2027 Champion"), when there is one worth naming.
  title: string | null;
  // What you backed, in big letters: a team, or the question itself.
  pick: string;
  // The side, when the pick is a question: "Yes" or "No".
  side: string | null;
  chance: string;
  iconUrl: string | null;
  question: string;
  pay: Money;
  payout: Money | null;
  at: number;
};

const PAPER = lightColors.surfaceLight;
const NOTCH = 13;

// A ticket for the bet you just placed: what you backed, what it cost and what it pays.
export function BetTicket({ ticket, visible, onShare, onClose }: {
  ticket: BetTicketData | null; visible: boolean; onShare: () => void; onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width: screen } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [cut, setCut] = useState(0);
  const rise = useSharedValue(0);
  useEffect(() => {
    if (!visible) { rise.set(0); return; }
    rise.set(reduced ? withTiming(1, { duration: 200, easing: Easing.bezier(0.23, 1, 0.32, 1) }) : withSpring(1, { duration: 500, dampingRatio: 0.78 }));
  }, [visible, reduced, rise]);
  const enter = useAnimatedStyle(() => ({
    opacity: Math.min(1, rise.get() * 2),
    transform: reduced ? [] : [
      { translateY: (1 - rise.get()) * 60 }, { rotate: `${(1 - rise.get()) * -4}deg` }, { scale: 0.94 + rise.get() * 0.06 },
    ],
  }));
  if (!ticket) return null;
  const odds = ticket.payout && Number(ticket.pay.amount) > 0 ? Number(ticket.payout.amount) / Number(ticket.pay.amount) : null;
  const when = new Date(ticket.at);
  const stamp = when.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', '
    + when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const long = ticket.pick.length > 40;
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <View style={styles.backdrop}>
      <Pressable style={styles.dismiss} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg, width: Math.min(screen, 440) }]}>
        <Animated.View style={[styles.ticketWrap, enter]}>
          <PaletteContext.Provider value={lightColors}>
            <View style={styles.ticket} onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
              accessible accessibilityLabel={`Ticket: ${ticket.pick}${ticket.side ? ', ' + ticket.side : ''}, cost ${formatMoney(ticket.pay)}${ticket.payout ? ', to win ' + formatMoney(ticket.payout) : ''}`}>
              {/* The paper, with a bite out of each side where it tears. */}
              {size.width > 0 && cut > 0 ? <Svg width={size.width} height={size.height} style={styles.paper}>
                <Path fill={PAPER} d={paper(size.width, size.height, cut)} />
                <Line x1={NOTCH + 8} y1={cut} x2={size.width - NOTCH - 8} y2={cut} stroke="#D3D5DD" strokeWidth={1.5} strokeDasharray="5 6" />
              </Svg> : null}
              <View style={styles.top}>
                <View style={styles.head}>
                  <MarketArt uri={ticket.iconUrl} question={ticket.question} size={40} />
                  <Text variant="caption" color="textSecondary" numberOfLines={2} style={styles.flex}>{ticket.title ?? 'Prediction'}</Text>
                </View>
                <Text numberOfLines={3} style={[styles.pick, long && styles.pickLong]}>{ticket.pick}</Text>
                <View style={styles.sideRow}>
                  {ticket.side ? <View style={styles.side}><Text variant="label" style={styles.sideText}>{ticket.side}</Text></View> : null}
                  <Text variant="label" color="textSecondary">{ticket.chance} chance</Text>
                </View>
              </View>
              <View style={styles.tear} onLayout={(e) => setCut(e.nativeEvent.layout.y + e.nativeEvent.layout.height / 2)} />
              <View style={styles.bottom}>
                <View style={styles.cell}><Text variant="caption" color="textSecondary">Cost</Text><Text style={styles.figure}>{formatMoney(ticket.pay)}</Text></View>
                {odds ? <View style={styles.cell}><Text variant="caption" color="textSecondary">Odds</Text><Text style={styles.figure}>{odds.toFixed(2)}x</Text></View> : null}
                {ticket.payout ? <View style={[styles.cell, styles.end]}><Text variant="caption" color="textSecondary">To win</Text>
                  <Text style={[styles.figure, styles.win]} numberOfLines={1} adjustsFontSizeToFit>{formatMoney(ticket.payout)}</Text></View> : null}
              </View>
              <View style={styles.stub}>
                <Text style={styles.brand}>atlas.</Text>
                <Text variant="caption" color="textSecondary">{stamp}</Text>
              </View>
            </View>
          </PaletteContext.Provider>
        </Animated.View>
        <View style={styles.actions}>
          <PillButton label="Share" icon="share-social-outline" tone="secondary" onPress={onShare} style={styles.flex} />
          <PillButton label="Done" onPress={onClose} style={styles.flex} />
        </View>
      </View>
    </View>
  </Modal>;
}

// A rounded ticket with a half-circle bitten out of each side at `cut`.
function paper(w: number, h: number, cut: number) {
  const r = 22;
  return `M${r},0 H${w - r} A${r},${r} 0 0 1 ${w},${r} V${cut - NOTCH} A${NOTCH},${NOTCH} 0 0 0 ${w},${cut + NOTCH}`
    + ` V${h - r} A${r},${r} 0 0 1 ${w - r},${h} H${r} A${r},${r} 0 0 1 0,${h - r} V${cut + NOTCH}`
    + ` A${NOTCH},${NOTCH} 0 0 0 0,${cut - NOTCH} V${r} A${r},${r} 0 0 1 ${r},0 Z`;
}

const styles = themedStyles(() => ({
  backdrop: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end', alignItems: 'center' },
  dismiss: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sheet: { paddingHorizontal: spacing.lg, gap: spacing.lg },
  ticketWrap: { width: '100%' },
  ticket: { width: '100%' },
  paper: { position: 'absolute', top: 0, left: 0 },
  flex: { flex: 1 },
  top: { padding: spacing.xl, paddingBottom: spacing.lg, gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pick: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -1, color: lightColors.textPrimary },
  pickLong: { fontSize: 22, lineHeight: 27, letterSpacing: -0.5 },
  sideRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  side: { backgroundColor: lightColors.accentPink, borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: 3 },
  sideText: { color: '#FFFFFF' },
  tear: { height: spacing.xl },
  bottom: { flexDirection: 'row', gap: spacing.lg, paddingHorizontal: spacing.xl, paddingTop: spacing.md },
  cell: { gap: 2 },
  end: { flex: 1, alignItems: 'flex-end' },
  figure: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: lightColors.textPrimary },
  win: { fontSize: 26, lineHeight: 30, color: lightColors.accentPinkTint },
  stub: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.xl },
  brand: { fontFamily: fonts.display, fontSize: 18, lineHeight: 22, letterSpacing: -0.3, color: lightColors.accentPink },
  actions: { flexDirection: 'row', gap: spacing.md },
}));
