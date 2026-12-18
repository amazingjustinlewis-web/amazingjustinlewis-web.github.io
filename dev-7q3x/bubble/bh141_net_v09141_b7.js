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
