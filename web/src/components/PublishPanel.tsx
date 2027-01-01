'use client';
// Anyone can publish: requestPublish (computes the encrypted band, makes only the band public)
// -> public decryption of the band via the Zama relayer (with KMS proof) -> finalizePublish (checks the
// proof on chain and posts the band to ERC-8004). If a request is already pending, it is finalized instead.
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { decodeEventLog, type Hex } from 'viem';

import { ADDR, PARAMS } from '@/generated/deployment';
import { bandRange, explainError, isZeroHandle, publicClient, reviewBookAbi, scorePublisherAbi } from '@/lib/chain';
import { StepList, callNotes, useSteps } from '@/lib/steps';
import { sendCall } from '@/lib/tx';
import { useReady } from '@/lib/useReady';
import { publicDecrypt } from '@/lib/zama';

import s from './app.module.css';
import { WalletPrompts } from './WalletPrompts';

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
  const need = PARAMS.publishEvery - fresh;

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
        const r = await sendCall(wallet, { address: ADDR.scorePublisher, abi: scorePublisherAbi, functionName: 'requestPublish', args: [agentId] }, callNotes(update, 0));
        handle = (await readState(agentId)).pending;
        update(0, { state: 'done', hash: r.transactionHash });
      }

      i = 1;
      update(1, { state: 'working', note: 'no wallet prompt: Zama’s network decrypts only the band (usually under a minute, up to 5)' });
      const { value, proof } = await publicDecrypt(sdk, handle, (n) =>
        update(1, { note: `not ready yet; asking again every 15 s (try ${n + 1}, up to 5 minutes). Keep this tab open.` }),
      );
      const band = Number(value);
      update(1, { state: 'done', note: `band = ${band}` });

      i = 2;
      update(2, { state: 'working' });
      const r = await sendCall(
        wallet,
        { address: ADDR.scorePublisher, abi: scorePublisherAbi, functionName: 'finalizePublish', args: [agentId, band, proof] },
        callNotes(update, 2),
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
        setResult(`Published: ${bandRange(band).text}. The seal now shows it.`);
      }
      onDone();
    } catch (e) {
      update(i, { state: 'failed' });
      setError(explainError(e));
    }
  }

  return (
    <section className={s.panel} aria-labelledby="publish-title">
      <div className={s.panelHead}>
        <span className={s.stepNo} aria-hidden="true">
          V
        </span>
        <h2 id="publish-title" className={s.h2}>
          Publish the verified band
        </h2>
      </div>
      <p>
        Anyone can do this. Only the half-star band is ever decrypted; each score, amount and weight stays sealed. A new publish needs{' '}
        {PARAMS.publishEvery.toString()} new reviews since the last one.
      </p>
      {q.isPending ? (
        <p className={s.meter} aria-hidden="true">
          <span className={s.skel}>00 reviews · 0 new since the last publish</span>
        </p>
      ) : q.isError ? (
        <p className={s.msgError} role="alert">
          Couldn’t read the publisher: {explainError(q.error)}{' '}
          <button type="button" className="btn btn-quiet" onClick={() => q.refetch()}>
            Try again
          </button>
        </p>
      ) : (
        <div className={s.meter}>
          <p>
            <span className="tnum">{q.data.reviewCount.toString()}</span> reviews ·{' '}
            <span className="tnum">{fresh.toString()}</span> new since the last publish
            {hasPending ? ' · a request is pending (step 1 already done)' : ''}
          </p>
          <div
            className={s.meterBar}
            role="progressbar"
            aria-label="New reviews toward the next publish"
            aria-valuemin={0}
            aria-valuemax={Number(PARAMS.publishEvery)}
            aria-valuenow={Math.min(Number(fresh), Number(PARAMS.publishEvery))}
          >
            <span style={{ transform: `scaleX(${Math.min(1, Number(fresh) / Number(PARAMS.publishEvery))})` }} />
          </div>
        </div>
      )}
      {blocker ? <p className={s.msgNote}>{blocker}</p> : null}
      <WalletPrompts
        title="Publishing asks your wallet twice:"
        items={[
          <>
            <strong>Request</strong>: the contract computes the new band, still encrypted, and marks only the band for decryption.
          </>,
          <>
            <strong>Finalize</strong>: after Zama’s network returns the band with a proof (usually under a minute, up to 5), the contract
            checks the proof and posts the band to the ERC-8004 registry.
          </>,
        ]}
        note="The band changes only if the spend-weighted average of all reviews lands in a different half-star step."
      />
      <div className={s.actions}>
        <button type="button" className="btn btn-primary" onClick={run} disabled={!!blocker || busy || !canRun}>
          {busy ? 'Working… keep this tab open' : 'Publish band'}
        </button>
        {!q.isPending && !q.isError && !canRun ? (
          <span className={s.hint}>
            {need.toString()} more review{need === 1n ? '' : 's'} needed first.
          </span>
        ) : null}
      </div>
      <StepList steps={steps} />
      {result ? (
        <p className={`${s.msgOk} ${s.celebrate}`} role="status">
          {result}
        </p>
      ) : null}
      {error ? (
        <p className={s.msgError} role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
