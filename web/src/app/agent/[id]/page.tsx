import { AgentPage } from '@/components/AgentPage';

export default async function AgentRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AgentPage agentId={id} />;
}
