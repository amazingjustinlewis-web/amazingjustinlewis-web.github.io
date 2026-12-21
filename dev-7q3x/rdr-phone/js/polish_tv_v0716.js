/* RED DEER RICH v0.7.16 (TV): widescreen layout, 1.4x tokens with a dark outline, longer Red Deer fact cards with a slower fade,
   and an instant "Disconnected" badge clear. Loaded last on index_v0716.html. Nothing from v0.7.14 / v0.7.15 is edited:
   this file wraps the live objects (RDR.render, RDR.net()) after the host has booted. ES5 on purpose (old TV browsers). */
(function (w) {
  'use strict';
  var D = w.document, root = D.documentElement;
  var TOKEN_SCALE = 1.4, HOLD_MULT = 1.5, FADE_MULT = 2;

  // ------------------------------------------------------------------ 1. widescreen layout (board flush left, side panel takes the rest)
  function wideLayout(W, H) {
    var top = H * 0.064, pad = Math.max(6, Math.round(H * 0.0085));
    var avail = H - top - pad * 2;
    var size = Math.floor(Math.min(avail, W - W * 0.24 - pad * 3));
    if (size < 120) size = Math.max(60, Math.floor(avail));
    var x = pad, y = Math.floor(top + pad + (avail - size) / 2);
    var side = Math.max(Math.floor(W * 0.24), Math.floor(W - (x + size) - pad));
    return { box: { x: x, y: y, size: size }, side: side };
  }
  function installLayout() {
    var rnd = w.RDR && w.RDR.render; if (!rnd) return false;
    if (rnd._v0716Layout) return true;
    rnd._v0716Layout = true;
    var base = Object.getPrototypeOf(rnd).layout;
    function mine(W, H, box, dpr) {
      W = W || w.innerWidth; H = H || w.innerHeight;
      if (root.classList.contains('ph')) return base.call(rnd, W, H, box, dpr);   // phone-host mode keeps its own layout
      var L = wideLayout(W, H), st = root.style;
      st.setProperty('--bx', L.box.x + 'px'); st.setProperty('--by', L.box.y + 'px'); st.setProperty('--bs', L.box.size + 'px');
      st.setProperty('--side', L.side + 'px');
      root.classList.toggle('rdr-wide', L.side >= 600 && L.side >= (H - H * 0.064) * 0.62);
      return base.call(rnd, W, H, L.box, dpr == null || dpr > 2 ? 1.5 : dpr);
    }
    // later wrappers (screens_tv_v01.js follower hook) assign rnd.layout = ...; keep ours in charge so their box math cannot undo it
    Object.defineProperty(rnd, 'layout', { configurable: true, get: function () { return mine; }, set: function (fn) { rnd._layoutOther = fn; } });
    try { w.dispatchEvent(new Event('resize')); } catch (e) { var ev = D.createEvent('Event'); ev.initEvent('resize', true, true); w.dispatchEvent(ev); }
    return true;
  }

  // ------------------------------------------------------------------ 2. bigger tokens with a crisp dark outline
  function installTokens() {
    var rnd = w.RDR && w.RDR.render; if (!rnd) return false;
    if (rnd._v0716Tokens) return true;
    rnd._v0716Tokens = true;
    var baseR = rnd.tokenR;
    rnd.tokenR = function () { return baseR.call(this) * (root.classList.contains('ph') ? 1 : TOKEN_SCALE); };
    var baseDraw = rnd.drawToken;
    rnd.drawToken = function (c, p, x, y, r, active, now) {
      if (r >= 9 && !root.classList.contains('ph')) {
        // dark halo + ring just outside the piece's own white edge: reads against any tile colour, tile ownership still shows around it
        c.save();
        c.fillStyle = 'rgba(12,8,20,0.38)'; c.beginPath(); c.arc(x, y, r * 1.3, 0, 7); c.fill();
        c.lineWidth = Math.max(2, r * 0.2); c.strokeStyle = 'rgba(12,8,20,0.92)'; c.beginPath(); c.arc(x, y, r * 1.1, 0, 7); c.stroke();
        c.restore();
      }
      return baseDraw.call(this, c, p, x, y, r, active, now);
    };
    return true;
  }

  // ------------------------------------------------------------------ 3. Red Deer fact cards: 1.5x hold, 2x fade
  function tuneFacts() {
    var C = w.RDR_CONFIG; if (!C || C._v0716Facts) return !!C;
    C._v0716Facts = true;
    C.cardHoldMs = Math.round((C.cardHoldMs || 12000) * HOLD_MULT);        // 12 s -> 18 s (every drawn card, incl. Secret Finds stories)
    if (C.storyHoldMs) C.storyHoldMs = Math.round(C.storyHoldMs * HOLD_MULT);
    C.fx = C.fx || {};
    C.fx.noteFadeMs = Math.round(Math.max(C.fx.noteFadeMs || 1400, 2800) * FADE_MULT);   // 2.8 s -> 5.6 s (CSS transition matches, see widescreen_v0716.css)
    return true;
  }

  // ------------------------------------------------------------------ 4. instant "Disconnected" clear
  function clearBadges(pid) {
    var sel = pid == null ? '.pcard .tag' : '.pcard[data-pid="' + pid + '"] .tag';
    var tags = D.querySelectorAll(sel);
    for (var i = 0; i < tags.length; i++) {
      var t = tags[i], card = t.closest ? t.closest('.pcard') : null; if (!card) continue;
      var p = playerOf(+card.getAttribute('data-pid'));
      if (!p || p.connected === false || p.aiTakeover) continue;
      var tx = (t.textContent || '').toLowerCase();
      if (tx === 'disconnected' || tx === 'offline' || tx === 'away, auto-playing' || tx === 'ai covering') t.parentNode.removeChild(t);
    }
  }
  function playerOf(pid) { var g = w.RDR && w.RDR.game; if (!g || !g.players) return null; for (var i = 0; i < g.players.length; i++) if (g.players[i].id === pid) return g.players[i]; return null; }
  function seatOf(conn) { var R = w.RDR, cl = R && R.clients && conn && conn._cid ? R.clients[conn._cid] : null; return cl && !cl.observer ? cl : null; }
  // before the host handler: a packet from a newer connection of a known seat adopts it when the old one is gone (otherwise the host drops the packet and the seat stays "away")
  function adopt(conn) {
    var cl = seatOf(conn); if (!cl) return;
    if (cl.conn !== conn && (!cl.conn || cl.conn.open === false)) cl.conn = conn;
    if (cl.conn === conn) cl.seen = Date.now();
  }
  // after the host handler: if the engine somehow still has the seat as not connected, flip it back now and clear the badge on the card at once
  function markLive(conn) {
    var cl = seatOf(conn); if (!cl || cl.conn !== conn) return;
    var p = playerOf(cl.pid);
    if (p && !p.ai && p.connected === false) {
      p.connected = true; p.offSince = 0; p.aiTakeover = null;
      try { w.RDR.game.changed(); } catch (e) {}
    }
    if (p) clearBadges(p.id);
  }
  function installNet() {
    var R = w.RDR, net = R && R.net && R.net(); if (!net || !net.o) return false;
    if (net._v0716) return true;
    net._v0716 = true;
    var o = net.o, orig = o.onMessage;
    o.onMessage = function (conn, m) {
      var r;
      try { adopt(conn); } catch (e) {}
      r = orig.apply(this, arguments);
      try { markLive(conn); } catch (e2) {}        // hello binds conn._cid, so also look after the original handler
      return r;
    };
    return true;
  }
  // belt and braces: whatever the engine says, a player flagged connected never shows a Disconnected / offline tag
  setInterval(function () { try { clearBadges(null); } catch (e) {} }, 250);

  // ------------------------------------------------------------------ boot (the host boots before this file loads; poll in case it is late)
  var tries = 0;
  (function boot() {
    var a = installLayout(), b = installTokens(), c = tuneFacts(), d = installNet();
    if (!(a && b && c && d) && tries++ < 120) setTimeout(boot, 250);
  })();
  w.RDRv0716 = { wideLayout: wideLayout, markLive: markLive, clearBadges: clearBadges };
})(window);
