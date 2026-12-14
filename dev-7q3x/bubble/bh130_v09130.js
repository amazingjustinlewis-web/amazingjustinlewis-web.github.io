/* v0.9.130 view layer:
   11 glove snap clip triggered by the sim glove catch (st.g130) and by high catches (st.hc)  [correction b visual]
   12/c full-screen goal replay: full screen, min ?repmin 1.5 s, pan + pinch only, Skip replay = vote, trim/speed at bottom,
        game score shown, trim range widened so the clip sits in the middle, no LOOP / VIEW / share, no tap-to-close.
   c  end-game highlight deck: ?endcards 3 (up to 6) best moments from the whistle-card moment tracking, at game end.
   13 puck: scale ?puckk .85; soft feathered gold glow on the phone (?pglow .55); TV minimal (?pglowtv 0); hard shots catch fire (?firev).
   14 TV: score + stats strip along the top, join QR top-right.
   Goalie clips: B.GKCLIPS registry: B.GKCLIPS.add({ name, label, test(sim, team), play(view, team) }) + practice button per clip.
   Cost: full-screen replay = one extra render of the scene per frame only while it shows (same as before, bigger scissor). Puck glow = 1 sprite.
   Fire = max 24 pooled particles. Stats strip repaint <= 4x/s. */
(function (root) {
  var R3 = root.Bubble3D, B = root.Bubble, D = document, T = root.THREE; if (!B) return;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F130 = B.F130 || {};
  var DEF = { glovsnap: 1, repfull: 1, repmin: 1.5, reptrimx: .6, repvote: 1, puckk: .85, pglow: .55, pglowtv: 0, firev: 2.6, fire: 1, tvtop: 1, endcards: 3, enddeck: 1, endcardlen: 2.2 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]); var LG = F.log130 = F.log130 || {};
  function now() { return (root.performance && performance.now()) || Date.now(); }
  var isPad = /pad/.test(location.pathname) || !!root.BHP, isTV = /index/.test(location.pathname) && !isPad;

  // ---------- goalie clip registry (easy to add clips + triggers) ----------
  var REG = B.GKCLIPS = B.GKCLIPS || { list: [], add: function (c) { if (c && c.name) { this.list = this.list.filter(function (x) { return x.name !== c.name; }); this.list.push(c); } return c; } };

  function install() {
    if (!R3 || !R3.prototype.render) return false; if (R3.prototype._bh130) return true; R3.prototype._bh130 = 1;

    // ---------- 11 / b: snap glove clip on catches ----------
    var oR0 = R3.prototype.render;
    // snap request: use BH994 / snap API if it accepts snapReq
    function snapReq(team, side) { try { var A = root.BH994; if (!A) return false; if (A.snapPlay) { A.snapPlay(team, 1, side === 2 ? 'R' : 'L'); return true; } A.snapReq = { t: team, side: side === 2 ? 'R' : 'L', caught: 1, at: now() }; return true; } catch (e) { return false; } }

    // 12: draw the goal replay over the whole canvas (the overlay pass scissors to its window; we widen it to full canvas and fix the camera aspect)
    (function fullGL() { var v0 = null; var hook = function () { var v = B._r3; if (!v || !v.gl || v.gl._f130) return !!v0; var gl = v.gl; gl._f130 = 1;
        var oVP = gl.setViewport, oSC = gl.setScissor, oST = gl.setScissorTest;
        gl.setScissorTest = function (on) { this._st130 = !!on; return oST.call(this, on); }; full = function () { var O = v._ov; if (!(F.repfull > 0 && O && O.phase !== 'gone' && O.mode !== 'montage')) return false; if (gl._in130) return true; return !gl.getRenderTarget(); };
        gl.setViewport = function (x, y, w, h) { if ((this._in130 || this._st130) && full()) { var s = gl.domElement.width / Math.max(1, v.cv.clientWidth); return oVP.call(this, 0, 0, v.cv.clientWidth, v.cv.clientHeight); } return oVP.call(this, x, y, w, h); };
        gl.setScissor = function (x, y, w, h) { if ((this._in130 || this._st130) && full()) return oSC.call(this, 0, 0, v.cv.clientWidth, v.cv.clientHeight); return oSC.call(this, x, y, w, h); };
        var oRd = gl.render; gl.render = function (sc, cam) { var O = v._ov; if (full() && O.cam === cam) { gl._in130 = 1; var a0 = cam.aspect, asp = v.cv.clientWidth / Math.max(1, v.cv.clientHeight); if (Math.abs(a0 - asp) > 1e-4) { cam.aspect = asp; cam.updateProjectionMatrix(); } try { return oRd.apply(this, arguments); } finally { gl._in130 = 0; LG.fullDraw = (LG.fullDraw || 0) + 1; } } return oRd.apply(this, arguments); };
        return true; };
      if (!hook()) { var n = 0, iv = setInterval(function () { if (hook() || ++n > 200) clearInterval(iv); }, 100); } })();

    // ---------- 13 puck ----------
    var glowTex = null;
    function softTex() { if (glowTex || !T) return glowTex; var c = D.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,215,110,.95)'); gr.addColorStop(.35, 'rgba(255,190,70,.45)'); gr.addColorStop(1, 'rgba(255,170,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowTex = new T.CanvasTexture(c); return glowTex; }
    var FIRE = null;
    function fireSys(v) { if (FIRE || !T) return FIRE; var N = 24, geo = new T.BufferGeometry(), pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
      geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
      var pts = new T.Points(geo, new T.PointsMaterial({ size: .022, vertexColors: true, map: softTex(), transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true })); pts.frustumCulled = false; pts.renderOrder = 9;
      if (v.puck && v.puck.parent) v.puck.parent.add(pts); FIRE = { pts: pts, pos: pos, col: col, P: [], N: N, last: null }; return FIRE; }
    function fireTick(v, st, dt) { var S = fireSys(v); if (!S || !st || !st.p) return; var sp = st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 0, hot = F.fire > 0 && st.c < 0 && sp >= F.firev;
      if (hot && Math.random() < .8) { var q = S.P.length < S.N ? {} : S.P.shift(); q.x = st.p[1]; q.y = (st.z || 0) + .006; q.z = st.p[0]; q.vx = (Math.random() - .5) * .08 - (st.pv[1] || 0) * .05; q.vz = (Math.random() - .5) * .08 - (st.pv[0] || 0) * .05; q.vy = .05 + Math.random() * .06; q.l = q.L = .28 + Math.random() * .18; S.P.push(q); }
      for (var i = S.P.length - 1; i >= 0; i--) { var p = S.P[i]; p.l -= dt; if (p.l <= 0) { S.P.splice(i, 1); continue; } p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; }
      for (var j = 0; j < S.N; j++) { var a = S.P[j], f = a ? a.l / a.L : 0; S.pos[j * 3] = a ? a.x : 0; S.pos[j * 3 + 1] = a ? a.y : -9; S.pos[j * 3 + 2] = a ? a.z : 0; S.col[j * 3] = f; S.col[j * 3 + 1] = f * f * .55; S.col[j * 3 + 2] = f * f * f * .1; }
      S.pts.geometry.attributes.position.needsUpdate = true; S.pts.geometry.attributes.color.needsUpdate = true; S.pts.visible = S.P.length > 0; if (hot) LG.fire = (LG.fire || 0) + 1; }

    R3.prototype.render = function (st, dt, opt) {
      var r = oR0.apply(this, arguments);
      try {
        var pk = this.puck;
        if (pk) { if (pk.scale.x !== F.puckk) pk.scale.set(F.puckk, 1, F.puckk);
          var ga = isTV ? F.pglowtv : F.pglow, g = pk.userData.g130;
          if (ga > 0 && T && !g) { g = pk.userData.g130 = new T.Sprite(new T.SpriteMaterial({ map: softTex(), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); g.scale.set(.075, .075, 1); g.position.y = .004; g.renderOrder = 8; pk.add(g); }
          if (g) { var replaying = !!(this.rep || this._ov || this._gsRun); g.material.opacity = replaying ? 0 : ga; g.visible = !replaying && ga > 0; } }
        fireTick(this, st, dt);
        // glove snap on catches
        if (F.glovsnap > 0 && st) { var gg = st.g130 || null, hc = st.hc || null;
          if (gg && this._g130s !== gg[0]) { this._g130s = gg[0]; if (snapReq(gg[1], gg[2])) LG.snapReq = (LG.snapReq || 0) + 1; }
          if (hc && this._h130s !== hc[1]) { this._h130s = hc[1]; var tm = B.TR[hc[0]] ? B.TR[hc[0]].t : 0; if (snapReq(tm, 1)) LG.snapReqHc = (LG.snapReqHc || 0) + 1; } }
        replayTick(this, st, dt); deckTick(this, st, dt); if (isTV) tvTick(this, st);
        for (var ci = 0; ci < REG.list.length; ci++) { var C = REG.list[ci]; if (C.tick) try { C.tick(this, st, dt); } catch (e) { } }
      } catch (e) { if (!LG.err) LG.err = String(e); }
      return r;
    };
    return true;
  }

  // ---------- 12 / c: full-screen replay ----------
  var RP = { el: null, votes: {}, serial: 0, start: 0, cur: null };
  function isMulti() { try { var h = root.BHP && root.BHP.host; if (h && h.players) { var p = h.players, n = Array.isArray(p) ? p.length : Object.keys(p).length; return n >= 2; } } catch (e) { } return false; }
  function repDom() {
    if (RP.el) return RP.el; var css = D.createElement('style');
    css.textContent = '#ov118win.r130{left:0!important;top:0!important;width:100%!important;height:100%!important;border:0!important;border-radius:0!important;box-shadow:none!important}' +
      '#ov118win.r130 .spd{padding:10px 18px calc(env(safe-area-inset-bottom,0px) + 12px)!important;background:linear-gradient(#0000,#000a 60%)!important}' +
      '#ov118back.r130{display:none!important}#rp130bar{position:fixed;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:2147483001;display:none;justify-content:center;align-items:center;gap:12px;pointer-events:none;font:800 14px system-ui;color:#fff}' +
      '#rp130bar .sc{padding:6px 14px;border-radius:14px;background:#0b1530cc;letter-spacing:.06em}#rp130bar button{pointer-events:auto;border:0;padding:9px 16px;border-radius:14px;background:#d8232f;color:#fff;font:800 14px system-ui}' +
      '#rp130bar .lab{padding:6px 10px;border-radius:12px;background:#0b1530aa;font-size:12px;letter-spacing:.12em}';
    D.head.appendChild(css); var bar = D.createElement('div'); bar.id = 'rp130bar'; bar.innerHTML = '<span class="lab">REPLAY</span><span class="sc"></span><button type="button">SKIP REPLAY</button>';
    D.body.appendChild(bar); ['pointerdown', 'touchstart'].forEach(function (n) { bar.addEventListener(n, function (e) { e.stopPropagation(); }); });
    bar.querySelector('button').addEventListener('click', function (e) { e.stopPropagation(); vote('me'); });
    RP.el = bar; return bar;
  }
  function close() { var v = B._r3; if (!v || !v._ov) return; var d = D.getElementById('ov118skip'); if (d) { d.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); } }
  function vote(who) { var v = B._r3, O = v && v._ov; if (!O) return; if (now() - RP.start < F.repmin * 1000) { LG.skipEarly = (LG.skipEarly || 0) + 1; }
    RP.votes[who] = 1; var need = isMulti() && F.repvote > 0 ? 2 : 1, got = Object.keys(RP.votes).length; LG.votes = got;
    var btn = RP.el && RP.el.querySelector('button');
    if (got >= need) { RP.force = 1; close(); }
    else if (btn) btn.textContent = 'SKIP VOTED ' + got + '/' + need; }
  B.replay130 = { vote: vote, state: RP };
  function replayTick(v, st, dt) {
    if (!(F.repfull > 0)) return; var O = v._ov, bar = repDom(), win = D.getElementById('ov118win'), back = D.getElementById('ov118back');
    var on = !!(O && O.phase !== 'gone' && O.mode !== 'montage');
    if (win) win.classList.toggle('r130', on); if (back) back.classList.toggle('r130', on);
    if (on) {
      if (RP.cur !== O) { RP.cur = O; RP.start = now(); RP.votes = {}; RP.force = 0; bar.querySelector('button').textContent = 'SKIP REPLAY';
        // trim range: widen symmetrically so the playing portion sits in the middle
        var mid = (O.t0 + O.t1) / 2, half = (O.t1 - O.t0) / 2 + (F.reptrimx || 0), F0 = O.F && O.F.length ? O.F[0].t : O.t0, F1 = O.F && O.F.length ? O.F[O.F.length - 1].t : O.t1;
        var h2 = Math.max(.3, Math.min(half, mid - F0, F1 - mid)); O.t0min = Math.min(O.t0, mid - h2); O.t1max = Math.max(O.t1, mid + h2); LG.repOpen = (LG.repOpen || 0) + 1; }
      ['ov118skip', 'ov118loop', 'ov118view', 'ov118share', 'invite'].forEach(function (id) { var e = D.getElementById(id); if (e && e.style.display !== 'none') e.style.display = 'none'; });
      bar.style.display = 'flex'; var sc = st && st.sc ? st.sc : [0, 0]; bar.querySelector('.sc').innerHTML = '<b style="color:#ff5a6e">RED ' + sc[0] + '</b> &nbsp;:&nbsp; <b style="color:#3aa8ff">' + sc[1] + ' BLUE</b>';
      // min time on screen: hold the replay open
      if (now() - RP.start < F.repmin * 1000 && O.phase === 'close' && !RP.force) { O.phase = 'run'; O.t = 0; O.scale = 1; if (O._ct0 == null) O._ct0 = 1;  win && (win.style.display = 'block'); LG.repHeld = (LG.repHeld || 0) + 1; }
      if (O.phase === 'run' && O.ended && now() - RP.start < F.repmin * 1000) { O.ended = false; O.ct = O.t0; }
    } else { if (bar.style.display !== 'none') bar.style.display = 'none'; RP.cur = null; var iv = D.getElementById('invite'); if (iv && iv._h130) { iv.style.visibility = ''; iv._h130 = 0; } }
    if (on) { var iv2 = D.getElementById('invite'); if (iv2) { iv2.style.visibility = 'hidden'; iv2._h130 = 1; } }
    // montage (end deck / intermission) keeps its window but no save/loop buttons
    if (O && O.mode === 'montage' && O.phase !== 'gone') ['ov118loop', 'ov118share'].forEach(function (id) { var e = D.getElementById(id); if (e) e.style.display = 'none'; });
  }
  // no tap-to-close on the backdrop (only pan / pinch / Skip vote)
  D.addEventListener('pointerdown', function (e) { var v = B._r3, O = v && v._ov; if (!(F.repfull > 0) || !O || O.phase === 'gone') return; if (e.target && e.target.id === 'ov118back') { e.stopPropagation(); e.preventDefault(); } }, true);

  // ---------- c: end-game highlight deck ----------
  var DK = { on: 0, i: 0, t: 0, list: null, el: null };
  function moments() { var L = []; try { var X = B.moments130 || null; if (X) L = X; } catch (e) { } return L; }
  function deckDom() { if (DK.el) return DK.el; var d = D.createElement('div'); d.id = 'deck130'; d.style.cssText = 'position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 14px);z-index:59;display:none;justify-content:center;gap:8px;pointer-events:none;font:800 12px system-ui;color:#fff'; D.body.appendChild(d); DK.el = d; return d; }
  B.deck130 = DK;
  function deckTick(v, st, dt) {
    if (!(F.enddeck > 0) || !st) return; var over = st.ov >= 0, d = deckDom();
    if (over && !DK.seen) { DK.seen = 1; var L = moments().slice().sort(function (a, b) { return b.s - a.s; }).slice(0, Math.max(1, Math.min(6, Math.round(F.endcards))));
      if (!L.length && v.hl) L = v.hl.slice().sort(function (a, b) { return b.s - a.s; }).slice(0, Math.max(1, Math.min(6, F.endcards)));
      DK.list = L.sort(function (a, b) { return a.t - b.t; }); DK.i = 0; DK.on = DK.list.length ? 1 : 0; DK.wait = 2.5; LG.deck = DK.list.length; }
    if (!over) { if (DK.seen) { DK.seen = 0; DK.on = 0; d.style.display = 'none'; } return; }
    if (!DK.on) return;
    if (DK.wait > 0) { DK.wait -= dt; return; }
    var O = v._ov; if (O && O.phase !== 'gone') return;
    if (DK.i >= DK.list.length) { DK.on = 0; d.style.display = 'none'; return; }
    var m = DK.list[DK.i], MF = m.F; if (!MF || MF.length < 4 || !B.OVL || !B.OVL.open) { DK.i++; return; }
    var te = Math.max(MF[0].t + .8, Math.min(MF[MF.length - 1].t - .3, m.t));
    B.OVL.open({ F: MF, t0: te - 1.2, t1: te + .4, team: m.team || 0, mode: 'montage', clips: [{ F: MF, t0: te - 1.2, t1: te + .4, team: m.team || 0 }], speed: .5, lockSpeed: .5, kindI: DK.i % 3, side: 1 });
    d.style.display = 'flex'; d.innerHTML = DK.list.map(function (x, j) { return '<span style="padding:6px 10px;border-radius:10px;background:' + (j === DK.i ? '#ffd24a' : '#0b1530cc') + ';color:' + (j === DK.i ? '#111' : '#fff') + '">' + (x.lab || x.k || 'HIGHLIGHT').toUpperCase() + '</span>'; }).join('');
    DK.i++; LG.deckShown = (LG.deckShown || 0) + 1;
  }

  // ---------- 14 TV ----------
  var TVS = { t: 0 };
  function tvTick(v, st) {
    if (!(F.tvtop > 0) || !st) return; var j = D.getElementById('join'); if (j) { j.style.right = '1.5vw'; j.style.top = '1.5vh'; j.style.left = 'auto'; }
    var box = D.getElementById('tv130'); if (!box) { box = D.createElement('div'); box.id = 'tv130'; box.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(1.6vh + 5.5vh);z-index:5;display:flex;gap:1.2vw;font:700 1.7vh system-ui;color:#fff;pointer-events:none'; D.body.appendChild(box); }
    var n = now(); if (n - TVS.t < 250) return; TVS.t = n; var s = st.stat || {}, ps = st.poss || null;
    var z = st.zs || {}, sh = z.shot || [0, 0], sg = z.sog || [0, 0], sv = z.save || [0, 0];
    var rows = [['SHOTS', sh[0], sh[1]], ['ON GOAL', sg[0], sg[1]], ['SAVES', sv[0], sv[1]]];
    box.innerHTML = rows.map(function (r) { return '<span style="padding:.3vh .8vw;border-radius:1vh;background:#050814aa"><span style="color:#ff5a6e">' + (r[1] || 0) + '</span> ' + r[0] + ' <span style="color:#3aa8ff">' + (r[2] || 0) + '</span></span>'; }).join('');
  }

  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
})(window);
