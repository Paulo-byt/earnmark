'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { WagmiProvider, createConfig, http, injected } from 'wagmi';

import { RPC_URL } from '@/generated/deployment';
import { bscTestnet } from '@/lib/chain';
import { ZamaSdkProvider } from '@/lib/zama';

// MetaMask (or any injected browser wallet, including the MetaMask app's built-in browser on a phone).
const wagmiConfig = createConfig({
  chains: [bscTestnet],
  connectors: [injected()],
  transports: { [bscTestnet.id]: http(RPC_URL) },
  ssr: true,
});

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <ZamaSdkProvider>{children}</ZamaSdkProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
