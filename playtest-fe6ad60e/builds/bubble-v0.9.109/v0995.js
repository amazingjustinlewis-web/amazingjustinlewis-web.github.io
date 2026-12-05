/* v0.9.95 view/UI layer (sim tricks live in simfx_v0995.js).
   - Replay mode, saved in localStorage 'bh-replay': 'normal' (v0.9.94 replays), 'gc' (goalie cam), 'off' (goal banner only).
     ?replay=normal|gc|off overrides for the session. In-game chip (bottom-left) cycles it.
   - Goalie cam: the last 5 s before the goal from three slow 3/4 rails around the defending goalie
     (dolly / slow pan, goalie + puck framed to ~1/3-2/3 of the frame), last part in slow motion.
   - Whip-spin calming on every non-cut replay shot: camera turn rate capped (?calm=deg/s, default 60; 0 = off)
     and camera travel capped. BH995.audit records the raw peak turn rate per shot kind before the cap.
   - Intro: the anthem line-up shot (was H*8 high, heads at the bottom edge) now sits low at about chest height.
   - Puck tilt / wobble / spin: simfx_v0995.js drives the existing disc model (st.pn), which v0981.js already draws.
   - AI vs AI: pad button + ?aivai=1 (pad_v0995.html), ?aivai=1 on the TV starts the watch mode. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, THREE = root.THREE, Q = location.search || '';
  if (!R3 || !B || !THREE) return;
  var L = (B.GEO && B.GEO.L) || B.L || 2, GY = (B.GEO && B.GEO.GY) || B.GY;
  function qn(n, d) { var m = new RegExp('[?&]' + n + '=([0-9.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(u) { u = cl(u, 0, 1); return u * u * (3 - 2 * u); }
  function L3(x, y, h) { return new THREE.Vector3(y, h || 0, x); }
  function Pw(view, x, y, h) { return view.G.localToWorld(L3(x, y, h)); }
  var MODES = ['normal', 'gc', 'off'], NAMES = { normal: 'Normal', gc: 'Goalie cam', off: 'Off' };
  var qm = /[?&]replay=(normal|gc|off)/.exec(Q);
  function mode() { if (qm) return qm[1]; var m = null; try { m = localStorage.getItem('bh-replay'); } catch (e) {} return MODES.indexOf(m) >= 0 ? m : 'normal'; }
  function setMode(m) { qm = null; try { localStorage.setItem('bh-replay', m); } catch (e) {} paintChip(); }
  var CALM = { deg: qn('calm', 60), v: 1.6 };
  var GC = { pre: 5, hold: 1.0, rate3: .5 };
  var API = root.BH995 = { mode: mode, setMode: setMode, calm: CALM, gc: GC, audit: {}, last: null };

  /* ---------- chip ---------- */
  var chip = null;
  function paintChip() { if (chip) chip.textContent = '\u23EA Replay: ' + NAMES[mode()]; }
  function mkChip() {
    if (chip || !document.body) return;
    chip = document.createElement('button'); chip.id = 'bhReplayChip';
    chip.style.cssText = 'position:fixed;right:8px;top:calc(env(safe-area-inset-top,0px) + 170px);z-index:60;font:600 12px system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.35);border-radius:14px;padding:5px 10px;opacity:.8;touch-action:manipulation';
    function cyc(e) { e.preventDefault(); e.stopPropagation(); var i = MODES.indexOf(mode()); setMode(MODES[(i + 1) % 3]); }
    chip.addEventListener('pointerdown', function (e) { e.stopPropagation(); }, true);
    chip.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
    chip.addEventListener('click', cyc);
    document.body.appendChild(chip); paintChip();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mkChip); else mkChip();

  /* ---------- frames ---------- */
  function trimReset(F) {
    var out = [], i;
    for (i = 0; i < F.length; i++) { var f = F[i]; if (!f || !f.p) continue; if (out.length && !(f.t > out[out.length - 1].t + 1e-4)) continue; out.push(f); }
    while (out.length > 3) {
      var a = out[out.length - 1], b = out[out.length - 2];
      var atC = Math.hypot(a.p[0] - .5, a.p[1] - L / 2) < .06, jump = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]);
      if (atC && (jump > .05 || Math.hypot(a.p[0] - .5, a.p[1] - L / 2) < .02)) out.pop(); else break;
    }
    return out;
  }
  function goalieOf(fr, gy) {
    var bi = -1, bd = 1e9, i, TR = B.TR;
    for (i = 0; i < TR.length; i++) {
      if (TR[i].k !== 'G' || !fr.u) continue;
      var q = B.pos(TR[i], fr.u[i]), o = fr.o && fr.o[i] ? fr.o[i] : [0, 0], x = q[0] + o[0], y = q[1] + o[1], d = Math.abs(y - gy);
      if (d < bd) { bd = d; bi = i; API._g = [x, y]; }
    }
    return bi >= 0 ? API._g.slice() : [.5, gy];
  }
  function buildGC(view, team) {
    var F = trimReset((view.hist || []).slice());
    if (F.length < 20) return false;
    var t1 = F[F.length - 1].t;
    F = F.filter(function (f) { return f.t >= t1 - GC.pre; });
    if (F.length < 20) return false;
    var last = F[F.length - 1], k, hk;
    for (k = 1; k <= 10; k++) { var h = {}; for (hk in last) if (Object.prototype.hasOwnProperty.call(last, hk)) h[hk] = last[hk]; h.t = t1 + GC.hold * k / 10; h.p = last.p.slice(); F.push(h); }
    var D = t1 - F[0].t, end = D + GC.hold, a = Math.max(.6, D - 2.8), b = Math.max(a + .5, D - 1.0);
    var sg = Math.random() < .5 ? 1 : -1;
    var gyN = team ? L - GY : GY;
    var Rp = { F: F, team: team, t: 0, wait: view.phone ? 1.0 : 1.2, gy: gyN, dir: team ? 1 : -1, gc995: 1, sgn: sg,
      segs: [[0, a, 1, 'gc1'], [a, b, .8, 'gc2'], [b, end, GC.rate3, 'gc3']], _playCenter: [.5, gyN] };
    var wall = Rp.wait; for (k = 0; k < Rp.segs.length; k++) wall += (Rp.segs[k][1] - Rp.segs[k][0]) / Rp.segs[k][2] + .3;
    Rp._wall = wall; if (root.BHSET) root.BHSET.cap = Math.max(root.BHSET.cap || 0, wall + .6);
    view.rep = Rp; API.last = { kind: 'gc', D: D, wall: wall, segs: Rp.segs };
    return true;
  }
  function hideRep(view) { try { ['.b3rep', '.b3bars'].forEach(function (k) { var e = view.d.querySelector(k); if (e) e.style.opacity = 0; }); } catch (e) {} }

  /* ---------- goalie-cam rail ---------- */
  var RAIL = {
    gc1: { az0: 62, az1: 40, el: 19, fov: 40, fill: .42 },
    gc2: { az0: -52, az1: -30, el: 13, fov: 38, fill: .52 },
    gc3: { az0: 24, az1: 10, el: 8, fov: 34, fill: .62 }
  };
  function gcCam(view, kind, fr, Rp, dt, cut) {
    var cam = view.persp, P = RAIL[kind], seg = null, i;
    for (i = 0; i < Rp.segs.length; i++) if (Rp.segs[i][3] === kind) seg = Rp.segs[i];
    if (cut || Rp._gcK !== kind) { Rp._gcK = kind; Rp._gcT = 0; } else Rp._gcT += (dt || 0) * (seg ? seg[2] : 1);
    var u = seg ? cl(Rp._gcT / ((seg[1] - seg[0]) || 1), 0, 1) : 0;
    var gy = Rp.gy, fwd = gy < L / 2 ? 1 : -1, g = goalieOf(fr, gy), p = fr.p, H = view.introH || .1;
    var dx = p[0] - g[0], dy = p[1] - g[1], dd = Math.hypot(dx, dy);
    var w = dd > .45 ? .45 * .5 / dd : .5;   // puck far away: lean the frame toward the goalie
    var cx = g[0] + dx * w, cy = g[1] + dy * w;
    var span = Math.max(H * 1.3, Math.min(.75, dd * (w * 2) + .07));
    var fov = P.fov, dist = cl(span / (2 * Math.tan(fov * Math.PI / 360) * P.fill), .2, 1.0);
    var az = (P.az0 + (P.az1 - P.az0) * ease(u)) * Rp.sgn * Math.PI / 180;
    var S = Rp.gcs;
    if (cut || !S) S = Rp.gcs = { cx: cx, cy: cy, d: dist };
    else { var kc = 1 - Math.exp(-dt * 2.2), kd = 1 - Math.exp(-dt * 1.3); S.cx += (cx - S.cx) * kc; S.cy += (cy - S.cy) * kc; S.d += (dist - S.d) * kd; }
    var vx = Math.sin(az), vy = Math.cos(az) * fwd;
    var camX = cl(S.cx + vx * S.d, -.12, 1.12), camY = cl(S.cy + vy * S.d, -.15, L + .15), camH = Math.max(.035, S.d * Math.tan(P.el * Math.PI / 180) + H * .3);
    if (!isFinite(camX + camY + camH + S.cx + S.cy)) return view.persp;
    cam.position.copy(Pw(view, camX, camY, camH));
    cam.up.set(0, 1, 0);
    cam.lookAt(Pw(view, S.cx, S.cy, H * .42 + (fr.z || 0) * .3));
    cam.fov = fov; if (cam.near > .02) cam.near = .02; cam.far = 40; cam.updateProjectionMatrix();
    Rp._gcInfo = { kind: kind, u: u, dist: S.d, span: span, g: g, p: p.slice() };
    return cam;
  }

  /* ---------- whip-spin calming ---------- */
  var qa = new THREE.Quaternion(), va = new THREE.Vector3();
  function wscale(view) { if (!view._ws995) view._ws995 = Pw(view, 0, 0, 0).distanceTo(Pw(view, 1, 0, 0)) || 1; return view._ws995; }
  function calm(view, cam, Rp, kind, dt, cut) {
    if (!cam || !Rp) return;
    var C = Rp._c995;
    if (cut || !C || !(dt > 0)) { Rp._c995 = { q: cam.quaternion.clone(), p: cam.position.clone() }; return; }
    var ang = C.q.angleTo(cam.quaternion), rate = ang / dt * 180 / Math.PI;
    var A = API.audit[kind] = API.audit[kind] || { peak: 0, n: 0, capped: 0 };
    A.n++; if (rate > A.peak) A.peak = Math.round(rate);
    if (CALM.deg > 0) {
      var maxA = CALM.deg * Math.PI / 180 * dt;
      if (ang > maxA) { A.capped++; qa.copy(C.q).slerp(cam.quaternion, maxA / ang); cam.quaternion.copy(qa); }
      va.copy(cam.position).sub(C.p); var md = CALM.v * wscale(view) * dt, dl = va.length();
      if (dl > md) cam.position.copy(C.p).addScaledVector(va, md / dl);
      cam.updateMatrixWorld();
    }
    C.q.copy(cam.quaternion); C.p.copy(cam.position);
  }

  function hook(R) {
    if (!R || !R.prototype || R.prototype._v995) return;
    var P = R.prototype; P._v995 = 1;
    var oGoal = P.goal;
    P.goal = function (team) {
      var r = oGoal ? oGoal.apply(this, arguments) : undefined;
      if (this.reelOn) return r;
      var m = mode();
      if (m === 'gc') { if (!buildGC(this, team) && this.rep && this.rep.cine) this.rep = null; }
      else if (m === 'off' && this.rep && !this.rep.hl) {
        var Rp = this.rep;
        this.rep = { F: (Rp.F && Rp.F.length ? Rp.F : trimReset((this.hist || []).slice())), team: team, t: 0, wait: this.phone ? 1.0 : 1.2, segs: [], gy: team ? L - GY : GY, dir: team ? 1 : -1, off995: 1 };
        if (!this.rep.F.length) this.rep = null;
        hideRep(this);
      }
      if (this.rep) API.last = API.last && API.last.kind === 'gc' && m === 'gc' ? API.last : { kind: m, segs: this.rep.segs };
      return r;
    };
    var oShot = P.shot;
    P.shot = function (kind, fr, Rp, dt, cut) {
      if (dt > .05) dt = .05;
      var cam = (Rp && Rp.gc995 && RAIL[kind]) ? gcCam(this, kind, fr, Rp, dt, cut) : (oShot ? oShot.apply(this, arguments) : this.persp);
      calm(this, cam || this.persp, Rp, kind, dt, cut);
      return cam;
    };
  }
  hook(R3);

  /* ---------- intro line-up reframe ---------- */
  function hookIntro() {
    var I = root.BHI; if (!I || I._v995 || !I.cam) return !!(I && I._v995);
    I._v995 = 1;
    var oCam = I.cam, T = I.T || { look: 7, beat: 12.03, unzip: 10.9 }, cam2 = null;
    var LO = { h: qn('introh', 2.6), aim: qn('introaim', .5), back: qn('introback', 1.25), fov: qn('introfov', 44) };
    API.intro = LO;
    I.cam = function (r, c0, st, dt, W, H0) {
      var c = oCam.apply(this, arguments);
      if (!c || !I.on || !I.on()) return c;
      var t = I.time ? I.time() : 0, mat = I.mode && I.mode() === 'mature' && (!root.ZTP || !root.ZTP.mode || root.ZTP.mode() === 'mature');
      if (!(t >= T.look && t < T.beat - .45)) return c;
      if (mat && t >= T.unzip) return c;
      var H = r.introH || .1, G = r.G;
      function wp(x, y, h) { return G.localToWorld(new THREE.Vector3(y, h, x)); }
      var a2 = (t - T.look) * .08;
      c.position.copy(wp(.5 + Math.sin(a2) * .12, 1 - LO.back, H * LO.h));
      c.lookAt(wp(.5, 1, H * LO.aim));
      c.fov = LO.fov; c.updateProjectionMatrix();
      return c;
    };
    return true;
  }
  if (!hookIntro()) { var ni = 0, iv = setInterval(function () { if (hookIntro() || ++ni > 100) clearInterval(iv); }, 100); }

  /* ---------- TV: ?aivai=1 starts watch mode ---------- */
  if (/[?&]aivai=1/.test(Q) && !/pad/.test(location.pathname)) {
    var na = 0, ia = setInterval(function () { var T = root.BHT; if (T && T.startWatch && T.R3) { clearInterval(ia); try { T.startWatch(); } catch (e) {} } if (++na > 100) clearInterval(ia); }, 200);
  }
})(window);
