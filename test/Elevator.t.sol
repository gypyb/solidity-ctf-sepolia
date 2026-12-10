// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Elevator.sol";
import "../src/exploits/ElevatorAttacker.sol";

contract ElevatorTest is Test {
    Elevator level;

    function setUp() public {
        level = new Elevator();
    }

    function test_Exploit() public {
        ElevatorAttacker atk = new ElevatorAttacker(address(level));
        atk.attack();
        assertTrue(level.top(), "no llegamos al top");
    }
}
