/* Bubble Hockey v0.9.181 FIGHT LAYER (preview).
   Two phone buttons only: PUNCH and DODGE.
   1. TAP PUNCH: fires a normal punch immediately on press (zero release latency).
   2. Miss & stumble: punching into a dodge misses, plays PunchHighRMiss (or mirrored L stand-in)
      from frame 8 -> 30, and locks the puncher off-balance (no punch/dodge) for F181.miss.stumble s.
   3. Stun: landing a punch on an off-balance fighter deals F181.stun.dmgMult damage, locks them
      in a dizzy wobble for F181.stun.dur s, and buzzes the phone.
   4. Grab & headlock (two ways, still strictly two buttons):
      (A) HOLD PUNCH (charge grab): holding PUNCH past F181.grab.chargeStart (0.33s, ?fcharge=)
          coils the fighter into a readable charge pose. Releasing (or reaching ?fchargemax=0.80s)
          lunges into grabscramble.
      (B) DODGE-THEN-PUNCH (counter-grab): pressing PUNCH during the recovery tail of your Dodge
          clip (last ?dgwin=0.5 of dodge.busy) immediately launches a faster, more reliable
          counter-grab (grabscramble) with no charge needed.
      - Success: victim snaps into Grabbed held cycle, holder sits in HeadlockHoldPunch pose 1.
        Holder taps PUNCH for 10-frame HeadlockHoldPunch shots (F181.grab.dmgMult damage).
        Victim taps DODGE to escape (mash meter + pull-free chance).
      - Fail (dodged or out-of-range whiff): both return to stance; grabber is off-balance
        (F181.grab.failStumble s) and vulnerable to stun.
   5. Defaults: fightn=2, fightp=0.5 (URL overrides preserved).
   URL params: ?fightmax= ?fighthard= ?fmiss= ?fstun= ?fstundmg= ?fcharge= ?fchargemax=
               ?dgwin= ?fgrabwind= ?fgrabdmg= ?fgrabmax= ?fesctaps= ?faigrab= ?faidggrab=
               ?fightn= ?fightp= ?fightnow=1 ?dev=1 */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B || !B.Sim || !B.FT) return;
  var S = B.Sim.prototype, Q = String(root.location ? root.location.search : '');
  if (/[?&]fight179=0/.test(Q) || /[?&]fight181=0/.test(Q)) return;
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=([\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }
  function hasQ(k) { return new RegExp('[?&]' + k + '=').test(Q); }

  if (!hasQ('fightn')) B.FT.n = 2;
  if (!hasQ('fightp')) B.FT.chance = 0.5;

  var escTaps = Math.max(1, Math.round(qn('fesctaps', 3)));
  var dgWinFrac = Math.max(0.1, Math.min(0.9, qn('dgwin', 0.5)));

  var F181 = B.F181 = B.F179 = {
    on: 1, intro: 1.5, end: 3.0,
    punch: { wind: .26, busy: .50, dmg: .17 },
    dodge: { win: .50, busy: .62, counterFrac: dgWinFrac },
    miss:  { stumble: qn('fmiss', .78) },
    stun:  { dur: qn('fstun', 1.0), dmgMult: qn('fstundmg', 1.65) },
    grab:  {
      chargeStart: qn('fcharge', .33),
      chargeMax:   qn('fchargemax', .80),
      wind:        qn('fgrabwind', .62),
      counterWind: qn('fgrabwind', .62) * .74,   // faster snap (~0.46s) rewards dodge-counter timing
      chargeHitP:  .85,                          // charged lunge can whiff at edge of range; counter-grab is 1.0
      busy:        .72,
      failStumble: qn('fmiss', .78),
      punchWind:   .21,
      punchBusy:   .44,
      dmgMult:     qn('fgrabdmg', 1.45),
      escStep:     1 / escTaps,
      escChance:   .35,
      escBusy:     .18,
      maxHold:     qn('fgrabmax', 5.0)
    },
    maxFight: qn('fightmax', 18), hardMax: qn('fighthard', 30),
    aiRate: [.55, 1.05], aiDodge: .38,
    aiGrab: qn('faigrab', .22),
    aiDodgeGrab: qn('faidggrab', .35)
  };
  var TR = function () { return B.TR; };
  var oStart = S.fightStart, oAct = S.fightAct, oStep = S.fightStep, oIn = S.input0, oSnap = S.snap, oOver = S.fightOver, oSimStep = S.step;

  S.fightStart = function (a, b) {
    oStart.call(this, a, b); var F = this.ft; if (!F) return;
    F.v179 = 1; F.v181 = 1; F.age = 0;
    F.mv = ['', '']; F.mt = [-9, -9]; F.sd = [0, 0]; F.hits = [0, 0]; F.why = '';
    F.gr = -1; F.grS = -1; F.grT = -9; F.escN = 0;
    F.stumbleUntil = [-9, -9]; F.stunUntil = [-9, -9];
    F.mn = [0, 0];
    F.pHeld = [0, 0]; F.pHoldT = [-9, -9];       // punch hold tracking for charge grab
    F.chg = [0, 0];                               // 0..1 normalized charge level
    F.grKind = ['', ''];                          // 'charge' | 'counter'
    F.aiChg = [0, 0];                             // AI planned charge release time
    F.ph = 'intro'; F.t = 0;
  };

  function inDodgeRecovery(F, s) {
    if (F.mv[s] !== 'dodge') return false;
    var el = F.t - F.mt[s];
    var start = F181.dodge.busy * (1 - F181.dodge.counterFrac);
    return el >= start && el <= F181.dodge.busy + .06;
  }

  function busyOf(m) {
    if (m === 'dodge') return F181.dodge.busy;
    if (m === 'grab') return F181.grab.busy;
    if (m === 'holdPunch') return F181.grab.punchBusy;
    if (m === 'esc') return F181.grab.escBusy;
    return F181.punch.busy;
  }

  function launchGrab(F, s, kind) {
    F.pHeld[s] = 0; F.pHoldT[s] = -9; F.chg[s] = 0;
    F.grKind[s] = kind || 'charge';
    F.mv[s] = 'grab'; F.mt[s] = F.t; F.n[s]++; F.done[s] = 0;
    F.k[s] = 'grab'; F.kt[s] = F.t;
  }

  S.fightAct = function (s, a, hold) {
    var F = this.ft; if (!F || !F.v181) return oAct.call(this, s, a, hold);

    // Handle PUNCH release (hold === false)
    if ((a === 'punch' || a === 'hi' || a === 'lo') && hold === false) {
      F.pHeld[s] = 0;
      if (F.ph === 'fight' && F.w < 0 && F.gr < 0 && F.mv[s] === 'charge') {
        launchGrab(F, s, 'charge');
      } else {
        F.pHoldT[s] = -9; F.chg[s] = 0;
      }
      return;
    }

    var explicitGrab = (a === 'grab');
    if (a === 'hi' || a === 'lo') a = 'punch';
    if (a === 'dh' || a === 'dl' || a === 'esc') a = 'dodge';
    if (a !== 'punch' && a !== 'dodge' && !explicitGrab) return;
    if (F.ph !== 'fight' || F.w >= 0) return;

    // Locked out while stumbling (off-balance) or stunned (dizzy)
    if (F.t < F.stumbleUntil[s] || F.t < F.stunUntil[s]) return;

    // Headlock state handling
    if (F.gr >= 0) {
      if (s === F.grS) {
        if (a !== 'punch' && !explicitGrab) return;
        if (F.mv[s] === 'holdPunch' && F.t - F.mt[s] < F181.grab.punchBusy) return;
        F.mv[s] = 'holdPunch'; F.mt[s] = F.t; F.n[s]++; F.done[s] = 0;
        F.k[s] = 'hi'; F.kt[s] = F.t;
      } else {
        if (a !== 'dodge') return;
        if (F.mv[s] === 'esc' && F.t - F.mt[s] < F181.grab.escBusy) return;
        F.mv[s] = 'esc'; F.mt[s] = F.t; F.n[s]++; F.done[s] = 1;
        F.k[s] = 'esc'; F.kt[s] = F.t;
        F.escN = Math.min(1, (F.escN || 0) + F181.grab.escStep);
        if (F.escN >= 1 - 1e-4 || (F.escN >= F181.grab.escStep * 1.9 && Math.random() < F181.grab.escChance)) {
          F.gr = -1; F.grS = -1; F.escN = 0; F.mv = ['', '']; F.done = [1, 1];
          this.fightRes('pull', s);
        } else {
          this.fightRes('stuck', s);
        }
      }
      return;
    }

    // Track hold state on PUNCH press (hold === true)
    if (a === 'punch' && hold === true) {
      F.pHeld[s] = 1;
      F.pHoldT[s] = F.t;
    }

    // Explicit grab (AI/dev)
    if (explicitGrab) {
      if (F.mv[s] && F.mv[s] !== 'miss' && F.mv[s] !== 'grabFail' && F.mv[s] !== 'stun' && F.mv[s] !== 'charge' && F.t - F.mt[s] < busyOf(F.mv[s])) return;
      launchGrab(F, s, 'charge');
      return;
    }

    // DODGE-THEN-PUNCH counter-grab: pressing PUNCH during recovery tail of Dodge clip starts grabscramble immediately!
    if (a === 'punch' && inDodgeRecovery(F, s)) {
      launchGrab(F, s, 'counter');
      return;
    }

    // If currently charging and player taps DODGE, cancel charge into dodge
    if (a === 'dodge' && F.mv[s] === 'charge') {
      F.pHeld[s] = 0; F.pHoldT[s] = -9; F.chg[s] = 0;
    } else if (F.mv[s] && F.mv[s] !== 'miss' && F.mv[s] !== 'grabFail' && F.mv[s] !== 'stun' && F.t - F.mt[s] < busyOf(F.mv[s])) {
      return;
    }

    // TAP PUNCH fires immediately on press (zero latency)
    F.mv[s] = a; F.mt[s] = F.t; F.n[s]++; F.done[s] = a === 'dodge' ? 1 : 0;
    if (a === 'punch') { F.sd[s] = 1 - F.sd[s]; F.k[s] = F.sd[s] ? 'hi' : 'lo'; } else F.k[s] = 'dh';
    F.kt[s] = F.t;
  };

  function down(me, F, s) {
    var op = s ? F.a : F.b;
    F.gr = -1; F.grS = -1; F.escN = 0;
    F.pHeld = [0, 0]; F.chg = [0, 0];
    F.w = s; F.ph = 'end'; F.t = 0; F.why = 'ko';
    me.dn[op] = F181.end + .2;
    me.koff = me.koff || TR().map(function () { return 0; });
    me.msg = 'DOWN!'; me.ev = 'fightko';
  }
  function judge(me, F) {
    var w = F.hp[0] > F.hp[1] ? 0 : F.hp[1] > F.hp[0] ? 1 : F.hits[0] >= F.hits[1] ? 0 : 1;
    F.gr = -1; F.grS = -1; F.escN = 0;
    F.pHeld = [0, 0]; F.chg = [0, 0];
    F.w = w; F.ph = 'end'; F.t = 0; F.why = 'time';
    var op = w ? F.a : F.b;
    me.dn[op] = F181.end + .2; me.msg = 'BREAK IT UP!'; me.ev = 'fightko';
  }

  S.fightStep = function (dt) {
    var F = this.ft; if (!F || !F.v181) return oStep.call(this, dt);
    var me = this; F.t += dt; F.age += dt; this.clk = (this.clk || 0) + dt;
    if (F.age > F181.hardMax) { this.fightOver(); return; }
    if (F.ph === 'intro') { if (F.t >= F181.intro) { F.ph = 'fight'; F.t = 0; F.mt = [-9, -9]; F.mv = ['', '']; this.msg = ''; } return; }
    if (F.ph === 'end') { if (F.t >= F181.end) this.fightOver(); return; }
    if (F.t >= F181.maxFight) { judge(me, F); return; }

    // Safety max hold duration
    if (F.gr >= 0 && F.t - F.grT >= F181.grab.maxHold) {
      var vic = 1 - F.grS;
      F.gr = -1; F.grS = -1; F.escN = 0; F.mv = ['', '']; F.done = [1, 1];
      me.fightRes('pull', vic);
    }

    // Hold-to-charge grab progression (for both human hold & AI charge)
    for (var s = 0; s < 2; s++) {
      if (F.gr >= 0 || F.t < F.stumbleUntil[s] || F.t < F.stunUntil[s]) {
        if (F.pHeld[s]) { F.pHeld[s] = 0; F.pHoldT[s] = -9; F.chg[s] = 0; }
        continue;
      }
      if (F.pHeld[s]) {
        var heldFor = F.t - F.pHoldT[s];
        if (heldFor >= F181.grab.chargeStart && F.mv[s] !== 'charge' && F.mv[s] !== 'grab') {
          // Enter readable coil/charge pose
          F.mv[s] = 'charge'; F.mt[s] = F.t; F.n[s]++; F.done[s] = 1;
          F.k[s] = 'charge'; F.kt[s] = F.t;
        }
        if (F.mv[s] === 'charge') {
          var span = Math.max(.05, F181.grab.chargeMax - F181.grab.chargeStart);
          F.chg[s] = Math.max(0, Math.min(1, (heldFor - F181.grab.chargeStart) / span));
          if (heldFor >= F181.grab.chargeMax) {
            // Auto-lunge at max charge!
            launchGrab(F, s, 'charge');
          }
        } else {
          F.chg[s] = Math.max(0, Math.min(0.25, heldFor / Math.max(.05, F181.grab.chargeStart) * 0.25));
        }
      } else {
        F.chg[s] = 0;
      }
    }

    // CPU fighters: normal punch, dodge, dodge-counter grab, and charged grab!
    for (s = 0; s < 2; s++) {
      var who = s ? F.b : F.a, t = this.team(who);
      if (this.ai[t] && !this.held(t)) {
        // If AI is currently charging, release at its planned charge time
        if (F.mv[s] === 'charge' && F.aiChg[s] > 0 && F.t >= F.aiChg[s]) {
          F.aiChg[s] = 0;
          this.fightAct(s, 'punch', false);
          continue;
        }
        // AI dodge-counter grab opportunity during dodge recovery
        if (F.gr < 0 && inDodgeRecovery(F, s) && F.ai[s] <= 0.25) {
          if (Math.random() < F181.aiDodgeGrab) {
            F.ai[s] = F181.aiRate[0] + Math.random() * (F181.aiRate[1] - F181.aiRate[0]);
            this.fightAct(s, 'punch', true);
            F.pHeld[s] = 0;
            continue;
          }
        }
        F.ai[s] -= dt;
        if (F.ai[s] <= 0) {
          if (F.gr >= 0) {
            F.ai[s] = s === F.grS ? (.38 + Math.random() * .35) : (.26 + Math.random() * .28);
            this.fightAct(s, s === F.grS ? 'punch' : 'dodge');
          } else {
            F.ai[s] = F181.aiRate[0] + Math.random() * (F181.aiRate[1] - F181.aiRate[0]);
            var o = 1 - s, inc = (F.mv[o] === 'punch' || F.mv[o] === 'grab' || F.mv[o] === 'charge') && !F.done[o];
            if (inc && Math.random() < F181.aiDodge * (this.diff || 1)) {
              this.fightAct(s, 'dodge');
            } else if (F.t < F.stumbleUntil[o]) {
              this.fightAct(s, 'punch');
            } else if (Math.random() < F181.aiGrab) {
              // AI charges a grab (coils visibly, then lunges!)
              F.pHeld[s] = 1; F.pHoldT[s] = F.t - F181.grab.chargeStart;
              F.mv[s] = 'charge'; F.mt[s] = F.t; F.n[s]++; F.done[s] = 1;
              F.aiChg[s] = F.t + .22 + Math.random() * .28;
            } else {
              this.fightAct(s, 'punch');
            }
          }
        }
      }
    }

    // Resolve active attacks
    for (s = 0; s < 2; s++) {
      if (F.done[s]) continue;
      var m = F.mv[s], d = 1 - s;

      // 1) Headlock punch
      if (m === 'holdPunch') {
        if (F.gr < 0 || F.grS !== s) { F.done[s] = 1; continue; }
        if (F.t - F.mt[s] < F181.grab.punchWind) continue;
        F.done[s] = 1;
        var hdmg = F181.punch.dmg * F181.grab.dmgMult * (.85 + Math.random() * .3);
        F.hp[d] = Math.max(0, F.hp[d] - hdmg); F.hits[s]++;
        me.fightRes('holdHit', s);
        if (F.hp[d] <= 0) { down(me, F, s); return; }
        continue;
      }

      // 2) Grab attempt (charged lunge OR dodge-counter grab)
      if (m === 'grab') {
        var isCounter = F.grKind[s] === 'counter';
        var gWind = isCounter ? F181.grab.counterWind : F181.grab.wind;
        if (F.t - F.mt[s] < gWind) continue;
        F.done[s] = 1;
        var dDodged = F.mv[d] === 'dodge' && F.t - F.mt[d] < F181.dodge.win;
        var whiffRange = !isCounter && (Math.random() > F181.grab.chargeHitP);
        if (dDodged || whiffRange || F.gr >= 0) {
          F.mv[s] = 'grabFail'; F.mt[s] = F.t; F.mn[s]++;
          F.stumbleUntil[s] = F.t + F181.grab.failStumble;
          me.fightRes('grabFail', s);
        } else {
          F.gr = s ? F.b : F.a; F.grS = s; F.grT = F.t; F.escN = 0;
          F.stumbleUntil[d] = -9; F.stunUntil[d] = -9;
          F.pHeld = [0, 0]; F.chg = [0, 0];
          F.mv[s] = 'hold'; F.mv[d] = 'held'; F.mt[s] = F.t; F.mt[d] = F.t;
          F.done[s] = 1; F.done[d] = 1;
          me.fightRes(isCounter ? 'counterGrab' : 'grab', s);
        }
        continue;
      }

      // 3) Standard punch
      if (m === 'punch') {
        if (F.t - F.mt[s] < F181.punch.wind) continue;
        F.done[s] = 1;
        var dodging = F.mv[d] === 'dodge' && F.t - F.mt[d] < F181.dodge.win;
        if (dodging) {
          F.mv[s] = 'miss'; F.mt[s] = F.t; F.mn[s]++;
          F.pHeld[s] = 0; F.pHoldT[s] = -9; F.chg[s] = 0;
          F.stumbleUntil[s] = F.t + F181.miss.stumble;
          me.fightRes('miss', s);
          continue;
        }
        var offBal = F.t < F.stumbleUntil[d];
        var dmg = F181.punch.dmg * (offBal ? F181.stun.dmgMult : 1) * (.85 + Math.random() * .3);
        F.hp[d] = Math.max(0, F.hp[d] - dmg); F.hits[s]++;
        if (offBal) {
          F.stumbleUntil[d] = -9;
          F.stunUntil[d] = F.t + F181.stun.dur;
          F.pHeld[d] = 0; F.chg[d] = 0;
          F.mv[d] = 'stun'; F.mt[d] = F.t; F.done[d] = 1;
          me.fightRes('stun', s);
        } else {
          me.fightRes(F.sd[s] ? 'hitH' : 'hitL', s);
        }
        if (F.hp[d] <= 0) { down(me, F, s); return; }
      }
    }
  };

  S.input0 = function (team, m, hand, allow) {
    if (this.ft && this.ft.v181 && m && m.t === 'fight') {
      var s = this.fighter(team);
      if (s >= 0) this.fightAct(s, m.a, m.h);
      return;
    }
    return oIn.call(this, team, m, hand, allow);
  };
  S.fightOver = function () { var F = this.ft; oOver.call(this); if (F && F.v181) { this.msg = 'FACE OFF'; } };
  S.step = function (dt) {
    var F = this.ft;
    if (F && F.v181) {
      if (!isFinite(F.age) || !isFinite(F.t) || (F.ph !== 'intro' && F.ph !== 'fight' && F.ph !== 'end')) {
        try { this.fightOver(); } catch (e) { this.ft = null; }
        F181.rescued = (F181.rescued || 0) + 1;
        return;
      }
      this.ev = '';
      this.fightStep(dt);
      return;
    }
    return oSimStep.call(this, dt);
  };
  S.snap = function () {
    var o = oSnap.call(this), F = this.ft;
    o.fq183 = this.ftQ ? 1 : 0;
    if (F && F.v181 && o.ft) {
      var r2 = function (x) { return Math.round(x * 100) / 100; };
      o.ft.v179 = 1; o.ft.v181 = 1;
      o.ft.mv = F.mv.slice(); o.ft.mt = F.mt.map(r2); o.ft.sd = F.sd.slice();
      o.ft.age = r2(F.age); o.ft.why = F.why; o.ft.hits = F.hits.slice();
      o.ft.gr = F.gr; o.ft.grS = F.grS; o.ft.escN = r2(F.escN || 0);
      o.ft.stumbleUntil = F.stumbleUntil.map(r2);
      o.ft.stunUntil = F.stunUntil.map(r2);
      o.ft.mn = F.mn.slice();
      o.ft.chg = F.chg.map(r2);
      o.ft.pHeld = F.pHeld.slice();
      o.ft.grKind = F.grKind.slice();
      o.ft.dgWin = [inDodgeRecovery(F, 0) ? 1 : 0, inDodgeRecovery(F, 1) ? 1 : 0];
    }
    return o;
  };
})(window);
