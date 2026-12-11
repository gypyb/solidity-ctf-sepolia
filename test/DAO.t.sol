// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/DAO.sol";
import "../src/exploits/DAOAttacker.sol";

contract DAOTest is Test {
    DAO level;

    function setUp() public {
        level = new DAO();
    }

    function test_Exploit() public {
        address player = tx.origin;
        TestToken treasury = level.treasuryToken();

        vm.startPrank(player, player);
        DAOAttacker atk = new DAOAttacker(address(level));
        atk.attack();
        vm.stopPrank();

        assertEq(treasury.balanceOf(address(level)), 0, "tesoro no vaciado");
        assertEq(treasury.balanceOf(player), 1_000_000 ether, "no recibimos el tesoro");
    }
}
