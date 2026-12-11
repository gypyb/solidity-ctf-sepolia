// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Registry
/// @notice Reto 14. Objetivo: hacerte con la propiedad del contrato.
/// @dev Vulnerabilidad: escalada de privilegios por un rol sin proteger. La idea era que
///      solo un "manager" pudiera cambiar el owner, pero enroll() deja que CUALQUIERA se
///      registre como manager. Así, un atacante se auto-asciende y luego cambia el owner.
///      Es el patrón de muchos hacks de 2023-2024: una función crítica a la que le falta el
///      control de acceso adecuado (un modifier onlyOwner / onlyRole).
contract Registry {
    address public owner;
    mapping(address => bool) public managers;

    constructor() {
        owner = msg.sender;
        managers[msg.sender] = true;
    }

    /// @dev BUG: pensado como "alta en una lista blanca", pero no comprueba nada:
    ///      cualquiera puede convertirse en manager.
    function enroll() external {
        managers[msg.sender] = true;
    }

    function setOwner(address _owner) external {
        require(managers[msg.sender], "solo managers");
        owner = _owner;
    }
}
