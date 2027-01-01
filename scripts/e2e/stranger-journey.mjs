// Phase 4 stranger journey: a brand-new wallet walks the real web app on BSC testnet, driven in headless Edge.
//
// The page gets an injected EIP-1193 wallet (window.ethereum). Every request goes to this script: reads are forwarded
// to the public RPC; signing requests (transactions, EIP-712, personal_sign) are signed here with a throwaway key
// and logged as "wallet prompts", which is what a person would have been asked to confirm. The app itself is not
// modified; it runs exactly as a visitor gets it.
//
// Order: empty-wallet checks (faucet help, "no gas" error, a rejected prompt) → the deployer funds the throwaway wallet
// → get test cUSDC (mint, allow, wrap) → pay the demo agent → review with 4 stars → sweep the leftover tBNB back →
// delete the throwaway key. Transactions: 1 funding + 5 in the app + 1 sweep = 7.
//
// Usage (web app served on APP_URL, default http://localhost:3000):
//   node scripts/e2e/stranger-journey.mjs <outDir>
// env: EDGE_PATH (default: Edge on Windows), APP_URL, FUND_TBNB (default 0.001), STARS (default 4), PAY (default 5)
// Keys: the deployer key is read from .env and never printed; the throwaway key is kept only in .keys/ (git-ignored)
// while the run lasts, so a crash can be recovered, and deleted at the end.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, appendFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import 'dotenv/config';
import { createPublicClient, createWalletClient, formatEther, http, parseEther } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.resolve(process.argv[2] ?? path.join(ROOT, 'e2e-out'));
const EDGE = process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const APP = process.env.APP_URL ?? 'http://localhost:3000';
const RPC = process.env.BSC_TESTNET_RPC_URL?.trim() || 'https://bsc-testnet.bnbchain.org';
const FUND = parseEther(process.env.FUND_TBNB ?? '0.001');
const STARS = Number(process.env.STARS ?? 4);
const PAY = process.env.PAY ?? '5';
const AGENT = 3524n;
const KEY_FILE = path.join(ROOT, '.keys', 'e2e-throwaway.json');
const HARD_LIMIT_MS = 25 * 60_000;

mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, 'e2e-stranger.jsonl');
writeFileSync(LOG, '');
const t0 = Date.now();
const log = (o) => {
  const line = JSON.stringify({ t: Math.round((Date.now() - t0) / 1000), ...o });
  appendFileSync(LOG, line + '\n');
  console.log(line);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (p, ms, label) => {
  let timer;
  return Promise.race([p.finally(() => clearTimeout(timer)), new Promise((_, rej) => (timer = setTimeout(() => rej(new Error(`TIMEOUT ${ms} ms: ${label}`)), ms)))]);
};
setTimeout(() => {
  log({ fatal: `hard limit ${HARD_LIMIT_MS / 60000} min reached` });
  process.exit(2);
}, HARD_LIMIT_MS).unref();

// ---------------------------------------------------------------- chain
const chain = { id: 97, name: 'BSC testnet', nativeCurrency: { name: 'tBNB', symbol: 'tBNB', decimals: 18 }, rpcUrls: { default: { http: [RPC] } } };
const pub = createPublicClient({ chain, transport: http(RPC) });
const rawDeployer = process.env.DEPLOYER_PRIVATE_KEY?.trim();
if (!rawDeployer || !/^(0x)?[0-9a-fA-F]{64}$/.test(rawDeployer)) throw new Error('DEPLOYER_PRIVATE_KEY in .env is missing or malformed (value not shown).');
const deployer = privateKeyToAccount(rawDeployer.startsWith('0x') ? rawDeployer : `0x${rawDeployer}`);
const deployerWallet = createWalletClient({ account: deployer, chain, transport: http(RPC) });

let throwawayKey;
if (existsSync(KEY_FILE)) throw new Error(`${KEY_FILE} already exists: a previous run did not finish. Sweep it first; not overwriting.`);
throwawayKey = generatePrivateKey();
mkdirSync(path.dirname(KEY_FILE), { recursive: true });
writeFileSync(KEY_FILE, JSON.stringify({ note: 'Phase 4 e2e throwaway wallet; deleted at the end of the run', key: throwawayKey }));
const user = privateKeyToAccount(throwawayKey);
const userWallet = createWalletClient({ account: user, chain, transport: http(RPC) });
log({ step: 'throwaway wallet created', address: user.address, keyFile: '.keys/e2e-throwaway.json (git-ignored)' });

const txs = []; // every transaction this run sends: {who, what, hash, gasUsed, feeWei}
async function recordTx(who, what, hash) {
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000 });
  const fee = r.gasUsed * r.effectiveGasPrice;
  txs.push({ who, what, hash, status: r.status, gasUsed: r.gasUsed.toString(), feeTbnb: formatEther(fee) });
  log({ tx: what, who, hash, status: r.status, gasUsed: r.gasUsed.toString(), feeTbnb: formatEther(fee) });
  return r;
}

// ---------------------------------------------------------------- injected wallet (handled here)
let rejectNext = false;
const prompts = []; // what the "wallet" was asked, in order
async function rpcForward(method, params) {
  const res = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const j = await res.json();
  if (j.error) throw Object.assign(new Error(j.error.message), { code: j.error.code, data: j.error.data });
  return j.result;
}
async function handle(method, params = []) {
  switch (method) {
    case 'eth_requestAccounts':
    case 'eth_accounts':
      return [user.address];
    case 'eth_chainId':
      return '0x61';
    case 'net_version':
      return '97';
    case 'wallet_switchEthereumChain':
    case 'wallet_addEthereumChain':
      prompts.push({ method, at: Date.now() });
      return null;
    case 'wallet_requestPermissions':
    case 'wallet_getPermissions':
      return [{ parentCapability: 'eth_accounts' }];
    case 'eth_sendTransaction': {
      const tx = params[0];
      prompts.push({ method, to: tx.to, at: Date.now(), rejected: rejectNext });
      if (rejectNext) {
        rejectNext = false;
        throw Object.assign(new Error('User rejected the request.'), { code: 4001 });
      }
      const gasPrice = await pub.getGasPrice();
      const hash = await userWallet.sendTransaction({
        to: tx.to,
        data: tx.data,
        value: tx.value ? BigInt(tx.value) : 0n,
        gas: tx.gas ? BigInt(tx.gas) : undefined,
        gasPrice,
        type: 'legacy',
      });
      return hash;
    }
    case 'eth_signTypedData_v4': {
      const data = typeof params[1] === 'string' ? JSON.parse(params[1]) : params[1];
      prompts.push({ method, primaryType: data.primaryType, at: Date.now() });
      const { EIP712Domain, ...types } = data.types;
      // JSON carries (u)int values as strings or numbers: turn them back into bigints by the declared field types.
      const norm = (type, v) => {
        if (type.endsWith('[]')) return v.map((x) => norm(type.slice(0, -2), x));
        if (/^u?int\d*$/.test(type)) return BigInt(v);
        if (types[type]) return Object.fromEntries(types[type].map((f) => [f.name, norm(f.type, v[f.name])]));
        return v;
      };
      const domain = { ...data.domain };
      if (domain.chainId !== undefined) domain.chainId = Number(domain.chainId);
      return user.signTypedData({ domain, types, primaryType: data.primaryType, message: norm(data.primaryType, data.message) });
    }
    case 'personal_sign': {
      prompts.push({ method, at: Date.now() });
      return user.signMessage({ message: { raw: params[0] } });
    }
    default:
      return rpcForward(method, params);
  }
}
const INJECT = `(() => {
  const listeners = {};
  const pending = new Map();
  let seq = 0;
  window.__e2eResolve = (id, ok, value) => { const p = pending.get(id); if (!p) return; pending.delete(id); ok ? p.resolve(value) : p.reject(Object.assign(new Error(value.message), { code: value.code, data: value.data })); };
  window.ethereum = {
    isMetaMask: true,
    request: ({ method, params }) => new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); window.__e2eWallet(JSON.stringify({ id, method, params })); }),
    on: (e, f) => { (listeners[e] ??= []).push(f); },
    removeListener: (e, f) => { listeners[e] = (listeners[e] || []).filter((x) => x !== f); },
  };
})();`;

// ---------------------------------------------------------------- headless Edge over DevTools
async function launch() {
  const port = 9600 + (process.pid % 200);
  const profile = path.join(tmpdir(), `qa-profile-e2e-${Date.now()}`);
  const edge = spawn(EDGE, ['--headless=new', '--no-first-run', '--disable-extensions', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (const start = Date.now(); Date.now() - start < 20_000; await sleep(250)) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      if (targets.some((t) => t.type === 'page')) break;
    } catch {}
  }
  const target = targets?.find((t) => t.type === 'page');
  if (!target) throw new Error('Edge did not start within 20 s');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await withTimeout(new Promise((r) => ws.addEventListener('open', r, { once: true })), 10_000, 'devtools open');
  let nextId = 1;
  const pending = new Map();
  const listeners = new Set();
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
    } else if (m.method) for (const l of listeners) l(m);
  });
  const send = (method, params = {}, ms = 30_000) =>
    withTimeout(new Promise((resolve, reject) => { const id = nextId++; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); }), ms, method);
  const evaluate = async (expr, ms = 30_000) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, ms);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const errors = [];
  listeners.add((m) => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Runtime.addBinding', { name: '__e2eWallet' });
  listeners.add(async (m) => {
    if (m.method !== 'Runtime.bindingCalled' || m.params.name !== '__e2eWallet') return;
    const { id, method, params } = JSON.parse(m.params.payload);
    let ok = true;
    let value;
    try {
      value = await handle(method, params);
    } catch (e) {
      ok = false;
      value = { message: String(e.shortMessage ?? e.message ?? e), code: e.code ?? -32603, data: e.data };
    }
    try {
      await send('Runtime.evaluate', { expression: `window.__e2eResolve(${id}, ${ok}, ${JSON.stringify(value ?? null)})` });
    } catch {}
  });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: INJECT });
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
  const goto = async (url) => {
    let off;
    const loaded = new Promise((r) => { const l = (m) => m.method === 'Page.loadEventFired' && r(); listeners.add(l); off = () => listeners.delete(l); });
    try {
      await send('Page.navigate', { url });
      await withTimeout(loaded, 60_000, `load ${url}`);
    } finally {
      off();
    }
  };
  const capture = async (file, selector) => {
    const clip = selector
      ? await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.scrollIntoView({ block: 'start' }); const r = e.getBoundingClientRect(); return { x: 0, y: Math.max(0, r.top + scrollY - 16), width: 1280, height: Math.min(r.height + 32, 2400), scale: 1 }; })()`)
      : undefined;
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!clip, ...(clip ? { clip } : {}) });
    writeFileSync(path.join(OUT, file), Buffer.from(shot.data, 'base64'));
  };
  const close = () => {
    try { ws.close(); } catch {}
    try { execFileSync('taskkill', ['/PID', String(edge.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {}
  };
  return { evaluate, goto, capture, close, errors };
}

// ---------------------------------------------------------------- page helpers
const SEC = (id) => `section[aria-labelledby="${id}"]`;
async function waitFor(b, label, expr, ms, failExpr) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (await b.evaluate(`!!(${expr})`)) return Math.round((Date.now() - start) / 1000);
    if (failExpr) {
      const fail = await b.evaluate(`(${failExpr}) || null`);
      if (fail) throw new Error(`${label}: the page shows an error: ${fail}`);
    }
    await sleep(1000);
  }
  throw new Error(`${label}: not reached within ${ms / 1000} s`);
}
// innerText follows CSS text-transform (labels are drawn in capitals), so every text check is lower-cased.
const text = (sel) => `(document.querySelector(${JSON.stringify(sel)})?.innerText ?? '').toLowerCase()`;
const alertIn = (id) => `document.querySelector('${SEC(id)} [role="alert"]')?.innerText`;
const stepsIn = (b, id) =>
  b.evaluate(`[...document.querySelectorAll('${SEC(id)} ol.steplist li')].map(li => ({ state: li.dataset.state, label: li.querySelector('.step-label')?.childNodes[0]?.textContent?.trim(), note: li.querySelector('.step-note')?.innerText ?? null, tx: li.querySelector('a.step-tx')?.href?.split('/tx/')[1] ?? null }))`);
const click = (b, sel) => b.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('no element ' + ${JSON.stringify(sel)}); e.click(); return true; })()`);

// ---------------------------------------------------------------- run
const walk = [];
const result = { ok: false };
const b = await launch();
try {
  await b.goto(`${APP}/agent/${AGENT}`);
  await waitFor(b, 'page ready', `document.querySelector('${SEC('wallet-title')} button.btn-primary')`, 30_000);

  // 1. Connect with an empty wallet
  await click(b, `${SEC('wallet-title')} button.btn-primary`);
  await waitFor(b, 'connected', `${text(SEC('wallet-title'))}.includes('gas (tbnb)')`, 30_000, alertIn('wallet-title'));
  const encSecs = await waitFor(b, 'encryption ready', `${text(SEC('wallet-title'))}.includes('ready')`, 120_000, alertIn('wallet-title'));
  log({ check: 'connected, encryption library ready', secondsAfterConnect: encSecs });
  await waitFor(b, 'faucet help for an empty wallet', `${text(SEC('wallet-title'))}.includes('no tbnb yet')`, 30_000);
  const faucetText = await b.evaluate(text(`${SEC('wallet-title')} [role="status"]`));
  log({ check: 'empty wallet shows how to get free tBNB', mentionsBot: faucetText.includes('@bnbchain_official_bot'), mentionsOwnAddress: faucetText.toLowerCase().includes(user.address.toLowerCase()) });
  await b.capture('journey-1-empty-wallet.png', SEC('wallet-title'));

  // 2. Try to get cUSDC with no gas: the app must stop before the wallet opens, in plain words
  const promptsBefore = prompts.length;
  await click(b, `${SEC('get-title')} button.btn-primary`);
  await waitFor(b, 'no-gas error', alertIn('get-title'), 60_000);
  const noGas = await b.evaluate(alertIn('get-title'));
  log({ check: 'no tBNB: plain error, wallet never opened', message: noGas, walletPromptsDuringAttempt: prompts.length - promptsBefore });
  await b.capture('journey-2-no-gas.png', SEC('get-title'));

  // 3. Fund the throwaway wallet from the deployer (transaction 1 of 7)
  const gp = await pub.getGasPrice();
  const fundHash = await deployerWallet.sendTransaction({ to: user.address, value: FUND, gas: 21_000n, gasPrice: gp, type: 'legacy' });
  await recordTx('deployer', `fund throwaway wallet with ${formatEther(FUND)} tBNB`, fundHash);
  await waitFor(b, 'balance shows in the app', `!${text(SEC('wallet-title'))}.includes('no tbnb yet')`, 60_000);

  // 4. A rejected prompt: plain message, nothing sent
  rejectNext = true;
  await click(b, `${SEC('get-title')} button.btn-primary`);
  await waitFor(b, 'rejection message', alertIn('get-title') + `?.includes('said no')`, 60_000);
  log({ check: 'rejected in wallet: plain message, nothing sent', message: await b.evaluate(alertIn('get-title')) });

  // 5. Get test cUSDC for real: mint, allow, wrap (transactions 2-4)
  let s0 = Date.now();
  await click(b, `${SEC('get-title')} button.btn-primary`);
  await waitFor(b, 'test cUSDC', `${text(SEC('get-title'))}.includes('your test cusdc is sealed')`, 300_000, alertIn('get-title'));
  const getSteps = await stepsIn(b, 'get-title');
  log({ stage: 'get test cUSDC', seconds: Math.round((Date.now() - s0) / 1000), steps: getSteps });
  await b.capture('journey-3-got-cusdc.png', SEC('get-title'));
  for (const st of getSteps) if (st.tx) await recordTx('throwaway', st.label, st.tx);
  walk.push(
    { step: 'Mint test USDC', wallet: 'Confirm a transaction', result: '100 test USDC in the wallet', tx: getSteps[0]?.tx ?? undefined },
    { step: 'Allow cUSDC to take it', wallet: 'Confirm a transaction', result: 'cUSDC may take the 100 USDC', tx: getSteps[1]?.tx ?? undefined },
    { step: 'Wrap into encrypted cUSDC', wallet: 'Confirm a transaction', result: '100 cUSDC, balance sealed', tx: getSteps[2]?.tx ?? undefined },
  );

  // 6. Pay the demo agent (transaction 5), with the free decryption signature first
  s0 = Date.now();
  await b.evaluate(`(() => { const i = document.querySelector('${SEC('pay-title')} input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, ${JSON.stringify(PAY)}); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await sleep(300);
  await click(b, `${SEC('pay-title')} button.btn-primary`);
  await waitFor(b, 'payment', `${text(SEC('pay-title'))}.includes('paid. receipt #')`, 480_000, alertIn('pay-title'));
  const paySteps = await stepsIn(b, 'pay-title');
  const receiptId = (await b.evaluate(text(SEC('pay-title')))).match(/receipt #(\d+)/)[1];
  log({ stage: 'pay', seconds: Math.round((Date.now() - s0) / 1000), receiptId, steps: paySteps });
  await b.capture('journey-4-paid.png', SEC('pay-title'));
  const payTx = paySteps.find((x) => x.tx)?.tx;
  if (payTx) await recordTx('throwaway', `pay ${PAY} cUSDC to agent ${AGENT}`, payTx);
  walk.push(
    { step: 'Check the balance', wallet: 'Sign a free decryption request (no gas)', result: 'Decrypted for the payer only' },
    { step: `Pay ${PAY} cUSDC to agent ${AGENT}`, wallet: 'Confirm a transaction (amount already encrypted)', result: `Receipt #${receiptId}, amount sealed`, tx: payTx },
  );

  // 7. Review with the receipt (transaction 6)
  s0 = Date.now();
  const row = `${SEC('receipts-title')} li:has(input[name="stars-${receiptId}"])`;
  await waitFor(b, 'receipt listed', `document.querySelector('${row}')`, 120_000, alertIn('receipts-title'));
  await click(b, `${row} input[value="${STARS}"]`);
  await sleep(300);
  await click(b, `${row} button.btn-primary`);
  await waitFor(b, 'review', `document.querySelector('${row}')?.innerText.toLowerCase().match(/review counted|\\breviewed\\b/)`, 300_000, `document.querySelector('${row} [role="alert"]')?.innerText`);
  const revSteps = await b.evaluate(`[...document.querySelectorAll('${row} ol.steplist li')].map(li => ({ state: li.dataset.state, label: li.querySelector('.step-label')?.childNodes[0]?.textContent?.trim(), note: li.querySelector('.step-note')?.innerText ?? null, tx: li.querySelector('a.step-tx')?.href?.split('/tx/')[1] ?? null }))`);
  log({ stage: 'review', stars: STARS, seconds: Math.round((Date.now() - s0) / 1000), steps: revSteps });
  await b.capture('journey-5-reviewed.png', `${SEC('receipts-title')}`);
  const revTx = revSteps.find((x) => x.tx)?.tx;
  if (revTx) await recordTx('throwaway', `review receipt #${receiptId}`, revTx);
  walk.push({ step: `Review receipt #${receiptId}`, wallet: 'Confirm a transaction (stars already encrypted)', result: 'Review counted, stars sealed', tx: revTx });

  result.ok = true;
  result.receiptId = receiptId;
  result.prompts = prompts.map((p) => ({ ...p, at: Math.round((p.at - t0) / 1000) }));
  result.pageErrors = b.errors;
  log({ done: 'journey complete', prompts: result.prompts, pageErrors: b.errors });
} catch (e) {
  log({ error: String(e.message ?? e) });
  try { await b.capture('journey-error.png'); } catch {}
} finally {
  b.close();
}

// 8. Sweep the leftover tBNB back to the deployer (transaction 7), then delete the throwaway key
try {
  const bal = await pub.getBalance({ address: user.address });
  const gp = await pub.getGasPrice();
  const fee = 21_000n * gp;
  if (bal > fee) {
    const h = await userWallet.sendTransaction({ to: deployer.address, value: bal - fee, gas: 21_000n, gasPrice: gp, type: 'legacy' });
    await recordTx('throwaway', 'sweep leftover tBNB back to the deployer', h);
  }
  const left = await pub.getBalance({ address: user.address });
  log({ step: 'swept', leftInThrowawayWei: left.toString() });
  if (left <= fee) {
    rmSync(KEY_FILE);
    log({ step: 'throwaway key deleted', keyFileExists: existsSync(KEY_FILE) });
  } else log({ warning: 'balance left after sweep; key kept in .keys/ so it can be recovered' });
} catch (e) {
  log({ error: `sweep failed: ${e.message}. Key kept in .keys/e2e-throwaway.json so the funds can be recovered.` });
}

const spent = txs.reduce((a, x) => a + Number(x.feeTbnb), 0);
log({ summary: { ok: result.ok, transactions: txs.length, tbnbSpentOnGas: spent.toFixed(8), txs } });
if (result.ok) {
  const date = new Date().toISOString().slice(0, 10);
  const ts = `// A real first-time run through the app, recorded on BSC testnet by scripts/e2e/stranger-journey.mjs with a brand-new
// wallet (Phase 4). The landing's "No wallet?" column shows it; it stays hidden while this is null, so the page never
// shows a placeholder run. Regenerated only by that script.
export type WalkStep = { step: string; wallet: string; result: string; tx?: string; seconds?: number };
export type Walkthrough = { date: string; wallet: string; receiptId: string; steps: WalkStep[] };

export const WALKTHROUGH: Walkthrough | null = ${JSON.stringify({ date, wallet: user.address, receiptId: result.receiptId, steps: walk }, null, 2)};
`;
  writeFileSync(path.join(OUT, 'walkthrough.ts'), ts);
  log({ wrote: 'walkthrough.ts (copy into web/src/generated/)' });
}
process.exit(result.ok ? 0 : 1);
