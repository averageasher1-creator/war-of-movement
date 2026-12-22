/* The draft theatre: the Russia–Ukraine front, drawn by hand in degrees (approximate, from memory, not survey data).
   Makes a terrain raster, a province for every land pixel (nearest town inside the same country) and a camera.
   shortcut: hand-drawn borders and a guessed late-2026 front line, replace with a real map source once one is chosen. */
(function () {
  'use strict';
  const TH = (globalThis.TH = {});
  const B = (TH.bbox = { lon0: 28.6, lon1: 42.6, lat0: 44.2, lat1: 53.0 });
  const W = (TH.W = 1400), PX = W / (B.lon1 - B.lon0), PY = PX / Math.cos((48.6 * Math.PI) / 180), H = (TH.H = Math.round((B.lat1 - B.lat0) * PY));
  const X = (TH.x = (lon) => (lon - B.lon0) * PX), Y = (TH.y = (lat) => (B.lat1 - lat) * PY);
  TH.kmPerPx = 111 / PY;

  /* Black Sea, Kerch strait and Sea of Azov as one ring; the Syvash as a second. */
  const SEA = [[28.6,44.2, 28.6,44.75, 29.0,44.85, 29.6,45.15, 29.75,45.45, 30.0,45.8, 30.25,46.0, 30.5,46.1, 30.75,46.35, 30.76,46.5, 31.0,46.6, 31.4,46.62, 31.9,46.66,
    32.3,46.56, 32.55,46.6, 32.35,46.5, 31.55,46.5, 31.8,46.3, 32.2,46.15, 32.9,46.08, 33.3,46.12, 33.62,46.1, 33.72,46.0, 33.62,45.9, 33.0,45.75, 32.5,45.4, 32.55,45.33,
    33.0,45.2, 33.4,45.17, 33.6,45.0, 33.52,44.63, 33.4,44.55, 33.75,44.39, 34.15,44.5, 34.4,44.68, 35.0,44.83, 35.4,45.03, 35.85,45.0, 36.2,45.03, 36.42,45.1, 36.55,45.3,
    36.62,45.44, 36.4,45.47, 35.8,45.45, 35.4,45.3, 35.3,45.32, 35.05,45.75, 34.88,46.15, 35.2,46.3, 35.5,46.42, 35.9,46.6, 36.2,46.65, 36.8,46.75, 37.1,46.9, 37.55,47.08,
    38.1,47.1, 38.6,47.15, 38.9,47.2, 39.3,47.2, 39.25,47.05, 38.6,46.95, 38.25,46.7, 38.1,46.4, 38.15,46.05, 37.8,45.7, 37.4,45.35, 36.95,45.37, 36.8,45.42, 36.72,45.33,
    36.7,45.2, 36.62,45.1, 36.8,45.08, 37.1,45.0, 37.3,44.9, 37.8,44.7, 38.05,44.55, 38.6,44.3, 38.8,44.2],
    [34.0,46.02, 34.5,45.99, 34.8,45.96, 34.9,45.7, 34.6,45.84, 34.2,45.92]];
  /* Sovereign territory (recognised borders). The rings may run out to sea; the land mask trims them. Russia is the rest. */
  const UA = [28.6,53.0, 28.6,51.5, 29.3,51.4, 30.55,51.28, 30.6,51.6, 31.0,52.05, 31.78,52.1, 32.4,52.3, 33.2,52.35, 33.8,52.35, 34.15,51.8, 34.4,51.25, 35.1,51.2, 35.4,50.6,
    35.65,50.38, 36.3,50.32, 37.0,50.38, 37.5,50.28, 38.0,49.95, 38.9,49.82, 39.3,49.82, 40.13,49.6, 40.15,49.25, 39.8,48.9, 39.95,48.3, 39.8,47.85, 38.85,47.85, 38.3,47.55,
    38.22,47.0, 37.0,46.2, 36.66,45.5, 36.66,45.0, 36.0,44.2, 28.6,44.2];
  const BY = [28.6,53.0, 28.6,51.5, 29.3,51.4, 30.55,51.28, 30.6,51.6, 31.0,52.05, 31.78,52.1, 31.6,52.55, 31.55,53.0];
  const MD = [28.6,48.15, 29.15,47.95, 29.25,47.45, 29.6,47.35, 29.95,46.85, 30.1,46.42, 29.7,46.38, 29.2,46.5, 28.95,46.05, 28.6,45.85];
  const RO = [28.6,45.28, 29.3,45.42, 29.72,45.2, 29.72,44.2, 28.6,44.2];
  TH.rivers = [
    { n: 'Dnipro', w: 3.2, p: [30.75,53.0, 30.6,52.4, 30.75,51.9, 30.55,51.2, 30.55,50.45, 31.0,50.05, 31.45,49.75, 32.06,49.47, 32.8,49.2, 33.42,49.07, 34.1,48.7, 34.6,48.52, 35.05,48.47, 35.2,48.15, 35.1,47.85, 34.95,47.6, 34.4,47.55, 33.9,47.2, 33.37,46.78, 32.9,46.68, 32.62,46.62, 32.3,46.56] },
    { n: 'Siverskyi Donets', w: 1.8, p: [36.6,50.6, 36.75,50.1, 36.7,49.84, 37.0,49.45, 37.26,49.22, 37.8,49.0, 38.43,48.92, 39.0,48.75, 39.6,48.6, 40.0,48.3, 40.6,47.95, 40.9,47.6] },
    { n: 'Don', w: 2.6, p: [39.1,53.0, 39.2,51.65, 39.6,50.95, 40.3,50.1, 41.3,49.6, 42.6,49.3] },
    { n: 'Don', w: 2.8, p: [42.6,47.7, 41.8,47.6, 40.9,47.6, 40.2,47.45, 39.72,47.2, 39.3,47.18] },
    { n: 'Desna', w: 1.6, p: [30.55,50.55, 30.95,51.05, 31.3,51.5, 32.5,51.9, 33.3,52.0, 33.7,52.6] },
    { n: 'Southern Bug', w: 1.6, p: [31.9,46.66, 32.0,46.97, 31.33,47.57, 30.9,48.0, 29.9,48.4, 28.6,48.9] },
    { n: 'Dniester', w: 1.6, p: [30.5,46.1, 30.1,46.42, 29.6,46.85, 29.2,47.4, 28.9,47.9, 28.6,48.15] },
    { n: 'Oskil', w: 1.4, p: [37.3,49.25, 37.65,49.7, 37.9,50.2, 37.85,51.0] },
    { n: 'Kuban', w: 1.6, p: [37.4,45.35, 38.2,45.15, 38.97,45.04, 40.5,45.0, 41.6,44.6] },
    { n: 'Psel', w: 1.2, p: [33.6,49.0, 34.0,49.6, 34.3,50.3, 34.8,50.9, 35.6,51.2] },
  ];
  /* Uplands: lon, lat, radius in degrees, height. */
  const HILLS = [[38.6,48.15,1.1,0.55], [34.3,44.62,0.45,1.3], [35.0,44.9,0.3,0.8], [36.8,51.7,1.6,0.4], [30.2,49.2,1.4,0.35], [38.3,44.45,0.5,1.2], [39.6,44.3,0.8,1.5], [36.6,47.4,0.7,0.3], [39.5,49.8,1.0,0.3], [29.3,48.0,0.9,0.4]];

  /* Towns. s: sovereign is worked out from the map; c: who holds it on 1 January 2027; src: supply enters here; port. */
  const N = (TH.nodes = [
    ['kyiv','Kyiv',30.52,50.45,'UA',{cap:1,src:1,big:1}], ['zhyt','Zhytomyr',28.72,50.25,'UA',{src:1}], ['chern','Chernihiv',31.29,51.49,'UA'], ['nizh','Nizhyn',31.88,51.05,'UA'],
    ['kono','Konotop',33.2,51.24,'UA'], ['sumy','Sumy',34.8,50.91,'UA'], ['okht','Okhtyrka',34.9,50.31,'UA'], ['polt','Poltava',34.55,49.59,'UA'], ['lubn','Lubny',33.0,50.02,'UA'],
    ['khar','Kharkiv',36.25,49.99,'UA',{big:1}], ['kup','Kupiansk',37.62,49.71,'UA'], ['izi','Izium',37.26,49.21,'UA'], ['loz','Lozova',36.27,48.89,'UA'], ['kram','Kramatorsk',37.56,48.74,'UA'],
    ['pavl','Pavlohrad',35.87,48.53,'UA'], ['dnip','Dnipro',35.04,48.46,'UA',{big:1}], ['zap','Zaporizhzhia',35.14,47.84,'UA',{big:1}], ['nik','Nikopol',34.39,47.62,'UA'], ['kryv','Kryvyi Rih',33.39,47.91,'UA'],
    ['kher','Kherson',32.62,46.68,'UA'], ['myk','Mykolaiv',32.0,46.97,'UA'], ['ode','Odesa',30.73,46.52,'UA',{big:1,port:1,src:1}], ['izm','Izmail',28.9,45.6,'UA'], ['vozn','Voznesensk',31.33,47.57,'UA'],
    ['podil','Podilsk',29.6,47.8,'UA'], ['krop','Kropyvnytskyi',32.26,48.51,'UA'], ['krem','Kremenchuk',33.42,49.1,'UA'], ['cher','Cherkasy',32.06,49.42,'UA'], ['uman','Uman',30.22,48.75,'UA',{src:1}],
    ['bila','Bila Tserkva',30.11,49.8,'UA'],
    ['star','Starobilsk',38.9,49.28,'RU'], ['siev','Sievierodonetsk',38.49,48.95,'RU'], ['luh','Luhansk',39.3,48.57,'RU'], ['bakh','Bakhmut',38.0,48.6,'RU'], ['don','Donetsk',37.8,48.0,'RU',{big:1}],
    ['pokr','Pokrovsk',37.18,48.28,'RU'], ['voln','Volnovakha',37.5,47.6,'RU'], ['mar','Mariupol',37.55,47.12,'RU',{port:1}], ['berd','Berdiansk',36.8,46.78,'RU'], ['polo','Polohy',36.26,47.48,'RU'],
    ['tok','Tokmak',35.7,47.25,'RU'], ['mel','Melitopol',35.37,46.85,'RU'], ['ener','Enerhodar',34.65,47.42,'RU'], ['kakh','Nova Kakhovka',33.45,46.7,'RU'], ['skad','Skadovsk',32.9,46.14,'RU'],
    ['hen','Henichesk',34.75,46.2,'RU'], ['dzh','Dzhankoi',34.39,45.71,'RU'], ['yev','Yevpatoria',33.37,45.22,'RU'], ['simf','Simferopol',34.1,44.95,'RU'], ['sev','Sevastopol',33.55,44.62,'RU',{port:1}],
    ['feo','Feodosia',35.38,45.06,'RU'], ['kerch','Kerch',36.4,45.36,'RU'],
    ['klin','Klintsy',32.24,52.75,'RU',{src:1}], ['rylsk','Rylsk',34.68,51.57,'RU'], ['kursk','Kursk',36.19,51.73,'RU',{src:1,big:1}], ['belg','Belgorod',36.6,50.6,'RU'], ['osk','Stary Oskol',37.84,51.3,'RU'],
    ['valu','Valuyki',38.1,50.2,'RU'], ['voro','Voronezh',39.2,51.67,'RU',{src:1,big:1}], ['ross','Rossosh',39.57,50.2,'RU'], ['pavr','Pavlovsk',40.1,50.46,'RU'], ['borg','Borisoglebsk',42.1,51.37,'RU'],
    ['mill','Millerovo',40.4,48.92,'RU'], ['kam','Kamensk',40.27,48.32,'RU'], ['mor','Morozovsk',41.83,48.35,'RU'], ['rost','Rostov-on-Don',39.72,47.26,'RU',{src:1,big:1}], ['tag','Taganrog',38.9,47.24,'RU'],
    ['yeysk','Yeysk',38.3,46.68,'RU'], ['krasn','Krasnodar',38.97,45.04,'RU',{src:1,big:1}], ['novo','Novorossiysk',37.77,44.74,'RU',{port:1}], ['taman','Taman',36.95,45.22,'RU'], ['tikh','Tikhoretsk',40.1,45.85,'RU'],
    ['salsk','Salsk',41.54,46.47,'RU'],
    ['gomel','Gomel',31.0,52.43,'BY',{src:1}], ['mozyr','Mozyr',29.25,52.05,'BY'], ['chis','Chișinău',28.86,47.0,'N'], ['tul','Tulcea',28.9,45.0,'N'],
  ].map((a, i) => Object.assign({ i, id: a[0], name: a[1], lon: a[2], lat: a[3], c: a[4], x: X(a[2]), y: Y(a[3]) }, a[5] || {})));
  const byId = (TH.byId = {}); N.forEach((n) => (byId[n.id] = n));

  /* Lines of communication: 'A-B' rail (3), 'A=B' reads worse so: R rail, r road; ~ marks a river crossing, ! the Kerch bridge. */
  const L = ('zhyt R kyiv,zhyt r bila,bila R kyiv,bila r uman,uman r podil,podil R ode,uman r krop,bila r cher,kyiv R lubn,lubn R polt,polt R khar,kyiv R nizh,nizh r chern,chern r kyiv,nizh R kono,' +
    'kono r sumy,sumy r okht,okht r khar,okht r polt,cher r krem~,cher R krop,krem R polt,krem r dnip,krop R kryv,krop r vozn,vozn r myk,vozn r podil,myk r ode,myk R kher,kryv R myk,kryv R dnip,kryv r nik,' +
    'nik r zap,dnip R zap,dnip R pavl,pavl R loz,loz R khar,loz R kram,izi r kram,izi r khar,kup R khar,kup r izi,polt r dnip,pavl R pokr,kram r pokr,kram r bakh,kram r siev~,kup r star~,kup R valu,' +
    'khar R belg,sumy r kursk,kono r rylsk,chern r gomel,kyiv r mozyr,chern r klin,gomel R mozyr,gomel R klin,klin r rylsk,rylsk R kursk,kursk R belg,kursk R osk,osk R valu,osk R voro,belg r valu,valu r ross,' +
    'voro R ross,ross R mill,mill R kam,kam R rost,valu r star,star r siev,star r luh,mill r luh,kam r luh,luh r siev,luh R don,siev r bakh,bakh r don,don r pokr,don R voln,voln R mar,mar r tag,tag R rost,' +
    'don R tag,mar r berd,berd r mel,polo R voln,polo R tok,tok R mel,mel R hen,hen R dzh,mel r ener,mel r kakh,kakh r skad,kakh r dzh,zap r tok,zap r ener,zap r polo,pavl r polo,nik r ener~,kher r kakh~,' +
    'kher r skad~,kryv r kakh~,dzh R simf,dzh R feo,feo R kerch,simf R sev,simf r yev,simf r feo,kerch R taman!,taman R krasn,taman r novo,krasn R novo,krasn R tikh,tikh R rost,rost r yeysk,yeysk r krasn,' +
    'rost R salsk,salsk R tikh,kam R mor,voro R borg,ross r pavr,pavr r voro,ode r izm,sumy r kono').split(',');
  TH.links = L.map((s, i) => {
    const m = s.match(/^(\w+) (R|r) (\w+)([~!]?)$/); if (!m || !byId[m[1]] || !byId[m[3]]) throw new Error('bad link ' + s);
    return { i, a: byId[m[1]].i, b: byId[m[3]].i, rail: m[2] === 'R', river: m[4] === '~', bridge: m[4] === '!' };
  });
  N.forEach((n) => (n.links = []));
  TH.links.forEach((l) => { N[l.a].links.push(l); N[l.b].links.push(l); });
  TH.other = (l, i) => (l.a === i ? l.b : l.a);

  /* ---------------------------------------------------------------- raster */
  function mask(rings) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.beginPath();
    for (const r of rings) { for (let k = 0; k < r.length; k += 2) (k ? g.lineTo : g.moveTo).call(g, X(r[k]), Y(r[k + 1])); g.closePath(); }
    g.fill('evenodd');
    const d = g.getImageData(0, 0, W, H).data, o = new Uint8Array(W * H);
    for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    return o;
  }
  const hash = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3) * 0.15 + noise(x * 8.7, y * 8.7) * 0.08;

  let base = null;
  /* Land, countries, provinces, heights and edges. Does not depend on a palette; made once. */
  TH.base = function () {
    if (base) return base;
    const n = W * H, sea = mask(SEA), ua = mask([UA]), by = mask([BY]), md = mask([MD]), ro = mask([RO]);
    const country = new Uint8Array(n); // 0 sea, 1 UA, 2 RU, 3 BY, 4 neutral
    for (let i = 0; i < n; i++) country[i] = sea[i] ? 0 : md[i] || ro[i] ? 4 : by[i] ? 3 : ua[i] ? 1 : 2;
    N.forEach((p) => { p.s = ['', 'UA', 'RU', 'BY', 'N'][country[Math.round(p.y) * W + Math.round(p.x)]] || 'RU'; });
    const prov = new Int16Array(n).fill(-1), groups = [[], [], [], [], []];
    N.forEach((p) => groups[['', 'UA', 'RU', 'BY', 'N'].indexOf(p.s)].push(p));
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const g = groups[country[i]]; if (!country[i]) continue;
      let best = 1e12, bi = -1;
      for (let k = 0; k < g.length; k++) { const dx = g[k].x - x, dy = g[k].y - y, d = dx * dx + dy * dy; if (d < best) { best = d; bi = g[k].i; } }
      prov[i] = bi;
    }
    const h = new Float32Array(n), hb = HILLS.map((b) => [X(b[0]), Y(b[1]), b[2] * PX, b[3]]);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      let v = fbm(x / 110, y / 110) * 0.55 + fbm(x / 26 + 40, y / 26) * 0.22;
      for (const b of hb) { const dx = x - b[0], dy = y - b[1], d = (dx * dx + dy * dy) / (b[2] * b[2]); if (d < 4) v += b[3] * Math.exp(-d * 1.6) * (0.6 + 0.8 * noise(x / 9, y / 9)); }
      h[i] = v;
    }
    const edge = new Uint8Array(n); // 1 province line, 2 country line, 3 coast
    for (let y = 0, i = 0; y < H - 1; y++, i++) for (let x = 0; x < W - 1; x++, i++) {
      for (const j of [i + 1, i + W]) {
        if (!country[i] !== !country[j]) { edge[country[i] ? i : j] = 3; continue; }
        if (!country[i]) continue;
        if (country[i] !== country[j]) { edge[i] = Math.max(edge[i], 2); edge[j] = Math.max(edge[j], 2); } else if (prov[i] !== prov[j]) edge[i] = Math.max(edge[i], 1);
      }
    }
    return (base = { country, prov, h, edge });
  };
  TH.provAt = (wx, wy) => { const x = Math.round(wx), y = Math.round(wy); return x < 0 || y < 0 || x >= W || y >= H ? -1 : TH.base().prov[y * W + x]; };

  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  /* Paint the whole map into one canvas. ctrl[i] is who holds town i ('UA','RU','BY','N'); pal gives the colours. */
  TH.compose = function (ctrl, pal, canvas) {
    const { country, prov, h, edge } = TH.base(), n = W * H;
    const c = canvas || document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    if (!pal._t) { // terrain colours for this palette, once
      const t = (pal._t = new Uint8ClampedArray(n * 3));
      for (let y = 0, i = 0; y < H; y++) {
        const lat = B.lat1 - y / PY;
        for (let x = 0; x < W; x++, i++) {
          let col;
          if (!country[i]) { const dp = fbm(x / 160, y / 160 + 9); col = mix(pal.sea, pal.sea2, dp * 1.4 - 0.2 + (y / H) * 0.5); }
          else {
            const f = Math.min(1, Math.max(0, (lat - 49.7) / 2.2 + (fbm(x / 34 + 7, y / 34) - 0.5) * 1.8)), dr = Math.min(1, Math.max(0, (47.6 - lat) / 2.6 + (noise(x / 60, y / 60) - 0.5) * 0.5));
            col = mix(mix(pal.steppe, pal.forest, f), pal.dry, dr);
            col = mix(col, pal.hill, Math.min(1, Math.max(0, (h[i] - 0.62) * 1.5)));
            const sh = 1 + pal.relief * Math.max(-0.5, Math.min(0.5, ((h[i - 1] || h[i]) - (h[i + 1] || h[i]) + (h[i - W] || h[i]) - (h[i + W] || h[i])) * 9));
            const gr = 1 + (hash(x, y) - 0.5) * pal.grain;
            col = [col[0] * sh * gr, col[1] * sh * gr, col[2] * sh * gr];
          }
          t[i * 3] = col[0]; t[i * 3 + 1] = col[1]; t[i * 3 + 2] = col[2];
        }
      }
    }
    const t = pal._t, a = pal.tint, sov = N.map((p) => p.s), front = [];
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      let r = t[i * 3], gg = t[i * 3 + 1], b = t[i * 3 + 2];
      const p = prov[i];
      if (p >= 0) {
        const who = ctrl[p], occ = who !== sov[p] && ((x + y) >> 2) % 3 === 0; // occupied land is hatched in the sovereign's colour
        const col = pal.side[occ ? sov[p] : who] || pal.side.N;
        r = r * (1 - a) + (col[0] * r * a) / 150; gg = gg * (1 - a) + (col[1] * gg * a) / 150; b = b * (1 - a) + (col[2] * b * a) / 150;
        const e = edge[i];
        if (e === 3) { r = pal.coast[0]; gg = pal.coast[1]; b = pal.coast[2]; }
        else if (e === 2) { r = pal.border[0]; gg = pal.border[1]; b = pal.border[2]; }
        else if (e === 1) { r = r * 0.72; gg = gg * 0.72; b = b * 0.72; }
        if (x < W - 1 && y < H - 1) { const q = prov[i + 1], s = prov[i + W]; if ((q >= 0 && ctrl[q] !== who) || (s >= 0 && ctrl[s] !== who)) front.push(i); }
      }
      d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
    }
    for (const i of front) for (const j of [i, i + 1, i - 1, i + W, i - W, i + W + 1]) { d[j * 4] = pal.front[0]; d[j * 4 + 1] = pal.front[1]; d[j * 4 + 2] = pal.front[2]; }
    g.putImageData(img, 0, 0);
    g.lineJoin = g.lineCap = 'round';
    for (const rv of TH.rivers) {
      g.beginPath(); for (let k = 0; k < rv.p.length; k += 2) (k ? g.lineTo : g.moveTo).call(g, X(rv.p[k]), Y(rv.p[k + 1]));
      g.strokeStyle = pal.riverEdge; g.lineWidth = rv.w + 1.6; g.stroke(); g.strokeStyle = pal.river; g.lineWidth = rv.w; g.stroke();
    }
    return c;
  };

  /* Camera: drag to pan, wheel or pinch to zoom, two-finger scroll to pan. cam.s(x,y) world to screen. */
  TH.camera = function (el, onChange) {
    let w = el.clientWidth, h = el.clientHeight; const cam = { x: W / 2, y: H / 2, z: 1, moved: false, on: new Map() }, low = () => Math.min(w / W, h / H) * 0.9; // on: the fingers on the map, or the mouse with a button down. w, h: remembered, because asking the page for them thousands of times a frame is slow
    const fit = () => { w = el.clientWidth; h = el.clientHeight; cam.z = Math.max(cam.z, low()); cam.z = Math.min(cam.z, cam.max || 4); cam.x = Math.max(0, Math.min(W, cam.x)); cam.y = Math.max(0, Math.min(H, cam.y)); onChange(); };
    cam.s = (x, y) => [(x - cam.x) * cam.z + w / 2, (y - cam.y) * cam.z + h / 2];
    cam.w = (sx, sy) => [(sx - w / 2) / cam.z + cam.x, (sy - h / 2) / cam.z + cam.y];
    cam.fit = fit; new ResizeObserver(fit).observe(el);
    let from = null; const grip = () => { const [a, b = a] = cam.on.values(); return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; }, hold = () => { from = cam.on.size ? { ...grip(), cx: cam.x, cy: cam.y, cz: cam.z } : null; };
    el.addEventListener('pointerdown', (e) => { if (e.isPrimary) cam.on.clear(); cam.on.set(e.pointerId, [e.clientX, e.clientY]); cam.moved = cam.on.size > 1; hold(); el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (!cam.on.has(e.pointerId)) return; cam.on.set(e.pointerId, [e.clientX, e.clientY]); const p = grip();
      if (!cam.moved) { if (Math.abs(p.x - from.x) + Math.abs(p.y - from.y) <= (e.pointerType === 'mouse' ? 5 : 12)) return; cam.moved = true; hold(); } // a finger is never quite still
      if (from.d && p.d) cam.z = Math.max(0.3, low(), Math.min(cam.max || 4, from.cz * p.d / from.d)); cam.x = from.cx + (from.x - w / 2) / from.cz - (p.x - w / 2) / cam.z; cam.y = from.cy + (from.y - h / 2) / from.cz - (p.y - h / 2) / cam.z; fit(); }); // two fingers zoom: the ground under them stays under them
    for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, (e) => { cam.on.delete(e.pointerId); hold(); });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey || e.deltaMode || Math.abs(e.deltaY) >= 50 && !e.deltaX) { // pinch, or a real mouse wheel: zoom about the pointer
        const r = el.getBoundingClientRect(), [wx, wy] = cam.w(e.clientX - r.left, e.clientY - r.top), k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0016));
        cam.z = Math.max(0.3, Math.min(cam.max || 4, cam.z * k)); const [nx, ny] = cam.w(e.clientX - r.left, e.clientY - r.top); cam.x += wx - nx; cam.y += wy - ny;
      } else { cam.x += e.deltaX / cam.z; cam.y += e.deltaY / cam.z; }
      fit();
    }, { passive: false });
    return cam;
  };

  /* Rail and road. style(link) returns {color, width, rail} or null to skip. Rail gets the black-and-white map symbol. */
  TH.drawLinks = function (g, cam, style) {
    for (const l of TH.links) {
      const st = style(l); if (!st) continue;
      const a = N[l.a], b = N[l.b], [x0, y0] = cam.s(a.x, a.y), [x1, y1] = cam.s(b.x, b.y);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.setLineDash([]); g.strokeStyle = st.color; g.lineWidth = st.width; g.stroke();
      if (l.rail && st.tick) { g.setLineDash([5, 7]); g.strokeStyle = st.tick; g.lineWidth = Math.max(1, st.width - 2); g.stroke(); }
    }
    g.setLineDash([]);
  };
  const NAMES = [['R U S S I A', 38.6, 51.0, 30], ['U K R A I N E', 32.6, 49.0, 30], ['BELARUS', 29.9, 52.5, 17], ['MOLDOVA', 28.95, 47.35, 11], ['B L A C K   S E A', 32.2, 44.75, 20], ['SEA OF AZOV', 36.7, 46.05, 13], ['CRIMEA', 34.2, 45.35, 13], ['DONBAS', 38.4, 48.35, 12]];
  /* Towns and the big names. o: {font, ink, halo, dot(n), faint} */
  TH.drawTowns = function (g, cam, o) {
    g.textAlign = 'center';
    for (const [t, lon, lat, size] of NAMES) { const [x, y] = cam.s(X(lon), Y(lat)); g.font = `700 ${Math.max(9, size * Math.sqrt(cam.z))}px ${o.font}`; g.fillStyle = o.faint; g.fillText(t, x, y); }
    g.textAlign = 'left';
    for (const n of N) {
      const [x, y] = cam.s(n.x, n.y), r = n.big ? 5 : 3.3;
      if (x < -80 || y < -20 || x > g.canvas.clientWidth + 20 || y > g.canvas.clientHeight + 20) continue;
      g.beginPath(); if (n.cap) g.rect(x - 5.5, y - 5.5, 11, 11); else g.arc(x, y, r, 0, 7);
      g.fillStyle = o.dot ? o.dot(n) : o.ink; g.fill(); g.lineWidth = 1.5; g.strokeStyle = o.halo; g.stroke();
      if (cam.z < 0.62 && !n.big) continue;
      g.font = `${n.big ? 700 : 600} ${n.big ? 14.5 : 12.5}px ${o.font}`; g.lineWidth = 3.2; g.lineJoin = 'round'; g.strokeStyle = o.halo; g.strokeText(n.name, x + 8, y + 4.5); g.fillStyle = o.ink; g.fillText(n.name, x + 8, y + 4.5);
    }
  };
  /* Puts the map on a canvas: sizing, camera, repaint on demand. overlay(g, cam) draws on top each repaint. */
  TH.mount = function (el, pal, getCtrl, overlay) {
    const g = el.getContext('2d'); let img = null, queued = false;
    const M = { pal, recompose() { img = TH.compose(getCtrl(), M.pal, img); M.redraw(); }, redraw() { if (!queued) { queued = true; requestAnimationFrame(paint); } } };
    function paint() {
      queued = false;
      const dpr = Math.min(2, devicePixelRatio || 1), w = el.clientWidth, h = el.clientHeight;
      if (el.width !== Math.round(w * dpr)) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = `rgb(${M.pal.sea2})`; g.fillRect(0, 0, w, h);
      const [x, y] = M.cam.s(0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      if (img) g.drawImage(img, x, y, W * M.cam.z, H * M.cam.z);
      overlay(g, M.cam);
    }
    M.cam = TH.camera(el, M.redraw); addEventListener('resize', () => M.cam.fit());
    M.recompose(); M.cam.fit();
    return M;
  };

  /* Two map palettes, shared by the drafts. */
  TH.PAL = {
    staff: { sea: [22, 34, 40], sea2: [14, 22, 28], steppe: [104, 104, 78], forest: [62, 78, 58], dry: [128, 116, 84], hill: [132, 124, 100], relief: 1.15, grain: 0.1, tint: 0.6,
      side: { UA: [96, 128, 176], RU: [158, 82, 70], BY: [120, 132, 92], N: [118, 114, 104] }, coast: [10, 14, 16], border: [16, 14, 12], front: [236, 222, 170], river: '#2c4650', riverEdge: 'rgba(8,12,14,.7)' },
    atlas: { sea: [168, 190, 190], sea2: [140, 168, 174], steppe: [226, 214, 176], forest: [176, 190, 140], dry: [236, 220, 170], hill: [206, 186, 146], relief: 0.8, grain: 0.06, tint: 0.46,
      side: { UA: [124, 152, 196], RU: [206, 124, 110], BY: [150, 170, 110], N: [176, 170, 156] }, coast: [60, 78, 84], border: [52, 36, 30], front: [150, 20, 20], river: '#6f9aa6', riverEdge: 'rgba(50,70,78,.6)' },
  };
})();
