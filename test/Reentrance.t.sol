// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Reentrance.sol";
import "../src/exploits/ReentranceAttacker.sol";

contract ReentranceTest is Test {
    Reentrance level;
    address attacker = makeAddr("attacker");
    address other = makeAddr("other");

    function setUp() public {
        level = new Reentrance();
        // El contrato guarda 0.5 ETH de "otras personas"
        vm.deal(address(this), 1 ether);
        level.donate{value: 0.5 ether}(other);
        vm.deal(attacker, 1 ether);
    }

    function test_Exploit() public {
        vm.startPrank(attacker);
        ReentranceAttacker atk = new ReentranceAttacker(address(level));
        atk.attack{value: 0.1 ether}();
        vm.stopPrank();

        assertEq(address(level).balance, 0, "contrato no vaciado");
    }
}
