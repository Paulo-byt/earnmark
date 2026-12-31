import type { Metadata } from 'next';

import { AgentPage } from '@/components/AgentPage';
import { WalletProviders } from '@/components/WalletProviders';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Agent ${id} · Earnmark`,
    description: `Pay ERC-8004 agent ${id} in confidential cUSDC, leave a sealed review, and see its Earnmark verified band.`,
    alternates: { canonical: `/agent/${encodeURIComponent(id)}` },
  };
}

export default async function AgentRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <WalletProviders>
      <AgentPage agentId={id} />
    </WalletProviders>
  );
}
