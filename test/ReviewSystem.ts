import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';
import { type Hex, getAddress, keccak256, parseEventLogs, toBytes } from 'viem';

import {
  DEFAULT_PARAMS,
  ReviewModel,
  UNIT,
  bandOf,
  bandValue,
  feeOf,
  weightToNextBand,
} from './helpers/bandModel.js';
import { type System, deploySystem, protocolErrorText } from './helpers/system.js';

const TAG1 = 'verified-spend';
const TAG2 = 'fhe-band-v1';
const HCU_MAX_PER_TX = 20_000_000; // HCULimit.getMaxHCUPerTx() on BSC testnet (read in Phase 0)
const HCU_MAX_DEPTH_PER_TX = 5_000_000; // HCULimit.getMaxHCUDepthPerTx() on BSC testnet

void describe('Verified-spend reviews (mock FHEVM)', async function () {
  const conn = await network.create();
  const { fhevm, viem } = conn;
  const w = await viem.getWalletClients();
  // Roles. w[0] deploys (the project owner); w[1] is an extra outsider. Fees go to the FeeVault contract.
  const [deployer, outsider2, agentOwner, agentOwner2, outsider, alice, bob, carol, dave, erin] = w;
  const fresh = [w[10], w[11], w[12], w[13], w[14]]; // the agent owner's "fresh" wallets
  const whale = w[15];
  const poor = w[16];
  const payers = [alice, bob, carol, dave, erin];

  async function rejectsWithProtocolError(promise: Promise<unknown>, pattern: RegExp) {
    await assert.rejects(promise, (err: unknown) => {
      assert.match(protocolErrorText(err), pattern);
      return true;
    });
  }

  /** Deploys, registers one agent for `agentOwner`, and funds the payers. */
  async function setup(funding = 10_000n * UNIT) {
    const sys = await deploySystem(conn);
    const agentId = await sys.registerAgent(agentOwner);
    for (const p of [...payers, ...fresh, whale]) await sys.mint(p.account.address, funding);
    return { sys, agentId };
  }

  async function payAndReview(sys: System, payer: (typeof w)[number], agentId: bigint, amount: bigint, score: number) {
    const { receiptId } = await sys.pay(payer, agentId, amount);
    await sys.review(payer, agentId, receiptId, score);
    return receiptId;
  }

  async function newFeedbackLog(sys: System, hash: Hex) {
    const receipt = await sys.receiptOf(hash);
    const logs = parseEventLogs({ abi: sys.reputation.abi, logs: receipt.logs, eventName: 'NewFeedback' });
    return logs[0]?.args;
  }

  void describe('wiring', function () {
    void it('links checkout -> book -> publisher once, deployer only', async function () {
      const sys = await deploySystem(conn);
      assert.equal((await sys.checkout.read.reviewBook()).toLowerCase(), sys.book.address.toLowerCase());
      assert.equal((await sys.book.read.scorePublisher()).toLowerCase(), sys.publisher.address.toLowerCase());
      await viem.assertions.revertWithCustomError(
        sys.checkout.write.setReviewBook([outsider.account.address]),
        sys.checkout,
        'ReviewBookAlreadySet',
      );
      await viem.assertions.revertWithCustomError(
        sys.book.write.setScorePublisher([outsider.account.address]),
        sys.book,
        'ScorePublisherAlreadySet',
      );
      const c2 = await viem.deployContract('ReviewCheckout', [sys.token.address, sys.identity.address, sys.vault.address, 200n]);
      await viem.assertions.revertWithCustomError(
        c2.write.setReviewBook([sys.book.address], { account: outsider.account }),
        c2,
        'NotDeployer',
      );
    });

    void it('refuses a wallet (EOA) as fee receiver: fees must go to a contract nobody can decrypt from', async function () {
      const sys = await deploySystem(conn);
      await viem.assertions.revertWithCustomError(
        viem.deployContract('ReviewCheckout', [sys.token.address, sys.identity.address, deployer.account.address, 200n]),
        sys.checkout,
        'FeeVaultNotContract',
      );
    });

    void it('stores the constructor parameters', async function () {
      const sys = await deploySystem(conn);
      assert.equal(await sys.checkout.read.feeBps(), DEFAULT_PARAMS.feeBps);
      assert.equal(await sys.book.read.capPerPayer(), DEFAULT_PARAMS.cap);
      assert.equal(await sys.book.read.minPayment(), DEFAULT_PARAMS.minPayment);
      assert.equal(await sys.publisher.read.minRealReviews(), DEFAULT_PARAMS.minReal);
      assert.equal(await sys.publisher.read.publishEvery(), BigInt(DEFAULT_PARAMS.publishEvery));
      assert.equal((await sys.checkout.read.feeVault()).toLowerCase(), sys.vault.address.toLowerCase());
    });
  });

  void describe('happy path', function () {
    void it('pay -> receipt -> review -> publish -> finalize -> ERC-8004 feedback', async function () {
      const { sys, agentId } = await setup();

      // Pay 100 cUSDC: receipt issued, payer sees their own amount and spend.
      const { receiptId, hash } = await sys.pay(alice, agentId, 100n * UNIT);
      const paid = parseEventLogs({ abi: sys.checkout.abi, logs: (await sys.receiptOf(hash)).logs, eventName: 'Paid' });
      assert.equal(paid.length, 1);
      assert.deepEqual(Object.keys(paid[0].args).sort(), ['agentId', 'payer', 'payout', 'receiptId']);
      const [payer, rAgent, amountHandle, used] = await sys.checkout.read.getReceipt([receiptId]);
      assert.equal(payer.toLowerCase(), alice.account.address.toLowerCase());
      assert.equal(rAgent, agentId);
      assert.equal(used, false);
      const decrypt64 = (h: Hex, c: Hex, u: Hex) => fhevm.helpers.decryptUint64({ euint64: h, contractAddress: c, userAddress: u });
      assert.equal(await decrypt64(amountHandle, sys.checkout.address, alice.account.address), 100n * UNIT);
      assert.equal(
        await decrypt64(await sys.checkout.read.spendOf([agentId, alice.account.address]), sys.checkout.address, alice.account.address),
        100n * UNIT,
      );

      // Review it (score 4); the receipt is now used and the reviewer can read their own score.
      const reviewHash = await sys.review(alice, agentId, receiptId, 4);
      const reviewed = parseEventLogs({ abi: sys.book.abi, logs: (await sys.receiptOf(reviewHash)).logs, eventName: 'ReviewSubmitted' });
      assert.deepEqual(reviewed[0].args, { agentId, receiptId });
      assert.equal((await sys.checkout.read.getReceipt([receiptId]))[3], true);
      assert.equal(
        await fhevm.helpers.decryptUint8({ euint8: await sys.book.read.scoreOf([receiptId]), contractAddress: sys.book.address, userAddress: alice.account.address }),
        4,
      );

      // Two more paying reviewers -> 3 reviews -> publish allowed.
      await payAndReview(sys, bob, agentId, 200n * UNIT, 5);
      await payAndReview(sys, carol, agentId, 100n * UNIT, 3);
      assert.equal(await sys.book.read.reviewCount([agentId]), 3n);

      // Weighted average = (100*4 + 200*5 + 100*3) / 400 = 4.25 stars -> band 7 (lower edge 4.0).
      const expected = bandOf(100n * 4n + 200n * 5n + 100n * 3n, 400n, 3, 3);
      assert.equal(expected, 7);
      const pub = await sys.publish(agentId);
      assert.equal(pub.band, expected);

      const fb = await newFeedbackLog(sys, pub.finalizeHash);
      assert.ok(fb);
      assert.equal(fb.clientAddress.toLowerCase(), sys.publisher.address.toLowerCase());
      assert.equal(fb.value, BigInt(bandValue(7))); // 400 = 4.0 stars
      assert.equal(fb.valueDecimals, 2);
      assert.equal(fb.tag1, TAG1);
      assert.equal(fb.tag2, TAG2);
      assert.equal(fb.feedbackIndex, 1n);

      // The feedback file: data URI, hash = keccak256(JSON), ERC-8004 MUST fields present.
      const prefix = 'data:application/json;base64,';
      assert.ok(fb.feedbackURI.startsWith(prefix));
      const json = Buffer.from(fb.feedbackURI.slice(prefix.length), 'base64').toString('utf8');
      assert.equal(fb.feedbackHash, keccak256(toBytes(json)));
      const file = JSON.parse(json);
      assert.equal(file.agentRegistry, `eip155:31337:${getAddress(sys.identity.address)}`);
      assert.equal(file.agentId, Number(agentId));
      assert.equal(file.clientAddress, `eip155:31337:${getAddress(sys.publisher.address)}`);
      assert.match(file.createdAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
      assert.equal(file.value, 400);
      assert.equal(file.valueDecimals, 2);
      assert.equal(file.verifiedSpendBand.band, 7);
      assert.equal(file.verifiedSpendBand.minStars, '4.0');
      assert.equal(file.verifiedSpendBand.maxStars, '4.5');
      assert.equal(file.verifiedSpendBand.reviewCount, 3);
      assert.match(file.verifiedSpendBand.privacy, /stay encrypted/);
      const block = await (await viem.getPublicClient()).getBlock();
      assert.equal(file.createdAt, new Date(Number(block.timestamp) * 1000).toISOString().replace('.000Z', 'Z'));

      // Stored in the registry; getSummary filtered by the publisher shows exactly this band.
      const stored = await sys.reputation.read.readFeedback([agentId, sys.publisher.address, 1n]);
      assert.deepEqual(stored, [400n, 2, TAG1, TAG2, false]);
      assert.deepEqual(await sys.reputation.read.getSummary([agentId, [sys.publisher.address], TAG1, TAG2]), [1n, 400n, 2]);
      assert.equal(await sys.publisher.read.publishedBand([agentId]), 7);
      assert.equal(await sys.publisher.read.liveFeedbackIndex([agentId]), 1n);
    });

    void it('a later publish revokes the previous entry, so the summary always shows the current band', async function () {
      const { sys, agentId } = await setup();
      for (const p of [alice, bob, carol]) await payAndReview(sys, p, agentId, 100n * UNIT, 2);
      assert.equal((await sys.publish(agentId)).band, 3); // 2.0 stars
      for (const p of [dave, erin, alice]) await payAndReview(sys, p, agentId, 100n * UNIT, 5);
      const second = await sys.publish(agentId); // (300*2 + 300*5)/600 = 3.5 -> band 6
      assert.equal(second.band, 6);

      const revoked = parseEventLogs({ abi: sys.reputation.abi, logs: (await sys.receiptOf(second.finalizeHash)).logs, eventName: 'FeedbackRevoked' });
      assert.equal(revoked.length, 1);
      assert.equal(revoked[0].args.feedbackIndex, 1n);
      assert.equal((await sys.reputation.read.readFeedback([agentId, sys.publisher.address, 1n]))[4], true);
      assert.deepEqual(await sys.reputation.read.readFeedback([agentId, sys.publisher.address, 2n]), [350n, 2, TAG1, TAG2, false]);
      assert.equal(await sys.reputation.read.getLastIndex([agentId, sys.publisher.address]), 2n);
      assert.deepEqual(await sys.reputation.read.getSummary([agentId, [sys.publisher.address], TAG1, TAG2]), [1n, 350n, 2]);
      assert.deepEqual(await sys.reputation.read.getSummary([agentId, [sys.publisher.address], '', '']), [1n, 350n, 2]);
    });

    void it('pays agentWallet when set, the owner when it is cleared (as the deployed registry does on transfer)', async function () {
      const { sys, agentId } = await setup();
      const wallet = w[17];
      await sys.identity.write.setAgentWalletForTest([agentId, wallet.account.address], { account: agentOwner.account });
      assert.equal((await sys.checkout.read.payoutAddress([agentId])).toLowerCase(), wallet.account.address.toLowerCase());
      await sys.pay(alice, agentId, 50n * UNIT);
      assert.equal(await sys.balanceOf(wallet.account.address), 49n * UNIT);

      await sys.identity.write.transferFrom([agentOwner.account.address, agentOwner2.account.address, agentId], { account: agentOwner.account });
      assert.equal(await sys.identity.read.getAgentWallet([agentId]), '0x0000000000000000000000000000000000000000');
      assert.equal((await sys.checkout.read.payoutAddress([agentId])).toLowerCase(), agentOwner2.account.address.toLowerCase());
      await sys.pay(alice, agentId, 50n * UNIT);
      assert.equal(await sys.balanceOf(agentOwner2.account.address), 49n * UNIT);
    });
  });

  void describe('fee split', function () {
    const amounts = [1n, 49n, 50n, 51n, 99n, 100n, 149n, UNIT, 12_345_678n, 100n * UNIT, 1_000n * UNIT, 987_654_321_987n];
    for (const amount of amounts) {
      void it(`agent gets amount - floor(amount * 2%), the FeeVault gets the fee: ${amount} units`, async function () {
        const sys = await deploySystem(conn);
        const agentId = await sys.registerAgent(w[19]);
        await sys.mint(alice.account.address, amount);
        await sys.pay(alice, agentId, amount);
        const fee = feeOf(amount, 200n);
        assert.equal(await sys.balanceOf(w[19].account.address), amount - fee);
        // Nobody can decrypt the vault: read it through the test-only CleartextDB.
        assert.equal(await sys.raw.vaultBalance(), fee);
        assert.equal(await sys.balanceOf(alice.account.address), 0n);
        // The checkout passes everything on (test-only plaintext read: a contract cannot user-decrypt).
        assert.equal(await fhevm.cleartextDb.readUint64({ euint64: await sys.token.read.confidentialBalanceOf([sys.checkout.address]) }), 0n);
        if (amount % 50n === 0n) {
          // Exactly 98% / 2% whenever 2% is a whole number of units.
          assert.equal((amount - fee) * 100n, amount * 98n);
          assert.equal(fee * 100n, amount * 2n);
        } else {
          // Otherwise the fee rounds DOWN (at most 1 unit = 0.000001 cUSDC, in the agent's favour).
          assert.ok(fee * 10_000n <= amount * 200n && (fee + 1n) * 10_000n > amount * 200n);
        }
      });
    }

    void it('many payments: totals still split exactly, the checkout keeps nothing', async function () {
      const sys = await deploySystem(conn);
      const agentId = await sys.registerAgent(w[19]);
      const list = [3n * UNIT, 7n * UNIT + 13n, 50n, 999_999n, 250n * UNIT];
      let total = 0n;
      let fees = 0n;
      await sys.mint(alice.account.address, 1_000n * UNIT);
      for (const a of list) {
        await sys.pay(alice, agentId, a);
        total += a;
        fees += feeOf(a, 200n);
      }
      assert.equal(await sys.raw.vaultBalance(), fees);
      assert.equal(await sys.balanceOf(w[19].account.address), total - fees);
      assert.equal(await fhevm.cleartextDb.readUint64({ euint64: await sys.token.read.confidentialBalanceOf([sys.checkout.address]) }), 0n);
    });
  });

  void describe('attacks are rejected', function () {
    void it('reusing a receipt', async function () {
      const { sys, agentId } = await setup();
      const r = await payAndReview(sys, alice, agentId, 10n * UNIT, 5);
      await viem.assertions.revertWithCustomError(sys.review(alice, agentId, r, 5), sys.checkout, 'ReceiptAlreadyUsed');
      assert.equal(await sys.book.read.reviewCount([agentId]), 1n);
    });

    void it("reviewing with someone else's receipt", async function () {
      const { sys, agentId } = await setup();
      const { receiptId } = await sys.pay(alice, agentId, 10n * UNIT);
      await viem.assertions.revertWithCustomError(sys.review(bob, agentId, receiptId, 1), sys.checkout, 'NotReceiptPayer');
      await viem.assertions.revertWithCustomError(sys.review(agentOwner, agentId, receiptId, 5), sys.checkout, 'NotReceiptPayer');
      // Alice can still use it.
      await sys.review(alice, agentId, receiptId, 4);
    });

    void it('reviewing without paying', async function () {
      const { sys, agentId } = await setup();
      await viem.assertions.revertWithCustomError(sys.review(alice, agentId, 0n, 5), sys.checkout, 'UnknownReceipt');
      await viem.assertions.revertWithCustomError(sys.review(alice, agentId, 1n, 5), sys.checkout, 'UnknownReceipt');
      await viem.assertions.revertWithCustomError(sys.review(alice, agentId, 999n, 5), sys.checkout, 'UnknownReceipt');
      assert.equal(await sys.book.read.reviewCount([agentId]), 0n);
    });

    void it("reviewing a different agent than the receipt's", async function () {
      const { sys, agentId } = await setup();
      const other = await sys.registerAgent(agentOwner2);
      const { receiptId } = await sys.pay(alice, agentId, 10n * UNIT);
      await viem.assertions.revertWithCustomError(sys.review(alice, other, receiptId, 5), sys.book, 'WrongAgent');
      assert.equal(await sys.book.read.reviewCount([other]), 0n);
      assert.equal((await sys.checkout.read.getReceipt([receiptId]))[3], false); // still unused
    });

    void it('publishing before PUBLISH_EVERY new reviews', async function () {
      const { sys, agentId } = await setup();
      await viem.assertions.revertWithCustomError(sys.publisher.write.requestPublish([agentId]), sys.publisher, 'NotEnoughNewReviews');
      await payAndReview(sys, alice, agentId, 10n * UNIT, 5);
      await payAndReview(sys, bob, agentId, 10n * UNIT, 5);
      await viem.assertions.revertWithCustomError(sys.publisher.write.requestPublish([agentId]), sys.publisher, 'NotEnoughNewReviews');
      await payAndReview(sys, carol, agentId, 10n * UNIT, 5);
      await sys.publish(agentId);
      await payAndReview(sys, dave, agentId, 10n * UNIT, 5);
      await payAndReview(sys, erin, agentId, 10n * UNIT, 5);
      await viem.assertions.revertWithCustomError(sys.publisher.write.requestPublish([agentId]), sys.publisher, 'NotEnoughNewReviews');
    });

    async function pendingPublish() {
      const { sys, agentId } = await setup();
      for (const p of [alice, bob, carol]) await payAndReview(sys, p, agentId, 10n * UNIT, 4);
      const req = await sys.requestPublish(agentId);
      return { sys, agentId, req };
    }

    void it('finalizing with a forged cleartext (genuine proof)', async function () {
      const { sys, agentId, req } = await pendingPublish();
      await rejectsWithProtocolError(sys.finalize(agentId, 9, req.proof), /KMSInvalidSigner|0x6475522d/);
      await rejectsWithProtocolError(sys.finalize(agentId, 0, req.proof), /KMSInvalidSigner|0x6475522d/);
      assert.equal(await sys.reputation.read.getLastIndex([agentId, sys.publisher.address]), 0n);
    });

    void it('finalizing with an empty proof', async function () {
      const { sys, agentId, req } = await pendingPublish();
      await rejectsWithProtocolError(sys.finalize(agentId, req.band, '0x'), /EmptyDecryptionProof/);
    });

    void it('finalizing with a corrupted proof', async function () {
      const { sys, agentId, req } = await pendingPublish();
      const lastByte = parseInt(req.proof.slice(-2), 16) ^ 0xff;
      const corrupted = `${req.proof.slice(0, -2)}${lastByte.toString(16).padStart(2, '0')}` as Hex;
      await rejectsWithProtocolError(sys.finalize(agentId, req.band, corrupted), /KMSInvalidSigner|0x6475522d/);
    });

    void it("finalizing with another handle's proof", async function () {
      const { sys, agentId, req } = await pendingPublish();
      const other = await sys.registerAgent(agentOwner2);
      for (const p of [dave, erin, whale]) await payAndReview(sys, p, other, 10n * UNIT, 2);
      const otherReq = await sys.requestPublish(other);
      assert.notEqual(otherReq.handle, req.handle);
      await rejectsWithProtocolError(sys.finalize(agentId, otherReq.band, otherReq.proof), /KMSInvalidSigner|0x6475522d/);
      // ... and the old proof of a replaced request no longer matches the new pending handle.
      for (const p of [dave, erin, whale]) await payAndReview(sys, p, agentId, 10n * UNIT, 1);
      const newer = await sys.requestPublish(agentId);
      await rejectsWithProtocolError(sys.finalize(agentId, req.band, req.proof), /KMSInvalidSigner|0x6475522d/);
      await sys.finalize(agentId, newer.band, newer.proof);
    });

    void it('replaying a finalize', async function () {
      const { sys, agentId, req } = await pendingPublish();
      await sys.finalize(agentId, req.band, req.proof);
      await viem.assertions.revertWithCustomError(sys.finalize(agentId, req.band, req.proof), sys.publisher, 'NoPendingPublish');
      assert.equal(await sys.reputation.read.getLastIndex([agentId, sys.publisher.address]), 1n);
    });

    void it('finalizing when nothing was requested', async function () {
      const { sys, agentId } = await setup();
      await viem.assertions.revertWithCustomError(sys.finalize(agentId, 5, '0x'), sys.publisher, 'NoPendingPublish');
    });

    void it('calling the receiver callback directly (not the token)', async function () {
      const { sys, agentId } = await setup();
      const fakeAmount = (await fhevm.helpers.encryptUint64({ value: 5n, contractAddress: sys.checkout.address, userAddress: alice.account.address })).externalEuint64;
      await viem.assertions.revertWithCustomError(
        sys.checkout.write.onConfidentialTransferReceived([alice.account.address, alice.account.address, fakeAmount, `0x${agentId.toString(16).padStart(64, '0')}`], { account: alice.account }),
        sys.checkout,
        'NotToken',
      );
    });

    void it('consuming a receipt from anywhere but the ReviewBook', async function () {
      const { sys, agentId } = await setup();
      const { receiptId } = await sys.pay(alice, agentId, 10n * UNIT);
      await viem.assertions.revertWithCustomError(
        sys.checkout.write.consumeReceipt([receiptId, alice.account.address], { account: alice.account }),
        sys.checkout,
        'NotReviewBook',
      );
    });

    void it('paying an agent that does not exist (whole transfer reverts, nothing moves)', async function () {
      const { sys } = await setup();
      await viem.assertions.revertWithCustomError(sys.pay(alice, 424242n, 10n * UNIT), sys.checkout, 'UnknownAgent');
      assert.equal(await sys.balanceOf(alice.account.address), 10_000n * UNIT);
      assert.equal(await sys.checkout.read.receiptCount(), 0n);
    });

    void it('a score encrypted by someone other than the sender', async function () {
      const { sys, agentId } = await setup();
      const { receiptId } = await sys.pay(alice, agentId, 10n * UNIT);
      const enc = await sys.encryptScore(bob, 5); // bound to bob
      await rejectsWithProtocolError(
        sys.book.write.submitReview([agentId, receiptId, enc.externalEuint8, enc.inputProof], { account: alice.account }),
        /InvalidSigner/,
      );
    });
  });

  void describe('weight rules', function () {
    void it('scores are clamped to 1..5', async function () {
      const { sys, agentId } = await setup();
      const r0 = await payAndReview(sys, alice, agentId, 10n * UNIT, 0);
      const r9 = await payAndReview(sys, bob, agentId, 10n * UNIT, 200);
      const read = async (r: bigint, u: Hex) => fhevm.helpers.decryptUint8({ euint8: await sys.book.read.scoreOf([r]), contractAddress: sys.book.address, userAddress: u });
      assert.equal(await read(r0, alice.account.address), 1);
      assert.equal(await read(r9, bob.account.address), 5);
    });

    void it('a payment below MIN_PAYMENT has zero effect on the band (and is not a real review)', async function () {
      const { sys, agentId } = await setup();
      for (const p of [alice, bob, carol]) await payAndReview(sys, p, agentId, 20n * UNIT, 5);
      const before = await sys.raw.totals(agentId);
      // Three sub-minimum payments with the worst score.
      for (const p of [dave, erin, whale]) await payAndReview(sys, p, agentId, DEFAULT_PARAMS.minPayment - 1n, 1);
      assert.deepEqual(await sys.raw.totals(agentId), before);
      assert.equal((await sys.publish(agentId)).band, 9);
    });

    void it('only sub-minimum payments never reach MIN_REAL_REVIEWS', async function () {
      const { sys, agentId } = await setup();
      await payAndReview(sys, alice, agentId, 20n * UNIT, 5);
      await payAndReview(sys, bob, agentId, 20n * UNIT, 5);
      for (const p of [carol, dave, erin, whale]) await payAndReview(sys, p, agentId, 999_999n, 5);
      assert.equal((await sys.raw.totals(agentId)).realPayerCount, 2);
      assert.equal((await sys.publish(agentId)).band, 0);
    });

    void it('an underfunded payment moves 0, gets a 0-amount receipt and zero weight', async function () {
      const { sys, agentId } = await setup();
      await sys.mint(poor.account.address, 10n * UNIT);
      const { receiptId } = await sys.pay(poor, agentId, 500n * UNIT);
      assert.equal(await sys.balanceOf(poor.account.address), 10n * UNIT); // nothing moved
      assert.equal(await sys.balanceOf(agentOwner.account.address), 0n);
      const [, , amount] = await sys.checkout.read.getReceipt([receiptId]);
      assert.equal(await fhevm.helpers.decryptUint64({ euint64: amount, contractAddress: sys.checkout.address, userAddress: poor.account.address }), 0n);
      await sys.review(poor, agentId, receiptId, 1);
      assert.deepEqual(await sys.raw.totals(agentId), { weightedSum: 0n, totalWeight: 0n, realPayerCount: 0 });
      assert.equal(await sys.raw.counted(agentId, poor.account.address), false);
      assert.equal(await sys.raw.capLeft(agentId, poor.account.address), DEFAULT_PARAMS.cap);
    });

    void it('a whale paying far above CAP moves the band no more than a payer at CAP', async function () {
      const { sys, agentId } = await setup();
      const capAgent = await sys.registerAgent(agentOwner2);
      await sys.mint(whale.account.address, 1_000_000n * UNIT);
      for (const id of [agentId, capAgent]) {
        for (const p of [alice, bob, carol]) await payAndReview(sys, p, id, 300n * UNIT, 5);
      }
      await payAndReview(sys, whale, agentId, 1_000_000n * UNIT, 1); // 1000x the cap
      await payAndReview(sys, dave, capAgent, DEFAULT_PARAMS.cap, 1); // exactly the cap
      for (const id of [agentId, capAgent]) await payAndReview(sys, erin, id, 10n * UNIT, 5);
      const tWhale = await sys.raw.totals(agentId);
      const tCap = await sys.raw.totals(capAgent);
      assert.deepEqual(tWhale, tCap);
      const [bWhale, bCap] = [(await sys.publish(agentId)).band, (await sys.publish(capAgent)).band];
      assert.equal(bWhale, bCap);
      // (900*5 + 1000*1 + 10*5) / 1910 = 2.90 stars -> band 4 (2.5)
      assert.equal(bWhale, 4);
    });

    void it("capLeft is shared across one payer's receipts for the same agent, and separate per agent", async function () {
      const { sys, agentId } = await setup();
      const other = await sys.registerAgent(agentOwner2);
      const r1 = await sys.pay(alice, agentId, 600n * UNIT);
      const r2 = await sys.pay(alice, agentId, 600n * UNIT);
      const r3 = await sys.pay(alice, agentId, 600n * UNIT);
      await sys.review(alice, agentId, r1.receiptId, 5);
      assert.equal(await sys.raw.capLeft(agentId, alice.account.address), 400n * UNIT);
      await sys.review(alice, agentId, r2.receiptId, 5);
      assert.equal(await sys.raw.capLeft(agentId, alice.account.address), 0n);
      await sys.review(alice, agentId, r3.receiptId, 1);
      const t = await sys.raw.totals(agentId);
      assert.equal(t.totalWeight, 1_000n * UNIT); // 600 + 400 + 0
      assert.equal(t.weightedSum, 5_000n * UNIT); // the third review (score 1) had no weight
      assert.equal(t.realPayerCount, 1); // three real receipts, ONE distinct payer
      // Another agent: Alice's cap there is untouched.
      await payAndReview(sys, alice, other, 700n * UNIT, 3);
      assert.equal(await sys.raw.capLeft(other, alice.account.address), 300n * UNIT);
      // Other payers are not affected by Alice's cap.
      await payAndReview(sys, bob, agentId, 700n * UNIT, 1);
      assert.equal(await sys.raw.capLeft(agentId, bob.account.address), 300n * UNIT);
    });
  });

  void describe('privacy', function () {
    async function reviewed() {
      const { sys, agentId } = await setup();
      const ra = await payAndReview(sys, alice, agentId, 70n * UNIT, 4);
      const rb = await payAndReview(sys, bob, agentId, 30n * UNIT, 2);
      await payAndReview(sys, carol, agentId, 10n * UNIT, 5);
      return { sys, agentId, ra, rb };
    }

    void it('nobody can decrypt weightedSum, totalWeight, realPayerCount, capLeft or counted: not outsiders, not the deployer, not the agent owner, not the reviewers', async function () {
      const { sys, agentId } = await reviewed();
      const ws = await sys.book.read.weightedSumOf([agentId]);
      const tw = await sys.book.read.totalWeightOf([agentId]);
      const rc = await sys.book.read.realPayerCountOf([agentId]);
      const cap = await sys.book.read.capLeftOf([agentId, alice.account.address]);
      const counted = await sys.book.read.countedOf([agentId, alice.account.address]);
      for (const u of [outsider, outsider2, deployer, agentOwner, alice, bob]) {
        for (const contract of [sys.book.address, sys.publisher.address]) {
          await assert.rejects(fhevm.helpers.decryptUint64({ euint64: ws, contractAddress: contract, userAddress: u.account.address }));
          await assert.rejects(fhevm.helpers.decryptUint64({ euint64: tw, contractAddress: contract, userAddress: u.account.address }));
          await assert.rejects(fhevm.helpers.decryptUint32({ euint32: rc, contractAddress: contract, userAddress: u.account.address }));
          await assert.rejects(fhevm.helpers.decryptUint64({ euint64: cap, contractAddress: contract, userAddress: u.account.address }));
          await assert.rejects(fhevm.helpers.decryptBool({ ebool: counted, contractAddress: contract, userAddress: u.account.address }));
        }
      }
      await assert.rejects(fhevm.helpers.decryptPublicUint64({ euint64: ws }));
      await assert.rejects(fhevm.helpers.decryptPublicUint64({ euint64: tw }));
      await assert.rejects(fhevm.helpers.decryptPublicUint32({ euint32: rc }));
      await assert.rejects(fhevm.helpers.decryptPublicUint64({ euint64: cap }));
      await assert.rejects(fhevm.helpers.decryptPublicBool({ ebool: counted }));
    });

    void it('fees: the deployer/owner (or anyone) cannot decrypt the FeeVault balance or any single fee', async function () {
      const { sys, agentId } = await setup();
      const feeHandles: Hex[] = [];
      for (const [p, amount] of [[alice, 70n * UNIT], [bob, 30n * UNIT], [carol, 12_345_678n]] as const) {
        const { hash } = await sys.pay(p, agentId, amount);
        const transfers = parseEventLogs({ abi: sys.token.abi, logs: (await sys.receiptOf(hash)).logs, eventName: 'ConfidentialTransfer' });
        const toVault = transfers.filter((t) => t.args.to.toLowerCase() === sys.vault.address.toLowerCase());
        assert.equal(toVault.length, 1, 'exactly one fee transfer per payment');
        feeHandles.push(toVault[0].args.amount);
      }
      const vaultBalance = await sys.vault.read.balanceHandle();
      // Sanity (test-only CleartextDB): the handles really are the fees.
      assert.equal(await sys.raw.vaultBalance(), feeOf(70n * UNIT, 200n) + feeOf(30n * UNIT, 200n) + feeOf(12_345_678n, 200n));
      assert.equal(await fhevm.cleartextDb.readUint64({ euint64: feeHandles[0] }), feeOf(70n * UNIT, 200n));

      const people = [deployer, outsider, outsider2, agentOwner, alice, bob, carol];
      const contracts = [sys.token.address, sys.vault.address, sys.checkout.address];
      for (const u of people) {
        for (const contract of contracts) {
          await assert.rejects(fhevm.helpers.decryptUint64({ euint64: vaultBalance, contractAddress: contract, userAddress: u.account.address }));
          for (const fee of feeHandles) {
            await assert.rejects(fhevm.helpers.decryptUint64({ euint64: fee, contractAddress: contract, userAddress: u.account.address }));
          }
        }
        // Nobody can make a fee or the vault balance public through the token either.
        for (const handle of [vaultBalance, ...feeHandles]) {
          await viem.assertions.revertWithCustomError(
            sys.token.write.requestDiscloseEncryptedAmount([handle], { account: u.account }),
            sys.token,
            'ERC7984UnauthorizedUseOfEncryptedAmount',
          );
        }
      }
      await assert.rejects(fhevm.helpers.decryptPublicUint64({ euint64: vaultBalance }));
      for (const fee of feeHandles) await assert.rejects(fhevm.helpers.decryptPublicUint64({ euint64: fee }));
    });

    void it("a payer decrypts only their own amount, spend and score; nobody else decrypts them", async function () {
      const { sys, agentId, ra, rb } = await reviewed();
      const amountA = (await sys.checkout.read.getReceipt([ra]))[2];
      const spendA = await sys.checkout.read.spendOf([agentId, alice.account.address]);
      const scoreA = await sys.book.read.scoreOf([ra]);
      const scoreB = await sys.book.read.scoreOf([rb]);
      const c = sys.checkout.address;
      assert.equal(await fhevm.helpers.decryptUint64({ euint64: amountA, contractAddress: c, userAddress: alice.account.address }), 70n * UNIT);
      assert.equal(await fhevm.helpers.decryptUint64({ euint64: spendA, contractAddress: c, userAddress: alice.account.address }), 70n * UNIT);
      assert.equal(await fhevm.helpers.decryptUint8({ euint8: scoreA, contractAddress: sys.book.address, userAddress: alice.account.address }), 4);
      await assert.rejects(fhevm.helpers.decryptUint8({ euint8: scoreB, contractAddress: sys.book.address, userAddress: alice.account.address }));
      for (const u of [outsider, deployer, agentOwner, bob]) {
        await assert.rejects(fhevm.helpers.decryptUint64({ euint64: amountA, contractAddress: c, userAddress: u.account.address }));
        await assert.rejects(fhevm.helpers.decryptUint64({ euint64: spendA, contractAddress: c, userAddress: u.account.address }));
        await assert.rejects(fhevm.helpers.decryptUint8({ euint8: scoreA, contractAddress: sys.book.address, userAddress: u.account.address }));
      }
      await assert.rejects(fhevm.helpers.decryptPublicUint64({ euint64: amountA }));
      await assert.rejects(fhevm.helpers.decryptPublicUint8({ euint8: scoreA }));
    });

    void it('only the band becomes public', async function () {
      const { sys, agentId } = await reviewed();
      const req = await sys.requestPublish(agentId);
      assert.equal(await fhevm.helpers.decryptPublicUint8({ euint8: req.handle }), req.band);
      await assert.rejects(fhevm.helpers.decryptPublicUint64({ euint64: await sys.book.read.weightedSumOf([agentId]) }));
      await assert.rejects(fhevm.helpers.decryptPublicUint64({ euint64: await sys.book.read.totalWeightOf([agentId]) }));
    });

    void it('expected: the agent sees its own incoming payments, but never a score', async function () {
      // Documented in docs/design/phase1-contracts.md: an agent decrypts what it RECEIVES (its revenue,
      // net = 98%), as any merchant does. It never sees a score, weight or total.
      const { sys, ra, rb } = await reviewed();
      assert.equal(await sys.balanceOf(agentOwner.account.address), 110n * UNIT - feeOf(70n * UNIT, 200n) - feeOf(30n * UNIT, 200n) - feeOf(10n * UNIT, 200n));
      for (const r of [ra, rb]) {
        await assert.rejects(fhevm.helpers.decryptUint8({ euint8: await sys.book.read.scoreOf([r]), contractAddress: sys.book.address, userAddress: agentOwner.account.address }));
      }
    });
  });

  void describe('privacy threshold (MIN_REAL_REVIEWS distinct real payers)', function () {
    async function expectNothingPosted(sys: System, agentId: bigint) {
      const req = await sys.requestPublish(agentId);
      assert.equal(req.band, 0);
      const fin = await sys.finalize(agentId, req.band, req.proof);
      const logs = parseEventLogs({ abi: sys.publisher.abi, logs: (await sys.receiptOf(fin)).logs, eventName: 'InsufficientData' });
      assert.equal(logs.length, 1);
      assert.equal(await sys.reputation.read.getLastIndex([agentId, sys.publisher.address]), 0n);
      assert.deepEqual(await sys.reputation.read.getSummary([agentId, [sys.publisher.address], TAG1, TAG2]), [0n, 0n, 0]);
    }

    void it('one payer with 3+ real receipts alone: band 0, nothing posted', async function () {
      const { sys, agentId } = await setup();
      for (let i = 0; i < 4; i++) await payAndReview(sys, alice, agentId, 100n * UNIT, 5);
      assert.equal((await sys.raw.totals(agentId)).realPayerCount, 1);
      await expectNothingPosted(sys, agentId);
      // Two more receipts from a second payer still make only 2 distinct payers.
      for (let i = 0; i < 3; i++) await payAndReview(sys, bob, agentId, 100n * UNIT, 5);
      assert.equal((await sys.raw.totals(agentId)).realPayerCount, 2);
      await expectNothingPosted(sys, agentId);
    });

    void it('a payer whose first receipt is below MIN_PAYMENT and second is real is counted exactly once', async function () {
      const { sys, agentId } = await setup();
      await payAndReview(sys, alice, agentId, DEFAULT_PARAMS.minPayment - 1n, 5); // not real
      assert.equal(await sys.raw.counted(agentId, alice.account.address), false);
      assert.equal((await sys.raw.totals(agentId)).realPayerCount, 0);
      await payAndReview(sys, alice, agentId, 5n * UNIT, 4); // real: counted now
      assert.equal(await sys.raw.counted(agentId, alice.account.address), true);
      assert.equal((await sys.raw.totals(agentId)).realPayerCount, 1);
      await payAndReview(sys, alice, agentId, 5n * UNIT, 4); // real again: NOT counted again
      await payAndReview(sys, alice, agentId, 1n, 4); // tiny again: stays counted
      assert.equal(await sys.raw.counted(agentId, alice.account.address), true);
      assert.equal((await sys.raw.totals(agentId)).realPayerCount, 1);
      await expectNothingPosted(sys, agentId);
      // Two more distinct real payers (bob twice: still one) -> 3 -> the band is revealed.
      await payAndReview(sys, bob, agentId, 5n * UNIT, 4);
      await payAndReview(sys, carol, agentId, 5n * UNIT, 4);
      await payAndReview(sys, bob, agentId, 5n * UNIT, 4);
      assert.equal((await sys.raw.totals(agentId)).realPayerCount, 3);
      const pub = await sys.publish(agentId);
      assert.equal(pub.band, 7); // all real weight scored 4 -> 4.0 stars
    });

    void it('three distinct real payers: the band is revealed and posted', async function () {
      const { sys, agentId } = await setup();
      for (const p of [alice, bob, carol]) await payAndReview(sys, p, agentId, 2n * UNIT, 2);
      assert.equal((await sys.raw.totals(agentId)).realPayerCount, 3);
      const pub = await sys.publish(agentId);
      assert.equal(pub.band, 3); // 2.0 stars
      assert.deepEqual(await sys.reputation.read.getSummary([agentId, [sys.publisher.address], TAG1, TAG2]), [1n, 200n, 2]);
    });

    void it('fewer than MIN_REAL_REVIEWS real payers: band 0, InsufficientData, nothing posted', async function () {
      const { sys, agentId } = await setup();
      await payAndReview(sys, alice, agentId, 50n * UNIT, 5);
      await payAndReview(sys, bob, agentId, 50n * UNIT, 5);
      await payAndReview(sys, carol, agentId, 1n, 5); // not real
      const req = await sys.requestPublish(agentId);
      assert.equal(req.band, 0);
      const fin = await sys.finalize(agentId, req.band, req.proof);
      const logs = parseEventLogs({ abi: sys.publisher.abi, logs: (await sys.receiptOf(fin)).logs, eventName: 'InsufficientData' });
      assert.equal(logs.length, 1);
      assert.equal(await sys.reputation.read.getLastIndex([agentId, sys.publisher.address]), 0n);
      assert.deepEqual(await sys.reputation.read.getSummary([agentId, [sys.publisher.address], TAG1, TAG2]), [0n, 0n, 0]);
      assert.equal(await sys.publisher.read.publishedBand([agentId]), 0);

      // Three more real reviews later: now it publishes.
      for (const p of [dave, erin, whale]) await payAndReview(sys, p, agentId, 50n * UNIT, 3);
      const next = await sys.publish(agentId); // (100*5 + 150*3)/250 = 3.8 -> band 6
      assert.equal(next.band, 6);
      assert.equal(await sys.reputation.read.getLastIndex([agentId, sys.publisher.address]), 1n);
    });
  });

  void describe('owner self-review through fresh wallets', function () {
    void it('works, and costs only the 2% fee to lift the band by 0.5 stars', async function () {
      const { sys, agentId } = await setup();
      const model = new ReviewModel(DEFAULT_PARAMS);
      const honest = [alice, bob, carol];
      for (const p of honest) {
        model.mint(p.account.address, 10_000n * UNIT);
        const { receiptId } = model.pay(p.account.address, agentId, agentOwner.account.address, sys.vault.address, 100n * UNIT);
        model.review(receiptId, 3);
        await payAndReview(sys, p, agentId, 100n * UNIT, 3);
      }
      const base = await sys.publish(agentId);
      assert.equal(base.band, 5); // 3.0 stars
      assert.equal(model.band(agentId), 5);

      // The smallest extra spend (score 5) that lifts the band to 6, spread over PUBLISH_EVERY fresh wallets.
      const t = model.totals(agentId);
      const needed = weightToNextBand(t.weightedSum, t.totalWeight, 5);
      const n = DEFAULT_PARAMS.publishEvery;
      const per = (needed + BigInt(n) - 1n) / BigInt(n);
      const ownerBefore = await sys.balanceOf(agentOwner.account.address);
      const vaultBefore = await sys.raw.vaultBalance();
      for (const wallet of fresh.slice(0, n)) {
        model.mint(wallet.account.address, 10_000n * UNIT);
        const { receiptId } = model.pay(wallet.account.address, agentId, agentOwner.account.address, sys.vault.address, per);
        model.review(receiptId, 5);
        await payAndReview(sys, wallet, agentId, per, 5);
      }
      const lifted = await sys.publish(agentId);
      assert.equal(lifted.band, 6); // 3.5 stars: the self-review worked
      assert.equal(model.band(agentId), 6);

      const spent = per * BigInt(n);
      const backToOwner = (await sys.balanceOf(agentOwner.account.address)) - ownerBefore;
      const feePaid = (await sys.raw.vaultBalance()) - vaultBefore;
      assert.equal(spent - backToOwner, feePaid); // the owner's real loss is the fee only
      assert.equal(feePaid, fresh.slice(0, n).reduce((s) => s + feeOf(per, 200n), 0n));

      // Cost table for the README: honest reviewers at 3.0 stars, owner buys +0.5 star with score-5 reviews.
      const rows: string[] = [];
      for (const honestVolume of [300n, 3_000n, 30_000n, 300_000n]) {
        const tw = honestVolume * UNIT;
        const x = weightToNextBand(tw * 3n, tw, 5);
        const wallets = (x + DEFAULT_PARAMS.cap - 1n) / DEFAULT_PARAMS.cap;
        const fee = feeOf(x, 200n);
        rows.push(
          `  honest spend ${String(honestVolume).padStart(7)} cUSDC @3.0 -> owner must route ${(Number(x) / 1e6).toFixed(2).padStart(10)} cUSDC through >= ${String(wallets > 3n ? wallets : 3n).padStart(3)} fresh wallets; fee lost = ${(Number(fee) / 1e6).toFixed(2).padStart(8)} cUSDC`,
        );
      }
      console.log(
        `\n    [self-review] on-chain: honest 3 x 100 cUSDC @3 = band 5; owner paid ${n} x ${Number(per) / 1e6} cUSDC @5 from fresh wallets -> band 6; ` +
          `owner got ${Number(backToOwner) / 1e6} back, net cost = fee ${Number(feePaid) / 1e6} cUSDC (+ gas)\n` +
          `    [self-review] cost to move the band 3.0 -> 3.5 stars (2% fee, cap ${Number(DEFAULT_PARAMS.cap) / 1e6} cUSDC per wallet):\n${rows.join('\n')}`,
      );
    });
  });

  void describe('gas and HCU (mock mode)', function () {
    void it('every call fits the BSC testnet HCU limits (20M per tx, 5M depth)', async function () {
      const { sys, agentId } = await setup();
      const measure = async (hash: Hex) => {
        const r = await sys.receiptOf(hash);
        const hcu = await fhevm.computeTransactionHCU(hash);
        return { gas: r.gasUsed, hcu: hcu.globalHCU, depth: hcu.maxHCUDepth };
      };
      const pay1 = await sys.pay(alice, agentId, 100n * UNIT);
      const payFirst = await measure(pay1.hash);
      const pay2 = await sys.pay(alice, agentId, 100n * UNIT);
      const payRepeat = await measure(pay2.hash);
      const reviewFirst = await measure(await sys.review(alice, agentId, pay1.receiptId, 4));
      const reviewRepeat = await measure(await sys.review(alice, agentId, pay2.receiptId, 4));
      await payAndReview(sys, bob, agentId, 50n * UNIT, 5);
      await payAndReview(sys, carol, agentId, 50n * UNIT, 5); // 3 distinct real payers
      const pub1 = await sys.requestPublish(agentId);
      assert.ok(pub1.band > 0);
      const request = await measure(pub1.hash);
      const finalizeFirst = await measure(await sys.finalize(agentId, pub1.band, pub1.proof));
      for (const p of [dave, erin, fresh[0]]) await payAndReview(sys, p, agentId, 50n * UNIT, 2);
      const pub2 = await sys.requestPublish(agentId);
      const finalizeRevoke = await measure(await sys.finalize(agentId, pub2.band, pub2.proof));

      const rows = { payFirst, payRepeat, reviewFirst, reviewRepeat, request, finalizeFirst, finalizeRevoke };
      for (const [name, m] of Object.entries(rows)) {
        assert.ok(m.hcu <= HCU_MAX_PER_TX, `${name} HCU ${m.hcu}`);
        assert.ok(m.depth <= HCU_MAX_DEPTH_PER_TX, `${name} depth ${m.depth}`);
      }
      assert.equal(finalizeFirst.hcu, 0);
      console.log(
        '\n' +
          Object.entries(rows)
            .map(([k, m]) => `    [gas/hcu] ${k.padEnd(15)} gas ${String(m.gas).padStart(9)}   HCU ${String(m.hcu).padStart(10)}   depth ${String(m.depth).padStart(9)}`)
            .join('\n'),
      );
    });
  });
});
