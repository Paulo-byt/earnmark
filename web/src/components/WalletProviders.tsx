'use client';
// Wallet and FHE providers for the app page. They sit inside the root QueryClientProvider (app/providers.tsx),
// which wagmi's hooks use.
import type { ReactNode } from 'react';
import { WagmiProvider } from 'wagmi';

import { wagmiConfig } from '@/lib/wagmiConfig';
import { ZamaSdkProvider } from '@/lib/zama';

export function WalletProviders({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={wagmiConfig}>
      <ZamaSdkProvider>{children}</ZamaSdkProvider>
    </WagmiProvider>
  );
}
