/* ORBIT BRAWL v0.24 FX additions (loads after fx_v23.js, which stays untouched): a WIDER tapered throttle. Width ~8 px at neutral zero (the pinch), ~40 px at max thrust, ~19 px at full reverse. */
(function (root) {
  'use strict';
  var FX = root.OrbitFX23; if (!FX) return;
  FX.THR_W = { ZERO: 8, MAX: 40, REV: 19 };
  FX.thrW = function (v, tmin) { var W = FX.THR_W, k = v >= 0 ? Math.min(1, v) : Math.min(1, v / tmin); return v >= 0 ? W.ZERO + (W.MAX - W.ZERO) * k : W.ZERO + (W.REV - W.ZERO) * k; };
  var base = FX.drawThrottle;
  FX.drawThrottle = function (hx, o) { base(hx, o); var cx = o.x, top = o.top, h = o.h, zero = top + h * (1 / (1 - o.tmin));
    hx.save(); hx.fillStyle = '#fff'; hx.fillRect(cx - 15, zero - 1, 30, 2);   // wider zero tick
    if (o.active) { hx.strokeStyle = '#ffffff44'; hx.strokeRect(cx - 28, top - 6, 56, h + 12); } hx.restore(); };
})(window);
