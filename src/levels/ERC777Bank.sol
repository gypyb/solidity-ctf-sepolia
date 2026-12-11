// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @notice Token con hook de recepción al estilo ERC-777: al recibir tokens, si el receptor
///         es un contrato, se le avisa llamando a tokensReceived(). Ese callback es lo que
///         abre la puerta a la reentrada.
contract HookToken {
    string public name = "Hook Token";
    string public symbol = "HOOK";
    uint8 public constant decimals = 18;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external {
        totalSupply += amount;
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

    function _transfer(address from, address to, uint256 amount) internal {
        require(balanceOf[from] >= amount, "saldo");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        // Hook ERC-777: avisa al receptor si es un contrato (ignora si no lo implementa).
        if (to.code.length > 0) {
            to.call(abi.encodeWithSignature("tokensReceived(address,uint256)", from, amount));
        }
    }
}

/// @title ERC777Bank
/// @notice Reto 23 (experto). Objetivo: robar todo el token del banco (saldo del banco a 0).
/// @dev Un banco donde depositas y retiras un token con hook de recepción (ERC-777).
///
///      Vulnerabilidad: withdraw() envía los tokens ANTES de actualizar el saldo interno. Como
///      el token avisa al receptor con tokensReceived() durante la transferencia, un contrato
///      atacante puede reentrar en withdraw() mientras su saldo contable sigue intacto y
///      vaciar el banco. Es la reentrada por callback de token (ERC-777/ERC-721), la misma
///      clase de fallo que vació imBTC/Lendf.me (2020) y mercados de Cream Finance (2021).
contract ERC777Bank {
    HookToken public token;
    mapping(address => uint256) public balances;

    constructor() {
        token = new HookToken();
        // Depósitos de "otros usuarios": el botín que se puede robar.
        token.mint(address(this), 1000 ether);
        balances[address(0xdead)] = 1000 ether;
        // El jugador recibe algo para poder entrar.
        token.mint(tx.origin, 100 ether);
    }

    function deposit(uint256 amount) external {
        token.transferFrom(msg.sender, address(this), amount);
        balances[msg.sender] += amount;
    }

    function withdraw(uint256 amount) external {
        require(balances[msg.sender] >= amount, "saldo");
        token.transfer(msg.sender, amount); // BUG: interacción antes que efectos (hook reentra)
        unchecked {
            balances[msg.sender] -= amount; // se ejecuta tarde y puede quedar negativo (underflow)
        }
    }
}
