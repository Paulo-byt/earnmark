// Generated test wallets (customers, sybils, outsider) for the Phase 2 evaluation on BSC testnet.
// Their private keys live ONLY in .keys/bscTestnet-wallets.json, which .gitignore excludes. Before the first
// key is written, this module asks git to confirm the file is ignored and refuses to continue otherwise.
// Keys are never printed.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type { Hex } from 'viem';
import { type PrivateKeyAccount, generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

import { Abort, ROOT } from './chain.js';

export const KEY_FILE = path.join(ROOT, '.keys', 'bscTestnet-wallets.json');
type KeyFile = { warning: string; wallets: Record<string, Hex> };

function assertIgnored(file: string) {
  try {
    // Exit code 0 = ignored. Works before the file exists.
    execFileSync('git', ['check-ignore', '-q', path.relative(ROOT, file)], { cwd: ROOT, stdio: 'ignore' });
  } catch {
    throw new Abort(`${path.relative(ROOT, file)} is NOT git-ignored. Refusing to write private keys.`);
  }
}

function load(file: string): KeyFile {
  if (!existsSync(file)) return { warning: 'Test-only private keys. Git-ignored. Never commit or share.', wallets: {} };
  return JSON.parse(readFileSync(file, 'utf8')) as KeyFile;
}

/** The wallet with this name, created (and saved to the git-ignored key file) the first time. `file` defaults
 *  to the Phase 2 key file; throwaway runs pass their own file so it can be deleted whole afterwards. */
export function wallet(name: string, file: string = KEY_FILE): PrivateKeyAccount {
  const f = load(file);
  let key = f.wallets[name];
  if (!key) {
    assertIgnored(file);
    key = generatePrivateKey();
    f.wallets[name] = key;
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(f, null, 2)}\n`);
  }
  return privateKeyToAccount(key);
}

/** Names of the wallets already created, optionally only those starting with `prefix`. */
export function walletNames(prefix = '', file: string = KEY_FILE): string[] {
  return Object.keys(load(file).wallets).filter((n) => n.startsWith(prefix));
}
