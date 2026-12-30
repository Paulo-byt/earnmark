// Shared fixture: deploys token + ERC-8004 mocks + the three contracts on the in-process mock FHEVM and wraps
// the user flows (pay, review, publish, finalize) and the reads the tests need. Used by the tests and by
// scripts/phase1-gas.ts. Local mock mode only: nothing here can touch a real network.
import type { network } from 'hardhat';
import { type Hex, encodeAbiParameters, zeroHash } from 'viem';

import { DEFAULT_PARAMS, type Params } from './bandModel.js';

export type Connection = Awaited<ReturnType<typeof network.create>>;
type Wallet = Awaited<ReturnType<Connection['viem']['getWalletClients']>>[number];

export type System = Awaited<ReturnType<typeof deploySystem>>;

export async function deploySystem(conn: Connection, params: Params = DEFAULT_PARAMS) {
  const { viem, fhevm } = conn;
  const publicClient = await viem.getPublicClient();

  const identity = await viem.deployContract('IdentityRegistryMock');
  const reputation = await viem.deployContract('ReputationRegistryMock', [identity.address]);
  const token = await viem.deployContract('ConfidentialTokenMock');
  const vault = await viem.deployContract('FeeVault', [token.address]);
  const checkout = await viem.deployContract('ReviewCheckout', [
    token.address,
    identity.address,
    vault.address,
    params.feeBps,
  ]);
  const book = await viem.deployContract('ReviewBook', [checkout.address, params.cap, params.minPayment]);
  const publisher = await viem.deployContract('ScorePublisher', [
    book.address,
    reputation.address,
    identity.address,
    params.minReal,
    BigInt(params.publishEvery),
  ]);
  await checkout.write.setReviewBook([book.address]);
  await book.write.setScorePublisher([publisher.address]);

  const receiptOf = async (hash: Hex) => publicClient.waitForTransactionReceipt({ hash });

  async function registerAgent(owner: Wallet) {
    const { result } = await identity.simulate.register({ account: owner.account });
    await identity.write.register({ account: owner.account });
    return result;
  }

  async function mint(to: Hex, amount: bigint) {
    await token.write.mint([to, amount]);
  }

  /** Pays `agentId` through token.confidentialTransferAndCall. The amount is encrypted for the token. */
  async function pay(payer: Wallet, agentId: bigint, amount: bigint) {
    const enc = await fhevm.helpers.encryptUint64({
      value: amount,
      contractAddress: token.address,
      userAddress: payer.account.address,
    });
    const hash = await token.write.confidentialTransferAndCall(
      [checkout.address, enc.externalEuint64, enc.inputProof, encodeAbiParameters([{ type: 'uint256' }], [agentId])],
      { account: payer.account },
    );
    const receiptId = await checkout.read.receiptCount();
    return { receiptId, hash };
  }

  /** Encrypts `score` (0..255; the contract clamps to 1..5) for the ReviewBook and submits it. */
  async function encryptScore(reviewer: Wallet, score: number) {
    return fhevm.helpers.encryptUint8({ value: score, contractAddress: book.address, userAddress: reviewer.account.address });
  }

  async function review(reviewer: Wallet, agentId: bigint, receiptId: bigint, score: number) {
    const enc = await encryptScore(reviewer, score);
    return book.write.submitReview([agentId, receiptId, enc.externalEuint8, enc.inputProof], {
      account: reviewer.account,
    });
  }

  /** requestPublish, then the public decryption of the band with its KMS proof (what a relayer returns). */
  async function requestPublish(agentId: bigint, caller?: Wallet) {
    const hash = await publisher.write.requestPublish([agentId], caller ? { account: caller.account } : {});
    const handle = await publisher.read.pendingBandOf([agentId]);
    const pub = await fhevm.helpers.decryptPublicUint8WithSignatures({ euint8: handle });
    return { hash, handle, band: pub.clearValue, proof: pub.checkSignaturesArgs.decryptionProof };
  }

  async function finalize(agentId: bigint, band: number, proof: Hex) {
    return publisher.write.finalizePublish([agentId, band, proof]);
  }

  async function publish(agentId: bigint) {
    const req = await requestPublish(agentId);
    const fin = await finalize(agentId, req.band, req.proof);
    return { ...req, finalizeHash: fin };
  }

  /** The user's own view of their token balance (user decryption). 0 when never touched. */
  async function balanceOf(account: Hex) {
    const handle = await token.read.confidentialBalanceOf([account]);
    if (handle === zeroHash) return 0n;
    return fhevm.helpers.decryptUint64({ euint64: handle, contractAddress: token.address, userAddress: account });
  }

  /** Test-only plaintext reads that bypass the ACL (mock CleartextDB), to compare against the model. */
  const raw = {
    async totals(agentId: bigint) {
      const [ws, tw, rc] = await Promise.all([
        book.read.weightedSumOf([agentId]),
        book.read.totalWeightOf([agentId]),
        book.read.realPayerCountOf([agentId]),
      ]);
      return {
        weightedSum: ws === zeroHash ? 0n : await fhevm.cleartextDb.readUint64({ euint64: ws }),
        totalWeight: tw === zeroHash ? 0n : await fhevm.cleartextDb.readUint64({ euint64: tw }),
        realPayerCount: rc === zeroHash ? 0 : Number(await fhevm.cleartextDb.readUint32({ euint32: rc })),
      };
    },
    async counted(agentId: bigint, payer: Hex) {
      const h = await book.read.countedOf([agentId, payer]);
      return h === zeroHash ? false : fhevm.cleartextDb.readBool({ ebool: h });
    },
    /** The FeeVault's balance. Nobody can decrypt it, so tests can only read it through the CleartextDB. */
    async vaultBalance() {
      const h = await vault.read.balanceHandle();
      return h === zeroHash ? 0n : fhevm.cleartextDb.readUint64({ euint64: h });
    },
    async capLeft(agentId: bigint, payer: Hex) {
      const h = await book.read.capLeftOf([agentId, payer]);
      return h === zeroHash ? params.cap : fhevm.cleartextDb.readUint64({ euint64: h });
    },
    async receiptAmount(receiptId: bigint) {
      const [, , amount] = await checkout.read.getReceipt([receiptId]);
      return fhevm.cleartextDb.readUint64({ euint64: amount });
    },
  };

  return {
    params,
    identity,
    reputation,
    token,
    vault,
    checkout,
    book,
    publisher,
    receiptOf,
    registerAgent,
    mint,
    pay,
    encryptScore,
    review,
    requestPublish,
    finalize,
    publish,
    balanceOf,
    raw,
  };
}

/** Asserts a revert raised inside a Zama protocol contract (InputVerifier, KMSVerifier, ...), whose errors
 *  are not in our ABIs: match the decoded name or the raw selector in the error text. */
export function protocolErrorText(err: unknown) {
  return err instanceof Error ? `${err.message} ${String(err.cause ?? '')}` : String(err);
}
