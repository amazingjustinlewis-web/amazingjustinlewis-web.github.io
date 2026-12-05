/* v0.9.110: puck-focus ON by default (close-ish feather, blur on, auto-off below 24 fps, saved in bhpf110);
   phone View options Locked vs Soft Follow (?cam=follow, localStorage bhcam110, ?cfz/?cftilt/?cfsmooth).
   Follow is a damped pan / zoom / slight tilt of the existing top-down camera (transforms only).
   Screen→rink and rink→screen go through that camera so drag/flick stay on the intended player. */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B) return;
  var Q = String(root.location && root.location.search || '');
  function qs(k, d) { var m = new RegExp('[?&]' + k + '=([^&]*)').exec(Q); return m ? decodeURIComponent(m[1]) : d; }
  function qn(k, d) { var v = parseFloat(qs(k, '')); return isNaN(v) ? d : v; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function qnPresent(k) { return new RegExp('[?&]' + k + '=').test(Q); }

  /* ---------- puck focus defaults ---------- */
  function pf110() {
    var D = root.BH106, PF = D && D.pf; if (!PF) return;
    var saved = null; try { saved = JSON.parse(root.localStorage.getItem('bhpf110') || 'null'); } catch (e) { saved = null; }
    var url = /[?&]pf(dark|blur|size|str)=/.test(Q);
    if (!url) {
      if (saved && (saved.size != null || saved.dark != null)) {
        if (saved.dark != null) PF.dark = +saved.dark ? 1 : 0;
        if (saved.blur != null) PF.blur = +saved.blur ? 1 : 0;
        if (saved.size) PF.size = saved.size;
        if (saved.str != null) PF.str = +saved.str;
      } else {
        PF.dark = 1; PF.blur = 1; PF.size = 'closish';
      }
    }
    if (qs('pfsize')) PF.size = qs('pfsize');
    if (qnPresent('pfdark')) PF.dark = +qs('pfdark') ? 1 : 0;
    if (qnPresent('pfblur')) PF.blur = +qs('pfblur') ? 1 : 0;
    if (qnPresent('pfstr')) PF.str = qn('pfstr', PF.str);
    var os = D.save;
    D.save = function () { if (os) os(); try { root.localStorage.setItem('bhpf110', JSON.stringify({ dark: PF.dark, blur: PF.blur, size: PF.size, str: PF.str })); } catch (e) { } };
    function enrich() {
      var sel = root.document.getElementById('pfsz'); if (!sel || sel.getAttribute('data-bh110')) return;
      sel.setAttribute('data-bh110', '1');
      var o = root.document.createElement('option'); o.value = 'closish'; o.textContent = 'Close-ish';
      var med = sel.querySelector('option[value="med"]'), close = sel.querySelector('option[value="close"]');
      if (close) sel.insertBefore(o, close); else if (med && med.nextSibling) sel.insertBefore(o, med.nextSibling); else sel.appendChild(o);
      sel.value = PF.size; if (D.sync) D.sync();
    }
    if (root.document.body) enrich(); else root.document.addEventListener('DOMContentLoaded', enrich);
    setTimeout(enrich, 200); setTimeout(enrich, 800);
    var R = root.Bubble3D; if (!R || !R.prototype || R.prototype._pf110) return; R.prototype._pf110 = 1;
    var oR = R.prototype.render;
    R.prototype.render = function () {
      var r = oR.apply(this, arguments);
      try {
        if (PF.size !== 'closish') return r;
        var dD = root.document.getElementById('pfD'), dB = root.document.getElementById('pfB'); if (!dD) return r;
        var src = dD.style.background || (dB && (dB.style.maskImage || dB.style.webkitMaskImage)) || '';
        var m = /circle at ([-\d.]+)px ([-\d.]+)px/.exec(src); if (!m) return r;
        var W = root.innerWidth, H = root.innerHeight, u = Math.min(W, H), r1 = Math.round(.30 * u), r2 = Math.round(.76 * u);
        var cx = Math.round(+m[1]), cy = Math.round(+m[2]), key = '110c' + [PF.dark, PF.blur && !PF.blurOff ? 1 : 0, cx, cy, r1, r2, PF.str].join();
        if (this._pf110key === key) return r; this._pf110key = key;
        if (PF.dark) { dD.style.display = 'block'; dD.style.background = 'radial-gradient(circle at ' + cx + 'px ' + cy + 'px, rgba(0,0,0,0) ' + r1 + 'px, rgba(0,0,0,' + (PF.str * .7).toFixed(2) + ') ' + r2 + 'px)'; }
        if (PF.blur && !PF.blurOff && dB) { var mk = 'radial-gradient(circle at ' + cx + 'px ' + cy + 'px, transparent ' + r1 + 'px, #000 ' + r2 + 'px)', bl = 'blur(' + (PF.str * 12).toFixed(1) + 'px)'; dB.style.display = 'block'; dB.style.backdropFilter = bl; dB.style.webkitBackdropFilter = bl; dB.style.webkitMaskImage = mk; dB.style.maskImage = mk; }
      } catch (e) { }
      return r;
    };
  }

  /* ---------- Soft Follow ---------- */
  var CF = B.CF = { on: 0, maxZ: qn('cfz', .33), maxTilt: qn('cftilt', 10), smooth: qn('cfsmooth', .22), st: null };
  (function initCam() {
    var want = (qs('cam', '') || '').toLowerCase(), saved = '';
    try { saved = (root.localStorage.getItem('bhcam110') || '').toLowerCase(); } catch (e) { }
    CF.on = want === 'follow' || want === 'soft' || want === 'softfollow' ? 1 : want === 'locked' || want === 'lock' ? 0 : saved === 'follow' ? 1 : 0;
  })();
  CF.set = function (on) {
    CF.on = on ? 1 : 0; CF.st = null;
    try { root.localStorage.setItem('bhcam110', CF.on ? 'follow' : 'locked'); } catch (e) { }
    var b = root.document.getElementById('bhCam'); if (b) b.textContent = CF.on ? 'View: Soft Follow' : 'View: Locked';
  };

  function L3(x, y, h) { return new root.THREE.Vector3(y, h || 0, x); }
  function rawW2s(V, x, y) { var t = V._cfOn; V._cfOn = 0; var p = V._w2s0 ? V._w2s0(x, y) : V.w2s(x, y); V._cfOn = t; return p; }
  function rawS2w(V, X, Y) { var t = V._cfOn; V._cfOn = 0; var p = V._s2w0 ? V._s2w0(X, Y) : V.s2w(X, Y); V._cfOn = t; return p; }

  function unproj(V, X, Y) {
    var cam = V._cfCam, G = V._cfG, THREE = root.THREE; if (!cam || !G || !THREE) return null;
    var W = V._cfW, H = V._cfH; if (!(W > 0 && H > 0)) return null;
    var ndc = new THREE.Vector2((X / W) * 2 - 1, -(Y / H) * 2 + 1), rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, cam);
    var p0 = G.localToWorld(new THREE.Vector3(0, 0, 0)), p1 = G.localToWorld(new THREE.Vector3(0, 1, 0));
    var n = p1.sub(p0).normalize(), origin = G.localToWorld(L3(.5, 1, 0));
    var plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, origin), hit = new THREE.Vector3();
    if (!rc.ray.intersectPlane(plane, hit)) return null;
    var loc = G.worldToLocal(hit); return [loc.z, loc.x];
  }
  function proj(V, x, y) {
    var cam = V._cfCam, G = V._cfG, THREE = root.THREE; if (!cam || !G || !THREE) return null;
    var v = G.localToWorld(L3(x, y, 0)); v.project(cam);
    if (!isFinite(v.x) || !isFinite(v.y)) return null;
    return [(v.x + 1) / 2 * V._cfW, (1 - v.y) / 2 * V._cfH];
  }

  function hookView() {
    var V = B.View; if (!V || !V.prototype || V.prototype._cf110) return; V.prototype._cf110 = 1;
    var P = V.prototype;
    P._w2s0 = P.w2s; P._s2w0 = P.s2w;
    P.w2s = function (x, y) {
      if (this._cfOn && this._cfCam && !this._cfBuild) { var p = proj(this, x, y); if (p) return p; }
      return this._w2s0(x, y);
    };
    P.s2w = function (X, Y) {
      if (this._cfOn && this._cfCam && !this._cfBuild) { var p = unproj(this, X, Y); if (p) return p; }
      return this._s2w0(X, Y);
    };
  }

  function spring(st, key, vk, tgt, k, dmp, dt) {
    st[vk] += ((tgt - st[key]) * k - st[vk] * dmp) * dt;
    st[key] += st[vk] * dt;
  }

  function applyFollow(R, cam, st, dt) {
    var V = R.V, THREE = root.THREE;
    V._cfCam = cam; V._cfG = R.G; V._cfW = R.cv.clientWidth; V._cfH = R.cv.clientHeight;
    if (!R.phone || !CF.on || R.rep || !st || !st.p || !THREE || (R.az > 1.08)) { V._cfOn = 0; CF.st = null; return; }
    dt = Math.max(.001, Math.min(dt || .016, .05));
    var W = V._cfW, H = V._cfH, L = B.L || 2, GY = B.GY || .128, ownY = V.team ? L - GY : GY, oppY = V.team ? GY : L - GY;
    var p = st.p, mid = L / 2, inOpp = V.team ? (p[1] < mid) : (p[1] > mid);
    var near = Math.min(Math.abs(p[1] - ownY), Math.abs(p[1] - oppY));
    var closeK = cl(1 - near / (L * .28), 0, 1); closeK = closeK * closeK * (3 - 2 * closeK);
    var zT = 1 + CF.maxZ * closeK;
    var fy = inOpp ? (p[1] + (oppY - p[1]) * .28) : (p[1] + (ownY - p[1]) * .32);
    var fx = .5 + (p[0] - .5) * .55;
    var S = CF.st;
    if (!S) S = CF.st = { z: 1, fx: fx, fy: fy, vz: 0, vfx: 0, vfy: 0, tilt: 0, vt: 0 };
    var sm = Math.max(.05, CF.smooth || .22), k = 1 / (sm * sm), dmp = 2 * .7 / sm;
    spring(S, 'z', 'vz', zT, k, dmp, dt);
    spring(S, 'fx', 'vfx', fx, k, dmp, dt);
    spring(S, 'fy', 'vfy', fy, k, dmp, dt);
    S.z = cl(S.z, 1, 1 + CF.maxZ + .06);
    var z = S.z, pad = 36;
    var ownS = rawW2s(V, .5, ownY), oppS = rawW2s(V, .5, oppY), fs = rawW2s(V, S.fx, S.fy), ps = rawW2s(V, p[0], p[1]);
    var cx = fs[0], cy = fs[1], oppAtTop = oppS[1] < ownS[1];
    function mapY(sy) { return (sy - cy) * z + H / 2; }
    function mapX(sx) { return (sx - cx) * z + W / 2; }
    if (inOpp) {
      var ogy = mapY(oppS[1]);
      if (oppAtTop) { if (ogy < pad) cy -= (pad - ogy) / z; } else { if (ogy > H - pad) cy += (ogy - (H - pad)) / z; }
    } else {
      var ogy2 = mapY(ownS[1]);
      if (oppAtTop) { if (ogy2 > H - pad) cy += (ogy2 - (H - pad)) / z; } else { if (ogy2 < pad) cy -= (pad - ogy2) / z; }
    }
    var ppx = mapX(ps[0]), ppy = mapY(ps[1]);
    if (ppx < pad) cx -= (pad - ppx) / z; if (ppx > W - pad) cx += (ppx - (W - pad)) / z;
    if (ppy < pad) cy -= (pad - ppy) / z; if (ppy > H - pad) cy += (ppy - (H - pad)) / z;

    var a = rawS2w(V, 0, 0), bx = rawS2w(V, 1, 0), by = rawS2w(V, 0, -1), G = R.G;
    var o0 = G.localToWorld(L3(a[0], a[1], 5)), right = G.localToWorld(L3(bx[0], bx[1], 5)).sub(o0.clone()).normalize();
    var up = G.localToWorld(L3(by[0], by[1], 5)).sub(o0.clone()).normalize();
    cam.zoom = z;
    var dx = (cx - W / 2) / V.s, dy = (cy - H / 2) / V.s;
    cam.position.addScaledVector(right, dx).addScaledVector(up, -dy);

    var iceN = G.localToWorld(new THREE.Vector3(0, 1, 0)).sub(G.localToWorld(new THREE.Vector3(0, 0, 0))).normalize();
    var ice0 = G.localToWorld(L3(.5, 1, 0)), plane = new THREE.Plane().setFromNormalAndCoplanarPoint(iceN, ice0);
    var look = new THREE.Vector3(), ray = new THREE.Ray(cam.position.clone(), iceN.clone().negate());
    if (!ray.intersectPlane(plane, look)) look = G.localToWorld(L3(S.fx, S.fy, 0));
    var pW = G.localToWorld(L3(p[0], p[1], 0));
    var dir = pW.clone().sub(look); dir.sub(iceN.clone().multiplyScalar(dir.dot(iceN)));
    var tiltT = 0;
    if (dir.length() > 1e-4) {
      dir.normalize();
      tiltT = (CF.maxTilt * Math.PI / 180) * cl(closeK * .7 + (inOpp ? .25 : .15), 0, 1);
    }
    spring(S, 'tilt', 'vt', tiltT, k, dmp, dt);
    S.tilt = cl(S.tilt, 0, (CF.maxTilt + 1) * Math.PI / 180);
    if (S.tilt > 1e-4 && dir.lengthSq() > .25) {
      var axis = iceN.clone().cross(dir).normalize();
      if (axis.lengthSq() > .25) {
        var q = new THREE.Quaternion().setFromAxisAngle(axis, S.tilt);
        var rel = cam.position.clone().sub(look); rel.applyQuaternion(q);
        var up0 = cam.up.clone(); up0.applyQuaternion(q);
        cam.position.copy(look).add(rel); cam.up.copy(up0); cam.lookAt(look);
      }
    }
    cam.updateProjectionMatrix();
    V._cfOn = 1;
  }

  function hookCam() {
    hookView();
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._cf110) return; R3.prototype._cf110 = 1;
    var oRen = R3.prototype.render;
    if (oRen) R3.prototype.render = function (st, dt, opt) { this._liveSt = st; return oRen.apply(this, arguments); };
    var oSet = R3.prototype.setTop;
    if (oSet) R3.prototype.setTop = function (st, dt) {
      var V = this.V; if (V) V._cfBuild = 1;
      var cam = oSet.apply(this, arguments);
      if (V) V._cfBuild = 0;
      var live = st || this._liveSt || (root.BHP && BHP.sim) || (root.BHT && BHT.sim) || (root.PRAC && PRAC.sim);
      try { applyFollow(this, cam, live, dt); } catch (e) { if (!root.BH110err) { root.BH110err = 1; try { console.error('[v09110 cam]', e); } catch (e2) { } } }
      return cam;
    };
  }

  function camUI() {
    if (root.document.getElementById('bhCam')) return;
    var host = root.BHP || root.BHT; if (!(host && host.R3 && host.R3.phone)) return;
    var b = root.document.createElement('button');
    b.id = 'bhCam'; b.type = 'button';
    b.textContent = CF.on ? 'View: Soft Follow' : 'View: Locked';
    b.title = 'Locked keeps the ice fixed. Soft Follow gently pans, zooms, and tilts toward the action.';
    b.style.cssText = 'position:fixed;right:8px;top:36px;z-index:70;padding:6px 10px;border-radius:16px;border:1.5px solid #ffd24a99;background:#0b1530cc;color:#ffd24a;font:700 11px/1.2 system-ui,sans-serif;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;opacity:.9';
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); CF.set(!CF.on); }, true);
    root.document.body.appendChild(b);
  }

  /* gold equator grab-band on a loose puck (grows, glows, thickens; snaps back on grab) */
  var GRING = B.GRABRING = { on: !/[?&]grabring=0/.test(Q) };
  function hookGrabRing() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._gr110) return; R3.prototype._gr110 = 1;
    var oR = R3.prototype.render, THREE = root.THREE, PR = (B.PR || (B.GEO && B.GEO.PR) || .015);
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try {
        if (!THREE || !this.G || !this.puck) return r;
        var m = this._gr110m;
        if (!m) {
          m = this._gr110m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false }));
          m.visible = false; this.G.add(m);
        }
        var sim = (root.BHP && BHP.sim) || (root.BHT && BHT.sim) || (root.PRAC && PRAC.sim);
        var loose = GRING.on && st && st.c < 0 && !st.pg && !st.gone && this.puck.visible;
        if (!loose) {
          if (m.visible) { var pr0 = PR * 1.04; m.scale.set(pr0, .0026, pr0); m.position.copy(this.puck.position); m.material.opacity = 0; m.visible = false; }
          return r;
        }
        var rad = (sim && sim.grabRange) ? sim.grabRange() : .36, grow = Math.max(0, Math.min(1, (rad - .3) / .55));
        var band = PR * (1.06 + grow * (rad / Math.max(PR, .01) * .35));
        var thick = .0022 + grow * .007;
        m.visible = true; m.position.copy(this.puck.position);
        m.scale.set(band, thick, band);
        m.material.opacity = .45 + grow * .5;
        m.material.color.setHex(grow > .55 ? 0xfff0a8 : 0xffd24a);
      } catch (e) { }
      return r;
    };
  }

  /* two cheap lumps on the top-down frame, team colours, tracking the puck */
  var EL = B.EDGELUMP = { on: !/[?&]edgelump=0/.test(Q), sz: qn('edgelumpsz', 1) };
  if (/[?&]edgelump=0/.test(Q)) EL.on = 0;
  function hookEdgeLumps() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._el110) return; R3.prototype._el110 = 1;
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try {
        var show = EL.on && EL.sz > 0 && st && st.p && !st.pg && !(st.gone) && !(this.rep && !this.rep.goalSeq);
        if (this.rep && this.rep.goalSeq && this.rep.phase && this.rep.phase !== 'desc' && this.rep.phase !== 'back') show = false;
        if (!this._el) {
          var host = this.d || root.document.body, mk = function (id) {
            var e = root.document.createElement('div'); e.id = id;
            e.style.cssText = 'position:absolute;pointer-events:none;z-index:7;border-radius:50%;display:none;transform:translate(-50%,-50%);box-shadow:0 0 10px currentColor';
            host.appendChild(e); return e;
          };
          this._el = { side: mk('bhElSide'), top: mk('bhElTop') };
        }
        var a = this._el.side, b = this._el.top;
        if (!show) { a.style.display = b.style.display = 'none'; return r; }
        var V = this.V, p = st.p, L = B.L || 2, y = p[1], x = p[0];
        var scr = (V && V.w2s) ? V.w2s(x, y) : [root.innerWidth / 2, root.innerHeight / 2];
        var W = (this.cv && this.cv.clientWidth) || root.innerWidth, H = (this.cv && this.cv.clientHeight) || root.innerHeight;
        var ownTop = V && V.team ? 1 : 0;
        var nearL = x < .5, edgeX = nearL ? 0 : 1, dSide = nearL ? x : 1 - x, dTop = ownTop ? (y / L) : (1 - y / L);
        var kS = EL.sz * (0.55 + 0.85 * Math.max(0, 1 - dSide / .45));
        var kT = EL.sz * (0.55 + 0.85 * Math.max(0, 1 - dTop / .45));
        var colSide = nearL === !!(V && V.team) ? '#3aa8ff' : '#ff5a6e';
        var colTop = ownTop ? '#ff5a6e' : '#3aa8ff';
        var sy = Math.max(18, Math.min(H - 18, scr[1])), sx = Math.max(18, Math.min(W - 18, scr[0]));
        var sw = 22 + 34 * kS, sh = 14 + 18 * kS;
        a.style.display = 'block'; a.style.left = (nearL ? 8 : W - 8) + 'px'; a.style.top = sy + 'px';
        a.style.width = sh + 'px'; a.style.height = sw + 'px'; a.style.background = colSide; a.style.color = colSide; a.style.opacity = String(0.45 + 0.4 * Math.min(1, kS));
        var tw = 16 + 22 * kT, th = 12 + 16 * kT;
        b.style.display = 'block'; b.style.left = sx + 'px'; b.style.top = '8px';
        b.style.width = tw + 'px'; b.style.height = th + 'px'; b.style.background = colTop; b.style.color = colTop; b.style.opacity = String(0.45 + 0.4 * Math.min(1, kT));
      } catch (e) { }
      return r;
    };
  }

  /* goal replay: descent, rewind, snap, snap, slow, aftermath, fly-back */
  var RP = B.RPSEQ = {
    snapw: qn('rpsnapw', 1), snaps: qn('rpsnaps', .5), snapn: Math.max(1, qn('rpsnapn', 2) | 0),
    slowd: qn('rpslowd', 6), slows: qn('rpslows', .25), aft: qn('rpaft', 6),
    desc: qn('rpdesc', 1.25), rew: qn('rprew', .65), back: qn('rpback', .9)
  };
  function tGoalOf(F, team) {
    var L = B.L || 2, GY = B.GY || .128, line = team ? GY : L - GY, dir = team ? -1 : 1;
    for (var i = 1; i < F.length; i++) {
      var y0 = F[i - 1].p[1], y1 = F[i].p[1];
      if ((y0 - line) * (y1 - line) <= 0 && (y1 - y0) * dir >= 0) return F[i].t;
    }
    return F.length ? F[F.length - 1].t : 0;
  }
  function frAt(F, t) {
    if (!F || !F.length) return null;
    if (t <= F[0].t) return F[0];
    if (t >= F[F.length - 1].t) return F[F.length - 1];
    var i = 1; while (i < F.length && F[i].t < t) i++;
    return F[i - 1];
  }
  function showFr(fr, st) {
    return { p: fr.p, u: fr.u, o: fr.o, a: fr.a, c: fr.c, z: fr.z, gc: fr.gc, ft: fr.ft || null, sc: st.sc, sw: -1,
      fa: fr.fa, gm: fr.gm, gk: fr.gk, dn: fr.dn, kd: fr.kd, ln: fr.ln, gr: fr.gr, gsm: fr.gsm, hc: fr.hc, sht: fr.sht, fx: fr.fx, pv: fr.pv, to: fr.to, np: fr.np };
  }
  function camCapture(cam) {
    if (!cam || !root.THREE) return null;
    var d = new root.THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    return { p: cam.position.clone(), up: cam.up.clone(), look: cam.position.clone().add(d.multiplyScalar(.8)) };
  }
  function camApply(cam, a, b, k) {
    if (!a || !b) return;
    k = k < 0 ? 0 : k > 1 ? 1 : k; k = k * k * (3 - 2 * k);
    cam.position.lerpVectors(a.p, b.p, k);
    cam.up.copy(a.up).lerp(b.up, k).normalize();
    cam.lookAt(a.look.clone().lerp(b.look, k));
    cam.updateProjectionMatrix();
  }
  function hookGoalSeq() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._gs110) return; R3.prototype._gs110 = 1;
    var THREE = root.THREE, L = B.L || 2, GY = B.GY || .128;
    function icons(R) {
      if (R._gsIco) return R._gsIco;
      var d = R.d || root.document.body;
      var rew = root.document.createElement('div'); rew.className = 'b3rew';
      rew.textContent = '\u23EA'; rew.style.cssText = 'position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);z-index:8;color:#fff;opacity:0;pointer-events:none;font:700 18vmin/1 system-ui;text-shadow:0 0 22px #000,0 0 6px #000';
      var play = root.document.createElement('div'); play.className = 'b3play';
      play.textContent = '\u25B6'; play.style.cssText = 'position:absolute;left:50%;top:3.2vh;transform:translateX(-50%);z-index:8;color:#fff;opacity:0;pointer-events:none;font:700 6.5vmin/1 system-ui;text-shadow:0 0 12px #000;background:#0007;padding:.2em .5em;border-radius:.4em';
      d.appendChild(rew); d.appendChild(play); R._gsIco = { rew: rew, play: play }; return R._gsIco;
    }
    function setIco(R, which) {
      var I = icons(R); I.rew.style.opacity = which === 'rew' ? '1' : '0'; I.play.style.opacity = which === 'play' ? '1' : '0';
    }
    R3.prototype.beginGoalFlyback = function () {
      var GS = this.rep; if (!GS || !GS.goalSeq || GS.phase === 'back') return;
      GS.phase = 'back'; GS.t = 0; GS.from = this._gsLast || null; setIco(this, 0);
      var ban = this.d && this.d.querySelector('.b3ban'), fl = this.d && this.d.querySelector('.b3flash'), rp = this.d && this.d.querySelector('.b3rep');
      if (ban) ban.style.opacity = 0; if (fl) fl.style.opacity = 0; if (rp) rp.style.opacity = 0;
    };
    R3.prototype.startGoalSeq = function (team) {
      var nl = this.nets && this.nets[team] && this.nets[team].userData.light; if (nl) { nl.t = 4.5; nl.rep = true; }
      if (this.resetGkReplay) this.resetGkReplay();
      var F = (this.hist || []).slice();
      while (F.length > 2 && Math.hypot(F[F.length - 1].p[0] - .5, F[F.length - 1].p[1] - L / 2) < .02) F.pop();
      if (F.length < 4) return;
      var ban = this.d && this.d.querySelector('.b3ban');
      if (ban) { ban.textContent = 'GOAL!'; ban.style.fontSize = ''; ban.style.color = team ? '#3aa8ff' : '#ff5a6e'; ban.style.opacity = '1'; }
      icons(this);
      this.rep = { goalSeq: 1, rec: 1, team: team, F: F, t: 0, phase: 'desc', tG: tGoalOf(F, team), tStart: this.clock,
        gy: team ? L - GY : GY, dir: team ? 1 : -1, need: .75, kind: 'top' };
    };
    var oGoal = R3.prototype.goal;
    R3.prototype.goal = function (team) { this.startGoalSeq(team); };
    var oSkip = R3.prototype.skipCinema;
    R3.prototype.skipCinema = function () {
      if (this.rep && this.rep.goalSeq && this.rep.phase !== 'back') { this.beginGoalFlyback(); return true; }
      return oSkip ? oSkip.apply(this, arguments) : false;
    };
    var oHold = B.REPHOLD;
    B.REPHOLD = function () {
      var r = B._r3;
      if (r && r.rep && r.rep.goalSeq) { var n = (root.performance && performance.now()) || 0; r._hS = r._hS || n; return n - r._hS < 45000; }
      return oHold ? oHold() : false;
    };
    R3.prototype.advanceGoalSeq = function (st, dt) {
      var GS = this.rep; if (!GS || !GS.goalSeq) return;
      dt = dt || .016; GS.t += dt;
      if (GS.rec && this.hist && this.hist.length) GS.F = this.hist.slice();
      var F = GS.F, tG = GS.tG, w = RP.snapw, half = w / 2, ico = '0', flash = this.d && this.d.querySelector('.b3flash'), ban = this.d && this.d.querySelector('.b3ban');
      var tA = tG - half, tB = tG + half, slowWin = RP.slowd * RP.slows, tS0 = tG - slowWin / 2, tS1 = tG + slowWin / 2;
      var kinds = ['top', 'side', 'net'];
      function lastT() { return F.length ? F[F.length - 1].t : tG; }
      if (GS.phase === 'desc') {
        ico = 0; if (ban) { ban.style.opacity = String(Math.max(0, 1 - GS.t / Math.max(.4, RP.desc))); }
        if (Math.random() < dt * 8) { var gy = GS.team ? GY : L - GY; this.emit && this.emit(.2 + Math.random() * .6, gy + (GS.team ? 1 : -1) * (.1 + Math.random() * .4), .15, 50, GS.team ? 0x9fd4ff : 0xffb3be, .5, 1.2, 1); }
        this._gsK = Math.min(1, GS.t / Math.max(.15, this.phone ? RP.desc * .85 : RP.desc));
        this._gsKind = 'top'; this._gsCut = 1;
        var frD = frAt(F, Math.min(lastT(), tG));
        this._gsShow = frD && st ? showFr(frD, st) : null;
        this._gsLerp = this._gsK * (this.phone ? .72 : 1);
        if (GS.t >= Math.max(RP.desc, GS.need) && lastT() >= tG + GS.need - .05) { GS.phase = 'rew'; GS.t = 0; GS.tRew0 = lastT(); GS.tRew1 = Math.max(F[0].t, tA - .12); }
      } else if (GS.phase === 'rew') {
        ico = 'rew';
        var u = Math.min(1, GS.t / Math.max(.15, RP.rew)), tt = GS.tRew0 + (GS.tRew1 - GS.tRew0) * u + (Math.random() - .5) * .025 * (1 - u);
        var fr = frAt(F, tt); this._gsShow = fr && st ? showFr(fr, st) : null; this._gsKind = 'top'; this._gsLerp = this.phone ? .72 : 1; this._gsCut = 0;
        if (u >= 1) { GS.phase = 'snap1'; GS.t = 0; if (flash) { flash.style.opacity = .7; } }
      } else if (GS.phase === 'snap1' || GS.phase === 'snap2') {
        ico = GS.phase === 'snap1' ? 'play' : 0;
        if (flash && flash.style.opacity > 0) flash.style.opacity = String(Math.max(0, parseFloat(flash.style.opacity) - dt * 4));
        var dur = w / Math.max(.05, RP.snaps), u2 = Math.min(1, GS.t / dur), tt2 = tA + (tB - tA) * u2;
        var fr2 = frAt(F, tt2); this._gsShow = fr2 && st ? showFr(fr2, st) : null;
        this._gsKind = GS.phase === 'snap1' ? kinds[0] : kinds[1]; this._gsLerp = 1; this._gsCut = (GS.t < dt * 2) ? 1 : 0;
        if (u2 >= 1) {
          if (GS.phase === 'snap1' && RP.snapn >= 2) { GS.phase = 'snap2'; GS.t = 0; if (flash) flash.style.opacity = .85; }
          else { GS.phase = 'slow'; GS.t = 0; }
        }
      } else if (GS.phase === 'slow') {
        ico = 0;
        var durS = RP.slowd, u3 = Math.min(1, GS.t / durS), tt3 = tS0 + (tS1 - tS0) * u3;
        var fr3 = frAt(F, tt3); this._gsShow = fr3 && st ? showFr(fr3, st) : (st && lastT() < tS1 ? st : (frAt(F, lastT()) && showFr(frAt(F, lastT()), st)));
        this._gsKind = 'net'; this._gsLerp = 1; this._gsCut = 0;
        if (u3 >= 1) { GS.phase = 'aft'; GS.t = 0; }
      } else if (GS.phase === 'aft') {
        ico = 0; this._gsShow = st; this._gsKind = 'cine'; this._gsLerp = 1; this._gsCut = 0;
        if (GS.t >= RP.aft) this.beginGoalFlyback();
      } else if (GS.phase === 'back') {
        ico = 0; this._gsShow = st; this._gsKind = 'back'; this._gsLerp = Math.min(1, GS.t / Math.max(.15, RP.back)); this._gsCut = 0;
        if (this._gsLerp >= 1) {
          this.rep = null; setIco(this, 0); this._gsCam = null; this._gsShow = null;
          var sim = (root.BHP && BHP.sim) || (root.BHT && BHT.sim);
          if (sim && sim.pg && sim.pause > 1.05) sim.pause = 1.05;
        }
      }
      setIco(this, ico);
      var rp = this.d && this.d.querySelector('.b3rep');
      if (rp) rp.style.opacity = (GS.phase === 'snap1' || GS.phase === 'snap2' || GS.phase === 'slow') ? '1' : '0';
    };
    function hookGl(R) {
      if (R._gsHooked || !R.gl || !R.gl.render) return; R._gsHooked = 1;
      var og = R.gl.render.bind(R.gl), me = R;
      R.gl.render = function (sc, c) {
        try {
          var GS = me.rep && me.rep.goalSeq ? me.rep : null;
          if (GS && GS.phase === 'desc' && !GS.topCam && c) GS.topCam = camCapture(c);
          if (GS && GS.phase === 'back' && me._gsLerp != null) {
            if (!GS.from && me.persp) GS.from = camCapture(me.persp);
            var tgt = camCapture(c);
            if (GS.from && tgt) { camApply(me.persp, GS.from, tgt, me._gsLerp); if (me._gsLerp < .999) c = me.persp; }
          } else if (me._gsShow || (GS && GS.phase && GS.phase !== 'back')) {
            var fr = me._gsShow, kind = me._gsKind || 'top';
            if (fr && me.place) me.place(fr);
            if (GS && me.shot && me.persp && fr && kind !== 'back' && kind !== 'cine') {
              me.persp.aspect = (me.cv.clientWidth || 1) / (me.cv.clientHeight || 1); me.persp.updateProjectionMatrix();
              if (me.phone && me.phoneMir) me.phoneMir(1);
              me.shot(kind, { p: fr.p, z: fr.z || 0 }, GS, .016, me._gsCut);
              var want = camCapture(me.persp);
              if (GS.phase === 'desc' && GS.topCam && want) {
                var k = me._gsLerp || 0; camApply(me.persp, GS.topCam, want, k); 
              }
              c = me.persp; me._gsLast = camCapture(c);
            } else if (kind === 'cine' && me.persp && fr && GS) {
              var W = me.cv.clientWidth, H = me.cv.clientHeight, P3 = function (x, y, h) { return me.G.localToWorld(new THREE.Vector3(y, h || 0, x)); };
              me.persp.aspect = W / H; me.persp.fov = 46; me.persp.updateProjectionMatrix();
              if (me.phone && me.phoneMir) me.phoneMir(1);
              var ang = (GS.t || 0) * .28, gy = GS.gy, dir = GS.dir, px = fr.p[0], py = fr.p[1];
              me.persp.position.copy(P3(.5 + Math.cos(ang) * .38, gy - dir * .32, me.phone ? .28 : .16));
              me.persp.up.set(0, 1, 0); me.persp.lookAt(P3(px * .45 + .5 * .55, py * .45 + gy * .55, .02));
              c = me.persp; me._gsLast = camCapture(c);
            }
          }
        } catch (e) { if (!me._gsErr) { me._gsErr = 1; try { console.error('[v09110 goalseq]', e); } catch (e2) { } } }
        return og(sc, c);
      };
    }
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      hookGl(this);
      if (this.rep && this.rep.goalSeq) this.advanceGoalSeq(st, dt);
      var held = (this.rep && this.rep.goalSeq) ? this.rep : null;
      if (held) this.rep = null;
      var r = oRen.apply(this, arguments);
      if (held && !this.rep) this.rep = held;
      return r;
    };
  }

  function boot() { pf110(); hookCam(); hookGrabRing(); hookEdgeLumps(); hookGoalSeq(); if (root.document.body) camUI(); }
  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', boot); else boot();
  setTimeout(function () { hookCam(); hookGrabRing(); hookEdgeLumps(); hookGoalSeq(); camUI(); }, 400);
  setTimeout(function () { hookCam(); hookGrabRing(); hookEdgeLumps(); hookGoalSeq(); camUI(); }, 1200);
})(window);
