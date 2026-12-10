# dApp — interfaz web

Interfaz mínima (HTML + [ethers.js](https://docs.ethers.org)) para interactuar con los
contratos ya desplegados en Sepolia desde el navegador con MetaMask.

## Uso

Al ser un único archivo, no necesita build. Dos formas de abrirlo:

```bash
# opción 1: servidor local
cd frontend
python3 -m http.server 8080
# abre http://localhost:8080
```

O simplemente abre `index.html` en un navegador con MetaMask.

## Flujo

1. Pulsa **Conectar MetaMask** (asegúrate de estar en la red **Sepolia**).
2. Elige el nivel y pega la **dirección del contrato** desplegado.
3. Usa los botones de cada función: `Leer` para llamadas de solo lectura, `Enviar` para
   transacciones (las de pago muestran un campo para el `value` en ETH).
4. **Vault**: usa el botón "Leer slot 1" para sacar la contraseña y pásala a `unlock`.
5. **Fallback**: "Enviar ETH directo" dispara la `receive()`.

> **Telephone** y **Reentrance** necesitan un contrato atacante: para esos, usa los scripts
> de Foundry (`script/Exploit.s.sol`), ya que desplegar y encadenar un contrato desde el
> navegador requiere su bytecode compilado.
