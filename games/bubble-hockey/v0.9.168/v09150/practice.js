/* Bubble Hockey v0.9.150 — Consolidated Goalie Practice Room */

/* ---- gkfat_v09102.js ---- */
/* v0.9.102 GOALIE ENDURANCE / FATIGUE (sim side, Node-safe). PRACTICE ROOM ONLY for now (not loaded by the main game pages).
   Per goalie energy E (1 fresh .. 0 spent):
     drain: every shot on him (drShot), every save (drSave), lateral pushes (drLat x his slide speed), scaled by drain (?gfdrain);
     recover: on whistles (recWh x recover) and in calm play (no shot on him for calmT s, recCalm x recover) (?gfrec).
   Fatigue f = (1 - E) x effect (?gfeff): pose reaction delay x (1 + 1.6 f), big save poses held longer (GM.hold x (1 + 1.2 f)),
     shot read-delay + .10 f s, lateral speed x (1 - .22 f).
   RATTLED after conceding: rattleT s (?gfrt), strength rattle (?gfrs): + .12 s pose delay, more overshoot (jumpy), +.08 s read delay, fading out.
   SCRAMBLED when flurryN shots hit him inside flurryWin s (?gfflurry): scrT s at strength scr (?gfscr): + .10 s pose delay, lateral x (1 - .25 s), overshoot up.
   ?gkfat=1 turns it on when this file is loaded (practice toggle does the same). */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B || !B.Sim) return; var S = B.Sim.prototype, TR = B.TR, L = B.L || 2, GY = B.GY;
  var Q = (typeof location !== 'undefined' && location.search) || '';
  function qn(k, d) { var m = Q.match(new RegExp('[?&]' + k + '=([\\d.]+)')); return m ? parseFloat(m[1]) : d; }
  var F = B.GKF = { on: /[?&]gkfat=1/.test(Q), drain: qn('gfdrain', 1), recover: qn('gfrec', 1), effect: qn('gfeff', 1), rattleT: qn('gfrt', 3), rattle: qn('gfrs', 1), flurryN: qn('gfflurry', 3), flurryWin: 3, scrT: 2.2, scr: qn('gfscr', 1),
    pin: qn('gfpin', -1), drShot: .045, drSave: .035, drLat: .03, recWh: .12, recCalm: .05, calmT: 3.5, G: [null, null] };
  function gs(t) { return F.G[t] || (F.G[t] = { E: 1, rat: 0, scr: 0, shots: [], calm: 0, lastU: null }); }
  F.reset = function () { F.G = [null, null]; };
  F.state = function (t) { var g = gs(t); return { E: g.E, fat: (1 - g.E) * F.effect, rattled: g.rat, scrambled: g.scr }; };
  function gk(t) { for (var i = 0; i < 12; i++) if (TR[i].k === 'G' && TR[i].t === t) return i; return -1; }
  var oStep = S.step;
  S.step = function (dt) {
    if (!F.on || !(dt > 0) || (root.PRAC && root.PRAC.sim && root.PRAC.sim !== this)) { var r0 = oStep.apply(this, arguments); return r0; }
    if (F.pin >= 0) { gs(0).E = F.pin; gs(1).E = F.pin; }
    var GK = B.GK || {}, GM = B.GM || {}, M = B.GKM || {}, base = { pd: GK.poseDelay, sr: GK.shotReact, lat: GK.latSpd, latT: GK.latSpdT, hold: GM.hold, os: M.overshoot };
    // the goalie the puck is coming at sets the shared pose dials; lateral speed is per team
    var dT = this.p && this.p[1] < L / 2 ? (gk(1) >= 0 && B.pos(TR[gk(1)], .5)[1] < L / 2 ? 1 : 0) : (gk(1) >= 0 && B.pos(TR[gk(1)], .5)[1] < L / 2 ? 0 : 1), A = this.gkfEff = [0, 1].map(function (t) { var g = gs(t), f = (1 - g.E) * F.effect, rk = g.rat > 0 ? Math.min(1, g.rat / Math.max(.1, F.rattleT)) * F.rattle : 0, sk = g.scr > 0 ? Math.min(1, g.scr / F.scrT) * F.scr : 0;
      return { f: f, rk: rk, sk: sk, pd: (base.pd || 0) * (1 + 1.6 * f) + .12 * rk + .10 * sk, sr: (base.sr || 0) + .10 * f + .08 * rk, lat: (base.lat || 1.38) * Math.max(.4, 1 - .22 * f - .25 * sk), hold: (base.hold != null ? base.hold : .55) * (1 + 1.2 * f), os: (base.os != null ? base.os : .5) * (1 + .8 * rk + .6 * sk) }; });
    var e = A[dT]; GK.poseDelay = e.pd; GK.shotReact = e.sr; GK.latSpdT = [A[0].lat, A[1].lat]; if (GM) GM.hold = e.hold; if (M) M.overshoot = e.os;
    var v0 = this.v ? [this.v[0], this.v[1]] : [0, 0], sc0 = this.sc ? [this.sc[0], this.sc[1]] : [0, 0], ev0 = this.ev, pg0 = !!this.pg;
    var r; try { r = oStep.apply(this, arguments); } finally { GK.poseDelay = base.pd; GK.shotReact = base.sr; GK.latSpdT = base.latT; if (GM) GM.hold = base.hold; if (M) M.overshoot = base.os; }
    var clk = this.clk || 0, me = this;
    [0, 1].forEach(function (t) { var g = gs(t), gi = gk(t); if (gi < 0) return; var ny = B.pos(TR[gi], .5)[1] < L / 2 ? GY : L - GY;   // the net this goalie guards
      // new shot at him: puck goes fast toward his net and crosses the goal line inside the mouth (+ margin)
      var sp = Math.hypot(me.v[0], me.v[1]), sp0 = Math.hypot(v0[0], v0[1]), dir = ny < L / 2 ? -1 : 1, head = me.v[1] * dir > 0;
      if (sp > 1.0 && head && !(sp0 > 1.0 && v0[1] * dir > 0 && Math.abs(Math.atan2(me.v[1], me.v[0]) - Math.atan2(v0[1], v0[0])) < .2) && Math.abs(me.p[1] - ny) < .95) {
        var x = me.p[0] + me.v[0] * (ny - me.p[1]) / me.v[1]; if (Math.abs(x - .5) < (B.GW || .077) * 1.6) { g.E = Math.max(0, g.E - F.drShot * F.drain); g.shots.push(clk); g.calm = 0; me.gkfShots = (me.gkfShots || 0) + 1; } }
      g.shots = g.shots.filter(function (c) { return clk - c <= F.flurryWin; }); if (g.shots.length >= F.flurryN && g.scr <= 0) { g.scr = F.scrT; g.shots = []; var s1 = me.stat = me.stat || {}; s1.scrambled = (s1.scrambled || 0) + 1; }
      if (me.ev !== ev0 && /save|glove|padsave/.test(String(me.ev || '')) && Math.abs(me.p[1] - ny) < .35) g.E = Math.max(0, g.E - F.drSave * F.drain);
      var u = me.u[gi]; if (g.lastU != null) { var lat = Math.abs(u - g.lastU) * (TR[gi].len || .2) / dt; g.E = Math.max(0, g.E - F.drLat * F.drain * Math.min(3, lat) * dt); } g.lastU = u;
      if (me.pg || pg0) g.E = Math.min(1, g.E + F.recWh * F.recover * dt);
      else { g.calm += dt; if (g.calm > F.calmT) g.E = Math.min(1, g.E + F.recCalm * F.recover * dt); }
      if (g.rat > 0) g.rat = Math.max(0, g.rat - dt); if (g.scr > 0) g.scr = Math.max(0, g.scr - dt); });
    // conceding: scorer k -> the other team's goalie is rattled
    if (this.sc) for (var k = 0; k < 2; k++) if (this.sc[k] > sc0[k]) { var g2 = gs(1 - k); g2.rat = F.rattleT; var s2 = this.stat = this.stat || {}; s2.rattled = (s2.rattled || 0) + 1; }
    return r;
  };
  var oReset = S.reset; S.reset = function () { var r = oReset.apply(this, arguments); F.reset(); return r; };
})(typeof window !== 'undefined' ? window : globalThis);


/* ---- practice_core_v09100.js ---- */
/* v0.9.100 (copy of practice_core_v0999.js): practice never whistles on a net pop (NETP.whistle = false), so Reset Net is manual.
   v0.9.99 (copy of practice_core_v0998.js): Justin's liked v0.9.98 settings as defaults; pose delay / ease, net stability, glove deflect dials; per-shot height override; Reset Net.
   v0.9.98 (copy of practice_core_v0997.js): real awareness/memory, reaction delay, lateral speed, hold-duration.
   v0.9.97 (copy of practice_core_v0996.js): goalie-possession dials, rapid fire with extra pucks left in play (each retired puck keeps running in its own cloned Sim with the goalie slaved to the main one), randomized target/angle.
   v0.9.96 Goalie Practice Room: pure sim side (Node-safe). Drives a normal Bubble.Sim with every skater parked off the ice,
   a puck that spawns from the ether at a chosen distance/angle and a shot you aim with sliders. The goalie (the one defending y = GY) runs on his normal AI + pose layer.
   Outcome per shot: goal / save / post / bar / other, recorded in PRAC.shots. */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B || !B.Sim) return;
  var L = B.L || 2, GY = B.GY, TR = B.TR, G0 = B.GK ? B.GK.latSpd : 1.38;
  var DIST = { close: .16, mid: .38, half: .56, red: L / 2 - GY - .02 };   // "a few feet" in front, mid, halfway to the red line, the red line
  var SPIN = [[0, 0, 0], [0, 0, 28], [16, 7, 0], [10, 6, 22], [-16, -8, -28]], SPIN_NAMES = ['flat', 'rotational', 'tumble', 'mix', 'reverse'];
  var P = root.PRAC = {
    S: { target: 1.23, angle: -49, spin: .95, power: .8, height: .45, dist: 'mid', chain: true, auto: false, awareness: 'precise', blend: 1, fatReset: 10, maxSlow: 20, memory: .33,
         netW: .160, netH: .076, post: .5, mesh: .6, coll: .5, air: 3, cyl: true, cam: 'wide',
         gloveR: .002, feetR: .0022, capSpd: 1, pull: .6, shake: 1.4, rapid: false, rapidT: 1.25, rapidRand: true, reactMs: 0, latSpd: 1.38, holdDur: 2.6, accelMs: 150, slide: 2, overshoot: .5, mom: true,
         poseDelay: .2, dropDelay: .05, blockH: .5, poseEase: .35, stab: .55, deflect: .6 },
    extra: [], MAXX: 14, ov: null,
    sim: null, gi: -1, ph: 'idle', pt: 0, shots: [], cur: null, lastFire: -99, chainN: 0, evSeen: null, spec: {}, onEnd: null, REF: 2.8 };
  P.spinName = function (s) { var k = Math.max(0, Math.min(4, s * 4)), i = Math.min(3, Math.floor(k)), u = k - i; return u < .12 ? SPIN_NAMES[i] : u > .88 ? SPIN_NAMES[i + 1] : SPIN_NAMES[i] + '\u2192' + SPIN_NAMES[i + 1] + ' ' + Math.round(u * 100) + '%'; };
  P.spinVec = function (s) { var k = Math.max(0, Math.min(4, s * 4)), i = Math.min(3, Math.floor(k)), u = k - i, a = SPIN[i], b = SPIN[i + 1]; return [0, 1, 2].map(function (j) { return a[j] + (b[j] - a[j]) * u; }); };
  P.init = function (sim) {
    P.sim = sim; if (B.NETP) B.NETP.whistle = false; sim.ai = [true, true]; sim.reset(); sim.ai = [true, true]; var best = 9, i;
    for (i = 0; i < 12; i++) if (TR[i].k === 'G') { var q = B.pos(TR[i], .5); if (q[1] < best) { best = q[1]; P.gi = i; } }
    P.netBase = { h: P.S.netH, w: P.S.netW }; P.gkBase = G0; return P;
  };
  /* spawn geometry: distance clamped so sharp angles stay inside the boards */
  P.geom = function (an) {
    var S = P.S, th = (an == null ? S.angle : an) * Math.PI / 180, D = DIST[S.dist] || .38, sn = Math.sin(th), cs = Math.cos(th), lim = .43;
    if (Math.abs(sn) * D > lim) D = lim / Math.abs(sn);
    var x = .5 + D * sn, y = GY + D * cs, ymax = L / 2 - .01; if (y > ymax) { D = (ymax - GY) / Math.max(.2, cs); x = .5 + D * sn; y = GY + D * cs; }
    return { D: D, x: x, y: y, lineAng: 90 - Math.abs(S.angle) };
  };
  P.aimX = function (tg) { return .5 + (tg == null ? P.S.target : tg) * (B.GW || .07); };
  P.speed = function () { var S = P.S, m = 1; if (S.chain && P.sim && (P.sim.clk || 0) - P.lastFire < 3) m = 1 + .1 * Math.min(6, P.chainN + 1); return Math.max(.2, S.power * P.REF) * m; };
  P.fire = function (force, ov) {
    var s = P.sim; if (!s) return false; if (P.ph !== 'idle') { if (!force) return false; P.retire(); P.ph = 'idle'; }
    var S = P.S, g = P.geom(ov ? ov.angle : null), clk = s.clk || 0; P.ov = ov || null;
    P.chainN = clk - P.lastFire < 3 ? Math.min(6, P.chainN + 1) : 0; P.lastFire = clk;
    s.p = [g.x, g.y]; s.v = [0, 0]; s.z = 0; s.vz = 0; s.c = -1; s.pg = false; s.launch = false; s.inBox = -1; s.pause = 0; s.msg = ''; s.air = false; s.to = -1; s.gm = s.gm;
    s.pn = [0, 0, 1]; s.pw = P.spinVec(S.spin).slice();
    P.cur = { n: P.shots.length + 1, g: g, height: ov && ov.height != null ? ov.height : null, aim: ov ? ov.target : S.target, ang: ov ? ov.angle : S.angle, spin: P.spinName(S.spin), pw: S.power, chainN: P.chainN, sp: P.speed(), out: null, t0: null };
    if (s.gkRx) { for (var ti = 0; ti < 2; ti++) { s.gkRx[ti].shot = 0; s.gkRx[ti].shotUntil = 0; s.gkRx[ti].until = 0; } } P.ph = 'spawn'; P.pt = 0; P.evSeen = null; P.sc0 = s.sc[0] + s.sc[1]; return true;
  };
  P.launch = function () {
    var s = P.sim, c = P.cur, g = c.g, ax = P.aimX(c.aim), dx = ax - s.p[0], dy = GY - s.p[1], d = Math.hypot(dx, dy) || 1, sp = c.sp;
    s.v = [dx / d * sp, dy / d * sp]; var NH = (B.BOX && B.BOX.NH) || .045, tt = d / sp, zT = NH * (c.height != null ? c.height : P.S.height); s.vz = Math.max(0, Math.min(1.1, (zT + 1.75 * tt * tt) / Math.max(.05, tt))); s.z = .001;
    c.speed = sp; P.ph = 'flight'; P.pt = 0;
  };
  P.pre = function (dt) {
    var s = P.sim, i; for (i = 0; i < 12; i++) { if (TR[i].k === 'G') continue; s.o[i] = [9, 9]; if (s.dn) s.dn[i] = 0; if (s.ko) s.ko[i] = [0, 0]; }
    s.time = 170; s.per = 1; if (s.over >= 0) s.over = -1; s.msg = ''; s.pause = 0; s.pg = false;
    if (P.ph === 'spawn') { s.v = [0, 0]; s.vz = 0; s.z = 0; s.c = -1; }
    if (P.ph === 'idle') { s.c = -1; s.to = -1; s.p = [.5, L / 2]; s.v = [0, 0]; s.vz = 0; s.z = 0; s.inBox = -1; s.air = false; }
    if (P.ph === 'settle' && P.cur && P.cur.out === 'goal') { s.v = [0, 0]; s.vz = 0; }
  };
  P.post = function (dt) {
    var s = P.sim, c = P.cur; P.pt += dt; var ev = s.ev;
    if (P.ph === 'spawn') { if (P.pt > .35) P.launch(); return; }
    if (P.ph === 'flight' || P.ph === 'settle') {
      if (ev && ev !== P.evSeen) { P.evSeen = ev; var k = String(ev);
        if (/^goal/.test(k) && !c.out) c.out = 'goal'; else if (/save|glove|padsave/.test(k) && !c.out) { c.out = 'save'; c.saveT = P.pt; } else if (/post/.test(k)) c.post = (c.post || 0) + 1; else if (/bar/.test(k)) c.bar = (c.bar || 0) + 1; else if (/mesh/.test(k)) c.mesh = (c.mesh || 0) + 1; }
      if (!c.out && s.sc[0] + s.sc[1] > P.sc0) c.out = 'goal';
      if (c.out && P.ph === 'flight') { P.ph = 'settle'; P.pt = 0; }
      var sp = Math.hypot(s.v[0], s.v[1]), still = sp < .06 && (s.z || 0) < .004;
      if (P.ph === 'flight' && (P.pt > 5 || (P.pt > .4 && still) || s.p[1] > L / 2 + .2)) { c.out = c.out || (c.post || c.bar ? 'post/bar' : 'miss'); P.ph = 'settle'; P.pt = 0; }
      if (P.ph === 'settle' && P.pt > (c.out === 'goal' ? .9 : 1.0)) { var done = c; done.out = done.out || 'miss'; if (P.S.rapid && done.out !== 'goal') P.retire(true); P.ph = 'idle'; P.cur = null; P.shots.push(done); P.sim.v = [0, 0]; if (P.onEnd) P.onEnd(done); }
    }
  };
  P.stats = function () { var n = P.shots.length, o = { n: n, goal: 0, save: 0, miss: 0, play: P.extra.length }; P.shots.concat(P.cur ? [P.cur] : []).forEach(function (c) { if (c.out === 'goal') o.goal++; else if (c.out === 'save') o.save++; else if (c.out) o.miss++; }); return o; };
  /* ---- extra pucks: a retired puck keeps living in a cloned Sim whose goalie is slaved to the main one ---- */
  function dclone(x) { if (Array.isArray(x)) return x.map(dclone); if (x && typeof x === 'object') { var o = {}; Object.keys(x).forEach(function (k) { if (typeof x[k] !== 'function') o[k] = dclone(x[k]); }); return o; } return x; }
  P.cloneSim = function () { var s = P.sim, c = Object.create(Object.getPrototypeOf(s)); Object.keys(s).forEach(function (k) { if (typeof s[k] !== 'function') c[k] = dclone(s[k]); }); return c; };
  P.retire = function (settled) {
    var s = P.sim, c = P.cur; if (!s || !c || c.out === 'goal' && settled) { return; }
    var x = P.cloneSim(); if (x.c >= 0) { var fw = x.p[1] < L / 2 ? 1 : -1; x.c = -1; x.cool = P.gi; x.coolT = .5; x.v = [0, fw * .06]; x.z = 0; x.vz = 0; }
    x.ai = [false, false]; var rec = c; if (!settled) { rec.out = rec.out || null; P.shots.push(rec); P.cur = null; if (P.onRetire) P.onRetire(rec); }
    var tk = { sim: x, rec: rec, sc0: x.sc[0] + x.sc[1], ev: x.ev, still: 0, t: 0, dead: 0 };
    P.extra.push(tk); while (P.extra.length > P.MAXX) P.extra.shift(); };
  P.slave = function (x) { var s = P.sim, i = P.gi, t = TR[i].t; x.u[i] = s.u[i]; if (s.o && x.o) x.o[i] = s.o[i] ? s.o[i].slice() : s.o[i]; if (s.gm && x.gm) x.gm[t] = s.gm[t].slice(); if (s.gr && x.gr) x.gr[t] = s.gr[t]; x.dn[i] = 0; };
  P.stepX = function (dt) {
    var i, k, tk, x, c, ev;
    for (k = P.extra.length - 1; k >= 0; k--) { tk = P.extra[k]; x = tk.sim; tk.t += dt;
      for (i = 0; i < 12; i++) { if (TR[i].k === 'G') continue; x.o[i] = [9, 9]; if (x.dn) x.dn[i] = 0; if (x.ko) x.ko[i] = [0, 0]; }
      x.time = 170; x.per = 1; if (x.over >= 0) x.over = -1; x.msg = ''; x.pause = 0; x.pg = false; P.slave(x);
      x.step(dt); P.slave(x); x.msg = ''; x.pause = 0; c = tk.rec; ev = x.ev;
      if (c && ev && ev !== tk.ev) { tk.ev = ev; var kk = String(ev); if (/^goal/.test(kk)) c.out = 'goal'; else if (/save|glove|padsave/.test(kk) && !c.out) c.out = 'save'; else if (/post/.test(kk)) c.post = (c.post || 0) + 1; }
      if (x.sc[0] + x.sc[1] > tk.sc0) { tk.sc0 = x.sc[0] + x.sc[1]; if (c) { c.out = 'goal'; c.reb = 1; } tk.dead = tk.dead || .6; }
      if (tk.dead) { tk.dead -= dt; if (tk.dead <= 0) { P.extra.splice(k, 1); continue; } }
      var sp = Math.hypot(x.v[0], x.v[1]); if (c && !c.out && sp < .06 && tk.t > 1) c.out = 'miss'; }
  };
  P.clearX = function () { P.extra.length = 0; };
  P.resetNet = function () { if (B.NETP) B.NETP.reset(); };
  P.setNet = function (h, w, mesh, pf) { if (B.setNet) B.setNet(h, w, mesh, pf); };
})(typeof window !== 'undefined' ? window : globalThis);


/* ---- practice_v09141.js ---- */
/* v0.9.98 Goalie Practice Room (copy of practice_v0997.js): 1/2-frame blend, high-catch pose, real awareness/memory/react/latSpd/holdDur, collider min 0.1.
   v0.9.97 Goalie Practice Room (copy of practice_v0996.js): goalie possession dials, rapid fire (pucks stay in play), live-sized net sync. Sim side is practice_core_v0997.js. */
(function (root) {
  'use strict';
  var B = root.Bubble, P = root.PRAC, R3c = root.Bubble3D, THREE = root.THREE, Q = location.search || '';
  if (!B || !P || !R3c || !THREE) return;
  var $ = function (i) { return document.getElementById(i); }, L = B.L || 2, GY = B.GY, S = P.S, sim = new B.Sim(), V = new root.BubbleView(), cv = $('cv'), R3 = null;
  P.init(sim);
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function L3(x, y, h) { return new THREE.Vector3(y, h || 0, x); }
  function Pw(v, x, y, h) { return v.G.localToWorld(L3(x, y, h)); }
  function size() { V.fit(innerWidth, innerHeight, innerHeight * .1, true, innerHeight * .08); } addEventListener('resize', size); size();
  var AIR = B.AIR995, CYL = B.CYL995, GK994 = root.BH994, MODES = ['straight', '34L', '34R', 'medium', 'wide', 'top', 'cine'], MN = { straight: 'Straight-on', '34L': '3/4 L', '34R': '3/4 R', medium: 'Medium', wide: 'Wide', top: '3/4 top-down', cine: 'Cinematic' };
  var RC = ['34L', 'straight', 'cine'], RCN = { '34L': '3/4', straight: 'straight-on', cine: 'cinematic' };   // replay camera cycle
  var RS = { spd: .25, ci: 0, active: false };
  var tcam = 0, rfT = 0, xp = [];

  /* ---------------- camera ---------------- */
  function camTarget(mode, t, st) {
    var gx = .5, gy = GY, p = st && st.p ? st.p : [.5, GY + .3], az = 0, dist = .75, h = .13, look = [.5 + (p[0] - .5) * .25, GY + .02 + (p[1] - GY) * .12, .04], fov = 42;
    if (mode === 'straight') { az = 0; dist = .78; h = .13; }
    else if (mode === '34L') { az = -38; dist = .8; h = .15; }
    else if (mode === '34R') { az = 38; dist = .8; h = .15; }
    else if (mode === 'medium') { az = 0; dist = .5; h = .1; fov = 40; look = [.5 + (p[0] - .5) * .2, GY + .05, .035]; }
    else if (mode === 'wide') { az = 0; dist = 1.55; h = .55; fov = 46; look = [.5, GY + .3, 0]; }
    else if (mode === 'top') { az = 24; dist = .62; h = .78; fov = 44; look = [.5, GY + .14, .0]; }
    else if (mode === 'cine') { az = Math.sin(t * .3) * 58; dist = .72 + .14 * Math.sin(t * .17); h = .12 + .07 * Math.sin(t * .23 + 1); fov = 38; }
    var a = az * Math.PI / 180;
    return { pos: [gx + Math.sin(a) * dist, gy + Math.cos(a) * dist, h], look: look, fov: fov };
  }
  function applyCam(view, mode, st, dt) {
    var cam = view.persp, c = camTarget(mode, tcam, st), wp = Pw(view, c.pos[0], c.pos[1], c.pos[2]), wl = Pw(view, c.look[0], c.look[1], c.look[2]);
    if (!view._pc || view._pcm !== mode && false) view._pc = { p: wp.clone(), l: wl.clone(), f: c.fov };
    var k = 1 - Math.exp(-(dt || .016) * 4), K = view._pc; K.p.lerp(wp, k); K.l.lerp(wl, k * 1.4); K.f += (c.fov - K.f) * k;
    cam.position.copy(K.p); cam.up.set(0, 1, 0); cam.lookAt(K.l); cam.fov = K.f; cam.aspect = innerWidth / innerHeight; cam.near = .02; cam.far = 40; cam.updateProjectionMatrix(); return cam;
  }

  /* ---------------- R3 hooks ---------------- */
  var P3 = R3c.prototype, oTop = P3.setTop, oShot = P3.shot, oPlace = P3.place, oGoal = P3.goal, oRen = P3.render;
  P3.setTop = function (st, dt) { oTop.apply(this, arguments); tcam += dt || 0; return applyCam(this, S.cam, st, dt); };
  P3.shot = function (kind, fr, Rp, dt, cut) { if (Rp && Rp.prac) { tcam += 0; return applyCam(this, RC[RS.ci], fr, dt); } return oShot.apply(this, arguments); };
  P3.goal = function (team) { var nl = this.nets && this.nets[team] && this.nets[team].userData.light; if (nl) { nl.t = 1.2; nl.rep = false; } };
  var prev = null, pvel = null, imp = null, spawnK = 1;
  P3.place = function (st) {
    var r = oPlace.apply(this, arguments), g = P.gi, i;
    for (i = 0; i < this.pl.length; i++) if (this.pl[i]) this.pl[i].visible = (i === g);
    var pk = this.puck, dt = this._dt || .016, rate = this.rep && this.rep.cur ? this.rep.cur[2] : 1;
    if (pk && st && st.p) {
      var v = prev ? [(st.p[0] - prev[0]) / Math.max(1e-4, dt * rate), (st.p[1] - prev[1]) / Math.max(1e-4, dt * rate)] : null, sp = v ? Math.hypot(v[0], v[1]) : 0;
      if (v && pvel) { var ps = Math.hypot(pvel[0], pvel[1]), dv = [v[0] - pvel[0], v[1] - pvel[1]], dm = Math.hypot(dv[0], dv[1]);
        if (ps > .3 && dm > ps * .45 && st.z < .03 && !(imp && imp.t < .06)) imp = { t: 0, n: [dv[0] / dm, dv[1] / dm], a: Math.min(.5, .2 + dm * .06) }; }
      prev = st.p.slice(); pvel = v;
      var sx = 1, sy = 1, sz = 1;
      if (imp) { imp.t += dt * rate; var sq = 5 / 60, jg = 9 / 60, a = imp.a, f;
        if (imp.t < sq) f = Math.sin(imp.t / sq * Math.PI / 2); else if (imp.t < sq + jg) { var u = (imp.t - sq) / jg; f = Math.cos(u * Math.PI * 4) * (1 - u); } else { imp = null; f = 0; }
        if (imp) { var nx = imp.n[0], ny = imp.n[1]; sx = 1 - a * f * ny * ny; sz = 1 - a * f * nx * nx; sy = 1 + a * f * .35; } }
      pk.visible = P.ph !== 'idle' || RS.active;
      var sp0 = spawnK < 1 ? Math.max(.02, spawnK) : 1; pk.scale.set(sx * sp0, sy * sp0, sz * sp0);
    }
    if (root.BH_fixShadow) root.BH_fixShadow(this, st);
    return r;
  };
  /* ---------------- net / goalie live settings ---------------- */
  function applyNet() {
    var R = R3; if (!R || !R.nets) return;
    P.setNet(S.netH, S.netW, .6 - S.mesh * .58, S.coll);
    root.BH_NET = root.BH_NET || { post: 1 }; root.BH_NET.post = S.post; if (root.BH_NET.sync) root.BH_NET.sync(R);   // v0997_net.js rebuilds frame/back wall/funnel from the live sim size (no group scaling)
  }
  function applyGoalie() {
    var C = GK994 && GK994.cfg; if (C) { var fr = 24 / S.blend; C.rateIn = fr * 1.0; C.rateOut = fr * .34; C.fTau = Math.max(.3, S.fatReset / 3); C.ease = S.poseEase; }
    if (B.GK) { var F = 0, gk = R3 && R3.pl[P.gi] && R3.pl[P.gi].userData.sk && R3.pl[P.gi].userData.sk.gk; if (gk && gk.dbg994) F = cl(gk.dbg994[4] || 0, 0, 1);
      B.GK.latSpd = (S.latSpd || P.gkBase) * (1 - S.maxSlow / 100 * F); B.GK.shotReact = (S.reactMs || 0) / 1000; B.GK.poseDelay = S.poseDelay; B.GK.dropDelay = S.dropDelay; if (B.GM) B.GM.blockH = S.blockH; B.GK.poseEase = S.poseEase; B.GK.aware = S.awareness || 'precise'; B.GK.memory = S.memory; P.fatigue = F; }
    var K = B.GKP; if (K) { K.gloveR = S.gloveR; K.feetR = S.feetR; K.maxSpd = S.capSpd; K.pull = S.pull; K.shake = S.shake; K.holdDur = S.holdDur; K.deflect = S.deflect; }
    if (B.NETP) B.NETP.stab = cl(S.stab, 0, 1);
    var M = B.GKM; if (M) { M.on = S.mom !== false; M.accelMs = S.accelMs; M.slide = S.slide; M.overshoot = S.overshoot; }
    root.BH_BLEND = S.blend; if (R3c && R3c.GM2 && R3c.GM2.fr) { R3c.GM2.fr[5] = Math.min(2, S.blend); R3c.GM2.fr[7] = Math.min(2, S.blend); }
    if (AIR) { AIR.k = S.air; AIR.x = Math.max(0, (S.air - 1) * 2); } if (CYL) CYL.on = !!S.cyl;
  }

  /* ---------------- UI ---------------- */
  var css = document.createElement('style'); css.textContent = [
    'body{margin:0;background:#0c1226;overflow:hidden;font-family:system-ui,Segoe UI,sans-serif;color:#fff}',
    '#ztpSetup,#bhLiveStats,#bhScore,#fthud,#bhReplayChip,.ztp-end{display:none!important}','.pz{position:fixed;z-index:20;font-size:12px;text-shadow:0 1px 2px #000}', '.pz label{display:block;opacity:.9;margin-bottom:2px;font-weight:600;letter-spacing:.3px}',
    '.pz input[type=range]{width:100%;height:26px;margin:0}', '.hs{left:36%;right:30%;top:12px}', '.hb{left:20%;right:20%;bottom:12px}',
    '.vs{width:44vh;height:46px;top:50%;transform-origin:center}', '.vl{left:34px;transform:translate(-50%,-50%) rotate(-90deg)}', '.vr{right:34px;left:auto;transform:translate(50%,-50%) rotate(-90deg)}',
    '.pb{background:rgba(10,16,34,.72);border:1px solid rgba(255,255,255,.28);color:#fff;border-radius:10px;padding:6px 10px;font:600 12px system-ui;cursor:pointer;touch-action:manipulation}', '.pb.on{background:#2f6fe0;border-color:#9cc2ff}',
    '#cams{left:66px;top:10px;display:flex;flex-wrap:wrap;gap:5px;max-width:330px}', '#gear{right:12px;top:10px;font-size:18px;padding:6px 12px}',
    '#set{right:64px;top:52px;width:260px;max-height:52vh;overflow-y:auto;background:rgba(8,12,28,.9);border:1px solid #6b86c9;border-radius:12px;padding:10px;display:none}', '#set select,#set input[type=text]{width:100%;box-sizing:border-box;background:#101a3a;color:#fff;border:1px solid #567;border-radius:6px;padding:4px;margin-bottom:6px}',
    '#set .row{display:flex;gap:5px;margin-bottom:6px}', '#set .row .pb{flex:1}', '#rep{right:64px;top:52px;width:260px;text-align:center}', '#rep .rbig{width:100%;font:800 20px system-ui;padding:12px;border-radius:22px;border:3px solid #fff;background:linear-gradient(180deg,#ff8fb8,#ff4f8b);box-shadow:0 6px 0 #b0285d,0 0 18px #ff4f8b88;cursor:pointer;color:#fff}',
    '#rep .rbig:active{transform:translateY(3px);box-shadow:0 3px 0 #b0285d}', '#rep .rbig[disabled]{filter:grayscale(.8);opacity:.5}', '#rep .sm{display:flex;gap:6px;margin-top:6px;align-items:center}',
    '#rn{left:calc(50% + 100px);bottom:80px;z-index:30}#rn button{font:800 15px system-ui;padding:12px 16px;border-radius:24px;border:3px solid #ffd27a;background:#7a4a00;color:#fff;cursor:pointer;box-shadow:0 2px 10px #000a;white-space:nowrap}#rn button.off{background:#c0392b;border-color:#fff;animation:rnp .7s infinite alternate}@keyframes rnp{to{transform:scale(1.08)}}', '#net{left:312px;top:96px;width:176px;max-height:min(272px,calc(100vh - 380px));overflow-y:auto;background:rgba(8,12,28,.7);border:1px solid #567;border-radius:10px;padding:8px}', '#shoot{left:50%;bottom:78px;transform:translateX(-50%);font:800 22px system-ui;padding:12px 34px;border-radius:30px;border:3px solid #fff;background:linear-gradient(180deg,#5fd18a,#1f9d57);box-shadow:0 5px 0 #0d6b38;color:#fff;cursor:pointer;touch-action:manipulation}',
    '#ro{left:66px;top:96px;width:236px;background:rgba(8,12,28,.72);border:1px solid #567;border-radius:10px;padding:8px;font:10px/1.3 ui-monospace,Consolas,monospace;white-space:pre}', '#spd{right:64px;bottom:62px;width:200px}', '#rf{left:50%;bottom:142px;transform:translateX(-50%);width:250px;background:rgba(8,12,28,.72);border:1px solid #567;border-radius:10px;padding:7px}', '#bRF.on{background:#d8344c;border-color:#ffb0b8}', '#out{left:50%;top:60px;transform:translateX(-50%);font:800 28px system-ui;opacity:0;transition:opacity .25s;pointer-events:none}',
    '@media (max-width:700px){#cams{left:56px;top:6px;max-width:250px}#cams .pb{padding:4px 7px;font-size:11px}#gear{right:8px;top:6px}.hs{left:56px;right:56px;top:84px}#ro{display:none}#set{right:50px;top:46px;width:210px;max-height:60vh}#rep{right:50px;top:auto;bottom:178px;width:150px}#rep .rbig{font-size:14px;padding:8px;border-width:2px}#net{left:50px;bottom:150px;width:128px;padding:5px}#net label{font-size:10px}#shoot{bottom:62px;font-size:18px;padding:8px 24px}#rf{bottom:112px;width:200px;padding:5px}#spd{right:50px;bottom:118px;width:150px}.hb{left:56px;right:56px;bottom:8px}.vs{width:40vh}.vl{left:26px}.vr{right:26px}}'
  ].join('\n'); document.head.appendChild(css);
  function html(id, cls, inner, style) { var d = document.createElement('div'); d.id = id; d.className = cls || ''; if (style) d.style.cssText = style; d.innerHTML = inner; document.body.appendChild(d); return d; }
  html('t', 'pz hs', '<label id="lT"></label><input id="sT" type="range" min="-1.4" max="1.4" step=".01" value="0">');
  html('b', 'pz hb', '<label id="lP"></label><input id="sP" type="range" min="0" max="1.5" step=".01" value="1">');
  html('l', 'pz vs vl', '<label id="lA"></label><input id="sA" type="range" min="-85" max="85" step="1" value="0">');
  html('r', 'pz vs vr', '<label id="lS" style="text-align:right"></label><input id="sS" type="range" min="0" max="1" step=".01" value="0">');
  html('cams', 'pz', MODES.map(function (m) { return '<button class="pb" data-cam="' + m + '">' + MN[m] + '</button>'; }).join(''));
  html('gear', 'pz pb', '\u2699');
  html('set', 'pz', '<label>Distance</label><select id="xD"><option value="close">a few feet in front</option><option value="mid">mid</option><option value="half">halfway</option><option value="red">red line</option></select>'
    + '<label>Goalie awareness</label><div class="row" id="xAw"><button class="pb" data-v="precise">precise</button><button class="pb" data-v="broad">broad</button><button class="pb" data-v="wide">wide</button></div>'
    + '<label>Pose blend (frames)</label><div class="row" id="xBl"><button class="pb" data-v="1">1</button><button class="pb" data-v="2">2</button><button class="pb" data-v="3">3</button><button class="pb" data-v="5">5</button><button class="pb" data-v="12">12</button></div>'
    + '<label>Fatigue full reset (s)</label><input id="xFr" type="text" value="5"><label>Max slowdown %</label><input id="xMs" type="text" value="50"><label>Memory window (s)</label><input id="xMm" type="text" value="0.33">'
    + '<label>Positional reaction delay (ms)</label><input id="xRd" type="text" value="0"><label>Max lateral speed</label><input id="xLs" type="text" value="1.38"><label>Hold duration (s)</label><input id="xHd" type="text" value="2.6">'
    + '<label style="color:#ffd27a">Pose reaction</label><label>Pose reaction delay (s)</label><input id="xPd" type="text" value="0.2"><label>Pose ease time (s)</label><input id="xPe" type="text" value="0.35"><label>Capture drop delay (s)</label><input id="xDd" type="text" value="0.05"><label>Block height (x net, low puck = block)</label><input id="xBh" type="text" value="0.5"><label>High-save glove deflect (0-1)</label><input id="xDf" type="text" value="0.6">'
    + '<label style="color:#ffd27a">Goalie momentum</label><div class="row"><button class="pb" id="xMom">momentum: on</button></div><label>Accel ramp (ms)</label><input id="xAc" type="text" value="150"><label>Slide drift</label><input id="xSl" type="text" value="1.0"><label>Overshoot</label><input id="xOv" type="text" value="0.22">'
    + '<label>Shot height (x net height)</label><input id="xH" type="text" value="0.45"><label>Lift / deflection (puckair)</label><input id="xAir" type="text" value="1.5"><label>Puck collider size x <i style="opacity:.6">(min 0.1)</i></label><input id="xCo" type="text" value="0.50">'
    + '<label style="color:#ffd27a">Goalie possession (v0.9.97)</label><label>Glove capture radius</label><input id="xGl" type="text" value="0.035"><label>Feet capture radius</label><input id="xFe" type="text" value="0.022">'
    + '<label>Max capture speed (feet zone)</label><input id="xCs" type="text" value="0.9"><label>Influence pull strength</label><input id="xPu" type="text" value="0.6"><label>Shake-loose intensity (checks / hacks)</label><input id="xSh" type="text" value="1.4">'
    + '<div class="row"><button class="pb" id="xCy">true-cylinder: off</button><button class="pb" id="xCh">3 s chain +10%: on</button></div><div class="row"><button class="pb" id="xAu">auto-fire: off</button></div>'
    + '<div style="opacity:.6;font-size:11px">stubs (UI only): per-surface bounce, peg jostle, reach/pad size</div>');
  html('rep', 'pz', '<button class="rbig" id="bR">Replay last 0</button><div class="sm"><button class="pb" id="bC">Clear</button><span id="rN" style="flex:1;text-align:right;opacity:.8"></span></div>', '');
  html('net', 'pz', '<label style="color:#8fc2ff">Net width <span id="nW"></span></label><input id="sNW" type="range" min=".06" max=".30" step=".002">'
    + '<label style="color:#8fc2ff">Net height <span id="nH"></span></label><input id="sNH" type="range" min=".02" max=".15" step=".001">'
    + '<label style="color:#ffb25a">Post thickness <span id="nP"></span></label><input id="sNP" type="range" min=".5" max="3" step=".05" value="1" style="accent-color:#ff9a2a">'
    + '<label style="color:#6be3c5">Mesh density <span id="nM"></span></label><input id="sNM" type="range" min="0" max="1" step=".01" value=".6" style="accent-color:#2ad1a8">'
    + '<label style="color:#ffd27a">Net stability <span id="nS"></span><i style="opacity:.6"> (low = tight, pops off easy \u00b7 high = loose rattle, stays on)</i></label><input id="sNS" type="range" min="0" max="1" step=".01" value=".55" style="accent-color:#ffd27a">'
    + '<div class="row" style="margin-top:6px"><button class="pb" id="bJNet" title="w 0.138 · h 0.072 · post x0.75">Justin net</button><button class="pb" id="bRN" style="flex:1">Reset Net</button></div>');
  html('rn', 'pz', '<button id="bRN2" title="Put the net back on its dowels (key: R)">\u21ba Reset Net</button>');
  html('shoot', 'pz', 'SHOOT', ''); $('shoot').className = ''; $('shoot').style.cssText = ''; var sh = $('shoot'); sh.id = 'shoot'; sh.setAttribute('style', ''); sh.style.zIndex = 21; sh.style.position = 'fixed';
  html('spd', 'pz', '<label>Replay speed <span id="rS"></span></label><input id="sR" type="range" min=".1" max="1.5" step=".05" value=".25">');
  html('ro', 'pz', '<div id="roT" style="overflow:hidden"></div><button class="pb" id="bCopy" style="margin-top:6px;white-space:normal">Copy settings</button>');
  html('rf', 'pz', '<div style="display:flex;gap:6px;align-items:center"><button class="pb" id="bRF" style="flex:1;font-weight:800">RAPID FIRE</button><button class="pb" id="bRR">randomize: off</button></div>'
    + '<label style="margin-top:4px">Interval <span id="rfI"></span></label><input id="sRF" type="range" min=".5" max="3" step=".05" value="1.2">'
    + '<div id="rfC" style="font:700 13px ui-monospace,Consolas,monospace;margin-top:4px;text-align:center"></div>');
  html('out', '', '');
  var shootBtn = document.querySelector('#shoot'); shootBtn.outerHTML = '<button id="shoot" class="pz">SHOOT</button>';
  function v(id) { return $(id); }
  function num(id, d) { var x = parseFloat(v(id).value); return isFinite(x) ? x : d; }
  function readout() {
    var g = P.geom(), c = P.stats(), eff = P.speed();
    var lines = ['Goalie Practice v0.9.117', 'target: ' + (S.target >= 0 ? 'R ' : 'L ') + Math.abs(S.target).toFixed(2) + ' (1.00 = post, x=' + P.aimX().toFixed(3) + ')',
      'angle: ' + S.angle + ' deg from centre (' + g.lineAng.toFixed(0) + ' deg to goal line)', 'spin: ' + P.spinName(S.spin) + ' (' + S.spin.toFixed(2) + ')',
      'power: ' + (S.power * 100).toFixed(0) + '% (speed ' + eff.toFixed(2) + (P.chainN && S.chain ? ', chain x' + (1 + .1 * Math.min(6, P.chainN + 1)).toFixed(1) : '') + ')',
      'distance: ' + S.dist + ' (eff ' + g.D.toFixed(2) + ', spawn ' + g.x.toFixed(2) + ',' + g.y.toFixed(2) + ')', 'shot height: ' + S.height + ' x net',
      'awareness: ' + S.awareness, 'blend: ' + S.blend + ' frames (drop / high catch: ' + Math.min(2, S.blend) + ')', 'fatigue reset: ' + S.fatReset + ' s (now ' + (P.fatigue || 0).toFixed(2) + ')', 'max slowdown: ' + S.maxSlow + '%', 'memory: ' + S.memory + ' s', 'reaction delay: ' + S.reactMs + ' ms (positional)', 'pose reaction delay: ' + S.poseDelay + ' s | pose ease: ' + S.poseEase + ' s | BLOCK (low puck in front: upright, pads straight down; uses delay + ease) below ' + S.blockH + ' x net | capture drop (smother slow loose puck in the feet zone): ' + S.dropDelay + ' s', 'glove / high-save deflect: ' + S.deflect, 'max lateral speed: ' + S.latSpd, 'hold duration: ' + S.holdDur + ' s',
      'momentum: ' + (S.mom !== false ? 'on' : 'off') + ' | accel ramp ' + S.accelMs + ' ms | slide drift ' + S.slide + ' | overshoot ' + S.overshoot,
      'net stability: ' + S.stab.toFixed(2) + ' (low = tight, pops off easily; high = loose rattle, stays on) | pops ' + (B.NETP ? B.NETP.pops : 0) + ' | net ' + (B.NETP && (B.NETP.b[0].off || B.NETP.b[1].off) ? 'OFF' : 'on'), 'net: w ' + S.netW.toFixed(3) + ' h ' + S.netH.toFixed(3) + ' post x' + S.post.toFixed(2) + ' mesh dens ' + S.mesh.toFixed(2), 'puck collider: x' + S.coll.toFixed(2), 'puckair: ' + S.air, 'true cylinder: ' + (S.cyl ? 'on' : 'off'),
      'goalie possession: glove r ' + S.gloveR + ' | feet r ' + S.feetR + ' | max capture speed ' + S.capSpd + ' | pull ' + S.pull + ' | shake-loose ' + S.shake,
      'rapid fire: ' + (S.rapid ? 'ON' : 'off') + ' every ' + S.rapidT.toFixed(2) + ' s, randomize ' + (S.rapidRand ? 'on' : 'off') + ' | pucks in play ' + P.extra.length,
      'camera: ' + MN[S.cam] + ' | replay cam ' + RCN[RC[RS.ci]] + ' @ ' + RS.spd + 'x', 'shots: ' + c.n + ' goals ' + c.goal + ' saves ' + c.save + ' other ' + c.miss];
    return lines.join('\n');
  }
  function sync() {
    $('lT').textContent = 'Target on net: ' + (S.target >= 0 ? 'R ' : 'L ') + Math.abs(S.target * 100).toFixed(0) + '%  (\u00b1100 = post, beyond = outside)'; $('lP').textContent = 'Power: ' + (S.power * 100).toFixed(0) + '% of a game shot';
    $('lA').textContent = 'Angle: ' + S.angle + '\u00b0 (centre \u2194 outer)'; $('lS').textContent = 'Spin: ' + P.spinName(S.spin); $('rS').textContent = RS.spd.toFixed(2) + 'x';
    $('nW').textContent = S.netW.toFixed(3); $('nH').textContent = S.netH.toFixed(3); $('nP').textContent = 'x' + S.post.toFixed(2); $('nM').textContent = S.mesh.toFixed(2); $('nS').textContent = S.stab.toFixed(2);
    document.querySelectorAll('[data-cam]').forEach(function (b) { b.classList.toggle('on', b.dataset.cam === S.cam); });
    document.querySelectorAll('#xAw .pb').forEach(function (b) { b.classList.toggle('on', b.dataset.v === S.awareness); }); document.querySelectorAll('#xBl .pb').forEach(function (b) { b.classList.toggle('on', +b.dataset.v === S.blend); });
    $('xCy').textContent = 'true-cylinder: ' + (S.cyl ? 'on' : 'off'); $('xCh').textContent = '3 s chain +10%: ' + (S.chain ? 'on' : 'off'); $('xAu').textContent = 'auto-fire: ' + (S.auto ? 'on' : 'off');
    if ($('xMom')) { $('xMom').textContent = 'momentum: ' + (S.mom !== false ? 'on' : 'off'); $('xMom').classList.toggle('on', S.mom !== false); }
    var cs = P.stats(); $('bRF').textContent = S.rapid ? 'STOP' : 'RAPID FIRE'; $('bRF').classList.toggle('on', !!S.rapid); $('bRR').textContent = 'randomize: ' + (S.rapidRand ? 'on' : 'off'); $('bRR').classList.toggle('on', !!S.rapidRand); $('rfI').textContent = S.rapidT.toFixed(2) + ' s';
    $('rfC').textContent = 'Goals ' + cs.goal + '  Saves ' + cs.save + '  Pucks ' + P.extra.length;
    var n = Math.min(10, P.shots.length); $('bR').textContent = RS.active ? 'Camera: ' + RCN[RC[RS.ci]] + ' (tap)' : 'Replay last ' + n; $('bR').disabled = !n && !RS.active; $('rN').textContent = P.shots.length + ' since clear';
    $('roT').textContent = readout(); var so = $('set'); if (innerWidth > 700) $('rep').style.top = so.style.display === 'block' ? (so.offsetHeight + 62) + 'px' : '52px';
  }
  var A = { sRF: function (x) { S.rapidT = x; }, sT: function (x) { S.target = x; }, sP: function (x) { S.power = x; }, sA: function (x) { S.angle = x; }, sS: function (x) { S.spin = x; }, sNW: function (x) { S.netW = x; }, sNH: function (x) { S.netH = x; }, sNP: function (x) { S.post = x; }, sNM: function (x) { S.mesh = x; }, sNS: function (x) { S.stab = x; }, sR: function (x) { RS.spd = x; if (R3 && R3.rep && R3.rep.prac) R3.rep.segs.forEach(function (s) { s[2] = x; }); } };
  Object.keys(A).forEach(function (id) { var e = v(id); e.addEventListener('input', function () { A[id](+e.value); sync(); }); });
  [['sT', 'target'], ['sP', 'power'], ['sA', 'angle'], ['sS', 'spin'], ['sNW', 'netW'], ['sNH', 'netH'], ['sNP', 'post'], ['sNM', 'mesh'], ['sNS', 'stab']].forEach(function (p) { v(p[0]).value = S[p[1]]; });
  v('sR').value = RS.spd; v('sNW').value = S.netW; v('sNH').value = S.netH;
  document.querySelectorAll('[data-cam]').forEach(function (b) { b.onclick = function () { S.cam = b.dataset.cam; sync(); }; });
  $('gear').onclick = function () { var s = $('set'); s.style.display = s.style.display === 'block' ? 'none' : 'block'; if (innerWidth > 700) $('rep').style.top = s.style.display === 'block' ? (s.offsetHeight + 62) + 'px' : '52px'; };
  document.querySelectorAll('#xAw .pb').forEach(function (b) { b.onclick = function () { S.awareness = b.dataset.v; sync(); }; }); document.querySelectorAll('#xBl .pb').forEach(function (b) { b.onclick = function () { S.blend = +b.dataset.v; sync(); }; });
  $('xD').onchange = function () { S.dist = $('xD').value; sync(); }; $('xD').value = S.dist;
  [["xGl", "gloveR", .035], ['xFe', 'feetR', .022], ['xCs', 'capSpd', .9], ['xPu', 'pull', .6], ['xSh', 'shake', 1.4], ['xFr', 'fatReset', 6], ['xMs', 'maxSlow', 50], ['xMm', 'memory', .33], ['xRd', 'reactMs', 0], ['xLs', 'latSpd', 1.38], ['xHd', 'holdDur', 2.6], ['xAc', 'accelMs', 150], ['xSl', 'slide', 1], ['xOv', 'overshoot', .22], ['xPd', 'poseDelay', .2], ['xPe', 'poseEase', .35], ['xDf', 'deflect', .6], ['xDd', 'dropDelay', .05], ['xBh', 'blockH', .5], ['xH', 'height', .45], ['xAir', 'air', 1.5], ['xCo', 'coll', 1]].forEach(function (p) { v(p[0]).addEventListener('input', function () { S[p[1]] = num(p[0], p[2]); if (p[1] === 'coll') S.coll = cl(S.coll, .1, 1.2); if (p[1] === 'poseDelay') S.poseDelay = cl(S.poseDelay, 0, 2); if (p[1] === 'poseEase') S.poseEase = cl(S.poseEase, .05, 1.5); if (p[1] === 'dropDelay') S.dropDelay = cl(S.dropDelay, 0, 1); if (p[1] === 'blockH') S.blockH = cl(S.blockH, 0, 2); if (p[1] === 'deflect') S.deflect = cl(S.deflect, 0, 1); if (p[1] === 'reactMs') S.reactMs = cl(S.reactMs, 0, 2000); if (p[1] === 'latSpd') S.latSpd = cl(S.latSpd, .2, 3); if (p[1] === 'holdDur') S.holdDur = cl(S.holdDur, 0, 30); if (p[1] === 'accelMs') S.accelMs = cl(S.accelMs, 0, 800); if (p[1] === 'slide') S.slide = cl(S.slide, .2, 2.5); if (p[1] === 'overshoot') S.overshoot = cl(S.overshoot, 0, 1); sync(); }); });
  $('xCy').onclick = function () { S.cyl = !S.cyl; sync(); }; $('xCh').onclick = function () { S.chain = !S.chain; sync(); }; $('xAu').onclick = function () { S.auto = !S.auto; sync(); };
  $('xMom').onclick = function () { S.mom = !S.mom; sync(); }; $('bRN').onclick = function () { P.resetNet(); sync(); }; $('bJNet').onclick = function () { S.netW=.138; S.netH=.072; S.post=.75; v('sNW').value=S.netW; v('sNH').value=S.netH; v('sNP').value=S.post; applyNet(); sync(); }; $('bRN2').onclick = function () { P.resetNet(); sync(); }; addEventListener('keydown', function (e) { if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { P.resetNet(); sync(); } });
  [['xFr', 'fatReset'], ['xMs', 'maxSlow'], ['xMm', 'memory'], ['xRd', 'reactMs'], ['xLs', 'latSpd'], ['xHd', 'holdDur'], ['xPd', 'poseDelay'], ['xPe', 'poseEase'], ['xDf', 'deflect'], ['xDd', 'dropDelay'], ['xBh', 'blockH'], ['xAc', 'accelMs'], ['xSl', 'slide'], ['xOv', 'overshoot'], ['xH', 'height'], ['xAir', 'air'], ['xCo', 'coll'], ['xGl', 'gloveR'], ['xFe', 'feetR'], ['xCs', 'capSpd'], ['xPu', 'pull'], ['xSh', 'shake']].forEach(function (q) { if (v(q[0])) v(q[0]).value = S[q[1]]; });
  rfT = 0; $('bRF').onclick = function () { S.rapid = !S.rapid; rfT = 99; sync(); }; $('bRR').onclick = function () { S.rapidRand = !S.rapidRand; sync(); }; v('sRF').value = S.rapidT;
  $('shoot').onclick = function () { if (!RS.active) P.fire(); }; addEventListener('keydown', function (e) { if (e.code === 'Space' && !/INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); if (!RS.active) P.fire(); } });
  $('bC').onclick = function () { P.shots.length = 0; P.clearX(); stopReplay(); if (root.BH110 && BH110.clear) BH110.clear(); sync(); };
  $('bCopy').onclick = function () { var t = readout(), ok = function () { $('bCopy').textContent = 'Copied \u2713'; setTimeout(function () { $('bCopy').textContent = 'Copy settings'; }, 1400); };
    window.__lastCopy = t; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, fb); else fb(); function fb() { var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = 0; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove(); ok(); } };

  /* ---------------- replay ---------------- */
  function stopReplay() { RS.active = false; if (R3 && R3.rep && R3.rep.prac) R3.rep = null; }
  $('bR').onclick = function () {
    if (RS.active) { RS.ci = (RS.ci + 1) % RC.length; sync(); return; }
    var sh = P.shots.slice(-Math.min(10, P.shots.length)); if (!sh.length || !R3) return; var F = [], base = 0, gap = .02;
    sh.forEach(function (c) { var fs = c.F || []; if (fs.length < 3) return; var t0 = fs[0].t; if (F.length) base = F[F.length - 1].t + gap; fs.forEach(function (f) { var o = Object.assign({}, f); o.t = base + (f.t - t0); F.push(o); }); });
    if (F.length < 4) return; var D = F[F.length - 1].t - F[0].t; R3.resetGkReplay && R3.resetGkReplay(); R3._pc = null;
    R3.rep = { F: F, team: 0, t: 0, wait: .15, segs: [[0, D, RS.spd, 'prac']], gy: GY, dir: -1, prac: 1 }; RS.active = true; RS.ci = 0; sync();
  };
  P.onEnd = function (c) { var f = R3 ? R3.hist.filter(function (q) { return q.t >= c.t0 - .15; }) : []; c.F = f; var o = $('out'); o.textContent = c.out === 'goal' ? 'GOAL' : c.out === 'save' ? 'SAVE' : c.out.toUpperCase(); o.style.color = c.out === 'goal' ? '#ff5a6e' : c.out === 'save' ? '#7dffb0' : '#ffd24a'; o.style.opacity = 1; setTimeout(function () { o.style.opacity = 0; }, 900); sync(); };
  var oFire = P.fire; P.fire = function () { var ok = oFire.apply(null, arguments); if (ok && P.cur) { P.cur.t0 = R3 ? R3.clock : 0; spawnK = 0; } return ok; };

  P.onRetire = function (c) { var f = R3 ? R3.hist.filter(function (q) { return q.t >= c.t0 - .15; }) : []; c.F = f; };
  function drawX() {   // extra pucks: one cloned puck mesh per retired puck, same placement rule as the main puck
    if (!R3 || !R3.puck) return; var pk = R3.puck, par = pk.parent, n = P.extra.length, i;
    while (xp.length < n) { var m = new THREE.Mesh(pk.geometry, pk.material); par.add(m); xp.push(m); }
    for (i = 0; i < xp.length; i++) { var m = xp[i]; if (i >= n) { m.visible = false; continue; } var x = P.extra[i].sim, h = x.z || 0; m.visible = !RS.active && !x.gone; m.position.copy(L3(x.p[0], x.p[1], .006 + h)); var gs = 1 + Math.max(0, h) * 7; m.scale.set(gs, 1, gs); m.rotation.set(0, 0, 0); }
  }
  /* ---------------- loop ---------------- */
  var last = 0, autoT = 0, simAcc = 0;
  (function loop(t) {
    var dt = Math.min(.05, (t - last) / 1000 || 0); last = t; P.pre(dt); sim.step(dt); P.stepX(dt); P.post(dt);
    var st = sim.snap(); st.gc = []; for (var g = 0; g < 12; g++) st.gc.push(null);
    if (!R3) { R3 = new root.Bubble3D(cv, V); R3.dofOn = false; root.R3 = R3; S.netH = P.netBase.h; S.netW = P.netBase.w; v('sNW').value = S.netW; v('sNH').value = S.netH; }
    if (spawnK < 1) spawnK = Math.min(1, spawnK + dt / .3); if (P.ph === 'idle' || P.ph === 'spawn') { if (P.ph === 'idle') spawnK = 1; }
    applyNet(); applyGoalie(); (function () { var nb = B.NETP && B.NETP.b, off = !!(nb && (nb[0].off || nb[1].off)), el = $('bRN2'); if (el && el._off !== off) { el._off = off; el.classList.toggle('off', off); el.textContent = off ? '\u21ba NET OFF \u2013 Reset Net' : '\u21ba Reset Net'; } })();
    if (S.auto && P.ph === 'idle' && !RS.active) { autoT += dt; if (autoT > 1.2) { autoT = 0; P.fire(); } }
    if (S.rapid && !RS.active) { rfT += dt; if (rfT >= S.rapidT) { rfT = 0; var ov = null; if (S.rapidRand) ov = { target: cl(S.target + (Math.random() - .5) * .7, -1.4, 1.4), angle: Math.round(cl(S.angle + (Math.random() - .5) * 24, -85, 85)), height: Math.random() < .3 ? .85 + Math.random() * .55 : null }; P.fire(true, ov); } }
    R3.render(st, dt, { action: true }); drawX();
    if (RS.active && !R3.rep) { RS.active = false; sync(); }
    if (((t / 250) | 0) !== simAcc) { simAcc = (t / 250) | 0; sync(); }
    requestAnimationFrame(loop);
  })(0);
  sync(); root.BHP = { R3: null, sim: sim }; Object.defineProperty(root.BHP, 'R3', { get: function () { return R3; } }); root.PRUI = { S: S, RS: RS, readout: readout, sync: sync };
})(window);


/* ---- practice_extra_v09141.js ---- */
/* v0.9.106 adds sliders: pfdark, pfblur, pfsize, pfstr (puck focus experiment). v0.9.105 adds sliders: otr, oth, hiknock, grabr, neth, ctrexag, tapr, stickback; practice net scaled by the same 10%. v0.9.104 adds sliders: popv, popint, cdlen, lockon, lockoff, pegmax. v0.9.103 practice room extras: v0.9.102 tap + fatigue panel, plus sliders for blkmin, blkv, ctrcatch, ctrwide, ctrpoke, lslow, ltime, lcap, lrate. */
(function (root) {
  'use strict';
  var B = root.Bubble, P = root.PRAC; if (!B || !P) return; var F = B.GKF, TAP = B.TAP, TR = B.TR, BLK = B.BLK, CTRC = B.CTRC, CTRW = B.CTRW, LG = B.LG;
  var css = document.createElement('style'); css.textContent = '#px102b{position:fixed;left:8px;bottom:8px;z-index:60;background:#1d2a44;color:#fff;border:1px solid #4a6aa8;border-radius:10px;padding:8px 12px;font:600 13px system-ui}' +
    '#px102{position:fixed;left:8px;bottom:48px;z-index:60;width:270px;max-height:70vh;overflow:auto;background:rgba(14,22,38,.94);color:#e8eefc;border:1px solid #4a6aa8;border-radius:12px;padding:10px;font:12px system-ui;display:none}' +
    '#px102 h4{margin:6px 0 4px;font-size:13px}#px102 label{display:flex;justify-content:space-between;margin-top:5px}#px102 input[type=range]{width:100%}#px102 button{margin:3px 4px 3px 0;background:#2b4a86;color:#fff;border:1px solid #6c8fd0;border-radius:8px;padding:5px 9px;font:600 12px system-ui}' +
    '#px102 button.on{background:#2f8a4a}#gfBar{height:12px;border-radius:6px;background:#333;overflow:hidden;margin-top:4px}#gfFill{height:100%;width:100%;background:linear-gradient(90deg,#e04848,#e8c040,#4ad06a)}' +
    '#gfMini{position:fixed;right:8px;bottom:8px;z-index:60;background:rgba(14,22,38,.9);color:#fff;border-radius:8px;padding:5px 8px;font:600 12px system-ui;display:none}';
  document.head.appendChild(css);
  var btn = document.createElement('button'); btn.id = 'px102b'; btn.textContent = '\u26a1 Tap + Goalie fatigue'; document.body.appendChild(btn);
  var pan = document.createElement('div'); pan.id = 'px102'; document.body.appendChild(pan);
  var mini = document.createElement('div'); mini.id = 'gfMini'; document.body.appendChild(mini);
  btn.onclick = function () { pan.style.display = pan.style.display === 'block' ? 'none' : 'block'; };
  try { if (P.S && P.netBase && !P._net105) { P._net105 = 1; var nm = /[?&]neth=([\d.]+)/.exec(String(location.search || '')), sc = (nm ? parseFloat(nm[1]) : .101) / .112; P.S.netH = Math.round(P.S.netH * sc * 10000) / 10000; P.netBase.h = P.S.netH; if (P.setNet) P.setNet(P.S.netH, P.S.netW, .6 - P.S.mesh * .58, P.S.coll); var sn = document.getElementById('sNH'); if (sn) { sn.value = P.S.netH; sn.dispatchEvent(new Event('input', { bubbles: true })); } } } catch (e) { }
  var SL = [
    ['tvbad', 'Scorebox TV auto-off above frame time (ms)', 16, 200, 1, function () { return B.F118 ? (B.F118.tvbad || 32) : 32; }, function (v) { if (B.F118) B.F118.tvbad = v; }],
    ['fsfree', 'Free-skate between whistle and faceoff (0/1)', 0, 1, 1, function () { return B.F118 ? B.F118.fsfree : 0; }, function (v) { if (B.F118) B.F118.fsfree = v; }],
    ['whbeat', 'Whistle beat before anything changes (s)', 0, 4, 0.1, function () { return B.F118 ? B.F118.whbeat : 0; }, function (v) { if (B.F118) B.F118.whbeat = v; }],
    ['fsk', 'Free-skate speed x', 0.2, 2.5, 0.05, function () { return B.F118 ? B.F118.fsk : 0; }, function (v) { if (B.F118) B.F118.fsk = v; }],
    ['fsint', 'Free-skate interaction (meet / mill) x', 0, 3, 0.1, function () { return B.F118 ? B.F118.fsint : 0; }, function (v) { if (B.F118) B.F118.fsint = v; }],
    ['gearrad', 'Gear pickup distance', 0, 0.8, 0.02, function () { return B.F118 ? B.F118.gearrad : 0; }, function (v) { if (B.F118) B.F118.gearrad = v; }],
    ['gearpop', 'Regular-play gear pop distance', 0, 0.2, 0.01, function () { return B.F118 ? B.F118.gearpop : 0; }, function (v) { if (B.F118) B.F118.gearpop = v; }],
    ['gearfr', 'Gear pickup dip (frames, 1-3)', 1, 3, 1, function () { return B.F118 ? B.F118.gearfr : 0; }, function (v) { if (B.F118) B.F118.gearfr = v; }],
    ['jcatch', 'Jump catch (0/1)', 0, 1, 1, function () { return B.F118 ? B.F118.jcatch : 0; }, function (v) { if (B.F118) B.F118.jcatch = v; }],
    ['jhang', 'Jump hang (frames)', 3, 5, 1, function () { return B.F118 ? B.F118.jhang : 0; }, function (v) { if (B.F118) B.F118.jhang = v; }],
    ['jover', 'Jump over-reach allowance (fraction above reach)', 0, 0.5, 0.01, function () { return B.F118 ? B.F118.jover : 0; }, function (v) { if (B.F118) B.F118.jover = v; }],
    ['iexit', 'Intermission skate-off (0/1)', 0, 1, 1, function () { return B.F118 ? B.F118.iexit : 0; }, function (v) { if (B.F118) B.F118.iexit = v; }],
    ['igather', 'Intermission gather time (s)', 0, 8, 0.1, function () { return B.F118 ? B.F118.igather : 0; }, function (v) { if (B.F118) B.F118.igather = v; }],
    ['ovl', 'Replay overlay window (0 = 117 full screen)', 0, 1, 1, function () { return B.F118 ? B.F118.ovl : 0; }, function (v) { if (B.F118) B.F118.ovl = v; }],
    ['ovloop', 'Overlay replay LOOP default (0/1)', 0, 1, 1, function () { return B.F118 ? B.F118.ovloop : 0; }, function (v) { if (B.F118) B.F118.ovloop = v; }],
    ['ovspd', 'Overlay replay speed', 0.1, 1.5, 0.05, function () { return B.F118 ? B.F118.ovspd : 0; }, function (v) { if (B.F118) B.F118.ovspd = v; }],
    ['ovlen', 'Overlay replay length (s)', 1, 8, 0.1, function () { return B.F118 ? B.F118.ovlen : 0; }, function (v) { if (B.F118) B.F118.ovlen = v; }],
    ['ovpre', 'Replay lead-in (s before the usual start)', 0, 4, .05, function () { return B.F118 ? B.F118.ovpre : 0; }, function (v) { if (B.F118) B.F118.ovpre = v; }],
    ['ovpost', 'Replay extra tail (s after the usual end)', 0, 2, .05, function () { return B.F118 ? B.F118.ovpost : 0; }, function (v) { if (B.F118) B.F118.ovpost = v; }],
    ['ovpremax', 'Trim: how much earlier the start handle can go (s)', 0, 4, .1, function () { return B.F118 ? B.F118.ovpremax : 0; }, function (v) { if (B.F118) B.F118.ovpremax = v; }],
    ['ovpostmax', 'Trim: how much later the end handle can go (s)', 0, 3, .1, function () { return B.F118 ? B.F118.ovpostmax : 0; }, function (v) { if (B.F118) B.F118.ovpostmax = v; }],
    ['fingline', 'Thumb-offset line visible (0/1; crosshair always on)', 0, 1, 1, function () { return B.F121 ? B.F121.fingline : 0; }, function (v) { if (B.F121) B.F121.fingline = v; }],
    ['ovpanv', 'Replay drag up/down sign (1 = finger, -1 = old)', -1, 1, 2, function () { return B.F121 ? B.F121.ovpanv : 0; }, function (v) { if (B.F121) B.F121.ovpanv = v; }],
    ['hcatchk', 'Held skater catch radius x', 1, 2, 0.05, function () { return B.F121 ? B.F121.hcatchk : 0; }, function (v) { if (B.F121) B.F121.hcatchk = v; }],
    ['hreel', 'Held reel-in reach (x tap reach)', 0, 2, 0.05, function () { return B.F121 ? B.F121.hreel : 0; }, function (v) { if (B.F121) B.F121.hreel = v; }],
    ['hreelk', 'Held reel-in pull', 0, 15, 0.5, function () { return B.F121 ? B.F121.hreelk : 0; }, function (v) { if (B.F121) B.F121.hreelk = v; }],
    ['hreelv', 'Held reel-in max puck speed', 0, 2, 0.05, function () { return B.F121 ? B.F121.hreelv : 0; }, function (v) { if (B.F121) B.F121.hreelv = v; }],
    ['aipoke', 'AI poke a pinned puck (0/1)', 0, 1, 1, function () { return B.F121 ? B.F121.aipoke : 0; }, function (v) { if (B.F121) B.F121.aipoke = v; }],
    ['pokestall', 'Pinned time before poke (s)', 0.1, 3, 0.1, function () { return B.F121 ? B.F121.pokestall : 0; }, function (v) { if (B.F121) B.F121.pokestall = v; }],
    ['poker', 'Poke reach', 0.03, 0.25, 0.01, function () { return B.F121 ? B.F121.pokeR : 0; }, function (v) { if (B.F121) B.F121.pokeR = v; }],
    ['pokesp', 'Poke speed', 0.2, 2, 0.05, function () { return B.F121 ? B.F121.pokesp : 0; }, function (v) { if (B.F121) B.F121.pokesp = v; }],
    ['pokecd', 'Poke cooldown (s)', 0.1, 3, 0.1, function () { return B.F121 ? B.F121.pokecd : 0; }, function (v) { if (B.F121) B.F121.pokecd = v; }],
    ['aistr', 'AI centre stretch episodes / min', 0, 10, 0.25, function () { return B.F121 ? B.F121.aistr : 0; }, function (v) { if (B.F121) B.F121.aistr = v; }],
    ['aistrmax', 'AI centre stretch max offset', 0, 0.2, 0.01, function () { return B.F121 ? B.F121.aistrmax : 0; }, function (v) { if (B.F121) B.F121.aistrmax = v; }],
    ['hap', 'Haptics master (0 = off)', 0, 2, 0.05, function () { return B.F121 ? B.F121.hap : 0; }, function (v) { if (B.F121) B.F121.hap = v; }],
    ['haplock', 'Haptic: puck lock intensity', 0, 3, 0.05, function () { return B.F121 ? B.F121.haplock : 0; }, function (v) { if (B.F121) B.F121.haplock = v; }],
    ['haphit', 'Haptic: check delivered', 0, 3, 0.05, function () { return B.F121 ? B.F121.haphit : 0; }, function (v) { if (B.F121) B.F121.haphit = v; }],
    ['hapmate', 'Haptic: teammate knocked down', 0, 3, 0.05, function () { return B.F121 ? B.F121.hapmate : 0; }, function (v) { if (B.F121) B.F121.hapmate = v; }],
    ['hapjar', 'Haptic: you get checked', 0, 3, 0.05, function () { return B.F121 ? B.F121.hapjar : 0; }, function (v) { if (B.F121) B.F121.hapjar = v; }],
    ['hapjarpk', 'Haptic: checked with puck x', 1, 2, 0.05, function () { return B.F121 ? B.F121.hapjarpk : 0; }, function (v) { if (B.F121) B.F121.hapjarpk = v; }],
    ['gcovfr', 'Goalie drop-to-cover blend (frames)', 1, 6, 1, function () { return B.F121 ? B.F121.gcovfr : 0; }, function (v) { if (B.F121) B.F121.gcovfr = v; }],
    ['gpopfr', 'Goalie pop-up blend after a miss (frames)', 1, 6, 1, function () { return B.F121 ? B.F121.gpopfr : 0; }, function (v) { if (B.F121) B.F121.gpopfr = v; }],
    ['gbreath', 'Goalie breathing ready intensity', 0, 2, 0.05, function () { return B.F122 ? B.F122.gbreath : 0; }, function (v) { if (B.F122) B.F122.gbreath = v; }],
    ['gsnap', 'Snap glove save (0/1)', 0, 1, 1, function () { return B.F122 ? B.F122.gsnap : 0; }, function (v) { if (B.F122) B.F122.gsnap = v; }],
    ['gsnapspd', 'Snap glove speed f1-f3 (1 = 3 frames, 1.5 = 2 frames)', 0.5, 2.5, 0.05, function () { return B.F122 ? B.F122.gsnapspd : 0; }, function (v) { if (B.F122) B.F122.gsnapspd = v; }],
    ['gsnapbl', 'Snap glove blend-in (frames)', 0, 6, 1, function () { return B.F122 ? B.F122.gsnapbl : 0; }, function (v) { if (B.F122) B.F122.gsnapbl = v; }],
    ['gcatchr', 'Snap glove catch reach (m, glove to puck)', 0.05, 0.8, 0.01, function () { return B.F122 ? B.F122.gcatchr : 0; }, function (v) { if (B.F122) B.F122.gcatchr = v; }],
    ['gmissfr', 'Snap miss follow-through (frames past f3)', 0, 6, 1, function () { return B.F122 ? B.F122.gmissfr : 0; }, function (v) { if (B.F122) B.F122.gmissfr = v; }],
    ['gmissbl', 'Snap miss blend-out (frames)', 1, 12, 1, function () { return B.F122 ? B.F122.gmissbl : 0; }, function (v) { if (B.F122) B.F122.gmissbl = v; }],
    ['grec', 'Glove recoil roll (rad)', 0, 1.2, 0.02, function () { return B.F122 ? B.F122.grec : 0; }, function (v) { if (B.F122) B.F122.grec = v; }],
    ['grecarm', 'Lower-arm knock (rad)', 0, 0.8, 0.02, function () { return B.F122 ? B.F122.grecarm : 0; }, function (v) { if (B.F122) B.F122.grecarm = v; }],
    ['grecfr', 'Recoil duration (frames)', 1, 12, 1, function () { return B.F122 ? B.F122.grecfr : 0; }, function (v) { if (B.F122) B.F122.grecfr = v; }],
    ['gsnapr', 'Snap mirrored to blocker side (0/1)', 0, 1, 1, function () { return B.F122 ? B.F122.gsnapr : 0; }, function (v) { if (B.F122) B.F122.gsnapr = v; }],
    ['gcovgate', 'Goalie cover gate (0 = 124 behaviour)', 0, 1, 1, function () { return B.F125 ? B.F125.gcovgate : 0; }, function (v) { if (B.F125) B.F125.gcovgate = v; }],
    ['gcovsp', 'Cover only if puck slower than (rink/s)', 0, 1.0, 0.05, function () { return B.F125 ? B.F125.gcovsp : 0; }, function (v) { if (B.F125) B.F125.gcovsp = v; }],
    ['gcovd', 'Cover only if puck within (rink units) of his feet', 0.02, 0.2, 0.005, function () { return B.F125 ? B.F125.gcovd : 0; }, function (v) { if (B.F125) B.F125.gcovd = v; }],
    ['gcovcr', 'Cover only inside crease depth (rink units)', 0.05, 0.4, 0.01, function () { return B.F125 ? B.F125.gcovcr : 0; }, function (v) { if (B.F125) B.F125.gcovcr = v; }],
    ['ovan', 'Replay: anchor goal replay on drop + release (0/1)', 0, 1, 1, function () { return B.F125 ? B.F125.ovan : 0; }, function (v) { if (B.F125) B.F125.ovan = v; }],
    ['ovanpre', 'Replay: seconds before the release', 0, 3, 0.1, function () { return B.F125 ? B.F125.ovanpre : 0; }, function (v) { if (B.F125) B.F125.ovanpre = v; }],
    ['ovanpost', 'Replay: seconds after the drop', 0, 3, 0.1, function () { return B.F125 ? B.F125.ovanpost : 0; }, function (v) { if (B.F125) B.F125.ovanpost = v; }],
    ['ovanmax', 'Replay: longest anchored window (s)', 2, 12, 0.5, function () { return B.F125 ? B.F125.ovanmax : 0; }, function (v) { if (B.F125) B.F125.ovanmax = v; }],
    ['hapdown', 'Haptic: thumb down on puck carrier', 0, 1, 1, function () { return B.F125 ? B.F125.hapdown : 0; }, function (v) { if (B.F125) B.F125.hapdown = v; }],
    ['hapgrab', 'Haptic: puck reaches thumbed player', 0, 1, 1, function () { return B.F125 ? B.F125.hapgrab : 0; }, function (v) { if (B.F125) B.F125.hapgrab = v; }],
    ['ann', 'Announcements (ON THE LINE / IN AND OUT / GOAL)', 0, 1, 1, function () { return B.F125 ? B.F125.ann : 0; }, function (v) { if (B.F125) B.F125.ann = v; }],
    ['anncd', 'IN AND OUT shared rate limit, both ends (s)', 0, 20, 0.5, function () { return B.F125 ? B.F125.anncd : 0; }, function (v) { if (B.F125) B.F125.anncd = v; }],
    ['annlinecd', 'ON THE LINE rate limit (s)', 0, 10, 0.5, function () { return B.F125 ? B.F125.annlinecd : 0; }, function (v) { if (B.F125) B.F125.annlinecd = v; }],
    ['annhold', 'Announcement hold (s)', 0.3, 4, 0.1, function () { return B.F125 ? B.F125.annhold : 0; }, function (v) { if (B.F125) B.F125.annhold = v; }],
    ['layfill', 'Phone: rink fills screen width (0/1)', 0, 1, 1, function () { return B.F125 ? B.F125.layfill : 0; }, function (v) { if (B.F125) B.F125.layfill = v; }],
    ['laypad', 'Phone: side margin (fraction of width)', 0, 0.1, 0.002, function () { return B.F125 ? B.F125.laypad : 0; }, function (v) { if (B.F125) B.F125.laypad = v; }],
    ['statk', 'Phone: stats scale', 0.8, 1.8, 0.02, function () { return B.F125 ? B.F125.statk : 0; }, function (v) { if (B.F125) B.F125.statk = v; }],
    ['sck', 'Phone: score meter scale', 0.8, 1.8, 0.02, function () { return B.F125 ? B.F125.sck : 0; }, function (v) { if (B.F125) B.F125.sck = v; }],
    ['hudfade', 'Phone: HUD opacity when puck near', 0, 1, 0.05, function () { return B.F125 ? B.F125.hudfade : 0; }, function (v) { if (B.F125) B.F125.hudfade = v; }],
    ['pzcine', 'Pause cinematic (0/1)', 0, 1, 1, function () { return B.F126 && B.F126.pzcine != null ? B.F126.pzcine : 0; }, function (v) { if (B.F126) B.F126.pzcine = v; }],
    ['pzdown', 'Pause: seconds to ease down into cinematic', 0.5, 10, 0.25, function () { return B.F126 && B.F126.pzdown != null ? B.F126.pzdown : 0; }, function (v) { if (B.F126) B.F126.pzdown = v; }],
    ['pzspin', 'Pause: orbit speed (rad/s)', 0, 0.6, 0.02, function () { return B.F126 && B.F126.pzspin != null ? B.F126.pzspin : 0; }, function (v) { if (B.F126) B.F126.pzspin = v; }],
    ['pzlow', 'Pause: lowest camera pitch (deg)', 10, 70, 1, function () { return B.F126 && B.F126.pzlow != null ? B.F126.pzlow : 0; }, function (v) { if (B.F126) B.F126.pzlow = v; }],
    ['cards', 'Whistle highlight cards (0/1)', 0, 1, 1, function () { return B.F126 && B.F126.cards != null ? B.F126.cards : 0; }, function (v) { if (B.F126) B.F126.cards = v; }],
    ['cardn', 'Whistle cards max (0-3)', 0, 3, 1, function () { return B.F126 && B.F126.cardn != null ? B.F126.cardn : 0; }, function (v) { if (B.F126) B.F126.cardn = v; }],
    ['cardlen', 'Card length (s of playback)', 0.5, 4, 0.1, function () { return B.F126 && B.F126.cardlen != null ? B.F126.cardlen : 0; }, function (v) { if (B.F126) B.F126.cardlen = v; }],
    ['cardspd', 'Card playback speed', 0.1, 1, 0.05, function () { return B.F126 && B.F126.cardspd != null ? B.F126.cardspd : 0; }, function (v) { if (B.F126) B.F126.cardspd = v; }],
    ['cardgap', 'Delay between card pops (s)', 0.05, 1, 0.01, function () { return B.F126 && B.F126.cardgap != null ? B.F126.cardgap : 0; }, function (v) { if (B.F126) B.F126.cardgap = v; }],
    ['cardhold', 'Stack hold after last card (s)', 0, 4, 0.1, function () { return B.F126 && B.F126.cardhold != null ? B.F126.cardhold : 0; }, function (v) { if (B.F126) B.F126.cardhold = v; }],
    ['cardmin', 'Minimum moment score to show', 0, 10, 0.5, function () { return B.F126 && B.F126.cardmin != null ? B.F126.cardmin : 0; }, function (v) { if (B.F126) B.F126.cardmin = v; }],
    ['sfx', 'New physics sound system (0/1)', 0, 1, 1, function () { return B.F126 && B.F126.sfx != null ? B.F126.sfx : 0; }, function (v) { if (B.F126) B.F126.sfx = v; }],
    ['sfxvol', 'New sounds master volume', 0, 1.5, 0.05, function () { return B.F126 && B.F126.sfxvol != null ? B.F126.sfxvol : 0; }, function (v) { if (B.F126) B.F126.sfxvol = v; }],
    ['sndlaunch', 'Sound: faceoff launch pyeeewooo', 0, 2, 0.05, function () { return B.F126 && B.F126.sndlaunch != null ? B.F126.sndlaunch : 0; }, function (v) { if (B.F126) B.F126.sndlaunch = v; }],
    ['sndrubber', 'Sound: puck rubber impact', 0, 2, 0.05, function () { return B.F126 && B.F126.sndrubber != null ? B.F126.sndrubber : 0; }, function (v) { if (B.F126) B.F126.sndrubber = v; }],
    ['sndmetal', 'Sound: post/metal ring', 0, 2, 0.05, function () { return B.F126 && B.F126.sndmetal != null ? B.F126.sndmetal : 0; }, function (v) { if (B.F126) B.F126.sndmetal = v; }],
    ['sndbody', 'Sound: body thud', 0, 2, 0.05, function () { return B.F126 && B.F126.sndbody != null ? B.F126.sndbody : 0; }, function (v) { if (B.F126) B.F126.sndbody = v; }],
    ['sndstick', 'Sound: stick crack on shots', 0, 2, 0.05, function () { return B.F126 && B.F126.sndstick != null ? B.F126.sndstick : 0; }, function (v) { if (B.F126) B.F126.sndstick = v; }],
    ['sndpass', 'Sound: pass rip', 0, 2, 0.05, function () { return B.F126 && B.F126.sndpass != null ? B.F126.sndpass : 0; }, function (v) { if (B.F126) B.F126.sndpass = v; }],
    ['sndice', 'Sound: ice impact', 0, 2, 0.05, function () { return B.F126 && B.F126.sndice != null ? B.F126.sndice : 0; }, function (v) { if (B.F126) B.F126.sndice = v; }],
    ['bhit', 'Ripped shot into a body: absorb (0/1)', 0, 1, 1, function () { return B.F126 && B.F126.bhit != null ? B.F126.bhit : 0; }, function (v) { if (B.F126) B.F126.bhit = v; }],
    ['bhitv', 'Body hit: min puck speed (rink/s)', 0.5, 4, 0.1, function () { return B.F126 && B.F126.bhitv != null ? B.F126.bhitv : 0; }, function (v) { if (B.F126) B.F126.bhitv = v; }],
    ['bhitabs', 'Body hit: momentum absorbed (share)', 0, 0.95, 0.05, function () { return B.F126 && B.F126.bhitabs != null ? B.F126.bhitabs : 0; }, function (v) { if (B.F126) B.F126.bhitabs = v; }],
    ['bhitspin', 'Body hit: spin added', 0, 40, 1, function () { return B.F126 && B.F126.bhitspin != null ? B.F126.bhitspin : 0; }, function (v) { if (B.F126) B.F126.bhitspin = v; }],
    ['bhitdrop', 'Body hit: extra drop on straight hits', 0, 1, 0.05, function () { return B.F126 && B.F126.bhitdrop != null ? B.F126.bhitdrop : 0; }, function (v) { if (B.F126) B.F126.bhitdrop = v; }],
    ['bhitang', 'Body hit: straight-on angle band', 0.1, 1, 0.05, function () { return B.F126 && B.F126.bhitang != null ? B.F126.bhitang : 0; }, function (v) { if (B.F126) B.F126.bhitang = v; }],
    ['pzidle', 'Pause between plays: chill idles (0/1)', 0, 1, 1, function () { return B.F127 && B.F127.pzidle != null ? B.F127.pzidle : 0; }, function (v) { if (B.F127) B.F127.pzidle = v; }],
    ['pzidlespd', 'Pause idles: speed', 0.2, 3, 0.1, function () { return B.F127 && B.F127.pzidlespd != null ? B.F127.pzidlespd : 0; }, function (v) { if (B.F127) B.F127.pzidlespd = v; }],
    ['pzlook', 'Pause idles: look-around (rad)', 0, 1, 0.05, function () { return B.F127 && B.F127.pzlook != null ? B.F127.pzlook : 0; }, function (v) { if (B.F127) B.F127.pzlook = v; }],
    ['pztap', 'Pause idles: stick tap (rad)', 0, 1.5, 0.05, function () { return B.F127 && B.F127.pztap != null ? B.F127.pztap : 0; }, function (v) { if (B.F127) B.F127.pztap = v; }],
    ['gstar', 'Goalie starfish jump (0/1)', 0, 1, 1, function () { return B.F127 && B.F127.gstar != null ? B.F127.gstar : 0; }, function (v) { if (B.F127) B.F127.gstar = v; }],
    ['gstarw', 'Starfish: wide band |x| (m)', 0.1, 1, 0.05, function () { return B.F127 && B.F127.gstarw != null ? B.F127.gstarw : 0; }, function (v) { if (B.F127) B.F127.gstarw = v; }],
    ['gstarh', 'Starfish: high band (m)', 0.5, 2, 0.05, function () { return B.F127 && B.F127.gstarh != null ? B.F127.gstarh : 0; }, function (v) { if (B.F127) B.F127.gstarh = v; }],
    ['gstarcd', 'Starfish: cooldown (s)', 0, 15, 0.5, function () { return B.F127 && B.F127.gstarcd != null ? B.F127.gstarcd : 0; }, function (v) { if (B.F127) B.F127.gstarcd = v; }],
    ['gpad', 'Goalie pad-down low save (0/1)', 0, 1, 1, function () { return B.F127 && B.F127.gpad != null ? B.F127.gpad : 0; }, function (v) { if (B.F127) B.F127.gpad = v; }],
    ['gpadh', 'Pad-down: low band height (m)', 0.1, 1, 0.05, function () { return B.F127 && B.F127.gpadh != null ? B.F127.gpadh : 0; }, function (v) { if (B.F127) B.F127.gpadh = v; }],
    ['gpadbl', 'Pad-down: blend-in frames', 1, 8, 1, function () { return B.F127 && B.F127.gpadbl != null ? B.F127.gpadbl : 0; }, function (v) { if (B.F127) B.F127.gpadbl = v; }],
    ['gpadhold', 'Pad-down: hold (s)', 0, 1.5, 0.05, function () { return B.F127 && B.F127.gpadhold != null ? B.F127.gpadhold : 0; }, function (v) { if (B.F127) B.F127.gpadhold = v; }],
    ['gpadspd', 'Pad-down: speed', 0.3, 3, 0.1, function () { return B.F127 && B.F127.gpadspd != null ? B.F127.gpadspd : 0; }, function (v) { if (B.F127) B.F127.gpadspd = v; }],
    ['pxlife', 'Practice: remove puck after outcome (s)', 0.3, 6, 0.1, function () { return B.F128 && B.F128.pxlife != null ? B.F128.pxlife : 0; }, function (v) { if (B.F128) B.F128.pxlife = v; }],
    ['pxfade', 'Practice: puck fade-out (s)', 0.05, 1.5, 0.05, function () { return B.F128 && B.F128.pxfade != null ? B.F128.pxfade : 0; }, function (v) { if (B.F128) B.F128.pxfade = v; }],
    ['pxclean', 'Practice: puck cleanup (0/1)', 0, 1, 1, function () { return B.F128 && B.F128.pxclean != null ? B.F128.pxclean : 0; }, function (v) { if (B.F128) B.F128.pxclean = v; }],
    ['rnd', 'Practice: randomize rolls all 4 factors (0/1)', 0, 1, 1, function () { return B.F128 && B.F128.rnd != null ? B.F128.rnd : 0; }, function (v) { if (B.F128) B.F128.rnd = v; }],
    ['rndpmin', 'Practice: randomize min power', 0, 1.5, 0.05, function () { return B.F128 && B.F128.rndpmin != null ? B.F128.rndpmin : 0; }, function (v) { if (B.F128) B.F128.rndpmin = v; }],
    ['hapmin', 'Haptics: minimum pulse (ms)', 0, 60, 1, function () { return B.F129 && B.F129.hapmin != null ? B.F129.hapmin : 0; }, function (v) { if (B.F129) { B.F129.hapmin = v; if (B.F129 && B.F129.gkBlendApply) B.F129.gkBlendApply(); } }],
    ['statslim', 'Phone: slim stats bars at top (0/1)', 0, 1, 1, function () { return B.F129 && B.F129.statslim != null ? B.F129.statslim : 0; }, function (v) { if (B.F129) { B.F129.statslim = v; if (B.F129 && B.F129.gkBlendApply) B.F129.gkBlendApply(); } }],
    ['selnear', 'Thumb down: nearest own player to touch (0/1)', 0, 1, 1, function () { return B.F129 && B.F129.selnear != null ? B.F129.selnear : 0; }, function (v) { if (B.F129) { B.F129.selnear = v; if (B.F129 && B.F129.gkBlendApply) B.F129.gkBlendApply(); } }],
    ['tether', 'Show stretch tether line (0/1)', 0, 1, 1, function () { return B.F129 && B.F129.tether != null ? B.F129.tether : 0; }, function (v) { if (B.F129) { B.F129.tether = v; if (B.F129 && B.F129.gkBlendApply) B.F129.gkBlendApply(); } }],
    ['whlock', 'Whistle: tap lock (s)', 0, 4, 0.1, function () { return B.F129 && B.F129.whlock != null ? B.F129.whlock : 0; }, function (v) { if (B.F129) { B.F129.whlock = v; if (B.F129 && B.F129.gkBlendApply) B.F129.gkBlendApply(); } }],
    ['repglow', 'Replays: show glow blooms (0/1)', 0, 1, 1, function () { return B.F129 && B.F129.repglow != null ? B.F129.repglow : 0; }, function (v) { if (B.F129) { B.F129.repglow = v; if (B.F129 && B.F129.gkBlendApply) B.F129.gkBlendApply(); } }],
    ['gkblendk', 'Goalie blend length scale', 0.25, 2, 0.05, function () { return B.F129 && B.F129.gkblendk != null ? B.F129.gkblendk : 0; }, function (v) { if (B.F129) { B.F129.gkblendk = v; if (B.F129 && B.F129.gkBlendApply) B.F129.gkBlendApply(); } }],
    ['gcdropk', 'Goalie drop-on-puck blend length scale (.5 = twice as fast)', 0.5, 4, 0.25, function () { return B.F129 && B.F129.gcdropk != null ? B.F129.gcdropk : 0; }, function (v) { if (B.F129) { B.F129.gcdropk = v; if (B.F129 && B.F129.gkBlendApply) B.F129.gkBlendApply(); } }],
    ['netable', 'Net: share of time it can come off', 0, 1, 0.05, function () { return B.F129 && B.F129.netable != null ? B.F129.netable : 0; }, function (v) { if (B.F129) { B.F129.netable = v; if (B.F129 && B.F129.gkBlendApply) B.F129.gkBlendApply(); } }],
    ['netdefl', 'Net: deflected pucks cannot knock it off (0/1)', 0, 1, 1, function () { return B.F129 && B.F129.netdefl != null ? B.F129.netdefl : 0; }, function (v) { if (B.F129) { B.F129.netdefl = v; if (B.F129 && B.F129.gkBlendApply) B.F129.gkBlendApply(); } }],
    ['netratk', 'Net: deflection rattle strength', 0.5, 3, 0.1, function () { return B.F129 && B.F129.netratk != null ? B.F129.netratk : 0; }, function (v) { if (B.F129) { B.F129.netratk = v; if (B.F129 && B.F129.gkBlendApply) B.F129.gkBlendApply(); } }],
    ['gcdropd', 'Goalie drop delay before going down (s)', 0, 0.2, 0.005, function () { return B.F129 && B.F129.gcdropd != null ? B.F129.gcdropd : 0; }, function (v) { B.F129.gcdropd = v; if ('gcdropd' === 'gcdropd' && B.GK) B.GK.dropDelay = v; if ('gcdropd' === 'gdownhold' && B.GKP) B.GKP.downMul = v; }],
    ['gdownhold', 'Goalie hold strength while down on the puck', 0.5, 5, 0.1, function () { return B.F129 && B.F129.gdownhold != null ? B.F129.gdownhold : 0; }, function (v) { B.F129.gdownhold = v; if ('gdownhold' === 'gcdropd' && B.GK) B.GK.dropDelay = v; if ('gdownhold' === 'gdownhold' && B.GKP) B.GKP.downMul = v; }],
    ['gkrework', 'Goalie 130 save rework on/off', 0, 1, 1, function () { return B.F130 && B.F130.gkrework != null ? B.F130.gkrework : 0; }, function (v) { if (B.F130) B.F130.gkrework = v; }],
    ['gscoopr', 'Goalie scoop sphere for loose pucks (rink units)', 0.05, 0.35, 0.01, function () { return B.F130 && B.F130.gscoopr != null ? B.F130.gscoopr : 0; }, function (v) { if (B.F130) B.F130.gscoopr = v; }],
    ['gshotlive', 'Goalie: shot counts as live for (s)', 0, 3, 0.1, function () { return B.F130 && B.F130.gshotlive != null ? B.F130.gshotlive : 0; }, function (v) { if (B.F130) B.F130.gshotlive = v; }],
    ['gdeadsp', 'Goalie: puck counted dead below speed', 0, 1.5, 0.05, function () { return B.F130 && B.F130.gdeadsp != null ? B.F130.gdeadsp : 0; }, function (v) { if (B.F130) B.F130.gdeadsp = v; }],
    ['gbodyx', 'Goalie: shot within this of body = butterfly', 0, 0.1, 0.005, function () { return B.F130 && B.F130.gbodyx != null ? B.F130.gbodyx : 0; }, function (v) { if (B.F130) B.F130.gbodyx = v; }],
    ['gwidex', 'Goalie: shot wider than this = lunge', 0.03, 0.2, 0.005, function () { return B.F130 && B.F130.gwidex != null ? B.F130.gwidex : 0; }, function (v) { if (B.F130) B.F130.gwidex = v; }],
    ['gsidefix', 'Goalie: fix wrong-side saves', 0, 1, 1, function () { return B.F130 && B.F130.gsidefix != null ? B.F130.gsidefix : 0; }, function (v) { if (B.F130) B.F130.gsidefix = v; }],
    ['gglove', 'Glove catch on high shots on/off', 0, 1, 1, function () { return B.F130 && B.F130.gglove != null ? B.F130.gglove : 0; }, function (v) { if (B.F130) B.F130.gglove = v; }],
    ['gglovez', 'Glove catch: min puck height', 0.01, 0.1, 0.005, function () { return B.F130 && B.F130.gglovez != null ? B.F130.gglovez : 0; }, function (v) { if (B.F130) B.F130.gglovez = v; }],
    ['gglovecatch', 'Glove catch: sideways reach', 0.02, 0.15, 0.005, function () { return B.F130 && B.F130.gglovecatch != null ? B.F130.gglovecatch : 0; }, function (v) { if (B.F130) B.F130.gglovecatch = v; }],
    ['gglovep', 'Glove catch probability', 0, 1, 0.05, function () { return B.F130 && B.F130.gglovep != null ? B.F130.gglovep : 0; }, function (v) { if (B.F130) B.F130.gglovep = v; }],
    ['glovsnap', 'Glove snap clip on catches', 0, 1, 1, function () { return B.F130 && B.F130.glovsnap != null ? B.F130.glovsnap : 0; }, function (v) { if (B.F130) B.F130.glovsnap = v; }],
    ['repfull', 'Replay: full screen', 0, 1, 1, function () { return B.F130 && B.F130.repfull != null ? B.F130.repfull : 0; }, function (v) { if (B.F130) B.F130.repfull = v; }],
    ['repmin', 'Replay: minimum time on screen (s)', 0, 5, 0.1, function () { return B.F130 && B.F130.repmin != null ? B.F130.repmin : 0; }, function (v) { if (B.F130) B.F130.repmin = v; }],
    ['reptrimx', 'Replay: trim range extra each side (s)', 0, 3, 0.1, function () { return B.F130 && B.F130.reptrimx != null ? B.F130.reptrimx : 0; }, function (v) { if (B.F130) B.F130.reptrimx = v; }],
    ['repvote', 'Replay: skip needs both players in multiplayer', 0, 1, 1, function () { return B.F130 && B.F130.repvote != null ? B.F130.repvote : 0; }, function (v) { if (B.F130) B.F130.repvote = v; }],
    ['puckk', 'Puck size scale', 0.5, 1.2, 0.01, function () { return B.F130 && B.F130.puckk != null ? B.F130.puckk : 0; }, function (v) { if (B.F130) B.F130.puckk = v; }],
    ['pglow', 'Puck glow on phone', 0, 1, 0.05, function () { return B.F130 && B.F130.pglow != null ? B.F130.pglow : 0; }, function (v) { if (B.F130) B.F130.pglow = v; }],
    ['pglowtv', 'Puck glow on TV', 0, 1, 0.05, function () { return B.F130 && B.F130.pglowtv != null ? B.F130.pglowtv : 0; }, function (v) { if (B.F130) B.F130.pglowtv = v; }],
    ['fire', 'Puck fire on hard shots', 0, 1, 1, function () { return B.F130 && B.F130.fire != null ? B.F130.fire : 0; }, function (v) { if (B.F130) B.F130.fire = v; }],
    ['firev', 'Puck fire: min shot speed', 1, 5, 0.1, function () { return B.F130 && B.F130.firev != null ? B.F130.firev : 0; }, function (v) { if (B.F130) B.F130.firev = v; }],
    ['tvtop', 'TV: stats strip at top', 0, 1, 1, function () { return B.F130 && B.F130.tvtop != null ? B.F130.tvtop : 0; }, function (v) { if (B.F130) B.F130.tvtop = v; }],
    ['enddeck', 'End-game highlight deck', 0, 1, 1, function () { return B.F130 && B.F130.enddeck != null ? B.F130.enddeck : 0; }, function (v) { if (B.F130) B.F130.enddeck = v; }],
    ['endcards', 'End-game highlight cards (1-6)', 1, 6, 1, function () { return B.F130 && B.F130.endcards != null ? B.F130.endcards : 0; }, function (v) { if (B.F130) B.F130.endcards = v; }],
    ['endcardlen', 'End-game card length (s)', 1, 5, 0.1, function () { return B.F130 && B.F130.endcardlen != null ? B.F130.endcardlen : 0; }, function (v) { if (B.F130) B.F130.endcardlen = v; }],
    ['gglovez', 'Glove catch (131 fix): min puck height', 0.005, 0.05, 0.001, function () { return B.F130 && B.F130.gglovez != null ? B.F130.gglovez : 0; }, function (v) { var X = B.F130; if (X) X.gglovez = v; }],
    ['skipnet', 'Skip replay votes over the table connection', 0, 1, 1, function () { return B.F131 && B.F131.skipnet != null ? B.F131.skipnet : 0; }, function (v) { var X = B.F131; if (X) X.skipnet = v; }],
    ['gkshotonly', 'Goalie: save pose only once a shot is on', 0, 1, 1, function () { return B.F132 && B.F132.gkshotonly != null ? B.F132.gkshotonly : 0; }, function (v) { if (B.F132) B.F132.gkshotonly = v; }],
    ['gkshotwin', 'Goalie: shot counts as live for (s)', 0.3, 3, 0.1, function () { return B.F132 && B.F132.gkshotwin != null ? B.F132.gkshotwin : 0; }, function (v) { if (B.F132) B.F132.gkshotwin = v; }],
    ['gkshotv', 'Goalie: puck toward him counts as shot above speed', 0.1, 2, 0.05, function () { return B.F132 && B.F132.gkshotv != null ? B.F132.gkshotv : 0; }, function (v) { if (B.F132) B.F132.gkshotv = v; }],
    ['gtrapflat', 'Cover trap: puck flat, no spin', 0, 1, 1, function () { return B.F132 && B.F132.gtrapflat != null ? B.F132.gtrapflat : 0; }, function (v) { if (B.F132) B.F132.gtrapflat = v; }],
    ['gtrapdamp', 'Cover trap: drift damping per s', 0, 15, 0.5, function () { return B.F132 && B.F132.gtrapdamp != null ? B.F132.gtrapdamp : 0; }, function (v) { if (B.F132) B.F132.gtrapdamp = v; }],
    ['gglovelock', 'Glove: lock puck with no spin after contact', 0, 1, 1, function () { return B.F132 && B.F132.gglovelock != null ? B.F132.gglovelock : 0; }, function (v) { if (B.F132) B.F132.gglovelock = v; }],
    ['gglovespin', 'Glove: spin allowed after contact (s)', 0, 0.5, 0.01, function () { return B.F132 && B.F132.gglovespin != null ? B.F132.gglovespin : 0; }, function (v) { if (B.F132) B.F132.gglovespin = v; }],
    ['gwhiston', 'Real game: whistle soon after glove/cover', 0, 1, 1, function () { return B.F132 && B.F132.gwhiston != null ? B.F132.gwhiston : 0; }, function (v) { if (B.F132) B.F132.gwhiston = v; }],
    ['gwhist', 'Real game: whistle delay after catch (s)', 0, 2, 0.05, function () { return B.F132 && B.F132.gwhist != null ? B.F132.gwhist : 0; }, function (v) { if (B.F132) B.F132.gwhist = v; }],
    ['greadyfast', 'Back to ready fast after saves', 0, 1, 1, function () { return B.F132 && B.F132.greadyfast != null ? B.F132.greadyfast : 0; }, function (v) { if (B.F132) B.F132.greadyfast = v; }],
    ['gholdk', 'Save pose hold length scale', 0.1, 1.5, 0.05, function () { return B.F132 && B.F132.gholdk != null ? B.F132.gholdk : 0; }, function (v) { if (B.F132) B.F132.gholdk = v; }],
    ['jclen', 'Jump catch: animation length scale', 0.3, 1.5, 0.05, function () { return B.F132 && B.F132.jclen != null ? B.F132.jclen : 0; }, function (v) { if (B.F132) B.F132.jclen = v; }],
    ['shuf', 'Goalie foot shuffle layer', 0, 1, 1, function () { return B.F132 && B.F132.shuf != null ? B.F132.shuf : 0; }, function (v) { if (B.F132) B.F132.shuf = v; }],
    ['shufamp', 'Goalie shuffle amplitude', 0, 3, 0.05, function () { return B.F132 && B.F132.shufamp != null ? B.F132.shufamp : 0; }, function (v) { if (B.F132) B.F132.shufamp = v; }],
    ['shufspd', 'Goalie shuffle speed', 0.2, 3, 0.05, function () { return B.F132 && B.F132.shufspd != null ? B.F132.shufspd : 0; }, function (v) { if (B.F132) B.F132.shufspd = v; }],
    ['galive', 'Goalie alive between shots (on/off)', 0, 1, 1, function () { return B.F140 && B.F140.galive != null ? B.F140.galive : 1; }, function (v) { if (B.F140) B.F140.galive = v; }],
    ['menudim', 'Menu: bar dim (brightness kept)', 0, 1, 0.05, function () { B.F141 = B.F141 || {}; return B.F141.menudim != null ? B.F141.menudim : .55; }, function (v) { B.F141 = B.F141 || {}; B.F141.menudim = v; }],
    ['menuorbit', 'Menu: orbit speed rad/s', 0, 0.6, 0.01, function () { B.F141 = B.F141 || {}; return B.F141.menuorbit != null ? B.F141.menuorbit : .12; }, function (v) { B.F141 = B.F141 || {}; B.F141.menuorbit = v; }],
    ['menudive', 'Menu: camera dive seconds', 0.5, 8, 0.1, function () { B.F141 = B.F141 || {}; return B.F141.menudive != null ? B.F141.menudive : 2.6; }, function (v) { B.F141 = B.F141 || {}; B.F141.menudive = v; }],
    ['menulight', 'Menu: rink light from below centre', 0, 4, 0.1, function () { B.F141 = B.F141 || {}; return B.F141.menulight != null ? B.F141.menulight : 1.2; }, function (v) { B.F141 = B.F141 || {}; B.F141.menulight = v; }],
    ['gidle', 'Goalie idle weight shift', 0, 3, 0.1, function () { return B.F140 && B.F140.gidle != null ? B.F140.gidle : 1; }, function (v) { if (B.F140) B.F140.gidle = v; }],
    ['gshuffle', 'Goalie foot shuffle / steps', 0, 3, 0.1, function () { return B.F140 && B.F140.gshuffle != null ? B.F140.gshuffle : 1; }, function (v) { if (B.F140) B.F140.gshuffle = v; }],
    ['gtwist', 'Goalie hip + shoulder twist', 0, 3, 0.1, function () { return B.F140 && B.F140.gtwist != null ? B.F140.gtwist : 1; }, function (v) { if (B.F140) B.F140.gtwist = v; }],
    ['gshadow', 'Goalie shadow the puck angle', 0, 2, 0.05, function () { return B.F140 && B.F140.gshadow != null ? B.F140.gshadow : 0.6; }, function (v) { if (B.F140) B.F140.gshadow = v; }],
    ['gcross', 'Goalie cross-slot pass reaction', 0, 3, 0.1, function () { return B.F140 && B.F140.gcross != null ? B.F140.gcross : 1; }, function (v) { if (B.F140) B.F140.gcross = v; }],
    ['gtaps', 'Goalie stance shifts + stick taps', 0, 3, 0.1, function () { return B.F140 && B.F140.gtaps != null ? B.F140.gtaps : 1; }, function (v) { if (B.F140) B.F140.gtaps = v; }],
    ['gphone', 'Keep goalies rigged on phones (tiers 0-2)', 0, 1, 1, function () { return B.F140 && B.F140.gphone != null ? B.F140.gphone : 1; }, function (v) { if (B.F140) B.F140.gphone = v; }],
    ['pegk', 'Net peg thickness scale', 0.2, 1.2, 0.05, function () { return B.F132 && B.F132.pegk != null ? B.F132.pegk : 0; }, function (v) { if (B.F132) B.F132.pegk = v; }],
    ['postmarks', 'Post paint chips', 0, 1, 1, function () { return B.F132 && B.F132.postmarks != null ? B.F132.postmarks : 0; }, function (v) { if (B.F132) B.F132.postmarks = v; }],
    ['postmarkmax', 'Post chips max per post', 0, 16, 1, function () { return B.F132 && B.F132.postmarkmax != null ? B.F132.postmarkmax : 0; }, function (v) { if (B.F132) B.F132.postmarkmax = v; }],
    ['postmarkv', 'Post chips: min hit speed', 0, 4, 0.1, function () { return B.F132 && B.F132.postmarkv != null ? B.F132.postmarkv : 0; }, function (v) { if (B.F132) B.F132.postmarkv = v; }],
    ['headtrk', 'Head tracking blend', 0, 1, 0.01, function () { return B.F132 && B.F132.headtrk != null ? B.F132.headtrk : 0; }, function (v) { if (B.F132) B.F132.headtrk = v; }],
    ['headtrkmax', 'Head tracking max angle (deg)', 0, 60, 1, function () { return B.F132 && B.F132.headtrkmax != null ? B.F132.headtrkmax : 0; }, function (v) { if (B.F132) B.F132.headtrkmax = v; }],
    ['headlag', 'Head tracking random lag on/off', 0, 1, 1, function () { return B.F132 && B.F132.headlag != null ? B.F132.headlag : 0; }, function (v) { if (B.F132) B.F132.headlag = v; }],
    ['jhang2', 'Skater jump hang (frames, 3-5)', 3, 5, 1, function () { return B.F118 ? B.F118.jhang : 0; }, function (v) { if (B.F118) B.F118.jhang = v; }],
    ['gjlen', 'Goalie jump catch: animation length scale', 0.3, 1.5, 0.05, function () { return B.F133 && B.F133.gjlen != null ? B.F133.gjlen : 0; }, function (v) { if (B.F133) B.F133.gjlen = v; }],
    ['gjhang', 'Goalie jump catch: hang at the top (frames)', 0, 8, 1, function () { return B.F133 && B.F133.gjhang != null ? B.F133.gjhang : 0; }, function (v) { if (B.F133) B.F133.gjhang = v; }],
    ['gproxyshow', 'Old blue goalie reach-box placeholder (0 hidden)', 0, 1, 1, function () { return B.F134 && B.F134.gproxyshow != null ? B.F134.gproxyshow : 0; }, function (v) { if (B.F134) B.F134.gproxyshow = v; }],
    ['camreset', 'Reset camera/zoom after a replay ends (0/1)', 0, 1, 1, function () { return B.F134 && B.F134.camreset != null ? B.F134.camreset : 0; }, function (v) { if (B.F134) B.F134.camreset = v; }],
    ['skipsbtn', 'Show SKIP REPLAY only with 2+ phones (0/1)', 0, 1, 1, function () { return B.F134 && B.F134.skipsbtn != null ? B.F134.skipsbtn : 0; }, function (v) { if (B.F134) B.F134.skipsbtn = v; }],
    ['solotap', 'Solo: tap the replay to skip after lockout (0/1)', 0, 1, 1, function () { return B.F134 && B.F134.solotap != null ? B.F134.solotap : 0; }, function (v) { if (B.F134) B.F134.solotap = v; }],
    ['endbar', 'End game: compact result bar while the deck plays (0/1)', 0, 1, 1, function () { return B.F134 && B.F134.endbar != null ? B.F134.endbar : 0; }, function (v) { if (B.F134) B.F134.endbar = v; }],
    ['gdropstrict', 'Goalie drop: strict loose/slow/low only (0/1)', 0, 1, 1, function () { return B.F134 && B.F134.gdropstrict != null ? B.F134.gdropstrict : 0; }, function (v) { if (B.F134) B.F134.gdropstrict = v; }],
    ['gdropv', 'Goalie drop: max puck speed', 0, 1.5, 0.05, function () { return B.F134 && B.F134.gdropv != null ? B.F134.gdropv : 0; }, function (v) { if (B.F134) B.F134.gdropv = v; }],
    ['gdroplow', 'Goalie drop: max puck height', 0, 0.06, 0.002, function () { return B.F134 && B.F134.gdroplow != null ? B.F134.gdroplow : 0; }, function (v) { if (B.F134) B.F134.gdroplow = v; }],
    ['gdropdead', 'Goalie drop: speed below which a live-shot rebound counts as dead', 0, 0.6, 0.02, function () { return B.F134 && B.F134.gdropdead != null ? B.F134.gdropdead : 0; }, function (v) { if (B.F134) B.F134.gdropdead = v; }],
    ['gholdkeep', 'Goalie keeps a covered puck (poke meter) (0/1)', 0, 1, 1, function () { return B.F134 && B.F134.gholdkeep != null ? B.F134.gholdkeep : 0; }, function (v) { if (B.F134) B.F134.gholdkeep = v; }],
    ['gpokemeter', 'Covered puck: hard pokes needed to free it', 1, 10, 1, function () { return B.F134 && B.F134.gpokemeter != null ? B.F134.gpokemeter : 0; }, function (v) { if (B.F134) B.F134.gpokemeter = v; }],
    ['gpokegap', 'Covered puck: min seconds between counted pokes', 0.05, 1, 0.05, function () { return B.F134 && B.F134.gpokegap != null ? B.F134.gpokegap : 0; }, function (v) { if (B.F134) B.F134.gpokegap = v; }],
    ['gcoverwh', 'Whistle after a held cover (s)', 0.1, 5, 0.1, function () { return B.F134 && B.F134.gcoverwh != null ? B.F134.gcoverwh : 0; }, function (v) { if (B.F134) B.F134.gcoverwh = v; }],
    ['pegk134', 'Net peg diameter scale (extra, on top of pegk)', 0.2, 1.2, 0.05, function () { return B.F134 && B.F134.pegk134 != null ? B.F134.pegk134 : 0; }, function (v) { if (B.F134) B.F134.pegk134 = v; }],
    ['rag', 'Ragdoll on body checks (0/1)', 0, 1, 1, function () { return B.F135 && B.F135.rag != null ? B.F135.rag : 0; }, function (v) { if (B.F135) B.F135.rag = v; }],
    ['ragdur', 'Ragdoll length before get-up (s)', 0.3, 4, 0.1, function () { return B.F135 && B.F135.ragdur != null ? B.F135.ragdur : 0; }, function (v) { if (B.F135) B.F135.ragdur = v; }],
    ['ragmax', 'Max ragdolls at once', 0, 6, 1, function () { return B.F135 && B.F135.ragmax != null ? B.F135.ragmax : 0; }, function (v) { if (B.F135) B.F135.ragmax = v; }],
    ['ragk', 'Ragdoll impulse strength', 0.2, 3, 0.1, function () { return B.F135 && B.F135.ragk != null ? B.F135.ragk : 0; }, function (v) { if (B.F135) B.F135.ragk = v; }],
    ['ragthr', 'Ragdoll: minimum hit strength (down time)', 0.3, 1.6, 0.05, function () { return B.F135 && B.F135.ragthr != null ? B.F135.ragthr : 0; }, function (v) { if (B.F135) B.F135.ragthr = v; }],
    ['gslap', 'Goalie slap clear: on/off', 0, 1, 1, function () { return B.F136 ? B.F136.gslap : 1; }, function (v) { if (B.F136) B.F136.gslap = v; }],
    ['gslapk', 'Slap clear: hit strength', 0.4, 3, 0.1, function () { return B.F136 ? B.F136.gslapk : 1.6; }, function (v) { if (B.F136) B.F136.gslapk = v; }],
    ['gslapsp', 'Slap clear: spread (degrees)', 0, 90, 5, function () { return B.F136 ? B.F136.gslapsp : 40; }, function (v) { if (B.F136) B.F136.gslapsp = v; }],
    ['gslapch', 'Slap clear: trigger chance (slow loose puck)', 0, 1, 0.05, function () { return B.F136 ? B.F136.gslapch : 0.5; }, function (v) { if (B.F136) B.F136.gslapch = v; }],
    ['gslapwh', 'Slap clear: post-whistle chance', 0, 1, 0.05, function () { return B.F136 ? B.F136.gslapwh : 0.35; }, function (v) { if (B.F136) B.F136.gslapwh = v; }],
    ['cardspread', 'Highlight cards: spread (0 = old stack)', 0, 1.6, 0.1, function () { return B.F137 && B.F137.cardspread != null ? B.F137.cardspread : 1; }, function (v) { if (B.F137) B.F137.cardspread = v; }],
    ['cardhold137', 'Highlight cards: hold s (0 = stay until tap)', 0, 4, 0.1, function () { return B.F137 ? B.F137.cardhold : 0; }, function (v) { if (B.F137) B.F137.cardhold = v; }],
    ['hapgain', 'Haptics: possession gain / grab carrier', 0, 1, 1, function () { return B.F137 && B.F137.hapgain != null ? B.F137.hapgain : 1; }, function (v) { if (B.F137) B.F137.hapgain = v; }],
    ['hapcatch', 'Haptics: glove catch / save', 0, 1, 1, function () { return B.F137 && B.F137.hapcatch != null ? B.F137.hapcatch : 1; }, function (v) { if (B.F137) B.F137.hapcatch = v; }],
    ['hapk', 'Haptics: pulse length scale', 0.3, 3, 0.1, function () { return B.F137 && B.F137.hapk != null ? B.F137.hapk : 1; }, function (v) { if (B.F137) B.F137.hapk = v; }],
    ['hapdebug', 'Haptics: debug overlay (flash on buzz)', 0, 1, 1, function () { return B.F137 && B.F137.hapdebug != null ? B.F137.hapdebug : 0; }, function (v) { if (B.F137) B.F137.hapdebug = v; }],
    ['ko', 'Knocked-down look on/off', 0, 1, 1, function () { return B.F137 && B.F137.ko != null ? B.F137.ko : 1; }, function (v) { if (B.F137) B.F137.ko = v; }],
    ['kotrans', 'Knocked-down: transparency', 0.1, 1, 0.05, function () { return B.F137 && B.F137.kotrans != null ? B.F137.kotrans : 0.5; }, function (v) { if (B.F137) B.F137.kotrans = v; }],
    ['koflash', 'Knocked-down: flash rate (Hz)', 0.2, 4, 0.1, function () { return B.F137 && B.F137.koflash != null ? B.F137.koflash : 1.2; }, function (v) { if (B.F137) B.F137.koflash = v; }],
    ['linestretch', 'Line stretch: reach off lanes (x)', 0.5, 2.5, 0.05, function () { return B.F137 && B.F137.linestretch != null ? B.F137.linestretch : 1.3; }, function (v) { if (B.F137) B.F137.linestretch = v; }],
    ['aiagg', 'AI aggression: body checks (x)', 0, 3, 0.1, function () { return B.F137 && B.F137.aiagg != null ? B.F137.aiagg : 1; }, function (v) { if (B.F137) B.F137.aiagg = v; }],
    ['aipoke', 'AI poke checks when vicious (x)', 0, 3, 0.1, function () { return B.F137 && B.F137.aipoke != null ? B.F137.aipoke : 1; }, function (v) { if (B.F137) B.F137.aipoke = v; }],
    ['aivicious', 'AI vicious mood (x)', 0, 3, 0.1, function () { return B.F137 && B.F137.aivicious != null ? B.F137.aivicious : 1; }, function (v) { if (B.F137) B.F137.aivicious = v; }],
    ['aiwatchk', 'AI checks in watch mode: rate scale', 0, 1.5, 0.05, function () { return B.F137 && B.F137.aiwatchk != null ? B.F137.aiwatchk : 0.6; }, function (v) { if (B.F137) B.F137.aiwatchk = v; }],
    ['chkspec', 'Check timing spectrum on/off', 0, 1, 1, function () { return B.F138 && B.F138.chkspec != null ? B.F138.chkspec : 1; }, function (v) { if (B.F138) B.F138.chkspec = v; }],
    ['chkeven', 'Check timing: even clash gap (s)', 0, 0.1, 0.005, function () { return B.F138 && B.F138.chkeven != null ? B.F138.chkeven : 0.04; }, function (v) { if (B.F138) B.F138.chkeven = v; }],
    ['chkclose', 'Check timing: close loss gap (s)', 0.02, 0.3, 0.01, function () { return B.F138 && B.F138.chkclose != null ? B.F138.chkclose : 0.12; }, function (v) { if (B.F138) B.F138.chkclose = v; }],
    ['chkwin', 'Check timing: win gap (s)', 0.05, 0.6, 0.01, function () { return B.F138 && B.F138.chkwin != null ? B.F138.chkwin : 0.25; }, function (v) { if (B.F138) B.F138.chkwin = v; }],
    ['chkdrag', 'Check timing: drag factor', 0.1, 1, 0.05, function () { return B.F138 && B.F138.chkdrag != null ? B.F138.chkdrag : 0.5; }, function (v) { if (B.F138) B.F138.chkdrag = v; }],
    ['chkdragt', 'Check timing: drag duration (s)', 0.2, 3, 0.1, function () { return B.F138 && B.F138.chkdragt != null ? B.F138.chkdragt : 1; }, function (v) { if (B.F138) B.F138.chkdragt = v; }],
    ['chkstag', 'Check timing: stumble duration (s)', 0.1, 1.5, 0.05, function () { return B.F138 && B.F138.chkstag != null ? B.F138.chkstag : 0.45; }, function (v) { if (B.F138) B.F138.chkstag = v; }],
    ['chkpop', 'Check timing: even clash puck pop (vz)', 0, 2, 0.05, function () { return B.F138 && B.F138.chkpop != null ? B.F138.chkpop : 0.9; }, function (v) { if (B.F138) B.F138.chkpop = v; }],
    ['aiwolves', 'Ridge Wolves profile on Red (on/off)', 0, 1, 1, function () { return B.F138 && B.F138.aiwolves != null ? B.F138.aiwolves : 1; }, function (v) { if (B.F138) B.F138.aiwolves = v; }],
    ['aimood', 'AI personality: event push strength', 0, 3, 0.1, function () { return B.F138 && B.F138.aimood != null ? B.F138.aimood : 1; }, function (v) { if (B.F138) B.F138.aimood = v; }],
    ['aidrift', 'AI personality: drift speed', 0, 0.3, 0.01, function () { return B.F138 && B.F138.aidrift != null ? B.F138.aidrift : 0.05; }, function (v) { if (B.F138) B.F138.aidrift = v; }],
    ['carrysnag', 'Puck carrier can start a check (on/off)', 0, 1, 1, function () { return B.F139 && B.F139.carrysnag != null ? B.F139.carrysnag : 1; }, function (v) { if (B.F139) B.F139.carrysnag = v; }],
    ['aidisc', 'AI discipline effect (x)', 0, 2, 0.1, function () { return B.F139 && B.F139.aidisc != null ? B.F139.aidisc : 1; }, function (v) { if (B.F139) B.F139.aidisc = v; }],
    ['airisk', 'AI risk / line stretch effect (x)', 0, 2, 0.1, function () { return B.F139 && B.F139.airisk != null ? B.F139.airisk : 1; }, function (v) { if (B.F139) B.F139.airisk = v; }],
    ['aiplay', 'AI playbook body-chess effect (x)', 0, 2, 0.1, function () { return B.F139 && B.F139.aiplay != null ? B.F139.aiplay : 1; }, function (v) { if (B.F139) B.F139.aiplay = v; }],
    ['ragup', 'Ragdoll: blend back to ready (s)', 0.1, 2, 0.05, function () { return B.F135 && B.F135.ragup != null ? B.F135.ragup : 0; }, function (v) { if (B.F135) B.F135.ragup = v; }],
    ['ovhold', 'Overhead cinematic hold after skip (s)', 0, 20, 0.5, function () { return B.F118 ? B.F118.ovhold : 0; }, function (v) { if (B.F118) B.F118.ovhold = v; }],
    ['tvcam', 'Scorebox TV cam (HEAVY; 0/1)', 0, 1, 1, function () { return B.F118 ? B.F118.tvcam : 0; }, function (v) { if (B.F118) B.F118.tvcam = v; }],
    ['tvfps', 'Scorebox screens fps', 5, 30, 1, function () { return B.F118 ? B.F118.tvfps : 0; }, function (v) { if (B.F118) B.F118.tvfps = v; }],
    ['tvres', 'Scorebox screen resolution (px)', 128, 512, 32, function () { return B.F118 ? B.F118.tvres : 0; }, function (v) { if (B.F118) B.F118.tvres = v; }],
    ['cinek', 'Overhead cinematic height x', 0.5, 1.8, 0.05, function () { return B.F118 ? B.F118.cinek : 0; }, function (v) { if (B.F118) B.F118.cinek = v; }],
    ['imont', 'Intermission montage clips', 0, 6, 1, function () { return B.F118 ? B.F118.imont : 0; }, function (v) { if (B.F118) B.F118.imont = v; }],
    ['hlock', 'Puck-lock haptic tick (0/1; Android only)', 0, 1, 1, function () { return B.F117 ? B.F117.hlock : 0; }, function (v) { if (B.F117) { B.F117.hlock = v; if (v > 0 && B.hlockTick) B.hlockTick(); } }],
    ['hlockms', 'Puck-lock tick length (ms)', 3, 20, 1, function () { return B.F117 ? B.F117.hlockms : 6; }, function (v) { if (B.F117) { B.F117.hlockms = v; if (B.hlockTick) B.hlockTick(); } }],
    ['hapother', 'Other in-play vibrations (0 = off)', 0, 1, 1, function () { return B.F117 ? B.F117.hapother : 0; }, function (v) { if (B.F117) B.F117.hapother = v; }],
    ['whipk', 'Whip range (x of 0.9.116; .5 = half)', 0, 1.5, 0.05, function () { return B.F117 ? B.F117.whipk : 0; }, function (v) { if (B.F117) B.F117.whipk = v; }],
    ['prec', 'Contact precision (0 = 0.9.116, 1 = tight)', 0, 1, 0.05, function () { return B.F117 ? B.F117.prec : 0; }, function (v) { if (B.F117) B.F117.prec = v; }],
    ['selrule', 'Touch-down: nearest natural centre (0/1)', 0, 1, 1, function () { return B.F117 ? B.F117.selrule : 0; }, function (v) { if (B.F117) B.F117.selrule = v; }],
    ['selboost', 'Grab catch-up boost (1/s)', 0, 12, 0.5, function () { return B.F117 ? B.F117.selboost : 0; }, function (v) { if (B.F117) B.F117.selboost = v; }],
    ['gcdrate', 'Grip-centre drift rate (higher = instant)', 2, 40, 1, function () { return B.F117 ? B.F117.gcdrate : 0; }, function (v) { if (B.F117) B.F117.gcdrate = v; }],
    ['leash', 'Aim leash (0/1)', 0, 1, 1, function () { return B.F117 ? B.F117.leash : 0; }, function (v) { if (B.F117) B.F117.leash = v; }],
    ['leashmax', 'Leash max (aimer diameters)', 1, 6, 0.25, function () { return B.F117 ? B.F117.leashmax : 0; }, function (v) { if (B.F117) B.F117.leashmax = v; }],
    ['leashsoft', 'Leash softening starts at (fraction)', 0, 0.95, 0.05, function () { return B.F117 ? B.F117.leashsoft : 0; }, function (v) { if (B.F117) B.F117.leashsoft = v; }],
    ['leashfast', 'Leash bypass finger speed (widths/s)', 0.4, 4, 0.1, function () { return B.F117 ? B.F117.leashfast : 0; }, function (v) { if (B.F117) B.F117.leashfast = v; }],
    ['aimcone', 'Aim assist cone (deg)', 0, 30, 1, function () { return B.F117 ? B.F117.aimcone : 0; }, function (v) { if (B.F117) B.F117.aimcone = v; }],
    ['aimmax', 'Aim assist max pull (deg)', 0, 15, 0.5, function () { return B.F117 ? B.F117.aimmax : 0; }, function (v) { if (B.F117) B.F117.aimmax = v; }],
    ['glassthr', 'Glass crack shot speed', 3, 4.6, 0.05, function () { return B.F117 ? B.F117.glassthr : 0; }, function (v) { if (B.F117) B.F117.glassthr = v; }],
    ['glassp', 'Glass crack chance on a hard shot', 0, 0.3, 0.01, function () { return B.F117 ? B.F117.glassp : 0; }, function (v) { if (B.F117) B.F117.glassp = v; }],
    ['gbp', 'Glass break chance on a board hit', 0, 0.1, 0.005, function () { return B.F117 ? B.F117.gbp : 0; }, function (v) { if (B.F117) B.F117.gbp = v; }],
    ['tempo', 'Tempo-scaled game speed (0 off, 1 full)', 0, 1, 0.05, function () { return B.F117 ? B.F117.tempo : 0; }, function (v) { if (B.F117) B.F117.tempo = v; }],
    ['tempomin', 'Tempo min speed', 0.7, 1, 0.01, function () { return B.F117 ? B.F117.tempomin : 0; }, function (v) { if (B.F117) B.F117.tempomin = v; }],
    ['tempomax', 'Tempo max speed', 1, 1.4, 0.01, function () { return B.F117 ? B.F117.tempomax : 0; }, function (v) { if (B.F117) B.F117.tempomax = v; }],
    ['tempoknee', 'Tempo S-curve knee (0 linear, higher = firmer holds)', 0, 4, .1, function () { return B.F117 ? B.F117.tempoknee : 0; }, function (v) { if (B.F117) B.F117.tempoknee = v; }],
    ['gkcalm', 'Goalie calm (s low-pass, 0 off)', 0, 0.6, 0.02, function () { return B.F117 ? B.F117.gkcalm : 0; }, function (v) { if (B.F117) B.F117.gkcalm = v; }],
    ['ctrchg', 'Charged-pass power bonus (0 off)', 0, 0.15, 0.01, function () { return B.F117 ? B.F117.ctrchg : 0; }, function (v) { if (B.F117) B.F117.ctrchg = v; }],
    ['glow', 'Puck glows (0 removed, 1 back)', 0, 1, 1, function () { return B.F117 ? B.F117.glow : 0; }, function (v) { if (B.F117) B.F117.glow = v; }],
    ['tapspread', 'Tap spread (x half-puck margin)', 0, 3, .1, function () { return TAP ? TAP.spread : 1; }, function (v) { if (TAP) TAP.spread = v; }],
    ['blkmin', 'Block width at top speed', 0.05, 1, .05, function () { return BLK ? BLK.min : .25; }, function (v) { if (BLK) BLK.min = v; }],
    ['blkv', 'Block thinning ends at speed', 1, 5, .1, function () { return BLK ? BLK.v : 3; }, function (v) { if (BLK) BLK.v = v; }],
    ['ctrcatch', 'Winger-to-centre catch reach', 1, 1.4, .02, function () { return CTRC ? CTRC.k : 1.1; }, function (v) { if (CTRC) CTRC.k = v; }],
    ['ctrwide', 'Centre wide-puck reach (skater widths)', 0, 2, .1, function () { return CTRW ? CTRW.k : 1; }, function (v) { if (CTRW) CTRW.k = v; }],
    ['ctrpoke', 'Auto-poke into that extra', 0, 1, .05, function () { return CTRW ? CTRW.poke : .5; }, function (v) { if (CTRW) CTRW.poke = v; }],
    ['lslow', 'Loose-puck grab at slow speed', 1, 3, .1, function () { return LG ? LG.slow : 1.8; }, function (v) { if (LG) LG.slow = v; }],
    ['ltime', 'Grab growth per second loose', 0, 1.5, .05, function () { return LG ? LG.time : .45; }, function (v) { if (LG) LG.time = v; }],
    ['lcap', 'Max grab-sphere multiplier', 1, 4, .1, function () { return LG ? LG.cap : 2.5; }, function (v) { if (LG) LG.cap = v; }],
    ['lrate', 'Grab-growth ramp speed', .5, 8, .1, function () { return LG ? LG.rate : 4.6; }, function (v) { if (LG) LG.rate = v; }],
    ['popv', 'Pop variation (0 = old pop)', 0, 2, .1, function () { return B.PV ? B.PV.popv : 1.18; }, function (v) { if (B.PV) B.PV.popv = v; }],
    ['popint', 'Pop strength vs game intensity', 0, 2, .1, function () { return B.PV ? B.PV.popint : 1.18; }, function (v) { if (B.PV) B.PV.popint = v; }],
    ['cdlen', 'Puck-drop countdown (s, 0 = off)', 0, 4, .1, function () { return B.PV ? B.PV.cdlen : 1.5; }, function (v) { if (B.PV) B.PV.cdlen = v; }],
    ['lockon', 'Net pegs locked (s per cycle, 0 = never)', 0, 6, .1, function () { return B.NLK ? B.NLK.on : 2; }, function (v) { if (B.NLK) B.NLK.on = v; }],
    ['lockoff', 'Net pegs unlocked (s per cycle, 0 = always locked)', 0, 6, .1, function () { return B.NLK ? B.NLK.off : 1; }, function (v) { if (B.NLK) B.NLK.off = v; }],
    ['pegmax', 'Max peg lift while locked', .002, .03, .001, function () { return B.NLK ? B.NLK.max : .01; }, function (v) { if (B.NLK) B.NLK.max = v; }],
    ['otr', 'One-timer radius (x, 0 = off)', 0, 3, .1, function () { return B.OT2 ? B.OT2.otr : 1; }, function (v) { if (B.OT2) B.OT2.otr = v; }],
    ['oth', 'One-timer max puck height', .02, .2, .005, function () { return B.OT2 ? B.OT2.oth : .085; }, function (v) { if (B.OT2) B.OT2.oth = v; }],
    ['hiknock', 'High-puck knockdown max reach', .05, .3, .005, function () { return B.OT2 ? B.OT2.hik : .17; }, function (v) { if (B.OT2) B.OT2.hik = v; }],
    ['grabr', 'Grab sphere scale (radius + height)', .6, 2.5, .05, function () { return B.GR ? B.GR.k : 1.2; }, function (v) { if (B.GR) B.GR.k = v; }],
    ['neth', 'Net height', .04, .16, .002, function () { return B.NETS ? B.NETS.h : .101; }, function (v) { if (B.setNet) B.setNet(v, 0, null, 0); }],
    ['ctrexag', 'Centre puck slide exaggeration (x)', 1, 3, .05, function () { return B.CTRW ? B.CTRW.ex : 1.6; }, function (v) { if (B.CTRW) B.CTRW.ex = v; }],
    ['tapr', 'Tap radius (puck circle around skater)', .02, .45, .005, function () { return TAP ? TAP.pr : .20; }, function (v) { if (TAP) TAP.pr = v; }],
    ['stickback', 'Dropped-stick return delay (s)', .3, 6, .1, function () { return root.BH105 && root.BH105.gear ? root.BH105.gear.stickback : 1.5; }, function (v) { if (root.BH105 && root.BH105.gear) root.BH105.gear.stickback = v; }],
    ['pfdark', 'Puck focus: darken edges (0/1)', 0, 1, 1, function () { return root.BH106 ? root.BH106.pf.dark : 0; }, function (v) { if (root.BH106) { root.BH106.pf.dark = v ? 1 : 0; root.BH106.save(); root.BH106.sync(); } }],
    ['pfblur', 'Puck focus: blur edges (0/1)', 0, 1, 1, function () { return root.BH106 ? root.BH106.pf.blur : 0; }, function (v) { if (root.BH106) { root.BH106.pf.blur = v ? 1 : 0; root.BH106.pf.blurOff = 0; root.BH106.save(); root.BH106.sync(); } }],
    ['pfsize', 'Puck focus feather (0 wide, 1 med, 2 close)', 0, 2, 1, function () { return root.BH106 ? ({ wide: 0, med: 1, close: 2 })[root.BH106.pf.size] : 1; }, function (v) { if (root.BH106) { root.BH106.pf.size = ['wide', 'med', 'close'][Math.round(v)] || 'med'; root.BH106.save(); root.BH106.sync(); } }],
    ['pfstr', 'Puck focus strength', .1, 1, .05, function () { return root.BH106 ? root.BH106.pf.str : .5; }, function (v) { if (root.BH106) { root.BH106.pf.str = v; root.BH106.save(); root.BH106.sync(); } }],
    ['gfdrain', 'Fatigue drain rate', 0, 4, .1, function () { return F.drain; }, function (v) { F.drain = v; }],
    ['gfrec', 'Recovery rate', 0, 4, .1, function () { return F.recover; }, function (v) { F.recover = v; }],
    ['gfeff', 'Fatigue effect strength', 0, 3, .1, function () { return F.effect; }, function (v) { F.effect = v; }],
    ['gfrt', 'Rattled duration (s)', 0, 8, .5, function () { return F.rattleT; }, function (v) { F.rattleT = v; }],
    ['gfrs', 'Rattled strength', 0, 3, .1, function () { return F.rattle; }, function (v) { F.rattle = v; }],
    ['gfflurry', 'Flurry threshold (shots in 3 s)', 2, 8, 1, function () { return F.flurryN; }, function (v) { F.flurryN = v; }],
    ['gfscr', 'Scrambled strength', 0, 3, .1, function () { return F.scr; }, function (v) { F.scr = v; }] ];
  var GK = root.BH994 && root.BH994.cfg, GKMq = B.GKM; if (GKMq && GKMq._padBase == null) GKMq._padBase = (GKMq.padMul != null ? GKMq.padMul : .55) * (B.GSLIDE ? B.GSLIDE.k : 1);
  var SL2 = [ ['gsnap', 'Goalie pose snap (x faster attack, 0 = old ease)', 0, 2.5, .1, function () { return GK ? GK.snap : 1.4; }, function (v) { if (GK) GK.snap = v; }],
    ['ghold', 'Goalie pose-to-pose hold (frames)', 0, 4, .5, function () { return GK ? GK.hold : 1.5; }, function (v) { if (GK) GK.hold = v; }],
    ['ghit', 'Goalie hit (0 off, 1 AI goalie only, 2 any goalie)', 0, 2, 1, function () { return B.GHIT ? B.GHIT.on : 2; }, function (v) { if (B.GHIT) B.GHIT.on = v; }],
    ['ghitspd', 'Goalie hit speed (x his keyed frame spacing, 1 = as keyed)', 0.3, 2.5, 0.05, function () { return B.GHIT ? B.GHIT.spd : 1; }, function (v) { if (B.GHIT) B.GHIT.spd = v; }],
    ['ghitbl', 'Goalie hit blend-in (frames, from any pose into f11)', 0, 10, 1, function () { return B.GHIT ? B.GHIT.bl : 3; }, function (v) { if (B.GHIT) B.GHIT.bl = v; }],
    ['ghitout', 'Goalie hit blend-out (frames, coil back to ready)', 1, 24, 1, function () { return B.GHIT ? B.GHIT.out : 8; }, function (v) { if (B.GHIT) B.GHIT.out = v; }],
    ['ghithold', 'Goalie hit coil hold (s)', 0, 1, 0.05, function () { return B.GHIT ? B.GHIT.hold : 0.25; }, function (v) { if (B.GHIT) B.GHIT.hold = v; }],
    ['ghitr', 'Goalie hit trigger reach (skater within, rink units)', 0.04, 0.3, 0.01, function () { return B.GHIT ? B.GHIT.r : 0.13; }, function (v) { if (B.GHIT) B.GHIT.r = v; }],
    ['ghitdly', 'Goalie hit trigger delay (s a skater must stay in reach)', 0, 0.6, 0.02, function () { return B.GHIT ? B.GHIT.dly : 0.12; }, function (v) { if (B.GHIT) B.GHIT.dly = v; }],
    ['ghitcd', 'Goalie hit cooldown (s)', 0, 6, 0.1, function () { return B.GHIT ? B.GHIT.cd : 2.5; }, function (v) { if (B.GHIT) B.GHIT.cd = v; }],
    ['ghitf', 'Goalie hit force on skaters (x shove)', 0, 3, 0.05, function () { return B.GHIT ? B.GHIT.f : 1; }, function (v) { if (B.GHIT) B.GHIT.f = v; }],
    ['ghitkd', 'Goalie hit knock-down chance (0-1)', 0, 1, 0.05, function () { return B.GHIT ? B.GHIT.kd : 0.35; }, function (v) { if (B.GHIT) B.GHIT.kd = v; }],
    ['gstr', 'Stretch saves on wide lateral reaches (1 = on)', 0, 1, 1, function () { return B.GSTR ? B.GSTR.on : 1; }, function (v) { if (B.GSTR) B.GSTR.on = v; }],
    ['gstrw', 'Stretch save: lateral reach that triggers it (metres, his frame)', .3, 1.6, .02, function () { return B.GSTR ? B.GSTR.w : .8; }, function (v) { if (B.GSTR) B.GSTR.w = v; }],
    ['gstrh', 'Stretch save: puck height split low / upright (metres)', .2, 1.2, .02, function () { return B.GSTR ? B.GSTR.h : .55; }, function (v) { if (B.GSTR) B.GSTR.h = v; }],
    ['glunge', 'High lunge (0 off, 1 on)', 0, 1, 1, function () { return B.GLUNGE ? B.GLUNGE.on : 1; }, function (v) { if (B.GLUNGE) B.GLUNGE.on = v; }],
    ['glungespd', 'High lunge speed (x his keyed frame spacing)', 0.3, 2.5, 0.05, function () { return B.GLUNGE ? B.GLUNGE.spd : 1; }, function (v) { if (B.GLUNGE) B.GLUNGE.spd = v; }],
    ['glungebl', 'High lunge blend-in (frames, from any pose into f1)', 0, 10, 1, function () { return B.GLUNGE ? B.GLUNGE.bl : 3; }, function (v) { if (B.GLUNGE) B.GLUNGE.bl = v; }],
    ['glungereach', 'High lunge reach (x root travel / max lateral)', 0.3, 1.5, 0.05, function () { return B.GLUNGE ? B.GLUNGE.reach : 1; }, function (v) { if (B.GLUNGE) B.GLUNGE.reach = v; }],
    ['glungecatch', 'High lunge glove catch radius (metres)', 0.1, 1, 0.02, function () { return B.GLUNGE ? B.GLUNGE.catchR : 0.35; }, function (v) { if (B.GLUNGE) B.GLUNGE.catchR = v; }],
    ['glungeh', 'High lunge min puck height / arrival (metres)', 0, 1.2, 0.02, function () { return B.GLUNGE ? B.GLUNGE.h : 0.3; }, function (v) { if (B.GLUNGE) B.GLUNGE.h = v; }],
    ['glungeout', 'High lunge branch / end blend (frames)', 1, 24, 1, function () { return B.GLUNGE ? B.GLUNGE.out : 6; }, function (v) { if (B.GLUNGE) B.GLUNGE.out = v; }],
    ['fw', 'Goal fireworks (0 off, 1 on)', 0, 1, 1, function () { return B.FW ? B.FW.on : 1; }, function (v) { if (B.FW) B.FW.on = v; }],
    ['fwscale', 'Fireworks particle scale (x)', .2, 2, .05, function () { return B.FW ? B.FW.scale : 1; }, function (v) { if (B.FW) B.FW.scale = v; }],
    ['fwmax', 'Fireworks particle cap, desktop', 100, 1400, 50, function () { return B.FW ? B.FW.max : 1400; }, function (v) { if (B.FW) B.FW.max = v; }],
    ['fwphone', 'Fireworks particle cap, phone', 60, 900, 10, function () { return B.FW ? B.FW.phone : 450; }, function (v) { if (B.FW) B.FW.phone = v; }],
    ['gslide', 'Goalie slide on pads (x, 1 = v0.9.106 minus 20%)', .6, 2, .05, function () { return B.GSLIDE ? B.GSLIDE.k : 1.2; }, function (v) { if (B.GSLIDE) B.GSLIDE.k = v; if (GKMq) GKMq.padMul = GKMq._padBase / v; }],
    ['gcover', 'Cover preference (0 = block, 1 = old cover)', 0, 1, .05, function () { return B.GCOVER ? B.GCOVER.pref : .25; }, function (v) { if (B.GCOVER) B.GCOVER.pref = v; }],
    ['tapscr', 'Scramble tap circle near the net (x)', 1, 3, .1, function () { return B.TAPSCR ? B.TAPSCR.k : 2.05; }, function (v) { if (B.TAPSCR) B.TAPSCR.k = v; }],
    ['flicklift', 'Flick lift (0 = off)', 0, 1.5, .05, function () { return B.FLICK ? B.FLICK.k : .5; }, function (v) { if (B.FLICK) B.FLICK.k = v; }],
    ['dotjit', 'Faceoff dot landing spread', 0, .1, .005, function () { return B.DOTARC ? B.DOTARC.jit : .035; }, function (v) { if (B.DOTARC) B.DOTARC.jit = v; }],
    ['sogr', 'Shots-on-goal radius', .2, 1.2, .02, function () { return B.SOG ? B.SOG.r : .62; }, function (v) { if (B.SOG) B.SOG.r = v; }],
    ['ctrwmax', 'Centre wide carry clamp (body widths each side)', 0, 6, .1, function () { return B.CTRW && B.CTRW.kH != null ? B.CTRW.kH : 2.8; }, function (v) { if (B.CTRW) B.CTRW.kH = v; }],
    ['ctrlat', 'Centre lateral x finger / sweep', .5, 8, .1, function () { return B.CTRW ? B.CTRW.lat : 3.6; }, function (v) { if (B.CTRW) B.CTRW.lat = v; }],
    ['ctrslide', 'Centre player slide off his line (x stretch)', .5, 2, .05, function () { return B.CTRW && B.CTRW.slide != null ? B.CTRW.slide : 1.10; }, function (v) { if (B.CTRW) B.CTRW.slide = v; }],
    ['bncfall', 'Bounce restitution fall-off (0 = off)', 0, 2, .05, function () { return B.BNCFALL ? B.BNCFALL.k : 1; }, function (v) { if (B.BNCFALL) B.BNCFALL.k = v; }],
    ['bncreset', 'Bounce fall-off reset gap (s)', 0, 2, .05, function () { return B.BNCFALL ? B.BNCFALL.reset : .5; }, function (v) { if (B.BNCFALL) B.BNCFALL.reset = v; }],
    ['bncpost', 'Posts/crossbar exempt from fall-off (1 = on)', 0, 1, 1, function () { return B.BNCFALL && B.BNCFALL.post ? 1 : 0; }, function (v) { if (B.BNCFALL) B.BNCFALL.post = v > 0; }],
    ['regrabnat', 'Re-grab uses natural body centre (1 = on)', 0, 1, 1, function () { return B.REGRAB && B.REGRAB.nat ? 1 : 0; }, function (v) { if (B.REGRAB) B.REGRAB.nat = v > 0; }],
    ['ctrlift', 'Centre back-release lift (0 = off)', 0, 2, .05, function () { return B.CTRLIFT ? B.CTRLIFT.k : 1; }, function (v) { if (B.CTRLIFT) B.CTRLIFT.k = v; }],
    ['ctrliftmax', 'Centre back-release max arrival height', 0, .08, .002, function () { return B.CTRLIFT ? B.CTRLIFT.max : .034; }, function (v) { if (B.CTRLIFT) B.CTRLIFT.max = v; }],
    ['ctrflat', 'Centre front-release power bonus', 0, .4, .01, function () { return B.CTRLIFT ? B.CTRLIFT.flat : .10; }, function (v) { if (B.CTRLIFT) B.CTRLIFT.flat = v; }],
    ['aimcone', 'Shot aim-assist cone (deg, 0 = off)', 0, 45, 1, function () { return B.AIM ? B.AIM.cone : 20; }, function (v) { if (B.AIM) B.AIM.cone = v; }],
    ['aimmax', 'Shot aim-assist max correction (deg, 0 = off)', 0, 25, 1, function () { return B.AIM ? B.AIM.max : 10; }, function (v) { if (B.AIM) B.AIM.max = v; }],
    ['sprspin', 'Spring-offset puck spin (0 = off)', 0, 1.5, .05, function () { return B.SPRSPIN ? B.SPRSPIN.k : .3; }, function (v) { if (B.SPRSPIN) B.SPRSPIN.k = v; }],
    ['ctrspk', 'Centre spring stiffness (along line)', 0, 300, 5, function () { return B.CTRS ? B.CTRS.spk : 120; }, function (v) { if (B.CTRS) B.CTRS.spk = v; }],
    ['ctrspd', 'Centre spring damping', 0, 40, .5, function () { return B.CTRS ? B.CTRS.spd : 9; }, function (v) { if (B.CTRS) B.CTRS.spd = v; }],
    ['ctrface', 'Centre shot: max turn from facing goalie (deg)', 0, 60, 1, function () { return B.CTRS ? B.CTRS.face : 22; }, function (v) { if (B.CTRS) B.CTRS.face = v; }],
    ['ctrspr', 'Centre shot: spring carry along line', 0, 0.1, 0.005, function () { return B.CTRS ? B.CTRS.spr : 0.035; }, function (v) { if (B.CTRS) B.CTRS.spr = v; }],
    ['ctrsnap', 'Centre shot: quick-flick wrist power (+)', 0, 0.6, 0.02, function () { return B.CTRS ? B.CTRS.snap : 0.22; }, function (v) { if (B.CTRS) B.CTRS.snap = v; }],
    ['ctrchaos', 'Centre shot: long-flick chaos (rad)', 0, 0.3, 0.01, function () { return B.CTRS ? B.CTRS.chaos : 0.09; }, function (v) { if (B.CTRS) B.CTRS.chaos = v; }],
    ['ctrwind', 'Centre shot: slapshot wind-up power (+)', 0, 0.8, 0.02, function () { return B.CTRS ? B.CTRS.wind : 0.3; }, function (v) { if (B.CTRS) B.CTRS.wind = v; }],
    ['ctrcurve', 'Centre shot: off-centre C-curve', 0, 2.5, 0.05, function () { return B.CTRS ? B.CTRS.curve : 1; }, function (v) { if (B.CTRS) B.CTRS.curve = v; }],
    ['ctrchg', 'Charged pass: power per charge level', 0, 0.15, 0.005, function () { return B.CTRS ? B.CTRS.chg : 0.05; }, function (v) { if (B.CTRS) B.CTRS.chg = v; }],
    ['ctrchgg', 'Charged pass: charge growth with movement', 0, 8, 0.1, function () { return B.CTRS ? B.CTRS.chgG : 2.5; }, function (v) { if (B.CTRS) B.CTRS.chgG = v; }],
    ['gcdmax', 'Grab offset cap (widths past reach)', 0, 2, .05, function () { return B.GCD ? B.GCD.max : .5; }, function (v) { if (B.GCD) B.GCD.max = v; }],
    ['gcdrate', 'Grab offset decay rate while held', 0, 20, .2, function () { return B.GCD ? B.GCD.rate : 6; }, function (v) { if (B.GCD) B.GCD.rate = v; }],
    ['gcdback', 'Grab offset snap-back rate on release', 10, 200, 5, function () { return B.GCD ? B.GCD.back : 90; }, function (v) { if (B.GCD) B.GCD.back = v; }],
    ['ldrift', 'Extra friction after a slow loose puck', 0, 8, .1, function () { return B.LDRIFT ? B.LDRIFT.k : 2.4; }, function (v) { if (B.LDRIFT) B.LDRIFT.k = v; }],
    ['ldriftt', 'Seconds loose-and-slow before extra friction', 0, 3, .05, function () { return B.LDRIFT ? B.LDRIFT.t : 1; }, function (v) { if (B.LDRIFT) B.LDRIFT.t = v; }],
    ['grabring', 'Gold equator grab-band on loose puck (0/1)', 0, 1, 1, function () { return B.GRABRING ? (B.GRABRING.on ? 1 : 0) : 1; }, function (v) { if (!B.GRABRING) B.GRABRING = { on: !!v }; else B.GRABRING.on = !!v; }],
    ['edgelump', 'Board-line possession bulge size (0 = off)', 0, 2, .05, function () { return B.EDGELUMP ? B.EDGELUMP.sz : 1; }, function (v) { if (!B.EDGELUMP) B.EDGELUMP = { on: v > 0, sz: v }; else { B.EDGELUMP.sz = v; if (v <= 0) B.EDGELUMP.on = 0; else B.EDGELUMP.on = 1; } }],
    ['whip', 'Crack of the whip: power pop (0 = off)', 0, 0.6, 0.01, function () { return B.WHIP ? B.WHIP.k : 0.18; }, function (v) { if (B.WHIP) B.WHIP.k = v; }],
    ['whipwin', 'Whip window: stretch fraction needed', 0.4, 1, 0.02, function () { return B.WHIP ? B.WHIP.win : 0.8; }, function (v) { if (B.WHIP) B.WHIP.win = v; }],
    ['grain', 'Against the grain: shot bonus (0 = off)', 0, 0.4, 0.01, function () { return B.GRAIN ? B.GRAIN.k : 0.1; }, function (v) { if (B.GRAIN) B.GRAIN.k = v; }],
    ['grainms', 'Against the grain: goalie delay (ms)', 0, 200, 5, function () { return B.GRAIN ? B.GRAIN.ms : 50; }, function (v) { if (B.GRAIN) B.GRAIN.ms = v; }],
    ['fake', 'Fake shot: goalie bite (x, 0 = off)', 0, 2, 0.05, function () { return B.FAKE ? B.FAKE.k : 1; }, function (v) { if (B.FAKE) B.FAKE.k = v; }],
    ['fakebite', 'Fake shot: bite duration (ms)', 0, 1000, 25, function () { return B.FAKE ? B.FAKE.ms : 450; }, function (v) { if (B.FAKE) B.FAKE.ms = v; }],
    ['scrR', 'Screens: skater cylinder radius', 0.01, 0.12, 0.005, function () { return B.SCREEN ? B.SCREEN.R : 0.045; }, function (v) { if (B.SCREEN) B.SCREEN.R = v; }],
    ['scrms', 'Screens: max goalie delay (ms)', 0, 400, 10, function () { return B.SCREEN ? B.SCREEN.ms : 140; }, function (v) { if (B.SCREEN) B.SCREEN.ms = v; }],
    ['scrfall', 'Screens: soft falloff exponent', 0.3, 4, 0.1, function () { return B.SCREEN ? B.SCREEN.fall : 1.5; }, function (v) { if (B.SCREEN) B.SCREEN.fall = v; }],
    ['bncall', 'Bounce fall-off on EVERY puck (0 = spring shots only)', 0, 1, 1, function () { return B.BNCFALL ? B.BNCFALL.all : 0; }, function (v) { if (B.BNCFALL) B.BNCFALL.all = v; }],
    ['rpdesc', 'Goal-replay camera descent (s)', 0.3, 6, 0.1, function () { return B.RPSEQ ? B.RPSEQ.desc : 3; }, function (v) { if (B.RPSEQ) B.RPSEQ.desc = v; }],
    ['rpdescp', 'Replay descent pitch (deg below horizon)', 10, 80, 1, function () { return B.RPSEQ ? B.RPSEQ.descp : 42; }, function (v) { if (B.RPSEQ) B.RPSEQ.descp = v; }],
    ['rpdesch', 'Replay descent camera height', 0.06, 1, 0.01, function () { return B.RPSEQ ? B.RPSEQ.desch : 0.26; }, function (v) { if (B.RPSEQ) B.RPSEQ.desch = v; }],
    ['rprew', 'Goal-replay rewind scramble (s)', 0.2, 3, 0.05, function () { return B.RPSEQ ? B.RPSEQ.rew : 1; }, function (v) { if (B.RPSEQ) B.RPSEQ.rew = v; }],
    ['rp1len', 'Replay 1: game seconds shown', 1, 8, 0.5, function () { return B.RPSEQ ? B.RPSEQ.rp1len : 3; }, function (v) { if (B.RPSEQ) B.RPSEQ.rp1len = v; }],
    ['rp1spd', 'Replay 1: speed', 0.1, 1, 0.05, function () { return B.RPSEQ ? B.RPSEQ.rp1spd : 0.5; }, function (v) { if (B.RPSEQ) B.RPSEQ.rp1spd = v; }],
    ['rp2len', 'Replay 2 (angle cut): game seconds shown', 1, 8, 0.5, function () { return B.RPSEQ ? B.RPSEQ.rp2len : 3; }, function (v) { if (B.RPSEQ) B.RPSEQ.rp2len = v; }],
    ['rp2spd', 'Replay 2: speed', 0.1, 1, 0.05, function () { return B.RPSEQ ? B.RPSEQ.rp2spd : 0.5; }, function (v) { if (B.RPSEQ) B.RPSEQ.rp2spd = v; }],
    ['rp3len', 'Replay 3 (cinematic): ON-SCREEN seconds', 1, 12, 0.5, function () { return B.RPSEQ ? B.RPSEQ.rp3len : 6; }, function (v) { if (B.RPSEQ) B.RPSEQ.rp3len = v; }],
    ['rp3spd', 'Replay 3: speed', 0.1, 1, 0.05, function () { return B.RPSEQ ? B.RPSEQ.rp3spd : 0.25; }, function (v) { if (B.RPSEQ) B.RPSEQ.rp3spd = v; }],
    ['rpaft', 'Post-goal aftermath (s)', 0, 12, 0.5, function () { return B.RPSEQ ? B.RPSEQ.aft : 6; }, function (v) { if (B.RPSEQ) B.RPSEQ.aft = v; }],
    ['rpaftramp', 'Aftermath slow-mo ramp to normal (s)', 0.2, 6, 0.1, function () { return B.RPSEQ ? B.RPSEQ.aftramp : 2.5; }, function (v) { if (B.RPSEQ) B.RPSEQ.aftramp = v; }],
    ['rporb', 'Replay orbit drag sensitivity', 0, 3, 0.1, function () { return B.RPSEQ ? B.RPSEQ.orb : 1; }, function (v) { if (B.RPSEQ) B.RPSEQ.orb = v; }],
    ['rppinch', 'Replay pinch zoom sensitivity', 0, 3, 0.1, function () { return B.RPSEQ ? B.RPSEQ.pinch : 1; }, function (v) { if (B.RPSEQ) B.RPSEQ.pinch = v; }],
    ['rpskipd', 'Skip button fade-in delay (s)', 0, 4, 0.1, function () { return B.RPSEQ ? B.RPSEQ.skipd : 0.9; }, function (v) { if (B.RPSEQ) B.RPSEQ.skipd = v; }],
    ['fingoff', 'Finger aim offset (px above thumb, 0 = off)', 0, 120, 2, function () { return B.FING ? B.FING.px : 56; }, function (v) { if (!B.FING) B.FING = { px: v }; else B.FING.px = v; }],
    ['rsmooth', 'Remote input smoothing (s, 0 = off)', 0, .2, .01, function () { return B.RSMOOTH ? B.RSMOOTH.tau : .05; }, function (v) { if (B.RSMOOTH) B.RSMOOTH.tau = v; }],
    ['cfz', 'Soft Follow max zoom (0.33 = +1/3)', 0, 1, .01, function () { return B.CF ? B.CF.maxZ : .33; }, function (v) { if (B.CF) B.CF.maxZ = v; }],
    ['cftilt', 'Soft Follow max tilt (deg)', 0, 20, .5, function () { return B.CF ? B.CF.maxTilt : 10; }, function (v) { if (B.CF) B.CF.maxTilt = v; }],
    ['cfsmooth', 'Soft Follow smoothing (s)', .04, 1, .02, function () { return B.CF ? B.CF.smooth : .22; }, function (v) { if (B.CF) B.CF.smooth = v; }],
    ['spinjit', 'Spin variation per shot (+-)', 0, .5, .02, function () { return P.spinJit; }, function (v) { P.spinJit = v; }] ];
  if (P.spinJit == null) P.spinJit = .1;
  var oFire = P.fire; P.fire = function () { var ok = oFire.apply(this, arguments); if (ok && P.sim && P.sim.pw && P.spinJit > 0) { var j = P.spinJit; P.sim.pw = P.sim.pw.map(function (x) { return x * (1 + (Math.random() - .5) * 2 * j); }); } return ok; };   // mild spin variation (there was none)
  P.randomize = function (inclPower) { var r = Math.random, set = function (id, v) { var e = document.getElementById(id); if (e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } else return false; return true; };
    var S = P.S, ang = Math.round(-80 + r() * 160), tg = Math.round((r() * 2.4 - 1.2) * 100) / 100, sp = Math.round(r() * 100) / 100, pw = Math.round((.5 + r() * .5) * 100) / 100;
    if (!set('sA', ang)) S.angle = ang; if (!set('sT', tg)) S.target = tg; if (!set('sS', sp)) S.spin = sp; if (inclPower && !set('sP', pw)) S.power = pw; return { angle: ang, target: tg, spin: sp, power: inclPower ? pw : S.power }; };
  // v0.9.117 shot log (B.SHOTLOG): practice shots are marked here; game releases are logged in the sim
  var oFireLog = P.fire; P.fire = function () { var ok = oFireLog.apply(this, arguments); try { if (ok && P.sim && P.sim.logShotMark && P.gi >= 0) P.sim.logShotMark({ who: 'PR', team: 1 - TR[P.gi].t }); } catch (e) { } return ok; };
  var h = '<h4>Tap shot</h4><button id="bTap">TAP SHOT (random aim)</button><span id="tapRd"></span>';
  h += row(SL[0]) + '<h4>Passing / blocking / loose puck</h4>';
  for (var k = 1; k <= 9; k++) h += row(SL[k]);
  h += '<h4>Goalie fatigue</h4><button id="gfOn"></button><button id="gfRst">Refresh goalie</button><div id="gfBar"><div id="gfFill"></div></div><div id="gfTxt"></div>';
  for (var k = 10; k < SL.length; k++) h += row(SL[k]);
  h += '<h4>v0.9.107-108: goalie snap / cover / centre shot / game feel</h4>'; SL2.forEach(function (d) { h += row(d); });
  h += '<h4>Randomize shot</h4><button id="bRnd">\ud83c\udfb2 Randomize shot</button><label style="justify-content:flex-start;gap:6px"><input type="checkbox" id="cRndP"> include power</label><span id="rndRd"></span>';
  h += '<h4>Shot log</h4><div><button id="slCsv">Download CSV</button><button id="slTxt">Download TXT</button><button id="slClr">Clear</button> <span id="slN"></span></div><div id="slBox" style="max-height:180px;overflow:auto;font:11px/1.25 ui-monospace,monospace;margin-top:4px"></div>';
  pan.innerHTML = h + '<div style="opacity:.7;margin-top:6px">Drains on shots, saves and lateral pushes; recovers on whistles and calm play. Not in the main game yet.</div>';
  function row(d) { return '<label><span>' + d[1] + '</span><b id="v_' + d[0] + '"></b></label><input type="range" id="r_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '">'; }
  SL.concat(SL2).forEach(function (d) { var e = document.getElementById('r_' + d[0]); if (!e) return; e.value = d[5](); document.getElementById('v_' + d[0]).textContent = (+e.value).toFixed(d[4] <= .02 ? 2 : d[4] < 1 ? 1 : 0);
    e.addEventListener('input', function () { d[6](+e.value); document.getElementById('v_' + d[0]).textContent = (+e.value).toFixed(d[4] < 1 ? 1 : 0); }); });
  var lastTap = '';
  document.getElementById('bRnd').onclick = function () { var o = P.randomize(document.getElementById('cRndP').checked); document.getElementById('rndRd').textContent = ' angle ' + o.angle + '\u00b0, target ' + o.target + ', spin ' + o.spin + (document.getElementById('cRndP').checked ? ', power ' + o.power : ''); };
  document.getElementById('bTap').onclick = function () { var s = P.sim; if (!s || !s.tapAim) return; var t = TR[P.gi].t === 0 ? 1 : 0, A = s.tapAim(t), nh = (B.BOX && B.BOX.NH) || .045;
    P.fire(true, { target: (A.x - .5) / (B.GW || .077), height: A.z / nh }); lastTap = ' x ' + ((A.x - .5) / (B.GW || .077)).toFixed(2) + ' GW, h ' + (A.z / nh).toFixed(2) + ' NH'; document.getElementById('tapRd').textContent = lastTap; };
  function gT() { return P.gi >= 0 ? TR[P.gi].t : 1; }
  document.getElementById('gfOn').onclick = function () { F.on = !F.on; };
  document.getElementById('gfRst').onclick = function () { F.reset(); };
  setInterval(function () { if (!F) return; var o = document.getElementById('gfOn'); o.textContent = 'Fatigue: ' + (F.on ? 'ON' : 'OFF'); o.classList.toggle('on', F.on);
    var st = F.state(gT()), pct = Math.round(st.E * 100), tag = (st.rattled > 0 ? ' RATTLED ' + st.rattled.toFixed(1) + 's' : '') + (st.scrambled > 0 ? ' SCRAMBLED ' + st.scrambled.toFixed(1) + 's' : '');
    document.getElementById('gfFill').style.width = pct + '%'; document.getElementById('gfTxt').textContent = 'Endurance ' + pct + '%' + tag;
    mini.style.display = F.on ? 'block' : 'none'; mini.textContent = '\ud83e\udd45 Goalie ' + pct + '%' + tag; }, 150);
  function dl(name, txt, mime) { try { var b = new Blob([txt], { type: mime }), u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 500); } catch (e) { } }
  var slLast = -1;
  function slRender() { var L = B.SHOTLOG || [], box = document.getElementById('slBox'); if (!box) return; var key = L.length + ':' + (L.length ? L[L.length - 1].res : ''); if (key === slLast) return; slLast = key;
    var cols = ['n', 'who', 'spX', 'spD', 'sprFA', 'lift', 'spin', 'speed', 'aim', 'whip', 'scrMs', 'res'], h = '<table style="border-collapse:collapse"><tr>' + cols.map(function (c) { return '<th style="padding:1px 4px;text-align:left;border-bottom:1px solid #fff4">' + c + '</th>'; }).join('') + '</tr>';
    L.slice(-60).reverse().forEach(function (r) { h += '<tr>' + cols.map(function (c) { return '<td style="padding:1px 4px">' + (r[c] == null ? '' : r[c]) + '</td>'; }).join('') + '</tr>'; }); box.innerHTML = h + '</table>'; document.getElementById('slN').textContent = L.length + ' shots'; }
  document.getElementById('slCsv').onclick = function () { dl('shot-log.csv', B.shotLogCSV ? B.shotLogCSV() : '', 'text/csv'); };
  document.getElementById('slTxt').onclick = function () { dl('shot-log.txt', B.shotLogTXT ? B.shotLogTXT() : '', 'text/plain'); };
  document.getElementById('slClr').onclick = function () { (B.SHOTLOG || []).length = 0; slLast = -1; slRender(); };
  setInterval(slRender, 400); slRender();
  /* v0.9.134: this file loads BEFORE bh132/bh133/bh134, so sliders for dials those layers create (pegk, gjlen, gjhang, the 134 dials) were built showing their minimum.
     Re-read every slider from its getter 1.5 s and 4 s after load (display only; nothing is written back unless the user moves a slider). */
  function resync() { SL.concat(SL2).forEach(function (d) { var e = document.getElementById('r_' + d[0]); if (!e || document.activeElement === e) return; var v = d[5](); if (v == null || isNaN(+v)) return;
      e.value = v; var lab = document.getElementById('v_' + d[0]); if (lab) lab.textContent = (+e.value).toFixed(d[4] < 1 ? (d[4] < .01 ? 3 : 2) : 0); }); }
  setTimeout(resync, 1500); setTimeout(resync, 4000);
  root.PX102 = { tapLast: function () { return lastTap; } };
})(window);



/* ---- practice_fix_v09141.js ---- */
/* v0.9.128 practice-only fix (Goalie Practice Room):
   1. Puck cleanup: every practice puck is removed ?pxlife s (default 1.5) after its outcome is decided (goal, save/catch, miss, or settling), with a quick fade (?pxfade s, default .3).
      Before, retired rapid-fire pucks stayed until 14 piled up. Main puck: only once its shot has ended and it sits idle (never mid-flight).
   2. Randomize: with randomize on, every shot rolls a fresh target on net, angle, power and spin across the full slider ranges
      (target -1.4..1.4, angle -85..85, power 0.3..1.5 so shots still reach the net, spin 0..1). Shot interval unchanged.
   Cost: a few compares per extra puck per frame; cloned materials only for fading pucks. */
(function (root) {
  var B = root.Bubble, Q = String(location.search || ''); if (!B) return;
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F128 = { pxlife: qn('pxlife', 1.5), pxfade: qn('pxfade', .3), pxclean: qn('pxclean', 1), rnd: qn('rnd', 1), rndpmin: qn('rndpmin', .3), log: {}, rolls: [] };
  function boot() {
    var P = root.PRAC;
    if (!P || P._f128) return !!P;
    P._f128 = 1; F.P = P;
    var oStepX = P.stepX;
    P.stepX = function (dt) {
      var r = oStepX.apply(this, arguments); if (!(F.pxclean > 0)) return r;
      try { for (var k = P.extra.length - 1; k >= 0; k--) { var tk = P.extra[k], c = tk.rec, x = tk.sim;
          var sp = Math.hypot(x.v[0], x.v[1]), decided = (c && c.out) || tk.dead || (tk.t > .8 && sp < .06 && (x.z || 0) < .01);
          if (decided && tk.dec127 == null) { tk.dec127 = tk.t; F.log.decided = (F.log.decided || 0) + 1; }
          if (tk.dec127 != null) { var age = tk.t - tk.dec127; tk.fade128 = age < F.pxlife ? 1 : Math.max(0, 1 - (age - F.pxlife) / Math.max(.05, F.pxfade));
            if (tk.fade128 <= 0) { P.extra.splice(k, 1); F.log.removed = (F.log.removed || 0) + 1; } } } } catch (e) { if (!F.log.err) F.log.err = String(e); }
      return r;
    };
    var oFire = P.fire;
    P.fire = function (force, ov) {
      var S = P.S, roll = null;
      if (S && S.rapidRand && F.rnd > 0) { var INC = F.inc || (F.inc = { target: 1, angle: 1, power: 1, spin: 1 });
        roll = { target: INC.target ? -1.4 + Math.random() * 2.8 : S.target, angle: INC.angle ? Math.round(-85 + Math.random() * 170) : S.angle, power: INC.power ? F.rndpmin + Math.random() * (1.5 - F.rndpmin) : S.power, spin: INC.spin ? Math.random() : S.spin };
        if (ov && ov.height != null) roll.height = ov.height; ov = roll; }
      var p0 = S ? S.power : 0, s0 = S ? S.spin : 0;
      if (roll) { S.power = roll.power; S.spin = roll.spin; }
      var r; try { r = oFire.call(this, force, ov); } finally { if (roll) { S.power = p0; S.spin = s0; } }
      if (roll && r && P.cur) { P.cur.rnd128 = [+roll.target.toFixed(2), roll.angle, +roll.power.toFixed(2), +roll.spin.toFixed(2)]; F.rolls.push(P.cur.rnd128); if (F.rolls.length > 40) F.rolls.shift(); }
      return r;
    };
    // fade: give each extra-puck mesh its own material and apply the fade
    var iv = setInterval(function () { var R3 = root.R3 || (root.BHP && root.BHP.R3); if (!R3 || !R3.puck || !R3.scene) return; clearInterval(iv);
      var oRen = R3.gl.render.bind(R3.gl);
      R3.gl.render = function () { try { var par = R3.puck.parent, clones = par ? par.children.filter(function (m) { return m !== R3.puck && m.geometry === R3.puck.geometry; }) : [];
          clones.forEach(function (m, i) { var tk = P.extra[i]; if (!tk) return; var f = tk.fade128 == null ? 1 : tk.fade128; if (f < 1) { if (!m.userData.own128) { m.material = m.material.clone(); m.material.transparent = true; m.userData.own128 = 1; } m.material.opacity = f; } else if (m.userData.own128) m.material.opacity = 1; });
          // main puck: hide after its shot ended and the room is idle
          var mp = R3.puck, idle = P.ph === 'idle';
          if (F.pxclean > 0) { var now = performance.now() / 1000; if (!idle) { P._idleT128 = null;  if (mp.userData.own128 && mp.material.opacity < 1) mp.material.opacity = 1; }
            else { if (P._idleT128 == null) P._idleT128 = now; var a = now - P._idleT128; if (a > F.pxlife) { var f2 = Math.max(0, 1 - (a - F.pxlife) / Math.max(.05, F.pxfade)); if (!mp.userData.own128) { mp.material = mp.material.clone(); mp.material.transparent = true; mp.userData.own128 = 1; } mp.material.opacity = f2; if (f2 <= 0) mp.visible = false; } } }
        } catch (e) { if (!F.log.errR) F.log.errR = String(e); }
        var r = oRen.apply(null, arguments);
        return r; }; }, 200);
    return true;
  }
  if (!boot()) { var n = 0, t = setInterval(function () { if (boot() || ++n > 100) clearInterval(t); }, 100); }
})(window);

/* v0.9.129: "randomize: include" checkbox next to each of target / angle / power / spin. Checked = randomize keeps rolling it; unchecked = holds the slider value. */
(function () { var F = window.Bubble && Bubble.F128; if (!F) return; var INC = F.inc = F.inc || { target: 1, angle: 1, power: 1, spin: 1 };
  try { var sv = JSON.parse(localStorage.getItem('bh-rndinc129') || 'null'); if (sv) for (var k in INC) if (sv[k] != null) INC[k] = sv[k] ? 1 : 0; } catch (e) { }
  function mk() { [['lT', 'target'], ['lA', 'angle'], ['lP', 'power'], ['lS', 'spin']].forEach(function (x) { var lab = document.getElementById(x[0]); if (!lab || lab._inc129) return; lab._inc129 = 1;
      var w = document.createElement('label'); w.style.cssText = 'display:inline-flex;align-items:center;gap:3px;margin-left:6px;font:600 10px system-ui;color:#ffd27a;pointer-events:auto';
      var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!INC[x[1]]; cb.className = 'inc129'; cb.dataset.k = x[1]; cb.style.cssText = 'width:14px;height:14px;accent-color:#ffd27a';
      cb.addEventListener('change', function () { INC[x[1]] = cb.checked ? 1 : 0; try { localStorage.setItem('bh-rndinc129', JSON.stringify(INC)); } catch (e) { } });
      ['pointerdown', 'touchstart', 'click'].forEach(function (n) { w.addEventListener(n, function (e) { e.stopPropagation(); }); });
      w.appendChild(cb); w.appendChild(document.createTextNode('randomize: include')); lab.parentNode.insertBefore(w, lab.nextSibling); }); }
  setInterval(mk, 1000);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(mk, 500); }); else setTimeout(mk, 500);
})();


/* ---- practice_poses_v09141.js ---- */
/* v0.9.117 practice: goalie pose preview panel + live save-pose tallies. */
(function (root) {
  'use strict';
  var PRETTY = {
    ready: 'Ready stance',
    G_ready: 'Ready stance',
    G_neutral: 'Neutral',
    G_padL: 'Pad left',
    G_padR: 'Pad right',
    G_lowblock: 'Low block',
    G_launchL: 'Launch left',
    G_launchR: 'Launch right',
    G_smother: 'Smother / cover',
    G_kickL: 'Kick save left',
    G_kickR: 'Kick save right',
    G_gloveHighL: 'Glove high left',
    G_gloveHighR: 'Glove high right',
    G_gloveMidL: 'Glove mid left',
    G_gloveMidR: 'Glove mid right',
    G_gloveLowL: 'Glove low left',
    G_gloveLowR: 'Glove low right',
    G_stretchLowL: 'Stretch save, low, his left',
    G_stretchLowR: 'Stretch save, low, his right',
    G_stretchHighL: 'Stretch save, upright, his left',
    G_stretchHighR: 'Stretch save, upright, his right',
    G_lungeL: 'High lunge to his LEFT (full clip, mirrors for R)',
    G_lungeR: 'High lunge to his RIGHT (mirrored clip)',
    G_glovesave: 'Glove save (lunge + catch: puck sticks, whistle)',
    G_hit: 'HIT (full move: wind-up, strike, follow, coil)',
    G_hitWind: 'Hit key f11: crouched wind-up',
    G_hitStrike: 'Hit key f14: two-arm strike',
    G_hitFollow: 'Hit key f18: follow-through',
    G_hitCoil: 'Hit key f27: coiled horse stance',
    G_stance: 'Ready stance',
    J_maxReachGlove: 'Max reach glove',
    J_kneeHipsUpStickHigh: 'Knee up, stick high',
    J_tallStretch: 'Tall stretch',
    J_verticalArch: 'Vertical arch',
    J_fiveHoleStretchBack: 'Five-hole stretch back',
    J_jumpTop: 'Jump (top)',
    J_jumpRise: 'Jump rise',
    J_wideCrouch: 'Wide crouch',
    J_lowCrouch: 'Low crouch',
    J_land: 'Land',
    J_landBounce: 'Land bounce',
    J_landSettle: 'Land settle',
    J_settled: 'Settled',
    J_sprawlFeetBack: 'Sprawl, feet back',
    J_archHeadToSkates: 'Arch, head to skates'
  };
  var CORE = ['ready', 'G_neutral', 'G_padL', 'G_padR', 'G_lowblock', 'G_launchL', 'G_launchR', 'G_smother'];
  var JORD = ['J_maxReachGlove', 'J_kneeHipsUpStickHigh', 'J_tallStretch', 'J_verticalArch', 'J_fiveHoleStretchBack', 'J_jumpTop', 'J_jumpRise', 'J_wideCrouch', 'J_lowCrouch', 'J_land', 'J_landBounce', 'J_landSettle', 'J_settled', 'J_sprawlFeetBack', 'J_archHeadToSkates'];
  var EXTRA_G = ['G_kickL', 'G_kickR', 'G_gloveHighL', 'G_gloveHighR', 'G_gloveMidL', 'G_gloveMidR', 'G_gloveLowL', 'G_gloveLowR'];
  var GKF = { ready: [1, 0], G_ready: [1, 0], G_neutral: [0, 0], G_padL: [2, -.14], G_padR: [2, .14], G_lowblock: [3, 0], G_launchL: [4, -.14], G_launchR: [4, .14], G_smother: [5, 0], G_kickL: [8, -.14], G_kickR: [8, .14] };
  var API = root.BH110 = { counts: {}, total: 0, list: [], phase: null, force: null, hold: 1.05, log: [] };
  function pretty(id) { return PRETTY[id] || String(id).replace(/^J_/, '').replace(/^G_/, '').replace(/([A-Z])/g, ' $1').trim(); }
  function hasG(id) {
    var R3 = root.R3 || root.BHP && BHP.R3, L = R3 && R3.poses;
    if (L && L[id]) return true;
    if (root.BH_GOALIE && BH_GOALIE.poses && BH_GOALIE.poses[id]) return true;
    return false;
  }
  function hasJ(id) { var L = root.BH994 && BH994.lib && BH994.lib.poses; return !!(L && L[id]); }
  function buildList() {
    var L = [], seen = {};
    function add(id, opt) { if (seen[id]) return; seen[id] = 1; L.push({ id: id, name: pretty(id), ph: !!(opt && opt.ph) }); }
    add('ready');
    CORE.slice(1).forEach(function (id) { add(id); });
    ['G_hit', 'G_lungeL', 'G_lungeR', 'G_glovesave', 'G_stretchLowL', 'G_stretchLowR', 'G_stretchHighL', 'G_stretchHighR'].forEach(function (id) { add(id); });
    EXTRA_G.forEach(function (id) { if (hasG(id) || /kick/i.test(id)) add(id, { ph: /glove/.test(id) && !hasG(id) }); });
    JORD.forEach(function (id) { add(id); });
    if (root.BH994 && BH994.lib && BH994.lib.poses) {
      Object.keys(BH994.lib.poses).sort().forEach(function (id) { add(id); });
    }
    API.list = L; return L;
  }
  function busy() {
    var P = root.PRAC; if (!P) return true;
    if (P.ph && P.ph !== 'idle') return true;
    if (P.extra && P.extra.length) return true;
    if (P.S && P.S.rapid) return true;
    return false;
  }
  function clearForce() {
    API.force = null; API.phase = null; API.t = 0;
    if (root.BH994) BH994.force = null;
    root.BH_GKF = null; root.BH_GKSLOT = null;
  }
  function apply(id) {
    if (root.BH994) BH994.force = null;
    root.BH_GKF = null; root.BH_GKSLOT = null;
    if (!id) return;
    if (id === 'ready' || id === 'G_ready' || id === 'G_stance') {
      if (root.BH994) BH994.force = 'ready';
      root.BH_GKF = [1, 0];
    } else if (id.indexOf('J_') === 0 || id.indexOf('G_stretch') === 0 || id.indexOf('G_hit') === 0) {
      if (root.BH994) BH994.force = id;
    } else if (GKF[id]) {
      root.BH_GKF = GKF[id].slice();
      if (id.indexOf('G_kick') === 0) {
        var P = root.PRAC, sim = P && P.sim, t = 0;
        if (sim && sim.gm) { var sp = GKF[id][1]; sim.gm[t] = [8, .5 + sp, (sim.gm[t] && sim.gm[t][2] || 0) + 1, 2, sp < 0 ? -1 : 1]; }
      }
    } else if (id.indexOf('G_') === 0) {
      root.BH_GKSLOT = id;
    }
  }
  function click(id) {
    if (busy()) { tip('Pause rapid fire and wait for pucks to settle, then click a pose.'); API.log.push(['busy', id]); return; }
    if (id === 'G_hit') {   // the whole move, through the real sim trigger (so the push and the view clip run exactly as in a game)
      var P0 = root.PRAC, gi0 = practiceGi(P0), ok = root.BH994 && BH994.playHit && BH994.playHit(gi0 >= 0 && gi0 < 6 ? 0 : (gi0 >= 6 ? 1 : 0));
      API.log.push(['hit', ok]); tip(ok ? 'Goalie hit: wind-up, strike, follow-through, coil, back to ready.' : 'Hit already playing.'); return;
    }
    if (id === 'G_lungeL' || id === 'G_lungeR' || id === 'G_glovesave') {   // the real sim trigger: root travel, catch test and whistle all run exactly as in a game
      var P1 = root.PRAC, gi1 = practiceGi(P1), tm1 = gi1 >= 6 ? 1 : (gi1 >= 0 ? 0 : 1), sim1 = P1 && P1.sim, ok1 = false;
      if (sim1 && sim1.triggerGoalieLunge) ok1 = sim1.triggerGoalieLunge(tm1, id === 'G_lungeR' ? 'R' : 'L', id === 'G_glovesave');
      API.log.push(['lunge', id, ok1]); tip(ok1 ? (id === 'G_glovesave' ? 'Glove save: lunge, catch, puck sticks in the glove, whistle.' : 'High lunge: crouch, launch, hang, slide, roll, stand.') : 'Lunge already playing (or clip not loaded yet).'); return;
    }
    API.force = id; API.phase = 'in'; API.t0 = performance.now(); apply(id); API.log.push(['show', id]); paint(id);
  }
  function tip(s) {
    var el = document.getElementById('bh110tip'); if (!el) return; el.textContent = s; el.style.opacity = 1;
    clearTimeout(tip._t); tip._t = setTimeout(function () { el.style.opacity = 0; }, 2200);
  }

  function hookGk() {
    var R3c = root.Bubble3D; if (!R3c || !R3c.prototype || R3c.prototype._v110) return;
    var o = R3c.prototype.gkPose; if (!o) return; R3c.prototype._v110 = 1;
    R3c.prototype.gkPose = function (st, dt) {
      if (API.force && API.force.indexOf("G_kick") === 0 && st && st.gm) {
        var t = 0, sp = API.force === "G_kickL" ? -.14 : .14;
        st.gm[t] = [8, .5 + sp, (st.gm[t] && st.gm[t][2] || 0), 2, sp < 0 ? -1 : 1];
        var prev = root.BH_GKF; root.BH_GKF = [8, sp];
        var r = o.apply(this, arguments); root.BH_GKF = prev; return r;
      }
      return o.apply(this, arguments);
    };
  }
  hookGk(); setTimeout(hookGk, 500);

  API.show = click;
  API.clear = function () { API.counts = {}; API.total = 0; API.lastLive = null; API.lastHot = null; API.lastSer = null; API.peek = null; paint(); };
  function easeS() { var P = root.PRAC, S = P && P.S; return (S && S.poseEase) || .35; }
  function tick() {
    if (!API.phase) return;
    var t = (performance.now() - (API.t0 || 0)) / 1000, ez = easeS(), hold = API.hold;
    if (API.phase === 'in' && t >= ez) { API.phase = 'hold'; API.t0 = performance.now(); }
    else if (API.phase === 'hold' && t >= hold) { API.phase = 'out'; API.t0 = performance.now(); apply('ready'); }
    else if (API.phase === 'out' && t >= ez + .15) { clearForce(); paint(); }
  }
  function mapMode(gm) {
    if (!gm) return null;
    var m = gm[0], v = gm[3], side = (gm[1] != null && gm[1] < .5) ? "L" : "R";
    if (m === 0) return "G_neutral";
    if (m === 1) return "ready";
    if (m === 2) return "G_pad" + side;
    if (m === 3) return "G_lowblock";
    if (m === 4 || m === 6) return "G_launch" + side;
    if (m === 5) return "G_smother";
    if (m === 7) return "J_tallStretch";
    if (m === 8) return v === 1 ? "G_pad" + side : v === 2 ? "G_kick" + side : "G_lowblock";
    return null;
  }
  function isReady(n) { return !n || n === "ready" || n === "G_ready" || n === "G_stance"; }
  function practiceGi(P) {
    var B = root.Bubble, sim = P && P.sim, best = -1, bd = 9, GY = (B && B.GY) || .128;
    if (sim && sim.pp && B && B.TR) {
      for (var i = 0; i < 12; i++) if (B.TR[i] && B.TR[i].k === "G") {
        var q = sim.pp(i), d = Math.hypot(q[0] - .5, q[1] - GY);
        if (d < bd) { bd = d; best = i; }
      }
    }
    return best;
  }
  function currentPose() {
    var P = root.PRAC, sim = P && P.sim, lab = mapMode(sim && sim.gm && sim.gm[0]);
    var i = practiceGi(P), R3 = root.R3 || (root.BHP && BHP.R3);
    if (R3 && R3.pl && i >= 0 && R3.pl[i] && R3.pl[i].userData && R3.pl[i].userData.sk && R3.pl[i].userData.sk.gk) {
      var g = R3.pl[i].userData.sk.gk, dbg = g.dbg && g.dbg[1], vis = g.lab || g.cur;
      if (dbg && !isReady(dbg)) lab = dbg;
      else if (vis && !isReady(vis) && dbg === vis) lab = vis;
    }
    var st = root.BH994 && BH994.st && i >= 0 && (BH994.st[i] || BH994.st[0]);
    if (st && st.hot && !isReady(st.hot)) lab = st.hot;
    return lab;
  }
  function bump(n) { if (!n) return; API.counts[n] = (API.counts[n] || 0) + 1; API.total++; }
  function markSave(c) {
    if (!c || c.out !== "save" || c._bh110) return;
    c._bh110 = 1;
    var lab = API.peek || currentPose() || "ready";
    bump(lab);
  }
  API.tally = tallyLive;
  function hookPost() {
    var P = root.PRAC; if (!P || !P.post || P._bh110post) return; P._bh110post = 1;
    var o = P.post;
    P.post = function () { var r = o.apply(this, arguments); try { tallyLive(); } catch (e) {} return r; };
  }
  hookPost(); setTimeout(hookPost, 400); setTimeout(hookPost, 1200);
  function tallyLive() {
    if (API.phase) return;
    var P = root.PRAC; if (!P || !P.sim) return;
    var playing = (P.ph && P.ph !== "idle") || (P.extra && P.extra.length) || (P.S && P.S.rapid);
    if (!playing) { API.peek = null; API.lastLive = null; API.lastHot = null; API.lastSer = null; }
    if (root.BH994 && BH994.tq) { while (BH994.tq.length) bump(BH994.tq.shift()); }
    var hn = root.BH994 && BH994.hitN | 0; if (API.lastHitN == null) API.lastHitN = hn; if (hn > API.lastHitN) { for (var q = API.lastHitN; q < hn; q++) bump('G_hit'); API.lastHitN = hn; }
    var pose = currentPose();
    if (playing && !isReady(pose)) API.peek = pose;
    if (P.cur) markSave(P.cur);
    if (P.shots) for (var i = Math.max(0, P.shots.length - 8); i < P.shots.length; i++) markSave(P.shots[i]);
  }
  function paint(hi) {
    var box = document.getElementById('bh110rows'); if (!box) return;
    var L = API.list.length ? API.list : buildList(), tot = API.total || 0;
    box.innerHTML = L.map(function (p, i) {
      var n = i + 1, c = API.counts[p.id] || (p.id === 'ready' ? (API.counts.G_ready || 0) : 0), pct = tot ? Math.round(1000 * c / tot) / 10 : 0, on = API.force === p.id, dim = c === 0;
      return '<button class="bh110p' + (on ? ' on' : '') + (dim ? ' dim' : '') + '" data-id="' + p.id + '"><b>' + n + '</b><span class="nm">' + p.name + (p.ph ? ' <i>(placeholder)</i>' : '') + '</span><span class="ct">' + c + (tot ? ' <small>' + pct + '%</small>' : '') + '</span></button>';
    }).join('');
    box.querySelectorAll('.bh110p').forEach(function (b) { b.onclick = function () { click(b.dataset.id); }; });
    var sum = document.getElementById('bh110sum'); if (sum) sum.textContent = tot ? (tot + ' pose entries') : 'no save poses yet';
  }
  API.paint = paint; API.buildList = buildList; API.pretty = pretty;
  function mount() {
    if (document.getElementById('bh110')) return;
    var css = document.createElement('style');
    css.textContent = '#bh110{position:fixed;left:12px;bottom:12px;z-index:22;width:min(320px,46vw);max-height:min(58vh,520px);display:flex;flex-direction:column;background:rgba(8,12,28,.9);border:1px solid #6b86c9;border-radius:12px;color:#fff;font:12px system-ui,sans-serif;overflow:hidden}'
      + '#bh110 h3{margin:0;padding:8px 10px;font:700 13px system-ui;letter-spacing:.04em;background:#152044;cursor:pointer;display:flex;justify-content:space-between;align-items:center}'
      + '#bh110 h3 small{font-weight:500;opacity:.7}'
      + '#bh110body{overflow:auto;padding:6px;display:none}'
      + '#bh110.open #bh110body{display:block}'
      + '#bh110tip{min-height:1.2em;color:#ffd27a;opacity:0;padding:0 6px 6px;font-weight:600;transition:opacity .2s}'
      + '.bh110p{display:flex;align-items:center;gap:8px;width:100%;text-align:left;border:0;border-radius:8px;padding:5px 7px;margin:0 0 3px;background:rgba(255,255,255,.06);color:#fff;cursor:pointer;font:600 12px system-ui}'
      + '.bh110p:hover{background:rgba(255,210,80,.18)}'
      + '.bh110p.on{background:#2f6fe0}'
      + '.bh110p.dim{opacity:.45}'
      + '.bh110p b{min-width:1.6em;color:#ffd27a}'
      + '.bh110p .nm{flex:1;font-weight:500}'
      + '.bh110p .ct{font:600 11px ui-monospace,system-ui;opacity:.9}'
      + '.bh110p i{opacity:.7;font-style:normal;font-size:10px}'
      + '@media (max-width:700px){#bh110{width:calc(100vw - 24px);left:12px;max-height:36vh}}';
    document.head.appendChild(css);
    var d = document.createElement('div'); d.id = 'bh110';
    d.innerHTML = '<h3 id="bh110tog">Goalie poses <small id="bh110sum">tap to open</small></h3><div id="bh110body"><div id="bh110tip"></div><div id="bh110rows"></div></div>';
    document.body.appendChild(d);
    document.getElementById('bh110tog').onclick = function () { d.classList.toggle('open'); if (d.classList.contains('open')) { buildList(); paint(); } };
    buildList(); paint();
  }
  function loop() {
    requestAnimationFrame(loop);
    var now = performance.now(), dt = API._t ? Math.min(.05, (now - API._t) / 1000) : 0; API._t = now;
    tick(); tallyLive();
    if (API._dirty !== API.total + (API.force || '') + (API.phase || '')) { API._dirty = API.total + (API.force || '') + (API.phase || ''); if (document.getElementById('bh110') && document.getElementById('bh110').classList.contains('open')) paint(); else { var sm = document.getElementById('bh110sum'); if (sm && !document.getElementById('bh110').classList.contains('open')) sm.textContent = (API.total || 0) ? (API.total + ' entries') : 'tap to open'; } }
    if (root.BH994 && BH994.lib && API.list.length < 16) { buildList(); }
  }
  function start() { mount(); loop(); }
  setInterval(function () { tick(); tallyLive(); }, 50);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 400); });
  else setTimeout(start, 400);
})(window);

/* v0.9.130: buttons for every goalie clip registered through B.GKCLIPS.add({ name, label, play(view, team) }). Adding a clip = one add() call. */
(function () { var tries = 0; var iv = setInterval(function () { var R = window.Bubble && Bubble.GKCLIPS; if (++tries > 40) clearInterval(iv); if (!R || !R.list.length) return;
  var host = document.querySelector('#gkbtns, #poses, .gkbtns') || document.body; if (document.getElementById('gkclips130')) { clearInterval(iv); return; }
  var box = document.createElement('div'); box.id = 'gkclips130'; box.style.cssText = 'position:fixed;left:6px;bottom:60px;z-index:80;display:flex;flex-wrap:wrap;gap:4px;max-width:60vw';
  R.list.forEach(function (c) { var b = document.createElement('button'); b.textContent = c.label || c.name; b.style.cssText = 'font:600 11px system-ui;padding:4px 7px;border-radius:8px';
    b.addEventListener('click', function (e) { e.stopPropagation(); try { c.play && c.play(Bubble._r3, 0); } catch (x) { } }); box.appendChild(b); });
  host.appendChild(box); clearInterval(iv); }, 500); })();


/* ---- practice_extra_v09141_b8.js ---- */
/* v0.9.141 b8 practice sliders: includes all b7 dials + b8 goalie shoulder toss dials & preview buttons. */
(function (root) {
  'use strict';
  var B = root.Bubble, D = root.document; if (!B) return;
  var F = B.F141X || {};
  var F7 = B.F141B7 || {};
  var F8 = B.F141T || {};
  var FA = B.F141A || {};
  var SLA = [
    ['aiagg', 'AI activity / aggression x', .5, 2, .05, FA],
    ['aipursue', 'AI loose-puck pursuit x', .5, 2, .05, FA],
    ['aihit', 'AI hitting frequency x', .5, 2, .05, FA],
    ['aionet', 'AI one-timer hunting x', .5, 2, .05, FA],
    ['aiangle', 'AI centre angle-solving x', .5, 2, .05, FA],
    ['aioffline', 'AI off-line play x', .5, 2, .05, FA],
    ['aiblock', 'AI defender angle-blocking x', .5, 2, .05, FA]
  ];
  var SL8 = [
    ['gktossfreq', 'Toss frequency (0-1)', 0, 1, .05, F8],
    ['gktossthr', 'Toss momentum threshold', .15, 1.2, .05, F8],
    ['gktosspow', 'Toss launch power x', .5, 1.8, .05, F8],
    ['gktosspuck', 'Toss puck (0=mix 1=glove 2=knock)', 0, 2, 1, F8]
  ];
  var SL7 = [
    ['repcut', 'Replay direct cut (0/1)', 0, 1, 1, F7],
    ['cinecut', 'Cine hard cuts (0/1)', 0, 1, 1, F7],
    ['crowdint', 'Crowd interest (-1=auto)', -1, 1, .05, F7],
    ['crowdspd', 'Crowd walk speed x', .2, 3, .1, F7]
  ];
  var SL = [
    ['shotspd', 'Initial shot speed x', .4, 1.2, .02, F],
    ['crange', 'Centre range x', .5, 1.1, .02, F],
    ['netdamp', 'Net back keeps speed', 0, 1, .05, F],
    ['pbounce', 'Bounce restitution x', .3, 1.2, .02, F],
    ['pfric', 'Ice drag (1/s)', 0, 1, .05, F],
    ['repzoom', 'Replay zoom out (FOV x)', .8, 1.6, .05, F],
    ['skiplock', 'Replay skip lock (s)', 0, 4, .1, F],
    ['fightfreq', 'Fight frequency x', 0, 3, .1, F],
    ['downtime', 'Knockdown time x', .5, 3, .1, F],
    ['downflash', 'Down team-colour flash', 0, 1, .05, F],
    ['thumbr', 'Medium thumb radius', .03, .16, .005, F],
    ['thumbring', 'Yellow aim ring (0/1)', 0, 1, 1, F],
    ['doffline', 'D off-line x', 1, 3, .1, F],
    ['cdrift', 'Carrier drift', 0, 1, .05, F],
    ['aisupport', 'Teammate support AI', 0, 1, .05, F],
    ['spotfollow', 'Puck spotlight', 0, 2, .05, F],
    ['spotlerp', 'Spotlight follow rate', .5, 12, .5, F],
    ['callsize', 'Callout size', .5, 2, .05, F]
  ];

  var box = D.createElement('div');
  box.id = 'px141';
  box.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:9999;max-height:74vh;overflow:auto;background:rgba(8,10,16,.92);color:#fff;font:12px system-ui,sans-serif;border:1px solid #ffffff26;border-radius:8px;padding:6px 8px;width:265px';
  var h = '<b style="cursor:pointer" id="px141h">b8 dials &amp; cams \u25BE</b><div id="px141b" style="display:none">';
  h += '<div style="margin:6px 0 4px;font-weight:700;color:#7dffb0">Goalie Shoulder Toss (b8)</div>';
  h += '<div id="px141toss" style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px">' +
    '<button data-toss="solo">Goalie toss</button>' +
    '<button data-toss="pair">Paired toss</button>' +
    '</div>';
  SL8.forEach(function (d) {
    var val = d[5][d[0]] != null ? d[5][d[0]] : 0;
    h += '<label style="display:block;margin-top:5px">' + d[1] + ' <span id="pv141_' + d[0] + '">' + val + '</span><input type="range" id="pr141_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '" value="' + val + '" style="width:100%"></label>';
  });
  h += '<hr style="border:0;border-top:1px solid #ffffff22;margin:8px 0">';
  h += '<div style="margin:6px 0 4px;font-weight:700;color:#7dffb0">AI Activity &amp; Angles (b8)</div>';
  SLA.forEach(function (d) {
    var val = d[5][d[0]] != null ? d[5][d[0]] : 1;
    h += '<label style="display:block;margin-top:5px">' + d[1] + ' <span id="pv141_' + d[0] + '">' + val + '</span><input type="range" id="pr141_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '" value="' + val + '" style="width:100%"></label>';
  });
  h += '<hr style="border:0;border-top:1px solid #ffffff22;margin:8px 0">';
  h += '<div style="margin:6px 0 4px;font-weight:700;color:#7dffb0">Cinematic Cuts</div>';
  h += '<div id="px141cams" style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px">' +
    '<button data-cam="">Live</button>' +
    '<button data-cam="wideDome">Wide Dome</button>' +
    '<button data-cam="wideBar">Wide Bar</button>' +
    '<button data-cam="wideHigh">Wide High</button>' +
    '<button data-cam="iceTrack">Ice Track</button>' +
    '<button data-cam="iceCrease">Ice Crease</button>' +
    '<button data-cam="iceBoards">Ice Boards</button>' +
    '<button data-cam="iceApproach">Ice Approach</button>' +
    '</div>';
  SL7.forEach(function (d) {
    var val = d[5][d[0]] != null ? d[5][d[0]] : 0;
    h += '<label style="display:block;margin-top:5px">' + d[1] + ' <span id="pv141_' + d[0] + '">' + val + '</span><input type="range" id="pr141_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '" value="' + val + '" style="width:100%"></label>';
  });
  h += '<hr style="border:0;border-top:1px solid #ffffff22;margin:8px 0">';
  SL.forEach(function (d) {
    var val = d[5][d[0]] != null ? d[5][d[0]] : 0;
    h += '<label style="display:block;margin-top:5px">' + d[1] + ' <span id="pv141_' + d[0] + '">' + val + '</span><input type="range" id="pr141_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '" value="' + val + '" style="width:100%"></label>';
  });
  box.innerHTML = h + '</div>';
  (D.body || D.documentElement).appendChild(box);

  D.getElementById('px141h').onclick = function () {
    var b = D.getElementById('px141b');
    b.style.display = b.style.display === 'none' ? 'block' : 'none';
  };
  box.querySelectorAll('#px141toss button').forEach(function (btn) {
    btn.style.cssText = 'font:600 11px system-ui;padding:3px 7px;border-radius:5px;border:1px solid #7dffb066;background:#0d261a;color:#7dffb0;cursor:pointer';
    btn.onclick = function () {
      var kind = btn.getAttribute('data-toss');
      if (root.BH994) { var tm = (root.PRAC && root.PRAC.gi != null && B.TR[root.PRAC.gi]) ? B.TR[root.PRAC.gi].t : 1; if (kind === 'solo') root.BH994.tossPlay(tm); else root.BH994.tossPair(tm, { withPuck: true }); }
    };
  });
  box.querySelectorAll('#px141cams button').forEach(function (btn) {
    btn.style.cssText = 'font:600 11px system-ui;padding:3px 6px;border-radius:5px;border:1px solid #ffffff33;background:#1a243a;color:#fff;cursor:pointer';
    btn.onclick = function () {
      var id = btn.getAttribute('data-cam');
      if (B.CINE141) { if (id) B.CINE141.cutTo(id); else B.CINE141.clearCut(); }
    };
  });
  SL8.concat(SLA, SL7, SL).forEach(function (d) {
    var e = D.getElementById('pr141_' + d[0]);
    if (!e) return;
    e.oninput = function () {
      d[5][d[0]] = +e.value;
      D.getElementById('pv141_' + d[0]).textContent = e.value;
      if (d[0] === 'fightfreq' && F.apply) F.apply();
    };
  });
  root.PX141 = { SL: SL8.concat(SLA, SL7, SL) };
})(window);


/* ---- practice_extra_v09141_b9.js ---- */
/* v0.9.141 b9 practice sliders: adds b9 dials (peg safety, joined-phone smoothing, bar crowd) under the b8 panel. */
(function (root) {
  'use strict';
  var B = root.Bubble, D = root.document; if (!B || !B.F141B9) return;
  var F = B.F141B9;
  var SL9 = [
    ['pegfix', 'Peg fix on (0/1)', 0, 1, 1],
    ['pegai', 'AI safety return beyond (rink units)', .1, .4, .01],
    ['peghum', 'Human safety return beyond (rink units)', .15, .6, .01],
    ['padsmooth', 'Joined-phone smoothing (0/1)', 0, 1, 1],
    ['padelay', 'Smoothing delay scale', .5, 2, .05],
    ['crowdvar', 'Bar crowd individual interest (0/1)', 0, 1, 1],
    ['crowdreach', 'Bar crowd approach distance x', 0, 1, .05]
  ];
  function mount() {
    var body = D.getElementById('px141b');
    if (!body) return setTimeout(mount, 300);
    if (D.getElementById('px141b9')) return;
    var wrap = D.createElement('div'); wrap.id = 'px141b9';
    var h = '<hr style="border:0;border-top:1px solid #ffffff22;margin:8px 0"><div style="margin:6px 0 4px;font-weight:700;color:#ffd166">b9 pegs, smoothing &amp; crowd</div>';
    SL9.forEach(function (d) {
      h += '<label style="display:block;margin-top:5px">' + d[1] + ' <span id="pv9_' + d[0] + '">' + F[d[0]] + '</span><input type="range" id="pr9_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '" value="' + F[d[0]] + '" style="width:100%"></label>';
    });
    wrap.innerHTML = h;
    body.appendChild(wrap);
    SL9.forEach(function (d) {
      var e = D.getElementById('pr9_' + d[0]);
      e.oninput = function () { F[d[0]] = +e.value; D.getElementById('pv9_' + d[0]).textContent = e.value; };
    });
  }
  mount();
})(window);
