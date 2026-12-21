/* Bubble Hockey v0.9.150 — Unified Direct-First Transport (WebRTC + PeerJS + Emergency Firebase Relay) */
/* Bubble Hockey v0.9.141 b7 — Parallel Transport Layer:
   - Firebase Firestore relay (relays/{CODE}/m) for instant join & resilient fallback (no rule changes).
   - Direct WebRTC DataChannel (RTCPeerConnection) signaled over the Firebase relay (__rtc_offer / __rtc_ans / __rtc_ice)
     so live controls & state frames run peer-to-peer with no 250ms throttle and zero Firestore writes once open.
   - PeerJS (with STUN + OpenRelay TURN) also runs in parallel as a secondary direct P2P path (including if Firestore quota is hit).
   - Stable per-device clientId ('ztp-bh-cid', overridable via ?cid=) so reconnects reuse the same player slot.
   - Exposes transport ('webrtc' | 'peerjs' | 'firebase-relay') and RTT telemetry (rttMs, rttAvg, rttMin, rttMax). */
(function (root) {
  'use strict';
  if (!root.LSNet || root.LSNet._b7) return;
  var Orig = root.LSNet;
  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  function makeCode() { var s = ''; for (var i = 0; i < 4; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return s; }

  var FB_CFG = {
    apiKey: 'AIzaSyAPNpKNKZalEYWSMdao-jMEjgVtkYqsmnU',
    authDomain: 'zero-to-phi.firebaseapp.com',
    projectId: 'zero-to-phi',
    storageBucket: 'zero-to-phi.firebasestorage.app',
    messagingSenderId: '550444003584',
    appId: '1:550444003584:web:054ad6eb8cbb26315fc3e5'
  };
  var FB_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var TURN_ICE = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:openrelay.metered.ca:80' },
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turns:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
  ];

  var fbPromise = null;
  function loadFirebase() {
    if (fbPromise) return fbPromise;
    if (root.__ZTP_BH_FB) return Promise.resolve(root.__ZTP_BH_FB);
    fbPromise = Promise.all([
      import(FB_SDK + 'firebase-app.js'),
      import(FB_SDK + 'firebase-auth.js'),
      import(FB_SDK + 'firebase-firestore.js')
    ]).then(function (mods) {
      var appMod = mods[0], authMod = mods[1], fsMod = mods[2];
      var app;
      try { app = appMod.getApp('bh-relay'); } catch (e) { app = appMod.initializeApp(FB_CFG, 'bh-relay'); }
      var auth = authMod.getAuth(app);
      var db = fsMod.getFirestore(app);
      function ensureUser() {
        if (auth.currentUser) return Promise.resolve(auth.currentUser);
        return authMod.signInAnonymously(auth).then(function (c) { return c.user; });
      }
      var api = { app: app, auth: auth, db: db, fs: fsMod, ensureUser: ensureUser };
      root.__ZTP_BH_FB = api;
      return api;
    }).catch(function (err) { fbPromise = null; throw err; });
    return fbPromise;
  }

  function stableClientId() {
    try {
      var q = new URLSearchParams(location.search).get('cid');
      if (q) return q.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
    } catch (e) {}
    try {
      var saved = localStorage.getItem('ztp-bh-cid');
      if (saved && saved.length >= 6) return saved;
      var id = 'BH' + Math.random().toString(36).slice(2, 10).toUpperCase();
      localStorage.setItem('ztp-bh-cid', id);
      return id;
    } catch (e) {
      return 'BH' + Math.random().toString(36).slice(2, 10).toUpperCase();
    }
  }

  try {
    var cid0 = stableClientId();
    localStorage.setItem('ztp-mini-tok', cid0);
  } catch (e) {}

  function rttStats(samples) {
    if (!samples || !samples.length) return { avg: null, min: null, max: null, n: 0 };
    var sum = 0, mn = Infinity, mx = 0;
    for (var i = 0; i < samples.length; i++) {
      var v = samples[i];
      sum += v;
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    return { avg: Math.round(sum / samples.length), min: Math.round(mn), max: Math.round(mx), n: samples.length };
  }

  function isFastMsg(msg) {
    return !!(msg && (msg.t === 's' || msg.t === 'd' || msg.t === 'drag'));
  }

  function ztpWatch(h, kind) {
    var framed = false; try { framed = root.parent && root.parent !== root; } catch (e) { framed = true; }
    if (!framed || typeof setInterval !== 'function') return;
    var last = '';
    function post() {
      var n = h.conns ? Object.keys(h.conns).length : 0;
      var m = { ztp: kind, status: h.status, code: h.code, n: n, detail: h.detail || '', phase: root.ZTP_PHASE || '' };
      var k = JSON.stringify(m);
      if (k !== last || kind === 'room') { last = k; try { root.parent.postMessage(m, '*'); } catch (e) {} }
    }
    setTimeout(post, 0); setInterval(post, kind === 'room' ? 1500 : 700);
  }

  // ---------------------------------------------------------------- ParallelHost (TV / Phone Host)
  function ParallelHost(o) {
    ztpWatch(this, 'room');
    this.o = o || {};
    this.conns = {};
    this.code = String(this.o.code || makeCode()).toUpperCase();
    this.status = 'connecting';
    this.detail = '';
    this.transport = 'firebase-relay';
    this.peerOnline = false;
    this.relayReady = false;
    this.destroyed = false;
    this._unsub = null;
    this._seen = {};
    this._fb = null;
    this._startedAt = Date.now();
    this._openRelay();
    this._openPeer();
  }

  ParallelHost.prototype.setStatus = function (s, detail) {
    this.status = s;
    this.detail = detail || '';
    if (this.o.onStatus) this.o.onStatus(s, this.code, detail);
  };

  ParallelHost.prototype._ensureConn = function (cid) {
    var self = this;
    var c = this.conns[cid];
    if (c) { c.open = true; c.lastHeard = Date.now(); return c; }
    c = this.conns[cid] = {
      connectionId: cid,
      peer: cid,
      cid: cid,
      open: true,
      transport: 'firebase-relay',
      rttMs: null,
      lastHeard: Date.now(),
      _peerConn: null,
      _rtc: null,
      _dcRel: null,
      _dcFast: null,
      _iceQ: [],
      _lastStateAt: 0,
      send: function (msg) { self._sendTo(c, msg); },
      close: function () {
        c.open = false;
        if (c._peerConn) try { c._peerConn.close(); } catch (e) {}
        if (c._rtc) try { c._rtc.close(); } catch (e) {}
      }
    };
    return c;
  };

  ParallelHost.prototype._sendRelayDoc = function (toCid, msg) {
    if (!this._fb || !this.relayReady || this.destroyed) return false;
    try {
      var fs = this._fb.fs;
      var col = fs.collection(this._fb.db, 'relays', this.code, 'm');
      fs.addDoc(col, {
        from: 'H',
        to: toCid,
        d: JSON.stringify(msg),
        uid: this._fb.auth.currentUser.uid,
        ts: fs.serverTimestamp()
      }).catch(function () {});
      return true;
    } catch (e) { return false; }
  };

  ParallelHost.prototype._sendTo = function (c, msg) {
    if (!c || !c.open || this.destroyed) return;
    // 1. Prefer direct WebRTC DataChannel (zero Firestore writes, zero 250ms throttle)
    var dc = isFastMsg(msg) ? (c._dcFast || c._dcRel) : (c._dcRel || c._dcFast);
    if (dc && dc.readyState === 'open') {
      try { dc.send(JSON.stringify(msg)); c.transport = 'webrtc'; return; } catch (e) {}
    }
    // 2. Next prefer open PeerJS DataChannel
    if (c._peerConn && c._peerConn.open) {
      try { c._peerConn.send(msg); c.transport = 'peerjs'; return; } catch (e) {}
    }
    // 3. Fallback: Firebase Firestore relay (throttle high-rate state frames to protect quota)
    if (!this._fb || !this.relayReady) return;
    var now = Date.now();
    if (msg && (msg.t === 's' || msg.t === 'd')) {
      if (now - c._lastStateAt < 250) return;
      c._lastStateAt = now;
    }
    c.transport = 'firebase-relay';
    this._sendRelayDoc(c.cid, msg);
  };

  ParallelHost.prototype.send = function (conn, msg) { this._sendTo(conn, msg); };

  ParallelHost.prototype._handleRtcOffer = function (c, offer) {
    var self = this;
    if (typeof root.RTCPeerConnection !== 'function') return;
    try {
      if (c._rtc) try { c._rtc.close(); } catch (e) {}
      c._dcRel = null; c._dcFast = null; c._iceQ = [];
      var pc = c._rtc = new root.RTCPeerConnection({ iceServers: TURN_ICE, iceCandidatePoolSize: 2 });
      pc.onicecandidate = function (ev) {
        if (ev.candidate && !self.destroyed) {
          self._sendRelayDoc(c.cid, { t: '__rtc_ice', cand: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate });
        }
      };
      pc.ondatachannel = function (ev) {
        var ch = ev.channel;
        if (!ch) return;
        if (ch.label === 'bh-fast') c._dcFast = ch;
        else c._dcRel = ch;
        ch.onopen = function () {
          c.transport = 'webrtc';
          try { ch.send(JSON.stringify({ t: '__rtc_up', cid: c.cid })); } catch (e) {}
        };
        ch.onmessage = function (mev) {
          var d = null;
          try { d = typeof mev.data === 'string' ? JSON.parse(mev.data) : mev.data; } catch (e) { return; }
          if (!d) return;
          c.lastHeard = Date.now();
          c.transport = 'webrtc';
          if (d.t === '__ping') {
            try { ch.send(JSON.stringify({ t: '__pong', ts: d.ts, tr: 'webrtc' })); } catch (e) {}
            return;
          }
          if (d.t === '__rtt' && typeof d.rtt === 'number') { c.rttMs = d.rtt; return; }
          if (self.o.onMessage) self.o.onMessage(c, d);
        };
        ch.onclose = function () {
          if (c._dcFast === ch) c._dcFast = null;
          if (c._dcRel === ch) c._dcRel = null;
          if (!(c._dcRel && c._dcRel.readyState === 'open') && !(c._dcFast && c._dcFast.readyState === 'open')) {
            c.transport = (c._peerConn && c._peerConn.open) ? 'peerjs' : 'firebase-relay';
          }
        };
      };
      pc.setRemoteDescription(new root.RTCSessionDescription(offer)).then(function () {
        while (c._iceQ.length) {
          var ic = c._iceQ.shift();
          pc.addIceCandidate(new root.RTCIceCandidate(ic)).catch(function () {});
        }
        return pc.createAnswer();
      }).then(function (ans) {
        return pc.setLocalDescription(ans).then(function () { return ans; });
      }).then(function (ans) {
        if (!self.destroyed) {
          self._sendRelayDoc(c.cid, { t: '__rtc_ans', sdp: { type: ans.type, sdp: ans.sdp } });
        }
      }).catch(function () {});
    } catch (e) {}
  };

  ParallelHost.prototype._handleRtcIce = function (c, cand) {
    if (!cand) return;
    if (c._rtc && c._rtc.remoteDescription) {
      c._rtc.addIceCandidate(new root.RTCIceCandidate(cand)).catch(function () {});
    } else {
      c._iceQ = c._iceQ || [];
      c._iceQ.push(cand);
    }
  };

  ParallelHost.prototype._openRelay = function () {
    var self = this;
    loadFirebase().then(function (api) {
      if (self.destroyed) return;
      self._fb = api;
      return api.ensureUser().then(function () {
        if (self.destroyed) return;
        var fs = api.fs;
        var roomRef = fs.doc(api.db, 'relays', self.code);
        return fs.setDoc(roomRef, {
          kind: 'host',
          uid: api.auth.currentUser.uid,
          ts: fs.serverTimestamp()
        }).then(function () {
          if (self.destroyed) return;
          self.relayReady = true;
          if (self.status !== 'online') self.setStatus('online', 'firebase-relay');
          var col = fs.collection(api.db, 'relays', self.code, 'm');
          self._unsub = fs.onSnapshot(col, function (snap) {
            if (self.destroyed) return;
            snap.docChanges().forEach(function (ch) {
              if (ch.type !== 'added') return;
              if (self._seen[ch.doc.id]) return;
              self._seen[ch.doc.id] = 1;
              var data = ch.doc.data() || {};
              if (data.to !== 'H') return;
              var from = String(data.from || '');
              if (!from || from === 'H') return;
              var msg = null;
              try { msg = typeof data.d === 'string' ? JSON.parse(data.d) : data.d; } catch (e) { return; }
              if (!msg) return;
              var c = self._ensureConn(from);
              if (msg.t === '__hello') {
                self._sendRelayDoc(c.cid, { t: '__ok', code: self.code, ts: Date.now(), peerOnline: self.peerOnline });
                return;
              }
              if (msg.t === '__rtc_offer' && msg.sdp) { self._handleRtcOffer(c, msg.sdp); return; }
              if (msg.t === '__rtc_ice' && msg.cand) { self._handleRtcIce(c, msg.cand); return; }
              if (msg.t === '__ping') {
                self._sendTo(c, { t: '__pong', ts: msg.ts, tr: c.transport });
                return;
              }
              if (msg.t === '__rtt' && typeof msg.rtt === 'number') { c.rttMs = msg.rtt; return; }
              if (msg.t === '__bye') {
                c.open = false;
                if (self.o.onClose) self.o.onClose(c);
                return;
              }
              if (self.o.onMessage) self.o.onMessage(c, msg);
            });
          }, function (err) {
            if (!self.peerOnline) self.setStatus('reconnecting', String(err && err.message || 'relay-err'));
          });
        });
      });
    }).catch(function (err) {
      self.relayErr = String(err && (err.code || err.message) || err);
      console.warn('[b7-relay-host]', self.relayErr);
      if (!self.peerOnline && !self.destroyed) self.setStatus('reconnecting', 'relay-init');
    });
  };

  ParallelHost.prototype._openPeer = function () {
    var self = this;
    if (typeof root.Peer !== 'function') return;
    var prefix = (this.o.prefix || (root.LS_CONFIG && root.LS_CONFIG.peerPrefix) || 'ls-');
    try {
      var peer = this.peer = new root.Peer(prefix + this.code, {
        debug: 1,
        config: { iceServers: TURN_ICE, iceTransportPolicy: 'all', iceCandidatePoolSize: 2 }
      });
      peer.on('open', function () {
        if (self.destroyed) return;
        self.peerOnline = true;
        if (self.status !== 'online') self.setStatus('online', 'peerjs');
      });
      peer.on('connection', function (pconn) {
        var boundCid = null;
        pconn.on('data', function (d) {
          if (!d) return;
          if (d.t === '__upgrade' && d.cid) {
            boundCid = d.cid;
            var c = self._ensureConn(boundCid);
            c._peerConn = pconn;
            if (c.transport !== 'webrtc') c.transport = 'peerjs';
            try { pconn.send({ t: '__upgraded', cid: boundCid }); } catch (e) {}
            return;
          }
          if (d.t === '__ping') {
            try { pconn.send({ t: '__pong', ts: d.ts, tr: 'peerjs' }); } catch (e) {}
            return;
          }
          if (d.t === '__rtt' && typeof d.rtt === 'number' && boundCid && self.conns[boundCid]) {
            self.conns[boundCid].rttMs = d.rtt;
            return;
          }
          if (d.t === 'hi' && d.tok) boundCid = d.tok;
          var cid = boundCid || pconn.peer || pconn.connectionId;
          var c2 = self._ensureConn(cid);
          c2._peerConn = pconn;
          if (c2.transport !== 'webrtc') c2.transport = 'peerjs';
          if (self.o.onMessage) self.o.onMessage(c2, d);
        });
        pconn.on('close', function () {
          if (boundCid && self.conns[boundCid]) {
            var c = self.conns[boundCid];
            if (c._peerConn === pconn) {
              c._peerConn = null;
              if (c.transport === 'peerjs') c.transport = (c._dcRel && c._dcRel.readyState === 'open') ? 'webrtc' : 'firebase-relay';
            }
          }
        });
      });
      peer.on('error', function () {});
    } catch (e) {}
  };

  ParallelHost.prototype.open = function () { this._openPeer(); };
  ParallelHost.prototype.telemetry = function () {
    var list = [];
    for (var k in this.conns) {
      var c = this.conns[k];
      list.push({
        cid: c.cid,
        open: c.open,
        transport: c.transport,
        rttMs: c.rttMs,
        rtcState: c._rtc ? c._rtc.connectionState : null
      });
    }
    return { code: this.code, relayReady: this.relayReady, peerOnline: this.peerOnline, relayErr: this.relayErr || null, conns: list };
  };
  ParallelHost.prototype.destroy = function () {
    this.destroyed = true;
    if (this._unsub) try { this._unsub(); } catch (e) {}
    for (var k in this.conns) try { this.conns[k].close(); } catch (e) {}
    if (this.peer) try { this.peer.destroy(); } catch (e) {}
  };

  // ---------------------------------------------------------------- ParallelClient (Phone)
  function ParallelClient(o) {
    ztpWatch(this, 'client');
    this.o = o || {};
    this.code = String(this.o.code || '').toUpperCase();
    this.cid = stableClientId();
    this.status = 'connecting';
    this.detail = '';
    this.transport = 'connecting';
    this.rttMs = null;
    this.rttSamples = [];
    this.destroyed = false;
    this._relayUp = false;
    this._peerConn = null;
    this._rtc = null;
    this._dcRel = null;
    this._dcFast = null;
    this._rtcStarted = false;
    this._iceQ = [];
    this._openedFired = false;
    this._unsub = null;
    this._seen = {};
    this._fb = null;
    this._lastDragAt = 0;
    this._peerTries = 0;
    this._startedAt = Date.now();

    if (this.o.onStatus) this.o.onStatus('connecting', 'firebase-relay');
    this._openRelay();
    this._openPeer();

    var self = this;
    this._pingTimer = setInterval(function () {
      if (self.destroyed || self.status !== 'online') return;
      self._sendInternal({ t: '__ping', ts: Date.now() }, true);
    }, 3000);
    if (typeof root.addEventListener === 'function') {
      this._onUnload = function () { self._sendRelay({ t: '__bye', cid: self.cid }); };
      root.addEventListener('beforeunload', this._onUnload);
    }
  }

  ParallelClient.prototype.setStatus = function (s, detail) {
    this.status = s;
    this.detail = detail || '';
    if (this.o.onStatus) this.o.onStatus(s, detail);
  };

  ParallelClient.prototype._fireOpen = function (tr) {
    this.transport = tr;
    this.setStatus('online', tr);
    if (!this._openedFired) {
      this._openedFired = true;
      if (this.o.onOpen) this.o.onOpen();
    }
  };

  ParallelClient.prototype._recordRtt = function (ts, tr) {
    if (!ts) return;
    var rtt = Math.max(1, Date.now() - ts);
    this.rttMs = rtt;
    this.rttSamples.push(rtt);
    if (this.rttSamples.length > 30) this.rttSamples.shift();
    if (tr) this.transport = tr;
    // Share latest RTT back over P2P (never burn Firestore just for RTT display)
    if (this._dcRel && this._dcRel.readyState === 'open') {
      try { this._dcRel.send(JSON.stringify({ t: '__rtt', rtt: rtt })); } catch (e) {}
    } else if (this._peerConn && this._peerConn.open) {
      try { this._peerConn.send({ t: '__rtt', rtt: rtt }); } catch (e) {}
    }
  };

  ParallelClient.prototype._sendRelay = function (msg) {
    if (!this._fb || !this.code || this.destroyed) return false;
    try {
      var fs = this._fb.fs;
      var col = fs.collection(this._fb.db, 'relays', this.code, 'm');
      fs.addDoc(col, {
        from: this.cid,
        to: 'H',
        d: JSON.stringify(msg),
        uid: this._fb.auth.currentUser.uid,
        ts: fs.serverTimestamp()
      }).catch(function () {});
      return true;
    } catch (e) { return false; }
  };

  ParallelClient.prototype._sendInternal = function (msg, immediate) {
    if (this.destroyed) return false;
    // 1. Prefer direct WebRTC DataChannel
    var dc = isFastMsg(msg) ? (this._dcFast || this._dcRel) : (this._dcRel || this._dcFast);
    if (dc && dc.readyState === 'open') {
      try { dc.send(JSON.stringify(msg)); this.transport = 'webrtc'; return true; } catch (e) {}
    }
    // 2. Next prefer PeerJS DataChannel
    if (this._peerConn && this._peerConn.open) {
      try { this._peerConn.send(msg); this.transport = 'peerjs'; return true; } catch (e) {}
    }
    // 3. Fallback to Firebase Firestore relay
    if (!this._relayUp) return false;
    if (!immediate && msg && msg.t === 'drag') {
      var now = Date.now();
      if (now - this._lastDragAt < 120) return true;
      this._lastDragAt = now;
    }
    this.transport = 'firebase-relay';
    return this._sendRelay(msg);
  };

  ParallelClient.prototype.send = function (d) { return this._sendInternal(d, true); };
  ParallelClient.prototype.sendFast = function (d) { return this._sendInternal(d, false); };
  ParallelClient.prototype.openFast = function () {};
  ParallelClient.prototype.reconnect = function () { if (!this._relayUp) this._openRelay(); };

  ParallelClient.prototype._startRtc = function () {
    var self = this;
    if (this._rtcStarted || this.destroyed || typeof root.RTCPeerConnection !== 'function') return;
    this._rtcStarted = true;
    try {
      var pc = this._rtc = new root.RTCPeerConnection({ iceServers: TURN_ICE, iceCandidatePoolSize: 2 });
      pc.onicecandidate = function (ev) {
        if (ev.candidate && !self.destroyed) {
          self._sendRelay({ t: '__rtc_ice', cand: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate });
        }
      };
      var rel = this._dcRel = pc.createDataChannel('bh-rel', { ordered: true });
      var fast = this._dcFast = pc.createDataChannel('bh-fast', { ordered: false, maxRetransmits: 0 });
      function wire(ch) {
        ch.onopen = function () {
          if (self.destroyed) return;
          var wasOpen = self._openedFired;
          self._fireOpen('webrtc');
          // Immediate ping over WebRTC so RTT updates right away
          try { ch.send(JSON.stringify({ t: '__ping', ts: Date.now() })); } catch (e) {}
          if (wasOpen && self.o.onOpen) self.o.onOpen();
        };
        ch.onmessage = function (ev) {
          var d = null;
          try { d = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data; } catch (e) { return; }
          if (!d) return;
          if (d.t === '__rtc_up') { self.transport = 'webrtc'; return; }
          if (d.t === '__pong') { self._recordRtt(d.ts, 'webrtc'); return; }
          if (self.o.onMessage) self.o.onMessage(d);
        };
        ch.onclose = function () {
          if (self._dcFast === ch) self._dcFast = null;
          if (self._dcRel === ch) self._dcRel = null;
          if (!(self._dcRel && self._dcRel.readyState === 'open') && !(self._dcFast && self._dcFast.readyState === 'open')) {
            self.transport = (self._peerConn && self._peerConn.open) ? 'peerjs' : (self._relayUp ? 'firebase-relay' : 'reconnecting');
          }
        };
      }
      wire(rel);
      wire(fast);
      pc.createOffer().then(function (offer) {
        return pc.setLocalDescription(offer).then(function () { return offer; });
      }).then(function (offer) {
        if (!self.destroyed) {
          self._sendRelay({ t: '__rtc_offer', sdp: { type: offer.type, sdp: offer.sdp } });
        }
      }).catch(function () {});
    } catch (e) {}
  };

  ParallelClient.prototype._openRelay = function () {
    var self = this;
    loadFirebase().then(function (api) {
      if (self.destroyed) return;
      self._fb = api;
      return api.ensureUser().then(function () {
        if (self.destroyed) return;
        var fs = api.fs;
        var col = fs.collection(api.db, 'relays', self.code, 'm');
        self._unsub = fs.onSnapshot(col, function (snap) {
          if (self.destroyed) return;
          snap.docChanges().forEach(function (ch) {
            if (ch.type !== 'added') return;
            if (self._seen[ch.doc.id]) return;
            self._seen[ch.doc.id] = 1;
            var data = ch.doc.data() || {};
            if (data.to !== self.cid) return;
            var msg = null;
            try { msg = typeof data.d === 'string' ? JSON.parse(data.d) : data.d; } catch (e) { return; }
            if (!msg) return;
            if (msg.t === '__ok') {
              self._relayUp = true;
              var tr = (self._dcRel && self._dcRel.readyState === 'open') ? 'webrtc'
                : (self._peerConn && self._peerConn.open) ? 'peerjs' : 'firebase-relay';
              self._fireOpen(tr);
              self._startRtc();
              return;
            }
            if (msg.t === '__rtc_ans' && msg.sdp && self._rtc) {
              self._rtc.setRemoteDescription(new root.RTCSessionDescription(msg.sdp)).then(function () {
                while (self._iceQ.length) {
                  var ic = self._iceQ.shift();
                  self._rtc.addIceCandidate(new root.RTCIceCandidate(ic)).catch(function () {});
                }
              }).catch(function () {});
              return;
            }
            if (msg.t === '__rtc_ice' && msg.cand) {
              if (self._rtc && self._rtc.remoteDescription) {
                self._rtc.addIceCandidate(new root.RTCIceCandidate(msg.cand)).catch(function () {});
              } else {
                self._iceQ.push(msg.cand);
              }
              return;
            }
            if (msg.t === '__pong') {
              self._recordRtt(msg.ts, msg.tr || 'firebase-relay');
              return;
            }
            if (self.o.onMessage) self.o.onMessage(msg);
          });
        }, function () {});
        fs.addDoc(col, {
          from: self.cid,
          to: 'H',
          d: JSON.stringify({ t: '__hello', cid: self.cid, ts: Date.now() }),
          uid: api.auth.currentUser.uid,
          ts: fs.serverTimestamp()
        }).then(function () {
          if (self.destroyed) return;
          self._relayUp = true;
          if (!(self._dcRel && self._dcRel.readyState === 'open') && !(self._peerConn && self._peerConn.open)) {
            self._fireOpen('firebase-relay');
          }
        }).catch(function (err) {
          self._relayUp = false;
          self.relayErr = String(err && (err.code || err.message) || err);
        });
      });
    }).catch(function () {
      if (!self._openedFired && !self.destroyed) self.setStatus('reconnecting', 'relay-err');
    });
  };

  ParallelClient.prototype._openPeer = function () {
    var self = this;
    if (typeof root.Peer !== 'function' || this.destroyed) return;
    var prefix = (this.o.prefix || (root.LS_CONFIG && root.LS_CONFIG.peerPrefix) || 'ls-');
    function attempt() {
      if (self.destroyed || (self._dcRel && self._dcRel.readyState === 'open') || (self._peerConn && self._peerConn.open) || self._peerTries >= 3) return;
      self._peerTries++;
      try {
        if (self.peer) try { self.peer.destroy(); } catch (e) {}
        var peer = self.peer = new root.Peer(undefined, {
          debug: 1,
          config: { iceServers: TURN_ICE, iceTransportPolicy: 'all', iceCandidatePoolSize: 2 }
        });
        var timer = setTimeout(function () {
          if (self.destroyed || (self._dcRel && self._dcRel.readyState === 'open') || (self._peerConn && self._peerConn.open)) return;
          try { peer.destroy(); } catch (e) {}
          if (self._peerTries < 3) setTimeout(attempt, self._peerTries === 1 ? 6000 : 18000);
        }, 12000);
        peer.on('open', function () {
          if (self.destroyed) return;
          var conn = peer.connect(prefix + self.code, { reliable: true });
          conn.on('open', function () {
            clearTimeout(timer);
            if (self.destroyed) { try { conn.close(); } catch (e) {} return; }
            self._peerConn = conn;
            conn.send({ t: '__upgrade', cid: self.cid });
            if (!(self._dcRel && self._dcRel.readyState === 'open')) {
              var wasOpen = self._openedFired;
              self._fireOpen('peerjs');
              if (wasOpen && self.o.onOpen) self.o.onOpen();
            }
          });
          conn.on('data', function (d) {
            if (!d) return;
            if (d.t === '__upgraded') { if (self.transport !== 'webrtc') self.transport = 'peerjs'; return; }
            if (d.t === '__pong') { self._recordRtt(d.ts, 'peerjs'); return; }
            if (self.o.onMessage) self.o.onMessage(d);
          });
          conn.on('close', function () {
            if (self._peerConn === conn) {
              self._peerConn = null;
              if (self.transport === 'peerjs') {
                self.transport = (self._dcRel && self._dcRel.readyState === 'open') ? 'webrtc' : (self._relayUp ? 'firebase-relay' : 'reconnecting');
              }
            }
          });
        });
        peer.on('error', function () {
          clearTimeout(timer);
          if (self._peerTries < 3 && !self.destroyed && !(self._dcRel && self._dcRel.readyState === 'open') && !(self._peerConn && self._peerConn.open)) {
            setTimeout(attempt, self._peerTries === 1 ? 6000 : 18000);
          }
        });
      } catch (e) {}
    }
    attempt();
  };

  ParallelClient.prototype.telemetry = function () {
    return {
      cid: this.cid,
      code: this.code,
      status: this.status,
      transport: this.transport,
      rttMs: this.rttMs,
      rtt: rttStats(this.rttSamples),
      rtcState: this._rtc ? this._rtc.connectionState : null,
      dcRel: this._dcRel ? this._dcRel.readyState : null,
      dcFast: this._dcFast ? this._dcFast.readyState : null,
      relayUp: this._relayUp,
      relayErr: this.relayErr || null
    };
  };

  ParallelClient.prototype.destroy = function () {
    this.destroyed = true;
    clearInterval(this._pingTimer);
    if (this._onUnload) try { root.removeEventListener('beforeunload', this._onUnload); } catch (e) {}
    if (this._relayUp) this._sendRelay({ t: '__bye', cid: this.cid });
    if (this._unsub) try { this._unsub(); } catch (e) {}
    if (this._rtc) try { this._rtc.close(); } catch (e) {}
    if (this._peerConn) try { this._peerConn.close(); } catch (e) {}
    if (this.peer) try { this.peer.destroy(); } catch (e) {}
  };

  var OrigLocalClient = Orig.LocalClient;
  function StableLocalClient(o) {
    var inst = new OrigLocalClient(o);
    try {
      var sid = stableClientId();
      if (sid) inst.cid = sid;
    } catch (e) {}
    return inst;
  }

  root.LSNet = {
    _b5: 1,
    _b7: 1,
    Host: ParallelHost,
    Client: ParallelClient,
    makeCode: makeCode,
    LocalHost: Orig.LocalHost,
    LocalClient: StableLocalClient,
    OrigHost: Orig.Host,
    OrigClient: Orig.Client,
    stableClientId: stableClientId
  };
})(typeof window !== 'undefined' ? window : globalThis);

/* v0.9.141 b13 = b12 + studio networking (ztp_net_v01.js): TURN-ready, direct-first Bubble Hockey transport. b12 / b11 / b10 / b9r / b9 / b8 / b7 unchanged.
   Loaded on the b13 pages right after bh141_net_v09141_b7.js (the b7 Firebase+WebRTC+PeerJS transport) and BEFORE the page scripts create the host / pad,
   because the transport has to be upgraded before the first Host / Client exists. b12_v09141_b12.js still loads at the end of the page, so every b10-b12 game fix is kept.
   PART A  (net, runs at once)  -- patches the b7 ParallelHost / ParallelClient prototypes (the shipped b7 file is untouched):
     1. Every Peer and RTCPeerConnection gets the fresh ZTPNet ICE servers (Google STUN + Metered/Cloudflare TURN). Connection code awaits ZTPNet.getIceServers() first,
        so nothing races ahead with empty / stale servers. (b7 had a hard-wired list with the retired openrelay TURN.)
     2. DIRECT FIRST: the phone starts PeerJS and a WebRTC offer at the same time and gives them a clean window (7 s, ?directms=) before it ever asks for the Firebase relay.
        Before: Firebase relay "connected" at once and carried 4 Hz game state until WebRTC opened (the Firestore quota burner).
     3. Bundled SDP (no trickle): the offer / answer carry all ICE candidates (waitIce: up to 4000 ms, relay candidate seen -> 1800 ms). Firebase = 1 write per offer, 1 per answer.
        Before: every ICE candidate was its own Firestore write.
     4. Once WebRTC or PeerJS is open: 0 live packets through Firebase; the listener goes idle. Relay = emergency fallback only: the phone sends __hello after the direct window,
        the TV only relays to phones that said hello (or ?fbrelay=1 restores the old always-on relay for debugging).
     5. PeerJS host id collision (peerjs unavailable-id): the TV picks a new room code before it starts the Firebase relay instead of silently losing PeerJS.
     6. Retries: new WebRTC offer every ~9 s (4 tries), and a restart ~1.2 s after a direct link drops.
   PART B  (links, runs on load)  -- every join / switch / invite link goes to the b13 pages (b12 and the older shared scripts still hold pad.html / b7 / b10 names).
   Dials: directms 7000, fbrelay 0 (1 = old always-on relay), ztpice=relay (force TURN only), turn=<url>|off, netdbg=0 (hide the faint status pill) */
(function (root) {
  'use strict';
  if (root.__b13) return; root.__b13 = 1;
  var D = root.document, Z = root.ZTPNet;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = root.__b13F = { directms: Math.max(0, Math.min(30000, qn('directms', 7000))), fbrelay: /[?&]fbrelay=1/.test(Q), retryms: 9000, maxTries: 4 };
  var LG = root.__b13Log = { relayHeld: 0, fallbacks: 0, peerIdRetries: 0, rtcOffers: 0, rtcRestarts: 0, netPatched: 0 };
  var PAD = 'pad_v09141_b13.html', IDX = 'index_v09141_b13.html', PRAC = 'practice_v09141_b13.html';
  var ACTIVE = { host: null, client: null };

  // ================================================================ PART A: transport
  function isSig(m) { return !!(m && typeof m.t === 'string' && m.t.indexOf('__') === 0); }
  function isFast(m) { return !!(m && (m.t === 's' || m.t === 'd' || m.t === 'drag')); }
  function open(ch) { return !!(ch && ch.readyState === 'open'); }
  function directOpen(o) { return open(o._dcRel) || open(o._dcFast) || !!(o._peerConn && o._peerConn.open); }
  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  function makeCode() { var s = ''; for (var i = 0; i < 4; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return s; }
  function plain(d) { return d ? { type: d.type, sdp: d.sdp } : d; }

  var FB_CFG = { apiKey: 'AIzaSyAPNpKNKZalEYWSMdao-jMEjgVtkYqsmnU', authDomain: 'zero-to-phi.firebaseapp.com', projectId: 'zero-to-phi', storageBucket: 'zero-to-phi.firebasestorage.app', messagingSenderId: '550444003584', appId: '1:550444003584:web:054ad6eb8cbb26315fc3e5' };
  var FB_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/', fbP = null;
  function loadFirebase() {   // same project / app name as b7 ('bh-relay'), so the Firebase app is shared if both ever ran
    if (root.__ZTP_BH_FB) return Promise.resolve(root.__ZTP_BH_FB);
    if (fbP) return fbP;
    fbP = Promise.all([import(FB_SDK + 'firebase-app.js'), import(FB_SDK + 'firebase-auth.js'), import(FB_SDK + 'firebase-firestore.js')]).then(function (m) {
      var app; try { app = m[0].getApp('bh-relay'); } catch (e) { app = m[0].initializeApp(FB_CFG, 'bh-relay'); }
      var auth = m[1].getAuth(app), db = m[2].getFirestore(app);
      var api = { app: app, auth: auth, db: db, fs: m[2], ensureUser: function () { return auth.currentUser ? Promise.resolve(auth.currentUser) : m[1].signInAnonymously(auth).then(function (c) { return c.user; }); } };
      root.__ZTP_BH_FB = api; return api;
    }).catch(function (e) { fbP = null; throw e; });
    return fbP;
  }

  function upgradeNet(L) {
    var PH = L.Host.prototype, PC = L.Client.prototype;
    if (PH._b13 || PC._b13) return; PH._b13 = PC._b13 = 1;
    var oHostPeer = PH._openPeer, oHostDoc = PH._sendRelayDoc, oHostDestroy = PH.destroy;
    var oCliPeer = PC._openPeer, oCliRelay = PC._sendRelay, oCliDestroy = PC.destroy, oFire = PC._fireOpen;

    // ---- Firebase write counters (signaling vs live game packets) ----
    PH._sendRelayDoc = function (toCid, msg) { var ok = oHostDoc.apply(this, arguments); if (ok) Z.fbWrite(!isSig(msg)); return ok; };
    PC._sendRelay = function (msg) { var ok = oCliRelay.apply(this, arguments); if (ok) Z.fbWrite(!isSig(msg)); return ok; };

    // ================= HOST (TV / phone host) =================
    // The constructor calls _openRelay() then _openPeer(). Start PeerJS first (it fixes the room code if the id is taken), start the Firebase signaling once PeerJS is up
    // (or has failed, or after 4 s), so the QR never shows a code that PeerJS then drops.
    PH._openRelay = function () {
      var self = this; ACTIVE.host = this; this._relayStarted = false; this._peerRetries = 0;
      this._relayTimer = setTimeout(function () { self._b13StartRelay('timer'); }, 4000);
    };
    PH._b13StartRelay = function (why) {
      if (this._relayStarted || this.destroyed) return; this._relayStarted = true; clearTimeout(this._relayTimer); this._b13OpenRelay();
    };
    PH._openPeer = function () {
      var self = this;
      if (typeof root.Peer !== 'function') { this._b13StartRelay('no peerjs'); return; }
      Z.getIceServers().then(function () {
        if (self.destroyed) return;
        oHostPeer.call(self);                       // creates self.peer; the patched Peer gives it the fresh ICE servers
        var peer = self.peer; if (!peer) { self._b13StartRelay('no peer'); return; }
        peer.on('open', function () { if (peer === self.peer) self._b13StartRelay('peer open'); });
        peer.on('error', function (e) {
          if (peer !== self.peer) return;
          Z.log('host PeerJS error: ' + (e && e.type) + ' relayStarted=' + self._relayStarted);
          if (e && e.type === 'unavailable-id' && !self.o.code && self._peerRetries < 6) {
            self._peerRetries++; LG.peerIdRetries++;
            Z.log('PeerJS id taken for room ' + self.code + ' -> new room code');
            if (self._relayStarted) {   // the broker answered after the signaling had already started on the old code: drop it, restart on the new code
              if (self._unsub) { try { self._unsub(); } catch (x) {} self._unsub = null; Z.status.fb.listeners--; }
              self._relayStarted = false; self.relayReady = false; self._seen = {}; clearTimeout(self._relayTimer);
              self._relayTimer = setTimeout(function () { self._b13StartRelay('timer'); }, 4000);
            }
            try { peer.destroy(); } catch (x) {} self.peer = null; self.peerOnline = false; self.code = makeCode();
            setTimeout(function () { self._openPeer(); }, 30); return;
          }
          self._b13StartRelay('peer error ' + (e && e.type));
        });
      });
    };
    PH._b13OpenRelay = function () {
      var self = this, code0 = this.code;
      loadFirebase().then(function (api) {
        if (self.destroyed || self.code !== code0) return; self._fb = api;
        return api.ensureUser().then(function () {
          if (self.destroyed || self.code !== code0) return;
          var fs = api.fs;
          return fs.setDoc(fs.doc(api.db, 'relays', self.code), { kind: 'host', uid: api.auth.currentUser.uid, ts: fs.serverTimestamp() }).then(function () {
            Z.fbWrite(false); if (self.destroyed || self.code !== code0) return;
            self.relayReady = true; if (self.status !== 'online') self.setStatus('online', 'firebase-signaling');
            var col = fs.collection(api.db, 'relays', self.code, 'm');
            Z.status.fb.listeners++;
            self._unsub = fs.onSnapshot(col, function (snap) {
              if (self.destroyed) return;
              var ch = snap.docChanges().filter(function (x) { return x.type === 'added'; }); if (ch.length) Z.fbRead(ch.length);
              ch.forEach(function (x) {
                if (self._seen[x.doc.id]) return; self._seen[x.doc.id] = 1;
                var data = x.doc.data() || {}; if (data.to !== 'H') return;
                var from = String(data.from || ''); if (!from || from === 'H') return;
                var msg = null; try { msg = typeof data.d === 'string' ? JSON.parse(data.d) : data.d; } catch (e) { return; }
                if (!msg) return;
                var c = self._ensureConn(from);
                if (msg.t === '__hello') { c.fbOk = true; self._sendRelayDoc(c.cid, { t: '__ok', code: self.code, ts: Date.now(), peerOnline: self.peerOnline }); return; }
                if (msg.t === '__rtc_offer' && msg.sdp) { self._handleRtcOffer(c, msg.sdp, msg.gen); return; }
                if (msg.t === '__rtc_ice' && msg.cand) { self._handleRtcIce(c, msg.cand); return; }
                if (msg.t === '__ping') { self._sendTo(c, { t: '__pong', ts: msg.ts, tr: c.transport }); return; }
                if (msg.t === '__rtt' && typeof msg.rtt === 'number') { c.rttMs = msg.rtt; return; }
                if (msg.t === '__bye') { c.open = false; if (self.o.onClose) self.o.onClose(c); return; }
                if (self.o.onMessage) self.o.onMessage(c, msg);
              });
            }, function (err) { if (!self.peerOnline) self.setStatus('reconnecting', String(err && err.message || 'relay-err')); });
          });
        });
      }).catch(function (err) {
        self.relayErr = String(err && (err.code || err.message) || err); console.warn('[b13-relay-host]', self.relayErr);
        if (!self.peerOnline && !self.destroyed) self.setStatus('reconnecting', 'relay-init');
      });
    };
    PH._sendTo = function (c, msg) {
      if (!c || !c.open || this.destroyed) return;
      var dc = isFast(msg) ? (c._dcFast || c._dcRel) : (c._dcRel || c._dcFast);
      if (open(dc)) { try { dc.send(JSON.stringify(msg)); c.transport = 'webrtc'; return; } catch (e) {} }
      if (c._peerConn && c._peerConn.open) { try { c._peerConn.send(msg); c.transport = 'peerjs'; return; } catch (e) {} }
      // Firebase = emergency fallback only: for a phone that asked for it (__hello after its direct window), or everyone with ?fbrelay=1
      if (!this._fb || !this.relayReady) return;
      if (!(c.fbOk || F.fbrelay)) { LG.relayHeld++; return; }
      var now = Date.now();
      if (msg && (msg.t === 's' || msg.t === 'd')) { if (now - c._lastStateAt < 250) return; c._lastStateAt = now; }
      c.transport = 'firebase-relay'; this._sendRelayDoc(c.cid, msg);
    };
    PH._handleRtcOffer = function (c, offer, gen) {
      var self = this; if (typeof root.RTCPeerConnection !== 'function') return;
      Z.getIceServers().then(function (ice) {
        if (self.destroyed) return;
        try {
          if (c._rtc) try { c._rtc.close(); } catch (e) {}
          c._dcRel = null; c._dcFast = null; c._iceQ = [];
          var pc = c._rtc = new root.RTCPeerConnection({ iceServers: ice, iceCandidatePoolSize: 2 }); Z.trackIce(pc);
          pc.ondatachannel = function (ev) {
            var ch = ev.channel; if (!ch) return;
            if (ch.label === 'bh-fast') c._dcFast = ch; else c._dcRel = ch;
            ch.onopen = function () { c.transport = 'webrtc'; try { ch.send(JSON.stringify({ t: '__rtc_up', cid: c.cid })); } catch (e) {} };
            ch.onmessage = function (mev) {
              var d = null; try { d = typeof mev.data === 'string' ? JSON.parse(mev.data) : mev.data; } catch (e) { return; }
              if (!d) return; c.lastHeard = Date.now(); c.transport = 'webrtc';
              if (d.t === '__ping') { try { ch.send(JSON.stringify({ t: '__pong', ts: d.ts, tr: 'webrtc' })); } catch (e) {} return; }
              if (d.t === '__rtt' && typeof d.rtt === 'number') { c.rttMs = d.rtt; return; }
              if (self.o.onMessage) self.o.onMessage(c, d);
            };
            ch.onclose = function () {
              if (c._dcFast === ch) c._dcFast = null; if (c._dcRel === ch) c._dcRel = null;
              if (!open(c._dcRel) && !open(c._dcFast)) c.transport = (c._peerConn && c._peerConn.open) ? 'peerjs' : 'firebase-relay';
            };
          };
          pc.setRemoteDescription(plain(offer)).then(function () {
            while (c._iceQ.length) pc.addIceCandidate(c._iceQ.shift()).catch(function () {});
            return pc.createAnswer();
          }).then(function (ans) { return pc.setLocalDescription(ans); })
            .then(function () { return Z.waitIce(pc, 4000, function (m) { Z.log('answer ' + m); }); })
            .then(function () { if (!self.destroyed && pc === c._rtc && pc.localDescription) self._sendRelayDoc(c.cid, { t: '__rtc_ans', gen: gen, sdp: plain(pc.localDescription) }); })
            .catch(function (e) { Z.log('answer failed: ' + (e && e.message)); });
        } catch (e) {}
      });
    };
    PH.destroy = function () { clearTimeout(this._relayTimer); return oHostDestroy.apply(this, arguments); };

    // ================= CLIENT (phone) =================
    PC._openRelay = function () {      // constructor hook: arm the direct window + start Firebase signaling (offers / answers only)
      var self = this;
      if (this._b13Init) { this._b13Listen(); return; }
      this._b13Init = true; ACTIVE.client = this; this._fbFallback = false; this._rtcTry = 0; this._rtcGen = 0;
      this._b13Arm(F.fbrelay ? 0 : F.directms);
      this._b13Listen(); this._b13Watch();
    };
    PC._b13Arm = function (ms) {
      var self = this; clearTimeout(this._b13FbTimer);
      this._b13FbTimer = setTimeout(function () { self._b13Fallback('no direct link after ' + ms + ' ms'); }, ms);
    };
    PC._b13Fallback = function (why) {
      if (this.destroyed || directOpen(this) || this._fbFallback) return;
      this._fbFallback = true; LG.fallbacks++; Z.log('Firebase relay = emergency fallback (' + why + ')');
      if (this._relayUp) this._b13Hello();
    };
    PC._b13Hello = function () { this._sendRelay({ t: '__hello', cid: this.cid, ts: Date.now() }); };
    PC._fireOpen = function (tr) { if (tr === 'webrtc' || tr === 'peerjs') { this._fbFallback = false; clearTimeout(this._b13FbTimer); clearTimeout(this._rtcRetryT); } return oFire.apply(this, arguments); };
    PC._b13Listen = function () {
      var self = this;
      if (this._unsub || this._b13Listening) return this._b13ListenP || Promise.resolve();
      this._b13Listening = true;
      this._b13ListenP = loadFirebase().then(function (api) {
        if (self.destroyed) return; self._fb = api;
        return api.ensureUser().then(function () {
          if (self.destroyed) return;
          var fs = api.fs, col = fs.collection(api.db, 'relays', self.code, 'm');
          Z.status.fb.listeners++;
          self._unsub = fs.onSnapshot(col, function (snap) {
            if (self.destroyed) return;
            var ch = snap.docChanges().filter(function (x) { return x.type === 'added'; }); if (ch.length) Z.fbRead(ch.length);
            ch.forEach(function (x) {
              if (self._seen[x.doc.id]) return; self._seen[x.doc.id] = 1;
              var data = x.doc.data() || {}; if (data.to !== self.cid) return;
              var msg = null; try { msg = typeof data.d === 'string' ? JSON.parse(data.d) : data.d; } catch (e) { return; }
              if (!msg) return;
              if (msg.t === '__ok') { self._relayUp = true; if (!directOpen(self) && self._fbFallback) self._fireOpen('firebase-relay'); return; }
              if (msg.t === '__rtc_ans' && msg.sdp && self._rtc) {
                if (msg.gen != null && msg.gen !== self._rtcGen) return;
                if (self._rtc.signalingState !== 'have-local-offer') return;
                self._rtc.setRemoteDescription(plain(msg.sdp)).then(function () { while (self._iceQ.length) self._rtc.addIceCandidate(self._iceQ.shift()).catch(function () {}); }).catch(function () {});
                return;
              }
              if (msg.t === '__rtc_ice' && msg.cand) { if (self._rtc && self._rtc.remoteDescription) self._rtc.addIceCandidate(msg.cand).catch(function () {}); else self._iceQ.push(msg.cand); return; }
              if (msg.t === '__pong') { self._recordRtt(msg.ts, msg.tr || 'firebase-relay'); return; }
              if (self.o.onMessage) self.o.onMessage(msg);
            });
          }, function () {});
          self._relayUp = true; self._startRtc();
          if (self._fbFallback) self._b13Hello();
        });
      }).catch(function () { self._b13Listening = false; self._relayUp = false; if (!self._openedFired && !self.destroyed) self.setStatus('reconnecting', 'relay-err'); });
      return this._b13ListenP;
    };
    PC._openPeer = function () { var self = this; Z.getIceServers().then(function () { if (!self.destroyed) oCliPeer.call(self); }); };
    PC._sendInternal = function (msg, immediate) {
      if (this.destroyed) return false;
      var dc = isFast(msg) ? (this._dcFast || this._dcRel) : (this._dcRel || this._dcFast);
      if (open(dc)) { try { dc.send(JSON.stringify(msg)); this.transport = 'webrtc'; return true; } catch (e) {} }
      if (this._peerConn && this._peerConn.open) { try { this._peerConn.send(msg); this.transport = 'peerjs'; return true; } catch (e) {} }
      if (!this._relayUp || !this._fbFallback) return false;       // Firebase = emergency fallback only
      if (!immediate && msg && msg.t === 'drag') { var now = Date.now(); if (now - this._lastDragAt < 120) return true; this._lastDragAt = now; }
      this.transport = 'firebase-relay'; return this._sendRelay(msg);
    };
    PC.reconnect = function () { if (this.destroyed) return; this._b13Listen(); if (!directOpen(this)) { this._rtcTry = 0; this._startRtc(true); } };
    PC._b13Watch = function () {      // a direct link that was open and dropped: re-arm the fallback window, new WebRTC offer, new PeerJS attempt
      var self = this;
      this._b13Wd = setInterval(function () {
        if (self.destroyed) return;
        if (directOpen(self)) { self._b13Up = true; return; }
        if (!self._b13Up) return;
        self._b13Up = false; LG.rtcRestarts++; Z.log('direct link lost -> reconnecting (fallback window re-armed)');
        self._rtcTry = 0; self._peerTries = 0; self._b13Arm(F.directms); self._b13Listen(); self._startRtc(true); self._openPeer();
      }, 1500);
    };
    PC._startRtc = function (force) {
      var self = this;
      if (this.destroyed || typeof root.RTCPeerConnection !== 'function') return;
      if (this._rtcStarted && force !== true) return;
      this._rtcStarted = true; this._rtcTry++; var gen = this._rtcGen = (this._rtcGen || 0) + 1;
      Z.getIceServers().then(function (ice) {
        if (self.destroyed || gen !== self._rtcGen || directOpen(self)) return;
        try {
          if (self._rtc) try { self._rtc.close(); } catch (e) {}
          self._iceQ = [];
          var pc = self._rtc = new root.RTCPeerConnection({ iceServers: ice, iceCandidatePoolSize: 2 }); Z.trackIce(pc);
          var rel = self._dcRel = pc.createDataChannel('bh-rel', { ordered: true });
          var fast = self._dcFast = pc.createDataChannel('bh-fast', { ordered: false, maxRetransmits: 0 });
          [rel, fast].forEach(function (ch) {
            ch.onopen = function () {
              if (self.destroyed) return; var was = self._openedFired;
              self._fbFallback = false; self._fireOpen('webrtc');
              try { ch.send(JSON.stringify({ t: '__ping', ts: Date.now() })); } catch (e) {}
              if (was && self.o.onOpen) self.o.onOpen();
            };
            ch.onmessage = function (ev) {
              var d = null; try { d = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data; } catch (e) { return; }
              if (!d) return;
              if (d.t === '__rtc_up') { self.transport = 'webrtc'; return; }
              if (d.t === '__pong') { self._recordRtt(d.ts, 'webrtc'); return; }
              if (self.o.onMessage) self.o.onMessage(d);
            };
            ch.onclose = function () {
              if (self._dcFast === ch) self._dcFast = null; if (self._dcRel === ch) self._dcRel = null;
              if (!open(self._dcRel) && !open(self._dcFast)) {
                self.transport = (self._peerConn && self._peerConn.open) ? 'peerjs' : (self._relayUp && self._fbFallback ? 'firebase-relay' : 'reconnecting');
              }
            };
          });
          pc.createOffer().then(function (o) { return pc.setLocalDescription(o); })
            .then(function () { return Z.waitIce(pc, 4000, function (m) { Z.log('offer ' + m); }); })
            .then(function () {
              if (self.destroyed || pc !== self._rtc || !pc.localDescription) return;
              LG.rtcOffers++; self._sendRelay({ t: '__rtc_offer', gen: gen, sdp: plain(pc.localDescription) });
            }).catch(function (e) { Z.log('offer failed: ' + (e && e.message)); });
          clearTimeout(self._rtcRetryT);
          // a new offer every retryms for maxTries attempts, then one every 30 s (each attempt = 2 Firebase writes, only while no direct link is open)
          self._rtcRetryT = setTimeout(function () { if (!self.destroyed && gen === self._rtcGen && !directOpen(self)) self._startRtc(true); }, self._rtcTry >= F.maxTries ? 30000 : F.retryms);
        } catch (e) { Z.log('rtc start failed: ' + (e && e.message)); }
      });
    };
    PC.destroy = function () { clearInterval(this._b13Wd); clearTimeout(this._b13FbTimer); clearTimeout(this._rtcRetryT); clearTimeout(this._b13LostT); return oCliDestroy.apply(this, arguments); };

    // ---- debug status for ZTPNet's pill / window.__ztpNetStatus ----
    Z.setProbe(function () {
      var c = ACTIVE.client, h = ACTIVE.host;
      if (c && !c.destroyed) {
        var d = open(c._dcRel) ? c._rtc : (c._peerConn && c._peerConn.open ? c._peerConn : null);
        return { role: 'phone', transport: c.transport, rttMs: c.rttMs, pc: d && d.getStats ? d : null, conn: d && !d.getStats ? d : null, conns: [{ cid: c.cid, transport: c.transport, rttMs: c.rttMs }] };
      }
      if (h && !h.destroyed) {
        var list = [], first = null, k;
        for (k in h.conns) { var x = h.conns[k]; if (!x.open) continue; list.push({ cid: x.cid, transport: x.transport, rttMs: x.rttMs }); if (!first && open(x._dcRel)) first = x._rtc; else if (!first && x._peerConn && x._peerConn.open) first = x._peerConn; }
        var tr = list.length ? list.map(function (y) { return y.transport; }).join(',') : 'waiting';
        return { role: 'screen', transport: (list.length ? list.length + 'p ' : '') + tr, rttMs: null, pc: first && first.getStats ? first : null, conn: first && !first.getStats ? first : null, conns: list };
      }
      return null;
    });
    LG.netPatched = 1; return true;
  }

  try { if (Z) { Z.patchWebRTC(); } } catch (e) { LG.errPatch = String(e); }
  try { if (Z && root.LSNet && root.LSNet._b7 && root.LSNet.Host && root.LSNet.Client) upgradeNet(root.LSNet); else if (!Z) LG.noZTPNet = 1; } catch (e) { LG.errNet = String(e); console.error('[b13 net]', e); }

})(window);


/* v0.9.150 Low-Latency Host Delta Push & Relay-Only Phone Smoothing */
(function (root) {
  'use strict';
  var B = root.Bubble = root.Bubble || {};

  // Single-pass host state delta encoder (replaces triple JSON.stringify in legacy index.html)
  function createPusher(cfg) {
    var hz = (cfg && cfg.hz) || 30;
    var slowHz = (cfg && cfg.slowHz) || 8;
    var attractHz = (cfg && cfg.attractHz) || 3;
    var keySec = (cfg && cfg.key) || 1.0;
    var sendT = 0, keyT = 0, seq = 0, last = {}, force = true;
    return {
      forceKey: function () { force = true; },
      push: function (host, st, dt, opts) {
        if (!host || !host.players || !host.players.length) return;
        sendT += dt; keyT += dt;
        var rate = (opts && opts.attract) ? attractHz : ((opts && opts.slow) ? slowHz : hz);
        if (sendT < 1 / rate) return;
        sendT = 0;
        var isKey = force || keyT >= keySec;
        var d = { t: 'd', q: ++seq };
        var n = 0;
        if (isKey) { d.k = 1; keyT = 0; force = false; }
        for (var k in st) {
          if (k === 'ev') continue;
          var v = st[k];
          var enc = (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string' || v == null) ? String(v) : JSON.stringify(v);
          if (isKey || last[k] !== enc) { d[k] = v; last[k] = enc; n++; }
        }
        if (st.ev) { d.ev = st.ev; n++; }
        if (n || isKey) host.allFast(d);
      }
    };
  }

  // Relay-only phone smoothing: zero extra delay on direct WebRTC / PeerJS!
  function createPhoneSmoother() {
    var buf = [], lastRef = null, ivEma = 40;
    function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
    function cp(v) { return Array.isArray(v) ? v.map(function (x) { return Array.isArray(x) ? x.slice() : x; }) : v; }
    function lerpArr(dst, A, Bn, f) {
      if (!Array.isArray(dst) || !Array.isArray(A) || !Array.isArray(Bn)) return dst;
      var out = dst.slice();
      for (var i = 0; i < out.length && i < A.length && i < Bn.length; i++) {
        if (typeof A[i] === 'number' && typeof Bn[i] === 'number') {
          var d = Bn[i] - A[i];
          out[i] = (d > 0.5 || d < -0.5) ? (f < 1 ? A[i] : Bn[i]) : A[i] + d * f;
        }
      }
      return out;
    }
    function lerpOff(dst, A, Bn, f) {
      if (!Array.isArray(dst) || !Array.isArray(A) || !Array.isArray(Bn)) return dst;
      var out = dst.slice();
      for (var i = 0; i < out.length && i < A.length && i < Bn.length; i++) {
        if (Array.isArray(A[i]) && Array.isArray(Bn[i])) out[i] = [A[i][0] + (Bn[i][0] - A[i][0]) * f, A[i][1] + (Bn[i][1] - A[i][1]) * f];
      }
      return out;
    }
    function lerpAng(dst, A, Bn, f) {
      if (!Array.isArray(dst) || !Array.isArray(A) || !Array.isArray(Bn)) return dst;
      var out = dst.slice();
      for (var i = 0; i < out.length && i < A.length && i < Bn.length; i++) {
        if (typeof A[i] !== 'number' || typeof Bn[i] !== 'number') continue;
        var d = Bn[i] - A[i]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        out[i] = A[i] + d * f;
      }
      return out;
    }
    return {
      filter: function (st) {
        var P = root.BHP;
        if (!st || !P || P.sim || !P.pad || !P.pad.room) return st;
        var tr = P.pad.cl && P.pad.cl.transport;
        // Direct WebRTC / PeerJS: ZERO buffering delay (snappy like standalone phone!)
        if (tr === 'webrtc' || tr === 'peerjs') return st;
        var now = performance.now();
        if (st !== lastRef) {
          lastRef = st;
          if (buf.length) { var gap = now - buf[buf.length - 1].t; if (gap > 4 && gap < 1500) ivEma += (gap - ivEma) * 0.25; }
          buf.push({ t: now, u: cp(st.u), o: cp(st.o), a: cp(st.a), fa: cp(st.fa), p: cp(st.p), z: st.z });
          if (buf.length > 10) buf.shift();
        }
        var delay = cl(ivEma * 1.1, 45, 280);
        var rt = now - delay;
        if (buf.length < 2 || rt < buf[0].t) return st;
        var i1 = buf.length - 1;
        while (i1 > 0 && buf[i1].t > rt) i1--;
        var A = buf[i1], Bn = buf[Math.min(buf.length - 1, i1 + 1)];
        if (A === Bn) return st;
        var span = Bn.t - A.t, f = span > 0 ? cl((rt - A.t) / span, 0, 1) : 1;
        var view = Object.assign({}, st);
        view.u = lerpArr(st.u, A.u, Bn.u, f);
        view.o = lerpOff(st.o, A.o, Bn.o, f);
        view.a = lerpAng(st.a, A.a, Bn.a, f);
        view.fa = lerpAng(st.fa, A.fa, Bn.fa, f);
        if (Array.isArray(st.p) && Array.isArray(A.p) && Array.isArray(Bn.p)) {
          var jump = Math.hypot(Bn.p[0] - A.p[0], Bn.p[1] - A.p[1]) > 0.6;
          view.p = jump ? (f < 1 ? A.p.slice() : Bn.p.slice()) : [A.p[0] + (Bn.p[0] - A.p[0]) * f, A.p[1] + (Bn.p[1] - A.p[1]) * f];
        }
        if (typeof A.z === 'number' && typeof Bn.z === 'number') view.z = A.z + (Bn.z - A.z) * f;
        return view;
      }
    };
  }

  B.Net = {
    createPusher: createPusher,
    createPhoneSmoother: createPhoneSmoother
  };
})(window);
