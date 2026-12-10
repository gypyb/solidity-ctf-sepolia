// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Elevator
/// @notice Reto 10. Objetivo: conseguir que `top` sea true (llegar al último piso).
/// @dev Vulnerabilidad: confía en isLastFloor() de un contrato externo (msg.sender) y la
///      llama dos veces. Un atacante puede devolver false la primera vez y true la segunda.
interface Building {
    function isLastFloor(uint256) external returns (bool);
}

contract Elevator {
    bool public top;
    uint256 public floor;

    function goTo(uint256 _floor) public {
        Building building = Building(msg.sender);

        if (!building.isLastFloor(_floor)) {
            floor = _floor;
            top = building.isLastFloor(floor);
        }
    }
}
