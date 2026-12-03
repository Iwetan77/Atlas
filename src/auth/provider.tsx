import { disconnectNotifications } from '@/notifications/device';
// Native (iOS/Android) auth on the Privy Expo SDK. Web uses provider.web.tsx.
import {
  PrivyProvider,
  getAccessToken,
  useEmbeddedEthereumWallet,
  useEmbeddedSolanaWallet,
  useLoginWithEmail,
  useLoginWithOAuth,
  usePrivy,
} from '@privy-io/expo';
import { type ReactNode, useCallback, useEffect, useMemo } from 'react';
import { AppState } from 'react-native';

import { AtlasAuthContext, errorMessage } from '@/auth/context';
import { markSigningOut } from '@/auth/device-session';
import { useEnsureWallets } from '@/auth/ensure-wallets';
import { createWalletReconnect, hasEmbeddedWallet } from '@/auth/wallet-reconnect';
import { useOtpFlow } from '@/auth/otp';
import type { AtlasAuth } from '@/auth/types';
import { privy } from '@/config';
import { privyEvmChains } from '@/signing/chains';

export function AtlasAuthProvider({ children }: { children: ReactNode }) {
  return (
    <PrivyProvider
      appId={privy.appId}
      clientId={privy.clientId}
      supportedChains={privyEvmChains}
      config={{
        embedded: {
          // AuthBridge creates both wallets itself so the two creators can't race.
          ethereum: { createOnLogin: 'off' },
          solana: { createOnLogin: 'off' },
        },
      }}>
      <AuthBridge>{children}</AuthBridge>
    </PrivyProvider>
  );
}

function AuthBridge({ children }: { children: ReactNode }) {
  const { user, isReady, error: privyError, logout } = usePrivy();
  const eth = useEmbeddedEthereumWallet();
  const sol = useEmbeddedSolanaWallet();

  const oauth = useLoginWithOAuth();
  const email = useLoginWithEmail();

  const emailLogin = useOtpFlow(
    useCallback((to) => email.sendCode({ email: to }), [email]),
    useCallback((code, to) => email.loginWithCode({ code, email: to }), [email]),
  );

  // Keep the known address while the wallet's transport reconnects, matching the native signer.
  const solUsable = sol.status === 'connected' || sol.status === 'connecting' || sol.status === 'reconnecting';
  const solanaAddress = solUsable ? (sol.wallets?.[0]?.address ?? null) : null;
  const baseAddress = eth.wallets[0]?.address ?? null;
  const linkedAccounts = user?.linked_accounts ?? [];
  const hasSolanaWallet = !!sol.wallets?.length || hasEmbeddedWallet(linkedAccounts, 'solana');
  const hasEthereumWallet = !!eth.wallets.length || hasEmbeddedWallet(linkedAccounts, 'ethereum');

  // One owner for connection/recovery, rather than one attempt from every signer hook. Privy's
  // first load can fail while Android restores the session; retry its transport without a restart.
  const reconnect = useMemo(() => createWalletReconnect(), []);
  useEffect(() => {
    reconnect.update({
      ready: isReady, userId: user?.id ?? null, status: sol.status,
      hasWallet: hasSolanaWallet, connect: sol.getProvider, recover: sol.recover,
    });
  }, [reconnect, isReady, user?.id, sol, hasSolanaWallet]);
  useEffect(() => () => reconnect.cancel(), [reconnect]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') reconnect.retryNow();
    });
    return () => listener.remove();
  }, [reconnect]);

  const createEth = useCallback(() => eth.create(), [eth]);
  const createSol = useCallback(async () => sol.create?.(), [sol]);
  const walletError = useEnsureWallets(
    isReady && user ? user.id : null,
    !hasEthereumWallet,
    sol.status === 'not-created' && !hasSolanaWallet,
    createEth,
    createSol,
  );

  const value = useMemo<AtlasAuth>(() => {
    const accounts = user?.linked_accounts ?? [];
    return {
      ready: isReady,
      initError: privyError ? errorMessage(privyError) : null,
      authenticated: !!user,
      userId: user?.id ?? null,
      // Privy sends seconds here.
      createdAt: user?.created_at ? (user.created_at < 1e12 ? user.created_at * 1000 : user.created_at) : null,
      email:
        accounts.find((a) => a.type === 'google_oauth')?.email ??
        accounts.find((a) => a.type === 'email')?.address ??
        null,
      wallets: { solana: solanaAddress, base: baseAddress },
      walletsReady: !!solanaAddress && !!baseAddress,
      walletError: solanaAddress && baseAddress ? null : walletError,
      emailLogin,
      loginWithGoogle: async () => {
        await oauth.login({ provider: 'google' });
      },
      googleLoading: oauth.state.status === 'loading',
      googleError: oauth.state.status === 'error' ? errorMessage(oauth.state.error) : null,
      logout: async () => {
        await disconnectNotifications(getAccessToken);
        markSigningOut();
        await logout();
      },
      // The SDK export is stable. A fresh wrapper here restarts every request hook when
      // wallet connection or OAuth state redraws this bridge.
      getAccessToken,
    };
  }, [user, isReady, privyError, solanaAddress, baseAddress, walletError, emailLogin, oauth, logout]);

  return <AtlasAuthContext.Provider value={value}>{children}</AtlasAuthContext.Provider>;
}
