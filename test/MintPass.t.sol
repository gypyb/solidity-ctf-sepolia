// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/MintPass.sol";
import "../src/exploits/MintPassAttacker.sol";

contract MintPassTest is Test {
    MintPass level;

    function setUp() public {
        level = new MintPass();
    }

    function test_Exploit() public {
        MintPassAttacker atk = new MintPassAttacker(address(level));
        atk.attack(3); // reentra hasta acuñar 3 pese al limite de 1
        assertGe(level.totalMinted(), 3, "no superamos el limite");
    }
}
