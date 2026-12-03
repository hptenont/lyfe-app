// lyfenotebook.com · the rooms the notebook lands in.
// Each room is a small paper diorama: a desk whose top is y = 0 (the notebook sits on it at the
// origin), the floor, a back wall and a left wall with a window. Everything is built from simple
// shapes in Lyfe's pastel and ink. Every material comes from K.wave(U): it only shows inside the
// wave's radius U.uR, so a room appears as a ripple spreading from the notebook, and leaves the
// same way. Rooms are switched with the arrows; the notebook stays where it is.
window.LyfeRooms = function (THREE, K) {
  'use strict';
  const INK = '#1F3398', PASTEL = ['#F7E2A0', '#F6CFD9', '#C6E8D8', '#C9E1F5', '#F8CDA8'];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // shared dimensions
  const DESK = { x0: -3.8, x1: 3.2, z0: -2.55, z1: 1.65, t: 0.22 };
  const FLOOR = -3.6, CEIL = 4.6, BACK = -2.75, LEFT = -4.8, RIGHT = 6.2, FRONT = 6.25;
  const WIN = { z0: 0.5, z1: 3.3, y0: 0.3, y1: 2.9 };

  function kit(U) {
    const g = new THREE.Group();
    const { mat, depth } = K.wave(U);
    const add = (geo, color, o = {}) => {
      const m = new THREE.Mesh(geo, o.material || mat(color, o));
      m.castShadow = o.cast !== false; m.receiveShadow = o.receive !== false; m.customDepthMaterial = depth;
      if (o.p) m.position.copy(o.p.isVector3 ? o.p : V(...o.p));
      if (o.r) m.rotation.set(...o.r);
      if (o.s) m.scale.set(...o.s);
      (o.parent || g).add(m); return m;
    };
    // big surfaces are cut into tiles so the wave can lift them locally
    const sg = (v) => Math.max(1, Math.min(32, Math.ceil(v / 0.35)));
    const box = (w, h, d, color, p, o = {}) => add(new THREE.BoxGeometry(w, h, d, sg(w), sg(h), sg(d)), color, { ...o, p });
    const cyl = (rt, rb, h, color, p, o = {}) => add(new THREE.CylinderGeometry(rt, rb, h, o.seg || 28, 1, !!o.open), color, { ...o, p });
    const sph = (r, color, p, o = {}) => add(new THREE.SphereGeometry(r, o.seg || 24, 16), color, { ...o, p });
    const grp = (p, r, parent) => { const q = new THREE.Group(); if (p) q.position.set(...p); if (r) q.rotation.set(...r); (parent || g).add(q); return q; };
    // a rod between two points
    const rod = (a, b, r, color, o = {}) => {
      const A = V(...a), B = V(...b), len = A.distanceTo(B);
      const m = add(new THREE.CylinderGeometry(r, r, len, 16), color, { ...o, p: A.clone().add(B).multiplyScalar(0.5) });
      m.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); return m;
    };
    const plane = (w, h, color, p, o = {}) => add(new THREE.PlaneGeometry(w, h, sg(w), sg(h)), color, { cast: false, ...o, p });
    return { g, U, mat, depth, add, box, cyl, sph, grp, rod, plane };
  }

  // desk, floor, back wall, left wall with a window; returns the window's glass
  function shell(k, c) {
    const { box, plane } = k;
    const dw = DESK.x1 - DESK.x0, dd = DESK.z1 - DESK.z0, dcx = (DESK.x0 + DESK.x1) / 2, dcz = (DESK.z0 + DESK.z1) / 2;
    box(dw, DESK.t, dd, c.desk, [dcx, -DESK.t / 2, dcz], { map: c.deskMap });
    const legH = -DESK.t - FLOOR;
    [[DESK.x0 + 0.25, DESK.z0 + 0.25], [DESK.x1 - 0.25, DESK.z0 + 0.25], [DESK.x0 + 0.25, DESK.z1 - 0.25], [DESK.x1 - 0.25, DESK.z1 - 0.25]]
      .forEach(([x, z]) => box(0.22, legH, 0.22, c.legs, [x, -DESK.t - legH / 2, z]));
    box(dw - 0.5, 0.5, 0.12, c.legs, [dcx, -DESK.t - 0.25, DESK.z0 + 0.25]); // apron
    const fw = RIGHT - LEFT, fd = FRONT - BACK;
    box(fw, 0.2, fd, c.floor, [(LEFT + RIGHT) / 2, FLOOR - 0.1, (BACK + FRONT) / 2], { map: c.floorMap, cast: false });
    const wh = CEIL - FLOOR;
    box(fw, wh, 0.2, c.wall, [(LEFT + RIGHT) / 2, (FLOOR + CEIL) / 2, BACK - 0.1], { map: c.wallMap, cast: false });
    // left wall in four pieces around the window
    const lx = LEFT - 0.1;
    box(0.2, wh, WIN.z0 - BACK, c.wall, [lx, (FLOOR + CEIL) / 2, (BACK + WIN.z0) / 2], { cast: false });
    box(0.2, wh, FRONT - WIN.z1, c.wall, [lx, (FLOOR + CEIL) / 2, (WIN.z1 + FRONT) / 2], { cast: false });
    box(0.2, WIN.y0 - FLOOR, WIN.z1 - WIN.z0, c.wall, [lx, (FLOOR + WIN.y0) / 2, (WIN.z0 + WIN.z1) / 2], { cast: false });
    box(0.2, CEIL - WIN.y1, WIN.z1 - WIN.z0, c.wall, [lx, (WIN.y1 + CEIL) / 2, (WIN.z0 + WIN.z1) / 2], { cast: false });
    // skirting
    box(fw, 0.28, 0.06, c.trim, [(LEFT + RIGHT) / 2, FLOOR + 0.14, BACK + 0.03], { cast: false });
    box(0.06, 0.28, fd, c.trim, [LEFT + 0.03, FLOOR + 0.14, (BACK + FRONT) / 2], { cast: false });
    // window: frame, sill, glass with the sky
    const wcz = (WIN.z0 + WIN.z1) / 2, wcy = (WIN.y0 + WIN.y1) / 2, ww = WIN.z1 - WIN.z0, wwh = WIN.y1 - WIN.y0;
    box(0.16, 0.12, ww + 0.2, c.trim, [LEFT + 0.02, WIN.y1, wcz]);
    box(0.5, 0.1, ww + 0.4, c.trim, [LEFT + 0.18, WIN.y0 - 0.05, wcz]);
    box(0.16, wwh, 0.1, c.trim, [LEFT + 0.02, wcy, WIN.z0]);
    box(0.16, wwh, 0.1, c.trim, [LEFT + 0.02, wcy, WIN.z1]);
    box(0.1, wwh, 0.06, c.trim, [LEFT + 0.02, wcy, wcz]);
    box(0.1, 0.06, ww, c.trim, [LEFT + 0.02, wcy, wcz]);
    const glass = plane(ww, wwh, '#ffffff', [LEFT - 0.12, wcy, wcz], { r: [0, Math.PI / 2, 0], map: c.sky, e: '#ffffff', ei: 1, emap: c.sky, receive: false });
    return { glass };
  }

  // a soft round sprite for steam and glow
  const puff = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  function steam(k, at, idle) {
    const s = [];
    for (let i = 0; i < 4; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0, depthWrite: false })); m.scale.setScalar(0.35); k.g.add(m); s.push(m); }
    const base = V(...at), d = base.length();
    idle.push((t, R) => s.forEach((m, i) => { const f = ((t * 0.35 + i / s.length) % 1); m.position.set(base.x + Math.sin(t * 1.3 + i) * 0.08 * f, base.y + f * 1.1, base.z); m.material.opacity = (R > d + 0.3 ? 1 : 0) * Math.sin(Math.PI * f) * 0.5; m.scale.setScalar(0.25 + f * 0.45); }));
  }
  function plant(k, at, leafColor, potColor, n, idle, tall) {
    const { cyl, grp, sph } = k;
    cyl(0.32, 0.25, 0.6, potColor, [at[0], at[1] + 0.3, at[2]]);
    cyl(0.29, 0.29, 0.04, '#6B5444', [at[0], at[1] + 0.58, at[2]], { cast: false });
    const leaves = [];
    for (let i = 0; i < n; i++) {
      const q = grp([at[0], at[1] + 0.58, at[2]], [0, i * 2.4, 0]);
      const lean = grp(null, [0, 0, 0.35 + (i % 3) * 0.18], q);
      const h = tall ? 1.3 + (i % 3) * 0.35 : 0.55 + (i % 2) * 0.2;
      sph(0.5, leafColor, [0, h / 2, 0], { parent: lean, s: [tall ? 0.12 : 0.3, h, 0.05] });
      leaves.push(lean);
    }
    idle.push((t) => leaves.forEach((l, i) => { l.rotation.x = Math.sin(t * 0.9 + i) * 0.05; }));
  }
  function lamp(k, base, head, color, shadeColor) {
    const { cyl, sph, rod, grp } = k;
    cyl(0.36, 0.4, 0.08, color, [base[0], 0.04, base[2]]);
    const knee = [base[0] + 0.35, 1.55, base[2] + 0.1];
    rod([base[0], 0.08, base[2]], knee, 0.04, color); sph(0.07, color, knee);
    rod(knee, head, 0.04, color);
    const shade = grp(head, [0.2, 0, -0.55]);
    cyl(0.12, 0.45, 0.55, shadeColor, [0, -0.2, 0], { parent: shade, open: true, side: THREE.DoubleSide });
    sph(0.12, '#FFF4D6', [0, -0.3, 0], { parent: shade, e: '#FFE7A8', ei: 1.4 });
    return shade;
  }
  function frame(k, p, w, h, color, pic) {
    k.box(w, h, 0.06, color, p);
    k.plane(w - 0.16, h - 0.16, '#ffffff', [p[0], p[1], p[2] + 0.035], { map: pic });
  }
  function books(k, p, list, upright) {
    let x = p[0];
    list.forEach(([w, h, c], i) => {
      if (upright) { k.box(w, h, 0.62, c, [x + w / 2, p[1] + h / 2, p[2]], { r: [0, 0, i === list.length - 1 ? -0.25 : 0] }); x += w + 0.02; }
      else k.box(h, w, 0.8 - i * 0.05, c, [p[0], p[1] + w / 2 + i * (w + 0.005), p[2]], { r: [0, (i - 1) * 0.12, 0] });
    });
  }

  // ---------- 1 · study corner, daytime ----------
  function study() {
    const U = K.uniforms(), k = kit(U), idle = [];
    const c = { desk: '#D8B48A', deskMap: K.tex.wood, legs: '#B98F63', floor: '#C9A27A', floorMap: K.tex.planks, wall: '#EDE4D3', wallMap: K.tex.grain, trim: '#FBFAF6', sky: K.tex.skyDay };
    shell(k, c);
    const { box, cyl, sph, plane } = k;
    lamp(k, [-2.9, 0, -1.8], [-1.75, 2.15, -1.25], INK, INK);
    plant(k, [2.55, 0, -1.85], '#7FB59A', '#F8CDA8', 8, idle);
    cyl(0.22, 0.2, 0.42, '#F6CFD9', [1.75, 0.21, 0.75]);
    k.add(new THREE.TorusGeometry(0.12, 0.035, 10, 24), '#F6CFD9', { p: [1.98, 0.22, 0.75], r: [0, 0, 0] });
    cyl(0.19, 0.19, 0.02, '#6B4A3A', [1.75, 0.4, 0.75], { cast: false });
    steam(k, [1.75, 0.5, 0.75], idle);
    cyl(0.17, 0.17, 0.45, INK, [-1.95, 0.225, -0.35]);
    [[-0.05, PASTEL[0]], [0.06, PASTEL[1]], [0, '#FBFAF6']].forEach(([o, col], i) => k.rod([-1.95 + o, 0.2, -0.35 + o], [-1.95 + o * 4 + (i - 1) * 0.15, 0.95, -0.35 + o * 3], 0.03, col));
    books(k, [2.35, 0, 0.35], [[0.16, 1.1, '#C9E1F5'], [0.18, 1.0, '#F7E2A0'], [0.14, 1.05, INK]], false);
    box(2.6, 1.6, 0.06, '#C8A27C', [-1.0, 2.35, BACK + 0.05], { map: K.tex.cork });
    [[-1.8, 2.7, 0], [-1.0, 2.25, 1], [-0.25, 2.65, 2], [-1.5, 1.9, 3], [-0.5, 1.85, 4]].forEach(([x, y, i]) => {
      box(0.46, 0.46, 0.02, PASTEL[i], [x, y, BACK + 0.1], { r: [0, 0, (i - 2) * 0.08], map: K.tex.scribble });
      sph(0.035, i % 2 ? INK : '#AE3A2C', [x, y + 0.17, BACK + 0.13]);
    });
    box(2.3, 0.08, 0.55, '#B98F63', [1.9, 2.05, BACK + 0.28]);
    books(k, [0.9, 2.09, BACK + 0.32], [[0.14, 0.62, INK], [0.12, 0.7, '#F6CFD9'], [0.16, 0.58, '#C6E8D8'], [0.13, 0.66, '#F7E2A0'], [0.12, 0.6, '#C9E1F5']], true);
    cyl(0.14, 0.18, 0.4, '#FBFAF6', [2.65, 2.29, BACK + 0.3]);
    // clock with a moving second hand
    const clock = k.grp([2.3, 3.55, BACK + 0.06]);
    cyl(0.42, 0.42, 0.08, INK, [0, 0, 0], { parent: clock, r: [Math.PI / 2, 0, 0] });
    cyl(0.36, 0.36, 0.09, '#FBFAF6', [0, 0, 0.005], { parent: clock, r: [Math.PI / 2, 0, 0] });
    const hour = box(0.035, 0.2, 0.02, INK, [0, 0.08, 0.06], { parent: clock }); hour.geometry.translate(0, 0.02, 0); hour.rotation.z = -0.9;
    const sec = k.grp([0, 0, 0.07], null, clock); box(0.016, 0.3, 0.01, '#AE3A2C', [0, 0.13, 0], { parent: sec });
    idle.push((t) => { sec.rotation.z = -Math.floor(t) * Math.PI / 30; });
    cyl(2.1, 2.1, 0.03, '#C9E1F5', [2.4, FLOOR + 0.015, 3.0], { cast: false, map: K.tex.rug });
    // chair, pulled out
    const ch = k.grp([2.4, FLOOR, 3.1], [0, -0.45, 0]);
    box(1.6, 0.14, 1.5, PASTEL[0], [0, 2.1, 0], { parent: ch });
    [[-0.65, -0.6], [0.65, -0.6], [-0.65, 0.6], [0.65, 0.6]].forEach(([x, z]) => box(0.12, 2.05, 0.12, '#B98F63', [x, 1.03, z], { parent: ch }));
    box(1.6, 1.3, 0.12, PASTEL[0], [0, 3.0, 0.7], { parent: ch });
    // dust in the window light
    const dust = K.dust(k, [LEFT + 0.5, 0, 1.0], [3.5, 3.0, 2.6], 70, '#FFF6DA');
    idle.push((t, R) => dust(t, R));
    return { k, U, idle, name: { en: 'Study corner, afternoon', tr: 'Çalışma köşesi, öğleden sonra' },
      light: { sky: '#ffffff', ground: '#d8d2c2', hemi: 0.62, sun: '#fff1dc', sunI: 0.75, sunPos: [-7, 6, 3.2], lamp: '#FFE2A6', lampI: 0.35 },
      lampPos: V(-1.75, 1.85, -1.1) };
  }

  // ---------- 2 · kitchen table, morning ----------
  function kitchen() {
    const U = K.uniforms(), k = kit(U), idle = [];
    const c = { desk: '#EAD7B7', deskMap: K.tex.wood, legs: '#C9A77E', floor: '#EFE6D6', floorMap: K.tex.checker, wall: '#E3EDE8', wallMap: K.tex.grain, trim: '#FBFAF6', sky: K.tex.skyMorning };
    shell(k, c);
    const { box, cyl, sph } = k;
    box(7.3, 1.8, 0.04, '#FBFAF6', [-0.3, 0.9, BACK + 0.03], { map: K.tex.tiles, cast: false });
    // upper cabinets
    [[-2.6, 0], [-0.9, 1]].forEach(([x, i]) => { box(1.6, 1.3, 0.8, '#C6E8D8', [x, 3.55, BACK + 0.42]); box(0.06, 0.35, 0.05, INK, [x + (i ? -0.6 : 0.6), 3.2, BACK + 0.84]); });
    box(2.3, 0.08, 0.5, '#C9A77E', [1.9, 2.5, BACK + 0.26]);
    [[1.0, '#F7E2A0', 0.5], [1.5, '#F6CFD9', 0.38], [2.0, '#C9E1F5', 0.55], [2.55, '#F8CDA8', 0.42]].forEach(([x, col, h]) => {
      cyl(0.18, 0.18, h, '#ffffff', [x, 2.54 + h / 2, BACK + 0.28], { t: true, o: 0.55 });
      cyl(0.16, 0.16, h * 0.7, col, [x, 2.54 + h * 0.35, BACK + 0.28]);
      cyl(0.2, 0.2, 0.06, INK, [x, 2.57 + h, BACK + 0.28]);
    });
    // fridge
    box(2.0, 6.2, 1.8, '#FBFAF6', [4.65, FLOOR + 3.1, -1.6], { map: K.tex.grain });
    box(2.02, 0.04, 1.82, '#D9D4C6', [4.65, FLOOR + 4.2, -1.6], { cast: false });
    box(0.08, 1.0, 0.1, INK, [3.75, FLOOR + 5.0, -0.65]); box(0.08, 1.6, 0.1, INK, [3.75, FLOOR + 3.3, -0.65]);
    [[4.2, 1.2, 0], [4.9, 0.8, 1], [4.5, 0.2, 3]].forEach(([x, y, i]) => box(0.42, 0.5, 0.03, PASTEL[i], [x, y, -0.68], { r: [0, 0, (i - 1) * 0.1], map: K.tex.scribble }));
    // fruit bowl
    k.add(new THREE.SphereGeometry(0.75, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#FBFAF6', { p: [-2.0, 0.62, -1.1], side: THREE.DoubleSide });
    [[-2.2, 0.6, -1.2, '#F2A35E'], [-1.75, 0.62, -1.0, '#F2A35E'], [-2.0, 0.66, -1.45, '#E57373'], [-1.95, 0.86, -1.05, '#F2A35E']].forEach(([x, y, z, col]) => sph(0.26, col, [x, y, z]));
    // cup on a saucer, steaming
    cyl(0.36, 0.3, 0.05, '#FBFAF6', [1.6, 0.025, 0.7]);
    cyl(0.22, 0.17, 0.3, '#FBFAF6', [1.6, 0.2, 0.7]);
    k.add(new THREE.TorusGeometry(0.1, 0.03, 10, 24), '#FBFAF6', { p: [1.83, 0.22, 0.7] });
    cyl(0.2, 0.2, 0.02, '#8A5A3C', [1.6, 0.34, 0.7], { cast: false });
    steam(k, [1.6, 0.45, 0.7], idle);
    // bread on a board, a shopping list
    box(1.5, 0.08, 0.8, '#D9B68C', [2.0, 0.04, -1.3], { map: K.tex.wood });
    sph(0.5, '#D9A066', [2.0, 0.28, -1.3], { s: [1.3, 0.55, 0.6] });
    box(0.7, 0.01, 1.0, '#FFFFFF', [-1.75, 0.005, 1.05], { r: [0, 0.3, 0], map: K.tex.list, cast: false });
    // pendant lamp, swinging a little
    const pend = k.grp([-0.4, CEIL, -0.7]);
    k.rod([0, 0, 0], [0, -1.6, 0], 0.02, INK, { parent: pend });
    k.add(new THREE.SphereGeometry(0.55, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), '#F8CDA8', { parent: pend, p: [0, -1.65, 0], side: THREE.DoubleSide });
    sph(0.14, '#FFF4D6', [0, -1.72, 0], { parent: pend, e: '#FFE7A8', ei: 1.4 });
    idle.push((t) => { pend.rotation.z = Math.sin(t * 0.8) * 0.025; pend.rotation.x = Math.sin(t * 0.6) * 0.015; });
    // herbs on the sill, a curtain that moves
    [0.9, 1.6, 2.3].forEach((z, i) => plant(k, [LEFT + 0.3, WIN.y0, z], '#7FB59A', PASTEL[i + 1], 5, idle));
    const cur = K.curtain(k, [LEFT + 0.25, (WIN.y0 + WIN.y1) / 2 + 0.25, WIN.z1 + 0.15], 0.9, WIN.y1 - WIN.y0 + 0.9, PASTEL[1]);
    idle.push((t) => cur(t));
    return { k, U, idle, name: { en: 'Kitchen table, morning', tr: 'Mutfak masası, sabah' },
      light: { sky: '#ffffff', ground: '#e2dccb', hemi: 0.72, sun: '#ffe9c8', sunI: 0.85, sunPos: [-7, 5, 2.5], lamp: '#FFE2A6', lampI: 0.25 },
      lampPos: V(-0.4, 2.8, -0.7) };
  }

  // ---------- 3 · bedside, late at night ----------
  function night() {
    const U = K.uniforms(), k = kit(U), idle = [];
    const c = { desk: '#7A5C4A', deskMap: K.tex.wood, legs: '#5E463A', floor: '#4A4060', floorMap: K.tex.planks, wall: '#2E3A6E', wallMap: K.tex.grain, trim: '#3B4A86', sky: K.tex.skyNight };
    shell(k, c);
    const { box, cyl, sph } = k;
    lamp(k, [-2.9, 0, -1.8], [-1.75, 2.15, -1.25], '#F7E2A0', '#F7E2A0');
    // bed along the right
    box(2.5, 0.9, 5.2, '#C9E1F5', [4.85, FLOOR + 0.45, 1.0]);
    box(2.5, 0.35, 5.2, '#FBFAF6', [4.85, FLOOR + 1.07, 1.0]);
    box(2.6, 0.18, 3.6, '#F6CFD9', [4.8, FLOOR + 1.3, 1.9], { map: K.tex.quilt });
    box(1.6, 0.35, 0.9, '#FBFAF6', [4.85, FLOOR + 1.45, -1.0], { r: [0.15, 0, 0] });
    box(2.6, 2.2, 0.2, '#C9E1F5', [4.85, FLOOR + 1.1, -1.65]);
    // clock, water, phone that lights up
    box(0.7, 0.42, 0.3, '#2A2A40', [2.1, 0.21, -1.6]);
    k.plane(0.6, 0.3, '#ffffff', [2.1, 0.22, -1.44], { map: K.tex.clockFace, e: '#ffffff', ei: 1, emap: K.tex.clockFace });
    cyl(0.17, 0.15, 0.5, '#E8F1FA', [1.7, 0.25, 0.5], { t: true, o: 0.5 });
    cyl(0.15, 0.14, 0.3, '#C9E1F5', [1.7, 0.16, 0.5], { t: true, o: 0.6 });
    const phone = box(0.4, 0.04, 0.8, '#1E1E2A', [-1.9, 0.02, 0.6], { r: [0, 0.35, 0] });
    const screen = k.plane(0.34, 0.7, '#ffffff', [-1.9, 0.045, 0.6], { r: [-Math.PI / 2, 0, 0.35], map: K.tex.lock, e: '#ffffff', ei: 0.2, emap: K.tex.lock });
    idle.push((t) => { const p = (t % 9) < 2.2 ? 1 : 0.15; screen.material.emissiveIntensity += (p - screen.material.emissiveIntensity) * 0.08; });
    books(k, [2.45, 0, 0.45], [[0.16, 1.0, '#F8CDA8'], [0.14, 1.05, '#C6E8D8']], false);
    // string lights across the back wall
    const bulbs = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16, x = -4.5 + u * 8.0, y = 3.95 - Math.sin(Math.PI * u) * 0.55;
      bulbs.push(sph(0.07, '#FFE7A8', [x, y, BACK + 0.12], { e: '#FFD98A', ei: 1.2, cast: false }));
      if (i) k.rod([x - 0.5, 3.95 - Math.sin(Math.PI * (i - 1) / 16) * 0.55 + 0.05, BACK + 0.12], [x, y + 0.05, BACK + 0.12], 0.008, '#20264A', { cast: false });
    }
    idle.push((t) => bulbs.forEach((b, i) => { b.material.emissiveIntensity = 0.9 + 0.5 * Math.sin(t * 1.7 + i * 1.9) * Math.sin(t * 0.7 + i); }));
    frame(k, [-1.0, 2.2, BACK + 0.05], 1.3, 1.6, '#F7E2A0', K.tex.photo);
    plant(k, [3.2, FLOOR, -2.2], '#5E9C7E', '#F8CDA8', 7, idle, true);
    box(0.55, 0.12, 0.9, '#F6CFD9', [2.9, FLOOR + 0.06, 3.2], { r: [0, 0.3, 0] });
    box(0.55, 0.12, 0.9, '#F6CFD9', [3.6, FLOOR + 0.06, 3.0], { r: [0, -0.1, 0] });
    const cur = K.curtain(k, [LEFT + 0.25, (WIN.y0 + WIN.y1) / 2 + 0.25, WIN.z0 - 0.15], 0.9, WIN.y1 - WIN.y0 + 0.9, '#3B4A86');
    idle.push((t) => cur(t));
    return { k, U, idle, name: { en: 'Bedside, late at night', tr: 'Yatak başı, gece yarısı' },
      light: { sky: '#7f8cc4', ground: '#2a2440', hemi: 0.3, sun: '#b8c6ff', sunI: 0.22, sunPos: [-7, 6, 2.5], lamp: '#FFD08A', lampI: 1.9 },
      lampPos: V(-1.6, 1.8, -1.0) };
  }

  return { make: [study, kitchen, night], bounds: { LEFT, RIGHT, BACK, FRONT, FLOOR, CEIL } };
};
