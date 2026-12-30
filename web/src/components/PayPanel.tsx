'use client';
// Pay the agent: encrypt the amount in the browser (bound to cUSDCMock and this wallet), then
// cUSDCMock.confidentialTransferAndCall(ReviewCheckout, amount, proof, abi.encode(agentId)).
// The checkout splits fee/net, pays the agent and the FeeVault, and issues a receipt.
import { useMemo, useState } from 'react';
import { decodeEventLog, encodeAbiParameters } from 'viem';

import { ADDR, PARAMS } from '@/generated/deployment';
import { checkoutAbi, cusdcAbi, explainError, formatAmount, isZeroHandle, parseAmount, payAbi, publicClient } from '@/lib/chain';
import { StepList, useSteps } from '@/lib/steps';
import { sendCall } from '@/lib/tx';
import { useReady } from '@/lib/useReady';
import { encryptOne, userDecrypt } from '@/lib/zama';

export function PayPanel({ agentId, onDone }: { agentId: bigint; onDone: () => void }) {
  const { address, wallet, sdk, blocker } = useReady();
  const [text, setText] = useState('5');
  const [error, setError] = useState<string | null>(null);
  const labels = useMemo(
    () => ['Check your encrypted balance (decrypted for you only)', 'Encrypt the amount in your browser', 'Send the payment', 'Read your receipt'],
    [],
  );
  const { steps, reset, update, busy } = useSteps(labels);

  const amount = parseAmount(text);
  const invalid = amount === null || amount === 0n ? 'Enter an amount like 5 or 0.5.' : amount >= 2n ** 64n ? 'Amount too large.' : null;

  async function run() {
    if (!wallet || !sdk || !address || amount === null) return;
    setError(null);
    reset();
    let i = 0;
    try {
      // 1. A confidential transfer from a short balance silently moves 0 (no revert), which would create a
      //    worthless receipt and waste gas, so check first.
      update(0, { state: 'working' });
      const balHandle = await publicClient.readContract({ address: ADDR.token, abi: cusdcAbi, functionName: 'confidentialBalanceOf', args: [address] });
      const balance = isZeroHandle(balHandle) ? 0n : ((await userDecrypt(sdk, balHandle, ADDR.token)) as bigint);
      if (balance < amount) {
        update(0, { state: 'failed', note: `you have ${formatAmount(balance)} cUSDC` });
        setError(`Your encrypted balance (${formatAmount(balance)} cUSDC) is less than ${formatAmount(amount)} cUSDC. Use “Get test cUSDC” first.`);
        return;
      }
      update(0, { state: 'done', note: `${formatAmount(balance)} cUSDC available` });

      i = 1;
      update(1, { state: 'working', note: 'can take up to a minute on a phone' });
      const t0 = Date.now();
      const enc = await encryptOne(sdk, 'euint64', amount, ADDR.token, address);
      update(1, { state: 'done', note: `took ${((Date.now() - t0) / 1000).toFixed(0)} s` });

      i = 2;
      update(2, { state: 'working' });
      const data = encodeAbiParameters([{ type: 'uint256' }], [agentId]);
      const r = await sendCall(
        wallet,
        { address: ADDR.token, abi: payAbi, functionName: 'confidentialTransferAndCall', args: [ADDR.checkout, enc.handle, enc.inputProof, data] },
        (hash) => update(2, { hash }),
      );
      update(2, { state: 'done', hash: r.transactionHash });

      i = 3;
      update(3, { state: 'working' });
      const paid = r.logs
        .filter((l) => l.address.toLowerCase() === ADDR.checkout.toLowerCase())
        .map((l) => {
          try {
            return decodeEventLog({ abi: checkoutAbi, data: l.data, topics: l.topics });
          } catch {
            return null;
          }
        })
        .find((ev) => ev?.eventName === 'Paid');
      if (!paid || paid.eventName !== 'Paid') throw new Error('The payment went through but no receipt event was found.');
      update(3, { state: 'done', note: `receipt #${(paid.args as { receiptId: bigint }).receiptId} — see “My receipts” below to review` });
      onDone();
    } catch (e) {
      update(i, { state: 'failed' });
      setError(explainError(e));
    }
  }

  return (
    <section>
      <h2>Pay this agent</h2>
      <p>
        The amount is encrypted before it leaves your browser; nobody else can read it. {PARAMS.feeBps / 100}% goes to the FeeVault, the rest to
        the agent. Paying at least {Number(PARAMS.minPayment) / 1e6} cUSDC makes your review count. Each payment gives one receipt = one review.
      </p>
      {blocker ? <p>{blocker}</p> : null}
      <label>
        Amount: <input value={text} onChange={(e) => setText(e.target.value)} disabled={busy} inputMode="decimal" size={12} /> cUSDC
      </label>{' '}
      <button type="button" onClick={run} disabled={!!blocker || !!invalid || busy}>
        {busy ? 'Working…' : `Pay agent ${agentId}`}
      </button>
      {invalid ? <p>{invalid}</p> : null}
      <StepList steps={steps} />
      {error ? <p>Error: {error}</p> : null}
    </section>
  );
}
