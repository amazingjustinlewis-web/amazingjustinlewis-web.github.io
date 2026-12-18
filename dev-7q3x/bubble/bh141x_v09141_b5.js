/* v0.9.141 b4 polish layer (loads last). Dials on Bubble.F141X (query overrides, practice sliders):
   netdamp .35  back-of-net hit keeps this fraction of puck speed (all components)        pbounce .68  extra restitution factor on board/post/bar/body/dome bounces
   pfric .15    extra ice drag on a loose puck (1/s)                                     repzoom 1.15 replay camera FOV multiplier (zoom out ~15%)
   skiplock 1.2 seconds after a replay starts during which skips are ignored             fightfreq 1.4 fight chance multiplier (base 1/3 per window, cooldown / sqrt)
   downtime 1.5 knockdown / knocked-off time multiplier                                  downflash .7 team-colour flash strength on downed players (0 = grey flash only)
   thumbr .065  Medium thumb grab radius                                                 thumbring 0  yellow aim ring (1 = show)
   doffline 2   defensemen off-line offset multiplier                                    cdrift .25   extra lean of the puck carrier off his line
   aisupport .6 teammate support (centre to the slot, wingers to sharp angles)           spotfollow .8 TV / .6 phone  puck spotlight intensity (0 = off), no shadows
   spotlerp 4   spotlight follow rate (1/s)                                              callsize 1   GOAL / IN AND OUT / ON THE LINE callout size
   Also: aim leash off (140 deke feel), PiP replay window + highlight cards off (full-screen replays only), Watch highlights at game end,
   floating proc glass + phone monoliths/bars hidden, table top lowered under the net funnel, smaller flush feathered post chips, Test buzz hidden,
   gear menu (Replay/Thumb/View/Invite) at the right end of the stats row, P# clock beside the bottom score, small dark founder tag,
   Invite friends in menu settings, TV menu closes + dives when a phone scans in, scan-in label under the QR on computers. */
(function (root) {
  'use strict';
  var B = root.Bubble, D = root.document; if (!B || !B.Sim || B.F141X) return;
  var S = B.Sim.prototype, TR = B.TR, L = B.L || 2, Q = String(location.search || '');
  var isPad = /pad/.test(location.pathname), coarse = !!(root.matchMedia && matchMedia('(pointer: coarse)').matches);
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function has(k) { return new RegExp('[?&]' + k + '=').test(Q); }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function now() { return (root.performance && performance.now()) || Date.now(); }
  var F = B.F141X = { ver: '0.9.141b4', netdamp: qn('netdamp', .35), pbounce: qn('pbounce', .68), pfric: qn('pfric', .15), repzoom: qn('repzoom', 1.15), skiplock: qn('skiplock', 1.2),
    fightfreq: qn('fightfreq', 1.4), downtime: qn('downtime', 1.5), downflash: qn('downflash', .7), thumbr: qn('thumbr', .065), thumbring: qn('thumbring', 0),
    doffline: qn('doffline', 2), cdrift: qn('cdrift', .25), aisupport: qn('aisupport', .6), spotfollow: qn('spotfollow', (isPad || coarse) ? .6 : .8), spotlerp: qn('spotlerp', 4), callsize: qn('callsize', 1) };
  var LG = B.log141x = { err: null, netAbs: 0, bnc: 0, call: [], skipBlocked: 0, kdExt: 0 };
  function err(e) { if (!LG.err) { LG.err = String(e && e.stack || e); try { console.error('[141x]', e); } catch (x) { } } }

  // ---------- one-time dial overrides (re-applied for 6 s in case a later init writes defaults) ----------
  var FT = B.FT, ft0 = FT ? { c: FT.chance == null ? 1 / 3 : FT.chance, cd: FT.cd || 20 } : null;
  function dials() {
    if (B.F117 && !has('leash')) B.F117.leash = 0;                 // #2 restore 140 deke feel (aim leash only ran after the b2 pos() fix)
    if (B.F118 && !has('ovl')) B.F118.ovl = 0;                     // #5 no PiP replay window
    if (B.F126 && !has('cards')) B.F126.cards = 0;                 // #5 no triple highlight cards
    if (FT && ft0) { var ff = Math.max(0, F.fightfreq); FT.chance = Math.min(1, ft0.c * ff); FT.cd = ft0.cd / Math.sqrt(Math.max(.25, ff)); }
  }
  dials(); var dI = setInterval(dials, 1000); setTimeout(function () { clearInterval(dI); }, 6500); F.apply = dials;

  // ---------- #4 bounces ----------
  var oB = S.bncE; S.bncE = function (kind, e0) { var e = oB ? oB.apply(this, arguments) : (e0 != null ? e0 : 1);
    if (kind === 'board' || kind === 'post' || kind === 'bar' || kind === 'bump' || kind === 'dome' || kind === 'body') { LG.bnc++; return e * cl(F.pbounce, 0, 1.2); } return e; };

  // ---------- #3 back of the net absorbs ----------
  var oBox = S.boxStep; if (oBox) S.boxStep = function () { var gs = this.inBox, dir = gs ? 1 : -1, pre = this.v ? this.v[1] * dir : 0;
    var r = oBox.apply(this, arguments);
    try { if (gs >= 0 && this.inBox === gs && pre > 0 && this.v[1] * dir < 0) { var k = cl(F.netdamp, 0, 1); this.v[0] *= k; this.v[1] *= k; this.vz = (this.vz || 0) * k; LG.netAbs++; } } catch (e) { err(e); }
    return r; };

  // ---------- teammate support AI ----------
  function projU(i, pt) { var best = .5, bd = 9; for (var k = 0; k <= 16; k++) { var u = k / 16, q = B.pos(TR[i], u), d = Math.hypot(q[0] - pt[0], q[1] - pt[1]); if (d < bd) { bd = d; best = u; } }
    var lo = Math.max(0, best - 1 / 16), hi = Math.min(1, best + 1 / 16); for (var j = 0; j < 6; j++) { var a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; var da = Math.hypot(B.pos(TR[i], a)[0] - pt[0], B.pos(TR[i], a)[1] - pt[1]), db = Math.hypot(B.pos(TR[i], b)[0] - pt[0], B.pos(TR[i], b)[1] - pt[1]); if (da < db) hi = b; else lo = a; } return (lo + hi) / 2; }
  var oAW = S.aiWant; if (oAW) S.aiWant = function (i, tgt, own, dt) { var want = oAW.apply(this, arguments);
    try { var tr = TR[i], k = tr.k; if (!(F.aisupport > 0) || this.pg || k === 'G' || k === 'D' || this.c < 0 || i === this.c || i === this.to || TR[this.c].t !== tr.t || !B.pos) return want;
      var og = this.pp ? this.pp((1 - tr.t) * 6) : null; if (!og) return want; var gy = og[1], dir = gy > L / 2 ? 1 : -1; if ((this.p[1] - L / 2) * dir < 0) return want;
      var pt = k === 'C' ? [.5, gy - dir * .28] : [B.pos(tr, .5)[0] < .5 ? .22 : .78, gy - dir * .14], uT = projU(i, pt);
      return want + (uT - want) * cl(F.aisupport, 0, 1); } catch (e) { err(e); return want; } };

  // ---------- step: knockdown time, ice drag, off-line scaling, callouts ----------
  var GW = (B.NETS && B.NETS.w ? B.NETS.w / 2 : (B.GEO && B.GEO.GW) || .077), GY = B.GY || (B.GEO && B.GEO.GY) || .128;
  var oStep = S.step; S.step = function (dt) {
    var me = this, n = this.dn ? this.dn.length : 0, dn0 = this.dn ? this.dn.slice() : null, kd0 = this.kd && this.kd.slice ? this.kd.slice() : null, ib0 = this.inBox, sc0 = this.sc ? this.sc[0] + this.sc[1] : 0;
    var ob = this._ob141; if (ob && this.o) for (var i = 0; i < ob.length; i++) if (ob[i]) { this.o[i][0] = ob[i][0]; this.o[i][1] = ob[i][1]; }
    var r = oStep.apply(this, arguments);
    try {
      if (dn0 && F.downtime !== 1) for (var j = 0; j < n; j++) { if (this.dn[j] > dn0[j] + .05) { this.dn[j] = dn0[j] + (this.dn[j] - dn0[j]) * F.downtime; LG.kdExt++; } }
      if (kd0 && F.downtime !== 1) for (var j2 = 0; j2 < kd0.length; j2++) { if (this.kd[j2] > kd0[j2] + .05) this.kd[j2] = kd0[j2] + (this.kd[j2] - kd0[j2]) * F.downtime; }
      if (F.pfric > 0 && dt > 0 && this.c < 0 && !this.air && !this.arc && !(this.inBox >= 0) && !this.pg && !(this.pause > 0) && this.v) { var f = Math.exp(-F.pfric * dt); this.v[0] *= f; this.v[1] *= f; }
      // off-line scaling (stored unscaled, applied once per step so it never compounds)
      if (this.o && B.pos && !this.pg) { ob = this._ob141 = this._ob141 || [];
        for (var a = 0; a < 12; a++) { var t = TR[a]; if (!t || t.k === 'G') { ob[a] = null; continue; }
          var kv = this.ko && this.ko[a], busy = this.dn[a] > 0 || (this.koff && this.koff[a]) || (kv && (kv[0] || kv[1]));
          var m = (t.k === 'D' ? F.doffline : 1) * (a === this.c ? 1 + F.cdrift : 1); if (busy || m === 1) { ob[a] = null; continue; }
          var oo = this.o[a]; ob[a] = [oo[0], oo[1]]; var bp = B.pos(t, this.u[a]);
          oo[0] = cl(bp[0] + oo[0] * m, .03, .97) - bp[0]; oo[1] = cl(bp[1] + oo[1] * m, .07, L - .07) - bp[1]; } }
      else if (this._ob141) this._ob141 = null;
      // callouts
      var call = null, sc1 = this.sc ? this.sc[0] + this.sc[1] : 0;
      if (sc1 > sc0) call = 'GOAL';
      else if (ib0 >= 0 && this.inBox < 0 && this.msg !== 'GOAL!') call = 'IN AND OUT';
      if (this.p && !this.pg && !call) { var lnS = this._ln141;
        for (var g = 0; g < 2; g++) { var gl = g ? L - GY : GY, dr = g ? 1 : -1, past = (this.p[1] - gl) * dr;
          if (this.inBox === g) { if (lnS && lnS.g === g) this._ln141 = lnS = null; continue; }
          if (Math.abs(this.p[0] - .5) < GW && past > -.016 && past <= .004 && !(this.z > .03)) this._ln141 = lnS = { g: g, t: this.clk || 0 };
          else if (lnS && lnS.g === g && past < -.05) { call = 'ON THE LINE'; this._ln141 = lnS = null; } } }
      if (call) { this.cl141 = [((this.cl141 || [0])[0] + 1) % 1000, call]; LG.call.push(call); if (LG.call.length > 20) LG.call.shift(); }
    } catch (e) { err(e); }
    return r;
  };
  var oSnap = S.snap; S.snap = function () { var o = oSnap.apply(this, arguments); if (this.cl141) o.cl141 = this.cl141; return o; };

  // ---------- #5 replay skip lock ----------
  var R3 = root.Bubble3D, T = root.THREE;
  if (R3 && R3.prototype) {
    var P = R3.prototype;
    function locked(v) { return v._raT141 && now() - v._raT141 < F.skiplock * 1000; }
    ['skipCinema', 'skipReel'].forEach(function (k) { var o = P[k]; if (!o) return; P[k] = function () { if (locked(this)) { LG.skipBlocked++; return false; } return o.apply(this, arguments); }; });
    var oIn = S.input0; S.input0 = function (team, m) { if (m && (m.t === 'tap' || m.t === 'skip') && this.msg === 'GOAL!' && this.pause > 1.05 && this._gT141 && now() - this._gT141 < F.skiplock * 1000) { LG.skipBlocked++; return; } return oIn.apply(this, arguments); };
    var oG = S.goal; S.goal = function () { this._gT141 = now(); return oG.apply(this, arguments); };

    var oR = P.render;
    P.render = function (st, dt, opt) {
      var me = this; hookGL(this);
      var act = !!(this.rep || this.reelOn || this.wrOn || this.im); if (act && !this._ra141) this._raT141 = now(); this._ra141 = act;
      var r = oR.apply(this, arguments);
      try { post(this, st, dt || .016); } catch (e) { err(e); }
      return r;
    };
  }
  function hookGL(v) { if (!v.gl || v.gl._z141) return; var g = v.gl, oRn = g.render; g._z141 = 1;
    g.render = function (scene, cam) { if (cam && cam.isPerspectiveCamera && (v.rep || v.reelOn) && F.repzoom !== 1) { var f0 = cam.fov; cam.fov = cl(f0 * F.repzoom, 5, 110); cam.updateProjectionMatrix(); try { return oRn.apply(this, arguments); } finally { cam.fov = f0; cam.updateProjectionMatrix(); } } return oRn.apply(this, arguments); }; }

  // ---------- view post-pass ----------
  var RED = T ? new T.Color(0xff3048) : null, BLUE = T ? new T.Color(0x2f8cff) : null, chipMat = null, lastCl = null, sceneT = 0;
  function post(v, st, dt) {
    if (!T || !st) return;
    // downflash: team colour over bh137's KO flash
    if (F.downflash > 0 && st.dn && v.pl) { var fl = .5 + .5 * Math.sin(now() / 1000 * Math.PI * 2 * 2.2);
      for (var i = 0; i < v.pl.length && i < st.dn.length; i++) { var p = v.pl[i]; if (!p || !p._ko137on || !(st.dn[i] > 0) || !p._ko137m) continue; var tc = i < 6 ? RED : BLUE;
        p._ko137m.forEach(function (m) { var o = m.userData && m.userData.o137; if (o && o.color && m.color) m.color.copy(o.color).lerp(tc, F.downflash * fl); }); } }
    // spotlight
    if (v.scene && v.puck) { var s = v._spot141; if (!s && F.spotfollow > 0) { s = v._spot141 = new T.SpotLight(0xfff6e8, 0, 3, .42, .75, 1.4); s.castShadow = false; s.position.set(1, 1.5, .5); v.scene.add(s); v.scene.add(s.target); }
      if (s) { var M = B.MENU141, inMenu = M && (M.state === 'menu' || M.state === 'blip'); s.intensity = inMenu ? 0 : Math.max(0, F.spotfollow); var P0 = v.puck.position, k = 1 - Math.exp(-dt * Math.max(.1, F.spotlerp));
        s.target.position.lerp(P0, k); s.position.x += (P0.x - s.position.x) * k; s.position.z += (P0.z - s.position.z) * k; s.position.y = P0.y + 1.5; s.target.updateMatrixWorld(); } }
    // scene fixes (every ~2 s, cheap flags)
    if ((sceneT -= dt) <= 0 && v.scene) { sceneT = 2; v.scene.traverse(function (o) {
      if (o.name === 'glass_dome_proc' && !o.userData.f141) { o.userData.f141 = 1; if (v.arena) o.visible = false; else { o.scale.z = -1; o.position.y = 0; } LG.glassHidden = v.arena ? 1 : 'fixed'; }   // was rotated to z -1..0 and raised to y .22-.44 (floating)
      if (o.name === 'table_top' && !o.userData.l141) { o.userData.l141 = 1; o.position.y -= .065; LG.tableLowered = 1; }
      if (o.parent && o.parent.name === 'phone_bar_set' && o.isMesh && o.visible) { var pp = o.geometry && o.geometry.parameters; if (pp && (pp.height > 1 || (pp.height < .3 && pp.width > 2 && pp.depth < .5))) { o.visible = false; LG.barHidden = (LG.barHidden || 0) + 1; } } }); }
    // post paint chips: smaller, flush, feathered
    var PM = B.postMarks132 && B.postMarks132.state; if (PM && PM.by) { for (var key in PM.by) PM.by[key].forEach(function (m) { if (m.userData.f141) return; m.userData.f141 = 1;
      var g = m.geometry, pa = g.attributes.position, rm = 1e-6; for (var q = 0; q < pa.count; q++) rm = Math.max(rm, Math.hypot(pa.getX(q), pa.getY(q)));
      var uv = []; for (var q2 = 0; q2 < pa.count; q2++) uv.push(pa.getX(q2) / rm * .5 + .5, pa.getY(q2) / rm * .5 + .5); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      m.material = chipMat || (chipMat = featherMat()); m.scale.setScalar(.55); m.position.z = .0049; m.renderOrder = 4; LG.chips = (LG.chips || 0) + 1; }); }
    // callouts
    if (st.cl141 && (!lastCl || st.cl141[0] !== lastCl[0])) { if (lastCl) showCall(st.cl141[1]); lastCl = st.cl141; }
    // watch highlights at game end
    hlBtn(v, st);
  }
  function featherMat() { var c = D.createElement('canvas'); c.width = c.height = 32; var x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 2, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.55, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    return new T.MeshBasicMaterial({ color: 0xf2f2f2, map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); }

  // ---------- DOM ----------
  var css = D.createElement('style'); css.textContent = [
    '#buzz129{display:none!important}',
    'body.g141 #bhReplayChip,body.g141 #bhThumbChip,body.g141 #zinvB{display:none!important}',
    '#ztpChip{background:rgba(8,9,14,.86)!important;border:1px solid rgba(232,199,102,.35)!important;color:#e8c766!important;font:700 11px/1 system-ui,sans-serif!important;padding:3px 9px 3px 4px!important;height:auto!important;min-height:0!important;border-radius:11px!important;box-shadow:none!important;top:calc(env(safe-area-inset-top,0px) + 40px)!important;left:8px!important}',
    '#ztpChip *{color:#e8c766!important;font-size:11px!important}#ztpChip img,#ztpChip svg{width:16px!important;height:16px!important}',
    '#g141{position:fixed;z-index:70;width:26px;height:26px;border-radius:13px;border:1px solid #ffffff33;background:rgba(8,10,16,.8);color:#fff;font:15px/24px system-ui;padding:0;text-align:center}',
    '#g141p{position:fixed;z-index:71;display:none;flex-direction:column;gap:6px;padding:8px;border-radius:10px;background:rgba(8,10,16,.92);border:1px solid #ffffff22}',
    '#g141p button{font:600 13px system-ui,sans-serif;color:#fff;background:#1a2030;border:1px solid #ffffff26;border-radius:8px;padding:7px 10px;text-align:left;white-space:nowrap}',
    '#c141{position:fixed;left:50%;z-index:40;transform:translate(-50%,0) scale(.6);opacity:0;pointer-events:none;font:900 calc(var(--cs,1)*5.2vmin) Fredoka,system-ui,sans-serif;color:#fff;letter-spacing:.06em;text-shadow:0 0 1.2vmin #000,0 .4vmin 0 #0008;transition:transform .25s,opacity .25s;white-space:nowrap}',
    '#c141.on{opacity:1;transform:translate(-50%,0) scale(1)}#c141.goal{color:#ffd23f}#c141.io{color:#7fe3ff}#c141.ol{color:#ff9d5c}',
    '#k141{position:fixed;z-index:39;pointer-events:none;font:800 clamp(12px,2.6vmin,22px) Fredoka,system-ui,sans-serif;color:#fff;background:rgba(8,10,16,.78);border:1px solid #ffffff22;border-radius:8px;padding:3px 8px;white-space:nowrap}',
    '#h141{position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:12050;display:none;font:800 18px Fredoka,system-ui,sans-serif;color:#111;background:#ffd23f;border:0;border-radius:24px;padding:12px 22px;box-shadow:0 4px 18px #0008}',
    '#m141qr .scan141{margin-top:.6vh;font:700 1.5vh system-ui,sans-serif;color:#fff;text-align:center;line-height:1.25;text-shadow:0 1px 2px #000}',
    'body.m141on #g141,body.m141on #g141p,body.m141on #k141{display:none!important}'
  ].join('\n'); D.head.appendChild(css);
  D.body.classList.add('g141');

  // yellow aim ring hidden (function kept): skip only that stroke on the finger overlay canvas
  function ringPatch() { var cv = D.getElementById('bh109fing'); if (!cv || cv._r141) return; cv._r141 = 1; var c = cv.getContext('2d'), os = c.stroke;
    c.stroke = function () { if (!(F.thumbring > 0) && this.lineWidth === 2.5 && /255,\s*210,\s*80/.test(String(this.strokeStyle))) return; return os.apply(this, arguments); }; }
  // thumb radius
  var TH = root.BubbleThumb; if (TH && TH.r) { var oTr = TH.r; TH.r = function () { return TH.mode && TH.mode() === 'medium' ? F.thumbr : oTr.apply(TH, arguments); }; }

  // callout
  var cEl = null; function showCall(k) { var sb = D.getElementById('bhScore'); if (!cEl) { cEl = D.createElement('div'); cEl.id = 'c141'; D.body.appendChild(cEl); }
    cEl.style.setProperty('--cs', F.callsize); cEl.textContent = k; cEl.className = k === 'GOAL' ? 'goal' : k === 'IN AND OUT' ? 'io' : 'ol';
    var r = sb && sb.getBoundingClientRect(); cEl.style.top = (r && r.height ? r.top - innerHeight * .085 * F.callsize : innerHeight * .78) + 'px';
    void cEl.offsetWidth; cEl.classList.add('on'); clearTimeout(cEl._t); cEl._t = setTimeout(function () { cEl.classList.remove('on'); }, 1700); LG.shown = (LG.shown || 0) + 1; LG.lastShown = k; }
  B.call141 = showCall;

  // highlights
  var hEl = null; function hlBtn(v, st) { var over = st.ov >= 0 || (root.BHT && BHT.sim && BHT.sim.over >= 0) || (root.BHP && BHP.sim && BHP.sim.over >= 0);
    if (!hEl) { hEl = D.createElement('button'); hEl.id = 'h141'; hEl.textContent = '\u25B6 Watch highlights'; D.body.appendChild(hEl);
      hEl.onclick = function (e) { e.stopPropagation(); var w = hEl._v; if (!w || !w.startReel) return; try { if (w.reelOn && w.skipReel) { w._raT141 = 0; w.skipReel(); } w.reelDone = false; var ok = w.startReel(); LG.hlClick = ok === false ? 'none' : 'started'; } catch (x) { err(x); } }; }
    hEl._v = v; var want = over && !v.reelOn && (v.hl || []).length > 0; if ((hEl.style.display === 'block') !== want) hEl.style.display = want ? 'block' : 'none'; }

  // gear menu + clock beside the score (every 400 ms)
  var gB = null, gP = null, kEl = null, clkSrc = null;
  function viewBtn() { var b = null; [].forEach.call(D.querySelectorAll('button'), function (x) { if (!b && /^\s*(\u2699\s*)?view:/i.test(x.textContent || '')) b = x; }); return b; }
  function buildGear() { gB = D.createElement('button'); gB.id = 'g141'; gB.textContent = '\u2699'; gB.title = 'Replay / Thumb / View / Invite'; D.body.appendChild(gB);
    gP = D.createElement('div'); gP.id = 'g141p'; D.body.appendChild(gP);
    gB.onclick = function (e) { e.stopPropagation(); fillGear(); gP.style.display = gP.style.display === 'flex' ? 'none' : 'flex'; place(); };
    D.addEventListener('pointerdown', function (e) { if (gP.style.display === 'flex' && !gP.contains(e.target) && e.target !== gB) gP.style.display = 'none'; }, true); }
  function fillGear() { gP.innerHTML = ''; [['bhReplayChip'], ['bhThumbChip'], ['view'], ['zinvB', '\uD83D\uDD17 Invite friends']].forEach(function (d) { var src = d[0] === 'view' ? viewBtn() : D.getElementById(d[0]); if (!src) return;
      if (d[0] === 'view') src.style.display = 'none'; var b = D.createElement('button'); b.textContent = d[1] || (src.textContent || '').trim(); b.onclick = function (e) { e.stopPropagation(); src.click(); setTimeout(fillGear, 60); }; gP.appendChild(b); }); }
  function place() { var st = D.getElementById('bhLiveStats'), r = st && st.getBoundingClientRect(); var x, y;
    if (r && r.width > 10) { x = r.right + 6; y = r.top + (r.height - 26) / 2; if (x + 30 > innerWidth) { x = r.right - 30; y = r.bottom + 4; } } else { x = innerWidth - 36; y = 60; }
    gB.style.left = x + 'px'; gB.style.top = y + 'px'; gP.style.top = (y + 32) + 'px'; gP.style.right = Math.max(6, innerWidth - x - 28) + 'px'; }
  function clockText() { if (!clkSrc || !clkSrc.isConnected) { clkSrc = null; var c = D.getElementById('sc'); if (c && /P\d/.test(c.textContent)) clkSrc = c; else [].some.call(D.querySelectorAll('div,span'), function (e) { if (e.children.length === 0 && /^\s*(P\d|OT)\s+\d+:\d\d/.test(e.textContent || '')) { clkSrc = e; return true; } }); }
    var m = clkSrc && /(P\d|OT)\s+(\d+:\d\d)/.exec(clkSrc.textContent || ''); return m ? m[1] + ' ' + m[2] : ''; }
  setInterval(function () { try {
    ringPatch(); var vb = viewBtn(); if (vb) vb.style.display = 'none';
    if (!gB) buildGear(); place();
    var sb = D.getElementById('bhScore'), r = sb && sb.getBoundingClientRect(), t = clockText();
    if (!kEl) { kEl = D.createElement('div'); kEl.id = 'k141'; D.body.appendChild(kEl); }
    if (r && r.width > 10 && t) { kEl.style.display = 'block'; kEl.textContent = t; var w = kEl.offsetWidth || 60; var bar = sb.querySelector('*') ? sb : sb;
      var x = r.right + 8, y = r.top + r.height / 2 - (kEl.offsetHeight || 22) / 2; if (x + w > innerWidth - 4) { x = r.right - w; y = r.top - (kEl.offsetHeight || 22) - 4; } kEl.style.left = x + 'px'; kEl.style.top = y + 'px'; } else kEl.style.display = 'none';
    menuBits();
  } catch (e) { err(e); } }, 400);

  // menu: Invite friends in settings, scan-in label, TV menu closes + dives when a phone scans in
  function joinedPhone() { var ps = (root.BHT && BHT.plist) || []; return ps.filter(function (p) { return p && !p.mir; }).length > 0 || !!(root.LOB && LOB.started); }
  function menuBits() { var M = B.MENU141; if (!M) return;
    var pan = D.getElementById('m141panel'); if (pan && !pan.querySelector('[data-x141]')) { var row = D.createElement('div'); row.className = 'row'; row.innerHTML = '<button data-x141="inv">\uD83D\uDD17 Invite friends</button>';
      row.onclick = function (e) { e.stopPropagation(); var z = D.getElementById('zinvB'); if (z) z.click(); else if (root.ZTP && ZTP.invite) ZTP.invite(); LG.menuInvite = (LG.menuInvite || 0) + 1; }; pan.appendChild(row); }
    var qr = D.getElementById('m141qr'); if (qr && !isPad && !qr.querySelector('.scan141')) { var s = D.createElement('div'); s.className = 'scan141'; s.innerHTML = coarse ? 'Scan to join' : 'Play on this screen:<br>scan with your phone to join'; qr.appendChild(s); }
    /* b5 unified lobby manages scan-in & team list directly */ }

  if (F.shotspd == null) F.shotspd = qn('shotspd', .88);
  if (F.crange == null) F.crange = qn('crange', .84);
  // ---------- b5: initial shot speed (slight ~12% reduction, preserves Centre shot & one-timer power) ----------
  var isPrac = /practice/.test(location.pathname);
  var oShoot = S.shoot, oTapShoot = S.tapShoot;
  function scaleShot(sim, shooterIdx) {
    var k = cl(F.shotspd == null ? .88 : F.shotspd, .3, 1.5);
    if (Math.abs(k - 1) < .001 || !sim || !sim.v) return;
    var isC = shooterIdx >= 0 && TR && TR[shooterIdx] && TR[shooterIdx].k === 'C';
    // Keep centre's shot power & one-timer power in live games; in Goalie Practice apply slider to all shots
    if (!isPrac && (isC || sim._ot141)) return;
    sim.v[0] *= k; sim.v[1] *= k;
    LG.shotScaled = (LG.shotScaled || 0) + 1;
  }
  if (oShoot) S.shoot = function () {
    var shooter = this.c;
    var r = oShoot.apply(this, arguments);
    try { scaleShot(this, shooter); } catch (e) { err(e); }
    return r;
  };
  if (oTapShoot) S.tapShoot = function () {
    var shooter = this.c;
    var r = oTapShoot.apply(this, arguments);
    try { scaleShot(this, shooter); } catch (e) { err(e); }
    return r;
  };

  // ---------- b5: centre movement range shrunk slightly toward base point (u=0.5), keeping shot/one-timer power ----------
  var oStepB5 = S.step;
  S.step = function (dt) {
    var r = oStepB5.apply(this, arguments);
    try {
      var cr = cl(F.crange == null ? .84 : F.crange, .45, 1.15);
      if (cr < .999 && TR && this.u) {
        var half = .5 * cr, lo = .5 - half, hi = .5 + half;
        for (var i = 0; i < TR.length && i < this.u.length; i++) {

          // b5: AI off-peg faster return so AI skaters don't linger weirdly off their pegs
          if (this.ai && this.ai[TR[i].t] && this.koff && this.koff[i] && !(this.dn && this.dn[i] > 0) && this.o && this.o[i]) {
            var aiBk = Math.exp(-dt * 4.5);
            this.o[i][0] *= aiBk; this.o[i][1] *= aiBk;
            if (Math.hypot(this.o[i][0], this.o[i][1]) < .005) this.koff[i] = 0;
          }
          if (TR[i] && TR[i].k === 'C') {
            if (this.u[i] < lo) this.u[i] = lo;
            else if (this.u[i] > hi) this.u[i] = hi;
            if (this.o && this.o[i]) {
              var maxOff = .16 * cr;
              var om = Math.hypot(this.o[i][0], this.o[i][1]);
              if (om > maxOff && om > 1e-5) {
                this.o[i][0] = this.o[i][0] / om * maxOff;
                this.o[i][1] = this.o[i][1] / om * maxOff;
              }
            }
          }
        }
      }
    } catch (e) { err(e); }
    return r;
  };

  // ---------- b5: Dec 17 fight animations (anim/v03/HP_*_v02.glb) ----------
  var V3_FIGHT = {
    phL: 'anim/v03/HP_punch_high_L_v02.glb',
    phR: 'anim/v03/HP_punch_high_R_v02.glb',
    grab: 'anim/v03/HP_grabscramble_v02.glb',
    grabbed: 'anim/v03/HP_grabbed_v02.glb',
    hlhold: 'anim/v03/HP_headlock_hold_v02.glb',
    hlpunch: 'anim/v03/HP_headlock_punch_v02.glb',
    hitL: 'anim/v03/HP_hit_L_head_v02.glb',
    hitR: 'anim/v03/HP_hit_R_head_v02.glb',
    slapWind: 'anim/v03/HP_slapshot_windup_v02.glb'
  };
  var v3Cache = null, v3Loading = false;
  LG.fightV3 = { loaded: [], failed: [] };
  function loadV3FightClips() {
    if (v3Cache || v3Loading || !T || !T.GLTFLoader) return;
    v3Loading = true;
    var loader = new T.GLTFLoader(), clips = {}, keys = Object.keys(V3_FIGHT), rem = keys.length;
    keys.forEach(function (k) {
      loader.load(V3_FIGHT[k], function (g) {
        if (g && g.animations && g.animations[0]) {
          clips[k] = g.animations[0];
          LG.fightV3.loaded.push(k);
        }
        if (--rem === 0) { v3Cache = clips; bindV3ToPlayers(); }
      }, undefined, function () {
        LG.fightV3.failed.push(k);
        if (--rem === 0) { v3Cache = clips; bindV3ToPlayers(); }
      });
    });
  }
  function bindV3ToPlayers() {
    if (!v3Cache) return;
    var v = (root.BHT && root.BHT.R3) || (root.BHP && root.BHP.R3) || root.R3;
    if (!v || !v.pl) return;
    v.pl.forEach(function (p) {
      var sk = p && p.userData && p.userData.sk;
      if (!sk || !sk.mix || !sk.av || sk._v3bound) return;
      sk._v3bound = 1;
      for (var k in v3Cache) {
        var act = sk.mix.clipAction(v3Cache[k]);
        if (k === 'grabbed' || k === 'hlhold' || k === 'hlpunch') {
          act.setLoop(T.LoopRepeat, Infinity);
        } else {
          act.setLoop(T.LoopOnce, 1);
          act.clampWhenFinished = false;
        }
        sk.av[k] = act;
      }
    });
  }
  setTimeout(loadV3FightClips, 1200);
  setInterval(bindV3ToPlayers, 2500);

})(window);
