import type { NextConfig } from 'next';

// No COOP/COEP headers: without them the Zama SDK encrypts single-threaded (slower, still works), and
// wallets and in-app browsers keep working. Same choice as Zama's own Next.js example app.
const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The repo root has its own package-lock.json (Hardhat project); this app is self-contained in web/.
  turbopack: { root: __dirname },
};

export default nextConfig;
