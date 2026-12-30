// Deploys EncryptedProbe to BSC testnet and records it in deployments/bscTestnet.json.
// Run: npm run bsc:deploy-probe            (sends 1 transaction)
//      npm run bsc:deploy-probe -- --dry-run (estimate only, sends nothing)
import { encodeDeployData } from 'viem';

import { ADDRESSES, addrLink } from '../lib/config.js';
import {
  Abort,
  DRY_RUN,
  dryRunAddress,
  ensureFunds,
  loadAccount,
  loadDeployments,
  main,
  preflight,
  publicClient,
  readArtifact,
  saveDeployments,
  waitAndRecord,
  walletClientFor,
} from '../lib/chain.js';

await main(async () => {
  const d = loadDeployments();
  if (d.probe && !process.argv.includes('--force')) {
    throw new Abort(`a probe is already recorded at ${d.probe.address}. Pass --force to deploy another one.`);
  }

  const { abi, bytecode } = readArtifact('probe/EncryptedProbe.sol', 'EncryptedProbe');
  const data = encodeDeployData({ abi, bytecode, args: [ADDRESSES.reputationRegistry] });

  const from = DRY_RUN ? dryRunAddress() : { address: loadAccount().address, placeholder: false };
  if (from.placeholder) console.log('(no key in .env yet: estimating from a placeholder address)');
  const gas = await publicClient.estimateGas({ account: from.address, data });
  const { gasPrice } = await preflight(from.address, [
    { name: 'deploy EncryptedProbe', gas, note: `constructor(reputationRegistry=${ADDRESSES.reputationRegistry})` },
  ]);
  if (DRY_RUN) {
    console.log('\n--dry-run: nothing sent.');
    return;
  }

  const account = loadAccount();
  const wallet = walletClientFor(account);
  await ensureFunds(account.address, gas, gasPrice, 'deploy');
  console.log('\nDeploying EncryptedProbe...');
  const hash = await wallet.deployContract({
    abi,
    bytecode,
    args: [ADDRESSES.reputationRegistry],
    gas: (gas * 12n) / 10n,
    gasPrice,
  });
  const receipt = await waitAndRecord(d, 'deploy EncryptedProbe', hash);
  if (!receipt.contractAddress) throw new Abort('receipt has no contract address.');

  d.probe = {
    address: receipt.contractAddress,
    deployer: account.address,
    deployTx: hash,
    block: receipt.blockNumber.toString(),
  };
  saveDeployments(d);
  console.log(`\nEncryptedProbe deployed at ${receipt.contractAddress}`);
  console.log(`  ${addrLink(receipt.contractAddress)}`);
  console.log('  saved to deployments/bscTestnet.json');
});
