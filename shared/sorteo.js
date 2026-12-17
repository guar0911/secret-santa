/**
 * Sorteo del Secret Santa. Lógica pura: se usa en Apps Script (como global)
 * y en los tests de Node (vía module.exports).
 */

function normalizarNombre(s) {
  return String(s == null ? '' : s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function barajar(lista, random) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * @param {Array<{nombre: string, preasignadoA?: string, noPuedeTocarle?: string[]}>} participantes
 * @param {() => number} random
 * @returns {{ok: true, asignaciones: Object<string, string>} | {ok: false, error: string}}
 */
function sortear(participantes, random) {
  random = random || Math.random;
  const lista = (participantes || []).filter((p) => normalizarNombre(p && p.nombre) !== '');
  if (lista.length < 2) {
    return { ok: false, error: 'Se necesitan al menos 2 participantes.' };
  }

  // Índice por nombre normalizado → nombre tal como está escrito.
  const porClave = {};
  for (const p of lista) {
    const clave = normalizarNombre(p.nombre);
    if (porClave[clave]) {
      return { ok: false, error: `El nombre "${p.nombre}" está repetido (también aparece como "${porClave[clave]}").` };
    }
    porClave[clave] = p.nombre;
  }

  const resolver = (valor, quien, campo) => {
    const nombre = porClave[normalizarNombre(valor)];
    if (!nombre) throw new Error(`"${valor}" (en ${campo} de ${quien}) no corresponde a ningún participante.`);
    return nombre;
  };

  const asignaciones = {};
  const recibe = {}; // receptor → dador
  const opciones = {}; // dador → receptores posibles
  try {
    for (const p of lista) {
      const excluidos = new Set(
        (p.noPuedeTocarle || [])
          .filter((x) => normalizarNombre(x) !== '')
          .map((x) => resolver(x, p.nombre, 'no_puede_tocarle'))
      );
      if (normalizarNombre(p.preasignadoA) !== '') {
        const destino = resolver(p.preasignadoA, p.nombre, 'preasignado_a');
        if (destino === p.nombre) throw new Error(`${p.nombre} está preasignado a sí mismo.`);
        if (excluidos.has(destino)) {
          throw new Error(`${p.nombre} está preasignado a ${destino}, pero ${destino} también está en su lista de no_puede_tocarle.`);
        }
        if (recibe[destino]) {
          throw new Error(`${recibe[destino]} y ${p.nombre} están preasignados los dos a ${destino}.`);
        }
        asignaciones[p.nombre] = destino;
        recibe[destino] = p.nombre;
      } else {
        opciones[p.nombre] = lista.map((o) => o.nombre).filter((n) => n !== p.nombre && !excluidos.has(n));
      }
    }
  } catch (e) {
    return { ok: false, error: e.message };
  }

  // Quitar receptores ya preasignados y detectar a quien se quedó sin opciones.
  const pendientes = Object.keys(opciones);
  for (const d of pendientes) {
    opciones[d] = opciones[d].filter((n) => !recibe[n]);
    if (opciones[d].length === 0) {
      return { ok: false, error: `${d} no tiene a quién regalarle: revisa sus exclusiones y las preasignaciones.` };
    }
  }

  // Backtracking: primero quien tiene menos opciones, opciones en orden aleatorio.
  const orden = barajar(pendientes, random).sort((a, b) => opciones[a].length - opciones[b].length);
  const candidatos = {};
  for (const d of orden) candidatos[d] = barajar(opciones[d], random);

  const asignar = (i) => {
    if (i === orden.length) return true;
    const d = orden[i];
    for (const r of candidatos[d]) {
      if (recibe[r]) continue;
      recibe[r] = d;
      asignaciones[d] = r;
      if (asignar(i + 1)) return true;
      delete recibe[r];
      delete asignaciones[d];
    }
    return false;
  };

  if (!asignar(0)) {
    return {
      ok: false,
      error: `No hay forma de cumplir todas las reglas. Revisa las exclusiones y preasignaciones de: ${orden.join(', ')}.`,
    };
  }
  return { ok: true, asignaciones };
}

/**
 * Datos para el mapa de regalos del organizador.
 * @param {Array<{nombre: string, leToca: string, preasignadoA?: string}>} filas
 * @returns {{ciclos: string[][], preasignados: string[][], sinAsignar: string[]}}
 */
function datosMapa(filas) {
  const porClave = {};
  for (const f of filas) porClave[normalizarNombre(f.nombre)] = f.nombre;
  const receptor = {};
  const preasignados = [];
  const sinAsignar = [];
  for (const f of filas) {
    const r = porClave[normalizarNombre(f.leToca)];
    if (!r) {
      sinAsignar.push(f.nombre);
      continue;
    }
    receptor[f.nombre] = r;
    if (normalizarNombre(f.preasignadoA) !== '' && porClave[normalizarNombre(f.preasignadoA)] === r) {
      preasignados.push([f.nombre, r]);
    }
  }
  // Recorrer cada cadena; solo cuenta como ciclo si vuelve a quien empezó.
  const visto = {};
  const ciclos = [];
  for (const f of filas) {
    if (visto[f.nombre]) continue;
    const cadena = [];
    let actual = f.nombre;
    while (actual && !visto[actual] && cadena.indexOf(actual) === -1) {
      cadena.push(actual);
      actual = receptor[actual];
    }
    cadena.forEach((n) => (visto[n] = true));
    if (actual === f.nombre) ciclos.push(cadena);
  }
  return { ciclos, preasignados, sinAsignar };
}

if (typeof module !== 'undefined') module.exports = { sortear, normalizarNombre, datosMapa };
