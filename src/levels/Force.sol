// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Force
/// @notice Reto 8. Objetivo: hacer que el contrato tenga saldo (> 0), aunque no tiene
///         ninguna función para recibir ETH.
/// @dev Vulnerabilidad: no se puede impedir recibir ETH. Un contrato que hace selfdestruct
///      envía su saldo a la dirección objetivo por la fuerza, sin pasar por receive/fallback.
contract Force {
    // Sin receive, sin fallback, sin funciones payable. Y aun así se le puede meter ETH.
}
