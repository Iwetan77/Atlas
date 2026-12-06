import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import type { Bank, BankGuess, CashLink, CashLinkQuote, CashLinkTarget } from '@/api/contract';
import { claimLinkTo, HANDLE_RE, linkBanks, linkGuessBanks, normaliseHandle, quoteLinkClaim } from '@/api/send';
import { errorMessage } from '@/auth/context';
import { BankLogo, BankPicker } from '@/components/send/bank-picker';
import { Field } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { Text } from '@/components/ui/text';
import { formatMoney } from '@/format/money';
import { colors, radii, spacing, themedStyles } from '@/theme';

export type Destination = 'bank' | 'handle';

// Claiming a link with no Atlas account: whoever holds the link sends it to a Nigerian bank account
// or an Atlas @handle. Type the account number and the banks it belongs to come up with the
// holder's name; or type an @handle. `onSent` gets where it went.
export function ClaimTo({
  link,
  secret,
  destination,
  onSent,
}: {
  link: CashLink;
  secret: string;
  destination: Destination;
  onSent: (label: string) => void;
}) {
  return destination === 'bank' ? (
    <BankClaim link={link} secret={secret} onSent={onSent} />
  ) : (
    <HandleClaim link={link} secret={secret} onSent={onSent} />
  );
}

function BankClaim({ link, secret, onSent }: { link: CashLink; secret: string; onSent: (label: string) => void }) {
  const [number, setNumber] = useState('');
  // What was found for which number, and the bank picked for which number: typing another number
  // drops both.
  const [found, setFound] = useState<{ number: string; banks: BankGuess[] } | null>(null);
  const [picked, setPicked] = useState<{ number: string; bank: Bank } | null>(null);
  const [banks, setBanks] = useState<Bank[] | null>(null);
  const [banksError, setBanksError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const complete = number.length === 10;
  const guesses = complete && found?.number === number ? found.banks : null;
  const guessing = complete && guesses === null;
  const bank = picked?.number === number ? picked.bank : null;
  const setBank = (b: Bank | null) => setPicked(b ? { number, bank: b } : null);

  // Ten digits: the banks that number belongs to, each with the holder's name.
  useEffect(() => {
    if (!complete) return;
    let live = true;
    linkGuessBanks(link.linkId, secret, number)
      .then((list) => live && setFound({ number, banks: list }))
      .catch(() => live && setFound({ number, banks: [] }));
    return () => {
      live = false;
    };
  }, [complete, number, link.linkId, secret]);

  // The full list, only when the number isn't found at a popular bank (or they ask for another).
  const needList = picking || (guesses !== null && guesses.length === 0);
  useEffect(() => {
    if (!needList || banks) return;
    linkBanks(link.linkId, secret).then(setBanks, (e) => setBanksError(errorMessage(e)));
  }, [needList, banks, link.linkId, secret]);

  const target: CashLinkTarget | null = complete && bank ? { type: 'bank', bankCode: bank.code, accountNumber: number } : null;

  return (
    <View style={styles.panel}>
      <Field
        value={number}
        onChangeText={(t) => setNumber(t.replace(/\D/g, '').slice(0, 10))}
        placeholder="Account number"
        keyboardType="number-pad"
        maxLength={10}
        autoComplete="off"
        prefix={<Icon name="keypad-outline" size={20} color="textSecondary" />}
        accessibilityLabel="Account number"
      />
      {guessing ? (
        <View style={styles.row}>
          <ActivityIndicator color={colors.accentPink} />
          <Text color="textSecondary">Finding the account…</Text>
        </View>
      ) : null}
      {!target && guesses && guesses.length > 0 && !picking ? (
        <View style={styles.options}>
          {guesses.map((g) => (
            <Pressable
              key={g.code}
              onPress={() => setBank(g)}
              accessibilityRole="button"
              accessibilityLabel={`${g.accountName}, ${g.name}`}
              style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
              <BankLogo bank={g} size={36} />
              <View style={styles.grow}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {g.accountName}
                </Text>
                <Text variant="caption" color="textSecondary" numberOfLines={1}>
                  {g.name}
                </Text>
              </View>
              <Icon name="chevron-forward" size={18} color="textSecondary" />
            </Pressable>
          ))}
          <Pressable onPress={() => setPicking(true)} hitSlop={8} accessibilityRole="button" style={styles.other}>
            <Text variant="label" color="accentPinkTint">
              Another bank
            </Text>
          </Pressable>
        </View>
      ) : null}
      {!target && needList ? <BankPicker banks={banks} value={bank} onChange={setBank} error={banksError} /> : null}
      {target ? (
        <Review
          key={`${target.bankCode}:${target.accountNumber}`}
          link={link}
          secret={secret}
          target={target}
          onChange={() => {
            setBank(null);
            setPicking(false);
          }}
          onSent={onSent}
        />
      ) : null}
    </View>
  );
}

function HandleClaim({ link, secret, onSent }: { link: CashLink; secret: string; onSent: (label: string) => void }) {
  const [raw, setRaw] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const handle = normaliseHandle(raw);
  const valid = HANDLE_RE.test(handle);
  return (
    <View style={styles.panel}>
      {chosen ? null : (
        <>
          <Field
            value={raw}
            onChangeText={setRaw}
            placeholder="@handle"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="next"
            onSubmitEditing={() => valid && setChosen(handle)}
            prefix={<Icon name="at" size={20} color="textSecondary" />}
            accessibilityLabel="Atlas handle"
          />
          <PillButton label="Continue" disabled={!valid} onPress={() => setChosen(handle)} />
        </>
      )}
      {chosen ? (
        <Review key={chosen} link={link} secret={secret} target={{ type: 'atlas', handle: chosen }} onChange={() => setChosen(null)} onSent={onSent} />
      ) : null}
    </View>
  );
}

// Who it goes to and what they get, then one tap. A wrong account or handle says so here.
function Review({
  link,
  secret,
  target,
  onChange,
  onSent,
}: {
  link: CashLink;
  secret: string;
  target: CashLinkTarget;
  onChange: () => void;
  onSent: (label: string) => void;
}) {
  const [quote, setQuote] = useState<CashLinkQuote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const busy = useRef(false);
  // Shown for one target (the parent keys it), so the first quote is the only one.
  const [first] = useState(target);
  useEffect(() => {
    let live = true;
    quoteLinkClaim(link.linkId, secret, first).then(
      (q) => live && setQuote(q),
      (e) => live && setError(errorMessage(e)),
    );
    return () => {
      live = false;
    };
  }, [first, link.linkId, secret]);

  const send = async () => {
    if (busy.current || !quote) return;
    busy.current = true;
    setSending(true);
    setError(null);
    try {
      const done = await claimLinkTo(link.linkId, secret, target);
      onSent(done.label);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  const to = quote?.to;
  return (
    <View style={styles.review}>
      <View style={styles.recipient}>
        <View style={styles.avatar}>
          <Icon name={target.type === 'bank' ? 'business' : 'person'} size={20} color="accentPinkTint" />
        </View>
        <View style={styles.grow}>
          {to ? (
            <>
              <Text variant="bodyStrong" numberOfLines={1}>
                {to.type === 'bank' ? to.name : (to.name ?? `@${to.handle}`)}
              </Text>
              <Text variant="caption" color="textSecondary" numberOfLines={1}>
                {to.type === 'bank' ? `${to.bank} · ${target.type === 'bank' ? target.accountNumber : ''}` : `@${to.handle}`}
              </Text>
            </>
          ) : error ? (
            <Text variant="bodyStrong" color="danger">
              {error}
            </Text>
          ) : (
            <View style={styles.skeleton} />
          )}
        </View>
        <Pressable onPress={onChange} hitSlop={10} accessibilityRole="button" accessibilityLabel="Change">
          <Text variant="label" color="accentPinkTint">
            Change
          </Text>
        </Pressable>
      </View>
      {quote ? (
        <View style={styles.figures}>
          <View style={styles.line}>
            <Text color="textSecondary">{quote.to.type === 'bank' ? 'Bank gets' : 'They get'}</Text>
            <Text variant="heading">{formatMoney(quote.get)}</Text>
          </View>
          {quote.fee ? (
            <View style={styles.line}>
              <Text color="textSecondary">Fee</Text>
              <Text color="textSecondary">{formatMoney(quote.fee)}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
      {quote && error ? (
        <Text color="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <PillButton
        label={quote ? `Send ${formatMoney(quote.get)}` : 'Send'}
        icon="arrow-forward"
        disabled={!quote}
        loading={sending}
        onPress={send}
      />
    </View>
  );
}

const styles = themedStyles(() => ({
  panel: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  grow: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  options: {
    gap: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.bgSurface,
  },
  pressed: {
    opacity: 0.8,
  },
  other: {
    alignSelf: 'center',
    paddingVertical: spacing.xs,
  },
  review: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.bgSurface,
  },
  recipient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentPinkMuted,
  },
  skeleton: {
    height: 18,
    width: '70%',
    borderRadius: radii.sm,
    backgroundColor: colors.bgSurfaceAlt,
  },
  figures: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
}));
