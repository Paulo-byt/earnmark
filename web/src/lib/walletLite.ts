// wagmi without React, for the landing page's Connect button. Loaded on demand (dynamic import) only.
// Uses the same config and storage as the app page's WagmiProvider, so the app page reconnects the same wallet.
import { connect, getConnection, reconnect, watchConnection } from 'wagmi/actions';

import { CHAIN_ID } from '@/generated/deployment';

import { wagmiConfig } from './wagmiConfig';

type OnAddress = (a: `0x${string}` | undefined) => void;

const watch = (onAddress: OnAddress) => watchConnection(wagmiConfig, { onChange: (c) => onAddress(c.address) });

/** Reconnect a wallet connected earlier (if the wallet still allows it). Returns an unsubscribe. */
export async function restore(onAddress: OnAddress) {
  await reconnect(wagmiConfig).catch(() => {});
  onAddress(getConnection(wagmiConfig).address);
  return watch(onAddress);
}

/** Ask the browser wallet to connect, on BSC testnet. Throws if the user rejects. Returns an unsubscribe. */
export async function connectInjected(onAddress: OnAddress) {
  const connector = wagmiConfig.connectors[0];
  await connect(wagmiConfig, { connector, chainId: CHAIN_ID });
  onAddress(getConnection(wagmiConfig).address);
  return watch(onAddress);
}
