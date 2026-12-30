'use client';
import { useConnection, useWalletClient } from 'wagmi';

import { CHAIN_ID } from '@/generated/deployment';
import { useZama } from './zama';

/** Everything an action needs. `blocker` is a plain sentence saying what is missing, or null when ready. */
export function useReady() {
  const { address, chainId, isConnected } = useConnection();
  const { data: wallet } = useWalletClient({ chainId: CHAIN_ID });
  const { sdk, error } = useZama();
  let blocker: string | null = null;
  if (!isConnected || !address) blocker = 'Connect your wallet first (see “Wallet” above).';
  else if (chainId !== CHAIN_ID) blocker = 'Switch your wallet to BSC testnet first (see “Wallet” above).';
  else if (error) blocker = error;
  else if (!wallet || !sdk) blocker = 'Starting the encryption library…';
  return { address, wallet, sdk, blocker };
}
