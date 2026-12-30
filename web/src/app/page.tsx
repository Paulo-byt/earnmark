import { AgentPage } from '@/components/AgentPage';
import { DEMO_AGENT_ID } from '@/generated/deployment';

export default function Home() {
  return <AgentPage agentId={DEMO_AGENT_ID.toString()} />;
}
