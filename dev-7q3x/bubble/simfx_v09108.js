/* v0.9.103: copy of simfx_v09102.js (no behaviour change; pages stay version-matched). */
/* v0.9.102: copy of simfx_v09101.js; D-pass boost = cosine decay from x?dboost (1.4) at the catch to x1 over ?ddecay (1.0) s; centre one-timer open-side aim bias ?openbias (.55); tap shots -> sim tapShoot (random aim). */
/* v0.9.99: copy of simfx_v0995.js: tap shots may aim at / just outside the post and just above the bar (Bubble.EDGE, ?edge=0 off).
   v0.9.95 sim tricks (pure sim, no rendering; also loaded by the headless AI-vs-AI runner).
   POWER (?power=0 off):
     a) a pass from a back defenceman (D) up to the centre or a winger that the receiver shoots or one-times within PT.dWin s of catching it: x PT.dBoost speed.
     b) tap shots aim at a fixed point inside the real net mouth (no random jitter) with a lift that arrives under the crossbar;
        shots by the same team within PT.chainWin s of the previous one add +10% speed each (up to +60%), reset after a gap.
   FLICK: human flick speed -> release speed ramps exponentially: sp' = FX.ref * (sp / FX.ref)^exp, capped at FX.cap. ?flickexp=2.3 (default; v0.9.101, was 1.8); ?flickexp=1 = old linear.
   ?puckcyl=1: true short-cylinder puck (see below).
   PUCK AIR: ?puckair=1.5 (default; 1 = v0.9.94 behaviour, 2.5 = a lot). Drives the puck's EXISTING disc model (sim_v0994 v0.9.81 block: pn = face normal, pw = angular
     velocity, support() = short-cylinder ice contact, radius PR0 .0176 / half-thickness .006, rim-rolling when |nz| < .55, rendered by v0981.js).
     Adds: loose-puck deflections (a sudden turn of the velocity off bodies, blades, posts, boards) lift the puck (random contact height across
     the 1.2 cm thickness: below-centre contact pops it up) and kick its tilt/spin; the existing impact kicks are scaled by puckair.
   Collision shape now: in the ice plane a 2D circle (PR / PRnet) for posts, boards, net, bodies; height = centre z (crossbar/net checks z < NH,
     the dome uses a 3D normal); ice contact = true short cylinder (support height from the tilt, edge rolling).
   ?puckcyl=1 makes lift and edge behaviour respect the cylinder too (see CYL below). */
(function (root) {
  'use strict';
  var B = root.Bubble, S = B && B.Sim; if (!S || S.prototype._fx995) return; S.prototype._fx995 = 1;
  var Q = (typeof location !== 'undefined' && location.search) || '';
  function qn(k, d) { var m = Q.match(new RegExp('[?&]' + k + '=([\\d.]+)')); return m ? parseFloat(m[1]) : d; }
  var PT = B.PT995 = { on: !/[?&]power=0/.test(Q), dBoost: qn('dboost', 1.4), dDecay: qn('ddecay', 1.0), dWin: 1.0, openBias: qn('openbias', .55), chain: .10, chainWin: 3, chainMax: 6, tapSp: 2.8, maxSp: 4.4 };
  var FX = B.FX995 = { exp: qn('flickexp', 2.3), ref: 2.0, cap: 3.6 };
  var AIR = B.AIR995 = { k: qn('puckair', 1.5), x: 0, turn: .45, minSp: .7, lift: .55, maxVz: .7, thick: .012 };
  var TR = B.TR, GOAL = function (t) { return t ? (B.L || 2) - (B.GY || .128) : (B.GY || .128); };   // v0.9.101 FIX: was inverted vs the sim's goalOf(t) (team 0 shoots at GY, team 1 at L-GY), so a human TAP shot in the attacking half fired toward YOUR OWN net / back down the ice (the 'backwards tap')
  AIR.x = Math.max(0, (AIR.k - 1) * 2);   // extra deflection lift/kick strength: 0 at puckair=1 (v0.9.94), 1 at 1.5, 3 at 2.5
  function stat(s, k) { var st = s.stat = s.stat || {}; st[k] = (st[k] || 0) + 1; }
  // shot power: chain + D-pass connect boost, scales the velocity the release just set
  function boost(s, i) { if (!PT.on || i < 0 || !s.v) return; var t = s.team(i), clk = s.clk || 0, ch = s._ch995 = s._ch995 || [{ t: -9, n: 0 }, { t: -9, n: 0 }], c = ch[t];
    c.n = clk - c.t < PT.chainWin ? Math.min(PT.chainMax, c.n + 1) : 0; c.t = clk; var m = 1 + PT.chain * c.n;
    var dc = s._dpc995; if (dc && dc.i === i && clk - dc.t <= PT.dDecay) { var dd = Math.max(0, clk - dc.t) / Math.max(.05, PT.dDecay), dm = 1 + (PT.dBoost - 1) * .5 * (1 + Math.cos(Math.PI * Math.min(1, dd))); m *= dm; s.dBoostM = dm; s._dpc995 = null; stat(s, 'dBoost'); }   // v0.9.102: max at the catch, smooth (cosine) decay to x1 over PT.dDecay s
    if (c.n) stat(s, 'chain');
    var sp = Math.hypot(s.v[0], s.v[1]), ns = Math.min(PT.maxSp * (B.PUCKSPD995 || 1), sp * m); if (sp > 0) { s.v[0] *= ns / sp; s.v[1] *= ns / sp; } s.pw995 = m; }
  var oRel = S.prototype.release;
  S.prototype.release = function (dir, sp, to, pt) { var i = this.c, r = oRel.apply(this, arguments);
    if (i >= 0 && to != null && to >= 0 && TR[i] && TR[i].k === 'D' && TR[to] && (TR[to].k === 'C' || TR[to].k === 'W')) this._dp995 = { to: to, t: this.clk || 0 };
    return r; };
  var oCatch = S.prototype.onCatch;
  S.prototype.onCatch = function (i) { var dp = this._dp995; if (dp && dp.to === i && (this.clk || 0) - dp.t < 3) this._dpc995 = { i: i, t: this.clk || 0 }; this._dp995 = null;
    var r = oCatch.apply(this, arguments); if (this.ev === 'onetimer') { openSide(this, i); boost(this, i); } return r; };
  // v0.9.102 OPEN-SIDE AIM: a centre's one-timer aim spectrum balloons and leans toward the side of the net the goalie is furthest from (skill-based: random pull, not a guaranteed snipe). ?openbias=0 off.
  function openSide(s, i) { if (!(PT.openBias > 0) || !TR[i] || TR[i].k !== 'C' || !s.v) return; var t = s.team(i), gy = GOAL(t), vy = s.v[1]; if (Math.abs(vy) < .05) return;
    var gw = B.GW || .07, gi = -1; for (var k = 0; k < 12; k++) if (TR[k].k === 'G' && TR[k].t !== t) gi = k; if (gi < 0) return;
    var gx = s.pp(gi)[0], x0 = s.p[0] + s.v[0] * (gy - s.p[1]) / vy, gL = gx - (.5 - gw), gR = (.5 + gw) - gx, side = gR >= gL ? 1 : -1, gap = Math.max(0, side > 0 ? gR : gL), oc = side > 0 ? gx + gap * .62 : gx - gap * .62;
    var u = Math.random(), xt = x0 + (oc - x0) * PT.openBias * (.25 + .9 * u) + (Math.random() - .5) * gw * .7 * PT.openBias;   // pull 25..115% of bias toward the open-gap centre + a wider spray
    xt = Math.max(.5 - gw - .025, Math.min(.5 + gw + .025, xt)); var sp = Math.hypot(s.v[0], s.v[1]), a = Math.atan2(gy - s.p[1], xt - s.p[0]); s.v = [Math.cos(a) * sp, Math.sin(a) * sp]; s.openAim = [Math.round(x0 * 1000) / 1000, Math.round(xt * 1000) / 1000, Math.round(gx * 1000) / 1000]; stat(s, 'openAim'); }
  var oTap = S.prototype.tapShoot; if (oTap) S.prototype.tapShoot = function () { var i = this.c, r = oTap.apply(this, arguments); if (i >= 0 && this.c < 0) boost(this, i); return r; };   // v0.9.102: tap shots get the chain / decaying D-pass boost too
  var oShoot = S.prototype.shoot;
  S.prototype.shoot = function (dir, sp) { var i = this.c; if (i < 0) return;
    if (dir || !PT.on || ((this.dk || 0) > .3 && this.dz && this.dz.d)) { oShoot.apply(this, arguments); if (this.ev === 'shot') boost(this, i); return; }
    if (this.tapShoot && !(this.ai && this.ai[this.team(i)])) { this.tapShoot(); stat(this, 'tapAim'); return; }   // v0.9.102: every human tap shot = the sim's random-aim tapShoot (AI shots keep their aim)
    var t = this.team(i), cp = this.carryPos(), ln = this.lane(cp, t), gw = B.GW, pr = B.PRnet || B.PR || .0155, EG = B.EDGE && B.EDGE.on, ax = EG ? Math.max(.5 - gw * 1.15, Math.min(.5 + gw * 1.15, ln[3][0])) : Math.max(.5 - gw + pr * 1.3, Math.min(.5 + gw - pr * 1.3, ln[3][0])), gy = GOAL(t);   // v0.9.99: edge aims may sit just outside the post
    this.release([ax - cp[0], gy - cp[1]], PT.tapSp, null, [ax, gy]); this.ev = 'shot'; boost(this, i);
    var nh = (B.BOX && B.BOX.NH) || .045, d = Math.hypot(ax - this.p[0], gy - this.p[1]), v = Math.hypot(this.v[0], this.v[1]) || 1, tt = d / v, zT = nh * (this._edgeUp ? .8 + Math.random() * .5 : .45);   // v0.9.99: edge aims sometimes go just above the bar
    this.vz = Math.max(0, Math.min(.9, (zT + 1.75 * tt * tt) / Math.max(.05, tt))); this.z = 0; stat(this, 'tapAim'); };
  var oAi = S.prototype.aiCarrier;
  S.prototype.aiCarrier = function (dt) { var i = this.c, r = oAi.apply(this, arguments); if (this.ev === 'shot' && i >= 0 && this.c < 0) boost(this, i); return r; };
  var oIn = S.prototype.input0;
  S.prototype.input0 = function (team, m, hand, allow) { if (m && m.t === 'flick' && m.sp > 0 && FX.exp !== 1) { var s = FX.ref * Math.pow(m.sp / FX.ref, FX.exp); m = Object.assign({}, m, { sp: Math.min(FX.cap, s) }); } return oIn.call(this, team, m, hand, allow); };
  // ---- puck air (drives pn / pw of the existing disc model) ----
  // ?puckcyl=1, true short cylinder for lift and edges:
  //   - side hits: the rim contact normal tilts with the disc, so a tilted puck climbs off posts/boards/blades (lift ~ vn * sin(tilt)),
  //     off-centre contact height adds tilt torque;
  //   - landing tilted: the rim strikes first -> a smaller second hop, a skid kick sideways and extra spin (edgeHop);
  //   - rolling on the rim curves toward the side it leans (edge roll), until it falls flat.
  var CYL = B.CYL995 = { on: /[?&]puckcyl=1/.test(Q), edgeE: .5, rollCurve: 2.2 };
  var PR0 = B.PR0 || .0176, HH = .006, IMP = /post|bar|board|mesh|land|bump|padsave|dome/;
  function sup(n) { var a = Math.min(1, Math.abs(n ? n[2] : 1)); return HH * a + PR0 * Math.sqrt(Math.max(0, 1 - a * a)) - HH; }
  function rot(v, a) { var c = Math.cos(a), s = Math.sin(a), x = v[0]; v[0] = x * c - v[1] * s; v[1] = x * s + v[1] * c; }
  function addT(s, k, dt) { var st = s.stat = s.stat || {}; st[k] = (st[k] || 0) + dt; }
  var oStep = S.prototype.step;
  S.prototype.step = function (dt) {
    var v0 = this.v ? [this.v[0], this.v[1]] : null, c0 = this.c, z0 = this.z || 0, vz0 = this.vz || 0, ev0 = this.ev, f0 = sup(this.pn);
    var r = oStep.apply(this, arguments);
    if (!(dt > 0) || !this.v || !this.pw || !this.pn) return r;
    var w = this.pw, n = this.pn, loose = c0 < 0 && this.c < 0 && !this.pg && !this.launch && !(this.inBox >= 0);
    if (!loose) return r;
    var nz = Math.min(1, Math.abs(n[2])), tilt = Math.acos(nz), z = this.z || 0, fl = sup(n);
    // existing impact kicks (random tumble) scaled by puckair
    if (AIR.k !== 1 && this.ev && this.ev !== ev0 && IMP.test(this.ev)) { var ek = AIR.k - 1; w[0] += (Math.random() - .5) * 12 * ek; w[1] += (Math.random() - .5) * 8 * ek; w[2] += (Math.random() - .5) * 12 * ek; }
    if (AIR.x > 0 && v0) { var s0 = Math.hypot(v0[0], v0[1]), s1 = Math.hypot(this.v[0], this.v[1]);
      if (s0 > AIR.minSp && s1 > .2) { var cs = (v0[0] * this.v[0] + v0[1] * this.v[1]) / (s0 * s1), turn = Math.acos(Math.max(-1, Math.min(1, cs)));
        if (turn > AIR.turn) {
          var h = (Math.random() - .5) * AIR.thick, e = -h / (AIR.thick / 2), vn = s0 * Math.sin(Math.min(turn, 1.4)), lift;
          if (CYL.on) lift = (vn * Math.sin(tilt) * .8 + Math.max(0, e) * vn * .08) * AIR.x;
          else lift = Math.max(0, e) * vn * .25 * AIR.lift * AIR.x;
          if (lift > .02 && z < .02) { this.vz = Math.min(AIR.maxVz, Math.max(this.vz || 0, lift)); stat(this, 'airLift'); }
          // tilt torque about the horizontal axis across the new direction, plus spin from the glancing side
          var ux = this.v[0] / s1, uy = this.v[1] / s1, tq = e * turn * s0 * 9 * AIR.x * (CYL.on ? 1 + Math.sin(tilt) : 1);
          w[0] += -uy * tq; w[1] += ux * tq;
          var cr = v0[0] * this.v[1] - v0[1] * this.v[0]; w[2] += (cr > 0 ? 1 : -1) * turn * s0 * 5 * AIR.x; stat(this, 'tiltKick');
        } } }
    if (CYL.on) {
      // rim strikes first when landing tilted
      if (z0 > f0 + .001 && z <= fl + 1e-4 && vz0 < -.15 && tilt > .15) {
        this.vz = Math.min(.5, -vz0 * CYL.edgeE * Math.sin(tilt)); this.z = fl + .0005; rot(this.v, (Math.random() - .5) * tilt * .5);
        w[0] += (Math.random() - .5) * 16 * Math.sin(tilt); w[1] += (Math.random() - .5) * 16 * Math.sin(tilt); w[2] += (Math.random() - .5) * 10; stat(this, 'edgeHop'); }
      // rolling on the rim curves toward the lean
      var sp = Math.hypot(this.v[0], this.v[1]);
      if (nz < .55 && sp > .3 && z <= fl + 2e-3) { var lean = this.v[0] * n[1] - this.v[1] * n[0]; rot(this.v, (lean * n[2] > 0 ? 1 : -1) * CYL.rollCurve * dt * nz); }
    }
    if (z > fl + .003) addT(this, 'airSec', dt);
    if (tilt > .35) addT(this, 'tiltSec', dt);
    if (nz < .55 && z <= fl + 2e-3) addT(this, 'edgeSec', dt);
    return r; };
})(typeof window !== 'undefined' ? window : globalThis);
