'use client';
// Lists the connected wallet's receipts (reads every receipt with one multicall and keeps this payer's),
// decrypts amounts for the payer only, and submits one encrypted 1-5 star review per unused receipt.
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import type { Address, Hex } from 'viem';

import { ADDR } from '@/generated/deployment';
import { checkoutAbi, explainError, formatAmount, isZeroHandle, publicClient, reviewBookAbi } from '@/lib/chain';
import { StepList, useSteps } from '@/lib/steps';
import { sendCall } from '@/lib/tx';
import { useReady } from '@/lib/useReady';
import { encryptOne, userDecrypt } from '@/lib/zama';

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
    <section>
      <h2>My receipts</h2>
      {!address ? (
        <p>Connect your wallet to see your receipts.</p>
      ) : q.isPending ? (
        <p>Loading your receipts…</p>
      ) : q.isError ? (
        <p>Could not read receipts: {explainError(q.error)}</p>
      ) : q.data.length === 0 ? (
        <p>No receipts yet. Pay the agent above to get one.</p>
      ) : (
        <>
          {blocker ? <p>{blocker}</p> : null}
          <table border={1} cellPadding={6}>
            <thead>
              <tr>
                <th>Receipt</th>
                <th>Agent</th>
                <th>Amount (encrypted)</th>
                <th>Review</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((r) => (
                <ReceiptRow key={r.id.toString()} r={r} pageAgent={agentId} onDone={onDone} />
              ))}
            </tbody>
          </table>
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

  async function decryptAmount() {
    if (!sdk) return;
    setError(null);
    setWork('Decrypting… (sign the request in your wallet; free)');
    try {
      setAmount(`${formatAmount((await userDecrypt(sdk, r.amount, ADDR.checkout)) as bigint)} cUSDC`);
    } catch (e) {
      setError(explainError(e));
    } finally {
      setWork(null);
    }
  }

  async function decryptScore() {
    if (!sdk) return;
    setError(null);
    setWork('Decrypting…');
    try {
      const handle = (await publicClient.readContract({ address: ADDR.reviewBook, abi: reviewBookAbi, functionName: 'scoreOf', args: [r.id] })) as Hex;
      if (isZeroHandle(handle)) setScore('no score stored');
      else setScore(`${(await userDecrypt(sdk, handle, ADDR.reviewBook)).toString()} stars`);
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
      update(0, { state: 'working' });
      const enc = await encryptOne(sdk, 'euint8', BigInt(stars), ADDR.reviewBook, address);
      update(0, { state: 'done' });
      i = 1;
      update(1, { state: 'working' });
      const rc = await sendCall(
        wallet,
        { address: ADDR.reviewBook, abi: reviewBookAbi, functionName: 'submitReview', args: [r.agentId, r.id, enc.handle, enc.inputProof] },
        (hash) => update(1, { hash }),
      );
      update(1, { state: 'done', hash: rc.transactionHash, note: 'review counted' });
      onDone();
    } catch (e) {
      update(i, { state: 'failed' });
      setError(explainError(e));
    }
  }

  return (
    <tr>
      <td>#{r.id.toString()}</td>
      <td>{r.agentId.toString()}</td>
      <td>
        {amount ?? (
          <button type="button" onClick={decryptAmount} disabled={!!blocker || !!work}>
            Decrypt
          </button>
        )}
      </td>
      <td>
        {r.used ? (
          <>
            Used for a review.{' '}
            {score ?? (
              <button type="button" onClick={decryptScore} disabled={!!blocker || !!work}>
                Decrypt my score
              </button>
            )}
          </>
        ) : r.agentId !== pageAgent ? (
          <>Unused (for agent {r.agentId.toString()}: review it on that agent’s page).</>
        ) : (
          <>
            <label>
              Stars:{' '}
              <select value={stars} onChange={(e) => setStars(e.target.value)} disabled={busy}>
                {[5, 4, 3, 2, 1].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>{' '}
            <button type="button" onClick={submit} disabled={!!blocker || busy}>
              {busy ? 'Working…' : 'Submit encrypted review'}
            </button>
            <StepList steps={steps} />
          </>
        )}
        {work ? <div>{work}</div> : null}
        {error ? <div>Error: {error}</div> : null}
      </td>
    </tr>
  );
}
