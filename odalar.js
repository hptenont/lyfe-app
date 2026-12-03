// lyfenotebook.com · the rooms the notebook lands in.
// Each room is a real corner: a desk whose top is y = 0 (the notebook sits on it at the origin),
// a floor, a back wall and a left wall with a window. The walls are solid, so the sun only comes
// in through the window, as a warm patch on the desk with a soft beam and dust in the air.
// Every material comes from K.wave(U): it only shows inside the wave's radius, so a room appears
// as a ripple spreading from the notebook and leaves the same way.
// Models are made of rounded boxes and turned (lathe) profiles; textures come from dokular.js.
export function buildRooms(K) {
  const { THREE, X, RoundedBoxGeometry: RB } = K;
  const INK = '#1F3398', PASTEL = ['#F7E2A0', '#F6CFD9', '#C6E8D8', '#C9E1F5', '#F8CDA8'];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const clamp = (x) => Math.max(0, Math.min(1, x));
  let S = 977; const rnd = () => (S = (S * 16807) % 2147483647) / 2147483647;

  const DESK = { x0: -3.8, x1: 3.2, z0: -2.55, z1: 1.65, t: 0.24 };
  const FLOOR = -3.6, CEIL = 9, BACK = -2.75, LEFT = -4.8, RIGHT = 12, FRONT = 14, WT = 0.3;
  const WIN = { z0: 0.4, z1: 3.4, y0: 0.5, y1: 3.3 };
  const rep = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
  const wood = (w, rx = 1, ry = 1) => ({ map: rx === 1 && ry === 1 ? w.map : rep(w.map, rx, ry), bump: rx === 1 && ry === 1 ? w.bump : rep(w.bump, rx, ry), bs: 0.7, rough: 0.55 });

  function kit(U, env) {
    const g = new THREE.Group(), fx = [];
    const { mat, depth, dist } = K.wave(U, env);
    const sg = (v) => Math.max(1, Math.min(40, Math.ceil(v / 0.35)));
    const add = (geo, color, o = {}) => {
      const m = new THREE.Mesh(geo, o.material || mat(color, o));
      m.castShadow = o.cast !== false; m.receiveShadow = o.receive !== false;
      m.customDepthMaterial = depth; m.customDistanceMaterial = dist;
      if (o.p) m.position.set(...o.p);
      if (o.r) m.rotation.set(...o.r);
      if (o.s != null) { if (Array.isArray(o.s)) m.scale.set(...o.s); else m.scale.setScalar(o.s); }
      if (o.t) fx.push(m); // glass stays out of the depth-based effects
      (o.parent || g).add(m); return m;
    };
    const grp = (p, r, parent) => { const q = new THREE.Group(); if (p) q.position.set(...p); if (r) q.rotation.set(...r); (parent || g).add(q); return q; };
    return {
      g, U, fx, mat, add, grp,
      box: (w, h, d, c, p, o = {}) => add(new THREE.BoxGeometry(w, h, d, sg(w), sg(h), sg(d)), c, { ...o, p }),
      rbox: (w, h, d, r, c, p, o = {}) => add(new RB(w, h, d, 3, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)), c, { ...o, p }),
      cyl: (rt, rb, h, c, p, o = {}) => add(new THREE.CylinderGeometry(rt, rb, h, o.seg || 32, 1, !!o.open), c, { ...o, p }),
      sph: (r, c, p, o = {}) => add(new THREE.SphereGeometry(r, o.seg || 32, o.seg ? o.seg / 2 : 16), c, { ...o, p }),
      lathe: (pts, c, p, o = {}) => add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), o.seg || 48), c, { side: THREE.DoubleSide, ...o, p }),
      tube: (pts, r, c, o = {}) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((a) => V(...a))), o.n || 40, r, o.rs || 10, false), c, o),
      plane: (w, h, c, p, o = {}) => add(new THREE.PlaneGeometry(w, h, sg(w), sg(h)), c, { cast: false, ...o, p }),
      circle: (r, c, p, o = {}) => add(new THREE.CircleGeometry(r, 48), c, { cast: false, ...o, p }),
    };
  }

  // a leaf: pointed at both ends, drooping along its length, a little cupped
  function leafGeo(L, W, bend, cup, round = 0.75) {
    const g = new THREE.PlaneGeometry(1, 1, 6, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = p.getY(i) + 0.5, t = p.getX(i) * 2, w = W * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.04)), round);
      p.setXYZ(i, t * w / 2, s * L, bend * s * s * L + cup * t * t * w);
    }
    g.computeVertexNormals(); return g;
  }

  // ---------- the shell: desk, floor, walls, window ----------
  function shell(k, c) {
    const { box, rbox, plane, sph } = k;
    const dw = DESK.x1 - DESK.x0, dd = DESK.z1 - DESK.z0, dcx = (DESK.x0 + DESK.x1) / 2, dcz = (DESK.z0 + DESK.z1) / 2;
    box(dw, DESK.t, dd, '#ffffff', [dcx, -DESK.t / 2, dcz], { ...wood(c.wood), phys: true, cc: 0.3, ccr: 0.35, rough: 0.5 });
    const legH = -DESK.t - FLOOR, lw = wood(c.wood, 0.25, 1);
    [[DESK.x0 + 0.3, DESK.z0 + 0.3], [DESK.x1 - 0.3, DESK.z0 + 0.3], [DESK.x0 + 0.3, DESK.z1 - 0.3], [DESK.x1 - 0.3, DESK.z1 - 0.3]]
      .forEach(([x, z]) => rbox(0.24, legH, 0.24, 0.04, '#ffffff', [x, -DESK.t - legH / 2, z], lw));
    const aw = wood(c.wood, 1, 0.2);
    rbox(dw - 0.6, 0.5, 0.08, 0.02, '#ffffff', [dcx, -DESK.t - 0.25, DESK.z1 - 0.3], aw);
    rbox(dw - 0.6, 0.5, 0.08, 0.02, '#ffffff', [dcx, -DESK.t - 0.25, DESK.z0 + 0.3], aw);
    rbox(0.08, 0.5, dd - 0.6, 0.02, '#ffffff', [DESK.x0 + 0.3, -DESK.t - 0.25, dcz], aw);
    rbox(0.08, 0.5, dd - 0.6, 0.02, '#ffffff', [DESK.x1 - 0.3, -DESK.t - 0.25, dcz], aw);
    rbox(1.9, 0.38, 0.05, 0.015, '#ffffff', [dcx + 0.9, -DESK.t - 0.25, DESK.z1 - 0.25], aw); // drawer front
    sph(0.05, '#C9A86A', [dcx + 0.9, -DESK.t - 0.25, DESK.z1 - 0.2], { metal: 0.9, rough: 0.3 });

    box(RIGHT - LEFT, 0.3, FRONT - BACK, '#ffffff', [(LEFT + RIGHT) / 2, FLOOR - 0.15, (BACK + FRONT) / 2], { map: c.floor.map, bump: c.floor.bump, bs: 1, rough: c.floorRough || 0.6, phys: true, cc: c.floorCC || 0.15, ccr: 0.3 });
    const wh = CEIL - FLOOR, mid = (FLOOR + CEIL) / 2, wo = { map: X.plaster.map, bump: X.plaster.bump, bs: 1.4, rough: 0.95 };
    box(RIGHT - LEFT + WT, wh, WT, c.wall, [(LEFT + RIGHT) / 2 - WT / 2, mid, BACK - WT / 2], wo);
    const lx = LEFT - WT / 2, wcz = (WIN.z0 + WIN.z1) / 2, wcy = (WIN.y0 + WIN.y1) / 2, ww = WIN.z1 - WIN.z0, wwh = WIN.y1 - WIN.y0;
    box(WT, wh, WIN.z0 - BACK, c.wall, [lx, mid, (BACK + WIN.z0) / 2], wo);
    box(WT, wh, FRONT - WIN.z1, c.wall, [lx, mid, (WIN.z1 + FRONT) / 2], wo);
    box(WT, WIN.y0 - FLOOR, ww, c.wall, [lx, (FLOOR + WIN.y0) / 2, wcz], wo);
    box(WT, CEIL - WIN.y1, ww, c.wall, [lx, (WIN.y1 + CEIL) / 2, wcz], wo);
    rbox(RIGHT - LEFT, 0.34, 0.07, 0.02, c.trim, [(LEFT + RIGHT) / 2, FLOOR + 0.17, BACK + 0.035], { rough: 0.45 });
    rbox(0.07, 0.34, FRONT - BACK, 0.02, c.trim, [LEFT + 0.035, FLOOR + 0.17, (BACK + FRONT) / 2], { rough: 0.45 });
    // window: lining, cross bars, glass, a deep sill, and the sky far outside
    const tr = { rough: 0.4, phys: true, cc: 0.4 };
    rbox(WT + 0.02, 0.08, ww, 0.015, c.trim, [lx, WIN.y1 - 0.04, wcz], tr);
    rbox(WT + 0.02, wwh, 0.08, 0.015, c.trim, [lx, wcy, WIN.z0 + 0.04], tr);
    rbox(WT + 0.02, wwh, 0.08, 0.015, c.trim, [lx, wcy, WIN.z1 - 0.04], tr);
    rbox(0.55, 0.09, ww + 0.36, 0.025, c.trim, [LEFT + 0.12, WIN.y0 - 0.045, wcz], tr);
    rbox(0.07, wwh - 0.1, 0.07, 0.01, c.trim, [lx, wcy, wcz], tr);
    rbox(0.07, 0.07, ww - 0.1, 0.01, c.trim, [lx, wcy + 0.25, wcz], tr);
    plane(ww, wwh, '#dfe9f2', [lx - 0.02, wcy, wcz], { r: [0, Math.PI / 2, 0], t: true, o: 0.12, rough: 0.05, env: 1.5, phys: true, receive: false });
    plane(26, 14, '#000000', [LEFT - 9, wcy + 1.5, wcz], { r: [0, Math.PI / 2, 0], e: '#ffffff', ei: c.skyI || 1, emap: c.sky, receive: false });
  }

  // a beam of light from the window along the sun, soft at its edges, fading as it goes
  function beam(k, sunPos, color, strength) {
    const dir = V(0, 0, 0).sub(V(...sunPos)).normalize(), x = LEFT - 0.05;
    const c0 = [[x, WIN.y0, WIN.z0], [x, WIN.y0, WIN.z1], [x, WIN.y1, WIN.z1], [x, WIN.y1, WIN.z0]].map((a) => V(...a));
    const c1 = c0.map((v) => v.clone().addScaledVector(dir, 9.5));
    const pos = [], al = [];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, q = [c0[i], c0[j], c1[j], c0[i], c1[j], c1[i]], a = [0, 0, 1, 0, 1, 1];
      q.forEach((v, n) => { pos.push(v.x, v.y, v.z); al.push(a[n]); });
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aA', new THREE.Float32BufferAttribute(al, 1)); geo.computeVertexNormals();
    const m = new THREE.ShaderMaterial({
      uniforms: { uO: { value: 0 }, uC: { value: new THREE.Color(color) } },
      vertexShader: 'attribute float aA; varying float vA; varying vec3 vN; varying vec3 vV; void main(){ vA = aA; vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }',
      fragmentShader: 'uniform float uO; uniform vec3 uC; varying float vA; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float a = uO * pow(1.0 - vA, 1.4) * smoothstep(0.0, 0.1, vA) * f; gl_FragColor = vec4(uC * a, 1.0); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, m); k.g.add(mesh); k.fx.push(mesh);
    return (t, R) => { m.uniforms.uO.value = strength * clamp((R - 6) / 5) * (0.9 + 0.1 * Math.sin(t * 0.6)); };
  }
  // specks drifting in the beam
  function dust(k, sunPos, n, color) {
    const dir = V(0, 0, 0).sub(V(...sunPos)).normalize(), geo = new THREE.BufferGeometry(), A = new Float32Array(n * 3), seed = [];
    for (let i = 0; i < n; i++) seed.push([rnd(), rnd(), rnd(), rnd()]);
    geo.setAttribute('position', new THREE.BufferAttribute(A, 3));
    const m = new THREE.PointsMaterial({ color, size: 0.05, map: K.puff, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(geo, m); k.g.add(pts); k.fx.push(pts);
    return (t, R) => {
      seed.forEach(([a, b, c, e], i) => {
        const along = ((a + t * 0.006 * (0.5 + e)) % 1) * 8.5;
        const y = WIN.y0 + b * (WIN.y1 - WIN.y0), z = WIN.z0 + c * (WIN.z1 - WIN.z0);
        A[i * 3] = LEFT + dir.x * along + Math.sin(t * 0.3 + e * 9) * 0.08;
        A[i * 3 + 1] = y + dir.y * along + Math.sin(t * 0.21 + b * 7) * 0.12;
        A[i * 3 + 2] = z + dir.z * along + Math.cos(t * 0.25 + a * 9) * 0.08;
      });
      geo.attributes.position.needsUpdate = true;
      m.opacity = clamp((R - 7) / 4) * 0.9;
    };
  }
  function steam(k, at) {
    const s = [];
    for (let i = 0; i < 5; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.puff, transparent: true, opacity: 0, depthWrite: false })); m.scale.setScalar(0.3); k.g.add(m); k.fx.push(m); s.push(m); }
    const d = Math.hypot(...at);
    return (t, R) => s.forEach((m, i) => {
      const f = (t * 0.28 + i / s.length) % 1;
      m.position.set(at[0] + Math.sin(t * 1.1 + i * 2) * 0.07 * f, at[1] + f * 1.2, at[2] + Math.cos(t * 0.9 + i) * 0.05 * f);
      m.material.opacity = (R > d + 0.3 ? 1 : 0) * Math.sin(Math.PI * f) * 0.32; m.scale.setScalar(0.2 + f * 0.55);
    });
  }
  function curtain(k, at, w, h, color) {
    const geo = new THREE.PlaneGeometry(w, h, 12, 18), A = geo.attributes.position.array, B = A.slice();
    k.add(geo, color, { p: at, r: [0, Math.PI / 2, 0], side: THREE.DoubleSide, map: X.linen.map, bump: X.linen.bump, bs: 0.6, rough: 0.9, phys: true, sheen: 0.6, sheenColor: '#ffffff' });
    return (t) => {
      for (let i = 0; i < A.length; i += 3) { const x = B[i], y = B[i + 1], down = Math.pow((h / 2 - y) / h, 2); A[i + 2] = 0.06 * Math.sin(x * 13) + 0.08 * down * Math.sin(t * 0.8 + x * 3 + y * 0.6); }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    };
  }

  // ---------- things ----------
  const enamel = (o = {}) => ({ rough: 0.32, metal: 0.05, phys: true, cc: 0.7, ccr: 0.18, ...o });
  const ceramic = (o = {}) => ({ rough: 0.25, phys: true, cc: 0.9, ccr: 0.08, ...o });
  const metal = (o = {}) => ({ rough: 0.28, metal: 0.95, ...o });

  function deskLamp(k, [bx, bz], c, glow, head) {
    k.lathe([[0, 0], [0.4, 0], [0.42, 0.02], [0.41, 0.06], [0.36, 0.09], [0.1, 0.11], [0, 0.11]], c, [bx, 0, bz], enamel());
    const knee = [bx + 0.35, 1.5, bz + 0.12];
    k.tube([[bx, 0.1, bz], [bx + 0.12, 0.8, bz + 0.05], knee], 0.035, c, enamel());
    k.sph(0.065, '#C9C4B8', knee, metal());
    k.tube([knee, [(knee[0] + head[0]) / 2 + 0.1, head[1] + 0.12, (knee[2] + head[2]) / 2], head], 0.03, c, enamel());
    k.sph(0.05, '#C9C4B8', head, metal());
    const sh = k.grp(head, [-0.3, 0, 0.7]);
    k.lathe([[0.05, 0.05], [0.08, 0], [0.13, -0.07], [0.3, -0.34], [0.4, -0.52], [0.415, -0.56], [0.39, -0.56], [0.375, -0.52], [0.28, -0.36], [0.11, -0.09], [0, -0.07]], c, [0, 0, 0], enamel({ parent: sh }));
    k.sph(0.1, '#fff6dc', [0, -0.3, 0], { parent: sh, e: '#ffe3a8', ei: glow, cast: false });
    sh.updateMatrixWorld(true); return sh.localToWorld(V(0, -0.45, 0));
  }
  function pot(k, [x, y, z], r, h, o = {}) {
    k.lathe([[0, 0], [r * 0.78, 0], [r * 0.8, 0.02], [r, h * 0.86], [r * 1.1, h * 0.88], [r * 1.1, h], [r * 0.94, h], [r * 0.92, h * 0.93], [0, h * 0.93]], o.color || '#ffffff',
      [x, y, z], o.glaze ? ceramic() : { map: X.terracotta.map, bump: X.terracotta.bump, bs: 1, rough: 0.85 });
    k.cyl(r * 0.9, r * 0.9, 0.02, '#3A2A20', [x, y + h * 0.91, z], { rough: 1 });
    return y + h * 0.92;
  }
  // a leafy plant: stems from the soil arc out above the rim, a leaf on each
  function plant(k, at, o = {}) {
    const r = o.r || 0.33, h = o.h || 0.6, soil = pot(k, at, r, h, o), [x, , z] = at, n = o.n || 9;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + rnd() * 0.4, d = (o.spread || 0.5) * (0.5 + rnd() * 0.6), lh = (o.lh || 0.55) * (0.7 + rnd() * 0.6);
      const tip = [x + Math.cos(a) * d, soil + lh, z + Math.sin(a) * d];
      k.tube([[x + Math.cos(a) * 0.04, soil, z + Math.sin(a) * 0.04], [x + Math.cos(a) * d * 0.2, soil + lh * 0.75, z + Math.sin(a) * d * 0.2], tip], 0.012, '#5E8F55', { rough: 0.7, n: 16, rs: 6 });
      const lg = k.grp(tip); lg.rotation.order = 'YXZ'; lg.rotation.set(0.9 + rnd() * 0.5, Math.PI / 2 - a, (rnd() - 0.5) * 0.4);
      k.add(leafGeo((o.leaf || 0.42) * (0.8 + rnd() * 0.4), (o.leaf || 0.42) * 0.62, 0.35, 0.18), '#ffffff', { parent: lg, map: X.leaf, rough: 0.45, phys: true, cc: 0.4, side: THREE.DoubleSide });
    }
  }
  function snakePlant(k, at, n) {
    const soil = pot(k, at, 0.42, 0.9, { color: '#E9E4DA', glaze: true }), [x, , z] = at;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, lg = k.grp([x + Math.cos(a) * 0.12, soil - 0.02, z + Math.sin(a) * 0.12]);
      lg.rotation.order = 'YXZ'; lg.rotation.set(0.06 + rnd() * 0.16, Math.PI / 2 - a, (rnd() - 0.5) * 0.2);
      k.add(leafGeo(1.6 + rnd() * 1.1, 0.2 + rnd() * 0.06, 0.04, 0.12, 0.35), '#ffffff', { parent: lg, map: X.snake, rough: 0.5, phys: true, cc: 0.3, side: THREE.DoubleSide });
    }
  }
  function mug(k, [x, z], c, o = {}) {
    const h = o.h || 0.42;
    k.lathe([[0, 0], [0.19, 0], [0.215, 0.012], [0.225, h * 0.95], [0.222, h], [0.2, h], [0.198, h * 0.95], [0.19, 0.05], [0, 0.05]], c, [x, 0, z], ceramic());
    k.cyl(0.196, 0.196, 0.01, '#3B2216', [x, h * 0.8, z], { rough: 0.15, phys: true, cc: 1, cast: false });
    k.add(new THREE.TorusGeometry(0.1, 0.03, 12, 24, Math.PI * 1.15), c, { p: [x + 0.21, h * 0.5, z], r: [0, 0, -Math.PI * 0.575], ...ceramic() });
    return [x, h * 0.85, z];
  }
  // a hardback: two boards and a spine around a block of pages (spine on −x, lying flat)
  const STAND = new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0));
  function book(k, p, [w, h, d], c, o = {}) {
    const g = k.grp(p, o.r, o.parent), ct = 0.022;
    if (o.stand) { g.quaternion.setFromRotationMatrix(STAND); if (o.lean) g.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), o.lean)); }
    const bo = { parent: g, rough: 0.7, phys: true, sheen: 0.3, sheenColor: '#ffffff' };
    k.rbox(w, ct, d, 0.008, c, [0, h / 2 - ct / 2, 0], bo);
    k.rbox(w, ct, d, 0.008, c, [0, -h / 2 + ct / 2, 0], bo);
    k.rbox(ct * 1.6, h, d, 0.012, c, [-w / 2 + ct * 0.8, 0, 0], bo);
    k.box(w - 0.04, h - ct * 2, d - 0.045, '#EEE5CF', [0.005, 0, 0], { parent: g, rough: 1, bump: X.linen.bump, bs: 0.3 });
    return g;
  }
  function pen(k, p, ry) {
    const g = k.grp(p, [0, ry, Math.PI / 2]);
    k.cyl(0.034, 0.034, 0.78, INK, [0, 0, 0], { parent: g, ...enamel() });
    k.cyl(0.034, 0.012, 0.14, '#C9C4B8', [0, -0.46, 0], { parent: g, ...metal() });
    k.cyl(0.036, 0.036, 0.04, '#C9C4B8', [0, 0.4, 0], { parent: g, ...metal() });
    k.rbox(0.02, 0.32, 0.02, 0.008, '#C9C4B8', [0.04, 0.24, 0], { parent: g, ...metal() });
  }
  function pencils(k, [x, z]) {
    k.lathe([[0, 0], [0.17, 0], [0.18, 0.02], [0.18, 0.5], [0.165, 0.5], [0.165, 0.03], [0, 0.03]], '#EDE7DA', [x, 0, z], ceramic());
    [[INK, 0.05, -0.03, 0.12], [PASTEL[0], -0.05, 0.04, -0.14], ['#AE3A2C', 0.0, 0.06, 0.05]].forEach(([c, dx, dz, lean]) => {
      const g = k.grp([x + dx, 0.06, z + dz], [lean, 0, -lean * 0.8]);
      k.add(new THREE.CylinderGeometry(0.024, 0.024, 0.85, 6), c, { parent: g, p: [0, 0.42, 0], rough: 0.5 });
      k.add(new THREE.ConeGeometry(0.024, 0.09, 6), '#E8C9A0', { parent: g, p: [0, 0.89, 0], rough: 0.8 });
    });
  }
  function clock(k, p, idle) {
    const g = k.grp(p);
    k.add(new THREE.TorusGeometry(0.42, 0.05, 16, 64), INK, { parent: g, ...enamel() });
    k.circle(0.42, '#ffffff', [0, 0, -0.01], { parent: g, map: X.clockFace, rough: 0.6 });
    const hr = k.grp([0, 0, 0.02], [0, 0, -0.75], g), mn = k.grp([0, 0, 0.03], [0, 0, -2.6], g), sc = k.grp([0, 0, 0.04], null, g);
    k.rbox(0.035, 0.22, 0.012, 0.008, INK, [0, 0.09, 0], { parent: hr, rough: 0.4 });
    k.rbox(0.025, 0.32, 0.012, 0.006, INK, [0, 0.14, 0], { parent: mn, rough: 0.4 });
    k.rbox(0.012, 0.36, 0.008, 0.004, '#AE3A2C', [0, 0.13, 0], { parent: sc, rough: 0.4 });
    k.circle(0.42, '#ffffff', [0, 0, 0.06], { parent: g, t: true, o: 0.08, rough: 0.05, env: 1.6, phys: true });
    idle.push((t) => { sc.rotation.z = -Math.floor(t) * Math.PI / 30; });
  }

  // ---------- 1 · study corner, afternoon ----------
  function study() {
    const U = K.uniforms(), light = {
      hemi: ['#e6ecff', '#cdbfa8', 0.5], sun: ['#ffdcb0', 4.4, [-14, 6.4, 7]], lamp: ['#ffd9a0', 0, [0, 0, 0], false], env: 0.32, beam: ['#ffe2b8', 0.24],
    };
    const k = kit(U, light.env), idle = [];
    shell(k, { wood: X.oak, floor: X.planks, wall: '#EFE4D0', trim: '#FBF8F0', sky: X.skyDay, skyI: 1.15 });
    const { rbox, box, cyl, sph, plane } = k;
    light.lamp[2] = deskLamp(k, [-2.9, -1.8], INK, 0.4, [-1.75, 2.1, -1.25]).toArray();
    plant(k, [2.55, 0, -1.8], { n: 10, spread: 0.55, lh: 0.55 });
    idle.push(steam(k, mug(k, [1.75, 0.8], '#F2C6D2')));
    pencils(k, [-1.95, -0.4]);
    pen(k, [1.3, 0.036, 0.0], 0.28);
    book(k, [2.4, 0.08, 0.3], [1.15, 0.16, 0.82], '#C9E1F5', { r: [0, 0.12, 0] });
    book(k, [2.42, 0.25, 0.32], [1.02, 0.18, 0.74], '#F7E2A0', { r: [0, -0.05, 0] });
    book(k, [2.38, 0.42, 0.3], [0.96, 0.14, 0.7], INK, { r: [0, 0.2, 0] });
    // cork board with notes
    const cb = k.grp([-1.0, 2.7, BACK + 0.06]), ow = wood(X.oak, 0.4, 0.1);
    rbox(2.8, 0.1, 0.09, 0.02, '#fff', [0, 0.9, 0], { parent: cb, ...ow }); rbox(2.8, 0.1, 0.09, 0.02, '#fff', [0, -0.9, 0], { parent: cb, ...ow });
    rbox(0.1, 1.9, 0.09, 0.02, '#fff', [-1.35, 0, 0], { parent: cb, ...ow }); rbox(0.1, 1.9, 0.09, 0.02, '#fff', [1.35, 0, 0], { parent: cb, ...ow });
    box(2.6, 1.7, 0.05, '#ffffff', [0, 0, -0.015], { parent: cb, map: X.cork.map, bump: X.cork.bump, bs: 2.5, rough: 1 });
    [[-0.8, 0.38, 0], [0.0, -0.05, 1], [0.75, 0.35, 2], [-0.5, -0.45, 3], [0.6, -0.45, 4]].forEach(([x, y, i]) => {
      plane(0.46, 0.46, PASTEL[i], [x, y, 0.025], { parent: cb, map: X.note, r: [0.03, 0, (i - 2) * 0.08], rough: 0.85, side: THREE.DoubleSide, cast: true });
      sph(0.035, i % 2 ? INK : '#AE3A2C', [x, y + 0.17, 0.05], { parent: cb, ...ceramic() });
    });
    // shelf with books and a vase
    rbox(2.5, 0.08, 0.55, 0.02, '#fff', [1.9, 2.1, BACK + 0.28], { ...wood(X.oak, 0.4, 0.1) });
    [1.0, 2.8].forEach((x) => rbox(0.05, 0.4, 0.4, 0.01, '#2A2A30', [x, 1.86, BACK + 0.22], metal({ rough: 0.5, metal: 0.6 })));
    [[0.95, 0.15, 0.75, INK, 0], [1.12, 0.13, 0.82, '#F6CFD9', 0], [1.28, 0.17, 0.7, '#C6E8D8', 0], [1.45, 0.14, 0.78, '#F7E2A0', 0], [1.66, 0.13, 0.72, '#C9E1F5', -0.28]]
      .forEach(([x, th, ht, c, lean]) => book(k, [x, 2.14 + ht / 2, BACK + 0.32], [0.55, th, ht], c, { stand: true, lean }));
    k.lathe([[0, 0], [0.12, 0], [0.16, 0.12], [0.15, 0.3], [0.07, 0.42], [0.075, 0.48], [0.06, 0.48], [0, 0.46]], '#F4F0E6', [2.65, 2.14, BACK + 0.3], ceramic());
    [[0.05, 0.2], [-0.07, -0.15], [0.02, 0.05]].forEach(([dx, a]) => k.tube([[2.65, 2.5, BACK + 0.3], [2.65 + dx, 2.9, BACK + 0.3 + a * 0.3], [2.65 + dx * 3, 3.25, BACK + 0.3 + a]], 0.008, '#A68A64', { rough: 0.8, n: 12, rs: 5 }));
    clock(k, [2.3, 3.75, BACK + 0.08], idle);
    cyl(2.0, 2.0, 0.04, '#C9DCEF', [2.4, FLOOR + 0.02, 3.1], { seg: 72, map: X.weave.map, bump: X.weave.bump, bs: 1.5, rough: 0.95, phys: true, sheen: 0.7, sheenColor: '#ffffff' });
    // a wooden chair pulled back from the desk
    const ch = k.grp([2.25, FLOOR, 3.25], [0, -0.55, 0]), cw = wood(X.oak, 0.3, 0.3);
    rbox(1.55, 0.13, 1.45, 0.05, '#fff', [0, 2.15, 0], { parent: ch, ...cw });
    [[-0.62, -0.56], [0.62, -0.56]].forEach(([x, z]) => cyl(0.07, 0.055, 2.1, '#fff', [x, 1.05, z], { parent: ch, ...cw, seg: 16 }));
    [[-0.62, 0.6], [0.62, 0.6]].forEach(([x, z]) => cyl(0.065, 0.055, 3.75, '#fff', [x, 1.875, z], { parent: ch, ...cw, seg: 16 }));
    [2.75, 3.15].forEach((y) => rbox(1.3, 0.14, 0.06, 0.02, '#fff', [0, y, 0.62], { parent: ch, ...cw }));
    rbox(1.46, 0.24, 0.08, 0.03, '#fff', [0, 3.62, 0.62], { parent: ch, ...cw });
    idle.push(curtain(k, [LEFT + 0.2, (WIN.y0 + WIN.y1) / 2 + 0.5, WIN.z1 + 0.35], 0.9, WIN.y1 - WIN.y0 + 1.6, '#F4EEE2'));
    idle.push(beam(k, light.sun[2], light.beam[0], light.beam[1]));
    idle.push(dust(k, light.sun[2], 90, '#fff2d8'));
    return { k, U, idle, light, name: { en: 'Study corner, afternoon', tr: 'Çalışma köşesi, öğleden sonra' } };
  }

  // ---------- 2 · kitchen table, morning ----------
  function kitchen() {
    const U = K.uniforms(), light = {
      hemi: ['#f4f7ff', '#d8cbb4', 0.7], sun: ['#ffe8c8', 4.8, [-14, 8.5, 5.5]], lamp: ['#ffe0b0', 1.2, [-0.4, 2.15, -0.7], false], env: 0.45, beam: ['#fff0d8', 0.17],
    };
    const k = kit(U, light.env), idle = [];
    shell(k, { wood: X.birch, floor: X.checker, floorCC: 0.5, floorRough: 0.35, wall: '#DCEAE2', trim: '#FBF8F0', sky: X.skyMorning, skyI: 1.25 });
    const { rbox, box, cyl, sph, plane, lathe } = k;
    box(7.8, 2.4, 0.04, '#ffffff', [-0.6, 1.2, BACK + 0.02], { map: X.tiles.map, bump: X.tiles.bump, bs: 1, rough: 0.2, phys: true, cc: 0.9, ccr: 0.05, cast: false });
    [[-2.75, 1], [-0.95, -1]].forEach(([x, sd]) => {
      rbox(1.75, 1.45, 0.85, 0.04, '#CFE5D9', [x, 4.3, BACK + 0.45], { rough: 0.5 });
      rbox(1.55, 1.25, 0.05, 0.02, '#D9EDE2', [x, 4.3, BACK + 0.89], { rough: 0.45, phys: true, cc: 0.3 });
      rbox(0.05, 0.42, 0.06, 0.02, '#C9C4B8', [x + sd * 0.62, 3.95, BACK + 0.95], metal());
    });
    rbox(2.5, 0.08, 0.5, 0.02, '#fff', [1.9, 2.75, BACK + 0.27], { ...wood(X.birch, 0.4, 0.1) });
    [[1.05, '#F7E2A0', 0.5], [1.55, '#E9C29A', 0.38], [2.05, '#C9E1F5', 0.56], [2.6, '#F2D6C6', 0.44]].forEach(([x, c, h]) => {
      lathe([[0, 0], [0.17, 0], [0.18, 0.02], [0.18, h], [0.15, h + 0.04], [0.15, h + 0.08], [0, h + 0.08]], '#e8f0f2', [x, 2.79, BACK + 0.28], { t: true, o: 0.28, rough: 0.05, env: 1.4, phys: true, cast: false });
      cyl(0.16, 0.16, h * 0.7, c, [x, 2.8 + h * 0.35, BACK + 0.28], { rough: 0.9 });
      cyl(0.17, 0.17, 0.06, '#C7A27A', [x, 2.82 + h + 0.06, BACK + 0.28], { ...wood(X.oak, 0.1, 0.1) });
    });
    // fridge with notes
    rbox(2.1, 7.2, 1.9, 0.14, '#F4F2EC', [4.8, FLOOR + 3.6, -1.6], { phys: true, cc: 0.7, ccr: 0.15, rough: 0.35 });
    box(2.12, 0.03, 1.92, '#D2CEC4', [4.8, FLOOR + 4.7, -1.6], { cast: false });
    rbox(0.08, 1.1, 0.09, 0.035, '#C9C4B8', [3.88, FLOOR + 5.4, -0.6], metal()); rbox(0.08, 1.7, 0.09, 0.035, '#C9C4B8', [3.88, FLOOR + 3.6, -0.6], metal());
    [[4.4, 1.3, 0], [5.15, 0.95, 1], [4.7, 0.35, 3]].forEach(([x, y, i]) => {
      plane(0.44, 0.52, PASTEL[i], [x, y, -0.645], { map: X.note, r: [0, 0, (i - 1) * 0.1], rough: 0.85 });
      sph(0.05, i ? INK : '#AE3A2C', [x, y + 0.2, -0.62], { s: [1, 1, 0.5], ...ceramic() });
    });
    // fruit bowl, a cup on its saucer, bread on a board, a shopping list
    lathe([[0, 0], [0.3, 0], [0.34, 0.03], [0.7, 0.36], [0.74, 0.41], [0.71, 0.42], [0.67, 0.38], [0.32, 0.075], [0, 0.075]], '#F7F4EE', [-2.0, 0, -1.1], ceramic());
    [[-2.18, 0.3, -1.18], [-1.8, 0.3, -1.0], [-2.0, 0.32, -1.42], [-1.97, 0.52, -1.08]].forEach(([x, y, z]) => sph(0.24, '#ffffff', [x, y, z], { map: X.peel.map, bump: X.peel.bump, bs: 1.4, rough: 0.5, phys: true, cc: 0.4 }));
    sph(0.23, '#D9534F', [-1.68, 0.35, -1.38], { s: [1, 0.9, 1], ...ceramic({ rough: 0.35 }) }); k.tube([[-1.68, 0.53, -1.38], [-1.66, 0.6, -1.37], [-1.62, 0.64, -1.36]], 0.012, '#6B4A2A', { n: 8, rs: 5 });
    lathe([[0, 0], [0.3, 0], [0.36, 0.035], [0.39, 0.06], [0.35, 0.055], [0, 0.03]], '#FBFAF6', [1.6, 0, 0.7], ceramic());
    lathe([[0, 0], [0.14, 0], [0.19, 0.05], [0.22, 0.3], [0.205, 0.3], [0.185, 0.07], [0, 0.07]], '#FBFAF6', [1.6, 0.04, 0.7], ceramic());
    cyl(0.198, 0.198, 0.01, '#4A2A18', [1.6, 0.3, 0.7], { rough: 0.15, phys: true, cc: 1, cast: false });
    k.add(new THREE.TorusGeometry(0.08, 0.025, 12, 24, Math.PI * 1.15), '#FBFAF6', { p: [1.83, 0.2, 0.7], r: [0, 0, -Math.PI * 0.575], ...ceramic() });
    idle.push(steam(k, [1.6, 0.36, 0.7]));
    rbox(1.6, 0.08, 0.85, 0.03, '#fff', [2.0, 0.04, -1.3], { ...wood(X.oak, 0.3, 0.2) });
    sph(0.5, '#ffffff', [2.0, 0.3, -1.3], { s: [1.35, 0.52, 0.62], map: X.crust.map, bump: X.crust.bump, bs: 2.5, rough: 0.75 });
    plane(0.7, 1.0, '#ffffff', [-1.75, 0.004, 1.05], { r: [-Math.PI / 2, 0, 0.3], map: X.list, rough: 0.9 });
    // pendant lamp, swinging a little
    const pend = k.grp([-0.4, CEIL, -0.7]);
    k.tube([[0, 0, 0], [0, -3, 0], [0, -6.3, 0]], 0.015, '#222228', { parent: pend, n: 6, rs: 6 });
    lathe([[0.04, 0], [0.09, -0.04], [0.2, -0.12], [0.5, -0.42], [0.58, -0.55], [0.6, -0.58], [0.57, -0.58], [0.48, -0.44], [0.18, -0.15], [0, -0.12]], '#F8CDA8', [0, -6.3, 0], enamel({ parent: pend }));
    sph(0.13, '#fff6dc', [0, -6.62, 0], { parent: pend, e: '#ffe3a8', ei: 3, cast: false });
    idle.push((t) => { pend.rotation.z = Math.sin(t * 0.8) * 0.02; pend.rotation.x = Math.sin(t * 0.6) * 0.012; });
    [0.9, 1.75, 2.6].forEach((z, i) => plant(k, [LEFT + 0.18, WIN.y0, z], { r: 0.16, h: 0.3, n: 7, spread: 0.2, lh: 0.25, leaf: 0.16, color: PASTEL[i + 1], glaze: true }));
    idle.push(curtain(k, [LEFT + 0.2, (WIN.y0 + WIN.y1) / 2 + 0.5, WIN.z1 + 0.35], 0.9, WIN.y1 - WIN.y0 + 1.6, '#F6D5DC'));
    idle.push(beam(k, light.sun[2], light.beam[0], light.beam[1]));
    idle.push(dust(k, light.sun[2], 70, '#fff6e6'));
    return { k, U, idle, light, name: { en: 'Kitchen table, morning', tr: 'Mutfak masası, sabah' } };
  }

  // ---------- 3 · bedside, late at night ----------
  function night() {
    const U = K.uniforms(), light = {
      hemi: ['#5a68a8', '#1c1730', 0.22], sun: ['#9db0ff', 1.1, [-14, 7, 6]], lamp: ['#ffc477', 7, [0, 0, 0], true], env: 0.12, beam: ['#9fb6ff', 0.035],
    };
    const k = kit(U, light.env), idle = [];
    shell(k, { wood: X.walnut, floor: X.planksDark, wall: '#2E3A6E', trim: '#3A4884', sky: X.skyNight, skyI: 1.0 });
    const { rbox, cyl, sph, plane, lathe } = k;
    light.lamp[2] = deskLamp(k, [-2.9, -1.8], '#E8D7A4', 6, [-1.75, 2.1, -1.25]).toArray();
    // bed: headboard, frame, mattress, duvet, pillow; nothing passes through anything
    const lin = { map: X.linen.map, bump: X.linen.bump, bs: 0.8, rough: 0.9, phys: true, sheen: 0.8, sheenColor: '#ffffff' };
    rbox(2.8, 2.4, 0.2, 0.06, '#C9DAF0', [4.95, FLOOR + 1.2, -1.75], { ...lin });
    rbox(2.7, 0.7, 5.3, 0.06, '#fff', [4.95, FLOOR + 0.35, 1.0], { ...wood(X.walnut, 0.4, 0.2) });
    rbox(2.5, 0.5, 5.15, 0.14, '#F3F0E8', [4.95, FLOOR + 0.95, 1.0], lin);
    rbox(2.64, 0.24, 3.6, 0.11, '#F6CFD9', [4.93, FLOOR + 1.32, 1.95], lin);
    rbox(1.7, 0.36, 0.92, 0.17, '#FBFAF6', [4.95, FLOOR + 1.38, -0.97], lin);
    // alarm clock, water, a phone that lights up now and then
    rbox(0.72, 0.42, 0.32, 0.09, '#24242E', [2.1, 0.21, -1.6], { rough: 0.4, phys: true, cc: 0.5 });
    plane(0.56, 0.26, '#000000', [2.1, 0.22, -1.438], { e: '#ffffff', ei: 2.2, emap: X.digits });
    lathe([[0, 0], [0.16, 0], [0.18, 0.55], [0.165, 0.55], [0.148, 0.02], [0, 0.02]], '#e8f0f2', [1.7, 0, 0.5], { t: true, o: 0.1, rough: 0.04, env: 1.2, phys: true, cast: false });
    cyl(0.145, 0.15, 0.32, '#8FA9CC', [1.7, 0.18, 0.5], { t: true, o: 0.16, rough: 0.05, phys: true, cast: false });
    const ph = k.grp([-1.95, 0.02, 0.62], [0, 0.35, 0]);
    rbox(0.42, 0.04, 0.84, 0.05, '#1A1A22', [0, 0, 0], { parent: ph, phys: true, cc: 0.8 });
    const scr = plane(0.36, 0.76, '#000000', [0, 0.021, 0], { parent: ph, r: [-Math.PI / 2, 0, 0], e: '#ffffff', ei: 0.15, emap: X.lock, rough: 0.1 });
    idle.push((t) => { const p = (t % 9) < 2.4 ? 1.6 : 0.12; scr.material.emissiveIntensity += (p - scr.material.emissiveIntensity) * 0.06; });
    book(k, [2.45, 0.08, 0.45], [1.1, 0.16, 0.8], '#F8CDA8', { r: [0, 0.1, 0] });
    book(k, [2.42, 0.24, 0.45], [1.0, 0.15, 0.74], '#C6E8D8', { r: [0, -0.12, 0] });
    // string lights across the back wall
    const pts = [], bulbs = [];
    for (let i = 0; i <= 40; i++) { const u = i / 40; pts.push([-4.6 + u * 8.4, 4.5 - Math.sin(Math.PI * u) * 0.6, BACK + 0.1]); }
    k.tube(pts, 0.01, '#1B1F3A', { n: 120, rs: 5, cast: false });
    for (let i = 1; i < 18; i++) { const u = i / 18, x = -4.6 + u * 8.4, y = 4.5 - Math.sin(Math.PI * u) * 0.6; bulbs.push(sph(0.075, '#FFE7A8', [x, y - 0.1, BACK + 0.14], { e: '#FFD58A', ei: 5, cast: false, s: [1, 1.25, 1] })); }
    idle.push((t) => bulbs.forEach((b, i) => { b.material.emissiveIntensity = 4 + 2.5 * Math.sin(t * 1.4 + i * 1.9) * Math.sin(t * 0.6 + i); }));
    const fr = k.grp([-0.9, 2.3, BACK + 0.05]);
    rbox(1.3, 1.6, 0.07, 0.03, '#E8D7A4', [0, 0, 0], { parent: fr, ...enamel({ metal: 0.5, rough: 0.35 }) });
    plane(1.06, 1.36, '#ffffff', [0, 0, 0.04], { parent: fr, map: X.photo, rough: 0.6 });
    snakePlant(k, [-4.0, FLOOR, -2.0], 9);
    rbox(0.5, 0.13, 0.95, 0.06, '#F6CFD9', [3.0, FLOOR + 0.065, 3.4], { r: [0, 0.3, 0], ...lin });
    rbox(0.5, 0.13, 0.95, 0.06, '#F6CFD9', [3.62, FLOOR + 0.065, 3.25], { r: [0, -0.1, 0], ...lin });
    idle.push(curtain(k, [LEFT + 0.2, (WIN.y0 + WIN.y1) / 2 + 0.5, WIN.z0 - 0.35], 0.9, WIN.y1 - WIN.y0 + 1.6, '#3B4A86'));
    idle.push(beam(k, light.sun[2], light.beam[0], light.beam[1]));
    return { k, U, idle, light, name: { en: 'Bedside, late at night', tr: 'Yatak başı, gece yarısı' } };
  }

  return { make: [study, kitchen, night] };
}
