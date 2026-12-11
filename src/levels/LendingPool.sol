// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./lib/TestToken.sol";

/// @title LendingPool
/// @notice Reto 22. Objetivo: dejar insolvente el protocolo vaciando su liquidez (USD a 0).
/// @dev Mercado de préstamos simple: depositas colateral y pides prestado un token "USD"
///      contra ese colateral. El precio es 1:1 para simplificar.
///
///      Vulnerabilidad: borrow() comprueba la nueva petición contra el colateral, pero NO
///      tiene en cuenta la DEUDA que ya tienes acumulada (`debtOf`). Así, con 100 de colateral
///      puedes pedir 100 una y otra vez hasta vaciar la liquidez del pool, quedando
///      masivamente infracolateralizado. Es un fallo de contabilidad de salud/colateral
///      (health factor) típico de los mercados de préstamos.
contract LendingPool {
    TestToken public collateral;
    TestToken public debtToken;
    uint256 public constant PRICE = 1; // 1 colateral = 1 USD
    mapping(address => uint256) public collateralOf;
    mapping(address => uint256) public debtOf;

    constructor() {
        collateral = new TestToken("Collateral", "COL");
        debtToken = new TestToken("USD Stable", "USD");
        debtToken.mint(address(this), 500 ether); // liquidez disponible para prestar
        collateral.mint(tx.origin, 100 ether); // el jugador tiene algo de colateral
    }

    function depositCollateral(uint256 amount) external {
        collateral.transferFrom(msg.sender, address(this), amount);
        collateralOf[msg.sender] += amount;
    }

    function borrow(uint256 amount) external {
        // BUG: ignora debtOf[msg.sender] (la deuda ya existente). Debería ser:
        //   require(debtOf[msg.sender] + amount <= collateralOf[msg.sender] * PRICE);
        require(amount <= collateralOf[msg.sender] * PRICE, "colateral insuficiente");
        debtOf[msg.sender] += amount;
        debtToken.transfer(msg.sender, amount);
    }

    function repay(uint256 amount) external {
        debtToken.transferFrom(msg.sender, address(this), amount);
        debtOf[msg.sender] -= amount;
    }
}
