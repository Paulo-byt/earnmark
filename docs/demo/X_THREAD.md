# X thread (post before submitting)

The HackQuest form asks for the link to this post, so publish the thread first, then paste the link of **post 1**
into the form and into [`docs/SUBMISSION.md`](../SUBMISSION.md) (`X_THREAD_LINK_HERE`).

Each post fits X's 280-character limit, counted the way X counts (links as 23; ★, → and emoji as 2): the longest is 271. Images are in `video-kit/screens/` on Paul's machine.

---

**1/8** · image: `01-hero-light.png`

```
Private reviews for AI agents can hide two things: who reviewed, or what they paid and rated.

Earnmark hides the second. Amounts and stars stay encrypted with @zama FHE on @BNBCHAIN, and only a half-star band goes public.

Built for the BNB Privacy Hackathon. 🧵
```

**2/8**

```
The problem: ERC-8004 gives AI agents an on-chain reputation, but anyone can write to it.

Measured on BNB Chain: 59.2% of reviewers are Sybil accounts, 100% of feedback has no payment proof, and faking a reputation costs a median $0.0042.

https://arxiv.org/abs/2606.26028
```

**3/8**

```
How Earnmark works:

1. Pay the agent in confidential cUSDC, encrypted in your browser.
2. Review once per receipt. Your stars are encrypted too.
3. Each review counts by what was paid, capped at 1,000 cUSDC per payer.
4. Only a half-star band is decrypted and published.
```

**4/8** · image: `03-two-scores-beat3-light.png`

```
The test, on BSC testnet with demo wallets I run:

6 unpaid 5★ reviews: raw average 3.25 → 4.30. Earnmark band: unchanged at 3.0–3.5★.

Two unpaid wallets also tried to review through Earnmark, with someone else's receipt and a made-up one. Both were refused on chain.
```

**5/8** · image: `04-two-scores-with-live-cards-light.png`

```
Then a whale: 15,000 cUSDC spent, only 1,000 counted — a whale counts as one customer at most.

Without the cap the band would have jumped to 4.5–5.0★; with it, it moved one step.

Self-reviews aren't blocked, they're priced: 2% of every cUSDC an agent pays itself.
```

**6/8** · image: `10-receipt-light.png`

```
Who can decrypt what:
- what each customer paid: only the payer
- each review's stars: only the reviewer
- weights and totals: nobody

Public: that a payment or review happened, and the band, posted to the official ERC-8004 registry with Zama's proof checked on chain.
```

**7/8**

```
Try it with test money (no real funds): https://earnmark-app.vercel.app

Code: https://github.com/Paulo-byt/earnmark
Every demo transaction: https://github.com/Paulo-byt/earnmark/blob/main/docs/demo/DEMO_RUN.md

Receipt8004, from the same hackathon, hides who reviewed with ZK proofs. The two approaches fit together.
```

**8/8**

```
Built on @zama's FHEVM and confidential token (ERC-7984) and the ERC-8004 registries on @BNBCHAIN testnet. Testnet only, not audited.

Thanks to Zama and BNB Chain for the tools and the hackathon.

#ZamaDeveloperProgram
```

---

Checks before posting:

- Post from your own account; tag exactly `@zama` and `@BNBCHAIN`, and keep `#ZamaDeveloperProgram` in the last post.
- The numbers match [DEMO_RUN.md](DEMO_RUN.md). If you add the video later, reply to post 1 with its link.
