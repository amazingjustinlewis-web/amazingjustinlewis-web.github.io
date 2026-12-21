/* RED DEER RICH v0.7.15: keep the TV -> phone replies on the PeerJS data channel.
   Root cause of "phone stuck on Joined!" in v0.7.10..v0.7.14:
   the phone opens a second, unreliable data channel labelled 'rdr-fast' (smack taps) right after its
   PeerJS connection opens. On the TV (the answering side) PeerJS listens with pc.ondatachannel and calls
   _initializeDataChannel() for EVERY incoming channel, so the 'rdr-fast' channel replaced the real PeerJS
   channel. From then on the TV sent welcome / state / pong (binary msgpack) over 'rdr-fast', where the phone
   only understands JSON strings, so the phone never got its lobby state and stayed on the Join screen.
   Fix: wrap the ondatachannel setter so a channel labelled 'rdr-fast' is never handed to PeerJS. The game's own
   addEventListener('datachannel') handler (net_v0714.js) still receives it, so fast smack taps keep working.
   Load after PeerJS and before any room is opened. net_v0714.js and ztp_net_v01.js are unchanged. */
(function (w) {
  'use strict';
  var PC = w.RTCPeerConnection; if (!PC || !PC.prototype || PC.prototype.__rdrFastChanFix) return;
  var d = Object.getOwnPropertyDescriptor(PC.prototype, 'ondatachannel');
  if (!d || !d.set || !d.get) return;
  Object.defineProperty(PC.prototype, 'ondatachannel', {
    configurable: true, enumerable: d.enumerable,
    get: function () { return this.__rdrOnDC !== undefined ? this.__rdrOnDC : d.get.call(this); },
    set: function (fn) {
      this.__rdrOnDC = fn;
      if (typeof fn !== 'function') return d.set.call(this, fn);
      var self = this;
      d.set.call(this, function (ev) {
        if (ev && ev.channel && ev.channel.label === 'rdr-fast') { w.__rdrFastChanSkipped = (w.__rdrFastChanSkipped || 0) + 1; return; }
        return fn.call(self, ev);
      });
    }
  });
  PC.prototype.__rdrFastChanFix = true;
})(window);
