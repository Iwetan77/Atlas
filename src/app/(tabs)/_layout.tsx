import { Tabs } from 'expo-router';

import { TabBar, TabBarProvider, type TabItem } from '@/components/ui/tab-bar';
import { colors } from '@/theme';
import { useDesktop } from '@/web/use-desktop';

// A floating rounded bar: icons only, a pink pill behind the open one.
const BAR: TabItem[] = [
  { name: 'index', title: 'Home', icon: 'home-outline', iconActive: 'home' },
  { name: 'trade', title: 'Trade', icon: 'trending-up-outline', iconActive: 'trending-up' },
  // Perps is a core screen (spec 4.6), not a mini-app tucked under More.
  { name: 'perps', title: 'Perps', icon: 'pulse-outline', iconActive: 'pulse' },
  // Atlas Predictions, a tab like the others; also under More's mini apps. The planet is its logo.
  { name: 'predictions-tab', title: 'Atlas Predictions', icon: 'planet-outline', iconActive: 'planet' },
  { name: 'more', title: 'More', icon: 'grid-outline', iconActive: 'grid' },
];

export default function TabLayout() {
  const desktop = useDesktop();
  const tabs = (
    <Tabs
      tabBar={(props) => (desktop ? null : <TabBar {...props} tabs={BAR} />)}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bgBase },
      }}>
      {BAR.map((t) => <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title }} />)}
      {/* Send lives in Home's Send sheet now; the page stays for the website's sidebar. */}
      <Tabs.Screen name="send" options={{ href: null, title: 'Send' }} />
    </Tabs>
  );
  // The desktop website keeps its sidebar: no bar, so no room kept for one.
  return desktop ? tabs : <TabBarProvider>{tabs}</TabBarProvider>;
}
