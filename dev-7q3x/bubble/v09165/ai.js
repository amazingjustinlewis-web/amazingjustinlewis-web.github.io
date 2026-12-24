/* Bubble Hockey v0.9.150 — Consolidated AI Teams (Ridge Wolves vs Frostline Foxes) & Modest Activity */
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
        // discipline / risk / body chess (v0.9.163: ?fix163=0 restores old compounding; risk applied once in b3)
        var fx163 = B.FIX163 !== 0;
        if (this.aiT138 && this.o && !this.pg && !(fx163 && this.ft)) for (var k2 = 0; k2 < 12; k2++) {
          var t2 = TR[k2].t; if (!this.ai || !this.ai[t2] || TR[k2].k === 'G' || this.dn[k2] > 0 || !this.o[k2]) continue; if (fx163 && this.ft && (this.ft.a === k2 || this.ft.b === k2)) continue; var m = this.aiT138[t2]; if (!m) continue;
          var risk = 1 + (m.tr.risk - 1) * F.airisk, oo = this.o[k2], f = Math.min(1, dt * 60);
          if (!fx163 && risk !== 1) { oo[0] *= 1 + (risk - 1) * f; oo[1] *= 1 + (risk - 1) * f; }
          var chase = Math.max(0, 1 - m.tr.disc) * F.aidisc;
          if (chase > 0 && this.c !== k2) { var pp = this.pp(k2), bx = pp[0] - oo[0], by = pp[1] - oo[1], px = this.p[0] - bx, py = this.p[1] - by, pm = Math.hypot(px, py) || 1, reach = Math.min(pm, .12) * chase, kk = Math.min(1, dt * 3);
            oo[0] += (px / pm * reach - oo[0]) * kk; oo[1] += (py / pm * reach - oo[1]) * kk; }
          if (fx163) { if (!Number.isFinite(oo[0]) || !Number.isFinite(oo[1])) { oo[0] = 0; oo[1] = 0; } else { var om2 = Math.hypot(oo[0], oo[1]); if (om2 > .32) { var os2 = .32 / om2; oo[0] *= os2; oo[1] *= os2; } } }
        }
        if (this.aiT138 && this.mood137) for (var t3 = 0; t3 < 2; t3++) { var mm = this.aiT138[t3]; if (mm && mm.play && this.mood137[t3]) this.mood137[t3].chess = 1 + (mm.play.bodyChess - .2) * 2 * F.aiplay; }
      }
    } catch (e) { if (!LG.b2err) LG.b2err = String(e); }
    if (this.sn) this._snB2 = this.sn.slice();
    return r; };
})(window);

/* v0.9.139 b3: fix risk scaling. The b2 risk code multiplied each AI skater's off-lane offset by the risk factor EVERY step,
   so offsets compounded (risk 1.8 pushed skaters ~2-4 rink units off lane; Foxes at risk 1.3 ~0.7-1.3).
   b3 keeps the unscaled offset per skater: before the step it restores the unscaled value, after the step it saves the new
   unscaled value and applies risk once (and caps the result at the normal off-lane limit CHK .16 x 2).
   Cost: a few operations per AI skater per step. */
(function (root) {
  var B = root.Bubble, S = B.Sim.prototype, TR = B.TR; if (S._b3) return; S._b3 = 1;
  var LG = B.log139b3 = {};
  var oStep = S.step;
  S.step = function (dt) {
    var fx163 = B.FIX163 !== 0;
    var U = this._riskU3;
    try {
      if (U && this.o) for (var i = 0; i < 12; i++) {
        if (!U[i] || !this.o[i]) continue;
        if (fx163) {
          if (this.ft || this.pg || !Number.isFinite(U[i][0]) || !Number.isFinite(U[i][1])) { U[i] = null; continue; }
          this.o[i][0] = U[i][0]; this.o[i][1] = U[i][1];
        } else {
          this.o[i][0] = U[i][0]; this.o[i][1] = U[i][1];
        }
      }
    } catch (e) {}
    var r = oStep.apply(this, arguments);
    try {
      if (!(dt > 0) || !this.o || !this.aiT138) return r;
      var F = B.F139 || {}, U2 = this._riskU3 = this._riskU3 || [];
      var lim = .32;
      if (fx163 && (this.ft || this.pg)) {
        for (var kf = 0; kf < 12; kf++) {
          U2[kf] = null;
          if (this.o[kf] && (!Number.isFinite(this.o[kf][0]) || !Number.isFinite(this.o[kf][1]))) { this.o[kf][0] = 0; this.o[kf][1] = 0; }
        }
        return r;
      }
      for (var k = 0; k < 12; k++) {
        var t = TR[k].t; if (!this.o[k]) continue;
        if (!this.ai || !this.ai[t] || TR[k].k === 'G' || this.dn[k] > 0) { U2[k] = null; continue; }
        var m = this.aiT138[t]; if (!m) { U2[k] = null; continue; }
        var risk = 1 + (m.tr.risk - 1) * (F.airisk != null ? F.airisk : 1);
        if (fx163) {
          var bx = this.o[k][0], by = this.o[k][1];
          if (!Number.isFinite(bx) || !Number.isFinite(by)) { bx = 0; by = 0; this.o[k][0] = 0; this.o[k][1] = 0; }
          var bm = Math.hypot(bx, by);
          if (bm > lim && Number.isFinite(bm)) { var bs = lim / bm; bx *= bs; by *= bs; }
          U2[k] = [bx, by];
          if (risk !== 1 && Number.isFinite(risk)) {
            var x = bx * risk, y = by * risk, mm = Math.hypot(x, y);
            if (!Number.isFinite(mm)) { x = 0; y = 0; }
            else if (mm > lim) { var sc = lim / mm; x *= sc; y *= sc; }
            this.o[k][0] = x; this.o[k][1] = y;
          } else {
            this.o[k][0] = bx; this.o[k][1] = by;
          }
        } else {
          U2[k] = [this.o[k][0], this.o[k][1]];
          if (risk !== 1) { var x = this.o[k][0] * risk, y = this.o[k][1] * risk, mm = Math.hypot(x, y);
            if (mm > lim) { x *= lim / mm; y *= lim / mm; }
            this.o[k][0] = x; this.o[k][1] = y; }
        }
      }
    } catch (e) { if (!LG.err) LG.err = String(e); }
    return r; };
})(window);

/* v0.9.141 b8 MODEST AI ACTIVITY POLISH (additive layer on Sim.prototype; preserves Ridge Wolves & Frostline Foxes personalities, moods, & adaptive drift).
   Enhancements (especially noticeable in AI-vs-AI watch mode, modest defaults, all exposed as practice sliders):
   - aipursue (1.22): loose-puck pursuit & quick capture as soon as a skater is able
   - aihit    (1.20): modestly more frequent body-check lunges scaled by team's existing agg/vic traits (Wolves still hit harder than Foxes)
   - aionet   (1.22): active hunting of open one-timer spots & smarter feeds to an open centre
   - aiangle  (1.25): centre & carrier angle-solving across the net mouth (around goalie & defenders), preserving full centre & one-timer power
   - aioffline(1.22): playing further off their lines to open shooting/one-timer lanes, pursue loose pucks, and cut off angles
   - aiblock  (1.22): defenders positioning on shooting & passing bisectors to block angles
   - aiagg    (1.18): master activity/aggression multiplier (0.5..2.0)
   Cost: a few vector checks per AI skater per step (<0.05 ms/step). */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B || !B.Sim || B.F141A) return;
  var S = B.Sim.prototype, TR = B.TR, L = B.L || 2.0, Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }

  var F = B.F141A = {
    aiagg: qn('aiagg', 1.18),
    aipursue: qn('aipursue', 1.22),
    aihit: qn('aihit', 1.20),
    aionet: qn('aionet', 1.22),
    aiangle: qn('aiangle', 1.25),
    aioffline: qn('aioffline', 1.22),
    aiblock: qn('aiblock', 1.22),
    log: {
      shots: 0, oneTimers: 0, passToCentre: 0, puckCaptures: 0, hits: 0,
      offLineSum: 0, offLineN: 0, defBlockSum: 0, defBlockN: 0
    }
  };

  var GY = B.GY || (B.GEO && B.GEO.GY) || 0.128;
  var GW = (B.NETS && B.NETS.w ? B.NETS.w / 2 : (B.GEO && B.GEO.GW) || 0.077);

  function goalOf(t) { return t ? L - GY : GY; }
  function ownGoalOf(t) { return t ? GY : L - GY; }
  function faceOf(t) { return t ? 1 : -1; }
  function teamTraits(t) {
    var st = B.AITEAM && B.AITEAM.state && B.AITEAM.state[t];
    return (st && st.tr) ? st.tr : { agg: 1, vic: 0.7, pat: 1, risk: 1, disc: 1, gk: 1 };
  }
  function projU(i, pt) {
    var tr = TR[i]; if (!tr || !B.pos) return 0.5;
    var best = 0.5, bd = 9;
    for (var k = 0; k <= 16; k++) {
      var u = k / 16, q = B.pos(tr, u), d = Math.hypot(q[0] - pt[0], q[1] - pt[1]);
      if (d < bd) { bd = d; best = u; }
    }
    var lo = Math.max(0, best - 1 / 16), hi = Math.min(1, best + 1 / 16);
    for (var j = 0; j < 5; j++) {
      var a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3;
      var pa = B.pos(tr, a), pb = B.pos(tr, b);
      if (Math.hypot(pa[0] - pt[0], pa[1] - pt[1]) < Math.hypot(pb[0] - pt[0], pb[1] - pt[1])) hi = b; else lo = a;
    }
    return (lo + hi) / 2;
  }
  function segClear(sim, a, b, ignoreTeam) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-6, minD = 9;
    for (var j = 0; j < 12; j++) {
      if (!TR[j] || TR[j].t === ignoreTeam || (sim.dn && sim.dn[j] > 0)) continue;
      var q = sim.pp(j);
      var s = cl(((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2, 0.05, 0.95);
      var d = Math.hypot(q[0] - (a[0] + dx * s), q[1] - (a[1] + dy * s));
      if (d < minD) minD = d;
    }
    return minD;
  }
  function bestShotAngle(sim, cp, t) {
    var gy = goalOf(t);
    var oppGk = (1 - t) * 6;
    var gx = sim.pp ? sim.pp(oppGk)[0] : 0.5;
    var bestX = 0.5, bestScore = -9, bestClear = 0;
    for (var k = 0; k < 5; k++) {
      var tx = 0.5 + (k - 2) * (GW * 0.42);
      var clr = segClear(sim, cp, [tx, gy], t);
      var gkGap = Math.abs(tx - gx);
      var score = clr * 2.2 + gkGap * 1.6 - Math.abs(tx - 0.5) * 0.15;
      if (score > bestScore) { bestScore = score; bestX = tx; bestClear = clr; }
    }
    return { x: bestX, y: gy, clear: bestClear, score: bestScore };
  }

  // ---------- 1. aiWant: loose-puck pursuit, one-timer spot hunting, defender angle-blocking ----------
  var oAW = S.aiWant;
  if (oAW) S.aiWant = function (i, tgt, own, dt) {
    var want = oAW.apply(this, arguments);
    try {
      var tr = TR[i]; if (!tr || tr.k === 'G' || this.pg || !this.ai || !this.ai[tr.t] || !B.pos) return want;
      var t = tr.t, k = tr.k, agg = cl(F.aiagg, 0.5, 2.0);
      var watchBoost = (this.ai[0] && this.ai[1]) ? 1.08 : 1.0;

      // (a) Loose puck pursuit: closest 1-2 teammates move to capture immediately
      if (own < 0 && F.aipursue > 0.5 && this.p && this.v) {
        var pred = [cl(this.p[0] + this.v[0] * 0.12, 0.05, 0.95), cl(this.p[1] + this.v[1] * 0.12, 0.08, L - 0.08)];
        var myD = Math.hypot(this.pp(i)[0] - pred[0], this.pp(i)[1] - pred[1]);
        var closer = 0;
        for (var j = t * 6; j < t * 6 + 6; j++) {
          if (j === i || TR[j].k === 'G' || (this.dn && this.dn[j] > 0)) continue;
          var q = this.pp(j);
          if (Math.hypot(q[0] - pred[0], q[1] - pred[1]) < myD - 0.02) closer++;
        }
        if (closer <= 1) {
          var uP = projU(i, pred);
          var wP = cl((F.aipursue - 0.5) * 0.55 * agg * watchBoost * (closer === 0 ? 1.0 : 0.65), 0, 0.85);
          want = want + (uP - want) * wP;
        }
      }

      // (b) Teammate has puck: actively hunt open one-timer pockets (away from goalie & defenders)
      else if (own === t && this.c >= 0 && i !== this.c && (k === 'C' || k === 'W') && F.aionet > 0.5) {
        var gy = goalOf(t), dir = faceOf(t), cp = this.carryPos();
        if ((cp[1] - L / 2) * dir > -0.2) {
          var oppGkX = this.pp((1 - t) * 6)[0];
          // Pick the open side opposite the goalie & puck carrier for a juicy one-timer lane
          var openSide = cp[0] < 0.5 ? 1 : -1;
          var slotX = k === 'C'
            ? cl(0.5 + (oppGkX < 0.5 ? 0.11 : -0.11) * 0.6 + openSide * 0.06, 0.25, 0.75)
            : (B.pos(tr, 0.5)[0] < 0.5 ? 0.20 : 0.80);
          var slotY = k === 'C' ? (gy - dir * 0.24) : (gy - dir * 0.15);
          var uO = projU(i, [slotX, slotY]);
          var wO = cl((F.aionet - 0.5) * 0.45 * agg * watchBoost, 0, 0.72);
          want = want + (uO - want) * wO;
        }
      }

      // (c) Opponent has puck: defenders block shooting & passing angles
      else if (own >= 0 && own !== t && F.aiblock > 0.5) {
        var oppC = this.carryPos(), ownGY = ownGoalOf(t), ownDir = faceOf(t);
        if ((oppC[1] - L / 2) * ownDir < 0.25) {
          // Bisector point between opponent carrier and our net mouth (or opponent centre slot lane)
          var bx = oppC[0] * 0.62 + 0.5 * 0.38;
          var by = oppC[1] * 0.58 + ownGY * 0.42;
          if (k === 'D') {
            var uB = projU(i, [bx, by]);
            var wB = cl((F.aiblock - 0.5) * 0.52 * agg * watchBoost, 0, 0.78);
            want = want + (uB - want) * wB;
          } else if (k === 'C') {
            // Centre shadows the high-slot passing lane to opponent's centre
            var oppCen = (1 - t) * 6 + 4;
            var oc = this.pp(oppCen);
            var px = oppC[0] * 0.5 + oc[0] * 0.5, py = oppC[1] * 0.5 + oc[1] * 0.5;
            var uC = projU(i, [px, py]);
            var wC = cl((F.aiblock - 0.5) * 0.35 * agg, 0, 0.55);
            want = want + (uC - want) * wC;
          }
        }
      }
    } catch (e) {}
    return want;
  };

  // ---------- 2. aiCarrier: smarter centre angle-solving & one-timer feeds (preserving personalities & shot power) ----------
  var oAC = S.aiCarrier;
  if (oAC) S.aiCarrier = function (dt) {
    try {
      var i = this.c;
      if (i >= 0 && TR[i] && TR[i].k !== 'G' && this.ai && this.ai[TR[i].t] && !this.pg && !(this.pause > 0)) {
        var t = TR[i].t, k = TR[i].k, agg = cl(F.aiagg, 0.5, 2.0);
        var trt = teamTraits(t);
        var P = this.pp(i), cp = this.carryPos(), gy = goalOf(t), dg = Math.abs(P[1] - gy);

        // Slightly quicker decision tempo under modest aggression (respects team's patience trait)
        if (agg > 1 && this.hold > 0.25) {
          this.hold += dt * (agg - 1) * 0.45 / Math.max(0.5, trt.pat);
        }

        // Centre (or forward in high-danger slot) solving for open shooting angles into net
        if (F.aiangle > 0.5 && (k === 'C' || (k === 'W' && dg < 0.72)) && this.hold > 0.32) {
          var ang = bestShotAngle(this, cp, t);
          var shootRange = k === 'C' ? 0.88 : 0.72;
          if (dg < shootRange && ang.clear > 0.048 && (this.hold > 0.46 || ang.score > 0.42)) {
            var dx = ang.x - cp[0], dy = ang.y - cp[1];
            // Keep full shot speed (2.5+, never nerfs centre power)
            var sp = k === 'C' ? 2.65 : 2.5;
            this.release([dx, dy], sp, null, [ang.x, ang.y]);
            this.ev = 'shot';
            F.log.shots++;
            return;
          }
        }

        // Winger or D feeding an open centre for a one-timer in the attacking zone
        if (F.aionet > 0.5 && (k === 'W' || k === 'D') && dg < 0.95 && this.hold > 0.36) {
          var cen = -1;
          for (var jc = t * 6; jc < t * 6 + 6; jc++) if (TR[jc].k === 'C' && jc !== i && !(this.dn && this.dn[jc] > 0)) cen = jc;
          if (cen >= 0) {
            var cq = this.pp(cen), cdg = Math.abs(cq[1] - gy);
            var laneClr = segClear(this, cp, cq, t);
            var prob = (k === 'W' ? 0.28 : 0.16) * (F.aionet * agg * (0.7 + 0.3 * trt.risk));
            if (cdg < 0.72 && laneClr > 0.052 && Math.random() < Math.min(0.65, prob * dt * 6)) {
              var pdx = cq[0] - cp[0], pdy = cq[1] - cp[1];
              var psp = cl(Math.hypot(pdx, pdy) * 2.5 + 0.85, 1.35, 2.5);
              this.release([pdx, pdy], psp, cen);
              this.ev = 'pass';
              F.log.passToCentre++;
              return;
            }
          }
        }
      }
    } catch (e) {}
    return oAC.apply(this, arguments);
  };

  // ---------- 3. step: off-line play, peg-tether guard (fixes wingman decoupling), modest extra hitting & telemetry ----------
  var oStep = S.step;
  if (oStep) S.step = function (dt) {
    var cBefore = this.c, toBefore = this.to;
    // Snapshot clean pre-step off-line offsets for non-busy AI skaters so bh139_b2's risk^N multiplier cannot exponentially decouple wingmen
    var preO = null;
    if (!this.pg && !(this.pause > 0) && this.o && this.ai) {
      preO = [];
      for (var p0 = 0; p0 < 12; p0++) {
        var tr0 = TR[p0];
        if (!tr0 || tr0.k === 'G' || !this.ai[tr0.t]) continue;
        var busy0 = (this.dn && this.dn[p0] > 0) || (this.koff && this.koff[p0]) || (this.ko && this.ko[p0] && (this.ko[p0][0] || this.ko[p0][1]));
        var inFight0 = !!(this.ft && (this.ft.a === p0 || this.ft.b === p0));
        var tossed0 = !!(root.BH994 && root.BH994.tossed8 && root.BH994.tossed8[p0]);
        if (!busy0 && !inFight0 && !tossed0 && this.o[p0] && (B.FIX163 === 0 || (Number.isFinite(this.o[p0][0]) && Number.isFinite(this.o[p0][1])))) preO[p0] = [this.o[p0][0], this.o[p0][1]];
      }
    }
    var r = oStep.apply(this, arguments);
    try {
      if (this.pg || this.pause > 0 || this.over >= 0 || !(dt > 0)) return r;
      var agg = cl(F.aiagg, 0.5, 2.0);
      var watchBoost = (this.ai && this.ai[0] && this.ai[1]) ? 1.12 : 1.0;

      // Telemetry: shots, one-timers, passes to centre, loose-puck captures
      if (this.ev === 'shot') F.log.shots++;
      if (this.ev === 'onetimer' || (cBefore < 0 && this.c >= 0 && this.c === toBefore && TR[this.c] && TR[this.c].k === 'C')) F.log.oneTimers++;
      if (cBefore < 0 && this.c >= 0 && TR[this.c] && TR[this.c].k !== 'G') F.log.puckCaptures++;
      if (this.ev === 'pass' && this.to >= 0 && TR[this.to] && TR[this.to].k === 'C') F.log.passToCentre++;

      // Per-AI-skater off-line positioning, peg-tether guard, prompt knocked-off return, & modest hitting
      this._hitCd8 = this._hitCd8 || [];
      for (var i = 0; i < 12; i++) {
        var tr = TR[i]; if (!tr || tr.k === 'G' || !this.ai || !this.ai[tr.t]) continue;
        var inFight = !!(this.ft && (this.ft.a === i || this.ft.b === i));
        var tossed = !!(root.BH994 && root.BH994.tossed8 && root.BH994.tossed8[i]);
        if (inFight || tossed) continue;

        // Prompt return to peg once a knocked-off skater gets back up (dn <= 0), regardless of crange
        if (this.koff && this.koff[i] && !(this.dn && this.dn[i] > 0) && this.o && this.o[i]) {
          var ret = Math.exp(-dt * 5.5);
          this.o[i][0] *= ret; this.o[i][1] *= ret;
          if (Math.hypot(this.o[i][0], this.o[i][1]) < 0.008) this.koff[i] = 0;
          continue;
        }

        var busy = (this.dn && this.dn[i] > 0) || (this.koff && this.koff[i]) || (this.ko && this.ko[i] && (this.ko[i][0] || this.ko[i][1]));
        if (busy) continue;

        var t = tr.t, k = tr.k, oo = this.o && this.o[i];
        var bp = B.pos(tr, this.u[i]);
        // Start from clean pre-step offset so bh139_b2's exponential risk*f cannot blow up wingers
        if (oo && preO && preO[i]) { oo[0] = preO[i][0]; oo[1] = preO[i][1]; }
        var px = bp[0] + (oo ? oo[0] : 0), py = bp[1] + (oo ? oo[1] : 0);

        // (a) Modest, peg-tethered off-line play toward open angles, one-timer pockets, loose pucks, or blocking lanes
        if (oo) {
          var tx = 0, ty = 0;
          var maxOff = k === 'W' ? cl(0.055 * F.aioffline, 0.03, 0.085)
                     : k === 'D' ? cl(0.070 * F.aioffline, 0.04, 0.105)
                     : cl(0.082 * F.aioffline, 0.05, 0.12);
          var scale = cl(maxOff * 0.85 * agg * watchBoost, 0, maxOff);

          if (F.aioffline > 0.5) {
            if (i === this.c) {
              var ang = bestShotAngle(this, [px, py], t);
              tx = cl((ang.x - px) * 0.55, -scale, scale);
              ty = faceOf(t) * scale * 0.42;
            } else if (this.c < 0 && this.p) {
              var dpx = this.p[0] - px, dpy = this.p[1] - py, dp = Math.hypot(dpx, dpy);
              if (dp < 0.30 && dp > 0.01) {
                var pScale = Math.min(maxOff, scale * cl(F.aipursue, 0.5, 1.5));
                tx = (dpx / dp) * pScale;
                ty = (dpy / dp) * pScale;
              }
            } else if (this.c >= 0 && TR[this.c].t === t && (k === 'C' || k === 'W')) {
              var oppGkX = this.pp((1 - t) * 6)[0];
              tx = (oppGkX < 0.5 ? 1 : -1) * scale * 0.80;
              ty = faceOf(t) * scale * 0.32;
            } else if (this.c >= 0 && TR[this.c].t !== t && k === 'D' && F.aiblock > 0.5) {
              var oc = this.carryPos(), ownGY = ownGoalOf(t);
              var bx = oc[0] * 0.62 + 0.5 * 0.38, by = oc[1] * 0.58 + ownGY * 0.42;
              var bdx = bx - px, bdy = by - py, bm = Math.hypot(bdx, bdy) || 1;
              var bScale = Math.min(maxOff, scale * cl(F.aiblock, 0.5, 1.5));
              tx = (bdx / bm) * Math.min(bm, bScale);
              ty = (bdy / bm) * Math.min(bm, bScale);
            }
          }

          var blend = 1 - Math.exp(-dt * 5.0);
          var nx = oo[0] + (tx - oo[0]) * blend;
          var ny = oo[1] + (ty - oo[1]) * blend;
          // Hard peg-tether clamp: AI skaters never decouple and free-skate around the ice!
          var om = Math.hypot(nx, ny);
          if (om > maxOff && om > 1e-5) { nx = nx / om * maxOff; ny = ny / om * maxOff; }
          oo[0] = cl(bp[0] + nx, 0.04, 0.96) - bp[0];
          oo[1] = cl(bp[1] + ny, 0.08, L - 0.08) - bp[1];

          // Sync cached unscaled offset arrays in bh141x / bh139_b3 so they don't restore a stale blown-up offset next step
          if (this._ob141 && this._ob141[i]) { this._ob141[i][0] = oo[0]; this._ob141[i][1] = oo[1]; }
          if (this._u139b3 && this._u139b3[i]) { this._u139b3[i][0] = oo[0]; this._u139b3[i][1] = oo[1]; }

          F.log.offLineSum += Math.hypot(oo[0], oo[1]);
          F.log.offLineN++;
        }

        // (b) Defender lane-blocking telemetry
        if (this.c >= 0 && TR[this.c].t !== t && k === 'D') {
          var oc2 = this.carryPos(), ogy2 = ownGoalOf(t);
          var ldx = 0.5 - oc2[0], ldy = ogy2 - oc2[1], l2 = ldx * ldx + ldy * ldy || 1e-6;
          var sP = cl(((px - oc2[0]) * ldx + (py - oc2[1]) * ldy) / l2, 0, 1);
          var distToLane = Math.hypot(px - (oc2[0] + ldx * sP), py - (oc2[1] + ldy * sP));
          F.log.defBlockSum += distToLane;
          F.log.defBlockN++;
        }

        // (c) Modest extra hitting / body checks (scaled by team's existing agg & vic traits!)
        if (F.aihit > 0.5 && i !== this.c && (this.clk || 0) >= (this._hitCd8[i] || 0) && !(this.sn && this.sn[i] > 0)) {
          var trt = teamTraits(t);
          var targetIdx = (this.c >= 0 && TR[this.c].t !== t && TR[this.c].k !== 'G') ? this.c : -1;
          if (targetIdx < 0 && this.p) {
            var bd2 = 0.13;
            for (var j2 = (1 - t) * 6; j2 < (1 - t) * 6 + 6; j2++) {
              if (TR[j2].k === 'G' || (this.dn && this.dn[j2] > 0)) continue;
              var oq = this.pp(j2), d2 = Math.hypot(oq[0] - px, oq[1] - py);
              if (d2 < bd2 && Math.hypot(oq[0] - this.p[0], oq[1] - this.p[1]) < 0.25) { bd2 = d2; targetIdx = j2; }
            }
          }
          if (targetIdx >= 0) {
            var tq = this.pp(targetIdx), dd = Math.hypot(tq[0] - px, tq[1] - py);
            if (dd < 0.115 && dd > 0.025) {
              var hitRate = (F.aihit - 0.5) * 0.65 * agg * (0.55 + 0.45 * trt.agg) * (0.7 + 0.3 * trt.vic);
              if (Math.random() < hitRate * dt * 2.5) {
                if (this.sn) this.sn[i] = 0.22;
                if (this.ln) this.ln[i] = 0.20;
                this._hitCd8[i] = (this.clk || 0) + 2.2;
                F.log.hits++;
              }
            }
          }
        }
      }
    } catch (e) {}
    return r;
  };
})(window);

/* v0.9.138 ?aidebug=1: small readout of each AI team's profile, traits, targets and mood. Cost: DOM text update every 500 ms. */
(function (root) {
  var D = root.document, B = root.Bubble; if (!B || !/[?&]aidebug=1/.test(location.search)) return;
  setInterval(function () { var A = B.AITEAM, st = A && A.state; var d = D.getElementById('aidebug138');
    if (!d) { d = D.createElement('div'); d.id = 'aidebug138'; d.style.cssText = 'position:fixed;right:4px;top:30%;z-index:2147483000;pointer-events:none;font:700 10px monospace;color:#fff;background:#000a;padding:4px 6px;border-radius:6px;white-space:pre;max-width:48vw'; (D.getElementById('rot') || D.body).appendChild(d); }
    if (!st) { d.textContent = 'AI: no state yet'; return; }
    d.textContent = st.map(function (m, t) { var s = (t ? 'BLUE ' : 'RED ') + (m.name || '') + ' | ' + m.mood + '\n'; ['agg', 'vic', 'pat', 'risk', 'disc', 'gk'].forEach(function (k) { s += k + ' ' + m.tr[k].toFixed(2) + '  '; }); return s; }).join('\n') + '\nlog ' + JSON.stringify(B.log138 || {}); }, 500);
})(window);


/* ---- v0.9.150 Final Post-AI Hard Peg & Goal-Net Exclusion Clamp (runs outermost after all AI/risk layers) ---- */
(function (root) {
  'use strict';
  var B = root.Bubble;
  if (!B || !B.Sim || !B.Sim.prototype || !B.TR) return;
  var S = B.Sim.prototype, TR = B.TR;
  var LG = (root.BH150 && root.BH150.log) || {};
  var origStep = S.step;
  S.step = function (dt) {
    var r = origStep.apply(this, arguments);
    if (B.FIX163 !== 0 && B._sanitize163) B._sanitize163(this);
    if (!(dt > 0) || !this.o) return r;
    try {
      var live = !this.pg && !(this.pause > 0) && !(this.over >= 0);
      for (var i = 0; i < 12; i++) {
        var tr = TR[i];
        if (!tr || tr.k === 'G' || !this.o[i]) continue;
        var isDown = !!(this.dn && this.dn[i] > 0);
        var isFight = !!(this.ft && (this.ft.a === i || this.ft.b === i));
        var isTossed = !!(root.BH994 && root.BH994.tossed8 && root.BH994.tossed8[i]);
        var oo = this.o[i];

        if (!isDown && !isFight && !isTossed) {
          var ai = !!(this.ai && this.ai[tr.t]);
          var maxOff = !live ? 0.08 : (ai ? 0.16 : 0.26);
          if (!live) {
            var ease = Math.exp(-dt * 4.5);
            oo[0] *= ease;
            oo[1] *= ease;
          }
          if (B.FIX163 !== 0 && (!Number.isFinite(oo[0]) || !Number.isFinite(oo[1]))) {
            oo[0] = 0; oo[1] = 0;
            if (this._riskU3 && this._riskU3[i]) this._riskU3[i] = null;
            if (B.FIX163_LOG) B.FIX163_LOG.o++;
          } else {
            var mag = Math.hypot(oo[0], oo[1]);
            if (mag > maxOff && mag > 1e-6 && Number.isFinite(mag)) {
              var s = maxOff / mag;
              oo[0] *= s; oo[1] *= s;
            }
          }
        }

        // HARD Goal-Net Exclusion Box (guaranteed outermost: NO skater can ever enter either goal net!)
        if (B.GoalNet && B.GoalNet.clampSkaterOutsideNet && this.pp) {
          var wp = this.pp(i);
          var res = B.GoalNet.clampSkaterOutsideNet(wp[0], wp[1]);
          if (res.clamped) {
            oo[0] += (res.x - wp[0]);
            oo[1] += (res.y - wp[1]);
            if (this.ko && this.ko[i]) {
              this.ko[i][0] *= -0.25;
              this.ko[i][1] *= -0.25;
            }
            LG.netSkaterClamps = (LG.netSkaterClamps || 0) + 1;
          }
        }
      }
    } catch (e) {}
    return r;
  };
})(window);
