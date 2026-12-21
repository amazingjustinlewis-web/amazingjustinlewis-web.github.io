/* RED DEER RICH v0.7.17 (TV): loaded last on index_v0717.html, after polish_tv_v0716.js (widescreen, 1.4x tokens, fact cards, instant Disconnected clear all stay).
   Nothing from v0.7.16 or older is edited: this file wraps the live objects after the host has booted. ES5 on purpose (old TV browsers).
   1. SMACK is off for now: the TV drops latPing / latPong / smackTap before any other handler (they were the 30/sec "machine-gun" traffic),
      and RDRSmack becomes inert (no plan, no cues, no taps, nothing drawn).
   2. Bigger board characters: the people drawn by RDRWalkers.draw are ~1.55x taller and stand on a crisp player-colour ring; board tokenR is x1.8/1.4. */
(function (w) {
  'use strict';
  var D = w.document;
  var PEOPLE_SCALE = 1.55, TOKEN_MULT = 1.8 / 1.4;
  var DROP = { latPing: 1, latPong: 1, smackTap: 1 };

  // ------------------------------------------------------------------ 1. smack off
  function killSmack() {
    var S = w.RDRSmack; if (!S) return false;
    if (S._v0717Off) return true;
    S._v0717Off = true;
    S.plan = function () { return []; };
    S.fire = function () {}; S.onTap = function () {}; S.drawCues = function () {}; S.cueFor = function () { return null; };
    try { S.lastHit = null; } catch (e) {}
    return true;
  }
  var wrapped = null;
  function guardNet() {
    var R = w.RDR, net = R && R.net && R.net(); if (!net || !net.o) return false;
    var o = net.o;
    if (o.onMessage === wrapped) return true;                  // still outermost
    var inner = o.onMessage;
    wrapped = function (conn, m) {
      if (m && DROP[m.t]) return;                              // silently dropped: no reply, no log, no toast
      return inner.apply(this, arguments);
    };
    o.onMessage = wrapped;
    return true;
  }
  // 500 ms poll: later wrappers (installed by other TV files after boot) must never end up outside ours
  setInterval(function () { try { guardNet(); killSmack(); } catch (e) {} }, 500);

  // ------------------------------------------------------------------ 2. bigger people with a player-colour ring at the feet
  function installPeople() {
    var W = w.RDRWalkers; if (!W || typeof W.draw !== 'function') return false;
    if (W._v0717People) return true;
    W._v0717People = true;
    var baseDraw = W.draw;
    W.draw = function (rnd, nowWall) {
      var PPL = w.RDRPeople, root = D.documentElement;
      if (!PPL || typeof PPL.draw !== 'function' || root.classList.contains('ph')) return baseDraw.apply(this, arguments);
      var prev = PPL.draw;
      PPL.draw = function (c, x, y, h, look, o) {
        var ghost = o && o.alpha != null && o.alpha < 1;
        if (!ghost && o && o.badge) {
          var rx = h * 0.2 * PEOPLE_SCALE, ry = rx * 0.34, lw = Math.max(2.5, h * 0.03 * PEOPLE_SCALE);
          c.save();
          c.lineWidth = lw + 3; c.strokeStyle = 'rgba(12,8,20,0.85)';
          c.beginPath(); c.ellipse(x, y + ry * 0.15, rx, ry, 0, 0, 7); c.stroke();
          c.lineWidth = lw; c.strokeStyle = o.badge; c.fillStyle = 'rgba(12,8,20,0.18)';
          c.beginPath(); c.ellipse(x, y + ry * 0.15, rx, ry, 0, 0, 7); c.fill(); c.stroke();
          c.restore();
        }
        return prev.call(this, c, x, y, ghost ? h : h * PEOPLE_SCALE, look, o);
      };
      try { return baseDraw.apply(this, arguments); }
      finally { PPL.draw = prev; }
    };
    return true;
  }
  function installTokens() {
    var rnd = w.RDR && w.RDR.render; if (!rnd) return false;
    if (rnd._v0717Tokens) return true;
    rnd._v0717Tokens = true;
    var baseR = rnd.tokenR;
    rnd.tokenR = function () { return baseR.call(this) * (D.documentElement.classList.contains('ph') ? 1 : TOKEN_MULT); };
    return true;
  }

  var tries = 0;
  (function boot() {
    var a = installPeople(), b = installTokens(), c = guardNet(), d = killSmack();
    if (!(a && b && c && d) && tries++ < 120) setTimeout(boot, 250);
  })();
  w.RDRv0717 = { guardNet: guardNet, killSmack: killSmack, scale: PEOPLE_SCALE };
})(window);
