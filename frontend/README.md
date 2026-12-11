# dApp — interfaz web

Web estática (HTML + [ethers.js v6](https://docs.ethers.org) vendorizado) para jugar los 24 retos en
**Base Sepolia** (chainId 84532) desde el navegador. No necesita build.

## Abrirla

```bash
npx serve frontend -l 3000     # desde la raíz del repo
# abre http://localhost:3000
```

> No la abras con doble clic (`file://`): las extensiones de cartera no se inyectan en archivos locales.

También se publica sola en GitHub Pages con `.github/workflows/pages.yml`
(activa una vez *Settings → Pages → Source: GitHub Actions*).

## Cómo funciona

- **Cartera:** descubre las carteras instaladas con EIP-6963. Si hay varias (p. ej. MetaMask + Phantom)
  te deja elegir; así se evita el `window.ethereum` "secuestrado" que dejaba el botón colgado.
  Al conectar pide cambiar (o añadir) la red Base Sepolia.
- **Instancias por jugador:** "Crear mi instancia" despliega `Spawner` (`src/Spawner.sol`) con el
  bytecode del reto. El dueño original del reto es el Spawner, no tú, y cada jugador tiene su copia.
- **Lecturas** por el RPC público `https://sepolia.base.org`; **transacciones** firmadas con tu cartera.
- El progreso (instancias y retos resueltos) se guarda en `localStorage`, por cuenta.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html`, `styles.css` | estructura y estilos |
| `app.js` | conexión de cartera, instancias, interacción, comprobaciones |
| `levels.js` | contenido de cada reto: pistas, solución paso a paso, cómo protegerse, comprobación |
| `artifacts.js` | ABI + bytecode + código fuente. **Generado**: `forge build && node frontend/build-artifacts.mjs` |
| `ethers.umd.min.js` | ethers 6.13.4 |

## Probar en local sin gastar ETH

```bash
anvil --fork-url https://sepolia.base.org --chain-id 84532
# abre http://localhost:3000/?rpc=http://127.0.0.1:8545 y apunta tu cartera a ese RPC
```
