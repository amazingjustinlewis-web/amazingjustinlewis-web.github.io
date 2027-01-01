/* v0.9.193 net / upside-down guard. Runs immediately before the main scene is drawn, after physics and animation.
   A skater inside the goal box, or with body-up below 0.3, for more than 0.5 s is eased out and upright.
   ?netguard=0 disables. Visual only. */
(function (root) {
  if (/[?&]netguard=0(?:&|#|$)/.test(location.search)) return;
  var T = root.THREE, B = root.Bubble, R3 = root.Bubble3D;
  if (!T || !B || !R3 || !R3.prototype || !R3.prototype.stickLockPass) return;
  var P = R3.prototype, HOLD = 0.5, EASE = 0.45;
  var API = root.BHNETGUARD193 = { count: 0, frames: 0, errors: 0 };
  var V = function () { return new T.Vector3(); };
  var a = V(), b = V(), body = V(), loc = V(), world = V(), target = V(), base = V();
  var pq = new T.Quaternion(), corr = new T.Quaternion(), lq = new T.Quaternion(), lq2 = new T.Quaternion(), tq = new T.Quaternion();
  var UP = new T.Vector3(0, 1, 0);

  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function inBox(p) {
    var L = B.L || 2, GY = B.GY || .128, GW = B.GW || .077;
    var BOX = B.BOX || {}, ND = BOX.ND || .07, NH = BOX.NH || .101;
    if (Math.abs(p.z - .5) > GW) return 0;
    if (p.y < -.03 || p.y > NH + .01) return 0;
    if (p.x < GY && p.x > GY - ND) return -1;
    if (p.x > L - GY && p.x < L - GY + ND) return 1;
    return 0;
  }
  function toRink(v, obj, out) { obj.getWorldPosition(out); return v.G.worldToLocal(out); }
  function bones(p, S) {
    var k = p.userData && p.userData.sk, m = k && (k.mm || k.m);
    if (!m) return;
    if (S.model === m) return;
    S.model = m; S.hip = null; S.head = null;
    m.traverse(function (o) {
      if (!o.isBone) return;
      if (!S.hip && (o.name === 'Hips' || o.name === 'COG' || o.name === 'Spine1')) S.hip = o;
      if (!S.head && (o.name === 'Head' || o.name === 'Neck')) S.head = o;
    });
  }
  function undo(p, S) {
    if (!S.written) return;
    if (p.position.distanceToSquared(S.outP) < 1e-16) p.position.copy(S.baseP);
    if (1 - Math.abs(p.quaternion.dot(S.outQ)) < 1e-12) p.quaternion.copy(S.baseQ);
    S.written = false;
    p.updateMatrixWorld(true);
  }
  function clear(p) { var S = p._ng193; if (S) { undo(p, S); S.t = 0; S.k = 0; S.phase = 0; } }

  function one(v, p, dt) {
    var S = p._ng193;
    if (!S) S = p._ng193 = { t: 0, k: 0, phase: 0, written: false, baseP: V(), outP: V(), baseQ: new T.Quaternion(), outQ: new T.Quaternion(), model: null, hip: null, head: null };
    undo(p, S);
    if (!p.visible || !p.parent) { S.t = 0; S.k = 0; S.phase = 0; return; }
    bones(p, S);
    p.updateMatrixWorld(true);
    toRink(v, p, loc);
    var net = inBox(loc);
    if (S.hip && S.head) {
      S.hip.getWorldPosition(a); S.head.getWorldPosition(b);
      body.subVectors(b, a);
      if (body.lengthSq() > 1e-12) {
        body.normalize();
        toRink(v, S.hip, target); if (!net) net = inBox(target);
        toRink(v, S.head, target); if (!net) net = inBox(target);
      } else { p.getWorldQuaternion(pq); body.copy(UP).applyQuaternion(pq); }
    } else { p.getWorldQuaternion(pq); body.copy(UP).applyQuaternion(pq); }

    // Body direction relative to the rink, independent of phone mirroring.
    var inverted = body.y < 0.3;
    // Ordinary knockdowns and knockouts lie flat. Only a truly upside-down body,
    // or a body inside the net, is lifted; lying on the ice remains a normal fall.
    inverted = body.y < -0.3 || (inverted && body.y < 0.3 && net !== 0);
    var bad = !!net || inverted;
    if (!S.phase) {
      if (!bad) { S.t = 0; S.lastUpright = S.lastUpright || null; remember(p, S); return; }
      S.t += dt;
      if (S.t <= HOLD) return;
      S.phase = 1; S.k = 0; S.turn = inverted;
      API.count++;
      p.parent.updateMatrixWorld();
    }
    if (bad) {
      if (inverted) S.turn = true;
      S.k = Math.min(1, S.k + dt / EASE);
      S.phase = 1;
    } else {
      // The game has put him back itself: blend our correction away.
      S.phase = 2;
      S.k = Math.max(0, S.k - dt / .2);
      if (S.k <= 0) { S.phase = 0; S.t = 0; S.turn = false; return; }
    }
    var e = smooth(S.k);
    S.baseP.copy(p.position); S.baseQ.copy(p.quaternion);

    if (S.turn) {
      // Shortest rotation taking the current body axis to upright.
      if (body.y < -0.9995) corr.setFromAxisAngle(a.set(1, 0, 0), Math.PI);
      else corr.setFromUnitVectors(body, UP);
      p.parent.getWorldQuaternion(pq);
      // Convert world-space correction into the parent's space.
      var parentInv = pq.clone().invert();
      lq.copy(parentInv).multiply(corr).multiply(pq);
      tq.copy(lq).multiply(p.quaternion);
      if (S.phase === 2) tq.copy(p.quaternion);
      p.quaternion.slerp(tq, e);
    }
    p.updateMatrixWorld(true);

    var L = B.L || 2, GY = B.GY || .128;
    p.getWorldPosition(world);
    v.G.worldToLocal(world);
    base.copy(world);
    var exitNet = net || (S.phase === 1 ? (S.net || 0) : 0);
    if (net) S.net = net;
    if (exitNet && S.phase === 1) {
      var safeY = exitNet < 0 ? GY + .035 : L - GY - .035;
      if ((exitNet < 0 && world.x < safeY) || (exitNet > 0 && world.x > safeY)) world.x = safeY;
    }
    if (S.turn && S.phase === 1 && world.y < 0) world.y = 0;
    if (S.phase === 1 && S.turn) {
      // Keep a lifted body from ending up below the ice.
      world.y = Math.max(world.y, 0);
    }
    base.lerp(world, e);
    v.G.localToWorld(base);
    p.parent.worldToLocal(base);
    p.position.copy(base);

    S.outP.copy(p.position); S.outQ.copy(p.quaternion); S.written = true;
    p.updateMatrixWorld(true);
    if (S.phase === 1 && !net && !inverted) S.net = 0;
  }
  function remember(p, S) {}

  function frame(v) {
    if (!v || !v.pl || !v.G) return;
    var now = performance.now();
    var isGame = (root.BHT && root.BHT.R3 === v) || (root.BHP && root.BHP.R3 === v);
    if (!isGame) return;
    var replay = !!(v.rep || v._gsRun || (v._sr && v._sr.phase === 'play'));
    if (replay) {
      for (var j = 0; j < v.pl.length; j++) if (v.pl[j]) clear(v.pl[j]);
      v._ng193last = now; return;
    }
    var dt = v._ng193last == null ? 0 : Math.max(0, (now - v._ng193last) / 1000);
    v._ng193last = now;
    if (dt > .25) dt = .25;
    if (root.BHNETGUARD193.fixedDt != null) dt = root.BHNETGUARD193.fixedDt;
    API.frames++;
    for (var i = 0; i < v.pl.length && i < 12; i++) {
      var p = v.pl[i];
      if (!p || (B.TR && B.TR[i] && B.TR[i].k === 'G')) continue;
      one(v, p, dt);
    }
  }
  API.frame = frame;
  function attach(v) {
    if (!v.gl || v._ng193gl === v.gl) return;
    var gl = v.gl;
    if (!((root.BHT && root.BHT.R3 === v) || (root.BHP && root.BHP.R3 === v))) return;
    var own = Object.prototype.hasOwnProperty.call(gl, 'render'), draw = gl.render;
    gl.render = function (sc, cam) {
      if (sc === v.scene) {
        try {
          if (v._ng193clock !== v.clock) {
            v._ng193clock = v.clock;
            frame(v);
          }
        } catch (e) { API.errors++; if (!API.warned) { API.warned = 1; console.warn('[netguard193]', e); } }
      }
      // If the renderer uses the prototype, respect any later prototype wrapper.
      return own ? draw.apply(this, arguments) : T.WebGLRenderer.prototype.render.apply(this, arguments);
    };
    v._ng193gl = gl;
  }
  var original = P.stickLockPass;
  P.stickLockPass = function () {
    var r = original.apply(this, arguments);
    try { attach(this); } catch (e) { API.errors++; }
    return r;
  };
})(window);
