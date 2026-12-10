# 🛡️ Solidity CTF — Sepolia

[![tests](https://github.com/TU_USUARIO/solidity-ctf-sepolia/actions/workflows/test.yml/badge.svg)](https://github.com/TU_USUARIO/solidity-ctf-sepolia/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Foundry](https://img.shields.io/badge/Built%20with-Foundry-red)](https://getfoundry.sh)

Laboratorio de **seguridad de smart contracts** al estilo [Ethernaut](https://ethernaut.openzeppelin.com): seis contratos vulnerables, sus exploits escritos en Solidity, tests que los demuestran en local y scripts para desplegarlos y atacarlos **de verdad en la testnet Sepolia**.

Pensado para aprender cómo se rompen los contratos y, sobre todo, cómo **no** escribirlos.

> ⚠️ **Solo con fines educativos y solo en testnet.** Usa siempre una cartera *burner* (desechable, sin fondos reales). Nunca pongas aquí la clave privada de una cartera con dinero.

---

## 📚 Los retos

| # | Contrato | Vulnerabilidad | Idea del exploit |
|---|----------|----------------|------------------|
| 1 | `Fallback` | La `receive()` reasigna el `owner` con una condición trivial | Contribuir una pizca y luego enviar ETH directo al contrato |
| 2 | `Fallout` | El "constructor" está mal escrito (`Fal1out`) → es una función pública | Llamar a esa función y apropiarse del contrato |
| 3 | `Telephone` | Usa `tx.origin` en lugar de `msg.sender` | Llamar a través de un contrato intermedio |
| 4 | `Token` | Desbordamiento (underflow) de `uint` | Transferir más de lo que tienes |
| 5 | `Vault` | Lo `private` no es secreto on-chain | Leer la contraseña del slot 1 del almacenamiento |
| 6 | `Reentrance` | Envía ETH antes de actualizar el saldo | Reentrar en `withdraw()` desde el `receive()` del atacante |
| 7 | `Delegation` | `delegatecall` con `msg.data` sin filtrar | Enviar el selector de `pwn()` al fallback |
| 8 | `Force` | No se puede impedir recibir ETH | `selfdestruct` que envía el saldo por la fuerza |
| 9 | `King` | Cambiar de rey hace `transfer` al anterior | Ser rey con un contrato que rechaza el ETH (DoS) |
| 10 | `Elevator` | Confía en un `isLastFloor()` externo | Devolver `false` y luego `true` |
| 11 | `Privacy` | Variable `private` legible del almacenamiento | Leer `data[2]` (slot 5) y usar sus 16 bytes altos |
| 12 | `Shop` | Llama a `price()` externo dos veces | Devolver precio alto antes de vender y bajo después |
| 13 | `GatekeeperTwo` | `extcodesize` 0 + puerta XOR | Atacar desde el constructor con la clave calculada |

Cada contrato lleva comentarios explicando su fallo y la defensa correcta.

---

## 🧰 Requisitos

- [**Foundry**](https://getfoundry.sh) (incluye `forge` y `cast`):
  ```bash
  curl -L https://foundry.paradigm.xyz | bash
  foundryup
  ```
- Para la parte de Sepolia:
  - Una cartera **burner** en MetaMask (crea una nueva, aparte de la tuya).
  - Un RPC de Sepolia: clave gratuita en [Alchemy](https://alchemy.com) o [Infura](https://infura.io).
  - ETH de prueba de un *faucet* de Sepolia (p. ej. [sepoliafaucet.com](https://sepoliafaucet.com) o el de Alchemy/Google Cloud).

---

## 🚀 Puesta en marcha

```bash
# 1. Clonar e instalar dependencias
git clone https://github.com/TU_USUARIO/solidity-ctf-sepolia.git
cd solidity-ctf-sepolia
forge install foundry-rs/forge-std --no-commit

# 2. Compilar
forge build

# 3. Ejecutar todos los exploits en local (red simulada, sin gastar nada)
forge test -vvv
```

Deberías ver los seis tests en verde: cada uno **demuestra el ataque** contra su contrato.

```bash
# Ejecutar un solo reto
forge test --match-contract ReentranceTest -vvv
```

---

## 🌐 Desplegar en Sepolia (opcional, lo "realista")

```bash
# 1. Prepara tus variables de entorno
cp .env.example .env
#    edita .env y rellena SEPOLIA_RPC_URL y PRIVATE_KEY (clave de tu burner)

# 2. Carga el .env
source .env

# 3. Despliega los seis contratos a Sepolia
forge script script/Deploy.s.sol:Deploy --rpc-url sepolia --broadcast -vvvv
```

Al terminar, la consola imprime la dirección de cada contrato. Guárdalas.

### Atacar una instancia real

Con los contratos ya en Sepolia, puedes explotarlos desde `cast` o desde un script. Ejemplos:

**Reto 5 (Vault)** — leer la contraseña del almacenamiento y abrir la caja:
```bash
# Leer el slot 1 (la contraseña "private")
cast storage <DIRECCION_VAULT> 1 --rpc-url sepolia

# Abrir la caja con esa contraseña
cast send <DIRECCION_VAULT> "unlock(bytes32)" <0xCONTRASEÑA> \
  --rpc-url sepolia --private-key $PRIVATE_KEY
```

**Reto 6 (Reentrance)** — desplegar y lanzar el atacante con un script:
```bash
TARGET=<DIRECCION_REENTRANCE> \
forge script script/Exploit.s.sol:ExploitReentrance \
  --rpc-url sepolia --broadcast -vvvv
```

---

## 🖥️ Interfaz web (dApp)

En `frontend/` hay una dApp de un solo archivo (HTML + ethers.js) para interactuar con los
contratos desde el navegador con MetaMask: conectar la cartera, elegir nivel, pegar la
dirección desplegada y llamar a las funciones (incluido leer el almacenamiento del Vault).

```bash
cd frontend && python3 -m http.server 8080   # abre http://localhost:8080
```

## 🗂️ Estructura

```
src/
  levels/      los seis contratos vulnerables
  exploits/    contratos atacantes (Telephone, Reentrance)
test/          un test por reto que demuestra el exploit
script/        despliegue (Deploy) y explotación en cadena (Exploit)
frontend/      dApp web (ethers.js + MetaMask) para interactuar en Sepolia
```

---

## 🔑 Las lecciones

- **Control de acceso:** protege con `msg.sender == owner` toda función sensible; nunca dejes una vía trivial para cambiar el dueño.
- **Constructores:** usa la palabra `constructor`, no una función con el nombre del contrato (fallo histórico recreado en `Fallout`).
- **`tx.origin` vs `msg.sender`:** para permisos usa siempre `msg.sender`; `tx.origin` se engaña con un contrato intermedio.
- **Aritmética:** desde Solidity 0.8 las operaciones revierten ante overflow/underflow; antes hacía falta `SafeMath`. No uses `unchecked` sin estar seguro.
- **Privacidad:** nada on-chain es secreto. No guardes contraseñas ni claves; guarda como mucho un *hash*.
- **Reentrada:** sigue el patrón *checks-effects-interactions* (actualiza el estado **antes** de enviar) o usa un candado `nonReentrant` (OpenZeppelin).

---

## 📎 Créditos

Los contratos están inspirados en los retos de [The Ethernaut](https://ethernaut.openzeppelin.com) de OpenZeppelin, adaptados a Solidity 0.8 y a un flujo de Foundry.

## ⚖️ Aviso legal

Material educativo. No lo uses contra contratos o personas sin permiso. Desplegar y atacar solo en redes de prueba y con contratos tuyos.
