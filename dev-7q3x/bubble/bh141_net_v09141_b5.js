/* Bubble Hockey v0.9.141 b5 — Parallel Transport Layer (Firebase Firestore Relay + PeerJS background upgrade).
   - Firebase Firestore relay (relays/{CODE}/m) connects immediately so phones join reliably even when WebRTC/PeerJS fails.
   - PeerJS (with STUN + OpenRelay TURN) dials in the background (max 3 gentle attempts) and upgrades fast controls if it opens.
   - Stable per-device clientId persisted in localStorage ('ztp-bh-cid', overridable via ?cid=) so disconnecting and reconnecting
     reuses the earlier player entry instead of creating duplicates.
   - Wraps window.LSNet.Host and window.LSNet.Client transparently for Kit.host / Kit.pad. */
(function (root) {
  'use strict';
  if (!root.LSNet || root.LSNet._b5) return;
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

  // Keep Kit.pad token aligned with our stable clientId so Kit.host deduplicates reconnects automatically
  try {
    var cid0 = stableClientId();
    localStorage.setItem('ztp-mini-tok', cid0);
  } catch (e) {}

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
    this.conns = {};       // cid -> virtual conn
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
      _lastStateAt: 0,
      send: function (msg) { self._sendTo(c, msg); },
      close: function () { c.open = false; if (c._peerConn) try { c._peerConn.close(); } catch (e) {} }
    };
    return c;
  };

  ParallelHost.prototype._sendTo = function (c, msg) {
    if (!c || !c.open || this.destroyed) return;
    // Prefer open PeerJS DataChannel for fast path
    if (c._peerConn && c._peerConn.open) {
      try { c._peerConn.send(msg); c.transport = 'peerjs'; return; } catch (e) {}
    }
    // Otherwise send over Firebase Firestore relay (throttle high-rate state frames)
    if (!this._fb || !this.relayReady) return;
    var now = Date.now();
    if (msg && (msg.t === 's' || msg.t === 'd')) {
      if (now - c._lastStateAt < 250) return;
      c._lastStateAt = now;
    }
    c.transport = 'firebase-relay';
    try {
      var fs = this._fb.fs;
      var col = fs.collection(this._fb.db, 'relays', this.code, 'm');
      fs.addDoc(col, {
        from: 'H',
        to: c.cid,
        d: JSON.stringify(msg),
        uid: this._fb.auth.currentUser.uid,
        ts: fs.serverTimestamp()
      }).catch(function () {});
    } catch (e) {}
  };

  ParallelHost.prototype.send = function (conn, msg) { this._sendTo(conn, msg); };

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
                self._sendTo(c, { t: '__ok', code: self.code, ts: Date.now() });
                return;
              }
              if (msg.t === '__ping') {
                self._sendTo(c, { t: '__pong', ts: msg.ts });
                return;
              }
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
      console.warn('[b5-relay-host]', self.relayErr);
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
        config: { iceServers: TURN_ICE, iceTransportPolicy: 'all', iceCandidatePoolSize: 4 }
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
            c.transport = 'peerjs';
            try { pconn.send({ t: '__upgraded', cid: boundCid }); } catch (e) {}
            return;
          }
          if (d.t === '__ping') {
            try { pconn.send({ t: '__pong', ts: d.ts }); } catch (e) {}
            return;
          }
          if (d.t === 'hi' && d.tok) boundCid = d.tok;
          var cid = boundCid || pconn.peer || pconn.connectionId;
          var c2 = self._ensureConn(cid);
          c2._peerConn = pconn;
          c2.transport = 'peerjs';
          if (self.o.onMessage) self.o.onMessage(c2, d);
        });
        pconn.on('close', function () {
          if (boundCid && self.conns[boundCid]) {
            var c = self.conns[boundCid];
            if (c._peerConn === pconn) { c._peerConn = null; c.transport = 'firebase-relay'; }
          }
        });
      });
      peer.on('error', function () { /* relay stays online */ });
    } catch (e) {}
  };

  ParallelHost.prototype.open = function () { this._openPeer(); };
  ParallelHost.prototype.telemetry = function () {
    var list = [];
    for (var k in this.conns) {
      var c = this.conns[k];
      list.push({ cid: c.cid, open: c.open, transport: c.transport, rttMs: c.rttMs });
    }
    return { code: this.code, relayReady: this.relayReady, peerOnline: this.peerOnline, conns: list };
  };
  ParallelHost.prototype.destroy = function () {
    this.destroyed = true;
    if (this._unsub) try { this._unsub(); } catch (e) {}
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
    if (this._peerConn && this._peerConn.open) {
      try { this._peerConn.send(msg); this.transport = 'peerjs'; return true; } catch (e) {}
    }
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
              self._fireOpen(self._peerConn && self._peerConn.open ? 'peerjs' : 'firebase-relay');
              return;
            }
            if (msg.t === '__pong' && msg.ts) {
              var rtt = Math.max(1, Date.now() - msg.ts);
              self.rttMs = rtt;
              self.rttSamples.push(rtt);
              if (self.rttSamples.length > 30) self.rttSamples.shift();
              return;
            }
            if (self.o.onMessage) self.o.onMessage(msg);
          });
        }, function () {});
        // Announce hello; mark relay ready only if Firestore write succeeds (graceful fallback to PeerJS if quota exceeded)
        fs.addDoc(col, {
          from: self.cid,
          to: 'H',
          d: JSON.stringify({ t: '__hello', cid: self.cid, ts: Date.now() }),
          uid: api.auth.currentUser.uid,
          ts: fs.serverTimestamp()
        }).then(function () {
          if (self.destroyed) return;
          self._relayUp = true;
          if (!(self._peerConn && self._peerConn.open)) self._fireOpen('firebase-relay');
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
      if (self.destroyed || (self._peerConn && self._peerConn.open) || self._peerTries >= 3) return;
      self._peerTries++;
      try {
        if (self.peer) try { self.peer.destroy(); } catch (e) {}
        var peer = self.peer = new root.Peer(undefined, {
          debug: 1,
          config: { iceServers: TURN_ICE, iceTransportPolicy: 'all', iceCandidatePoolSize: 4 }
        });
        var timer = setTimeout(function () {
          if (self.destroyed || (self._peerConn && self._peerConn.open)) return;
          try { peer.destroy(); } catch (e) {}
          if (self._peerTries < 3) setTimeout(attempt, self._peerTries === 1 ? 10000 : 25000);
        }, 7000);
        peer.on('open', function () {
          if (self.destroyed) return;
          var conn = peer.connect(prefix + self.code, { reliable: true });
          conn.on('open', function () {
            clearTimeout(timer);
            if (self.destroyed) { try { conn.close(); } catch (e) {} return; }
            self._peerConn = conn;
            conn.send({ t: '__upgrade', cid: self.cid });
            var wasOpen = self._openedFired;
            self._fireOpen('peerjs');
            if (wasOpen && self.o.onOpen) self.o.onOpen();
          });
          conn.on('data', function (d) {
            if (!d) return;
            if (d.t === '__upgraded') { self.transport = 'peerjs'; return; }
            if (d.t === '__pong' && d.ts) {
              var rtt = Math.max(1, Date.now() - d.ts);
              self.rttMs = rtt; self.rttSamples.push(rtt); if (self.rttSamples.length > 30) self.rttSamples.shift();
              return;
            }
            if (self.o.onMessage) self.o.onMessage(d);
          });
          conn.on('close', function () {
            if (self._peerConn === conn) {
              self._peerConn = null;
              if (self._relayUp) self.transport = 'firebase-relay';
            }
          });
        });
        peer.on('error', function () {
          clearTimeout(timer);
          if (self._peerTries < 3 && !self.destroyed && !(self._peerConn && self._peerConn.open)) {
            setTimeout(attempt, self._peerTries === 1 ? 10000 : 25000);
          }
        });
      } catch (e) {}
    }
    attempt();
  };

  ParallelClient.prototype.destroy = function () {
    this.destroyed = true;
    clearInterval(this._pingTimer);
    if (this._onUnload) try { root.removeEventListener('beforeunload', this._onUnload); } catch (e) {}
    if (this._relayUp) this._sendRelay({ t: '__bye', cid: this.cid });
    if (this._unsub) try { this._unsub(); } catch (e) {}
    if (this._peerConn) try { this._peerConn.close(); } catch (e) {}
    if (this.peer) try { this.peer.destroy(); } catch (e) {}
  };

  // Also enhance LocalClient so ?local=1 headless tests reuse stable cid on reconnect!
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
