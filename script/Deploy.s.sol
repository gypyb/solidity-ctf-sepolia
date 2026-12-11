// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../src/levels/Fallback.sol";
import "../src/levels/Fallout.sol";
import "../src/levels/Telephone.sol";
import "../src/levels/Token.sol";
import "../src/levels/Vault.sol";
import "../src/levels/Reentrance.sol";
import "../src/levels/Delegation.sol";
import "../src/levels/Force.sol";
import "../src/levels/King.sol";
import "../src/levels/Elevator.sol";
import "../src/levels/Privacy.sol";
import "../src/levels/Shop.sol";
import "../src/levels/GatekeeperTwo.sol";

/// @notice Despliega los trece retos a la red configurada (p. ej. Base Sepolia) e imprime sus direcciones.
/// @dev     forge script script/Deploy.s.sol:Deploy --rpc-url https://sepolia.base.org --broadcast -vvvv
contract Deploy is Script {
    function run() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address me = vm.addr(pk);

        bytes32[3] memory privacyData;
        privacyData[0] = keccak256("a");
        privacyData[1] = keccak256("b");
        privacyData[2] = keccak256("cambia-esta-clave");

        vm.startBroadcast(pk);

        Fallback fb = new Fallback();
        Fallout fo = new Fallout();
        Telephone tel = new Telephone();
        Token tok = new Token(21_000_000);
        Vault vault = new Vault(bytes32("cambia-este-secreto"));
        Reentrance re = new Reentrance();
        Delegate del = new Delegate(me);
        Delegation delegation = new Delegation(address(del));
        Force force = new Force();
        King king = new King{value: 0.00001 ether}();
        Elevator elevator = new Elevator();
        Privacy privacy = new Privacy(privacyData);
        Shop shop = new Shop();
        GatekeeperTwo gk2 = new GatekeeperTwo();

        vm.stopBroadcast();

        console2.log("Fallback     :", address(fb));
        console2.log("Fallout      :", address(fo));
        console2.log("Telephone    :", address(tel));
        console2.log("Token        :", address(tok));
        console2.log("Vault        :", address(vault));
        console2.log("Reentrance   :", address(re));
        console2.log("Delegation   :", address(delegation));
        console2.log("Force        :", address(force));
        console2.log("King         :", address(king));
        console2.log("Elevator     :", address(elevator));
        console2.log("Privacy      :", address(privacy));
        console2.log("Shop         :", address(shop));
        console2.log("GatekeeperTwo:", address(gk2));
    }
}
