/* v0.9.96 Goalie Practice Room: pure sim side (Node-safe). Drives a normal Bubble.Sim with every skater parked off the ice,
   a puck that spawns from the ether at a chosen distance/angle and a shot you aim with sliders. The goalie (the one defending y = GY) runs on his normal AI + pose layer.
   Outcome per shot: goal / save / post / bar / other, recorded in PRAC.shots. */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B || !B.Sim) return;
  var L = B.L || 2, GY = B.GY, TR = B.TR, G0 = B.GK ? B.GK.latSpd : 1.38;
  var DIST = { close: .16, mid: .38, half: .56, red: L / 2 - GY - .02 };   // "a few feet" in front, mid, halfway to the red line, the red line
  var SPIN = [[0, 0, 0], [0, 0, 28], [16, 7, 0], [10, 6, 22], [-16, -8, -28]], SPIN_NAMES = ['flat', 'rotational', 'tumble', 'mix', 'reverse'];
  var P = root.PRAC = {
    S: { target: 0, angle: 0, spin: 0, power: 1, height: .45, dist: 'mid', chain: true, auto: false, awareness: 'precise', blend: 5, fatReset: 6, maxSlow: 50, memory: .33,
         netW: 0, netH: 0, post: 1, mesh: .6, coll: 1, air: 1.5, cyl: false, cam: 'straight' },
    sim: null, gi: -1, ph: 'idle', pt: 0, shots: [], cur: null, lastFire: -99, chainN: 0, evSeen: null, spec: {}, onEnd: null, REF: 2.8 };
  P.spinName = function (s) { var k = Math.max(0, Math.min(4, s * 4)), i = Math.min(3, Math.floor(k)), u = k - i; return u < .12 ? SPIN_NAMES[i] : u > .88 ? SPIN_NAMES[i + 1] : SPIN_NAMES[i] + '\u2192' + SPIN_NAMES[i + 1] + ' ' + Math.round(u * 100) + '%'; };
  P.spinVec = function (s) { var k = Math.max(0, Math.min(4, s * 4)), i = Math.min(3, Math.floor(k)), u = k - i, a = SPIN[i], b = SPIN[i + 1]; return [0, 1, 2].map(function (j) { return a[j] + (b[j] - a[j]) * u; }); };
  P.init = function (sim) {
    P.sim = sim; sim.ai = [true, true]; sim.reset(); sim.ai = [true, true]; var best = 9, i;
    for (i = 0; i < 12; i++) if (TR[i].k === 'G') { var q = B.pos(TR[i], .5); if (q[1] < best) { best = q[1]; P.gi = i; } }
    P.netBase = { h: B.NETS.h, w: B.NETS.w }; P.S.netW = B.NETS.w; P.S.netH = B.NETS.h; P.gkBase = G0; return P;
  };
  /* spawn geometry: distance clamped so sharp angles stay inside the boards */
  P.geom = function () {
    var S = P.S, th = S.angle * Math.PI / 180, D = DIST[S.dist] || .38, sn = Math.sin(th), cs = Math.cos(th), lim = .43;
    if (Math.abs(sn) * D > lim) D = lim / Math.abs(sn);
    var x = .5 + D * sn, y = GY + D * cs, ymax = L / 2 - .01; if (y > ymax) { D = (ymax - GY) / Math.max(.2, cs); x = .5 + D * sn; y = GY + D * cs; }
    return { D: D, x: x, y: y, lineAng: 90 - Math.abs(S.angle) };
  };
  P.aimX = function () { return .5 + P.S.target * (B.GW || .07); };
  P.speed = function () { var S = P.S, m = 1; if (S.chain && P.sim && (P.sim.clk || 0) - P.lastFire < 3) m = 1 + .1 * Math.min(6, P.chainN + 1); return Math.max(.2, S.power * P.REF) * m; };
  P.fire = function () {
    var s = P.sim; if (!s || P.ph !== 'idle') return false; var S = P.S, g = P.geom(), clk = s.clk || 0;
    P.chainN = clk - P.lastFire < 3 ? Math.min(6, P.chainN + 1) : 0; P.lastFire = clk;
    s.p = [g.x, g.y]; s.v = [0, 0]; s.z = 0; s.vz = 0; s.c = -1; s.pg = false; s.launch = false; s.inBox = -1; s.pause = 0; s.msg = ''; s.air = false; s.to = -1; s.gm = s.gm;
    s.pn = [0, 0, 1]; s.pw = P.spinVec(S.spin).slice();
    P.cur = { n: P.shots.length + 1, g: g, aim: S.target, ang: S.angle, spin: P.spinName(S.spin), pw: S.power, chainN: P.chainN, sp: P.speed(), out: null, t0: null };
    P.ph = 'spawn'; P.pt = 0; P.evSeen = null; P.sc0 = s.sc[0] + s.sc[1]; return true;
  };
  P.launch = function () {
    var s = P.sim, c = P.cur, g = c.g, ax = P.aimX(), dx = ax - s.p[0], dy = GY - s.p[1], d = Math.hypot(dx, dy) || 1, sp = c.sp;
    s.v = [dx / d * sp, dy / d * sp]; var NH = (B.BOX && B.BOX.NH) || .045, tt = d / sp, zT = NH * P.S.height; s.vz = Math.max(0, Math.min(1.1, (zT + 1.75 * tt * tt) / Math.max(.05, tt))); s.z = .001;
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
      if (P.ph === 'settle' && P.pt > (c.out === 'goal' ? .9 : 1.0)) { P.ph = 'idle'; var done = c; P.cur = null; done.out = done.out || 'miss'; P.shots.push(done); P.sim.v = [0, 0]; if (P.onEnd) P.onEnd(done); }
    }
  };
  P.stats = function () { var n = P.shots.length, o = { n: n, goal: 0, save: 0, miss: 0 }; P.shots.forEach(function (c) { if (c.out === 'goal') o.goal++; else if (c.out === 'save') o.save++; else o.miss++; }); return o; };
  P.setNet = function (h, w, mesh, pf) { if (B.setNet) B.setNet(h, w, mesh, pf); };
})(typeof window !== 'undefined' ? window : globalThis);
