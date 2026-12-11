// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Airdrop
/// @notice Reto 17. Objetivo: reclamar el airdrop sin tener una firma válida.
/// @dev Vulnerabilidad: verificación de firma rota. Solo se puede reclamar presentando una
///      firma del `signer` del proyecto. PERO el equipo olvidó asignar `signer` en el
///      constructor, así que vale address(0). Y `ecrecover`, ante una firma inválida (por
///      ejemplo v fuera de {27,28}), devuelve address(0). Resultado: una firma "basura" pasa
///      la comprobación. Falta el clásico `require(recuperado != address(0))`.
///      Los bugs de verificación de firmas (ecrecover, replay, malleability) son de los más
///      frecuentes en auditorías modernas.
contract Airdrop {
    address public signer; // BUG: nunca se asigna -> queda en address(0)
    mapping(address => bool) public claimed;
    uint256 public claims;

    /// @notice Reclama tu parte presentando la firma del equipo sobre tu dirección.
    function claim(uint8 v, bytes32 r, bytes32 s) external {
        require(!claimed[msg.sender], "ya reclamado");
        bytes32 hash = keccak256(abi.encodePacked(msg.sender));
        address recovered = ecrecover(hash, v, r, s);
        require(recovered == signer, "firma invalida"); // signer == address(0)
        claimed[msg.sender] = true;
        claims++;
    }
}
