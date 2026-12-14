/* v0.9.109: version handshake, finger-aim overlay, remote input smoothing + ping, first-game hints. */
(function (root) {
  var B = root.Bubble, Q = String(location.search || ''), path = location.pathname || '';
  var VER = '0.9.109';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function has(k) { return new RegExp('[?&]' + k + '=').test(Q); }
  function flag(k, defOn) { if (new RegExp('[?&]' + k + '=0(?:&|$)').test(Q)) return false; if (new RegExp('[?&]' + k + '=1(?:&|$)').test(Q)) return true; return !!defOn; }
  function padFile() {
    var n = (path.split('/').pop() || 'pad.html').split('?')[0];
    var m = /^index_v(\d+)\.html$/.exec(n); if (m) return 'pad_v' + m[1] + '.html';
    if (n === 'index.html' || n === '' || n === 'index') return 'pad.html';
    if (/^pad/.test(n)) return n;
    return 'pad.html';
  }
  function dirUrl() { return location.href.replace(/[^/]*([?#].*)?$/, ''); }
  function joinUrl(code) { return dirUrl() + 'pad.html?table=' + encodeURIComponent(code) + '&g=hockey'; }
  function matchUrl(code) {
    var extra = '';
    if (/[?&]local=1/.test(Q)) extra += '&local=1';
    var tok = (root.Kit && Kit.Q && Kit.Q.get('tok')) || '';
    if (tok) extra += '&tok=' + encodeURIComponent(tok);
    return dirUrl() + padFile() + '?table=' + encodeURIComponent(code) + '&g=hockey' + extra;
  }
  B.VER = VER; B.JOINURL = joinUrl; B.MATCHURL = matchUrl;

  /* ---------------- version handshake ---------------- */
  var HS = B.VERHS = { ver: VER, pad: padFile(), log: [], warn: [] };
  function showNote(txt, ms) {
    var el = document.getElementById('bh109note'); if (!el) { el = document.createElement('div'); el.id = 'bh109note'; el.style.cssText = 'position:fixed;left:50%;top:18%;transform:translate(-50%,0);z-index:70;background:rgba(8,12,28,.92);color:#ffd27a;border:1px solid #ffd27a;border-radius:14px;padding:14px 18px;font:700 16px system-ui,sans-serif;text-align:center;max-width:80vw;pointer-events:none'; document.body.appendChild(el); }
    el.textContent = txt; el.style.display = 'block'; if (ms) setTimeout(function () { if (el.textContent === txt) el.style.display = 'none'; }, ms);
  }
  function showHostWarn(name) {
    var id = 'bh109old'; var el = document.getElementById(id);
    if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = 'position:fixed;left:50%;bottom:8%;transform:translate(-50%,0);z-index:70;background:rgba(80,20,20,.92);color:#fff;border:1px solid #ff8a8a;border-radius:12px;padding:10px 14px;font:600 14px system-ui;text-align:center;max-width:86vw'; document.body.appendChild(el); }
    var n = (name || 'A player') + ' is on an old version'; if (HS.warn.indexOf(n) < 0) HS.warn.push(n);
    el.textContent = HS.warn.join(' · '); el.style.display = 'block';
  }
  function applyVer(p, d, host) {
    if (!p) return;
    var v = (d && (d.bhv || d.v)) || p.bhv || null, pad = (d && d.pad) || p.pad || null;
    p.bhv = v; p.pad = pad; p.bhSeen = Date.now();
    if (v && v === VER) { p.bhOk = 1; HS.log.push(['ok', p.name, v]); return; }
    var code = (host && host.code) || (root.Kit && Kit.lastHost && Kit.lastHost.code) || '';
    var href = matchUrl(code);
    try { if (p.conn && p.conn.send) p.conn.send({ t: 'bhredir', v: VER, href: href, pad: padFile() }); } catch (e) {}
    if (!v) { p.bhOld = 1; showHostWarn(p.name || 'A player'); HS.log.push(['old', p.name]); }
    else { HS.log.push(['mismatch', p.name, v, href]); }
  }
  function hookHost(h) {
    if (!h || !h.net || !h.net.o || h._v109) return; h._v109 = 1;
    var om = h.net.o.onMessage;
    h.net.o.onMessage = function (conn, d) {
      if (d && (d.t === 'bhver' || d.t === 'bhpa')) {
        var p = (h.players || []).filter(function (x) { return x.conn === conn || x.fast === conn; })[0];
        if (d.t === 'bhver') applyVer(p, d, h);
        if (d.t === 'bhpa' && p && d.t0) { p.rtt = Math.max(0, Date.now() - d.t0); }
        return;
      }
      if (d && d.t === 'hi') {
        var r = om.apply(this, arguments);
        var p = (h.players || []).filter(function (x) { return x.conn === conn || x.tok === d.tok; })[0];
        if (p) {
          if (d.bhv) applyVer(p, d, h);
          else setTimeout(function () { if (!p.bhv) applyVer(p, { bhv: null }, h); }, 1400);
        }
        return r;
      }
      /* remote drag smoothing: swallow follow-up drags, lerp in step */
      if (d && (d.t === 'drag' || d.t === 'grab') && RS.tau > 0) {
        var q = (h.players || []).filter(function (x) { return x.conn === conn || x.fast === conn; })[0];
        if (q && !q.local) {
          q._rs = q._rs || {};
          if (d.x != null) { q._rs.tx = d.x; q._rs.ty = d.y; }
          if (d.t === 'grab' || q._rs.x == null) { q._rs.x = d.x; q._rs.y = d.y; return om.apply(this, arguments); }
          q._rs.live = 1; return;
        }
      }
      if (d && (d.t === 'rel' || d.t === 'flick' || d.t === 'tap') && RS.tau > 0) {
        var q2 = (h.players || []).filter(function (x) { return x.conn === conn || x.fast === conn; })[0];
        if (q2 && q2._rs) q2._rs.live = 0;
      }
      return om.apply(this, arguments);
    };
    /* ping every 2s over the existing PeerJS data channel */
    if (h._pq109) clearInterval(h._pq109);
    h._pq109 = setInterval(function () {
      (h.players || []).forEach(function (p) {
        if (!p.on || p.local || !p.conn) return;
        try { p.conn.send({ t: 'bhpq', t0: Date.now() }); } catch (e) {}
      });
    }, 2000);
  }
  function hookPad(c) {
    if (!c || c._v109) return; c._v109 = 1;
    function wrapCl() {
      if (!c.cl || !c.cl.o || c.cl._v109) return; c.cl._v109 = 1;
      var os = c.cl.send.bind(c.cl);
      c.cl.send = function (m) { if (m && m.t === 'hi') { m.bhv = VER; m.pad = padFile(); } return os(m); };
      if (c.send) { var os2 = c.send.bind(c); c.send = function (m) { if (m && m.t === 'hi') { m.bhv = VER; m.pad = padFile(); } return os2(m); }; }
      var om = c.cl.o.onMessage;
      c.cl.o.onMessage = function (m) {
        if (m && m.t === 'bhpq') { try { c.cl.send({ t: 'bhpa', t0: m.t0 }); } catch (e) {} return; }
        if (m && m.t === 'bhredir' && m.href && !HS.reload) {
          var here = location.href.replace(/[?#].*$/, '').split('/').pop();
          var want = String(m.href).split('?')[0].split('/').pop();
          if (want && here === want && (m.v === VER || !m.v)) { HS.log.push(['redir-same']); return; }
          HS.reload = 1; showNote('Updating to match host…', 8000); HS.log.push(['redir', m.href]);
          setTimeout(function () { location.replace(m.href); }, 350);
          return;
        }
        if (m && m.t === 'bhver' && m.v && m.v !== VER && m.href) {
          c.cl.o.onMessage({ t: 'bhredir', href: m.href, v: m.v }); return;
        }
        return om.apply(this, arguments);
      };
      try { if (c.cl.status === 'online' || (c.cl.conn && c.cl.conn.open)) c.cl.send({ t: 'bhver', bhv: VER, v: VER, pad: padFile() }); } catch (e) {}
    }
    wrapCl();
    var oc = c.connect; if (oc) c.connect = function () { var r = oc.apply(this, arguments); setTimeout(wrapCl, 0); setTimeout(wrapCl, 400); return r; };
    setTimeout(wrapCl, 50); setTimeout(wrapCl, 500);
  }
  function hookAll() {
    hookHost(root.Kit && Kit.lastHost);
    hookHost(root.BHP && BHP.host);
    hookHost(root.BHT && BHT.host);
    hookPad(root.BHP && BHP.pad);
  }
  hookAll(); setTimeout(hookAll, 200); setTimeout(hookAll, 1000);
  var oHost = root.Kit && Kit.host; if (oHost) Kit.host = function () { var h = oHost.apply(this, arguments); hookHost(h); return h; };
  var oPad = root.Kit && Kit.pad; if (oPad) Kit.pad = function () { var c = oPad.apply(this, arguments); hookPad(c); return c; };

  /* ---------------- remote smoothing tick ---------------- */
  var RS = B.RSMOOTH = { tau: qn('rsmooth', .05), on: qn('rsmooth', .05) > 0 };
  if (B.Sim && B.Sim.prototype && !B.Sim.prototype._v109s) {
    B.Sim.prototype._v109s = 1;
    var oStep = B.Sim.prototype.step;
    B.Sim.prototype.step = function (dt) {
      var h = (root.BHP && BHP.host) || (root.BHT && BHT.host);
      if (h && RS.tau > 0 && dt > 0 && this === ((root.BHP && BHP.sim) || (root.BHT && BHT.sim))) {
        var a = 1 - Math.exp(-dt / RS.tau);
        (h.players || []).forEach(function (p) {
          var s = p._rs; if (!s || !s.live || s.tx == null || p.hand == null) return;
          s.x += (s.tx - s.x) * a; s.y += (s.ty - s.y) * a;
          try { this.input(p.tm, { t: 'drag', x: s.x, y: s.y }, p.hand, p.allow); } catch (e) {}
        }, this);
      }
      return oStep.apply(this, arguments);
    };
  }

  /* ---------------- ping readout ---------------- */
  var PING = B.PING = { on: flag('ping', true), el: null };
  function pingText(h) {
    var parts = [];
    (h.players || []).forEach(function (p) {
      if (!p.on || p.local) return;
      var ms = p.rtt, P = root.Perf, q;
      if ((ms == null || isNaN(ms)) && P && P.peers) {
        q = P.peers[p.id]; if (q && q.rtt) ms = q.rtt;
      }
      if (ms == null && P && typeof P.peer === 'function') { try { q = P.peer(p.id); if (q && q.rtt) ms = q.rtt; } catch (e) {} }
      parts.push((p.name || 'phone') + ' ' + (ms != null ? Math.round(ms) + ' ms' : '…'));
    });
    return parts.join('  ·  ');
  }
  function paintPing() {
    if (!PING.on) { if (PING.el) PING.el.style.display = 'none'; return; }
    var h = (root.BHP && BHP.host) || (root.BHT && BHT.host); if (!h) return;
    var t = pingText(h); if (!t) { if (PING.el) PING.el.style.display = 'none'; return; }
    if (!PING.el) { var el = PING.el = document.createElement('div'); el.id = 'bh109ping'; el.style.cssText = 'position:fixed;right:8px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:40;background:rgba(8,12,28,.72);color:#cde;border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:4px 8px;font:600 11px ui-monospace,system-ui;cursor:pointer'; el.title = 'tap to hide ping'; el.addEventListener('click', function () { PING.on = false; el.style.display = 'none'; }); document.body.appendChild(el); }
    PING.el.textContent = t; PING.el.style.display = 'block';
  }
  setInterval(paintPing, 500);

  /* ---------------- finger highlight (phone) ---------------- */
  function mkFingOverlay() {
    if (!/pad/.test(path) && !((root.BHP && BHP.V))) return;
    var cv = document.createElement('canvas'); cv.id = 'bh109fing'; cv.style.cssText = 'position:fixed;inset:0;z-index:8;pointer-events:none'; document.body.appendChild(cv);
    function loop() {
      requestAnimationFrame(loop);
      var V = root.BHP && BHP.V, st = root.BHP && BHP.st, dpr = root.devicePixelRatio || 1;
      var W = innerWidth, H = innerHeight; if (cv.width !== (W * dpr | 0) || cv.height !== (H * dpr | 0)) { cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
      var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      if (!V || !V.aimPx || !V.touchPx) return;
      var held = st && st.g && st.g.some && st.g.some(function (x) { return x >= 0; });
      var gi = -1; if (st && st.g) { for (var i = 0; i < st.g.length; i++) if (st.g[i] >= 0 && (V.team == null || (st.g[i] < 6 ? 0 : 1) === V.team || true)) { /* prefer my grab */ } }
      if (root.BHP && BHP.sim && BHP.sim.grab) {
        var team = V.team || 0, g = BHP.sim.grab[team]; if (g >= 0) gi = g;
        else { var g2 = BHP.sim.grab[1 - team]; if (g2 >= 0) gi = g2; }
      }
      if (gi < 0 && !(held)) {
        /* still draw while pointer is down if V.aimPx recently set */
        if (!V._fingT || performance.now() - V._fingT > 80) return;
      }
      var a = V.aimPx, t = V.touchPx, F21 = B && B.F121; if (!F21 || F21.fingline > 0) { c.strokeStyle = 'rgba(255,210,80,.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(t[0], t[1]); c.lineTo(a[0], a[1]); c.stroke(); }   // v0.9.121: thumb-offset line hidden by default (?fingline=1 shows it); the aim offset itself and the crosshair ring are unchanged
      c.beginPath(); c.arc(a[0], a[1], 22, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,210,80,.9)'; c.lineWidth = 2.5; c.stroke();
      if (gi >= 0 && V.w2s && B && B.TR && BHP.sim) {
        var P = BHP.sim.pp ? BHP.sim.pp(gi) : (B.pos && B.pos(B.TR[gi], BHP.sim.u[gi]));
        if (P) { var s = V.w2s(P[0], P[1]); c.beginPath(); c.arc(s[0], s[1], (B.GEO && B.GEO.R || .03) * (V.s || 80) * 2.2, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3; c.stroke(); }
      }
    }
    /* mark freshness on pointer events */
    document.addEventListener('pointerdown', function () { if (root.BHP && BHP.V) BHP.V._fingT = performance.now(); }, true);
    document.addEventListener('pointermove', function () { if (root.BHP && BHP.V) BHP.V._fingT = performance.now(); }, true);
    document.addEventListener('pointerup', function () { if (root.BHP && BHP.V) BHP.V._fingT = 0; }, true);
    requestAnimationFrame(loop);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mkFingOverlay); else mkFingOverlay();

  /* ---------------- first-game hints ---------------- */
  var HINTS = B.HINTS = { on: flag('hints', true), key: 'bh-hints-v1', seen: false };
  function startHints() {
    if (!HINTS.on) return;
    if (/practice/.test(path)) return;
    try { if (localStorage.getItem(HINTS.key)) return; } catch (e) { return; }
    if (root.BH_AIVAI) return;
    var lines = ['Drag a player to skate', 'Flick to shoot or pass', 'Tap to poke the puck'];
    var i = 0, box = document.createElement('div'); box.id = 'bh109hints'; box.style.cssText = 'position:fixed;left:50%;bottom:14%;transform:translateX(-50%);z-index:55;background:rgba(8,12,28,.9);color:#fff;border:1px solid #ffd27a;border-radius:16px;padding:12px 16px 12px 18px;font:700 15px system-ui;display:flex;gap:12px;align-items:center;max-width:90vw';
    var tx = document.createElement('span'); var x = document.createElement('button'); x.textContent = '✕'; x.style.cssText = 'border:0;background:transparent;color:#ffd27a;font:700 18px system-ui;cursor:pointer';
    box.appendChild(tx); box.appendChild(x); document.body.appendChild(box);
    function done() { try { localStorage.setItem(HINTS.key, '1'); } catch (e) {} if (box.parentNode) box.parentNode.removeChild(box); }
    x.addEventListener('pointerdown', function (e) { e.stopPropagation(); done(); });
    function show() { if (i >= lines.length) { done(); return; } tx.textContent = lines[i++]; setTimeout(show, 2800); }
    show();
  }
  function waitPlay() {
    var sim = (root.BHP && BHP.sim) || (root.BHT && BHT.sim);
    if (sim && sim.clk > 0.2 && !HINTS.seen) { HINTS.seen = 1; startHints(); return; }
    setTimeout(waitPlay, 400);
  }
  setTimeout(waitPlay, 800);
})(window);
