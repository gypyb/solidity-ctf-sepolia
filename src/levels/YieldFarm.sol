// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./lib/TestToken.sol";

/// @title YieldFarm
/// @notice Reto 20. Objetivo: vaciar por completo el pool de recompensas (reward pool a 0).
/// @dev Granja de staking al estilo MasterChef. Cada usuario tiene `amount` (lo que ha
///      depositado) y `rewardDebt` (la recompensa que YA le correspondía en el momento de
///      entrar, para no cobrarla dos veces). Las recompensas pendientes se calculan como
///      `amount * accRewardPerShare / PRECISION - rewardDebt`.
///
///      Vulnerabilidad: en deposit(), al actualizar la posición del usuario se pone
///      `rewardDebt = 0` en lugar de `amount * accRewardPerShare / PRECISION`. Como el pool
///      ya tiene recompensas acumuladas (accRewardPerShare > 0), el atacante queda con una
///      "deuda" de 0 y, al cosechar, se lleva recompensas que nunca generó. Es el patrón de
///      bugs de contabilidad de rewardDebt que ha vaciado varios farms.
contract YieldFarm {
    struct UserInfo {
        uint256 amount;
        uint256 rewardDebt;
    }

    TestToken public stakeToken;
    TestToken public rewardToken;
    uint256 public accRewardPerShare; // escalado por PRECISION
    uint256 public constant PRECISION = 1e12;
    mapping(address => UserInfo) public userInfo;

    constructor() {
        stakeToken = new TestToken("Stake LP", "sLP");
        rewardToken = new TestToken("Reward", "RWD");
        // Pool de recompensas prefinanciado.
        rewardToken.mint(address(this), 1_000_000 ether);
        // Recompensas ya acumuladas por bloques anteriores (1 recompensa por token stakeado).
        accRewardPerShare = PRECISION;
        // El jugador (quien firma el despliegue) recibe LP para entrar al farm.
        stakeToken.mint(tx.origin, 1_000_000 ether);
    }

    function pendingReward(address who) public view returns (uint256) {
        UserInfo storage u = userInfo[who];
        return u.amount * accRewardPerShare / PRECISION - u.rewardDebt;
    }

    function deposit(uint256 amount) external {
        UserInfo storage u = userInfo[msg.sender];
        _harvest(u);
        stakeToken.transferFrom(msg.sender, address(this), amount);
        u.amount += amount;
        u.rewardDebt = 0; // BUG: debería ser u.amount * accRewardPerShare / PRECISION
    }

    function harvest() external {
        _harvest(userInfo[msg.sender]);
    }

    function withdraw(uint256 amount) external {
        UserInfo storage u = userInfo[msg.sender];
        require(u.amount >= amount, "insuficiente");
        _harvest(u);
        u.amount -= amount;
        u.rewardDebt = u.amount * accRewardPerShare / PRECISION;
        stakeToken.transfer(msg.sender, amount);
    }

    function _harvest(UserInfo storage u) internal {
        if (u.amount == 0) return;
        uint256 pending = u.amount * accRewardPerShare / PRECISION - u.rewardDebt;
        if (pending > 0) {
            uint256 bal = rewardToken.balanceOf(address(this));
            if (pending > bal) pending = bal;
            rewardToken.transfer(msg.sender, pending);
        }
        u.rewardDebt = u.amount * accRewardPerShare / PRECISION;
    }
}
