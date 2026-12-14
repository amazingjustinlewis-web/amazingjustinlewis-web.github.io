/* v0.9.128 practice-only fix (Goalie Practice Room):
   1. Puck cleanup: every practice puck is removed ?pxlife s (default 1.5) after its outcome is decided (goal, save/catch, miss, or settling), with a quick fade (?pxfade s, default .3).
      Before, retired rapid-fire pucks stayed until 14 piled up. Main puck: only once its shot has ended and it sits idle (never mid-flight).
   2. Randomize: with randomize on, every shot rolls a fresh target on net, angle, power and spin across the full slider ranges
      (target -1.4..1.4, angle -85..85, power 0.3..1.5 so shots still reach the net, spin 0..1). Shot interval unchanged.
   Cost: a few compares per extra puck per frame; cloned materials only for fading pucks. */
(function (root) {
  var B = root.Bubble, Q = String(location.search || ''); if (!B) return;
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F128 = { pxlife: qn('pxlife', 1.5), pxfade: qn('pxfade', .3), pxclean: qn('pxclean', 1), rnd: qn('rnd', 1), rndpmin: qn('rndpmin', .3), log: {}, rolls: [] };
  function boot() {
    var P = root.PRAC;
    if (!P || P._f128) return !!P;
    P._f128 = 1; F.P = P;
    var oStepX = P.stepX;
    P.stepX = function (dt) {
      var r = oStepX.apply(this, arguments); if (!(F.pxclean > 0)) return r;
      try { for (var k = P.extra.length - 1; k >= 0; k--) { var tk = P.extra[k], c = tk.rec, x = tk.sim;
          var sp = Math.hypot(x.v[0], x.v[1]), decided = (c && c.out) || tk.dead || (tk.t > .8 && sp < .06 && (x.z || 0) < .01);
          if (decided && tk.dec127 == null) { tk.dec127 = tk.t; F.log.decided = (F.log.decided || 0) + 1; }
          if (tk.dec127 != null) { var age = tk.t - tk.dec127; tk.fade128 = age < F.pxlife ? 1 : Math.max(0, 1 - (age - F.pxlife) / Math.max(.05, F.pxfade));
            if (tk.fade128 <= 0) { P.extra.splice(k, 1); F.log.removed = (F.log.removed || 0) + 1; } } } } catch (e) { if (!F.log.err) F.log.err = String(e); }
      return r;
    };
    var oFire = P.fire;
    P.fire = function (force, ov) {
      var S = P.S, roll = null;
      if (S && S.rapidRand && F.rnd > 0) { roll = { target: -1.4 + Math.random() * 2.8, angle: Math.round(-85 + Math.random() * 170), power: F.rndpmin + Math.random() * (1.5 - F.rndpmin), spin: Math.random() };
        if (ov && ov.height != null) roll.height = ov.height; ov = roll; }
      var p0 = S ? S.power : 0, s0 = S ? S.spin : 0;
      if (roll) { S.power = roll.power; S.spin = roll.spin; }
      var r; try { r = oFire.call(this, force, ov); } finally { if (roll) { S.power = p0; S.spin = s0; } }
      if (roll && r && P.cur) { P.cur.rnd128 = [+roll.target.toFixed(2), roll.angle, +roll.power.toFixed(2), +roll.spin.toFixed(2)]; F.rolls.push(P.cur.rnd128); if (F.rolls.length > 40) F.rolls.shift(); }
      return r;
    };
    // fade: give each extra-puck mesh its own material and apply the fade
    var iv = setInterval(function () { var R3 = root.R3 || (root.BHP && root.BHP.R3); if (!R3 || !R3.puck || !R3.scene) return; clearInterval(iv);
      var oRen = R3.gl.render.bind(R3.gl);
      R3.gl.render = function () { try { var par = R3.puck.parent, clones = par ? par.children.filter(function (m) { return m !== R3.puck && m.geometry === R3.puck.geometry; }) : [];
          clones.forEach(function (m, i) { var tk = P.extra[i]; if (!tk) return; var f = tk.fade128 == null ? 1 : tk.fade128; if (f < 1) { if (!m.userData.own128) { m.material = m.material.clone(); m.material.transparent = true; m.userData.own128 = 1; } m.material.opacity = f; } else if (m.userData.own128) m.material.opacity = 1; });
          // main puck: hide after its shot ended and the room is idle
          var mp = R3.puck, idle = P.ph === 'idle';
          if (F.pxclean > 0) { var now = performance.now() / 1000; if (!idle) { P._idleT128 = null;  if (mp.userData.own128 && mp.material.opacity < 1) mp.material.opacity = 1; }
            else { if (P._idleT128 == null) P._idleT128 = now; var a = now - P._idleT128; if (a > F.pxlife) { var f2 = Math.max(0, 1 - (a - F.pxlife) / Math.max(.05, F.pxfade)); if (!mp.userData.own128) { mp.material = mp.material.clone(); mp.material.transparent = true; mp.userData.own128 = 1; } mp.material.opacity = f2; if (f2 <= 0) mp.visible = false; } } }
        } catch (e) { if (!F.log.errR) F.log.errR = String(e); }
        var r = oRen.apply(null, arguments);
        return r; }; }, 200);
    return true;
  }
  if (!boot()) { var n = 0, t = setInterval(function () { if (boot() || ++n > 100) clearInterval(t); }, 100); }
})(window);
