/* v0.9.141 PRE-GAME TEAM MENU + CAMERA DIVE.
   Shows over the live 3D bar + bubble hockey machine: slow orbiting camera keeping the rink centred, dimmed bar, rink lit.
   Arc of team cards (Red Wolves - Aggressive, Blue Fox - Precision, locked green/yellow "coming soon"), Play, profile avatar on a founder ribbon,
   join QR (TV) / join a TV (phone), Phone bubble, settings (period length/count, sound, haptics).
   Play: menu blips away, chosen team = human side (other side computer), intro starts, camera dives from the orbit into the play camera.
   ?intro=0 or ?menu=0 skips the menu. ?menusolo=1 shows it even with intro=0.
   Dials: menudim .55 (bar dim), menuorbit .12 (orbit rad/s), menudive 2.6 (dive s), menulight 1.2 (rink light from below centre). */
(function (root) {
  var D = root.document, B = root.Bubble, T = root.THREE, R3 = root.Bubble3D; if (!B || B._bh141) return; B._bh141 = 1;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F141 = B.F141 || {}; var DEF = { menudim: .55, menuorbit: .12, menudive: 2.6, menulight: 1.2 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var LG = B.log141 = {};
  var isPad = /pad/.test(location.pathname);
  var skip = /[?&]menu=0/.test(Q) || (/[?&]intro=0/.test(Q) && !/[?&]menusolo=1/.test(Q)) || /practice/.test(location.pathname);
  if (skip) { LG.skipped = 1;
    if (/[?&]join141=1/.test(Q) && isPad) { var jt = 0, jiv = setInterval(function () { jt++; var k = D.getElementById('kjoin'); if (k && D.getElementById('ztpSetup')) { clearInterval(jiv); k.classList.add('ztp-join-panel'); LG.joinOpened = 1; } else if (jt > 60) clearInterval(jiv); }, 150); }
    return; }
  var M = B.MENU141 = { state: 'menu', sel: 0, t: 0, dive: 0, orbitA: 0.6, sim: null, view: null };
  try { var sv = localStorage.getItem('bh141-team'); if (sv === '1') M.sel = 1; } catch (e) {}

  // ---------- sim capture + hold during menu ----------
  var S = B.Sim.prototype, oStep = S.step;
  S.step = function (dt) { M.sim = this; if (M.state === 'menu' || M.state === 'blip' || M.state === 'dive' || M.state === 'hold' || holdAfter()) return; return oStep.apply(this, arguments); };

  // ---------- teams ----------
  var TEAMS = [
    { id: 'wolves', name: 'Wolves', sub: 'Aggressive', col: '#e0344a', glow: '#ff5a6e', side: 0 },
    { id: 'foxes', name: 'Foxes', sub: 'Precision', col: '#2f7fe0', glow: '#4aa3ff', side: 1 }];
  function logo(kind, col) {
    if (kind === 'wolves') return '<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M20 78 L24 40 L14 18 L36 30 L50 22 L64 30 L86 18 L76 40 L80 78 Q50 92 20 78 Z" fill="none" stroke="' + col + '" stroke-width="4" stroke-linejoin="round"/><path d="M36 52 l8 4 M64 52 l-8 4" stroke="' + col + '" stroke-width="4" stroke-linecap="round"/><path d="M44 68 Q50 74 56 68 L50 64 Z" fill="' + col + '"/><path d="M50 72 v8" stroke="' + col + '" stroke-width="3"/></svg>';
    return '<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M18 70 L22 30 L12 12 L38 28 L62 28 L88 12 L78 30 L82 70 Q50 94 18 70 Z" fill="none" stroke="' + col + '" stroke-width="4" stroke-linejoin="round"/><circle cx="38" cy="50" r="3.5" fill="' + col + '"/><circle cx="62" cy="50" r="3.5" fill="' + col + '"/><path d="M44 66 Q50 72 56 66 L50 62 Z" fill="' + col + '"/><path d="M30 62 Q40 70 50 64 Q60 70 70 62" stroke="' + col + '" stroke-width="2.5" fill="none"/></svg>';
  }

  // ---------- DOM ----------
  var css = D.createElement('style');
  css.textContent = [
    '#m141{position:fixed;inset:0;z-index:12500;pointer-events:none;font-family:Fredoka,system-ui,sans-serif;color:#fff;transition:opacity .35s,transform .35s}',
    'body.m141on #ztpSetup,body.m141on #gprac,body.m141on #watchBtn,body.m141on #join,body.m141on #sc,body.m141on #sc2,body.m141on #bhMusic,body.m141on #bhMusicGear,body.m141on #bhReplayChip,body.m141on #buzz129,body.m141on #bhThumbChip,body.m141on #zinvB,body.m141on #ztpChip,body.m141on #fbBtn,body.m141on #ztpFbB,body.m141on #kjoin,body.m141on #bhLiveStats,body.m141on #bhScore,body.m141on #tv130,body.m141on #big,body.m141on #score,body.m141on #gstrip,body.m141on #ztppb,body.m141on #bhCam,body.m141on #mycol,body.m141on .b3rep,body.m141on .ht-l,body.m141on #mlMark,body.m141on #s123tv,#s123tv *,#rot>div,#htBtn{visibility:hidden!important}',
    '#m141.blip{opacity:0;transform:scale(1.06)}',
    '#m141 .hit{pointer-events:auto}',
    '#m141arc{position:absolute;left:50%;top:2vh;transform:translateX(-50%);width:80vw;height:34vh}',
    '#m141arc .card{position:absolute;left:50%;top:50%;width:17vh;height:23vh;margin-left:-8.5vh;margin-top:-11.5vh;border-radius:2vh;background:#0b1020ee;border:.45vh solid #ffffff33;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:transform .35s,opacity .35s,box-shadow .35s;cursor:pointer;box-sizing:border-box}',
    '#m141arc .card .lg{width:10vh;height:10vh}',
    '#m141arc .card b{font-size:2.6vh;margin-top:.6vh}#m141arc .card small{font-size:1.7vh;opacity:.85}',
    '#m141arc .card.lock{background:#07090fcc;border-color:#ffffff24;cursor:default;filter:grayscale(.55)}',
    '#m141arc .card.lock .sil{opacity:.9;box-shadow:0 0 2vh #ffffff22}',
    '#m141arc .card.lock .sil{width:9vh;height:9vh;border-radius:50%;background:#1a1f2e}',
    '#m141arc .card.lock small{opacity:.6}',
    '#m141play{position:absolute;left:50%;top:84%;transform:translate(-50%,-50%);font:800 7vh Fredoka,sans-serif;padding:1.2vh 7vw;border-radius:5vh;border:.5vh solid #fff;background:#10162acc;color:#fff;cursor:pointer;transition:box-shadow .3s,border-color .3s}',
    '#m141prof{position:absolute;left:3vw;bottom:3vh;width:22vh;text-align:center;cursor:pointer}',
    '#m141prof .av{width:18vh;height:25vh;margin:0 auto;transition:transform .2s}',
    '#m141prof .rib{position:relative;margin-top:-1.5vh;background:linear-gradient(#ffe27a,#f2b820);color:#3a2a00;font-weight:800;font-size:2.2vh;padding:1vh .6vw;border-radius:.6vh;box-shadow:0 .5vh 1.2vh #0008}',
    '#m141qr{position:absolute;right:1.5vw;top:1.5vh;width:12.75vh;pointer-events:auto;cursor:pointer;transition:all .25s;background:#fff;border-radius:1vh;padding:.6vh;box-sizing:border-box}',
    '#m141qr canvas,#m141qr img{width:100%!important;height:auto!important;display:block}',
    '#m141phone{position:absolute;right:2vw;bottom:22vh;width:12vh;height:12vh;border-radius:50%;background:radial-gradient(circle at 35% 30%,#8ff6ff,#14bcd6 60%,#0a7f96);border:.4vh solid #d8fdff;color:#04222a;font-weight:800;font-size:2.4vh;display:flex;align-items:center;justify-content:center;text-align:center;cursor:pointer;box-shadow:0 0 3vh #22d3eeaa}',
    '#m141set{position:absolute;left:1.5vw;top:1.5vh;width:7vh;height:7vh;border-radius:50%;background:#10162acc;border:.35vh solid #ffffff55;color:#fff;font-size:3.6vh;cursor:pointer}',
    '#m141panel{position:absolute;left:1.5vw;top:10vh;width:34vh;background:#0b1020f2;border:.3vh solid #ffffff44;border-radius:1.6vh;padding:1.6vh;display:none;font-size:2vh}',
    '#m141panel .row{margin:.8vh 0;display:flex;gap:.6vh;align-items:center;flex-wrap:wrap}',
    '#m141panel button{font:700 1.9vh Fredoka,sans-serif;padding:.6vh 1.2vh;border-radius:1vh;border:.25vh solid #ffffff55;background:#1a2340;color:#fff;cursor:pointer}',
    '#m141panel button.on{background:#ffd24a;color:#111}',
    '@media (orientation:portrait){',
    '#m141arc{top:1vh;width:100vw;height:36vh}',
    '#m141arc .card{width:44vw;height:34vh;margin-left:-22vw;margin-top:-17vh}',
    '#m141arc .card .lg{width:24vw;height:24vw}',
    '#m141play{top:70%}',
    '#m141prof{left:2vw;bottom:2vh;width:30vw}#m141prof .av{width:26vw;height:36vw}',
    '#m141qr{right:3vw;top:auto;bottom:24vw;width:20.4vw}',
    '#m141qr.big{position:fixed!important;left:50%!important;top:50%!important;right:auto!important;bottom:auto!important;transform:translate(-50%,-50%);width:min(80vw,80vh)!important;z-index:5;box-shadow:0 0 0 100vmax #0009}',
    '#m141phone{right:3vw;bottom:2vh;width:20vw;height:20vw;font-size:3.4vw}',
    '}'
  ].join('\n');
  D.head.appendChild(css);
  var root_ = D.createElement('div'); root_.id = 'm141';
  root_.innerHTML =
    '<div id="m141arc" class="hit"></div>' +
    '<button id="m141play" class="hit">Play</button>' +
    '<div id="m141prof" class="hit"><div class="av"></div><div class="rib"></div></div>' +
    (isPad ? '' : '<div id="m141qr"></div>') +
    '<div id="m141phone" class="hit">' + (isPad ? 'Join<br>a TV' : 'Phone') + '</div>' +
    '<button id="m141set" class="hit">&#9881;</button>' +
    '<div id="m141panel" class="hit"></div>';
  function mount() { if (!D.body) return setTimeout(mount, 50); D.body.appendChild(root_); build(); }
  var arc, cards = [];
  // card layout: [yellow locked, red, blue, green locked] positions on arc
  var SLOTS = [{ lock: 'yellow', col: '#b3a93a' }, { team: 0 }, { team: 1 }, { lock: 'green', col: '#3a9a62' }];
  function build() {
    arc = D.getElementById('m141arc');
    SLOTS.forEach(function (s, i) {
      var c = D.createElement('div'); c.className = 'card' + (s.lock ? ' lock' : '');
      if (s.lock) c.innerHTML = '<div class="sil" style="background:' + s.col + '55"></div><b style="opacity:.5">???</b><small>coming soon</small>';
      else { var t = TEAMS[s.team]; c.innerHTML = '<div class="lg">' + logo(t.id, t.glow) + '</div><b style="color:' + t.glow + '">' + t.name + '</b><small>' + t.sub + '</small>'; c.style.borderColor = t.col; c.onclick = function () { setSel(s.team); }; }
      c._slot = i; arc.appendChild(c); cards.push(c);
    });
    layout();
    D.getElementById('m141play').onclick = play;
    buildProfile(); buildSettings();
    var pb = D.getElementById('m141phone');
    pb.onclick = function () {
      if (isPad) { location.href = 'pad.html' + (/[?&]local=1/.test(Q) ? '?local=1&menu=0&join141=1' : '?menu=0&join141=1'); }
      else { location.href = 'pad.html?cpu=1' + (/[?&]local=1/.test(Q) ? '&local=1' : ''); }
    };
    // swipe / arrows
    var x0 = null;
    arc.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
    arc.addEventListener('pointerup', function (e) { if (x0 == null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) setSel(dx < 0 ? 1 : 0); });
    root.addEventListener('keydown', function (e) { if (M.state !== 'menu') return; if (e.key === 'ArrowLeft') setSel(0); if (e.key === 'ArrowRight') setSel(1); if (e.key === 'Enter') play(); });
    // QR clone
    if (!isPad) { var q = D.getElementById('join'), box = D.getElementById('m141qr'); if (q && box) { var cl = q.cloneNode(true); cl.id = 'm141qrc'; cl.style.position = 'static'; box.appendChild(cl); setInterval(syncQR, 1500); syncQR(); } }
    var qb = D.getElementById('m141qr');
    if (qb) { qb.classList.add('hit'); qb.onclick = function (e) { e.stopPropagation(); qb.classList.toggle('big'); LG.qrTaps = (LG.qrTaps || 0) + 1; };
      D.addEventListener('pointerdown', function (e) { if (qb.classList.contains('big') && !qb.contains(e.target)) { qb.classList.remove('big'); e.stopPropagation(); e.preventDefault(); } }, true); }
    LG.built = 1;
  }
  function syncQR() { var q = D.getElementById('join'), cl = D.getElementById('m141qrc'); if (!q || !cl) return; var a = q.querySelector('canvas'), b = cl.querySelector('canvas'); if (a && b) { b.width = a.width; b.height = a.height; b.getContext('2d').drawImage(a, 0, 0); } else if (q.innerHTML !== cl.innerHTML && !a) cl.innerHTML = q.innerHTML; }
  function portrait() { return innerHeight > innerWidth; }
  function layout() {
    var port = portrait(), sel = M.sel;
    cards.forEach(function (c) {
      var i = c._slot, team = SLOTS[i].team, isSel = team === sel, off;
      if (SLOTS[i].lock) off = SLOTS[i].lock === 'yellow' ? -1.5 : 1.5; else off = team === 0 ? -.5 : .5;
      // relative to selected: selected centred
      var rel = team != null ? (team - sel) : (off > 0 ? 1.5 - sel : -1.5 + (1 - sel) * 0 - 0);
      if (SLOTS[i].lock) rel = SLOTS[i].lock === 'yellow' ? -(1.5 - sel) - sel * 0 - (sel === 0 ? 1 : 2) + 0 : (sel === 0 ? 2 : 1);
      if (SLOTS[i].lock) rel = SLOTS[i].lock === 'yellow' ? -(sel + 1) : (2 - sel);
      else rel = team - sel === 0 ? 0 : (team - sel) * 1.0;
      var ang = rel * (port ? 0 : 16);
      var tx, ty, sc, op;
      if (port) { tx = rel * 50; ty = Math.abs(rel) * 2; sc = rel === 0 ? 1 : .8; }
      else { tx = rel * 15.5; ty = Math.abs(rel) * 3.2 - (rel === 0 ? 2 : 0); sc = rel === 0 ? 1.12 : (Math.abs(rel) > 1 ? .78 : .9); }
      op = rel === 0 ? 1 : SLOTS[i].lock ? .62 : (Math.abs(rel) > 1 ? .38 : .62); if (SLOTS[i].lock && !port && Math.abs(rel) > 1) sc = .86;   // b4: yellow locked card as visible as green
      c.style.transform = 'translate(' + tx + (port ? 'vw' : 'vh') + ',' + ty + 'vh) rotate(' + ang + 'deg) scale(' + sc + ')';
      c.style.opacity = op; c.style.zIndex = rel === 0 ? 5 : 3 - Math.abs(rel);
      if (team != null) c.style.boxShadow = isSel ? '0 0 4vh ' + TEAMS[team].glow + ', 0 1vh 3vh #000a' : 'none';
    });
    var pb = D.getElementById('m141play'); if (pb) { var t = TEAMS[sel]; pb.style.boxShadow = '0 0 5vh ' + t.glow; pb.style.borderColor = t.glow; }
    paintAvatar();
  }
  function setSel(t) { if (M.state !== 'menu') return; M.sel = t; try { localStorage.setItem('bh141-team', String(t)); } catch (e) {} layout(); LG.swaps = (LG.swaps || 0) + 1; }
  root.addEventListener('resize', function () { if (cards.length) layout(); });

  // ---------- profile ----------
  function profile() { try { return JSON.parse(localStorage.getItem('ztp:profile') || '{}') || {}; } catch (e) { return {}; } }
  var avT = 0;
  function paintAvatar() {
    var box = D.querySelector('#m141prof .av'), rib = D.querySelector('#m141prof .rib'); if (!box) return;
    var A = root.Acct, p = profile(), av = Object.assign({}, p.avatar || {});
    var t = TEAMS[M.sel]; av.shirt = t.col;
    if (A && A.avatarSVG) box.innerHTML = A.avatarSVG(av, { size: 160, walk: (avT % 6) / 6 }); else box.innerHTML = '<div style="width:100%;height:100%;border-radius:50%;background:' + t.col + '"></div>';
    var svg = box.querySelector('svg'); if (svg) { svg.style.width = '100%'; svg.style.height = '100%'; }
    if (p.founder > 0) rib.textContent = 'Founder #' + p.founder; else if (p.name) rib.textContent = p.name; else rib.textContent = 'Make your player';
  }
  function buildProfile() {
    D.getElementById('m141prof').onclick = function () { location.href = '../../account/index_v05.html'; };
    setInterval(function () { if (M.state !== 'menu') return; avT += .25; var box = D.querySelector('#m141prof .av'); if (box) { paintAvatar(); box.style.transform = 'rotate(' + (Math.sin(avT) * 2) + 'deg) translateY(' + (Math.sin(avT * 2) * .4) + 'vh)'; } }, 250);
  }

  // ---------- settings ----------
  function buildSettings() {
    var pan = D.getElementById('m141panel');
    var plen = +(localStorage.getItem('bh141-plen') || 0), pn = +(localStorage.getItem('bh141-pn') || 0);
    var snd = localStorage.getItem('bh141-sound') !== '0', hap = localStorage.getItem('bh141-hap') !== '0';
    function row(label, opts, cur, cb) { return '<div class="row"><span style="min-width:11vh">' + label + '</span>' + opts.map(function (o) { return '<button data-v="' + o[0] + '" class="' + (String(o[0]) === String(cur) ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
    pan.innerHTML = '<b>Settings</b>' + row('Period', [[60, '1 min'], [180, '3 min'], [300, '5 min']], plen || 180, 0) .replace('class="row"', 'class="row" data-k="plen"') +
      row('Periods', [[1, '1'], [3, '3'], [5, '5']], pn || 3).replace('class="row"', 'class="row" data-k="pn"') +
      row('Sound', [[1, 'On'], [0, 'Off']], snd ? 1 : 0).replace('class="row"', 'class="row" data-k="sound"') +
      row('Haptics', [[1, 'On'], [0, 'Off']], hap ? 1 : 0).replace('class="row"', 'class="row" data-k="hap"');
    pan.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; var k = b.parentNode.getAttribute('data-k'), v = b.getAttribute('data-v');
      localStorage.setItem('bh141-' + k, v); [].forEach.call(b.parentNode.querySelectorAll('button'), function (x) { x.classList.toggle('on', x === b); }); applySettings(); };
    if (!isPad) { var ex = D.createElement('div'); ex.className = 'row'; ex.innerHTML = '<button data-x="join">Show join screen</button><button data-x="watch">Watch AI vs AI</button>';
      ex.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; var x = b.getAttribute('data-x'); M.state = 'skipped'; hide(); D.body.classList.remove('m141on');
        if (x === 'watch') { var w = D.getElementById('watchBtn') || D.getElementById('ztpAivai'); if (w) w.click(); }
        else { var o = D.getElementById('s123tv'); if (o) { o.style.display = ''; o.style.visibility = 'visible'; } var su = D.getElementById('ztpSetup'); if (su) su.style.display = ''; }
        LG.oldJoin = x; };
      pan.appendChild(ex); }
    D.getElementById('m141set').onclick = function () { pan.style.display = pan.style.display === 'block' ? 'none' : 'block'; };
    applySettings();
  }
  function applySettings() {
    var snd = localStorage.getItem('bh141-sound') !== '0'; if (!snd) root.BH_MUTE = true; else if (root.BH_MUTE && M.state === 'menu') root.BH_MUTE = false;
    var hap = localStorage.getItem('bh141-hap') !== '0'; if (B.F137 && !hap) B.F137.hapgain = 0;
    var pl = +(localStorage.getItem('bh141-plen') || 0), pn = +(localStorage.getItem('bh141-pn') || 0);
    if (B.PER) {
      if (pl && !/[?&]plen=/.test(Q)) B.PER.len = pl;
      if (pn && !/[?&]pn=/.test(Q)) B.PER.n = pn;
      var s = M.sim; if (s && (M.state === 'menu' || M.state === 'blip') && B.PER.on && pl) s.time = B.PER.len;
    }
    LG.per = B.PER ? [B.PER.len, B.PER.n] : null;
  }

  // ---------- play ----------
  function hide() { root_.style.display = 'none'; }
  function play() {
    if (M.state !== 'menu') return; M.state = 'blip'; M.played141 = 1; M.playAt = performance.now(); LG.play = ts(); root_.classList.add('blip'); LG.played = (LG.played || 0) + 1;
    setTimeout(function () {
      hide(); M.state = 'dive'; M.dive = 0;
      var su = D.getElementById('ztpSetup'); if (su) { su.parentNode.removeChild(su); LG.setupRemoved = 1; }
      var s = M.sim;
      if (s) { var h = M.sel; s.ai = [h !== 0, h !== 1]; M.enforce = 4; s.reset(); s.ai = [h !== 0, h !== 1]; }
      try { if (isPad && root.BHP && BHP.setTeam141) { LG.padTeam = BHP.setTeam141(M.sel) ? BHP.team141 : 'refused'; } } catch (e) { LG.teamErr = String(e); }
      setTimeout(function () { try { if (root.BHI && !BHI.on() && !BHI.done() && M.view && M.view.pl) { LG.introStarted = BHI.start(M.view, root.ZTP ? ZTP.mode() : 'family'); } } catch (e) { LG.introErr2 = String(e); } }, 300);
      try { if (root.BHI && !BHI.on() && M.view) BHI.start(M.view, root.ZTP ? ZTP.mode() : 'family'); } catch (e) { LG.introErr = String(e); }
      applySettings();
    }, 380);
  }

  // b2: hold the sim (clock, opening whistle/puck drop) until the dive and the entrance intro are finished and the camera is in play position
  var holdUntil = 0;
  function holdAfter() { if (M.state !== 'play' && M.state !== 'release') return false; if (M.state === 'play' && !M.played141) return false; var introOn = !!(root.BHI && BHI.on()); if (introOn) return true; if (performance.now() < holdUntil) return true; if (!LG.clockStart) { LG.clockStart = ts(); M.state = 'release'; } return false; }
  function ts() { return +(performance.now() / 1000).toFixed(2); }
  // ---------- camera ----------
  var cam141 = null, ocam141 = null, from = null, lit = null, dimmed = [], playC0 = null, introStart = null, tgt = null, wallDive = 0;
  function centre(v) { var L = B.GEO ? B.GEO.L : 2; return v.G.localToWorld(new T.Vector3(L / 2, 0, .5)); }
  function orbitPose(v, dt, cam) {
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
  // b2: capture the real play camera (the one handed to the intro) and the intro camera's start pose
  function hookIntro() {
    if (!root.BHI || BHI._m141cam) return; BHI._m141cam = 1;
    var oc = BHI.cam;
    BHI.cam = function (r, c0) { if (c0) playC0 = c0; var out = oc.apply(this, arguments); if (out && !introStart && BHI.on() && BHI.time() < .6) introStart = out; return out; };
  }
  function snap(c) { c.updateMatrixWorld(true); var q = new T.Quaternion(); c.getWorldQuaternion(q); return { p: c.getWorldPosition(new T.Vector3()), q: q, up: c.up.clone(), fov: c.fov, ortho: !!c.isOrthographicCamera, cam: c }; }
  // perspective stand-in for an orthographic play camera: same pose, distance pulled back so the rink covers the same share of the screen
  function perspFor(v, t, aspect) {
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
        if (scene === v.scene && !introOn && (M.state === 'menu')) playC0 = cam;
        var hold = M.state === 'hold';
        if (scene === v.scene && (M.state === 'menu' || M.state === 'blip' || M.state === 'dive' || hold)) {
          if (!cam141) { cam141 = new T.PerspectiveCamera(45, 1, .05, 200); ocam141 = new T.OrthographicCamera(-1, 1, 1, -1, .01, 50); }
          var aspect = cam.aspect || (innerWidth / innerHeight);
          if (hold) {
            // phone: stay exactly on the play camera until the entrance intro ends (intro camera cuts are suppressed)
            if (!introOn || !isPad) { M.state = 'play'; undim(); LG.holdEnd = 1; return oR(scene, cam); }
            var pc = (playC0 && playC0.isOrthographicCamera) ? playC0 : (v.ortho || playC0 || cam);
            return oR(scene, pc);
          }
          dimBar(v);
          var now = performance.now(); var dt = Math.min(.05, v._dt || .016);
          var o = orbitPose(v, dt, cam);
          cam141.aspect = aspect; cam141.fov = portrait() ? 62 : 45; cam141.near = .05; cam141.far = 200; cam141.updateProjectionMatrix();
          if (M.state !== 'dive') { from = null; cam141.position.copy(o.p); cam141.up.set(0, 1, 0); cam141.lookAt(o.look); cam141.updateMatrixWorld(true); return oR(scene, cam141); }
          // dive
          if (!from) { from = { p: cam141.position.clone(), q: cam141.quaternion.clone(), fov: cam141.fov, wall: now }; wallDive = now; }
          M.dive += dt;
          var prog = Math.max(M.dive / F.menudive, (now - from.wall) / 1000 / (F.menudive * 1.6));   // wall-clock floor so slow frames still finish
          var u = Math.min(1, prog), e = u * u * (3 - 2 * u);
          var T0 = null, endOrtho = false;
          if (isPad) { if (playC0) { T0 = snap(playC0); endOrtho = T0.ortho; } }
          else { var ic = introStart || (introOn ? cam : null); if (ic) T0 = snap(ic); else if (playC0) T0 = snap(playC0); }
          if (!T0) { cam141.position.copy(from.p); cam141.quaternion.copy(from.q); return oR(scene, cam141); }
          var tfov = T0.fov || 45;
          if (endOrtho) tfov = perspFor(v, T0, aspect).fov;
          var c = centre(v);
          // position: straight lerp; orientation: look at rink centre through most of the dive, blend to target orientation at the end
          if (!isPad) {
            // b3: TV path goes up and over the rink centre (high, centred) before descending to the intro start pose
            if (!from.hi) { var cc = centre(v); from.hi = cc.clone(); from.hi.y = Math.max(from.p.y, T0.p.y) + 2.4; }
            var e1 = Math.min(1, e / .6), e2 = Math.max(0, (e - .6) / .4); e1 = e1 * e1 * (3 - 2 * e1); e2 = e2 * e2 * (3 - 2 * e2);
            if (e < .6) cam141.position.copy(from.p).lerp(from.hi, e1); else cam141.position.copy(from.hi).lerp(T0.p, e2);
          } else cam141.position.copy(from.p).lerp(T0.p, e);
          // b2: stable orientation via look-at point + up vector (no quaternion twists when looking straight down)
          var axL = v.G.localToWorld(new T.Vector3(0, 0, 1)).sub(v.G.localToWorld(new T.Vector3(0, 0, 0))).normalize();   // rink length (local z)
          var axW = v.G.localToWorld(new T.Vector3(1, 0, 0)).sub(v.G.localToWorld(new T.Vector3(0, 0, 0))).normalize();   // rink width (local x)
          function upOf(q) { return new T.Vector3(0, 1, 0).applyQuaternion(q); }
          function lookOf(p, q) { return new T.Vector3(0, 0, -1).applyQuaternion(q).multiplyScalar(3).add(p); }
          var k2 = Math.max(0, (e - .6) / .4); k2 = k2 * k2 * (3 - 2 * k2);
          var lA = o.look, uA = upOf(from.q);
          var lB = c.clone().add(new T.Vector3(0, .05, 0)), uB = axW.clone();   // b3: TV overhead framing with rink length horizontal, matching the intro start view
          // TV: keep centred framing; blend to the intro start pose only in the last part
          var lC = lookOf(T0.p, T0.q), uC = upOf(T0.q);
          if (isPad) { lC = lB; uC = uB; }
          var lk = lA.clone().lerp(lB, Math.min(1, e / .35)), upv = uA.clone().lerp(uB, Math.min(1, e / .35));
          if (k2 > 0) { lk.lerp(lC, k2); upv.lerp(uC, k2); }
          if (upv.lengthSq() < 1e-6) upv.copy(uB);
          cam141.up.copy(upv.normalize()); cam141.lookAt(lk); cam141.updateMatrixWorld(true);
          cam141.fov = from.fov + (tfov - from.fov) * e; cam141.updateProjectionMatrix(); cam141.updateMatrixWorld(true);
          if (u >= 1) {
            LG.diveDone = 1; LG.diveEnd = ts(); holdUntil = performance.now() + 400; LG.target = isPad ? (endOrtho ? 'play-ortho' : 'play') : 'intro-start';
            if (isPad && introOn) { M.state = 'hold'; if (endOrtho) return oR(scene, playC0); return oR(scene, playC0 || cam); }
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
  setInterval(function () { findView(); if (M.enforce > 0 && M.sim) { M.enforce -= .25; var h = M.sel; if (M.sim.ai) { M.sim.ai[0] = h !== 0; M.sim.ai[1] = h !== 1; } if (isPad && root.BHP && BHP.setTeam141 && BHP.team141 !== h) BHP.setTeam141(h); } }, 250);
  // pad: the 3D view only exists once a local match starts; start "play the computer" behind the menu (sim held)
  if (isPad) { var pt = 0, piv = setInterval(function () {
      pt++; var bp = root.BHP;
      if (bp && bp.sim) { clearInterval(piv); return; }
      var v = D.getElementById('vsai');
      if (v && !/[?&](table|room|watch|host|aivai)=/.test(Q)) { clearInterval(piv); v.click(); LG.padAuto = 1; if (root.ZTP985 && ZTP985.teardown) { try { ZTP985.teardown(); } catch (e) {} } }
      else if (pt > 60 || /[?&](table|room)=/.test(Q)) { clearInterval(piv); if (/[?&](table|room)=/.test(Q)) { M.state = 'skipped'; hide(); D.body.classList.remove('m141on'); LG.padJoinSkip = 1; } }
    }, 150); }
  D.body && D.body.classList.add('m141on');
  // hide HUD while menu / blip
  setInterval(function () { var on = (M.state === 'menu' || M.state === 'blip'); if (D.body) D.body.classList.toggle('m141on', on); }, 200);
  setInterval(function () { if (M.state !== 'menu' && M.state !== 'blip') return; [].forEach.call(D.querySelectorAll('body button, body div'), function (e) { if (e.closest('#m141')) return; if (e.children.length > 2) return; var t = (e.textContent || '').trim(); if (/^⚙|^Invite$|^Feedback$/.test(t) && getComputedStyle(e).position === 'fixed') e.style.setProperty('visibility', 'hidden', 'important'); }); }, 500);
  // pad auto-starts the local match, which starts the entrance intro behind the menu: hold it at t=0 until Play
  setInterval(function () { try { if ((M.state === 'menu' || M.state === 'blip') && root.BHI && BHI.on()) { BHI.seek(0); LG.introHeld = (LG.introHeld || 0) + 1; } } catch (e) {} }, 60);
  // b2: the Play tap reached the intro's tap-to-skip listener and ended the entrance intro. Ignore skips until 1.2 s after Play.
  if (root.BHI && BHI.skip && !BHI._m141) { BHI._m141 = 1; var oSkip = BHI.skip; BHI.skip = function () { if (M.state === 'menu' || M.state === 'blip' || (M.playAt && performance.now() - M.playAt < 1200)) { LG.skipBlocked = (LG.skipBlocked || 0) + 1; return; } return oSkip.apply(this, arguments); }; }
  // b2: sim_v09141 B.natCentre (re-grab) calls pos(), which is private to the main sim closure -> "pos is not defined" on re-grab. Use the exported B.pos.
  if (B.natCentre && !B._nat141b2) { B._nat141b2 = 1; B.natCentre = function (st, i) { try { var TR = B.TR; if (!st || i == null || i < 0 || !TR || !TR[i] || !st.u) return null; return B.pos(TR[i], st.u[i]); } catch (e) { return null; } }; LG.natFix = 1; }
  setInterval(function () { try { if (M.played141 && root.BHI && !BHI.on() && !LG.introEnd && BHI.done()) LG.introEnd = ts(); var sm = M.sim; if (sm && M.played141 && LG.wh0 == null) LG.wh0 = sm.wh || 0; if (sm && M.played141 && !LG.whistle && (sm.wh || 0) !== LG.wh0 && LG.wh0 != null) LG.whistle = ts(); if (sm && M.played141 && !LG.clockMoved && B.PER && sm.time < B.PER.len - .05) LG.clockMoved = ts(); } catch (e) {} }, 50);
  // b2: on phones held landscape the pad rotates #rot (canvas) by -90/90deg to keep its portrait layout; the menu lives on body and follows the real viewport,
  // so the 3D background appeared sideways. While the menu is up, neutralise #rot and fit the view to the real viewport; restore the pad's own transform afterwards.
  var rotSaved = null;
  function unrot() { var r = D.getElementById('rot'); if (!r) return; var on = (M.state === 'menu' || M.state === 'blip');
    if (on) { if (r.style.transform && r.style.transform !== 'none') { rotSaved = 1; r.style.transform = 'none'; r.style.width = innerWidth + 'px'; r.style.height = innerHeight + 'px'; var cv = D.getElementById('cv'); LG.unrot = [innerWidth, innerHeight];
        try { var V = root.BHP && root.BHP.V; if (V && V.fit) { V.unrot = null; V.fit(innerWidth, innerHeight - 30, 34); } } catch (e) {} if (M.view) { M.view.W = 0; M.view.H = 0; } } }
    else if (rotSaved) { rotSaved = null; try { root.dispatchEvent(new Event('resize')); } catch (e) {} } }
  setInterval(unrot, 250);
  // b2: orientation / resize during the menu -> resize renderer and refit framing
  function refit() { try { var v = M.view; if (!v || !v.gl) return; var cv = v.cv || D.getElementById('cv'); var W = cv.clientWidth || innerWidth, H = cv.clientHeight || innerHeight; v.W = 0; v.H = 0; if (cam141) { cam141.aspect = W / H; cam141.updateProjectionMatrix(); } if (v.persp) { v.persp.aspect = W / H; v.persp.updateProjectionMatrix(); } if (cards.length) layout(); LG.refits = (LG.refits || 0) + 1; LG.lastFit = [W, H, portrait() ? 'port' : 'land']; } catch (e) { LG.refitErr = String(e); } }
  root.addEventListener('resize', function () { setTimeout(refit, 60); setTimeout(refit, 400); });
  root.addEventListener('orientationchange', function () { setTimeout(refit, 120); setTimeout(refit, 600); });
  mount();
})(window);
