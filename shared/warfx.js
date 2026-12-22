/* What a battle looks like: shells, fire, smoke, tracers and what they leave on the ground, made of the squares shared/warmap.js can draw.
   Places and sizes are in map units (a cell is 46 across). Nothing here touches the war itself. */
globalThis.WarFX = (map) => {
  'use strict';
  const R = Math.random, r = (a, b) => a + (b - a) * R(), TAU = Math.PI * 2, WIND = [2.4, -1.5], fires = []; let shake = 0, big = 1; // big: how much larger than life, when the map is far away
  const SMOKE = [0.1, 0.088, 0.078], DUST = [0.2, 0.165, 0.125], FLAME = [1, 0.55, 0.22], FX = {
    look(z) { big = Math.max(1, 1.35 / z); }, get shake() { return shake; }, calm(dt) { shake *= Math.exp(-dt / 170); if (shake < 0.05) shake = 0; }, jolt(v) { shake = Math.min(16, shake + v); },
    puff(x, y, s, o = {}) { map.add({ k: 'smoke', x, y, w: s * big, grow: o.grow || 1.8, vx: WIND[0] + r(-1, 1), vy: WIND[1] + r(-1, 1), turn: r(0, TAU), spin: r(-0.2, 0.2), dur: o.dur || r(2600, 5200), col: o.col || SMOKE, a: o.a || 0.5, wait: o.wait || 0, air: o.air }); },
    light(x, y, s, a, dur, col = FLAME, wait = 0, hold) { map.add({ k: 'light', x, y, w: s * big, dur, col, a, wait, hold }); map.add({ k: 'glow', x, y, w: s * big * 0.62, dur, col, a: a * 0.13, wait, hold }); }, // on the ground, and in the smoke that hangs over it
    boom(x, y, s = 5, o = {}) { const w = o.wait || 0, b = s * big; // a shell going off: light first, then fire, earth and smoke
      FX.light(x, y, s * 9, 3.4, 520, FLAME, w); map.add({ k: 'glow', x, y, w: b * 2.9, dur: 240, col: [1, 0.62, 0.3], a: 0.85, wait: w, air: 1 });
      for (let i = 0; i < 4; i++) { const q = r(0, TAU), d = b * r(0, 0.45); map.add({ k: 'fire', x: x + Math.cos(q) * d, y: y + Math.sin(q) * d, w: b * r(0.6, 1.15), h: b * r(0.6, 1.15), grow: 1.1, vx: Math.cos(q) * b * 0.9, vy: Math.sin(q) * b * 0.9 - 2, turn: r(0, TAU), dur: r(300, 640), col: FLAME, a: 1, wait: w + i * 28, air: i < 2 ? 1 : 0 }); }
      for (let i = 0; i < 10; i++) { const q = r(0, TAU), v = b * r(4, 11); map.add({ k: 'streak', x, y, w: b * r(0.22, 0.5), h: b * 0.05, vx: Math.cos(q) * v, vy: Math.sin(q) * v, drag: 5, turn: q, dur: r(260, 620), col: [1, 0.5, 0.16], a: 0.95, wait: w + 20, air: 1 }); }
      FX.puff(x, y, s * 0.9, { col: DUST, a: 0.42, dur: r(1000, 1700), grow: 1.4, wait: w + 40 }); for (let i = 0; i < 2; i++) FX.puff(x + r(-0.4, 0.4) * b, y + r(-0.4, 0.4) * b, s * r(0.8, 1.2), { a: 0.4, wait: w + 90 + i * 130, dur: r(2600, 5600), grow: 2.6 });
      if (s > 6) map.add({ k: 'ring', x, y, w: b * 0.8, grow: 3.4, dur: 340, col: [0.55, 0.42, 0.28], a: 0.5, wait: w }); map.mark(x, y, s * r(0.7, 1.15), 0.5); },
    tracers(x0, y0, x1, y1, o = {}) { const d = Math.hypot(x1 - x0, y1 - y0), an = Math.atan2(y1 - y0, x1 - x0), n = o.n || Math.round(r(4, 8)), v = o.v || r(120, 165), col = o.col || [1, 0.66, 0.28]; // one burst: a string of rounds along nearly the same line
      for (let i = 0; i < n; i++) { const q = an + r(-0.045, 0.045), w = i * r(48, 78); map.add({ k: 'streak', x: x0, y: y0, w: (o.long || 4) * big, h: (o.thick || 0.42) * big, vx: Math.cos(q) * v, vy: Math.sin(q) * v, turn: q, dur: d / v * 1000 * r(0.85, 1.1), col, a: 1, wait: w, air: 1 }); if (i % 2 === 0) map.add({ k: 'glow', x: x0 + Math.cos(an), y: y0 + Math.sin(an), w: 2.2 * big, dur: 70, col: [1, 0.78, 0.45], a: 1, wait: w, air: 1 }); }
      FX.light(x0, y0, 11, 0.9, n * 62, [1, 0.7, 0.38]); },
    gun(x0, y0, x1, y1, s = 3.4) { const d = Math.hypot(x1 - x0, y1 - y0), an = Math.atan2(y1 - y0, x1 - x0), v = 330, ms = d / v * 1000, c = Math.cos(an), q = Math.sin(an); // a tank or field gun: a hard flash, one round, one hit
      map.add({ k: 'glow', x: x0 + c * 2, y: y0 + q * 2, w: 6.5 * big, dur: 120, col: [1, 0.8, 0.5], a: 1.2, air: 1 }); map.add({ k: 'fire', x: x0 + c * 2.4 * big, y: y0 + q * 2.4 * big, w: 2.6 * big, h: 1.2 * big, turn: an, dur: 170, vx: c * 9, vy: q * 9, col: FLAME, a: 1, air: 1 }); FX.light(x0, y0, 24, 1.8, 170); FX.puff(x0 + c * 3, y0 + q * 3, 1.5, { a: 0.34, dur: 1500, col: DUST });
      map.add({ k: 'streak', x: x0, y: y0, w: 4.2 * big, h: 0.34 * big, vx: c * v, vy: q * v, turn: an, dur: ms, col: [1, 0.74, 0.4], a: 1.2, air: 1 }); FX.boom(x1, y1, s, { wait: ms }); },
    shell(x0, y0, x1, y1, s, wait = 0) { const d = Math.hypot(x1 - x0, y1 - y0), an = Math.atan2(y1 - y0, x1 - x0), v = 300, ms = Math.min(620, d / v * 1000), k = d / ms * 1000; // artillery: a flash behind the line, a streak over it, then the hit
      map.add({ k: 'glow', x: x0, y: y0, w: 5.5 * big, dur: 130, col: [1, 0.78, 0.46], a: 1.1, wait, air: 1 }); FX.light(x0, y0, 30, 1.6, 200, FLAME, wait); map.add({ k: 'streak', x: x0, y: y0, w: 6 * big, h: 0.4 * big, vx: Math.cos(an) * k, vy: Math.sin(an) * k, turn: an, dur: ms, col: [1, 0.6, 0.3], a: 0.55, wait, air: 1 }); FX.boom(x1, y1, s, { wait: wait + ms }); return wait + ms; },
    flare(x, y) { const dur = r(4200, 6400), col = [1, 0.9, 0.68]; map.add({ k: 'glow', x, y, w: 3.4 * big, vx: 1.6, vy: 1.8, dur, col, a: 1, hold: 1, air: 1 }); map.add({ k: 'light', x, y, w: 62, vx: 1.6, vy: 1.8, dur, col, a: 1.15, hold: 1 }); for (let i = 0; i < 7; i++) FX.puff(x + i * 0.9, y + i, 0.9, { a: 0.2, wait: i * 480, dur: 1800, col: [0.32, 0.3, 0.28] }); },
    burn(x, y, s, dur) { if (fires.length > 46) fires.shift(); fires.push({ x, y, s, end: performance.now() + dur, next: 0 }); map.mark(x, y, s * 1.7, 0.6); }, // something goes on burning: a town, a wreck
    get fires() { return fires; },
    run(now, quality) { for (let i = fires.length - 1; i >= 0; i--) { const f = fires[i], left = (f.end - now) / 9000, k = Math.min(1, left); if (left <= 0) { fires.splice(i, 1); continue; } if (now < f.next) continue; f.next = now + r(150, 260) / quality;
        map.add({ k: 'fire', x: f.x + r(-0.5, 0.5) * f.s, y: f.y + r(-0.4, 0.4) * f.s, w: f.s * r(0.4, 0.75) * k * big, h: f.s * r(0.55, 0.95) * k * big, vy: -f.s * 0.7, vx: 0.6, grow: 0.3, dur: r(420, 760), col: FLAME, a: 0.85 }); FX.light(f.x, f.y, f.s * r(6, 8), 0.95 * k, r(260, 420)); if (R() < 0.42) FX.puff(f.x, f.y - f.s * 0.4, f.s * r(0.6, 1), { a: 0.4 * k, dur: r(4000, 8000), grow: 3.6 }); } },
    clean() { fires.length = 0; shake = 0; map.clean(); },
  };
  return FX;
};
