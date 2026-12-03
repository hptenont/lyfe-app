// lyfenotebook.com · the notebook that opens as you scroll.
// Built on January's 3D stop-motion notebook (pazarlama/gonderiler/ocak/uretim/defter3d.html):
// a real-proportion A5 blue notebook, pastel tabs, leaves that curl as they turn.
// Scroll position → one number `s`: 0 closed, 0→1 the cover opens, k→k+1 leaf k-1 turns,
// 6.5→7 the date card drops on the last page. Each spread rests while its text is read.
(() => {
  'use strict';
  const body = document.body;
  const canvas = document.getElementById('defter');
  const stage = canvas && canvas.parentElement;
  const off = () => body.classList.add('no-3d');
  if (!canvas || !window.THREE) return off();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) { return off(); }

  const LANG = document.documentElement.lang === 'tr' ? 'tr' : 'en';
  const BASE = LANG === 'tr' ? '../' : '';
  const INK = '#1F3398', KAGIT = '#FBFAF6', ZEMIN = '#F3F1EA';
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
    },
  }[LANG];

  // ---------- page drawing ----------
  const PW = 1, PH = 1.41, KAL = 0.06;
  const TW = 1024, TH = Math.round(1024 * PH);
  let S = 7; const rnd = () => (S = (S * 16807) % 2147483647) / 2147483647;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = maxAniso; return t; };
  const mirror = (t) => { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; return t; };
  const lin = (h) => new THREE.Color(h).convertSRGBToLinear();

  function sheet() {
    const c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d');
    g.fillStyle = KAGIT; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(80,70,50,${rnd() * 0.035})`; g.fillRect(rnd() * TW, rnd() * TH, 1, 1 + rnd() * 4); } // paper fibre
    g.strokeStyle = 'rgba(120,136,177,.42)'; g.lineWidth = 2.5;
    for (let y = 214; y < TH - 24; y += 74) { g.beginPath(); g.moveTo(0, y); g.lineTo(TW, y); g.stroke(); }
    g.strokeStyle = 'rgba(174,58,44,.38)'; g.beginPath(); g.moveTo(92, 0); g.lineTo(92, TH); g.stroke();
    return [c, g];
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function tape(g, x, y, a) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(251,250,246,.82)'; g.shadowColor = 'rgba(31,51,152,.12)'; g.shadowBlur = 6; g.fillRect(-70, -20, 140, 40); g.restore(); }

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
    S = seed; const [c, g] = sheet();
    g.fillStyle = INK; g.font = '800 84px Figtree'; g.fillText(p.date, 124, 176);
    g.font = '600 54px Figtree'; g.fillStyle = 'rgba(31,51,152,.86)';
    p.lines.forEach((l, i) => { g.save(); g.translate(124, 214 + 74 * (i + 1) - 18); g.rotate((rnd() - 0.5) * 0.018); g.fillText(l, 0, 0); g.restore(); });
    if (p.sticker) sticker(g, p.sticker);
    return tex(c);
  }
  function shotPage(img, seed) {
    S = seed; const [c, g] = sheet();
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
  function coverTex(logo) {
    const c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d');
    g.fillStyle = INK; g.fillRect(0, 0, TW, TH);
    S = 3; for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.035})`; g.fillRect(rnd() * TW, rnd() * TH, 1 + rnd() * 2, 1); } // cloth grain
    g.strokeStyle = 'rgba(243,241,234,.22)'; g.lineWidth = 3; rr(g, 40, 40, TW - 80, TH - 80, 18); g.stroke();
    logoOn(g, logo, ZEMIN, TW / 2, TH * 0.44, 560);
    g.fillStyle = 'rgba(243,241,234,.72)'; g.font = '800 40px Figtree'; g.textAlign = 'center';
    if ('letterSpacing' in g) g.letterSpacing = '10px';
    g.fillText(T.cover, TW / 2, TH * 0.44 + 280);
    return tex(c);
  }
  function endLeft(logo) {
    S = 91; const [c, g] = sheet();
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

  // ---------- scene ----------
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c2, 0.66));
  const sun = new THREE.DirectionalLight(0xfff6e8, 0.55); sun.position.set(-2.2, 5, 3); sun.castShadow = true;
  const sm = mobile.matches ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); sun.shadow.radius = 6; scene.add(sun);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.16, color: 0x1F3398 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);

  const holder = new THREE.Group(); scene.add(holder);    // turns and lifts the closed notebook in the hero
  const book = new THREE.Group(); holder.add(book);         // spine on x = 0, pages towards +x
  const blue = new THREE.MeshStandardMaterial({ color: lin(INK), roughness: 0.85 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.04, 0.025, PH + 0.04), blue); back.position.set(PW / 2, 0.0125, 0); back.castShadow = back.receiveShadow = true; book.add(back);
  const block = new THREE.Mesh(new THREE.BoxGeometry(PW, KAL, PH), new THREE.MeshStandardMaterial({ color: lin('#EDE8DA'), roughness: 1 })); block.position.set(PW / 2, 0.025 + KAL / 2, 0); block.castShadow = true; book.add(block);
  for (let i = 0; i < 7; i++) { // pastel tabs past the edges
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.004, 0.11), new THREE.MeshStandardMaterial({ color: lin(PASTEL[i % 5]), roughness: 0.9 }));
    if (i < 4) m.position.set(PW + 0.06, 0.03 + i * 0.012, -PH / 2 + 0.25 + i * 0.27); else { m.position.set(0.2 + (i - 4) * 0.28, 0.03 + i * 0.008, -PH / 2 - 0.05); m.rotation.y = Math.PI / 2; }
    m.castShadow = true; book.add(m);
  }

  const L = 7, NX = 48, NZ = 6;
  const leaves = [];
  const yRight = (i) => 0.025 + KAL + 0.001 + (L - i) * 0.0009;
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
  // bend a leaf to angle th: the free edge lags (curl), one corner leads (twist)
  function bend(g, th) {
    const { geo } = g.userData, P = geo.attributes.position.array, B = geo.userData.base, sn = Math.sin(th), dx = PW / NX;
    for (let iz = 0; iz <= NZ; iz++) {
      let x = 0, y = 0; const zf = iz / NZ - 0.5;
      for (let ix = 0; ix <= NX; ix++) {
        const idx = (iz * (NX + 1) + ix) * 3, u = ix / NX;
        if (ix > 0) { const phi = th - g.userData.curl * sn * Math.pow(u, 1.35) + g.userData.twist * sn * u * zf * 2; x += dx * Math.cos(phi); y += dx * Math.sin(phi); }
        P[idx] = x; P[idx + 1] = y; P[idx + 2] = B[idx + 2];
      }
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  }

  const cover = new THREE.Group(); book.add(cover);
  const coverBox = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.04, 0.025, PH + 0.04), blue); coverBox.position.set(PW / 2, 0, 0); coverBox.castShadow = true; cover.add(coverBox);
  const faceGeo = new THREE.PlaneGeometry(PW, PH); faceGeo.rotateX(-Math.PI / 2); faceGeo.translate(PW / 2, 0, 0);
  const coverFace = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })); coverFace.position.y = 0.0135; cover.add(coverFace);
  const coverInside = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.BackSide })); coverInside.position.y = -0.0135; cover.add(coverInside);

  const cardMats = [0, 0, 1, 0, 0, 0].map((m) => new THREE.MeshStandardMaterial({ color: m ? 0xffffff : lin(PASTEL[3]), roughness: 0.9 }));
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.006, 0.225), cardMats); card.castShadow = true; card.visible = false; book.add(card);

  // ---------- motion ----------
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const mix = (a, b, t) => a + (b - a) * t;
  // each step's turn happens in the middle of its scroll; the spread rests on either side
  const rest = (s) => { const i = Math.floor(s), f = s - i; return i + ease(clamp((f - 0.24) / 0.52)); };

  let sNow = 0, sGoal = 0, px = 0, py = 0, pxNow = 0, pyNow = 0, ready = false, dirty = true, t0 = performance.now();
  function pose(s, time) {
    const open = clamp(s);
    cover.rotation.z = Math.PI * open;
    cover.position.y = 0.025 + KAL + 0.03 - (KAL + 0.03) * open;
    leaves.forEach((g, i) => {
      const k = i < L - 1 ? clamp(s - (i + 1)) : 0;
      if (k !== g.userData.k) { bend(g, Math.PI * k); g.userData.k = k; }
      g.position.y = k >= 0.5 ? yLeft(i) : yRight(i);
    });
    const kc = clamp((s - 6.55) / 0.4), kce = ease(kc);
    card.visible = s > 6.5;
    card.position.set(PW * 0.52, yRight(L - 1) + 0.012 + (1 - kce) * 0.7, PH * 0.3);
    card.rotation.set(0, 0.07 - (1 - kc) * 0.5, 0);

    // the closed notebook floats a little and leans towards the pointer; it settles as it opens
    const rest0 = 1 - open, idle = still.matches ? 0 : 1;
    book.position.x = -0.5 * rest0;
    holder.position.y = rest0 * (0.22 + 0.025 * Math.sin(time * 1.3) * idle);
    holder.rotation.set(rest0 * (-0.32 + pyNow * 0.08), rest0 * (-0.42 + pxNow * 0.22), rest0 * 0.06);

    // camera: frame the closed book, then the open spread
    const W = mix(1.85, 2.5, ease(open)), H = mix(2.0, 1.7, ease(open));
    const el = mix(1.0, 1.2, ease(open)); // angle above the table
    const fov = cam.fov * Math.PI / 180, tf = Math.tan(fov / 2);
    const d = Math.max((H / 2) / tf, (W / 2) / (tf * cam.aspect)) * 1.0;
    const zc = 0.04 + rest0 * 0.08;
    cam.position.set(0, d * Math.sin(el) + rest0 * 0.15, zc + d * Math.cos(el));
    cam.lookAt(0, rest0 * 0.18, zc);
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
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 0.9 ? 34 : 30; cam.updateProjectionMatrix(); dirty = true;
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
    coverInside.material.map = mirror(shotPage(shots[0], 21));
    leaves.forEach((g, i) => {
      const { front, rear } = g.userData;
      front.material.map = i < 6 ? writtenPage(T.pages[i], i * 977 + 5) : writtenPage(T.endRight, 4441);
      rear.material.map = mirror(i < 5 ? shotPage(shots[i + 1], i * 313 + 9) : i === 5 ? endLeft(logo) : tex(sheet()[0]));
      front.material.needsUpdate = rear.material.needsUpdate = true;
    });
    cardMats[2].map = cardTex(); cardMats[2].needsUpdate = true;
    coverFace.material.needsUpdate = coverInside.material.needsUpdate = true;
    size(); goal(); sNow = sGoal; ready = true; dirty = true;
    body.classList.add('has-3d');
  }).catch(off);
  requestAnimationFrame(frame);
})();
