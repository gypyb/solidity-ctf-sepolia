// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/Spawner.sol";
import "../src/levels/Token.sol";
import "../src/levels/Fallback.sol";
import "../src/levels/Reentrance.sol";
import "../src/levels/King.sol";

/// @notice Comprueba que el Spawner crea instancias en las que el jugador NO es el dueño
///         y que la llamada de preparación se ejecuta.
contract SpawnerTest is Test {
    address player = makeAddr("player");

    function _spawn(bytes memory initcode, uint256 cv, bytes memory setup, uint256 sv)
        internal
        returns (address spawner, address instance)
    {
        vm.recordLogs();
        vm.prank(player);
        spawner = address(new Spawner{value: cv + sv}(initcode, cv, setup, sv));
        Vm.Log[] memory logs = vm.getRecordedLogs();
        instance = abi.decode(logs[logs.length - 1].data, (address));
    }

    function test_FallbackOwnerIsSpawner() public {
        (address spawner, address inst) = _spawn(type(Fallback).creationCode, 0, "", 0);
        assertEq(Fallback(payable(inst)).owner(), spawner);
        assertTrue(Fallback(payable(inst)).owner() != player);
    }

    function test_TokenSetupGives20() public {
        bytes memory init = abi.encodePacked(type(Token).creationCode, abi.encode(uint256(21_000_000)));
        bytes memory setup = abi.encodeCall(Token.transfer, (player, 20));
        (, address inst) = _spawn(init, 0, setup, 0);
        assertEq(Token(inst).balanceOf(player), 20);
    }

    function test_KingCanBeDethronedFromSpawner() public {
        vm.deal(player, 1 ether);
        (address spawner, address inst) = _spawn(type(King).creationCode, 0.00001 ether, "", 0);
        assertEq(King(payable(inst))._king(), spawner);
        // Un jugador normal puede coronarse: el Spawner acepta el pago al ser destronado.
        vm.prank(player);
        (bool ok,) = inst.call{value: 0.00001 ether}("");
        assertTrue(ok);
        assertEq(King(payable(inst))._king(), player);
    }

    function test_ReentranceIsFunded() public {
        vm.deal(player, 1 ether);
        bytes memory setup = abi.encodeCall(Reentrance.donate, (address(0xdead)));
        (, address inst) = _spawn(type(Reentrance).creationCode, 0, setup, 0.0001 ether);
        assertEq(inst.balance, 0.0001 ether);
    }
}
