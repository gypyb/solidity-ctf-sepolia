// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title CoinFlip
/// @notice Reto 15. Objetivo: acertar la moneda 10 veces seguidas (wins >= 10).
/// @dev Vulnerabilidad: aleatoriedad predecible. El "azar" sale de blockhash del bloque
///      anterior, un dato PÚBLICO que cualquier contrato puede leer en la misma transacción.
///      Un atacante calcula el resultado antes de apostar y nunca falla.
///      Sigue siendo uno de los fallos más comunes en juegos, loterías y sorteos on-chain.
contract CoinFlip {
    uint256 public wins;
    uint256 constant FACTOR = 57896044618658097711785492504343953926634992332820282019728792003956564819968;

    /// @notice Apuesta por cara (true) o cruz (false).
    function flip(bool guess) external returns (bool) {
        uint256 blockValue = uint256(blockhash(block.number - 1));
        bool side = (blockValue / FACTOR) == 1;
        if (side == guess) {
            wins++;
            return true;
        } else {
            wins = 0;
            return false;
        }
    }
}
