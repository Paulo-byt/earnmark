// The one wagmi config, shared by the app page (WagmiProvider) and the landing's lazy Connect button.
// Both keep their connection in localStorage under wagmi's default "wagmi." keys, so a wallet connected on
// one page is reconnected on the other.
import { createConfig, http, injected } from 'wagmi';

import { RPC_URL } from '@/generated/deployment';
import { bscTestnet } from '@/lib/chain';

// MetaMask (or any injected browser wallet, including the MetaMask app's built-in browser on a phone).
export const wagmiConfig = createConfig({
  chains: [bscTestnet],
  connectors: [injected()],
  transports: { [bscTestnet.id]: http(RPC_URL) },
  ssr: true,
});
