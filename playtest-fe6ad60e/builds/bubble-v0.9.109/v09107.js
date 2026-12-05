/* v0.9.104 view overlay (load last). PUCK-DROP COUNTDOWN: after a whistle replay the sim runs a short countdown (st.cd 0..1, st.cdf = where the puck will pop).
   The centre puck-dispenser rectangle (or a ring at a faceoff dot) flashes: flash, flash, then a quick accelerating flicker with a small synthesized siren (WebAudio
   oscillators, no samples), then the puck pops. A pea-style whistle marks the start. Pop spin (st.srv[5]) gives the puck a visible spin. ?cdfx=0 turns the visuals + sound off. */
(function (root) {
  'use strict';
  var R = root.Bubble3D; if (!R || !R.prototype) return; var P = R.prototype, B = root.Bubble || {}, oRender = P.render;
  var Q = String(root.location && root.location.search || ''), ON = !/[?&]cdfx=0/.test(Q);
  var AC = null, S = { on: 0, fl: 0, sir: null, sirStop: 0 };
  function ac() { try { AC = AC || new (root.AudioContext || root.webkitAudioContext)(); if (AC.state === 'suspended' && AC.resume) AC.resume(); } catch (e) { AC = null; } return AC; }
  function tone(f0, f1, dur, gain, type, tremHz) { if (root.BH_MUTE) return null; var a = ac(); if (!a) return null; try { var t = a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.linearRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + .012); g.gain.setValueAtTime(gain, t + Math.max(.02, dur - .04)); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      if (tremHz) { var l = a.createOscillator(), lg = a.createGain(); l.frequency.value = tremHz; lg.gain.value = gain * .55; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t + dur + .02); }
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .03); return { o: o, g: g }; } catch (e) { return null; } }
  function whistleStart() { tone(2750, 2650, .22, .06, 'sine', 38); }
  function beep(f) { tone(f, f, .13, .07, 'square'); }
  function siren(T) {   // small two-sweep siren that ends with the pop
    if (root.BH_MUTE) return; var a = ac(); if (!a) return; try { var t = a.currentTime, o = a.createOscillator(), g = a.createGain(), n = 3, seg = T / n;
      o.type = 'triangle'; o.frequency.setValueAtTime(520, t); for (var i = 0; i < n; i++) { o.frequency.linearRampToValueAtTime(1500 - i * 60, t + seg * (i + .5)); o.frequency.linearRampToValueAtTime(520 + i * 40, t + seg * (i + 1)); }
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(.05, t + .03); g.gain.setValueAtTime(.05, t + T - .03); g.gain.linearRampToValueAtTime(0.0001, t + T);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + T + .03); S.sir = o; } catch (e) { } }
  function stopSiren() { try { if (S.sir) S.sir.stop(); } catch (e) { } S.sir = null; }
  // flash schedule on progress p (0..1): whistle 0-.1, flash .12-.24, flash .34-.46, accelerating flicker .58-1
  function lit(p) { if (p >= .12 && p < .24) return 1; if (p >= .34 && p < .46) return 1; if (p >= .58) { var u = (p - .58) / .42, ph = (u * 6 + u * u * 14); return (Math.floor(ph) % 2 === 0) ? 1 : 0; } return 0; }
  // v0.9.106 FLASH LOOK: the slot stays dark; only the thin raised BORDER around it flashes (bright amber) with a soft feathered additive-free glow on the ice around it
  // (one cached radial-gradient texture on a single plane, cheap). Thicker border + bigger glow on the phone so it still reads.
  var GLOWTEX = null;
  function glowTex(T) { if (GLOWTEX) return GLOWTEX; var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 6, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,170,40,.0)'); g.addColorStop(.22, 'rgba(255,170,40,.7)'); g.addColorStop(.5, 'rgba(255,130,20,.34)'); g.addColorStop(1, 'rgba(255,110,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); GLOWTEX = new T.CanvasTexture(c); return GLOWTEX; }
  function frameGeo(T, iw, ih, bt) { var ow = iw + 2 * bt, oh = ih + 2 * bt, sh = new T.Shape(); sh.moveTo(-ow / 2, -oh / 2); sh.lineTo(ow / 2, -oh / 2); sh.lineTo(ow / 2, oh / 2); sh.lineTo(-ow / 2, oh / 2); sh.lineTo(-ow / 2, -oh / 2);
    var h = new T.Path(); h.moveTo(-iw / 2, -ih / 2); h.lineTo(-iw / 2, ih / 2); h.lineTo(iw / 2, ih / 2); h.lineTo(iw / 2, -ih / 2); h.lineTo(-iw / 2, -ih / 2); sh.holes.push(h); return new T.ShapeGeometry(sh); }
  function mk(view) {
    var T = root.THREE; if (!T || !view.G || view._cdFx) return; var g = new T.Group(); g.name = 'countdown_fx'; g.visible = false; var ph = !!view.phone;
    var iw = ph ? .08 : .082, ih = ph ? .026 : .016, bt = ph ? .011 : .006;   // slot (hole) size + border thickness; along sim x on the phone, along the rink on the TV
    var nm = function (c, o) { return new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide }); };
    var frame = new T.Mesh(frameGeo(T, iw, ih, bt), nm(0xffc23a, 1)), glow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: glowTex(T), transparent: true, opacity: 1, depthWrite: false, side: T.DoubleSide })),
      hole = new T.Mesh(new T.PlaneGeometry(iw, ih), nm(0x05070c, .96)), disc = new T.Mesh(new T.CircleGeometry(.03, 24), nm(0xffb400, 1)), ring = new T.Mesh(new T.RingGeometry(.04, .052, 28), nm(0xff6a00, .95));
    glow.scale.set(ph ? .3 : .2, ph ? .16 : .1, 1); [frame, glow, hole, disc, ring].forEach(function (m) { m.rotation.x = -Math.PI / 2; }); [frame, glow, hole].forEach(function (m) { g.add(m); }); var gd = new T.Group(); gd.name = 'countdown_dot'; gd.visible = false; gd.add(disc); gd.add(ring);   // v0.9.107: the slot (centre) flashes its border; the DOT keeps the round glow
    glow.position.y = .0042; frame.position.y = .0062; hole.position.y = .0058; disc.position.y = .006; ring.position.y = .0045;
    view.G.add(g); view.G.add(gd); view._cdFx = { g: g, gd: gd, frame: frame, glow: glow, hole: hole, disc: disc, ring: ring }; }
  P.render = function (st, dt, opt) {
    var r = oRender ? oRender.apply(this, arguments) : undefined;
    try { if (!ON || !st) return r; var rep = this.rep; mk(this); var F = this._cdFx, cd = (st.cd > 0 && !rep) ? st.cd : 0, Lh = B.L || 2;
      if (F) { if (cd > 0 && st.cdf) { var ctr = Math.abs(st.cdf[0] - .5) < .01 && Math.abs(st.cdf[1] - Lh / 2) < .01, on = lit(cd), pulse = .75 + .25 * Math.sin(cd * 40);
          F.g.visible = true; F.g.position.set(Lh / 2, 0, .5); F.g.rotation.y = this.phone ? Math.PI / 2 : 0; F.gd.visible = !ctr; F.gd.position.set(st.cdf[1], 0, st.cdf[0]);
          F.frame.visible = true; F.glow.visible = true; F.hole.visible = true; F.disc.visible = !ctr; F.ring.visible = !ctr;
          F.frame.material.opacity = on ? 1 : 0; F.glow.material.opacity = on ? pulse : 0; F.hole.material.opacity = on ? .96 : 0; F.disc.material.opacity = on ? 1 : 0; F.ring.material.opacity = on ? .95 * pulse : .15; }
        else { F.g.visible = false; F.gd.visible = false; } }
      // sounds (edge-triggered off the progress value)
      if (cd > 0) { if (!S.on) { S.on = 1; S.fl = 0; whistleStart(); }
        if (S.fl < 1 && cd >= .12) { S.fl = 1; beep(880); } if (S.fl < 2 && cd >= .34) { S.fl = 2; beep(1040); }
        if (S.fl < 3 && cd >= .58) { S.fl = 3; siren(Math.max(.3, (1 - cd) * (st.cdl || 1.5))); } }
      else if (S.on) { S.on = 0; S.fl = 0; stopSiren(); }
      // pop spin
      if (st.srv && this._cdSrv != null && st.srv[0] !== this._cdSrv && st.srv[5]) { var T0 = this._tumble; if (T0 && T0.w) { T0.w[1] += st.srv[5] * .6; T0.edge = 0; } }
      if (st.srv) this._cdSrv = st.srv[0];
    } catch (e) { if (!root.BH104err) { root.BH104err = 1; try { console.error('[v09104 view]', e); } catch (e2) { } } }
    return r; };
  // 2D top-down table (the phone's live view): same flash on the drawn serve slot / faceoff dot
  var V0 = root.BubbleView; if (V0 && V0.prototype && V0.prototype.draw && !V0.prototype._cd104) { V0.prototype._cd104 = 1; var oD = V0.prototype.draw;
    V0.prototype.draw = function (c, st, o) { var r = oD.apply(this, arguments);
      try { if (ON && st && st.cd > 0 && st.cdf) { var sc = this.s, Lh = B.L || 2, on = lit(st.cd), ctr = Math.abs(st.cdf[0] - .5) < .01 && Math.abs(st.cdf[1] - Lh / 2) < .01, m = this.w2s(.5, Lh / 2), md = this.w2s(st.cdf[0], st.cdf[1]);
          c.save(); var gl = sc * (.1 + .015 * Math.sin(st.cd * 50)), sw = sc * .075, sh = sc * .022, bw = Math.max(5, sc * .014);
          if (on) { var g = c.createRadialGradient(m[0], m[1], 0, m[0], m[1], gl * 1.5); g.addColorStop(0, 'rgba(255,170,40,0)'); g.addColorStop(.3, 'rgba(255,170,40,.65)'); g.addColorStop(.6, 'rgba(255,130,20,.3)'); g.addColorStop(1, 'rgba(255,110,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(m[0], m[1], gl * 1.5, 0, 7); c.fill();
            c.shadowColor = '#ff8a1e'; c.shadowBlur = sc * .04; c.fillStyle = '#ffc23a'; c.fillRect(m[0] - sw / 2 - bw, m[1] - sh / 2 - bw, sw + 2 * bw, sh + 2 * bw); c.shadowBlur = 0; c.fillStyle = '#05070c'; c.fillRect(m[0] - sw / 2, m[1] - sh / 2, sw, sh);
            if (!ctr) { c.shadowColor = '#ff8a1e'; c.shadowBlur = sc * .04; c.fillStyle = '#ffb400'; c.beginPath(); c.arc(md[0], md[1], sc * .03, 0, 7); c.fill(); } }
          else { c.strokeStyle = '#ff8a1ecc'; c.lineWidth = 3; c.strokeRect(m[0] - sw / 2 - bw / 2, m[1] - sh / 2 - bw / 2, sw + bw, sh + bw); if (!ctr) { c.beginPath(); c.arc(md[0], md[1], sc * .03, 0, 7); c.stroke(); } }
          c.restore(); } } catch (e) { }
      return r; }; }
})(window);

/* v0.9.105 view: GEAR FIX. A helmet that pops off stays on the ice as a loose prop and the player stays bareheaded (through whistles, faceoffs and replays) until the game restarts
   (match clock jumps up). The old 'helmet flies back onto the head' respawn is removed, which also removes the duplicate (helmet on the head AND on the ice). A stick that goes flying
   pops back into his hands after ?stickback seconds (default 1.5). */
(function (root) {
  'use strict';
  var R = root.Bubble3D; if (!R || !R.prototype || !R.prototype.helmStep || R.prototype._gear105) return; R.prototype._gear105 = 1;
  var Q = String(root.location && root.location.search || ''), m = /[?&]stickback=([\d.]+)/.exec(Q), SB = m ? parseFloat(m[1]) : 1.5; root.BH105 = root.BH105 || {}; root.BH105.gear = { stickback: SB };
  var oH = R.prototype.helmStep;
  function clearAll(view) { var H = view.hlm; if (!H) return; for (var i in H.o) { var O = H.o[i], p = view.pl[i], k = p && p.userData.sk, hp = k && view.helmParts && view.helmParts(k);
      try { if (O.h) { view.G.remove(O.h.g); O.h.dead = 1; } if (O.s) { view.G.remove(O.s.g); O.s.dead = 1; } if (hp) hp.h.forEach(function (o) { o.visible = true; }); } catch (e) { } } H.o = {}; H.d = {}; }
  R.prototype.helmStep = function (st, dt) {
    var H = this.hlm, G = root.BH105.gear;
    if (st && st.tm != null && this._tm105 != null && st.tm > this._tm105 + 5 && H) clearAll(this);   // new game / new period: gear back on
    if (st && st.tm != null) this._tm105 = st.tm; H = this.hlm;
    if (H && H.o) for (var i in H.o) { var O = H.o[i]; if (O && O.ph === 'held') { O.t = 0; if (O.s && !O.sb && dt > 0) { O.sT = (O.sT || 0) + dt; if (O.sT >= G.stickback) { O.sb = 1; try { this.G.remove(O.s.g); } catch (e) { } O.s.dead = 1; } } } }
    var r = oH.apply(this, arguments); H = this.hlm;
    if (H && H.o) for (var j in H.o) { var Q2 = H.o[j]; if (!Q2) continue; if (Q2.ph === 'off' || Q2.ph === 'back') { Q2.ph = 'held'; Q2.t = 0; Q2.bt = 0; if (Q2.h) Q2.h.fly = 0; }
      if (Q2.ph === 'held' && Q2.sb) { var pk = this.pl[j], kk = pk && pk.userData.sk; if (kk && kk.sticks) kk.sticks.forEach(function (o) { o.visible = true; if (o.material) { o.material.transparent = false; o.material.opacity = 1; } }); } }
    return r; };
})(window);

/* v0.9.106 PUCK FOCUS EXPERIMENT (dev only, default OFF). A soft vignette centred on the puck's screen position (smoothed): DARKEN = radial-gradient overlay (cheap),
   BLUR = backdrop-filter blur masked by the same radial gradient (edges slightly out of focus; light, one extra compositor pass, auto-falls back to darken-only when FPS drops).
   Dials: ?pfdark=0/1 ?pfblur=0/1 ?pfsize=wide|med|close ?pfstr=0..1 (default .5) ?pfauto=0 (disable the FPS fallback). Toggle: the round focus button on the dev game / pad / practice room. */
(function (root) {
  'use strict';
  var R = root.Bubble3D; if (!R || !R.prototype || R.prototype._pf106) return; R.prototype._pf106 = 1; var P = R.prototype, oRender = P.render;
  var Q = String(root.location && root.location.search || '');
  function qs(k, d) { var m = new RegExp('[?&]' + k + '=([^&]*)').exec(Q); return m ? decodeURIComponent(m[1]) : d; }
  var saved = {}; try { saved = JSON.parse(root.localStorage.getItem('bhpf106') || '{}') || {}; } catch (e) { }
  var PF = { dark: +qs('pfdark', saved.dark != null ? saved.dark : 0) ? 1 : 0, blur: +qs('pfblur', saved.blur != null ? saved.blur : 0) ? 1 : 0, size: qs('pfsize', saved.size || 'med'), str: +qs('pfstr', saved.str != null ? saved.str : .5), auto: !/[?&]pfauto=0/.test(Q), blurOff: 0, fps: 60 };
  var SZ = { wide: [.62, 1.35], med: [.4, .98], close: [.22, .62] };
  var API = root.BH106 = { pf: PF, save: function () { try { root.localStorage.setItem('bhpf106', JSON.stringify({ dark: PF.dark, blur: PF.blur, size: PF.size, str: PF.str })); } catch (e) { } }, sync: function () { } };
  var dD = null, dB = null, btn = null, pan = null, pos = null, cam = null, v3 = null, last = 0, fa = [], bad = 0;
  function mk() { if (dD || !document.body) return;
    var css = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;display:none;';
    dB = document.createElement('div'); dB.id = 'pfB'; dB.style.cssText = css + 'z-index:3;'; dD = document.createElement('div'); dD.id = 'pfD'; dD.style.cssText = css + 'z-index:4;'; document.body.appendChild(dB); document.body.appendChild(dD);
    btn = document.createElement('div'); btn.id = 'pfBtn'; btn.textContent = '\u25CE'; btn.title = 'Puck focus (experiment)';
    btn.style.cssText = 'position:fixed;left:6px;top:46%;z-index:60;width:34px;height:34px;border-radius:50%;background:#0b1530cc;color:#ffd24a;border:1.5px solid #ffd24a99;font:700 20px/31px system-ui,sans-serif;text-align:center;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;opacity:.85';
    pan = document.createElement('div'); pan.id = 'pfPan'; pan.style.cssText = 'position:fixed;left:46px;top:40%;z-index:61;display:none;background:#0b1530ee;color:#fff;border:1px solid #ffd24a88;border-radius:12px;padding:10px 12px;font:600 13px system-ui,sans-serif;min-width:170px';
    pan.innerHTML = '<div style="color:#ffd24a;margin-bottom:6px">Puck focus (experiment)</div><label style="display:block;margin:4px 0"><input type="checkbox" id="pfcD"> Darken edges</label><label style="display:block;margin:4px 0"><input type="checkbox" id="pfcB"> Blur edges <span id="pfnote" style="color:#ff9a6a"></span></label>' +
      '<div style="margin:6px 0">Feather: <select id="pfsz"><option value="wide">Wide</option><option value="med">Medium</option><option value="close">Close</option></select></div><div>Strength <input type="range" id="pfst" min="0.1" max="1" step="0.05" style="width:110px;vertical-align:middle"></div>';
    document.body.appendChild(btn); document.body.appendChild(pan);
    var $ = function (i) { return document.getElementById(i); };
    function ui() { $('pfcD').checked = !!PF.dark; $('pfcB').checked = !!PF.blur; $('pfsz').value = PF.size; $('pfst').value = PF.str; $('pfnote').textContent = PF.blurOff ? '(auto-off: low FPS)' : ''; }
    API.sync = ui; ui();
    btn.addEventListener('pointerdown', function (e) { e.stopPropagation(); pan.style.display = pan.style.display === 'none' ? 'block' : 'none'; ui(); }, true); pan.addEventListener('pointerdown', function (e) { e.stopPropagation(); }, true);
    $('pfcD').onchange = function () { PF.dark = this.checked ? 1 : 0; API.save(); }; $('pfcB').onchange = function () { PF.blur = this.checked ? 1 : 0; PF.blurOff = 0; bad = 0; API.save(); ui(); };
    $('pfsz').onchange = function () { PF.size = this.value; API.save(); }; $('pfst').oninput = function () { PF.str = +this.value; API.save(); }; }
  function hook(view) { if (view._pfGl || !view.gl) return; view._pfGl = 1; var g = view.gl, o = g.render; g.render = function (sc, c) { if (c && c.isCamera && sc === view.scene) cam = c; return o.apply(this, arguments); }; }
  P.render = function (st, dt, opt) {
    var r = oRender ? oRender.apply(this, arguments) : undefined;
    try { mk(); hook(this); var now = performance.now(); if (last) { var d = now - last; if (d > 0 && d < 500) { fa.push(d); if (fa.length >= 60) { var s = 0; fa.forEach(function (x) { s += x; }); PF.fps = Math.round(1000 / (s / fa.length)); fa = [];
              if (PF.blur && PF.auto && !PF.blurOff) { if (PF.fps < 24) { if (++bad >= 3) { PF.blurOff = 1; API.sync(); } } else bad = 0; } } } } last = now;
      var on = PF.dark || (PF.blur && !PF.blurOff); if (!dD) return r; if (!on) { dD.style.display = 'none'; dB.style.display = 'none'; return r; }
      var W = root.innerWidth, H = root.innerHeight, tx = pos ? pos[0] : W / 2, ty = pos ? pos[1] : H / 2;
      if (cam && this.puck && root.THREE) { v3 = v3 || new root.THREE.Vector3(); this.puck.getWorldPosition(v3); v3.project(cam); if (isFinite(v3.x) && isFinite(v3.y) && v3.z < 1) { var rc = this.cv && this.cv.getBoundingClientRect ? this.cv.getBoundingClientRect() : { left: 0, top: 0, width: W, height: H }; tx = rc.left + (v3.x * .5 + .5) * rc.width; ty = rc.top + (-v3.y * .5 + .5) * rc.height; } }
      var k = 1 - Math.exp(-(dt > 0 && dt < .25 ? dt : .016) * 7); pos = pos ? [pos[0] + (tx - pos[0]) * k, pos[1] + (ty - pos[1]) * k] : [tx, ty];
      var sz = SZ[PF.size] || SZ.med, u = Math.min(W, H), r1 = Math.round(sz[0] * u), r2 = Math.round(sz[1] * u), cx = Math.round(pos[0]), cy = Math.round(pos[1]), key = [PF.dark, PF.blur && !PF.blurOff ? 1 : 0, cx, cy, r1, r2, PF.str].join();
      if (key !== this._pfKey) { this._pfKey = key;
        if (PF.dark) { dD.style.display = 'block'; dD.style.background = 'radial-gradient(circle at ' + cx + 'px ' + cy + 'px, rgba(0,0,0,0) ' + r1 + 'px, rgba(0,0,0,' + (PF.str * .7).toFixed(2) + ') ' + r2 + 'px)'; } else dD.style.display = 'none';
        if (PF.blur && !PF.blurOff) { var m = 'radial-gradient(circle at ' + cx + 'px ' + cy + 'px, transparent ' + r1 + 'px, #000 ' + r2 + 'px)', bl = 'blur(' + (PF.str * 12).toFixed(1) + 'px)'; dB.style.display = 'block'; dB.style.backdropFilter = bl; dB.style.webkitBackdropFilter = bl; dB.style.webkitMaskImage = m; dB.style.maskImage = m; } else dB.style.display = 'none'; } }
    catch (e) { if (!root.BH106err) { root.BH106err = 1; try { console.error('[v09106 focus]', e); } catch (e2) { } } }
    return r; };
})(window);

/* v0.9.106: any key press during the whistle replay skips it (TV keyboard). Taps are handled in the sim (input0). */
(function (root) { root.addEventListener('keydown', function (e) { if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Shift') return; var H = root.BHT || root.BHP, s = H && H.sim; if (s && s.pg && s.pause > 1.1) s.input0 ? s.input0(0, { t: 'skip' }, 0) : 0; }, true); })(window);

/* v0.9.107 view:
   - REPLAY CAMERA: the last ~3 s (?reptail) of the whistle replay plays from a MEDIUM-WIDE side angle (60%) or, varied, a cinematic angle (low dolly / behind-the-net / slow orbit). ?repcam=0 = old.
   - HIGHLIGHT CANDIDATES for the period montage: sim snap.hk ('netkiss' = puck partly in the net then out, 'flurry' = 3+ quick saves) join the big hits / post / bar / knockdown events.
   - SHOTS ON GOAL: the sim's own touch/angle/radius counter (sim.sog7) replaces the old save-based count in snap.zs.sog (live stats + end-of-game table read it).
   - NET TAPER: the popped-off net's visible back edges get a slight rolled fillet matching the collision chamfer (top/back + bottom/back). */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, T = root.THREE; if (!R3 || !B || !T || R3.prototype._v107) return; R3.prototype._v107 = 1;
  var Q = String(root.location && root.location.search || ''), qn = function (k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }, L = B.L || 2;
  var CAM = B.REPCAM = { on: !/[?&]repcam=0/.test(Q), tail: qn('reptail', 3), log: [] };
  var oClip = R3.prototype.clipRep;
  R3.prototype.clipRep = function (c) {
    var rep = oClip.apply(this, arguments);
    try { if (CAM.on && c && c.k === 'wstop' && rep && rep.segs && rep.segs.length === 1) { var sg = rep.segs[0], rate = sg[2], a = sg[0], b = sg[1], tail = Math.min(CAM.tail * rate, (b - a) * .62);
        if (tail > .3) { var r = Math.random(), k = r < .6 ? 'mw' : r < .73 ? 'cine1' : r < .87 ? 'cine2' : 'cine3'; rep.segs = [[a, b - tail, rate, sg[3]], [b - tail, b, rate, k]]; rep.tailKind = k; CAM.log.push(k); if (CAM.log.length > 200) CAM.log.shift(); } } } catch (e) { }
    return rep; };
  var oShot = R3.prototype.shot;
  R3.prototype.shot = function (kind, fr, Rp, dt, cut) {
    if (kind !== 'mw' && kind !== 'cine1' && kind !== 'cine2' && kind !== 'cine3') return oShot.apply(this, arguments);
    var cam = this.persp, G = this.G, P = function (x, y, h) { return G.localToWorld(new T.Vector3(y, h || 0, x)); }, px = fr.p[0], py = fr.p[1], dir = Rp.dir || 1, side = Rp.mwS != null ? Rp.mwS : (Rp.mwS = px < .5 ? 1 : -1), want, look, fov = 56;
    if (kind === 'mw') { want = P(side > 0 ? 1.34 : -.34, py - dir * .12, .24); look = P(.5 + (px - .5) * .55, py + dir * .04, .02); fov = 54; }
    else if (kind === 'cine1') { want = P(px + side * .28, py - dir * .26, .05); look = P(px, py + dir * .05, .012); fov = 44; }
    else if (kind === 'cine2') { want = P(.5 + (px - .5) * .3, (Rp.gy || py) + dir * .3, .17); look = P(px, py, .015); fov = 50; }
    else { Rp.mwT0 = Rp.mwT0 || root.performance.now(); var th = (root.performance.now() - Rp.mwT0) / 1000 * .45 + (side > 0 ? 0 : Math.PI); want = P(px + Math.cos(th) * .34, py + Math.sin(th) * .34, .15); look = P(px, py, .02); fov = 52; }
    if (cut || !Rp.cs) { Rp.cs = { p: want.clone() }; Rp.ls = { p: look.clone() }; Rp.mwT0 = null; } else { var k1 = 1 - Math.exp(-dt * (kind === 'cine3' ? 6 : 3)), k2 = 1 - Math.exp(-dt * 6); Rp.cs.p.lerp(want, k1); Rp.ls.p.lerp(look, k2); }
    cam.position.copy(Rp.cs.p); cam.up.set(0, 1, 0); cam.lookAt(Rp.ls.p); cam.fov = fov; cam.updateProjectionMatrix(); };
  if (R3.HLK) { if (!R3.HLK.netkiss) R3.HLK.netkiss = [5, 'SO CLOSE']; if (!R3.HLK.flurry) R3.HLK.flurry = [6.5, 'SAVE FLURRY']; }
  var oEv = R3.prototype.hlEv;
  if (oEv) R3.prototype.hlEv = function (st) { var e = oEv.apply(this, arguments) || []; try { if (st && st.hk && this._hk7 !== st.hk[0]) { if (this._hk7 != null) e.push([st.hk[1], (st.p || [.5, L / 2]).slice()]); this._hk7 = st.hk[0]; } } catch (er) { } return e; };
  // shots on goal from the sim
  var S = B.Sim && B.Sim.prototype; if (S && !S._sog107) { S._sog107 = 1; var oSn = S.snap; S.snap = function () { var s = oSn.apply(this, arguments); try { if (s && s.zs && this.sog7 && B.SOG && B.SOG.on) s.zs.sog = this.sog7.slice(); } catch (e) { } return s; }; }
  // net taper
  var oRen = R3.prototype.render;
  function taper(view) {
    (view.nets || []).forEach(function (n) { var up = n.userData && n.userData.up; if (!up || up.userData.t107) return; up.userData.t107 = 1;
      var GW = (B.GEO && B.GEO.GW) || .12, N = B.NETS || {}, BX = B.BOX || {}, hh = N.h || BX.NH || .045, ND = BX.ND || .07, bv = Math.min(.016, hh * .18), r = Math.max(.003, bv * .42), ss = ND * .5;
      var amber = new T.MeshPhongMaterial({ color: 0xe0a93a, specular: 0x666666, shininess: 40 }), grey = new T.MeshPhongMaterial({ color: 0x7a8088, specular: 0x222222, shininess: 12 });
      [[ND - ss, hh - r * .4, amber, r * .8], [ND - r * .3, hh - ss, amber, r * .8], [ND - r * .45, r * .9, grey, r]].forEach(function (q) { var m = new T.Mesh(new T.CylinderGeometry(q[3], q[3], GW * 2, 8, 1), q[2]); m.rotation.x = Math.PI / 2; m.position.set(q[0], q[1], 0); m.name = 'goal_taper'; up.add(m); }); }); }
  R3.prototype.render = function (st, dt, opt) { var r = oRen.apply(this, arguments); try { taper(this); } catch (e) { } return r; };
})(window);
