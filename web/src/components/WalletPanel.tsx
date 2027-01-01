'use client';
import { useEffect, useState } from 'react';
import { formatEther } from 'viem';
import { useBalance, useConnect, useConnection, useDisconnect, useSwitchChain } from 'wagmi';

import { CHAIN_ID } from '@/generated/deployment';
import { addrUrl, explainError } from '@/lib/chain';
import { FAUCET_BOT, FAUCET_BOT_URL, FAUCET_URL, JOURNEY_TBNB, faucetBotMessage } from '@/lib/copy';
import { useZama } from '@/lib/zama';

import s from './app.module.css';

/** How to get free tBNB, for someone who has none. The bot needs no mainnet BNB; the web faucet does. */
function GetTestBnb({ address, balance }: { address: string; balance: number }) {
  const [copied, setCopied] = useState(false);
  const message = faucetBotMessage(address);
  return (
    <div className={`${s.msgNote} ${s.faucet}`} role="status">
      <p>
        {balance === 0 ? 'Your wallet has no tBNB yet.' : `Your wallet has ${balance.toFixed(5)} tBNB.`} You need a little test BNB (tBNB) for gas: a
        full try uses about {JOURNEY_TBNB}. It’s free:
      </p>
      <ul>
        <li>
          <strong>No BNB on mainnet?</strong> Send BNB Chain’s official Telegram bot{' '}
          <a href={FAUCET_BOT_URL} target="_blank" rel="noreferrer">
            {FAUCET_BOT}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>{' '}
          this message: <code>{message}</code>{' '}
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() =>
              navigator.clipboard?.writeText(message).then(
                () => setCopied(true),
                () => setCopied(false),
              )
            }
          >
            {copied ? 'Copied' : 'Copy message'}
          </button>
          . It replies with a transaction hash.
        </li>
        <li>
          <strong>Have 0.002 BNB on BSC mainnet in this address?</strong> Use the{' '}
          <a href={FAUCET_URL} target="_blank" rel="noreferrer">
            BNB Chain testnet faucet<span className="sr-only"> (opens in a new tab)</span>
          </a>{' '}
          (up to 0.3 tBNB a day).
        </li>
      </ul>
      <p>Your balance above refreshes every 15 seconds.</p>
    </div>
  );
}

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
            <p>
              Use MetaMask (or any browser wallet) on BNB Smart Chain testnet. Connecting only shares your address: it costs nothing and
              sends nothing. New here? <a href="/#try">The 5-minute guide</a> walks you through it.
            </p>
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
                Your wallet is on another network (chain {chainId}). Earnmark runs on BNB Smart Chain testnet (chain {CHAIN_ID}). Your wallet
                will ask to switch (or to add the network first, if it doesn’t know it yet). Both are free.
              </p>
              <button type="button" className="btn btn-primary" disabled={switching} onClick={() => switchChain({ chainId: CHAIN_ID })}>
                {switching ? 'Switching… check your wallet' : 'Switch to BSC testnet'}
              </button>
              {switchError ? <p>Couldn’t switch: {explainError(switchError)}</p> : null}
            </div>
          ) : null}
          {ready && balance.data && Number(formatEther(balance.data.value)) < JOURNEY_TBNB ? (
            <GetTestBnb address={address!} balance={Number(formatEther(balance.data.value))} />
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
