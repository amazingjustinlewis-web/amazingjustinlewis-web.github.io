/* v0.9.117: puck-focus OFF by default (vignette only with ?pf=1); Soft Follow (?cam=follow, bhcam110);
   gold equator grab-band; possession board-line bulges; guarded goal replay package;
   wider human centre carry. Follow remains a damped pan / zoom / slight tilt (transforms only). */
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
    var D = root.BH106, PF = D && D.pf;
    var on = /[?&]pf=1(?:&|$)/.test(Q);
    if (PF) {
      if (!on) { PF.dark = 0; PF.blur = 0; }
      else {
        PF.dark = 1; PF.blur = 1;
        if (!PF.size) PF.size = 'closish';
        if (qs('pfsize')) PF.size = qs('pfsize');
        if (qnPresent('pfdark')) PF.dark = +qs('pfdark') ? 1 : 0;
        if (qnPresent('pfblur')) PF.blur = +qs('pfblur') ? 1 : 0;
        if (qnPresent('pfstr')) PF.str = qn('pfstr', PF.str);
      }
    }
    function hide() {
      ['pfD', 'pfB'].forEach(function (id) {
        var e = root.document.getElementById(id); if (!e) return;
        if (!on) { e.style.display = 'none'; e.style.pointerEvents = 'none'; e.style.opacity = '0'; }
      });
      if (!on) {
        ['pfBtn', 'pfPan'].forEach(function (id) {
          var e = root.document.getElementById(id); if (e) e.style.display = 'none';
        });
      }
    }
    hide();
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', hide);
    setTimeout(hide, 200); setTimeout(hide, 800); setTimeout(hide, 2000);
    var R = root.Bubble3D; if (!R || !R.prototype || R.prototype._pf111) return; R.prototype._pf111 = 1;
    var oR = R.prototype.render;
    R.prototype.render = function () {
      var r = oR.apply(this, arguments);
      try { hide(); } catch (e) { }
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
    if (!R.phone || !CF.on || R.rep || R._gsRun || !st || !st.p || !THREE || (R.az > 1.08)) { V._cfOn = 0; CF.st = null; return; }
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
      try { applyFollow(this, cam, live, dt); } catch (e) { if (!root.BH110err) { root.BH110err = 1; try { console.error('[v09117 cam]', e); } catch (e2) { } } }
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

  /* subtle elongated bulges on the existing possession board-top glow */
  var EL = B.EDGELUMP = { on: !/[?&]edgelump=0/.test(Q), sz: qn('edgelumpsz', 1) };
  if (/[?&]edgelump=0/.test(Q)) EL.on = 0;
  function hookEdgeLumps() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._el111) return; R3.prototype._el111 = 1;
    ['bhElSide', 'bhElTop'].forEach(function (id) { var e = root.document.getElementById(id); if (e) { e.style.display = 'none'; e.style.pointerEvents = 'none'; } });
    var oFx = R3.prototype.possFx;
    if (!oFx) return;
    R3.prototype.possFx = function (st, dt) {
      var r = oFx.apply(this, arguments);
      try {
        var THREE = root.THREE, P = this.pB, G = this.G;
        if (!THREE || !G) return r;
        if (!this._elB) {
          var geo = new THREE.SphereGeometry(1, 12, 8);
          var mk = function () {
            var mat = new THREE.MeshBasicMaterial({ color: 0xff5a6e, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
            var m = new THREE.Mesh(geo, mat); m.visible = false; G.add(m); return m;
          };
          this._elB = { L: mk(), R: mk(), T: mk() };
        }
        var lumps = this._elB;
        var show = EL.on && EL.sz > 0 && st && st.p && P && P.a > .04;
        if (this.rep && this.rep.goalSeq && this.rep.phase && this.rep.phase !== 'desc' && this.rep.phase !== 'aft' && this.rep.phase !== 'back') show = false;
        if (this.rep && !this.rep.goalSeq) show = false;
        if (!show) { lumps.L.visible = lumps.R.visible = lumps.T.visible = false; return r; }
        var pad = .015, h = .074, L = B.L || 2;
        var x = Math.max(0, Math.min(1, st.p[0])), y = Math.max(0, Math.min(L, st.p[1]));
        var sz = Math.max(.15, EL.sz), along = .055 * sz, fat = .0075 * sz, tall = .009 * sz;
        var col = P.col, op = Math.max(0, Math.min(.7, ((P.line && P.line.material && P.line.material.opacity) || P.a || 0) * .85));
        function place(m, rx, ry, axis) {
          m.visible = true;
          m.position.set(ry, h, rx);
          m.scale.set(axis === 'y' ? along : fat, tall, axis === 'x' ? along : fat);
          m.material.color.copy(col); m.material.opacity = op;
        }
        place(lumps.L, -pad, y, 'y');
        place(lumps.R, 1 + pad, y, 'y');
        var farY = (this.V && this.V.team) ? -pad : L + pad;
        place(lumps.T, x, farY, 'x');
      } catch (e) { }
      return r;
    };
  }

  /* goal replay: descent, rewind, snap, snap, slow, aftermath, fly-back */
  var RP = B.RPSEQ = {
    // v0.9.117: rp1len/rp2len = game seconds at rp1spd/rp2spd; rp3len = ON-SCREEN seconds of the quarter-speed snippet (game window = rp3len * rp3spd)
    rp1len: qn('rp1len', 3), rp1spd: qn('rp1spd', .5), rp2len: qn('rp2len', 3), rp2spd: qn('rp2spd', .5), rp3len: qn('rp3len', 6), rp3spd: qn('rp3spd', .25),
    aft: qn('rpaft', 6), aftramp: qn('rpaftramp', 2.5), desc: qn('rpdesc', 3), rew: qn('rprew', 1), back: qn('rpback', .9),
    descp: qn('rpdescp', 42), desch: qn('rpdesch', .26),      // first replay camera: pitch below horizontal (deg) and height above the ice
    orb: qn('rporb', 1), pinch: qn('rppinch', 1), skipd: qn('rpskipd', .9)
  };
  function tGoalOf(F, team) {
    if (!F || !F.length) return 0;
    var L = B.L || 2, GY = B.GY || .128, line = team ? GY : L - GY, dir = team ? -1 : 1;
    for (var i = 1; i < F.length; i++) {
      var a = F[i - 1], b = F[i];
      if (!a || !a.p || !b || !b.p) continue;
      var y0 = a.p[1], y1 = b.p[1];
      if ((y0 - line) * (y1 - line) <= 0 && (y1 - y0) * dir >= 0) return b.t;
    }
    var last = F[F.length - 1];
    return last && last.t != null ? last.t : 0;
  }
  function frAt(F, t) {
    if (!F || !F.length) return null;
    if (!F[0] || F[0].t == null) return F[0] || null;
    if (t <= F[0].t) return F[0];
    var last = F[F.length - 1];
    if (last && last.t != null && t >= last.t) return last;
    var i = 1; while (i < F.length && F[i] && F[i].t < t) i++;
    return F[i - 1] || last || null;
  }
  function showFr(fr, st) {
    if (!fr || !fr.p) return st || null;
    return { p: fr.p, u: fr.u || (st && st.u), o: fr.o || (st && st.o), a: fr.a, c: fr.c, z: fr.z || 0, gc: fr.gc, ft: fr.ft || null, sc: st && st.sc, sw: -1,
      fa: fr.fa || (st && st.fa), gm: fr.gm, gk: fr.gk, dn: fr.dn, kd: fr.kd, ln: fr.ln, gr: fr.gr, gsm: fr.gsm, hc: fr.hc, sht: fr.sht, fx: fr.fx, pv: fr.pv, to: fr.to, np: fr.np };
  }
  B._ovh = { frAt: frAt, showFr: showFr, tGoalOf: tGoalOf, camCapture: camCapture };   // v0.9.122 overlay helpers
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
      var pau = root.document.createElement('div'); pau.className = 'b3pause';
      pau.textContent = '\u23F8'; pau.style.cssText = 'position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);z-index:8;color:#fff;opacity:0;pointer-events:none;font:700 14vmin/1 system-ui;text-shadow:0 0 22px #000,0 0 6px #000;transition:opacity .25s';
      if (!root.document.getElementById('b3popcss')) { var cs = root.document.createElement('style'); cs.id = 'b3popcss'; cs.textContent = '@keyframes b3pop{0%{transform:translate(-50%,-50%) scale(.2);opacity:0}60%{transform:translate(-50%,-50%) scale(1.25);opacity:1}100%{transform:translate(-50%,-50%) scale(1);opacity:1}}'; root.document.head.appendChild(cs); }
      d.appendChild(rew); d.appendChild(play); d.appendChild(pau); R._gsIco = { rew: rew, play: play, pau: pau }; return R._gsIco;
    }
    function setIco(R, which) {
      var I = icons(R); I.pau.style.opacity = which === 'pause' ? '1' : '0';
      if (which === 'rew' && R._gsPop) { R._gsPop = 0; I.rew.style.animation = 'none'; void I.rew.offsetWidth; I.rew.style.animation = 'b3pop .5s ease-out forwards'; }
      else if (which === 'play' && R._gsPop) { R._gsPop = 0; }
      I.rew.style.opacity = which === 'rew' ? '1' : '0'; if (which !== 'rew') I.rew.style.animation = ''; I.play.style.opacity = which === 'play' ? '1' : '0';
    }
    // ---- orbit / pinch / Skip (v0.9.117): a full-screen layer only while the goal package runs; tap does nothing
    function ctrls(R) {
      if (R._gsCtl) return R._gsCtl; var D = root.document, ov = D.createElement('div'), sk = D.createElement('button');
      ov.className = 'b3rin'; ov.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:55;touch-action:none;display:none;background:transparent;-webkit-tap-highlight-color:transparent';
      sk.className = 'b3skip'; sk.type = 'button'; sk.textContent = 'Skip \u25B8\u25B8'; sk.style.cssText = 'position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);z-index:75;padding:7px 18px;border-radius:18px;border:1.5px solid #ffffffaa;background:#0b1530d9;color:#fff;font:700 13px/1.2 system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .35s;cursor:pointer';
      D.body.appendChild(ov); D.body.appendChild(sk);
      var C = R._gsCtl = { ov: ov, sk: sk, ptr: {}, n: 0, last: null, pd: 0 };
      function xy(e) { var q = R.V && R.V.unrot ? R.V.unrot(e.clientX, e.clientY) : [e.clientX, e.clientY]; return q; }
      function rp() { return R._gsRun || R.rep; }
      ov.addEventListener('pointerdown', function (e) { var GS = rp(); if (!GS || !GS.goalSeq) return; e.preventDefault(); try { ov.setPointerCapture(e.pointerId); } catch (x) { } C.ptr[e.pointerId] = xy(e); C.n = Object.keys(C.ptr).length; C.pd = 0; if (C.n === 2) { var a = Object.keys(C.ptr).map(function (k) { return C.ptr[k]; }); C.pd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); } GS.orb = GS.orb || { yaw: 0, pitch: 0, zoom: 1 }; });
      ov.addEventListener('pointermove', function (e) { var GS = rp(); if (!GS || !GS.goalSeq || !C.ptr[e.pointerId]) return; e.preventDefault(); var o = GS.orb = GS.orb || { yaw: 0, pitch: 0, zoom: 1 }, q = xy(e), pv = C.ptr[e.pointerId], W = Math.min(R.cv.clientWidth || 400, R.cv.clientHeight || 400) || 400; C.ptr[e.pointerId] = q;
        if (C.n >= 2) { var a = Object.keys(C.ptr).map(function (k) { return C.ptr[k]; }), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (C.pd > 8 && d > 8) { o.zoom = Math.max(.5, Math.min(2.6, o.zoom * Math.pow(d / C.pd, RP.pinch))); } C.pd = d; }
        else { o.yaw = Math.max(-1.7, Math.min(1.7, o.yaw - (q[0] - pv[0]) / W * 3.4 * RP.orb)); o.pitch = Math.max(-.55, Math.min(.7, o.pitch + (q[1] - pv[1]) / W * 1.8 * RP.orb)); }
        R._gsOrbN = (R._gsOrbN || 0) + 1; });
      function up(e) { delete C.ptr[e.pointerId]; C.n = Object.keys(C.ptr).length; C.pd = 0; }
      ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up);
      sk.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); if (R.rep && R.rep.goalSeq) R.beginGoalFlyback(); });
      sk.addEventListener('click', function (e) { e.stopPropagation(); if (R.rep && R.rep.goalSeq) R.beginGoalFlyback(); });
      return C;
    }
    function ctrlsShow(R, GS) { var C = ctrls(R); if (C.ov.style.display !== 'block') { C.ov.style.display = 'block'; C.t0 = GS.t || 0; C.ptr = {}; C.n = 0; }
      var on = GS.phase !== 'back' && (GS.t > RP.skipd || GS.phase !== 'desc'); C.sk.style.opacity = on ? '1' : '0'; C.sk.style.pointerEvents = on ? 'auto' : 'none'; C.ov.style.pointerEvents = GS.phase === 'back' ? 'none' : 'auto'; }
    function ctrlsHide(R) { var C = R._gsCtl; if (!C) return; C.ov.style.display = 'none'; C.sk.style.opacity = '0'; C.sk.style.pointerEvents = 'none'; C.ptr = {}; C.n = 0; }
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
      while (F.length > 2) {
        var last = F[F.length - 1];
        if (!last || !last.p) { F.pop(); continue; }
        if (Math.hypot(last.p[0] - .5, last.p[1] - L / 2) < .02) { F.pop(); continue; }
        break;
      }
      var usable = 0, i;
      for (i = 0; i < F.length; i++) if (F[i] && F[i].p) usable++;
      var ban = this.d && this.d.querySelector('.b3ban');
      if (ban) { ban.textContent = 'GOAL!'; ban.style.fontSize = ''; ban.style.color = team ? '#3aa8ff' : '#ff5a6e'; ban.style.opacity = '1'; }
      if (usable < 4) return;
      icons(this);
      this.rep = { goalSeq: 1, rec: 1, team: team, F: F, t: 0, phase: 'desc', tG: tGoalOf(F, team), tStart: this.clock,
        gy: team ? L - GY : GY, dir: team ? 1 : -1, need: .75, kind: 'top', wait: 99 };
    };
    var oGoal = R3.prototype.goal;
    R3.prototype.goal = function (team) { this._pendingGoal = team; };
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
      var F = GS.F;
      if (!F || !F.length) { this.beginGoalFlyback(); return; }
      var tG = GS.tG != null ? GS.tG : 0, ico = '0', flash = this.d && this.d.querySelector('.b3flash'), ban = this.d && this.d.querySelector('.b3ban');
      var snap2 = GS.phase === 'snap2', wLen = snap2 ? RP.rp2len : RP.rp1len, wSpd = Math.max(.05, snap2 ? RP.rp2spd : RP.rp1spd);
      var tA1 = tG - RP.rp1len * .7, tA = tG - wLen * .7, tB = tA + wLen, slowWin = RP.rp3len * RP.rp3spd, tS0 = tG - slowWin * .62, tS1 = tS0 + slowWin;
      var kinds = ['top', 'side', 'net'];
      function lastT() { var last = F[F.length - 1]; return last && last.t != null ? last.t : tG; }
      if (GS.phase === 'desc') {
        ico = GS.t < Math.max(.5, RP.desc * .6) ? 'pause' : 0; if (ban) { ban.style.opacity = String(Math.max(0, 1 - GS.t / Math.max(.4, RP.desc * .4))); }
        if (Math.random() < dt * 8) { var gy = GS.team ? GY : L - GY; this.emit && this.emit(.2 + Math.random() * .6, gy + (GS.team ? 1 : -1) * (.1 + Math.random() * .4), .15, 50, GS.team ? 0x9fd4ff : 0xffb3be, .5, 1.2, 1); }
        this._gsK = Math.min(1, GS.t / Math.max(.15, RP.desc));
        this._gsKind = 'top'; this._gsCut = 1;
        var frD = frAt(F, Math.min(lastT(), tG));
        this._gsShow = frD && st ? showFr(frD, st) : null;
        this._gsLerp = this._gsK;
        if (GS.t >= Math.max(RP.desc, GS.need) && lastT() >= tG + GS.need - .05) { GS.phase = 'rew'; GS.t = 0; GS.rec = 0; GS.F = F.slice(); GS.tRew0 = lastT(); GS.tRew1 = Math.max(F[0].t, tA1 - .12); GS.orb = null; this._gsPop = 1; }
      } else if (GS.phase === 'rew') {
        ico = 'rew';
        var u = Math.min(1, GS.t / Math.max(.15, RP.rew)), tt = GS.tRew0 + (GS.tRew1 - GS.tRew0) * u + (Math.random() - .5) * .025 * (1 - u);
        var fr = frAt(F, tt); this._gsShow = fr && st ? showFr(fr, st) : null; this._gsKind = 'top'; this._gsLerp = 1; this._gsCut = 0;
        if (u >= 1) { GS.phase = 'snap1'; GS.t = 0; GS.orb = null; if (flash) { flash.style.opacity = .7; } }
      } else if (GS.phase === 'snap1' || GS.phase === 'snap2') {
        ico = GS.phase === 'snap1' ? 'play' : 0;
        if (flash && flash.style.opacity > 0) flash.style.opacity = String(Math.max(0, parseFloat(flash.style.opacity) - dt * 4));
        var dur = wLen / wSpd, u2 = Math.min(1, GS.t / dur), tt2 = tA + (tB - tA) * u2;
        B.REPSLOW = wSpd; var fr2 = frAt(F, tt2); this._gsShow = fr2 && st ? showFr(fr2, st) : null;
        this._gsKind = GS.phase === 'snap1' ? kinds[0] : kinds[1]; this._gsLerp = 1; this._gsCut = (GS.t < dt * 2) ? 1 : 0;
        if (u2 >= 1) {
          if (GS.phase === 'snap1') { GS.phase = 'snap2'; GS.t = 0; GS.orb = null; if (flash) flash.style.opacity = .85; }
          else { GS.phase = 'slow'; GS.t = 0; GS.orb = null; this._gsPop = 1; }
        }
      } else if (GS.phase === 'slow') {
        ico = 0; B.REPSLOW = RP.rp3spd;
        var durS = Math.max(.5, RP.rp3len), u3 = Math.min(1, GS.t / durS), tt3 = tS0 + (tS1 - tS0) * u3;
        var fr3 = frAt(F, tt3); this._gsShow = fr3 && st ? showFr(fr3, st) : (st && lastT() < tS1 ? st : (frAt(F, lastT()) && showFr(frAt(F, lastT()), st)));
        this._gsKind = 'net'; this._gsLerp = 1; this._gsCut = 0;
        if (u3 >= 1) { GS.phase = 'aft'; GS.t = 0; GS.orb = null; }
      } else if (GS.phase === 'aft') {
        ico = 0; this._gsShow = st; this._gsKind = 'cine'; this._gsLerp = 1; this._gsCut = 0;
        B.REPSLOW = .25 + .75 * Math.min(1, GS.t / Math.max(.2, RP.aftramp)); if (B.REPSLOW > .999) B.REPSLOW = null;   // slow motion eases into normal speed
        if (GS.t >= RP.aft) this.beginGoalFlyback();
      } else if (GS.phase === 'back') {
        ico = 0; this._gsShow = st; this._gsKind = 'back'; this._gsLerp = Math.min(1, GS.t / Math.max(.15, RP.back)); this._gsCut = 0;
        if (this._gsLerp >= 1) {
          this.rep = null; this._gsRun = null; B.REPSLOW = null; setIco(this, 0); this._gsCam = null; this._gsShow = null; ctrlsHide(this);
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
          var GS = (me._gsRun && me._gsRun.goalSeq) ? me._gsRun : (me.rep && me.rep.goalSeq ? me.rep : null);
          if (GS && GS.phase === 'desc' && !GS.topCam && c) GS.topCam = camCapture(c);
          if (GS && GS.phase === 'back' && me._gsLerp != null) {
            if (!GS.from && me.persp) GS.from = camCapture(me.persp);
            var tgt = camCapture(c);
            if (GS.from && tgt) { camApply(me.persp, GS.from, tgt, me._gsLerp); if (me._gsLerp < .999) c = me.persp; }
          } else if (me._gsShow || (GS && GS.phase && GS.phase !== 'back')) {
            var fr = me._gsShow, kind = me._gsKind || 'top';
            if (fr && fr.p && me.place) { try { me.place(fr); } catch (ePl) { } }
            if (GS && me.shot && me.persp && fr && fr.p && kind !== 'back' && kind !== 'cine') {
              me.persp.aspect = (me.cv.clientWidth || 1) / (me.cv.clientHeight || 1); me.persp.updateProjectionMatrix();
              if (me.phone && me.phoneMir) me.phoneMir(1);
              try { me.shot(kind, { p: fr.p, z: fr.z || 0 }, GS, .016, me._gsCut); } catch (eSh) { }
              var want = camCapture(me.persp);
              if (GS.phase === 'desc' && GS.topCam && want) {
                var k = me._gsLerp || 0; camApply(me.persp, GS.topCam, want, k); 
              }
              c = me.persp; me._gsLast = camCapture(c);
            } else if (kind === 'cine' && me.persp && fr && fr.p && GS) {
              var W = me.cv.clientWidth, H = me.cv.clientHeight, P3 = function (x, y, h) { return me.G.localToWorld(new THREE.Vector3(y, h || 0, x)); };
              me.persp.aspect = W / H; me.persp.fov = 46; me.persp.updateProjectionMatrix();
              if (me.phone && me.phoneMir) me.phoneMir(1);
              var ang = (GS.t || 0) * .28, gy = GS.gy, dir = GS.dir, px = fr.p[0], py = fr.p[1];
              var arcE = (1 - Math.cos((GS.t || 0) * .45)) / 2; me.persp.position.copy(P3(.5 + Math.cos(ang) * (.38 - .08 * Math.sin((GS.t || 0) * .5)), gy - dir * .32, (me.phone ? .17 : .1) + (me.phone ? .16 : .12) * arcE));
              me.persp.up.set(0, 1, 0); me.persp.lookAt(P3(px * .45 + .5 * .55, py * .45 + gy * .55, .02));
              c = me.persp; me._gsLast = camCapture(c);
            }
          }
          if (GS && GS.orb && GS.phase !== 'back' && c === me.persp && me._gsShow && me._gsShow.p && THREE) {   // orbit / pinch around the current replay focus (relative to the playing shot)
            var ob = GS.orb, fp = me._gsShow, Fw = me.G.localToWorld(new THREE.Vector3(fp.p[1], .02 + (fp.z || 0), fp.p[0])), rel = me.persp.position.clone().sub(Fw), rr = Math.max(.06, rel.length());
            var az = Math.atan2(rel.x, rel.z) + ob.yaw, el = Math.max(.05, Math.min(1.45, Math.asin(Math.max(-1, Math.min(1, rel.y / rr))) + ob.pitch)), r2 = Math.max(.07, rr / ob.zoom);
            me.persp.position.set(Fw.x + r2 * Math.cos(el) * Math.sin(az), Fw.y + r2 * Math.sin(el), Fw.z + r2 * Math.cos(el) * Math.cos(az)); me.persp.up.set(0, 1, 0); me.persp.lookAt(Fw); me.persp.updateProjectionMatrix();
            me._gsLast = camCapture(me.persp);
          }
        } catch (e) { if (!me._gsErr) { me._gsErr = 1; try { console.error('[v09117 goalseq]', e); } catch (e2) { } } }
        return og(sc, c);
      };
    }
    var oShot = R3.prototype.shot;
    R3.prototype.shot = function (kind, fr, R, dt, cut) {
      if (R && R.goalSeq && (kind === 'top' || kind === 'net') && THREE && fr && fr.p) {
        var cam = this.persp, Gp = this.G, P = function (x, y, h) { return Gp.localToWorld(new THREE.Vector3(y, h || 0, x)); }, want, look;
        if (cut || R.sd == null) R.sd = fr.p[0] < .5 ? -1 : 1;
        if (kind === 'top') {   // real drop into the rink: low height, ~40 deg pitch (dials rpdescp / rpdesch)
          var h0 = Math.max(.05, RP.desch), tn = Math.tan(Math.max(8, Math.min(80, RP.descp)) * Math.PI / 180), dist = h0 / tn;
          want = P(fr.p[0] + R.sd * dist * .45, fr.p[1] - R.dir * dist * .89, h0); look = P(fr.p[0], fr.p[1] + R.dir * .02, .01);
        } else {                // third angle: slow arc from behind the net round to the front, looking at the puck
          var u = Math.min(1, (R.t || 0) / Math.max(.5, RP.rp3len)), e = u * u * (3 - 2 * u);
          want = P(.5 + R.sd * (.035 + .2 * e), R.gy + R.dir * (.045 - .30 * e), .11 + .09 * e); look = P(fr.p[0], fr.p[1], .012);
        }
        var kS = 1 - Math.exp(-(dt || .016) * (kind === 'top' ? 7 : 4));
        if (cut || !R._gc || R._gk !== kind) { R._gc = want.clone(); R._gl = look.clone(); R._gk = kind; } else { R._gc.lerp(want, kS); R._gl.lerp(look, kS); }
        cam.position.copy(R._gc); cam.up.set(0, 1, 0); cam.lookAt(R._gl); cam.fov = kind === 'net' ? 58 : (this.phone ? 56 : 50); cam.updateProjectionMatrix();
        return;
      }
      return oShot.apply(this, arguments);
    };
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      hookGl(this);
      if (this._pendingGoal != null) {
        var tg = this._pendingGoal; this._pendingGoal = null;
        try { this.startGoalSeq(tg); } catch (e0) { try { console.error('[v09117 startGoalSeq]', e0); } catch (e1) { } }
      }
      if (this.rep && this.rep.goalSeq) this.advanceGoalSeq(st, dt);
      var held = (this.rep && this.rep.goalSeq) ? this.rep : null;
      if (held) { this.rep = null; this._gsRun = held; }
      else if (!(this.rep && this.rep.goalSeq)) { if (this._gsRun) ctrlsHide(this); this._gsRun = null; B.REPSLOW = null; }
      if (held) ctrlsShow(this, held);
      var r = oRen.apply(this, arguments);
      if (held && !this.rep) this.rep = held;
      return r;
    };
  }

  // ---- v0.9.117: whip flash + gear pick-up (view side of B.GEAR; same page only)
  function hookFx113() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._fx113) return; R3.prototype._fx113 = 1; var THREE = root.THREE;
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oRen.apply(this, arguments);
      try {
        if (st && st.wf && this.emit) { if (this._wf113 == null) this._wf113 = st.wf[0]; else if (st.wf[0] !== this._wf113) { this._wf113 = st.wf[0]; this.emit(st.wf[1], st.wf[2], .03, 18, 0xfff4c0, .35, .28, 0); this.emit(st.wf[1], st.wf[2], .02, 8, 0xffffff, .2, .18, 0); this._whipN = (this._whipN || 0) + 1; } }
      } catch (e) { if (!this._fxErr) { this._fxErr = 1; try { console.error('[v09117 fx]', e); } catch (e2) { } } }
      return r;
    };
    var oH = R3.prototype.helmStep;
    if (oH) R3.prototype.helmStep = function (st, dt) {
      var r = oH.apply(this, arguments);
      try {
        var H = this.hlm, GE = B.GEAR; if (!H || !H.o || !GE) return r;
        for (var i in H.o) { var O = H.o[i]; if (!O || !O.h || O.h.dead) continue; var it = GE.get(+i).helmet;
          if (O.ph === 'held' && !O.reg) { O.reg = 1; O.pk0 = it.pk; GE.drop(+i, 'helmet', O.h.g.position.z, O.h.g.position.x, this.clock); }   // first frame it rests on the ice: register the drop
          else if (O.ph === 'held' && !O.puton && !it.on && it.x != null) { it.x = O.h.g.position.z; it.y = O.h.g.position.x; }               // keep the resting position fresh while it slides
          if (!O.puton && O.reg && it.on && it.pk > O.pk0) { O.puton = 1; O.pt = 0; }
          if (O.puton && dt > 0) { O.pt += dt; var u = Math.min(1, O.pt / .4), k = this.pl[i] && this.pl[i].userData.sk, hp = k && this.helmParts && this.helmParts(k);
            if (hp && THREE) { var tg = new THREE.Vector3(); hp.h[0].getWorldPosition(tg); this.G.worldToLocal(tg); O.h.g.position.lerp(tg, u * u); O.h.g.rotation.x *= (1 - u); O.h.g.rotation.z *= (1 - u); }
            if (u >= 1) { if (hp) hp.h.forEach(function (o) { o.visible = true; }); this.G.remove(O.h.g); O.h.dead = 1; if (O.s && !O.s.dead) { this.G.remove(O.s.g); O.s.dead = 1; } delete H.o[i]; this._gearOn = (this._gearOn || 0) + 1; } }
        }
      } catch (e) { if (!this._fxErr) { this._fxErr = 1; try { console.error('[v09117 gear]', e); } catch (e2) { } } }
      return r;
    };
  }

  function boot() { pf110(); hookCam(); hookGrabRing(); hookEdgeLumps(); hookGoalSeq(); hookFx113(); if (root.document.body) camUI(); }
  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', boot); else boot();
  setTimeout(function () { hookCam(); hookGrabRing(); hookEdgeLumps(); hookGoalSeq(); hookFx113(); camUI(); }, 400);
  setTimeout(function () { hookCam(); hookGrabRing(); hookEdgeLumps(); hookGoalSeq(); hookFx113(); camUI(); }, 1200);
})(window);

/* v0.9.117 GOAL FIREWORKS. On each counted goal, shells pop off the top of the scored net and along the back edge of the boards; the show grows with the goal count (more bursts, a wider
   palette, up to 4 layers: peony -> ring -> willow -> crackle; the first colours are the two team colours). It runs through the goal / replay window (live sim is frozen there, so it gets
   the larger budget; the cap is 60% when play is live again). Own Points pool (no change to the 900-particle FX pool); CPU cost = one pass over <= fwmax particles per frame.
   BUDGET: an EMA of the frame time scales every burst's particle count down (q 1 -> .2) when fps dips, and back up when there is headroom; phones are capped at fwphone particles.
   Dials: ?fw=0|1  ?fwscale=1 (x counts)  ?fwmax=1400 (desktop pool cap)  ?fwphone=450 (phone cap). Practice sliders: fw, fwscale, fwmax, fwphone. Bubble.FW.plan(n) / .st expose the plan + stats. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D; if (!B || !R3 || !R3.prototype) return;
  var Q = String(root.location && root.location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var FW = B.FW = { on: qn('fw', 1), scale: qn('fwscale', 1), max: qn('fwmax', 1400), phone: qn('fwphone', 450), q: 1, minQ: 1, ema: 0, tgtDesk: 1000 / 55, tgtPhone: 1000 / 45, peak: 0, emitted: 0, shells: 0, bursts: 0, shows: 0, last: null, live: 0 };
  var TEAM = [0xff5a6e, 0x3aa8ff], PAL = [0xffd040, 0xffffff, 0x55ff9a, 0xff7a1a, 0xc66bff, 0x40e0ff, 0xff4fa3];
  FW.plan = function (n) {   // what the show for the n-th goal contains (before the budget scales it)
    n = Math.max(1, n | 0); var layers = Math.min(4, 1 + Math.floor((n - 1) / 2)), bursts = Math.min(26, 3 + 2 * n), cols = Math.min(2 + PAL.length, 1 + n), per = 26 + 6 * layers;
    return { goal: n, layers: layers, bursts: bursts, colours: cols, perBurst: per, planned: bursts * per, dur: 3.2 + Math.min(5, .5 * n), kinds: ['peony', 'ring', 'willow', 'crackle'].slice(0, layers) };
  };
  function toL(x, y, h) { return new THREE.Vector3(y, h, x); }   // rink (x, y, height) -> group-local (same as the view's L3)
  var tex = null; function dot() { if (tex) return tex; var c = document.createElement('canvas'); c.width = c.height = 32; var g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); tex = new THREE.CanvasTexture(c); return tex; }
  function pool(view) {
    if (view._fw) return view._fw;
    var N = Math.max(64, Math.floor(FW.max)), g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setDrawRange(0, 0);
    var pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .02, vertexColors: true, map: dot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pts.frustumCulled = false; pts.renderOrder = 9; pts.visible = false; view.G.add(pts);
    return view._fw = { N: N, pos: pos, col: col, g: g, pts: pts, n: 0, vx: new Float32Array(N), vy: new Float32Array(N), vz: new Float32Array(N), l: new Float32Array(N), l0: new Float32Array(N), gr: new Float32Array(N), cr: new Float32Array(N), cg: new Float32Array(N), cb: new Float32Array(N), ev: [], sh: [], t: 0, show: null };
  }
  function cap(view) { var c = view.phone ? Math.min(FW.max, FW.phone) : FW.max, replay = !!(view.rep || view._gsRun); return Math.max(0, Math.floor(c * (replay ? 1 : .6))); }
  function add(view, P, x, y, z, vx, vy, vz, life, gr, hex) {
    if (P.n >= P.N || P.n >= cap(view)) return false; var i = P.n++, c = tmpc.setHex(hex); P.pos[i * 3] = x; P.pos[i * 3 + 1] = y; P.pos[i * 3 + 2] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.l[i] = life; P.l0[i] = life; P.gr[i] = gr; P.cr[i] = c.r; P.cg[i] = c.g; P.cb[i] = c.b; FW.emitted++; return true;
  }
  var tmpc = null;
  function burst(view, P, o, kind, hex, hex2) {   // o = group-local burst centre
    var q = FW.q * FW.scale, base = (kind === 'ring' ? 30 : kind === 'willow' ? 34 : kind === 'crackle' ? 22 : 44), n = Math.max(4, Math.round(base * q)), sp = .13 + Math.random() * .06;
    FW.bursts++;
    for (var k = 0; k < n; k++) {
      var a = Math.random() * 6.2832, e, v, life, gr, h = (k & 1) && hex2 != null ? hex2 : hex;
      if (kind === 'ring') { e = (Math.random() - .5) * .18; v = sp * 1.05; life = 1.3; gr = .05; a = k / n * 6.2832; }
      else if (kind === 'willow') { e = Math.random() * 1.3 - .1; v = sp * .55 * (.6 + Math.random() * .6); life = 2.1 + Math.random() * .6; gr = .16; }
      else if (kind === 'crackle') { e = Math.random() * 3 - 1.5; v = sp * .8 * Math.random(); life = .8 + Math.random() * .4; gr = .09; }
      else { e = Math.asin(Math.random() * 2 - 1); v = sp * (.55 + Math.random() * .45); life = 1.3 + Math.random() * .6; gr = .08; }
      add(view, P, o.x, o.y, o.z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, life, gr, h);
    }
    if (kind === 'crackle' && FW.q > .45) for (var m = 0; m < 3; m++) P.ev.push({ t: P.t + .35 + m * .2 + Math.random() * .15, kind: 'pop', o: o.clone().add(new THREE.Vector3((Math.random() - .5) * .08, -.03 * m, (Math.random() - .5) * .08)), hex: hex });
  }
  FW.start = function (view, team, n) {
    if (!(FW.on > 0) || !view || !view.G || !root.THREE) return null; if (!tmpc) tmpc = new THREE.Color();
    var P = pool(view), plan = FW.plan(n), L = B.L || 2, GYv = B.GY || .128, netY = team === 0 ? GYv : L - GYv, edgeY = team === 0 ? .004 : L - .004, pal = [TEAM[team], TEAM[1 - team]].concat(PAL);
    P.ev.length = 0; P.t = 0; P.show = plan; P.pts.visible = true; FW.shows++; FW.last = plan; FW.minQ = FW.q = Math.max(FW.q, .6);
    for (var i = 0; i < plan.bursts; i++) {
      var fromNet = i % 2 === 0, lx = fromNet ? .5 + (Math.random() - .5) * .14 : .1 + Math.random() * .8, ly = fromNet ? netY : edgeY, kind = plan.kinds[i % plan.kinds.length], ci = i % plan.colours;
      P.ev.push({ t: .15 + i * (plan.dur - 1.3) / Math.max(1, plan.bursts) + Math.random() * .12, kind: 'shell', x: lx, y: ly, h0: fromNet ? .05 : .03, apex: (fromNet ? .22 : .30) + Math.random() * .18, fuse: .45 + Math.random() * .3, shape: kind, hex: pal[ci], hex2: pal[(ci + 2) % plan.colours] });
    }
    P.ev.sort(function (a, b) { return a.t - b.t; }); return plan;
  };
  FW.update = function (view, dt) {
    var P = view && view._fw; if (!P || !P.pts.visible) return; dt = Math.min(.1, Math.max(0, dt || 0));
    // frame-time budget (dt is the view's own frame time): scale burst sizes down when slow, back up with headroom
    var ms = (view._dtRaw != null ? view._dtRaw : dt) * 1000; FW.ema = FW.ema ? FW.ema + (ms - FW.ema) * .12 : ms; var tgt = view.phone ? FW.tgtPhone : FW.tgtDesk;
    if (FW.ema > tgt * 1.12) FW.q = Math.max(.2, FW.q * .93); else if (FW.ema < tgt * .88) FW.q = Math.min(1, FW.q + .012); FW.minQ = Math.min(FW.minQ, FW.q);
    P.t += dt; var pos = P.pos, col = P.col, ev = P.ev;
    while (ev.length && ev[0].t <= P.t) { var e = ev.shift(); if (e.kind === 'shell') { P.sh.push({ e: e, t0: P.t }); FW.shells++; } else if (e.kind === 'pop') burst(view, P, e.o, 'peony', e.hex, null); }
    for (var s = P.sh.length - 1; s >= 0; s--) {
      var sh = P.sh[s], e2 = sh.e, u = (P.t - sh.t0) / e2.fuse; if (u >= 1) { burst(view, P, toL(e2.x, e2.y, e2.h0 + e2.apex), e2.shape, e2.hex, e2.hex2); P.sh.splice(s, 1); continue; }
      if (FW.q > .35) add(view, P, e2.y, e2.h0 + e2.apex * (1 - (1 - u) * (1 - u)), e2.x, (Math.random() - .5) * .01, -.02, (Math.random() - .5) * .01, .35, .02, 0xffb060);
    }
    var n = P.n; for (var i = 0; i < n; i++) {
      P.l[i] -= dt; if (P.l[i] <= 0) { n--; if (i < n) { P.pos[i * 3] = P.pos[n * 3]; P.pos[i * 3 + 1] = P.pos[n * 3 + 1]; P.pos[i * 3 + 2] = P.pos[n * 3 + 2]; P.vx[i] = P.vx[n]; P.vy[i] = P.vy[n]; P.vz[i] = P.vz[n]; P.l[i] = P.l[n]; P.l0[i] = P.l0[n]; P.gr[i] = P.gr[n]; P.cr[i] = P.cr[n]; P.cg[i] = P.cg[n]; P.cb[i] = P.cb[n]; } i--; continue; }
      P.vy[i] -= P.gr[i] * dt; P.vx[i] *= .995; P.vz[i] *= .995; pos[i * 3] += P.vx[i] * dt; pos[i * 3 + 1] += P.vy[i] * dt; pos[i * 3 + 2] += P.vz[i] * dt;
      var f = Math.min(1, P.l[i] / P.l0[i] * 1.6); col[i * 3] = P.cr[i] * f; col[i * 3 + 1] = P.cg[i] * f; col[i * 3 + 2] = P.cb[i] * f;
    }
    P.n = n; FW.live = n; FW.peak = Math.max(FW.peak, n); P.g.setDrawRange(0, n); P.g.attributes.position.needsUpdate = true; P.g.attributes.color.needsUpdate = true;
    if (!n && !P.sh.length && !ev.length) P.pts.visible = false;
  };
  function install() {
    var Rp = R3.prototype, o = Rp.place; if (!o || o._fw115) return;
    Rp.place = function (st) {
      var r = o.apply(this, arguments);
      try {
        if (FW.on > 0 && st && st.sc && !this.rep) {   // a counted goal = the live score total went up (never during a replay: the replay's own frames carry old scores)
          var tot = st.sc[0] + st.sc[1], pv = this._fwSc;
          if (pv && tot > pv[0] + pv[1] && this.G) { var team = st.sc[0] > pv[0] ? 0 : 1; FW.start(this, team, tot); }
          this._fwSc = [st.sc[0], st.sc[1]];
        }
        if (this._fw) { var nw = (root.performance && performance.now()) || Date.now(); if (!(nw - (this._fwT || 0) < 1)) { this._fwT = nw; this._dtRaw = this._dt; FW.update(this, this._dt || 0); } }
      } catch (e) { if (!FW._err) { FW._err = 1; try { console.error('[v09117 fireworks]', e); } catch (e2) { } } }
      return r;
    };
    Rp.place._fw115 = 1;
  }
  install(); setTimeout(install, 300); setTimeout(install, 1500);
  FW.demo = function (n, team) { var v = root.R3 || (root.BHP && root.BHP.R3); return v ? FW.start(v, team || 0, n || 1) : null; };
  var dn = qn('fwdemo', 0); if (dn > 0) setTimeout(function () { FW.demo(dn, 0); }, 2500);
})(window);

/* v0.9.117: BOTH puck glows are gone (blue speed halo handled in view3d_v09117; the gold charged-pass sprite from v09108.js is hidden here).
   ?glow=1 brings the glows back. The charged-pass power bonus is off by default too (?ctrchg=.05 restores it). */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble; if (!R3 || R3.prototype._g117) return; R3.prototype._g117 = 1;
  var oRen = R3.prototype.render;
  R3.prototype.render = function (st, dt, opt) {
    var F = B && B.F117, k = F && F.tempo > 0 && !this.rep ? F.tk : 1; if (k !== 1 && dt > 0) dt = dt * k;   // v0.9.117 tempo: view clocks follow the sim factor (never during replays)
    var r = oRen.call(this, st, dt, opt);
    try { if (!(B && B.F117 && B.F117.glow > 0)) { var pk = this.puck, g = pk && pk.userData && pk.userData.g108; if (g) { g.visible = false; if (g.material) g.material.opacity = 0; } if (this.glow) { this.glow.visible = false; this.glow.material.opacity = 0; } } } catch (e) { }
    return r;
  };
})(window);

/* v0.9.117 puck-lock haptic (t2397u-t2399u). The ONE in-play vibration: a single ultra-short tick (hlockms, default 6 ms, clamped 3-20) when the puck locks onto the skater you hold
   (it slides into him or you grab it), debounced 250 ms. Every other vibrate() call on the page (goal/save/shot buzzes from v0981, fight-pad button buzzes, how-to) is silenced unless ?hapother=1.
   navigator.vibrate exists on Android Chrome; iOS Safari has no Vibration API, so this is a silent no-op there. Cost: one compare per frame. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble; if (!R3 || !B || R3.prototype._hlock117) return; R3.prototype._hlock117 = 1;
  var nav = root.navigator, orig = nav && typeof nav.vibrate === 'function' ? nav.vibrate : null, ours = 0;
  if (orig) { try { nav.vibrate = function (p) { var F = B.F117; if (ours || (F && F.hapother > 0)) return orig.call(nav, p); return false; }; } catch (e) { } }
  B.hlockTick = function () { var F = B.F117; if (!orig || !F || !(F.hlock > 0)) return false; var ms = Math.max(3, Math.min(20, +F.hlockms || 6)); if (B.F129 && B.F129.hapmin > ms) ms = B.F129.hapmin; ours = 1; var r = false; try { r = orig.call(nav, ms); } catch (e) { } ours = 0; return r; };
  /* v0.9.122 haptic set (HP-20). Patterns are [on, off, on, ...] ms built on Fibonacci steps (3-5-8-13-21-34-55, consecutive ratios ~ golden ratio) so each reads
     as a texture rather than a generic buzz. navigator.vibrate has no amplitude, so each intensity dial scales the ON times (0 = off). Android Chrome only:
     iOS Safari has no Vibration API (silent no-op). Cost: a few compares per frame + one vibrate() call per event.
       lock  [5,8,3]            held skater gains the puck (subtle friction tick)             ?haplock
       hit   [21,13,8]          you deliver a check with your held skater                     ?haphit
       mate  [3,5,3,8,2]        a teammate you are not holding is knocked down               ?hapmate
       jar   [55,21,34,13,21]   your held skater is checked down (x hapjarpk if he had the puck) ?hapjar ?hapjarpk   ?hap=0 mutes all four */
  var PAT = { lock: [5, 8, 3], hit: [21, 13, 8], mate: [3, 5, 3, 8, 2], jar: [55, 21, 34, 13, 21] };
  B.hapLog = []; B.hapN = {};
  B.hapPlay = function (kind, mul) { var F = B.F121, base = PAT[kind]; if (!base || !F || !(F.hap > 0) || !(mul > 0)) return false; var m = mul * F.hap, pat = base.map(function (x, j) { return j % 2 ? x : Math.max(1, Math.round(x * m)); });
    B.hapN[kind] = (B.hapN[kind] || 0) + 1; B.hapLog.push([kind, pat]); if (B.hapLog.length > 20) B.hapLog.shift(); if (!orig) return false; var mn = B.F129 && B.F129.hapmin > 0 ? B.F129.hapmin : 0; if (mn) pat = pat.map(function (x, j) { return j % 2 ? x : (x > 0 ? Math.max(x, mn) : x); }); if (B.F129) { B.F129.hapLog = B.F129.hapLog || []; B.F129.hapLog.push(['hapPlay', kind, pat]); if (B.F129.hapLog.length > 30) B.F129.hapLog.shift(); } ours = 1; var r = false; try { r = orig.call(nav, pat); } catch (e) { } ours = 0; return r; };
  var oRen = R3.prototype.render, last = -1, lastT = -1e9, tries = 0, pdn = null, pfx = null, pc = -1;
  R3.prototype.render = function (st, dt, opt) {
    var r = oRen.apply(this, arguments);
    try {
      var F = B.F121, h = opt && opt.held != null ? opt.held : -1, c = st ? st.c : -1, live = st && !this.rep && !(st.pg) && !(st.pause > 0);
      if (live && h >= 0 && c === h && last !== h) { var nw = (root.performance && performance.now()) || Date.now(); if (nw - lastT > 250) { lastT = nw; tries++; if (F) B.hapPlay('lock', F.haplock); else B.hlockTick(); B.hlockN = (B.hlockN || 0) + 1; } }
      last = live && h >= 0 && c === h ? h : -1;
      if (F && st && st.dn) {
        var myT = h >= 0 ? (h < 6 ? 0 : 1) : (this.V && this.V.team != null ? this.V.team : -1), fx = st.fx || [0];
        if (live && pfx != null && fx[0] !== pfx && fx[1] && 'CBK'.indexOf(fx[1]) >= 0 && h >= 0 && fx[2] === h) B.hapPlay('hit', F.haphit);
        if (live && pdn && myT >= 0) { var jar = 0, mate = 0; for (var i = myT * 6; i < myT * 6 + 6; i++) { if (!(st.dn[i] > 0) || pdn[i] > 0) continue; if (i === h) jar = pc === h ? 2 : 1; else mate = 1; }
          if (jar) B.hapPlay('jar', F.hapjar * (jar === 2 ? F.hapjarpk : 1)); else if (mate) B.hapPlay('mate', F.hapmate); }
        pdn = st.dn.slice(); pfx = fx[0]; pc = c;
      }
    } catch (e) { }
    return r;
  };
})(window);

/* ===== v0.9.122 VIEW: replay OVERLAY window, subject-locked cinematic cameras, intermission flow, gear dip / jump-catch poses, scorebox TV screens =====
   Replay is a WINDOW over the live scene: the live frame renders first (full canvas, dimmed by a scrim), then the replay pass (history frame + replay-mode poses at rr() speed) renders into a scissored
   rectangle. The replay pass owns the pose machines while any replay is on screen (the live pass only places meshes), so animation clocks always advance at the replay speed.
   Controls: SKIP REPLAY (top left) -> telecast close (window swells then shrinks away) -> gentle overhead cinematic; LOOP toggle under it; top-right bubble cycles the view type; drag = pan,
   pinch / wheel = zoom, bottom slider = replay speed (wired through rr()). Tap on the live area closes it too. ?ovl=0 keeps the v0.9.117 full-screen goal package.
   Cameras are rigs in rink coordinates: they always look at a SUBJECT clamped inside the rink (or table) bounds and soft-blend subject changes (position and look lerp, both in bounds). */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, THREE = root.THREE, D = root.document;
  if (!R3 || !B || !THREE || !B.F118 || !B._ovh || !R3.H118) return;
  var F8 = B.F118, H = R3.H118, GH = B._ovh, L = B.L || 2, GYv = B.GY || .128, BH = .70;
  function now() { return (root.performance && performance.now()) || Date.now(); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sm(x) { x = cl(x, 0, 1); return x * x * (3 - 2 * x); }
  function lerp3(a, b, k) { return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }
  var BND = { rink: { x0: 0, x1: 1, y0: 0, y1: L }, table: { x0: -.2, x1: 1.2, y0: -.3, y1: L + .3 } };
  var KINDS = ['SIDE', 'NET', 'OVERHEAD', 'CLUSTER', 'TABLE'], LABEL = { SIDE: 'SIDE VIEW', NET: 'NET CAM', OVERHEAD: 'OVERHEAD', CLUSTER: 'PLAYER CLUSTER', TABLE: 'WHOLE TABLE', CINE: 'OVERHEAD', TVBOX: 'SCOREBOX', TVTOP: 'SCOREBOX TOP', TABLEPAN: 'TABLE PAN' };
  var OVL = B.OVL = { opened: 0, closed: 0, cycled: 0, trace: null, perf: { ema: 16, tvOff: false, reason: '' }, onShare: null, share: function (clip) { if (typeof OVL.onShare === 'function') return OVL.onShare(clip); return null; }, KINDS: KINDS, BND: BND };

  // ---------- rig (rink coordinates; every position the camera looks at is clamped into the bounds) ----------
  function newRig() { return { kind: null, from: null, b: 1, pos: null, look: null, fov: 50, sp: null }; }
  function rigStep(rig, kind, spec, dt, blendT, bnd) {
    var lk = [cl(spec.look[0], bnd.x0, bnd.x1), cl(spec.look[1], bnd.y0, bnd.y1), Math.max(0, spec.look[2])], ps = [spec.pos[0], spec.pos[1], Math.max(.02, spec.pos[2])];
    if (!rig.sp) rig.sp = { pos: ps.slice(), look: lk.slice(), fov: spec.fov };
    else { var e = 1 - Math.exp(-dt * 7); rig.sp.pos = lerp3(rig.sp.pos, ps, e); rig.sp.look = lerp3(rig.sp.look, lk, e); rig.sp.fov = lerp(rig.sp.fov, spec.fov, e); }
    if (rig.kind !== kind) { rig.from = rig.pos ? { pos: rig.pos.slice(), look: rig.look.slice(), fov: rig.fov } : null; rig.kind = kind; rig.b = rig.from ? 0 : 1; }
    rig.b = Math.min(1, rig.b + dt / Math.max(.05, blendT)); var k = rig.from ? sm(rig.b) : 1, f = rig.from;
    rig.pos = f ? lerp3(f.pos, rig.sp.pos, k) : rig.sp.pos.slice(); rig.look = f ? lerp3(f.look, rig.sp.look, k) : rig.sp.look.slice(); rig.fov = f ? lerp(f.fov, rig.sp.fov, k) : rig.sp.fov;
    rig.look = [cl(rig.look[0], bnd.x0, bnd.x1), cl(rig.look[1], bnd.y0, bnd.y1), Math.max(0, rig.look[2])];
    rig.inB = rig.look[0] >= bnd.x0 - 1e-6 && rig.look[0] <= bnd.x1 + 1e-6 && rig.look[1] >= bnd.y0 - 1e-6 && rig.look[1] <= bnd.y1 + 1e-6;
    if (OVL.trace) OVL.trace.push({ kind: kind, look: rig.look.slice(), pos: rig.pos.slice(), b: rig.b, inB: rig.inB, tbl: bnd === BND.table });
    return rig;
  }
  function specFor(kind, c) {
    var z = Math.max(.4, c.zoom || 1), pan = c.pan || [0, 0], sx = cl(c.pk[0] + pan[0], .02, .98), sy = cl(c.pk[1] + pan[1], .02, L - .02), t = c.t || 0, side = c.side || 1, dir = c.dir || 1, S, look, pos, fov = 50, bnd = BND.rink;
    switch (kind) {
      case 'SIDE': look = [sx, sy, .012]; pos = [sx + side * .30 / z, sy - dir * .26 / z, .10 + .03 / z]; fov = 50; break;
      case 'NET': S = [lerp(sx, .5, .4), lerp(sy, c.gy, .55)]; look = [S[0], S[1], .02]; pos = [.5 + side * .06 / z, c.gy + dir * .06, .06 + .05 / z]; fov = 60; break;
      case 'OVERHEAD': S = [lerp(.5, sx, .35), lerp(L / 2, sy, .35)]; look = [S[0], S[1], 0]; pos = [S[0] + side * .12 / z, S[1] - dir * .35 / z, 1.15 / z]; fov = 48; break;
      case 'CLUSTER': S = [cl(c.cluster[0] + pan[0], .04, .96), cl(c.cluster[1] + pan[1], .04, L - .04)]; look = [S[0], S[1], .03]; pos = [S[0] + side * .25 / z, S[1] - dir * .4 / z, .30 / z + .05]; fov = 46; break;
      case 'TABLE': bnd = BND.table; var a = t * .3 + side * .6, r = 2.2 / z; look = [.5, L / 2, .05]; pos = [.5 + Math.cos(a) * r * .6, L / 2 + Math.sin(a) * r, .85 / Math.sqrt(z)]; fov = 44; break;
      case 'CINE': var e = sm(t / 10), kk = F8.cinek || 1; S = [lerp(.5, c.cluster[0], .3), lerp(L / 2, c.cluster[1], .3)]; look = [S[0], S[1], 0];
        pos = [S[0] + side * lerp(.35, .18, e) + Math.sin(t * .2) * .06, S[1] - lerp(.55, .3, e), lerp(1.65, 1.08, e) * kk]; fov = 46; break;
      case 'TVBOX': look = [.5, L / 2, BH + .08]; pos = [.5, L / 2 - .40, BH + .08 + .40]; fov = 46; break;
      case 'TVTOP': look = [.58, L / 2, BH + .1]; pos = [.5 + .28, L / 2 - .26, 1.6]; fov = 44; break;
      case 'TABLEPAN': bnd = BND.table; var a2 = t * .22 - .4 + side * .5, r2 = 2.6 + .5 * Math.sin(t * .2); look = [.5, L / 2, .06]; pos = [.5 + Math.cos(a2) * r2 * .75, L / 2 + Math.sin(a2) * r2, .55 + .45 * sm(t / 12)]; fov = 48; break;
      default: look = [sx, sy, 0]; pos = [sx, sy - .3, .5];
    }
    return { look: look, pos: pos, fov: fov, bnd: bnd };
  }
  function Pw(v, x, y, h) { return v.G.localToWorld(new THREE.Vector3(y, h || 0, x)); }
  function applyRig(v, cam, rig, aspect) { cam.position.copy(Pw(v, rig.pos[0], rig.pos[1], rig.pos[2])); cam.up.set(0, 1, 0); cam.lookAt(Pw(v, rig.look[0], rig.look[1], rig.look[2])); cam.fov = rig.fov; cam.aspect = aspect; cam.near = .01; cam.far = 40; cam.updateProjectionMatrix(); }
  function clusterOf(st, pk) {
    var P = [], i; for (i = 0; i < 12; i++) { if (B.TR[i].k === 'G') continue; var q = B.pos(B.TR[i], st.u[i]), o = st.o ? st.o[i] : [0, 0]; P.push([q[0] + o[0], q[1] + o[1], Math.hypot(q[0] + o[0] - pk[0], q[1] + o[1] - pk[1])]); }
    P.sort(function (a, b) { return a[2] - b[2]; }); var n = Math.min(5, P.length), cx = pk[0], cy = pk[1], w = 1; for (i = 0; i < n; i++) { cx += P[i][0]; cy += P[i][1]; w++; } return [cx / w, cy / w];
  }

  // ---------- DOM ----------
  function btnCss(extra) { return 'position:fixed;z-index:2147483000;border:0;font:800 14px/1.1 system-ui,sans-serif;letter-spacing:.04em;color:#fff;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;' + extra; }
  function dom(v) {
    if (v._ovd) return v._ovd; var d = v._ovd = {};
    var css = D.createElement('style'); css.textContent = '#ov118back{position:fixed;left:0;top:0;width:100%;height:100%;z-index:60;display:none;background:rgba(4,8,20,.55);touch-action:none}' +
      '#ov118win{position:fixed;z-index:62;display:none;border:3px solid #fff;border-radius:12px;box-shadow:0 8px 40px #000c,0 0 0 2px #0b1530;touch-action:none;overflow:hidden;box-sizing:border-box}' +
      '#ov118win .lab{position:absolute;left:8px;top:6px;padding:3px 9px;border-radius:10px;background:#0b1530cc;color:#fff;font:700 12px system-ui;pointer-events:none}' +
      '#ov118win .spd{position:absolute;left:0;right:0;bottom:0;padding:6px 12px 8px;background:linear-gradient(#0000,#000c);display:flex;flex-direction:column;gap:5px;color:#fff;font:700 11px system-ui}' +
      '#ov118win .spd .row{display:flex;align-items:center;gap:10px}' +
      '#ov118win .spd input{flex:1;height:26px;accent-color:#ffd24a;touch-action:pan-x}' +
      '#ov118win .trim{flex:1;position:relative;height:28px;border-radius:14px;background:#ffffff22;touch-action:none}' +
      '#ov118win .trim .tfill{position:absolute;top:6px;height:16px;border-radius:8px;background:#ffd24acc;pointer-events:none}' +
      '#ov118win .trim .th{position:absolute;top:2px;width:24px;height:24px;margin-left:-12px;border-radius:12px;background:#fff;border:2px solid #ffd24a;box-shadow:0 1px 4px #0008;z-index:2}' +
      '#ov118stats{position:fixed;z-index:58;left:50%;top:15%;transform:translateX(-50%);display:none;min-width:260px;padding:14px 22px;border-radius:14px;background:#0b1530e6;border:2px solid #ffffff99;color:#fff;font:700 15px system-ui;text-align:center;pointer-events:none}' +
      '#ov118stats h2{margin:0 0 8px;font:900 28px system-ui;letter-spacing:.08em;color:#ffd24a}#ov118stats table{width:100%;border-collapse:collapse}#ov118stats td{padding:2px 8px}';
    D.head.appendChild(css);
    var host = D.getElementById('rot') || D.body;   // the pad page counter-rotates a wrapper (#rot): our UI must live inside it
    function mk(id, tag) { var e = D.createElement(tag || 'div'); e.id = id; host.appendChild(e); return e; }
    d.back = mk('ov118back'); d.win = mk('ov118win'); d.stats = mk('ov118stats'); d.fade = mk('ov118fade'); d.fade.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:59;background:#000;opacity:0;pointer-events:none';
    d.win.innerHTML = '<div class="lab"></div><div class="spd"><div class="row"><span>TRIM</span><div class="trim"><i class="tfill"></i><b class="th th0" data-h="0"></b><b class="th th1" data-h="1"></b></div></div><div class="row"><span>SPEED</span><input type="range" min="0.1" max="1.5" step="0.05" value="0.5"><b class="sv">0.50\u00d7</b></div></div>';
    d.lab = d.win.querySelector('.lab'); d.sl = d.win.querySelector('input'); d.sv = d.win.querySelector('.sv'); d.trim = d.win.querySelector('.trim'); d.tfill = d.win.querySelector('.tfill'); d.th0 = d.win.querySelector('.th0'); d.th1 = d.win.querySelector('.th1');
    d.skip = mk('ov118skip', 'button'); d.skip.type = 'button'; d.skip.textContent = 'SKIP REPLAY \u25B8\u25B8'; d.skip.style.cssText = btnCss('left:max(10px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));padding:12px 20px;border-radius:12px;background:#d8232f;box-shadow:0 3px 14px #000a;font-size:16px;display:none');
    d.loop = mk('ov118loop', 'button'); d.loop.type = 'button'; d.loop.style.cssText = btnCss('left:max(10px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));padding:8px 16px;border-radius:18px;background:#26385f;border:2px solid #ffffffaa;display:none');
    d.view = mk('ov118view', 'button'); d.view.type = 'button'; d.view.style.cssText = btnCss('right:max(10px,env(safe-area-inset-right));top:max(10px,env(safe-area-inset-top));padding:11px 18px;border-radius:24px;background:#1f6fd8;box-shadow:0 3px 14px #000a;display:none');
    d.share = mk('ov118share', 'button'); d.share.type = 'button'; d.share.textContent = 'SHARE'; d.share.style.cssText = btnCss('right:max(10px,env(safe-area-inset-right));top:calc(max(10px,env(safe-area-inset-top)) + 52px);padding:7px 14px;border-radius:16px;background:#3a3a4a;display:none'); d.share.setAttribute('data-hook', 'share');   // future "share to social": hidden stub, never shown or sent
    function stop(e) { e.preventDefault(); e.stopPropagation(); }
    d.skip.addEventListener('pointerdown', function (e) { stop(e); closeOvl(v, 'skip'); });
    d.loop.addEventListener('pointerdown', function (e) { stop(e); var O = v._ov; if (O) { O.loop = !O.loop; } });
    d.view.addEventListener('pointerdown', function (e) { stop(e); cycleView(v); });
    d.share.addEventListener('pointerdown', function (e) { stop(e); var O = v._ov; OVL.share(O ? { mode: O.mode, kind: O.kind, t0: O.t0, t1: O.t1 } : null); });
    d.back.addEventListener('pointerdown', function (e) { stop(e); closeOvl(v, 'tap'); });
    d.sl.addEventListener('input', function () { var O = v._ov; if (O) { O.speed = parseFloat(d.sl.value) || .5; O.slider = (O.slider || 0) + 1; } });
    ['pointerdown', 'pointerup', 'click'].forEach(function (n) { d.sl.addEventListener(n, function (e) { e.stopPropagation(); }); });
    function trimAt(e) { var O = v._ov; if (!O || !d.trim) return; var r = d.trim.getBoundingClientRect(), u = cl((e.clientX - r.left) / Math.max(1, r.width), 0, 1); return O.t0min + u * (O.t1max - O.t0min); }
    function setTrim(O, which, t) { var gap = .6; if (which === 0) O.t0 = cl(t, O.t0min, O.t1 - gap); else O.t1 = cl(t, O.t0 + gap, O.t1max); if (O.ct < O.t0) O.ct = O.t0; if (O.ct > O.t1) O.ct = O.t1; O.trimN = (O.trimN || 0) + 1; }
    var dragH = null;
    function trimDown(e) { var O = v._ov; if (!O || O.fixSpeed) return; stop(e); dragH = e.currentTarget.getAttribute('data-h') === '1' ? 1 : 0; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { } setTrim(O, dragH, trimAt(e)); }
    function trimMove(e) { var O = v._ov; if (dragH == null || !O) return; e.preventDefault(); e.stopPropagation(); setTrim(O, dragH, trimAt(e)); }
    function trimUp() { dragH = null; }
    [d.th0, d.th1].forEach(function (h) { h.addEventListener('pointerdown', trimDown); h.addEventListener('pointermove', trimMove); h.addEventListener('pointerup', trimUp); h.addEventListener('pointercancel', trimUp); });
    d.trim.addEventListener('pointerdown', function (e) { if (e.target === d.th0 || e.target === d.th1) return; var O = v._ov; if (!O || O.fixSpeed) return; stop(e); var t = trimAt(e); dragH = (Math.abs(t - O.t0) <= Math.abs(t - O.t1)) ? 0 : 1; setTrim(O, dragH, t); });
    // pan / pinch / wheel inside the window
    var ptr = {}, pd = 0;
    function cnt() { return Object.keys(ptr).length; }
    d.win.addEventListener('pointerdown', function (e) { if (e.target === d.sl) return; e.preventDefault(); e.stopPropagation(); try { d.win.setPointerCapture(e.pointerId); } catch (x) { } ptr[e.pointerId] = [e.clientX, e.clientY]; if (cnt() === 2) { var a = Object.keys(ptr).map(function (k) { return ptr[k]; }); pd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); } });
    d.win.addEventListener('pointermove', function (e) { var O = v._ov; if (!O || !ptr[e.pointerId]) return; e.preventDefault(); var pv = ptr[e.pointerId], q = [e.clientX, e.clientY]; ptr[e.pointerId] = q;
      if (cnt() >= 2) { var a = Object.keys(ptr).map(function (k) { return ptr[k]; }), dd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pd > 8 && dd > 8) zoomBy(O, dd / pd); pd = dd; }
      else { var U = v.V && v.V.unrot, a0 = U ? U(pv[0], pv[1]) : pv, a1 = U ? U(q[0], q[1]) : q; panBy(v, O, a1[0] - a0[0], a1[1] - a0[1]); } });
    function up(e) { delete ptr[e.pointerId]; pd = 0; }
    d.win.addEventListener('pointerup', up); d.win.addEventListener('pointercancel', up);
    d.win.addEventListener('wheel', function (e) { var O = v._ov; if (!O) return; e.preventDefault(); zoomBy(O, Math.exp(-e.deltaY * .0015)); }, { passive: false });
    d.win.addEventListener('dblclick', function () { var O = v._ov; if (O) { O.pan = [0, 0]; O.zoom = 1; } });
    return d;
  }
  function zoomBy(O, k) { O.zoom = cl(O.zoom * k, .5, 2.6); O.zn = (O.zn || 0) + 1; }
  function panBy(v, O, dx, dy) {   // drag moves the scene with the finger: subject moves opposite, in the camera's ground-plane frame
    var r = O.rig; if (!r || !r.pos) return; var fx = r.look[0] - r.pos[0], fy = r.look[1] - r.pos[1], fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;
    var rx = -fy, ry = fx, k = .0016 / O.zoom, mx = -dx * k, my = -dy * k * ((B.F121 && B.F121.ovpanv) || 1);   // screen-right ~ rotate forward by -90deg in (x,y); up-screen = forward
    O.pan = [cl(O.pan[0] + rx * mx + fx * my, -.6, .6), cl(O.pan[1] + ry * mx + fy * my, -1.2, 1.2)]; O.pn = (O.pn || 0) + 1;
  }
  function cycleView(v) { var O = v._ov; if (!O || O.phase === 'close' || O.phase === 'gone') return; O.kindI = (O.kindI + 1) % KINDS.length; O.kind = KINDS[O.kindI]; OVL.cycled++; O.pan = [0, 0]; O.zoom = 1; }

  // ---------- overlay state ----------
  function rectOf(v, O) {
    var W = v.cv.clientWidth, Hh = v.cv.clientHeight, rc = { left: v.cv.offsetLeft || 0, top: v.cv.offsetTop || 0 }, land = W > Hh * 1.15;
    var w = land ? W * .66 : W * .94, h = land ? Hh * .62 : Hh * .46, x = (W - w) / 2, y = land ? Hh * .17 : Hh * .15, s = Math.max(.001, O.scale), cx = x + w / 2, cy = y + h / 2;
    w *= s; h *= s; x = cx - w / 2; y = cy - h / 2; return { x: x, y: y, w: w, h: h, l: rc.left + x, t: rc.top + y, W: W, H: Hh };
  }
  function punchScrim(d, R) {   // keep the dimmer OFF the replay window so the clip stays full brightness
    if (!d || !d.back || !R) return; var x = R.l, y = R.t, w = R.w, h = R.h;
    d.back.style.clipPath = 'polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ' + x + 'px ' + y + 'px, ' + x + 'px ' + (y + h) + 'px, ' + (x + w) + 'px ' + (y + h) + 'px, ' + (x + w) + 'px ' + y + 'px, ' + x + 'px ' + y + 'px)';
    d.back.style.webkitClipPath = d.back.style.clipPath;
  }
  function paintTrim(d, O) {
    if (!d.trim || !O || O.t1max <= O.t0min) return; var span = O.t1max - O.t0min, a = (O.t0 - O.t0min) / span, b = (O.t1 - O.t0min) / span;
    d.th0.style.left = (a * 100) + '%'; d.th1.style.left = (b * 100) + '%'; d.tfill.style.left = (a * 100) + '%'; d.tfill.style.width = ((b - a) * 100) + '%';
  }
  function sideOf(F, tG) { var fr = H.frameAt(F, tG); return fr && fr.p && fr.p[0] < .5 ? -1 : 1; }
  function openOvl(v, o) {
    var d = dom(v), spd = o.speed || F8.ovspd || .5, gy = o.team ? L - GYv : GYv, dir = o.team ? 1 : -1;
    var O = v._ov = { phase: 'open', t: 0, F: o.F, t0: o.t0, t1: o.t1, ct: o.t0, team: o.team, mode: o.mode || 'goal', clips: o.clips || null, ci: 0, speed: spd, loop: F8.ovloop > 0 && (o.mode !== 'montage'), kindI: o.kindI || 0, kind: KINDS[o.kindI || 0], rig: newRig(), cam: new THREE.PerspectiveCamera(50, 1, .01, 40),
      pan: [0, 0], zoom: 1, spr: [], scale: .55, side: o.side || 1, gy: gy, dir: dir, tail: 0, fake: { ovl: 1, rate: spd, F: o.F, t: 0, wait: 0, segs: [], team: o.team, gy: gy, dir: dir }, slider: 0, passes: 0, rate: spd };
    O.kind = KINDS[O.kindI]; if (o.lockSpeed) O.fixSpeed = o.lockSpeed;
    var F0 = (o.F && o.F.length) ? o.F[0].t : o.t0, F1 = (o.F && o.F.length) ? o.F[o.F.length - 1].t : o.t1;
    O.base0 = o.t0; O.base1 = o.t1; O.t0min = Math.max(F0, o.t0 - (F8.ovpremax || 1.5)); O.t1max = Math.min(F1, o.t1 + (F8.ovpostmax || 1));
    d.back.style.display = 'block'; d.win.style.display = 'block'; d.skip.style.display = 'none'; d.loop.style.display = O.mode === 'montage' ? 'none' : 'block'; d.view.style.display = 'block'; d.share.style.display = 'none';
    d.sl.value = String(spd); if (v.resetGkReplay) v.resetGkReplay(); OVL.opened++; v._ovHold = true; return O;
  }
  function closeOvl(v, why) {
    var O = v._ov; if (!O || O.phase === 'close' || O.phase === 'gone') return false; O.phase = 'close'; O.t = 0; O.why = why; OVL.closed++; var d = dom(v); d.back.style.display = 'none'; d.skip.style.display = 'none'; d.loop.style.display = 'none'; d.view.style.display = 'none';
    if (v.resetGkReplay) v.resetGkReplay();
    if (O.mode !== 'montage') startCine(v, why); else if (v._im118) { v._im118.stage = 'done'; v._im118.doneT = 0; }
    return true;
  }
  function ovTick(v, st, dt) {
    var O = v._ov; if (!O || O.phase === 'gone') return; var d = dom(v); O.t += dt;
    if (O.phase === 'open') { var k = Math.min(1, O.t / .28), e = 1 - Math.pow(1 - k, 3); O.scale = .55 + .45 * e + Math.sin(k * Math.PI) * .03; if (k >= 1) { O.phase = 'run'; O.scale = 1; } }
    else if (O.phase === 'close') { if (O.t < .12) O.scale = 1 + .07 * sm(O.t / .12); else { var kk = (O.t - .12) / .34; O.scale = 1.07 * (1 - sm(kk)); if (kk >= 1) { O.phase = 'gone'; O.scale = 0; d.win.style.display = 'none'; v._ovHold = false; v._ovKeep = O; return; } } }
    if (O.fixSpeed) O.speed = O.fixSpeed; O.rate = O.speed; O.fake.rate = O.speed;
    if (O.phase === 'open' || O.phase === 'run') {
      O.ct += dt * O.speed; if (O.ct >= O.t1) {
        if (O.mode === 'montage') { if (O.clips && O.ci + 1 < O.clips.length) { var c = O.clips[++O.ci]; O.F = c.F; O.t0 = c.t0; O.t1 = c.t1; O.ct = c.t0; O.fake.F = c.F; O.kindI = (O.kindI + 1) % 3; O.kind = KINDS[[0, 2, 1][O.kindI % 3]]; O.rig.sp = null; O.pan = [0, 0]; if (v.resetGkReplay) v.resetGkReplay(); } else closeOvl(v, 'end'); }
        else if (O.loop) { O.tail += dt; O.ct = O.t0; if (v.resetGkReplay) v.resetGkReplay(); } else { O.ct = O.t1; O.ended = true; } }
    }
    var R = rectOf(v, O); d.win.style.left = R.l + 'px'; d.win.style.top = R.t + 'px'; d.win.style.width = R.w + 'px'; d.win.style.height = R.h + 'px'; d.win.style.opacity = O.phase === 'close' && O.t > .12 ? String(Math.max(0, 1 - (O.t - .12) / .34)) : '1';
    d.lab.textContent = (O.mode === 'montage' ? 'HIGHLIGHT ' + (O.ci + 1) + '/' + (O.clips ? O.clips.length : 1) : 'REPLAY') + ' \u00b7 ' + (LABEL[O.kind] || O.kind) + ' \u00b7 ' + O.speed.toFixed(2) + '\u00d7';
    d.view.textContent = (LABEL[O.kind] || O.kind) + ' \u25B8'; d.loop.textContent = 'LOOP ' + (O.loop ? 'ON' : 'OFF'); d.loop.style.background = O.loop ? '#2f8a4a' : '#26385f'; d.sv.textContent = O.speed.toFixed(2) + '\u00d7'; if (Math.abs(parseFloat(d.sl.value) - O.speed) > .001) d.sl.value = String(O.speed);
    d.win.querySelector('.spd').style.display = O.fixSpeed ? 'none' : 'flex'; punchScrim(d, R); paintTrim(d, O);
  }
  function ovPass(v, st, dt) {   // replay pass: history frame + replay-mode poses at the replay rate, into the scissored window
    var O = v._ov; if (!O || O.phase === 'gone' || !(O.scale > .02) || !O.F || O.F.length < 2) return; var gl = v.gl, R = rectOf(v, O), aspect = Math.max(.2, R.w / Math.max(1, R.h));
    var fr = H.frameAt(O.F, cl(O.ct, O.F[0].t, O.F[O.F.length - 1].t)); if (!fr || !fr.p) return; var show = H.showFromFr(fr, st || { sc: [0, 0] }); show.ft = H.ftAt(O.F, O.ct);
    var ctx = { pk: fr.p, cluster: clusterOf(show, fr.p), gy: O.gy, dir: O.dir, side: O.side, t: O.t, pan: O.pan, zoom: O.zoom }, sp = specFor(O.kind, ctx);
    rigStep(O.rig, O.kind, sp, Math.max(.001, dt), .7, sp.bnd); applyRig(v, O.cam, O.rig, aspect);
    var spr0 = v.spr, dt0 = v._dt, off0 = v._offMask; v.spr = O.spr; v.rep = O.fake; v._dt = Math.max(1e-4, dt); v._noPose = false; v._offMask = 0; var hs0 = v.hcSeen, hr0 = v.hcRun; v.hcSeen = O.hcs; v.hcRun = O.hcr;
    try { v.place(show); } finally { O.hcs = v.hcSeen; O.hcr = v.hcRun; v.hcSeen = hs0; v.hcRun = hr0; v.spr = spr0; v.rep = null; v._dt = dt0; v._offMask = off0; }
    gl.setScissorTest(true); gl.setViewport(R.x, R.H - R.y - R.h, R.w, R.h); gl.setScissor(R.x, R.H - R.y - R.h, R.w, R.h); gl.clear(true, true, true); gl.render(v.scene, O.cam); gl.setScissorTest(false); gl.setViewport(0, 0, R.W, R.H); O.passes++;
    // keep the clip for the scorebox screens
    v._tvClip = O;
  }

  // ---------- gentle overhead cinematic + intermission pans + scorebox TV cam ----------
  function startCine(v, why) {
    var tv = F8.tvcam > 0 && !v.phone && !OVL.perf.tvOff, seq = tv ? [['CINE', 5], ['TVBOX', 4.5], ['TVTOP', 3.5], ['CINE', 30]] : [['CINE', 60]];
    v._cine = { on: true, t: 0, seq: seq, rig: newRig(), side: v._ov ? v._ov.side : 1, dir: v._ov ? v._ov.dir : 1, why: why }; v._holdTill = now() + (F8.ovhold || 7) * 1000; v._ovFade = .25;
  }
  function cineKind(c) { var t = c.t, a = 0; for (var i = 0; i < c.seq.length; i++) { a += c.seq[i][1]; if (t < a) return c.seq[i][0]; } return c.seq[c.seq.length - 1][0]; }
  function cineCam(v, c, st, dt, W, Hh) {
    c.t += dt; var kind = c.kind118 || cineKind(c), pk = st.p || [.5, L / 2], ctx = { pk: pk, cluster: clusterOf(st, pk), gy: c.dir > 0 ? L - GYv : GYv, dir: c.dir, side: c.side, t: c.t, pan: [0, 0], zoom: 1 }, sp = specFor(kind, ctx);
    rigStep(c.rig, kind, sp, dt, .9, sp.bnd); var cam = v.persp; applyRig(v, cam, c.rig, W / Hh); v._tvOn = (kind === 'TVBOX' || kind === 'TVTOP') && F8.tvcam > 0 && !OVL.perf.tvOff; c.cur = kind; return cam;
  }
  var oIC = R3.prototype.interCam;

  // ---------- intermission (period end) ----------
  function imBegin(v, st) { v._im118 = { t: 0, stage: 'beat', exitT: null, clips: null }; v._holdTill = now() + 60000; dom(v).stats.style.display = 'none'; }
  function popc(m) { var n = 0; while (m) { n += m & 1; m >>>= 1; } return n; }
  function imTick(v, st, dt) {
    var M = v._im118; if (!M) return; var d = dom(v); M.t += dt; var fs = st.fs118, off = fs ? fs[1] | 0 : 0;
    if (M.stage === 'beat' && M.t >= (F8.whbeat || 1.4)) {
      M.stage = 'stats'; var sc = st.sc || [0, 0], sg = st.sg7 || [0, 0], per = Math.max(1, (st.per || 2) - 1), ps = ['1ST', '2ND', '3RD', '4TH', '5TH'][per - 1] || per + 'TH';
      d.stats.innerHTML = '<h2>PERIOD OVER</h2><div style="opacity:.8;margin-bottom:6px">' + ps + ' PERIOD</div><table><tr><td></td><td style="color:#ff5a6e">RED</td><td style="color:#3aa8ff">BLUE</td></tr><tr><td>GOALS</td><td>' + sc[0] + '</td><td>' + sc[1] + '</td></tr><tr><td>SHOTS ON GOAL</td><td>' + sg[0] + '</td><td>' + sg[1] + '</td></tr></table>'; d.stats.style.display = 'block'; }
    if (M.stage === 'stats') { if (off && M.exitT == null) M.exitT = M.t; if (popc(off) >= 8 || (M.exitT != null && M.t - M.exitT > 7) || M.t > (F8.whbeat || 1.4) + (F8.igather || 3.2) + 12) { M.stage = 'montage'; M.mT = 0; d.stats.style.display = 'none'; startPans(v); startMontage(v, st); } }
    else if (M.stage === 'montage') { M.mT += dt; if ((!v._ov || v._ov.phase === 'gone') && M.mT > 1.5 && M.clipsStarted) { M.stage = 'done'; M.doneT = 0; } else if (!M.clipsStarted && M.mT > 4) { M.stage = 'done'; M.doneT = 0; } }
    else if (M.stage === 'done') { M.doneT = (M.doneT || 0) + dt; if (M.doneT > .4) { v._holdTill = 0; M.stage = 'end'; } }
    if (M.t > 45 && M.stage !== 'end') { v._holdTill = 0; M.stage = 'end'; d.stats.style.display = 'none'; }
  }
  function startPans(v) { v._cine = { on: true, t: 0, seq: [['TABLEPAN', 90]], rig: newRig(), side: 1, dir: 1, why: 'intermission' }; v._ovFade = .2; }
  function startMontage(v, st) {
    var HLc = (v.hl || []).slice().sort(function (a, b) { return b.s - a.s; }).slice(0, F8.imont || 3).sort(function (a, b) { return a.t - b.t; }), clips = [];
    HLc.forEach(function (c) { if (!c.F || c.F.length < 4) return; var te = Math.max(c.F[0].t + .5, Math.min(c.F[c.F.length - 1].t - .5, c.t || c.F[0].t + 1)); clips.push({ F: c.F, t0: te - .5, t1: te + .5, team: c.team }); });
    if (!clips.length) return; var c0 = clips[0]; v._im118.clipsStarted = true;
    openOvl(v, { F: c0.F, t0: c0.t0, t1: c0.t1, team: c0.team, mode: 'montage', clips: clips, speed: .25, lockSpeed: .25, kindI: 0, side: 1 });
  }

  // ---------- goal ----------
  function goalBegin(v, team) { var nl = v.nets && v.nets[team] && v.nets[team].userData.light; if (nl) { nl.t = 4.5; nl.rep = true; } v._ovPend = { team: team, due: v.clock + (F8.whbeat || 1.4) }; v._holdTill = now() + ((F8.whbeat || 1.4) + 3) * 1000; }
  function goalOpen(v, st, team) {
    var F = (v.hist || []).slice(); if (F.length < 4) { startCine(v, 'nohist'); return; } var tG = GH.tGoalOf(F, team), last = F[F.length - 1].t, len = F8.ovlen || 3, t0 = Math.max(F[0].t, tG - len * .7 - (F8.ovpre || 0)), t1 = Math.min(last, tG + len * .3 + .2 + (F8.ovpost || 0)); var AN = B.replayAnchor125 ? B.replayAnchor125(F, team, tG) : null; if (AN) { t0 = AN.t0; t1 = AN.t1; tG = AN.tDrop; }   // v0.9.125 anchored goal replay
    if (t1 - t0 < .8) { startCine(v, 'short'); return; } openOvl(v, { F: F, t0: t0, t1: t1, team: team, mode: 'goal', speed: F8.ovspd, kindI: 0, side: sideOf(F, tG) });
  }

  // ---------- poses: gear dip (puck-down frame) + jump catch ----------
  function fx118(v, st, dt) {
    if (!st) return; var mode = v.rep ? 'rep' : 'live', X = v._fxm = v._fxm || {}; if (X.mode !== mode) { X.mode = mode; X.gp = st.gp ? st.gp[1] : null; X.jc = st.jc ? st.jc[1] : null; }
    var gp = st.gp, jc = st.jc, rr = v.rr ? v.rr() : 1, fr = 1 / 30, i;
    if (gp && gp[1] !== X.gp) { X.gp = gp[1]; (v._dip = v._dip || {})[gp[0]] = { n: Math.max(1, gp[3] | 0) }; v._dipN = (v._dipN || 0) + 1; }
    if (jc && jc[1] !== X.jc) { X.jc = jc[1]; (v._jmp = v._jmp || {})[jc[0]] = { t: 0, hang: (jc[3] || 4) * fr, caught: jc[2] | 0, lift: 0 }; v._jmpN = (v._jmpN || 0) + 1; }
    for (i in v._dip) { var D0 = v._dip[i]; if (--D0.n >= 0) { v.applyPose(+i, 'HP_puckDown', 1); v._dipPoses = (v._dipPoses || 0) + 1; } else delete v._dip[i]; }
    for (i in v._jmp) { var J = v._jmp[i]; J.t += dt * rr; var up = fr, hg = up + J.hang, land = hg + fr, tail = J.caught ? land + 2 * fr : land;
      if (J.t < land) { v.applyPose(+i, 'HP_reachHigh', 1); J.lift = J.t < up ? .04 * sm(J.t / up) : J.t < hg ? .04 : 0; v._jmpFrames = (v._jmpFrames || 0) + 1; }
      else if (J.t < tail) { v.applyPose(+i, J.caught ? 'HP_puckDown' : 'HP_reachHigh', J.t < land + fr ? 1 : .5); J.lift = 0; }
      else delete v._jmp[i]; }
  }

  // ---------- install (after the 0.9.117 boot hooks so this layer is outermost) ----------
  function install() {
    if (R3.prototype._ovl118i) return true; if (!R3.prototype._gs110 || !R3.prototype.startGoalSeq || !R3.prototype.interCam) return false; R3.prototype._ovl118i = 1;
    var oSGS = R3.prototype.startGoalSeq; R3.prototype.startGoalSeq = function (team) { if (!(F8.ovl > 0)) return oSGS.apply(this, arguments); goalBegin(this, team); };
    var oIM = R3.prototype.imStart; R3.prototype.imStart = function (st) { if (!(F8.ovl > 0) || !(F8.fsfree > 0) || (st && st.ov >= 0)) return oIM.apply(this, arguments); this.rep = null; this.wrOn = false; this.wrQ = []; imBegin(this, st); };
    R3.prototype.interCam = function (cam, st, dt, W, Hh) { var c = this._cine; if (c && c.on && st && !(st.ov >= 0) && F8.ovl > 0) return cineCam(this, c, st, dt, W, Hh); return oIC.apply(this, arguments); };
    var oSP = R3.prototype.skPose; R3.prototype.skPose = function () { if (this._noPose) return; return oSP.apply(this, arguments); };
    var oFP = R3.prototype.fightPlace; R3.prototype.fightPlace = function () { if (this._noPose) return; return oFP.apply(this, arguments); };
    var oHC = R3.prototype.hcatch; R3.prototype.hcatch = function (st, dt) { var r = oHC.apply(this, arguments); try { fx118(this, st, dt); } catch (e) { if (!this._fxE) { this._fxE = 1; try { console.error('[v0.9.122 fx]', e); } catch (e2) { } } } return r; };
    var oPl = R3.prototype.place; R3.prototype.place = function (st) { var r = oPl.apply(this, arguments); try { var J = this._jmp, m = this._offMask | 0, i; if (J && !this._noPose) for (i in J) { var p = this.pl[+i]; if (p && J[i].lift) p.position.y += J[i].lift; } if (this.pl) for (i = 0; i < 12; i++) if (this.pl[i]) this.pl[i].visible = !(m & (1 << i)); } catch (e) { } return r; };
    var oDC = R3.prototype.domeCam; if (oDC) R3.prototype.domeCam = function () { var r = oDC.apply(this, arguments); if (this._tvOn && this.board) this.board.g.visible = true; return r; };
    var oEnd = R3.prototype.endRep;
    var oHold = B.REPHOLD; B.REPHOLD = function () { var r = B._r3; if (r && ((r._ov && r._ov.phase !== 'gone') || (r._holdTill && r._holdTill > now()) || r._ovPend)) return true; return oHold ? oHold() : false; };
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var v = this, t0 = now(); B._r3 = v;
      if (!(F8.ovl > 0) || !st) return oRen.apply(this, arguments);
      var d = dom(v), pg = !!st.pg;
      // frame-time EMA (real intervals) for the auto-disable guard
      if (v._lastRT) { var ft = t0 - v._lastRT; if (ft < 500) OVL.perf.ema += (ft - OVL.perf.ema) * .06; } v._lastRT = t0;
      // pending goal: wait out the whistle beat, then open the window
      if (v._ovPend && v.clock >= v._ovPend.due) { var tg = v._ovPend.team; v._ovPend = null; try { goalOpen(v, st, tg); } catch (e) { if (!OVL.err) { OVL.err = String(e); try { console.error('[v0.9.122 goal]', e); } catch (e2) { } } } }
      if (v._im118) { try { imTick(v, st, dt); } catch (e) { if (!OVL.err) { OVL.err = String(e); try { console.error('[v0.9.122 im]', e); } catch (e2) { } } } }
      ovTick(v, st, dt);
      var O = v._ov, active = !!(O && O.phase !== 'gone'), c = v._cine;
      if (c && c.on && !pg) { c.on = false; v._tvOn = false; v._cine = null; v._ovFade = .3; if (v._im118 && v._im118.stage !== 'end') { v._im118 = null; d.stats.style.display = 'none'; } }
      else if (!pg && v._ovPend) { v._ovPend = null; }
      if (!pg && v._im118) { v._im118 = null; d.stats.style.display = 'none'; v._holdTill = 0; }
      if (!pg && active) { O.phase = 'close'; O.t = .12; O.why = 'live'; OVL.closed++; d.skip.style.display = d.loop.style.display = d.view.style.display = 'none'; if (v.resetGkReplay) v.resetGkReplay(); if (v._im118) { v._im118.stage = 'end'; } }
      v._offMask = st.fs118 ? st.fs118[1] | 0 : 0;
      // TV screen replay frame due?
      var tvOn = !!(v._tvOn && v.board && v._tvClip && !OVL.perf.tvOff), tvDue = false;
      if (tvOn) { v._tvAcc = (v._tvAcc || 0) + dt; if (v._tvAcc >= 1 / Math.max(5, F8.tvfps)) { tvDue = true; } }
      v._noPose = active || tvDue || (tvOn && v._tvLast);
      var r = oRen.apply(this, arguments); v._noPose = false;
      if (active) { try { ovPass(v, st, dt); } catch (e) { if (!OVL.err) { OVL.err = String(e); try { console.error('[v0.9.122 pass]', e); } catch (e2) { } } v.rep = null; } }
      if (tvDue) { try { tvPass(v, st, v._tvAcc); } catch (e) { if (!OVL.err) { OVL.err = String(e); try { console.error('[v0.9.122 tv]', e); } catch (e2) { } } v.rep = null; } v._tvAcc = 0; v._tvLast = true; }
      if (v._tvOn) tvFaces(v, st, dt); else v._tvLast = false;
      // soft fade when the camera system hands back to the normal view
      if (v._ovFade > 0) { v._ovFade = Math.max(0, v._ovFade - dt); d.fade.style.opacity = String(Math.min(.55, v._ovFade * 2.2)); } else if (d.fade.style.opacity !== '0') d.fade.style.opacity = '0';
      d.back.style.display = active && O.phase !== 'close' ? 'block' : 'none';
      var hid = active && O.phase !== 'gone'; if (hid !== !!v._pbHid) { v._pbHid = hid; ['ztppb', 'ztpChip', 'fbBtn'].forEach(function (id) { var pb = D.getElementById(id); if (pb) pb.style.visibility = hid ? 'hidden' : ''; }); }   // hide Feedback / playbar so they don't cover LOOP or eat tap-out; restore when the window closes
      // perf guard: sustained bad frame time turns the heavy scorebox screens off
      perfGuard(v, dt);
      OVL.perf.last = now() - t0; return r;
    };
    return true;
  }
  function perfGuard(v, dt) {   // sustained bad frame time turns the heavy scorebox screens off
    if (v._tvOn && OVL.perf.ema > (F8.tvbad || 32)) { v._tvBad = (v._tvBad || 0) + dt; if (v._tvBad > 2.5) { OVL.perf.tvOff = true; OVL.perf.reason = 'frame time ' + OVL.perf.ema.toFixed(1) + ' ms'; v._tvOn = false; if (v._cine) { v._cine.seq = [['CINE', 60]]; v._cine.rig.kind = null; } } } else v._tvBad = 0;
  }
  OVL.perfGuard = function (dt) { perfGuard(B._r3, dt); };
  // ---------- scorebox screens (render-to-texture, low res, ~tvfps) ----------
  function tvPass(v, st, acc) {
    var O = v._tvClip; if (!O || !O.F || O.F.length < 2) return; var res = Math.max(128, Math.min(512, F8.tvres | 0 || 320)), gl = v.gl;
    if (!v._tvRT || v._tvRT.width !== res) { if (v._tvRT) v._tvRT.dispose(); v._tvRT = new THREE.WebGLRenderTarget(res, Math.round(res * .5625), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }); v._tvCam = new THREE.PerspectiveCamera(48, 16 / 9, .01, 40); v._tvRig = newRig(); v._tvSpr = []; v._tvT = O.t0; }
    var rate = O.rate || .5; v._tvT += acc * rate; if (v._tvT > O.t1) v._tvT = O.t0;
    var fr = H.frameAt(O.F, cl(v._tvT, O.F[0].t, O.F[O.F.length - 1].t)); if (!fr || !fr.p) return; var show = H.showFromFr(fr, st); var ctx = { pk: fr.p, cluster: clusterOf(show, fr.p), gy: O.gy, dir: O.dir, side: O.side, t: v._tvT, pan: [0, 0], zoom: 1 }, sp = specFor('OVERHEAD', ctx);
    rigStep(v._tvRig, 'OVERHEAD', sp, Math.max(.001, acc), .5, sp.bnd); applyRig(v, v._tvCam, v._tvRig, 16 / 9);
    var spr0 = v.spr, dt0 = v._dt, off0 = v._offMask, fake = O.fake; v.spr = v._tvSpr; v.rep = fake; v._dt = Math.max(1e-4, acc); v._noPose = false; v._offMask = 0; var rate0 = fake.rate; fake.rate = rate; var hs0 = v.hcSeen, hr0 = v.hcRun; v.hcSeen = v._tvHcs; v.hcRun = v._tvHcr;
    try { v.place(show); } finally { v._tvHcs = v.hcSeen; v._tvHcr = v.hcRun; v.hcSeen = hs0; v.hcRun = hr0; v.spr = spr0; v.rep = null; v._dt = dt0; v._offMask = off0; fake.rate = rate0; }
    gl.setRenderTarget(v._tvRT); gl.clear(true, true, true); gl.render(v.scene, v._tvCam); gl.setRenderTarget(null); OVL.tvFrames = (OVL.tvFrames || 0) + 1;
  }
  function tvFaces(v, st, dt) {
    var b = v.board; if (!b || !b.faces) return; v._tvTime = (v._tvTime || 0) + dt; var T = v._tvTime, have = !!(v._tvRT && v._tvClip && !OVL.perf.tvOff), rtt = have ? v._tvRT.texture : null; try { v.drawBoard(st); } catch (e) { }
    b.faces.forEach(function (m, k) { var ph = ((T * .35 + k * .27) % 1), show = have && ph > .15 && ph < .75, gl = Math.abs(ph - .15) < .035 || Math.abs(ph - .75) < .035; if (gl && Math.random() < .5) show = !show; var tex = show ? rtt : b.tx; if (m.map !== tex) { m.map = tex; m.needsUpdate = true; } m.color.setScalar(show && gl ? 1.25 : .92 + .08 * Math.sin(T * 9 + k)); });
    OVL.tvShown = b.faces.map(function (m) { return m.map === rtt && !!rtt ? 'replay' : 'stats'; });
  }
  B.OVL.open = function (o) { var v = B._r3; return v ? openOvl(v, o) : null; };
  B.OVL.close = function (why) { var v = B._r3; return v ? closeOvl(v, why || 'api') : false; };
  B.OVL.cycle = function () { var v = B._r3; if (v) cycleView(v); };
  B.OVL.trim = function (t0, t1) { var v = B._r3, O = v && v._ov; if (!O) return null; if (t0 != null) O.t0 = cl(t0, O.t0min, O.t1 - .6); if (t1 != null) O.t1 = cl(t1, O.t0 + .6, O.t1max); if (O.ct < O.t0) O.ct = O.t0; if (O.ct > O.t1) O.ct = O.t1; O.trimN = (O.trimN || 0) + 1; return { t0: O.t0, t1: O.t1, t0min: O.t0min, t1max: O.t1max, base0: O.base0, base1: O.base1 }; };
  B.OVL.state = function () { var v = B._r3, O = v && v._ov; return O ? { phase: O.phase, kind: O.kind, speed: O.speed, loop: O.loop, ct: O.ct, t0: O.t0, t1: O.t1, t0min: O.t0min, t1max: O.t1max, base0: O.base0, base1: O.base1, trimN: O.trimN || 0, zoom: O.zoom, pan: O.pan.slice(), passes: O.passes, scale: O.scale, mode: O.mode } : null; };
  B.OVL.specFor = specFor; B.OVL.rigStep = rigStep; B.OVL.newRig = newRig;
  if (!install()) { var tries = 0, iv = setInterval(function () { if (install() || ++tries > 60) clearInterval(iv); }, 250); }
})(window);
