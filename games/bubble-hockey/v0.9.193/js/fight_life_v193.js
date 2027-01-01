/* v0.9.193: subtle fight-stage spring, movement lean and bystander avoidance.
   Visual layer only; fight simulation, tracks and side-swap controls are unchanged.
   ?flife=0 disables this layer. */
(function (root) {
  'use strict';
  var Q = String(root.location ? root.location.search : '');
  if (/[?&]flife=0(?:&|#|$)/.test(Q) || /[?&]fight179=0/.test(Q) || /[?&]fight181=0/.test(Q)) return;
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=([\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }
  var STAGE = Math.min(2, qn('fstage', 1)), T = root.THREE;
  var CFG = root.BHFIGHTLIFE193 = {
    tune: { drift: .014, action: .012, actionMax: .065, follow: 2.4,
      hitImpulse: .14, jolt: 9, yaw: .055, yawMax: .10,
      lean: .055, leanMin: .007, leanMax: .045,
      near: .38, avoid: .12, byMax: .10, byIdle: .006 }
  };
  var K = CFG.tune;
  var UP = new T.Vector3(0, 1, 0), AX = new T.Vector3(), QT = new T.Quaternion();
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(x) { x = clamp(x, 0, 1); return x; }
  function sp(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  // Exact critically damped spring. Components: position and velocity stored by name.
  function spring(o, p, v, target, w, dt) {
    var d = o[p] - target, e = Math.exp(-w * dt), tmp = (o[v] + w * d) * dt;
    o[v] = (o[v] - w * tmp) * e;
    o[p] = target + (d + tmp) * e;
  }
  function rec() {
    return { p: null, active: false, bx: 0, bz: 0, ox: 0, oz: 0,
      bq: new T.Quaternion(), oq: new T.Quaternion(), rot: false,
      x: 0, y: 0, vx: 0, vy: 0, px: 0, pz: 0, speed: 0, lx: 0, lz: 0 };
  }
  function state(view, F) {
    var L = view._life193;
    if (!L) {
      L = view._life193 = { id: null, rs: [], C: null };
      for (var i = 0; i < view.pl.length; i++) L.rs.push(rec());
    }
    if (L.id !== F.id || L.C !== view.ftC) {
      restore(view);
      L.id = F.id; L.C = view.ftC; L.t = 0; L.ph = Math.random() * 6.283;
      L.x = 0; L.y = 0; L.vx = 0; L.vy = 0;
      L.ax = 0; L.ay = 0;
      L.jx = 0; L.jy = 0; L.jvx = 0; L.jvy = 0;
      L.yaw = 0; L.vyaw = 0;
      L.ox = 0; L.oy = 0;
      L.rn = F.rn; L.n = (F.n || [0, 0]).slice(); L.ended = false;
      for (i = 0; i < L.rs.length; i++) {
        var r = L.rs[i]; r.p = null; r.x = r.y = r.vx = r.vy = 0; r.speed = r.lx = r.lz = 0;
      }
    }
    return L;
  }
  function sameQ(a, b) {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) + Math.abs(a.w - b.w) < 1e-7;
  }
  function take(r, p) {
    if (r.active && r.p === p) {
      if (p.position.x !== r.ox) r.bx = p.position.x;
      if (p.position.z !== r.oz) r.bz = p.position.z;
      if (!sameQ(p.quaternion, r.oq)) r.bq.copy(p.quaternion);
    } else {
      r.bx = p.position.x; r.bz = p.position.z; r.bq.copy(p.quaternion);
    }
    r.p = p;
  }
  function restore(view) {
    var L = view._life193; if (!L) return;
    for (var i = 0; i < L.rs.length; i++) {
      var r = L.rs[i], p = r.p;
      if (!r.active || !p) { r.active = false; continue; }
      if (p.position.x === r.ox) p.position.x = r.bx;
      if (p.position.z === r.oz) p.position.z = r.bz;
      if (sameQ(p.quaternion, r.oq)) p.quaternion.copy(r.bq);
      r.active = false;
    }
  }
  // Read the underlying pose, then write a fresh result. Repeating this before the
  // draw preserves any correction made by later layers without adding offsets twice.
  function beginWrite(r, p) {
    if (r.active && r.p === p) {
      if (p.position.x === r.ox) p.position.x = r.bx; else r.bx = p.position.x;
      if (p.position.z === r.oz) p.position.z = r.bz; else r.bz = p.position.z;
      if (sameQ(p.quaternion, r.oq)) p.quaternion.copy(r.bq); else r.bq.copy(p.quaternion);
    } else {
      r.p = p; r.bx = p.position.x; r.bz = p.position.z; r.bq.copy(p.quaternion);
    }
  }
  function endWrite(r, p) {
    r.ox = p.position.x; r.oz = p.position.z; r.oq.copy(p.quaternion); r.active = true;
  }

  function fighterWrite(view, L, F, s) {
    var i = s ? F.b : F.a, p = view.pl[i], r = L.rs[i], C = view.ftC;
    if (!p || !r || !C) return;
    beginWrite(r, p);
    var c = Math.cos(L.yaw), sn = Math.sin(L.yaw);
    var x = r.bx - C.y, z = r.bz - C.x;
    p.position.x = C.y + x * c - z * sn + L.oy;
    p.position.z = C.x + z * c + x * sn + L.ox;
    if (L.yaw) {
      QT.setFromAxisAngle(UP, -L.yaw);
      p.quaternion.copy(QT).multiply(r.bq);
    }
    if (!L.ended && (Math.abs(r.lx) + Math.abs(r.lz) > 1e-5)) {
      var hy = p.rotation.y;
      // Rotation x positive tips the head forward; rotation z positive tips it toward local -x.
      AX.set(r.lx, 0, r.lz);
      // Convert rink-independent local lean: lx = forward amount, lz = local +x amount.
      var fwdX = Math.sin(hy), fwdZ = Math.cos(hy), rightX = Math.cos(hy), rightZ = -Math.sin(hy);
      var wx = fwdX * r.lx + rightX * r.lz, wz = fwdZ * r.lx + rightZ * r.lz;
      var amount = Math.hypot(wx, wz);
      if (amount > 1e-6) {
        // UP x direction = (direction.z, 0, -direction.x)
        AX.set(wz / amount, 0, -wx / amount);
        QT.setFromAxisAngle(AX, amount);
        p.quaternion.premultiply(QT);
      }
    }
    endWrite(r, p);
  }

  function direction(view, F, s, out) {
    var a = view.pl[s ? F.b : F.a], b = view.pl[s ? F.a : F.b];
    if (!a || !b) { out[0] = 0; out[1] = 0; return; }
    var L = view._life193, ra = L.rs[s ? F.b : F.a], rb = L.rs[s ? F.a : F.b];
    var az = ra.active ? ra.bx : a.position.x, ax = ra.active ? ra.bz : a.position.z;
    var by = rb.active ? rb.bx : b.position.x, bx = rb.active ? rb.bz : b.position.z;
    var x = bx - ax, y = by - az, d = Math.hypot(x, y);
    out[0] = d > 1e-6 ? x / d : 0; out[1] = d > 1e-6 ? y / d : 0;
  }
  var DIR = [0, 0];

  function update(view, st, rawDt) {
    var F = st && st.ft, C = view.ftC;
    if (!F || !F.v181 || !C || view.rep) return;
    var L = state(view, F), dt = clamp(rawDt || 0, 0, .05);
    if (F.ph === 'end') L.ended = true;

    if (!L.ended && STAGE > 0 && dt > 0 && F.ph === 'fight') {
      L.t += dt;
      var decay = Math.exp(-dt * 1.15);
      L.ax *= decay; L.ay *= decay;
      for (var s = 0; s < 2; s++) {
        var n = F.n ? F.n[s] : 0;
        if (n !== L.n[s]) {
          L.n[s] = n;
          direction(view, F, s, DIR);
          var m = F.mv[s], push = m === 'punch' ? 1 : m === 'grab' ? 1.3 : m === 'dodge' ? -.8 : 0;
          L.ax += DIR[0] * K.action * push;
          L.ay += DIR[1] * K.action * push;
        }
      }
      if (F.rn !== L.rn) {
        L.rn = F.rn;
        if (F.res === 'hitH' || F.res === 'hitL' || F.res === 'stun' || F.res === 'holdHit') {
          direction(view, F, F.rs ? 1 : 0, DIR);
          var strength = F.str191 == null ? 1 : clamp(F.str191, .7, 1.3);
          var imp = K.hitImpulse * strength * STAGE * (F.res === 'holdHit' ? .55 : 1);
          var side = F.res === 'hitL' ? -.22 : F.res === 'hitH' ? .22 : 0;
          L.jvx += (DIR[0] - DIR[1] * side) * imp;
          L.jvy += (DIR[1] + DIR[0] * side) * imp;
          L.ax = clamp(L.ax + DIR[0] * .006, -.04, .04);
          L.ay = clamp(L.ay + DIR[1] * .006, -.04, .04);
          L.vyaw += (side || .12) * .16 * STAGE;
        }
      }
      var t = L.t, ph = L.ph;
      L.ax = clamp(L.ax, -.04, .04); L.ay = clamp(L.ay, -.04, .04);
      var tx = (K.drift * (Math.sin(t * .71 + ph) - Math.sin(ph)) + L.ax) * STAGE;
      var ty = (K.drift * .65 * (Math.sin(t * .53 + ph * 1.4) - Math.sin(ph * 1.4)) + L.ay) * STAGE;
      spring(L, 'x', 'vx', tx, K.follow, dt);
      spring(L, 'y', 'vy', ty, K.follow, dt);
      spring(L, 'jx', 'jvx', 0, K.jolt, dt);
      spring(L, 'jy', 'jvy', 0, K.jolt, dt);
      var yawTarget = K.yaw * (Math.sin(t * .47 + ph) - Math.sin(ph)) * .5 * STAGE;
      yawTarget += clamp((L.ax * .8 - L.ay * .5), -.025, .025) * STAGE;
      spring(L, 'yaw', 'vyaw', yawTarget, 1.6, dt);
      L.yaw = clamp(L.yaw, -K.yawMax, K.yawMax);

      var ox = L.x + L.jx, oy = L.y + L.jy, len = Math.hypot(ox, oy);
      if (len > K.actionMax) { ox *= K.actionMax / len; oy *= K.actionMax / len; }
      var Ln = (root.Bubble && root.Bubble.L) || 2;
      L.ox = clamp(C.x + ox, Math.min(C.x, .10), Math.max(C.x, .90)) - C.x;
      L.oy = clamp(C.y + oy, Math.min(C.y, .10), Math.max(C.y, Ln - .10)) - C.y;
    } else if (F.ph !== 'fight') {
      L.rn = F.rn;
      if (F.n) { L.n[0] = F.n[0]; L.n[1] = F.n[1]; }
    }

    for (var f = 0; f < 2; f++) {
      var i = f ? F.b : F.a, p = view.pl[i], r = L.rs[i];
      if (!p || !r) continue;
      fighterWrite(view, L, F, f);
      if (!r.seen || r.seen !== L.C || r.fid !== F.id) {
        r.seen = L.C; r.fid = F.id; r.px = p.position.x; r.pz = p.position.z;
      }
      if (dt > 0) {
        var dx = p.position.x - r.px, dz = p.position.z - r.pz, d = Math.hypot(dx, dz);
        r.px = p.position.x; r.pz = p.position.z;
        var speed = d < .05 ? d / dt : 0;
        var u = sp((speed - K.leanMin) / (K.leanMax - K.leanMin));
        var wantedX = 0, wantedZ = 0;
        if (!L.ended && F.ph === 'fight' && u > 0 && d > 1e-7) {
          var vx = dx / d * u * K.lean, vz = dz / d * u * K.lean;
          wantedX = vx * Math.sin(p.rotation.y) + vz * Math.cos(p.rotation.y);
          wantedZ = vx * Math.cos(p.rotation.y) - vz * Math.sin(p.rotation.y);
        }
        var e = 1 - Math.exp(-dt * 7);
        r.lx += (wantedX - r.lx) * e; r.lz += (wantedZ - r.lz) * e;
        r.speed = speed;
        fighterWrite(view, L, F, f);
      }
      var au = view.aura && view.aura[f];
      if (au) { au.position.x += p.position.x - r.bx; au.position.z += p.position.z - r.bz; }
    }
    bystanders(view, L, F, dt);
  }

  function bystanders(view, L, F, dt) {
    var a = view.pl[F.a], b = view.pl[F.b]; if (!a || !b) return;
    var cx = (a.position.z + b.position.z) * .5, cy = (a.position.x + b.position.x) * .5;
    var Ln = (root.Bubble && root.Bubble.L) || 2;
    for (var j = 0; j < Math.min(12, view.pl.length); j++) {
      if (j === F.a || j === F.b) continue;
      var p = view.pl[j], r = L.rs[j]; if (!p || !r) continue;
      var k = p.userData.sk;
      if (k && k.gk) continue;
      var bx = p.position.z, by = p.position.x, dc = Math.hypot(bx - cx, by - cy);
      var idle = dc < K.near || Math.abs(r.x) + Math.abs(r.y) > .001;
      if (!idle && Math.abs(r.vx) + Math.abs(r.vy) < .0001) continue;
      if (dt > 0) {
        var tx = 0, ty = 0;
        if (F.ph !== 'end' && dc < K.near) {
          var fade = 1 - sp((dc - .26) / (K.near - .26));
          var ph = j * 2.399;
          tx = K.byIdle * Math.sin(L.t * (.65 + (j % 3) * .08) + ph) * fade;
          ty = K.byIdle * .7 * Math.sin(L.t * .57 + ph * 1.7) * fade;
        }
        var wx = bx + tx, wy = by + ty;
        for (var q = 0; q < 2; q++) {
          var fp = q ? b.position : a.position;
          var ax = wx - fp.z, ay = wy - fp.x, d = Math.hypot(ax, ay);
          if (d < K.avoid) {
            if (d < 1e-5) { ax = j % 2 ? 1 : -1; ay = 0; d = 1; }
            var nx = ax / d, ny = ay / d, push = K.avoid - Math.min(d, K.avoid);
            // Move away with a small tangential steer so the skater slides around the fight.
            var tangent = (j % 2 ? .18 : -.18) * push;
            wx += nx * push - ny * tangent;
            wy += ny * push + nx * tangent;
          }
        }
        tx = wx - bx; ty = wy - by;
        var m = Math.hypot(tx, ty);
        if (m > K.byMax) { tx *= K.byMax / m; ty *= K.byMax / m; }
        spring(r, 'x', 'vx', tx, 3.4, dt);
        spring(r, 'y', 'vy', ty, 3.4, dt);
      }
      beginWrite(r, p);
      p.position.z = clamp(r.bz + r.x, Math.min(r.bz, .04), Math.max(r.bz, .96));
      p.position.x = clamp(r.bx + r.y, Math.min(r.bx, .04), Math.max(r.bx, Ln - .04));
      var spv = Math.hypot(r.vx, r.vy);
      if (spv > .006) {
        QT.setFromAxisAngle(AX.set(r.vx / spv, 0, -r.vy / spv), Math.min(.045, (spv - .006) * .8));
        p.quaternion.premultiply(QT);
        // A small turn toward the escape direction, keeping most of the existing facing.
        var hy = p.rotation.y, dyaw = Math.atan2(r.vy, r.vx) - hy;
        while (dyaw > Math.PI) dyaw -= 2 * Math.PI;
        while (dyaw < -Math.PI) dyaw += 2 * Math.PI;
        QT.setFromAxisAngle(UP, dyaw * Math.min(.3, spv * 4));
        p.quaternion.premultiply(QT);
      }
      endWrite(r, p);
    }
  }

  CFG.begin = function (view, st) {
    if (view.rep) return;
    var L = view._life193; if (!L) return;
    if (!st || !st.ft || !st.ft.v181) {
      // The fallen fighter stays where he was drawn after a knockout.
      for (var i = 0; i < L.rs.length; i++) {
        var r = L.rs[i];
        if (L.ended && L.lastLoser === i) { r.active = false; }
      }
      restore(view);
      L.id = null; L.C = null;
      return;
    }
    restore(view);
  };
  CFG.update = function (view, st, dt) {
    update(view, st, dt);
    var F = st && st.ft, L = view._life193;
    if (F && L) L.lastLoser = F.ph === 'end' && F.w >= 0 ? (F.w ? F.a : F.b) : -1;
  };
  CFG.late = function (view) {
    var st = view._stkSt, F = st && st.ft, L = view._life193;
    if (!F || !F.v181 || !L || L.id !== F.id || !view.ftC || view.rep) return;
    // The side-swap layer can replace fighter placement just before drawing.
    for (var s = 0; s < 2; s++) {
      var i = s ? F.b : F.a, p = view.pl[i], r = L.rs[i];
      if (p && r && r.active) fighterWrite(view, L, F, s);
    }
  };
})(window);
