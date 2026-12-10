// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Delegation
/// @notice Reto 7. Objetivo: hacerse con la propiedad del contrato Delegation.
/// @dev Vulnerabilidad: el fallback hace delegatecall con msg.data SIN filtrar. Si envías
///      el selector de pwn(), se ejecuta en el contexto de Delegation y reasigna su owner.
contract Delegate {
    address public owner;

    constructor(address _owner) {
        owner = _owner;
    }

    function pwn() public {
        owner = msg.sender;
    }
}

contract Delegation {
    address public owner;
    Delegate delegate;

    constructor(address _delegateAddress) {
        delegate = Delegate(_delegateAddress);
        owner = msg.sender;
    }

    fallback() external payable {
        (bool result,) = address(delegate).delegatecall(msg.data);
        if (result) {
            this;
        }
    }
}
