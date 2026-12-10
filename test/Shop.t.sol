// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Shop.sol";
import "../src/exploits/ShopAttacker.sol";

contract ShopTest is Test {
    Shop level;

    function setUp() public {
        level = new Shop();
    }

    function test_Exploit() public {
        ShopAttacker atk = new ShopAttacker(address(level));
        atk.attack();
        assertTrue(level.isSold(), "no se compro");
        assertLt(level.price(), 100, "no se bajo el precio");
    }
}
