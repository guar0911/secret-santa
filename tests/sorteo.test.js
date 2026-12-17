const test = require('node:test');
const assert = require('node:assert/strict');
const { sortear, normalizarNombre } = require('../shared/sorteo.js');

function semilla(s) {
  let x = s >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
}

const personas = (...nombres) => nombres.map((nombre) => ({ nombre }));

test('asigna una permutación sin puntos fijos', () => {
  const lista = personas('Ana', 'Luis', 'Pedro', 'María', 'José', 'Carmen');
  for (let s = 1; s <= 50; s++) {
    const r = sortear(lista, semilla(s));
    assert.equal(r.ok, true);
    const dadores = Object.keys(r.asignaciones);
    const receptores = Object.values(r.asignaciones);
    assert.equal(dadores.length, 6);
    assert.equal(new Set(receptores).size, 6);
    for (const p of lista) assert.ok(receptores.includes(p.nombre));
    for (const [d, rec] of Object.entries(r.asignaciones)) assert.notEqual(d, rec);
  }
});

test('respeta preasignaciones', () => {
  const lista = [{ nombre: 'Ana', preasignadoA: 'Luis' }, ...personas('Luis', 'Pedro', 'María')];
  for (let s = 1; s <= 50; s++) {
    assert.equal(sortear(lista, semilla(s)).asignaciones.Ana, 'Luis');
  }
});

test('respeta exclusiones', () => {
  const lista = [{ nombre: 'Ana', noPuedeTocarle: ['Pedro'] }, ...personas('Luis', 'Pedro', 'María')];
  for (let s = 1; s <= 50; s++) {
    assert.notEqual(sortear(lista, semilla(s)).asignaciones.Ana, 'Pedro');
  }
});

test('compara nombres normalizados', () => {
  assert.equal(normalizarNombre('  Luís   Pérez '), 'luis perez');
  const lista = [{ nombre: 'Ana', preasignadoA: ' luís ' }, ...personas('Luis', 'Pedro')];
  assert.equal(sortear(lista, semilla(3)).asignaciones.Ana, 'Luis');
});

test('error si preasignación no existe', () => {
  const r = sortear([{ nombre: 'Ana', preasignadoA: 'Juana' }, ...personas('Luis', 'Pedro')]);
  assert.equal(r.ok, false);
  assert.match(r.error, /Juana/);
});

test('error si una exclusión no existe', () => {
  const r = sortear([{ nombre: 'Ana', noPuedeTocarle: ['Juana'] }, ...personas('Luis', 'Pedro')]);
  assert.equal(r.ok, false);
  assert.match(r.error, /Juana/);
});

test('error si dos preasignados al mismo receptor', () => {
  const r = sortear([
    { nombre: 'Ana', preasignadoA: 'Luis' },
    { nombre: 'Pedro', preasignadoA: 'Luis' },
    ...personas('Luis'),
  ]);
  assert.equal(r.ok, false);
  assert.match(r.error, /Luis/);
});

test('error si se preasigna a sí mismo', () => {
  const r = sortear([{ nombre: 'Ana', preasignadoA: 'ana' }, ...personas('Luis', 'Pedro')]);
  assert.equal(r.ok, false);
  assert.match(r.error, /Ana/);
});

test('error si el preasignado está en su propia exclusión', () => {
  const r = sortear([
    { nombre: 'Ana', preasignadoA: 'Luis', noPuedeTocarle: ['Luis'] },
    ...personas('Luis', 'Pedro'),
  ]);
  assert.equal(r.ok, false);
  assert.match(r.error, /Ana/);
});

test('error con nombres duplicados', () => {
  const r = sortear(personas('Ana', 'Luis', ' ána '));
  assert.equal(r.ok, false);
  assert.match(r.error, /repetid/i);
});

test('error con menos de 2 participantes', () => {
  assert.equal(sortear(personas('Ana')).ok, false);
  assert.equal(sortear([]).ok, false);
});

test('2 participantes se intercambian', () => {
  const r = sortear(personas('Ana', 'Luis'));
  assert.deepEqual(r.asignaciones, { Ana: 'Luis', Luis: 'Ana' });
});

test('error si no hay solución', () => {
  const r = sortear([{ nombre: 'A', noPuedeTocarle: ['B', 'C'] }, ...personas('B', 'C')]);
  assert.equal(r.ok, false);
  assert.match(r.error, /\bA\b/);
});

test('datosMapa arma un ciclo con la cadena completa', () => {
  const { datosMapa } = require('../shared/sorteo.js');
  const m = datosMapa([
    { nombre: 'Ana', leToca: 'Luis' },
    { nombre: 'Luis', leToca: 'Pedro' },
    { nombre: 'Pedro', leToca: 'Ana' },
  ]);
  assert.deepEqual(m.ciclos, [['Ana', 'Luis', 'Pedro']]);
  assert.deepEqual(m.preasignados, []);
  assert.deepEqual(m.sinAsignar, []);
});

test('datosMapa separa varios ciclos y marca preasignaciones', () => {
  const { datosMapa } = require('../shared/sorteo.js');
  const m = datosMapa([
    { nombre: 'A', leToca: 'B', preasignadoA: ' b ' },
    { nombre: 'B', leToca: 'A' },
    { nombre: 'C', leToca: 'D' },
    { nombre: 'D', leToca: 'E' },
    { nombre: 'E', leToca: 'C' },
  ]);
  assert.deepEqual(m.ciclos, [['A', 'B'], ['C', 'D', 'E']]);
  assert.deepEqual(m.preasignados, [['A', 'B']]);
});

test('datosMapa reporta filas sin le_toca y no inventa ciclos', () => {
  const { datosMapa } = require('../shared/sorteo.js');
  const m = datosMapa([
    { nombre: 'Ana', leToca: 'Luis' },
    { nombre: 'Luis', leToca: '' },
    { nombre: 'Pedro', leToca: 'Ana' },
  ]);
  assert.deepEqual(m.ciclos, []);
  assert.deepEqual(m.sinAsignar, ['Luis']);
});
