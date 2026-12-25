/**
 * PLV — the snow itself. Used by snow-worker.js (its own thread) and, in older browsers, by snow.js directly.
 * Every flake's place is worked out from the clock alone, so any page, at any moment, draws exactly the same snow:
 * there is nothing to save, restore or restart.
 */
const TAU = Math.PI * 2;

/** The same numbers every time for the same seed (mulberry32). */
function hash(seed) {
  let a = (seed + 0x6D2B79F5) | 0;
  a = Math.imul(a ^ (a >>> 15), a | 1);
  a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
}
const mix = (i, k) => hash(Math.imul(i + 1, 73856093) ^ Math.imul(k + 1, 19349663));

/** Flakes are drawn once and then only copied. The icy blue edge keeps white snow visible on the light screens. */
function makeSprite(makeCanvas, crystal) {
  const S = 64, c = makeCanvas(S), g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  if (!crystal) {
    const ice = g.createRadialGradient(0, 0, 0, 0, 0, S * 0.46);
    ice.addColorStop(0, '#fff'); ice.addColorStop(0.5, '#e2efff'); ice.addColorStop(0.8, 'rgba(150, 190, 235, .9)'); ice.addColorStop(1, 'rgba(120, 168, 222, 0)');
    g.fillStyle = ice;
    g.beginPath(); g.arc(0, 0, S * 0.46, 0, TAU); g.fill();
    return c;
  }
  g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6, x = Math.cos(a), y = Math.sin(a);
    g.moveTo(0, 0); g.lineTo(x * 25, y * 25);
    for (const side of [-1, 1]) {
      const b = a + side * 0.8;
      g.moveTo(x * 14, y * 14); g.lineTo(x * 14 + Math.cos(b) * 9, y * 14 + Math.sin(b) * 9);
    }
  }
  g.strokeStyle = 'rgba(104, 154, 212, .85)'; g.lineWidth = 9; g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
  return c;
}

export function createSnow(canvas, makeCanvas) {
  const ctx = canvas.getContext('2d');
  const dot = makeSprite(makeCanvas, false), crystal = makeSprite(makeCanvas, true);
  const nextFrame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame.bind(globalThis) : (fn) => setTimeout(fn, 16);
  let flakes = [], w = 0, h = 0, areaW = 0, areaH = 0, on = false, queued = false;

  function build() {
    const phone = areaW < 700; // phones: smaller, lighter flakes, so the text stays easy to read
    const count = phone ? Math.max(26, Math.round((areaW * areaH) / 11000)) : Math.min(170, Math.round((areaW * areaH) / 14000));
    flakes = Array.from({ length: count }, (_, i) => {
      const r = (k) => mix(i, -k - 2), depth = r(0); // 0 = far (small, slow, faint) … 1 = near
      const isCrystal = depth > 0.6 && r(1) < 0.55;
      return {
        isCrystal,
        size: isCrystal ? (phone ? 10 + r(2) * 5 : 13 + r(2) * 8) : (phone ? 3 + depth * 4 : 4 + depth * 6),
        speed: (24 + depth * 46) * (phone ? 0.85 : 1), offset: r(3),
        sway: (8 + r(4) * 18) * (phone ? 0.7 : 1), phase: r(5) * TAU, pace: 0.4 + r(6) * 0.6,
        angle: r(7) * TAU, spin: (r(8) - 0.5) * 1.4, alpha: (phone ? 0.42 : 0.5) + depth * 0.38,
      };
    });
  }

  function draw() {
    const t = (performance.timeOrigin + performance.now()) / 1000, drop = areaH + 60;
    ctx.clearRect(0, 0, w, h);
    flakes.forEach((f, i) => {
      const fall = (t * f.speed) / drop + f.offset, lap = Math.floor(fall);
      const y = (fall - lap) * drop - 30;
      if (y > h + 30) return;
      const x = mix(i, lap % 100000) * areaW + Math.sin(t * f.pace + f.phase) * f.sway;
      if (x < -30 || x > w + 30) return;
      ctx.globalAlpha = f.alpha;
      if (!f.isCrystal) { ctx.drawImage(dot, x - f.size / 2, y - f.size / 2, f.size, f.size); return; }
      ctx.save(); ctx.translate(x, y); ctx.rotate(f.angle + t * f.spin);
      ctx.drawImage(crystal, -f.size / 2, -f.size / 2, f.size, f.size);
      ctx.restore();
    });
  }
  function loop() {
    queued = false;
    if (!on) return;
    draw();
    queued = true; nextFrame(loop);
  }

  return {
    /** Visible size, and the area the snow is spread over (the whole screen, so a sliding address bar changes nothing). */
    resize(s) {
      w = s.w; h = s.h;
      canvas.width = Math.round(w * s.dpr); canvas.height = Math.round(h * s.dpr);
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      if (s.areaW !== areaW || s.areaH !== areaH) { areaW = s.areaW; areaH = s.areaH; build(); }
      if (on) draw();
    },
    run(value) {
      on = value;
      if (on && !queued) loop();
      if (!on) ctx.clearRect(0, 0, w, h);
    },
  };
}
