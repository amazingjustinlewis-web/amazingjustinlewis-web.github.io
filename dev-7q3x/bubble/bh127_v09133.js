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
