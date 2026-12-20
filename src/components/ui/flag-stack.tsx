import { View } from 'react-native';

import { Flag } from '@/components/ui/flag';
import { colors, themedStyles } from '@/theme';

// Round flags overlapping left to right, each ringed in the page's colour so the edges read.
export function FlagStack({ codes, size = 28 }: { codes: string[]; size?: number }) {
  return (
    <View style={styles.row} accessible={false}>
      {codes.map((code, i) => (
        <View
          key={code}
          style={[styles.ring, { borderRadius: size, marginLeft: i === 0 ? 0 : -size * 0.38, zIndex: codes.length - i }]}>
          <Flag code={code} size={size} round />
        </View>
      ))}
    </View>
  );
}

const styles = themedStyles(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ring: {
    borderWidth: 2,
    borderColor: colors.bgBase,
    backgroundColor: colors.bgBase,
  },
}));
