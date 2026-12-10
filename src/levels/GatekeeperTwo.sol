// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title GatekeeperTwo
/// @notice Reto 13. Objetivo: registrarte como `entrant`.
/// @dev Tres barreras:
///      gateOne  -> msg.sender != tx.origin  (hay que llamar desde un contrato).
///      gateTwo  -> extcodesize(caller) == 0 (llamar desde el CONSTRUCTOR del atacante,
///                  cuando su código aún no está desplegado).
///      gateThree-> un XOR que fija la clave a partir de la dirección del atacante.
contract GatekeeperTwo {
    address public entrant;

    modifier gateOne() {
        require(msg.sender != tx.origin);
        _;
    }

    modifier gateTwo() {
        uint256 x;
        assembly {
            x := extcodesize(caller())
        }
        require(x == 0);
        _;
    }

    modifier gateThree(bytes8 _gateKey) {
        require(
            uint64(bytes8(keccak256(abi.encodePacked(msg.sender)))) ^ uint64(_gateKey)
                == type(uint64).max
        );
        _;
    }

    function enter(bytes8 _gateKey) public gateOne gateTwo gateThree(_gateKey) returns (bool) {
        entrant = tx.origin;
        return true;
    }
}
