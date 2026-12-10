// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Reentrance
/// @notice Reto 6. Objetivo: robar todo el ETH del contrato.
/// @dev Vulnerabilidad: withdraw() envía el ETH ANTES de actualizar el saldo
///      (viola checks-effects-interactions). Un contrato atacante reentra en withdraw()
///      desde su receive() antes de que se descuente el saldo.
///      El Ethernaut original usa Solidity 0.6. Aquí usamos `unchecked` en la resta para
///      reproducir el comportamiento sin que 0.8 revierta por underflow durante la reentrada.
contract Reentrance {
    mapping(address => uint256) public balances;

    function donate(address _to) public payable {
        balances[_to] += msg.value;
    }

    function balanceOf(address _who) public view returns (uint256 balance) {
        return balances[_who];
    }

    function withdraw(uint256 _amount) public {
        if (balances[msg.sender] >= _amount) {
            (bool result,) = msg.sender.call{value: _amount}("");
            if (result) {
                _amount;
            }
            unchecked {
                balances[msg.sender] -= _amount;
            }
        }
    }

    receive() external payable {}
}
