/* v0.9.190: swan dive starts at the KO and is kept playing (the v0.9.186 freeze used to pause it),
   headlock-loss KO uses the same swan dive (?fhlko=0 keeps the in-place collapse), KO pose carries on
   after the fight while the loser is down, skating layers stay muted for him, TV squares fighters up.
   v0.9.188: punch-KO swan dive (?fkoanim=0) and fight intro (?fintro=0). */
(function (root) {
  'use strict';
  var Q = String(root.location ? root.location.search : '');
  var KOANIM = !/[?&]fkoanim=0(?:&|#|$)/.test(Q) && !/[?&]fko=0(?:&|#|$)/.test(Q);
  var INTRO = !/[?&]fintro=0(?:&|#|$)/.test(Q);
  var HLKO190 = KOANIM && !/[?&]fhlko=0(?:&|#|$)/.test(Q);
  var FACE190 = !/[?&]fface=0(?:&|#|$)/.test(Q);
  var FACE_RATE = 9;          // 1/s, smooth turn toward the opponent (~0.25 s)
  var KO_REST190 = 2.6;
  var KO_START191 = 0.20;      // s into the KO clip where the drop is already underway       // s the KO pose is held after the fight while the loser is down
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
    function koWanted(F) {
      return !!(F && F.v181 && F.ph === 'end' && F.why === 'ko' && F.w >= 0 && (!F.headKO || HLKO190));
    }
    function koEnsure(view, i, restart) {
      var k = sk(view, i); if (!k || !k.mix || !clips.koL) return null;
      var a = k.f188 && k.f188.koL;
      if (restart || !a || k.f179cur !== a) {
        playClip(k, 'koL', { rate: 1 });
        a = k.f188.koL;
        // v0.9.191: the swan-dive clip spends its first ~0.2 s winding up before the body drops.
        // Start a little way in so the fall begins on the frame the final hit connects. ?fkostart=0 keeps v0.9.190.
        if (!/[?&]fkostart=0(?:&|#|$)/.test(Q)) a.time = Math.min(KO_START191, a.getClip().duration * 0.5);
      }
      mirror(k, koState.mirror);
      k.f179hold = true; k.f181next = null;
      if (koState.slide) a.paused = true; else if (!koState.done) a.paused = false;
      k.koMute190 = 1;
      return a;
    }
    function koRelease(view) {
      if (!koState) return;
      var k = sk(view, koState.i);
      mirror(k, false);
      if (k) { k.koMute190 = 0; if (k.f179cur && k.f188 && k.f179cur === k.f188.koL) { k.f179cur.stop(); k.f179cur = null; k.f179role = null; k.f179hold = false; } }
      var p = view.pl[koState.i]; if (p) { p.rotation.z = 0; p.position.y = 0; }
      koState = null;
    }
    function koTick(view, st, dt) {
      if (!KOANIM) return;
      dt = Math.max(0, Math.min(.05, dt || 0));
      var F = st && st.ft;
      if (view.rep) return;
      if (!F || !F.v181) {
        // Fight is over: keep the loser lying in his KO pose (and sliding) while he is down.
        if (!koState) return;
        var dn = st && st.dn ? st.dn[koState.i] : 0;
        koState.after = (koState.after || 0) + dt;
        if (!(dn > 0) || koState.after > KO_REST190 + 3) { koRelease(view); return; }
        koState.post = 1;
        koAdvance(view, dt);
        return;
      }
      if (koState && koState.post) { koRelease(view); }
      if (!koWanted(F)) { if (F.ph !== 'end' || (koState && koState.id !== F.id)) { if (koState) koRelease(view); } return; }
      var ls = 1 - F.w, i = [F.a, F.b][ls], k = sk(view, i), p = view.pl[i];
      if (!k || !p) return;
      if (koState && koState.id !== F.id) koRelease(view);
      if (!koState) {
        // hit from the victim's left -> clip as animated; from the right -> mirrored.
        // Headlock loss: mirror by the loser's side of the pair.
        var fromRight = F.headKO ? ls === 1 : F.res === 'hitH';
        koState = { id: F.id, i: i, mirror: fromRight, started: false, slide: null, t: 0, head: !!F.headKO };
      }
      if (!koState.started) {
        if (!clips.koL) return;
        koState.started = true;
        koEnsure(view, i, true);
        if (F.headKO) {
          // Released from the headlock: stand him upright before the dive.
          p.rotation.x = 0; p.rotation.z = 0;
        }
        var w = view.pl[[F.a, F.b][F.w]];
        var dx = p.position.z - (w ? w.position.z : p.position.z), dy = p.position.x - (w ? w.position.x : p.position.x);
        var L = Math.hypot(dx, dy) || 1;
        koState.dir = [dx / L, dy / L];
        koState.x0 = p.position.x; koState.z0 = p.position.z;
      }
      koAdvance(view, dt, F);
    }
    function koAdvance(view, dt, F) {
      if (!koState || !koState.started) return;
      var p = view.pl[koState.i]; if (!p) return;
      var a = koEnsure(view, koState.i, false);
      if (a && !koState.slide && a.time >= a.getClip().duration - 0.02) {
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
        if (S.t > 1.6) koState.done = 1;
      }
      koState.px = p.position.x; koState.pz = p.position.z; koState.ry = p.rotation.y;
    }
    // Late pass (after the fight animation layer): keep the dive authoritative.
    function koLate(view, st, dt) {
      if (!KOANIM || !koState || !koState.started || view.rep) return;
      var p = view.pl[koState.i]; if (!p) return;
      var a = koEnsure(view, koState.i, false);
      if (koState.post) {
        // back on the ice: hold the place where he fell instead of snapping to his peg
        if (koState.px != null) { p.position.x = koState.px; p.position.z = koState.pz; }
        p.rotation.z = 0; p.rotation.x = 0;
      }
      if (koState.head) { p.rotation.z = 0; }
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

    // ---------- v0.9.190 facing: square both fighters up to face each other ----------
    // Measure each fighter's real chest direction (shoulder line x up) and turn his root smoothly
    // until the chest points at the other fighter. Works whichever way the root is flipped.
    // Skipped during the whiff turn/swap, headlocks and KOs. ?fface=0 disables.
    var faceState = null;
    function angDiff(d) { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
    var _fL = null, _fR = null, _fUp = null;
    function chestAngle(p) {
      var k = p.userData.sk; if (!k || !k.m) return null;
      var T = root.THREE;
      _fL = _fL || new T.Vector3(); _fR = _fR || new T.Vector3();
      var bb = k._f190arms;
      if (!bb) { bb = k._f190arms = {}; k.m.traverse(function (o) { if (o.isBone && (o.name === 'UpperArm_L' || o.name === 'UpperArm_R') && !bb[o.name]) bb[o.name] = o; }); }
      if (!bb.UpperArm_L || !bb.UpperArm_R) return null;
      p.updateMatrixWorld(true);
      bb.UpperArm_L.getWorldPosition(_fL); bb.UpperArm_R.getWorldPosition(_fR);
      var sx = _fR.x - _fL.x, sz = _fR.z - _fL.z;
      if (Math.hypot(sx, sz) < 1e-6) return null;
      // forward = side x up  (in horizontal plane)
      var fx = -sz, fz = sx;   // world x, world z
      return angDiff(Math.atan2(fz, fx) + Math.PI);   // angle in (x, z); shoulder cross points backward
    }
    function faceTick(view, st, dt, tag) {
      if (!FACE190 || view.rep) return;
      var F = st && st.ft;
      if (!F || !F.v181) { faceState = null; return; }
      if (!faceState || faceState.id !== F.id) faceState = { id: F.id, tgt: [null, null] };
      var A = view.pl[F.a], Bp = view.pl[F.b]; if (!A || !Bp) return;
      var C = view.ftC;
      var skip = F.gr >= 0 || F.ph === 'end' || F.mv[0] === 'whiffTurn' || F.mv[1] === 'whiffTurn';
      if (C && (C._w187 || (F.swap187 && C._w188t != null && C._w188t < 0.9))) skip = true;
      dt = Math.max(0, Math.min(.05, dt || 0));
      for (var s = 0; s < 2; s++) {
        var p = s ? Bp : A, o = s ? A : Bp;
        var dx = o.position.x - p.position.x, dz = o.position.z - p.position.z;
        if (Math.hypot(dx, dz) < 1e-4) continue;
        var chest = chestAngle(p); if (chest == null) continue;
        var want = Math.atan2(dz, dx);
        var err = angDiff(want - chest);
        if (Math.abs(err) > 1.2) continue;   // a big difference is the clip itself (punch/turn), not a facing error   // something else is turning him; don't fight it
        if (skip) continue;
        // apply a fraction of the remaining error this frame (smooth turn)
        if (tag === 'av') continue;   // only the final pre-draw pass, once per frame
        var stepA = err * (1 - Math.exp(-dt * FACE_RATE));
        if (Math.abs(stepA) > 1e-4) p.rotation.y += stepA;
      }
    }

    // v0.9.191: a fight that ended in a headlock could leave the hold / grabbed clips weighted,
    // so the next fight flashed the headlock pose for a few frames. Stop those clips at fight start.
    function clearHeadlock191(view, F) {
      if (/[?&]fhlreset=0(?:&|#|$)/.test(Q)) return;
      try {
        [F.a, F.b].forEach(function (i) {
          var k = sk(view, i); if (!k || !k.mix) return;
          var acts = k.mix._actions || [];
          for (var j = 0; j < acts.length; j++) {
            var a = acts[j]; if (!a) continue;
            var nm = a.getClip().name || '';
            if (/hold|grab|headlock|scramble|hl/i.test(nm) && !/fightStart/i.test(nm)) {
              a.stop(); a.setEffectiveWeight(0); a.enabled = false;
            }
          }
          if (k.f179role && /hold|grabbed/i.test(k.f179role)) { k.f179role = null; k.f179cur = null; k.f179hold = false; }
          if (k._hlfade187) { try { k._hlfade187.out.stop(); } catch (e) {} k._hlfade187 = null; }
          k._hlChain187 = 0;
          if (k.f181next && /hold|grabbed/i.test(k.f181next.role || '')) k.f181next = null;
        });
      } catch (e) {}
    }
    // ---------- v0.9.191 fight haptics (pad only) ----------
    // Landing a hit: quick buzz, tiny tick -> sharp snap, scaled by the strength actually delivered.
    // Taking a hit: thick rattle that speeds up toward its end, scaled by hit strength AND the
    // receiver's accumulated damage and exhaustion, so the same hit rattles harder late in a fight.
    var hapLast191 = { id: null, rn: -1 };
    function hapTick191(view, st) {
      if (!/pad/.test(location.pathname) || view.rep) return;
      var B = root.Bubble, T = B && B.FIGHT_TUNING_V191; if (!T || !T.HAP_ON) return;
      var F = st && st.ft; if (!F || !F.v181) return;
      if (hapLast191.id !== F.id) { hapLast191.id = F.id; hapLast191.rn = F.rn; return; }
      if (F.rn === hapLast191.rn) return;
      hapLast191.rn = F.rn;
      var res = F.res;
      if (res !== 'hitH' && res !== 'hitL' && res !== 'stun' && res !== 'holdHit') return;
      var P = root.BHP; if (!P) return;
      var tm = P.team141 || 0;
      var mine = B.TR[F.a].t === tm ? 0 : (B.TR[F.b].t === tm ? 1 : -1);
      if (mine < 0) return;
      var att = F.rs, def = 1 - F.rs;
      var hs = F.str191 == null ? 1 : F.str191;
      var H = root.BHHAPTICS185; if (!H || !H.fight) return;
      if (mine === att) H.fight('land', Math.max(0, Math.min(1, (hs - T.STR_MIN) / (T.STR_MAX - T.STR_MIN))));
      else if (mine === def) {
        var hp = F.hp ? Math.max(0, Math.min(1, F.hp[def])) : 1;
        var stm = F.stam ? Math.max(0, Math.min(1, F.stam[def])) : 1;
        var hsN = Math.max(0, Math.min(1, (hs - T.STR_MIN) / (T.STR_MAX - T.STR_MIN)));
        var felt = T.HAP_TAKE_W_HIT * hsN + T.HAP_TAKE_W_DMG * (1 - hp) + T.HAP_TAKE_W_EXH * (1 - stm);
        H.fight('take', felt);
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
        clearHeadlock191(view, F);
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
    var oAV190 = P.avPose;
    P.avPose = function (st, dt) {
      var r = oAV190.apply(this, arguments);
      try { koLate(this, st, dt); faceTick(this, st, dt, 'av'); } catch (e) { if (!this._f190e) { this._f190e = 1; console.warn('[f190 av]', e); } }
      return r;
    };
    var oFP = P.fightPlace;
    P.fightPlace = function (st, dt) {
      var r = oFP.apply(this, arguments);
      try { introTick(this, st, dt || 1 / 60); koTick(this, st, dt || 1 / 60); } catch (e) { if (!this._f188e) { this._f188e = 1; console.warn('[f188]', e); } }
      try { hapTick191(this, st); } catch (e) { if (!this._h191e) { this._h191e = 1; console.warn('[f191 haptics]', e); } }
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
      try { suppressRag(this, this._stkSt); koLate(this, this._stkSt, this._dt); faceTick(this, this._stkSt, this._dt, 'late'); finalSticks(this); } catch (e) {}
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
