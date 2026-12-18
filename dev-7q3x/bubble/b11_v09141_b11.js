/* v0.9.141 b11 = b10 + goalie reaction poses (Justin, Dec 18 2026 4:12-4:15 PM). b10 / b9r / b9 / b8 files unchanged.
   Loaded after b10_v09141_b10.js on the b11 pages.
   1. BEFORE THE SHOT IS RELEASED (a skater carries the puck, or a faceoff / pause): the goalie stays in his intense ready pose
      (Hockey_Goalie__IntenseIntimidatingReady__Center__v01 loop). Save modes the older layers picked while a player still had the puck
      (pad / low block / launch / post / high catch / block / cover) go back to ready (mode 1), and view-side clips started from puck motion alone
      (SnapLowSavePaddown, JumpStarfish, snap glove save) are cancelled while the puck is carried. Positioning is untouched; the existing feet shuffle /
      alive layers keep running in ready. Also closes a gap: the b132 shot-only gate did not cover mode 6 (post lock) or mode 5 (cover).
   2. AFTER RELEASE, save choice by where the shot arrives:
      - low shot (arrival height <= gklowh .035 rink u) in front of him (|offset| <= gkfrontx .075): mode 8 block variant 0 = upright, pads straight down
        (GM2 block pose). The bh127 SnapLowSavePaddown clip still plays on low inbound pucks.
      - high shot straight at him (arrival height >= gkhighh .06, |offset| <= gkstraightx .05): mode 7 -> J_tallStretch (standing, together up high).
      - shot to the side needing distance (|offset| >= gkdistx .075): reach / lunge modes (2 pad / 4 launch); the pose library picks the wide stretches
        (G_stretchLow/High L/R) and the sim's High Lunge clip can play. Lateral movement speed is NOT changed.
   3. GRAB AFTER THE PADS DROP: a drop to cover / grab (mode 5, not already holding) only if he dropped to his pads (mode 8) within gkpadwin .9 s AND the puck
      is loose, slow (<= gkgrabv .45) and right in front of him (<= gkgrabd .09 rink u from his feet). Otherwise the grab becomes the upright pads block while a
      shot is live, or he pops back up to ready.
   4. Links: Display/Controller switch points to the b11 pages.
   Knock over the net (b8 shoulder toss) and spinning roundhouse kick (b6) untouched.
   Dials: gkreact11 1, gkpre11 1, gklowh .035, gkfrontx .075, gkhighh .06, gkstraightx .05, gkdistx .075, gkgrab11 1, gkpadwin .9, gkgrabd .09, gkgrabv .45. */
(function (root) {
  'use strict';
  var D = root.document, B = root.Bubble, R3 = root.Bubble3D; if (!B || B._b11) return; B._b11 = 1;
  var S = B.Sim && B.Sim.prototype, E = B.GEO, TR = B.TR;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F141B11 = { gkreact11: qn('gkreact11', 1), gkpre11: qn('gkpre11', 1), gklowh: qn('gklowh', .035), gkfrontx: qn('gkfrontx', .075),
    gkhighh: qn('gkhighh', .06), gkstraightx: qn('gkstraightx', .05), gkdistx: qn('gkdistx', .075),
    gkgrab11: qn('gkgrab11', 1), gkpadwin: qn('gkpadwin', .9), gkgrabd: qn('gkgrabd', .09), gkgrabv: qn('gkgrabv', .45) };
  var LG = B.log141b11 = { preReady: 0, lowPads: 0, highStand: 0, distReach: 0, grabOk: 0, grabToPads: 0, grabToReady: 0, preClipCancel: 0, prePoseReset: 0 };
  function isSave(m) { return m === 2 || m === 3 || m === 4 || m === 5 || m === 6 || m === 7 || m === 8; }
  function carried(sim) { var c = sim.c; return c >= 0 && TR[c] && TR[c].k !== 'G'; }
  function gl0(G) { return G[1] < E.L / 2 ? E.GY : E.L - E.GY; }

  if (S && S.gmStep && E) {
    var oGm = S.gmStep;
    S.gmStep = function (dt) {
      var r = oGm.apply(this, arguments);
      try {
        if (!(F.gkreact11 > 0) || !this.gm || this.ft) return r;
        var clk = this.clk || 0; this._b11 = this._b11 || [{ padT: -99 }, { padT: -99 }];
        var held = carried(this), stopped = this.pause > 0 && !this.pg;
        for (var t = 0; t < 2; t++) {
          var cur = this.gm[t]; if (!cur) continue; var g = t * 6, st = this._b11[t], m = cur[0];
          var G = this.pp(g);
          if (F.gkpre11 > 0 && (held || stopped) && this.c !== g && !this.pg) {
            if (isSave(m)) { this.gm[t] = [1, G[0], ++this.gmN]; LG.preReady++; if (this.gmP) this.gmP[t] = null; if (this.gmH) this.gmH[t] = 0; }
            continue;
          }
          if (this.pg || this.pause > 0) continue;
          if (m === 8) st.padT = clk;
          if (F.gkgrab11 > 0 && m === 5 && this.c !== g) {
            var Gf = G; try { if (this.gkFeetPos) Gf = this.gkFeetPos(g) || G; } catch (e) {}
            var sp = Math.hypot(this.v[0], this.v[1]), d = Math.hypot(this.p[0] - Gf[0], this.p[1] - Gf[1]);
            var gl = gl0(G), dgl = G[1] < E.L / 2 ? this.p[1] - gl : gl - this.p[1];
            var ok = this.c < 0 && clk - st.padT <= F.gkpadwin && d <= F.gkgrabd && sp <= F.gkgrabv && dgl > -.01 && (this.z || 0) < .025;
            if (ok) { LG.grabOk++; continue; }
            var dir0 = G[1] < E.L / 2 ? -1 : 1, live = this.c < 0 && this.v[1] * dir0 > .2;
            if (live || clk - st.padT <= F.gkpadwin) { this.gm[t] = [8, cur[1], ++this.gmN, 0, cur[1] >= G[0] ? 1 : -1]; LG.grabToPads++; st.padT = clk; }
            else { this.gm[t] = [1, G[0], ++this.gmN]; LG.grabToReady++; }
            continue;
          }
          if (this.c === g) continue;
          var dir = G[1] < E.L / 2 ? -1 : 1, vy = this.v[1] * dir;
          if (!(this.c < 0 && vy > .3 && (gl0(G) - this.p[1]) * dir > -.02) || !isSave(m) || m === 5) continue;
          var tt = (gl0(G) - this.p[1]) * dir / vy; if (!(tt > 0 && tt < 1.5)) continue;
          var px = this.p[0] + this.v[0] * tt, ao = Math.abs(px - G[0]);
          var hz = (this.z || 0) + (this.vz || 0) * tt - 1.75 * tt * tt;
          var nm = m;
          if (hz <= F.gklowh && ao <= F.gkfrontx) nm = 8;
          else if (hz >= F.gkhighh && ao <= F.gkstraightx) nm = 7;
          else if (ao >= F.gkdistx && (m === 3 || m === 8 || m === 6)) nm = hz <= F.gklowh ? 2 : 4;
          if (nm !== m || (nm === 8 && cur[3] !== 0)) {
            this.gmN = (this.gmN || 0) + 1;
            this.gm[t] = nm === 8 ? [8, Math.round(px * 1000) / 1000, this.gmN, 0, px >= G[0] ? 1 : -1] : [nm, Math.round(px * 1000) / 1000, this.gmN, cur[3], px >= G[0] ? 1 : -1];
            if (nm === 8) { LG.lowPads++; st.padT = clk; } else if (nm === 7) LG.highStand++; else LG.distReach++;
          }
        }
      } catch (x) { if (!LG.errG) LG.errG = String(x); }
      return r;
    };
  }

  function simOf() { try { return (root.BHT && BHT.sim) || (root.PRAC && PRAC.sim) || (root.BHP && BHP.sim) || null; } catch (e) { return null; } }
  var buf = null, _qr = null;
  function readyFrame(LIB, clock, out) { var R = LIB.ready, n = R.length, x = ((clock * (LIB.fps || 24)) % n + n) % n, i0 = Math.floor(x), a = R[i0], b = R[(i0 + 1) % n], u = x - i0;
    for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, q = 0, k;
      for (k = 0; k < 4; k++) { out[o + k] = a[o + k] + (s * b[o + k] - a[o + k]) * u; q += out[o + k] * out[o + k]; } q = 1 / Math.sqrt(q || 1); for (k = 0; k < 4; k++) out[o + k] *= q;
      for (k = 4; k < 7; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * u; } }
  if (R3 && R3.prototype && R3.prototype.gkPose) {
    var oGk = R3.prototype.gkPose;
    R3.prototype.gkPose = function (st, dt) {
      var r = oGk.apply(this, arguments);
      try {
        if (!(F.gkreact11 > 0 && F.gkpre11 > 0) || this.rep || !this.pl || !root.THREE) return r;
        var sim = simOf() || st; if (!sim || sim.c == null) return r;
        var API = root.BH994, LIB = API && API.lib; if (!LIB || !LIB.ready || !LIB.bones) return r;
        var held = carried(sim), stopped = (sim.pause > 0 || (st && st.pz > 0)) && !sim.pg;
        var clock = this.clock || 0, rd = Math.min(.05, dt || 0);
        _qr = _qr || new root.THREE.Quaternion();
        for (var i = 0; i < this.pl.length; i++) {
          var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.gk || !k.gk.b || !k.mm || k.pegged) continue;
          var g = k.gk, P = g._b11 || (g._b11 = { w: 0 });
          var pre = (held || stopped) && sim.c !== i && !sim.pg && !(this.ftIdx && this.ftIdx[i] != null);
          if (pre) {
            if (g.m127 && g.m127.on) { g.m127.on = null; LG.preClipCancel++; }
            if (g.s122 && g.s122.on) { g.s122.on = 0; g.s122.pin = 0; LG.preClipCancel++; }
          }
          var busy = (g.k6 && g.k6.on) || (g.t8 && g.t8.on) || (g.j994 && (g.j994.hit || g.j994.lg)) || (g.bhSlot && !/^G_(ready|stance|neutral)$/.test(g.bhSlot));
          if (pre && !busy) P.w = Math.min(1, P.w + rd / .08); else P.w = Math.max(0, P.w - rd / .06);
          if (P.w <= 0) continue;
          if (!buf || buf.length !== LIB.ready[0].length) buf = new Float32Array(LIB.ready[0].length);
          readyFrame(LIB, clock + i * .37, buf);
          var N = LIB.bones, w = P.w;
          for (var bi = 0, o = 0; bi < N.length; bi++, o += 7) { var b = g.b[N[bi]]; if (!b) continue;
            _qr.set(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
            if (w >= .999) b.quaternion.copy(_qr); else b.quaternion.slerp(_qr, w);
            b.position.set(b.position.x + (buf[o + 4] - b.position.x) * w, b.position.y + (buf[o + 5] - b.position.y) * w, b.position.z + (buf[o + 6] - b.position.z) * w); }
          if (w >= .999) LG.prePoseReset++;
          k.mm.updateMatrixWorld(true);
        }
      } catch (e) { if (!LG.errV) LG.errV = String(e); }
      return r;
    };
  }

  setInterval(function () {
    try {
      var db = D.getElementById('m141dev');
      if (db && !db._b11) { db._b11 = 1;
        db.onclick = function (e) {
          var lbl = D.getElementById('m141dlbl'), toPhone = lbl && /Display/i.test(lbl.textContent);
          var extra = /[?&]local=1/.test(Q) ? '&local=1' : '';
          var code = (root.BHT && BHT.host && BHT.host.code) || (root.BHP && BHP.pad && BHP.pad.room) || (/[?&](?:table|room)=([A-Za-z]+)/.exec(Q) || [])[1] || '';
          if (toPhone) location.href = 'pad_v09141_b11.html' + (code ? '?table=' + code + '&g=hockey' + extra : (extra ? '?' + extra.slice(1) : ''));
          else location.href = 'index_v09141_b11.html?tv=1' + extra;
        }; }
    } catch (e) {}
  }, 500);
})(window);
