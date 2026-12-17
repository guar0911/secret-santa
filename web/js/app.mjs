import { obtener, marcarVisto, limpiarToken, ErrorDeRed } from './api.mjs';
import { crearRuleta } from './ruleta.mjs';
import { iniciarNieve, lanzarConfeti, sonido } from './efectos.mjs';

const $ = (id) => document.getElementById(id);
const token = limpiarToken(new URLSearchParams(location.search).get('t'));
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ESTADOS = ['cargando', 'error', 'juego', 'resultado'];
function mostrar(estado) {
  for (const e of ESTADOS) $(e).hidden = e !== estado;
}

const ERRORES = {
  TOKEN_INVALIDO: ['Este link no es válido', 'Revisa que lo hayas abierto completo, o pídele el tuyo al organizador.'],
  SORTEO_PENDIENTE: ['El sorteo aún no está listo', 'Santa todavía está revisando su lista. Vuelve a abrir tu link en un ratito.'],
  RED: ['No pudimos conectar', 'Revisa tu conexión a internet e intenta de nuevo.'],
};

function mostrarError(codigo) {
  const [titulo, texto] = ERRORES[codigo] || ERRORES.RED;
  $('error-titulo').textContent = titulo;
  $('error-texto').textContent = texto;
  $('reintentar').hidden = !(codigo === 'RED' || !ERRORES[codigo]);
  mostrar('error');
}

function barajar(lista) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function mostrarResultado(datos, primeraVez) {
  $('resultado-kicker').textContent = primeraVez ? '¡Te tocó regalarle a…!' : 'A ti te tocó regalarle a…';
  $('ganador').textContent = datos.leToca;
  const detalles = $('detalles');
  detalles.replaceChildren();
  const { fecha, presupuesto } = datos.evento || {};
  for (const [icono, texto] of [['📅', fecha], ['💰', presupuesto && `Presupuesto: ${presupuesto}`]]) {
    if (!texto) continue;
    const li = document.createElement('li');
    li.innerHTML = `<span class="icono" aria-hidden="true">${icono}</span>`;
    li.append(texto);
    detalles.append(li);
  }
  mostrar('resultado');
  $('resultado').classList.toggle('celebrar', primeraVez);
  if (primeraVez) {
    lanzarConfeti();
    sonido.fanfarria();
  }
}

function prepararJuego(datos) {
  $('nombre').textContent = datos.nombre;
  mostrar('juego');
  const nombres = datos.participantes.includes(datos.leToca)
    ? barajar(datos.participantes)
    : barajar([...datos.participantes, datos.leToca]);
  const ruleta = crearRuleta($('ruleta'), nombres, { alCruzarSegmento: () => sonido.tic() });
  ruleta.iniciarIdle();
  document.fonts?.ready.then(() => ruleta.dibujar());

  const boton = $('girar');
  boton.focus({ preventScroll: true });
  boton.addEventListener('click', async () => {
    boton.disabled = true;
    boton.textContent = 'Girando…';
    $('intro').textContent = 'Que la magia navideña decida… ✨';
    await ruleta.girarHacia(datos.leToca, reducido ? { duracionMs: 1200, vueltas: 1 } : {});
    marcarVisto(token);
    await new Promise((r) => setTimeout(r, reducido ? 200 : 900));
    mostrarResultado(datos, true);
    $('ganador').focus?.();
  }, { once: true });
}

async function iniciar() {
  mostrar('cargando');
  const texto = $('cargando').querySelector('p');
  texto.textContent = 'Preparando la magia…';
  const lento = setTimeout(() => (texto.textContent = 'Santa está revisando su lista… un momentito 🎅'), 5000);
  let datos;
  try {
    datos = await obtener(token);
  } catch (e) {
    if (!(e instanceof ErrorDeRed)) console.error(e);
    mostrarError('RED');
    return;
  } finally {
    clearTimeout(lento);
  }
  if (!datos.ok) {
    mostrarError(datos.codigo);
    return;
  }
  if (datos.evento?.nombre) $('evento').textContent = datos.evento.nombre;
  if (datos.primeraVez) prepararJuego(datos);
  else mostrarResultado(datos, false);
}

$('reintentar').addEventListener('click', iniciar);

$('sonido').addEventListener('click', () => {
  const boton = $('sonido');
  const activo = boton.getAttribute('aria-pressed') !== 'true';
  if (activo) sonido.activar();
  else sonido.desactivar();
  boton.setAttribute('aria-pressed', String(activo));
  boton.querySelector('[aria-hidden]').textContent = activo ? '🔊' : '🔇';
  boton.querySelector('.sonido-texto').textContent = activo ? 'Sonido activado' : 'Activar sonido';
});

iniciarNieve($('nieve'));
iniciar();
