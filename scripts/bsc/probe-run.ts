// End-to-end probe on BSC testnet with the Zama SDK (@zama-fhe/sdk, Node transport):
//   1. encrypt a and b for the probe and this wallet (relayer, no gas)
//   2. submit(a, b, proof)                              -> tx 1
//   3. public-decrypt the band, get the KMS proof        (relayer, no gas)
//   4. finalize(band, proof)                             -> tx 2
//   5. postToRegistry(agentId)                           -> tx 3
//   6. user-decrypt a as the submitter                   (relayer + local EIP-712 signature, no gas)
// Each transaction is simulated first; a simulated revert stops the run before any gas is spent.
// The run resumes from the probe's on-chain stage, so a failed relayer step never forces a resubmit.
//
// Run: npm run bsc:probe-run -- --a 1500 --b 1000
//      npm run bsc:probe-run -- --dry-run      (encrypts and estimates submit, sends nothing)
import { ZamaSDK, memoryStorage } from '@zama-fhe/sdk';
import { bscTestnet as zamaBscTestnet } from '@zama-fhe/sdk/chains';
import { node } from '@zama-fhe/sdk/node';
import { createConfig } from '@zama-fhe/sdk/viem';
import { type Address, type Hex, decodeEventLog } from 'viem';

import { RPC_URL, txLink } from '../lib/config.js';
import {
  Abort,
  DRY_RUN,
  type RunRecord,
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

const Stage = ['Empty', 'Submitted', 'Finalized', 'Posted'] as const;

// First estimates for the later steps (measured in mock mode, see scripts/mock-gas.ts, plus margin).
// Each is re-estimated against the chain right before it is sent.
const EST_FINALIZE = 400_000n;
const EST_POST = 350_000n;

function arg(name: string, fallback: bigint): bigint {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0) return fallback;
  const v = process.argv[i + 1];
  if (!v || !/^\d+$/.test(v)) throw new Abort(`--${name} needs a non-negative whole number.`);
  const n = BigInt(v);
  if (n >= 2n ** 64n) throw new Abort(`--${name} must fit in uint64.`);
  return n;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

await main(async () => {
  const d = loadDeployments();
  if (!d.probe) throw new Abort('no probe in deployments/bscTestnet.json. Run npm run bsc:deploy-probe first.');
  if (!d.agent) throw new Abort('no agent in deployments/bscTestnet.json. Run npm run bsc:register-agent first.');
  const probeAddress = d.probe.address;
  const agentId = BigInt(d.agent.agentId);
  const { abi } = readArtifact('probe/EncryptedProbe.sol', 'EncryptedProbe');
  const a = arg('a', 1_500n);
  const b = arg('b', 1_000n);

  const account = loadAccount();
  const wallet = walletClientFor(account);
  const read = <T>(functionName: string) =>
    publicClient.readContract({ address: probeAddress, abi, functionName }) as Promise<T>;

  const owner = await read<Address>('owner');
  if (owner.toLowerCase() !== account.address.toLowerCase()) {
    throw new Abort(`this wallet is not the probe owner (${owner}); postToRegistry would revert.`);
  }

  // The SDK reads FHEVM state through the chain's `network` RPC: point it at ours.
  // keyVerification (FHE public key / CRS check) reads Sepolia through the preset's public RPC.
  const chain = { ...zamaBscTestnet, network: RPC_URL } as const;
  const sdk = new ZamaSDK(
    createConfig({
      chains: [chain],
      publicClient,
      walletClient: wallet,
      storage: memoryStorage,
      relayers: { [chain.id]: node() },
    }),
  );

  try {
    let stage = Stage[Number(await read<number>('stage'))];
    console.log(`Probe ${probeAddress}: stage ${stage}, round ${await read<bigint>('round')}; agentId ${agentId}`);

    let run: RunRecord | undefined = d.runs.at(-1);

    // ---- 1 + 2: encrypt and submit -------------------------------------------------------
    if (stage === 'Empty' || stage === 'Posted') {
      console.log(`\n[1] Encrypting a=${a}, b=${b} via ${chain.relayerUrl} ...`);
      const t0 = Date.now();
      const { encryptedValues, inputProof } = await sdk.encrypt({
        values: [
          { value: a, type: 'euint64' },
          { value: b, type: 'euint64' },
        ],
        contractAddress: probeAddress,
        userAddress: account.address,
      });
      console.log(`    done in ${((Date.now() - t0) / 1000).toFixed(1)}s; proof ${(inputProof.length - 2) / 2} bytes`);

      const submitArgs = [encryptedValues[0] as Hex, encryptedValues[1] as Hex, inputProof] as const;
      await publicClient.simulateContract({
        address: probeAddress,
        abi,
        functionName: 'submit',
        args: submitArgs,
        account,
      });
      const gas = await publicClient.estimateContractGas({
        address: probeAddress,
        abi,
        functionName: 'submit',
        args: submitArgs,
        account,
      });
      const { gasPrice } = await preflight(account.address, [
        { name: 'probe.submit', gas },
        { name: 'probe.finalize', gas: EST_FINALIZE, note: 'first estimate' },
        { name: 'probe.postToRegistry', gas: EST_POST, note: 'first estimate' },
      ]);
      if (DRY_RUN) {
        console.log('\n--dry-run: nothing sent.');
        return;
      }
      await ensureFunds(account.address, gas, gasPrice, 'submit');
      console.log('\n[2] submit(a, b, proof)');
      const hash = await wallet.writeContract({
        address: probeAddress,
        abi,
        functionName: 'submit',
        args: submitArgs,
        gas: (gas * 12n) / 10n,
        gasPrice,
      });
      run = { round: '', a: a.toString(), b: b.toString(), submitTx: hash };
      d.runs.push(run);
      await waitAndRecord(d, 'probe.submit', hash);
      run.round = (await read<bigint>('round')).toString();
      saveDeployments(d);
      stage = 'Submitted';
    } else if (DRY_RUN) {
      console.log(`--dry-run: stage is ${stage}; nothing to estimate for submit.`);
      return;
    }
    if (!run) throw new Abort('the probe has an open round that is not recorded in deployments/bscTestnet.json.');

    // ---- 3 + 4: public decryption and finalize ---------------------------------------------
    if (stage === 'Submitted') {
      const bandHandle = await read<Hex>('getBand');
      run.bandHandle = bandHandle;
      saveDeployments(d);
      console.log(`\n[3] Public decryption of band handle ${bandHandle}`);
      let result: Awaited<ReturnType<typeof sdk.decryption.decryptPublicValues>> | undefined;
      const deadline = Date.now() + 5 * 60_000;
      for (let attempt = 1; ; attempt++) {
        try {
          result = await sdk.decryption.decryptPublicValues([bandHandle]);
          break;
        } catch (e) {
          // The coprocessors need a little time after the submit block; the relayer call is free.
          const msg = (e as Error).message ?? String(e);
          if (Date.now() > deadline) throw new Abort(`public decryption still failing after 5 minutes: ${msg}`);
          console.log(`    attempt ${attempt} not ready (${msg.split('\n')[0].slice(0, 160)}); retrying in 15s`);
          await sleep(15_000);
        }
      }
      const clear = result.clearValues[bandHandle as keyof typeof result.clearValues];
      const band = Number(clear);
      if (!(band === 0 || band === 1)) throw new Abort(`unexpected band value ${String(clear)}.`);
      console.log(`    band = ${band}; proof ${(result.decryptionProof.length - 2) / 2} bytes`);
      run.band = band;
      saveDeployments(d);

      const finArgs = [band, result.decryptionProof] as const;
      // Off-chain check first: if the proof would be rejected, stop before paying gas.
      await publicClient.simulateContract({
        address: probeAddress,
        abi,
        functionName: 'finalize',
        args: finArgs,
        account,
      });
      const gas = await publicClient.estimateContractGas({
        address: probeAddress,
        abi,
        functionName: 'finalize',
        args: finArgs,
        account,
      });
      const gasPrice = await publicClient.getGasPrice();
      await ensureFunds(account.address, gas, gasPrice, 'finalize');
      console.log(`\n[4] finalize(${band}, proof)  (~${gas} gas)`);
      const hash = await wallet.writeContract({
        address: probeAddress,
        abi,
        functionName: 'finalize',
        args: finArgs,
        gas: (gas * 12n) / 10n,
        gasPrice,
      });
      run.finalizeTx = hash;
      await waitAndRecord(d, 'probe.finalize (KMS proof checked on chain)', hash);
      stage = 'Finalized';
    }

    // ---- 5: post to the ERC-8004 ReputationRegistry -----------------------------------------
    if (stage === 'Finalized') {
      await publicClient.simulateContract({
        address: probeAddress,
        abi,
        functionName: 'postToRegistry',
        args: [agentId],
        account,
      });
      const gas = await publicClient.estimateContractGas({
        address: probeAddress,
        abi,
        functionName: 'postToRegistry',
        args: [agentId],
        account,
      });
      const gasPrice = await publicClient.getGasPrice();
      await ensureFunds(account.address, gas, gasPrice, 'postToRegistry');
      console.log(`\n[5] postToRegistry(${agentId})  (~${gas} gas)`);
      const hash = await wallet.writeContract({
        address: probeAddress,
        abi,
        functionName: 'postToRegistry',
        args: [agentId],
        gas: (gas * 12n) / 10n,
        gasPrice,
      });
      run.postTx = hash;
      run.agentId = agentId.toString();
      const receipt = await waitAndRecord(d, 'probe.postToRegistry -> ERC-8004 giveFeedback', hash);
      for (const l of receipt.logs) {
        if (l.address.toLowerCase() !== probeAddress.toLowerCase()) continue;
        try {
          const ev = decodeEventLog({ abi, ...l });
          if (ev.eventName === 'PostedToRegistry') {
            run.feedbackIndex = String((ev.args as unknown as { feedbackIndex: bigint }).feedbackIndex);
          }
        } catch {
          /* other events */
        }
      }
      saveDeployments(d);
      console.log(`    feedbackIndex ${run.feedbackIndex} for client ${probeAddress}`);
    }

    // ---- 6: ACL check on the real network (gasless) ----------------------------------------
    try {
      const aHandle = await read<Hex>('getA');
      console.log('\n[6] User-decrypting a as the submitter (signs an EIP-712 permit locally, no gas)...');
      const values = await sdk.decryption.decryptValues([{ encryptedValue: aHandle, contractAddress: probeAddress }]);
      console.log(`    a = ${String(values[aHandle as keyof typeof values])} (submitted ${run.a})`);
    } catch (e) {
      console.log(`    user decryption skipped: ${(e as Error).message?.split('\n')[0]}`);
    }

    console.log('\nDone. Transactions:');
    for (const [k, h] of [
      ['submit', run.submitTx],
      ['finalize', run.finalizeTx],
      ['postToRegistry', run.postTx],
    ] as const) {
      if (h) console.log(`  ${k.padEnd(15)} ${txLink(h)}`);
    }
  } finally {
    sdk.terminate();
  }
});
