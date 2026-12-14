/* v0.9.125 quick wins (view side): anchored goal replay, puck-contact haptics, bottom-score-space announcements, phone layout.
   Dials on Bubble.F125 (all ?name= query overrides, all on the practice sliders):
     ovan      1     anchor the goal replay on the drop into the hole + the last release toward that net (0 = 124 window)
     ovanpre   .5    seconds shown before the release
     ovanpost  .5    seconds shown after the drop
     ovanmax   7     longest anchored window (s); a longer span keeps the drop and trims the front
     hapdown   1     thumb down on a player who has the puck -> lock buzz inside the pointerdown handler
     hapgrab   1     thumb down on a player without it -> lock buzz the moment the puck reaches him
     ann       1     announcements on/off
     anncd     4     IN AND OUT minimum seconds between announcements
     annlinecd 2.5   ON THE LINE minimum seconds between announcements
     annhold   1.3   seconds an announcement stays up
     layfill   1     phone: rink fills the screen width (0 = 124 framing)
     laypad    .012  phone: margin left beside the outer boards (fraction of screen width)
     statk     1.18  stats scale at the top
     sck       1.15  score meter scale at the bottom
     hudfade   .1    opacity the stats / score meter fade to when the puck action is near them
   Cost: replay anchor = one backward scan of <= ~450 history frames once per goal. Haptics = one pointerdown listener + 2 compares per frame.
   Announcements = ~10 compares per frame + one DOM text swap per event. Layout = a style write only when the fade target changes (every ~100 ms). */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, D = document; if (!B || B.F125 && B.F125._v125) return;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F125 = B.F125 || {}; F._v125 = 1;
  var DEF = { ovan: 1, ovanpre: .5, ovanpost: .5, ovanmax: 7, hapdown: 1, hapgrab: 1, ann: 1, anncd: 8, annlinecd: 2.5, annhold: 1.3, layfill: 1, laypad: .012, statk: 1.18, sck: 1.15, hudfade: .1 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  F.log = F.log || {}; var LG = F.log;
  var L = B.L || 2, GY = B.GY || .128, BL = B.BL || .66, GW = B.GW || .06, PR = B.PRnet || B.PR || .0155;
  function teamOf(i) { return i < 6 ? 0 : 1; }
  var isPad = /pad/.test(location.pathname) || !!(root.BHP);

  // ================= 2. anchored goal replay =================
  B.replayAnchor125 = function (Fh, team, tG) {
    if (!(F.ovan > 0) || !Fh || Fh.length < 4) return null;
    var n = Fh.length, i, dir = team ? 1 : -1;   // dir = direction of travel INTO the scored-on net (team 1 attacks y=0)
    // drop: last frame at/after the (last) goal-line crossing where the puck sinks below the ice inside the net box
    var iG = -1; for (i = n - 1; i >= 1; i--) { var a = Fh[i - 1], b = Fh[i]; if (a && b && a.p && b.p && (a.p[1] - (team ? L - GY : GY)) * (b.p[1] - (team ? L - GY : GY)) <= 0) { iG = i; break; } }
   
    var iD = -1;
    for (i = n - 1; i >= 1; i--) { var f = Fh[i], pf = Fh[i - 1]; if (!f || !f.p) continue; var past = (f.p[1] - (team ? L - GY : GY)) * dir;
      if ((f.z || 0) < -.012 && past > -.01 && (pf.z || 0) >= -.012) { iD = i; break; } }
    if (iD < 0) for (i = n - 1; i >= 0; i--) { if ((Fh[i].z || 0) < -.012) { iD = i; break; } }
    if (iD < 0) iD = Math.min(n - 1, Math.max(0, iG));
    var tDrop = Fh[iD].t;
    // release: last time, before the drop, a player of the scoring team let go while the puck then moved toward that net
    var tRel = null;
    for (i = iD; i >= 1; i--) { var p0 = Fh[i - 1], p1 = Fh[i]; if (!p0 || !p1) continue; var c0 = p0.c;
      if (c0 == null || c0 < 0 || teamOf(c0) !== team) continue;
      if (p1.c === c0) continue;
      var j = i, vy = 0, m = 0; while (j < n && m < 6) { var dt = Fh[j].t - Fh[j - 1].t; if (dt > 0) { vy += (Fh[j].p[1] - Fh[j - 1].p[1]) / dt; m++; } j++; }
      if (m && vy / m * dir > .15) { tRel = p1.t; break; } }
    // rebound edge case: the release landed on the drop frame (the puck was touched again right before it went in) -> last touch by any scoring-team player before the drop
    if (tRel != null && tDrop - tRel < .12) { tRel = null; LG.anchorRebound = (LG.anchorRebound || 0) + 1;
      for (i = iD - 1; i >= 0; i--) { var fi = Fh[i]; if (fi.c != null && fi.c >= 0 && teamOf(fi.c) === team) { tRel = fi.t; break; }
        if (fi.tk && fi.tk[1] >= 0 && teamOf(fi.tk[1]) === team && i < iD - 1 && Fh[i + 1].tk && Fh[i + 1].tk[0] !== fi.tk[0]) { tRel = Fh[i + 1].t; break; } } }
    var first = Fh[0].t, last = Fh[n - 1].t, tA = tRel != null ? tRel : Math.max(first, tDrop - 2.2);
    var extra0 = Math.max(0, (B.F118 ? B.F118.ovpre || 0 : 0) - 2), extra1 = Math.max(0, B.F118 ? B.F118.ovpost || 0 : 0);   // old pre/post dials add on top of their 121 defaults
    var t0 = Math.max(first, tA - (F.ovanpre || 0) - extra0), t1 = Math.min(last, tDrop + (F.ovanpost || 0) + extra1);
    if (t1 - t0 > (F.ovanmax || 7)) t0 = t1 - (F.ovanmax || 7);
    if (t1 - t0 < .8) t0 = Math.max(first, t1 - .8);
    LG.anchor = { tRel: tRel, tDrop: tDrop, t0: t0, t1: t1, tG: tG };
    return { t0: t0, t1: t1, tDrop: tDrop, tRel: tRel };
  };

  // ================= 3. puck-contact haptics =================
  var hapPend = -1, hapPendT = 0, hapDownAt = -1e9, hapLastT = -1e9;
  function nowMs() { return (root.performance && performance.now()) || Date.now(); }
  (function dedupe() { var o = B.hapPlay; if (!o || B._hapDed125) return; B._hapDed125 = 1; var lastLock = -1e9;
    B.hapPlay = function (kind) { if (kind === 'lock') { var t = nowMs(); if (t - lastLock < 300) { LG.hapDup = (LG.hapDup || 0) + 1; return false; } lastLock = t; } return o.apply(this, arguments); }; })();
  function myHeld() { var P = root.BHP; if (!P || !P.st || !P.st.g) return -1; var st = P.st; return st.g.length ? Math.max.apply(null, st.g.map(function (x) { return x == null ? -1 : x; })) : -1; }
  function hapContact(kind) { var F1 = B.F121; if (!B.hapPlay) return; var t = nowMs(); if (t - hapLastT < 120) return; hapLastT = t; B.hapPlay('lock', F1 ? F1.haplock : 1); LG[kind] = (LG[kind] || 0) + 1; }
  // The grab message reaches Sim.input synchronously inside the pad's pointerdown handler (local / host sim), so the buzz is issued inside the user gesture.
  (function hookInput() { var S = B.Sim && B.Sim.prototype; if (!S) return; if (S._hap125) return; S._hap125 = 1; var oI = S.input;
    S.input = function (team, m, hand) { var r = oI.apply(this, arguments);
      try { if (m && m.t === 'grab') { var gi = this.grab[hand == null ? team : hand]; LG.grabSeen = (LG.grabSeen || 0) + 1;
          if (gi >= 0 && !(this.pg) && !(this.pause > 0)) { if (this.c === gi) { if (F.hapdown > 0) { hapPend = -1; hapContact('hapdown'); } } else if (F.hapgrab > 0) { hapPend = gi; hapPendT = nowMs(); } } }
        else if (m && m.t === 'rel') { if (hapPend >= 0 && (hand == null || this.grab[hand] < 0)) hapPend = -1; } } catch (e) { }
      return r; }; })();

  // ================= 4. announcements =================
  var annEl = null, annT = 0, annCur = '';
  function annDom() { if (annEl) return annEl; var css = D.createElement('style'); css.textContent =
    '#ann125{position:fixed;left:50%;bottom:34px;transform:translateX(-50%);z-index:8;pointer-events:none;opacity:0;white-space:nowrap;' +
    'font:900 italic 30px/1 "Arial Black",Impact,system-ui,sans-serif;letter-spacing:.04em;padding:9px 22px 8px;border-radius:6px;' +
    'color:#f4f8ff;background:linear-gradient(135deg,#101a33ee,#1d2c52ee);border:2px solid #9fd3ff;box-shadow:0 0 0 2px #0a1024,0 6px 22px #000a,inset 0 0 14px #4aa3ff55;' +
    'text-shadow:0 2px 0 #000,0 0 10px #6cc4ffaa;clip-path:polygon(6% 0,100% 0,94% 100%,0 100%)}' +
    '#ann125.goal{border-color:#ffd36b;text-shadow:0 2px 0 #000,0 0 12px #ffb02eaa;box-shadow:0 0 0 2px #0a1024,0 6px 22px #000a,inset 0 0 14px #ffb02e55}' +
    '#ann125.pop{animation:ann125p .42s cubic-bezier(.2,1.6,.4,1) both}' +
    '@keyframes ann125p{0%{opacity:0;transform:translateX(-50%) scale(.3) rotate(-8deg)}60%{opacity:1;transform:translateX(-50%) scale(1.12) rotate(2deg)}100%{opacity:1;transform:translateX(-50%) scale(1) rotate(0)}}' +
    '#ann125.out{transition:opacity .25s;opacity:0}';
    D.head.appendChild(css); annEl = D.createElement('div'); annEl.id = 'ann125'; (D.getElementById('rot') || D.body).appendChild(annEl); return annEl; }
  B.announce125 = function (txt, goal) { if (!(F.ann > 0)) return; var e = annDom(); e.textContent = txt; e.classList.toggle('goal', !!goal); e.classList.remove('pop', 'out'); void e.offsetWidth; e.classList.add('pop');
    annT = nowMs(); annCur = txt; LG['ann_' + txt] = (LG['ann_' + txt] || 0) + 1; (LG.annLog = LG.annLog || []).push([txt, Math.round(annT)]); if (LG.annLog.length > 30) LG.annLog.shift(); };
  function annTick() { if (!annEl || !annCur) return; var a = (nowMs() - annT) / 1000; if (a > (F.annhold || 1.3) && !annEl.classList.contains('out')) annEl.classList.add('out'); if (a > (F.annhold || 1.3) + .3) annCur = ''; }
  // state machine over live frames
  var A = { inb: -1, touch: [false, false], lineDone: [false, false], zone: [0, 0], lastIn: -1e9, lastLine: -1e9, scored: false, pg: false, clk: 0 };
  function annStep(v, st) {
    if (!st || !st.p || v.rep) return; var clk = v.clock, p = st.p, inbox = st.inbox == null ? -1 : st.inbox, pg = !!st.pg, t;
    if (pg && !A.pg) { B.announce125('GOAL!!!', true); A.scored = true; }
    if (!pg && A.pg) { A.scored = false; A.touch = [false, false]; A.lineDone = [false, false]; A.zone = [0, 0]; }
    A.pg = pg;
    if (pg) { A.inb = inbox; return; }
    for (var gs = 0; gs < 2; gs++) {
      var gl = gs ? L - GY : GY, dir = gs ? 1 : -1, past = (p[1] - gl) * dir, inMouth = Math.abs(p[0] - .5) < GW + PR * 1.5;
      // goal line / goal mouth touch: inside the net box, or on the line across the mouth
      if (inbox === gs || (Math.abs(past) < PR * 1.2 && inMouth && (st.z || 0) < .05)) A.touch[gs] = true;
      var out = inbox < 0 && past < -PR * 2.5;
      if (A.touch[gs] && out) { if (clk - A.lastLine > (F.annlinecd || 0)) { A.lastLine = clk; B.announce125('ON THE LINE!'); } A.touch[gs] = false; }
      // attacking zone: gs is the net being attacked; zone entered when the puck crosses that blue line toward it
      var bl = gs ? L - BL : BL, inz = (p[1] - bl) * dir > 0 && (p[1] - gl) * dir < 0 || inbox === gs, outz = (p[1] - bl) * dir < -PR * 2;
      if (inz && A.zone[gs] !== 1) A.zone[gs] = 1;
      else if (A.zone[gs] === 1 && outz) { A.zone[gs] = 0; if (clk - A.lastIn > (F.anncd || 0)) { A.lastIn = clk; B.announce125('IN AND OUT!'); } }
    }
    A.inb = inbox;
  }

  // ================= 5. phone layout =================
  var lay = { done: false, lastK: 0, opS: 1, opC: 1 };
  function layoutFit() {
    var P = root.BHP; if (!P || !P.V || !(F.layfill > 0)) return; var V = P.V; if (V._lay125) return; V._lay125 = 1;
    var o = V.fit.bind(V);
    V.fit = function (W, Hh, top, horiz, bot) { o(W, Hh, top, horiz, bot); if (horiz || !(F.layfill > 0)) return;
      var Wd = P.V === V ? (document.getElementById('rot') ? document.getElementById('rot').clientWidth || W : W) : W, Hd = document.getElementById('rot') ? document.getElementById('rot').clientHeight || Hh : Hh;
      var s = Wd * (1 - 2 * (F.laypad || 0)) / 1.16; s = Math.min(s, Hd / 2.16); this.s = s; this.ox = Wd / 2 - s / 2; this.oy = Hd / 2 - s; };
    try { dispatchEvent(new Event('resize')); } catch (e) { }
  }
  function layoutCss() {
    if (lay.css) return; lay.css = 1; var s = D.createElement('style'); s.id = 'bh125css';
    s.textContent = 'body.bh-phone #bhLiveStats{transform:translateX(-50%) scale(var(--statk,1.18));transform-origin:50% 0;transition:opacity .18s}' +
      'body.bh-phone #bhScore{transform:translateX(-50%) scale(var(--sck,1.15));transform-origin:50% 100%;transition:opacity .18s}' +
      'body.bh-phone #tip{display:none!important}';
    D.head.appendChild(s);
  }
  function hudTick(v, st) {
    var P = root.BHP; if (!P || !P.V || !st || !st.p) return; layoutCss();
    var t = nowMs(); if (t - lay.lastK < 100) return; lay.lastK = t;
    var V = P.V, S = D.getElementById('bhLiveStats'), C = D.getElementById('bhScore');
    D.body.style.setProperty('--statk', F.statk); D.body.style.setProperty('--sck', F.sck);
    var pp = V.w2s(st.p[0], st.p[1]), py = pp[1], Hd = innerHeight;
    function fade(el, cur) { if (!el) return cur; var r = el.getBoundingClientRect(), m = 70, d = py < r.top ? r.top - py : py > r.bottom ? py - r.bottom : 0; var k = Math.max(0, Math.min(1, d / m)), op = F.hudfade + (1 - F.hudfade) * k;
      if (Math.abs(op - cur) > .02) el.style.opacity = op.toFixed(2); return op; }
    lay.opS = fade(S, lay.opS); lay.opC = fade(C, lay.opC);
    // keep the announcement inside the score-meter space
    if (annEl && C) { var rc = C.getBoundingClientRect(); annEl.style.bottom = Math.max(6, Hd - rc.bottom + (rc.height - annEl.offsetHeight) / 2) + 'px'; }
  }

  // practice page: one button per goalie move (the pose list the practice page already knows) + the 122 snap clips
  if (/practice/.test(location.pathname)) {
    var mkP = function () {
      var tg = D.createElement('button'); tg.id = 'gm125b'; tg.textContent = '🥅 Goalie moves'; tg.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:41;padding:8px 12px;border-radius:16px;border:2px solid #9fd3ff;background:#0b1a2a;color:#9fd3ff;font:700 12px system-ui';
      var box = D.createElement('div'); box.id = 'gm125'; box.style.cssText = 'position:fixed;right:8px;bottom:46px;z-index:41;display:none;flex-wrap:wrap;gap:5px;max-width:min(92vw,520px);max-height:60vh;overflow:auto;padding:8px;border-radius:12px;background:#0b1226ee;border:1px solid #9fd3ff66;font:700 12px system-ui';
      function fill() { var L = (root.BH110 && BH110.list && BH110.list.length ? BH110.list : (root.BH110 && BH110.buildList ? [] : [])).slice(); box.innerHTML = '';
        L.forEach(function (p) { var e = D.createElement('button'); e.textContent = p.name || p.id; e.dataset.id = p.id; e.style.cssText = 'padding:6px 9px;border-radius:12px;border:1px solid #7dffb0;background:#0b2a1c;color:#7dffb0';
          e.addEventListener('click', function (ev) { ev.stopPropagation(); try { if (root.BH110 && BH110.show) BH110.show(p.id); } catch (x) { } }); box.appendChild(e); });
        [['Snap glove: catch', function () { BH994.snapPlay(-1, 1, 'L'); }], ['Snap glove: miss', function () { BH994.snapPlay(-1, 0, 'L'); }], ['Snap mirror R', function () { BH994.snapPlay(-1, 1, 'R'); }],
         ['Announce: ON THE LINE!', function () { B.announce125('ON THE LINE!'); }], ['Announce: IN AND OUT!', function () { B.announce125('IN AND OUT!'); }], ['Announce: GOAL!!!', function () { B.announce125('GOAL!!!', true); }]].forEach(function (b) {
          var e = D.createElement('button'); e.textContent = b[0]; e.style.cssText = 'padding:6px 9px;border-radius:12px;border:1px solid #ffd27a;background:#2a200b;color:#ffd27a'; e.addEventListener('click', function (ev) { ev.stopPropagation(); try { b[1](); } catch (x) { } }); box.appendChild(e); });
        LG.gmButtons = box.querySelectorAll('button').length; }
      tg.addEventListener('click', function (ev) { ev.stopPropagation(); var on = box.style.display !== 'flex'; if (on) fill(); box.style.display = on ? 'flex' : 'none'; });
      D.body.appendChild(tg); D.body.appendChild(box);
    };
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', mkP); else mkP();
  }

  // ================= install =================
  function install() {
    if (!R3 || !R3.prototype.render) return false; if (R3.prototype._bh125) return true; R3.prototype._bh125 = 1;
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oRen.apply(this, arguments);
      try {
        if (hapPend >= 0) { var h = opt && opt.held != null ? opt.held : myHeld(); if (h !== hapPend || nowMs() - hapPendT > 6000) hapPend = -1; else if (st && st.c === hapPend) { hapPend = -1; hapContact('hapgrab'); } }
        if (!this.rep) annStep(this, st);
        annTick();
        if (this.phone) { layoutFit(); hudTick(this, st); }
      } catch (e) { if (!LG.err) { LG.err = String(e); try { console.error('[v0.9.125]', e); } catch (e2) { } } }
      return r;
    };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
  if (root.BHP) setTimeout(layoutFit, 300);
})(window);
