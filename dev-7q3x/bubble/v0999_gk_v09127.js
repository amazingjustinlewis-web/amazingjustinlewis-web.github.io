/* v0.9.99 copy of v0994.js: pose ease (CFG.ease), high catch (mode 7 -> J_tallStretch, 1-2 frames), feet shuffle (visual only).
   v0.9.94: Justin's goalie pose library, first pass.
   anim/goalie_v02/goalie_lib_v0994.json (from his Blender files, exported from temp copies):
     ready  = IntenseIntimidatingReady loop frames 1-59 (24 fps, frame 60 dropped so the loop has no double frame)
     J_tallStretch / J_jumpRise / J_jumpTop / J_wideCrouch / J_lowCrouch / J_land / J_landBounce / J_landSettle / J_settled = MaxTallStretch_Land f1,6,8,10,12,14,17,20,28
     J_archHeadToSkates / J_sprawlFeetBack / J_verticalArch / J_fiveHoleStretchBack / J_kneeHipsUpStickHigh / J_maxReachGlove = StretchBack f4,5,8,12,16,30
   Every pose is re-centred so the pelvis (Hips) sits over the model origin (pelvis = root; Blender -Y forward = model +Z).
   Layer runs after the GM2 goalie each frame and blends freely between any of them:
     - neutral/ready moves: the Ready loop (full weight at medium range, lighter when the puck is far); rising intensity mixes in the
       deeper landing/crouch stances; quick-recovering fatigue (decays in ~2 s) pulls him back toward plain Ready and slows the return.
     - save moves (pad, low block, launch, post): picks the pose whose glove / blocker / stick point is nearest the puck's side and height
       (fatigue penalises the most athletic ones); puck behind him in the crease picks the scramble/stretch-back poses. Holds briefly, then eases back.
     - smother / claw (non-ready bhSlot) / fights / pegged: the layer fades out and the old goalie owns him.
   Pads are left slightly in the ice (Justin will refit). Goalie gear: goalie_gear_v02.glb (stick pieces scale-applied, parented to CTRL_stick).
   ?goalieposes=0 = old goalie (v01 gear, no layer, old collider names). ?nets=h,w see sim_v0994.js.
   Test hook: BH994.force = 'J_maxReachGlove' (or 'ready') holds a pose on both goalies; BH994.force = null releases. */
(function (root) {
  'use strict';
  var Q = location.search, ON = !/[?&]goalieposes=0/.test(Q), R3 = root.Bubble3D;
  if (!R3) return;
  if (ON && R3.GGEAR) R3.GGEAR.url = 'goalie_gear_v02.glb?b=994';
  var qn107 = function (k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; };
  var CFG = { snap: qn107('gsnap', 1.4), hold: qn107('ghold', 1.5), ease: .35, shuf: 1, shufAmp: .035, rateIn: 10, rateOut: 3.4, wFar: .5, mid: 12, far: 22, holdT: .4, fUp: .3, fTau: 2.1, lookW: .35, saveW: .9, hotMax: .75 };
  var API = root.BH994 = { on: ON, cfg: CFG, lib: null, force: null, st: [], hitN: 0, hitLog: [], dbg: 0, ver: 115, tq: [], gloveN: 0, lungeN: { L: 0, R: 0 }, lgLog: [] };
  var LIB = null, NB = 0, NAMES = null;
  if (ON) fetch('anim/goalie_v02/goalie_lib_v09114.json?b=9114').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (j) { if (!j || !j.bones) return; LIB = API.lib = j; NAMES = j.bones; NB = NAMES.length; });
  var LUN = null;   // v0.9.117 High Lunge clip (L + mirrored R); the sim reads glove / root from Bubble.GLUNGE.d
  if (ON) fetch('anim/goalie_v02/goalie_lunge_v09116.json?b=9117').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (j) { if (!j || !j.L || !j.L.frames) return; LUN = API.lunge = j; if (root.Bubble && root.Bubble.GLUNGE) root.Bubble.GLUNGE.d = j; });
  var REACH = ['G_stretchLowL', 'G_stretchLowR', 'G_stretchHighL', 'G_stretchHighR', 'J_maxReachGlove', 'J_kneeHipsUpStickHigh', 'J_tallStretch', 'J_verticalArch', 'J_fiveHoleStretchBack', 'J_jumpTop', 'J_jumpRise', 'J_wideCrouch', 'J_lowCrouch', 'J_land'];
  var ATHL = { G_stretchLowL: 1, G_stretchLowR: 1, G_stretchHighL: .9, G_stretchHighR: .9, J_maxReachGlove: 1, J_tallStretch: 1, J_verticalArch: 1, J_kneeHipsUpStickHigh: .7, J_fiveHoleStretchBack: .8, J_jumpTop: .6, J_archHeadToSkates: 1, J_sprawlFeetBack: 1 };
  var SCRAMBLE = ['J_sprawlFeetBack', 'J_archHeadToSkates', 'J_fiveHoleStretchBack'];
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mix(a, b, u, out) {   // per-bone nlerp (quat) + lerp (pos) of flat [qx,qy,qz,qw,px,py,pz] arrays
    for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, x = 0, k;
      for (k = 0; k < 4; k++) { out[o + k] = a[o + k] + (s * b[o + k] - a[o + k]) * u; x += out[o + k] * out[o + k]; }
      x = 1 / Math.sqrt(x || 1); for (k = 0; k < 4; k++) out[o + k] *= x;
      for (k = 4; k < 7; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * u; }
    return out; }
  function readyAt(t, out) { var R = LIB.ready, n = R.length, x = ((t * LIB.fps) % n + n) % n, i0 = Math.floor(x); return mix(R[i0], R[(i0 + 1) % n], x - i0, out); }
  function pickReach(px, py, pz, F, last, tm) {
    // v0.9.117 wide lateral reach: puck (or its predicted arrival, tm = model-space x metres) far to one side -> long stretch across the net, low vs high by puck height. +X = his left.
    var GS = root.Bubble && root.Bubble.GSTR;
    if (GS && GS.on > 0 && LIB.poses.G_stretchLowL) { var wx = (tm != null && Math.abs(tm) > Math.abs(px)) ? tm : px;
      if (Math.abs(wx) > GS.w) return 'G_stretch' + (py < GS.h ? 'Low' : 'High') + (wx > 0 ? 'L' : 'R'); }
    if (pz < -.15 && py < .7) return SCRAMBLE[(Math.abs(px) > .45 ? 2 : py < .25 ? 1 : 0)];
    var best = null, bd = 1e9;
    for (var i = 0; i < REACH.length; i++) { var P = LIB.poses[REACH[i]]; if (!P) continue; var m = P.m, d = 1e9;
      ['glove', 'blocker', 'blade'].forEach(function (k) { var v = m[k]; if (v) d = Math.min(d, Math.hypot(px - v[0], (py - v[1]) * 1.2)); });
      d += (ATHL[REACH[i]] || 0) * F * .6 + (REACH[i] === last ? .12 : 0);
      if (d < bd) { bd = d; best = REACH[i]; } }
    return best; }
  var _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _dq = new THREE.Quaternion();
  function shuffleFeet(view, k, g, S, i, rd) {
    var sh = S.sh || (S.sh = { t: Math.random() * 2, L: { c: 0, g: 0, n: .3 + Math.random() }, R: { c: 0, g: 0, n: .8 + Math.random() }, px: null, mv: 0 });
    var pp = view.pl[i].position; if (sh.px) { var sp = Math.hypot(pp.x - sh.px[0], pp.z - sh.px[1]) / Math.max(1e-3, rd); sh.mv += (Math.min(1, sp / .35) - sh.mv) * Math.min(1, rd * 6); } sh.px = [pp.x, pp.z]; sh.t += rd;
    var amp = CFG.shufAmp * (this_w(S));
    ['L', 'R'].forEach(function (sd) {
      var f = sh[sd]; if (sh.t >= f.n) { f.g = Math.random() < .3 ? 0 : (Math.random() * 2 - 1) * amp; f.n = sh.t + (.35 + Math.random() * 1.3) * (1 - .55 * sh.mv); }
      f.c += (f.g - f.c) * (1 - Math.exp(-rd * 16));
      var th = g.b['Thigh_' + sd], ft = g.b['Foot_' + sd]; if (!th || !ft || Math.abs(f.c) < 1e-4 || !th.parent) return;
      k.mm.updateMatrixWorld(true); ft.getWorldQuaternion(_qf);
      k.mm.getWorldQuaternion(_qa); _a.set(0, 0, 1).applyQuaternion(_qa); th.parent.getWorldQuaternion(_qb); _a.applyQuaternion(_qb.invert());
      _dq.setFromAxisAngle(_a, f.c); th.quaternion.premultiply(_dq); k.mm.updateMatrixWorld(true);
      ft.parent.getWorldQuaternion(_qb); ft.quaternion.copy(_qb.invert().multiply(_qf));
    });
    k.mm.updateMatrixWorld(true);
  }
  function this_w(S) { return Math.max(0, Math.min(1, S.w)); }
  // ---- v0.9.117 GOALIE HIT (ReadyStance f11 wind-up -> f14 strike -> f18 follow-through -> f27 coiled horse stance)
  // Triggered by the sim (snap.gh serial). From ANY visible pose (kneeling, standing, jump landing) the actual bone pose is captured, blended over ?ghitbl frames (3) into f11,
  // then the per-frame samples of his keyed clip play (?ghitspd), hold the coil, and ease back to Ready (?ghitout frames). Pose sampling only (63 bones x lerp), no extra meshes.
  function ss(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }
  function GHd() { return (root.Bubble && root.Bubble.GHIT) || { spd: 1, bl: 3, out: 8, hold: .25 }; }
  function capture(g, S) {
    var f = new Float32Array(NB * 7); for (var bj = 0, o = 0; bj < NB; bj++, o += 7) { var b = g.b[NAMES[bj]]; if (!b) { f[o + 3] = 1; continue; } f[o] = b.quaternion.x; f[o + 1] = b.quaternion.y; f[o + 2] = b.quaternion.z; f[o + 3] = b.quaternion.w; f[o + 4] = b.position.x; f[o + 5] = b.position.y; f[o + 6] = b.position.z; }
    S.hit = { t: 0, from: f, ph: 'in' }; API.hitN++; API.hitLog.push({ ev: 'start', hot: S.hot, t: +(S.hitClk || 0).toFixed(2) }); if (API.hitLog.length > 400) API.hitLog.shift();
  }
  function hitFrame(view, k, g, S, i, rd, clock, save, mode) {
    var H = LIB.hit; if (!H || !H.frames || !H.frames.length) { S.hit = null; return false; }
    var D = GHd(), spd = Math.max(.1, D.spd || 1), bl = Math.max(0, D.bl == null ? 3 : D.bl), fps = H.fps || 24, blT = bl / fps / spd, nC = H.frames.length, lastF = nC - 1, clipLen = lastF / (fps * spd);
    var outT = Math.max(1, D.out == null ? 8 : D.out) / fps / spd, holdT = Math.max(0, D.hold == null ? .25 : D.hold), T = S.hit; T.t += rd;
    if (!S.cur) S.cur = new Float32Array(S.tgt);
    var tgt = S.tgt, prev = API.dbg ? new Float32Array(S.cur) : null;
    if (blT > 0 && T.t < blT) { T.ph = 'in'; mix(T.from, H.frames[0], ss(T.t / blT), tgt); }
    else {
      var ct = T.t - blT, fi = ct * fps * spd;
      if (fi <= lastF) { T.ph = 'play'; var i0 = Math.min(lastF - 1, Math.max(0, Math.floor(fi))); mix(H.frames[i0], H.frames[Math.min(lastF, i0 + 1)], Math.min(1, fi - i0), tgt); }
      else if (ct - clipLen < holdT) { T.ph = 'hold'; tgt.set(H.frames[lastF]); }
      else {
        var u = (ct - clipLen - holdT) / outT, rdy = readyAt(clock + S.ph, S.tmp); T.ph = 'out'; T.u = Math.min(1, u);
        // a shot arriving while he is coiled: hand over to the save logic from the pose he is in now
        if (save && mode !== 5 && mode !== 8 && u < .85) { S.hit = null; S.ezHot = null; S.ez = null; API.hitLog.push({ ev: 'cancel', t: +u.toFixed(2) }); return false; }
        mix(H.frames[lastF], rdy, ss(u), tgt);
        if (u >= 1) { S.hit = null; S.hot = null; S.ezHot = null; S.ez = null; API.hitLog.push({ ev: 'end' }); }
      }
    }
    if (prev) { var md = 0; for (var q = 0; q < tgt.length; q++) { var d = Math.abs(tgt[q] - prev[q]); if (q % 7 > 3) d *= .5; if (d > md) md = d; } API.hitLog.push({ ev: 'f', ph: T.ph, d: +md.toFixed(4) }); }
    S.cur.set(tgt); S.w = 1;
    var lw = T.ph === 'out' ? 1 - (1 - CFG.lookW) * ss(T.u || 0) : 1;   // out-blend: head / neck hand back to the normal look-at weight so the last hit frame meets the first normal frame exactly
    for (var bi = 0, o = 0; bi < NB; bi++, o += 7) { var nn = NAMES[bi], b = g.b[nn]; if (!b) continue;
      if (lw < 1 && (nn === 'Neck' || nn === 'Head')) { _q.set(tgt[o], tgt[o + 1], tgt[o + 2], tgt[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); b.quaternion.slerp(_q, lw); b.position.set(b.position.x + (tgt[o + 4] - b.position.x) * lw, b.position.y + (tgt[o + 5] - b.position.y) * lw, b.position.z + (tgt[o + 6] - b.position.z) * lw); continue; }
      b.quaternion.set(tgt[o], tgt[o + 1], tgt[o + 2], tgt[o + 3]); b.position.set(tgt[o + 4], tgt[o + 5], tgt[o + 6]); }
    k.mm.updateMatrixWorld(true);
    if (view._gkCol && root.BH_GOALIE && root.BH_GOALIE.colliders) view._gkCol[i] = root.BH_GOALIE.colliders(i);
    var wr = k.m && k.m.parent; if (wr && wr.userData._hiLift) { wr.position.y = 0; wr.userData._hiLift = 0; }
    g.dbg994 = [mode, 'G_hit_' + T.ph, 1, +S.I.toFixed(2), +S.F.toFixed(2)]; API.hitPh = API.hitPh || []; API.hitPh[i] = T.ph;
    return true;
  }
  API.playHit = function (team) { var R = root.R3 || (root.BHP && BHP.R3), sim = (root.PRAC && PRAC.sim) || (root.BHP && BHP.sim); if (sim && sim.triggerGoalieHit) return sim.triggerGoalieHit(team); return false; };
  // ---- v0.9.117 HIGH LUNGE (Justin's Hockey_Goalie__High Lunge__Left__v01.blend f1..f75, R = X mirror). The sim starts it (snap.lg = [serial, 1 L / 2 R, caught, branch]) and moves his root;
  // here: capture the visible pose, blend ?glungebl frames into f1, play the clip at ?glungespd. CATCH (sim flag): the puck sticks in the glove bone, the clip plays on to f75, then eases to Ready
  // over ?glungeout frames. NO CATCH by f12: blend ?glungeout frames into a branch pose (1 low crouch, 2 knees facing across, 3 the existing pose that fits the puck), then the normal layer holds / releases it.
  function captureLg(g, S) { var f = new Float32Array(NB * 7); for (var bj = 0, o = 0; bj < NB; bj++, o += 7) { var b = g.b[NAMES[bj]]; if (!b) { f[o + 3] = 1; continue; } f[o] = b.quaternion.x; f[o + 1] = b.quaternion.y; f[o + 2] = b.quaternion.z; f[o + 3] = b.quaternion.w; f[o + 4] = b.position.x; f[o + 5] = b.position.y; f[o + 6] = b.position.z; }
    var d = S.lg.dir; S.lg = { t: 0, from: f, ph: 'in', dir: d, caught: 0, bt: 0 }; API.lungeN[d]++; API.tq.push('G_lunge' + d); API.lgLog.push({ ev: 'start', dir: d, hot: S.hot }); if (API.lgLog.length > 400) API.lgLog.shift(); }
  function lungeFrame(view, k, g, S, i, rd, clock, st, px, py, pz, save, mode) {
    var LG = S.lg, GD = (root.Bubble && root.Bubble.GLUNGE) || { spd: 1, bl: 3, out: 6 }, C = LUN[LG.dir].frames, spd = Math.max(.1, GD.spd || 1), bl = Math.max(0, GD.bl == null ? 3 : GD.bl), fps = LUN.fps || 24, blT = bl / fps / spd, outT = Math.max(1, GD.out == null ? 6 : GD.out) / fps / spd;
    var lgv = st && st.lg ? st.lg[i < 6 ? 0 : 1] : null, tgt = S.tgt, rdy; LG.t += rd;
    if (!S.cur) S.cur = new Float32Array(S.tgt);
    if (lgv && lgv[2] && !LG.caught) { LG.caught = 1; API.gloveN++; API.tq.push('G_glovesave'); API.lgLog.push({ ev: 'catch', t: +LG.t.toFixed(3) }); }
    var prev = API.dbg ? new Float32Array(S.cur) : null, lw = 1, n = C.length - 1, fi = (LG.t - blT) * fps * spd;
    if (LG.ph === 'branch') {
      LG.bt += rd; var ub = ss(LG.bt / outT); mix(LG.bf, LG.bp, ub, tgt); lw = 1 - (1 - CFG.lookW) * ub;
      if (ub >= 1) { S.lg = null; S.hot = LG.pn; S.hotT = 0; S.ezHot = LG.pn; S.ez = null; API.lgLog.push({ ev: 'branchEnd', pose: LG.pn }); }
    } else if (blT > 0 && LG.t < blT) { LG.ph = 'in'; mix(LG.from, C[0], ss(LG.t / blT), tgt); }
    else if (!LG.caught && fi >= 11 && lgv && lgv[3] > 0) {   // the sim says no catch (it decides at f12): branch from the exact clip pose he is in
      var br = lgv ? lgv[3] : 0, pn = br === 1 ? 'J_lowCrouch' : br === 3 ? (pickReach(px, py, pz, S.F, S.last, null) || 'J_lowCrouch') : 'J_landSettle';
      if (!LIB.poses[pn]) pn = LIB.poses.J_lowCrouch ? 'J_lowCrouch' : 'J_settled';
      LG.ph = 'branch'; LG.pn = pn; var bi0 = Math.min(n - 1, Math.max(0, Math.floor(fi))); LG.bf = mix(C[bi0], C[Math.min(n, bi0 + 1)], Math.min(1, Math.max(0, fi - bi0)), new Float32Array(NB * 7)); LG.bp = LIB.poses[pn].b; LG.bt = 0; LG.br = br; API.lgLog.push({ ev: 'branch', br: br, pose: pn }); mix(LG.bf, LG.bp, 0, tgt);
    } else if (fi <= n) { LG.ph = 'play'; var i0 = Math.min(n - 1, Math.max(0, Math.floor(fi))); mix(C[i0], C[Math.min(n, i0 + 1)], Math.min(1, Math.max(0, fi - i0)), tgt); }
    else {
      var u = (fi - n) / (fps * spd) / outT; LG.ph = 'out'; rdy = readyAt(clock + S.ph, S.tmp); var uu = Math.min(1, Math.max(0, u)); mix(C[n], rdy, ss(uu), tgt); lw = 1 - (1 - CFG.lookW) * ss(uu);
      if (u >= 1) { S.lg = null; S.hot = null; S.ezHot = null; S.ez = null; API.lgLog.push({ ev: 'end' }); }
    }
    if (prev) { var md = 0; for (var q = 0; q < tgt.length; q++) { if (q % 7 > 3) continue; var d = Math.abs(tgt[q] - prev[q]); if (d > md) md = d; } API.lgLog.push({ ev: 'f', ph: LG.ph, d: +md.toFixed(4) }); }
    S.cur.set(tgt); S.w = 1;
    for (var bi = 0, o = 0; bi < NB; bi++, o += 7) { var nn = NAMES[bi], b = g.b[nn]; if (!b) continue;
      if (lw < 1 && (nn === 'Neck' || nn === 'Head')) { _q.set(tgt[o], tgt[o + 1], tgt[o + 2], tgt[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); b.quaternion.slerp(_q, lw); b.position.set(b.position.x + (tgt[o + 4] - b.position.x) * lw, b.position.y + (tgt[o + 5] - b.position.y) * lw, b.position.z + (tgt[o + 6] - b.position.z) * lw); continue; }
      b.quaternion.set(tgt[o], tgt[o + 1], tgt[o + 2], tgt[o + 3]); b.position.set(tgt[o + 4], tgt[o + 5], tgt[o + 6]); }
    k.mm.updateMatrixWorld(true);
    if (view._gkCol && root.BH_GOALIE && root.BH_GOALIE.colliders) view._gkCol[i] = root.BH_GOALIE.colliders(i);
    API.lgPh = API.lgPh || []; API.lgPh[i] = S.lg ? S.lg.ph : null; API.lgStick = S.lg && S.lg.caught ? { i: i, bone: LG.dir === 'L' ? (LUN.handL || 'Hand_L') : (LUN.handR || 'Hand_R'), off: LG.dir === 'L' ? LUN.gloveLocal : (LUN.gloveLocalR || LUN.gloveLocal), k: k, g: g } : (API.lgStick && API.lgStick.i === i ? null : API.lgStick);
    g.dbg994 = [mode, 'G_lunge' + LG.dir + '_' + LG.ph, 1, +S.I.toFixed(2), +S.F.toFixed(2)];
    return true;
  }
  // the puck is placed by place() AFTER skPose / gkPose: re-seat it in the glove bone once the sim has frozen it
  (function () { var Rp = R3.prototype, oPlace = Rp.place; if (!oPlace) return;
    Rp.place = function (st) { var r = oPlace.apply(this, arguments); var K = API.lgStick; if (K && this.puck && this.G && !this.rep) { var b = K.g.b[K.bone]; if (b) { b.updateWorldMatrix(true, false); _a.set(K.off[0], K.off[1], K.off[2]); b.localToWorld(_a); this.G.worldToLocal(_a); this.puck.position.copy(_a); this.puck.scale.set(1, 1, 1); this.puck.visible = true; } } return r; }; })();
  var oGk = R3.prototype.gkPose;
  R3.prototype.gkPose = function (st, dt) {
    var G2 = R3.GM2, F21 = root.Bubble && root.Bubble.F121; if (G2 && G2.fr && F21) G2.fr[5] = Math.max(1, Math.round(F21.gcovfr || 1));   // v0.9.121: drop-to-cover = 1-frame blend (?gcovfr)
    if (G2 && G2.fr) G2.fr[8] = Math.max(1, Math.round(CFG.ease / Math.max(1, CFG.snap || 1) * (G2.fps || 30)));   // BLOCK blend length = pose ease (s)
    var r = oGk ? oGk.apply(this, arguments) : undefined;
    if (!ON || !LIB || !this.pl) return r;
    var rd = (dt || 0) * (this.rep && root.BH_RSPD ? root.BH_RSPD : 1), clock = this.clock || 0;
    for (var i = 0; i < this.pl.length; i++) {
      var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.gk || !k.gk.b || !k.mm) continue;
      var g = k.gk, S = g.j994; if (!S) { S = g.j994 = API.st[i] = { cur: null, tgt: new Float32Array(NB * 7), tmp: new Float32Array(NB * 7), w: 0, I: 0, F: 0, hot: null, hotT: 0, ph: Math.random() * 3, mode: -1 }; }
      var mode = g.mode == null ? 1 : g.mode, off = k.pegged || (g.bhSlot && !/^G_(ready|stance|neutral)$/.test(g.bhSlot)) || (this.ftIdx && this.ftIdx[i] != null) || mode === 5;   // ready-type bhSlot (faceoff reset) keeps the layer on
      // puck in model space (+X his left, +Y up, +Z facing), metres
      var px = 0, py = 0, pz = 5, dist = 5;
      if (this.puck) { k.mm.updateMatrixWorld(true); this.puck.getWorldPosition(_v); k.mm.worldToLocal(_v); px = _v.x; py = Math.max(0, _v.y); pz = _v.z; dist = Math.hypot(px, pz); }
      var tm = null;   // predicted arrival x in his model frame (metres, +X his left), from the sim's target x for this goalie (st.gm[team][1])
      if (st && st.gm && st.gm[i < 6 ? 0 : 1] && this.G && root.THREE && mode >= 2) { var gx = st.gm[i < 6 ? 0 : 1][1]; if (gx != null) { _a.set(this.pl[i].position.x, 0, gx); this.G.localToWorld(_a); k.mm.worldToLocal(_a); tm = _a.x; } }
      var save = mode >= 2 && mode !== 5, blk = mode === 8;
      if (S.mode === 5 && mode !== 5) S.pop = 1;   // v0.9.121: missed / released cover -> pop straight up (?gpopfr frames)
      if (mode === 5 && F21) { S.w = 0; S.pop = 0; }   // covering: the GM2 smother pose owns him this frame (no slow fade of the stand-up layer)
      // v0.9.117 goalie hit: the sim's serial (snap.gh) starts it; never in a replay / fight / smother / forced-pose preview
      var ghv = st && !this.rep && st.gh ? st.gh[i < 6 ? 0 : 1] : null;
      if (ghv != null) { if (S.ghSer == null) S.ghSer = ghv; else if (ghv !== S.ghSer) { S.ghSer = ghv; if (!off && !S.hit && !S.lg && LIB.hit && !API.force) { S.hit = { pend: 1 }; S.hitClk = clock; } } }
      if (S.hit && !S.hit.pend && (this.rep || k.pegged || (this.ftIdx && this.ftIdx[i] != null) || API.force)) S.hit = null;
      if (S.hit && !S.hit.pend) { if (hitFrame(this, k, g, S, i, rd, clock, save, mode)) { g.dbg994[2] = 1; continue; } }
      var lgv0 = st && !this.rep && st.lg ? st.lg[i < 6 ? 0 : 1] : null;
      if (lgv0) { if (S.lgSer == null) S.lgSer = lgv0[0]; else if (lgv0[0] !== S.lgSer) { S.lgSer = lgv0[0]; if (!off && !S.hit && !S.lg && LUN && lgv0[1] && !API.force) { S.lg = { pend: 1, dir: lgv0[1] === 2 ? 'R' : 'L' }; } } }
      if (S.lg && !S.lg.pend && (this.rep || k.pegged || (this.ftIdx && this.ftIdx[i] != null) || API.force)) { S.lg = null; API.lgStick = null; }
      if (S.lg && !S.lg.pend && LUN) { if (lungeFrame(this, k, g, S, i, rd, clock, st, px, py, pz, save, mode)) { continue; } }
      // intensity: proximity + save, fast rise, slow fall; fatigue: bumps on each big move, recovers in ~2 s
      var It = cl(1 - (dist - 2) / CFG.mid, 0, 1) * .8 + (save ? .4 : 0); It = cl(It, 0, 1);
      S.I += (It - S.I) * (1 - Math.exp(-rd * (It > S.I ? 3 : .6)));
      S.F *= Math.exp(-rd / CFG.fTau);
      var wT, rate = CFG.rateIn, fz = API.force, hi7 = mode === 7;
      if (fz) { if (fz === 'ready') readyAt(clock + S.ph, S.tgt); else if (LIB.poses[fz]) S.tgt.set(LIB.poses[fz].b); wT = 1; S.hot = fz; }
      else if (off) { wT = 0; }
      else if (blk) {   // BLOCK: the GM2 pose (upright, pads dropped straight down) is the pose; this layer only follows it (no library lunge poses), so its own ease / delay come from GM2.fr[8] + the sim's poseDelay
        for (var bj = 0, bo = 0; bj < NB; bj++, bo += 7) { var bb = g.b[NAMES[bj]]; if (!bb) continue; S.tgt[bo] = bb.quaternion.x; S.tgt[bo + 1] = bb.quaternion.y; S.tgt[bo + 2] = bb.quaternion.z; S.tgt[bo + 3] = bb.quaternion.w; S.tgt[bo + 4] = bb.position.x; S.tgt[bo + 5] = bb.position.y; S.tgt[bo + 6] = bb.position.z; }
        S.hot = null; S.ez = null; S.ezHot = null; wT = 1; rate = 40;
      }
      else if (save) {
        if (!S.hot || S.mode !== mode) { var pk = pickReach(px, py, pz, S.F, S.last, tm); if (pk !== S.hot) { S.hot = pk; S.last = pk; S.F = Math.min(1, S.F + CFG.fUp * (ATHL[pk] ? 1 : .5)); } S.hotT = 0; }
        if (hi7 && S.hot !== 'J_tallStretch') { S.hot = 'J_tallStretch'; S.last = S.hot; }
        S.hotT += rd; S.tgt.set(LIB.poses[S.hot].b); wT = CFG.saveW;
        if (S.ezHot !== S.hot) { S.ezHot = S.hot; S.ez = hi7 ? null : { from: new Float32Array(S.cur || S.tgt), t: (CFG.snap > 0 && S.pSave ? -CFG.hold / (G2 && G2.fps || 30) : 0) }; }   // v0.9.107: pose-to-pose = brief hold (?ghold frames) then a fast attack   // v0.9.99: soft ease INTO the save pose (high catch snaps)
        if (hi7) rate = 24 / Math.max(1, Math.min(2, root.BH_BLEND || 2));
      } else {
        S.ezHot = null; S.ez = null;
        // after a save: hold, then ease back to Ready (slower when tired)
        if (S.hot && !LIB.poses[S.hot]) { API.badHot = S.hot; S.hot = null; }   // v0.9.117 guard: a non-pose label (e.g. forced 'ready' from the panel) must never be read as a pose
        if (S.hot && S.hotT < CFG.holdT) { S.hotT += rd; S.tgt.set(LIB.poses[S.hot].b); }
        else {
          S.hot = null; readyAt(clock + S.ph, S.tgt);
          var hotW = cl((S.I - .5) / .45, 0, 1) * (1 - S.F) * CFG.hotMax;
          if (hotW > .01) { var H = LIB.poses[S.I > .85 ? 'J_wideCrouch' : 'J_settled']; if (H) mix(S.tgt, H.b, hotW, S.tgt); }
          rate = CFG.rateOut * (1 - .45 * S.F);
        }
        wT = dist < CFG.mid ? 1 : dist > CFG.far ? CFG.wFar : 1 - (1 - CFG.wFar) * (dist - CFG.mid) / (CFG.far - CFG.mid);
      }
      S.mode = mode; S.pSave = save;
      if (!S.cur) S.cur = new Float32Array(S.tgt);
      var popNow = S.pop && !save && !fz; if (popNow) { S.cur.set(S.tgt); S.pop = 0; }
      if (save && S.ez && !fz) { S.ez.t += rd; var eu = Math.max(0, Math.min(1, S.ez.t / Math.max(.05, CFG.ease / (CFG.snap > 0 ? Math.max(1, CFG.snap) : 1)))); eu = CFG.snap > 0 ? 1 - Math.pow(1 - eu, 3) : (eu < .5 ? 4 * eu * eu * eu : 1 - Math.pow(-2 * eu + 2, 3) / 2); mix(S.ez.from, S.tgt, eu, S.cur); }   // steep arching ease-in-out over CFG.ease s
      else { var e = 1 - Math.exp(-rd * rate); if (this.rep && !rd) e = 0; mix(S.cur, S.tgt, e, S.cur); }
      S.w += (wT - S.w) * (popNow && F21 ? Math.min(1, 1 / Math.max(1, F21.gpopfr || 1)) : (1 - Math.exp(-rd * (wT > S.w ? 8 : 5))));
      if (S.w < .003) { if (S.hit && S.hit.pend) capture(g, S); if (S.lg && S.lg.pend) captureLg(g, S); continue; }
      var c = S.cur, w = S.w;
      for (var bi = 0, o = 0; bi < NB; bi++, o += 7) {
        var n = NAMES[bi], b = g.b[n]; if (!b) continue;
        var bw = (n === 'Neck' || n === 'Head') && !save && !fz ? w * CFG.lookW : w;
        _q.set(c[o], c[o + 1], c[o + 2], c[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
        b.quaternion.slerp(_q, bw);
        b.position.set(b.position.x + (c[o + 4] - b.position.x) * bw, b.position.y + (c[o + 5] - b.position.y) * bw, b.position.z + (c[o + 6] - b.position.z) * bw);
      }
      if (S.lg && S.lg.pend) captureLg(g, S);
      if (S.hit && S.hit.pend) capture(g, S);   // pose he is actually showing = where the hit blends from
      k.mm.updateMatrixWorld(true);
      if (this._gkCol && root.BH_GOALIE && root.BH_GOALIE.colliders) this._gkCol[i] = root.BH_GOALIE.colliders(i);
      // a little lift so the high catch reads as up on his toes
      var wr = k.m && k.m.parent; if (wr) { if (hi7) { wr.position.y = .01; wr.userData._hiLift = 1; } else if (wr.userData._hiLift) { wr.position.y = 0; wr.userData._hiLift = 0; } }
      // v0.9.99 FEET SHUFFLE (visual only, applied after the colliders were read): tiny random side-to-side scooches while standing / ready, more often while he moves
      if (CFG.shuf && !save && !fz && !off) shuffleFeet(this, k, g, S, i, rd);
      g.dbg994 = [mode, S.hot || 'ready', +S.w.toFixed(2), +S.I.toFixed(2), +S.F.toFixed(2)];
    }
    return r;
  };
  // ?nets=: the view's net frame is built at .045 high; stretch it to the sim's net height (width already follows Bubble.GW)
  var NT = root.Bubble && root.Bubble.NETS;
  if (NT && NT.on) { var oPl = R3.prototype.place; R3.prototype.place = function (st) { var r = oPl ? oPl.apply(this, arguments) : undefined;
    if (!this._nets994 && this.nets && this.nets.length) { this._nets994 = 1; var sy = NT.h / .045; this.nets.forEach(function (n) { n.scale.y *= sy; }); } return r; }; }
})(window);
