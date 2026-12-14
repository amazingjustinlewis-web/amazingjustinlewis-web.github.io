/* v0.9.106 adds sliders: pfdark, pfblur, pfsize, pfstr (puck focus experiment). v0.9.105 adds sliders: otr, oth, hiknock, grabr, neth, ctrexag, tapr, stickback; practice net scaled by the same 10%. v0.9.104 adds sliders: popv, popint, cdlen, lockon, lockoff, pegmax. v0.9.103 practice room extras: v0.9.102 tap + fatigue panel, plus sliders for blkmin, blkv, ctrcatch, ctrwide, ctrpoke, lslow, ltime, lcap, lrate. */
(function (root) {
  'use strict';
  var B = root.Bubble, P = root.PRAC; if (!B || !P) return; var F = B.GKF, TAP = B.TAP, TR = B.TR, BLK = B.BLK, CTRC = B.CTRC, CTRW = B.CTRW, LG = B.LG;
  var css = document.createElement('style'); css.textContent = '#px102b{position:fixed;left:8px;bottom:8px;z-index:60;background:#1d2a44;color:#fff;border:1px solid #4a6aa8;border-radius:10px;padding:8px 12px;font:600 13px system-ui}' +
    '#px102{position:fixed;left:8px;bottom:48px;z-index:60;width:270px;max-height:70vh;overflow:auto;background:rgba(14,22,38,.94);color:#e8eefc;border:1px solid #4a6aa8;border-radius:12px;padding:10px;font:12px system-ui;display:none}' +
    '#px102 h4{margin:6px 0 4px;font-size:13px}#px102 label{display:flex;justify-content:space-between;margin-top:5px}#px102 input[type=range]{width:100%}#px102 button{margin:3px 4px 3px 0;background:#2b4a86;color:#fff;border:1px solid #6c8fd0;border-radius:8px;padding:5px 9px;font:600 12px system-ui}' +
    '#px102 button.on{background:#2f8a4a}#gfBar{height:12px;border-radius:6px;background:#333;overflow:hidden;margin-top:4px}#gfFill{height:100%;width:100%;background:linear-gradient(90deg,#e04848,#e8c040,#4ad06a)}' +
    '#gfMini{position:fixed;right:8px;bottom:8px;z-index:60;background:rgba(14,22,38,.9);color:#fff;border-radius:8px;padding:5px 8px;font:600 12px system-ui;display:none}';
  document.head.appendChild(css);
  var btn = document.createElement('button'); btn.id = 'px102b'; btn.textContent = '\u26a1 Tap + Goalie fatigue'; document.body.appendChild(btn);
  var pan = document.createElement('div'); pan.id = 'px102'; document.body.appendChild(pan);
  var mini = document.createElement('div'); mini.id = 'gfMini'; document.body.appendChild(mini);
  btn.onclick = function () { pan.style.display = pan.style.display === 'block' ? 'none' : 'block'; };
  try { if (P.S && P.netBase && !P._net105) { P._net105 = 1; var nm = /[?&]neth=([\d.]+)/.exec(String(location.search || '')), sc = (nm ? parseFloat(nm[1]) : .101) / .112; P.S.netH = Math.round(P.S.netH * sc * 10000) / 10000; P.netBase.h = P.S.netH; if (P.setNet) P.setNet(P.S.netH, P.S.netW, .6 - P.S.mesh * .58, P.S.coll); var sn = document.getElementById('sNH'); if (sn) { sn.value = P.S.netH; sn.dispatchEvent(new Event('input', { bubbles: true })); } } } catch (e) { }
  var SL = [
    ['tvbad', 'Scorebox TV auto-off above frame time (ms)', 16, 200, 1, function () { return B.F118 ? (B.F118.tvbad || 32) : 32; }, function (v) { if (B.F118) B.F118.tvbad = v; }],
    ['fsfree', 'Free-skate between whistle and faceoff (0/1)', 0, 1, 1, function () { return B.F118 ? B.F118.fsfree : 0; }, function (v) { if (B.F118) B.F118.fsfree = v; }],
    ['whbeat', 'Whistle beat before anything changes (s)', 0, 4, 0.1, function () { return B.F118 ? B.F118.whbeat : 0; }, function (v) { if (B.F118) B.F118.whbeat = v; }],
    ['fsk', 'Free-skate speed x', 0.2, 2.5, 0.05, function () { return B.F118 ? B.F118.fsk : 0; }, function (v) { if (B.F118) B.F118.fsk = v; }],
    ['fsint', 'Free-skate interaction (meet / mill) x', 0, 3, 0.1, function () { return B.F118 ? B.F118.fsint : 0; }, function (v) { if (B.F118) B.F118.fsint = v; }],
    ['gearrad', 'Gear pickup distance', 0, 0.8, 0.02, function () { return B.F118 ? B.F118.gearrad : 0; }, function (v) { if (B.F118) B.F118.gearrad = v; }],
    ['gearpop', 'Regular-play gear pop distance', 0, 0.2, 0.01, function () { return B.F118 ? B.F118.gearpop : 0; }, function (v) { if (B.F118) B.F118.gearpop = v; }],
    ['gearfr', 'Gear pickup dip (frames, 1-3)', 1, 3, 1, function () { return B.F118 ? B.F118.gearfr : 0; }, function (v) { if (B.F118) B.F118.gearfr = v; }],
    ['jcatch', 'Jump catch (0/1)', 0, 1, 1, function () { return B.F118 ? B.F118.jcatch : 0; }, function (v) { if (B.F118) B.F118.jcatch = v; }],
    ['jhang', 'Jump hang (frames)', 3, 5, 1, function () { return B.F118 ? B.F118.jhang : 0; }, function (v) { if (B.F118) B.F118.jhang = v; }],
    ['jover', 'Jump over-reach allowance (fraction above reach)', 0, 0.5, 0.01, function () { return B.F118 ? B.F118.jover : 0; }, function (v) { if (B.F118) B.F118.jover = v; }],
    ['iexit', 'Intermission skate-off (0/1)', 0, 1, 1, function () { return B.F118 ? B.F118.iexit : 0; }, function (v) { if (B.F118) B.F118.iexit = v; }],
    ['igather', 'Intermission gather time (s)', 0, 8, 0.1, function () { return B.F118 ? B.F118.igather : 0; }, function (v) { if (B.F118) B.F118.igather = v; }],
    ['ovl', 'Replay overlay window (0 = 117 full screen)', 0, 1, 1, function () { return B.F118 ? B.F118.ovl : 0; }, function (v) { if (B.F118) B.F118.ovl = v; }],
    ['ovloop', 'Overlay replay LOOP default (0/1)', 0, 1, 1, function () { return B.F118 ? B.F118.ovloop : 0; }, function (v) { if (B.F118) B.F118.ovloop = v; }],
    ['ovspd', 'Overlay replay speed', 0.1, 1.5, 0.05, function () { return B.F118 ? B.F118.ovspd : 0; }, function (v) { if (B.F118) B.F118.ovspd = v; }],
    ['ovlen', 'Overlay replay length (s)', 1, 8, 0.1, function () { return B.F118 ? B.F118.ovlen : 0; }, function (v) { if (B.F118) B.F118.ovlen = v; }],
    ['ovpre', 'Replay lead-in (s before the usual start)', 0, 4, .05, function () { return B.F118 ? B.F118.ovpre : 0; }, function (v) { if (B.F118) B.F118.ovpre = v; }],
    ['ovpost', 'Replay extra tail (s after the usual end)', 0, 2, .05, function () { return B.F118 ? B.F118.ovpost : 0; }, function (v) { if (B.F118) B.F118.ovpost = v; }],
    ['ovpremax', 'Trim: how much earlier the start handle can go (s)', 0, 4, .1, function () { return B.F118 ? B.F118.ovpremax : 0; }, function (v) { if (B.F118) B.F118.ovpremax = v; }],
    ['ovpostmax', 'Trim: how much later the end handle can go (s)', 0, 3, .1, function () { return B.F118 ? B.F118.ovpostmax : 0; }, function (v) { if (B.F118) B.F118.ovpostmax = v; }],
    ['fingline', 'Thumb-offset line visible (0/1; crosshair always on)', 0, 1, 1, function () { return B.F121 ? B.F121.fingline : 0; }, function (v) { if (B.F121) B.F121.fingline = v; }],
    ['ovpanv', 'Replay drag up/down sign (1 = finger, -1 = old)', -1, 1, 2, function () { return B.F121 ? B.F121.ovpanv : 0; }, function (v) { if (B.F121) B.F121.ovpanv = v; }],
    ['hcatchk', 'Held skater catch radius x', 1, 2, 0.05, function () { return B.F121 ? B.F121.hcatchk : 0; }, function (v) { if (B.F121) B.F121.hcatchk = v; }],
    ['hreel', 'Held reel-in reach (x tap reach)', 0, 2, 0.05, function () { return B.F121 ? B.F121.hreel : 0; }, function (v) { if (B.F121) B.F121.hreel = v; }],
    ['hreelk', 'Held reel-in pull', 0, 15, 0.5, function () { return B.F121 ? B.F121.hreelk : 0; }, function (v) { if (B.F121) B.F121.hreelk = v; }],
    ['hreelv', 'Held reel-in max puck speed', 0, 2, 0.05, function () { return B.F121 ? B.F121.hreelv : 0; }, function (v) { if (B.F121) B.F121.hreelv = v; }],
    ['aipoke', 'AI poke a pinned puck (0/1)', 0, 1, 1, function () { return B.F121 ? B.F121.aipoke : 0; }, function (v) { if (B.F121) B.F121.aipoke = v; }],
    ['pokestall', 'Pinned time before poke (s)', 0.1, 3, 0.1, function () { return B.F121 ? B.F121.pokestall : 0; }, function (v) { if (B.F121) B.F121.pokestall = v; }],
    ['poker', 'Poke reach', 0.03, 0.25, 0.01, function () { return B.F121 ? B.F121.pokeR : 0; }, function (v) { if (B.F121) B.F121.pokeR = v; }],
    ['pokesp', 'Poke speed', 0.2, 2, 0.05, function () { return B.F121 ? B.F121.pokesp : 0; }, function (v) { if (B.F121) B.F121.pokesp = v; }],
    ['pokecd', 'Poke cooldown (s)', 0.1, 3, 0.1, function () { return B.F121 ? B.F121.pokecd : 0; }, function (v) { if (B.F121) B.F121.pokecd = v; }],
    ['aistr', 'AI centre stretch episodes / min', 0, 10, 0.25, function () { return B.F121 ? B.F121.aistr : 0; }, function (v) { if (B.F121) B.F121.aistr = v; }],
    ['aistrmax', 'AI centre stretch max offset', 0, 0.2, 0.01, function () { return B.F121 ? B.F121.aistrmax : 0; }, function (v) { if (B.F121) B.F121.aistrmax = v; }],
    ['hap', 'Haptics master (0 = off)', 0, 2, 0.05, function () { return B.F121 ? B.F121.hap : 0; }, function (v) { if (B.F121) B.F121.hap = v; }],
    ['haplock', 'Haptic: puck lock intensity', 0, 3, 0.05, function () { return B.F121 ? B.F121.haplock : 0; }, function (v) { if (B.F121) B.F121.haplock = v; }],
    ['haphit', 'Haptic: check delivered', 0, 3, 0.05, function () { return B.F121 ? B.F121.haphit : 0; }, function (v) { if (B.F121) B.F121.haphit = v; }],
    ['hapmate', 'Haptic: teammate knocked down', 0, 3, 0.05, function () { return B.F121 ? B.F121.hapmate : 0; }, function (v) { if (B.F121) B.F121.hapmate = v; }],
    ['hapjar', 'Haptic: you get checked', 0, 3, 0.05, function () { return B.F121 ? B.F121.hapjar : 0; }, function (v) { if (B.F121) B.F121.hapjar = v; }],
    ['hapjarpk', 'Haptic: checked with puck x', 1, 2, 0.05, function () { return B.F121 ? B.F121.hapjarpk : 0; }, function (v) { if (B.F121) B.F121.hapjarpk = v; }],
    ['gcovfr', 'Goalie drop-to-cover blend (frames)', 1, 6, 1, function () { return B.F121 ? B.F121.gcovfr : 0; }, function (v) { if (B.F121) B.F121.gcovfr = v; }],
    ['gpopfr', 'Goalie pop-up blend after a miss (frames)', 1, 6, 1, function () { return B.F121 ? B.F121.gpopfr : 0; }, function (v) { if (B.F121) B.F121.gpopfr = v; }],
    ['gbreath', 'Goalie breathing ready intensity', 0, 2, 0.05, function () { return B.F122 ? B.F122.gbreath : 0; }, function (v) { if (B.F122) B.F122.gbreath = v; }],
    ['gsnap', 'Snap glove save (0/1)', 0, 1, 1, function () { return B.F122 ? B.F122.gsnap : 0; }, function (v) { if (B.F122) B.F122.gsnap = v; }],
    ['gsnapspd', 'Snap glove speed f1-f3 (1 = 3 frames, 1.5 = 2 frames)', 0.5, 2.5, 0.05, function () { return B.F122 ? B.F122.gsnapspd : 0; }, function (v) { if (B.F122) B.F122.gsnapspd = v; }],
    ['gsnapbl', 'Snap glove blend-in (frames)', 0, 6, 1, function () { return B.F122 ? B.F122.gsnapbl : 0; }, function (v) { if (B.F122) B.F122.gsnapbl = v; }],
    ['gcatchr', 'Snap glove catch reach (m, glove to puck)', 0.05, 0.8, 0.01, function () { return B.F122 ? B.F122.gcatchr : 0; }, function (v) { if (B.F122) B.F122.gcatchr = v; }],
    ['gmissfr', 'Snap miss follow-through (frames past f3)', 0, 6, 1, function () { return B.F122 ? B.F122.gmissfr : 0; }, function (v) { if (B.F122) B.F122.gmissfr = v; }],
    ['gmissbl', 'Snap miss blend-out (frames)', 1, 12, 1, function () { return B.F122 ? B.F122.gmissbl : 0; }, function (v) { if (B.F122) B.F122.gmissbl = v; }],
    ['grec', 'Glove recoil roll (rad)', 0, 1.2, 0.02, function () { return B.F122 ? B.F122.grec : 0; }, function (v) { if (B.F122) B.F122.grec = v; }],
    ['grecarm', 'Lower-arm knock (rad)', 0, 0.8, 0.02, function () { return B.F122 ? B.F122.grecarm : 0; }, function (v) { if (B.F122) B.F122.grecarm = v; }],
    ['grecfr', 'Recoil duration (frames)', 1, 12, 1, function () { return B.F122 ? B.F122.grecfr : 0; }, function (v) { if (B.F122) B.F122.grecfr = v; }],
    ['gsnapr', 'Snap mirrored to blocker side (0/1)', 0, 1, 1, function () { return B.F122 ? B.F122.gsnapr : 0; }, function (v) { if (B.F122) B.F122.gsnapr = v; }],
    ['gcovgate', 'Goalie cover gate (0 = 124 behaviour)', 0, 1, 1, function () { return B.F125 ? B.F125.gcovgate : 0; }, function (v) { if (B.F125) B.F125.gcovgate = v; }],
    ['gcovsp', 'Cover only if puck slower than (rink/s)', 0, 1.0, 0.05, function () { return B.F125 ? B.F125.gcovsp : 0; }, function (v) { if (B.F125) B.F125.gcovsp = v; }],
    ['gcovd', 'Cover only if puck within (rink units) of his feet', 0.02, 0.2, 0.005, function () { return B.F125 ? B.F125.gcovd : 0; }, function (v) { if (B.F125) B.F125.gcovd = v; }],
    ['gcovcr', 'Cover only inside crease depth (rink units)', 0.05, 0.4, 0.01, function () { return B.F125 ? B.F125.gcovcr : 0; }, function (v) { if (B.F125) B.F125.gcovcr = v; }],
    ['ovan', 'Replay: anchor goal replay on drop + release (0/1)', 0, 1, 1, function () { return B.F125 ? B.F125.ovan : 0; }, function (v) { if (B.F125) B.F125.ovan = v; }],
    ['ovanpre', 'Replay: seconds before the release', 0, 3, 0.1, function () { return B.F125 ? B.F125.ovanpre : 0; }, function (v) { if (B.F125) B.F125.ovanpre = v; }],
    ['ovanpost', 'Replay: seconds after the drop', 0, 3, 0.1, function () { return B.F125 ? B.F125.ovanpost : 0; }, function (v) { if (B.F125) B.F125.ovanpost = v; }],
    ['ovanmax', 'Replay: longest anchored window (s)', 2, 12, 0.5, function () { return B.F125 ? B.F125.ovanmax : 0; }, function (v) { if (B.F125) B.F125.ovanmax = v; }],
    ['hapdown', 'Haptic: thumb down on puck carrier', 0, 1, 1, function () { return B.F125 ? B.F125.hapdown : 0; }, function (v) { if (B.F125) B.F125.hapdown = v; }],
    ['hapgrab', 'Haptic: puck reaches thumbed player', 0, 1, 1, function () { return B.F125 ? B.F125.hapgrab : 0; }, function (v) { if (B.F125) B.F125.hapgrab = v; }],
    ['ann', 'Announcements (ON THE LINE / IN AND OUT / GOAL)', 0, 1, 1, function () { return B.F125 ? B.F125.ann : 0; }, function (v) { if (B.F125) B.F125.ann = v; }],
    ['anncd', 'IN AND OUT shared rate limit, both ends (s)', 0, 20, 0.5, function () { return B.F125 ? B.F125.anncd : 0; }, function (v) { if (B.F125) B.F125.anncd = v; }],
    ['annlinecd', 'ON THE LINE rate limit (s)', 0, 10, 0.5, function () { return B.F125 ? B.F125.annlinecd : 0; }, function (v) { if (B.F125) B.F125.annlinecd = v; }],
    ['annhold', 'Announcement hold (s)', 0.3, 4, 0.1, function () { return B.F125 ? B.F125.annhold : 0; }, function (v) { if (B.F125) B.F125.annhold = v; }],
    ['layfill', 'Phone: rink fills screen width (0/1)', 0, 1, 1, function () { return B.F125 ? B.F125.layfill : 0; }, function (v) { if (B.F125) B.F125.layfill = v; }],
    ['laypad', 'Phone: side margin (fraction of width)', 0, 0.1, 0.002, function () { return B.F125 ? B.F125.laypad : 0; }, function (v) { if (B.F125) B.F125.laypad = v; }],
    ['statk', 'Phone: stats scale', 0.8, 1.8, 0.02, function () { return B.F125 ? B.F125.statk : 0; }, function (v) { if (B.F125) B.F125.statk = v; }],
    ['sck', 'Phone: score meter scale', 0.8, 1.8, 0.02, function () { return B.F125 ? B.F125.sck : 0; }, function (v) { if (B.F125) B.F125.sck = v; }],
    ['hudfade', 'Phone: HUD opacity when puck near', 0, 1, 0.05, function () { return B.F125 ? B.F125.hudfade : 0; }, function (v) { if (B.F125) B.F125.hudfade = v; }],
    ['ovhold', 'Overhead cinematic hold after skip (s)', 0, 20, 0.5, function () { return B.F118 ? B.F118.ovhold : 0; }, function (v) { if (B.F118) B.F118.ovhold = v; }],
    ['tvcam', 'Scorebox TV cam (HEAVY; 0/1)', 0, 1, 1, function () { return B.F118 ? B.F118.tvcam : 0; }, function (v) { if (B.F118) B.F118.tvcam = v; }],
    ['tvfps', 'Scorebox screens fps', 5, 30, 1, function () { return B.F118 ? B.F118.tvfps : 0; }, function (v) { if (B.F118) B.F118.tvfps = v; }],
    ['tvres', 'Scorebox screen resolution (px)', 128, 512, 32, function () { return B.F118 ? B.F118.tvres : 0; }, function (v) { if (B.F118) B.F118.tvres = v; }],
    ['cinek', 'Overhead cinematic height x', 0.5, 1.8, 0.05, function () { return B.F118 ? B.F118.cinek : 0; }, function (v) { if (B.F118) B.F118.cinek = v; }],
    ['imont', 'Intermission montage clips', 0, 6, 1, function () { return B.F118 ? B.F118.imont : 0; }, function (v) { if (B.F118) B.F118.imont = v; }],
    ['hlock', 'Puck-lock haptic tick (0/1; Android only)', 0, 1, 1, function () { return B.F117 ? B.F117.hlock : 0; }, function (v) { if (B.F117) { B.F117.hlock = v; if (v > 0 && B.hlockTick) B.hlockTick(); } }],
    ['hlockms', 'Puck-lock tick length (ms)', 3, 20, 1, function () { return B.F117 ? B.F117.hlockms : 6; }, function (v) { if (B.F117) { B.F117.hlockms = v; if (B.hlockTick) B.hlockTick(); } }],
    ['hapother', 'Other in-play vibrations (0 = off)', 0, 1, 1, function () { return B.F117 ? B.F117.hapother : 0; }, function (v) { if (B.F117) B.F117.hapother = v; }],
    ['whipk', 'Whip range (x of 0.9.116; .5 = half)', 0, 1.5, 0.05, function () { return B.F117 ? B.F117.whipk : 0; }, function (v) { if (B.F117) B.F117.whipk = v; }],
    ['prec', 'Contact precision (0 = 0.9.116, 1 = tight)', 0, 1, 0.05, function () { return B.F117 ? B.F117.prec : 0; }, function (v) { if (B.F117) B.F117.prec = v; }],
    ['selrule', 'Touch-down: nearest natural centre (0/1)', 0, 1, 1, function () { return B.F117 ? B.F117.selrule : 0; }, function (v) { if (B.F117) B.F117.selrule = v; }],
    ['selboost', 'Grab catch-up boost (1/s)', 0, 12, 0.5, function () { return B.F117 ? B.F117.selboost : 0; }, function (v) { if (B.F117) B.F117.selboost = v; }],
    ['gcdrate', 'Grip-centre drift rate (higher = instant)', 2, 40, 1, function () { return B.F117 ? B.F117.gcdrate : 0; }, function (v) { if (B.F117) B.F117.gcdrate = v; }],
    ['leash', 'Aim leash (0/1)', 0, 1, 1, function () { return B.F117 ? B.F117.leash : 0; }, function (v) { if (B.F117) B.F117.leash = v; }],
    ['leashmax', 'Leash max (aimer diameters)', 1, 6, 0.25, function () { return B.F117 ? B.F117.leashmax : 0; }, function (v) { if (B.F117) B.F117.leashmax = v; }],
    ['leashsoft', 'Leash softening starts at (fraction)', 0, 0.95, 0.05, function () { return B.F117 ? B.F117.leashsoft : 0; }, function (v) { if (B.F117) B.F117.leashsoft = v; }],
    ['leashfast', 'Leash bypass finger speed (widths/s)', 0.4, 4, 0.1, function () { return B.F117 ? B.F117.leashfast : 0; }, function (v) { if (B.F117) B.F117.leashfast = v; }],
    ['aimcone', 'Aim assist cone (deg)', 0, 30, 1, function () { return B.F117 ? B.F117.aimcone : 0; }, function (v) { if (B.F117) B.F117.aimcone = v; }],
    ['aimmax', 'Aim assist max pull (deg)', 0, 15, 0.5, function () { return B.F117 ? B.F117.aimmax : 0; }, function (v) { if (B.F117) B.F117.aimmax = v; }],
    ['glassthr', 'Glass crack shot speed', 3, 4.6, 0.05, function () { return B.F117 ? B.F117.glassthr : 0; }, function (v) { if (B.F117) B.F117.glassthr = v; }],
    ['glassp', 'Glass crack chance on a hard shot', 0, 0.3, 0.01, function () { return B.F117 ? B.F117.glassp : 0; }, function (v) { if (B.F117) B.F117.glassp = v; }],
    ['gbp', 'Glass break chance on a board hit', 0, 0.1, 0.005, function () { return B.F117 ? B.F117.gbp : 0; }, function (v) { if (B.F117) B.F117.gbp = v; }],
    ['tempo', 'Tempo-scaled game speed (0 off, 1 full)', 0, 1, 0.05, function () { return B.F117 ? B.F117.tempo : 0; }, function (v) { if (B.F117) B.F117.tempo = v; }],
    ['tempomin', 'Tempo min speed', 0.7, 1, 0.01, function () { return B.F117 ? B.F117.tempomin : 0; }, function (v) { if (B.F117) B.F117.tempomin = v; }],
    ['tempomax', 'Tempo max speed', 1, 1.4, 0.01, function () { return B.F117 ? B.F117.tempomax : 0; }, function (v) { if (B.F117) B.F117.tempomax = v; }],
    ['tempoknee', 'Tempo S-curve knee (0 linear, higher = firmer holds)', 0, 4, .1, function () { return B.F117 ? B.F117.tempoknee : 0; }, function (v) { if (B.F117) B.F117.tempoknee = v; }],
    ['gkcalm', 'Goalie calm (s low-pass, 0 off)', 0, 0.6, 0.02, function () { return B.F117 ? B.F117.gkcalm : 0; }, function (v) { if (B.F117) B.F117.gkcalm = v; }],
    ['ctrchg', 'Charged-pass power bonus (0 off)', 0, 0.15, 0.01, function () { return B.F117 ? B.F117.ctrchg : 0; }, function (v) { if (B.F117) B.F117.ctrchg = v; }],
    ['glow', 'Puck glows (0 removed, 1 back)', 0, 1, 1, function () { return B.F117 ? B.F117.glow : 0; }, function (v) { if (B.F117) B.F117.glow = v; }],
    ['tapspread', 'Tap spread (x half-puck margin)', 0, 3, .1, function () { return TAP ? TAP.spread : 1; }, function (v) { if (TAP) TAP.spread = v; }],
    ['blkmin', 'Block width at top speed', 0.05, 1, .05, function () { return BLK ? BLK.min : .25; }, function (v) { if (BLK) BLK.min = v; }],
    ['blkv', 'Block thinning ends at speed', 1, 5, .1, function () { return BLK ? BLK.v : 3; }, function (v) { if (BLK) BLK.v = v; }],
    ['ctrcatch', 'Winger-to-centre catch reach', 1, 1.4, .02, function () { return CTRC ? CTRC.k : 1.1; }, function (v) { if (CTRC) CTRC.k = v; }],
    ['ctrwide', 'Centre wide-puck reach (skater widths)', 0, 2, .1, function () { return CTRW ? CTRW.k : 1; }, function (v) { if (CTRW) CTRW.k = v; }],
    ['ctrpoke', 'Auto-poke into that extra', 0, 1, .05, function () { return CTRW ? CTRW.poke : .5; }, function (v) { if (CTRW) CTRW.poke = v; }],
    ['lslow', 'Loose-puck grab at slow speed', 1, 3, .1, function () { return LG ? LG.slow : 1.8; }, function (v) { if (LG) LG.slow = v; }],
    ['ltime', 'Grab growth per second loose', 0, 1.5, .05, function () { return LG ? LG.time : .45; }, function (v) { if (LG) LG.time = v; }],
    ['lcap', 'Max grab-sphere multiplier', 1, 4, .1, function () { return LG ? LG.cap : 2.5; }, function (v) { if (LG) LG.cap = v; }],
    ['lrate', 'Grab-growth ramp speed', .5, 8, .1, function () { return LG ? LG.rate : 4.6; }, function (v) { if (LG) LG.rate = v; }],
    ['popv', 'Pop variation (0 = old pop)', 0, 2, .1, function () { return B.PV ? B.PV.popv : 1.18; }, function (v) { if (B.PV) B.PV.popv = v; }],
    ['popint', 'Pop strength vs game intensity', 0, 2, .1, function () { return B.PV ? B.PV.popint : 1.18; }, function (v) { if (B.PV) B.PV.popint = v; }],
    ['cdlen', 'Puck-drop countdown (s, 0 = off)', 0, 4, .1, function () { return B.PV ? B.PV.cdlen : 1.5; }, function (v) { if (B.PV) B.PV.cdlen = v; }],
    ['lockon', 'Net pegs locked (s per cycle, 0 = never)', 0, 6, .1, function () { return B.NLK ? B.NLK.on : 2; }, function (v) { if (B.NLK) B.NLK.on = v; }],
    ['lockoff', 'Net pegs unlocked (s per cycle, 0 = always locked)', 0, 6, .1, function () { return B.NLK ? B.NLK.off : 1; }, function (v) { if (B.NLK) B.NLK.off = v; }],
    ['pegmax', 'Max peg lift while locked', .002, .03, .001, function () { return B.NLK ? B.NLK.max : .01; }, function (v) { if (B.NLK) B.NLK.max = v; }],
    ['otr', 'One-timer radius (x, 0 = off)', 0, 3, .1, function () { return B.OT2 ? B.OT2.otr : 1; }, function (v) { if (B.OT2) B.OT2.otr = v; }],
    ['oth', 'One-timer max puck height', .02, .2, .005, function () { return B.OT2 ? B.OT2.oth : .085; }, function (v) { if (B.OT2) B.OT2.oth = v; }],
    ['hiknock', 'High-puck knockdown max reach', .05, .3, .005, function () { return B.OT2 ? B.OT2.hik : .17; }, function (v) { if (B.OT2) B.OT2.hik = v; }],
    ['grabr', 'Grab sphere scale (radius + height)', .6, 2.5, .05, function () { return B.GR ? B.GR.k : 1.2; }, function (v) { if (B.GR) B.GR.k = v; }],
    ['neth', 'Net height', .04, .16, .002, function () { return B.NETS ? B.NETS.h : .101; }, function (v) { if (B.setNet) B.setNet(v, 0, null, 0); }],
    ['ctrexag', 'Centre puck slide exaggeration (x)', 1, 3, .05, function () { return B.CTRW ? B.CTRW.ex : 1.6; }, function (v) { if (B.CTRW) B.CTRW.ex = v; }],
    ['tapr', 'Tap radius (puck circle around skater)', .02, .45, .005, function () { return TAP ? TAP.pr : .20; }, function (v) { if (TAP) TAP.pr = v; }],
    ['stickback', 'Dropped-stick return delay (s)', .3, 6, .1, function () { return root.BH105 && root.BH105.gear ? root.BH105.gear.stickback : 1.5; }, function (v) { if (root.BH105 && root.BH105.gear) root.BH105.gear.stickback = v; }],
    ['pfdark', 'Puck focus: darken edges (0/1)', 0, 1, 1, function () { return root.BH106 ? root.BH106.pf.dark : 0; }, function (v) { if (root.BH106) { root.BH106.pf.dark = v ? 1 : 0; root.BH106.save(); root.BH106.sync(); } }],
    ['pfblur', 'Puck focus: blur edges (0/1)', 0, 1, 1, function () { return root.BH106 ? root.BH106.pf.blur : 0; }, function (v) { if (root.BH106) { root.BH106.pf.blur = v ? 1 : 0; root.BH106.pf.blurOff = 0; root.BH106.save(); root.BH106.sync(); } }],
    ['pfsize', 'Puck focus feather (0 wide, 1 med, 2 close)', 0, 2, 1, function () { return root.BH106 ? ({ wide: 0, med: 1, close: 2 })[root.BH106.pf.size] : 1; }, function (v) { if (root.BH106) { root.BH106.pf.size = ['wide', 'med', 'close'][Math.round(v)] || 'med'; root.BH106.save(); root.BH106.sync(); } }],
    ['pfstr', 'Puck focus strength', .1, 1, .05, function () { return root.BH106 ? root.BH106.pf.str : .5; }, function (v) { if (root.BH106) { root.BH106.pf.str = v; root.BH106.save(); root.BH106.sync(); } }],
    ['gfdrain', 'Fatigue drain rate', 0, 4, .1, function () { return F.drain; }, function (v) { F.drain = v; }],
    ['gfrec', 'Recovery rate', 0, 4, .1, function () { return F.recover; }, function (v) { F.recover = v; }],
    ['gfeff', 'Fatigue effect strength', 0, 3, .1, function () { return F.effect; }, function (v) { F.effect = v; }],
    ['gfrt', 'Rattled duration (s)', 0, 8, .5, function () { return F.rattleT; }, function (v) { F.rattleT = v; }],
    ['gfrs', 'Rattled strength', 0, 3, .1, function () { return F.rattle; }, function (v) { F.rattle = v; }],
    ['gfflurry', 'Flurry threshold (shots in 3 s)', 2, 8, 1, function () { return F.flurryN; }, function (v) { F.flurryN = v; }],
    ['gfscr', 'Scrambled strength', 0, 3, .1, function () { return F.scr; }, function (v) { F.scr = v; }] ];
  var GK = root.BH994 && root.BH994.cfg, GKMq = B.GKM; if (GKMq && GKMq._padBase == null) GKMq._padBase = (GKMq.padMul != null ? GKMq.padMul : .55) * (B.GSLIDE ? B.GSLIDE.k : 1);
  var SL2 = [ ['gsnap', 'Goalie pose snap (x faster attack, 0 = old ease)', 0, 2.5, .1, function () { return GK ? GK.snap : 1.4; }, function (v) { if (GK) GK.snap = v; }],
    ['ghold', 'Goalie pose-to-pose hold (frames)', 0, 4, .5, function () { return GK ? GK.hold : 1.5; }, function (v) { if (GK) GK.hold = v; }],
    ['ghit', 'Goalie hit (0 off, 1 AI goalie only, 2 any goalie)', 0, 2, 1, function () { return B.GHIT ? B.GHIT.on : 2; }, function (v) { if (B.GHIT) B.GHIT.on = v; }],
    ['ghitspd', 'Goalie hit speed (x his keyed frame spacing, 1 = as keyed)', 0.3, 2.5, 0.05, function () { return B.GHIT ? B.GHIT.spd : 1; }, function (v) { if (B.GHIT) B.GHIT.spd = v; }],
    ['ghitbl', 'Goalie hit blend-in (frames, from any pose into f11)', 0, 10, 1, function () { return B.GHIT ? B.GHIT.bl : 3; }, function (v) { if (B.GHIT) B.GHIT.bl = v; }],
    ['ghitout', 'Goalie hit blend-out (frames, coil back to ready)', 1, 24, 1, function () { return B.GHIT ? B.GHIT.out : 8; }, function (v) { if (B.GHIT) B.GHIT.out = v; }],
    ['ghithold', 'Goalie hit coil hold (s)', 0, 1, 0.05, function () { return B.GHIT ? B.GHIT.hold : 0.25; }, function (v) { if (B.GHIT) B.GHIT.hold = v; }],
    ['ghitr', 'Goalie hit trigger reach (skater within, rink units)', 0.04, 0.3, 0.01, function () { return B.GHIT ? B.GHIT.r : 0.13; }, function (v) { if (B.GHIT) B.GHIT.r = v; }],
    ['ghitdly', 'Goalie hit trigger delay (s a skater must stay in reach)', 0, 0.6, 0.02, function () { return B.GHIT ? B.GHIT.dly : 0.12; }, function (v) { if (B.GHIT) B.GHIT.dly = v; }],
    ['ghitcd', 'Goalie hit cooldown (s)', 0, 6, 0.1, function () { return B.GHIT ? B.GHIT.cd : 2.5; }, function (v) { if (B.GHIT) B.GHIT.cd = v; }],
    ['ghitf', 'Goalie hit force on skaters (x shove)', 0, 3, 0.05, function () { return B.GHIT ? B.GHIT.f : 1; }, function (v) { if (B.GHIT) B.GHIT.f = v; }],
    ['ghitkd', 'Goalie hit knock-down chance (0-1)', 0, 1, 0.05, function () { return B.GHIT ? B.GHIT.kd : 0.35; }, function (v) { if (B.GHIT) B.GHIT.kd = v; }],
    ['gstr', 'Stretch saves on wide lateral reaches (1 = on)', 0, 1, 1, function () { return B.GSTR ? B.GSTR.on : 1; }, function (v) { if (B.GSTR) B.GSTR.on = v; }],
    ['gstrw', 'Stretch save: lateral reach that triggers it (metres, his frame)', .3, 1.6, .02, function () { return B.GSTR ? B.GSTR.w : .8; }, function (v) { if (B.GSTR) B.GSTR.w = v; }],
    ['gstrh', 'Stretch save: puck height split low / upright (metres)', .2, 1.2, .02, function () { return B.GSTR ? B.GSTR.h : .55; }, function (v) { if (B.GSTR) B.GSTR.h = v; }],
    ['glunge', 'High lunge (0 off, 1 on)', 0, 1, 1, function () { return B.GLUNGE ? B.GLUNGE.on : 1; }, function (v) { if (B.GLUNGE) B.GLUNGE.on = v; }],
    ['glungespd', 'High lunge speed (x his keyed frame spacing)', 0.3, 2.5, 0.05, function () { return B.GLUNGE ? B.GLUNGE.spd : 1; }, function (v) { if (B.GLUNGE) B.GLUNGE.spd = v; }],
    ['glungebl', 'High lunge blend-in (frames, from any pose into f1)', 0, 10, 1, function () { return B.GLUNGE ? B.GLUNGE.bl : 3; }, function (v) { if (B.GLUNGE) B.GLUNGE.bl = v; }],
    ['glungereach', 'High lunge reach (x root travel / max lateral)', 0.3, 1.5, 0.05, function () { return B.GLUNGE ? B.GLUNGE.reach : 1; }, function (v) { if (B.GLUNGE) B.GLUNGE.reach = v; }],
    ['glungecatch', 'High lunge glove catch radius (metres)', 0.1, 1, 0.02, function () { return B.GLUNGE ? B.GLUNGE.catchR : 0.35; }, function (v) { if (B.GLUNGE) B.GLUNGE.catchR = v; }],
    ['glungeh', 'High lunge min puck height / arrival (metres)', 0, 1.2, 0.02, function () { return B.GLUNGE ? B.GLUNGE.h : 0.3; }, function (v) { if (B.GLUNGE) B.GLUNGE.h = v; }],
    ['glungeout', 'High lunge branch / end blend (frames)', 1, 24, 1, function () { return B.GLUNGE ? B.GLUNGE.out : 6; }, function (v) { if (B.GLUNGE) B.GLUNGE.out = v; }],
    ['fw', 'Goal fireworks (0 off, 1 on)', 0, 1, 1, function () { return B.FW ? B.FW.on : 1; }, function (v) { if (B.FW) B.FW.on = v; }],
    ['fwscale', 'Fireworks particle scale (x)', .2, 2, .05, function () { return B.FW ? B.FW.scale : 1; }, function (v) { if (B.FW) B.FW.scale = v; }],
    ['fwmax', 'Fireworks particle cap, desktop', 100, 1400, 50, function () { return B.FW ? B.FW.max : 1400; }, function (v) { if (B.FW) B.FW.max = v; }],
    ['fwphone', 'Fireworks particle cap, phone', 60, 900, 10, function () { return B.FW ? B.FW.phone : 450; }, function (v) { if (B.FW) B.FW.phone = v; }],
    ['gslide', 'Goalie slide on pads (x, 1 = v0.9.106 minus 20%)', .6, 2, .05, function () { return B.GSLIDE ? B.GSLIDE.k : 1.2; }, function (v) { if (B.GSLIDE) B.GSLIDE.k = v; if (GKMq) GKMq.padMul = GKMq._padBase / v; }],
    ['gcover', 'Cover preference (0 = block, 1 = old cover)', 0, 1, .05, function () { return B.GCOVER ? B.GCOVER.pref : .25; }, function (v) { if (B.GCOVER) B.GCOVER.pref = v; }],
    ['tapscr', 'Scramble tap circle near the net (x)', 1, 3, .1, function () { return B.TAPSCR ? B.TAPSCR.k : 2.05; }, function (v) { if (B.TAPSCR) B.TAPSCR.k = v; }],
    ['flicklift', 'Flick lift (0 = off)', 0, 1.5, .05, function () { return B.FLICK ? B.FLICK.k : .5; }, function (v) { if (B.FLICK) B.FLICK.k = v; }],
    ['dotjit', 'Faceoff dot landing spread', 0, .1, .005, function () { return B.DOTARC ? B.DOTARC.jit : .035; }, function (v) { if (B.DOTARC) B.DOTARC.jit = v; }],
    ['sogr', 'Shots-on-goal radius', .2, 1.2, .02, function () { return B.SOG ? B.SOG.r : .62; }, function (v) { if (B.SOG) B.SOG.r = v; }],
    ['ctrwmax', 'Centre wide carry clamp (body widths each side)', 0, 6, .1, function () { return B.CTRW && B.CTRW.kH != null ? B.CTRW.kH : 2.8; }, function (v) { if (B.CTRW) B.CTRW.kH = v; }],
    ['ctrlat', 'Centre lateral x finger / sweep', .5, 8, .1, function () { return B.CTRW ? B.CTRW.lat : 3.6; }, function (v) { if (B.CTRW) B.CTRW.lat = v; }],
    ['ctrslide', 'Centre player slide off his line (x stretch)', .5, 2, .05, function () { return B.CTRW && B.CTRW.slide != null ? B.CTRW.slide : 1.10; }, function (v) { if (B.CTRW) B.CTRW.slide = v; }],
    ['bncfall', 'Bounce restitution fall-off (0 = off)', 0, 2, .05, function () { return B.BNCFALL ? B.BNCFALL.k : 1; }, function (v) { if (B.BNCFALL) B.BNCFALL.k = v; }],
    ['bncreset', 'Bounce fall-off reset gap (s)', 0, 2, .05, function () { return B.BNCFALL ? B.BNCFALL.reset : .5; }, function (v) { if (B.BNCFALL) B.BNCFALL.reset = v; }],
    ['bncpost', 'Posts/crossbar exempt from fall-off (1 = on)', 0, 1, 1, function () { return B.BNCFALL && B.BNCFALL.post ? 1 : 0; }, function (v) { if (B.BNCFALL) B.BNCFALL.post = v > 0; }],
    ['regrabnat', 'Re-grab uses natural body centre (1 = on)', 0, 1, 1, function () { return B.REGRAB && B.REGRAB.nat ? 1 : 0; }, function (v) { if (B.REGRAB) B.REGRAB.nat = v > 0; }],
    ['ctrlift', 'Centre back-release lift (0 = off)', 0, 2, .05, function () { return B.CTRLIFT ? B.CTRLIFT.k : 1; }, function (v) { if (B.CTRLIFT) B.CTRLIFT.k = v; }],
    ['ctrliftmax', 'Centre back-release max arrival height', 0, .08, .002, function () { return B.CTRLIFT ? B.CTRLIFT.max : .034; }, function (v) { if (B.CTRLIFT) B.CTRLIFT.max = v; }],
    ['ctrflat', 'Centre front-release power bonus', 0, .4, .01, function () { return B.CTRLIFT ? B.CTRLIFT.flat : .10; }, function (v) { if (B.CTRLIFT) B.CTRLIFT.flat = v; }],
    ['aimcone', 'Shot aim-assist cone (deg, 0 = off)', 0, 45, 1, function () { return B.AIM ? B.AIM.cone : 20; }, function (v) { if (B.AIM) B.AIM.cone = v; }],
    ['aimmax', 'Shot aim-assist max correction (deg, 0 = off)', 0, 25, 1, function () { return B.AIM ? B.AIM.max : 10; }, function (v) { if (B.AIM) B.AIM.max = v; }],
    ['sprspin', 'Spring-offset puck spin (0 = off)', 0, 1.5, .05, function () { return B.SPRSPIN ? B.SPRSPIN.k : .3; }, function (v) { if (B.SPRSPIN) B.SPRSPIN.k = v; }],
    ['ctrspk', 'Centre spring stiffness (along line)', 0, 300, 5, function () { return B.CTRS ? B.CTRS.spk : 120; }, function (v) { if (B.CTRS) B.CTRS.spk = v; }],
    ['ctrspd', 'Centre spring damping', 0, 40, .5, function () { return B.CTRS ? B.CTRS.spd : 9; }, function (v) { if (B.CTRS) B.CTRS.spd = v; }],
    ['ctrface', 'Centre shot: max turn from facing goalie (deg)', 0, 60, 1, function () { return B.CTRS ? B.CTRS.face : 22; }, function (v) { if (B.CTRS) B.CTRS.face = v; }],
    ['ctrspr', 'Centre shot: spring carry along line', 0, 0.1, 0.005, function () { return B.CTRS ? B.CTRS.spr : 0.035; }, function (v) { if (B.CTRS) B.CTRS.spr = v; }],
    ['ctrsnap', 'Centre shot: quick-flick wrist power (+)', 0, 0.6, 0.02, function () { return B.CTRS ? B.CTRS.snap : 0.22; }, function (v) { if (B.CTRS) B.CTRS.snap = v; }],
    ['ctrchaos', 'Centre shot: long-flick chaos (rad)', 0, 0.3, 0.01, function () { return B.CTRS ? B.CTRS.chaos : 0.09; }, function (v) { if (B.CTRS) B.CTRS.chaos = v; }],
    ['ctrwind', 'Centre shot: slapshot wind-up power (+)', 0, 0.8, 0.02, function () { return B.CTRS ? B.CTRS.wind : 0.3; }, function (v) { if (B.CTRS) B.CTRS.wind = v; }],
    ['ctrcurve', 'Centre shot: off-centre C-curve', 0, 2.5, 0.05, function () { return B.CTRS ? B.CTRS.curve : 1; }, function (v) { if (B.CTRS) B.CTRS.curve = v; }],
    ['ctrchg', 'Charged pass: power per charge level', 0, 0.15, 0.005, function () { return B.CTRS ? B.CTRS.chg : 0.05; }, function (v) { if (B.CTRS) B.CTRS.chg = v; }],
    ['ctrchgg', 'Charged pass: charge growth with movement', 0, 8, 0.1, function () { return B.CTRS ? B.CTRS.chgG : 2.5; }, function (v) { if (B.CTRS) B.CTRS.chgG = v; }],
    ['gcdmax', 'Grab offset cap (widths past reach)', 0, 2, .05, function () { return B.GCD ? B.GCD.max : .5; }, function (v) { if (B.GCD) B.GCD.max = v; }],
    ['gcdrate', 'Grab offset decay rate while held', 0, 20, .2, function () { return B.GCD ? B.GCD.rate : 6; }, function (v) { if (B.GCD) B.GCD.rate = v; }],
    ['gcdback', 'Grab offset snap-back rate on release', 10, 200, 5, function () { return B.GCD ? B.GCD.back : 90; }, function (v) { if (B.GCD) B.GCD.back = v; }],
    ['ldrift', 'Extra friction after a slow loose puck', 0, 8, .1, function () { return B.LDRIFT ? B.LDRIFT.k : 2.4; }, function (v) { if (B.LDRIFT) B.LDRIFT.k = v; }],
    ['ldriftt', 'Seconds loose-and-slow before extra friction', 0, 3, .05, function () { return B.LDRIFT ? B.LDRIFT.t : 1; }, function (v) { if (B.LDRIFT) B.LDRIFT.t = v; }],
    ['grabring', 'Gold equator grab-band on loose puck (0/1)', 0, 1, 1, function () { return B.GRABRING ? (B.GRABRING.on ? 1 : 0) : 1; }, function (v) { if (!B.GRABRING) B.GRABRING = { on: !!v }; else B.GRABRING.on = !!v; }],
    ['edgelump', 'Board-line possession bulge size (0 = off)', 0, 2, .05, function () { return B.EDGELUMP ? B.EDGELUMP.sz : 1; }, function (v) { if (!B.EDGELUMP) B.EDGELUMP = { on: v > 0, sz: v }; else { B.EDGELUMP.sz = v; if (v <= 0) B.EDGELUMP.on = 0; else B.EDGELUMP.on = 1; } }],
    ['whip', 'Crack of the whip: power pop (0 = off)', 0, 0.6, 0.01, function () { return B.WHIP ? B.WHIP.k : 0.18; }, function (v) { if (B.WHIP) B.WHIP.k = v; }],
    ['whipwin', 'Whip window: stretch fraction needed', 0.4, 1, 0.02, function () { return B.WHIP ? B.WHIP.win : 0.8; }, function (v) { if (B.WHIP) B.WHIP.win = v; }],
    ['grain', 'Against the grain: shot bonus (0 = off)', 0, 0.4, 0.01, function () { return B.GRAIN ? B.GRAIN.k : 0.1; }, function (v) { if (B.GRAIN) B.GRAIN.k = v; }],
    ['grainms', 'Against the grain: goalie delay (ms)', 0, 200, 5, function () { return B.GRAIN ? B.GRAIN.ms : 50; }, function (v) { if (B.GRAIN) B.GRAIN.ms = v; }],
    ['fake', 'Fake shot: goalie bite (x, 0 = off)', 0, 2, 0.05, function () { return B.FAKE ? B.FAKE.k : 1; }, function (v) { if (B.FAKE) B.FAKE.k = v; }],
    ['fakebite', 'Fake shot: bite duration (ms)', 0, 1000, 25, function () { return B.FAKE ? B.FAKE.ms : 450; }, function (v) { if (B.FAKE) B.FAKE.ms = v; }],
    ['scrR', 'Screens: skater cylinder radius', 0.01, 0.12, 0.005, function () { return B.SCREEN ? B.SCREEN.R : 0.045; }, function (v) { if (B.SCREEN) B.SCREEN.R = v; }],
    ['scrms', 'Screens: max goalie delay (ms)', 0, 400, 10, function () { return B.SCREEN ? B.SCREEN.ms : 140; }, function (v) { if (B.SCREEN) B.SCREEN.ms = v; }],
    ['scrfall', 'Screens: soft falloff exponent', 0.3, 4, 0.1, function () { return B.SCREEN ? B.SCREEN.fall : 1.5; }, function (v) { if (B.SCREEN) B.SCREEN.fall = v; }],
    ['bncall', 'Bounce fall-off on EVERY puck (0 = spring shots only)', 0, 1, 1, function () { return B.BNCFALL ? B.BNCFALL.all : 0; }, function (v) { if (B.BNCFALL) B.BNCFALL.all = v; }],
    ['rpdesc', 'Goal-replay camera descent (s)', 0.3, 6, 0.1, function () { return B.RPSEQ ? B.RPSEQ.desc : 3; }, function (v) { if (B.RPSEQ) B.RPSEQ.desc = v; }],
    ['rpdescp', 'Replay descent pitch (deg below horizon)', 10, 80, 1, function () { return B.RPSEQ ? B.RPSEQ.descp : 42; }, function (v) { if (B.RPSEQ) B.RPSEQ.descp = v; }],
    ['rpdesch', 'Replay descent camera height', 0.06, 1, 0.01, function () { return B.RPSEQ ? B.RPSEQ.desch : 0.26; }, function (v) { if (B.RPSEQ) B.RPSEQ.desch = v; }],
    ['rprew', 'Goal-replay rewind scramble (s)', 0.2, 3, 0.05, function () { return B.RPSEQ ? B.RPSEQ.rew : 1; }, function (v) { if (B.RPSEQ) B.RPSEQ.rew = v; }],
    ['rp1len', 'Replay 1: game seconds shown', 1, 8, 0.5, function () { return B.RPSEQ ? B.RPSEQ.rp1len : 3; }, function (v) { if (B.RPSEQ) B.RPSEQ.rp1len = v; }],
    ['rp1spd', 'Replay 1: speed', 0.1, 1, 0.05, function () { return B.RPSEQ ? B.RPSEQ.rp1spd : 0.5; }, function (v) { if (B.RPSEQ) B.RPSEQ.rp1spd = v; }],
    ['rp2len', 'Replay 2 (angle cut): game seconds shown', 1, 8, 0.5, function () { return B.RPSEQ ? B.RPSEQ.rp2len : 3; }, function (v) { if (B.RPSEQ) B.RPSEQ.rp2len = v; }],
    ['rp2spd', 'Replay 2: speed', 0.1, 1, 0.05, function () { return B.RPSEQ ? B.RPSEQ.rp2spd : 0.5; }, function (v) { if (B.RPSEQ) B.RPSEQ.rp2spd = v; }],
    ['rp3len', 'Replay 3 (cinematic): ON-SCREEN seconds', 1, 12, 0.5, function () { return B.RPSEQ ? B.RPSEQ.rp3len : 6; }, function (v) { if (B.RPSEQ) B.RPSEQ.rp3len = v; }],
    ['rp3spd', 'Replay 3: speed', 0.1, 1, 0.05, function () { return B.RPSEQ ? B.RPSEQ.rp3spd : 0.25; }, function (v) { if (B.RPSEQ) B.RPSEQ.rp3spd = v; }],
    ['rpaft', 'Post-goal aftermath (s)', 0, 12, 0.5, function () { return B.RPSEQ ? B.RPSEQ.aft : 6; }, function (v) { if (B.RPSEQ) B.RPSEQ.aft = v; }],
    ['rpaftramp', 'Aftermath slow-mo ramp to normal (s)', 0.2, 6, 0.1, function () { return B.RPSEQ ? B.RPSEQ.aftramp : 2.5; }, function (v) { if (B.RPSEQ) B.RPSEQ.aftramp = v; }],
    ['rporb', 'Replay orbit drag sensitivity', 0, 3, 0.1, function () { return B.RPSEQ ? B.RPSEQ.orb : 1; }, function (v) { if (B.RPSEQ) B.RPSEQ.orb = v; }],
    ['rppinch', 'Replay pinch zoom sensitivity', 0, 3, 0.1, function () { return B.RPSEQ ? B.RPSEQ.pinch : 1; }, function (v) { if (B.RPSEQ) B.RPSEQ.pinch = v; }],
    ['rpskipd', 'Skip button fade-in delay (s)', 0, 4, 0.1, function () { return B.RPSEQ ? B.RPSEQ.skipd : 0.9; }, function (v) { if (B.RPSEQ) B.RPSEQ.skipd = v; }],
    ['fingoff', 'Finger aim offset (px above thumb, 0 = off)', 0, 120, 2, function () { return B.FING ? B.FING.px : 56; }, function (v) { if (!B.FING) B.FING = { px: v }; else B.FING.px = v; }],
    ['rsmooth', 'Remote input smoothing (s, 0 = off)', 0, .2, .01, function () { return B.RSMOOTH ? B.RSMOOTH.tau : .05; }, function (v) { if (B.RSMOOTH) B.RSMOOTH.tau = v; }],
    ['cfz', 'Soft Follow max zoom (0.33 = +1/3)', 0, 1, .01, function () { return B.CF ? B.CF.maxZ : .33; }, function (v) { if (B.CF) B.CF.maxZ = v; }],
    ['cftilt', 'Soft Follow max tilt (deg)', 0, 20, .5, function () { return B.CF ? B.CF.maxTilt : 10; }, function (v) { if (B.CF) B.CF.maxTilt = v; }],
    ['cfsmooth', 'Soft Follow smoothing (s)', .04, 1, .02, function () { return B.CF ? B.CF.smooth : .22; }, function (v) { if (B.CF) B.CF.smooth = v; }],
    ['spinjit', 'Spin variation per shot (+-)', 0, .5, .02, function () { return P.spinJit; }, function (v) { P.spinJit = v; }] ];
  if (P.spinJit == null) P.spinJit = .1;
  var oFire = P.fire; P.fire = function () { var ok = oFire.apply(this, arguments); if (ok && P.sim && P.sim.pw && P.spinJit > 0) { var j = P.spinJit; P.sim.pw = P.sim.pw.map(function (x) { return x * (1 + (Math.random() - .5) * 2 * j); }); } return ok; };   // mild spin variation (there was none)
  P.randomize = function (inclPower) { var r = Math.random, set = function (id, v) { var e = document.getElementById(id); if (e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } else return false; return true; };
    var S = P.S, ang = Math.round(-80 + r() * 160), tg = Math.round((r() * 2.4 - 1.2) * 100) / 100, sp = Math.round(r() * 100) / 100, pw = Math.round((.5 + r() * .5) * 100) / 100;
    if (!set('sA', ang)) S.angle = ang; if (!set('sT', tg)) S.target = tg; if (!set('sS', sp)) S.spin = sp; if (inclPower && !set('sP', pw)) S.power = pw; return { angle: ang, target: tg, spin: sp, power: inclPower ? pw : S.power }; };
  // v0.9.117 shot log (B.SHOTLOG): practice shots are marked here; game releases are logged in the sim
  var oFireLog = P.fire; P.fire = function () { var ok = oFireLog.apply(this, arguments); try { if (ok && P.sim && P.sim.logShotMark && P.gi >= 0) P.sim.logShotMark({ who: 'PR', team: 1 - TR[P.gi].t }); } catch (e) { } return ok; };
  var h = '<h4>Tap shot</h4><button id="bTap">TAP SHOT (random aim)</button><span id="tapRd"></span>';
  h += row(SL[0]) + '<h4>Passing / blocking / loose puck</h4>';
  for (var k = 1; k <= 9; k++) h += row(SL[k]);
  h += '<h4>Goalie fatigue</h4><button id="gfOn"></button><button id="gfRst">Refresh goalie</button><div id="gfBar"><div id="gfFill"></div></div><div id="gfTxt"></div>';
  for (var k = 10; k < SL.length; k++) h += row(SL[k]);
  h += '<h4>v0.9.107-108: goalie snap / cover / centre shot / game feel</h4>'; SL2.forEach(function (d) { h += row(d); });
  h += '<h4>Randomize shot</h4><button id="bRnd">\ud83c\udfb2 Randomize shot</button><label style="justify-content:flex-start;gap:6px"><input type="checkbox" id="cRndP"> include power</label><span id="rndRd"></span>';
  h += '<h4>Shot log</h4><div><button id="slCsv">Download CSV</button><button id="slTxt">Download TXT</button><button id="slClr">Clear</button> <span id="slN"></span></div><div id="slBox" style="max-height:180px;overflow:auto;font:11px/1.25 ui-monospace,monospace;margin-top:4px"></div>';
  pan.innerHTML = h + '<div style="opacity:.7;margin-top:6px">Drains on shots, saves and lateral pushes; recovers on whistles and calm play. Not in the main game yet.</div>';
  function row(d) { return '<label><span>' + d[1] + '</span><b id="v_' + d[0] + '"></b></label><input type="range" id="r_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '">'; }
  SL.concat(SL2).forEach(function (d) { var e = document.getElementById('r_' + d[0]); if (!e) return; e.value = d[5](); document.getElementById('v_' + d[0]).textContent = (+e.value).toFixed(d[4] <= .02 ? 2 : d[4] < 1 ? 1 : 0);
    e.addEventListener('input', function () { d[6](+e.value); document.getElementById('v_' + d[0]).textContent = (+e.value).toFixed(d[4] < 1 ? 1 : 0); }); });
  var lastTap = '';
  document.getElementById('bRnd').onclick = function () { var o = P.randomize(document.getElementById('cRndP').checked); document.getElementById('rndRd').textContent = ' angle ' + o.angle + '\u00b0, target ' + o.target + ', spin ' + o.spin + (document.getElementById('cRndP').checked ? ', power ' + o.power : ''); };
  document.getElementById('bTap').onclick = function () { var s = P.sim; if (!s || !s.tapAim) return; var t = TR[P.gi].t === 0 ? 1 : 0, A = s.tapAim(t), nh = (B.BOX && B.BOX.NH) || .045;
    P.fire(true, { target: (A.x - .5) / (B.GW || .077), height: A.z / nh }); lastTap = ' x ' + ((A.x - .5) / (B.GW || .077)).toFixed(2) + ' GW, h ' + (A.z / nh).toFixed(2) + ' NH'; document.getElementById('tapRd').textContent = lastTap; };
  function gT() { return P.gi >= 0 ? TR[P.gi].t : 1; }
  document.getElementById('gfOn').onclick = function () { F.on = !F.on; };
  document.getElementById('gfRst').onclick = function () { F.reset(); };
  setInterval(function () { if (!F) return; var o = document.getElementById('gfOn'); o.textContent = 'Fatigue: ' + (F.on ? 'ON' : 'OFF'); o.classList.toggle('on', F.on);
    var st = F.state(gT()), pct = Math.round(st.E * 100), tag = (st.rattled > 0 ? ' RATTLED ' + st.rattled.toFixed(1) + 's' : '') + (st.scrambled > 0 ? ' SCRAMBLED ' + st.scrambled.toFixed(1) + 's' : '');
    document.getElementById('gfFill').style.width = pct + '%'; document.getElementById('gfTxt').textContent = 'Endurance ' + pct + '%' + tag;
    mini.style.display = F.on ? 'block' : 'none'; mini.textContent = '\ud83e\udd45 Goalie ' + pct + '%' + tag; }, 150);
  function dl(name, txt, mime) { try { var b = new Blob([txt], { type: mime }), u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 500); } catch (e) { } }
  var slLast = -1;
  function slRender() { var L = B.SHOTLOG || [], box = document.getElementById('slBox'); if (!box) return; var key = L.length + ':' + (L.length ? L[L.length - 1].res : ''); if (key === slLast) return; slLast = key;
    var cols = ['n', 'who', 'spX', 'spD', 'sprFA', 'lift', 'spin', 'speed', 'aim', 'whip', 'scrMs', 'res'], h = '<table style="border-collapse:collapse"><tr>' + cols.map(function (c) { return '<th style="padding:1px 4px;text-align:left;border-bottom:1px solid #fff4">' + c + '</th>'; }).join('') + '</tr>';
    L.slice(-60).reverse().forEach(function (r) { h += '<tr>' + cols.map(function (c) { return '<td style="padding:1px 4px">' + (r[c] == null ? '' : r[c]) + '</td>'; }).join('') + '</tr>'; }); box.innerHTML = h + '</table>'; document.getElementById('slN').textContent = L.length + ' shots'; }
  document.getElementById('slCsv').onclick = function () { dl('shot-log.csv', B.shotLogCSV ? B.shotLogCSV() : '', 'text/csv'); };
  document.getElementById('slTxt').onclick = function () { dl('shot-log.txt', B.shotLogTXT ? B.shotLogTXT() : '', 'text/plain'); };
  document.getElementById('slClr').onclick = function () { (B.SHOTLOG || []).length = 0; slLast = -1; slRender(); };
  setInterval(slRender, 400); slRender();
  root.PX102 = { tapLast: function () { return lastTap; } };
})(window);
