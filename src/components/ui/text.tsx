import { useContext } from 'react';
import { Dimensions, Platform, Text as RNText, type TextProps } from 'react-native';

import { colors, maxFontScale, PaletteContext, type ColorToken, type TypeVariant, type as typeScale } from '@/theme';

type Props = TextProps & {
  variant?: TypeVariant;
  color?: ColorToken;
};

// Atlas is laid out on a 390-point-wide phone. On a narrower one (or one set to a bigger display
// size) the largest type steps down with the width, so headings and amounts keep their proportions
// instead of breaking onto extra lines. Phones only: the app is portrait, so the width is fixed.
const narrow = Platform.OS === 'web' ? 1 : Math.min(1, Math.max(0.82, Dimensions.get('window').width / 390));
const sized = (variant: 'display' | 'title') => ({
  ...typeScale[variant],
  fontSize: Math.round(typeScale[variant].fontSize * narrow),
  lineHeight: Math.round(typeScale[variant].lineHeight * narrow),
});
// The type scale for this phone; inputs that show amounts use it too.
export const fittedType = narrow < 1 ? { ...typeScale, display: sized('display'), title: sized('title') } : typeScale;

// On phones text gives way inside a row (it wraps or shortens) rather than pushing past the
// screen's edge, the way it already does on the website.
const base = Platform.OS === 'web' ? null : { flexShrink: 1 };

export function Text({ variant = 'body', color = 'textPrimary', style, ...rest }: Props) {
  const palette = useContext(PaletteContext) ?? colors;
  return <RNText maxFontSizeMultiplier={maxFontScale} style={[base, fittedType[variant], { color: palette[color] }, style]} {...rest} />;
}
