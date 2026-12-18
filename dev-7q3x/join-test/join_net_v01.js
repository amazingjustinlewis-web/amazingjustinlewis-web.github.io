/* Zero to Phi — Join Test & Connection Telemetry Layer (v01)
 * Reusable, minimal transport + metrics wrapper for testing and comparing:
 *   - auto          : PeerJS (STUN+TURN) with automatic Firebase Firestore relay fallback
 *   - peerjs-stun   : PeerJS + Google STUN only (current Bubble Hockey / minikit path)
 *   - peerjs-turn   : PeerJS + Google/Cloudflare STUN + OpenRelay TURN (Red Deer Rich WebRTC path)
 *   - firebase-relay: Firebase Firestore relay only (Red Deer Rich cloud backup path)
 *   - local         : BroadcastChannel (same-browser tabs only, no network)
 *
 * Exposes window.ZTPJoinNet
 */
(function (root) {
  'use strict';

  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  function makeCode() {
    var s = '';
    for (var i = 0; i < 4; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)];
    return s;
  }

  var ROUTES = {
    'auto':           { id: 'auto',           label: 'Auto (PeerJS STUN+TURN -> Cloud Relay)', short: 'Auto' },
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

  var PEER_PREFIX = 'ztp-jointest-v1-';

  // Same public client-side web config already used by dev-7q3x/rdr-phone/js/net_v078.js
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
    if (root.__ZTP_JT_FB) {
      fbPromise = Promise.resolve(root.__ZTP_JT_FB);
      return fbPromise;
    }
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
    }).catch(function (err) {
      fbPromise = null;
      throw err;
    });
    return fbPromise;
  }

  function fbRoomRef(api, code) {
    return api.fs.doc(api.db, 'relays', String(code || '').toUpperCase());
  }
  function fbMsgsRef(api, code) {
    return api.fs.collection(api.db, 'relays', String(code || '').toUpperCase(), 'm');
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function formatTime(ts) {
    var d = new Date(ts || Date.now());
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    var ss = String(d.getSeconds()).padStart(2, '0');
    var ms = String(d.getMilliseconds()).padStart(3, '0');
    return hh + ':' + mm + ':' + ss + '.' + ms;
  }

  function getDeviceInfo() {
    var ua = navigator.userAgent || '';
    var browser = 'Unknown';
    if (/Edg\//.test(ua)) browser = 'Edge';
    else if (/CriOS\/|Chrome\//.test(ua)) browser = 'Chrome';
    else if (/Firefox\/|FxiOS\//.test(ua)) browser = 'Firefox';
    else if (/Safari\//.test(ua)) browser = 'Safari';

    var os = 'Unknown';
    if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS X/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';

    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    var netType = conn ? (conn.effectiveType || conn.type || 'unknown') : 'unknown';

    return {
      short: browser + ' / ' + os,
      browser: browser,
      os: os,
      ua: ua,
      screen: (window.screen ? (window.screen.width + 'x' + window.screen.height) : 'n/a'),
      viewport: window.innerWidth + 'x' + window.innerHeight,
      online: navigator.onLine,
      netType: netType
    };
  }

  function peerOptsFor(route) {
    var ice = (route === 'peerjs-stun') ? GOOGLE_STUN : TURN_ICE;
    return {
      debug: 1,
      config: {
        iceServers: ice,
        iceTransportPolicy: 'all',
        iceCandidatePoolSize: 4
      }
    };
  }

  // Inspect selected ICE candidate pair from an RTCPeerConnection
  function inspectIceStats(pc) {
    if (!pc || typeof pc.getStats !== 'function') {
      return Promise.resolve({
        available: false,
        iceState: pc ? pc.iceConnectionState : 'n/a',
        gatheringState: pc ? pc.iceGatheringState : 'n/a',
        signalingState: pc ? pc.signalingState : 'n/a',
        localType: 'n/a',
        remoteType: 'n/a',
        protocol: 'n/a',
        transport: 'unknown'
      });
    }
    return pc.getStats().then(function (stats) {
      var pairs = [];
      var candidates = {};
      var selectedPairId = null;

      stats.forEach(function (report) {
        if (report.type === 'transport' && report.selectedCandidatePairId) {
          selectedPairId = report.selectedCandidatePairId;
        }
        if (report.type === 'local-candidate' || report.type === 'remote-candidate') {
          candidates[report.id] = report;
        }
        if (report.type === 'candidate-pair') {
          pairs.push(report);
        }
      });

      var pair = null;
      if (selectedPairId) {
        pair = pairs.find(function (p) { return p.id === selectedPairId; }) || null;
      }
      if (!pair) {
        pair = pairs.find(function (p) { return p.nominated && p.state === 'succeeded'; })
            || pairs.find(function (p) { return p.state === 'succeeded'; })
            || pairs[0] || null;
      }

      var local = pair && pair.localCandidateId ? candidates[pair.localCandidateId] : null;
      var remote = pair && pair.remoteCandidateId ? candidates[pair.remoteCandidateId] : null;
      var localType = (local && local.candidateType) || 'unknown';
      var remoteType = (remote && remote.candidateType) || 'unknown';
      var protocol = (local && local.protocol) || (remote && remote.protocol) || 'unknown';

      var transport = 'direct';
      if (localType === 'relay' || remoteType === 'relay') transport = 'turn-relay';
      else if (localType === 'unknown' && remoteType === 'unknown') transport = 'unknown';

      return {
        available: true,
        iceState: pc.iceConnectionState || 'unknown',
        gatheringState: pc.iceGatheringState || 'unknown',
        signalingState: pc.signalingState || 'unknown',
        localType: localType,
        remoteType: remoteType,
        protocol: protocol,
        currentRttMs: (pair && typeof pair.currentRoundTripTime === 'number') ? Math.round(pair.currentRoundTripTime * 1000) : null,
        transport: transport
      };
    }).catch(function () {
      return {
        available: false,
        iceState: pc.iceConnectionState || 'unknown',
        gatheringState: pc.iceGatheringState || 'unknown',
        signalingState: pc.signalingState || 'unknown',
        localType: 'err',
        remoteType: 'err',
        protocol: 'err',
        transport: 'unknown'
      };
    });
  }

  // Telemetry tracker shared by Host and Client
  function createMetrics(role, route, code) {
    var startedAt = Date.now();
    return {
      role: role,
      route: route,
      code: code,
      peerId: '',
      device: getDeviceInfo(),
      startedAt: startedAt,
      startedIso: nowIso(),
      status: 'init',
      activeTransport: 'none',
      timeToOnlineMs: null,
      timeToFirstConnectMs: null,
      sent: 0,
      received: 0,
      sendErrors: 0,
      disconnects: 0,
      reconnects: 0,
      lastDisconnectAt: null,
      rttSamples: [],
      rttCurrentMs: null,
      rttAvgMs: null,
      rttMinMs: null,
      rttMaxMs: null,
      rttJitterMs: null,
      ice: {
        iceState: 'n/a',
        gatheringState: 'n/a',
        localType: 'n/a',
        remoteType: 'n/a',
        protocol: 'n/a',
        transport: 'n/a'
      },
      errors: [],
      events: []
    };
  }

  function recordEvent(m, kind, msg, extra) {
    var now = Date.now();
    var entry = {
      ts: now,
      time: formatTime(now),
      relMs: now - m.startedAt,
      kind: kind,
      msg: msg
    };
    if (extra) entry.extra = extra;
    m.events.push(entry);
    if (m.events.length > 200) m.events.shift();
    return entry;
  }

  function recordError(m, type, msg) {
    var now = Date.now();
    var err = {
      ts: now,
      time: formatTime(now),
      relMs: now - m.startedAt,
      type: String(type || 'error'),
      msg: String(msg || '')
    };
    m.errors.push(err);
    if (m.errors.length > 50) m.errors.shift();
    recordEvent(m, 'error', '[' + err.type + '] ' + err.msg);
    return err;
  }

  function recordRtt(m, rttMs) {
    if (typeof rttMs !== 'number' || !isFinite(rttMs) || rttMs < 0) return;
    var v = Math.round(rttMs);
    m.rttCurrentMs = v;
    m.rttSamples.push(v);
    if (m.rttSamples.length > 60) m.rttSamples.shift();
    var sum = 0, min = Infinity, max = -Infinity;
    for (var i = 0; i < m.rttSamples.length; i++) {
      var x = m.rttSamples[i];
      sum += x;
      if (x < min) min = x;
      if (x > max) max = x;
    }
    m.rttAvgMs = Math.round(sum / m.rttSamples.length);
    m.rttMinMs = min;
    m.rttMaxMs = max;
    if (m.rttSamples.length >= 2) {
      var diffSum = 0;
      for (var j = 1; j < m.rttSamples.length; j++) {
        diffSum += Math.abs(m.rttSamples[j] - m.rttSamples[j - 1]);
      }
      m.rttJitterMs = Math.round(diffSum / (m.rttSamples.length - 1));
    }
  }

  // =========================================================================
  // HOST (Screen)
  // =========================================================================
  function createHost(opts) {
    var code = (opts.code || makeCode()).toUpperCase();
    var route = ROUTES[opts.route] ? opts.route : 'auto';
    var metrics = createMetrics('screen', route, code);
    var conns = {}; // id -> wrapper { id, via, open, send, close, pc, ice }
    var destroyed = false;
    var peer = null;
    var bc = null;
    var fbApi = null;
    var fbUnsub = null;
    var fbBeat = null;
    var fbSeen = {};
    var statsIv = null;

    function emitUpdate() {
      if (opts.onMetrics) opts.onMetrics(metrics);
    }

    function setStatus(s, detail) {
      metrics.status = s;
      if (s === 'online' && metrics.timeToOnlineMs === null) {
        metrics.timeToOnlineMs = Date.now() - metrics.startedAt;
      }
      recordEvent(metrics, 'status', s + (detail ? ' (' + detail + ')' : ''));
      if (opts.onStatus) opts.onStatus(s, code, detail || '');
      emitUpdate();
    }

    function registerConn(wrapper) {
      conns[wrapper.id] = wrapper;
      if (metrics.timeToFirstConnectMs === null) {
        metrics.timeToFirstConnectMs = Date.now() - metrics.startedAt;
      }
      recordEvent(metrics, 'connect', 'Phone connected: ' + wrapper.id + ' via ' + wrapper.via);
      if (opts.onConnect) opts.onConnect(wrapper);
      emitUpdate();
    }

    function removeConn(id, reason) {
      var c = conns[id];
      if (!c) return;
      c.open = false;
      delete conns[id];
      metrics.disconnects++;
      metrics.lastDisconnectAt = formatTime(Date.now());
      recordEvent(metrics, 'disconnect', 'Phone disconnected: ' + id + (reason ? ' (' + reason + ')' : ''));
      if (opts.onDisconnect) opts.onDisconnect(id, reason);
      emitUpdate();
    }

    function handleIncoming(wrapper, msg) {
      if (!msg || typeof msg !== 'object') return;
      metrics.received++;
      if (msg.t === 'ping') {
        wrapper.send({ t: 'pong', id: msg.id, ts: msg.ts, serverTs: Date.now() });
        emitUpdate();
        return;
      }
      if (opts.onMessage) opts.onMessage(wrapper, msg);
      emitUpdate();
    }

    // --- 1. Local BroadcastChannel
    function startLocal() {
      if (typeof root.BroadcastChannel !== 'function') {
        recordError(metrics, 'unsupported', 'BroadcastChannel not supported in this browser');
        setStatus('offline', 'BroadcastChannel unavailable');
        return;
      }
      bc = new root.BroadcastChannel('ztp-jt-' + code);
      metrics.peerId = 'local-' + code;
      metrics.activeTransport = 'local';
      bc.onmessage = function (ev) {
        var d = ev.data || {};
        if (d.to !== 'H' || !d.from) return;
        var cid = d.from;
        if (d.m && d.m.__hello) {
          if (!conns[cid]) {
            var w = {
              id: cid,
              via: 'local',
              open: true,
              ice: { localType: 'local', remoteType: 'local', protocol: 'bc', transport: 'local' },
              send: function (m) {
                if (!w.open || destroyed) return false;
                metrics.sent++;
                try { bc.postMessage({ from: 'H', to: cid, m: m }); return true; }
                catch (e) { metrics.sendErrors++; return false; }
              },
              close: function () { removeConn(cid, 'closed'); }
            };
            registerConn(w);
          }
          conns[cid].send({ __ack: 1, via: 'local' });
          return;
        }
        if (d.m && d.m.__bye) {
          removeConn(cid, 'client left');
          return;
        }
        if (conns[cid]) handleIncoming(conns[cid], d.m);
      };
      setStatus('online', 'BroadcastChannel ready');
    }

    // --- 2. PeerJS Host
    function startPeerJs() {
      if (typeof root.Peer !== 'function') {
        recordError(metrics, 'peerjs-missing', 'PeerJS library did not load');
        if (route !== 'auto') setStatus('offline', 'PeerJS not loaded');
        return;
      }
      var peerId = PEER_PREFIX + code;
      metrics.peerId = peerId;
      recordEvent(metrics, 'peerjs', 'Opening PeerJS host ' + peerId + ' (' + route + ')');
      try {
        peer = new root.Peer(peerId, peerOptsFor(route));
      } catch (e) {
        recordError(metrics, 'peerjs-init', e && e.message ? e.message : String(e));
        if (route !== 'auto') setStatus('offline', 'PeerJS init error');
        return;
      }

      peer.on('open', function (id) {
        if (destroyed) return;
        metrics.peerId = id;
        if (metrics.activeTransport === 'none') metrics.activeTransport = route === 'peerjs-stun' ? 'peerjs-stun' : 'peerjs-turn';
        setStatus('online', 'PeerJS broker connected (' + id + ')');
      });

      peer.on('connection', function (conn) {
        if (destroyed) return;
        var cid = conn.peer || conn.connectionId || ('P' + Math.random().toString(36).slice(2, 7));
        recordEvent(metrics, 'peerjs', 'Incoming DataChannel from ' + cid);

        var wrapper = {
          id: cid,
          via: route === 'peerjs-stun' ? 'peerjs-stun' : 'peerjs-turn',
          open: false,
          pc: conn.peerConnection || null,
          ice: null,
          send: function (m) {
            if (!wrapper.open || !conn.open) { metrics.sendErrors++; return false; }
            metrics.sent++;
            try { conn.send(m); return true; }
            catch (e) { metrics.sendErrors++; recordError(metrics, 'send', e.message || String(e)); return false; }
          },
          close: function () {
            try { conn.close(); } catch (e) {}
            removeConn(cid, 'closed by host');
          }
        };

        conn.on('open', function () {
          if (destroyed) return;
          wrapper.open = true;
          wrapper.pc = conn.peerConnection || wrapper.pc;
          registerConn(wrapper);
          if (wrapper.pc) {
            inspectIceStats(wrapper.pc).then(function (st) {
              wrapper.ice = st;
              metrics.ice = st;
              if (st.transport && st.transport !== 'unknown') {
                metrics.activeTransport = st.transport;
                wrapper.via = st.transport === 'turn-relay' ? 'turn-relay' : 'direct';
              }
              emitUpdate();
            });
          }
        });

        conn.on('data', function (d) {
          if (destroyed) return;
          handleIncoming(wrapper, d);
        });

        conn.on('close', function () {
          removeConn(cid, 'DataChannel closed');
        });

        conn.on('error', function (err) {
          recordError(metrics, (err && err.type) || 'conn-error', (err && err.message) || String(err));
          removeConn(cid, 'DataChannel error');
        });
      });

      peer.on('disconnected', function () {
        if (destroyed) return;
        recordEvent(metrics, 'peerjs', 'Broker disconnected; reconnecting...');
        setTimeout(function () {
          if (!destroyed && peer && !peer.destroyed) {
            try { peer.reconnect(); } catch (e) {}
          }
        }, 1200);
      });

      peer.on('error', function (err) {
        var et = (err && err.type) || 'peer-error';
        var em = (err && err.message) || String(err);
        recordError(metrics, et, em);
        if (et === 'unavailable-id') {
          setStatus('error', 'Room code already in use on broker; generate a new room');
        } else if (route !== 'auto') {
          setStatus('error', et + ': ' + em);
        }
        emitUpdate();
      });
    }

    // --- 3. Firebase Firestore Relay Host
    function startFirebaseRelay() {
      recordEvent(metrics, 'relay', 'Initializing Firebase Firestore relay...');
      loadFirebase().then(function (api) {
        if (destroyed) return;
        return api.ensureUser().then(function () { return api; });
      }).then(function (api) {
        if (!api || destroyed) return;
        fbApi = api;
        var rref = fbRoomRef(api, code);
        return api.fs.setDoc(rref, {
          kind: 'host',
          uid: api.auth.currentUser.uid,
          ts: api.fs.serverTimestamp()
        }).then(function () {
          if (destroyed) return;
          recordEvent(metrics, 'relay', 'Firebase relay room registered (relays/' + code + ')');
          if (metrics.status !== 'online') {
            metrics.activeTransport = 'firebase-relay';
            setStatus('online', 'Firebase cloud relay ready');
          }
          fbBeat = setInterval(function () {
            if (destroyed) return;
            api.fs.setDoc(rref, {
              kind: 'host',
                  uid: api.auth.currentUser.uid,
              ts: api.fs.serverTimestamp()
            }).catch(function () {});
          }, 10000);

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
              if (!body || body._app !== 'ztp-jt') return;
              var cid = m.from;

              function ensureFbConn() {
                if (conns[cid] && conns[cid].via === 'firebase-relay') return conns[cid];
                var w = {
                  id: cid,
                  via: 'firebase-relay',
                  open: true,
                  ice: { localType: 'n/a', remoteType: 'n/a', protocol: 'https', transport: 'firebase-relay' },
                  send: function (payload) {
                    if (!w.open || destroyed || !fbApi) return false;
                    metrics.sent++;
                    var wrapped = Object.assign({ _app: 'ztp-jt' }, payload);
                    fbApi.fs.addDoc(fbMsgsRef(fbApi, code), {
                      from: 'H',
                      to: cid,
                      d: JSON.stringify(wrapped),
                      uid: fbApi.auth.currentUser.uid,
                      ts: fbApi.fs.serverTimestamp()
                    }).catch(function (err) {
                      metrics.sendErrors++;
                      recordError(metrics, 'relay-send', (err && err.code) || (err && err.message) || String(err));
                    });
                    return true;
                  },
                  close: function () { removeConn(cid, 'closed'); }
                };
                registerConn(w);
                return w;
              }

              if (body.__hello) {
                var w = ensureFbConn();
                w.send({ __ack: 1, via: 'firebase-relay' });
                return;
              }
              if (body.__bye) {
                removeConn(cid, 'client left');
                return;
              }
              var connW = ensureFbConn();
              handleIncoming(connW, body);
            });
          }, function (err) {
            recordError(metrics, (err && err.code) || 'relay-listen', (err && err.message) || String(err));
            if (route === 'firebase-relay') setStatus('error', 'Firestore listen failed: ' + ((err && err.code) || err));
            emitUpdate();
          });
        });
      }).catch(function (err) {
        if (destroyed) return;
        recordError(metrics, (err && err.code) || 'relay-init', (err && err.message) || String(err));
        if (route === 'firebase-relay') setStatus('error', 'Firebase relay failed: ' + ((err && err.code) || (err && err.message) || err));
        emitUpdate();
      });
    }

    // Periodic ICE stats refresh for WebRTC connections
    statsIv = setInterval(function () {
      if (destroyed) return;
      var keys = Object.keys(conns);
      for (var i = 0; i < keys.length; i++) {
        (function (w) {
          if (!w || !w.pc) return;
          inspectIceStats(w.pc).then(function (st) {
            w.ice = st;
            metrics.ice = st;
            if (st.transport && st.transport !== 'unknown') {
              w.via = st.transport === 'turn-relay' ? 'turn-relay' : 'direct';
            }
            emitUpdate();
          });
        })(conns[keys[i]]);
      }
    }, 3000);

    setStatus('connecting', route);
    if (route === 'local') {
      startLocal();
    } else if (route === 'firebase-relay') {
      startFirebaseRelay();
    } else if (route === 'auto') {
      startPeerJs();
      startFirebaseRelay();
    } else {
      startPeerJs();
    }

    return {
      code: code,
      route: route,
      metrics: metrics,
      conns: conns,
      send: function (id, msg) {
        var c = conns[id];
        return c ? c.send(msg) : false;
      },
      broadcast: function (msg) {
        var keys = Object.keys(conns);
        for (var i = 0; i < keys.length; i++) {
          if (conns[keys[i]]) conns[keys[i]].send(msg);
        }
      },
      destroy: function () {
        destroyed = true;
        clearInterval(statsIv);
        clearInterval(fbBeat);
        try { if (fbUnsub) fbUnsub(); } catch (e) {}
        try { if (bc) bc.close(); } catch (e) {}
        try { if (peer) peer.destroy(); } catch (e) {}
        conns = {};
      }
    };
  }

  // =========================================================================
  // CLIENT (Phone)
  // =========================================================================
  function createClient(opts) {
    var code = String(opts.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    var route = ROUTES[opts.route] ? opts.route : 'auto';
    var graceMs = typeof opts.graceMs === 'number' ? opts.graceMs : 6000;
    var clientId = 'P' + Math.random().toString(36).slice(2, 8).toUpperCase();
    var metrics = createMetrics('phone', route, code);
    metrics.peerId = clientId;

    var destroyed = false;
    var connected = false;
    var everConnected = false;
    var peer = null;
    var conn = null;
    var bc = null;
    var fbApi = null;
    var fbUnsub = null;
    var fbSeen = {};
    var fbReady = false;
    var activeMode = 'none'; // 'peerjs' | 'firebase-relay' | 'local'
    var pingIv = null;
    var statsIv = null;
    var retryTimer = null;
    var fallbackTimer = null;
    var graceTimer = null;
    var pingSeq = 0;
    var dialAttempts = 0;

    function emitUpdate() {
      if (opts.onMetrics) opts.onMetrics(metrics);
    }

    function setStatus(s, detail, inGrace) {
      metrics.status = s;
      recordEvent(metrics, 'status', s + (detail ? ' (' + detail + ')' : ''));
      if (opts.onStatus) opts.onStatus(s, detail || '', !!inGrace);
      emitUpdate();
    }

    function markConnected(mode, transportLabel) {
      clearTimeout(graceTimer);
      clearTimeout(fallbackTimer);
      clearTimeout(retryTimer);
      var wasConnected = connected;
      connected = true;
      activeMode = mode;
      metrics.activeTransport = transportLabel || mode;
      if (everConnected && !wasConnected) {
        metrics.reconnects++;
      }
      everConnected = true;
      if (metrics.timeToOnlineMs === null) {
        metrics.timeToOnlineMs = Date.now() - metrics.startedAt;
      }
      if (metrics.timeToFirstConnectMs === null) {
        metrics.timeToFirstConnectMs = Date.now() - metrics.startedAt;
      }
      setStatus('online', 'Connected via ' + metrics.activeTransport, false);
      startPings();
      if (opts.onConnect) opts.onConnect(metrics.activeTransport);
    }

    function markDisconnected(reason) {
      var wasConnected = connected;
      connected = false;
      if (wasConnected) {
        metrics.disconnects++;
        metrics.lastDisconnectAt = formatTime(Date.now());
      }
      recordEvent(metrics, 'disconnect', reason || 'disconnected');

      if (everConnected && graceMs > 0) {
        setStatus('grace', reason + ' — holding UI for ' + Math.round(graceMs / 1000) + 's grace', true);
        clearTimeout(graceTimer);
        graceTimer = setTimeout(function () {
          if (!connected && !destroyed) {
            setStatus('reconnecting', 'Grace window expired (' + reason + ')', false);
          }
        }, graceMs);
      } else {
        setStatus('reconnecting', reason || 'reconnecting', false);
      }
    }

    function handleIncoming(msg) {
      if (!msg || typeof msg !== 'object') return;
      metrics.received++;
      if (msg.t === 'pong' && typeof msg.ts === 'number') {
        recordRtt(metrics, Date.now() - msg.ts);
        emitUpdate();
        return;
      }
      if (opts.onMessage) opts.onMessage(msg);
      emitUpdate();
    }

    function send(msg) {
      if (destroyed) return false;
      if (activeMode === 'local' && bc) {
        metrics.sent++;
        try { bc.postMessage({ from: clientId, to: 'H', m: msg }); return true; }
        catch (e) { metrics.sendErrors++; return false; }
      }
      if (activeMode === 'peerjs' && conn && conn.open) {
        metrics.sent++;
        try { conn.send(msg); return true; }
        catch (e) { metrics.sendErrors++; recordError(metrics, 'send', e.message || String(e)); return false; }
      }
      if (activeMode === 'firebase-relay' && fbReady && fbApi) {
        metrics.sent++;
        var wrapped = Object.assign({ _app: 'ztp-jt' }, msg);
        fbApi.fs.addDoc(fbMsgsRef(fbApi, code), {
          from: clientId,
          to: 'H',
          d: JSON.stringify(wrapped),
          uid: fbApi.auth.currentUser.uid,
          ts: fbApi.fs.serverTimestamp()
        }).catch(function (err) {
          metrics.sendErrors++;
          recordError(metrics, 'relay-send', (err && err.code) || (err && err.message) || String(err));
        });
        return true;
      }
      metrics.sendErrors++;
      return false;
    }

    function sendPing() {
      if (!connected || destroyed) return;
      pingSeq++;
      send({ t: 'ping', id: pingSeq, ts: Date.now() });
    }

    function startPings() {
      clearInterval(pingIv);
      sendPing();
      pingIv = setInterval(sendPing, 1500);
    }

    // --- 1. Local BroadcastChannel
    function startLocal() {
      if (typeof root.BroadcastChannel !== 'function') {
        recordError(metrics, 'unsupported', 'BroadcastChannel unavailable');
        setStatus('error', 'BroadcastChannel unavailable', false);
        return;
      }
      bc = new root.BroadcastChannel('ztp-jt-' + code);
      bc.onmessage = function (ev) {
        var d = ev.data || {};
        if (d.to !== clientId) return;
        if (d.m && d.m.__ack) {
          metrics.ice = { iceState: 'local', gatheringState: 'local', localType: 'local', remoteType: 'local', protocol: 'bc', transport: 'local' };
          markConnected('local', 'local');
          return;
        }
        handleIncoming(d.m);
      };
      bc.postMessage({ from: clientId, to: 'H', m: { __hello: 1 } });
      retryTimer = setTimeout(function () {
        if (!connected && !destroyed) {
          recordEvent(metrics, 'retry', 'Retrying local room hello...');
          bc.postMessage({ from: clientId, to: 'H', m: { __hello: 1 } });
        }
      }, 1500);
    }

    // --- 2. PeerJS Client
    function startPeerJs() {
      if (typeof root.Peer !== 'function') {
        recordError(metrics, 'peerjs-missing', 'PeerJS library did not load');
        if (route === 'auto') startFirebaseRelay();
        else setStatus('error', 'PeerJS not loaded', false);
        return;
      }

      if (route === 'auto') {
        clearTimeout(fallbackTimer);
        fallbackTimer = setTimeout(function () {
          if (!connected && !destroyed) {
            recordEvent(metrics, 'fallback', 'WebRTC did not open within 4.5s — trying Firebase cloud relay backup');
            startFirebaseRelay();
          }
        }, 4500);
      }

      recordEvent(metrics, 'peerjs', 'Creating PeerJS client (' + route + ')');
      try {
        peer = new root.Peer(peerOptsFor(route));
      } catch (e) {
        recordError(metrics, 'peerjs-init', e && e.message ? e.message : String(e));
        if (route === 'auto') startFirebaseRelay();
        else setStatus('error', 'PeerJS init error', false);
        return;
      }

      peer.on('open', function (id) {
        if (destroyed) return;
        metrics.peerId = id;
        recordEvent(metrics, 'peerjs', 'Client broker open (' + id + '); dialing ' + PEER_PREFIX + code);
        dialHost();
      });

      peer.on('error', function (err) {
        var et = (err && err.type) || 'peer-error';
        var em = (err && err.message) || String(err);
        recordError(metrics, et, em);
        if (et === 'peer-unavailable') {
          setStatus('reconnecting', 'Room ' + code + ' not found on PeerJS broker yet', false);
        }
        schedulePeerRetry();
      });

      peer.on('disconnected', function () {
        if (destroyed) return;
        recordEvent(metrics, 'peerjs', 'Client broker disconnected');
        if (peer && !peer.destroyed) {
          setTimeout(function () { try { peer.reconnect(); } catch (e) {} }, 1000);
        }
      });
    }

    function dialHost() {
      if (destroyed || !peer || peer.destroyed) return;
      dialAttempts++;
      var target = PEER_PREFIX + code;
      recordEvent(metrics, 'dial', 'Dial attempt #' + dialAttempts + ' -> ' + target);
      try {
        conn = peer.connect(target, { reliable: true });
      } catch (e) {
        recordError(metrics, 'dial-error', e && e.message ? e.message : String(e));
        schedulePeerRetry();
        return;
      }

      var thisConn = conn;
      var openTimeout = setTimeout(function () {
        if (destroyed || thisConn !== conn || thisConn.open) return;
        recordError(metrics, 'ice-timeout', 'DataChannel did not open within 6s (attempt #' + dialAttempts + ')');
        if (thisConn.peerConnection) {
          inspectIceStats(thisConn.peerConnection).then(function (st) {
            metrics.ice = st;
            recordEvent(metrics, 'ice', 'Timeout ICE state: ' + st.iceState + ' / gathering: ' + st.gatheringState);
            emitUpdate();
          });
        }
        try { thisConn.close(); } catch (e) {}
        schedulePeerRetry();
      }, 6000);

      thisConn.on('open', function () {
        clearTimeout(openTimeout);
        if (destroyed || thisConn !== conn) return;
        var pc = thisConn.peerConnection;
        if (pc) {
          pc.addEventListener('iceconnectionstatechange', function () {
            if (destroyed || thisConn !== conn) return;
            metrics.ice.iceState = pc.iceConnectionState;
            recordEvent(metrics, 'ice', 'ICE state -> ' + pc.iceConnectionState);
            emitUpdate();
          });
          inspectIceStats(pc).then(function (st) {
            metrics.ice = st;
            var tr = (st.transport === 'turn-relay') ? 'turn-relay' : 'direct';
            markConnected('peerjs', tr);
          });
        } else {
          markConnected('peerjs', 'peerjs');
        }
      });

      thisConn.on('data', function (d) {
        if (destroyed || thisConn !== conn) return;
        handleIncoming(d);
      });

      thisConn.on('close', function () {
        clearTimeout(openTimeout);
        if (destroyed || thisConn !== conn) return;
        markDisconnected('DataChannel closed');
        schedulePeerRetry();
      });

      thisConn.on('error', function (err) {
        clearTimeout(openTimeout);
        if (destroyed || thisConn !== conn) return;
        recordError(metrics, (err && err.type) || 'conn-error', (err && err.message) || String(err));
        markDisconnected('DataChannel error');
        schedulePeerRetry();
      });
    }

    function schedulePeerRetry() {
      if (destroyed || activeMode === 'firebase-relay') return;
      clearTimeout(retryTimer);
      retryTimer = setTimeout(function () {
        if (destroyed || connected) return;
        if (!peer || peer.destroyed) startPeerJs();
        else dialHost();
      }, 2500);
    }

    // --- 3. Firebase Firestore Relay Client
    function startFirebaseRelay() {
      if (fbReady || destroyed) return;
      recordEvent(metrics, 'relay', 'Connecting via Firebase Firestore relay...');
      loadFirebase().then(function (api) {
        if (destroyed) return;
        return api.ensureUser().then(function () { return api; });
      }).then(function (api) {
        if (!api || destroyed) return;
        fbApi = api;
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
            if (!body || body._app !== 'ztp-jt') return;
            if (body.__ack) {
              fbReady = true;
              metrics.ice = { iceState: 'n/a', gatheringState: 'n/a', localType: 'n/a', remoteType: 'n/a', protocol: 'https', transport: 'firebase-relay' };
              markConnected('firebase-relay', 'firebase-relay');
              return;
            }
            handleIncoming(body);
          });
        }, function (err) {
          recordError(metrics, (err && err.code) || 'relay-listen', (err && err.message) || String(err));
          setStatus('error', 'Firestore relay listen error: ' + ((err && err.code) || err), false);
        });

        // Send hello
        api.fs.addDoc(fbMsgsRef(api, code), {
          from: clientId,
          to: 'H',
          d: JSON.stringify({ _app: 'ztp-jt', __hello: 1 }),
          uid: api.auth.currentUser.uid,
          ts: api.fs.serverTimestamp()
        }).catch(function (err) {
          recordError(metrics, (err && err.code) || 'relay-hello', (err && err.message) || String(err));
          setStatus('error', 'Firestore relay hello failed: ' + ((err && err.code) || err), false);
        });
      }).catch(function (err) {
        if (destroyed) return;
        recordError(metrics, (err && err.code) || 'relay-init', (err && err.message) || String(err));
        setStatus('error', 'Firebase relay unavailable: ' + ((err && err.code) || (err && err.message) || err), false);
      });
    }

    statsIv = setInterval(function () {
      if (destroyed || activeMode !== 'peerjs' || !conn || !conn.peerConnection) return;
      inspectIceStats(conn.peerConnection).then(function (st) {
        metrics.ice = st;
        if (st.transport && st.transport !== 'unknown') {
          metrics.activeTransport = st.transport;
        }
        emitUpdate();
      });
    }, 3000);

    setStatus('connecting', 'Room ' + code + ' via ' + route, false);
    if (route === 'local') startLocal();
    else if (route === 'firebase-relay') startFirebaseRelay();
    else startPeerJs();

    return {
      id: clientId,
      code: code,
      route: route,
      metrics: metrics,
      send: send,
      setGraceMs: function (ms) { graceMs = ms; },
      pingBurst: function (count) {
        var n = count || 10;
        var i = 0;
        var iv = setInterval(function () {
          if (destroyed || !connected || i >= n) { clearInterval(iv); return; }
          sendPing();
          i++;
        }, 120);
      },
      reconnect: function () {
        if (destroyed) return;
        recordEvent(metrics, 'manual', 'Manual reconnect requested');
        connected = false;
        if (conn) { try { conn.close(); } catch (e) {} conn = null; }
        if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
        if (route === 'local') startLocal();
        else if (route === 'firebase-relay') { fbReady = false; startFirebaseRelay(); }
        else startPeerJs();
      },
      destroy: function () {
        destroyed = true;
        clearInterval(pingIv);
        clearInterval(statsIv);
        clearTimeout(retryTimer);
        clearTimeout(fallbackTimer);
        clearTimeout(graceTimer);
        try { if (activeMode === 'local' && bc) bc.postMessage({ from: clientId, to: 'H', m: { __bye: 1 } }); } catch (e) {}
        try { if (fbUnsub) fbUnsub(); } catch (e) {}
        try { if (bc) bc.close(); } catch (e) {}
        try { if (conn) conn.close(); } catch (e) {}
        try { if (peer) peer.destroy(); } catch (e) {}
      }
    };
  }

  root.ZTPJoinNet = {
    ROUTES: ROUTES,
    makeCode: makeCode,
    getDeviceInfo: getDeviceInfo,
    inspectIceStats: inspectIceStats,
    createHost: createHost,
    createClient: createClient
  };
})(window);
