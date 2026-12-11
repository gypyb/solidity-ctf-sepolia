// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/ERC777Bank.sol";
import "../src/exploits/ERC777BankAttacker.sol";

contract ERC777BankTest is Test {
    ERC777Bank level;

    function setUp() public {
        level = new ERC777Bank(); // mintea 100 HOOK al tx.origin
    }

    function test_Exploit() public {
        address player = tx.origin;
        HookToken token = level.token();

        vm.startPrank(player, player);
        ERC777BankAttacker atk = new ERC777BankAttacker(address(level));
        token.transfer(address(atk), 100 ether); // cebo para el atacante
        atk.attack(100 ether);
        vm.stopPrank();

        assertEq(token.balanceOf(address(level)), 0, "banco no vaciado");
        assertEq(token.balanceOf(player), 1100 ether, "no recibimos el botin");
    }
}
