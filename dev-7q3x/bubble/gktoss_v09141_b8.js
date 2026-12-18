/* v0.9.141 b8 GOALIE SHOULDER TOSS + PLAYER TOSSED OVER NET + UPSIDE-DOWN AIRBORNE RAGDOLL + NO REFEREE
   From Justin's two Blender animations (exported from read-only copies):
   - Hockey_Goalie__LeftSpinningRoundhouseKick2.blend -> anim/goalie_v02/goalie_toss_v09141_b8.json (f1-18 @ 24 fps)
     f1 ready stance, f5 crouched shoulder forward stick back, f11 full overhead toss, f14 recovery, f18 ready stance.
   - Hockey_Pose_TossedOver_v01.blend -> anim/poses_rig014_v01/player_tossed_v09141_b8.json (f1-6 @ 24 fps; scene 1-10 holds f6)
     f1 gut on goalie shoulder, f4 inverted lift, f6 airborne upside-down over net -> ragdoll handoff.
   Sync: goalie f5..10 maps 1:1 to player f1..6. At player f6 (goalie f10), skater hands off to upside-down airborne ragdoll
   preserving upward/backward momentum over the back of the net, bouncing off glass/boards, landing on ice, and scrambling back to his peg.
   Puck: if tossed player has the puck, goalie catches it in his glove or knocks it away hard (gktosspuck: 0=50/50 mix, 1=glove, 2=knock).
   Trigger: opposing skater rushes into goalie's face / close to net at closing speed >= gktossthr (default 0.42 rink u/s). Slow contact does not trigger.
   Also hides the floating referee across TV, phone, practice, and replays (other characters and bar crowd unchanged).
   Dials (?name= & practice sliders): gktoss 1, gktossfreq 1, gktossthr .42, gktossspd 1, gktossbl 2, gktosspow 1, gktosspuck 0.
   Cost: idle ~10 distance checks/frame (<0.01 ms); active toss ~63 bone slerps + 11 spring ragdoll bones (<0.1 ms/frame). */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, API = root.BH994, THREE = root.THREE;
  if (!R3 || !B || !API || !THREE || R3.prototype._gktoss8) return;
  R3.prototype._gktoss8 = 1;

  // Remove floating referee everywhere (TV, phone, practice, live play, replays)
  R3.prototype.refStep = function () {
    if (this.ref && this.ref.g) this.ref.g.visible = false;
  };

  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }

  var F = B.F141T = {
    gktoss: qn('gktoss', 1),
    gktossfreq: qn('gktossfreq', 1),
    gktossthr: qn('gktossthr', 0.42),
    gktossspd: qn('gktossspd', 1),
    gktossbl: qn('gktossbl', 2),
    gktosspow: qn('gktosspow', 1),
    gktosspuck: qn('gktosspuck', 0),
    gktossdist: qn('gktossdist', 0.115),
    gktosslat: qn('gktosslat', 0.095),
    gktosscd: qn('gktosscd', 1.6),
    log: {
      loadedG: 0, loadedP: 0, start: 0, solo: 0, pair: 0, live: 0, slowSkip: 0,
      handoff: 0, overNet: 0, boardBounce: 0, landed: 0, scramble: 0, done: 0,
      puckGlove: 0, puckKnock: 0, lastPair: null
    }
  };

  var DG = null, DP = null, NBG = 0, NBP = 0, NAMESG = null, NAMESP = null;
  fetch('anim/goalie_v02/goalie_toss_v09141_b8.json?b=91418')
    .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (j) { if (!j || !j.frames) return; DG = API.tossG8 = j; NAMESG = j.bones; NBG = NAMESG.length; F.log.loadedG = j.frames.length; });
  fetch('anim/poses_rig014_v01/player_tossed_v09141_b8.json?b=91418')
    .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (j) { if (!j || !j.frames) return; DP = API.tossP8 = j; NAMESP = j.bones; NBP = NAMESP.length; F.log.loadedP = j.frames.length; });

  function nlerp(a, b, u, out) {
    for (var o = 0; o < a.length; o += 7) {
      var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, x = 0, k;
      for (k = 0; k < 4; k++) { out[o + k] = a[o + k] + (s * b[o + k] - a[o + k]) * u; x += out[o + k] * out[o + k]; }
      x = 1 / Math.sqrt(x || 1);
      for (k = 0; k < 4; k++) out[o + k] *= x;
      for (k = 4; k < 7; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * u;
    }
    return out;
  }
  function clipPose(C, fi, out) {
    var n = C.length - 1, f = Math.max(0, Math.min(n, fi - 1)), i0 = Math.floor(f);
    return nlerp(C[i0], C[Math.min(n, i0 + 1)], f - i0, out);
  }
  function sampleDisp(disp, fi) {
    var n = disp.length - 1, f = Math.max(0, Math.min(n, fi - 1)), i0 = Math.floor(f), i1 = Math.min(n, i0 + 1), u = f - i0;
    return [
      disp[i0][0] + (disp[i1][0] - disp[i0][0]) * u,
      disp[i0][1] + (disp[i1][1] - disp[i0][1]) * u,
      disp[i0][2] + (disp[i1][2] - disp[i0][2]) * u
    ];
  }

  function simOf() { return (root.BHT && root.BHT.sim) || (root.PRAC && root.PRAC.sim) || (root.BHP && root.BHP.sim) || (B.MENU141 && B.MENU141.sim) || null; }
  function oppSkaterFor(team) {
    var TR = B.TR || [], opp = 1 - team;
    for (var i = 0; i < TR.length; i++) if (TR[i] && TR[i].t === opp && TR[i].k === 'C') return i;
    for (var j = 0; j < TR.length; j++) if (TR[j] && TR[j].t === opp && TR[j].k !== 'G') return j;
    return opp === 1 ? 9 : 3;
  }
  function boneMapSk(k) {
    var bb = (k.lb && k.lb.b) || k.r14b || k._tb8;
    if (!bb && (k.m || k.mm)) {
      bb = {};
      (k.m || k.mm).traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; });
      k._tb8 = bb;
    }
    return bb;
  }

  API.tossPlay = function (team) {
    API.tossReq = { mode: 'solo', t: team == null ? 0 : team };
    return true;
  };
  API.tossPair = function (team, opts) {
    opts = opts || {};
    API.tossReq = {
      mode: 'pair',
      t: team == null ? 0 : team,
      skater: opts.skater != null ? opts.skater : null,
      withPuck: opts.withPuck != null ? !!opts.withPuck : true,
      puckMode: opts.puckMode != null ? opts.puckMode : null
    };
    return true;
  };

  var TOSSED = API.tossed8 = {};
  var prevPos = {};
  var gkCool = {};
  var M2R = 0.0591;
  var RAG_BONES = ['Spine1', 'Spine3', 'Neck', 'UpperArm_L', 'LowerArm_L', 'UpperArm_R', 'LowerArm_R', 'Thigh_L', 'Shin_L', 'Thigh_R', 'Shin_R'];
  var RAG_LIM = { Spine1: [.55, .45], Spine3: [.5, .45], Neck: [.65, .7], UpperArm_L: [2.0, 1.2], UpperArm_R: [2.0, 1.2], LowerArm_L: [2.3, .3], LowerArm_R: [2.3, .3], Thigh_L: [1.6, .6], Thigh_R: [1.6, .6], Shin_L: [2.2, .2], Shin_R: [2.2, .2] };
  var HINGE = { LowerArm_L: -1, LowerArm_R: -1, Shin_L: -1, Shin_R: -1 };
  var _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _ax = new THREE.Vector3();

  function getPos(st, idx) {
    var tr = B.TR && B.TR[idx];
    if (!tr) return null;
    var u = (st && st.u && st.u[idx] != null) ? st.u[idx] : 0.5;
    var p = B.pos(tr, u);
    var o = st && st.o && st.o[idx];
    return [p[0] + (o ? o[0] : 0), p[1] + (o ? o[1] : 0), p[0], p[1]];
  }

  function handlePuck(sim, gi, si, sx, face, forceMode) {
    if (!sim) return null;
    var hasPuck = (sim.c === si) || (forceMode != null);
    if (!hasPuck && sim.p) {
      var gq = getPos(sim, gi);
      if (gq && Math.hypot(sim.p[0] - gq[0], sim.p[1] - gq[1]) < 0.085 && sim.c < 0) hasPuck = true;
    }
    if (!hasPuck) return null;
    var pm = forceMode != null ? forceMode : F.gktosspuck;
    var choice = pm === 1 ? 'glove' : pm === 2 ? 'knock' : (Math.random() < 0.5 ? 'glove' : 'knock');
    if (choice === 'glove') {
      sim.c = gi; sim.hold = 0; sim.v = [0, 0]; sim.vz = 0; sim.z = 0.04;
      sim.cool = si; sim.coolT = 0.55;
      F.log.puckGlove++;
    } else {
      var side = sx >= 0.5 ? 1 : -1;
      sim.c = -1;
      sim.v = [side * 1.85, face * 2.15];
      sim.vz = 0.48;
      sim.cool = si; sim.coolT = 0.55;
      F.log.puckKnock++;
    }
    return choice;
  }

  function startPair(v, st, sim, gi, team, si, kind, opts) {
    var gp = getPos(sim || st, gi);
    var gx = gp ? gp[0] : 0.5;
    var gy = gp ? gp[1] : (team === 0 ? 1.83 : 0.17);
    var face = gy < 1 ? 1 : -1;
    var cx = gx;
    var cy = gy + face * 0.032;
    var sp0 = getPos(sim || st, si);
    var startX = sp0 ? sp0[0] : cx;
    var startY = sp0 ? sp0[1] : (cy + face * 0.085);
    var isPrac = /practice/.test(location.pathname);

    if (kind === 'pair') {
      startX = cx;
      startY = cy + face * 0.085;
      if (isPrac && v.pl && v.pl[si]) {
        v.pl[si].visible = true;
        var skm = v.pl[si].userData && v.pl[si].userData.sk;
        if (skm && skm.m) skm.m.visible = true;
      }
      if (opts && opts.withPuck && sim) {
        sim.c = si; sim.hold = 0; sim.v = [0, 0]; sim.vz = 0; sim.z = 0;
        sim.p = [startX, startY - face * 0.02];
      }
    }

    var rec = {
      gi: gi, si: si, team: team, face: face, kind: kind,
      phase: 'approach',
      cx: cx, cy: cy, sx0: startX, sy0: startY,
      rx: startX, ry: startY, h: 0,
      vx: 0, vy: 0, vz: 0,
      gf: 1, pf: 1, t: 0, ragT: 0, landT: 0, scramT: 0,
      puckDone: 0, puckOutcome: null, puckMode: opts && opts.puckMode != null ? opts.puckMode : null,
      overNet: false, boardBounce: false, landed: false,
      peakH: 0, minY: startY, maxY: startY,
      spinAng: 0, spinRate: 7.4, rollAng: 0, rollRate: 0,
      bones: null, buf: null, scramStart: null
    };
    TOSSED[si] = rec;
    F.log.lastPair = {
      gi: gi, si: si, team: team, kind: kind, overNet: false, boardBounce: false,
      landed: false, peakH: 0, puckOutcome: null, done: false
    };
    if (sim) {
      sim.dn = sim.dn || [];
      sim.dn[si] = Math.max(sim.dn[si] || 0, 2.6);
      if (sim.koff) sim.koff[si] = 1;
    }
    return rec;
  }

  // ---------- 1. Goalie pose & live collision trigger ----------
  var oGk = R3.prototype.gkPose;
  R3.prototype.gkPose = function (st, dt) {
    var r = oGk ? oGk.apply(this, arguments) : undefined;
    try {
      if (!DG || !this.pl) return r;
      var rd = Math.min(0.05, Math.max(0, dt || 0));
      var now = this.clock || 0;
      var sim = simOf();
      var sst = sim || st;
      var live = !this.rep && sst && !sst.pg;

      if (live && rd > 1e-4) {
        for (var s0 = 0; s0 < 12; s0++) {
          if (!B.TR[s0] || B.TR[s0].k === 'G') continue;
          var sp = getPos(sst, s0);
          if (!sp) continue;
          var pv = prevPos[s0];
          if (pv && now - pv[2] > 1e-4 && now - pv[2] < 0.25) {
            var ddt = now - pv[2];
            var jdist = Math.hypot(sp[0] - pv[0], sp[1] - pv[1]); if (jdist > 0.22) { prevPos[s0] = [sp[0], sp[1], now, 0, 0]; continue; } var vx = (sp[0] - pv[0]) / ddt, vy = (sp[1] - pv[1]) / ddt;
            pv[3] = pv[3] != null ? pv[3] * 0.55 + vx * 0.45 : vx;
            pv[4] = pv[4] != null ? pv[4] * 0.55 + vy * 0.45 : vy;
            pv[0] = sp[0]; pv[1] = sp[1]; pv[2] = now;
          } else {
            prevPos[s0] = [sp[0], sp[1], now, 0, 0];
          }
        }
      }

      for (var i = 0; i < this.pl.length; i++) {
        var k = this.pl[i] && this.pl[i].userData && this.pl[i].userData.sk;
        if (!k || !k.gk || !k.gk.b || !k.mm) continue;
        var g = k.gk, T = g.t8 || (g.t8 = { on: 0 }), team = i < 6 ? 0 : 1;
        var req = API.tossReq && (API.tossReq.t < 0 || API.tossReq.t === team) ? API.tossReq : null;
        var kickOn = g.k6 && g.k6.on;
        var snapOn = g.s122 && g.s122.on;

        if (!T.on && (req || (live && F.gktoss > 0 && F.gktossfreq > 0 && !kickOn && !snapOn && !(sst.dn && sst.dn[i] > 0) && now >= (gkCool[i] || 0)))) {
          var trig = false, kind = '', pairSi = -1, reqOpts = null;
          if (req) {
            trig = true; kind = req.mode; reqOpts = req;
            if (kind === 'pair') pairSi = req.skater != null ? req.skater : oppSkaterFor(team);
            API.tossReq = null;
          } else {
            var gp = getPos(sst, i);
            if (gp) {
              var gx = gp[0], gy = gp[1], face = gy < 1 ? 1 : -1;
              for (var s = 0; s < 12; s++) {
                if (!B.TR[s] || B.TR[s].k === 'G' || B.TR[s].t === team) continue;
                if (TOSSED[s] || (sst.dn && sst.dn[s] > 0)) continue;
                if (this.ftIdx && this.ftIdx[s] != null) continue;
                var pv2 = prevPos[s]; if (!pv2) continue;
                var sx = pv2[0], sy = pv2[1], svy = pv2[4] || 0;
                var dyF = (sy - gy) * face;
                var dx = Math.abs(sx - gx);
                var vToward = -svy * face;
                if (dyF > -0.025 && dyF < F.gktossdist && dx < F.gktosslat) {
                  var checking = !!(sst.sn && sst.sn[s] > 0);
                  var effSpeed = vToward + (checking ? 0.14 : 0);
                  if (effSpeed >= F.gktossthr) {
                    if (Math.random() <= F.gktossfreq) { trig = true; kind = 'live'; pairSi = s; break; }
                  } else if (vToward > 0.04 && dyF < 0.075) {
                    F.log.slowSkip++;
                  }
                }
              }
            }
          }
          if (trig) {
            T.on = 1; T.t = 0; T.fi = 1; T.kind = kind; T.preview = (kind !== 'live');
            T.pairSi = pairSi;
            gkCool[i] = now + F.gktosscd;
            F.log.start++;
            if (kind === 'solo') F.log.solo++;
            else if (kind === 'pair') F.log.pair++;
            else F.log.live++;
            if (pairSi >= 0 && DP) startPair(this, st, sim, i, team, pairSi, kind, reqOpts);
          }
        }

        if (!T.on) continue;
        if ((this.rep && !T.preview) || k.pegged || (this.ftIdx && this.ftIdx[i] != null)) { T.on = 0; continue; }

        T.t += rd;
        var spd = Math.max(0.25, F.gktossspd);
        T.fi = 1 + T.t * 24 * spd;
        var bl = Math.max(1e-3, F.gktossbl / 24 / spd), w = Math.min(1, T.t / bl);
        if (T.fi > 15.5) w = Math.min(w, Math.max(0, (18 - T.fi) / 2.5));
        if (T.fi >= 18) {
          T.on = 0;
          API.tossState = API.tossState || [];
          API.tossState[i] = { on: 0, fi: 18, kind: T.kind };
          continue;
        }
        API.tossState = API.tossState || [];
        API.tossState[i] = { on: 1, fi: +T.fi.toFixed(2), w: +w.toFixed(2), kind: T.kind, pairSi: T.pairSi };

        var cur = T.buf || (T.buf = new Float32Array(NBG * 7));
        clipPose(DG.frames, T.fi, cur);
        for (var bi = 0, o = 0; bi < NBG; bi++, o += 7) {
          var b = g.b[NAMESG[bi]]; if (!b) continue;
          _q.set(cur[o], cur[o + 1], cur[o + 2], cur[o + 3]);
          if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
          b.quaternion.slerp(_q, w);
          b.position.set(
            b.position.x + (cur[o + 4] - b.position.x) * w,
            b.position.y + (cur[o + 5] - b.position.y) * w,
            b.position.z + (cur[o + 6] - b.position.z) * w
          );
        }
        k.mm.updateMatrixWorld(true);
        if (T.pairSi >= 0 && TOSSED[T.pairSi]) TOSSED[T.pairSi].gf = T.fi;
      }
    } catch (e) {
      if (!F.err) { F.err = String((e && e.stack) || e); try { console.error('[b8 toss gk]', e); } catch (e2) {} }
    }
    return r;
  };

  // ---------- 2. Skater synchronized toss + airborne upside-down ragdoll + scramble (runs in place(), BEFORE gl.render!) ----------
  function initRagdollBones(bb, rec) {
    rec.bones = {};
    var seed = 1 + ((rec.si * 9173 + Math.round(rec.t * 1000)) % 2000000);
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    RAG_BONES.forEach(function (nm) {
      var b = bb && bb[nm]; if (!b) return;
      rec.bones[nm] = {
        q0: b.quaternion.clone(),
        a: [0, 0, 0],
        w: [(rnd() - 0.5) * 9, (rnd() - 0.5) * 5, (rnd() - 0.5) * 9]
      };
    });
  }

  function stepRagdollBones(bb, rec, dt, blend) {
    if (!bb || !rec.bones) return;
    for (var n = 0; n < RAG_BONES.length; n++) {
      var nm = RAG_BONES[n], b = bb[nm], bs = rec.bones[nm];
      if (!b || !bs) continue;
      var L = RAG_LIM[nm], tgt = [0, 0, 0];
      if (/UpperArm/.test(nm)) { tgt[0] = -0.65; tgt[2] = (nm.slice(-1) === 'L' ? 1 : -1) * 0.65; }
      else if (/LowerArm/.test(nm)) tgt[0] = -0.7;
      else if (/Thigh/.test(nm)) tgt[0] = 0.45;
      else if (/Shin/.test(nm)) tgt[0] = -0.8;
      else if (nm === 'Neck') tgt[0] = -0.35;
      for (var c = 0; c < 3; c++) {
        var acc = (tgt[c] - bs.a[c]) * 32 - bs.w[c] * 6;
        bs.w[c] += acc * dt;
        bs.a[c] += bs.w[c] * dt;
      }
      if (HINGE[nm]) {
        if (bs.a[0] > 0.05) { bs.a[0] = 0.05; if (bs.w[0] > 0) bs.w[0] *= -0.25; }
        if (bs.a[0] < -L[0]) { bs.a[0] = -L[0]; bs.w[0] *= -0.25; }
        bs.a[1] = cl(bs.a[1], -L[1], L[1]);
        bs.a[2] = cl(bs.a[2], -0.3, 0.3);
      } else {
        var sw = Math.hypot(bs.a[0], bs.a[2]);
        if (sw > L[0]) { var sc = L[0] / sw; bs.a[0] *= sc; bs.a[2] *= sc; bs.w[0] *= -0.25; bs.w[2] *= -0.25; }
        bs.a[1] = cl(bs.a[1], -L[1], L[1]);
      }
      _e.set(bs.a[0], bs.a[1], bs.a[2], 'XYZ');
      _q2.setFromEuler(_e);
      _q.copy(bs.q0).multiply(_q2);
      if (blend >= 0.999) b.quaternion.copy(_q);
      else b.quaternion.slerp(_q, blend);
    }
  }

  function applyTossClipToSkater(bb, cur, w) {
    if (!bb || !NAMESP) return;
    for (var bi = 0, o = 0; bi < NBP; bi++, o += 7) {
      var nm = NAMESP[bi];
      if (nm === 'Root') continue;
      var b = bb[nm]; if (!b) continue;
      _q.set(cur[o], cur[o + 1], cur[o + 2], cur[o + 3]);
      if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
      if (w >= 0.999) b.quaternion.copy(_q);
      else b.quaternion.slerp(_q, w);
      if (nm === 'COG') {
        if (w >= 0.999) b.position.set(cur[o + 4], cur[o + 5], cur[o + 6]);
        else b.position.set(
          b.position.x + (cur[o + 4] - b.position.x) * w,
          b.position.y + (cur[o + 5] - b.position.y) * w,
          b.position.z + (cur[o + 6] - b.position.z) * w
        );
      }
    }
  }

  var oPlace = R3.prototype.place;
  if (oPlace) R3.prototype.place = function (st) {
    var r = oPlace.apply(this, arguments);
    try {
      if (this.ref && this.ref.g) this.ref.g.visible = false;
      if (!DP || !this.pl) return r;
      var rd = Math.min(0.05, Math.max(0, this._dt || (1 / 60)));
      var sim = simOf();
      var sst = sim || st;
      var L = B.L || 2.0;
      var GY = 0.128, GW = 0.06;

      for (var key in TOSSED) {
        var rec = TOSSED[key]; if (!rec) continue;
        var si = rec.si, p = this.pl[si];
        if (!p) { delete TOSSED[key]; continue; }
        var k = p.userData && p.userData.sk;
        var bb = k ? boneMapSk(k) : null;
        var face = rec.face;
        var yaw = face > 0 ? Math.PI : 0;

        if (B.RAG135 && B.RAG135.active && B.RAG135.active[si]) delete B.RAG135.active[si];

        rec.t += rd;
        var spd = Math.max(0.25, F.gktossspd);
        var gkP = this.pl[rec.gi], gkSk = gkP && gkP.userData && gkP.userData.sk;
        var gkT = gkSk && gkSk.gk && gkSk.gk.t8;
        if (gkT && gkT.on) rec.gf = gkT.fi;
        else rec.gf += rd * 24 * spd;

        if (rec.phase === 'approach') {
          var uA = cl((rec.gf - 1) / 4, 0, 1);
          rec.rx = rec.sx0 + (rec.cx - rec.sx0) * uA;
          rec.ry = rec.sy0 + (rec.cy - rec.sy0) * uA;
          rec.h = 0;
          p.visible = true;
          if (k && k.m) k.m.visible = true;
          p.position.set(rec.ry, 0, rec.rx);
          p.rotation.set(0, yaw, 0);

          if (rec.gf >= 3.5 && bb) {
            var bw = cl((rec.gf - 3.5) / 1.5, 0, 1);
            var buf0 = rec.buf || (rec.buf = new Float32Array(NBP * 7));
            clipPose(DP.frames, 1, buf0);
            applyTossClipToSkater(bb, buf0, bw);
          }

          if (!rec.puckDone && rec.gf >= 4.5) {
            rec.puckDone = 1;
            rec.puckOutcome = handlePuck(sim, rec.gi, si, rec.rx, face, rec.puckMode);
            if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.puckOutcome = rec.puckOutcome;
          }

          if (rec.gf >= 5) { rec.phase = 'lift'; rec.pf = 1; }
        }

        if (rec.phase === 'lift') {
          rec.pf = cl(1 + (rec.gf - 5), 1, 6);
          var d = sampleDisp(DP.disp, rec.pf);
          rec.rx = rec.cx + d[0] * M2R;
          rec.ry = rec.cy - face * (d[1] * M2R);
          rec.h = d[2] * M2R;
          if (rec.h > rec.peakH) rec.peakH = rec.h;
          if (rec.ry < rec.minY) rec.minY = rec.ry;
          if (rec.ry > rec.maxY) rec.maxY = rec.ry;

          p.visible = true;
          if (k && k.m) k.m.visible = true;
          p.position.set(rec.ry, 0, rec.rx);
          p.rotation.set(0, yaw, 0);

          var buf1 = rec.buf || (rec.buf = new Float32Array(NBP * 7));
          clipPose(DP.frames, rec.pf, buf1);
          applyTossClipToSkater(bb, buf1, 1);

          if (!rec.puckDone) {
            rec.puckDone = 1;
            rec.puckOutcome = handlePuck(sim, rec.gi, si, rec.rx, face, rec.puckMode);
            if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.puckOutcome = rec.puckOutcome;
          }

          if (rec.pf >= 6) {
            rec.phase = 'ragdoll';
            rec.ragT = 0;
            var pow = Math.max(0.4, F.gktosspow);
            rec.vy = -face * 0.78 * pow;
            rec.vx = (rec.rx >= 0.5 ? 0.16 : -0.16) * pow;
            rec.vz = 0.22 * pow;
            rec.spinAng = 0;
            rec.spinRate = 7.6 * pow;
            rec.rollAng = 0;
            rec.rollRate = (rec.vx >= 0 ? 1.8 : -1.8) * pow;
            initRagdollBones(bb, rec);
            F.log.handoff++;
          }
        } else if (rec.phase === 'ragdoll') {
          rec.ragT += rd;
          if (!rec.landed) {
            rec.vz -= 1.65 * rd;
            rec.rx += rec.vx * rd;
            rec.ry += rec.vy * rd;
            rec.h += rec.vz * rd;
            rec.spinAng += rec.spinRate * rd;
            rec.rollAng += rec.rollRate * rd;

            if (rec.h > rec.peakH) rec.peakH = rec.h;
            if (rec.ry < rec.minY) rec.minY = rec.ry;
            if (rec.ry > rec.maxY) rec.maxY = rec.ry;

            if (!rec.overNet && ((face > 0 && rec.ry < GY) || (face < 0 && rec.ry > L - GY))) {
              rec.overNet = true;
              F.log.overNet++;
              if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.overNet = true;
            }

            var overNetY = face > 0 ? (rec.ry < GY && rec.ry > GY - 0.048) : (rec.ry > L - GY && rec.ry < L - GY + 0.048);
            if (overNetY && Math.abs(rec.rx - 0.5) < GW && rec.h < 0.074) {
              rec.h = 0.074;
              if (rec.vz < 0) rec.vz = Math.max(0.08, -rec.vz * 0.45);
              rec.vy *= 0.92;
            }

            if (rec.ry < 0.032) {
              rec.ry = 0.032; rec.vy = Math.abs(rec.vy) * 0.52; rec.vx += (rec.rx >= 0.5 ? 0.18 : -0.18);
              rec.spinRate *= -0.5;
              if (!rec.boardBounce) { rec.boardBounce = true; F.log.boardBounce++; if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.boardBounce = true; }
            } else if (rec.ry > L - 0.032) {
              rec.ry = L - 0.032; rec.vy = -Math.abs(rec.vy) * 0.52; rec.vx += (rec.rx >= 0.5 ? 0.18 : -0.18);
              rec.spinRate *= -0.5;
              if (!rec.boardBounce) { rec.boardBounce = true; F.log.boardBounce++; if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.boardBounce = true; }
            }
            if (rec.rx < 0.042) {
              rec.rx = 0.042; rec.vx = Math.abs(rec.vx) * 0.52;
              if (!rec.boardBounce) { rec.boardBounce = true; F.log.boardBounce++; if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.boardBounce = true; }
            } else if (rec.rx > 0.958) {
              rec.rx = 0.958; rec.vx = -Math.abs(rec.vx) * 0.52;
              if (!rec.boardBounce) { rec.boardBounce = true; F.log.boardBounce++; if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.boardBounce = true; }
            }

            var ex = (rec.rx - 0.5) / 0.47, ey = (rec.ry - 1.0) / 0.97, er = ex * ex + ey * ey;
            if (er > 1) {
              var inv = 1 / Math.sqrt(er);
              rec.rx = 0.5 + ex * inv * 0.468; rec.ry = 1.0 + ey * inv * 0.968;
              var nx = ex / 0.47, ny = ey / 0.97, nm = Math.hypot(nx, ny) || 1; nx /= nm; ny /= nm;
              var vn = rec.vx * nx + rec.vy * ny;
              if (vn > 0) { rec.vx -= 1.52 * vn * nx; rec.vy -= 1.52 * vn * ny; }
              if (!rec.boardBounce) { rec.boardBounce = true; F.log.boardBounce++; if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.boardBounce = true; }
            }

            if (rec.h <= 0.016) {
              rec.h = 0.016;
              if (Math.abs(rec.vz) > 0.22) {
                rec.vz = Math.abs(rec.vz) * 0.28; rec.vx *= 0.72; rec.vy *= 0.72; rec.spinRate *= 0.4;
              } else {
                rec.vz = 0; rec.landed = true; rec.landT = 0; F.log.landed++;
                if (F.log.lastPair && F.log.lastPair.si === si) { F.log.lastPair.landed = true; F.log.lastPair.peakH = +rec.peakH.toFixed(3); }
              }
            }
          } else {
            rec.landT += rd;
            var drag = Math.exp(-rd * 5.0);
            rec.vx *= drag; rec.vy *= drag;
            rec.rx = cl(rec.rx + rec.vx * rd, 0.045, 0.955);
            rec.ry = cl(rec.ry + rec.vy * rd, 0.035, L - 0.035);
            rec.spinRate *= Math.exp(-rd * 8);
            rec.spinAng += rec.spinRate * rd;
            if (rec.landT >= 0.45) {
              rec.phase = 'scramble'; rec.scramT = 0; rec.scramStart = [rec.rx, rec.ry, rec.h]; F.log.scramble++;
            }
          }

          p.visible = true;
          if (k && k.m) k.m.visible = true;
          if (bb) {
            var buf6 = rec.buf || (rec.buf = new Float32Array(NBP * 7));
            clipPose(DP.frames, 6, buf6);
            applyTossClipToSkater(bb, buf6, 1);
            if (bb.COG) bb.COG.position.set(0, 0, 0.45);
            stepRagdollBones(bb, rec, rd, 1);
          }
          p.position.set(rec.ry, Math.max(0, rec.h - 0.026), rec.rx);
          p.rotation.set(0, yaw, 0);
          _ax.set(0, 0, 1);
          _q.setFromAxisAngle(_ax, face > 0 ? rec.spinAng : -rec.spinAng);
          p.quaternion.multiply(_q);
          _ax.set(1, 0, 0);
          _q2.setFromAxisAngle(_ax, rec.rollAng);
          p.quaternion.multiply(_q2);
        } else if (rec.phase === 'scramble') {
          rec.scramT += rd;
          var dur = 0.85, uS = cl(rec.scramT / dur, 0, 1), ease = uS * uS * (3 - 2 * uS);
          var tr = B.TR[si];
          var peg = tr ? B.pos(tr, (sst && sst.u && sst.u[si] != null) ? sst.u[si] : 0.5) : [0.5, face > 0 ? 0.4 : 1.6];
          var tx = peg[0], ty = peg[1];
          if (rec.kind === 'pair' && /practice/.test(location.pathname)) {
            tx = rec.cx + (rec.scramStart[0] >= 0.5 ? 0.14 : -0.14);
            ty = rec.cy + face * 0.16;
          }
          var behind = face > 0 ? (rec.scramStart[1] < GY) : (rec.scramStart[1] > L - GY);
          var sideOut = rec.scramStart[0] >= 0.5 ? Math.max(rec.scramStart[0], 0.5 + GW + 0.045) : Math.min(rec.scramStart[0], 0.5 - GW - 0.045);
          if (behind && uS < 0.55) {
            var u1 = uS / 0.55;
            rec.rx = rec.scramStart[0] + (sideOut - rec.scramStart[0]) * u1;
            rec.ry = rec.scramStart[1] + ((face > 0 ? GY + 0.03 : L - GY - 0.03) - rec.scramStart[1]) * u1;
          } else {
            var u2 = behind ? (uS - 0.55) / 0.45 : ease;
            var sx2 = behind ? sideOut : rec.scramStart[0];
            var sy2 = behind ? (face > 0 ? GY + 0.03 : L - GY - 0.03) : rec.scramStart[1];
            rec.rx = sx2 + (tx - sx2) * u2;
            rec.ry = sy2 + (ty - sy2) * u2;
          }
          rec.h = Math.max(0, (1 - ease) * 0.016);
          p.visible = true;
          if (k && k.m) k.m.visible = true;
          p.position.set(rec.ry, 0, rec.rx);
          _q.setFromEuler(_e.set(0, yaw, 0));
          p.quaternion.slerp(_q, Math.min(1, ease * 1.4));
          if (bb) stepRagdollBones(bb, rec, rd, Math.max(0, 1 - ease * 1.3));

          if (uS >= 1) {
            if (sim && sim.o && sim.o[si]) { sim.o[si][0] = 0; sim.o[si][1] = 0; }
            if (sim && sim.dn) sim.dn[si] = 0;
            if (sim && sim.koff) sim.koff[si] = 0;
            F.log.done++;
            if (F.log.lastPair && F.log.lastPair.si === si) {
              F.log.lastPair.done = true;
              F.log.lastPair.peakH = +rec.peakH.toFixed(3);
              F.log.lastPair.minY = +rec.minY.toFixed(3);
              F.log.lastPair.maxY = +rec.maxY.toFixed(3);
            }
            delete TOSSED[key];
            continue;
          }
        }

        if (sim && sim.o && sim.o[si] && B.TR[si]) {
          var pegNow = B.pos(B.TR[si], sim.u[si]);
          sim.o[si][0] = rec.rx - pegNow[0];
          sim.o[si][1] = rec.ry - pegNow[1];
        }
      }
    } catch (e) {
      if (!F.err) { F.err = String((e && e.stack) || e); try { console.error('[b8 toss place]', e); } catch (e2) {} }
    }
    return r;
  };

  // ---------- 3. Practice preview buttons ----------
  if (/practice/.test(location.pathname)) {
    var mk = function () {
      var d = document.createElement('div');
      d.id = 'gkt8';
      d.style.cssText = 'position:fixed;right:8px;top:52%;z-index:86;display:flex;gap:6px;flex-wrap:wrap;max-width:270px;justify-content:flex-end;font:700 12px system-ui';
      var puckLabel = function () { return F.gktosspuck === 1 ? 'Toss puck: glove' : F.gktosspuck === 2 ? 'Toss puck: knock' : 'Toss puck: mix'; };
      var bs = [
        ['Goalie toss', function () { var t = (root.PRAC && root.PRAC.gi != null && B.TR[root.PRAC.gi]) ? B.TR[root.PRAC.gi].t : 1; API.tossPlay(t); }],
        ['Paired toss', function () { var t = (root.PRAC && root.PRAC.gi != null && B.TR[root.PRAC.gi]) ? B.TR[root.PRAC.gi].t : 1; API.tossPair(t, { withPuck: true }); }],
        [puckLabel(), function (e) { F.gktosspuck = (F.gktosspuck + 1) % 3; e.textContent = puckLabel(); }]
      ];
      bs.forEach(function (b) {
        var e = document.createElement('button');
        e.textContent = b[0];
        e.className = 'gkt8';
        e.style.cssText = 'padding:8px 11px;border-radius:16px;border:2px solid #7dffb0;background:#0d261a;color:#7dffb0;cursor:pointer';
        e.addEventListener('click', function (ev) { ev.stopPropagation(); b[1](e); });
        d.appendChild(e);
      });
      document.body.appendChild(d);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mk);
    else mk();
  }
})(window);
