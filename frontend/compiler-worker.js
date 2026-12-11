// Compilador de Solidity dentro del navegador (solc-js oficial), en un Web Worker para no
// congelar la página. Se descarga solo la primera vez que alguien compila (~8 MB, luego en caché).
let compile = null;

function load(url) {
  importScripts(url); // define el global Module (emscripten)
  return new Promise((resolve) => {
    const done = () => resolve(Module.cwrap("solidity_compile", "string", ["string", "number", "number"]));
    if (Module._solidity_compile || Module.calledRun) done();
    else Module.onRuntimeInitialized = done;
  });
}

self.onmessage = async (e) => {
  const { id, url, input } = e.data;
  try {
    if (!compile) compile = await load(url);
    if (!input) return postMessage({ id, ready: true });
    postMessage({ id, out: compile(JSON.stringify(input), 0, 0) });
  } catch (err) {
    postMessage({ id, error: String((err && err.message) || err) });
  }
};
