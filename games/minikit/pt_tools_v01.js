/* Zero to Phi playtester tools v01 (members only: needs ztp-playtest_v01.js and the member to be checked in).
   PTTools.mount({ game, version })   floating star button on a game page (only shown to checked-in playtesters)
   PTTools.open({ game, version, tab })  open the sheet: Rate | Mark | Voice | Bug
   Feedback goes through the same studio inbox path as the public feedback button (FormSubmit alias in
   feedback_v01.js, zerotophi+playtest@...), with game, build, device, screen and time attached.
   Offline or failed sends are queued (text only) and retried on the next load. Attachments: voice memo, screenshot. */
(function (root) {
  'use strict';
  if (root.PTTools) return;
  var GOLD = '#ffb300', MAIL = 'zerotophi+playtest@mail.grokbot.com';
  var ENDPOINT = 'https://formsubmit.co/ajax/b5f82194fd36ac01bb5848f0a1c181e1';
  var QKEY = 'ztp:ptq', LKEY = 'ztp:ptlog', loadedAt = Date.now();
  var ctx = { game: '', version: '' }, sheet = null, fab = null, tab = 'rate', rec = null, audio = null, shot = null;

  function jget(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function $(s) { return sheet && sheet.querySelector(s); }
  function who() {
    var i = ''; try { i = JSON.parse(localStorage.getItem('ztp:initials') || '""') || ''; } catch (e) {}
    var u = root.Acct && root.Acct.user && root.Acct.user();
    return (i || 'anon') + (u && u.uid ? ' (' + u.uid.slice(0, 6) + ')' : '');
  }
  function inferGame() { return (document.title || '').replace(/\s*[|\u2013\u2014-]\s*Zero to Phi.*$/i, '').trim() || 'Zero to Phi'; }
  function meta(kind) {
    var g = ctx.game || inferGame();
    return { kind: kind, game: g, build: ctx.version || '', member: who(), device: root.PT ? PT.device() : navigator.userAgent,
      screen: innerWidth + 'x' + innerHeight + ' dpr ' + (devicePixelRatio || 1), page: location.pathname, timestamp: new Date().toISOString() };
  }

  // ---- transport (overridable in tests: PTTools._post)
  function post(fd) {
    return fetch(ENDPOINT, { method: 'POST', headers: { Accept: 'application/json' }, body: fd })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) { return j && (j.success === true || j.success === 'true'); });
  }
  function formOf(m, fields, files) {
    var fd = new FormData();
    fd.append('_subject', 'Playtest ' + m.kind + ': ' + m.game + (m.build ? ' ' + m.build : ''));
    fd.append('_template', 'table'); fd.append('_captcha', 'false');
    Object.keys(m).forEach(function (k) { fd.append(k, m[k]); });
    Object.keys(fields || {}).forEach(function (k) { fd.append(k, fields[k]); });
    (files || []).forEach(function (f) { fd.append(f.name, f.blob, f.filename); });
    return fd;
  }
  function queue(m, fields) { var q = jget(QKEY, []); q.push({ m: m, f: fields }); jset(QKEY, q.slice(-30)); }
  function send(kind, fields, files) {
    var m = meta(kind);
    var p = navigator.onLine === false ? Promise.resolve(false) : Promise.resolve().then(function () { return api._post(formOf(m, fields, files)); }).catch(function () { return false; });
    return p.then(function (ok) {
      if (ok) return 'sent';
      var f = Object.assign({}, fields); if (files && files.length) f.note_attachment = 'attachment was not sent (offline): ' + files.map(function (x) { return x.filename; }).join(', ');
      queue(m, f); return 'queued';
    });
  }
  function flush() {
    var q = jget(QKEY, []); if (!q.length || navigator.onLine === false) return;
    jset(QKEY, []);
    q.forEach(function (it) { Promise.resolve().then(function () { return api._post(formOf(it.m, it.f, [])); }).then(function (ok) { if (!ok) queue(it.m, it.f); }).catch(function () { queue(it.m, it.f); }); });
  }

  // ---- marks (a log of "this moment", kept on the device and sent on request)
  function marks() { return jget(LKEY, []); }
  function mark(note) {
    var g = ctx.game || inferGame(), e = { game: g, build: ctx.version || '', at: new Date().toISOString(), after: Math.round((Date.now() - loadedAt) / 1000), note: String(note || '').slice(0, 200), page: location.pathname };
    var l = marks(); l.push(e); jset(LKEY, l.slice(-100)); return e;
  }

  // ---- css + sheet
  function css() {
    if (document.getElementById('pttCss')) return;
    var s = document.createElement('style'); s.id = 'pttCss';
    s.textContent = '#pttFab{position:fixed;left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));z-index:10040;width:40px;height:40px;border-radius:50%;border:1.5px solid ' + GOLD + ';background:#14121bee;color:' + GOLD + ';font:20px/36px system-ui;text-align:center;cursor:pointer;padding:0;touch-action:manipulation}' +
      '#pttS{position:fixed;inset:0;z-index:10052;display:none;align-items:flex-end;justify-content:center;background:#000a;font:16px/1.35 system-ui,sans-serif;color:#f4efe4}#pttS.on{display:flex}' +
      '#pttS .c{position:relative;background:#16141f;width:min(100vw,460px);max-height:92vh;overflow:auto;border-radius:18px 18px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 40px #000a}' +
      '@media(min-width:640px){#pttS{align-items:center}#pttS .c{border-radius:18px}}' +
      '#pttS h2{margin:0 36px 2px 0;font:700 19px system-ui;color:' + GOLD + '}#pttS .s{font-size:12px;opacity:.65;margin:0 0 10px}' +
      '#pttS .x{position:absolute;top:10px;right:10px;width:36px;height:36px;border:0;border-radius:18px;background:#ffffff14;color:#f4efe4;font:700 20px/36px system-ui;cursor:pointer}' +
      '#pttS .tabs{display:flex;gap:6px;margin:6px 0 12px}#pttS .tabs button{flex:1;padding:9px 4px;border-radius:10px;border:1px solid ' + GOLD + '55;background:none;color:#f4efe4;font:700 13px system-ui;cursor:pointer}#pttS .tabs button[aria-pressed=true]{background:' + GOLD + ';color:#14121b}' +
      '#pttS label{display:block;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:' + GOLD + ';margin:12px 0 4px}' +
      '#pttS input[type=text],#pttS textarea{width:100%;box-sizing:border-box;background:#0b0a10;color:#f4efe4;border:1px solid ' + GOLD + '55;border-radius:12px;padding:11px;font:16px system-ui}#pttS textarea{min-height:100px}' +
      '#pttS input[type=range]{width:100%;accent-color:' + GOLD + '}#pttS .rv{float:right;color:#f4efe4;opacity:.85;text-transform:none;letter-spacing:0}' +
      '#pttS .b{display:block;width:100%;margin-top:12px;padding:13px;border:0;border-radius:12px;background:' + GOLD + ';color:#14121b;font:700 16px system-ui;cursor:pointer}#pttS .b[disabled]{opacity:.45}#pttS .b.g{background:#ffffff14;color:#f4efe4}' +
      '#pttS .big{padding:26px 12px;font-size:20px}#pttS .m{min-height:1.3em;margin-top:10px;font-size:14px;color:' + GOLD + '}#pttS audio,#pttS img{max-width:100%;margin-top:8px;border-radius:10px}' +
      '#pttS ul{margin:8px 0 0;padding-left:18px;font-size:13px;opacity:.85;max-height:140px;overflow:auto}';
    document.head.appendChild(s);
  }
  function build() {
    if (sheet) return;
    css();
    sheet = document.createElement('div'); sheet.id = 'pttS'; sheet.setAttribute('role', 'dialog');
    sheet.innerHTML = '<div class="c"><button class="x" type="button" aria-label="Close">&times;</button><h2>Playtester tools</h2><p class="s" id="pttCtx"></p>' +
      '<div class="tabs"><button type="button" data-t="rate">Rate</button><button type="button" data-t="mark">Mark</button><button type="button" data-t="voice">Voice</button><button type="button" data-t="bug">Bug</button></div><div id="pttBody"></div></div>';
    document.body.appendChild(sheet);
    sheet.querySelector('.x').onclick = close;
    sheet.addEventListener('click', function (e) { if (e.target === sheet) close(); });
    [].forEach.call(sheet.querySelectorAll('.tabs button'), function (b) { b.onclick = function () { show(b.getAttribute('data-t')); }; });
  }
  function gameField() { return ctx.game ? '' : '<label>Which game?</label><input type="text" id="pttG" maxlength="60" placeholder="Game name">'; }
  function readGame() { var g = $('#pttG'); if (g && g.value.trim()) ctx.game = g.value.trim(); }
  function note(t) { var m = $('#pttM'); if (m) m.textContent = t || ''; }

  function show(t) {
    tab = t; build();
    $('#pttCtx').textContent = (ctx.game || 'any game') + (ctx.version ? ' \u00b7 ' + ctx.version : '') + ' \u00b7 ' + (root.PT ? PT.device() : '');
    [].forEach.call(sheet.querySelectorAll('.tabs button'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-t') === t ? 'true' : 'false'); });
    var body = $('#pttBody');
    if (t === 'rate') {
      body.innerHTML = gameField() + ['fun:Fun', 'controls:Controls', 'clarity:Clarity'].map(function (p) { var a = p.split(':'); return '<label>' + a[1] + '<span class="rv" id="pttV_' + a[0] + '">not rated</span></label><input type="range" min="1" max="10" value="5" data-k="' + a[0] + '" data-set="0">'; }).join('') +
        '<label>Anything to add? <span style="text-transform:none;opacity:.7">(optional)</span></label><textarea id="pttT" maxlength="2000" placeholder="What made it fun, or not?"></textarea><button class="b" id="pttSend" type="button" disabled>Send ratings</button><div class="m" id="pttM"></div>';
      [].forEach.call(body.querySelectorAll('input[type=range]'), function (r) { r.oninput = function () { r.setAttribute('data-set', '1'); $('#pttV_' + r.getAttribute('data-k')).textContent = r.value + '/10'; $('#pttSend').disabled = false; }; });
      $('#pttSend').onclick = function () {
        readGame(); var f = { message: ($('#pttT').value || '').trim() };
        [].forEach.call(body.querySelectorAll('input[type=range]'), function (r) { f['rating_' + r.getAttribute('data-k')] = r.getAttribute('data-set') === '1' ? r.value + '/10' : 'not rated'; });
        $('#pttSend').disabled = true; note('Sending\u2026');
        send('ratings', f).then(function (s) { note(s === 'sent' ? 'Thank you! Ratings sent.' : 'Saved. It will send when you are back online.'); });
      };
    } else if (t === 'mark') {
      var n = marks().length;
      body.innerHTML = gameField() + '<button class="b big" id="pttMark" type="button">\u2605 Mark this moment</button>' +
        '<label>Quick note <span style="text-transform:none;opacity:.7">(optional, applies to the next mark)</span></label><input type="text" id="pttN" maxlength="200" placeholder="e.g. goal felt great / lag here">' +
        '<div class="m" id="pttM">' + n + ' marked so far on this device.</div><ul id="pttL"></ul><button class="b g" id="pttSend" type="button" ' + (n ? '' : 'disabled') + '>Send my marks to the studio</button>';
      var list = function () { $('#pttL').innerHTML = marks().slice(-6).reverse().map(function (e) { return '<li>' + esc(new Date(e.at).toLocaleTimeString()) + ' \u00b7 ' + esc(e.game) + ' ' + esc(e.build) + (e.note ? ' \u00b7 ' + esc(e.note) : '') + '</li>'; }).join(''); }; list();
      $('#pttMark').onclick = function () { readGame(); var e = mark($('#pttN').value); $('#pttN').value = ''; note('Marked ' + new Date(e.at).toLocaleTimeString() + ' \u00b7 ' + e.game + ' ' + e.build); $('#pttSend').disabled = false; list(); if (navigator.vibrate) navigator.vibrate(20); };
      $('#pttSend').onclick = function () {
        var l = marks(); if (!l.length) return;
        var txt = l.map(function (e) { return e.at + ' | ' + e.game + ' ' + e.build + ' | +' + e.after + 's on page' + (e.note ? ' | ' + e.note : ''); }).join('\n');
        $('#pttSend').disabled = true; note('Sending\u2026');
        send('moments', { message: txt, count: String(l.length) }).then(function (s) { if (s !== 'sent') { note('Saved. It will send when you are back online.'); } else { note('Sent ' + l.length + ' marks. Thank you!'); } jset(LKEY, []); });
      };
    } else if (t === 'voice') {
      body.innerHTML = gameField() + '<button class="b big" id="pttRec" type="button">\uD83C\uDFA4 Record a voice memo</button><div class="m" id="pttM">Up to 90 seconds. Or attach a recording you already made.</div><div id="pttPrev"></div>' +
        '<label>Attach a file instead</label><input type="file" id="pttF" accept="audio/*" capture>' + '<button class="b" id="pttSend" type="button" disabled>Send voice memo</button>';
      $('#pttRec').onclick = toggleRec;
      $('#pttF').onchange = function () { var f = this.files && this.files[0]; if (f) setAudio(f, f.name); };
      $('#pttSend').onclick = function () {
        if (!audio) return; readGame(); $('#pttSend').disabled = true; note('Sending\u2026');
        send('voice memo', { message: 'Voice memo attached (' + Math.round(audio.blob.size / 1024) + ' KB)' }, [{ name: 'voice_memo', blob: audio.blob, filename: audio.name }]).then(function (s) { note(s === 'sent' ? 'Thank you! Voice memo sent.' : 'Saved the note; the audio could not send offline. Try again when online.'); });
      };
      if (audio) setAudio(audio.blob, audio.name);
    } else {
      body.innerHTML = gameField() + '<label>What went wrong?</label><textarea id="pttT" maxlength="3000" placeholder="What did you do, what did you expect, what happened?"></textarea>' +
        '<label>Screenshot</label><input type="file" id="pttF" accept="image/*">' + (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia ? '<button class="b g" id="pttCap" type="button">Capture this screen</button>' : '') + '<div id="pttPrev"></div>' +
        '<button class="b" id="pttSend" type="button" disabled>Send bug report</button><div class="m" id="pttM"></div>';
      var sync = function () { $('#pttSend').disabled = !($('#pttT').value.trim() || shot); };
      $('#pttT').oninput = sync;
      $('#pttF').onchange = function () { var f = this.files && this.files[0]; if (f) shrink(f).then(function (b) { setShot(b); sync(); }); };
      var cap = $('#pttCap'); if (cap) cap.onclick = capture;
      $('#pttSend').onclick = function () {
        readGame(); $('#pttSend').disabled = true; note('Sending\u2026');
        send('bug', { message: $('#pttT').value.trim() || '(screenshot only)' }, shot ? [{ name: 'screenshot', blob: shot, filename: 'screenshot.jpg' }] : []).then(function (s) { note(s === 'sent' ? 'Thank you! Bug report sent.' : 'Saved. It will send when you are back online.'); });
      };
      if (shot) setShot(shot);
    }
  }
  function setShot(b) { shot = b; var p = $('#pttPrev'); if (!p) return; var u = URL.createObjectURL(b); p.innerHTML = '<img alt="Screenshot preview" src="' + u + '">'; }
  function shrink(file) {
    return new Promise(function (res) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () { var s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.toBlob(function (b) { res(b || file); }, 'image/jpeg', 0.8); };
      img.onerror = function () { res(file); }; img.src = u;
    });
  }
  function capture() {
    navigator.mediaDevices.getDisplayMedia({ video: true }).then(function (st) {
      var v = document.createElement('video'); v.srcObject = st; v.muted = true;
      v.onloadedmetadata = function () { v.play(); setTimeout(function () { var c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); st.getTracks().forEach(function (t) { t.stop(); }); c.toBlob(function (b) { setShot(b); var s = $('#pttSend'); if (s) s.disabled = false; }, 'image/jpeg', 0.8); }, 250); };
    }).catch(function () { note('Screen capture was not allowed. Attach a screenshot instead.'); });
  }
  function setAudio(blob, name) {
    audio = { blob: blob, name: name || 'voice_memo.webm' };
    var p = $('#pttPrev'); if (p) p.innerHTML = '<audio controls src="' + URL.createObjectURL(blob) + '"></audio>';
    var s = $('#pttSend'); if (s) s.disabled = false;
  }
  function toggleRec() {
    var btn = $('#pttRec');
    if (rec) { rec.stop(); return; }
    if (!navigator.mediaDevices || !root.MediaRecorder) { note('Recording is not supported here. Attach a file instead.'); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
      var types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'], mt = ''; for (var i = 0; i < types.length; i++) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(types[i])) { mt = types[i]; break; }
      var chunks = [], r = new MediaRecorder(st, mt ? { mimeType: mt } : undefined), t0 = Date.now(), iv;
      rec = r; btn.textContent = '\u23F9 Stop (0s)';
      r.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      r.onstop = function () {
        clearInterval(iv); st.getTracks().forEach(function (t) { t.stop(); }); rec = null;
        var type = r.mimeType || mt || 'audio/webm', b = new Blob(chunks, { type: type });
        var b2 = $('#pttRec'); if (b2) b2.textContent = '\uD83C\uDFA4 Record again';
        setAudio(b, 'voice_memo.' + (/mp4/.test(type) ? 'm4a' : 'webm'));
      };
      iv = setInterval(function () { var s = Math.round((Date.now() - t0) / 1000); var b3 = $('#pttRec'); if (b3 && rec) b3.textContent = '\u23F9 Stop (' + s + 's)'; if (s >= 90 && rec) rec.stop(); }, 500);
      r.start();
    }).catch(function () { note('Microphone was not allowed. Attach a recording instead.'); });
  }

  function open(o) {
    o = o || {};
    if (!root.PT || !PT.isOn()) return false;
    if (o.game != null) ctx.game = o.game;
    if (o.version != null) ctx.version = o.version;
    build(); show(o.tab || tab); sheet.classList.add('on'); return true;
  }
  function close() { if (sheet) sheet.classList.remove('on'); }
  function paintFab() {
    var on = !!(root.PT && PT.isOn());
    if (on && !fab) { css(); fab = document.createElement('button'); fab.id = 'pttFab'; fab.type = 'button'; fab.title = 'Playtester tools'; fab.setAttribute('aria-label', 'Playtester tools'); fab.textContent = '\u2605'; fab.onclick = function () { open(); }; document.body.appendChild(fab); }
    if (fab) fab.style.display = on ? '' : 'none';
    if (!on) close();
  }
  function mount(o) {
    o = o || {}; if (o.game != null) ctx.game = o.game; if (o.version != null) ctx.version = o.version;
    paintFab(); root.addEventListener('ztp-pt-change', paintFab); flush();
  }

  var api = { mount: mount, open: open, close: close, mark: mark, marks: marks, send: send, flush: flush, _post: post, MAIL: MAIL };
  root.PTTools = api;
  // auto-mount on a game page that includes this script with data-game / data-version
  var me = document.currentScript;
  if (me && me.hasAttribute('data-auto')) {
    var go = function () { mount({ game: me.getAttribute('data-game') || '', version: me.getAttribute('data-version') || '' }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
})(window);
