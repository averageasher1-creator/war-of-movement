/* Shared widgets for the drafts: tooltips, portrait slots, icons, audio slots, painted scenes and the superevent screen. */
(function () {
  'use strict';
  const K = (globalThis.Kit = {});
  const esc = (K.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));

  /* ---- tooltips: any element with data-tip (HTML allowed), or Kit.tip(html, x, y) from a canvas */
  let tipEl;
  K.tip = function (html, x, y) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'tip'; document.body.appendChild(tipEl); }
    if (!html) { tipEl.style.display = 'none'; return; }
    tipEl.innerHTML = html; tipEl.style.display = 'block';
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    tipEl.style.left = Math.max(4, Math.min(innerWidth - w - 4, x + 16)) + 'px';
    tipEl.style.top = Math.max(4, y + 20 + h > innerHeight ? y - h - 10 : y + 20) + 'px';
  };
  let wait = 0, asked = false, touched = [0, 0];
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') { if (Math.hypot(e.clientX - touched[0], e.clientY - touched[1]) > 10) clearTimeout(wait); return; }
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (t) K.tip(t.dataset.tip, e.clientX, e.clientY); else if (!e.target.closest || !e.target.closest('canvas')) K.tip(null);
  });
  document.addEventListener('pointerdown', (e) => { // a finger cannot hover: it asks by holding a button for a moment, and lifting it then does not press the button. On anything that is no button a touch is enough
    if (tipEl && tipEl.contains(e.target)) return; K.tip(null); clearTimeout(wait); asked = false; touched = [e.clientX, e.clientY]; const t = e.pointerType === 'touch' && e.target.closest('[data-tip]'), b = e.target.closest('button'); if (!t) return;
    const ask = () => { asked = !!b; K.tip(t.dataset.tip, ...touched); const w = tipEl.offsetWidth, h = tipEl.offsetHeight; tipEl.style.left = Math.max(4, Math.min(innerWidth - w - 4, touched[0] - w / 2)) + 'px'; tipEl.style.top = (touched[1] > h + 34 ? touched[1] - h - 28 : touched[1] + 34) + 'px'; }; if (b) wait = setTimeout(ask, 450); else ask();
  }, true);
  for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, () => clearTimeout(wait), true);
  document.addEventListener('click', (e) => { if (asked) { asked = false; e.stopPropagation(); e.preventDefault(); } }, true);

  /* ---- icons: stroke glyphs on a 24 grid, no emoji */
  const IC = {
    treasury: 'M4 8c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 8v4c0 1.7 3.6 3 8 3s8-1.3 8-3V8M4 12v4c0 1.7 3.6 3 8 3s8-1.3 8-3v-4',
    men: 'M4 14a8 8 0 0116 0v2H4zM2 16h20M9 6.6V10M12 6v3',
    industry: 'M3 20V10l6 4v-4l6 4V5h4v15zM7 17h2M12 17h2',
    stability: 'M4 20h16M6 20V10M10 20V10M14 20V10M18 20V10M3 10h18L12 4z',
    support: 'M4 10v4h3l6 4V6l-6 4zM17 9a4 4 0 010 6M19.5 6.5a8 8 0 010 11',
    ladder: 'M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8',
    shell: 'M9 21V10c0-3 1.5-6 3-7 1.5 1 3 4 3 7v11zM9 17h6',
    drone: 'M5 5l4 4M19 5l-4 4M5 19l4-4M19 19l-4-4M9 9h6v6H9zM3 5h4M17 5h4M3 19h4M17 19h4',
    missile: 'M5 19l3-1 9-9c1.500-1.500 2-4 2-5-1 0-3.500.5-5 2l-9 9zM13 6l5 5M5 19l-1 1',
    shield: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z',
    rail: 'M7 3v18M17 3v18M7 6h10M7 10h10M7 14h10M7 18h10',
    gov: 'M3 21h18M5 21V11M9 21V11M15 21V11M19 21V11M2 11h20L12 4zM12 4V2',
    tree: 'M12 3v5M12 8H6v4M12 8h6v4M6 12v0M4 12h4v4H4zM16 12h4v4h-4zM10 3h4M6 16v2M18 16v2M4 18h4v3H4zM16 18h4v3h-4z',
    paper: 'M4 4h13v16H6a2 2 0 01-2-2zM17 8h3v10a2 2 0 01-2 2M7 8h7M7 12h7M7 16h4',
    ops: 'M4 18c4-1 6-4 7-8M11 10l-3 1M11 10l1 3M14 5l5 5M19 5l-5 5M4 6h3M4 10h2',
    home: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6',
    staff: 'M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.500-.5z',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 9a3 3 0 100 6 3 3 0 000-6z',
    people: 'M8 11a3 3 0 100-6 3 3 0 000 6zM16 11a3 3 0 100-6 3 3 0 000 6zM2 20c0-3 2.500-5 6-5s6 2 6 5M14 15.500c.6-.3 1.300-.5 2-.5 3.500 0 6 2 6 5',
    oil: 'M12 3c3 4 5 7 5 10a5 5 0 01-10 0c0-3 2-6 5-10z',
  };
  K.icon = (n) => `<svg viewBox="0 0 24 24"><path d="${IC[n] || IC.staff}" stroke-linejoin="round" stroke-linecap="round"/></svg>`;

  /* ---- portrait slots. Drop portraits/<slot>.jpg in the folder and list it in CREDITS.md; until then a silhouette shows. */
  K.portrait = (slot, name, cls) => `<figure class="pt ${cls || ''}" data-tip="<b>${esc(name)}</b><br>Portrait slot: portraits/${esc(slot)}.jpg<br><span style='opacity:.7'>Empty until a licensed photo is supplied.</span>">
    <svg viewBox="0 0 80 100"><rect width="80" height="100" fill="#1b1512"/><ellipse cx="40" cy="38" rx="16" ry="19" fill="#4a3d33"/><path d="M8 100c0-24 14-36 32-36s32 12 32 36z" fill="#3a2f28"/><path d="M30 64l10 14 10-14" fill="none" stroke="#1b1512" stroke-width="2"/></svg>
    <img src="portraits/${esc(slot)}.jpg" alt="" onerror="this.remove()"><figcaption>${esc(name)}</figcaption></figure>`;

  /* ---- audio slots: audio/<slot>.mp3 plays if the file is there. */
  let playing = null;
  K.audio = function (slot, otherwise) { K.stopAudio(); try { const a = (playing = new Audio('audio/' + slot + '.mp3')); a.volume = 0.8; a.play().catch(() => { if (playing === a && otherwise) otherwise(); }); } catch (e) { /* no file yet */ } }; // otherwise: what to play while the slot is empty
  K.stopAudio = function () { if (playing) { playing.pause(); playing = null; } };

  /* ---- painted scenes: layered silhouettes in black, blood red and bone */
  function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
  const DEFS = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060505"/><stop offset=".55" stop-color="#1c0d0b"/><stop offset=".8" stop-color="#5a1712"/><stop offset="1" stop-color="#a02a1f"/></linearGradient>
    <radialGradient id="fl"><stop offset="0" stop-color="#fff2d0"/><stop offset=".25" stop-color="#e8773f" stop-opacity=".85"/><stop offset="1" stop-color="#a02a1f" stop-opacity="0"/></radialGradient>
    <radialGradient id="lamp"><stop offset="0" stop-color="#f3e6c4"/><stop offset=".3" stop-color="#d9b676" stop-opacity=".5"/><stop offset="1" stop-color="#d9b676" stop-opacity="0"/></radialGradient>
    <linearGradient id="gnd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1210"/><stop offset="1" stop-color="#050404"/></linearGradient></defs>`;
  const wrap = (body) => `<svg class="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${DEFS}${body}</svg>`;
  const SC = {};
  /* The front at night: guns on a winter steppe, the horizon burning. */
  SC.front = function (seed) {
    const r = rng(seed || 7); let s = `<rect width="1600" height="900" fill="url(#sky)"/>`;
    for (let i = 0; i < 9; i++) { const x = 80 + r() * 1440, rad = 60 + r() * 190; s += `<ellipse cx="${x}" cy="${588 - r() * 8}" rx="${rad * 1.5}" ry="${rad * 0.75}" fill="url(#fl)" opacity="${0.35 + r() * 0.6}"/>`; }
    for (let i = 0; i < 6; i++) { const x = 100 + r() * 1400, w = 30 + r() * 50, h = 160 + r() * 260, lean = (r() - 0.3) * 160; s += `<path d="M${x} 590 C${x - w} ${590 - h * 0.4} ${x + lean * 0.5 - w * 2} ${590 - h * 0.8} ${x + lean} ${590 - h} C${x + lean + w * 3} ${590 - h * 0.8} ${x + w * 1.5} ${590 - h * 0.4} ${x + w} 590z" fill="#0b0707" opacity=".42"/>`; }
    for (let i = 0; i < 14; i++) { const x = r() * 1600, y = 120 + r() * 380, len = 60 + r() * 160; s += `<line x1="${x}" y1="${y}" x2="${x + len}" y2="${y - len * 0.42}" stroke="#f1d9a0" stroke-width="${1 + r() * 1.5}" opacity="${0.15 + r() * 0.5}" stroke-linecap="round"/>`; }
    let tree = 'M0 600'; for (let x = 0; x <= 1600; x += 9) tree += ` L${x} ${596 - (r() > 0.6 ? r() * 34 : r() * 9)}`; s += `<path d="${tree} L1600 900 L0 900z" fill="#0a0707"/>`;
    for (const px of [230, 610, 1010, 1420]) { const h = 150 + r() * 40, y = 600; s += `<g stroke="#0a0707" stroke-width="5" fill="none"><path d="M${px - 26} ${y}L${px - 7} ${y - h}L${px + 7} ${y - h}L${px + 26} ${y}M${px - 46} ${y - h * 0.62}h92M${px - 34} ${y - h * 0.82}h68M${px - 20} ${y - h * 0.3}L${px + 14} ${y - h * 0.62}M${px + 20} ${y - h * 0.3}L${px - 14} ${y - h * 0.62}"/></g>`; }
    s += `<rect y="640" width="1600" height="260" fill="url(#gnd)"/>`;
    for (let i = 0; i < 4; i++) { const x = 170 + i * 390 + r() * 60, y = 800 + (i % 2) * 34, k = 1.25 - (i % 2) * 0.18; s += `<g transform="translate(${x} ${y}) scale(${k})" fill="#030202"><rect x="-10" y="-150" width="250" height="17" transform="rotate(-27)"/><rect x="216" y="-156" width="34" height="29" transform="rotate(-27)"/><path d="M-70 4L20 -42L62 -42L140 4L140 26L-70 26z"/><circle cx="-18" cy="26" r="33"/><circle cx="96" cy="26" r="33"/><path d="M-70 20L-240 62L-240 74L-60 34z"/></g>`; }
    for (let i = 0; i < 200; i++) s += `<circle cx="${r() * 1600}" cy="${r() * 900}" r="${0.7 + r() * 1.7}" fill="#efe6cf" opacity="${0.08 + r() * 0.4}"/>`;
    return wrap(s);
  };
  /* A Moscow street in December: facades, a Kremlin tower at the far end, a crowd with lights. */
  SC.square = function (seed) {
    const r = rng(seed || 14); let s = `<rect width="1600" height="900" fill="url(#sky)"/><ellipse cx="800" cy="560" rx="560" ry="250" fill="url(#fl)" opacity=".4"/>`;
    s += `<g fill="#0a0707"><path d="M770 610L770 410L784 398L784 330L792 322L792 262L797 250L800 168L803 250L808 262L808 322L816 330L816 398L830 410L830 610z"/><path d="M800 150l4 11 11 0-9 7 4 11-10-7-10 7 4-11-9-7 11 0z" fill="#c2352b"/><rect x="520" y="520" width="560" height="100"/>`;
    for (let x = 520; x < 1080; x += 26) s += `<path d="M${x} 520v-15h8v9h9v-9h9v15z"/>`;
    s += `</g>`;
    const wall = (side) => {
      let o = ''; const d = side ? 1 : -1, x0 = side ? 1600 : 0;
      for (let b = 0; b < 5; b++) {
        const xa = x0 - d * b * 132, xb = x0 - d * (b + 1) * 132, top = 80 + b * 78 + r() * 26, ta = top - 26, bot = 900 - b * 48;
        o += `<path d="M${xa} ${ta}L${xb} ${top}L${xb} ${bot - 48}L${xa} ${bot}z" fill="${['#070505', '#0c0808', '#120b0a', '#170d0b', '#1c100d'][b]}"/>`;
        for (let fl = 0; fl < 8 - b; fl++) for (let wn = 0; wn < 4; wn++) if (r() > 0.5) { const t = (wn + 0.5) / 4, x = xa + (xb - xa) * t, y = top + 34 + fl * (56 - b * 5); o += `<rect x="${x - 7}" y="${y}" width="14" height="${23 - b * 2}" fill="${r() > 0.82 ? '#c2352b' : '#e2c98c'}" opacity="${0.2 + r() * 0.6}"/>`; }
      }
      return o;
    };
    s += wall(0) + wall(1);
    s += `<path d="M0 900L560 610L1040 610L1600 900z" fill="#0d0908"/><path d="M620 640L760 610L840 610L980 640L1300 900L300 900z" fill="#1a1412" opacity=".7"/>`;
    for (const [x, y, k] of [[420, 690, 1.1], [1180, 690, 1.1], [565, 628, 0.6], [1035, 628, 0.6]]) s += `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-3" y="-190" width="6" height="190" fill="#050404"/><circle cy="-196" r="80" fill="url(#lamp)"/><circle cy="-196" r="9" fill="#f3e6c4"/></g>`;
    for (let row = 0; row < 7; row++) {
      const y = 650 + row * 40, k = 0.42 + row * 0.2, n = Math.round(46 - row * 4);
      for (let i = 0; i < n; i++) {
        const x = 800 + (i - n / 2 + r()) * (1700 / n) * (0.5 + row * 0.12), hh = 30 * k;
        if (x < -40 || x > 1640) continue;
        s += `<g fill="${row > 4 ? '#020101' : '#080505'}"><circle cx="${x}" cy="${y - hh * 1.9}" r="${hh * 0.42}"/><path d="M${x - hh * 0.8} ${y + hh * 2}L${x - hh * 0.72} ${y - hh}Q${x} ${y - hh * 1.7} ${x + hh * 0.72} ${y - hh}L${x + hh * 0.8} ${y + hh * 2}z"/></g>`;
        if (r() > 0.8) s += `<circle cx="${x + hh * 0.5}" cy="${y - hh * 1.1}" r="${2 + k * 2.4}" fill="#f6ecd0"/><circle cx="${x + hh * 0.5}" cy="${y - hh * 1.1}" r="${14 * k}" fill="url(#lamp)" opacity=".55"/>`;
      }
      if (row === 2 || row === 4) for (let b = 0; b < 3; b++) { const x = 380 + b * 400 + r() * 100, h = 190 * k; s += `<rect x="${x}" y="${y - h}" width="${5 * k}" height="${h}" fill="#050404"/><path d="M${x + 5 * k} ${y - h}q${50 * k} ${-13 * k} ${100 * k} 0v${58 * k}q${-50 * k} ${13 * k} ${-100 * k} 0z" fill="#a8261c"/>`; }
    }
    for (let i = 0; i < 300; i++) s += `<circle cx="${r() * 1600}" cy="${r() * 900}" r="${0.8 + r() * 2.1}" fill="#efe6cf" opacity="${0.1 + r() * 0.5}"/>`;
    return wrap(s);
  };
  /* A chamber with one empty, lit seat. */
  SC.chamber = function (seed) {
    const r = rng(seed || 3); let s = `<rect width="1600" height="900" fill="#0b0807"/><ellipse cx="800" cy="980" rx="900" ry="560" fill="#1d0f0c"/>`;
    const lit = [3, 9];
    for (let row = 0; row < 7; row++) { const n = 13 + row * 3, rad = 330 + row * 92; for (let i = 0; i < n; i++) { const a = Math.PI * (1.12 + (0.76 * i) / (n - 1)), x = 800 + Math.cos(a) * rad * 1.3, y = 1030 + Math.sin(a) * rad * 0.82, k = 0.65 + row * 0.12, me = row === lit[0] && i === lit[1];
      s += me ? `<circle cx="${x}" cy="${y - 20}" r="130" fill="url(#lamp)" opacity=".85"/><rect x="${x - 21 * k}" y="${y - 46 * k}" width="${42 * k}" height="${60 * k}" rx="4" fill="#e9dfc6"/>` : `<rect x="${x - 21 * k}" y="${y - 46 * k}" width="${42 * k}" height="${60 * k}" rx="4" fill="#2a1512"/><circle cx="${x}" cy="${y - 58 * k}" r="${15 * k}" fill="#050303"/><path d="M${x - 25 * k} ${y + 16 * k}q0 ${-56 * k} ${25 * k} ${-56 * k}t${25 * k} ${56 * k}z" fill="#050303"/>`; } }
    s += `<rect x="560" y="60" width="480" height="150" fill="#140b09"/><rect x="590" y="88" width="420" height="94" fill="#7d1c15"/><rect y="0" width="1600" height="900" fill="url(#sky)" opacity=".28"/>`;
    for (let i = 0; i < 120; i++) s += `<circle cx="${r() * 1600}" cy="${r() * 900}" r="${0.6 + r()}" fill="#efe6cf" opacity="${0.05 + r() * 0.12}"/>`;
    return wrap(s);
  };
  /* Towers and a falling line: money. */
  SC.towers = function (seed) {
    const r = rng(seed || 5); let s = `<rect width="1600" height="900" fill="url(#sky)"/>`;
    for (let i = 0; i < 16; i++) { const x = i * 104 + r() * 30, w = 60 + r() * 60, h = 220 + r() * 520; s += `<path d="M${x} 900V${900 - h}l${w * 0.5} ${-30 - r() * 60}l${w * 0.5} ${30}V900z" fill="${i % 3 ? '#0a0707' : '#140c0a'}"/>`; for (let k = 0; k < h / 26; k++) for (let c = 0; c < 4; c++) if (r() > 0.62) s += `<rect x="${x + 8 + c * (w - 16) / 4}" y="${900 - h + 22 + k * 26}" width="${(w - 16) / 6}" height="11" fill="#e2c98c" opacity="${0.15 + r() * 0.5}"/>`; }
    s += `<path d="M0 330L200 300L380 360L560 340L740 440L900 420L1080 560L1260 540L1420 680L1600 700" fill="none" stroke="#c2352b" stroke-width="9"/>`;
    return wrap(s);
  };
  K.scene = (name, seed) => (SC[name] || SC.front)(seed);

  /* ---- superevent: full screen, rare. o: {kicker, title, quote, cite, body, bullets, button, scene, seed, audio, onClose}, and if wanted art (an element to show instead of the scene) and cue (what to play while the audio slot is empty) */
  K.superevent = function (o) {
    const el = document.createElement('div'); el.className = 'super';
    el.innerHTML = `${o.art ? '' : K.scene(o.scene, o.seed)}<div class="sgrain grainbg"></div>
      <div class="stop"><span class="skick">${esc(o.kicker)}</span><h1>${o.title}</h1></div>
      <div class="sbot"><blockquote>&ldquo;${esc(o.quote)}&rdquo;<cite>${esc(o.cite)}</cite></blockquote>
      <div class="sside"><p>${o.body}</p>${o.bullets ? '<ul>' + o.bullets.map((b) => `<li>${b}</li>`).join('') + '</ul>' : ''}
      <button class="sgo">${esc(o.button)}</button><div class="saud" data-tip="Drop a track at audio/${esc(o.audio)}.mp3 and it plays when this screen opens.">Music slot: audio/${esc(o.audio)}.mp3</div></div></div>`;
    if (o.art) el.prepend(o.art); document.body.appendChild(el); K.audio(o.audio, o.cue);
    el.querySelector('.sgo').onclick = () => { K.stopAudio(); el.remove(); if (o.onClose) o.onClose(); };
    return el;
  };
})();
