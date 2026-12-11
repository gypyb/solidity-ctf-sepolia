// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @notice Token ERC-20 mínimo para el reto Dex.
contract SwappableToken {
    string public name;
    string public symbol = "TKN";
    uint8 public decimals = 0;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    constructor(string memory _name) {
        name = _name;
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 a = allowance[from][msg.sender];
        require(a >= amount, "allowance");
        if (a != type(uint256).max) allowance[from][msg.sender] = a - amount;
        _transfer(from, to, amount);
        return true;
    }

    function _transfer(address from, address to, uint256 amount) private {
        require(balanceOf[from] >= amount, "saldo");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
    }
}

/// @title Dex
/// @notice Reto 19 (experto). Objetivo: vaciar por completo una de las dos reservas del Dex.
/// @dev Vulnerabilidad: el precio sale del ratio de reservas del propio Dex
///      (getSwapPrice usa balanceOf del Dex), sin oráculo externo ni protección. Cada swap
///      mueve ese ratio a tu favor, y por el redondeo entero acabas sacando más de lo que
///      metes. Intercambiando de un token al otro varias veces vacías una reserva.
///      Es la base de la manipulación de oráculos y ataques con flash loans en DeFi.
contract Dex {
    address public token1;
    address public token2;

    constructor() {
        SwappableToken t1 = new SwappableToken("Token A");
        SwappableToken t2 = new SwappableToken("Token B");
        token1 = address(t1);
        token2 = address(t2);
        // Reservas del Dex.
        t1.mint(address(this), 100);
        t2.mint(address(this), 100);
        // El jugador (quien firma el despliegue) empieza con 10 de cada uno.
        t1.mint(tx.origin, 10);
        t2.mint(tx.origin, 10);
    }

    function getSwapPrice(address from, address to, uint256 amount) public view returns (uint256) {
        return (amount * balanceOf(to, address(this))) / balanceOf(from, address(this));
    }

    function swap(address from, address to, uint256 amount) external {
        require(from == token1 || from == token2, "token invalido");
        require(to == token1 || to == token2, "token invalido");
        require(balanceOf(from, msg.sender) >= amount, "saldo insuficiente");
        uint256 swapAmount = getSwapPrice(from, to, amount);
        SwappableToken(from).transferFrom(msg.sender, address(this), amount);
        SwappableToken(to).transfer(msg.sender, swapAmount);
    }

    function balanceOf(address token, address account) public view returns (uint256) {
        return SwappableToken(token).balanceOf(account);
    }
}
