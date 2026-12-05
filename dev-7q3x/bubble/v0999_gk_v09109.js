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
  var API = root.BH994 = { on: ON, cfg: CFG, lib: null, force: null, st: [] };
  var LIB = null, NB = 0, NAMES = null;
  if (ON) fetch('anim/goalie_v02/goalie_lib_v0994.json?b=994').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (j) { if (!j || !j.bones) return; LIB = API.lib = j; NAMES = j.bones; NB = NAMES.length; });
  var REACH = ['J_maxReachGlove', 'J_kneeHipsUpStickHigh', 'J_tallStretch', 'J_verticalArch', 'J_fiveHoleStretchBack', 'J_jumpTop', 'J_jumpRise', 'J_wideCrouch', 'J_lowCrouch', 'J_land'];
  var ATHL = { J_maxReachGlove: 1, J_tallStretch: 1, J_verticalArch: 1, J_kneeHipsUpStickHigh: .7, J_fiveHoleStretchBack: .8, J_jumpTop: .6, J_archHeadToSkates: 1, J_sprawlFeetBack: 1 };
  var SCRAMBLE = ['J_sprawlFeetBack', 'J_archHeadToSkates', 'J_fiveHoleStretchBack'];
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mix(a, b, u, out) {   // per-bone nlerp (quat) + lerp (pos) of flat [qx,qy,qz,qw,px,py,pz] arrays
    for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, x = 0, k;
      for (k = 0; k < 4; k++) { out[o + k] = a[o + k] + (s * b[o + k] - a[o + k]) * u; x += out[o + k] * out[o + k]; }
      x = 1 / Math.sqrt(x || 1); for (k = 0; k < 4; k++) out[o + k] *= x;
      for (k = 4; k < 7; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * u; }
    return out; }
  function readyAt(t, out) { var R = LIB.ready, n = R.length, x = ((t * LIB.fps) % n + n) % n, i0 = Math.floor(x); return mix(R[i0], R[(i0 + 1) % n], x - i0, out); }
  function pickReach(px, py, pz, F, last) {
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
  var oGk = R3.prototype.gkPose;
  R3.prototype.gkPose = function (st, dt) {
    var G2 = R3.GM2; if (G2 && G2.fr) G2.fr[8] = Math.max(1, Math.round(CFG.ease / Math.max(1, CFG.snap || 1) * (G2.fps || 30)));   // BLOCK blend length = pose ease (s)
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
      var save = mode >= 2 && mode !== 5, blk = mode === 8;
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
        if (!S.hot || S.mode !== mode) { var pk = pickReach(px, py, pz, S.F, S.last); if (pk !== S.hot) { S.hot = pk; S.last = pk; S.F = Math.min(1, S.F + CFG.fUp * (ATHL[pk] ? 1 : .5)); } S.hotT = 0; }
        if (hi7 && S.hot !== 'J_tallStretch') { S.hot = 'J_tallStretch'; S.last = S.hot; }
        S.hotT += rd; S.tgt.set(LIB.poses[S.hot].b); wT = CFG.saveW;
        if (S.ezHot !== S.hot) { S.ezHot = S.hot; S.ez = hi7 ? null : { from: new Float32Array(S.cur || S.tgt), t: (CFG.snap > 0 && S.pSave ? -CFG.hold / (G2 && G2.fps || 30) : 0) }; }   // v0.9.107: pose-to-pose = brief hold (?ghold frames) then a fast attack   // v0.9.99: soft ease INTO the save pose (high catch snaps)
        if (hi7) rate = 24 / Math.max(1, Math.min(2, root.BH_BLEND || 2));
      } else {
        S.ezHot = null; S.ez = null;
        // after a save: hold, then ease back to Ready (slower when tired)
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
      if (save && S.ez && !fz) { S.ez.t += rd; var eu = Math.max(0, Math.min(1, S.ez.t / Math.max(.05, CFG.ease / (CFG.snap > 0 ? Math.max(1, CFG.snap) : 1)))); eu = CFG.snap > 0 ? 1 - Math.pow(1 - eu, 3) : (eu < .5 ? 4 * eu * eu * eu : 1 - Math.pow(-2 * eu + 2, 3) / 2); mix(S.ez.from, S.tgt, eu, S.cur); }   // steep arching ease-in-out over CFG.ease s
      else { var e = 1 - Math.exp(-rd * rate); if (this.rep && !rd) e = 0; mix(S.cur, S.tgt, e, S.cur); }
      S.w += (wT - S.w) * (1 - Math.exp(-rd * (wT > S.w ? 8 : 5)));
      if (S.w < .003) continue;
      var c = S.cur, w = S.w;
      for (var bi = 0, o = 0; bi < NB; bi++, o += 7) {
        var n = NAMES[bi], b = g.b[n]; if (!b) continue;
        var bw = (n === 'Neck' || n === 'Head') && !save && !fz ? w * CFG.lookW : w;
        _q.set(c[o], c[o + 1], c[o + 2], c[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
        b.quaternion.slerp(_q, bw);
        b.position.set(b.position.x + (c[o + 4] - b.position.x) * bw, b.position.y + (c[o + 5] - b.position.y) * bw, b.position.z + (c[o + 6] - b.position.z) * bw);
      }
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
