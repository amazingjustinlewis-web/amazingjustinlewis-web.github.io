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
  function mk(view) {
    var T = root.THREE; if (!T || !view.G || view._cdFx) return; var g = new T.Group(); g.name = 'countdown_fx'; g.visible = false;
    var mat = function (c, o) { return new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: T.NormalBlending, side: T.DoubleSide }); };
    var rect = new T.Mesh(new T.PlaneGeometry(.14, .04), mat(0xffb400, 1)), halo = new T.Mesh(new T.PlaneGeometry(.3, .12), mat(0xff5a00, .6)), disc = new T.Mesh(new T.CircleGeometry(.035, 24), mat(0xffb400, 1)), ring = new T.Mesh(new T.RingGeometry(.045, .06, 28), mat(0xff5a00, .9));
    [rect, halo, disc, ring].forEach(function (m) { m.rotation.x = -Math.PI / 2; m.position.y = .006; g.add(m); }); halo.position.y = .0045; ring.position.y = .0045;
    view.G.add(g); view._cdFx = { g: g, rect: rect, halo: halo, disc: disc, ring: ring }; }
  P.render = function (st, dt, opt) {
    var r = oRender ? oRender.apply(this, arguments) : undefined;
    try { if (!ON || !st) return r; var rep = this.rep; mk(this); var F = this._cdFx, cd = (st.cd > 0 && !rep) ? st.cd : 0, Lh = B.L || 2;
      if (F) { if (cd > 0 && st.cdf) { var ctr = Math.abs(st.cdf[0] - .5) < .01 && Math.abs(st.cdf[1] - Lh / 2) < .01, on = lit(cd), pulse = .6 + .4 * Math.sin(cd * 40);
          F.g.visible = true; F.g.position.set(st.cdf[1], 0, st.cdf[0]); F.g.rotation.y = this.phone ? Math.PI / 2 : 0;   /* the phone's drawn slot runs across the screen */ F.rect.visible = ctr; F.halo.visible = ctr; F.disc.visible = !ctr; F.ring.visible = !ctr;
          F.rect.material.opacity = on ? .95 : 0; F.halo.material.opacity = on ? .45 * pulse : 0; F.disc.material.opacity = on ? .9 : 0; F.ring.material.opacity = on ? .6 * pulse : .12; }
        else F.g.visible = false; }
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
      try { if (ON && st && st.cd > 0 && st.cdf) { var m = this.w2s(st.cdf[0], st.cdf[1]), sc = this.s, Lh = B.L || 2, on = lit(st.cd), ctr = Math.abs(st.cdf[0] - .5) < .01 && Math.abs(st.cdf[1] - Lh / 2) < .01;
          c.save(); var gl = sc * (.09 + .02 * Math.sin(st.cd * 50));
          if (on) { var g = c.createRadialGradient(m[0], m[1], 0, m[0], m[1], gl * 1.6); g.addColorStop(0, 'rgba(255,230,140,.95)'); g.addColorStop(.35, 'rgba(255,150,30,.6)'); g.addColorStop(1, 'rgba(255,120,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(m[0], m[1], gl * 1.6, 0, 7); c.fill();
            c.shadowColor = '#ff8a1e'; c.shadowBlur = sc * .06; c.fillStyle = '#ffe08a'; if (ctr) { var sw = sc * .075 + 22, sh = sc * .022 + 18; c.fillRect(m[0] - sw / 2, m[1] - sh / 2, sw, sh); c.shadowBlur = 0; c.fillStyle = '#fffbe8'; c.fillRect(m[0] - sw / 2 + 5, m[1] - sh / 2 + 5, sw - 10, sh - 10); }
            else { c.beginPath(); c.arc(m[0], m[1], sc * .035, 0, 7); c.fill(); } }
          else { c.strokeStyle = '#ff8a1ecc'; c.lineWidth = 3; if (ctr) { var sw2 = sc * .075 + 22, sh2 = sc * .022 + 18; c.strokeRect(m[0] - sw2 / 2, m[1] - sh2 / 2, sw2, sh2); } else { c.beginPath(); c.arc(m[0], m[1], sc * .035, 0, 7); c.stroke(); } }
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
