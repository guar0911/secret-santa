const reducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function ajustar(canvas) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/** Nieve suave de fondo. */
export function iniciarNieve(canvas) {
  if (reducido()) return;
  let ctx = ajustar(canvas);
  addEventListener('resize', () => (ctx = ajustar(canvas)));
  const copos = Array.from({ length: Math.min(110, Math.round(innerWidth / 6)) }, () => ({
    x: Math.random() * innerWidth,
    y: Math.random() * innerHeight,
    r: 0.8 + Math.random() * 2.6,
    v: 0.25 + Math.random() * 0.9,
    fase: Math.random() * Math.PI * 2,
  }));
  const paso = (t) => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const c of copos) {
      c.y += c.v;
      c.x += Math.sin(t / 1500 + c.fase) * 0.35;
      if (c.y > innerHeight + 5) {
        c.y = -5;
        c.x = Math.random() * innerWidth;
      }
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

/** Confeti navideño durante ~4 s sobre un canvas propio. */
export function lanzarConfeti() {
  const canvas = document.createElement('canvas');
  canvas.className = 'confeti';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = ajustar(canvas);
  const colores = ['#c0392b', '#1e7b4a', '#d4a017', '#fff8e7', '#e74c3c', '#2ecc71'];
  const cantidad = reducido() ? 40 : 180;
  const piezas = Array.from({ length: cantidad }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 80,
    y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 14,
    vy: -6 - Math.random() * 10,
    w: 6 + Math.random() * 6,
    h: 4 + Math.random() * 6,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    color: colores[Math.floor(Math.random() * colores.length)],
  }));
  const inicio = performance.now();
  const paso = (t) => {
    const transcurrido = t - inicio;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, transcurrido - 3000) / 1000);
    for (const p of piezas) {
      p.vy += 0.28;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (transcurrido < 4000) requestAnimationFrame(paso);
    else canvas.remove();
  };
  requestAnimationFrame(paso);
}

/** Sonidos sintetizados (sin archivos). Apagados hasta que el usuario los active. */
export const sonido = {
  activo: false,
  ctx: null,
  activar() {
    this.activo = true;
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.campana(1318.5, 0, 0.5, 0.15);
  },
  desactivar() {
    this.activo = false;
  },
  campana(freq, retraso, duracion, volumen) {
    if (!this.activo || !this.ctx) return;
    const t = this.ctx.currentTime + retraso;
    for (const [mult, vol] of [[1, 1], [2.76, 0.3], [5.4, 0.12]]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq * mult;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volumen * vol, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + duracion + 0.05);
    }
  },
  tic() {
    if (!this.activo || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 1900;
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.05);
  },
  fanfarria() {
    // Arpegio de campanas: Do, Mi, Sol, Do agudo, y un acorde final.
    const notas = [523.25, 659.25, 783.99, 1046.5];
    notas.forEach((f, i) => this.campana(f, i * 0.13, 0.9, 0.22));
    for (const f of [523.25, 659.25, 783.99, 1046.5]) this.campana(f, 0.6, 1.8, 0.12);
  },
};
