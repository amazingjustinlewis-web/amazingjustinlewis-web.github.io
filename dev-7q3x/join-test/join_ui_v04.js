/* Zero to Phi - Join Test UI (v04): screen panel (+ TURN URL input/badge), phone HUD/joystick, metrics report. Uses ZTPJoinNet4 + ZTPArena3.
 * v04: TURN URL (?turn= or Screen input, saved in localStorage ztpjt4_turn_url, passed to phones in the QR/link),
 *      phone Copy Metrics / Leave buttons are static so the 250 ms HUD refresh no longer wipes 'Copied!' or drops taps. */
(function (root) {
  'use strict';
  const Net = root.ZTPJoinNet4, Arena = root.ZTPArena3;
  const $ = (id) => document.getElementById(id);
  const Q = new URLSearchParams(location.search);
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const now = () => Date.now();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const f = (v, u) => (v == null || !isFinite(v) ? '-' : (Math.round(v * 10) / 10) + (u || ''));
  const f0 = (v, u) => (v == null || !isFinite(v) ? '-' : Math.round(v) + (u || ''));

  const DEFAULTS = { mode: 'direct-first', ice: 'all', dc: 'unreliable', fb: false, hz: 30 };
  function readCfg() {
    const m = Q.get('mode'), i = Q.get('ice'), d = Q.get('dc'), hz = parseInt(Q.get('hz'), 10);
    return {
      mode: Net.MODES[m] ? m : DEFAULTS.mode, ice: Net.ICE_POLICIES[i] ? i : DEFAULTS.ice, dc: d === 'reliable' ? 'reliable' : DEFAULTS.dc,
      fb: Q.get('fb') === '1', hz: hz >= 5 && hz <= 60 ? hz : DEFAULTS.hz
    };
  }
  let cfg = readCfg();
  const TURN_LS = 'ztpjt4_turn_url';
  function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  // ?turn= wins; otherwise the URL saved in this browser.
  let turnUrl = (Q.get('turn') || '').trim() || lsGet(TURN_LS);
  if (Q.get('turn')) lsSet(TURN_LS, turnUrl);
  function turnParam() { return turnUrl ? '&turn=' + encodeURIComponent(turnUrl) : ''; }
  function turnText(t) {
    if (!t || t.status === 'not set') return ['TURN not set', ''];
    if (t.status === 'loading') return ['TURN loading...', 'warn'];
    if (t.status === 'ready') return ['TURN ready (' + t.count + ' servers)', 'ok'];
    return ['TURN error: ' + (t.error || 'failed') + ' (fallback ICE)', 'err'];
  }
  let role = null, host = null, client = null, sim = null, view = null, interp = null;
  let renderPending = false, lastHostSnap = null;
  let fps = 0, frames = 0, fpsAt = performance.now(), txCount = 0, txHz = 0, txAt = performance.now();

  function pageUrl() { return location.origin + location.pathname; }
  function phoneUrl(code) {
    return pageUrl() + '?role=phone&room=' + encodeURIComponent(code) + '&mode=' + cfg.mode + '&ice=' + cfg.ice + '&dc=' + cfg.dc + '&fb=' + (cfg.fb ? 1 : 0) + turnParam();
  }
  function screenUrl(code) { return pageUrl() + '?role=screen&room=' + code + '&mode=' + cfg.mode + '&ice=' + cfg.ice + '&dc=' + cfg.dc + '&fb=' + (cfg.fb ? 1 : 0) + (cfg.hz !== 30 ? '&hz=' + cfg.hz : ''); }
  function qrSvg(url) {
    if (typeof root.qrcode !== 'function') return '<div style="color:#000;font-size:10px">QR lib missing</div>';
    const q = root.qrcode(0, 'M'); q.addData(url); q.make();
    return q.createSvgTag({ cellSize: 4, margin: 1, scalable: true });
  }
  function copyText(txt, btn, fallbackBox) {
    const ok = () => { if (btn) { const o = btn.dataset.label || btn.textContent; btn.dataset.label = o; btn.textContent = 'Copied!'; setTimeout(() => { btn.textContent = o; }, 1500); } };
    const fb = () => {
      try {
        const ta = fallbackBox || document.createElement('textarea'); ta.value = txt;
        if (!fallbackBox) { ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); }
        else ta.classList.remove('hidden');
        ta.focus(); ta.select(); const done = document.execCommand && document.execCommand('copy');
        if (!fallbackBox) document.body.removeChild(ta);
        if (done) ok();
      } catch (e) {}
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok).catch(fb); else fb();
  }
  function pillT(t) { const c = t === 'webrtc-dc' ? 'ok' : t === 'peerjs' ? 'info' : (t === 'disconnected' ? 'err' : 'warn'); return '<span class="pill ' + c + '">' + esc(t) + '</span>'; }
  function routeText(ice) {
    if (!ice || !ice.route) return '-';
    return ice.route + (ice.protocol ? ' ' + ice.protocol : '') + (ice.localType ? ' (' + ice.localType + '/' + (ice.remoteType || '?') + ')' : '');
  }
  function pillR(ice) {
    if (!ice || !ice.route) return '<span class="pill">route -</span>';
    const c = ice.route === 'LAN' ? 'ok' : ice.route === 'STUN' ? 'info' : 'warn';
    return '<span class="pill ' + c + '">' + esc(ice.route) + (ice.protocol ? ' ' + esc(ice.protocol) : '') + '</span>';
  }

  // ================================================================ SCREEN
  function startScreen() {
    role = 'screen'; document.body.dataset.role = 'screen';
    $('phoneUI').classList.add('hidden'); $('panel').classList.remove('hidden');
    $('btnRoleScreen').classList.add('active'); $('btnRolePhone').classList.remove('active');
    sim = Arena.createSim();
    view = Arena.createView($('arena'), { orbit: true, maxDpr: 2 });
    view.setRoster(sim.roster()); let rv = sim.rosterVer;
    const mSel = $('selMode'), iSel = $('selIce'), dSel = $('selDc');
    Object.keys(Net.MODES).forEach((k) => { const o = document.createElement('option'); o.value = k; o.textContent = Net.MODES[k].label; mSel.appendChild(o); });
    Object.keys(Net.ICE_POLICIES).forEach((k) => { const o = document.createElement('option'); o.value = k; o.textContent = Net.ICE_POLICIES[k].label; iSel.appendChild(o); });
    [['unreliable', 'Unreliable, unordered (UDP-like: maxRetransmits 0)'], ['reliable', 'Reliable, ordered']].forEach((p) => { const o = document.createElement('option'); o.value = p[0]; o.textContent = p[1]; dSel.appendChild(o); });
    mSel.value = cfg.mode; iSel.value = cfg.ice; dSel.value = cfg.dc; $('chkFb').checked = cfg.fb;
    const onCfg = () => { cfg.mode = mSel.value; cfg.ice = iSel.value; cfg.dc = dSel.value; cfg.fb = $('chkFb').checked; reconfigureHost(Net.makeCode(), true); };
    mSel.onchange = iSel.onchange = dSel.onchange = $('chkFb').onchange = onCfg;
    $('chkOrbit').onchange = () => { view.orbit = $('chkOrbit').checked; if (view.resize) view.resize(); };
    $('btnNewRoom').onclick = () => reconfigureHost(Net.makeCode(), true);
    const shiftView = () => { const open = !$('panel').classList.contains('collapsed') && innerWidth > 900; if (view.setShift) view.setShift(open ? 185 : 0); };
    $('btnCollapse').onclick = (e) => { e.stopPropagation(); $('panel').classList.toggle('collapsed'); $('btnCollapse').textContent = $('panel').classList.contains('collapsed') ? 'Show' : 'Hide'; shiftView(); };
    $('panelHead').onclick = () => { if ($('panel').classList.contains('collapsed')) $('btnCollapse').click(); };
    $('btnCopyUrl').onclick = () => copyText($('joinUrl').textContent, $('btnCopyUrl'));
    $('btnCopyMetrics').onclick = () => copyText(buildScreenReport(), $('btnCopyMetrics'), $('copyFallback'));
    $('btnFbToggle').onclick = () => { if (!host) return; const s = host.snapshot(); if (s.fbDetached) host.attachFirebase(); else host.detachFirebase(); scheduleRender(); };
    $('btnResume').onclick = () => { if (host) host.resumeRelay(); scheduleRender(); };
    // v04 TURN URL box
    const tIn = $('inTurn'); tIn.value = turnUrl;
    const applyTurn = (u) => {
      u = String(u || '').trim();
      if (u && !/^https?:\/\//i.test(u)) { $('turnBadge').textContent = 'TURN error: URL must start with https://'; $('turnBadge').className = 'pill err'; return; }
      turnUrl = u; tIn.value = u; lsSet(TURN_LS, u);
      Net.fetchIceServers(u, true).then(() => { updateTurnBadge(); if (host) reconfigureHost(host.code, true); });
      updateTurnBadge();
    };
    $('btnTurnApply').onclick = () => applyTurn(tIn.value);
    $('btnTurnClear').onclick = () => applyTurn('');
    tIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyTurn(tIn.value); } });
    Net.onTurnChange(() => { updateTurnBadge(); if (host) { refreshLinks(); scheduleRender(); } });
    root.addEventListener('resize', () => { view.resize(); shiftView(); });
    shiftView();
    if (Math.min(innerWidth, innerHeight) < 640) { $('panel').classList.add('collapsed'); $('btnCollapse').textContent = 'Show'; }

    let code = (Q.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (code.length < 3) code = Net.makeCode();
    if (turnUrl) Net.fetchIceServers(turnUrl);
    updateTurnBadge();
    launchHost(code);

    // sim + state broadcast run on a timer (independent of render fps); rAF only draws
    let simLast = performance.now(), simAcc = 0, txAcc = 0;
    setInterval(() => {
      const t = performance.now(); const dt = Math.min(0.25, (t - simLast) / 1000); simLast = t; simAcc += dt;
      let n = 0; while (simAcc >= 1 / 60 && n < 15) { sim.step(1 / 60); simAcc -= 1 / 60; n++; }
      if (host) { txAcc += dt; const per = 1 / host.liveHz; if (txAcc >= per) { txAcc = txAcc > 3 * per ? 0 : txAcc - per; broadcast(sim.snapshot()); } }
      if (t - txAt >= 1000) { txHz = txCount; txCount = 0; txAt = t; }
    }, 8);
    function frame(t) {
      requestAnimationFrame(frame);
      if (sim.rosterVer !== rv) { rv = sim.rosterVer; view.setRoster(sim.roster()); }
      view.render(sim.snapshot(), t);
      frames++; if (t - fpsAt >= 1000) { fps = Math.round(frames * 1000 / (t - fpsAt)); frames = 0; fpsAt = t; }
    }
    requestAnimationFrame(frame);
    setInterval(() => { // drop balls of phones that went silent
      const t = now();
      sim.balls.forEach((b) => { if (b.kind !== 'p') return; const P = host && host.phones[b.cid]; if (!P || (P.lastSeen && t - P.lastSeen > 25000) || (!P.lastSeen && t - P.firstAt > 25000)) sim.removePlayer(b.cid); });
    }, 2000);
    setInterval(() => { if (!$('panel').classList.contains('collapsed')) renderPanel(); }, 500);
    setInterval(() => { if (!$('panel').classList.contains('collapsed')) return; $('headSub').textContent = headText(); }, 1000);
  }
  function headText() {
    if (!host) return '';
    const s = host.snapshot(); const n = s.phones.filter((p) => p.transport && p.transport !== 'disconnected' && p.transport !== 'connecting').length;
    return Net.MODES[s.mode].short + ' | ' + n + ' phone' + (n === 1 ? '' : 's') + ' | FB w' + s.fb.writes + (s.fb.idle ? ' idle' : '');
  }
  function updateTurnBadge() {
    const b = $('turnBadge'); if (!b) return;
    const t = turnText(Net.turnStatus()); b.textContent = t[0]; b.className = 'pill' + (t[1] ? ' ' + t[1] : '');
  }
  function refreshLinks() {
    if (!host) return;
    const url = phoneUrl(host.code);
    if ($('joinUrl').textContent !== url) { $('qrBox').innerHTML = qrSvg(url); $('joinUrl').textContent = url; $('btnOpenPhone').href = url; }
  }
  function launchHost(code) {
    if (host) { host.destroy(); host = null; }
    host = Net.createHost({
      code, sid: code.toLowerCase(), mode: cfg.mode, ice: cfg.ice, dc: cfg.dc, fb: cfg.fb, hz: cfg.hz, relayHz: 4, turnUrl: turnUrl,
      onChange: scheduleRender,
      onHello: (P) => { sim.addPlayer(P.cid, P.name); P.burst = 10; },
      onInput: (P, m) => { sim.setInput(P.cid, +m.x || 0, +m.y || 0, m.b | 0); }
    });
    $('roomCode').textContent = code;
    const url = phoneUrl(code);
    $('qrBox').innerHTML = qrSvg(url); $('joinUrl').textContent = url; $('btnOpenPhone').href = url;
    try { history.replaceState(null, '', screenUrl(code)); } catch (e) {}
    $('btnFbToggle').classList.toggle('hidden', cfg.mode === 'peerjs-only');
    scheduleRender();
  }
  function reconfigureHost(newCode) {
    // Bring the new room up first, then retire the old one after the reconfig message has left, so phones that
    // follow the message find the new host already registered.
    const old = host;
    if (old) old.broadcastCtl({ t: 'reconfig', code: newCode, mode: cfg.mode, ice: cfg.ice, dc: cfg.dc, fb: cfg.fb, turn: turnUrl, turnSet: 1 });
    if (turnUrl) Net.refreshTurn(); // room reconfigure refreshes TURN credentials
    host = null;
    launchHost(newCode);
    if (old) setTimeout(() => old.destroy(), 1500);
  }
  function broadcast(snap) {
    const ph = host.phones, relay = host.mode === 'firebase-relay' || host.liveHz <= 8;
    Object.keys(ph).forEach((cid) => {
      const P = ph[cid]; if (!P.active) return;
      const pk = { tk: Math.round(sim.t * 1000), b: snap, rv: sim.rosterVer };
      if (relay || P.burst > 0 || P.txSeq % 15 === 0) { pk.ro = sim.roster(); if (P.burst > 0) P.burst--; }
      if (host.sendState(cid, pk)) txCount++;
    });
  }
  function scheduleRender() { if (renderPending || role !== 'screen') return; renderPending = true; setTimeout(() => { renderPending = false; if (role === 'screen' && !$('panel').classList.contains('collapsed')) renderPanel(); }, 120); }

  function kv(rows) { return '<div class="kv mono">' + rows.map((r) => '<b>' + r[0] + '</b><span>' + r[1] + '</span>').join('') + '</div>'; }
  function renderPanel() {
    if (!host) return;
    const s = lastHostSnap = host.snapshot();
    const fb = s.fb;
    $('headSub').textContent = headText();
    const fbPill = fb.idle ? '<span class="pill ok">Firebase idle: 0 writes/min</span>' : '<span class="pill ' + (fb.writesPerMin > 60 ? 'err' : 'warn') + '">Firebase ' + fb.writesPerMin + ' writes/min</span>';
    let phoneFb = 0, phoneFbR = 0; s.phones.forEach((p) => { if (p.rep && p.rep.fb) { phoneFb += p.rep.fb.w || 0; phoneFbR += p.rep.fb.r || 0; } });
    $('summary').innerHTML = '<div class="row" style="margin-bottom:6px">' + fbPill + '<span class="pill ' + (s.fbDetached ? 'ok' : 'info') + '">listener ' + (s.fbDetached ? 'detached' : (s.broker.firebase === 'off' ? 'not used' : s.broker.firebase)) + '</span><span class="pill info">PeerJS ' + esc(s.broker.peerjs) + '</span></div>' +
      kv([
        ['Mode', esc(Net.MODES[s.mode].short) + ' | ICE ' + s.ice + ' | live ' + s.dc + (s.fbFallback ? ' | FB fallback ON' : '')],
        ['TURN', esc(turnText(s.turn)[0]) + (s.turn && s.turn.host ? ' from ' + esc(s.turn.host) : '') + (s.ice === 'direct' ? ' (not used: direct policy)' : '')],
        ['Firestore (screen page)', 'reads ' + fb.reads + ' | writes ' + fb.writes + ' | reads/min ' + fb.readsPerMin + ' | auth ' + fb.authCalls + (fb.errors ? ' | errors ' + fb.errors : '') + (fb.slow ? ' | slow writes ' + fb.slow : '')],
        ['Firestore (phones)', 'reads ' + phoneFbR + ' | writes ' + phoneFb + ' (self-reported)'],
        ['Session total', 'reads ' + (fb.reads + phoneFbR) + ' | writes ' + (fb.writes + phoneFb)],
        ['Screen', fps + ' fps | state tx ' + txHz + '/s total | target ' + s.liveHz + ' Hz/phone | up ' + Math.round(s.upMs / 1000) + ' s']
      ]) + (fb.lastError ? '<div class="pill err" style="margin-top:4px">last FB error: ' + esc(fb.lastError) + '</div>' : '');
    $('btnFbToggle').textContent = s.fbDetached ? 'Re-attach Firebase' : 'Detach Firebase';
    const rl = s.relay; const showRes = rl.paused; $('btnResume').classList.toggle('hidden', !showRes);
    if (!s.phones.length) $('phones').innerHTML = '<div class="empty">No phones yet. Scan the QR code or open the phone link. The grey bumper balls are already rolling.</div>';
    else $('phones').innerHTML = s.phones.map(phoneCard).join('');
    const evs = s.events.slice(-14).map((e) => '+' + (e.t / 1000).toFixed(1) + 's ' + e.k + ': ' + e.msg).join('\n');
    const errs = s.errors.length ? '\nERRORS:\n' + s.errors.map((e) => '+' + (e.t / 1000).toFixed(1) + 's ' + e.k + ': ' + e.msg).join('\n') : '';
    $('events').textContent = evs + errs;
  }
  function phoneCard(p) {
    const b = sim && sim.player(p.cid); const col = b ? Arena.COLORS[b.ci % 8] : '#3aa8ff'; const r = p.rep || {};
    const rr = r.rtt || {}, rrx = r.rx || {};
    return '<div class="box phone-card" style="border-left-color:' + col + ';margin-bottom:6px"><h4>' + esc(p.name) + ' ' + pillT(p.transport) + ' ' + pillR(p.ice) + '<span class="pill">' + esc(p.ua || '') + '</span></h4>' +
      kv([
        ['connect', f0(r.cms, ' ms') + ' | direct ' + f0(r.dms, ' ms') + ' | welcome ' + f0(r.wms, ' ms') + ' | switches ' + p.switches],
        ['links', esc(p.links.join(', ') || 'none') + (p.ice && p.ice.pairRtt != null ? ' | ICE pair rtt ' + f(p.ice.pairRtt, ' ms') : '')],
        ['RTT (screen)', 'live ' + f(p.rtt.live) + ' avg ' + f(p.rtt.avg) + ' min ' + f(p.rtt.min) + ' max ' + f(p.rtt.max) + ' p95 ' + f(p.rtt.p95) + ' jit ' + f(p.rtt.jit) + ' ms'],
        ['RTT (phone)', 'live ' + f(rr.live) + ' avg ' + f(rr.avg) + ' max ' + f(rr.max) + ' p95 ' + f(rr.p95) + ' jit ' + f(rr.jit) + ' ms'],
        ['input in', p.rx.hz + ' Hz | drop ' + p.rx.dropped + ' ooo ' + p.rx.ooo + ' | max gap ' + p.rx.gap10 + ' ms (10 s) / ' + p.rx.maxGap + ' (all) | &gt;100 ms: ' + p.rx.over100],
        ['state out', p.txHz + ' Hz sent | phone got ' + f0(rrx.hz) + ' Hz | drop ' + f0(rrx.dropped) + ' ooo ' + f0(rrx.ooo) + ' | max gap ' + f0(rrx.gap10) + ' ms (10 s) / ' + f0(rrx.maxGap) + ' (all) | &gt;100 ms: ' + f0(rrx.over100)],
        ['phone fps', f0(r.fps) + (r.fb ? ' | phone FB w' + r.fb.w + ' r' + r.fb.r + ' (' + r.fb.wpm + '/min)' : '')]
      ]) + '</div>';
  }
  function buildScreenReport() {
    const s = host ? host.snapshot() : null; if (!s) return 'no session';
    const L = [];
    L.push('ZTP Join Test v04 report ' + new Date().toLocaleString() + ' (' + (Intl.DateTimeFormat().resolvedOptions().timeZone || 'local') + ')');
    L.push('SCREEN ' + Net.shortUa() + ' | room ' + s.code + ' | mode ' + s.mode + ' | ICE ' + s.ice + ' | live channel ' + s.dc + ' | fallback ' + (s.fbFallback ? 'ON' : 'off') + ' | ' + s.liveHz + ' Hz | up ' + Math.round(s.upMs / 1000) + ' s | render ' + fps + ' fps');
    const fb = s.fb; let pw = 0, pr = 0; s.phones.forEach((p) => { if (p.rep && p.rep.fb) { pw += p.rep.fb.w; pr += p.rep.fb.r; } });
    L.push('TURN: ' + turnText(s.turn)[0] + (s.turn && s.turn.host ? ' from ' + s.turn.host : '') + (s.ice === 'direct' ? ' (not used: direct policy)' : ''));
    L.push('FIREBASE screen: reads ' + fb.reads + ', writes ' + fb.writes + ', writes/min ' + fb.writesPerMin + ', ' + (fb.idle ? 'IDLE (0 writes/min)' : 'ACTIVE') + ', listener ' + (s.fbDetached ? 'detached' : s.broker.firebase) + ' | phones: reads ' + pr + ', writes ' + pw + ' | total writes ' + (fb.writes + pw) + ' reads ' + (fb.reads + pr) + (fb.lastError ? ' | LAST ERROR: ' + fb.lastError : ''));
    if (s.relay.startedAt) L.push('RELAY paused=' + s.relay.paused + ' (auto-pauses after 60 s)');
    s.phones.forEach((p, i) => {
      const r = p.rep || {}, rr = r.rtt || {}, rrx = r.rx || {};
      L.push('PHONE ' + (i + 1) + ' "' + p.name + '" ' + (p.ua || ''));
      L.push('  transport ' + p.transport + ' | route ' + routeText(p.ice) + ' | connect ' + f0(r.cms) + ' ms | direct ' + f0(r.dms) + ' ms | switches ' + p.switches);
      L.push('  RTT screen-measured live ' + f(p.rtt.live) + ' avg ' + f(p.rtt.avg) + ' min ' + f(p.rtt.min) + ' max ' + f(p.rtt.max) + ' p95 ' + f(p.rtt.p95) + ' jitter ' + f(p.rtt.jit) + ' ms | phone-measured live ' + f(rr.live) + ' avg ' + f(rr.avg) + ' max ' + f(rr.max) + ' p95 ' + f(rr.p95) + ' jitter ' + f(rr.jit));
      L.push('  phone->screen: ' + p.rx.hz + ' Hz, dropped ' + p.rx.dropped + ', ooo ' + p.rx.ooo + ', max gap ' + p.rx.gap10 + ' ms (10 s) / ' + p.rx.maxGap + ' ms (all), >100ms x' + p.rx.over100);
      L.push('  screen->phone: sent ' + p.txHz + ' Hz, phone received ' + f0(rrx.hz) + ' Hz, dropped ' + f0(rrx.dropped) + ', ooo ' + f0(rrx.ooo) + ', max gap ' + f0(rrx.gap10) + ' ms (10 s) / ' + f0(rrx.maxGap) + ' ms (all), >100ms x' + f0(rrx.over100) + ' | phone fps ' + f0(r.fps));
    });
    if (!s.phones.length) L.push('(no phones joined)');
    const ev = s.events.slice(-8).map((e) => '+' + (e.t / 1000).toFixed(1) + 's ' + e.msg); L.push('EVENTS: ' + ev.join(' ; '));
    if (s.errors.length) L.push('ERRORS: ' + s.errors.map((e) => e.k + ': ' + e.msg).join(' ; '));
    return L.join('\n');
  }

  // ================================================================ PHONE
  const stick = { x: 0, y: 0, active: false, id: null, ox: 0, oy: 0 };
  let boostN = 0, txIv = null, selfCid = null, myName = '', detailsOpen = false, liveHz = 30, rosterMy = -1;
  function getCid() { let c = null; try { c = sessionStorage.getItem('ztpjt4_cid'); } catch (e) {} if (!c) { c = 'c' + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('ztpjt4_cid', c); } catch (e) {} } return c; }
  function startPhone() {
    role = 'phone'; document.body.dataset.role = 'phone';
    $('phoneUI').classList.remove('hidden'); $('panel').classList.add('hidden');
    $('btnRolePhone').classList.add('active'); $('btnRoleScreen').classList.remove('active');
    selfCid = getCid();
    let nm = ''; try { nm = localStorage.getItem('ztpjt4_name') || ''; } catch (e) {}
    myName = (Q.get('name') || nm || ('Ph' + Math.floor(10 + Math.random() * 90))).slice(0, 12);
    $('inName').value = myName;
    const iM = $('inMode'); Object.keys(Net.MODES).forEach((k) => { const o = document.createElement('option'); o.value = k; o.textContent = Net.MODES[k].short; iM.appendChild(o); }); iM.value = cfg.mode;
    view = Arena.createView($('arena'), { orbit: false, maxDpr: 1.6 });
    interp = Arena.createInterp();
    root.addEventListener('resize', () => view.resize());
    setupControls();
    $('btnJoin').onclick = () => {
      const c = $('inRoom').value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); if (c.length < 3) return;
      myName = ($('inName').value || myName).slice(0, 12); try { localStorage.setItem('ztpjt4_name', myName); } catch (e) {}
      cfg.mode = $('inMode').value; joinRoom(c);
    };
    $('hud').onclick = () => { detailsOpen = !detailsOpen; $('hudDetails').classList.toggle('hidden', !detailsOpen); renderHud(true); };
    // v04: static buttons (never re-rendered), so taps land and 'Copied!' stays visible for 1.5 s.
    $('btnPhoneCopy').onclick = (e) => { e.stopPropagation(); copyPhoneReport(); };
    $('btnPhoneLeave').onclick = (e) => { e.stopPropagation(); leaveRoom(); };
    if (turnUrl) Net.fetchIceServers(turnUrl);
    const code = (Q.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (code.length >= 3) joinRoom(code); else { $('joinForm').classList.remove('hidden'); $('phoneMsg').classList.add('hidden'); }
    // render loop
    function frame(t) {
      requestAnimationFrame(frame);
      const balls = interp.sample(now());
      view.render(balls, t);
      frames++; if (t - fpsAt >= 1000) { fps = Math.round(frames * 1000 / (t - fpsAt)); frames = 0; fpsAt = t; if (client) client.fps = fps; }
    }
    requestAnimationFrame(frame);
    setInterval(() => renderHud(false), 250);
  }
  function joinRoom(code) {
    $('joinForm').classList.add('hidden');
    $('hud').classList.remove('hidden'); $('touch').classList.remove('hidden'); $('btnBoost').classList.remove('hidden');
    setMsg('Connecting to room ' + code + '...');
    try { history.replaceState(null, '', pageUrl() + '?role=phone&room=' + code + '&mode=' + cfg.mode + '&ice=' + cfg.ice + '&dc=' + cfg.dc + '&fb=' + (cfg.fb ? 1 : 0) + turnParam()); } catch (e) {}
    if (client) { client.destroy(); client = null; }
    interp = Arena.createInterp();
    client = Net.createClient({
      code, sid: code.toLowerCase(), mode: cfg.mode, ice: cfg.ice, dc: cfg.dc, fb: cfg.fb, cid: selfCid, name: myName, relayHz: 4, turnUrl: turnUrl,
      onChange: () => {},
      onWelcome: (m) => { setMsg(null); liveHz = m.liveHz || 30; interp.delay = clamp(2200 / liveHz, 100, 600); startTx(); },
      onState: (m, t) => {
        interp.push(m.ts, m.b, t);
        if (m.ro) { view.setRoster(m.ro); const me = m.ro.filter((e) => e[4] === selfCid)[0]; if (me && me[0] !== rosterMy) { rosterMy = me[0]; view.setSelf(me[0]); view.setRoster(m.ro); } }
      },
      onReconfig: (m) => {
        cfg.mode = m.mode; cfg.ice = m.ice; cfg.dc = m.dc; cfg.fb = !!m.fb; setMsg('Host changed mode to ' + m.mode + '. Rejoining...');
        if (m.turnSet) { const nt = String(m.turn || ''); if (nt !== turnUrl) { turnUrl = nt; lsSet(TURN_LS, nt); Net.fetchIceServers(nt, true); } else if (nt) Net.refreshTurn(); }
        if (txIv) { clearInterval(txIv); txIv = null; }
        setTimeout(() => joinRoom(m.code), 300);
      },
      onTransport: (tr) => { if (!tr && client && client.welcomed) setMsg('Reconnecting...'); }
    });
    if (client) { client.welcomed = false; }
  }
  function leaveRoom() {
    if (txIv) { clearInterval(txIv); txIv = null; }
    if (client) { client.destroy(); client = null; }
    $('hud').classList.add('hidden'); $('hudDetails').classList.add('hidden'); $('touch').classList.add('hidden'); $('btnBoost').classList.add('hidden'); setMsg(null);
    $('joinForm').classList.remove('hidden'); detailsOpen = false;
    $('phoneCopyFallback').classList.add('hidden'); $('phoneCopyNote').classList.add('hidden');
  }
  function copyPhoneReport() {
    const txt = buildPhoneReport(), btn = $('btnPhoneCopy'), ta = $('phoneCopyFallback');
    const flash = () => { btn.textContent = 'Copied!'; clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = 'Copy Metrics'; }, 1500); };
    const fallback = () => {
      let done = false;
      try {
        ta.value = txt; ta.classList.remove('hidden');
        ta.focus(); ta.select(); try { ta.setSelectionRange(0, txt.length); } catch (e) {}
        done = !!(document.execCommand && document.execCommand('copy'));
      } catch (e) { done = false; }
      if (done) { ta.classList.add('hidden'); $('phoneCopyNote').classList.add('hidden'); flash(); }
      else { $('phoneCopyNote').classList.remove('hidden'); btn.textContent = 'Select + copy below'; clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = 'Copy Metrics'; }, 2500); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext !== false) navigator.clipboard.writeText(txt).then(flash).catch(fallback);
    else fallback();
  }
  function setMsg(t) { const el = $('phoneMsg'); if (!t) { el.classList.add('hidden'); return; } el.textContent = t; el.classList.remove('hidden'); }
  function startTx() {
    if (txIv) clearInterval(txIv);
    txIv = setInterval(() => { if (client) client.sendLive({ x: Math.round(stick.x * 100) / 100, y: Math.round(stick.y * 100) / 100, b: boostN }); }, Math.round(1000 / liveHz));
  }
  function setupControls() {
    const el = $('touch'), base = $('stickBase'), knob = $('stickKnob'), RAD = 55;
    function setStick(px, py) {
      let dx = px - stick.ox, dy = py - stick.oy; const m = Math.hypot(dx, dy);
      if (m > RAD) { dx *= RAD / m; dy *= RAD / m; }
      stick.x = dx / RAD; stick.y = dy / RAD;
      knob.style.left = (stick.ox + dx) + 'px'; knob.style.top = (stick.oy + dy) + 'px';
    }
    el.addEventListener('pointerdown', (e) => {
      if (stick.active) return; stick.active = true; stick.id = e.pointerId; const r = el.getBoundingClientRect();
      stick.ox = e.clientX - r.left; stick.oy = e.clientY - r.top;
      base.style.left = stick.ox + 'px'; base.style.top = stick.oy + 'px'; base.classList.remove('hidden'); knob.classList.remove('hidden');
      try { el.setPointerCapture(e.pointerId); } catch (x) {}
      setStick(e.clientX - r.left, e.clientY - r.top); e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => { if (!stick.active || e.pointerId !== stick.id) return; const r = el.getBoundingClientRect(); setStick(e.clientX - r.left, e.clientY - r.top); e.preventDefault(); });
    const end = (e) => { if (e.pointerId !== stick.id) return; stick.active = false; stick.x = stick.y = 0; base.classList.add('hidden'); knob.classList.add('hidden'); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    const bb = $('btnBoost');
    bb.addEventListener('pointerdown', (e) => { boostN++; e.preventDefault(); e.stopPropagation(); });
    const keys = {};
    function kb() { stick.x = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0); stick.y = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0); }
    window.addEventListener('keydown', (e) => { if (role !== 'phone' || e.target.tagName === 'INPUT') return; if (e.key === ' ') { if (!keys[' ']) boostN++; keys[' '] = 1; e.preventDefault(); return; } keys[e.key] = 1; kb(); });
    window.addEventListener('keyup', (e) => { keys[e.key] = 0; kb(); });
  }
  function renderHud(force) {
    if (role !== 'phone' || !client) return;
    const s = client.snapshot(); const ic = s.iceInfo;
    const tr = s.transport;
    const pillCls = tr === 'webrtc-dc' ? 'ok' : tr === 'peerjs' ? 'info' : tr === 'firebase-relay' ? 'warn' : 'err';
    const route = ic && ic.route ? ic.route : '-';
    $('hud').innerHTML = '<span class="pill ' + pillCls + '">' + esc(tr) + '</span><span>' + esc(route) + '</span><span>' + s.rx.hz + 'Hz</span><span>rtt ' + f0(s.rtt.live) + '</span><span>gap ' + s.rx.gap10 + '</span><span>' + fps + 'fps</span><span class="' + (s.fb.writes ? '' : '') + '">FB w' + s.fb.writes + '</span>';
    if (!detailsOpen && !force) return;
    if (!detailsOpen) return;
    const rr = s.rtt, rx = s.rx;
    $('hudStats').innerHTML = kv([
      ['room', esc(s.code) + ' | ' + esc(Net.MODES[s.mode].short) + ' | ICE ' + s.ice + ' | live ' + s.dc],
      ['transport', pillT(tr) + ' ' + pillR(ic) + (s.links.length > 1 ? ' links: ' + esc(s.links.join(',')) : '')],
      ['ICE pair', esc(routeText(ic)) + (ic && ic.pairRtt != null ? ' | pair rtt ' + f(ic.pairRtt, ' ms') : '')],
      ['TURN', esc(turnText(s.turn)[0]) + (s.turn && s.turn.host ? ' from ' + esc(s.turn.host) : '')],
      ['connect', f0(s.connectMs, ' ms') + ' | direct ' + f0(s.directMs, ' ms') + ' | welcome ' + f0(s.welcomeMs, ' ms') + ' | attempts ' + s.attempt + ' | switches ' + s.switches],
      ['RTT', 'live ' + f(rr.live) + ' avg ' + f(rr.avg) + ' min ' + f(rr.min) + ' max ' + f(rr.max) + ' p95 ' + f(rr.p95) + ' jitter ' + f(rr.jit) + ' ms'],
      ['state in', rx.hz + ' Hz | drop ' + rx.dropped + ' ooo ' + rx.ooo + ' | max gap ' + rx.gap10 + ' ms (10 s) / ' + rx.maxGap + ' (all) | &gt;100 ms: ' + rx.over100],
      ['input out', s.txHz + ' Hz'],
      ['render', fps + ' fps (' + view.kind + ')'],
      ['Firebase', 'writes ' + s.fb.writes + ' | reads ' + s.fb.reads + ' | ' + s.fb.writesPerMin + ' writes/min | ' + (s.fb.idle ? 'idle' : 'ACTIVE') + (s.fbDetached ? ' | detached' : '') + (s.fb.lastError ? ' | ' + esc(s.fb.lastError) : '')]
    ]) +
      (s.errors.length ? '<div class="mono" style="margin-top:6px;color:#ff8e9b">' + s.errors.slice(-3).map((e) => esc(e.k + ': ' + e.msg)).join('<br>') + '</div>' : '');
  }
  function buildPhoneReport() {
    if (!client) return 'not joined';
    const s = client.snapshot(), ic = s.iceInfo || {}, rr = s.rtt, rx = s.rx;
    const L = [];
    L.push('ZTP Join Test v04 PHONE report ' + new Date().toLocaleString() + ' (' + (Intl.DateTimeFormat().resolvedOptions().timeZone || 'local') + ')');
    L.push('PHONE "' + myName + '" ' + Net.shortUa() + ' | room ' + s.code + ' | mode ' + s.mode + ' | ICE ' + s.ice + ' | live channel ' + s.dc);
    L.push('  TURN: ' + turnText(s.turn)[0] + (s.turn && s.turn.host ? ' from ' + s.turn.host : ''));
    L.push('  transport ' + s.transport + ' | route ' + routeText(ic) + ' | connect ' + f0(s.connectMs) + ' ms | direct ' + f0(s.directMs) + ' ms | welcome ' + f0(s.welcomeMs) + ' ms | attempts ' + s.attempt + ' | switches ' + s.switches);
    L.push('  RTT live ' + f(rr.live) + ' avg ' + f(rr.avg) + ' min ' + f(rr.min) + ' max ' + f(rr.max) + ' p95 ' + f(rr.p95) + ' jitter ' + f(rr.jit) + ' ms');
    L.push('  state in ' + rx.hz + ' Hz, dropped ' + rx.dropped + ', ooo ' + rx.ooo + ', max gap ' + rx.gap10 + ' ms (10 s) / ' + rx.maxGap + ' ms (all), >100ms x' + rx.over100 + ' | input out ' + s.txHz + ' Hz | render ' + fps + ' fps (' + view.kind + ')');
    L.push('  FIREBASE (this phone): reads ' + s.fb.reads + ', writes ' + s.fb.writes + ', writes/min ' + s.fb.writesPerMin + ', ' + (s.fb.idle ? 'IDLE' : 'ACTIVE') + (s.fbDetached ? ', detached after direct link' : '') + (s.fb.lastError ? ', LAST ERROR: ' + s.fb.lastError : ''));
    L.push('  EVENTS: ' + s.events.slice(-8).map((e) => '+' + (e.t / 1000).toFixed(1) + 's ' + e.msg).join(' ; '));
    if (s.errors.length) L.push('  ERRORS: ' + s.errors.map((e) => e.k + ': ' + e.msg).join(' ; '));
    return L.join('\n');
  }

  function init() {
    $('btnRoleScreen').onclick = () => { location.href = pageUrl() + '?role=screen'; };
    $('btnRolePhone').onclick = () => { location.href = pageUrl() + '?role=phone' + (Q.get('room') && role !== 'screen' ? '&room=' + Q.get('room') : '') + '&mode=' + cfg.mode + '&ice=' + cfg.ice + '&dc=' + cfg.dc + '&fb=' + (cfg.fb ? 1 : 0) + turnParam(); };
    const rp = (Q.get('role') || '').toLowerCase();
    const r = rp === 'screen' ? 'screen' : rp === 'phone' ? 'phone' : (Q.get('room') ? 'phone' : 'screen');
    if (r === 'phone') startPhone(); else startScreen();
    root.ZTPJoinTest4 = { get host() { return host; }, get client() { return client; }, get sim() { return sim; }, get view() { return view; }, reportScreen: buildScreenReport, reportPhone: buildPhoneReport };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
