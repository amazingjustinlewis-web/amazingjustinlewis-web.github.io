/* Bubble Hockey v0.9.181 FIGHT LAYER (view + phone pad + TV fightnow).
   ANIMATION SLOTS: BHFIGHT181.slots maps a fight role to a clip.
   Stand-ins easy to swap by filename:
     - punchMissL: v0.9.185 uses HP_punch_high_L_miss_v01.glb (PunchHighLMiss.blend), unmirrored
     - dizzy: procedural wobble stand-in (add clips.dizzy = { url: 'anim/v04/HP_dizzy_v01.glb', loop: 1 } & slots.dizzy = 'dizzy' when ready)
   Grab triggers:
     - Hold PUNCH (?fcharge=0.33s .. ?fchargemax=0.80s): coils fighter (readable charge pose on TV & phone) + SVG charge-ring fill on PUNCH button -> lunges into grabscramble on release or max charge.
     - Dodge-then-Punch (?dgwin=0.5, last 50% of dodge): brief gold glow cue on PUNCH button -> immediate counter-grab (grabscramble).
   Root alignment during headlock: ?fgrabgap= (default 0.038 world units half-gap) & ?fgrabside= (default 0). */
(function (root) {
  'use strict';
  var B = root.Bubble, D = root.document; if (!B) return;
  var Q = String(root.location ? root.location.search : '');
  if (/[?&]fight179=0/.test(Q) || /[?&]fight181=0/.test(Q)) return;
  var KO186 = !/[?&]fko=0(?:&|#|$)/.test(Q);
  var HOLDLIVE188 = !/[?&]fholdlive=0(?:&|#|$)/.test(Q);
  var DEV = /[?&]dev=1/.test(Q);
  var FIGHTNOW = /[?&]fightnow=1/.test(Q);
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=([\\-\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }

  var API = root.BHFIGHT181 = root.BHFIGHT179 = {
    clips: {
      stance:       { url: 'anim/v02/HP_fight_stance_v01.glb', loop: 1 },
      // v0.9.185: ReadySwim_NN variants (listed in anim/v04/index_v185.json) replace the old stance.
      readySwim01:  { url: 'anim/v04/HP_ready_swim_01_v01.glb', loop: 1 },
      punchL2:      { url: 'anim/v03/HP_punch_high_L_v02.glb' },
      punchR2:      { url: 'anim/v03/HP_punch_high_R_v02.glb' },
      punchMissR:   { url: 'anim/v04/HP_punch_high_R_miss_v01.glb' },
      punchMissL:   { url: 'anim/v04/HP_punch_high_L_miss_v01.glb' },   // v0.9.185: Justin's real left miss, no mirroring
      hitL2:        { url: 'anim/v03/HP_hit_L_head_v02.glb' },
      hitR2:        { url: 'anim/v03/HP_hit_R_head_v02.glb' },
      dodge3:       { url: 'anim/v04/HP_dodge_v03.glb' },
      grabScramble: { url: 'anim/v04/HP_headlock_hold_v03.glb' },
      grabbedEntry: { url: 'anim/v04/HP_grabbed_entry_v03.glb' },
      grabbedLoop:  { url: 'anim/v04/HP_grabbed_loop_v03.glb', loop: 1 },
      hlPunch:      { url: 'anim/v04/HP_headlock_punch_v03.glb' },
      dizzy:        { url: 'anim/v04/HP_dazed_v01.glb', loop: 1 },
      whiffTurn:    { url: 'anim/v05/HP_grab_whiff_confused_v01.glb' }   // v0.9.187 GrabWhiffConfused.blend, frames 1-40 @ 24 fps
    },
    slots: {
      stance: 'readySwim01',   // v0.9.185 (was 'stance' = HP_fight_stance_v01)
      punchLead: 'punchL2', punchRear: 'punchR2',
      punchMissLead: 'punchMissL', punchMissRear: 'punchMissR',
      dodge: 'dodge3',
      hitLead: 'hitL2', hitRear: 'hitR2',
      chargeCoil: 'grabScramble',
      grab: 'grabScramble',
      grabbedEntry: 'grabbedEntry', grabbedLoop: 'grabbedLoop',
      holdPose: 'hlPunch', holdPunch: 'hlPunch',
      dizzy: 'dizzy',        // v0.9.185: Dazed.blend loop
      whiffTurn: 'whiffTurn'
    },
    rate: {
      punchL2: 1.6, punchR2: 1.5,
      punchMissR: 1.2, punchMissL: 1.2,
      hitL2: 1.5, hitR2: 1.5,
      dodge3: 1.0,
      grabScramble: 1.3,
      grabbedEntry: 1.4, grabbedLoop: 1.1,
      hlPunch: 1.15
    },
    align: {
      gapGrab: qn('fgrabgap', 0.038),
      sideOff: qn('fgrabside', 0.0)
    },
    log: []
  };

  // v0.9.185 ReadySwim variants: every ReadySwim_NN listed in anim/v04/index_v185.json is loaded.
  // Each skater keeps one variant for the whole session (assigned on first fight, round-robin by skater index).
  API.readySwim = { list: ['readySwim01'], assign: {} };
  API.readyVariant = function (i) {
    var R = API.readySwim;
    if (R.assign[i] == null) R.assign[i] = R.list.length ? R.list[i % R.list.length] : API.slots.stance;
    return R.assign[i];
  };
  (function () {
    if (!root.fetch) return;
    fetch('anim/v04/index_v185.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.clips) return;
      j.clips.forEach(function (c) {
        var m = /^ReadySwim_(\d+)\.blend$/i.exec(c.src || ''); if (!m) return;
        var n = 'readySwim' + m[1];
        if (!API.clips[n]) API.clips[n] = { url: 'anim/v04/' + c.out, loop: 1 };
        if (API.readySwim.list.indexOf(n) < 0) API.readySwim.list.push(n);
      });
      API.readySwim.list.sort();
      API.readySwim.index = 1;
    }).catch(function () {});
  })();

  function setMirror(k, on) {
    if (!k || !k.m || !k.m.children || !k.m.children[0]) return;
    var child = k.m.children[0];
    if (k._f181bx == null) k._f181bx = Math.abs(child.scale.x) || 1;
    var want = on ? -k._f181bx : k._f181bx;
    if (child.scale.x !== want) child.scale.x = want;
  }

  // ---------------- VIEW ----------------
  function hookView() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._f179) return !!R3; R3.prototype._f179 = 1; R3.prototype._f181 = 1;
    var P = R3.prototype, loaded = null, clips = {};
    function roleUses(n) { for (var r in API.slots) if (API.slots[r] === n) return true; return false; }
    function loadClips() {
      if (loaded) return loaded; loaded = 1;
      if (!(root.THREE && THREE.GLTFLoader)) return;
      API.readySwim.list.forEach(function (n) { if (!API.clips[n]) API.clips[n] = { url: 'anim/v04/HP_ready_swim_' + n.slice(9) + '_v01.glb', loop: 1 }; });
      Object.keys(API.clips).forEach(function (n) {
        var c = API.clips[n]; if (c.lazy && !roleUses(n)) return;
        new THREE.GLTFLoader().load(c.url, function (g) {
          if (!g.animations.length) return;
          clips[n] = new THREE.AnimationClip('f179_' + n, -1, [].concat.apply([], g.animations.map(function (a) { return a.tracks; })));
          API.log.push('loaded ' + n + ' ' + clips[n].duration.toFixed(2) + 's');
          if (B.F181 && B.F181.chain) {
            if (n === API.slots.punchRear) {
              B.F181.punch.rawR = clips[n].duration;
              B.F181.punch.playR = clips[n].duration / (API.rate[n] || 1);
            } else if (n === API.slots.punchLead) {
              B.F181.punch.rawL = clips[n].duration;
              B.F181.punch.playL = clips[n].duration / (API.rate[n] || 1);
            } else if (n === API.slots.hlPunch) {
              API.headlockClip = { raw: clips[n].duration, play: clips[n].duration / (API.rate[n] || 1) };
              B.F181.grab.punchBusy = Math.max(.58, API.headlockClip.play);
            }
          }
        }, null, function () { API.log.push('missing ' + c.url); });
      });
      return loaded;
    }
    function mixerHook() {
      if (!root.THREE || THREE.AnimationMixer.prototype._f179) return;
      THREE.AnimationMixer.prototype._f179 = 1;
      var ou = THREE.AnimationMixer.prototype.update;
      THREE.AnimationMixer.prototype.update = function (dt) {
        var k = this._f179k;
        if (k && k.f179cur) {
          var a = k.f179cur, cn = a.getClip().name.replace('f179_', ''), cfg = API.clips[cn] || {};
          var loop = !!cfg.loop, holdPose = !!k.f179hold;
          // v0.9.188: a paused hold (headlock holdPose) is not isRunning(), so it counted as not live and the
          // hockey actions (fstance etc.) came back at full weight and pulled the holder's body off the hold
          // between headlock shots. A paused held clip now stays live. ?fholdlive=0 restores v0.9.187.
          var live = holdPose || loop ? (a.isRunning() || (HOLDLIVE188 && a.paused && a.enabled)) : (a.isRunning() && a.time < a.getClip().duration - .001);
          if (live) {
            a.setEffectiveWeight(1);
            var A = k.av || {};
            for (var bn in k.wb) if (A[bn]) A[bn].setEffectiveWeight(0);
            if (k.one) k.one.setEffectiveWeight(0);
          } else if (!loop && !holdPose) {
            // v0.9.188: atomic hand-back from a headlock punch. Keep the punch active until the
            // settled hold has taken over, so Three never restores an older pose between them.
            var back188 = k.f181next;
            if (HLHOLD188 && k.f179role === 'holdPunch' && back188 && back188.role === 'holdPose' && k._f181v) {
              var Fback188 = k._f181v._stkSt && k._f181v._stkSt.ft;
              var queued188 = Fback188 && Fback188.gr >= 0 && Fback188.holdQueue;
              var hold188 = action(k, API.slots.holdPose || 'holdPose');
              if (!queued188 && hold188 && hold188 !== a) {
                a.time = Math.max(0, a.getClip().duration - 1e-3);
                a.paused = true;
                play(k._f181v, k._f181i, 'holdPose', { paused: true, hold: true, startTime: 0, atomic188: true });
                if (k.f179cur === hold188) {
                  hold188.enabled = true; hold188.paused = true;
                  hold188.time = Math.max(0, hold188.getClip().duration - 1e-3);
                  hold188.setEffectiveWeight(1);
                  k.f179hold = true;
                  var Ab188 = k.av || {};
                  for (var bb188 in k.wb) if (Ab188[bb188]) Ab188[bb188].setEffectiveWeight(0);
                  if (k.one) k.one.setEffectiveWeight(0);
                  return ou.call(this, dt);
                }
              }
            }
            a.stop();
            setMirror(k, false);
            var nextRole = k.f181next;
            if (HLFULL187 && k.f179role === 'holdPunch' && nextRole && nextRole.role === 'holdPose' && k._f181v) {
              var Fq = k._f181v._stkSt && k._f181v._stkSt.ft;
              if (Fq && Fq.gr >= 0 && Fq.holdQueue) {
                // Queued tap: start the next full cycle immediately, no crossfade (frame 10 == frame 1).
                a.reset(); a.time = 0; a.setEffectiveWeight(1); a.play();
                k.f181next = nextRole; k._hlChain187 = (k._hlChain187 || 0) + 1;
                return ou.call(this, dt);
              }
            }
            k.f179cur = null; k.f179role = null; k.f181next = null;
            if (nextRole && k._f181v) play(k._f181v, k._f181i, nextRole.role, nextRole.opt);
            else if (k._f181v && k._f185fight) play(k._f181v, k._f181i, 'stance');
          }
        }
        // Ease into the first few punch frames, then deliver the punch in sync with its delayed impact.
        var tell = k && k._tell184;
        if (tell && k.f179cur === tell.a) {
          var a2 = tell.a, rate = tell.rate;
          tell.t += Math.max(0, dt || 0);
          var early = Math.min(3 / 24, .26 * rate * .5);
          var target;
          if (tell.t <= tell.dur) {
            var u = tell.t / tell.dur;
            target = early * u * u * (3 - 2 * u);
          } else if (tell.t <= tell.dur + .26) {
            target = early + (tell.t - tell.dur) * ((.26 * rate - early) / .26);
          } else {
            target = .26 * rate + (tell.t - tell.dur - .26) * rate;
          }
          if (dt > 0) {
            // Keep the current time and choose the speed that reaches this frame's target.
            a2.timeScale = Math.max(0, (target - a2.time) / dt);
          } else a2.timeScale = 0;
          var result = ou.call(this, dt);
          a2.timeScale = rate;
          if (tell.t >= tell.dur + .26) k._tell184 = null;
          return result;
        } else if (tell) k._tell184 = null;
        return ou.call(this, dt);
      };
    }
    function action(k, n) {
      if (!clips[n] || !k.mix) return null;
      k.f179 = k.f179 || {};
      if (!k.f179[n]) {
        var a = k.mix.clipAction(clips[n]);
        a.setLoop(API.clips[n].loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
        a.clampWhenFinished = true;
        k.f179[n] = a;
      }
      return k.f179[n];
    }
    function play(view, i, role, opt) {
      var oldP = view.pl[i], oldK = oldP && oldP.userData.sk;
      if (oldK && oldK._tell184) {
        oldK._tell184.a.timeScale = oldK._tell184.rate;
        oldK._tell184 = null;
      }
      var p = view.pl[i], k = p && p.userData.sk; if (!k || !k.av) return;
      var n = API.slots[role] || role; if (!n) return;
      if (role === 'stance') { var vn = API.readyVariant(i); if (clips[vn]) n = vn; }
      var a = action(k, n); if (!a) return;
      if (k._blend184 && role !== 'stance') k._blend184 = null;
      var fade187 = null;
      if (!(opt && opt.atomic188) && HLFULL187 && k.f179cur && k.f179cur !== a &&
          ((k.f179role === 'holdPose' && role === 'holdPunch') || (k.f179role === 'holdPunch' && role === 'holdPose'))) {
        fade187 = k.f179cur;   // v0.9.187: crossfade hold <-> punch cycle instead of a hard cut
      }
      if (k._hlfade187 && k._hlfade187.out !== a && k._hlfade187.out !== fade187) { k._hlfade187.out.stop(); }
      k._hlfade187 = null;
      var deferred188 = null;
      if (k.f179cur && k.f179cur !== a && !fade187) {
        if (opt && opt.atomic188) deferred188 = k.f179cur;
        else k.f179cur.stop();
      }
      var cfg = API.clips[n] || {};
      setMirror(k, !!cfg.mirror);
      a.reset();
      a.time = (opt && opt.startTime) || 0;
      // v0.9.188: HeadlockHold is the grab ENTRY; its settled hold is the LAST frame. Holding frame 1
      // made every headlock punch blend from/to a different body position (whole-body pop). ?fhlhold=0 restores.
      if (HLHOLD188 && role === 'holdPose' && n === 'grabScramble') a.time = Math.max(0, a.getClip().duration - 1e-3);
      a.timeScale = (opt && opt.rate != null) ? opt.rate : (API.rate[n] || 1);
      a.paused = !!(opt && opt.paused);
      a.setEffectiveWeight(1);
      a.play();
      k.f179cur = a; k.f179role = role; k.mix._f179k = k;
      if (fade187) { fade187.enabled = true; fade187.setEffectiveWeight(1); k._hlfade187 = { out: fade187, t: 0 }; a.setEffectiveWeight(0); }
      k.f179hold = !!(opt && opt.hold);
      k.f181next = (opt && opt.next) || null;
      k._f181v = view; k._f181i = i;
      if (deferred188) {
        a.enabled = true; a.setEffectiveWeight(1);
        var Ad188 = k.av || {};
        for (var bd188 in k.wb) if (Ad188[bd188]) Ad188[bd188].setEffectiveWeight(0);
        if (k.one) k.one.setEffectiveWeight(0);
        deferred188.setEffectiveWeight(0);
        deferred188.stop();
      }
      mixerHook();
    }
    function stop(view, i) {
      var p = view.pl[i], k = p && p.userData.sk;
      if (k) {
        if (k.f179cur) { k.f179cur.stop(); k.f179cur = null; k.f179role = null; }
        k.f179hold = false; k.f181next = null;
        setMirror(k, false);
      }
    }
    function blendToStance(view, i) {
      var p = view.pl[i], k = p && p.userData.sk;
      if (!k || !k.m || !k.av) return;
      var from = [];
      k.m.traverse(function (o) { if (o.isBone) from.push({ b:o, q:o.quaternion.clone(), p:o.position.clone() }); });
      k._blend184 = null;
      if (k.one) { k.one.stop(); k.one = null; }
      play(view, i, 'stance');
      k._blend184 = { from: from, t: 0, dur: .22, started: false };
      // Show the captured pose until the mixer has evaluated the stance.
      from.forEach(function (x) { x.b.quaternion.copy(x.q); x.b.position.copy(x.p); });
      k._blend184.initial = true;
    }
    function applyStanceBlend(view, st, dt) {
      var S = view._f179s; if (!S || S.a == null) return;
      [S.a, S.b].forEach(function (i) {
        var p = view.pl[i], k = p && p.userData.sk, bl = k && k._blend184;
        if (!bl) return;
        if (!st || !st.ft) { k._blend184 = null; return; }
        if (bl.initial) { bl.initial = false; return; }
        bl.t += Math.max(0, dt || 0);
        var u = Math.min(1, bl.t / bl.dur), e = u * u * (3 - 2 * u);
        bl.from.forEach(function (x) {
          // Save the unblended mixer result for the next update.
          x.targetQ = x.b.quaternion.clone(); x.targetP = x.b.position.clone();
          x.b.quaternion.copy(x.q).slerp(x.targetQ, e);
          x.b.position.copy(x.p).lerp(x.targetP, e);
        });
        bl.applied = true;
        if (u >= 1) k._blend184 = null;
      });
    }
    if (!/[?&]fhlfull=0(?:&|#|$)/.test(Q)) API.slots.holdPose = 'grabScramble';   // v0.9.187: hold = HeadlockHold (HP_headlock_hold_v03)
    API.play = play; API.stop = stop;

    // Hook fightPlace: headlock root alignment + readable coil/charge pose + procedural dizzy wobble
    var oPlace = P.fightPlace;
    if (oPlace) {
      P.fightPlace = function (st, dt) {
        var life = root.BHFIGHTLIFE193;
        if (life) life.begin(this, st);
        var r = oPlace.call(this, st, dt);
        try {
          var F = st && st.ft, C = this.ftC;
          if (!F || !F.v181 || !C) return r;
          var fi = [F.a, F.b];
          for (var wi = 0; wi < 2; wi++) {
            var wa = this.aura && this.aura[wi];
            if (wa && F.ph === 'fight' && F.mv[wi] === 'punch' && F.tell && F.tell[wi] > 0) {
              var wt184 = (F.t - F.mt[wi]) / F.tell[wi];
              if (wt184 >= 0 && wt184 <= 1.6) {
                var wp184 = Math.sin(Math.min(1, wt184 / 1.6) * Math.PI);
                wa.visible = true;
                wa.scale.multiplyScalar(1 + .22 * wp184);
                wa.material.opacity = Math.min(1, (wa.material.opacity || .55) + .25 * wp184);
              }
            }
          }
          // Root alignment during headlock
          if (F.gr >= 0 && F.ph === 'fight') {
            var ux = Math.sin(C.a + (C.tw || 0)), uy = Math.cos(C.a + (C.tw || 0));
            var sx = uy, sy = -ux;
            var g = API.align.gapGrab, so = API.align.sideOff;
            for (var s = 0; s < 2; s++) {
              var i = fi[s], p = this.pl[i], sg = s ? 1 : -1;
              if (!p) continue;
              var tx = C.x + ux * sg * g + sx * sg * so;
              var ty = C.y + uy * sg * g + sy * sg * so;
              var q = C.p[s];
              var e = 1 - Math.exp(-(dt || .016) * 12);
              q[0] += (tx - q[0]) * e; q[1] += (ty - q[1]) * e;
              p.position.set(q[1], p.position.y, q[0]);
            }
          }
          // Readable coil-up pose on TV & phone while charging a grab
          if (F.mv && F.ph === 'fight') {
            for (var sc = 0; sc < 2; sc++) {
              if (F.mv[sc] === 'charge') {
                var pc = this.pl[fi[sc]], ch = (F.chg && F.chg[sc]) || 0;
                if (pc) {
                  // Slight crouch + coiled lean back + subtle quiver at full charge
                  var quiv = ch > 0.5 ? Math.sin((this.ftT || 0) * 42) * .025 * ch : 0;
                  pc.position.y = -0.008 * (0.4 + 0.6 * ch);
                  pc.rotateZ(0.22 * (0.5 + 0.5 * ch) + quiv);
                  // Boost aura pulse so charge reads clearly on TV
                  if (this.aura && this.aura[sc]) {
                    this.aura[sc].visible = true;
                    this.aura[sc].scale.multiplyScalar(1.15 + ch * 0.25);
                  }
                }
              }
            }
          }
          // Procedural dizzy wobble stand-in while stunned
          if (!API.slots.dizzy && F.stunUntil && F.ph === 'fight') {
            for (var s2 = 0; s2 < 2; s2++) {
              if (F.t < F.stunUntil[s2]) {
                var p2 = this.pl[fi[s2]];
                if (p2) {
                  var wt = (this.ftT || 0) * 14 + s2 * 2;
                  p2.rotateZ(Math.sin(wt) * .16);
                  p2.rotateX(Math.cos(wt * .7) * .10);
                }
              }
            }
          }
        } catch (e) {}
        try { stage185(this, st, dt); } catch (e) { if (!this._f185e) { this._f185e = 1; console.warn('[f185 stage]', e); } }
        try { remember186(this, st); } catch (e) { if (!this._f186e) { this._f186e = 1; console.warn('[f186 position]', e); } }
        if (life) { try { life.update(this, st, dt); } catch (e) { if (!this._f193e) { this._f193e = 1; console.warn('[f193 life]', e); } } }
        return r;
      };
    }

    /* v0.9.185 FIGHT STAGE + CAT-AND-MOUSE SLIDES.
       Stage: the fight centre C drifts in a slow lazy swim (?fstage=1 multiplier, 0 = fixed like v0.9.184),
       turning away from the boards. Fighters are placed relative to the stage.
       Slides: each fighter has an offset (along the fight axis, + = toward the opponent) and a sideways offset,
       with velocity and friction. Punch pushes forward, dodge slides back, a hit slides the victim back and
       sideways toward the punching hand. Soft tether keeps the pair in punching/lunging range.
       ?fslide=1 multiplier (0 = no slides). Headlock: offsets are pulled to 0 so the pair stays locked. */
    var SLIDE = qn('fslide', 1), STAGE = qn('fstage', 1);
    API.stage185 = { slide: SLIDE, stage: STAGE,
      stageSpeed: .022,          // rink units/s base drift (~0.45 m/s if 1 unit ~ 21 m, body ~0.085 units ~ 1.8 m)
      punchPush: .075,           // impulse (units/s) forward on a punch start
      dodgePush: .085,           // impulse backward on a dodge start
      hitPush: .070, hitSide: .030,
      friction: 3.2,             // 1/s
      tether: .030,              // offset beyond this is pulled back
      tetherK: 2.5,
      maxOff: .050 };
    var HOME188 = !/[?&]fhome=0(?:&|#|$)/.test(Q);
    var SCOOT188 = !/[?&]fscoot=0(?:&|#|$)/.test(Q);
    // 1 once the swap pass has carried the fighters across (after PASS seconds), else 0.
    function homeFlip188(C, F, view) {
      if (!HOME188) return 0;
      if (view && view._flip191id !== F.id) { view._flip191id = F.id; view._flip191 = 0; }
      if (C._w188n !== (F.whiffN187 || 0)) { C._w188n = F.whiffN187 || 0; C._w188t = 0; }
      else C._w188t = (C._w188t || 0) + Math.max(0, Math.min(.05, C._dt188 || 0));
      if (!F.swap187) { view._flip191 = 0; return 0; }
      // While the pass is crossing (0.55 s) the whiff layer animates the swap; afterwards the stage is re-homed.
      // v0.9.191: once the re-home has happened it is remembered on the view, so a reset timer
      // (stage object rebuilt, counter resync) can no longer snap the pair back to the old sides.
      if (C._w188t >= 0.55) view._flip191 = 1;
      if (view._flip191 && view._flip191id === F.id) return 1;
      if (C._w188t >= 0.55) { view._flip191 = 1; view._flip191id = F.id; return 1; }
      return 0;
    }
    function stage185(view, st, dt) {
      var F = st && st.ft, C = view.ftC; if (!F || !F.v181 || !C) return;
      dt = Math.max(0, Math.min(.05, dt || 0));
      C._dt188 = dt;
      var T = API.stage185, fi = [F.a, F.b];
      if (C._s185id !== F.id) {
        C._s185id = F.id; C._s185t = 0; C._s185ph = Math.random() * 6.28; C._s185dir = Math.random() * 6.28;
        C._s185 = [{ o: 0, v: 0, l: 0, vl: 0 }, { o: 0, v: 0, l: 0, vl: 0 }];
        C._s185n = F.n.slice(); C._s185rn = F.rn; C._s185path = 0;
      }
      var S = C._s185;
      // ---- stage drift ----
      if (STAGE > 0 && F.ph !== 'end' && dt > 0) {
        C._s185t += dt;
        var t = C._s185t, ph = C._s185ph;
        // lazy heading wander
        C._s185dir += (Math.sin(t * .37 + ph) * .55 + Math.sin(t * .83 + ph * 2) * .3) * dt;
        var sp = T.stageSpeed * STAGE * (.75 + .25 * Math.sin(t * .6 + ph));
        var dx = Math.cos(C._s185dir) * sp * dt, dy = Math.sin(C._s185dir) * sp * dt;
        // boards: rink x in [0,1], y in [0,L]; keep a margin, steer back toward the middle
        var Ln = (root.Bubble && root.Bubble.L) || 2, m = .24;
        var cx = C.x + dx, cy = C.y + dy;
        var ax = 0, ay = 0;
        if (cx < m) ax += (m - cx); if (cx > 1 - m) ax -= (cx - (1 - m));
        if (cy < m) ay += (m - cy); if (cy > Ln - m) ay -= (cy - (Ln - m));
        if (ax || ay) {
          var want = Math.atan2(ay, ax), d = want - C._s185dir;
          while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
          C._s185dir += d * Math.min(1, dt * 1.6);
        }
        C.x = Math.max(.12, Math.min(.88, cx)); C.y = Math.max(.12, Math.min(Ln - .12, cy));
        C._s185path += Math.hypot(dx, dy);
      }
      // ---- action impulses ----
      var n = F.n || [0, 0];
      var holding = F.gr >= 0 && F.ph === 'fight';
      var ko186 = KO186 && F.ph === 'end' && F.why === 'ko' && F.w >= 0;
      for (var s = 0; s < 2; s++) {
        if (n[s] !== C._s185n[s]) {
          C._s185n[s] = n[s];
          if (holding || ko186) continue;
          var mv = F.mv[s];
          if (mv === 'punch') S[s].v += T.punchPush * SLIDE;
          else if (mv === 'dodge') S[s].v -= T.dodgePush * SLIDE;
          if (SCOOT188 && mv === 'dodge') C._sc188prev = C._sc188prev || [0, 0], C._sc188prev[s] = 1;
          else if (mv === 'grab') S[s].v += T.punchPush * 1.6 * SLIDE;
        }
      }
      if (F.rn !== C._s185rn) {
        C._s185rn = F.rn;
        if (!holding && !ko186 && (F.res === 'hitH' || F.res === 'hitL' || F.res === 'stun')) {
          var d = 1 - F.rs, heavy = F.res === 'stun' ? 1.5 : 1;
          var str191 = 1;
          try { var TU = root.Bubble && root.Bubble.FIGHT_TUNING_V191; if (TU && F.str191 != null) str191 = 1 + TU.SLIDE_STR * (F.str191 - 1); } catch (eS) {}
          S[d].v -= T.hitPush * SLIDE * heavy * str191;
          // sideways: hitH comes from the rear hand, hitL from the lead hand
          var side = (F.res === 'hitL' ? -1 : 1) * (d ? -1 : 1);
          S[d].vl += T.hitSide * SLIDE * heavy * side;
          S[F.rs].v += T.punchPush * .25 * SLIDE;
        }
      }
      // v0.9.188 dodge scoot: fast extra Dodge taps add backward scoots.
      if (SCOOT188 && F.scootSeq188) {
        C._sc188seq = C._sc188seq || [0, 0];
        for (var sq = 0; sq < 2; sq++) {
          var seq = F.scootSeq188[sq] || 0;
          if (seq !== C._sc188seq[sq]) {
            C._sc188seq[sq] = seq;
            if (!holding && !ko186) {
              var lvl = (F.scootLvl188 && F.scootLvl188[sq]) || 2;
              S[sq].v -= T.dodgePush * SLIDE * (lvl >= 3 ? .35 : .50);
            }
          }
        }
      }
      // ---- integrate ----
      var locked = holding;
      var ux = Math.sin(C.a + (C.tw || 0)), uy = Math.cos(C.a + (C.tw || 0));
      var sx = uy, sy = -ux;
      // v0.9.188: after a mutual-whiff side swap the stage layout itself is mirrored, so the headlock
      // anchor, slides and tether all use the NEW sides. ?fhome=0 restores v0.9.187.
      var flip188 = homeFlip188(C, F, view);
      if (flip188) { ux = -ux; uy = -uy; sx = -sx; sy = -sy; }
      if (ko186 && C._last186) {
        if (!C._ko186) {
          var ls = 1 - F.w, lastL = C._last186[ls], lastW = C._last186[F.w];
          var dxk = lastL.z - lastW.z, dyk = lastL.x - lastW.x, lk = Math.hypot(dxk, dyk);
          var axk = ux * (ls ? 1 : -1), ayk = uy * (ls ? 1 : -1);
          if (lk > 1e-5) { axk = dxk / lk; ayk = dyk / lk; }
          if (!F.headKO && (F.res === 'hitH' || F.res === 'hitL')) {
            var sd186 = (F.res === 'hitL' ? -1 : 1) * (ls ? -1 : 1) * .3;
            axk += sx * sd186; ayk += sy * sd186;
            var mm = Math.hypot(axk, ayk); axk /= mm; ayk /= mm;
          }
          C._ko186 = { p: C._last186, dx: axk, dy: ayk };
        }
        var K = C._ko186, kt = Math.min(1, Math.max(0, F.t / .8)), ke = 1 - (1 - kt) * (1 - kt);
        for (var z = 0; z < 2; z++) {
          var zp = view.pl[fi[z]], za = K.p[z];
          if (!zp) continue;
          if (z !== F.w || F.headKO) {
            var drift = z !== F.w ? .0025 * ke : 0; // body is ~.085 units tall
            zp.position.x = za.x + K.dy * drift;
            zp.position.z = za.z + K.dx * drift;
            if (z !== F.w) {
              zp.rotation.set(0, za.ry, 0);
              if (!B.F135 || B.F135.rag <= 0 || !zp.userData.sk || !zp.userData.sk.av || zp.userData.sk.pegged) {
                var zl = Math.min(1, F.t / .7); zp.rotateZ(zl * Math.PI / 2 * .92);
              }
            }
            C.p[z][0] = za.z; C.p[z][1] = za.x;
            S[z].o = S[z].v = S[z].l = S[z].vl = 0;
          } else {
            // Winner keeps his current place while the loser falls.
            zp.position.x = za.x; zp.position.z = za.z;
            C.p[z][0] = za.z; C.p[z][1] = za.x;
            S[z].o = S[z].v = S[z].l = S[z].vl = 0;
          }
        }
        C._held186 = null;
        return;
      }
      if (locked) {
        // Both fighters are fixed to the stage. Preserve only a short, shared entry
        // offset at the beginning of the grab; the pair itself stays at the grab spacing.
        // v0.9.185 blended two different headlock spacing targets; keep the spacing players actually saw.
        var g186 = /[?&]fgrabgap=/.test(Q) ? API.align.gapGrab : .03296;
        var so186 = /[?&]fgrabside=/.test(Q) ? API.align.sideOff : 0;
        if (!C._held186) {
          var prev = C._last186;
          var ox = 0, oy = 0;
          if (prev) {
            ox = (prev[0].z + prev[1].z) / 2 - C.x;
            oy = (prev[0].x + prev[1].x) / 2 - C.y;
          }
          C._held186 = { x: ox, y: oy };
        }
        var H = C._held186, decay = Math.exp(-dt * 12);
        H.x *= decay; H.y *= decay;
        for (var h = 0; h < 2; h++) {
          var ho = S[h], hg = h ? 1 : -1, hp = view.pl[fi[h]];
          ho.o = ho.v = ho.l = ho.vl = 0;
          C.rec[h] = 0;
          var hx = C.x + H.x + (ux * g186 + sx * so186) * hg;
          var hy = C.y + H.y + (uy * g186 + sy * so186) * hg;
          C.p[h][0] = hx; C.p[h][1] = hy;
          if (hp) {
            hp.position.set(hy, 0, hx);
            hp.rotation.set(0, (h ? Math.PI : 0) - C.a - (C.tw || 0), 0);
          }
        }
        var holder = F.grS >= 0 ? F.grS : (F.gr === F.a ? 0 : 1), victim = 1 - holder;
        var phold = view.pl[fi[holder]], pheld = view.pl[fi[victim]], vsig = victim ? 1 : -1;
        if (phold && pheld) {
          pheld.position.x = phold.position.x + 2 * vsig * (uy * g186 + sy * so186);
          pheld.position.z = phold.position.z + 2 * vsig * (ux * g186 + sx * so186);
        }
        return;
      }
      if (C._held186 && HOME188 && C._last186) {
        // v0.9.188 rebase on headlock end: home = where they actually are now.
        for (var rb = 0; rb < 2; rb++) { C.p[rb][0] = C._last186[rb].z; C.p[rb][1] = C._last186[rb].x; }
      }
      C._held186 = null;
      for (var q = 0; q < 2; q++) {
        var o = S[q], fwd = (q ? -1 : 1) * (flip188 ? -1 : 1);   // v0.9.188 re-homed sides
        var fr = Math.exp(-T.friction * dt);
        o.v *= fr; o.vl *= fr;
        o.o += o.v * dt; o.l += o.vl * dt;
        var mgn = Math.hypot(o.o, o.l);
        if (mgn > T.tether) { var pull = 1 - Math.min(1, dt * T.tetherK * (mgn - T.tether) / T.tether + dt * .6); o.o *= pull; o.l *= pull; }
        else { var back = Math.exp(-dt * .6); o.o *= back; o.l *= back; }
        mgn = Math.hypot(o.o, o.l);
        if (mgn > T.maxOff * (SCOOT188 ? 1.6 : 1)) { var mx188 = T.maxOff * (SCOOT188 ? 1.6 : 1); o.o *= mx188 / mgn; o.l *= mx188 / mgn; }
        var pp = view.pl[fi[q]], pos = C.p[q];
        if (!pp || !pos || F.ph === 'end' && F.w >= 0 && (1 - F.w) === q) continue;
        if (flip188) {
          // v0.9.188 rebase: the home slot C.p is eased toward the fight-start side by the base placement.
          // After a swap, mirror that home across the stage centre so the target is the CURRENT side.
          var rx = pos[0] - C.x, ry = pos[1] - C.y;
          pos = [C.x - rx, C.y - ry];
          C._home188 = C._home188 || [null, null]; C._home188[q] = pos;
        }
        // offset along axis: +o = toward opponent. q=0 sits on -u side so toward opponent is +u.
        var ax2 = o.o * fwd, lat = o.l;
        var nx = pos[0] + ux * ax2 + sx * lat, ny = pos[1] + uy * ax2 + sy * lat;
        pp.position.set(ny, pp.position.y, nx);
      }
      // keep the pair from overlapping: if offsets close the gap too much, split the difference
      if (!locked) {
        var gapNow = Math.hypot(C.p[0][0] - C.p[1][0], C.p[0][1] - C.p[1][1]) + S[0].o + S[1].o;
        if (gapNow < .034) { var ex = (.034 - gapNow) / 2; S[0].o -= ex; S[1].o -= ex; }
        // v0.9.191: the separation nudge ran AFTER the max-offset clamp, so repeated nudges could push
        // the offsets past the limit and the pair popped apart. Clamp again here.
        if (!/[?&]fclamp=0(?:&|#|$)/.test(Q)) {
          var mx191 = T.maxOff * (SCOOT188 ? 1.6 : 1);
          for (var c9 = 0; c9 < 2; c9++) {
            var oc = S[c9], mc = Math.hypot(oc.o, oc.l);
            if (mc > mx191) { oc.o *= mx191 / mc; oc.l *= mx191 / mc; }
          }
        }
      }
    }
    function remember186(view, st) {
      var F = st && st.ft, C = view && view.ftC;
      if (!F || !F.v181 || !C || F.ph === 'end') return;
      C._last186 = [F.a, F.b].map(function (i) {
        var p = view.pl[i];
        return { x: p.position.x, z: p.position.z, ry: p.rotation.y };
      });
    }

    // v0.9.187: headlock shots play HP_headlock_punch_v03 on the holder's FULL body (it already
    // contains the hold), crossfading ~0.07 s in and out of the HeadlockHold clip. ?fhlfull=0 restores
    // the v0.9.186 method (punch clip over the hold, lower body pinned).
    var HLFULL187 = !/[?&]fhlfull=0(?:&|#|$)/.test(Q);
    var HLHOLD188 = HLFULL187 && !/[?&]fhlhold=0(?:&|#|$)/.test(Q);
    var HLFADE187 = 0.07;
    function fullBody187(k) {
      var fd = k._hlfade187; if (!fd) return;
      if (k.f179role !== 'holdPose' && k.f179role !== 'holdPunch') { fd.out.stop(); k._hlfade187 = null; return; }
      fd.t += Math.max(0, Math.min(.05, this._dt || 1 / 60));
      var u = Math.min(1, fd.t / HLFADE187), e = u * u * (3 - 2 * u);
      if (u >= 1) {
        fd.out.stop();
        k._hlfade187 = null;
        if (k.f179cur) k.f179cur.setEffectiveWeight(1);
        return;
      }
      // Weight-summing crossfade: outgoing + incoming = 1 on every bone.
      fd.out.enabled = true;
      fd.out.setEffectiveWeight(1 - e);
      if (k.f179cur) { k.f179cur.enabled = true; k.f179cur.setEffectiveWeight(e); }
    }

    // v0.9.186: keep the lower body of a headlock punch on the held pose; arms still punch.
    function lockLower186(st) {
      if (!st || !st.ft || !this.pl) return;
      var F = st.ft;
      var holding = F.v181 && F.gr >= 0 && F.ph === 'fight';
      [F.a, F.b].forEach(function (i) {
        var p = this.pl[i], k = p && p.userData.sk; if (!k || !k.m) return;
        if (!holding) { k._lower186 = null; return; }
        if (HLFULL187) { k._lower186 = null; fullBody187.call(this, k); return; }
        if (!k._lowerBones186) {
          var L = [];
          k.m.traverse(function (o) { if (o.name === 'Root' || o.name === 'COG' || o.name === 'Hips') L.push(o); });
          k._lowerBones186 = L;
        }
        var holder186 = F.grS >= 0 ? F.grS : (F.gr === F.a ? 0 : 1);
        if (i !== (holder186 ? F.b : F.a)) return;
        // Remember the rendered hold pose itself; keep that pose through each punch.
        if (k.f179role === 'holdPose') {
          k._lower186 = { frames: k._lower186 ? k._lower186.frames + 1 : 1, bones: [] };
          k._lower186.bones = k._lowerBones186.map(function (b) {
            return { b: b, p: b.position.clone(), q: b.quaternion.clone() };
          });
          return;
        }
        if (k._lower186 && k.f179role === 'holdPunch') {
          k._lower186.bones.forEach(function (a) {
            a.b.position.copy(a.p);
            if (a.b.name === 'Root' || a.b.name === 'COG' || a.b.name === 'Hips') a.b.quaternion.copy(a.q);
          });
          k.m.updateMatrixWorld(true);
        }
      }, this);
    }
    var oStick186 = P.stickAttach;
    if (oStick186) P.stickAttach = function () {
      var r = oStick186.apply(this, arguments);
      try { if (!this.rep) lockLower186.call(this, this._stkSt); } catch (e) { if (!this._lower186e) { this._lower186e = 1; console.warn('[f186 hold]', e); } }
      return r;
    };

    var oDrawLock186 = P.render;
    if (oDrawLock186 && !P._lower186) {
      P._lower186 = 1;
      var selfProto = P;
      // Final correction immediately before the camera and the actual draw.
      P.headlock186 = function () {
        if (!this.rep) {
          lockLower186.call(this, this._stkSt);
        }
      };
    }

    // v0.9.186 TV camera: widen and gently re-centre when a fighter nears the screen edge.
    // ?fcamedge=0 disables it.
    var CAMEDGE = !/[?&]fcamedge=0(?:&|#|$)/.test(Q), oCam186 = P.fightCam;
    if (CAMEDGE && oCam186) P.fightCam = function (cam, st, dt, W, H) {
      var out = oCam186.apply(this, arguments), F = st && st.ft;
      try {
        if (!F || !F.v181 || this.phone || this.rep || out !== this.persp || !this.ftC) {
          if (!F) this._cam186 = null;
          return out;
        }
        var T = root.THREE, E = this._cam186;
        if (!E || E.id !== F.id) E = this._cam186 = { id: F.id, pull: 0, pullV: 0, center: 0, centerV: 0,
          off: new T.Vector3(), v: new T.Vector3(), right: new T.Vector3() };
        out.updateMatrixWorld(true);
        var a = this.pl[F.a], b = this.pl[F.b]; if (!a || !b) return out;
        var maxX = 0, maxY = 0;
        for (var j = 0; j < 2; j++) {
          var pl = j ? b : a;
          for (var h = 0; h < 2; h++) {
            pl.getWorldPosition(E.v); E.v.y += h ? .075 : .008;
            E.v.project(out);
            var xx = Math.abs(E.v.x), yy = Math.abs(E.v.y);
            if (E.v.z > 1 || E.v.z < -1) xx = Math.max(xx, 1.3);
            if (isFinite(xx)) maxX = Math.max(maxX, xx);
            if (isFinite(yy)) maxY = Math.max(maxY, yy);
          }
        }
        var edge = Math.max(maxX / .80, maxY / .90);
        var targetPull = Math.max(0, Math.min(.65, (edge - 1) * .9 + (edge > 1 ? .10 : 0)));
        var targetCenter = edge > 1 ? 1 : (E.center > .02 && edge > .65 ? .45 : 0);
        var tt = Math.max(0, Math.min(.05, dt || 0));
        if (tt > 0) {
          // Critically damped springs; pulling out is a little quicker than pressing in.
          var wp = targetPull > E.pull ? 3.2 : 1.7;
          var ep = Math.exp(-wp * tt), dp = E.pull - targetPull, tmp = (E.pullV + wp * dp) * tt;
          E.pullV = (E.pullV - wp * tmp) * ep; E.pull = targetPull + (dp + tmp) * ep;
          var wc = 1.8, ec = Math.exp(-wc * tt), dc = E.center - targetCenter, tc = (E.centerV + wc * dc) * tt;
          E.centerV = (E.centerV - wc * tc) * ec; E.center = targetCenter + (dc + tc) * ec;
          a.getWorldPosition(E.v);
          var mid = b.getWorldPosition(new T.Vector3()).add(E.v).multiplyScalar(.5);
          mid.y += .035;
          var forward = out.getWorldDirection(new T.Vector3());
          var depth = Math.max(.001, mid.clone().sub(out.position).dot(forward));
          var look = out.position.clone().addScaledVector(forward, depth);
          E.right.setFromMatrixColumn(out.matrixWorld, 0).normalize();
          var lateral = mid.clone().sub(look).dot(E.right);
          var want = E.right.clone().multiplyScalar(lateral * .65 * E.center);
          E.off.lerp(want, 1 - Math.exp(-tt * 3));
          E.depth = depth;
        }
        out.position.add(E.off);
        var dir = out.getWorldDirection(new T.Vector3());
        out.position.addScaledVector(dir, -(E.depth || .2) * E.pull);
        out.updateMatrixWorld(true);
      } catch (e) { if (!this._cam186e) { this._cam186e = 1; console.warn('[f186 camera]', e); } }
      return out;
    };

    /* v0.9.193 TV fight camera: it sat too high and the fighters were cut off at the waist by the bottom of the screen.
       On the main screen only, pull back and lower the aim so the full bodies, skates included, sit above the bottom bar.
       The phone view is untouched. ?fcamtv=0 disables. */
    var CAMTV193 = !/[?&]fcamtv=0(?:&|#|$)/.test(Q), oCamTV193 = P.fightCam;
    if (CAMTV193 && oCamTV193) P.fightCam = function (cam, st, dt, W, H) {
      var out = oCamTV193.apply(this, arguments), F = st && st.ft;
      try {
        if (!F || this.phone || this.rep || out !== this.persp) return out;
        var T3 = root.THREE;
        out.updateMatrixWorld(true);
        var fwd = out.getWorldDirection(new T3.Vector3());
        out.position.addScaledVector(fwd, -0.175);          // pull back so more of the body fits
        out.position.y -= 0.012;
        // aim lower: rotate the view down a little by shifting the look direction
        var look = out.position.clone().add(fwd);
        look.y -= 0.095;
        out.up.set(0, 1, 0);
        out.lookAt(look);
        out.updateMatrixWorld(true);
        this._camTV193 = out;
      } catch (e) { if (!this._camTV193e) { this._camTV193e = 1; console.warn('[f193 tv camera]', e); } }
      return out;
    };

    API.stageState = function (view) { var C = view && view.ftC; if (!C || !C._s185) return null; return { x: C.x, y: C.y, path: C._s185path, off: C._s185.map(function (o) { return { o: o.o, l: o.l }; }) }; };

    var oAv = P.avPose;
    P.avPose = function (st, dt, chk) {
      var F = st && st.ft, on = !!(F && F.v181);
      if (on) { loadClips(); if (this.ftOne) { this.ftOne = {}; } }
      var prevS = this._f179s;
      if (prevS && prevS.a != null) [prevS.a, prevS.b].forEach(function (i) {
        var pp = this.pl[i], kk = pp && pp.userData.sk, bl = kk && kk._blend184;
        if (bl && bl.applied) {
          bl.from.forEach(function (x) { x.b.quaternion.copy(x.targetQ); x.b.position.copy(x.targetP); });
          bl.applied = false;
        }
      }, this);
      var r = oAv.call(this, st, dt, chk);
      try { this.f179Anim(st, dt); applyStanceBlend(this, st, dt); } catch (e) { if (!this._f179e) { this._f179e = 1; console.warn('[f181 anim]', e); } }
      return r;
    };

    P.f179Anim = function (st, dt) {
      var F = st && st.ft, S = this._f179s || (this._f179s = {});
      this._f190F = F || null;
      if (!F || !F.v181) {
        if (S.id != null) { if (S.a != null) { stop(this, S.a); stop(this, S.b);
          [S.a, S.b].forEach(function (i) { var kk = this.pl[i] && this.pl[i].userData.sk; if (kk) kk._f185fight = 0; }, this); } S.id = null; }
        return;
      }
      if (S.id !== F.id) {
        S.id = F.id; S.a = F.a; S.b = F.b;
        S.n = F.n.slice(); S.mn = (F.mn || [0, 0]).slice();
        S.rn = F.rn; S.gr = F.gr; S.ph = F.ph; S.koPop = 0; S.releaseN = F.releaseN || 0;
      }
      var fi = [F.a, F.b], mv = F.mv || ['', ''], sd = F.sd || [0, 0], mn = F.mn || [0, 0];
      // v0.9.185: idle fighters hold their ReadySwim stance (the built-in a_fstance is no longer the fight idle).
      for (var s0 = 0; s0 < 2; s0++) {
        var p0 = this.pl[fi[s0]], k0 = p0 && p0.userData.sk; if (!k0 || !k0.av) continue;
        k0._f185fight = 1; k0._f181v = this; k0._f181i = fi[s0];
        var loser = F.ph === 'end' && F.w >= 0 && (1 - F.w) === s0;
        if (!k0.f179cur && !k0._blend184 && !loser && F.gr < 0) play(this, fi[s0], 'stance');
      }

      for (var s = 0; s < 2; s++) {
        var i = fi[s];
        if (F.n[s] !== S.n[s]) {
          S.n[s] = F.n[s];
          var m = mv[s];
          if (m === 'punch') {
            if (F.exh193 && F.exh193[s] >= 0 && !/[?&]fstam=0(?:&|#|$)/.test(Q)) {
              // v0.9.193: deep exhaustion plays the whole punch-into-stumble clip from its start.
              play(this, i, F.exh193[s] ? 'punchMissRear' : 'punchMissLead');
            } else play(this, i, sd[s] ? 'punchRear' : 'punchLead');
            // v0.9.193 exhaustion: tired punches play slower (down to ~0.65x). ?fstam=0 disables.
            var spk190 = this.pl[i] && this.pl[i].userData.sk;
            if (spk190 && spk190.f179cur && F.stamSpd && !/[?&]fstam=0(?:&|#|$)/.test(Q)) spk190.f179cur.timeScale *= (F.stamSpd[s] || 1);
            var pk = this.pl[i] && this.pl[i].userData.sk;
            if (pk && pk.f179cur && F.tell && F.tell[s] > 0) {
              pk._tell184 = { a: pk.f179cur, rate: pk.f179cur.timeScale, dur: F.tell[s], t: 0 };
            }
          }
          else if (m === 'whiffTurn') play(this, i, 'whiffTurn', { rate: 1 });
          else if (m === 'dodge') play(this, i, 'dodge');
          else if (m === 'charge') {
            // Coiled crouch frame (frame 6 of HeadlockHold) held while charging
            play(this, i, 'chargeCoil', { paused: true, hold: true, startTime: 5 / 24 });
          } else if (m === 'grab') {
            var isCounter = F.grKind && F.grKind[s] === 'counter';
            play(this, i, 'grab', { startTime: isCounter ? 0 : 5 / 24, rate: (isCounter ? 1.55 : 1.3) * ((F.stamSpd && !/[?&]fstam=0(?:&|#|$)/.test(Q)) ? (F.stamSpd[s] || 1) : 1) });
          } else if (m === 'holdPunch' && HLFULL187 && this.pl[i] && this.pl[i].userData.sk && this.pl[i].userData.sk._hlChain187) {
            // Already chained straight into the next cycle at the previous cycle's end.
            this.pl[i].userData.sk._hlChain187--;
          } else if (m === 'holdPunch') play(this, i, 'holdPunch', {
            next: { role: 'holdPose', opt: { paused: true, hold: true, startTime: 0 } }
          });
        }
        if (mn[s] !== S.mn[s]) {
          S.mn[s] = mn[s];
          if (mv[s] === 'miss') {
            var mk193 = this.pl[i] && this.pl[i].userData.sk;
            var mr193 = sd[s] ? 'punchMissRear' : 'punchMissLead';
            // An exhausted punch is already playing this stumble; let it continue without a jump.
            if (!(F.exh193 && F.exh193[s] >= 0 && mk193 && mk193.f179cur && mk193.f179role === mr193)) {
              play(this, i, mr193, { startTime: 7 / 24 });
            }
          } else if (mv[s] === 'grabFail') {
            stop(this, i);
          }
        }
      }

      // Headlock state transitions
      if (F.gr !== S.gr || (F.releaseN || 0) !== (S.releaseN || 0)) {
        var prevGr = S.gr;
        S.gr = F.gr;
        S.releaseN = F.releaseN || 0;
        if (F.gr >= 0) {
          var hs = F.grS >= 0 ? F.grS : (F.gr === F.a ? 0 : 1), vs = 1 - hs;
          play(this, fi[hs], 'holdPose', { paused: true, hold: true, startTime: 0 });
          play(this, fi[vs], 'grabbedEntry', {
            next: { role: 'grabbedLoop', opt: { hold: true } }
          });
        } else if (prevGr >= 0) {
          if (F.ph === 'end' && F.why === 'ko' && F.w >= 0) {
            blendToStance(this, fi[F.w]);
            if (KO186) freezeKO186(this, fi[1 - F.w]);
            else stop(this, fi[1 - F.w]);
          } else {
            blendToStance(this, fi[0]); blendToStance(this, fi[1]);
          }
        }
      }

      // Result events
      if (F.rn !== S.rn) {
        S.rn = F.rn;
        var d = 1 - F.rs, di = fi[d];
        var frozen186 = KO186 && F.ph === 'end' && F.why === 'ko' && d === 1 - F.w;
        if (frozen186) freezeKO186(this, di);
        if (F.res === 'hitH' || F.res === 'hitL') {
          if (!frozen186) play(this, di, F.res === 'hitH' ? 'hitRear' : 'hitLead');
          if (F.ph === 'end' || (F.res === 'hitH' && F.hp[d] < .45)) popHelmet(this, di, fi[F.rs], F.ph === 'end');
        } else if (F.res === 'stun') {
          if (frozen186) { /* Keep the pose from the moment of impact. */ }
          else if (API.slots.dizzy) play(this, di, 'dizzy', { hold: true });
          else play(this, di, 'hitRear');
          popHelmet(this, di, fi[F.rs], F.ph === 'end');
        } else if (F.res === 'holdHit') {
          if (F.ph === 'end' || F.hp[d] < .55) popHelmet(this, di, fi[F.rs], F.ph === 'end');
        }
        if (F.ph === 'end' && F.why === 'time') popHelmet(this, fi[1 - F.w], fi[F.w]);
      }

      if (API.slots.dizzy && F.stunUntil) {
        for (var s3 = 0; s3 < 2; s3++) {
          var p3 = this.pl[fi[s3]], k3 = p3 && p3.userData.sk;
          if (KO186 && F.ph === 'end' && F.why === 'ko' && s3 === 1 - F.w) continue;
          if (k3 && k3.f179role === 'dizzy' && F.t >= F.stunUntil[s3]) stop(this, fi[s3]);
        }
      }

      if (F.ph !== S.ph) {
        S.ph = F.ph;
        if (F.ph === 'end' && F.w >= 0) {
          var winner = this.pl[fi[F.w]], wk = winner && winner.userData.sk;
          if (!(F.headKO && wk && wk._blend184)) stop(this, fi[F.w]);
          if (F.why === 'ko' && !S.koPop) {
            S.koPop = 1;
            if (KO186) freezeKO186(this, fi[1 - F.w]);
            popHelmet(this, fi[1 - F.w], fi[F.w], true);
          }
        }
      }
    };

    // v0.9.190: the swan dive (?fkoanim=0 / ?fko=0 off) starts in fightPlace, then this freeze ran later in the
    // same frame (avPose) and paused it at ~frame 1, so the loser stood frozen until the fight ended.
    var KODIVE190 = !/[?&]fkoanim=0(?:&|#|$)/.test(Q) && !/[?&]fko=0(?:&|#|$)/.test(Q);
    function freezeKO186(view, i) {
      var Fz = view._f190F;
      if (KODIVE190 && Fz && Fz.v181 && Fz.why === 'ko' && (!Fz.headKO || !/[?&]fhlko=0(?:&|#|$)/.test(Q))) return;
      var p = view.pl[i], k = p && p.userData.sk;
      if (k && k.f179cur) {
        k.f179cur.paused = true; k.f179hold = true; k.f181next = null;
      }
    }

    function popHelmet(view, i, from, force) {
      try {
        if (!view.helmParts || !view.helmProp) return;
        var p = view.pl[i], k = p && p.userData.sk; if (!k) return;
        var hp = view.helmParts(k); if (!hp) return;
        var R = view.hlm || (view.hlm = { d: {}, o: {}, props: [] }); if (R.o[i]) return;
        var O = R.o[i] = { t: 0, ph: 'held' };
        var g = view.helmProp(hp.h); hp.h.forEach(function (o) { o.visible = false; });
        var fp = view.pl[from] ? view.pl[from].position : p.position;
        var dx = p.position.x - fp.x, dz = p.position.z - fp.z, L = Math.hypot(dx, dz) || 1;
        var sp = force ? .55 : .38;
        O.h = { g: g, kind: 'h', i: i,
          v: [dx / L * sp + (Math.random() - .5) * .15, .55 + Math.random() * .2, dz / L * sp + (Math.random() - .5) * .15],
          w: [(Math.random() - .5) * 14, (Math.random() - .5) * 14, (Math.random() - .5) * 14] };
        R.props.push(O.h); API.helmets = (API.helmets || 0) + 1;
      } catch (e) { console.warn('[f181 helmet]', e); }
    }
    API.popHelmet = popHelmet;

    var oHud = P.fightHud;
    var STAMHUD190 = !/[?&]fstam=0(?:&|#|$)/.test(Q);
    function stamHud190(view, F) {
      var h = view.ftHud; if (!h) return;
      var row = h.querySelector('#bh190-stam');
      if (!STAMHUD190 || !F || !F.v181 || !F.stam) { if (row) row.style.display = 'none'; return; }
      if (!row) {
        row = D.createElement('div'); row.id = 'bh190-stam';
        row.style.cssText = 'display:flex;gap:4%;margin-top:3px';
        row.innerHTML = '<div style="flex:1;height:5px;border-radius:3px;background:#0008;overflow:hidden;border:1px solid #fff6"><div id="bh190s0" style="height:100%;width:100%;float:right;background:#ffd24a"></div></div><div style="flex:1;height:5px;border-radius:3px;background:#0008;overflow:hidden;border:1px solid #fff6"><div id="bh190s1" style="height:100%;width:100%;background:#ffd24a"></div></div>';
        var bars = h.querySelector('#ftb0'); var host = bars && bars.parentNode && bars.parentNode.parentNode;
        if (host && host.parentNode === h) h.insertBefore(row, host.nextSibling); else h.appendChild(row);
      }
      row.style.display = 'flex';
      var lt = B.TR[F.a].t === 0 ? 0 : 1; var sl = view.ftSideL ? view.ftSideL(F) : null; if (sl != null) lt = sl;
      var sL = lt === 0 ? F.stam[0] : F.stam[1], sR = lt === 0 ? F.stam[1] : F.stam[0];
      var e0 = row.querySelector('#bh190s0'), e1 = row.querySelector('#bh190s1');
      e0.style.width = (Math.max(0, Math.min(1, sL)) * 100).toFixed(1) + '%';
      e1.style.width = (Math.max(0, Math.min(1, sR)) * 100).toFixed(1) + '%';
      e0.style.background = sL < .3 ? '#ff7a4a' : '#ffd24a'; e1.style.background = sR < .3 ? '#ff7a4a' : '#ffd24a';
    }
    if (oHud) {
      P.fightHud = function (F, st) {
        oHud.call(this, F, st);
        try { stamHud190(this, F); } catch (e) {}
        var eb = D.getElementById('bh184-escape-tv');
        var showEscape = !!(F && F.v181 && F.ph === 'fight' && F.gr >= 0 && this.ftHud);
        if (!showEscape) { if (eb) eb.style.display = 'none'; }
        else {
          if (!eb) {
            eb = D.createElement('div'); eb.id = 'bh184-escape-tv';
            eb.style.cssText = 'display:none;width:150px;margin:5px auto 0;padding:3px 6px;box-sizing:border-box;border-radius:7px;background:rgba(8,12,24,.78);font:700 11px/1.2 system-ui,sans-serif;text-align:center;color:#bff8ff;pointer-events:none';
            eb.innerHTML = '<div>ESCAPE</div><div style="height:6px;margin-top:2px;border-radius:4px;background:#ffffff30;overflow:hidden"><div style="height:100%;width:0;background:#4df3ff;transform-origin:left center;transform:scaleX(0)"></div></div>';
            this.ftHud.appendChild(eb);
          }
          eb.style.display = 'block';
          eb.children[1].firstElementChild.style.transform = 'scaleX(' + Math.max(0, Math.min(1, F.escN || 0)) + ')';
        }
        if (!F || !F.v181 || !this.ftHud) return;
        var t = this.ftHud.querySelector('#ftt'); if (!t) return;
        if (F.ph !== 'fight') t.style.color = '';
        if (F.ph === 'intro') t.textContent = !/[?&]fintro=0(?:&|#|$)/.test(Q) ? '' : 'FIGHT!';
        else if (F.ph === 'end') {
          var w = F.w >= 0 ? F.w : 0, wi = w ? F.b : F.a;
          var tn = B.TR[wi].t === 0 ? 'WOLVES' : 'FOXES';
          t.textContent = (F.why === 'time' ? 'BREAK IT UP! ' : '') + tn + ' WIN THE FIGHT';
        } else {
          var rs = {
            hitH: 'HIT!', hitL: 'HIT!', miss: 'WHIFF! OFF BALANCE', whiff: 'WHIFF!',
            holdBreak: 'BREAK IT UP!',
            stun: 'STUNNED!', grab: 'HEADLOCK!', counterGrab: 'COUNTER HEADLOCK!',
            holdHit: 'HEADLOCK SHOT!', grabFail: 'GRAB MISSED!',
            pull: 'BROKE FREE!', stuck: 'TAP DODGE TO ESCAPE!'
          }[F.res] || '';
          var openTeams = [];
          for (var oi = 0; oi < 2; oi++) {
            var isOpen = F.open ? !!F.open[oi] : !!(B.F181.open && B.F181.open(F, oi));
            if (isOpen) {
              var who184 = oi ? F.b : F.a, team184 = B.TR[who184].t;
              var sim184 = root.BHT && root.BHT.sim;
              if (!sim184 || !sim184.ai || !sim184.ai[team184]) openTeams.push(team184 === 0 ? 'WOLVES' : 'FOXES');
            }
          }
          t.textContent = openTeams.length ? 'OPEN · ' + openTeams.join(' / ') + ' PUNCH' : (rs || 'FIGHT');
          t.style.color = openTeams.length ? '#8dffb5' : '';
        }
      };
    }
    return true;
  }

  // ---------------- PHONE PAD ----------------
  // Strictly two public buttons: PUNCH (with charge-ring fill + dodge-counter glow) and DODGE.
  function pad() {
    if (!/pad/.test(location.pathname) || D.getElementById('f179pad')) return;
    var css = D.createElement('style');
    css.textContent = '#fpad,#ftpad{display:none!important}'
      + '#f179pad{position:fixed;inset:0;z-index:26;pointer-events:none;display:none}'
      + '@keyframes f188intro{0%{transform:scale(.35);filter:brightness(2)}40%{transform:scale(1.15);filter:brightness(1.8)}70%{transform:scale(.96);filter:brightness(.85)}100%{transform:scale(1);filter:brightness(1)}}'
      + '.f179b.intro188{border-color:#fff7a8;animation:f188intro .48s ease-out 1}'
      + '.f179b{position:fixed;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:50%;pointer-events:auto;touch-action:none;'
      + 'border:3px solid rgba(255,255,255,.78);box-shadow:0 6px 20px rgba(0,0,0,.55);display:flex;flex-direction:column;align-items:center;'
      + 'justify-content:center;color:#fff;font:800 12px/1 system-ui;letter-spacing:.08em;text-shadow:0 2px 4px rgba(0,0,0,.7);'
      + 'transition:transform .07s,scale .2s ease-in-out,translate .2s ease-in-out,opacity .1s,box-shadow .12s;user-select:none;-webkit-user-select:none;overflow:visible}'
      + '.f179b.grow193{scale:1.3}'
      + '.f179b.on{transform:scale(.9)}.f179b svg.ico{width:54px;height:40px;display:block;filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))}'
      + '.f179b.flip svg.ico{transform:scaleX(-1)}.f179b.locked{opacity:.42}'
      + '.f179b.grabCue{box-shadow:0 0 22px #ffd84a,0 6px 20px rgba(0,0,0,.55);border-color:#ffd84a}'
      + '@keyframes f184open{0%{background:#087f4d;transform:scale(1)}35%{background:#16a765;transform:scale(1.1)}100%{background:#0c9658;transform:scale(1)}}'
      + '#f179p.openCue.on{animation:none;transform:scale(.9)}'
      + '#f179p.openCue{background:#0c9658;border-color:#8dffb5;box-shadow:0 0 22px #45f58b,0 6px 20px rgba(0,0,0,.55);animation:f184open .28s ease-out 1}'
      + '.f179b.escCue{box-shadow:0 0 22px #4df3ff,0 6px 20px rgba(0,0,0,.55);border-color:#4df3ff}'
      + '#f184escape{position:absolute;inset:0;border-radius:50%;overflow:hidden;pointer-events:none;display:none;z-index:0}'
      + '#f184escape>div{position:absolute;left:0;right:0;bottom:0;height:0;background:rgba(77,243,255,.72)}'
      + '#f179d>svg,#f179d>span{position:relative;z-index:1}'
      + '#f179ring{position:absolute;inset:-8px;width:112px;height:112px;pointer-events:none;transform:rotate(-90deg)}'
      + '#f179p{background:radial-gradient(circle at 35% 30%,#ff6b52,#b91c1c)}'
      + '#f179d{background:radial-gradient(circle at 35% 30%,#4fa3ff,#1d4ed8)}'
      + '#f179dev{position:fixed;right:8px;bottom:80px;z-index:40;font:700 13px system-ui;padding:8px 10px;border-radius:10px;background:#222;color:#fd5;border:1px solid #fd5}';
    D.head.appendChild(css);
    var el = D.createElement('div'); el.id = 'f179pad';
    var ringCirc = 2 * Math.PI * 50;
    var ringSvg = '<svg id="f179ring" viewBox="0 0 112 112">'
      + '<circle cx="56" cy="56" r="50" fill="none" stroke="rgba(255,216,74,.22)" stroke-width="6"/>'
      + '<circle id="f179ringFill" cx="56" cy="56" r="50" fill="none" stroke="#ffd84a" stroke-width="6" stroke-linecap="round" '
      + 'stroke-dasharray="' + ringCirc.toFixed(1) + '" stroke-dashoffset="' + ringCirc.toFixed(1) + '"/></svg>';
    var fistSvg = '<svg class="ico" viewBox="0 0 72 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'
      + '<rect x="6" y="13" width="24" height="22" rx="6" fill="rgba(255,255,255,.22)"/>'
      + '<path d="M13 13v9M19 13v9M25 13v9M10 35h16M30 24h28M49 14l11 10-11 10"/></svg>';
    var dodgeSvg = '<svg class="ico" viewBox="0 0 72 48" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">'
      + '<path d="M60 24H14M26 12L12 24l14 12"/></svg>';
    el.innerHTML = '<button class="f179b" id="f179p" type="button">' + ringSvg + fistSvg + '<span id="f179pl">PUNCH</span></button>'
      + '<button class="f179b" id="f179d" type="button">' + dodgeSvg + '<span id="f179dl">DODGE</span></button>';
    D.body.appendChild(el);
    var bp = D.getElementById('f179p'), bd = D.getElementById('f179d');
    var escapeMeter = D.createElement('div'); escapeMeter.id = 'f184escape';
    escapeMeter.setAttribute('role','meter'); escapeMeter.setAttribute('aria-label','Escape');
    escapeMeter.setAttribute('aria-valuemin','0'); escapeMeter.setAttribute('aria-valuemax','100');
    var escapeFill = D.createElement('div'); escapeMeter.appendChild(escapeFill); bd.insertBefore(escapeMeter, bd.firstChild);
    var bpl = D.getElementById('f179pl'), bdl = D.getElementById('f179dl');
    var ringFill = D.getElementById('f179ringFill'), ringEl = D.getElementById('f179ring');

    function send(a, h) { var P = root.BHP; if (!P || !P.send) return; P.send({ t: 'fight', a: a, h: h }); }
    // PUNCH sends h:true on pointerdown (instant punch + starts hold timer) and h:false on pointerup (releases charge grab)
    bp.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); bp.classList.add('on'); send('punch', true); }, { passive: false });
    var upP = function () { if (bp.classList.contains('on')) { bp.classList.remove('on'); send('punch', false); } };
    bp.addEventListener('pointerup', upP); bp.addEventListener('pointercancel', upP); bp.addEventListener('pointerleave', upP);

    bd.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); bd.classList.add('on'); send('dodge', true); }, { passive: false });
    var upD = function () { bd.classList.remove('on'); };
    bd.addEventListener('pointerup', upD); bd.addEventListener('pointercancel', upD);

    function proj(view, i) {
      var T = root.THREE, p = view && view.pl && view.pl[i]; if (!T || !p || !view.persp) return null;
      var v = new T.Vector3(); p.getWorldPosition(v); v.y += .045; view.persp.updateMatrixWorld(); v.project(view.persp);
      if (!isFinite(v.x) || !isFinite(v.y)) return null;
      return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight };
    }
    function place(btn, x, y) {
      var W = innerWidth, H = innerHeight, r = 50;
      x = Math.max(r, Math.min(W - r, x)); y = Math.max(H * .2 + r, Math.min(H - r - 70, y));
      btn.style.left = x + 'px'; btn.style.top = y + 'px';
    }

    // v0.9.193 context size: the button itself grows, so its hit area grows with it.
    // Independent CSS scale preserves the existing press and intro animations.
    var mood193 = { id: null, s: -1, rn: -1, received: [], dodge: -1, punch: -1 };
    function grow193(btn, other, on) {
      var tx = 0, ty = 0;
      if (on) {
        var x = parseFloat(btn.style.left) || 0, y = parseFloat(btn.style.top) || 0;
        var ox = parseFloat(other.style.left) || 0, oy = parseFloat(other.style.top) || 0;
        var vx = x - ox, vy = y - oy, dist = Math.hypot(vx, vy);
        // Keep a little space between the enlarged button and its neighbour.
        if (dist > 0 && dist < 114) {
          tx = vx / dist * (114 - dist); ty = vy / dist * (114 - dist);
        }
        var rad = 65;
        tx = clamp193(x + tx, rad, innerWidth - rad) - x;
        ty = clamp193(y + ty, rad, innerHeight - rad) - y;
      }
      btn.classList.toggle('grow193', !!on);
      var tr = on ? tx.toFixed(1) + 'px ' + ty.toFixed(1) + 'px' : '0px 0px';
      if (btn.style.translate !== tr) btn.style.translate = tr;
    }
    function clamp193(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function sizeButtons193(F, s, inHold, isHeld) {
      var M = mood193;
      if (M.id !== F.id || M.s !== s) {
        M = mood193 = { id: F.id, s: s, rn: F.rn, received: [], dodge: -1, punch: -1 };
      }
      var t = F.t;
      if (F.rn !== M.rn) {
        M.rn = F.rn;
        if (F.res === 'hitH' || F.res === 'hitL' || F.res === 'stun' || F.res === 'holdHit') {
          if (F.rs === s) {
            M.punch = t + 1.35; M.dodge = -1; M.received.length = 0;
          } else {
            M.punch = -1;
            M.received = M.received.filter(function (at) { return t - at <= 2.6; });
            M.received.push(t);
            if (M.received.length >= 2 || F.res === 'stun') M.dodge = t + 1.6;
          }
        }
      }
      var fight = F.ph === 'fight' && !/[?&]fbtnsize=0(?:&|#|$)/.test(Q);
      var d = fight && (isHeld || (!inHold && t < M.dodge));
      var p = fight && !d && (inHold ? !isHeld : t < M.punch);
      grow193(bp, bd, p); grow193(bd, bp, d);
    }

    var lastStunRn = -1;
    var INTRO188PAD = !/[?&]fintro=0(?:&|#|$)/.test(Q);
    var cue188 = { id: null, p: false, d: false, bell: false };
    function cueTone188(b, freq) {
      try {
        // Use the game's existing sound cue; keep vibration unchanged.
        var S = root.BHSFX; if (S && S.ting) S.ting(.6);
      } catch (e) {}
    }
    setInterval(function () {
      var P = root.BHP; if (!P) return;
      var F = P.sim ? P.sim.ft : (P.st && P.st.ft);
      var tm = P.team141 || 0;
      var mine = F && F.v181 && (B.TR[F.a].t === tm || B.TR[F.b].t === tm);
      var intro188 = !!(mine && F.ph === 'intro' && INTRO188PAD);
      var on = !!(mine && (F.ph === 'fight' || (intro188 && F.t > 2.0)));
      el.style.display = on ? 'block' : 'none';
      if (INTRO188PAD) {
        var bell188 = !!(on && F.ph === 'fight');
        var id188 = mine ? F.id : null;
        if (id188 !== cue188.id) {
          cue188 = { id: id188, p: false, d: false, bell: !!bell188 };
        }
        [bp, bd].forEach(function (b, q) {
          var shown = !intro188 || F.t > (q ? 2.25 : 2.0);
          b.style.visibility = shown ? '' : 'hidden';
          b.style.pointerEvents = intro188 ? 'none' : '';
          var key = q ? 'd' : 'p';
          if (intro188 && shown && !cue188[key]) {
            cue188[key] = true;
            b.classList.add('intro188');
            cueTone188(b, q ? 1100 : 880);
          }
          if (!shown || !on) b.classList.remove('intro188');
        });
        if (bell188 && !cue188.bell) {
          cue188.bell = true;
          [bp, bd].forEach(function (b) {
            b.classList.remove('intro188'); void b.offsetWidth; b.classList.add('intro188');
          });
          cueTone188(bp, 1320);
        }
      }
      if (!on) {
        bp.classList.remove('grow193'); bd.classList.remove('grow193');
        if (bp.style.translate !== '0px 0px') bp.style.translate = '0px 0px';
        if (bd.style.translate !== '0px 0px') bd.style.translate = '0px 0px';
        return;
      }
      var s = B.TR[F.a].t === tm ? 0 : 1, view = P.R3;
      var me = proj(view, s ? F.b : F.a), op = proj(view, s ? F.a : F.b);
      var W = innerWidth, H = innerHeight;
      if (!me || !op) { me = { x: W * .32, y: H * .55 }; op = { x: W * .68, y: H * .55 }; }
      var dir = op.x >= me.x ? 1 : -1, span = Math.abs(op.x - me.x);
      var y = Math.max(me.y, op.y) + 92;
      var px = me.x + dir * Math.max(58, Math.min(span * .55, 120));
      var dx = me.x - dir * 78;
      if (dir > 0 && dx < 50) dx = 50; if (dir < 0 && dx > W - 50) dx = W - 50;
      if (Math.abs(px - dx) < 100) px = dx + dir * 100;
      place(bp, px, y); place(bd, dx, y);
      bp.classList.toggle('flip', dir < 0); bd.classList.toggle('flip', dir < 0);

      var locked = (F.stumbleUntil && F.t < F.stumbleUntil[s]) || (F.stunUntil && F.t < F.stunUntil[s]);
      var inHold = F.gr >= 0;
      var isHeld = inHold && F.grS !== s;
      var chg = (F.chg && F.chg[s]) || 0;
      var charging = !inHold && !locked && (F.mv && F.mv[s] === 'charge');
      var dgReady = !inHold && !locked && F.mv && F.mv[s] === 'dodge' &&
        (F.dgWin ? !!F.dgWin[s] : ((F.t - F.mt[s]) >= B.F181.dodge.busy * (1 - B.F181.dodge.counterFrac) &&
        (F.t - F.mt[s]) < B.F181.dodge.busy + (B.F181.beat > 0 ? 0 : .06)));

      sizeButtons193(F, s, inHold, isHeld);
      bp.classList.toggle('locked', !!(locked || isHeld));
      bd.classList.toggle('locked', !!(locked || (inHold && !isHeld)));
      var openNow = !inHold && !locked && (F.open ? !!F.open[s] : !!(B.F181.open && B.F181.open(F, s)));
      openNow = openNow && !charging && !dgReady;
      bp.classList.toggle('grabCue', !!(charging || dgReady));
      bp.classList.toggle('openCue', openNow);
      bd.classList.toggle('escCue', !!isHeld);
      escapeMeter.style.display = isHeld ? 'block' : 'none';
      var escapePct = Math.round(Math.max(0, Math.min(1, F.escN || 0)) * 100);
      escapeFill.style.height = escapePct + '%';
      escapeMeter.setAttribute('aria-valuenow', String(escapePct));
      bpl.textContent = charging ? 'GRAB!' : (dgReady ? 'GRAB!' : (openNow ? 'OPEN' : 'PUNCH'));
      bdl.textContent = isHeld ? 'ESCAPE!' : 'DODGE';

      // Charge-ring fill on PUNCH button while held
      if (ringEl && ringFill) {
        var showRing = !inHold && !locked && chg > 0.02;
        ringEl.style.opacity = showRing ? '1' : '0';
        ringFill.setAttribute('stroke-dashoffset', (ringCirc * (1 - Math.max(0, Math.min(1, chg)))).toFixed(1));
      }

      if (F.res === 'stun' && F.rn !== lastStunRn) {
        lastStunRn = F.rn;
        try { if (root.navigator && root.navigator.vibrate) root.navigator.vibrate([80, 40, 120]); } catch (e) {}
      }
    }, 50);
  }

  // ---------------- v0.9.183 BUILT-IN PLAYTEST BUTTON ----------------
  var FIGHTBTN = !/[?&]fightbtn=0(?:&|#|$)/.test(Q);
  var IS_PAD = /pad/.test(location.pathname);
  var startButton = null, pendingUntil = 0;

  function startFightOnSim(s) {
    if (!s) return false;
    var ca = -1, cb = -1;
    for (var i = 0; i < 12; i++) if (B.TR[i].k === 'C') { if (i < 6) ca = i; else cb = i; }
    s.pause = 0; s.pg = 0; s.ftQ = [ca >= 0 ? ca : 3, cb >= 0 ? cb : 9];
    return true;
  }
  function visible(e) {
    if (!e) return false;
    if (e.checkVisibility) return e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && e.getBoundingClientRect().width > 0;
    var cs = getComputedStyle(e);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0;
  }
  function kidMode(s, local) {
    if (root.ZTP) {
      try {
        if (root.ZTP.mode() === 'kid' || root.ZTP.me().mode === 'kid') return true;
      } catch (e) {}
    }
    if (local) return !!s && !!s.zmode && s.zmode() === 'kid';
    return !!s && s.zm === 'kid';
  }
  var overlayIds = ['m141', 's123tv', 'bh108pause', 'ztpEnd', 'htPan', 'kjoin', 'ztppop'];
  function blockedByUi() {
    var M = B.MENU141;
    if (D.body.classList.contains('m141on') || (M && ['menu', 'blip', 'dive', 'hold'].indexOf(M.state) >= 0)) return true;
    if (root.BH108P && root.BH108P.paused) return true;
    if (root.BHI && root.BHI.on && root.BHI.on()) return true;
    return overlayIds.some(function (id) { return visible(D.getElementById(id)); });
  }
  function hostCanStart(s) {
    if (!FIGHTBTN || !s || !B.FT || !B.FT.on) return false;
    if (s.ft || s.ftQ || s.over >= 0 || kidMode(s, true)) return false;
    return !blockedByUi();
  }
  function tvCanStart() {
    var T = root.BHT;
    if (!T || T.demo || T.attract || T.reelSt === 1 || T.reelSt === 2 || T.reelSt === 4) return false;
    return hostCanStart(T.sim);
  }
  // Reuse the existing TV trigger, preserving who controls each team.
  function startPublicTvFight() {
    if (!tvCanStart()) return false;
    var s = root.BHT.sim, ai = s.ai;
    var result = startTvFight();
    s.ai = ai;
    return result && !!s.ft;
  }
  API.startFightOnSim = startFightOnSim;
  API.requestFight = function () {
    var G = IS_PAD ? root.BHP : root.BHT;
    if (!G || !G.sim || !hostCanStart(G.sim)) return false;
    if (!IS_PAD) return startPublicTvFight();
    return startFightOnSim(G.sim);
  };

  function stateForButton() {
    var G = IS_PAD ? root.BHP : root.BHT;
    if (!G) return null;
    if (!IS_PAD) {
      var mirror = G.fightMirror183 ? G.fightMirror183() : null;
      if (mirror) return mirror.send ? { G: G, s: mirror.s, remote: true, send: mirror.send } : null;
      if (root.BHDISPLAY && root.BHDISPLAY.mode === 'display-only') return null;
      return tvCanStart() ? { G: G, s: G.sim } : null;
    }
    if (G.sim) return hostCanStart(G.sim) ? { G: G, s: G.sim } : null;
    if (G.st && G.pad && G.pad.room && G.pad.send) return { G: G, s: G.st, remote: true, send: function (m) { G.pad.send(m); } };
    return null;
  }

  function canShow(c) {
    if (!c || !FIGHTBTN || !B.FT || !B.FT.on) return false;
    var s = c.s;
    if (visible(D.getElementById('fthud')) && c.G.R3 && c.s.ft) return false;
    if (!c.remote) return true;
    if (s.ft || s.fq183 || s.ov >= 0 || kidMode(s, false)) return false;
    if (s.rp || s.hlmode) return false;
    return !blockedByUi();
  }

  // Place the pill in unused header space, away from controls and scoreboards.
  var obstacleSelector = 'button,a,input,select,#score,#sc,#sc2,#bhScore,#bhLiveStats,#tv130,#ztpChip,#gstrip,#join,#ztppb,#ztppop,#bh109hints,#rpd,#tip,#mycol,#bhCam,.zlob';
  function positionButton() {
    var b = startButton, w = b.offsetWidth, h = b.offsetHeight;
    if (!w || !h) return;
    var W = innerWidth, H = innerHeight;
    var obstacles = [];
    D.querySelectorAll(obstacleSelector).forEach(function (e) {
      if (e === b || !visible(e)) return;
      var r;
      if (e.id === 'score' || e.id === 'sc' || e.id === 'sc2') {
        var range = D.createRange(); range.selectNodeContents(e);
        r = range.getBoundingClientRect();
        if (!r.width) return;
      } else r = e.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) return;
      if (e.id === 'join') {
        var kids = Array.prototype.filter.call(e.children, visible);
        if (kids.length) {
          kids.forEach(function (k) { var q = k.getBoundingClientRect(); if (q.width && q.height) obstacles.push(q); });
          return;
        }
      }
      obstacles.push(r);
    });
    var sl = 8, sr = 8, st = 8;
    var probe = D.getElementById('bh183safe');
    if (probe) {
      var ps = getComputedStyle(probe);
      sl = Math.max(8, parseFloat(ps.paddingLeft) || 0);
      sr = Math.max(8, parseFloat(ps.paddingRight) || 0);
      st = Math.max(8, parseFloat(ps.paddingTop) || 0);
    }
    var candidates = [];
    function add(x, y, cost) {
      x = Math.max(sl, Math.min(W - sr - w, x));
      y = Math.max(st, Math.min(H - h - 8, y));
      candidates.push([x, y, cost]);
    }
    var chip = D.getElementById('ztpChip'), fb = D.getElementById('fbBtn');
    if (W <= 600 || (IS_PAD && H > W)) {
      var left = chip && visible(chip) ? chip.getBoundingClientRect().right + 6 : sl;
      var right = fb && visible(fb) ? fb.getBoundingClientRect().left - 6 : W - sr;
      var row = chip && visible(chip) ? chip.getBoundingClientRect() : null;
      var cy = row ? row.top + row.height / 2 : st + 58;
      add((left + right - w) / 2, cy - h / 2, 0);
      add((W - w) / 2, cy - h / 2, .2);
    } else {
      add(sl + 232, st + 6, 0);
      var inv = D.getElementById('zinvB');
      if (inv && visible(inv)) {
        var ir = inv.getBoundingClientRect();
        add(ir.right + 10, ir.top + (ir.height - h) / 2, .3);
      }
      add(sl + 12, H - h - 150, .5);
    }
    for (var y = st; y <= Math.min(H - h - 8, 180); y += 8) {
      for (var x = sl; x <= W - sr - w; x += 8) add(x, y, 2 + y / 100 + Math.abs(x + w / 2 - W / 2) / 1000);
    }
    var best = null, bestScore = Infinity;
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i], score = c[2];
      if (score >= bestScore) continue;
      for (var j = 0; j < obstacles.length; j++) {
        var o = obstacles[j];
        var ox = Math.min(c[0] + w + 4, o.right) - Math.max(c[0] - 4, o.left);
        var oy = Math.min(c[1] + h + 4, o.bottom) - Math.max(c[1] - 4, o.top);
        if (ox > 0 && oy > 0) score += 100 + ox * oy;
      }
      if (score < bestScore) { bestScore = score; best = c; }
      if (bestScore === 0) break;
    }
    if (best) {
      var lx = Math.round(best[0]) + 'px', ty = Math.round(best[1]) + 'px';
      if (b.style.left !== lx) b.style.left = lx;
      if (b.style.top !== ty) b.style.top = ty;
    }
  }

  var lastPosition = 0;
  function updateStartButton(force) {
    if (!startButton) return;
    var c = stateForButton(), show = canShow(c);
    var now = Date.now();
    if (c && c.s && c.s.ft) pendingUntil = 0;
    if (pendingUntil && now >= pendingUntil) pendingUntil = 0;
    if (pendingUntil) show = false;
    var was = startButton.style.display;
    startButton.style.display = show ? 'inline-flex' : 'none';
    if (show && (force || was !== 'inline-flex' || now - lastPosition > 400)) {
      lastPosition = now;
      positionButton();
    }
  }
  function mountStartButton() {
    if (!FIGHTBTN || !B.FT || !B.FT.on || startButton) return;
    if (!/^(pad|index)(\.html|_)/.test(location.pathname.split('/').pop() || 'index.html')) return;
    var st = D.createElement('style');
    st.textContent = '#bhStartFight{position:fixed;left:50%;top:52px;z-index:20;display:none;align-items:center;justify-content:center;box-sizing:border-box;height:30px;margin:0;padding:0 12px;border-radius:999px;border:1px solid rgba(226,184,74,.5);background:rgba(10,12,24,.78);color:#f3dc95;font:600 12px/1 system-ui,-apple-system,sans-serif;letter-spacing:.02em;white-space:nowrap;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}'
      + '#bhStartFight:hover{background:rgba(30,30,45,.95)}#bhStartFight:focus-visible{outline:2px solid #fff;outline-offset:2px}'
      + 'body.m141on #bhStartFight{display:none!important}'
      + '#bh183safe{position:fixed;visibility:hidden;pointer-events:none;width:0;height:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}';
    D.head.appendChild(st);
    var probe = D.createElement('div'); probe.id = 'bh183safe'; D.body.appendChild(probe);
    startButton = D.createElement('button');
    startButton.id = 'bhStartFight'; startButton.type = 'button';
    startButton.textContent = 'Start fight';
    startButton.title = 'Start a fight (playtest control)';
    D.body.appendChild(startButton);
    ['pointerdown','pointerup','pointermove','touchstart','touchmove','touchend','mousedown','mouseup'].forEach(function (k) {
      startButton.addEventListener(k, function (e) { e.stopPropagation(); }, { passive: true });
    });
    startButton.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var c = stateForButton();
      if (!canShow(c) || pendingUntil > Date.now()) { updateStartButton(true); return; }
      if (c.remote) {
        c.send({ t: 'bh183fight' });
        pendingUntil = Date.now() + 2000;
      } else API.requestFight();
      startButton.blur();
      updateStartButton(true);
    });
    setInterval(function () { updateStartButton(false); }, 100);
    root.addEventListener('resize', function () { updateStartButton(true); });
    updateStartButton(true);
  }

  // ---------------- TV DEV & ?fightnow=1 ----------------
  function startTvFight() {
    var T = root.BHT; if (!T || !T.sim) return false;
    var s = T.sim;
    if (T.demo || T.attract) {
      if (T.devPlay) T.devPlay();
      else if (T.startWatch) T.startWatch();
    }
    if (B.MENU141) {
      B.MENU141.state = 'play';
      ['m141', 'zlob'].forEach(function (cls) {
        D.querySelectorAll('#' + cls + ', .' + cls).forEach(function (el) { el.style.display = 'none'; });
      });
    }
    var big = D.getElementById('big'); if (big) big.style.display = 'none';
    D.querySelectorAll('button').forEach(function (b) {
      if (/show the rink/i.test(b.textContent || '') && b.offsetParent !== null) { try { b.click(); } catch (e) {} }
    });
    if (Object.prototype.hasOwnProperty.call(s, 'step')) delete s.step;
    var ca = -1, cb = -1;
    for (var i = 0; i < 12; i++) if (B.TR[i].k === 'C') { if (i < 6) ca = i; else cb = i; }
    if (ca < 0) ca = 3; if (cb < 0) cb = 9;
    s.pause = 0; s.pg = 0; s.ai = [true, true];
    s.fightStart(ca, cb);
    return true;
  }
  API.startTvFight = startTvFight;

  function tvdev() {
    if (/pad/.test(location.pathname)) return;
    if (FIGHTNOW) {
      var fTries = 0, fIv = setInterval(function () {
        fTries++;
        var T = root.BHT;
        if (T && T.sim && T.R3 && T.R3.pl && T.R3.pl.length >= 12) {
          clearInterval(fIv);
          setTimeout(function () {
            if (!T.sim.ft) startTvFight();
          }, 400);
        } else if (fTries > 200) {
          clearInterval(fIv);
        }
      }, 100);
    }
  }

  var tries = 0, iv = setInterval(function () { tries++; var ok = hookView(); if ((ok && root.Bubble3D.prototype._f181) || tries > 200) clearInterval(iv); }, 50);
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () { pad(); tvdev(); mountStartButton(); }); else { pad(); tvdev(); mountStartButton(); }
})(window);


/* v0.9.187 MUTUAL GRAB WHIFF */
(function (root) {
  'use strict';
  var Q = String(root.location ? root.location.search : '');
  if (/[?&]fwhiff=0(?:&|#|$)/.test(Q)) return;
  var R3 = root.Bubble3D; if (!R3 || !R3.prototype || !R3.prototype.fightPlace) return;
  var API = root.BHFIGHT181;
  var TURN = [0, 7, 22, 36, 45, 48, 46, 44, 41, 33, 19, 0, -23, -49, -74, -98, -119, -135, -146, -152, -157, -162, -166, -170, -174, -177, -179, -182, -183, -184, -185, -185, -185, -184, -183, -183, -182, -181, -180, -180];
  var FPS = 24, PASS = 0.55, YBLEND = 0.22;
  function turnAt(t) {
    var f = t * FPS; if (f <= 0) return 0; if (f >= 39) return 180;
    var i = Math.floor(f), u = f - i;
    return -(TURN[i] + (TURN[i + 1] - TURN[i]) * u);
  }
  function smooth(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
  function angDiff(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  var HOME188 = !/[?&]fhome=0(?:&|#|$)/.test(Q);
  var W = { sign: 1 };
  if (API) API.whiff187 = W;

  function whiff187(view, st, dt) {
    var F = st && st.ft, C = view.ftC;
    if (!F || !F.v181 || !C || !C.p) return;
    dt = Math.max(0, Math.min(.05, dt || 0));
    var fi = [F.a, F.b];
    if (C._w187id !== F.id) {
      C._w187id = F.id; C._w187n = F.whiffN187 || 0; C._w187 = null; C._w187yaw = [0, 0];
      C._w187blend = [null, null];
    }
    var swap = F.swap187 ? 1 : 0;
    if ((F.whiffN187 || 0) !== C._w187n) {
      C._w187n = F.whiffN187 || 0;
      C._w187 = { t: 0, from: F.whiffFrom187 ? 1 : 0, to: swap };
    }
    var side;
    if (C._w187) {
      C._w187.t += dt;
      var fromS = C._w187.from ? -1 : 1, toS = C._w187.to ? -1 : 1;
      side = fromS + (toS - fromS) * smooth(C._w187.t / PASS);
      if (C._w187.t > PASS + 0.05 && F.mv[0] !== 'whiffTurn' && F.mv[1] !== 'whiffTurn') C._w187 = null;
    } else side = swap ? -1 : 1;

    var ux = Math.sin(C.a + (C.tw || 0)), uy = Math.cos(C.a + (C.tw || 0));
    var sx = uy, sy = -ux;
    var settled = swap ? Math.PI : 0;
    var gap = Math.hypot(C.p[0][0] - C.p[1][0], C.p[0][1] - C.p[1][1]) / 2 || .03;
    for (var q = 0; q < 2; q++) {
      var p = view.pl[fi[q]], k = p && p.userData.sk; if (!p) continue;
      var base = (q ? Math.PI : 0) - C.a - (C.tw || 0);
      var turning = F.mv[q] === 'whiffTurn' && F.ph === 'fight';
      var bl = C._w187blend;
      var target;
      if (turning) {
        target = C._w187 ? (C._w187.from ? Math.PI : 0) : settled;
        C._w187yaw[q] = target;
        bl[q] = null;
        if (k) {
          k._w187was = 1;
          k._w187clipT = (k.f179cur && k.f179role === 'whiffTurn') ? k.f179cur.time : Math.max(0, F.t - F.mt[q]);
        }
      } else {
        if (k && k._w187was) {
          bl[q] = { t: 0, from: C._w187yaw[q], mid: C._w187yaw[q] + W.sign * turnAt(k._w187clipT || 0) * Math.PI / 180 };
          k._w187was = 0;
        }
        if (bl[q]) {
          bl[q].t += dt;
          var e = smooth(bl[q].t / YBLEND);
          var mid = bl[q].mid;
          target = bl[q].from + angDiff(mid - bl[q].from) * e;
          if (bl[q].t > YBLEND) {
            var e2 = Math.min(1, (bl[q].t - YBLEND) / .3);
            target = mid + angDiff(settled - mid) * smooth(e2);
            if (e2 >= 1) bl[q] = null;
          }
        } else {
          var cur = C._w187yaw[q];
          target = cur + angDiff(settled - cur) * Math.min(1, dt * 10);
          if (Math.abs(angDiff(settled - target)) < .002) target = settled;
        }
        C._w187yaw[q] = target;
      }

      // v0.9.188: once the pass is done the stage is re-homed on the new sides (stage185), so the
      // settled mirror is no longer applied here. During the pass the placement is computed from the
      // stage slot, not from the current position, so running twice in one frame no longer undoes itself.
      if (HOME188 && F.gr < 0 && F.ph !== 'end' && C._w187 && C._w187.t < PASS) {
        var sgA = q ? 1 : -1;
        var latA = Math.sin(Math.PI * C._w187.t / PASS) * .024 * sgA * (C._w187.to ? 1 : -1);
        var alongA = sgA * gap * side;
        var Sx = C._s185 && C._s185[q];
        var offA = 0, offL = 0;
        if (Sx) { offA = Sx.o * (q ? -1 : 1); offL = Sx.l; }
        p.position.z = C.x + ux * alongA + sx * latA + (ux * offA + sx * offL) * side;
        p.position.x = C.y + uy * alongA + sy * latA + (uy * offA + sy * offL) * side;
      } else if (!HOME188 && F.gr < 0 && F.ph !== 'end' && (C._w187 || side < 0)) {
        var pos = C.p[q];
        var sg = q ? 1 : -1;
        var lat = 0;
        if (C._w187 && C._w187.t < PASS) lat = Math.sin(Math.PI * C._w187.t / PASS) * .024 * sg * (C._w187.to ? 1 : -1);
        var along = sg * gap * side;
        var offx = p.position.z - pos[0], offy = p.position.x - pos[1];
        p.position.z = C.x + ux * along + sx * lat + offx * side;
        p.position.x = C.y + uy * along + sy * lat + offy * side;
      }
      if (C._w187 || swap || Math.abs(target) > 1e-4 || bl[q]) p.rotation.set(0, base + target, 0);
    }
  }
  // Applied right before the draw (after skPose/legs), otherwise later passes undo the placement.
  // headlock186 is installed by the fight-view hook on a timer, so wait for it.
  var tries187 = 0, iv187 = setInterval(function () {
    tries187++;
    if (R3.prototype.headlock186 && !R3.prototype._w187hook) {
      R3.prototype._w187hook = 1;
      var oHL2 = R3.prototype.headlock186;
      R3.prototype.headlock186 = function () {
        oHL2.apply(this, arguments);
        try { whiff187(this, this._stkSt, this._dt || 1 / 60); } catch (e) { if (!this._w187e) { this._w187e = 1; console.warn('[f187 whiff]', e); } }
        try { if (root.BHFIGHTLIFE193) root.BHFIGHTLIFE193.late(this); } catch (e) { if (!this._f193e) { this._f193e = 1; console.warn('[f193 late]', e); } }
      };
    }
    if (R3.prototype._w187hook || tries187 > 200) clearInterval(iv187);
  }, 50);
  var oHL = null;
  R3.prototype.headlock186 = function () {
    if (oHL) oHL.apply(this, arguments);
    try { whiff187(this, this._stkSt, this._dt || 1 / 60); } catch (e) { if (!this._w187e) { this._w187e = 1; console.warn('[f187 whiff]', e); } }
    try { if (root.BHFIGHTLIFE193) root.BHFIGHTLIFE193.late(this); } catch (e) { if (!this._f193e) { this._f193e = 1; console.warn('[f193 late]', e); } }
  };
  if (!oHL) {
    var oFP = R3.prototype.fightPlace;
    R3.prototype.fightPlace = function (st, dt) {
      var r = oFP.apply(this, arguments);
      try { whiff187(this, st, dt); } catch (e) { if (!this._w187e) { this._w187e = 1; console.warn('[f187 whiff]', e); } }
      return r;
    };
  }
})(window);
