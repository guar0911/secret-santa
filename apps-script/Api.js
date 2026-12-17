/**
 * Lógica de la Web App, independiente de SpreadsheetApp.
 * `hoja` es un adaptador: { participantes(), config(), marcarVisto(token, ahora) }.
 */
function manejarSolicitud(params, hoja, ahora) {
  ahora = ahora || new Date();
  params = params || {};
  const accion = params.action || 'get';
  if (accion !== 'get' && accion !== 'visto') return { ok: false, codigo: 'ACCION_INVALIDA' };

  const token = String(params.t || '').trim();
  const participantes = hoja.participantes();
  const yo = token ? participantes.find((p) => p.token === token) : null;
  if (!yo) return { ok: false, codigo: 'TOKEN_INVALIDO' };

  const config = hoja.config();
  if (!config.sorteoHecho || !yo.leToca) return { ok: false, codigo: 'SORTEO_PENDIENTE' };

  if (accion === 'visto') {
    hoja.marcarVisto(token, ahora);
    return { ok: true };
  }

  return {
    ok: true,
    nombre: yo.nombre,
    leToca: yo.leToca,
    primeraVez: !yo.primeraVista,
    participantes: participantes.map((p) => p.nombre).filter((n) => n !== yo.nombre),
    evento: { nombre: config.evento || '', fecha: config.fecha || '', presupuesto: config.presupuesto || '' },
  };
}

if (typeof module !== 'undefined') module.exports = { manejarSolicitud };
