// lyfenotebook.com · the notebook that opens as you scroll.
// The blue notebook floats over the page and leans towards the pointer; scrolling lays it down
// and opens it. Scroll position → one number `s`: 0 closed, 0→1 the band slides off and the
// cover opens, k→k+1 leaf k-1 turns, 6.5→7 the date card drops on the last page.
// Each spread rests while its text is read. The page's own paper shows through the canvas.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

main();

function main() {
  const body = document.body;
  const canvas = document.getElementById('defter');
  const stage = canvas && canvas.parentElement;
  const off = () => { body.classList.add('no-3d'); body.classList.remove('has-3d'); };
  if (!canvas) return off();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    if (!renderer.capabilities.isWebGL2) throw new Error('webgl2');
  } catch (e) { return off(); }

  const LANG = document.documentElement.lang === 'tr' ? 'tr' : 'en';
  const BASE = LANG === 'tr' ? '../' : '';
  const INK = '#1F3398', ZEMIN = '#F3F1EA', RED = '#AE3A2C';
  const PASTEL = ['#F7E2A0', '#F6CFD9', '#C6E8D8', '#C9E1F5', '#F8CDA8'];
  const mobile = matchMedia('(max-width: 900px)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');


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
  const lin = (h) => new THREE.Color(h); // colour management turns sRGB hex into linear
  const tex = (c, data) => { const t = new THREE.CanvasTexture(c); if (!data) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };
  const mirror = (t) => { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; return t; };
  function cv(w, h, draw, rep, data) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
    const t = tex(c, data); if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t;
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function tape(g, x, y, a) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(251,250,246,.82)'; g.shadowColor = 'rgba(31,51,152,.12)'; g.shadowBlur = 6; g.fillRect(-70, -20, 140, 40); g.restore(); }
  const blob = (g, x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };

  // one coffee stain: an uneven ring, darker where the coffee dried at the edge, a gap where the
  // mug's rim lifted, a second fainter ring a little off, and a drip
  function coffee(g, x, y, r) {
    g.save();
    const q = g.createRadialGradient(x, y, r * 0.15, x, y, r * 1.02);
    q.addColorStop(0, 'rgba(150,100,50,.025)'); q.addColorStop(0.86, 'rgba(150,100,50,.055)'); q.addColorStop(1, 'rgba(150,100,50,0)');
    g.fillStyle = q; g.beginPath(); g.arc(x, y, r * 1.02, 0, 7); g.fill();
    g.lineCap = 'round';
    const ring = (cx, cy, rad, k, gapA, gapB) => {
      for (let a = 0; a < Math.PI * 2; a += 0.035) {
        const gap = a > gapA && a < gapB ? 0.15 : 1;
        const rr2 = rad * (1 + 0.025 * Math.sin(a * 5 + 1) + 0.012 * Math.sin(a * 13));
        const w = 2 + 7 * Math.pow(0.5 + 0.5 * Math.sin(a * 2.7 + 0.8) * Math.cos(a * 1.3), 2);
        g.strokeStyle = `rgba(125,78,34,${k * gap * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(a * 3.1)))})`; g.lineWidth = w;
        g.beginPath(); g.arc(cx, cy, rr2, a, a + 0.04); g.stroke();
      }
    };
    ring(x, y, r, 0.16, 4.7, 5.5);
    ring(x + r * 0.09, y - r * 0.05, r * 0.94, 0.05, 0.6, 2.4);
    blob(g, x + r * 0.78, y + r * 0.82, r * 0.16, 'rgba(125,78,34,.09)');
    g.restore();
  }

  // A used page: warm paper, darker towards the edges, a thumb smudge somewhere near the outer
  // corner, faint pencil rubbing. `right`: the outer edge is on the right of the canvas.
  function sheet(right = true) {
    const c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d');
    g.fillStyle = '#F8F4E8'; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 3200; i++) { g.fillStyle = `rgba(80,70,50,${rnd() * 0.04})`; g.fillRect(rnd() * TW, rnd() * TH, 1, 1 + rnd() * 4); } // paper fibre
    const vg = g.createRadialGradient(TW / 2, TH / 2, TH * 0.32, TW / 2, TH / 2, TH * 0.78);
    vg.addColorStop(0, 'rgba(165,125,60,0)'); vg.addColorStop(1, 'rgba(165,125,60,.15)'); g.fillStyle = vg; g.fillRect(0, 0, TW, TH);
    const ox = right ? TW - 40 - rnd() * 90 : 40 + rnd() * 90;
    blob(g, ox, TH - 60 - rnd() * 260, 170 + rnd() * 110, `rgba(110,90,60,${0.06 + rnd() * 0.06})`);
    if (rnd() < 0.5) blob(g, 160 + rnd() * 700, 300 + rnd() * 900, 60 + rnd() * 80, 'rgba(90,90,110,.035)');
    g.fillStyle = 'rgba(150,115,60,.09)'; g.fillRect(right ? TW - 16 : 0, 0, 16, TH);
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

  function writtenPage(p, seed, stain) {
    S = seed; const [c, g] = sheet(true);
    if (stain) coffee(g, 300, 980, 128); // only the spending page: the morning coffee was on it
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
    w = w * 712 / 680; // the letters stay the size they were before the round ends got their room
    const h = w * 452 / 712, t = document.createElement('canvas'); t.width = w; t.height = h; const tg = t.getContext('2d');
    tg.drawImage(logo, 0, 0, w, h); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = color; tg.fillRect(0, 0, w, h);
    g.drawImage(t, cx - w / 2, cy - h / 2);
  }
  // the cover: blue cloth, the hinge groove by the spine, scuffed corners
  const CVW = 1024, CVH = Math.round(1024 * CH / CW);
  function coverTex(logo) {
    const c = document.createElement('canvas'); c.width = CVW; c.height = CVH; const g = c.getContext('2d'), W = CVW, H = CVH;
    g.fillStyle = INK; g.fillRect(0, 0, W, H);
    S = 3; for (let i = 0; i < 16000; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.035})`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1); } // cloth grain
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(0,0,30,${rnd() * 0.06})`; g.fillRect(rnd() * W, rnd() * H, 1, 1 + rnd() * 2); }
    const gx = W * 0.05; g.fillStyle = 'rgba(0,0,20,.22)'; g.fillRect(gx, 0, 6, H); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(gx + 6, 0, 3, H);
    [[W, 0, 200], [W, H, 220], [0, 0, 90], [0, H, 90]].forEach(([x, y, r]) => blob(g, x, y, r, 'rgba(225,230,255,.12)'));
    g.strokeStyle = 'rgba(225,230,255,.10)'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) { const x = rnd() * W, y = rnd() * H, a = rnd() * 6.28, l = 20 + rnd() * 70; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.strokeStyle = 'rgba(243,241,234,.22)'; g.lineWidth = 3; rr(g, 90, 56, W - 146, H - 112, 18); g.stroke();
    logoOn(g, logo, ZEMIN, W * 0.53, H * 0.44, 540);
    g.fillStyle = 'rgba(243,241,234,.72)'; g.font = '800 40px Figtree'; g.textAlign = 'center';
    if ('letterSpacing' in g) g.letterSpacing = '10px';
    g.fillText(T.cover, W * 0.53, H * 0.44 + 270);
    return tex(c);
  }
  // where the logo is printed the cloth is smoother and catches the light
  function foilTex(logo) {
    return cv(CVW, CVH, (g, W, H) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgb(225,225,225)'; g.fillRect(W * 0.05, 0, 9, H);
      logoOn(g, logo, '#5c5c5c', W * 0.53, H * 0.44, 540);
    }, null, true);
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
  // book cloth: a fine weave, used as a bump map
  const clothBump = cv(256, 256, (g, w, h) => {
    const im = g.createImageData(w, h), d = im.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, wx = Math.sin(x * Math.PI / 2) * 0.5 + 0.5, wy = Math.sin(y * Math.PI / 2) * 0.5 + 0.5;
      const v = ((x >> 1) + (y >> 1)) % 2 ? wx : wy, n = 0.82 + rnd() * 0.18;
      d[i] = d[i + 1] = d[i + 2] = 90 + v * n * 150; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }, [14, 18], true);


  // ---------- renderer, scene, light ----------
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c2, 0.55));
  const sun = new THREE.DirectionalLight(0xfff1dc, 1.9); sun.position.set(-2.2, 5, 3); sun.castShadow = true;
  const sm = mobile.matches ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 20 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 6;
  scene.add(sun);
  // the notebook's shadow falls on the page itself
  const table = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.16, color: 0x1F3398 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);

  // ---------- the notebook ----------
  const holder = new THREE.Group(); scene.add(holder);    // drops, tilts and turns the notebook as a whole
  const book = new THREE.Group(); holder.add(book);         // spine on x = 0, pages towards +x
  const bookMats = [];
  const keep = (m) => { bookMats.push(m); return m; };
  const clothMat = (color, o = {}) => keep(new THREE.MeshPhysicalMaterial({
    color: lin(color), roughness: 0.86, bumpMap: clothBump, bumpScale: 1.2, sheen: 0.35, sheenColor: lin('#4a5cc8'), sheenRoughness: 0.55, ...o,
  }));
  const blue = clothMat(INK);
  const spineBlue = clothMat('#1B2D8A', { side: THREE.DoubleSide });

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
  const backFace = new THREE.Mesh(faceGeo, clothMat(INK, { side: THREE.BackSide })); backFace.position.y = -0.0006; book.add(backFace);

  // the page block: a little swollen at the fore-edge from use
  const blockGeo = new THREE.BoxGeometry(PW - 0.008, KAL, PH - 0.016, 1, 4, 12);
  { const p = blockGeo.attributes.position, hw = (PW - 0.008) / 2;
    for (let i = 0; i < p.count; i++) if (p.getX(i) > hw - 0.001) { const y = p.getY(i), z = p.getZ(i); p.setX(i, hw + 0.009 * Math.sin(Math.PI * (y + KAL / 2) / KAL) * (1 - 0.4 * Math.pow(2 * z / PH, 2))); }
    blockGeo.computeVertexNormals(); }
  const edge = edgeTex(), paperTop = keep(new THREE.MeshStandardMaterial({ color: lin('#EFE8D8'), roughness: 1 }));
  const edgeMat = keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, map: edge }));
  const block = new THREE.Mesh(blockGeo, [edgeMat, edgeMat, paperTop, paperTop, edgeMat, edgeMat]);
  block.position.set(PW / 2, THICK + KAL / 2, 0); block.castShadow = block.receiveShadow = true; book.add(block);

  // the spine: a rounded back that holds the boards together
  const SPR = TOP / 2;
  const spineGeo = new THREE.CylinderGeometry(SPR, SPR, CH, 28, 1, true, Math.PI, Math.PI);
  spineGeo.rotateX(Math.PI / 2); spineGeo.translate(0, SPR, 0);
  const spine = new THREE.Mesh(spineGeo, spineBlue); spine.castShadow = true; book.add(spine);
  [-1, 1].forEach((sd) => { // headbands peeking out at the head and tail
    const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, KAL + 0.01, 10), keep(new THREE.MeshStandardMaterial({ color: lin(RED), roughness: 0.7 })));
    hb.position.set(0.004, THICK + KAL / 2, sd * (PH / 2 - 0.004)); book.add(hb);
  });

  // bookmarks between the pages: index tabs, sticky notes, a receipt, a red ribbon
  const things = new THREE.Group(); book.add(things);
  const flat = (w, d, color, p, ry, map) => {
    const mk = (withMap) => keep(new THREE.MeshStandardMaterial({ color: lin(color), roughness: 0.9, map: withMap ? map : null }));
    const mats = map ? [0, 0, 1, 0, 0, 0].map((m) => mk(m)) : mk(false);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.0028, d), mats); m.position.set(...p); m.rotation.y = ry || 0; m.castShadow = true; m.receiveShadow = true; things.add(m); return m;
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
    keep(new THREE.MeshPhysicalMaterial({ color: lin(RED), roughness: 0.45, side: THREE.DoubleSide, sheen: 1, sheenColor: lin('#ff9a8a'), sheenRoughness: 0.35 })));
  ribbon.castShadow = true; things.add(ribbon);

  // the elastic band that keeps it shut; it slides off before the cover opens
  const band = new THREE.Group(); book.add(band);
  const bandMat = keep(new THREE.MeshPhysicalMaterial({ color: lin('#121A52'), roughness: 0.5, sheen: 0.6, sheenColor: lin('#6070c0') }));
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
    const front = new THREE.Mesh(geo, keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.FrontSide })));
    const rear = new THREE.Mesh(geo, keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.BackSide })));
    front.castShadow = true; front.receiveShadow = rear.receiveShadow = true; g.add(front, rear); book.add(g);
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
  const coverFace = new THREE.Mesh(faceGeo, clothMat('#ffffff', { roughness: 0.9 })); coverFace.position.y = THICK / 2 + 0.0006; coverFace.receiveShadow = true; cover.add(coverFace);
  const coverInside = new THREE.Mesh(faceGeo, keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.BackSide }))); coverInside.position.y = -THICK / 2 - 0.0006; coverInside.receiveShadow = true; cover.add(coverInside);

  const cardMats = [0, 0, 1, 0, 0, 0].map((m) => keep(new THREE.MeshStandardMaterial({ color: m ? 0xffffff : lin(PASTEL[3]), roughness: 0.9 })));
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.006, 0.225), cardMats); card.castShadow = true; card.visible = false; book.add(card);

  // ---------- motion ----------
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const mix = (a, b, t) => a + (b - a) * t;
  // each step's turn happens in the middle of its scroll; the spread rests on either side
  const rest = (s) => { const i = Math.floor(s), f = s - i; return i + ease(clamp((f - 0.24) / 0.52)); };

  let sNow = 0, sGoal = 0, px = 0, py = 0, pxNow = 0, pyNow = 0, ready = false, dirty = true, fixS = null;
  const t0 = performance.now();
  function pose(s, time) {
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

    // the closed notebook floats a little and leans towards the pointer; it settles as it opens
    const rest0 = 1 - ease(open), idle = still.matches ? 0 : 1;
    book.position.x = -0.5 * rest0;
    holder.position.y = rest0 * (0.22 + 0.025 * Math.sin(time * 1.3) * idle);
    holder.rotation.set(rest0 * (-0.32 + pyNow * 0.08), rest0 * (-0.42 + pxNow * 0.22), rest0 * 0.06);

    // camera: frame the closed book, then the open spread
    const W = mix(1.85, 2.5, ease(open)), H = mix(2.0, 1.7, ease(open));
    const el = mix(1.0, 1.2, ease(open)); // angle above the table
    const fov = cam.fov * Math.PI / 180, tf = Math.tan(fov / 2);
    const d = Math.max((H / 2) / tf, (W / 2) / (tf * cam.aspect));
    const zc = 0.04 + rest0 * 0.08;
    cam.position.set(0, d * Math.sin(el) + rest0 * 0.15, zc + d * Math.cos(el));
    cam.lookAt(0, rest0 * 0.18, zc);
  }

  function goal() {
    if (fixS != null) return;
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
    renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = w / h < 0.9 ? 34 : 30; cam.updateProjectionMatrix(); dirty = true;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!ready) return;
    const time = (now - t0) / 1000;
    const k = still.matches ? 1 : 0.12;
    const ds = sGoal - sNow; sNow = Math.abs(ds) < 0.0005 ? sGoal : sNow + ds * k;
    pxNow += (px - pxNow) * 0.06; pyNow += (py - pyNow) * 0.06;
    const moving = Math.abs(ds) > 0.0005 || (sNow < 1 && !still.matches);
    if (!moving && !dirty) return;
    pose(sNow, time); renderer.render(scene, cam); dirty = false;
  }

  addEventListener('scroll', goal, { passive: true });
  addEventListener('resize', () => { size(); goal(); });
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  // ---------- load: fonts and screens first, then draw the pages ----------
  const img = (src) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src; });
  Promise.all([
    document.fonts.load('800 64px Figtree'), document.fonts.load('600 40px Figtree'),
    img(BASE + 'logo.svg'),
    ...T.shots.map((n) => img(`${BASE}img/${LANG}-${n}.jpg`)),
  ]).then(([, , logo, ...shots]) => {
    coverFace.material.map = coverTex(logo);
    coverFace.material.roughnessMap = foilTex(logo);
    coverInside.material.map = mirror(shotPage(shots[0], 21));
    leaves.forEach((g, i) => {
      const { front, rear } = g.userData;
      front.material.map = i < 6 ? writtenPage(T.pages[i], i * 977 + 5, i === 2) : writtenPage(T.endRight, 4441);
      S = i * 71 + 3;
      rear.material.map = mirror(i < 5 ? shotPage(shots[i + 1], i * 313 + 9) : i === 5 ? endLeft(logo) : tex(sheet(false)[0]));
      front.material.needsUpdate = rear.material.needsUpdate = true;
    });
    cardMats[2].map = cardTex(); cardMats[2].needsUpdate = true;
    coverFace.material.needsUpdate = coverInside.material.needsUpdate = true;
    bookMats.forEach((m) => { m.envMapIntensity = 0.55; });
    size(); goal();
    const q = new URLSearchParams(location.search); // ?s=2 holds the notebook at one moment, for checking
    if (q.has('s')) { fixS = +q.get('s'); sGoal = fixS; }
    sNow = sGoal; ready = true; dirty = true;
    body.classList.add('has-3d'); body.classList.remove('no-3d');
  }).catch((e) => { console.error(e); off(); });
  requestAnimationFrame(frame);
}
