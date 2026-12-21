import { View } from 'react-native';

import { flagEmoji } from '@/onboarding/countries';
import { Text } from '@/components/ui/text';

// A country's flag. Phones draw flag emoji; the website shows images (flag.web.tsx), since Windows has none.
// `round` crops it to a circle `size` across.
export function Flag({ code, size = 20, round = false }: { code: string; size?: number; round?: boolean }) {
  if (round) {
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }} accessible={false}>
        <Text style={{ fontSize: size * 1.25, lineHeight: size * 1.45, textAlign: 'center' }}>{flagEmoji(code)}</Text>
      </View>
    );
  }
  return <Text style={{ fontSize: size, lineHeight: size * 1.2, width: size * 1.3 }} accessible={false}>{flagEmoji(code)}</Text>;
}
