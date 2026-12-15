/* v0.9.139 b3: fix risk scaling. The b2 risk code multiplied each AI skater's off-lane offset by the risk factor EVERY step,
   so offsets compounded (risk 1.8 pushed skaters ~2-4 rink units off lane; Foxes at risk 1.3 ~0.7-1.3).
   b3 keeps the unscaled offset per skater: before the step it restores the unscaled value, after the step it saves the new
   unscaled value and applies risk once (and caps the result at the normal off-lane limit CHK .16 x 2).
   Cost: a few operations per AI skater per step. */
(function (root) {
  var B = root.Bubble, S = B.Sim.prototype, TR = B.TR; if (S._b3) return; S._b3 = 1;
  var LG = B.log139b3 = {};
  var oStep = S.step;
  S.step = function (dt) {
    var U = this._riskU3;
    try { if (U && this.o) for (var i = 0; i < 12; i++) if (U[i] && this.o[i]) { this.o[i][0] = U[i][0]; this.o[i][1] = U[i][1]; } } catch (e) {}
    var r = oStep.apply(this, arguments);
    try {
      if (!(dt > 0) || !this.o || !this.aiT138) return r;
      var F = B.F139 || {}, U2 = this._riskU3 = this._riskU3 || [];
      for (var k = 0; k < 12; k++) {
        var t = TR[k].t; if (!this.o[k]) continue;
        if (!this.ai || !this.ai[t] || TR[k].k === 'G' || this.dn[k] > 0) { U2[k] = null; continue; }
        var m = this.aiT138[t]; if (!m) { U2[k] = null; continue; }
        var risk = 1 + (m.tr.risk - 1) * (F.airisk != null ? F.airisk : 1);
        U2[k] = [this.o[k][0], this.o[k][1]];
        if (risk !== 1) { var x = this.o[k][0] * risk, y = this.o[k][1] * risk, mm = Math.hypot(x, y), lim = .32;
          if (mm > lim) { x *= lim / mm; y *= lim / mm; }
          this.o[k][0] = x; this.o[k][1] = y; }
      }
    } catch (e) { if (!LG.err) LG.err = String(e); }
    return r; };
})(window);
