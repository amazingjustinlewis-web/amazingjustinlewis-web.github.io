/* Zero to Phi - Join Test & Connection Telemetry Layer (v02)
 * Changes from v01:
 *   - Players are keyed by a stable phone client id across every route, so one phone that reaches the
 *     screen over both PeerJS and the Firebase relay is ONE participant with several links.
 *   - The reported transport is the link actually carrying each phone's traffic (per phone), not the
 *     PeerJS ICE configuration the screen was set up with.
 *   - parallel (default): PeerJS (STUN+TURN) and the Firebase relay start together. The phone uses the
 *     relay as soon as it answers, and upgrades to PeerJS if/when the direct/TURN link opens.
 *   - Ping/pong on every open link, so relay round-trip time is measured per link and per phone.
 *   - The screen can ask each phone for its metrics (metrics-req / metrics-res).
 * Routes:
 *   - parallel        : PeerJS (STUN+TURN) + Firebase relay together; relay first, upgrade to PeerJS
 *   - auto            : v01 behaviour: PeerJS first, relay only if PeerJS has not opened after 4.5 s
 *   - peerjs-stun     : PeerJS + Google STUN only (Bubble Hockey / minikit path)
 *   - peerjs-turn     : PeerJS + STUN & OpenRelay TURN (Red Deer Rich WebRTC path)
 *   - firebase-relay  : Firebase Firestore relay only (Red Deer Rich cloud backup)
 *   - local           : BroadcastChannel (same-browser tabs only)
 * Exposes window.ZTPJoinNet
 */
(function (root) {
  'use strict';

  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  function makeCode() { var s = ''; for (var i = 0; i < 4; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return s; }

  var ROUTES = {
    'parallel':       { id: 'parallel',       label: 'Parallel (PeerJS + Firebase relay together; relay first, upgrade to PeerJS) [v02 default]', short: 'Parallel' },
    'auto':           { id: 'auto',           label: 'Auto v01 (PeerJS first, Firebase relay after 4.5 s)', short: 'Auto v01' },
    'peerjs-stun':    { id: 'peerjs-stun',    label: 'PeerJS + Google STUN only (Bubble Hockey path)', short: 'PeerJS STUN' },
    'peerjs-turn':    { id: 'peerjs-turn',    label: 'PeerJS + STUN & OpenRelay TURN (RDR WebRTC)', short: 'PeerJS TURN' },
    'firebase-relay': { id: 'firebase-relay', label: 'Firebase Firestore Cloud Relay (RDR backup)', short: 'Cloud Relay' },
    'local':          { id: 'local',          label: 'Local BroadcastChannel (same browser only)', short: 'Local Tab' }
  };

  var GOOGLE_STUN = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];
  var TURN_ICE = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:openrelay.metered.ca:80' },
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turns:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
  ];

  var PEER_PREFIX = 'ztp-jointest-v2-';
  var APP = 'ztp-jt2';

  // Same public client-side web config already used by dev-7q3x/rdr-phone/js/net_v078.js and join test v01
  var FB_CFG = {
    apiKey: 'AIzaSyAPNpKNKZalEYWSMdao-jMEjgVtkYqsmnU',
    authDomain: 'zero-to-phi.firebaseapp.com',
    projectId: 'zero-to-phi',
    storageBucket: 'zero-to-phi.firebasestorage.app',
    messagingSenderId: '550444003584',
    appId: '1:550444003584:web:054ad6eb8cbb26315fc3e5'
  };
  var FB_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var fbPromise = null;
  function loadFirebase() {
    if (fbPromise) return fbPromise;
    if (root.__ZTP_JT_FB) { fbPromise = Promise.resolve(root.__ZTP_JT_FB); return fbPromise; }
    fbPromise = Promise.all([
      import(FB_SDK + 'firebase-app.js'),
      import(FB_SDK + 'firebase-auth.js'),
      import(FB_SDK + 'firebase-firestore.js')
    ]).then(function (mods) {
      var appMod = mods[0], authMod = mods[1], fsMod = mods[2];
      var app;
      try { app = appMod.getApp(); } catch (e) { app = appMod.initializeApp(FB_CFG); }
      var auth = authMod.getAuth(app);
      var db = fsMod.getFirestore(app);
      function ensureUser() {
        if (auth.currentUser) return Promise.resolve(auth.currentUser);
        return authMod.signInAnonymously(auth).then(function (c) { return c.user; });
      }
      var api = { app: app, auth: auth, db: db, fs: fsMod, ensureUser: ensureUser };
      root.__ZTP_JT_FB = api;
      return api;
    }).catch(function (err) { fbPromise = null; throw err; });
    return fbPromise;
  }
  function fbRoomRef(api, code) { return api.fs.doc(api.db, 'relays', String(code || '').toUpperCase()); }
  function fbMsgsRef(api, code) { return api.fs.collection(api.db, 'relays', String(code || '').toUpperCase(), 'm'); }

  function formatTime(ts) {
    var d = new Date(ts || Date.now());
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' +
      String(d.getSeconds()).padStart(2, '0') + '.' + String(d.getMilliseconds()).padStart(3, '0');
  }

  function getDeviceInfo() {
    var ua = navigator.userAgent || '';
    var browser = 'Unknown';
    if (/Edg\//.test(ua)) browser = 'Edge';
    else if (/Firefox\/|FxiOS\//.test(ua)) browser = 'Firefox';
    else if (/CriOS\/|Chrome\//.test(ua)) browser = 'Chrome';
    else if (/Safari\//.test(ua)) browser = 'Safari';
    var os = 'Unknown';
    if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS X/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    return {
      short: browser + ' / ' + os, browser: browser, os: os, ua: ua,
      screen: window.screen ? (window.screen.width + 'x' + window.screen.height) : 'n/a',
      viewport: window.innerWidth + 'x' + window.innerHeight,
      online: navigator.onLine,
      netType: conn ? (conn.effectiveType || conn.type || 'unknown') : 'unknown'
    };
  }

  function peerOptsFor(route) {
    var ice = (route === 'peerjs-stun') ? GOOGLE_STUN : TURN_ICE;
    return { debug: 1, config: { iceServers: ice, iceTransportPolicy: 'all', iceCandidatePoolSize: 4 } };
  }

  function inspectIceStats(pc) {
    var base = { available: false, iceState: pc ? pc.iceConnectionState : 'n/a', gatheringState: pc ? pc.iceGatheringState : 'n/a',
      localType: 'n/a', remoteType: 'n/a', protocol: 'n/a', transport: 'unknown' };
    if (!pc || typeof pc.getStats !== 'function') return Promise.resolve(base);
    return pc.getStats().then(function (stats) {
      var pairs = [], candidates = {}, selectedPairId = null;
      stats.forEach(function (r) {
        if (r.type === 'transport' && r.selectedCandidatePairId) selectedPairId = r.selectedCandidatePairId;
        if (r.type === 'local-candidate' || r.type === 'remote-candidate') candidates[r.id] = r;
        if (r.type === 'candidate-pair') pairs.push(r);
      });
      var pair = selectedPairId ? pairs.filter(function (p) { return p.id === selectedPairId; })[0] : null;
      if (!pair) pair = pairs.filter(function (p) { return p.nominated && p.state === 'succeeded'; })[0]
        || pairs.filter(function (p) { return p.state === 'succeeded'; })[0] || pairs[0] || null;
      var local = pair && pair.localCandidateId ? candidates[pair.localCandidateId] : null;
      var remote = pair && pair.remoteCandidateId ? candidates[pair.remoteCandidateId] : null;
      var lt = (local && local.candidateType) || 'unknown', rt = (remote && remote.candidateType) || 'unknown';
      var transport = 'direct';
      if (lt === 'relay' || rt === 'relay') transport = 'turn-relay';
      else if (lt === 'unknown' && rt === 'unknown') transport = 'unknown';
      return { available: true, iceState: pc.iceConnectionState || 'unknown', gatheringState: pc.iceGatheringState || 'unknown',
        localType: lt, remoteType: rt, protocol: (local && local.protocol) || (remote && remote.protocol) || 'unknown',
        currentRttMs: (pair && typeof pair.currentRoundTripTime === 'number') ? Math.round(pair.currentRoundTripTime * 1000) : null,
        transport: transport };
    }).catch(function () { base.iceState = pc.iceConnectionState || 'unknown'; return base; });
  }

  // ---------------- RTT stats ----------------
  function newRtt() {
    return { currentMs: null, avgMs: null, minMs: null, maxMs: null, jitterMs: null, samples: 0, _s: [], lost: 0 };
  }
  function addRtt(r, ms) {
    if (typeof ms !== 'number' || !isFinite(ms) || ms < 0) return;
    var v = Math.round(ms);
    r.currentMs = v; r._s.push(v);
    if (r._s.length > 60) r._s.shift();
    var sum = 0, mn = Infinity, mx = -Infinity, i;
    for (i = 0; i < r._s.length; i++) { sum += r._s[i]; if (r._s[i] < mn) mn = r._s[i]; if (r._s[i] > mx) mx = r._s[i]; }
    r.avgMs = Math.round(sum / r._s.length); r.minMs = mn; r.maxMs = mx; r.samples = r._s.length;
    if (r._s.length >= 2) {
      var d = 0; for (i = 1; i < r._s.length; i++) d += Math.abs(r._s[i] - r._s[i - 1]);
      r.jitterMs = Math.round(d / (r._s.length - 1));
    }
  }
  function rttOut(r) {
    return { currentMs: r.currentMs, avgMs: r.avgMs, minMs: r.minMs, maxMs: r.maxMs, jitterMs: r.jitterMs, samples: r.samples, lost: r.lost };
  }
  function rttText(r) {
    if (!r || !r.samples) return 'n/a';
    return r.currentMs + ' ms (avg ' + r.avgMs + ', min ' + r.minMs + '/max ' + r.maxMs + ', jitter ' + (r.jitterMs != null ? r.jitterMs : '-') + ', n=' + r.samples + ')';
  }

  function createMetrics(role, route, code) {
    return {
      version: 'v02', role: role, route: route, code: code, peerId: '',
      device: getDeviceInfo(), startedAt: Date.now(), startedIso: new Date().toISOString(),
      status: 'init',
      activeTransport: 'none',          // what is actually carrying phone traffic right now
      transportSummary: '',
      broker: { peerjs: 'not used', relay: 'not used' },
      timeToOnlineMs: null, timeToFirstConnectMs: null,
      sent: 0, received: 0, sendErrors: 0,
      disconnects: 0, reconnects: 0, lastDisconnectAt: null,
      rtt: newRtt(),                     // active-link round trips (phone) / all phones (screen)
      rttByLink: {},                     // link name -> rtt stats
      switches: [],
      ice: { iceState: 'n/a', gatheringState: 'n/a', localType: 'n/a', remoteType: 'n/a', protocol: 'n/a', transport: 'n/a' },
      errors: [], events: []
    };
  }
  function recordEvent(m, kind, msg) {
    var now = Date.now();
    m.events.push({ ts: now, time: formatTime(now), relMs: now - m.startedAt, kind: kind, msg: msg });
    if (m.events.length > 300) m.events.shift();
  }
  function recordError(m, type, msg) {
    var now = Date.now();
    var err = { ts: now, time: formatTime(now), relMs: now - m.startedAt, type: String(type || 'error'), msg: String(msg || '') };
    m.errors.push(err);
    if (m.errors.length > 60) m.errors.shift();
    recordEvent(m, 'error', '[' + err.type + '] ' + err.msg);
  }
  function metricsOut(m) {
    // plain copy safe for JSON (drops internal sample arrays' privacy? none) 
    var o = {};
    Object.keys(m).forEach(function (k) { o[k] = m[k]; });
    o.rtt = rttOut(m.rtt);
    o.rttByLink = {};
    Object.keys(m.rttByLink).forEach(function (k) { o.rttByLink[k] = rttOut(m.rttByLink[k]); });
    o.errors = m.errors.slice(-20);
    o.events = m.events.slice(-40);
    return o;
  }
  function linkRtt(m, link) { if (!m.rttByLink[link]) m.rttByLink[link] = newRtt(); return m.rttByLink[link]; }

  function routeUsesPeer(route) { return route === 'parallel' || route === 'auto' || route === 'peerjs-stun' || route === 'peerjs-turn'; }
  function routeUsesRelay(route) { return route === 'parallel' || route === 'auto' || route === 'firebase-relay'; }

  // =========================================================================
  // HOST (Screen)
  // =========================================================================
  function createHost(opts) {
    var code = (opts.code || makeCode()).toUpperCase();
    var route = ROUTES[opts.route] ? opts.route : 'parallel';
    var metrics = createMetrics('screen', route, code);
    var players = {};   // cid -> player { cid, links: {link: wrapper}, active, switches, lastSeen, everUp }
    var destroyed = false;
    var peer = null, bc = null, fbApi = null, fbUnsub = null, fbBeat = null, fbSeen = {};
    var tickIv = null, pingSeq = 0, pending = {}; // ping id -> {cid, link, at}

    function emit() { refreshSummary(); if (opts.onMetrics) opts.onMetrics(metrics); }
    function player(cid) {
      if (!players[cid]) players[cid] = { cid: cid, links: {}, active: null, switches: [], lastSeen: 0, everUp: false, rtt: {} };
      return players[cid];
    }
    function openLinks(p) { return Object.keys(p.links).filter(function (k) { return p.links[k] && p.links[k].open; }); }
    function isUp(p) { return openLinks(p).length > 0; }

    function labelOf(p, link) {
      if (!link) return 'none';
      var w = p.links[link];
      if (link === 'peerjs') {
        var t = w && w.ice && w.ice.transport;
        return t === 'turn-relay' ? 'turn-relay' : (t === 'direct' ? 'direct' : 'peerjs');
      }
      return link;
    }
    function chooseActive(p) {
      var open = openLinks(p);
      var next = null;
      if (open.indexOf('local') >= 0) next = 'local';
      else if (open.indexOf('peerjs') >= 0) next = 'peerjs';
      else if (open.indexOf('firebase-relay') >= 0) next = 'firebase-relay';
      var prev = p.active;
      if (next === prev) return;
      p.active = next;
      if (prev && next) {
        var sw = { ts: Date.now(), time: formatTime(), cid: p.cid, from: prev, to: next };
        p.switches.push(sw); metrics.switches.push(sw);
        recordEvent(metrics, 'switch', 'Phone ' + p.cid + ' route switch ' + prev + ' -> ' + next);
      }
    }

    function refreshSummary() {
      var ids = Object.keys(players), counts = {}, up = 0;
      ids.forEach(function (cid) {
        var p = players[cid];
        if (!isUp(p)) return;
        up++;
        var l = labelOf(p, p.active);
        counts[l] = (counts[l] || 0) + 1;
      });
      var parts = Object.keys(counts).map(function (k) { return k + ' x' + counts[k]; });
      metrics.activeTransport = up ? (parts.length === 1 ? Object.keys(counts)[0] : 'mixed') : 'none';
      metrics.transportSummary = up ? (up + ' phone' + (up > 1 ? 's' : '') + ': ' + parts.join(', ')) : 'no phones connected';
    }

    function setStatus(s, detail) {
      metrics.status = s;
      if (s === 'online' && metrics.timeToOnlineMs === null) metrics.timeToOnlineMs = Date.now() - metrics.startedAt;
      recordEvent(metrics, 'status', s + (detail ? ' (' + detail + ')' : ''));
      if (opts.onStatus) opts.onStatus(s, code, detail || '');
      emit();
    }

    function linkUp(cid, w) {
      var p = player(cid);
      var wasUp = isUp(p);
      p.links[w.link] = w;
      w.open = true;
      p.lastSeen = Date.now();
      if (!wasUp) {
        if (p.everUp) { metrics.reconnects++; recordEvent(metrics, 'reconnect', 'Phone ' + cid + ' back via ' + w.link); }
        p.everUp = true;
        if (metrics.timeToFirstConnectMs === null) metrics.timeToFirstConnectMs = Date.now() - metrics.startedAt;
      }
      chooseActive(p);
      recordEvent(metrics, 'connect', 'Phone ' + cid + ' link up via ' + w.link + (wasUp ? ' (second link)' : ''));
      if (opts.onLink) opts.onLink(cid, w.link, true);
      if (!wasUp && opts.onConnect) opts.onConnect(cid);
      emit();
    }
    function linkDown(cid, link, reason) {
      var p = players[cid];
      if (!p || !p.links[link]) return;
      var wasUp = isUp(p);
      p.links[link].open = false;
      delete p.links[link];
      chooseActive(p);
      recordEvent(metrics, 'link-down', 'Phone ' + cid + ' link ' + link + ' down' + (reason ? ' (' + reason + ')' : ''));
      if (opts.onLink) opts.onLink(cid, link, false);
      if (wasUp && !isUp(p)) {
        metrics.disconnects++;
        metrics.lastDisconnectAt = formatTime(Date.now());
        recordEvent(metrics, 'disconnect', 'Phone ' + cid + ' disconnected (all links down)');
        if (opts.onDisconnect) opts.onDisconnect(cid, reason);
      }
      emit();
    }

    function sendOn(cid, link, msg) {
      var p = players[cid];
      var w = p && p.links[link];
      if (!w || !w.open) return false;
      return w.send(msg);
    }
    function send(cid, msg) {
      var p = players[cid];
      if (!p || !p.active) { metrics.sendErrors++; return false; }
      return sendOn(cid, p.active, msg);
    }
    function broadcast(msg) {
      Object.keys(players).forEach(function (cid) { if (players[cid].active) send(cid, msg); });
    }

    function pingLink(cid, link) {
      pingSeq++;
      var id = 'h' + pingSeq;
      pending[id] = { cid: cid, link: link, at: Date.now() };
      if (!sendOn(cid, link, { t: 'ping', id: id, ts: Date.now() })) delete pending[id];
    }

    function handleIncoming(cid, link, msg, w) {
      if (!msg || typeof msg !== 'object') return;
      var p = player(cid);
      p.lastSeen = Date.now();
      metrics.received++;
      if (msg.t === 'ping') { sendOn(cid, link, { t: 'pong', id: msg.id, ts: msg.ts }); return; }
      if (msg.t === 'pong' && pending[msg.id]) {
        var q = pending[msg.id]; delete pending[msg.id];
        var rtt = Date.now() - q.at;
        if (!p.rtt[q.link]) p.rtt[q.link] = newRtt();
        addRtt(p.rtt[q.link], rtt);
        addRtt(linkRtt(metrics, q.link), rtt);
        if (q.link === p.active) addRtt(metrics.rtt, rtt);
        emit();
        return;
      }
      if (msg.t === 'metrics-res') {
        if (opts.onPhoneMetrics) opts.onPhoneMetrics(cid, msg.m, msg.reqId);
        emit();
        return;
      }
      if (opts.onMessage) opts.onMessage(cid, msg, link);
      emit();
    }

    function requestPhoneMetrics(cid, reqId) {
      var p = players[cid];
      if (!p) return false;
      var ok = false;
      openLinks(p).forEach(function (l) { if (sendOn(cid, l, { t: 'metrics-req', reqId: reqId || '' })) ok = true; });
      return ok;
    }

    // --- Local
    function localWrapper(cid) {
      var w = { link: 'local', cid: cid, open: true, ice: { localType: 'local', remoteType: 'local', protocol: 'bc', transport: 'local' },
        send: function (m) {
          if (!w.open || destroyed) return false;
          metrics.sent++;
          try { bc.postMessage({ from: 'H', to: cid, m: m }); return true; } catch (e) { metrics.sendErrors++; return false; }
        } };
      return w;
    }
    function startLocal() {
      if (typeof root.BroadcastChannel !== 'function') { recordError(metrics, 'unsupported', 'BroadcastChannel unavailable'); setStatus('offline', 'BroadcastChannel unavailable'); return; }
      bc = new root.BroadcastChannel('ztp-jt2-' + code);
      metrics.peerId = 'local-' + code;
      bc.onmessage = function (ev) {
        var d = ev.data || {};
        if (d.to !== 'H' || !d.from) return;
        var cid = d.from;
        if (d.m && d.m.__hello) {
          var p = player(cid);
          if (!p.links.local) linkUp(cid, localWrapper(cid));
          sendOn(cid, 'local', { __ack: 1, via: 'local' });
          return;
        }
        if (d.m && d.m.__bye) { linkDown(cid, 'local', 'client left'); return; }
        if (players[cid] && players[cid].links.local) handleIncoming(cid, 'local', d.m);
      };
      setStatus('online', 'BroadcastChannel ready');
    }

    // --- PeerJS
    function startPeerJs() {
      metrics.broker.peerjs = 'connecting';
      if (typeof root.Peer !== 'function') { recordError(metrics, 'peerjs-missing', 'PeerJS library did not load'); metrics.broker.peerjs = 'missing'; if (!routeUsesRelay(route)) setStatus('offline', 'PeerJS not loaded'); return; }
      var peerId = PEER_PREFIX + code;
      metrics.peerId = peerId;
      recordEvent(metrics, 'peerjs', 'Opening PeerJS host ' + peerId + ' (' + route + ')');
      try { peer = new root.Peer(peerId, peerOptsFor(route)); }
      catch (e) { recordError(metrics, 'peerjs-init', (e && e.message) || String(e)); metrics.broker.peerjs = 'error'; return; }
      peer.on('open', function (id) {
        if (destroyed) return;
        metrics.peerId = id;
        metrics.broker.peerjs = 'online';
        if (metrics.status !== 'online') setStatus('online', 'PeerJS broker connected (' + id + ')');
        else { recordEvent(metrics, 'peerjs', 'Broker connected (' + id + ')'); emit(); }
      });
      peer.on('connection', function (conn) {
        if (destroyed) return;
        var tmpId = conn.peer || ('X' + Math.random().toString(36).slice(2, 7));
        var cid = null;
        recordEvent(metrics, 'peerjs', 'Incoming DataChannel from peer ' + tmpId);
        var w = { link: 'peerjs', cid: null, open: false, pc: conn.peerConnection || null, ice: null,
          send: function (m) {
            if (!w.open || !conn.open) return false;
            metrics.sent++;
            try { conn.send(m); return true; } catch (e) { metrics.sendErrors++; recordError(metrics, 'send', e.message || String(e)); return false; }
          } };
        conn.on('open', function () {
          if (destroyed) return;
          w.open = true; w.pc = conn.peerConnection || w.pc;
          recordEvent(metrics, 'peerjs', 'DataChannel open from peer ' + tmpId + ' (waiting for phone id)');
          if (w.pc) inspectIceStats(w.pc).then(function (st) { w.ice = st; emit(); });
        });
        conn.on('data', function (d) {
          if (destroyed || !d || typeof d !== 'object') return;
          if (d.__hello && d.cid) {
            cid = String(d.cid);
            w.cid = cid;
            var p = player(cid);
            if (p.links.peerjs && p.links.peerjs !== w) linkDown(cid, 'peerjs', 'replaced by new link');
            linkUp(cid, w);
            w.send({ __ack: 1, via: 'peerjs' });
            if (d.name && opts.onHello) opts.onHello(cid, d);
            return;
          }
          if (!cid) return;
          if (d.__bye) { linkDown(cid, 'peerjs', 'client left'); return; }
          handleIncoming(cid, 'peerjs', d, w);
        });
        conn.on('close', function () { if (cid) linkDown(cid, 'peerjs', 'DataChannel closed'); else recordEvent(metrics, 'peerjs', 'Unidentified DataChannel closed (' + tmpId + ')'); });
        conn.on('error', function (err) { recordError(metrics, (err && err.type) || 'conn-error', (err && err.message) || String(err)); if (cid) linkDown(cid, 'peerjs', 'DataChannel error'); });
      });
      peer.on('disconnected', function () {
        if (destroyed) return;
        metrics.broker.peerjs = 'disconnected';
        recordEvent(metrics, 'peerjs', 'Broker disconnected; reconnecting...');
        setTimeout(function () { if (!destroyed && peer && !peer.destroyed) { try { peer.reconnect(); } catch (e) {} } }, 1200);
      });
      peer.on('error', function (err) {
        var et = (err && err.type) || 'peer-error', em = (err && err.message) || String(err);
        recordError(metrics, et, em + (et === 'negotiation-failed' ? ' [ICE failed: the WebRTC link could not be established]' : ''));
        if (et === 'unavailable-id') setStatus('error', 'Room code already in use on broker; make a new room');
        else if (!routeUsesRelay(route) && metrics.status !== 'online') setStatus('error', et + ': ' + em);
        emit();
      });
    }

    // --- Firebase relay
    function relayWrapper(cid) {
      var w = { link: 'firebase-relay', cid: cid, open: true, ice: { localType: 'n/a', remoteType: 'n/a', protocol: 'https', transport: 'firebase-relay' },
        send: function (payload) {
          if (!w.open || destroyed || !fbApi) return false;
          metrics.sent++;
          var wrapped = Object.assign({ _app: APP }, payload);
          fbApi.fs.addDoc(fbMsgsRef(fbApi, code), { from: 'H', to: cid, d: JSON.stringify(wrapped), uid: fbApi.auth.currentUser.uid, ts: fbApi.fs.serverTimestamp() })
            .catch(function (err) { metrics.sendErrors++; recordError(metrics, 'relay-send', (err && err.code) || (err && err.message) || String(err)); });
          return true;
        } };
      return w;
    }
    function startFirebaseRelay() {
      metrics.broker.relay = 'connecting';
      recordEvent(metrics, 'relay', 'Initializing Firebase Firestore relay...');
      loadFirebase().then(function (api) {
        if (destroyed) return;
        return api.ensureUser().then(function () { return api; });
      }).then(function (api) {
        if (!api || destroyed) return;
        fbApi = api;
        var rref = fbRoomRef(api, code);
        function beat() { return api.fs.setDoc(rref, { kind: 'host', uid: api.auth.currentUser.uid, ts: api.fs.serverTimestamp() }); }
        return beat().then(function () {
          if (destroyed) return;
          metrics.broker.relay = 'ready';
          recordEvent(metrics, 'relay', 'Firebase relay room registered (relays/' + code + ')');
          if (metrics.status !== 'online') setStatus('online', 'Firebase cloud relay ready'); else emit();
          fbBeat = setInterval(function () { if (!destroyed) beat().catch(function () {}); }, 10000);
          fbUnsub = api.fs.onSnapshot(fbMsgsRef(api, code), function (snap) {
            if (destroyed) return;
            snap.docChanges().forEach(function (ch) {
              if (ch.type !== 'added') return;
              var id = ch.doc.id;
              if (fbSeen[id]) return;
              fbSeen[id] = 1;
              var m = ch.doc.data() || {};
              if (m.to !== 'H' || !m.from) return;
              var body = null;
              try { body = JSON.parse(m.d); } catch (e) { return; }
              if (!body || body._app !== APP) return;
              var cid = String(m.from);
              var p = player(cid);
              if (body.__hello) {
                if (!p.links['firebase-relay']) linkUp(cid, relayWrapper(cid));
                sendOn(cid, 'firebase-relay', { __ack: 1, via: 'firebase-relay' });
                if (body.name && opts.onHello) opts.onHello(cid, body);
                return;
              }
              if (body.__bye) { linkDown(cid, 'firebase-relay', 'client left'); return; }
              if (!p.links['firebase-relay']) linkUp(cid, relayWrapper(cid));
              handleIncoming(cid, 'firebase-relay', body);
            });
          }, function (err) {
            metrics.broker.relay = 'error';
            recordError(metrics, (err && err.code) || 'relay-listen', (err && err.message) || String(err));
            if (!routeUsesPeer(route)) setStatus('error', 'Firestore listen failed: ' + ((err && err.code) || err));
            emit();
          });
        });
      }).catch(function (err) {
        if (destroyed) return;
        metrics.broker.relay = 'error';
        recordError(metrics, (err && err.code) || 'relay-init', (err && err.message) || String(err));
        if (!routeUsesPeer(route)) setStatus('error', 'Firebase relay failed: ' + ((err && err.code) || (err && err.message) || err));
        emit();
      });
    }

    var lastPing = 0, lastMetricsReq = 0;
    tickIv = setInterval(function () {
      if (destroyed) return;
      var now = Date.now();
      // expire unanswered pings after 8 s
      Object.keys(pending).forEach(function (id) {
        var q = pending[id];
        if (now - q.at > 8000) { delete pending[id]; var p = players[q.cid]; if (p) { if (!p.rtt[q.link]) p.rtt[q.link] = newRtt(); p.rtt[q.link].lost++; linkRtt(metrics, q.link).lost++; } }
      });
      if (now - lastPing >= 1500) {
        lastPing = now;
        Object.keys(players).forEach(function (cid) { openLinks(players[cid]).forEach(function (l) { pingLink(cid, l); }); });
      }
      if (now - lastMetricsReq >= 3000) {
        lastMetricsReq = now;
        Object.keys(players).forEach(function (cid) { if (isUp(players[cid])) requestPhoneMetrics(cid, 'auto'); });
      }
      // relay liveness: no message from a relay-only phone for 20 s -> down
      Object.keys(players).forEach(function (cid) {
        var p = players[cid];
        if (p.links['firebase-relay'] && now - p.lastSeen > 20000) linkDown(cid, 'firebase-relay', 'silent for 20 s');
      });
      // refresh ICE on peerjs links
      Object.keys(players).forEach(function (cid) {
        var w = players[cid].links.peerjs;
        if (!w || !w.pc) return;
        inspectIceStats(w.pc).then(function (st) { w.ice = st; var p = players[cid]; if (p && p.active === 'peerjs') metrics.ice = st; chooseActive(p); emit(); });
      });
      emit();
    }, 1000);

    function playerList() {
      return Object.keys(players).map(function (cid) {
        var p = players[cid];
        var links = {};
        ['peerjs', 'firebase-relay', 'local'].forEach(function (l) {
          links[l] = { open: !!(p.links[l] && p.links[l].open), rtt: p.rtt[l] ? rttOut(p.rtt[l]) : null };
          if (l === 'peerjs' && p.links[l] && p.links[l].ice) links[l].ice = p.links[l].ice;
        });
        return { cid: cid, up: isUp(p), activeLink: p.active, transport: labelOf(p, p.active), openLinks: openLinks(p), links: links, switches: p.switches.slice(-10), lastSeen: p.lastSeen };
      });
    }

    setStatus('connecting', route);
    if (route === 'local') startLocal();
    else {
      if (routeUsesPeer(route)) startPeerJs();
      if (routeUsesRelay(route)) startFirebaseRelay();
    }

    return {
      code: code, route: route, metrics: metrics, players: players,
      send: send, broadcast: broadcast,
      requestPhoneMetrics: requestPhoneMetrics,
      playerList: playerList,
      metricsOut: function () { refreshSummary(); var o = metricsOut(metrics); o.phones = playerList(); return o; },
      destroy: function () {
        destroyed = true;
        clearInterval(tickIv); clearInterval(fbBeat);
        try { if (fbUnsub) fbUnsub(); } catch (e) {}
        try { if (bc) bc.close(); } catch (e) {}
        try { if (peer) peer.destroy(); } catch (e) {}
        players = {};
      }
    };
  }

  // =========================================================================
  // CLIENT (Phone)
  // =========================================================================
  function createClient(opts) {
    var code = String(opts.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    var route = ROUTES[opts.route] ? opts.route : 'parallel';
    var graceMs = typeof opts.graceMs === 'number' ? opts.graceMs : 6000;
    var clientId = opts.clientId || ('P' + Math.random().toString(36).slice(2, 8).toUpperCase());
    var helloInfo = { name: opts.name || '', device: getDeviceInfo().short };
    var metrics = createMetrics('phone', route, code);
    metrics.peerId = clientId;

    var destroyed = false;
    var links = {};          // link -> { open, send(m), pc }
    var active = null;
    var everConnected = false, up = false;
    var switches = [];
    var peer = null, conn = null, bc = null;
    var fbApi = null, fbUnsub = null, fbSeen = {}, relayStarted = false;
    var tickIv = null, retryTimer = null, fallbackTimer = null, graceTimer = null, dialTimer = null;
    var pingSeq = 0, pending = {}, dialAttempts = 0, peerTries = 0;

    function emit() { if (opts.onMetrics) opts.onMetrics(metrics); }
    function openLinks() { return Object.keys(links).filter(function (k) { return links[k] && links[k].open; }); }
    function isUp() { return openLinks().length > 0; }
    function labelOf(link) {
      if (!link) return 'none';
      if (link === 'peerjs') { var t = links.peerjs && links.peerjs.ice && links.peerjs.ice.transport; return t === 'turn-relay' ? 'turn-relay' : (t === 'direct' ? 'direct' : 'peerjs'); }
      return link;
    }
    function setStatus(s, detail, inGrace) {
      metrics.status = s;
      recordEvent(metrics, 'status', s + (detail ? ' (' + detail + ')' : ''));
      if (opts.onStatus) opts.onStatus(s, detail || '', !!inGrace);
      emit();
    }
    function chooseActive() {
      var open = openLinks(), next = null;
      if (open.indexOf('local') >= 0) next = 'local';
      else if (open.indexOf('peerjs') >= 0) next = 'peerjs';
      else if (open.indexOf('firebase-relay') >= 0) next = 'firebase-relay';
      var prev = active;
      active = next;
      metrics.activeTransport = labelOf(active);
      metrics.transportSummary = 'active: ' + labelOf(active) + '; open links: ' + (open.map(labelOf).join(', ') || 'none');
      if (prev && next && prev !== next) {
        var sw = { ts: Date.now(), time: formatTime(), from: prev, to: next };
        switches.push(sw); metrics.switches.push(sw);
        recordEvent(metrics, 'switch', 'Route switch ' + prev + ' -> ' + next);
        if (opts.onSwitch) opts.onSwitch(prev, next);
      }
    }
    function linkUp(link, l) {
      var wasUp = isUp();
      l.open = true;
      links[link] = l;
      chooseActive();
      if (!wasUp) {
        clearTimeout(graceTimer);
        if (everConnected) metrics.reconnects++;
        everConnected = true; up = true;
        if (metrics.timeToFirstConnectMs === null) metrics.timeToFirstConnectMs = Date.now() - metrics.startedAt;
        setStatus('online', 'Connected via ' + labelOf(active), false);
        if (opts.onConnect) opts.onConnect(labelOf(active));
      } else {
        recordEvent(metrics, 'connect', 'Second link up via ' + link + '; active ' + labelOf(active));
        if (opts.onConnect) opts.onConnect(labelOf(active));
      }
      recordEvent(metrics, 'link', 'Link up: ' + link);
      emit();
    }
    function linkDown(link, reason) {
      if (!links[link]) return;
      var wasUp = isUp();
      delete links[link];
      chooseActive();
      recordEvent(metrics, 'link-down', 'Link ' + link + ' down (' + (reason || '') + ')');
      if (wasUp && !isUp()) {
        up = false;
        metrics.disconnects++;
        metrics.lastDisconnectAt = formatTime(Date.now());
        if (everConnected && graceMs > 0) {
          setStatus('grace', reason + ' - holding UI for ' + Math.round(graceMs / 1000) + 's grace', true);
          clearTimeout(graceTimer);
          graceTimer = setTimeout(function () { if (!isUp() && !destroyed) setStatus('reconnecting', 'Grace window expired (' + reason + ')', false); }, graceMs);
        } else setStatus('reconnecting', reason || 'reconnecting', false);
        if (opts.onDisconnect) opts.onDisconnect(reason);
      }
      emit();
    }

    function sendOn(link, m) {
      var l = links[link];
      if (!l || !l.open || destroyed) return false;
      metrics.sent++;
      return l.send(m);
    }
    function send(m) {
      if (!active) { metrics.sendErrors++; return false; }
      return sendOn(active, m);
    }

    function handleIncoming(link, msg) {
      if (!msg || typeof msg !== 'object') return;
      metrics.received++;
      if (msg.t === 'ping') { sendOn(link, { t: 'pong', id: msg.id, ts: msg.ts }); return; }
      if (msg.t === 'pong' && pending[msg.id]) {
        var q = pending[msg.id]; delete pending[msg.id];
        var rtt = Date.now() - q.at;
        addRtt(linkRtt(metrics, q.link), rtt);
        if (q.link === active) addRtt(metrics.rtt, rtt);
        emit();
        return;
      }
      if (msg.t === 'metrics-req') {
        var snap = metricsOut(metrics);
        snap.name = helloInfo.name; snap.clientId = clientId; snap.activeLink = active;
        snap.openLinks = openLinks();
        // reply on the link the request arrived on, so it works whichever link is active
        sendOn(link, { t: 'metrics-res', reqId: msg.reqId || '', m: snap });
        return;
      }
      if (opts.onMessage) opts.onMessage(msg, link);
      emit();
    }

    // --- Local
    function startLocal() {
      if (typeof root.BroadcastChannel !== 'function') { recordError(metrics, 'unsupported', 'BroadcastChannel unavailable'); setStatus('error', 'BroadcastChannel unavailable', false); return; }
      bc = new root.BroadcastChannel('ztp-jt2-' + code);
      var l = { open: false, send: function (m) { try { bc.postMessage({ from: clientId, to: 'H', m: m }); return true; } catch (e) { metrics.sendErrors++; return false; } } };
      bc.onmessage = function (ev) {
        var d = ev.data || {};
        if (d.to !== clientId) return;
        if (d.m && d.m.__ack) { if (!links.local) linkUp('local', l); return; }
        handleIncoming('local', d.m);
      };
      function hello() { if (!destroyed && !links.local) { bc.postMessage({ from: clientId, to: 'H', m: { __hello: 1, cid: clientId } }); retryTimer = setTimeout(hello, 1500); } }
      hello();
    }

    // --- PeerJS
    function startPeerJs() {
      metrics.broker.peerjs = 'connecting';
      if (typeof root.Peer !== 'function') { recordError(metrics, 'peerjs-missing', 'PeerJS library did not load'); metrics.broker.peerjs = 'missing'; if (route === 'auto' || route === 'parallel') startFirebaseRelay(); return; }
      recordEvent(metrics, 'peerjs', 'Creating PeerJS client (' + route + ')');
      try { peer = new root.Peer(peerOptsFor(route)); }
      catch (e) { recordError(metrics, 'peerjs-init', (e && e.message) || String(e)); schedulePeerRetry(); return; }
      peer.on('open', function (id) {
        if (destroyed) return;
        metrics.broker.peerjs = 'online';
        recordEvent(metrics, 'peerjs', 'Client broker open (' + id + '); dialing ' + PEER_PREFIX + code);
        dialHost();
      });
      peer.on('error', function (err) {
        var et = (err && err.type) || 'peer-error', em = (err && err.message) || String(err);
        recordError(metrics, et, em + (et === 'negotiation-failed' ? ' [ICE failed: the WebRTC link could not be established]' : ''));
        if (et === 'peer-unavailable' && !isUp()) setStatus('reconnecting', 'Room ' + code + ' not found on PeerJS broker yet', false);
        schedulePeerRetry();
      });
      peer.on('disconnected', function () {
        if (destroyed) return;
        metrics.broker.peerjs = 'disconnected';
        recordEvent(metrics, 'peerjs', 'Client broker disconnected');
        if (peer && !peer.destroyed) setTimeout(function () { try { peer.reconnect(); } catch (e) {} }, 1000);
      });
    }
    function dialHost() {
      if (destroyed || !peer || peer.destroyed || links.peerjs) return;
      dialAttempts++;
      var target = PEER_PREFIX + code;
      recordEvent(metrics, 'dial', 'Dial attempt #' + dialAttempts + ' -> ' + target);
      try { conn = peer.connect(target, { reliable: true }); }
      catch (e) { recordError(metrics, 'dial-error', (e && e.message) || String(e)); schedulePeerRetry(); return; }
      var c = conn;
      clearTimeout(dialTimer);
      dialTimer = setTimeout(function () {
        if (destroyed || c !== conn || c.open) return;
        recordError(metrics, 'ice-timeout', 'DataChannel did not open within 6s (attempt #' + dialAttempts + ')');
        if (c.peerConnection) inspectIceStats(c.peerConnection).then(function (st) { if (!links.peerjs) metrics.ice = st; recordEvent(metrics, 'ice', 'Timeout ICE state: ' + st.iceState + ' / gathering: ' + st.gatheringState); emit(); });
        try { c.close(); } catch (e) {}
        schedulePeerRetry();
      }, 6000);
      var l = { open: false, pc: null, ice: null, send: function (m) { try { c.send(m); return true; } catch (e) { metrics.sendErrors++; recordError(metrics, 'send', e.message || String(e)); return false; } } };
      c.on('open', function () {
        clearTimeout(dialTimer);
        if (destroyed || c !== conn) return;
        l.pc = c.peerConnection || null;
        try { c.send({ __hello: 1, cid: clientId, name: helloInfo.name, device: helloInfo.device }); } catch (e) {}
        // link counts as up once the screen acks the hello
        l._ackWait = setTimeout(function () { if (!destroyed && c === conn && !links.peerjs) { recordEvent(metrics, 'peerjs', 'No hello ack from screen'); } }, 4000);
      });
      c.on('data', function (d) {
        if (destroyed || c !== conn || !d) return;
        if (d.__ack) {
          clearTimeout(l._ackWait);
          if (l.pc) inspectIceStats(l.pc).then(function (st) { l.ice = st; metrics.ice = st; if (!links.peerjs) linkUp('peerjs', l); });
          else if (!links.peerjs) linkUp('peerjs', l);
          return;
        }
        handleIncoming('peerjs', d);
      });
      c.on('close', function () { clearTimeout(dialTimer); if (destroyed || c !== conn) return; if (links.peerjs === l) linkDown('peerjs', 'DataChannel closed'); schedulePeerRetry(); });
      c.on('error', function (err) { if (destroyed || c !== conn) return; recordError(metrics, (err && err.type) || 'conn-error', (err && err.message) || String(err)); });
    }
    function schedulePeerRetry() {
      if (destroyed || links.peerjs) return;
      clearTimeout(retryTimer);
      peerTries++;
      var delay = Math.min(2500 + peerTries * 1000, 8000);
      retryTimer = setTimeout(function () {
        if (destroyed || links.peerjs) return;
        if (!peer || peer.destroyed) startPeerJs();
        else if (peer.open) dialHost();
        else schedulePeerRetry();
      }, delay);
    }

    // --- Firebase relay
    function startFirebaseRelay() {
      if (relayStarted || destroyed) return;
      relayStarted = true;
      metrics.broker.relay = 'connecting';
      recordEvent(metrics, 'relay', 'Connecting via Firebase Firestore relay...');
      loadFirebase().then(function (api) {
        if (destroyed) return;
        return api.ensureUser().then(function () { return api; });
      }).then(function (api) {
        if (!api || destroyed) return;
        fbApi = api;
        var l = { open: false, send: function (m) {
          var wrapped = Object.assign({ _app: APP }, m);
          api.fs.addDoc(fbMsgsRef(api, code), { from: clientId, to: 'H', d: JSON.stringify(wrapped), uid: api.auth.currentUser.uid, ts: api.fs.serverTimestamp() })
            .catch(function (err) { metrics.sendErrors++; recordError(metrics, 'relay-send', (err && err.code) || (err && err.message) || String(err)); });
          return true;
        } };
        fbUnsub = api.fs.onSnapshot(fbMsgsRef(api, code), function (snap) {
          if (destroyed) return;
          snap.docChanges().forEach(function (ch) {
            if (ch.type !== 'added') return;
            var id = ch.doc.id;
            if (fbSeen[id]) return;
            fbSeen[id] = 1;
            var m = ch.doc.data() || {};
            if (m.to !== clientId) return;
            var body = null;
            try { body = JSON.parse(m.d); } catch (e) { return; }
            if (!body || body._app !== APP) return;
            if (body.__ack) { metrics.broker.relay = 'ready'; if (!links['firebase-relay']) linkUp('firebase-relay', l); return; }
            handleIncoming('firebase-relay', body);
          });
        }, function (err) {
          metrics.broker.relay = 'error';
          recordError(metrics, (err && err.code) || 'relay-listen', (err && err.message) || String(err));
        });
        function hello() {
          if (destroyed || links['firebase-relay']) return;
          l.send({ __hello: 1, cid: clientId, name: helloInfo.name, device: helloInfo.device });
          setTimeout(hello, 3000);
        }
        hello();
      }).catch(function (err) {
        if (destroyed) return;
        metrics.broker.relay = 'error';
        recordError(metrics, (err && err.code) || 'relay-init', (err && err.message) || String(err));
        relayStarted = false;
        if (!routeUsesPeer(route)) setStatus('error', 'Firebase relay unavailable: ' + ((err && err.code) || (err && err.message) || err), false);
      });
    }

    var lastPing = 0;
    tickIv = setInterval(function () {
      if (destroyed) return;
      var now = Date.now();
      Object.keys(pending).forEach(function (id) { var q = pending[id]; if (now - q.at > 8000) { delete pending[id]; linkRtt(metrics, q.link).lost++; } });
      if (now - lastPing >= 1500) {
        lastPing = now;
        openLinks().forEach(function (l) { pingSeq++; var id = 'c' + pingSeq; pending[id] = { link: l, at: now }; if (!sendOn(l, { t: 'ping', id: id, ts: now })) delete pending[id]; });
      }
      if (links.peerjs && links.peerjs.pc) inspectIceStats(links.peerjs.pc).then(function (st) { links.peerjs.ice = st; metrics.ice = st; chooseActive(); emit(); });
    }, 1000);

    setStatus('connecting', 'Room ' + code + ' via ' + route, false);
    if (route === 'local') startLocal();
    else {
      if (routeUsesPeer(route)) startPeerJs();
      if (route === 'parallel' || route === 'firebase-relay') startFirebaseRelay();
      if (route === 'auto') {
        fallbackTimer = setTimeout(function () {
          if (!links.peerjs && !destroyed) { recordEvent(metrics, 'fallback', 'PeerJS did not open within 4.5 s - trying Firebase cloud relay backup'); startFirebaseRelay(); }
        }, 4500);
      }
    }

    return {
      id: clientId, code: code, route: route, metrics: metrics,
      send: send,
      setInfo: function (name) { helloInfo.name = name || helloInfo.name; },
      setGraceMs: function (ms) { graceMs = ms; },
      activeLink: function () { return active; },
      openLinks: openLinks,
      pingBurst: function (count) {
        var n = count || 10, i = 0;
        var iv = setInterval(function () {
          if (destroyed || !isUp() || i >= n) { clearInterval(iv); return; }
          openLinks().forEach(function (l) { pingSeq++; var id = 'c' + pingSeq; pending[id] = { link: l, at: Date.now() }; sendOn(l, { t: 'ping', id: id, ts: Date.now() }); });
          i++;
        }, 150);
      },
      metricsOut: function () { var o = metricsOut(metrics); o.name = helloInfo.name; o.clientId = clientId; o.activeLink = active; o.openLinks = openLinks(); return o; },
      reconnect: function () {
        if (destroyed) return;
        recordEvent(metrics, 'manual', 'Manual reconnect requested');
        if (conn) { try { conn.close(); } catch (e) {} conn = null; }
        if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
        if (links.peerjs) linkDown('peerjs', 'manual reconnect');
        if (route === 'local') startLocal();
        else {
          if (routeUsesPeer(route)) startPeerJs();
          if (routeUsesRelay(route) && !relayStarted) startFirebaseRelay();
          if (routeUsesRelay(route) && fbApi && !links['firebase-relay']) { relayStarted = false; startFirebaseRelay(); }
        }
      },
      destroy: function () {
        destroyed = true;
        clearInterval(tickIv); clearTimeout(retryTimer); clearTimeout(fallbackTimer); clearTimeout(graceTimer); clearTimeout(dialTimer);
        try { if (bc && links.local) bc.postMessage({ from: clientId, to: 'H', m: { __bye: 1 } }); } catch (e) {}
        try { if (conn && conn.open) conn.send({ __bye: 1 }); } catch (e) {}
        try { if (fbUnsub) fbUnsub(); } catch (e) {}
        try { if (bc) bc.close(); } catch (e) {}
        try { if (conn) conn.close(); } catch (e) {}
        try { if (peer) peer.destroy(); } catch (e) {}
      }
    };
  }

  root.ZTPJoinNet = {
    VERSION: 'v02', ROUTES: ROUTES, makeCode: makeCode, getDeviceInfo: getDeviceInfo, inspectIceStats: inspectIceStats,
    rttText: rttText, createHost: createHost, createClient: createClient
  };
})(window);
