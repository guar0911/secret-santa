const test = require('node:test');
const assert = require('node:assert/strict');

// Simula la Web App: la primera llamada falla (red o timeout), la segunda responde.
function fetchQueFallaUnaVez(respuesta) {
  let llamadas = 0;
  const f = async () => {
    llamadas++;
    if (llamadas === 1) throw new TypeError('Failed to fetch');
    return { ok: true, json: async () => respuesta };
  };
  f.llamadas = () => llamadas;
  return f;
}

test('obtener reintenta una vez si la primera llamada falla', async () => {
  const { obtener, configurar } = await import('../web/js/api.mjs');
  const f = fetchQueFallaUnaVez({ ok: true, nombre: 'Ana' });
  configurar({ fetch: f, apiUrl: 'https://ejemplo.test/exec', esperaReintentoMs: 0 });
  const r = await obtener('abc123');
  assert.equal(r.nombre, 'Ana');
  assert.equal(f.llamadas(), 2);
});

test('obtener lanza ErrorDeRed si fallan los dos intentos', async () => {
  const { obtener, configurar, ErrorDeRed } = await import('../web/js/api.mjs');
  configurar({ fetch: async () => { throw new TypeError('Failed to fetch'); }, apiUrl: 'https://ejemplo.test/exec', esperaReintentoMs: 0 });
  await assert.rejects(obtener('abc123'), ErrorDeRed);
});

test('el límite de espera por intento es de al menos 40 s', async () => {
  const { TIMEOUT_MS } = await import('../web/js/api.mjs');
  assert.ok(TIMEOUT_MS >= 40000);
});
