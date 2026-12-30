// Phase 2, step 1: ONE small real payment with cUSDCMock through our deployed contracts, to prove that
// encrypted handles pass correctly from cUSDCMock (@fhevm/solidity 0.13) into our checkout (0.14):
//   1. USDCMock.mint(deployer, 2 USDC)        2. USDCMock.approve(cUSDCMock, 2 USDC)
//   3. cUSDCMock.wrap(deployer, 2 USDC)       4. cUSDCMock.confidentialTransferAndCall(checkout, enc(1 cUSDC), proof, agentId)
// then, without gas: read the receipt, user-decrypt its amount and the deployer's cUSDC balance via the relayer.
//
// The payment goes to the Phase 0 agent 3523 (owned by the deployer, so 98% comes straight back), to keep
// the new demo agent's history clean. The receipt is never reviewed.
//
//   npm run bsc:token-check            # prints the batch, sends nothing
//   npm run bsc:token-check -- --yes   # sends
import { type Hex, encodeAbiParameters, formatEther, parseAbi } from 'viem';

import { ADDRESSES } from '../lib/config.js';
import {
  Abort,
  DRY_RUN,
  dryRunAddress,
  loadAccount,
  loadDeployments,
  main,
  preflight,
  publicClient,
  readArtifact,
  saveDeployments,
  sendCall,
} from '../lib/chain.js';
import { encryptU64, makeSdk, userDecrypt } from '../lib/zama.js';

const USDC = parseAbi([
  'function mint(address to, uint256 amount)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
]);
const CUSDC = parseAbi([
  'function paused() view returns (bool)',
  'function wrap(address to, uint256 amount) returns (bytes32)',
  'function confidentialBalanceOf(address) view returns (bytes32)',
  'function confidentialTransferAndCall(address to, bytes32 encryptedAmount, bytes inputProof, bytes data) returns (bytes32)',
]);

const MINT = 2_000_000n; // 2 USDCMock
const PAY = 1_000_000n; // 1 cUSDC = MIN_PAYMENT
const AGENT = 3523n; // Phase 0 agent, deployer-owned
const EST_WRAP = 400_000n; // first estimate (needs the approval first); re-estimated before sending
const EST_PAY = 3_300_000n; // mock-mode upper bound (docs/gas-log.md); re-estimated before sending

await main(async () => {
  const d = loadDeployments();
  const p = d.product;
  const deployed = Boolean(p?.contracts.ReviewCheckout && p.wiring.setScorePublisher);
  if (!deployed && !DRY_RUN) throw new Abort('deploy the product first (npm run bsc:deploy-product).');
  if (p && p.tokenKind !== 'cUSDCMock') throw new Abort('this check is for cUSDCMock.');
  const { address: me } = dryRunAddress();

  if (await publicClient.readContract({ address: ADDRESSES.cUSDCMock, abi: CUSDC, functionName: 'paused' })) {
    throw new Abort('cUSDCMock is PAUSED by the Zama DAO. Switch to our own token: npm run bsc:deploy-product -- --token own');
  }
  const steps = [
    { name: 'USDCMock.mint(me, 2)', gas: await publicClient.estimateContractGas({ address: ADDRESSES.usdcMock, abi: USDC, functionName: 'mint', args: [me, MINT], account: me }) },
    { name: 'USDCMock.approve(cUSDCMock, 2)', gas: await publicClient.estimateContractGas({ address: ADDRESSES.usdcMock, abi: USDC, functionName: 'approve', args: [ADDRESSES.cUSDCMock, MINT], account: me }) },
    { name: 'cUSDCMock.wrap(me, 2)', gas: EST_WRAP, note: 'first estimate' },
    { name: 'pay 1 cUSDC to agent 3523 (transferAndCall -> checkout)', gas: EST_PAY, note: 'mock upper bound' },
  ];
  await preflight(me, steps);
  if (DRY_RUN) {
    console.log('\nNot sent. Re-run with --yes after approval.');
    return;
  }

  const checkout = p!.contracts.ReviewCheckout!.address;
  const account = loadAccount();
  const sdk = makeSdk(account);
  const checkoutAbi = readArtifact('ReviewCheckout.sol', 'ReviewCheckout').abi;
  const tc: Record<string, string> = (d.tokenCheck ??= {});
  try {
    if (!tc.mint) tc.mint = (await sendCall(d, 'token check: USDCMock.mint', account, { address: ADDRESSES.usdcMock, abi: USDC, functionName: 'mint', args: [me, MINT] })).transactionHash;
    saveDeployments(d);
    if (!tc.approve) tc.approve = (await sendCall(d, 'token check: USDCMock.approve', account, { address: ADDRESSES.usdcMock, abi: USDC, functionName: 'approve', args: [ADDRESSES.cUSDCMock, MINT] })).transactionHash;
    saveDeployments(d);
    if (!tc.wrap) tc.wrap = (await sendCall(d, 'token check: cUSDCMock.wrap', account, { address: ADDRESSES.cUSDCMock, abi: CUSDC, functionName: 'wrap', args: [me, MINT] })).transactionHash;
    saveDeployments(d);

    if (!tc.pay) {
      console.log('\nEncrypting 1 cUSDC for cUSDCMock via the relayer ...');
      const t0 = Date.now();
      const enc = await encryptU64(sdk, PAY, ADDRESSES.cUSDCMock, me);
      console.log(`  done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      const data = encodeAbiParameters([{ type: 'uint256' }], [AGENT]);
      const r = await sendCall(d, 'token check: pay 1 cUSDC (cUSDCMock -> ReviewCheckout)', account, {
        address: ADDRESSES.cUSDCMock,
        abi: CUSDC,
        functionName: 'confidentialTransferAndCall',
        args: [checkout, enc.handle, enc.inputProof, data],
      });
      tc.pay = r.transactionHash;
      tc.payGas = r.gasUsed.toString();
      saveDeployments(d);
    }

    // ---- gasless checks -------------------------------------------------------------------------------
    const count = (await publicClient.readContract({ address: checkout, abi: checkoutAbi, functionName: 'receiptCount' })) as bigint;
    const [payer, agentId, amount, used] = (await publicClient.readContract({ address: checkout, abi: checkoutAbi, functionName: 'getReceipt', args: [count] })) as [string, bigint, Hex, boolean];
    console.log(`\nReceipt #${count}: payer ${payer}, agent ${agentId}, used ${used}, amount handle ${amount}`);
    const clearAmount = await userDecrypt(sdk, amount, checkout);
    console.log(`  receipt amount, user-decrypted by the payer: ${String(clearAmount)} (expected ${PAY})`);
    const bal = (await publicClient.readContract({ address: ADDRESSES.cUSDCMock, abi: CUSDC, functionName: 'confidentialBalanceOf', args: [me] })) as Hex;
    const clearBal = await userDecrypt(sdk, bal, ADDRESSES.cUSDCMock);
    console.log(`  deployer cUSDC balance: ${String(clearBal)} (expected ${MINT - PAY + (PAY - PAY / 50n)} = 2 - 1 + 0.98, the agent is the deployer)`);
    tc.receiptId = count.toString();
    tc.receiptAmount = String(clearAmount);
    tc.balanceAfter = String(clearBal);
    tc.result = BigInt(String(clearAmount)) === PAY ? 'PASS: handles pass from cUSDCMock into ReviewCheckout' : 'FAIL: wrong receipt amount';
    saveDeployments(d);
    console.log(`\n${tc.result}`);
    console.log(`Balance now ${formatEther(await publicClient.getBalance({ address: me }))} tBNB`);
  } finally {
    sdk.terminate();
  }
});
