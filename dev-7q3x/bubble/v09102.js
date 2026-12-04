/* v0.9.102 view overlay (load last). NET FIX: the fire-puck rip used to tip the whole net group (ripFx knock) and the net-body code cleared that knock the next frame
   before ripFx could put the net back, so the net stayed tipped off its pegs (live + every replay). The sim now pops the real net body instead; this overlay also
   heals any net group left off its base pose when no knock is running, and treats a frame without net-body data as 'net on'. Replay frames carry np (view3d_v09102.js). */
(function (root) {
  'use strict';
  var R = root.Bubble3D; if (!R || !R.prototype) return; var P = R.prototype, oPlace = P.place, H = root.BH102 = root.BH102 || { heal: 0 };
  P.place = function (st) {
    var r = oPlace ? oPlace.apply(this, arguments) : undefined, np = st && st.np;
    (this.nets || []).forEach(function (n, gs) {
      var b = n.userData.body; if (b && !(np && np[gs])) { b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); b.userData.off = 0; }
      var u = n.userData; if (!u.base102) u.base102 = { p: (u.p0 || n.position).clone(), r: n.rotation.clone() };
      if (u.knock) return; var B0 = u.base102;
      if (n.position.distanceToSquared(B0.p) > 1e-10 || Math.abs(n.rotation.x - B0.r.x) + Math.abs(n.rotation.y - B0.r.y) + Math.abs(n.rotation.z - B0.r.z) > 1e-6) { n.position.copy(B0.p); n.rotation.copy(B0.r); H.heal++; }
    });
    return r;
  };
})(window);
