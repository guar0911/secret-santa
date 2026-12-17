const test = require('node:test');
const assert = require('node:assert/strict');
const { hojaConParticipantes } = require('./helpers/gas.js');

const COL = { token: 4, leToca: 5, primeraVista: 6, vistas: 7, link: 8, whatsapp: 9 };

function filaConfig(hojas, clave) {
  return hojas.Config.data.findIndex((f) => f[0] === clave) + 1;
}

test('generar sorteo escribe token, le_toca, link y whatsapp', () => {
  const { ctx, hojas, get } = hojaConParticipantes([['Ana', '8095551234', '', ''], ['Luis', '', 'ana', ''], ['Pedro', '', '', '']]);
  ctx.generarSorteo();
  const filas = hojas.Participantes.data.slice(1, 4);
  for (const f of filas) assert.match(f[COL.token], /^[0-9a-f]{32}$/);
  assert.equal(filas[1][COL.leToca], 'Ana');
  assert.match(filas[0][COL.link], /^https:\/\/guar0911\.github\.io\/secret-santa\/\?t=[0-9a-f]{32}$/);
  const wa = hojas.Participantes.richText['2,10'];
  assert.equal(filas[0][COL.whatsapp], '📲 Enviar a Ana', 'texto plano, sin fórmula');
  assert.match(wa.url, /^https:\/\/wa\.me\/18095551234\?text=/);
  assert.equal(filas[1][COL.whatsapp], '(sin teléfono)');
  assert.equal(get({ t: filas[0][COL.token] }).ok, true);
});

test('config usa el valor mostrado de fecha y presupuesto', () => {
  const { ctx, hojas, get } = hojaConParticipantes([['Ana'], ['Luis']]);
  const c = hojas.Config;
  const rFecha = filaConfig(hojas, 'fecha');
  const rPres = filaConfig(hojas, 'presupuesto');
  c.getRange(rFecha, 2).setValue(new Date('2026-12-24T04:00:00Z'));
  c.display[`${rFecha},2`] = '24/12/2026';
  c.getRange(rPres, 2).setValue(2000);
  c.display[`${rPres},2`] = 'RD$2,000';
  ctx.generarSorteo();
  const r = get({ t: hojas.Participantes.data[1][COL.token] });
  assert.equal(r.evento.fecha, '24/12/2026');
  assert.equal(r.evento.presupuesto, 'RD$2,000');
});

test('sorteo_hecho se lee del valor aunque la hoja muestre VERDADERO', () => {
  const { ctx, hojas, get } = hojaConParticipantes([['Ana'], ['Luis']]);
  ctx.generarSorteo();
  hojas.Config.display[`${filaConfig(hojas, 'sorteo_hecho')},2`] = 'VERDADERO';
  assert.equal(get({ t: hojas.Participantes.data[1][COL.token] }).ok, true);
});

test('tokens repetidos (fila copiada) se regeneran al sortear', () => {
  const { ctx, hojas } = hojaConParticipantes([['Ana'], ['Luis'], ['Pedro']]);
  ctx.generarSorteo();
  const P = hojas.Participantes;
  const tokenAna = P.data[1][COL.token];
  // El organizador agrega a alguien copiando la fila de Ana y rehace el sorteo.
  P.getRange(5, 1, 1, 5).setValues([['María', '', '', '', tokenAna]]);
  ctx.rehacerSorteo();
  const tokens = P.data.slice(1, 5).map((f) => f[COL.token]);
  assert.equal(new Set(tokens).size, 4);
  assert.equal(tokens[0], tokenAna, 'el primero conserva su token (su link ya fue enviado)');
});

test('visto dos veces conserva primera_vista y cuenta ambas', () => {
  const { ctx, hojas, get } = hojaConParticipantes([['Ana'], ['Luis']]);
  ctx.generarSorteo();
  const t = hojas.Participantes.data[1][COL.token];
  get({ action: 'visto', t });
  const primera = hojas.Participantes.data[1][COL.primeraVista];
  get({ action: 'visto', t });
  assert.equal(hojas.Participantes.data[1][COL.primeraVista], primera);
  assert.equal(hojas.Participantes.data[1][COL.vistas], 2);
  assert.equal(get({ t }).primeraVez, false);
});

test('generar sorteo abre el mapa con los ciclos', () => {
  const { ctx, dialogos } = hojaConParticipantes([['Ana'], ['Luis'], ['Pedro']]);
  ctx.generarSorteo();
  assert.equal(dialogos.length, 1);
  assert.match(dialogos[0].titulo, /Sorteo listo/);
  const datos = JSON.parse(dialogos[0].datos);
  assert.equal(datos.ciclos.flat().length, 3);
});

test('ver mapa sin sorteo avisa en vez de abrir el diálogo', () => {
  const { ctx, dialogos, alertas } = hojaConParticipantes([['Ana'], ['Luis']]);
  ctx.verMapa();
  assert.equal(dialogos.length, 0);
  assert.match(alertas.at(-1), /todavía no hay sorteo/i);
});
