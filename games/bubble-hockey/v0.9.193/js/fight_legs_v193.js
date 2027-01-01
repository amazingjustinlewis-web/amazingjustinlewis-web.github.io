/* v0.9.184: default path mutes skating layers per skater through k.fightMute184.
   ?fmute=0 keeps the original v0.9.180 paste-back path for A/B comparison.
   Fighters keep the clip's animated height; the hockey ice snap is muted for them too. */
/* Bubble Hockey v0.9.180 FIGHT LEGS.
   Problem in v0.9.179: the fight clips played full body, but two later layers changed them:
     1) the procedural skating leg layer (legPose) pulled the thighs/shins/feet toward its square stance and added stride,
        which bent the knees and lifted the feet off the clip's stance;
     2) the Rig014 locomotion layer re-applied its own skating COG in stickAttach (and UPRIGHT re-based the COG),
        which dropped the pelvis to skating height: the "sat down" look.
   Fix: during a v179 fight, keep the pose the mixer produced (the clip, full body, exactly as authored, foot slides included,
   at the animated hip height) and put it back after those layers. The whole character still moves as one unit with the
   fight choreography (p.position / p.rotation), so drift and closing distance never change the pose.
   On top, a small ADDITIVE foot layer: two-bone IK moves each foot by an offset from where the clip put it THIS frame
   (never a fixed world spot). The offset is a little scuttle that scales with the stack's drift speed, ~0 when barely
   moving, capped small. ?flegs180=0 turns this file off. */
(function (root) {
  'use strict';
  var Q = String(root.location ? root.location.search : ''); if (/[?&]flegs180=0/.test(Q)) return;
  var TUNE = root.BHFIGHT180 = {
    blendIn: .22, blendOut: .35,          // s, crossfade of the authored fight pose in and out of the fight
    foot: {
      v0: .007,        // v0.9.193: skip slow movement (was .003)
      v1: .045,        // drift speed at which the scuttle reaches full size
      step: .070,     // v0.9.193: max fore/aft stride, fraction of body height (was .040)
      lift: .035,     // max lift of the stepping foot, fraction of body height
      out: .035,      // max sideways slide, fraction of body height
      stride: .020,    // drift distance per scuttle cycle, world units
      cap: .090       // hard cap on the total offset, fraction of body height
    },
    log: []
  };
  var MUTE = !/[?&]fmute=0(?:&|$)/.test(Q);
  TUNE.mode = MUTE ? 'mute' : 'paste-back';
  var tries = 0, iv = setInterval(function () { tries++; if (install() || tries > 300) clearInterval(iv); }, 50);

  function install() {
    var R3 = root.Bubble3D, T = root.THREE; if (!R3 || !R3.prototype || !T) return false;
    var P = R3.prototype; if (P._f180) return true; if (!P.avPose || !P.legPose || !P.stickAttach) return false; P._f180 = 1;
    var LEGN = /^(Thigh|Shin|Foot|Toe|IK_|IKC_Foot|MCH_.*Foot|MCH_.*Toe|POLE_Leg)/;

    function bones(k) { if (k._f180b) return k._f180b; var L = []; k.m.traverse(function (o) { if (o.isBone) L.push(o); }); return (k._f180b = L); }
    function capture(k) {
      var L = bones(k), S = k._f180s; if (!S || S.length !== L.length) { S = k._f180s = L.map(function () { return [0, 0, 0, 1, 0, 0, 0]; }); }
      for (var j = 0; j < L.length; j++) { var b = L[j], q = b.quaternion, p = b.position, s = S[j]; s[0] = q.x; s[1] = q.y; s[2] = q.z; s[3] = q.w; s[4] = p.x; s[5] = p.y; s[6] = p.z; }
      k._f180my = k.m.position.y;
    }
    var _q = new T.Quaternion(), _v = new T.Vector3();
    function restore(k, w) {
      var L = bones(k), S = k._f180s; if (!S) return;
      for (var j = 0; j < L.length; j++) { var b = L[j], s = S[j];
        if (w >= .999) { b.quaternion.set(s[0], s[1], s[2], s[3]); b.position.set(s[4], s[5], s[6]); }
        else { b.quaternion.slerp(_q.set(s[0], s[1], s[2], s[3]), w); b.position.lerp(_v.set(s[4], s[5], s[6]), w); } }
      if (k._f180my != null) k.m.position.y += (k._f180my - k.m.position.y) * w;   // GROUND's vertical snap would cancel authored foot lifts
      // the procedural leg layer must not "undo" our restore next frame
      if (k.lb) { k.lb.pre = null; k.lb.last = null; }
    }

    // ---------- additive foot scuttle (two-bone IK) ----------
    var A = new T.Vector3(), Bv = new T.Vector3(), C = new T.Vector3(), Tg = new T.Vector3(), D0 = new T.Vector3(), D1 = new T.Vector3(), AX = new T.Vector3(), PV = new T.Vector3();
    var q0 = new T.Quaternion(), q1 = new T.Quaternion(), pq = new T.Quaternion(), rel = new T.Quaternion(), nw = new T.Quaternion();
    function setWorldQ(b, wq) { b.parent.getWorldQuaternion(pq); b.quaternion.copy(pq.invert().multiply(wq)); b.updateMatrixWorld(true); }
    function solve(hip, knee, foot, target) {
      hip.getWorldPosition(A); knee.getWorldPosition(Bv); foot.getWorldPosition(C);
      var l1 = A.distanceTo(Bv), l2 = Bv.distanceTo(C); if (l1 < 1e-6 || l2 < 1e-6) return;
      D0.copy(C).sub(A); var d0 = D0.length(); if (d0 < 1e-6) return;
      D1.copy(target).sub(A); var d1 = D1.length(); var mx = (l1 + l2) * .9995, mn = Math.abs(l1 - l2) * 1.0005 + 1e-6;
      d1 = Math.max(mn, Math.min(mx, d1)); if (d1 < 1e-6) return; D1.normalize();
      // bend plane: keep the clip's own knee direction
      PV.copy(Bv).sub(A); PV.addScaledVector(D0.clone().normalize(), -PV.dot(D0.clone().normalize()));
      if (PV.lengthSq() < 1e-12) PV.set(0, 0, 1);
      PV.normalize();
      var a0 = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d0 * d0 - l2 * l2) / (2 * l1 * d0))));
      var a1 = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d1 * d1 - l2 * l2) / (2 * l1 * d1))));
      // 1) swing the whole leg so hip->foot points at the target
      D0.normalize(); AX.crossVectors(D0, D1); var sn = AX.length(), cs = D0.dot(D1);
      hip.getWorldQuaternion(q0);
      if (sn > 1e-8) { AX.normalize(); q1.setFromAxisAngle(AX, Math.atan2(sn, cs)).multiply(q0); setWorldQ(hip, q1); }
      // 2) change the knee bend to the new reach, rotating around the bend-plane normal
      hip.getWorldPosition(A); knee.getWorldPosition(Bv);
      var kd = Bv.clone().sub(A).normalize();
      AX.crossVectors(D1, PV).normalize();
      // choose sign so the knee stays on the pole side
      var t1 = A.clone().addScaledVector(D1, Math.cos(a1) * l1).addScaledVector(PV, Math.sin(a1) * l1);
      knee.getWorldQuaternion(q0);
      var cur = kd, want = t1.clone().sub(A).normalize();
      AX.crossVectors(cur, want); var s2 = AX.length(), c2 = cur.dot(want);
      if (s2 > 1e-8) { AX.normalize(); hip.getWorldQuaternion(q1); rel.copy(q1); q1.setFromAxisAngle(AX, Math.atan2(s2, c2)).multiply(rel); setWorldQ(hip, q1); }
      knee.getWorldPosition(Bv); foot.getWorldPosition(C);
      // 3) knee: rotate shin so knee->foot points at target; keep foot world orientation from the clip
      foot.getWorldQuaternion(nw);
      var cdir = C.clone().sub(Bv).normalize(), tdir = target.clone().sub(Bv).normalize();
      AX.crossVectors(cdir, tdir); var s3 = AX.length(), c3 = cdir.dot(tdir);
      if (s3 > 1e-8) { AX.normalize(); knee.getWorldQuaternion(q0); q1.setFromAxisAngle(AX, Math.atan2(s3, c3)).multiply(q0); setWorldQ(knee, q1); }
      setWorldQ(foot, nw);
    }

    function feet(view, i, k, w, dt) {
      var p = view.pl[i], F = TUNE.foot;
      var bb = k._f180m; if (!bb) { bb = k._f180m = {}; k.m.traverse(function (o) { if (o.isBone && !bb[o.name]) bb[o.name] = o; }); }
      var st = k._f180f || (k._f180f = { x: p.position.x, z: p.position.z, v: 0, ph: 0, dist: 0 });
      var dx = p.position.x - st.x, dz = p.position.z - st.z, d = Math.hypot(dx, dz); st.x = p.position.x; st.z = p.position.z;
      if (dt > 1e-4 && d < .05) { st.v += (d / dt - st.v) * Math.min(1, dt * 8); st.dist += d; }
      // v0.9.193: cadence follows skating speed, with an alternating push, glide and kick-back.
      if (dt > 1e-4) {
        var cadence = 1.0 + Math.min(1.4, st.v / .045);
        st.ph = (st.ph + dt * cadence * Math.PI * 2) % (Math.PI * 4);
      }
      var u = Math.max(0, Math.min(1, (st.v - F.v0) / (F.v1 - F.v0))); u = u * u * (3 - 2 * u);
      var amp = u * w; k._f180amp = amp; k._f180v = st.v;
      if (amp < .01) return;
      var H = .085, ph = st.ph;
      // facing: the player's forward on the ice
      var hy = p.rotation.y, fx = Math.sin(hy), fz = Math.cos(hy);
      p.updateMatrixWorld(true);
      for (var s = 0; s < 2; s++) {
        var sd = s ? 'R' : 'L', hip = bb['Thigh_' + sd], knee = bb['Shin_' + sd], foot = bb['Foot_' + sd]; if (!hip || !knee || !foot) continue;
        var o = ph + s * Math.PI;
        var cyc = (o / (Math.PI * 2)) % 1;
        // 60% glide and kick back on the ice, 40% lifted recovery. Both ends meet smoothly.
        var sw, lift = 0, spread;
        if (cyc < .6) {
          var g = cyc / .6;
          sw = Math.cos(g * Math.PI);
          spread = Math.sin(g * Math.PI);
        } else {
          var back = (cyc - .6) / .4;
          sw = -Math.cos(back * Math.PI);
          lift = Math.sin(back * Math.PI);
          spread = -Math.sin(back * Math.PI) * .25;
        }
        var kick = cyc < .6 ? .25 * Math.sin(cyc / .6 * Math.PI * 2) * -Math.sin(cyc / .6 * Math.PI) : 0;
        var fore = F.step * H * (sw * .8 + kick) * amp;
        var up = F.lift * H * lift * lift * amp;
        var side = F.out * H * spread * amp * (s ? -1 : 1);
        var ox = fx * fore + fz * side, oz = fz * fore - fx * side, oy = up;
        var len = Math.hypot(ox, oy, oz), cap = F.cap * H; if (len > cap) { ox *= cap / len; oy *= cap / len; oz *= cap / len; }
        foot.getWorldPosition(Tg); Tg.x += ox; Tg.y += oy; Tg.z += oz;   // relative to the clip's animated foot this frame
        solve(hip, knee, foot, Tg);
      }
    }

    function fighters(view) { return view._f180F || (view._f180F = { on: 0, w: 0, ids: [], t: 0 }); }
    function active(view, st) { var F = st && st.ft; return !!(F && F.v179); }
    // v0.9.190: a fighter lying in his KO pose (during the fight and while down afterwards) keeps the
    // skating layers muted and gets no foot scuttle, so the clip plays clean.
    function koIds(view) { var L = []; for (var i = 0; i < view.pl.length; i++) { var k = view.pl[i] && view.pl[i].userData.sk; if (k && k.koMute190) L.push(i); } return L; }

    var M = root.BHFM184;
    var oAv = P.avPose;
    P.avPose = function (st, dt, chk) {
      var r = oAv.apply(this, arguments);
      try {
        var S = fighters(this), on = active(this, st);
        if (on) { var F = st.ft; if (!S.on || S.id !== F.id) { S.id = F.id; S.ids = [F.a, F.b]; } S.on = 1; }
        else S.on = 0;
        var koL190 = koIds(this);
        if (koL190.length) { koL190.forEach(function (i) { if (S.ids.indexOf(i) < 0) S.ids.push(i); }); S.on = 1; S.ko190 = 1; }
        else if (S.ko190 && !on) { S.ko190 = 0; }
        var tgt = S.on ? 1 : 0;
        if (MUTE && M) {
          if (dt > 0) S.w = tgt ? Math.min(1, S.w + dt / TUNE.blendIn) : Math.max(0, S.w - dt / TUNE.blendOut);
          if (S.w > 1 - 1e-9) S.w = 1;
          if (!S.on && S.w <= 1e-9) S.w = 0;
        } else if (dt > 0) S.w += (tgt - S.w) * Math.min(1, dt / (tgt ? TUNE.blendIn : TUNE.blendOut));
        if (!S.on && S.w < .01) { S.w = 0; S.ids.forEach(function (i) { var k = this.pl[i] && this.pl[i].userData.sk; if (k) k._f180f = null; }, this); S.ids = []; }
        S.dt = dt;
        if (MUTE && M) {
          var next = [];
          if (S.w > 0) S.ids.forEach(function (i) {
            var k = this.pl[i] && this.pl[i].userData.sk;
            if (k && k.m && !k.gk) {
              next.push(k); k.fightMute184 = k.koMute190 ? 1 : S.w;
              if (S.w < 1) M.begin(k);
              else if (k._bh184) k._bh184.has = false;
            }
          }, this);
          (S.muted || []).forEach(function (k) { if (next.indexOf(k) < 0) M.clear(k); });
          if (next.length || (S.muted && S.muted.length)) S.muted = next;
          return r;
        }
        if (S.w > 0) S.ids.forEach(function (i) { var k = this.pl[i] && this.pl[i].userData.sk; if (k && k.m && !k.gk) capture(k); }, this);
      } catch (e) { if (!this._f180e) { this._f180e = 1; console.warn('[f180 av]', e); } }
      return r;
    };
    var oLP = P.legPose;
    P.legPose = function (st, dt) {
      var r = oLP.apply(this, arguments);
      if (MUTE && M) return r;
      try { var S = this._f180F; if (S && S.w > 0) S.ids.forEach(function (i) { var k = this.pl[i] && this.pl[i].userData.sk; if (k && k._f180s && !k.gk) restore(k, S.w); }, this); }
      catch (e) { if (!this._f180e) { this._f180e = 1; console.warn('[f180 leg]', e); } }
      return r;
    };
    // Nearby bystanders get the same light additive stride only while moving away.
    var BYB = ['Thigh_L','Shin_L','Foot_L','Thigh_R','Shin_R','Foot_R'];
    function undoBy(k) {
      var U = k && k._f193by; if (!U || !U.on) return;
      for (var j = 0; j < U.b.length; j++) {
        if (U.b[j].quaternion.equals(U.after[j])) U.b[j].quaternion.copy(U.before[j]);
      }
      U.on = false;
    }
    function byFeet(view) {
      var st = view._stkSt, F = st && st.ft, L = view._life193;
      var on = !!(F && F.v181 && L && L.id === F.id && !view.rep);
      for (var j = 0; j < Math.min(12, view.pl.length); j++) {
        var p = view.pl[j], k = p && p.userData.sk;
        if (!k || !k.m || k.gk || k.pegged || !k.av) continue;
        if (on && (j === F.a || j === F.b)) continue;
        if (!on || !p.visible) {
          if (k._f193by) {
            undoBy(k);
            k._f180f = null;
            k._f193by = null;
          }
          continue;
        }
        var r = L.rs[j], moving = r && r.active && (Math.abs(r.vx) + Math.abs(r.vy) > .004);
        if (!moving) {
          if (k._f193by) { undoBy(k); k._f180f = null; k._f193by = null; }
          continue;
        }
        var U = k._f193by;
        if (!U) {
          if (!k._f180m) {
            k._f180m = {};
            k.m.traverse(function (o) { if (o.isBone && !k._f180m[o.name]) k._f180m[o.name] = o; });
          }
          k._f180f = null;
          U = k._f193by = { b: [], before: [], after: [], on: false };
          for (var n = 0; n < BYB.length; n++) {
            var bone = k._f180m[BYB[n]];
            if (bone) { U.b.push(bone); U.before.push(new T.Quaternion()); U.after.push(new T.Quaternion()); }
          }
        }
        undoBy(k);
        for (n = 0; n < U.b.length; n++) U.before[n].copy(U.b[n].quaternion);
        feet(view, j, k, .75, (view._f180F && view._f180F.dt) || .016);
        for (n = 0; n < U.b.length; n++) U.after[n].copy(U.b[n].quaternion);
        U.on = true;
        p.updateMatrixWorld(true);
      }
    }

    var oSA = P.stickAttach;
    P.stickAttach = function () {
      var r = oSA.apply(this, arguments);
      try { if (!this.rep) byFeet(this); } catch (e) { if (!this._f193bye) { this._f193bye = 1; console.warn('[f193 bystander legs]', e); } }
      try {
        if (MUTE && M) {
          var SS = this._f180F, vv = this;
          if (SS && SS.w > 0) SS.ids.forEach(function (i) {
            var k = vv.pl[i] && vv.pl[i].userData.sk;
            if (!k || !k.m || !k.fightMute184 || k.gk || k.pegged) return;
            if (k.koMute190) { k.m.updateMatrixWorld(true); return; }
            feet(vv, i, k, SS.w, SS.dt || .016); k.m.updateMatrixWorld(true);
          });
          return r;
        }
        var S = this._f180F; if (S && S.w > 0) { var view = this; S.ids.forEach(function (i) { var k = view.pl[i] && view.pl[i].userData.sk; if (!k || !k._f180s || k.gk || k.pegged) return;
          restore(k, S.w); feet(view, i, k, S.w, S.dt || .016); k.m.updateMatrixWorld(true); }); }
      } catch (e) { if (!this._f180e) { this._f180e = 1; console.warn('[f180 stick]', e); } }
      return r;
    };
    return true;
  }
})(window);
