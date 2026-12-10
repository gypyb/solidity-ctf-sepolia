// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Fallout
/// @notice Reto 2. Objetivo: hacerse con la propiedad del contrato.
/// @dev Vulnerabilidad: el "constructor" está mal escrito (Fal1out, con un 1), así que
///      en realidad es una función pública normal que cualquiera puede invocar.
contract Fallout {
    mapping(address => uint256) allocations;
    address payable public owner;

    /* constructor */
    function Fal1out() public payable {
        owner = payable(msg.sender);
        allocations[owner] = msg.value;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "caller is not the owner");
        _;
    }

    function allocate() public payable {
        allocations[msg.sender] += msg.value;
    }

    function sendAllocation(address payable allocator) public {
        require(allocations[allocator] > 0);
        allocator.transfer(allocations[allocator]);
    }

    function collectAllocations() public onlyOwner {
        payable(msg.sender).transfer(address(this).balance);
    }

    function allocatorBalance(address allocator) public view returns (uint256) {
        return allocations[allocator];
    }
}
