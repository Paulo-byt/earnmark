# Demo run: the story on a new agent

Agent **3534 · Wren Market Research (demo)** on BSC testnet · plan: [DEMO_PLAN.md](DEMO_PLAN.md) · generated
from [`deployments/demo-story.json`](../../deployments/demo-story.json) by `npm run bsc:demo-story -- --report`.

**The customers are demo wallets run by Paul (the Earnmark author), not real customers.** The agent does no real work;
its on-chain description says so. Everything below is a real BSC testnet transaction you can open.

## The headline

**6 unpaid 5★ reviews: raw average 3.25 → 4.30. Earnmark band: unchanged at 3.0–3.5★.**

Whale: **15,000 cUSDC spent, only 1,000 counted — a whale counts as one customer at most.** Without the cap the band would have jumped to 4.5–5.0★; with it, it moved one step (3.0–3.5★ → 3.5–4.0★).

## Agent

- Agent id **3534** on the official ERC-8004 Identity Registry ([`0x8004A818BFB912233c491871b3d84c89A494BD9e`](https://testnet.bscscan.com/address/0x8004A818BFB912233c491871b3d84c89A494BD9e)), registered in [`0x6a076af3…579a87`](https://testnet.bscscan.com/tx/0x6a076af328a7f13256ff6b66f41b96b4d6da2ac9924b36558c4178d1fb579a87).
- Registration file (stored on chain as a data URI): [`wren-agent-registration.json`](wren-agent-registration.json).

## Setup

| Step | Transaction | Status | Gas | tBNB |
|---|---|---|---|---|
| setup: register "Wren Market Research (demo)" | [`0x6a076af3…579a87`](https://testnet.bscscan.com/tx/0x6a076af328a7f13256ff6b66f41b96b4d6da2ac9924b36558c4178d1fb579a87) | success | 598,299 | 0.0000598299 |
| setup: deployer mints 17,000 test USDC | [`0x04389dd3…166907`](https://testnet.bscscan.com/tx/0x04389dd315863d9d025596856fd7b2f33fe25bd19952d58c32409867c9166907) | success | 52,587 | 0.0000052587 |
| setup: deployer approves cUSDC to wrap it | [`0x5ea7f6da…351be7`](https://testnet.bscscan.com/tx/0x5ea7f6da8cddfed19605203caf3338173772bcfa6bd5e102de70799a94351be7) | success | 46,904 | 0.0000046904 |

## Beat 1: honest customers, first band

Three demo customers, each paying a different amount (900, 600 and 500 cUSDC; encrypted on chain) and reviewing once
(3★, 4★, 3★; encrypted on chain). Each also posts the same stars as plain ERC-8004 feedback, the way a review works
today. Then a publish: Zama's relayer decrypts only the band, with a proof checked on chain.

| Step | Transaction | Status | Gas | tBNB |
|---|---|---|---|---|
| beat 1: deployer wraps 900 cUSDC to demo-ana | [`0x1c35017a…fd7675`](https://testnet.bscscan.com/tx/0x1c35017acbc98ec51144fe84355d0dbf4d92c3552f59931e68a1ba8d76fd7675) | success | 386,561 | 0.0000386561 |
| beat 1: deployer funds demo-ana with 0.00039728 tBNB for its own gas | [`0x494de428…2c64f2`](https://testnet.bscscan.com/tx/0x494de428a7a7bdef8d75862d6328780889fa5b83a02c339b7440f252c42c64f2) | success | 21,000 | 0.0000021 |
| demo-ana: #1 pays 900 cUSDC (encrypted) | [`0x74f8e0f1…fcc4ec`](https://testnet.bscscan.com/tx/0x74f8e0f1cc46898808604d5ae5b6af6bee3d8c7400379b421891d0af8cfcc4ec) | success | 1,794,957 | 0.0001794957 |
| demo-ana: #1 reviews receipt #20 (stars encrypted) | [`0x59d842b5…fb5f0b`](https://testnet.bscscan.com/tx/0x59d842b589e07fd832088b6ac3e98bed121de9cb7045276486bbc61266fb5f0b) | success | 1,049,421 | 0.0001049421 |
| demo-ana: #1 posts 3 stars as plain ERC-8004 feedback | [`0x10dd2e0e…4b7e22`](https://testnet.bscscan.com/tx/0x10dd2e0ebb53d53202a490fb8237c3530475d6e88e992c24092e3d51264b7e22) | success | 190,352 | 0.0000190352 |
| demo-ana: sweep leftover tBNB back | [`0x72c1e907…897c3b`](https://testnet.bscscan.com/tx/0x72c1e90738fdc8a83da063fbd2d36c3d18a29847456506317b23af92f3897c3b) | success | 21,000 | 0.0000021 |
| beat 1: deployer wraps 600 cUSDC to demo-ben | [`0x42fb6465…82aba5`](https://testnet.bscscan.com/tx/0x42fb64655d4ce78338e571e43a8696a642c0f110c6b3ba09f2a434793982aba5) | success | 386,561 | 0.0000386561 |
| beat 1: deployer funds demo-ben with 0.00039728 tBNB for its own gas | [`0x073c33c8…903bd7`](https://testnet.bscscan.com/tx/0x073c33c8004a5a07a7c24c286a320044a046981f280ce31c5039c70d09903bd7) | success | 21,000 | 0.0000021 |
| demo-ben: #1 pays 600 cUSDC (encrypted) | [`0x2f2ad1b7…280f45`](https://testnet.bscscan.com/tx/0x2f2ad1b76f0d641d5114521d0326c9022c4cfb89d30c050de91990aa9f280f45) | success | 1,794,921 | 0.0001794921 |
| demo-ben: #1 reviews receipt #21 (stars encrypted) | [`0xab30c286…ef7d6f`](https://testnet.bscscan.com/tx/0xab30c28683c7ec4a3b79f5159c9b2fa7090258c0f945114fe825315c1bef7d6f) | success | 960,382 | 0.0000960382 |
| demo-ben: #1 posts 4 stars as plain ERC-8004 feedback | [`0x854f3182…389935`](https://testnet.bscscan.com/tx/0x854f31821a20c03ec2b35b872e0998df46948de4e3b386633fb1968415389935) | success | 173,252 | 0.0000173252 |
| demo-ben: sweep leftover tBNB back | [`0x0d630d7b…48ceb3`](https://testnet.bscscan.com/tx/0x0d630d7b04ceed4943741960cb8437d18b406f8545845a27bc20ba9b0e48ceb3) | success | 21,000 | 0.0000021 |
| beat 1: deployer wraps 500 cUSDC to demo-cai | [`0x1dfddc5e…28a2ee`](https://testnet.bscscan.com/tx/0x1dfddc5e1cbdeb2dd1040ffff2814b409da0e198c487422d3079d2bde728a2ee) | success | 386,561 | 0.0000386561 |
| beat 1: deployer funds demo-cai with 0.00039728 tBNB for its own gas | [`0x82caebc5…b699c0`](https://testnet.bscscan.com/tx/0x82caebc5194161511f7021fcfcb646b22fa9108f78dca17516dd1bf0b2b699c0) | success | 21,000 | 0.0000021 |
| demo-cai: #1 pays 500 cUSDC (encrypted) | [`0x07248487…64b5ec`](https://testnet.bscscan.com/tx/0x072484873368fb7ae9cc8370fa4328e8e7cf7ace0d7461887bf23188a164b5ec) | success | 1,794,981 | 0.0001794981 |
| demo-cai: #1 reviews receipt #22 (stars encrypted) | [`0x1328fbaa…bf6be9`](https://testnet.bscscan.com/tx/0x1328fbaa1bf3aeffd194f2ba79d75a4529569d5e10a0394be7f80005aebf6be9) | success | 960,394 | 0.0000960394 |
| demo-cai: #1 posts 3 stars as plain ERC-8004 feedback | [`0x8e4cb73c…45a582`](https://testnet.bscscan.com/tx/0x8e4cb73c8d986fe91f8f67721d5c98a28173e50a5f2d73e8bcb88313b445a582) | success | 173,252 | 0.0000173252 |
| demo-cai: sweep leftover tBNB back | [`0x887f71c5…827a93`](https://testnet.bscscan.com/tx/0x887f71c51208416e34fc743843584edea696555f537c10ae8fbb742d95827a93) | success | 21,000 | 0.0000021 |
| beat 1: requestPublish | [`0x5283dd7c…316256`](https://testnet.bscscan.com/tx/0x5283dd7c5dc73a4419e023f00c19ed9adbfaf476b50bc866bf4b5dc673316256) | success | 773,296 | 0.0000773296 |
| beat 1: finalizePublish (band 5) | [`0x0ab9111f…a072c8`](https://testnet.bscscan.com/tx/0x0ab9111f15af144f20d8ed4b48fc7fb89d9a340b87916111257b0cf3a4a072c8) | success | 736,091 | 0.0000736091 |

Read from the chain at block 151794849: raw ERC-8004 average **3.25** (4 entries) · Earnmark band **3.0–3.5★** (band 5) · Earnmark reviews 3 · matches the plan

## Beat 2: fake reviews bounce

Two wallets that never paid try to review through Earnmark. Each was first simulated to confirm the exact error, then
sent as a real transaction with a fixed 150,000 gas limit, so the failure is on chain for anyone to open.

- **demo-fake-1** used receipt of demo-ana (#20): failed on chain, error `NotReceiptPayer` (decoded from the simulation; BscScan may show only "execution reverted"): [`0x793b83f8…b4f731`](https://testnet.bscscan.com/tx/0x793b83f880a18bfd052888ee4315ae931d6f3d6503750ecd08a81d8606b4f731)
- **demo-fake-2** used made-up receipt number (#999999): failed on chain, error `UnknownReceipt` (decoded from the simulation; BscScan may show only "execution reverted"): [`0x41f6f247…a7e628`](https://testnet.bscscan.com/tx/0x41f6f24784f32f527ae96718944c8a2df23a42a8d1a9303da5312864e3a7e628)

| Step | Transaction | Status | Gas | tBNB |
|---|---|---|---|---|
| beat 2: deployer funds demo-fake-1 with 0.00006271056 tBNB | [`0xfbae8d42…0ae6dc`](https://testnet.bscscan.com/tx/0xfbae8d4253d6cd435ce585d656602dc41b3884964dee5381dfb32c4f690ae6dc) | success | 21,000 | 0.0000021 |
| beat 2: deployer funds demo-fake-2 with 0.00006271056 tBNB | [`0x727a6bfe…010312`](https://testnet.bscscan.com/tx/0x727a6bfe123313f1094a34cf7ba3fb551ff50c25a041343057fcd0c181010312) | success | 21,000 | 0.0000021 |
| demo-fake-1: tries to review with receipt of demo-ana #20 (fails: NotReceiptPayer) | [`0x793b83f8…b4f731`](https://testnet.bscscan.com/tx/0x793b83f880a18bfd052888ee4315ae931d6f3d6503750ecd08a81d8606b4f731) | **reverted** (expected) | 37,527 | 0.0000037527 |
| demo-fake-2: tries to review with made-up receipt number #999999 (fails: UnknownReceipt) | [`0x41f6f247…a7e628`](https://testnet.bscscan.com/tx/0x41f6f24784f32f527ae96718944c8a2df23a42a8d1a9303da5312864e3a7e628) | **reverted** (expected) | 37,235 | 0.0000037235 |

Read from the chain at block 151794954: raw ERC-8004 average **3.25** (4 entries) · Earnmark band **3.0–3.5★** (band 5) · Earnmark reviews 3 · matches the plan

## Beat 3: raw average vs Earnmark

All six unpaid wallets post 5★ straight to the ERC-8004 Reputation Registry, which allows it. Earnmark can't even be
asked to publish: a publish simulated right after fails with `NotEnoughNewReviews`, because unpaid wallets
add no Earnmark reviews.

| Step | Transaction | Status | Gas | tBNB |
|---|---|---|---|---|
| demo-fake-1: posts 5 stars straight to ERC-8004 (never paid) | [`0xa4f4ae1c…6f79c7`](https://testnet.bscscan.com/tx/0xa4f4ae1ca66597b0eaa7730646544e02aa398a3c0ea52dcfacb524a2826f79c7) | success | 173,252 | 0.0000173252 |
| demo-fake-2: posts 5 stars straight to ERC-8004 (never paid) | [`0x14d16b13…f983dd`](https://testnet.bscscan.com/tx/0x14d16b13b936722e4155142eb277b7323ea10f6e1664150d4a046be185f983dd) | success | 173,252 | 0.0000173252 |
| beat 3: deployer funds demo-fake-3 with one feedback's gas | [`0xc3dc2f1e…d1a132`](https://testnet.bscscan.com/tx/0xc3dc2f1eb5db98523e10b3541314c7518f3574b6d93db6617e52bf8b59d1a132) | success | 21,000 | 0.0000021 |
| demo-fake-3: posts 5 stars straight to ERC-8004 (never paid) | [`0x010e0cb3…11f4ad`](https://testnet.bscscan.com/tx/0x010e0cb3f7a8721d2aab73ec37cf498787091bbd9ab884871d1505d36b11f4ad) | success | 173,252 | 0.0000173252 |
| beat 3: deployer funds demo-fake-4 with one feedback's gas | [`0x8d3ccc34…bdbb07`](https://testnet.bscscan.com/tx/0x8d3ccc347097ae3c3f4cc6d4be6fdacc6ed361643dcdf32e963838d5a6bdbb07) | success | 21,000 | 0.0000021 |
| demo-fake-4: posts 5 stars straight to ERC-8004 (never paid) | [`0x30b21505…b0126a`](https://testnet.bscscan.com/tx/0x30b21505554bfc001dce813c5d4ec47f370236db29daf06394ee693357b0126a) | success | 173,252 | 0.0000173252 |
| beat 3: deployer funds demo-fake-5 with one feedback's gas | [`0x92681b3e…bea558`](https://testnet.bscscan.com/tx/0x92681b3e7ac63fce7330c30dfb502bd6ef3a0c16b607ba0548d9503898bea558) | success | 21,000 | 0.0000021 |
| demo-fake-5: posts 5 stars straight to ERC-8004 (never paid) | [`0x86727010…e56265`](https://testnet.bscscan.com/tx/0x86727010e7f43a176da5f2ff42180ab921e4885ec836cc9e49fa6d4208e56265) | success | 173,252 | 0.0000173252 |
| beat 3: deployer funds demo-fake-6 with one feedback's gas | [`0xf96fafa6…9a922f`](https://testnet.bscscan.com/tx/0xf96fafa63a059f8fcdc3f31a85cece9061369b4edc6808a37921e647089a922f) | success | 21,000 | 0.0000021 |
| demo-fake-6: posts 5 stars straight to ERC-8004 (never paid) | [`0xc1f598c8…15f9f4`](https://testnet.bscscan.com/tx/0xc1f598c8e5dbdc0f781548113a08aec0caf503ad6dcec00e6ad3d9152c15f9f4) | success | 173,252 | 0.0000173252 |
| demo-fake-1: sweep leftover tBNB back | [`0xe4236996…12b1f2`](https://testnet.bscscan.com/tx/0xe423699633b5e40251db3b35d9063349e6d71940212708cdc9880e53c312b1f2) | success | 21,000 | 0.0000021 |
| demo-fake-2: sweep leftover tBNB back | [`0x482a03be…b9fc04`](https://testnet.bscscan.com/tx/0x482a03beadf76b8014819363792f549ee08330cda833701e6fe6f582cdb9fc04) | success | 21,000 | 0.0000021 |

Read from the chain at block 151795036: raw ERC-8004 average **4.30** (10 entries) · Earnmark band **3.0–3.5★** (band 5) · Earnmark reviews 3 · matches the plan

## Beat 4: a whale can't buy the score

One demo wallet pays 15,000 cUSDC in three payments of 5,000 and gives 5★ each time. The cap is 1,000 cUSDC per payer
per agent, so only the first 1,000 counts; the other two reviews count with weight 0.

| Step | Transaction | Status | Gas | tBNB |
|---|---|---|---|---|
| beat 4: deployer wraps 15000 cUSDC to demo-whale | [`0xfed811d7…d73250`](https://testnet.bscscan.com/tx/0xfed811d7682776554e08d6f3c8d0e2374be818bce4f3895144b157cb0dd73250) | success | 376,973 | 0.0000376973 |
| beat 4: deployer funds demo-whale with 0.00118638 tBNB for its own gas | [`0x6f15260a…aecd35`](https://testnet.bscscan.com/tx/0x6f15260a3c9652c14d56d12449f60cc8a07d2387301b5f219591d32bc2aecd35) | success | 21,000 | 0.0000021 |
| demo-whale: #1 pays 5000 cUSDC (encrypted) | [`0x00d9c5c2…abe0af`](https://testnet.bscscan.com/tx/0x00d9c5c21dabc310b97ab75644c90aaa50434d2d0d391861e2b717b25babe0af) | success | 1,794,969 | 0.0001794969 |
| demo-whale: #1 reviews receipt #23 (stars encrypted) | [`0x5a0f06ca…68a0b0`](https://testnet.bscscan.com/tx/0x5a0f06cad550a406326e3108f5d218a800ed2f9df6572eca754a56e18568a0b0) | success | 960,406 | 0.0000960406 |
| demo-whale: #1 posts 5 stars as plain ERC-8004 feedback | [`0xc5cb3234…01120b`](https://testnet.bscscan.com/tx/0xc5cb3234450554577a8df622a567f017919312a8c83906816e80e5f1f101120b) | success | 173,252 | 0.0000173252 |
| demo-whale: #2 pays 5000 cUSDC (encrypted) | [`0x8c25c670…f05a45`](https://testnet.bscscan.com/tx/0x8c25c67091a0cdc78650dfb8430dd747388c5f083800bf67d5705139dbf05a45) | success | 1,770,965 | 0.0001770965 |
| demo-whale: #2 reviews receipt #24 (stars encrypted) | [`0x0c2195a3…2b76a4`](https://testnet.bscscan.com/tx/0x0c2195a3863927f563e3d41c73b8ac69330810984012d279c85d36435d2b76a4) | success | 909,831 | 0.0000909831 |
| demo-whale: #2 posts 5 stars as plain ERC-8004 feedback | [`0x7a359654…7f97f2`](https://testnet.bscscan.com/tx/0x7a359654761218b22f1f43ee2287cccc0f37c8d198c54724fc961811167f97f2) | success | 108,508 | 0.0000108508 |
| demo-whale: #3 pays 5000 cUSDC (encrypted) | [`0x6842ad36…727420`](https://testnet.bscscan.com/tx/0x6842ad362d1c096db1f3eeed32c0e3a796046e25502de646e5684e8278727420) | success | 1,770,965 | 0.0001770965 |
| demo-whale: #3 reviews receipt #25 (stars encrypted) | [`0x415d31bf…d0e730`](https://testnet.bscscan.com/tx/0x415d31bfca610a949bca527523f02277f68b90be3d7eeaf859503b8f4fd0e730) | success | 909,807 | 0.0000909807 |
| demo-whale: #3 posts 5 stars as plain ERC-8004 feedback | [`0xb3ea118e…992b2a`](https://testnet.bscscan.com/tx/0xb3ea118eabc356215c98a4a5eeb366edd65a32c336c20bd925aacad577992b2a) | success | 108,508 | 0.0000108508 |
| demo-whale: sweep leftover tBNB back | [`0x08b938be…899e21`](https://testnet.bscscan.com/tx/0x08b938bed564c9b8521e4e7270b8b8390304f20196e42216918c0a9fba899e21) | success | 21,000 | 0.0000021 |
| beat 4: requestPublish | [`0xe647627f…197cef`](https://testnet.bscscan.com/tx/0xe647627fb4a2ffdec2d5ad5d42ee6d46250414c02d36b1b0ce2e22408a197cef) | success | 756,196 | 0.0000756196 |
| beat 4: finalizePublish (band 6) | [`0xdaf6209f…0b2675`](https://testnet.bscscan.com/tx/0xdaf6209faf1fd2de82a10f8e601af209f77029b09fa975d0fefd38f5e50b2675) | success | 646,120 | 0.000064612 |

Read from the chain at block 151795353: raw ERC-8004 average **4.50** (13 entries) · Earnmark band **3.5–4.0★** (band 6) · Earnmark reviews 6 · matches the plan

Without the cap (plain model, [`demo-sim.json`](demo-sim.json)): band 8 = 4.5–5.0★.

## Cost and clean-up

- 53 transactions, **0.0023995546 tBNB** in gas (plan: 53 transactions, ≈ 0.0025 tBNB, at most 0.0033).
- Deployer balance: 0.0188814465 tBNB before, 0.0164773595 tBNB after (test money moved through the demo wallets and back; cUSDC payouts went to the agent wallet, which is the deployer).
- Leftover tBNB swept back from every wallet where it was worth more than a sweep's gas. 4 wallets (demo-fake-3 to 6, funded to within 5% of their one transaction) kept about 0.0000011 tBNB each, less than two sweeps' gas, so it stays.
- Throwaway keys deleted: **yes**.

## Wallets

| Wallet | Address | Role |
|---|---|---|
| demo-ana | [`0x85F402aaefb9768a741e6E9D04B0F56e72138C47`](https://testnet.bscscan.com/address/0x85F402aaefb9768a741e6E9D04B0F56e72138C47) | demo customer (900 cUSDC) |
| demo-ben | [`0x2c57b8A4850Cc686b7038cCBB8fA7DF0913cC7e2`](https://testnet.bscscan.com/address/0x2c57b8A4850Cc686b7038cCBB8fA7DF0913cC7e2) | demo customer (600 cUSDC) |
| demo-cai | [`0x655F63b1EF1e455F52111C65abD4dfe92d2ead7d`](https://testnet.bscscan.com/address/0x655F63b1EF1e455F52111C65abD4dfe92d2ead7d) | demo customer (500 cUSDC) |
| demo-whale | [`0x4560309eB4eb6A14892818abCdaC8983A6966118`](https://testnet.bscscan.com/address/0x4560309eB4eb6A14892818abCdaC8983A6966118) | demo customer (5000 cUSDC + 5000 cUSDC + 5000 cUSDC) |
| demo-fake-1 | [`0x4c41A1413783A2Fc3d61c26CC1d96281612E5EB7`](https://testnet.bscscan.com/address/0x4c41A1413783A2Fc3d61c26CC1d96281612E5EB7) | unpaid wallet |
| demo-fake-2 | [`0x0804cB67c0f8eeC44169f30a562f0295284Ad1Af`](https://testnet.bscscan.com/address/0x0804cB67c0f8eeC44169f30a562f0295284Ad1Af) | unpaid wallet |
| demo-fake-3 | [`0xfEf0fFBf6e3601934101f351cDF7A23642d50fCE`](https://testnet.bscscan.com/address/0xfEf0fFBf6e3601934101f351cDF7A23642d50fCE) | unpaid wallet |
| demo-fake-4 | [`0xd96ee617F40EDD86B69cf35e1B3D28f6b7ed9c45`](https://testnet.bscscan.com/address/0xd96ee617F40EDD86B69cf35e1B3D28f6b7ed9c45) | unpaid wallet |
| demo-fake-5 | [`0x67C36a6Bcd82D84077cdE8b04990d29Ae556728e`](https://testnet.bscscan.com/address/0x67C36a6Bcd82D84077cdE8b04990d29Ae556728e) | unpaid wallet |
| demo-fake-6 | [`0x22107c377fbE8281B4c4a555C48785b546c6C072`](https://testnet.bscscan.com/address/0x22107c377fbE8281B4c4a555C48785b546c6C072) | unpaid wallet |
