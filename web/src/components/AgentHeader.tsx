'use client';
import { useQuery } from '@tanstack/react-query';

import { ADDR, DEMO_AGENT_NAME } from '@/generated/deployment';
import { addrUrl, explainError, identityAbi, publicClient } from '@/lib/chain';

import s from './app.module.css';

type Registration = { name?: string; description?: string };

function decodeRegistration(uri: string): Registration | null {
  const m = /^data:application\/json;base64,(.+)$/.exec(uri);
  if (!m) return null;
  try {
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)))) as Registration;
  } catch {
    return null;
  }
}

export function AgentHeader({ agentId }: { agentId: bigint }) {
  const q = useQuery({
    queryKey: ['agent', agentId.toString()],
    queryFn: async () => {
      const [owner, uri] = await Promise.all([
        publicClient.readContract({ address: ADDR.identityRegistry, abi: identityAbi, functionName: 'ownerOf', args: [agentId] }),
        publicClient.readContract({ address: ADDR.identityRegistry, abi: identityAbi, functionName: 'tokenURI', args: [agentId] }),
      ]);
      return { owner, uri, reg: decodeRegistration(uri) };
    },
    retry: 1,
  });

  return (
    <header className={s.agentHead}>
      <p className={s.kicker}>ERC-8004 agent #{agentId.toString()}</p>
      {q.isPending ? (
        <>
          <h1 className={s.h1}>
            <span className={s.skel} aria-hidden="true">{DEMO_AGENT_NAME}</span>
          </h1>
          <p className={s.agentDesc}>
            <span className={s.skel} aria-hidden="true">A demo momentum-trading agent used to show verified-spend reviews on BNB testnet.</span>
          </p>
          <p className={s.agentOwner} aria-hidden="true">
            <span className={s.skel}>Owner 0x000000…000000 ↗</span>
          </p>
        </>
      ) : q.isError ? (
        <>
          <h1 className={s.h1}>Agent {agentId.toString()}</h1>
          <p className={s.msgError} role="alert">
            Couldn’t read this agent from the ERC-8004 Identity Registry: {explainError(q.error)}{' '}
            <button type="button" className="btn btn-quiet" onClick={() => q.refetch()}>
              Try again
            </button>
          </p>
        </>
      ) : (
        <>
          <h1 className={s.h1}>{q.data.reg?.name ?? 'Unnamed agent'}</h1>
          <p className={s.agentDesc}>{q.data.reg?.description ?? (q.data.reg ? '' : `Registration file: ${q.data.uri.slice(0, 120)}`)}</p>
          <p className={s.agentOwner}>
            Owner{' '}
            <a className="tnum" href={addrUrl(q.data.owner)} target="_blank" rel="noreferrer">
              {q.data.owner.slice(0, 8)}…{q.data.owner.slice(-6)}
              <span className="sr-only"> on BscScan (opens in a new tab)</span> ↗
            </a>
          </p>
        </>
      )}
    </header>
  );
}
