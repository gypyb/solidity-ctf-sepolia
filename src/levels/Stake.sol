// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Stake
/// @notice Reto 16. Objetivo: hacerte con el control y vaciar el contrato.
/// @dev Vulnerabilidad: initializer sin proteger. Este contrato imita un vault "actualizable"
///      (patrón proxy): el constructor no fija el owner, se supone que se llama a initialize()
///      justo después de desplegar. Pero initialize() es público y aquí NADIE lo llamó, así
///      que el primero que lo invoque se convierte en owner y puede retirar los fondos.
///      Es una de las clases de bug más explotadas en 2023-2024 (initializers sin front-run
///      protection ni desactivar en la implementación).
contract Stake {
    address public owner;
    bool private initialized;
    mapping(address => uint256) public staked;

    constructor() payable {
        // A propósito vacío: el owner se fija en initialize() (patrón de contratos proxy).
    }

    function initialize(address _owner) external {
        require(!initialized, "ya inicializado");
        initialized = true;
        owner = _owner;
    }

    function stake() external payable {
        staked[msg.sender] += msg.value;
    }

    function emergencyWithdraw(address payable to) external {
        require(msg.sender == owner, "solo owner");
        (bool ok,) = to.call{value: address(this).balance}("");
        require(ok, "fallo al enviar");
    }

    receive() external payable {}
}
