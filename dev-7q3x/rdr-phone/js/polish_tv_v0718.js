/* RED DEER RICH v0.7.18 (TV): loaded last on index_v0718.html, after polish_tv_v0716.js and polish_tv_v0717.js (everything from those stays).
   Nothing from v0.7.17 or older is edited: this file wraps / overrides the live objects after the host has booted. ES5 on purpose (old TV browsers).
   1. Full-height board: the top banner is gone (the logo / title / round info live in #sideHead, top of the side panel), the board starts a little headroom below the top of the screen so
      top-row walkers' heads are never clipped.
   2. Property tiles: an owned tile's colour highlight is doubled in feather and fades out toward the back (outer) edge, so it covers about the front half of the tile plus the triangular tab.
      A tapped tile (My Stuff) now bounces as ONE piece: square + triangle + its owner highlight hop together.
   3. CEMENTED deals: a phone trade / counter message with cement:true marks the deal final on the TV engine (no counter-edits), and the flag (cem) rides along in the state sent to the phones. */
(function (w) {
  'use strict';
  var D = w.document, root = D.documentElement;
  var HEADROOM = 0.08;                   // fraction of the screen height kept clear above the board (walker heads on the top row)
  var FEATHER_MULT = 2;                  // doubled inward feather on owned-tile highlights
  var FULL_TO = 0.22, ZERO_AT = 0.74;    // highlight: full colour to 22% of the tile depth (from the front edge), gone by 74%

  // ------------------------------------------------------------------ 1. layout: board all the way up
  function wideLayout(W, H) {
    var head = Math.round(H * HEADROOM), pad = Math.max(6, Math.round(H * 0.0085));
    var avail = H - head - pad;
    var size = Math.floor(Math.min(avail, W - W * 0.24 - pad * 3));
    if (size < 120) size = Math.max(60, Math.floor(avail));
    var x = pad, y = head + Math.floor((avail - size) / 2);
    var side = Math.max(Math.floor(W * 0.24), Math.floor(W - (x + size) - pad));
    return { box: { x: x, y: y, size: size }, side: side };
  }
  function installLayout() {
    var rnd = w.RDR && w.RDR.render; if (!rnd || !rnd._v0716Layout) return false;
    if (rnd._v0718Layout) return true;
    rnd._v0718Layout = true;
    var base = Object.getPrototypeOf(rnd).layout;
    function mine(W, H, box, dpr) {
      W = W || w.innerWidth; H = H || w.innerHeight;
      if (root.classList.contains('ph')) return base.call(rnd, W, H, box, dpr);
      var L = wideLayout(W, H), st = root.style;
      st.setProperty('--bx', L.box.x + 'px'); st.setProperty('--by', L.box.y + 'px'); st.setProperty('--bs', L.box.size + 'px');
      st.setProperty('--side', L.side + 'px');
      root.classList.toggle('rdr-wide', L.side >= 600 && L.side >= H * 0.62);
      return base.call(rnd, W, H, L.box, dpr == null || dpr > 2 ? 1.5 : dpr);
    }
    Object.defineProperty(rnd, 'layout', { configurable: true, get: function () { return mine; }, set: function (fn) { rnd._layoutOther = fn; } });
    try { w.dispatchEvent(new Event('resize')); } catch (e) { var ev = D.createEvent('Event'); ev.initEvent('resize', true, true); w.dispatchEvent(ev); }
    return true;
  }

  // zoom-follow camera: while zoomed, the board layers (static board in the frame, then the walkers overlay in tv077_boot) are each clipped to the board square, which would
  // slice the heads of top-row walkers at the board edge. While the camera is zoomed, every board-square clip is opened upward into the headroom above the board.
  function installClip() {
    var rnd = w.RDR && w.RDR.render; if (!rnd || !rnd.cv) return false;
    if (rnd._v0718Clip) return true;
    var ctx = rnd.cv.getContext('2d'); if (!ctx) return false;
    rnd._v0718Clip = true;
    var origRect = ctx.rect;
    ctx.rect = function (x, y, w2, h2) {
      if (arguments.length === 4 && x === rnd.bx && y === rnd.by && w2 === rnd.S && h2 === rnd.S && rnd.by > 0 && rnd.cam && rnd.cam.z > 1.002) return origRect.call(this, x, 0, w2, y + h2);
      return origRect.apply(this, arguments);
    };
    return true;
  }

  // ------------------------------------------------------------------ 2. tile highlight (feathered, front half + tab) and one-piece bounce
  function rgba(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')'; }
  function polyPath(c, pts) { c.beginPath(); for (var k = 0; k < pts.length; k++) { if (k) c.lineTo(pts[k][0], pts[k][1]); else c.moveTo(pts[k][0], pts[k][1]); } c.closePath(); }
  // linear gradient from the FRONT of the tile (tab tip, or the inner edge when there is no tab) to the BACK (outer edge): full colour, then fading to nothing
  function fadeGrad(c, rnd, i, rgb, alpha, ox, oy) {
    var r = rnd.rect(i), x = ox + r.x, y = oy + r.y, tab = rnd.hasTab(i) ? rnd.tabDepth() : 0, D0, x0, y0, x1, y1;
    if (r.side === 'b') { D0 = r.h; x0 = x1 = x; y0 = y - tab; y1 = y + r.h; }
    else if (r.side === 't') { D0 = r.h; x0 = x1 = x; y0 = y + r.h + tab; y1 = y; }
    else if (r.side === 'l') { D0 = r.w; y0 = y1 = y; x0 = x + r.w + tab; x1 = x; }
    else { D0 = r.w; y0 = y1 = y; x0 = x - tab; x1 = x + r.w; }
    var L = tab + D0, g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, rgba(rgb, alpha)); g.addColorStop(Math.min(0.99, (tab + FULL_TO * D0) / L), rgba(rgb, alpha));
    g.addColorStop(Math.min(0.999, (tab + ZERO_AT * D0) / L), rgba(rgb, 0)); g.addColorStop(1, rgba(rgb, 0));
    return g;
  }
  // one owned tile's highlight at board offset (ox, oy); the canvas may already be transformed (bounce)
  function ownerHL(rnd, c, i, col, a, ox, oy) {
    var CFG = w.RDR_CONFIG || {}, L = CFG.ownerLine || {}, wd = rnd.w;
    var lw = Math.max(2.5, wd * (L.line || 0.085)), fw = Math.max(3, wd * (L.feather || 0.12) * FEATHER_MULT);
    var steps = rnd.rung >= 4 ? 1 : rnd.rung >= 2 ? 2 : (L.steps || 4), sw = fw / steps, r = rnd.rect(i), x = ox + r.x, y = oy + r.y, k, fa;
    if (rnd.hasTab(i)) {
      var pts = rnd.silPts(i, ox, oy);
      c.save(); polyPath(c, pts); c.clip(); c.lineJoin = 'miter'; c.miterLimit = 10;
      for (k = steps - 1; k >= 0; k--) {
        fa = a * 0.6 * Math.pow(1 - (k + 0.5) / steps, 1.5) + (steps === 1 ? 0.12 : 0);
        c.strokeStyle = fadeGrad(c, rnd, i, col, +(fa * 0.6).toFixed(3), ox, oy); c.lineWidth = 2 * (lw + sw * (k + 1)); polyPath(c, pts); c.stroke();
      }
      c.strokeStyle = fadeGrad(c, rnd, i, col, a, ox, oy); c.lineWidth = 2 * lw; polyPath(c, pts); c.stroke();
      c.restore(); return;
    }
    c.strokeStyle = fadeGrad(c, rnd, i, col, a, ox, oy); c.lineWidth = lw; c.strokeRect(x + lw / 2, y + lw / 2, r.w - lw, r.h - lw);
    c.lineWidth = sw;
    for (k = 0; k < steps; k++) {
      var ins = lw + sw * (k + 0.5); fa = a * 0.6 * Math.pow(1 - (k + 0.5) / steps, 1.5) + (steps === 1 ? 0.12 : 0);
      c.strokeStyle = fadeGrad(c, rnd, i, col, +fa.toFixed(3), ox, oy); c.strokeRect(x + ins, y + ins, r.w - 2 * ins, r.h - 2 * ins);
    }
    if (col[0] + col[1] + col[2] < 160) { c.strokeStyle = fadeGrad(c, rnd, i, [255, 255, 255], +(0.75 * a).toFixed(2), ox, oy); c.lineWidth = 1; c.strokeRect(x + lw + 0.5, y + lw + 0.5, r.w - 2 * lw - 1, r.h - 2 * lw - 1); }
  }
  function pinged(rnd, i) { var l = rnd.pings; if (!l) return false; for (var k = 0; k < l.length; k++) if (l[k].sp === i) return true; return false; }
  function installTiles() {
    var rnd = w.RDR && w.RDR.render; if (!rnd || !rnd.silPts) return false;
    if (rnd._v0718Tiles) return true;
    rnd._v0718Tiles = true;
    rnd.drawOwners = function (c, now) {
      var g = this.g, CFG = w.RDR_CONFIG || {}, L = CFG.ownerLine || {};
      for (var i = 0; i < 40; i++) {
        var pr = g.props[i]; if (!pr || pr.owner < 0) continue;
        if (pinged(this, i)) continue;                     // a bouncing tile carries its own highlight (drawPings)
        var col = this.ownerRgb(i, now); if (!col) continue;
        ownerHL(this, c, i, col, pr.hocked ? (L.mortgagedAlpha || 0.45) : 1, this.bx, this.by);
      }
    };
    rnd.drawPings = function (c, now) {
      var list = this.pings; if (!list || !list.length) return;
      var CFG = w.RDR_CONFIG || {}, K = CFG.ping || {}, ms = K.ms || 1100, d = this.dpr, T = CFG.ownerTint || {}, self = this, g = this.g, L = CFG.ownerLine || {};
      this.pings = list.filter(function (q) {
        if (q.t0 == null) q.t0 = now;
        var k = (now - q.t0) / ms; if (k >= 1) return false;
        var sp = q.sp, r = self.rect(sp), cx = self.bx + r.x + r.w / 2, cy = self.by + r.y + r.h / 2;
        var nb = K.bounces || 4, hop = Math.abs(Math.sin(Math.PI * nb * Math.pow(k, 0.8))) * Math.pow(1 - k, 1.7);
        var lift = hop * self.w * (K.lift || 0.22), sc = 1 + 0.14 * hop;
        var rel = self.silPts(sp, 0, 0), abs = self.silPts(sp, self.bx, self.by), minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9, j;
        for (j = 0; j < rel.length; j++) { minx = Math.min(minx, rel[j][0]); miny = Math.min(miny, rel[j][1]); maxx = Math.max(maxx, rel[j][0]); maxy = Math.max(maxy, rel[j][1]); }
        var sx = Math.max(0, Math.floor(minx * d)), sy = Math.max(0, Math.floor(miny * d)), sw = Math.ceil((maxx - minx) * d) + 1, sh = Math.ceil((maxy - miny) * d) + 1;
        if (sx + sw > self.staticCv.width) sw = self.staticCv.width - sx; if (sy + sh > self.staticCv.height) sh = self.staticCv.height - sy;
        // shadow on the ground (tile + tab silhouette)
        c.save(); c.fillStyle = 'rgba(0,0,0,' + (0.3 * hop).toFixed(3) + ')'; polyPath(c, self.silPts(sp, self.bx + 2, self.by + 3)); c.fill(); c.restore();
        // the whole piece (square + triangle + highlight) lifts and scales together around the tile centre
        c.save(); c.translate(cx, cy - lift); c.scale(sc, sc); c.translate(-cx, -cy);
        c.save(); polyPath(c, abs); c.clip();
        c.drawImage(self.staticCv, sx, sy, sw, sh, self.bx + sx / d, self.by + sy / d, sw / d, sh / d);
        var pr = g.props[sp];
        if (pr && pr.owner >= 0) { var oc = self.ownerRgb(sp, now); if (oc) ownerHL(self, c, sp, oc, pr.hocked ? (L.mortgagedAlpha || 0.45) : 1, self.bx, self.by); }
        var flashA = Math.max(T.fill || 0, 0.62 * Math.pow(1 - k, 1.6));
        c.fillStyle = rgba(q.col, flashA.toFixed(3)); polyPath(c, abs); c.fill();
        c.restore();
        c.lineJoin = 'round'; var lwid = Math.max(3, self.w * 0.08);
        c.strokeStyle = 'rgba(255,255,255,' + (0.9 * (1 - k)).toFixed(3) + ')'; c.lineWidth = lwid + 3; polyPath(c, abs); c.stroke();
        c.strokeStyle = rgba(q.col, 1); c.lineWidth = lwid; polyPath(c, abs); c.stroke();
        c.restore();
        return true;
      });
    };
    return true;
  }

  // ------------------------------------------------------------------ 3. cemented deals (final offers)
  var wrappedIntent = null, wrappedSend = null;
  function guardTrades() {
    var R = w.RDR, g = R && R.game, net = R && R.net && R.net(); if (!g || typeof g.intent !== 'function') return false;
    if (g.intent !== wrappedIntent) {
      var inner = g.intent;
      wrappedIntent = function (pid, m) {
        if (m && (m.t === 'trade' || m.t === 'counter')) {
          if (m.t === 'counter') { var t0 = this.tradeById(m.id); if (t0 && t0.cemented && t0.status === 'open') return 'A cemented deal is final: accept or decline it.'; }
          var seq = this.tradeSeq, r = inner.apply(this, arguments);
          if (!r && m.cement === true) {
            var tr = m.t === 'trade' ? this.tradeById(seq) : this.tradeById(m.id);
            if (tr && tr.status === 'open' && tr.by === pid) { tr.cemented = true; if (typeof this.changed === 'function') this.changed(); }
          }
          return r;
        }
        return inner.apply(this, arguments);
      };
      g.intent = wrappedIntent;
    }
    if (net && typeof net.send === 'function' && net.send !== wrappedSend) {
      var innerSend = net.send;
      wrappedSend = function (conn, msg) {
        if (msg && msg.trades && msg.trades.length) {
          for (var i = 0; i < msg.trades.length; i++) { var t = g.tradeById(msg.trades[i].id); msg.trades[i].cem = t && t.cemented && t.status === 'open' ? 1 : 0; }
        }
        return innerSend.apply(this, arguments);
      };
      net.send = wrappedSend;
    }
    return true;
  }
  setInterval(function () { try { guardTrades(); } catch (e) {} }, 500);

  var tries = 0;
  (function boot() {
    var a = installLayout(), b = installTiles(), c = guardTrades(), e = installClip();
    if (!(a && b && c && e) && tries++ < 160) setTimeout(boot, 250);
  })();
  w.RDRv0718 = { headroom: HEADROOM, featherMult: FEATHER_MULT, guardTrades: guardTrades };
})(window);




