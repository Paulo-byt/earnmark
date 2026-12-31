'use client';
import { useEffect, useState } from 'react';
import { formatEther } from 'viem';
import { useBalance, useConnect, useConnection, useDisconnect, useSwitchChain } from 'wagmi';

import { CHAIN_ID } from '@/generated/deployment';
import { addrUrl, explainError } from '@/lib/chain';
import { useZama } from '@/lib/zama';

import s from './app.module.css';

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
  const busy = connecting || isConnecting || isReconnecting;
  const ready = isConnected && chainId === CHAIN_ID;

  return (
    <section className={s.panel} aria-labelledby="wallet-title" data-done={ready || undefined}>
      <div className={s.panelHead}>
        <span className={s.stepNo} aria-hidden="true">
          I
        </span>
        <h2 id="wallet-title" className={s.h2}>
          Connect your wallet
        </h2>
      </div>
      {!isConnected ? (
        <>
          {/* The no-wallet state swaps text and button in place (same size), so the page below doesn't jump. */}
          {hasWallet === false ? (
            <p role="status">No browser wallet found in this browser. Install MetaMask, or on a phone open this page inside the MetaMask app’s browser.</p>
          ) : (
            <p>Use MetaMask (or any browser wallet) on BNB Smart Chain testnet. Nothing is sent until you confirm in your wallet.</p>
          )}
          <div className={s.actions}>
            {hasWallet === false ? (
              <a className="btn btn-primary" href="https://metamask.io/download/" target="_blank" rel="noreferrer">
                Get MetaMask<span className="sr-only"> (opens in a new tab)</span> ↗
              </a>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => connectors[0] && connect({ connector: connectors[0], chainId: CHAIN_ID })}
              >
                {busy ? 'Connecting… check your wallet' : 'Connect MetaMask'}
              </button>
            )}
          </div>
          {connectError ? (
            <p className={s.msgError} role="alert">
              Couldn’t connect: {explainError(connectError)}
            </p>
          ) : null}
        </>
      ) : (
        <>
          <dl className={s.facts}>
            <div>
              <dt>Account</dt>
              <dd>
                <a className="tnum" href={addrUrl(address!)} target="_blank" rel="noreferrer">
                  {address!.slice(0, 8)}…{address!.slice(-6)}
                  <span className="sr-only"> on BscScan (opens in a new tab)</span> ↗
                </a>
              </dd>
            </div>
            <div>
              <dt>Network</dt>
              <dd>{chainId === CHAIN_ID ? 'BSC testnet' : `Chain ${chainId}`}</dd>
            </div>
            {ready ? (
              <>
                <div>
                  <dt>Gas (tBNB)</dt>
                  <dd className="tnum">{balance.data ? Number(formatEther(balance.data.value)).toFixed(5) : <span className={s.skel} aria-hidden="true">0.00000</span>}</dd>
                </div>
                <div>
                  <dt>Encryption</dt>
                  <dd>{sdkError ? 'failed to start' : sdk ? 'ready' : 'starting…'}</dd>
                </div>
              </>
            ) : null}
          </dl>
          {chainId !== CHAIN_ID ? (
            <div className={s.msgWarn} role="alert">
              <p>
                Your wallet is on another network (chain {chainId}). Earnmark runs on BNB Smart Chain testnet (chain {CHAIN_ID}).
              </p>
              <button type="button" className="btn btn-primary" disabled={switching} onClick={() => switchChain({ chainId: CHAIN_ID })}>
                {switching ? 'Switching… check your wallet' : 'Switch to BSC testnet'}
              </button>
              {switchError ? <p>Couldn’t switch: {explainError(switchError)}</p> : null}
            </div>
          ) : null}
          {ready && balance.data && balance.data.value === 0n ? (
            <p className={s.msgNote}>
              You need a little tBNB to pay for gas. Get it free from the{' '}
              <a href={FAUCET} target="_blank" rel="noreferrer">
                BNB testnet faucet
              </a>
              , then come back.
            </p>
          ) : null}
          {sdkError ? (
            <p className={s.msgError} role="alert">
              {sdkError}
            </p>
          ) : null}
          <div className={s.actions}>
            <button type="button" className="btn btn-quiet" onClick={() => disconnect()}>
              Disconnect
            </button>
          </div>
        </>
      )}
    </section>
  );
}
