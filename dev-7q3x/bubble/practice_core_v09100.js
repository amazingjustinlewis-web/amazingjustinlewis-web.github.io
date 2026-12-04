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
