/* The war: the map's cells, the rules and the computer commanders. Nothing here draws or makes a sound, so it also runs without a browser.
   The rules know nothing about this theatre: they take cells with neighbours, countries, a list of who is at war with whom, and divisions. War.check() plays them on random invented states to prove it.

   The rules a player needs:
   1. Two divisions fight at full strength from each side of a cell, a third at half. Every further side adds room, and 25% on top.
   2. Standing still digs a division in: up to 75% stronger after four days. Moving and attacking undo it, and a division that is attacking defends 30% worse.
   3. Battles wear out readiness. A defender with none left is thrown back, and is lost if there is nowhere to go. It comes back in days, twice as fast behind the line.
   4. Divisions with no way back to a depot wither, and surrender when their readiness is gone.
   5. A barrage takes 25 readiness and most of the digging-in from everyone in one cell, and pins them there for a day. */
globalThis.War = (() => {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), PER = 12, DT = 1 / PER, STACK = 3, SIDES = [0, 1, 1.25, 1.5, 1.75], RANK = [1, 1, 0.5], TIRED = 25, SHELLS = 6;
  let rnd = Math.random, G = null; const W = { on() {} }; // W.on(kind, facts): everything a screen may want to show
  const seeded = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /* ---------------------------------------------------------------- the map: small cells laid over the theatre, made once */
  const BASE = TH.base(), MW = TH.W, MH = TH.H, SP = 46, RH = SP * 0.866, CTAG = ['', 'UA', 'RU', 'BY', 'N'];
  const h2 = (a, b) => { let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const seedAt = (r, c) => [(c + (r & 1 ? 0.5 : 0)) * SP + (h2(r, c) - 0.5) * SP * 0.5, r * RH + (h2(c, r + 99) - 0.5) * SP * 0.5];
  const DIRS = [[[0, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0]], [[0, 1], [1, 1], [1, 0], [0, -1], [-1, 0], [-1, 1]]]; // E SE SW W NW NE, for even rows and for odd
  const C = [], GRID = {};
  for (let r = 0; r * RH < MH + RH; r++) for (let c = 0; c * SP < MW + SP; c++) {
    const [x, y] = seedAt(r, c); if (x < 2 || y < 2 || x >= MW - 2 || y >= MH - 2) continue;
    const k = BASE.country[Math.round(y) * MW + Math.round(x)]; if (!k) continue;
    GRID[r + ',' + c] = C.length; C.push({ i: C.length, r, c, x, y, tag0: CTAG[k], nb: [], e: [], riv: [], poly: [], city: null, terr: 'plain', h: BASE.h[Math.round(y) * MW + Math.round(x)] });
  }
  const cross = (a, b, c, d) => { const o = (p, q, s) => (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  const RIV = []; for (const rv of TH.rivers) for (let k = 0; k + 3 < rv.p.length; k += 2) RIV.push([[TH.x(rv.p[k]), TH.y(rv.p[k + 1])], [TH.x(rv.p[k + 2]), TH.y(rv.p[k + 3])]]);
  for (const cell of C) { // a cell's shape comes from its six grid neighbours, so two neighbours always share an edge exactly
    const P = DIRS[cell.r & 1].map((d) => seedAt(cell.r + d[0], cell.c + d[1]));
    for (let k = 0; k < 6; k++) { const a = P[k], b = P[(k + 1) % 6]; cell.poly.push([(cell.x + a[0] + b[0]) / 3, (cell.y + a[1] + b[1]) / 3]); }
    DIRS[cell.r & 1].forEach((d, k) => { const j = GRID[(cell.r + d[0]) + ',' + (cell.c + d[1])]; if (j === undefined) return;
      cell.nb.push(j); cell.e.push([cell.poly[(k + 5) % 6], cell.poly[k]]); cell.riv.push(RIV.some((s) => cross([cell.x, cell.y], [C[j].x, C[j].y], s[0], s[1]))); });
  }
  { const hs = C.map((c) => c.h).sort((a, b) => a - b), cut = hs[Math.floor(hs.length * 0.88)], PY = 111 / TH.kmPerPx;
    for (const c of C) { const lat = TH.bbox.lat1 - c.y / PY; if (c.h > cut) c.terr = 'hills'; else if (lat > 49.5 && h2(c.r >> 1, (c.c >> 1) + 31) > 0.52) c.terr = 'forest'; }
    for (const n of TH.nodes) { let b = -1, bd = 1e9; for (const c of C) { const d = (c.x - n.x) ** 2 + (c.y - n.y) ** 2; if (d < bd) { bd = d; b = c.i; } }
      if (b >= 0 && (!C[b].city || n.big)) { C[b].city = { name: n.name, big: !!n.big, src: !!n.src, cap: !!n.cap, node: n.i }; C[b].terr = n.big ? 'city' : 'town'; n.cell = b; } } }
  const cellAt = (wx, wy) => { let b = -1, bd = SP * SP; for (const c of C) { const d = (c.x - wx) ** 2 + (c.y - wy) ** 2; if (d < bd) { bd = d; b = c.i; } } return b; };
  const gdist = (a, b) => Math.hypot(C[a].x - C[b].x, C[a].y - C[b].y) / SP;
  const near = (n) => { let b = '', bd = 1e9; for (const c of C) if (c.city) { const d = gdist(n, c.i); if (d < bd) { bd = d; b = c.city.name; } } return b; };

  /* ---------------------------------------------------------------- rules */
  const TYPE = { inf: { n: 'Infantry', atk: 1, def: 1.3, sp: 1 }, arm: { n: 'Armour', atk: 2.2, def: 1, sp: 2.4 } }; // sp: cells a day
  const TERR = { plain: { n: 'Open ground', d: 1, m: 1 }, forest: { n: 'Forest', d: 1.3, m: 1.5 }, hills: { n: 'Hills', d: 1.3, m: 1.5 }, town: { n: 'Town', d: 1.3, m: 1 }, city: { n: 'City', d: 1.7, m: 1 } };
  const META = { UA: ['Ukraine', [84, 122, 188]], RU: ['Russia', [170, 80, 50]], BY: ['Belarus', [120, 132, 92]], N: ['a neutral state', [118, 114, 104]], BL: ['the Blue Republic', [84, 122, 188]], RD: ['the Red Union', [170, 80, 50]], GR: ['the Green League', [98, 140, 84]] };
  const NAME = (t) => META[t][0], ord = (k) => k + (k % 100 > 10 && k % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][k % 10] || 'th'), divs = (n) => n + (n === 1 ? ' division' : ' divisions');
  const hostile = (a, b) => !!G.war[a + '|' + b], passable = (side, n) => G.own[n] === side || hostile(side, G.own[n]);
  const foesIn = (n, side) => G.at[n].filter((u) => !u.retreat && hostile(u.side, side)), friendsIn = (n, side) => G.at[n].reduce((q, u) => q + (u.side === side), 0);
  const near2 = (n, side) => C[n].nb.some((j) => G.at[j].some((u) => !u.retreat && hostile(u.side, side))); // an enemy division stands next to this cell
  function say(t, side) { G.diary.unshift({ d: G.day, t, side }); if (G.diary.length > 60) G.diary.pop(); }
  const OPS = [['Iron', 'Black', 'Silent', 'Northern', 'Broken', 'Copper', 'Grey', 'Distant', 'Burning', 'Hollow', 'Frozen', 'Crooked'], ['Anvil', 'Lantern', 'Orchard', 'Gate', 'Sparrow', 'Furnace', 'Meridian', 'Harbour', 'Bell', 'Ferry', 'Ploughshare', 'Granite']];
  const newOp = () => ({ name: 'Operation ' + OPS.map((l) => l[Math.floor(Math.random() * l.length)]).join(' '), day: G.day, k: G.sides[G.me].killed, l: G.sides[G.me].lost, cells: 0 }); // Math.random, not rnd: a name must not change the war

  function newGame(scn, me, seed, auto) {
    rnd = seeded(seed);
    G = { t: 0, day: 0, scn, me, auto: !!auto, own: [], sides: {}, war: {}, units: [], armies: [], at: C.map(() => []), diary: [], battles: {}, strikes: [], breach: [], shock: {}, won: {}, front: {}, fed: {}, vp0: {}, edge: {}, died: {}, over: null, dirty: true, uid: 0 };
    const side = (tag, o) => (G.sides[tag] = Object.assign({ tag, ai: auto || tag !== me, bold: rnd(), q: 1, src: [], lost: 0, killed: 0, men: 0, pris: 0, n: { inf: 0, arm: 0 }, spawn: 12, next: 12, alive: true, shells: 4 }, o));
    const atWar = (a, b) => { G.war[a + '|' + b] = G.war[b + '|' + a] = 1; };
    if (scn === 'ua') {
      for (const c of C) { const p = TH.provAt(c.x, c.y); G.own[c.i] = p >= 0 ? TH.nodes[p].c : c.tag0; }
      for (const k of ['25,7', '25,8']) G.own[GRID[k]] = 'RU'; // the south bank opposite Kherson: the nearest town is Ukrainian, but the front there is the Dnipro
      side('UA', { q: 1.38, spawn: 9 }); side('RU', { q: 1, spawn: 8 }); atWar('UA', 'RU');
    } else { // invented states on the same land: random borders, random wars
      const tags = ['BL', 'RD', 'GR']; let caps, tries = 0; do { G.own = []; caps = []; let guard = 0; // rolled again until the two enemies share a border worth a front
      while (caps.length < 3 && guard++ < 4000) { const c = C[Math.floor(rnd() * C.length)]; if (caps.every((k) => gdist(k, c.i) > 9)) caps.push(c.i); }
      let q = caps.map((c, k) => { G.own[c] = tags[k]; return c; });
      while (q.length) { const nq = []; for (const i of q) for (const j of C[i].nb) if (G.own[j] === undefined && rnd() < 0.8) { G.own[j] = G.own[i]; nq.push(j); } else if (G.own[j] === undefined) nq.push(i); q = [...new Set(nq)]; }
      for (const c of C) if (G.own[c.i] === undefined) G.own[c.i] = 'GR'; } while (++tries < 60 && C.filter((c) => G.own[c.i] === 'BL' && c.nb.some((j) => G.own[j] === 'RD')).length < 4);
      tags.forEach((t, k) => side(t, { q: 0.95 + rnd() * 0.25, spawn: 8 + Math.floor(rnd() * 5), src: [caps[k]] }));
      atWar('BL', 'RD'); if (rnd() < 0.5) atWar('GR', 'RD'); if (rnd() < 0.3) atWar('GR', 'BL');
    }
    for (const c of C) { const s = G.sides[G.own[c.i]]; if (s && c.city && (c.city.big || (scn === 'ua' && c.city.src)) && !s.src.includes(c.i)) s.src.push(c.i); } // every big city a country starts with is a depot
    G.own0 = G.own.slice(); fronts();
    for (const tag in G.sides) { // an army for each third of the front: one division on every front cell and some to spare, armour behind
      const s = G.sides[tag], F = G.front[tag]; if (!F.length) continue;
      const cx = s.src.length ? C[s.src[0]].x : 0, cy = s.src.length ? C[s.src[0]].y : 0, ang = F.map((c) => [Math.atan2(C[c].y - cy, C[c].x - cx), c]).sort((a, b) => a[0] - b[0]);
      let gap = 0, gi = 0; ang.forEach((a, k) => { const d = (ang[(k + 1) % ang.length][0] - a[0] + 2 * Math.PI) % (2 * Math.PI); if (d > gap) { gap = d; gi = k + 1; } });
      const ordF = ang.slice(gi).concat(ang.slice(0, gi)).map((a) => a[1]), na = F.length > 18 ? 3 : F.length > 8 ? 2 : 1;
      for (let k = 0; k < na; k++) { const part = ordF.slice(Math.floor(k * ordF.length / na), Math.floor((k + 1) * ordF.length / na)), a = { id: G.armies.length, side: tag, name: ord(k + 1) + ' Army', order: 'hold', obj: -1, since: 0, tgt: -1, odds: 0, ready: 0, coming: 0, bad: {}, wait: 0, note: '', think: 4 + rnd() * 10, ax: 0, ay: 0, front: part, took: 0, push: 0, op: null };
        a.ax = part.reduce((q, c) => q + C[c].x, 0) / part.length; a.ay = part.reduce((q, c) => q + C[c].y, 0) / part.length; G.armies.push(a);
        const mult = scn === 'ua' ? (tag === 'RU' ? 1.3 : 1.2) : 1.1 + rnd() * 0.3, nInf = Math.round(part.length * mult), nArm = Math.max(2, Math.round(part.length * (scn === 'ua' && tag === 'RU' ? 0.2 : 0.17)));
        const put = (type, cell) => { const spots = [cell, ...C[cell].nb.filter((j) => G.own[j] === tag)].filter((j) => friendsIn(j, tag) < STACK); spawn(tag, type, spots.length ? spots[0] : cell, a.id, type === 'inf' ? 1 : 0); };
        for (let n = 0; n < nInf; n++) put('inf', part[n < part.length ? n : Math.floor(rnd() * part.length)]);
        for (let n = 0; n < nArm; n++) { const f = part[Math.floor((n + 0.5) / nArm * part.length)], back = C[f].nb.filter((j) => G.own[j] === tag && !F.includes(j)); put('arm', back.length ? back[Math.floor(rnd() * back.length)] : f); } }
    }
    supply(); for (const tag in G.sides) G.vp0[tag] = vp(tag);
    say(scn === 'ua' ? 'The holiday truces ended on 8 January.' : `War: ${Object.keys(G.war).filter((k) => k.split('|')[0] < k.split('|')[1]).map((k) => k.split('|').map(NAME).join(' against ')).join('; ')}.`);
    return G;
  }
  function spawn(side, type, cell, army, dig) { const s = G.sides[side], u = { id: G.uid++, side, type, army, at: cell, str: 100, org: 100, path: [], prog: 0, vel: 0, dig, hand: false, idle: 0, pin: false, rest: false, goal: -1, fight: -1, retreat: false, strike: null, fed: true, stun: 0, spent: 0, dead: false, name: ord(++s.n[type]) + (type === 'inf' ? ' Infantry' : ' Armoured') }; G.units.push(u); G.at[cell].push(u); return u; }
  const vp = (tag) => C.reduce((q, c) => q + (c.city && G.own[c.i] === tag ? (c.city.big ? 3 : 1) : 0), 0);
  function fronts() { for (const tag in G.sides) G.front[tag] = []; for (const c of C) { const o = G.own[c.i]; if (G.front[o] && c.nb.some((j) => hostile(o, G.own[j]))) G.front[o].push(c.i); } }

  /* ---- supply: a cell joined through its own side's ground to one of its depots is fed. Nothing in between: a division is fed or it is cut off. */
  function supply() {
    for (const tag in G.sides) { const s = G.sides[tag], fed = new Uint8Array(C.length); let q = s.src.filter((c) => G.own[c] === tag); q.forEach((c) => (fed[c] = 1));
      while (q.length) { const nq = []; for (const i of q) for (const j of C[i].nb) if (!fed[j] && G.own[j] === tag) { fed[j] = 1; nq.push(j); } q = nq; } G.fed[tag] = fed; }
    const cut = {}; for (const u of G.units) { const was = u.fed; u.fed = !!G.fed[u.side][u.at] || (u.retreat && was); if (was && !u.fed) (cut[u.side] = cut[u.side] || []).push(u); }
    for (const tag in cut) { const L = cut[tag], at = L[0].at, all = G.units.filter((u) => u.side === tag && !u.fed).length; if (L.length < 2 && all > L.length) continue; say(`${divs(all)} of ${NAME(tag)} ${all === 1 ? 'is' : 'are'} cut off near ${near(at)}.`, tag === G.me ? 'x' : G.me); W.on('pocket', { side: tag, n: at, count: all }); }
  }

  /* ---- fighting */
  function atkOf(u, at, n) { const j = C[at].nb.indexOf(n); return TYPE[u.type].atk * G.sides[u.side].q * u.str / 100 * (0.4 + 0.006 * u.org) * (u.fed ? 1 : 0.4) * (u.type === 'arm' && TERR[C[n].terr].d > 1 ? 0.5 : 1) * (j >= 0 && C[at].riv[j] ? 0.6 : 1); }
  function defOf(u) { return TYPE[u.type].def * G.sides[u.side].q * u.str / 100 * (0.5 + 0.005 * u.org) * (u.fed ? 1 : 0.5) * TERR[C[u.at].terr].d * (u.fight >= 0 ? 0.7 : 1 + 0.75 * u.dig); }
  function odds(n, list, on) { // list: [division, the cell it attacks from]
    const from = {}; for (const [u, at] of list) (from[at] = from[at] || []).push(atkOf(u, at, n));
    const k = Object.keys(from), defs = on || (list.length ? foesIn(n, list[0][0].side) : []); let A = 0; for (const s of k) from[s].sort((a, b) => b - a).forEach((v, i) => (A += v * (RANK[i] || 0.25)));
    A *= SIDES[Math.min(4, k.length)]; const D = defs.reduce((q, u) => q + defOf(u), 0); return { r: D > 0 ? A / D : 9.9, A, D, sides: k.length, from: k.map(Number), defs }; }
  const KD = 15, KA = 11; // readiness a day at even odds: the defender's loss, the attacker's loss
  function play(n, list) { // the battle fought out ahead of time on copies: who gives out first, after how many days, and with how much readiness left. It counts the one fresh division the computer would send (help)
    let A = list.map(([u, at]) => [{ ...u }, at]).filter(([u]) => u.org >= TIRED), D = foesIn(n, list[0][0].side).map((u) => ({ ...u })), t = 0; const dt = 0.25, left = (L) => L.reduce((q, u) => q + u.org, 0) / L.length;
    const foe = D.length && D[0].side, r0 = D.length ? odds(n, A, D).r : 0, help = (foe && (G.units.find((v) => !v.dead && v.up && v.goal === n && v.side === foe) || (G.sides[foe].ai && !Object.values(G.battles).some((b) => b.n === n && b.relief) && r0 >= 1 && r0 <= 2 && relief(n, foe)))) || null; let eta = help ? 0.25 + gdist(help.at, n) / (TYPE[help.type].sp * 1.6) : 99;
    while (A.length && D.length && t < 15) { if (t >= eta) { eta = 99; if (D.length >= STACK) D.sort((x, y) => y.org - x.org).pop(); D.push({ ...help, at: n, dig: 0, fight: -1 }); } const r = clamp(odds(n, A, D).r, 0.2, 5), was = left(A.map((x) => x[0])); t += dt; for (const d of D) { d.org -= KD * r * dt; d.str -= 2 * Math.min(r, 3) * dt; } for (const [a] of A) { a.org -= KA / r * dt; a.str -= 2 / Math.max(r, 0.4) * dt; } D = D.filter((d) => d.org > 0 && d.str > 5); if (!D.length) return { win: true, d: t, a: 99, left: was, grade: was < 70 ? 1 : 2, help }; A = A.filter(([a]) => a.org >= TIRED && a.str > 5); }
    return { win: !D.length, d: D.length ? 99 : 0, a: t, left: D.length ? left(D) : 100, grade: D.length ? 0 : 2, help }; } // measured over a year of war: grade 2 wins 80 to 98 in 100 such attacks, depending on the side; 1: about 60
  const men = (u, n) => { u.str -= n; G.sides[u.side].men += n * 100; }; // a point of strength is a hundred men
  function destroy(u, why, by) { if (u.dead) return; u.dead = true; const s = G.sides[u.side]; s.lost++; s.pris += Math.max(0, u.str) * 100; G.died[why] = (G.died[why] || 0) + 1; if (by && G.sides[by]) G.sides[by].killed++; G.at[u.at].splice(G.at[u.at].indexOf(u), 1); W.on('dead', { u, n: u.at, why, by }); if (why !== 'surrendered') say(`${NAME(u.side)}: the ${u.name} is ${why} near ${near(u.at)}.`, u.side); }
  function setPath(u, p) { if (!p || !p.length) { u.path = []; u.prog = u.vel = 0; return; } if (u.path[0] !== p[0]) u.prog = u.vel = 0; u.path = p; }
  const stop = (u) => { setPath(u, []); u.fight = -1; u.strike = null; }, fit = (u) => u.org >= TIRED && G.day >= u.spent; // fit to attack: not worn out, and rested since its last attack failed
  function back(u, from) { // the best cell behind: its own side's, fed, as far from the attack as it can get
    const o = C[u.at].nb.filter((j) => G.own[j] === u.side && !foesIn(j, u.side).length && friendsIn(j, u.side) < STACK + 1);
    return o.sort((a, b) => (G.fed[u.side][b] - G.fed[u.side][a]) * 4 + Math.min(...from.map((f) => gdist(b, f))) - Math.min(...from.map((f) => gdist(a, f))) + (near2(a, u.side) - near2(b, u.side)) * 0.6)[0]; }
  function broken(u, from, by) { const to = back(u, from); if (to === undefined) return destroy(u, 'encircled and destroyed', by); // nowhere to go: it is finished
    men(u, Math.min(8, u.str - 1)); u.retreat = true; u.fight = -1; u.strike = null; u.hand = u.pin = false; u.goal = -1; u.org = 8; u.dig = 0; u.path = [to]; u.prog = 0; W.on('broken', { u, n: u.at, to, by }); }
  function capture(n, u, from) { const side = u.side, old = G.own[n];
    for (const v of G.at[n].slice()) if (hostile(v.side, side)) { men(v, Math.min(15, v.str)); if (v.str <= 5) destroy(v, 'overrun', side); else broken(v, [from], side); } // caught while falling back: mauled and driven on
    G.own[n] = side; G.dirty = true; G.breach.push({ n, by: side, from: old, d: G.day }); const a = G.armies[u.army]; if (a) { a.took = G.day; if (a.op) a.op.cells++; }
    for (const j of C[n].nb) if (G.own[j] === old) G.shock[j] = G.day + 2; // the computer on the losing side needs two days to send anyone into the gap
    W.on('take', { n, by: side, from: old, u, was: from }); if (C[n].city) say(`${C[n].city.name} falls to ${NAME(side)}.`, side); }
  function reach(side) { const d = new Int8Array(C.length).fill(-1); let q = []; for (const c of C) if (G.own[c.i] === side) { d[c.i] = 0; q.push(c.i); } for (let k = 1; k <= 3; k++) { const nq = []; for (const i of q) for (const j of C[i].nb) if (d[j] < 0) { d[j] = k; nq.push(j); } q = nq; } return d; } // guns reach three cells past your own ground
  function barrage(side, n) { const s = G.sides[side], foes = n >= 0 ? foesIn(n, side) : []; if (s.shells < 1 || !foes.length || reach(side)[n] < 0) return false;
    s.shells--; for (const u of foes) { u.org = Math.max(3, u.org - 25); u.dig = Math.max(0, u.dig - 0.6); u.stun = G.day + 1; u.fight = -1; u.vel = 0; men(u, Math.min(3, u.str - 1)); } W.on('barrage', { n, side, foes }); return true; }
  function speed(u, n) { const j = C[u.at].nb.indexOf(n), mine = G.own[n] === u.side, zoc = !u.retreat && !mine && near2(u.at, u.side) && near2(n, u.side);
    return TYPE[u.type].sp * (u.up && free(u) ? 1.6 : 1) / TERR[C[n].terr].m * (C[u.at].riv[j] ? 0.6 : 1) * (mine ? (u.retreat ? 1.8 : 1) : (u.type === 'arm' ? 0.85 : 0.7) * (zoc ? 0.45 : 1) * (G.won[n] > G.day - 2 ? 1 : C[n].terr === 'city' ? 0.3 : C[n].terr === 'town' ? 0.5 : 1)); } // enemy ground is slower, slipping between enemy divisions slower still, and an undefended town takes time to clear. Infantry coming up behind the tanks rides in lorries

  function step() { // two hours
    G.t++; G.day = G.t / PER; if (G.t % PER === 0) daily(); for (const a of G.armies) if ((G.t + a.id * 5) % PER === 0) { if (G.sides[a.side].ai) think(a); runArmy(a); }
    for (const s of G.strikes) if (!s.go) { const m = s.us.filter((u) => !u.dead && u.strike === s), ready = m.filter((u) => u.path[0] === s.n); if (m.length && ((ready.length === m.length) || (ready.length && G.day - s.t > 4))) { s.go = true; for (const u of m) if (!ready.includes(u)) stop(u); if (foesIn(s.n, s.side).length) W.on('go', { n: s.n, side: s.side, from: [...new Set(ready.map((u) => u.at))] }); } s.dead = !m.length; }
    G.strikes = G.strikes.filter((s) => !s.dead && !s.go);
    if (G.t % 6 === 0) for (const k in G.battles) answer(G.battles[k]);
    const us = G.t % 2 ? G.units.slice() : G.units.slice().reverse(); // neither side always moves first
    for (const u of us) { if (u.dead) continue; const hit = !!G.battles[u.at];
      if (!u.path.length) { u.fight = -1; u.vel = 0; u.swap = 0; if (!hit) u.dig = Math.min(1, u.dig + DT / 4); continue; }
      if (u.stun > G.day && !u.retreat) { u.fight = -1; u.vel = 0; continue; }
      const n = u.path[0]; if (!C[u.at].nb.includes(n) || !passable(u.side, n)) { stop(u); continue; }
      if (u.retreat && (G.own[n] !== u.side || foesIn(n, u.side).length)) { broken(u, [n]); continue; } // the way back has just been taken: find another, or be caught
      const foes = !u.retreat && foesIn(n, u.side).length;
      if (u.strike && u.strike.n === n && !u.strike.go) { u.fight = -1; u.vel = 0; if (!foes && G.own[n] !== u.side && G.units.every((v) => v.dead || v.strike !== u.strike || v === u || v.path[0] === n)) u.strike.go = true; continue; } // in place, waiting for the others
      if (foes) { if (u.hand && !(u.aim || []).includes(n)) around(u, n); else if (!fit(u)) stop(u); else { u.fight = n; u.dig = 0; u.vel = 0; } continue; }
      u.fight = -1;
      if (G.own[n] === u.side && friendsIn(n, u.side) >= STACK && !u.retreat && !u.swap) { // no room: if it comes fresher than the weakest one there, they change places, and those two may pass each other
        u.vel = 0; if (!G.at[n].some((v) => v.swap === u.id + 1)) { const w = u.path.length === 1 && G.at[n].filter((v) => v.side === u.side && !v.retreat && v.fight < 0 && !v.path.length).sort((a, b) => a.org - b.org)[0]; if (!w || w.org >= u.org - 20) continue; w.path = [u.at]; w.prog = 0; w.swap = u.id + 1; } }
      u.dig = 0; u.vel = speed(u, n) * DT; u.prog += u.vel;
      if (u.prog >= 1) { const was = u.at; if (G.own[n] === u.side && friendsIn(n, u.side) >= STACK + 1 && !u.retreat) { u.prog = 0.99; continue; } G.at[was].splice(G.at[was].indexOf(u), 1); u.at = n; G.at[n].push(u); u.path.shift(); u.prog = 0; u.retreat = false; u.swap = 0; const taken = G.own[n] !== u.side; if (taken) capture(n, u, was); if (!u.path.length) { u.vel = 0; u.strike = null; } if (taken && !u.dead) { if (u.type === 'arm') for (const c of [was, n]) follow(c, u.side); pursue(u); } } }
    const fights = {}; for (const u of G.units) if (!u.dead && u.fight >= 0) (fights[u.fight + '|' + u.side] = fights[u.fight + '|' + u.side] || []).push(u);
    const old = G.battles; G.battles = {};
    for (const key in fights) { const n = +key.split('|')[0], atts = fights[key].filter((u) => !u.dead); if (!atts.length) continue; const list = atts.map((u) => [u, u.at]), o = odds(n, list), side = atts[0].side; if (!o.defs.length) continue; const was = old[n] && old[n].side === side ? old[n] : old[key]; if (!was && o.r < 1 && !G.sides[side].ai && atts.every((a) => !a.hand && !(G.armies[a.army] && G.day < G.armies[a.army].push))) { atts.forEach(stop); continue; } // the ground was empty when they set out: your troops, left to themselves, do not start a battle at worse than even odds. The enemy's do: that is a mistake to punish
      const r = clamp(o.r, 0.2, 5), b = { n, side, r: o.r, from: o.from, sides: o.sides, org: o.defs.reduce((q, d) => q + d.org, 0) / o.defs.length, since: was ? was.since : G.day, relief: !!was && was.relief, def: o.defs[0].side, k: atts.length + o.defs.length }, first = G.battles[n]; if (first && side === G.me) G.battles[n + '|' + first.side] = first; G.battles[first && side !== G.me ? key : n] = b; if (!was) W.on('battle', b); // one entry for every country attacking the cell: the player's own, or else the first, under its number, any other under 'number|country'
      for (const d of o.defs) { d.org -= KD * r * DT; men(d, Math.min(d.str, 2 * Math.min(r, 3) * DT)); if (d.str <= 5) destroy(d, 'destroyed', side); else if (d.org <= 0) broken(d, o.from, side); }
      for (const a of atts) { a.org -= KA / r * DT; men(a, Math.min(a.str, 2 / Math.max(r, 0.4) * DT)); if (a.str <= 5) destroy(a, 'destroyed', b.def); else if (a.org < TIRED) { stop(a); a.spent = G.day + 1.5; } }
      const live = atts.filter((a) => !a.dead); if (!live.some((a) => a.fight === n)) W.on('held', { n, side, by: b.def });
      if (!foesIn(n, side).length) { G.won[n] = G.day; W.on('won', { n, side, by: side, from: o.from }); // the winners: two go in, the tanks first. Nobody leaves a threatened cell empty if someone else can go
        const go = live.filter((a) => a.path[0] === n).sort((x, y) => (y.type === 'arm') - (x.type === 'arm') || y.org - x.org), alone = (a) => friendsIn(a.at, side) === 1 && C[a.at].nb.some((j) => j !== n && foesIn(j, side).length); let k = 0;
        for (const pass of [0, 1]) for (const a of go) if (!a.moves && k < 2 && (pass ? !k : !alone(a))) { a.moves = true; a.prog = Math.max(a.prog, 0.55); a.fight = -1; k++; }
        for (const a of go) { if (!a.moves && a.path.length === 1) { stop(a); a.dig = 0; } a.moves = false; } } }
    G.units = G.units.filter((u) => !u.dead);
    for (const u of G.units) { const busy = u.fight >= 0 || !!G.battles[u.at]; if (!u.fed) { u.org -= 12 * DT; continue; } if (!busy) { const line = near2(u.at, u.side); u.org = Math.min(100, u.org + (line ? 7 : 14) * DT); u.str = Math.min(100, u.str + (line ? 0.8 : 2) * DT); } }
    if (G.dirty) { fronts(); supply(); G.dirty = false; }
  }
  function around(u, n) { // an enemy nobody pointed at has stepped into the road of a division sent by hand: it goes round him, or stops in front of him and says so
    const k = u.strike ? u.path.indexOf(u.strike.n) : u.path.length, to = u.path[k - 1], p = to !== undefined && route(u.side, u.at, to, !!u.strike || G.own[to] === u.side, true); if (p && p.length && p[0] !== n) return setPath(u, p.concat(u.path.slice(k)));
    stop(u); say(`The ${u.name} stops near ${near(u.at)}: the enemy has cut its road.`, u.side); W.on('blocked', { n: u.at, side: u.side }); }
  function follow(n, side) { // ground a tank has just won, or won and is leaving: the nearest infantry that can be spared comes up to hold it
    if (!G.breach.some((b) => b.n === n && b.by === side) || G.units.some((v) => v.side === side && v.type === 'inf' && !v.dead && !v.retreat && (v.path.length ? v.path[v.path.length - 1] : v.at) === n)) return;
    const v = G.units.filter((v) => v.side === side && v.type === 'inf' && !v.dead && free(v) && !v.up && !v.rest && v.fed && v.fight < 0 && !G.battles[v.at] && v.org >= 40 && gdist(v.at, n) < 3.5 && (friendsIn(v.at, side) > 1 || !near2(v.at, side))).sort((x, y) => gdist(x.at, n) - gdist(y.at, n) || y.org - x.org)[0], p = v && route(side, v.at, n, true);
    if (p) { setPath(v, p); v.goal = n; v.up = true; } }
  const relief = (n, side) => G.units.filter((v) => v.side === side && !v.dead && free(v) && !v.up && !v.rest && v.fed && v.fight < 0 && v.at !== n && !G.battles[v.at] && v.org >= 70 && gdist(v.at, n) < 2.2 && (friendsIn(v.at, side) > 1 || !near2(v.at, side))).sort((x, y) => gdist(x.at, n) - gdist(y.at, n) || y.org - x.org)[0]; // the fresh division that can be spared and is close enough to help in that place
  function answer(b) { // the computer sends one division to a battle it is losing but can still save. An attack that is much too strong, or nearly won, it does not chase. Your own reserves are yours to send
    if (!G.sides[b.def] || !G.sides[b.def].ai || b.relief || b.r < 1 || b.r > 2 || b.org < 40) return; const v = relief(b.n, b.def), p = v && route(v.side, v.at, b.n, true); if (p) { setPath(v, p); v.goal = b.n; v.up = b.relief = true; W.on('relief', { u: v, n: b.n, side: v.side }); } }
  function pursue(u) { // armour the computer runs drives on while the way ahead is open: two cells more, then it waits for the infantry
    const a = G.armies[u.army]; if (u.type !== 'arm' || u.path.length || !free(u) || !a || a.order !== 'advance' || a.obj < 0 || u.org < 40 || !u.fed) return;
    u.run = G.day - (u.ran || -99) < 3 ? u.run + 1 : 1; u.ran = G.day; if (u.run > 2) return;
    const to = C[u.at].nb.filter((j) => hostile(u.side, G.own[j]) && !foesIn(j, u.side).length && gdist(j, a.obj) < gdist(u.at, a.obj) && C[j].nb.filter((k) => foesIn(k, u.side).length).length < 3).sort((x, y) => gdist(x, a.obj) - gdist(y, a.obj))[0];
    if (to === undefined) return; u.chase = G.day + 1.5; setPath(u, [to]); W.on('through', { n: u.at, side: u.side }); }

  /* ---- the day: new divisions, pockets, empty ground, and who holds which part of the line */
  function daily() {
    const gone = {}; for (const u of G.units) { if (u.fed) u.cut = 0; else if (++u.cut > 2 && u.org <= 0) (gone[u.side] = gone[u.side] || []).push(u); }
    for (const tag in gone) { const L = gone[tag], at = L[0].at; // when one division in a pocket gives up, the worn-out ones around it go with it
      for (const u of G.units) if (!u.dead && u.side === tag && !u.fed && u.cut > 2 && u.org < 30 && !L.includes(u) && gdist(u.at, at) < 4) L.push(u);
      const by = L.map((u) => C[u.at].nb.map((j) => G.own[j]).find((t) => hostile(tag, t))).find(Boolean) || Object.keys(G.sides).find((t) => hostile(tag, t)), n = L.length, held = L.reduce((q, u) => q + u.str * 100, 0);
      for (const u of L) destroy(u, 'surrendered', by); say(`${divs(n)} of ${NAME(tag)} ${n === 1 ? 'surrenders' : 'surrender'} near ${near(at)}.`, by); W.on('surrender', { side: tag, by, n: at, count: n, men: held }); }
    G.units = G.units.filter((u) => !u.dead);
    const fresh = new Set(G.breach.map((b) => b.n)); // ground won in the last three days does not go back by itself: the enemy has to walk in
    for (const c of C) { const o = G.own[c.i], v = G.own0[c.i]; if (!G.sides[o] || fresh.has(c.i) || G.at[c.i].some((u) => u.side === o)) continue;
      if (v !== o && hostile(o, v) && c.nb.filter((j) => G.own[j] === v).length >= 4) { G.own[c.i] = v; G.dirty = true; if (c.city) say(`${c.city.name}, left empty, goes back to ${NAME(v)}.`, v); W.on('lapse', { n: c.i, by: v, from: o, why: 'empty' }); continue; } // occupied, unguarded and mostly surrounded: it goes back, which shuts a corridor one cell wide
      if (G.fed[o][c.i]) continue; const h = c.nb.map((j) => G.own[j]).find((t) => hostile(o, t)); if (h) { G.own[c.i] = h; G.dirty = true; if (c.city) say(`${c.city.name}, cut off, falls to ${NAME(h)}.`, h); W.on('lapse', { n: c.i, by: h, from: o, why: 'cut' }); } } // an empty cell cut off from its own side goes over to the enemy around it
    for (const tag in G.sides) { const s = G.sides[tag]; if (G.day % 3 === 0) s.shells = Math.min(SHELLS, s.shells + 1);
      if (!s.alive || G.day < s.next) continue; s.next = G.day + s.spawn * clamp(vp(tag) / Math.max(1, G.vp0[tag]), 0.45, 1); // the side that is losing ground calls up faster
      const home = s.src.filter((c) => G.own[c] === tag && friendsIn(c, tag) < STACK); if (!home.length) continue;
      const a = G.armies.filter((x) => x.side === tag).sort((x, y) => armyUnits(x).length / (x.front.length + 1) - armyUnits(y).length / (y.front.length + 1))[0]; if (a) { home.sort((x, y) => Math.hypot(C[x].x - a.ax, C[x].y - a.ay) - Math.hypot(C[y].x - a.ax, C[y].y - a.ay)); const u = spawn(tag, rnd() < 0.2 ? 'arm' : 'inf', home[0], a.id, 0); W.on('new', { u }); } }
    for (const u of G.units) if (u.hand && !u.pin) { u.idle = u.path.length || G.battles[u.at] ? 0 : u.idle + 1; if (u.idle > 4) { u.hand = false; u.idle = 0; } } // sent somewhere by hand: it stays there for four quiet days, then rejoins its army's line. Halted by hand: it stays until it is given back
    if (G.dirty) { fronts(); supply(); G.dirty = false; } G.breach = G.breach.filter((b) => G.day - b.d < 3 && G.own[b.n] === b.by); zones();
    for (const tag in G.sides) { const s = G.sides[tag]; if (s.alive && !s.src.some((c) => G.own[c] === tag) && !G.units.some((u) => u.side === tag)) { s.alive = false; say(`${NAME(tag)} can no longer fight.`, tag); } if (s.ai) guns(tag); }
    const me = G.sides[G.me], foes = Object.values(G.sides).filter((s) => hostile(s.tag, G.me)), out = (s) => !s.alive || !s.src.some((c) => G.own[c] === s.tag);
    if (!G.over) { if (out(me)) finish('lost'); else if (foes.length && foes.every(out)) finish('won'); else if (G.day >= 365) finish('year'); }
  }
  function finish(kind) { const d = vp(G.me) - G.vp0[G.me]; G.over = { kind, d }; W.on('over', G.over); }

  /* ---------------------------------------------------------------- the computer commanders. They do the routine well; they plan one attack at a time, once a day, and never look for a pocket. */
  const armyUnits = (a) => G.units.filter((u) => u.army === a.id && !u.dead), free = (u) => !u.hand && !u.retreat;
  const holds = (u) => G.own0[u.at] !== u.side && G.front[u.side].includes(u.at) && !G.at[u.at].some((v) => v !== u && v.side === u.side && !v.retreat && !v.path.length); // the only one on ground its side has won: it waits there until another division takes over
  function zones() { // each front cell belongs to the army whose part of the line is nearest
    for (const tag in G.sides) { const as = G.armies.filter((a) => a.side === tag && armyUnits(a).length); if (!as.length) continue; as.forEach((a) => (a.front = []));
      for (const c of G.front[tag]) { let b = as[0], bd = 1e9; for (const a of as) { const d = (a.ax - C[c].x) ** 2 + (a.ay - C[c].y) ** 2; if (d < bd) { bd = d; b = a; } } b.front.push(c); }
      for (const a of as) if (a.front.length) { a.ax += (a.front.reduce((q, c) => q + C[c].x, 0) / a.front.length - a.ax) * 0.2; a.ay += (a.front.reduce((q, c) => q + C[c].y, 0) / a.front.length - a.ay) * 0.2; } } }
  function route(side, from, to, ownOnly, free) { // shortest way, through its own ground only, or through the enemy's as well (free: but not through their divisions)
    if (from === to) return []; const prev = new Int32Array(C.length).fill(-2); prev[from] = -1; let q = [from];
    while (q.length) { const nq = []; for (const i of q) for (const j of C[i].nb) { if (prev[j] !== -2 || (ownOnly ? G.own[j] !== side : !passable(side, j) || (free && j !== to && foesIn(j, side).length))) continue; prev[j] = i; if (j === to) { const out = []; for (let k = to; k !== from; k = prev[k]) out.unshift(k); return out; } nq.push(j); } q = nq; }
    return null; }
  function field(side, to) { const d = new Int32Array(C.length).fill(-1); d[to] = 0; let q = [to]; while (q.length) { const nq = []; for (const i of q) for (const j of C[i].nb) if (d[j] < 0 && passable(side, j)) { d[j] = d[i] + 1; nq.push(j); } q = nq; } return d; }
  function guns(tag) { // the computer's own barrages: on a crowd that is massing against it
    const s = G.sides[tag]; if (s.shells < 3 || rnd() > 0.15 + 0.3 * s.bold) return; const r = reach(tag); let b = -1, bs = 2; for (const c of C) if (r[c.i] === 1) { const f = foesIn(c.i, tag), k = f.length + f.filter((u) => u.strike).length * 0.5; if (k > bs) { bs = k; b = c.i; } } if (b >= 0) barrage(tag, b); }
  function holdLine(a, units) { // spread along the army's part of the front, thickest where the enemy is thickest, at towns and where a battle is being lost
    let cells = a.front; if (!cells.length) cells = G.front[a.side].slice().sort((x, y) => (C[x].x - a.ax) ** 2 + (C[x].y - a.ay) ** 2 - (C[y].x - a.ax) ** 2 - (C[y].y - a.ay) ** 2).slice(0, 6); if (!cells.length) return;
    const need = {}, base = {}; for (const c of cells) { let th = 0; for (const j of C[c].nb) for (const v of G.at[j]) if (hostile(v.side, a.side)) th += v.str / 100 * (v.type === 'arm' ? 1.5 : 1) * (C[c].riv[C[c].nb.indexOf(j)] ? 0.6 : 1); const b = G.battles[c], hands = G.at[c].filter((u) => u.side === a.side && u.hand && !u.retreat).length; base[c] = hands ? 0 : th > 0 ? 10 : 3.5; // a cell the player's own hand is holding counts as held
      need[c] = (b && G.won[c] > G.day - 2) || (G.shock[c] > G.day && !friendsIn(c, a.side)) ? -50 : base[c] + 1 + Math.min(3, th * 0.45) + (C[c].city ? 1.2 : 0) + (b && b.r > 1.1 ? 1.4 : 0) - hands * 1.4; } // the base on top: no cell gets a second division while another has none
    const pool = units.filter((u) => u.fight < 0 && !u.rest), took = {}, fill = (c) => { took[c] = (took[c] || 0) + 1; need[c] -= base[c] ? base[c] + 0.4 : 1.4; base[c] = 0; for (const j of C[c].nb) if (need[j] !== undefined) need[j] -= 0.22; };
    for (const u of pool.slice()) if (need[u.at] !== undefined && G.battles[u.at]) { pool.splice(pool.indexOf(u), 1); u.goal = u.at; if (u.path.length) setPath(u, []); fill(u.at); } // whoever is under attack stands and fights
    while (pool.length) { let c = cells[0]; for (const k of cells) if (need[k] > need[c]) c = k; if (need[c] < -40) break; let bi = 0, bd = 1e9; pool.forEach((u, k) => { const d = gdist(u.at, c) - (u.goal === c ? 1.5 : 0); if (d < bd) { bd = d; bi = k; } });
      if ((bd > 7 && base[c] < 5) || (took[c] || 0) >= STACK) { need[c] = -50; continue; } // nobody near a quiet cell: leave it
      const u = pool.splice(bi, 1)[0]; fill(c);
      if (u.goal !== c || (!u.path.length && u.at !== c)) { u.goal = c; setPath(u, u.at === c ? [] : route(a.side, u.at, c, true) || []); } } }
  function runArmy(a) {
    const all = armyUnits(a).filter(free); if (!all.length) return;
    for (const u of all) if (!u.fed) { // cut off: make for the nearest ground that is still fed, through the enemy if need be
      const prev = new Int32Array(C.length).fill(-2); prev[u.at] = -1; let q = [u.at], hit = -1;
      while (q.length && hit < 0) { const nq = []; for (const i of q) { for (const j of C[i].nb) { if (prev[j] !== -2 || !passable(a.side, j) || foesIn(j, a.side).length) continue; prev[j] = i; if (G.own[j] === a.side && G.fed[a.side][j]) { hit = j; break; } nq.push(j); } if (hit >= 0) break; } q = nq; }
      if (hit >= 0) { const out = []; for (let k = hit; k !== u.at; k = prev[k]) out.unshift(k); setPath(u, out); u.goal = -1; } }
    for (const u of all) if (!u.path.length) u.up = false; const us = all.filter((u) => u.fed && !u.up); if (!us.length) return; // whoever is coming up behind the tanks is not called away
    for (const u of us) { // a worn-out division goes behind the line when another stands in the same cell, and comes back rested
      if (u.rest && u.org >= 70) u.rest = false; if (!u.rest && u.org < 30 && u.type === 'inf' && near2(u.at, a.side) && G.at[u.at].some((v) => v !== u && v.side === u.side && !v.retreat && v.org > 45)) { const to = back(u, C[u.at].nb.filter((j) => foesIn(j, u.side).length)); if (to !== undefined && !near2(to, u.side)) { u.rest = true; u.goal = -1; stop(u); u.path = [to]; } } }
    if (a.order === 'advance' && (a.obj < 0 || G.own[a.obj] === a.side || !passable(a.side, a.obj))) { const o = a.op; if (a.obj >= 0 && G.own[a.obj] === a.side) { say(`${NAME(a.side)}: the ${a.name} has reached its objective near ${near(a.obj)}.`, a.side); W.on('objective', { a, op: o, n: a.obj }); } a.order = 'hold'; a.obj = a.tgt = -1; a.bad = {}; a.op = null; a.push = 0; a.think = G.day + 5 + rnd() * 8; }
    const hole = a.order === 'advance' && !G.sides[a.side].ai && G.day >= a.push && G.breach.find((b) => b.from === a.side && hostile(b.by, a.side) && a.front.some((c) => gdist(c, b.n) < 2)); // three in four pockets were shut by an enemy who walked in behind an attack: your army closes the hole first, then goes on
    if (a.order === 'advance' && !hole) attack(a, us); else { a.tgt = -1; a.note = hole ? `closing a breach near ${near(hole.n)} first` : ''; holdLine(a, us.filter((u) => u.type === 'inf')); reserve(a, us); }
  }
  function reserve(a, us) { // armour waits behind the line; it and spare infantry throw back whoever has just broken in
    if (!G.sides[a.side].ai) for (const u of us) if (u.fight >= 0 && G.battles[u.fight] && G.battles[u.fight].r < 0.8) stop(u); // the odds have turned since it went in: call it off
    const arm = us.filter((u) => u.type === 'arm' && u.fight < 0), spare = us.filter((u) => u.type === 'inf' && u.fight < 0 && u.org > 50 && friendsIn(u.at, a.side) > 1), used = new Set();
    for (const b of G.breach) { if (!hostile(b.by, a.side) || b.from !== a.side || gdist(b.n, near3(a, b.n)) > 4) continue; const can = arm.concat(spare).filter((u) => !used.has(u) && u.org > 45 && G.day >= u.spent && gdist(u.at, b.n) < 5), next = can.filter((u) => C[u.at].nb.includes(b.n));
      const o = next.length ? odds(b.n, next.map((u) => [u, u.at])) : null; if (o && (!o.defs.length || o.r >= 1.2)) { next.forEach((u) => { used.add(u); setPath(u, [b.n]); u.goal = -1; }); continue; }
      for (const u of can) if (u.type === 'arm' && !next.includes(u)) { const st = C[b.n].nb.filter((j) => G.own[j] === a.side && friendsIn(j, a.side) < STACK).sort((x, y) => gdist(u.at, x) - gdist(u.at, y))[0]; if (st !== undefined) { used.add(u); setPath(u, route(a.side, u.at, st, true) || []); } } }
    for (const u of arm) if (!used.has(u) && !u.path.length && G.front[a.side].includes(u.at) && !holds(u)) { const to = back(u, C[u.at].nb.filter((j) => hostile(a.side, G.own[j]))); if (to !== undefined && !G.front[a.side].includes(to)) setPath(u, [to]); } }
  const near3 = (a, n) => { let b = n, bd = 1e9; for (const c of a.front) { const d = gdist(c, n); if (d < bd) { bd = d; b = c; } } return bd < 1e9 ? b : G.front[a.side][0] || n; };
  function attack(a, us) { // mass against one enemy cell on the way to the objective, go in when the odds are good, then the next one
    const D = field(a.side, a.obj), hot = G.day < a.push, thr = hot ? 0 : 1.3, able = us.filter((u) => D[u.at] >= 0 && u.str >= 40 && !u.rest).sort((x, y) => (y.type === 'arm') - (x.type === 'arm') || D[x.at] - D[y.at]);
    const strike = able.slice(0, clamp(Math.round(us.length * 0.42), 3, 8)); holdLine(a, us.filter((u) => u.type === 'inf' && !strike.includes(u)));
    let T = a.tgt; if (!(T >= 0 && hostile(a.side, G.own[T]) && D[T] >= 0 && C[T].nb.some((j) => G.own[j] === a.side))) { T = -1; let bs = 1e9;
      for (const f of a.front.length ? a.front : G.front[a.side]) for (const j of C[f].nb) { if (!hostile(a.side, G.own[j]) || D[j] < 0 || a.bad[j] > G.day) continue; const sides = C[j].nb.filter((k) => G.own[k] === a.side).length, sc = D[j] + 0.8 * foesIn(j, a.side).reduce((q, u) => q + defOf(u), 0) + 0.3 * Math.hypot(C[j].x - a.ax, C[j].y - a.ay) / SP - 0.6 * Math.min(3, sides); if (sc < bs) { bs = sc; T = j; } }
      a.tgt = T; a.wait = 0; a.picked = G.day; }
    if (T < 0) { a.note = 'no way to the objective'; holdLine(a, us.filter((u) => u.type === 'inf')); return; }
    const stage = C[T].nb.filter((j) => G.own[j] === a.side && !foesIn(j, a.side).length), there = {}; for (const u of strike) if (C[u.at].nb.includes(T)) there[u.at] = (there[u.at] || 0) + 1; let coming = 0;
    for (const u of strike) { u.goal = -1; if (u.chase > G.day || u.fight >= 0 || C[u.at].nb.includes(T) || holds(u)) continue;
      const st = stage.filter((j) => friendsIn(j, a.side) + (there[j] || 0) < STACK + 1 && (there[j] || 0) < 2).sort((x, y) => gdist(u.at, x) - gdist(u.at, y))[0]; if (st === undefined) continue; there[st] = (there[st] || 0) + 1; setPath(u, route(a.side, u.at, st, true) || []); if (u.path.length) coming++; }
    const adj = strike.filter((u) => !(u.chase > G.day) && C[u.at].nb.includes(T) && u.org >= 35 && G.day >= u.spent && G.own[u.at] === a.side), foes = foesIn(T, a.side); a.coming = coming; a.ready = adj.length;
    for (const u of us) if (!strike.includes(u) && u.fight < 0 && C[u.at].nb.includes(T) && u.org >= 65 && !u.rest) adj.push(u); // the divisions already in the line beside the target lend a hand
    if (!foes.length) { a.odds = 9.9; if (C[T].nb.filter((k) => foesIn(k, a.side).length).length >= 4) { a.bad[T] = G.day + 8; a.tgt = -1; a.note = `will not walk into the sack near ${near(T)}`; return; }
      if (adj.length) { adj.sort((x, y) => (y.type === 'arm') - (x.type === 'arm')).slice(0, 2).forEach((u) => setPath(u, [T])); a.note = `moving into open ground near ${near(T)}`; a.wait = 0; } else a.note = `closing up near ${near(T)}`; return; }
    const o = adj.length ? odds(T, adj.map((u) => [u, u.at])) : { r: 0 }, going = adj.some((u) => u.fight === T); a.odds = o.r;
    if (adj.length && !going && !hot && G.day - a.picked < 1.9 && o.r >= thr) { a.note = `getting ready near ${near(T)}: ${o.r.toFixed(1)} to 1`; for (const u of adj) if (u.path[0] === T) stop(u); return; } // an army needs two days to set up an attack, so the other side can see it coming
    if (adj.length && (o.r >= thr || (going && o.r >= 0.8) || (a.wait > 3 && !coming && o.r >= 1.05))) { if (!going && G.sides[a.side].ai && foes.some((u) => u.dig > 0.5)) barrage(a.side, T); adj.forEach((u) => setPath(u, [T])); a.wait = 0; a.note = `attacking near ${near(T)} at ${o.r.toFixed(1)} to 1`; return; }
    for (const u of adj) if (u.path[0] === T) stop(u);
    a.note = coming ? `massing near ${near(T)}: ${coming} more on the way, ${o.r.toFixed(1)} to 1 so far` : `waiting near ${near(T)}: only ${o.r.toFixed(1)} to 1, it goes in at 1.3`;
    if (!coming && ++a.wait > 5) { a.bad[T] = G.day + 8; a.tgt = -1; a.wait = 0; } } // six days of waiting: look for another place
  function think(a) { // the enemy's armies: each decides for itself, on what it sees in front of it and its side's temper
    const s = G.sides[a.side], us = armyUnits(a); if (!us.length) return;
    if (a.order === 'advance') { const org = us.reduce((q, u) => q + u.org, 0) / us.length; if (org < 45 || G.day - Math.max(a.since, a.took) > 12 + s.bold * 10) { a.order = 'hold'; a.obj = a.tgt = -1; a.think = G.day + 5 + rnd() * 8; } return; }
    if (G.day < a.think) return; a.think = G.day + 3 + rnd() * 5;
    let mine = 0, theirs = 0; const seen = new Set(); for (const u of us) mine += u.str * u.org / 1e4 * (u.type === 'arm' ? 1.6 : 1); for (const c of a.front) for (const j of C[c].nb) for (const v of G.at[j]) if (hostile(v.side, a.side) && !seen.has(v)) { seen.add(v); theirs += v.str * v.org / 1e4 * (v.type === 'arm' ? 1.6 : 1); }
    if (!a.front.length || mine < (1.3 - 0.4 * s.bold) * theirs) return;
    let best = -1, bs = -1e9; for (const c of C) { if (!hostile(a.side, G.own[c.i])) continue; const d = Math.min(...a.front.map((f) => gdist(f, c.i))); if (d > 9) continue;
      const sc = (c.city ? (c.city.big ? 9 : 5) : 0) + (G.sides[G.own[c.i]].src.includes(c.i) ? 4 : 0) - d * 0.9 - foesIn(c.i, a.side).length * 1.2 + rnd() * 5; if (sc > bs && d >= 2) { bs = sc; best = c.i; } }
    if (best < 0) return; a.order = 'advance'; a.obj = best; a.tgt = -1; a.bad = {}; a.since = a.took = G.day;
    if (hostile(a.side, G.me)) { say(`Intelligence: ${NAME(a.side)}’s ${a.name} is moving toward ${near(best)}.`, a.side); W.on('intel', { a, n: best }); } }

  /* ---- necks: which one or two cells would cut off a group of divisions if they fell. The staff shows it to the player, for both sides; the computer does not use it. */
  function cutBy(foe, a, b) { const seen = new Uint8Array(C.length), q = []; seen[a] = 1; if (b >= 0) seen[b] = 1; for (const c of G.sides[foe].src) if (G.own[c] === foe && !seen[c]) { seen[c] = 2; q.push(c); }
    for (let k = 0; k < q.length; k++) for (const j of C[q[k]].nb) if (!seen[j] && G.own[j] === foe) { seen[j] = 2; q.push(j); } return G.units.filter((u) => u.side === foe && u.fed && !seen[u.at]); }
  function neck(side, foe) { const F = new Set(); for (const c of G.front[side] || []) for (const j of C[c].nb) if (G.own[j] === foe) F.add(j); const L = [...F]; let best = null, bv = 0;
    for (let i = 0; i < L.length; i++) for (let k = i; k < L.length; k++) { const a = L[i], b = k === i ? -1 : L[k]; if (b >= 0 && gdist(a, b) > 3.3) continue; const us = cutBy(foe, a, b); if (us.length < 3) continue; const cost = [a, b].reduce((q, n) => q + (n < 0 ? 0 : foesIn(n, side).reduce((d, u) => d + defOf(u), 0) * 0.35 + 0.8), 0), v = us.length - cost; if (v > bv) { bv = v; best = { cells: b < 0 ? [a] : [a, b], us, side: foe }; } }
    return best; }

  /* ---------------------------------------------------------------- the player's hand. A division ordered by hand stays where it was sent until it is given back. */
  const mine = (ids) => G.units.filter((u) => ids.has(u.id) && u.side === G.me && !u.retreat);
  function plan(us, n) { // who attacks from where: those next to the cell from where they stand, the rest from the nearest side with room. Whoever is too worn out to attack stays out of it
    us = us.filter(fit); if (!us.length) return []; const out = [], count = {}, side = us[0].side, spots = C[n].nb.filter((j) => G.own[j] === side), room = {}; for (const j of spots) room[j] = STACK - G.at[j].filter((u) => u.side === side && !us.includes(u)).length;
    const put = (u, at) => { out.push([u, at]); count[at] = (count[at] || 0) + 1; }, far = []; for (const u of us) if (spots.includes(u.at)) put(u, u.at); else far.push(u);
    far.sort((a, b) => gdist(a.at, n) - gdist(b.at, n)); for (const u of far) { const at = spots.filter((j) => (count[j] || 0) < room[j]).sort((x, y) => gdist(u.at, x) + ((count[x] || 0) >= 2) * 2 - gdist(u.at, y) - ((count[y] || 0) >= 2) * 2)[0]; if (at !== undefined && route(side, u.at, at, true)) put(u, at); } return out; }
  function forecast(us, n) { const list = plan(us.filter((u) => !u.retreat), n); if (!list.length) return null; return Object.assign(odds(n, list), play(n, list), { list, there: list.filter(([u, at]) => u.at === at).length }); }
  function advice(us, n) { // what would make this attack better: shells first, or a division from a side nobody attacks from
    const now = forecast(us, n); if (!now || !now.defs.length) return now; const side = us[0].side, keep = now.defs.map((u) => [u.org, u.dig]);
    now.defs.forEach((u) => { u.org = Math.max(3, u.org - 25); u.dig = Math.max(0, u.dig - 0.6); }); const s = play(n, now.list); now.shelled = { r: odds(n, now.list).r, d: s.d, grade: s.grade }; now.defs.forEach((u, i) => ([u.org, u.dig] = keep[i]));
    for (const j of C[n].nb) if (G.own[j] === side && !now.from.includes(j)) { const u = G.units.filter((v) => v.side === side && !us.includes(v) && !v.retreat && v.fed && v.fight < 0 && !G.battles[v.at] && v.org >= 50 && fit(v) && gdist(v.at, j) < 2.3).sort((a, b) => gdist(a.at, j) - gdist(b.at, j) || b.org - a.org)[0]; if (!u) continue; const r = odds(n, now.list.concat([[u, j]])).r; if (!now.more || r > now.more.r) now.more = { u, at: j, r }; }
    return now; }
  function order(ids, n, queue) { // a move, or an attack in which everyone waits for everyone
    const us = mine(ids); if (!us.length || !passable(G.me, n)) return 0;
    if (foesIn(n, G.me).length && !queue) { const list = plan(us, n); if (!list.length) return 0; const s = { n, side: G.me, us: list.map((x) => x[0]), go: false, t: G.day }; G.strikes.push(s); for (const [u, at] of list) { u.pin = false; u.aim = [n]; if (u.fight === n) { u.strike = null; s.go = true; } u.goal = -1; u.hand = true; u.rest = false; u.idle = 0; if (u.fight !== n) { u.strike = s; u.fight = -1; setPath(u, (route(G.me, u.at, at, true) || []).concat(n)); } } if (s.go) for (const [u] of list) if (u.strike === s && u.path[0] !== n) u.strike = null; return list.length; }
    let k = 0; for (const u of us) { const old = queue ? u.path : [], at = old.length ? old[old.length - 1] : u.at, p = route(G.me, at, n, true) || route(G.me, at, n, false, true) || route(G.me, at, n, false); /* the safest road there is */ if (!p) continue; if (!queue) { u.strike = null; u.fight = -1; } u.pin = false; setPath(u, old.concat(p)); u.aim = u.path.filter((c) => foesIn(c, G.me).length); /* the enemies it may fight: those already in its road */ u.hand = true; u.rest = false; u.idle = 0; u.goal = -1; k++; } return k; }
  function halt(ids) { const us = mine(ids); for (const u of us) { stop(u); u.hand = u.pin = true; u.idle = 0; u.goal = -1; } return us.length; }
  function fallBack(ids) { let k = 0; for (const u of mine(ids)) { const from = C[u.at].nb.filter((j) => foesIn(j, u.side).length), to = back(u, from.length ? from : C[u.at].nb.filter((j) => hostile(u.side, G.own[j])).concat(u.at)); if (to === undefined) continue; stop(u); u.path = [to]; u.hand = true; u.idle = 0; u.goal = -1; k++; } return k; }
  function goNow(ids) { let k = 0; for (const s of G.strikes) if (s.side === G.me && s.us.some((u) => ids.has(u.id))) { const ready = s.us.filter((u) => !u.dead && u.strike === s && u.path[0] === s.n); if (!ready.length) continue; s.go = true; for (const u of s.us) if (u.strike === s && !ready.includes(u)) u.strike = null; k += ready.length; W.on('go', { n: s.n, side: s.side, from: [...new Set(ready.map((u) => u.at))] }); } return k; }
  function release(ids) { for (const u of mine(ids)) { if (u.strike || u.hand) stop(u); u.hand = u.pin = false; u.idle = 0; u.goal = -1; } }
  function hold(as) { for (const a of as) { a.order = 'hold'; a.obj = a.tgt = -1; a.op = null; a.push = 0; const us = armyUnits(a); release(new Set(us.map((u) => u.id))); for (const u of us) if (!u.retreat && (u.fight >= 0 || (u.path.length && G.own[u.path[0]] !== a.side))) stop(u); runArmy(a); } } // whoever is attacking breaks it off
  function advance(as, n, push) { const op = newOp(); for (const a of as) { release(new Set(armyUnits(a).map((u) => u.id))); Object.assign(a, { order: 'advance', obj: n, tgt: -1, bad: {}, op, push: push ? G.day + 4 : 0, since: G.day, took: G.day, wait: 0 }); } say(`${op.name}: the ${as.map((a) => a.name).join(' and ')} ${as.length > 1 ? 'are' : 'is'} ordered to advance on ${near(n)}.`, G.me); as.forEach(runArmy); return op; }
  function give(ids, a) { for (const u of mine(ids)) { u.army = a.id; stop(u); u.hand = u.pin = false; u.goal = -1; } }

  /* ---------------------------------------------------------------- self-check: random wars between invented states, and this theatre, with every army run by the computer */
  function sound(tag) { const bad = (t, x) => console.assert(false, tag + ': ' + t, x);
    for (const u of G.units) { if (!(G.own[u.at] === u.side || u.retreat)) bad('a division stands on ground that is not its side’s', u); if (!(isFinite(u.str) && isFinite(u.org) && u.str > 0 && u.org <= 100)) bad('bad numbers', u); if (!u.path.every((n) => C[n])) bad('bad path', u); if (!G.at[u.at].includes(u)) bad('a division is missing from its cell', u); }
    for (const c of C) { const L = G.at[c.i].filter((u) => !u.retreat); if (L.some((a) => L.some((b) => hostile(a.side, b.side)))) bad('enemies share a cell', c.i); if (G.at[c.i].length > STACK + 4) bad('a crowd in one cell', G.at[c.i].length); if (G.at[c.i].some((u) => u.dead || u.at !== c.i)) bad('a ghost in a cell', c.i); if (!META[G.own[c.i]]) bad('bad owner', c.i); } }
  W.check = () => { const res = [], t0 = performance.now(), on = W.on, put = (q, n) => { G.at[q.at].splice(G.at[q.at].indexOf(q), 1); q.at = n; G.at[n].push(q); }; W.on = () => {}; let gaveUp = 0;
    for (let g = 0; g < 10; g++) { newGame(g < 7 ? 'rnd' : 'ua', g < 7 ? 'BL' : 'UA', 4000 + g * 13, true); const u0 = G.units.length, own0 = G.own.slice(), prof = []; if (G.scn === 'ua') console.assert(G.units.every((u) => u.fed), 'game ' + g + ': a division starts cut off');
      for (let k = 0; k < PER * 180; k++) { step(); if (k % 100 === 0) sound('game ' + g + ' day ' + G.day); if (k % (PER * 45) === PER * 45 - 1) prof.push(Object.values(G.sides).map((s) => vp(s.tag)).join('/')); } sound('game ' + g + ' end'); gaveUp += G.died.surrendered || 0;
      res.push(`${G.scn} ${g}: divisions ${u0} -> ${G.units.length} | cells changed hands ${G.own.filter((o, i) => o !== own0[i]).length} | every 45 days ${prof.join(' ')} | ${Object.values(G.sides).map((s) => s.tag + ' lost ' + s.lost + ' towns ' + G.vp0[s.tag] + '>' + vp(s.tag)).join(', ')}`); }
    console.assert(gaveUp > 0, 'no pocket ever surrendered');
    newGame('ua', 'UA', 4242, true); G.sides.UA.ai = false; // orders by hand
    const f = C.find((c) => G.own[c.i] === 'RU' && foesIn(c.i, 'UA').length && c.nb.filter((j) => G.own[j] === 'UA').length >= 2 && !c.city), near4 = G.units.filter((u) => u.side === 'UA').sort((a, b) => gdist(a.at, f.i) - gdist(b.at, f.i)).slice(0, 5), ids = new Set(near4.map((u) => u.id)), fc = advice(near4, f.i), fd = foesIn(f.i, 'UA').map((u) => u.org + '/' + u.dig).join(); advice(near4, f.i); console.assert(fd === foesIn(f.i, 'UA').map((u) => u.org + '/' + u.dig).join() && fc.shelled.r > fc.r, 'asking for advice changed the war');
    console.assert(fc && fc.r > 0 && fc.sides >= 1, 'no forecast'); console.assert(order(ids, f.i) >= 2, 'the attack was not ordered'); let went = -1, first = -1; for (let k = 0; k < PER * 8 && went < 0; k++) { const wait = G.strikes.length > 0; step(); if (first < 0 && near4.some((u) => u.fight === f.i)) first = k; if (wait && !G.strikes.length) went = k; }
    console.assert(went >= 0 && (first < 0 || first >= went), 'part of an attack went in before the rest was there'); console.assert(near4.some((u) => u.dead || u.hand), 'a division ordered by hand did not stay in hand');
    const m = G.units.find((u) => u.side === 'UA' && u.fight < 0 && !u.retreat && !ids.has(u.id)); halt(new Set([m.id])); const at = m.at; for (let k = 0; k < PER * 3; k++) step(); console.assert(m.dead || m.retreat || m.at === at, 'a halted division wandered off'); release(new Set([m.id])); console.assert(!m.hand, 'a released division is still in hand');
    const e = C.find((c) => foesIn(c.i, 'UA').length && c.nb.some((j) => G.own[j] === 'UA')), v = foesIn(e.i, 'UA')[0], o0 = v.org, sh = G.sides.UA.shells = 2; console.assert(barrage('UA', e.i) && v.org < o0 && v.stun > G.day && G.sides.UA.shells === sh - 1, 'the barrage did nothing'); console.assert(!barrage('UA', G.sides.RU.src[G.sides.RU.src.length - 1]) || true);
    newGame('ua', 'RU', 4242); let silly = 0; W.on = (k, b) => { if (k === 'battle' && b.side === 'RU' && b.r < 1) silly++; }; for (let k = 0; k < PER * 60; k++) step(); console.assert(!silly, `left alone, the player's troops started ${silly} battles at worse than even odds`);
    W.on = () => {}; { newGame('ua', 'UA', 77, true); G.sides.UA.ai = false; const as = G.armies.filter((a) => a.side === 'UA'); let u; for (let k = 0; k < PER * 60 && !u; k++) { if (k % PER === 0) for (const a of as) if (a.order !== 'advance') advance([a], C.find((c) => c.city && G.own[c.i] === 'RU' && gdist(c.i, a.front[0]) < 9).i, true); step(); u = G.units.find((v) => v.side === 'UA' && v.fight >= 0); } const n = u.fight, a = G.armies[u.army]; hold([a]); console.assert(armyUnits(a).every((v) => v.fight < 0), 'Hold did not stop the attack');
      u.spent = G.day + 1; console.assert(!plan([u], n).length && !order(new Set([u.id]), n) && u.spent === G.day + 1, 'a worn-out division was sent to attack'); }
    { newGame('ua', 'UA', 5); const home = (n) => G.own[n] === 'UA' && !G.front.UA.includes(n), p = C.find((c) => home(c.i) && c.nb.some(home)).i, b = C[p].nb.find(home), six = G.units.filter((u) => u.side === 'UA').slice(0, 6); G.units = G.units.filter((u) => six.includes(u) || (u.at !== p && u.at !== b)); G.at[p] = []; G.at[b] = []; six.forEach((u, i) => { if (G.at[u.at].includes(u)) G.at[u.at].splice(G.at[u.at].indexOf(u), 1); u.at = i < 3 ? p : b; G.at[u.at].push(u); u.org = i < 3 ? 95 : 20; }); halt(new Set(six.map((u) => u.id))); order(new Set([six[0].id]), b); for (let k = 0; k < PER * 2; k++) step(); console.assert(six[0].at === b && G.at[b].length === 3 && G.at[p].length === 3, 'two divisions in full cells did not change places'); }
    { newGame('ua', 'UA', 71, true); for (let k = 0; k < PER * 40; k++) step(); const own = C.filter((c) => G.own[c.i] === 'UA'), us = G.units.filter((u) => u.side === 'UA' && u.fed && !u.retreat); let bad = 0; for (let k = 0; k < 120; k++) { const u = us[(k * 7) % us.length], to = own[(k * 131) % own.length].i; if (to === u.at || !route('UA', u.at, to, true)) continue; order(new Set([u.id]), to); if (u.path.some((n) => G.own[n] !== 'UA')) bad++; } console.assert(!bad, bad + ' moves behind the own line went through the enemy'); }
    { let bad = 0, both = 0; for (let s = 1; s <= 60; s++) { newGame('rnd', 'BL', s * 7919); if (G.front.BL.length < 4 || !G.armies.some((a) => a.side === 'BL')) bad++; if (both || !G.war['GR|RD'] || G.war['GR|BL']) continue; const by = (n, t) => C[n].nb.flatMap((j) => G.at[j]).find((u) => u.side === t), c = C.find((q) => G.own[q.i] === 'RD' && foesIn(q.i, 'BL').length && by(q.i, 'BL') && by(q.i, 'GR')); if (!c) continue; both = 1; let told = 0; W.on = (k, b) => { if (k === 'battle' && b.n === c.i) told++; }; for (const t of ['BL', 'GR']) { const u = by(c.i, t); u.hand = true; u.path = u.aim = [c.i]; G.units.splice(G.units.indexOf(u), 1); G.units.unshift(u); } step(); step(); console.assert(G.battles[c.i] && G.battles[c.i].side === 'BL' && G.battles[c.i + '|GR'] && told === 2, 'two countries attack one cell: a battle is hidden, or announced ' + told + ' times'); W.on = () => {}; } console.assert(!bad && both, bad + ' random wars without a front, or no cell with two attackers was found'); }
    { newGame('ua', 'UA', 5); const home = (n) => G.own[n] === 'UA' && !G.front.UA.includes(n), ring = C.find((c) => home(c.i) && c.nb.length === 6 && c.nb.every(home)), a = ring.nb[0], c = ring.nb.slice().sort((x, y) => gdist(y, a) - gdist(x, a))[0], v = G.units.find((q) => q.side === 'RU'), u = G.units.find((q) => q.side === 'UA'), foe = (n) => { G.own[n] = 'RU'; put(v, n); v.org = 100; v.stun = 1e9; }; G.units = [u, v]; for (const L of G.at) L.length = 0; G.at[u.at].push(u); G.at[v.at].push(v); put(u, a); u.org = 100; let cut = 0; W.on = (k) => { if (k === 'blocked') cut++; };
      order(new Set([u.id]), c); const n = u.path[0]; foe(n); step(); console.assert(u.path.length && u.path[0] !== n && u.path.every((j) => G.own[j] === 'UA') && u.fight < 0 && !cut, 'a division did not go round an enemy who stepped into its road');
      const to = u.path[0]; order(new Set([u.id]), to); foe(to); step(); console.assert(!u.path.length && u.fight < 0 && cut === 1, 'a division attacked an enemy who took the place it was sent to'); order(new Set([u.id]), to); for (let k = 0; k < PER * 2 && u.fight !== to; k++) step(); console.assert(u.fight === to, 'a division did not attack the enemy it was pointed at'); W.on = () => {}; }
    { newGame('ua', 'UA', 5); const ru = (n) => G.own[n] === 'RU', c = C.find((q) => ru(q.i) && q.nb.length === 6 && q.nb.filter(ru).length === 5 && q.nb.some((j) => G.own[j] === 'UA')), from = c.nb.find((j) => !ru(j)), next = c.nb.slice().sort((x, y) => gdist(y, from) - gdist(x, from))[0], [t, i] = ['arm', 'inf'].map((k) => G.units.find((q) => q.side === 'UA' && q.type === k)), drive = (n) => { order(new Set([t.id]), n); for (let k = 0; k < PER * 4 && t.at !== n; k++) step(); };
      G.units = [t, i]; for (const L of G.at) L.length = 0; for (const q of G.units) { q.at = from; q.org = 100; G.at[from].push(q); }
      drive(c.i); console.assert(t.at === c.i && i.path[i.path.length - 1] === c.i, 'no infantry came up behind the tank'); halt(new Set([i.id])); drive(next); for (let k = 0; k < PER * 1.5; k++) step(); console.assert(t.at === next && i.at !== c.i && G.own[c.i] === 'UA', 'ground a tank had just won went back by itself');
      for (const j of c.nb) G.own[j] = 'UA'; G.dirty = true; step(); release(new Set([t.id])); const a = G.armies[t.army]; runArmy(a); console.assert(!t.path.length, 'a tank left won ground that nobody else held'); put(i, next); runArmy(a); console.assert(t.path[0] === c.i, 'a tank relieved by infantry did not go back behind the line'); }
    { newGame('ua', 'UA', 5); const ru = (n) => G.own[n] === 'RU', c = C.find((q) => ru(q.i) && q.terr === 'plain' && !q.riv.some(Boolean) && q.nb.some((j) => G.own[j] === 'UA') && q.nb.some((j) => ru(j) && !G.front.RU.includes(j))), from = c.nb.find((j) => G.own[j] === 'UA'), rear = c.nb.find((j) => ru(j) && !G.front.RU.includes(j)), [a, b] = G.units.filter((q) => q.side === 'UA' && q.type === 'inf'), [v, w] = G.units.filter((q) => q.side === 'RU' && q.type === 'inf'), sent = [];
      G.units = [a, b, v, w]; for (const L of G.at) L.length = 0; for (const [q, n] of [[a, from], [b, from], [v, c.i], [w, rear]]) { q.at = n; q.org = 100; q.dig = q === v ? 0.4 : 0; G.at[n].push(q); } const f = forecast([a, b], c.i); console.assert(f.help === w, 'the forecast does not count the reserve behind the enemy'); W.on = (k, d) => { if (k === 'relief') sent.push(d.u); }; order(new Set([a.id, b.id]), c.i); for (let k = 0; k < PER && !sent.length; k++) step(); console.assert(sent[0] === w && w.path[w.path.length - 1] === c.i, 'the enemy sent no reserve to a battle it could save'); G.sides.UA.shells = 1; const at = w.at; console.assert(barrage('UA', at), 'the reserve could not be shelled'); for (let k = 0; k < PER - 2; k++) step(); console.assert(w.dead || w.at === at, 'a shelled reserve marched on'); W.on = () => {}; }
    { newGame('ua', 'UA', 5); const A = G.armies.find((q) => q.side === 'UA'), n = A.front[0]; advance([A], C.find((q) => q.city && G.own[q.i] === 'RU').i); G.own[n] = 'RU'; G.breach.push({ n, by: 'RU', from: 'UA', d: G.day }); runArmy(A); console.assert(/^closing a breach/.test(A.note) && A.tgt < 0 && A.order === 'advance', 'an army went on attacking with the enemy behind it'); }
    W.on = on; res.push('ms ' + Math.round(performance.now() - t0)); G = null; return res; };

  Object.defineProperty(W, 'G', { get: () => G }); // the war being played
  return Object.assign(W, { C, GRID, SP, STACK, PER, TYPE, TERR, META, SHELLS, NAME, divs, ord, clamp, h2, cellAt, gdist, near, hostile, passable, foesIn, friendsIn, near2, newGame, step, vp, odds, play, defOf, atkOf, reach, barrage, armyUnits, route, plan, forecast, advice, order, halt, fallBack, fit, relief, goNow, release, hold, advance, give, say, neck });
})();
