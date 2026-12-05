/* v0.9.91: reset goal replays, sit the team-colour cap on the board tops,
   and a snappier puck-feel experiment.
   Replays: ~1.85 s before the goal, through ~2 s after, at 1/3 speed, three
   camera cuts (wide ~80% of the puck's action area, mid, close action-angle
   floored at ~40%). Camera always tracks the puck, mixed with a static rig
   via ?replaycam=0..1 (default 0.4). Skippable; BHSET.cap opened to fit.
   Board cap: v0.9.90 extruded the top-edge ring with rotateX(-90) so ice Y
   mapped to negative Z, leaving a second coloured outline beside the rink
   in the phone top-down view. This build flips Z so the cap sits on the boards.
   Puck feel (v0.9.90 values in comments):
     ?puckspd=1.2     initial shot/pass/flick speed (v0.9.90 = 1)
     ?puckdecay=0.44  ice friction k; v0.9.90 = 0.55 (~25% longer coast)
     ?catchpull=2     gravity catch reaches full strength in half the time
                      (v0.9.90 = 1; scales GRAV.exp 1.5 and earlier ramp) */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, THREE = root.THREE;
  function qnum(n, def) {
    var m = new RegExp('[?&]' + n + '=([0-9.]+)' ).exec(location.search || '');
    return m ? parseFloat(m[1]) : def;
  }
  var TRACK = Math.max(0, Math.min(1, qnum('replaycam', 0.4)));
  var RATE = 1 / 3;
  var PRE = 1.85, POST = 2;
  var PUCKSPD = qnum('puckspd', 1.2);
  var DECAY990 = 0.55, DECAY = qnum('puckdecay', 0.44);
  var CATCH = qnum('catchpull', 2);
  var L = (B && B.L) || 2;
  var NEW_H = 0.04954, CAP_H = 0.0055;
  var COL_RED = 0xff5a6e, COL_BLUE = 0x3aa8ff;
  var GRAV990 = { r: 0.30, k: 1.45, vmax: 1.35, exp: 1.5 };

  function L3(x, y, h) { return new THREE.Vector3(y, h || 0, x); }
  function Pw(view, x, y, h) { return view.G.localToWorld(L3(x, y, h)); }

  /* ---------- board-top cap: correct Z so the ring sits on the dashers ---------- */
  function ringShape() {
    function rr(w, h, r, x, y) {
      var s = new THREE.Shape();
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
    }
    var pad = 0, th = 0.011;
    var o = rr(L + 2 * (pad + th), 1 + 2 * (pad + th), 0.14 + pad + th, -pad - th, -pad - th);
    var hole = rr(L + 2 * pad, 1 + 2 * pad, 0.12 + pad, -pad, -pad);
    o.holes.push(hole);
    return o;
  }
  function capMat() {
    var uniforms = {
      uRed: { value: new THREE.Color(COL_RED) },
      uBlue: { value: new THREE.Color(COL_BLUE) },
      uLen: { value: L }
    };
    return new THREE.ShaderMaterial({
      uniforms: uniforms,
      side: THREE.DoubleSide,
      lights: false,
      vertexShader: [
        'varying float vAlong; varying vec3 vN;',
        'void main(){',
        '  vAlong = position.x;',
        '  vN = normalize(normalMatrix * normal);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uRed, uBlue; uniform float uLen;',
        'varying float vAlong; varying vec3 vN;',
        'void main(){',
        '  float t = clamp(vAlong / max(uLen, 0.001), 0.0, 1.0);',
        '  t = smoothstep(0.12, 0.88, t);',
        '  vec3 col = mix(uRed, uBlue, t);',
        '  float lit = 0.55 + 0.45 * abs(vN.y);',
        '  gl_FragColor = vec4(col * lit + col * 0.22, 1.0);',
        '}'
      ].join('\n')
    });
  }
  function stripOldCap(view) {
    if (!view || !view.G) return;
    var dump = [];
    view.G.traverse(function (o) { if (o && o.name === 'BoardTopColors') dump.push(o); });
    dump.forEach(function (o) {
      if (o.parent) o.parent.remove(o);
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
    });
    view._topCap = null;
    view._topCap990 = 1;
  }
  function addCap(view) {
    if (!view || !view.G || !THREE || view._topCap991) return;
    try {
      stripOldCap(view);
      var geo = new THREE.ExtrudeGeometry(ringShape(), { depth: CAP_H, bevelEnabled: false, curveSegments: 16 });
      geo.rotateX(-Math.PI / 2);
      geo.scale(1, 1, -1); /* ice Y (shape Y) must map to +Z, not -Z */
      var m = new THREE.Mesh(geo, capMat());
      m.position.y = NEW_H;
      m.name = 'BoardTopColors';
      m.renderOrder = 4;
      view.G.add(m);
      view._topCap = m;
      view._topCap991 = 1;
    } catch (err) { view._topCap991 = 0; }
  }

  /* ---------- goal replays ---------- */
  function pathStats(F, t0, t1, rMin, rMax) {
    var pts = [], i;
    for (i = 0; i < F.length; i++) {
      if (!F[i] || !F[i].p) continue;
      if (F[i].t < t0 - 0.02 || F[i].t > t1 + 0.02) continue;
      pts.push(F[i].p);
    }
    if (!pts.length && F.length) {
      var mid = F[Math.max(0, F.length - 3)];
      if (mid && mid.p) pts.push(mid.p);
    }
    if (!pts.length) return { c: [0.5, L / 2], r: rMin || 0.22, dir: [0, 1] };
    var sx = 0, sy = 0;
    for (i = 0; i < pts.length; i++) { sx += pts[i][0]; sy += pts[i][1]; }
    var c = [sx / pts.length, sy / pts.length], r = 0;
    for (i = 0; i < pts.length; i++) r = Math.max(r, Math.hypot(pts[i][0] - c[0], pts[i][1] - c[1]));
    r = Math.max(rMin || 0.10, Math.min(rMax || 0.55, r + 0.04));
    var dir = [pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]];
    var m = Math.hypot(dir[0], dir[1]);
    if (m < 0.02) dir = [0, (c[1] > L / 2 ? 1 : -1)];
    else dir = [dir[0] / m, dir[1] / m];
    return { c: c, r: r, dir: dir };
  }
  function replayCam(view, kind, fr, Rp, dt, cut) {
    if (!view || !view.G || !view.persp || !fr || !fr.p) return view.persp;
    var cam = view.persp, F = Rp.F || [], t0 = F.length ? F[0].t : 0;
    var tEnd = F.length ? F[F.length - 1].t : t0 + PRE + POST;
    var cur = Rp.cur, a = t0, b = tEnd;
    if (cur) { a = t0 + cur[0]; b = t0 + cur[1]; }
    /* wide frames the whole rush; mid uses this cut plus a little context; close tightens on the goal */
    var st, fill, fov, elev, back, side, along, dMin, dMax;
    if (kind === 'rwide') {
      st = pathStats(F, t0, Math.min(tEnd, t0 + PRE + 0.15), 0.28, 0.52);
      fill = 0.80; fov = 46; elev = 28; back = 0.70; side = 0.42; along = -0.04; dMin = 0.55; dMax = 1.05;
    } else if (kind === 'rmid') {
      st = pathStats(F, a - 0.25, b, 0.16, 0.38);
      fill = 0.58; fov = 42; elev = 20; back = 0.36; side = 0.78; along = 0.06; dMin = 0.40; dMax = 0.78;
    } else {
      st = pathStats(F, Math.max(a, tEnd - POST - 0.45), tEnd, 0.10, 0.22);
      fill = 0.40; fov = 36; elev = 15; back = 0.48; side = 0.72; along = 0.04; dMin = 0.30; dMax = 0.55;
    }
    var dist = st.r / (Math.tan(fov * Math.PI / 360) * Math.max(0.35, fill));
    dist = Math.max(dMin, Math.min(dMax, dist));
    var height = Math.max(0.08, dist * Math.tan(elev * Math.PI / 180));
    if (kind === 'rwide') height = Math.max(0.32, Math.min(0.62, height));
    else if (kind === 'rmid') height = Math.max(0.16, Math.min(0.36, height));
    else height = Math.max(0.08, Math.min(0.20, height));
    var sd = Rp._rsd;
    if (sd == null || cut) {
      sd = Rp._rsd = (st.dir[0] >= 0 ? 1 : -1);
      if (fr.p[0] < 0.28) sd = 1;
      if (fr.p[0] > 0.72) sd = -1;
    }
    var dx = -st.dir[0] * back + st.dir[1] * side * sd + st.dir[0] * along;
    var dy = -st.dir[1] * back - st.dir[0] * side * sd + st.dir[1] * along;
    var om = Math.hypot(dx, dy) || 1;
    dx /= om; dy /= om;
    function place(cx, cy, h) {
      var x = Math.max(-0.18, Math.min(1.18, cx + dx * dist));
      var y = Math.max(-0.22, Math.min(L + 0.22, cy + dy * dist));
      return Pw(view, x, y, h);
    }
    var staticPos = place(st.c[0], st.c[1], height);
    var staticLook = Pw(view, st.c[0], st.c[1], 0.02);
    var puckLook = Pw(view, fr.p[0], fr.p[1], 0.015 + (fr.z || 0));
    var puckPos = place(fr.p[0], fr.p[1], height);
    var k = TRACK;
    var want = staticPos.clone().lerp(puckPos, k);
    var look = staticLook.clone().lerp(puckLook, Math.max(k, 0.45));
    if (want.y < 0.07) want.y = 0.07;
    if (cut || !Rp.cs) { Rp.cs = { p: want.clone() }; Rp.ls = { p: look.clone() }; }
    else {
      var dtm = dt || 0.016;
      Rp.cs.p.lerp(want, 1 - Math.exp(-dtm * (2.4 + k * 2)));
      Rp.ls.p.lerp(look, 1 - Math.exp(-dtm * (3.2 + k * 3)));
    }
    if (Rp.cs.p.y < 0.07) Rp.cs.p.y = 0.07;
    cam.position.copy(Rp.cs.p);
    cam.up.set(0, 1, 0);
    cam.lookAt(Rp.ls.p);
    cam.fov = fov;
    if (cam.near > 0.04) { cam.near = 0.04; }
    cam.far = 40;
    cam.updateProjectionMatrix();
    return cam;
  }
  function rebuildGoal(view, team, Rp) {
    if (!Rp || Rp.cine || Rp.hl) return;
    var t1;
    if (Rp.F && Rp.F.length) t1 = Rp.F[Rp.F.length - 1].t;
    var hist = view.hist && view.hist.length ? view.hist : (Rp.F || []);
    if (!hist.length) return;
    if (t1 == null) t1 = hist[hist.length - 1].t;
    /* drop a post-goal reset frame at centre ice if it's already in this slice */
    var F = hist.filter(function (f) { return f && f.t >= t1 - (PRE + 0.5) && f.t <= t1 + 0.05; }).map(function (f) { return f; });
    while (F.length > 2 && Math.hypot(F[F.length - 1].p[0] - 0.5, F[F.length - 1].p[1] - L / 2) < 0.02) F.pop();
    if (F.length < 4) F = (Rp.F || F);
    if (F.length < 4) return;
    t1 = F[F.length - 1].t;
    var t0 = t1 - PRE;
    if (F[0].t > t0 + 0.2) t0 = F[0].t;
    /* hold the last (goal) pose for POST seconds so the close cut has something to look at */
    var last = F[F.length - 1], hold, hi;
    if (last && last.p) {
      for (hi = 1; hi <= 8; hi++) {
        hold = {};
        for (var hk in last) if (Object.prototype.hasOwnProperty.call(last, hk)) hold[hk] = last[hk];
        hold.t = t1 + POST * (hi / 8);
        hold.p = last.p.slice();
        F.push(hold);
      }
    }
    /* rebase so segs are relative to F[0].t */
    var base = F[0].t, D = t1 - base, post = POST;
    var end = D + post;
    /* three cuts in one 1/3-speed pass: approach, action, finish */
    var a = Math.max(0.01, D * 0.38);
    var b = Math.max(a + 0.2, D + post * 0.25);
    Rp.F = F;
    Rp.segs = [
      [0, a, RATE, 'rwide'],
      [a, b, RATE, 'rmid'],
      [b, end, RATE, 'rclose']
    ];
    Rp.wait = view.phone ? 0.28 : 0.35;
    Rp._v991 = 1;
    Rp._rsd = null;
    Rp.cs = null; Rp.ls = null;
    var mid = F[Math.floor(F.length * 0.55)] || F[F.length - 1];
    Rp._playCenter = mid && mid.p ? mid.p.slice() : [0.5, t1 && F[0] ? (F[0].p[1] + F[F.length - 1].p[1]) / 2 : L / 2];
    var wall = Rp.wait, i;
    for (i = 0; i < Rp.segs.length; i++) wall += (Rp.segs[i][1] - Rp.segs[i][0]) / Rp.segs[i][2];
    Rp._wall = wall;
    if (root.BHSET) root.BHSET.cap = Math.max(root.BHSET.cap || 0, wall + 0.6);
  }

  function hookReplay(R) {
    if (!R || !R.prototype || R.prototype._rep991) return;
    R.prototype._rep991 = 1;
    var oGoal = R.prototype.goal;
    R.prototype.goal = function (team) {
      var r = oGoal ? oGoal.call(this, team) : undefined;
      if (this.rep) rebuildGoal(this, team, this.rep);
      return r;
    };
    var oShot = R.prototype.shot;
    R.prototype.shot = function (kind, fr, Rp, dt, cut) {
      if (kind === 'rwide' || kind === 'rmid' || kind === 'rclose') {
        return replayCam(this, kind, fr, Rp, dt, cut);
      }
      return oShot ? oShot.apply(this, arguments) : this.persp;
    };
    var oSet = R.prototype.setTop;
    if (oSet) {
      R.prototype.setTop = function (st, dt) {
        if (this.phone && this.rep && this.rep._playCenter) {
          this.pmoPt = this.rep._playCenter.slice();
        }
        return oSet.apply(this, arguments);
      };
    }
    var oRen = R.prototype.render;
    if (oRen) {
      R.prototype.render = function () {
        var out = oRen.apply(this, arguments);
        try { addCap(this); } catch (e) {}
        return out;
      };
    }
  }

  /* ---------- puck feel ---------- */
  function hookSim(S) {
    if (!S || !S.prototype || S.prototype._feel991) return;
    S.prototype._feel991 = 1;
    var oRel = S.prototype.release;
    if (oRel) {
      S.prototype.release = function (dir, sp, to, pt) {
        if (sp != null && isFinite(sp)) sp = sp * PUCKSPD;
        return oRel.call(this, dir, sp, to, pt);
      };
    }
    var oStep = S.prototype.step;
    if (oStep) {
      S.prototype.step = function (dt) {
        var loose = this.c < 0 && !(this.pg) && !this.launch && !(this.inBox >= 0) && (this.z || 0) < 0.016;
        var sp0 = loose && this.v ? Math.hypot(this.v[0], this.v[1]) : 0;
        oStep.call(this, dt);
        if (!(dt > 0)) return;
        /* slower ice taper: original k=0.55 applied over the step; correct to DECAY */
        if (this.c < 0 && !(this.pg) && !this.launch && !(this.inBox >= 0) && (this.z || 0) < 0.016 && this.v) {
          var corr = Math.exp((DECAY990 - DECAY) * dt);
          this.v[0] *= corr; this.v[1] *= corr;
        }
        /* catch-pull: apply the difference between new and v0.9.90 grav curves */
        if (CATCH !== 1 && this.c < 0 && this.tip && this.v && !(this.pg) && !this.air && (this.z || 0) < 0.016 && !(this.inBox >= 0)) {
          var gsp = Math.hypot(this.v[0], this.v[1]);
          var scale = (typeof this.grav === 'number') ? 1 : 1;
          var qg = /[?&]grav=([0-9.]+)/.exec(location.search || '');
          scale = qg ? Math.max(0, Math.min(2, parseFloat(qg[1]))) : 1;
          if (scale <= 0) return;
          var evOld = Math.pow(Math.max(0, 1 - gsp / GRAV990.vmax), GRAV990.exp);
          var evNew = Math.pow(Math.max(0, 1 - gsp / GRAV990.vmax), GRAV990.exp / Math.max(0.25, CATCH));
          var dg = (evNew - evOld) * scale;
          if (Math.abs(dg) < 0.002) return;
          var gb = this.gravI, tip;
          if (gb == null || gb < 0) return;
          try { tip = this.tip(gb); } catch (e) { return; }
          if (!tip) return;
          var gdd = Math.hypot(tip[0] - this.p[0], tip[1] - this.p[1]);
          if (gdd < 0.004 || gdd > GRAV990.r) return;
          var ga = GRAV990.k * dg * Math.max(0, 1 - gdd / GRAV990.r);
          this.v[0] += (tip[0] - this.p[0]) / gdd * ga * dt;
          this.v[1] += (tip[1] - this.p[1]) / gdd * ga * dt;
        }
      };
    }
  }

  hookReplay(R3);
  if (root.BHT && root.BHT.R3 && root.BHT.R3.constructor) hookReplay(root.BHT.R3.constructor);
  hookSim(B && B.Sim);
  if (root.BHT && root.BHT.sim && root.BHT.sim.constructor) hookSim(root.BHT.sim.constructor);

  var n = 0, iv = setInterval(function () {
    hookReplay(root.Bubble3D);
    hookSim(root.Bubble && root.Bubble.Sim);
    if (++n > 80) clearInterval(iv);
  }, 100);

  root.ZTP991 = {
    TRACK: TRACK, RATE: RATE, PUCKSPD: PUCKSPD, DECAY: DECAY, DECAY990: DECAY990,
    CATCH: CATCH, PRE: PRE, POST: POST, addCap: addCap, rebuildGoal: rebuildGoal
  };
})(window);
