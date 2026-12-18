/* v0.9.141 b5 UNIFIED TEAM-MENU LOBBY + CAMERA DIVE + DISPLAY/CONTROLLER SWITCH.
   - Single menu & lobby for both TV and Phone (no old black .zlob screen, no stuck "Connecting to the host...").
   - Team cards (Wolves / Foxes + coming soon) in center; side player list grouped by team with character overlay, founder badge, and live transport/ping.
   - Regular options right on the menu: Play, Invite a friend, Play the computer (always local on phone, never waits for TV), TV QR (tap to enlarge), Settings.
   - "This is a" bubbly Display/Monitor <-> Controller/Phone morph switch.
   - Scan-in loads player + founder identity onto the TV lobby and triggers Play & the dive (with quick 2.5s window + Wait button, or ?holdlobby=1).
   - Players trickle onto the ice during the dive; faceoff & clock wait until the camera reaches the ice; smooth TV dive ending. */
(function (root) {
  'use strict';
  var D = root.document, B = root.Bubble, T = root.THREE, R3 = root.Bubble3D;
  if (!B || B._bh141) return;
  B._bh141 = 1;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function qs(k) { var m = new RegExp('[?&]' + k + '=([^&]+)').exec(Q); return m ? decodeURIComponent(m[1]) : ''; }
  var F = B.F141 = B.F141 || {};
  var DEF = { menudim: .55, menuorbit: .12, menudive: 2.6, menulight: 1.2 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var LG = B.log141 = { version: 'b7' };
  var isPad = /pad/.test(location.pathname);
  var hasRoom = /[?&](table|room)=/.test(Q);
  var skip = /[?&]menu=0/.test(Q) || (/[?&]intro=0/.test(Q) && !/[?&]menusolo=1/.test(Q)) || /practice/.test(location.pathname);
  if (skip) { LG.skipped = 1; return; }

  var M = B.MENU141 = {
    state: 'menu', sel: 0, t: 0, dive: 0, orbitA: 0.6,
    sim: null, view: null, players: [], localMode: false,
    autoTimer: null, autoPaused: /[?&]holdlobby=1/.test(Q)
  };
  try { var sv = localStorage.getItem('bh141-team'); if (sv === '1') M.sel = 1; } catch (e) {}

  // ---------- sim capture + hold during menu & dive ----------
  var S = B.Sim.prototype, oStep = S.step;
  S.step = function (dt) {
    M.sim = this;
    if (M.state === 'menu' || M.state === 'blip' || M.state === 'dive' || M.state === 'hold' || holdAfter()) return;
    return oStep.apply(this, arguments);
  };

  // ---------- teams & identity ----------
  var TEAMS = [
    { id: 'wolves', name: 'Wolves', sub: 'Aggressive', col: '#e0344a', glow: '#ff5a6e', side: 0 },
    { id: 'foxes', name: 'Foxes', sub: 'Precision', col: '#2f7fe0', glow: '#4aa3ff', side: 1 }
  ];
  function logo(kind, col) {
    if (kind === 'wolves') return '<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M20 78 L24 40 L14 18 L36 30 L50 22 L64 30 L86 18 L76 40 L80 78 Q50 92 20 78 Z" fill="none" stroke="' + col + '" stroke-width="4" stroke-linejoin="round"/><path d="M36 52 l8 4 M64 52 l-8 4" stroke="' + col + '" stroke-width="4" stroke-linecap="round"/><path d="M44 68 Q50 74 56 68 L50 64 Z" fill="' + col + '"/><path d="M50 72 v8" stroke="' + col + '" stroke-width="3"/></svg>';
    return '<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M18 70 L22 30 L12 12 L38 28 L62 28 L88 12 L78 30 L82 70 Q50 94 18 70 Z" fill="none" stroke="' + col + '" stroke-width="4" stroke-linejoin="round"/><circle cx="38" cy="50" r="3.5" fill="' + col + '"/><circle cx="62" cy="50" r="3.5" fill="' + col + '"/><path d="M44 66 Q50 72 56 66 L50 62 Z" fill="' + col + '"/><path d="M30 62 Q40 70 50 64 Q60 70 70 62" stroke="' + col + '" stroke-width="2.5" fill="none"/></svg>';
  }
  function miniCharSvg(team, accent) {
    var j = team === 1 ? '#2f7fe0' : '#e0344a';
    var hi = team === 1 ? '#7ec0ff' : '#ff8a98';
    return '<svg viewBox="0 0 44 44" width="32" height="32">' +
      '<circle cx="22" cy="22" r="20" fill="#0d1428" stroke="' + (accent || hi) + '" stroke-width="2.5"/>' +
      '<path d="M11 37 Q22 28 33 37" fill="' + j + '"/>' +
      '<rect x="13" y="25" width="18" height="12" rx="6" fill="' + j + '" stroke="' + hi + '" stroke-width="1.2"/>' +
      '<circle cx="22" cy="16" r="7" fill="#f3d2b3"/>' +
      '<path d="M14.5 15 Q22 6 29.5 15 Z" fill="' + j + '"/>' +
      '<circle cx="19.5" cy="16.5" r="1.1" fill="#111"/><circle cx="24.5" cy="16.5" r="1.1" fill="#111"/>' +
      '<line x1="31" y1="24" x2="38" y2="38" stroke="#d8a267" stroke-width="2.4" stroke-linecap="round"/>' +
      '</svg>';
  }
  function deviceSvg(mode) {
    if (mode === 'tv') {
      // Bubbly TV / Monitor
      return '<svg class="devsvg" viewBox="0 0 96 76" width="64" height="52">' +
        '<defs><linearGradient id="tvg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#9ef8ff"/><stop offset="100%" stop-color="#2299dd"/></linearGradient></defs>' +
        '<rect x="8" y="8" width="80" height="50" rx="14" fill="url(#tvg)" stroke="#e6fcff" stroke-width="4"/>' +
        '<rect x="16" y="16" width="64" height="34" rx="8" fill="#0c1b36"/>' +
        '<ellipse cx="32" cy="24" rx="10" ry="3.5" fill="#ffffff44" transform="rotate(-12 32 24)"/>' +
        '<path d="M36 62 L60 62" stroke="#d8fdff" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M48 58 L48 62" stroke="#d8fdff" stroke-width="6" stroke-linecap="round"/>' +
        '</svg>';
    }
    // Bubbly Phone / Controller
    return '<svg class="devsvg" viewBox="0 0 76 96" width="46" height="56">' +
      '<defs><linearGradient id="phg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#a8ffda"/><stop offset="100%" stop-color="#19b885"/></linearGradient></defs>' +
      '<rect x="14" y="6" width="48" height="84" rx="16" fill="url(#phg)" stroke="#e8fff5" stroke-width="4"/>' +
      '<rect x="21" y="16" width="34" height="60" rx="8" fill="#0c1b36"/>' +
      '<circle cx="38" cy="82" r="3.2" fill="#e8fff5"/>' +
      '<ellipse cx="32" cy="25" rx="7" ry="3" fill="#ffffff44" transform="rotate(-18 32 25)"/>' +
      '</svg>';
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function myName() {
    var qn0 = qs('name'); if (qn0) return qn0.slice(0, 14);
    try {
      if (root.Acct && root.Acct.name) return String(root.Acct.name).slice(0, 14);
      var n = localStorage.getItem('ztp-mini-name');
      if (n) return n.slice(0, 14);
    } catch (e) {}
    return isPad ? 'Player' : 'TV Host';
  }
  function myFounder() {
    if (/[?&]founder=1/.test(Q)) return 'Founder';
    try {
      if (root.Acct && (root.Acct.founder || root.Acct.tier === 'founder')) return root.Acct.founderTitle || 'Founder';
      var f = localStorage.getItem('ztp-founder');
      if (f && f !== '0') return f === '1' ? 'Founder' : f.slice(0, 18);
    } catch (e) {}
    return '';
  }
  function myCid() {
    return (root.LSNet && root.LSNet.stableClientId) ? root.LSNet.stableClientId() : (localStorage.getItem('ztp-bh-cid') || 'local');
  }

  // ---------- CSS ----------
  var css = D.createElement('style');
  css.textContent = [
    '#m141{position:fixed;inset:0;z-index:12500;pointer-events:none;font-family:Fredoka,system-ui,sans-serif;color:#fff;transition:opacity .35s,transform .35s}',
    'body.m141on .zlob,body.m141on #ztpSetup,body.m141on #gprac,body.m141on #watchBtn,body.m141on #join,body.m141on #sc,body.m141on #sc2,body.m141on #bhMusic,body.m141on #bhMusicGear,body.m141on #bhReplayChip,body.m141on #buzz129,body.m141on #bhThumbChip,body.m141on #zinvB,body.m141on #ztpChip,body.m141on #fbBtn,body.m141on #ztpFbB,body.m141on #kjoin,body.m141on #bhLiveStats,body.m141on #bhScore,body.m141on #tv130,body.m141on #big,body.m141on #score,body.m141on #gstrip,body.m141on #ztppb,body.m141on #bhCam,body.m141on #mycol,body.m141on .b3rep,body.m141on .ht-l,body.m141on #mlMark,body.m141on #s123tv,body.m141on #s123tv *,body.m141on #rot>div,body.m141on #htBtn{visibility:hidden!important;pointer-events:none!important}',
    '#m141.blip{opacity:0;transform:scale(1.06)}',
    '#m141 .hit{pointer-events:auto}',
    '#m141arc{position:absolute;left:50%;top:2vh;transform:translateX(-50%);width:76vw;height:33vh}',
    '#m141arc .card{position:absolute;left:50%;top:50%;width:16.5vh;height:22vh;margin-left:-8.25vh;margin-top:-11vh;border-radius:2vh;background:#0b1020ee;border:.45vh solid #ffffff33;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:transform .35s,opacity .35s,box-shadow .35s;cursor:pointer;box-sizing:border-box}',
    '#m141arc .card .lg{width:9.5vh;height:9.5vh}',
    '#m141arc .card b{font-size:2.5vh;margin-top:.5vh}#m141arc .card small{font-size:1.65vh;opacity:.85}',
    '#m141arc .card.lock{background:#07090fcc;border-color:#ffffff24;cursor:default;filter:grayscale(.55)}',
    '#m141arc .card.lock .sil{width:8.5vh;height:8.5vh;border-radius:50%;background:#1a1f2e;opacity:.9}',
    '#m141arc .card.lock small{opacity:.6}',
    '#m141play{position:absolute;left:50%;top:79%;transform:translate(-50%,-50%);font:800 6.2vh Fredoka,sans-serif;padding:1.1vh 6.5vw;border-radius:5vh;border:.48vh solid #fff;background:#10162ad8;color:#fff;cursor:pointer;transition:box-shadow .3s,border-color .3s,transform .15s}',
    '#m141play:active{transform:translate(-50%,-50%) scale(.96)}',
    '#m141actions{position:absolute;left:50%;top:90.5%;transform:translate(-50%,-50%);display:flex;gap:1.4vh;align-items:center;justify-content:center;flex-wrap:wrap;max-width:60vw}',
    '#m141actions button{font:700 2vh Fredoka,sans-serif;padding:.9vh 1.8vh;border-radius:2.4vh;border:.28vh solid #ffffff44;background:#0d152ad8;color:#fff;cursor:pointer;white-space:nowrap;transition:background .2s,border-color .2s}',
    '#m141actions button:hover{background:#1b284d;border-color:#ffffff88}',
    '#m141actions button.cpu{border-color:#4ade80aa;color:#bbf7d0}',
    '#m141actions button.inv{border-color:#60a5faaa;color:#dbeafe}',
    // Side Lobby Player List
    '#m141lob{position:absolute;left:1.5vw;top:10.5vh;width:min(280px,24vw);max-height:56vh;overflow-y:auto;background:rgba(9,13,28,.86);border:2px solid #ffffff28;border-radius:16px;padding:10px 12px;box-sizing:border-box;backdrop-filter:blur(6px)}',
    '#m141lob .lhdr{display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:700;opacity:.85;margin-bottom:6px;letter-spacing:.03em}',
    '#m141lob .lbadge{font-size:11px;padding:2px 7px;border-radius:99px;background:#1e293b;color:#93c5fd}',
    '#m141lob .lbadge.ok{background:#14532d;color:#86efac}',
    '#m141lob .tgrp{margin-top:6px}',
    '#m141lob .tname{font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px;display:flex;align-items:center;gap:6px}',
    '#m141lob .tname.red{color:#ff6b7c}#m141lob .tname.blue{color:#60a5fa}',
    '#m141lob .prow{display:flex;align-items:center;gap:8px;background:#ffffff10;border-radius:10px;padding:5px 7px;margin-bottom:5px;border:1px solid #ffffff16}',
    '#m141lob .pinfo{flex:1;min-width:0;text-align:left}',
    '#m141lob .pname{font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#m141lob .pmeta{font-size:11px;opacity:.75;display:flex;gap:5px;align-items:center;flex-wrap:wrap}',
    '#m141lob .fchip{background:linear-gradient(#ffe27a,#f2b820);color:#3a2a00;font-weight:800;font-size:10px;padding:1px 6px;border-radius:99px}',
    '#m141lob .empty{font-size:12px;opacity:.55;padding:3px 4px}',
    '#m141auto{display:none;margin-top:6px;padding:6px 8px;border-radius:10px;background:#14532dcc;border:1px solid #4ade8088;font-size:12px;align-items:center;justify-content:space-between;gap:6px}',
    '#m141auto button{font:700 11px Fredoka,sans-serif;padding:3px 8px;border-radius:8px;border:1px solid #fff6;background:#0f172a;color:#fff;cursor:pointer}',
    // Profile founder badge bottom-left
    '#m141prof{position:absolute;left:1.5vw;bottom:2vh;width:20vh;text-align:center;cursor:pointer}',
    '#m141prof .av{width:14vh;height:18vh;margin:0 auto;transition:transform .2s}',
    '#m141prof .rib{position:relative;margin-top:-1.2vh;background:linear-gradient(#ffe27a,#f2b820);color:#3a2a00;font-weight:800;font-size:1.9vh;padding:.7vh .6vw;border-radius:.6vh;box-shadow:0 .4vh 1vh #0008}',
    // QR top-right (TV)
    '#m141qr{position:absolute;right:1.5vw;top:1.5vh;width:13.5vh;pointer-events:auto;cursor:pointer;transition:all .25s;background:#fff;border-radius:1.2vh;padding:.7vh;box-sizing:border-box;color:#111;text-align:center}',
    '#m141qr canvas,#m141qr img{width:100%!important;height:auto!important;display:block}',
    '#m141qr .qcap{font-size:1.3vh;font-weight:700;color:#1e293b;margin-top:.4vh;line-height:1.15}',
    '#m141qr.big{position:fixed!important;left:50%!important;top:50%!important;right:auto!important;bottom:auto!important;transform:translate(-50%,-50%);width:min(78vw,78vh)!important;z-index:20;box-shadow:0 0 0 100vmax #000b}',
    // Display / Controller morph switch (bottom-right)
    '#m141dev{position:absolute;right:1.8vw;bottom:2.2vh;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 14px;border-radius:22px;background:rgba(12,20,42,.88);border:2.5px solid #7dd3fc88;cursor:pointer;box-shadow:0 0 24px #38bdf844;transition:transform .28s cubic-bezier(.34,1.56,.64,1),border-color .25s,box-shadow .25s;user-select:none}',
    '#m141dev:hover{transform:scale(1.05);border-color:#bae6fd}',
    '#m141dev.morph{transform:scale(.82) rotate(-10deg)}',
    '#m141dev .dtop{font-size:12px;font-weight:700;opacity:.85;letter-spacing:.03em;color:#bae6fd}',
    '#m141dev .dico{display:flex;align-items:center;justify-content:center;min-height:56px;transition:transform .28s ease}',
    '#m141dev .dlbl{font-size:15px;font-weight:800;color:#fff;letter-spacing:.02em}',
    '#m141dev .dsub{font-size:10px;opacity:.7;color:#94a3b8}',
    // Settings gear top-left
    '#m141set{position:absolute;left:1.5vw;top:1.5vh;width:6.6vh;height:6.6vh;border-radius:50%;background:#10162acc;border:.32vh solid #ffffff55;color:#fff;font-size:3.3vh;cursor:pointer}',
    '#m141panel{position:absolute;left:1.5vw;top:9.5vh;width:33vh;background:#0b1020f5;border:.3vh solid #ffffff44;border-radius:1.6vh;padding:1.5vh;display:none;font-size:1.9vh;z-index:15}',
    '#m141panel .row{margin:.8vh 0;display:flex;gap:.6vh;align-items:center;flex-wrap:wrap}',
    '#m141panel button{font:700 1.8vh Fredoka,sans-serif;padding:.6vh 1.1vh;border-radius:1vh;border:.25vh solid #ffffff55;background:#1a2340;color:#fff;cursor:pointer}',
    '#m141panel button.on{background:#ffd24a;color:#111}',
    // Portrait phone layout
    '@media (orientation:portrait){',
    '#m141arc{top:1vh;width:100vw;height:31vh}',
    '#m141arc .card{width:42vw;height:28vh;margin-left:-21vw;margin-top:-14vh}',
    '#m141arc .card .lg{width:20vw;height:20vw}',
    '#m141lob{left:3vw;top:33vh;width:94vw;max-height:24vh}',
    '#m141play{top:67%;font-size:5.2vh}',
    '#m141actions{top:77.5%;max-width:94vw}',
    '#m141prof{left:2.5vw;bottom:1.5vh;width:28vw}#m141prof .av{width:18vw;height:22vw}',
    '#m141dev{right:2.5vw;bottom:1.5vh;padding:7px 11px}',
    '#m141qr{right:3vw;top:1.5vh;width:18vw}',
    '}'
  ].join('\n');
  D.head.appendChild(css);

  var devMode = isPad ? 'phone' : 'tv';
  var root_ = D.createElement('div'); root_.id = 'm141';
  root_.innerHTML =
    '<div id="m141arc" class="hit"></div>' +
    '<div id="m141lob" class="hit">' +
      '<div class="lhdr"><span>Lobby</span><span id="m141lbadge" class="lbadge">' + (isPad ? (hasRoom ? 'Connecting…' : 'Solo Ready') : 'Room Ready') + '</span></div>' +
      '<div id="m141llist"></div>' +
      '<div id="m141auto"><span id="m141autotxt">Starting…</span><button id="m141wait">Wait</button></div>' +
    '</div>' +
    '<button id="m141play" class="hit">Play</button>' +
    '<div id="m141actions" class="hit">' +
      '<button id="m141inv" class="inv">🔗 Invite a friend</button>' +
      '<button id="m141cpu" class="cpu">🤖 Play the computer</button>' +
    '</div>' +
    '<div id="m141prof" class="hit"><div class="av"></div><div class="rib"></div></div>' +
    (isPad ? '' : '<div id="m141qr" class="hit"></div>') +
    '<div id="m141dev" class="hit" title="Switch between Display and Controller">' +
      '<div class="dtop">This is a</div>' +
      '<div class="dico" id="m141dico">' + deviceSvg(devMode) + '</div>' +
      '<div class="dlbl" id="m141dlbl">' + (isPad ? 'Controller' : 'Display') + '</div>' +
      '<div class="dsub">tap to switch</div>' +
    '</div>' +
    '<button id="m141set" class="hit">&#9881;</button>' +
    '<div id="m141panel" class="hit"></div>';

  function mount() { if (!D.body) return setTimeout(mount, 50); D.body.appendChild(root_); build(); }

  var arc, cards = [];
  var SLOTS = [{ lock: 'yellow', col: '#b3a93a' }, { team: 0 }, { team: 1 }, { lock: 'green', col: '#3a9a62' }];

  function build() {
    arc = D.getElementById('m141arc');
    SLOTS.forEach(function (s, i) {
      var c = D.createElement('div'); c.className = 'card' + (s.lock ? ' lock' : '');
      if (s.lock) c.innerHTML = '<div class="sil" style="background:' + s.col + '55"></div><b style="opacity:.5">???</b><small>coming soon</small>';
      else {
        var t = TEAMS[s.team];
        c.innerHTML = '<div class="lg">' + logo(t.id, t.glow) + '</div><b style="color:' + t.glow + '">' + t.name + '</b><small>' + t.sub + '</small>';
        c.style.borderColor = t.col;
        c.onclick = function () { setSel(s.team); };
      }
      c._slot = i; arc.appendChild(c); cards.push(c);
    });
    layout();
    D.getElementById('m141play').onclick = function () {
      if (isPad && hasRoom && !M.localMode && root.BHP && BHP.sendLobbyStart) BHP.sendLobbyStart();
      play();
    };
    D.getElementById('m141inv').onclick = function (e) {
      e.stopPropagation();
      var code = (root.BHT && BHT.host && BHT.host.code) || (root.BHP && BHP.room) || qs('table') || qs('room') || '';
      var url = location.href.replace(/[^/]*([?#].*)?$/, '') + 'pad_v09141_b7.html' + (code ? '?table=' + code + '&g=hockey' : '');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).catch(function () {});
      }
      var btn = D.getElementById('m141inv');
      var orig = btn.textContent;
      btn.textContent = code ? '✅ Link copied (' + code + ')' : '✅ Link copied';
      setTimeout(function () { btn.textContent = orig; }, 1800);
      var z = D.getElementById('zinvB'); if (z) z.click();
      LG.inviteClicks = (LG.inviteClicks || 0) + 1;
    };
    D.getElementById('m141cpu').onclick = function (e) {
      e.stopPropagation();
      LG.playCpuClicks = (LG.playCpuClicks || 0) + 1;
      // b7 fix: if this phone is joined to a TV, keep the connection and start the shared TV game vs computer!
      if (isPad && hasRoom && !M.localMode && root.BHP && BHP.room && BHP.sendLobbyStart) {
        LG.playCpuSharedTv = (LG.playCpuSharedTv || 0) + 1;
        BHP.sendLobbyStart('cpu', M.sel);
        play();
        return;
      }
      M.localMode = true;
      if (isPad && root.BHP && BHP.playComputer) {
        BHP.playComputer(M.sel);
      }
      play();
    };
    D.getElementById('m141wait').onclick = function (e) {
      e.stopPropagation();
      M.autoPaused = true;
      if (M.autoTimer) { clearInterval(M.autoTimer); M.autoTimer = null; }
      var ab = D.getElementById('m141auto'); if (ab) ab.style.display = 'none';
    };

    // Display / Controller morph switch
    var devBtn = D.getElementById('m141dev');
    devBtn.onclick = function () {
      var next = devMode === 'tv' ? 'phone' : 'tv';
      devMode = next;
      devBtn.classList.add('morph');
      setTimeout(function () {
        D.getElementById('m141dico').innerHTML = deviceSvg(next);
        D.getElementById('m141dlbl').textContent = next === 'tv' ? 'Display' : 'Controller';
        devBtn.classList.remove('morph');
      }, 150);
      LG.devSwitch = next;
      setTimeout(function () {
        var extra = (/[?&]local=1/.test(Q) ? '&local=1' : '');
        if (next === 'phone') {
          var code = (root.BHT && BHT.host && BHT.host.code) || qs('table') || qs('room') || '';
          location.href = 'pad_v09141_b5.html' + (code ? '?table=' + code + '&g=hockey' + extra : (extra ? '?' + extra.slice(1) : ''));
        } else {
          location.href = 'index_v09141_b5.html?tv=1' + extra;
        }
      }, 420);
    };

    buildProfile();
    buildSettings();

    // Swipe / arrows
    var x0 = null;
    arc.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
    arc.addEventListener('pointerup', function (e) { if (x0 == null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) setSel(dx < 0 ? 1 : 0); });
    root.addEventListener('keydown', function (e) { if (M.state !== 'menu') return; if (e.key === 'ArrowLeft') setSel(0); if (e.key === 'ArrowRight') setSel(1); if (e.key === 'Enter') play(); });

    // QR clone on TV
    if (!isPad) {
      var q = D.getElementById('join'), box = D.getElementById('m141qr');
      if (q && box) {
        var cl = q.cloneNode(true); cl.id = 'm141qrc'; cl.style.position = 'static';
        box.appendChild(cl);
        var cap = D.createElement('div'); cap.className = 'qcap'; cap.textContent = 'Scan with phone';
        box.appendChild(cap);
        setInterval(syncQR, 1200); syncQR();
      }
      if (box) {
        box.onclick = function (e) { e.stopPropagation(); box.classList.toggle('big'); LG.qrTaps = (LG.qrTaps || 0) + 1; };
        D.addEventListener('pointerdown', function (e) { if (box.classList.contains('big') && !box.contains(e.target)) { box.classList.remove('big'); e.stopPropagation(); e.preventDefault(); } }, true);
      }
    }

    renderLobby([]);
    if (isPad && hasRoom && root.BHP && BHP.sendLobbyTeam) {
      var sendId = function () { if (!M.localMode && root.BHP && BHP.sendLobbyTeam) BHP.sendLobbyTeam(M.sel, myName(), myFounder()); };
      setTimeout(sendId, 200); setTimeout(sendId, 900);
    }
    LG.built = 1;
  }

  function syncQR() {
    var q = D.getElementById('join'), cl = D.getElementById('m141qrc');
    if (!q || !cl) return;
    var a = q.querySelector('canvas'), b = cl.querySelector('canvas');
    if (a && b) { b.width = a.width; b.height = a.height; b.getContext('2d').drawImage(a, 0, 0); }
    else if (q.innerHTML !== cl.innerHTML && !a) cl.innerHTML = q.innerHTML;
  }

  function portrait() { return innerHeight > innerWidth; }
  function layout() {
    var port = portrait(), sel = M.sel;
    cards.forEach(function (c) {
      var i = c._slot, team = SLOTS[i].team, isSel = team === sel, rel;
      if (SLOTS[i].lock) rel = SLOTS[i].lock === 'yellow' ? -(sel + 1) : (2 - sel);
      else rel = team - sel === 0 ? 0 : (team - sel) * 1.0;
      var ang = rel * (port ? 0 : 16);
      var tx, ty, sc, op;
      if (port) { tx = rel * 48; ty = Math.abs(rel) * 2; sc = rel === 0 ? 1 : .8; }
      else { tx = rel * 15; ty = Math.abs(rel) * 3 - (rel === 0 ? 2 : 0); sc = rel === 0 ? 1.1 : (Math.abs(rel) > 1 ? .78 : .9); }
      op = rel === 0 ? 1 : SLOTS[i].lock ? .62 : (Math.abs(rel) > 1 ? .38 : .62);
      if (SLOTS[i].lock && !port && Math.abs(rel) > 1) sc = .86;
      c.style.transform = 'translate(' + tx + (port ? 'vw' : 'vh') + ',' + ty + 'vh) rotate(' + ang + 'deg) scale(' + sc + ')';
      c.style.opacity = op; c.style.zIndex = rel === 0 ? 5 : 3 - Math.abs(rel);
      if (team != null) c.style.boxShadow = isSel ? '0 0 4vh ' + TEAMS[team].glow + ', 0 1vh 3vh #000a' : 'none';
    });
    var pb = D.getElementById('m141play');
    if (pb) { var t = TEAMS[sel]; pb.style.boxShadow = '0 0 5vh ' + t.glow; pb.style.borderColor = t.glow; }
    paintAvatar();
  }

  function setSel(t) {
    if (M.state !== 'menu') return;
    M.sel = t;
    try { localStorage.setItem('bh141-team', String(t)); } catch (e) {}
    layout();
    LG.swaps = (LG.swaps || 0) + 1;
    if (isPad && hasRoom && !M.localMode && root.BHP && BHP.sendLobbyTeam) {
      BHP.sendLobbyTeam(t, myName(), myFounder());
    }
  }
  root.addEventListener('resize', function () { if (cards.length) layout(); });

  // ---------- Lobby list rendering & API ----------
  var lastJoinCount = 0;
  function renderLobby(players, meta) {
    M.players = players || [];
    var listEl = D.getElementById('m141llist');
    var badge = D.getElementById('m141lbadge');
    if (!listEl) return;

    if (meta && meta.badge && badge) {
      badge.textContent = meta.badge;
      badge.className = 'lbadge' + (meta.ok ? ' ok' : '');
    }

    // If a founder scanned in on TV, surface their founder identity on the TV ribbon too
    if (!isPad) {
      var fp = M.players.filter(function (p) { return p && p.founder; })[0];
      if (fp) {
        var rib = D.querySelector('#m141prof .rib');
        if (rib) rib.textContent = '★ ' + fp.founder + ' · ' + fp.name;
      }
    }

    var myId = myCid();
    function groupHtml(teamIdx, title, cls) {
      var grp = M.players.filter(function (p) { return p && p.tm === teamIdx; });
      var rows = grp.length ? grp.map(function (p) {
        var isMe = p.cid && p.cid === myId;
        var tr = p.transport === 'peerjs' ? 'direct' : (p.transport === 'firebase-relay' ? 'relay' : (p.transport || ''));
        var ping = p.rttMs != null ? (p.rttMs + 'ms') : '';
        var sub = [tr, ping].filter(Boolean).join(' · ');
        return '<div class="prow" data-cid="' + esc(p.cid || p.id || '') + '">' +
          miniCharSvg(teamIdx, p.col) +
          '<div class="pinfo">' +
            '<div class="pname">' + esc(p.name || 'Player') + (isMe ? ' <small style="opacity:.7">(you)</small>' : '') + '</div>' +
            '<div class="pmeta">' +
              (p.founder ? '<span class="fchip">★ ' + esc(p.founder) + '</span>' : '') +
              (sub ? '<span>' + esc(sub) + '</span>' : '') +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('') : '<div class="empty">Computer fills open spots</div>';
      return '<div class="tgrp"><div class="tname ' + cls + '">' + title + ' (' + grp.length + ')</div>' + rows + '</div>';
    }
    listEl.innerHTML = groupHtml(0, 'Wolves', 'red') + groupHtml(1, 'Foxes', 'blue');

    // TV scan-in auto-start countdown (2.5s after a new phone joins, unless paused or ?holdlobby=1)
    if (!isPad && M.state === 'menu' && !M.autoPaused && M.players.length > 0 && M.players.length !== lastJoinCount) {
      lastJoinCount = M.players.length;
      if (M.autoTimer) clearInterval(M.autoTimer);
      var left = 2.5;
      var ab = D.getElementById('m141auto'), at = D.getElementById('m141autotxt');
      if (ab && at) { ab.style.display = 'flex'; at.textContent = 'Starting in ' + Math.ceil(left) + 's…'; }
      M.autoTimer = setInterval(function () {
        if (M.state !== 'menu' || M.autoPaused) { clearInterval(M.autoTimer); M.autoTimer = null; if (ab) ab.style.display = 'none'; return; }
        left -= 0.25;
        if (at) at.textContent = 'Starting in ' + Math.max(1, Math.ceil(left)) + 's…';
        if (left <= 0) {
          clearInterval(M.autoTimer); M.autoTimer = null;
          if (ab) ab.style.display = 'none';
          LG.scanAutoStart = 1;
          play();
        }
      }, 250);
    }
  }

  M.updateLobby = renderLobby;
  M.remoteStart = function () { if (M.state === 'menu') { LG.remoteStart = 1; play(); } };
  M.myName = myName;
  M.myFounder = myFounder;

  // ---------- profile ----------
  function paintAvatar() {
    var av = D.querySelector('#m141prof .av'); if (!av) return;
    var j = M.sel === 0 ? '#d82b3f' : '#256bd6', h = M.sel === 0 ? '#ff6a7a' : '#6cb4ff';
    av.innerHTML = '<svg viewBox="0 0 120 160" width="100%" height="100%">' +
      '<ellipse cx="60" cy="145" rx="34" ry="8" fill="#0006"/>' +
      '<rect x="34" y="95" width="20" height="42" rx="6" fill="#182238"/><rect x="66" y="95" width="20" height="42" rx="6" fill="#182238"/>' +
      '<path d="M24 62 Q60 48 96 62 L90 105 L30 105 Z" fill="' + j + '" stroke="' + h + '" stroke-width="3"/>' +
      '<rect x="28" y="88" width="64" height="8" fill="#fff"/>' +
      '<circle cx="60" cy="36" r="20" fill="#f3d2b3"/>' +
      '<path d="M38 34 Q60 12 82 34 Z" fill="' + j + '"/>' +
      '<circle cx="52" cy="36" r="2.6" fill="#111"/><circle cx="68" cy="36" r="2.6" fill="#111"/>' +
      '<path d="M52 46 Q60 51 68 46" stroke="#7a3e28" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
      '<line x1="92" y1="70" x2="112" y2="142" stroke="#c89258" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M110 140 L118 148 L96 150 Z" fill="#222"/></svg>';
  }
  function buildProfile() {
    var rib = D.querySelector('#m141prof .rib');
    var f = myFounder();
    var nm = myName();
    rib.textContent = f ? ('★ ' + f + ' · ' + nm) : (nm || 'Player');
    paintAvatar();
    D.getElementById('m141prof').onclick = function () {
      var cur = myName();
      var nv = prompt('Your player name:', cur);
      if (nv && nv.trim()) {
        nv = nv.trim().slice(0, 14);
        try { localStorage.setItem('ztp-mini-name', nv); } catch (e) {}
        rib.textContent = f ? ('★ ' + f + ' · ' + nv) : nv;
        if (isPad && root.BHP && BHP.sendLobbyTeam) BHP.sendLobbyTeam(M.sel, nv, f);
      }
      LG.profileTaps = (LG.profileTaps || 0) + 1;
    };
  }

  // ---------- settings ----------
  function buildSettings() {
    var pan = D.getElementById('m141panel');
    pan.innerHTML =
      '<div class="row"><b>Period</b>' +
        [60, 120, 180].map(function (s) { return '<button data-plen="' + s + '">' + (s / 60) + 'm</button>'; }).join('') +
      '</div>' +
      '<div class="row"><b>Periods</b>' +
        [1, 3].map(function (n) { return '<button data-pn="' + n + '">' + n + '</button>'; }).join('') +
      '</div>' +
      '<div class="row"><button data-snd="1">Sound</button><button data-hap="1">Haptics</button></div>' +
      '<div class="row"><button data-prac="1">🥅 Goalie Practice</button></div>';
    pan.onclick = function (e) {
      var b = e.target; if (!b || b.tagName !== 'BUTTON') return;
      if (b.dataset.plen) { try { localStorage.setItem('bh141-plen', b.dataset.plen); } catch (x) {} }
      if (b.dataset.pn) { try { localStorage.setItem('bh141-pn', b.dataset.pn); } catch (x) {} }
      if (b.dataset.snd) { var s = localStorage.getItem('bh141-sound') !== '0'; try { localStorage.setItem('bh141-sound', s ? '0' : '1'); } catch (x) {} }
      if (b.dataset.hap) { var h = localStorage.getItem('bh141-hap') !== '0'; try { localStorage.setItem('bh141-hap', h ? '0' : '1'); } catch (x) {} }
      if (b.dataset.prac) { location.href = 'practice_v09141_b5.html'; return; }
      applySettings();
    };
    D.getElementById('m141set').onclick = function () { pan.style.display = pan.style.display === 'block' ? 'none' : 'block'; };
    applySettings();
  }
  function applySettings() {
    var snd = localStorage.getItem('bh141-sound') !== '0';
    if (!snd) root.BH_MUTE = true; else if (root.BH_MUTE && M.state === 'menu') root.BH_MUTE = false;
    var hap = localStorage.getItem('bh141-hap') !== '0';
    if (B.F137 && !hap) B.F137.hapgain = 0;
    var pl = +(localStorage.getItem('bh141-plen') || 0), pn = +(localStorage.getItem('bh141-pn') || 0);
    if (B.PER) {
      if (pl && !/[?&]plen=/.test(Q)) B.PER.len = pl;
      if (pn && !/[?&]pn=/.test(Q)) B.PER.n = pn;
      var s = M.sim; if (s && (M.state === 'menu' || M.state === 'blip') && B.PER.on && pl) s.time = B.PER.len;
    }
    var pan = D.getElementById('m141panel');
    if (pan) {
      [].forEach.call(pan.querySelectorAll('button'), function (b) {
        if (b.dataset.plen) b.classList.toggle('on', +b.dataset.plen === (pl || (B.PER ? B.PER.len : 180)));
        if (b.dataset.pn) b.classList.toggle('on', +b.dataset.pn === (pn || (B.PER ? B.PER.n : 3)));
        if (b.dataset.snd) b.classList.toggle('on', snd);
        if (b.dataset.hap) b.classList.toggle('on', hap);
      });
    }
  }

  // ---------- play & dive ----------
  function hide() { root_.style.display = 'none'; }
  function play() {
    if (M.state !== 'menu') return;
    if (M.autoTimer) { clearInterval(M.autoTimer); M.autoTimer = null; }
    M.state = 'blip'; M.played141 = 1; M.playAt = performance.now(); LG.play = ts();
    root_.classList.add('blip'); LG.played = (LG.played || 0) + 1;
    // TV notifies all connected phones to start simultaneously
    if (!isPad && root.BHT && BHT.broadcastStart) BHT.broadcastStart();
    setTimeout(function () {
      hide(); M.state = 'dive'; M.dive = 0;
      var su = D.getElementById('ztpSetup'); if (su && su.parentNode) su.parentNode.removeChild(su);
      var s = M.sim;
      if (s && (!hasRoom || M.localMode || !isPad)) {
        // On TV: keep connected phones' teams human; if no phones joined, selected team = human
        if (!isPad && root.BHT && BHT.plist && BHT.plist.length > 0) {
          s.reset();
        } else {
          var h = M.sel; s.ai = [h !== 0, h !== 1]; M.enforce = 4; s.reset(); s.ai = [h !== 0, h !== 1];
        }
      }
      try { if (isPad && root.BHP && BHP.setTeam141) { LG.padTeam = BHP.setTeam141(M.sel) ? BHP.team141 : 'refused'; } } catch (e) {}
      // Start entrance intro immediately as dive begins so players trickle onto the ice during the dive
      try {
        if (root.BHI && !BHI.on() && M.view) {
          LG.introStarted = BHI.start(M.view, root.ZTP ? ZTP.mode() : 'family');
        }
      } catch (e) { LG.introErr = String(e); }
      setTimeout(function () {
        try { if (root.BHI && !BHI.on() && !BHI.done() && M.view && M.view.pl) BHI.start(M.view, root.ZTP ? ZTP.mode() : 'family'); } catch (e) {}
      }, 220);
      applySettings();
    }, 340);
  }

  // Hold faceoff & game clock until BOTH dive and entrance intro finish
  var holdUntil = 0;
  function holdAfter() {
    if (M.state !== 'play' && M.state !== 'release') return false;
    if (M.state === 'play' && !M.played141) return false;
    var introOn = !!(root.BHI && BHI.on());
    if (introOn) return true;
    if (performance.now() < holdUntil) return true;
    if (!LG.clockStart) { LG.clockStart = ts(); M.state = 'release'; }
    return false;
  }
  function ts() { return +(performance.now() / 1000).toFixed(2); }

  // ---------- camera orbit & smooth dive ----------
  var cam141 = null, from = null, lit = null, dimmed = [], playC0 = null, introStart = null;
  function centre(v) { var L = B.GEO ? B.GEO.L : 2; return v.G.localToWorld(new T.Vector3(L / 2, 0, .5)); }
  function orbitPose(v, dt) {
    M.orbitA += dt * F.menuorbit * 2;
    var c = centre(v), r = 5.2, h = 2.6;
    var p = new T.Vector3(c.x + Math.sin(M.orbitA) * r, h, c.z + Math.cos(M.orbitA) * r * .8);
    return { p: p, look: c.clone().add(new T.Vector3(0, .1, 0)) };
  }
  function dimBar(v) {
    if (M.dimDone || !v.scene) return; M.dimDone = 1;
    var f = F.menudim;
    v.scene.traverse(function (o) {
      if (!o.isMesh && !o.isSkinnedMesh) return; var m = o.material; if (!m || !m.color || m._m141) return;
      var nm = (o.name || '') + ' ' + (o.parent && o.parent.name || '');
      if (/rink|ice|player|goal|net|board|puck/i.test(nm)) return;
      m = m.clone(); m._m141 = 1; m.color.multiplyScalar(f); o.material = m; dimmed.push(m);
    });
    if (F.menulight > 0) { lit = new T.PointLight(0xdff0ff, F.menulight, 3.2, 1.4); var c = centre(v); lit.position.set(c.x, .25, c.z); v.scene.add(lit); }
  }
  function undim() { dimmed.forEach(function (m) { m.color.multiplyScalar(1 / F.menudim); }); dimmed = []; if (lit) { lit.parent && lit.parent.remove(lit); lit = null; } }
  function hookIntro() {
    if (!root.BHI || BHI._m141cam) return; BHI._m141cam = 1;
    var oc = BHI.cam;
    BHI.cam = function (r, c0) { if (c0) playC0 = c0; var out = oc.apply(this, arguments); if (out && !introStart && BHI.on() && BHI.time() < .6) introStart = out; return out; };
  }
  function snap(c) { c.updateMatrixWorld(true); var q = new T.Quaternion(); c.getWorldQuaternion(q); return { p: c.getWorldPosition(new T.Vector3()), q: q, up: c.up.clone(), fov: c.fov, ortho: !!c.isOrthographicCamera, cam: c }; }
  function perspFor(v, t) {
    var c = t.cam, hh = Math.abs(c.top - c.bottom) / (c.zoom || 1);
    var dist = t.p.distanceTo(centre(v));
    var fov = 2 * Math.atan(hh / 2 / Math.max(.01, dist)) * 180 / Math.PI;
    return { fov: Math.max(10, Math.min(90, fov)) };
  }
  function hookGL(v) {
    if (!v.gl || v.gl._m141) return; v.gl._m141 = 1; M.view = v;
    var oR = v.gl.render.bind(v.gl);
    v.gl.render = function (scene, cam) {
      try {
        hookIntro();
        var introOn = !!(root.BHI && BHI.on());
        if (scene === v.scene && !introOn && M.state === 'menu') playC0 = cam;
        var hold = M.state === 'hold';
        if (scene === v.scene && (M.state === 'menu' || M.state === 'blip' || M.state === 'dive' || hold)) {
          if (!cam141) cam141 = new T.PerspectiveCamera(45, 1, .05, 200);
          var aspect = cam.aspect || (innerWidth / innerHeight);
          if (hold) {
            if (!introOn || !isPad) { M.state = 'play'; undim(); LG.holdEnd = 1; return oR(scene, cam); }
            var pc = (playC0 && playC0.isOrthographicCamera) ? playC0 : (v.ortho || playC0 || cam);
            return oR(scene, pc);
          }
          dimBar(v);
          var now = performance.now(); var dt = Math.min(.05, v._dt || .016);
          var o = orbitPose(v, dt);
          cam141.aspect = aspect; cam141.fov = portrait() ? 62 : 45; cam141.near = .05; cam141.far = 200; cam141.updateProjectionMatrix();
          if (M.state !== 'dive') { from = null; cam141.position.copy(o.p); cam141.up.set(0, 1, 0); cam141.lookAt(o.look); cam141.updateMatrixWorld(true); return oR(scene, cam141); }
          if (!from) from = { p: cam141.position.clone(), q: cam141.quaternion.clone(), fov: cam141.fov, wall: now };
          M.dive += dt;
          var prog = Math.max(M.dive / F.menudive, (now - from.wall) / 1000 / (F.menudive * 1.6));
          var u = Math.min(1, prog), e = u * u * (3 - 2 * u);
          // Smooth TV dive ending: track the live active camera on the final approach so u===1 hands off with zero snap
          var T0 = null, endOrtho = false;
          if (isPad) { if (playC0) { T0 = snap(playC0); endOrtho = T0.ortho; } }
          else { var liveTarget = cam || introStart || playC0; if (liveTarget) T0 = snap(liveTarget); }
          if (!T0) { cam141.position.copy(from.p); cam141.quaternion.copy(from.q); return oR(scene, cam141); }
          var tfov = T0.fov || 45;
          if (endOrtho) tfov = perspFor(v, T0).fov;
          var c = centre(v);
          if (!isPad) {
            if (!from.hi) { var cc = centre(v); from.hi = cc.clone(); from.hi.y = Math.max(from.p.y, T0.p.y) + 2.2; }
            var e1 = Math.min(1, e / .55), e2 = Math.max(0, (e - .55) / .45);
            e1 = e1 * e1 * (3 - 2 * e1); e2 = e2 * e2 * (3 - 2 * e2);
            if (e < .55) cam141.position.copy(from.p).lerp(from.hi, e1); else cam141.position.copy(from.hi).lerp(T0.p, e2);
          } else cam141.position.copy(from.p).lerp(T0.p, e);
          var axW = v.G.localToWorld(new T.Vector3(1, 0, 0)).sub(v.G.localToWorld(new T.Vector3(0, 0, 0))).normalize();
          function upOf(q) { return new T.Vector3(0, 1, 0).applyQuaternion(q); }
          function lookOf(p, q) { return new T.Vector3(0, 0, -1).applyQuaternion(q).multiplyScalar(3).add(p); }
          var k2 = Math.max(0, (e - .55) / .45); k2 = k2 * k2 * (3 - 2 * k2);
          var lA = o.look, uA = upOf(from.q);
          var lB = c.clone().add(new T.Vector3(0, .05, 0)), uB = axW.clone();
          var lC = isPad ? lB : lookOf(T0.p, T0.q), uC = isPad ? uB : upOf(T0.q);
          var lk = lA.clone().lerp(lB, Math.min(1, e / .35)), upv = uA.clone().lerp(uB, Math.min(1, e / .35));
          if (k2 > 0) { lk.lerp(lC, k2); upv.lerp(uC, k2); }
          if (upv.lengthSq() < 1e-6) upv.copy(uB);
          cam141.up.copy(upv.normalize()); cam141.lookAt(lk); cam141.updateMatrixWorld(true);
          cam141.fov = from.fov + (tfov - from.fov) * e; cam141.updateProjectionMatrix(); cam141.updateMatrixWorld(true);
          if (u >= 1) {
            LG.diveDone = 1; LG.diveEnd = ts(); holdUntil = performance.now() + 350;
            LG.target = isPad ? (endOrtho ? 'play-ortho' : 'play') : 'live-cam';
            if (isPad && introOn) { M.state = 'hold'; return oR(scene, playC0 || cam); }
            M.state = 'play'; undim(); return oR(scene, cam);
          }
          return oR(scene, cam141);
        }
        if (scene === v.scene && M.state === 'play' && dimmed.length) undim();
      } catch (x) { if (!LG.camErr) LG.camErr = String(x && x.stack || x); }
      return oR(scene, cam);
    };
  }
  function findView() { var v = (root.BHT && root.BHT.R3) || (root.BHP && root.BHP.R3) || root.R3 || root.BH_GK; if (v && v.gl) hookGL(v); }
  setInterval(function () {
    findView();
    if (M.enforce > 0 && M.sim && (!hasRoom || M.localMode || !isPad)) {
      M.enforce -= .25; var h = M.sel;
      if (M.sim.ai) { M.sim.ai[0] = h !== 0; M.sim.ai[1] = h !== 1; }
      if (isPad && root.BHP && BHP.setTeam141 && BHP.team141 !== h) BHP.setTeam141(h);
    }
  }, 250);

  // Pad: when opened directly (no room), start local sim behind the menu so 3D bar orbits live.
  // When opened via QR (?table=XXXX), stay on the team menu while connecting to TV (NEVER skip menu!).
  if (isPad && !hasRoom) {
    var pt = 0, piv = setInterval(function () {
      pt++; var bp = root.BHP;
      if (bp && bp.sim) { clearInterval(piv); return; }
      var v = D.getElementById('vsai');
      if (v && !/[?&](watch|host|aivai)=/.test(Q)) {
        clearInterval(piv); v.click(); LG.padAuto = 1;
        if (root.ZTP985 && ZTP985.teardown) try { ZTP985.teardown(); } catch (e) {}
      } else if (pt > 60) clearInterval(piv);
    }, 150);
  }

  D.body && D.body.classList.add('m141on');
  setInterval(function () {
    var on = (M.state === 'menu' || M.state === 'blip');
    if (D.body) D.body.classList.toggle('m141on', on);
  }, 150);
  // Hold intro at t=0 only while still in the menu (NOT during dive, so players trickle onto ice during the dive!)
  setInterval(function () {
    try { if ((M.state === 'menu' || M.state === 'blip') && root.BHI && BHI.on()) { BHI.seek(0); LG.introHeld = (LG.introHeld || 0) + 1; } } catch (e) {}
  }, 60);
  if (root.BHI && BHI.skip && !BHI._m141) {
    BHI._m141 = 1; var oSkip = BHI.skip;
    BHI.skip = function () {
      if (M.state === 'menu' || M.state === 'blip' || (M.playAt && performance.now() - M.playAt < 1200)) { LG.skipBlocked = (LG.skipBlocked || 0) + 1; return; }
      return oSkip.apply(this, arguments);
    };
  }
  if (B.natCentre && !B._nat141b2) {
    B._nat141b2 = 1;
    B.natCentre = function (st, i) { try { var TR = B.TR; if (!st || i == null || i < 0 || !TR || !TR[i] || !st.u) return null; return B.pos(TR[i], st.u[i]); } catch (e) { return null; } };
  }
  var rotSaved = null;
  function unrot() {
    var r = D.getElementById('rot'); if (!r) return;
    var on = (M.state === 'menu' || M.state === 'blip');
    if (on) {
      if (r.style.transform && r.style.transform !== 'none') {
        rotSaved = 1; r.style.transform = 'none'; r.style.width = innerWidth + 'px'; r.style.height = innerHeight + 'px';
        try { var V = root.BHP && root.BHP.V; if (V && V.fit) { V.unrot = null; V.fit(innerWidth, innerHeight - 30, 34); } } catch (e) {}
        if (M.view) { M.view.W = 0; M.view.H = 0; }
      }
    } else if (rotSaved) { rotSaved = null; try { root.dispatchEvent(new Event('resize')); } catch (e) {} }
  }
  setInterval(unrot, 250);
  mount();
})(window);
