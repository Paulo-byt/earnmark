'use client';
// The nav's Connect button on the app page, inside WagmiProvider.
import { useEffect, useState } from 'react';
import { useConnect, useConnection } from 'wagmi';

import { CHAIN_ID } from '@/generated/deployment';

import { ConnectedLink, ConnectView } from './LazyConnect';
import { APP_HREF } from './Site';

export function ConnectButton() {
  const { address, isConnected } = useConnection();
  const { connect, connectors, isPending } = useConnect();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (mounted && isConnected && address) return <ConnectedLink address={address} />;
  return (
    <ConnectView
      pending={isPending}
      onClick={() => {
        // No browser wallet: the app page explains how to get one.
        if (mounted && 'ethereum' in window && connectors[0]) connect({ connector: connectors[0], chainId: CHAIN_ID });
        else window.location.href = APP_HREF;
      }}
    />
  );
}
