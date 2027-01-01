/* v0.9.188: punch-KO swan dive (?fkoanim=0) and fight intro (?fintro=0). */
(function (root) {
  'use strict';
  var Q = String(root.location ? root.location.search : '');
  var KOANIM = !/[?&]fkoanim=0(?:&|#|$)/.test(Q) && !/[?&]fko=0(?:&|#|$)/.test(Q);
  var INTRO = !/[?&]fintro=0(?:&|#|$)/.test(Q);
  var API = root.BHFIGHT181;
  if (!API) return;
  var clips = {}, log = API.log || [];
  function load(n, url) {
    if (!(root.THREE && THREE.GLTFLoader)) return;
    new THREE.GLTFLoader().load(url, function (g) {
      if (!g.animations.length) return;
      clips[n] = new THREE.AnimationClip('f188_' + n, -1, [].concat.apply([], g.animations.map(function (a) { return a.tracks; })));
      log.push('loaded ' + n);
    }, null, function () { log.push('missing ' + url); });
  }
  load('koL', 'anim/v05/HP_knocked_out_L_v01.glb');
  load('fightStart', 'anim/v05/HP_fight_start_v01.glb');

  function sk(view, i) { var p = view.pl && view.pl[i]; return p && p.userData.sk; }
  function playClip(k, n, opt) {
    if (!k || !k.mix || !clips[n]) return null;
    k.f188 = k.f188 || {};
    var a = k.f188[n] || (k.f188[n] = k.mix.clipAction(clips[n]));
    if (k.f179cur && k.f179cur !== a) k.f179cur.stop();
    if (k._blend184) k._blend184 = null;
    a.reset();
    a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
    a.timeScale = (opt && opt.rate) || 1;
    a.setEffectiveWeight(1); a.enabled = true;
    a.play();
    k.f179cur = a; k.f179role = n; k.f179hold = true; k.f181next = null; k.mix._f179k = k;
    return a;
  }
  function mirror(k, on) {
    if (!k || !k.m || !k.m.children || !k.m.children[0]) return;
    var c = k.m.children[0];
    if (k._f181bx == null) k._f181bx = Math.abs(c.scale.x) || 1;
    c.scale.x = on ? -k._f181bx : k._f181bx;
  }

  var tries = 0, iv = setInterval(function () {
    tries++;
    var R3 = root.Bubble3D;
    if (R3 && R3.prototype && R3.prototype.fightPlace && R3.prototype.headlock186) { clearInterval(iv); install(R3.prototype); }
    else if (tries > 300) clearInterval(iv);
  }, 50);

  function install(P) {
    if (P._f188x) return; P._f188x = 1;

    // ---------- KO swan dive ----------
    var koState = null;
    function koTick(view, st, dt) {
      if (!KOANIM) return;
      var F = st && st.ft;
      if (!F || !F.v181) { koState = null; return; }
      var punchKO = F.ph === 'end' && F.why === 'ko' && F.w >= 0 && !F.headKO;
      if (!punchKO) { if (F.ph !== 'end') { if (koState) { mirror(sk(view, koState.i), false); } koState = null; } return; }
      var ls = 1 - F.w, i = [F.a, F.b][ls], k = sk(view, i), p = view.pl[i];
      if (!k || !p) return;
      if (!koState || koState.id !== F.id) {
        // hit from the victim's left -> clip as animated; from the right -> mirrored.
        var fromRight = F.res === 'hitH';
        koState = { id: F.id, i: i, mirror: fromRight, started: false, slide: null, t: 0 };
      }
      if (!koState.started) {
        if (!clips.koL) return;
        playClip(k, 'koL', { rate: 1 });
        mirror(k, koState.mirror);
        koState.started = true;
        // direction away from the winner
        var w = view.pl[[F.a, F.b][F.w]];
        var dx = p.position.z - (w ? w.position.z : p.position.z), dy = p.position.x - (w ? w.position.x : p.position.x);
        var L = Math.hypot(dx, dy) || 1;
        koState.dir = [dx / L, dy / L];
      }
      k.f179hold = true; k.f181next = null;
      var a = k.f188 && k.f188.koL;
      if (a && koState.started && !koState.slide && a.time >= a.getClip().duration - 0.02) {
        a.paused = true;
        koState.slide = { t: 0, v: 0.045 };   // carry the clip's slide on, decaying ~1.2 s
      }
      if (koState.slide) {
        var S = koState.slide;
        S.t += dt;
        var v = S.v * Math.exp(-S.t / 0.4);
        p.position.z += koState.dir[0] * v * dt;
        p.position.x += koState.dir[1] * v * dt;
        a && (a.paused = true);
      }
    }
    // Keep the KO clip authoritative over the in-place ragdoll for punch KOs.
    function suppressRag(view, st) {
      if (!KOANIM || !koState || !koState.started) return;
      var R = root.Bubble && root.Bubble.RAG135;
      if (R && R.active && R.active[koState.i] && R.active[koState.i].fightKO184 != null) {
        delete R.active[koState.i];
        var k = sk(view, koState.i);
        if (k && k.mix) k.mix.update(0);
      }
    }

    // ---------- intro ----------
    var intro = null;
    function introTick(view, st, dt) {
      if (!INTRO) return;
      var F = st && st.ft, C = view.ftC;
      if (!F || !F.v181 || !C) { if (intro) endIntro(view); return; }
      if (intro && intro.id !== F.id) endIntro(view);
      if (F.ph !== 'intro') { if (intro && intro.id === F.id) { if (!intro.done) finishIntro(view, F); stepSticks(view, dt, F); } return; }
      if (!intro || intro.id !== F.id) {
        intro = { id: F.id, clipStarted: false, t: 0, thrown: [false, false], sticks: [], done: false, from: null };
        view._intro188 = intro;
      }
      intro.t = F.t;
      var fi = [F.a, F.b];
      // fighters: stick throw, then ReadySwim while gliding (glide is the normal eased placement)
      for (var s = 0; s < 2; s++) {
        var k = sk(view, fi[s]); if (!k) continue;
        if (!intro.clipStarted && clips.fightStart) { playClip(k, 'fightStart', { rate: 1 }); k.f179role = 'fightStart'; }
        if (s === 1 && k.f179role === 'fightStart') intro.clipStarted = true;
        if (!intro.thrown[s] && intro.t >= 11 / 24) { intro.thrown[s] = true; throwStick(view, fi[s]); }
        if (intro.t > 28 / 24 && k.f179role === 'fightStart') { API.play && API.play(view, fi[s], 'stance'); }
      }
      stepSticks(view, dt, F);
      heldVisibility(view, F);
      // spawn validation: by the time the camera settles, spacing and facing must be right.
      if (intro.t > 2.3) validate(view, F, C);
      padIntro(F, intro.t);
    }
    function validate(view, F, C) {
      var a = view.pl[F.a], b = view.pl[F.b]; if (!a || !b) return;
      var d = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
      intro.spacing = d;
      intro.ok = d > 0.045 && d < 0.11;
      if (!intro.ok && d <= 0.045) {
        // gently separate along the line between them (never snap)
        var dx = b.position.z - a.position.z, dy = b.position.x - a.position.x, L = Math.hypot(dx, dy) || 1;
        var push = (0.05 - d) * 0.15;
        a.position.z -= dx / L * push; a.position.x -= dy / L * push;
        b.position.z += dx / L * push; b.position.x += dy / L * push;
      }
    }
    function heldVisibility(view, F) {
      if (!intro || !F || intro.id !== F.id) return;
      [F.a, F.b].forEach(function (i, s) {
        var p = view.pl[i], k = p && p.userData.sk; if (!p) return;
        var dropped = !!intro.thrown[s];
        if (k) {
          k.fsHeld = !dropped;
          (k.sticks || []).forEach(function (o) { o.visible = !dropped; });
        }
        if (p.userData.stick) p.userData.stick.visible = !!( !k && !dropped );
        if (p.userData.blade) p.userData.blade.visible = !!( !k && !dropped );
      });
    }
    function finishIntro(view, F) {
      intro.done = true;
      [F.a, F.b].forEach(function (i, s) {
        if (!intro.thrown[s]) { intro.thrown[s] = true; throwStick(view, i); }
      });
      heldVisibility(view, F);
      padIntro(F, 99);
    }
    function endIntro(view) {
      // The loose sticks last only for this fight.
      if (intro) intro.sticks.forEach(function (s) { if (s.g.parent) s.g.parent.remove(s.g); });
      intro = null; view._intro188 = null; padIntro(null, 99);
    }

    function throwStick(view, i) {
      var T = root.THREE, p = view.pl[i]; if (!T || !p || !view.G) return;
      var src = p.userData.stick;
      var g = new T.Group();
      var len = p.userData.len || 0.05;
      var shaft = new T.Mesh(new T.BoxGeometry(len, .006, .007), new T.MeshLambertMaterial({ color: 0x8a5a2b }));
      var blade = new T.Mesh(new T.BoxGeometry(.012, .006, .026), new T.MeshLambertMaterial({ color: 0x111111 }));
      blade.position.set(len / 2, 0, -.008);
      g.add(shaft); g.add(blade);
      g.position.set(p.position.x, .05, p.position.z);
      g.rotation.set((Math.random() - .5) * 1.2, Math.random() * 6.28, (Math.random() - .5) * 1.2);
      view.G.add(g);
      var ang = Math.random() * 6.28, sp = .05 + Math.random() * .05;
      var kk = p.userData.sk;
      if (kk) { kk.fsHeld = false; (kk.sticks || []).forEach(function (o) { o.visible = false; }); }
      if (src) src.visible = false;
      if (p.userData.blade) p.userData.blade.visible = false;
      intro.sticks.push({ g: g, vx: Math.cos(ang) * sp, vz: Math.sin(ang) * sp, vy: -.25 - Math.random() * .1,
        wx: (Math.random() - .5) * 10, wy: (Math.random() - .5) * 12, wz: (Math.random() - .5) * 10 });
    }
    function stepSticks(view, dt, F) {
      if (!intro) return;
      dt = Math.min(.05, dt || .016);
      intro.sticks.forEach(function (s) {
        var g = s.g;
        if (g.position.y > .004 || s.vy > 0) { s.vy -= 1.6 * dt; }
        g.position.y += s.vy * dt;
        if (g.position.y <= .004) { g.position.y = .004; if (s.vy < 0) s.vy = -s.vy * .25; g.rotation.x *= .8; g.rotation.z *= .8; }
        g.position.x += s.vx * dt; g.position.z += s.vz * dt;
        var fr = Math.exp(-dt * (g.position.y <= .005 ? 1.6 : .2));
        s.vx *= fr; s.vz *= fr;
        g.rotation.y += s.wy * dt; if (g.position.y > .005) { g.rotation.x += s.wx * dt; g.rotation.z += s.wz * dt; }
        s.wy *= Math.exp(-dt * 1.5);
        // bump by skaters
        for (var j = 0; j < view.pl.length; j++) {
          var q = view.pl[j]; if (!q) continue;
          var dx = g.position.x - q.position.x, dz = g.position.z - q.position.z, d = Math.hypot(dx, dz);
          if (d < .022 && d > 1e-5) { s.vx += dx / d * .04; s.vz += dz / d * .04; s.wy += (Math.random() - .5) * 4; }
        }
      });
    }
    // loose sticks stay through the fight; remove when the fight ends
    var oFP = P.fightPlace;
    P.fightPlace = function (st, dt) {
      var r = oFP.apply(this, arguments);
      try { introTick(this, st, dt || 1 / 60); koTick(this, st, dt || 1 / 60); } catch (e) { if (!this._f188e) { this._f188e = 1; console.warn('[f188]', e); } }
      if ((!st || !st.ft) && intro && intro.sticks) { intro.sticks.forEach(function (s) { s.g.parent && s.g.parent.remove(s.g); }); intro = null; }
      return r;
    };
    // Later pose/helmet layers can restore held sticks; enforce visibility again before drawing.
    function finalSticks(view) {
      if (!INTRO || view.rep || !intro) return;
      var F = view._stkSt && view._stkSt.ft;
      if (F && F.v181 && F.id === intro.id) heldVisibility(view, F);
    }
    var oSA188 = P.stickAttach;
    if (oSA188) P.stickAttach = function () {
      var r = oSA188.apply(this, arguments);
      finalSticks(this);
      return r;
    };
    var oHL = P.headlock186;
    P.headlock186 = function () {
      var r = oHL.apply(this, arguments);
      try { suppressRag(this, this._stkSt); finalSticks(this); } catch (e) {}
      return r;
    };
    // ragdoll runs after headlock186; hook before186 so suppression happens after it
    var Rg = root.Bubble && root.Bubble.RAG135;
    if (Rg && Rg.before186 && !Rg._f188) {
      Rg._f188 = 1;
      var ob = Rg.before186;
      Rg.before186 = function (v, st, dt) { var r = ob.apply(this, arguments); try { suppressRag(v, st); } catch (e) {} return r; };
    }

    // camera: stretch the intro descent from 1.6 s to 2.8 s
    var oCam = P.fightCam;
    if (oCam) P.fightCam = function (cam, st, dt, W, H) {
      var F = st && st.ft, saved = null;
      if (INTRO && F && F.v181 && F.ph === 'intro') { saved = F.t; F.t = F.t * (1.6 / 2.8); }
      try { return oCam.apply(this, arguments); } finally { if (saved != null) F.t = saved; }
    };

    // Phone buttons, flashes and beeps are driven by the pad's own timer in fight_view_v188.js,
    // including phones that receive fight state from a separate TV.
    function padIntro(F, t) {}
  }
  root.BHFIGHT188 = { clips: clips };
})(window);
