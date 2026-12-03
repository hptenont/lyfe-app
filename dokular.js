// lyfenotebook.com · textures for the rooms, drawn once at load from noise (no image files).
// Each surface gets a colour map and, where it has relief, a height map used as a bump map:
// oak and walnut grain, floor planks, wall plaster, cork, woven fabric, linen, terracotta,
// tiles, a window sky for each time of day, and the small printed things (clock face, list, phone).
export function makeTextures(THREE, { aniso, LANG, T, INK }) {
  let S = 4242; const rnd = () => (S = (S * 16807) % 2147483647) / 2147483647;

  // periodic value noise, so every texture tiles without a seam
  function noise(seed) {
    const p = new Uint16Array(512), v = new Float32Array(256);
    let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 256; i++) { p[i] = i; v[i] = r(); }
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    for (let i = 0; i < 256; i++) p[i + 256] = p[i];
    return (x, y, px, py) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
      const H = (i, j) => v[p[(p[i & 255] + j) & 255]], a = H(x0, y0), b = H(x1, y0), c = H(x0, y1), d = H(x1, y1);
      const u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
      return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
    };
  }
  const fbm = (n, x, y, px, py, oct) => { let s = 0, a = 0.5, f = 1, t = 0; for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f, px * f, py * f); t += a; a *= 0.5; f *= 2; } return s / t; };
  const N1 = noise(11), N2 = noise(23), N3 = noise(37);
  const mixc = (a, b, t, o) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; };
  const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

  // fn(u, v, out) fills out[0..2] colour 0–255 and out[3] height 0–1
  function paint(w, h, fn) {
    const a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = b.width = w; a.height = b.height = h;
    const ga = a.getContext('2d'), gb = b.getContext('2d'), ia = ga.createImageData(w, h), ib = gb.createImageData(w, h), da = ia.data, db = ib.data, o = [0, 0, 0, 0];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      fn(x / w, y / h, o); const i = (y * w + x) * 4;
      da[i] = o[0]; da[i + 1] = o[1]; da[i + 2] = o[2]; da[i + 3] = 255;
      const hv = cl(o[3]) * 255; db[i] = db[i + 1] = db[i + 2] = hv; db[i + 3] = 255;
    }
    ga.putImageData(ia, 0, 0); gb.putImageData(ib, 0, 0);
    return [a, b];
  }
  function tx(c, color, rep) {
    const t = new THREE.CanvasTexture(c); t.anisotropy = aniso;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  const pair = (cs, rep) => ({ map: tx(cs[0], true, rep), bump: tx(cs[1], false, rep) });
  function draw(w, h, fn, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return tx(c, true, rep); }

  // wood: long grain along u, growth rings bent by noise, fine pores
  function wood(w, h, light, dark, seedShift) {
    return paint(w, h, (u, v, o) => {
      const n1 = fbm(N1, u * 3 + seedShift, v * 18, 3, 18, 4);
      const ring = 0.5 + 0.5 * Math.sin((v * 30 + n1 * 5.5) * Math.PI * 2);
      const fine = fbm(N2, u * 64, v * 192, 64, 192, 2);
      const t = cl(0.45 * ring * ring + 0.38 * n1 + 0.17 * fine);
      mixc(light, dark, t, o); o[3] = 0.55 * ring + 0.45 * fine;
    });
  }
  const X = {};
  X.oak = pair(wood(1024, 512, [222, 178, 128], [168, 116, 70], 0), [1, 1]);
  X.walnut = pair(wood(1024, 512, [120, 84, 60], [70, 46, 32], 7), [1, 1]);
  X.birch = pair(wood(1024, 512, [236, 212, 176], [206, 172, 128], 3), [1, 1]);

  // floor planks: six boards per tile, each its own tone, seams and staggered end joints
  function planks(light, dark) {
    const rows = 6, tone = [], joint = [];
    for (let i = 0; i < rows; i++) { tone.push((rnd() - 0.5) * 0.22); joint.push(rnd()); }
    return paint(1024, 1024, (u, v, o) => {
      const r = Math.floor(v * rows), fv = v * rows - r;
      const ju = (joint[r] + (u < joint[r] ? 0 : 0)) % 1;
      const n1 = fbm(N1, u * 2 + r * 1.7, v * 16, 2, 16, 4);
      const ring = 0.5 + 0.5 * Math.sin((v * 22 + n1 * 4 + r) * Math.PI * 2);
      const fine = fbm(N3, u * 48, v * 160, 48, 160, 2);
      let t = cl(0.4 * ring * ring + 0.4 * n1 + 0.2 * fine + tone[r]);
      let hgt = 0.6 + 0.25 * ring + 0.15 * fine;
      const seam = Math.min(fv, 1 - fv) * 1024 / rows;
      const dj = Math.abs(u - ju) * 1024;
      if (seam < 2.2 || dj < 1.6) { t = 1.25; hgt = 0.05; }
      mixc(light, dark, Math.min(t, 1.2) / 1.2, o); o[3] = hgt;
    });
  }
  X.planks = pair(planks([196, 146, 100], [128, 86, 52]), [4, 4]);
  X.planksDark = pair(planks([104, 84, 92], [58, 46, 56]), [4, 4]);

  // plaster: near white so the wall colour shows through, soft relief
  X.plaster = pair(paint(512, 512, (u, v, o) => {
    const a = fbm(N1, u * 6, v * 6, 6, 6, 5), b = fbm(N2, u * 48, v * 48, 48, 48, 3);
    const c = 232 + a * 18 + b * 6; o[0] = c; o[1] = c; o[2] = c - 2; o[3] = 0.5 * a + 0.5 * b;
  }), [5, 4]);

  X.cork = pair(paint(512, 512, (u, v, o) => {
    const a = fbm(N2, u * 40, v * 40, 40, 40, 3), sp = N3(u * 160, v * 160, 160, 160);
    const t = cl(a * 0.7 + (sp > 0.82 ? 0.5 : 0) + (sp < 0.12 ? -0.3 : 0));
    mixc([206, 160, 108], [132, 88, 50], t, o); o[3] = 1 - t;
  }), [1, 1]);

  // woven fabric (rug) and linen (bedding, curtains): near white, tinted by the material colour
  X.weave = pair(paint(512, 512, (u, v, o) => {
    const k = 96, wu = Math.sin(u * k * Math.PI * 2), wv = Math.sin(v * k * Math.PI * 2);
    const over = (Math.floor(u * k) + Math.floor(v * k)) % 2 ? wu : wv;
    const n = fbm(N1, u * 8, v * 8, 8, 8, 3);
    const c = 214 + over * 14 + n * 24; o[0] = c; o[1] = c; o[2] = c; o[3] = 0.5 + 0.5 * over;
  }), [3, 3]);
  X.linen = pair(paint(512, 512, (u, v, o) => {
    const a = Math.sin(u * 220 * Math.PI) * 0.5 + 0.5, b = Math.sin(v * 220 * Math.PI) * 0.5 + 0.5;
    const n = fbm(N2, u * 16, v * 64, 16, 64, 3);
    const c = 228 + (a * b) * 10 + n * 16; o[0] = c; o[1] = c; o[2] = c; o[3] = a * b * 0.6 + n * 0.4;
  }), [3, 3]);

  X.terracotta = pair(paint(256, 256, (u, v, o) => {
    const a = fbm(N1, u * 8, v * 8, 8, 8, 4), b = fbm(N3, u * 64, v * 64, 64, 64, 2);
    mixc([206, 124, 84], [160, 88, 58], cl(a * 0.8 + b * 0.3), o); o[3] = b;
  }), [2, 1]);

  // tiles: 4 × 4 glazed squares with grout
  X.tiles = pair(paint(512, 512, (u, v, o) => {
    const k = 4, fu = (u * k) % 1, fv = (v * k) % 1, id = Math.floor(u * k) * 7 + Math.floor(v * k) * 3;
    const g = Math.min(fu, 1 - fu, fv, 1 - fv) * 512 / k;
    const n = fbm(N2, u * 12, v * 12, 12, 12, 3);
    if (g < 3) { o[0] = 188; o[1] = 190; o[2] = 186; o[3] = 0; return; }
    const c = 242 - (id % 5) * 2 + n * 8; o[0] = c; o[1] = c + 1; o[2] = c; o[3] = 0.9 + n * 0.1;
  }), [6, 2]);
  X.checker = pair(paint(512, 512, (u, v, o) => {
    const k = 2, iu = Math.floor(u * k), iv = Math.floor(v * k), fu = (u * k) % 1, fv = (v * k) % 1;
    const g = Math.min(fu, 1 - fu, fv, 1 - fv) * 512 / k, n = fbm(N1, u * 10, v * 10, 10, 10, 3);
    if (g < 2.5) { o[0] = 170; o[1] = 168; o[2] = 160; o[3] = 0; return; }
    const dark = (iu + iv) % 2;
    if (dark) { o[0] = 196 + n * 10; o[1] = 208 + n * 10; o[2] = 224 + n * 8; } else { o[0] = 240 + n * 8; o[1] = 234 + n * 8; o[2] = 220 + n * 8; }
    o[3] = 0.9;
  }), [8, 8]);

  X.leaf = draw(256, 512, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#4E8A5E'); q.addColorStop(0.5, '#6FAE7C'); q.addColorStop(1, '#4E8A5E');
    g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(214,240,200,.55)'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke();
    g.lineWidth = 2.5; g.strokeStyle = 'rgba(214,240,200,.35)';
    for (let y = h * 0.92; y > 30; y -= 34) { g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w * 0.3, y - 30, 4, y - 60); g.moveTo(w / 2, y); g.quadraticCurveTo(w * 0.7, y - 30, w - 4, y - 60); g.stroke(); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(30,60,30,${rnd() * 0.08})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
  });
  X.snake = draw(128, 512, (g, w, h) => {
    g.fillStyle = '#3F7A55'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 18 + rnd() * 16) { g.fillStyle = `rgba(190,220,160,${0.18 + rnd() * 0.12})`; g.beginPath(); g.ellipse(w / 2, y, w * 0.55, 5 + rnd() * 4, (rnd() - 0.5) * 0.3, 0, 6.28); g.fill(); }
    g.fillStyle = 'rgba(214,206,120,.8)'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
  });
  X.peel = pair(paint(256, 256, (u, v, o) => { const a = N3(u * 90, v * 90, 90, 90), b = fbm(N1, u * 6, v * 6, 6, 6, 3); mixc([246, 150, 52], [226, 112, 30], cl(b), o); o[3] = 1 - a * a; }), [1, 1]);
  X.crust = pair(paint(256, 256, (u, v, o) => { const a = fbm(N2, u * 10, v * 10, 10, 10, 5), b = N3(u * 60, v * 60, 60, 60); mixc([226, 170, 96], [150, 88, 40], cl(a * 1.1 - 0.1), o); o[3] = a * 0.7 + b * 0.3; }), [1, 1]);

  // the sky seen through the window, one per time of day
  X.skyDay = draw(1024, 512, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#8FC1EA'); q.addColorStop(0.75, '#E6F1F8'); q.addColorStop(1, '#F6F2E6'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.filter = 'blur(14px)'; g.fillStyle = 'rgba(255,255,255,.85)';
    [[180, 120, 120], [300, 100, 90], [720, 170, 140], [840, 150, 90]].forEach(([x, y, r]) => { g.beginPath(); g.ellipse(x, y, r, r * 0.38, 0, 0, 6.28); g.fill(); });
    g.filter = 'blur(3px)'; g.fillStyle = '#9DC3AA'; g.beginPath(); g.ellipse(200, 560, 420, 170, 0, 0, 6.28); g.fill();
    g.fillStyle = '#86B396'; g.beginPath(); g.ellipse(820, 580, 380, 190, 0, 0, 6.28); g.fill();
    g.fillStyle = '#6E9E7E'; for (let i = 0; i < 9; i++) { const x = 380 + i * 52, y = 420 + Math.sin(i) * 10; g.beginPath(); g.ellipse(x, y, 30, 48, 0, 0, 6.28); g.fill(); }
    g.filter = 'none';
  });
  X.skyMorning = draw(1024, 512, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#B9D6EE'); q.addColorStop(0.6, '#FBE2C6'); q.addColorStop(1, '#F7C99E'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.filter = 'blur(20px)'; g.fillStyle = 'rgba(255,240,200,.95)'; g.beginPath(); g.arc(560, 360, 70, 0, 6.28); g.fill();
    g.filter = 'blur(2px)'; g.fillStyle = '#DDBFA8';
    [[0, 330, 140, 200], [150, 360, 110, 160], [270, 300, 150, 230], [460, 380, 90, 150], [600, 340, 160, 190], [800, 300, 224, 230]].forEach(([x, y, ww, hh]) => g.fillRect(x, y, ww, hh));
    g.fillStyle = 'rgba(255,248,230,.6)'; for (let i = 0; i < 40; i++) g.fillRect(20 + rnd() * 980, 340 + rnd() * 140, 10, 14);
    g.filter = 'none';
  });
  X.skyNight = draw(1024, 512, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0B1233'); q.addColorStop(1, '#27366E'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(255,250,230,${0.3 + rnd() * 0.7})`; const r = rnd() < 0.1 ? 1.6 : 0.8; g.beginPath(); g.arc(rnd() * w, rnd() * h * 0.75, r, 0, 6.28); g.fill(); }
    g.filter = 'blur(18px)'; g.fillStyle = 'rgba(247,233,192,.35)'; g.beginPath(); g.arc(640, 130, 70, 0, 6.28); g.fill();
    g.filter = 'none'; g.fillStyle = '#F7E9C0'; g.beginPath(); g.arc(640, 130, 34, 0, 6.28); g.fill(); g.fillStyle = '#121B45'; g.beginPath(); g.arc(626, 120, 32, 0, 6.28); g.fill();
    g.fillStyle = '#0A0F28'; [[0, 400, 180, 112], [160, 430, 120, 82], [300, 380, 140, 132], [700, 410, 160, 102], [860, 370, 164, 142]].forEach(([x, y, ww, hh]) => g.fillRect(x, y, ww, hh));
    g.fillStyle = 'rgba(255,214,140,.85)'; for (let i = 0; i < 26; i++) g.fillRect(rnd() * 1000, 400 + rnd() * 90, 8, 10);
  });

  X.clockFace = draw(512, 512, (g, w) => {
    g.fillStyle = '#FBFAF6'; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); g.fillStyle = INK; g.strokeStyle = INK;
    for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * Math.PI / 30); g.lineWidth = i % 5 ? 3 : 9; g.beginPath(); g.moveTo(0, -226); g.lineTo(0, i % 5 ? -210 : -190); g.stroke(); g.restore(); }
    g.font = '700 46px Figtree'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = i * Math.PI / 6; g.fillText(String(i), Math.sin(a) * 158, -Math.cos(a) * 158); }
    g.font = '800 26px Figtree'; g.fillText('lyfe', 0, 70);
  });
  X.note = draw(128, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(31,51,152,.75)'; g.lineWidth = 4; g.lineCap = 'round'; [32, 54, 76].forEach((y, i) => { g.beginPath(); g.moveTo(16, y); for (let x = 16; x < 110 - i * 24; x += 8) g.lineTo(x, y + Math.sin(x * 0.4 + i) * 2.5); g.stroke(); }); });
  X.list = draw(256, 360, (g, w, h) => {
    g.fillStyle = '#FFFDF6'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,136,177,.4)'; g.lineWidth = 2;
    for (let y = 80; y < h; y += 46) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = INK; g.font = '800 32px Figtree'; g.fillText(T.list[0], 22, 58); g.font = '600 26px Figtree';
    T.list.slice(1).forEach((l, i) => { g.fillText(l, 52, 114 + i * 46); g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(22, 94 + i * 46, 18, 18); });
    g.beginPath(); g.moveTo(25, 102 + 3 * 46); g.lineTo(31, 110 + 3 * 46); g.lineTo(42, 92 + 3 * 46); g.stroke();
  });
  X.digits = draw(256, 128, (g) => { g.fillStyle = '#0E0E16'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#FFB866'; g.font = '800 78px Figtree'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('23:47', 128, 68); });
  X.lock = draw(256, 512, (g) => {
    const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, '#3B4A86'); q.addColorStop(1, '#1F3398'); g.fillStyle = q; g.fillRect(0, 0, 256, 512);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 80px Figtree'; g.fillText('23:47', 128, 150); g.font = '600 20px Figtree'; g.fillText(T.date, 128, 186);
  });
  X.photo = draw(256, 320, (g) => {
    g.fillStyle = '#C9E1F5'; g.fillRect(0, 0, 256, 320); g.fillStyle = '#F7E2A0'; g.beginPath(); g.arc(178, 100, 34, 0, 6.28); g.fill();
    g.fillStyle = '#C6E8D8'; g.beginPath(); g.ellipse(70, 330, 190, 140, 0, 0, 6.28); g.fill();
    g.fillStyle = '#7FB59A'; g.beginPath(); g.ellipse(230, 350, 170, 120, 0, 0, 6.28); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(104, 214, 9, 0, 6.28); g.arc(128, 220, 8, 0, 6.28); g.fill();
  });
  X.LANG = LANG;
  return X;
}
