// lyfenotebook.com · the notebook that lands on a desk and opens as you scroll.
// Built on January's 3D stop-motion notebook (pazarlama/gonderiler/ocak/uretim/defter3d.html).
// On load the blue notebook drifts down onto a desk. Where it touches, a ripple spreads and the
// room appears around it (odalar.js): a study corner, a kitchen table, a bedside at night. The
// arrows over the notebook swap rooms: the old room folds back into the notebook, the new one
// ripples out of it. Scroll position → one number `s`: 0 closed, 0→1 the band slides off and the
// cover opens, k→k+1 leaf k-1 turns, 6.5→7 the date card drops on the last page.
// Add ?ayar to the address for the motion sliders.
(() => {
  'use strict';
  const body = document.body;
  const canvas = document.getElementById('defter');
  const stage = canvas && canvas.parentElement;
  const off = () => body.classList.add('no-3d');
  if (!canvas || !window.THREE || !window.LyfeRooms) return off();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) { return off(); }

  const LANG = document.documentElement.lang === 'tr' ? 'tr' : 'en';
  const BASE = LANG === 'tr' ? '../' : '';
  const INK = '#1F3398', ZEMIN = '#F3F1EA', RED = '#AE3A2C';
  const PASTEL = ['#F7E2A0', '#F6CFD9', '#C6E8D8', '#C9E1F5', '#F8CDA8'];
  const mobile = matchMedia('(max-width: 900px)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // motion settings; ?ayar shows sliders for them
  const DEF = { drop: 2.8, wave: 3.4, width: 0.28, rim: 0.85, bump: 0.16, idle: 1 };
  const P = { ...DEF };

  // What is written on the pages. The real copy is in the HTML; these are the notebook's own scribbles.
  const T = {
    en: {
      cover: 'NOTEBOOK',
      shots: ['etiket-is', 'gun', 'harcama', 'ana-sayfa', 'ruh-hali', 'izin-konum'],
      pages: [
        { date: 'Dec 1 · voice note', lines: ['Call the dentist.', 'Buy oat milk.', 'Ask Ana about Sunday.', ':errands'], sticker: ['wave', '0:23'] },
        { date: 'Sunday 29', lines: ['07:05  morning run, 5 km', '07:50  finished the book', '08:20  phone bill, $30', '09:15  meeting notes'], sticker: ['photo'] },
        { date: 'Spending', lines: ['groceries  $84.50', 'coffee and a bagel  $7.60', 'phone · 5 of 12', 'left this month  $412'], sticker: ['receipt', 'RECEIPT', ['Coffee   $3.40', 'Bagel    $4.20', 'Total    $7.60']] },
        { date: 'Habits', lines: ['water  5 / 8', 'read  47 days', 'vitamin  done', 'run  3 / 3 this week'], sticker: ['habit', 'Walk', '14 days'] },
        { date: 'How was today?', lines: ['good · hopeful', 'tired, but fine', 'mostly calm this month'], sticker: ['mood'] },
        { date: 'Only mine', lines: ['in my own iCloud', 'no ads', 'no sign-up'], sticker: ['lock', 'iCloud'] },
      ],
      endLeft: 'for iPhone and Apple Watch',
      endRight: { date: 'Dec 24', lines: ['Your turn.'] },
      card: 'Dec 24 · App Store',
      list: ['Shopping', 'oat milk', 'eggs', 'bread', 'coffee'],
      date: 'Thursday, December 24',
      receipt: ['MARKET', 'milk  1.20', 'eggs  2.90', 'bread 1.80'],
    },
    tr: {
      cover: 'DEFTER',
      shots: ['etiket-is', 'gun', 'harcama', 'ana-sayfa', 'ruh-hali', 'izin-konum'],
      pages: [
        { date: '1 Ara · sesli not', lines: ['Dişçiyi ara.', 'Yulaf sütü al.', 'Ayşe\'ye pazarı sor.', ':işler'], sticker: ['wave', '0:23'] },
        { date: '29 Pazar', lines: ['07:05  sabah koşusu, 5 km', '07:50  kitap bitti', '08:20  telefon faturası, 300 TL', '09:15  toplantı notları'], sticker: ['photo'] },
        { date: 'Harcama', lines: ['market  842,50 TL', 'kahve ve simit  85 TL', 'telefon · taksit 5/12', 'bu ay kalan  4.120 TL'], sticker: ['receipt', 'FİŞ', ['Kahve    60 TL', 'Simit    25 TL', 'Toplam   85 TL']] },
        { date: 'Alışkanlıklar', lines: ['su  5 / 8', 'okuma  47 gün', 'vitamin  tamam', 'koşu  bu hafta 3 / 3'], sticker: ['habit', 'Yürüyüş', '14 gün'] },
        { date: 'Bugün nasıldı?', lines: ['iyi · umutlu', 'yorgun ama iyi', 'bu ay çoğunlukla sakin'], sticker: ['mood'] },
        { date: 'Yalnız benim', lines: ['kendi iCloud\'umda', 'reklam yok', 'üyelik yok'], sticker: ['lock', 'iCloud'] },
      ],
      endLeft: 'iPhone ve Apple Watch için',
      endRight: { date: '24 Aralık', lines: ['Sıra sende.'] },
      card: '24 Ara · App Store',
      list: ['Alışveriş', 'yulaf sütü', 'yumurta', 'ekmek', 'kahve'],
      date: '24 Aralık Perşembe',
      receipt: ['MARKET', 'süt    32,00', 'yumurta 89,00', 'ekmek  15,00'],
    },
  }[LANG];

  // ---------- drawing helpers ----------
  const PW = 1, PH = 1.41, KAL = 0.06, THICK = 0.025;
  const CW = PW + 0.04, CH = PH + 0.04;          // cover is a little bigger than the pages
  const TOP = THICK + KAL + 0.03 + THICK / 2 + 0.0125; // top of the closed notebook, ≈ 0.1275
  const TW = 1024, TH = Math.round(1024 * PH);
  let S = 7; const rnd = () => (S = (S * 16807) % 2147483647) / 2147483647;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = maxAniso; return t; };
  const mirror = (t) => { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; return t; };
  const lin = (h) => new THREE.Color(h).convertSRGBToLinear();
  function cv(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
    const t = tex(c); if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t;
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function tape(g, x, y, a) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(251,250,246,.82)'; g.shadowColor = 'rgba(31,51,152,.12)'; g.shadowBlur = 6; g.fillRect(-70, -20, 140, 40); g.restore(); }
  const blob = (g, x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };

  // A used page: warm paper, darker towards the edges, a thumb smudge at the outer corner,
  // now and then a coffee ring. `right`: the outer edge is on the right of the canvas.
  function sheet(right = true) {
    const c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d');
    g.fillStyle = '#F8F4E8'; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(80,70,50,${rnd() * 0.04})`; g.fillRect(rnd() * TW, rnd() * TH, 1, 1 + rnd() * 4); } // paper fibre
    const vg = g.createRadialGradient(TW / 2, TH / 2, TH * 0.32, TW / 2, TH / 2, TH * 0.78);
    vg.addColorStop(0, 'rgba(165,125,60,0)'); vg.addColorStop(1, 'rgba(165,125,60,.16)'); g.fillStyle = vg; g.fillRect(0, 0, TW, TH);
    blob(g, right ? TW - 70 : 70, TH - 90, 240, 'rgba(110,90,60,.11)');
    g.fillStyle = 'rgba(150,115,60,.09)'; g.fillRect(right ? TW - 16 : 0, 0, 16, TH);
    if (rnd() < 0.35) {
      const x = 200 + rnd() * 600, y = 260 + rnd() * 900, r = 95 + rnd() * 30;
      g.strokeStyle = 'rgba(140,95,45,.10)'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, r, 0.3, 5.9); g.stroke();
      g.strokeStyle = 'rgba(140,95,45,.05)'; g.lineWidth = 4; g.beginPath(); g.arc(x + 6, y - 4, r - 14, 0, 6.28); g.stroke();
    }
    g.strokeStyle = 'rgba(120,136,177,.42)'; g.lineWidth = 2.5;
    for (let y = 214; y < TH - 24; y += 74) { g.beginPath(); g.moveTo(0, y); g.lineTo(TW, y); g.stroke(); }
    g.strokeStyle = 'rgba(174,58,44,.38)'; g.beginPath(); const mx = right ? 92 : TW - 92; g.moveTo(mx, 0); g.lineTo(mx, TH); g.stroke();
    return [c, g];
  }

  function sticker(g, s) {
    const [type, a, b] = s;
    const sx = 600 + rnd() * 110, sy = 1060 + rnd() * 90, sa = (rnd() - 0.5) * 0.22;
    g.save(); g.translate(sx, sy); g.rotate(sa); g.scale(2.7, 2.7);
    g.shadowColor = 'rgba(31,51,152,.25)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
    g.strokeStyle = INK; g.lineWidth = 3; g.fillStyle = INK;
    if (type === 'photo') {
      g.fillStyle = '#fff'; g.fillRect(-70, -84, 140, 168); g.shadowColor = 'transparent'; g.fillStyle = PASTEL[0]; g.fillRect(-58, -72, 116, 116);
      g.beginPath(); g.arc(0, -14, 18, 0, 7); g.stroke();
      for (let k = 0; k < 8; k++) { const q = k * Math.PI / 4; g.beginPath(); g.moveTo(Math.cos(q) * 26, -14 + Math.sin(q) * 26); g.lineTo(Math.cos(q) * 36, -14 + Math.sin(q) * 36); g.stroke(); }
    } else if (type === 'receipt') {
      g.fillStyle = '#fff'; g.fillRect(-60, -92, 120, 184); g.shadowColor = 'transparent'; g.fillStyle = INK;
      g.font = '800 14px Figtree'; g.textAlign = 'center'; g.fillText(a, 0, -62); g.textAlign = 'left';
      g.font = '600 13px Figtree'; b.forEach((l, i) => g.fillText(l, -48, -34 + i * 20 + (i === b.length - 1 ? 24 : 0)));
      g.fillRect(-48, 4, 96, 1.5);
    } else if (type === 'habit') {
      g.fillStyle = PASTEL[2]; g.fillRect(-90, -34, 180, 68); g.shadowColor = 'transparent'; g.fillStyle = INK;
      g.strokeRect(-74, -16, 30, 30); g.beginPath(); g.moveTo(-68, 0); g.lineTo(-60, 10); g.lineTo(-46, -12); g.stroke();
      g.font = '800 18px Figtree'; g.fillText(a, -32, 2); g.font = '600 13px Figtree'; g.fillText(b, -32, 20);
    } else if (type === 'wave') {
      g.fillStyle = PASTEL[1]; g.fillRect(-90, -30, 180, 60); g.shadowColor = 'transparent'; g.fillStyle = INK;
      g.beginPath(); for (let k = 0; k < 16; k++) { const xx = -74 + k * 7, hh = 4 + rnd() * 18; g.moveTo(xx, -hh); g.lineTo(xx, hh); } g.stroke();
      g.font = '800 15px Figtree'; g.fillText(a, 46, 6);
    } else if (type === 'mood') {
      g.fillStyle = PASTEL[4]; g.fillRect(-96, -34, 192, 68); g.shadowColor = 'transparent'; g.fillStyle = INK;
      [-1, 0, 1].forEach((k) => {
        const x = k * 58; g.beginPath(); g.arc(x, 0, 20, 0, 7); g.stroke();
        g.beginPath(); g.arc(x - 7, -5, 2.2, 0, 7); g.arc(x + 7, -5, 2.2, 0, 7); g.fill();
        g.beginPath(); if (k < 0) { g.moveTo(x - 8, 8); g.lineTo(x + 8, 8); } else g.arc(x, 2 + k * 1.5, 9, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
      });
    } else if (type === 'lock') {
      g.fillStyle = PASTEL[3]; g.fillRect(-90, -40, 180, 80); g.shadowColor = 'transparent'; g.fillStyle = INK;
      rr(g, -72, -10, 40, 34, 6); g.stroke(); g.beginPath(); g.arc(-52, -10, 13, Math.PI, 0); g.stroke();
      g.beginPath(); g.arc(-52, 6, 3.5, 0, 7); g.fill();
      g.font = '800 20px Figtree'; g.fillText(a, -16, 12);
    }
    g.restore();
    const top = { photo: 84, receipt: 92, habit: 34, wave: 30, mood: 34, lock: 40 }[type] * 2.7;
    if (type !== 'photo' && type !== 'receipt') tape(g, sx + Math.sin(sa) * top - 150, sy - Math.cos(sa) * top + 6, -0.5);
    else tape(g, sx + Math.sin(sa) * top, sy - Math.cos(sa) * top, sa + 0.06);
  }

  function writtenPage(p, seed) {
    S = seed; const [c, g] = sheet(true);
    g.fillStyle = INK; g.font = '800 84px Figtree'; g.fillText(p.date, 124, 176);
    g.font = '600 54px Figtree'; g.fillStyle = 'rgba(31,51,152,.86)';
    p.lines.forEach((l, i) => { g.save(); g.translate(124, 214 + 74 * (i + 1) - 18); g.rotate((rnd() - 0.5) * 0.018); g.fillText(l, 0, 0); g.restore(); });
    if (p.sticker) sticker(g, p.sticker);
    return tex(c);
  }
  function shotPage(img, seed) {
    S = seed; const [c, g] = sheet(false);
    const h = 1180, w = h * img.width / img.height;
    g.save(); g.translate(TW / 2 + 10, TH / 2 + 18); g.rotate((rnd() - 0.5) * 0.05);
    g.shadowColor = 'rgba(31,51,152,.28)'; g.shadowBlur = 26; g.shadowOffsetY = 10;
    g.fillStyle = '#fff'; rr(g, -w / 2 - 12, -h / 2 - 12, w + 24, h + 24, 40); g.fill();
    g.shadowColor = 'transparent'; g.save(); rr(g, -w / 2, -h / 2, w, h, 32); g.clip(); g.drawImage(img, -w / 2, -h / 2, w, h); g.restore();
    tape(g, -w / 2 + 40, -h / 2 - 4, -0.55); tape(g, w / 2 - 40, -h / 2 - 4, 0.55);
    g.restore();
    return tex(c);
  }
  function logoOn(g, logo, color, cx, cy, w) {
    const h = w * 452 / 680, t = document.createElement('canvas'); t.width = w; t.height = h; const tg = t.getContext('2d');
    tg.drawImage(logo, 0, 0, w, h); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = color; tg.fillRect(0, 0, w, h);
    g.drawImage(t, cx - w / 2, cy - h / 2);
  }
  // the cover: blue cloth, the hinge groove by the spine, scuffed corners, a faint ring from a mug
  function coverTex(logo) {
    const W = 1024, H = Math.round(1024 * CH / CW);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = INK; g.fillRect(0, 0, W, H);
    S = 3; for (let i = 0; i < 16000; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.04})`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1); } // cloth grain
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(0,0,30,${rnd() * 0.06})`; g.fillRect(rnd() * W, rnd() * H, 1, 1 + rnd() * 2); }
    const gx = W * 0.05; g.fillStyle = 'rgba(0,0,20,.22)'; g.fillRect(gx, 0, 6, H); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(gx + 6, 0, 3, H);
    [[W, 0, 200], [W, H, 220], [0, 0, 90], [0, H, 90]].forEach(([x, y, r]) => blob(g, x, y, r, 'rgba(225,230,255,.13)'));
    g.strokeStyle = 'rgba(225,230,255,.10)'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 12; g.beginPath(); g.arc(W * 0.74, H * 0.82, 120, 0.4, 5.6); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) { const x = rnd() * W, y = rnd() * H, a = rnd() * 6.28, l = 20 + rnd() * 70; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.strokeStyle = 'rgba(243,241,234,.22)'; g.lineWidth = 3; rr(g, 90, 56, W - 146, H - 112, 18); g.stroke();
    logoOn(g, logo, ZEMIN, W * 0.53, H * 0.44, 540);
    g.fillStyle = 'rgba(243,241,234,.72)'; g.font = '800 40px Figtree'; g.textAlign = 'center';
    if ('letterSpacing' in g) g.letterSpacing = '10px';
    g.fillText(T.cover, W * 0.53, H * 0.44 + 270);
    return tex(c);
  }
  function endLeft(logo) {
    S = 91; const [c, g] = sheet(false);
    logoOn(g, logo, INK, TW / 2, TH * 0.42, 520);
    g.fillStyle = 'rgba(31,51,152,.86)'; g.font = '600 42px Figtree'; g.textAlign = 'center';
    g.fillText(T.endLeft, TW / 2, TH * 0.42 + 270);
    return tex(c);
  }
  function cardTex() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const g = c.getContext('2d');
    g.fillStyle = PASTEL[3]; g.fillRect(0, 0, 1024, 320);
    g.fillStyle = INK; g.font = '800 104px Figtree'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 104; while (g.measureText(T.card).width > 940 && size > 60) { size -= 4; g.font = `800 ${size}px Figtree`; }
    g.fillText(T.card, 512, 168);
    return tex(c);
  }
  // the edge of the page block: hundreds of pages, darker where thumbs go
  const edgeTex = () => cv(512, 64, (g, w, h) => {
    g.fillStyle = '#EFE6D1'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 1.4) { g.fillStyle = `rgba(130,105,65,${rnd() * 0.28})`; g.fillRect(0, y, w, 0.8); }
    blob(g, w * 0.55, h / 2, 150, 'rgba(120,95,60,.16)');
    g.fillStyle = 'rgba(120,95,60,.18)'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3);
  });
  const clothTex = () => cv(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.09})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1); }
  }, [4, 4]);

  // ---------- the room kit (odalar.js builds the rooms with it) ----------
  const puff = cv(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const INK3 = new THREE.Vector3(0x1F / 255, 0x33 / 255, 0x98 / 255); // compared after sRGB encoding
  const HEAD = 'uniform float uR;\nuniform vec3 uC;\nuniform float uW;\nuniform float uBump;\nuniform float uRim;\nuniform vec3 uInk;\nvarying vec3 vWaveW;\n';
  // the ripple: nothing past radius uR is drawn; an ink line rides the front, and the surface lifts a little as it passes
  function waveVertex(sh, bump) {
    sh.vertexShader = HEAD + sh.vertexShader.replace('#include <project_vertex>', bump ? [
      'vec4 wp = modelMatrix * vec4(transformed, 1.0);',
      'vWaveW = wp.xyz;',
      'float wd0 = distance(wp.xyz, uC);',
      'wp.y += uBump * smoothstep(1.0, 1.8, wd0) * exp(-pow((wd0 - uR) / (uW * 1.8 + 0.001), 2.0));',
      'vec4 mvPosition = viewMatrix * wp;',
      'gl_Position = projectionMatrix * mvPosition;',
    ].join('\n') : '#include <project_vertex>\nvWaveW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  }
  function waveFragment(sh) {
    sh.fragmentShader = HEAD + sh.fragmentShader
      .replace('void main() {', 'void main() {\n  float wd = distance(vWaveW, uC);\n  if (wd > uR) discard;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, uInk, uRim * smoothstep(uR - uW, uR, wd));');
  }
  const K = {
    uniforms: () => ({ uR: { value: 0 }, uC: { value: new THREE.Vector3(0, 0, 0) }, uW: { value: P.width }, uBump: { value: P.bump }, uRim: { value: P.rim }, uInk: { value: INK3 } }),
    wave(U) {
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      depth.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); waveVertex(sh, false); waveFragment(sh); };
      const mat = (color, o = {}) => {
        const m = new THREE.MeshStandardMaterial({
          color: lin(color), roughness: o.rough != null ? o.rough : 0.85, metalness: 0, map: o.map || null,
          side: o.side || THREE.FrontSide, transparent: !!o.t, opacity: o.o != null ? o.o : 1,
        });
        if (o.e) { m.emissive = lin(o.e); m.emissiveIntensity = o.ei != null ? o.ei : 1; if (o.emap) m.emissiveMap = o.emap; }
        m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); waveVertex(sh, true); waveFragment(sh); };
        return m;
      };
      return { mat, depth };
    },
    // specks drifting in the window light
    dust(k, at, size, n, color) {
      const geo = new THREE.BufferGeometry(), A = new Float32Array(n * 3), seed = [];
      for (let i = 0; i < n; i++) seed.push([rnd(), rnd(), rnd(), rnd()]);
      geo.setAttribute('position', new THREE.BufferAttribute(A, 3));
      const m = new THREE.PointsMaterial({ color, size: 0.07, map: puff, transparent: true, depthWrite: false, opacity: 0 });
      k.g.add(new THREE.Points(geo, m));
      const d = Math.hypot(...at);
      return (t, R) => {
        seed.forEach(([a, b, c, e], i) => {
          A[i * 3] = at[0] + a * size[0] + Math.sin(t * 0.3 + e * 9) * 0.15;
          A[i * 3 + 1] = at[1] + ((b + t * 0.012 * (0.5 + e)) % 1) * size[1];
          A[i * 3 + 2] = at[2] + c * size[2] + Math.cos(t * 0.25 + a * 9) * 0.15;
        });
        geo.attributes.position.needsUpdate = true;
        m.opacity = Math.max(0, Math.min(1, (R - d) / 2)) * 0.8;
      };
    },
    // a curtain by the window that moves a little
    curtain(k, at, w, h, color) {
      const geo = new THREE.PlaneGeometry(w, h, 10, 14), A = geo.attributes.position.array, B = A.slice();
      k.add(geo, color, { p: at, r: [0, Math.PI / 2, 0], side: THREE.DoubleSide });
      return (t) => {
        for (let i = 0; i < A.length; i += 3) {
          const x = B[i], y = B[i + 1], down = Math.pow((h / 2 - y) / h, 2);
          A[i + 2] = 0.05 * Math.sin(x * 14) + 0.07 * down * Math.sin(t * 0.9 + x * 3 + y * 0.6);
        }
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
      };
    },
    tex: {},
  };
  function roomTextures() {
    const X = K.tex;
    X.grain = cv(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(70,60,40,${rnd() * 0.06})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } }, [2, 2]);
    X.wood = cv(512, 256, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { const y = rnd() * h; g.strokeStyle = `rgba(110,70,35,${0.03 + rnd() * 0.09})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 3); g.stroke(); }
      for (let i = 0; i < 3; i++) { g.strokeStyle = 'rgba(110,70,35,.16)'; g.lineWidth = 2; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 14, 5, 0, 0, 6.28); g.stroke(); }
    });
    X.planks = cv(512, 512, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const n = 6, ph = h / n;
      for (let i = 0; i < n; i++) {
        g.fillStyle = `rgba(90,60,30,${rnd() * 0.08})`; g.fillRect(0, i * ph, w, ph);
        for (let j = 0; j < 10; j++) { const y = i * ph + rnd() * ph; g.fillStyle = `rgba(110,70,35,${rnd() * 0.07})`; g.fillRect(0, y, w, 1 + rnd() * 2); }
        g.fillStyle = 'rgba(60,40,20,.35)'; g.fillRect(0, i * ph, w, 3); g.fillRect(((i * 0.37) % 1) * w, i * ph, 3, ph);
      }
    }, [2, 2]);
    X.cork = cv(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4500; i++) { g.fillStyle = `rgba(90,55,25,${0.08 + rnd() * 0.3})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } });
    X.scribble = cv(128, 128, (g, w) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.strokeStyle = 'rgba(31,51,152,.75)'; g.lineWidth = 4; g.lineCap = 'round';
      [34, 60, 86].forEach((y, i) => { g.beginPath(); g.moveTo(18, y); for (let x = 18; x < 110 - i * 22; x += 8) g.lineTo(x, y + Math.sin(x * 0.5 + i) * 3); g.stroke(); });
    });
    X.rug = cv(256, 256, (g, w) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.strokeStyle = 'rgba(31,51,152,.22)';
      [118, 100, 70, 40].forEach((r, i) => { g.lineWidth = i ? 5 : 10; g.beginPath(); g.arc(w / 2, w / 2, r, 0, 6.28); g.stroke(); });
    });
    X.checker = cv(128, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#DCE5F1'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); }, [6, 5]);
    X.tiles = cv(128, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(120,136,177,.4)'; g.lineWidth = 4; g.strokeRect(0, 0, 128, 128); blob(g, 40, 36, 40, 'rgba(255,255,255,.7)'); }, [9, 2]);
    X.quilt = cv(256, 256, (g, w) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.strokeStyle = 'rgba(31,51,152,.2)'; g.lineWidth = 3;
      for (let i = -w; i < w * 2; i += 48) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + w, w); g.moveTo(i, w); g.lineTo(i + w, 0); g.stroke(); }
    }, [2, 3]);
    X.list = cv(256, 360, (g, w, h) => {
      g.fillStyle = '#FFFDF6'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,136,177,.4)'; g.lineWidth = 2;
      for (let y = 80; y < h; y += 46) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.fillStyle = INK; g.font = '800 32px Figtree'; g.fillText(T.list[0], 22, 58); g.font = '600 26px Figtree';
      T.list.slice(1).forEach((l, i) => { g.fillText(l, 52, 114 + i * 46); g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(22, 94 + i * 46, 18, 18); });
      g.beginPath(); g.moveTo(25, 102 + 3 * 46); g.lineTo(31, 110 + 3 * 46); g.lineTo(42, 92 + 3 * 46); g.stroke();
    });
    X.clockFace = cv(256, 128, (g) => { g.fillStyle = '#14141F'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#FFB866'; g.font = '800 78px Figtree'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('23:47', 128, 68); });
    X.lock = cv(128, 256, (g) => {
      const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#3B4A86'); q.addColorStop(1, '#1F3398'); g.fillStyle = q; g.fillRect(0, 0, 128, 256);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 40px Figtree'; g.fillText('23:47', 64, 76); g.font = '600 10px Figtree'; g.fillText(T.date, 64, 94);
    });
    X.photo = cv(256, 320, (g) => {
      g.fillStyle = '#C9E1F5'; g.fillRect(0, 0, 256, 320); g.fillStyle = '#F7E2A0'; g.beginPath(); g.arc(178, 100, 34, 0, 6.28); g.fill();
      g.fillStyle = '#C6E8D8'; g.beginPath(); g.ellipse(70, 330, 190, 140, 0, 0, 6.28); g.fill();
      g.fillStyle = '#7FB59A'; g.beginPath(); g.ellipse(230, 350, 170, 120, 0, 0, 6.28); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(104, 214, 9, 0, 6.28); g.arc(128, 220, 8, 0, 6.28); g.fill();
    });
    X.skyDay = cv(256, 256, (g) => {
      const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#A9D1F2'); q.addColorStop(1, '#EEF6FB'); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(255,255,255,.9)'; [[60, 70, 40], [96, 62, 30], [190, 110, 34], [214, 104, 24]].forEach(([x, y, r]) => { g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0, 0, 6.28); g.fill(); });
      g.fillStyle = '#A9CDB8'; g.beginPath(); g.ellipse(60, 270, 150, 70, 0, 0, 6.28); g.fill(); g.fillStyle = '#8FBFA5'; g.beginPath(); g.ellipse(220, 280, 130, 80, 0, 0, 6.28); g.fill();
    });
    X.skyMorning = cv(256, 256, (g) => {
      const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#C9E1F5'); q.addColorStop(0.7, '#FBE3CB'); q.addColorStop(1, '#F8CDA8'); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#FFE7A8'; g.beginPath(); g.arc(150, 190, 36, 0, 6.28); g.fill();
      g.fillStyle = '#E8CDB8'; [[0, 200, 60, 56], [64, 214, 50, 42], [118, 222, 70, 34], [192, 196, 64, 60]].forEach(([x, y, w, hh]) => g.fillRect(x, y, w, hh));
    });
    X.skyNight = cv(256, 256, (g) => {
      const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#0E1638'); q.addColorStop(1, '#2A3A78'); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,250,230,${0.4 + rnd() * 0.6})`; g.fillRect(rnd() * 256, rnd() * 200, 1.5, 1.5); }
      g.fillStyle = '#F7E9C0'; g.beginPath(); g.arc(178, 70, 26, 0, 6.28); g.fill(); g.fillStyle = '#16204A'; g.beginPath(); g.arc(166, 62, 24, 0, 6.28); g.fill();
    });
  }

  // ---------- scene ----------
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 120);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd8d2c2, 0.62); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1dc, 0.75); sun.castShadow = true;
  const sm = mobile.matches ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 40 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4; scene.add(sun);
  const lamp = new THREE.PointLight(0xffe2a6, 0.3, 9, 2); scene.add(lamp);
  // before the desk is there the notebook's shadow falls on the page itself
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.16, color: 0x1F3398 }));
  catcher.rotation.x = -Math.PI / 2; catcher.position.y = 0.0006; catcher.receiveShadow = true; scene.add(catcher);

  const holder = new THREE.Group(); scene.add(holder);    // drops, lifts and turns the notebook as a whole
  const book = new THREE.Group(); holder.add(book);         // spine on x = 0, pages towards +x
  const cloth = clothTex();
  const blue = new THREE.MeshStandardMaterial({ color: lin(INK), roughness: 0.88, map: cloth });
  const spineBlue = new THREE.MeshStandardMaterial({ color: lin('#1B2D8A'), roughness: 0.88, map: cloth, side: THREE.DoubleSide });

  // cover outline: square at the spine, rounded at the fore-edge
  function coverShape() {
    const s = new THREE.Shape(), w = CW, h = CH, r = 0.055;
    s.moveTo(0, -h / 2); s.lineTo(w - r, -h / 2); s.absarc(w - r, -h / 2 + r, r, -Math.PI / 2, 0, false);
    s.lineTo(w, h / 2 - r); s.absarc(w - r, h / 2 - r, r, 0, Math.PI / 2, false); s.lineTo(0, h / 2); s.lineTo(0, -h / 2);
    return s;
  }
  const boardGeo = new THREE.ExtrudeGeometry(coverShape(), { depth: THICK - 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 10 });
  boardGeo.rotateX(-Math.PI / 2); boardGeo.translate(0, 0.003, 0); // y 0 → THICK
  const faceGeo = new THREE.ShapeGeometry(coverShape(), 10);
  { const p = faceGeo.attributes.position, uv = faceGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CW, (p.getY(i) + CH / 2) / CH); }
  faceGeo.rotateX(-Math.PI / 2);

  const back = new THREE.Mesh(boardGeo, blue); back.castShadow = back.receiveShadow = true; book.add(back);
  const backFace = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ color: lin(INK), roughness: 0.9, map: cloth, side: THREE.BackSide })); backFace.position.y = -0.0006; book.add(backFace);

  // the page block: a little swollen at the fore-edge from use
  const blockGeo = new THREE.BoxGeometry(PW - 0.008, KAL, PH - 0.016, 1, 4, 12);
  { const p = blockGeo.attributes.position, hw = (PW - 0.008) / 2;
    for (let i = 0; i < p.count; i++) if (p.getX(i) > hw - 0.001) { const y = p.getY(i), z = p.getZ(i); p.setX(i, hw + 0.009 * Math.sin(Math.PI * (y + KAL / 2) / KAL) * (1 - 0.4 * Math.pow(2 * z / PH, 2))); }
    blockGeo.computeVertexNormals(); }
  const edge = edgeTex(), paperTop = new THREE.MeshStandardMaterial({ color: lin('#EFE8D8'), roughness: 1 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, map: edge });
  const block = new THREE.Mesh(blockGeo, [edgeMat, edgeMat, paperTop, paperTop, edgeMat, edgeMat]);
  block.position.set(PW / 2, THICK + KAL / 2, 0); block.castShadow = block.receiveShadow = true; book.add(block);

  // the spine: a rounded back that holds the boards together
  const SPR = TOP / 2;
  const spineGeo = new THREE.CylinderGeometry(SPR, SPR, CH, 28, 1, true, Math.PI, Math.PI);
  spineGeo.rotateX(Math.PI / 2); spineGeo.translate(0, SPR, 0);
  const spine = new THREE.Mesh(spineGeo, spineBlue); spine.castShadow = true; book.add(spine);
  [-1, 1].forEach((sd) => { // headbands peeking out at the head and tail
    const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, KAL + 0.01, 10), new THREE.MeshStandardMaterial({ color: lin(RED), roughness: 0.7 }));
    hb.position.set(0.004, THICK + KAL / 2, sd * (PH / 2 - 0.004)); book.add(hb);
  });

  // bookmarks between the pages: index tabs, sticky notes, a receipt, a red ribbon
  const things = new THREE.Group(); book.add(things);
  const flat = (w, d, color, p, ry, map) => {
    const mats = map ? [0, 0, 1, 0, 0, 0].map((m) => new THREE.MeshStandardMaterial({ color: lin(color), roughness: 0.9, map: m ? map : null })) : new THREE.MeshStandardMaterial({ color: lin(color), roughness: 0.9 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.0028, d), mats); m.position.set(...p); m.rotation.y = ry || 0; m.castShadow = true; things.add(m); return m;
  };
  [[-0.5, 0.078, PASTEL[3]], [-0.22, 0.064, PASTEL[1]], [0.08, 0.05, PASTEL[2]], [0.56, 0.036, PASTEL[4]]].forEach(([z, y, c], i) => flat(0.14, 0.09, c, [PW + 0.03, y, z], (i - 1.5) * 0.04));
  [[0.24, 0.072, PASTEL[2]], [0.47, 0.058, PASTEL[4]]].forEach(([x, y, c]) => flat(0.09, 0.14, c, [x, y, -PH / 2 - 0.03], 0));
  const noteTex = cv(128, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(31,51,152,.7)'; g.lineWidth = 4; g.lineCap = 'round'; [30, 52, 74].forEach((y, i) => { g.beginPath(); g.moveTo(16, y); g.lineTo(108 - i * 26, y + 2); g.stroke(); }); });
  flat(0.25, 0.25, PASTEL[0], [0.74, 0.066, -PH / 2 + 0.01], 0.14, noteTex);   // yellow sticky note out of the head
  flat(0.23, 0.23, PASTEL[1], [PW - 0.07, 0.044, 0.3], -0.12, noteTex);         // pink one out of the fore-edge
  const rcpt = cv(128, 320, (g) => {
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 128, 320); g.fillStyle = 'rgba(40,40,60,.75)'; g.font = '800 16px Figtree'; g.textAlign = 'center'; g.fillText(T.receipt[0], 64, 34);
    g.textAlign = 'left'; g.font = '600 13px Figtree'; T.receipt.slice(1).forEach((l, i) => g.fillText(l, 14, 70 + i * 22));
    for (let x = 0; x < 128; x += 8) { g.fillStyle = '#F3F1EA'; g.beginPath(); g.moveTo(x, 320); g.lineTo(x + 4, 312); g.lineTo(x + 8, 320); g.fill(); }
  });
  flat(0.15, 0.42, '#FFFFFF', [PW + 0.0, 0.07, 0.42], 1.25, rcpt);               // a receipt kept between the pages
  function ribbonGeo(points, w) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), N = 48, pos = [], idx = [], up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= N; i++) {
      const p = curve.getPoint(i / N), t = curve.getTangent(i / N), sd = new THREE.Vector3().crossVectors(t, up);
      if (sd.lengthSq() < 1e-6) sd.set(1, 0, 0); sd.normalize().multiplyScalar(w / 2);
      pos.push(p.x - sd.x, p.y - sd.y, p.z - sd.z, p.x + sd.x, p.y + sd.y, p.z + sd.z);
      if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const ribbon = new THREE.Mesh(ribbonGeo([[0.42, 0.074, PH / 2 - 0.3], [0.44, 0.075, PH / 2 - 0.01], [0.46, 0.05, PH / 2 + 0.035], [0.48, 0.008, PH / 2 + 0.09], [0.54, 0.002, PH / 2 + 0.2], [0.63, 0.002, PH / 2 + 0.27]], 0.032),
    new THREE.MeshStandardMaterial({ color: lin(RED), roughness: 0.55, side: THREE.DoubleSide }));
  ribbon.castShadow = true; things.add(ribbon);

  // the elastic band that keeps it shut; it slides off before the cover opens
  const band = new THREE.Group(); book.add(band);
  const bandMat = new THREE.MeshStandardMaterial({ color: lin('#121A52'), roughness: 0.6 });
  const bandTop = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.005, CH + 0.012), bandMat);
  const bandEnds = [-1, 1].map((sd) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.036, 1, 0.005), bandMat); m.position.z = sd * (CH / 2 + 0.006); band.add(m); return m; });
  band.add(bandTop); band.children.forEach((m) => { m.castShadow = true; });

  // leaves: each bends as it turns; the outer corners curl up a little from use
  const L = 7, NX = 48, NZ = 6;
  const leaves = [];
  const yRight = (i) => THICK + KAL + 0.001 + (L - i) * 0.0009;
  const yLeft = (i) => 0.045 + i * 0.0012;
  for (let i = 0; i < L; i++) {
    const geo = new THREE.PlaneGeometry(PW, PH, NX, NZ); geo.translate(PW / 2, 0, 0); geo.rotateX(-Math.PI / 2);
    geo.userData.base = geo.attributes.position.array.slice();
    const g = new THREE.Group(); g.position.y = yRight(i);
    const front = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.FrontSide }));
    const rear = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.BackSide }));
    front.castShadow = true; g.add(front, rear); book.add(g);
    S = i * 131 + 11; g.userData = { geo, front, rear, k: -1, curl: 0.75 + rnd() * 0.35, twist: 0.12 + rnd() * 0.12 };
    leaves.push(g);
  }
  const wear = (u, zf) => 0.0085 * Math.pow(u, 5) * Math.pow(Math.abs(zf) * 2, 3) + 0.0014 * u * (0.5 + 0.5 * Math.sin(u * 9 + zf * 5));
  function bend(g, th) {
    const { geo } = g.userData, A = geo.attributes.position.array, B = geo.userData.base, sn = Math.sin(th), dx = PW / NX;
    for (let iz = 0; iz <= NZ; iz++) {
      let x = 0, y = 0; const zf = iz / NZ - 0.5;
      for (let ix = 0; ix <= NX; ix++) {
        const idx = (iz * (NX + 1) + ix) * 3, u = ix / NX;
        if (ix > 0) { const phi = th - g.userData.curl * sn * Math.pow(u, 1.35) + g.userData.twist * sn * u * zf * 2; x += dx * Math.cos(phi); y += dx * Math.sin(phi); }
        A[idx] = x; A[idx + 1] = y + wear(u, zf); A[idx + 2] = B[idx + 2];
      }
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  }

  const cover = new THREE.Group(); book.add(cover);
  const board = new THREE.Mesh(boardGeo, blue); board.position.y = -THICK / 2; board.castShadow = true; cover.add(board);
  const coverFace = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 })); coverFace.position.y = THICK / 2 + 0.0006; coverFace.receiveShadow = true; cover.add(coverFace);
  const coverInside = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.BackSide })); coverInside.position.y = -THICK / 2 - 0.0006; cover.add(coverInside);

  const cardMats = [0, 0, 1, 0, 0, 0].map((m) => new THREE.MeshStandardMaterial({ color: m ? 0xffffff : lin(PASTEL[3]), roughness: 0.9 }));
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.006, 0.225), cardMats); card.castShadow = true; card.visible = false; book.add(card);

  // ---------- motion ----------
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const soft = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
  const mix = (a, b, t) => a + (b - a) * t;
  const rest = (s) => { const i = Math.floor(s), f = s - i; return i + ease(clamp((f - 0.24) / 0.52)); };
  const MAXR = 12, REST_YAW = -0.16, LIFT = 0.32;

  let rooms = [], room = 0, sw = null;
  let sNow = 0, sGoal = 0, px = 0, py = 0, pxNow = 0, pyNow = 0, ready = false;
  let clock = 0, idleT = 0, introT = 0, landAt = -9, landed = false;
  const introEnd = () => P.drop + P.wave + 0.3;

  function pose(s) {
    const open = clamp(s), oc = clamp((open - 0.12) / 0.88); // the band goes first, then the cover
    cover.rotation.z = Math.PI * oc;
    cover.position.y = 0.115 - 0.09 * oc; // centre of the front board: closed on top of the pages → open beside them
    spine.scale.set(mix(1, 0.22, oc), mix(1, 0.3, oc), 1);
    leaves.forEach((g, i) => {
      const k = i < L - 1 ? clamp(s - (i + 1)) : 0;
      if (k !== g.userData.k) { bend(g, Math.PI * k); g.userData.k = k; }
      g.position.y = k >= 0.5 ? yLeft(i) : yRight(i);
    });
    const pb = ease(clamp(open / 0.14));
    band.position.set(PW - 0.1 + pb * 0.5, 0, 0);
    bandTop.position.y = mix(TOP + 0.0025, 0.0025, pb);
    bandEnds.forEach((m) => { const h = mix(TOP + 0.005, 0.005, pb); m.scale.y = h; m.position.y = h / 2; });
    const kc = clamp((s - 6.55) / 0.4), kce = ease(kc);
    card.visible = s > 6.5;
    card.position.set(PW * 0.52, yRight(L - 1) + 0.012 + (1 - kce) * 0.7, PH * 0.3);
    card.rotation.set(0, 0.07 - (1 - kc) * 0.5, 0);
    book.position.x = -0.5 * (1 - open);
  }

  // camera: close on the falling notebook → the whole room corner → down onto the open spread
  const V3 = (a) => new THREE.Vector3(...a);
  const POSE = {
    close: { t: V3([0, 0.05, 0.05]), az: 0.5, el: 0.52, r: 1.0 },
    room: { t: V3([-0.6, -0.55, -0.45]), az: 0.6, el: 0.42, r: 5.1 },
    open: { t: V3([0, 0, 0.04]), az: 0, el: 1.2 },
  };
  const fit = (r) => { const vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect); return r / Math.sin(Math.min(vf, hf) / 2); };
  const openDist = () => { const tf = Math.tan(cam.fov * Math.PI / 360); return Math.max(0.85 / tf, 1.25 / (tf * cam.aspect)); };
  const lmix = (a, b, t) => Math.exp(mix(Math.log(a), Math.log(b), t));
  const tgt = new THREE.Vector3();
  function camera(ci, open) {
    const o = ease(open), C = POSE.close, Rm = POSE.room, O = POSE.open, idle = still.matches ? 0 : 1;
    tgt.copy(C.t).lerp(Rm.t, ci).lerp(O.t, o);
    const az = mix(mix(C.az, Rm.az, ci), O.az, o) + (pxNow * 0.06 + Math.sin(clock * 0.21) * 0.012 * idle) * (1 - o);
    const el = mix(mix(C.el, Rm.el, ci), O.el, o) + (-pyNow * 0.035 + Math.sin(clock * 0.27) * 0.008 * idle) * (1 - o);
    const d = lmix(lmix(fit(C.r), fit(mobile.matches ? Rm.r * 0.84 : Rm.r), ci), openDist(), o);
    cam.position.set(tgt.x + d * Math.cos(el) * Math.sin(az), tgt.y + d * Math.sin(el), tgt.z + d * Math.cos(el) * Math.cos(az));
    cam.lookAt(tgt);
  }

  // lights follow the room: they ease towards its settings
  const Lt = { sky: new THREE.Color(), ground: new THREE.Color(), sun: new THREE.Color(), lamp: new THREE.Color(), hemi: 0, sunI: 0, lampI: 0, sunPos: new THREE.Vector3(), lampPos: new THREE.Vector3() };
  function lightsFor(r, now) {
    const l = r.light;
    Lt.sky.set(l.sky); Lt.ground.set(l.ground); Lt.sun.set(l.sun); Lt.lamp.set(l.lamp); Lt.hemi = l.hemi; Lt.sunI = l.sunI; Lt.lampI = l.lampI;
    Lt.sunPos.set(...l.sunPos); Lt.lampPos.copy(r.lampPos);
    if (now) lights(1);
  }
  function lights(k) {
    hemi.color.lerp(Lt.sky, k); hemi.groundColor.lerp(Lt.ground, k); hemi.intensity = mix(hemi.intensity, Lt.hemi, k);
    sun.color.lerp(Lt.sun, k); sun.intensity = mix(sun.intensity, Lt.sunI, k); sun.position.lerp(Lt.sunPos, k);
    lamp.color.lerp(Lt.lamp, k); lamp.intensity = mix(lamp.intensity, Lt.lampI, k); lamp.position.lerp(Lt.lampPos, k);
  }

  // ---------- room arrows ----------
  const ctl = stage.querySelector('.rooms'), nameEl = ctl && ctl.querySelector('.room-name');
  function showName() { if (nameEl) nameEl.textContent = rooms[room].name[LANG]; }
  function swap(to) {
    scene.remove(rooms[room].k.g); room = to; scene.add(rooms[room].k.g); lightsFor(rooms[room]); showName();
  }
  function go(dir) {
    if (sw || introT < P.drop + P.wave * 0.6 || sNow > 0.5) return;
    const to = (room + dir + rooms.length) % rooms.length;
    if (still.matches) { rooms[room].U.uR.value = 0; swap(to); rooms[to].U.uR.value = MAXR; lights(1); return; }
    sw = { t: 0, to, phase: 0, landed: false };
  }
  if (ctl) {
    ctl.querySelector('.room-prev').addEventListener('click', () => go(-1));
    ctl.querySelector('.room-next').addEventListener('click', () => go(1));
  }

  // ---------- every frame ----------
  function step(dt) {
    clock += dt; idleT += dt * P.idle * (still.matches ? 0 : 1);
    if (introT < introEnd()) introT += dt * (sGoal > 0.25 ? 5 : 1);
    const pd = clamp(introT / P.drop);
    if (pd >= 1 && !landed) { landed = true; landAt = clock; }
    let hy = 3.0 * (1 - soft(pd)), lift = 0, R = MAXR * soft((introT - P.drop) / P.wave);
    const ci = ease(clamp((introT - P.drop - 0.15) / (P.wave * 1.1)));
    const sway = 1 - pd;
    let yaw = mix(-0.95, REST_YAW, ease(pd));

    if (sw) {
      sw.t += dt;
      if (sw.phase === 0) {
        const p = clamp(sw.t / 0.95);
        rooms[room].U.uR.value = MAXR * (1 - soft(p)); lift = LIFT * ease(p);
        if (p >= 1) { rooms[room].U.uR.value = 0; swap(sw.to); sw.phase = 1; sw.t = 0; }
        R = rooms[room].U.uR.value;
      } else {
        const pl = clamp(sw.t / 0.5); lift = LIFT * (1 - pl * pl);
        if (pl >= 1 && !sw.landed) { sw.landed = true; landAt = clock; }
        const pw = clamp((sw.t - 0.5) / (P.wave * 0.8)); R = MAXR * soft(pw);
        if (pw >= 1) sw = null;
      }
      yaw += Math.sin(clamp(lift / LIFT) * Math.PI) * 0.05;
    }
    rooms[room].U.uR.value = R;
    catcher.material.opacity = 0.16 * (1 - clamp((R - 0.5) / 1.2));
    catcher.visible = catcher.material.opacity > 0.002;

    const tl = clock - landAt, sq = tl >= 0 && tl < 0.8 && !still.matches ? Math.exp(-tl * 7) * Math.sin(tl * 18) * 0.06 : 0;
    const open = clamp(sNow);
    holder.position.y = hy + lift;
    holder.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    holder.rotation.set(sway * 0.09 * Math.sin(clock * 1.1 + 1) + lift * 0.12, yaw * (1 - ease(open)), sway * 0.12 * Math.sin(clock * 1.6) - lift * 0.08);

    rooms[room].idle.forEach((f) => f(idleT, R));
    lights(still.matches ? 1 : 1 - Math.pow(0.04, dt));
    pose(sNow);
    camera(ci, open);

    if (ctl) {
      if (ctl.hidden && introT > P.drop + P.wave * 0.6) { ctl.hidden = false; requestAnimationFrame(() => ctl.classList.add('on')); }
      ctl.classList.toggle('away', sNow > 0.4);
      ctl.querySelectorAll('button').forEach((b) => { b.disabled = sNow > 0.4; });
    }
  }

  function goal() {
    const steps = document.querySelectorAll('.step');
    const stageBottom = mobile.matches ? stage.getBoundingClientRect().bottom : 0;
    const ref = mobile.matches ? stageBottom + (innerHeight - stageBottom) * 0.38 : innerHeight / 2;
    const c = [...steps].map((e) => { const b = e.getBoundingClientRect(); return b.top + Math.min(b.height, innerHeight) / 2; });
    let s = 0;
    if (ref <= c[0]) s = 0;
    else if (ref >= c[c.length - 1]) s = c.length - 1;
    else for (let i = 0; i < c.length - 1; i++) if (ref >= c[i] && ref < c[i + 1]) { s = i + (ref - c[i]) / (c[i + 1] - c[i]); break; }
    sGoal = rest(s);
  }

  function size() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 0.9 ? 34 : 30; cam.updateProjectionMatrix();
  }

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!ready) return;
    const ds = sGoal - sNow; sNow = Math.abs(ds) < 0.0005 ? sGoal : sNow + ds * (still.matches ? 1 : 1 - Math.pow(0.0006, dt));
    pxNow += (px - pxNow) * 0.06; pyNow += (py - pyNow) * 0.06;
    step(dt);
    renderer.render(scene, cam);
  }

  addEventListener('scroll', goal, { passive: true });
  addEventListener('resize', () => { size(); goal(); });
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  // ---------- ?ayar: sliders for the motion ----------
  function replay() { introT = 0; landed = false; landAt = -9; sw = null; rooms.forEach((r) => { r.U.uR.value = 0; }); }
  function panel() {
    const el = document.createElement('div'); el.className = 'ayar';
    const rows = [
      ['drop', 'Defterin inişi', 1, 6, 0.1, ' sn'], ['wave', 'Dalganın yayılması', 1, 8, 0.1, ' sn'],
      ['width', 'Dalga çizgisi kalınlığı', 0.05, 1, 0.01, ''], ['rim', 'Dalga çizgisi koyuluğu', 0, 1, 0.05, ''],
      ['bump', 'Dalganın kabarması', 0, 0.6, 0.01, ''], ['idle', 'Odadaki hareket hızı', 0, 2.5, 0.05, '×'],
    ];
    el.innerHTML = '<b>Hareket ayarları</b>' + rows.map(([k, l, a, b, st, u]) => `<label><span>${l} <output data-k="${k}">${P[k]}${u}</output></span><input type="range" min="${a}" max="${b}" step="${st}" value="${P[k]}" data-k="${k}" data-u="${u}"></label>`).join('') +
      '<div class="ayar-row"><button type="button" data-a="bas">Baştan oynat</button><button type="button" data-a="var">Varsayılan</button></div>';
    const apply = () => rooms.forEach((r) => { r.U.uW.value = P.width; r.U.uRim.value = P.rim; r.U.uBump.value = P.bump; });
    el.addEventListener('input', (e) => { const i = e.target; if (!i.dataset.k) return; P[i.dataset.k] = +i.value; el.querySelector(`output[data-k="${i.dataset.k}"]`).textContent = i.value + i.dataset.u; apply(); });
    el.addEventListener('click', (e) => {
      const a = e.target.dataset && e.target.dataset.a; if (!a) return;
      if (a === 'var') { Object.assign(P, DEF); el.querySelectorAll('input').forEach((i) => { i.value = P[i.dataset.k]; el.querySelector(`output[data-k="${i.dataset.k}"]`).textContent = P[i.dataset.k] + i.dataset.u; }); apply(); }
      replay();
    });
    document.body.appendChild(el);
  }

  // ---------- load: fonts and screens first, then draw the pages and build the rooms ----------
  const img = (src) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src; });
  Promise.all([
    document.fonts.load('800 64px Figtree'), document.fonts.load('600 40px Figtree'),
    img(BASE + 'logo.svg'),
    ...T.shots.map((n) => img(`${BASE}img/${LANG}-${n}.jpg`)),
  ]).then(([, , logo, ...shots]) => {
    coverFace.material.map = coverTex(logo);
    coverInside.material.map = mirror(shotPage(shots[0], 21));
    leaves.forEach((g, i) => {
      const { front, rear } = g.userData;
      front.material.map = i < 6 ? writtenPage(T.pages[i], i * 977 + 5) : writtenPage(T.endRight, 4441);
      S = i * 71 + 3;
      rear.material.map = mirror(i < 5 ? shotPage(shots[i + 1], i * 313 + 9) : i === 5 ? endLeft(logo) : tex(sheet(false)[0]));
      front.material.needsUpdate = rear.material.needsUpdate = true;
    });
    cardMats[2].map = cardTex(); cardMats[2].needsUpdate = true;
    coverFace.material.needsUpdate = coverInside.material.needsUpdate = true;

    S = 1234; roomTextures();
    rooms = window.LyfeRooms(THREE, K).make.map((f) => f());
    size();
    rooms.forEach((r) => scene.add(r.k.g)); renderer.compile(scene, cam); rooms.forEach((r) => scene.remove(r.k.g));
    scene.add(rooms[room].k.g); lightsFor(rooms[room], true); showName();
    if (/[?&]ayar/.test(location.search)) panel();
    if (still.matches) introT = introEnd();
    goal(); sNow = sGoal; ready = true;
    body.classList.add('has-3d');
  }).catch((e) => { console.error(e); off(); });
  requestAnimationFrame(frame);
})();
