const test = require('node:test');
const assert = require('node:assert/strict');

const DOS_PI = 2 * Math.PI;
const PUNTERO = -Math.PI / 2;

// Distancia angular (en radianes) entre a y b, en [0, π].
function distancia(a, b) {
  const d = (((a - b) % DOS_PI) + DOS_PI) % DOS_PI;
  return Math.min(d, DOS_PI - d);
}

test('anguloObjetivo deja el centro del segmento bajo el puntero', async () => {
  const { anguloObjetivo } = await import('../web/js/ruleta.mjs');
  for (const total of [1, 2, 3, 8, 25]) {
    for (let indice = 0; indice < total; indice++) {
      for (const actual of [0, 1.3, -4, 37.2]) {
        const s = DOS_PI / total;
        const final = anguloObjetivo(indice, total, actual, 6, 0);
        const centro = final + (indice + 0.5) * s;
        assert.ok(distancia(centro, PUNTERO) < 1e-9, `total=${total} indice=${indice} actual=${actual}`);
        assert.ok(final > actual + 6 * DOS_PI - DOS_PI, 'da al menos las vueltas pedidas');
        assert.ok(final <= actual + 6 * DOS_PI + DOS_PI, 'no da vueltas de más');
      }
    }
  }
});

test('anguloObjetivo con jitter sigue dentro del segmento', async () => {
  const { anguloObjetivo } = await import('../web/js/ruleta.mjs');
  const total = 8;
  const s = DOS_PI / total;
  for (const jitter of [-0.4, 0.4]) {
    const final = anguloObjetivo(3, total, 0.5, 6, jitter);
    const inicioSegmento = final + 3 * s;
    // El puntero cae entre el inicio y el fin del segmento 3.
    const dentro = ((((PUNTERO - inicioSegmento) % DOS_PI) + DOS_PI) % DOS_PI) / s;
    assert.ok(dentro > 0 && dentro < 1, `jitter=${jitter} posición=${dentro}`);
  }
});

test('limpiarToken deja solo el token alfanumérico inicial', async () => {
  const { limpiarToken } = await import('../web/js/api.mjs');
  assert.equal(limpiarToken('abc123.%20'), 'abc123');
  assert.equal(limpiarToken('  9d5f327f550d4a0db530efa98c3e28b8. '), '9d5f327f550d4a0db530efa98c3e28b8');
  assert.equal(limpiarToken('abc123 gracias'), 'abc123');
  assert.equal(limpiarToken(null), '');
  assert.equal(limpiarToken(''), '');
});

test('radioInicioTexto deja espacio para la letra en segmentos angostos', async () => {
  const { radioInicioTexto } = await import('../web/js/ruleta.mjs');
  // Pocos segmentos: el texto empieza justo después del centro.
  assert.equal(radioInicioTexto(157, 8, 22), 157 * 0.2);
  // Muchos segmentos: el arco donde empieza el texto mide al menos la altura de la letra.
  for (const total of [20, 30, 40]) {
    const r0 = radioInicioTexto(157, total, 11);
    assert.ok(r0 * ((2 * Math.PI) / total) >= 11, `total=${total} r0=${r0}`);
  }
});
