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
  B.hlockTick = function () { var F = B.F117; if (!orig || !F || !(F.hlock > 0)) return false; var ms = Math.max(3, Math.min(20, +F.hlockms || 6)); ours = 1; var r = false; try { r = orig.call(nav, ms); } catch (e) { } ours = 0; return r; };
  var oRen = R3.prototype.render, last = -1, lastT = -1e9, tries = 0;
  R3.prototype.render = function (st, dt, opt) {
    var r = oRen.apply(this, arguments);
    try {
      var h = opt && opt.held != null ? opt.held : -1, c = st ? st.c : -1, live = st && !this.rep && !(st.pg) && !(st.pause > 0);
      if (live && h >= 0 && c === h && last !== h) { var nw = (root.performance && performance.now()) || Date.now(); if (nw - lastT > 250) { lastT = nw; tries++; B.hlockTick(); B.hlockN = (B.hlockN || 0) + 1; } }
      last = live && h >= 0 && c === h ? h : -1;
    } catch (e) { }
    return r;
  };
})(window);
