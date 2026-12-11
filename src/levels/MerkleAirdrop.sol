// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./lib/TestToken.sol";

/// @title MerkleAirdrop
/// @notice Reto 21. Objetivo: vaciar el token del airdrop reclamando de más.
/// @dev Airdrop por árbol de Merkle: presentas tu (dirección, cantidad) y una prueba, y si
///      el hash encaja con la raíz, cobras. La verificación de Merkle es correcta.
///
///      Vulnerabilidad: NO existe ningún registro de quién ya ha reclamado (falta el típico
///      `mapping(address => bool) claimed`). Con la misma prueba válida puedes llamar a
///      claim() tantas veces como quieras y vaciar el contrato. Es uno de los fallos más
///      repetidos en airdrops reales.
contract MerkleAirdrop {
    TestToken public token;
    bytes32 public merkleRoot;

    constructor(bytes32 _root) {
        token = new TestToken("Airdrop", "AIR");
        token.mint(address(this), 500 ether);
        merkleRoot = _root;
    }

    function claim(uint256 amount, bytes32[] calldata proof) external {
        bytes32 leaf = keccak256(abi.encodePacked(msg.sender, amount));
        require(_verify(proof, leaf), "prueba invalida");
        // BUG: no se marca como reclamado -> se puede repetir indefinidamente.
        token.transfer(msg.sender, amount);
    }

    function _verify(bytes32[] calldata proof, bytes32 leaf) internal view returns (bool) {
        bytes32 h = leaf;
        for (uint256 i = 0; i < proof.length; i++) {
            bytes32 p = proof[i];
            h = h <= p ? keccak256(abi.encodePacked(h, p)) : keccak256(abi.encodePacked(p, h));
        }
        return h == merkleRoot;
    }
}
