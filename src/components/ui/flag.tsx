import { flagEmoji } from '@/onboarding/countries';
import { Text } from '@/components/ui/text';

// A country's flag. Phones draw flag emoji; the website shows images (flag.web.tsx), since Windows has none.
export function Flag({ code, size = 20 }: { code: string; size?: number }) {
  return <Text style={{ fontSize: size, lineHeight: size * 1.2, width: size * 1.3 }} accessible={false}>{flagEmoji(code)}</Text>;
}
