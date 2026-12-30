'use client';
import { useEffect, useState } from 'react';
import { formatEther } from 'viem';
import { useBalance, useConnect, useConnection, useDisconnect, useSwitchChain } from 'wagmi';

import { CHAIN_ID } from '@/generated/deployment';
import { addrUrl, explainError } from '@/lib/chain';
import { useZama } from '@/lib/zama';

const FAUCET = 'https://www.bnbchain.org/en/testnet-faucet';

export function WalletPanel() {
  const { address, chainId, isConnected, isConnecting, isReconnecting } = useConnection();
  const { connect, connectors, isPending: connecting, error: connectError } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: switching, error: switchError } = useSwitchChain();
  const balance = useBalance({ address, chainId: CHAIN_ID, query: { enabled: !!address, refetchInterval: 15_000 } });
  const { sdk, error: sdkError } = useZama();
  // window.ethereum only exists in the browser: check after mounting to keep server and client HTML equal.
  const [hasWallet, setHasWallet] = useState<boolean | null>(null);
  useEffect(() => setHasWallet(typeof window !== 'undefined' && 'ethereum' in window), []);

  return (
    <section>
      <h2>Wallet</h2>
      {!isConnected ? (
        <>
          {hasWallet === false ? (
            <p>
              No browser wallet found. Install MetaMask, or on a phone open this page inside the MetaMask app’s browser.
            </p>
          ) : null}
          <button
            type="button"
            disabled={connecting || isConnecting || isReconnecting || hasWallet === false}
            onClick={() => connectors[0] && connect({ connector: connectors[0], chainId: CHAIN_ID })}
          >
            {connecting || isConnecting || isReconnecting ? 'Connecting… (check your wallet)' : 'Connect MetaMask'}
          </button>
          {connectError ? <p>Could not connect: {explainError(connectError)}</p> : null}
        </>
      ) : (
        <>
          <p>
            Connected:{' '}
            <a href={addrUrl(address!)} target="_blank" rel="noreferrer">
              {address}
            </a>{' '}
            <button type="button" onClick={() => disconnect()}>
              Disconnect
            </button>
          </p>
          {chainId !== CHAIN_ID ? (
            <p>
              Your wallet is on network {chainId}. This app runs on BNB Smart Chain testnet (chain {CHAIN_ID}).{' '}
              <button type="button" disabled={switching} onClick={() => switchChain({ chainId: CHAIN_ID })}>
                {switching ? 'Switching… (check your wallet)' : 'Switch to BSC testnet'}
              </button>
              {switchError ? <> Could not switch: {explainError(switchError)}</> : null}
            </p>
          ) : (
            <>
              <p>
                Network: BNB Smart Chain testnet. Gas balance:{' '}
                {balance.data ? `${Number(formatEther(balance.data.value)).toFixed(5)} tBNB` : 'loading…'}
                {balance.data && balance.data.value === 0n ? (
                  <>
                    {' '}
                    — you need a little tBNB for gas. Get it free from the{' '}
                    <a href={FAUCET} target="_blank" rel="noreferrer">
                      BNB testnet faucet
                    </a>
                    .
                  </>
                ) : null}
              </p>
              <p>Encryption library: {sdkError ? sdkError : sdk ? 'ready' : 'starting…'}</p>
            </>
          )}
        </>
      )}
    </section>
  );
}
