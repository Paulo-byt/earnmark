// Loads .env (git-ignored) so configVariable() below can read DEPLOYER_PRIVATE_KEY and
// BSC_TESTNET_RPC_URL from the environment.
import 'dotenv/config';

import fhevmPlugin from '@fhevm/hardhat-plugin-v3';
import hardhatToolboxViemPlugin from '@nomicfoundation/hardhat-toolbox-viem';
import { configVariable, defineConfig } from 'hardhat/config';

import templateTasks from './tasks/index.js';

export default defineConfig({
  plugins: [hardhatToolboxViemPlugin, fhevmPlugin, templateTasks],
  solidity: {
    profiles: {
      default: {
        version: '0.8.27',
      },
      production: {
        version: '0.8.27',
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
    },
  },
  networks: {
    hardhatMainnet: {
      type: 'edr-simulated',
      chainType: 'l1',
    },
    localhost: {
      type: 'http',
      chainType: 'l1',
      chainId: 31337,
      url: 'http://127.0.0.1:8545',
    },
    sepolia: {
      type: 'http',
      chainType: 'l1',
      chainId: 11155111,
      url: configVariable('SEPOLIA_RPC_URL'),
      accounts: [configVariable('SEPOLIA_PRIVATE_KEY')],
    },
    // BNB Smart Chain testnet. Contracts get the Zama protocol addresses for chain 97 from
    // ZamaBscConfig (@fhevm/solidity/config/ZamaConfig.sol); clients get them, plus the relayer
    // URL, from the Zama SDK's `bscTestnet` chain preset. The public RPC below is the one that
    // preset uses; set BSC_TESTNET_RPC_URL in .env to use another.
    // The plugin's fhevm encrypt/decrypt helpers do not work here: use scripts/bsc/*.ts.
    bscTestnet: {
      type: 'http',
      chainType: 'l1',
      chainId: 97,
      url: process.env.BSC_TESTNET_RPC_URL?.trim() || 'https://bsc-testnet.bnbchain.org',
      accounts: [configVariable('DEPLOYER_PRIVATE_KEY')],
    },
  },
  verify: {
    etherscan: {
      apiKey: configVariable('ETHERSCAN_API_KEY'),
    },
  },
});
