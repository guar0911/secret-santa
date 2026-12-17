// Simulación mínima de SpreadsheetApp para probar apps-script/*.js en Node.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DIR = path.join(__dirname, '..', '..', 'apps-script');

function crearHoja(nombre) {
  const s = { nombre, data: [], display: {}, richText: {} };
  const celda = (r, c) => {
    while (s.data.length < r) s.data.push([]);
    const fila = s.data[r - 1];
    while (fila.length < c) fila.push('');
    return fila;
  };
  const ancho = () => Math.max(0, ...s.data.map((f) => { let n = f.length; while (n && f[n - 1] === '') n--; return n; }));
  const alto = () => { let n = s.data.length; while (n && s.data[n - 1].every((v) => v === '')) n--; return n; };
  const rango = (r, c, nr = 1, nc = 1) => ({
    getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { celda(r + i, c + j); return s.data[r + i - 1][c + j - 1]; })),
    getDisplayValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => {
      celda(r + i, c + j);
      const k = `${r + i},${c + j}`;
      return k in s.display ? s.display[k] : String(s.data[r + i - 1][c + j - 1]);
    })),
    setValues(v) { v.forEach((fila, i) => fila.forEach((x, j) => { celda(r + i, c + j)[c + j - 1] = x; delete s.display[`${r + i},${c + j}`]; })); return this; },
    setValue(x) { celda(r, c)[c - 1] = x; delete s.display[`${r},${c}`]; return this; },
    setFormula(x) { celda(r, c)[c - 1] = x; return this; },
    setRichTextValue(rt) { celda(r, c)[c - 1] = rt.texto; s.richText[`${r},${c}`] = rt; return this; },
    clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) celda(r + i, c + j)[c + j - 1] = ''; return this; },
    setFontWeight() { return this; }, setBackground() { return this; }, setFontColor() { return this; }, setNumberFormat() { return this; },
  });
  Object.assign(s, {
    getRange: (a, b, c, d) => (typeof a === 'string' ? rango(1, 1) : rango(a, b, c, d)),
    getDataRange: () => rango(1, 1, Math.max(alto(), 1), Math.max(ancho(), 1)),
    getLastRow: alto,
    getLastColumn: ancho,
    getMaxRows: () => 1000,
    appendRow: (fila) => { s.data.splice(alto(), 0, fila.slice()); },
    setFrozenRows() {},
    autoResizeColumn() {},
  });
  return s;
}

function cargarGas() {
  const hojas = {};
  const alertas = [];
  const dialogos = [];
  const ui = {
    alert: (...a) => { alertas.push(a.filter((x) => typeof x === 'string').join(' | ')); return 'YES'; },
    ButtonSet: { OK: 1, YES_NO: 2 },
    Button: { YES: 'YES' },
    createMenu() { return this; },
    showModalDialog: (html, titulo) => dialogos.push({ titulo, datos: html.datos }),
  };
  const ctx = {
    console,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({ getSheetByName: (n) => hojas[n] || null, insertSheet: (n) => (hojas[n] = crearHoja(n)) }),
      flush() {},
      getUi: () => ui,
      newRichTextValue: () => {
        const rt = {};
        const b = { setText: (t) => { rt.texto = t; return b; }, setLinkUrl: (u) => { rt.url = u; return b; }, build: () => rt };
        return b;
      },
    },
    HtmlService: {
      createTemplateFromFile: () => {
        const t = { evaluate: () => ({ datos: t.datos, setWidth() { return this; }, setHeight() { return this; } }) };
        return t;
      },
    },
    Utilities: { getUuid: () => crypto.randomUUID() },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { createTextOutput: (t) => ({ setMimeType: () => t }), MimeType: { JSON: 1 } },
  };
  vm.createContext(ctx);
  const sorteo = fs.readFileSync(path.join(__dirname, '..', '..', 'shared', 'sorteo.js'), 'utf8');
  vm.runInContext(sorteo, ctx, { filename: 'Sorteo.js' });
  for (const f of ['Api.js', 'Hoja.js', 'Main.js']) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f });
  }
  const get = (params) => JSON.parse(ctx.doGet({ parameter: params }));
  return { ctx, hojas, alertas, dialogos, get };
}

/** Configura la hoja y llena participantes: filas = [[nombre, telefono, preasignado_a, no_puede_tocarle], ...] */
function hojaConParticipantes(filas) {
  const gas = cargarGas();
  gas.ctx.configurarHoja();
  filas.forEach((f, i) => gas.hojas.Participantes.getRange(i + 2, 1, 1, f.length).setValues([f]));
  return gas;
}

module.exports = { cargarGas, hojaConParticipantes };
