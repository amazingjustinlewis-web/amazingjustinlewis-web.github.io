/* v0.9.141 b12 = b11 + three goalie fixes (Justin, Dec 18 2026 9:36 PM playtest). b11 / b10 / b9r / b9 / b8 unchanged.
   Loaded after b11_v09141_b11.js on the b12 pages.
   1. PRE-RELEASE SNAP still seen in b11. Causes found:
      a) Replays: b11's ready-pose override skipped replays (this.rep), and replay frames carry the recorded save modes, so in a replay the goalie
         still showed save poses on frames where a skater held the puck. Justin's feedback came with replay screenshots.
      b) Goalie Practice: the practice puck is placed and waits ~0.35 s before it is launched, with no carrier (c = -1), so b11 did not treat that
         wait as "before release".
      c) Faceoffs: b11 only held ready during a pause, not during the faceoff countdown.
      b12 decides "before release" from the frame being drawn (live or replay): a skater carries the puck, play is paused / faceoff, the faceoff
      countdown, or practice waiting to launch. While that holds it puts save modes back to ready in the drawn frame, cancels the motion-triggered
      view clips (pad-down, starfish, snap glove) and draws the intense ready loop. Live sim: same rule, save modes back to ready before release.
   2. GATE TURN: the goalie squared up to the puck with his turn allowed up to +-90 deg from straight out (sim facing), so on wide / side pucks he
      swung sideways like a gate and showed his side or back to the ice. b12 caps the goalie's facing (fa and body angle ang, sent as snapshot a) to +-gkyawmax deg (40)
      from straight out toward the ice, live and in replays. Knock-over toss and roundhouse kick are not touched (they animate bones, not facing).
   3. SIDE-TO-SIDE SPEED: GK.latSpd (and any per-team GK.latSpdT) x gklatk 1.2. This is the goalie's slide speed along his line, so it also covers
      moving into dives, reaches, lunges and stretches.
   4. Links: Display/Controller switch and phone-host join QR point to b12.
   Dials: gkpre12 1, gkyaw12 1, gkyawmax 40 (deg), gklat12 1, gklatk 1.2 */
(function (root) {
  'use strict';
  var D = root.document, B = root.Bubble, R3 = root.Bubble3D; if (!B || B._b12) return; B._b12 = 1;
  var S = B.Sim && B.Sim.prototype, TR = B.TR;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F141B12 = { gkpre12: qn('gkpre12', 1), gkyaw12: qn('gkyaw12', 1), gkyawmax: qn('gkyawmax', 40), gklat12: qn('gklat12', 1), gklatk: qn('gklatk', 1.2) };
  var LG = B.log141b12 = { simPreReady: 0, viewPreReady: 0, replayPreReady: 0, pracPreReady: 0, clipCancel: 0, yawClamped: 0, latBoost: 0 };
  var isPractice = /practice/.test(location.pathname);
  function isSave(m) { return m === 2 || m === 3 || m === 4 || m === 5 || m === 6 || m === 7 || m === 8; }
  function carried(c) { return c != null && c >= 0 && TR[c] && TR[c].k !== 'G'; }
  function adiff(a, b) { var d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

  // ---- 3. lateral speed +20% ----
  try { if (F.gklat12 > 0 && B.GK && B.GK.latSpd > 0) { LG.latBefore = B.GK.latSpd; B.GK.latSpd *= F.gklatk; if (B.GK.latSpdT) for (var q = 0; q < B.GK.latSpdT.length; q++) if (B.GK.latSpdT[q] > 0) B.GK.latSpdT[q] *= F.gklatk; LG.latBoost = B.GK.latSpd; } } catch (e) { LG.errLat = String(e); }

  function simPre(sim) {
    if (!sim) return false;
    if (carried(sim.c)) return true;
    if (sim.pg) return false;
    if (sim.pause > 0 || sim.cdOn) return true;
    if (isPractice && root.PRAC && PRAC.ph === 'spawn') return true;
    return false;
  }
  // ---- 1a + 2. live sim ----
  if (S && S.gmStep) {
    var oGm = S.gmStep;
    S.gmStep = function (dt) {
      var r = oGm.apply(this, arguments);
      try {
        if (F.gkpre12 > 0 && this.gm && !this.ft && simPre(this)) {
          for (var t = 0; t < 2; t++) { var cur = this.gm[t], g = t * 6; if (cur && isSave(cur[0]) && this.c !== g) { this.gm[t] = [1, this.pp(g)[0], ++this.gmN]; LG.simPreReady++; } }
        }
      } catch (x) { if (!LG.errG) LG.errG = String(x); }
      return r;
    };
  }
  if (S && S.step) {
    var oStep = S.step;
    S.step = function (dt) {
      // practice rewrites GK.latSpd from its settings (fatigue) - apply the +20% for this step only, then restore
      var lat0 = null;
      try { if (isPractice && F.gklat12 > 0 && B.GK && B.GK.latSpd > 0) { lat0 = B.GK.latSpd; B.GK.latSpd = lat0 * F.gklatk; LG.pracLat = B.GK.latSpd; } } catch (e) {}
      var r;
      try { r = oStep.apply(this, arguments); } finally { if (lat0 != null) B.GK.latSpd = lat0; }
      try {
        if (F.gkyaw12 > 0 && !this.ft) {
          var mx = F.gkyawmax * Math.PI / 180;
          for (var t = 0; t < 2; t++) { var g = t * 6; if (this.dn && this.dn[g] > 0) continue;
            var P = this.pp(g), fo = P[1] < B.GEO.L / 2 ? Math.PI / 2 : -Math.PI / 2;
            if (this.fa) { var d = adiff(this.fa[g], fo); if (Math.abs(d) > mx) { this.fa[g] = fo + (d > 0 ? mx : -mx); LG.yawClamped++; } }
            var AA = this.a || this.ang; if (AA) { var d2 = adiff(AA[g], fo); if (Math.abs(d2) > mx) { AA[g] = fo + (d2 > 0 ? mx : -mx); LG.yawClamped++; } }
          }
        }
      } catch (x) { if (!LG.errY) LG.errY = String(x); }
      return r;
    };
  }

  // ---- view ----
  function simOf() { try { return (root.BHT && BHT.sim) || (root.PRAC && PRAC.sim) || (root.BHP && BHP.sim) || null; } catch (e) { return null; } }
  function framePre(view, st) {
    if (!st) return false;
    if (carried(st.c)) return true;
    if (st.pg) return false;
    if (st.pz > 0) return true;
    if (!view.rep) { var sim = simOf(); if (sim && (sim.cdOn || (isPractice && root.PRAC && PRAC.ph === 'spawn'))) return true; }
    return false;
  }
  // replay facing clamp: runs before place() turns the frame into rotations
  if (R3 && R3.prototype.render) {
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      try {
        if (F.gkyaw12 > 0 && this.rep && st && B.GEO) {
          var mx = F.gkyawmax * Math.PI / 180;
          for (var t = 0; t < 2; t++) { var g = t * 6, fo = t ? -Math.PI / 2 : Math.PI / 2;
            // team 0 defends the low-y net? decide from the goalie's lane position
            try { var P = B.pos(TR[g], st.u[g]); fo = P[1] < B.GEO.L / 2 ? Math.PI / 2 : -Math.PI / 2; } catch (e) {}
            if (st.fa && st.fa[g] != null) { var d = adiff(st.fa[g], fo); if (Math.abs(d) > mx) { if (!st._b12fa) { st.fa = st.fa.slice(); st._b12fa = 1; } st.fa[g] = fo + (d > 0 ? mx : -mx); LG.yawClamped++; } }
            if (st.a && st.a[g] != null) { var d2 = adiff(st.a[g], fo); if (Math.abs(d2) > mx) { if (!st._b12a) { st.a = st.a.slice(); st._b12a = 1; } st.a[g] = fo + (d2 > 0 ? mx : -mx); LG.yawClamped++; } }
          }
        }
      } catch (x) { if (!LG.errRY) LG.errRY = String(x); }
      return oR.apply(this, arguments);
    };
  }
  var buf = null, _qr = null;
  function readyFrame(LIB, clock, out) { var R = LIB.ready, n = R.length, x = ((clock * (LIB.fps || 24)) % n + n) % n, i0 = Math.floor(x), a = R[i0], b = R[(i0 + 1) % n], u = x - i0;
    for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, q = 0, k;
      for (k = 0; k < 4; k++) { out[o + k] = a[o + k] + (s * b[o + k] - a[o + k]) * u; q += out[o + k] * out[o + k]; } q = 1 / Math.sqrt(q || 1); for (k = 0; k < 4; k++) out[o + k] *= q;
      for (k = 4; k < 7; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * u; } }
  if (R3 && R3.prototype && R3.prototype.gkPose) {
    var oGk = R3.prototype.gkPose;
    R3.prototype.gkPose = function (st, dt) {
      var pre = false;
      try { pre = F.gkpre12 > 0 && framePre(this, st); } catch (e) {}
      if (pre && st && st.gm) {   // drawn frame: save modes back to ready before release (also fixes recorded replay frames)
        for (var t = 0; t < 2; t++) { var m = st.gm[t]; if (m && isSave(m[0]) && st.c !== t * 6) { if (!st._b12gm) { st.gm = [st.gm[0].slice(), st.gm[1].slice()]; st._b12gm = 1; } st.gm[t] = [1, m[1], m[2]]; } }
      }
      var r = oGk.apply(this, arguments);
      try {
        if (!pre || !this.pl || !root.THREE) return r;
        var API = root.BH994, LIB = API && API.lib; if (!LIB || !LIB.ready || !LIB.bones) return r;
        _qr = _qr || new root.THREE.Quaternion();
        for (var i = 0; i < this.pl.length; i++) {
          var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.gk || !k.gk.b || !k.mm || k.pegged) continue;
          var g = k.gk; if (st.c === i) continue;
          if (g.m127 && g.m127.on) { g.m127.on = null; LG.clipCancel++; }
          if (g.s122 && g.s122.on) { g.s122.on = 0; g.s122.pin = 0; LG.clipCancel++; }
          var busy = (g.k6 && g.k6.on) || (g.t8 && g.t8.on) || (g.j994 && (g.j994.hit || g.j994.lg)) || (g.bhSlot && !/^G_(ready|stance|neutral)$/.test(g.bhSlot)) || (this.ftIdx && this.ftIdx[i] != null);
          if (busy) continue;
          if (!buf || buf.length !== LIB.ready[0].length) buf = new Float32Array(LIB.ready[0].length);
          readyFrame(LIB, (this.clock || 0) + i * .37, buf);
          var N = LIB.bones;
          for (var bi = 0, o = 0; bi < N.length; bi++, o += 7) { var b = g.b[N[bi]]; if (!b) continue; b.quaternion.set(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]); b.position.set(buf[o + 4], buf[o + 5], buf[o + 6]); }
          LG.viewPreReady++; if (this.rep) LG.replayPreReady++; if (isPractice && root.PRAC && PRAC.ph === 'spawn') LG.pracPreReady++;
          k.mm.updateMatrixWorld(true);
        }
      } catch (e) { if (!LG.errV) LG.errV = String(e); }
      return r;
    };
  }

  // ---- 4. links ----
  setInterval(function () {
    try {
      var db = D.getElementById('m141dev');
      if (db && !db._b12) { db._b12 = 1;
        db.onclick = function (e) {
          var lbl = D.getElementById('m141dlbl'), toPhone = lbl && /Display/i.test(lbl.textContent);
          var extra = /[?&]local=1/.test(Q) ? '&local=1' : '';
          var code = (root.BHT && BHT.host && BHT.host.code) || (root.BHP && BHP.pad && BHP.pad.room) || (/[?&](?:table|room)=([A-Za-z]+)/.exec(Q) || [])[1] || '';
          if (toPhone) location.href = 'pad_v09141_b12.html' + (code ? '?table=' + code + '&g=hockey' + extra : (extra ? '?' + extra.slice(1) : ''));
          else location.href = 'index_v09141_b12.html?tv=1' + extra;
        }; }
      var qr = D.getElementById('b9hostqr'), h = root.BHP && BHP.host;
      if (qr && h && h.code && !qr._b12 && root.Kit && Kit.qrSvg) {
        var url = location.href.replace(/[^\/]*([?#].*)?$/, '') + 'pad_v09141_b12.html?room=' + h.code + (/[?&]local=1/.test(Q) ? '&local=1' : '') + '&g=hockey';
        qr.innerHTML = Kit.qrSvg(url) + '<div style="font:700 13px system-ui;margin-top:4px">Scan to join \u00b7 ' + h.code + '</div>';
        var svg = qr.querySelector('svg'); if (svg) { svg.style.width = '100%'; svg.style.height = 'auto'; svg.style.display = 'block'; }
        qr._b12 = 1; LG.hostQR = url;
      }
      var gp = D.getElementById('gprac'); if (gp && gp.getAttribute('href') !== 'practice_v09141_b12.html') gp.setAttribute('href', 'practice_v09141_b12.html');
    } catch (e) {}
  }, 500);
})(window);
