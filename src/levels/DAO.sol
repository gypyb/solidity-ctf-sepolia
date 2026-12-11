// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./lib/TestToken.sol";

interface IFlashBorrower {
    function onFlashLoan(uint256 amount, bytes calldata data) external;
}

/// @notice Token de gobernanza con préstamo flash: cualquiera puede tomar prestado del pool
///         del propio token siempre que lo devuelva en la misma transacción.
contract GovToken {
    string public name = "Governance Token";
    string public symbol = "GOV";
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
    }

    /// @notice Préstamo flash: presta `amount` del pool del token y exige recuperarlo al final.
    function flashLoan(uint256 amount, address target, bytes calldata data) external {
        uint256 bal = balanceOf[address(this)];
        require(bal >= amount, "liquidez");
        balanceOf[address(this)] = bal - amount;
        balanceOf[target] += amount;
        IFlashBorrower(target).onFlashLoan(amount, data);
        require(balanceOf[address(this)] >= bal, "flash no repagado");
    }
}

/// @title DAO
/// @notice Reto 24 (experto). Objetivo: vaciar el tesoro de la DAO (treasury a 0).
/// @dev Una DAO que ejecuta propuestas (mover fondos del tesoro) si quien la invoca supera el
///      quórum de poder de voto.
///
///      Vulnerabilidad: el poder de voto se mide con el SALDO ACTUAL de govToken
///      (`balanceOf(msg.sender)`), sin instantánea histórica (snapshot) ni bloqueo temporal
///      (timelock). Combinado con el préstamo flash del propio token, un atacante toma
///      prestados tokens suficientes para superar el quórum, ejecuta una propuesta que le
///      transfiere todo el tesoro y devuelve el préstamo, todo en una sola transacción.
///      Es el ataque de gobernanza con flash loan (p. ej. Beanstalk, abril de 2022: ~182 M$).
contract DAO {
    GovToken public govToken;
    TestToken public treasuryToken;
    uint256 public quorum;

    constructor() {
        govToken = new GovToken();
        treasuryToken = new TestToken("DAO Treasury", "DAOT");
        treasuryToken.mint(address(this), 1_000_000 ether); // fondos del tesoro
        uint256 supply = 1_000_000 ether;
        govToken.mint(address(govToken), supply); // liquidez prestable vía flash loan
        quorum = supply / 2 + 1; // mayoría simple del poder de voto
    }

    function executeProposal(address to, uint256 amount) external {
        // BUG: mide el voto con el saldo instantáneo, sin snapshot ni timelock.
        require(govToken.balanceOf(msg.sender) >= quorum, "sin quorum");
        treasuryToken.transfer(to, amount);
    }
}
