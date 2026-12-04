/* v0.9.99: goalie / view add-ons loaded after v0995.js.
   - GM2 mode 7 (high catch: J_tallStretch via the v0999_gk layer, 1-2 frames) + 1-2 frame drop.
   - Arm safety net: a goalie NEVER keeps the proxy glove-grab (jersey box + dark sphere). view3d_v0999 no longer builds it; this sweeps anyway
     (every place() call: live, replay frames, any extra view instance, GLB / LOD swaps) and removes any arm-shaped group left on a goalie, and hides it on posed skaters.
   - Extra goalie colliders for the sim: head, blocker hand, both forearms (BH_GOALIE.colliders).
   - Puck shadow follows the visual puck mesh, not the collider (BH_fixShadow, also called by the practice room after its own puck scaling). */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, THREE = root.THREE; if (!R3 || !B) return;
  function hookGM2() {
    var G = R3.GM2; if (!G || G._v0999) return; G._v0999 = 1; G.lab = G.lab.slice(); G.fr = G.fr.slice();
    G.lab[7] = 'G_ready'; G.fr[7] = 2; G.lab[8] = 'G_lowblock'; G.fr[8] = 10;   // 8 = BLOCK (upright, pads straight down); its blend length follows the pose ease dial G.fr[5] = Math.min(G.fr[5] || 2, 2);
  }
  hookGM2();
  function isArm(o) { if (!o || !o.isGroup || o.children.length !== 2) return false; var a = o.children[0], b = o.children[1];
    return a.geometry && b.geometry && a.geometry.type === 'BoxGeometry' && b.geometry.type === 'SphereGeometry' && a.geometry.parameters.height === .022; }
  function sweep(view) {
    if (!view || !view.pl) return;
    for (var i = 0; i < view.pl.length; i++) { var p = view.pl[i]; if (!p) continue; var tr = B.TR && B.TR[i], isG = tr && tr.k === 'G', ud = p.userData || {};
      if (isG) { if (ud.arm) { if (ud.arm.parent) ud.arm.parent.remove(ud.arm); ud.arm = null; } for (var c = p.children.length - 1; c >= 0; c--) if (isArm(p.children[c])) p.remove(p.children[c]); }
      else if (ud.sk && ud.arm) ud.arm.visible = false; }
    root.BH_ARMS = (root.BH_ARMS || 0);
  }
  function hookPlace(R) {
    if (!R || !R.prototype || R.prototype._v0999) return; R.prototype._v0999 = 1; var o = R.prototype.place;
    R.prototype.place = function (st) { var r = o ? o.apply(this, arguments) : undefined; sweep(this); fixShadow(this, st); return r; };
  }
  hookPlace(R3);
  function fixShadow(view, st) {
    var pk = view && view.puck, sh = view && view.pshad; if (!pk || !sh || !pk.geometry || !sh.geometry || !pk.geometry.parameters || !sh.geometry.parameters) return;
    var pr = pk.geometry.parameters.radiusTop, sr = sh.geometry.parameters.radius, h = (st && st.z) || 0; if (!(pr > 0 && sr > 0)) return;
    // The shadow disc's own radius is built from the sim (collider) radius B.PR, while the puck mesh is the full-size model (2x PR with the collider at x0.50), and every older
    // wrapper scaled the shadow from PR. So the shadow was ~half the puck's width and never followed the puck's squash. Now: shadow width = the puck mesh's actual world width x1.08 (a hair of spread when high).
    sh.scale.setScalar(Math.max(.01, pk.scale.x * (pr / sr) * 1.08 * (1 + Math.max(0, h) * 1.5)));
  }
  root.BH_fixShadow = fixShadow;
  // extra colliders
  var _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
  function sph(view, k, names, r) { for (var n = 0; n < names.length; n++) { var b = k.gk && k.gk.b && k.gk.b[names[n]]; if (b) { b.getWorldPosition(_v); view.G.worldToLocal(_v2.copy(_v)); return [_v2.z, _v2.x, _v2.y, r]; } } return null; }
  function hookCol() {
    var G = root.BH_GOALIE; if (!G || !G.colliders || G._v0999) return; G._v0999 = 1; var oc = G.colliders;
    G.colliders = function (i) { var c = oc(i); if (!c) return c; var view = root.BH_GK || (root.BHT && root.BHT.R3) || root.R3; var k = view && view.pl && view.pl[i] && view.pl[i].userData.sk; if (!k || !k.gk || !view.G) return c;
      c.head = sph(view, k, ['Head'], .026); c.blocker = sph(view, k, ['GK_Blocker', 'Hand_R'], .02); c.armL = sph(view, k, ['LowerArm_L'], .015); c.armR = sph(view, k, ['LowerArm_R'], .015); return c; };
  }
  hookCol();
  var n = 0, iv = setInterval(function () { hookGM2(); hookCol(); if (root.BHT && root.BHT.R3 && root.BHT.R3.constructor) hookPlace(root.BHT.R3.constructor); if (++n > 80) clearInterval(iv); }, 100);
  root.BH999 = { sweep: sweep, high: 'J_tallStretch', isArm: isArm };
})(window);
