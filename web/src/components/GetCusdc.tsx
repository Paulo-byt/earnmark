'use client';
// Test money in one guided flow: USDCMock.mint (public test faucet) -> approve cUSDCMock -> cUSDCMock.wrap.
// Same route as scripts/bsc/token-check.ts, which proved it on testnet.
import { useQuery } from '@tanstack/react-query';
import { useId, useMemo, useState } from 'react';

import { ADDR } from '@/generated/deployment';
import { cusdcAbi, explainError, formatAmount, isZeroHandle, parseAmount, publicClient, usdcAbi } from '@/lib/chain';
import { StepList, callNotes, useSteps } from '@/lib/steps';
import { sendCall } from '@/lib/tx';
import { useReady } from '@/lib/useReady';
import { userDecrypt } from '@/lib/zama';

import s from './app.module.css';
import { WalletPrompts } from './WalletPrompts';

const MAX_MINT = 1_000_000n * 10n ** 6n; // USDCMock caps one mint at 1,000,000 tokens

export function GetCusdc({ version, onDone }: { version: number; onDone: () => void }) {
  const { address, wallet, sdk, blocker } = useReady();
  const [text, setText] = useState('100');
  const [error, setError] = useState<string | null>(null);
  const labels = useMemo(() => ['Mint test USDC', 'Allow cUSDC to take it', 'Wrap into encrypted cUSDC'], []);
  const { steps, reset, update, busy } = useSteps(labels);
  const [decrypted, setDecrypted] = useState<string | null>(null);
  const [decrypting, setDecrypting] = useState(false);
  const [retry, setRetry] = useState(0);
  const inputId = useId();
  const hintId = useId();

  const usdc = useQuery({
    queryKey: ['usdc', address, version],
    enabled: !!address,
    queryFn: () => publicClient.readContract({ address: ADDR.usdcMock, abi: usdcAbi, functionName: 'balanceOf', args: [address!] }),
  });

  const amount = parseAmount(text);
  const invalid = amount === null || amount === 0n ? 'Enter an amount like 100 or 2.5.' : amount > MAX_MINT ? 'At most 1,000,000 per mint.' : null;
  const done = steps.length > 0 && steps.every((x) => x.state === 'done' || x.state === 'skipped');

  async function run() {
    if (!wallet || !address || amount === null) return;
    setError(null);
    setDecrypted(null);
    reset();
    let i = 0;
    try {
      update(0, { state: 'working' });
      const r0 = await sendCall(wallet, { address: ADDR.usdcMock, abi: usdcAbi, functionName: 'mint', args: [address, amount] }, callNotes(update, 0));
      update(0, { state: 'done', hash: r0.transactionHash });

      i = 1;
      update(1, { state: 'working' });
      const allowance = await publicClient.readContract({ address: ADDR.usdcMock, abi: usdcAbi, functionName: 'allowance', args: [address, ADDR.token] });
      if (allowance >= amount) {
        update(1, { state: 'skipped', note: 'already allowed' });
      } else {
        const r1 = await sendCall(wallet, { address: ADDR.usdcMock, abi: usdcAbi, functionName: 'approve', args: [ADDR.token, amount] }, callNotes(update, 1));
        update(1, { state: 'done', hash: r1.transactionHash });
      }

      i = 2;
      update(2, { state: 'working' });
      const r2 = await sendCall(wallet, { address: ADDR.token, abi: cusdcAbi, functionName: 'wrap', args: [address, amount] }, callNotes(update, 2));
      update(2, { state: 'done', hash: r2.transactionHash, note: `${formatAmount(amount)} cUSDC added to your encrypted balance` });
      onDone();
    } catch (e) {
      update(i, { state: 'failed' });
      setError(explainError(e));
    }
  }

  async function decryptBalance() {
    if (!sdk || !address) return;
    setDecrypting(true);
    setDecrypted(null);
    setError(null);
    try {
      const handle = await publicClient.readContract({ address: ADDR.token, abi: cusdcAbi, functionName: 'confidentialBalanceOf', args: [address] });
      if (isZeroHandle(handle)) setDecrypted('0 cUSDC (no encrypted balance yet)');
      else setDecrypted(`${formatAmount((await userDecrypt(sdk, handle, ADDR.token, (n) => setRetry(n))) as bigint)} cUSDC`);
    } catch (e) {
      setError(`Couldn’t decrypt your balance: ${explainError(e)}`);
    } finally {
      setDecrypting(false);
      setRetry(0);
    }
  }

  return (
    <section className={s.panel} aria-labelledby="get-title">
      <div className={s.panelHead}>
        <span className={s.stepNo} aria-hidden="true">
          II
        </span>
        <h2 id="get-title" className={s.h2}>
          Get test cUSDC
        </h2>
      </div>
      <p>
        Mints free test USDC and wraps it into confidential cUSDC (Zama’s cUSDCMock): three wallet confirmations. Public test USDC in your
        wallet: <span className="tnum">{usdc.data !== undefined ? formatAmount(usdc.data) : address ? '…' : '—'}</span>.
      </p>
      {blocker ? <p className={s.msgNote}>{blocker}</p> : null}
      <WalletPrompts
        items={[
          <>
            <strong>Mint</strong>: creates free test USDC in your wallet.
          </>,
          <>
            <strong>Allow</strong>: lets the cUSDC contract take that USDC. Skipped if you’ve already allowed enough.
          </>,
          <>
            <strong>Wrap</strong>: turns it into encrypted cUSDC. From here on, only you can see the amount.
          </>,
        ]}
        note="Each is a normal transaction costing a tiny amount of tBNB, confirmed in a few seconds."
      />
      <div className={s.form}>
        <label htmlFor={inputId} className={s.label}>
          Amount to mint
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
              aria-describedby={invalid ? hintId : undefined}
            />
            <span className={s.unit}>USDC</span>
          </div>
          <button type="button" className="btn btn-primary" onClick={run} disabled={!!blocker || !!invalid || busy}>
            {busy ? 'Working… confirm in your wallet' : `Get ${invalid ? '' : formatAmount(amount!) + ' '}test cUSDC`}
          </button>
        </div>
        {invalid ? (
          <p id={hintId} className={s.fieldError}>
            {invalid}
          </p>
        ) : null}
      </div>
      <StepList steps={steps} />
      {done ? (
        <p className={s.msgOk} role="status">
          Done. Your test cUSDC is sealed in your balance. Next: pay the agent.
        </p>
      ) : null}
      <div className={s.actions}>
        <button type="button" className="btn btn-secondary" onClick={decryptBalance} disabled={!!blocker || decrypting}>
          {decrypting ? 'Decrypting… sign in your wallet (free)' : 'Decrypt my cUSDC balance'}
        </button>
        {decrypted ? (
          <span className={s.private} role="status">
            Your balance: <strong className="tnum">{decrypted}</strong> · only you can see this
          </span>
        ) : null}
      </div>
      {decrypting ? (
        <p className={s.working} role="status">
          {retry
            ? `Zama’s network is still catching up with your last transaction; trying again every 10 s (try ${retry + 1}, up to 2 minutes).`
            : 'Your wallet asks for a free signature (no gas), then Zama’s relayer decrypts your balance for you only. Usually a few seconds.'}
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
