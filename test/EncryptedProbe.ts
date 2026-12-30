import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';
import { type Hex, zeroAddress, zeroHash } from 'viem';

const MAX_U64 = 2n ** 64n - 1n;
const AGENT_ID = 7n;

// Stage enum in EncryptedProbe.sol
const Stage = { Empty: 0, Submitted: 1, Finalized: 2, Posted: 3 } as const;

void describe('EncryptedProbe (mock FHEVM)', async function () {
  const connection = await network.create();
  const { fhevm, viem } = connection;
  const [owner, outsider, agentOwner] = await viem.getWalletClients();

  async function deploy() {
    const registry = await viem.deployContract('MockReputationRegistry');
    await registry.write.setAgentOwner([AGENT_ID, agentOwner.account.address]);
    const probe = await viem.deployContract('EncryptedProbe', [registry.address]);
    return { registry, probe };
  }

  /** Encrypts a and b in ONE call, so they share one input proof, as the testnet script does. */
  async function encryptPair(contractAddress: Hex, userAddress: Hex, a: bigint, b: bigint) {
    const { encryptedValues, inputProof } = await fhevm.client.encryptValues({
      values: [
        { type: 'euint64', value: a },
        { type: 'euint64', value: b },
      ],
      contractAddress,
      userAddress,
    });
    return { aHandle: encryptedValues[0] as Hex, bHandle: encryptedValues[1] as Hex, inputProof: inputProof as Hex };
  }

  type Probe = Awaited<ReturnType<typeof deploy>>['probe'];

  /**
   * Asserts a revert raised inside a Zama protocol contract (InputVerifier, KMSVerifier). Those errors
   * are not in the probe's ABI, so match the decoded name, or the raw selector when only that is shown.
   */
  async function rejectsWithProtocolError(promise: Promise<unknown>, pattern: RegExp) {
    await assert.rejects(promise, (err: unknown) => {
      const text = err instanceof Error ? `${err.message} ${String(err.cause ?? '')}` : String(err);
      assert.match(text, pattern);
      return true;
    });
  }

  async function submit(probe: Probe, a: bigint, b: bigint, sender = owner) {
    const enc = await encryptPair(probe.address, sender.account.address, a, b);
    await probe.write.submit([enc.aHandle, enc.bHandle, enc.inputProof], { account: sender.account });
  }

  async function publicBand(probe: Probe) {
    return fhevm.helpers.decryptPublicUint8WithSignatures({ euint8: await probe.read.getBand() });
  }

  async function submitAndFinalize(probe: Probe, a: bigint, b: bigint) {
    await submit(probe, a, b);
    const { clearValue, checkSignaturesArgs } = await publicBand(probe);
    await probe.write.finalize([clearValue, checkSignaturesArgs.decryptionProof]);
    return clearValue;
  }

  void describe('deployment', function () {
    void it('records the owner and the registry, and starts Empty', async function () {
      const { registry, probe } = await deploy();
      assert.equal((await probe.read.owner()).toLowerCase(), owner.account.address.toLowerCase());
      assert.equal((await probe.read.reputationRegistry()).toLowerCase(), registry.address.toLowerCase());
      assert.equal(await probe.read.stage(), Stage.Empty);
      assert.equal(await probe.read.getBand(), zeroHash);
    });

    void it('rejects a zero registry address', async function () {
      const ref = await deploy();
      await viem.assertions.revertWithCustomError(
        viem.deployContract('EncryptedProbe', [zeroAddress]),
        ref.probe,
        'ZeroAddress',
      );
    });
  });

  void describe('input encryption', function () {
    void it('stores both encrypted inputs and the submitter can user-decrypt them', async function () {
      const { probe } = await deploy();
      await submit(probe, 1_500n, 1_000n);

      assert.equal(await probe.read.stage(), Stage.Submitted);
      assert.equal(await probe.read.round(), 1n);
      const a = await fhevm.helpers.decryptUint64({
        euint64: await probe.read.getA(),
        contractAddress: probe.address,
        userAddress: owner.account.address,
      });
      const b = await fhevm.helpers.decryptUint64({
        euint64: await probe.read.getB(),
        contractAddress: probe.address,
        userAddress: owner.account.address,
      });
      assert.equal(a, 1_500n);
      assert.equal(b, 1_000n);
    });

    void it('rejects an input proof made for a different user', async function () {
      const { probe } = await deploy();
      // Encrypted for `outsider`, but sent by `owner`: the input verifier must refuse it.
      const enc = await encryptPair(probe.address, outsider.account.address, 1n, 2n);
      await rejectsWithProtocolError(
        probe.write.submit([enc.aHandle, enc.bHandle, enc.inputProof]),
        /InvalidSigner/,
      );
    });

    void it('refuses a second submission while a round is open', async function () {
      const { probe } = await deploy();
      await submit(probe, 1n, 2n);
      const enc = await encryptPair(probe.address, owner.account.address, 3n, 4n);
      await viem.assertions.revertWithCustomError(
        probe.write.submit([enc.aHandle, enc.bHandle, enc.inputProof]),
        probe,
        'WrongStage',
      );
    });
  });

  void describe('ACL', function () {
    void it('an outsider cannot user-decrypt a or b', async function () {
      const { probe } = await deploy();
      await submit(probe, 42n, 7n);
      await assert.rejects(
        fhevm.helpers.decryptUint64({
          euint64: await probe.read.getA(),
          contractAddress: probe.address,
          userAddress: outsider.account.address,
        }),
      );
      await assert.rejects(
        fhevm.helpers.decryptUint64({
          euint64: await probe.read.getB(),
          contractAddress: probe.address,
          userAddress: outsider.account.address,
        }),
      );
    });

    void it('a is not publicly decryptable, the band is', async function () {
      const { probe } = await deploy();
      await submit(probe, 42n, 7n);
      await assert.rejects(fhevm.helpers.decryptPublicUint64({ euint64: await probe.read.getA() }));
      await assert.rejects(fhevm.helpers.decryptPublicUint64({ euint64: await probe.read.getB() }));
      assert.equal(await fhevm.helpers.decryptPublicUint8({ euint8: await probe.read.getBand() }), 1);
    });

    void it('a different submitter gets access to their own inputs only', async function () {
      const { probe } = await deploy();
      await submit(probe, 9n, 3n, outsider);
      assert.equal(
        await fhevm.helpers.decryptUint64({
          euint64: await probe.read.getA(),
          contractAddress: probe.address,
          userAddress: outsider.account.address,
        }),
        9n,
      );
      await assert.rejects(
        fhevm.helpers.decryptUint64({
          euint64: await probe.read.getA(),
          contractAddress: probe.address,
          userAddress: owner.account.address,
        }),
      );
    });
  });

  void describe('comparison band = select(a >= b, 1, 0)', function () {
    const cases: Array<[string, bigint, bigint, number]> = [
      ['equal values', 5n, 5n, 1],
      ['a greater', 6n, 5n, 1],
      ['a smaller', 4n, 5n, 0],
      ['both zero', 0n, 0n, 1],
      ['a zero, b one', 0n, 1n, 0],
      ['a one, b zero', 1n, 0n, 1],
      ['both max uint64', MAX_U64, MAX_U64, 1],
      ['a max, b max-1', MAX_U64, MAX_U64 - 1n, 1],
      ['a max-1, b max', MAX_U64 - 1n, MAX_U64, 0],
      ['a zero, b max', 0n, MAX_U64, 0],
      ['a max, b zero', MAX_U64, 0n, 1],
    ];
    for (const [label, a, b, expected] of cases) {
      void it(`${label}: a=${a} b=${b} -> band ${expected}`, async function () {
        const { probe } = await deploy();
        await submit(probe, a, b);
        assert.equal(await fhevm.helpers.decryptPublicUint8({ euint8: await probe.read.getBand() }), expected);
      });
    }
  });

  void describe('public decryption + finalize', function () {
    void it('accepts the KMS-signed cleartext and stores the band', async function () {
      const { probe } = await deploy();
      await submit(probe, 10n, 3n);
      const { clearValue, checkSignaturesArgs } = await publicBand(probe);
      assert.equal(clearValue, 1);
      assert.deepEqual(
        checkSignaturesArgs.handlesList.map((h) => h.toLowerCase()),
        [(await probe.read.getBand()).toLowerCase()],
      );

      const tx = probe.write.finalize([clearValue, checkSignaturesArgs.decryptionProof]);
      await viem.assertions.emitWithArgs(tx, probe, 'BandFinalized', [1n, 1]);
      assert.equal(await probe.read.stage(), Stage.Finalized);
      assert.equal(await probe.read.clearBand(), 1);
    });

    void it('rejects a forged cleartext with a genuine proof', async function () {
      const { probe } = await deploy();
      await submit(probe, 10n, 3n); // real band is 1
      const { checkSignaturesArgs } = await publicBand(probe);
      // The proof's signatures recover to non-KMS addresses for the forged payload:
      // KMSInvalidSigner(address) = 0x6475522d.
      await rejectsWithProtocolError(
        probe.write.finalize([0, checkSignaturesArgs.decryptionProof]),
        /KMSInvalidSigner|0x6475522d/,
      );
      assert.equal(await probe.read.stage(), Stage.Submitted);
    });

    void it('rejects an empty proof', async function () {
      const { probe } = await deploy();
      await submit(probe, 10n, 3n);
      await rejectsWithProtocolError(probe.write.finalize([1, '0x']), /EmptyDecryptionProof/);
      assert.equal(await probe.read.stage(), Stage.Submitted);
    });

    void it('rejects a corrupted proof', async function () {
      const { probe } = await deploy();
      await submit(probe, 10n, 3n);
      const { clearValue, checkSignaturesArgs } = await publicBand(probe);
      const p = checkSignaturesArgs.decryptionProof;
      // Flip the last byte of the proof (inside the last signature).
      const lastByte = parseInt(p.slice(-2), 16) ^ 0xff;
      const corrupted = `${p.slice(0, -2)}${lastByte.toString(16).padStart(2, '0')}` as Hex;
      await rejectsWithProtocolError(probe.write.finalize([clearValue, corrupted]), /KMSInvalidSigner|0x6475522d/);
      assert.equal(await probe.read.stage(), Stage.Submitted);
    });

    void it('rejects a valid proof that belongs to a different handle', async function () {
      const first = await deploy();
      const second = await deploy();
      await submit(first.probe, 1n, 2n); // band 0
      await submit(second.probe, 1n, 2n); // band 0, different handle
      const proofForFirst = await publicBand(first.probe);
      await rejectsWithProtocolError(
        second.probe.write.finalize([proofForFirst.clearValue, proofForFirst.checkSignaturesArgs.decryptionProof]),
        /KMSInvalidSigner|0x6475522d/,
      );
      assert.equal(await second.probe.read.stage(), Stage.Submitted);
    });

    void it('cannot finalize before a submission, and cannot replay a finalize', async function () {
      const { probe } = await deploy();
      await viem.assertions.revertWithCustomError(probe.write.finalize([1, '0x']), probe, 'WrongStage');
      await submit(probe, 10n, 3n);
      const { clearValue, checkSignaturesArgs } = await publicBand(probe);
      await probe.write.finalize([clearValue, checkSignaturesArgs.decryptionProof]);
      await viem.assertions.revertWithCustomError(
        probe.write.finalize([clearValue, checkSignaturesArgs.decryptionProof]),
        probe,
        'WrongStage',
      );
    });
  });

  void describe('postToRegistry (mock ERC-8004 registry)', function () {
    void it('posts the verified band as feedback from the probe address', async function () {
      const { registry, probe } = await deploy();
      await submitAndFinalize(probe, 1_000n, 999n);

      const tx = probe.write.postToRegistry([AGENT_ID]);
      await viem.assertions.emitWithArgs(tx, probe, 'PostedToRegistry', [1n, AGENT_ID, 1, 1n]);
      assert.equal(await probe.read.stage(), Stage.Posted);

      assert.equal(await registry.read.getLastIndex([AGENT_ID, probe.address]), 1n);
      const [value, valueDecimals, tag1, tag2, isRevoked] = await registry.read.readFeedback([
        AGENT_ID,
        probe.address,
        1n,
      ]);
      assert.equal(value, 1n);
      assert.equal(valueDecimals, 0);
      assert.equal(tag1, 'verified-spend');
      assert.equal(tag2, 'phase0-probe');
      assert.equal(isRevoked, false);
    });

    void it('posts band 0 as value 0', async function () {
      const { registry, probe } = await deploy();
      await submitAndFinalize(probe, 1n, 2n);
      await probe.write.postToRegistry([AGENT_ID]);
      const [value] = await registry.read.readFeedback([AGENT_ID, probe.address, 1n]);
      assert.equal(value, 0n);
    });

    void it('only the owner can post', async function () {
      const { probe } = await deploy();
      await submitAndFinalize(probe, 2n, 1n);
      await viem.assertions.revertWithCustomError(
        probe.write.postToRegistry([AGENT_ID], { account: outsider.account }),
        probe,
        'NotOwner',
      );
    });

    void it('cannot post before finalize, nor post twice', async function () {
      const { probe } = await deploy();
      await submit(probe, 2n, 1n);
      await viem.assertions.revertWithCustomError(probe.write.postToRegistry([AGENT_ID]), probe, 'WrongStage');
      const { clearValue, checkSignaturesArgs } = await publicBand(probe);
      await probe.write.finalize([clearValue, checkSignaturesArgs.decryptionProof]);
      await probe.write.postToRegistry([AGENT_ID]);
      await viem.assertions.revertWithCustomError(probe.write.postToRegistry([AGENT_ID]), probe, 'WrongStage');
    });

    void it('a registry revert (unknown agent) rolls back and leaves the round Finalized', async function () {
      const { registry, probe } = await deploy();
      await submitAndFinalize(probe, 2n, 1n);
      await viem.assertions.revertWithCustomError(probe.write.postToRegistry([999n]), registry, 'UnknownAgent');
      assert.equal(await probe.read.stage(), Stage.Finalized);
    });

    void it('the registry refuses feedback when the probe is the agent owner', async function () {
      const { registry, probe } = await deploy();
      await registry.write.setAgentOwner([AGENT_ID, probe.address]);
      await submitAndFinalize(probe, 2n, 1n);
      await viem.assertions.revertWith(probe.write.postToRegistry([AGENT_ID]), 'Self-feedback not allowed');
    });

    void it('a second round after posting gets feedback index 2', async function () {
      const { registry, probe } = await deploy();
      await submitAndFinalize(probe, 2n, 1n);
      await probe.write.postToRegistry([AGENT_ID]);
      await submitAndFinalize(probe, 1n, 2n);
      await viem.assertions.emitWithArgs(probe.write.postToRegistry([AGENT_ID]), probe, 'PostedToRegistry', [
        2n,
        AGENT_ID,
        0,
        2n,
      ]);
      assert.equal(await registry.read.getLastIndex([AGENT_ID, probe.address]), 2n);
    });
  });
});
