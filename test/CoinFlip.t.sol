// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/CoinFlip.sol";
import "../src/exploits/CoinFlipAttacker.sol";

contract CoinFlipTest is Test {
    CoinFlip level;

    function setUp() public {
        level = new CoinFlip();
        vm.roll(100); // un número de bloque con blockhash no nulo
    }

    function test_Exploit() public {
        CoinFlipAttacker atk = new CoinFlipAttacker(address(level));
        atk.attack(10);
        assertGe(level.wins(), 10, "no encadenamos 10 victorias");
    }
}
