/**
 * Todo lo que toca SpreadsheetApp: estructura de la hoja, menú del organizador
 * y el adaptador que usa manejarSolicitud().
 */
const HOJA_PARTICIPANTES = 'Participantes';
const HOJA_CONFIG = 'Config';
const COLUMNAS = [
  'nombre', 'telefono', 'preasignado_a', 'no_puede_tocarle',
  'token', 'le_toca', 'primera_vista', 'vistas', 'link', 'whatsapp',
];
const COLUMNAS_CALCULADAS = ['token', 'le_toca', 'primera_vista', 'vistas', 'link', 'whatsapp'];
const CONFIG_DEFAULT = [
  ['evento', 'Secret Santa en familia'],
  ['fecha', ''],
  ['presupuesto', ''],
  ['mensaje', '🎄 ¡Hola {nombre}! Ya está listo el Secret Santa de la familia. Abre tu link para descubrir a quién le regalas 🎁 {link}'],
  ['url_pagina', 'https://guar0911.github.io/secret-santa/'],
  ['sorteo_hecho', false],
];

function libro_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function hojaParticipantes_() {
  const hoja = libro_().getSheetByName(HOJA_PARTICIPANTES);
  if (!hoja) throw new Error('Falta la pestaña "Participantes". Usa el menú 🎅 Secret Santa → Configurar hoja.');
  return hoja;
}

/** Lee la pestaña Participantes → { hoja, col: {columna: índice 0-based}, filas: [{fila, ...valores}] } */
function leerParticipantes_() {
  const hoja = hojaParticipantes_();
  const valores = hoja.getDataRange().getValues();
  const encabezados = valores[0].map((h) => String(h).trim().toLowerCase());
  const col = {};
  for (const c of COLUMNAS) {
    const i = encabezados.indexOf(c);
    if (i === -1) throw new Error(`Falta la columna "${c}" en Participantes. Usa Configurar hoja.`);
    col[c] = i;
  }
  const filas = [];
  for (let r = 1; r < valores.length; r++) {
    const v = valores[r];
    const nombre = String(v[col.nombre]).trim();
    if (!nombre) continue;
    filas.push({
      fila: r + 1,
      nombre: nombre,
      telefono: String(v[col.telefono]).trim(),
      preasignadoA: String(v[col.preasignado_a]).trim(),
      noPuedeTocarle: String(v[col.no_puede_tocarle]).split(',').map((s) => s.trim()).filter(Boolean),
      token: String(v[col.token]).trim(),
      leToca: String(v[col.le_toca]).trim(),
      primeraVista: v[col.primera_vista] === '' ? null : v[col.primera_vista],
      vistas: Number(v[col.vistas]) || 0,
    });
  }
  return { hoja: hoja, col: col, filas: filas };
}

/** Config clave → valor; `<clave>_texto` es lo que muestra la hoja (fecha y moneda con su formato y zona horaria). */
function leerConfig_() {
  const hoja = libro_().getSheetByName(HOJA_CONFIG);
  const config = {};
  if (!hoja || !hoja.getLastRow()) return config;
  const rango = hoja.getRange(1, 1, hoja.getLastRow(), 2);
  const valores = rango.getValues();
  const mostrados = rango.getDisplayValues();
  valores.forEach(([clave, valor], i) => {
    if (!clave) return;
    const k = String(clave).trim().toLowerCase();
    config[k] = valor;
    config[k + '_texto'] = String(mostrados[i][1]).trim();
  });
  return config;
}

function escribirConfig_(clave, valor) {
  const hoja = libro_().getSheetByName(HOJA_CONFIG);
  const claves = hoja.getRange(1, 1, hoja.getLastRow(), 1).getValues().map((r) => String(r[0]).trim().toLowerCase());
  const i = claves.indexOf(clave);
  if (i === -1) hoja.appendRow([clave, valor]);
  else hoja.getRange(i + 1, 2).setValue(valor);
}

function esVerdadero_(v) {
  return v === true || String(v).trim().toUpperCase() === 'TRUE';
}

/** Adaptador para manejarSolicitud(). */
function crearAdaptadorHoja() {
  const datos = leerParticipantes_();
  return {
    participantes: () => datos.filas.map((f) => ({
      nombre: f.nombre, token: f.token, leToca: f.leToca, primeraVista: f.primeraVista,
    })),
    config: () => {
      const c = leerConfig_();
      return {
        evento: c.evento_texto || '',
        fecha: c.fecha_texto || '',
        presupuesto: c.presupuesto_texto || '',
        sorteoHecho: esVerdadero_(c.sorteo_hecho),
      };
    },
    marcarVisto: (token, ahora) => {
      const lock = LockService.getScriptLock();
      lock.waitLock(10000);
      try {
        // Releer dentro del lock para no pisar una visita simultánea.
        const actual = leerParticipantes_();
        const f = actual.filas.find((x) => x.token === token);
        if (!f) return;
        if (!f.primeraVista) actual.hoja.getRange(f.fila, actual.col.primera_vista + 1).setValue(ahora);
        actual.hoja.getRange(f.fila, actual.col.vistas + 1).setValue(f.vistas + 1);
        SpreadsheetApp.flush();
      } finally {
        lock.releaseLock();
      }
    },
  };
}

// ── Menú del organizador ──────────────────────────────────────────────

function configurarHoja() {
  const libro = libro_();
  let p = libro.getSheetByName(HOJA_PARTICIPANTES);
  if (!p) p = libro.insertSheet(HOJA_PARTICIPANTES, 0);
  const actuales = p.getLastColumn() ? p.getRange(1, 1, 1, p.getLastColumn()).getValues()[0].map((h) => String(h).trim()) : [];
  const faltan = COLUMNAS.filter((c) => actuales.indexOf(c) === -1);
  if (faltan.length) p.getRange(1, actuales.filter(Boolean).length + 1, 1, faltan.length).setValues([faltan]);
  const encabezados = p.getRange(1, 1, 1, p.getLastColumn()).getValues()[0].map((h) => String(h).trim());
  p.setFrozenRows(1);
  p.getRange(1, 1, 1, encabezados.length).setFontWeight('bold').setBackground('#c0392b').setFontColor('#ffffff');
  for (const c of COLUMNAS_CALCULADAS) {
    p.getRange(2, encabezados.indexOf(c) + 1, Math.max(p.getMaxRows() - 1, 1), 1).setBackground('#eeeeee');
  }
  p.getRange(2, encabezados.indexOf('telefono') + 1, Math.max(p.getMaxRows() - 1, 1), 1).setNumberFormat('@');

  let c = libro.getSheetByName(HOJA_CONFIG);
  if (!c) c = libro.insertSheet(HOJA_CONFIG);
  const config = leerConfig_();
  for (const [clave, valor] of CONFIG_DEFAULT) {
    if (!(clave in config)) c.appendRow([clave, valor]);
  }
  c.getRange('A:A').setFontWeight('bold');
  c.autoResizeColumn(1);
  SpreadsheetApp.getUi().alert('Listo ✅ Llena la pestaña Participantes (nombre y teléfono) y revisa Config.');
}

function generarSorteo() {
  const ui = SpreadsheetApp.getUi();
  if (esVerdadero_(leerConfig_().sorteo_hecho)) {
    ui.alert('El sorteo ya está hecho. Si nadie ha abierto su link todavía, usa "Rehacer sorteo".');
    return;
  }
  if (ejecutarSorteo_()) verMapa('🎁 ¡Sorteo listo! Así quedaron los regalos');
}

function rehacerSorteo() {
  const ui = SpreadsheetApp.getUi();
  const vistos = leerParticipantes_().filas.filter((f) => f.primeraVista).map((f) => f.nombre);
  if (vistos.length) {
    ui.alert(`No se puede rehacer: ya hay gente que vio su resultado (${vistos.join(', ')}).`);
    return;
  }
  const r = ui.alert('Rehacer sorteo', 'Se calcula un sorteo nuevo. Los links ya enviados siguen funcionando. ¿Continuar?', ui.ButtonSet.YES_NO);
  if (r !== ui.Button.YES) return;
  if (ejecutarSorteo_()) verMapa('🎁 Sorteo rehecho. Así quedaron los regalos');
}

function reiniciarVistas() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.alert('Reiniciar vistas', 'Todos volverán a ver la ruleta como si fuera la primera vez. ¿Continuar?', ui.ButtonSet.YES_NO);
  if (r !== ui.Button.YES) return;
  const { hoja, col, filas } = leerParticipantes_();
  for (const f of filas) {
    hoja.getRange(f.fila, col.primera_vista + 1).clearContent();
    hoja.getRange(f.fila, col.vistas + 1).clearContent();
  }
  ui.alert('Vistas reiniciadas.');
}

/** Diálogo con el mapa de quién le regala a quién (solo lo ve el organizador). */
function verMapa(titulo) {
  const ui = SpreadsheetApp.getUi();
  const filas = leerParticipantes_().filas;
  if (!esVerdadero_(leerConfig_().sorteo_hecho) || !filas.some((f) => f.leToca)) {
    ui.alert('Todavía no hay sorteo. Usa "Generar sorteo" primero.');
    return;
  }
  const plantilla = HtmlService.createTemplateFromFile('Mapa');
  // JSON seguro dentro de <script>: sin "<" literal.
  plantilla.datos = JSON.stringify(datosMapa(filas)).replace(/</g, '\\u003c');
  const html = plantilla.evaluate().setWidth(820).setHeight(700);
  ui.showModalDialog(html, typeof titulo === 'string' ? titulo : '🗺️ Mapa de regalos');
}

/** Calcula y escribe el sorteo. Devuelve false (y avisa) si no se pudo. */
function ejecutarSorteo_() {
  const ui = SpreadsheetApp.getUi();
  const { hoja, col, filas } = leerParticipantes_();
  const resultado = sortear(filas);
  if (!resultado.ok) {
    ui.alert('No se pudo hacer el sorteo', resultado.error, ui.ButtonSet.OK);
    return false;
  }
  const config = leerConfig_();
  const url = String(config.url_pagina || CONFIG_DEFAULT[4][1]).trim();
  const plantilla = String(config.mensaje || CONFIG_DEFAULT[3][1]);
  const usados = {};
  for (const f of filas) {
    // Una fila copiada puede traer el token de otra persona: se le da uno nuevo.
    const token = f.token && !usados[f.token] ? f.token : Utilities.getUuid().replace(/-/g, '');
    usados[token] = true;
    const link = url + (url.indexOf('?') === -1 ? '?' : '&') + 't=' + token;
    const tel = normalizarTelefono_(f.telefono);
    const mensaje = plantilla.replace(/\{nombre\}/g, f.nombre).replace(/\{link\}/g, link);
    const whatsapp = tel ? `https://wa.me/${tel}?text=${encodeURIComponent(mensaje)}` : '';
    hoja.getRange(f.fila, col.token + 1).setValue(token);
    hoja.getRange(f.fila, col.le_toca + 1).setValue(resultado.asignaciones[f.nombre]);
    hoja.getRange(f.fila, col.link + 1).setValue(link);
    const celda = hoja.getRange(f.fila, col.whatsapp + 1);
    // Link en la celda (no fórmula): HYPERLINK da #ERROR! con URLs largas.
    if (whatsapp) {
      celda.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(`📲 Enviar a ${f.nombre}`).setLinkUrl(whatsapp).build());
    } else {
      celda.setValue('(sin teléfono)');
    }
  }
  escribirConfig_('sorteo_hecho', true);
  SpreadsheetApp.flush();
  return true;
}

/** Solo dígitos; números dominicanos de 10 dígitos (809/829/849) reciben el código 1. */
function normalizarTelefono_(tel) {
  const d = String(tel || '').replace(/\D/g, '');
  if (/^(809|829|849)\d{7}$/.test(d)) return '1' + d;
  return d;
}
