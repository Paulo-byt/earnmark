'use client';
// Pay the agent: encrypt the amount in the browser (bound to cUSDCMock and this wallet), then
// cUSDCMock.confidentialTransferAndCall(ReviewCheckout, amount, proof, abi.encode(agentId)).
// The checkout splits fee/net, pays the agent and the FeeVault, and issues a receipt.
import { useId, useMemo, useState } from 'react';
import { decodeEventLog, encodeAbiParameters } from 'viem';

import { ADDR, PARAMS } from '@/generated/deployment';
import { checkoutAbi, cusdcAbi, explainError, formatAmount, isZeroHandle, parseAmount, payAbi, publicClient } from '@/lib/chain';
import { StepList, callNotes, useSteps } from '@/lib/steps';
import { sendCall } from '@/lib/tx';
import { useReady } from '@/lib/useReady';
import { encryptOne, userDecrypt } from '@/lib/zama';

import s from './app.module.css';
import { WalletPrompts } from './WalletPrompts';

export function PayPanel({ agentId, onDone }: { agentId: bigint; onDone: () => void }) {
  const { address, wallet, sdk, blocker } = useReady();
  const [text, setText] = useState('5');
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const labels = useMemo(
    () => ['Check your encrypted balance (decrypted for you only)', 'Encrypt the amount in your browser', 'Send the payment', 'Read your receipt'],
    [],
  );
  const { steps, reset, update, busy } = useSteps(labels);
  const inputId = useId();
  const hintId = useId();

  const amount = parseAmount(text);
  const invalid = amount === null || amount === 0n ? 'Enter an amount like 5 or 0.5.' : amount >= 2n ** 64n ? 'Amount too large.' : null;
  const fee = amount && !invalid ? (amount * BigInt(PARAMS.feeBps)) / 10_000n : 0n;
  const belowMin = amount !== null && !invalid && amount < PARAMS.minPayment;

  async function run() {
    if (!wallet || !sdk || !address || amount === null) return;
    setError(null);
    setReceipt(null);
    reset();
    let i = 0;
    try {
      // 1. A confidential transfer from a short balance silently moves 0 (no revert), which would create a
      //    worthless receipt and waste gas, so check first.
      update(0, { state: 'working', note: 'sign the free decryption request in your wallet (no gas)' });
      const balHandle = await publicClient.readContract({ address: ADDR.token, abi: cusdcAbi, functionName: 'confidentialBalanceOf', args: [address] });
      const balance = isZeroHandle(balHandle) ? 0n : ((await userDecrypt(sdk, balHandle, ADDR.token, (n) => update(0, { note: `Zama’s network is still catching up; trying again every 10 s (try ${n + 1}, up to 2 minutes)` }))) as bigint);
      if (balance < amount) {
        update(0, { state: 'failed', note: `you have ${formatAmount(balance)} cUSDC` });
        setError(`Your encrypted balance (${formatAmount(balance)} cUSDC) is less than ${formatAmount(amount)} cUSDC. Get test cUSDC in step II first.`);
        return;
      }
      update(0, { state: 'done', note: `${formatAmount(balance)} cUSDC available` });

      i = 1;
      update(1, { state: 'working', note: 'runs in your browser, no wallet prompt: a few seconds on a laptop, up to a minute on a phone' });
      const t0 = Date.now();
      const enc = await encryptOne(sdk, 'euint64', amount, ADDR.token, address);
      update(1, { state: 'done', note: `took ${((Date.now() - t0) / 1000).toFixed(0)} s` });

      i = 2;
      update(2, { state: 'working' });
      const data = encodeAbiParameters([{ type: 'uint256' }], [agentId]);
      const r = await sendCall(
        wallet,
        { address: ADDR.token, abi: payAbi, functionName: 'confidentialTransferAndCall', args: [ADDR.checkout, enc.handle, enc.inputProof, data] },
        callNotes(update, 2),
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
      const id = (paid.args as { receiptId: bigint }).receiptId.toString();
      update(3, { state: 'done', note: `receipt #${id}` });
      setReceipt(id);
      onDone();
    } catch (e) {
      update(i, { state: 'failed' });
      setError(explainError(e));
    }
  }

  return (
    <section className={s.panel} aria-labelledby="pay-title">
      <div className={s.panelHead}>
        <span className={s.stepNo} aria-hidden="true">
          III
        </span>
        <h2 id="pay-title" className={s.h2}>
          Pay this agent
        </h2>
      </div>
      <p>
        The amount is encrypted before it leaves your browser; nobody else can read it. Each payment gives you one receipt, and one receipt
        is one review.
      </p>
      {blocker ? <p className={s.msgNote}>{blocker}</p> : null}
      <WalletPrompts
        items={[
          <>
            <strong>A free signature</strong> (no gas): lets Zama’s relayer decrypt your balance for you, to check you have enough. Asked
            once per session.
          </>,
          <>
            <strong>The payment</strong>: one transaction. Your browser encrypts the amount first, so the wallet shows no number.
          </>,
        ]}
        note="Then your receipt appears in step IV. One receipt is one review."
      />
      <div className={s.form}>
        <label htmlFor={inputId} className={s.label}>
          Amount to pay
        </label>
        <div className={s.inputRow}>
          <div className={s.inputWrap}>
            <input
              id={inputId}
              className={s.input}
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={busy}
              inputMode="decimal"
              aria-invalid={!!invalid}
              aria-describedby={invalid ? hintId : `${hintId}-sum`}
            />
            <span className={s.unit}>cUSDC</span>
          </div>
          <button type="button" className="btn btn-primary" onClick={run} disabled={!!blocker || !!invalid || busy}>
            {busy ? 'Working… keep this tab open' : invalid ? 'Pay' : `Pay ${formatAmount(amount!)}\u00a0cUSDC`}
          </button>
        </div>
        {invalid ? (
          <p id={hintId} className={s.fieldError}>
            {invalid}
          </p>
        ) : (
          // TR-2: what you entered is what gets sent, with the split, before you confirm.
          <ul id={`${hintId}-sum`} className={s.summary}>
            <li>
              <span>You pay agent #{agentId.toString()}</span>
              <span className="tnum">{formatAmount(amount!)}&nbsp;cUSDC</span>
            </li>
            <li>
              <span>FeeVault ({PARAMS.feeBps / 100}%)</span>
              <span className="tnum">about {formatAmount(fee)}&nbsp;cUSDC</span>
            </li>
            <li>
              <span>Agent receives</span>
              <span className="tnum">about {formatAmount(amount! - fee)}&nbsp;cUSDC</span>
            </li>
            <li>
              <span>Seen on-chain</span>
              <span>●●●● (sealed)</span>
            </li>
          </ul>
        )}
        {belowMin ? (
          <p className={s.msgNote}>
            Below {Number(PARAMS.minPayment) / 1e6} cUSDC your review still counts in the average, but your payment won’t count toward the{' '}
            {PARAMS.minRealReviews} distinct payers a band needs.
          </p>
        ) : null}
      </div>
      <StepList steps={steps} />
      {receipt ? (
        <p className={`${s.msgOk} ${s.celebrate}`} role="status">
          Paid. Receipt #{receipt} is yours: review it in step IV.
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
