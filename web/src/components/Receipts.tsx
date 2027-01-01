'use client';
// Lists the connected wallet's receipts (reads every receipt with one multicall and keeps this payer's),
// decrypts amounts for the payer only, and submits one encrypted 1-5 star review per unused receipt.
import { useQuery } from '@tanstack/react-query';
import { useId, useMemo, useState } from 'react';
import type { Address, Hex } from 'viem';

import { ADDR, PARAMS } from '@/generated/deployment';
import { checkoutAbi, explainError, formatAmount, isZeroHandle, publicClient, reviewBookAbi } from '@/lib/chain';
import { SEALED_AMOUNT } from '@/lib/copy';
import { StepList, callNotes, useSteps } from '@/lib/steps';
import { sendCall } from '@/lib/tx';
import { useReady } from '@/lib/useReady';
import { encryptOne, userDecrypt } from '@/lib/zama';

import s from './app.module.css';

type Receipt = { id: bigint; agentId: bigint; amount: Hex; used: boolean };

async function loadReceipts(payer: Address): Promise<Receipt[]> {
  const count = (await publicClient.readContract({ address: ADDR.checkout, abi: checkoutAbi, functionName: 'receiptCount' })) as bigint;
  if (count === 0n) return [];
  const ids = Array.from({ length: Number(count) }, (_, k) => BigInt(k + 1));
  const rows = await publicClient.multicall({
    contracts: ids.map((id) => ({ address: ADDR.checkout, abi: checkoutAbi, functionName: 'getReceipt', args: [id] }) as const),
    allowFailure: false,
  });
  return rows
    .map((r, k) => {
      const [p, agentId, amount, used] = r as unknown as [Address, bigint, Hex, boolean];
      return { payer: p, id: ids[k], agentId, amount, used };
    })
    .filter((r) => r.payer.toLowerCase() === payer.toLowerCase())
    .reverse();
}

export function Receipts({ agentId, version, onDone }: { agentId: bigint; version: number; onDone: () => void }) {
  const { address, blocker } = useReady();
  const q = useQuery({ queryKey: ['receipts', address, version], enabled: !!address, queryFn: () => loadReceipts(address!) });

  return (
    <section className={s.panel} aria-labelledby="receipts-title" aria-busy={!!address && q.isPending}>
      <div className={s.panelHead}>
        <span className={s.stepNo} aria-hidden="true">
          IV
        </span>
        <h2 id="receipts-title" className={s.h2}>
          Review with your receipt
        </h2>
      </div>
      <p>
        Your stars are encrypted in your browser before they’re sent. Nobody, including the agent, sees them; they only move the sealed
        band.
      </p>
      {!address ? (
        <p className={s.empty}>Connect your wallet to see your receipts.</p>
      ) : q.isPending ? (
        <ul className={s.receipts} aria-hidden="true">
          <li className={s.receipt}>
            <span className={s.skel}>Receipt #00 · agent 0000</span>
          </li>
        </ul>
      ) : q.isError ? (
        <p className={s.msgError} role="alert">
          Couldn’t read your receipts: {explainError(q.error)}{' '}
          <button type="button" className="btn btn-quiet" onClick={() => q.refetch()}>
            Try again
          </button>
        </p>
      ) : q.data.length === 0 ? (
        <p className={s.empty}>No receipts yet. Pay the agent in step III to get one: one payment, one review.</p>
      ) : (
        <>
          {blocker ? <p className={s.msgNote}>{blocker}</p> : null}
          <ul className={s.receipts}>
            {q.data.map((r) => (
              <ReceiptRow key={r.id.toString()} r={r} pageAgent={agentId} onDone={onDone} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function ReceiptRow({ r, pageAgent, onDone }: { r: Receipt; pageAgent: bigint; onDone: () => void }) {
  const { address, wallet, sdk, blocker } = useReady();
  const [amount, setAmount] = useState<string | null>(null);
  const [score, setScore] = useState<string | null>(null);
  const [stars, setStars] = useState('5');
  const [work, setWork] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const labels = useMemo(() => ['Encrypt your stars in your browser', 'Submit the review'], []);
  const { steps, reset, update, busy } = useSteps(labels);
  const groupId = useId();
  const done = steps.length > 0 && steps.every((x) => x.state === 'done');
  const onRetry = (n: number) =>
    setWork(`Zama’s network is still catching up with your last transaction; trying again every 10 s (try ${n + 1}, up to 2 minutes).`);

  async function decryptAmount() {
    if (!sdk) return;
    setError(null);
    setWork('Decrypting… sign the request in your wallet (free)');
    try {
      setAmount(`${formatAmount((await userDecrypt(sdk, r.amount, ADDR.checkout, onRetry)) as bigint)} cUSDC`);
    } catch (e) {
      setError(explainError(e));
    } finally {
      setWork(null);
    }
  }

  async function decryptScore() {
    if (!sdk) return;
    setError(null);
    setWork('Decrypting… sign the request in your wallet (free)');
    try {
      const handle = (await publicClient.readContract({ address: ADDR.reviewBook, abi: reviewBookAbi, functionName: 'scoreOf', args: [r.id] })) as Hex;
      if (isZeroHandle(handle)) setScore('no score stored');
      else setScore(`${(await userDecrypt(sdk, handle, ADDR.reviewBook, onRetry)).toString()} stars`);
    } catch (e) {
      setError(explainError(e));
    } finally {
      setWork(null);
    }
  }

  async function submit() {
    if (!wallet || !sdk || !address) return;
    setError(null);
    reset();
    let i = 0;
    try {
      update(0, { state: 'working', note: 'runs in your browser, no wallet prompt: often 10–30 s on a laptop, longer on a phone' });
      const enc = await encryptOne(sdk, 'euint8', BigInt(stars), ADDR.reviewBook, address);
      update(0, { state: 'done' });
      i = 1;
      update(1, { state: 'working' });
      const rc = await sendCall(
        wallet,
        { address: ADDR.reviewBook, abi: reviewBookAbi, functionName: 'submitReview', args: [r.agentId, r.id, enc.handle, enc.inputProof] },
        callNotes(update, 1),
      );
      update(1, { state: 'done', hash: rc.transactionHash, note: 'review counted' });
      onDone();
    } catch (e) {
      update(i, { state: 'failed' });
      setError(explainError(e));
    }
  }

  return (
    <li className={s.receipt} data-used={r.used || undefined}>
      <div className={s.receiptHead}>
        <span className={s.receiptId}>Receipt #{r.id.toString()}</span>
        <span className={s.receiptMeta}>agent {r.agentId.toString()}</span>
        <span className={s.receiptAmount}>
          {amount ? (
            <span className={s.private}>
              <strong className="tnum">{amount}</strong> · only you
            </span>
          ) : (
            <>
              <span className="tnum" aria-label="Amount sealed">
                {SEALED_AMOUNT}
              </span>
              <button type="button" className="btn btn-quiet" onClick={decryptAmount} disabled={!!blocker || !!work}>
                Decrypt<span className="sr-only"> amount of receipt {r.id.toString()}</span>
              </button>
            </>
          )}
        </span>
      </div>
      {/* After a review the list re-reads the chain and this receipt comes back as used; keep the form (with its
          confirmation and the note on when the band changes) until the page is reloaded. */}
      {r.used && !done ? (
        <p className={s.receiptState}>
          <span className={s.badgeDone}>Reviewed</span>
          {score ? (
            <span className={s.private}>
              Your score: <strong>{score}</strong> · only you
            </span>
          ) : (
            <button type="button" className="btn btn-quiet" onClick={decryptScore} disabled={!!blocker || !!work}>
              Decrypt my score
            </button>
          )}
        </p>
      ) : r.agentId !== pageAgent ? (
        <p className={s.receiptState}>
          Unused. It’s for agent {r.agentId.toString()}:{' '}
          <a href={`/agent/${r.agentId.toString()}#receipts`}>review it on that agent’s page</a>.
        </p>
      ) : (
        <div className={s.reviewForm}>
          <fieldset className={s.stars} disabled={busy || done}>
            <legend id={groupId}>Your rating (encrypted before it’s sent)</legend>
            <div className={s.starRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className={s.star} data-on={Number(stars) >= n || undefined}>
                  <input type="radio" name={`stars-${r.id.toString()}`} value={n} checked={stars === String(n)} onChange={() => setStars(String(n))} />
                  <span aria-hidden="true">★</span>
                  <span className="sr-only">
                    {n} star{n > 1 ? 's' : ''}
                  </span>
                </label>
              ))}
              <span className={s.starCount} aria-hidden="true">
                {stars} / 5
              </span>
            </div>
          </fieldset>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={!!blocker || busy || done}>
            {busy ? 'Working… confirm in your wallet' : done ? 'Review sent' : 'Send sealed review'}
          </button>
          {!done && !busy ? <p className={s.hint}>Your browser encrypts your stars, then your wallet asks you to confirm one transaction.</p> : null}
          <StepList steps={steps} />
          {done ? (
            <p className={`${s.msgOk} ${s.celebrate}`} role="status">
              Review counted. It stays sealed and shows only through the band. The band is re-published after every{' '}
              {PARAMS.publishEvery.toString()} new reviews (step V), and it moves only if the spend-weighted average crosses a half-star line.
            </p>
          ) : null}
        </div>
      )}
      {work ? (
        <p className={s.working} role="status">
          {work}
        </p>
      ) : null}
      {error ? (
        <p className={s.msgError} role="alert">
          {error}
        </p>
      ) : null}
    </li>
  );
}
