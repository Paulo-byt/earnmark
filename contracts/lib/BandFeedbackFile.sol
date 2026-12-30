// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @title BandFeedbackFile
/// @notice Builds the ERC-8004 feedback file for a published band, as a `data:application/json;base64,` URI,
/// and its keccak256 hash (the ERC-8004 `feedbackHash` is the hash of the content the URI points to).
///
/// Bands: band b in 1..9 means the spend-weighted average is in [(b+1)/2, (b+2)/2) stars, and band 9 means
/// exactly 5.0. The posted value is the band's lower edge: (b+1)*50 with valueDecimals 2 (band 8 -> 450 = 4.5).
library BandFeedbackFile {
    using Strings for uint256;
    using Strings for address;

    uint8 internal constant VALUE_DECIMALS = 2;

    /// @notice The band's lower edge in hundredths of a star: band 1 -> 100 (1.0), band 9 -> 500 (5.0).
    function lowerEdge(uint8 band) internal pure returns (uint256) {
        return (uint256(band) + 1) * 50;
    }

    /// @return uri the data URI; hash keccak256 of the JSON bytes (not of the URI).
    function build(
        address identityRegistry,
        uint256 agentId,
        address client,
        uint8 band,
        uint256 reviewCount,
        string memory tag1,
        string memory tag2
    ) internal view returns (string memory uri, bytes32 hash) {
        bytes memory json = abi.encodePacked(
            _header(identityRegistry, agentId, client, band, tag1, tag2),
            _bandSection(band, reviewCount)
        );
        hash = keccak256(json);
        uri = string.concat("data:application/json;base64,", Base64.encode(json));
    }

    /// The fields ERC-8004 marks MUST, plus the tags.
    function _header(
        address identityRegistry,
        uint256 agentId,
        address client,
        uint8 band,
        string memory tag1,
        string memory tag2
    ) private view returns (bytes memory) {
        string memory chain = string.concat("eip155:", block.chainid.toString(), ":");
        return
            abi.encodePacked(
                '{"agentRegistry":"',
                chain,
                identityRegistry.toChecksumHexString(),
                '","agentId":',
                agentId.toString(),
                ',"clientAddress":"',
                chain,
                client.toChecksumHexString(),
                '","createdAt":"',
                isoTimestamp(block.timestamp),
                '","value":',
                lowerEdge(band).toString(),
                ',"valueDecimals":2,"tag1":"',
                tag1,
                '","tag2":"',
                tag2,
                '"'
            );
    }

    function _bandSection(uint8 band, uint256 reviewCount) private pure returns (bytes memory) {
        string memory low = stars(lowerEdge(band));
        string memory range = band >= 9
            ? "spend-weighted average = 5.0 stars"
            : string.concat(low, " <= spend-weighted average < ", stars(lowerEdge(band) + 50), " stars");
        return
            abi.encodePacked(
                ',"verifiedSpendBand":{"band":',
                uint256(band).toString(),
                ',"minStars":"',
                low,
                '","maxStars":"',
                band >= 9 ? low : stars(lowerEdge(band) + 50),
                '","range":"',
                range,
                '","reviewCount":',
                reviewCount.toString(),
                ',"privacy":"Payment amounts, review weights and individual scores stay encrypted (Zama FHE).',
                ' Only this band was decrypted, and its KMS decryption proof was checked on-chain before posting."}}'
            );
    }

    /// @notice 450 -> "4.5", 500 -> "5.0".
    function stars(uint256 hundredths) internal pure returns (string memory) {
        return string.concat((hundredths / 100).toString(), ".", ((hundredths % 100) / 10).toString());
    }

    /// @notice Unix seconds -> "YYYY-MM-DDTHH:MM:SSZ" (UTC). Civil-from-days algorithm by Howard Hinnant.
    function isoTimestamp(uint256 ts) internal pure returns (string memory) {
        return string.concat(_isoDate(ts / 86400), "T", _isoTime(ts % 86400), "Z");
    }

    function _isoDate(uint256 daysSinceEpoch) private pure returns (string memory) {
        uint256 z = daysSinceEpoch + 719468;
        uint256 era = z / 146097;
        uint256 doe = z - era * 146097;
        uint256 yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        uint256 doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        uint256 mp = (5 * doy + 2) / 153;
        uint256 month = mp < 10 ? mp + 3 : mp - 9;
        uint256 year = yoe + era * 400 + (month <= 2 ? 1 : 0);
        return string.concat(year.toString(), "-", _two(month), "-", _two(doy - (153 * mp + 2) / 5 + 1));
    }

    function _isoTime(uint256 secs) private pure returns (string memory) {
        return string.concat(_two(secs / 3600), ":", _two((secs % 3600) / 60), ":", _two(secs % 60));
    }

    function _two(uint256 v) private pure returns (string memory) {
        return v < 10 ? string.concat("0", v.toString()) : v.toString();
    }
}
