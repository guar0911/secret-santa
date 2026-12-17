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

// Apps Script a veces tarda más de 30 s en responder.
export const TIMEOUT_MS = 40000;

const opciones = { fetch: (...a) => globalThis.fetch(...a), apiUrl: API_URL, esperaReintentoMs: 1500 };

/** Para tests: reemplaza fetch, la URL o la espera entre intentos. */
export function configurar(cambios) {
  Object.assign(opciones, cambios);
}

async function llamarUnaVez(params) {
  const url = `${opciones.apiUrl}?${new URLSearchParams(params)}`;
  const control = new AbortController();
  const espera = setTimeout(() => control.abort(), TIMEOUT_MS);
  try {
    const r = await opciones.fetch(url, { signal: control.signal, redirect: 'follow' });
    if (!r.ok) throw new ErrorDeRed(`HTTP ${r.status}`);
    return await r.json();
  } catch (e) {
    throw e instanceof ErrorDeRed ? e : new ErrorDeRed(e.message);
  } finally {
    clearTimeout(espera);
  }
}

/** Un reintento automático si falla la red o se agota el tiempo. */
async function llamar(params) {
  try {
    return await llamarUnaVez(params);
  } catch (e) {
    if (!(e instanceof ErrorDeRed)) throw e;
    await new Promise((r) => setTimeout(r, opciones.esperaReintentoMs));
    return llamarUnaVez(params);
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
  if (!opciones.apiUrl) return { ok: false, codigo: 'SORTEO_PENDIENTE' };
  return llamar({ action: 'get', t: token });
}

/** Marca que la persona ya vio su resultado. Los errores se ignoran: lo peor es volver a ver la ruleta. */
export async function marcarVisto(token) {
  if (token === 'demo' || token === 'demovisto' || !opciones.apiUrl) return;
  try {
    await llamar({ action: 'visto', t: token });
  } catch {
    /* sin conexión: no pasa nada */
  }
}
