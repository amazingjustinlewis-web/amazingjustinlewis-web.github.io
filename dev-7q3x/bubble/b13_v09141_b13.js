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

  // ================================================================ PART B: links (b13 everywhere)
  function base() { return location.href.replace(/[^\/]*([?#].*)?$/, ''); }
  function loc() { return /[?&]local=1/.test(Q) ? '&local=1' : ''; }
  function fixUrl(u) {
    if (typeof u !== 'string') return u;
    return u.replace(/\/pad(?:_v\d+(?:_b\d+r?)?)?\.html/g, '/' + PAD).replace(/\/index(?:_v\d+(?:_b\d+r?)?)?\.html/g, '/' + IDX).replace(/\/practice(?:_v\d+(?:_b\d+r?)?)?\.html/g, '/' + PRAC);
  }
  root.__b13FixUrl = fixUrl;
  function code() { return (root.BHT && BHT.host && BHT.host.code) || (root.BHP && BHP.pad && BHP.pad.room) || (root.BHP && BHP.room) || (/[?&](?:table|room)=([A-Za-z]+)/.exec(Q) || [])[1] || ''; }
  var embedQR = null;
  try {   // Kit's own QR (the big TV QR / playbar Screen QR) reads window.ZTP_QR when set: give it the b13 pad URL with the live room code
    Object.defineProperty(root, 'ZTP_QR', { configurable: true, get: function () { if (embedQR) return embedQR; var h = root.Kit && root.Kit.lastHost; return h && h.code ? base() + PAD + '?room=' + h.code + loc() + '&g=hockey' : ''; }, set: function (v) { embedQR = v; } });
  } catch (e) { LG.errQR = String(e); }
  try { if (root.Kit && Kit.qrSvg && !Kit.qrSvg._b13) { var oq = Kit.qrSvg; Kit.qrSvg = function (t) { return oq.call(this, fixUrl(t)); }; Kit.qrSvg._b13 = 1; } } catch (e) {}
  try { var cb = navigator.clipboard; if (cb && cb.writeText && !cb.writeText._b13) { var ow = cb.writeText.bind(cb); cb.writeText = function (t) { return ow(fixUrl(t)); }; cb.writeText._b13 = 1; } } catch (e) {}

  if (D) D.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null; if (!t) return;
    var el = t.closest('#m141dev');
    if (el) {
      var lbl = D.getElementById('m141dlbl'), toPhone = lbl && /Display/i.test(lbl.textContent), c = code();
      e.stopImmediatePropagation(); e.preventDefault();
      if (toPhone) location.href = PAD + (c ? '?table=' + c + '&g=hockey' + loc() : (loc() ? '?' + loc().slice(1) : '')); else location.href = IDX + '?tv=1' + loc();
      return;
    }
    el = t.closest('#m141host9'); if (el) { e.stopImmediatePropagation(); e.preventDefault(); location.href = PAD + '?host=1&menu=0' + loc(); return; }
    el = t.closest('#gprac'); if (el) { e.stopImmediatePropagation(); e.preventDefault(); location.href = PRAC; return; }
    el = t.closest('button[data-a="phone"]'); if (el) { e.stopImmediatePropagation(); e.preventDefault(); location.href = PAD + '?cpu=1' + loc(); return; }   // TV scan-in menu: Play on this phone
  }, true);

  function linkFix() {
    try {
      var gp = D.getElementById('gprac');
      if (gp) {
        if (gp.getAttribute('href') !== PRAC) gp.setAttribute('href', PRAC);
        if (!gp._b13) { gp._b13 = 1; var sa = gp.setAttribute; gp.setAttribute = function (k, v) { if (String(k).toLowerCase() === 'href') v = PRAC; return sa.call(this, k, v); }; }   // b12's own link timer would put b12 back
      }
      var B = root.Bubble; if (B && !B._b13links) { B._b13links = 1; B.MATCHURL = function (c) { return base() + PAD + '?table=' + encodeURIComponent(c) + '&g=hockey' + loc(); }; B.JOINURL = function (c) { return base() + PAD + '?table=' + encodeURIComponent(c) + '&g=hockey'; }; }
    } catch (e) {}
  }
  if (D) { setInterval(linkFix, 400); }
  root.__b13Links = function () {
    var gp = D.getElementById('gprac'), pb = D.querySelector('script[src*="ztp-playbar"]'), qr = D.getElementById('b9hostqr'), z = root.ZTP_QR;
    return { practice: gp && gp.getAttribute('href'), playbarScreen: pb && pb.dataset.screen, playbarPhone: pb && pb.dataset.phone, kitQR: z, matchUrl: root.Bubble && Bubble.MATCHURL && Bubble.MATCHURL('ABCD'),
      invite: (function () { var r = ''; try { r = root.Invite && D.getElementById('zinvL') ? D.getElementById('zinvL').textContent : ''; } catch (e) {} return r; })(), fix: fixUrl(base() + 'pad.html?table=X') };
  };
})(window);
