const DOS_PI = 2 * Math.PI;
const PUNTERO = -Math.PI / 2; // arriba
const COLORES = ['#c0392b', '#1e7b4a', '#d4a017'];
const TEXTO = { '#c0392b': '#fff8e7', '#1e7b4a': '#fff8e7', '#d4a017': '#3b1d00' };

/**
 * Ángulo final de la ruleta para que el segmento `indice` quede bajo el puntero.
 * La ruleta dibuja el segmento i entre `angulo + i*s` y `angulo + (i+1)*s`.
 * `jitter` (-0.5..0.5) desplaza el punto de parada dentro del segmento.
 */
export function anguloObjetivo(indice, total, anguloActual, vueltas, jitter) {
  const s = DOS_PI / total;
  const base = PUNTERO - (indice + 0.5 + jitter) * s;
  const minimo = anguloActual + vueltas * DOS_PI;
  return base + Math.ceil((minimo - base) / DOS_PI) * DOS_PI;
}

/**
 * Radio donde empiezan los nombres: después del centro y, en segmentos angostos,
 * donde el arco del segmento ya mide al menos la altura de la letra.
 */
export function radioInicioTexto(radio, total, tamFuente) {
  return Math.max(radio * 0.2, (tamFuente * 1.05) / ((2 * Math.PI) / total));
}

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

/** Ajusta el texto al espacio: primero baja la fuente hasta `minimo`, luego recorta con "…". */
function ajustarTexto(ctx, texto, ancho, tamMax, minimo) {
  let tam = tamMax;
  const fuente = (t) => `800 ${t}px Nunito, system-ui, sans-serif`;
  ctx.font = fuente(tam);
  while (tam > minimo && ctx.measureText(texto).width > ancho) ctx.font = fuente(--tam);
  let t = texto;
  while (t.length > 1 && ctx.measureText(t).width > ancho) t = t.slice(0, -2).trimEnd() + '…';
  return t;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {string[]} nombres
 * @param {{ alCruzarSegmento?: () => void }} opciones
 */
export function crearRuleta(canvas, nombres, opciones = {}) {
  const ctx = canvas.getContext('2d');
  const total = nombres.length;
  const s = DOS_PI / total;
  let angulo = 0;
  let resaltado = -1;
  let idle = null;

  function medir() {
    const lado = canvas.clientWidth;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(lado * dpr);
    canvas.height = Math.round(lado * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return lado;
  }
  let lado = medir();

  function dibujar() {
    const c = lado / 2;
    const radio = c - 10;
    ctx.clearRect(0, 0, lado, lado);

    // Aro dorado
    ctx.beginPath();
    ctx.arc(c, c, radio + 8, 0, DOS_PI);
    ctx.fillStyle = '#8a6410';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(c, c, radio + 4, 0, DOS_PI);
    ctx.fillStyle = '#d4a017';
    ctx.fill();

    const tamFuente = Math.max(11, Math.min(22, (lado * 0.55) / Math.max(total, 4)));
    const anchoTexto = radio - 14 - radioInicioTexto(radio, total, tamFuente);
    for (let i = 0; i < total; i++) {
      // Evita que el último segmento repita color con el primero.
      const color = total > 1 && total % 3 === 1 && i === total - 1 ? COLORES[1] : COLORES[i % 3];
      const ini = angulo + i * s;
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.arc(c, c, radio, ini, ini + s);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 248, 231, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (i === resaltado) {
        ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
        ctx.fill();
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 5;
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(ini + s / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = TEXTO[color];
      ctx.fillText(ajustarTexto(ctx, nombres[i], anchoTexto, tamFuente, Math.max(10, Math.round(tamFuente * 0.7))), radio - 14, 0);
      ctx.restore();
    }

    // Bombillos en el aro
    const bombillos = Math.max(16, total * 2);
    for (let i = 0; i < bombillos; i++) {
      const a = angulo * 0.25 + (i / bombillos) * DOS_PI;
      ctx.beginPath();
      ctx.arc(c + Math.cos(a) * (radio + 4), c + Math.sin(a) * (radio + 4), 3, 0, DOS_PI);
      ctx.fillStyle = i % 2 ? '#fff3b0' : '#ffd1c4';
      ctx.fill();
    }

    // Centro
    ctx.beginPath();
    ctx.arc(c, c, radio * 0.16, 0, DOS_PI);
    ctx.fillStyle = '#fff8e7';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#d4a017';
    ctx.stroke();
    estrella(ctx, c, c, radio * 0.1, radio * 0.045, '#d4a017');
  }

  function segmentoBajoPuntero() {
    const rel = (((PUNTERO - angulo) % DOS_PI) + DOS_PI) % DOS_PI;
    return Math.floor(rel / s) % total;
  }

  function iniciarIdle() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let previo = performance.now();
    const paso = (t) => {
      angulo += ((t - previo) / 1000) * 0.25;
      previo = t;
      dibujar();
      idle = requestAnimationFrame(paso);
    };
    idle = requestAnimationFrame(paso);
  }

  function detenerIdle() {
    if (idle) cancelAnimationFrame(idle);
    idle = null;
  }

  function girarHacia(nombre, { duracionMs = 6500, vueltas = 7 } = {}) {
    detenerIdle();
    const indice = nombres.indexOf(nombre);
    const jitter = (Math.random() - 0.5) * 0.7;
    const desde = angulo;
    const hasta = anguloObjetivo(indice, total, desde, vueltas, jitter);
    let ultimo = segmentoBajoPuntero();
    return new Promise((resolve) => {
      const inicio = performance.now();
      const paso = (t) => {
        const p = Math.min(1, (t - inicio) / duracionMs);
        angulo = desde + (hasta - desde) * easeOutCubic(p);
        const actual = segmentoBajoPuntero();
        if (actual !== ultimo) {
          ultimo = actual;
          if (opciones.alCruzarSegmento) opciones.alCruzarSegmento();
        }
        if (p >= 1) resaltado = indice;
        dibujar();
        if (p < 1) requestAnimationFrame(paso);
        else resolve();
      };
      requestAnimationFrame(paso);
    });
  }

  window.addEventListener('resize', () => {
    lado = medir();
    dibujar();
  });

  dibujar();
  return { girarHacia, dibujar, iniciarIdle, detenerIdle };
}

function estrella(ctx, x, y, rExt, rInt, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? rInt : rExt;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}
