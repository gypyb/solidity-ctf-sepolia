// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Spawner
/// @notice Crea una instancia NUEVA de un reto para un jugador, desde el navegador.
/// @dev La dApp envía una transacción de creación de este contrato con el bytecode del
///      reto. Así el "dueño" original del reto (msg.sender en su constructor) es este
///      Spawner y no el jugador: el jugador empieza sin privilegios, como en Ethernaut.
///      Opcionalmente hace una llamada de preparación (p. ej. dar 20 tokens al jugador o
///      depositar ETH para que haya algo que robar).
contract Spawner {
    event Spawned(address indexed player, address instance);

    constructor(bytes memory initcode, uint256 createValue, bytes memory setup, uint256 setupValue)
        payable
    {
        require(msg.value == createValue + setupValue, "value incorrecto");
        address instance;
        assembly {
            instance := create(createValue, add(initcode, 0x20), mload(initcode))
        }
        require(instance != address(0), "fallo al crear el reto");
        if (setup.length > 0) {
            (bool ok,) = instance.call{value: setupValue}(setup);
            require(ok, "fallo en la preparacion");
        }
        emit Spawned(msg.sender, instance);
    }

    /// @dev Acepta ETH: en King, el Spawner es el primer rey y debe poder cobrar al ser destronado.
    receive() external payable {}
}
