/* Bubble Hockey v0.9.181 FIGHT LAYER (view + phone pad + TV fightnow).
   ANIMATION SLOTS: BHFIGHT181.slots maps a fight role to a clip.
   Stand-ins easy to swap by filename:
     - punchMissL: currently mirrors HP_punch_high_R_miss_v01.glb (set url to HP_punch_high_L_miss_v01.glb & mirror:0 when ready)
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
  var DEV = /[?&]dev=1/.test(Q);
  var FIGHTNOW = /[?&]fightnow=1/.test(Q);
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=([\\-\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }

  var API = root.BHFIGHT181 = root.BHFIGHT179 = {
    clips: {
      stance:       { url: 'anim/v02/HP_fight_stance_v01.glb', loop: 1 },
      punchL2:      { url: 'anim/v03/HP_punch_high_L_v02.glb' },
      punchR2:      { url: 'anim/v03/HP_punch_high_R_v02.glb' },
      punchMissR:   { url: 'anim/v04/HP_punch_high_R_miss_v01.glb' },
      punchMissL:   { url: 'anim/v04/HP_punch_high_R_miss_v01.glb', mirror: 1 },
      hitL2:        { url: 'anim/v03/HP_hit_L_head_v02.glb' },
      hitR2:        { url: 'anim/v03/HP_hit_R_head_v02.glb' },
      dodge3:       { url: 'anim/v04/HP_dodge_v03.glb' },
      grabScramble: { url: 'anim/v04/HP_headlock_hold_v03.glb' },
      grabbedEntry: { url: 'anim/v04/HP_grabbed_entry_v03.glb' },
      grabbedLoop:  { url: 'anim/v04/HP_grabbed_loop_v03.glb', loop: 1 },
      hlPunch:      { url: 'anim/v04/HP_headlock_punch_v03.glb' },
      dizzy:        { url: 'anim/v04/HP_dizzy_v01.glb', loop: 1, lazy: 1 }
    },
    slots: {
      punchLead: 'punchL2', punchRear: 'punchR2',
      punchMissLead: 'punchMissL', punchMissRear: 'punchMissR',
      dodge: 'dodge3',
      hitLead: 'hitL2', hitRear: 'hitR2',
      chargeCoil: 'grabScramble',
      grab: 'grabScramble',
      grabbedEntry: 'grabbedEntry', grabbedLoop: 'grabbedLoop',
      holdPose: 'hlPunch', holdPunch: 'hlPunch',
      dizzy: null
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
      Object.keys(API.clips).forEach(function (n) {
        var c = API.clips[n]; if (c.lazy && !roleUses(n)) return;
        new THREE.GLTFLoader().load(c.url, function (g) {
          if (!g.animations.length) return;
          clips[n] = new THREE.AnimationClip('f179_' + n, -1, [].concat.apply([], g.animations.map(function (a) { return a.tracks; })));
          API.log.push('loaded ' + n + ' ' + clips[n].duration.toFixed(2) + 's');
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
          var live = holdPose || loop ? a.isRunning() : (a.isRunning() && a.time < a.getClip().duration - .001);
          if (live) {
            a.setEffectiveWeight(1);
            var A = k.av || {};
            for (var bn in k.wb) if (A[bn]) A[bn].setEffectiveWeight(0);
            if (k.one) k.one.setEffectiveWeight(0);
          } else if (!loop && !holdPose) {
            a.stop();
            setMirror(k, false);
            var nextRole = k.f181next;
            k.f179cur = null; k.f179role = null; k.f181next = null;
            if (nextRole && k._f181v) play(k._f181v, k._f181i, nextRole.role, nextRole.opt);
          }
        }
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
      var p = view.pl[i], k = p && p.userData.sk; if (!k || !k.av) return;
      var n = API.slots[role] || role; if (!n) return;
      var a = action(k, n); if (!a) return;
      if (k.f179cur && k.f179cur !== a) k.f179cur.stop();
      var cfg = API.clips[n] || {};
      setMirror(k, !!cfg.mirror);
      a.reset();
      a.time = (opt && opt.startTime) || 0;
      a.timeScale = (opt && opt.rate != null) ? opt.rate : (API.rate[n] || 1);
      a.paused = !!(opt && opt.paused);
      a.setEffectiveWeight(1);
      a.play();
      k.f179cur = a; k.f179role = role; k.mix._f179k = k;
      k.f179hold = !!(opt && opt.hold);
      k.f181next = (opt && opt.next) || null;
      k._f181v = view; k._f181i = i;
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
    API.play = play; API.stop = stop;

    // Hook fightPlace: headlock root alignment + readable coil/charge pose + procedural dizzy wobble
    var oPlace = P.fightPlace;
    if (oPlace) {
      P.fightPlace = function (st, dt) {
        var r = oPlace.call(this, st, dt);
        try {
          var F = st && st.ft, C = this.ftC;
          if (!F || !F.v181 || !C) return r;
          var fi = [F.a, F.b];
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
        return r;
      };
    }

    var oAv = P.avPose;
    P.avPose = function (st, dt, chk) {
      var F = st && st.ft, on = !!(F && F.v181);
      if (on) { loadClips(); if (this.ftOne) { this.ftOne = {}; } }
      var r = oAv.call(this, st, dt, chk);
      try { this.f179Anim(st, dt); } catch (e) { if (!this._f179e) { this._f179e = 1; console.warn('[f181 anim]', e); } }
      return r;
    };

    P.f179Anim = function (st, dt) {
      var F = st && st.ft, S = this._f179s || (this._f179s = {});
      if (!F || !F.v181) {
        if (S.id != null) { if (S.a != null) { stop(this, S.a); stop(this, S.b); } S.id = null; }
        return;
      }
      if (S.id !== F.id) {
        S.id = F.id; S.a = F.a; S.b = F.b;
        S.n = F.n.slice(); S.mn = (F.mn || [0, 0]).slice();
        S.rn = F.rn; S.gr = F.gr; S.ph = F.ph; S.koPop = 0;
      }
      var fi = [F.a, F.b], mv = F.mv || ['', ''], sd = F.sd || [0, 0], mn = F.mn || [0, 0];

      for (var s = 0; s < 2; s++) {
        var i = fi[s];
        if (F.n[s] !== S.n[s]) {
          S.n[s] = F.n[s];
          var m = mv[s];
          if (m === 'punch') play(this, i, sd[s] ? 'punchRear' : 'punchLead');
          else if (m === 'dodge') play(this, i, 'dodge');
          else if (m === 'charge') {
            // Coiled crouch frame (frame 6 of HeadlockHold) held while charging
            play(this, i, 'chargeCoil', { paused: true, hold: true, startTime: 5 / 24 });
          } else if (m === 'grab') {
            var isCounter = F.grKind && F.grKind[s] === 'counter';
            play(this, i, 'grab', { startTime: isCounter ? 0 : 5 / 24, rate: isCounter ? 1.55 : 1.3 });
          } else if (m === 'holdPunch') play(this, i, 'holdPunch', {
            next: { role: 'holdPose', opt: { paused: true, hold: true, startTime: 0 } }
          });
        }
        if (mn[s] !== S.mn[s]) {
          S.mn[s] = mn[s];
          if (mv[s] === 'miss') {
            play(this, i, sd[s] ? 'punchMissRear' : 'punchMissLead', { startTime: 7 / 24 });
          } else if (mv[s] === 'grabFail') {
            stop(this, i);
          }
        }
      }

      // Headlock state transitions
      if (F.gr !== S.gr) {
        var prevGr = S.gr;
        S.gr = F.gr;
        if (F.gr >= 0) {
          var hs = F.grS >= 0 ? F.grS : (F.gr === F.a ? 0 : 1), vs = 1 - hs;
          play(this, fi[hs], 'holdPose', { paused: true, hold: true, startTime: 0 });
          play(this, fi[vs], 'grabbedEntry', {
            next: { role: 'grabbedLoop', opt: { hold: true } }
          });
        } else if (prevGr >= 0) {
          stop(this, fi[0]); stop(this, fi[1]);
        }
      }

      // Result events
      if (F.rn !== S.rn) {
        S.rn = F.rn;
        var d = 1 - F.rs, di = fi[d];
        if (F.res === 'hitH' || F.res === 'hitL') {
          play(this, di, F.res === 'hitH' ? 'hitRear' : 'hitLead');
          if (F.ph === 'end' || (F.res === 'hitH' && F.hp[d] < .45)) popHelmet(this, di, fi[F.rs], F.ph === 'end');
        } else if (F.res === 'stun') {
          if (API.slots.dizzy) play(this, di, 'dizzy', { hold: true });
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
          if (k3 && k3.f179role === 'dizzy' && F.t >= F.stunUntil[s3]) stop(this, fi[s3]);
        }
      }

      if (F.ph !== S.ph) {
        S.ph = F.ph;
        if (F.ph === 'end' && F.w >= 0) {
          stop(this, fi[F.w]);
          if (F.why === 'ko' && !S.koPop) { S.koPop = 1; popHelmet(this, fi[1 - F.w], fi[F.w], true); }
        }
      }
    };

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
    if (oHud) {
      P.fightHud = function (F, st) {
        oHud.call(this, F, st);
        if (!F || !F.v181 || !this.ftHud) return;
        var t = this.ftHud.querySelector('#ftt'); if (!t) return;
        if (F.ph === 'intro') t.textContent = 'FIGHT!';
        else if (F.ph === 'end') {
          var w = F.w >= 0 ? F.w : 0, wi = w ? F.b : F.a;
          var tn = B.TR[wi].t === 0 ? 'WOLVES' : 'FOXES';
          t.textContent = (F.why === 'time' ? 'BREAK IT UP! ' : '') + tn + ' WIN THE FIGHT';
        } else {
          var rs = {
            hitH: 'HIT!', hitL: 'HIT!', miss: 'WHIFF! OFF BALANCE',
            stun: 'STUNNED!', grab: 'HEADLOCK!', counterGrab: 'COUNTER HEADLOCK!',
            holdHit: 'HEADLOCK SHOT!', grabFail: 'GRAB MISSED!',
            pull: 'BROKE FREE!', stuck: 'TAP DODGE TO ESCAPE!'
          }[F.res] || '';
          t.textContent = rs || 'FIGHT';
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
      + '.f179b{position:fixed;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:50%;pointer-events:auto;touch-action:none;'
      + 'border:3px solid rgba(255,255,255,.78);box-shadow:0 6px 20px rgba(0,0,0,.55);display:flex;flex-direction:column;align-items:center;'
      + 'justify-content:center;color:#fff;font:800 12px/1 system-ui;letter-spacing:.08em;text-shadow:0 2px 4px rgba(0,0,0,.7);'
      + 'transition:transform .07s,opacity .1s,box-shadow .12s;user-select:none;-webkit-user-select:none;overflow:visible}'
      + '.f179b.on{transform:scale(.9)}.f179b svg.ico{width:54px;height:40px;display:block;filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))}'
      + '.f179b.flip svg.ico{transform:scaleX(-1)}.f179b.locked{opacity:.42}'
      + '.f179b.grabCue{box-shadow:0 0 22px #ffd84a,0 6px 20px rgba(0,0,0,.55);border-color:#ffd84a}'
      + '.f179b.escCue{box-shadow:0 0 22px #4df3ff,0 6px 20px rgba(0,0,0,.55);border-color:#4df3ff}'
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

    var lastStunRn = -1;
    setInterval(function () {
      var P = root.BHP; if (!P) return;
      var F = P.sim ? P.sim.ft : (P.st && P.st.ft);
      var tm = P.team141 || 0;
      var mine = F && F.v181 && (B.TR[F.a].t === tm || B.TR[F.b].t === tm);
      var on = !!(mine && F.ph === 'fight');
      el.style.display = on ? 'block' : 'none';
      if (!on) return;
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
      var dgReady = !inHold && !locked && ((F.dgWin && F.dgWin[s]) || (F.mv && F.mv[s] === 'dodge' && (F.t - F.mt[s]) >= B.F181.dodge.busy * (1 - B.F181.dodge.counterFrac)));

      bp.classList.toggle('locked', !!(locked || isHeld));
      bd.classList.toggle('locked', !!(locked || (inHold && !isHeld)));
      bp.classList.toggle('grabCue', !!(charging || dgReady));
      bd.classList.toggle('escCue', !!isHeld);
      bpl.textContent = charging ? 'GRAB!' : (dgReady ? 'GRAB!' : 'PUNCH');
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
