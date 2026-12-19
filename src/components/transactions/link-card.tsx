import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import type { CashLink } from '@/api/contract';
import { getCashLink } from '@/api/send';
import { shareLink } from '@/components/share/share-link';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { Text } from '@/components/ui/text';
import { claimUrl, linkCode, publicLinkLabel, readLinkKey } from '@/funding/link-key';
import { formatMoney } from '@/format/money';
import { spacing, themedStyles } from '@/theme';

const STATE: Record<CashLink['state'], string> = {
  open: 'Waiting to be claimed',
  processing: 'Being claimed',
  claimed: 'Claimed',
  expired: 'Expired',
  cancelled: 'Taken back',
};

// The link a cash link send made: where it stands, and, on the phone that made it, the link itself
// to share again.
export function LinkCard({ escrow }: { escrow: string }) {
  const [link, setLink] = useState<CashLink | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    getCashLink(linkCode(escrow)).then((l) => live && setLink(l), () => {});
    readLinkKey(escrow).then((key) => live && setUrl(key ? claimUrl(key) : null), () => {});
    return () => { live = false; };
  }, [escrow]);
  const open = link?.state === 'open';
  const sender = link?.sender.handle ? '@' + link.sender.handle : 'Your friend';
  const caption = link
    ? `${sender} is inviting you to Atlas with ${formatMoney(link.amount)}${link.message ? ': ' + link.message : '.'} Open this private link to claim your gift.`
    : '';
  return <Card style={styles.card}>
    <View style={styles.row}>
      <Icon name="link-outline" color="accentPink" size={18} />
      <Text variant="bodyStrong" style={styles.flex}>Atlas Link</Text>
      {link ? <Text variant="label" color={open ? 'accentPinkTint' : 'textSecondary'}>{STATE[link.state]}</Text> : null}
    </View>
    {url ? <Text variant="caption" color="textSecondary" numberOfLines={1}>{publicLinkLabel(url)}</Text> : null}
    {url && open ? <View style={styles.row}>
      <View style={styles.flex}><PillButton label="Share link" icon="share-outline" size="sm" onPress={async () => {
        if ((await shareLink(caption, url, sender + ' invites you to Atlas')) === 'copied') setCopied(true);
      }} /></View>
      <View style={styles.flex}><PillButton label={copied ? 'Copied' : 'Copy link'} icon={copied ? 'checkmark' : 'copy-outline'} tone="secondary" size="sm"
        onPress={async () => { await Clipboard.setStringAsync(url); setCopied(true); }} /></View>
    </View> : null}
  </Card>;
}
const styles = themedStyles(() => ({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1, minWidth: 0 },
}));
