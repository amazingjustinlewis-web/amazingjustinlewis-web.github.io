/* v0.9.89: fix the v0.9.88 startup crash and keep the BoardHitFront clip.
   Cause: v0988.js hooked Bubble3D.place to yaw a skater into the boards, but did
   not return the puck position array place() already returned. view3d_v0966.js
   render line 319-321 does `var pp = this.place(show)` then `pp[0]`. When pp is
   undefined, Firefox reports: "TypeError: can't access property 0, pp is undefined
   (line 321)". Chromium would throw "Cannot read properties of undefined (reading '0')".
   The rink could still draw behind the error banner because place() itself ran.
   This file returns that array, and guards board-hit / pose code so missing clip
   or pose data cannot hard-fail startup.
   Playback and flags are the same as v0.9.88 (?boardhit=0, ?bh=0, ?bhtest=1, ?bhdemo=1). */
(function (root) {
  'use strict';
  var B = root.Bubble;
  var qoff = function (n) { return new RegExp('[?&]' + n + '=0(?:&|$)').test(location.search || ''); };
  var qon = function (n) { return new RegExp('[?&]' + n + '=1(?:&|$)').test(location.search || ''); };
  var BH_ON = !qoff('boardhit') && !qoff('bh');
  var BH_TEST = qon('bhtest') || /[?&]boardhit=test(?:&|$)/.test(location.search || '');
  var BH_DEMO = qon('bhdemo');
  var FPS = 24, IN = 5 / 24, OUT = 5 / 24, F0 = 1, IMPACT = 2, FN = 16;
  var PLAY = IN + (FN - IMPACT) / FPS;
  var DIR = 'anim/v02/', FILE = 'HP_BoardHitFront_v02.json';
  var SKIP = /^(Root|AX_|IKC_|POLE_|IK_|MCH_(Ball|FootIK|Heel|Tip|ToeIK|Lead|IKT|HandTwist))/;
  var LEGS = /^(Thigh|Shin|Foot|Toe|IK_Thigh|IK_Shin|IKC_Foot|POLE_Leg|MCH_(Heel|Tip|Ball|FootIK|ToeIK))/;
  var NEAR = BH_TEST ? .22 : .12, OUTDOT = BH_TEST ? 0 : .08;
  var _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _e = new THREE.Euler();
  var CLIP = null, CLIP_LOAD = 0;

  function loadClip() {
    if (CLIP || CLIP_LOAD || !BH_ON) return;
    CLIP_LOAD = 1;
    fetch(DIR + FILE + '?b=989').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.frames) { console.warn('[v0989] BoardHitFront_v02 missing'); return; }
      CLIP = j;
      root.BH_BOARDHIT_CLIPS = root.BH_BOARDHIT_CLIPS || {};
      root.BH_BOARDHIT_CLIPS.Front = j;
      root.BH_BOARDHIT_CLIPS.HP_BoardHitFront_v02 = j;
      console.log('[v0989] BoardHitFront_v02 on (' + j.n + ' frames, impact f' + (j.impact || 2) + ')');
    }).catch(function (e) { console.warn('[v0989] BoardHitFront_v02 failed', e); });
  }

  function boneMap(k) {
    var bb = (k.lb && k.lb.b) || k.r14b;
    if (!bb) { bb = {}; k.m && k.m.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); k.r14b = bb; if (k.lb) k.lb.b = bb; }
    return bb;
  }

  function cogOf(bones) {
    var a = bones && bones.COG; if (!a || a.length < 7) return null;
    return { q: [a[0], a[1], a[2], a[3]], t: [a[4], a[5], a[6]] };
  }

  function copyMap(m) {
    var o = {}, n;
    if (!m) return o;
    for (n in m) if (m[n] && m[n].slice) o[n] = m[n].slice();
    return o;
  }

  function blendPose(A, B, t) {
    if (!A) return B;
    if (!B || !(t > 0)) return { bones: copyMap(A.bones), stick: copyMap(A.stick), cog: A.cog ? { q: A.cog.q.slice(), t: A.cog.t.slice() } : cogOf(A.bones) };
    if (t >= 1) return { bones: copyMap(B.bones), stick: copyMap(B.stick), cog: B.cog ? { q: B.cog.q.slice(), t: B.cog.t.slice() } : cogOf(B.bones) };
    var bones = {}, stick = {}, keys = {}, sk = {}, n, va, vb, qa, qb, s;
    if (A.bones) for (n in A.bones) keys[n] = 1;
    if (B.bones) for (n in B.bones) keys[n] = 1;
    for (n in keys) {
      va = (A.bones && A.bones[n]) || (B.bones && B.bones[n]); vb = (B.bones && B.bones[n]) || va;
      qa = _q.set(va[0], va[1], va[2], va[3]); qb = _q2.set(vb[0], vb[1], vb[2], vb[3]);
      if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w);
      qa.slerp(qb, t);
      s = [qa.x, qa.y, qa.z, qa.w];
      if (va.length > 4 || vb.length > 4) {
        s.push((va[4] || 0) + ((vb[4] || 0) - (va[4] || 0)) * t,
               (va[5] || 0) + ((vb[5] || 0) - (va[5] || 0)) * t,
               (va[6] || 0) + ((vb[6] || 0) - (va[6] || 0)) * t);
      }
      bones[n] = s;
    }
    if (A.stick) for (n in A.stick) sk[n] = 1;
    if (B.stick) for (n in B.stick) sk[n] = 1;
    for (n in sk) {
      va = (A.stick && A.stick[n]) || (B.stick && B.stick[n]); vb = (B.stick && B.stick[n]) || va;
      qa = _q.set(va[0], va[1], va[2], va[3]); qb = _q2.set(vb[0], vb[1], vb[2], vb[3]);
      if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w);
      qa.slerp(qb, t);
      stick[n] = [qa.x, qa.y, qa.z, qa.w,
        va[4] + (vb[4] - va[4]) * t, va[5] + (vb[5] - va[5]) * t, va[6] + (vb[6] - va[6]) * t];
    }
    var cogA = A.cog || cogOf(A.bones), cogB = B.cog || cogOf(B.bones), cog = cogA;
    if (cogA && cogB) {
      _q.set(cogA.q[0], cogA.q[1], cogA.q[2], cogA.q[3]);
      _q2.set(cogB.q[0], cogB.q[1], cogB.q[2], cogB.q[3]);
      if (_q.dot(_q2) < 0) _q2.set(-_q2.x, -_q2.y, -_q2.z, -_q2.w);
      _q.slerp(_q2, t);
      cog = { q: [_q.x, _q.y, _q.z, _q.w], t: [cogA.t[0] + (cogB.t[0] - cogA.t[0]) * t, cogA.t[1] + (cogB.t[1] - cogA.t[1]) * t, cogA.t[2] + (cogB.t[2] - cogA.t[2]) * t] };
    } else if (cogB && t > .5) cog = cogB;
    return { bones: bones, stick: stick, cog: cog };
  }

  function sampleClip(clip, frame) {
    var frs = clip && clip.frames, n = frs ? frs.length : 0;
    if (!n) return { bones: {}, stick: {}, cog: null };
    var f0 = (clip.frame0 != null) ? clip.frame0 : (frs[0].frame || 1);
    var x = frame - f0;
    if (x <= 0) return { bones: frs[0].bones, stick: frs[0].stick, cog: cogOf(frs[0].bones) };
    if (x >= n - 1) return { bones: frs[n - 1].bones, stick: frs[n - 1].stick, cog: cogOf(frs[n - 1].bones) };
    var i0 = Math.floor(x), t = x - i0, a = frs[i0], b = frs[i0 + 1];
    return blendPose(a, b, t);
  }

  function snapFrom(k) {
    var P = k && k.r14Pose;
    if (P && P.A) return blendPose(P.A, P.B, P.tw || 0);
    return null;
  }

  function slerpBones(bb, bones, w, legs) {
    if (!bones || !(w > 0)) return;
    for (var n in bones) {
      if (n === 'Root' || SKIP.test(n)) continue;
      var isLeg = LEGS.test(n);
      if (legs === 'body' && isLeg) continue;
      if (legs === 'legs' && !isLeg) continue;
      var b = bb[n], a = bones[n]; if (!b || !a) continue;
      if (n === 'COG') continue;
      b.quaternion.slerp(_q.set(a[0], a[1], a[2], a[3]), w);
      if (a.length > 4 && n !== 'Hips') b.position.lerp(_v.set(a[4], a[5], a[6]), w);
    }
  }

  function mixStick(k, stick, w) {
    if (!stick) return;
    w = w == null ? 1 : Math.max(0, Math.min(1, w)); if (!(w > 0)) return;
    var A = k.stkA;
    if (!A) {
      A = k.stkA = { a: w, b: {} };
      for (var n in stick) { var v = stick[n]; A.b[n] = { q: new THREE.Quaternion(v[0], v[1], v[2], v[3]), t: new THREE.Vector3(v[4], v[5], v[6]) }; }
    } else {
      for (var n2 in stick) {
        var v2 = stick[n2], c = A.b[n2]; if (!c) continue;
        c.q.slerp(_q.set(v2[0], v2[1], v2[2], v2[3]), w);
        c.t.lerp(_v.set(v2[4], v2[5], v2[6]), w);
      }
      A.a += (1 - A.a) * w;
    }
  }

  function applyCog(k, cog) {
    if (!k || !cog) return;
    var bb = boneMap(k), cogB = bb.COG; if (!cogB) return;
    if (cog.q) cogB.quaternion.set(cog.q[0], cog.q[1], cog.q[2], cog.q[3]);
    cogB.position.set(cog.t[0], cog.t[1], cog.t[2]);
    if (k.m && k.m.updateMatrixWorld) k.m.updateMatrixWorld(true);
    else cogB.updateMatrixWorld(true);
  }

  function pinRoot(k) {
    if (root.BH_R14 && root.BH_R14.pinRoot) { root.BH_R14.pinRoot(k); return; }
    if (!k || k.gk) return;
    var bb = boneMap(k), r = bb && bb.Root; if (!r) return;
    if (!k.rootBind) k.rootBind = { p: new THREE.Vector3(0, 0, 0), q: new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2) };
    r.position.copy(k.rootBind.p);
    _q.copy(k.rootBind.q).invert().multiply(r.quaternion);
    if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
    _e.setFromQuaternion(_q, 'XYZ');
    _e.x = 0; _e.y = 0;
    r.quaternion.copy(k.rootBind.q).multiply(_q2.setFromEuler(_e));
    if (r.scale) r.scale.set(1, 1, 1);
  }

  function smooth(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }

  function outN(p, L) {
    L = L == null ? ((B && B.L) || 2) : L;
    var left = p[0], right = 1 - p[0], bot = p[1] - .05, top = L - .05 - p[1], m = Math.min(left, right, bot, top);
    if (m === left) return [-1, 0];
    if (m === right) return [1, 0];
    if (m === bot) return [0, -1];
    return [0, 1];
  }

  function nearBoard(p, m, L) {
    L = L == null ? ((B && B.L) || 2) : L;
    m = m == null ? .05 : m;
    return p[0] < m || p[0] > 1 - m || p[1] < .05 + m || p[1] > L - .05 - m;
  }

  function yawFor(nx, ny) {
    var an = Math.atan2(-ny, -nx);
    return Math.atan2(-Math.cos(an), Math.sin(an));
  }

  function angLerp(a, b, t) {
    var d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * Math.max(0, Math.min(1, t));
  }

  function forceHit(sim, i, nx, ny) {
    if (!sim || i == null) return null;
    var P = sim.pp ? sim.pp(i) : [0.5, 1];
    var on = (nx != null && ny != null) ? [nx, ny] : outN(P);
    var tang = [-on[1], on[0]];
    sim.bh = sim.bh || [];
    sim.bhT = sim.bhT || [];
    sim.bh[i] = { t: 1e-4, dir: 'Front', slide: 0, glass: 0, nx: on[0], ny: on[1], tx: tang[0], ty: tang[1] };
    sim.bhT[i] = 1e-4;
    return sim.bh[i];
  }

  function maybeLooseHit(sim) {
    if (!BH_ON || !sim || !sim.fx || !sim.hit) return;
    if (!sim.fx[1] || 'CBK'.indexOf(sim.fx[1]) < 0) return;
    var j = sim.hit.j, chk = sim.fx[2], T = B && B.TR;
    if (j == null || j < 0 || !T || !T[j] || (T[j].k !== 'W' && T[j].k !== 'D')) return;
    if (sim.bh && sim.bh[j]) return;
    if (typeof sim.pp !== 'function') return;
    var P = sim.pp(j), Q = (chk >= 0) ? sim.pp(chk) : P;
    if (!P) return;
    var knx = P[0] - Q[0], kny = P[1] - Q[1], km = Math.hypot(knx, kny) || 1;
    knx /= km; kny /= km;
    var on = outN(P), outDot = knx * on[0] + kny * on[1];
    if (outDot > OUTDOT && (nearBoard(P, NEAR) || (sim.bpg && sim.bpg[1] === j))) {
      var tang = [-on[1], on[0]];
      var slide = Math.abs(knx * tang[0] + kny * tang[1]) > .35;
      sim.bh = sim.bh || [];
      sim.bhT = sim.bhT || [];
      sim.bh[j] = { t: 1e-4, dir: 'Front', slide: slide ? 1 : 0, glass: 0, nx: on[0], ny: on[1], tx: tang[0], ty: tang[1] };
      sim.bhT[j] = 1e-4;
    }
  }

  function maybeDemo(sim, dt) {
    if (!BH_DEMO || !sim || !BH_ON) return;
    sim._bh989demo = (sim._bh989demo || 0) + (dt || 0);
    if (sim._bh989demoFired) return;
    if (sim.pz > 0) return;
    if (sim._bh989demo < .55) return;
    var T = B && B.TR, i, best = -1, bestD = 9;
    for (i = 0; i < 12; i++) {
      if (!T || !T[i] || (T[i].k !== 'W' && T[i].k !== 'D')) continue;
      var P = sim.pp(i), L = (B && B.L) || 2;
      var d = Math.min(P[0], 1 - P[0], P[1] - .05, L - .05 - P[1]);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best >= 0) { forceHit(sim, best); sim._bh989demoFired = 1; }
  }

  function playAt(rec, t) {
    if (!CLIP || !CLIP.frames || !CLIP.frames.length) return { A: rec && rec.from, B: null, tw: 1, ph: F0, pose: rec && rec.from };
    /* Map wall-clock t: 0..IN overlaps f1→f2; then 24 fps to f16. */
    var uIn = t <= 0 ? 0 : (t >= IN ? 1 : smooth(t / IN));
    var ph;
    if (t <= IN) ph = F0 + (IMPACT - F0) * (t / Math.max(1e-6, IN));
    else ph = IMPACT + (t - IN) * FPS;
    if (ph > FN) ph = FN;
    var clipPose = sampleClip(CLIP, ph);
    var A, B, tw;
    if (t <= IN) {
      A = rec.from || clipPose; B = clipPose; tw = uIn;
    } else if (ph >= FN - OUT * FPS) {
      var uOut = smooth((ph - (FN - OUT * FPS)) / Math.max(.001, OUT * FPS));
      A = clipPose; B = rec.loco || null; tw = rec.loco ? uOut : 0;
    } else {
      A = clipPose; B = null; tw = 1;
    }
    return { A: A, B: B, tw: tw, ph: ph, pose: (B && tw > 0) ? blendPose(A, B, tw) : A };
  }

  function applyHits(view, st) {
    if (!BH_ON || !view || !view.pl) return;
    loadClip();
    view._bh989 = view._bh989 || [];
    var dt = view.lastDt || view._dt || .016;
    var rd = view.rep && root.BH_RSPD ? root.BH_RSPD : 1;
    var i, p, k, b, rec, hit, pose, bb, tw;
    for (i = 0; i < 12; i++) {
      p = view.pl[i]; k = p && p.userData && p.userData.sk;
      b = st && st.bh && st.bh[i];
      rec = view._bh989[i];
      if (BH_ON && b && b.t && CLIP && (!rec || rec.done) && b.t < .08) {
        rec = view._bh989[i] = {
          t: 0, nx: b.nx, ny: b.ny, dir: 'Front',
          from: snapFrom(k), yaw0: p ? p.rotation.y : 0, done: 0
        };
        if (view.r14Chk) view.r14Chk[i] = null;
      }
      rec = view._bh989[i];
      if (!rec || rec.done) continue;
      if (k && k.r14Pose && !k.r14Pose.bh) rec.loco = blendPose(k.r14Pose.A, k.r14Pose.B, k.r14Pose.tw || 0);
      /* Keep the most recent loco as the blend-out target, but freeze it once out-blend starts so it does not drift. */
      if (rec.outLock) {
        /* already frozen */
      } else if (rec.t + dt * rd > PLAY - OUT - 1e-4) {
        rec.outLock = rec.loco;
      }
      if (rec.outLock) rec.loco = rec.outLock;
      rec.t += dt * rd;
      if (!CLIP) continue;
      if (rec.t >= PLAY) {
        rec.done = 1;
        continue;
      }
      if (!k || k.gk) continue;
      hit = playAt(rec, rec.t);
      pose = hit.pose; tw = hit.tw;
      bb = boneMap(k);
      slerpBones(bb, pose.bones, 1, 'body');
      slerpBones(bb, pose.bones, 1, 'legs');
      mixStick(k, pose.stick, 1);
      applyCog(k, pose.cog);
      pinRoot(k);
      k.r14Pose = { A: hit.A, B: hit.B, tw: (hit.B && hit.tw) ? hit.tw : 1, name: 'boardHitFront', lower: 1, band: 'hold', v: 0, rate: 0, bh: 1, ph: hit.ph };
      if (!view.r14Cog) view.r14Cog = [];
      view.r14Cog[i] = pose.cog;
      rec.yaw = yawFor(rec.nx, rec.ny);
      rec.yawW = rec.t < IN ? smooth(rec.t / IN) : 1;
    }
  }

  function applyYaw(view) {
    if (!view || !view._bh989 || !view.pl) return;
    for (var i = 0; i < 12; i++) {
      var rec = view._bh989[i], p = view.pl[i];
      if (!rec || rec.done || rec.yaw == null || !p) continue;
      var y = angLerp(rec.yaw0, rec.yaw, rec.yawW == null ? 1 : rec.yawW);
      p.rotation.set(0, y, 0);
      if (p.userData && p.userData.fm) p.userData.fm.rotation.y = 0;
    }
  }

  function hookSim() {
    B = root.Bubble;
    if (!BH_ON || !B || !B.Sim || !B.Sim.prototype || B.Sim.prototype._z989) return !!B;
    var S = B.Sim.prototype;
    S._z989 = 1;
    var oStep = S.step;
    S.step = function (dt) {
      var fx0 = this.fx && this.fx[0];
      root.ZTP989.sim = this;
      var r = oStep.call(this, dt);
      if (this.fx && this.fx[0] !== fx0) maybeLooseHit(this);
      maybeDemo(this, dt || 0);
      return r;
    };
    return true;
  }

  function hookView() {
    var R3 = root.Bubble3D;
    if (!R3 || !R3.prototype || R3.prototype._z989) return !!R3;
    R3.prototype._z989 = 1;
    var proto = R3.prototype;
    var oGB = proto.glideBase;
    proto.glideBase = function (st) {
      if (oGB) oGB.call(this, st);
      try { applyHits(this, st); } catch (e) { console.warn('[v0989] board-hit pose', e); }
    };
    var oLP = proto.legPose;
    proto.legPose = function (st, dt) {
      if (oLP) oLP.call(this, st, dt);
      /* Re-assert clip legs after the loco layer, same as a live check clip. */
      if (!BH_ON || !CLIP || !this._bh989) return;
      for (var i = 0; i < 12; i++) {
        var rec = this._bh989[i], k = this.pl[i] && this.pl[i].userData.sk;
        if (!rec || rec.done || !k || k.gk) continue;
        var P = k.r14Pose;
        if (!P || !P.bh || !P.A) continue;
        var bb = boneMap(k);
        slerpBones(bb, P.A.bones, 1, 'legs');
        if (P.B && P.tw > 0) slerpBones(bb, P.B.bones, P.tw, 'legs');
        if (P.A.bones && P.A.bones.Hips) {
          var h = P.A.bones.Hips, hb = bb.Hips;
          if (hb) { hb.quaternion.set(h[0], h[1], h[2], h[3]); }
          if (P.B && P.tw > 0 && P.B.bones && P.B.bones.Hips && hb) hb.quaternion.slerp(_q.set(P.B.bones.Hips[0], P.B.bones.Hips[1], P.B.bones.Hips[2], P.B.bones.Hips[3]), P.tw);
        }
        applyCog(k, this.r14Cog && this.r14Cog[i]);
        pinRoot(k);
      }
    };
    var oPlace = proto.place;
    proto.place = function (st) {
      /* v0.9.88 dropped this return; view3d render does pp = this.place(show); pp[0]
         and Firefox reports "can't access property 0, pp is undefined (line 321)". */
      var pp = oPlace ? oPlace.call(this, st) : null;
      try { applyYaw(this); } catch (e) { console.warn('[v0989] yaw', e); }
      return pp;
    };
    var oRen = proto.render;
    proto.render = function (st, dt, opt) {
      this.lastDt = dt; this._dt = dt;
      loadClip();
      root.ZTP989.view = this; root.ZTP989.st = st;
      var r = oRen.call(this, st, dt, opt);
      return r;
    };
    return true;
  }

  function boot() {
    loadClip();
    hookSim();
    hookView();
    var n = 0;
    var t = setInterval(function () {
      n++;
      hookSim(); hookView();
      if (n > 80) clearInterval(t);
    }, 50);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  root.ZTP989 = {
    on: BH_ON, test: BH_TEST, demo: BH_DEMO,
    in: IN, out: OUT, play: PLAY, impact: IMPACT,
    near: NEAR, outDot: OUTDOT, file: DIR + FILE,
    forceHit: forceHit, loadClip: loadClip,
    sample: function (fr) { return CLIP ? sampleClip(CLIP, fr) : null; },
    clip: function () { return CLIP; },
    poseAt: function (view, i, fr, nx, ny) {
      if (!view || !CLIP) return null;
      var p = view.pl && view.pl[i], k = p && p.userData && p.userData.sk;
      if (!k) return null;
      var pose = sampleClip(CLIP, fr);
      var bb = boneMap(k);
      slerpBones(bb, pose.bones, 1, 'body');
      slerpBones(bb, pose.bones, 1, 'legs');
      mixStick(k, pose.stick, 1);
      applyCog(k, pose.cog);
      pinRoot(k);
      k.r14Pose = { A: pose, B: null, tw: 1, name: 'boardHitFront', lower: 1, band: 'hold', v: 0, rate: 0, bh: 1, ph: fr };
      if (!view.r14Cog) view.r14Cog = [];
      view.r14Cog[i] = pose.cog;
      if (nx != null && ny != null && p) {
        var y = yawFor(nx, ny);
        p.rotation.set(0, y, 0);
        if (p.userData && p.userData.fm) p.userData.fm.rotation.y = 0;
      }
      if (k.m && k.m.updateMatrixWorld) k.m.updateMatrixWorld(true);
      return pose;
    }
  };
})(window);
