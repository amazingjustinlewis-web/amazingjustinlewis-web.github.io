/* v0.9.93: visible-size puck at the net (?puckfull=1 restores PR0 margins),
   smooth goal replays (no leftover board/goal shake or 991 reslice jitter),
   helmet stays off until the next whistle / faceoff / goal, post/bar sparks
   and a sharp ping, ice-dust puff + thud when a pad catch stops the puck. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, THREE = root.THREE;
  var FULL = typeof location !== 'undefined' && /[?&]puckfull=1(?:&|$)/.test(location.search || '');
  var PR0 = (B && B.PR0) || 0.0176;
  var PR = (B && B.PR) || (PR0 * 0.88);
  var VIS = FULL ? PR0 : PR;
  var L = (B && B.L) || 2;

  function hookVisual(R) {
    if (!R || !R.prototype || R.prototype._vis993) return;
    R.prototype._vis993 = 1;
    var oPlace = R.prototype.place;
    R.prototype.place = function (st) {
      var r = oPlace ? oPlace.call(this, st) : undefined;
      var pk = this.puck, visR = (B && B.PR_VIS) || VIS;
      var colR = (B && B.PR) || visR;
      if (pk && visR && colR) {
        var vis = visR / colR, h = (st && st.z) || 0, gs = 1 + h * 7;
        pk.scale.set(gs * vis, 1, gs * vis);
        if (this.pshad) this.pshad.scale.setScalar((1 + h * 2.5) * vis);
      }
      return r;
    };
  }

  function clearShake(view) {
    if (!view) return;
    view.bShake = 0;
    if (view.arena) view.arena.position.set(L / 2, 0, 0.5);
    (view.proc || []).forEach(function (m) {
      if (m && m.userData && m.userData.p0) m.position.copy(m.userData.p0);
    });
  }

  function hookReplay(R) {
    if (!R || !R.prototype || R.prototype._rep993) return;
    R.prototype._rep993 = 1;

    var oGoal = R.prototype.goal;
    R.prototype.goal = function (team) {
      clearShake(this);
      var r = oGoal ? oGoal.call(this, team) : undefined;
      var Rp = this.rep;
      if (Rp && !Rp.cine && !Rp.hl) {
        /* 991 reslice jitter: drop a late reset/teleport frame, keep times
           strictly increasing, and give the first cut a real duration so the
           first couple of angles don't whip. */
        var F = Rp.F || [];
        if (F.length) {
          var i, cleaned = [F[0]];
          for (i = 1; i < F.length; i++) {
            if (!F[i] || !F[i].p) continue;
            if (!(F[i].t > cleaned[cleaned.length - 1].t + 1e-4)) continue;
            cleaned.push(F[i]);
          }
          while (cleaned.length > 3) {
            var last = cleaned[cleaned.length - 1], prev = cleaned[cleaned.length - 2];
            var atC = Math.hypot(last.p[0] - 0.5, last.p[1] - L / 2) < 0.06;
            var jump = Math.hypot(last.p[0] - prev.p[0], last.p[1] - prev.p[1]);
            if (atC && jump > 0.12) cleaned.pop();
            else break;
          }
          if (cleaned.length >= 4) Rp.F = cleaned;
        }
        F = Rp.F || F;
        if (F.length >= 4 && Rp.segs && Rp.segs.length >= 3 && !Rp._j993) {
          var rate = Rp.segs[0][2] || (1 / 3);
          var D = F[F.length - 1].t - F[0].t;
          /* ignore synthetic hold frames when measuring the live rush */
          var liveEnd = D, hi;
          for (hi = F.length - 1; hi > 2; hi--) {
            if (Math.hypot(F[hi].p[0] - F[hi - 1].p[0], F[hi].p[1] - F[hi - 1].p[1]) > 1e-5) { liveEnd = F[hi].t - F[0].t; break; }
          }
          var a = Math.max(0.35, Math.min(liveEnd * 0.45, liveEnd - 0.15));
          if (a < 0.35 && liveEnd > 0.5) a = Math.max(0.28, liveEnd * 0.5);
          var end = Rp.segs[Rp.segs.length - 1][1];
          var b = Math.max(a + 0.35, Math.min(end - 0.35, liveEnd + Math.max(0.2, (end - liveEnd) * 0.25)));
          if (b > end - 0.2) b = Math.max(a + 0.25, end - 0.25);
          Rp.segs = [
            [0, a, rate, 'rwide'],
            [a, b, rate, 'rmid'],
            [b, end, rate, 'rclose']
          ];
          Rp._j993 = 1;
        }
        Rp.cur = null;
        Rp.cs = null;
        Rp.ls = null;
        Rp._rsd = null;
        Rp._dtCap = 1;
      }
      return r;
    };

    var oShot = R.prototype.shot;
    R.prototype.shot = function (kind, fr, Rp, dt, cut) {
      if (Rp && Rp._dtCap && dt > 0.05) dt = 0.05;
      return oShot ? oShot.call(this, kind, fr, Rp, dt, cut) : this.persp;
    };

    var oRen = R.prototype.render;
    if (oRen) {
      R.prototype.render = function (st, dt, opt) {
        if (this.rep) {
          clearShake(this);
          if (dt > 0.05) dt = 0.05;
        }
        return oRen.call(this, st, dt, opt);
      };
    }
  }

  function helmReset(st, view) {
    if (!st) return false;
    if (view && view.rep) return false;
    if (st.pz > 0) return true;
    var ev = st.ev || '';
    if (ev === 'whistle' || ev === 'goal0' || ev === 'goal1') return true;
    var msg = st.msg || '';
    if (msg === 'WHISTLE' || msg === 'GOAL!') return true;
    return false;
  }

  function hookHelm(R) {
    if (!R || !R.prototype || !R.prototype.helmStep || R.prototype._helm993) return;
    R.prototype._helm993 = 1;
    var oHelm = R.prototype.helmStep;
    R.prototype.helmStep = function (st, dt) {
      var H = this.hlm, reset = helmReset(st, this), i, O;
      if (H && H.o) {
        for (i in H.o) {
          if (!Object.prototype.hasOwnProperty.call(H.o, i)) continue;
          O = H.o[i];
          if (O && O.ph === 'off') {
            if (reset) { if (O.t < 0.62) O.t = 0.62; }
            else if (O.t > 0.55) O.t = 0.55;
          }
        }
      }
      return oHelm.call(this, st, dt);
    };
  }

  function metalPing() {
    if (root.BH_MUTE) return;
    try {
      var AC = root.__bhAC993 || (root.__bhAC993 = new (window.AudioContext || window.webkitAudioContext)());
      var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
      var o2 = AC.createOscillator(), g2 = AC.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(2650, t); o.frequency.exponentialRampToValueAtTime(1400, t + 0.07);
      g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o2.type = 'triangle'; o2.frequency.setValueAtTime(4200, t); o2.frequency.exponentialRampToValueAtTime(2100, t + 0.05);
      g2.gain.setValueAtTime(0.05, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      o.connect(g); o2.connect(g2); g.connect(AC.destination); g2.connect(AC.destination);
      o.start(t); o2.start(t); o.stop(t + 0.1); o2.stop(t + 0.07);
    } catch (e) {}
  }

  function dullThud() {
    if (root.BH_MUTE) return;
    try {
      var AC = root.__bhAC993 || (root.__bhAC993 = new (window.AudioContext || window.webkitAudioContext)());
      var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
      var o2 = AC.createOscillator(), g2 = AC.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
      g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o2.type = 'triangle'; o2.frequency.setValueAtTime(220, t); o2.frequency.exponentialRampToValueAtTime(80, t + 0.1);
      g2.gain.setValueAtTime(0.08, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      o.connect(g); o2.connect(g2); g.connect(AC.destination); g2.connect(AC.destination);
      o.start(t); o2.start(t); o.stop(t + 0.18); o2.stop(t + 0.14);
    } catch (e) {}
  }

  function hookFx(R) {
    if (!R || !R.prototype || R.prototype._fx993) return;
    R.prototype._fx993 = 1;
    var oRen = R.prototype.render;
    if (!oRen) return;
    /* render may already be wrapped for shake; chain on the current one */
    var prev = R.prototype.render;
    R.prototype.render = function (st, dt, opt) {
      var ev = st && st.ev, r;
      r = prev.call(this, st, dt, opt);
      if (!st || !this.emit) return r;
      if ((ev === 'post' || ev === 'bar') && this._ping993 !== ev + ':' + (st.clk || this.clock)) {
        this._ping993 = ev + ':' + (st.clk || this.clock);
        this.emit(st.p[0], st.p[1], 0.02 + (st.z || 0), 18, 0xfff4c8, 0.55, 0.16, 0);
        this.emit(st.p[0], st.p[1], 0.025 + (st.z || 0), 8, 0xffffff, 0.35, 0.1, 0);
        /* existing view3d ping() already plays; sparks are the missing piece */
      }
      var dead = ev === 'padsave' || ev === 'save';
      if (dead && this._pad993 !== ev + ':' + (st.clk || this.clock)) {
        var held = st.c >= 0, sp = (st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 0);
        var stop = ev === 'padsave' || (ev === 'save' && (held || sp < 0.35));
        if (stop) {
          this._pad993 = ev + ':' + (st.clk || this.clock);
          this.emit(st.p[0], st.p[1], 0.008, 16, 0xe8f4ff, 0.22, 0.22, 1);
          this.emit(st.p[0], st.p[1], 0.006, 8, 0xcfdde8, 0.12, 0.18, 1);
          if (ev === 'save') dullThud();  /* padsave already has v0981 padThud */
        }
      }
      return r;
    };
  }

  function hookAll() {
    B = root.Bubble; R3 = root.Bubble3D; THREE = root.THREE;
    if (B) {
      if (!FULL) B.PR_VIS = B.PR || PR;
      else B.PR_VIS = B.PR0 || PR0;
    }
    hookVisual(R3);
    hookReplay(R3);
    hookHelm(R3);
    hookFx(R3);
    if (root.BHT && root.BHT.R3 && root.BHT.R3.constructor) {
      hookVisual(root.BHT.R3.constructor);
      hookReplay(root.BHT.R3.constructor);
      hookHelm(root.BHT.R3.constructor);
      hookFx(root.BHT.R3.constructor);
    }
  }

  hookAll();
  var n = 0, iv = setInterval(function () {
    hookAll();
    if (++n > 80) clearInterval(iv);
  }, 100);

  root.ZTP993 = { full: FULL, PR: PR, PR0: PR0, vis: VIS, PRnet: FULL ? PR0 : PR };
})(window);
