/* Bubble Hockey v0.9.150 — Consolidated Unified Lobby, HUD, Controls & Haptics */

/* ---- v0984.js ---- */
/* v0.9.84: setup tutorial cards, lobby toy, shorter punchy goal replays.
   ?tutcards=0  hide the drifting setup cards
   ?lobbytoy=0  disable grab/fling-off-pegs in the lobby / faceoff wait
   ?repframe=0  old replay camera framing (lengths still halved)
*/
(function (root) {
  'use strict';
  var q = location.search || '';
  function off(n) { return new RegExp('[?&]' + n + '=0(?:&|$)').test(q); }
  var TUT_ON = !off('tutcards'), TOY_ON = !off('lobbytoy'), NEW_FRAME = !off('repframe');

  var CARDS = [
    { id: 'bodycheck', pose: 'HP_bodyCheckFront', pose2: 'HP_tenseGlide',
      cap: 'Slide while holding to body check' },
    { id: 'pokecheck', pose: 'HP_tenseGlide', pose2: 'HP_idleGlide',
      cap: 'Tap to poke check' },
    { id: 'slapshot', pose: 'HP_idleGlide',
      cap: 'Taps always shoot, one-timers to the center are automatic' },
    { id: 'glove', pose: 'G_padL', pose2: 'G_ready',
      cap: 'Take control of your goaltender for nuanced saves, or trust your goalie' }
  ];
  // Swap in a pre-rendered PNG later: CARDS[i].img = 'tut/card_bodycheck.png'

  /* ---------- tutorial cards + bottom option buttons ---------- */
  function cssTut() {
    if (document.getElementById('ztpTutCss')) return;
    var s = document.createElement('style'); s.id = 'ztpTutCss';
    s.textContent =
      '#ztpTut{position:fixed;inset:0;z-index:12000;background:#030304;color:#e8cf86;font-family:Georgia,"Times New Roman",serif;overflow:hidden}' +
      '#ztpTut .stage{position:absolute;left:0;right:0;top:0;bottom:72px;overflow:hidden}' +
      '#ztpTut .row{position:absolute;left:0;top:50%;height:min(58vh,420px);display:flex;gap:28px;align-items:center;will-change:transform}' +
      '#ztpTut .ztp-tcard{flex:0 0 auto;width:min(52vw,340px);background:#080705;border:1px solid rgba(226,184,74,.38);box-shadow:0 12px 40px #000,0 0 24px rgba(226,184,74,.08);padding:10px 10px 14px;border-radius:4px}' +
      '#ztpTut .ztp-tcard canvas,#ztpTut .ztp-tcard img{display:block;width:100%;height:auto;background:#030304}' +
      '#ztpTut .ztp-tcard p{margin:.7em .4em 0;font:400 13px/1.4 Georgia,serif;letter-spacing:.04em;color:#f3dc95;text-align:center}' +
      '#ztpTut .opts{position:absolute;left:0;right:0;bottom:0;height:72px;display:flex;justify-content:center;align-items:center;gap:10px;padding:0 10px calc(8px + env(safe-area-inset-bottom));background:linear-gradient(180deg,transparent,#030304 28%);}' +
      '#ztpTut .opts button{font:12px/1 Georgia,serif;letter-spacing:.14em;text-transform:lowercase;color:#e2b84a;background:transparent;border:1px solid rgba(226,184,74,.4);border-radius:999px;padding:.7em 1.1em;cursor:pointer}' +
      '#ztpTut .opts button:hover,#ztpTut .opts button:focus-visible{border-color:#fbe7a1;color:#fff3cc;outline:none}' +
      'body.ztp-tut #watchBtn,body.ztp-tut #join,body.ztp-tut #big,body.ztp-tut #tip{visibility:hidden}body.ztp-tut .playbar,body.ztp-tut [data-here],body.ztp-tut #invite,body.ztp-tut .invite,body.ztp-tut #ztpPlaybar,body.ztp-tut .ztp-playbar{visibility:hidden!important}';
    document.head.appendChild(s);
  }
  function drawPlaceholder(cv, card, i) {
    var w = cv.width = 640, h = cv.height = 400, x = cv.getContext('2d');
    x.fillStyle = '#050403'; x.fillRect(0, 0, w, h);
    // ice patch + shadow
    x.save();
    x.translate(w * 0.5, h * 0.78);
    x.scale(1, 0.28);
    var g = x.createRadialGradient(0, 0, 10, 0, 0, 220);
    g.addColorStop(0, 'rgba(226,184,74,0.18)');
    g.addColorStop(0.5, 'rgba(200,160,80,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, 220, 0, 7); x.fill();
    x.strokeStyle = 'rgba(226,184,74,0.28)'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 180, 0, 7); x.stroke();
    x.restore();
    // gold-lit figures (stylized stand-ins; swap card.img later)
    function figure(cx, cy, sc, pose, gold) {
      x.save(); x.translate(cx, cy); x.scale(sc, sc);
      x.strokeStyle = gold ? '#e2b84a' : '#c08a22';
      x.fillStyle = gold ? '#1a150c' : '#0c0a06';
      x.lineWidth = 4; x.lineJoin = 'round'; x.lineCap = 'round';
      // body
      x.beginPath(); x.ellipse(0, -20, 16, 28, 0, 0, 7); x.fill(); x.stroke();
      // head
      x.beginPath(); x.arc(0, -56, 12, 0, 7); x.fill(); x.stroke();
      if (pose === 'check') {
        x.beginPath(); x.moveTo(-8, -8); x.lineTo(-36, 8); x.lineTo(-20, 30); x.stroke();
        x.beginPath(); x.moveTo(8, -6); x.lineTo(34, -28); x.lineTo(44, 6); x.stroke();
        x.beginPath(); x.moveTo(0, -20); x.lineTo(18, -70); x.stroke(); // stick high
      } else if (pose === 'fall') {
        x.rotate(0.9);
        x.beginPath(); x.ellipse(0, -10, 16, 26, 0.3, 0, 7); x.fill(); x.stroke();
        x.beginPath(); x.arc(18, -40, 11, 0, 7); x.fill(); x.stroke();
      } else if (pose === 'poke') {
        x.beginPath(); x.moveTo(10, -18); x.lineTo(70, 8); x.lineWidth = 5; x.stroke();
        x.beginPath(); x.moveTo(-10, 0); x.lineTo(-28, 36); x.stroke();
      } else if (pose === 'stumble') {
        x.rotate(-0.45);
        x.beginPath(); x.ellipse(0, -16, 14, 24, 0, 0, 7); x.fill(); x.stroke();
        x.beginPath(); x.arc(0, -46, 11, 0, 7); x.fill(); x.stroke();
        // loose puck
      } else if (pose === 'slap') {
        x.beginPath(); x.moveTo(-30, 10); x.lineTo(50, -50); x.lineWidth = 5; x.stroke();
        x.beginPath(); x.arc(54, -56, 5, 0, 7); x.fillStyle = '#fbe7a1'; x.fill();
      } else if (pose === 'goalie') {
        x.beginPath(); x.ellipse(0, 6, 28, 16, 0, 0, 7); x.fill(); x.stroke(); // pads
        x.beginPath(); x.moveTo(20, -20); x.lineTo(48, -8); x.lineWidth = 6; x.stroke(); // glove
        // golden slider thumb behind
      } else {
        x.beginPath(); x.moveTo(-12, 8); x.lineTo(-8, 40); x.moveTo(12, 8); x.lineTo(10, 40); x.stroke();
      }
      x.restore();
    }
    if (i === 0) { figure(w * 0.38, h * 0.52, 1.15, 'check', 1); figure(w * 0.66, h * 0.58, 1.05, 'fall', 0); }
    else if (i === 1) { figure(w * 0.36, h * 0.54, 1.15, 'poke', 1); figure(w * 0.68, h * 0.56, 1.0, 'stumble', 0); x.fillStyle = '#fbe7a1'; x.beginPath(); x.arc(w * 0.78, h * 0.72, 6, 0, 7); x.fill(); }
    else if (i === 2) { figure(w * 0.46, h * 0.52, 1.2, 'slap', 1); /* net hint */ x.strokeStyle = 'rgba(226,184,74,.35)'; x.strokeRect(w * 0.72, h * 0.22, 70, 90); }
    else { figure(w * 0.42, h * 0.56, 1.15, 'goalie', 1); /* golden slider */ x.fillStyle = '#c08a22'; x.fillRect(w * 0.30, h * 0.84, 180, 8); x.fillStyle = '#fbe7a1'; x.beginPath(); x.arc(w * 0.62, h * 0.84 + 4, 11, 0, 7); x.fill(); }
    // gold rim light
    x.strokeStyle = 'rgba(251,231,161,0.15)'; x.strokeRect(8, 8, w - 16, h - 16);
  }
  function mountTut() {
    if (!TUT_ON || document.getElementById('ztpTut')) return;
    cssTut();
    var box = document.createElement('div'); box.id = 'ztpTut';
    box.innerHTML = '<div class="stage"><div class="row" id="ztpTutRow"></div></div><div class="opts" id="ztpTutOpts"></div>';
    document.body.appendChild(box);
    document.body.classList.add('ztp-tut');
    var row = box.querySelector('#ztpTutRow');
    // two copies of the set so the loop can scroll seamlessly
    function addSet() {
      CARDS.forEach(function (c, i) {
        var el = document.createElement('div'); el.className = 'ztp-tcard';
        if (c.img) {
          var im = document.createElement('img'); im.alt = ''; im.src = c.img; el.appendChild(im);
        } else {
          var cv = document.createElement('canvas');
          drawPlaceholder(cv, c, i);
          el.appendChild(cv);
        }
        var p = document.createElement('p'); p.textContent = c.cap; el.appendChild(p);
        row.appendChild(el);
      });
    }
    addSet(); addSet();
    var opts = box.querySelector('#ztpTutOpts');
    function btn(label, fn) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      b.addEventListener('click', fn); opts.appendChild(b); return b;
    }
    var isPad = !!root.MINI && /pad/i.test(location.pathname + '');
    btn('How to play', function () {
      if (root.Howto && Howto.show) { try { Howto.show(); } catch (e) {} }
      else {
        var tip = document.getElementById('tip');
        alert(tip && tip.textContent ? tip.textContent : 'Drag a player along his slot. With the puck, your finger steers it. Flick toward a teammate to pass. Tap to shoot.');
      }
    });
    btn('Sound', function () {
      root.BH_MUTE = !root.BH_MUTE;
      this.textContent = root.BH_MUTE ? 'Sound off' : 'Sound';
    });
    if (!isPad) {
      btn('Watch a game', function () {
        hideTut();
        if (root.BHT && BHT.startWatch) BHT.startWatch();
      });
    }
    btn('Enter', function () { hideTut(); });
    // slow drift
    var t0 = performance.now(), w0 = 0;
    function measure() { w0 = row.scrollWidth / 2; }
    measure(); addEventListener('resize', measure);
    function tick(now) {
      if (!box.parentNode) return;
      var t = (now - t0) / 1000;
      var x = -((t * 28) % (w0 || 1));
      var y = Math.sin(t * 0.35) * 10;
      row.style.transform = 'translate(' + x + 'px, calc(-50% + ' + y + 'px))';
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    // skip on empty stage tap (not on a button)
    box.querySelector('.stage').addEventListener('click', function (ev) {
      if (ev.target === this || ev.target.id === 'ztpTutRow') hideTut();
    });
  }
  function hideTut() {
    var box = document.getElementById('ztpTut');
    if (box && box.parentNode) box.parentNode.removeChild(box);
    document.body.classList.remove('ztp-tut');
  }
  function bootTut() {
    if (!TUT_ON) return;
    // Show on the setup/attract screen; not after play has already started
    // (?tut=1 forces it). Hide once a real game is running.
    if (/[?&]tut=1(?:&|$)/.test(q) || /[?&]shot=cards(?:&|$)/.test(q)) { mountTut(); return; }
    var start = function () {
      var playing = root.BHT && BHT.sim && !BHT.demo && !BHT.attract && (BHT.plist && BHT.plist.length);
      if (playing) return;
      mountTut();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else setTimeout(start, 50);
  }

  /* ---------- lobby toy: fling figures off pegs, free puck ---------- */
  var toy = { on: 0, pos: [], vel: [], held: -1, last: null, puckV: null };
  function homeOf(sim, i) {
    var B = root.Bubble, T = B.TR[i], u = sim.u[i] != null ? sim.u[i] : 0.5;
    var q = B.pos(T, u);
    return [q[0], q[1]];
  }
  function toyActive(sim) {
    if (!TOY_ON || !sim) return false;
    if (sim.over >= 0) return false;
    // Waiting in a lobby / faceoff pause, before the drop.
    if (sim.msg === 'FACE OFF' && sim.pause > 0) return true;
    if (root.BHT && (BHT.demo || BHT.attract)) return true;
    return false;
  }
  function hookToy() {
    if (!TOY_ON || !root.Bubble) return;
    var S = root.Bubble.Sim.prototype;
    if (S._toy984) return; S._toy984 = 1;
    var oStep = S.step;
    S.step = function (dt) {
      var wasFo = this.msg === 'FACE OFF' && this.pause > 0;
      var r = oStep.apply(this, arguments);
      var nowFo = this.msg === 'FACE OFF' && this.pause > 0;
      if (wasFo && !nowFo) {
        // Faceoff drop: return everyone to their rod spots.
        toy.held = -1; toy.pos = []; toy.vel = [];
      } else if (toyActive(this)) {
        applyToy(this, dt || 0.016);
      }
      return r;
    };
    var oFo = S.faceoff;
    S.faceoff = function () {
      var r = oFo.apply(this, arguments);
      toy.held = -1; toy.pos = []; toy.vel = [];
      return r;
    };
  }
  function applyToy(sim, dt) {
    var B = root.Bubble, i, H, F = 2.4, SPR = 1.35;
    if (!toy.pos.length) {
      for (i = 0; i < 12; i++) { var h = homeOf(sim, i); toy.pos[i] = [h[0], h[1]]; toy.vel[i] = [0, 0]; }
    }
    for (i = 0; i < 12; i++) {
      if (i === toy.held) continue;
      var p = toy.pos[i], v = toy.vel[i], hm = homeOf(sim, i);
      v[0] -= v[0] * F * dt; v[1] -= v[1] * F * dt;
      v[0] += (hm[0] - p[0]) * SPR * dt; v[1] += (hm[1] - p[1]) * SPR * dt;
      p[0] += v[0] * dt; p[1] += v[1] * dt;
      // write as a visual/physical offset so they can sit off the peg
      if (!sim.o) continue;
      var q = B.pos(B.TR[i], sim.u[i]);
      sim.o[i] = [p[0] - q[0], p[1] - q[1]];
    }
    // puck stays free: if it was zeroed by the faceoff pause, keep a residual
    if (sim.pause > 0 && sim.msg === 'FACE OFF' && toy.puckV) {
      sim.v[0] = toy.puckV[0]; sim.v[1] = toy.puckV[1];
      sim.p[0] += sim.v[0] * dt; sim.p[1] += sim.v[1] * dt;
      toy.puckV[0] *= Math.exp(-1.2 * dt); toy.puckV[1] *= Math.exp(-1.2 * dt);
    } else if (sim.v && (Math.abs(sim.v[0]) + Math.abs(sim.v[1]) > 0.02)) {
      toy.puckV = [sim.v[0], sim.v[1]];
    }
  }
  function hookToyInput(R) {
    if (!TOY_ON || !R || !R.prototype || R.prototype._toy984) return;
    R.prototype._toy984 = 1;
    // Pad / TV pointer: grab any figure while the toy is active.
    var cv = R.cv || document.getElementById('cv');
    if (!cv || cv._toy984) return;
    cv._toy984 = 1;
    function rinkAt(ev) {
      var V = root.BHT && (root.BHT.R3 && root.BHT.R3.V) || (root.BubbleView && null);
      // fall back: map from view if present on this
      var view = (root.BHT && root.BHT.R3 && root.BHT.R3.V) || null;
      if (view && view.from) {
        try { return view.from(ev.clientX, ev.clientY); } catch (e) {}
      }
      return null;
    }
    function pick(sim, pt) {
      var best = -1, bd = 0.09;
      for (var i = 0; i < 12; i++) {
        var P = toy.pos[i] || homeOf(sim, i);
        var d = Math.hypot(P[0] - pt[0], P[1] - pt[1]);
        if (d < bd) { bd = d; best = i; }
      }
      return best;
    }
    cv.addEventListener('pointerdown', function (ev) {
      var sim = root.BHT && BHT.sim; if (!toyActive(sim)) return;
      var pt = rinkAt(ev); if (!pt) return;
      var i = pick(sim, pt); if (i < 0) return;
      toy.held = i; toy.last = [pt[0], pt[1], performance.now()];
      if (!toy.pos[i]) toy.pos[i] = [pt[0], pt[1]];
      ev.preventDefault();
    }, { capture: true });
    cv.addEventListener('pointermove', function (ev) {
      if (toy.held < 0) return;
      var sim = root.BHT && BHT.sim; if (!sim) return;
      var pt = rinkAt(ev); if (!pt) return;
      var i = toy.held, now = performance.now(), last = toy.last;
      toy.pos[i] = [pt[0], pt[1]];
      if (last) {
        var dt = Math.max(0.008, (now - last[2]) / 1000);
        toy.vel[i] = [(pt[0] - last[0]) / dt, (pt[1] - last[1]) / dt];
      }
      toy.last = [pt[0], pt[1], now];
    }, { capture: true });
    function end(ev) {
      if (toy.held < 0) return;
      toy.held = -1;
    }
    cv.addEventListener('pointerup', end, { capture: true });
    cv.addEventListener('pointercancel', end, { capture: true });
  }

  /* ---------- replay rework: half length, punchy 1+2, slow 3, framing ---------- */
  function hookReplay(R) {
    if (!R || !R.prototype || R.prototype._rep984) return;
    R.prototype._rep984 = 1;
    var oGoal = R.prototype.goal;
    R.prototype.goal = function (team) {
      var r = oGoal ? oGoal.call(this, team) : undefined;
      var Rp = this.rep; if (!Rp || Rp.cine || !Rp.segs) return r;
      var F = Rp.F; if (!F || F.length < 4) return r;
      var D = F[F.length - 1].t - F[0].t;
      var RSPD = (root.BH_RSPD != null ? root.BH_RSPD : 1);
      // Short pre-roll (was 5–8 s linger in v0.9.81).
      Rp.wait = this.phone ? 0.25 : 0.35;
      // Wall-time lengths (half of the stretched v0.9.81 package, punchy 1+2, slower 3).
      // Replay 1: two cuts ~0.5 s each. Replay 2: two cuts ~0.5 s. Replay 3: ~1.3 s follow.
      var r1 = RSPD, r2 = 0.85 * RSPD, r3 = 0.45 * RSPD;
      function seg(lead, tail, rate, kind) {
        return [Math.max(0, D - lead), D + tail * rate, rate, kind];
      }
      Rp.segs = [
        seg(0.55, 0.20, r1, NEW_FRAME ? 'side' : 'top'),
        seg(0.70, 0.20, r1, NEW_FRAME ? 'track' : 'side'),
        seg(0.80, 0.22, r2, NEW_FRAME ? 'rail' : 'side'),
        seg(0.45, 0.18, r2, NEW_FRAME ? 'net' : 'net'),
        seg(1.10, 0.35, r3, NEW_FRAME ? 'follow' : 'net')
      ];
      Rp._v984 = 1;
      if (root.BHSET) {
        // wait + 0.5+0.5+0.5+0.5+1.3 ≈ 3.7 s so all three replays can play
        root.BHSET.cap = 3.8;
      }
      // interaction memory for framing: last 3 things the puck touched
      Rp._hits = collectHits(F);
      return r;
    };

    var oShot = R.prototype.shot;
    R.prototype.shot = function (kind, fr, Rp, dt, cut) {
      if (kind === 'follow') {
        followCam(this, fr, Rp, dt, cut);
        if (!NEW_FRAME) return this.persp;
        frameHits(this, fr, Rp);
        return this.persp;
      }
      var cam = oShot ? oShot.call(this, kind, fr, Rp, dt, cut) : this.persp;
      if (NEW_FRAME && Rp && !Rp.cine && !Rp.lock158 && fr) frameHits(this, fr, Rp);   /* v0.9.158 HL158: keep locked hit-highlight camera on the hit spot */
      return cam || this.persp;
    };
  }
  function collectHits(F) {
    var hits = [], lastTk = null, lastFx = null, lastBg = null;
    function push(kind, id, p) {
      var key = kind + ':' + id;
      if (hits.length && hits[hits.length - 1].key === key) {
        hits[hits.length - 1].p = p; return;
      }
      hits.push({ kind: kind, id: id, p: p, key: key });
      if (hits.length > 12) hits.shift();
    }
    for (var i = 0; i < F.length; i++) {
      var f = F[i], p = f.p || [0.5, 1];
      if (f.tk && f.tk[0] !== lastTk) { lastTk = f.tk[0]; if (f.tk[1] >= 0) push('player', f.tk[1], p); }
      if (f.fx && f.fx[0] !== lastFx) {
        lastFx = f.fx[0];
        var k = f.fx[1], who = f.fx[2];
        if (k === 'G' || k === 'g') push('goalie', who != null ? who : 0, p);
        else if (k === 'B' || k === 'R' || k === 'board') push('boards', 'boards', p);
        else if (k === 'N' || k === 'post' || k === 'net') push('net', 'net', p);
        else if (who != null) push('player', who, p);
      }
      if (f.bpg && f.bpg[0] !== lastBg) { lastBg = f.bpg[0]; push('boards', 'boards', p); }
      if (f.c >= 0) push('player', f.c, p);
    }
    return hits;
  }
  function followCam(view, fr, Rp, dt, cut) {
    var G = view.G, L3to = function (x, y, h) { return G.localToWorld(new THREE.Vector3(y, h || 0, x)); };
    var cam = view.persp, dir = Rp.dir || 1, sd = fr.p[0] < 0.5 ? -1 : 1;
    // Dynamic moving angle that follows the play, always above the ice.
    var u = Rp.t || 0;
    var swing = Math.sin(u * 1.1) * 0.08;
    var want = L3to(fr.p[0] + sd * (0.22 + swing), fr.p[1] - dir * (0.32 + (u * 0.02)), 0.11);
    var look = L3to(fr.p[0], fr.p[1] + dir * 0.08, 0.02 + (fr.z || 0));
    if (cut || !Rp._fw) { Rp._fw = want.clone(); Rp._fl = look.clone(); }
    Rp._fw.lerp(want, 1 - Math.exp(-(dt || 0.016) * 4.2));
    Rp._fl.lerp(look, 1 - Math.exp(-(dt || 0.016) * 5));
    if (Rp._fw.y < 0.04) Rp._fw.y = 0.04;
    cam.position.copy(Rp._fw);
    cam.up.set(0, 1, 0);
    cam.lookAt(Rp._fl);
    Rp.ls = { p: Rp._fl };
  }
  function frameHits(view, fr, Rp) {
    if (!view.G || !view.persp || !fr || !fr.p) return;
    var G = view.G, cam = view.persp;
    var pts = [[fr.p[0], fr.p[1], (fr.z || 0) + 0.01]];
    var hits = Rp._hits || [];
    for (var i = hits.length - 1; i >= 0 && pts.length < 4; i--) {
      var h = hits[i]; if (h && h.p) pts.push([h.p[0], h.p[1], 0.02]);
    }
    // Fit a loose frame around puck + last 3 interactions; line of action along the play.
    var sx = 0, sy = 0, n = pts.length, j;
    for (j = 0; j < n; j++) { sx += pts[j][0]; sy += pts[j][1]; }
    var cx = sx / n, cy = sy / n;
    var span = 0.12;
    for (j = 0; j < n; j++) span = Math.max(span, Math.hypot(pts[j][0] - cx, pts[j][1] - cy));
    span = Math.min(0.55, span + 0.08);
    var dir = Rp.dir || 1;
    var look = G.localToWorld(new THREE.Vector3(cy, 0.03, cx));
    var want = G.localToWorld(new THREE.Vector3(cy - dir * (0.18 + span * 0.5) * 1.25, Math.max(0.08, (0.10 + span * 0.35) * 1.25), cx + (cx < 0.5 ? -1 : 1) * (0.12 + span * 0.25) * 1.25));   /* v0.9.159: hit framing pulled back 25% */
    if (want.y < 0.05) want.y = 0.05;
    // Softly pull the existing camera toward this fit so cuts stay punchy, not top-down.
    cam.position.lerp(want, 0.35);
    if (cam.position.y < 0.05) cam.position.y = 0.05;
    cam.up.set(0, 1, 0);
    cam.lookAt(look);
    Rp.ls = { p: look };
  }

  function hook(R) {
    hookReplay(R);
    hookToyInput(R);
  }

  hookToy();
  if (root.Bubble3D) hook(root.Bubble3D);
  if (root.BHT && root.BHT.R3) hook(root.BHT.R3.constructor);
  bootTut();
  // Late hook if Bubble3D appears after this script (shouldn't, but cheap).
  var t = setInterval(function () {
    if (root.Bubble3D) { hook(root.Bubble3D); hookToy(); }
    if (root.BHT && root.BHT.R3) hook(root.BHT.R3.constructor);
    if (root.Bubble3D && root.Bubble) { clearInterval(t); }
  }, 80);
  setTimeout(function () { clearInterval(t); }, 8000);

  root.ZTP984 = { hook: hook, cards: CARDS, hideTut: hideTut, showTut: mountTut };
})(window);


/* ---- v0985_v09109.js ---- */
/* v0.9.85: one combined setup screen.
   Landscape/TV: the v0.9.84 drifting card row (captions ~25% larger) plus a
   bottom row of small gold pills that open panels instead of a big form.
   Portrait: one card at a time fills the top ~2/3 (slip in, hover ~8 s, zip
   out); swipe left/right snaps to the next card and restarts auto-advance;
   menu lives in the bottom third.
   ?tutcards=0 leaves the original join card alone.
*/
(function (root) {
  'use strict';
  if (/[?&]tutcards=0(?:&|$)/.test(location.search || '')) return;

  var CARDS = (root.ZTP984 && ZTP984.cards) || [
    { id: 'bodycheck', cap: 'Slide while holding to body check' },
    { id: 'pokecheck', cap: 'Tap to poke check' },
    { id: 'slapshot', cap: 'Taps always shoot, one-timers to the center are automatic' },
    { id: 'glove', cap: 'Take control of your goaltender for nuanced saves, or trust your goalie' }
  ];

  var HOLD = 8000, state = {
    mode: null, i: 0, t0: 0, timer: 0, drift: 0,
    drag: null, rowW: 0, alive: false
  };

  function isPortrait() {
    return innerHeight > innerWidth * 1.05;
  }
  function isPad() {
    return /pad/i.test(location.pathname || '');
  }

  function css() {
    if (document.getElementById('ztp985css')) return;
    var s = document.createElement('style'); s.id = 'ztp985css';
    s.textContent =
      'body.ztp-setup #ztpTut{display:none!important}' +
      'body.ztp-setup #bhMusic{visibility:hidden!important}body.ztp-setup #watchBtn,body.ztp-setup #big,body.ztp-setup #tip,' +
      'body.ztp-setup #ztppb,body.ztp-setup #ztppop{display:none!important}body.ztp-setup .playbar,body.ztp-setup [data-here],body.ztp-setup #invite,' +
      'body.ztp-setup .invite,body.ztp-setup #ztpPlaybar{visibility:hidden!important}' +
      /* hide the stock full-screen join form; it is restyled as a panel when open */
      'body.ztp-setup #kjoin{display:none!important}' +
      'body.ztp-setup #kjoin.ztp-join-panel{display:flex!important;inset:auto;left:50%;' +
      'bottom:calc(70px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(420px,94vw);' +
      'height:auto;max-height:46vh;background:#080705;border:1px solid rgba(226,184,74,.45);' +
      'border-radius:14px;padding:14px 16px 16px;z-index:12020;align-items:flex-end;justify-content:center;' +
      'box-shadow:0 16px 50px #000}' +
      'body.ztp-setup #kjoin.ztp-join-panel>div{max-width:100%;width:100%;background:#080705;position:relative;z-index:1}' +
      'body.ztp-setup #kjoin.ztp-join-panel h1{font-size:22px;margin:0 0 8px;text-shadow:none;letter-spacing:.12em}' +
      'body.ztp-setup #kjoin.ztp-join-panel #vsai,' +
      'body.ztp-setup #kjoin.ztp-join-panel #host2,' +
      'body.ztp-setup #kjoin.ztp-join-panel p,body.ztp-setup #kjoin .htLink,body.ztp-setup #htBtn{display:none!important}' +
      'body.ztp-setup #kjoin.ztp-join-panel .btn{margin-top:8px}' +
      '#ztpSetup{position:fixed;inset:0;z-index:12000;display:flex;flex-direction:column;' +
      'background:#030304;color:#e8cf86;font-family:Georgia,"Times New Roman",serif}' +
      '#ztpSetup .ztp-stage{position:relative;flex:1 1 auto;min-height:0;overflow:hidden}' +
      '#ztpSetup .ztp-row{position:absolute;left:0;top:50%;display:flex;gap:36px;align-items:center;will-change:transform}' +
      '#ztpSetup .ztp-tcard{flex:0 0 auto;background:#080705;border:1px solid rgba(226,184,74,.4);' +
      'box-shadow:0 14px 40px #000,0 0 24px rgba(226,184,74,.08);padding:12px 12px 16px;border-radius:4px}' +
      '#ztpSetup .ztp-tcard canvas,#ztpSetup .ztp-tcard img{display:block;width:100%;height:auto;background:#030304}' +
      '#ztpSetup .ztp-tcard p{margin:.75em .35em 0;font:400 17px/1.35 Georgia,serif;letter-spacing:.03em;' +
      'color:#f3dc95;text-align:center}' +
      /* landscape: row of moderately wide cards */
      '#ztpSetup.land .ztp-tcard{width:min(42vw,340px)}' +
      '#ztpSetup.land .ztp-stage{flex:1 1 auto}' +
      '#ztpSetup.land .ztp-dock{flex:0 0 auto}' +
      /* portrait: one card fills the top 2/3 */
      '#ztpSetup.port{flex-direction:column}' +
      '#ztpSetup.port .ztp-stage{flex:1 1 auto;min-height:0;display:flex;align-items:stretch;justify-content:center;padding:10px 8px 0}' +
      '#ztpSetup.port #ztpSoloWrap{width:100%;height:100%;display:flex;align-items:stretch;justify-content:center}' +
      '#ztpSetup.port .ztp-solo{width:min(94vw,560px);height:100%;max-height:100%;display:flex;flex-direction:column;box-sizing:border-box;' +
      'transition:transform .38s cubic-bezier(.22,.7,.3,1),opacity .32s}' +
      '#ztpSetup.port .ztp-solo canvas,#ztpSetup.port .ztp-solo img{flex:1 1 auto;width:100%;min-height:0;height:auto;object-fit:contain}' +
      '#ztpSetup.port .ztp-solo p{flex:0 0 auto;font-size:clamp(17px,2.8vh,24px);line-height:1.35}' +
      '#ztpSetup.port .ztp-dock{flex:0 0 auto;max-height:33vh;display:flex;flex-direction:column;' +
      'justify-content:flex-end;padding:8px 10px calc(10px + env(safe-area-inset-bottom))}' +
      '#ztpSetup .ztp-dock h2{margin:0 0 10px;font:400 clamp(14px,2.6vh,22px)/1 Georgia,serif;' +
      'letter-spacing:.32em;color:#e2b84a;text-align:center;text-transform:uppercase}' +
      '#ztpSetup .ztp-pills{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px}' +
      '#ztpSetup .ztp-pills button{font:11px/1 Georgia,serif;letter-spacing:.12em;text-transform:lowercase;' +
      'color:#e2b84a;background:transparent;border:1px solid rgba(226,184,74,.45);border-radius:999px;' +
      'padding:.62em 1em;cursor:pointer}' +
      '#ztpSetup .ztp-pills button:hover,#ztpSetup .ztp-pills button:focus-visible,' +
      '#ztpSetup .ztp-pills button.on{border-color:#fbe7a1;color:#fff3cc;outline:none}' +
      '#ztpSetup.land .ztp-dock{padding:8px 12px calc(10px + env(safe-area-inset-bottom));background:linear-gradient(180deg,transparent,#030304 28%)}' +
      '#ztpSetup .ztp-sheet{display:none;position:absolute;left:50%;bottom:calc(70px + env(safe-area-inset-bottom));' +
      'transform:translateX(-50%);width:min(420px,94vw);background:#080705;border:1px solid rgba(226,184,74,.45);' +
      'border-radius:14px;padding:14px 16px;z-index:12020;color:#e8d7a4;font:16px/1.45 Georgia,serif;' +
      'box-shadow:0 16px 50px #000}' +
      '#ztpSetup .ztp-sheet.on{display:block}' +
      '#ztpSetup .ztp-sheet p{margin:0}' +
      '#ztpSetup .ztp-sheet .x{float:right;background:none;border:0;color:#e2b84a;cursor:pointer;font:16px/1 Georgia,serif}';
    document.head.appendChild(s);
  }

  function drawArt(cv, i, port) {
    var w = cv.width = port ? 720 : 640, h = cv.height = port ? 980 : 400, x = cv.getContext('2d');
    x.fillStyle = '#050403'; x.fillRect(0, 0, w, h);
    x.save();
    x.translate(w * 0.5, h * (port ? 0.62 : 0.78));
    x.scale(1, port ? 0.36 : 0.28);
    var g = x.createRadialGradient(0, 0, 10, 0, 0, port ? 280 : 220);
    g.addColorStop(0, 'rgba(226,184,74,0.18)');
    g.addColorStop(0.5, 'rgba(200,160,80,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, port ? 280 : 220, 0, 7); x.fill();
    x.strokeStyle = 'rgba(226,184,74,0.28)'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, port ? 230 : 180, 0, 7); x.stroke();
    x.restore();
    function figure(cx, cy, sc, pose, gold) {
      x.save(); x.translate(cx, cy); x.scale(sc, sc);
      x.strokeStyle = gold ? '#e2b84a' : '#c08a22';
      x.fillStyle = gold ? '#1a150c' : '#0c0a06';
      x.lineWidth = 4; x.lineJoin = 'round'; x.lineCap = 'round';
      x.beginPath(); x.ellipse(0, -20, 16, 28, 0, 0, 7); x.fill(); x.stroke();
      x.beginPath(); x.arc(0, -56, 12, 0, 7); x.fill(); x.stroke();
      if (pose === 'check') {
        x.beginPath(); x.moveTo(-8, -8); x.lineTo(-36, 8); x.lineTo(-20, 30); x.stroke();
        x.beginPath(); x.moveTo(8, -6); x.lineTo(34, -28); x.lineTo(44, 6); x.stroke();
        x.beginPath(); x.moveTo(0, -20); x.lineTo(18, -70); x.stroke();
      } else if (pose === 'fall') {
        x.rotate(0.9);
        x.beginPath(); x.ellipse(0, -10, 16, 26, 0.3, 0, 7); x.fill(); x.stroke();
        x.beginPath(); x.arc(18, -40, 11, 0, 7); x.fill(); x.stroke();
      } else if (pose === 'poke') {
        x.beginPath(); x.moveTo(10, -18); x.lineTo(70, 8); x.lineWidth = 5; x.stroke();
        x.beginPath(); x.moveTo(-10, 0); x.lineTo(-28, 36); x.stroke();
      } else if (pose === 'stumble') {
        x.rotate(-0.45);
        x.beginPath(); x.ellipse(0, -16, 14, 24, 0, 0, 7); x.fill(); x.stroke();
        x.beginPath(); x.arc(0, -46, 11, 0, 7); x.fill(); x.stroke();
      } else if (pose === 'slap') {
        x.beginPath(); x.moveTo(-30, 10); x.lineTo(50, -50); x.lineWidth = 5; x.stroke();
        x.beginPath(); x.arc(54, -56, 5, 0, 7); x.fillStyle = '#fbe7a1'; x.fill();
      } else if (pose === 'goalie') {
        x.beginPath(); x.ellipse(0, 6, 28, 16, 0, 0, 7); x.fill(); x.stroke();
        x.beginPath(); x.moveTo(20, -20); x.lineTo(48, -8); x.lineWidth = 6; x.stroke();
      } else {
        x.beginPath(); x.moveTo(-12, 8); x.lineTo(-8, 40); x.moveTo(12, 8); x.lineTo(10, 40); x.stroke();
      }
      x.restore();
    }
    var sc = port ? 1.65 : 1, cy = port ? 0.48 : 0.52;
    if (i === 0) { figure(w * 0.36, h * cy, 1.15 * sc, 'check', 1); figure(w * 0.68, h * (cy + 0.05), 1.05 * sc, 'fall', 0); }
    else if (i === 1) { figure(w * 0.34, h * (cy + 0.02), 1.15 * sc, 'poke', 1); figure(w * 0.68, h * (cy + 0.04), 1.0 * sc, 'stumble', 0); x.fillStyle = '#fbe7a1'; x.beginPath(); x.arc(w * 0.78, h * (port ? 0.64 : 0.72), (port ? 9 : 6), 0, 7); x.fill(); }
    else if (i === 2) { figure(w * 0.46, h * cy, 1.2 * sc, 'slap', 1); x.strokeStyle = 'rgba(226,184,74,.35)'; x.strokeRect(w * 0.72, h * (port ? 0.18 : 0.22), port ? 90 : 70, port ? 130 : 90); }
    else { figure(w * 0.42, h * (cy + 0.04), 1.15 * sc, 'goalie', 1); x.fillStyle = '#c08a22'; x.fillRect(w * 0.28, h * (port ? 0.70 : 0.84), port ? 230 : 180, port ? 12 : 8); x.fillStyle = '#fbe7a1'; x.beginPath(); x.arc(w * 0.64, h * (port ? 0.70 : 0.84) + (port ? 6 : 4), port ? 14 : 11, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(251,231,161,0.15)'; x.strokeRect(8, 8, w - 16, h - 16);
  }

  function makeCard(c, i, wide) {
    var el = document.createElement('div');
    el.className = 'ztp-tcard' + (wide ? ' ztp-solo' : '');
    el.dataset.i = i;
    if (c.img) {
      var im = document.createElement('img'); im.alt = ''; im.src = c.img; el.appendChild(im);
    } else {
      var cv = document.createElement('canvas');
      drawArt(cv, i, wide);
      el.appendChild(cv);
    }
    var p = document.createElement('p'); p.textContent = c.cap; el.appendChild(p);
    return el;
  }

  function suppress984() {
    if (root.ZTP984 && ZTP984.hideTut) { try { ZTP984.hideTut(); } catch (e) {} }
    if (root.ZTP984) ZTP984.showTut = function () {};
    var tut = document.getElementById('ztpTut');
    if (tut && tut.parentNode) tut.parentNode.removeChild(tut);
    document.body.classList.remove('ztp-tut');
  }

  function click(id) {
    var el = document.getElementById(id);
    if (el) el.click();
  }

  function closePanels() {
    var k = document.getElementById('kjoin');
    if (k) k.classList.remove('ztp-join-panel');
    var sh = document.getElementById('ztpSheet');
    if (sh) sh.classList.remove('on');
  }

  function openJoin() {
    closePanels();
    var k = document.getElementById('kjoin');
    if (k) k.classList.add('ztp-join-panel');
    hookJoin();
  }

  function openSheet(html) {
    closePanels();
    var sh = document.getElementById('ztpSheet');
    if (!sh) return;
    sh.innerHTML = '<button type="button" class="x" aria-label="Close">×</button>' + html;
    sh.classList.add('on');
    sh.querySelector('.x').onclick = closePanels;
  }

  function buildPills(dock) {
    var title = document.createElement('h2');
    title.textContent = 'Bubble Hockey';
    dock.appendChild(title);
    var row = document.createElement('div'); row.className = 'ztp-pills';
    function pill(label, fn, id) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = label;
      if (id) b.id = id;
      b.addEventListener('click', fn);
      row.appendChild(b);
      return b;
    }
    if (isPad()) {
      pill('Watch AI vs AI', function () { closePanels(); if (root.BHAIVAI) root.BHAIVAI(); else click('aivai'); teardown(); }, 'ztpAivai');   // v0.9.108: AI vs AI at the top
      pill('Join / room code', openJoin);
      pill('Play the computer', function () { closePanels(); click('vsai'); teardown(); });
      pill('Host for 2 phones', function () { closePanels(); click('host2'); teardown(); });
    } else {
      pill('Watch AI vs AI', function () { closePanels(); teardown(); if (root.BHT && BHT.startWatch) BHT.startWatch(); else click('watchBtn'); }, 'ztpAivai');   // v0.9.108: moved to the top
      pill('Invite / code', function () {
        var join = document.getElementById('join');
        var html = '<p>Scan the code on the table, or open Join on a phone.</p>';
        if (join) html += '<div style="display:flex;justify-content:center;margin-top:8px"></div>';
        openSheet(html);
        var box = document.querySelector('#ztpSheet div');
        if (box && join) {
          var qr = join.cloneNode(true);
          qr.style.position = 'static'; qr.style.width = '140px'; qr.style.display = 'block';
          box.appendChild(qr);
        }
      });
      if (0) pill('Watch a game', function () {
        closePanels();
        teardown();
        if (root.BHT && BHT.startWatch) BHT.startWatch();
        else click('watchBtn');
      });
    }
    pill('How to play', function () {
      if (root.Howto && Howto.show) { try { closePanels(); Howto.show(); return; } catch (e) {} }
      if (root.Howto && Howto.play) { try { closePanels(); Howto.play(); return; } catch (e2) {} }
      var tip = document.getElementById('tip');
      openSheet('<p>' + (tip && tip.textContent ? tip.textContent :
        'Drag a player along his slot. With the puck, your finger steers it. Flick toward a teammate to pass. Tap to shoot. Slide while holding to body check.') + '</p>');
    });
    var snd = pill('Sound', function () {
      root.BH_MUTE = !root.BH_MUTE;
      snd.textContent = root.BH_MUTE ? 'Sound off' : 'Sound';
      snd.classList.toggle('on', !root.BH_MUTE);
    }, 'ztp985snd');
    pill('Enter', function () {
      closePanels();
      /* Stay on this combined screen but drop the cards, leaving the pills over the table. */
      var st = document.querySelector('#ztpSetup .ztp-stage');
      if (st) st.style.display = 'none';
    });
    dock.appendChild(row);
    var sheet = document.createElement('div'); sheet.className = 'ztp-sheet'; sheet.id = 'ztpSheet';
    dock.appendChild(sheet);
  }

  function fillLand(stage) {
    stage.innerHTML = '';
    var row = document.createElement('div'); row.className = 'ztp-row'; row.id = 'ztpRow';
    function addSet() {
      CARDS.forEach(function (c, i) { row.appendChild(makeCard(c, i, false)); });
    }
    addSet(); addSet();
    stage.appendChild(row);
    state.rowW = 0;
    requestAnimationFrame(function () { state.rowW = row.scrollWidth / 2; });
  }

  function fillPort(stage) {
    stage.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.id = 'ztpSoloWrap';
    wrap.style.cssText = 'width:100%;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden';
    var card = makeCard(CARDS[state.i], state.i, true);
    card.id = 'ztpSolo';
    wrap.appendChild(card);
    stage.appendChild(wrap);
    slipIn(card, 0);
    armHover();
    hookSwipe(stage);
  }

  function slipIn(el, dir) {
    /* dir < 0 comes from the left (after swipe right); dir > 0 from the right. */
    var from = (dir < 0 ? -1 : 1) * 28;
    el.style.transition = 'none';
    el.style.opacity = '0';
    el.style.transform = 'translateX(' + from + 'vw)';
    el.offsetHeight;
    el.style.transition = '';
    el.style.opacity = '1';
    el.style.transform = 'translateX(0)';
  }

  function zipOut(el, dir, done) {
    var to = (dir < 0 ? -1 : 1) * 40;
    el.style.opacity = '0';
    el.style.transform = 'translateX(' + to + 'vw)';
    setTimeout(done, 340);
  }

  function gotoCard(next, dir) {
    var n = CARDS.length;
    state.anim = 1;
    state.i = ((next % n) + n) % n;
    var stage = document.querySelector('#ztpSetup .ztp-stage');
    if (!stage) return;
    var old = document.getElementById('ztpSolo');
    function put() {
      var card = makeCard(CARDS[state.i], state.i, true);
      card.id = 'ztpSolo';
      var wrap = document.getElementById('ztpSoloWrap') || stage;
      wrap.appendChild(card);
      slipIn(card, dir);
      state.anim = 0;
      armHover();
    }
    if (old) zipOut(old, dir, function () { if (old.parentNode) old.parentNode.removeChild(old); put(); });
    else put();
  }

  function armHover() {
    clearTimeout(state.timer);
    if (state.mode !== 'port') return;
    state.timer = setTimeout(function () { gotoCard(state.i + 1, 1); }, HOLD);
  }

  function hookSwipe(stage) {
    if (stage._swipe) return;
    stage._swipe = 1;
    var startX = 0, startY = 0, dx = 0, on = false;
    stage.addEventListener('pointerdown', function (ev) {
      if (state.mode !== 'port') return;
      on = true; dx = 0; startX = ev.clientX; startY = ev.clientY;
      stage.setPointerCapture && stage.setPointerCapture(ev.pointerId);
    });
    stage.addEventListener('pointermove', function (ev) {
      if (!on) return;
      dx = ev.clientX - startX;
      var el = document.getElementById('ztpSolo');
      if (el && Math.abs(dx) > Math.abs(ev.clientY - startY)) {
        el.style.transition = 'none';
        el.style.transform = 'translateX(' + dx + 'px)';
      }
    });
    function end() {
      if (!on) return; on = false;
      var el = document.getElementById('ztpSolo');
      if (el) el.style.transition = '';
      var thresh = Math.min(72, innerWidth * 0.16);
      if (dx < -thresh) gotoCard(state.i + 1, 1);
      else if (dx > thresh) gotoCard(state.i - 1, -1);
      else if (el) el.style.transform = 'translateX(0)';
      /* auto-advance resumes after the swipe (gotoCard arms it; snap-back too) */
      if (Math.abs(dx) <= thresh) armHover();
      dx = 0;
    }
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
  }

  function applyMode() {
    var box = document.getElementById('ztpSetup');
    if (!box) return;
    var port = isPortrait();
    var next = port ? 'port' : 'land';
    if (state.mode === next && box.classList.contains(next)) return;
    state.mode = next;
    box.classList.remove('port', 'land');
    box.classList.add(next);
    var stage = box.querySelector('.ztp-stage');
    clearTimeout(state.timer);
    if (port) fillPort(stage);
    else { fillLand(stage); state.drift = performance.now(); }
  }

  function tick(now) {
    if (!state.alive) return;
    if (state.mode === 'land') {
      var row = document.getElementById('ztpRow');
      if (row) {
        if (!state.rowW) state.rowW = row.scrollWidth / 2;
        var t = (now - (state.drift || now)) / 1000;
        var x = -((t * 28) % (state.rowW || 1));
        var y = Math.sin(t * 0.35) * 10;
        row.style.transform = 'translate(' + x + 'px, calc(-50% + ' + y + 'px))';
      }
    } else if (state.mode === 'port') {
      var el = document.getElementById('ztpSolo');
      if (el && !state.drag && !state.anim) {
        var t2 = now / 1000;
        var bob = Math.sin(t2 * 0.7) * 6;
        /* don't fight a swipe in progress (inline transition none) */
        if (el.style.transition !== 'none') {
          el.style.transform = 'translateY(' + bob + 'px)';
        }
      }
    }
    requestAnimationFrame(tick);
  }

  function mount() {
    if (document.getElementById('ztpSetup')) return;
    css();
    suppress984();
    document.body.classList.add('ztp-setup');
    var box = document.createElement('div'); box.id = 'ztpSetup';
    box.innerHTML = '<div class="ztp-stage"></div><div class="ztp-dock"></div>';
    document.body.appendChild(box);
    buildPills(box.querySelector('.ztp-dock'));
    state.alive = true;
    applyMode();
    addEventListener('resize', applyMode);
    addEventListener('orientationchange', function () { setTimeout(applyMode, 80); });
    requestAnimationFrame(tick);
    /* if they join / start a local game, the stock code removes #kjoin — drop our shell too */
    var mo = new MutationObserver(function () {
      if (isPad() && !document.getElementById('kjoin') && document.body.classList.contains('ztp-setup')) {
        /* kjoin removed means they started */
        if (!document.getElementById('vsai')) teardown();
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    state.mo = mo;
    hookJoin();
  }

  function hookJoin() {
    var go = document.getElementById('kgo');
    if (go && !go._ztp985) {
      go._ztp985 = 1;
      go.addEventListener('click', function () { setTimeout(teardown, 0); });
    }
  }

  function teardown() {
    state.alive = false;
    clearTimeout(state.timer);
    closePanels();
    var box = document.getElementById('ztpSetup');
    if (box && box.parentNode) box.parentNode.removeChild(box);
    document.body.classList.remove('ztp-setup');
    var k = document.getElementById('kjoin');
    if (k) k.classList.remove('ztp-join-panel');
    if (state.mo) { try { state.mo.disconnect(); } catch (e) {} }
  }

  function boot() {
    suppress984();
    /* Wait for the pad join card so pills can drive its buttons; TV has no #kjoin. */
    var n = 0;
    var t = setInterval(function () {
      n++;
      suppress984();
      var playing = root.BHT && BHT.sim && !BHT.demo && !BHT.attract && BHT.plist && BHT.plist.length;
      if (playing) { clearInterval(t); return; }
      if (!isPad() || document.getElementById('kjoin') || n > 40) {
        clearInterval(t);
        if (playing) return;
        mount();
      }
    }, 50);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  root.ZTP985 = { mount: mount, teardown: teardown, next: function () { gotoCard(state.i + 1, 1); } };
})(window);


/* ---- v0986.js ---- */
/* v0.9.86: bigger setup typography/art/pills; phone rink stays portrait during play.
   Setup still reacts to rotation (985 portrait vs landscape layouts).
   On Enter / start-play (a user gesture): request fullscreen + orientation.lock('portrait')
   where supported. Fallback: CSS-rotate #rot 90° so the rink stays on the phone's
   portrait axis, remap touches, and keep V.fit on portrait metrics (no landscape relayout).
   ?rotlock=0 disables the play lock. */
(function (root) {
  'use strict';
  var rotOff = /[?&]rotlock=0(?:&|$)/.test(location.search || '');
  var inPlay = false, rotA = 0, hookedFit = false;

  function isPad() { return /pad/i.test(location.pathname || ''); }

  function css() {
    if (document.getElementById('ztp986css')) return;
    var s = document.createElement('style'); s.id = 'ztp986css';
    s.textContent =
      /* noticeably larger captions, art frame, and tappable pills (min ~44px) */
      '#ztpSetup .ztp-tcard{padding:14px 14px 18px}' +
      '#ztpSetup .ztp-tcard p{margin:.7em .3em 0;font:400 22px/1.3 Georgia,serif!important;letter-spacing:.02em}' +
      '#ztpSetup.land .ztp-tcard{width:min(48vw,420px)}' +
      '#ztpSetup.land .ztp-row{gap:42px}' +
      '#ztpSetup.port .ztp-solo p{font-size:clamp(22px,4.2vh,34px);line-height:1.3;margin:.45em .15em .1em}' +
      '#ztpSetup.port .ztp-stage{padding:6px 4px 0}' +
      '#ztpSetup.port .ztp-solo{width:min(98vw,640px)}' +
      '#ztpSetup.port .ztp-solo canvas,#ztpSetup.port .ztp-solo img{flex:1 1 auto;width:100%;height:100%;min-height:0;object-fit:contain}' +
      '#ztpSetup .ztp-dock h2{margin:0 0 12px;font:400 clamp(18px,3.2vh,28px)/1 Georgia,serif;letter-spacing:.28em}' +
      '#ztpSetup .ztp-pills{gap:10px}' +
      '#ztpSetup .ztp-pills button{font:16px/1 Georgia,serif;letter-spacing:.08em;min-height:44px;padding:0 1.2em;' +
      'display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}' +
      '#ztpSetup.land .ztp-pills button{font-size:15px;min-height:44px}' +
      '#ztpSetup.port .ztp-dock{max-height:38vh;padding:8px 10px calc(12px + env(safe-area-inset-bottom))}' +
      '#ztpSetup .ztp-sheet,body.ztp-setup #kjoin.ztp-join-panel{bottom:calc(108px + env(safe-area-inset-bottom))}' +
      /* during play-lock, keep fixed UI inside #rot so a CSS rotate actually carries the rink */
      'body.ztp-rotlock #rot{position:fixed;left:0;top:0;transform-origin:0 0;overflow:hidden;z-index:1}' +
      'body.ztp-rotlock #rot canvas.full,body.ztp-rotlock #rot #cv,' +
      'body.ztp-rotlock #rot #score,body.ztp-rotlock #rot #big,body.ztp-rotlock #rot #tip,' +
      'body.ztp-rotlock #rot #fx,body.ztp-rotlock #rot #stage,body.ztp-rotlock #rot #wrap,' +
      'body.ztp-rotlock #rot #pad{position:absolute!important;inset:0;width:100%!important;height:100%!important}' +
      'body.ztp-rotlock #rot #score{inset:auto 0  auto 0;top:6px;height:auto}' +
      'body.ztp-rotlock #rot #tip{inset:auto 0 8px 0;top:auto;height:auto}';
    document.head.appendChild(s);
  }

  /* Larger figures so the graphic fills the card instead of floating in empty frame. */
  function drawArt(cv, i, port) {
    var w = cv.width = port ? 720 : 640, h = cv.height = port ? 980 : 400, x = cv.getContext('2d');
    x.fillStyle = '#050403'; x.fillRect(0, 0, w, h);
    x.save();
    x.translate(w * 0.5, h * (port ? 0.70 : 0.78));
    x.scale(1, port ? 0.40 : 0.28);
    var iceR = port ? 420 : 260;
    var g = x.createRadialGradient(0, 0, 10, 0, 0, iceR);
    g.addColorStop(0, 'rgba(226,184,74,0.22)');
    g.addColorStop(0.5, 'rgba(200,160,80,0.09)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, iceR, 0, 7); x.fill();
    x.strokeStyle = 'rgba(226,184,74,0.32)'; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, iceR * 0.82, 0, 7); x.stroke();
    x.restore();
    function figure(cx, cy, sc, pose, gold) {
      x.save(); x.translate(cx, cy); x.scale(sc, sc);
      x.strokeStyle = gold ? '#e2b84a' : '#c08a22';
      x.fillStyle = gold ? '#1a150c' : '#0c0a06';
      x.lineWidth = 4; x.lineJoin = 'round'; x.lineCap = 'round';
      x.beginPath(); x.ellipse(0, -20, 16, 28, 0, 0, 7); x.fill(); x.stroke();
      x.beginPath(); x.arc(0, -56, 12, 0, 7); x.fill(); x.stroke();
      if (pose === 'check') {
        x.beginPath(); x.moveTo(-8, -8); x.lineTo(-36, 8); x.lineTo(-20, 30); x.stroke();
        x.beginPath(); x.moveTo(8, -6); x.lineTo(34, -28); x.lineTo(44, 6); x.stroke();
        x.beginPath(); x.moveTo(0, -20); x.lineTo(18, -70); x.stroke();
      } else if (pose === 'fall') {
        x.rotate(0.9);
        x.beginPath(); x.ellipse(0, -10, 16, 26, 0.3, 0, 7); x.fill(); x.stroke();
        x.beginPath(); x.arc(18, -40, 11, 0, 7); x.fill(); x.stroke();
      } else if (pose === 'poke') {
        x.beginPath(); x.moveTo(10, -18); x.lineTo(70, 8); x.lineWidth = 5; x.stroke();
        x.beginPath(); x.moveTo(-10, 0); x.lineTo(-28, 36); x.stroke();
      } else if (pose === 'stumble') {
        x.rotate(-0.45);
        x.beginPath(); x.ellipse(0, -16, 14, 24, 0, 0, 7); x.fill(); x.stroke();
        x.beginPath(); x.arc(0, -46, 11, 0, 7); x.fill(); x.stroke();
      } else if (pose === 'slap') {
        x.beginPath(); x.moveTo(-30, 10); x.lineTo(50, -50); x.lineWidth = 5; x.stroke();
        x.beginPath(); x.arc(54, -56, 5, 0, 7); x.fillStyle = '#fbe7a1'; x.fill();
      } else if (pose === 'goalie') {
        x.beginPath(); x.ellipse(0, 6, 28, 16, 0, 0, 7); x.fill(); x.stroke();
        x.beginPath(); x.moveTo(20, -20); x.lineTo(48, -8); x.lineWidth = 6; x.stroke();
      } else {
        x.beginPath(); x.moveTo(-12, 8); x.lineTo(-8, 40); x.moveTo(12, 8); x.lineTo(10, 40); x.stroke();
      }
      x.restore();
    }
    var sc = port ? 3.55 : 1.45, cy = port ? 0.52 : 0.52;
    if (i === 0) { figure(w * 0.34, h * cy, 1.15 * sc, 'check', 1); figure(w * 0.70, h * (cy + 0.06), 1.05 * sc, 'fall', 0); }
    else if (i === 1) {
      figure(w * 0.32, h * (cy + 0.02), 1.15 * sc, 'poke', 1);
      figure(w * 0.70, h * (cy + 0.04), 1.0 * sc, 'stumble', 0);
      x.fillStyle = '#fbe7a1'; x.beginPath(); x.arc(w * 0.80, h * (port ? 0.72 : 0.72), port ? 16 : 8, 0, 7); x.fill();
    } else if (i === 2) {
      figure(w * 0.46, h * cy, 1.2 * sc, 'slap', 1);
      x.strokeStyle = 'rgba(226,184,74,.35)';
      x.strokeRect(w * 0.74, h * (port ? 0.16 : 0.18), port ? 110 : 80, port ? 200 : 100);
    } else {
      figure(w * 0.42, h * (cy + 0.04), 1.2 * sc, 'goalie', 1);
      x.fillStyle = '#c08a22';
      x.fillRect(w * 0.22, h * (port ? 0.78 : 0.84), port ? 320 : 200, port ? 18 : 8);
      x.fillStyle = '#fbe7a1';
      x.beginPath(); x.arc(w * 0.66, h * (port ? 0.78 : 0.84) + (port ? 9 : 4), port ? 20 : 12, 0, 7); x.fill();
    }
    x.strokeStyle = 'rgba(251,231,161,0.15)'; x.strokeRect(8, 8, w - 16, h - 16);
  }

  function boostCards() {
    var box = document.getElementById('ztpSetup');
    if (!box) return;
    var port = box.classList.contains('port');
    var cards = box.querySelectorAll('.ztp-tcard');
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i], cv = el.querySelector('canvas');
      if (!cv) continue;
      var idx = el.dataset.i != null ? +el.dataset.i : i % 4;
      var solo = port && el.classList.contains('ztp-solo');
      /* 985 may reuse a canvas after a swipe; always paint our larger art. */
      if (cv._z986 === idx + (solo ? 10 : 0) && cv.width) continue;
      drawArt(cv, idx, solo || (port && cards.length === 1));
      cv._z986 = idx + (solo ? 10 : 0);
    }
  }

  function hookPills() {
    var box = document.getElementById('ztpSetup');
    if (!box || box._z986hook) return;
    box._z986hook = 1;
    box.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest && ev.target.closest('.ztp-pills button');
      if (!b) return;
      var t = (b.textContent || '').toLowerCase();
      if (/^enter$/.test(t) || /play the computer|host for 2|join \/ room|watch a game/.test(t)) {
        startPlayLock();
      }
    }, true);
  }

  function hookJoin() {
    ['kgo', 'vsai', 'host2'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && !el._z986) {
        el._z986 = 1;
        el.addEventListener('click', startPlayLock, true);
      }
    });
  }

  function startPlayLock() {
    if (rotOff || !isPad()) return;
    inPlay = true;
    document.body.classList.add('ztp-rotlock');
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        var el = document.documentElement;
        var fn = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen;
        if (fn) {
          var p = fn.call(el);
          if (p && p.catch) p.catch(function () {});
        }
      }
    } catch (e) {}
    try {
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('portrait').catch(function () {});
      }
    } catch (e2) {}
    applyPlayOrient();
  }

  function devAngle() {
    var a = screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : (window.orientation || 0);
    return ((a % 360) + 360) % 360;
  }

  function hookFit(V) {
    if (!V || hookedFit || rotOff) return;
    hookedFit = true;
    var orig = V.fit.bind(V);
    V.fit = function (W, H, top, horiz, bot) {
      if (inPlay && isPad()) {
        var vw = innerWidth, vh = innerHeight;
        if (vw > vh) { W = vh; H = vw; }
        else { W = vw; H = vh; }
        if (top == null) top = 34;
        return orig(W, H, top, false, bot);
      }
      return orig(W, H, top, horiz, bot);
    };
  }

  function applyPlayOrient() {
    if (rotOff || !isPad() || !inPlay) return;
    var rot = document.getElementById('rot');
    var V = (root.BHP && BHP.V) || root.V;
    hookFit(V);
    var W = innerWidth, H = innerHeight, land = W > H;
    var a = devAngle();
    /* Don't depend on angle===90/270 (tablets / some phones report 0 in landscape). */
    rotA = land ? ((a === 270 || a === 180) ? 270 : 90) : 0;
    var VW = land ? H : W, VH = land ? W : H;
    if (rot) {
      document.body.classList.add('ztp-rotlock');
      rot.style.position = 'fixed';
      rot.style.left = '0';
      rot.style.top = '0';
      rot.style.transformOrigin = '0 0';
      rot.style.width = VW + 'px';
      rot.style.height = VH + 'px';
      rot.style.transform = rotA === 90 ? 'translate(0px,' + H + 'px) rotate(-90deg)'
        : rotA === 270 ? 'translate(' + W + 'px,0px) rotate(90deg)' : 'none';
    }
    if (V) {
      V.unrot = rotA ? function (X, Y) {
        return rotA === 90 ? [innerHeight - Y, X] : [Y, innerWidth - X];
      } : null;
      V.fit(VW, VH - 30, 34);
    }
  }

  function applyNoLock() {
    /* ?rotlock=0: undo the older pad size() CSS-rotate so rotate can relayout. */
    if (!rotOff || !isPad()) return;
    var rot = document.getElementById('rot');
    var W = innerWidth, H = innerHeight;
    if (rot) {
      rot.style.transform = 'none';
      rot.style.width = W + 'px';
      rot.style.height = H + 'px';
    }
    document.body.classList.remove('ztp-rotlock');
    var V = (root.BHP && BHP.V) || root.V;
    if (V) { V.unrot = null; V.fit(W, H - 30, 34); }
  }

  function onResize() {
    boostCards();
    if (rotOff) applyNoLock();
    else if (inPlay) applyPlayOrient();
  }

  function boot() {
    css();
    hookPills();
    hookJoin();
    var mo = new MutationObserver(function () {
      hookPills(); hookJoin(); boostCards();
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    addEventListener('resize', function () { requestAnimationFrame(onResize); });
    addEventListener('orientationchange', function () { setTimeout(onResize, 80); });
    if (screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', function () { setTimeout(onResize, 80); });
    }
    /* Re-request lock on a later gesture if the first attempt was rejected (needs fullscreen). */
    document.addEventListener('pointerdown', function () {
      if (inPlay) startPlayLock();
    }, { passive: true });
    var n = 0;
    var t = setInterval(function () {
      n++;
      hookPills(); hookJoin(); boostCards();
      if (root.BHP && BHP.V) hookFit(BHP.V);
      if ((document.getElementById('ztpSetup') && document.querySelector('#ztpSetup .ztp-tcard')) || n > 60) {
        /* keep pumping a little so 985's delayed mount still gets bigger art */
        if (n > 80) clearInterval(t);
      }
    }, 50);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  root.ZTP986 = {
    startPlayLock: startPlayLock,
    applyPlayOrient: applyPlayOrient,
    boostCards: boostCards,
    inPlay: function () { return inPlay; }
  };
})(window);


/* ---- v0987.js ---- */
/* v0.9.87: body-check lunge past the slot end, then spring back onto the track.
   Hitting is a little easier: check reach * 1.25 (20–30%) and a slightly more
   forgiving close-speed / near-miss window, without making checks automatic.
   ?checkreach=0 keeps the v0.9.86 hit radius and window.
   ?checkreach=N sets the reach multiplier (default 1.25).
   Board-hit reaction hook is ready for an imported BoardHitFront_v02 clip;
   nothing is fetched or imported here. */
(function (root) {
  'use strict';
  var Q = (typeof location !== 'undefined' && location.search) || '';
  function qnum(k, def) {
    var m = String(Q).match(new RegExp('[?&]' + k + '=(-?[\\d.]+)'));
    if (!m) return def;
    var v = parseFloat(m[1]);
    return isNaN(v) ? def : v;
  }
  var HAS = /[?&]checkreach=/.test(Q);
  var RAW = qnum('checkreach', 1.25);
  var OLD = HAS && RAW === 0;
  var MUL = OLD ? 1 : (HAS ? Math.max(0.5, Math.min(2.5, RAW)) : 1.25);
  var OLD_REACH = 2.268;          // v0.9.81+ (R * 2.1 * 1.08)
  var REACH_N = OLD_REACH * MUL;
  var INTO_K = OLD ? 0.7 : 0.55;  // closing-speed threshold as a share of CHK.min
  var GRACE_T = OLD ? 0 : 0.1;    // seconds a near miss can still connect
  var GRACE_X = 1.12;             // extra reach during that short window
  var OV_MAX = 0.08;              // rink units past the slot end (~2.35 player radii)
  var OV_W = 14, OV_Z = 0.92;      // spring-damper back onto the track
  var CHK = { min: 0.5, hard: 1.5, kb: 0.55, down: 1.5, cd: 0.4 };
  var KD = { on: !/[?&]kd=0(?:&|$)/.test(Q), min: 0.8, p: 0.55, t0: 0.6, t1: 0.9, push: 0.35 };

  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }

  function hookSim() {
    var B = root.Bubble;
    if (!B || !B.Sim || B.Sim.prototype._z987) return false;
    var S = B.Sim.prototype;
    S._z987 = 1;
    var oChecks = S.checks, oStep = S.step, oPp = S.pp, oSnap = S.snap;
    var TR = function () { return B.TR; };
    var R = function () { return B.R; };

    S.pp = function (i) {
      var q = oPp.call(this, i), d = this._ovxy && this._ovxy[i];
      return d ? [q[0] + d[0], q[1] + d[1]] : q;
    };
    S.snap = function () {
      var o = oSnap.call(this), me = this;
      if (o && o.o && me._ovxy) {
        o.o = o.o.map(function (q, i) {
          var d = me._ovxy[i];
          return d ? [Math.round((q[0] + d[0]) * 1000) / 1000, Math.round((q[1] + d[1]) * 1000) / 1000] : q;
        });
      }
      return o;
    };

    S.checks = function (dt) {
      var pv = this.prevP && this.prevP.slice();
      oChecks.call(this, dt);
      if (OLD || !pv || !pv.length || dt <= 0) return;
      extraHits(this, dt, pv);
    };

    function extraHits(sim, dt, pv) {
      var T = TR(), r = R(), reach = r * REACH_N, P = [], i, j;
      for (i = 0; i < 12; i++) P.push(sim.pp(i));
      sim._chkNear = sim._chkNear || {};
      var near = sim._chkNear;
      for (i = 0; i < 12; i++) {
        if (!sim.fg(i) && !(sim.sn && sim.sn[i] > 0)) continue;
        var ix = (P[i][0] - pv[i][0]) / dt, iy = (P[i][1] - pv[i][1]) / dt;
        var vh = (sim.vh && sim.vh[i]) || [ix, iy];
        var vx = vh[0], vy = vh[1];
        var sp = Math.max(Math.hypot(vx, vy), Math.hypot(ix, iy));
        var minSp = CHK.min * (OLD ? 1 : 0.88);
        if (sp < minSp) continue;
        for (j = (1 - T[i].t) * 6; j < (1 - T[i].t) * 6 + 6; j++) {
          var dx = P[j][0] - P[i][0], dy = P[j][1] - P[i][1];
          var d = Math.hypot(dx, dy) || 1e-6, key = i * 12 + j;
          var into = Math.max(vx * dx / d + vy * dy / d, ix * dx / d + iy * dy / d);
          if (d < reach * 1.2 && into > 0) near[key] = sim.clk;
          if ((sim.cd[key] || 0) > sim.clk) continue;
          var inReach = d <= reach;
          var grace = GRACE_T && (sim.clk - (near[key] || -9) <= GRACE_T) && d <= reach * GRACE_X;
          if (!inReach && !grace) continue;
          if (into < CHK.min * INTO_K) continue;
          applyHit(sim, T, i, j, dx / d, dy / d, into, vx, vy);
        }
      }
    }

    function applyHit(sim, T, i, j, nx, ny, into, vx, vy) {
      var key = i * 12 + j;
      sim.cd[key] = sim.clk + CHK.cd;
      var cks = sim.stat = sim.stat || {};
      cks.chk = (cks.chk || 0) + 1;
      cks.chk987 = (cks.chk987 || 0) + 1;
      var kb = CHK.kb * (T[j].k === 'G' ? 0.5 : 1) * into;
      sim.ko = sim.ko || T.map(function () { return [0, 0]; });
      if (!sim.ko[j]) sim.ko[j] = [0, 0];
      if (!sim.ko[i]) sim.ko[i] = [0, 0];
      sim.ko[j][0] += nx * kb + vx * 0.15;
      sim.ko[j][1] += ny * kb + vy * 0.15;
      var KO = B.KO, kos = cl((into - CHK.min) / (CHK.hard - CHK.min), 0, 1);
      if (KO && KO.on && T[j].k !== 'G' && sim.dn[j] <= 0 && Math.random() < KO.p0 + (KO.p1 - KO.p0) * kos) {
        sim.koff = sim.koff || T.map(function () { return 0; });
        sim.koff[j] = 1;
        sim.dn[j] = CHK.down;
        sim.ko[j][0] += nx * KO.push * into;
        sim.ko[j][1] += ny * KO.push * into;
        if (sim.c === j) { sim.c = -1; sim.cool = j; sim.coolT = 0.4; sim.v = [nx * 1.2 + vx * 0.3, ny * 1.2 + vy * 0.3]; }
        sim.kdn = [((sim.kdn || [0])[0] + 1) % 1000, j, i];
        (sim.stat.koff = (sim.stat.koff || 0) + 1);
        sim.ev = 'bigcheck';
      } else if (KD.on && into <= CHK.hard && T[j].k !== 'G' && sim.dn[j] <= 0 && Math.random() < KD.p * cl((into - KD.min) / (CHK.hard - KD.min), 0, 1)) {
        var kt = KD.t0 + Math.random() * (KD.t1 - KD.t0);
        sim.dn[j] = kt;
        sim.kdT = sim.kdT || T.map(function () { return 0; });
        sim.kdT[j] = kt;
        sim.ko[j][0] += nx * KD.push * into;
        sim.ko[j][1] += ny * KD.push * into;
        if (sim.c === j) { sim.c = -1; sim.cool = j; sim.coolT = 0.4; sim.v = [nx * 1.0 + vx * 0.3, ny * 1.0 + vy * 0.3]; }
        sim.kdn = [((sim.kdn || [0])[0] + 1) % 1000, j, i];
        (sim.stat.kd = (sim.stat.kd || 0) + 1);
        sim.ev = 'knockdown';
      } else if (into > CHK.hard && T[j].k !== 'G') {
        sim.dn[j] = CHK.down;
        sim.ev = 'bigcheck';
        if (sim.c === j) { sim.c = -1; sim.cool = j; sim.coolT = 0.4; sim.v = [nx * 1.2 + vx * 0.3, ny * 1.2 + vy * 0.3]; }
      } else sim.ev = 'check';
      if (sim.knock) sim.knock(j, vx, vy);
      sim.fx = [((sim.fx || [0])[0] + 1) % 1000, sim.ev === 'bigcheck' ? 'B' : sim.ev === 'knockdown' ? 'K' : 'C', i, Math.round(nx * 100) / 100, Math.round(ny * 100) / 100];
      sim.hit = { j: j, s: Math.min(1, into / 3) };
      sim.ln[i] = 0.35;
      sim.ko[i][0] += nx * kb * 0.3;
      sim.ko[i][1] += ny * kb * 0.3;
    }

    function tanAt(tr, u) {
      var a = B.pos(tr, Math.max(0, u - 0.02)), b = B.pos(tr, Math.min(1, u + 0.02));
      var dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
      return [dx / m, dy / m];
    }

    function lungePast(sim, dt) {
      if (dt <= 0 || !sim.u || !sim.o) return;
      var T = TR(), n = T.length;
      sim._ov = sim._ov || T.map(function () { return 0; });
      sim._ovv = sim._ovv || T.map(function () { return 0; });
      sim._ovxy = sim._ovxy || T.map(function () { return [0, 0]; });
      sim._ovCd = sim._ovCd || T.map(function () { return 0; });
      sim._ovHold = sim._ovHold || T.map(function () { return 0; });
      sim._ovU = sim._ovU || sim.u.slice();
      var i;
      for (i = 0; i < n; i++) {
        var tr = T[i], o = sim.o && sim.o[i];
        sim._ovxy[i] = [0, 0];
        if (!tr || tr.k === 'G') { sim._ov[i] = 0; sim._ovv[i] = 0; continue; }
        var u = sim.u[i], u0 = sim._ovU[i], lu;
        if (sim.lu && sim.lu[i] != null) lu = sim.lu[i];
        else if (sim.mv && sim.mv[i] != null) lu = sim.mv[i];
        else lu = dt > 0 ? (u - u0) / dt : 0;
        sim._ovU[i] = u;
        sim._ovCd[i] = Math.max(0, (sim._ovCd[i] || 0) - dt);
        var held = !!(sim.fg && sim.fg(i)) || (sim.sn && sim.sn[i] > 0) || (sim.ln && sim.ln[i] > 0);
        var atHi = u >= 0.985, atLo = u <= 0.015;
        var spd = Math.abs(lu) * (tr.len || 1);
        var sign = 0;
        if (held && atHi && lu > 0.12 && (u0 < 0.985 || spd > 0.4) && sim._ovCd[i] <= 0) sign = 1;
        else if (held && atLo && lu < -0.12 && (u0 > 0.015 || spd > 0.4) && sim._ovCd[i] <= 0) sign = -1;
        if (sign) {
          var pulse = Math.min(OV_MAX, 0.042 + spd * 0.05);
          sim._ov[i] = sign * pulse;
          sim._ovv[i] = 0;
          sim._ovHold[i] = 0.16;
          sim._ovCd[i] = 0.55;
        }
        sim._ovHold[i] = Math.max(0, (sim._ovHold[i] || 0) - dt);
        if (sim._ovHold[i] > 0) {
          sim._ovv[i] = 0;
        } else {
          /* spring-damper back onto the track (zeta close to 1 so it doesn't reverse) */
          var acc = -OV_W * OV_W * sim._ov[i] - 2 * OV_Z * OV_W * sim._ovv[i];
          sim._ovv[i] += acc * dt;
          sim._ov[i] += sim._ovv[i] * dt;
        }
        if (Math.abs(sim._ov[i]) < 0.001 && Math.abs(sim._ovv[i]) < 0.01) {
          sim._ov[i] = 0; sim._ovv[i] = 0;
        }
        sim._ov[i] = cl(sim._ov[i], -OV_MAX * 1.05, OV_MAX * 1.05);
        if (!sim._ov[i]) continue;
        var tn = tanAt(tr, u);
        var ox = tn[0] * sim._ov[i], oy = tn[1] * sim._ov[i];
        if (B.BRD) {
          var bq = B.pos(tr, u), mrg = B.BRD.m, L = B.L;
          var lo = [mrg, 0.05 + mrg], hi = [1 - mrg, L - 0.05 - mrg];
          var ax, wo, lim;
          for (ax = 0; ax < 2; ax++) {
            wo = (ax === 0 ? (bq[0] + (o ? o[0] : 0) + ox) : (bq[1] + (o ? o[1] : 0) + oy));
            if (wo < lo[ax]) { lim = lo[ax] - bq[ax] - (o ? o[ax] : 0); if (ax === 0) ox = Math.max(ox, lim); else oy = Math.max(oy, lim); }
            if (wo > hi[ax]) { lim = hi[ax] - bq[ax] - (o ? o[ax] : 0); if (ax === 0) ox = Math.min(ox, lim); else oy = Math.min(oy, lim); }
          }
        }
        sim._ovxy[i] = [ox, oy];
      }
    }

    /* Fix board-clamp bookkeeping: store the actual delta left on o. */
    S.step = function (dt) {
      var r = oStep.call(this, dt);
      lungePast(this, dt || 0);
      return r;
    };

    return true;
  }

  /* Ready hook for Justin's BoardHitFront_v02 clip. Plays it if a mixer action
     is already present on the skater; never fetches or imports a file. */
  var BH_CLIP = {
    Front: 'HP_BoardHitFront_v02',
    Back: 'HP_BoardHitBack_v02',
    Left: 'HP_BoardHitLeft_v02',
    Right: 'HP_BoardHitRight_v02',
    /* reserved path once the clip is ready — do not load it from this file */
    dir: 'anim/v02/'
  };

  function playReadyClip(k, dir, t) {
    if (!k) return false;
    var pack = k.bhClip || k.clips || (root.BH_BOARDHIT_CLIPS);
    if (!pack) return false;
    var act = pack[dir] || pack['BoardHit' + dir] || pack[BH_CLIP[dir]] || pack.Front;
    if (!act) return false;
    try {
      if (typeof act.play === 'function') {
        if (act.time != null && t != null) {
          var dur = (act.getClip && act.getClip() && act.getClip().duration) || act._clip && act._clip.duration || 16 / 24;
          act.time = Math.max(0, Math.min(dur, t));
        }
        if (act.isRunning && !act.isRunning()) act.play();
        else if (!act.isRunning) act.play();
        if (act.setEffectiveWeight) act.setEffectiveWeight(1);
        return true;
      }
    } catch (e) {}
    return false;
  }

  function hookView() {
    var R3 = root.Bubble3D;
    if (!R3 || !R3.prototype || R3.prototype._z987bh) return false;
    R3.prototype._z987bh = 1;
    var oRen = R3.prototype.render;
    if (!oRen) return false;
    R3.prototype.render = function (st, dt, opt) {
      if (st && st.bh && this.pl) {
        for (var i = 0; i < 12; i++) {
          var b = st.bh[i];
          if (!b || !b.t) continue;
          var pl = this.pl[i], k = pl && pl.userData && pl.userData.sk;
          playReadyClip(k, b.dir || 'Front', b.t);
        }
      }
      return oRen.call(this, st, dt, opt);
    };
    return true;
  }

  function boot() {
    hookSim();
    hookView();
    var n = 0;
    var t = setInterval(function () {
      n++;
      var okS = hookSim(), okV = hookView();
      if ((okS || (root.Bubble && root.Bubble.Sim && root.Bubble.Sim.prototype._z987)) && n > 4) {
        /* keep a moment for late Bubble3D */
        if (n > 40) clearInterval(t);
      }
      if (n > 80) clearInterval(t);
    }, 50);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  root.ZTP987 = {
    mul: MUL, old: OLD, reachN: REACH_N, oldReachN: OLD_REACH,
    intoK: INTO_K, graceT: GRACE_T, graceX: GRACE_X,
    ovMax: OV_MAX, boardHit: BH_CLIP,
    hookSim: hookSim, hookView: hookView
  };
})(window);


/* ---- v0992.js ---- */
/* v0.9.92 Pass 1: live top-band stats, springy split-bar score, end-of-game
   stat overlay with a rotating chill-pose skater, and framed board-panel ads.
   Keeps v0.9.91 replays, board-top colours, thumb control, and puck feel.
   ?ads=0 hides board ads (they are on by default in this build). */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, THREE = root.THREE;
  var L = (B && B.L) || 2;
  var COL_RED = '#ff5a6e', COL_BLUE = '#3aa8ff';
  var ADS_OFF = /[?&]ads=0(?:&|$)/.test(location.search || '');
  var NEW_H = 0.04954, AD_H = NEW_H * 0.68, AD_Z = NEW_H * 0.52;
  var CORN = 0.14, NET_HALF = 0.13;

  function qon(n) { return new RegExp('[?&]' + n + '=').test(location.search || ''); }
  function L3(x, y, h) { return new THREE.Vector3(y, h || 0, x); }
  function teamOf(sim, i) {
    if (i == null || i < 0) return -1;
    try { if (sim && typeof sim.team === 'function') return sim.team(i); } catch (e) {}
    return i >= 6 ? 1 : 0;
  }
  function zs0() {
    return {
      sog: [0, 0], shot: [0, 0], hit: [0, 0], kd: [0, 0],
      save: [0, 0], poss: [0, 0], fast: [0, 0]
    };
  }
  function packZs(z) {
    function r(a) { return [Math.round((a[0] || 0) * 100) / 100, Math.round((a[1] || 0) * 100) / 100]; }
    return {
      sog: (z.sog || [0, 0]).slice(), shot: (z.shot || [0, 0]).slice(),
      hit: (z.hit || [0, 0]).slice(), kd: (z.kd || [0, 0]).slice(),
      save: (z.save || [0, 0]).slice(), poss: r(z.poss || [0, 0]),
      fast: r(z.fast || [0, 0])
    };
  }
  function savePct(z, t) {
    var ga = z && z.sog ? (z.sog[1 - t] || 0) : 0; /* goals are also SOG; saves vs SOG against */
    var sv = z && z.save ? (z.save[t] || 0) : 0;
    var shotsAgainst = sv + (/* goals against */ 0);
    /* Save % = saves / (saves + goals against). Goals against ≈ opponent goals. */
    return savePct2(sv, arguments[2] != null ? arguments[2] : 0);
  }
  function savePctOf(z, t, goalsAgainst) {
    var sv = (z && z.save && z.save[t]) || 0;
    var den = sv + (goalsAgainst || 0);
    if (den <= 0) return null;
    return Math.round(100 * sv / den);
  }

  /* ---------- live stats from the sim ---------- */
  function hookSim(S) {
    if (!S || !S.prototype || S.prototype._stat992) return;
    S.prototype._stat992 = 1;
    var oStep = S.prototype.step;
    if (oStep) {
      S.prototype.step = function (dt) {
        var z = this._zs992 = this._zs992 || zs0();
        if (this.c >= 0) this._carryT992 = teamOf(this, this.c);
        var ev0 = this.ev, f0 = this.fx && this.fx[0];
        var sc0 = this.sc ? this.sc[0] : 0, sc1 = this.sc ? this.sc[1] : 0;
        var spd0 = this.v ? Math.hypot(this.v[0], this.v[1]) : 0;
        oStep.call(this, dt);
        if (!(dt > 0)) return;
        if (this.pause <= 0 && this.over < 0 && !this.pg && !this.launch && this.c >= 0) {
          var ct = teamOf(this, this.c);
          if (ct === 0 || ct === 1) z.poss[ct] += dt;
        }
        if (this.ev && this.ev !== ev0) {
          if (this.ev === 'shot' || this.ev === 'onetimer') {
            var t = this._carryT992;
            if (t !== 0 && t !== 1 && this.c >= 0) t = teamOf(this, this.c);
            if (t === 0 || t === 1) {
              z.shot[t]++;
              var sp = this.v ? Math.hypot(this.v[0], this.v[1]) : spd0;
              if (sp > z.fast[t]) z.fast[t] = sp;
              this._pend992 = { t: t, until: (this.clk || 0) + 2.2, sog: 0 };
            }
          }
          if (this.ev === 'save' || this.ev === 'glove' || this.ev === 'padsave') {
            var gt = -1;
            if (this.c >= 0 && teamOf(this, this.c) >= 0 && (B.TR && B.TR[this.c] && B.TR[this.c].k === 'G')) gt = teamOf(this, this.c);
            if (gt < 0) gt = (this.p && this.p[1] < L / 2) ? 0 : 1;
            if (gt === 0 || gt === 1) {
              z.save[gt]++;
              var p = this._pend992;
              if (p && p.t !== gt && !p.sog) { z.sog[p.t]++; p.sog = 1; }
            }
          }
          if (this.ev === 'goal0' || this.ev === 'goal1') {
            var gt2 = this.ev === 'goal1' ? 1 : 0;
            var p2 = this._pend992;
            if (p2 && p2.t === gt2 && !p2.sog) { z.sog[gt2]++; p2.sog = 1; }
            else if (!p2 || !p2.sog) z.sog[gt2]++;
          }
        }
        if (this.sc && (this.sc[0] > sc0 || this.sc[1] > sc1)) {
          var tg = this.sc[0] > sc0 ? 0 : 1;
          var p3 = this._pend992;
          if (!(p3 && p3.sog && p3.t === tg)) {
            /* goal() may not set ev to goalN on every path */
            if (!(this.ev === 'goal0' || this.ev === 'goal1')) z.sog[tg]++;
          }
        }
        if (this.fx && this.fx[0] !== f0 && this.fx[1] && 'CBK'.indexOf(this.fx[1]) >= 0) {
          var hi = this.fx[2], ht = teamOf(this, hi);
          if (ht === 0 || ht === 1) {
            z.hit[ht]++;
            if (this.fx[1] === 'K') z.kd[ht]++;
          }
        }
        if (this._pend992 && (this.clk || 0) > this._pend992.until) this._pend992 = null;
      };
    }
    var oSnap = S.prototype.snap;
    if (oSnap) {
      S.prototype.snap = function () {
        var s = oSnap.call(this);
        s.zs = packZs(this._zs992 || zs0());
        return s;
      };
    }
    var oReset = S.prototype.reset;
    if (oReset) {
      S.prototype.reset = function () {
        this._zs992 = zs0();
        this._pend992 = null;
        this._carryT992 = -1;
        return oReset.apply(this, arguments);
      };
    }
  }

  /* ---------- HUD: top stats + bottom split score ---------- */
  var hud = {
    w: 0.5, v: 0, target: 0.5, last0: 0, last1: 0,
    flourishUntil: 0, flourishTo: 0.5, sprung: 0
  };
  function shareW(s0, s1) {
    var t = (s0 || 0) + (s1 || 0), min = 0.14;
    if (t <= 0) return 0.5;
    return Math.max(min, Math.min(1 - min, s0 / t));
  }
  function bumpScore(s0, s1) {
    s0 = s0 || 0; s1 = s1 || 0;
    if (s0 === hud.last0 && s1 === hud.last1) return;
    var wasZero = (hud.last0 + hud.last1) === 0;
    hud.last0 = s0; hud.last1 = s1;
    if (s0 + s1 === 0) {
      hud.target = 0.5; hud.flourishUntil = 0;
    } else if (wasZero && (s0 + s1) === 1) {
      hud.target = s0 ? 0.955 : 0.045;
      hud.flourishTo = shareW(s0, s1);
      hud.flourishUntil = performance.now() + 560;
      hud.v += (hud.target - hud.w) * 10;
    } else {
      hud.target = shareW(s0, s1);
      hud.flourishUntil = 0;
    }
  }
  function stepBar(dt) {
    if (hud.flourishUntil && performance.now() > hud.flourishUntil) {
      hud.target = hud.flourishTo;
      hud.flourishUntil = 0;
    }
    var k = hud.flourishUntil ? 260 : 140, d = hud.flourishUntil ? 16 : 12;
    var a = (hud.target - hud.w) * k - hud.v * d;
    hud.v += a * dt;
    hud.w += hud.v * dt;
    if (hud.w < 0.02) hud.w = 0.02;
    if (hud.w > 0.98) hud.w = 0.98;
  }
  function cssHud() {
    if (document.getElementById('bh992css')) return;
    var s = document.createElement('style');
    s.id = 'bh992css';
    s.textContent = [
      '#score,#sc{pointer-events:none!important}',
      '#bhLiveStats{position:fixed;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;',
      'display:flex;gap:10px;justify-content:center;align-items:stretch;flex-wrap:wrap;',
      'max-width:min(92vw,720px);width:86%;font:600 11px/1.15 system-ui,Segoe UI,sans-serif;color:#e8eef8;',
      'text-shadow:0 1px 2px #000a}',
      'body.bh-phone #bhLiveStats{top:calc(env(safe-area-inset-top, 0px) + 92px)}',
      'body.bh-tv #bhLiveStats{top:7.2vh;width:min(70vw,820px)}',
      '.bhStat{flex:1 1 70px;min-width:70px;background:#0c1226bb;border:1px solid #ffffff22;border-radius:10px;padding:4px 6px 5px}',
      '.bhStat .k{display:block;text-align:center;font-size:9px;letter-spacing:.08em;text-transform:uppercase;opacity:.7;margin-bottom:2px}',
      '.bhStat .row{display:flex;justify-content:space-between;align-items:baseline;gap:6px}',
      '.bhStat .n0{color:' + COL_RED + ';font-weight:800;font-size:13px}',
      '.bhStat .n1{color:' + COL_BLUE + ';font-weight:800;font-size:13px}',
      '.bhStat .sub{display:flex;justify-content:space-between;font-size:9px;opacity:.85;margin-top:1px}',
      '#bhScore{position:fixed;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;',
      'height:56px;width:min(88vw,640px);border-radius:14px;overflow:hidden;',
      'box-shadow:0 6px 18px #0008, inset 0 0 0 2px #0006}',
      'body.bh-phone #bhScore{bottom:36px;height:52px;width:min(74vw,300px)}',
      'body.bh-tv #bhScore{bottom:7.4vh;height:72px;width:min(54vw,760px)}',
      '#bhScore .fill{position:absolute;top:0;bottom:0}',
      '#bhScore .fill0{left:0;background:linear-gradient(180deg,#ff7a8a 0%,#ff5a6e 55%,#e0374c 100%)}',
      '#bhScore .fill1{right:0;background:linear-gradient(180deg,#6bc2ff 0%,#3aa8ff 55%,#1a7ae0 100%)}',
      '#bhScore .num{position:absolute;top:50%;transform:translate(-50%,-50%);',
      'font:800 42px/1 system-ui,Segoe UI,sans-serif;color:#fff;letter-spacing:-.02em;',
      '-webkit-text-stroke:2px #111;paint-order:stroke fill;',
      'text-shadow:1px 0 0 #000, -1px 0 0 #000, 0 1px 0 #000, 0 -1px 0 #000, 0 2px 0 #0003}',
      'body.bh-tv #bhScore .num{font-size:56px;-webkit-text-stroke:2.4px #111}',
      '#bhScore .num.center{left:50%}',
      '#score, #sc{font-size:15px!important;font-weight:700}',
      '#score > span:not(.t), #sc > span:not(.t){display:none!important}',
      'body.bh-tv #sc{top:1.4vh;font-size:2.4vh!important}',
      'body.bh-end #big{opacity:0!important;visibility:hidden!important;pointer-events:none!important}',
      '#bhEnd{position:fixed;inset:0;z-index:80;display:none;flex-direction:column;align-items:center;',
      'justify-content:flex-end;padding:22vh 4vw 3vh;box-sizing:border-box;',
      'background:radial-gradient(ellipse at 50% 28%, rgba(8,12,24,.18) 0%, rgba(8,12,24,.78) 52%, rgba(8,12,24,.94) 100%);',
      'color:#fff;font:16px/1.3 system-ui,Segoe UI,sans-serif}',
      'body.bh-phone #bhEnd{padding:10vh 4vw 8vh}',
      '#bhEnd .panel{width:min(520px,94vw);background:#0c1226ee;border:1px solid #ffffff22;border-radius:16px;',
      'padding:10px 14px 12px;height:min(56vh, 520px);max-height:56vh;overflow:hidden;box-shadow:0 12px 40px #000c;display:flex;flex-direction:column;min-height:0}',
      '#bhEnd .list{overflow:auto;flex:1;min-height:0}',
      '#bhEnd h2{margin:0 0 8px;text-align:center;font:800 20px/1.2 system-ui,sans-serif}',
      '#bhEnd .erow{margin:0 0 6px}',
      '#bhEnd .elab{font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.7;text-align:center;margin-bottom:3px}',
      '#bhEnd .ebar{display:flex;height:16px;border-radius:8px;overflow:hidden;box-shadow:inset 0 0 0 1px #0006}',
      '#bhEnd .ebar>i{display:block;height:100%;min-width:8px}',
      '#bhEnd .ebar .a{background:' + COL_RED + '}',
      '#bhEnd .ebar .b{background:' + COL_BLUE + '}',
      '#bhEnd .evals{display:flex;justify-content:space-between;font-weight:800;margin-top:2px}',
      '#bhEnd .evals span:first-child{color:' + COL_RED + '}',
      '#bhEnd .evals span:last-child{color:' + COL_BLUE + '}',
      '#bhEnd .btns{display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap}',
      '#bhEnd button{pointer-events:auto;cursor:pointer;font:700 15px system-ui,sans-serif;border:0;border-radius:10px;',
      'padding:10px 18px;background:#ffc83a;color:#211}',
      '#bhEnd button.alt{background:#ffffff1a;color:#fff;border:1px solid #fff4}',
      '#bhEnd.stage2 .panel{max-height:40vh}',
      /* v0.9.165: the account post card (shared ztp-account, z-index 70) sat under the full-screen #bhEnd (80), so Post could not be pressed. */
      /* v0.9.168: on the phone, while the initials card is up, the kept stats switch to a compact two-column layout
         so all ten rows stay readable under the card. Play Again stays below the list. */
      '#bhEnd.keepstats168.cardup168{padding-bottom:14px}',
      '#bhEnd.keepstats168.cardup168 .panel{padding:6px 10px 8px}',
      '#bhEnd.keepstats168.cardup168 h2{font-size:15px;margin:0 0 3px}',
      '#bhEnd.keepstats168.cardup168 .list{display:grid;grid-template-columns:1fr 1fr;column-gap:14px;row-gap:3px;align-content:start;overflow:hidden;padding-bottom:3px;box-sizing:border-box}',
      '#bhEnd.keepstats168.cardup168 .erow{margin:0;min-width:0}',
      '#bhEnd.keepstats168.cardup168 .elab{font-size:9px;margin-bottom:1px;letter-spacing:.05em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#bhEnd.keepstats168.cardup168 .ebar{height:6px;border-radius:3px}',
      '#bhEnd.keepstats168.cardup168 .ebar>i{min-width:4px}',
      '#bhEnd.keepstats168.cardup168 .evals{font-size:12px;line-height:1.15;margin-top:1px}',
      '#bhEnd.keepstats168.cardup168 .btns{margin-top:6px}',
      '#bhEnd.keepstats168.cardup168 button{padding:8px 18px}',
      /* v0.9.168: phone Play Again stage with no initials card (a loss, a solo phone, or the moment before the card): let the kept stats use the taller stage-one panel. */
      'body.bh-phone #bhEnd.keepstats168:not(.cardup168) .panel{height:min(56vh, 520px);max-height:56vh}',
      /* v0.9.168: short phones leave little room under the initials card; drop the bars and tighten rows so all ten stats still fit. */
      '#bhEnd.keepstats168.cardup168.tight168 h2{display:none}',
      '#bhEnd.keepstats168.cardup168.tight168 .list{row-gap:1px}',
      '#bhEnd.keepstats168.cardup168.tight168 .erow{display:flex;align-items:baseline;justify-content:space-between;gap:6px}',
      '#bhEnd.keepstats168.cardup168.tight168 .elab{margin:0;text-align:left;flex:1;min-width:0}',
      '#bhEnd.keepstats168.cardup168.tight168 .ebar{display:none}',
      '#bhEnd.keepstats168.cardup168.tight168 .evals{margin:0;gap:8px;flex:none;font-size:12px}',
      '#bhEnd.keepstats168.cardup168.tight168 .panel{padding:5px 10px 6px}',
      '#bhEnd.keepstats168.cardup168.tight168 .btns{margin-top:4px}',
      '#bhEnd.keepstats168.cardup168.tight168 button{padding:6px 16px}',
      '#ztpEnd{z-index:90!important}'
    ].join('');
    (document.head || document.documentElement).appendChild(s);
  }
  function el(id, html, css) {
    var n = document.getElementById(id);
    if (!n) { n = document.createElement('div'); n.id = id; if (css) n.style.cssText = css; document.body.appendChild(n); }
    if (html != null) n.innerHTML = html;
    return n;
  }
  function fmtPoss(s) {
    s = Math.round(s || 0);
    var m = Math.floor(s / 60);
    return m > 0 ? (m + ':' + ('0' + (s % 60)).slice(-2)) : (s + 's');
  }
  function possPct(z, t) {
    var a = (z && z.poss && z.poss[0]) || 0, b = (z && z.poss && z.poss[1]) || 0, tot = a + b;
    if (tot < 0.2) return '—';
    return Math.round(100 * (t ? b : a) / tot) + '%';
  }
  function paintLive(st) {
    cssHud();
    document.body.classList.toggle('bh-phone', isPhone());
    document.body.classList.toggle('bh-tv', !isPhone());
    var z = (st && st.zs) || zs0();
    var sc = (st && st.sc) || [0, 0];
    var ga0 = sc[1] || 0, ga1 = sc[0] || 0;
    var p0 = savePctOf(z, 0, ga0), p1 = savePctOf(z, 1, ga1);
    var box = el('bhLiveStats');
    function cell(lab, a, b, sa, sb) {
      return '<div class="bhStat"><span class="k">' + lab + '</span><div class="row"><span class="n0">' + a + '</span><span class="n1">' + b + '</span></div>' +
        (sa || sb ? '<div class="sub"><span>' + (sa || '') + '</span><span>' + (sb || '') + '</span></div>' : '') + '</div>';
    }
    box.innerHTML =
      cell('Shots on goal', z.sog[0] || 0, z.sog[1] || 0) +
      cell('Hits', z.hit[0] || 0, z.hit[1] || 0) +
      cell('Saves', z.save[0] || 0, z.save[1] || 0, p0 == null ? '' : p0 + '%', p1 == null ? '' : p1 + '%') +
      cell('Possession', possPct(z, 0), possPct(z, 1));
    paintScoreBar(st);
    shrinkHeader(st);
  }
  function paintScoreBar(st) {
    var sc = (st && st.sc) || [0, 0];
    bumpScore(sc[0], sc[1]);
    var box = el('bhScore',
      '<div class="fill fill0"></div><div class="fill fill1"></div>' +
      '<div class="num n0"></div><div class="num n1"></div><div class="num center"></div>');
    var f0 = box.querySelector('.fill0'), f1 = box.querySelector('.fill1');
    var n0 = box.querySelector('.n0'), n1 = box.querySelector('.n1'), nc = box.querySelector('.center');
    var w = hud.w;
    f0.style.width = (w * 100).toFixed(2) + '%';
    f1.style.width = ((1 - w) * 100).toFixed(2) + '%';
    var tiedZero = (sc[0] + sc[1]) === 0;
    if (tiedZero) {
      nc.style.display = 'block'; nc.textContent = '0';
      n0.style.display = 'none'; n1.style.display = 'none';
    } else {
      nc.style.display = 'none';
      n0.style.display = 'block'; n1.style.display = 'block';
      n0.textContent = String(sc[0]);
      n1.textContent = String(sc[1]);
      n0.style.left = (w * 50).toFixed(2) + '%';
      n1.style.left = (w * 100 + (1 - w) * 50).toFixed(2) + '%';
    }
  }
  function shrinkHeader(st) {
    var clock = '';
    if (st) {
      var tm = Math.max(0, st.tm || 0);
      clock = (st.pon ? (st.per > 3 ? 'OT ' : 'P' + st.per + ' ') : '') +
        (st.pon && st.per > 3 ? '' : Math.floor(tm / 60) + ':' + ('0' + (tm % 60)).slice(-2));
      if (!st.pon) clock = Math.floor(tm / 60) + ':' + ('0' + (tm % 60)).slice(-2);
    }
    var scEl = document.getElementById('score') || document.getElementById('sc');
    if (!scEl) return;
    /* Keep period/clock only — scores live in the bottom split bar. */
    if (scEl.dataset.bh992 !== clock) {
      scEl.dataset.bh992 = clock;
      scEl.innerHTML = '<span class="t">' + clock + '</span>';
    }
  }
  function isPhone() {
    if (root.BHP && root.BHP.R3 && root.BHP.R3.phone) return true;
    if (root.BHT && root.BHT.R3 && root.BHT.R3.phone) return true;
    return /pad/i.test(location.pathname || '');
  }

  /* ---------- end-of-game overlay ---------- */
  var end = { on: 0, stage: 0, hero: -1, ang: 0, hid: null, cb: null, lastOver: -1 };
  function statRows(st) {
    var z = (st && st.zs) || zs0();
    var sc = (st && st.sc) || [0, 0];
    function pctLabel(v) { return v == null ? '—' : (v + '%'); }
    var p0 = savePctOf(z, 0, sc[1]), p1 = savePctOf(z, 1, sc[0]);
    var rows = [
      ['Goals', sc[0] || 0, sc[1] || 0, String(sc[0] || 0), String(sc[1] || 0)],
      ['Shots on goal', z.sog[0] || 0, z.sog[1] || 0, String(z.sog[0] || 0), String(z.sog[1] || 0)],
      ['Shot attempts', z.shot[0] || 0, z.shot[1] || 0, String(z.shot[0] || 0), String(z.shot[1] || 0)],
      ['Saves', z.save[0] || 0, z.save[1] || 0, String(z.save[0] || 0), String(z.save[1] || 0)],
      ['Save %', p0 == null ? 0 : p0, p1 == null ? 0 : p1, pctLabel(p0), pctLabel(p1)],
      ['Hits', z.hit[0] || 0, z.hit[1] || 0, String(z.hit[0] || 0), String(z.hit[1] || 0)],
      ['Knockdowns', z.kd[0] || 0, z.kd[1] || 0, String(z.kd[0] || 0), String(z.kd[1] || 0)],
      ['Possession', z.poss[0] || 0, z.poss[1] || 0, fmtPoss(z.poss[0]), fmtPoss(z.poss[1])],
      ['Possession %', parseFloat(possPct(z, 0)) || 0, parseFloat(possPct(z, 1)) || 0, possPct(z, 0), possPct(z, 1)],
      ['Fastest shot', z.fast[0] || 0, z.fast[1] || 0, (z.fast[0] ? z.fast[0].toFixed(2) : '—'), (z.fast[1] ? z.fast[1].toFixed(2) : '—')]
    ];
    return rows.map(function (r) {
      var lab = r[0], na = r[1], nb = r[2], sa = r[3], sb = r[4];
      if (na == null) na = 0;
      if (nb == null) nb = 0;
      var tot = Math.abs(na) + Math.abs(nb);
      var wa = tot > 0 ? Math.max(8, 100 * Math.abs(na) / tot) : 50;
      var wb = tot > 0 ? Math.max(8, 100 * Math.abs(nb) / tot) : 50;
      if (tot > 0) { var s = wa + wb; wa = 100 * wa / s; wb = 100 * wb / s; }
      return '<div class="erow"><div class="elab">' + lab + '</div>' +
        '<div class="ebar"><i class="a" style="width:' + wa.toFixed(1) + '%"></i><i class="b" style="width:' + wb.toFixed(1) + '%"></i></div>' +
        '<div class="evals"><span>' + sa + '</span><span>' + sb + '</span></div></div>';
    }).join('');
  }
  function showEnd(st, cb) {
    cssHud();
    /* v0.9.165: the phone's final-whistle message (padFinal) calls showEnd again after the end screen is already up.
       If the player already pressed Continue (stage 2, Play Again), restarting at the stats made the stats come back.
       Keep the current stage; if the post prompt callback arrives late, run it now (stage 2) or keep it for Continue (stage 1). */
    if (end.on) {
      if (cb) { if (end.stage === 2) { try { cb(); } catch (e0) {} } else end.cb = cb; }
      return;
    }
    end.negT = 0;
    end.on = 1; end.stage = 1; end.cb = cb || null; end.ang = Math.random() * 6.28; end.look = null;
    document.body.classList.add('bh-end');
    var w = st && st.ov;
    var title = (w === 0 ? 'Red wins' : w === 1 ? 'Blue wins' : 'Final');
    if (st && st.sc) title += '  ' + st.sc[0] + '–' + st.sc[1];
    var box = el('bhEnd');
    box.className = '';
    box.style.display = 'flex';
    box.innerHTML = '<div class="panel"><h2>' + title + '</h2><div class="list">' + statRows(st) + '</div>' +
      '<div class="btns"><button id="bhEndGo">Continue</button></div></div>';
    var go = document.getElementById('bhEndGo');
    if (go) go.onclick = function (e) { e.preventDefault(); e.stopPropagation(); endContinue(st); };
    var big = document.getElementById('big');
    if (big) { end.hid = big.style.opacity; big.style.opacity = '0'; }
    pickHero(st);
    stopEndCinema((root.BHT && root.BHT.R3) || (root.BHP && root.BHP.R3));

    /* auto-advance so the account prompt still arrives if they don't tap */
    clearTimeout(end.timer);
    end.timer = setTimeout(function () { if (end.on && end.stage === 1) endContinue(st); }, 9000);
  }
  function endContinue(st) {
    if (end.stage !== 1) return;
    end.stage = 2;
    clearTimeout(end.timer);
    var box = document.getElementById('bhEnd');
    if (box) {
      box.className = 'stage2';
      var pan = box.querySelector('.panel');
      if (pan) {
        var h = pan.querySelector('h2');
        /* v0.9.168: on the phone the stats list stays up through the Play Again stage and while the initials card is up. */
        var keepList = isPhone() ? pan.querySelector('.list') : null;
        pan.innerHTML = (h ? h.outerHTML : '') + (keepList ? keepList.outerHTML : '') +
          '<div class="btns"><button id="bhPlayAgain">Play Again</button></div>';
        if (keepList) box.className = 'stage2 keepstats168';
      }
      var again = document.getElementById('bhPlayAgain');
      if (again) again.onclick = function (e) { e.preventDefault(); playAgain(); };
    }
    var fn = end.cb; end.cb = null;
    if (fn) try { fn(); } catch (err) { console.warn('bh992 end', err); }
  }
  /* v0.9.166: stop any active replay, highlight reel, whistle replay, or scrimmage reel cleanly when the end screen is up.
     In v0.9.165 showEnd nulled R.rep BEFORE calling R.endRep(), making endRep() a no-op and leaving REPLAY 1/10 running behind #bhEnd. */
  function stopEndCinema(R) {
    if (!R) return;
    try {
      if (R.reelOn && R.skipReel) R.skipReel();
      else if (R.skipCinema) R.skipCinema();
      else if (R.endRep) R.endRep();
    } catch (e) {}
    try {
      R.rep = null; R.reelOn = false; R.reelDone = true; R.reelQ = [];
      R.wrArm = null; R.wrOn = false; R.wrQ = []; R.im = null; R._sr = null; R._srQ = null;
      if (R.d) ['.b3rep', '.b3bars', '.b3ban', '.b3flash', '.b3fade'].forEach(function (k) {
        var el2 = R.d.querySelector(k); if (el2) el2.style.opacity = 0;
      });
    } catch (e) {}
  }
  /* v0.9.168: while the initials card is up on the phone, keep the kept stats panel below the card so the list stays readable. */
  /* v0.9.168: the initials overlay covers the screen; its visible card is the bordered box inside it. */
  function cardRect168(z) {
    var best = null, all = z.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) {
      var r = all[i].getBoundingClientRect();
      if (r.width < 180 || r.height < 180 || r.height > innerHeight * 0.92) continue;
      if (!best || r.bottom > best.bottom) best = r;
    }
    return best || z.getBoundingClientRect();
  }
  function fitStats168() {
    var box = document.getElementById('bhEnd');
    var pan = box && box.querySelector('.panel');
    if (!pan) return;
    var z = document.getElementById('ztpEnd');
    if (!isPhone() || !z || !box.classList.contains('keepstats168') || box.style.display !== 'flex') {
      if (pan.dataset.fit168) { pan.style.maxHeight = ''; pan.style.height = ''; delete pan.dataset.fit168; }
      box.classList.remove('cardup168');
      box.classList.remove('tight168');
      return;
    }
    box.classList.add('cardup168');
    var zr = cardRect168(z);
    var pr = pan.getBoundingClientRect();
    /* v0.9.168: size from the space between the card and the bottom padding, not the panel's current
       bottom, which kept the panel at its old short height (about two stat rows). */
    var padB = parseFloat(getComputedStyle(box).paddingBottom) || 0;
    var want = Math.floor(innerHeight - padB - (zr.bottom + 8));
    if (want < 150) want = 150;
    if (pr.top < zr.bottom + 8 || pan.dataset.fit168) {
      pan.style.height = 'auto';
      pan.style.maxHeight = want + 'px';
      pan.dataset.fit168 = '1';
    }
    /* v0.9.168: if the two-column bars cannot fit under the card, use the tighter one-line rows. */
    var lst = pan.querySelector('.list');
    if (lst && !box.classList.contains('tight168') && lst.scrollHeight > lst.clientHeight + 1) box.classList.add('tight168');
    if (want >= 250) box.classList.remove('tight168');
  }
  setInterval(fitStats168, 250);
  function hideEnd() {
    end.on = 0; end.stage = 0; end.hero = -1; end.cb = null; end.look = null;
    document.body.classList.remove('bh-end');
    clearTimeout(end.timer);
    var box = document.getElementById('bhEnd');
    if (box) box.style.display = 'none';
    var big = document.getElementById('big');
    if (big && end.hid != null) big.style.opacity = end.hid;
    restoreSkaters();
  }
  function playAgain() {
    /* v0.9.167 fix: Play Again starts another game again, as in v0.9.166. Tell the phone's return-to-lobby check
       so it does not mistake the end screen going away for the end flow finishing. */
    if (isPhone()) { try { root.dispatchEvent(new Event('bh167again')); } catch (eA) {} }
    hideEnd();
    var sim = (root.BHT && root.BHT.sim) || (root.BHP && root.BHP.sim);
    /* v0.9.167: a phone joined to the TV has no local sim. It used to fake a canvas press, which sent a grab
       and never the release, so the TV stayed on the finished game (same in v0.9.166). Send the explicit start
       the TV already honours during the end reel / game-over hold, which begins a fresh game. */
    if (!sim && isPhone() && root.BHP && root.BHP.pad && root.BHP.pad.room && typeof root.BHP.sendLobbyStart === 'function') {
      try { root.BHP.sendLobbyStart('play'); return; } catch (eS) {}
    }
    if (sim && typeof sim.reset === 'function') {
      if (!isPhone() && root.BHT && typeof root.BHT.cancelEndReel === 'function') { try { root.BHT.cancelEndReel(); } catch (eC) {} } /* v0.9.168: stop the end reel / pending attract start */
      sim.reset();
      /* v0.9.168: TV Play Again starts a fresh game; tell joined phones with the explicit start they already
         honour, so a phone still on the end screen or back in this game's lobby follows into the new game. */
      if (!isPhone() && root.BHT && typeof root.BHT.broadcastStart === 'function') { try { root.BHT.broadcastStart(); } catch (eB) {} }
      return;
    }
    if (sim && typeof sim.input === 'function') { sim.input(0, { t: 'tap' }); return; }
    try {
      var c = root.BHP && root.BHP.R3;
      /* phone controller: send a tap to the host */
      var ev = new PointerEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10 });
      var cv = document.getElementById('cv');
      if (cv) cv.dispatchEvent(ev);
    } catch (e) {}
  }
  function pickHero(st) {
    var w = (st && st.ov >= 0) ? st.ov : 0;
    end.hero = w * 6 + 3; /* a forward */
  }
  var hiddenPl = [];
  function restoreSkaters() {
    hiddenPl.forEach(function (o) { if (o.p) o.p.visible = o.v; });
    hiddenPl = [];
    if (end.puck) { end.puck.visible = end.puckVis; end.puck = null; }
  }
  function poseIdle(p) {
    if (!p || !p.userData) return;
    var k = p.userData.sk;
    if (!k) return;
    try {
      if (k.av) {
        if (k.av.idle) { k.av.idle.play(); k.av.idle.setEffectiveWeight(1); }
        if (k.av.skate) k.av.skate.setEffectiveWeight(0);
        if (k.wb) { k.wb.idle = 1; k.wb.skate = 0; }
      }
      if (k.hp) {
        if (k.hp.idle) { k.hp.idle.play(); k.hp.idle.setEffectiveWeight(1); }
        if (k.hp.glide) k.hp.glide.setEffectiveWeight(0);
        if (k.wb) { k.wb.idle = 1; k.wb.glide = 0; k.wb.ready = 0; }
      }
    } catch (e) {}
  }
  function endCam(view, dt) {
    if (!view || !view.persp || !view.G || end.hero < 0) return view.persp;
    var pl = view.pl && view.pl[end.hero];
    if (!pl) {
      var list = view.pl || [];
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].visible !== false) { pl = list[i]; end.hero = i; break; }
    }
    if (!pl) return view.persp;
    if (!hiddenPl.length) {
      (view.pl || []).forEach(function (p, i) {
        hiddenPl.push({ p: p, v: p.visible });
        if (i !== end.hero) p.visible = false;
        else { p.visible = true; poseIdle(p); }
      });
      if (view.puck) { end.puck = view.puck; end.puckVis = view.puck.visible; view.puck.visible = false; }
    } else {
      (view.pl || []).forEach(function (p, i) { if (p) p.visible = (i === end.hero); });
      if (end.puck) end.puck.visible = false;
      poseIdle(pl);
    }
    var sdt = Math.min(0.05, Math.max(0, dt || 0));
    end.ang += sdt * 0.38;
    var c = new THREE.Vector3();
    pl.getWorldPosition(c);
    c.y += 0.07;
    if (!end.look) end.look = c.clone();
    else if (end.look.distanceTo(c) < 0.35) end.look.lerp(c, 0.08);
    c.copy(end.look);
    var rad = 0.55, h = 0.22;
    var cam = view.persp;
    cam.position.set(c.x + Math.sin(end.ang) * rad, c.y + h, c.z + Math.cos(end.ang) * rad);
    cam.up.set(0, 1, 0);
    cam.lookAt(c);
    cam.fov = 36;
    cam.near = 0.04; cam.far = 40;
    cam.updateProjectionMatrix();
    return cam;
  }
  function watchOver() {
    if (root.BHT && (BHT.demo || BHT.attract)) return;
    var st = latestSt();
    if (!st) return;
    var ov = (st.ov != null) ? st.ov : -1;
    if (ov >= 0 && end.lastOver < 0 && !end.on) {
      /* HTML watch hooks may also fire; show overlay first if they haven't. */
      if (!document.getElementById('bhEnd') || document.getElementById('bhEnd').style.display !== 'flex') {
        showEnd(st, null);
      }
    }
    /* v0.9.165: hide only after the game-over flag has stayed off for 1.2 s, so one stale/out-of-order state
       packet on the phone (ov briefly -1) no longer hides the end screen and brings the stats back. */
    if (ov < 0 && end.on) {
      var nowT = (root.performance && performance.now) ? performance.now() : Date.now();
      if (!end.negT) end.negT = nowT;
      if (nowT - end.negT >= 1200) { end.negT = 0; hideEnd(); }
    } else if (ov >= 0) end.negT = 0;
    end.lastOver = ov;
  }

  /* ---------- board ads ---------- */
  var adVis = { frames: 0, hit: 0, panelSum: 0, lastLog: 0 };
  function adArt(kind, cv) {
    var x = cv.getContext('2d'), W = cv.width, H = cv.height;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    function round() { x.beginPath(); x.roundRect ? x.roundRect(0, 0, W, H, 8) : x.rect(0, 0, W, H); }
    function word(txt, y, font, col) { x.fillStyle = col; x.font = font; x.fillText(txt, W / 2, y); }
    if (kind === 'squirrel') {
      x.fillStyle = '#1a0e08'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#3a2214'; x.fillRect(0, H * 0.72, W, H * 0.28);
      x.strokeStyle = '#e8b86a'; x.lineWidth = 3; x.strokeRect(8, 6, W - 16, H - 12);
      word('QUESTIONABLE', H * 0.32, '700 22px Georgia,serif', '#f3d19a');
      word('Squirrel Ink', H * 0.58, 'italic 700 28px Georgia,serif', '#ff8a3d');
      word('tattoos  ·  walk-ins  ·  after dark', H * 0.82, '600 13px system-ui', '#c9a07a');
    } else if (kind === 'pink') {
      x.fillStyle = '#0a0a0a'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#ff4da8'; x.fillRect(0, 0, 10, H);
      x.fillRect(W - 10, 0, 10, H);
      word('Lady in Pink', H * 0.48, 'italic 700 36px "Palatino Linotype",Georgia,serif', '#ff7ac3');
      word('boutique  ·  after hours', H * 0.78, '600 14px system-ui', '#ffb3d9');
    } else if (kind === 'greyweb') {
      x.fillStyle = '#2a2d32'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#8b9098'; x.lineWidth = 1; x.globalAlpha = 0.35;
      for (var gx = 0; gx < W; gx += 24) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); }
      for (var gy = 0; gy < H; gy += 16) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
      x.globalAlpha = 1;
      word('GREY WEB', H * 0.46, '800 34px system-ui,sans-serif', '#e6e8ec');
      word('networks for small towns', H * 0.76, '600 14px system-ui', '#b0b4ba');
    } else if (kind === 'musical') {
      x.fillStyle = '#241536'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#e6c35c'; x.fillRect(0, H - 8, W, 8);
      word('The next big musical', H * 0.40, '700 26px Georgia,serif', '#f4e2a0');
      word('funded by your favourite locals', H * 0.70, 'italic 600 16px Georgia,serif', '#d8c48a');
    } else if (kind === 'biz') {
      x.fillStyle = '#0c0c10'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#e0b84e'; x.lineWidth = 3; x.strokeRect(8, 6, W - 16, H - 12);
      word('Your business here', H * 0.52, '700 30px system-ui,sans-serif', '#e0b84e');
    } else if (kind === 'donuts') {
      x.fillStyle = '#1a2248'; x.fillRect(0, 0, W, H);
      x.beginPath(); x.arc(70, H / 2, 22, 0, 6.28); x.fillStyle = '#f3c9a3'; x.fill();
      x.beginPath(); x.arc(70, H / 2, 9, 0, 6.28); x.fillStyle = '#1a2248'; x.fill();
      word('Prairie Night Donuts', H * 0.42, '700 26px Georgia,serif', '#f6e2c4');
      word('open late  ·  always glazed', H * 0.74, '600 14px system-ui', '#d9b896');
    } else if (kind === 'hardware') {
      x.fillStyle = '#2c3a44'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#8aa4b3'; x.fillRect(0, 0, W, 8);
      word('COLD SNAP', H * 0.38, '800 28px system-ui,sans-serif', '#f2f5f7');
      word('HARDWARE', H * 0.68, '700 22px system-ui,sans-serif', '#b8c9d2');
    } else if (kind === 'coffee') {
      x.fillStyle = '#3a2618'; x.fillRect(0, 0, W, H);
      word('RINKSIDE COFFEE', H * 0.42, '700 26px "Palatino Linotype",Georgia,serif', '#f0d4b0');
      word('two blocks from the barn', H * 0.74, 'italic 600 14px Georgia,serif', '#c9a984');
    } else if (kind === 'garage') {
      x.fillStyle = '#f2e6d4'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#c44b2b'; x.fillRect(0, 0, W, 7); x.fillRect(0, H - 7, W, 7);
      word('Maple Street Garage', H * 0.42, '700 26px Georgia,serif', '#3a2418');
      word('tune-ups  ·  honest work', H * 0.74, '600 14px system-ui', '#6a4030');
    } else if (kind === 'boot') {
      x.fillStyle = '#4a3728'; x.fillRect(0, 0, W, H);
      word('Dusty Boot Co-op', H * 0.42, '700 28px Georgia,serif', '#f0dfc6');
      word('workwear on the prairie', H * 0.74, '600 14px system-ui', '#cbb89a');
    } else if (kind === 'apothecary') {
      x.fillStyle = '#1d3a30'; x.fillRect(0, 0, W, H);
      word('Riverbend Apothecary', H * 0.42, 'italic 700 26px Georgia,serif', '#e7f3ea');
      word('herbs  ·  tonics  ·  kind advice', H * 0.74, '600 14px system-ui', '#b7d4c4');
    } else if (kind === 'radio') {
      x.fillStyle = '#120e08'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#f0c14a'; x.fillRect(16, 8, 8, H - 16);
      word('MIDNIGHT PUCK RADIO', H * 0.42, '800 22px system-ui,sans-serif', '#f0c14a');
      word('late scores  ·  local voices', H * 0.74, '600 14px system-ui', '#efe0a8');
    } else if (kind === 'biz2') {
      x.fillStyle = '#10261c'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#d5e8c8'; x.lineWidth = 2; x.strokeRect(8, 6, W - 16, H - 12);
      word('Your business here', H * 0.52, '700 28px system-ui,sans-serif', '#e8f6dc');
    } else {
      x.fillStyle = '#0c1a2e'; x.fillRect(0, 0, W, H);
      word('Your business here', H * 0.52, '700 28px system-ui,sans-serif', '#e8ecf2');
    }
  }
  var AD_KINDS = ['squirrel', 'pink', 'greyweb', 'musical', 'donuts', 'hardware', 'coffee', 'garage', 'boot', 'apothecary', 'radio', 'biz', 'biz2'];
  function makeAdTex(kind) {
    var cv = document.createElement('canvas');
    cv.width = 640; cv.height = 80;
    adArt(kind, cv);
    var tx = new THREE.CanvasTexture(cv);
    tx.anisotropy = 4;
    tx.needsUpdate = true;
    return tx;
  }
  function panelSlots() {
    var slots = [], i, y0 = CORN + 0.08, y1 = L - CORN - 0.08, nLong = 4;
    var span = y1 - y0, gap = 0.035, pw = (span - gap * (nLong - 1)) / nLong;
    for (i = 0; i < nLong; i++) {
      var yc = y0 + pw * 0.5 + i * (pw + gap);
      slots.push({ x: 0.028, y: yc, w: pw * 0.92, rot: 0, wall: 'long-near' });
      slots.push({ x: 0.972, y: yc, w: pw * 0.92, rot: Math.PI, wall: 'long-far' });
    }
    var xL = (CORN + 0.04 + (0.5 - NET_HALF - 0.03)) / 2;
    var xR = (0.5 + NET_HALF + 0.03 + (1 - CORN - 0.04)) / 2;
    var wE = (0.5 - NET_HALF - 0.03) - (CORN + 0.04);
    if (wE > 0.12) {
      slots.push({ x: xL, y: 0.028, w: wE * 0.9, rot: -Math.PI / 2, wall: 'end-south' });
      slots.push({ x: xR, y: 0.028, w: wE * 0.9, rot: -Math.PI / 2, wall: 'end-south' });
      slots.push({ x: xL, y: L - 0.028, w: wE * 0.9, rot: Math.PI / 2, wall: 'end-north' });
      slots.push({ x: xR, y: L - 0.028, w: wE * 0.9, rot: Math.PI / 2, wall: 'end-north' });
    }
    return slots;
  }
  function buildAds(view) {
    if (!view || !view.G || !THREE || view._ads992built) return;
    stripOldAds(view);
    if (ADS_OFF) { view._ads992built = 1; view._ads992 = []; return; }
    var slots = panelSlots(), ads = [], i;
    for (i = 0; i < slots.length; i++) {
      var s = slots[i], kind = AD_KINDS[i % AD_KINDS.length];
      var mat = new THREE.MeshBasicMaterial({
        map: makeAdTex(kind), side: THREE.DoubleSide, depthWrite: true
      });
      var m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, AD_H), mat);
      m.position.copy(L3(s.x, s.y, AD_Z));
      m.rotation.y = s.rot;
      m.renderOrder = 2;
      m.name = 'BoardAd992';
      m.userData.adKind = kind;
      m.userData.ztpPlace = s.wall;
      view.G.add(m);
      ads.push(m);
    }
    view._ads992 = ads;
    view.ads = ads;
    view._ads992built = 1;
  }
  function stripOldAds(view) {
    var dump = [], i;
    (view.ads || []).forEach(function (m) { dump.push(m); });
    if (view.G) view.G.traverse(function (o) {
      if (o && (o.name === 'BoardAd992' || (o.userData && (o.userData.ztpPlace || o.userData.adKind)))) dump.push(o);
    });
    for (i = 0; i < dump.length; i++) {
      var o = dump[i];
      if (o.parent) o.parent.remove(o);
      o.visible = false;
    }
    view.ads = [];
  }
  function ensureAds(view) {
    if (!view || !view.G) return;
    if (ADS_OFF) {
      if (view._ads992) view._ads992.forEach(function (m) { m.visible = false; if (m.parent) m.parent.remove(m); });
      return;
    }
    if (!view._ads992built) buildAds(view);
    var ads = view._ads992 || [];
    /* v0.9.164: while the board-ad strip (board_ads.js) is active, keep the old floating ad planes detached and hidden.
       They stay in view._ads992, which the strip reads for its texture. ?boardstrip=0 restores the old planes. */
    var stripOn = !!root.Bubble.BOARDADS154 && !/[?&]boardstrip=0(?:&|$)/.test(location.search || '');
    ads.forEach(function (m) {
      if (stripOn) { m.visible = false; if (m.parent) m.parent.remove(m); return; }
      if (!m.parent && view.G) view.G.add(m);
      m.visible = true;
    });
    view.ads = ads;
  }
  function sampleAdVis(view) {
    if (ADS_OFF || !view || !view._ads992 || !view._ads992.length) return;
    if (view.rep) return; /* main camera only */
    var cam = view.lastCam || view.persp;
    if (!cam || !cam.isCamera) return;
    cam.updateMatrixWorld(true);
    view.G.updateMatrixWorld(true);
    var n = view._ads992.length, vis = 0, i;
    var tmp = new THREE.Vector3(), nrm = new THREE.Vector3();
    for (i = 0; i < n; i++) {
      var m = view._ads992[i];
      if (!m.visible) continue;
      m.updateMatrixWorld(true);
      tmp.set(0, 0, 0).applyMatrix4(m.matrixWorld);
      tmp.project(cam);
      var inF = Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 && tmp.z > -1 && tmp.z < 1;
      nrm.set(0, 0, 1).transformDirection(m.matrixWorld);
      var toCam = cam.position.clone().sub(new THREE.Vector3().setFromMatrixPosition(m.matrixWorld));
      var facing = nrm.dot(toCam) > 0.05;
      if (inF && facing) vis++;
    }
    adVis.frames++;
    if (vis > 0) adVis.hit++;
    adVis.panelSum += vis / n;
    var now = performance.now();
    if (now - adVis.lastLog > 10000 && adVis.frames > 20) {
      adVis.lastLog = now;
      var pct = Math.round(100 * adVis.hit / adVis.frames);
      var avg = (adVis.panelSum / adVis.frames * 100).toFixed(0);
      console.log('[bh992] board ads visible ~' + pct + '% of main-camera time (avg ' + avg + '% of panels in frame, n=' + adVis.frames + ')');
    }
  }

  function latestSt() {
    if (root.BHT && root.BHT.sim && root.BHT.sim.snap) return root.BHT.sim.snap();
    if (root.BHP && root.BHP.st) return root.BHP.st;
    if (root.BHP && root.BHP.sim && root.BHP.sim.snap) return root.BHP.sim.snap();
    return null;
  }

  function hookView(R) {
    if (!R || !R.prototype || R.prototype._hud992) return;
    R.prototype._hud992 = 1;
    var oRen = R.prototype.render;
    R.prototype.render = function (st, dt, opt) {
      var view = this, endNow = end.on, oSet = null;
      if (endNow) {
        if (view.reelOn || view.rep || view.im || view.wrOn) stopEndCinema(view);
        oSet = view.setTop;
        view.setTop = function () { return endCam(view, dt || 0.016); };
      }
      var out = oRen ? oRen.apply(this, arguments) : undefined;
      if (endNow) {
        view.setTop = oSet;
        /* only draw fallback orbit pass if oRen did not already render with our end camera */
        if (view.gl && view.scene && view.persp && view.lastCam !== view.persp) {
          endCam(view, 0);
          try { view.gl.setRenderTarget(null); view.gl.render(view.scene, view.persp); } catch (e) {}
        }
      }
      try {
        ensureAds(view);
        sampleAdVis(view);
        var use = st || latestSt();
        if (use) {
          stepBar(typeof dt === 'number' && dt > 0 && dt < 0.2 ? dt : 0.016);
          paintLive(use);
        }
        watchOver();
      } catch (e) {}
      return out;
    };
    var oAds = R.prototype.buildAds;
    R.prototype.buildAds = function () {
      if (oAds) oAds.call(this);
      if (ADS_OFF) return;
      /* ignore the two-panel placeholder; we rebuild after 990 hides them */
      buildAds(this);
    };
  }

  hookSim(B && B.Sim);
  if (root.BHT && root.BHT.sim && root.BHT.sim.constructor) hookSim(root.BHT.sim.constructor);
  hookView(R3);
  if (root.BHT && root.BHT.R3 && root.BHT.R3.constructor) hookView(root.BHT.R3.constructor);
  if (root.BHP && root.BHP.R3 && root.BHP.R3.constructor) hookView(root.BHP.R3.constructor);

  var n = 0, iv = setInterval(function () {
    hookSim(root.Bubble && root.Bubble.Sim);
    hookView(root.Bubble3D);
    if (root.BHT && root.BHT.R3) hookView(root.BHT.R3.constructor);
    if (root.BHP && root.BHP.R3) hookView(root.BHP.R3.constructor);
    try { cssHud(); } catch (e) {}
    if (++n > 80) clearInterval(iv);
  }, 100);

  /* also tick the bar if render is paused */
  var lastT = performance.now();
  function tick() {
    var now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    stepBar(dt);
    var st = latestSt();
    if (st) {
      paintLive(st);
      watchOver();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);


  /* Reword auto one-timer help: the pass is manual, the centre shoots on catch. */
  function patchHowTo992() {
    var pan = document.getElementById('htPan');
    if (!pan || pan.getAttribute('data-bh992')) return;
    var blocks = pan.querySelectorAll('#htScroll .s');
    var i, k, changed = 0;
    for (i = 0; i < blocks.length; i++) {
      k = blocks[i].querySelector('b.k');
      if (!k) continue;
      if (/^one-timer$/i.test(k.textContent || '')) {
        var rest = k.nextSibling;
        var html = '<b>Pass to centre = auto one-timer</b> — you make the pass; the centre shoots as soon as he catches it. No tap needed.';
        /* keep the optional armed-tap as a second sentence if we want? Task is to make the auto pass clear. */
        blocks[i].innerHTML = '<b class="k">One-timer</b>' + html;
        changed = 1;
      }
    }
    if (changed) pan.setAttribute('data-bh992', '1');
  }
  setInterval(patchHowTo992, 400);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', patchHowTo992);
  else patchHowTo992();

  root.ZTP992 = {
    ADS_OFF: ADS_OFF, showEnd: showEnd, hideEnd: hideEnd, playAgain: playAgain,
    adVis: adVis, paintLive: paintLive, hud: hud, zs0: zs0,
    visReport: function () {
      if (!adVis.frames) return { pct: 0, avgPanels: 0, frames: 0 };
      return {
        pct: Math.round(100 * adVis.hit / adVis.frames),
        avgPanels: adVis.panelSum / adVis.frames,
        frames: adVis.frames
      };
    }
  };
})(window);


/* ---- v09108.js ---- */
/* v0.9.108 page layer
   1. SINGLE-PLAYER AUTO-PAUSE: when the page is hidden (visibilitychange / pagehide) and this device runs a single-player sim
      (pad: solo vs the computer or AI vs AI with no joined phones; TV: watch mode with no phones), the sim stops stepping.
      Coming back shows a "Paused - tap to resume" card; the tap shows "Ready..." and play resumes .8 s later (not instantly).
      Multi-phone sessions (host with joined phones, TV with phones / controller pads) are never paused. ?autopause=0 = off.
   2. CHARGED PUCK GLOW: a cheap additive gold sprite on the puck while st.chg > 0 (D -> C charged pass, see sim_v09108.js). */
(function (root) {
  var B = root.Bubble; if (!B || !B.Sim) return; var Q = String(location.search || ''), path = location.pathname;
  var isPad = /pad_v|pad\.html/.test(path), isTV = /index_v|index\.html/.test(path) || (!isPad && !/practice/.test(path));
  var PZ = root.BH108P = { on: !/[?&]autopause=0/.test(Q), paused: false, sim: null, log: [], resumeT: .8 };
  var oStep = B.Sim.prototype.step; B.Sim.prototype.step = function (dt) { if (PZ.paused && this === PZ.sim) return; return oStep.apply(this, arguments); };
  function single() {
    if (/practice/.test(path)) return null;
    if (isPad) { var P = root.BHP; if (!P || !P.sim) return null; var h = P.host; if (h && h.players && h.players.length) return null; return P.sim; }
    var T = root.BHT; if (!T || !T.sim || !T.watch) return null; if (T.plist && T.plist.length) return null; if (T.host && T.host.players && T.host.players.length) return null; return T.sim; }
  var card = null; function showCard(txt, tap) { if (!card) { card = document.createElement('div'); card.id = 'bh108pause'; card.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2vh;background:rgba(8,12,28,.82);color:#ffd27a;font:800 7vmin system-ui,sans-serif;letter-spacing:.06em;text-align:center;touch-action:manipulation;cursor:pointer';
      card.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); if (card._tap) card._tap(); }, true); card.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true }); document.body.appendChild(card); }
    card.innerHTML = txt; card._tap = tap; card.style.display = 'flex'; }
  function hideCard() { if (card) card.style.display = 'none'; }
  function pause(why) { if (!PZ.on || PZ.paused) return; var s = single(); if (!s) { PZ.log.push(['skip', why]); return; } PZ.paused = true; PZ.sim = s; PZ.log.push(['pause', why]);
    showCard('\u23F8 PAUSED<div style="font:600 3.6vmin system-ui;color:#fff;opacity:.85;letter-spacing:0">tap to resume</div>', resume); }
  function resume() { if (!PZ.paused) return; showCard('READY\u2026', null); PZ.log.push(['tap']); setTimeout(function () { PZ.paused = false; PZ.log.push(['resume']); hideCard(); }, PZ.resumeT * 1000); }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') pause('hidden'); });
  root.addEventListener('pagehide', function () { pause('pagehide'); });
  PZ.pause = pause; PZ.resume = resume; PZ.single = single;

  var R3 = root.Bubble3D, T = root.THREE; if (!R3 || !T || R3.prototype._v108) return; R3.prototype._v108 = 1;
  var tex = null; function glowTex() { if (tex) return tex; var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,236,160,1)'); gr.addColorStop(.35, 'rgba(255,190,40,.55)'); gr.addColorStop(1, 'rgba(255,150,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); tex = new T.CanvasTexture(c); return tex; }
  var oRen = R3.prototype.render; R3.prototype.render = function (st, dt, opt) { var r = oRen.apply(this, arguments);
    try { var pk = this.puck, k = st && st.chg || 0; if (pk) { var sp = pk.userData.g108; if (!sp && k > 0) { sp = pk.userData.g108 = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: 0xffc040, blending: T.AdditiveBlending, transparent: true, depthWrite: false })); pk.add(sp); }
        if (sp) { sp.visible = k > 0; if (k > 0) { var pr = (B.PR || .02), tt = (performance.now() / 1000), s = pr * (4.5 + 1.6 * k + .5 * Math.sin(tt * 9)); sp.scale.set(s, s, s); sp.material.opacity = Math.min(1, .45 + .2 * k); } } } } catch (e) { }
    return r; };
})(window);


/* ---- v09109_v09141.js ---- */
/* v0.9.109: version handshake, finger-aim overlay, remote input smoothing + ping, first-game hints. */
(function (root) {
  var B = root.Bubble, Q = String(location.search || ''), path = location.pathname || '';
  var VER = '0.9.109';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function has(k) { return new RegExp('[?&]' + k + '=').test(Q); }
  function flag(k, defOn) { if (new RegExp('[?&]' + k + '=0(?:&|$)').test(Q)) return false; if (new RegExp('[?&]' + k + '=1(?:&|$)').test(Q)) return true; return !!defOn; }
  function padFile() {
    if (root.BHFALLBACK_PAGES && root.BHFALLBACK_PAGES.phone) return root.BHFALLBACK_PAGES.phone;
    var n = (path.split('/').pop() || 'pad.html').split('?')[0];
    var m = /^index_v(\d+)\.html$/.exec(n); if (m) return 'pad_v' + m[1] + '.html';
    if (n === 'index.html' || n === '' || n === 'index') return 'pad.html';
    if (/^pad/.test(n)) return n;
    return 'pad.html';
  }
  function dirUrl() { return location.href.replace(/[^/]*([?#].*)?$/, ''); }
  function joinUrl(code) { return dirUrl() + padFile() + '?table=' + encodeURIComponent(code) + '&g=hockey'; }
  function matchUrl(code) {
    var extra = '';
    if (/[?&]local=1/.test(Q)) extra += '&local=1';
    var tok = (root.Kit && Kit.Q && Kit.Q.get('tok')) || '';
    if (tok) extra += '&tok=' + encodeURIComponent(tok);
    return dirUrl() + padFile() + '?table=' + encodeURIComponent(code) + '&g=hockey' + extra;
  }
  B.VER = VER; B.JOINURL = joinUrl; B.MATCHURL = matchUrl;

  /* ---------------- version handshake ---------------- */
  var HS = B.VERHS = { ver: VER, pad: padFile(), log: [], warn: [] };
  function showNote(txt, ms) {
    var el = document.getElementById('bh109note'); if (!el) { el = document.createElement('div'); el.id = 'bh109note'; el.style.cssText = 'position:fixed;left:50%;top:18%;transform:translate(-50%,0);z-index:70;background:rgba(8,12,28,.92);color:#ffd27a;border:1px solid #ffd27a;border-radius:14px;padding:14px 18px;font:700 16px system-ui,sans-serif;text-align:center;max-width:80vw;pointer-events:none'; document.body.appendChild(el); }
    el.textContent = txt; el.style.display = 'block'; if (ms) setTimeout(function () { if (el.textContent === txt) el.style.display = 'none'; }, ms);
  }
  function showHostWarn(name) {
    var id = 'bh109old'; var el = document.getElementById(id);
    if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = 'position:fixed;left:50%;bottom:8%;transform:translate(-50%,0);z-index:70;background:rgba(80,20,20,.92);color:#fff;border:1px solid #ff8a8a;border-radius:12px;padding:10px 14px;font:600 14px system-ui;text-align:center;max-width:86vw'; document.body.appendChild(el); }
    var n = (name || 'A player') + ' is on an old version'; if (HS.warn.indexOf(n) < 0) HS.warn.push(n);
    el.textContent = HS.warn.join(' · '); el.style.display = 'block';
  }
  function applyVer(p, d, host) {
    if (!p) return;
    var v = (d && (d.bhv || d.v)) || p.bhv || null, pad = (d && d.pad) || p.pad || null;
    p.bhv = v; p.pad = pad; p.bhSeen = Date.now();
    if (v && v === VER) { p.bhOk = 1; HS.log.push(['ok', p.name, v]); return; }
    var code = (host && host.code) || (root.Kit && Kit.lastHost && Kit.lastHost.code) || '';
    var href = matchUrl(code);
    try { if (p.conn && p.conn.send) p.conn.send({ t: 'bhredir', v: VER, href: href, pad: padFile() }); } catch (e) {}
    if (!v) { p.bhOld = 1; showHostWarn(p.name || 'A player'); HS.log.push(['old', p.name]); }
    else { HS.log.push(['mismatch', p.name, v, href]); }
  }
  function hookHost(h) {
    if (!h || !h.net || !h.net.o || h._v109) return; h._v109 = 1;
    var om = h.net.o.onMessage;
    h.net.o.onMessage = function (conn, d) {
      if (d && (d.t === 'bhver' || d.t === 'bhpa')) {
        var p = (h.players || []).filter(function (x) { return x.conn === conn || x.fast === conn; })[0];
        if (d.t === 'bhver') applyVer(p, d, h);
        if (d.t === 'bhpa' && p && d.t0) { p.rtt = Math.max(0, Date.now() - d.t0); }
        return;
      }
      if (d && d.t === 'hi') {
        var r = om.apply(this, arguments);
        var p = (h.players || []).filter(function (x) { return x.conn === conn || x.tok === d.tok; })[0];
        if (p) {
          if (d.bhv) applyVer(p, d, h);
          else setTimeout(function () { if (!p.bhv) applyVer(p, { bhv: null }, h); }, 1400);
        }
        return r;
      }
      /* remote drag smoothing: swallow follow-up drags, lerp in step */
      if (d && (d.t === 'drag' || d.t === 'grab') && RS.tau > 0) {
        var q = (h.players || []).filter(function (x) { return x.conn === conn || x.fast === conn; })[0];
        if (q && !q.local) {
          q._rs = q._rs || {};
          if (d.x != null) { q._rs.tx = d.x; q._rs.ty = d.y; }
          if (d.t === 'grab' || q._rs.x == null) { q._rs.x = d.x; q._rs.y = d.y; return om.apply(this, arguments); }
          q._rs.live = 1; return;
        }
      }
      if (d && (d.t === 'rel' || d.t === 'flick' || d.t === 'tap') && RS.tau > 0) {
        var q2 = (h.players || []).filter(function (x) { return x.conn === conn || x.fast === conn; })[0];
        if (q2 && q2._rs) q2._rs.live = 0;
      }
      return om.apply(this, arguments);
    };
    /* ping every 2s over the existing PeerJS data channel */
    if (h._pq109) clearInterval(h._pq109);
    h._pq109 = setInterval(function () {
      (h.players || []).forEach(function (p) {
        if (!p.on || p.local || !p.conn) return;
        try { p.conn.send({ t: 'bhpq', t0: Date.now() }); } catch (e) {}
      });
    }, 2000);
  }
  function hookPad(c) {
    if (!c || c._v109) return; c._v109 = 1;
    function wrapCl() {
      if (!c.cl || !c.cl.o || c.cl._v109) return; c.cl._v109 = 1;
      var os = c.cl.send.bind(c.cl);
      c.cl.send = function (m) { if (m && m.t === 'hi') { m.bhv = VER; m.pad = padFile(); } return os(m); };
      if (c.send) { var os2 = c.send.bind(c); c.send = function (m) { if (m && m.t === 'hi') { m.bhv = VER; m.pad = padFile(); } return os2(m); }; }
      var om = c.cl.o.onMessage;
      c.cl.o.onMessage = function (m) {
        if (m && m.t === 'bhpq') { try { c.cl.send({ t: 'bhpa', t0: m.t0 }); } catch (e) {} return; }
        if (m && m.t === 'bhredir' && m.href && !HS.reload) {
          var here = location.href.replace(/[?#].*$/, '').split('/').pop();
          var want = String(m.href).split('?')[0].split('/').pop();
          if (want && here === want && (m.v === VER || !m.v)) { HS.log.push(['redir-same']); return; }
          HS.reload = 1; showNote('Updating to match host…', 8000); HS.log.push(['redir', m.href]);
          setTimeout(function () { location.replace(m.href); }, 350);
          return;
        }
        if (m && m.t === 'bhver' && m.v && m.v !== VER && m.href) {
          c.cl.o.onMessage({ t: 'bhredir', href: m.href, v: m.v }); return;
        }
        return om.apply(this, arguments);
      };
      try { if (c.cl.status === 'online' || (c.cl.conn && c.cl.conn.open)) c.cl.send({ t: 'bhver', bhv: VER, v: VER, pad: padFile() }); } catch (e) {}
    }
    wrapCl();
    var oc = c.connect; if (oc) c.connect = function () { var r = oc.apply(this, arguments); setTimeout(wrapCl, 0); setTimeout(wrapCl, 400); return r; };
    setTimeout(wrapCl, 50); setTimeout(wrapCl, 500);
  }
  function hookAll() {
    hookHost(root.Kit && Kit.lastHost);
    hookHost(root.BHP && BHP.host);
    hookHost(root.BHT && BHT.host);
    hookPad(root.BHP && BHP.pad);
  }
  hookAll(); setTimeout(hookAll, 200); setTimeout(hookAll, 1000);
  var oHost = root.Kit && Kit.host; if (oHost) Kit.host = function () { var h = oHost.apply(this, arguments); hookHost(h); return h; };
  var oPad = root.Kit && Kit.pad; if (oPad) Kit.pad = function () { var c = oPad.apply(this, arguments); hookPad(c); return c; };

  /* ---------------- remote smoothing tick ---------------- */
  var RS = B.RSMOOTH = { tau: qn('rsmooth', .05), on: qn('rsmooth', .05) > 0 };
  if (B.Sim && B.Sim.prototype && !B.Sim.prototype._v109s) {
    B.Sim.prototype._v109s = 1;
    var oStep = B.Sim.prototype.step;
    B.Sim.prototype.step = function (dt) {
      var h = (root.BHP && BHP.host) || (root.BHT && BHT.host);
      if (h && RS.tau > 0 && dt > 0 && this === ((root.BHP && BHP.sim) || (root.BHT && BHT.sim))) {
        var a = 1 - Math.exp(-dt / RS.tau);
        (h.players || []).forEach(function (p) {
          var s = p._rs; if (!s || !s.live || s.tx == null || p.hand == null) return;
          s.x += (s.tx - s.x) * a; s.y += (s.ty - s.y) * a;
          try { this.input(p.tm, { t: 'drag', x: s.x, y: s.y }, p.hand, p.allow); } catch (e) {}
        }, this);
      }
      return oStep.apply(this, arguments);
    };
  }

  /* ---------------- ping readout ---------------- */
  var PING = B.PING = { on: flag('ping', true), el: null };
  function pingText(h) {
    var parts = [];
    (h.players || []).forEach(function (p) {
      if (!p.on || p.local) return;
      var ms = p.rtt, P = root.Perf, q;
      if ((ms == null || isNaN(ms)) && P && P.peers) {
        q = P.peers[p.id]; if (q && q.rtt) ms = q.rtt;
      }
      if (ms == null && P && typeof P.peer === 'function') { try { q = P.peer(p.id); if (q && q.rtt) ms = q.rtt; } catch (e) {} }
      parts.push((p.name || 'phone') + ' ' + (ms != null ? Math.round(ms) + ' ms' : '…'));
    });
    return parts.join('  ·  ');
  }
  function paintPing() {
    if (!PING.on) { if (PING.el) PING.el.style.display = 'none'; return; }
    var h = (root.BHP && BHP.host) || (root.BHT && BHT.host); if (!h) return;
    var t = pingText(h); if (!t) { if (PING.el) PING.el.style.display = 'none'; return; }
    if (!PING.el) { var el = PING.el = document.createElement('div'); el.id = 'bh109ping'; el.style.cssText = 'position:fixed;right:8px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:40;background:rgba(8,12,28,.72);color:#cde;border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:4px 8px;font:600 11px ui-monospace,system-ui;cursor:pointer'; el.title = 'tap to hide ping'; el.addEventListener('click', function () { PING.on = false; el.style.display = 'none'; }); document.body.appendChild(el); }
    PING.el.textContent = t; PING.el.style.display = 'block';
  }
  setInterval(paintPing, 500);

  /* ---------------- finger highlight (phone) ---------------- */
  function mkFingOverlay() {
    if (!/pad/.test(path) && !((root.BHP && BHP.V))) return;
    var cv = document.createElement('canvas'); cv.id = 'bh109fing'; cv.style.cssText = 'position:fixed;inset:0;z-index:8;pointer-events:none'; document.body.appendChild(cv);
    function loop() {
      requestAnimationFrame(loop);
      var V = root.BHP && BHP.V, st = root.BHP && BHP.st, dpr = root.devicePixelRatio || 1;
      var W = innerWidth, H = innerHeight; if (cv.width !== (W * dpr | 0) || cv.height !== (H * dpr | 0)) { cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
      var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      if (!V || !V.aimPx || !V.touchPx) return;
      var held = st && st.g && st.g.some && st.g.some(function (x) { return x >= 0; });
      var gi = -1; if (st && st.g) { for (var i = 0; i < st.g.length; i++) if (st.g[i] >= 0 && (V.team == null || (st.g[i] < 6 ? 0 : 1) === V.team || true)) { /* prefer my grab */ } }
      if (root.BHP && BHP.sim && BHP.sim.grab) {
        var team = V.team || 0, g = BHP.sim.grab[team]; if (g >= 0) gi = g;
        else { var g2 = BHP.sim.grab[1 - team]; if (g2 >= 0) gi = g2; }
      }
      if (gi < 0 && !(held)) {
        /* still draw while pointer is down if V.aimPx recently set */
        if (!V._fingT || performance.now() - V._fingT > 80) return;
      }
      var a = V.aimPx, t = V.touchPx, F21 = B && B.F121; if (!F21 || F21.fingline > 0) { c.strokeStyle = 'rgba(255,210,80,.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(t[0], t[1]); c.lineTo(a[0], a[1]); c.stroke(); }   // v0.9.121: thumb-offset line hidden by default (?fingline=1 shows it); the aim offset itself and the crosshair ring are unchanged
      c.beginPath(); c.arc(a[0], a[1], 22, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,210,80,.9)'; c.lineWidth = 2.5; c.stroke();
      if (gi >= 0 && V.w2s && B && B.TR && BHP.sim) {
        var P = BHP.sim.pp ? BHP.sim.pp(gi) : (B.pos && B.pos(B.TR[gi], BHP.sim.u[gi]));
        if (P) { var s = V.w2s(P[0], P[1]); c.beginPath(); c.arc(s[0], s[1], (B.GEO && B.GEO.R || .03) * (V.s || 80) * 2.2, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3; c.stroke(); }
      }
    }
    /* mark freshness on pointer events */
    document.addEventListener('pointerdown', function () { if (root.BHP && BHP.V) BHP.V._fingT = performance.now(); }, true);
    document.addEventListener('pointermove', function () { if (root.BHP && BHP.V) BHP.V._fingT = performance.now(); }, true);
    document.addEventListener('pointerup', function () { if (root.BHP && BHP.V) BHP.V._fingT = 0; }, true);
    requestAnimationFrame(loop);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mkFingOverlay); else mkFingOverlay();

  /* ---------------- first-game hints ---------------- */
  var HINTS = B.HINTS = { on: flag('hints', true), key: 'bh-hints-v1', seen: false };
  function startHints() {
    if (!HINTS.on) return;
    if (/practice/.test(path)) return;
    try { if (localStorage.getItem(HINTS.key)) return; } catch (e) { return; }
    if (root.BH_AIVAI) return;
    var lines = ['Drag a player to skate', 'Flick to shoot or pass', 'Tap to poke the puck'];
    var i = 0, box = document.createElement('div'); box.id = 'bh109hints'; box.style.cssText = 'position:fixed;left:50%;bottom:14%;transform:translateX(-50%);z-index:55;background:rgba(8,12,28,.9);color:#fff;border:1px solid #ffd27a;border-radius:16px;padding:12px 16px 12px 18px;font:700 15px system-ui;display:flex;gap:12px;align-items:center;max-width:90vw';
    var tx = document.createElement('span'); var x = document.createElement('button'); x.textContent = '✕'; x.style.cssText = 'border:0;background:transparent;color:#ffd27a;font:700 18px system-ui;cursor:pointer';
    box.appendChild(tx); box.appendChild(x); document.body.appendChild(box);
    function done() { try { localStorage.setItem(HINTS.key, '1'); } catch (e) {} if (box.parentNode) box.parentNode.removeChild(box); }
    x.addEventListener('pointerdown', function (e) { e.stopPropagation(); done(); });
    function show() { if (i >= lines.length) { done(); return; } tx.textContent = lines[i++]; setTimeout(show, 2800); }
    show();
  }
  function waitPlay() {
    var sim = (root.BHP && BHP.sim) || (root.BHT && BHT.sim);
    if (sim && sim.clk > 0.2 && !HINTS.seen) { HINTS.seen = 1; startHints(); return; }
    setTimeout(waitPlay, 400);
  }
  setTimeout(waitPlay, 800);
})(window);


/* ---- bh125_v09141.js ---- */
/* v0.9.125 quick wins (view side): anchored goal replay, puck-contact haptics, bottom-score-space announcements, phone layout.
   Dials on Bubble.F125 (all ?name= query overrides, all on the practice sliders):
     ovan      1     anchor the goal replay on the drop into the hole + the last release toward that net (0 = 124 window)
     ovanpre   .5    seconds shown before the release
     ovanpost  .5    seconds shown after the drop
     ovanmax   7     longest anchored window (s); a longer span keeps the drop and trims the front
     hapdown   1     thumb down on a player who has the puck -> lock buzz inside the pointerdown handler
     hapgrab   1     thumb down on a player without it -> lock buzz the moment the puck reaches him
     ann       1     announcements on/off
     anncd     4     IN AND OUT minimum seconds between announcements
     annlinecd 2.5   ON THE LINE minimum seconds between announcements
     annhold   1.3   seconds an announcement stays up
     layfill   1     phone: rink fills the screen width (0 = 124 framing)
     laypad    .012  phone: margin left beside the outer boards (fraction of screen width)
     statk     1.18  stats scale at the top
     sck       1.15  score meter scale at the bottom
     hudfade   .1    opacity the stats / score meter fade to when the puck action is near them
   Cost: replay anchor = one backward scan of <= ~450 history frames once per goal. Haptics = one pointerdown listener + 2 compares per frame.
   Announcements = ~10 compares per frame + one DOM text swap per event. Layout = a style write only when the fade target changes (every ~100 ms). */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, D = document; if (!B || B.F125 && B.F125._v125) return;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F125 = B.F125 || {}; F._v125 = 1;
  var DEF = { ovan: 1, ovanpre: .5, ovanpost: .5, ovanmax: 7, hapdown: 1, hapgrab: 1, ann: 1, anncd: 8, annlinecd: 2.5, annhold: 1.3, layfill: 1, laypad: .012, statk: 1.18, sck: 1.15, hudfade: .1 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  F.log = F.log || {}; var LG = F.log;
  var L = B.L || 2, GY = B.GY || .128, BL = B.BL || .66, GW = B.GW || .06, PR = B.PRnet || B.PR || .0155;
  function teamOf(i) { return i < 6 ? 0 : 1; }
  var isPad = /pad/.test(location.pathname) || !!(root.BHP);

  // ================= 2. anchored goal replay =================
  B.replayAnchor125 = function (Fh, team, tG) {
    if (!(F.ovan > 0) || !Fh || Fh.length < 4) return null;
    var n = Fh.length, i, dir = team ? 1 : -1;   // dir = direction of travel INTO the scored-on net (team 1 attacks y=0)
    // drop: last frame at/after the (last) goal-line crossing where the puck sinks below the ice inside the net box
    var iG = -1; for (i = n - 1; i >= 1; i--) { var a = Fh[i - 1], b = Fh[i]; if (a && b && a.p && b.p && (a.p[1] - (team ? L - GY : GY)) * (b.p[1] - (team ? L - GY : GY)) <= 0) { iG = i; break; } }
   
    var iD = -1;
    for (i = n - 1; i >= 1; i--) { var f = Fh[i], pf = Fh[i - 1]; if (!f || !f.p) continue; var past = (f.p[1] - (team ? L - GY : GY)) * dir;
      if ((f.z || 0) < -.012 && past > -.01 && (pf.z || 0) >= -.012) { iD = i; break; } }
    if (iD < 0) for (i = n - 1; i >= 0; i--) { if ((Fh[i].z || 0) < -.012) { iD = i; break; } }
    if (iD < 0) iD = Math.min(n - 1, Math.max(0, iG));
    var tDrop = Fh[iD].t;
    // release: last time, before the drop, a player of the scoring team let go while the puck then moved toward that net
    var tRel = null;
    for (i = iD; i >= 1; i--) { var p0 = Fh[i - 1], p1 = Fh[i]; if (!p0 || !p1) continue; var c0 = p0.c;
      if (c0 == null || c0 < 0 || teamOf(c0) !== team) continue;
      if (p1.c === c0) continue;
      var j = i, vy = 0, m = 0; while (j < n && m < 6) { var dt = Fh[j].t - Fh[j - 1].t; if (dt > 0) { vy += (Fh[j].p[1] - Fh[j - 1].p[1]) / dt; m++; } j++; }
      if (m && vy / m * dir > .15) { tRel = p1.t; break; } }
    // rebound edge case: the release landed on the drop frame (the puck was touched again right before it went in) -> last touch by any scoring-team player before the drop
    if (tRel != null && tDrop - tRel < .12) { tRel = null; LG.anchorRebound = (LG.anchorRebound || 0) + 1;
      for (i = iD - 1; i >= 0; i--) { var fi = Fh[i]; if (fi.c != null && fi.c >= 0 && teamOf(fi.c) === team) { tRel = fi.t; break; }
        if (fi.tk && fi.tk[1] >= 0 && teamOf(fi.tk[1]) === team && i < iD - 1 && Fh[i + 1].tk && Fh[i + 1].tk[0] !== fi.tk[0]) { tRel = Fh[i + 1].t; break; } } }
    var first = Fh[0].t, last = Fh[n - 1].t, tA = tRel != null ? tRel : Math.max(first, tDrop - 2.2);
    var extra0 = Math.max(0, (B.F118 ? B.F118.ovpre || 0 : 0) - 2), extra1 = Math.max(0, B.F118 ? B.F118.ovpost || 0 : 0);   // old pre/post dials add on top of their 121 defaults
    var t0 = Math.max(first, tA - (F.ovanpre || 0) - extra0), t1 = Math.min(last, tDrop + (F.ovanpost || 0) + extra1);
    if (t1 - t0 > (F.ovanmax || 7)) t0 = t1 - (F.ovanmax || 7);
    if (t1 - t0 < .8) t0 = Math.max(first, t1 - .8);
    LG.anchor = { tRel: tRel, tDrop: tDrop, t0: t0, t1: t1, tG: tG };
    return { t0: t0, t1: t1, tDrop: tDrop, tRel: tRel };
  };

  // ================= 3. puck-contact haptics =================
  var hapPend = -1, hapPendT = 0, hapDownAt = -1e9, hapLastT = -1e9;
  function nowMs() { return (root.performance && performance.now()) || Date.now(); }
  (function dedupe() { var o = B.hapPlay; if (!o || B._hapDed125) return; B._hapDed125 = 1; var lastLock = -1e9;
    B.hapPlay = function (kind) { if (kind === 'lock') { var t = nowMs(); if (t - lastLock < 300) { LG.hapDup = (LG.hapDup || 0) + 1; return false; } lastLock = t; } return o.apply(this, arguments); }; })();
  function myHeld() { var P = root.BHP; if (!P || !P.st || !P.st.g) return -1; var st = P.st; return st.g.length ? Math.max.apply(null, st.g.map(function (x) { return x == null ? -1 : x; })) : -1; }
  function hapContact(kind) { var F1 = B.F121; if (!B.hapPlay) return; var t = nowMs(); if (t - hapLastT < 120) return; hapLastT = t; B.hapPlay('lock', F1 ? F1.haplock : 1); LG[kind] = (LG[kind] || 0) + 1; }
  // The grab message reaches Sim.input synchronously inside the pad's pointerdown handler (local / host sim), so the buzz is issued inside the user gesture.
  (function hookInput() { var S = B.Sim && B.Sim.prototype; if (!S) return; if (S._hap125) return; S._hap125 = 1; var oI = S.input;
    S.input = function (team, m, hand) { var r = oI.apply(this, arguments);
      try { if (m && m.t === 'grab') { var gi = this.grab[hand == null ? team : hand]; LG.grabSeen = (LG.grabSeen || 0) + 1;
          if (gi >= 0 && !(this.pg) && !(this.pause > 0)) { if (this.c === gi) { if (F.hapdown > 0) { hapPend = -1; hapContact('hapdown'); } } else if (F.hapgrab > 0) { hapPend = gi; hapPendT = nowMs(); } } }
        else if (m && m.t === 'rel') { if (hapPend >= 0 && (hand == null || this.grab[hand] < 0)) hapPend = -1; } } catch (e) { }
      return r; }; })();

  // ================= 4. announcements =================
  var annEl = null, annT = 0, annCur = '';
  function annDom() { if (annEl) return annEl; var css = D.createElement('style'); css.textContent =
    '#ann125{position:fixed;left:50%;bottom:34px;transform:translateX(-50%);z-index:8;pointer-events:none;opacity:0;white-space:nowrap;' +
    'font:900 italic 30px/1 "Arial Black",Impact,system-ui,sans-serif;letter-spacing:.04em;padding:9px 22px 8px;border-radius:6px;' +
    'color:#f4f8ff;background:linear-gradient(135deg,#101a33ee,#1d2c52ee);border:2px solid #9fd3ff;box-shadow:0 0 0 2px #0a1024,0 6px 22px #000a,inset 0 0 14px #4aa3ff55;' +
    'text-shadow:0 2px 0 #000,0 0 10px #6cc4ffaa;clip-path:polygon(6% 0,100% 0,94% 100%,0 100%)}' +
    '#ann125.goal{border-color:#ffd36b;text-shadow:0 2px 0 #000,0 0 12px #ffb02eaa;box-shadow:0 0 0 2px #0a1024,0 6px 22px #000a,inset 0 0 14px #ffb02e55}' +
    '#ann125.pop{animation:ann125p .42s cubic-bezier(.2,1.6,.4,1) both}' +
    '@keyframes ann125p{0%{opacity:0;transform:translateX(-50%) scale(.3) rotate(-8deg)}60%{opacity:1;transform:translateX(-50%) scale(1.12) rotate(2deg)}100%{opacity:1;transform:translateX(-50%) scale(1) rotate(0)}}' +
    '#ann125.out{transition:opacity .25s;opacity:0}';
    D.head.appendChild(css); annEl = D.createElement('div'); annEl.id = 'ann125'; (D.getElementById('rot') || D.body).appendChild(annEl); return annEl; }
  B.announce125 = function (txt, goal) { if (!(F.ann > 0)) return; var e = annDom(); e.textContent = txt; e.classList.toggle('goal', !!goal); e.classList.remove('pop', 'out'); void e.offsetWidth; e.classList.add('pop');
    annT = nowMs(); annCur = txt; LG['ann_' + txt] = (LG['ann_' + txt] || 0) + 1; (LG.annLog = LG.annLog || []).push([txt, Math.round(annT)]); if (LG.annLog.length > 30) LG.annLog.shift(); };
  function annTick() { if (!annEl || !annCur) return; var a = (nowMs() - annT) / 1000; if (a > (F.annhold || 1.3) && !annEl.classList.contains('out')) annEl.classList.add('out'); if (a > (F.annhold || 1.3) + .3) annCur = ''; }
  // state machine over live frames
  var A = { inb: -1, touch: [false, false], lineDone: [false, false], zone: [0, 0], lastIn: -1e9, lastLine: -1e9, scored: false, pg: false, clk: 0 };
  function annStep(v, st) {
    if (!st || !st.p || v.rep) return; var clk = v.clock, p = st.p, inbox = st.inbox == null ? -1 : st.inbox, pg = !!st.pg, t;
    if (pg && !A.pg) { B.announce125('GOAL!!!', true); A.scored = true; }
    if (!pg && A.pg) { A.scored = false; A.touch = [false, false]; A.lineDone = [false, false]; A.zone = [0, 0]; }
    A.pg = pg;
    if (pg) { A.inb = inbox; return; }
    for (var gs = 0; gs < 2; gs++) {
      var gl = gs ? L - GY : GY, dir = gs ? 1 : -1, past = (p[1] - gl) * dir, inMouth = Math.abs(p[0] - .5) < GW + PR * 1.5;
      // goal line / goal mouth touch: inside the net box, or on the line across the mouth
      if (inbox === gs || (Math.abs(past) < PR * 1.2 && inMouth && (st.z || 0) < .05)) A.touch[gs] = true;
      var out = inbox < 0 && past < -PR * 2.5;
      if (A.touch[gs] && out) { if (clk - A.lastLine > (F.annlinecd || 0)) { A.lastLine = clk; B.announce125('ON THE LINE!'); } A.touch[gs] = false; }
      // attacking zone: gs is the net being attacked; zone entered when the puck crosses that blue line toward it
      var bl = gs ? L - BL : BL, inz = (p[1] - bl) * dir > 0 && (p[1] - gl) * dir < 0 || inbox === gs, outz = (p[1] - bl) * dir < -PR * 2;
      if (inz && A.zone[gs] !== 1) A.zone[gs] = 1;
      else if (A.zone[gs] === 1 && outz) { A.zone[gs] = 0; if (clk - A.lastIn > (F.anncd || 0)) { A.lastIn = clk; B.announce125('IN AND OUT!'); } }
    }
    A.inb = inbox;
  }

  // ================= 5. phone layout =================
  var lay = { done: false, lastK: 0, opS: 1, opC: 1 };
  function layoutFit() {
    var P = root.BHP; if (!P || !P.V || !(F.layfill > 0)) return; var V = P.V; if (V._lay125) return; V._lay125 = 1;
    var o = V.fit.bind(V);
    V.fit = function (W, Hh, top, horiz, bot) { o(W, Hh, top, horiz, bot); if (horiz || !(F.layfill > 0)) return;
      var Wd = P.V === V ? (document.getElementById('rot') ? document.getElementById('rot').clientWidth || W : W) : W, Hd = document.getElementById('rot') ? document.getElementById('rot').clientHeight || Hh : Hh;
      var s = Wd * (1 - 2 * (F.laypad || 0)) / 1.16; s = Math.min(s, Hd / 2.16); this.s = s; this.ox = Wd / 2 - s / 2; this.oy = Hd / 2 - s; };
    try { dispatchEvent(new Event('resize')); } catch (e) { }
  }
  function layoutCss() {
    if (lay.css) return; lay.css = 1; var s = D.createElement('style'); s.id = 'bh125css';
    s.textContent = 'body.bh-phone #bhLiveStats{transform:translateX(-50%) scale(var(--statk,1.18));transform-origin:50% 0;transition:opacity .18s}' +
      'body.bh-phone #bhScore{transform:translateX(-50%) scale(var(--sck,1.15));transform-origin:50% 100%;transition:opacity .18s}' +
      'body.bh-phone #tip{display:none!important}';
    D.head.appendChild(s);
  }
  function hudTick(v, st) {
    var P = root.BHP; if (!P || !P.V || !st || !st.p) return; layoutCss();
    var t = nowMs(); if (t - lay.lastK < 100) return; lay.lastK = t;
    var V = P.V, S = D.getElementById('bhLiveStats'), C = D.getElementById('bhScore');
    D.body.style.setProperty('--statk', F.statk); D.body.style.setProperty('--sck', F.sck);
    var pp = V.w2s(st.p[0], st.p[1]), py = pp[1], Hd = innerHeight;
    function fade(el, cur) { if (!el) return cur; var r = el.getBoundingClientRect(), m = 70, d = py < r.top ? r.top - py : py > r.bottom ? py - r.bottom : 0; var k = Math.max(0, Math.min(1, d / m)), op = F.hudfade + (1 - F.hudfade) * k;
      if (Math.abs(op - cur) > .02) el.style.opacity = op.toFixed(2); return op; }
    lay.opS = fade(S, lay.opS); lay.opC = fade(C, lay.opC);
    // keep the announcement inside the score-meter space
    if (annEl && C) { var rc = C.getBoundingClientRect(); annEl.style.bottom = Math.max(6, Hd - rc.bottom + (rc.height - annEl.offsetHeight) / 2) + 'px'; }
  }

  // practice page: one button per goalie move (the pose list the practice page already knows) + the 122 snap clips
  if (/practice/.test(location.pathname)) {
    var mkP = function () {
      var tg = D.createElement('button'); tg.id = 'gm125b'; tg.textContent = '🥅 Goalie moves'; tg.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:41;padding:8px 12px;border-radius:16px;border:2px solid #9fd3ff;background:#0b1a2a;color:#9fd3ff;font:700 12px system-ui';
      var box = D.createElement('div'); box.id = 'gm125'; box.style.cssText = 'position:fixed;right:8px;bottom:46px;z-index:41;display:none;flex-wrap:wrap;gap:5px;max-width:min(92vw,520px);max-height:60vh;overflow:auto;padding:8px;border-radius:12px;background:#0b1226ee;border:1px solid #9fd3ff66;font:700 12px system-ui';
      function fill() { var L = (root.BH110 && BH110.list && BH110.list.length ? BH110.list : (root.BH110 && BH110.buildList ? [] : [])).slice(); box.innerHTML = '';
        L.forEach(function (p) { var e = D.createElement('button'); e.textContent = p.name || p.id; e.dataset.id = p.id; e.style.cssText = 'padding:6px 9px;border-radius:12px;border:1px solid #7dffb0;background:#0b2a1c;color:#7dffb0';
          e.addEventListener('click', function (ev) { ev.stopPropagation(); try { if (root.BH110 && BH110.show) BH110.show(p.id); } catch (x) { } }); box.appendChild(e); });
        [['Snap glove: catch', function () { BH994.snapPlay(-1, 1, 'L'); }], ['Snap glove: miss', function () { BH994.snapPlay(-1, 0, 'L'); }], ['Snap mirror R', function () { BH994.snapPlay(-1, 1, 'R'); }],
         ['Announce: ON THE LINE!', function () { B.announce125('ON THE LINE!'); }], ['Announce: IN AND OUT!', function () { B.announce125('IN AND OUT!'); }], ['Announce: GOAL!!!', function () { B.announce125('GOAL!!!', true); }]].forEach(function (b) {
          var e = D.createElement('button'); e.textContent = b[0]; e.style.cssText = 'padding:6px 9px;border-radius:12px;border:1px solid #ffd27a;background:#2a200b;color:#ffd27a'; e.addEventListener('click', function (ev) { ev.stopPropagation(); try { b[1](); } catch (x) { } }); box.appendChild(e); });
        LG.gmButtons = box.querySelectorAll('button').length; }
      tg.addEventListener('click', function (ev) { ev.stopPropagation(); var on = box.style.display !== 'flex'; if (on) fill(); box.style.display = on ? 'flex' : 'none'; });
      D.body.appendChild(tg); D.body.appendChild(box);
    };
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', mkP); else mkP();
  }

  // ================= install =================
  function install() {
    if (!R3 || !R3.prototype.render) return false; if (R3.prototype._bh125) return true; R3.prototype._bh125 = 1;
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oRen.apply(this, arguments);
      try {
        if (hapPend >= 0) { var h = opt && opt.held != null ? opt.held : myHeld(); if (h !== hapPend || nowMs() - hapPendT > 6000) hapPend = -1; else if (st && st.c === hapPend) { hapPend = -1; hapContact('hapgrab'); } }
        if (!this.rep) annStep(this, st);
        annTick();
        if (this.phone) { layoutFit(); hudTick(this, st); }
      } catch (e) { if (!LG.err) { LG.err = String(e); try { console.error('[v0.9.125]', e); } catch (e2) { } } }
      return r;
    };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
  if (root.BHP) setTimeout(layoutFit, 300);
})(window);


/* ---- bh126_v09141.js ---- */
/* v0.9.126: pause cinematic (single player), whistle highlight cards, physics-driven sound slots, puck spin after a body hit.
   Dials on Bubble.F126 (query overrides, practice sliders):
     pzcine 1     pause cinematic on/off          pzdown 3.5  seconds to ease from top view down into the cinematic
     pzspin .12   orbit speed (rad/s)             pzlow 28    lowest pitch of the cinematic camera (deg above ice)
     cards 1      whistle highlight cards on/off  cardn 3     max cards          cardlen 1.5  seconds of action per card
     cardspd .5   card playback speed             cardgap .22 seconds between card pops       cardhold 1.2  seconds the stack stays after the last card
     cardmin 3    minimum moment score to be shown
     sfx 1        new sound system on/off         sfxvol .8   master volume for the new sounds
     sndlaunch 1  sndrubber 1  sndmetal 1  sndbody 1  sndstick 1  sndpass 1  sndice 1   per-slot gains (0 = off)
   Cost: pause cam = a few trig ops per frame only while paused. Cards = up to 3 extra scissored renders of the replay scene while the stack shows (about 1.5-3 s per whistle),
   each at the card's small size. Sound = event compares per frame; nodes are created per sound and freed on end (max 6 voices). */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, D = document, T = root.THREE; if (!B) return;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F126 = B.F126 || {};
  var DEF = { pzcine: 1, pzdown: 3.5, pzspin: .12, pzlow: 28, cards: 0, cardn: 3, cardlen: 1.5, cardspd: .5, cardgap: .22, cardhold: 1.2, cardmin: 3,
    sfx: 1, sfxvol: .8, sndlaunch: 1, sndrubber: 1, sndmetal: 1, sndbody: 1, sndstick: 1, sndpass: 1, sndice: 1 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  F.log = F.log || {}; var LG = F.log;
  var L = B.L || 2;
  function nowMs() { return (root.performance && performance.now()) || Date.now(); }
  function teamOf(i) { return i < 6 ? 0 : 1; }

  // ================= 6. pause cinematic =================
  var PZ = { on: false, t: 0, back: 0, chill: false, lastWall: 0 };
  function pausedNow() { var P = root.BH108P; return !!(P && P.paused && F.pzcine > 0); }
  function betweenPlays(st) { return !!(st && (st.pz > 0 || st.pg || st.ft)); }
  function pauseCam(v, cam, st, dt, W, H) {
    if (!T || !v.persp) return cam;
    var pc = v.persp, G = v.G; pc.aspect = W / H; pc.fov = v.phone && W < H ? 62 : 44; pc.near = .01; pc.updateProjectionMatrix();
    var e = Math.min(1, PZ.t / Math.max(.1, F.pzdown)); e = e * e * (3 - 2 * e);
    if (PZ.back > 0) { e *= Math.max(0, PZ.back); }
    var a = PZ.t * (F.pzspin || 0) + .6, pitch = (88 - (88 - (F.pzlow || 28)) * e) * Math.PI / 180, rad = 2.6 - .9 * e;
    var cx = .5, cy = L / 2, lx = cx + (st && st.p ? (st.p[0] - cx) * .35 * e : 0), ly = cy + (st && st.p ? (st.p[1] - cy) * .35 * e : 0);
    var pos = G.localToWorld(new T.Vector3(ly + Math.sin(a) * rad * Math.cos(pitch), rad * Math.sin(pitch) + .05, lx + Math.cos(a) * rad * Math.cos(pitch)));
    var look = G.localToWorld(new T.Vector3(ly, .05, lx));
    pc.position.copy(pos); pc.up.set(0, 1, 0); pc.lookAt(look); pc.zoom = 1; pc.updateProjectionMatrix();
    return pc;
  }

  // ================= 7. whistle highlight cards =================
  var TOP = [], shown = [], cards = null;
  var SCORE = { goal: 10, fightko: 8, glass: 7.5, netoff: 7, knockdown: 6.5, bar: 6.5, glove: 6, post: 6, onetimer: 6, bigcheck: 5.5, online: 5.5, inout: 4.5, bigshot: 5, rim: 3, steal: 3, check: 2.5, poke: 2.5 };
  var LABEL = { goal: 'GOAL', fightko: 'DOWN GOES HE!', glass: 'THROUGH THE GLASS', netoff: 'NET OFF!', knockdown: 'KNOCKED DOWN', bar: 'OFF THE BAR', glove: 'GLOVE SAVE', post: 'OFF THE POST', onetimer: 'ONE-TIMER', bigcheck: 'BIG HIT', online: 'ON THE LINE!', inout: 'IN AND OUT!', bigshot: 'BIG SHOT', rim: 'JUST WIDE', steal: 'TAKEAWAY', check: 'BODY CHECK', poke: 'POKE CHECK' };
  function pushMoment(v, kind, t, p) {
    if (!SCORE[kind] || !v.hist || v.hist.length < 10) return;
    var key = kind + '@' + t.toFixed(2); if (TOP.some(function (m) { return m.key === key; }) || shown.indexOf(key) >= 0) return;
    var F0 = v.hist.slice(), s = SCORE[kind] + Math.min(2, Math.hypot((p || [0, 0])[0] - .5, 0) * 2);   // dynamic bias: moments out wide / fast get a little more
    TOP.push({ key: key, k: kind, t: t, s: s, F: F0, p: p });
    TOP.sort(function (x, y) { return y.s - x.s; }); if (TOP.length > 3) TOP.length = 3;
    try { var G0 = B.moments130 = B.moments130 || []; if (!G0.some(function (m) { return m.key === key; })) { G0.push({ key: key, k: kind, lab: LABEL[kind] || kind, t: t, s: s, F: F0, p: p }); G0.sort(function (x, y) { return y.s - x.s; }); if (G0.length > 12) G0.length = 12; } } catch (e) { }
    LG.moments = (LG.moments || 0) + 1;
  }
  B.moment126 = function (kind, p) { var v = B._r3; if (v) pushMoment(v, kind, v.clock, p); };
  function detect(v, st) {
    var M = v._m126 = v._m126 || {};
    // reuse the existing highlight detector's events
    var EV = []; try { EV = v.hlEv ? [] : []; } catch (e) { }
    var fx = st.fx; if (fx && fx.length > 1 && M.fx !== fx[0]) { if (M.fx != null) { var kk = { C: 'check', B: 'bigcheck', K: 'knockdown', P: 'poke' }[fx[1]]; if (kk) pushMoment(v, kk, v.clock, st.p.slice()); } M.fx = fx[0]; }
    var ev = st.ev; if (ev && ev !== M.ev) { if (SCORE[ev]) pushMoment(v, ev, v.clock, st.p.slice()); if (/^goal/.test(ev)) pushMoment(v, 'goal', v.clock, st.p.slice()); if (ev === 'glove' || ev === 'padsave') { } }
    M.ev = ev;
    var np = st.np; if (np && M.np && np.length) { for (var i = 0; i < np.length && i < M.np.length; i++) { if (np[i] && M.np[i] && np[i][6] && !M.np[i].off) pushMoment(v, 'netoff', v.clock, st.p.slice()); } }
    if (np) M.np = np.map(function (x) { return x ? { off: x[6] } : null; });
    var F2 = st.ft; var fe = F2 && F2.ph === 'end'; if (fe && !M.fe) pushMoment(v, 'fightko', v.clock, st.p.slice()); M.fe = fe;
    if (st.bh126 && M.bh !== st.bh126[0]) { if (M.bh != null && st.bh126[2] > 2.4) pushMoment(v, 'bigshot', v.clock, st.p.slice()); M.bh = st.bh126[0]; }
    var sp = st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 0; if (sp > 3.2 && v.clock - (M.bs || -9) > 2 && (ev === 'save' || ev === 'padsave' || ev === 'glove')) { M.bs = v.clock; pushMoment(v, 'bigshot', v.clock, st.p.slice()); }
  }
  function cardsDom() {
    if (cards) return cards; var css = D.createElement('style'); css.textContent = '#cards126{position:fixed;inset:0;z-index:58;pointer-events:none}' +
      '#cards126 .c{position:absolute;border:3px solid #fff;border-radius:12px;box-shadow:0 10px 30px #000c,0 0 0 2px #0b1530;overflow:hidden;opacity:0;transform:scale(.4) rotate(-6deg);background:transparent}' +
      '#cards126 .c.pop{animation:card126 .38s cubic-bezier(.2,1.7,.4,1) forwards}' +
      '#cards126 .c b{position:absolute;left:0;right:0;bottom:0;padding:4px 6px;font:900 italic 13px "Arial Black",Impact,system-ui;color:#fff;background:linear-gradient(#0000,#000d);text-align:center;letter-spacing:.04em}' +
      '@keyframes card126{0%{opacity:0;transform:scale(.4) rotate(-6deg)}70%{opacity:1;transform:scale(1.06) rotate(1deg)}100%{opacity:1;transform:scale(1) rotate(var(--r,0deg))}}';
    D.head.appendChild(css); cards = D.createElement('div'); cards.id = 'cards126'; (D.getElementById('rot') || D.body).appendChild(cards); return cards;
  }
  var CS = null;
  function F137() { return B.F137 || {}; }
  B.cards126 = { get: function () { return CS; }, hide: function () { if (CS) CS.dismiss = 1; }, active: function () { return !!CS; } };
  function startCards(v) {
    if (!(F.cards > 0)) return; var list = TOP.filter(function (m) { return m.s >= (F.cardmin || 0); }).slice(0, Math.max(0, Math.min(3, F.cardn | 0)));
    TOP = []; if (!list.length) { LG.cardsNone = (LG.cardsNone || 0) + 1; return; }
    list.forEach(function (m) { shown.push(m.key); }); if (shown.length > 60) shown.splice(0, 30);
    list.sort(function (a, b) { return a.t - b.t; });
    var d = cardsDom(); d.innerHTML = ''; var W = v.cv.clientWidth, H = v.cv.clientHeight, n = list.length, cw = Math.min(W * .62, 300), ch = cw * .62;
    CS = { list: list, t: 0, els: [], done: 0, rigs: [] };
    list.forEach(function (m, i) {
      var el = D.createElement('div'); el.className = 'c'; var rot = (i - (n - 1) / 2) * 4; el.style.setProperty('--r', rot + 'deg');
      el.style.width = cw + 'px'; el.style.height = ch + 'px';
      var sp = F137().cardspread; if (sp == null) sp = 1;
      if (sp > 0 && n > 1) { var u = i - (n - 1) / 2, portrait = H >= W;
        if (portrait) { var stepY = Math.min(ch * 1.04, (H * .86 - ch) / (n - 1)) * Math.min(1.6, sp), stepX = Math.min(W - cw - 8, cw * .5) * Math.min(1.6, sp) / Math.max(1, (n - 1) / 2) / 2;
          el.style.left = Math.max(4, Math.min(W - cw - 4, (W - cw) / 2 + u * stepX)) + 'px'; el.style.top = Math.max(H * .06, Math.min(H * .92 - ch, H * .47 - ch / 2 + u * stepY)) + 'px'; }
        else { var stepX2 = Math.min(cw * 1.04, (W * .96 - cw) / (n - 1)) * Math.min(1.6, sp), stepY2 = Math.min(H * .5 - ch / 2, ch * .35) * Math.min(1.6, sp);
          el.style.left = Math.max(4, Math.min(W - cw - 4, (W - cw) / 2 + u * stepX2)) + 'px'; el.style.top = Math.max(4, Math.min(H - ch - 4, H * .42 - ch / 2 + u * stepY2)) + 'px'; } }
      else { el.style.left = ((W - cw) / 2 + (i - (n - 1) / 2) * 26) + 'px'; el.style.top = (H * .2 + i * (ch * .55)) + 'px'; }
      el.innerHTML = '<b>' + (LABEL[m.k] || m.k) + '</b>'; d.appendChild(el); CS.els.push(el);
      m.ct = Math.max(m.F[0].t, m.t - (F.cardlen || 1.5) * (F.cardspd || .5) * .6); m.t0 = m.ct;
    });
    LG.cards = (LG.cards || 0) + n;
  }
  function cardsTick(v, st, dt) {
    if (!CS) return; CS.t += dt; var n = CS.list.length, F7 = F137(), hold = F7.cardhold137;
    CS.list.forEach(function (m, i) { var el = CS.els[i], at = i * (F.cardgap || .22); if (CS.t >= at && !el._p) { el._p = 1; el.classList.add('pop'); }
      if (el._p) { m.ct += dt * (F.cardspd || .5); var last = m.F[m.F.length - 1].t; if (hold !== 0 || true) { if (m.ct > last + .35) { m.ct = m.t0; LG.cardLoops = (LG.cardLoops || 0) + 1; } } } });   // v0.9.137: mini replays loop while the cards stay up
    if (hold === 0) { if (CS.dismiss) { cards.innerHTML = ''; CS = null; LG.cardDismiss = (LG.cardDismiss || 0) + 1; } return; }   // 0 = stay until tap / vote
    var end = (n - 1) * (F.cardgap || .22) + (F.cardlen || 1.5) + (hold != null ? hold : (F.cardhold || 1.2));
    if (CS.t > end || (st && !(st.pz > 0) && CS.t > .8)) { cards.innerHTML = ''; CS = null; }
  }
  function cardsPass(v, st) {
    if (!CS || !T || !v.gl) return; var gl = v.gl, cv = v.cv, W = cv.clientWidth, H = cv.clientHeight, rr = cv.getBoundingClientRect(), sx = rr.width / W || 1;
    var dpr = gl.getPixelRatio ? gl.getPixelRatio() : 1;
    CS.list.forEach(function (m, i) { var el = CS.els[i]; if (!el._p) return; var r = el.getBoundingClientRect(), rot = D.getElementById('rot'), base = rot ? rot.getBoundingClientRect() : { left: 0, top: 0 };
      var x = (r.left - base.left) / sx, y = (r.top - base.top) / sx, w = r.width / sx, h = r.height / sx;
      var H118 = R3.H118; if (!H118) return; var fr = H118.frameAt(m.F, Math.min(m.ct, m.F[m.F.length - 1].t)); if (!fr) return;
      var show = H118.showFromFr(fr, st || { sc: [0, 0] }); var prevRep = v.rep; v.rep = { F: m.F, t: 0, hl: true, card: 1 };
      try { v.place(show); } catch (e) { }
      var cam = v.persp; cam.aspect = w / h; cam.fov = 42; cam.updateProjectionMatrix();
      var gy = m.p && m.p[1] < L / 2 ? B.GY || .128 : L - (B.GY || .128), look = v.G.localToWorld(new T.Vector3(fr.p[1], .03, fr.p[0]));
      var pos = v.G.localToWorld(new T.Vector3(fr.p[1] + (gy > L / 2 ? .55 : -.55), .42, fr.p[0] + .5)); cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(look);
      /* v0.9.152: scissored mini-replay cards retired (no multi-viewport passes; the goal replay is one full-screen slow-mo camera) */ void dpr; void cam; void look; void pos;
      v.rep = prevRep; });
    try { if (st) v.place(st); } catch (e) { }
  }

  // ================= 8. sound slots =================
  /* Sound slots: BHSOUND.slots[name] = { buf: AudioBuffer|null, gain }. If a buffer is loaded it is played (playbackRate scales with impact);
     otherwise the built-in synth voice plays. To drop in a recording:  BHSOUND.load('body', 'sounds/body_thud.mp3')  (any browser-decodable audio). */
  var SND = B.BHSOUND = { slots: {}, voices: 0, log: [], ctx: null };
  ['launch', 'rubber', 'metal', 'body', 'stick', 'pass', 'ice', 'boards'].forEach(function (n) { SND.slots[n] = { buf: null, gain: 1 }; });
  function ac() { if (SND.ctx) return SND.ctx; try { var AC = root.AudioContext || root.webkitAudioContext; SND.ctx = new AC(); } catch (e) { } return SND.ctx; }
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (n) { D.addEventListener(n, function () { var c = ac(); if (c && c.state === 'suspended') c.resume().catch(function () { }); }, { passive: true, capture: true }); });
  SND.load = function (name, url) { var c = ac(); if (!c || !SND.slots[name]) return Promise.reject(new Error('no slot ' + name)); return fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (b) { return c.decodeAudioData(b); }).then(function (buf) { SND.slots[name].buf = buf; return true; }); };
  var noiseBuf = null; function noise(c) { if (noiseBuf) return noiseBuf; var b = c.createBuffer(1, c.sampleRate * .5, c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noiseBuf = b; return b; }
  function env(c, t, peak, att, dec) { var g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + att + dec); return g; }
  SND.play = function (name, impact) {
    if (!(F.sfx > 0) || root.BH_MUTE) return; var gk = F['snd' + name]; if (gk != null && !(gk > 0)) return; var c = ac(); if (!c || SND.voices >= 6) return;
    var x = Math.max(0, Math.min(1, impact == null ? .5 : impact)), vol = (F.sfxvol || .8) * (gk == null ? 1 : gk) * (.15 + .85 * x), t = c.currentTime, S = SND.slots[name];
    SND.voices++; setTimeout(function () { SND.voices--; }, 600); SND.log.push([name, +x.toFixed(2)]); if (SND.log.length > 40) SND.log.shift(); LG['snd_' + name] = (LG['snd_' + name] || 0) + 1;
    try {
      if (S.buf) { var src = c.createBufferSource(), g0 = c.createGain(); src.buffer = S.buf; src.playbackRate.value = .85 + .4 * x; g0.gain.value = Math.min(1.2, vol * S.gain); src.connect(g0); g0.connect(c.destination); src.start(t); return; }
      var o, g, f, n, bp;
      if (name === 'launch') {   // "pyeeewooo": rising then falling whistle-like sweep with a little air
        o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(1500, t + .16); o.frequency.exponentialRampToValueAtTime(520, t + .55);
        g = env(c, t, .35 * vol + .05, .03, .55); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .62);
        n = c.createBufferSource(); n.buffer = noise(c); bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, t); bp.frequency.exponentialRampToValueAtTime(2600, t + .2); bp.Q.value = 2;
        g = env(c, t, .12 * vol, .04, .45); n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .55);
      } else if (name === 'metal') {   // metallic ring: a few inharmonic partials
        [1, 2.76, 5.4].forEach(function (m, j) { var q = c.createOscillator(); q.type = 'sine'; q.frequency.value = (1500 + 900 * x) * m * (j ? 1 : 1); var gg = env(c, t, vol * (.35 / (j + 1)), .002, .25 + .35 * x - j * .08); q.connect(gg); gg.connect(c.destination); q.start(t); q.stop(t + .8); });
      } else if (name === 'body') {   // thud: low sine drop + soft noise
        o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150 + 40 * x, t); o.frequency.exponentialRampToValueAtTime(55, t + .14); g = env(c, t, .7 * vol, .004, .16); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .2);
        n = c.createBufferSource(); n.buffer = noise(c); bp = c.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 500; g = env(c, t, .25 * vol, .003, .08); n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .12);
      } else if (name === 'stick') {   // crack: sharp noise tick + short high knock
        n = c.createBufferSource(); n.buffer = noise(c); bp = c.createBiquadFilter(); bp.type = 'highpass'; bp.frequency.value = 1800; g = env(c, t, .6 * vol, .001, .05); n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .07);
        o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(700 + 500 * x, t); o.frequency.exponentialRampToValueAtTime(260, t + .06); g = env(c, t, .35 * vol, .001, .07); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .09);
      } else if (name === 'pass') {   // rip: short filtered noise sweep
        n = c.createBufferSource(); n.buffer = noise(c); bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(700, t); bp.frequency.exponentialRampToValueAtTime(2400 + 1200 * x, t + .09); g = env(c, t, .35 * vol, .01, .1); n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .14);
      } else if (name === 'ice') {   // ice impact: short click, slightly pitched
        n = c.createBufferSource(); n.buffer = noise(c); bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1200 + 1500 * x; bp.Q.value = 3; g = env(c, t, .3 * vol, .001, .04); n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .06);
      } else {   // rubber: dense puck knock off boards / glass
        o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(320 + 160 * x, t); o.frequency.exponentialRampToValueAtTime(140, t + .07); g = env(c, t, .55 * vol, .002, .08); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .11);
        n = c.createBufferSource(); n.buffer = noise(c); bp = c.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 1800; g = env(c, t, .2 * vol, .001, .03); n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .05);
      }
    } catch (e) { }
  };
  function power(sp, ref) { return Math.max(0, Math.min(1, sp / (ref || 3))); }
  var SS = { ev: '', iev: 0, lch: 0, z: 0, vz: 0, bpg: 0, bh: 0, last: 0 };
  function soundStep(v, st) {
    if (!st || v.rep || st.ov >= 0 || (root.document && document.body && document.body.classList.contains('bh-end'))) return; var sp = st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 0, ev = st.ev || '';
    if (st.lch && !SS.lch) SND.play('launch', .8); SS.lch = st.lch || 0;
    var ie = st.iev; if (ie && ie[0] !== SS.iev) { SS.iev = ie[0]; var kk = ie[2]; if (kk === 'shot' || kk === 'tapshot') SND.play('stick', power(Math.max(sp, 2), 3.5)); else if (kk === 'pass' || kk === 'flick') SND.play('pass', power(Math.max(sp, 1.2), 3)); }
    if (ev && ev !== SS.ev) {
      if (ev === 'post' || ev === 'bar') SND.play('metal', power(Math.max(sp, 1), 3));
      else if (ev === 'bump') { if (st.bh126 && st.bh126[0] !== SS.bh) { SS.bh = st.bh126[0]; SND.play('body', power(st.bh126[2], 3.5)); } else SND.play('rubber', power(Math.max(sp, .6), 2.5) * .8); }
      else if (ev === 'save' || ev === 'padsave' || ev === 'glove') SND.play('rubber', power(Math.max(sp, .8), 3) * .7);
      else if (ev === 'shot' || ev === 'onetimer') SND.play('stick', power(Math.max(sp, 2), 3.5));
      else if (ev === 'pass') SND.play('pass', power(Math.max(sp, 1.2), 3));
    }
    SS.ev = ev;
    if (st.bpg && st.bpg[0] !== SS.bpg) { SS.bpg = st.bpg[0]; SND.play('rubber', power(Math.max(sp, .6), 2.5)); }
    // ice: landing after being airborne
    var z = st.z || 0; if (SS.z > .02 && z <= .012 && v.clock - SS.last > .08) { SS.last = v.clock; SND.play('ice', power(Math.max(sp, .8), 3) * .8); } SS.z = z;
  }

  // ================= install =================
  function install() {
    if (!R3 || !R3.prototype.render || !T) return false; if (R3.prototype._bh126) return true; R3.prototype._bh126 = 1;
    function wrapIC() { var cur = R3.prototype.interCam; if (!cur || cur._p126) return; var oIC = cur;
      var f = function (cam, st, dt, W, H) {
      var c = oIC.apply(this, arguments);
      try {
        var pz = pausedNow();
        if (pz && !PZ.on) { PZ.on = true; PZ.t = 0; PZ.back = 0; PZ.chill = betweenPlays(st); LG.pauseCine = (LG.pauseCine || 0) + 1; }
        if (PZ.on) {
          var wall = nowMs(), wdt = PZ.lastWall ? Math.min(.1, (wall - PZ.lastWall) / 1000) : dt; PZ.lastWall = wall;
          if (pz) { PZ.t += wdt; c = pauseCam(this, c, st, wdt, W, H); }
          else { PZ.back = PZ.back > 0 ? PZ.back - wdt / .35 : 1 - wdt / .35; c = pauseCam(this, c, st, wdt, W, H); if (PZ.back <= 0) { PZ.on = false; PZ.lastWall = 0; } }
        }
      } catch (e) { if (!LG.err) LG.err = 'pz ' + e; }
      return c;
    }; f._p126 = 1; R3.prototype.interCam = f; }
    wrapIC();
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      B._r3 = this; wrapIC();
      var r = oRen.apply(this, arguments);
      try {
        if (st && !this.rep) {
          detect(this, st); soundStep(this, st);
          var w = st.wh || 0; if (this._wh126 == null) this._wh126 = w; else if (w !== this._wh126) { this._wh126 = w; if (!(st.pg) && st.msg !== 'GOAL!') startCards(this); }
          // announcement moments (125 layer logs them)
          var AL = B.F125 && B.F125.log && B.F125.log.annLog; if (AL && AL.length) { var lastA = AL[AL.length - 1]; if (this._ann126 !== lastA[1]) { this._ann126 = lastA[1]; if (lastA[0] === 'ON THE LINE!') pushMoment(this, 'online', this.clock, st.p.slice()); else if (lastA[0] === 'IN AND OUT!') pushMoment(this, 'inout', this.clock, st.p.slice()); } }
          cardsTick(this, st, dt); cardsPass(this, st);
          if (st.psp && this.puck) this.puck.rotation.y += st.psp * dt;
        }
      } catch (e) { if (!LG.err2) { LG.err2 = String(e); try { console.error('[v0.9.126]', e); } catch (e2) { } } }
      return r;
    };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
})(window);


/* ---- bh127_v09141.js ---- */
/* v0.9.127: (1) single-player pause between plays -> chill idle actions (mid-play stays frozen); (2) goalie clips JumpStarfish Center + SnapLowSavePaddown Left
   (anim/goalie_v02/goalie_moves_v09127.json, exported from temp copies of his .blend files).
   Dials on Bubble.F127 (query overrides, practice sliders):
     pzidle 1     between-plays pause: players do chill idles (0 = frozen like 126)     pzidlespd 1  idle action speed
     pzlook .25   head look-around amount (rad)                                        pztap .35    stick tap amount (rad)
     gstar 1      starfish on/off      gstarw .4   wide band: |puck x| in his frame (m) above which a high puck is "wide"
     gstarh 1.1   high band: puck height (m)       gstarcd 4   seconds between starfish jumps
     gpad 1       paddown on/off       gpadh .45   low band: puck height below this (m)  gpadbl 3   blend-in frames
     gpadhold .25 seconds holding the pad-down pose   gpadspd 1  speed
   Cost: idles only run while paused between plays (a few sin/slerp ops x 12 players); goalie clips = one 63-bone mix only while a clip plays; triggers = a few compares per goalie per frame. */
(function (root) {
  var R3 = root.Bubble3D, B = root.Bubble, T = root.THREE, D = document; if (!B) return;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F127 = B.F127 || {}; var DEF = { pzidle: 1, pzidlespd: 1, pzlook: .25, pztap: .35, gstar: 1, gstarw: .4, gstarh: 1.1, gstarcd: 4, gpad: 1, gpadh: .45, gpadbl: 3, gpadhold: .25, gpadspd: 1 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]); var LG = F.log = F.log || {};
  function nowMs() { return (root.performance && performance.now()) || Date.now(); }
  function paused() { var P = root.BH108P; return !!(P && P.paused); }
  function between(st) { return !!(st && (st.pz > 0 || st.pg || st.ft || st.wh)); }

  // ================= 1. chill idles while paused between plays =================
  var ID = { on: false, t: 0, w: 0, last: 0 };
  function idleTick(v, st, dt) {
    var pz = paused(), want = pz && between(st) && F.pzidle > 0 && !v.rep;
    if (want && !ID.on) { ID.on = true; ID.t = 0; LG.idleStart = (LG.idleStart || 0) + 1; }
    if (!pz) ID.on = false;
    ID.w += ((ID.on && pz ? 1 : 0) - ID.w) * Math.min(1, dt * 5);
    if (ID.w < .01 || !v.pl) return;
    ID.t += dt * (F.pzidlespd || 1); var t = ID.t, w = ID.w;
    for (var i = 0; i < v.pl.length && i < 12; i++) { var p = v.pl[i], sk = p && p.userData.sk; if (!sk || !sk.m) continue;
      var ph = i * 1.37, act = (i + Math.floor(t / 3.2)) % 3;   // each player cycles: look around / stick tap / weight shift
      var bones = sk._b127 || (sk._b127 = (function () { var o = {}; sk.m.traverse(function (b) { if (b.isBone && !o[b.name]) o[b.name] = b; }); return o; })());
      var head = bones.Head || bones.head, sp = bones.Spine1 || bones.Spine2 || bones.spine, hips = bones.Hips || bones.hips;
      var ua = bones.UpperArm_L || bones.LeftArm || bones.upperarm_l || bones['mixamorigLeftArm'];
      var look = Math.sin(t * 1.1 + ph) * (act === 0 ? 1 : .35) * (F.pzlook || 0) * w;
      if (head) head.rotation.y += look;
      if (sp) { sp.rotation.z += Math.sin(t * .8 + ph) * .05 * w * (act === 2 ? 1.6 : 1); sp.rotation.x += Math.sin(t * 1.6 + ph) * .025 * w; }
      if (hips && act === 2) hips.rotation.z += Math.sin(t * .8 + ph) * .04 * w;
      var tap = act === 1 ? Math.max(0, Math.sin(t * 5 + ph)) : 0; if (ua) ua.rotation.x += -tap * (F.pztap || 0) * w * .6;
      var bob = act === 1 ? tap * .004 : Math.abs(Math.sin(t * .8 + ph)) * .003 * (act === 2 ? 1 : .4);
      if (!sk.gk) p.position.y += bob * w;
      LG.idleFrames = (LG.idleFrames || 0) + 1;
    }
  }
  function wrapMidFreeze() {   // paused mid-play: animation clocks stop (dt 0 into the pose layer); between plays: normal dt so the chill idles play
    var P = R3.prototype; if (P._fz127 || !P.skPose) return; P._fz127 = 1;
    var oS = P.skPose; P.skPose = function (st, dt) { if (paused() && !(between(st) && F.pzidle > 0)) { LG.frozen = (LG.frozen || 0) + 1; return oS.call(this, st, 0); } return oS.apply(this, arguments); };
  }

  // ================= 2. starfish + paddown =================
  var MV = null, NB = 0, NAMES = null;
  fetch('anim/goalie_v02/goalie_moves_v09127.json?b=9127').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) { if (j && j.star) { MV = j; NAMES = j.bones; NB = NAMES.length; } });
  function nlerp(a, b, u, out) { for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, x = 0, q;
      for (q = 0; q < 4; q++) { out[o + q] = a[o + q] + (s * b[o + q] - a[o + q]) * u; x += out[o + q] * out[o + q]; } x = 1 / Math.sqrt(x || 1); for (q = 0; q < 4; q++) out[o + q] *= x;
      for (q = 4; q < 7; q++) out[o + q] = a[o + q] + (b[o + q] - a[o + q]) * u; } return out; }
  var _p = null, _q = null;
  function gkMoves(v, st, dt) {
    if (!MV || !v.pl) return; if (!_p) { _p = new T.Vector3(); _q = new T.Quaternion(); }
    var now = nowMs() / 1000;
    for (var i = 0; i < v.pl.length; i++) { var k = v.pl[i] && v.pl[i].userData.sk; if (!k || !k.gk || !k.gk.b || !k.mm) continue;
      var g = k.gk, M = g.m127 || (g.m127 = { on: null, t: 0, pv: null, cool: 0 }), team = i < 6 ? 0 : 1, live = !v.rep && st && !st.pg && !paused();
      var req = B.gkMove127 && (B.gkMove127.t < 0 || B.gkMove127.t === team) ? B.gkMove127 : null;
      if (v.puck) { k.mm.updateMatrixWorld(true); v.puck.getWorldPosition(_p); k.mm.worldToLocal(_p); }
      var vx = 0, vy = 0, vz = 0; if (M.pv && dt > 1e-4) { vx = (_p.x - M.pv[0]) / dt; vy = (_p.y - M.pv[1]) / dt; vz = (_p.z - M.pv[2]) / dt; } M.pv = [_p.x, _p.y, _p.z];
      var snapping = g.s122 && g.s122.on;
      if (!M.on && !snapping && (req || live)) {
        if (req) { M.on = req.m; M.side = req.side || 'L'; M.t = 0; B.gkMove127 = null; LG['play_' + M.on] = (LG['play_' + M.on] || 0) + 1; }
        else if (vz < -.6 && st.c !== i) {
          var tA = _p.z / -vz, ax = _p.x + vx * tA, ay = _p.y + vy * tA;
          if (F.gstar > 0 && now > M.cool && ay > F.gstarh && Math.abs(ax) > F.gstarw && Math.abs(ax) < 1.3 && tA > .15 && tA < .75) { M.on = 'star'; M.t = 0; M.cool = now + F.gstarcd; LG.star = (LG.star || 0) + 1; }
          else if (F.gpad > 0 && ay < F.gpadh && ay > -.05 && Math.abs(ax) < .9 && tA > .05 && tA < .4) { M.on = 'pad'; M.side = ax >= 0 ? 'L' : 'R'; M.t = 0; LG.pad = (LG.pad || 0) + 1; }
        }
      }
      if (!M.on) continue;
      if (v.rep) { M.on = null; continue; }
      M.t += dt; var C, fi, w = 1, bl = Math.max(1, F.gpadbl) / 24;
      if (M.on === 'star') { C = MV.star.frames; var F33 = B.F133 || {}, spdJ = F33.gjlen > 0 ? 1 / F33.gjlen : 1, hangJ = F33.gjhang != null ? F33.gjhang : 2, AP = 16; var tf = M.t * 24 * spdJ; fi = tf <= AP ? 1 + tf : (tf <= AP + hangJ ? 1 + AP : 1 + tf - hangJ); if (fi > C.length) fi = C.length; M.fi133 = fi; if (fi > C.length - 6) w = Math.max(0, (C.length - fi) / 6); if (fi >= C.length) { M.on = null; continue; } }
      else { C = MV.paddown[M.side] || MV.paddown.L; fi = 1; var spd = Math.max(.2, F.gpadspd), tin = bl / spd, hold = F.gpadhold;
        w = M.t < tin ? M.t / tin : (M.t < tin + hold ? 1 : Math.max(0, 1 - (M.t - tin - hold) / (tin * 1.5))); if (w <= 0 && M.t > tin + hold) { M.on = null; continue; } }
      var cur = M.buf || (M.buf = new Float32Array(NB * 7)), n = C.length - 1, f = Math.max(0, Math.min(n, fi - 1)), i0 = Math.floor(f); nlerp(C[i0], C[Math.min(n, i0 + 1)], f - i0, cur);
      for (var bi = 0, o = 0; bi < NB; bi++, o += 7) { var b = g.b[NAMES[bi]]; if (!b) continue; _q.set(cur[o], cur[o + 1], cur[o + 2], cur[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); b.quaternion.slerp(_q, w);
        b.position.set(b.position.x + (cur[o + 4] - b.position.x) * w, b.position.y + (cur[o + 5] - b.position.y) * w, b.position.z + (cur[o + 6] - b.position.z) * w); }
      k.mm.updateMatrixWorld(true);
    }
  }
  B.gkMovePlay127 = function (m, side, team) { B.gkMove127 = { m: m, side: side || 'L', t: team == null ? -1 : team }; };

  if (/practice/.test(location.pathname)) { var mk = function () { var add = function () { var box = D.getElementById('gm125'); if (!box) return false; if (box._b127) return true; box._b127 = 1;
        [['Starfish jump', 'star', 'L'], ['Pad-down low (L)', 'pad', 'L'], ['Pad-down low (R)', 'pad', 'R']].forEach(function (x) { var e = D.createElement('button'); e.textContent = x[0]; e.className = 'gm127'; e.style.cssText = 'padding:6px 9px;border-radius:12px;border:1px solid #ff9fd3;background:#2a0b1c;color:#ff9fd3';
          e.addEventListener('click', function (ev) { ev.stopPropagation(); B.gkMovePlay127(x[1], x[2]); }); box.appendChild(e); }); return true; };
      D.addEventListener('click', function () { setTimeout(add, 30); }, true); }; if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', mk); else mk(); }

  function install() {
    if (!R3 || !R3.prototype.render || !T) return false; if (R3.prototype._bh127) return true; R3.prototype._bh127 = 1; wrapMidFreeze();
    var oG = R3.prototype.gkPose; R3.prototype.gkPose = function (st, dt) { var r = oG ? oG.apply(this, arguments) : undefined; try { gkMoves(this, st, dt || 0); } catch (e) { if (!LG.errG) LG.errG = String(e); } return r; };
    var oR = R3.prototype.render; R3.prototype.render = function (st, dt, opt) { var r = oR.apply(this, arguments); try { idleTick(this, st, Math.min(.05, dt || 0)); } catch (e) { if (!LG.err) LG.err = String(e); } return r; };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
})(window);


/* ---- bh129_v09141.js ---- */
/* v0.9.129 quick wins (view side):
   1 haptics: minimum ON-pulse length ?hapmin (18 ms) for Samsung motors; lock pattern pulses raised; every vibrate call logged with result + user activation; "Test buzz" button on the pad.
   2 stats: slim red/blue split bars tight along the top edge, off the ice.  3 thumb-down selects the own player nearest the real touch point (?selnear 1).
   4 tether (stretch line between held player and thumb) hidden (?tether 0).  5 whistle tap lock ?whlock 1.5 s.  7 replays: glow blooms hidden, peg swaps frozen.
   9 goalie blends x ?gkblendk (.75); drop-on-puck x ?gcdropk (2 = half speed).
   Cost: stats repaint at most 4x/s; selection = 6 distances per thumb-down; everything else a few compares per frame. */
(function (root) {
  var R3 = root.Bubble3D, B = root.Bubble, D = document; if (!B) return;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F129 = B.F129 || {};
  var DEF = { hapmin: 18, haptest: 1, statslim: 1, selnear: 1, tether: 0, whlock: 1.5, repglow: 0, repppeg: 1, gkblendk: .75, gcdropk: .5, gcdropd: .025, gdownhold: 2.4 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]); var LG = F.log = F.log || {};
  function nowMs() { return (root.performance && performance.now()) || Date.now(); }
  var isPad = /pad/.test(location.pathname) || !!root.BHP;

  // ---------- 1. haptics ----------
  (function hap() {
    var nav = root.navigator; if (!nav || typeof nav.vibrate !== 'function') { LG.vibApi = 0; } else LG.vibApi = 1;
    F.hapLog = [];
    function fix(p) { var mn = F.hapmin || 0; if (!mn) return p; if (typeof p === 'number') return Math.max(p, mn); if (Array.isArray(p)) return p.map(function (x, j) { return j % 2 ? x : (x > 0 ? Math.max(x, mn) : x); }); return p; }
    if (nav && typeof nav.vibrate === 'function') { var cur = nav.vibrate;
      var w = function (p) { var q = fix(p), r = false; try { r = cur.call(nav, q); } catch (e) { LG.vibErr = String(e); }
        var ua = nav.userActivation; F.hapLog.push([Math.round(nowMs()), JSON.stringify(q), r, ua ? (ua.isActive ? 'active' : '') + (ua.hasBeenActive ? '+been' : '') : 'nua', root.top !== root.self ? 'iframe' : 'top']); if (F.hapLog.length > 30) F.hapLog.shift(); LG.vibCalls = (LG.vibCalls || 0) + 1; if (r === false) LG.vibFalse = (LG.vibFalse || 0) + 1; return r; };
      try { nav.vibrate = w; } catch (e) { LG.vibWrapErr = String(e); } }
    var hookHP = function () { if (!B.hapPlay || B.hapPlay._m129) return !!B.hapPlay; var o = B.hapPlay; var f = function (kind, mul) {
        var nav2 = root.navigator, before = nav2 && nav2.vibrate, mn = F.hapmin || 0, patched = null;
        if (mn && before) { patched = before; try { nav2.vibrate = function (p) { var q = fix(p); F.hapLog.push([Math.round(nowMs()), 'hapPlay:' + kind + ' ' + JSON.stringify(p) + '->' + JSON.stringify(q)]); if (F.hapLog.length > 30) F.hapLog.shift(); return before.call(nav2, q); }; } catch (e) { patched = null; } }
        try { return o.apply(this, arguments); } finally { if (patched) { try { nav2.vibrate = patched; } catch (e) { } } } };
      f._m129 = 1; B.hapPlay = f; return true; };
    if (!hookHP()) { var hn = 0, hi = setInterval(function () { if (hookHP() || ++hn > 100) clearInterval(hi); }, 100); }
    F.testBuzz = function (pat) { try { return nav.vibrate(pat || [60, 60, 120]); } catch (e) { return false; } };
    if (isPad && F.haptest > 0) { var mk = function () { if (D.getElementById('buzz129')) return; var b = D.createElement('button'); b.id = 'buzz129'; b.textContent = '\uD83D\uDCF3 Test buzz';
        b.style.cssText = 'position:fixed;right:8px;top:calc(env(safe-area-inset-top,0px) + 240px);z-index:60;font:600 12px system-ui;color:#fff;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.35);border-radius:14px;padding:5px 10px;opacity:.85';
        var go = function (e) { e.stopPropagation(); var r = F.testBuzz([80, 60, 160]); b.textContent = LG.vibApi ? (r === false ? '\uD83D\uDCF3 buzz refused' : '\uD83D\uDCF3 buzz sent') : '\uD83D\uDCF3 no vibration API'; setTimeout(function () { b.textContent = '\uD83D\uDCF3 Test buzz'; }, 1600); };
        b.addEventListener('pointerdown', function (e) { e.stopPropagation(); }, true); b.addEventListener('click', go); D.body.appendChild(b); };
      if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', mk); else mk(); }
  })();

  // ---------- 3. thumb-down: nearest own player to the real touch point ----------
  (function sel() { var S = B.Sim && B.Sim.prototype; if (!S || S._sel129) return; S._sel129 = 1; var oI = S.input;
    S.input = function (team, m, hand) {
      try { if (m && m.t === 'grab' && F.selnear > 0 && m.i >= 0 && B.TR[m.i] && B.TR[m.i].k !== 'G') {
          var V = (root.BHP && root.BHP.V) || (root.BHPA && root.BHPA.V), st = this.snap ? null : null;
          if (V && V.touchPx) { var tp = V.touchPx, w = (V.pick && V.pick(tp[0], tp[1])) || V.s2w(tp[0], tp[1]);
            var best = -1, bd = 9; for (var i = team * 6; i < team * 6 + 6; i++) { if (B.TR[i].k === 'G') continue; var q = B.natCentre ? B.natCentre(this, i) : null; if (!q) { q = B.pos(B.TR[i], this.u[i]); if (this.o) q = [q[0] + this.o[i][0], q[1] + this.o[i][1]]; }
              var d = Math.hypot(q[0] - w[0], q[1] - w[1]); if (d < bd) { bd = d; best = i; } }
            if (best >= 0 && best !== m.i) { LG.selChanged = (LG.selChanged || 0) + 1; m = Object.assign({}, m, { i: best, snag: 0 }); } LG.selN = (LG.selN || 0) + 1; } }
      } catch (e) { if (!LG.selErr) LG.selErr = String(e); }
      return oI.call(this, team, m, hand, arguments[3]); }; })();

  // ---------- 2. slim stats bars ----------
  var ST = { last: 0, css: 0 };
  function statsCss() { if (ST.css) return; ST.css = 1; var s = D.createElement('style'); s.id = 'bh129css';
    s.textContent = 'body.bh-phone #bhLiveStats.s129{top:calc(env(safe-area-inset-top,0px) + var(--sttop129,50px))!important;width:100%!important;max-width:none!important;gap:4px!important;padding:2px 4px 3px;box-sizing:border-box;background:linear-gradient(#050814ee,#050814aa);flex-wrap:nowrap!important;transform:none!important;left:0!important}' +
      '#bhLiveStats.s129 .bhStat{flex:1 1 0;min-width:0;background:none;border:0;border-radius:0;padding:0 2px}' +
      '#bhLiveStats.s129 .k{font-size:7.5px;margin-bottom:1px;letter-spacing:.06em;opacity:.75}' +
      '#bhLiveStats.s129 .bar{position:relative;display:flex;height:9px;border-radius:5px;overflow:hidden;background:#ffffff1a}' +
      '#bhLiveStats.s129 .bar i{display:block;height:100%}#bhLiveStats.s129 .bar .r{background:#e0344c}#bhLiveStats.s129 .bar .b{background:#3b7bff}' +
      '#bhLiveStats.s129 .bar span{position:absolute;top:-1px;font:800 8.5px/11px system-ui;color:#fff;text-shadow:0 1px 2px #000}' +
      '#bhLiveStats.s129 .bar .l{left:4px}#bhLiveStats.s129 .bar .q{right:4px}';
    D.head.appendChild(s); }
  function num(s) { var m = /-?[\d.]+/.exec(s || ''); return m ? parseFloat(m[0]) : 0; }
  function statsTick() {
    if (!ST.top) { var ids = ['ztppb', 'ztpChip'], bot = 0; document.querySelectorAll('body *').forEach(function (e) { if (e.children.length > 3) return; var t = (e.textContent || '').trim(); if (/^(Phone|Screen|Invite|Guest)$/.test(t) || e.id === 'invite' || e.id === 'hq') { var r = e.getBoundingClientRect(); if (r.top < 120 && r.bottom > bot && r.height < 60) bot = r.bottom; } });
      if (bot > 0) { ST.top = 1; D.body.style.setProperty('--sttop129', Math.round(bot + 3) + 'px'); } }
    if (!(F.statslim > 0) || !D.body.classList.contains('bh-phone')) return; var box = D.getElementById('bhLiveStats'); if (!box) return; statsCss(); box.classList.add('s129');
    var cells = box.querySelectorAll('.bhStat'); if (!cells.length || cells[0].querySelector('.bar')) return;
    for (var i = 0; i < cells.length; i++) { var c = cells[i], n0 = c.querySelector('.n0'), n1 = c.querySelector('.n1'); if (!n0 || !n1) continue;
      var a = num(n0.textContent), b = num(n1.textContent), sub = c.querySelectorAll('.sub span'), pct = /possession/i.test((c.querySelector('.k') || {}).textContent || '');
      var ta = n0.textContent.trim() + (pct ? '' : (sub[0] && sub[0].textContent.trim() ? ' ' + sub[0].textContent.trim() : '')), tb = n1.textContent.trim() + (pct ? '' : (sub[1] && sub[1].textContent.trim() ? ' ' + sub[1].textContent.trim() : ''));
      var f = a + b > 0 ? a / (a + b) : .5, row = c.querySelector('.row'), sb = c.querySelector('.sub'); if (row) row.style.display = 'none'; if (sb) sb.style.display = 'none';
      var bar = D.createElement('div'); bar.className = 'bar'; bar.innerHTML = '<i class="r" style="width:' + (f * 100).toFixed(1) + '%"></i><i class="b" style="width:' + ((1 - f) * 100).toFixed(1) + '%"></i><span class="l"></span><span class="q"></span>';
      bar.querySelector('.l').textContent = ta; bar.querySelector('.q').textContent = tb; c.appendChild(bar); }
    LG.statsPaint = (LG.statsPaint || 0) + 1;
  }

  // ---------- 5. whistle tap lock ----------
  var WL = { until: 0, wh: null };
  function locked() { return nowMs() < WL.until; }
  ['pointerdown', 'touchstart', 'click'].forEach(function (n) { D.addEventListener(n, function (e) { if (!locked()) return; var t = e.target; if (t && t.closest && t.closest('#buzz129,#bhThumbChip,#ztppb')) return;
      LG.whBlocked = (LG.whBlocked || 0) + 1; e.stopPropagation(); if (e.cancelable) e.preventDefault(); }, true); });

  // ---------- install render hooks ----------
  function install() {
    if (!R3 || !R3.prototype.render) return false; if (R3.prototype._bh129) return true; R3.prototype._bh129 = 1;
    // 4. tether
    if (R3.prototype.thumbCue) { var oC = R3.prototype.thumbCue; R3.prototype.thumbCue = function () { var r = oC.apply(this, arguments); if (!(F.tether > 0) && this.cue && this.cue.teth) this.cue.teth.visible = false; return r; }; }
    // 7b. peg swaps: freeze the peg set while any replay shows
    if (R3.prototype.avPick) { var oP = R3.prototype.avPick; R3.prototype.avPick = function () { if (F.repppeg > 0 && (this.rep || this._ov || this._gsRun)) { LG.pegFrozen = (LG.pegFrozen || 0) + 1; return; } return oP.apply(this, arguments); }; }
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try {
        if (st) { var w = st.wh || 0; if (WL.wh == null) WL.wh = w; else if (w !== WL.wh) { WL.wh = w; WL.until = nowMs() + (F.whlock || 0) * 1000; LG.whLock = (LG.whLock || 0) + 1; } }
        statsTick();
        // 7a. glow blooms out of replays
        var replaying = !!(this.rep || this._ov || this._gsRun);
        if (replaying && !(F.repglow > 0)) { var pk = this.puck, g = pk && pk.userData && pk.userData.g108; if (g) { g.visible = false; g.material.opacity = 0; }
          if (this.glow) { this.glow.visible = false; this.glow.material.opacity = 0; }
          if (this._elB) { this._elB.L.visible = this._elB.R.visible = this._elB.T.visible = false; }
          if (this._fw && this._fw.pts) this._fw.pts.visible = false;
          if (this.chkL) this.chkL.forEach(function (e) { e.m.visible = false; });
          LG.repGlowHidden = (LG.repGlowHidden || 0) + 1; }
      } catch (e) { if (!LG.err) LG.err = String(e); }
      return r;
    };
    // 9. goalie blend scale
    var F21 = B.F121; if (F21 && !/[?&]gcovfr=/.test(Q) && !F._cov129) { F._cov129 = 1; F21.gcovfr = Math.max(.5, (F21.gcovfr || 1) * (F.gcdropk == null ? .5 : F.gcdropk));
      F.gcovfr0 = F21.gcovfr; if (!(F21.gpopfr > 0)) F21.gpopfr = 1; else if (!/[?&]gpopfr=/.test(Q)) F21.gpopfr = Math.min(F21.gpopfr, 1); }
    var G2 = R3.GM2; if (G2 && G2.fr && !G2._b129) { G2._b129 = 1; G2._fr0 = G2.fr.slice();
      var apply = function () { var kk = F.gkblendk || 1; for (var j = 0; j < G2.fr.length; j++) { var base = G2._fr0[j]; if (j === 5) { var F21 = B.F121; base = Math.max(.5, (F21 && F21.gcovfr) || 1); G2.fr[j] = Math.max(.5, base); } else G2.fr[j] = Math.max(1, G2._fr0[j] * kk); } };
      setInterval(apply, 500);   // the goalie layer rewrites fr[5] every frame from gcovfr
      apply(); F.gkBlendApply = apply; F.gkFr = function () { return G2.fr.slice(); }; }
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
  try { if (B.GK && !/[?&]dropdelay=/.test(Q)) B.GK.dropDelay = F.gcdropd; if (B.GKP && !/[?&]downmul=/.test(Q)) B.GKP.downMul = F.gdownhold; } catch (e) { }
  // other goalie blend dials (frames) scaled by gkblendk
  setTimeout(function () { try { var kk = F.gkblendk || 1; [B.F121].forEach(function (X) { if (!X) return; ['ghitbl', 'glungebl', 'glungeout'].forEach(function (q) { if (X[q] > 0) X[q] = X[q] * kk; }); }); } catch (e) { } }, 1500);
})(window);


/* ---- intro_v0954.js ---- */
/* Bubble Hockey v0.9.54 pregame intro. Original procedural anthem (WebAudio, nothing copyrighted).
   Clean: skate out, intense looks, glide to pegs, big beat -> waist-up lift + drop + wince (HP_anthem_stand, HP_peg_lift, HP_peg_wince), ref "Ooo" (REF_ooo).
   Mature (only when ZTP.sessionMode says mature): hip-height shot from behind, reach back + unzip pants flap (HP_anthem_unzip; no nudity, pants stay on, cut away at once),
   waist-up drop + stoic wince, ref "YeeEee" (REF_yee) skates in with the puck. Tap anywhere skips. Mode drop mid-intro skips the unzip shot.
   Hooks: BHI.on(), BHI.hold(), BHI.frame(r3, st, dt), BHI.cam(r3, cam, st, dt, W, H), BHI.start(r3, mode), BHI.skip(), BHI.seek(t). ?intro=0 disables. */
(function (root) {
  var T = { out: 4.5, look: 7, unzip: 10.9, beat: 12.03, drop: 12.03, ref: 13.4, end: 15.2, endM: 16.4 };
  var BPM = 84, B = 60 / BPM, A0 = .6;   // anthem: 16 beats from .6s, big final chord on beat 17 = T.beat
  var on = false, t = 0, mode = 'family', R = null, ac = null, ref = null, cam = null, home = [], snd = {}, done = false;
  var q = (root.location && root.location.search) || '', OFF = /[?&]intro=0/.test(q);
  function mature() { return mode === 'mature' && (!root.ZTP || root.ZTP.mode() === 'mature'); }
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  // ---------- audio ----------
  function AC() { if (!ac) { try { ac = new (root.AudioContext || root.webkitAudioContext)(); } catch (e) { ac = null; } } if (ac && ac.state === 'suspended') ac.resume(); return ac; }
  function note(c, out, f, t0, d, type, g, lp) { var o = c.createOscillator(), a = c.createGain(), fl = c.createBiquadFilter(); o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = lp || 2000;
    a.gain.setValueAtTime(0, t0); a.gain.linearRampToValueAtTime(g, t0 + .06); a.gain.setValueAtTime(g * .8, t0 + d * .7); a.gain.linearRampToValueAtTime(0, t0 + d); o.connect(fl); fl.connect(a); a.connect(out); o.start(t0); o.stop(t0 + d + .05); }
  function timp(c, out, t0, g, f) { var o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(f || 70, t0); o.frequency.exponentialRampToValueAtTime((f || 70) * .7, t0 + .5); a.gain.setValueAtTime(g, t0); a.gain.exponentialRampToValueAtTime(.001, t0 + .9); o.connect(a); a.connect(out); o.start(t0); o.stop(t0 + 1); }
  function crash(c, out, t0) { var n = c.sampleRate * 2, bf = c.createBuffer(1, n, c.sampleRate), d = bf.getChannelData(0); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    var s = c.createBufferSource(), h = c.createBiquadFilter(), a = c.createGain(); s.buffer = bf; h.type = 'highpass'; h.frequency.value = 5000; a.gain.value = .25; s.connect(h); h.connect(a); a.connect(out); s.start(t0); }
  var SC = [0, 2, 4, 5, 7, 9, 11, 12, 14]; function hz(deg, oct) { return 233.08 * Math.pow(2, (SC[deg - 1] + 12 * (oct || 0)) / 12); }   // Bb major, original tune
  var MEL = [1, 3, 5, 8, 7, 6, 5, 3, 4, 6, 8, 6, 5, 3, 2, 5], CH = [[1, 3, 5], [6, 8, 3], [4, 6, 8], [5, 7, 2]];
  function anthem(c, t0) { var out = c.createGain(); out.gain.value = .5; out.connect(c.destination); snd.anthem = out;
    MEL.forEach(function (d, i) { note(c, out, hz(d), t0 + A0 + i * B, B * .95, 'sawtooth', .16, 1600); note(c, out, hz(d, 1), t0 + A0 + i * B, B * .95, 'triangle', .05, 3000); });
    CH.forEach(function (ch, bar) { ch.forEach(function (d) { note(c, out, hz(d, -1), t0 + A0 + bar * 4 * B, 4 * B, 'triangle', .07, 900); }); timp(c, out, t0 + A0 + bar * 4 * B, .5); });
    for (var r = 0; r < 8; r++) timp(c, out, t0 + T.beat - .7 + r * .08, .15 + r * .04, 80);
    [1, 3, 5, 8].forEach(function (d) { note(c, out, hz(d), t0 + T.beat, 2.4, 'sawtooth', .17, 2200); note(c, out, hz(d, -1), t0 + T.beat, 2.4, 'triangle', .1, 1200); });
    timp(c, out, t0 + T.beat, .9, 55); crash(c, out, t0 + T.beat); }
  function voice(c, t0, f0s, fm, dur) { var o = c.createOscillator(), out = c.createGain(); o.type = 'sawtooth'; f0s.forEach(function (p) { o.frequency.linearRampToValueAtTime(p[1], t0 + p[0]); });
    o.frequency.setValueAtTime(f0s[0][1], t0); out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(.5, t0 + .08); out.gain.setValueAtTime(.45, t0 + dur - .25); out.gain.linearRampToValueAtTime(0, t0 + dur); out.connect(c.destination);
    fm.forEach(function (F) { var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 9; F.forEach(function (p) { bp.frequency.linearRampToValueAtTime(p[1], t0 + p[0]); }); bp.frequency.setValueAtTime(F[0][1], t0); o.connect(bp); bp.connect(out); });
    o.start(t0); o.stop(t0 + dur + .05); }
  function ooo(c, t0) { voice(c, t0, [[0, 210], [.5, 240], [1.3, 150]], [[[0, 430], [1.3, 380]], [[0, 820], [1.3, 700]]], 1.4); }
  function yee(c, t0) { voice(c, t0, [[0, 260], [.35, 420], [.6, 300], [1.1, 480], [1.5, 520]], [[[0, 280], [.3, 300], [1.5, 290]], [[0, 2000], [.3, 2300], [1.5, 2400]]], 1.6); }
  // ---------- ref placeholder (no ref model yet: striped figure) ----------
  function stripes() { var cv = document.createElement('canvas'); cv.width = 8; cv.height = 64; var g = cv.getContext('2d'); for (var i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#111' : '#f4f4f4'; g.fillRect(0, i * 8, 8, 8); } var tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; return tx; }
  function mkRef(r) { var g = new THREE.Group(), H = r.introH || .05, mS = new THREE.MeshStandardMaterial({ map: stripes() }), mK = new THREE.MeshStandardMaterial({ color: 0x111111 }), mF = new THREE.MeshStandardMaterial({ color: 0xe0b090 });
    var bd = new THREE.Mesh(new THREE.CylinderGeometry(H * .16, H * .14, H * .38, 12), mS); bd.position.y = H * .62; g.add(bd);
    var lg = new THREE.Mesh(new THREE.CylinderGeometry(H * .12, H * .08, H * .44, 10), mK); lg.position.y = H * .22; g.add(lg);
    var hd = new THREE.Mesh(new THREE.SphereGeometry(H * .1, 14, 10), mF); hd.position.y = H * .9; g.add(hd); g.userData.head = hd;
    var mo = new THREE.Mesh(new THREE.TorusGeometry(H * .025, H * .008, 6, 12), mK); mo.position.set(0, H * .88, H * .095); g.add(mo); g.userData.mouth = mo;
    [-1, 1].forEach(function (s) { var a = new THREE.Mesh(new THREE.CylinderGeometry(H * .04, H * .035, H * .3, 8), mS); a.position.set(s * H * .2, H * .62, 0); g.add(a); g.userData['arm' + s] = a; });
    var pk = new THREE.Mesh(new THREE.CylinderGeometry(H * .06, H * .06, H * .03, 14), mK); pk.position.set(H * .22, H * .45, H * .08); g.add(pk); g.userData.puck = pk; g.name = 'REF'; return g; }
  // ---------- bones ----------
  function bones(r, i) { var k = r.pl[i] && r.pl[i].userData.sk; if (!k || !k.m) return null; if (!k.ibb) { var bb = {}; k.m.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); k.ibb = bb; } return k.ibb; }
  function pose(r, i, label, w, fb) { if (r.applyPose && r.applyPose(i, label, w)) return; var b = bones(r, i); if (b && fb) fb(b, w); }   // library pose if present, else procedural
  function waist(r) { var bi = 0, bd = 9; for (var i = 0; i < r.pl.length; i++) { var p = r.pl[i], d = Math.hypot(p.position.z - .5, p.position.x - .8); if (d < bd) { bd = d; bi = i; } } return bi; }
  function rx(b, n, a) { if (b[n]) b[n].rotateX(a); }
  // ---------- api ----------
  var BHI = root.BHI = {
    T: T, on: function () { return on; }, hold: function () { return on; }, done: function () { return done; }, time: function () { return t; }, mode: function () { return mature() ? 'mature' : 'clean'; },
    start: function (r, m) { if (OFF || on || done || !r || !r.pl) return false; R = r; on = true; t = 0; mode = m || (root.ZTP ? root.ZTP.mode() : 'family'); home = [];
      var bx = new THREE.Box3().setFromObject(r.pl[0]); var gs = new THREE.Vector3(); r.G.getWorldScale(gs); r.introH = Math.max(.005, (bx.max.y - bx.min.y) / (Math.abs(gs.y) || 1));   // player height in rink-group units
      ref = mkRef(r); r.G.add(ref); cam = new THREE.PerspectiveCamera(38, 1, .001, 50);
      var c = AC(); if (c) { anthem(c, c.currentTime); snd.t0 = c.currentTime; snd.vo = false; }
      BHI._tap = function () { BHI.skip(); }; setTimeout(function () { if (on) { root.addEventListener('pointerdown', BHI._tap, true); root.addEventListener('touchstart', BHI._tap, true); root.addEventListener('keydown', BHI._tap, true); } }, 400); return true; },
    skip: function () { if (!on) return; on = false; done = true; if (snd.anthem && ac) { try { snd.anthem.gain.setTargetAtTime(0, ac.currentTime, .1); } catch (e) {} }
      if (ref && R) R.G.remove(ref); ref = null; root.removeEventListener('pointerdown', BHI._tap, true); root.removeEventListener('touchstart', BHI._tap, true); root.removeEventListener('keydown', BHI._tap, true); if (BHI.onEnd) BHI.onEnd(); },
    seek: function (s) { t = s; },
    frame: function (r, st, dt) { if (!on || r !== R) return; t += dt; var end = mature() ? T.endM : T.end; if (t >= end) { BHI.skip(); return; }
      var c = ac, H = r.introH, n = r.pl.length, cy = 1, P;
      if (c && !snd.vo && t >= T.ref) { snd.vo = true; (mature() ? yee : ooo)(c, c.currentTime + .05); }
      for (var i = 0; i < n; i++) { P = r.pl[i]; if (!home[i]) home[i] = [P.position.z, P.position.x]; var h = home[i];
        if (t < T.out) { var u = ease((t - i * .18) / (T.out - 1.6)), gx = .97, gy = h[1] > 1 ? 1.06 : .94; P.position.z = gx + (h[0] - gx) * u; P.position.x = gy + (h[1] - gy) * u;   // skate out of the gate, fan to pegs
          if (u < 1) P.rotation.y = Math.atan2(h[0] - gx, h[1] - gy) + Math.PI; }
        else if (t < T.look) { P.position.z = h[0]; P.position.x = h[1]; P.rotation.y = h[1] > 1 ? Math.PI : 0; }   // face the other team: intense looks
        else { P.position.z = h[0]; P.position.x = h[1]; pose(r, i, 'HP_anthem_stand', .8, function (b, w) { rx(b, 'Spine', -.08 * w); rx(b, 'Head', -.05 * w); }); }
        if (mature() && t >= T.unzip && t < T.beat) pose(r, i, 'HP_anthem_unzip', ease((t - T.unzip) / .5), function (b, w) { rx(b, 'UpperArm_L', .9 * w); rx(b, 'UpperArm_R', .9 * w); rx(b, 'Spine', .12 * w); });
        if (t >= T.beat - .45 && t < T.ref + .4) { var lt = t - (T.beat - .45), lift = lt < .45 ? ease(lt / .45) : Math.max(0, 1 - (lt - .45) / .12);   // lift... then drop on the beat
          P.position.y += lift * H * .14; if (lt < .45) pose(r, i, 'HP_peg_lift', lift, function (b, w) { rx(b, 'Spine', -.1 * w); });
          else { var wv = Math.max(0, 1 - (lt - .57) / 1.2); pose(r, i, 'HP_peg_wince', wv, function (b, w) { rx(b, 'Spine', .35 * w); rx(b, 'Head', .3 * w); rx(b, 'UpperArm_L', -.2 * w); rx(b, 'UpperArm_R', -.2 * w); }); } } }
      if (ref) { var fx = .93, fy = 1, k3 = 0; if (mature() && t > T.ref + .6) { k3 = ease((t - T.ref - .6) / 1.8); fx = .93 + (.5 - .93) * k3; }
        ref.position.set(fy, 0, fx); ref.rotation.y = Math.PI; ref.userData.puck.visible = mature();
        var talk = t >= T.ref && t < T.ref + 1.5 ? 1 : 0; ref.userData.mouth.scale.set(1, talk ? 1.6 + Math.sin(t * 20) * .3 : .6, 1);
        ref.userData['arm1'].rotation.z = talk ? (mature() ? -1.6 : .6) : 0; ref.userData.head.rotation.x = talk && !mature() ? -.2 : 0;   // REF_ooo / REF_yee placeholder
        if (r.applyPose) r.applyPose(-1, mature() ? 'REF_yee' : 'REF_ooo', 1); }
      if (root.BHI_POSE_HOOK) root.BHI_POSE_HOOK(r, t, mature()); },
    cam: function (r, c0, st, dt, W, H0) { if (!on || r !== R || !cam) return null; cam.aspect = W / H0; var H = r.introH, v = new THREE.Vector3(), L = new THREE.Vector3(), G = r.G;
      function wp(x, y, h) { return G.localToWorld(new THREE.Vector3(y, h, x)); }
      if (t < T.out) { cam.position.copy(wp(.5, 1 - .02 * t, H * 6.5) /* v0.9.192 was H * 9 */); L.copy(wp(.75, 1, 0)); cam.fov = 50; }
      else if (t < T.look) { var a = Math.floor((t - T.out) / 1.25) % 2, i = a ? 2 : 8, p = r.pl[i].position, s = p.x > 1 ? -1 : 1;   // close-ups, alternating teams
        cam.position.copy(G.localToWorld(new THREE.Vector3(p.x + s * H * 3.4, H * .85, p.z + H * .6))); L.copy(G.localToWorld(new THREE.Vector3(p.x, H * .8, p.z))); cam.fov = 30; }
      else if (mature() && t >= T.unzip && t < T.beat) { var b0 = home[3] || [.5, .6];   // hip height from BEHIND one team's line; cut before anything could show
        cam.position.copy(wp(.5, .42, H * .45)); L.copy(wp(.5, .9, H * .45)); cam.fov = 50; }
      else if (t >= T.beat - .45 && t < T.ref) { var pw = r.pl[waist(r)], hy = pw.rotation.y, fx = Math.cos(hy), fz = -Math.sin(hy), y0 = pw.position.y;   // waist-up, from the front
        cam.position.copy(G.localToWorld(new THREE.Vector3(pw.position.x + fx * H * 3.6 + fz * H * .7, H * .62, pw.position.z + fz * H * 3.6 - fx * H * .5))); L.copy(G.localToWorld(new THREE.Vector3(pw.position.x, H * .62, pw.position.z))); cam.fov = 40; }
      else if (t >= T.ref) { var rp = ref ? ref.position : wp(.93, 1, 0); cam.position.copy(G.localToWorld(new THREE.Vector3(rp.x, H * .85, rp.z - H * 2.6))); L.copy(G.localToWorld(new THREE.Vector3(rp.x, H * .8, rp.z))); cam.fov = mature() ? 46 : 30; }
      else { var a2 = (t - T.look) * .08; cam.position.copy(wp(.5 + Math.sin(a2) * .15, -.05, H * 6)); L.copy(wp(.5, .9, 0)); cam.fov = 46; /* v0.9.192 was H * 8 */ }
      cam.lookAt(L); cam.updateProjectionMatrix(); return cam; }
  };
})(typeof window !== 'undefined' ? window : globalThis);


/* ---- fightpad_v0953.js ---- */
/* BUBBLE HOCKEY v0.9.53 radial fight pad (phone). Full-screen: the thumb's ANGLE from the screen centre picks the move (small dead zone in the middle).
   Opponent's side (half facing him): attack high / grab / attack low. Own side: dodge high / escape / dodge low. Wedges flip with getOpSide() (v0.9.47 logic).
   Thin straight-up / straight-down slices are reserved (inactive placeholders, RPAD.res). Defend wedges are held: {a, h:1} on press, {a:'up'} on release.
   Hit feedback: navigator.vibrate + wedge flash. BubbleFightPad(getSt, getTeam, send, getOpSide) -- same API as v0.9.47. */
(function (root) {
  'use strict';
  var RPAD = root.RPAD = { dead: .09, res: 12, slice: 50 };   // dead zone (fraction of min(w,h)), reserved half-width at top/bottom (deg), wedge span (deg)
  var W6 = [ // ang = deg from "toward opponent" (0), + = up
    { a: 'hi', ang: 34, op: 1, c: '224,67,61', t: 'ATTACK\nHIGH' }, { a: 'grab', ang: 0, op: 1, c: '217,138,31', t: 'GRAB' }, { a: 'lo', ang: -34, op: 1, c: '224,67,61', t: 'ATTACK\nLOW' },
    { a: 'dh', ang: 34, op: 0, c: '47,127,224', t: 'DODGE\nHIGH' }, { a: 'esc', ang: 0, op: 0, c: '63,176,106', t: 'ESCAPE' }, { a: 'dl', ang: -34, op: 0, c: '47,127,224', t: 'DODGE\nLOW' }];
  root.BubbleFightPad = function (getSt, getTeam, send, getOpSide) {
    var el = document.createElement('canvas'); el.id = 'ftpad'; el.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:12;display:none;touch-action:none';
    document.body.appendChild(el); var cx = el.getContext('2d'), sd = 1, flash = {}, held = {}, lastHit = '', labs = { esc: 'ESCAPE', grab: 'GRAB' };
    function wedgeAt(x, y) { var w = el.clientWidth, h = el.clientHeight, dx = x - w / 2, dy = h / 2 - y; if (Math.hypot(dx, dy) < RPAD.dead * Math.min(w, h)) return null;
      var deg = Math.atan2(dy, dx) * 180 / Math.PI; if (Math.abs(Math.abs(deg) - 90) < RPAD.res) return null;   // reserved up / down slices
      var op = (dx * sd) > 0, rel = op ? (sd > 0 ? deg : 180 - deg) : (sd > 0 ? 180 - deg : deg); rel = ((rel + 540) % 360) - 180; var r = rel > 17 ? 34 : rel < -17 ? -34 : 0;
      for (var i = 0; i < 6; i++) if (W6[i].op === (op ? 1 : 0) && W6[i].ang === r) return W6[i]; return null; }
    /* v0.9.166: cache static wedges/labels on an offscreen canvas, redraw only when dirty or flashing,
       cap DPR at 1.5, throttle vibrate & duplicate non-hold taps so rapid taps never stall the phone. */
    var bgCv = document.createElement('canvas'), bgCx = bgCv.getContext('2d'), bgKey = '', dirty = true, lastVib = 0, lastHitVib = 0, lastActT = {}, lastActA = '', lastFlashOn = false;
    function buzz(pat, hit) { var nv = root.navigator; if (!nv || typeof nv.vibrate !== 'function') return; var now = performance.now();
      if (hit) { if (now - lastHitVib < 120) return; lastHitVib = now; lastVib = now; } else { if (now - lastVib < 80) return; lastVib = now; }
      try { nv.vibrate(pat); } catch (e) {} }
    function drawBase(w, h, dpr) { var pw = Math.round(w * dpr), ph = Math.round(h * dpr); bgCv.width = pw; bgCv.height = ph;
      bgCx.setTransform(dpr, 0, 0, dpr, 0, 0); bgCx.clearRect(0, 0, w, h); var X = w / 2, Y = h / 2, R = Math.hypot(w, h) / 2, dr = RPAD.dead * Math.min(w, h);
      W6.forEach(function (q) { var dir = q.op ? sd : -sd, base = dir > 0 ? 0 : 180, mid = (dir > 0 ? q.ang : -q.ang) + base, a0 = mid - 17, a1 = mid + 17;
        var al = .30 + (held[q.a] ? .25 : 0);
        var g = bgCx.createRadialGradient(X, Y, dr, X, Y, R); g.addColorStop(0, 'rgba(' + q.c + ',0)'); g.addColorStop(.45, 'rgba(' + q.c + ',' + (al * .55) + ')'); g.addColorStop(1, 'rgba(' + q.c + ',' + al + ')');
        bgCx.beginPath(); bgCx.moveTo(X, Y); for (var d = a0; d <= a1 + .01; d += 3) { var rr = d * Math.PI / 180; bgCx.lineTo(X + Math.cos(rr) * R, Y - Math.sin(rr) * R); }
        bgCx.closePath(); bgCx.fillStyle = g; bgCx.fill(); bgCx.strokeStyle = 'rgba(255,255,255,.18)'; bgCx.lineWidth = 1; bgCx.stroke();
        var lr = Math.min(w, h) * .36, mr = mid * Math.PI / 180, lx = X + Math.cos(mr) * lr * (Math.abs(Math.cos(mr)) > .5 ? 1.05 : 1), ly = Y - Math.sin(mr) * lr * 1.25;
        bgCx.fillStyle = 'rgba(255,255,255,.65)'; bgCx.font = '700 ' + Math.round(Math.min(w, h) * .045) + 'px Fredoka,sans-serif'; bgCx.textAlign = 'center'; bgCx.textBaseline = 'middle';
        bgCx.shadowColor = 'rgba(0,0,0,.6)'; bgCx.shadowBlur = 3;
        (labs[q.a] || q.t).split('\n').forEach(function (s, k, A) { bgCx.fillText(s, lx, ly + (k - (A.length - 1) / 2) * Math.min(w, h) * .05); }); bgCx.shadowBlur = 0; });
      [90, -90].forEach(function (d) { var r0 = (d - RPAD.res) * Math.PI / 180, r1 = (d + RPAD.res) * Math.PI / 180; bgCx.beginPath(); bgCx.moveTo(X, Y); bgCx.lineTo(X + Math.cos(r0) * R, Y - Math.sin(r0) * R); bgCx.lineTo(X + Math.cos(r1) * R, Y - Math.sin(r1) * R); bgCx.closePath(); bgCx.fillStyle = 'rgba(255,255,255,.04)'; bgCx.fill(); });
      bgCx.beginPath(); bgCx.arc(X, Y, dr, 0, 7); bgCx.strokeStyle = 'rgba(255,255,255,.25)'; bgCx.stroke(); }
    function draw() { var dpr = Math.min(1.5, root.devicePixelRatio || 1), w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
      var pw = Math.round(w * dpr), ph = Math.round(h * dpr), now = performance.now(), flashOn = false;
      for (var fi = 0; fi < W6.length; fi++) if (flash[W6[fi].a] && now - flash[W6[fi].a] < 220) { flashOn = true; break; }
      var hKey = (held.dh ? '1' : '0') + (held.dl ? '1' : '0') + (held.esc ? '1' : '0');
      var key = pw + 'x' + ph + '|' + sd + '|' + labs.esc + '|' + labs.grab + '|' + hKey;
      if (key !== bgKey) { bgKey = key; drawBase(w, h, dpr); dirty = true; }
      if (!dirty && !flashOn && !lastFlashOn) return;
      lastFlashOn = flashOn; dirty = false;
      if (el.width !== pw || el.height !== ph) { el.width = pw; el.height = ph; }
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, pw, ph); cx.drawImage(bgCv, 0, 0);
      if (!flashOn) return;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); var X = w / 2, Y = h / 2, R = Math.hypot(w, h) / 2;
      W6.forEach(function (q) { var ft = flash[q.a]; if (!ft || now - ft >= 220) return;
        var f = 1 - (now - ft) / 220, dir = q.op ? sd : -sd, base = dir > 0 ? 0 : 180, mid = (dir > 0 ? q.ang : -q.ang) + base, a0 = mid - 17, a1 = mid + 17;
        cx.beginPath(); cx.moveTo(X, Y); for (var d = a0; d <= a1 + .01; d += 4) { var rr = d * Math.PI / 180; cx.lineTo(X + Math.cos(rr) * R, Y - Math.sin(rr) * R); }
        cx.closePath(); cx.fillStyle = 'rgba(' + q.c + ',' + (f * .42) + ')'; cx.fill(); }); }
    var act = {};
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); var q = wedgeAt(e.clientX, e.clientY); if (!q) return; act[e.pointerId] = q; var hold = !q.op, now = performance.now();
      if (hold) { held[q.a] = 1; dirty = true; send({ t: 'fight', a: q.a, h: 1 }); }
      else { if (lastActA === q.a && now - (lastActT[q.a] || 0) < 50) return; lastActA = q.a; lastActT[q.a] = now; send({ t: 'fight', a: q.a }); }
      flash[q.a] = now; dirty = true; buzz(12, false); });
    function up(e) { var q = act[e.pointerId]; delete act[e.pointerId]; if (q && !q.op) { delete held[q.a]; dirty = true; send({ t: 'fight', a: 'up' }); } }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    (function tick() { var st = getSt(), F = st && st.ft, tm = getTeam(), B = root.Bubble, mine = F && B && (B.TR[F.a].t === tm || B.TR[F.b].t === tm), on = !!(mine && F.ph !== 'end');
      if (on) { if (el.style.display !== 'block') { el.style.display = 'block'; dirty = true; }
        var s = B.TR[F.a].t === tm ? 0 : 1, me = s ? F.b : F.a, op = s ? F.a : F.b; labs.esc = F.gr === op ? 'PULL\nAWAY' : 'ESCAPE'; labs.grab = F.gr === me ? 'PUNCH' : 'GRAB';
        if (getOpSide) { var o = getOpSide(s); if (o && o !== sd) { sd = o; dirty = true; } }
        var hk = (F.res || '') + ':' + (F.rs != null ? F.rs : '') + ':' + (F.rn || 0); if (hk !== lastHit && F.res && /^hit|graze/.test(F.res)) { lastHit = hk; var mineHit = F.rs === s; flash[mineHit ? 'hi' : 'esc'] = performance.now(); dirty = true; buzz(mineHit ? [30, 20, 30] : 60, true); } else lastHit = hk;
        draw(); }
      else if (el.style.display !== 'none') { el.style.display = 'none'; act = {}; held = {}; lastActA = ''; }
      requestAnimationFrame(tick); })();
    el.RPAD = RPAD; el.wedgeAt = wedgeAt; root.BH_PAD = { setSide: function (v) { getOpSide = function () { return v; }; }, wedgeAt: wedgeAt };
    return el; };
})(window);


/* ---- scanin_v09124.js ---- */
/* Bubble Hockey v0.9.124 - TV scan-in + phone menu (v0.9.123 scan-in kept).
   4) The big-QR menu gains "Play on this phone" (pad.html?cpu=1 = the old "Play the computer" local match)
      and "Invite a friend" (the existing Invite panel). On a phone-sized screen the menu also shows
      without ?tv=1, so every route lands on the same menu. pad.html?cpu=1 auto-starts the local match.
   v0.9.123 - TV scan-in fix (loads after the game scripts).
   1) ?tv=1: the how-to carousel (#ztpSetup) is hidden and a big "Scan to play" join QR is shown
      on the rink until a phone joins.
   2) Any TV: when a phone joins (or the lobby starts), the carousel is removed so the TV shows
      the lobby / rink.
   3) The TV join QR (#join, also cloned by the carousel's "Invite / code" sheet) points at
      pad.html?table=CODE&g=hockey, which opens the phone's TV-join flow (?room=CODE did not).
   Performance: one 300 ms timer that only reads a few DOM flags; QR redrawn only when the code changes. */
(function () {
  if (/pad/.test(location.pathname)) {                 // phone page: ?cpu=1 = start the local match vs the computer
    if (new URLSearchParams(location.search).get('cpu') !== '1') return;
    var tries = 0, iv = setInterval(function () {
      tries++;
      var v = document.getElementById('vsai');
      if (v) { clearInterval(iv); v.click(); if (window.ZTP985 && ZTP985.teardown) { try { ZTP985.teardown(); } catch (e) {} } }
      else if (tries > 100) clearInterval(iv);
    }, 100);
    return;
  }
  var _fbP = window.BHFALLBACK_PAGES || {};
  var Q = new URLSearchParams(location.search), TV = Q.get('tv') === '1' || (!!_fbP.defaultScreen && !Q.get('adopt')) || Math.min(screen.width, screen.height) < 600;   // 124: phones get the same menu; fallback screen defaults to TV
  var lastUrl = '', panel = null, dismissed = false, userHid = false, inviteWas = false;
  var leftDemo171 = false;   // v0.9.171: leave the idle demo state only once, right after lobby Play
  function host() { return (window.Kit && Kit.lastHost) || (window.BHT && BHT.host) || null; }
  function joinUrl(code) {
    var u = location.href.replace(/[^/]*([?#].*)?$/, '') + (_fbP.phone || 'pad.html') + '?table=' + code + '&g=hockey';
    if (Q.get('local') === '1') u += '&local=1';
    return u;
  }
  function svg(u) { try { return Kit.qrSvg ? Kit.qrSvg(u) : ''; } catch (e) { return ''; } }
  function joined() {
    var ps = (window.BHT && BHT.plist) || [], h = host();
    if (!ps.length && h && h.players) ps = h.players;
    return ps.filter(function (p) { return p && !p.mir; }).length > 0 || !!(window.LOB && LOB.started);
  }
  function dropCarousel() {
    var box = document.getElementById('ztpSetup');
    if (!box) return;
    if (window.ZTP985 && ZTP985.teardown) { try { ZTP985.teardown(); } catch (e) {} }
    box = document.getElementById('ztpSetup'); if (box && box.parentNode) box.parentNode.removeChild(box);
    document.body.classList.remove('ztp-setup');
  }
  function fixCornerQr(h) {
    var j = document.getElementById('join'); if (!j || !h || h.status !== 'online' || !h.code) return;
    var u = joinUrl(h.code); if (u === lastUrl && j.getAttribute('data-s123') === u) return;
    lastUrl = u;
    j.innerHTML = '<div class="kqr">' + svg(u) + '</div><div class="kcode">' + h.code + '</div>';
    j.setAttribute('data-s123', u);
  }
  function css() {
    if (document.getElementById('s123css')) return;
    var s = document.createElement('style'); s.id = 's123css';
    s.textContent = '#s123tv{position:fixed;inset:0;z-index:11000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.2vh;background:rgba(3,3,4,.82);color:#f3dc95;font-family:Georgia,"Times New Roman",serif;text-align:center}' +
      '#s123tv h1{margin:0;font-weight:400;letter-spacing:.3em;font-size:clamp(22px,4.6vh,48px);text-transform:uppercase}' +
      '#s123tv .q{background:#fff;padding:1.6vh;border-radius:2vh;width:min(46vh,60vw);box-shadow:0 2vh 6vh #000}' +
      '#s123tv .q svg{display:block;width:100%;height:auto}' +
      '#s123tv .c{font-size:clamp(26px,6vh,64px);letter-spacing:.35em;color:#fff;font-weight:700}' +
      '#s123tv p{margin:0;font-size:clamp(14px,2.4vh,24px);color:#d8c48a;letter-spacing:.06em}' +
      '#s123tv .w{display:flex;flex-wrap:wrap;justify-content:center;gap:1vh 1.2vw;margin-top:.6vh}' +
      '#zinv{z-index:11500!important}' +
      '#s123tv button{font:400 clamp(13px,2vh,20px) Georgia,serif;letter-spacing:.08em;border:1px solid rgba(226,184,74,.5);background:transparent;color:#e2b84a;border-radius:999px;padding:.6em 1.2em;cursor:pointer}' +
      'body.s123-tv #ztpSetup{display:none!important}' +
      'body.bh171lobbyplayed #s123tv{display:none!important}';   // v0.9.171 menu overlap fix
    document.head.appendChild(s);
  }
  function showPanel(h) {
    if (!panel) {
      panel = document.createElement('div'); panel.id = 's123tv';
      panel.innerHTML = '<h1>Bubble Hockey</h1><div class="q"></div><div class="c"></div><p>Scan with your phone camera to join, then press Start on your phone</p>' +
        '<div class="w"><button type="button" data-a="phone">\uD83D\uDCF1 Play on this phone</button><button type="button" data-a="invite">\uD83D\uDD17 Invite a friend</button></div>' +
        '<div class="w"><button type="button" data-a="watch">&#9654; Watch AI vs AI</button><button type="button" data-a="rink">Show the rink</button></div>';
      panel.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.a === 'phone') { location.href = (_fbP.phone || 'pad.html') + '?cpu=1' + (Q.get('local') === '1' ? '&local=1' : ''); return; }
        if (b.dataset.a === 'invite') { hidePanel(); inviteWas = true; var ib = document.getElementById('zinvB'); if (ib) ib.click(); return; }
        userHid = true; hidePanel();
        if (b.dataset.a === 'watch') { var w = document.getElementById('watchBtn'); if (window.BHT && BHT.startWatch) BHT.startWatch(); else if (w) w.click(); }
      });
      document.body.appendChild(panel);
    }
    panel.style.display = 'flex';
    if (h && h.status === 'online' && h.code && panel.getAttribute('data-code') !== h.code + '|' + lastUrl) {
      panel.querySelector('.q').innerHTML = svg(joinUrl(h.code));
      panel.querySelector('.c').textContent = h.code;
      panel.setAttribute('data-code', h.code + '|' + lastUrl);
    } else if (!h || h.status !== 'online') {
      panel.querySelector('.c').textContent = 'connecting\u2026';
    }
  }
  function hidePanel() { if (panel) panel.style.display = 'none'; }
  css();
  if (TV) document.body.classList.add('s123-tv');
  setInterval(function () {
    var h = host();
    fixCornerQr(h);
    var j = joined();
    if (j && !dismissed) { dropCarousel(); dismissed = true; }
    if (TV) {
      dropCarousel();
      var zi = document.getElementById('zinv'), invOpen = !!(zi && zi.classList.contains('on'));
      if (inviteWas && !invOpen) inviteWas = false;          // invite closed: menu comes back
      // v0.9.171 menu overlap fix: once the newer lobby's Play (or Play the computer) has been pressed,
      // the old full-screen QR join card must stay hidden, otherwise it reappears over the rink (it is see-through,
      // so Goalie Practice, the clock and the older Watch AI vs AI show through). Pages that skip the lobby
      // (?menu=0, ?intro=0) never create Bubble.MENU141, so they keep the old QR scan-in behaviour.
      var M171 = window.Bubble && window.Bubble.MENU141;
      var lobbyPlayed171 = !!(M171 && M171.played141);
      if (document.body) document.body.classList.toggle('bh171lobbyplayed', lobbyPlayed171);
      if (lobbyPlayed171 && !leftDemo171 && window.BHT && BHT.leaveDemo171 && (BHT.demo || BHT.attract) && !BHT.watch) { leftDemo171 = true; try { BHT.leaveDemo171(); } catch (e171) {} }
      if (lobbyPlayed171 || j || userHid || invOpen || inviteWas) hidePanel(); else showPanel(h);
    }
  }, 300);
})();


/* ---- bh141_v09141_b7.js ---- */
/* v0.9.141 b5 UNIFIED TEAM-MENU LOBBY + CAMERA DIVE + DISPLAY/CONTROLLER SWITCH.
   - Single menu & lobby for both TV and Phone (no old black .zlob screen, no stuck "Connecting to the host...").
   - Team cards (Wolves / Foxes + coming soon) in center; side player list grouped by team with character overlay, founder badge, and live transport/ping.
   - Regular options right on the menu: Play, Invite a friend, Play the computer (always local on phone, never waits for TV), TV QR (tap to enlarge), Settings.
   - "This is a" bubbly Display/Monitor <-> Controller/Phone morph switch.
   - Scan-in loads player + founder identity onto the TV lobby and triggers Play & the dive (with quick 2.5s window + Wait button, or ?holdlobby=1).
   - Players trickle onto the ice during the dive; faceoff & clock wait until the camera reaches the ice; smooth TV dive ending. */
(function (root) {
  'use strict';
  var D = root.document, B = root.Bubble, T = root.THREE, R3 = root.Bubble3D;
  if (!B || B._bh141) return;
  B._bh141 = 1;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function qs(k) { var m = new RegExp('[?&]' + k + '=([^&]+)').exec(Q); return m ? decodeURIComponent(m[1]) : ''; }
  var F = B.F141 = B.F141 || {};
  var DEF = { menudim: .55, menuorbit: .12, menudive: 2.6, menulight: 1.2 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var LG = B.log141 = { version: 'b7' };
  var isPad = /pad/.test(location.pathname);
  var hasRoom = /[?&](table|room)=/.test(Q);
  var skip = /[?&]menu=0/.test(Q) || (/[?&]intro=0/.test(Q) && !/[?&]menusolo=1/.test(Q)) || /practice/.test(location.pathname);
  if (skip) { LG.skipped = 1; return; }

  var M = B.MENU141 = {
    state: 'menu', sel: 0, t: 0, dive: 0, orbitA: 0.6,
    sim: null, view: null, players: [], localMode: false,
    autoTimer: null, autoPaused: /[?&]holdlobby=1/.test(Q)
  };
  try { var sv = localStorage.getItem('bh141-team'); if (sv === '1') M.sel = 1; } catch (e) {}

  // ---------- sim capture + hold during menu & dive ----------
  var S = B.Sim.prototype, oStep = S.step;
  S.step = function (dt) {
    M.sim = this;
    if (M.state === 'menu' || M.state === 'blip' || M.state === 'dive' || M.state === 'hold' || holdAfter()) return;
    return oStep.apply(this, arguments);
  };

  // ---------- teams & identity ----------
  var TEAMS = [
    { id: 'wolves', name: 'Wolves', sub: 'Aggressive', col: '#e0344a', glow: '#ff5a6e', side: 0 },
    { id: 'foxes', name: 'Foxes', sub: 'Precision', col: '#2f7fe0', glow: '#4aa3ff', side: 1 }
  ];
  function logo(kind, col) {
    if (kind === 'wolves') return '<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M20 78 L24 40 L14 18 L36 30 L50 22 L64 30 L86 18 L76 40 L80 78 Q50 92 20 78 Z" fill="none" stroke="' + col + '" stroke-width="4" stroke-linejoin="round"/><path d="M36 52 l8 4 M64 52 l-8 4" stroke="' + col + '" stroke-width="4" stroke-linecap="round"/><path d="M44 68 Q50 74 56 68 L50 64 Z" fill="' + col + '"/><path d="M50 72 v8" stroke="' + col + '" stroke-width="3"/></svg>';
    return '<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M18 70 L22 30 L12 12 L38 28 L62 28 L88 12 L78 30 L82 70 Q50 94 18 70 Z" fill="none" stroke="' + col + '" stroke-width="4" stroke-linejoin="round"/><circle cx="38" cy="50" r="3.5" fill="' + col + '"/><circle cx="62" cy="50" r="3.5" fill="' + col + '"/><path d="M44 66 Q50 72 56 66 L50 62 Z" fill="' + col + '"/><path d="M30 62 Q40 70 50 64 Q60 70 70 62" stroke="' + col + '" stroke-width="2.5" fill="none"/></svg>';
  }
  function miniCharSvg(team, accent) {
    var j = team === 1 ? '#2f7fe0' : '#e0344a';
    var hi = team === 1 ? '#7ec0ff' : '#ff8a98';
    return '<svg viewBox="0 0 44 44" width="32" height="32">' +
      '<circle cx="22" cy="22" r="20" fill="#0d1428" stroke="' + (accent || hi) + '" stroke-width="2.5"/>' +
      '<path d="M11 37 Q22 28 33 37" fill="' + j + '"/>' +
      '<rect x="13" y="25" width="18" height="12" rx="6" fill="' + j + '" stroke="' + hi + '" stroke-width="1.2"/>' +
      '<circle cx="22" cy="16" r="7" fill="#f3d2b3"/>' +
      '<path d="M14.5 15 Q22 6 29.5 15 Z" fill="' + j + '"/>' +
      '<circle cx="19.5" cy="16.5" r="1.1" fill="#111"/><circle cx="24.5" cy="16.5" r="1.1" fill="#111"/>' +
      '<line x1="31" y1="24" x2="38" y2="38" stroke="#d8a267" stroke-width="2.4" stroke-linecap="round"/>' +
      '</svg>';
  }
  function deviceSvg(mode) {
    if (mode === 'tv') {
      // Bubbly TV / Monitor
      return '<svg class="devsvg" viewBox="0 0 96 76" width="64" height="52">' +
        '<defs><linearGradient id="tvg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#9ef8ff"/><stop offset="100%" stop-color="#2299dd"/></linearGradient></defs>' +
        '<rect x="8" y="8" width="80" height="50" rx="14" fill="url(#tvg)" stroke="#e6fcff" stroke-width="4"/>' +
        '<rect x="16" y="16" width="64" height="34" rx="8" fill="#0c1b36"/>' +
        '<ellipse cx="32" cy="24" rx="10" ry="3.5" fill="#ffffff44" transform="rotate(-12 32 24)"/>' +
        '<path d="M36 62 L60 62" stroke="#d8fdff" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M48 58 L48 62" stroke="#d8fdff" stroke-width="6" stroke-linecap="round"/>' +
        '</svg>';
    }
    // Bubbly Phone / Controller
    return '<svg class="devsvg" viewBox="0 0 76 96" width="46" height="56">' +
      '<defs><linearGradient id="phg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#a8ffda"/><stop offset="100%" stop-color="#19b885"/></linearGradient></defs>' +
      '<rect x="14" y="6" width="48" height="84" rx="16" fill="url(#phg)" stroke="#e8fff5" stroke-width="4"/>' +
      '<rect x="21" y="16" width="34" height="60" rx="8" fill="#0c1b36"/>' +
      '<circle cx="38" cy="82" r="3.2" fill="#e8fff5"/>' +
      '<ellipse cx="32" cy="25" rx="7" ry="3" fill="#ffffff44" transform="rotate(-18 32 25)"/>' +
      '</svg>';
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function myName() {
    var qn0 = qs('name'); if (qn0) return qn0.slice(0, 14);
    try {
      if (root.Acct && root.Acct.name) return String(root.Acct.name).slice(0, 14);
      var n = localStorage.getItem('ztp-mini-name');
      if (n) return n.slice(0, 14);
    } catch (e) {}
    return isPad ? 'Player' : 'TV Host';
  }
  function myFounder() {
    if (/[?&]founder=1/.test(Q)) return 'Founder';
    try {
      if (root.Acct && (root.Acct.founder || root.Acct.tier === 'founder')) return root.Acct.founderTitle || 'Founder';
      var f = localStorage.getItem('ztp-founder');
      if (f && f !== '0') return f === '1' ? 'Founder' : f.slice(0, 18);
    } catch (e) {}
    return '';
  }
  function myCid() {
    return (root.LSNet && root.LSNet.stableClientId) ? root.LSNet.stableClientId() : (localStorage.getItem('ztp-bh-cid') || 'local');
  }

  // ---------- CSS ----------
  var css = D.createElement('style');
  css.textContent = [
    '#m141{position:fixed;inset:0;z-index:12500;pointer-events:none;font-family:Fredoka,system-ui,sans-serif;color:#fff;transition:opacity .35s,transform .35s}',
    'body.m141on .zlob,body.m141on #ztpSetup,body.m141on #gprac,body.m141on #watchBtn,body.m141on #join,body.m141on #sc,body.m141on #sc2,body.m141on #bhMusic,body.m141on #bhMusicGear,body.m141on #bhReplayChip,body.m141on #buzz129,body.m141on #bhThumbChip,body.m141on #zinvB,body.m141on #ztpChip,body.m141on #fbBtn,body.m141on #ztpFbB,body.m141on #kjoin,body.m141on #bhLiveStats,body.m141on #bhScore,body.m141on #tv130,body.m141on #big,body.m141on #score,body.m141on #gstrip,body.m141on #ztppb,body.m141on #bhCam,body.m141on #mycol,body.m141on .b3rep,body.m141on .ht-l,body.m141on #mlMark,body.m141on #s123tv,body.m141on #s123tv *,body.m141on #rot>div:not(#m141):not(#bh150dev):not(#bh150devChip),body.m141on #htBtn{visibility:hidden!important;pointer-events:none!important}',
    '#m141.blip{opacity:0;transform:scale(1.06)}',
    '#m141 .hit{pointer-events:auto}',
    '#m141arc{position:absolute;left:50%;top:2vh;transform:translateX(-50%);width:76vw;height:33vh}',
    '#m141arc .card{position:absolute;left:50%;top:50%;width:16.5vh;height:22vh;margin-left:-8.25vh;margin-top:-11vh;border-radius:2vh;background:#0b1020ee;border:.45vh solid #ffffff33;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:transform .35s,opacity .35s,box-shadow .35s;cursor:pointer;box-sizing:border-box}',
    '#m141arc .card .lg{width:9.5vh;height:9.5vh}',
    '#m141arc .card b{font-size:2.5vh;margin-top:.5vh}#m141arc .card small{font-size:1.65vh;opacity:.85}',
    '#m141arc .card.lock{background:#07090fcc;border-color:#ffffff24;cursor:default;filter:grayscale(.55)}',
    '#m141arc .card.lock .sil{width:8.5vh;height:8.5vh;border-radius:50%;background:#1a1f2e;opacity:.9}',
    '#m141arc .card.lock small{opacity:.6}',
    '#m141play{position:absolute;left:50%;top:79%;transform:translate(-50%,-50%);font:800 6.2vh Fredoka,sans-serif;padding:1.1vh 6.5vw;border-radius:5vh;border:.48vh solid #fff;background:#10162ad8;color:#fff;cursor:pointer;transition:box-shadow .3s,border-color .3s,transform .15s}',
    '#m141play:active{transform:translate(-50%,-50%) scale(.96)}',
    '#m141actions{position:absolute;left:50%;top:90.5%;transform:translate(-50%,-50%);display:flex;gap:1.4vh;align-items:center;justify-content:center;flex-wrap:wrap;max-width:60vw}',
    '#m141actions button{font:700 2vh Fredoka,sans-serif;padding:.9vh 1.8vh;border-radius:2.4vh;border:.28vh solid #ffffff44;background:#0d152ad8;color:#fff;cursor:pointer;white-space:nowrap;transition:background .2s,border-color .2s}',
    '#m141actions button:hover{background:#1b284d;border-color:#ffffff88}',
    '#m141actions button.cpu{border-color:#4ade80aa;color:#bbf7d0}',
    '#m141actions button.inv{border-color:#60a5faaa;color:#dbeafe}',
    // Side Lobby Player List
    '#m141lob{position:absolute;left:1.5vw;top:10.5vh;width:min(280px,24vw);max-height:56vh;overflow-y:auto;background:rgba(9,13,28,.86);border:2px solid #ffffff28;border-radius:16px;padding:10px 12px;box-sizing:border-box;backdrop-filter:blur(6px)}',
    '#m141lob .lhdr{display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:700;opacity:.85;margin-bottom:6px;letter-spacing:.03em}',
    '#m141lob .lbadge{font-size:11px;padding:2px 7px;border-radius:99px;background:#1e293b;color:#93c5fd}',
    '#m141lob .lbadge.ok{background:#14532d;color:#86efac}',
    '#m141lob .tgrp{margin-top:6px}',
    '#m141lob .tname{font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px;display:flex;align-items:center;gap:6px}',
    '#m141lob .tname.red{color:#ff6b7c}#m141lob .tname.blue{color:#60a5fa}',
    '#m141lob .prow{display:flex;align-items:center;gap:8px;background:#ffffff10;border-radius:10px;padding:5px 7px;margin-bottom:5px;border:1px solid #ffffff16}',
    '#m141lob .pinfo{flex:1;min-width:0;text-align:left}',
    '#m141lob .pname{font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#m141lob .pmeta{font-size:11px;opacity:.75;display:flex;gap:5px;align-items:center;flex-wrap:wrap}',
    '#m141lob .fchip{background:linear-gradient(#ffe27a,#f2b820);color:#3a2a00;font-weight:800;font-size:10px;padding:1px 6px;border-radius:99px}',
    '#m141lob .empty{font-size:12px;opacity:.55;padding:3px 4px}',
    '#m141auto{display:none;margin-top:6px;padding:6px 8px;border-radius:10px;background:#14532dcc;border:1px solid #4ade8088;font-size:12px;align-items:center;justify-content:space-between;gap:6px}',
    '#m141auto button{font:700 11px Fredoka,sans-serif;padding:3px 8px;border-radius:8px;border:1px solid #fff6;background:#0f172a;color:#fff;cursor:pointer}',
    // Profile founder badge bottom-left
    '#m141prof{position:absolute;left:1.5vw;bottom:2vh;width:20vh;text-align:center;cursor:pointer}',
    '#m141prof .av{width:14vh;height:18vh;margin:0 auto;transition:transform .2s}',
    '#m141prof .rib{position:relative;margin-top:-1.2vh;background:linear-gradient(#ffe27a,#f2b820);color:#3a2a00;font-weight:800;font-size:1.9vh;padding:.7vh .6vw;border-radius:.6vh;box-shadow:0 .4vh 1vh #0008}',
    // QR top-right (TV)
    '#m141qr{position:absolute;right:1.5vw;top:1.5vh;width:13.5vh;pointer-events:auto;cursor:pointer;transition:all .25s;background:#fff;border-radius:1.2vh;padding:.7vh;box-sizing:border-box;color:#111;text-align:center}',
    '#m141qr canvas,#m141qr img{width:100%!important;height:auto!important;display:block}',
    '#m141qr .qcap{font-size:1.3vh;font-weight:700;color:#1e293b;margin-top:.4vh;line-height:1.15}',
    '#m141qr.big{position:fixed!important;left:50%!important;top:50%!important;right:auto!important;bottom:auto!important;transform:translate(-50%,-50%);width:min(78vw,78vh)!important;z-index:20;box-shadow:0 0 0 100vmax #000b}',
    // Display / Controller morph switch (bottom-right)
    '#m141dev{position:absolute;right:1.8vw;bottom:2.2vh;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 14px;border-radius:22px;background:rgba(12,20,42,.88);border:2.5px solid #7dd3fc88;cursor:pointer;box-shadow:0 0 24px #38bdf844;transition:transform .28s cubic-bezier(.34,1.56,.64,1),border-color .25s,box-shadow .25s;user-select:none}',
    '#m141dev:hover{transform:scale(1.05);border-color:#bae6fd}',
    '#m141dev.morph{transform:scale(.82) rotate(-10deg)}',
    '#m141dev .dtop{font-size:12px;font-weight:700;opacity:.85;letter-spacing:.03em;color:#bae6fd}',
    '#m141dev .dico{display:flex;align-items:center;justify-content:center;min-height:56px;transition:transform .28s ease}',
    '#m141dev .dlbl{font-size:15px;font-weight:800;color:#fff;letter-spacing:.02em}',
    '#m141dev .dsub{font-size:10px;opacity:.7;color:#94a3b8}',
    // Settings gear top-left
    '#m141set{position:absolute;left:1.5vw;top:1.5vh;width:6.6vh;height:6.6vh;border-radius:50%;background:#10162acc;border:.32vh solid #ffffff55;color:#fff;font-size:3.3vh;cursor:pointer}',
    '#m141panel{position:absolute;left:1.5vw;top:9.5vh;width:33vh;background:#0b1020f5;border:.3vh solid #ffffff44;border-radius:1.6vh;padding:1.5vh;display:none;font-size:1.9vh;z-index:15}',
    '#m141panel .row{margin:.8vh 0;display:flex;gap:.6vh;align-items:center;flex-wrap:wrap}',
    '#m141panel button{font:700 1.8vh Fredoka,sans-serif;padding:.6vh 1.1vh;border-radius:1vh;border:.25vh solid #ffffff55;background:#1a2340;color:#fff;cursor:pointer}',
    '#m141panel button.on{background:#ffd24a;color:#111}',
    // Portrait phone layout
    '@media (orientation:portrait){',
    '#m141arc{top:1vh;width:100vw;height:31vh}',
    '#m141arc .card{width:42vw;height:28vh;margin-left:-21vw;margin-top:-14vh}',
    '#m141arc .card .lg{width:20vw;height:20vw}',
    '#m141lob{left:3vw;top:33vh;width:94vw;max-height:24vh}',
    '#m141play{top:67%;font-size:5.2vh}',
    '#m141actions{top:77.5%;max-width:94vw}',
    '#m141prof{left:2.5vw;bottom:1.5vh;width:28vw}#m141prof .av{width:18vw;height:22vw}',
    '#m141dev{right:2.5vw;bottom:1.5vh;padding:7px 11px}',
    '#m141qr{right:3vw;top:1.5vh;width:18vw}',
    '}',
    // v0.9.169: phone-sized portrait screens get a clearly bigger Display / Controller switch plus a callout pointing at it.
    // The switch grows sideways (not upward) so it stays below the Play / Invite / Play the computer buttons.
    '#m141hint{display:none}',
    '@media (orientation:portrait) and (max-width:600px), (orientation:portrait) and (min-width:601px){',
    '#m141dev{right:2vw;bottom:1vh;display:grid;grid-template-columns:auto auto;grid-template-rows:auto auto auto;align-items:center;column-gap:8px;row-gap:1px;padding:8px 10px;border-width:3px;border-color:#7dd3fc;box-shadow:0 0 0 4px #38bdf833,0 0 30px #38bdf8aa;z-index:6}',
    '#m141dev .dtop{font-size:14px}',
    '#m141dev .dico{min-height:0}',
    '#m141dev .dico svg{width:64px;height:52px}',
    '#m141dev .dlbl{font-size:21px}',
    '#m141dev .dsub{font-size:12px;opacity:.9}',
    '#m141dev .dico{grid-column:1;grid-row:1/span 3}#m141dev .dtop,#m141dev .dlbl,#m141dev .dsub{grid-column:2;text-align:center}',
    '#m141.m141tv #m141hint{position:absolute;right:2vw;left:auto;bottom:calc(1vh + 104px);display:flex;flex-direction:column;align-items:center;gap:1px;width:23vw;box-sizing:border-box;padding:5px 3px;border-radius:12px;background:rgba(12,20,42,.92);border:2px solid #7dd3fc;color:#fff;font:800 12px/1.2 Fredoka,sans-serif;text-align:center;box-shadow:0 0 18px #38bdf866;pointer-events:none;z-index:6;animation:m141hintbob 1.4s ease-in-out infinite}',
    '#m141hint .harr{position:absolute;left:50%;right:auto;top:auto;bottom:-18px;width:4px;height:15px;margin-left:-2px;margin-top:0;background:#7dd3fc;border-radius:2px}',
    '#m141hint .harr:after{content:"";position:absolute;left:50%;right:auto;top:auto;bottom:-2px;width:10px;height:10px;border-top:0;border-bottom:4px solid #7dd3fc;border-right:4px solid #7dd3fc;transform:translateX(-50%) rotate(45deg);border-radius:2px}',
    '@keyframes m141hintbob{0%,100%{transform:translateY(0)}50%{transform:translateY(4px)}}',
    // v0.9.176: a portrait phone whose browser lays the page out wider than 600 CSS px (for example a desktop-site view at 980 px)
    // gets the same bigger Display / Controller switch, scaled up with the layout width so it looks as large on the phone as it does at 412 px.
    // Sizes are the 412 px values written in vw (1 px at 412 px = 0.2427vw). Landscape screens are not affected.
    '@media (orientation:portrait) and (min-width:601px){',
    '#m141dev{column-gap:1.94vw;row-gap:0.24vw;padding:1.94vw 2.43vw;border-width:0.73vw;border-radius:5.34vw;box-shadow:0 0 0 0.97vw #38bdf833,0 0 7.28vw #38bdf8aa}',
    '#m141dev .dtop{font-size:3.4vw}',
    '#m141dev .dico svg{width:15.53vw;height:12.62vw}',
    '#m141dev .dlbl{font-size:5.1vw}',
    '#m141dev .dsub{font-size:2.91vw}',
    '#m141.m141tv #m141hint{bottom:calc(1vh + 25.24vw);gap:0.24vw;padding:1.21vw 0.73vw;border-radius:2.91vw;border-width:0.49vw;font-size:2.91vw}',
    '#m141hint .harr{bottom:-4.37vw;width:0.97vw;height:3.64vw;margin-left:-0.49vw}',
    '#m141hint .harr:after{bottom:-0.49vw;width:2.43vw;height:2.43vw;border-bottom-width:0.97vw;border-right-width:0.97vw}',
    '}',
  ].join('\n');
  D.head.appendChild(css);

  var devMode = isPad ? 'phone' : 'tv';
  var root_ = D.createElement('div'); root_.id = 'm141';
  if (!isPad) root_.className = 'm141tv';
  root_.innerHTML =
    '<div id="m141arc" class="hit"></div>' +
    '<div id="m141lob" class="hit">' +
      '<div class="lhdr"><span>Lobby</span><span id="m141lbadge" class="lbadge">' + (isPad ? (hasRoom ? 'Connecting…' : 'Solo Ready') : 'Room Ready') + '</span></div>' +
      '<div id="m141llist"></div>' +
      '<div id="m141auto"><span id="m141autotxt">Starting…</span><button id="m141wait">Wait</button></div>' +
    '</div>' +
    '<button id="m141play" class="hit">Play</button>' +
    '<div id="m141actions" class="hit">' +
      '<button id="m141inv" class="inv">🔗 Invite a friend</button>' +
      '<button id="m141cpu" class="cpu">🤖 Play the computer</button>' +
    '</div>' +
    '<div id="m141prof" class="hit"><div class="av"></div><div class="rib"></div></div>' +
    (isPad ? '' : '<div id="m141qr" class="hit"></div>') +
    '<div id="m141dev" class="hit" title="Switch between Display and Controller">' +
      '<div class="dtop">This is a</div>' +
      '<div class="dico" id="m141dico">' + deviceSvg(devMode) + '</div>' +
      '<div class="dlbl" id="m141dlbl">' + (isPad ? 'Controller' : 'Display') + '</div>' +
      '<div class="dsub">tap to switch</div>' +
    '</div>' +
    (isPad ? '' : '<div id="m141hint" aria-hidden="true"><span>On a phone?<br>Tap to play<br>on this phone</span><b class="harr"></b></div>') +
    '<button id="m141set" class="hit">&#9881;</button>' +
    '<div id="m141panel" class="hit"></div>';

  function mount() { if (!D.body) return setTimeout(mount, 50); D.body.appendChild(root_); build(); }

  var arc, cards = [];
  var SLOTS = [{ lock: 'yellow', col: '#b3a93a' }, { team: 0 }, { team: 1 }, { lock: 'green', col: '#3a9a62' }];

  function build() {
    arc = D.getElementById('m141arc');
    SLOTS.forEach(function (s, i) {
      var c = D.createElement('div'); c.className = 'card' + (s.lock ? ' lock' : '');
      if (s.lock) c.innerHTML = '<div class="sil" style="background:' + s.col + '55"></div><b style="opacity:.5">???</b><small>coming soon</small>';
      else {
        var t = TEAMS[s.team];
        c.innerHTML = '<div class="lg">' + logo(t.id, t.glow) + '</div><b style="color:' + t.glow + '">' + t.name + '</b><small>' + t.sub + '</small>';
        c.style.borderColor = t.col;
        c.onclick = function () { setSel(s.team); };
      }
      c._slot = i; arc.appendChild(c); cards.push(c);
    });
    layout();
    D.getElementById('m141play').onclick = function () {
      if (isPad && hasRoom && !M.localMode && root.BHP && BHP.sendLobbyStart) BHP.sendLobbyStart();
      play();
    };
    D.getElementById('m141inv').onclick = function (e) {
      e.stopPropagation();
      var _fbInv = (root.BHFALLBACK_PAGES && root.BHFALLBACK_PAGES.phone) || 'pad.html';
      var code = (root.BHT && BHT.host && BHT.host.code) || (root.BHP && BHP.room) || (root.BHP && BHP.pad && BHP.pad.room) || (root.BHP && BHP.host && BHP.host.code) || (root.BHFALLBACK && BHFALLBACK.hostCode) || qs('table') || qs('room') || '';
      var _invExtra = (/[?&]local=1(?:&|$)/.test(Q) ? '&local=1' : '');
      var url = location.href.replace(/[^/]*([?#].*)?$/, '') + _fbInv + (code ? '?table=' + code + '&g=hockey' + _invExtra : (_invExtra ? '?' + _invExtra.slice(1) : ''));
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).catch(function () {});
      }
      var btn = D.getElementById('m141inv');
      var orig = btn.textContent;
      btn.textContent = code ? '✅ Link copied (' + code + ')' : '✅ Link copied';
      setTimeout(function () { btn.textContent = orig; }, 1800);
      var z = D.getElementById('zinvB'); if (z) z.click();
      LG.inviteClicks = (LG.inviteClicks || 0) + 1;
    };
    D.getElementById('m141cpu').onclick = function (e) {
      e.stopPropagation();
      LG.playCpuClicks = (LG.playCpuClicks || 0) + 1;
      // b7 fix: if this phone is joined to a TV, keep the connection and start the shared TV game vs computer!
      if (isPad && hasRoom && !M.localMode && root.BHP && BHP.room && BHP.sendLobbyStart) {
        LG.playCpuSharedTv = (LG.playCpuSharedTv || 0) + 1;
        BHP.sendLobbyStart('cpu', M.sel);
        play();
        return;
      }
      M.localMode = true;
      if (isPad && root.BHP && BHP.playComputer) {
        BHP.playComputer(M.sel);
      }
      play();
    };
    D.getElementById('m141wait').onclick = function (e) {
      e.stopPropagation();
      M.autoPaused = true;
      if (M.autoTimer) { clearInterval(M.autoTimer); M.autoTimer = null; }
      var ab = D.getElementById('m141auto'); if (ab) ab.style.display = 'none';
    };

    // Display / Controller morph switch
    var devBtn = D.getElementById('m141dev');
    devBtn.onclick = function () {
      var next = devMode === 'tv' ? 'phone' : 'tv';
      devMode = next;
      devBtn.classList.add('morph');
      setTimeout(function () {
        D.getElementById('m141dico').innerHTML = deviceSvg(next);
        D.getElementById('m141dlbl').textContent = next === 'tv' ? 'Display' : 'Controller';
        devBtn.classList.remove('morph');
      }, 150);
      LG.devSwitch = next;
      setTimeout(function () {
        var _fbSwP = (root.BHFALLBACK_PAGES && root.BHFALLBACK_PAGES.phone) || 'pad.html';
        var _fbSwS = (root.BHFALLBACK_PAGES && root.BHFALLBACK_PAGES.screen) || 'index.html';
        var extra = (/[?&]local=1(?:&|$)/.test(Q) ? '&local=1' : '');
        var code = (root.BHT && BHT.host && BHT.host.code) || (root.BHP && BHP.pad && BHP.pad.room) || (root.BHP && BHP.host && BHP.host.code) || (root.BHFALLBACK && BHFALLBACK.hostCode) || qs('table') || qs('room') || '';
        if (next === 'phone') {
          /* v0.9.172: switching this device from Display to Controller means "play on this phone".
             Do not carry this screen's own room code: the screen page is being left, so that room has no host,
             and pad.html?room=CODE would sit in controller mode (Connecting..., dark touch surface, no rink).
             Open the solo phone game instead. Joining a TV as a controller still happens by scanning its QR. */
          location.href = _fbSwP + (extra ? '?' + extra.slice(1) : '');
        } else {
          location.href = _fbSwS + '?tv=1' + (code ? '&table=' + code : '') + extra;
        }
      }, 420);
    };

    buildProfile();
    buildSettings();

    // Swipe / arrows
    var x0 = null;
    arc.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
    arc.addEventListener('pointerup', function (e) { if (x0 == null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) setSel(dx < 0 ? 1 : 0); });
    root.addEventListener('keydown', function (e) { if (M.state !== 'menu') return; if (e.key === 'ArrowLeft') setSel(0); if (e.key === 'ArrowRight') setSel(1); if (e.key === 'Enter') play(); });

    // QR clone on TV
    if (!isPad) {
      var q = D.getElementById('join'), box = D.getElementById('m141qr');
      if (q && box) {
        var cl = q.cloneNode(true); cl.id = 'm141qrc'; cl.style.position = 'static';
        box.appendChild(cl);
        var cap = D.createElement('div'); cap.className = 'qcap'; cap.textContent = 'Scan with phone';
        box.appendChild(cap);
        setInterval(syncQR, 1200); syncQR();
      }
      if (box) {
        box.onclick = function (e) { e.stopPropagation(); box.classList.toggle('big'); LG.qrTaps = (LG.qrTaps || 0) + 1; };
        D.addEventListener('pointerdown', function (e) { if (box.classList.contains('big') && !box.contains(e.target)) { box.classList.remove('big'); e.stopPropagation(); e.preventDefault(); } }, true);
      }
    }

    renderLobby([]);
    if (isPad && hasRoom && root.BHP && BHP.sendLobbyTeam) {
      var sendId = function () { if (!M.localMode && root.BHP && BHP.sendLobbyTeam) BHP.sendLobbyTeam(M.sel, myName(), myFounder()); };
      setTimeout(sendId, 200); setTimeout(sendId, 900);
    }
    LG.built = 1;
  }

  function syncQR() {
    var q = D.getElementById('join'), cl = D.getElementById('m141qrc');
    if (!q || !cl) return;
    var a = q.querySelector('canvas'), b = cl.querySelector('canvas');
    if (a && b) { b.width = a.width; b.height = a.height; b.getContext('2d').drawImage(a, 0, 0); }
    else if (q.innerHTML !== cl.innerHTML && !a) cl.innerHTML = q.innerHTML;
  }

  function portrait() { return innerHeight > innerWidth; }
  function layout() {
    var port = portrait(), sel = M.sel;
    cards.forEach(function (c) {
      var i = c._slot, team = SLOTS[i].team, isSel = team === sel, rel;
      if (SLOTS[i].lock) rel = SLOTS[i].lock === 'yellow' ? -(sel + 1) : (2 - sel);
      else rel = team - sel === 0 ? 0 : (team - sel) * 1.0;
      var ang = rel * (port ? 0 : 16);
      var tx, ty, sc, op;
      if (port) { tx = rel * 48; ty = Math.abs(rel) * 2; sc = rel === 0 ? 1 : .8; }
      else { tx = rel * 15; ty = Math.abs(rel) * 3 - (rel === 0 ? 2 : 0); sc = rel === 0 ? 1.1 : (Math.abs(rel) > 1 ? .78 : .9); }
      op = rel === 0 ? 1 : SLOTS[i].lock ? .62 : (Math.abs(rel) > 1 ? .38 : .62);
      if (SLOTS[i].lock && !port && Math.abs(rel) > 1) sc = .86;
      c.style.transform = 'translate(' + tx + (port ? 'vw' : 'vh') + ',' + ty + 'vh) rotate(' + ang + 'deg) scale(' + sc + ')';
      c.style.opacity = op; c.style.zIndex = rel === 0 ? 5 : 3 - Math.abs(rel);
      if (team != null) c.style.boxShadow = isSel ? '0 0 4vh ' + TEAMS[team].glow + ', 0 1vh 3vh #000a' : 'none';
    });
    var pb = D.getElementById('m141play');
    if (pb) { var t = TEAMS[sel]; pb.style.boxShadow = '0 0 5vh ' + t.glow; pb.style.borderColor = t.glow; }
    paintAvatar();
  }

  function setSel(t) {
    if (M.state !== 'menu') return;
    M.sel = t;
    try { localStorage.setItem('bh141-team', String(t)); } catch (e) {}
    layout();
    LG.swaps = (LG.swaps || 0) + 1;
    if (isPad && hasRoom && !M.localMode && root.BHP && BHP.sendLobbyTeam) {
      BHP.sendLobbyTeam(t, myName(), myFounder());
    }
  }
  root.addEventListener('resize', function () { if (cards.length) layout(); });

  // ---------- Lobby list rendering & API ----------
  var lastJoinCount = 0;
  function renderLobby(players, meta) {
    M.players = players || [];
    var listEl = D.getElementById('m141llist');
    var badge = D.getElementById('m141lbadge');
    if (!listEl) return;

    if (meta && meta.badge && badge) {
      badge.textContent = meta.badge;
      badge.className = 'lbadge' + (meta.ok ? ' ok' : '');
    }

    // If a founder scanned in on TV, surface their founder identity on the TV ribbon too
    if (!isPad) {
      var fp = M.players.filter(function (p) { return p && p.founder; })[0];
      if (fp) {
        var rib = D.querySelector('#m141prof .rib');
        if (rib) rib.textContent = '★ ' + fp.founder + ' · ' + fp.name;
      }
    }

    var myId = myCid();
    function groupHtml(teamIdx, title, cls) {
      var grp = M.players.filter(function (p) { return p && p.tm === teamIdx; });
      var rows = grp.length ? grp.map(function (p) {
        var isMe = p.cid && p.cid === myId;
        var tr = p.transport === 'peerjs' ? 'direct' : (p.transport === 'firebase-relay' ? 'relay' : (p.transport || ''));
        var ping = p.rttMs != null ? (p.rttMs + 'ms') : '';
        var sub = [tr, ping].filter(Boolean).join(' · ');
        return '<div class="prow" data-cid="' + esc(p.cid || p.id || '') + '">' +
          miniCharSvg(teamIdx, p.col) +
          '<div class="pinfo">' +
            '<div class="pname">' + esc(p.name || 'Player') + (isMe ? ' <small style="opacity:.7">(you)</small>' : '') + '</div>' +
            '<div class="pmeta">' +
              (p.founder ? '<span class="fchip">★ ' + esc(p.founder) + '</span>' : '') +
              (sub ? '<span>' + esc(sub) + '</span>' : '') +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('') : '<div class="empty">Computer fills open spots</div>';
      return '<div class="tgrp"><div class="tname ' + cls + '">' + title + ' (' + grp.length + ')</div>' + rows + '</div>';
    }
    listEl.innerHTML = groupHtml(0, 'Wolves', 'red') + groupHtml(1, 'Foxes', 'blue');

    /* v0.9.167: the scan-in countdown no longer starts the game by itself. The lobby waits until
       someone presses Play (TV or phone) or Play the computer. ?autostart=1 restores the v0.9.166 countdown. */
    if (/[?&]autostart=1/.test(Q) && !isPad && M.state === 'menu' && !M.autoPaused && M.players.length > 0 && M.players.length !== lastJoinCount) {
      lastJoinCount = M.players.length;
      if (M.autoTimer) clearInterval(M.autoTimer);
      var left = 2.5;
      var ab = D.getElementById('m141auto'), at = D.getElementById('m141autotxt');
      if (ab && at) { ab.style.display = 'flex'; at.textContent = 'Starting in ' + Math.ceil(left) + 's…'; }
      M.autoTimer = setInterval(function () {
        if (M.state !== 'menu' || M.autoPaused) { clearInterval(M.autoTimer); M.autoTimer = null; if (ab) ab.style.display = 'none'; return; }
        left -= 0.25;
        if (at) at.textContent = 'Starting in ' + Math.max(1, Math.ceil(left)) + 's…';
        if (left <= 0) {
          clearInterval(M.autoTimer); M.autoTimer = null;
          if (ab) ab.style.display = 'none';
          LG.scanAutoStart = 1;
          play();
        }
      }, 250);
    }
  }

  M.updateLobby = renderLobby;
  M.remoteStart = function (explicit) {
    /* v0.9.167: after a game the phone goes back to this lobby. The TV keeps reporting started:true in its
       lobby sync, so ignore that echo until this phone chooses Play, or the TV sends an explicit b5start. */
    if (M.lobbyHold167 && !explicit) { LG.heldStart167 = (LG.heldStart167 || 0) + 1; return; }
    if (explicit) M.lobbyHold167 = false;
    if (M.state === 'menu') { LG.remoteStart = 1; play(); }
  };
  M.myName = myName;
  M.myFounder = myFounder;

  // ---------- profile ----------
  function paintAvatar() {
    var av = D.querySelector('#m141prof .av'); if (!av) return;
    var j = M.sel === 0 ? '#d82b3f' : '#256bd6', h = M.sel === 0 ? '#ff6a7a' : '#6cb4ff';
    av.innerHTML = '<svg viewBox="0 0 120 160" width="100%" height="100%">' +
      '<ellipse cx="60" cy="145" rx="34" ry="8" fill="#0006"/>' +
      '<rect x="34" y="95" width="20" height="42" rx="6" fill="#182238"/><rect x="66" y="95" width="20" height="42" rx="6" fill="#182238"/>' +
      '<path d="M24 62 Q60 48 96 62 L90 105 L30 105 Z" fill="' + j + '" stroke="' + h + '" stroke-width="3"/>' +
      '<rect x="28" y="88" width="64" height="8" fill="#fff"/>' +
      '<circle cx="60" cy="36" r="20" fill="#f3d2b3"/>' +
      '<path d="M38 34 Q60 12 82 34 Z" fill="' + j + '"/>' +
      '<circle cx="52" cy="36" r="2.6" fill="#111"/><circle cx="68" cy="36" r="2.6" fill="#111"/>' +
      '<path d="M52 46 Q60 51 68 46" stroke="#7a3e28" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
      '<line x1="92" y1="70" x2="112" y2="142" stroke="#c89258" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M110 140 L118 148 L96 150 Z" fill="#222"/></svg>';
  }
  function buildProfile() {
    var rib = D.querySelector('#m141prof .rib');
    var f = myFounder();
    var nm = myName();
    rib.textContent = f ? ('★ ' + f + ' · ' + nm) : (nm || 'Player');
    paintAvatar();
    D.getElementById('m141prof').onclick = function () {
      var cur = myName();
      var nv = prompt('Your player name:', cur);
      if (nv && nv.trim()) {
        nv = nv.trim().slice(0, 14);
        try { localStorage.setItem('ztp-mini-name', nv); } catch (e) {}
        rib.textContent = f ? ('★ ' + f + ' · ' + nv) : nv;
        if (isPad && root.BHP && BHP.sendLobbyTeam) BHP.sendLobbyTeam(M.sel, nv, f);
      }
      LG.profileTaps = (LG.profileTaps || 0) + 1;
    };
  }

  // ---------- settings ----------
  function buildSettings() {
    var pan = D.getElementById('m141panel');
    pan.innerHTML =
      '<div class="row"><b>Period</b>' +
        [60, 120, 180].map(function (s) { return '<button data-plen="' + s + '">' + (s / 60) + 'm</button>'; }).join('') +
      '</div>' +
      '<div class="row"><b>Periods</b>' +
        [1, 3].map(function (n) { return '<button data-pn="' + n + '">' + n + '</button>'; }).join('') +
      '</div>' +
      '<div class="row"><button data-snd="1">Sound</button><button data-hap="1">Haptics</button></div>' +
      '<div class="row"><button data-prac="1">🥅 Goalie Practice</button></div>';
    pan.onclick = function (e) {
      var b = e.target; if (!b || b.tagName !== 'BUTTON') return;
      if (b.dataset.plen) { try { localStorage.setItem('bh141-plen', b.dataset.plen); } catch (x) {} }
      if (b.dataset.pn) { try { localStorage.setItem('bh141-pn', b.dataset.pn); } catch (x) {} }
      if (b.dataset.snd) { var s = localStorage.getItem('bh141-sound') !== '0'; try { localStorage.setItem('bh141-sound', s ? '0' : '1'); } catch (x) {} }
      if (b.dataset.hap) { var h = localStorage.getItem('bh141-hap') !== '0'; try { localStorage.setItem('bh141-hap', h ? '0' : '1'); } catch (x) {} }
      if (b.dataset.prac) { location.href = 'practice.html'; return; }
      applySettings();
    };
    D.getElementById('m141set').onclick = function () { pan.style.display = pan.style.display === 'block' ? 'none' : 'block'; };
    applySettings();
  }
  function applySettings() {
    var snd = localStorage.getItem('bh141-sound') !== '0';
    if (!snd) root.BH_MUTE = true; else if (root.BH_MUTE && M.state === 'menu') root.BH_MUTE = false;
    var hap = localStorage.getItem('bh141-hap') !== '0';
    if (B.F137 && !hap) B.F137.hapgain = 0;
    var pl = +(localStorage.getItem('bh141-plen') || 0), pn = +(localStorage.getItem('bh141-pn') || 0);
    if (B.PER) {
      if (pl && !/[?&]plen=/.test(Q)) B.PER.len = pl;
      if (pn && !/[?&]pn=/.test(Q)) B.PER.n = pn;
      var s = M.sim; if (s && (M.state === 'menu' || M.state === 'blip') && B.PER.on && pl) s.time = B.PER.len;
    }
    var pan = D.getElementById('m141panel');
    if (pan) {
      [].forEach.call(pan.querySelectorAll('button'), function (b) {
        if (b.dataset.plen) b.classList.toggle('on', +b.dataset.plen === (pl || (B.PER ? B.PER.len : 180)));
        if (b.dataset.pn) b.classList.toggle('on', +b.dataset.pn === (pn || (B.PER ? B.PER.n : 3)));
        if (b.dataset.snd) b.classList.toggle('on', snd);
        if (b.dataset.hap) b.classList.toggle('on', hap);
      });
    }
  }

  // ---------- play & dive ----------
  function hide() { root_.style.display = 'none'; }
  function play() {
    if (M.state !== 'menu') return;
    if (M.autoTimer) { clearInterval(M.autoTimer); M.autoTimer = null; }
    M.lobbyHold167 = false;
    M.state = 'blip'; M.played141 = 1; M.playAt = performance.now(); LG.play = ts();
    root_.classList.add('blip'); LG.played = (LG.played || 0) + 1;
    // TV notifies all connected phones to start simultaneously
    if (!isPad && root.BHT && BHT.broadcastStart) BHT.broadcastStart();
    setTimeout(function () {
      hide(); M.state = 'dive'; M.dive = 0;
      var su = D.getElementById('ztpSetup'); if (su && su.parentNode) su.parentNode.removeChild(su);
      var s = M.sim;
      if (s && (!hasRoom || M.localMode || !isPad)) {
        // On TV: keep connected phones' teams human; if no phones joined, selected team = human
        if (!isPad && root.BHT && BHT.plist && BHT.plist.length > 0) {
          s.reset();
        } else {
          var h = M.sel; s.ai = [h !== 0, h !== 1]; M.enforce = 4; s.reset(); s.ai = [h !== 0, h !== 1];
        }
      }
      try { if (isPad && root.BHP && BHP.setTeam141) { LG.padTeam = BHP.setTeam141(M.sel) ? BHP.team141 : 'refused'; } } catch (e) {}
      // Start entrance intro immediately as dive begins so players trickle onto the ice during the dive
      try {
        if (root.BHI && !BHI.on() && M.view) {
          LG.introStarted = BHI.start(M.view, root.ZTP ? ZTP.mode() : 'family');
        }
      } catch (e) { LG.introErr = String(e); }
      setTimeout(function () {
        try { if (root.BHI && !BHI.on() && !BHI.done() && M.view && M.view.pl) BHI.start(M.view, root.ZTP ? ZTP.mode() : 'family'); } catch (e) {}
      }, 220);
      applySettings();
    }, 340);
  }

  // Hold faceoff & game clock until BOTH dive and entrance intro finish
  var holdUntil = 0;
  function holdAfter() {
    if (M.state !== 'play' && M.state !== 'release') return false;
    if (M.state === 'play' && !M.played141) return false;
    var introOn = !!(root.BHI && BHI.on());
    if (introOn) return true;
    if (performance.now() < holdUntil) return true;
    if (!LG.clockStart) { LG.clockStart = ts(); M.state = 'release'; }
    return false;
  }
  function ts() { return +(performance.now() / 1000).toFixed(2); }

  // ---------- camera orbit & smooth dive ----------
  var cam141 = null, from = null, lit = null, dimmed = [], playC0 = null, introStart = null;
  function centre(v) { var L = B.GEO ? B.GEO.L : 2; return v.G.localToWorld(new T.Vector3(L / 2, 0, .5)); }
  function orbitPose(v, dt) {
    M.orbitA += dt * F.menuorbit * 2;
    var c = centre(v), r = 5.2, h = 2.6;
    var p = new T.Vector3(c.x + Math.sin(M.orbitA) * r, h, c.z + Math.cos(M.orbitA) * r * .8);
    return { p: p, look: c.clone().add(new T.Vector3(0, .1, 0)) };
  }
  function dimBar(v) { return; /* v0.9.150: lighting.js owns menu/rink lighting cleanly */
    if (M.dimDone || !v.scene) return; M.dimDone = 1;
    var f = F.menudim;
    v.scene.traverse(function (o) {
      if (!o.isMesh && !o.isSkinnedMesh) return; var m = o.material; if (!m || !m.color || m._m141) return;
      var nm = (o.name || '') + ' ' + (o.parent && o.parent.name || '');
      if (/rink|ice|player|goal|net|board|puck/i.test(nm)) return;
      m = m.clone(); m._m141 = 1; m.color.multiplyScalar(f); o.material = m; dimmed.push(m);
    });
    if (F.menulight > 0) { lit = new T.PointLight(0xdff0ff, F.menulight, 3.2, 1.4); var c = centre(v); lit.position.set(c.x, .25, c.z); v.scene.add(lit); }
  }
  function undim() { dimmed.forEach(function (m) { m.color.multiplyScalar(1 / F.menudim); }); dimmed = []; if (lit) { lit.parent && lit.parent.remove(lit); lit = null; } }
  function hookIntro() {
    if (!root.BHI || BHI._m141cam) return; BHI._m141cam = 1;
    var oc = BHI.cam;
    BHI.cam = function (r, c0) { if (c0) playC0 = c0; var out = oc.apply(this, arguments); if (out && !introStart && BHI.on() && BHI.time() < .6) introStart = out; return out; };
  }
  function snap(c) { c.updateMatrixWorld(true); var q = new T.Quaternion(); c.getWorldQuaternion(q); return { p: c.getWorldPosition(new T.Vector3()), q: q, up: c.up.clone(), fov: c.fov, ortho: !!c.isOrthographicCamera, cam: c }; }
  function perspFor(v, t) {
    var c = t.cam, hh = Math.abs(c.top - c.bottom) / (c.zoom || 1);
    var dist = t.p.distanceTo(centre(v));
    var fov = 2 * Math.atan(hh / 2 / Math.max(.01, dist)) * 180 / Math.PI;
    return { fov: Math.max(10, Math.min(90, fov)) };
  }
  function hookGL(v) {
    if (!v.gl || v.gl._m141) return; v.gl._m141 = 1; M.view = v;
    var oR = v.gl.render.bind(v.gl);
    v.gl.render = function (scene, cam) {
      try {
        hookIntro();
        var introOn = !!(root.BHI && BHI.on());
        if (scene === v.scene && !introOn && M.state === 'menu') playC0 = cam;
        var hold = M.state === 'hold';
        if (scene === v.scene && (M.state === 'menu' || M.state === 'blip' || M.state === 'dive' || hold)) {
          if (!cam141) cam141 = new T.PerspectiveCamera(45, 1, .05, 200);
          var aspect = cam.aspect || (innerWidth / innerHeight);
          if (hold) {
            if (!introOn || !isPad) { M.state = 'play'; undim(); LG.holdEnd = 1; return oR(scene, cam); }
            var pc = (playC0 && playC0.isOrthographicCamera) ? playC0 : (v.ortho || playC0 || cam);
            return oR(scene, pc);
          }
          dimBar(v);
          var now = performance.now(); var dt = Math.min(.05, v._dt || .016);
          var o = orbitPose(v, dt);
          cam141.aspect = aspect; cam141.fov = portrait() ? 62 : 45; cam141.near = .05; cam141.far = 200; cam141.updateProjectionMatrix();
          if (M.state !== 'dive') { from = null; cam141.position.copy(o.p); cam141.up.set(0, 1, 0); cam141.lookAt(o.look); cam141.updateMatrixWorld(true); return oR(scene, cam141); }
          if (!from) from = { p: cam141.position.clone(), q: cam141.quaternion.clone(), fov: cam141.fov, wall: now };
          M.dive += dt;
          var prog = Math.max(M.dive / F.menudive, (now - from.wall) / 1000 / (F.menudive * 1.6));
          var u = Math.min(1, prog), e = u * u * (3 - 2 * u);
          // Smooth TV dive ending: track the live active camera on the final approach so u===1 hands off with zero snap
          var T0 = null, endOrtho = false;
          if (isPad) { if (playC0) { T0 = snap(playC0); endOrtho = T0.ortho; } }
          else { var liveTarget = cam || introStart || playC0; if (liveTarget) T0 = snap(liveTarget); }
          if (!T0) { cam141.position.copy(from.p); cam141.quaternion.copy(from.q); return oR(scene, cam141); }
          var tfov = T0.fov || 45;
          if (endOrtho) tfov = perspFor(v, T0).fov;
          var c = centre(v);
          if (!isPad) {
            if (!from.hi) { var cc = centre(v); from.hi = cc.clone(); from.hi.y = Math.max(from.p.y, T0.p.y) + 2.2; }
            var e1 = Math.min(1, e / .55), e2 = Math.max(0, (e - .55) / .45);
            e1 = e1 * e1 * (3 - 2 * e1); e2 = e2 * e2 * (3 - 2 * e2);
            if (e < .55) cam141.position.copy(from.p).lerp(from.hi, e1); else cam141.position.copy(from.hi).lerp(T0.p, e2);
          } else cam141.position.copy(from.p).lerp(T0.p, e);
          var axW = v.G.localToWorld(new T.Vector3(1, 0, 0)).sub(v.G.localToWorld(new T.Vector3(0, 0, 0))).normalize();
          function upOf(q) { return new T.Vector3(0, 1, 0).applyQuaternion(q); }
          function lookOf(p, q) { return new T.Vector3(0, 0, -1).applyQuaternion(q).multiplyScalar(3).add(p); }
          var k2 = Math.max(0, (e - .55) / .45); k2 = k2 * k2 * (3 - 2 * k2);
          var lA = o.look, uA = upOf(from.q);
          var lB = c.clone().add(new T.Vector3(0, .05, 0)), uB = axW.clone();
          var lC = isPad ? lB : lookOf(T0.p, T0.q), uC = isPad ? uB : upOf(T0.q);
          var lk = lA.clone().lerp(lB, Math.min(1, e / .35)), upv = uA.clone().lerp(uB, Math.min(1, e / .35));
          if (k2 > 0) { lk.lerp(lC, k2); upv.lerp(uC, k2); }
          if (upv.lengthSq() < 1e-6) upv.copy(uB);
          cam141.up.copy(upv.normalize()); cam141.lookAt(lk); cam141.updateMatrixWorld(true);
          cam141.fov = from.fov + (tfov - from.fov) * e; cam141.updateProjectionMatrix(); cam141.updateMatrixWorld(true);
          if (u >= 1) {
            LG.diveDone = 1; LG.diveEnd = ts(); holdUntil = performance.now() + 350;
            LG.target = isPad ? (endOrtho ? 'play-ortho' : 'play') : 'live-cam';
            if (isPad && introOn) { M.state = 'hold'; return oR(scene, playC0 || cam); }
            M.state = 'play'; undim(); return oR(scene, cam);
          }
          return oR(scene, cam141);
        }
        if (scene === v.scene && M.state === 'play' && dimmed.length) undim();
      } catch (x) { if (!LG.camErr) LG.camErr = String(x && x.stack || x); }
      return oR(scene, cam);
    };
  }
  function findView() { var v = (root.BHT && root.BHT.R3) || (root.BHP && root.BHP.R3) || root.R3 || root.BH_GK; if (v && v.gl) hookGL(v); }
  setInterval(function () {
    findView();
    if (M.enforce > 0 && M.sim && (!hasRoom || M.localMode || !isPad)) {
      M.enforce -= .25; var h = M.sel;
      if (M.sim.ai) { M.sim.ai[0] = h !== 0; M.sim.ai[1] = h !== 1; }
      if (isPad && root.BHP && BHP.setTeam141 && BHP.team141 !== h) BHP.setTeam141(h);
    }
  }, 250);

  // Pad: when opened directly (no room), start local sim behind the menu so 3D bar orbits live.
  // When opened via QR (?table=XXXX), stay on the team menu while connecting to TV (NEVER skip menu!).
  if (isPad && !hasRoom) {
    var pt = 0, piv = setInterval(function () {
      pt++; var bp = root.BHP;
      if (bp && bp.sim) { clearInterval(piv); return; }
      var v = D.getElementById('vsai');
      if (v && !/[?&](watch|host|aivai)=/.test(Q)) {
        clearInterval(piv); v.click(); LG.padAuto = 1;
        if (root.ZTP985 && ZTP985.teardown) try { ZTP985.teardown(); } catch (e) {}
      } else if (pt > 60) clearInterval(piv);
    }, 150);
  }

  D.body && D.body.classList.add('m141on');
  setInterval(function () {
    var on = (M.state === 'menu' || M.state === 'blip');
    if (D.body) D.body.classList.toggle('m141on', on);
  }, 150);
  // Hold intro at t=0 only while still in the menu (NOT during dive, so players trickle onto ice during the dive!)
  setInterval(function () {
    try { if ((M.state === 'menu' || M.state === 'blip') && root.BHI && BHI.on()) { BHI.seek(0); LG.introHeld = (LG.introHeld || 0) + 1; } } catch (e) {}
  }, 60);
  if (root.BHI && BHI.skip && !BHI._m141) {
    BHI._m141 = 1; var oSkip = BHI.skip;
    BHI.skip = function () {
      if (M.state === 'menu' || M.state === 'blip' || (M.playAt && performance.now() - M.playAt < 1200)) { LG.skipBlocked = (LG.skipBlocked || 0) + 1; return; }
      return oSkip.apply(this, arguments);
    };
  }
  if (B.natCentre && !B._nat141b2) {
    B._nat141b2 = 1;
    B.natCentre = function (st, i) { try { var TR = B.TR; if (!st || i == null || i < 0 || !TR || !TR[i] || !st.u) return null; return B.pos(TR[i], st.u[i]); } catch (e) { return null; } };
  }
  var rotSaved = null;
  function unrot() {
    var r = D.getElementById('rot'); if (!r) return;
    var on = (M.state === 'menu' || M.state === 'blip');
    if (on) {
      if (r.style.transform && r.style.transform !== 'none') {
        rotSaved = 1; r.style.transform = 'none'; r.style.width = innerWidth + 'px'; r.style.height = innerHeight + 'px';
        try { var V = root.BHP && root.BHP.V; if (V && V.fit) { V.unrot = null; V.fit(innerWidth, innerHeight - 30, 34); } } catch (e) {}
        if (M.view) { M.view.W = 0; M.view.H = 0; }
      }
    } else if (rotSaved) { rotSaved = null; try { root.dispatchEvent(new Event('resize')); } catch (e) {} }
  }
  setInterval(unrot, 250);

  /* v0.9.167: phone returns to this game's lobby after the end / post flow. */
  M.backToLobby167 = function (why) {
    if (!isPad) return false;
    M.state = 'menu'; M.dive = 0; M.lobbyHold167 = true; M.localMode = false;
    from = null; cam141 = null;
    root_.classList.remove('blip'); root_.style.display = '';
    if (D.body) D.body.classList.add('m141on');
    var ab = D.getElementById('m141auto'); if (ab) ab.style.display = 'none';
    if (M.autoTimer) { clearInterval(M.autoTimer); M.autoTimer = null; }
    layout();
    LG.backToLobby167 = why || 1;
    if (hasRoom && !M.localMode && root.BHP && BHP.sendLobbyTeam) { try { BHP.sendLobbyTeam(M.sel, myName(), myFounder()); } catch (e) {} }
    return true;
  };
  mount();
})(window);


/* ---- v0.9.150 Clean UI Guards (No Stacked Menus + Phone Play-Ready Guard) ---- */
(function (root) {
  'use strict';
  var D = root.document;
  var CFG = root.BH150 || {};

  // 0. Ensure #m141 unified menu always lives directly on document.body (never swept inside #rot by rotlock)
  function keepMenuOnBody() {
    var m = D && D.getElementById && D.getElementById('m141');
    if (m && D.body && m.parentNode !== D.body) D.body.appendChild(m);
  }
  if (D && D.body) keepMenuOnBody();
  if (D) D.addEventListener('DOMContentLoaded', keepMenuOnBody);
  setTimeout(keepMenuOnBody, 50);
  setTimeout(keepMenuOnBody, 400);

  // 1. Prevent stacked menus when #s123tv (big TV QR) is visible
  if (D && D.head) {
    var st = D.createElement('style');
    st.textContent = 'body.bh150qr > :not(canvas):not(#s123tv):not(#ztp-playbar):not(#bh150dev):not(#bh150devChip){visibility:hidden!important;pointer-events:none!important}';
    D.head.appendChild(st);
    setInterval(function () {
      var qr = D.getElementById('s123tv');
      var vis = !!(qr && qr.offsetParent !== null && getComputedStyle(qr).display !== 'none' && getComputedStyle(qr).visibility !== 'hidden');
      if (D.body) D.body.classList.toggle('bh150qr', vis);
    }, 250);
  }

  // 2. Phone Play-ready guard (#m141play shows Connecting... while joining a room)
  if (CFG.isPad && D) {
    var bootAt = performance.now();
    var joiningRoom = /[?&]room=/.test(String(root.location ? root.location.search : ''));
    function isPlayReady() {
      var el = performance.now() - bootAt;
      if (el >= 10000) return true;
      if (el < 1200) return false;
      if (joiningRoom) {
        var st = root.BHP && root.BHP.pad && root.BHP.pad.cl && root.BHP.pad.cl.status;
        return st === 'online';
      }
      return true;
    }
    function syncPlayBtn() {
      var btn = D.getElementById('m141play');
      if (!btn) return false;
      var ready = isPlayReady();
      if (!ready) {
        if (!btn.dataset.bh150orig && btn.textContent && btn.textContent.indexOf('Connecting') < 0) btn.dataset.bh150orig = btn.textContent;
        btn.textContent = 'Connecting\u2026';
        btn.style.opacity = '0.65';
        btn.setAttribute('data-bh150guard', '1');
        return false;
      }
      if (btn.getAttribute('data-bh150guard') || btn.textContent === 'Connecting\u2026') {
        btn.textContent = btn.dataset.bh150orig || 'Play';
        btn.style.opacity = '';
        btn.removeAttribute('data-bh150guard');
      }
      return true;
    }
    D.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('#m141play') : null;
      if (!btn || isPlayReady()) return;
      e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
      syncPlayBtn();
    }, true);
    var gi = setInterval(function () { if (syncPlayBtn() && isPlayReady()) clearInterval(gi); }, 120);
  }
})(window);
