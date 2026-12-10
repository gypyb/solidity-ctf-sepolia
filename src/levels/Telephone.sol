// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Telephone
/// @notice Reto 3. Objetivo: hacerse con la propiedad del contrato.
/// @dev Vulnerabilidad: usa tx.origin en vez de msg.sender. Interponiendo un contrato
///      intermedio, tx.origin (la persona) y msg.sender (el contrato) difieren.
contract Telephone {
    address public owner;

    constructor() {
        owner = msg.sender;
    }

    function changeOwner(address _owner) public {
        if (tx.origin != msg.sender) {
            owner = _owner;
        }
    }
}
