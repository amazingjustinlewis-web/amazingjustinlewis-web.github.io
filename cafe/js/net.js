/* ZERO TO PHI CAFE - phone <-> TV networking over WebRTC (PeerJS + the free PeerJS cloud broker); awaits ZTPNet.getIceServers() before creating Peer instances so TURN is ready from the first handshake.
   No server of our own: the TV registers peer id <prefix><ROOM>, phones connect to it.
   The TV is the authority; phones send intents and get their private state back. */
(function (root) {
  'use strict';
  var C = root.LR_CONFIG;
  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  function makeCode() { var s = ''; for (var i = 0; i < 4; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return s; }
  function fallbackIce() {
    return (C && Array.isArray(C.iceServers) && C.iceServers.length)
      ? C.iceServers
      : [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  }
  function withIce(cb) {
    var zn = root.ZTPNet;
    if (zn && typeof zn.getIceServers === 'function') {
      try {
        zn.getIceServers().then(function (list) {
          cb((Array.isArray(list) && list.length) ? list : fallbackIce());
        }, function () {
          cb(zn.iceServersSync ? zn.iceServersSync() : fallbackIce());
        });
        return;
      } catch (e) {}
    }
    cb(fallbackIce());
  }
  function peerOpts(ice) {
    var dbg = typeof location !== 'undefined' && /[?&]debug=(\d)/.exec(location.search);
    var cfg = { iceServers: ice || fallbackIce() };
    if (root.ZTPNet && root.ZTPNet.icePolicy && root.ZTPNet.icePolicy() === 'relay') cfg.iceTransportPolicy = 'relay';
    return { debug: dbg ? +dbg[1] : 1, config: cfg };
  }

  // ---------------------------------------------------------------- TV / host
  function Host(o) {
    this.o = o; this.conns = {}; this.code = o.code || makeCode(); this.status = 'connecting'; this.tries = 0;
    if (typeof root.Peer !== 'function') { this.setStatus('offline', 'PeerJS did not load'); return; }
    this.open();
  }
  Host.prototype.setStatus = function (s, detail) { this.status = s; this.detail = detail || ''; if (this.o.onStatus) this.o.onStatus(s, this.code, detail); };
  Host.prototype.open = function () {
    var self = this;
    var gen = this._openGen = (this._openGen || 0) + 1;
    if (this.peer) try { this.peer.destroy(); } catch (e) {}
    withIce(function (ice) {
    if (self.destroyed || gen !== self._openGen) return;
    var peer = self.peer = new root.Peer((self.o.prefix || C.peerPrefix) + self.code, peerOpts(ice));
    peer.on('open', function () { self.tries = 0; self.setStatus('online'); });
    peer.on('connection', function (conn) {
      conn.on('open', function () { self.conns[conn.connectionId] = conn; if (self.o.onJoin) try { self.o.onJoin(conn); } catch (e) {} });
      conn.on('data', function (d) { self.conns[conn.connectionId] = conn; if (self.o.onMessage) self.o.onMessage(conn, d); });
      conn.on('close', function () { delete self.conns[conn.connectionId]; if (self.o.onClose) self.o.onClose(conn); });
      conn.on('error', function () { delete self.conns[conn.connectionId]; if (self.o.onClose) self.o.onClose(conn); });
    });
    peer.on('disconnected', function () {     // lost the broker (wifi blip): keep existing phones, re-register for new ones
      if (peer !== self.peer) return;
      self.setStatus('reconnecting');
      setTimeout(function () { if (peer === self.peer && !peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch (e) {} }, 1500);
    });
    peer.on('error', function (e) {
      if (peer !== self.peer) return;
      if (e.type === 'unavailable-id') { if (self.o.fixedCode) { self.setStatus('offline', 'code taken'); return; } self.code = makeCode(); self.open(); return; }
      if (e.type === 'peer-unavailable') return;
      self.tries++;
      self.setStatus(self.tries > 3 ? 'offline' : 'reconnecting', e.type);
      if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' || e.type === 'socket-closed') {
        setTimeout(function () { if (peer === self.peer) { if (peer.destroyed) self.open(); else if (peer.disconnected) try { peer.reconnect(); } catch (x) { self.open(); } } }, Math.min(15000, 2000 * self.tries));
      }
    });
    });
  };
  Host.prototype.send = function (conn, msg) { try { if (conn && conn.open) conn.send(msg); } catch (e) {} };

  // ---------------------------------------------------------------- phone / client
  function Client(o) {
    this.o = o; this.code = o.code; this.status = 'idle'; this.lastHeard = 0; this.tries = 0;
    var self = this;
    this.ping = setInterval(function () {
      if (self.conn && self.conn.open) {
        self.send({ t: 'ping' });
        if (Date.now() - self.lastHeard > 12000) { self.setStatus('reconnecting', 'no answer'); self.reconnect(); }
      }
    }, 4000);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', function () {
      if (self.destroyed) return;
      if (document.visibilityState === 'visible' && !(self.conn && self.conn.open)) self.reconnect();
      else if (document.visibilityState === 'visible') self.send({ t: 'ping' });
    });
    root.addEventListener && root.addEventListener('online', function () { if (!self.destroyed) self.reconnect(); });
    this.start();
  }
  Client.prototype.setStatus = function (s, d) { this.status = s; if (this.o.onStatus) this.o.onStatus(s, d); };
  Client.prototype.start = function () {
    var self = this;
    if (this.destroyed) return;
    if (typeof root.Peer !== 'function') { this.setStatus('offline', 'PeerJS did not load'); return; }
    this.setStatus('connecting');
    var gen = this._startGen = (this._startGen || 0) + 1;
    if (!this.peer || this.peer.destroyed) {
      withIce(function (ice) {
      if (self.destroyed || gen !== self._startGen) return;
      if (self.peer && !self.peer.destroyed) { if (self.peer.open) self.dial(); return; }
      self.peer = new root.Peer(peerOpts(ice));
      var peer = self.peer;
      peer.on('open', function () { if (peer === self.peer) self.dial(); });
      peer.on('disconnected', function () { if (peer === self.peer && !peer.destroyed) setTimeout(function () { try { peer.reconnect(); } catch (e) {} }, 1000); });
      peer.on('error', function (e) {
        if (peer !== self.peer) return;
        if (e.type === 'peer-unavailable') { self.setStatus('noroom'); self.retry(3000); return; }
        self.setStatus('reconnecting', e.type); self.retry(2500);
      });
      });
    } else if (this.peer.open) this.dial();
    else if (this.peer.disconnected) try { this.peer.reconnect(); } catch (e) { this.peer.destroy(); this.peer = null; this.retry(500); }
  };
  Client.prototype.retry = function (ms) {
    var self = this; clearTimeout(this.rt); this.tries++;
    this.rt = setTimeout(function () { self.start(); }, Math.min(10000, ms + this.tries * 500));
  };
  Client.prototype.dial = function () {
    var self = this;
    if (this.conn) try { this.conn.close(); } catch (e) {}
    var conn = this.conn = this.peer.connect((this.o.prefix || C.peerPrefix) + this.code, { reliable: true });
    // a busy TV (Chromecast drawing 3D) can take well over 9 s to answer; a short fixed timeout kept killing a handshake that was about to land
    this.attempt = (this.attempt || 0) + 1;
    var wait = Math.min(30000, 15000 + 5000 * (this.attempt - 1));
    if (this.o.onAttempt) try { this.o.onAttempt(this.attempt, wait); } catch (e) {}
    var timer = setTimeout(function () { if (conn === self.conn && !conn.open) { self.setStatus('reconnecting', 'timeout'); self.retry(1000); } }, wait);
    conn.on('open', function () {
      clearTimeout(timer); self.tries = 0; self.attempt = 0; self.lastHeard = Date.now();
      self.setStatus('online');
      if (self.o.onOpen) self.o.onOpen();
    });
    conn.on('data', function (d) { self.lastHeard = Date.now(); if (self.o.onMessage) self.o.onMessage(d); });
    conn.on('close', function () { if (conn === self.conn) { self.setStatus('reconnecting', 'closed'); self.retry(800); } });
    conn.on('error', function () { if (conn === self.conn) { self.setStatus('reconnecting', 'error'); self.retry(800); } });
  };
  Client.prototype.reconnect = function () { if (this.destroyed) return; clearTimeout(this.rt); if (this.conn) { var c = this.conn; this.conn = null; try { c.close(); } catch (e) {} } this.start(); };
  Client.prototype.destroy = function () {     // stop for good (used by the lights helper page when another page takes over)
    this.destroyed = true; clearTimeout(this.rt); clearInterval(this.ping);
    try { if (this.conn) this.conn.close(); } catch (e) {}
    try { if (this.peer) this.peer.destroy(); } catch (e) {}
    this.conn = null; this.peer = null;
  };
  Client.prototype.send = function (m) { try { if (this.conn && this.conn.open) { this.conn.send(m); return true; } } catch (e) {} return false; };


  // ---------------------------------------------------------------- local transport (tests / same-browser demo): BroadcastChannel
  // ?local=1 on the TV and the phones: no broker, no WebRTC. Only works for tabs of the same browser.
  function LocalHost(o) {
    var self = this; this.o = o; this.code = o.code || makeCode(); this.conns = {}; this.status = 'connecting';
    this.bc = new BroadcastChannel('cafe-local-' + this.code);
    this.bc.onmessage = function (e) {
      var m = e.data || {}, c = self.conns[m.cid];
      if (m.k === 'hello') {
        if (c) { c.open = false; if (self.o.onClose) self.o.onClose(c); }
        c = self.conns[m.cid] = { connectionId: m.cid, peer: m.cid, open: true, send: function (d) { if (c.open) self.bc.postMessage({ k: 'to', cid: m.cid, d: d }); }, close: function () { c.open = false; } };
        self.bc.postMessage({ k: 'ok', cid: m.cid });
      } else if (m.k === 'data' && c) { if (self.o.onMessage) self.o.onMessage(c, m.d); }
      else if (m.k === 'bye' && c) { c.open = false; delete self.conns[m.cid]; if (self.o.onClose) self.o.onClose(c); }
    };
    setTimeout(function () { self.status = 'online'; if (o.onStatus) o.onStatus('online', self.code); }, 30);
  }
  LocalHost.prototype.send = function (conn, msg) { try { if (conn && conn.open) conn.send(msg); } catch (e) {} };
  LocalHost.prototype.open = function () {};
  function LocalClient(o) {
    var self = this; this.o = o; this.code = o.code; this.cid = 'L' + Math.random().toString(36).slice(2, 10); this.status = 'connecting';
    this.bc = new BroadcastChannel('cafe-local-' + this.code);
    this.bc.onmessage = function (e) {
      var m = e.data || {}; if (m.cid !== self.cid) return;
      if (m.k === 'ok') { self.status = 'online'; if (o.onStatus) o.onStatus('online'); if (o.onOpen) o.onOpen(); }
      else if (m.k === 'to') { if (o.onMessage) o.onMessage(m.d); }
    };
    if (o.onStatus) o.onStatus('connecting');
    this.hello = setInterval(function () { if (self.status !== 'online') self.bc.postMessage({ k: 'hello', cid: self.cid }); else clearInterval(self.hello); }, 400);
    this.bc.postMessage({ k: 'hello', cid: this.cid });
    this.ping = setInterval(function () { if (self.status === 'online') self.send({ t: 'ping' }); }, 4000);   // same heartbeat as the PeerJS client
    if (typeof window !== 'undefined') window.addEventListener('beforeunload', function () { if (!self.closed) self.bc.postMessage({ k: 'bye', cid: self.cid }); });
  }
  LocalClient.prototype.send = function (d) { if (this.status !== 'online') return false; this.bc.postMessage({ k: 'data', cid: this.cid, d: d }); return true; };
  LocalClient.prototype.reconnect = function () {};
  LocalClient.prototype.destroy = function () { if (this.closed) return; this.closed = true; this.status = 'closed'; clearInterval(this.ping); clearInterval(this.hello); this.bc.postMessage({ k: 'bye', cid: this.cid }); this.bc.close(); };

  root.LRNet = { Host: Host, Client: Client, makeCode: makeCode, LocalHost: LocalHost, LocalClient: LocalClient };
})(typeof window !== 'undefined' ? window : globalThis);
