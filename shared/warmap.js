/* The war map's ground, drawn by the graphics card: a painted ground from tools/bake-map.js, country colour that is strongest at the border and fades inland, and the front line.
   Borders come from a small blurred picture of who holds what, so they are smooth, and sharp at any zoom.
   const m = WarMap(canvas); await m.ground('winter'); m.owners([[Path2D, 0], [Path2D, 1], [Path2D, 2]]); m.draw(cam, options)
   With a second, transparent canvas above the counters it also draws effects: m.add({ k: 'fire', x, y, w, dur, ... }) for something that lives and dies, m.mark(x, y, size, strength) for a scorch that stays. */
globalThis.WarMap = (el, air) => {
  'use strict';
  const W = 1400, H = 1331, gl = el.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('This browser has no WebGL 2');
  const VS = '#version 300 es\nin vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }', FS = `#version 300 es
precision highp float;
uniform sampler2D uG, uL, uO, uN, uF, uP, uW; uniform vec4 uTree; uniform int uMoves; uniform vec4 uMove[12]; uniform float uFar[12]; uniform vec2 uR; uniform float uD, uT, uTint, uGlow, uLift, uFocus; uniform vec3 uCam, uC[3], uE[3], uWar; out vec4 o;
const vec2 SZ = vec2(${W}., ${H}.);
vec3 own(vec2 w) { vec3 f = texture(uO, w / SZ).rgb; if (uMoves == 0) return f; float k = 1.; // who holds this ground. Where it has just been taken, the new owner spreads from the side they came in
  for (int i = 0; i < uMoves; i++) { vec2 d = w - uMove[i].xy; if (dot(d, d) < 1600.) k = min(k, smoothstep(6., -6., distance(w, uMove[i].zw) - uFar[i])); } return mix(texture(uP, w / SZ).rgb, f, k); }
vec3 top(vec3 f) { return f.r >= f.g && f.r >= f.b ? vec3(1, 0, 0) : f.g >= f.b ? vec3(0, 1, 0) : vec3(0, 0, 1); }
void main() {
  vec2 s = vec2(gl_FragCoord.x, uR.y - gl_FragCoord.y) / uD, w = (s - .5 * uR / uD) / uCam.z + uCam.xy, uv = w / SZ;
  vec3 g = texture(uG, uv, -.6).rgb; float fine = texture(uN, w / 11.).r, mid = texture(uN, w / 83.).b;
  g *= 1. + smoothstep(1.7, 3.6, uCam.z) * (fine - .5) * .4; // closer than the painting's own detail: grain, so it does not go soft
  vec2 wild = texture(uW, uv).rg, rag = vec2(texture(uN, w / 150.).b, texture(uN, w / 190. + .37).b) - .5; // the ground the rules count: forest and hills, with ragged edges
  float wood = smoothstep(.44, .56, wild.r + rag.x * .8), hill = smoothstep(.3, .75, wild.g + rag.y * .35);
  #define RIDGE(q) (1. - abs(2. * texture(uN, (q) / 260.).g - 1.) * 1.5 + .5 * texture(uN, (q) / 210.).b + .22 * texture(uN, (q) / 64.).b - .34 * abs(2. * texture(uN, (q) / 74.).g - 1.) - .13 * abs(2. * texture(uN, (q).yx / 31.).g - 1.))
  if (hill > .01) g *= 1. + hill * clamp((RIDGE(w + 1.) - RIDGE(w - 1.)) * 3.1, -.62, .5); // ridges, lit from the upper left like the counters
  g *= 1. - .5 * (1. - wood) * smoothstep(.44, .56, texture(uW, (w - 2.4) / SZ).r + rag.x * .8); // the shadow at the edge of a wood
  if (wood > .01) { float crown = texture(uN, w / 330.).r, lit = texture(uN, (w + .8) / 330.).r - texture(uN, (w - .8) / 330.).r, clump = texture(uN, w / 95.).b; g = mix(g, uTree.rgb * max(.12, .35 + .75 * crown + .7 * clump + 2.2 * lit), wood * .93 * (1. - smoothstep(uTree.a, uTree.a * 1.6, dot(g, vec3(.3, .59, .11))))); }
  g = pow(g, vec3(1. / uLift));
  float land = smoothstep(-.5, .5, (texture(uL, uv).r - .502) * 2.55 * uCam.z / 1.4);
  vec3 f = own(w), a = top(f), b = top(f * (1. - a)); float two = dot(f, b), dist = 400.;
  if (two > .006 && dot(a, b) < .5) { // world pixels to the nearest border, from how fast the lead of the first side over the second changes
    #define V(q) (dot(q, a - b) / max(dot(q, a + b), .004))
    const float e = 2.; vec2 d = vec2(V(own(w + vec2(e, 0))) - V(own(w - vec2(e, 0))), V(own(w + vec2(0, e))) - V(own(w - vec2(0, e)))) / (2. * e); dist = V(f) / max(length(d), .012); }
  vec3 ab = a + b, c = uC[0] * a.r + uC[1] * a.g + uC[2] * a.b, hot = uE[0] * a.r + uE[1] * a.g + uE[2] * a.b; float war = dot(uWar, vec3(ab.r * ab.g, ab.r * ab.b, ab.g * ab.b));
  if (war > .5) { float churn = texture(uN, w / 120.).b * .6 + texture(uN, w / 410.).r * .4, torn = smoothstep(26., 5., dist + 26. * (churn - .5)) * land; g = mix(g, g * vec3(.5, .43, .36) * (.45 + 1.1 * churn), .85 * torn); } // no man's land: earth torn up by a year of shelling
  float lum = dot(g, vec3(.3, .59, .11)), near = exp(-dist / 34.), t = uTint * (a.b > .5 ? .5 : 1.) * (.36 + .64 * near) * land;
  vec3 m = mix(g, c * (.22 + 1.7 * lum), t); float px = dist * uCam.z;
  if (war > .5) { // the front: a dark core, a band of each side's colour, and hatching behind it
    float hatch = smoothstep(.3, .46, abs(fract((w.x + w.y * (a.r > .5 ? 1. : -1.)) / 6.) - .5)) * smoothstep(17., 5., px) * .5;
    m = mix(m, hot, hatch * land); m += hot * uGlow * exp(-px / 17.) * land;
    m = mix(m, vec3(.025), .8 * (1. - smoothstep(5.6, 7.2, px)) * land); m = mix(m, hot * (.82 + .3 * fine), (1. - smoothstep(4., 5., px)) * land); m = mix(m, vec3(.02), (1. - smoothstep(.8, 1.8, px)) * land); }
  else m = mix(m, vec3(.05, .045, .04), .75 * (1. - smoothstep(.7, 1.8, px)) * land);
  float cloud = smoothstep(.5, .78, texture(uN, w / 900. + uT * vec2(.0011, .0005)).g + .16 * (texture(uN, w / 300. + uT * vec2(.0018, .0002)).g - .5)); m *= 1. - .26 * cloud;
  m += (1. - land) * .035 * (texture(uN, w / 60. + uT * vec2(.004, .002)).b * texture(uN, w / 47. - uT * vec2(.003, .001)).b * 4. - 1.) * (.3 + lum * 3.); // the sea moves a little
  for (int i = 0; i < uMoves; i++) { float r = distance(w, uMove[i].zw) - uFar[i]; m += hot * exp(-r * r / 60.) * smoothstep(1600., 500., dot(w - uMove[i].xy, w - uMove[i].xy)) * .55 * (1. - uFar[i] / 72.) * land; } // light runs with it
  float ed = min(min(w.x, SZ.x - w.x), min(w.y, SZ.y - w.y)); m = mix(vec3(.02, .026, .032), m, smoothstep(-3., 46., ed + 14. * (mid - .5)));
  m *= mix(1. - uFocus, 1. + .22 * uFocus, texture(uF, uv).r); // the eye goes to the front: the land far behind it is darker
  vec2 q = s * uD / uR - .5; o = vec4(m * (1. - .62 * dot(q, q)), 1.);
}`;
  const link = (gl, vs, fs) => { const P = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(P, h); } gl.linkProgram(P); gl.useProgram(P); return P; }, P = link(gl, VS, FS); const U = (n) => gl.getUniformLocation(P, n), u = {}; for (const n of ['uW', 'uTree', 'uP', 'uMoves', 'uMove', 'uFar', 'uG', 'uL', 'uO', 'uN', 'uF', 'uR', 'uD', 'uT', 'uTint', 'uGlow', 'uLift', 'uFocus', 'uCam', 'uC', 'uE', 'uWar']) u[n] = U(n);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const loc = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const UNITS = ['uG', 'uL', 'uO', 'uN', 'uF', 'uP', 'uW'], tex = {}; UNITS.forEach((n, i) => { tex[n] = gl.createTexture(); gl.uniform1i(u[n], i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 28, 34, 255])); });
  const put = (n, src, mip, wrap) => { gl.activeTexture(gl.TEXTURE0 + UNITS.indexOf(n)); gl.bindTexture(gl.TEXTURE_2D, tex[n]); if (src.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, src.w, src.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); if (mip) gl.generateMipmap(gl.TEXTURE_2D); };
  const NOISE = { data: new Uint8Array(256 * 256 * 4), w: 256, h: 256 };
  { const n = 256, d = NOISE.data, F = Skin.fbm; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = 255 * Math.min(1, Math.max(0, F(x / 2, y / 2, 128, 1, 2))); d[i + 1] = 255 * F(x / 51.2, y / 51.2, 5, 7, 5); d[i + 2] = 255 * F(x / 16, y / 16, 16, 13, 4); d[i + 3] = 255; } put('uN', NOISE, true, true); }

  /* ---- effects. Each is a square painted by the graphics card, with its place in map units, so it stays on the ground when the map moves. Colours come out ready-mixed: no alpha means light added on top. */
  const KINDS = { glow: 0, smoke: 1, fire: 2, mark: 3, light: 4, streak: 5, ring: 6 }, EV = `#version 300 es
in vec2 q; in vec4 a, b, c; uniform vec2 uR; uniform vec3 uCam; uniform float uD; out vec2 p, w; flat out vec4 k, col;
void main() { vec2 r = q * a.zw, s = vec2(cos(b.x), sin(b.x)); w = a.xy + vec2(r.x * s.x - r.y * s.y, r.x * s.y + r.y * s.x); gl_Position = vec4((w - uCam.xy) * uCam.z * uD / uR * vec2(2, -2), 0, 1); p = q; k = b; col = c; }`, EF = `#version 300 es
precision highp float; in vec2 p, w; flat in vec4 k, col; uniform sampler2D uN, uG; uniform float uLamp; out vec4 o;
void main() { float r = length(p), t = k.w; int kind = int(k.y + .5); vec2 u = p * .13 + vec2(k.z * 7.31, k.z * 3.17);
  if (kind == 0) o = vec4(col.rgb * col.a * uLamp * max(0., exp(-r * r * 5.) - .0068), 0);
  else if (kind == 1) { float n = texture(uN, u + t * vec2(.03, .06)).g * .6 + texture(uN, u * 2.6 - t * .05).g * .4, d = smoothstep(1., .05, r + (n - .5) * 2.6) * smoothstep(.25, .62, n) * smoothstep(1., .7, r) * col.a; o = vec4(col.rgb * (1.1 + 2.8 * (n - .5) - .5 * p.y - .3 * p.x) * d, d); }
  else if (kind == 2) { float n = texture(uN, u * 1.7 + vec2(0, t * .16)).g * .55 + texture(uN, u * 4.3 + vec2(t * .1, t * .3)).g * .45, h = (1.1 - 1.35 * t) - r * (.85 + .5 * t) + (n - .5) * 2.7, f = smoothstep(0., .62, h) * smoothstep(1., .55, r) * col.a; vec3 c = mix(vec3(.6, .08, .015), mix(vec3(1., .4, .08), vec3(1.15, .95, .7), smoothstep(.5, .95, h)), smoothstep(.03, .5, h)); o = vec4(c * f, f * .12); }
  else if (kind == 3) { float n = texture(uN, u * 1.9).g * .6 + texture(uN, u * 5.).g * .4, d = smoothstep(.95, .25, r + (n - .5) * 1.5) * col.a; o = vec4(col.rgb * d, d); }
  else if (kind == 4) { float f = max(0., 1. - r); vec3 g = texture(uG, w / vec2(${W}., ${H}.)).rgb; o = vec4((pow(g, vec3(.62)) * .95 + .015) * col.rgb * f * f * col.a * uLamp, 0); }
  else if (kind == 5) { float f = smoothstep(-1., .75, p.x) * smoothstep(1., .85, p.x) * exp(-p.y * p.y * 6.) * col.a; o = vec4(col.rgb * f + vec3(1., .95, .8) * pow(f, 3.) * .7, 0); }
  else { float f = smoothstep(.2, 0., abs(r - .78)) * col.a; o = vec4(col.rgb * f, f * .2); } }`;
  function painter(gl, unit) { const P = link(gl, EV, EF), vao = gl.createVertexArray(), U = (n) => gl.getUniformLocation(P, n), u = { R: U('uR'), Cam: U('uCam'), D: U('uD'), Lamp: U('uLamp') }; gl.uniform1i(U('uN'), unit); gl.uniform1i(U('uG'), 0); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const q = gl.getAttribLocation(P, 'q'); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
    const slots = ['a', 'b', 'c'].map((n) => gl.getAttribLocation(P, n)); slots.forEach((l) => { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null);
    return { begin(cam, w, h, dpr, lamp) { gl.useProgram(P); gl.uniform1f(u.Lamp, lamp); gl.bindVertexArray(vao); gl.uniform2f(u.R, w, h); gl.uniform1f(u.D, dpr); gl.uniform3f(u.Cam, cam.x, cam.y, cam.z); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }, squares(buf, n) { if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, buf); slots.forEach((l, i) => gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 48, i * 16)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }, end() { gl.disable(gl.BLEND); gl.bindVertexArray(null); } }; }
  const MOST = 4000, MARKS = 2200, live = [], data = [new Float32Array(MOST * 12), new Float32Array(MOST * 12)], marks = new Float32Array(MARKS * 12), top_ = air && air.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true }); let nMarks = 0, atMark = 0, fresh = false;
  const low = air && painter(gl, 3), high = top_ && painter(top_, 0), buf = air && [gl, top_, gl].map((x, i) => { const b = x.createBuffer(); x.bindBuffer(x.ARRAY_BUFFER, b); x.bufferData(x.ARRAY_BUFFER, i === 2 ? marks.byteLength : MOST * 48, x.DYNAMIC_DRAW); return b; });
  if (top_) { top_.bindTexture(top_.TEXTURE_2D, top_.createTexture()); top_.texImage2D(top_.TEXTURE_2D, 0, top_.RGBA, 256, 256, 0, top_.RGBA, top_.UNSIGNED_BYTE, NOISE.data); top_.generateMipmap(top_.TEXTURE_2D); }
  function effects(cam, w, h, dpr, now, lamp) { const n = [0, 0]; let j = 0; for (const p of live) if (now < p.t0 + p.dur) live[j++] = p; live.length = j; // what is over drops out, the rest keeps its order
    for (const lights of [true, false]) for (const p of live) { if ((p.k === 4) !== lights || now < p.t0) continue; const L = p.air ? 1 : 0, d = data[L]; if (n[L] >= MOST) continue; const t = (now - p.t0) / p.dur, s = (now - p.t0) / 1000, m = p.drag ? (1 - Math.exp(-p.drag * s)) / p.drag : s, g = 1 + (p.grow || 0) * (p.k === 1 ? Math.sqrt(t) : t), i = n[L]++ * 12;
      d[i] = p.x + p.vx * m; d[i + 1] = p.y + p.vy * m; d[i + 2] = p.w * g; d[i + 3] = (p.h || p.w) * g; d[i + 4] = p.turn + (p.spin || 0) * s; d[i + 5] = p.k; d[i + 6] = p.seed; d[i + 7] = t; d[i + 8] = p.col[0]; d[i + 9] = p.col[1]; d[i + 10] = p.col[2];
      d[i + 11] = p.a * (p.k === 1 ? Math.min(1, t * 9) * (1 - t) ** 1.25 : p.k === 2 ? 1 : p.k === 5 ? Math.min(1, t * 14, (1 - t) * 8) : p.hold ? Math.min(1, t * 12, (1 - t) * 3) * (0.82 + 0.18 * Math.sin(now / 47 + p.seed * 99)) : (1 - t) ** 2); }
    low.begin(cam, w, h, dpr, lamp); if (fresh) { gl.bindBuffer(gl.ARRAY_BUFFER, buf[2]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, marks, 0, nMarks * 12); fresh = false; } low.squares(buf[2], nMarks); if (n[0]) { gl.bindBuffer(gl.ARRAY_BUFFER, buf[0]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data[0], 0, n[0] * 12); low.squares(buf[0], n[0]); } low.end();
    if (air.width !== w || air.height !== h) { air.width = w; air.height = h; } top_.viewport(0, 0, w, h); top_.clearColor(0, 0, 0, 0); top_.clear(top_.COLOR_BUFFER_BIT); if (n[1]) { high.begin(cam, w, h, dpr, 0.45 + 0.55 * lamp); top_.bindBuffer(top_.ARRAY_BUFFER, buf[1]); top_.bufferSubData(top_.ARRAY_BUFFER, 0, data[1], 0, n[1] * 12); high.squares(buf[1], n[1]); high.end(); } }
  const load = async (name) => createImageBitmap(await (await fetch(`shared/ground/${name}.webp?v=3`)).blob()), max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  load('land').then((b) => put('uL', b));
  const mk = (k) => { const c = document.createElement('canvas'); c.width = Math.round(W / k); c.height = Math.round(H / k); return c.getContext('2d'); }, x = mk(2), y = mk(2), old = mk(2), SPREAD = 1100, f0 = mk(8), f1 = mk(8), COL = ['#f00', '#0f0', '#00f']; let run = [];
  return {
    small: null, // the ground at a third of its size, for a minimap
    live, add(p) { if (live.length >= MOST) return; p.k = KINDS[p.k]; p.t0 = (p.t0 || performance.now()) + (p.wait || 0); p.vx = p.vx || 0; p.vy = p.vy || 0; p.turn = p.turn || 0; p.seed = Math.random(); live.push(p); },
    mark(x, y, size, a, col = [0.012, 0.01, 0.009]) { marks.set([x, y, size, size, Math.random() * 6.28, 3, Math.random(), 0, ...col, a], atMark * 12); atMark = (atMark + 1) % MARKS; nMarks = Math.max(nMarks, atMark); if (!atMark) nMarks = MARKS; fresh = true; }, clean() { nMarks = atMark = 0; live.length = 0; },
    async ground(name) { this.want = name; let b = await load(name); if (this.want !== name) return; /* another one was chosen meanwhile */ const c = document.createElement('canvas'); c.width = 467; c.height = 444; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(b, 0, 0, 467, 444); this.small = c; if (b.width > max) { const k = mk(W / max); k.imageSmoothingQuality = 'high'; k.drawImage(b, 0, 0, k.canvas.width, k.canvas.height); put('uG', k.canvas, true); } else put('uG', b, true); b.close(); },
    wild(forest, hills) { const a = mk(4), b = mk(4); a.scale(0.25, 0.25); a.fillStyle = '#000'; a.fillRect(0, 0, W, H); a.fillStyle = '#f00'; a.fill(forest); a.fillStyle = '#0f0'; a.fill(hills); Skin.blur(b, a.canvas, 2.4); put('uW', b.canvas); }, // where the rules say there is forest, and hills
    front(path) { f0.setTransform(1, 0, 0, 1, 0, 0); f0.fillStyle = '#000'; f0.fillRect(0, 0, f0.canvas.width, f0.canvas.height); f0.scale(0.125, 0.125); f0.strokeStyle = '#f00'; f0.lineWidth = 230; f0.lineJoin = f0.lineCap = 'round'; f0.stroke(path); Skin.blur(f1, f0.canvas, 10); put('uF', f1.canvas); }, // where the war is, very roughly
    owners(list, moves = []) { const now = performance.now(); run = run.filter((q) => now - q.t < SPREAD); if (!run.length) { old.drawImage(y.canvas, 0, 0); put('uP', old.canvas); } for (const q of moves) if (run.length < 12) run.push({ ...q, t: now }); // moves: ground taken since the last call, { x, y: its middle, fx, fy: where they came in }
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, x.canvas.width, x.canvas.height); x.scale(0.5, 0.5); x.lineWidth = 64; x.lineJoin = 'round'; for (const [p, k] of list) { x.strokeStyle = COL[k]; x.stroke(p); } x.lineWidth = 1; for (const [p, k] of list) { x.fillStyle = x.strokeStyle = COL[k]; x.fill(p); x.stroke(p); } // the wide stroke reaches the shore where no cell does
      Skin.blur(y, x.canvas, 4.2); put('uO', y.canvas); },
    draw(cam, o) { const dpr = Math.min(2, devicePixelRatio || 1) * (o.res || 1), w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr); if (el.width !== w || el.height !== h) { el.width = w; el.height = h; } gl.viewport(0, 0, w, h); gl.useProgram(P);
      gl.uniform2f(u.uR, w, h); gl.uniform1f(u.uD, dpr); gl.uniform1f(u.uT, performance.now() / 1000); gl.uniform1f(u.uTint, o.tint); gl.uniform4fv(u.uTree, o.tree); gl.uniform1f(u.uGlow, o.glow || 0); gl.uniform1f(u.uLift, o.lift || 1); gl.uniform1f(u.uFocus, o.focus || 0); gl.uniform3f(u.uCam, cam.x, cam.y, cam.z); gl.uniform3fv(u.uC, o.fill.flat().map((v) => v / 255)); gl.uniform3fv(u.uE, o.line.flat().map((v) => v / 255)); gl.uniform3fv(u.uWar, o.war); const t = performance.now(), go = run.filter((q) => t - q.t < SPREAD); gl.uniform1i(u.uMoves, go.length); if (go.length) { gl.uniform4fv(u.uMove, go.flatMap((q) => [q.x, q.y, q.fx, q.fy])); gl.uniform1fv(u.uFar, go.map((q) => 72 * (1 - (1 - (t - q.t) / SPREAD) ** 1.7))); } gl.drawArrays(gl.TRIANGLES, 0, 3); if (air) effects(cam, w, h, dpr, performance.now(), o.lamp === undefined ? 1 : o.lamp); },
  };
};
