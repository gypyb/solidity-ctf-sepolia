// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/GatekeeperTwo.sol";
import "../src/exploits/GatekeeperTwoAttacker.sol";

contract GatekeeperTwoTest is Test {
    GatekeeperTwo level;
    address attacker = makeAddr("attacker");

    function setUp() public {
        level = new GatekeeperTwo();
    }

    function test_Exploit() public {
        // msg.sender (contrato atacante) != tx.origin (attacker) y extcodesize 0 en el constructor
        vm.prank(attacker, attacker);
        new GatekeeperTwoAttacker(address(level));
        assertEq(level.entrant(), attacker, "no entramos");
    }
}
