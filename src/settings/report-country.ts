import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { enginePost } from '@/api/client';
import { useAtlasAuth } from '@/auth/context';
import { useSettings } from '@/settings/context';

// Tells Atlas which country this person picked in Settings, so HQ can see where people use it.
// Sent once per person and country; a failure is tried again next time the app opens.
export function useReportCountry() {
  const { authenticated, userId, getAccessToken } = useAtlasAuth();
  const { country } = useSettings();
  useEffect(() => {
    if (!authenticated || !userId || !country) return;
    const key = `atlas.country.sent.v1:${userId}`;
    let active = true;
    void (async () => {
      if ((await AsyncStorage.getItem(key)) === country) return;
      try {
        await enginePost('/v1/me/country', await getAccessToken(), { country });
        if (active) await AsyncStorage.setItem(key, country);
      } catch { /* the next launch tries again */ }
    })();
    return () => { active = false; };
  }, [authenticated, userId, country, getAccessToken]);
}
