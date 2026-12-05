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

  /* faint growing grab-range ring on a loose puck (one mesh, scale/opacity only) */
  var GRING = B.GRABRING = { on: !/[?&]grabring=0/.test(Q) };
  function hookGrabRing() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._gr110) return; R3.prototype._gr110 = 1;
    var oR = R3.prototype.render, THREE = root.THREE;
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try {
        if (!THREE || !this.G) return r;
        var m = this._gr110m;
        if (!m) {
          m = this._gr110m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48), new THREE.MeshBasicMaterial({ color: 0xd8ecff, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide }));
          m.rotation.x = -Math.PI / 2; m.position.y = .0035; m.visible = false; this.G.add(m);
        }
        var sim = (root.BHP && BHP.sim) || (root.BHT && BHT.sim) || (root.PRAC && PRAC.sim);
        var on = GRING.on && st && st.c < 0 && !st.pg && !st.gone && this.puck && this.puck.visible;
        if (!on) { m.visible = false; return r; }
        var rad = (sim && sim.grabRange) ? sim.grabRange() : .36;
        if (!(rad > .04)) { m.visible = false; return r; }
        var p = st.p, grow = Math.max(0, Math.min(1, (rad - .3) / .6));
        m.visible = true; m.position.set(p[1], .0035, p[0]); m.scale.set(rad, rad, 1);
        m.material.opacity = .12 + grow * .14;
      } catch (e) { }
      return r;
    };
  }

  function boot() { pf110(); hookCam(); hookGrabRing(); if (root.document.body) camUI(); }

  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', boot); else boot();
  setTimeout(function () { hookCam(); hookGrabRing(); camUI(); }, 400);
  setTimeout(function () { hookCam(); hookGrabRing(); camUI(); }, 1200);
})(window);
