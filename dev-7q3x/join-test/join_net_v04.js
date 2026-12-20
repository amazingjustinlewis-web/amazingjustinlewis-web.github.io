/* Zero to Phi - Join Test connection layer (v04)
 * New in v04 (v01/v02/v03 untouched):
 *   - Dynamic TURN credentials URL (Metered credentials API or a Cloudflare Realtime TURN Worker), fetched before any
 *     Peer / RTCPeerConnection is created. Accepts a bare array of ICE servers (Metered) or { iceServers: [...] } (Cloudflare).
 *     Google STUN is prepended, duplicates removed, result cached for the session (refresh on room reconfigure / URL change).
 *   - ICE policy: all | direct (Orbit Brawl style, no TURN) | relay (force TURN relay, iceTransportPolicy 'relay').
 *   - Better ICE diagnostics: candidate counts (host/srflx/relay), earlier exit once a relay candidate exists,
 *     iceConnectionState transitions logged for raw WebRTC and PeerJS.
 * Original v03 notes follow.
 * New in v03 (v01/v02 untouched):
 *   - Modes biased AWAY from Firebase/Firestore free-tier usage. Live game state never touches Firebase unless
 *     "firebase-relay" is chosen on purpose (or the explicit fallback checkbox is on).
 *       direct-first      (default) PeerJS + raw WebRTC DataChannel race. Firebase is used ONLY for the one-shot
 *                         offer/answer docs of the raw path (started after a short delay so PeerJS usually wins with 0 writes),
 *                         and the phone detaches Firebase as soon as any direct channel opens.
 *       peerjs-only       Zero Firebase. PeerJS cloud broker signals, WebRTC carries data.
 *       webrtc-fb-signal  Raw RTCPeerConnection; Firebase only for offer/answer (2 writes per phone), then idle.
 *       firebase-relay    Throttled Firestore relay (baseline for A/B; auto-pauses after 60 s to protect quota).
 *   - ICE policy: "all" (Google+Cloudflare STUN + OpenRelay TURN) vs "direct" (Google STUN only = what Orbit Brawl uses, no TURN).
 *   - Raw WebRTC uses two DataChannels: "ctl" (reliable, ordered: hello/welcome/reconfig) and "live"
 *     (ordered:false, maxRetransmits:0 = UDP-like). dc=reliable makes live reliable+ordered for comparison.
 *   - Per-link metrics: transport, ICE pair (host/srflx/prflx/relay + udp/tcp) from getStats, connect + direct-upgrade time,
 *     RTT live/avg/min/max/p95/jitter (echoed in the live packets themselves, so it works on every transport), rx/tx Hz,
 *     dropped / out-of-order, max gap between packets, exact Firestore read/write counters.
 * Exposes window.ZTPJoinNet4
 */
(function (root) {
  'use strict';

  const VERSION = 'v04';
  const APP = 'ztp-jt4';
  const PEER_PREFIX = 'ztp-jt4-';
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const SID_CH = 'abcdefghjkmnpqrstuvwxyz23456789';
  const makeCode = () => { let s = ''; for (let i = 0; i < 4; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return s; };
  const makeSid = () => { let s = ''; for (let i = 0; i < 4; i++) s += SID_CH[Math.floor(Math.random() * SID_CH.length)]; return s; };
  const now = () => Date.now();

  const MODES = {
    'direct-first': { id: 'direct-first', short: 'Direct-first', label: 'Direct-first: PeerJS + raw WebRTC race, Firebase only for one-shot signaling (default)' },
    'peerjs-only': { id: 'peerjs-only', short: 'PeerJS only', label: 'PeerJS only: zero Firebase' },
    'webrtc-fb-signal': { id: 'webrtc-fb-signal', short: 'WebRTC + FB signal', label: 'Raw WebRTC DataChannel, Firebase only for offer/answer' },
    'firebase-relay': { id: 'firebase-relay', short: 'Firebase relay', label: 'Firebase relay baseline (throttled, burns quota; auto-pauses after 60 s)' }
  };
  const ICE_POLICIES = {
    all: { id: 'all', label: 'All (LAN + STUN + TURN; uses your TURN URL when set, else built-in STUN/OpenRelay)' },
    direct: { id: 'direct', label: 'Direct only (LAN + Google STUN, no TURN) - same as Orbit Brawl' },
    relay: { id: 'relay', label: 'Force TURN relay only (A/B test TURN latency/stability)' }
  };
  // Orbit Brawl (dev-7q3x/minikit/kit.js LS_CONFIG) uses exactly these two Google STUN servers and no TURN.
  const GOOGLE_STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  const ICE_ALL = GOOGLE_STUN.concat([
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:openrelay.metered.ca:80' },
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
  ]);
  // ---------------------------------------------------------------- v04: dynamic TURN credentials
  const TURN = { url: '', status: 'not set', servers: null, count: 0, host: '', error: '', promise: null, fetchedAt: 0, log: null };
  const turnLogs = []; // events logged before a room object exists are replayed into its event log
  const turnListeners = [];
  function turnLog(msg) { if (TURN.log) { try { TURN.log(msg); } catch (e) {} } else { turnLogs.push(msg); if (turnLogs.length > 20) turnLogs.shift(); } }
  function turnEmit() { turnListeners.forEach((f) => { try { f(turnStatus()); } catch (e) {} }); }
  function turnStatus() { return { url: TURN.url, status: TURN.status, count: TURN.count, host: TURN.host, error: TURN.error, fetchedAt: TURN.fetchedAt, servers: TURN.servers }; }
  function hostOf(u) { try { return new URL(u).hostname; } catch (e) { return '(bad URL)'; } }
  function cleanTurnUrl(u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) return '';
    return u;
  }
  const urlList = (sv) => (Array.isArray(sv.urls) ? sv.urls : (sv.urls ? [sv.urls] : (sv.url ? [sv.url] : []))).map(String);
  function normalizeIce(json) {
    let arr = null;
    if (Array.isArray(json)) arr = json;
    else if (json && Array.isArray(json.iceServers)) arr = json.iceServers;
    else if (json && json.iceServers && typeof json.iceServers === 'object') arr = [json.iceServers];
    if (!arr) throw new Error('unexpected response shape');
    const out = [];
    arr.forEach((sv) => {
      if (typeof sv === 'string') sv = { urls: sv };
      if (!sv || typeof sv !== 'object') return;
      const urls = urlList(sv).filter((u) => /^(stun|stuns|turn|turns):/i.test(u));
      if (!urls.length) return;
      const o = { urls: urls.length === 1 ? urls[0] : urls };
      if (sv.username != null) o.username = String(sv.username);
      if (sv.credential != null) o.credential = String(sv.credential);
      out.push(o);
    });
    if (!out.length) throw new Error('no ICE servers in response');
    return out;
  }
  function withGoogleStun(list) {
    const have = {}; list.forEach((sv) => urlList(sv).forEach((u) => { have[u.toLowerCase()] = 1; }));
    const pre = GOOGLE_STUN.filter((g) => !have[g.urls.toLowerCase()]);
    const seen = {}, out = [];
    pre.concat(list).forEach((sv) => {
      const k = urlList(sv).map((u) => u.toLowerCase()).sort().join('|') + '|' + (sv.username || '');
      if (seen[k]) return; seen[k] = 1; out.push(sv);
    });
    return out;
  }
  function fetchIceServers(turnUrl, force) {
    const u = cleanTurnUrl(turnUrl);
    if (!u) {
      if (turnUrl) { TURN.url = String(turnUrl); TURN.status = 'error'; TURN.error = 'URL must start with https://'; TURN.servers = null; TURN.count = 0; turnLog('TURN URL rejected (must start with https://), using fallback ICE'); turnEmit(); }
      else { TURN.url = ''; TURN.status = 'not set'; TURN.servers = null; TURN.count = 0; TURN.error = ''; TURN.promise = null; turnEmit(); }
      return Promise.resolve(null);
    }
    if (!force && TURN.promise && TURN.url === u) return TURN.promise;
    TURN.url = u; TURN.status = 'loading'; TURN.error = ''; turnEmit();
    const host = hostOf(u);
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const to = setTimeout(() => { try { ctl && ctl.abort(); } catch (e) {} }, 4000);
    const p = fetch(u, { cache: 'no-store', signal: ctl ? ctl.signal : undefined }).then((res) => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    }).then((txt) => {
      let json; try { json = JSON.parse(txt); } catch (e) { throw new Error('response is not JSON'); }
      if (json && !Array.isArray(json) && json.error) throw new Error(String(json.error).slice(0, 80));
      return normalizeIce(json);
    }).then((list) => {
      clearTimeout(to);
      if (TURN.promise !== p) return TURN.servers;
      TURN.servers = withGoogleStun(list); TURN.count = TURN.servers.length; TURN.host = host; TURN.status = 'ready'; TURN.fetchedAt = now();
      const relays = TURN.servers.filter((sv) => urlList(sv).some((x) => /^turns?:/i.test(x))).length;
      turnLog('TURN creds loaded from ' + host + ' (' + TURN.count + ' servers, ' + relays + ' with TURN)');
      turnEmit(); return TURN.servers;
    }).catch((e) => {
      clearTimeout(to);
      if (TURN.promise !== p) return null;
      const why = (e && e.name === 'AbortError') ? 'timeout after 4 s' : ((e && e.message) || String(e));
      TURN.servers = null; TURN.count = 0; TURN.host = host; TURN.status = 'error'; TURN.error = why;
      turnLog('TURN fetch failed (' + why + '), using fallback ICE');
      turnEmit(); return null;
    });
    TURN.promise = p;
    return p;
  }
  // Resolves once TURN creds are loaded (or failed); never waits longer than 4 s.
  function iceReady(maxMs) {
    if (!TURN.promise || TURN.status !== 'loading') return Promise.resolve();
    return Promise.race([TURN.promise.then(() => {}, () => {}), new Promise((r) => setTimeout(r, maxMs || 4000))]);
  }
  function setTurnLogger(fn) { TURN.log = fn; if (fn) { const q = turnLogs.splice(0); q.forEach((m) => { try { fn(m); } catch (e) {} }); } }
  const turnActive = () => TURN.status === 'ready' && !!TURN.servers;
  const iceServers = (policy) => {
    if (policy === 'direct') return GOOGLE_STUN;
    if (turnActive()) return TURN.servers;
    return ICE_ALL;
  };
  const rtcConfig = (policy) => ({ iceServers: iceServers(policy), iceTransportPolicy: policy === 'relay' ? 'relay' : 'all' });
  const peerConfig = (policy) => ({ iceServers: iceServers(policy), iceTransportPolicy: policy === 'relay' ? 'relay' : 'all', iceCandidatePoolSize: 2 });
  const RELAY_BUDGET_MS = 60000;
  const DIRECT_ORDER = ['webrtc-dc', 'peerjs'];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r1 = (v) => (v == null || !isFinite(v) ? null : Math.round(v * 10) / 10);

  // ---------------------------------------------------------------- stat helpers
  function Rtt() { this.s = []; this.n = 0; this.live = null; this.min = null; this.max = null; this.sum = 0; this.jit = 0; this.last = null; this.lost = 0; }
  Rtt.prototype.add = function (v) {
    if (!isFinite(v) || v < 0 || v > 30000) return;
    this.n++; this.sum += v; this.live = v;
    if (this.min == null || v < this.min) this.min = v;
    if (this.max == null || v > this.max) this.max = v;
    if (this.last != null) this.jit += (Math.abs(v - this.last) - this.jit) / 16;
    this.last = v; this.s.push(v); if (this.s.length > 300) this.s.shift();
  };
  Rtt.prototype.snap = function () {
    let p95 = null;
    if (this.s.length) { const c = this.s.slice().sort((a, b) => a - b); p95 = c[Math.floor(0.95 * (c.length - 1))]; }
    return { live: r1(this.live), avg: r1(this.n ? this.sum / this.n : null), min: r1(this.min), max: r1(this.max), p95: r1(p95), jit: r1(this.n > 1 ? this.jit : null), n: this.n };
  };
  function Rx() { this.n = 0; this.last = -1; this.dropped = 0; this.ooo = 0; this.lastAt = 0; this.maxGap = 0; this.gaps = []; this.stamps = []; this.over100 = 0; this.bytes = 0; }
  Rx.prototype.add = function (seq, t, bytes) {
    this.n++; this.bytes += bytes || 0;
    if (typeof seq === 'number') {
      if (this.last < 0) this.last = seq;
      else if (seq > this.last) { this.dropped += seq - this.last - 1; this.last = seq; }
      else if (seq < this.last) { this.ooo++; if (this.dropped > 0) this.dropped--; }
    }
    if (this.lastAt) {
      const g = t - this.lastAt;
      if (g > this.maxGap) this.maxGap = g;
      if (g > 100) this.over100++;
      this.gaps.push([t, g]);
    }
    this.lastAt = t; this.stamps.push(t);
  };
  Rx.prototype.prune = function (t) {
    while (this.stamps.length && t - this.stamps[0] > 1000) this.stamps.shift();
    while (this.gaps.length && t - this.gaps[0][0] > 10000) this.gaps.shift();
  };
  Rx.prototype.hz = function (t) { this.prune(t); return this.stamps.length; };
  Rx.prototype.gap10 = function (t) {
    this.prune(t); let m = 0;
    for (let i = 0; i < this.gaps.length; i++) if (this.gaps[i][1] > m) m = this.gaps[i][1];
    if (this.lastAt && t - this.lastAt > m && this.n > 3) m = t - this.lastAt;
    return m;
  };
  Rx.prototype.snap = function (t) {
    return { n: this.n, hz: this.hz(t), dropped: this.dropped, ooo: this.ooo, maxGap: Math.round(Math.max(this.maxGap, (this.lastAt && this.n > 3) ? t - this.lastAt : 0)), gap10: Math.round(this.gap10(t)), over100: this.over100, kb: Math.round(this.bytes / 102.4) / 10 };
  };
  function TxStat() { this.n = 0; this.stamps = []; this.bytes = 0; }
  TxStat.prototype.add = function (t, bytes) { this.n++; this.bytes += bytes || 0; this.stamps.push(t); };
  TxStat.prototype.hz = function (t) { while (this.stamps.length && t - this.stamps[0] > 1000) this.stamps.shift(); return this.stamps.length; };

  const routeLabel = (lt, rt) => {
    if (!lt && !rt) return '?';
    if (lt === 'relay' || rt === 'relay') return 'TURN';
    if (lt === 'host' && rt === 'host') return 'LAN';
    return 'STUN';
  };

  // ---------------------------------------------------------------- Firebase (signaling / relay only) with exact counters
  const FB_CFG = {
    apiKey: 'AIzaSyAPNpKNKZalEYWSMdao-jMEjgVtkYqsmnU', authDomain: 'zero-to-phi.firebaseapp.com', projectId: 'zero-to-phi',
    storageBucket: 'zero-to-phi.firebasestorage.app', messagingSenderId: '550444003584', appId: '1:550444003584:web:054ad6eb8cbb26315fc3e5'
  };
  const FB_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const FB = { reads: 0, writes: 0, slow: 0, authCalls: 0, errors: 0, listeners: 0, loaded: false, wStamps: [], rStamps: [], lastWriteAt: 0, lastReadAt: 0, lastError: '' };
  function fbSnapshot() {
    const t = now();
    while (FB.wStamps.length && t - FB.wStamps[0] > 60000) FB.wStamps.shift();
    while (FB.rStamps.length && t - FB.rStamps[0] > 60000) FB.rStamps.shift();
    return { reads: FB.reads, writes: FB.writes, writesPerMin: FB.wStamps.length, readsPerMin: FB.rStamps.length, idle: FB.wStamps.length === 0, listeners: FB.listeners, authCalls: FB.authCalls, errors: FB.errors, slow: FB.slow, loaded: FB.loaded, sinceWriteMs: FB.lastWriteAt ? t - FB.lastWriteAt : null, lastError: FB.lastError };
  }
  let fbPromise = null;
  function loadFirebase() {
    if (fbPromise) return fbPromise;
    fbPromise = Promise.all([import(FB_SDK + 'firebase-app.js'), import(FB_SDK + 'firebase-auth.js'), import(FB_SDK + 'firebase-firestore.js')]).then((mods) => {
      const appMod = mods[0], authMod = mods[1], fsMod = mods[2];
      let app; try { app = appMod.getApp(); } catch (e) { app = appMod.initializeApp(FB_CFG); }
      const auth = authMod.getAuth(app), db = fsMod.getFirestore(app);
      FB.loaded = true;
      return {
        auth, db, fs: fsMod,
        ensureUser: () => (auth.currentUser ? Promise.resolve(auth.currentUser) : (FB.authCalls++, authMod.signInAnonymously(auth).then((c) => c.user)))
      };
    }).catch((err) => { fbPromise = null; throw err; });
    return fbPromise;
  }
  // Every Firestore write in this file goes through fbSend (counted).
  function fbSend(api, code, from, to, body) {
    FB.writes++; FB.wStamps.push(now()); FB.lastWriteAt = now();
    const d = JSON.stringify(Object.assign({ _app: APP }, body));
    // Firestore never rejects on "quota exceeded", it just retries with backoff - so flag writes that stay pending.
    const slow = setTimeout(() => { FB.slow++; FB.lastError = 'write still pending after 5 s (quota exceeded or offline?)'; }, 5000);
    return api.fs.addDoc(api.fs.collection(api.db, 'relays', code, 'm'), { from: from, to: to, d: d, uid: api.auth.currentUser.uid, ts: api.fs.serverTimestamp() })
      .then((x) => { clearTimeout(slow); return x; })
      .catch((err) => { clearTimeout(slow); FB.errors++; FB.lastError = (err && err.code) || String(err); throw err; });
  }
  // Every Firestore read goes through fbListen (counted: one read per server-delivered doc, minimum 1 for the first snapshot).
  // The query is bounded by ts so stale docs from older sessions that reused the room code are never read.
  function fbListen(api, code, filter, onBody, onErr, toCid) {
    const seen = {}; let first = true, done = false;
    // Phones listen only for docs addressed to them (to == cid), so they never pay reads for other phones' docs.
    // The host has to see every phone's docs, so it uses a ts bound to skip stale docs of older sessions with the same code.
    const coll = api.fs.collection(api.db, 'relays', code, 'm');
    const q = toCid ? api.fs.query(coll, api.fs.where('to', '==', toCid)) : api.fs.query(coll, api.fs.where('ts', '>=', api.fs.Timestamp.fromMillis(now() - 300000)));
    FB.listeners++;
    const unsub = api.fs.onSnapshot(q, (snap) => {
      let real = 0;
      snap.docChanges().forEach((ch) => {
        if (ch.type !== 'added' || seen[ch.doc.id]) return;
        seen[ch.doc.id] = 1;
        if (!ch.doc.metadata.hasPendingWrites) { FB.reads++; FB.rStamps.push(now()); FB.lastReadAt = now(); real++; }
        const m = ch.doc.data() || {};
        let body = null; try { body = JSON.parse(m.d); } catch (e) { return; }
        if (!body || body._app !== APP) return;
        if (!filter(m, body)) return;
        onBody(body, m);
      });
      if (first) { first = false; if (!real) { FB.reads++; FB.rStamps.push(now()); } }
    }, (err) => { FB.errors++; FB.lastError = (err && err.code) || String(err); if (onErr) onErr(err); });
    return () => { if (!done) { done = true; FB.listeners = Math.max(0, FB.listeners - 1); try { unsub(); } catch (e) {} } };
  }

  // ---------------------------------------------------------------- WebRTC helpers
  function candType(c) {
    if (!c) return null;
    if (c.type) return c.type;
    const m = / typ (\w+)/.exec(c.candidate || '');
    return m ? m[1] : null;
  }
  // v04: default 4000 ms; resolve early on gathering complete, or after 1800 ms if a relay candidate is already gathered.
  // Counts gathered candidate types and reports them through log(msg).
  // Start counting candidates as soon as the pc exists (gathering starts at setLocalDescription, before waitIce is called).
  function trackIce(pc) {
    if (!pc || pc.__ztpIceCnt) return pc;
    const cnt = pc.__ztpIceCnt = { host: 0, srflx: 0, prflx: 0, relay: 0 };
    try { pc.addEventListener('icecandidate', (e) => { if (!e || !e.candidate || !e.candidate.candidate) return; const ty = candType(e.candidate); if (ty && cnt[ty] != null) cnt[ty]++; }); } catch (e) {}
    return pc;
  }
  function waitIce(pc, ms, log) {
    ms = ms || 4000;
    trackIce(pc);
    return new Promise((res) => {
      const cnt = pc.__ztpIceCnt;
      let done = false, t = null, tEarly = null;
      const fin = (why) => {
        if (done) return; done = true;
        clearTimeout(t); clearTimeout(tEarly);
        try { pc.removeEventListener('icegatheringstatechange', chk); } catch (e) {}
        if (log) { try { log('ICE gathered: host=' + cnt.host + ' srflx=' + cnt.srflx + ' relay=' + cnt.relay + (cnt.prflx ? ' prflx=' + cnt.prflx : '') + ' (' + why + ')'); } catch (e) {} }
        res(cnt);
      };
      const chk = () => { if (pc.iceGatheringState === 'complete') fin('complete'); };
      if (pc.iceGatheringState === 'complete') { fin('already complete'); return; }
      pc.addEventListener('icegatheringstatechange', chk);
      t = setTimeout(() => fin('timeout ' + ms + ' ms'), ms);
      tEarly = setTimeout(() => { if (cnt.relay > 0) fin('relay candidate ready after 1800 ms'); }, 1800);
    });
  }
  function watchIceState(pc, label, log) {
    if (!pc || pc.__ztpIceWatch) return;
    pc.__ztpIceWatch = true;
    const show = () => { const st = pc.iceConnectionState; if (st && st !== 'new') log('ice', label + ': iceConnectionState ' + st); };
    try { pc.addEventListener('iceconnectionstatechange', show); } catch (e) {}
  }
  function readIce(pc) {
    if (!pc || typeof pc.getStats !== 'function') return Promise.resolve(null);
    return pc.getStats().then((stats) => {
      const byId = {}, pairs = []; let selId = null;
      stats.forEach((r) => {
        byId[r.id] = r;
        if (r.type === 'transport' && r.selectedCandidatePairId) selId = r.selectedCandidatePairId;
        if (r.type === 'candidate-pair') pairs.push(r);
      });
      let pair = selId ? byId[selId] : null;
      if (!pair) pair = pairs.filter((p) => p.selected)[0] || pairs.filter((p) => p.nominated && p.state === 'succeeded')[0] || pairs.filter((p) => p.state === 'succeeded')[0] || null;
      if (!pair) return null;
      const l = byId[pair.localCandidateId] || {}, r = byId[pair.remoteCandidateId] || {};
      return { localType: l.candidateType || null, remoteType: r.candidateType || null, protocol: l.protocol || r.protocol || null, relayProtocol: l.relayProtocol || null,
        route: routeLabel(l.candidateType, r.candidateType), pairRtt: pair.currentRoundTripTime != null ? r1(pair.currentRoundTripTime * 1000) : null };
    }).catch(() => null);
  }
  const parse = (d) => { if (typeof d !== 'string') return d && typeof d === 'object' && !(d instanceof ArrayBuffer) ? d : null; try { return JSON.parse(d); } catch (e) { return null; } };
  const strLen = (d) => (typeof d === 'string' ? d.length : 0);

  function shortUa() {
    const ua = navigator.userAgent || '';
    let b = 'Browser', os = '';
    if (/Edg\//.test(ua)) b = 'Edge'; else if (/SamsungBrowser/.test(ua)) b = 'Samsung'; else if (/Firefox\//.test(ua)) b = 'Firefox'; else if (/Chrome\//.test(ua)) b = 'Chrome'; else if (/Safari\//.test(ua)) b = 'Safari';
    if (/Android/.test(ua)) os = 'Android'; else if (/iPhone|iPad/.test(ua)) os = 'iOS'; else if (/Windows/.test(ua)) os = 'Windows'; else if (/Mac OS/.test(ua)) os = 'macOS'; else if (/Linux/.test(ua)) os = 'Linux';
    const c = navigator.connection || {};
    return b + '/' + os + (c.effectiveType ? ' ' + c.effectiveType : '');
  }

  // ================================================================ HOST (screen)
  function createHost(o) {
    const code = String(o.code).toUpperCase(), sid = o.sid, mode = o.mode, ice = o.ice, dc = o.dc, fbFallback = !!o.fb;
    const turnUrl = o.turnUrl != null ? o.turnUrl : turnUrlFromPage();
    if (turnUrl && !(TURN.promise && TURN.url === cleanTurnUrl(turnUrl))) fetchIceServers(turnUrl);
    const relayHz = o.relayHz || 4;
    const usesPeer = mode === 'direct-first' || mode === 'peerjs-only';
    const usesRaw = mode === 'direct-first' || mode === 'webrtc-fb-signal';
    const usesRelay = mode === 'firebase-relay' || fbFallback;
    const needFb = usesRaw || usesRelay;
    const H = { code, sid, mode, ice, dc, fb: fbFallback, relayHz, liveHz: mode === 'firebase-relay' ? relayHz : (o.hz || 30), phones: {}, events: [], errors: [], broker: { peerjs: usesPeer ? 'connecting' : 'off', firebase: needFb ? 'connecting' : 'off' },
      t0: now(), status: 'starting', fbDetached: false, relay: { startedAt: 0, paused: false, pausedCount: 0 } };
    let destroyed = false, peer = null, fbApi = null, fbUnsub = null, tickIv = null;
    const rawLinks = {}; // cid -> link
    const pendingPeer = []; // peerjs links not yet bound to a cid
    const ev = (k, msg) => { H.events.push({ t: now() - H.t0, k, msg }); if (H.events.length > 80) H.events.shift(); emit(); };
    const err = (k, msg) => { H.errors.push({ t: now() - H.t0, k, msg: String(msg) }); if (H.errors.length > 30) H.errors.shift(); ev('error', k + ': ' + msg); };
    setTurnLogger((m) => ev('turn', m));
    function emit() { if (o.onChange && !destroyed) { try { o.onChange(); } catch (e) {} } }
    function setStatus(s) { H.status = s; emit(); }

    function phone(cid) {
      let P = H.phones[cid];
      if (!P) {
        P = H.phones[cid] = { cid, name: cid.slice(0, 5), links: {}, active: null, activeSince: 0, firstAt: now(), helloAt: 0, ua: '', rtt: new Rtt(), rx: new Rx(), tx: new TxStat(), txSeq: 0, lastPt: null, lastSe: null, lastSeen: 0, rep: null, repAt: 0, upgradedAt: 0, switches: 0, welcomed: false, ice: null };
      }
      return P;
    }
    const openLinks = (P) => Object.keys(P.links).filter((k) => P.links[k].open);
    function chooseActive(P) {
      const open = openLinks(P);
      const cur = P.active && P.links[P.active] && P.links[P.active].open ? P.active : null;
      if (cur && DIRECT_ORDER.indexOf(cur) >= 0) return;
      const direct = open.filter((k) => DIRECT_ORDER.indexOf(k) >= 0).sort((a, b) => P.links[a].openedAt - P.links[b].openedAt);
      let next = direct[0] || (open.indexOf('firebase-relay') >= 0 ? 'firebase-relay' : null);
      if (next !== P.active) {
        const prev = P.active; P.active = next; P.activeSince = now(); if (prev) P.switches++;
        if (next && DIRECT_ORDER.indexOf(next) >= 0 && prev === 'firebase-relay') P.upgradedAt = now();
        ev('link', P.name + ': active transport ' + (prev || 'none') + ' -> ' + (next || 'none'));
        if (next && DIRECT_ORDER.indexOf(next) >= 0) {
          const win = P.links[next];
          setTimeout(() => { // drop the losing links shortly after a direct link wins
            if (destroyed || P.active !== next) return;
            Object.keys(P.links).forEach((k) => { if (k !== next) closeLink(P, k, 'loser'); });
          }, 3000);
        }
      }
    }
    function closeLink(P, name, why) {
      const l = P.links[name]; if (!l) return;
      l.open = false; delete P.links[name];
      try { if (l.close) l.close(); } catch (e) {}
      ev('link', P.name + ': ' + name + ' closed (' + why + ')');
      if (P.active === name) { P.active = null; chooseActive(P); }
      if (o.onPhoneChange) o.onPhoneChange(P);
      emit();
    }
    function linkUp(P, link) {
      link.openedAt = now(); link.open = true; P.everUp = true;
      const old = P.links[link.name]; if (old && old !== link) { try { old.close && old.close(); } catch (e) {} }
      P.links[link.name] = link;
      ev('link', P.name + ': ' + link.name + ' open');
      chooseActive(P);
      if (o.onPhoneChange) o.onPhoneChange(P);
      emit();
    }
    function activeLink(P) { return P.active ? P.links[P.active] : null; }
    function sendRaw(P, obj, live, linkName) {
      const l = linkName ? P.links[linkName] : activeLink(P);
      if (!l || !l.open) return false;
      const ok = l.send(obj, live);
      return ok;
    }
    function handle(P, msg, link, len) {
      const t = now();
      P.lastSeen = t;
      if (!msg || !msg.t) return;
      if (msg.t === 'hello') {
        P.helloAt = P.helloAt || t; P.name = String(msg.name || P.name).slice(0, 14); P.ua = msg.ua || '';
        P.welcomed = true;
        link.send({ t: 'welcome', cid: P.cid, mode, ice, dc, sid, liveHz: H.liveHz, active: P.active, v: 4 }, false);
        if (o.onHello) o.onHello(P, msg);
        emit();
      } else if (msg.t === 'in') {
        if (link.name !== P.active && P.active && P.links[P.active] && P.links[P.active].open && DIRECT_ORDER.indexOf(link.name) < 0) { /* stray relay packet while direct is active: ignore */ return; }
        P.rx.add(msg.seq, t, len);
        P.lastPt = { t: msg.ts, at: t };
        if (msg.se && msg.se.t !== P.lastSe) { P.lastSe = msg.se.t; P.rtt.add(t - msg.se.t - (msg.se.d || 0)); }
        if (msg.rep) { P.rep = msg.rep; P.repAt = t; }
        if (o.onInput) o.onInput(P, msg);
      } else if (msg.t === 'bye') {
        closeLink(P, link.name, 'phone left');
      }
    }

    // ---- PeerJS
    function startPeer() {
      if (typeof root.Peer !== 'function') { err('peerjs', 'PeerJS library did not load'); H.broker.peerjs = 'error'; return; }
      const id = PEER_PREFIX + code + '-' + sid;
      peer = new root.Peer(id, { debug: 1, config: peerConfig(ice) });
      ev('ice', 'PeerJS host ICE policy ' + ice + (ice === 'relay' ? ' (relay only)' : '') + ', ' + iceServers(ice).length + ' ICE servers' + (turnActive() && ice !== 'direct' ? ' from ' + TURN.host : ''));
      peer.on('open', () => { H.broker.peerjs = 'ready'; ev('peerjs', 'PeerJS host registered as ' + id); if (H.status === 'starting') setStatus('online'); });
      peer.on('error', (e) => { H.broker.peerjs = 'error'; err('peerjs', (e && e.type) || e); emit(); });
      peer.on('disconnected', () => { H.broker.peerjs = 'reconnecting'; if (!destroyed) try { peer.reconnect(); } catch (e) {} emit(); });
      peer.on('connection', (conn) => {
        const link = { name: 'peerjs', open: false, conn, cid: null, send: (obj) => { try { if (conn.open) { conn.send(obj); return true; } } catch (e) {} return false; }, close: () => { try { conn.close(); } catch (e) {} } };
        conn.on('open', () => { link.pc = conn.peerConnection; link.openedAt = now(); link.open = true; watchIceState(link.pc, 'peerjs ' + (link.cid ? phone(link.cid).name : (conn.peer || '')), ev); });
        conn.on('data', (d) => {
          const msg = parse(d); if (!msg) return;
          if (!link.cid) { if (msg.t === 'hello' && msg.cid) { link.cid = String(msg.cid); const P = phone(link.cid); P.name = String(msg.name || P.name).slice(0, 14); linkUp(P, link); } else return; }
          handle(phone(link.cid), msg, link, JSON.stringify(msg).length);
        });
        conn.on('close', () => { if (link.cid) { const P = phone(link.cid); if (P.links.peerjs === link) closeLink(P, 'peerjs', 'closed'); } });
        conn.on('error', (e) => { err('peerjs-conn', (e && e.type) || e); });
      });
    }

    // ---- raw WebRTC answered from Firebase offer docs
    function onOffer(body) {
      const cid = String(body.cid); const P = phone(cid);
      const prev = rawLinks[cid];
      if (prev && prev.oid === body.oid) return;
      if (prev) try { prev.close(); } catch (e) {}
      if (body.name) P.name = String(body.name).slice(0, 14);
      ev('webrtc', P.name + ': offer received via Firebase (1 read)');
      let pc;
      try { pc = trackIce(new RTCPeerConnection(rtcConfig(ice))); } catch (e) { err('webrtc', 'RTCPeerConnection failed: ' + e); return; }
      watchIceState(pc, 'webrtc ' + P.name, ev);
      const link = { name: 'webrtc-dc', open: false, pc, cid, oid: body.oid, chCtl: null, chLive: null,
        send: (obj, live) => { const ch = (live && link.chLive && link.chLive.readyState === 'open') ? link.chLive : link.chCtl; try { if (ch && ch.readyState === 'open') { ch.send(JSON.stringify(obj)); return true; } } catch (e) {} return false; },
        close: () => { try { pc.close(); } catch (e) {} } };
      rawLinks[cid] = link;
      const check = () => { if (!link.open && link.chCtl && link.chCtl.readyState === 'open' && rawLinks[cid] === link) linkUp(P, link); };
      pc.ondatachannel = (e) => {
        const ch = e.channel;
        if (ch.label === 'ctl') link.chCtl = ch; else if (ch.label === 'live') link.chLive = ch;
        ch.onopen = check; ch.onclose = () => { if (ch === link.chCtl && P.links['webrtc-dc'] === link) closeLink(P, 'webrtc-dc', 'datachannel closed'); };
        ch.onmessage = (m) => { const msg = parse(m.data); if (msg) handle(P, msg, link, strLen(m.data)); };
        check();
      };
      pc.oniceconnectionstatechange = () => { if ((pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') && P.links['webrtc-dc'] === link) closeLink(P, 'webrtc-dc', 'ice ' + pc.iceConnectionState); };
      iceReady().then(() => {
        if (destroyed || rawLinks[cid] !== link) return null;
        return pc.setRemoteDescription({ type: 'offer', sdp: body.sdp }).then(() => pc.createAnswer()).then((a) => pc.setLocalDescription(a)).then(() => waitIce(pc, 4000, (m) => ev('ice', P.name + ': answer ' + m)));
      }).then(() => {
        if (destroyed || rawLinks[cid] !== link || !pc.localDescription) return;
        return fbSend(fbApi, code, 'H', cid, { sid, k: 'answer', oid: body.oid, sdp: pc.localDescription.sdp }).then(() => ev('webrtc', P.name + ': answer written (1 write)'));
      }).catch((e) => err('webrtc-answer', (e && e.message) || e));
    }

    // ---- Firebase relay (only for firebase-relay mode or explicit fallback)
    function relayLink(P) {
      const cid = P.cid;
      const l = { name: 'firebase-relay', open: true, send: (obj, live) => {
        if (!fbApi || destroyed) return false;
        if (obj.t !== 'rresume') { if (H.relay.paused) return false; }
        fbSend(fbApi, code, 'H', cid, { sid, k: 'r', m: obj }).catch(() => {});
        return true;
      }, close: () => {} };
      return l;
    }
    function onRelayDoc(body) {
      const cid = String(body.cid); const P = phone(cid);
      if (body.name) P.name = String(body.name).slice(0, 14);
      if (!P.links['firebase-relay']) {
        if (!H.relay.startedAt) { H.relay.startedAt = now(); }
        linkUp(P, relayLink(P));
      }
      if (body.name) P.name = String(body.name).slice(0, 14);
      handle(P, body.m, P.links['firebase-relay'], JSON.stringify(body.m || {}).length);
    }
    H.resumeRelay = () => {
      H.relay.paused = false; H.relay.startedAt = now();
      Object.keys(H.phones).forEach((cid) => { const P = H.phones[cid]; if (P.links['firebase-relay']) P.links['firebase-relay'].send({ t: 'rresume' }, false); });
      ev('relay', 'Relay resumed for another 60 s');
    };

    function startFirebase() {
      loadFirebase().then((api) => api.ensureUser().then(() => api)).then((api) => {
        if (destroyed) return;
        fbApi = api; H.broker.firebase = 'ready';
        attachFb();
        ev('firebase', 'Firebase signaling listener attached (idle listeners cost nothing)');
        if (H.status === 'starting') setStatus('online');
      }).catch((e) => { H.broker.firebase = 'error'; err('firebase', (e && e.code) || (e && e.message) || e); });
    }
    function attachFb() {
      if (fbUnsub || !fbApi) return;
      H.fbDetached = false;
      fbUnsub = fbListen(fbApi, code, (m, b) => b.sid === sid && m.to === 'H', (body) => {
        if (body.k === 'offer' && usesRaw) iceReady().then(() => { if (!destroyed) onOffer(body); });
        else if (body.k === 'r' && usesRelay) onRelayDoc(body);
      }, (e) => { H.broker.firebase = 'error'; err('firebase-listen', (e && e.code) || e); });
      H.broker.firebase = 'ready'; emit();
    }
    H.detachFirebase = () => { if (fbUnsub) { fbUnsub(); fbUnsub = null; } H.fbDetached = true; H.broker.firebase = 'detached'; ev('firebase', 'Firebase listener detached by user'); };
    H.attachFirebase = () => { if (!fbApi) return; attachFb(); ev('firebase', 'Firebase listener re-attached'); };

    // ---- housekeeping
    let lastIce = 0;
    tickIv = setInterval(() => {
      if (destroyed) return;
      const t = now();
      if (H.relay.startedAt && !H.relay.paused && t - H.relay.startedAt > RELAY_BUDGET_MS) { H.relay.paused = true; H.relay.pausedCount++; ev('relay', 'Relay auto-paused after 60 s (quota guard). Tap Resume to continue.'); }
      if (t - lastIce >= 2000) {
        lastIce = t;
        Object.keys(H.phones).forEach((cid) => {
          const P = H.phones[cid];
          Object.keys(P.links).forEach((k) => { const l = P.links[k]; if (l.pc) readIce(l.pc).then((i) => { if (i) { l.ice = i; if (P.active === k) P.ice = i; } }); });
          if (P.active && P.links[P.active] && !P.links[P.active].pc) P.ice = { localType: null, remoteType: null, protocol: P.active === 'firebase-relay' ? 'https' : null, route: P.active === 'firebase-relay' ? 'CLOUD' : '?' };
          if (P.active && P.lastSeen && t - P.lastSeen > 12000) closeLink(P, P.active, 'silent for 12 s');
        });
      }
      emit();
    }, 1000);

    // v04: wait for TURN credentials (max 4 s) before creating the Peer so it gets the custom ICE servers.
    if (usesPeer) iceReady().then(() => { if (!destroyed) startPeer(); });
    if (needFb) startFirebase(); else setTimeout(() => { if (H.status === 'starting' && !usesPeer) setStatus('online'); }, 50);

    // ---- public API
    H.sendState = (cid, obj) => {
      const P = H.phones[cid]; if (!P || !P.active) return false;
      const t = now();
      const pkt = Object.assign({ t: 'st', seq: ++P.txSeq, ts: t, pe: P.lastPt ? { t: P.lastPt.t, d: t - P.lastPt.at } : null }, obj);
      const ok = sendRaw(P, pkt, true);
      if (ok) P.tx.add(t, 0);
      return ok;
    };
    H.sendCtl = (cid, obj) => { const P = H.phones[cid]; return P ? sendRaw(P, obj, false) : false; };
    H.broadcastCtl = (obj) => { Object.keys(H.phones).forEach((cid) => H.sendCtl(cid, obj)); };
    H.activeCount = () => Object.keys(H.phones).filter((cid) => H.phones[cid].active).length;
    H.snapshot = () => {
      const t = now();
      return {
        turn: turnBrief(), code, sid, mode, ice, dc, fbFallback, liveHz: H.liveHz, status: H.status, broker: H.broker, fbDetached: H.fbDetached, relay: H.relay, upMs: t - H.t0, fb: fbSnapshot(),
        phones: Object.keys(H.phones).map((cid) => {
          const P = H.phones[cid];
          const links = Object.keys(P.links).filter((k) => P.links[k].open);
          return { cid, name: P.name, ua: P.ua, transport: P.active || (P.everUp ? 'disconnected' : 'connecting'), links, ice: P.ice, rtt: P.rtt.snap(), rx: P.rx.snap(t), txHz: P.tx.hz(t), txN: P.tx.n, switches: P.switches, lastSeenMs: P.lastSeen ? t - P.lastSeen : null, rep: P.rep, repAgeMs: P.repAt ? t - P.repAt : null, welcomed: P.welcomed };
        }),
        events: H.events.slice(-40), errors: H.errors.slice(-10)
      };
    };
    H.destroy = () => {
      if (destroyed) return; destroyed = true; clearInterval(tickIv);
      Object.keys(H.phones).forEach((cid) => { const P = H.phones[cid]; Object.keys(P.links).forEach((k) => { try { P.links[k].close && P.links[k].close(); } catch (e) {} }); });
      if (fbUnsub) { fbUnsub(); fbUnsub = null; }
      try { if (peer) peer.destroy(); } catch (e) {}
    };
    return H;
  }
  function turnBrief() { return { status: TURN.status, host: TURN.host, count: TURN.count, error: TURN.error }; }
  function turnUrlFromPage() {
    let q = ''; try { q = new URLSearchParams(location.search).get('turn') || ''; } catch (e) {}
    if (q) return q;
    try { return localStorage.getItem('ztpjt4_turn_url') || ''; } catch (e) { return ''; }
  }

  // ================================================================ CLIENT (phone)
  function createClient(o) {
    const code = String(o.code).toUpperCase(), sid = o.sid, mode = o.mode, ice = o.ice, dc = o.dc, fbFallback = !!o.fb, cid = o.cid, name = o.name;
    const fbDelay = o.fbDelay != null ? o.fbDelay : 1500;
    const C = { code, sid, mode, ice, dc, cid, name, status: 'connecting', links: {}, active: null, t0: now(), connectMs: null, directMs: null, welcomeMs: null, rtt: new Rtt(), rx: new Rx(), tx: new TxStat(), txSeq: 0, lastSt: null, lastSe: null, events: [], errors: [], fps: 0, welcomed: false, ice: null, attempt: 0, fbDetached: false, relay: { startedAt: 0, paused: false }, switches: 0, brokerFb: 'off' };
    let destroyed = false, peer = null, fbApi = null, fbUnsub = null, rawPc = null, rawTimer = null, relayTimer = null, helloIv = null, watchIv = null, attemptAt = now(), welcomedAt = 0;
    const ev = (k, msg) => { C.events.push({ t: now() - C.t0, k, msg }); if (C.events.length > 60) C.events.shift(); emit(); };
    const err = (k, msg) => { C.errors.push({ t: now() - C.t0, k, msg: String(msg) }); if (C.errors.length > 20) C.errors.shift(); ev('error', k + ': ' + msg); };
    setTurnLogger((m) => ev('turn', m));
    function emit() { if (o.onChange && !destroyed) { try { o.onChange(); } catch (e) {} } }
    const openNames = () => Object.keys(C.links).filter((k) => C.links[k].open);

    function setActive() {
      const open = openNames();
      const cur = C.active && C.links[C.active] && C.links[C.active].open ? C.active : null;
      if (cur && DIRECT_ORDER.indexOf(cur) >= 0) return;
      const direct = open.filter((k) => DIRECT_ORDER.indexOf(k) >= 0).sort((a, b) => C.links[a].openedAt - C.links[b].openedAt);
      const next = direct[0] || (open.indexOf('firebase-relay') >= 0 ? 'firebase-relay' : null);
      if (next !== C.active) {
        const prev = C.active; C.active = next; if (prev) C.switches++;
        C.status = next ? 'online' : 'connecting';
        ev('link', 'active transport ' + (prev || 'none') + ' -> ' + (next || 'none'));
        if (next && DIRECT_ORDER.indexOf(next) >= 0) {
          clearTimeout(rawTimer); clearTimeout(relayTimer);
          detachFirebase('direct channel open');
          setTimeout(() => { if (destroyed || C.active !== next) return; Object.keys(C.links).forEach((k) => { if (k !== next) dropLink(k, 'loser'); }); closeUnused(next); }, 3000);
        }
        if (o.onTransport) o.onTransport(next);
      }
    }
    function closeUnused(winner) {
      if (winner === 'peerjs' && rawPc) { try { rawPc.close(); } catch (e) {} rawPc = null; }
      if (winner === 'webrtc-dc' && peer) { try { peer.destroy(); } catch (e) {} peer = null; }
    }
    function detachFirebase(why) {
      if (fbUnsub) { fbUnsub(); fbUnsub = null; C.fbDetached = true; C.brokerFb = 'detached'; ev('firebase', 'Firebase detached (' + why + '); session total writes=' + FB.writes + ' reads=' + FB.reads); }
    }
    function dropLink(name, why) {
      const l = C.links[name]; if (!l) return;
      l.open = false; delete C.links[name];
      try { l.close && l.close(); } catch (e) {}
      ev('link', name + ' closed (' + why + ')');
      if (C.active === name) { C.active = null; C.status = 'reconnecting'; setActive(); if (!C.active) { attemptAt = now(); C.welcomed = false; } }
      emit();
    }
    function linkUp(link) {
      link.openedAt = now(); link.open = true;
      C.links[link.name] = link;
      const ms = now() - C.t0;
      if (C.connectMs == null) C.connectMs = ms;
      if (DIRECT_ORDER.indexOf(link.name) >= 0 && C.directMs == null) C.directMs = ms;
      ev('link', link.name + ' open after ' + ms + ' ms');
      setActive();
      sendHello();
      emit();
    }
    function activeLink() { return C.active ? C.links[C.active] : null; }
    function hello() { return { t: 'hello', cid, name, ua: shortUa(), mode, ice, dc, v: 4 }; }
    function sendHello() {
      const l = activeLink() || C.links[openNames()[0]] || C.links['firebase-relay']; if (!l) return;
      l.send(hello(), false);
    }
    helloIv = setInterval(() => {
      if (destroyed || C.welcomed) return;
      const l = activeLink() || C.links[openNames()[0]] || C.links['firebase-relay'];
      if (l && l.name === 'firebase-relay') { if (C.relayHelloTries >= 5 || now() - (C.lastHelloAt || 0) < 2500) return; C.relayHelloTries = (C.relayHelloTries || 0) + 1; }
      C.lastHelloAt = now(); sendHello();
    }, 800);

    function onData(link, raw) {
      const msg = parse(raw); if (!msg || !msg.t) return;
      const t = now();
      if (msg.t === 'st') {
        C.rx.add(msg.seq, t, strLen(raw) || 0);
        C.lastSt = { ts: msg.ts, at: t };
        if (msg.pe && msg.pe.t !== C.lastSe) { C.lastSe = msg.pe.t; C.rtt.add(t - msg.pe.t - (msg.pe.d || 0)); }
        if (o.onState) o.onState(msg, t);
      } else if (msg.t === 'welcome') {
        if (!C.welcomed) { C.welcomed = true; welcomedAt = t; C.welcomeMs = t - C.t0; ev('hello', 'welcome after ' + C.welcomeMs + ' ms'); }
        if (o.onWelcome) o.onWelcome(msg);
      } else if (msg.t === 'reconfig') {
        if (o.onReconfig) o.onReconfig(msg);
      } else if (msg.t === 'rresume') {
        C.relay.paused = false; C.relay.startedAt = now(); ev('relay', 'host resumed relay');
      } else if (o.onOther) o.onOther(msg);
    }

    // ---- PeerJS
    function startPeer() {
      if (typeof root.Peer !== 'function') { err('peerjs', 'PeerJS library did not load'); return; }
      ev('peerjs', 'connecting via PeerJS cloud broker');
      try { peer = new root.Peer({ debug: 1, config: peerConfig(ice) }); } catch (e) { err('peerjs', e); return; }
      const myPeer = peer;
      myPeer.on('open', () => {
        if (destroyed || peer !== myPeer) return;
        const conn = myPeer.connect(PEER_PREFIX + code + '-' + sid, { reliable: dc === 'reliable', serialization: 'json', label: 'ztp' });
        const link = { name: 'peerjs', open: false, conn, send: (obj) => { try { if (conn.open) { conn.send(obj); return true; } } catch (e) {} return false; }, close: () => { try { conn.close(); } catch (e) {} } };
        const to = setTimeout(() => { if (!link.open && !destroyed && peer === myPeer) { ev('peerjs', 'host not found yet, retrying'); try { conn.close(); } catch (e) {} setTimeout(() => { if (!destroyed && !C.links.peerjs && peer === myPeer && myPeer.open) { try { myPeer.destroy(); } catch (e) {} peer = null; startPeer(); } }, 800); } }, 8000);
        conn.on('open', () => { clearTimeout(to); link.pc = conn.peerConnection; watchIceState(link.pc, 'peerjs', ev); linkUp(link); });
        conn.on('data', (d) => onData(link, d));
        conn.on('close', () => dropLink('peerjs', 'closed'));
        conn.on('error', (e) => err('peerjs-conn', (e && e.type) || e));
      });
      myPeer.on('error', (e) => {
        const ty = (e && e.type) || String(e); err('peerjs', ty);
        if (ty === 'peer-unavailable' && !destroyed && !C.links.peerjs) setTimeout(() => { if (!destroyed && !C.links.peerjs) { try { myPeer.destroy(); } catch (x) {} if (peer === myPeer) { peer = null; startPeer(); } } }, 1500);
      });
      myPeer.on('disconnected', () => { if (!destroyed && !myPeer.destroyed) try { myPeer.reconnect(); } catch (e) {} });
    }

    // ---- raw WebRTC, Firebase only for offer/answer
    function startRaw() {
      if (destroyed || C.links['webrtc-dc'] || rawPc) return;
      if (mode === 'direct-first' && C.active && DIRECT_ORDER.indexOf(C.active) >= 0) return; // PeerJS already won: no Firebase at all
      ev('webrtc', 'starting raw WebRTC DataChannel (Firebase signaling, 1 write + 1 read expected)');
      C.brokerFb = 'connecting';
      loadFirebase().then((api) => api.ensureUser().then(() => api)).then((api) => {
        if (destroyed || C.links['webrtc-dc'] || (C.active && DIRECT_ORDER.indexOf(C.active) >= 0 && mode === 'direct-first')) return;
        fbApi = api;
        const oid = makeSid() + makeSid();
        let pc;
        try { pc = rawPc = trackIce(new RTCPeerConnection(rtcConfig(ice))); } catch (e) { err('webrtc', 'RTCPeerConnection failed: ' + e); return; }
        watchIceState(pc, 'webrtc', ev);
        const chCtl = pc.createDataChannel('ctl', { ordered: true });
        const chLive = pc.createDataChannel('live', dc === 'reliable' ? { ordered: true } : { ordered: false, maxRetransmits: 0 });
        const link = { name: 'webrtc-dc', open: false, pc,
          send: (obj, live) => { const ch = (live && chLive.readyState === 'open') ? chLive : chCtl; try { if (ch.readyState === 'open') { ch.send(JSON.stringify(obj)); return true; } } catch (e) {} return false; },
          close: () => { try { pc.close(); } catch (e) {} } };
        chCtl.onopen = () => { if (!link.open && rawPc === pc) linkUp(link); };
        chCtl.onclose = () => dropLink('webrtc-dc', 'datachannel closed');
        chCtl.onmessage = (m) => onData(link, m.data);
        chLive.onmessage = (m) => onData(link, m.data);
        pc.oniceconnectionstatechange = () => { if (pc.iceConnectionState === 'failed') { err('webrtc', 'ICE failed'); dropLink('webrtc-dc', 'ice failed'); } };
        fbUnsub = fbListen(api, code, (m, b) => b.sid === sid && m.to === cid && b.k === 'answer' && b.oid === oid, (body) => {
          ev('webrtc', 'answer received via Firebase (1 read)');
          pc.setRemoteDescription({ type: 'answer', sdp: body.sdp }).catch((e) => err('webrtc-answer', e));
        }, (e) => err('firebase-listen', (e && e.code) || e), cid);
        C.brokerFb = 'signaling';
        pc.createOffer().then((off) => pc.setLocalDescription(off)).then(() => waitIce(pc, 4000, (m) => ev('ice', 'offer ' + m))).then(() => {
          if (destroyed || rawPc !== pc) return;
          return fbSend(api, code, cid, 'H', { sid, k: 'offer', cid, oid, name, sdp: pc.localDescription.sdp });
        }).then(() => ev('webrtc', 'offer written (1 write)')).catch((e) => err('webrtc-offer', (e && e.message) || e));
      }).catch((e) => err('firebase', (e && e.code) || (e && e.message) || e));
    }

    // ---- Firebase relay
    function startRelay() {
      if (destroyed || C.links['firebase-relay'] || C.relayStarted) return;
      C.relayStarted = true;
      ev('relay', 'starting Firebase relay (live packets are Firestore writes, ' + (o.relayHz || 4) + ' Hz)');
      loadFirebase().then((api) => api.ensureUser().then(() => api)).then((api) => {
        if (destroyed) return;
        fbApi = api; C.brokerFb = 'relay';
        const link = { name: 'firebase-relay', open: false, send: (obj, live) => {
          if (!fbApi || destroyed) return false;
          if (obj.t === 'st' || obj.t === 'in') { /* live */ }
          if (C.relay.paused && obj.t !== 'hello') return false;
          fbSend(fbApi, code, cid, 'H', { sid, k: 'r', cid, name, m: obj }).catch(() => {});
          return true;
        }, close: () => {} };
        C.links['firebase-relay'] = link; // can send hello before it is "open"
        let up = false;
        const unsub = fbListen(api, code, (m, b) => b.sid === sid && m.to === cid && b.k === 'r', (body) => {
          if (!up) { up = true; C.relay.startedAt = now(); linkUp(link); }
          onData(link, body.m);
        }, (e) => err('firebase-listen', (e && e.code) || e), cid);
        const prevUnsub = fbUnsub; fbUnsub = () => { unsub(); if (prevUnsub) prevUnsub(); };
        link.send(hello(), false);
        C.lastHelloAt = now();
      }).catch((e) => { C.relayStarted = false; err('firebase', (e && e.code) || (e && e.message) || e); });
    }

    function startAll() {
      attemptAt = now(); C.attempt++;
      // v04: wait for TURN credentials (max 4 s) before creating Peer / RTCPeerConnection.
      if (TURN.status === 'loading') { const a = C.attempt; iceReady().then(() => { if (!destroyed && C.attempt === a) startTransports(); }); return; }
      startTransports();
    }
    function startTransports() {
      if (mode === 'peerjs-only') startPeer();
      else if (mode === 'webrtc-fb-signal') startRaw();
      else if (mode === 'firebase-relay') startRelay();
      else {
        startPeer();
        rawTimer = setTimeout(startRaw, fbDelay);
        if (fbFallback) relayTimer = setTimeout(() => { if (!C.active || DIRECT_ORDER.indexOf(C.active) < 0) startRelay(); }, 8000 + fbDelay);
      }
    }
    function restartAll(why) {
      ev('retry', 'restarting connection attempt (' + why + ')');
      clearTimeout(rawTimer); clearTimeout(relayTimer);
      try { if (peer) peer.destroy(); } catch (e) {} peer = null;
      try { if (rawPc) rawPc.close(); } catch (e) {} rawPc = null;
      if (fbUnsub) { fbUnsub(); fbUnsub = null; }
      Object.keys(C.links).forEach((k) => { try { C.links[k].close && C.links[k].close(); } catch (e) {} delete C.links[k]; });
      C.active = null; C.relayStarted = false; C.welcomed = false; C.status = 'connecting';
      startAll();
    }
    watchIv = setInterval(() => {
      if (destroyed) return;
      const t = now();
      if (!C.active && t - attemptAt > 14000) restartAll('no link after 14 s');
      if (C.active && !C.welcomed && t - (C.links[C.active].openedAt || t) > 15000) restartAll('no welcome');
      if (C.active && C.lastSt && t - C.lastSt.at > 10000 && C.welcomed) { dropLink(C.active, 'no state for 10 s'); }
      if (C.relay.startedAt && !C.relay.paused && t - C.relay.startedAt > RELAY_BUDGET_MS) { C.relay.paused = true; ev('relay', 'relay auto-paused after 60 s (quota guard)'); }
      if (!C.fastIce || t - C.fastIce > 2000) {
        C.fastIce = t;
        Object.keys(C.links).forEach((k) => { const l = C.links[k]; if (l.pc) readIce(l.pc).then((i) => { if (i) { l.ice = i; if (C.active === k) C.ice = i; } }); });
        if (C.active === 'firebase-relay') C.ice = { route: 'CLOUD', protocol: 'https', localType: null, remoteType: null };
      }
      emit();
    }, 1000);
    // TURN URL: explicit option, else ?turn= in the page URL, else the saved one. Kicks off the fetch before transports start.
    const turnUrl = o.turnUrl != null ? o.turnUrl : turnUrlFromPage();
    if (turnUrl && !(TURN.promise && TURN.url === cleanTurnUrl(turnUrl))) fetchIceServers(turnUrl);
    startAll();

    // ---- public API
    C.sendLive = (obj) => {
      const l = activeLink(); if (!l || !l.open) return false;
      const t = now();
      const pkt = Object.assign({ t: 'in', seq: ++C.txSeq, ts: t, se: C.lastSt ? { t: C.lastSt.ts, d: t - C.lastSt.at } : null }, obj);
      if (t - (C.lastRep || 0) >= 1000) { C.lastRep = t; pkt.rep = C.report(); }
      const ok = l.send(pkt, true);
      if (ok) C.tx.add(t, 0);
      return ok;
    };
    C.sendCtl = (obj) => { const l = activeLink(); return l ? l.send(obj, false) : false; };
    C.report = () => {
      const t = now(), rx = C.rx.snap(t), rt = C.rtt.snap(), ic = C.ice || {};
      return { tr: C.active || C.status, route: ic.route || null, lt: ic.localType || null, rtT: ic.remoteType || null, pr: ic.protocol || null, cms: C.connectMs, dms: C.directMs, wms: C.welcomeMs, rtt: rt, rx: rx, txHz: C.tx.hz(t), fps: C.fps, fb: { w: FB.writes, r: FB.reads, wpm: fbSnapshot().writesPerMin }, sw: C.switches };
    };
    C.snapshot = () => {
      const t = now();
      return { turn: turnBrief(), code, sid, mode, ice, dc, status: C.active ? 'online' : C.status, transport: C.active || C.status, iceInfo: C.ice, connectMs: C.connectMs, directMs: C.directMs, welcomeMs: C.welcomeMs, rtt: C.rtt.snap(), rx: C.rx.snap(t), txHz: C.tx.hz(t), fps: C.fps, fb: fbSnapshot(), fbDetached: C.fbDetached, relay: C.relay, attempt: C.attempt, switches: C.switches, events: C.events.slice(-40), errors: C.errors.slice(-10), links: openNames() };
    };
    C.destroy = () => {
      if (destroyed) return;
      try { const l = activeLink(); if (l) l.send({ t: 'bye' }, false); } catch (e) {}
      destroyed = true; clearInterval(helloIv); clearInterval(watchIv); clearTimeout(rawTimer); clearTimeout(relayTimer);
      Object.keys(C.links).forEach((k) => { try { C.links[k].close && C.links[k].close(); } catch (e) {} });
      if (fbUnsub) { fbUnsub(); fbUnsub = null; }
      try { if (peer) peer.destroy(); } catch (e) {}
      try { if (rawPc) rawPc.close(); } catch (e) {}
    };
    return C;
  }

  root.ZTPJoinNet4 = { VERSION, MODES, ICE_POLICIES, GOOGLE_STUN, ICE_ALL, makeCode, makeSid, createHost, createClient, fbSnapshot, Rtt, Rx, routeLabel, shortUa, RELAY_BUDGET_MS,
    fetchIceServers, iceReady, turnStatus, cleanTurnUrl, normalizeIce, withGoogleStun, waitIce, onTurnChange: (f) => turnListeners.push(f), refreshTurn: () => (TURN.url ? fetchIceServers(TURN.url, true) : Promise.resolve(null)) };
})(typeof window !== 'undefined' ? window : globalThis);
