/* v0.9.140 GOALIE ALIVE BETWEEN SHOTS (view side, procedural, added on top of the current goalie pose after gkPose).
   Scaled by the goalie's lateral speed along his line:
     idle (speed ~0): subtle weight shifts side to side, feet barely moving (gidle 1)
     slow drift: tiny steps (gshuffle 1)
     scuttle: real shuffle plus hip and shoulder twist (gshuffle, gtwist 1)
   Plus: shadow the puck angle (torso/hips turn slightly toward the puck, gshadow .6), react to cross-slot passes
   (puck moving fast across the slot -> lean/step toward it), small stance shifts and stick taps while ready.
   Not applied during save poses (mode >= 2 except 5), replays, fights, or when the goalie is a peg.
   Phones: goalies are kept as full rigged models on animation tiers 0-2 (gphone 1), so the layer shows on phones; tier 3 (all pegs) is left alone.
   Dials: galive 1, gidle 1, gshuffle 1, gtwist 1, gshadow .6, gcross 1, gtaps 1, gphone 1.
   Cost: ~10 bone rotations per goalie per frame, 2 goalies. */
(function (root) {
  var B = root.Bubble, T = root.THREE, R3 = root.Bubble3D; if (!B || !T || !R3 || B._bh140) return; B._bh140 = 1;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F140 = B.F140 || {}; var DEF = { galive: 1, gidle: 1, gshuffle: 1, gtwist: 1, gshadow: .6, gcross: 1, gtaps: 1, gphone: 1 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var LG = B.log140 = {};
  var _q = new T.Quaternion(), _e = new T.Euler();
  function rot(b, x, y, z) { if (!b) return; _e.set(x, y, z, 'XYZ'); _q.setFromEuler(_e); b.quaternion.multiply(_q); }
  function bones(k) { if (k._b140) return k._b140; var bb = (k.gk && k.gk.b) || {}; if (!bb.Hips) { bb = {}; (k.mm || k.m).traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); } k._b140 = bb; return bb; }
  function tick(v, st, dt) {
    if (!(F.galive > 0) || !v.pl || !st || v.rep) return;
    var rd = Math.min(.05, dt || .016);
    // phones: keep goalies rigged on tiers 0-2
    if (F.gphone > 0 && v.phone && v.avq && v.avq.tier < 3) for (var gi = 0; gi < 12; gi++) { var gp = v.pl[gi]; if (gp && gp.userData.sk && gp.userData.sk.gk && gp.userData.sk.pegged && B.TR[gi] && B.TR[gi].k === 'G') { v.avPeg(gp, false); LG.unpeg = (LG.unpeg || 0) + 1; } }
    for (var i = 0; i < 12 && i < v.pl.length; i++) {
      var p = v.pl[i], k = p && p.userData.sk; if (!k || !k.gk || k.pegged || !B.TR[i] || B.TR[i].k !== 'G') continue;
      if (v.ftIdx && v.ftIdx[i] != null) continue;
      var g = k.gk, mode = g.mode == null ? 1 : g.mode; if (mode >= 2 && mode !== 5) { if (k._a140) k._a140.save = 1; continue; }
      var bb = bones(k); if (!bb.Hips) continue;
      var A = k._a140 || (k._a140 = { pu: null, vx: 0, ph: Math.random() * 6, idle: Math.random() * 6, tap: 2 + Math.random() * 3, tapA: 0, shift: 3 + Math.random() * 4, shiftA: 0, px: null, cr: 0 });
      var team = B.TR[i].t, u = st.u ? st.u[i] : .5;
      if (A.pu == null) A.pu = u; var vel = (u - A.pu) / Math.max(1e-3, rd); A.pu = u;
      A.vx += (vel - A.vx) * (1 - Math.exp(-rd * 10)); var sp = Math.abs(A.vx);
      var live = !(st.pg) && !(st.pause > 0);
      // speed bands: idle < .03, drift .03-.25, scuttle > .25 (in u/s)
      var idleW = Math.max(0, 1 - sp / .05), drift = Math.min(1, Math.max(0, (sp - .02) / .2)), scut = Math.min(1, Math.max(0, (sp - .2) / .5));
      A.idle += rd * (1.1 + .4 * Math.sin(A.idle * .3));
      // idle weight shift
      var ws = Math.sin(A.idle) * .035 * F.gidle * idleW, ws2 = Math.sin(A.idle * .5 + 1) * .02 * F.gidle * idleW;
      rot(bb.Hips, 0, 0, ws); rot(bb.Spine1, 0, ws2, -ws * .5);
      if (idleW > .2) { var fb = Math.sin(A.idle * .5) * .012 * F.gidle * idleW; rot(bb.Foot_L, fb, 0, 0); rot(bb.Foot_R, -fb, 0, 0); }
      // steps / shuffle
      var amp = (drift * .05 + scut * .16) * F.gshuffle;
      if (amp > .002) { var freq = 1.6 + drift * 1.6 + scut * 3.2; A.ph += rd * freq * Math.PI * 2; }
      var s = Math.sin(A.ph), dir = A.vx >= 0 ? 1 : -1;
      if (amp > .002) {
        rot(bb.Thigh_L, s * amp, 0, dir * Math.max(0, s) * amp * .5);
        rot(bb.Thigh_R, -s * amp, 0, dir * Math.max(0, -s) * amp * .5);
        rot(bb.Shin_L, Math.max(0, -s) * amp * .8, 0, 0); rot(bb.Shin_R, Math.max(0, s) * amp * .8, 0, 0);
        rot(bb.Foot_L, -s * amp * .3, 0, 0); rot(bb.Foot_R, s * amp * .3, 0, 0);
        // twist: hips counter to shoulders, stronger when scuttling
        var tw = (drift * .03 + scut * .12) * F.gtwist;
        rot(bb.Hips, 0, s * tw * .6 * dir, 0); rot(bb.Spine2, 0, -s * tw, 0); rot(bb.Spine3, 0, -s * tw * .6, 0);
        rot(bb.Clavicle_L, 0, -s * tw * .4, 0); rot(bb.Clavicle_R, 0, -s * tw * .4, 0);
      }
      // shadow the puck angle: puck offset across from goalie -> turn torso toward it
      if (F.gshadow > 0 && st.p) {
        var G = null; try { G = [p.position.z, p.position.x]; } catch (e) {}
        var gx = st.u ? null : null;
        var across = 0; // rink x of puck relative to goalie: estimate from world z
        across = st.p[0] - (0.5 + (u - .5) * 0); 
        var gpos = null; if (st.px && st.px[i]) gpos = st.px[i];
      }
      if (F.gshadow > 0 && st.p) {
        var gxp = p.position.z; // rink x = world z
        var rel = st.p[0] - gxp; var depth = Math.abs(st.p[1] - (team ? 2 : 0));
        var ang = Math.atan2(rel, Math.max(.15, depth * .0 + Math.abs((team ? 2 - st.p[1] : st.p[1])) ));
        ang = Math.max(-.6, Math.min(.6, ang)) * F.gshadow * (team ? -1 : 1);
        A.sh = (A.sh || 0) + (ang - (A.sh || 0)) * (1 - Math.exp(-rd * 4));
        rot(bb.Spine1, 0, A.sh * .25, 0); rot(bb.Spine3, 0, A.sh * .3, 0); rot(bb.Neck, 0, A.sh * .3, 0);
      }
      // cross-slot pass: puck moving fast across the rink while in the offensive half near this goalie
      if (F.gcross > 0 && st.p && st.v) {
        var vx = st.v[0], inHalf = team ? st.p[1] > 1.2 : st.p[1] < .8;
        if (live && inHalf && Math.abs(vx) > .8 && Math.abs(vx) > Math.abs(st.v[1] || 0) * .8) A.cr = Math.min(1, A.cr + rd * 6); else A.cr = Math.max(0, A.cr - rd * 2);
        if (A.cr > .01) { var cd = vx >= 0 ? 1 : -1; rot(bb.Spine2, 0, 0, -cd * .06 * A.cr * F.gcross); rot(bb.Hips, 0, cd * .08 * A.cr * F.gcross, 0); rot(bb.Thigh_L, 0, 0, cd * .05 * A.cr); rot(bb.Thigh_R, 0, 0, cd * .05 * A.cr); LG.cross = (LG.cross || 0) + 1; }
      }
      // stance shifts and stick taps while ready
      if (F.gtaps > 0 && live) {
        A.shift -= rd; if (A.shift <= 0) { A.shift = 3 + Math.random() * 5; A.shiftA = .5; }
        if (A.shiftA > 0) { A.shiftA -= rd; var sa = Math.sin(Math.max(0, A.shiftA) / .5 * Math.PI) * .03 * (1 - scut); rot(bb.Hips, sa * .5, 0, sa); }
        A.tap -= rd; if (A.tap <= 0) { A.tap = 2.5 + Math.random() * 4; A.tapA = .35; LG.taps = (LG.taps || 0) + 1; }
        if (A.tapA > 0) { A.tapA -= rd; var ta = Math.abs(Math.sin(Math.max(0, A.tapA) / .35 * Math.PI * 2)) * .12; rot(bb.CTRL_stick, ta, 0, 0); rot(bb.LowerArm_R, ta * .4, 0, 0); }
      }
      LG.frames = (LG.frames || 0) + 1;
      (k.mm || k.m).updateMatrixWorld(true);
    }
  }
  function install() {
    if (!R3.prototype.gkPose || R3.prototype._bh140) return !!R3.prototype._bh140; R3.prototype._bh140 = 1;
    var o = R3.prototype.gkPose;
    R3.prototype.gkPose = function (st, dt) { var r = o.apply(this, arguments); var t0 = performance.now(); try { tick(this, st, dt); } catch (e) { if (!LG.err) LG.err = String(e && e.stack || e); } LG.ms = (LG.ms || 0) * .95 + (performance.now() - t0) * .05; return r; };
    return true;
  }
  var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 200);
})(window);
