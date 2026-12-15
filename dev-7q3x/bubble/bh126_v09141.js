/* v0.9.126: pause cinematic (single player), whistle highlight cards, physics-driven sound slots, puck spin after a body hit.
   Dials on Bubble.F126 (query overrides, practice sliders):
     pzcine 1     pause cinematic on/off          pzdown 3.5  seconds to ease from top view down into the cinematic
     pzspin .12   orbit speed (rad/s)             pzlow 28    lowest pitch of the cinematic camera (deg above ice)
     cards 1      whistle highlight cards on/off  cardn 3     max cards          cardlen 1.5  seconds of action per card
     cardspd .5   card playback speed             cardgap .22 seconds between card pops       cardhold 1.2  seconds the stack stays after the last card
     cardmin 3    minimum moment score to be shown
     sfx 1        new sound system on/off         sfxvol .8   master volume for the new sounds
     sndlaunch 1  sndrubber 1  sndmetal 1  sndbody 1  sndstick 1  sndpass 1  sndice 1   per-slot gains (0 = off)
   Cost: pause cam = a few trig ops per frame only while paused. Cards = up to 3 extra scissored renders of the replay scene while the stack shows (about 1.5-3 s per whistle),
   each at the card's small size. Sound = event compares per frame; nodes are created per sound and freed on end (max 6 voices). */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, D = document, T = root.THREE; if (!B) return;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F126 = B.F126 || {};
  var DEF = { pzcine: 1, pzdown: 3.5, pzspin: .12, pzlow: 28, cards: 1, cardn: 3, cardlen: 1.5, cardspd: .5, cardgap: .22, cardhold: 1.2, cardmin: 3,
    sfx: 1, sfxvol: .8, sndlaunch: 1, sndrubber: 1, sndmetal: 1, sndbody: 1, sndstick: 1, sndpass: 1, sndice: 1 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  F.log = F.log || {}; var LG = F.log;
  var L = B.L || 2;
  function nowMs() { return (root.performance && performance.now()) || Date.now(); }
  function teamOf(i) { return i < 6 ? 0 : 1; }

  // ================= 6. pause cinematic =================
  var PZ = { on: false, t: 0, back: 0, chill: false, lastWall: 0 };
  function pausedNow() { var P = root.BH108P; return !!(P && P.paused && F.pzcine > 0); }
  function betweenPlays(st) { return !!(st && (st.pz > 0 || st.pg || st.ft)); }
  function pauseCam(v, cam, st, dt, W, H) {
    if (!T || !v.persp) return cam;
    var pc = v.persp, G = v.G; pc.aspect = W / H; pc.fov = v.phone && W < H ? 62 : 44; pc.near = .01; pc.updateProjectionMatrix();
    var e = Math.min(1, PZ.t / Math.max(.1, F.pzdown)); e = e * e * (3 - 2 * e);
    if (PZ.back > 0) { e *= Math.max(0, PZ.back); }
    var a = PZ.t * (F.pzspin || 0) + .6, pitch = (88 - (88 - (F.pzlow || 28)) * e) * Math.PI / 180, rad = 2.6 - .9 * e;
    var cx = .5, cy = L / 2, lx = cx + (st && st.p ? (st.p[0] - cx) * .35 * e : 0), ly = cy + (st && st.p ? (st.p[1] - cy) * .35 * e : 0);
    var pos = G.localToWorld(new T.Vector3(ly + Math.sin(a) * rad * Math.cos(pitch), rad * Math.sin(pitch) + .05, lx + Math.cos(a) * rad * Math.cos(pitch)));
    var look = G.localToWorld(new T.Vector3(ly, .05, lx));
    pc.position.copy(pos); pc.up.set(0, 1, 0); pc.lookAt(look); pc.zoom = 1; pc.updateProjectionMatrix();
    return pc;
  }

  // ================= 7. whistle highlight cards =================
  var TOP = [], shown = [], cards = null;
  var SCORE = { goal: 10, fightko: 8, glass: 7.5, netoff: 7, knockdown: 6.5, bar: 6.5, glove: 6, post: 6, onetimer: 6, bigcheck: 5.5, online: 5.5, inout: 4.5, bigshot: 5, rim: 3, steal: 3, check: 2.5, poke: 2.5 };
  var LABEL = { goal: 'GOAL', fightko: 'DOWN GOES HE!', glass: 'THROUGH THE GLASS', netoff: 'NET OFF!', knockdown: 'KNOCKED DOWN', bar: 'OFF THE BAR', glove: 'GLOVE SAVE', post: 'OFF THE POST', onetimer: 'ONE-TIMER', bigcheck: 'BIG HIT', online: 'ON THE LINE!', inout: 'IN AND OUT!', bigshot: 'BIG SHOT', rim: 'JUST WIDE', steal: 'TAKEAWAY', check: 'BODY CHECK', poke: 'POKE CHECK' };
  function pushMoment(v, kind, t, p) {
    if (!SCORE[kind] || !v.hist || v.hist.length < 10) return;
    var key = kind + '@' + t.toFixed(2); if (TOP.some(function (m) { return m.key === key; }) || shown.indexOf(key) >= 0) return;
    var F0 = v.hist.slice(), s = SCORE[kind] + Math.min(2, Math.hypot((p || [0, 0])[0] - .5, 0) * 2);   // dynamic bias: moments out wide / fast get a little more
    TOP.push({ key: key, k: kind, t: t, s: s, F: F0, p: p });
    TOP.sort(function (x, y) { return y.s - x.s; }); if (TOP.length > 3) TOP.length = 3;
    try { var G0 = B.moments130 = B.moments130 || []; if (!G0.some(function (m) { return m.key === key; })) { G0.push({ key: key, k: kind, lab: LABEL[kind] || kind, t: t, s: s, F: F0, p: p }); G0.sort(function (x, y) { return y.s - x.s; }); if (G0.length > 12) G0.length = 12; } } catch (e) { }
    LG.moments = (LG.moments || 0) + 1;
  }
  B.moment126 = function (kind, p) { var v = B._r3; if (v) pushMoment(v, kind, v.clock, p); };
  function detect(v, st) {
    var M = v._m126 = v._m126 || {};
    // reuse the existing highlight detector's events
    var EV = []; try { EV = v.hlEv ? [] : []; } catch (e) { }
    var fx = st.fx; if (fx && fx.length > 1 && M.fx !== fx[0]) { if (M.fx != null) { var kk = { C: 'check', B: 'bigcheck', K: 'knockdown', P: 'poke' }[fx[1]]; if (kk) pushMoment(v, kk, v.clock, st.p.slice()); } M.fx = fx[0]; }
    var ev = st.ev; if (ev && ev !== M.ev) { if (SCORE[ev]) pushMoment(v, ev, v.clock, st.p.slice()); if (/^goal/.test(ev)) pushMoment(v, 'goal', v.clock, st.p.slice()); if (ev === 'glove' || ev === 'padsave') { } }
    M.ev = ev;
    var np = st.np; if (np && M.np && np.length) { for (var i = 0; i < np.length && i < M.np.length; i++) { if (np[i] && M.np[i] && np[i][6] && !M.np[i].off) pushMoment(v, 'netoff', v.clock, st.p.slice()); } }
    if (np) M.np = np.map(function (x) { return x ? { off: x[6] } : null; });
    var F2 = st.ft; var fe = F2 && F2.ph === 'end'; if (fe && !M.fe) pushMoment(v, 'fightko', v.clock, st.p.slice()); M.fe = fe;
    if (st.bh126 && M.bh !== st.bh126[0]) { if (M.bh != null && st.bh126[2] > 2.4) pushMoment(v, 'bigshot', v.clock, st.p.slice()); M.bh = st.bh126[0]; }
    var sp = st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 0; if (sp > 3.2 && v.clock - (M.bs || -9) > 2 && (ev === 'save' || ev === 'padsave' || ev === 'glove')) { M.bs = v.clock; pushMoment(v, 'bigshot', v.clock, st.p.slice()); }
  }
  function cardsDom() {
    if (cards) return cards; var css = D.createElement('style'); css.textContent = '#cards126{position:fixed;inset:0;z-index:58;pointer-events:none}' +
      '#cards126 .c{position:absolute;border:3px solid #fff;border-radius:12px;box-shadow:0 10px 30px #000c,0 0 0 2px #0b1530;overflow:hidden;opacity:0;transform:scale(.4) rotate(-6deg);background:transparent}' +
      '#cards126 .c.pop{animation:card126 .38s cubic-bezier(.2,1.7,.4,1) forwards}' +
      '#cards126 .c b{position:absolute;left:0;right:0;bottom:0;padding:4px 6px;font:900 italic 13px "Arial Black",Impact,system-ui;color:#fff;background:linear-gradient(#0000,#000d);text-align:center;letter-spacing:.04em}' +
      '@keyframes card126{0%{opacity:0;transform:scale(.4) rotate(-6deg)}70%{opacity:1;transform:scale(1.06) rotate(1deg)}100%{opacity:1;transform:scale(1) rotate(var(--r,0deg))}}';
    D.head.appendChild(css); cards = D.createElement('div'); cards.id = 'cards126'; (D.getElementById('rot') || D.body).appendChild(cards); return cards;
  }
  var CS = null;
  function F137() { return B.F137 || {}; }
  B.cards126 = { get: function () { return CS; }, hide: function () { if (CS) CS.dismiss = 1; }, active: function () { return !!CS; } };
  function startCards(v) {
    if (!(F.cards > 0)) return; var list = TOP.filter(function (m) { return m.s >= (F.cardmin || 0); }).slice(0, Math.max(0, Math.min(3, F.cardn | 0)));
    TOP = []; if (!list.length) { LG.cardsNone = (LG.cardsNone || 0) + 1; return; }
    list.forEach(function (m) { shown.push(m.key); }); if (shown.length > 60) shown.splice(0, 30);
    list.sort(function (a, b) { return a.t - b.t; });
    var d = cardsDom(); d.innerHTML = ''; var W = v.cv.clientWidth, H = v.cv.clientHeight, n = list.length, cw = Math.min(W * .62, 300), ch = cw * .62;
    CS = { list: list, t: 0, els: [], done: 0, rigs: [] };
    list.forEach(function (m, i) {
      var el = D.createElement('div'); el.className = 'c'; var rot = (i - (n - 1) / 2) * 4; el.style.setProperty('--r', rot + 'deg');
      el.style.width = cw + 'px'; el.style.height = ch + 'px';
      var sp = F137().cardspread; if (sp == null) sp = 1;
      if (sp > 0 && n > 1) { var u = i - (n - 1) / 2, portrait = H >= W;
        if (portrait) { var stepY = Math.min(ch * 1.04, (H * .86 - ch) / (n - 1)) * Math.min(1.6, sp), stepX = Math.min(W - cw - 8, cw * .5) * Math.min(1.6, sp) / Math.max(1, (n - 1) / 2) / 2;
          el.style.left = Math.max(4, Math.min(W - cw - 4, (W - cw) / 2 + u * stepX)) + 'px'; el.style.top = Math.max(H * .06, Math.min(H * .92 - ch, H * .47 - ch / 2 + u * stepY)) + 'px'; }
        else { var stepX2 = Math.min(cw * 1.04, (W * .96 - cw) / (n - 1)) * Math.min(1.6, sp), stepY2 = Math.min(H * .5 - ch / 2, ch * .35) * Math.min(1.6, sp);
          el.style.left = Math.max(4, Math.min(W - cw - 4, (W - cw) / 2 + u * stepX2)) + 'px'; el.style.top = Math.max(4, Math.min(H - ch - 4, H * .42 - ch / 2 + u * stepY2)) + 'px'; } }
      else { el.style.left = ((W - cw) / 2 + (i - (n - 1) / 2) * 26) + 'px'; el.style.top = (H * .2 + i * (ch * .55)) + 'px'; }
      el.innerHTML = '<b>' + (LABEL[m.k] || m.k) + '</b>'; d.appendChild(el); CS.els.push(el);
      m.ct = Math.max(m.F[0].t, m.t - (F.cardlen || 1.5) * (F.cardspd || .5) * .6); m.t0 = m.ct;
    });
    LG.cards = (LG.cards || 0) + n;
  }
  function cardsTick(v, st, dt) {
    if (!CS) return; CS.t += dt; var n = CS.list.length, F7 = F137(), hold = F7.cardhold137;
    CS.list.forEach(function (m, i) { var el = CS.els[i], at = i * (F.cardgap || .22); if (CS.t >= at && !el._p) { el._p = 1; el.classList.add('pop'); }
      if (el._p) { m.ct += dt * (F.cardspd || .5); var last = m.F[m.F.length - 1].t; if (hold !== 0 || true) { if (m.ct > last + .35) { m.ct = m.t0; LG.cardLoops = (LG.cardLoops || 0) + 1; } } } });   // v0.9.137: mini replays loop while the cards stay up
    if (hold === 0) { if (CS.dismiss) { cards.innerHTML = ''; CS = null; LG.cardDismiss = (LG.cardDismiss || 0) + 1; } return; }   // 0 = stay until tap / vote
    var end = (n - 1) * (F.cardgap || .22) + (F.cardlen || 1.5) + (hold != null ? hold : (F.cardhold || 1.2));
    if (CS.t > end || (st && !(st.pz > 0) && CS.t > .8)) { cards.innerHTML = ''; CS = null; }
  }
  function cardsPass(v, st) {
    if (!CS || !T || !v.gl) return; var gl = v.gl, cv = v.cv, W = cv.clientWidth, H = cv.clientHeight, rr = cv.getBoundingClientRect(), sx = rr.width / W || 1;
    var dpr = gl.getPixelRatio ? gl.getPixelRatio() : 1;
    CS.list.forEach(function (m, i) { var el = CS.els[i]; if (!el._p) return; var r = el.getBoundingClientRect(), rot = D.getElementById('rot'), base = rot ? rot.getBoundingClientRect() : { left: 0, top: 0 };
      var x = (r.left - base.left) / sx, y = (r.top - base.top) / sx, w = r.width / sx, h = r.height / sx;
      var H118 = R3.H118; if (!H118) return; var fr = H118.frameAt(m.F, Math.min(m.ct, m.F[m.F.length - 1].t)); if (!fr) return;
      var show = H118.showFromFr(fr, st || { sc: [0, 0] }); var prevRep = v.rep; v.rep = { F: m.F, t: 0, hl: true, card: 1 };
      try { v.place(show); } catch (e) { }
      var cam = v.persp; cam.aspect = w / h; cam.fov = 42; cam.updateProjectionMatrix();
      var gy = m.p && m.p[1] < L / 2 ? B.GY || .128 : L - (B.GY || .128), look = v.G.localToWorld(new T.Vector3(fr.p[1], .03, fr.p[0]));
      var pos = v.G.localToWorld(new T.Vector3(fr.p[1] + (gy > L / 2 ? .55 : -.55), .42, fr.p[0] + .5)); cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(look);
      gl.setScissorTest(true); gl.setViewport(x * dpr, (H - y - h) * dpr, w * dpr, h * dpr); gl.setScissor(x * dpr, (H - y - h) * dpr, w * dpr, h * dpr); gl.clear(true, true, true); gl.render(v.scene, cam); gl.setScissorTest(false);
      gl.setViewport(0, 0, W * dpr, H * dpr);
      v.rep = prevRep; });
    try { if (st) v.place(st); } catch (e) { }
  }

  // ================= 8. sound slots =================
  /* Sound slots: BHSOUND.slots[name] = { buf: AudioBuffer|null, gain }. If a buffer is loaded it is played (playbackRate scales with impact);
     otherwise the built-in synth voice plays. To drop in a recording:  BHSOUND.load('body', 'sounds/body_thud.mp3')  (any browser-decodable audio). */
  var SND = B.BHSOUND = { slots: {}, voices: 0, log: [], ctx: null };
  ['launch', 'rubber', 'metal', 'body', 'stick', 'pass', 'ice', 'boards'].forEach(function (n) { SND.slots[n] = { buf: null, gain: 1 }; });
  function ac() { if (SND.ctx) return SND.ctx; try { var AC = root.AudioContext || root.webkitAudioContext; SND.ctx = new AC(); } catch (e) { } return SND.ctx; }
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (n) { D.addEventListener(n, function () { var c = ac(); if (c && c.state === 'suspended') c.resume().catch(function () { }); }, { passive: true, capture: true }); });
  SND.load = function (name, url) { var c = ac(); if (!c || !SND.slots[name]) return Promise.reject(new Error('no slot ' + name)); return fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (b) { return c.decodeAudioData(b); }).then(function (buf) { SND.slots[name].buf = buf; return true; }); };
  var noiseBuf = null; function noise(c) { if (noiseBuf) return noiseBuf; var b = c.createBuffer(1, c.sampleRate * .5, c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noiseBuf = b; return b; }
  function env(c, t, peak, att, dec) { var g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + att + dec); return g; }
  SND.play = function (name, impact) {
    if (!(F.sfx > 0) || root.BH_MUTE) return; var gk = F['snd' + name]; if (gk != null && !(gk > 0)) return; var c = ac(); if (!c || SND.voices >= 6) return;
    var x = Math.max(0, Math.min(1, impact == null ? .5 : impact)), vol = (F.sfxvol || .8) * (gk == null ? 1 : gk) * (.15 + .85 * x), t = c.currentTime, S = SND.slots[name];
    SND.voices++; setTimeout(function () { SND.voices--; }, 600); SND.log.push([name, +x.toFixed(2)]); if (SND.log.length > 40) SND.log.shift(); LG['snd_' + name] = (LG['snd_' + name] || 0) + 1;
    try {
      if (S.buf) { var src = c.createBufferSource(), g0 = c.createGain(); src.buffer = S.buf; src.playbackRate.value = .85 + .4 * x; g0.gain.value = Math.min(1.2, vol * S.gain); src.connect(g0); g0.connect(c.destination); src.start(t); return; }
      var o, g, f, n, bp;
      if (name === 'launch') {   // "pyeeewooo": rising then falling whistle-like sweep with a little air
        o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(1500, t + .16); o.frequency.exponentialRampToValueAtTime(520, t + .55);
        g = env(c, t, .35 * vol + .05, .03, .55); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .62);
        n = c.createBufferSource(); n.buffer = noise(c); bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, t); bp.frequency.exponentialRampToValueAtTime(2600, t + .2); bp.Q.value = 2;
        g = env(c, t, .12 * vol, .04, .45); n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .55);
      } else if (name === 'metal') {   // metallic ring: a few inharmonic partials
        [1, 2.76, 5.4].forEach(function (m, j) { var q = c.createOscillator(); q.type = 'sine'; q.frequency.value = (1500 + 900 * x) * m * (j ? 1 : 1); var gg = env(c, t, vol * (.35 / (j + 1)), .002, .25 + .35 * x - j * .08); q.connect(gg); gg.connect(c.destination); q.start(t); q.stop(t + .8); });
      } else if (name === 'body') {   // thud: low sine drop + soft noise
        o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150 + 40 * x, t); o.frequency.exponentialRampToValueAtTime(55, t + .14); g = env(c, t, .7 * vol, .004, .16); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .2);
        n = c.createBufferSource(); n.buffer = noise(c); bp = c.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 500; g = env(c, t, .25 * vol, .003, .08); n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .12);
      } else if (name === 'stick') {   // crack: sharp noise tick + short high knock
        n = c.createBufferSource(); n.buffer = noise(c); bp = c.createBiquadFilter(); bp.type = 'highpass'; bp.frequency.value = 1800; g = env(c, t, .6 * vol, .001, .05); n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .07);
        o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(700 + 500 * x, t); o.frequency.exponentialRampToValueAtTime(260, t + .06); g = env(c, t, .35 * vol, .001, .07); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .09);
      } else if (name === 'pass') {   // rip: short filtered noise sweep
        n = c.createBufferSource(); n.buffer = noise(c); bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(700, t); bp.frequency.exponentialRampToValueAtTime(2400 + 1200 * x, t + .09); g = env(c, t, .35 * vol, .01, .1); n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .14);
      } else if (name === 'ice') {   // ice impact: short click, slightly pitched
        n = c.createBufferSource(); n.buffer = noise(c); bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1200 + 1500 * x; bp.Q.value = 3; g = env(c, t, .3 * vol, .001, .04); n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .06);
      } else {   // rubber: dense puck knock off boards / glass
        o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(320 + 160 * x, t); o.frequency.exponentialRampToValueAtTime(140, t + .07); g = env(c, t, .55 * vol, .002, .08); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .11);
        n = c.createBufferSource(); n.buffer = noise(c); bp = c.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 1800; g = env(c, t, .2 * vol, .001, .03); n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .05);
      }
    } catch (e) { }
  };
  function power(sp, ref) { return Math.max(0, Math.min(1, sp / (ref || 3))); }
  var SS = { ev: '', iev: 0, lch: 0, z: 0, vz: 0, bpg: 0, bh: 0, last: 0 };
  function soundStep(v, st) {
    if (!st || v.rep) return; var sp = st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 0, ev = st.ev || '';
    if (st.lch && !SS.lch) SND.play('launch', .8); SS.lch = st.lch || 0;
    var ie = st.iev; if (ie && ie[0] !== SS.iev) { SS.iev = ie[0]; var kk = ie[2]; if (kk === 'shot' || kk === 'tapshot') SND.play('stick', power(Math.max(sp, 2), 3.5)); else if (kk === 'pass' || kk === 'flick') SND.play('pass', power(Math.max(sp, 1.2), 3)); }
    if (ev && ev !== SS.ev) {
      if (ev === 'post' || ev === 'bar') SND.play('metal', power(Math.max(sp, 1), 3));
      else if (ev === 'bump') { if (st.bh126 && st.bh126[0] !== SS.bh) { SS.bh = st.bh126[0]; SND.play('body', power(st.bh126[2], 3.5)); } else SND.play('rubber', power(Math.max(sp, .6), 2.5) * .8); }
      else if (ev === 'save' || ev === 'padsave' || ev === 'glove') SND.play('rubber', power(Math.max(sp, .8), 3) * .7);
      else if (ev === 'shot' || ev === 'onetimer') SND.play('stick', power(Math.max(sp, 2), 3.5));
      else if (ev === 'pass') SND.play('pass', power(Math.max(sp, 1.2), 3));
    }
    SS.ev = ev;
    if (st.bpg && st.bpg[0] !== SS.bpg) { SS.bpg = st.bpg[0]; SND.play('rubber', power(Math.max(sp, .6), 2.5)); }
    // ice: landing after being airborne
    var z = st.z || 0; if (SS.z > .02 && z <= .012 && v.clock - SS.last > .08) { SS.last = v.clock; SND.play('ice', power(Math.max(sp, .8), 3) * .8); } SS.z = z;
  }

  // ================= install =================
  function install() {
    if (!R3 || !R3.prototype.render || !T) return false; if (R3.prototype._bh126) return true; R3.prototype._bh126 = 1;
    function wrapIC() { var cur = R3.prototype.interCam; if (!cur || cur._p126) return; var oIC = cur;
      var f = function (cam, st, dt, W, H) {
      var c = oIC.apply(this, arguments);
      try {
        var pz = pausedNow();
        if (pz && !PZ.on) { PZ.on = true; PZ.t = 0; PZ.back = 0; PZ.chill = betweenPlays(st); LG.pauseCine = (LG.pauseCine || 0) + 1; }
        if (PZ.on) {
          var wall = nowMs(), wdt = PZ.lastWall ? Math.min(.1, (wall - PZ.lastWall) / 1000) : dt; PZ.lastWall = wall;
          if (pz) { PZ.t += wdt; c = pauseCam(this, c, st, wdt, W, H); }
          else { PZ.back = PZ.back > 0 ? PZ.back - wdt / .35 : 1 - wdt / .35; c = pauseCam(this, c, st, wdt, W, H); if (PZ.back <= 0) { PZ.on = false; PZ.lastWall = 0; } }
        }
      } catch (e) { if (!LG.err) LG.err = 'pz ' + e; }
      return c;
    }; f._p126 = 1; R3.prototype.interCam = f; }
    wrapIC();
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      B._r3 = this; wrapIC();
      var r = oRen.apply(this, arguments);
      try {
        if (st && !this.rep) {
          detect(this, st); soundStep(this, st);
          var w = st.wh || 0; if (this._wh126 == null) this._wh126 = w; else if (w !== this._wh126) { this._wh126 = w; if (!(st.pg) && st.msg !== 'GOAL!') startCards(this); }
          // announcement moments (125 layer logs them)
          var AL = B.F125 && B.F125.log && B.F125.log.annLog; if (AL && AL.length) { var lastA = AL[AL.length - 1]; if (this._ann126 !== lastA[1]) { this._ann126 = lastA[1]; if (lastA[0] === 'ON THE LINE!') pushMoment(this, 'online', this.clock, st.p.slice()); else if (lastA[0] === 'IN AND OUT!') pushMoment(this, 'inout', this.clock, st.p.slice()); } }
          cardsTick(this, st, dt); cardsPass(this, st);
          if (st.psp && this.puck) this.puck.rotation.y += st.psp * dt;
        }
      } catch (e) { if (!LG.err2) { LG.err2 = String(e); try { console.error('[v0.9.126]', e); } catch (e2) { } } }
      return r;
    };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
})(window);
