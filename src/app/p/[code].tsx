import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useSharedBet } from '@/api/predictions';
import { useAtlasAuth } from '@/auth/context';
import { BetCard } from '@/components/predictions/bet-card';
import { PillButton } from '@/components/ui/pill-button';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { colors, spacing, themedStyles } from '@/theme';

// A shared bet's link: the card as it was shared, and the way into the market.
export default function SharedBetScreen() {
  const { code = '' } = useLocalSearchParams<{ code?: string }>();
  const { authenticated } = useAtlasAuth();
  const { bet, error } = useSharedBet(code);
  return <Screen>
    <View style={styles.wrap}>
      {bet ? <>
        <BetCard card={{ question: bet.question, iconUrl: bet.iconUrl, outcome: bet.outcome, probability: bet.probability,
          points: bet.points, handle: bet.handle, backed: bet.backed ?? false }} />
        <PillButton label={authenticated ? `Back ${bet.outcome}` : bet.backed ? 'Join this bet on Atlas' : 'Make your call on Atlas'} onPress={() => {
          if (!authenticated) { router.push('/sign-in'); return; }
          router.push({ pathname: '/predictions/[marketId]', params: { marketId: bet.marketId, tokenId: bet.tokenId } });
        }} />
      </> : error ? <Text color="danger">{error}</Text> : <ActivityIndicator color={colors.accentPink} />}
    </View>
  </Screen>;
}
const styles = themedStyles(() => ({
  wrap: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: spacing.lg, paddingVertical: spacing.lg },
}));
