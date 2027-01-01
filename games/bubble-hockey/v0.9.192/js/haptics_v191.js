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

  // v0.9.191 fight haptics. kind 'land' or 'take', x in 0..1. Tuning lives in FIGHT_TUNING_V191 (fight_sim).
  H.fightLog = [];
  H.fight = function (kind, x) {
    var B = root.Bubble, T = (B && B.FIGHT_TUNING_V191) || {};
    x = Math.max(0, Math.min(1, x || 0));
    var pat;
    if (kind === 'land') {
      var g = Math.pow(x, T.HAP_LAND_GAMMA || 1.3);
      pat = [Math.round((T.HAP_LAND_MIN_MS || 9) + ((T.HAP_LAND_MAX_MS || 30) - (T.HAP_LAND_MIN_MS || 9)) * g)];
    } else {
      var f = Math.pow(x, T.HAP_TAKE_GAMMA || 0.9);
      var total = (T.HAP_TAKE_MIN_MS || 60) + ((T.HAP_TAKE_MAX_MS || 380) - (T.HAP_TAKE_MIN_MS || 60)) * f;
      var n = Math.round((T.HAP_TAKE_PULSES_MIN || 2) + ((T.HAP_TAKE_PULSES_MAX || 5) - (T.HAP_TAKE_PULSES_MIN || 2)) * f);
      // pulses get shorter and gaps tighter toward the end (a rattled head)
      var w = [], sum = 0;
      for (var i = 0; i < n; i++) { var wi = 1 - 0.6 * (i / Math.max(1, n - 1)); w.push(wi, i < n - 1 ? wi * 0.45 : 0); }
      for (var j = 0; j < w.length; j++) sum += w[j];
      pat = w.map(function (v) { return Math.round(total * v / sum); });
      if (pat[pat.length - 1] === 0) pat.pop();
    }
    H.fightLog.push([kind, +x.toFixed(2), JSON.stringify(pat)]); if (H.fightLog.length > 40) H.fightLog.shift();
    if (OFF || !H.native) return false;
    // Fight haptics have full default strength; only an explicit ?hapticscale changes them.
    var fs = (T.HAP_FIGHT_SCALE == null ? 1 : T.HAP_FIGHT_SCALE);
    if (/[?&]hapticscale=/.test(Q)) fs *= qn('hapticscale', 1);
    if (!(fs > 0)) return false;
    var q = pat.map(function (v, j) { var r = Math.round(v * fs); return (j % 2 === 0 && v > 0) ? Math.max(6, r) : r; });
    try { return H.native(q); } catch (e) { return false; }
  };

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
