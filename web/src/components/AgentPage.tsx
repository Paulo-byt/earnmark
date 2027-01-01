'use client';
// The app screen for one agent: score, then the journey in order (wallet → test money → pay → review → publish).
// Phase 3 restyle: same components and wallet flows as Phase 2. Until a wallet is connected on BSC testnet, steps II-V
// show as one-line rows (they can't be used yet); once it is, the full panels appear, exactly as before.
import { useState } from 'react';
import { useConnection } from 'wagmi';

import { ADDR, CHAIN_ID, DEMO_AGENT_ID, DEMO_AGENT_NAME, STRESS_AGENT_ID } from '@/generated/deployment';
import { addrUrl } from '@/lib/chain';

import { AgentHeader } from './AgentHeader';
import { ProofFeed } from './landing/Sections';
import { GetCusdc } from './GetCusdc';
import { PayPanel } from './PayPanel';
import { PublishPanel } from './PublishPanel';
import { Receipts } from './Receipts';
import { Scores } from './Scores';
import { ConnectButton } from './site/ConnectButton';
import { Footer, Nav } from './site/Site';
import s from './app.module.css';
import { WalletPanel } from './WalletPanel';

const CONTRACTS: [string, string][] = [
  ['ReviewCheckout', ADDR.checkout],
  ['ReviewBook', ADDR.reviewBook],
  ['ScorePublisher', ADDR.scorePublisher],
  ['FeeVault', ADDR.feeVault],
  ['cUSDC (Zama cUSDCMock)', ADDR.token],
  ['ERC-8004 Identity Registry', ADDR.identityRegistry],
  ['ERC-8004 Reputation Registry', ADDR.reputationRegistry],
];

const LOCKED: [string, string, string][] = [
  ['get', 'II', 'Get test cUSDC'],
  ['pay', 'III', 'Pay this agent'],
  ['receipts', 'IV', 'Review with your receipt'],
  ['publish', 'V', 'Publish the verified band'],
];

// The app's own navigation: back to the overview, and the places on this page.
const APP_LINKS = [
  { href: '/', label: '← Overview' },
  { href: '#scores-title', label: 'Score' },
  { href: '#wallet', label: 'Steps' },
  { href: '#contracts-title', label: 'Contracts' },
];

export function AgentPage({ agentId }: { agentId: string }) {
  // Bumped after every successful action so every section re-reads the chain.
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);
  const valid = /^\d{1,20}$/.test(agentId);
  const id = valid ? BigInt(agentId) : 0n;
  const { status, chainId } = useConnection();
  const unlocked = status === 'connected' && chainId === CHAIN_ID;

  return (
    <div className={s.app}>
      <Nav base="/" links={APP_LINKS} wallet={<ConnectButton />} />
      <main id="main" tabIndex={-1} className={`page ${s.main}`}>
        <p className={s.testnet}>
          <span className={s.testnetLabel}>
            <span className={s.testnetDot} aria-hidden="true" />
            BSC testnet · test money only
          </span>
          {valid && id !== DEMO_AGENT_ID ? <a href={`/agent/${DEMO_AGENT_ID}`}>Go to the demo agent</a> : null}
        </p>
        {!valid ? (
          <section className={s.panel}>
            <h1 className={s.h1}>That isn’t an agent id</h1>
            <p>“{agentId}” is not an ERC-8004 agent id. Agent ids are whole numbers.</p>
            <p>
              <a className="btn btn-primary" href={`/agent/${DEMO_AGENT_ID}`}>
                Open the demo agent
              </a>
            </p>
          </section>
        ) : (
          <>
            <AgentHeader agentId={id} />
            {id === STRESS_AGENT_ID ? (
              <p className={s.agentNote}>
                <strong>Stress-tested agent.</strong> This agent went through Earnmark’s full evaluation: a 20-wallet Sybil flood, a whale
                paying 60× the cap and a wash-trading test, so its scores carry those tests (
                <a href="https://github.com/Paulo-byt/earnmark/blob/main/docs/eval/results.md" target="_blank" rel="noreferrer">
                  results<span className="sr-only"> on GitHub (opens in a new tab)</span> ↗
                </a>
                ). The clean demo story is on <a href={`/agent/${DEMO_AGENT_ID}`}>{DEMO_AGENT_NAME}</a>.
              </p>
            ) : id === DEMO_AGENT_ID ? (
              <p className={s.agentNote}>
                Demo agent: it does no real work, and its customers are demo wallets run by the Earnmark author. Your own payment and review
                here are real testnet transactions.
              </p>
            ) : null}            <div className={s.workspace}>
              <aside className={s.side} aria-label="Scores">
                <Scores agentId={id} version={version} onRefresh={refresh} />
              </aside>
              <div className={s.stepsCol}>
                <ol className={s.journey}>
                  <li id="wallet">
                    <WalletPanel />
                  </li>
                  {unlocked ? (
                    <>
                      <li id="get">
                        <GetCusdc version={version} onDone={refresh} />
                      </li>
                      <li id="pay">
                        <PayPanel agentId={id} onDone={refresh} />
                      </li>
                      <li id="receipts">
                        <Receipts agentId={id} version={version} onDone={refresh} />
                      </li>
                      <li id="publish">
                        <PublishPanel agentId={id} version={version} onDone={refresh} />
                      </li>
                    </>
                  ) : (
                    LOCKED.map(([key, no, title]) => (
                      <li key={key} id={key} className={s.lockedRow}>
                        <span className={s.stepNo} aria-hidden="true">
                          {no}
                        </span>
                        <div className={s.lockedText}>
                          <h2 className={s.lockedTitle}>
                            <span className="sr-only">Step {no}: </span>
                            {title}
                          </h2>
                          <span className={s.lockedState}>After step I</span>
                        </div>
                      </li>
                    ))
                  )}
                </ol>
              </div>
            </div>
            {id === DEMO_AGENT_ID ? (
              <section className={s.activity} aria-label="On-chain activity for this agent">
                <ProofFeed />
              </section>
            ) : null}
            <section className={s.contracts} aria-labelledby="contracts-title">
              <h2 id="contracts-title">Contracts on BSC testnet</h2>
              <ul>
                {CONTRACTS.map(([k, v]) => (
                  <li key={k}>
                    <span>{k}</span>
                    <a className="tnum" href={addrUrl(v)} target="_blank" rel="noreferrer">
                      {v.slice(0, 8)}…{v.slice(-6)}
                      <span className="sr-only"> on BscScan (opens in a new tab)</span> ↗
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}