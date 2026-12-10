// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Telephone.sol";
import "../src/exploits/TelephoneAttacker.sol";

contract TelephoneTest is Test {
    Telephone level;
    TelephoneAttacker attackerContract;
    address attacker = makeAddr("attacker");

    function setUp() public {
        level = new Telephone(); // owner = este contrato de test
        attackerContract = new TelephoneAttacker();
    }

    function test_Exploit() public {
        // vm.prank(sender, origin): msg.sender Y tx.origin = attacker en la llamada al atacante.
        // El atacante llama a changeOwner -> allí msg.sender = atacante(contrato), tx.origin = attacker.
        vm.prank(attacker, attacker);
        attackerContract.attack(address(level), attacker);
        assertEq(level.owner(), attacker, "no somos owner");
    }
}
