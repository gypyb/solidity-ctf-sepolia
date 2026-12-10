// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../src/levels/Fallback.sol";
import "../src/levels/Fallout.sol";
import "../src/levels/Telephone.sol";
import "../src/levels/Token.sol";
import "../src/levels/Vault.sol";
import "../src/levels/Reentrance.sol";

/// @notice Despliega los seis retos a la red configurada (p. ej. Sepolia) e imprime sus direcciones.
/// @dev     forge script script/Deploy.s.sol:Deploy --rpc-url sepolia --broadcast -vvvv
contract Deploy is Script {
    function run() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(pk);

        Fallback fb = new Fallback();
        Fallout fo = new Fallout();
        Telephone tel = new Telephone();
        Token tok = new Token(21_000_000);
        Vault vault = new Vault(bytes32("cambia-este-secreto"));
        Reentrance re = new Reentrance();

        vm.stopBroadcast();

        console2.log("Fallback  :", address(fb));
        console2.log("Fallout   :", address(fo));
        console2.log("Telephone :", address(tel));
        console2.log("Token     :", address(tok));
        console2.log("Vault     :", address(vault));
        console2.log("Reentrance:", address(re));
    }
}
