'use client';
import { useQuery } from '@tanstack/react-query';

import { ADDR } from '@/generated/deployment';
import { addrUrl, explainError, identityAbi, publicClient } from '@/lib/chain';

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

  if (q.isPending) return <h1>Agent {agentId.toString()} (loading…)</h1>;
  if (q.isError)
    return (
      <>
        <h1>Agent {agentId.toString()}</h1>
        <p>Could not read this agent from the ERC-8004 IdentityRegistry: {explainError(q.error)}</p>
      </>
    );
  return (
    <>
      <h1>
        {q.data.reg?.name ?? '(no name)'} — ERC-8004 agent {agentId.toString()}
      </h1>
      <p>{q.data.reg?.description ?? (q.data.reg ? '' : `Registration file: ${q.data.uri.slice(0, 120)}`)}</p>
      <p>
        Owner:{' '}
        <a href={addrUrl(q.data.owner)} target="_blank" rel="noreferrer">
          {q.data.owner}
        </a>
      </p>
    </>
  );
}
