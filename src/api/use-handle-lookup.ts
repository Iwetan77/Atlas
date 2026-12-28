import { useEffect, useState } from 'react';

import type { Recipient } from '@/api/contract';
import { resolveHandle } from '@/api/send';
import { errorMessage, useAtlasAuth } from '@/auth/context';

export type HandleLookup =
  | { state: 'idle' | 'looking' }
  | { state: 'found'; recipient: Recipient }
  | { state: 'none' | 'error'; message: string };

// Who a handle belongs to, asked once typing pauses. Null while there's no handle to look up.
export function useHandleLookup(handle: string | null): HandleLookup {
  const { getAccessToken } = useAtlasAuth();
  // The last answer, tagged with the handle it's for. Anything newer is still being looked up.
  const [answer, setAnswer] = useState<{ handle: string; lookup: HandleLookup } | null>(null);
  useEffect(() => {
    if (!handle) return;
    let live = true;
    const id = setTimeout(async () => {
      let next: HandleLookup;
      try {
        const found = await resolveHandle(getAccessToken, handle);
        next = found ? { state: 'found', recipient: found } : { state: 'none', message: `No one on Atlas is @${handle}` };
      } catch (e) {
        next = { state: 'error', message: errorMessage(e) };
      }
      if (live) setAnswer({ handle, lookup: next });
    }, 400);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [handle, getAccessToken]);
  if (!handle) return IDLE;
  return answer?.handle === handle ? answer.lookup : LOOKING;
}

const IDLE: HandleLookup = { state: 'idle' };
const LOOKING: HandleLookup = { state: 'looking' };
