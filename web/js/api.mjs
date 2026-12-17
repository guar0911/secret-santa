import { API_URL } from './config.mjs';

const DEMO = {
  ok: true,
  nombre: 'Tía Carmen',
  leToca: 'Primo Luis',
  participantes: ['Abuela Rosa', 'Primo Luis', 'Tío Ramón', 'Mariela', 'José Miguel', 'Ana Patricia', 'Pedrito', 'Tía Altagracia'],
  evento: { nombre: 'Navidad en familia', fecha: '24 de diciembre', presupuesto: 'RD$2,000' },
};

/** Token tal como llega del link: se queda con el tramo alfanumérico inicial (WhatsApp a veces pega puntuación). */
export function limpiarToken(raw) {
  const m = String(raw == null ? '' : raw).trim().match(/^[A-Za-z0-9]+/);
  return m ? m[0] : '';
}

export class ErrorDeRed extends Error {}

async function llamar(params) {
  const url = `${API_URL}?${new URLSearchParams(params)}`;
  const control = new AbortController();
  const espera = setTimeout(() => control.abort(), 15000);
  try {
    const r = await fetch(url, { signal: control.signal, redirect: 'follow' });
    if (!r.ok) throw new ErrorDeRed(`HTTP ${r.status}`);
    return await r.json();
  } catch (e) {
    throw e instanceof ErrorDeRed ? e : new ErrorDeRed(e.message);
  } finally {
    clearTimeout(espera);
  }
}

/**
 * Datos de la persona dueña del token.
 * `demo` → siempre primera vez; `demovisto` → ya lo vio.
 * @returns {Promise<{ok: true, nombre, leToca, primeraVez, participantes, evento} | {ok: false, codigo}>}
 */
export async function obtener(token) {
  if (token === 'demo' || token === 'demovisto') {
    await new Promise((r) => setTimeout(r, 600));
    return { ...DEMO, primeraVez: token === 'demo' };
  }
  if (!token) return { ok: false, codigo: 'TOKEN_INVALIDO' };
  if (!API_URL) return { ok: false, codigo: 'SORTEO_PENDIENTE' };
  return llamar({ action: 'get', t: token });
}

/** Marca que la persona ya vio su resultado. Los errores se ignoran: lo peor es volver a ver la ruleta. */
export async function marcarVisto(token) {
  if (token === 'demo' || token === 'demovisto' || !API_URL) return;
  try {
    await llamar({ action: 'visto', t: token });
  } catch {
    /* sin conexión: no pasa nada */
  }
}
