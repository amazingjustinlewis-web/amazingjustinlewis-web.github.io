/* Zero to Phi studio networking module v01  (window.ZTPNet)  -- zero dependencies, drop-in for every game.
   WHY: home / bar / hotel / ISP Wi-Fi often isolates devices or has no NAT hairpinning, so phone <-> screen WebRTC never opens on the LAN. A TURN relay fixes it
   (proved in Join Test v04: TURN udp, 1.3 s connect, 30 Hz, 0 dropped, 2 Firebase writes per session, 0 live packets through Firebase).
   WHAT IT DOES
     - ONE place for the studio TURN source: DEFAULT_TURN_URL (swap this single line to a Cloudflare Worker URL later and every game follows).
       Overrides: ?turn=<https url> (this page load only; ?turn=off disables TURN) and localStorage 'ztp_turn_url' (ZTPNet.setTurnUrl(url) saves it).
     - getIceServers(opts) -> Promise<iceServers[]>: Google STUN first, then fetched TURN servers (Metered bare array [...] or Cloudflare { iceServers: [...] }),
       de-duplicated, 4 s timeout, falls back to Google STUN so it never hangs. Cached per session (re-fetched after 45 min or 15 s after a failure).
     - patchWebRTC(): wraps window.RTCPeerConnection and window.Peer (PeerJS) so EVERY connection a game creates gets the freshly fetched ICE servers,
       whoever creates it. (The fetch starts the moment this file loads, so it is normally done long before the first connection.)
       Load this file BEFORE peerjs / the game scripts, and have connection code await ZTPNet.getIceServers() before creating peers.
     - waitIce(pc, ms, log): resolves when ICE gathering is complete, after ms (default 4000), or at 1800 ms if a relay candidate is already in (for bundled-SDP signaling).
     - routeOf(pcOrPeerConn) -> 'LAN udp' | 'STUN udp' | 'TURN udp/tcp/tls' (selected candidate pair), for the debug pill.
     - Debug: window.__ztpNetStatus (live object) + a tiny, faint corner pill (hide with ?netdbg=0), console.info on transport changes.
     - Test hooks: ?ztpice=relay forces relay-only ICE (TURN test). */
(function (root) {
  'use strict';
  if (root.ZTPNet && root.ZTPNet._v) return;
  var DEFAULT_TURN_URL = 'https://zerotophi.metered.live/api/v1/turn/credentials?apiKey=28a98b76a584d3b5240adfb0193af4840ae2';
  var GOOGLE_STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  var FETCH_MS = 4000, TTL_MS = 45 * 60 * 1000, RETRY_MS = 15000;
  var Q = String(root.location && root.location.search || '');
  function qs(k) { var m = new RegExp('[?&]' + k + '=([^&#]*)').exec(Q); if (!m) return null; try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } }
  function now() { return Date.now(); }

  var S = {
    v: 'ztp_net_v01', turn: { url: '', status: 'idle', count: 0, relays: 0, host: '', error: '', fetchedAt: 0 },
    ice: { policy: 'all' }, rtc: { created: 0, withTurn: 0, lastServers: 0, lastTurn: 0 }, peer: { created: 0, withTurn: 0, lastServers: 0, lastTurn: 0 },
    fb: { writes: 0, sigWrites: 0, liveWrites: 0, reads: 0, listeners: 0 },
    net: { role: '', transport: '', route: '', rttMs: null, conns: [] }, log: []
  };
  function log(m) { S.log.push(((now() / 1000) % 100000).toFixed(1) + ' ' + m); if (S.log.length > 40) S.log.shift(); try { console.info('[ZTPNet] ' + m); } catch (e) {} }

  // ---------------------------------------------------------------- TURN source
  function cleanUrl(u) { u = String(u == null ? '' : u).trim(); return /^https?:\/\//i.test(u) ? u : ''; }
  function turnUrl() {
    var q = qs('turn'); if (q != null) { if (/^(off|none|0)$/i.test(q)) return ''; var c = cleanUrl(q); if (c) return c; }
    try { var l = cleanUrl(root.localStorage.getItem('ztp_turn_url')); if (l) return l; } catch (e) {}
    return DEFAULT_TURN_URL;
  }
  function setTurnUrl(u) { try { if (u) root.localStorage.setItem('ztp_turn_url', u); else root.localStorage.removeItem('ztp_turn_url'); } catch (e) {} P.promise = null; return getIceServers({ force: true }); }
  function hostOf(u) { try { return new URL(u).hostname; } catch (e) { return ''; } }
  function maskUrl(u) { return String(u || '').replace(/([?&](?:apiKey|key|token)=)[^&]+/ig, '$1***'); }
  function urlList(sv) { return (Array.isArray(sv.urls) ? sv.urls : (sv.urls ? [sv.urls] : (sv.url ? [sv.url] : []))).map(String); }
  function isTurn(sv) { return urlList(sv).some(function (x) { return /^turns?:/i.test(x); }); }
  // Metered answers with a bare array, Cloudflare with { iceServers: [...] } (or a single object). Port-53 TURN urls are dropped (Chrome/Firefox stall on them).
  function normalizeIce(json) {
    var arr = null;
    if (Array.isArray(json)) arr = json; else if (json && Array.isArray(json.iceServers)) arr = json.iceServers; else if (json && json.iceServers && typeof json.iceServers === 'object') arr = [json.iceServers];
    if (!arr) throw new Error('unexpected response shape');
    var out = [];
    arr.forEach(function (sv) {
      if (typeof sv === 'string') sv = { urls: sv };
      if (!sv || typeof sv !== 'object') return;
      var urls = urlList(sv).filter(function (u) { return /^(stun|stuns|turn|turns):/i.test(u) && !/^turns?:[^?]*:53(\?|$)/i.test(u); });
      if (!urls.length) return;
      var o = { urls: urls.length === 1 ? urls[0] : urls };
      if (sv.username != null) o.username = String(sv.username);
      if (sv.credential != null) o.credential = String(sv.credential);
      out.push(o);
    });
    if (!out.length) throw new Error('no ICE servers in response');
    return out;
  }
  function dedupe(list) {
    var seen = {}, out = [];
    list.forEach(function (sv) { if (!sv) return; var k = urlList(sv).map(function (u) { return u.toLowerCase(); }).sort().join('|') + '|' + (sv.username || ''); if (seen[k]) return; seen[k] = 1; out.push(sv); });
    return out;
  }
  function withGoogleFirst(list) { return dedupe(GOOGLE_STUN.concat(list || [])); }

  var P = { promise: null, servers: null, url: '', at: 0, failedAt: 0 };
  function fetchTurn(url) {
    var host = hostOf(url);
    S.turn.url = maskUrl(url); S.turn.host = host; S.turn.status = 'loading'; S.turn.error = '';
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { try { ctl && ctl.abort(); } catch (e) {} }, FETCH_MS);
    var guard = new Promise(function (res, rej) { setTimeout(function () { rej(new Error('timeout')); }, FETCH_MS + 300); });
    var req = fetch(url, { cache: 'no-store', signal: ctl ? ctl.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status); return r.text();
    }).then(function (txt) {
      var j; try { j = JSON.parse(txt); } catch (e) { throw new Error('response is not JSON'); }
      if (j && !Array.isArray(j) && j.error) throw new Error(String(j.error).slice(0, 80));
      return normalizeIce(j);
    });
    return Promise.race([req, guard]).then(function (list) {
      clearTimeout(timer); return list;
    }, function (e) { clearTimeout(timer); throw e; });
  }
  // Always resolves with a usable iceServers array (never rejects, never waits more than ~4 s).
  function getIceServers(opts) {
    opts = opts || {};
    var url = opts.url ? cleanUrl(opts.url) : turnUrl();
    if (!url) { S.turn.status = 'off'; S.turn.url = ''; S.turn.count = 0; P.servers = GOOGLE_STUN.slice(); return Promise.resolve(P.servers); }
    var stale = P.servers && S.turn.status === 'ready' && now() - P.at > TTL_MS;
    var failedOld = S.turn.status === 'error' && now() - P.failedAt > RETRY_MS;
    if (!opts.force && P.promise && P.url === url && !stale && !failedOld) return P.promise;
    P.url = url;
    var p = P.promise = fetchTurn(url).then(function (list) {
      var m = withGoogleFirst(list); P.servers = m; P.at = now();
      S.turn.status = 'ready'; S.turn.count = m.length; S.turn.relays = m.filter(isTurn).length; S.turn.fetchedAt = P.at; S.turn.error = '';
      log('TURN ready: ' + m.length + ' servers (' + S.turn.relays + ' TURN) from ' + S.turn.host); return m;
    }, function (e) {
      var why = (e && e.name === 'AbortError') ? 'timeout' : ((e && e.message) || String(e));
      S.turn.status = 'error'; S.turn.error = why; S.turn.count = 0; S.turn.relays = 0; P.failedAt = now(); P.servers = null;
      log('TURN fetch failed (' + why + '), using Google STUN only'); return GOOGLE_STUN.slice();
    });
    return p;
  }
  function iceServersSync() { return P.servers || GOOGLE_STUN.slice(); }
  function icePolicy() { var q = qs('ztpice'); return q === 'relay' ? 'relay' : 'all'; }
  S.ice.policy = icePolicy();

  // ---------------------------------------------------------------- patch RTCPeerConnection + PeerJS
  // Fresh servers when we have them. If TURN is not (yet) available, keep what the caller passed and add Google STUN so nothing regresses.
  function fixServers(orig) {
    if (P.servers && S.turn.status === 'ready') return P.servers;
    var extra = Array.isArray(orig) ? orig : [];
    return withGoogleFirst(extra);
  }
  function fixCfg(cfg) {
    var c = {}; if (cfg) for (var k in cfg) c[k] = cfg[k];
    c.iceServers = fixServers(cfg && cfg.iceServers);
    var pol = icePolicy(); if (pol === 'relay') c.iceTransportPolicy = 'relay';
    return c;
  }
  function patchWebRTC() {
    var did = false;
    var N = root.RTCPeerConnection;
    if (N && !N.__ztpNet) {
      var Z = function (cfg, c) {
        var f = fixCfg(cfg), n = f.iceServers.filter(isTurn).length;
        S.rtc.created++; S.rtc.lastServers = f.iceServers.length; S.rtc.lastTurn = n; if (n) S.rtc.withTurn++;
        return c === undefined ? new N(f) : new N(f, c);
      };
      Z.prototype = N.prototype; Z.__ztpNet = true; Z.__native = N;
      try { Object.getOwnPropertyNames(N).forEach(function (k) { if (!(k in Z)) try { Z[k] = N[k]; } catch (e) {} }); } catch (e) {}
      root.RTCPeerConnection = Z; if (root.webkitRTCPeerConnection === N) root.webkitRTCPeerConnection = Z; did = true;
    }
    var PJ = root.Peer;
    if (typeof PJ === 'function' && !PJ.__ztpNet) {
      var ZP = function (a, b) {
        var id = a, o = b; if (a && typeof a === 'object') { o = a; id = undefined; }
        var po = {}; if (o) for (var k in o) po[k] = o[k];
        var cfg = {}; if (po.config) for (var j in po.config) cfg[j] = po.config[j];
        cfg.iceServers = fixServers(cfg.iceServers); if (!cfg.sdpSemantics) cfg.sdpSemantics = 'unified-plan';
        if (icePolicy() === 'relay') cfg.iceTransportPolicy = 'relay';
        po.config = cfg;
        var n = cfg.iceServers.filter(isTurn).length; S.peer.created++; S.peer.lastServers = cfg.iceServers.length; S.peer.lastTurn = n; if (n) S.peer.withTurn++;
        return (a && typeof a === 'object') ? new PJ(po) : new PJ(id, po);
      };
      ZP.prototype = PJ.prototype; ZP.__ztpNet = true; ZP.__native = PJ;
      try { Object.getOwnPropertyNames(PJ).forEach(function (k) { if (!(k in ZP)) try { ZP[k] = PJ[k]; } catch (e) {} }); } catch (e) {}
      root.Peer = ZP; did = true;
    }
    return did;
  }

  // ---------------------------------------------------------------- ICE gathering helper (bundled SDP signaling)
  function candType(c) { var m = / typ (\w+)/.exec(c && c.candidate || ''); return m ? m[1] : null; }
  function trackIce(pc) {
    if (!pc || pc.__ztpIceCnt) return pc;
    var cnt = pc.__ztpIceCnt = { host: 0, srflx: 0, prflx: 0, relay: 0 };
    try { pc.addEventListener('icecandidate', function (e) { var t = e && e.candidate && candType(e.candidate); if (t && cnt[t] != null) cnt[t]++; }); } catch (e) {}
    return pc;
  }
  // Up to ms (default 4000); resolves early when gathering completes, or at 1800 ms if a relay candidate is already gathered. Call trackIce(pc) right after creating pc.
  function waitIce(pc, ms, lg) {
    ms = ms || 4000; trackIce(pc);
    return new Promise(function (res) {
      var cnt = pc.__ztpIceCnt, done = false, t = null, te = null;
      function fin(why) {
        if (done) return; done = true; clearTimeout(t); clearTimeout(te);
        try { pc.removeEventListener('icegatheringstatechange', chk); } catch (e) {}
        var m = 'ICE gathered: host=' + cnt.host + ' srflx=' + cnt.srflx + ' relay=' + cnt.relay + ' (' + why + ')'; if (lg) { try { lg(m); } catch (e) {} } else log(m);
        res(cnt);
      }
      function chk() { if (pc.iceGatheringState === 'complete') fin('complete'); }
      if (pc.iceGatheringState === 'complete') { fin('already complete'); return; }
      pc.addEventListener('icegatheringstatechange', chk);
      t = setTimeout(function () { fin('timeout ' + ms + ' ms'); }, ms);
      te = setTimeout(function () { if (cnt.relay > 0) fin('relay candidate ready at 1800 ms'); }, Math.min(1800, ms));
    });
  }

  // ---------------------------------------------------------------- route of a connection
  function routeOf(x) {
    var pc = x && (x.peerConnection || x._pc || x); if (!pc || typeof pc.getStats !== 'function') return Promise.resolve('');
    return pc.getStats().then(function (stats) {
      var by = {}, pairs = [], sel = null; stats.forEach(function (r) { by[r.id] = r; if (r.type === 'transport' && r.selectedCandidatePairId) sel = r.selectedCandidatePairId; if (r.type === 'candidate-pair') pairs.push(r); });
      var pr = (sel && by[sel]) || pairs.filter(function (p) { return p.selected || (p.nominated && p.state === 'succeeded'); })[0] || pairs.filter(function (p) { return p.state === 'succeeded'; })[0];
      if (!pr) return '';
      var l = by[pr.localCandidateId] || {}, r = by[pr.remoteCandidateId] || {}, lt = l.candidateType, rt = r.candidateType;
      if (lt === 'relay' || rt === 'relay') return 'TURN ' + (l.relayProtocol || l.protocol || r.protocol || 'udp');
      if (lt === 'host' && rt === 'host') return 'LAN ' + (l.protocol || 'udp');
      return 'STUN ' + (l.protocol || 'udp') + (lt && rt ? ' (' + lt + '/' + rt + ')' : '');
    }).catch(function () { return ''; });
  }

  // ---------------------------------------------------------------- Firebase counters + debug status / pill
  function fbWrite(live) { S.fb.writes++; if (live) S.fb.liveWrites++; else S.fb.sigWrites++; }
  function fbRead(n) { S.fb.reads += (n || 1); }
  var probe = null, pill = null, lastKey = '';
  function setProbe(fn) { probe = fn; }
  function ensurePill() {
    if (pill || qs('netdbg') === '0' || !root.document || !root.document.body) return pill;
    pill = root.document.createElement('div'); pill.id = 'ztpNetPill';
    pill.style.cssText = 'position:fixed;left:4px;bottom:3px;z-index:2147482000;font:10px/1.25 ui-monospace,Menlo,Consolas,monospace;color:#bfe;background:rgba(0,0,0,.45);padding:1px 6px;border-radius:7px;opacity:.38;pointer-events:none;white-space:nowrap;max-width:60vw;overflow:hidden;text-overflow:ellipsis';
    root.document.body.appendChild(pill); return pill;
  }
  function tick() {
    var info = null; try { info = probe && probe(); } catch (e) {}
    if (!info) return;
    var done = function (route) {
      S.net.role = info.role || ''; S.net.transport = info.transport || ''; S.net.route = route || ''; S.net.rttMs = info.rttMs == null ? null : info.rttMs; S.net.conns = info.conns || [];
      var key = S.net.role + '|' + S.net.transport + '|' + S.net.route; if (key !== lastKey) { lastKey = key; log(S.net.role + ' transport=' + (S.net.transport || '-') + ' route=' + (S.net.route || '-') + ' firebase writes=' + S.fb.writes + ' (live ' + S.fb.liveWrites + ')'); }
      var el = ensurePill(); if (el) el.textContent = (S.net.transport || 'net: connecting') + (S.net.route ? ' \u00b7 ' + S.net.route : '') + (S.net.rttMs != null ? ' \u00b7 ' + Math.round(S.net.rttMs) + 'ms' : '') + ' \u00b7 fb ' + S.fb.writes + 'w/' + S.fb.liveWrites + 'live';
    };
    if (info.pc || info.conn) routeOf(info.pc || info.conn).then(done); else done(info.route || '');
  }
  if (root.setInterval) setInterval(tick, 1500);

  var API = {
    _v: 1, version: 'v01', DEFAULT_TURN_URL: DEFAULT_TURN_URL, GOOGLE_STUN: GOOGLE_STUN, status: S,
    turnUrl: turnUrl, setTurnUrl: setTurnUrl, getIceServers: getIceServers, iceServersSync: iceServersSync, normalizeIce: normalizeIce, withGoogleFirst: withGoogleFirst,
    isTurn: isTurn, patchWebRTC: patchWebRTC, trackIce: trackIce, waitIce: waitIce, routeOf: routeOf, icePolicy: icePolicy,
    fbWrite: fbWrite, fbRead: fbRead, setProbe: setProbe, log: log, query: qs
  };
  root.ZTPNet = API; root.__ztpNetStatus = S;
  patchWebRTC();                 // RTCPeerConnection now; Peer is wrapped the moment peerjs assigns window.Peer (accessor below), or call ZTPNet.patchWebRTC() again
  if (!root.Peer) { try { Object.defineProperty(root, 'Peer', { configurable: true, enumerable: true, get: function () { return undefined; }, set: function (v) { Object.defineProperty(root, 'Peer', { value: v, writable: true, configurable: true, enumerable: true }); patchWebRTC(); } }); } catch (e) {} }
  getIceServers();               // start the TURN fetch right now so it is ready before the first connection
})(typeof window !== 'undefined' ? window : globalThis);
