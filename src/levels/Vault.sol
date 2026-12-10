// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Vault
/// @notice Reto 5. Objetivo: conseguir que locked sea false.
/// @dev Vulnerabilidad: una variable `private` NO es secreta. El almacenamiento del
///      contrato es público; la contraseña se puede leer del slot 1.
contract Vault {
    bool public locked;
    bytes32 private password;

    constructor(bytes32 _password) {
        locked = true;
        password = _password;
    }

    function unlock(bytes32 _password) public {
        if (password == _password) {
            locked = false;
        }
    }
}
