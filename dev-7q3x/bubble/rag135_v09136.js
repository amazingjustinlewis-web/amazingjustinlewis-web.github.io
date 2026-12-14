/* v0.9.135 LIGHTWEIGHT BODY-CHECK RAGDOLL (no physics library). View-side only; the sim is untouched.
   Trigger: a skater's down timer st.dn[i] jumps up (knockdown / big check) with a peak >= ?ragthr (default .8; big checks are 1.5, normal knockdowns .6-.9).
   Body: the player root is a rigid body with 2 lean angles (pitch/roll) + height: hit impulse (?ragk) tips him in the hit direction, gravity pulls him over,
   ice contact stops him lying flat (or draped on the boards if he reaches them). 10 bones (Spine1, Spine3, Neck/Head, UpperArm/LowerArm L/R, Thigh/Shin L/R)
   are damped springs on top, kicked by the impulse, pulled by gravity, with joint limits: elbows/knees never bend backward past straight, spine/neck bend + twist limited.
   After ?ragdur (1.5 s) it reads the end pose: mostly on his back / stomach / draped over the boards -> slot GetUpBack / GetUpFront / GetUpBoards
   (Bubble.RAG135.slots; Justin's clips drop in later), and blends smoothly back to the animated pose meanwhile (?ragup .6 s).
   Max ?ragmax concurrent ragdolls (2 on phones, 4 on TV); extra knockdowns keep the old tip animation.
   Replays: every live frame the ragdoll bone/root pose is stamped on the history frame (fr.r135); replays, goal sequences and highlight cards re-apply the recorded pose.
   Dials (?name=): rag 1, ragdur 1.5, ragmax (2 phone / 4 TV), ragk 1, ragthr .8, ragup .6.
   Cost: per active ragdoll ~11 spring steps + ~40 quaternion ops per frame (well under 0.1 ms); recording ~ 60 numbers per frame per ragdoll in the history. */
(function (root) {
  var B = root.Bubble; if (!B) return; var D = document, Q = String(location.search || ''), THREE = root.THREE;
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var isPhone = /pad/.test(location.pathname) || /practice/.test(location.pathname);
  var F = B.F135 = B.F135 || {}; var DEF = { rag: 1, ragdur: 1.5, ragmax: isPhone ? 2 : 4, ragk: 1, ragthr: .8, ragup: .6 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var LG = B.log135 = B.log135 || { starts: 0, capped: 0, ends: {}, ms: 0, n: 0 };
  var R = B.RAG135 = { slots: { GetUpBack: null, GetUpFront: null, GetUpBoards: null }, active: {}, lastT: null, replay: false };
  R.register = function (slot, clip) { if (slot in R.slots) R.slots[slot] = clip; };
  var BONES = ['Spine1', 'Spine3', 'Neck', 'UpperArm_L', 'LowerArm_L', 'UpperArm_R', 'LowerArm_R', 'Thigh_L', 'Shin_L', 'Thigh_R', 'Shin_R'];
  // joint limits in radians relative to the pose at impact: [max swing angle, twist limit]
  var LIM = { Spine1: [.45, .4], Spine3: [.4, .4], Neck: [.6, .7], UpperArm_L: [1.9, 1.2], UpperArm_R: [1.9, 1.2], LowerArm_L: [2.3, .3], LowerArm_R: [2.3, .3],
    Thigh_L: [1.5, .6], Thigh_R: [1.5, .6], Shin_L: [2.2, .2], Shin_R: [2.2, .2] };
  var HINGE = { LowerArm_L: -1, LowerArm_R: -1, Shin_L: -1, Shin_R: -1 };   // elbows/knees bend toward local -X only (measured: Shin -X = knee bend)
  var _q = null, _q2 = null, _v = null, _e = null;
  function T3() { if (!_q) { _q = new THREE.Quaternion(); _q2 = new THREE.Quaternion(); _v = new THREE.Vector3(); _e = new THREE.Euler(); } }
  function bones(p) { var k = p.userData.sk; if (!k || k.gk) return null; if (k._rb135) return k._rb135; var bb = {}; (k.mm || k.m).traverse(function (o) { if (o.isBone && BONES.indexOf(o.name) >= 0 && !bb[o.name]) bb[o.name] = o; });
    if (!bb.Spine1) return null; k._rb135 = bb; return bb; }
  function rnd(s) { s.seed = (s.seed * 16807) % 2147483647; return s.seed / 2147483647; }
  function start(v, i, st, str, dir) {
    var p = v.pl[i], bb = bones(p); if (!bb) return false;
    var n = 0; for (var j in R.active) n++; if (n >= F.ragmax) { LG.capped++; return false; }
    var s = { i: i, t: 0, ph: 'fall', str: str, seed: 1 + ((i * 7919 + Math.round((v.clock || 0) * 1000)) % 2000000), bones: {}, blend: 1 };
    // hit direction in rink coords -> world (rink x = world z, rink y = world x)
    var dx = dir ? dir[0] : 0, dy = dir ? dir[1] : 1, m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    s.wx = dy; s.wz = dx;                       // world hit direction
    s.tip = 0; s.h = 0;
    var kk = F.ragk * Math.min(2, Math.max(.5, str));
    s.vp = 2.2 * kk; s.vh = .05 * kk;           // tip rate, small hop
    s.yaw0 = p.rotation.y;
    BONES.forEach(function (nm) { var b = bb[nm]; if (!b) return; s.bones[nm] = { q0: b.quaternion.clone(), a: [0, 0, 0], w: [(rnd(s) - .5) * 6 * kk, (rnd(s) - .5) * 4 * kk, (rnd(s) - .5) * 6 * kk] }; });
    // root quaternion at start
    s.root0 = p.quaternion.clone();
    R.active[i] = s; LG.starts++;
    return true;
  }
  function hitDir(st, i) { var best = null, bd = 9; if (!st || !st.u) return null; for (var j = 0; j < 12; j++) { if (j === i || B.TR[j].t === B.TR[i].t) continue; var a = B.pos(B.TR[i], st.u[i]), b = B.pos(B.TR[j], st.u[j]); var d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < bd) { bd = d; best = [a[0] - b[0], a[1] - b[1]]; } } return best; }
  function nearBoards(v, p) { // rink half extents in world: boards at |x| ~ .5+ and |z| ~ L/2+
    var wp = new THREE.Vector3(); p.getWorldPosition(wp); var lp = v.G.worldToLocal(wp.clone());
    var L = B.L || 2; var rx = lp.z, ry = lp.x;   /* v0.9.135 fix: L3 puts rink x on world z and rink y (length) on world x; boards: x 0..1, y 0..L */
    return rx < .07 || rx > .93 || ry < .07 || ry > L - .07; }
  function stepBone(nm, b, bs, dt, s, fall) {
    // spring toward a gravity-sag target, integrated, then clamped to limits relative to q0
    var L = LIM[nm], tgt = [0, 0, 0];
    var sag = Math.min(1, fall) * .6;
    if (/UpperArm/.test(nm)) { tgt[0] = -.9 * sag; tgt[2] = (nm.slice(-1) === 'L' ? 1 : -1) * .7 * sag; }
    else if (/LowerArm/.test(nm)) tgt[0] = -.8 * sag;
    else if (/Thigh/.test(nm)) tgt[0] = .5 * sag;
    else if (/Shin/.test(nm)) tgt[0] = -.7 * sag;
    else if (nm === 'Neck') tgt[0] = -.35 * sag;
    else tgt[0] = .15 * sag;
    for (var c = 0; c < 3; c++) { var acc = (tgt[c] - bs.a[c]) * 40 - bs.w[c] * 7; bs.w[c] += acc * dt; bs.a[c] += bs.w[c] * dt; }
    if (HINGE[nm]) { if (bs.a[0] > .05) { bs.a[0] = .05; if (bs.w[0] > 0) bs.w[0] *= -.2; } if (bs.a[0] < -L[0]) { bs.a[0] = -L[0]; bs.w[0] *= -.2; } bs.a[1] = Math.max(-L[1], Math.min(L[1], bs.a[1])); bs.a[2] = Math.max(-.3, Math.min(.3, bs.a[2])); }
    else { var sw = Math.hypot(bs.a[0], bs.a[2]); if (sw > L[0]) { bs.a[0] *= L[0] / sw; bs.a[2] *= L[0] / sw; bs.w[0] *= .3; bs.w[2] *= .3; } bs.a[1] = Math.max(-L[1], Math.min(L[1], bs.a[1])); }
    _e.set(bs.a[0], bs.a[1], bs.a[2], 'XYZ'); _q.setFromEuler(_e); b.quaternion.copy(bs.q0).multiply(_q);
  }
  function applyRoot(v, p, s, w) {
    // tip around the horizontal axis perpendicular to the hit direction, in world, then convert into parent space
    var ang = s.tip * w; var ax = new THREE.Vector3(s.wz, 0, -s.wx).normalize();   // axis = up x dir
    var qTip = new THREE.Quaternion().setFromAxisAngle(ax, ang);
    var pq = new THREE.Quaternion(); p.parent.getWorldQuaternion(pq);
    var local = pq.clone().invert().multiply(qTip).multiply(pq);
    p.quaternion.copy(local).multiply(s.root0);
    p.position.y = s.h * w + .004 * Math.sin(Math.min(Math.PI, s.tip)) * w;
    // v0.9.135 visual fix: tipping around the feet swung the body under the ice (bbox min y ~ -.088). Lift the root so the lowest point rests on the ice.
    p.updateMatrixWorld(true); var bb = new THREE.Box3().setFromObject(p);
    if (isFinite(bb.min.y) && bb.min.y < .001) p.position.y += (.001 - bb.min.y);
  }
  function classify(v, p, s) {
    if (nearBoards(v, p) && s.tip < 1.25) return 'boards';
    // chest facing: compare world up of the body with world up
    var up = new THREE.Vector3(0, 1, 0).applyQuaternion(p.getWorldQuaternion(new THREE.Quaternion()));
    var fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(p.getWorldQuaternion(new THREE.Quaternion()));
    // body "up" axis of the model is +Y; lying on back => model up points up-ish? lying on back: face (+Z model? ) ...
    if (up.y > .3) return fwd.y >= 0 ? 'back' : 'front';
    return up.y >= 0 ? 'back' : 'front';
  }
  function liveStep(v, st, dt) {
    T3(); var dn = st.dn || [], prev = v._dn135 || (v._dn135 = []);
    for (var i = 0; i < 12; i++) { var d = dn[i] || 0, p0 = prev[i] || 0;
      if (F.rag > 0 && d > p0 + .05 && d >= F.ragthr && !R.active[i] && B.TR[i].k !== 'G') start(v, i, st, d / 1.0, hitDir(st, i));
      prev[i] = d; }
    var t0 = performance.now();
    for (var k in R.active) { var s = R.active[k], p = v.pl[s.i], bb = bones(p); if (!bb) { delete R.active[k]; continue; }
      if (R.pracHome && R.pracHome[s.i]) { var g0 = v.pl[0] && v.pl[0].position; p.position.x = g0 ? g0.x - .22 : 1.5; p.position.z = .5; }
      if (s.ph === 'fall') {
        s.t += dt;
        // root: tip toward hit direction; gravity torque grows with lean
        var g = 9 * Math.sin(Math.min(Math.PI / 2, s.tip + .25)) * .35; s.vp += g * dt * 3; s.vp *= Math.exp(-dt * 1.2);
        s.tip = (s.tip || 0) + s.vp * dt;
        s.vh -= 0.6 * dt; s.h += s.vh * dt; if (s.h < 0) { s.h = 0; s.vh = 0; }
        var maxTip = nearBoards(v, p) ? 1.05 : Math.PI / 2;
        if (s.tip >= maxTip) { s.tip = maxTip; if (s.vp > 0) { s.bounce = (s.bounce || 0) + 1; s.vp = -s.vp * .25; if (s.bounce > 1 || Math.abs(s.vp) < .6) s.vp = 0; } }
        var fall = s.tip / (Math.PI / 2);
        for (var nm in s.bones) stepBone(nm, bb[nm], s.bones[nm], dt, s, fall);
        applyRoot(v, p, s, 1);
        if (s.t >= F.ragdur) { s.ph = 'up'; s.t = 0; s.end = classify(v, p, s); s.slot = s.end === 'boards' ? 'GetUpBoards' : s.end === 'back' ? 'GetUpBack' : 'GetUpFront'; LG.ends[s.end] = (LG.ends[s.end] || 0) + 1;
          s.endQ = {}; for (var n2 in s.bones) s.endQ[n2] = bb[n2].quaternion.clone();
          var clip = R.slots[s.slot]; if (clip && v.applyPose) { try { s.clip = clip; } catch (e) { } } }
      } else {
        s.t += dt; var u = Math.min(1, s.t / Math.max(.1, F.ragup)), e = u * u * (3 - 2 * u); s.blend = 1 - e;
        // blend ragdoll bones toward whatever the animation system posed this frame
        for (var n3 in s.endQ) bb[n3].quaternion.slerp(s.endQ[n3], s.blend);
        applyRoot(v, p, s, s.blend);
        if (u >= 1) { if (R.pracHome && R.pracHome[s.i]) { p.position.copy(R.pracHome[s.i]); delete R.pracHome[s.i]; } delete R.active[k]; continue; }
      }
      record(v, s, p);
    }
    var ms = performance.now() - t0; if (Object.keys(R.active).length) { LG.ms += ms; LG.n++; }
  }
  function record(v, s, p) { var h = v.hist; if (!h || !h.length) return; var fr = h[h.length - 1]; var r = fr.r135 || (fr.r135 = {});
    var o = [p.quaternion.x, p.quaternion.y, p.quaternion.z, p.quaternion.w, p.position.y]; var bb = bones(p);
    for (var n = 0; n < BONES.length; n++) { var b = bb[BONES[n]]; if (b) o.push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); else o.push(0, 0, 0, 1); }
    r[s.i] = o.map(function (x) { return Math.round(x * 1000) / 1000; }); }
  function replayApply(v) {
    var t = R.lastT; if (t == null) return; var Fh = (v.rep && v.rep.F) || (v._gsRun && v._gsRun.F) || v._hlF135; if (!Fh || !Fh.length) return;
    var lo = 0, hi = Fh.length - 1; while (lo < hi) { var md = (lo + hi) >> 1; if (Fh[md].t < t) lo = md + 1; else hi = md; } var fr = Fh[lo]; if (lo > 0 && Math.abs(Fh[lo - 1].t - t) < Math.abs(fr.t - t)) fr = Fh[lo - 1];
    if (!fr || !fr.r135) return; T3();
    for (var i in fr.r135) { var o = fr.r135[i], p = v.pl[i], bb = bones(p); if (!bb) continue; p.quaternion.set(o[0], o[1], o[2], o[3]); p.position.y = o[4];
      for (var n = 0; n < BONES.length; n++) { var b = bb[BONES[n]]; if (b) b.quaternion.set(o[5 + n * 4], o[6 + n * 4], o[7 + n * 4], o[8 + n * 4]); } LG.replayApplied = (LG.replayApplied || 0) + 1; }
  }
  R.pracShow = function (v, i) {  /* practice: skaters are parked off the rink; show this one on the ice in front of the goalie while it ragdolls */
    var p = v.pl[i]; if (!p) return; if (!R.pracHome) R.pracHome = {}; if (!R.pracHome[i]) R.pracHome[i] = p.position.clone();
    var g = v.pl[0] && v.pl[0].position; p.position.x = g ? g.x - .22 : 1.5; p.position.z = .5; p.visible = true; var k = p.userData.sk; if (k && k.m) k.m.visible = true; };
  R.force = function (v, i, str) { if (/practice/.test(location.pathname)) R.pracShow(v, i); return start(v, i, null, str || 1.5, [Math.random() - .5, (Math.random() - .5)]); };
  function install() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || !R3.prototype.render || !THREE) return false; if (R3.prototype._rag135) return true; R3.prototype._rag135 = 1;
    if (R3.H118 && R3.H118.frameAt) { var oF = R3.H118.frameAt; R3.H118.frameAt = function (Fh, t) { R.lastT = t; R.Fh = Fh; return oF.apply(this, arguments); }; }
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try { var replaying = !!(this.rep || this._gsRun);
        if (replaying) replayApply(this); else if (st) liveStep(this, st, Math.min(.05, dt || .016));
      } catch (e) { if (!LG.err) { LG.err = String(e && e.stack || e); try { console.error('[rag135]', e); } catch (x) { } } }
      return r; };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 200) clearInterval(iv); }, 50); }
  // practice button
  if (/practice/.test(location.pathname)) { var add = function () { var box = D.getElementById('gm125') || D.body; if (D.getElementById('rag135btn')) return true; if (!D.getElementById('gm125')) return false;
      var e = D.createElement('button'); e.textContent = 'Ragdoll a skater'; e.id = 'rag135btn'; e.style.cssText = 'padding:6px 9px;border-radius:12px;border:1px solid #ffd24a;background:#1a2340;color:#fff;font:700 13px system-ui;margin:3px';
      e.addEventListener('click', function (ev) { ev.stopPropagation(); var v = B._r3 || (root.BHP && root.BHP.R3) || root.R3; if (!v) return; var c = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11]; R.prac = ((R.prac || 0) + 1) % c.length; R.force(v, c[R.prac], 1.5); });
      box.appendChild(e); return true; };
    var tries = 0, iv2 = setInterval(function () { add(); if (++tries > 240) clearInterval(iv2); }, 250); D.addEventListener('click', function () { setTimeout(add, 50); }, true); }   /* the goalie-moves panel rebuilds its buttons when opened, so re-add */
})(window);
