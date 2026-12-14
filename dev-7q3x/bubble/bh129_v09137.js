/* v0.9.129 quick wins (view side):
   1 haptics: minimum ON-pulse length ?hapmin (18 ms) for Samsung motors; lock pattern pulses raised; every vibrate call logged with result + user activation; "Test buzz" button on the pad.
   2 stats: slim red/blue split bars tight along the top edge, off the ice.  3 thumb-down selects the own player nearest the real touch point (?selnear 1).
   4 tether (stretch line between held player and thumb) hidden (?tether 0).  5 whistle tap lock ?whlock 1.5 s.  7 replays: glow blooms hidden, peg swaps frozen.
   9 goalie blends x ?gkblendk (.75); drop-on-puck x ?gcdropk (2 = half speed).
   Cost: stats repaint at most 4x/s; selection = 6 distances per thumb-down; everything else a few compares per frame. */
(function (root) {
  var R3 = root.Bubble3D, B = root.Bubble, D = document; if (!B) return;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F129 = B.F129 || {};
  var DEF = { hapmin: 18, haptest: 1, statslim: 1, selnear: 1, tether: 0, whlock: 1.5, repglow: 0, repppeg: 1, gkblendk: .75, gcdropk: .5, gcdropd: .025, gdownhold: 2.4 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]); var LG = F.log = F.log || {};
  function nowMs() { return (root.performance && performance.now()) || Date.now(); }
  var isPad = /pad/.test(location.pathname) || !!root.BHP;

  // ---------- 1. haptics ----------
  (function hap() {
    var nav = root.navigator; if (!nav || typeof nav.vibrate !== 'function') { LG.vibApi = 0; } else LG.vibApi = 1;
    F.hapLog = [];
    function fix(p) { var mn = F.hapmin || 0; if (!mn) return p; if (typeof p === 'number') return Math.max(p, mn); if (Array.isArray(p)) return p.map(function (x, j) { return j % 2 ? x : (x > 0 ? Math.max(x, mn) : x); }); return p; }
    if (nav && typeof nav.vibrate === 'function') { var cur = nav.vibrate;
      var w = function (p) { var q = fix(p), r = false; try { r = cur.call(nav, q); } catch (e) { LG.vibErr = String(e); }
        var ua = nav.userActivation; F.hapLog.push([Math.round(nowMs()), JSON.stringify(q), r, ua ? (ua.isActive ? 'active' : '') + (ua.hasBeenActive ? '+been' : '') : 'nua', root.top !== root.self ? 'iframe' : 'top']); if (F.hapLog.length > 30) F.hapLog.shift(); LG.vibCalls = (LG.vibCalls || 0) + 1; if (r === false) LG.vibFalse = (LG.vibFalse || 0) + 1; return r; };
      try { nav.vibrate = w; } catch (e) { LG.vibWrapErr = String(e); } }
    var hookHP = function () { if (!B.hapPlay || B.hapPlay._m129) return !!B.hapPlay; var o = B.hapPlay; var f = function (kind, mul) {
        var nav2 = root.navigator, before = nav2 && nav2.vibrate, mn = F.hapmin || 0, patched = null;
        if (mn && before) { patched = before; try { nav2.vibrate = function (p) { var q = fix(p); F.hapLog.push([Math.round(nowMs()), 'hapPlay:' + kind + ' ' + JSON.stringify(p) + '->' + JSON.stringify(q)]); if (F.hapLog.length > 30) F.hapLog.shift(); return before.call(nav2, q); }; } catch (e) { patched = null; } }
        try { return o.apply(this, arguments); } finally { if (patched) { try { nav2.vibrate = patched; } catch (e) { } } } };
      f._m129 = 1; B.hapPlay = f; return true; };
    if (!hookHP()) { var hn = 0, hi = setInterval(function () { if (hookHP() || ++hn > 100) clearInterval(hi); }, 100); }
    F.testBuzz = function (pat) { try { return nav.vibrate(pat || [60, 60, 120]); } catch (e) { return false; } };
    if (isPad && F.haptest > 0) { var mk = function () { if (D.getElementById('buzz129')) return; var b = D.createElement('button'); b.id = 'buzz129'; b.textContent = '\uD83D\uDCF3 Test buzz';
        b.style.cssText = 'position:fixed;right:8px;top:calc(env(safe-area-inset-top,0px) + 240px);z-index:60;font:600 12px system-ui;color:#fff;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.35);border-radius:14px;padding:5px 10px;opacity:.85';
        var go = function (e) { e.stopPropagation(); var r = F.testBuzz([80, 60, 160]); b.textContent = LG.vibApi ? (r === false ? '\uD83D\uDCF3 buzz refused' : '\uD83D\uDCF3 buzz sent') : '\uD83D\uDCF3 no vibration API'; setTimeout(function () { b.textContent = '\uD83D\uDCF3 Test buzz'; }, 1600); };
        b.addEventListener('pointerdown', function (e) { e.stopPropagation(); }, true); b.addEventListener('click', go); D.body.appendChild(b); };
      if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', mk); else mk(); }
  })();

  // ---------- 3. thumb-down: nearest own player to the real touch point ----------
  (function sel() { var S = B.Sim && B.Sim.prototype; if (!S || S._sel129) return; S._sel129 = 1; var oI = S.input;
    S.input = function (team, m, hand) {
      try { if (m && m.t === 'grab' && F.selnear > 0 && m.i >= 0 && B.TR[m.i] && B.TR[m.i].k !== 'G') {
          var V = (root.BHP && root.BHP.V) || (root.BHPA && root.BHPA.V), st = this.snap ? null : null;
          if (V && V.touchPx) { var tp = V.touchPx, w = (V.pick && V.pick(tp[0], tp[1])) || V.s2w(tp[0], tp[1]);
            var best = -1, bd = 9; for (var i = team * 6; i < team * 6 + 6; i++) { if (B.TR[i].k === 'G') continue; var q = B.natCentre ? B.natCentre(this, i) : null; if (!q) { q = B.pos(B.TR[i], this.u[i]); if (this.o) q = [q[0] + this.o[i][0], q[1] + this.o[i][1]]; }
              var d = Math.hypot(q[0] - w[0], q[1] - w[1]); if (d < bd) { bd = d; best = i; } }
            if (best >= 0 && best !== m.i) { LG.selChanged = (LG.selChanged || 0) + 1; m = Object.assign({}, m, { i: best, snag: 0 }); } LG.selN = (LG.selN || 0) + 1; } }
      } catch (e) { if (!LG.selErr) LG.selErr = String(e); }
      return oI.call(this, team, m, hand, arguments[3]); }; })();

  // ---------- 2. slim stats bars ----------
  var ST = { last: 0, css: 0 };
  function statsCss() { if (ST.css) return; ST.css = 1; var s = D.createElement('style'); s.id = 'bh129css';
    s.textContent = 'body.bh-phone #bhLiveStats.s129{top:calc(env(safe-area-inset-top,0px) + var(--sttop129,50px))!important;width:100%!important;max-width:none!important;gap:4px!important;padding:2px 4px 3px;box-sizing:border-box;background:linear-gradient(#050814ee,#050814aa);flex-wrap:nowrap!important;transform:none!important;left:0!important}' +
      '#bhLiveStats.s129 .bhStat{flex:1 1 0;min-width:0;background:none;border:0;border-radius:0;padding:0 2px}' +
      '#bhLiveStats.s129 .k{font-size:7.5px;margin-bottom:1px;letter-spacing:.06em;opacity:.75}' +
      '#bhLiveStats.s129 .bar{position:relative;display:flex;height:9px;border-radius:5px;overflow:hidden;background:#ffffff1a}' +
      '#bhLiveStats.s129 .bar i{display:block;height:100%}#bhLiveStats.s129 .bar .r{background:#e0344c}#bhLiveStats.s129 .bar .b{background:#3b7bff}' +
      '#bhLiveStats.s129 .bar span{position:absolute;top:-1px;font:800 8.5px/11px system-ui;color:#fff;text-shadow:0 1px 2px #000}' +
      '#bhLiveStats.s129 .bar .l{left:4px}#bhLiveStats.s129 .bar .q{right:4px}';
    D.head.appendChild(s); }
  function num(s) { var m = /-?[\d.]+/.exec(s || ''); return m ? parseFloat(m[0]) : 0; }
  function statsTick() {
    if (!ST.top) { var ids = ['ztppb', 'ztpChip'], bot = 0; document.querySelectorAll('body *').forEach(function (e) { if (e.children.length > 3) return; var t = (e.textContent || '').trim(); if (/^(Phone|Screen|Invite|Guest)$/.test(t) || e.id === 'invite' || e.id === 'hq') { var r = e.getBoundingClientRect(); if (r.top < 120 && r.bottom > bot && r.height < 60) bot = r.bottom; } });
      if (bot > 0) { ST.top = 1; D.body.style.setProperty('--sttop129', Math.round(bot + 3) + 'px'); } }
    if (!(F.statslim > 0) || !D.body.classList.contains('bh-phone')) return; var box = D.getElementById('bhLiveStats'); if (!box) return; statsCss(); box.classList.add('s129');
    var cells = box.querySelectorAll('.bhStat'); if (!cells.length || cells[0].querySelector('.bar')) return;
    for (var i = 0; i < cells.length; i++) { var c = cells[i], n0 = c.querySelector('.n0'), n1 = c.querySelector('.n1'); if (!n0 || !n1) continue;
      var a = num(n0.textContent), b = num(n1.textContent), sub = c.querySelectorAll('.sub span'), pct = /possession/i.test((c.querySelector('.k') || {}).textContent || '');
      var ta = n0.textContent.trim() + (pct ? '' : (sub[0] && sub[0].textContent.trim() ? ' ' + sub[0].textContent.trim() : '')), tb = n1.textContent.trim() + (pct ? '' : (sub[1] && sub[1].textContent.trim() ? ' ' + sub[1].textContent.trim() : ''));
      var f = a + b > 0 ? a / (a + b) : .5, row = c.querySelector('.row'), sb = c.querySelector('.sub'); if (row) row.style.display = 'none'; if (sb) sb.style.display = 'none';
      var bar = D.createElement('div'); bar.className = 'bar'; bar.innerHTML = '<i class="r" style="width:' + (f * 100).toFixed(1) + '%"></i><i class="b" style="width:' + ((1 - f) * 100).toFixed(1) + '%"></i><span class="l"></span><span class="q"></span>';
      bar.querySelector('.l').textContent = ta; bar.querySelector('.q').textContent = tb; c.appendChild(bar); }
    LG.statsPaint = (LG.statsPaint || 0) + 1;
  }

  // ---------- 5. whistle tap lock ----------
  var WL = { until: 0, wh: null };
  function locked() { return nowMs() < WL.until; }
  ['pointerdown', 'touchstart', 'click'].forEach(function (n) { D.addEventListener(n, function (e) { if (!locked()) return; var t = e.target; if (t && t.closest && t.closest('#buzz129,#bhThumbChip,#ztppb')) return;
      LG.whBlocked = (LG.whBlocked || 0) + 1; e.stopPropagation(); if (e.cancelable) e.preventDefault(); }, true); });

  // ---------- install render hooks ----------
  function install() {
    if (!R3 || !R3.prototype.render) return false; if (R3.prototype._bh129) return true; R3.prototype._bh129 = 1;
    // 4. tether
    if (R3.prototype.thumbCue) { var oC = R3.prototype.thumbCue; R3.prototype.thumbCue = function () { var r = oC.apply(this, arguments); if (!(F.tether > 0) && this.cue && this.cue.teth) this.cue.teth.visible = false; return r; }; }
    // 7b. peg swaps: freeze the peg set while any replay shows
    if (R3.prototype.avPick) { var oP = R3.prototype.avPick; R3.prototype.avPick = function () { if (F.repppeg > 0 && (this.rep || this._ov || this._gsRun)) { LG.pegFrozen = (LG.pegFrozen || 0) + 1; return; } return oP.apply(this, arguments); }; }
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try {
        if (st) { var w = st.wh || 0; if (WL.wh == null) WL.wh = w; else if (w !== WL.wh) { WL.wh = w; WL.until = nowMs() + (F.whlock || 0) * 1000; LG.whLock = (LG.whLock || 0) + 1; } }
        statsTick();
        // 7a. glow blooms out of replays
        var replaying = !!(this.rep || this._ov || this._gsRun);
        if (replaying && !(F.repglow > 0)) { var pk = this.puck, g = pk && pk.userData && pk.userData.g108; if (g) { g.visible = false; g.material.opacity = 0; }
          if (this.glow) { this.glow.visible = false; this.glow.material.opacity = 0; }
          if (this._elB) { this._elB.L.visible = this._elB.R.visible = this._elB.T.visible = false; }
          if (this._fw && this._fw.pts) this._fw.pts.visible = false;
          if (this.chkL) this.chkL.forEach(function (e) { e.m.visible = false; });
          LG.repGlowHidden = (LG.repGlowHidden || 0) + 1; }
      } catch (e) { if (!LG.err) LG.err = String(e); }
      return r;
    };
    // 9. goalie blend scale
    var F21 = B.F121; if (F21 && !/[?&]gcovfr=/.test(Q) && !F._cov129) { F._cov129 = 1; F21.gcovfr = Math.max(.5, (F21.gcovfr || 1) * (F.gcdropk == null ? .5 : F.gcdropk));
      F.gcovfr0 = F21.gcovfr; if (!(F21.gpopfr > 0)) F21.gpopfr = 1; else if (!/[?&]gpopfr=/.test(Q)) F21.gpopfr = Math.min(F21.gpopfr, 1); }
    var G2 = R3.GM2; if (G2 && G2.fr && !G2._b129) { G2._b129 = 1; G2._fr0 = G2.fr.slice();
      var apply = function () { var kk = F.gkblendk || 1; for (var j = 0; j < G2.fr.length; j++) { var base = G2._fr0[j]; if (j === 5) { var F21 = B.F121; base = Math.max(.5, (F21 && F21.gcovfr) || 1); G2.fr[j] = Math.max(.5, base); } else G2.fr[j] = Math.max(1, G2._fr0[j] * kk); } };
      setInterval(apply, 500);   // the goalie layer rewrites fr[5] every frame from gcovfr
      apply(); F.gkBlendApply = apply; F.gkFr = function () { return G2.fr.slice(); }; }
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
  try { if (B.GK && !/[?&]dropdelay=/.test(Q)) B.GK.dropDelay = F.gcdropd; if (B.GKP && !/[?&]downmul=/.test(Q)) B.GKP.downMul = F.gdownhold; } catch (e) { }
  // other goalie blend dials (frames) scaled by gkblendk
  setTimeout(function () { try { var kk = F.gkblendk || 1; [B.F121].forEach(function (X) { if (!X) return; ['ghitbl', 'glungebl', 'glungeout'].forEach(function (q) { if (X[q] > 0) X[q] = X[q] * kk; }); }); } catch (e) { } }, 1500);
})(window);
