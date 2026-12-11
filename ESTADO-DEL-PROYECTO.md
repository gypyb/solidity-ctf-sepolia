# Estado del proyecto — Solidity CTF (Base Sepolia)

> Nota de traspaso para continuar el trabajo.
> Si eres un asistente: lee este archivo y continúa desde "Pendiente".

## Qué es
CTF público de seguridad de smart contracts estilo Ethernaut, para concienciar de los peligros de
un contrato mal escrito. 24 retos vulnerables en Solidity + exploits + tests (Foundry) + una dApp web.

## Estado actual (2026-12-11)
- ✅ `forge test`: 28 tests en verde (24 exploits + 4 del Spawner).
- ✅ **Botón de conectar arreglado.** Causa: con MetaMask + Phantom instalados, `window.ethereum` quedaba
  en un envoltorio que no respondía ni a `eth_chainId`, y la petición se quedaba colgada para siempre.
  Ahora se usa EIP-6963 (selector de cartera), con aviso si la ventana no aparece y opción de cancelar.
- ✅ **Instancias por jugador**: `src/Spawner.sol` despliega una copia del reto para cada jugador desde la
  web (el dueño original es el Spawner, no el jugador). Ya no se comparten las 13 direcciones.
- ✅ **Interfaz nueva** (`frontend/`): portada, progreso, y por reto las pestañas Jugar, Código vulnerable
  (líneas marcadas), Pistas, Solución (atacante + ataque paso a paso con botones) y Cómo protegerte
  (versión segura + caso real).
- ✅ Probado de punta a punta en un fork local (anvil) de Base Sepolia: los 24 retos se crean, se atacan
  desde la web y salen resueltos; las instancias nuevas salen como "todavía no".
- ✅ Workflow `pages.yml` para publicar `frontend/` en GitHub Pages.
- ✅ CI: quitado `--no-commit` de `forge install` (ya no existe en Foundry 1.x).

## Pendiente
- Probar con MetaMask real en Base Sepolia (con ETH de faucet).
- Activar GitHub Pages: Settings → Pages → Source: "GitHub Actions".

## Direcciones antiguas (instancias compartidas, ya no las usa la web)
Delegate (helper, lo usan las instancias de Delegation): 0xC25f7Efd6C838C2B0181aa313e9CEa51F24b1E9e.
Las demás están en `broadcast/Deploy.s.sol/84532/run-latest.json` (local, no se sube).

## Comandos
```
forge test -vvv
forge build && node frontend/build-artifacts.mjs   # tras cambiar contratos
npx serve frontend -l 3000                         # abrir la web
```
