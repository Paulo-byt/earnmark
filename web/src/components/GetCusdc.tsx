'use client';
// Test money in one guided flow: USDCMock.mint (public test faucet) -> approve cUSDCMock -> cUSDCMock.wrap.
// Same route as scripts/bsc/token-check.ts, which proved it on testnet.
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { ADDR } from '@/generated/deployment';
import { cusdcAbi, explainError, formatAmount, isZeroHandle, parseAmount, publicClient, usdcAbi } from '@/lib/chain';
import { StepList, useSteps } from '@/lib/steps';
import { sendCall } from '@/lib/tx';
import { useReady } from '@/lib/useReady';
import { userDecrypt } from '@/lib/zama';

const MAX_MINT = 1_000_000n * 10n ** 6n; // USDCMock caps one mint at 1,000,000 tokens

export function GetCusdc({ version, onDone }: { version: number; onDone: () => void }) {
  const { address, wallet, sdk, blocker } = useReady();
  const [text, setText] = useState('100');
  const [error, setError] = useState<string | null>(null);
  const labels = useMemo(() => ['Mint test USDC', 'Allow cUSDC to take it', 'Wrap into encrypted cUSDC'], []);
  const { steps, reset, update, busy } = useSteps(labels);
  const [decrypted, setDecrypted] = useState<string | null>(null);
  const [decrypting, setDecrypting] = useState(false);

  const usdc = useQuery({
    queryKey: ['usdc', address, version],
    enabled: !!address,
    queryFn: () => publicClient.readContract({ address: ADDR.usdcMock, abi: usdcAbi, functionName: 'balanceOf', args: [address!] }),
  });

  const amount = parseAmount(text);
  const invalid = amount === null || amount === 0n ? 'Enter an amount like 100 or 2.5.' : amount > MAX_MINT ? 'At most 1,000,000 per mint.' : null;

  async function run() {
    if (!wallet || !address || amount === null) return;
    setError(null);
    setDecrypted(null);
    reset();
    let i = 0;
    try {
      update(0, { state: 'working' });
      const r0 = await sendCall(wallet, { address: ADDR.usdcMock, abi: usdcAbi, functionName: 'mint', args: [address, amount] }, (hash) => update(0, { hash }));
      update(0, { state: 'done', hash: r0.transactionHash });

      i = 1;
      update(1, { state: 'working' });
      const allowance = await publicClient.readContract({ address: ADDR.usdcMock, abi: usdcAbi, functionName: 'allowance', args: [address, ADDR.token] });
      if (allowance >= amount) {
        update(1, { state: 'skipped', note: 'already allowed' });
      } else {
        const r1 = await sendCall(wallet, { address: ADDR.usdcMock, abi: usdcAbi, functionName: 'approve', args: [ADDR.token, amount] }, (hash) => update(1, { hash }));
        update(1, { state: 'done', hash: r1.transactionHash });
      }

      i = 2;
      update(2, { state: 'working' });
      const r2 = await sendCall(wallet, { address: ADDR.token, abi: cusdcAbi, functionName: 'wrap', args: [address, amount] }, (hash) => update(2, { hash }));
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
      else setDecrypted(`${formatAmount((await userDecrypt(sdk, handle, ADDR.token)) as bigint)} cUSDC`);
    } catch (e) {
      setError(`Could not decrypt your balance: ${explainError(e)}`);
    } finally {
      setDecrypting(false);
    }
  }

  return (
    <section>
      <h2>Get test cUSDC</h2>
      <p>
        Mints free test USDC and wraps it into confidential cUSDC (Zama’s cUSDCMock). Three wallet confirmations. Your public test USDC
        balance: {usdc.data !== undefined ? formatAmount(usdc.data) : address ? 'loading…' : '—'}.
      </p>
      {blocker ? <p>{blocker}</p> : null}
      <label>
        Amount:{' '}
        <input value={text} onChange={(e) => setText(e.target.value)} disabled={busy} inputMode="decimal" size={12} /> USDC
      </label>{' '}
      <button type="button" onClick={run} disabled={!!blocker || !!invalid || busy}>
        {busy ? 'Working… (confirm in your wallet)' : 'Get test cUSDC'}
      </button>
      {invalid ? <p>{invalid}</p> : null}
      <StepList steps={steps} />
      <p>
        <button type="button" onClick={decryptBalance} disabled={!!blocker || decrypting}>
          {decrypting ? 'Decrypting… (sign the request in your wallet; free)' : 'Decrypt my cUSDC balance'}
        </button>{' '}
        {decrypted ? `Your balance: ${decrypted} (only you can see this)` : null}
      </p>
      {error ? <p>Error: {error}</p> : null}
    </section>
  );
}
