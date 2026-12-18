/* Zero to Phi - Join Test UI (v02) */
(function (root) {
  'use strict';

  var Net = root.ZTPJoinNet;
  var Q = new URLSearchParams(location.search);

  var state = {
    role: null,
    route: Net.ROUTES[Q.get('route')] ? Q.get('route') : 'parallel',
    graceMs: 6000,
    host: null,
    client: null,
    room: { space: 'lobby', totalTaps: 0, players: {} },
    phoneMetrics: {},   // cid -> { m, at }
    phone: {
      name: Q.get('name') || ('Phone-' + Math.floor(10 + Math.random() * 89)),
      ready: false, joined: false, inGrace: false,
      roomSnapshot: { space: 'lobby', totalTaps: 0, players: [] }
    }
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function qrSvg(url) {
    if (typeof root.qrcode !== 'function') return '<div class="muted">QR library missing</div>';
    var q = root.qrcode(0, 'M'); q.addData(url); q.make();
    return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
  }
  function buildJoinUrl(code, route) {
    return location.origin + location.pathname + '?role=phone&room=' + encodeURIComponent(code) + '&route=' + encodeURIComponent(route);
  }
  function destroyActive() {
    if (state.host) { state.host.destroy(); state.host = null; }
    if (state.client) { state.client.destroy(); state.client = null; }
  }
  function fmtRtt(r) { return Net.rttText(r); }
  function fmtLinks(links) {
    if (!links) return '';
    return Object.keys(links).map(function (k) {
      var l = links[k];
      if (!l.open && !(l.rtt && l.rtt.samples)) return null;
      return k + (l.open ? ' open' : ' closed') + (l.rtt && l.rtt.samples ? ' rtt ' + l.rtt.currentMs + 'ms avg ' + l.rtt.avgMs + ' n=' + l.rtt.samples : '');
    }).filter(Boolean).join(' · ');
  }

  function setRole(role, autoStart) {
    destroyActive();
    state.role = role;
    $('btnRoleScreen').classList.toggle('active', role === 'screen');
    $('btnRolePhone').classList.toggle('active', role === 'phone');
    $('screenPanel').classList.toggle('hidden', role !== 'screen');
    $('phonePanel').classList.toggle('hidden', role !== 'phone');
    $('btnPingBurst').classList.toggle('hidden', role !== 'phone');
    $('screenPhoneMetricsWrap').classList.toggle('hidden', role !== 'screen');
    $('btnRefreshPhones').classList.toggle('hidden', role !== 'screen');

    if (role === 'screen') {
      startScreen(Q.get('room') || Net.makeCode());
    } else {
      var codeInput = $('phoneRoomInput');
      if (!codeInput.value && Q.get('room')) codeInput.value = Q.get('room').toUpperCase();
      $('phoneNameInput').value = state.phone.name;
      $('phoneRouteSelect').value = state.route;
      renderPhoneRoom();
      if (autoStart && codeInput.value.trim().length >= 3) joinFromPhone();
      else renderMetrics(null);
    }
  }

  // ======================= SCREEN =======================
  function newPlayer(cid) {
    return { id: cid, name: 'Phone ' + (Object.keys(state.room.players).length + 1), device: 'connecting...',
      space: state.room.space, ready: false, taps: 0, status: 'online', joinedAt: Date.now() };
  }

  function broadcastRoomState() {
    if (!state.host) return;
    var list = Object.keys(state.room.players).map(function (id) {
      var p = state.room.players[id];
      var n = netInfo(id);
      return Object.assign({}, p, { via: n ? n.transport : 'none', openLinks: n ? n.openLinks : [] });
    });
    state.host.broadcast({ t: 'state', space: state.room.space, totalTaps: state.room.totalTaps, players: list });
    renderScreenRoom();
  }
  function netInfo(cid) {
    if (!state.host) return null;
    return state.host.playerList().filter(function (p) { return p.cid === cid; })[0] || null;
  }

  function startScreen(code) {
    destroyActive();
    state.room = { space: 'lobby', totalTaps: 0, players: {} };
    state.phoneMetrics = {};
    $('screenRouteSelect').value = state.route;

    state.host = Net.createHost({
      code: code,
      route: state.route,
      onStatus: function (status, roomCode, detail) {
        var badge = $('screenStatusBadge');
        badge.textContent = status.toUpperCase() + (detail ? ' - ' + detail : '');
        badge.className = 'pill ' + (status === 'online' ? 'ok' : (status === 'error' || status === 'offline' ? 'err' : 'warn'));
        renderScreenQr(roomCode);
      },
      onConnect: function (cid) {
        if (!state.room.players[cid]) state.room.players[cid] = newPlayer(cid);
        state.room.players[cid].status = 'online';
        state.room.players[cid].space = state.room.space;
        broadcastRoomState();
        state.host.requestPhoneMetrics(cid, 'connect');
      },
      onDisconnect: function (cid) {
        if (state.room.players[cid]) state.room.players[cid].status = 'offline';
        broadcastRoomState();
      },
      onLink: function () { broadcastRoomState(); },
      onHello: function (cid, d) {
        var p = state.room.players[cid] || (state.room.players[cid] = newPlayer(cid));
        if (d.name) p.name = String(d.name).slice(0, 24);
        if (d.device) p.device = String(d.device).slice(0, 32);
      },
      onPhoneMetrics: function (cid, m) {
        state.phoneMetrics[cid] = { m: m, at: Date.now() };
        var p = state.room.players[cid];
        if (p && m) { if (m.name) p.name = String(m.name).slice(0, 24); if (m.device && m.device.short) p.device = m.device.short; }
        renderScreenPhoneMetrics();
      },
      onMessage: function (cid, msg) {
        var p = state.room.players[cid] || (state.room.players[cid] = newPlayer(cid));
        p.status = 'online';
        if (msg.t === 'join') {
          p.name = String(msg.name || p.name).slice(0, 24);
          p.device = String(msg.device || p.device).slice(0, 32);
          p.space = state.room.space;
          broadcastRoomState();
        } else if (msg.t === 'ready') {
          p.ready = !!msg.ready; broadcastRoomState();
        } else if (msg.t === 'tap') {
          if (state.room.space === 'game') { p.taps = (p.taps || 0) + 1; state.room.totalTaps++; broadcastRoomState(); }
        }
      },
      onMetrics: function (m) { renderScreenRoom(); renderMetrics(m); renderScreenPhoneMetrics(); }
    });

    renderScreenQr(state.host.code);
    renderScreenRoom();
    renderMetrics(state.host.metrics);
  }

  function renderScreenQr(code) {
    $('screenRoomCode').textContent = code;
    var url = buildJoinUrl(code, state.route);
    $('screenQrBox').innerHTML = qrSvg(url);
    $('screenJoinUrl').textContent = url;
    $('screenJoinUrl').href = url;
  }

  function renderScreenRoom() {
    var space = state.room.space;
    var banner = $('screenSpaceBanner');
    banner.textContent = space === 'game' ? 'SPACE: IN GAME' : 'SPACE: IN LOBBY';
    banner.className = 'space-banner ' + (space === 'game' ? 'in-game' : 'in-lobby');
    $('btnStartGame').classList.toggle('hidden', space === 'game');
    $('btnBackLobby').classList.toggle('hidden', space !== 'game');
    $('screenGameBox').classList.toggle('hidden', space !== 'game');
    $('screenTotalTaps').textContent = String(state.room.totalTaps);

    var ids = Object.keys(state.room.players);
    var onlineCount = ids.filter(function (id) { var n = netInfo(id); return n && n.up; }).length;
    $('screenPlayerCount').textContent = onlineCount + ' online / ' + ids.length + ' total';

    var listEl = $('screenPlayersList');
    if (!ids.length) { listEl.innerHTML = '<div class="empty">No phones joined yet. Scan the QR code or open the link on a phone.</div>'; return; }
    listEl.innerHTML = ids.map(function (id) {
      var p = state.room.players[id];
      var n = netInfo(id);
      var up = n && n.up;
      var tr = n ? n.transport : 'none';
      return '<div class="player-row" data-cid="' + esc(id) + '">' +
        '<div class="player-main"><strong>' + esc(p.name) + '</strong> <span class="muted">' + esc(id) + '</span> ' +
          '<span class="pill ' + (up ? 'ok' : 'err') + '">' + (up ? 'online' : 'offline') + '</span> ' +
          '<span class="pill ' + (p.space === 'game' ? 'ok' : 'info') + '">' + (p.space === 'game' ? 'In Game' : 'In Lobby') + '</span>' +
          (p.ready && p.space === 'lobby' ? ' <span class="pill ok">Ready</span>' : '') +
          ' <span class="pill ' + (tr === 'firebase-relay' ? 'warn' : (up ? 'info' : '')) + '">via ' + esc(tr) + '</span>' +
        '</div>' +
        '<div class="player-meta">Links: ' + esc(n ? (fmtLinks(n.links) || 'none') : 'none') + ' · ' + esc(p.device) +
          (n && n.switches.length ? ' · switches: ' + n.switches.map(function (s) { return esc(s.from + '->' + s.to); }).join(', ') : '') +
          (space === 'game' ? ' · <strong>Taps: ' + p.taps + '</strong>' : '') +
        '</div></div>';
    }).join('');
  }

  function renderScreenPhoneMetrics() {
    var wrap = $('screenPhoneMetrics');
    if (!wrap || state.role !== 'screen') return;
    var ids = Object.keys(state.room.players);
    if (!ids.length) { wrap.innerHTML = '<div class="muted">No phone metrics yet. Phones report automatically every 3 s after joining.</div>'; return; }
    wrap.innerHTML = ids.map(function (cid) {
      var rec = state.phoneMetrics[cid];
      var p = state.room.players[cid];
      var n = netInfo(cid);
      var head = '<div class="player-main"><strong>' + esc(p.name) + '</strong> <span class="muted">' + esc(cid) + '</span> ' +
        '<span class="pill ' + (n && n.up ? 'ok' : 'err') + '">' + (n && n.up ? 'online' : 'offline') + '</span>' +
        ' <span class="pill info">screen sees: via ' + esc(n ? n.transport : 'none') + '</span></div>';
      if (!rec) return '<div class="player-row">' + head + '<div class="player-meta">Waiting for this phone to send its metrics...</div></div>';
      var m = rec.m || {};
      var age = Math.round((Date.now() - rec.at) / 1000);
      var byLink = m.rttByLink ? Object.keys(m.rttByLink).map(function (k) { return k + ': ' + fmtRtt(m.rttByLink[k]); }).join(' | ') : '';
      var screenRtt = n ? Object.keys(n.links).filter(function (k) { return n.links[k].rtt && n.links[k].rtt.samples; })
        .map(function (k) { return k + ': ' + fmtRtt(n.links[k].rtt); }).join(' | ') : '';
      var errs = (m.errors || []).slice(-5).map(function (e) { return '<div class="err-item"><code>' + esc(e.time) + '</code> <strong>[' + esc(e.type) + ']</strong> ' + esc(e.msg) + '</div>'; }).join('') || '<div class="muted">No errors.</div>';
      var tl = (m.events || []).slice(-12).reverse().map(function (ev) { return ev.time + ' (+' + ev.relMs + 'ms) [' + ev.kind + '] ' + ev.msg; }).join('\n');
      return '<div class="player-row">' + head +
        '<div class="player-meta">' +
        'Phone route: <code>' + esc(m.route) + '</code> · phone active: <code>' + esc(m.activeTransport) + '</code> · status: <code>' + esc(m.status) + '</code><br>' +
        'Phone RTT (active link): ' + esc(fmtRtt(m.rtt)) + '<br>' +
        'Phone RTT by link: ' + esc(byLink || 'n/a') + '<br>' +
        'Screen-measured RTT by link: ' + esc(screenRtt || 'n/a') + '<br>' +
        'Time to connect: ' + esc(m.timeToFirstConnectMs != null ? m.timeToFirstConnectMs + ' ms' : 'pending') +
        ' · Messages tx/rx/err: ' + esc((m.sent || 0) + ' / ' + (m.received || 0) + ' / ' + (m.sendErrors || 0)) +
        ' · Disconnects/reconnects: ' + esc((m.disconnects || 0) + ' / ' + (m.reconnects || 0)) + '<br>' +
        'Switches: ' + esc((m.switches || []).map(function (s) { return s.time + ' ' + s.from + '->' + s.to; }).join(', ') || 'none') +
        ' · Device: ' + esc(m.device ? m.device.short + ' (' + m.device.viewport + ', net ' + m.device.netType + ')' : 'n/a') +
        ' · updated ' + age + ' s ago</div>' +
        '<div>' + errs + '</div>' +
        '<pre class="log-box" style="max-height:140px;">' + esc(tl) + '</pre>' +
        '</div>';
    }).join('');
  }

  // ======================= PHONE =======================
  function joinFromPhone() {
    var code = $('phoneRoomInput').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 3) { alert('Enter the 4-letter room code shown on the screen.'); return; }
    state.phone.name = $('phoneNameInput').value.trim() || state.phone.name;
    state.route = $('phoneRouteSelect').value;
    state.graceMs = parseInt($('phoneGraceSelect').value, 10) || 0;
    state.phone.ready = false; state.phone.joined = false; state.phone.inGrace = false;
    destroyActive();

    state.client = Net.createClient({
      code: code, route: state.route, graceMs: state.graceMs, name: state.phone.name,
      onStatus: function (status, detail, inGrace) {
        state.phone.inGrace = !!inGrace;
        var badge = $('phoneStatusBadge');
        badge.textContent = status.toUpperCase() + (detail ? ' - ' + detail : '');
        badge.className = 'pill ' + (status === 'online' ? 'ok' : (status === 'error' ? 'err' : 'warn'));
        $('phoneGraceBanner').classList.toggle('hidden', !inGrace);
        if (inGrace) $('phoneGraceBanner').textContent = 'Brief drop - keeping controller live (' + detail + ')';
      },
      onConnect: function () {
        state.phone.joined = true;
        var dev = Net.getDeviceInfo();
        state.client.send({ t: 'join', name: state.phone.name, device: dev.short });
        renderPhoneRoom();
      },
      onDisconnect: function () { renderPhoneRoom(); },
      onMessage: function (msg) {
        if (msg.t === 'state') {
          state.phone.roomSnapshot = { space: msg.space || 'lobby', totalTaps: msg.totalTaps || 0, players: Array.isArray(msg.players) ? msg.players : [] };
          renderPhoneRoom();
        }
      },
      onMetrics: function (m) { renderMetrics(m); }
    });
    $('btnPhoneJoin').textContent = 'Rejoin';
    $('btnPhoneReconnect').classList.remove('hidden');
    $('btnPhoneLeave').classList.remove('hidden');
    renderMetrics(state.client.metrics);
  }

  function renderPhoneRoom() {
    var snap = state.phone.roomSnapshot;
    var space = snap.space || 'lobby';
    var banner = $('phoneSpaceBanner');
    if (!state.phone.joined) { banner.textContent = 'SPACE: NOT CONNECTED'; banner.className = 'space-banner idle'; }
    else { banner.textContent = space === 'game' ? 'SPACE: IN GAME' : 'SPACE: IN LOBBY'; banner.className = 'space-banner ' + (space === 'game' ? 'in-game' : 'in-lobby'); }
    $('phoneLobbyBox').classList.toggle('hidden', !state.phone.joined || space !== 'lobby');
    $('phoneGameBox').classList.toggle('hidden', !state.phone.joined || space !== 'game');
    $('phoneTotalTaps').textContent = String(snap.totalTaps || 0);
    $('btnPhoneReady').textContent = state.phone.ready ? 'Ready (tap to unready)' : 'Mark Ready';
    $('btnPhoneReady').classList.toggle('ok-btn', state.phone.ready);

    var listEl = $('phonePlayersList');
    if (!state.phone.joined) { listEl.innerHTML = '<div class="empty">Enter the room code from the screen and tap Join Room.</div>'; return; }
    if (!snap.players.length) { listEl.innerHTML = '<div class="empty">Connected - waiting for room roster...</div>'; return; }
    listEl.innerHTML = snap.players.map(function (p) {
      return '<div class="player-row"><div class="player-main"><strong>' + esc(p.name) + '</strong> ' +
        '<span class="pill ' + (p.status === 'online' ? 'ok' : 'err') + '">' + esc(p.status) + '</span> ' +
        '<span class="pill ' + (p.space === 'game' ? 'ok' : 'info') + '">' + (p.space === 'game' ? 'In Game' : 'In Lobby') + '</span>' +
        (p.ready && p.space === 'lobby' ? ' <span class="pill ok">Ready</span>' : '') +
        ' <span class="pill warn">via ' + esc(p.via) + '</span></div>' +
        '<div class="player-meta">' + (space === 'game' ? '<strong>Taps: ' + (p.taps || 0) + '</strong>' : '') + '</div></div>';
    }).join('');
  }

  // ======================= METRICS =======================
  function getCurrentMetrics() {
    if (state.role === 'screen' && state.host) return state.host.metrics;
    if (state.role === 'phone' && state.client) return state.client.metrics;
    return null;
  }
  function rttByLinkText(m) {
    var ks = Object.keys(m.rttByLink || {});
    return ks.map(function (k) { return k + ': ' + fmtRtt(m.rttByLink[k]); }).join(' | ') || 'n/a';
  }

  function renderMetrics(m) {
    var grid = $('metricsGrid'), errEl = $('metricsErrors'), logEl = $('metricsLog');
    if (!m) {
      grid.innerHTML = '<div class="metric-card"><div class="m-lbl">Status</div><div class="m-val">Idle</div></div>';
      errEl.innerHTML = '<div class="muted">None</div>';
      logEl.textContent = 'No session started yet.';
      return;
    }
    var ice = m.ice ? (m.ice.localType + ' -> ' + m.ice.remoteType + ' [' + m.ice.protocol + '] (' + m.ice.iceState + ')') : 'n/a';
    var ttc = m.timeToFirstConnectMs !== null ? (m.timeToFirstConnectMs + ' ms') : 'pending';
    var cards = [
      ['Role / Room', m.role.toUpperCase() + ' · ' + m.code],
      ['Status', m.status],
      ['Selected Route', m.route],
      [m.role === 'screen' ? 'Phones Carried By' : 'Active Transport', m.role === 'screen' ? (m.transportSummary || 'no phones connected') : m.activeTransport],
      ['Setup Availability', 'PeerJS broker: ' + m.broker.peerjs + ' · Firebase relay: ' + m.broker.relay],
      ['Time to Room Online', m.timeToOnlineMs !== null ? m.timeToOnlineMs + ' ms' : 'pending'],
      ['Time to First Phone/Connect', ttc],
      ['Round-Trip (active link)', fmtRtt(m.rtt)],
      ['Round-Trip by Link', rttByLinkText(m)],
      ['Route Switches', (m.switches || []).length ? m.switches.map(function (s) { return (s.cid ? s.cid + ' ' : '') + s.from + '->' + s.to; }).join(', ') : 'none'],
      ['ICE Candidate Pair', ice],
      ['Messages (Tx / Rx / Err)', m.sent + ' / ' + m.received + ' / ' + m.sendErrors],
      ['Disconnects / Reconnects', m.disconnects + ' / ' + m.reconnects + (m.lastDisconnectAt ? (' (last ' + m.lastDisconnectAt + ')') : '')],
      ['Browser / Device', m.device.short + ' (' + m.device.viewport + ', net: ' + m.device.netType + ')'],
      ['Peer / Client ID', m.peerId || 'pending']
    ];
    grid.innerHTML = cards.map(function (c) { return '<div class="metric-card"><div class="m-lbl">' + esc(c[0]) + '</div><div class="m-val">' + esc(c[1]) + '</div></div>'; }).join('');
    errEl.innerHTML = !m.errors.length ? '<div class="muted">No errors recorded.</div>' :
      m.errors.slice(-10).reverse().map(function (e) { return '<div class="err-item"><code>' + esc(e.time) + '</code> <strong>[' + esc(e.type) + ']</strong> ' + esc(e.msg) + '</div>'; }).join('');
    logEl.textContent = m.events.slice(-40).reverse().map(function (ev) { return ev.time + ' (+' + ev.relMs + 'ms) [' + ev.kind + '] ' + ev.msg; }).join('\n');
  }

  function buildReportText() {
    if (state.role === 'screen' && state.host) {
      var phones = {};
      Object.keys(state.room.players).forEach(function (cid) {
        var rec = state.phoneMetrics[cid];
        phones[cid] = { name: state.room.players[cid].name, space: state.room.players[cid].space, taps: state.room.players[cid].taps,
          reportedAt: rec ? new Date(rec.at).toISOString() : null, metrics: rec ? rec.m : null };
      });
      return JSON.stringify({ exportedAt: new Date().toISOString(), version: 'v02', screen: state.host.metricsOut(),
        participants: Object.keys(state.room.players).map(function (id) { return state.room.players[id]; }),
        phoneReports: phones }, null, 2);
    }
    if (state.role === 'phone' && state.client) {
      return JSON.stringify({ exportedAt: new Date().toISOString(), version: 'v02', phone: state.client.metricsOut() }, null, 2);
    }
    return 'No active session.';
  }

  function init() {
    var routeOptsHtml = Object.keys(Net.ROUTES).map(function (k) { var r = Net.ROUTES[k]; return '<option value="' + esc(r.id) + '">' + esc(r.label) + '</option>'; }).join('');
    $('screenRouteSelect').innerHTML = routeOptsHtml;
    $('phoneRouteSelect').innerHTML = routeOptsHtml;

    $('btnRoleScreen').onclick = function () { setRole('screen', true); };
    $('btnRolePhone').onclick = function () { setRole('phone', false); };
    $('screenRouteSelect').onchange = function () { state.route = $('screenRouteSelect').value; startScreen(state.host ? state.host.code : Net.makeCode()); };
    $('btnNewRoom').onclick = function () { startScreen(Net.makeCode()); };
    $('btnCopyLink').onclick = function () {
      if (!state.host) return;
      var url = buildJoinUrl(state.host.code, state.route);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () {
        $('btnCopyLink').textContent = 'Copied!'; setTimeout(function () { $('btnCopyLink').textContent = 'Copy Join Link'; }, 1500);
      });
    };
    $('btnStartGame').onclick = function () {
      state.room.space = 'game';
      Object.keys(state.room.players).forEach(function (id) { state.room.players[id].space = 'game'; });
      broadcastRoomState();
    };
    $('btnBackLobby').onclick = function () {
      state.room.space = 'lobby';
      Object.keys(state.room.players).forEach(function (id) { state.room.players[id].space = 'lobby'; state.room.players[id].ready = false; });
      broadcastRoomState();
    };
    $('btnResetTaps').onclick = function () {
      state.room.totalTaps = 0;
      Object.keys(state.room.players).forEach(function (id) { state.room.players[id].taps = 0; });
      broadcastRoomState();
    };
    $('btnRefreshPhones').onclick = function () {
      if (!state.host) return;
      Object.keys(state.room.players).forEach(function (cid) { state.host.requestPhoneMetrics(cid, 'manual'); });
    };

    $('btnPhoneJoin').onclick = joinFromPhone;
    $('btnPhoneReconnect').onclick = function () { if (state.client) state.client.reconnect(); };
    $('btnPhoneLeave').onclick = function () {
      destroyActive(); state.phone.joined = false;
      $('phoneStatusBadge').textContent = 'LEFT'; $('phoneStatusBadge').className = 'pill';
      renderPhoneRoom();
    };
    $('phoneGraceSelect').onchange = function () { state.graceMs = parseInt($('phoneGraceSelect').value, 10) || 0; if (state.client) state.client.setGraceMs(state.graceMs); };
    $('btnPhoneReady').onclick = function () { if (!state.client) return; state.phone.ready = !state.phone.ready; state.client.send({ t: 'ready', ready: state.phone.ready }); renderPhoneRoom(); };
    $('btnPhoneTap').onclick = function () { if (state.client) state.client.send({ t: 'tap', ts: Date.now() }); };
    $('btnPingBurst').onclick = function () { if (state.client) state.client.pingBurst(10); };
    $('btnCopyMetrics').onclick = function () {
      var txt = buildReportText();
      var box = $('copyFallbackBox');
      function fallback() { box.value = txt; box.classList.remove('hidden'); box.select(); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          $('btnCopyMetrics').textContent = 'Copied Metrics!'; setTimeout(function () { $('btnCopyMetrics').textContent = 'Copy Metrics JSON'; }, 1600);
        }).catch(fallback);
      } else fallback();
    };
    root.ZTPJoinTestReport = buildReportText;

    var roleParam = (Q.get('role') || '').toLowerCase();
    var hasRoom = !!Q.get('room');
    if (roleParam === 'screen') setRole('screen', true);
    else if (roleParam === 'phone' || hasRoom) setRole('phone', hasRoom);
    else { var isSmall = Math.min(window.innerWidth, window.innerHeight) < 640; setRole(isSmall ? 'phone' : 'screen', !isSmall); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
