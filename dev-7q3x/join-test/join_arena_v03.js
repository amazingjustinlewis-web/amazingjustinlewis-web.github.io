/* Zero to Phi - Join Test arena (v03): tiny rolling-balls sim (screen is authoritative) + light Three.js view.
 * No dependencies except THREE (../minikit/three.min.js, global). Falls back to a 2D canvas if WebGL is unavailable.
 * Exposes window.ZTPArena3 = { COLORS, R, createSim, createView, createInterp }
 */
(function (root) {
  'use strict';
  const R = 9.5;
  const COLORS = ['#ff5a6e', '#3aa8ff', '#3cd070', '#ffb838', '#c77dff', '#19e0ff', '#ff8c42', '#f4f4f8'];
  const BUMPER_COLORS = ['#aab6cc', '#7f8aa3'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r2 = (v) => Math.round(v * 100) / 100;

  // ---------------------------------------------------------------- simulation (host / screen)
  function createSim() {
    const S = { R, balls: [], t: 0, nextId: 2, rosterVer: 1 };
    const byCid = {};
    function mk(id, kind, cid, name, ci, x, z, r, m) { return { id, kind, cid, name, ci, x, z, vx: 0, vz: 0, r, m, ix: 0, iz: 0, boostSeen: 0, boostT: 0, boostCd: 0, wx: 0, wz: 0, wT: 0, lastIn: 0 }; }
    S.balls.push(mk(0, 'b', null, 'Bump', 0, -3, -2, 0.95, 2.2));
    S.balls.push(mk(1, 'b', null, 'Bump', 1, 3.2, 2.4, 0.95, 2.2));
    S.balls[0].vx = 1.4; S.balls[1].vz = -1.1;
    S.addPlayer = (cid, name) => {
      if (byCid[cid]) { byCid[cid].name = name || byCid[cid].name; return byCid[cid]; }
      const used = {}; S.balls.forEach((b) => { if (b.kind === 'p') used[b.ci] = 1; });
      let ci = 0; while (used[ci] && ci < 7) ci++;
      const a = Math.random() * Math.PI * 2, d = 4 + Math.random() * 2.5;
      const b = mk(S.nextId++, 'p', cid, name || 'P', ci, Math.cos(a) * d, Math.sin(a) * d, 0.75, 1);
      b.lastIn = performance.now();
      S.balls.push(b); byCid[cid] = b; S.rosterVer++;
      return b;
    };
    S.removePlayer = (cid) => { const b = byCid[cid]; if (!b) return; S.balls.splice(S.balls.indexOf(b), 1); delete byCid[cid]; S.rosterVer++; };
    S.player = (cid) => byCid[cid] || null;
    S.setInput = (cid, x, y, boostN) => {
      const b = byCid[cid]; if (!b) return;
      let m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      b.ix = x; b.iz = y; b.lastIn = performance.now();
      if (typeof boostN === 'number') {
        if (boostN > b.boostSeen && b.boostCd <= 0) {
          let dx = x, dz = y, dm = Math.hypot(dx, dz);
          if (dm < 0.2) { dx = b.vx; dz = b.vz; dm = Math.hypot(dx, dz); }
          if (dm > 0.05) { b.vx += (dx / dm) * 9; b.vz += (dz / dm) * 9; b.boostT = 0.4; b.boostCd = 1.1; }
        }
        b.boostSeen = Math.max(b.boostSeen, boostN);
      }
    };
    S.step = (dt) => {
      S.t += dt;
      const bs = S.balls;
      for (let i = 0; i < bs.length; i++) {
        const b = bs[i];
        if (b.kind === 'p') {
          b.vx += b.ix * 26 * dt; b.vz += b.iz * 26 * dt;
          const drag = Math.exp(-1.0 * dt); b.vx *= drag; b.vz *= drag;
          const cap = b.boostT > 0 ? 15 : 9, sp = Math.hypot(b.vx, b.vz);
          if (sp > cap) { b.vx *= cap / sp; b.vz *= cap / sp; }
          b.boostT = Math.max(0, b.boostT - dt); b.boostCd = Math.max(0, b.boostCd - dt);
        } else {
          b.wT -= dt;
          if (b.wT <= 0) { b.wT = 2.5 + Math.random() * 3; const a = Math.random() * Math.PI * 2, d = Math.random() * (R - 3); b.wx = Math.cos(a) * d; b.wz = Math.sin(a) * d; }
          const dx = b.wx - b.x, dz = b.wz - b.z, dm = Math.hypot(dx, dz) || 1;
          b.vx += (dx / dm) * 4.5 * dt; b.vz += (dz / dm) * 4.5 * dt;
          const drag = Math.exp(-0.55 * dt); b.vx *= drag; b.vz *= drag;
          const sp = Math.hypot(b.vx, b.vz); if (sp > 4.2) { b.vx *= 4.2 / sp; b.vz *= 4.2 / sp; }
        }
        b.x += b.vx * dt; b.z += b.vz * dt;
        const d = Math.hypot(b.x, b.z), lim = R - b.r;
        if (d > lim) {
          const nx = b.x / d, nz = b.z / d;
          b.x = nx * lim; b.z = nz * lim;
          const vn = b.vx * nx + b.vz * nz;
          if (vn > 0) { b.vx -= 1.85 * vn * nx; b.vz -= 1.85 * vn * nz; }
        }
      }
      for (let i = 0; i < bs.length; i++) {
        for (let j = i + 1; j < bs.length; j++) {
          const a = bs[i], c = bs[j];
          let dx = c.x - a.x, dz = c.z - a.z; const rr = a.r + c.r, d2 = dx * dx + dz * dz;
          if (d2 >= rr * rr || d2 < 1e-8) continue;
          const d = Math.sqrt(d2); dx /= d; dz /= d;
          const pen = rr - d, ia = 1 / a.m, ic = 1 / c.m, tot = ia + ic;
          a.x -= dx * pen * ia / tot; a.z -= dz * pen * ia / tot; c.x += dx * pen * ic / tot; c.z += dz * pen * ic / tot;
          const rvn = (c.vx - a.vx) * dx + (c.vz - a.vz) * dz;
          if (rvn < 0) {
            let jn = -(1 + 0.92) * rvn / tot;
            if (a.boostT > 0 || c.boostT > 0) jn *= 1.45;
            a.vx -= jn * ia * dx; a.vz -= jn * ia * dz; c.vx += jn * ic * dx; c.vz += jn * ic * dz;
          }
        }
      }
    };
    // compact snapshot: [id, x, z, vx, vz, boostActive]
    S.snapshot = () => S.balls.map((b) => [b.id, r2(b.x), r2(b.z), r2(b.vx), r2(b.vz), b.boostT > 0 ? 1 : 0]);
    S.roster = () => S.balls.map((b) => [b.id, b.kind, b.name, b.ci, b.cid || '']);
    return S;
  }

  // ---------------------------------------------------------------- snapshot interpolation (phone)
  function createInterp() {
    const I = { snaps: [], off: null, delay: 110 };
    I.push = (ts, balls, arrival) => {
      const o = arrival - ts;
      if (I.off == null || o < I.off) I.off = o; else I.off += 0.02 * (o - I.off);
      I.snaps.push({ ts, balls }); if (I.snaps.length > 40) I.snaps.shift();
    };
    I.sample = (nowLocal) => {
      const n = I.snaps.length; if (!n || I.off == null) return null;
      const rt = nowLocal - I.off - I.delay;
      if (rt <= I.snaps[0].ts) return I.snaps[0].balls;
      for (let i = n - 1; i > 0; i--) {
        const a = I.snaps[i - 1], b = I.snaps[i];
        if (rt >= a.ts && rt <= b.ts) {
          const k = (rt - a.ts) / Math.max(1, b.ts - a.ts), m = {};
          a.balls.forEach((x) => { m[x[0]] = x; });
          return b.balls.map((y) => { const x = m[y[0]]; return x ? [y[0], x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k, y[3], y[4], y[5]] : y; });
        }
      }
      // ahead of the newest snapshot: extrapolate briefly from velocity (max 120 ms) then hold
      const L = I.snaps[n - 1], dtx = clamp((rt - L.ts) / 1000, 0, 0.12);
      return L.balls.map((y) => [y[0], y[1] + y[3] * dtx, y[2] + y[4] * dtx, y[3], y[4], y[5]]);
    };
    return I;
  }

  // ---------------------------------------------------------------- view
  function hex(c) { return parseInt(c.slice(1), 16); }
  function createView(canvas, opt) {
    opt = opt || {};
    const THREE = root.THREE;
    const V = { kind: '2d', roster: {}, selfId: -1, orbit: !!opt.orbit, fps: 0, drawCalls: 0 };
    let renderer = null;
    if (THREE && !opt.force2d) {
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
        V.kind = 'webgl';
      } catch (e) { renderer = null; }
    }
    if (!renderer) return create2d(canvas, V, opt);

    const maxDpr = opt.maxDpr || 2;
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, maxDpr));
    renderer.setClearColor(0x070b14, 1);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x070b14, 34, 70);
    const camera = new THREE.PerspectiveCamera(opt.orbit ? 48 : 50, 1, 0.1, 120);
    scene.add(new THREE.HemisphereLight(0xaec4ff, 0x0b1020, 1.05));
    const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(6, 14, 5); scene.add(sun);
    const rim = new THREE.PointLight(0x3aa8ff, 0.9, 40); rim.position.set(0, 6, 0); scene.add(rim);

    const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 0.2, 72), new THREE.MeshStandardMaterial({ color: 0x0f1828, roughness: 0.85, metalness: 0.05 }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x2a4a7c, transparent: true, opacity: 0.75 });
    [0.25, 0.5, 0.75, 1.0].forEach((f) => {
      const pts = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * R * f, 0.02, Math.sin(a) * R * f)); }
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
    });
    const spokes = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; spokes.push(new THREE.Vector3(Math.cos(a) * 0.6, 0.02, Math.sin(a) * 0.6), new THREE.Vector3(Math.cos(a) * R, 0.02, Math.sin(a) * R)); }
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(spokes), new THREE.LineBasicMaterial({ color: 0x1d3358, transparent: true, opacity: 0.55 })));
    const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(R + 0.12, 0.16, 10, 112), new THREE.MeshBasicMaterial({ color: 0x4db8ff }));
    rimMesh.rotation.x = Math.PI / 2; rimMesh.position.y = 0.16; scene.add(rimMesh);
    const glow = new THREE.Mesh(new THREE.TorusGeometry(R + 0.12, 0.55, 8, 112), new THREE.MeshBasicMaterial({ color: 0x2a8cff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.rotation.x = Math.PI / 2; glow.position.y = 0.2; scene.add(glow);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.12, R + 0.12, 0.7, 96, 1, true), new THREE.MeshBasicMaterial({ color: 0x2f8cff, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }));
    wall.position.y = 0.35; scene.add(wall);

    // shared textures
    function ballTexture() {
      const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 64);
      g.fillStyle = 'rgba(0,0,0,0.38)'; for (let i = 0; i < 4; i++) g.fillRect(i * 32 + 12, 0, 8, 64);
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 28, 128, 8);
      const t = new THREE.CanvasTexture(c); return t;
    }
    function haloTexture() {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
    }
    const bTex = ballTexture(), hTex = haloTexture();
    const sphereGeo = new THREE.SphereGeometry(1, 26, 18), haloGeo = new THREE.CircleGeometry(1, 24), ringGeo = new THREE.RingGeometry(1.25, 1.5, 40);
    function labelSprite(text, color) {
      const c = document.createElement('canvas'); c.width = 192; c.height = 72; const g = c.getContext('2d');
      g.font = 'bold 34px -apple-system,Segoe UI,Roboto,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(5,10,20,0.7)'; const w = Math.min(184, g.measureText(text).width + 28); g.beginPath();
      if (g.roundRect) g.roundRect(96 - w / 2, 12, w, 48, 22); else g.rect(96 - w / 2, 12, w, 48); g.fill();
      g.fillStyle = color; g.fillText(text, 96, 37);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, depthTest: false }));
      sp.scale.set(2.4, 0.9, 1); sp.renderOrder = 10; return sp;
    }
    const objs = {}; // id -> {grp, mesh, halo, label, ring, lastX, lastZ}
    function ensure(id) {
      let o = objs[id]; const ro = V.roster[id];
      if (o && ro && o.key !== ro.name + '|' + ro.ci + '|' + ro.kind) { scene.remove(o.grp); delete objs[id]; o = null; }
      if (o) return o;
      if (!ro) return null;
      const col = ro.kind === 'b' ? BUMPER_COLORS[ro.ci % 2] : COLORS[ro.ci % COLORS.length];
      const r = ro.kind === 'b' ? 0.95 : 0.75;
      const grp = new THREE.Group();
      const mesh = new THREE.Mesh(sphereGeo, new THREE.MeshStandardMaterial({ color: hex(col), map: bTex, roughness: 0.38, metalness: 0.15, emissive: hex(col), emissiveIntensity: 0.22 }));
      mesh.scale.setScalar(r); mesh.position.y = r; grp.add(mesh);
      const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ map: hTex, color: hex(col), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.rotation.x = -Math.PI / 2; halo.position.y = 0.03; halo.scale.setScalar(r * 2.3); grp.add(halo);
      const label = labelSprite(ro.kind === 'b' ? 'bumper' : ro.name, col); label.position.y = r * 2 + 0.75; grp.add(label);
      let ring = null;
      if (id === V.selfId) { ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.scale.setScalar(r); grp.add(ring); }
      scene.add(grp);
      o = objs[id] = { grp, mesh, halo, label, ring, r, key: ro.name + '|' + ro.ci + '|' + ro.kind };
      return o;
    }
    V.setRoster = (list) => { // [[id, kind, name, ci, cid]]
      const m = {}; list.forEach((e) => { m[e[0]] = { kind: e[1], name: e[2], ci: e[3], cid: e[4] }; });
      V.roster = m;
      Object.keys(objs).forEach((id) => { if (!m[id]) { scene.remove(objs[id].grp); delete objs[id]; } });
    };
    V.setSelf = (id) => { if (V.selfId !== id) { V.selfId = id; Object.keys(objs).forEach((k) => { scene.remove(objs[k].grp); delete objs[k]; }); } };
    V.resize = () => {
      const w = canvas.clientWidth || canvas.parentNode.clientWidth || 300, h = canvas.clientHeight || canvas.parentNode.clientHeight || 300;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); V.w = w; V.h = h; fitCamera(); applyShift();
    };
    let camDist = 22, shiftX = 0;
    V.setShift = (px) => { shiftX = px; applyShift(); };
    function applyShift() { const w = V.w || 300, h = V.h || 300; if (shiftX) camera.setViewOffset(w, h, shiftX, 0, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); }
    function fitCamera() {
      const vf = camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect), pitch = V.orbit ? 0.78 : 1.0;
      const dh = (R + 1.4) / Math.tan(hf / 2), dv = (R * Math.sin(pitch) + 2.2) / Math.tan(vf / 2);
      camDist = Math.max(dh, dv, 13) * (V.orbit ? 1.28 : 1.04);
    }
    let ang = 0.4, lastT = 0;
    V.render = (balls, tNow) => {
      const dt = lastT ? Math.min(0.1, (tNow - lastT) / 1000) : 0.016; lastT = tNow;
      if (balls) balls.forEach((b) => {
        const o = ensure(b[0]); if (!o) return;
        const nx = b[1], nz = b[2];
        if (o.lx !== undefined) {
          const dx = nx - o.lx, dz = nz - o.lz, dist = Math.hypot(dx, dz);
          if (dist > 1e-5 && dist < 3) { o.mesh.rotateOnWorldAxis(new THREE.Vector3(dz, 0, -dx).normalize(), dist / o.r); }
        }
        o.lx = nx; o.lz = nz; o.grp.position.x = nx; o.grp.position.z = nz;
        const boost = b[5] ? 1 : 0; o.halo.material.opacity = boost ? 0.95 : 0.5; o.halo.scale.setScalar(o.r * (boost ? 3.2 : 2.3));
        o.mesh.material.emissiveIntensity = boost ? 0.7 : 0.22;
      });
      if (V.orbit) {
        ang += 0.115 * dt; const t = tNow / 1000, h = 0.55 + 0.1 * Math.sin(t * 0.21), d = camDist * (1 + 0.05 * Math.sin(t * 0.13));
        camera.position.set(Math.cos(ang) * d * Math.cos(h), d * Math.sin(h) + 1.5, Math.sin(ang) * d * Math.cos(h));
        camera.lookAt(0, 0.4, 0);
      } else {
        const pitch = 1.0; camera.position.set(0, camDist * Math.sin(pitch), camDist * Math.cos(pitch)); camera.lookAt(0, 0, 0.3);
      }
      rimMesh.material.color.setHex(0x4db8ff); glow.material.opacity = 0.17 + 0.05 * Math.sin(tNow / 700);
      renderer.render(scene, camera);
    };
    V.dispose = () => { try { renderer.dispose(); } catch (e) {} };
    V.resize();
    return V;
  }

  function create2d(canvas, V, opt) {
    const g = canvas.getContext('2d'); V.kind = '2d';
    V.setRoster = (list) => { const m = {}; list.forEach((e) => { m[e[0]] = { kind: e[1], name: e[2], ci: e[3] }; }); V.roster = m; };
    V.setSelf = (id) => { V.selfId = id; };
    V.resize = () => { const dpr = Math.min(root.devicePixelRatio || 1, 2); const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300; canvas.width = w * dpr; canvas.height = h * dpr; V.w = w; V.h = h; V.dpr = dpr; };
    V.render = (balls) => {
      const w = V.w, h = V.h, s = Math.min(w, h) / (2 * (R + 1)); g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
      g.fillStyle = '#070b14'; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2);
      g.strokeStyle = '#4db8ff'; g.lineWidth = 3; g.fillStyle = '#0f1828'; g.beginPath(); g.arc(0, 0, R * s, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = '#1d3358'; g.lineWidth = 1; [0.25, 0.5, 0.75].forEach((f) => { g.beginPath(); g.arc(0, 0, R * f * s, 0, 7); g.stroke(); });
      (balls || []).forEach((b) => { const ro = V.roster[b[0]]; if (!ro) return; g.fillStyle = ro.kind === 'b' ? BUMPER_COLORS[ro.ci % 2] : COLORS[ro.ci % COLORS.length]; g.beginPath(); g.arc(b[1] * s, b[2] * s, (ro.kind === 'b' ? 0.95 : 0.75) * s, 0, 7); g.fill(); if (b[0] === V.selfId) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); } });
      g.restore();
    };
    V.dispose = () => {}; V.resize(); return V;
  }

  root.ZTPArena3 = { COLORS, BUMPER_COLORS, R, createSim, createView, createInterp };
})(typeof window !== 'undefined' ? window : globalThis);
