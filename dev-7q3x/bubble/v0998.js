/* v0.9.98: hide the leftover proxy glove-grab arm on the goalie (and on posed skaters),
   add a high-catch pose (J_tallStretch: up on his toes, both hands by his chest) reached in 1–2 frames,
   and make smother/down-hold blends 1–2 frames. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, THREE = root.THREE;
  if (!R3) return;
  var HIGH = 'J_tallStretch';   // Justin's MaxTallStretch frame 1: tallest stance, hands in tight and high
  var HIGH_FR = 2;              // frames at 24 fps (~2 frames) unless the practice blend is 1

  // Extend GM2 so mode 7 is a first-class save pose (lab used only as a base; the v0994 layer then plays J_tallStretch).
  if (R3.GM2) {
    var G = R3.GM2;
    if (!G._v0998) {
      G._v0998 = 1;
      G.lab = G.lab.slice();
      G.fr = G.fr.slice();
      G.lab[7] = 'G_ready';
      G.fr[7] = HIGH_FR;
      G.fr[5] = 2;   // smother / down hold: snappy 2-frame drop (was already 2 at 30 fps; keep it 1–2)
    }
  }

  // After place(): never show the proxy raised-hand (jersey box + dark glove sphere) on a goalie,
  // and undo the lean that the old glove-grab applied to him. Posed skaters also hide it (HP_reachHigh replaced it).
  var proto = R3.prototype, oPlace = proto.place;
  proto.place = function (st) {
    var r = oPlace ? oPlace.apply(this, arguments) : undefined;
    if (!this.pl || !B || !B.TR) return r;
    for (var i = 0; i < this.pl.length; i++) {
      var p = this.pl[i], arm = p && p.userData && p.userData.arm, tr = B.TR[i];
      if (!p || !arm) continue;
      var isG = tr && tr.k === 'G', posed = p.userData.sk && p.userData.sk.m;
      if (isG || posed) arm.visible = false;
      if (isG) {
        var dnv = st && st.dn ? st.dn[i] : 0, kdv = st && st.kd ? st.kd[i] : 0, lnv = st && st.ln ? st.ln[i] : 0;
        if (!(dnv > 0) && !(kdv > 0)) {
          var an = st && st.a ? st.a[i] : 0;
          p.rotation.set(0, Math.atan2(-Math.cos(an), Math.sin(an)), 0);
          if (lnv > 0) p.rotateZ(-Math.min(1, lnv / .3) * .55);
        }
      }
    }
    return r;
  };

  // v0994 layer: mode 7 (and a live high puck during a save) snaps to J_tallStretch in 1–2 frames.
  // Down hold (mode 5) stays on the authored G_smother path (layer off) with the short blend above.
  var oGk = proto.gkPose;
  proto.gkPose = function (st, dt) {
    var r = oGk ? oGk.apply(this, arguments) : undefined;
    var API = root.BH994, LIB = API && API.lib;
    if (!API || !API.on || !LIB || !LIB.poses || !LIB.poses[HIGH] || !this.pl) return r;
    var rd = (dt || 0) * (this.rep && root.BH_RSPD ? root.BH_RSPD : 1);
    var fr = (root.BH_BLEND != null ? root.BH_BLEND : HIGH_FR);
    var rate = 24 / Math.max(1, Math.min(2, fr));   // 1–2 frames into the high catch, even if the general blend is slower
    for (var i = 0; i < this.pl.length; i++) {
      var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.gk || !k.gk.b || !k.mm) continue;
      var g = k.gk, S = g.j994, mode = g.mode == null ? 1 : g.mode;
      if (!S || (mode !== 7 && API.force !== HIGH)) {
        // drop any tippy-toe lift when leaving the pose
        if (k.m && k.m.parent && k.m.parent.userData && k.m.parent.userData._hiLift) { k.m.parent.position.y = 0; k.m.parent.userData._hiLift = 0; }
        continue;
      }
      var P = LIB.poses[HIGH]; if (!P || !P.b) continue;
      S.hot = HIGH; S.last = HIGH; S.tgt.set(P.b); S.hotT = 0;
      if (!S.cur) S.cur = new Float32Array(S.tgt);
      var e = 1 - Math.exp(-rd * rate); if (this.rep && !rd) e = 0;
      // reuse the v0994 mixer via a tiny inline nlerp (API.mix isn't exported)
      var a = S.cur, b = S.tgt, u = e, o, d, sg, x, ki;
      for (o = 0; o < a.length; o += 7) {
        d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3]; sg = d < 0 ? -1 : 1; x = 0;
        for (ki = 0; ki < 4; ki++) { a[o + ki] = a[o + ki] + (sg * b[o + ki] - a[o + ki]) * u; x += a[o + ki] * a[o + ki]; }
        x = 1 / Math.sqrt(x || 1); for (ki = 0; ki < 4; ki++) a[o + ki] *= x;
        for (ki = 4; ki < 7; ki++) a[o + ki] = a[o + ki] + (b[o + ki] - a[o + ki]) * u;
      }
      S.w = 1;
      var c = S.cur, NAMES = LIB.bones, _q = v0998_q;
      for (var bi = 0, off = 0; bi < NAMES.length; bi++, off += 7) {
        var n = NAMES[bi], bn = g.b[n]; if (!bn) continue;
        _q.set(c[off], c[off + 1], c[off + 2], c[off + 3]); if (bn.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
        bn.quaternion.slerp(_q, 1);
        bn.position.set(c[off + 4], c[off + 5], c[off + 6]);
      }
      k.mm.updateMatrixWorld(true);
      // a little lift so he reads as up on his toes (the pose already stretches him; this sells the last bit)
      var wr = k.m && k.m.parent; if (wr) { wr.position.y = .01; wr.userData._hiLift = 1; }
      if (this._gkCol && root.BH_GOALIE && root.BH_GOALIE.colliders) this._gkCol[i] = root.BH_GOALIE.colliders(i);
      g.dbg994 = [7, HIGH, 1, S.I, S.F];
      g.lab = HIGH;
    }
    return r;
  };
  var v0998_q = new THREE.Quaternion();

  root.BH998 = { high: HIGH, hideArm: true };
})(window);
