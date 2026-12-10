// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Token
/// @notice Reto 4. Objetivo: conseguir muchísimos más de los 20 tokens iniciales.
/// @dev Vulnerabilidad: desbordamiento (underflow) en la resta de un uint.
///      El Ethernaut original usa Solidity 0.6 (sin chequeo). Aquí lo recreamos con
///      `unchecked` para reproducir fielmente el fallo en 0.8.
contract Token {
    mapping(address => uint256) balances;
    uint256 public totalSupply;

    constructor(uint256 _initialSupply) {
        balances[msg.sender] = totalSupply = _initialSupply;
    }

    function transfer(address _to, uint256 _value) public returns (bool) {
        unchecked {
            require(balances[msg.sender] - _value >= 0); // siempre cierto en uint: no protege de nada
            balances[msg.sender] -= _value;
            balances[_to] += _value;
        }
        return true;
    }

    function balanceOf(address _owner) public view returns (uint256 balance) {
        return balances[_owner];
    }
}
