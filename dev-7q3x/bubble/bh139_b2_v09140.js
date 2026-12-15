/* v0.9.139 b2: BLUE = "Frostline Foxes" (B.AITEAM.profiles.foxes), a finesse/skill team, the opposite of the Red Ridge Wolves.
   Red stays Ridge Wolves (fixed). Foxes apply whenever the computer runs Blue, including watch mode; a human-run Blue keeps default.
   Traits: agg .6, vic .4, pat 1.1, risk 1.3, disc .9, gk .8. Playbook: centreDeke .35, wingCentreOneT .3, dCentreRip .15, netCrashTap .1, bodyChess .1.
   Winning drift: more patient. Trailing: gamble, not meaner (risk -> 1.8, disc -> .6, agg only up to .8, no vicious rise).
   Big hit on a Fox: rattled (patience down for rattledt s) instead of vicious.
   Dial aifoxes 1 on/off. Cost: a few compares per step. */
(function (root) {
  var B = root.Bubble, S = B && B.Sim && B.Sim.prototype; if (!S || B._b2_139) return; B._b2_139 = 1;
  var A = B.AITEAM; if (!A) return;
  var m0 = /[?&]aifoxes=([01])/.exec(location.search);
  B.F139 = B.F139 || {}; if (B.F139.aifoxes == null) B.F139.aifoxes = m0 ? +m0[1] : 1;
  if (B.F139.rattledt == null) B.F139.rattledt = 8;
  A.profiles.foxes = { name: 'Frostline Foxes', start: { agg: .6, vic: .4, pat: 1.1, risk: 1.3, disc: .9, gk: .8 },
    drift: { pat: .15 },
    fallback: { risk: 1.8, disc: .6, agg: .8 },
    rattled: 1,
    play: { centreDeke: .35, wingCentreOneT: .3, dCentreRip: .15, netCrashTap: .1, bodyChess: .1 } };
  var LG = B.log139b2 = {};
  var oProf = A.profileOf;
  A.profileOf = function (t) {
    if (t === 1 && B.F139.aifoxes > 0 && (!A._sim || !A._sim.ai || A._sim.ai[1])) return A.profiles.foxes;
    return oProf.call(this, t); };
  var oStep = S.step;
  S.step = function (dt) {
    A._sim = this;
    var st = this.aiT138, before = st ? st[1].name : null;
    var dn0 = this._dnB2 || null;   // end of previous step: knockdowns set between steps are seen too
    var r = oStep.apply(this, arguments);
    if (this.dn) this._dnB2 = this.dn.slice();
    try {
      st = this.aiT138; if (!st) return r;
      // switch Blue profile when the computer takes / leaves Blue
      var want = A.profileOf(1).name;
      if (before != null && before !== want && (dt > 0)) { var P = A.profileOf(1); for (var k in st[1].tr) st[1].tr[k] = P.start[k] != null ? P.start[k] : 1; st[1].name = P.name; st[1].play = P.play; LG.blueSwitches = (LG.blueSwitches || 0) + 1; }
      var m = st[1], Pf = A.profiles.foxes;
      if (m.name === Pf.name) {
        if (dn0 && this.dn) { var hit = 0; for (var j = 6; j < 12; j++) if (this.dn[j] > 0 && !(dn0[j] > 0)) hit = 1;
          if (hit) { m.rattle = B.F139.rattledt; m.lineVic = 0; LG.rattled = (LG.rattled || 0) + 1; } }
        if (m.rattle > 0) { m.rattle -= dt; m.lineVic = 0; m.tr.pat += (.7 - m.tr.pat) * Math.min(1, dt * 3); m.tr.vic = Math.min(m.tr.vic, Pf.start.vic); m.mood = 'rattled ' + m.rattle.toFixed(0) + 's'; }
        if (m.lineVic > 0) m.lineVic = 0;
      }
    } catch (e) { if (!LG.err) LG.err = String(e); }
    return r; };
})(window);

/* v0.9.139 b2 fixes for the 139 layer (shipped sim_v09139.js is not edited):
   1 the 139 discipline code called pos(), which is private to the main sim closure -> "pos is not defined" aborted the rest of that layer
     every step (carrier-lunge target, discipline, risk, body chess). b2 applies discipline/risk/body chess itself.
   2 carrier lunge target + check start times were detected from sn at the start of the step, but a grab sets sn BETWEEN steps,
     so they were never seen. b2 compares against the end of the previous step.
   Cost: a loop over 12 skaters per step. */
(function (root) {
  var B = root.Bubble, S = B.Sim.prototype, TR = B.TR; if (S._fixb2) return; S._fixb2 = 1;
  var F = B.F139, LG = B.log139 = B.log139 || {};
  var oStep = S.step;
  S.step = function (dt) {
    var snP = this._snB2 || null, snIn = this.sn ? this.sn.slice() : null;
    var r = oStep.apply(this, arguments);
    try {
      if (dt > 0 && this.sn) {
        var now = this.clk || 0;
        if (snP) {
          var CS = this._ckS = this._ckS || TR.map(function () { return null; });
          for (var i = 0; i < 12; i++) if (this.sn[i] > 0 && !(snP[i] > 0) && snIn && snIn[i] > 0 && !(CS[i] != null && now - CS[i] < 1)) CS[i] = now;   // only a start that happened between steps (the 138 code already records starts inside the step)
          if (F.carrysnag > 0 && this.c >= 0 && this.sn[this.c] > 0 && !(snP[this.c] > 0)) {
            var c = this.c, t = TR[c].t, best = -1, bd = 9, P = this.pp(c);
            for (var j = (1 - t) * 6; j < (1 - t) * 6 + 6; j++) { if (TR[j].k === 'G') continue; var q = this.pp(j), d = Math.hypot(q[0] - P[0], q[1] - P[1]); if (d < bd) { bd = d; best = j; } }
            this._csT139 = this._csT139 || []; this._csT139[c] = best; LG.carrierLunge = (LG.carrierLunge || 0) + 1; }
        }
        if (this.c >= 0 && !(this.sn[this.c] > 0) && this._csT139) this._csT139[this.c] = null;
        // discipline / risk / body chess (the 139 versions never ran)
        if (this.aiT138 && this.o && !this.pg) for (var k2 = 0; k2 < 12; k2++) {
          var t2 = TR[k2].t; if (!this.ai || !this.ai[t2] || TR[k2].k === 'G' || this.dn[k2] > 0 || !this.o[k2]) continue; var m = this.aiT138[t2]; if (!m) continue;
          var risk = 1 + (m.tr.risk - 1) * F.airisk, oo = this.o[k2], f = Math.min(1, dt * 60);
          if (risk !== 1) { oo[0] *= 1 + (risk - 1) * f; oo[1] *= 1 + (risk - 1) * f; }
          var chase = Math.max(0, 1 - m.tr.disc) * F.aidisc;
          if (chase > 0 && this.c !== k2) { var pp = this.pp(k2), bx = pp[0] - oo[0], by = pp[1] - oo[1], px = this.p[0] - bx, py = this.p[1] - by, pm = Math.hypot(px, py) || 1, reach = Math.min(pm, .12) * chase, kk = Math.min(1, dt * 3);
            oo[0] += (px / pm * reach - oo[0]) * kk; oo[1] += (py / pm * reach - oo[1]) * kk; }
        }
        if (this.aiT138 && this.mood137) for (var t3 = 0; t3 < 2; t3++) { var mm = this.aiT138[t3]; if (mm && mm.play && this.mood137[t3]) this.mood137[t3].chess = 1 + (mm.play.bodyChess - .2) * 2 * F.aiplay; }
      }
    } catch (e) { if (!LG.b2err) LG.b2err = String(e); }
    if (this.sn) this._snB2 = this.sn.slice();
    return r; };
})(window);
