/* v0.9.100 MAIN GAME goalie / net defaults (Justin's liked practice settings), loaded after v0999.js on index / pad only (not the practice room, which sets its own dials):
   pose blend 1 frame for drop / high catch, fatigue reset 10 s, max slowdown 20% (per goalie), pose ease 0.35 s (pose delay 0.2 s, net stability .55, deflect .6, possession + momentum defaults live in sim_v09100.js).
   Main game net stays .154 x .112 (practice-only .160 x .076 is NOT applied); puck collider x0.50 / puckair / true-cylinder are NOT applied to the main game. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, K = root.BH994; if (!B || !R3 || !K || /practice/.test(root.location ? root.location.pathname : '')) return;
  var C = K.cfg; C.rateIn = 24; C.rateOut = 24 * .34; C.fTau = Math.max(.3, 10 / 3); C.ease = .35; root.BH_BLEND = 1;
  function gm2() { var G = R3.GM2; if (G && G.fr && !G._v09100) { G._v09100 = 1; G.fr[5] = 1; G.fr[7] = 1; } }
  gm2(); var n = 0, iv = setInterval(function () { gm2(); if (++n > 60) clearInterval(iv); }, 100);
  B.GK.poseDelay = B.GK.poseDelay == null ? .2 : B.GK.poseDelay; B.GK.poseEase = .35; B.GK.latSpdT = [0, 0];
  var o = R3.prototype.place;
  R3.prototype.place = function (st) { var r = o ? o.apply(this, arguments) : undefined;
    if (this.pl && !this.rep) { var F = [0, 0], base = (B.GK.latSpd0 = B.GK.latSpd0 || B.GK.latSpd);
      for (var i = 0; i < this.pl.length; i++) { var tr = B.TR && B.TR[i]; if (!tr || tr.k !== 'G') continue; var k = this.pl[i] && this.pl[i].userData.sk, g = k && k.gk; if (g && g.dbg994) F[tr.t] = Math.max(0, Math.min(1, g.dbg994[4] || 0)); }
      B.GK.latSpdT[0] = base * (1 - .2 * F[0]); B.GK.latSpdT[1] = base * (1 - .2 * F[1]); }
    return r; };
  root.BH100 = { on: true };
})(window);
