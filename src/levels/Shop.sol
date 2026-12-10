// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Shop
/// @notice Reto 12. Objetivo: comprar el artículo por menos de su precio (price < 100).
/// @dev Vulnerabilidad: llama a price() del comprador (externo) dos veces y es view. El
///      comprador puede devolver un precio alto antes de vender y uno bajo después, mirando
///      isSold() del propio Shop.
interface Buyer {
    function price() external view returns (uint256);
}

contract Shop {
    uint256 public price = 100;
    bool public isSold;

    function buy() public {
        Buyer _buyer = Buyer(msg.sender);

        if (_buyer.price() >= price && !isSold) {
            isSold = true;
            price = _buyer.price();
        }
    }
}
