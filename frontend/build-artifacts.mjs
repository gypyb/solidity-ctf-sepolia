// Genera frontend/artifacts.js a partir de lo que compila Foundry (out/) y del código fuente (src/).
// Uso (desde la raíz del repo):   forge build && node frontend/build-artifacts.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const art = (file, name) => {
  const j = JSON.parse(readFileSync(join(root, "out", file, name + ".json"), "utf8"));
  return { abi: j.abi, bytecode: j.bytecode.object };
};
const src = (p) => readFileSync(join(root, p), "utf8").replace(/\r\n/g, "\n");

const levels = ["Fallback", "Fallout", "Telephone", "Token", "Vault", "Reentrance", "Delegation",
  "Force", "King", "Elevator", "Privacy", "Shop", "GatekeeperTwo",
  "Registry", "CoinFlip", "Stake", "Airdrop", "MintPass", "Dex",
  "YieldFarm", "MerkleAirdrop", "LendingPool", "ERC777Bank", "DAO", "GoatToken", "CultToken"];
const attackers = ["TelephoneAttacker", "ReentranceAttacker", "ForceAttacker", "KingAttacker",
  "ElevatorAttacker", "ShopAttacker", "GatekeeperTwoAttacker",
  "CoinFlipAttacker", "MintPassAttacker",
  "ERC777BankAttacker", "DAOAttacker"];

const out = { contracts: {}, sources: {} };
for (const n of levels) { out.contracts[n] = art(n + ".sol", n); out.sources[n] = src(`src/levels/${n}.sol`); }
for (const n of attackers) { out.contracts[n] = art(n + ".sol", n); out.sources[n] = src(`src/exploits/${n}.sol`); }
out.contracts.Spawner = art("Spawner.sol", "Spawner");

// Fuentes compartidas (importadas por varios niveles): permiten navegar entre archivos en la web.
out.sources["lib/TestToken.sol"] = src("src/levels/lib/TestToken.sol");

writeFileSync(join(root, "frontend", "artifacts.js"),
  "// GENERADO por frontend/build-artifacts.mjs — no editar a mano.\nwindow.CTF_ARTIFACTS = " + JSON.stringify(out) + ";\n");
console.log("frontend/artifacts.js generado:", Object.keys(out.contracts).length, "contratos");
