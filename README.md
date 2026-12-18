# 🛡️ Solidity CTF — Sepolia

[![tests](https://github.com/gypyb/solidity-ctf-sepolia/actions/workflows/test.yml/badge.svg)](https://github.com/gypyb/solidity-ctf-sepolia/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Foundry](https://img.shields.io/badge/Built%20with-Foundry-red)](https://getfoundry.sh)
[![Solidity](https://img.shields.io/badge/Solidity-0.8.20-363636)](https://soliditylang.org)

Un laboratorio para **aprender seguridad de smart contracts rompiéndolos**, al estilo de
[The Ethernaut](https://ethernaut.openzeppelin.com) de OpenZeppelin.

**25 contratos vulnerables** + sus exploits en Solidity + tests que los demuestran + scripts para
desplegar en la testnet **Base Sepolia** + una **dApp web** para atacarlos desde el navegador con MetaMask.

**▶️ Jugar online:** https://gypyb.github.io/solidity-ctf-sepolia/ (cada jugador crea su propia instancia de cada reto).

> ⚠️ **Solo educativo y solo en testnet.** Usa una cartera *burner* (de pruebas, sin fondos reales).
> Nunca pongas aquí la clave privada de una cartera con dinero.

---

## 🎯 ¿Qué vas a aprender?

Cada reto es una vulnerabilidad real que ha costado millones en la vida real. Aprenderás a
reconocerlas y, sobre todo, a **defenderte** de ellas: control de acceso, reentrada, desbordamientos,
`delegatecall`, `tx.origin`, almacenamiento "privado", denegación de servicio y más.

---

## ⚡ Empezar en 2 minutos

Necesitas [Foundry](https://getfoundry.sh) (`curl -L https://foundry.paradigm.xyz | bash && foundryup`).

```bash
git clone https://github.com/gypyb/solidity-ctf-sepolia.git
cd solidity-ctf-sepolia
forge install foundry-rs/forge-std               # dependencias (solo la 1ª vez)
forge test -vvv                                   # ¡los 26 exploits en verde!
```

Cada test **es el ataque hecho realidad**. Para estudiar uno con la traza completa:

```bash
forge test --match-contract ReentranceTest -vvvv
```

---

## 🕹️ Cómo jugar

Tienes tres niveles de inmersión, de menos a más realista:

### 1. Leer y entender (sin desplegar nada)
Abre un contrato de `src/levels/` (lleva comentada su vulnerabilidad y la defensa correcta) y luego
su test en `test/`, que es el exploit. El reto para ti: escribe tú la **versión segura** y comprueba
que el test del ataque deja de pasar.

### 2. Atacar en Base Sepolia desde la web (dApp)
No hace falta desplegar nada: **cada jugador crea su propia instancia** de cada reto desde la web
(como en Ethernaut), así que lo que rompas tú no afecta a nadie más.

```bash
npx serve frontend -l 3000      # o cualquier servidor estático
# abre http://localhost:3000
```

1. Conecta tu cartera (MetaMask u otra; si tienes varias, la web te deja elegir). La app te cambia a **Base Sepolia**.
2. Consigue ETH de prueba gratis en un [faucet de Base Sepolia](https://docs.base.org/get-started/get-funds).
3. Elige un reto → **Crear mi instancia** → atácala con los botones → **¿Lo he resuelto?**

Cada reto tiene cinco pestañas: **Jugar**, **Código vulnerable** (con las líneas del fallo marcadas),
**Pistas** progresivas, **Solución** (oculta; incluye el contrato atacante y botones para ejecutar el
ataque paso a paso) y **Cómo protegerte** (versión segura + caso real).

> La web no necesita ninguna build. Si cambias contratos, regenera los artefactos que usa:
> `forge build && node frontend/build-artifacts.mjs`.

### 3. Escribir tus propios exploits
Los retos marcados con 🛠️ necesitan un **contrato atacante** (están en `src/exploits/`). Despliégalos
y lánzalos con Foundry, por ejemplo el de reentrada:

```bash
TARGET=<DIRECCION_REENTRANCE> \
forge script script/Exploit.s.sol:ExploitReentrance --rpc-url sepolia --broadcast -vvvv
```

Y lee el almacenamiento "privado" de un contrato directamente con `cast`:

```bash
cast storage <DIRECCION_VAULT> 1 --rpc-url sepolia
```

---

## 📚 Los 26 retos

De los clásicos de control de acceso a vulnerabilidades modernas de DeFi y NFTs, en dificultad creciente.

| # | Contrato | Vulnerabilidad | Idea del exploit |
|---|----------|----------------|------------------|
| 1 | `Fallback` | La `receive()` reasigna el `owner` con una condición trivial | Contribuir una pizca y enviar ETH directo al contrato |
| 2 | `Fallout` | El "constructor" está mal escrito (`Fal1out`) → función pública | Llamar a esa función y apropiarse del contrato |
| 3 | `Telephone` 🛠️ | Usa `tx.origin` en lugar de `msg.sender` | Llamar a través de un contrato intermedio |
| 4 | `Token` | Desbordamiento (underflow) de `uint` | Transferir más de lo que tienes |
| 5 | `Vault` | Lo `private` no es secreto on-chain | Leer la contraseña del slot 1 del almacenamiento |
| 6 | `Reentrance` 🛠️ | Envía ETH antes de actualizar el saldo | Reentrar en `withdraw()` desde el `receive()` del atacante |
| 7 | `Delegation` | `delegatecall` con `msg.data` sin filtrar | Enviar el selector de `pwn()` al fallback |
| 8 | `Force` 🛠️ | No se puede impedir recibir ETH | `selfdestruct` que envía el saldo por la fuerza |
| 9 | `King` 🛠️ | Cambiar de rey hace `transfer` al anterior | Ser rey con un contrato que rechaza el ETH (DoS) |
| 10 | `Elevator` 🛠️ | Confía en un `isLastFloor()` externo | Devolver `false` y luego `true` |
| 11 | `Privacy` | Variable `private` legible del almacenamiento | Leer `data[2]` (slot 5) y usar sus 16 bytes altos |
| 12 | `Shop` 🛠️ | Llama a `price()` externo dos veces | Devolver precio alto antes de vender y bajo después |
| 13 | `GatekeeperTwo` 🛠️ | `extcodesize` 0 + puerta XOR | Atacar desde el constructor con la clave calculada |
| 14 | `Registry` | Rol sin proteger → escalada de privilegios | Auto-registrarse como manager y cambiar el owner |
| 15 | `CoinFlip` 🛠️ | Aleatoriedad predecible (`blockhash`) | Calcular el resultado y apostar siempre a ganador |
| 16 | `Stake` | Initializer público sin inicializar | Llamar a `initialize()` y vaciar el vault |
| 17 | `Airdrop` | `ecrecover` sin comprobar el cero + signer en `address(0)` | Reclamar con una firma inválida (v=0) |
| 18 | `MintPass` 🛠️ | Reentrada por el callback de `safeMint` | Reentrar en `mint()` desde `onERC721Received` |
| 19 | `Dex` | Precio basado en reservas (manipulable) | Desequilibrar el pool a base de swaps hasta vaciarlo |
| 20 | `YieldFarm` | Contabilidad de `rewardDebt` rota (MasterChef) | Depositar y cosechar recompensas no ganadas |
| 21 | `MerkleAirdrop` | Sin registro de reclamaciones | Reutilizar la misma prueba de Merkle para cobrar de más |
| 22 | `LendingPool` | El check de colateral ignora la deuda acumulada | Pedir prestado en bucle hasta vaciar la liquidez |
| 23 | `ERC777Bank` 🛠️ | Reentrada por el callback del token (ERC-777) | Reentrar en `withdraw()` desde `tokensReceived` |
| 24 | `DAO` 🛠️ | Voto por saldo instantáneo, sin snapshot ni timelock | Flash loan de gobernanza para aprobar el saqueo del tesoro |
| 25 | `GoatToken` ☠️ | Puerta trasera oculta en `_transfer` de un "meme coin" (honeypot) | Autotransferirse 1 token exacto para secuestrar la cartera de fees |
| 26 | `CultToken` ☠️ | Backdoor REAL (CULT, mainnet): `setmaxwallet` reescribe balances disfrazada de límite | Llamar a `setmaxwallet(totalSupply)` estando excluido de fee |

🛠️ = necesita un contrato atacante (escríbelo tú, o despliégalo desde la pestaña Solución de la web).

---

## 🗂️ Estructura del proyecto

```
src/
  levels/      los 25 contratos vulnerables (con su fallo y su defensa comentados)
  exploits/    contratos atacantes en Solidity
  Spawner.sol  crea una instancia nueva de un reto para cada jugador (desde la web)
test/          un test por reto que demuestra el exploit (forge test)
script/
  Deploy.s.sol    despliega una copia de los retos (opcional)
  Exploit.s.sol   ejemplo de ataque on-chain (Reentrance)
frontend/      dApp web estática (ethers.js), sin build
  app.js / levels.js / styles.css   lógica, contenido de cada reto y estilos
  artifacts.js                      bytecode + ABI + código (generado por build-artifacts.mjs)
```

---

## 🔑 Las lecciones (cómo defenderse)

- **Control de acceso:** protege con `require(msg.sender == owner)` toda función sensible.
- **Constructores:** usa la palabra `constructor`, nunca una función con el nombre del contrato.
- **`tx.origin` vs `msg.sender`:** para permisos, **siempre `msg.sender`**.
- **Aritmética:** desde Solidity 0.8 las operaciones revierten ante overflow/underflow. Evita `unchecked` salvo que sepas lo que haces.
- **Privacidad:** nada on-chain es secreto. No guardes contraseñas ni claves; como mucho, un *hash*.
- **Reentrada:** patrón *checks-effects-interactions* (actualiza el estado **antes** de enviar ETH) o un candado `nonReentrant` (OpenZeppelin).
- **Recibir ETH y DoS:** no asumas el saldo exacto de un contrato; no dependas de que un `transfer` a un tercero nunca falle.
- **Llamadas externas:** no confíes en lo que devuelve un contrato que no controlas, ni en que devuelva lo mismo dos veces.

---

## 🧰 Requisitos para la parte on-chain (Base Sepolia)

- Una cartera **burner** en MetaMask (créala nueva, aparte de la tuya).
- ETH de prueba de un [faucet de Base Sepolia](https://docs.base.org/get-started/get-funds). Con 0,005 ETH juegas de sobra.
- Para Foundry, el RPC público `https://sepolia.base.org` sirve (chainId 84532).

---

## 📎 Créditos y aviso

Contratos inspirados en [The Ethernaut](https://ethernaut.openzeppelin.com) de OpenZeppelin,
adaptados a Solidity 0.8 y a un flujo de Foundry. Material **educativo**: úsalo solo en redes de
prueba y contra contratos tuyos, nunca contra contratos o personas sin permiso.

Licencia [MIT](./LICENSE).
