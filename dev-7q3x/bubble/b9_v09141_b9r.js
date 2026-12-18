/* v0.9.141 b9r (additive layer; b8 files unchanged). Same as b9 except the _riskU3 writeback is removed.
   1. PEG FIX: bh139_b3 saves each AI skater's off-lane offset AFTER b2 has multiplied it by team risk, and restores that saved
      value (_riskU3) before the next step. For a team with risk > 1 the saved value compounds (measured > 2 rink units within ~2 s).
      b8 clamps the displayed offset during live play, but returns early while play is paused (goal celebration, period end), so the
      compounded offset reappears (capped at .32 by b3): AI skaters of a high-risk team sit ~.32 off their pegs through the celebration.
      b9 writes the final displayed offset back into _riskU3 after every step (all phases), so nothing stale is restored.
      Safety return: during live play a skater far off its peg and not down / knocked off / fighting / tossed is eased back toward
      its peg (AI limit pegai .2, human limit peghum .36 so deliberate human off-peg moves stay). Free-skate between whistle and
      faceoff only runs while paused, so it is untouched.  Dials: pegfix 1, pegai .2, peghum .36.
   2. JOINED-PHONE SMOOTHING: a joined phone draws host state frames as they arrive. On the Firebase relay fallback the host's state
      frames are throttled to ~4/s, which looks choppy. b9 renders joined phones slightly in the past (adaptive delay from the measured
      arrival interval, 45..340 ms) and interpolates lane u, offset o, facing a/fa, puck p and puck height z between surrounding frames.
      No extra network traffic or Firestore writes. Local play (phone runs its own sim) is untouched.  Dials: padsmooth 1, padelay 1, padmax 340.
   3. WEBGL CONTEXT LOSS: if the graphics context is lost the rink disappears while the HUD keeps updating. b9 shows a notice with a
      Reload button while the context is lost (hidden again if it is restored).
   4. PHONE-HOST JOIN QR: the phone team menu gets "Host for another phone" -> ?host=1&menu=0 (existing phone-host flow). The
      phone-host lobby gets a join QR (this b9 phone page with ?room=CODE) and the room code.
   5. BAR CROWD: each patron gets its own interest (reaction delay, sensitivity, dwell), comes only part-way toward the dome
      (crowdreach .45) and drifts back when the game stays quiet.  Dials: crowdvar 1, crowdreach .45. */
(function (root) {
  'use strict';
  var D = root.document, B = root.Bubble; if (!B || B._b9) return; B._b9 = 1;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  var F = B.F141B9 = {
    pegfix: qn('pegfix', 1), pegai: qn('pegai', .2), peghum: qn('peghum', .36),
    padsmooth: qn('padsmooth', 1), padelay: qn('padelay', 1), padmax: qn('padmax', 340),
    koffret: qn('koffret', 3), crowdvar: qn('crowdvar', 1), crowdreach: qn('crowdreach', .45)
  };
  function riskOf(sim, i) {
    try {
      var t = TR[i].t;
      if (!sim.ai || !sim.ai[t] || !sim.aiT138 || !sim.aiT138[t]) return 1;
      var F3 = B.F139 || {}, m = sim.aiT138[t];
      var rk = 1 + (m.tr.risk - 1) * (F3.airisk != null ? F3.airisk : 1);
      return rk > 0 ? rk : 1;
    } catch (e) { return 1; }
  }
  function gearBusy(sim, i) {
    try {
      var fs = sim.fs; if (fs && fs.n && fs.n[i] && fs.n[i].mode === 'gear') return true;
      var M = sim.mill; if (M && M.n && M.n[i] && M.n[i].mode === 'gear') return true;
      if (sim.gp && sim.gp[0] === i) return true;
      var G = B.GEAR; if (G && G.missing && G.items) { var ms = G.missing(i); if (ms && ms.length) { var P = sim.pp(i);
        for (var q = 0; q < ms.length; q++) { var it = G.items[i] && G.items[i][ms[q]]; if (it && it.x != null && Math.hypot(it.x - P[0], it.y - P[1]) < .12) return true; } } }
    } catch (e) {}
    return false;
  }
  var LG = B.log141b9 = { syncs: 0, safety: 0, safetyHuman: 0, ctxLost: 0, ctxRestored: 0, interpFrames: 0, arrivals: 0 };
  var isPad = /pad/.test(location.pathname);
  var S = B.Sim.prototype, TR = B.TR;

  // ---------------- 1. peg fix ----------------
  if (S && TR) {
    var oStep = S.step;
    S.step = function (dt) {
      var r = oStep.apply(this, arguments);
      if (!(F.pegfix > 0) || !(dt > 0) || !this.o) return r;
      try {
        var U = this._riskU3;
        // b9r: the writeback of the displayed offset into _riskU3 (lines 62-71 of the previous b9) was removed.
        // It stored the displayed offset, which bh141x doubles for defenders (doffline 2), into _riskU3, which holds the
        // unscaled offset, so the doubled value was fed back and human-team skaters left their pegs far more often.
        var live = !this.pg && !(this.pause > 0) && !(this.over >= 0);
        if (live) {
          for (var k = 0; k < 12; k++) {
            var tr = TR[k]; if (!tr || tr.k === 'G' || !this.o[k]) continue;
            if (this.dn && this.dn[k] > 0) { if (this._k9ret) this._k9ret[k] = null; continue; }
            if (!(this.koff && this.koff[k]) && this._k9ret) this._k9ret[k] = null;
            if (this.koff && this.koff[k]) {
              // b9 knocked-off return: a knocked-off skater that is back on its feet can stay parked ~.27 off its peg on a
              // high-risk team, because the older risk layers (v0.9.139, bh139_b2, bh139_b3) re-multiply its offset every step and
              // push it back out before this layer runs. So b9 keeps its own return distance per skater, eases THAT toward the peg at
              // about the normal recovery rate (koffret 3/s), and places the skater at min(actual, eased) distance. Flag cleared when close.
              // Skipped while still sliding (ko), fighting, tossed, or going for / picking up its own gear.
              var kvk = this.ko && this.ko[k]; if (kvk && (kvk[0] || kvk[1])) continue;
              if (this.ft && (this.ft.a === k || this.ft.b === k)) continue;
              if (root.BH994 && root.BH994.tossed8 && root.BH994.tossed8[k]) continue;
              if (gearBusy(this, k)) { if (this._k9ret) this._k9ret[k] = null; continue; }
              var ok9 = this.o[k], mk = Math.hypot(ok9[0], ok9[1]);
              var KR = this._k9ret || (this._k9ret = []);
              if (mk < .012) { this.koff[k] = 0; KR[k] = null; LG.koffCleared = (LG.koffCleared || 0) + 1; continue; }
              var rs = KR[k];
              if (rs == null) rs = mk;   // start from the distance when the skater got back up (never restart from the risk-inflated value)
              rs *= Math.exp(-dt * F.koffret); KR[k] = rs;
              if (rs < mk) { ok9[0] *= rs / mk; ok9[1] *= rs / mk;
                if (U && U[k]) { var rk3 = riskOf(this, k); U[k][0] = ok9[0] / rk3; U[k][1] = ok9[1] / rk3; }
                if (this._ob141 && this._ob141[k]) { this._ob141[k][0] *= rs / mk; this._ob141[k][1] *= rs / mk; } }
              LG.koffReturn = (LG.koffReturn || 0) + 1;
              continue;
            }
            var kv = this.ko && this.ko[k]; if (kv && (kv[0] || kv[1])) continue;
            if (this.ft && (this.ft.a === k || this.ft.b === k)) continue;
            if (root.BH994 && root.BH994.tossed8 && root.BH994.tossed8[k]) continue;
            var ai = !!(this.ai && this.ai[tr.t]);
            var lim = ai ? F.pegai : F.peghum;
            var oo = this.o[k], m = Math.hypot(oo[0], oo[1]);
            if (m > lim && m > 1e-6) {
              var tgt = lim * 0.8, nm = tgt + (m - tgt) * Math.exp(-dt * 7);
              oo[0] *= nm / m; oo[1] *= nm / m;
              if (U && U[k]) { var rk2 = riskOf(this, k); U[k][0] = oo[0] / rk2; U[k][1] = oo[1] / rk2; }
              // _ob141 holds the UNSCALED offset (bh141x doubles defenders' displayed offset), so scale it by the same ratio
              if (this._ob141 && this._ob141[k]) { this._ob141[k][0] *= nm / m; this._ob141[k][1] *= nm / m; }
              LG.safety++; if (!ai) LG.safetyHuman++;
            }
          }
        }
        // b9 faceoff check (Justin's suggestion): once the puck is dropped / pops and live play begins, every skater starts on
        // its peg. Off-peg offsets and stale knocked-off flags are cleared at that moment only; free movement after the whistle
        // and the blend back during the countdown are untouched.
        var facePend = !live;   // paused: goal celebration, whistle, faceoff countdown (launch stays set through the puck drop)
        if (this._b9face && !facePend && live) {
          for (var q9 = 0; q9 < 12; q9++) {
            var t9 = TR[q9]; if (!t9 || t9.k === 'G' || !this.o[q9]) continue;
            var m9 = Math.hypot(this.o[q9][0], this.o[q9][1]);
            if (m9 > .004) LG.faceSnap = (LG.faceSnap || 0) + 1;
            if (m9 > (LG.faceSnapMax || 0)) LG.faceSnapMax = +m9.toFixed(3);
            this.o[q9][0] = 0; this.o[q9][1] = 0;
            if (this.koff && this.koff[q9] && !(this.dn && this.dn[q9] > 0)) this.koff[q9] = 0;
            if (U && U[q9]) { U[q9][0] = 0; U[q9][1] = 0; }
            if (this._ob141 && this._ob141[q9]) { this._ob141[q9][0] = 0; this._ob141[q9][1] = 0; }
            if (this._k9ret) this._k9ret[q9] = null;
          }
          LG.faceChecks = (LG.faceChecks || 0) + 1;
        }
        this._b9face = facePend;
      } catch (e) { if (!LG.pegErr) LG.pegErr = String(e); }
      return r;
    };
  }

  // ---------------- 2. joined-phone smoothing ----------------
  var R3 = root.Bubble3D;
  if (isPad && R3 && R3.prototype && R3.prototype.render) {
    var oRender = R3.prototype.render;
    var buf = [], lastRef = null, ivEma = 33, SM = { delay: 0, interval: 0, arrivals: 0 };
    B.PADSMOOTH9 = SM;
    function joined() { var P = root.BHP; return P && !P.sim && P.pad && P.pad.room; }
    function cp(v) { return Array.isArray(v) ? v.map(function (x) { return Array.isArray(x) ? x.slice() : x; }) : v; }
    function push(st, now) {
      if (buf.length) { var gap = now - buf[buf.length - 1].t; if (gap > 4 && gap < 1500) ivEma += (gap - ivEma) * 0.25; }
      buf.push({ t: now, u: cp(st.u), o: cp(st.o), a: cp(st.a), fa: cp(st.fa), p: cp(st.p), z: st.z });
      if (buf.length > 14) buf.shift();
      SM.arrivals++; LG.arrivals++;
    }
    function lerpArr(dst, A, Bn, f) {
      if (!Array.isArray(dst) || !Array.isArray(A) || !Array.isArray(Bn)) return dst;
      var out = dst.slice();
      for (var i = 0; i < out.length && i < A.length && i < Bn.length; i++) {
        if (Array.isArray(A[i]) && Array.isArray(Bn[i]) && Array.isArray(out[i])) {
          out[i] = out[i].slice();
          for (var j = 0; j < out[i].length; j++) if (typeof A[i][j] === 'number' && typeof Bn[i][j] === 'number') out[i][j] = A[i][j] + (Bn[i][j] - A[i][j]) * f;
        } else if (typeof A[i] === 'number' && typeof Bn[i] === 'number') {
          var d = Bn[i] - A[i];
          out[i] = (d > 0.5 || d < -0.5) ? (f < 1 ? A[i] : Bn[i]) : A[i] + d * f;
        }
      }
      return out;
    }
    function lerpOff(dst, A, Bn, f) {
      if (!Array.isArray(dst) || !Array.isArray(A) || !Array.isArray(Bn)) return dst;
      var out = dst.slice();
      for (var i = 0; i < out.length && i < A.length && i < Bn.length; i++) {
        if (Array.isArray(A[i]) && Array.isArray(Bn[i])) out[i] = [A[i][0] + (Bn[i][0] - A[i][0]) * f, A[i][1] + (Bn[i][1] - A[i][1]) * f];
      }
      return out;
    }
    function lerpAng(dst, A, Bn, f) {
      if (!Array.isArray(dst) || !Array.isArray(A) || !Array.isArray(Bn)) return dst;
      var out = dst.slice();
      for (var i = 0; i < out.length && i < A.length && i < Bn.length; i++) {
        if (typeof A[i] !== 'number' || typeof Bn[i] !== 'number') continue;
        var d = Bn[i] - A[i]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        out[i] = A[i] + d * f;
      }
      return out;
    }
    R3.prototype.render = function (st, dt, opt) {
      var view = st;
      try {
        if (F.padsmooth > 0 && st && joined()) {
          var now = performance.now();
          if (st !== lastRef) { lastRef = st; push(st, now); }
          var delay = cl(ivEma * 1.15, 45, F.padmax) * F.padelay;
          SM.delay = Math.round(delay); SM.interval = Math.round(ivEma);
          var rt = now - delay;
          if (buf.length >= 2 && rt >= buf[0].t) {
            var i1 = buf.length - 1;
            while (i1 > 0 && buf[i1].t > rt) i1--;
            var A = buf[i1], Bn = buf[Math.min(buf.length - 1, i1 + 1)];
            var span = Bn.t - A.t, f = span > 0 ? cl((rt - A.t) / span, 0, 1) : 1;
            if (A !== Bn) {
              view = Object.assign({}, st);
              view.u = lerpArr(st.u, A.u, Bn.u, f);
              view.o = lerpOff(st.o, A.o, Bn.o, f);
              view.a = lerpAng(st.a, A.a, Bn.a, f);
              view.fa = lerpAng(st.fa, A.fa, Bn.fa, f);
              if (Array.isArray(st.p) && Array.isArray(A.p) && Array.isArray(Bn.p)) {
                var jump = Math.hypot(Bn.p[0] - A.p[0], Bn.p[1] - A.p[1]) > 0.6;
                view.p = jump ? (f < 1 ? A.p.slice() : Bn.p.slice()) : [A.p[0] + (Bn.p[0] - A.p[0]) * f, A.p[1] + (Bn.p[1] - A.p[1]) * f];
              }
              if (typeof A.z === 'number' && typeof Bn.z === 'number') view.z = A.z + (Bn.z - A.z) * f;
              LG.interpFrames++;
            }
          }
        }
      } catch (e) { if (!LG.smoothErr) LG.smoothErr = String(e); view = st; }
      return oRender.call(this, view, dt, opt);
    };
  }

  // ---------------- 3. WebGL context loss notice ----------------
  (function () {
    var cv = D.getElementById('cv'); if (!cv) return;
    function note(on) {
      var n = D.getElementById('b9gl');
      if (!on) { if (n) n.remove(); return; }
      if (n) return;
      n = D.createElement('div'); n.id = 'b9gl';
      n.style.cssText = 'position:fixed;left:8%;right:8%;top:38%;z-index:99990;background:#101a33ee;color:#fff;border:2px solid #7fb2ff;border-radius:14px;padding:14px;text-align:center;font:600 16px system-ui,sans-serif';
      n.innerHTML = 'The 3D graphics paused on this device.<br><button type="button" style="margin-top:10px;padding:8px 18px;border-radius:10px;border:0;background:#2f7fe0;color:#fff;font:700 16px system-ui">Reload</button>';
      n.querySelector('button').onclick = function () { location.reload(); };
      D.body.appendChild(n);
    }
    cv.addEventListener('webglcontextlost', function () { LG.ctxLost++; note(true); }, false);
    cv.addEventListener('webglcontextrestored', function () { LG.ctxRestored++; note(false); }, false);
  })();

  // ---------------- 4. phone-host join QR ----------------
  if (isPad) {
    var hostFlow = /[?&]host=1/.test(Q);
    function pageName() { return 'pad_v09141_b9.html'; }
    function joinUrl(code) { return location.href.replace(/[^\/]*([?#].*)?$/, '') + pageName() + '?room=' + code + (/[?&]local=1/.test(Q) ? '&local=1' : '') + '&g=hockey'; }
    function addMenuBtn() {
      if (hostFlow || /[?&](table|room)=/.test(Q)) return;
      var acts = D.getElementById('m141actions'); if (!acts || D.getElementById('m141host9')) return;
      var b = D.createElement('button'); b.id = 'm141host9'; b.className = 'hit';
      b.textContent = '\uD83D\uDCF1 Host for another phone';
      b.style.cssText = 'display:block;margin:8px auto 0;padding:8px 16px;border-radius:999px;border:2px solid #ffd166;background:#1a1408cc;color:#ffe1a0;font:700 15px system-ui,sans-serif;cursor:pointer;pointer-events:auto';
      b.onclick = function (e) { e.stopPropagation(); location.href = pageName() + '?host=1&menu=0' + (/[?&]local=1/.test(Q) ? '&local=1' : ''); };
      acts.appendChild(b);
    }
    function addHostQR() {
      if (!hostFlow) return;
      var h = root.BHP && BHP.host; if (!h || !h.code) return;
      var lob = D.querySelector('.zlob .c') || D.querySelector('.zlob');
      if (!lob || D.getElementById('b9hostqr')) return;
      var box = D.createElement('div'); box.id = 'b9hostqr';
      box.style.cssText = 'margin:10px auto 4px;width:min(46vw,190px);background:#fff;border-radius:12px;padding:8px;color:#111;text-align:center';
      var url = joinUrl(h.code), svg = '';
      try { svg = root.Kit && Kit.qrSvg ? Kit.qrSvg(url) : ''; } catch (e) { svg = ''; }
      box.innerHTML = (svg || '') + '<div style="font:700 13px system-ui;margin-top:4px">Scan to join \u00b7 ' + h.code + '</div>';
      var svgEl = box.querySelector('svg'); if (svgEl) { svgEl.style.width = '100%'; svgEl.style.height = 'auto'; svgEl.style.display = 'block'; }
      var h1 = lob.querySelector('h1'); if (h1 && h1.nextSibling) lob.insertBefore(box, h1.nextSibling); else lob.appendChild(box);
      LG.hostQR = url;
    }
    setInterval(function () { try { addMenuBtn(); addHostQR(); } catch (e) {} }, 400);
  }

  // ---------------- 5. bar crowd: individual interest ----------------
  if (!isPad && R3 && R3.prototype && R3.prototype.cheerAnim) {
    var oCheer = R3.prototype.cheerAnim;
    R3.prototype.cheerAnim = function (dt) {
      oCheer.call(this, dt);
      try {
        if (!(F.crowdvar > 0)) return;
        var P = this.pats; if (!P || !P.length) return;
        var shared = B.CROWD141 ? B.CROWD141.interest : 0.2;
        var rdt = Math.min(0.1, dt || 0.016);
        for (var i = 0; i < P.length; i++) {
          var o = P[i], c = o._c141; if (!c) continue;
          var s = o._c9;
          if (!s) s = o._c9 = { v: 0, delay: 0.4 + Math.random() * 3.2, sens: 0.55 + Math.random() * 0.6, dwell: 0, bias: (Math.random() - 0.5) * 0.25, lag: [] };
          s.lag.push([rdt, shared]);
          var acc = 0, seen = s.lag[0][1];
          for (var k = s.lag.length - 1; k >= 0; k--) { acc += s.lag[k][0]; if (acc >= s.delay) { seen = s.lag[k][1]; if (k > 0) s.lag.splice(0, k); break; } }
          if (s.lag.length > 600) s.lag.splice(0, 300);
          var want = cl((seen - c.thresh * 0.6 + s.bias) * s.sens, 0, 1);
          if (want >= s.v) { s.v += (want - s.v) * Math.min(1, rdt * 1.6); s.dwell = 2.5 + (i % 4); }
          else if (s.dwell > 0) s.dwell -= rdt;
          else s.v += (want - s.v) * Math.min(1, rdt * 0.35);
          var f = cl(s.v, 0, 1) * cl(F.crowdreach, 0, 1);
          var tx = c.hx + (c.dx - c.hx) * f, tz = c.hz + (c.dz - c.hz) * f;
          var ex = tx - c.x, ez = tz - c.z, d = Math.hypot(ex, ez);
          if (d > 0.004) { var stp = Math.min(d, 1.2 * rdt); c.x += ex / d * stp; c.z += ez / d * stp; }
          var homeSpan = Math.max(0.25, Math.hypot(c.dx - c.hx, c.dz - c.hz));
          c.frac = cl(Math.hypot(c.x - c.hx, c.z - c.hz) / homeSpan, 0, 1);
          o.m[0].position.x = c.x; o.m[0].position.z = c.z; o.m[1].position.x = c.x; o.m[1].position.z = c.z;
        }
      } catch (e) { if (!LG.crowdErr) LG.crowdErr = String(e); }
    };
  }
})(window);
