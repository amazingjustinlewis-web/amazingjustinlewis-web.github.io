/* Bubble Hockey v0.9.185 PHONE HAPTICS.
   All phone vibration goes through one wrapper. Everything is OFF except one event: the puck connecting with
   the skater the phone user is controlling under their thumb (puck lock/pickup onto the held skater, or grabbing
   a skater who already has the puck). That one is toned down ~50%: navigator.vibrate has no intensity, so the
   ON and OFF times are halved (never below 8 ms for an ON pulse).
   ?haptics=0 turns every vibration off. ?hapticscale=0.5 sets the multiplier for the allowed buzz. */
(function (root) {
  'use strict';
  var Q = String(root.location ? root.location.search : '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=([\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }
  var OFF = /[?&]haptics=0(?:&|$)/.test(Q);
  var SCALE = Math.max(0, qn('hapticscale', 0.5));
  var ALLOW = { gain: 1, grabcarrier: 1, lock: 1 };
  var H = root.BHHAPTICS185 = { off: OFF, scale: SCALE, allowed: [], blocked: [], native: null };
  var nav = root.navigator;
  try { H.native = nav && typeof nav.vibrate === 'function' ? nav.vibrate.bind(nav) : null; } catch (e) { H.native = null; }

  function scaled(p) {
    var a = Array.isArray(p) ? p : [Number(p) || 0];
    return a.map(function (x, j) { var v = Math.round(x * SCALE); return (j % 2 === 0 && x > 0) ? Math.max(8, v) : v; });
  }
  function fire(kind, p) {
    if (OFF || !ALLOW[kind] || !(SCALE > 0) || !H.native) { H.blocked.push([kind, JSON.stringify(p)]); if (H.blocked.length > 30) H.blocked.shift(); return false; }
    var q = scaled(p); H.allowed.push([kind, JSON.stringify(p), JSON.stringify(q)]); if (H.allowed.length > 30) H.allowed.shift();
    try { return H.native(q); } catch (e) { return false; }
  }
  H.fire = fire;

  // 1) Any direct navigator.vibrate() call (goals, fight stun buzz, buttons, UI) is silenced.
  if (nav && H.native) {
    try { nav.vibrate = function () { H.blocked.push(['navigator.vibrate', JSON.stringify(arguments[0])]); if (H.blocked.length > 30) H.blocked.shift(); return false; }; } catch (e) {}
  }

  // 2) The v0.9.137 haptic hub calls the native function directly, so wrap H.buzz itself and keep wrapping if it is replaced.
  function hookHub() {
    var B = root.Bubble, hub = B && B.HAP137; if (!hub || typeof hub.buzz !== 'function') return;
    if (hub.buzz._h185) return;
    var ob = hub.buzz;
    var w = function (kind, pat, force) {
      if (OFF || !ALLOW[kind]) { H.blocked.push([kind, JSON.stringify(pat)]); if (H.blocked.length > 30) H.blocked.shift(); return false; }
      // let the hub do its logging/throttle bookkeeping, but send nothing to the device from inside it
      var nat = hub.native; hub.native = function () { return true; };
      try { ob.call(hub, kind, pat, force); } finally { hub.native = nat; }
      return fire(kind, pat);
    };
    w._h185 = 1; hub.buzz = w;
  }
  // 3) Older helpers that call the captured native directly.
  function hookOld() {
    var B = root.Bubble; if (!B) return;
    if (B.hlockTick && !B.hlockTick._h185) { var f = function () { return fire('lock', [34, 50, 34]); }; f._h185 = 1; B.hlockTick = f; }
    if (root.BH_HAPTIC && root.BH_HAPTIC.buzz && !root.BH_HAPTIC.buzz._h185) { var g = function () { H.blocked.push(['BH_HAPTIC', '']); return false; }; g._h185 = 1; root.BH_HAPTIC.buzz = g; }
  }
  var n = 0, iv = setInterval(function () { hookHub(); hookOld(); if (++n > 150) clearInterval(iv); }, 100);
  hookHub(); hookOld();
})(window);
