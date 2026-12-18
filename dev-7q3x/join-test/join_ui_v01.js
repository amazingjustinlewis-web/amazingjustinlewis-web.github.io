/* Zero to Phi — Join Test UI (v01) */
(function (root) {
  'use strict';

  var Net = root.ZTPJoinNet;
  var Q = new URLSearchParams(location.search);

  var state = {
    role: null, // 'screen' | 'phone'
    route: Net.ROUTES[Q.get('route')] ? Q.get('route') : 'auto',
    graceMs: 6000,
    host: null,
    client: null,
    // Screen authoritative room state
    room: {
      space: 'lobby', // 'lobby' | 'game'
      totalTaps: 0,
      players: {} // id -> { id, name, device, via, ice, space, ready, taps, status, lastSeen }
    },
    // Phone local view of room state
    phone: {
      name: Q.get('name') || ('Phone-' + Math.floor(10 + Math.random() * 89)),
      ready: false,
      joined: false,
      inGrace: false,
      roomSnapshot: { space: 'lobby', totalTaps: 0, players: [] }
    }
  };

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function qrSvg(url) {
    if (typeof root.qrcode !== 'function') return '<div class="muted">QR library missing</div>';
    var q = root.qrcode(0, 'M');
    q.addData(url);
    q.make();
    return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
  }

  function buildJoinUrl(code, route) {
    var base = location.origin + location.pathname;
    return base + '?role=phone&room=' + encodeURIComponent(code) + '&route=' + encodeURIComponent(route);
  }

  function destroyActive() {
    if (state.host) {
      state.host.destroy();
      state.host = null;
    }
    if (state.client) {
      state.client.destroy();
      state.client = null;
    }
  }

  function setRole(role, autoStart) {
    destroyActive();
    state.role = role;
    $('btnRoleScreen').classList.toggle('active', role === 'screen');
    $('btnRolePhone').classList.toggle('active', role === 'phone');
    $('screenPanel').classList.toggle('hidden', role !== 'screen');
    $('phonePanel').classList.toggle('hidden', role !== 'phone');
    $('btnPingBurst').classList.toggle('hidden', role !== 'phone');

    if (role === 'screen') {
      startScreen(Q.get('room') || Net.makeCode());
    } else {
      var codeInput = $('phoneRoomInput');
      if (!codeInput.value && Q.get('room')) codeInput.value = Q.get('room').toUpperCase();
      $('phoneNameInput').value = state.phone.name;
      $('phoneRouteSelect').value = state.route;
      renderPhoneRoom();
      if (autoStart && codeInput.value.trim().length >= 3) {
        joinFromPhone();
      } else {
        renderMetrics(null);
      }
    }
  }

  // =========================================================================
  // SCREEN MODE
  // =========================================================================
  function broadcastRoomState() {
    if (!state.host) return;
    var list = Object.keys(state.room.players).map(function (id) {
      return state.room.players[id];
    });
    var snap = {
      t: 'state',
      space: state.room.space,
      totalTaps: state.room.totalTaps,
      players: list
    };
    state.host.broadcast(snap);
    renderScreenRoom();
  }

  function startScreen(code) {
    destroyActive();
    state.room = { space: 'lobby', totalTaps: 0, players: {} };
    $('screenRouteSelect').value = state.route;

    state.host = Net.createHost({
      code: code,
      route: state.route,
      onStatus: function (status, roomCode, detail) {
        var badge = $('screenStatusBadge');
        badge.textContent = status.toUpperCase() + (detail ? ' — ' + detail : '');
        badge.className = 'pill ' + (status === 'online' ? 'ok' : (status === 'error' || status === 'offline' ? 'err' : 'warn'));
        renderScreenQr(roomCode);
      },
      onConnect: function (wrapper) {
        if (!state.room.players[wrapper.id]) {
          state.room.players[wrapper.id] = {
            id: wrapper.id,
            name: 'Phone ' + (Object.keys(state.room.players).length + 1),
            device: 'connecting...',
            via: wrapper.via || 'unknown',
            ice: 'checking...',
            space: state.room.space,
            ready: false,
            taps: 0,
            status: 'online'
          };
        } else {
          state.room.players[wrapper.id].status = 'online';
          state.room.players[wrapper.id].via = wrapper.via || state.room.players[wrapper.id].via;
        }
        broadcastRoomState();
      },
      onDisconnect: function (id) {
        if (state.room.players[id]) {
          state.room.players[id].status = 'offline';
        }
        broadcastRoomState();
      },
      onMessage: function (wrapper, msg) {
        var p = state.room.players[wrapper.id];
        if (!p) {
          p = {
            id: wrapper.id,
            name: msg.name || wrapper.id,
            device: msg.device || 'unknown',
            via: wrapper.via || 'unknown',
            ice: 'n/a',
            space: state.room.space,
            ready: false,
            taps: 0,
            status: 'online'
          };
          state.room.players[wrapper.id] = p;
        }
        p.status = 'online';
        p.via = wrapper.via || p.via;
        if (wrapper.ice) {
          p.ice = wrapper.ice.localType + '->' + wrapper.ice.remoteType + ' (' + wrapper.ice.protocol + ')';
        }
        if (msg.t === 'join') {
          p.name = String(msg.name || p.name).slice(0, 24);
          p.device = String(msg.device || p.device).slice(0, 32);
          p.space = state.room.space;
          broadcastRoomState();
        } else if (msg.t === 'ready') {
          p.ready = !!msg.ready;
          broadcastRoomState();
        } else if (msg.t === 'tap') {
          if (state.room.space === 'game') {
            p.taps = (p.taps || 0) + 1;
            state.room.totalTaps++;
            broadcastRoomState();
          }
        }
      },
      onMetrics: function (m) {
        // Keep participant ICE info fresh
        Object.keys(state.host ? state.host.conns : {}).forEach(function (cid) {
          var w = state.host.conns[cid];
          var p = state.room.players[cid];
          if (w && p) {
            p.via = w.via || p.via;
            if (w.ice) {
              p.ice = w.ice.localType + '->' + w.ice.remoteType + ' (' + w.ice.protocol + ')';
            }
          }
        });
        renderScreenRoom();
        renderMetrics(m);
      }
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
    var onlineCount = ids.filter(function (id) { return state.room.players[id].status === 'online'; }).length;
    $('screenPlayerCount').textContent = onlineCount + ' online / ' + ids.length + ' total';

    var listEl = $('screenPlayersList');
    if (ids.length === 0) {
      listEl.innerHTML = '<div class="empty">No phones joined yet. Scan the QR code or open the link on a phone.</div>';
      return;
    }

    listEl.innerHTML = ids.map(function (id) {
      var p = state.room.players[id];
      var spaceCls = p.space === 'game' ? 'ok' : 'info';
      var statusCls = p.status === 'online' ? 'ok' : 'err';
      return '<div class="player-row">' +
        '<div class="player-main">' +
          '<strong>' + esc(p.name) + '</strong> ' +
          '<span class="pill ' + statusCls + '">' + esc(p.status) + '</span> ' +
          '<span class="pill ' + spaceCls + '">' + (p.space === 'game' ? 'In Game' : 'In Lobby') + '</span>' +
          (p.ready && p.space === 'lobby' ? ' <span class="pill ok">Ready</span>' : '') +
        '</div>' +
        '<div class="player-meta">' +
          'Route: <code>' + esc(p.via) + '</code> · ICE: <code>' + esc(p.ice) + '</code> · ' + esc(p.device) +
          (space === 'game' ? ' · <strong>Taps: ' + p.taps + '</strong>' : '') +
        '</div>' +
      '</div>';
    }).join('');
  }

  // =========================================================================
  // PHONE MODE
  // =========================================================================
  function joinFromPhone() {
    var code = $('phoneRoomInput').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 3) {
      alert('Enter the 4-letter room code shown on the screen.');
      return;
    }
    state.phone.name = $('phoneNameInput').value.trim() || state.phone.name;
    state.route = $('phoneRouteSelect').value;
    state.graceMs = parseInt($('phoneGraceSelect').value, 10) || 0;
    state.phone.ready = false;
    state.phone.joined = false;
    state.phone.inGrace = false;

    destroyActive();

    state.client = Net.createClient({
      code: code,
      route: state.route,
      graceMs: state.graceMs,
      onStatus: function (status, detail, inGrace) {
        state.phone.inGrace = !!inGrace;
        var badge = $('phoneStatusBadge');
        badge.textContent = status.toUpperCase() + (detail ? ' — ' + detail : '');
        badge.className = 'pill ' + (status === 'online' ? 'ok' : (status === 'grace' ? 'warn' : (status === 'error' ? 'err' : 'warn')));
        $('phoneGraceBanner').classList.toggle('hidden', !inGrace);
        if (inGrace) $('phoneGraceBanner').textContent = 'Brief drop — keeping controller live (' + detail + ')';
      },
      onConnect: function () {
        state.phone.joined = true;
        var dev = Net.getDeviceInfo();
        state.client.send({
          t: 'join',
          name: state.phone.name,
          device: dev.short
        });
        renderPhoneRoom();
      },
      onMessage: function (msg) {
        if (msg.t === 'state') {
          state.phone.roomSnapshot = {
            space: msg.space || 'lobby',
            totalTaps: msg.totalTaps || 0,
            players: Array.isArray(msg.players) ? msg.players : []
          };
          renderPhoneRoom();
        }
      },
      onMetrics: function (m) {
        renderMetrics(m);
      }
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
    if (!state.phone.joined) {
      banner.textContent = 'SPACE: NOT CONNECTED';
      banner.className = 'space-banner idle';
    } else {
      banner.textContent = space === 'game' ? 'SPACE: IN GAME' : 'SPACE: IN LOBBY';
      banner.className = 'space-banner ' + (space === 'game' ? 'in-game' : 'in-lobby');
    }

    $('phoneLobbyBox').classList.toggle('hidden', !state.phone.joined || space !== 'lobby');
    $('phoneGameBox').classList.toggle('hidden', !state.phone.joined || space !== 'game');
    $('phoneTotalTaps').textContent = String(snap.totalTaps || 0);
    $('btnPhoneReady').textContent = state.phone.ready ? 'Ready (tap to unready)' : 'Mark Ready';
    $('btnPhoneReady').classList.toggle('ok-btn', state.phone.ready);

    var listEl = $('phonePlayersList');
    if (!state.phone.joined) {
      listEl.innerHTML = '<div class="empty">Enter the room code from the screen and tap Join Room.</div>';
      return;
    }
    if (!snap.players.length) {
      listEl.innerHTML = '<div class="empty">Connected — waiting for room roster...</div>';
      return;
    }
    listEl.innerHTML = snap.players.map(function (p) {
      var spaceCls = p.space === 'game' ? 'ok' : 'info';
      var statusCls = p.status === 'online' ? 'ok' : 'err';
      return '<div class="player-row">' +
        '<div class="player-main">' +
          '<strong>' + esc(p.name) + '</strong> ' +
          '<span class="pill ' + statusCls + '">' + esc(p.status) + '</span> ' +
          '<span class="pill ' + spaceCls + '">' + (p.space === 'game' ? 'In Game' : 'In Lobby') + '</span>' +
          (p.ready && p.space === 'lobby' ? ' <span class="pill ok">Ready</span>' : '') +
        '</div>' +
        '<div class="player-meta">Route: <code>' + esc(p.via) + '</code>' +
          (space === 'game' ? ' · <strong>Taps: ' + (p.taps || 0) + '</strong>' : '') +
        '</div>' +
      '</div>';
    }).join('');
  }

  // =========================================================================
  // METRICS RENDERING & COPY
  // =========================================================================
  function getCurrentMetrics() {
    if (state.role === 'screen' && state.host) return state.host.metrics;
    if (state.role === 'phone' && state.client) return state.client.metrics;
    return null;
  }

  function renderMetrics(m) {
    var grid = $('metricsGrid');
    var errEl = $('metricsErrors');
    var logEl = $('metricsLog');

    if (!m) {
      grid.innerHTML = '<div class="metric-card"><div class="m-lbl">Status</div><div class="m-val">Idle</div></div>';
      errEl.innerHTML = '<div class="muted">None</div>';
      logEl.textContent = 'No session started yet.';
      return;
    }

    var rttText = m.rttCurrentMs !== null
      ? (m.rttCurrentMs + ' ms (avg ' + m.rttAvgMs + ', min ' + m.rttMinMs + '/max ' + m.rttMaxMs + ', jitter ' + (m.rttJitterMs != null ? m.rttJitterMs : '-') + ')')
      : 'n/a';
    var iceText = m.ice ? (m.ice.localType + ' -> ' + m.ice.remoteType + ' [' + m.ice.protocol + '] (' + m.ice.iceState + ')') : 'n/a';
    var ttcText = m.timeToFirstConnectMs !== null ? (m.timeToFirstConnectMs + ' ms') : (m.timeToOnlineMs !== null ? (m.timeToOnlineMs + ' ms (online)') : 'pending');

    var cards = [
      ['Role / Room', m.role.toUpperCase() + ' · ' + m.code],
      ['Status', m.status],
      ['Selected Route', m.route],
      ['Active Transport', m.activeTransport],
      ['Time to Connect', ttcText],
      ['Round-Trip Latency', rttText],
      ['ICE Candidate Pair', iceText],
      ['Messages (Tx / Rx / Err)', m.sent + ' / ' + m.received + ' / ' + m.sendErrors],
      ['Disconnects / Reconnects', m.disconnects + ' / ' + m.reconnects + (m.lastDisconnectAt ? (' (last ' + m.lastDisconnectAt + ')') : '')],
      ['Browser / Device', m.device.short + ' (' + m.device.viewport + ', net: ' + m.device.netType + ')'],
      ['Peer / Client ID', m.peerId || 'pending']
    ];

    grid.innerHTML = cards.map(function (c) {
      return '<div class="metric-card"><div class="m-lbl">' + esc(c[0]) + '</div><div class="m-val">' + esc(c[1]) + '</div></div>';
    }).join('');

    if (!m.errors.length) {
      errEl.innerHTML = '<div class="muted">No errors recorded.</div>';
    } else {
      errEl.innerHTML = m.errors.slice(-10).reverse().map(function (e) {
        return '<div class="err-item"><code>' + esc(e.time) + '</code> <strong>[' + esc(e.type) + ']</strong> ' + esc(e.msg) + '</div>';
      }).join('');
    }

    logEl.textContent = m.events.slice(-40).reverse().map(function (ev) {
      return ev.time + ' (+' + ev.relMs + 'ms) [' + ev.kind + '] ' + ev.msg;
    }).join('\n');
  }

  function buildReportText() {
    var m = getCurrentMetrics();
    if (!m) return 'No active session.';
    var payload = {
      exportedAt: new Date().toISOString(),
      role: m.role,
      roomCode: m.code,
      selectedRoute: m.route,
      activeTransport: m.activeTransport,
      status: m.status,
      peerId: m.peerId,
      timeToOnlineMs: m.timeToOnlineMs,
      timeToFirstConnectMs: m.timeToFirstConnectMs,
      rtt: {
        currentMs: m.rttCurrentMs,
        avgMs: m.rttAvgMs,
        minMs: m.rttMinMs,
        maxMs: m.rttMaxMs,
        jitterMs: m.rttJitterMs,
        samples: m.rttSamples.length
      },
      ice: m.ice,
      messages: { sent: m.sent, received: m.received, sendErrors: m.sendErrors },
      stability: { disconnects: m.disconnects, reconnects: m.reconnects, lastDisconnectAt: m.lastDisconnectAt },
      device: m.device,
      errors: m.errors,
      recentEvents: m.events.slice(-30)
    };
    return JSON.stringify(payload, null, 2);
  }

  // =========================================================================
  // WIRE EVENTS
  // =========================================================================
  function init() {
    var routeOptsHtml = Object.keys(Net.ROUTES).map(function (k) {
      var r = Net.ROUTES[k];
      return '<option value="' + esc(r.id) + '">' + esc(r.label) + '</option>';
    }).join('');
    $('screenRouteSelect').innerHTML = routeOptsHtml;
    $('phoneRouteSelect').innerHTML = routeOptsHtml;

    $('btnRoleScreen').onclick = function () { setRole('screen', true); };
    $('btnRolePhone').onclick = function () { setRole('phone', false); };

    $('screenRouteSelect').onchange = function () {
      state.route = $('screenRouteSelect').value;
      startScreen(state.host ? state.host.code : Net.makeCode());
    };
    $('btnNewRoom').onclick = function () {
      startScreen(Net.makeCode());
    };
    $('btnCopyLink').onclick = function () {
      if (!state.host) return;
      var url = buildJoinUrl(state.host.code, state.route);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          $('btnCopyLink').textContent = 'Copied!';
          setTimeout(function () { $('btnCopyLink').textContent = 'Copy Join Link'; }, 1500);
        });
      }
    };
    $('btnStartGame').onclick = function () {
      state.room.space = 'game';
      Object.keys(state.room.players).forEach(function (id) {
        state.room.players[id].space = 'game';
      });
      broadcastRoomState();
    };
    $('btnBackLobby').onclick = function () {
      state.room.space = 'lobby';
      Object.keys(state.room.players).forEach(function (id) {
        state.room.players[id].space = 'lobby';
        state.room.players[id].ready = false;
      });
      broadcastRoomState();
    };
    $('btnResetTaps').onclick = function () {
      state.room.totalTaps = 0;
      Object.keys(state.room.players).forEach(function (id) {
        state.room.players[id].taps = 0;
      });
      broadcastRoomState();
    };

    $('btnPhoneJoin').onclick = joinFromPhone;
    $('btnPhoneReconnect').onclick = function () {
      if (state.client) state.client.reconnect();
    };
    $('btnPhoneLeave').onclick = function () {
      destroyActive();
      state.phone.joined = false;
      $('phoneStatusBadge').textContent = 'LEFT';
      $('phoneStatusBadge').className = 'pill';
      renderPhoneRoom();
    };
    $('phoneGraceSelect').onchange = function () {
      state.graceMs = parseInt($('phoneGraceSelect').value, 10) || 0;
      if (state.client) state.client.setGraceMs(state.graceMs);
    };
    $('btnPhoneReady').onclick = function () {
      if (!state.client) return;
      state.phone.ready = !state.phone.ready;
      state.client.send({ t: 'ready', ready: state.phone.ready });
      renderPhoneRoom();
    };
    $('btnPhoneTap').onclick = function () {
      if (!state.client) return;
      state.client.send({ t: 'tap', ts: Date.now() });
    };

    $('btnPingBurst').onclick = function () {
      if (state.client) state.client.pingBurst(10);
    };
    $('btnCopyMetrics').onclick = function () {
      var txt = buildReportText();
      var box = $('copyFallbackBox');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          $('btnCopyMetrics').textContent = 'Copied Metrics!';
          setTimeout(function () { $('btnCopyMetrics').textContent = 'Copy Metrics JSON'; }, 1600);
        }).catch(function () {
          box.value = txt;
          box.classList.remove('hidden');
          box.select();
        });
      } else {
        box.value = txt;
        box.classList.remove('hidden');
        box.select();
      }
    };

    // Determine initial role from URL or device heuristic
    var roleParam = (Q.get('role') || '').toLowerCase();
    var hasRoom = !!Q.get('room');
    if (roleParam === 'screen') {
      setRole('screen', true);
    } else if (roleParam === 'phone' || hasRoom) {
      setRole('phone', hasRoom);
    } else {
      var isSmall = Math.min(window.innerWidth, window.innerHeight) < 640;
      setRole(isSmall ? 'phone' : 'screen', !isSmall);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
