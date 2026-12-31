'use client';
import { useState } from 'react';

import { ADDR, DEMO_AGENT_ID } from '@/generated/deployment';
import { addrUrl } from '@/lib/chain';

import { AgentHeader } from './AgentHeader';
import { GetCusdc } from './GetCusdc';
import { PayPanel } from './PayPanel';
import { PublishPanel } from './PublishPanel';
import { Receipts } from './Receipts';
import { Scores } from './Scores';
import { WalletPanel } from './WalletPanel';

export function AgentPage({ agentId }: { agentId: string }) {
  // Bumped after every successful action so every section re-reads the chain.
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);

  if (!/^\d{1,20}$/.test(agentId)) return <p>“{agentId}” is not an agent id. Agent ids are whole numbers.</p>;
  const id = BigInt(agentId);

  return (
    <main>
      <p>
        <strong>Earnmark</strong> — only paying customers leave a mark. BNB Smart Chain testnet. Test money only.{' '}
        {id !== DEMO_AGENT_ID ? <a href="/">Go to the demo agent</a> : null}
      </p>
      <AgentHeader agentId={id} />
      <Scores agentId={id} version={version} onRefresh={refresh} />
      <hr />
      <WalletPanel />
      <hr />
      <GetCusdc version={version} onDone={refresh} />
      <hr />
      <PayPanel agentId={id} onDone={refresh} />
      <hr />
      <Receipts agentId={id} version={version} onDone={refresh} />
      <hr />
      <PublishPanel agentId={id} version={version} onDone={refresh} />
      <hr />
      <h2>Contracts</h2>
      <ul>
        {Object.entries(ADDR).map(([k, v]) => (
          <li key={k}>
            {k}:{' '}
            <a href={addrUrl(v)} target="_blank" rel="noreferrer">
              {v}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
