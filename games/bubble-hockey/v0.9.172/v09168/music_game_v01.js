/* Bubble Hockey <-> adaptive music glue (v01, dev).  Drop-in replacement for music_v01.js + music_v02.js:
 *   <script src="music_engine_v02.js"></script><script src="music_game_v01.js"></script>
 * Provides window.BHMUSIC with the SAME call the game loop already makes:  BHMUSIC.tick(sim, replaying, demo, attract)
 * plus .setMute() .unlock() .set(key,val) .cfg() .info().   ?music=0 turns the whole thing off (no audio, no button).
 * Settings (on/off, mute, volume, intensity bias, drum level, fill density, lite) persist in localStorage 'bh_music3'.
 * Game state -> engine inputs:
 *   attract/demo, period break ("END OF ..", "TIED"), lost game  -> menu (soft intro)        human game on -> bridge into play
 *   puck-drop pause / FACE OFF countdown                         -> faceoff (tier capped, riser, drop on puck drop)
 *   puck zone (def / neutral / attack) + proximity + speed toward my goal -> zone + shot pressure
 *   sc diff, clock (last period / OT)                            -> score diff, time left
 *   ev shot|save|glove  -> shot event;  bigcheck|knockdown -> hit;  fast rush into the attack half -> breakaway
 *   score change (me / them) -> goal cue (celebration / subdued), held through the 3D replay, then build -> faceoff
 *   game won -> goal cue held (fireworks at my goal count); game lost -> soft intro                                              */
(function (root) {
  'use strict';
  var Q = new URLSearchParams((root.location && root.location.search) || ''), qm = Q.get('music');
  var OFF = qm === '0' || qm === 'off' || !root.MusicEngine;
  var NOP = function () {};
  if (OFF) { root.BHMUSIC = { tick: NOP, setMute: NOP, unlock: NOP, set: NOP, cfg: function () { return {}; }, info: function () { return { off: true }; }, ver: 'music-off', off: true }; return; }
  var M = root.MusicEngine, LS = 'bh_music3', L = 2.0;
  var mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (root.matchMedia && root.matchMedia('(pointer:coarse)').matches);
  var cfg = { on: true, mute: false, vol: .35, bias: 0, drums: 1.2, fills: 1, lite: null };
  try { var sv = JSON.parse(localStorage.getItem(LS) || 'null'); if (sv) for (var k in sv) if (k in cfg) cfg[k] = sv[k]; else if (k === 'mute') cfg.mute = !!sv[k];
    if (!sv && localStorage.getItem('bh_music_mute') === '1') cfg.mute = true; } catch (e) {}
  function save() { try { localStorage.setItem(LS, JSON.stringify(cfg)); localStorage.setItem('bh_music_mute', cfg.mute ? '1' : '0'); } catch (e) {} }
  function isLite() { return cfg.lite == null ? mobile : !!cfg.lite; }
  var started = false, want = false, team = 0, ay = 0;                       // ay = y of the net I attack (0 or L); calibrated by my first goal
  var pv = { sc: null, ev: '', over: -1, goalAt: 0, wonAt: 0 }, press = 0, lastShot = 0, lastHit = 0, brk = false, brkT = 0, lastSet = 0, lastT = 0, last = {};
  // ---------------------------------------------------------------- engine lifecycle
  function applyCfg() {
    M.setVolume(cfg.mute || !cfg.on ? 0 : cfg.vol); M.setState({ bias: cfg.bias, drums: cfg.drums, fillDensity: cfg.fills });
  }
  function startEngine() {
    if (started || !cfg.on || cfg.mute) return; started = true;
    M.start({ volume: cfg.vol, lite: isLite() }); applyCfg(); last = {}; refreshBtn();
  }
  function stopEngine() { if (!started) return; started = false; M.stop(); refreshBtn(); }
  function unlock() { want = true; if (!started) startEngine(); }
  function setMute(m) { cfg.mute = !!m; save(); if (cfg.mute) stopEngine(); else if (want) startEngine(); refreshBtn(); }
  function set(key, v) {
    if (key === 'lite') { cfg.lite = v === null ? null : !!v; save(); if (started) { stopEngine(); setTimeout(startEngine, 800); } refreshPanel(); return; }
    cfg[key] = v; save();
    if (key === 'on') { if (!v) stopEngine(); else if (want && !cfg.mute) startEngine(); }
    else if (started) applyCfg();
    refreshBtn(); refreshPanel();
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (k) { root.addEventListener(k, unlock, { capture: true, passive: true }); });
  root.addEventListener('keydown', function (e) { if ((e.key === 'm' || e.key === 'M') && !e.repeat && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) setMute(!cfg.mute); });
  // ---------------------------------------------------------------- UI: note button + dial panel (works in the game, the pad and the practice room)
  var btn, gear, pan, rd;
  function mk(tag, css, txt) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (txt) e.textContent = txt; return e; }
  function stop(e) { e.stopPropagation(); }
  function buildUI() {
    btn = mk('button', 'position:fixed;left:10px;bottom:10px;z-index:60;width:40px;height:40px;border-radius:20px;border:1px solid #fff4;background:#0008;color:#ffd24a;font:20px sans-serif;cursor:pointer'); btn.id = 'bhMusic';
    btn.addEventListener('pointerdown', function (e) { stop(e); unlock(); setMute(!cfg.mute); });
    gear = mk('button', 'position:fixed;left:56px;bottom:10px;z-index:60;width:40px;height:40px;border-radius:20px;border:1px solid #fff4;background:#0008;color:#9fd0ff;font:17px sans-serif;cursor:pointer', '\u2699'); gear.id = 'bhMusicGear'; gear.title = 'Music dials';
    gear.addEventListener('pointerdown', function (e) { stop(e); pan.style.display = pan.style.display === 'block' ? 'none' : 'block'; refreshPanel(); });
    pan = mk('div', 'display:none;position:fixed;left:10px;bottom:58px;z-index:61;width:min(290px,92vw);background:rgba(14,22,38,.96);color:#e8eefc;border:1px solid #4a6aa8;border-radius:12px;padding:10px;font:12px system-ui');
    pan.id = 'bhMusicPanel'; ['pointerdown', 'pointerup', 'touchstart', 'touchmove', 'mousedown', 'click'].forEach(function (ev) { pan.addEventListener(ev, stop); });
    pan.innerHTML = '<b style="font-size:13px">Music dials</b> <span id="bmRd" style="float:right;color:#ffd98a"></span>' +
      '<div style="margin-top:6px"><label><input type="checkbox" id="bm_on"> Music on</label> &nbsp; <label><input type="checkbox" id="bm_lite"> Lite (phones)</label></div>' +
      [['vol', 'Master volume', 0, 1, .01], ['bias', 'Intensity bias', -2, 2, .1], ['drums', 'Drum level', 0, 1.5, .05], ['fills', 'Fill density', 0, 2, .1]].map(function (d) {
        return '<label style="display:flex;justify-content:space-between;margin-top:6px"><span>' + d[1] + '</span><b id="bmv_' + d[0] + '"></b></label><input type="range" id="bm_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '" style="width:100%">'; }).join('') +
      '<div style="margin-top:6px;color:#8c9acb">M key = mute. ?music=0 in the URL turns music off. Lite is the default on phones.</div>';
    document.body.appendChild(btn); document.body.appendChild(gear); document.body.appendChild(pan); rd = pan.querySelector('#bmRd');
    ['vol', 'bias', 'drums', 'fills'].forEach(function (k) { var e = pan.querySelector('#bm_' + k); e.addEventListener('input', function () { set(k, +e.value); }); });
    pan.querySelector('#bm_on').addEventListener('change', function () { set('on', this.checked); });
    pan.querySelector('#bm_lite').addEventListener('change', function () { set('lite', this.checked); });
    refreshBtn(); refreshPanel();
  }
  function refreshBtn() { if (!btn) return; var off = cfg.mute || !cfg.on; btn.textContent = off ? '\u266a\u0338' : '\u266a'; btn.style.opacity = off ? .45 : .85; btn.title = off ? 'Music off (M)' : 'Music on (M)'; }
  function refreshPanel() { if (!pan) return; ['vol', 'bias', 'drums', 'fills'].forEach(function (k) { var e = pan.querySelector('#bm_' + k); if (e) { e.value = cfg[k]; pan.querySelector('#bmv_' + k).textContent = (+cfg[k]).toFixed(2); } });
    pan.querySelector('#bm_on').checked = !!cfg.on; pan.querySelector('#bm_lite').checked = isLite(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildUI); else buildUI();
  // ---------------------------------------------------------------- per-frame state mapping
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function put(o) { for (var k in o) if (last[k] !== o[k]) { last[k] = o[k]; var one = {}; one[k] = o[k]; M.setState(one); } }
  function tick(s, rep, demo, attract) {
    var now = performance.now() / 1000, dt = clamp(now - lastT, .001, .2); lastT = now;
    if (!started) { pv.sc = (s.sc || [0, 0]).slice(); return; }
    var sc = (s.sc || [0, 0]), me = team, them = 1 - team, p = s.p || [.5, 1], v = s.v || [0, 0], over = s.over == null ? -1 : s.over, msg = s.msg || '', ev = String(s.ev || '');
    var human = !demo && !attract, period = /^END OF|^TIED/.test(msg), won = over >= 0 && over === me, lost = over >= 0 && over !== me;
    var o = {};
    // menu / intro: attract mode, period break, lost game
    o.menu = !human || period || lost;
    // goals (edge on score change)
    if (pv.sc && human) {
      if (sc[me] > pv.sc[me]) { ay = p[1] < L / 2 ? 0 : L; var near = Math.abs(p[1] - ay) < .5; M.setState({ menu: false }); M.event('goal'); M.setState({ goals: sc[me] }); pv.goalAt = now; }
      else if (sc[them] > pv.sc[them]) { M.setState({ menu: false }); M.event('goal', { against: true }); pv.goalAt = now; }
    }
    if (won && pv.over < 0) { pv.wonAt = now; var cg = isLite() ? Math.min(5, Math.max(3, sc[me])) : Math.max(5, sc[me]); M.setState({ menu: false, goals: cg }); M.event('goal'); }   // game won: celebration cue
    if (!won && pv.wonAt) pv.wonAt = 0;
    // attack geometry (my attacking net is at y = ay)
    var dA = Math.abs(p[1] - ay), dD = Math.abs(p[1] - (L - ay)), toward = ay === 0 ? -v[1] : v[1], speed = Math.hypot(v[0], v[1]);
    o.zone = dA < .66 ? 'att' : dD < .66 ? 'def' : 'neu';
    var raw = (s.pause > 0 || !human) ? 0 : .55 * clamp(1 - dA / .9, 0, 1) + .45 * clamp(toward / 1.6, 0, 1);
    press += (raw - press) * (1 - Math.exp(-dt / (raw > press ? .4 : .9))); o.shot = press;
    o.diff = sc[me] - sc[them];
    var pon = s.pon != null ? !!s.pon : !!(s.per != null && root.Bubble && root.Bubble.PER && root.Bubble.PER.on), per = s.per || 1;
    o.time = s.time == null ? 180 : (pon && per < 3 ? 999 : s.time);
    // faceoff: puck-drop pause or the countdown (not goal / period / game end)
    var fo = human && over < 0 && !period && msg !== 'GOAL!' && !rep && (msg === 'FACE OFF' || s.cdOn || s.pause > 0);
    o.faceoff = !!fo; o.replay = !!rep || (won && (!pv.wonAt || now - pv.wonAt < 12));   // v0.9.166: don't hold goal fireworks looping forever on end screen
    // breakaway: fast puck driving into my attack half
    if (!brk && human && toward > 1.15 && dA < 1.0 && dA > .35 && s.pause <= 0 && speed > 1.15) { brk = true; brkT = now; } else if (brk && (toward < .6 || now - brkT > 4 || dA < .2)) brk = false;
    o.breakaway = brk;
    // events from the sim's ev string (edge-triggered)
    if (ev !== pv.ev && human) {
      if ((ev === 'shot' || ev === 'save' || ev === 'glove') && now - lastShot > .35) { lastShot = now; M.event('shot'); }
      else if ((ev === 'bigcheck' || ev === 'knockdown') && now - lastHit > 1.2) { lastHit = now; M.event('hit'); }
    }
    if (o.menu) { o.faceoff = false; o.replay = false; }
    // push (throttled; menu/faceoff/replay immediately)
    if (now - lastSet > .08 || o.menu !== last.menu || o.faceoff !== last.faceoff || o.replay !== last.replay) { lastSet = now; var f = o.faceoff, mn = o.menu; delete o.faceoff;
      put(o); if (f !== last.faceoff) { last.faceoff = f; if (f) M.event('faceoff'); else M.setState({ faceoff: false }); } }
    pv.sc = sc.slice(); pv.ev = ev; pv.over = over;
  }
  root.BHMUSIC = { tick: tick, setMute: setMute, unlock: unlock, set: set, cfg: function () { return JSON.parse(JSON.stringify(cfg)); }, info: function () { var i = M.info(); i.cfg = cfg; i.started = started; i.ay = ay; i.press = press; return i; },
    setTeam: function (t) { team = t ? 1 : 0; ay = t ? L : 0; }, engine: M, ver: 'music-adaptive-v01', _start: unlock };
})(typeof window !== 'undefined' ? window : this);
