'use client';
// Anyone can publish: requestPublish (computes the encrypted band, makes only the band public)
// -> public decryption of the band via the Zama relayer (with KMS proof) -> finalizePublish (checks the
// proof on chain and posts the band to ERC-8004). If a request is already pending, it is finalized instead.
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { decodeEventLog, type Hex } from 'viem';

import { ADDR, PARAMS } from '@/generated/deployment';
import { bandRange, explainError, isZeroHandle, publicClient, reviewBookAbi, scorePublisherAbi } from '@/lib/chain';
import { StepList, useSteps } from '@/lib/steps';
import { sendCall } from '@/lib/tx';
import { useReady } from '@/lib/useReady';
import { publicDecrypt } from '@/lib/zama';

async function readState(agentId: bigint) {
  const [reviewCount, lastPublished, pending] = await Promise.all([
    publicClient.readContract({ address: ADDR.reviewBook, abi: reviewBookAbi, functionName: 'reviewCount', args: [agentId] }),
    publicClient.readContract({ address: ADDR.scorePublisher, abi: scorePublisherAbi, functionName: 'lastPublishedCount', args: [agentId] }),
    publicClient.readContract({ address: ADDR.scorePublisher, abi: scorePublisherAbi, functionName: 'pendingBandOf', args: [agentId] }),
  ]);
  return { reviewCount: reviewCount as bigint, lastPublished: lastPublished as bigint, pending: pending as Hex };
}

export function PublishPanel({ agentId, version, onDone }: { agentId: bigint; version: number; onDone: () => void }) {
  const { wallet, sdk, blocker } = useReady();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const labels = useMemo(
    () => ['Request publish (computes the encrypted band)', 'Decrypt only the band, publicly, via the Zama relayer', 'Finalize: verify the proof on chain and post to ERC-8004'],
    [],
  );
  const { steps, reset, update, busy } = useSteps(labels);
  const q = useQuery({ queryKey: ['publish', agentId.toString(), version], queryFn: () => readState(agentId) });

  const fresh = q.data ? q.data.reviewCount - q.data.lastPublished : 0n;
  const hasPending = q.data ? !isZeroHandle(q.data.pending) : false;
  const canRun = hasPending || fresh >= PARAMS.publishEvery;

  async function run() {
    if (!wallet || !sdk) return;
    setError(null);
    setResult(null);
    reset();
    let i = 0;
    try {
      update(0, { state: 'working' });
      let handle = (await readState(agentId)).pending;
      if (!isZeroHandle(handle)) {
        update(0, { state: 'skipped', note: 'a request was already pending; finalizing that one' });
      } else {
        const r = await sendCall(wallet, { address: ADDR.scorePublisher, abi: scorePublisherAbi, functionName: 'requestPublish', args: [agentId] }, (hash) => update(0, { hash }));
        handle = (await readState(agentId)).pending;
        update(0, { state: 'done', hash: r.transactionHash });
      }

      i = 1;
      update(1, { state: 'working' });
      const { value, proof } = await publicDecrypt(sdk, handle, (n, why) => update(1, { note: `attempt ${n} not ready yet (${why.slice(0, 80)}); retrying in 15 s` }));
      const band = Number(value);
      update(1, { state: 'done', note: `band = ${band}` });

      i = 2;
      update(2, { state: 'working' });
      const r = await sendCall(
        wallet,
        { address: ADDR.scorePublisher, abi: scorePublisherAbi, functionName: 'finalizePublish', args: [agentId, band, proof] },
        (hash) => update(2, { hash }),
      );
      const names = r.logs
        .filter((l) => l.address.toLowerCase() === ADDR.scorePublisher.toLowerCase())
        .map((l) => {
          try {
            return decodeEventLog({ abi: scorePublisherAbi, data: l.data, topics: l.topics }).eventName;
          } catch {
            return null;
          }
        });
      if (names.includes('InsufficientData')) {
        update(2, { state: 'done', hash: r.transactionHash, note: 'not enough distinct real payers yet: nothing posted' });
        setResult(`Not enough verified customers yet (needs ${PARAMS.minRealReviews} distinct payers of at least ${Number(PARAMS.minPayment) / 1e6} cUSDC).`);
      } else {
        update(2, { state: 'done', hash: r.transactionHash, note: 'posted to the ERC-8004 ReputationRegistry' });
        setResult(`Published band ${band}: ${bandRange(band).text}.`);
      }
      onDone();
    } catch (e) {
      update(i, { state: 'failed' });
      setError(explainError(e));
    }
  }

  return (
    <section>
      <h2>Publish the Earnmark verified band</h2>
      <p>
        Anyone can do this. Only a coarse band (half-star steps) is ever decrypted; individual scores, amounts and weights stay encrypted. A new
        publish needs {PARAMS.publishEvery.toString()} new reviews since the last one.
      </p>
      {q.isPending ? (
        <p>Loading…</p>
      ) : q.isError ? (
        <p>Could not read the publisher: {explainError(q.error)}</p>
      ) : (
        <p>
          Reviews: {q.data.reviewCount.toString()} total, {fresh.toString()} new since the last publish.
          {hasPending ? ' A publish request is pending (step 1 already done).' : ''}
        </p>
      )}
      {blocker ? <p>{blocker}</p> : null}
      <button type="button" onClick={run} disabled={!!blocker || busy || !canRun}>
        {busy ? 'Working… (keep this tab open)' : 'Publish score'}
      </button>
      {!q.isPending && !canRun ? <p>Not enough new reviews to publish yet.</p> : null}
      <StepList steps={steps} />
      {result ? <p>{result}</p> : null}
      {error ? <p>Error: {error}</p> : null}
    </section>
  );
}
