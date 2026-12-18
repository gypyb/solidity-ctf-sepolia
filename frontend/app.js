(() => {
"use strict";
const A = window.CTF_ARTIFACTS, LEVELS = window.CTF_LEVELS;
const CHAIN_ID = 84532n, CHAIN_HEX = "0x14a34";
const RPC = "https://sepolia.base.org", EXPLORER = "https://sepolia.basescan.org";
const CHAIN_PARAMS = { chainId: CHAIN_HEX, chainName: "Base Sepolia", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: [RPC], blockExplorerUrls: [EXPLORER] };

// Lecturas siempre por el RPC público: no dependen de la cartera ni de su red.
// ?rpc=http://127.0.0.1:8545 permite probar contra un fork local (anvil --fork-url ... --chain-id 84532).
const READ_RPC = new URLSearchParams(location.search).get("rpc") || RPC;
const read = new ethers.JsonRpcProvider(READ_RPC, 84532, { staticNetwork: true });

// ---------- utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const short = (a) => (a && a.length > 12 ? a.slice(0, 6) + "…" + a.slice(-4) : a || "—");
const fmt = (wei) => { try { return ethers.formatEther(wei); } catch { return "?"; } };
const addrLink = (a) => `<a href="${EXPLORER}/address/${a}" target="_blank" rel="noopener">${short(a)} ↗</a>`;
const txLink = (hash) => `<a href="${EXPLORER}/tx/${hash}" target="_blank" rel="noopener">${short(hash)} ↗</a>`;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

function log(html, cls = "") {
  const box = $("#log"); const d = h("div", cls);
  d.innerHTML = `<span class="t">${new Date().toLocaleTimeString()}</span>${html}`;
  box.appendChild(d); box.scrollTop = box.scrollHeight;
}
function toast(html, kind = "ok", ms = 7000) {
  const t = h("div", "toast " + (kind === "ok" ? "" : kind), html); $("#toasts").appendChild(t);
  setTimeout(() => t.remove(), ms); return t;
}
function errMsg(e) {
  if (!e) return "Error desconocido";
  if (e.code === 4001 || e.code === "ACTION_REJECTED" || e?.info?.error?.code === 4001) return "Has rechazado la operación en la cartera.";
  if (e.code === -32002) return "La cartera ya tiene una solicitud pendiente: abre la extensión y acéptala.";
  if (e.code === "INSUFFICIENT_FUNDS" || /insufficient funds/i.test(e.message || ""))
    return 'No tienes ETH de prueba suficiente. Consíguelo gratis en un <a href="https://docs.base.org/get-started/get-funds" target="_blank" rel="noopener">faucet de Base Sepolia</a>.';
  if (e.code === "CALL_EXCEPTION") return "La transacción revirtió" + (e.reason ? ": " + esc(e.reason) : " (el contrato la rechazó).");
  return esc(e.shortMessage || e.message || String(e));
}

// ---------- estado ----------
const S = { wallet: null, eip: null, bp: null, signer: null, me: null, chainOk: false, cur: 0, tab: "play", connecting: 0 };
const progKey = () => "ctf:v2:" + (S.me || "anon").toLowerCase();
const prog = () => store.get(progKey(), { inst: {}, solved: {}, atk: {} });
const saveProg = (p) => store.set(progKey(), p);

// ---------- descubrimiento de carteras (EIP-6963) ----------
// Con varias extensiones (p. ej. MetaMask + Phantom) window.ethereum puede quedar en manos de un
// envoltorio que no responde. EIP-6963 nos da el proveedor real de cada cartera.
const wallets = new Map();
window.addEventListener("eip6963:announceProvider", (e) => { wallets.set(e.detail.info.rdns || e.detail.info.uuid, e.detail); });
window.dispatchEvent(new Event("eip6963:requestProvider"));

async function onConnectClick() {
  if (S.me) { $("#acctMenu").classList.toggle("show"); return; }
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise((r) => setTimeout(r, 150));
  const list = [...wallets.values()];
  if (!list.length) {
    if (window.ethereum) return connectWith({ info: { name: "Cartera del navegador", rdns: "injected" }, provider: window.ethereum });
    if (location.protocol === "file:")
      return toast("Las carteras no funcionan con páginas abiertas como archivo. Sirve la carpeta: <code>npx serve frontend</code> y abre http://localhost:3000", "err", 12000);
    return toast('No se detecta ninguna cartera. Instala <a href="https://metamask.io/download/" target="_blank" rel="noopener">MetaMask</a> y recarga.', "err", 12000);
  }
  const saved = store.get("ctf:wallet", null);
  const pref = list.find((w) => w.info.rdns === saved);
  if (pref) return connectWith(pref);
  if (list.length === 1) return connectWith(list[0]);
  showWalletPicker(list);
}
function showWalletPicker(list) {
  const box = $("#walletList"); box.innerHTML = "";
  list.sort((a, b) => (b.info.rdns === "io.metamask") - (a.info.rdns === "io.metamask"));
  for (const w of list) {
    const b = h("button", "wallet-opt", `<img alt="" src="${esc(w.info.icon || "")}"><span>${esc(w.info.name)}</span>${w.info.rdns === "io.metamask" ? "<small>RECOMENDADA</small>" : ""}`);
    b.onclick = () => { $("#walletModal").classList.remove("show"); connectWith(w); };
    box.appendChild(b);
  }
  $("#walletModal").classList.add("show");
}

function setConnectBtn(state, txt) {
  const b = $("#connect");
  b.disabled = state === "busy";
  b.className = "btn " + (state === "connected" ? "" : "primary");
  b.innerHTML = (state === "busy" ? '<span class="spin"></span>' : "") + esc(txt);
}

async function connectWith(w) {
  const attempt = ++S.connecting;
  setConnectBtn("busy", "Abre " + w.info.name + "…");
  const slow = setTimeout(() => {
    if (attempt !== S.connecting) return;
    const t = toast(`¿No ves la ventana de ${esc(w.info.name)}? Haz clic en el icono de la extensión en la barra del navegador; puede que esté bloqueada o con una solicitud pendiente. <br><button class="btn sm" style="margin-top:8px">Cancelar</button>`, "info", 30000);
    t.querySelector("button").onclick = () => { S.connecting++; setConnectBtn("idle", "Conectar cartera"); t.remove(); };
  }, 10000);
  try {
    const accts = await w.provider.request({ method: "eth_requestAccounts" });
    if (attempt !== S.connecting) return;
    if (!accts || !accts.length) throw new Error("La cartera no ha devuelto ninguna cuenta.");
    setConnectBtn("busy", "Comprobando red…");
    S.eip = w.provider; S.wallet = w;
    await ensureChain(true);
    await setupAccount(accts[0]);
    store.set("ctf:wallet", w.info.rdns);
    bindWalletEvents(w.provider);
    toast("✓ Conectado con " + esc(w.info.name) + " como " + short(S.me));
    log(`✓ Conectado con ${esc(w.info.name)}: ${addrLink(S.me)}`, "ok");
  } catch (e) {
    if (attempt !== S.connecting) return;
    setConnectBtn("idle", "Conectar cartera");
    toast(errMsg(e), "err", 10000); log("✗ " + errMsg(e), "err");
  } finally { clearTimeout(slow); }
}

async function ensureChain(askUser) {
  const cid = BigInt(await S.eip.request({ method: "eth_chainId" }));
  if (cid === CHAIN_ID) { S.chainOk = true; return true; }
  if (!askUser) { S.chainOk = false; return false; }
  try {
    await S.eip.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX }] });
  } catch (e) {
    const code = e.code ?? e?.data?.originalError?.code;
    if (code === 4902 || /unrecognized|not added|unknown chain/i.test(e.message || "")) {
      await S.eip.request({ method: "wallet_addEthereumChain", params: [CHAIN_PARAMS] });
    } else if (code === 4001) {
      toast("Necesitas la red Base Sepolia para jugar. Puedes cambiarla desde el menú de tu cuenta.", "err");
    } else throw e;
  }
  S.chainOk = BigInt(await S.eip.request({ method: "eth_chainId" })) === CHAIN_ID;
  return S.chainOk;
}

async function setupAccount(addr) {
  S.bp = new ethers.BrowserProvider(S.eip, "any");
  S.signer = await S.bp.getSigner(addr);
  S.me = ethers.getAddress(addr);
  refreshHeader(); renderAll();
}

let boundTo = null;
function bindWalletEvents(p) {
  if (boundTo === p || !p.on) return; boundTo = p;
  p.on("accountsChanged", async (a) => {
    if (!a || !a.length) return disconnect();
    await setupAccount(a[0]); log("Cuenta cambiada a " + addrLink(S.me), "dim");
  });
  p.on("chainChanged", async (cid) => {
    S.chainOk = BigInt(cid) === CHAIN_ID;
    if (S.me) await setupAccount(S.me);
    if (!S.chainOk) toast("Tu cartera ha salido de Base Sepolia.", "err");
  });
}
function disconnect() {
  S.me = S.signer = S.bp = S.eip = S.wallet = null; S.chainOk = false; boundTo = null;
  setConnectBtn("idle", "Conectar cartera"); refreshHeader(); renderAll();
}

async function refreshHeader() {
  const dot = $("#netDot"), txt = $("#netTxt");
  if (!S.me) { dot.className = "dot"; txt.textContent = "Sin cartera"; $("#s1").classList.remove("done"); $("#s2").classList.remove("done"); return; }
  dot.className = "dot " + (S.chainOk ? "ok" : "bad");
  txt.textContent = S.chainOk ? "Base Sepolia" : "Red incorrecta";
  setConnectBtn("connected", short(S.me) + " ▾");
  $("#mExplorer").href = `${EXPLORER}/address/${S.me}`;
  $("#mSwitch").style.display = S.chainOk ? "none" : "block";
  $("#s1").classList.add("done");
  try {
    const bal = await read.getBalance(S.me);
    $("#s2").classList.toggle("done", bal > 0n);
    txt.textContent = (S.chainOk ? "Base Sepolia" : "Red incorrecta") + " · " + Number(fmt(bal)).toFixed(4) + " ETH";
  } catch {}
}

// Antes de cualquier transacción
async function requireReady() {
  if (!S.me) { await onConnectClick(); if (!S.me) throw new Error("Conecta tu cartera primero."); }
  if (!(await ensureChain(false)) && !(await ensureChain(true))) throw new Error("Cambia tu cartera a Base Sepolia.");
  S.signer = await S.bp.getSigner(S.me);
}
async function sendTx(promise, label) {
  const tx = await promise;
  log(`⏳ ${esc(label)} enviada: ${txLink(tx.hash)}`, "tx");
  const r = await tx.wait();
  if (!r || r.status !== 1) throw new Error(label + " revirtió");
  log(`✓ ${esc(label)} confirmada`, "ok");
  refreshHeader();
  return r;
}

// ---------- instancias ----------
const rand32 = () => ethers.hexlify(ethers.randomBytes(32));
async function createInstance(lv, btn) {
  try {
    await requireReady();
    busy(btn, "Confirma en la cartera…");
    const L = A.contracts[lv.key], ctx = { me: S.me, rand32, secret: () => ethers.encodeBytes32String("clave-" + ethers.hexlify(ethers.randomBytes(5)).slice(2)) };
    const args = lv.spawn?.args ? lv.spawn.args(ctx) : [];
    const init = (await new ethers.ContractFactory(L.abi, L.bytecode).getDeployTransaction(...args)).data;
    const cv = lv.spawn?.createValue ? ethers.parseEther(lv.spawn.createValue) : 0n;
    let setup = "0x", sv = 0n;
    if (lv.spawn?.setup) {
      const s = lv.spawn.setup(ctx), iface = new ethers.Interface([s.sig]);
      setup = iface.encodeFunctionData(iface.fragments[0].name, s.args);
      sv = s.value ? ethers.parseEther(s.value) : 0n;
    }
    const Sp = A.contracts.Spawner, f = new ethers.ContractFactory(Sp.abi, Sp.bytecode, S.signer);
    const c = await f.deploy(init, cv, setup, sv, { value: cv + sv });
    busy(btn, "Creando instancia…");
    const r = await sendTx(Promise.resolve(c.deploymentTransaction()), "Crear instancia de " + lv.key);
    const iface = new ethers.Interface(Sp.abi);
    let inst = null;
    for (const lg of r.logs) { try { const p = iface.parseLog(lg); if (p?.name === "Spawned") inst = p.args.instance; } catch {} }
    if (!inst) throw new Error("No encontré la dirección de la instancia en el recibo.");
    const p = prog(); p.inst[lv.key] = inst; delete p.solved[lv.key]; delete p.atk[lv.key]; saveProg(p);
    toast(`✓ Instancia de ${lv.key} lista: ${addrLink(inst)}`);
    log(`🎯 Tu instancia de ${lv.key}: ${addrLink(inst)}`, "ok");
    renderAll();
  } catch (e) { toast(errMsg(e), "err", 10000); log("✗ " + errMsg(e), "err"); unbusy(btn); }
}
function busy(btn, txt) { if (!btn) return; btn._t = btn._t || btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>' + esc(txt); }
function unbusy(btn) { if (!btn) return; btn.disabled = false; if (btn._t) btn.innerHTML = btn._t; }

function makeCtx(lv, inst) {
  const L = A.contracts[lv.key];
  const ctx = {
    me: S.me, inst, read, signer: S.signer, memo: (S.memo[lv.key] ||= {}), short, fmt,
    eth: (v) => ethers.parseEther(v),
    level: (abi) => new ethers.Contract(inst, abi || L.abi, S.signer || read),
    readSlot: async (n) => read.getStorage(inst, n),
    asText: (v) => { try { return "  (texto: “" + ethers.decodeBytes32String(v) + "”)"; } catch { return ""; } },
    tx: (p, label) => sendTx(p, label),
    deploy: async (name, args = [], value = 0n) => {
      const C = A.contracts[name], f = new ethers.ContractFactory(C.abi, C.bytecode, S.signer);
      const c = await f.deploy(...args, value > 0n ? { value } : {});
      await sendTx(Promise.resolve(c.deploymentTransaction()), "Desplegar " + name);
      const addr = await c.getAddress();
      const p = prog(); (p.atk[lv.key] ||= {})[name] = addr; saveProg(p);
      log(`🛠️ ${name} desplegado en ${addrLink(addr)}`, "ok");
      return c;
    },
    attacker: (name) => {
      const a = prog().atk[lv.key]?.[name];
      if (!a) throw new Error("Primero despliega " + name + " (paso anterior).");
      return new ethers.Contract(a, A.contracts[name].abi, S.signer);
    },
  };
  return ctx;
}
S.memo = {};

async function checkLevel(lv, out, btn) {
  const inst = prog().inst[lv.key];
  if (!inst) return;
  busy(btn, "Comprobando…");
  try {
    const ctx = makeCtx(lv, inst); ctx.level = (abi) => new ethers.Contract(inst, abi || A.contracts[lv.key].abi, read);
    const res = await lv.check(ctx);
    out.className = "result show " + (res.ok ? "ok" : "no");
    out.innerHTML = res.ok ? `🎉 <b>¡Resuelto!</b> ${esc(res.txt)}` : `Todavía no. ${esc(res.txt)}`;
    if (res.ok) {
      const p = prog(); if (!p.solved[lv.key]) { p.solved[lv.key] = Date.now(); saveProg(p); toast(`🎉 ¡Has resuelto ${lv.key}!`); log(`🎉 ${lv.key} resuelto · ${esc(res.txt)}`, "ok"); }
      renderLevels(); renderProgress(); renderHead(lv);
    }
  } catch (e) { out.className = "result show err"; out.innerHTML = "No pude comprobarlo: " + errMsg(e); }
  unbusy(btn);
}

// ---------- resaltado de Solidity ----------
const KW = /\b(pragma|solidity|contract|interface|library|function|constructor|modifier|event|emit|returns?|if|else|for|while|require|revert|assert|public|private|internal|external|view|pure|payable|memory|storage|calldata|immutable|constant|override|virtual|unchecked|assembly|new|is|import|using|true|false|this|selfdestruct|receive|fallback)\b/;
const TY = /\b(u?int\d*|address|bool|bytes\d*|string|mapping)\b/;
function highlight(code, marks = []) {
  const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*")|\b(0x[0-9a-fA-F]+|\d[\d_]*(?:\s*ether)?)\b|\b([A-Za-z_]\w*)\b(?=\s*\()|\b([A-Za-z_]\w*)\b/g;
  let out = "", last = 0, m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index)); last = re.lastIndex;
    const [t, com, str, num, call, word] = m;
    if (com) out += com.split("\n").map((l) => `<span class="t-c">${esc(l)}</span>`).join("\n");
    else if (str) out += `<span class="t-s">${esc(str)}</span>`;
    else if (num) out += `<span class="t-n">${esc(num)}</span>`;
    else { const w = call || word;
      out += KW.test(w) && w.match(KW)[0] === w ? `<span class="t-k">${w}</span>` : TY.test(w) && w.match(TY)[0] === w ? `<span class="t-t">${w}</span>` : call ? `<span class="t-f">${w}</span>` : esc(w); }
  }
  out += esc(code.slice(last));
  const raw = code.split("\n");
  return out.split("\n").map((l, i) => `<span class="ln${marks.some((mk) => raw[i].includes(mk)) ? " vuln" : ""}" data-n="${i + 1}">${l || " "}</span>`).join("");
}
const codeBlock = (code, marks) => `<pre class="code"><code>${highlight(code, marks)}</code></pre>`;

// ---------- render ----------
const DIFF = { easy: "Fácil", med: "Media", hard: "Difícil", exp: "Experto", extreme: "Extremo" };
const DIFF_ORDER = ["easy", "med", "hard", "exp", "extreme"];
const ICONS = {
  Fallback: "🪃", Fallout: "💥", Telephone: "📞", Token: "🪙", Vault: "🔐", Reentrance: "🔁",
  Delegation: "🎭", Force: "💣", King: "👑", Elevator: "🛗", Privacy: "🕵️", Shop: "🛒", GatekeeperTwo: "🚪",
  Registry: "📋", CoinFlip: "🎰", Stake: "📥", Airdrop: "✍️", MintPass: "🎟️", Dex: "🔄",
  YieldFarm: "🌾", MerkleAirdrop: "🪂", LendingPool: "🏦", ERC777Bank: "🪝", DAO: "🏛️",
  GoatToken: "🐐", CultToken: "🐸",
};
const icon = (lv) => ICONS[lv.key] || "📜";
const NAV_KEY = "ctf:navcollapsed";
function renderLevels() {
  const box = $("#levels"), p = prog();
  const curDiff = LEVELS[S.cur]?.diff;
  const collapsed = store.get(NAV_KEY, {});
  box.innerHTML = '<div class="lhead"><span>Retos</span><span id="lcount"></span></div>';
  DIFF_ORDER.forEach((d) => {
    const items = LEVELS.map((lv, i) => ({ lv, i })).filter((x) => x.lv.diff === d);
    if (!items.length) return;
    const nsolved = items.filter((x) => p.solved[x.lv.key]).length;
    const isCol = !!collapsed[d] && d !== curDiff; // el grupo del reto actual siempre abierto
    const head = h("button", "lgroup" + (isCol ? " col" : ""),
      `<span class="gchev">▾</span><span class="gd ${d}">${DIFF[d]}</span><span class="gc">${nsolved}/${items.length}</span>`);
    head.onclick = () => { const c = store.get(NAV_KEY, {}); c[d] = !c[d]; store.set(NAV_KEY, c); renderLevels(); };
    box.appendChild(head);
    if (isCol) return;
    items.forEach(({ lv, i }) => {
      const solved = !!p.solved[lv.key], started = !!p.inst[lv.key];
      const b = h("button", "lv" + (i === S.cur ? " on" : "") + (solved ? " solved" : started ? " started" : ""),
        `<span class="ico">${icon(lv)}</span><span class="lvtxt"><span class="nm">${lv.key}</span></span><span class="st">${solved ? "✓" : ""}</span>`);
      b.title = lv.cat;
      b.onclick = () => { S.cur = i; S.tab = "play"; history.replaceState(null, "", "#" + lv.key); renderLevels(); renderDetail(); if (innerWidth < 900) $("#detail").scrollIntoView({ behavior: "smooth" }); };
      box.appendChild(b);
    });
  });
  $("#lcount").textContent = Object.keys(p.solved).length + "/" + LEVELS.length;
}
function renderProgress() {
  const n = Object.keys(prog().solved).length;
  $("#progTxt").textContent = `${n} / ${LEVELS.length}`; $("#progBar").style.width = (100 * n / LEVELS.length) + "%";
  $("#s3").classList.toggle("done", n > 0);
}
function renderHead(lv) {
  const solved = !!prog().solved[lv.key];
  const hd = $("#dtitle"); if (!hd) return;
  hd.innerHTML = `<span class="dico">${icon(lv)}</span> ${lv.key} <span class="badge ${lv.diff}">${DIFF[lv.diff]}</span><span class="badge">${lv.cat}</span>${lv.attacker ? '<span class="badge" title="Necesita desplegar un contrato atacante">🛠️ contrato atacante</span>' : ""}${solved ? '<span class="badge solved">✓ resuelto</span>' : ""}`;
}
function renderDetail() {
  const lv = LEVELS[S.cur], d = $("#detail");
  d.innerHTML = `<div class="dtop"><h2 id="dtitle"></h2><div class="obj">🎯 <b>${lv.obj}</b></div><p class="intro">${lv.intro}</p>
    <div class="tabs" role="tablist">${[["play", "🎮 Jugar"], ["work", "🧪 Taller"], ["hints", "💡 Pistas"], ["sol", "🔓 Solución"], ["fix", "🛡️ Protégete"]]
      .map(([k, t]) => `<button class="tab${S.tab === k ? " on" : ""}" data-tab="${k}" role="tab">${t}</button>`).join("")}</div></div><div class="dbody" id="dbody"></div>`;
  renderHead(lv);
  d.querySelectorAll(".tab").forEach((t) => (t.onclick = () => { S.tab = t.dataset.tab; renderDetail(); }));
  const body = $("#dbody");
  (({ play: renderPlay, work: renderWork, hints: renderHints, sol: renderSolution, fix: renderFix })[S.tab] || renderPlay)(lv, body);
}

function instanceCard(lv, body) {
  const inst = prog().inst[lv.key];
  const card = h("div", "inst");
  if (!S.me) {
    card.innerHTML = `<div class="section-t">Tu instancia</div><p class="dim small" style="margin:0 0 10px">Conecta tu cartera para crear tu propia copia de este contrato y atacarla.</p>`;
    const b = h("button", "btn primary", "Conectar cartera"); b.onclick = onConnectClick; card.appendChild(b);
  } else if (!inst) {
    const cost = lv.spawn?.setup?.({ me: S.me })?.value || lv.spawn?.createValue;
    card.innerHTML = `<div class="section-t">Tu instancia</div><p class="dim small" style="margin:0 0 10px">Despliega una copia nueva de <b>${lv.key}</b> solo para ti. Su dueño será un contrato de la app, no tú: empiezas sin privilegios, como un atacante real.${cost ? ` Incluye ${cost} ETH de prueba como “botín”.` : ""}</p>`;
    const b = h("button", "btn primary", "🚀 Crear mi instancia"); b.onclick = () => createInstance(lv, b); card.appendChild(b);
  } else {
    card.innerHTML = `<div class="section-t">Tu instancia</div>
      <div class="row"><span class="addr">${inst}</span><a class="btn sm" href="${EXPLORER}/address/${inst}" target="_blank" rel="noopener">BaseScan ↗</a><button class="btn sm" data-copy>Copiar</button></div>
      <div class="row" style="margin-top:10px"><button class="btn primary sm" data-check>✔ ¿Lo he resuelto?</button><button class="btn ghost sm" data-new>Crear otra instancia</button></div>
      <div class="result"></div>`;
    const out = card.querySelector(".result");
    card.querySelector("[data-copy]").onclick = () => { navigator.clipboard?.writeText(inst); toast("Dirección copiada", "info", 2500); };
    card.querySelector("[data-check]").onclick = (e) => checkLevel(lv, out, e.currentTarget);
    card.querySelector("[data-new]").onclick = (e) => { if (confirm("¿Crear una instancia nueva? La actual quedará abandonada.")) createInstance(lv, e.currentTarget); };
  }
  body.appendChild(card);
  return inst;
}

function renderPlay(lv, body) {
  const inst = instanceCard(lv, body);
  if (lv.attacker) body.appendChild(h("div", "callout warn", `<span>🛠️</span><div>Este reto no se puede resolver solo con tu cartera: necesitas <b>desplegar un contrato atacante</b>. Escríbelo tú (Remix, Foundry…) o míralo en la pestaña <b>Solución</b>, desde donde puedes desplegarlo con un clic.</div>`));
  if (!inst) return;
  if (lv.abi.length || lv.tools?.length) body.appendChild(h("div", "section-t", "Interactúa con el contrato"));
  for (const sig of lv.abi) {
    let frag; try { frag = ethers.FunctionFragment.from(sig); } catch { continue; }
    const isView = frag.stateMutability === "view" || frag.stateMutability === "pure", pay = frag.stateMutability === "payable";
    const f = h("div", "fn", `<div class="sig"><span class="kw">${isView ? "view" : pay ? "payable" : "tx"}</span>${frag.name}(${frag.inputs.map((x) => x.type + (x.name ? " " + x.name : "")).join(", ")})</div>
      <div class="ctl">${frag.inputs.map((inp, k) => `<input data-i="${k}" placeholder="${inp.type}${inp.name ? " " + inp.name : ""}" spellcheck="false">`).join("")}${pay ? '<input data-val placeholder="ETH a enviar (ej. 0.00001)">' : ""}
      <button class="btn sm ${isView ? "" : "primary"}">${isView ? "Leer" : pay ? "Enviar" : "Ejecutar"}</button></div><div class="out"></div>`);
    const out = f.querySelector(".out"), btn = f.querySelector("button");
    btn.onclick = async () => {
      try {
        const args = [...f.querySelectorAll("[data-i]")].map((e, k) => {
          const t = frag.inputs[k].type, v = e.value.trim();
          if (/^u?int/.test(t)) return BigInt(v || "0");
          if (t === "bool") return v === "true" || v === "1";
          return v;
        });
        if (isView) {
          const r = await new ethers.Contract(inst, [frag], read)[frag.name](...args, S.me ? { from: S.me } : {});
          showOut(out, "→ " + (typeof r === "bigint" && r > 10n ** 12n ? `${r} (${fmt(r)} ETH)` : String(r)));
        } else {
          await requireReady(); busy(btn, "…");
          const opts = {}; const ve = f.querySelector("[data-val]"); if (pay && ve?.value) opts.value = ethers.parseEther(ve.value.trim());
          await sendTx(new ethers.Contract(inst, [frag], S.signer)[frag.name](...args, opts), frag.name + "()");
          showOut(out, "✓ confirmada");
        }
      } catch (e) { showOut(out, errMsg(e).replace(/<[^>]+>/g, ""), true); }
      unbusy(btn);
    };
    body.appendChild(f);
  }
  for (const t of lv.tools || []) {
    const f = h("div", "fn", `<div class="sig"><span class="kw">tool</span>${t.label}</div><div class="ctl">${t.type === "sendEth" ? `<input data-val placeholder="ETH (ej. ${t.ph})">` : ""}<button class="btn sm">${t.type === "readSlot" ? "Leer" : "Enviar"}</button></div><div class="out"></div>`);
    const out = f.querySelector(".out"), btn = f.querySelector("button");
    btn.onclick = async () => {
      try {
        if (t.type === "readSlot") {
          const v = await read.getStorage(inst, t.slot); let txt = ""; try { txt = "  (texto: “" + ethers.decodeBytes32String(v) + "”)"; } catch {}
          showOut(out, `slot ${t.slot} = ${v}${txt}`);
        } else {
          await requireReady(); busy(btn, "…");
          await sendTx(S.signer.sendTransaction({ to: inst, value: ethers.parseEther(f.querySelector("[data-val]").value.trim() || "0") }), "Envío de ETH");
          showOut(out, "✓ ETH enviado");
        }
      } catch (e) { showOut(out, errMsg(e).replace(/<[^>]+>/g, ""), true); }
      unbusy(btn);
    };
    body.appendChild(f);
  }
  body.appendChild(h("p", "muted small", "Las lecturas usan el RPC público de Base Sepolia; las transacciones se firman con tu cartera."));
}
function showOut(out, txt, err) { out.textContent = txt; out.className = "out show" + (err ? " err" : ""); }

const AsyncFn = Object.getPrototypeOf(async function () {}).constructor;
// Archivos de código de un reto: el contrato principal + sus imports locales + el atacante (si lo hay).
function levelFiles(lv) {
  const files = [{ name: `src/levels/${lv.key}.sol`, src: A.sources[lv.key] || "", mark: lv.mark || [] }];
  const seen = new Set([lv.key]);
  for (const m of (files[0].src.matchAll?.(/import\s+["']([^"']+)["']/g) || [])) {
    const rel = m[1].replace(/^\.\//, "");
    if (A.sources[rel] && !seen.has(rel)) { seen.add(rel); files.push({ name: `src/levels/${rel}`, src: A.sources[rel], mark: [] }); }
  }
  if (lv.attacker && A.sources[lv.attacker] && !seen.has(lv.attacker))
    files.push({ name: `src/exploits/${lv.attacker}.sol`, src: A.sources[lv.attacker], mark: [], atk: true });
  return files;
}
const fileIcon = (f) => f.atk ? "🗡️" : /\/lib\//.test(f.name) ? "📚" : "📄";
const CODE_FS_KEY = "ctf:codefs";

// Taller: código (navegable, con salto a la vulnerabilidad y tamaño ajustable) y consola, cada uno con su scroll.
function renderWork(lv, body) {
  const inst = prog().inst[lv.key];
  S.memo[lv.key] ||= {}; const mem = S.memo[lv.key];
  const files = levelFiles(lv);
  if (mem.file == null || mem.file >= files.length) mem.file = 0;
  const active = files[mem.file];

  const wrap = h("div", "work"); body.appendChild(wrap);

  // ---------- panel de código ----------
  const codePane = h("div", "pane code");
  const applyFs = () => codePane.style.setProperty("--codefs", store.get(CODE_FS_KEY, 12.5) + "px");
  applyFs();
  const chead = h("div", "pane-h");
  const ftabs = h("div", "ftabs");
  files.forEach((f, i) => {
    const t = h("button", "ftab" + (i === mem.file ? " on" : ""), `${fileIcon(f)} ${f.name.split("/").pop()}${(f.mark || []).length ? " ●" : ""}`);
    t.title = f.name; t.onclick = () => { mem.file = i; renderDetail(); };
    ftabs.appendChild(t);
  });
  chead.appendChild(ftabs);
  const tools = h("div", "pane-tools");
  const jump = h("button", "btn sm ghost", "↓ vulnerabilidad"); jump.title = "Saltar a la primera línea del fallo";
  const minus = h("button", "btn sm ghost", "A−"), plus = h("button", "btn sm ghost", "A+");
  if (!(lv.mark || []).length) jump.style.display = "none";
  tools.append(jump, minus, plus); chead.appendChild(tools);
  codePane.appendChild(chead);
  const cbody = h("div", "pane-body");
  cbody.innerHTML = codeBlock(active.src, active.mark || []);
  codePane.appendChild(cbody);
  wrap.appendChild(codePane);

  const setFs = (d) => { let fs = Math.max(10, Math.min(18, store.get(CODE_FS_KEY, 12.5) + d)); store.set(CODE_FS_KEY, fs); applyFs(); };
  minus.onclick = () => setFs(-0.5); plus.onclick = () => setFs(0.5);
  jump.onclick = () => {
    const vi = files.findIndex((f) => (f.mark || []).length);
    if (vi >= 0 && vi !== mem.file) { mem.file = vi; mem.scrollVuln = true; renderDetail(); return; }
    const el = cbody.querySelector(".ln.vuln");
    if (el) { el.scrollIntoView({ block: "center", behavior: "smooth" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1300); }
  };
  if (mem.scrollVuln) { mem.scrollVuln = false; const el = cbody.querySelector(".ln.vuln"); if (el) { el.scrollIntoView({ block: "center" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1300); } }

  // ---------- panel de consola ----------
  const termPane = h("div", "pane term");
  const thead = h("div", "pane-h");
  thead.appendChild(h("span", "pane-title", "🖥️ Consola"));
  thead.appendChild(h("span", "pane-hint", inst ? "escribe JS y pulsa Ctrl+Enter" : "crea tu instancia en 🎮 Jugar para ejecutar"));
  termPane.appendChild(thead);
  const tbody = h("div", "pane-body term-body");
  const ta = h("textarea", "consoleIn"); ta.spellcheck = false; ta.rows = 7;
  ta.value = mem.console ?? defaultConsole(lv);
  ta.oninput = () => { mem.console = ta.value; };
  const insert = (code) => {
    const s = ta.selectionStart ?? ta.value.length, e = ta.selectionEnd ?? ta.value.length;
    const pre = ta.value.slice(0, s), post = ta.value.slice(e);
    const snip = (pre && !pre.endsWith("\n") ? "\n" : "") + code + "\n";
    ta.value = pre + snip + post; const pos = (pre + snip).length;
    ta.focus(); ta.setSelectionRange(pos, pos); mem.console = ta.value;
  };
  const snips = consoleSnippets(lv);
  if (snips.length) {
    const chips = h("div", "snips"); chips.appendChild(h("span", "snips-t", "Insertar:"));
    if (lv.attacker) { const c = h("button", "snip", "🗡️ atacante → owner"); c.title = `await attacker("${lv.attacker}")`; c.onclick = () => insert(`const a = await attacker("${lv.attacker}");`); chips.appendChild(c); }
    for (const sn of snips) { const c = h("button", "snip", sn.label); c.title = sn.code; c.onclick = () => insert(sn.code); chips.appendChild(c); }
    tbody.appendChild(chips);
  }
  tbody.appendChild(ta);
  const bar = h("div", "row"); const run = h("button", "btn primary sm", "▶ Ejecutar (Ctrl+Enter)");
  const clr = h("button", "btn ghost sm", "Limpiar salida");
  bar.appendChild(run); bar.appendChild(clr); tbody.appendChild(bar);
  const out = h("div", "consoleOut"); tbody.appendChild(out);
  termPane.appendChild(tbody); wrap.appendChild(termPane);
  const exec = () => runConsole(lv, ta.value, out, run);
  run.onclick = exec;
  clr.onclick = () => { out.innerHTML = ""; };
  ta.onkeydown = (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); exec(); } };
}
function consoleSnippets(lv) {
  const out = [];
  for (const sig of lv.abi || []) {
    let f; try { f = ethers.FunctionFragment.from(sig); } catch { continue; }
    const args = f.inputs.map((inp) => inp.type === "address" ? "player" : /^u?int/.test(inp.type) ? "0n" : inp.type === "bool" ? "true" : '""').join(", ");
    const isView = f.stateMutability === "view" || f.stateMutability === "pure", pay = f.stateMutability === "payable";
    if (isView) out.push({ label: `📖 ${f.name}`, code: `log("${f.name}:", await contract.${f.name}(${args}));` });
    else if (pay) out.push({ label: `⚡ ${f.name} (payable)`, code: `await tx(contract.${f.name}(${args}${args ? ", " : ""}{ value: toWei("0.00001") }), "${f.name}");` });
    else out.push({ label: `⚡ ${f.name}`, code: `await tx(contract.${f.name}(${args}), "${f.name}");` });
  }
  if ((lv.tools || []).some((t) => t.type === "sendEth"))
    out.push({ label: "💸 ETH directo (receive)", code: `await tx(sendTransaction({ to: instance, value: toWei("0.00001") }), "receive");` });
  out.push({ label: "💰 saldo del contrato", code: `log("saldo:", fromWei(await getBalance()), "ETH");` });
  if (lv.attacker) out.push({ label: "🛠️ desplegar atacante", code: `await deploy("${lv.attacker}", [instance]);` });
  return out;
}
function defaultConsole(lv) {
  let first = "";
  for (const sig of lv.abi || []) { try { const f = ethers.FunctionFragment.from(sig); if (f.stateMutability === "view" || f.stateMutability === "pure") { if (!f.inputs.length) { first = f.name; break; } } } catch {} }
  return `// Explora y ataca tu instancia. Usa await. Ctrl+Enter para ejecutar.\n`
    + `log("instancia:", instance);\n`
    + (first ? `log("${first}:", await contract.${first}());\n` : ``)
    + `\n// Escribe aquí tu ataque…\n`;
}
async function runConsole(lv, codeStr, out, btn) {
  const push = (cls, s) => { const d = h("div", cls); d.textContent = s; out.appendChild(d); out.scrollTop = out.scrollHeight; };
  const fmtVal = (x) => typeof x === "object" && x !== null ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v.toString() : v) : String(x);
  busy(btn, "Ejecutando…");
  try {
    await requireReady();
    const inst = prog().inst[lv.key];
    const L = A.contracts[lv.key];
    const contract = inst ? new ethers.Contract(inst, L.abi, S.signer) : null;
    const toWei = (v) => ethers.parseEther(String(v)), fromWei = (v) => ethers.formatEther(v);
    const log = (...a) => push("", a.map(fmtVal).join(" "));
    const getBalance = (a) => read.getBalance(a || inst);
    const tx = (p, label = "tx") => sendTx(p, label);
    const sendTransaction = (t) => sendTx(S.signer.sendTransaction(t), "sendTransaction");
    const at = (addr, abi) => new ethers.Contract(addr, abi, S.signer);
    const deploy = async (name, args = [], value = 0n) => {
      const C = A.contracts[name]; if (!C) throw new Error("No existe el contrato " + name);
      const f = new ethers.ContractFactory(C.abi, C.bytecode, S.signer);
      const c = await f.deploy(...args, value > 0n ? { value } : {});
      await sendTx(Promise.resolve(c.deploymentTransaction()), "Desplegar " + name);
      const ad = await c.getAddress(); const p = prog(); (p.atk[lv.key] ||= {})[name] = ad; saveProg(p);
      log("🛠️", name, "→", ad); return c;
    };
    const attacker = (name) => { const a = prog().atk[lv.key]?.[name]; if (!a) throw new Error("Primero despliega " + name + " con deploy()"); return new ethers.Contract(a, A.contracts[name].abi, S.signer); };
    const fn = new AsyncFn("contract", "instance", "player", "read", "ethers", "toWei", "fromWei", "getBalance", "tx", "sendTransaction", "deploy", "attacker", "at", "log",
      codeStr);
    const r = await fn(contract, inst, S.me, read, ethers, toWei, fromWei, getBalance, tx, sendTransaction, deploy, attacker, at, log);
    if (r !== undefined) push("", "⇐ " + fmtVal(r));
    push("ok", "✓ listo");
  } catch (e) { push("err", "✗ " + (e.reason || e.shortMessage || e.message || String(e))); }
  unbusy(btn);
}

function renderHints(lv, body) {
  S.memo[lv.key] ||= {}; const m = S.memo[lv.key]; m.hints ||= 0;
  const draw = () => {
    body.innerHTML = "";
    lv.hints.slice(0, m.hints).forEach((t, i) => body.appendChild(h("div", "hint", `<div class="hn">Pista ${i + 1}</div>${t}`)));
    if (m.hints < lv.hints.length) {
      const b = h("button", "btn", m.hints ? "Ver otra pista" : "Ver la primera pista");
      b.onclick = () => { m.hints++; draw(); }; body.appendChild(b);
      body.appendChild(h("span", "muted small", `&nbsp; ${lv.hints.length - m.hints} restantes`));
    } else body.appendChild(h("p", "dim small", "No quedan más pistas. Si sigues atascado, mira la pestaña Solución."));
  };
  draw();
}
function renderSolution(lv, body) {
  S.memo[lv.key] ||= {}; const m = S.memo[lv.key];
  if (!m.showSol) {
    const sp = h("div", "spoiler", `<p>🙈 La solución está oculta. Inténtalo primero: se aprende mucho más rompiéndolo tú.</p>`);
    const b = h("button", "btn", "Mostrar la solución"); b.onclick = () => { m.showSol = true; renderDetail(); }; sp.appendChild(b);
    body.appendChild(sp); return;
  }
  body.appendChild(h("div", "callout", `<span>🧠</span><div>${lv.solution.text}</div>`));
  if (lv.attacker) {
    body.appendChild(h("div", "section-t", "Contrato atacante"));
    body.insertAdjacentHTML("beforeend", codeBlock(A.sources[lv.attacker], []) + `<p class="muted small" style="margin-top:-6px">Archivo: <code>src/exploits/${lv.attacker}.sol</code></p>`);
  }
  body.appendChild(h("div", "section-t", "Ejecuta el ataque paso a paso"));
  const inst = prog().inst[lv.key];
  if (!inst) { body.appendChild(h("p", "dim small", "Crea primero tu instancia en la pestaña <b>Jugar</b> para poder lanzar el ataque.")); return; }
  m.steps ||= {};
  lv.solution.steps.forEach((st, i) => {
    const row = h("div", "sstep" + (m.steps[i] ? " done" : ""), `<span class="n">${m.steps[i] ? "✓" : i + 1}</span><span class="lbl">${st.label}</span><button class="btn sm primary">Ejecutar</button><div class="res"></div>`);
    const btn = row.querySelector("button"), res = row.querySelector(".res");
    btn.onclick = async () => {
      try {
        await requireReady(); busy(btn, "…");
        const r = await st.run(makeCtx(lv, inst));
        m.steps[i] = true; row.classList.add("done"); row.querySelector(".n").textContent = "✓";
        res.className = "res show"; res.textContent = "✓ " + r;
      } catch (e) { res.className = "res show err"; res.textContent = errMsg(e).replace(/<[^>]+>/g, ""); }
      unbusy(btn);
    };
    body.appendChild(row);
  });
  const chk = h("button", "btn", "✔ Comprobar si está resuelto"), out = h("div", "result");
  chk.style.marginTop = "6px"; chk.onclick = () => checkLevel(lv, out, chk);
  body.appendChild(chk); body.appendChild(out);
}
function renderFix(lv, body) {
  body.innerHTML = `<div class="callout ok"><span>🛡️</span><div>${lv.fix.text}</div></div>` +
    `<div class="section-t">Versión segura (fragmento)</div>` + codeBlock(lv.fix.code, []) +
    `<div class="realcase"><span>📰</span><div><b>En el mundo real:</b> ${lv.fix.real}</div></div>`;
}
function renderAll() { renderLevels(); renderProgress(); renderDetail(); }

// ---------- arranque ----------
$("#connect").onclick = onConnectClick;
$("#wmClose").onclick = () => $("#walletModal").classList.remove("show");
$("#walletModal").onclick = (e) => { if (e.target.id === "walletModal") e.currentTarget.classList.remove("show"); };
document.addEventListener("click", (e) => { if (!e.target.closest(".acct-wrap")) $("#acctMenu").classList.remove("show"); });
$("#mCopy").onclick = () => { navigator.clipboard?.writeText(S.me); toast("Dirección copiada", "info", 2500); $("#acctMenu").classList.remove("show"); };
$("#mSwitch").onclick = async () => { $("#acctMenu").classList.remove("show"); try { await ensureChain(true); refreshHeader(); renderAll(); } catch (e) { toast(errMsg(e), "err"); } };
$("#mWallet").onclick = () => { $("#acctMenu").classList.remove("show"); store.set("ctf:wallet", null); disconnect(); showWalletPicker([...wallets.values()]); };
$("#mDisconnect").onclick = () => { $("#acctMenu").classList.remove("show"); disconnect(); toast("Desconectado. Para revocar el permiso del todo, hazlo desde tu cartera.", "info"); };
$("#clearLog").onclick = () => { $("#log").innerHTML = ""; };

const fromHash = LEVELS.findIndex((l) => "#" + l.key === location.hash);
if (fromHash >= 0) S.cur = fromHash;
log("Bienvenido. Conecta tu cartera, crea una instancia y empieza a romper cosas (en testnet 😉).", "dim");
renderAll();

// Reconexión silenciosa si ya habías dado permiso antes (no abre ventanas).
setTimeout(async () => {
  const saved = store.get("ctf:wallet", null), w = saved && wallets.get(saved);
  if (!w) return;
  try {
    const accts = await Promise.race([w.provider.request({ method: "eth_accounts" }), new Promise((_, j) => setTimeout(() => j(new Error("timeout")), 3000))]);
    if (accts && accts.length) { S.eip = w.provider; S.wallet = w; await ensureChain(false); await setupAccount(accts[0]); bindWalletEvents(w.provider); }
  } catch {}
}, 300);
})();
