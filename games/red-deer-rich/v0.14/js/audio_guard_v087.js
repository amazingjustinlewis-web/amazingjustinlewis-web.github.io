/* RED DEER RICH phone controller v0.8.7 (Red Deer Rich v0.7.18): audio safety net, loaded FIRST on controller_v087.html.
   Audit of controller_v086.js / polish_pad_v086.js / sfx.js: every one-shot SFX voice already has a .stop() and an envelope that ends at ~0 and the phone never starts the TV
   "band" (looping oscillators + looping noise). This guard makes it impossible anyway: any OscillatorNode / AudioBufferSourceNode that is still running a few seconds after
   start() is force-stopped and disconnected, so a stray tone can never be left humming on the speaker. */
(function (w) {
  'use strict';
  var MAX = { createOscillator: 6000, createBufferSource: 8000 }, stats = { guarded: 0, forced: 0 };
  function hook(Proto, name) {
    var orig = Proto && Proto[name]; if (typeof orig !== 'function' || orig._v087) return;
    Proto[name] = function () {
      var node = orig.apply(this, arguments), st = node.start;
      node.start = function () {
        var self = this, r = st.apply(self, arguments); stats.guarded++;
        setTimeout(function () { stats.forced++; try { self.stop(); } catch (e) {} try { self.disconnect(); } catch (e) {} }, MAX[name]);
        return r;
      };
      return node;
    };
    Proto[name]._v087 = true;
  }
  ['AudioContext', 'webkitAudioContext'].forEach(function (k) { var C = w[k]; if (C && C.prototype) { hook(C.prototype, 'createOscillator'); hook(C.prototype, 'createBufferSource'); } });
  w.RDRAudioGuard = stats;
})(window);
