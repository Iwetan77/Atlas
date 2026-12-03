import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { setPin } from '@/api/pin';
import { claimHandle, HANDLE_RE, normaliseHandle, rememberedHandle } from '@/api/send';
import { errorMessage, useAtlasAuth } from '@/auth/context';
import { Field } from '@/components/ui/field';
import { Flag } from '@/components/ui/flag';
import { Icon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { useAndroidKeyboardRoom } from '@/components/ui/screen-base';
import { Text } from '@/components/ui/text';
import { COUNTRIES, countryName, currencyFor, CURRENCY_NAMES, guessCountry } from '@/onboarding/countries';
import { PinPad } from '@/security/pin-pad';
import { useSettings } from '@/settings/context';
import { colors, fonts, radii, spacing, themedStyles } from '@/theme';

type Step = 'name' | 'country' | 'handle' | 'pin';

// On 3 December 2026 Atlas's database had to be restored from an older copy, and handles and PINs set
// after 5 October were lost. An account created before then without a handle is someone coming back,
// not someone new: they only pick their handle and PIN again, without the passport questions.
const RESTORED_AT = Date.UTC(2026, 11, 3);
const STEP_LABEL: Record<Step, string> = { name: 'Name', country: 'Country', handle: 'Handle', pin: 'PIN' };

// Setting up an account fills in an Atlas passport: your name, where you're from (which picks the currency
// money is shown in), your @handle, then a payment PIN. The passport fills in at the top as you go, and
// tapping a line on it goes back to change it; the question you're on sits under it.
// `change`: only the PIN, to change it.
export function PinSetup({ handle: initialHandle, displayName = null, onDone, change = false, onCancel }: {
  handle: string | null; displayName?: string | null; onDone: () => void; change?: boolean; onCancel?: () => void;
}) {
  const { getAccessToken, logout, walletsReady, userId, createdAt } = useAtlasAuth();
  const returning = !change && createdAt !== null && createdAt < RESTORED_AT;
  const settings = useSettings();
  const [handle, setHandle] = useState(initialHandle);
  const [name, setName] = useState(displayName);
  const [first, setFirst] = useState(() => displayName?.split(' ')[0] ?? '');
  const [last, setLast] = useState(() => displayName?.split(' ').slice(1).join(' ') ?? '');
  const [named, setNamed] = useState(!!displayName);
  // Where the device seems to be, or nothing yet: never a country picked for everyone.
  const [country, setCountry] = useState<string | null>(() => settings.country ?? guessCountry());
  const [placed, setPlaced] = useState(!!settings.country);
  const [search, setSearch] = useState('');
  const [rawHandle, setRawHandle] = useState('');
  const [stage, setStage] = useState<'current' | 'new' | 'repeat'>(change ? 'current' : 'new');
  const [current, setCurrent] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [reset, setReset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Settings load from the device a moment after the first draw: a country chosen before still counts.
  if (!placed && settings.country) { setPlaced(true); setCountry(settings.country); }

  // A name goes with the handle, which is permanent: once there's a handle, the name stays as it is.
  const steps: Step[] = returning ? (initialHandle ? ['pin'] : ['handle', 'pin'])
    : initialHandle && !displayName ? ['country', 'handle', 'pin'] : ['name', 'country', 'handle', 'pin'];
  const step: Step = change || (returning && handle) ? 'pin' : returning ? 'handle'
    : !handle && !named ? 'name' : !placed ? 'country' : !handle ? 'handle' : 'pin';
  const at = steps.indexOf(step);
  const wanted = normaliseHandle(rawHandle);

  const saveName = () => {
    const full = [first, last].map((part) => part.trim().replace(/\s+/g, ' ')).filter(Boolean).join(' ');
    if (!full) return;
    setName(full); setNamed(true); setProblem(null);
  };
  const saveCountry = () => {
    if (!country) return;
    settings.update({ country, displayCurrency: currencyFor(country) });
    setPlaced(true); setSearch(''); setProblem(null);
  };
  const saveHandle = async () => {
    if (busy) return;
    setBusy(true); setProblem(null);
    try { const me = await claimHandle(getAccessToken, wanted, name); setHandle(me.handle); setName(me.displayName ?? name); }
    catch (e) { setProblem(errorMessage(e)); }
    finally { setBusy(false); }
  };
  const enter = async (pin: string) => {
    if (busy) return;
    setProblem(null);
    if (stage === 'current') { setCurrent(pin); setStage('new'); setReset((n) => n+1); return; }
    if (stage === 'new') { setFirstPin(pin); setStage('repeat'); setReset((n) => n+1); return; }
    if (firstPin !== pin) {
      setFirstPin(''); setStage('new'); setReset((n) => n+1);
      setProblem('Those PINs did not match. Choose your PIN again.'); return;
    }
    setBusy(true);
    try { await setPin(getAccessToken, firstPin, pin, change ? current : undefined); setCurrent(''); setFirstPin(''); onDone(); }
    catch (e) { setProblem(errorMessage(e)); setCurrent(''); setFirstPin(''); setStage(change ? 'current' : 'new'); setReset((n) => n+1); }
    finally { setBusy(false); }
  };
  // Coming back: the handle this device remembers is filled in, ready to take again.
  useEffect(() => {
    if (!returning || initialHandle || !userId) return;
    let live = true;
    void rememberedHandle(userId).then((saved) => { if (live && saved) setRawHandle((now) => now || saved); });
    return () => { live = false; };
  }, [returning, initialHandle, userId]);
  // The fields and their buttons stay above the Android keyboard.
  const { scrollRef, room } = useAndroidKeyboardRoom(true);

  const found = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = COUNTRIES.filter(([code, label]) => !query || label.toLowerCase().includes(query) || code.toLowerCase() === query);
    // The chosen country first, while nothing is being searched for.
    if (query) return matches;
    return [...matches.filter(([code]) => code === country), ...matches.filter(([code]) => code !== country)];
  }, [search, country]);
  const currency = country ? currencyFor(country) : null;
  const home = country ? countryName(country) ?? country : null;

  const question = (): ReactNode => {
    if (step === 'name') return <Question title="What should we call you?"
      description="Friends see this name when money moves between you.">
      <View style={styles.names}>
        <Field placeholder="First name" value={first} onChangeText={setFirst} autoCapitalize="words" autoComplete="given-name"
          textContentType="givenName" maxLength={30} accessibilityLabel="First name" returnKeyType="next" style={styles.input} />
        <Field placeholder="Last name" value={last} onChangeText={setLast} autoCapitalize="words" autoComplete="family-name"
          textContentType="familyName" maxLength={30} accessibilityLabel="Last name" returnKeyType="done" onSubmitEditing={saveName} style={styles.input} />
      </View>
      <PillButton label="Continue" disabled={!first.trim()} onPress={saveName} />
    </Question>;
    if (step === 'country') return <Question title="Where are you from?"
      description={currency && home ? `Atlas shows your money in your own currency: ${CURRENCY_NAMES[currency]} for ${home}.`
        : 'Atlas shows your money in your own currency.'}>
      <Field prefix={<Icon name="search" size={17} color="textDisabled" />} placeholder="Search" value={search}
        onChangeText={setSearch} clearable autoCorrect={false} accessibilityLabel="Search countries" style={styles.input} />
      <View style={styles.list}>
        <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" contentContainerStyle={styles.listContent}>
          {found.map(([code, label]) => {
            const chosen = code === country;
            return <Pressable key={code} onPress={() => setCountry(code)} accessibilityRole="radio" accessibilityState={{ checked: chosen }}
              accessibilityLabel={label} style={({ pressed }) => [styles.place, chosen && styles.placeChosen, pressed && !chosen && styles.placePressed]}>
              <Flag code={code} size={20} />
              <Text style={styles.placeName} numberOfLines={1}>{label}</Text>
              {chosen ? <View style={styles.tick}><Icon name="checkmark" size={14} color="textOnAccent" /></View> : null}
            </Pressable>;
          })}
          {!found.length ? <Text color="textSecondary" style={styles.none}>Nowhere called “{search.trim()}”.</Text> : null}
        </ScrollView>
      </View>
      <PillButton label={home ? 'I’m from ' + home : 'Choose your country'} disabled={!country} onPress={saveCountry} />
    </Question>;
    if (step === 'handle') return <Question title={returning ? 'Select your handle' : 'Select a handle'}
      description={returning ? 'Take your old one back while it’s free, or choose a new one. It’s yours for good.'
        : 'Friends send to it instead of a long wallet address. It’s yours for good.'}>
      <Field prefix="@" placeholder="yourname" value={rawHandle} onChangeText={setRawHandle}
        autoCapitalize="none" autoCorrect={false} maxLength={21} accessibilityLabel="Your handle" />
      <Text variant="caption" color="textSecondary">3–20 letters, numbers or underscores.</Text>
      {/* A handle belongs to the account's wallet: a brand-new account waits the moment its
          wallets take to be created, instead of hearing the wallet "is not ready". */}
      <PillButton label={walletsReady ? 'Select @' + (wanted || 'handle') : 'Setting up your wallets…'}
        loading={busy} disabled={!HANDLE_RE.test(wanted) || !walletsReady} onPress={saveHandle} />
    </Question>;
    return <Question
      title={stage === 'current' ? 'Your current PIN' : stage === 'repeat' ? 'Once more' : change ? 'Choose a new PIN' : 'Choose a payment PIN'}
      description={stage === 'repeat' ? 'The same four digits, to be sure.'
        : stage === 'current' ? 'Enter your current PIN before choosing a new one.'
        : 'Four digits that approve every payment and trade. Atlas never asks for them in a message.'}>
      <PinPad label={stage === 'repeat' ? 'Repeat payment PIN' : stage === 'current' ? 'Current payment PIN' : 'New payment PIN'}
        resetKey={reset} disabled={busy} onComplete={enter} />
      {busy ? <ActivityIndicator color={colors.accentPink} /> : null}
      {stage === 'repeat' && !busy ? <Pressable style={styles.link} onPress={() => { setFirstPin(''); setStage('new'); setReset((n) => n+1); }}>
        <Text variant="label" color="textSecondary">Choose a different PIN</Text>
      </Pressable> : null}
    </Question>;
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Glow />
      <ScrollView ref={scrollRef} contentContainerStyle={[styles.scroll, room]} keyboardShouldPersistTaps="handled">
        <View style={styles.wrap}>
          <View style={styles.header}>
            <View style={styles.wordmark}>
              <Image source={require('../../assets/images/icon.png')} style={styles.logo} />
              <Text variant="heading" style={styles.atlas}>atlas<Text variant="heading" color="accentPink">.</Text></Text>
            </View>
            {change ? null : <View style={styles.progress} accessibilityLabel={`Step ${at + 1} of ${steps.length}: ${STEP_LABEL[step]}`}>
              {steps.map((s, i) => <View key={s} style={[styles.dash, i < at && styles.dashDone, i === at && styles.dashNow]} />)}
            </View>}
          </View>
          {returning ? <View style={styles.back}>
            <Text style={styles.backTitle} accessibilityRole="header">Welcome back, nomad</Text>
            <Text color="textSecondary">We restored Atlas after a server problem, and some recent account details didn’t survive.
              {initialHandle ? ' Set your PIN again' : ' Pick your handle and set your PIN again'}; your money is safe in your wallet.</Text>
          </View> : null}
          {change || returning ? null : <Passport
            name={named ? name : null} home={placed && country && home && currency ? { code: country, name: home, currency } : null} handle={handle}
            onName={!handle && named && !busy ? () => setNamed(false) : undefined}
            onHome={placed && !busy ? () => setPlaced(false) : undefined} />}
          {question()}
          {problem ? <Text color="danger" style={styles.problem} accessibilityRole="alert">{problem}</Text> : null}
          <Pressable disabled={busy} style={styles.link} onPress={onCancel ?? logout}>
            <Text variant="label" color="textDisabled">{onCancel ? 'Cancel' : 'Sign out'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Question({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <View style={styles.question}>
      <View style={styles.ask}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        <Text color="textSecondary">{description}</Text>
      </View>
      {children}
    </View>
  );
}

// The passport: what's filled in so far, the rest still blank. The strip along the bottom reads like
// the machine-readable line of a real one, written from the name.
function Passport({ name, home, handle, onName, onHome }: {
  name: string | null; home: { code: string; name: string; currency: string } | null; handle: string | null;
  onName?: () => void; onHome?: () => void;
}) {
  return (
    <View style={styles.passport}>
      <PassportWash />
      <View style={styles.passportTop}>
        <Text variant="overline" color="accentPinkTint">Atlas passport</Text>
        <Image source={require('../../assets/images/icon.png')} style={styles.passportMark} />
      </View>
      <Line label="Name" value={name} onChange={onName} />
      <Line label="From" lead={home ? <Flag code={home.code} size={17} /> : null} value={home ? home.name + ' · ' + home.currency : null} onChange={onHome} />
      <Line label="Handle" value={handle ? '@' + handle : null} />
      <Text style={styles.mrz} numberOfLines={1} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {machineLine(name, home?.code)}
      </Text>
    </View>
  );
}

function Line({ label, lead, value, onChange }: { label: string; lead?: ReactNode; value: string | null; onChange?: () => void }) {
  const body = <>
    <Text variant="overline" color="textDisabled" style={styles.lineLabel}>{label}</Text>
    {value ? lead : null}
    {value ? <Text variant="bodyStrong" numberOfLines={1} style={styles.lineValue}>{value}</Text> : <View style={styles.blank} />}
    {onChange ? <Icon name="create-outline" size={16} color="textDisabled" /> : null}
  </>;
  return onChange
    ? <Pressable onPress={onChange} accessibilityRole="button" accessibilityLabel={`${label}: ${value}. Change`}
      style={({ pressed }) => [styles.line, pressed && styles.linePressed]}>{body}</Pressable>
    : <View style={styles.line}>{body}</View>;
}

// P<, the country, then SURNAME<<GIVEN in plain letters, padded with < to 44: like the line under a
// passport photo.
function machineLine(name: string | null, country?: string) {
  const letters = (part: string) => part.normalize('NFD').replace(/[^A-Za-z ]/g, '').trim().toUpperCase().replace(/\s+/g, '<');
  const parts = (name ?? '').split(' ').filter(Boolean);
  const surname = parts.length > 1 ? parts.slice(-1) : [];
  const given = parts.length > 1 ? parts.slice(0, -1) : parts;
  const body = 'P<' + (country ?? 'ATL').padEnd(3, '<') + letters(surname.join(' ')) + '<<' + letters(given.join(' '));
  return (body + '<'.repeat(44)).slice(0, 44);
}

function PassportWash() {
  return (
    <View pointerEvents="none" style={styles.fill}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="passport-wash" cx="100%" cy="0%" rx="90%" ry="120%">
            <Stop offset="0" stopColor={colors.accentPink} stopOpacity={0.16} />
            <Stop offset="1" stopColor={colors.accentPink} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#passport-wash)" />
      </Svg>
    </View>
  );
}

// A soft pink light behind the top of the page.
function Glow() {
  return (
    <View pointerEvents="none" style={styles.glow}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="setup-glow" cx="15%" cy="0%" rx="85%" ry="100%">
            <Stop offset="0" stopColor={colors.accentPink} stopOpacity={0.14} />
            <Stop offset="1" stopColor={colors.accentPink} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#setup-glow)" />
      </Svg>
    </View>
  );
}

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.bgBase },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 320 },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingTop: spacing.lg, paddingBottom: spacing.xl },
  wrap: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 22 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  logo: { width: 26, height: 26, borderRadius: 8 },
  atlas: { fontFamily: fonts.display, fontSize: 21, lineHeight: 26, letterSpacing: -0.6 },
  progress: { flexDirection: 'row', gap: 5 },
  dash: { width: 18, height: 4, borderRadius: radii.pill, backgroundColor: colors.border },
  dashDone: { backgroundColor: colors.accentPinkDim },
  dashNow: { width: 30, backgroundColor: colors.accentPink },
  passport: { borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgTabBar,
    paddingHorizontal: 18, paddingTop: 16, paddingBottom: 14, gap: 2, overflow: 'hidden' },
  passportTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  passportMark: { width: 22, height: 22, borderRadius: 7, opacity: 0.9 },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 38, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 10 },
  linePressed: { backgroundColor: colors.bgSurface },
  lineLabel: { width: 62 },
  lineValue: { flex: 1, minWidth: 0 },
  blank: { flex: 1, height: 1, marginTop: 8, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: colors.border },
  mrz: { marginTop: spacing.sm, color: colors.textDisabled, opacity: 0.55, fontSize: 11, lineHeight: 14, letterSpacing: 1.2,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, Consolas, monospace' }) },
  question: { gap: spacing.lg },
  back: { gap: 6, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgTabBar },
  backTitle: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, letterSpacing: -0.5, color: colors.textPrimary },
  ask: { gap: 6 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 31, letterSpacing: -0.7, color: colors.textPrimary },
  names: { gap: 10 },
  input: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 22 },
  list: { height: 248, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  listContent: { padding: 6 },
  place: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 46, paddingHorizontal: 12, borderRadius: 12,
    ...Platform.select({ web: { cursor: 'pointer' } as object }) },
  placeChosen: { backgroundColor: colors.accentPinkMuted },
  placePressed: { backgroundColor: colors.bgTabBar },
  placeName: { flex: 1 },
  tick: { width: 22, height: 22, borderRadius: radii.pill, backgroundColor: colors.accentPink, alignItems: 'center', justifyContent: 'center' },
  none: { padding: spacing.lg, textAlign: 'center' },
  link: { alignSelf: 'center', minHeight: 44, paddingHorizontal: spacing.md, justifyContent: 'center' },
  problem: { textAlign: 'center' },
}));
