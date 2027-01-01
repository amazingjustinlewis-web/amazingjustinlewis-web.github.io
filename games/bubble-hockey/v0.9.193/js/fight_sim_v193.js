/* v0.9.184 tuning: ?fbeat=0.25 ?faireact=0.35 ?faidodge=0.228 ?faitell=0.15
   ?faigrab=0.12 ?faidggrab=0.15 ?fchain=0.9 ?fflurrygap=0.45 ?fflurry=3
   ?faidodgereact=0.12 ?faipace=1.2 ?faiflurry=0.25 ?fescfill=0.10 ?fescdrain=0.25.
   One input is buffered during a punch or a recovery beat. */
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
  var KO186 = !/[?&]fko=0(?:&|#|$)/.test(Q);
  // v0.9.187: mutual lunge-grab -> both sail past, swap sides, play GrabWhiffConfused. ?fwhiff=0 restores v0.9.186.
  var WHIFF187 = !/[?&]fwhiff=0(?:&|#|$)/.test(Q);
  var WHIFF_FPS = 24, WHIFF_FRAMES = 40;
  var WHIFF_DUR = (WHIFF_FRAMES - 1) / WHIFF_FPS;          // 1.625 s
  var WHIFF_FREE = (qn('fwhifffree', 21) - 1) / WHIFF_FPS;  // frame 21: inputs may interrupt
  function hasQ(k) { return new RegExp('[?&]' + k + '=').test(Q); }

  if (!hasQ('fightn')) B.FT.n = 2;
  if (!hasQ('fightp')) B.FT.chance = 0.5;

  var dgWinFrac = Math.max(0.1, Math.min(0.9, qn('dgwin', 0.5)));

  var F181 = B.F181 = B.F179 = {
    on: 1, intro: 1.5, end: 3.0,
    punch: { wind: .26, busy: .50, dmg: .17,
      // Authored clip duration / playback rate; updated when the view loads the clips.
      rawR: 20 / 24, rawL: 20 / 24, playR: (20 / 24) / 1.5, playL: (20 / 24) / 1.6 },
    chain: Math.max(.1, qn('fchain', .9)),
    flurryGap: qn('fflurrygap', .45),
    flurry: Math.max(1, Math.round(qn('fflurry', 3))),
    aiFlurry: Math.min(1, qn('faiflurry', qn('faichain', .25))),
    aiPace: qn('faipace', 1.2),
    aiDodgeReact: qn('faidodgereact', .12),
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
      punchBusy:   .58,                          // headlock shot spacing; clip plays in about 0.36 s
      dmgMult:     qn('fgrabdmg', 1.45),
      escStep:     qn('fescfill', .10),
      escDrain:    qn('fescdrain', .25),
      escBusy:     .18,
      maxHold:     qn('fgrabmax', 8.0)
    },
    maxFight: qn('fightmax', 36), hardMax: qn('fighthard', 60),   // v0.9.185: doubled from 18 / 30
    tough: Math.max(.1, qn('ftough', 2)),   // v0.9.185: fighter toughness; all fight damage is divided by this (2 = fights last ~2x)
    beat: qn('fbeat', .25), aiReact: qn('faireact', .35), aiTell: qn('faitell', .15),
    aiRate: [.55, 1.05], aiDodge: Math.min(1, qn('faidodge', .228)),
    aiGrab: qn('faigrab', .12),
    aiDodgeGrab: qn('faidggrab', .15)
  };
  // v0.9.190 exhaustion meter (?fstam=0 disables). Stamina s in 0..1.
  // Curve: mult = 1 - (1 - min) * (1 - s) ^ STAM_EXP  -> stays near full in the upper part, drops harder near empty.
  var STAM190 = !/[?&]fstam=0(?:&|#|$)/.test(Q);
  var STAM_EXP = 2.5;          // curve exponent
  var STAM_SPEED_MIN = 0.65;   // v0.9.193: punch / lunge speed multiplier when fully drained (was 0.85)
  var STAM_POWER_MIN = 0.5;    // punch damage multiplier when fully drained
  var STAM_PUNCH = 0.15;       // stamina spent per punch
  var STAM_WHIFF_MULT = 1.75;  // a whiff (dodged punch / miss) costs this many punches
  var STAM_GRAB = 0.15;        // stamina spent per lunge grab
  var STAM_HOLD = 0.075;       // stamina spent per headlock shot
  var STAM_REFILL = 2.5;       // seconds to refill from empty while not punching
  var STAM_DODGE_BONUS = 1.3;  // refill rate multiplier while dodging
  var STAM_STUMBLE_UNDER = 0.25;
  var STAM_STUMBLE_PLAY = (26 / 24) / 1.2;   // let the punch-into-stumble play through most of its clip
  B.STAM190 = { on: STAM190, exp: STAM_EXP, speedMin: STAM_SPEED_MIN, powerMin: STAM_POWER_MIN };
  function stamCurve(sv, mn) { sv = Math.max(0, Math.min(1, sv == null ? 1 : sv)); return 1 - (1 - mn) * Math.pow(1 - sv, STAM_EXP); }
  function stamSpeed(F, s) { return (!STAM190 || !F || !F.stam) ? 1 : stamCurve(F.stam[s], STAM_SPEED_MIN); }
  function stamPower(F, s) { return (!STAM190 || !F || !F.stam) ? 1 : stamCurve(F.stam[s], STAM_POWER_MIN); }
  function stamUse(F, s, amt) { if (!STAM190 || !F.stam) return; F.stam[s] = Math.max(0, F.stam[s] - amt); }

  /* ===================== FIGHT_TUNING_V191 =====================
     One block for hit strength, reach and fight haptics (haptics read the HAP_* values from here).
     ?fstr=0   -> hit strength off (damage exactly like v0.9.190)
     ?freach=0 -> punch reach check off (punches land at any distance, like v0.9.190)
     ?fhapfight=0 -> no fight haptics (puck-touch buzz unchanged)
     Strength = attacker output x defender vulnerability.
       attacker output: existing stamina power curve (STAM_POWER_MIN/STAM_EXP) x health factor
       defender vulnerability: rises as the defender gets hurt and as he gets gassed
     Curves are "flat in the middle": f(x) = x^EDGE_EXP stays near 0 until x passes ~0.5, then climbs,
     so ordinary mid-fight hits feel like v0.9.190 and the extremes (fresh vs spent) stand out. */
  var FIGHT_TUNING_V191 = {
    STR_ON: !/[?&]fstr=0(?:&|#|$)/.test(Q),
    EDGE_EXP: 2.2,             // flat-middle exponent for health / defender curves
    ATT_HP_DROP: 0.15,         // hurt attacker loses up to 15% output
    DEF_HURT_GAIN: 0.30,       // hurt defender takes up to +30%
    DEF_GASSED_GAIN: 0.18,     // gassed defender takes up to +18%
    STR_MIN: 0.35, STR_MAX: 1.6,
    // reach: fighters stand ~0.066 apart at rest; a full dash-back opens ~0.22
    REACH_ON: !/[?&]freach=0(?:&|#|$)/.test(Q),
    PUNCH_REACH: 0.118,        // punch connects only if the fighters are within this distance
    // slide sizes follow strength (view reads these)
    SLIDE_STR: 0.6,            // 0 = slides ignore strength, 1 = slide fully proportional to strength
    // haptics (pad only, Android vibrate)
    HAP_FIGHT_SCALE: 1,        // fight haptics default scale (independent of the puck-touch 0.5)
    HAP_ON: !/[?&]fhapfight=0(?:&|#|$)/.test(Q),
    HAP_LAND_MIN_MS: 9,        // landing: tiny tick
    HAP_LAND_MAX_MS: 30,       // landing: sharp snap
    HAP_LAND_GAMMA: 1.3,       // >1 keeps weak landed hits as ticks
    HAP_TAKE_MIN_MS: 60,       // taking: short rumble
    HAP_TAKE_MAX_MS: 380,      // taking: long rattle
    HAP_TAKE_PULSES_MIN: 2, HAP_TAKE_PULSES_MAX: 5,
    HAP_TAKE_W_HIT: 0.45,      // felt taken = weighted mix of hit strength,
    HAP_TAKE_W_DMG: 0.35,      //   accumulated damage (1 - receiver health),
    HAP_TAKE_W_EXH: 0.20,      //   receiver exhaustion (1 - receiver stamina)
    HAP_TAKE_GAMMA: 0.9
  };
  B.FIGHT_TUNING_V191 = FIGHT_TUNING_V191;
  function edge191(x) { x = Math.max(0, Math.min(1, x == null ? 0 : x)); return Math.pow(x, FIGHT_TUNING_V191.EDGE_EXP); }
  function hitStrength191(F, s) {
    var T = FIGHT_TUNING_V191, d = 1 - s;
    if (!T.STR_ON || !F) return 1;
    var aHp = F.hp ? Math.max(0, Math.min(1, F.hp[s])) : 1;
    var dHp = F.hp ? Math.max(0, Math.min(1, F.hp[d])) : 1;
    var dSt = F.stam ? Math.max(0, Math.min(1, F.stam[d])) : 1;
    var att = stamPower(F, s) * (1 - T.ATT_HP_DROP * edge191(1 - aHp));
    var def = (1 + T.DEF_HURT_GAIN * edge191(1 - dHp)) * (1 + T.DEF_GASSED_GAIN * edge191(1 - dSt));
    return Math.max(T.STR_MIN, Math.min(T.STR_MAX, att * def));
  }
  B.FIGHT_TUNING_V191.strength = hitStrength191;
  // Distance between the two fighters as drawn (includes slides, scoots and dash-backs).
  function fightGap191(me, F) {
    try {
      var vs = [root.BHT && root.BHT.R3, root.BHP && root.BHP.R3, me && me.view];
      for (var i = 0; i < vs.length; i++) {
        var v = vs[i]; if (!v || !v.pl || !v.ftC) continue;
        var a = v.pl[F.a], b = v.pl[F.b]; if (!a || !b) continue;
        return Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
      }
    } catch (e) {}
    return null;
  }
  function outOfReach191(me, F) {
    var T = FIGHT_TUNING_V191; if (!T.REACH_ON) return false;
    var g = fightGap191(me, F); if (g == null) return false;
    F.gap191 = g;
    return g > T.PUNCH_REACH;
  }
  B.STAM190.speed = stamSpeed; B.STAM190.power = stamPower; B.STAM190.curve = stamCurve;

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
    F.tell = [0, 0]; F.buf = [null, null]; F.aiWait = [0, 0];
    F.flurry = [0, 0]; F.lastPunch = [-9, -9]; F.punchInput = [-9, -9];
    F.recStart = [0, 0]; F.aiCombo = [0, 0]; F.whiff = [0, 0];
    F.holdShots = 0; F.holdQueue = false; F.headKO = 0; F.releaseN = 0;
    F.aiSeen = [-1, -1]; F.aiCounter = [-1, -1]; F.aiNextPunch = [0, 0];
    F.ph = 'intro'; F.t = 0;
    if (INTRO188 && F.v181) F.intro188 = 1;
    F.swap187 = 0; F.whiffN187 = 0; F.whiffFrom187 = 0; F.whiffPassT = -9;
    F.scootTap188 = [-9, -9]; F.scootSeq188 = [0, 0]; F.scootLvl188 = [0, 0];
    F.stam = [1, 1]; F.stamN = F.n ? F.n.slice() : [0, 0]; F.stamRn = F.rn; F.stamSpd = [1, 1];
    F.exh193 = [-1, -1]; F.exhN193 = [0, 0];
  };

  function whiffLocked(F, s) {
    return WHIFF187 && F.mv[s] === 'whiffTurn' && F.t - F.mt[s] < WHIFF_FREE - 1e-9;
  }
  function startMutualWhiff(me, F) {
    F.whiffFrom187 = F.swap187 || 0;
    F.swap187 = F.swap187 ? 0 : 1;
    F.whiffN187 = (F.whiffN187 || 0) + 1;
    F.whiffPassT = F.t;
    for (var q = 0; q < 2; q++) {
      F.mv[q] = 'whiffTurn'; F.mt[q] = F.t; F.done[q] = 1; F.mn[q]++;
      F.n[q]++; F.k[q] = 'whiffTurn'; F.kt[q] = F.t;
      F.pHeld[q] = 0; F.pHoldT[q] = -9; F.chg[q] = 0; F.aiChg[q] = 0;
      F.stumbleUntil[q] = -9; F.recStart[q] = -9;
      F.buf[q] = null;
      F.ai[q] = WHIFF_FREE + .15 + Math.random() * .5;
    }
    F.flurry = [0, 0]; F.aiCombo = [0, 0];
    me.fightRes('whiffPass', 0);
  }

  function isAI(me, F, s) {
    var tm = me.team(s ? F.b : F.a);
    return !!(me.ai[tm] && !me.held(tm));
  }
  function tellOf(F, s) { return F.tell ? (F.tell[s] || 0) : 0; }
  function resetFlurry(F, s) {
    if (!F.flurry) return;
    F.flurry[s] = 0; F.aiCombo[s] = 0;
  }
  function moveBusy(F, s) {
    if (F.mv[s] === 'punch') {
      var len = F.sd[s] ? F181.punch.playR : F181.punch.playL;
      // Always let the current punch resolve before the next action starts.
      var sp190 = (STAM190 && F.stamSpd && F.stamSpd[s]) || 1;
      var busy193 = len * F181.chain;
      if (F.exh193 && F.exh193[s] >= 0) busy193 = Math.max(busy193, STAM_STUMBLE_PLAY);
      return (Math.max(busy193, F181.punch.wind + .001) + tellOf(F, s)) / sp190;
    }
    return busyOf(F.mv[s]);
  }
  // Recovery only after dodge, an earned stumble, stun, being hit, or a failed grab.
  function inBeat(F, s) {
    if (!F || F181.beat <= 0 || F.gr >= 0) return false;
    var m = F.mv[s], a;
    if (m === 'dodge') a = F.mt[s] + F181.dodge.busy;
    else if (m === 'miss' || m === 'grabFail' || m === 'stun' || m === 'hit') a = F.recStart ? F.recStart[s] : Infinity;
    else return false;
    return F.t >= a - 1e-9 && F.t < a + F181.beat - 1e-9;
  }
  function punching(F, s) {
    return F.gr < 0 && F.mv[s] === 'punch' && (!F.done[s] || F.t - F.mt[s] < moveBusy(F, s) - 1e-9);
  }
  F181.inBeat = inBeat;
  F181.open = function (F, s) {
    if (!F || !F.v181 || F.ph !== 'fight' || F.gr >= 0) return false;
    var o = 1 - s;
    if (F.mv[o] === 'dodge' && F.t - F.mt[o] < F181.dodge.win) return false;
    var whiff = F.whiff && F.whiff[o] && F.mv[o] === 'punch' && F.t - F.mt[o] < moveBusy(F, o) + F181.beat;
    return inBeat(F, o) || !!whiff || (F.stumbleUntil && F.t < F.stumbleUntil[o]) || false;
  };
  function playerWaiting(me, F, s) {
    var o = 1 - s;
    if (isAI(me, F, o) || F181.aiReact <= 0) return false;
    return F.mt[o] >= 0 && !!F.mv[o] && F.t - F.mt[o] < F181.aiReact - 1e-9;
  };

  function inDodgeRecovery(F, s) {
    if (F.mv[s] !== 'dodge') return false;
    var el = F.t - F.mt[s];
    var start = F181.dodge.busy * (1 - F181.dodge.counterFrac);
    return el >= start && (F181.beat > 0 ? el < F181.dodge.busy : el <= F181.dodge.busy + .06);
  }

  function busyOf(m) {
    if (m === 'dodge') return F181.dodge.busy;
    if (m === 'grab') return F181.grab.busy;
    if (m === 'holdPunch') return F181.grab.punchBusy;
    if (m === 'esc') return F181.grab.escBusy;
    if (m === 'whiffTurn') return WHIFF_FREE;
    return F181.punch.busy;
  }

  function launchGrab(F, s, kind) {
    resetFlurry(F, s);
    F.pHeld[s] = 0; F.pHoldT[s] = -9; F.chg[s] = 0;
    F.grKind[s] = kind || 'charge';
    F.mv[s] = 'grab'; F.mt[s] = F.t; F.n[s]++; F.done[s] = 0;
    if (STAM190 && F.stam) { F.stamSpd = F.stamSpd || [1, 1]; F.stamSpd[s] = stamSpeed(F, s); stamUse(F, s, STAM_GRAB); }
    F.k[s] = 'grab'; F.kt[s] = F.t;
  }

  function releaseHold(me, F, by, result) {
    F.gr = -1; F.grS = -1; F.escN = 0;
    F.mv = ['', '']; F.done = [1, 1];
    F.buf = [null, null]; F.holdQueue = false;
    F.pHeld = [0, 0]; F.pHoldT = [-9, -9]; F.chg = [0, 0]; F.aiChg = [0, 0];
    F.flurry = [0, 0]; F.aiCombo = [0, 0]; F.whiff = [0, 0];
    F.releaseN++;
    // Both fighters settle into stance; no leftover input becomes an attack.
    for (var q = 0; q < 2; q++) {
      F.ai[q] = F181.aiRate[0] + Math.random() * (F181.aiRate[1] - F181.aiRate[0]);
    }
    me.fightRes(result, by);
  }
  function activeFlurry(F, s, at) {
    if (!F.flurry[s] || F.mv[s] !== 'punch') return false;
    return at - F.punchInput[s] < F181.flurryGap - 1e-9 || at - F.lastPunch[s] < F181.flurryGap - 1e-9;
  }

  // v0.9.188 dodge scoot: a fast extra Dodge tap (within 0.35 s of the previous dodge tap, during or just
  // after the dodge) adds a scoot. ?fscoot=0 disables.
  var INTRO188 = !/[?&]fintro=0(?:&|#|$)/.test(Q);
  var INTRO188_LEN = 2.8;
  var SCOOT188 = !/[?&]fscoot=0(?:&|#|$)/.test(Q);
  function scootTap188(F, s) {
    if (!SCOOT188 || F.ph !== 'fight' || F.w >= 0 || F.gr >= 0) return;
    F.scootTap188 = F.scootTap188 || [-9, -9]; F.scootSeq188 = F.scootSeq188 || [0, 0]; F.scootLvl188 = F.scootLvl188 || [0, 0];
    var prev = F.scootTap188[s];
    var inDodge = F.mv[s] === 'dodge' || (F.recStart && F.t - F.recStart[s] < 0.6);
    if (F.t - prev <= 0.35 && inDodge && F.scootLvl188[s] < 3 && F.scootLvl188[s] >= 1) {
      F.scootLvl188[s]++;
      F.scootSeq188[s]++;
    } else if (F.mv[s] !== 'dodge') {
      F.scootLvl188[s] = 1;
    } else {
      F.scootLvl188[s] = Math.max(1, F.scootLvl188[s] || 1);
    }
    F.scootTap188[s] = F.t;
  }

  S.fightAct = function (s, a, hold) {
    var F = this.ft; if (!F || !F.v181) return oAct.call(this, s, a, hold);
    if (a === 'dodge' || a === 'dh' || a === 'dl') { try { scootTap188(F, s); } catch (e) {} }

    // Handle PUNCH release (hold === false)
    if ((a === 'punch' || a === 'hi' || a === 'lo') && hold === false) {
      if (F.buf && F.buf[s] && F.buf[s].a === 'punch') { F.buf[s].held = false; }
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
    if (whiffLocked(F, s)) return;

    // One buffered input during a punch or recovery. Repeated mashing keeps every
    // chain point filled without building a backlog after the player stops.
    if (inBeat(F, s) || punching(F, s)) {
      if (!isAI(this, F, s) || (a === 'punch' && !explicitGrab && F.mv[s] === 'punch')) {
        var oldBuf = F.buf[s];
        var continued = false;
        if (a === 'punch') {
          continued = activeFlurry(F, s, F.t) ||
            (F.mv[s] === 'punch' && F.flurry[s] > 0 && punching(F, s));
          // A repeated tap retains the timing of the first buffered tap.
          F.punchInput[s] = F.t;
        }
        if (oldBuf && oldBuf.a === 'punch' && a === 'punch') {
          oldBuf.held = hold === true;
        } else {
          if (a !== 'punch') { F.pHeld[s] = 0; F.pHoldT[s] = -9; F.chg[s] = 0; }
          F.buf[s] = { a: explicitGrab ? 'grab' : a, held: a === 'punch' && hold === true,
            flurry: continued, chain: F.mv[s] === 'punch' };
        }
      }
      return;
    }
    if (F.gr >= 0 && F.buf) F.buf[s] = null;

    // AI may not bypass its reaction delay by directly countering a recent player action.
    // Headlock state handling
    if (F.gr >= 0) {
      if (s === F.grS) {
        if (a !== 'punch' && !explicitGrab) return;
        if (F.mv[s] === 'holdPunch' && F.t - F.mt[s] < F181.grab.punchBusy - 1e-9) {
          if (!isAI(this, F, s)) F.holdQueue = true;
          return;
        }
        F.mv[s] = 'holdPunch'; F.mt[s] = F.t; F.n[s]++; F.done[s] = 0;
        F.k[s] = 'hi'; F.kt[s] = F.t;
      } else {
        if (a !== 'dodge') return;
        F.escN = Math.min(1, (F.escN || 0) + F181.grab.escStep);
        if (F.escN >= 1 - 1e-9) {
          releaseHold(this, F, s, 'pull');
        } else {
          // Avoid replaying a new struggle animation on every rapid tap.
          if (F.mv[s] !== 'esc' || F.t - F.mt[s] >= F181.grab.escBusy) {
            F.mv[s] = 'esc'; F.mt[s] = F.t; F.n[s]++; F.done[s] = 1;
            F.k[s] = 'esc'; F.kt[s] = F.t;
          }
        }
      }
      return;
    }

    if (a === 'punch' && !explicitGrab && isAI(this, F, s) && !(F.firing && F.firing[s] && F.firing[s].aiFlurry) && !inDodgeRecovery(F, s)) {
      if (F181.aiPace > 0 && F.t < F.aiNextPunch[s] - 1e-9) return;
    }

    // Track hold state on PUNCH press (hold === true)
    if (a === 'punch' && hold === true) {
      F.pHeld[s] = 1;
      F.pHoldT[s] = F.t;
    }

    // Explicit grab (AI/dev)
    if (explicitGrab) {
      if (F.mv[s] && F.mv[s] !== 'miss' && F.mv[s] !== 'grabFail' && F.mv[s] !== 'stun' && F.mv[s] !== 'charge' && F.t - F.mt[s] < moveBusy(F, s)) return;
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
    } else if (F.mv[s] && F.mv[s] !== 'miss' && F.mv[s] !== 'grabFail' && F.mv[s] !== 'stun' && F.mv[s] !== 'hit' && F.t - F.mt[s] < moveBusy(F, s)) {
      return;
    }

    // TAP PUNCH fires immediately on press (zero latency)
    var fired = F.firing ? F.firing[s] : null;
    var startAt = F.t;
    if (a === 'punch') {
      var chain = fired && fired.chain && F.mv[s] === 'punch';
      var continued = fired ? (fired.flurry || F.t - F.lastPunch[s] < F181.flurryGap - 1e-9)
                            : activeFlurry(F, s, F.t);
      continued = continued && F.mv[s] === 'punch';
      F.flurry[s] = continued ? F.flurry[s] + 1 : 1;
      if (chain && F.done[s]) {
        var scheduled = F.mt[s] + moveBusy(F, s);
        // Preserve cadence across frame boundaries instead of accumulating rounding.
        if (scheduled <= F.t + 1e-9 && F.t - scheduled <= (F.lastDt || 1 / 60) + 1e-6) startAt = scheduled;
      }
      if (isAI(this, F, s)) {
        // Separate paced punches do not accumulate into a flurry.
        if (!(fired && fired.aiFlurry)) F.flurry[s] = 1;
        var aiGap = F181.aiPace * (.875 + Math.random() * .25);
        F.aiNextPunch[s] = startAt + aiGap;
      }
      F.lastPunch[s] = startAt;
      if (!fired) F.punchInput[s] = F.t;
    } else resetFlurry(F, s);
    F.whiff[s] = 0;
    F.tell[s] = a === 'punch' && isAI(this, F, s) ? F181.aiTell : 0;
    F.mv[s] = a; F.mt[s] = startAt; F.n[s]++; F.done[s] = a === 'dodge' ? 1 : 0;
    F.exh193 = F.exh193 || [-1, -1]; F.exhN193 = F.exhN193 || [0, 0];
    F.exh193[s] = -1;
    if (STAM190 && F.stam && a === 'punch') {
      F.stamSpd = F.stamSpd || [1, 1]; F.stamSpd[s] = stamSpeed(F, s);
      // v0.9.193: below 25% stamina every punch is a stumble; left, right, left, right.
      if (F.stam[s] < STAM_STUMBLE_UNDER) { F.exh193[s] = F.exhN193[s] % 2; F.exhN193[s]++; }
      stamUse(F, s, STAM_PUNCH);
    }
    if (a === 'punch') {
      F.sd[s] = F.exh193[s] >= 0 ? F.exh193[s] : 1 - F.sd[s];
      F.k[s] = F.sd[s] ? 'hi' : 'lo';
    } else F.k[s] = 'dh';
    F.kt[s] = F.t;
  };

  function down(me, F, s) {
    var op = s ? F.a : F.b;
    F.headKO = F.gr >= 0 ? 1 : 0;
    F.buf = [null, null]; F.holdQueue = false;
    F.gr = -1; F.grS = -1; F.escN = 0;
    F.pHeld = [0, 0]; F.chg = [0, 0];
    F.w = s; F.ph = 'end'; F.t = 0; F.why = 'ko';
    me.dn[op] = (KO186 ? 3.0 : F181.end) + .2;
    if (KO186) {
      if (me.ko && me.ko[op]) me.ko[op] = [0, 0];
      F.ko186 = 1;
    }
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
    var me = this; F.t += dt; F.age += dt; F.lastDt = dt; this.clk = (this.clk || 0) + dt;
    if (STAM190) {
      if (!F.stam) { F.stam = [1, 1]; F.stamSpd = [1, 1]; }
      for (var stq = 0; stq < 2; stq++) {
        var punchingNow = F.ph === 'fight' && F.gr < 0 && (F.mv[stq] === 'punch' || F.mv[stq] === 'grab' || F.mv[stq] === 'charge');
        if (!punchingNow) {
          var rate190 = 1 / STAM_REFILL;
          if (F.mv[stq] === 'dodge' && F.t - F.mt[stq] < F181.dodge.busy) rate190 *= STAM_DODGE_BONUS;
          F.stam[stq] = Math.min(1, F.stam[stq] + rate190 * dt);
        }
      }
    }
    if (F.age > F181.hardMax && !(F.ko186 && F.ph === 'end' && F.why === 'ko')) { this.fightOver(); return; }
    if (F.ph === 'intro') { if (F.t >= (INTRO188 && F.v181 ? INTRO188_LEN : F181.intro)) { F.buf = [null, null]; F.tell = [0, 0]; F.ph = 'fight'; F.t = 0; F.mt = [-9, -9]; F.mv = ['', '']; this.msg = ''; } return; }
    if (F.ph === 'end') { if (F.t >= (F.ko186 ? 3.0 : F181.end)) this.fightOver(); return; }
    // Let an active headlock finish by escape, KO, or its own safety timeout.
    if (F.t >= F181.maxFight && F.gr < 0) { judge(me, F); return; }

    // Escape meter drains continuously and never goes below zero.
    if (F.gr >= 0) F.escN = Math.max(0, (F.escN || 0) - F181.grab.escDrain * dt);

    // Safety max hold duration
    if (F.gr >= 0 && F.t - F.grT >= F181.grab.maxHold - 1e-9) {
      releaseHold(me, F, 1 - F.grS, 'holdBreak');
    }
    if (F.gr >= 0 && F.holdQueue) {
      var holder = F.grS;
      if (F.mv[holder] !== 'holdPunch' || F.t - F.mt[holder] >= F181.grab.punchBusy - 1e-9) {
        F.holdQueue = false;
        this.fightAct(holder, 'punch');
      }
    }

    // Fire the single buffered input at the chain point or when recovery ends.
    for (var bi = 0; bi < 2; bi++) {
      var bf = F.buf && F.buf[bi]; if (!bf) continue;
      if (F.gr >= 0 || F.t < F.stumbleUntil[bi] || F.t < F.stunUntil[bi]) { F.buf[bi] = null; continue; }
      if (inBeat(F, bi) || punching(F, bi) || whiffLocked(F, bi)) continue;
      F.buf[bi] = null;
      F.firing = F.firing || [null, null];
      F.firing[bi] = bf;
      try {
        this.fightAct(bi, bf.a, bf.a === 'punch' ? (bf.held ? true : undefined) : bf.a === 'dodge' ? true : undefined);
      } finally { F.firing[bi] = null; }
    }

    // AI follow-up punches use the same cadence, flurry and stumble rules.
    for (var qi = 0; qi < 2; qi++) {
      if (!F.aiCombo[qi] || !isAI(this, F, qi)) continue;
      if (F.gr >= 0 || F.mv[qi] !== 'punch') { F.aiCombo[qi] = 0; continue; }
      if (punching(F, qi)) continue;
      var remaining = F.aiCombo[qi] - 1;
      F.firing = F.firing || [null, null];
      F.firing[qi] = { a: 'punch', chain: true, flurry: true, held: false, aiFlurry: true };
      try { this.fightAct(qi, 'punch'); } finally { F.firing[qi] = null; }
      F.aiCombo[qi] = remaining;
      F.punchInput[qi] = F.t;
      F.ai[qi] = F181.aiPace > 0 ? Math.max(0, F.aiNextPunch[qi] - F.t) :
        F181.aiRate[0] + Math.random() * (F181.aiRate[1] - F181.aiRate[0]);
    }

    // Hold-to-charge grab progression (for both human hold & AI charge)
    for (var s = 0; s < 2; s++) {
      if (F.pHeld[s] && F.gr < 0 && inBeat(F, s)) continue;
      if (F.gr >= 0 || F.t < F.stumbleUntil[s] || F.t < F.stunUntil[s]) {
        if (F.pHeld[s]) { F.pHeld[s] = 0; F.pHoldT[s] = -9; F.chg[s] = 0; }
        continue;
      }
      if (F.pHeld[s]) {
        var heldFor = F.t - F.pHoldT[s];
        var waitingBeat = punching(F, s) || (F.mv[s] === 'dodge' && F.t - F.mt[s] < moveBusy(F, s) + F181.beat - 1e-9);
        if (heldFor >= F181.grab.chargeStart && !waitingBeat && F.mv[s] !== 'charge' && F.mv[s] !== 'grab') {
          // Enter readable coil/charge pose
          resetFlurry(F, s); F.buf[s] = null;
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
        var waiting = playerWaiting(me, F, s);
        // Dodging reacts faster than attacking. Roll once per incoming attack,
        // after the shorter dodge reaction time, when the AI is free and close
        // to its next decision. Do not wait for the slower attack reaction.
        var threatSide = 1 - s;
        var threat = F.gr < 0 && (F.mv[threatSide] === 'punch' || F.mv[threatSide] === 'grab') && !F.done[threatSide];
        if (threat && F.ai[s] - dt <= .25 && F.aiSeen[s] !== F.n[threatSide] &&
            F.t - F.mt[threatSide] >= F181.aiDodgeReact - 1e-9 &&
            !inBeat(F, s) && F.t >= F.stumbleUntil[s] && F.t >= F.stunUntil[s] &&
            !punching(F, s) && !F.aiCombo[s] && F.mv[s] !== 'charge' &&
            (!F.mv[s] || F.mv[s] === 'miss' || F.mv[s] === 'grabFail' || F.mv[s] === 'stun' ||
             F.mv[s] === 'hit' || F.t - F.mt[s] >= moveBusy(F, s))) {
          F.aiSeen[s] = F.n[threatSide];
          if (Math.random() < F181.aiDodge * (this.diff || 1)) {
            var dodgeBefore = F.n[s];
            this.fightAct(s, 'dodge');
            if (F.n[s] !== dodgeBefore) {
              F.ai[s] = F181.aiRate[0] + Math.random() * (F181.aiRate[1] - F181.aiRate[0]);
              continue;
            }
          }
        }
        // One counter-grab roll per dodge, so ?faidggrab is the actual chance per dodge.
        if (F.gr < 0 && inDodgeRecovery(F, s) && F.ai[s] <= 0.25 && !waiting && F.aiCounter[s] !== F.n[s]) {
          F.aiCounter[s] = F.n[s];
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
            if (s === F.grS) {
              this.fightAct(s, 'punch');
              F.ai[s] = F181.grab.punchBusy + Math.random() * .045;
            } else {
              this.fightAct(s, 'dodge');
              // Moderate, slightly randomized 4–6 taps per second.
              F.ai[s] += 1 / (4 + Math.random() * 2);
              if (F.ai[s] < 0) F.ai[s] = 0;
            }
            continue;
          } else {
            var o = 1 - s, inc = (F.mv[o] === 'punch' || F.mv[o] === 'grab' || F.mv[o] === 'charge') && !F.done[o];
            // Wait out the recovery beat instead of consuming the AI's next decision.
            if (inBeat(F, s) || F.t < F.stumbleUntil[s] || F.t < F.stunUntil[s]) { F.ai[s] = 0; continue; }
            if (F.aiCombo[s] && punching(F, s)) {
              F.ai[s] = Math.max(0, moveBusy(F, s) - (F.t - F.mt[s]));
              continue;
            }
            // Delay decisions made in response to a player action until the reaction time has passed.
            if (waiting && inc) { F.ai[s] = 0; continue; }
            F.ai[s] = F181.aiRate[0] + Math.random() * (F181.aiRate[1] - F181.aiRate[0]);
            if (F.mv[s] === 'charge') {
              F.ai[s] = .1;
            } else if (F.mv[s] && F.mv[s] !== 'miss' && F.mv[s] !== 'grabFail' && F.mv[s] !== 'stun' && F.mv[s] !== 'hit' && F.t - F.mt[s] < moveBusy(F, s)) {
              // Still animating: give the AI another chance when that move and its beat finish.
              F.ai[s] = Math.max(0, moveBusy(F, s) - (F.t - F.mt[s])) +
                (F.mv[s] === 'dodge' ? F181.beat : 0);
            } else if (F.t >= F.stumbleUntil[o] && Math.random() < F181.aiGrab) {
              // AI charges a grab (coils visibly, then lunges!)
              resetFlurry(F, s);
              F.pHeld[s] = 1; F.pHoldT[s] = F.t - F181.grab.chargeStart;
              F.mv[s] = 'charge'; F.mt[s] = F.t; F.n[s]++; F.done[s] = 1;
              F.aiChg[s] = F.t + .22 + Math.random() * .28;
            } else if (F181.aiPace > 0 && F.t < F.aiNextPunch[s] - 1e-9) {
              F.ai[s] = Math.max(0, F.aiNextPunch[s] - F.t);
            } else {
              var beforeN = F.n[s];
              this.fightAct(s, 'punch');
              if (F.n[s] !== beforeN && F.mv[s] === 'punch') {
                // Occasional 2-4 punch flurries; the rest are paced single punches.
                if (Math.random() < F181.aiFlurry) F.aiCombo[s] = 1 + Math.min(2, Math.floor(Math.random() * 3));
                if (F181.aiPace > 0) F.ai[s] = Math.max(0, F.aiNextPunch[s] - F.t);
              }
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
        var hdmg = F181.punch.dmg * F181.grab.dmgMult * (.85 + Math.random() * .3) / F181.tough * (FIGHT_TUNING_V191.STR_ON ? hitStrength191(F, s) : stamPower(F, s));
        F.str191 = FIGHT_TUNING_V191.STR_ON ? hitStrength191(F, s) : stamPower(F, s);
        stamUse(F, s, STAM_HOLD);
        F.hp[d] = Math.max(0, F.hp[d] - hdmg); F.hits[s]++; F.holdShots++;
        me.fightRes('holdHit', s);
        if (F.hp[d] <= 0) { down(me, F, s); return; }
        continue;
      }

      // 2) Grab attempt (charged lunge OR dodge-counter grab)
      if (m === 'grab') {
        var isCounter = F.grKind[s] === 'counter';
        var gWind = (isCounter ? F181.grab.counterWind : F181.grab.wind) / ((STAM190 && F.stamSpd && F.stamSpd[s]) || 1);
        if (F.t - F.mt[s] < gWind) continue;
        F.done[s] = 1;
        var dDodged = F.mv[d] === 'dodge' && F.t - F.mt[d] < F181.dodge.win;
        var whiffRange = !isCounter && (Math.random() > F181.grab.chargeHitP);
        // v0.9.187 mutual lunge: the other fighter is lunging too (still in his grab, or his grab
        // resolved as a miss within the last 0.35 s). Both pass each other instead of grabbing.
        if (WHIFF187 && F.gr < 0 && (F.mv[d] === 'grab' ||
            (F.mv[d] === 'grabFail' && F.t - F.mt[d] < .35))) {
          startMutualWhiff(me, F);
          continue;
        }
        if (dDodged || whiffRange || F.gr >= 0) {
          F.mv[s] = 'grabFail'; F.mt[s] = F.t; F.mn[s]++;
          F.stumbleUntil[s] = F.t + F181.grab.failStumble;
          F.recStart[s] = F.stumbleUntil[s]; resetFlurry(F, s); F.buf[s] = null;
          me.fightRes('grabFail', s);
        } else {
          F.gr = s ? F.b : F.a; F.grS = s; F.grT = F.t; F.escN = 0;
          F.stumbleUntil[d] = -9; F.stunUntil[d] = -9;
          F.pHeld = [0, 0]; F.chg = [0, 0];
          F.mv[s] = 'hold'; F.mv[d] = 'held'; F.mt[s] = F.t; F.mt[d] = F.t;
          F.done[s] = 1; F.done[d] = 1;
          F.flurry = [0, 0]; F.aiCombo = [0, 0]; F.buf = [null, null]; F.whiff = [0, 0];
          F.holdShots = 0; F.holdQueue = false;
          F.ai[s] = .06 + Math.random() * .05;
          F.ai[d] = .12 + Math.random() * .10;
          me.fightRes(isCounter ? 'counterGrab' : 'grab', s);
        }
        continue;
      }

      // 3) Standard punch
      if (m === 'punch') {
        if (F.t - F.mt[s] < (F181.punch.wind + tellOf(F, s)) / ((STAM190 && F.stamSpd && F.stamSpd[s]) || 1) - 1e-9) continue;
        F.done[s] = 1;
        var dodging = F.mv[d] === 'dodge' && F.t - F.mt[d] < F181.dodge.win;
        // v0.9.191: a punch only connects within real reach (current drawn distance).
        if (!dodging && outOfReach191(me, F)) {
          F.whiff[s] = 1;
          F.rangeWhiff191 = (F.rangeWhiff191 || 0) + 1;
          me.fightRes('whiff', s);
          continue;
        }
        if (dodging) {
          if (F.flurry[s] < F181.flurry) {
            // Ordinary whiff: keep playing the normal punch and allow chaining.
            F.whiff[s] = 1;
            me.fightRes('whiff', s);
            continue;
          }
          F.mv[s] = 'miss'; F.mt[s] = F.t; F.mn[s]++;
          F.pHeld[s] = 0; F.pHoldT[s] = -9; F.chg[s] = 0;
          F.stumbleUntil[s] = F.t + F181.miss.stumble;
          F.recStart[s] = F.stumbleUntil[s];
          resetFlurry(F, s); F.buf[s] = null;
          me.fightRes('miss', s);
          continue;
        }
        var offBal = F.t < F.stumbleUntil[d];
        var dmg = F181.punch.dmg * (offBal ? F181.stun.dmgMult : 1) * (.85 + Math.random() * .3) / F181.tough * (FIGHT_TUNING_V191.STR_ON ? hitStrength191(F, s) : stamPower(F, s));
        F.str191 = FIGHT_TUNING_V191.STR_ON ? hitStrength191(F, s) : stamPower(F, s);
        F.hp[d] = Math.max(0, F.hp[d] - dmg); F.hits[s]++;
        if (offBal) {
          F.stumbleUntil[d] = -9;
          F.stunUntil[d] = F.t + F181.stun.dur;
          F.pHeld[d] = 0; F.chg[d] = 0;
          F.mv[d] = 'stun'; F.mt[d] = F.t; F.done[d] = 1;
          F.recStart[d] = F.stunUntil[d]; resetFlurry(F, d); F.buf[d] = null;
          me.fightRes('stun', s);
        } else {
          resetFlurry(F, d); F.buf[d] = null;
          F.pHeld[d] = 0; F.pHoldT[d] = -9; F.chg[d] = 0; F.aiChg[d] = 0;
          if (F181.beat > 0) {
            F.mv[d] = 'hit'; F.mt[d] = F.t; F.done[d] = 1;
            F.recStart[d] = F.t; F.whiff[d] = 0;
          }
          me.fightRes(F.sd[s] ? 'hitH' : 'hitL', s);
        }
        if (F.hp[d] <= 0) { down(me, F, s); return; }
      }
    }

    if (WHIFF187) for (s = 0; s < 2; s++) {
      if (F.mv[s] === 'whiffTurn' && F.t - F.mt[s] >= WHIFF_DUR - 1e-9) { F.mv[s] = ''; F.done[s] = 1; }
    }

    // Reset stale flurries after a pause or any non-punch state.
    for (s = 0; s < 2; s++) {
      if (!F.flurry[s]) continue;
      if (F.mv[s] !== 'punch') { resetFlurry(F, s); continue; }
      if (F.buf[s] && F.buf[s].a === 'punch' && F.buf[s].flurry) continue;
      if (F.aiCombo[s]) continue;
      var ready = F.mt[s] + moveBusy(F, s);
      var expires = Math.max(F.lastPunch[s] + F181.flurryGap, ready);
      // Keep the count through the frame on which a queued chain fires.
      if (F.t > expires + (F.lastDt || 1 / 60)) resetFlurry(F, s);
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
  // Whiffs cost extra: the punch already cost STAM_PUNCH at launch; add the rest when it resolves as a whiff/miss.
  var oRes190 = S.fightRes;
  S.fightRes = function (r, s) {
    var F = this.ft;
    if (STAM190 && F && F.v181 && F.stam && (r === 'whiff' || r === 'miss') && s >= 0 && s < 2) stamUse(F, s, STAM_PUNCH * (STAM_WHIFF_MULT - 1));
    return oRes190.apply(this, arguments);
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
      o.ft.tell = F.tell.slice();
      o.ft.flurry = F.flurry.slice();
      o.ft.holdShots = F.holdShots;
      o.ft.headKO = F.headKO;
      if (F.stam) { o.ft.stam = F.stam.map(r2); o.ft.stamSpd = (F.stamSpd || [1, 1]).map(r2); o.ft.exh193 = (F.exh193 || [-1, -1]).slice(); }
      o.ft.releaseN = F.releaseN;
      o.ft.scootSeq188 = (F.scootSeq188 || [0, 0]).slice(); o.ft.scootLvl188 = (F.scootLvl188 || [0, 0]).slice(); o.ft.swap187 = F.swap187 || 0; o.ft.str191 = F.str191 == null ? null : Math.round(F.str191 * 100) / 100; o.ft.whiffN187 = F.whiffN187 || 0; o.ft.whiffFrom187 = F.whiffFrom187 || 0;
      o.ft.beat = [inBeat(F, 0) ? 1 : 0, inBeat(F, 1) ? 1 : 0];
      o.ft.open = [F181.open(F, 0) ? 1 : 0, F181.open(F, 1) ? 1 : 0];
    }
    return o;
  };
})(window);
