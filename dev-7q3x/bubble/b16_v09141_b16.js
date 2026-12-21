/* v0.9.141 b16 = b15 + phone follow-spot preset (pad: spotlight ON, ambient .63, cone 15 deg, feather 1.0, intensity 1.1, puck lag 0 s; TV defaults unchanged: ambient .10, angle 20, penumbra .6, intensity 1.7, lag .25). Dev settings are stored separately per page type (bh_b16_dev_pad / bh_b16_dev_tv) so phone and TV tuning stay independent.
   b15 = b13 + (1) no stacked menus, (2) clean poke-check stick + flush skater bases, (3) puck-following overhead SPOTLIGHT experiment, (4) collapsible Dev Tuning Drawer,
   (5) b14 links everywhere. b13 / b12 / b11 / b10 / b9 / b8 / b7 and older are unchanged (this file only patches at run time).
   Loads TWICE on the index/pad pages with the same file:
     - data-phase="early": in <head> just BEFORE b13_v09141_b13.js. Only pre-empts b13's three link patches (Kit.qrSvg, clipboard, window.ZTP_QR) so QR / Copy / Invite links come out as b14, not b13.
     - normal tag: at the very end of the page after b12 / b13 (everything else).
   1. MENUS: the scan-in panel (#s123tv, big TV QR) used to sit on top of the old HUD (Goalie Practice link, Watch AI vs AI, score, chips ...), so two menus stacked. While #s123tv is showing
      body gets class b14qr and every other body child (except the canvas, the playbar chip and the dev drawer) is visibility:hidden + non-interactive. A touch device without ?tv=1 goes straight to pad_v09141_b16.html.
   2. STICK / BASES (applied just before every gl.render): the proxy "lunge" stick+blade (a second stick shooting out beside the model's own stick) is hidden whenever the animated model is showing;
      the lunge / reach tilt (which tipped the whole player group, blob shadow and controller ring with it) is moved onto the model wrapper so shadow, ring and peg stay flat on the ice
      (knock-downs still tip as before); the blob shadow is centred under the skater (old peg-era 6 mm offset); wrapper y offset is 0 for standing skaters.
   3. SPOT: ?spot=1 or drawer. One SpotLight mounted over the rink centre that swings to the puck (follow lag), all other lights off except a low ambient floor (bar stays dark).
      Dials (also ?spotang= deg, spotpen=, spoti=, spotd=, spotlag= s, amb=, shq=0|512|1024|2048): angle 20, penumbra .6, intensity 1.7, distance 5, lag .25, ambient .10, shadows 512 touch / 1024 desktop.
   4. DRAWER: ?devlight=1 opens it, "Dev" chip toggles. FPS, frame ms, draw calls, triangles, Copy Preset (JSON + query string), goalie reaction / reach / slide speed multipliers (gkr, gkc, gks).
*/
(function (root) {
  'use strict';
  var D = root.document, T = root.THREE;
  var Q = String(location.search || '');
  var PAD = 'pad_v09141_b16.html', IDX = 'index_v09141_b16.html', PRAC = 'practice_v09141_b16.html';
  var cs = D && D.currentScript, phase = cs && cs.getAttribute('data-phase');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function fixUrl(u) {
    if (typeof u !== 'string') return u;
    return u.replace(/\/pad(?:_v\d+(?:_b\d+r?)?)?\.html/g, '/' + PAD).replace(/\/index(?:_v\d+(?:_b\d+r?)?)?\.html/g, '/' + IDX).replace(/\/practice(?:_v\d+(?:_b\d+r?)?)?\.html/g, '/' + PRAC);
  }
  root.__b14FixUrl = fixUrl;
  function base() { return location.href.replace(/[^\/]*([?#].*)?$/, ''); }
  function loc() { return /[?&]local=1/.test(Q) ? '&local=1' : ''; }

  // ============================================================ EARLY PHASE
  if (phase === 'early') {
    if (root.__b14early) return; root.__b14early = 1;
    var embedQR = null;
    try {   // non-configurable: b13 tries to define it again later, throws inside its own try/catch and leaves ours
      Object.defineProperty(root, 'ZTP_QR', { configurable: false, get: function () { if (embedQR) return fixUrl(embedQR); var h = root.Kit && root.Kit.lastHost; return h && h.code ? base() + PAD + '?room=' + h.code + loc() + '&g=hockey' : ''; }, set: function (v) { embedQR = v; } });
    } catch (e) {}
    try { if (root.Kit && Kit.qrSvg && !Kit.qrSvg._b13) { var oq = Kit.qrSvg; Kit.qrSvg = function (t) { return oq.call(this, fixUrl(t)); }; Kit.qrSvg._b13 = 1; Kit.qrSvg._b14 = 1; } } catch (e) {}
    try { var cb = navigator.clipboard; if (cb && cb.writeText && !cb.writeText._b13) { var ow = cb.writeText.bind(cb); cb.writeText = function (t) { return ow(fixUrl(t)); }; cb.writeText._b13 = 1; cb.writeText._b14 = 1; } } catch (e) {}
    return;
  }
  if (root.__b14) return; root.__b14 = 1;
  var LG = root.__b14Log = { qrHides: 0, tiltFixed: 0, proxyStickHidden: 0, wrapYFixed: 0, errs: [] };
  function err(w, e) { if (LG.errs.length < 8) LG.errs.push(w + ': ' + (e && e.message || e)); }

  // ============================================================ LINKS (b14 everywhere)
  function code() { return (root.BHT && BHT.host && BHT.host.code) || (root.BHP && BHP.pad && BHP.pad.room) || (root.BHP && BHP.room) || (/[?&](?:table|room)=([A-Za-z]+)/.exec(Q) || [])[1] || ''; }
  // late fallback if the early tag was not on the page (practice): same patches, harmless when already done
  try { if (root.Kit && Kit.qrSvg && !Kit.qrSvg._b14 && !Kit.qrSvg._b13) { var oq2 = Kit.qrSvg; Kit.qrSvg = function (t) { return oq2.call(this, fixUrl(t)); }; Kit.qrSvg._b14 = 1; } } catch (e) {}
  try { Object.defineProperty(root, 'ZTP_QR', { configurable: true, get: function () { var h = root.Kit && root.Kit.lastHost; return h && h.code ? base() + PAD + '?room=' + h.code + loc() + '&g=hockey' : ''; }, set: function () {} }); } catch (e) {}
  if (D) window.addEventListener('click', function (e) {   // window capture runs before b13's document capture handler
    var t = e.target && e.target.closest ? e.target : null; if (!t) return;
    var el = t.closest('#m141dev');
    if (el) {
      var lbl = D.getElementById('m141dlbl'), toPhone = lbl && /Display/i.test(lbl.textContent), c = code();
      e.stopImmediatePropagation(); e.preventDefault();
      if (toPhone) location.href = PAD + (c ? '?table=' + c + '&g=hockey' + loc() : (loc() ? '?' + loc().slice(1) : '')); else location.href = IDX + '?tv=1' + loc();
      return;
    }
    el = t.closest('#m141host9'); if (el) { e.stopImmediatePropagation(); e.preventDefault(); location.href = PAD + '?host=1&menu=0' + loc(); return; }
    el = t.closest('#gprac'); if (el) { e.stopImmediatePropagation(); e.preventDefault(); location.href = PRAC; return; }
    el = t.closest('button[data-a="phone"]'); if (el) { e.stopImmediatePropagation(); e.preventDefault(); location.href = PAD + '?cpu=1' + loc(); return; }
  }, true);
  function linkFix() {
    try {
      var gp = D.getElementById('gprac');
      if (gp) {
        if (!gp._b14) { gp._b14 = 1; var sa = Element.prototype.setAttribute; gp.setAttribute = function (k, v) { if (String(k).toLowerCase() === 'href') v = PRAC; return sa.call(this, k, v); }; }   // b13's own link timer would put b13 back
        if (gp.getAttribute('href') !== PRAC) Element.prototype.setAttribute.call(gp, 'href', PRAC);
      }
      var B = root.Bubble;
      if (B && !B._b14links) { B._b14links = 1; B._b13links = 1; B.MATCHURL = function (c) { return base() + PAD + '?table=' + encodeURIComponent(c) + '&g=hockey' + loc(); }; B.JOINURL = function (c) { return base() + PAD + '?table=' + encodeURIComponent(c) + '&g=hockey'; }; }
      else if (B && B._b14links && B.MATCHURL && B.MATCHURL('A').indexOf(PAD) < 0) { B.MATCHURL = function (c) { return base() + PAD + '?table=' + encodeURIComponent(c) + '&g=hockey' + loc(); }; B.JOINURL = function (c) { return base() + PAD + '?table=' + encodeURIComponent(c) + '&g=hockey'; }; }
      var as = D.querySelectorAll('a[href*="pad"],a[href*="index"],a[href*="practice"]');
      for (var i = 0; i < as.length; i++) { var h = as[i].getAttribute('href'), f = fixUrl('/' + h).slice(1); if (h && f !== h && /_v\d/.test(h)) as[i].setAttribute('href', f); }
    } catch (e) { err('links', e); }
  }
  if (D) setInterval(linkFix, 400);
  root.__b14Links = function () {
    var gp = D.getElementById('gprac'), pb = D.querySelector('script[src*="ztp-playbar"]'), z = root.ZTP_QR, zl = D.getElementById('zinvL');
    return { practice: gp && gp.getAttribute('href'), playbarScreen: pb && pb.dataset.screen, playbarPhone: pb && pb.dataset.phone, kitQR: z, matchUrl: root.Bubble && Bubble.MATCHURL && Bubble.MATCHURL('ABCD'),
      joinUrl: root.Bubble && Bubble.JOINURL && Bubble.JOINURL('ABCD'), invite: zl ? zl.textContent : '', qrFix: fixUrl(base() + 'pad_v09141_b13.html?table=X') };
  };

  // ============================================================ 1. no stacked menus
  (function () {
    if (!D) return;
    var st = D.createElement('style'); st.id = 'b14css';
    st.textContent = 'body.b14qr>*:not(#cv):not(#s123tv):not(#ztppb):not(#ztpNetPill):not(.b14keep):not(script):not(style):not(link){visibility:hidden!important;pointer-events:none!important}' +
      '@media (orientation:portrait){body #m141play{top:59%!important}body #m141actions{top:72.5%!important;max-width:60vw!important}}';
    (D.head || D.documentElement).appendChild(st);
    setInterval(function () {
      var p = D.getElementById('s123tv'), on = false;
      if (p && D.body) { var c = getComputedStyle(p); on = c.display !== 'none' && c.visibility !== 'hidden'; }
      if (D.body && D.body.classList.contains('b14qr') !== on) { D.body.classList.toggle('b14qr', on); if (on) LG.qrHides++; }
    }, 120);
  })();

  // ============================================================ settings (3 + 4)
  var isPad = /\/pad(?:_|\.|$)/i.test(location.pathname);
  var defSpotOn = isPad;
  var defAmb = isPad ? .63 : .10;
  // b16: phone top-down rink preset (Justin's tuned numbers); TV keeps the b15 defaults
  var DEF = isPad ? { ang: 15, pen: 1.0, inten: 1.1, lag: 0 } : { ang: 20, pen: .6, inten: 1.7, lag: .25 };
  var SKEY = isPad ? 'bh_b16_dev_pad' : 'bh_b16_dev_tv';
  var coarse = false; try { coarse = (root.matchMedia && matchMedia('(pointer:coarse)').matches) || Math.min(screen.width, screen.height) < 700; } catch (e) {}
  var saved = {}; try { saved = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (e) {}
  function pick(k, qk, d) { var v = qn(qk, null); if (v != null) return v; return saved[k] != null ? saved[k] : d; }
  var S = root.__b14S = {
    on: /[?&]spot=1/.test(Q) ? true : (/[?&]spot=0/.test(Q) ? false : (saved.on != null ? !!saved.on : defSpotOn)),
    ang: pick('ang', 'spotang', DEF.ang), pen: pick('pen', 'spotpen', DEF.pen), inten: pick('inten', 'spoti', DEF.inten), dist: pick('dist', 'spotd', 5), lag: pick('lag', 'spotlag', DEF.lag),
    amb: pick('amb', 'amb', defAmb), shq: pick('shq', 'shq', coarse ? 512 : 1024), gkr: pick('gkr', 'gkr', 1), gkc: pick('gkc', 'gkc', 1), gks: pick('gks', 'gks', 1)
  };
  function persist() { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) {} }

  // ---- goalie hooks (live B.GK): reaction delay /gkr, lateral coverage x gkc, slide speed x gks
  var GK0 = null;
  function gkApply() {
    var B = root.Bubble; if (!B || !B.GK) return;
    if (!GK0) GK0 = { react: B.GK.react, lat: B.GK.lat, pinch: B.GK.pinch };
    if (GK0.react > 0) B.GK.react = GK0.react / Math.max(.2, S.gkr);
    B.GK.lat = Math.max(.3, Math.min(1.5, GK0.lat * S.gkc)); B.GK.pinch = Math.max(.3, Math.min(1.5, GK0.pinch * S.gkc));
  }
  (function () {
    var B = root.Bubble, Sm = B && B.Sim && B.Sim.prototype; if (!Sm || !Sm.step || Sm._b14) return; Sm._b14 = 1;
    var oStep = Sm.step;
    Sm.step = function () {
      var g = B.GK, l0 = null, lt = null;
      try { if (g && S.gks !== 1) { l0 = g.latSpd; if (g.latSpdT) lt = g.latSpdT.slice(); if (l0 > 0) g.latSpd = l0 * S.gks; if (lt) for (var q = 0; q < lt.length; q++) g.latSpdT[q] = lt[q] * S.gks; } } catch (e) {}
      try { return oStep.apply(this, arguments); }
      finally { try { if (l0 != null) { g.latSpd = l0; if (lt) for (var q2 = 0; q2 < lt.length; q2++) g.latSpdT[q2] = lt[q2]; } } catch (e) {} }
    };
  })();
  gkApply();

  // ============================================================ 2 + 3 + 4: view hooks
  var met = { fps: 0, ms: 0, calls: 0, tris: 0, _n: 0, _t0: 0, _last: 0 };
  var spot = null, V = null, shOn = false, markT = 0, tmpP = T && new T.Vector3(), qy = T && new T.Quaternion(), qn2 = T && new T.Quaternion(), AY = T && new T.Vector3(0, 1, 0);

  function allMats(scene, fn) { scene.traverse(function (o) { var m = o.material; if (!m) return; (Array.isArray(m) ? m : [m]).forEach(function (x) { if (x && !x.isShaderMaterial) fn(x); }); }); }
  function setShadows(v) {
    var want = S.on && S.shq > 0, g = v.gl;
    if (spot) {
      if (want) {
        var n = S.shq | 0; if (!spot.castShadow || spot.shadow.mapSize.x !== n) { if (spot.shadow.map) { spot.shadow.map.dispose(); spot.shadow.map = null; } spot.shadow.mapSize.set(n, n); }
        spot.castShadow = true; spot.shadow.bias = -.0004; spot.shadow.normalBias = .002; spot.shadow.radius = 2; spot.shadow.camera.near = .4; spot.shadow.camera.far = Math.max(3, S.dist + 1);
      } else spot.castShadow = false;
    }
    if (want !== shOn) {
      shOn = want; g.shadowMap.enabled = want; if (want) g.shadowMap.type = T.PCFSoftShadowMap;
      if (want) markShadowFlags(v);
      allMats(v.scene, function (m) { m.needsUpdate = true; });
    } else if (want && (markT -= 1) <= 0) { markT = 90; markShadowFlags(v); }
  }
  function markShadowFlags(v) {
    try {
      for (var i = 0; i < v.pl.length; i++) v.pl[i].traverse(function (o) { if (o.isMesh) o.castShadow = true; });
      if (v.puck) v.puck.castShadow = true;
      if (!v._b14ice) { var best = null, bb = new T.Box3(), sz = new T.Vector3(); v.scene.traverse(function (o) { if (best || !o.isMesh || !o.material || !o.material.map || o.material.isShaderMaterial) return; bb.setFromObject(o); bb.getSize(sz); if (sz.x > 1.7 && sz.x < 2.4 && sz.y < .02 && sz.z > .8) best = o; }); v._b14ice = best; }
      if (v._b14ice) v._b14ice.receiveShadow = true;
    } catch (e) { err('shadowflags', e); }
  }
  function ensureSpot(v) {
    if (spot && spot.parent === v.scene) return;
    spot = new T.SpotLight(0xfff0dc, S.inten, S.dist, S.ang * Math.PI / 180, S.pen, 1.2); spot.name = 'b14_followspot';
    var cx = (root.Bubble && Bubble.GEO ? Bubble.GEO.L / 2 : 1);
    spot.position.set(cx, 2.2, .5); spot.target.position.set(cx, 0, .5); spot.visible = false; v.scene.add(spot); v.scene.add(spot.target);
  }
  function lightsPass(v, dt) {
    if (S.on) {
      ensureSpot(v); spot.visible = true;
      spot.intensity = S.inten; spot.distance = S.dist; spot.angle = Math.max(.05, Math.min(1.2, S.ang * Math.PI / 180)); spot.penumbra = S.pen;
      if (v.puck) { v.puck.getWorldPosition(tmpP); var k = S.lag <= 0 ? 1 : 1 - Math.exp(-(dt > 0 ? dt : .016) / Math.max(.005, S.lag));   /* b16: lag 0 = locked to the puck */ spot.target.position.lerp(tmpP, k); spot.target.updateMatrixWorld(); }
      v.scene.traverse(function (L) {
        if (!L.isLight || L === spot) return;
        if (!L._b14ov) { L._b14ov = 1; L._b14o = L.intensity; }
        L.intensity = L.isHemisphereLight ? S.amb : 0;
      });
      v._b14spotOn = true;
    } else if (v._b14spotOn) {
      v._b14spotOn = false; if (spot) spot.visible = false;
      v.scene.traverse(function (L) { if (L.isLight && L._b14ov) { L.intensity = L._b14o; L._b14ov = 0; } });
    }
    setShadows(v);
  }
  // 2. stick / bases
  function playersPass(v) {
    var st = v._b14st, T_ = T;
    for (var i = 0; i < v.pl.length; i++) {
      var p = v.pl[i], k = p && p.userData && p.userData.sk; if (!k || !k.m) continue;
      var down = st && ((st.kd && st.kd[i] > 0) || (st.dn && st.dn[i] > 0));
      var modelOn = k.m.visible && !k.pegged;
      if (modelOn) {   // proxy lunge stick + blade: the model has its own stick, the proxy one shot out beside it
        var ps = p.userData.stick, pb = p.userData.blade; if (ps && ps.visible) { ps.visible = false; LG.proxyStickHidden++; } if (pb) pb.visible = false;
      }
      var sh = p.userData._b14sh; if (sh === undefined) { sh = p.userData._b14sh = null; for (var c = 0; c < p.children.length; c++) if (p.children[c].geometry && p.children[c].geometry.type === 'CircleGeometry') { sh = p.children[c]; break; } }
      if (sh) { sh.position.x = 0; sh.position.z = 0; }
      if (!modelOn || down) { if (k.m._b14out && k.m.quaternion.equals(k.m._b14out)) k.m.quaternion.copy(k.m._b14base); continue; }
      var w = k.m, an = st && st.a ? st.a[i] : null, yaw;
      if (an != null) yaw = Math.atan2(-Math.cos(an), Math.sin(an)); else yaw = new T_.Euler().setFromQuaternion(p.quaternion, 'YXZ').y;
      qy.setFromAxisAngle(AY, yaw);
      var wb;
      if (w._b14out && w.quaternion.equals(w._b14out)) wb = w._b14base; else wb = w.quaternion.clone();
      if (Math.abs(p.quaternion.dot(qy)) > .99999) {   // no tilt this frame
        if (w._b14out) { w.quaternion.copy(wb); w._b14out = null; }
      } else {   // move the tilt from the whole group (base disc, shadow, ring) onto the model wrapper
        qn2.copy(qy).invert().multiply(p.quaternion).multiply(wb);
        w._b14base = wb; w.quaternion.copy(qn2); w._b14out = w.quaternion.clone();
        p.quaternion.copy(qy); LG.tiltFixed++;
      }
      if (w.position.y !== 0 && !(p.position.y > .0005)) { w.position.y = 0; LG.wrapYFixed++; }
      if (p.position.y < 0) p.position.y = 0;
    }
  }
  function prePass(v) {
    if (v._b14done === v._b14frame) return; v._b14done = v._b14frame;
    try { playersPass(v); } catch (e) { err('players', e); }
    try { lightsPass(v, v._b14dt); } catch (e) { err('lights', e); }
  }
  function clearPhoneReplay(v) {
    v.rep = null;
    v._gsRun = null;
    v._gsShow = null;
    v.wrArm = 0;
    v.wrQ = [];
    v.wrOn = false;
    v.reelOn = false;
    v.im = null;
    if (root.Bubble) root.Bubble.REPSLOW = 0;
    if (v.d) {
      var els = v.d.querySelectorAll('.b3rep,.b3bars,.b3ban,.b3flash,.b3ico,.b3gsico');
      for (var i = 0; i < els.length; i++) els[i].style.opacity = '0';
    }
    var C = v._gsCtl;
    if (C) {
      if (C.ov) C.ov.style.display = 'none';
      if (C.sk) { C.sk.style.opacity = '0'; C.sk.style.pointerEvents = 'none'; }
      C.ptr = {}; C.n = 0;
    }
    LG.phoneRepCleared = (LG.phoneRepCleared || 0) + 1;
  }

  function applyPhoneRpSeq() {
    var B = root.Bubble;
    if (isPad && B && B.RPSEQ) {
      B.RPSEQ.rp1spd = 1;
      B.RPSEQ.desc = 1.2;
      B.RPSEQ.rew = 0.6;
    }
  }
  applyPhoneRpSeq();

  function patchB15Proto(R3) {
    if (!R3 || !R3.prototype) return false;
    var P = R3.prototype;
    applyPhoneRpSeq();

    // Patch 3a: phone whistle replays off (only period-break messages reach original whRec)
    if (P.whRec && !P.whRec._b15wh) {
      var oWh = P.whRec;
      P.whRec = function (st) {
        if (this.phone) {
          var w = (st && st.wh) || 0;
          if (this.whN == null) { this.whN = w; this.whT = this.clock; return; }
          if (w === this.whN) return;
          var per = /^(END OF|OVERTIME|FINAL|TIED|SHOOTOUT)/.test((st && st.msg) || '') || !!(st && (st.ev === 'period' || st.ov >= 0));
          if (!per) { this.whN = w; this.whT = this.clock; return; }
        }
        return oWh.apply(this, arguments);
      };
      P.whRec._b15wh = 1;
    }

    // Patch 3b: phone goal replay = single 1x un-zoomed instant replay, then flyback
    if (P.advanceGoalSeq && !P.advanceGoalSeq._b15adv) {
      var oAdv = P.advanceGoalSeq;
      P.advanceGoalSeq = function (st, dt) {
        if (this.phone) applyPhoneRpSeq();
        var r = oAdv.apply(this, arguments);
        if (this.phone && this.rep && this.rep.goalSeq && (this.rep.phase === 'snap2' || this.rep.phase === 'slow' || this.rep.phase === 'aft')) {
          if (this.beginGoalFlyback) this.beginGoalFlyback();
        }
        return r;
      };
      P.advanceGoalSeq._b15adv = 1;
    }

    // Patch 6: casual goalie after a goal (view-level only, replays still show real save)
    if (P.gkPose && !P.gkPose._b15gk) {
      var oGk = P.gkPose;
      P.gkPose = function (st, dt) {
        var inReplayPhase = !!(this._gsRun && /^(rew|snap1|snap2|slow)$/.test(this._gsRun.phase));
        if (st && st.pg && st.msg === 'GOAL!' && !this.rep && !inReplayPhase) {
          var st2 = Object.assign({}, st);
          if (st.gm) {
            st2.gm = [
              st.gm[0] ? [0, st.gm[0][1], st.gm[0][2]] : [0, 0, 0],
              st.gm[1] ? [0, st.gm[1][1], st.gm[1][2]] : [0, 0, 0]
            ];
          }
          var b9 = root.BH994 && root.BH994.st;
          if (b9) {
            for (var gi in b9) {
              if (b9[gi]) { b9[gi].hit = null; b9[gi].lg = null; }
            }
          }
          LG.casualGk = (LG.casualGk || 0) + 1;
          return oGk.call(this, st2, dt);
        }
        return oGk.apply(this, arguments);
      };
      P.gkPose._b15gk = 1;
    }

    // Core b14 render hook (metrics, lightsPass, playersPass) - wrap once
    if (P.render && !P._b14) {
      P._b14 = 1;
      var oR = P.render;
      P.render = function (st, dt, opt) {
        var v = this; V = root.__b14view = v; v._b14st = st; v._b14dt = dt; v._b14frame = (v._b14frame || 0) + 1;
        var g = v.gl, now = performance.now();
        if (g && !g._b14) { g._b14 = 1; g.info.autoReset = false; var og = g.render; g.render = function (a, b) { if (a === v.scene) prePass(v); return og.call(g, a, b); }; }
        if (g) g.info.reset();
        var r = oR.apply(this, arguments);
        if (g) { met.calls = g.info.render.calls; met.tris = g.info.render.triangles; }
        if (met._last) { met._n++; if (now - met._t0 >= 500) { met.fps = met._n * 1000 / (now - met._t0); met.ms = (now - met._t0) / met._n; met._n = 0; met._t0 = now; } } else met._t0 = now;
        met._last = now; return r;
      };
    }

    // Patch 2 + 3d: outermost render wrapper for phone live-play replay guard & pzc=0
    if (P.render && !P.render._b15ren) {
      var oR15 = P.render;
      P.render = function (st, dt, opt) {
        var v = this;
        var live = !!(v.phone && st && !st.pg && !st.rp && !st.hlmode && st.ov < 0);
        if (live && (v.rep || v._gsRun || v._gsShow || v.wrArm || (v.wrQ && v.wrQ.length) || v.wrOn || v.reelOn || v.im || (root.Bubble && root.Bubble.REPSLOW))) {
          clearPhoneReplay(v);
        }
        if (v.phone && st && !v.rep && !v.im && !v.reelOn && !v._gsRun) {
          st.mo = null;
          v.pzc = 0;
        }
        var r = oR15.apply(this, arguments);
        if (live && (v.rep || v._gsRun || v._gsShow || v.wrArm || (v.wrQ && v.wrQ.length) || v.wrOn || v.reelOn || v.im || (root.Bubble && root.Bubble.REPSLOW))) {
          clearPhoneReplay(v);
        }
        if (v.phone && !v.rep && !v.im && !v.reelOn && !v._gsRun) {
          v.pzc = 0;
        }
        return r;
      };
      P.render._b15ren = 1;
    }

    return true;
  }

  patchB15Proto(root.Bubble3D);
  var pTicks = 0;
  var hi = setInterval(function () {
    patchB15Proto(root.Bubble3D);
    if (++pTicks >= 30) clearInterval(hi);
  }, 150);
  if (D) D.addEventListener('DOMContentLoaded', function () { patchB15Proto(root.Bubble3D); });
  root.addEventListener('load', function () { patchB15Proto(root.Bubble3D); });
  root.__b14 = { S: S, met: met, spot: function () { return spot; }, view: function () { return V; } };

  // ============================================================ 4. drawer
  function presetObj() {
    var q = '?spot=' + (S.on ? 1 : 0) + '&spotang=' + S.ang + '&spotpen=' + S.pen + '&spoti=' + S.inten + '&spotd=' + S.dist + '&spotlag=' + S.lag + '&amb=' + S.amb + '&shq=' + S.shq + '&gkr=' + S.gkr + '&gkc=' + S.gkc + '&gks=' + S.gks;
    return { build: 'v0.9.141 b16', followSpot: { on: S.on, angleDeg: S.ang, penumbra: S.pen, intensity: S.inten, distance: S.dist, followLagSec: S.lag, ambientFloor: S.amb, shadow: S.shq },
      goalie: { reactionX: S.gkr, reachX: S.gkc, slideSpeedX: S.gks }, device: { touch: coarse, dpr: root.devicePixelRatio, w: innerWidth, h: innerHeight }, perf: { fps: +met.fps.toFixed(1), frameMs: +met.ms.toFixed(1), drawCalls: met.calls, triangles: met.tris }, query: q };
  }
  function copyText(t, done) {
    function fb() { try { var ta = D.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;left:-999px;top:0'; D.body.appendChild(ta); ta.select(); var ok = D.execCommand('copy'); D.body.removeChild(ta); done(ok); } catch (e) { done(false); } }
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { done(true); }, fb); else fb(); } catch (e) { fb(); }
  }
  var SL = [
    ['ang', 'Cone angle (deg)', 6, 60, 1, 0], ['pen', 'Edge feather (penumbra)', 0, 1, .05, 2], ['inten', 'Intensity', 0, 6, .1, 1], ['dist', 'Falloff distance', 2, 10, .1, 1],
    ['lag', 'Puck-follow lag (s)', 0, 1.5, .01, 2], ['amb', 'Bar ambient floor', 0, .8, .01, 2],
    ['gkr', 'Goalie reaction speed x', .5, 3, .05, 2], ['gkc', 'Goalie coverage / reach x', .6, 1.4, .02, 2], ['gks', 'Goalie slide speed x', .6, 2, .05, 2]
  ];
  function buildDrawer() {
    if (!D.body || D.getElementById('b14dev')) return;
    var st = D.createElement('style');
    st.textContent = '#b14chip{position:fixed;left:6px;top:' + (/pad/.test(location.pathname) ? 'calc(env(safe-area-inset-top) + 84px)' : '56px') + ';z-index:2147483600;font:600 11px/1 system-ui,sans-serif;color:#cfe;background:rgba(10,16,30,.55);border:1px solid rgba(160,200,255,.35);border-radius:10px;padding:4px 7px;opacity:.5;cursor:pointer;visibility:visible!important;pointer-events:auto!important}#b14chip:hover,#b14chip.on{opacity:1}' +
      '#b14dev{position:fixed;left:6px;top:' + (/pad/.test(location.pathname) ? 'calc(env(safe-area-inset-top) + 108px)' : '82px') + ';z-index:2147483600;width:min(300px,88vw);max-height:calc(100vh - 130px);overflow:auto;background:rgba(8,12,24,.92);color:#e8f0ff;border:1px solid rgba(160,200,255,.4);border-radius:12px;padding:10px 12px;font:12px/1.35 system-ui,sans-serif;display:none;visibility:visible!important;pointer-events:auto!important;-webkit-overflow-scrolling:touch}' +
      '#b14dev h4{margin:8px 0 4px;font:700 11px system-ui;letter-spacing:.08em;text-transform:uppercase;color:#8fb8ff}#b14dev .r{display:flex;align-items:center;gap:6px;margin:3px 0}#b14dev .r label{flex:0 0 112px;font-size:11px}#b14dev .r input[type=range]{flex:1;min-width:0}#b14dev .r b{flex:0 0 40px;text-align:right;font-variant-numeric:tabular-nums}' +
      '#b14dev button{font:600 11px system-ui;color:#e8f0ff;background:#1c2a4a;border:1px solid #4a6aa8;border-radius:8px;padding:5px 8px;margin:2px 3px 2px 0;cursor:pointer}#b14dev button.on{background:#ffd24a;color:#111;border-color:#ffd24a}#b14met{font:11px ui-monospace,Menlo,monospace;color:#9fffc4;background:#06101e;border-radius:8px;padding:5px 7px;margin-bottom:4px;white-space:pre}';
    D.head.appendChild(st);
    var chip = D.createElement('div'); chip.id = 'b14chip'; chip.className = 'b14keep'; chip.textContent = '\u2699 Dev'; D.body.appendChild(chip);
    var dv = D.createElement('div'); dv.id = 'b14dev'; dv.className = 'b14keep';
    var h = '<div id="b14met">FPS -- | -- ms | calls -- | tris --</div><h4>Follow-spot lighting</h4><div class="r"><label>Follow-Spot mode</label><button id="b14on" data-v="1">ON</button><button id="b14off" data-v="0">OFF</button></div>';
    SL.forEach(function (s, i) { if (i === 6) h += '<h4>Goalie tuning (live)</h4>'; h += '<div class="r"><label>' + s[1] + '</label><input type="range" data-k="' + s[0] + '" min="' + s[2] + '" max="' + s[3] + '" step="' + s[4] + '"><b data-o="' + s[0] + '"></b></div>'; if (i === 5) h += '<div class="r"><label>Shadow quality</label><span id="b14shq"></span></div>'; });
    h += '<div style="margin-top:6px"><button id="b14copy">Copy Preset</button><button id="b14reset">Reset</button></div>';
    dv.innerHTML = h; D.body.appendChild(dv);
    var shq = dv.querySelector('#b14shq'); [0, 512, 1024, 2048].forEach(function (n) { var b = D.createElement('button'); b.textContent = n ? String(n) : 'Off'; b.setAttribute('data-sh', n); shq.appendChild(b); });
    function sync() {
      SL.forEach(function (s) { var inp = dv.querySelector('input[data-k=' + s[0] + ']'), o = dv.querySelector('b[data-o=' + s[0] + ']'); if (D.activeElement !== inp) inp.value = S[s[0]]; o.textContent = (+S[s[0]]).toFixed(s[5]); });
      dv.querySelector('#b14on').className = S.on ? 'on' : ''; dv.querySelector('#b14off').className = S.on ? '' : 'on';
      Array.prototype.forEach.call(shq.children, function (b) { b.className = (+b.getAttribute('data-sh') === S.shq) ? 'on' : ''; });
    }
    function change() { persist(); gkApply(); sync(); }
    dv.addEventListener('input', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-k'); if (!k) return; S[k] = parseFloat(e.target.value); change(); });
    dv.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b) return;
      if (b.id === 'b14on' || b.id === 'b14off') { S.on = b.id === 'b14on'; change(); }
      else if (b.hasAttribute('data-sh')) { S.shq = +b.getAttribute('data-sh'); change(); }
      else if (b.id === 'b14reset') { S.on = defSpotOn; S.ang = DEF.ang; S.pen = DEF.pen; S.inten = DEF.inten; S.dist = 5; S.lag = DEF.lag; S.amb = defAmb; S.shq = coarse ? 512 : 1024; S.gkr = 1; S.gkc = 1; S.gks = 1; change(); }
      else if (b.id === 'b14copy') { var txt = JSON.stringify(presetObj(), null, 2); copyText(txt, function (ok) { b.textContent = ok ? 'Copied!' : 'Copy failed'; root.__b14LastPreset = txt; setTimeout(function () { b.textContent = 'Copy Preset'; }, 1600); }); }
    });
    chip.addEventListener('click', function () { var open = dv.style.display !== 'block'; dv.style.display = open ? 'block' : 'none'; chip.className = 'b14keep' + (open ? ' on' : ''); if (open) sync(); });
    if (/[?&]devlight=1/.test(Q)) { dv.style.display = 'block'; chip.className = 'b14keep on'; }
    sync();
    var met_el = dv.querySelector('#b14met');
    setInterval(function () { if (dv.style.display === 'block') met_el.textContent = 'FPS ' + met.fps.toFixed(0) + ' | ' + met.ms.toFixed(1) + ' ms | calls ' + met.calls + ' | tris ' + met.tris + (S.on ? ' | spot ON' : ' | spot off'); }, 250);
  }
  // ============================================================ 5. phone Play connection guard (b15)
  if (isPad) {
    (function () {
      var bootAt = performance.now();
      var joiningRoom = /[?&](?:table|room)=[A-Za-z0-9]+/.test(Q) || !!root.ZTP_TABLE;
      function isPlayReady() {
        var el = performance.now() - bootAt;
        if (el >= 10000) return true;
        if (el < 2500) return false;
        if (joiningRoom) {
          var st = root.BHP && root.BHP.pad && root.BHP.pad.cl && root.BHP.pad.cl.status;
          return st === 'online';
        }
        return true;
      }
      root.__b15PlayReady = isPlayReady;
      function syncPlayBtn() {
        var btn = D.getElementById('m141play');
        if (!btn) return false;
        var ready = isPlayReady();
        if (!ready) {
          if (!btn.dataset.b15orig && btn.textContent && btn.textContent.indexOf('Connecting') < 0) btn.dataset.b15orig = btn.textContent;
          btn.textContent = 'Connecting\u2026';
          btn.style.opacity = '0.65';
          btn.setAttribute('aria-busy', 'true');
          btn.setAttribute('data-b15guard', '1');
          return false;
        } else {
          if (btn.getAttribute('data-b15guard') || btn.textContent === 'Connecting\u2026') {
            btn.textContent = btn.dataset.b15orig || 'Play';
            btn.style.opacity = '';
            btn.removeAttribute('aria-busy');
            btn.removeAttribute('data-b15guard');
          }
          return true;
        }
      }
      D.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('#m141play') : null;
        if (!btn) return;
        if (!isPlayReady()) {
          e.preventDefault();
          e.stopImmediatePropagation();
          e.stopPropagation();
          syncPlayBtn();
          LG.playBlocked = (LG.playBlocked || 0) + 1;
        }
      }, true);
      var gi = setInterval(function () {
        if (syncPlayBtn() && isPlayReady()) clearInterval(gi);
      }, 120);
      if (D.body) syncPlayBtn(); else D.addEventListener('DOMContentLoaded', syncPlayBtn);
    })();
  }

  if (D.body) buildDrawer(); else D.addEventListener('DOMContentLoaded', buildDrawer);
  setTimeout(buildDrawer, 1500);
})(window);
