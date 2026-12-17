const test = require('node:test');
const assert = require('node:assert/strict');
const { manejarSolicitud } = require('../apps-script/Api.js');

function hojaFalsa({ sorteoHecho = true } = {}) {
  const filas = [
    { nombre: 'Ana', token: 'tokAna1234567890', leToca: 'Luis', primeraVista: null },
    { nombre: 'Luis', token: 'tokLuis123456789', leToca: 'Pedro', primeraVista: null },
    { nombre: 'Pedro', token: 'tokPedro12345678', leToca: 'Ana', primeraVista: null },
  ];
  const llamadas = [];
  return {
    llamadas,
    participantes: () => filas.map((f) => ({ ...f })),
    config: () => ({ evento: 'Navidad 2026', fecha: '24 de diciembre', presupuesto: 'RD$2,000', sorteoHecho }),
    marcarVisto(token, ahora) {
      llamadas.push([token, ahora]);
      const f = filas.find((x) => x.token === token);
      if (!f.primeraVista) f.primeraVista = ahora;
    },
  };
}

test('get con token válido devuelve leToca y participantes sin el propio nombre', () => {
  const r = manejarSolicitud({ action: 'get', t: 'tokAna1234567890' }, hojaFalsa());
  assert.deepEqual(r, {
    ok: true,
    nombre: 'Ana',
    leToca: 'Luis',
    primeraVez: true,
    participantes: ['Luis', 'Pedro'],
    evento: { nombre: 'Navidad 2026', fecha: '24 de diciembre', presupuesto: 'RD$2,000' },
  });
});

test('get no marca visto', () => {
  const hoja = hojaFalsa();
  manejarSolicitud({ action: 'get', t: 'tokAna1234567890' }, hoja);
  assert.equal(hoja.llamadas.length, 0);
});

test('token desconocido o vacío → TOKEN_INVALIDO', () => {
  assert.deepEqual(manejarSolicitud({ action: 'get', t: 'nope' }, hojaFalsa()), { ok: false, codigo: 'TOKEN_INVALIDO' });
  assert.deepEqual(manejarSolicitud({ action: 'get' }, hojaFalsa()), { ok: false, codigo: 'TOKEN_INVALIDO' });
  assert.deepEqual(manejarSolicitud({ action: 'visto', t: 'nope' }, hojaFalsa()), { ok: false, codigo: 'TOKEN_INVALIDO' });
});

test('sorteo no hecho → SORTEO_PENDIENTE', () => {
  const r = manejarSolicitud({ action: 'get', t: 'tokAna1234567890' }, hojaFalsa({ sorteoHecho: false }));
  assert.deepEqual(r, { ok: false, codigo: 'SORTEO_PENDIENTE' });
});

test('visto marca una vez y luego get da primeraVez false', () => {
  const hoja = hojaFalsa();
  const ahora = new Date('2026-12-20T10:00:00Z');
  assert.deepEqual(manejarSolicitud({ action: 'visto', t: 'tokAna1234567890' }, hoja, ahora), { ok: true });
  assert.deepEqual(hoja.llamadas, [['tokAna1234567890', ahora]]);
  assert.equal(manejarSolicitud({ action: 'get', t: 'tokAna1234567890' }, hoja).primeraVez, false);
});

test('acción desconocida → ACCION_INVALIDA', () => {
  assert.deepEqual(manejarSolicitud({ action: 'borrar', t: 'tokAna1234567890' }, hojaFalsa()), {
    ok: false,
    codigo: 'ACCION_INVALIDA',
  });
});
