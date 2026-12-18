/* Bubble Hockey v0.9.141 b7 — Replay Direct Cuts, Wide Dome & Ice-Level Tracking Cinematics, Dynamic Bar Crowd.
   Loads after bh141x_v09141_b5.js (and in practice_v09141_b7.html).
   Dials on Bubble.F141B7 (query overrides & practice sliders):
     repcut   1    1 = cut directly to replays (no zoom-down into the ice); game-start dive stays unchanged
     cinecut  1    1 = hard cuts between cinematic views (no slow blend)
     crowdint -1   -1 = auto game interest; 0..1 = manual override for testing/practice
     crowdspd 1    bar patron walk speed multiplier
   Reusable cinematic angle API on Bubble.CINE141. Crowd state on Bubble.CROWD141. */
(function (root) {
  'use strict';
  var B = root.Bubble, T = root.THREE, R3 = root.Bubble3D;
  if (!B || !R3 || B._bh141b7) return;
  B._bh141b7 = 1;

  var L = B.L || 2;
  var Q = String(location.search || '');
  function qn(k, d) {
    var m = new RegExp('[?&]' + k + '=(-?[\d.]+)').exec(Q);
    if (!m) return d;
    var v = parseFloat(m[1]);
    return isNaN(v) ? d : v;
  }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }

  var F = B.F141B7 = {
    ver: '0.9.141b7',
    repcut: qn('repcut', 1),
    cinecut: qn('cinecut', 1),
    crowdint: qn('crowdint', -1),
    crowdspd: qn('crowdspd', 1)
  };
  var LG = B.log141b7 = {
    repCuts: 0,
    cineCuts: 0,
    lastAngle: null,
    crowdUpdates: 0
  };

  function getSim() {
    return (root.BHT && root.BHT.sim) || (root.PRAC && root.PRAC.sim) || (root.BHP && root.BHP.sim) || (B.MENU141 && B.MENU141.sim) || null;
  }
  function getSt(view) {
    var s = getSim();
    if (s && s.p) {
      return {
        p: s.p, pv: s.v || [0, 0], sc: s.sc || [0, 0],
        ev: s.ev || '', fx: s.fx || null, ft: s.ft || null,
        dn: s.dn || null, kd: s.kd || null, c: s.c != null ? s.c : -1,
        pz: s.pause || 0
      };
    }
    if (root.BHP && root.BHP.st) return root.BHP.st;
    if (view && view._lastSt) return view._lastSt;
    return null;
  }

  // =========================================================================
  // 1. REPLAYS: CUT DIRECTLY TO REPLAY VIEW (NO ZOOM-DOWN INTO THE ICE)
  //    Game-start dive in bh141_v09141_b7.js is completely separate & untouched.
  // =========================================================================
  if (root.BubbleCINE && F.repcut > 0) {
    root.BubbleCINE.orbit = 0;
    root.BubbleCINE.zoom = 0;
  }

  // Hook v09141.js goalSeq so replays cut directly without descending from topCam
  function patchGoalSeq() {
    var P = R3.prototype;
    if (P.advanceGoalSeq && !P._adv141b7) {
      P._adv141b7 = 1;
      var oAdv = P.advanceGoalSeq;
      P.advanceGoalSeq = function (st, dt) {
        var GS = this.rep;
        if (F.repcut > 0 && GS && GS.goalSeq) {
          if (GS.phase === 'desc') {
            GS.topCam = null; // never lerp from top-down camera into the ice
            if (!GS._cutLogged) { GS._cutLogged = 1; LG.repCuts++; }
          }
          if (GS.phase === 'back') {
            // Cut cleanly back to live camera instead of flying back out
            GS.t = Math.max(GS.t || 0, 99);
          }
        }
        var r = oAdv.apply(this, arguments);
        if (F.repcut > 0 && this.rep && this.rep.goalSeq) {
          if (this.rep.phase === 'desc') {
            this._gsLerp = 1;
            this.rep.topCam = null;
          } else if (this.rep.phase === 'back') {
            this._gsLerp = 1;
          }
        }
        return r;
      };
    }
    if (P.cineStep && !P._cs141b7) {
      P._cs141b7 = 1;
      var oCS = P.cineStep;
      P.cineStep = function (R, st, dt, W, H) {
        if (F.repcut > 0 && root.BubbleCINE) {
          root.BubbleCINE.orbit = 0;
          root.BubbleCINE.zoom = 0;
        }
        if (F.repcut > 0 && R && R.cine && !R._cutLogged) {
          R._cutLogged = 1;
          LG.repCuts++;
        }
        return oCS.apply(this, arguments);
      };
    }
    if (P.draw && !P._dr141b7) {
      P._dr141b7 = 1;
      var oDraw = P.draw;
      P.draw = function (st, dt) {
        if (st) this._lastSt = st;
        if (F.repcut > 0 && this.phone && this.rep && this.pzc < 1) {
          this.pzc = 1; // bypass phone zip-zoom wait before replay cut
        }
        return oDraw.apply(this, arguments);
      };
    }
  }
  patchGoalSeq();
  setTimeout(patchGoalSeq, 300);

  // =========================================================================
  // 2. CINEMATIC VIEWS: HARD CUTS, WIDE DOME VIEWS, ICE-LEVEL TRACKING VIEWS
  // =========================================================================
  // Coordinates are in game-local space (x: 0..1 across rink, y: 0..L along rink, h: height above ice).
  // L3(x, y, h) maps to THREE.Vector3(y, h, x) inside view.G.
  var ANGLES = [
    // --- Big cinematic wide views around the dome ---
    {
      id: 'wideDome', group: 'wide', label: 'Wide Dome',
      eval: function (sh, u, f) {
        var a = (sh.a0 != null ? sh.a0 : 0.75) + (sh.dir || 1) * u * 0.045;
        return {
          p: [0.5 + 3.6 * Math.sin(a), L / 2 + 4.2 * Math.cos(a), 1.65],
          l: [0.5 + (f[0] - 0.5) * 0.25, L / 2 + (f[1] - L / 2) * 0.25, 0.14],
          fov: 46
        };
      }
    },
    {
      id: 'wideBar', group: 'wide', label: 'Wide Bar',
      eval: function (sh, u, f) {
        var d = sh.dir || 1;
        return {
          p: [-3.85, L / 2 + d * (0.65 + u * 0.06), 1.48],
          l: [0.5 + (f[0] - 0.5) * 0.2, L / 2 + (f[1] - L / 2) * 0.3, 0.15],
          fov: 48
        };
      }
    },
    {
      id: 'wideHigh', group: 'wide', label: 'Wide Corner High',
      eval: function (sh, u, f) {
        var s = sh.e ? 1 : -1;
        var sx = (sh.dir || 1) > 0 ? 3.3 : -2.4;
        return {
          p: [sx, L / 2 + s * (3.1 + u * 0.05), 2.35],
          l: [0.5 + (f[0] - 0.5) * 0.25, L / 2 + (f[1] - L / 2) * 0.25, 0.10],
          fov: 48
        };
      }
    },
    {
      id: 'wideEnd', group: 'wide', label: 'Wide End Room',
      eval: function (sh, u, f) {
        var d = sh.dir || 1;
        return {
          p: [0.5 + d * (1.75 + u * 0.04), sh.e ? L + 3.4 : -3.4, 1.55],
          l: [0.5 + (f[0] - 0.5) * 0.3, L / 2 + (f[1] - L / 2) * 0.35, 0.14],
          fov: 46
        };
      }
    },
    // --- Ice-level cinematic tracking views (reusable for live action & approaching the dome) ---
    {
      id: 'iceTrack', group: 'ice', label: 'Ice Track',
      eval: function (sh, u, f) {
        var side = sh.e ? 1.18 : -0.18;
        var py = cl(f[1], 0.25, L - 0.25);
        var cy = cl(py + (sh.dir || 1) * 0.32, 0.18, L - 0.18);
        return {
          p: [side, cy, 0.095],
          l: [cl(f[0], 0.08, 0.92), py, 0.035],
          fov: 48
        };
      }
    },
    {
      id: 'iceCrease', group: 'ice', label: 'Ice Crease',
      eval: function (sh, u, f) {
        var nearTop = f[1] > L / 2;
        var gy = nearTop ? L - 0.12 : 0.12;
        var sx = f[0] < 0.5 ? 0.86 : 0.14;
        return {
          p: [sx, gy, 0.075],
          l: [0.5 + (f[0] - 0.5) * 0.7, cl(f[1], 0.12, L - 0.12), 0.03],
          fov: 46
        };
      }
    },
    {
      id: 'iceBoards', group: 'ice', label: 'Ice Boards',
      eval: function (sh, u, f) {
        var sx = sh.e ? 0.93 : 0.07;
        var cy = cl(L / 2 + (f[1] - L / 2) * 0.55 + (sh.dir || 1) * u * 0.04, 0.2, L - 0.2);
        return {
          p: [sx, cy, 0.09],
          l: [cl(f[0], 0.1, 0.9), cl(f[1], 0.15, L - 0.15), 0.03],
          fov: 50
        };
      }
    },
    {
      id: 'iceSlot', group: 'ice', label: 'Ice Slot',
      eval: function (sh, u, f) {
        var endY = f[1] > L / 2 ? L - 0.18 : 0.18;
        var sx = (sh.dir || 1) > 0 ? 0.88 : 0.12;
        return {
          p: [sx, endY, 0.115],
          l: [cl(f[0], 0.12, 0.88), cl(f[1], 0.2, L - 0.2), 0.035],
          fov: 45
        };
      }
    },
    {
      id: 'iceApproach', group: 'ice', label: 'Ice Approach',
      eval: function (sh, u, f) {
        // Low ice-level angle just outside the glass looking into the rink — reusable as people approach the dome
        var a = (sh.a0 != null ? sh.a0 : 0.9) + (sh.dir || 1) * u * 0.05;
        return {
          p: [0.5 + 1.25 * Math.sin(a), L / 2 + 1.45 * Math.cos(a), 0.14],
          l: [0.5 + (f[0] - 0.5) * 0.65, L / 2 + (f[1] - L / 2) * 0.65, 0.04],
          fov: 47
        };
      }
    }
  ];

  var ANGLE_MAP = {};
  ANGLES.forEach(function (a) { ANGLE_MAP[a.id] = a; });

  if (R3.CINE) {
    R3.CINE.shots = ['wideDome', 'iceTrack', 'wideBar', 'iceCrease', 'wideHigh', 'iceBoards', 'iceApproach', 'wideEnd', 'iceSlot'];
    if (F.cinecut > 0) R3.CINE.blend = 0;
  }

  var oCineShot = R3.prototype.cineShot;
  R3.prototype.cineShot = function (sh, u, f) {
    if (sh && sh.n && ANGLE_MAP[sh.n]) {
      return ANGLE_MAP[sh.n].eval(sh, u || 0, f || [0.5, L / 2]);
    }
    return oCineShot ? oCineShot.call(this, sh, u, f) : { p: [-0.62, L / 2, 0.3], l: [0.5, L / 2, 0.03], fov: 40 };
  };

  var oCineCam = R3.prototype.cineCam;
  R3.prototype.cineCam = function (cam, st, mode, dt, W, H) {
    if (this.phone || !this.G || this.rep || (st && st.ft)) {
      if (this.cn) this.cn.k = 0;
      if (this.board) this.board.g.visible = false;
      return cam;
    }
    if (F.cinecut <= 0 && oCineCam) {
      return oCineCam.apply(this, arguments);
    }
    if (!this.board) this.buildBoard();
    var C = R3.CINE;
    var o = this.cn = this.cn || {
      k: 0, sh: null, t: 0, live: false, lt: 10,
      last: null, from: null, bt: 9, fx: [0.5, L / 2],
      i: 0, pan: null
    };
    if (mode === 2) {
      o.lt -= dt;
      if (o.lt <= 0) {
        o.live = !o.live;
        var span = o.live ? C.liveOn : C.liveOff;
        o.lt = span[0] + Math.random() * (span[1] - span[0]);
        if (o.live) o.sh = null;
      }
    } else {
      o.live = false;
      o.lt = Math.min(o.lt, 4);
    }
    var want = (mode === 1 || (mode === 2 && o.live)) ? 1 : 0;
    // Hard cut into and out of cinematic views
    if (want !== o.k) {
      o.k = want;
      if (want) { o.sh = null; LG.cineCuts++; }
    }
    if (!o.k) {
      o.sh = null; o.pan = null;
      if (this.board) this.board.g.visible = false;
      return cam;
    }
    var tf = st && st.p ? [st.p[0], st.p[1]] : [0.5, L / 2];
    var trackRate = (o.sh && ANGLE_MAP[o.sh.n] && ANGLE_MAP[o.sh.n].group === 'ice') ? 4.5 : 1.6;
    o.fx[0] += (tf[0] - o.fx[0]) * (1 - Math.exp(-dt * trackRate));
    o.fx[1] += (tf[1] - o.fx[1]) * (1 - Math.exp(-dt * trackRate));

    if (!o.sh || o.t >= o.sh.dur) {
      o.i = (o.i + 1) % C.shots.length;
      var pick = mode === 1 ? (Math.random() < 0.55 ? 'wideDome' : 'iceApproach') : C.shots[o.i];
      o.sh = {
        n: pick,
        dur: (mode === 1 ? 4.5 : C.dur0 + Math.random() * (C.dur1 - C.dur0)),
        dir: Math.random() < 0.5 ? -1 : 1,
        y0: L * (0.3 + Math.random() * 0.4),
        x0: 0.2 + Math.random() * 0.6,
        a0: Math.random() * 6.283,
        e: Math.random() < 0.5
      };
      o.t = 0;
      LG.cineCuts++;
      LG.lastAngle = pick;
    }
    o.t += dt;
    var s = this.cineShot(o.sh, o.t, o.fx);
    var G = this.G;
    var pos = G.localToWorld(new T.Vector3(s.p[1], s.p[2], s.p[0]));
    var look = G.localToWorld(new T.Vector3(s.l[1], s.l[2], s.l[0]));
    var fov = s.fov || 46;
    o.last = { pos: pos.clone(), look: look.clone(), fov: fov };

    if (this.board) {
      this.board.g.visible = true;
      this.drawBoard(st);
      this.board.g.rotation.y = Math.sin(this.clock * 0.5) * 0.04;
    }
    var pc = this.persp;
    pc.aspect = W / H;
    pc.fov = fov;
    pc.near = 0.02;
    pc.position.copy(pos);
    pc.up.set(0, 1, 0);
    pc.lookAt(look);
    pc.updateProjectionMatrix();
    this.focusPt = look;
    return pc;
  };

  // Manual / reusable cinematic angle controller (works on TV & in Practice!)
  var manual = { id: null, sh: null, t: 0, fx: [0.5, L / 2], lastAt: 0 };
  function hookManualRender(view) {
    if (!view || !view.gl || view._cine141Hook) return;
    view._cine141Hook = 1;
    var oR = view.gl.render.bind(view.gl);
    view.gl.render = function (scene, cam) {
      if (manual.id && ANGLE_MAP[manual.id] && scene === view.scene && view.G && view.persp && !view.rep) {
        var now = performance.now();
        var dt = manual.lastAt ? Math.min(0.05, (now - manual.lastAt) / 1000) : 0.016;
        manual.lastAt = now;
        manual.t += dt;
        var st = getSt(view);
        var tf = st && st.p ? [st.p[0], st.p[1]] : [0.5, L / 2];
        var trk = ANGLE_MAP[manual.id].group === 'ice' ? 5.0 : 2.0;
        manual.fx[0] += (tf[0] - manual.fx[0]) * (1 - Math.exp(-dt * trk));
        manual.fx[1] += (tf[1] - manual.fx[1]) * (1 - Math.exp(-dt * trk));
        var s = ANGLE_MAP[manual.id].eval(manual.sh, manual.t, manual.fx);
        var pos = view.G.localToWorld(new T.Vector3(s.p[1], s.p[2], s.p[0]));
        var look = view.G.localToWorld(new T.Vector3(s.l[1], s.l[2], s.l[0]));
        var pc = view.persp;
        var W = (view.cv && view.cv.clientWidth) || root.innerWidth || 1280;
        var H = (view.cv && view.cv.clientHeight) || root.innerHeight || 720;
        pc.aspect = W / H;
        pc.fov = s.fov || 46;
        pc.near = 0.02;
        pc.position.copy(pos);
        pc.up.set(0, 1, 0);
        pc.lookAt(look);
        pc.updateProjectionMatrix();
        return oR(scene, pc);
      }
      return oR(scene, cam);
    };
  }

  function activeView() {
    return (root.BHT && root.BHT.R3) || (root.PRAC && root.PRAC.R3) || (root.BHP && root.BHP.R3) || root.R3 || B._r3 || null;
  }
  setInterval(function () { var v = activeView(); if (v) hookManualRender(v); }, 400);

  B.CINE141 = {
    angles: ANGLES.map(function (a) { return { id: a.id, group: a.group, label: a.label }; }),
    cutTo: function (id, view) {
      var v = view || activeView();
      if (v) hookManualRender(v);
      if (!id || !ANGLE_MAP[id]) { manual.id = null; return false; }
      manual.id = id;
      manual.t = 0;
      manual.lastAt = performance.now();
      manual.sh = { n: id, dir: 1, a0: 0.75, e: false };
      LG.cineCuts++;
      LG.lastAngle = id;
      return true;
    },
    clearCut: function () { manual.id = null; },
    state: function () {
      var v = activeView();
      return {
        manual: manual.id,
        autoShot: v && v.cn && v.cn.sh ? v.cn.sh.n : null,
        cineActive: !!(manual.id || (v && v.cn && v.cn.k > 0.5)),
        cuts: LG.cineCuts,
        lastAngle: LG.lastAngle,
        repcut: F.repcut,
        cinecut: F.cinecut
      };
    }
  };

  // =========================================================================
  // 3. BAR PEOPLE: PHYSICALLY CROWD AROUND THE DOME WHEN GAME IS INTERESTING
  // =========================================================================
  var crowd = {
    interest: 0.12,
    pulse: 0,
    lastFx: null,
    lastScSum: 0,
    gathered: 0,
    total: 0
  };

  function initPatrons(view) {
    var P = view && view.pats;
    if (!P || !P.length || view._pats141Init) return;
    view._pats141Init = 1;
    var cx = L / 2, cz = 0.5;
    var n = P.length;
    crowd.total = n;
    for (var i = 0; i < n; i++) {
      var o = P[i];
      var b = o.m[0], hd = o.m[1];
      var hx = b.position.x, hz = b.position.z;
      var homeDist = Math.hypot(hx - cx, hz - cz);
      var sit = o.a < 0.35; // buildRoom sets a = sit ? .25 : .45
      // Assign a nicely spaced gathering spot around the dome perimeter (outside the dome table)
      var ang = Math.atan2(hz - cz, hx - cx) + ((i % 3) - 1) * 0.14;
      var ring = i % 2;
      var rx = 1.92 + ring * 0.52;
      var rz = 1.52 + ring * 0.46;
      var dx = cx + Math.cos(ang) * rx;
      var dz = cz + Math.sin(ang) * rz;
      // Nearby standing patrons gather first; far or seated patrons gather when excitement gets high
      var baseT = cl((homeDist - 2.6) / 9.5, 0.08, 0.68) + (sit ? 0.16 : 0);
      o._c141 = {
        hx: hx, hz: hz,
        dx: dx, dz: dz,
        x: hx, z: hz,
        sit: sit,
        standDy: sit ? 0.28 : 0, // seated patrons stand up slightly when walking to the dome
        thresh: cl(baseT, 0.10, 0.80),
        wph: Math.random() * 6.283,
        frac: 0
      };
    }
  }

  function updateInterest(st, dt) {
    if (F.crowdint >= 0) {
      crowd.interest = cl(F.crowdint, 0, 1);
      return crowd.interest;
    }
    crowd.pulse = Math.max(0, crowd.pulse - dt * 0.22);
    var target = 0.10;
    if (st) {
      // Puck speed excitement
      if (st.pv) {
        var sp = Math.hypot(st.pv[0] || 0, st.pv[1] || 0);
        target += cl(sp / 3.2, 0, 0.36);
      }
      // Puck near either net (scoring chance!)
      if (st.p) {
        var py = st.p[1];
        if (py < 0.45 || py > L - 0.45) target += 0.24;
      }
      // Active fight! Everyone rushes the dome
      if (st.ft) {
        target = Math.max(target, 0.95);
        crowd.pulse = Math.max(crowd.pulse, 0.85);
      }
      // Goals / posts / bars / big hits
      if (st.ev === 'goal') crowd.pulse = 1.0;
      else if (st.ev === 'post' || st.ev === 'bar') crowd.pulse = Math.max(crowd.pulse, 0.72);
      else if (st.ev === 'save' || st.ev === 'glove') crowd.pulse = Math.max(crowd.pulse, 0.48);

      if (st.fx && st.fx[0] !== crowd.lastFx) {
        crowd.lastFx = st.fx[0];
        if (st.fx[1] === 'B' || st.fx[1] === 'K') crowd.pulse = Math.max(crowd.pulse, 0.65);
        else if (st.fx[1] === 'C') crowd.pulse = Math.max(crowd.pulse, 0.35);
      }
      if (st.sc) {
        var sum = (st.sc[0] || 0) + (st.sc[1] || 0);
        if (sum > crowd.lastScSum) { crowd.pulse = 1.0; crowd.lastScSum = sum; }
        if (sum > 0 && Math.abs((st.sc[0] || 0) - (st.sc[1] || 0)) <= 1) target += 0.16;
      }
    }
    var want = cl(Math.max(target, crowd.pulse), 0, 1);
    var rate = want > crowd.interest ? 2.2 : 0.32;
    crowd.interest += (want - crowd.interest) * Math.min(1, dt * rate);
    return crowd.interest;
  }

  var _lastCrowdMs = 0;
  var oCheer = R3.prototype.cheerAnim;
  R3.prototype.cheerAnim = function (dt) {
    if (oCheer) oCheer.call(this, dt);
    var P = this.pats;
    if (!P || !P.length) return;
    initPatrons(this);
    var nowMs = performance.now();
    var rdt = _lastCrowdMs ? Math.min(0.1, Math.max(dt || 0.016, (nowMs - _lastCrowdMs) / 1000)) : (dt || 0.016);
    _lastCrowdMs = nowMs;
    var st = getSt(this);
    var intr = updateInterest(st, rdt);
    var spd = Math.max(0.1, F.crowdspd || 1) * 2.5;
    var gathered = 0;
    for (var i = 0; i < P.length; i++) {
      var o = P[i], c = o._c141;
      if (!c) continue;
      // How strongly this patron wants to crowd around the dome (0 = stay at bar, 1 = right at dome)
      var wantF = intr > c.thresh ? cl((intr - c.thresh) / Math.max(0.18, 1 - c.thresh), 0, 1) : 0;
      var tx = c.hx + (c.dx - c.hx) * wantF;
      var tz = c.hz + (c.dz - c.hz) * wantF;
      var ex = tx - c.x, ez = tz - c.z;
      var dist = Math.hypot(ex, ez);
      var step = Math.min(dist, spd * rdt);
      if (dist > 0.005) {
        c.x += (ex / dist) * step;
        c.z += (ez / dist) * step;
        c.wph += rdt * (7.5 + (i % 3));
      }
      var homeSpan = Math.max(0.25, Math.hypot(c.dx - c.hx, c.dz - c.hz));
      c.frac = cl(Math.hypot(c.x - c.hx, c.z - c.hz) / homeSpan, 0, 1);
      if (c.frac > 0.45) gathered++;

      var bob = dist > 0.04 ? Math.abs(Math.sin(c.wph)) * 0.075 : 0;
      var standUp = c.standDy * Math.min(1, c.frac * 2.5);
      o.m[0].position.x = c.x;
      o.m[0].position.z = c.z;
      o.m[0].position.y += bob + standUp;
      o.m[1].position.x = c.x;
      o.m[1].position.z = c.z;
      o.m[1].position.y += bob + standUp;
    }
    crowd.gathered = gathered;
    crowd.total = P.length;
    LG.crowdUpdates++;
  };

  B.CROWD141 = {
    get interest() { return crowd.interest; },
    get gathered() { return crowd.gathered; },
    get total() { return crowd.total; },
    setOverride: function (v) { F.crowdint = v; },
    state: function () {
      var v = activeView();
      var avgD = null;
      if (v && v.pats && v.pats.length) {
        var cx = L / 2, cz = 0.5, sum = 0;
        for (var i = 0; i < v.pats.length; i++) {
          var b = v.pats[i].m[0];
          sum += Math.hypot(b.position.x - cx, b.position.z - cz);
        }
        avgD = +(sum / v.pats.length).toFixed(2);
      }
      return {
        interest: +crowd.interest.toFixed(3),
        override: F.crowdint,
        gathered: crowd.gathered,
        total: crowd.total,
        avgDistToDome: avgD
      };
    }
  };
})(window);
