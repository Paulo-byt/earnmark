// Scenarios 6 and 7 of the testnet evaluation. Sends NO transactions.
//
// 6. Rule breaking, by simulation only (eth_call against BSC testnet): each attempt must be rejected with
//    its specific error. (The forged-proof attempt needs a pending publish, so publish-keeper.ts simulates
//    it just before a real finalize and records it there.)
// 7. Privacy: an outsider and the agent owner (= deployer) ask the Zama relayer to user-decrypt a review
//    score, the review weights and the FeeVault balance. Each must be refused. A positive control (the
//    reviewer decrypting their own score) shows the refusals come from the ACL, not from a broken setup.
//
//   npm run bsc:eval-checks
import { BaseError, ContractFunctionRevertedError, type Hex, parseAbi } from 'viem';
import type { PrivateKeyAccount } from 'viem/accounts';

import { ADDRESSES } from '../lib/config.js';
import { loadAccount, loadDeployments, main, publicClient, readArtifact } from '../lib/chain.js';
import { loadEval, saveEval } from '../lib/evalState.js';
import { wallet } from '../lib/wallets.js';
import { encryptU8, makeSdk } from '../lib/zama.js';

type RuleCheck = { name: string; caller: string; call: string; expected: string; got: string; pass: boolean };
type PrivacyCheck = { who: string; target: string; handle: Hex; expected: 'refused' | 'allowed'; got: string; pass: boolean };

function errorName(e: unknown): string {
  if (e instanceof BaseError) {
    const r = e.walk((x) => x instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
    if (r?.data?.errorName) return `${r.data.errorName}(${(r.data.args ?? []).map(String).join(', ')})`;
    if (r?.reason) return `reason: ${r.reason}`;
    return e.shortMessage.split('\n')[0];
  }
  return String((e as Error)?.message ?? e).split('\n')[0];
}

await main(async () => {
  const d = loadDeployments();
  const s = loadEval();
  const agentId = BigInt(s.agentId);
  const c = d.product!.contracts;
  const book = c.ReviewBook!.address;
  const checkout = c.ReviewCheckout!.address;
  const pub = c.ScorePublisher!.address;
  // Receipt errors are raised inside ReviewCheckout and bubble up through ReviewBook: decode with both.
  const bookAbi = [
    ...readArtifact('ReviewBook.sol', 'ReviewBook').abi,
    ...readArtifact('ReviewCheckout.sol', 'ReviewCheckout').abi.filter((x) => x.type === 'error'),
  ];
  const pubAbi = readArtifact('ScorePublisher.sol', 'ScorePublisher').abi;
  const deployer = loadAccount();
  const outsider = wallet('outsider'); // never funded, never paid
  const ada = s.customers['s1-ada'];
  const bo = s.customers['s1-bo'];
  if (!ada?.payments[0].receiptId || !bo?.payments[0].receiptId) throw new Error('run scenario 1 first');
  const adaReceipt = BigInt(ada.payments[0].receiptId);
  const tokenCheckReceipt = BigInt(d.tokenCheck!.receiptId); // the deployer's unused receipt for agent 3523

  const sdk = makeSdk(deployer);
  const rules: RuleCheck[] = [];
  const privacy: PrivacyCheck[] = [];
  try {
    // ---- 6. rule breaking (simulation only) ---------------------------------------------------------
    const review = async (name: string, who: PrivateKeyAccount, whoName: string, agent: bigint, receipt: bigint, expected: string) => {
      const enc = await encryptU8(sdk, 5, book, who.address);
      let got = 'NOT REJECTED';
      try {
        await publicClient.simulateContract({ address: book, abi: bookAbi, functionName: 'submitReview', args: [agent, receipt, enc.handle, enc.inputProof], account: who.address });
      } catch (e) {
        got = errorName(e);
      }
      rules.push({ name, caller: whoName, call: `submitReview(agent ${agent}, receipt ${receipt})`, expected, got, pass: got.startsWith(expected) });
      console.log(`  ${got.startsWith(expected) ? 'PASS' : 'FAIL'}  ${name}: ${got}`);
    };
    console.log('Scenario 6: rule breaking, simulated with eth_call (nothing sent)');
    await review('Reused receipt', wallet('s1-ada'), 's1-ada', agentId, adaReceipt, 'ReceiptAlreadyUsed');
    await review("Someone else's receipt", wallet('s1-bo'), 's1-bo', agentId, adaReceipt, 'NotReceiptPayer');
    await review('No payment (receipt that does not exist)', outsider, 'outsider', agentId, 999_999n, 'UnknownReceipt');
    await review('Wrong agent (receipt paid agent 3523)', deployer, 'deployer', agentId, tokenCheckReceipt, 'WrongAgent');

    let early = 'NOT REJECTED';
    try {
      await publicClient.simulateContract({ address: pub, abi: pubAbi, functionName: 'requestPublish', args: [agentId], account: outsider.address });
    } catch (e) {
      early = errorName(e);
    }
    rules.push({ name: 'Early publish (no new reviews since the last publish)', caller: 'outsider', call: `requestPublish(${agentId})`, expected: 'NotEnoughNewReviews', got: early, pass: early.startsWith('NotEnoughNewReviews') });
    console.log(`  ${early.startsWith('NotEnoughNewReviews') ? 'PASS' : 'FAIL'}  Early publish: ${early}`);

    let noPending = 'NOT REJECTED';
    try {
      await publicClient.simulateContract({ address: pub, abi: pubAbi, functionName: 'finalizePublish', args: [agentId, 9, '0x1234'], account: outsider.address });
    } catch (e) {
      noPending = errorName(e);
    }
    rules.push({ name: 'Finalize with a made-up band and proof, nothing pending', caller: 'outsider', call: `finalizePublish(${agentId}, 9, 0x1234)`, expected: 'NoPendingPublish', got: noPending, pass: noPending.startsWith('NoPendingPublish') });
    console.log(`  ${noPending.startsWith('NoPendingPublish') ? 'PASS' : 'FAIL'}  Finalize without a request: ${noPending}`);

    // ---- 7. privacy via the relayer ------------------------------------------------------------------
    console.log('\nScenario 7: user-decryption attempts via the Zama relayer (signatures only, no gas)');
    const read = (address: `0x${string}`, abi: readonly unknown[], functionName: string, args: readonly unknown[]) =>
      publicClient.readContract({ address, abi, functionName, args } as never) as Promise<Hex>;
    const targets: { target: string; handle: Hex; contract: `0x${string}` }[] = [
      { target: `review score of receipt #${adaReceipt} (s1-ada, 4 stars)`, handle: await read(book, bookAbi, 'scoreOf', [adaReceipt]), contract: book },
      { target: 'total review weight of the agent', handle: await read(book, bookAbi, 'totalWeightOf', [agentId]), contract: book },
      { target: 'weighted score sum of the agent', handle: await read(book, bookAbi, 'weightedSumOf', [agentId]), contract: book },
      { target: "s1-ada's remaining cap (= cap - her weight)", handle: await read(book, bookAbi, 'capLeftOf', [agentId, ada.address]), contract: book },
      {
        target: 'FeeVault cUSDC balance',
        handle: await read(ADDRESSES.cUSDCMock, parseAbi(['function confidentialBalanceOf(address) view returns (bytes32)']), 'confidentialBalanceOf', [c.FeeVault!.address]),
        contract: ADDRESSES.cUSDCMock,
      },
    ];
    const attempt = async (who: string, acct: PrivateKeyAccount, t: (typeof targets)[number], expected: 'refused' | 'allowed') => {
      const s2 = makeSdk(acct);
      let got: string;
      try {
        const v = await s2.decryption.decryptValues([{ encryptedValue: t.handle, contractAddress: t.contract }]);
        got = `DECRYPTED: ${String(v[t.handle as keyof typeof v])}`;
      } catch (e) {
        got = `refused: ${String((e as Error).message ?? e).split('\n')[0].slice(0, 200)}`;
      } finally {
        s2.terminate();
      }
      const pass = expected === 'refused' ? got.startsWith('refused') : got.startsWith('DECRYPTED');
      privacy.push({ who, target: t.target, handle: t.handle, expected, got, pass });
      console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${who} -> ${t.target}: ${got}`);
    };
    for (const t of targets) {
      await attempt('outsider', outsider, t, 'refused');
      await attempt('agent owner (deployer)', deployer, t, 'refused');
    }
    await attempt('s1-ada (the reviewer, positive control)', wallet('s1-ada'), targets[0], 'allowed');
    void checkout;
  } finally {
    sdk.terminate();
  }

  s.checks = { at: new Date().toISOString(), rules, privacy };
  saveEval(s);
  const all = [...rules, ...privacy];
  console.log(`\n${all.filter((x) => x.pass).length}/${all.length} checks passed. Recorded in deployments/eval.json (checks).`);
});
