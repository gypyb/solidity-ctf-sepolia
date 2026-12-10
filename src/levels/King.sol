// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title King
/// @notice Reto 9. Objetivo: convertirte en King y que NADIE pueda destronarte.
/// @dev Vulnerabilidad: para cambiar de rey, el contrato hace transfer() al rey anterior.
///      Si el rey es un contrato que rechaza el ETH, ese transfer revierte y el trono queda
///      bloqueado para siempre (denegación de servicio).
contract King {
    address king;
    uint256 public prize;
    address public owner;

    constructor() payable {
        owner = msg.sender;
        king = msg.sender;
        prize = msg.value;
    }

    receive() external payable {
        require(msg.value >= prize || msg.sender == owner);
        payable(king).transfer(msg.value);
        king = msg.sender;
        prize = msg.value;
    }

    function _king() public view returns (address) {
        return king;
    }
}
