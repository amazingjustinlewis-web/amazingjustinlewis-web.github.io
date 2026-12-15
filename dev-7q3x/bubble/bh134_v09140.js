/* v0.9.134 view layer.
   B. Camera reset: when a replay (goal sequence, overlay replay, highlight cards) ends or is skipped, clear every replay camera leftover
      (goal-sequence show/kind, replay orbit pan/zoom, phone zip-zoom pzc, ortho zoom/action zoom) so the live top view comes back. ?camreset=0 disables.
   C. SKIP REPLAY button only when 2+ phones are connected (vote case). Solo: a plain tap on the replay skips it after the ?repmin lockout (default 1.5 s).
   Cost: a few comparisons per frame; the reset runs once per replay end. */
(function (root) {
  var B = root.Bubble; if (!B) return; var D = document, Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F134 = B.F134 || {}; var DEF = { camreset: 1, skipsbtn: 1, solotap: 1, gproxyshow: 0 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var LG = B.log134 = B.log134 || {};
  function hostObj() { try { return (root.BHP && root.BHP.host) || root.BHT || null; } catch (e) { return null; } }
  function phones() { try { if (root.BHP && root.BHP.pad && !root.BHP.sim) return 2; var h = hostObj(); if (!h || !h.players) return 1; var p = h.players, n = Array.isArray(p) ? p.length : Object.keys(p).length; return Math.max(1, n + (root.BHP && root.BHP.host ? 1 : 0)); } catch (e) { return 1; } }
  B.phones134 = phones;
  function replayOn(v) { var O = v._ov; return !!((v.rep && v.rep.goalSeq) || v._gsRun || (O && O.phase !== 'gone')); }
  function reset(v) {
    v._gsShow = null; v._gsRun = null; v._gsKind = null; v._gsLast = null; v._gsLerp = null;
    v.pzc = 0; v.az = 1; v.af = null;
    try { if (v.ortho) { v.ortho.zoom = 1; v.ortho.updateProjectionMatrix(); } if (v.persp) { v.persp.zoom = 1; v.persp.updateProjectionMatrix(); } } catch (e) { }
    LG.resets = (LG.resets || 0) + 1;
  }
  function tick(v) {
    var on = replayOn(v);
    if (F.camreset > 0) {
      if (v._rp134 && !on) { reset(v); v._rp134 = 0; v._rp134g = 2; }
      if (on) v._rp134 = 1;
      if (v._rp134g > 0 && !on) { v._rp134g--; reset(v); }   // two extra frames in case a layer restores state late
    }
    if (F.skipsbtn > 0) { var btn = D.querySelector('#rp130bar button'); if (btn) { var multi = phones() >= 2; if (btn._m134 !== multi) { btn._m134 = multi; btn.style.display = multi ? '' : 'none'; } } }
  }
  function install() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || !R3.prototype.render) return false; if (R3.prototype._bh134) return true; R3.prototype._bh134 = 1;
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) { var r = oR.apply(this, arguments); try { tick(this); } catch (e) { if (!LG.err) { LG.err = String(e); } } return r; };
    // solo tap to skip
    var down = null;
    D.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY, performance.now(), e.pointerType]; }, true);
    D.addEventListener('pointerup', function (e) {
      if (!(F.solotap > 0) || !down) return; var d0 = down; down = null;
      if (phones() >= 2) return;
      var v = B._r3; if (!v) return; var t = e.target;
      if (t && t.closest && t.closest('button,input,#deck130,.spd')) return;
      if (Math.hypot(e.clientX - d0[0], e.clientY - d0[1]) > 12 || performance.now() - d0[2] > 350) return;   // drag / pinch = not a tap
      var O = v._ov, RP = B.replay130 && B.replay130.state, F130 = B.F130 || {}, repmin = F130.repmin != null ? F130.repmin : 1.5;
      if (O && O.phase !== 'gone' && O.mode !== 'montage') {
        if (RP && performance.now() - RP.start < repmin * 1000) { LG.tapEarly = (LG.tapEarly || 0) + 1; return; }
        if (RP) RP.force = 1; var sk = D.getElementById('ov118skip'); if (sk) sk.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); LG.soloTap = (LG.soloTap || 0) + 1; return;
      }
      if (v.rep && v.rep.goalSeq && v.rep.phase !== 'back') { if ((v.rep.t || 0) < repmin && v.rep.phase !== 'aft') { LG.tapEarly = (LG.tapEarly || 0) + 1; return; } v.beginGoalFlyback(); LG.soloTap = (LG.soloTap || 0) + 1; }
    }, true);
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 200) clearInterval(iv); }, 50); }
})(window);

/* v0.9.134 (6) end-game layout: while the end-game highlight deck plays, the "Red wins / Play Again" panel (#bhEnd, z 80) becomes a compact bar at the bottom
   (title + buttons on one row, stats list hidden) and its dark backdrop is removed, so the highlight window and the deck cards stay readable. ?endbar=0 = old layout. */
(function (root) {
  var B = root.Bubble; if (!B) return; var D = document, Q = String(location.search || '');
  var F = B.F134 = B.F134 || {}; if (F.endbar == null) { var m = /[?&]endbar=(-?[\d.]+)/.exec(Q); F.endbar = m ? parseFloat(m[1]) : 1; }
  var css = D.createElement('style');
  css.textContent = '#bhEnd.endbar134{background:none!important;justify-content:flex-end!important;padding:0 3vw calc(env(safe-area-inset-bottom,0px) + 8px)!important;pointer-events:none}' +
    '#bhEnd.endbar134 .panel{height:auto!important;max-height:none!important;flex-direction:row!important;align-items:center;gap:10px;padding:6px 10px!important;pointer-events:auto;width:min(520px,94vw)}' +
    '#bhEnd.endbar134 .panel h2{margin:0!important;font-size:16px!important;flex:1;text-align:left!important;white-space:nowrap}' +
    '#bhEnd.endbar134 .panel .list{display:none!important}#bhEnd.endbar134 .panel .btns{margin:0!important;display:flex;gap:6px}' +
    '#bhEnd.endbar134 .panel button{padding:7px 12px!important;font-size:14px!important}' +
    '#deck130.deck134{bottom:calc(env(safe-area-inset-bottom,0px) + 64px)!important;z-index:85!important}';
  D.head.appendChild(css);
  setInterval(function () {
    try {
      var end = D.getElementById('bhEnd'), deck = D.getElementById('deck130'), DK = B.deck130;
      var showing = !!(deck && deck.style.display === 'flex');
      var on = F.endbar > 0 && showing && end && end.style.display !== 'none' && DK && DK.on;
      if (end) end.classList.toggle('endbar134', !!on);
      if (deck) deck.classList.toggle('deck134', !!on);
      var g = D.getElementById('guest131'); if (g) { if (on) { if (g.style.display !== 'none') { g._h134 = 1; g.style.display = 'none'; } } else if (g._h134) { g._h134 = 0; g.style.display = 'flex'; } }   /* guest buttons wait until the deck is done */
    } catch (e) { }
  }, 200);
})(window);

/* v0.9.134 (E/7) pegs: the 132 thinning (?pegk .55) never stuck, because the net builder recreates the dowels + collars after it ran (134 measured the same sizes as 131).
   Now every dowel / collar mesh is scaled once, on its own flag: total diameter = pegk (.55) x pegk134. Default pegk134 .85 -> 0.47 of the 131 size,
   so the collar (the wide ring on the ice, .017 vs post .010) drops to ~.008, inside the post. Length (y) unchanged. Re-applied if the slider changes. Cost: one traverse of 2 nets per frame, ~8 compares. */
(function (root) {
  var B = root.Bubble; if (!B) return; var F = B.F134 = B.F134 || {}; var m = /[?&]pegk134=(-?[\d.]+)/.exec(String(location.search || '')); if (F.pegk134 == null) F.pegk134 = m ? parseFloat(m[1]) : .85;
  function go() { var R3 = root.Bubble3D; if (!R3 || !R3.prototype || !R3.prototype.render) return false; if (R3.prototype._peg134) return true; R3.prototype._peg134 = 1;
    var o = R3.prototype.render; R3.prototype.render = function () { var r = o.apply(this, arguments); try { if (this.nets) { var pk = B.F132 && B.F132.pegk > 0 ? B.F132.pegk : 1, k2 = F.pegk134 > 0 ? F.pegk134 : 1, k = pk * k2;
        this.nets.forEach(function (net) { net.traverse(function (q) { if (q.name === 'goal_dowel' || q.name === 'goal_dowel_collar') { if (q.userData.pegBase == null) q.userData.pegBase = [q.scale.x, q.scale.z];
            if (q.userData.pegK134 !== k) { q.scale.x = q.userData.pegBase[0] * k; q.scale.z = q.userData.pegBase[1] * k; q.userData.pegK134 = k; } } }); }); } } catch (e) { } return r; }; return true; }
  if (!go()) { var n = 0, iv = setInterval(function () { if (go() || ++n > 200) clearInterval(iv); }, 50); }
})(window);
