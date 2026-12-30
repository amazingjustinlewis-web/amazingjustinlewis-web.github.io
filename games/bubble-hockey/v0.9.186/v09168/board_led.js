/* Bubble Hockey v0.9.155 — Board-base LED ring (zero real lights, 3 meshes, all MeshBasicMaterial / additive vertex colours)
   Justin: "a really bright, thin LED light around the base of the boards that diffuses in all directions, lights the sponsor ads, and feathers onto the ice so it never
   disappears into blackness behind the spotlight". Built once per view (phone, TV, practice) after the rink group exists. ?led=0 disables, ?ledk=1.0 scales the glow.
     1. led_strip : thin bright emissive ribbon on the inner board face at the base (the LED itself)
     2. led_wall  : additive vertical gradient up the board face (lifts the sponsor boards / board face a little)
     3. led_ice   : additive flat gradient feathering inward onto the ice perimeter (bright at the wall, fades to nothing ~0.16 in)
   Colours follow a soft cool white; the two ends tint toward the team colours (red / blue) so it also reads as possession-neutral team lighting. */
(function (root) {
  'use strict';
  var B = root.Bubble, T = root.THREE; if (!B || !T) return;
  var Q = String((root.location && root.location.search) || '');
  if (/[?&]led=0(?:&|$)/.test(Q)) return;
  var km = /[?&]ledk=([\d.]+)/.exec(Q), K = km ? parseFloat(km[1]) : 1;
  var L = B.L || 2, W = 1, M = 0.026, RAD = 0.12;
  function path() {   /* rounded rectangle in (rink-x across, rink-y along) coords, inset M, counter-clockwise, ~96 points */
    var pts = [], n = 10, x0 = M, x1 = W - M, y0 = M, y1 = L - M, cs = [[x1 - RAD, y0 + RAD, -90], [x1 - RAD, y1 - RAD, 0], [x0 + RAD, y1 - RAD, 90], [x0 + RAD, y0 + RAD, 180]];
    cs.forEach(function (c) { for (var i = 0; i <= n; i++) { var a = (c[2] + 90 * i / n) * Math.PI / 180; pts.push([c[0] + Math.cos(a) * RAD, c[1] + Math.sin(a) * RAD]); } });
    pts.push(pts[0].slice()); return pts;
  }
  function tint(y) { var e = Math.max(0, Math.min(1, (y - L / 2) / (L / 2))), end = Math.abs(e * 2 - 0); var r = 1, g = 1, b = 1; if (y < .5) { var k = (.5 - y) / .5 * .25; g -= k * .55; b -= k * .55; } else if (y > L - .5) { var k2 = (y - (L - .5)) / .5 * .25; r -= k2 * .55; g -= k2 * .25; } return [r, g, b]; }
  function ribbon(pts, y0, y1, inset0, inset1, c0, c1, kind) {   /* kind 'wall' = vertical face, 'ice' = flat. Inward normal from the loop centre. */
    var pos = [], col = [], idx = [], cx = W / 2, cy = L / 2, N = pts.length;
    for (var i = 0; i < N; i++) {
      var p = pts[i], dx = cx - p[0], dy = cy - p[1], m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
      /* rink (x,y) -> local (X=y, Z=x) */
      var t = tint(p[1]);
      [[inset0, y0, c0], [inset1, y1, c1]].forEach(function (s) { pos.push(p[1] + dy * s[0], s[1], p[0] + dx * s[0]); col.push(t[0] * s[2], t[1] * s[2], t[2] * s[2]); });
      if (i < N - 1) { var a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); return g;
  }
  function build(v) {
    var G = v.G; if (!G || v._led153) return; var pts = path();
    var mk = function (geo, add, name, ro) { var m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: !!add, blending: add ? T.AdditiveBlending : T.NormalBlending, depthWrite: false, fog: false })); m.name = name; m.renderOrder = ro; m.frustumCulled = false; G.add(m); return m; };
    var strip = mk(ribbon(pts, .0035, .0075, 0, 0, 1.0, 1.0), false, 'led_strip', 6);
    strip.material.depthWrite = true; strip.material.transparent = false;
    var wall = mk(ribbon(pts, .0035, .046, 0, 0, .40 * K, 0), true, 'led_wall', 7);
    wall.material.polygonOffset = true; wall.material.polygonOffsetFactor = -2; wall.material.polygonOffsetUnits = -2;
    var ice = mk(ribbon(pts, .0032, .0032, 0, .17, .34 * K, 0), true, 'led_ice', 5);
    ice.material.polygonOffset = true; ice.material.polygonOffsetFactor = -2; ice.material.polygonOffsetUnits = -2;
    v._led153 = { strip: strip, wall: wall, ice: ice }; B.LED153 = { built: (B.LED153 && B.LED153.built || 0) + 1 };
  }
  var n = 0, iv = setInterval(function () { var v = B._r3; if (v && v.G && v.scene) { build(v); if (v._led153) clearInterval(iv); } else if (++n > 400) clearInterval(iv); }, 250);
})(window);
