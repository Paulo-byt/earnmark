import type { Metadata } from 'next';

import { Landing } from '@/components/landing/Landing';
import { Credits, How, Integrate, Limits, Privacy, TryIt, Why } from '@/components/landing/StaticSections';
import { SCORE_SNAPSHOT } from '@/generated/activity';
import { readScore, type Score } from '@/lib/score';

// The landing page is static; the score is read from the chain at build time and refreshed every 10 minutes,
// so the seal is never empty on first paint. If that read fails, the snapshot from the last activity export
// is used. In the browser the page then reads the chain itself and settles on the live value.
export const revalidate = 600;

// Canonical is the main address (metadataBase), also when the page is opened on the old address.
export const metadata: Metadata = { alternates: { canonical: '/' } };

export default async function Home() {
  let initial: Score;
  try {
    initial = await readScore();
  } catch {
    initial = { ...SCORE_SNAPSHOT };
  }
  return (
    <Landing
      initialScore={initial}
      slots={{ why: <Why />, how: <How />, tryIt: <TryIt />, privacy: <Privacy />, limits: <Limits />, integrate: <Integrate />, credits: <Credits /> }}
    />
  );
}
