// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Privacy
/// @notice Reto 11. Objetivo: abrir el contrato (locked = false).
/// @dev Vulnerabilidad: la clave es `private`, pero el almacenamiento es público. La clave
///      está en data[2] (slot 5); basta leerla y pasar sus 16 bytes altos a unlock().
///      Disposición de slots: 0=locked, 1=ID, 2=(flattening,denomination,awkwardness),
///      3=data[0], 4=data[1], 5=data[2].
contract Privacy {
    bool public locked = true;
    uint256 public ID = block.timestamp;
    uint8 private flattening = 10;
    uint8 private denomination = 255;
    uint16 private awkwardness = uint16(block.timestamp);
    bytes32[3] private data;

    constructor(bytes32[3] memory _data) {
        data = _data;
    }

    function unlock(bytes16 _key) public {
        require(_key == bytes16(data[2]));
        locked = false;
    }
}
