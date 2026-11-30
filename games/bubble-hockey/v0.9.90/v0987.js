/* v0.9.87: body-check lunge past the slot end, then spring back onto the track.
   Hitting is a little easier: check reach * 1.25 (20–30%) and a slightly more
   forgiving close-speed / near-miss window, without making checks automatic.
   ?checkreach=0 keeps the v0.9.86 hit radius and window.
   ?checkreach=N sets the reach multiplier (default 1.25).
   Board-hit reaction hook is ready for an imported BoardHitFront_v02 clip;
   nothing is fetched or imported here. */
(function (root) {
  'use strict';
  var Q = (typeof location !== 'undefined' && location.search) || '';
  function qnum(k, def) {
    var m = String(Q).match(new RegExp('[?&]' + k + '=(-?[\\d.]+)'));
    if (!m) return def;
    var v = parseFloat(m[1]);
    return isNaN(v) ? def : v;
  }
  var HAS = /[?&]checkreach=/.test(Q);
  var RAW = qnum('checkreach', 1.25);
  var OLD = HAS && RAW === 0;
  var MUL = OLD ? 1 : (HAS ? Math.max(0.5, Math.min(2.5, RAW)) : 1.25);
  var OLD_REACH = 2.268;          // v0.9.81+ (R * 2.1 * 1.08)
  var REACH_N = OLD_REACH * MUL;
  var INTO_K = OLD ? 0.7 : 0.55;  // closing-speed threshold as a share of CHK.min
  var GRACE_T = OLD ? 0 : 0.1;    // seconds a near miss can still connect
  var GRACE_X = 1.12;             // extra reach during that short window
  var OV_MAX = 0.08;              // rink units past the slot end (~2.35 player radii)
  var OV_W = 14, OV_Z = 0.92;      // spring-damper back onto the track
  var CHK = { min: 0.5, hard: 1.5, kb: 0.55, down: 1.5, cd: 0.4 };
  var KD = { on: !/[?&]kd=0(?:&|$)/.test(Q), min: 0.8, p: 0.55, t0: 0.6, t1: 0.9, push: 0.35 };

  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }

  function hookSim() {
    var B = root.Bubble;
    if (!B || !B.Sim || B.Sim.prototype._z987) return false;
    var S = B.Sim.prototype;
    S._z987 = 1;
    var oChecks = S.checks, oStep = S.step, oPp = S.pp, oSnap = S.snap;
    var TR = function () { return B.TR; };
    var R = function () { return B.R; };

    S.pp = function (i) {
      var q = oPp.call(this, i), d = this._ovxy && this._ovxy[i];
      return d ? [q[0] + d[0], q[1] + d[1]] : q;
    };
    S.snap = function () {
      var o = oSnap.call(this), me = this;
      if (o && o.o && me._ovxy) {
        o.o = o.o.map(function (q, i) {
          var d = me._ovxy[i];
          return d ? [Math.round((q[0] + d[0]) * 1000) / 1000, Math.round((q[1] + d[1]) * 1000) / 1000] : q;
        });
      }
      return o;
    };

    S.checks = function (dt) {
      var pv = this.prevP && this.prevP.slice();
      oChecks.call(this, dt);
      if (OLD || !pv || !pv.length || dt <= 0) return;
      extraHits(this, dt, pv);
    };

    function extraHits(sim, dt, pv) {
      var T = TR(), r = R(), reach = r * REACH_N, P = [], i, j;
      for (i = 0; i < 12; i++) P.push(sim.pp(i));
      sim._chkNear = sim._chkNear || {};
      var near = sim._chkNear;
      for (i = 0; i < 12; i++) {
        if (!sim.fg(i) && !(sim.sn && sim.sn[i] > 0)) continue;
        var ix = (P[i][0] - pv[i][0]) / dt, iy = (P[i][1] - pv[i][1]) / dt;
        var vh = (sim.vh && sim.vh[i]) || [ix, iy];
        var vx = vh[0], vy = vh[1];
        var sp = Math.max(Math.hypot(vx, vy), Math.hypot(ix, iy));
        var minSp = CHK.min * (OLD ? 1 : 0.88);
        if (sp < minSp) continue;
        for (j = (1 - T[i].t) * 6; j < (1 - T[i].t) * 6 + 6; j++) {
          var dx = P[j][0] - P[i][0], dy = P[j][1] - P[i][1];
          var d = Math.hypot(dx, dy) || 1e-6, key = i * 12 + j;
          var into = Math.max(vx * dx / d + vy * dy / d, ix * dx / d + iy * dy / d);
          if (d < reach * 1.2 && into > 0) near[key] = sim.clk;
          if ((sim.cd[key] || 0) > sim.clk) continue;
          var inReach = d <= reach;
          var grace = GRACE_T && (sim.clk - (near[key] || -9) <= GRACE_T) && d <= reach * GRACE_X;
          if (!inReach && !grace) continue;
          if (into < CHK.min * INTO_K) continue;
          applyHit(sim, T, i, j, dx / d, dy / d, into, vx, vy);
        }
      }
    }

    function applyHit(sim, T, i, j, nx, ny, into, vx, vy) {
      var key = i * 12 + j;
      sim.cd[key] = sim.clk + CHK.cd;
      var cks = sim.stat = sim.stat || {};
      cks.chk = (cks.chk || 0) + 1;
      cks.chk987 = (cks.chk987 || 0) + 1;
      var kb = CHK.kb * (T[j].k === 'G' ? 0.5 : 1) * into;
      sim.ko = sim.ko || T.map(function () { return [0, 0]; });
      if (!sim.ko[j]) sim.ko[j] = [0, 0];
      if (!sim.ko[i]) sim.ko[i] = [0, 0];
      sim.ko[j][0] += nx * kb + vx * 0.15;
      sim.ko[j][1] += ny * kb + vy * 0.15;
      var KO = B.KO, kos = cl((into - CHK.min) / (CHK.hard - CHK.min), 0, 1);
      if (KO && KO.on && T[j].k !== 'G' && sim.dn[j] <= 0 && Math.random() < KO.p0 + (KO.p1 - KO.p0) * kos) {
        sim.koff = sim.koff || T.map(function () { return 0; });
        sim.koff[j] = 1;
        sim.dn[j] = CHK.down;
        sim.ko[j][0] += nx * KO.push * into;
        sim.ko[j][1] += ny * KO.push * into;
        if (sim.c === j) { sim.c = -1; sim.cool = j; sim.coolT = 0.4; sim.v = [nx * 1.2 + vx * 0.3, ny * 1.2 + vy * 0.3]; }
        sim.kdn = [((sim.kdn || [0])[0] + 1) % 1000, j, i];
        (sim.stat.koff = (sim.stat.koff || 0) + 1);
        sim.ev = 'bigcheck';
      } else if (KD.on && into <= CHK.hard && T[j].k !== 'G' && sim.dn[j] <= 0 && Math.random() < KD.p * cl((into - KD.min) / (CHK.hard - KD.min), 0, 1)) {
        var kt = KD.t0 + Math.random() * (KD.t1 - KD.t0);
        sim.dn[j] = kt;
        sim.kdT = sim.kdT || T.map(function () { return 0; });
        sim.kdT[j] = kt;
        sim.ko[j][0] += nx * KD.push * into;
        sim.ko[j][1] += ny * KD.push * into;
        if (sim.c === j) { sim.c = -1; sim.cool = j; sim.coolT = 0.4; sim.v = [nx * 1.0 + vx * 0.3, ny * 1.0 + vy * 0.3]; }
        sim.kdn = [((sim.kdn || [0])[0] + 1) % 1000, j, i];
        (sim.stat.kd = (sim.stat.kd || 0) + 1);
        sim.ev = 'knockdown';
      } else if (into > CHK.hard && T[j].k !== 'G') {
        sim.dn[j] = CHK.down;
        sim.ev = 'bigcheck';
        if (sim.c === j) { sim.c = -1; sim.cool = j; sim.coolT = 0.4; sim.v = [nx * 1.2 + vx * 0.3, ny * 1.2 + vy * 0.3]; }
      } else sim.ev = 'check';
      if (sim.knock) sim.knock(j, vx, vy);
      sim.fx = [((sim.fx || [0])[0] + 1) % 1000, sim.ev === 'bigcheck' ? 'B' : sim.ev === 'knockdown' ? 'K' : 'C', i, Math.round(nx * 100) / 100, Math.round(ny * 100) / 100];
      sim.hit = { j: j, s: Math.min(1, into / 3) };
      sim.ln[i] = 0.35;
      sim.ko[i][0] += nx * kb * 0.3;
      sim.ko[i][1] += ny * kb * 0.3;
    }

    function tanAt(tr, u) {
      var a = B.pos(tr, Math.max(0, u - 0.02)), b = B.pos(tr, Math.min(1, u + 0.02));
      var dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
      return [dx / m, dy / m];
    }

    function lungePast(sim, dt) {
      if (dt <= 0 || !sim.u || !sim.o) return;
      var T = TR(), n = T.length;
      sim._ov = sim._ov || T.map(function () { return 0; });
      sim._ovv = sim._ovv || T.map(function () { return 0; });
      sim._ovxy = sim._ovxy || T.map(function () { return [0, 0]; });
      sim._ovCd = sim._ovCd || T.map(function () { return 0; });
      sim._ovHold = sim._ovHold || T.map(function () { return 0; });
      sim._ovU = sim._ovU || sim.u.slice();
      var i;
      for (i = 0; i < n; i++) {
        var tr = T[i], o = sim.o && sim.o[i];
        sim._ovxy[i] = [0, 0];
        if (!tr || tr.k === 'G') { sim._ov[i] = 0; sim._ovv[i] = 0; continue; }
        var u = sim.u[i], u0 = sim._ovU[i], lu;
        if (sim.lu && sim.lu[i] != null) lu = sim.lu[i];
        else if (sim.mv && sim.mv[i] != null) lu = sim.mv[i];
        else lu = dt > 0 ? (u - u0) / dt : 0;
        sim._ovU[i] = u;
        sim._ovCd[i] = Math.max(0, (sim._ovCd[i] || 0) - dt);
        var held = !!(sim.fg && sim.fg(i)) || (sim.sn && sim.sn[i] > 0) || (sim.ln && sim.ln[i] > 0);
        var atHi = u >= 0.985, atLo = u <= 0.015;
        var spd = Math.abs(lu) * (tr.len || 1);
        var sign = 0;
        if (held && atHi && lu > 0.12 && (u0 < 0.985 || spd > 0.4) && sim._ovCd[i] <= 0) sign = 1;
        else if (held && atLo && lu < -0.12 && (u0 > 0.015 || spd > 0.4) && sim._ovCd[i] <= 0) sign = -1;
        if (sign) {
          var pulse = Math.min(OV_MAX, 0.042 + spd * 0.05);
          sim._ov[i] = sign * pulse;
          sim._ovv[i] = 0;
          sim._ovHold[i] = 0.16;
          sim._ovCd[i] = 0.55;
        }
        sim._ovHold[i] = Math.max(0, (sim._ovHold[i] || 0) - dt);
        if (sim._ovHold[i] > 0) {
          sim._ovv[i] = 0;
        } else {
          /* spring-damper back onto the track (zeta close to 1 so it doesn't reverse) */
          var acc = -OV_W * OV_W * sim._ov[i] - 2 * OV_Z * OV_W * sim._ovv[i];
          sim._ovv[i] += acc * dt;
          sim._ov[i] += sim._ovv[i] * dt;
        }
        if (Math.abs(sim._ov[i]) < 0.001 && Math.abs(sim._ovv[i]) < 0.01) {
          sim._ov[i] = 0; sim._ovv[i] = 0;
        }
        sim._ov[i] = cl(sim._ov[i], -OV_MAX * 1.05, OV_MAX * 1.05);
        if (!sim._ov[i]) continue;
        var tn = tanAt(tr, u);
        var ox = tn[0] * sim._ov[i], oy = tn[1] * sim._ov[i];
        if (B.BRD) {
          var bq = B.pos(tr, u), mrg = B.BRD.m, L = B.L;
          var lo = [mrg, 0.05 + mrg], hi = [1 - mrg, L - 0.05 - mrg];
          var ax, wo, lim;
          for (ax = 0; ax < 2; ax++) {
            wo = (ax === 0 ? (bq[0] + (o ? o[0] : 0) + ox) : (bq[1] + (o ? o[1] : 0) + oy));
            if (wo < lo[ax]) { lim = lo[ax] - bq[ax] - (o ? o[ax] : 0); if (ax === 0) ox = Math.max(ox, lim); else oy = Math.max(oy, lim); }
            if (wo > hi[ax]) { lim = hi[ax] - bq[ax] - (o ? o[ax] : 0); if (ax === 0) ox = Math.min(ox, lim); else oy = Math.min(oy, lim); }
          }
        }
        sim._ovxy[i] = [ox, oy];
      }
    }

    /* Fix board-clamp bookkeeping: store the actual delta left on o. */
    S.step = function (dt) {
      var r = oStep.call(this, dt);
      lungePast(this, dt || 0);
      return r;
    };

    return true;
  }

  /* Ready hook for Justin's BoardHitFront_v02 clip. Plays it if a mixer action
     is already present on the skater; never fetches or imports a file. */
  var BH_CLIP = {
    Front: 'HP_BoardHitFront_v02',
    Back: 'HP_BoardHitBack_v02',
    Left: 'HP_BoardHitLeft_v02',
    Right: 'HP_BoardHitRight_v02',
    /* reserved path once the clip is ready — do not load it from this file */
    dir: 'anim/v02/'
  };

  function playReadyClip(k, dir, t) {
    if (!k) return false;
    var pack = k.bhClip || k.clips || (root.BH_BOARDHIT_CLIPS);
    if (!pack) return false;
    var act = pack[dir] || pack['BoardHit' + dir] || pack[BH_CLIP[dir]] || pack.Front;
    if (!act) return false;
    try {
      if (typeof act.play === 'function') {
        if (act.time != null && t != null) {
          var dur = (act.getClip && act.getClip() && act.getClip().duration) || act._clip && act._clip.duration || 16 / 24;
          act.time = Math.max(0, Math.min(dur, t));
        }
        if (act.isRunning && !act.isRunning()) act.play();
        else if (!act.isRunning) act.play();
        if (act.setEffectiveWeight) act.setEffectiveWeight(1);
        return true;
      }
    } catch (e) {}
    return false;
  }

  function hookView() {
    var R3 = root.Bubble3D;
    if (!R3 || !R3.prototype || R3.prototype._z987bh) return false;
    R3.prototype._z987bh = 1;
    var oRen = R3.prototype.render;
    if (!oRen) return false;
    R3.prototype.render = function (st, dt, opt) {
      if (st && st.bh && this.pl) {
        for (var i = 0; i < 12; i++) {
          var b = st.bh[i];
          if (!b || !b.t) continue;
          var pl = this.pl[i], k = pl && pl.userData && pl.userData.sk;
          playReadyClip(k, b.dir || 'Front', b.t);
        }
      }
      return oRen.call(this, st, dt, opt);
    };
    return true;
  }

  function boot() {
    hookSim();
    hookView();
    var n = 0;
    var t = setInterval(function () {
      n++;
      var okS = hookSim(), okV = hookView();
      if ((okS || (root.Bubble && root.Bubble.Sim && root.Bubble.Sim.prototype._z987)) && n > 4) {
        /* keep a moment for late Bubble3D */
        if (n > 40) clearInterval(t);
      }
      if (n > 80) clearInterval(t);
    }, 50);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  root.ZTP987 = {
    mul: MUL, old: OLD, reachN: REACH_N, oldReachN: OLD_REACH,
    intoK: INTO_K, graceT: GRACE_T, graceX: GRACE_X,
    ovMax: OV_MAX, boardHit: BH_CLIP,
    hookSim: hookSim, hookView: hookView
  };
})(window);
