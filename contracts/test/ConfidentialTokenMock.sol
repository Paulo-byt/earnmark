// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";

/// @notice TEST ONLY. Plain OpenZeppelin ERC7984 (confidential-contracts 0.5.3, the version cUSDCMock on BSC
/// testnet is built on) with an open mint, standing in for cUSDCMock. 6 decimals like cUSDCMock.
/// Transfers, transfer-and-call, the receiver callback and the "insufficient balance moves 0" rule are
/// OpenZeppelin's code, unchanged. cUSDCMock adds pause and blocklist checks, which these tests do not use.
contract ConfidentialTokenMock is ZamaBscConfig, ERC7984 {
    constructor() ERC7984("Confidential USDC Mock (test)", "cUSDCMock", "") {}

    /// @notice Mints `amount` (6-decimal units) to `to`. Open to anyone: tests only.
    function mint(address to, uint64 amount) external {
        _mint(to, FHE.asEuint64(amount));
    }
}
