import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Image, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { unlockWithPin } from '@/api/pin';
import { errorMessage, useAtlasAuth } from '@/auth/context';
import { startedWithSession } from '@/auth/device-session';
import { useOpeningPlaying } from '@/components/opening-shared';
import { Icon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { Text } from '@/components/ui/text';
import {
  biometricsAsked, biometricsOn, biometry, enableBiometrics, markBiometricsAsked, unlockWithBiometrics, type Biometry,
} from '@/security/biometrics';
import { PinPad } from '@/security/pin-pad';
import { colors, spacing, themedStyles } from '@/theme';

// Away this long and Atlas asks again; a quick trip (copying an address, a share sheet) doesn't.
// A desktop browser tab gets longer: people switch tabs all day.
const LOCK_AFTER_MS = 60_000;
const DESKTOP_LOCK_AFTER_MS = 10 * 60_000;

// Who opened the lock during this run (cleared on signing out or coming back after a while).
let unlockedFor: string | null = null;

function lockAfter(): number {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return LOCK_AFTER_MS;
  return window.matchMedia?.('(pointer: fine)').matches ? DESKTOP_LOCK_AFTER_MS : LOCK_AFTER_MS;
}

// Opening Atlas asks for the PIN (or Face ID / fingerprint once turned on): at every start with a
// saved session, and on coming back after a while. Protected screens mount after verification.
export function AppLock({ active, startLocked = true, userId, handle, children }: {
  active: boolean; startLocked?: boolean; userId: string | null; handle: string | null; children: ReactNode;
}) {
  // Google/email restores identity; a configured Atlas account still needs its server-verified PIN.
  // Once someone has unlocked, a lock rebuilt for them in this run (the session redrawn while a
  // sign-in settles) stays open instead of asking for the PIN a second time.
  const [locked, setLocked] = useState(() => startLocked && !(userId && unlockedFor === userId));
  const [requirePin, setRequirePin] = useState(() => startLocked && !startedWithSession());
  // Signing out locks it: whoever signs in next, the same person included, enters the PIN again.
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) {
      setLocked(true);
      setRequirePin(true);
    }
  }
  useEffect(() => {
    if (!active) unlockedFor = null;
  }, [active]);
  useEffect(() => {
    let awayAt: number | null = null;
    const away = () => { awayAt ??= Date.now(); };
    const back = () => {
      if (awayAt !== null && Date.now() - awayAt >= lockAfter()) {
        unlockedFor = null;
        setLocked(true);
      }
      awayAt = null;
    };
    if (Platform.OS === 'web') {
      if (typeof document === 'undefined') return;
      const change = () => (document.visibilityState === 'hidden' ? away() : back());
      document.addEventListener('visibilitychange', change);
      return () => document.removeEventListener('visibilitychange', change);
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') away();
      else if (state === 'active') back();
    });
    return () => subscription.remove();
  }, []);
  const unlock = useCallback(() => { unlockedFor = userId; setRequirePin(false); setLocked(false); }, [userId]);
  const opening = useOpeningPlaying();
  return (
    <>
      {/* While the opening plays nothing is shown here, not even the lock: it's a modal, and shown
          now it would sit above the animation (and ask for Face ID) before the app has opened. */}
      {active && locked && userId
        ? (opening ? null : <LockScreen userId={userId} handle={handle} requirePin={requirePin} onUnlock={unlock} />)
        : children}
    </>
  );
}

function LockScreen({ userId, handle, requirePin, onUnlock }: { userId: string; handle: string | null; requirePin: boolean; onUnlock: () => void }) {
  const { getAccessToken, logout } = useAtlasAuth();
  const insets = useSafeAreaInsets();
  const [bio, setBio] = useState<Biometry | null>(null);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [reset, setReset] = useState(0);
  // After the PIN: offer Face ID / fingerprint once, if the device has it.
  const [offer, setOffer] = useState<Biometry | null>(null);
  const on = !requirePin && biometricsOn(userId);
  const prompted = useRef(false);

  // `quiet`: started by itself on opening. If it doesn't work (a browser that wants a tap first),
  // the PIN and the Face ID button are just there, with no error.
  const tryBiometrics = useCallback(async (quiet = false) => {
    if (requirePin) return;
    setProblem(null);
    if (await unlockWithBiometrics(userId)) onUnlock();
    else if (!quiet) setProblem('Didn’t work. Try again or use your PIN.');
  }, [userId, requirePin, onUnlock]);

  useEffect(() => {
    let live = true;
    void biometry().then((b) => { if (live) setBio(b); });
    // Straight to Face ID / fingerprint when it's on, like other apps; the PIN pad stays underneath for
    // when it fails or is cancelled. A browser may want a tap first: then the "Unlock with Face ID"
    // button below does it.
    if (on && !prompted.current) {
      prompted.current = true;
      void tryBiometrics(true);
    }
    return () => { live = false; };
  }, [on, tryBiometrics]);

  const verify = async (pin: string) => {
    if (checking) return;
    setChecking(true);
    setProblem(null);
    try {
      const result = await unlockWithPin(getAccessToken, pin);
      if (result.unlocked !== true) throw new Error('Your PIN could not be verified. Try again.');
      const b = bio ?? await biometry();
      if (b.available && !biometricsOn(userId) && !biometricsAsked(userId)) setOffer(b);
      else onUnlock();
    } catch (e) {
      setProblem(errorMessage(e));
      setReset((n) => n + 1);
    } finally {
      setChecking(false);
    }
  };

  const turnOn = async () => {
    if (!offer || checking) return;
    setChecking(true);
    await enableBiometrics(userId, offer.label);
    onUnlock();
  };

  // Hello and the PIN, little else: the keypad along the bottom, Face ID in its empty key, signing out
  // underneath.
  const greeting = handle ? `Welcome, ${handle}` : 'Welcome back';
  return (
    // The Android back button can't dismiss it.
    <Modal visible animationType="none" onRequestClose={() => {}} statusBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.sm }]}>
        {offer ? (
          <ScrollView contentContainerStyle={styles.scroll}>
            <View style={styles.card}>
              <View style={styles.brand}><Icon name={offer.icon} size={30} color="accentPinkTint" /></View>
              <Text variant="title" style={styles.title}>{`Open Atlas with ${offer.label}?`}</Text>
              <Text color="textSecondary" style={styles.description}>
                {`Next time, ${offer.label} opens Atlas. Your PIN still approves payments, and it always works too.`}
              </Text>
              <PillButton label={`Use ${offer.label}`} icon={offer.icon} loading={checking} onPress={turnOn} style={styles.button} />
              <PillButton label="Not now" tone="secondary" disabled={checking} style={styles.button}
                onPress={() => { markBiometricsAsked(userId); onUnlock(); }} />
            </View>
          </ScrollView>
        ) : (
          <PinPad variant="screen" label="Atlas PIN" resetKey={reset} disabled={checking} onComplete={verify}
            aside={on && bio ? { icon: bio.icon, label: `Use ${bio.label}`, caption: short(bio.label),
              onPress: () => { if (!checking) void tryBiometrics(); } } : undefined}
            header={<>
              <Image source={require('../../assets/images/icon.png')} style={styles.logo} accessibilityLabel="Atlas" />
              <Text variant="title" style={styles.title} numberOfLines={1} adjustsFontSizeToFit>{greeting}</Text>
            </>}
            footer={
              <Pressable style={styles.link} disabled={checking} onPress={logout} accessibilityRole="button">
                <Text variant="label" color="textSecondary">Not you? Sign out</Text>
              </Pressable>
            }>
            {checking ? <ActivityIndicator color={colors.accentPink} />
              : problem ? <Text color="danger" variant="caption" style={styles.center} accessibilityRole="alert">{problem}</Text>
              // In a browser Face ID needs a tap to start (iOS won't open it by itself): a clear button for it.
              : on && bio && Platform.OS === 'web' ? <PillButton label={`Unlock with ${bio.label}`} icon={bio.icon} tone="secondary" size="sm"
                  onPress={() => { if (!checking) void tryBiometrics(); }} />
              : null}
          </PinPad>
        )}
      </View>
    </Modal>
  );
}

// The word under the keypad's Face ID key.
const short = (label: string) => label === 'fingerprint' ? 'Fingerprint' : label === 'Windows Hello' ? 'Hello' : label.length <= 8 ? label : '';

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.bgBase, paddingHorizontal: spacing.lg },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.lg },
  card: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 20, alignItems: 'center' },
  logo: { width: 48, height: 48, borderRadius: 14 },
  brand: { width: 56, height: 56, borderRadius: 20, backgroundColor: colors.accentPinkMuted,
    alignItems: 'center', justifyContent: 'center' },
  title: { textAlign: 'center', fontSize: 26, lineHeight: 32 },
  description: { textAlign: 'center', maxWidth: 310 },
  center: { textAlign: 'center', maxWidth: 320 },
  button: { alignSelf: 'stretch' },
  link: { alignSelf: 'center', minHeight: 44, marginTop: spacing.sm, paddingHorizontal: spacing.md, justifyContent: 'center' },
}));
