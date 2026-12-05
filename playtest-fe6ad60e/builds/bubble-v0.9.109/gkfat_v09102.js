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
