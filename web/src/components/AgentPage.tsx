'use client';
// The app screen for one agent: score, then the journey in order (wallet → test money → pay → review → publish).
// Phase 3 restyle only: same components and wallet flows as Phase 2.
import { useState } from 'react';

import { ADDR, DEMO_AGENT_ID } from '@/generated/deployment';
import { addrUrl } from '@/lib/chain';

import { AgentHeader } from './AgentHeader';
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

export function AgentPage({ agentId }: { agentId: string }) {
  // Bumped after every successful action so every section re-reads the chain.
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);
  const valid = /^\d{1,20}$/.test(agentId);
  const id = valid ? BigInt(agentId) : 0n;

  return (
    <div className={s.app}>
      <Nav base="/" wallet={<ConnectButton />} />
      <main id="main" tabIndex={-1} className={`page ${s.main}`}>
        <p className={s.testnet}>
          <span className={s.testnetDot} aria-hidden="true" /> BNB Smart Chain testnet · test money only
          {valid && id !== DEMO_AGENT_ID ? (
            <>
              {' · '}
              <a href={`/agent/${DEMO_AGENT_ID}`}>Go to the demo agent</a>
            </>
          ) : null}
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
            <Scores agentId={id} version={version} onRefresh={refresh} />
            <ol className={s.journey}>
              <li id="wallet">
                <WalletPanel />
              </li>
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
            </ol>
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
