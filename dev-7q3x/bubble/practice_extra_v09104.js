/* v0.9.104 adds sliders: popv, popint, cdlen, lockon, lockoff, pegmax. v0.9.103 practice room extras: v0.9.102 tap + fatigue panel, plus sliders for blkmin, blkv, ctrcatch, ctrwide, ctrpoke, lslow, ltime, lcap, lrate. */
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
  var SL = [ ['tapspread', 'Tap spread (x half-puck margin)', 0, 3, .1, function () { return TAP ? TAP.spread : 1; }, function (v) { if (TAP) TAP.spread = v; }],
    ['blkmin', 'Block width at top speed', 0.05, 1, .05, function () { return BLK ? BLK.min : .25; }, function (v) { if (BLK) BLK.min = v; }],
    ['blkv', 'Block thinning ends at speed', 1, 5, .1, function () { return BLK ? BLK.v : 3; }, function (v) { if (BLK) BLK.v = v; }],
    ['ctrcatch', 'Winger-to-centre catch reach', 1, 1.4, .02, function () { return CTRC ? CTRC.k : 1.1; }, function (v) { if (CTRC) CTRC.k = v; }],
    ['ctrwide', 'Centre wide-puck reach (skater widths)', 0, 2, .1, function () { return CTRW ? CTRW.k : 1; }, function (v) { if (CTRW) CTRW.k = v; }],
    ['ctrpoke', 'Auto-poke into that extra', 0, 1, .05, function () { return CTRW ? CTRW.poke : .5; }, function (v) { if (CTRW) CTRW.poke = v; }],
    ['lslow', 'Loose-puck grab at slow speed', 1, 3, .1, function () { return LG ? LG.slow : 1.8; }, function (v) { if (LG) LG.slow = v; }],
    ['ltime', 'Grab growth per second loose', 0, 1.5, .05, function () { return LG ? LG.time : .45; }, function (v) { if (LG) LG.time = v; }],
    ['lcap', 'Max grab-sphere multiplier', 1, 4, .1, function () { return LG ? LG.cap : 2.5; }, function (v) { if (LG) LG.cap = v; }],
    ['lrate', 'Grab-growth ramp speed', .5, 6, .1, function () { return LG ? LG.rate : 2.8; }, function (v) { if (LG) LG.rate = v; }],
    ['popv', 'Pop variation (0 = old pop)', 0, 2, .1, function () { return B.PV ? B.PV.popv : 1; }, function (v) { if (B.PV) B.PV.popv = v; }],
    ['popint', 'Pop strength vs game intensity', 0, 2, .1, function () { return B.PV ? B.PV.popint : 1; }, function (v) { if (B.PV) B.PV.popint = v; }],
    ['cdlen', 'Puck-drop countdown (s, 0 = off)', 0, 4, .1, function () { return B.PV ? B.PV.cdlen : 1.5; }, function (v) { if (B.PV) B.PV.cdlen = v; }],
    ['lockon', 'Net pegs locked (s per cycle, 0 = never)', 0, 6, .1, function () { return B.NLK ? B.NLK.on : 2; }, function (v) { if (B.NLK) B.NLK.on = v; }],
    ['lockoff', 'Net pegs unlocked (s per cycle, 0 = always locked)', 0, 6, .1, function () { return B.NLK ? B.NLK.off : 1; }, function (v) { if (B.NLK) B.NLK.off = v; }],
    ['pegmax', 'Max peg lift while locked', .002, .03, .001, function () { return B.NLK ? B.NLK.max : .01; }, function (v) { if (B.NLK) B.NLK.max = v; }],
    ['gfdrain', 'Fatigue drain rate', 0, 4, .1, function () { return F.drain; }, function (v) { F.drain = v; }],
    ['gfrec', 'Recovery rate', 0, 4, .1, function () { return F.recover; }, function (v) { F.recover = v; }],
    ['gfeff', 'Fatigue effect strength', 0, 3, .1, function () { return F.effect; }, function (v) { F.effect = v; }],
    ['gfrt', 'Rattled duration (s)', 0, 8, .5, function () { return F.rattleT; }, function (v) { F.rattleT = v; }],
    ['gfrs', 'Rattled strength', 0, 3, .1, function () { return F.rattle; }, function (v) { F.rattle = v; }],
    ['gfflurry', 'Flurry threshold (shots in 3 s)', 2, 8, 1, function () { return F.flurryN; }, function (v) { F.flurryN = v; }],
    ['gfscr', 'Scrambled strength', 0, 3, .1, function () { return F.scr; }, function (v) { F.scr = v; }] ];
  var h = '<h4>Tap shot</h4><button id="bTap">TAP SHOT (random aim)</button><span id="tapRd"></span>';
  h += row(SL[0]) + '<h4>Passing / blocking / loose puck</h4>';
  for (var k = 1; k <= 9; k++) h += row(SL[k]);
  h += '<h4>Goalie fatigue</h4><button id="gfOn"></button><button id="gfRst">Refresh goalie</button><div id="gfBar"><div id="gfFill"></div></div><div id="gfTxt"></div>';
  for (var k = 10; k < SL.length; k++) h += row(SL[k]);
  pan.innerHTML = h + '<div style="opacity:.7;margin-top:6px">Drains on shots, saves and lateral pushes; recovers on whistles and calm play. Not in the main game yet.</div>';
  function row(d) { return '<label><span>' + d[1] + '</span><b id="v_' + d[0] + '"></b></label><input type="range" id="r_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '">'; }
  SL.forEach(function (d) { var e = document.getElementById('r_' + d[0]); if (!e) return; e.value = d[5](); document.getElementById('v_' + d[0]).textContent = (+e.value).toFixed(d[4] <= .02 ? 2 : d[4] < 1 ? 1 : 0);
    e.addEventListener('input', function () { d[6](+e.value); document.getElementById('v_' + d[0]).textContent = (+e.value).toFixed(d[4] < 1 ? 1 : 0); }); });
  var lastTap = '';
  document.getElementById('bTap').onclick = function () { var s = P.sim; if (!s || !s.tapAim) return; var t = TR[P.gi].t === 0 ? 1 : 0, A = s.tapAim(t), nh = (B.BOX && B.BOX.NH) || .045;
    P.fire(true, { target: (A.x - .5) / (B.GW || .077), height: A.z / nh }); lastTap = ' x ' + ((A.x - .5) / (B.GW || .077)).toFixed(2) + ' GW, h ' + (A.z / nh).toFixed(2) + ' NH'; document.getElementById('tapRd').textContent = lastTap; };
  function gT() { return P.gi >= 0 ? TR[P.gi].t : 1; }
  document.getElementById('gfOn').onclick = function () { F.on = !F.on; };
  document.getElementById('gfRst').onclick = function () { F.reset(); };
  setInterval(function () { if (!F) return; var o = document.getElementById('gfOn'); o.textContent = 'Fatigue: ' + (F.on ? 'ON' : 'OFF'); o.classList.toggle('on', F.on);
    var st = F.state(gT()), pct = Math.round(st.E * 100), tag = (st.rattled > 0 ? ' RATTLED ' + st.rattled.toFixed(1) + 's' : '') + (st.scrambled > 0 ? ' SCRAMBLED ' + st.scrambled.toFixed(1) + 's' : '');
    document.getElementById('gfFill').style.width = pct + '%'; document.getElementById('gfTxt').textContent = 'Endurance ' + pct + '%' + tag;
    mini.style.display = F.on ? 'block' : 'none'; mini.textContent = '\ud83e\udd45 Goalie ' + pct + '%' + tag; }, 150);
  root.PX102 = { tapLast: function () { return lastTap; } };
})(window);
