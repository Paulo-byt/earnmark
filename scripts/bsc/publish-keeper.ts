// Publishes the demo agent's verified-spend band from the command line, exactly like the app's button:
//   requestPublish (if nothing is pending) -> public decryption of the band via the Zama relayer (KMS proof)
//   -> finalizePublish (proof checked on chain, band posted to ERC-8004).
// If the request would revert (e.g. NotEnoughNewReviews) the simulation says so and nothing is sent.
//
//   npm run bsc:publish -- s1          # label for the eval record; prints the batch, sends nothing
//   npm run bsc:publish -- s1 --yes
import { type Hex, decodeEventLog } from 'viem';

import { Abort, DRY_RUN, loadAccount, loadDeployments, main, preflight, publicClient, readArtifact, sendCall } from '../lib/chain.js';
import { budgetLine, loadEval, measuredGas, printSnapshot, saveEval, snapshot } from '../lib/evalState.js';
import { makeSdk, publicDecrypt } from '../lib/zama.js';

const isZero = (h: Hex) => /^0x0*$/.test(h);

await main(async () => {
  const label = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'manual';
  const d = loadDeployments();
  const s = loadEval();
  const save = () => saveEval(s);
  const agentId = BigInt(s.agentId);
  const pub = d.product!.contracts.ScorePublisher!.address;
  const pubAbi = readArtifact('ScorePublisher.sol', 'ScorePublisher').abi;
  const deployer = loadAccount();
  const me = deployer.address;

  const pending = (await publicClient.readContract({ address: pub, abi: pubAbi, functionName: 'pendingBandOf', args: [agentId] })) as Hex;
  let requestGas = 0n;
  if (isZero(pending)) {
    try {
      await publicClient.simulateContract({ address: pub, abi: pubAbi, functionName: 'requestPublish', args: [agentId], account: me });
      requestGas = await publicClient.estimateContractGas({ address: pub, abi: pubAbi, functionName: 'requestPublish', args: [agentId], account: me });
    } catch (e) {
      throw new Abort(`requestPublish would revert, nothing sent: ${(e as { shortMessage?: string }).shortMessage ?? (e as Error).message}`);
    }
  }
  const fin = measuredGas(s, 'finalizePublish', 700_000n);
  await preflight(me, [
    { name: 'ScorePublisher.requestPublish', gas: requestGas, note: requestGas === 0n ? 'already pending, skipped' : 'on-chain estimate' },
    { name: 'ScorePublisher.finalizePublish', gas: fin.gas, note: fin.note },
  ]);
  console.log((await budgetLine(me)).text);
  if (DRY_RUN) {
    console.log('\nNot sent. Re-run with --yes after approval.');
    return;
  }

  const rec = { label } as (typeof s.publishes)[number];
  s.publishes.push(rec);
  save();
  const sdk = makeSdk(deployer);
  try {
    let handle = pending;
    if (isZero(handle)) {
      const r = await sendCall(s, `${label}: requestPublish`, deployer, { address: pub, abi: pubAbi, functionName: 'requestPublish', args: [agentId] }, save);
      rec.requestTx = r.transactionHash;
      handle = (await publicClient.readContract({ address: pub, abi: pubAbi, functionName: 'pendingBandOf', args: [agentId] })) as Hex;
    }
    rec.handle = handle;
    save();
    console.log(`  band handle ${handle}; public decryption via the relayer ...`);
    const { value, proof } = await publicDecrypt(sdk, handle);
    rec.band = Number(value);
    save();
    console.log(`  band = ${rec.band}`);

    // Scenario 6, forged proof (simulation only, while a real request is pending): a different band with the
    // real proof, and the real band with a tampered proof, must both be rejected by FHE.checkSignatures.
    const forged: { name: string; got: string; pass: boolean }[] = [];
    const tampered = `${proof.slice(0, -4)}${proof.slice(-4) === 'ffff' ? '0000' : 'ffff'}` as Hex;
    for (const [name, band, pf] of [
      [`claimed band ${(rec.band + 1) % 10} with the real proof`, (rec.band + 1) % 10, proof],
      ['real band with a tampered proof', rec.band, tampered],
    ] as const) {
      let got = 'NOT REJECTED';
      try {
        await publicClient.simulateContract({ address: pub, abi: pubAbi, functionName: 'finalizePublish', args: [agentId, band, pf], account: me });
      } catch (e) {
        got = ((e as { shortMessage?: string }).shortMessage ?? String(e)).split('\n').slice(0, 2).join(' ');
      }
      forged.push({ name, got, pass: got !== 'NOT REJECTED' });
      console.log(`  forged-proof check (simulated): ${name}: ${got === 'NOT REJECTED' ? 'NOT REJECTED' : `rejected (${got.slice(0, 140)})`}`);
    }
    (rec as { forgedChecks?: unknown }).forgedChecks = forged;
    save();
    if (forged.some((f) => !f.pass)) throw new Abort('a forged proof was NOT rejected in simulation; not finalizing.');

    const r = await sendCall(s, `${label}: finalizePublish`, deployer, { address: pub, abi: pubAbi, functionName: 'finalizePublish', args: [agentId, rec.band, proof] }, save);
    rec.finalizeTx = r.transactionHash;
    for (const l of r.logs.filter((x) => x.address.toLowerCase() === pub.toLowerCase())) {
      try {
        const ev = decodeEventLog({ abi: pubAbi, data: l.data, topics: l.topics });
        if (ev.eventName === 'BandPublished' || ev.eventName === 'InsufficientData') rec.outcome = ev.eventName;
      } catch {
        /* not ours */
      }
    }
    save();
    console.log(`  outcome: ${rec.outcome}`);
  } finally {
    sdk.terminate();
  }
  const snap = await snapshot(`after publish ${label}`);
  s.snapshots.push(snap);
  save();
  printSnapshot(snap);
  console.log((await budgetLine(me)).text);
});
