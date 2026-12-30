// Phase 2: deploys FeeVault, ReviewCheckout, ReviewBook, ScorePublisher with the Phase 1 default
// parameters, then wires checkout -> book -> publisher (two one-time setters).
// Resumable: anything already in deployments/bscTestnet.json is skipped.
//
//   npm run bsc:deploy-product                 # prints the batch and estimated cost, sends nothing
//   npm run bsc:deploy-product -- --yes        # sends (only after the batch was approved)
//   ... -- --token own                         # use our own ERC-7984 test token (fallback, see docs)
import { type Abi, type Address, encodeDeployData, formatEther, getAddress } from 'viem';

import { ADDRESSES, PARAMS, addrLink } from '../lib/config.js';
import {
  Abort,
  DRY_RUN,
  type Deployments,
  deployContract,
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

const SETTER_GAS = 60_000n; // first estimate; each setter is re-estimated on chain before sending

await main(async () => {
  const d: Deployments = loadDeployments();
  const useOwn = process.argv.includes('--token') && process.argv[process.argv.indexOf('--token') + 1] === 'own';
  const { address: from } = dryRunAddress();

  const art = {
    FeeVault: readArtifact('FeeVault.sol', 'FeeVault'),
    ReviewCheckout: readArtifact('ReviewCheckout.sol', 'ReviewCheckout'),
    ReviewBook: readArtifact('ReviewBook.sol', 'ReviewBook'),
    ScorePublisher: readArtifact('ScorePublisher.sol', 'ScorePublisher'),
    TestCUSD: readArtifact('test/ConfidentialTokenMock.sol', 'ConfidentialTokenMock'),
  };

  if (d.product && d.product.tokenKind !== (useOwn ? 'own' : 'cUSDCMock')) {
    throw new Abort(
      `deployments/bscTestnet.json already has a product deployment for ${d.product.tokenKind}. Move it aside (it stays on chain) before deploying for another token.`,
    );
  }
  d.product ??= {
    token: useOwn ? ('0x' as Address) : ADDRESSES.cUSDCMock,
    tokenKind: useOwn ? 'own' : 'cUSDCMock',
    deployer: from,
    params: Object.fromEntries(Object.entries(PARAMS).map(([k, v]) => [k, String(v)])),
    contracts: {},
    wiring: {},
  };
  const p = d.product;
  const c = p.contracts;

  // ---- estimate every missing step on chain (placeholders where a constructor needs code) ----
  const stand = ADDRESSES.cUSDCMock; // any address with code, only for estimates
  const est = async (abi: Abi, bytecode: `0x${string}`, args: readonly unknown[]) =>
    publicClient.estimateGas({ account: from, data: encodeDeployData({ abi, bytecode, args }) });
  const token = () => (useOwn ? (c.TestCUSD?.address ?? stand) : ADDRESSES.cUSDCMock);
  const steps = [];
  if (useOwn && !c.TestCUSD) steps.push({ name: 'deploy TestCUSD (OpenZeppelin ERC7984, public mint)', gas: await est(art.TestCUSD.abi, art.TestCUSD.bytecode, []) });
  if (!c.FeeVault) steps.push({ name: 'deploy FeeVault', gas: await est(art.FeeVault.abi, art.FeeVault.bytecode, [token()]) });
  if (!c.ReviewCheckout) steps.push({ name: 'deploy ReviewCheckout', gas: await est(art.ReviewCheckout.abi, art.ReviewCheckout.bytecode, [token(), ADDRESSES.identityRegistry, stand, PARAMS.feeBps]) });
  if (!c.ReviewBook) steps.push({ name: 'deploy ReviewBook', gas: await est(art.ReviewBook.abi, art.ReviewBook.bytecode, [stand, PARAMS.cap, PARAMS.minPayment]) });
  if (!c.ScorePublisher) steps.push({ name: 'deploy ScorePublisher', gas: await est(art.ScorePublisher.abi, art.ScorePublisher.bytecode, [stand, ADDRESSES.reputationRegistry, ADDRESSES.identityRegistry, PARAMS.minReal, PARAMS.publishEvery]) });
  if (!p.wiring.setReviewBook) steps.push({ name: 'checkout.setReviewBook', gas: SETTER_GAS, note: 'first estimate' });
  if (!p.wiring.setScorePublisher) steps.push({ name: 'book.setScorePublisher', gas: SETTER_GAS, note: 'first estimate' });
  if (steps.length === 0) {
    console.log('Everything is already deployed and wired:');
    for (const [k, v] of Object.entries(c)) console.log(`  ${k.padEnd(15)} ${v.address}  ${addrLink(v.address)}`);
    return;
  }
  const { total } = await preflight(from, steps);
  console.log(`Batch: ${steps.length} transactions, ~${formatEther(total)} tBNB.`);
  if (DRY_RUN) {
    console.log('\nNot sent. Re-run with --yes after approval.');
    return;
  }

  const account = loadAccount();
  if (getAddress(account.address) !== getAddress(p.deployer)) throw new Abort('the deployer in the record differs from the .env wallet.');
  const record = (name: keyof typeof c, r: { address: Address; receipt: { transactionHash: `0x${string}`; blockNumber: bigint } }, args: unknown[]) => {
    c[name] = { address: r.address, deployTx: r.receipt.transactionHash, block: r.receipt.blockNumber.toString(), args: args.map(String) };
    saveDeployments(d);
    console.log(`  ${name} at ${r.address}`);
  };

  if (useOwn && !c.TestCUSD) {
    record('TestCUSD', await deployContract(d, 'deploy TestCUSD', account, art.TestCUSD, []), []);
    p.token = c.TestCUSD!.address;
    saveDeployments(d);
  }
  if (!c.FeeVault) {
    const args = [p.token];
    record('FeeVault', await deployContract(d, 'deploy FeeVault', account, art.FeeVault, args), args);
  }
  if (!c.ReviewCheckout) {
    const args = [p.token, ADDRESSES.identityRegistry, c.FeeVault!.address, PARAMS.feeBps];
    record('ReviewCheckout', await deployContract(d, 'deploy ReviewCheckout', account, art.ReviewCheckout, args), args);
  }
  if (!c.ReviewBook) {
    const args = [c.ReviewCheckout!.address, PARAMS.cap, PARAMS.minPayment];
    record('ReviewBook', await deployContract(d, 'deploy ReviewBook', account, art.ReviewBook, args), args);
  }
  if (!c.ScorePublisher) {
    const args = [c.ReviewBook!.address, ADDRESSES.reputationRegistry, ADDRESSES.identityRegistry, PARAMS.minReal, PARAMS.publishEvery];
    record('ScorePublisher', await deployContract(d, 'deploy ScorePublisher', account, art.ScorePublisher, args), args);
  }
  if (!p.wiring.setReviewBook) {
    const r = await sendCall(d, 'checkout.setReviewBook', account, {
      address: c.ReviewCheckout!.address,
      abi: art.ReviewCheckout.abi,
      functionName: 'setReviewBook',
      args: [c.ReviewBook!.address],
    });
    p.wiring.setReviewBook = r.transactionHash;
    saveDeployments(d);
  }
  if (!p.wiring.setScorePublisher) {
    const r = await sendCall(d, 'book.setScorePublisher', account, {
      address: c.ReviewBook!.address,
      abi: art.ReviewBook.abi,
      functionName: 'setScorePublisher',
      args: [c.ScorePublisher!.address],
    });
    p.wiring.setScorePublisher = r.transactionHash;
    saveDeployments(d);
  }

  console.log('\nDeployed and wired:');
  for (const [k, v] of Object.entries(c)) console.log(`  ${k.padEnd(15)} ${v.address}  ${addrLink(v.address)}`);
  console.log(`Balance now ${formatEther(await publicClient.getBalance({ address: account.address }))} tBNB`);
});
