/* Paints the interface's metal in the browser. Every plate, frame, button and icon is a height map lit from the upper left, so its depth is shading and not drawn lines.
   Wear is always darker than the paint: no pale specks. */
globalThis.Skin = (() => {
  'use strict';
  const S = 2, cl = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); // S: picture pixels per CSS pixel
  const hash = (x, y, k) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k | 0, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y, p, k, py = p) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), m = (a) => ((a % p) + p) % p, my = (a) => ((a % py) + py) % py, a = hash(m(xi), my(yi), k), b = hash(m(xi + 1), my(yi), k), c = hash(m(xi), my(yi + 1), k), d = hash(m(xi + 1), my(yi + 1), k); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const fbm = (x, y, p, k, o) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y, p, k + i); n += a; x *= 2; y *= 2; p *= 2; a *= 0.5; } return s / n; }; // repeats every p cells
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; }, /* kept in ordinary memory: a reset of the graphics card would wipe it */ url = (c) => `url(${URL.createObjectURL(new Blob([Uint8Array.from(atob(c.toDataURL().split(',')[1]), (q) => q.charCodeAt(0))], { type: 'image/png' }))})`; // a short address, so style sheets stay small

  function lit(w, h, height, paint, gloss = 0.16) { // height in picture pixels; paint returns [r, g, b, alpha] or null
    const c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, Z = new Float32Array((w + 2) * (h + 2)), q = w + 2;
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) Z[(y + 1) * q + x + 1] = height(x, y);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y + 1) * q + x + 1, p = paint(x, y, Z[i]); if (!p || p[3] <= 0) continue;
      const nx = Z[i - 1] - Z[i + 1], ny = Z[i - q] - Z[i + q], nl = 1 / Math.sqrt(nx * nx + ny * ny + 4), sh = 0.36 + 0.64 * Math.max(0, (nx * -0.48 + ny * -0.66 + 1.16) * nl) / 0.58, sp = p[4] === 0 ? 0 : 255 * gloss * Math.max(0, (nx * -0.27 + ny * -0.371 + 1.778) * nl) ** 36, o = (y * w + x) * 4;
      d[o] = p[0] * sh + sp; d[o + 1] = p[1] * sh + sp; d[o + 2] = p[2] * sh + sp * 0.94; d[o + 3] = 255 * Math.min(1, p[3]); }
    g.putImageData(im, 0, 0); return c;
  }
  function scratches(n, count, seed) { const c = canvas(n, n), g = c.getContext('2d'); g.lineWidth = 1; for (let k = 0; k < count; k++) { const x = hash(k, 1, seed) * n, y = hash(k, 2, seed) * n, a = (hash(k, 3, seed) - 0.5) * (hash(k, 6, seed) < 0.7 ? 0.5 : 3), l = 12 + 70 * hash(k, 4, seed) ** 2; g.strokeStyle = `rgba(0,0,0,${0.25 + 0.6 * hash(k, 5, seed)})`; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } } return g.getImageData(0, 0, n, n).data; }

  /* A sheet of painted steel, repeating every 512 pixels. */
  function plate(o) { const n = 512, sc = scratches(n, o.scratches || 46, o.seed || 1), at = (x, y) => sc[(((y + n) % n) * n + ((x + n) % n)) * 4 + 3] / 255;
    return url(lit(n, n, (x, y) => fbm(x / 64, y / 64, 8, 3, 4) * 2.2 + fbm(x / 7.111, y / 7.111, 72, 9, 2) * 1.1 - at(x, y) * 0.9 + (o.brushed ? vn(x / 85.333, y / 2, 6, 21, 256) * 0.42 + vn(x / 32, y, 16, 22, 512) * 0.28 : 0),
      (x, y) => { const big = fbm(x / 170.667, y / 170.667, 3, 31, 5), fine = fbm(x / 4, y / 4, 128, 41, 2), stain = cl((fbm(x / 102.4, y / 102.4, 5, 51, 5) - 0.52) * 5, 0, 1), chip = o.chips ? cl((fbm(x / 25.6, y / 25.6, 20, 61, 5) - 0.665) * 40, 0, 1) : 0, v = (0.8 + 0.34 * big + 0.12 * (fine - 0.5)) * (1 - 0.3 * stain) * (1 - 0.22 * at(x, y)); const c = chip > 0 ? mix(o.base, o.chips, chip) : o.base; return [c[0] * v, c[1] * v, c[2] * v, 1, 0]; })); }

  /* A frame cut into nine by CSS. The inside is clear except for the shadow the rim throws. o: size, rim, cut (corner cut), screws, weld, base, worn */
  function frame(o) { const n = (o.size || 220) * S, R = o.rim * S, cut = (o.cut || 0) * S, bev = (o.bevel || 1.5) * S, sr = (o.screws || 0) * S, k = o.seed || 0;
    const dist = (x, y) => { const a = Math.min(x, n - 1 - x), b = Math.min(y, n - 1 - y); return Math.min(a, b, (a + b - cut) * 0.7071); };
    const sp = [0, 1, 2, 3].map((q) => { const m = R * 0.5 + cut * 0.42; return [q & 1 ? n - 1 - m : m, q & 2 ? n - 1 - m : m, hash(q, 5, k) * 3.1]; });
    const screw = (x, y) => { if (!sr) return 0; for (const [cx, cy, a] of sp) { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); if (r < sr) return Math.abs(dx * Math.sin(a) - dy * Math.cos(a)) < 0.9 ? -0.4 : 1.6 + 2.4 * Math.sqrt(1 - (r / sr) ** 2); if (r < sr + 1.6) return -1.3; } return 0; };
    const H = (x, y) => { const d = dist(x, y); if (d < 0 || d > R + 3) return 0; let z = d < bev ? d * 1.15 : d > R - bev ? Math.max(0, (R - d) * 1.15) : bev * 1.15; if (o.groove && Math.abs(d - R * o.groove) < 1.1) z -= 1.5;
      if (o.weld && d > R - 7 && d < R) { const s = Math.min(x, n - x) < Math.min(y, n - y) ? y : x, w = 1 - ((d - R + 3.5) / 3.5) ** 2; z = bev * 0.7 + Math.max(0, w) * (1.8 + 1.3 * Math.abs(Math.sin(s * 0.42 + fbm(x / 9, y / 9, 64, 2, 2) * 2.4))); }
      return z + screw(x, y) + fbm(x / 11, y / 11, 64, 5 + k, 3) * 1.1; };
    return url(lit(n, n, H, (x, y) => { const d = dist(x, y); if (d < 0) return null; if (d >= R) { const s = Math.min(x, y) <= Math.min(n - x, n - y) ? 1 : 0.45, a = 0.72 * s * Math.exp(-(d - R) / (o.shade || 9)); return a < 0.012 ? null : [0, 0, 0, a, 0]; }
      const v = 0.78 + 0.4 * fbm(x / 60, y / 60, 16, 11 + k, 4), dirt = cl((d - R + 5) / 5, 0, 1) * 0.35 + cl((3 - d) / 3, 0, 1) * 0.25, edge = cl(1 - Math.abs(d - bev) / 2, 0, 1) * cl(fbm(x / 14, y / 14, 40, 17 + k, 3) * 2.4 - 0.9, 0, 1), c = mix(sr && screw(x, y) ? o.screw || o.base : o.base, o.worn || o.base, edge * 0.7); return [c[0] * v * (1 - dirt), c[1] * v * (1 - dirt), c[2] * v * (1 - dirt), 1]; })); }

  /* A button (raised) or a well (sunk), cut into nine by CSS. */
  function key(o) { const w = 60 * S, h = 40 * S, b = (o.bevel || 2) * S, dist = (x, y) => Math.min(x, y, w - 1 - x, h - 1 - y), up = o.sunk ? -1 : 1, k = o.seed || 0;
    return url(lit(w, h, (x, y) => up * cl(dist(x, y) - 1, 0, b) * (o.steep || 1) + (o.sunk ? 0 : fbm(x / 9, y / 9, 32, 5 + k, 3) * 1.2), (x, y) => { const d = dist(x, y); if (d < 1) return [4, 5, 6, 1, 0]; const t = y / h, v = (o.sunk ? 1 : 1.14 - 0.3 * t) * (0.86 + 0.26 * fbm(x / 26, y / 26, 16, 7 + k, 3)) * (1 - 0.3 * cl((b + 1 - d) / b, 0, 1) * (o.sunk ? 0 : 1)); return [o.base[0] * v, o.base[1] * v, o.base[2] * v, o.alpha === undefined ? 1 : d < b + 1 ? 1 : o.alpha]; }, o.gloss)); }

  /* Icons: solid shapes on a 32 grid, stamped in metal. */
  const wheel = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 10${2 * r} 0 ${r} ${r} 0 10${-2 * r} 0z`, chev = (...ys) => ys.map((y) => `M6 ${y}l10-8 10 8v4.600l-10-8-10 8z`).join('');
  const gear = () => { let s = ''; for (let k = 0; k < 32; k++) { const a = (k / 32) * 2 * Math.PI, r = k % 4 < 2 ? 13.5 : 10; s += (k ? 'L' : 'M') + (16 + r * Math.cos(a)).toFixed(2) + ' ' + (16 + r * Math.sin(a)).toFixed(2); } return s + 'z' + wheel(16, 16, 4.6); };
  const ICON = {
    helmet: 'M3.5 19.500C3.5 10.8 9 5.5 16.5 5.500S28.5 11 28.8 19.200l-.4 2.300H23l-1 4.500h-3.800c-.6-3.3-2.4-5-5.4-5H5c-1 0-1.5-.5-1.5-1.500zM7.5 17h14.500v1.200H7.500z',
    // parts from back to front; the number is how light each is when cast as a figure (o.tone)
    soldier: [['M7.6 9.400c0-.7.5-1.2 1.2-1.200h2.400v8H8.800c-.7 0-1.2-.5-1.2-1.200z', 0.7], ['M10.9 16.800h4l-1.3 6-3.3 4.7-.7 1.5 1.9.9V31H6.300l-.2-1.900L9 23.500z', 0.78], ['M6.3 28.300l3.5.4 1.7 1.100V31H6.300z', 0.45], ['M13.2 16.800h4.400l3.2 5.7-.3 6 2.3 1.300V31h-5.200l-.1-2.6-.1-4.9-3.6-4.200z', 0.94], ['M17.4 28.200h3.200l2.3 1.500V31h-5.400z', 0.45],
      ['M10.9 10.200l2.2-.6 1.6 2.7 3.2-1.2.6 1.3-3.9 2-1.5-.3z', 0.8], ['M10.4 9.100l2.1-1h3.200l2.1 1.3.3 3.2-.8 4.600h-6.400l-.9-4.400z', 1], ['M10.7 15.700h6.700l-.2 1.300h-6.300z', 0.5], ['M12.9 4.800h4.500l-.2 1.9-1 1.500h-2.300l-1.1-1.500z', 0.85], ['M11.9 5.100c0-2.4 1.4-3.9 3.4-3.9 1.9 0 3.2 1.4 3.3 3.200l.8.500v.7h-7.500z', 1.08],
      ['M13.7 8.900l1.9-.3h4.700v-.9h2.600v.9h4.400v-.5h.9v.5h3.100v1.100h-6.400v.6H22l.7 2.7-1.3.3-1-2.900h-2.300l-2 1.100h-2.400z', 0.36], ['M14.7 10l2.1-.7 3 2.7 3.8-1.7.6 1.4-4.6 2.6-1.3-.1z', 1.02]],
    tank: [['M7.3 5.200h.5v7h-.5z', 0.35], ['M3 20.600h26.200l-.7 2.6-2.2 3c-.5.7-1.2 1-2 1H7.600c-.8 0-1.5-.3-2-1l-2.2-2.900z', 0.3], ...[7.2, 10.8, 14.4, 18, 21.6, 25].map((x) => [wheel(x, 24.4, 1.5), 0.72]), ['M2 18.900l1.6-2.500h20.800l6.2 2.1-.9 1.300H2.400z', 0.95], ['M2.6 19.700h6.500v2.700H4.300L3 21.900zM9.4 19.700h6.300v2.700H9.400zM16 19.700h6.300v2.700H16zM22.6 19.700h7l-.5 2.3-1.3.4h-5.200z', 0.84],
      ['M21.5 12.800h10.300V14H21.500z', 0.8], ['M25.5 12.400h2.500v2h-2.500z', 0.9], ['M3.9 12.900h2.400v2.600H4.300z', 0.6], ['M11.5 9.700h3.400l.7 1.500h-4.600z', 0.8], ['M14.2 8.800h4.400v.7h-4.400z', 0.4], ['M5.7 15.900l.5-3.2 2.7-1.500h8.600l4.9 2.2-.9 2.500z', 1.06]],
    kneel: [['M4.600 28l7.200-1.400 2.600 1.300-.4 3.100H4.600z', 0.7], ['M9.900 20.700h4.600l-.2 7.600-4.800 1.200-1-1.600z', 0.76], ['M12.400 20.900l7.600.8 1.700 2.300-8.200 1.700z', 0.94], ['M18.500 23l3.200.9-.2 4.700 2.400 1.200V31h-5.300z', 0.9], ['M18.400 28.600h3.200l2.300 1.200V31h-5.500z', 0.45]],
    prone: [['M1.200 28.300l8-2 3.600 1.300-.6 2.700-8 .7H1.400z', 0.72], ['M1.200 28.300l2.600-.6.5 3.300H1.400z', 0.45], ['M9 25.800l7.700-2.700 3.300 1.400-.6 4.200-8.700 2-2.600-1.800z', 1], ['M8.200 24.500l5-1.900 1.400 2.400-5.400 2.100z', 0.7], ['M18.700 23.200h4.700l-.3 2-1.200 1.500h-2.300z', 0.85], ['M18 23.300c0-2.300 1.500-3.700 3.400-3.700 1.900 0 3.200 1.400 3.300 3.100l.8.600v.7H18z', 1.08], ['M20.300 25.400h10.300v-.8h.8v2h-6.800l-.8 2.300-1.300-.3.300-1.900h-2.700z', 0.36], ['M16.600 26.300l3.600-.4 3.800-.4.300 1.500-4.500 2.200-3 .2z', 0.95]],
    run: [['M11 17l4.200.2-1.200 5.300-5.300 2.700-3.500 4.200-2-1.300 3.200-5.700 3.500-2.200z', 0.74], ['M5.200 26.900l-2.300 1.500 1.300 2.400 2.700-2.300z', 0.45], ['M13.200 17l4.400-.2 4.300 4.400.4 1.900-2 5.300 2.300 1.300V31h-5.200l-.1-2 1.300-5-4.600-2.600z', 0.94], ['M17.500 28.400h2.900l2.200 1.300V31h-5.100z', 0.45]],
    town: 'M3 28V14l6.500-3v17zM11 28V7l8.5-4v25zM21 28V13.500h8V28zM13 9.500h1.800v2.400H13zM16 9h1.800v2.400H16zM13 14h1.800v2.400H13zM16 14h1.800v2.400H16zM13 18.500h1.800v2.400H13zM16 18.500h1.800v2.400H16zM23 16h1.600v2H23zM25.6 16h1.600v2h-1.600zM23 20.500h1.600v2H23zM25.6 20.500h1.600v2h-1.600z',
    burst: 'M16 1.500l2.7 7.7 7-4.4-3.3 7.4 8.1.8-7.2 4.1 5.3 6.4-7.8-1.6.6 8.2-5.4-6.2-5.4 6.2.6-8.2-7.8 1.6 5.3-6.4-7.2-4.1 8.1-.8-3.3-7.4 7 4.400z',
    shell: 'M16 2c3.8 3.2 5.3 7.2 5.3 11.300v7.900H10.700v-7.900C10.7 9.2 12.2 5.2 16 2zM10 22.600h12v4.600c0 1.2-.9 2-2 2h-8c-1.1 0-2-.8-2-2z',
    truck: 'M2 8.500h16.500V20H2zM20 12h5.300l4.7 4.700V20H20zM21.8 13.800v2.900h4.700l-2.8-2.900z' + wheel(7.6, 23.8, 2.9) + wheel(24.4, 23.8, 2.9),
    hold: 'M16 2.500L27.5 6v9c0 7.3-4.7 12-11.5 14.500C9.2 27 4.5 22.3 4.5 15V6zM8 12.800v3.400h16v-3.400z', adv: 'M16 2.500l9.5 10.800h-5.700v8.900h-7.600v-8.900H6.500zM4 24.800h24v3.700H4z', back: 'M16 29.500L6.5 18.700h5.700V9.800h7.600v8.900h5.700zM4 3.500h24v3.700H4z', now: 'M18.5 1.500L6.5 18h7.200L11 30.5 25.5 12.600h-7.800L21.5 1.500z',
    rush: chev(13.5, 20.5, 27.5), halt: 'M10.8 2.800h10.400l8 8v10.400l-8 8H10.800l-8-8V10.800zM8.5 13.700v4.600h15v-4.600z', pin: 'M11.5 2.500h9v2.300l-1.4 1v7.400l4.4 3.700v2.700h-6.300v8l-1.2 2.4-1.2-2.400v-8H8.500v-2.700l4.4-3.700V5.800l-1.4-1z',
    half: 'M3.5 7h11.300v18H3.500zM17.2 7h11.300v18H17.200zM19.6 9.400v13.200h6.500V9.400z', free: 'M12.5 4v6.200h6.300c5.2 0 9.2 3.7 9.2 8.900S24 28 18.8 28H10v-4.700h8.800c2.6 0 4.4-1.7 4.4-4.200s-1.8-4.2-4.4-4.200h-6.300V21L3 12.500z',
    battle: 'M3 3l4 .6L25 21.800l1.9-1.9 1.9 1.9-2.8 2.8 3.3 3.3-1.6 1.6-3.3-3.3-2.8 2.8-1.9-1.9 1.9-1.900L3.6 7zM29 3l-4 .6-7.7 7.9 2.7 2.700L28.4 7zM12.7 16.800L7 21.800l-1.9-1.9-1.9 1.900L6 24.600l-3.3 3.3 1.6 1.6 3.3-3.3 2.8 2.8 1.9-1.9-1.9-1.9 5-5.100z',
    cut: 'M3.5 11h9v3.400H7v3.200h5.500V21h-9zM19.5 11h9v10h-9v-3.400H25v-3.200h-5.500zM14.2 3.500h3.600L16 10zM14.2 28.500h3.600L16 22z', hour: 'M7.5 3h17v3.800c0 4-3.2 6.5-5.8 9.2 2.6 2.7 5.8 5.2 5.8 9.200V29h-17v-3.800c0-4 3.2-6.5 5.8-9.2-2.6-2.7-5.8-5.2-5.8-9.200zM11 6.200c.4 2 2.6 3.9 5 6.2 2.4-2.3 4.6-4.2 5-6.200z',
    ring: wheel(16, 16, 13.5) + wheel(16, 16, 9.6) + wheel(16, 16, 4), tired: 'M4 5h6.200v22H4zM12.9 12h6.200v15h-6.200zM21.8 20H28v7h-6.200z', gap: 'M2 12.500h9.500v7H2zM20.5 12.500H30v7h-9.500zM14.6 3h2.800v8h-2.800zM14.6 21h2.800v8h-2.800z', down: 'M16 29.500L6.5 18.700h5.700V3h7.600v15.700h5.700z',
    gear: gear(), keys: 'M2 8h28v16H2zM5 11v2.600h2.600V11zM10 11v2.600h2.600V11zM15 11v2.600h2.600V11zM20 11v2.600h2.600V11zM25 11v2.600h2.200V11zM7 18.400V21h18v-2.600z', flag: 'M5.5 2.500h2.800v27H5.500zM10 4h17.500l-4.6 6 4.6 6H10z', play: 'M8 4l19 12L8 28z', pause: 'M7 4h6.600v24H7zM18.4 4H25v24h-6.600z', fast: 'M4 6l11 10L4 26zM17 6l11 10-11 10z',
  };
  { const upper = (dx, dy) => ICON.soldier.filter((p, i) => i === 0 || i > 4).map(([d, t]) => [d.replace(/^M([\d.]+) ([\d.]+)/, (_, x, y) => `M${+x + dx} ${+y + dy}`), t]), low = ICON.soldier; ICON.kneel.push(...upper(0, 4.4)); ICON.run.push(...upper(0.8, 0.5)); console.assert(low.length > 8, 'the soldier has changed: kneel and run take their upper body from it'); } // the same man on one knee, and running
  const cache = {};
  function stamp(name, base, px, o = {}) { // the shape as a small piece of cast metal; a shape in parts is laid down part by part, so arms and guns stand out from what is behind them
    const key = [name, base, px, o.deep, o.tone].join(); if (cache[key]) return cache[key]; const n = Math.round(px * S * 1.5), out = canvas(n, n), z = out.getContext('2d'), I = ICON[name], hard = Array.isArray(I) ? 70 : 26;
    for (const [d, tone] of Array.isArray(I) ? I : [[I, 1]]) { const a = canvas(n, n), g = a.getContext('2d'); g.scale(n / 32, n / 32); g.fill(new Path2D(d), 'evenodd');
      const b = canvas(n, n), q = b.getContext('2d'); q.filter = `blur(${n / hard}px)`; q.drawImage(a, 0, 0); const A = g.getImageData(0, 0, n, n).data, B = q.getImageData(0, 0, n, n).data, D = (o.deep || 1) * n / 13 * (hard > 26 ? 0.5 : 1), l = o.tone ? tone : 1;
      const m = lit(n, n, (x, y) => (x < 0 || y < 0 || x >= n || y >= n ? 0 : B[(y * n + x) * 4 + 3] / 255 * D + fbm(x / 6, y / 6, 64, 3, 2) * 0.7), (x, y) => { const al = A[(y * n + x) * 4 + 3] / 255; if (!al) return null; const v = l * (1.12 - 0.3 * y / n) * (0.86 + 0.28 * fbm(x / 20, y / 20, 32, 8, 3)); return [base[0] * v, base[1] * v, base[2] * v, al]; }, 0.3);
      z.shadowColor = 'rgba(0,0,0,.95)'; z.shadowBlur = n / (hard > 26 ? 44 : 24); z.shadowOffsetY = n / (hard > 26 ? 70 : 32); z.drawImage(m, 0, 0); }
    return (cache[key] = out); }
  const icon = (name, base, px = 26, o) => { const c = stamp(name, base, px, o); return (c.url = c.url || url(c)); };

  /* A flag as a piece of cloth: stripes from the top, or a plain field. */
  function flag(rows, w, h) { const W = w * S, H = h * S, wave = (x, y) => Math.sin(x / W * 9 + y / H * 1.3) * 5 * (0.3 + x / W) + Math.sin(x / W * 17 - y / H * 2) * 1.6 + fbm(x / 60, y / 60, 16, 2, 3) * 7; return url(lit(W, H, wave, (x, y) => { const c = rows[Math.min(rows.length - 1, Math.floor((y + 3 * Math.sin(x / W * 8)) / H * rows.length + 0.0001))] || rows[0], v = 0.8 + 0.28 * fbm(x / 40, y / 40, 16, 12, 4) - 0.12 * (fbm(x / 3, y / 3, 200, 19, 1)); return [c[0] * v, c[1] * v, c[2] * v, 1, 0]; })); }
  return { S, plate, frame, key, icon, stamp, flag, lit, fbm, canvas, url, ICON };
})();
