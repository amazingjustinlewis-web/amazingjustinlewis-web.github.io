/* Bubble Hockey v0.9.179 FIGHT BASE (preview).
   Tight base layer on top of the v0.9.40/53 fight sim. Exactly TWO phone inputs: PUNCH and DODGE.
     PUNCH  jab (lead hand) / cross (rear hand), alternating. Lands F179.punch.wind s after the tap
            unless the defender is inside a dodge window.
     DODGE  lean back for F179.dodge.win s: punches that land inside the window miss. Then a short
            recovery (F179.dodge.busy) before the next input, so dodge-spam leaves you open.
   Balance (hp) drains on landed punches; first to 0 goes down. Safety: F179.maxFight s of fighting -> ref breaks it up,
   higher balance wins; F179.hardMax s total -> forced face-off no matter what.
   Old inputs still map: hi/lo -> punch, dh/dl/esc -> dodge.
   ?fightmax= / ?fighthard= tune the safety timers (tests). */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B || !B.Sim || !B.FT) return;
  var S = B.Sim.prototype, Q = String(root.location ? root.location.search : '');
  if (/[?&]fight179=0/.test(Q)) return;
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=([\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }
  var F179 = B.F179 = {
    on: 1, intro: 1.5, end: 3.0,
    punch: { wind: .26, busy: .5, dmg: .17 },
    dodge: { win: .5, busy: .62 },
    maxFight: qn('fightmax', 18), hardMax: qn('fighthard', 30),
    aiRate: [.55, 1.05], aiDodge: .38
  };
  var TR = function () { return B.TR; };
  var oStart = S.fightStart, oAct = S.fightAct, oStep = S.fightStep, oIn = S.input0, oSnap = S.snap, oOver = S.fightOver, oSimStep = S.step;

  S.fightStart = function (a, b) {
    oStart.call(this, a, b); var F = this.ft; if (!F) return;
    F.v179 = 1; F.age = 0; F.mv = ['', '']; F.mt = [-9, -9]; F.sd = [0, 0]; F.hits = [0, 0]; F.why = ''; F.gr = -1;
    F.ph = 'intro'; F.t = 0;
  };
  function busyOf(m) { return m === 'dodge' ? F179.dodge.busy : F179.punch.busy; }
  S.fightAct = function (s, a, hold) {
    var F = this.ft; if (!F || !F.v179) return oAct.call(this, s, a, hold);
    if (a === 'hi' || a === 'lo') a = 'punch';
    if (a === 'dh' || a === 'dl' || a === 'esc') a = 'dodge';
    if (a !== 'punch' && a !== 'dodge') return;
    if (F.ph !== 'fight' || F.w >= 0) return;
    if (F.mv[s] && F.t - F.mt[s] < busyOf(F.mv[s])) return;
    F.mv[s] = a; F.mt[s] = F.t; F.n[s]++; F.done[s] = a === 'dodge' ? 1 : 0;
    if (a === 'punch') { F.sd[s] = 1 - F.sd[s]; F.k[s] = F.sd[s] ? 'hi' : 'lo'; } else F.k[s] = 'dh';
    F.kt[s] = F.t;
  };
  function down(me, F, s) { var op = s ? F.a : F.b; F.w = s; F.ph = 'end'; F.t = 0; F.why = 'ko'; me.dn[op] = F179.end + .2; me.koff = me.koff || TR().map(function () { return 0; }); me.msg = 'DOWN!'; me.ev = 'fightko'; }
  function judge(me, F) {   // ref breaks it up: higher balance wins; tie -> more landed hits; still tie -> fighter a
    var w = F.hp[0] > F.hp[1] ? 0 : F.hp[1] > F.hp[0] ? 1 : F.hits[0] >= F.hits[1] ? 0 : 1;
    F.w = w; F.ph = 'end'; F.t = 0; F.why = 'time'; var op = w ? F.a : F.b; me.dn[op] = F179.end + .2; me.msg = 'BREAK IT UP!'; me.ev = 'fightko';
  }
  S.fightStep = function (dt) {
    var F = this.ft; if (!F || !F.v179) return oStep.call(this, dt);
    var me = this; F.t += dt; F.age += dt; this.clk = (this.clk || 0) + dt;
    if (F.age > F179.hardMax) { this.fightOver(); return; }
    if (F.ph === 'intro') { if (F.t >= F179.intro) { F.ph = 'fight'; F.t = 0; F.mt = [-9, -9]; F.mv = ['', '']; this.msg = ''; } return; }
    if (F.ph === 'end') { if (F.t >= F179.end) this.fightOver(); return; }
    if (F.t >= F179.maxFight) { judge(me, F); return; }
    // CPU fighters: punch, or dodge when the other guy is winding up a punch
    for (var s = 0; s < 2; s++) { var who = s ? F.b : F.a, t = this.team(who);
      if (this.ai[t] && !this.held(t)) { F.ai[s] -= dt; if (F.ai[s] <= 0) { F.ai[s] = F179.aiRate[0] + Math.random() * (F179.aiRate[1] - F179.aiRate[0]);
        var o = 1 - s, inc = F.mv[o] === 'punch' && !F.done[o];
        this.fightAct(s, inc && Math.random() < F179.aiDodge * (this.diff || 1) ? 'dodge' : 'punch'); } } }
    for (s = 0; s < 2; s++) {
      if (F.done[s] || F.mv[s] !== 'punch') continue;
      if (F.t - F.mt[s] < F179.punch.wind) continue; F.done[s] = 1;
      var d = 1 - s, dodging = F.mv[d] === 'dodge' && F.t - F.mt[d] < F179.dodge.win;
      if (dodging) { me.fightRes('miss', s); continue; }
      F.hp[d] = Math.max(0, F.hp[d] - F179.punch.dmg * (.85 + Math.random() * .3)); F.hits[s]++;
      me.fightRes(F.sd[s] ? 'hitH' : 'hitL', s);
      if (F.hp[d] <= 0) { down(me, F, s); return; }
    }
  };
  S.input0 = function (team, m, hand, allow) {
    if (this.ft && this.ft.v179 && m && m.t === 'fight') { var s = this.fighter(team); if (s >= 0) this.fightAct(s, m.a, m.h); return; }
    return oIn.call(this, team, m, hand, allow);
  };
  S.fightOver = function () { var F = this.ft; oOver.call(this); if (F && F.v179) { this.msg = 'FACE OFF'; } };
  // safety net outside the fight step: a fight object that stops advancing (NaN, bad phase) is cleared
  S.step = function (dt) {
    var F = this.ft;
    if (F && F.v179) { if (!isFinite(F.age) || !isFinite(F.t) || (F.ph !== 'intro' && F.ph !== 'fight' && F.ph !== 'end')) { try { this.fightOver(); } catch (e) { this.ft = null; } F179.rescued = (F179.rescued || 0) + 1; return; } }
    return oSimStep.call(this, dt);
  };
  S.snap = function () { var o = oSnap.call(this), F = this.ft; if (F && F.v179 && o.ft) { o.ft.v179 = 1; o.ft.mv = F.mv.slice(); o.ft.mt = F.mt.map(function (x) { return Math.round(x * 100) / 100; }); o.ft.sd = F.sd.slice(); o.ft.age = Math.round(F.age * 100) / 100; o.ft.why = F.why; o.ft.hits = F.hits.slice(); } return o; };
})(window);
