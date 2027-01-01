/*
 * ragdoll_v01.js - reusable physics ragdoll for the Bubble Hockey skater (rig hp012).
 *
 * Plain script (no modules). Needs global THREE (r150, the game's build) and cannon-es (ES module, passed in).
 * The lab page uses it; the game can reuse it later for knockdowns.
 *
 * Idea (like handing a rig from keyframes to a physics sim):
 *   1. While animated, invisible physics bodies are parked on the bones every frame (kinematic), so they are
 *      always exactly where the pose is.
 *   2. On a hit, the bodies are switched to dynamic IN PLACE, keeping the pose's velocity, and the hit impulse
 *      is applied at the contact point. Nothing moves on the switch, so there is no pop.
 *   3. Every frame after that, the bones are driven from the bodies (position + rotation, with the offset
 *      between bone and body captured at the switch).
 *
 * v02: bodies are built along their bones (head -> tail) and sized from the skinned mesh, and while he is
 * animated each parked body follows its bone's current world transform, so the debug view matches the pose
 * and the ragdoll starts from the true pose. Joint frames are stored in body-local space.
 */
(function (root) {
  'use strict';

  // ---------- ragdoll layout ----------
  // bone: the bone this body drives.  tail: bone (or bones, averaged) at the far end of the segment, or a length
  // past the bone along its own axis ('tip').  r: radius as a fraction of segment length (boxes use it as half-width).
  var PARTS = [
    { name: 'pelvis',    bone: 'Hips',       tail: 'Spine1',     shape: 'box', r: 0.95, mass: 0.13 },
    { name: 'torso',     bone: 'Spine1',     tail: 'Neck',       shape: 'box', r: 0.42, mass: 0.24 },
    { name: 'head',      bone: 'Head',      tail: { tip: 0.24 }, shape: 'sphere', r: 0.46, mass: 0.07 },
    { name: 'upperArmL', bone: 'UpperArm_L', tail: 'LowerArm_L', shape: 'cyl', r: 0.20, mass: 0.06 },
    { name: 'lowerArmL', bone: 'LowerArm_L', tail: { tip: 0.36 }, shape: 'cyl', r: 0.17, mass: 0.05 },
    { name: 'upperArmR', bone: 'UpperArm_R', tail: 'LowerArm_R', shape: 'cyl', r: 0.20, mass: 0.06 },
    { name: 'lowerArmR', bone: 'LowerArm_R', tail: { tip: 0.36 }, shape: 'cyl', r: 0.17, mass: 0.05 },
    { name: 'thighL',    bone: 'Thigh_L',    tail: 'Shin_L',     shape: 'cyl', r: 0.22, mass: 0.10 },
    { name: 'shinL',     bone: 'Shin_L',     tail: 'Foot_L',     shape: 'cyl', r: 0.16, mass: 0.05 },
    { name: 'footL',     bone: 'Foot_L',     tail: 'Toe_L',      shape: 'box', r: 0.22, mass: 0.035 },
    { name: 'thighR',    bone: 'Thigh_R',    tail: 'Shin_R',     shape: 'cyl', r: 0.22, mass: 0.10 },
    { name: 'shinR',     bone: 'Shin_R',     tail: 'Foot_R',     shape: 'cyl', r: 0.16, mass: 0.05 },
    { name: 'footR',     bone: 'Foot_R',     tail: 'Toe_R',      shape: 'box', r: 0.22, mass: 0.035 }
  ];

  // Joints. type 'cone' = ball joint with a swing cone + twist limit (limits in degrees, scaled by the
  // "joint limits" slider). type 'hinge' = one-axis joint (elbows, knees) with a min/max bend in degrees.
  // pivot: the bone whose origin is the joint position.
  var JOINTS = [
    { a: 'pelvis', b: 'torso',     pivot: 'Spine1',     type: 'cone',  swing: 55, twist: 40 },
    { a: 'torso',  b: 'head',      pivot: 'Neck',       type: 'cone',  swing: 40, twist: 40 },
    { a: 'torso',  b: 'upperArmL', pivot: 'UpperArm_L', type: 'cone',  swing: 80, twist: 50 },
    { a: 'torso',  b: 'upperArmR', pivot: 'UpperArm_R', type: 'cone',  swing: 80, twist: 50 },
    { a: 'upperArmL', b: 'lowerArmL', pivot: 'LowerArm_L', type: 'hinge', min: -5,  max: 145 },
    { a: 'upperArmR', b: 'lowerArmR', pivot: 'LowerArm_R', type: 'hinge', min: -5,  max: 145 },
    { a: 'pelvis', b: 'thighL',    pivot: 'Thigh_L',    type: 'cone',  swing: 70, twist: 35 },
    { a: 'pelvis', b: 'thighR',    pivot: 'Thigh_R',    type: 'cone',  swing: 70, twist: 35 },
    { a: 'thighL', b: 'shinL',     pivot: 'Shin_L',     type: 'hinge', min: -150, max: 5 },
    { a: 'thighR', b: 'shinR',     pivot: 'Shin_R',     type: 'hinge', min: -150, max: 5 },
    { a: 'shinL',  b: 'footL',     pivot: 'Foot_L',     type: 'cone',  swing: 30, twist: 15 },
    { a: 'shinR',  b: 'footR',     pivot: 'Foot_R',     type: 'cone',  swing: 30, twist: 15 }
  ];

  var GROUP_RAGDOLL = 2, GROUP_WORLD = 1, GROUP_FIST = 4;

  function Ragdoll(opts) {
    this.THREE = root.THREE;
    this.C = opts.CANNON;
    this.world = opts.world;
    this.model = opts.model;           // the loaded skater scene (contains the bones)
    this.params = opts.params;         // live tuning values (shared with the UI)
    this.bones = {};
    var self = this;
    this.model.traverse(function (o) { if (o.isBone && !self.bones[o.name]) self.bones[o.name] = o; });
    this.parts = {};
    this.order = [];
    this.joints = [];
    this.active = false;
    this._prev = {};                   // previous kinematic positions, to estimate pose velocity
    this._v = new this.THREE.Vector3();
    this.snapCount = 0; this.maxSep = 0;
    this.build();
    this.initFingers();
  }

  var P = Ragdoll.prototype;

  P.bonePos = function (name, out) {
    var b = this.bones[name];
    if (!b) throw new Error('ragdoll: missing bone ' + name);
    return b.getWorldPosition(out || new this.THREE.Vector3());
  };

  // World-axis-aligned segment for a part, from the current bone pose.
  P.segment = function (def) {
    var T = this.THREE, a = this.bonePos(def.bone, new T.Vector3()), b = new T.Vector3();
    if (typeof def.tail === 'string') this.bonePos(def.tail, b);
    else {
      // tip: extend past the bone along the bone's own +Y axis (bone axis convention of this rig)
      var q = this.bones[def.bone].getWorldQuaternion(new T.Quaternion());
      b.copy(a).add(new T.Vector3(0, 1, 0).applyQuaternion(q).multiplyScalar(def.tail.tip));
    }
    var len = Math.max(0.04, a.distanceTo(b));
    return { a: a, b: b, len: len, c: a.clone().add(b).multiplyScalar(0.5) };
  };

  // Which skinned-mesh bones belong to each part (dominant weight > 0.5), for sizing the body from the mesh.
  function skinGroup(partName, boneName) {
    var side = partName.slice(-1);
    switch (partName.replace(/[LR]$/, '')) {
      case 'pelvis': return boneName === 'Hips';
      case 'torso': return /^Spine[123]$/.test(boneName) || /^Clavicle_[LR]$/.test(boneName);
      case 'head': return boneName === 'Head' || boneName === 'Neck';
      case 'upperArm': return boneName === 'UpperArm_' + side || boneName === 'TW_UpperArm_' + side;
      case 'lowerArm': return boneName === 'LowerArm_' + side || boneName.indexOf('TW_LowerArm') === 0 && boneName.slice(-1) === side ||
                              ((boneName === 'Hand_' + side) || (boneName.indexOf('FNG_') === 0 && boneName.slice(-1) === side));
      case 'thigh': return boneName === 'Thigh_' + side;
      case 'shin': return boneName === 'Shin_' + side;
      case 'foot': return boneName === 'Foot_' + side || boneName === 'Toe_' + side;
    }
    return false;
  }

  // Collect world positions (current pose) of skinned vertices whose strongest weight (> 0.5) is on each part.
  P.collectSkin = function () {
    var T = this.THREE, out = {}, self = this;
    this.model.updateMatrixWorld(true);
    this.model.traverse(function (o) {
      if (!o.isSkinnedMesh || o.name === 'Stick' || !o.skeleton) return;
      var g = o.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      if (!si || !sw) return;
      for (var i = 0; i < pos.count; i++) {
        var best = -1, bw = 0;
        for (var k = 0; k < 4; k++) { var w = sw.array[i * 4 + k]; if (w > bw) { bw = w; best = si.array[i * 4 + k]; } }
        if (bw <= 0.5 || best < 0) continue;
        var bn = o.skeleton.bones[best].name;
        var owner = null;
        for (var q = 0; q < PARTS.length; q++) if (skinGroup(PARTS[q].name, bn)) { owner = PARTS[q].name; break; }
        if (!owner) continue;
        var v = new T.Vector3().fromBufferAttribute(pos, i);
        o.boneTransform(i, v); o.localToWorld(v);
        (out[owner] = out[owner] || []).push(v);
      }
    });
    return out;
  };

  function pct(arr, f) { if (!arr.length) return 0; var a = arr.slice().sort(function (x, y) { return x - y; }); return a[Math.min(a.length - 1, Math.max(0, Math.round(f * (a.length - 1))))]; }

  // Body frame for a part from its bone's CURRENT world transform: local +Y follows the bone toward the tail,
  // twist comes from the bone. Returns { q, bonePos, seg }.
  P.partFrame = function (p) {
    var T = this.THREE, bone = this.bones[p.def.bone];
    var seg = this.segment(p.def);
    var bq = bone.getWorldQuaternion(new T.Quaternion());
    var by = new T.Vector3(0, 1, 0).applyQuaternion(bq);
    var dir = seg.b.clone().sub(seg.a);
    if (dir.lengthSq() > 1e-8) {
      dir.normalize();
      if (by.dot(dir) < 0.9) bq = new T.Quaternion().setFromUnitVectors(by, dir).multiply(bq);
    }
    return { q: bq, bonePos: bone.getWorldPosition(new T.Vector3()), seg: seg };
  };

  P.build = function () {
    var C = this.C, T = this.THREE, self = this;
    this.mat = new C.Material('ragdoll');
    var skin = this.collectSkin();
    this.fitInfo = {};
    PARTS.forEach(function (def) {
      var p = { def: def, massFrac: def.mass, driven: [] };
      var fr = self.partFrame(p), seg = fr.seg;
      var inv = fr.q.clone().invert();
      var pts = (skin[def.name] || []).map(function (v) { return v.clone().sub(fr.bonePos).applyQuaternion(inv); });
      // bone head/tail in the body frame
      var la = seg.a.clone().sub(fr.bonePos).applyQuaternion(inv), lb = seg.b.clone().sub(fr.bonePos).applyQuaternion(inv);
      var y0 = Math.min(la.y, lb.y), y1 = Math.max(la.y, lb.y);
      var shape, center = la.clone().add(lb).multiplyScalar(0.5), info = { verts: pts.length };
      if (def.shape === 'sphere') {
        var rs = pts.map(function (v) { return v.distanceTo(center); });
        var rad = pts.length >= 8 ? pct(rs, 0.9) : Math.max(0.08, def.r * seg.len * 1.1);
        rad = T.MathUtils.clamp(rad, 0.07, 0.16);
        shape = new C.Sphere(rad); info.radius = rad;
      } else if (def.shape === 'box') {
        var xs = pts.map(function (v) { return v.x; }), ys = pts.map(function (v) { return v.y; }), zs = pts.map(function (v) { return v.z; });
        var hx, hy, hz;
        if (pts.length >= 8) {
          var x0 = pct(xs, 0.04), x1 = pct(xs, 0.96), z0 = pct(zs, 0.04), z1 = pct(zs, 0.96);
          hx = Math.max(0.03, (x1 - x0) / 2); hz = Math.max(0.025, (z1 - z0) / 2);
          center.x = (x0 + x1) / 2; center.z = (z0 + z1) / 2;
          if (def.name.indexOf('foot') === 0) {
            var fy0 = pct(ys, 0.03), fy1 = pct(ys, 0.97);
            hy = Math.max(0.025, (fy1 - fy0) / 2); center.y = (fy0 + fy1) / 2;
          } else {
            hy = Math.max(0.03, (y1 - y0) / 2 + 0.02); center.y = (y0 + y1) / 2;
          }
        } else {
          hx = def.r * seg.len; hy = seg.len * 0.5; hz = def.r * seg.len * 0.7;
        }
        hx = Math.min(hx, 0.3); hy = Math.min(hy, 0.35); hz = Math.min(hz, 0.25);
        shape = new C.Box(new C.Vec3(hx, hy, hz)); info.half = [hx, hy, hz];
      } else {
        // radius = distance from the bone axis (local Y through the bone head) , 85th percentile
        var rr = pts.map(function (v) { return Math.hypot(v.x, v.z); });
        var r = pts.length >= 8 ? pct(rr, 0.85) : def.r * seg.len;
        r = T.MathUtils.clamp(r, 0.03, 0.14);
        var len = seg.len;
        if (pts.length >= 8) {
          var vy0 = pct(ys = pts.map(function (v) { return v.y; }), 0.03), vy1 = pct(ys, 0.97);
          y0 = Math.min(y0, vy0); y1 = Math.max(y1, vy1);
          len = Math.max(seg.len * 0.8, y1 - y0);
          center.y = (y0 + y1) / 2;
        }
        center.x = 0; center.z = 0;
        shape = new C.Cylinder(r, r, Math.max(0.04, len - r * 0.5), 8); info.radius = r; info.len = len;
      }
      var body = new C.Body({ mass: 0, type: C.BODY_TYPES.KINEMATIC, material: self.mat, collisionFilterGroup: GROUP_RAGDOLL, collisionFilterMask: GROUP_WORLD | GROUP_FIST, allowSleep: false });
      body.addShape(shape);
      p.body = body;
      p.localOffset = center.clone().sub(la);          // body centre relative to the bone head, in the body frame
      // place now
      var wp = center.clone().applyQuaternion(fr.q).add(fr.bonePos);
      body.position.set(wp.x, wp.y, wp.z);
      body.quaternion.set(fr.q.x, fr.q.y, fr.q.z, fr.q.w);
      self.world.addBody(body);
      self.parts[def.name] = p;
      self.fitInfo[def.name] = info;
    });
    var follow = { pelvis: ['Hips'], torso: ['Spine1', 'Spine2', 'Spine3', 'Clavicle_L', 'Clavicle_R'], head: ['Neck', 'Head'],
      lowerArmL: ['LowerArm_L'], lowerArmR: ['LowerArm_R'] };
    Object.keys(this.parts).forEach(function (n) {
      var p = self.parts[n], names = follow[n] || [p.def.bone];
      p.driven = names.map(function (bn) { return self.bones[bn]; }).filter(Boolean);
    });
    var list = [];
    this.model.traverse(function (o) { if (o.isBone) list.push(o); });
    this.boneOrder = list;
    this.applyMass();
  };

  // Park one body on its bone's current world transform.
  P.parkBody = function (p, dt) {
    var fr = this.partFrame(p), b = p.body;
    var wp = p.localOffset.clone().applyQuaternion(fr.q).add(fr.bonePos);
    var prev = p._prev;
    if (prev && dt > 0) {
      b.velocity.set((wp.x - prev.x) / dt, (wp.y - prev.y) / dt, (wp.z - prev.z) / dt);
      var pq = prev.q, cq = fr.q;
      var dq = cq.clone().multiply(pq.clone().invert());
      if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
      var ang = 2 * Math.acos(Math.min(1, dq.w)), s = Math.sqrt(Math.max(1e-12, 1 - dq.w * dq.w));
      if (ang > 1e-4) b.angularVelocity.set(dq.x / s * ang / dt, dq.y / s * ang / dt, dq.z / s * ang / dt); else b.angularVelocity.set(0, 0, 0);
      if (b.angularVelocity.length() > 20) b.angularVelocity.scale(20 / b.angularVelocity.length(), b.angularVelocity);
    }
    b.position.set(wp.x, wp.y, wp.z);
    b.quaternion.set(fr.q.x, fr.q.y, fr.q.z, fr.q.w);
    b.previousPosition.copy(b.position); b.interpolatedPosition.copy(b.position);
    b.previousQuaternion.copy(b.quaternion); b.interpolatedQuaternion.copy(b.quaternion);
    p._prev = { x: wp.x, y: wp.y, z: wp.z, q: fr.q.clone() };
  };

  // While animated: park every body on its bone, oriented head -> tail (called every frame before the hit).
  P.syncKinematic = function (dt) {
    var self = this;
    this.model.updateMatrixWorld(true);
    Object.keys(this.parts).forEach(function (n) { self.parkBody(self.parts[n], dt); });
  };

  P.applyMass = function () {
    var self = this, total = this.params.bodyMass;
    Object.keys(this.parts).forEach(function (n) {
      var p = self.parts[n];
      p.mass = Math.max(0.2, total * p.massFrac);
    });
    // minimum mass ratio between connected bodies: a very light forearm / foot next to a heavy neighbour
    // makes the point constraint fight wildly, so lift light bodies toward 1/3 of their neighbour.
    for (var it = 0; it < 3; it++) JOINTS.forEach(function (j) {
      var A = self.parts[j.a], B = self.parts[j.b];
      if (B.mass < A.mass / 3) B.mass = A.mass / 3;
      if (A.mass < B.mass / 3) A.mass = B.mass / 3;
    });
    Object.keys(this.parts).forEach(function (n) {
      var p = self.parts[n];
      if (self.active) { p.body.mass = p.mass; p.body.updateMassProperties(); self.inertiaFloor(p.body); }
    });
  };

  P.inertiaFloor = function (b) {
    var I = b.inertia, fl = 0.012 * b.mass;
    I.set(Math.max(I.x, fl), Math.max(I.y, fl), Math.max(I.z, fl));
    b.invInertia.set(1 / I.x, 1 / I.y, 1 / I.z);
  };

  P.applyDamping = function () {
    var self = this, ld = this.params.linearDamping, ad = this.params.angularDamping;
    Object.keys(this.parts).forEach(function (n) { var b = self.parts[n].body; b.linearDamping = ld; b.angularDamping = ad; });
  };

  // ---- switch animated -> ragdoll ----
  P.activate = function () {
    if (this.active) return;
    var self = this, C = this.C, T = this.THREE;
    this.model.updateMatrixWorld(true);
    this.syncKinematic(0);
    Object.keys(this.parts).forEach(function (n) {
      var p = self.parts[n], b = p.body;
      b.type = C.BODY_TYPES.DYNAMIC;
      b.mass = p.mass; b.updateMassProperties();
      self.inertiaFloor(b);
      b.wakeUp();
      // capture offsets in the body's own (rotated) frame
      var bq = bodyQuat(T, b), inv = bq.clone().invert(), bp = new T.Vector3(b.position.x, b.position.y, b.position.z);
      p.offsets = p.driven.map(function (bone) {
        var wp = bone.getWorldPosition(new T.Vector3()), wq = bone.getWorldQuaternion(new T.Quaternion());
        return { bone: bone, p: wp.sub(bp).applyQuaternion(inv), q: inv.clone().multiply(wq) };
      });
    });
    this.applyDamping();
    this.buildJoints();
    this.captureFingers();
    this.snapCount = 0; this.maxSep = 0;
    this.active = true;
  };

  function localOf(T, C, body, worldPt) {
    var q = bodyQuat(T, body).invert();
    var v = new T.Vector3(worldPt.x - body.position.x, worldPt.y - body.position.y, worldPt.z - body.position.z).applyQuaternion(q);
    return new C.Vec3(v.x, v.y, v.z);
  }
  function localDir(T, body, worldDir) { return worldDir.clone().applyQuaternion(bodyQuat(T, body).invert()).normalize(); }

  P.buildJoints = function () {
    var self = this, C = this.C, T = this.THREE;
    this.removeJoints();
    JOINTS.forEach(function (j) {
      var A = self.parts[j.a].body, B = self.parts[j.b].body, piv = self.bonePos(j.pivot, new T.Vector3());
      var pA = localOf(T, C, A, piv), pB = localOf(T, C, B, piv);
      var info = { def: j, a: A, b: B, pA: pA, pB: pB, nameA: j.a, nameB: j.b };
      // Positional joint only (v01 found cannon cone-twist / hinge axis equations inject spin into light limbs).
      var con = new C.PointToPointConstraint(A, pA, B, pB, 1e7);
      con.collideConnected = false;
      con.equations.forEach(function (e) { e.maxForce = 1e7; });
      var sB = self.segment(self.parts[j.b].def), dBw = sB.b.clone().sub(sB.a).normalize();
      var sA = self.segment(self.parts[j.a].def), dAw = sA.b.clone().sub(sA.a).normalize();
      if (j.type === 'cone') {
        info.axA = localDir(T, A, dBw); info.axB = localDir(T, B, dBw);
      } else {
        var hx = new T.Vector3().crossVectors(dAw, dBw);
        if (hx.lengthSq() < 1e-4) hx.crossVectors(dAw, new T.Vector3(0, 0, 1));
        if (hx.lengthSq() < 1e-4) hx.set(1, 0, 0);
        hx.normalize();
        info.dA = localDir(T, A, dAw); info.dB = localDir(T, B, dBw);
        info.axA = localDir(T, A, hx); info.axB = localDir(T, B, hx);
        info.rest = signedAngle(dAw, dBw, hx);
      }
      // reference frames at the hit, for twist measurement and the pose spring
      var qA = bodyQuat(T, A), qB = bodyQuat(T, B);
      info.qA0 = qA.clone(); info.qB0 = qB.clone();
      info.rel0 = qA.clone().invert().multiply(qB);
      self.world.addConstraint(con);
      info.con = con;
      self.joints.push(info);
    });
  };

  P.removeJoints = function () {
    var self = this;
    this.joints.forEach(function (j) { self.world.removeConstraint(j.con); });
    this.joints.length = 0;
  };

  // Hinge = point-to-point + two rotational equations that keep the hinge axes of both bodies parallel.
  var HingeCache = null;
  function Hinge(C, A, B, pA, pB, axisWorld) {
    if (!HingeCache) {
      HingeCache = class extends C.PointToPointConstraint {
        constructor(A, B, pA, pB, axA, axB) {
          super(A, pA, B, pB, 1e6);
          this.axisA = axA; this.axisB = axB;
          this.r1 = new C.RotationalEquation(A, B); this.r2 = new C.RotationalEquation(A, B);
          this.r1.maxAngle = 0; this.r2.maxAngle = 0;
          this.equations.push(this.r1, this.r2);
        }
        update() {
          super.update();
          var wA = this.bodyA.quaternion.vmult(this.axisA), wB = this.bodyB.quaternion.vmult(this.axisB);
          wA.tangents(this.r1.axisA, this.r2.axisA);
          this.r1.axisB.copy(wB); this.r2.axisB.copy(wB);
        }
      };
    }
    // bodies start identity-rotated, so local axis = world axis
    return new HingeCache(A, B, pA, pB, new C.Vec3(axisWorld.x, axisWorld.y, axisWorld.z), new C.Vec3(axisWorld.x, axisWorld.y, axisWorld.z));
  }

  function signedAngle(u, v, axis) {
    var c = u.clone().cross(v);
    return Math.atan2(c.dot(axis), u.dot(v));
  }

  // Twist of body B relative to body A around axis (world), measured from the pose at the hit.
  function twistAngle(T, j, qA, qB, axisW) {
    var dqA = qA.clone().multiply(j.qA0.clone().invert());
    var dqB = qB.clone().multiply(j.qB0.clone().invert());
    var rel = dqA.invert().multiply(dqB);
    if (rel.w < 0) rel.set(-rel.x, -rel.y, -rel.z, -rel.w);
    var v = new T.Vector3(rel.x, rel.y, rel.z);
    var proj = v.dot(axisW);
    return 2 * Math.atan2(proj, rel.w);
  }

  // Springy end stop. x = how far past the start of the ramp (radians). Returns the angular velocity change
  // (along the + direction of the measured angle) : pushes back, with damping that only removes energy.
  // Springy end stop, as an angular ACCELERATION so it is independent of step size.
  // x = how far past the start of the ramp (radians), vOut = relative spin toward further out.
  // Returns the change in relative angular velocity for this step: spring back, plus damping that only removes energy.
  function endStopPush(x, vOut, k, dt) {
    if (x <= 0) return 0;
    var acc = -k * x;                                   // spring
    var c = vOut > 0 ? 12 : 5;                          // damping: stronger while moving further out
    acc -= c * vOut;
    var dv = acc * dt;
    // never let damping reverse the outward spin in one step
    return Math.max(-1.5, Math.min(1.5, dv));
  }

  // Called after each physics step.
  //  - soft, springy joint limits: free inside the range; near each end a ramp of resistance starts, and the
  //    limb can go a little past against a rising spring, then is pushed back (damped, no energy added)
  //  - hold pose: optional spring toward a target pose (blend of the hit pose and a relaxed limp pose);
  //    hold pose 0 = no pose torque at all
  //  - velocity caps, joint separation safety snap, extra damping once down
  P.afterStep = function (dt) {
    if (!this.active) return;
    var self = this, T = this.THREE, P_ = this.params;
    var lim = P_.jointLimits == null ? 1 : P_.jointLimits;
    var soft = P_.limitSoftness == null ? 0.4 : P_.limitSoftness;
    var kEnd = (P_.endStopSpring == null ? 0.6 : P_.endStopSpring) * 250;
    var ramp = T.MathUtils.degToRad(4 + 26 * soft);
    var hold = P_.holdPose == null ? 0 : P_.holdPose;
    var limp = P_.limpPull == null ? 1 : P_.limpPull;
    var down = this.parts.pelvis.body.position.y < 0.45;
    this.joints.forEach(function (j) {
      var qA = bodyQuat(T, j.a), qB = bodyQuat(T, j.b);
      var mB = j.b.mass, mA = j.a.mass, wB = mA / (mA + mB), wA = mB / (mA + mB);
      if (j.def.type === 'hinge') {
        var ax = j.axA.clone().applyQuaternion(qA);
        // bend = rotation of the child relative to the parent around the hinge axis since the hit. Measured from the
        // relative rotation (not from the limb directions), so it stays continuous when a limb folds past straight
        // or the hinge axis of the child twists.
        var bend = twistAngle(T, j, qA, qB, ax);
        var lo = T.MathUtils.degToRad(j.def.min * lim), hi = T.MathUtils.degToRad(j.def.max * lim);
        var rel = relSpin(j.b, j.a, ax);
        var push = endStopPush(bend - (hi - ramp), rel, kEnd, dt) + endStopPush((lo + ramp) - bend, -rel, kEnd, dt) * -1;
        if (push !== 0) { addSpin(j.b, ax, push * wB); addSpin(j.a, ax, -push * wA); }
        if (hold > 0) {
          // relaxed limp: knees slightly bent (flexion is the negative direction for knees)
          var isKnee = j.def.min < -50;
          var target = isKnee ? j.rest + limp * (T.MathUtils.degToRad(-28) - j.rest) * 0.8 : j.rest + limp * (T.MathUtils.degToRad(30) - j.rest) * 0.6;
          var err = target - bend;
          var c = hold * (err * 18 * dt * 6 - rel * Math.min(1, 6 * dt) * 0.5);
          c = Math.max(-0.8, Math.min(0.8, c));
          addSpin(j.b, ax, c * wB); addSpin(j.a, ax, -c * wA);
        }
      } else {
        var axA = j.axA.clone().applyQuaternion(qA), axB = j.axB.clone().applyQuaternion(qB);
        var ang = axA.angleTo(axB), maxA = T.MathUtils.degToRad(j.def.swing * lim);
        var n = new T.Vector3().crossVectors(axA, axB);
        if (n.lengthSq() > 1e-8) {
          n.normalize();
          var rs = relSpin(j.b, j.a, n);
          var push2 = endStopPush(ang - (maxA - ramp), rs, kEnd, dt);
          if (push2 !== 0) { addSpin(j.b, n, push2 * wB); addSpin(j.a, n, -push2 * wA); }
          if (hold > 0 && limp > 0 && j.nameB === 'torso') {
            // relaxed spine: slight forward curl. curl direction = axis that tips the spine toward the chest.
            var fwd = self.torsoFwd0 ? self.torsoFwd0.clone().applyQuaternion(qB.clone().multiply(j.qB0.clone().invert())) : null;
            if (fwd) {
              var curl = new T.Vector3().crossVectors(axB, fwd).normalize();
              var targetA = T.MathUtils.degToRad(14) * limp;
              var signed = ang * (n.dot(curl) >= 0 ? 1 : -1);
              var e2 = targetA - signed;
              var rs2 = relSpin(j.b, j.a, curl);
              var c2 = hold * limp * (e2 * 6 - rs2 * 0.5) * Math.min(1, dt * 6) ;
              c2 = Math.max(-0.5, Math.min(0.5, c2));
              addSpin(j.b, curl, c2 * wB); addSpin(j.a, curl, -c2 * wA);
            }
          }
        }
        // twist end stops
        var tw = twistAngle(T, j, qA, qB, axA);
        var tmax = T.MathUtils.degToRad((j.def.twist || 30) * lim);
        var tv = relSpin(j.b, j.a, axA);
        var tp = endStopPush(tw - (tmax - ramp * 0.6), tv, kEnd, dt) - endStopPush(-tw - (tmax - ramp * 0.6), -tv, kEnd, dt);
        if (tp !== 0) { addSpin(j.b, axA, tp * wB); addSpin(j.a, axA, -tp * wA); }
      }
      if (hold > 0 && (1 - limp) > 0) {
        // pull toward the pose at the hit (relative rotation), weighted by (1 - limp pull)
        var relq = qA.clone().invert().multiply(qB);
        var dq = j.rel0.clone().multiply(relq.clone().invert());
        if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
        var an = 2 * Math.acos(Math.min(1, dq.w));
        if (an > 1e-3) {
          var sq = Math.sqrt(Math.max(1e-9, 1 - dq.w * dq.w));
          var axis = new T.Vector3(dq.x / sq, dq.y / sq, dq.z / sq).applyQuaternion(qA);
          var rv = relSpin(j.b, j.a, axis);
          var c3 = hold * (1 - limp) * (an * 30 - rv * 4) * dt;
          c3 = Math.max(-0.6, Math.min(0.6, c3));
          addSpin(j.b, axis, c3 * wB); addSpin(j.a, axis, -c3 * wA);
        }
      }
    });
    this.repairJoints();
    var vcap = P_.velocityCap || 16;
    Object.keys(this.parts).forEach(function (n) {
      var b = self.parts[n].body, w = b.angularVelocity, L = w.length(), v = b.velocity, vl = v.length();
      if (L > 18) w.scale(18 / L, w);
      if (vl > vcap) v.scale(vcap / v, v);
      if (!isFinite(vl) || !isFinite(L)) { v.set(0, 0, 0); w.set(0, 0, 0); }
      if (down) {
        var f = Math.max(0, 1 - 2.5 * dt), g = Math.max(0, 1 - 3.0 * dt);
        v.scale(f, v); w.scale(g, w);
      }
    });
    var sp = this.maxSpeed();
    this._avg = this._avg == null ? sp : this._avg + (sp - this._avg) * Math.min(1, dt / 0.25);
  };

  // Safety: if a joint's two pivot points separate more than the threshold, snap the child (and its descendants)
  // back so the pivots meet, and remove the separating velocity.
  P.repairJoints = function () {
    var C = this.C, thr = 0.035, self = this;
    this.joints.forEach(function (j) {
      var wa = j.a.quaternion.vmult(j.pA).vadd(j.a.position), wb = j.b.quaternion.vmult(j.pB).vadd(j.b.position);
      var d = wa.vsub(wb), dist = d.length();
      if (dist > self.maxSep) self.maxSep = dist;
      if (!(dist > thr)) return;
      self.snapCount++;
      var names = descendants(j.nameB);
      names.forEach(function (nm) {
        var b = self.parts[nm].body;
        b.position.vadd(d, b.position);
        b.previousPosition.copy(b.position);
      });
      var rv = j.b.velocity.vsub(j.a.velocity), dn = d.scale(1 / dist);
      var out = -rv.dot(dn);
      if (out > 0) { var imp = dn.scale(out); names.forEach(function (nm) { self.parts[nm].body.velocity.vadd(imp, self.parts[nm].body.velocity); }); }
    });
  };
  function descendants(name) {
    var out = [name], changed = true;
    while (changed) {
      changed = false;
      JOINTS.forEach(function (j) { if (out.indexOf(j.a) >= 0 && out.indexOf(j.b) < 0) { out.push(j.b); changed = true; } });
    }
    return out;
  }

  function relSpin(b, a, axis) {
    var wb = b.angularVelocity, wa = a.angularVelocity;
    return (wb.x - wa.x) * axis.x + (wb.y - wa.y) * axis.y + (wb.z - wa.z) * axis.z;
  }
  function addSpin(b, axis, amt) { b.angularVelocity.x += axis.x * amt; b.angularVelocity.y += axis.y * amt; b.angularVelocity.z += axis.z * amt; }

  function bodyQuat(T, b) { return new T.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); }
  function rotateBody(b, axis, ang, velocityOnly) {
    if (velocityOnly) {
      // stiffness acts on angular velocity (soft), so it never fights the joint limits hard
      b.angularVelocity.x += axis.x * ang * 8; b.angularVelocity.y += axis.y * ang * 8; b.angularVelocity.z += axis.z * ang * 8;
      return;
    }
    var h = ang / 2, s = Math.sin(h), qx = axis.x * s, qy = axis.y * s, qz = axis.z * s, qw = Math.cos(h), o = b.quaternion;
    var nx = qw * o.x + qx * o.w + qy * o.z - qz * o.y, ny = qw * o.y - qx * o.z + qy * o.w + qz * o.x,
        nz = qw * o.z + qx * o.y - qy * o.x + qz * o.w, nw = qw * o.w - qx * o.x - qy * o.y - qz * o.z;
    o.set(nx, ny, nz, nw);
  }
  function dampSpinAround(b, axis) {
    var w = b.angularVelocity, d = w.x * axis.x + w.y * axis.y + w.z * axis.z;
    w.x -= axis.x * d; w.y -= axis.y * d; w.z -= axis.z * d;
  }

  // Drive the bones from the physics bodies.
  P.applyToBones = function (dt) {
    if (!this.active) return;
    var T = this.THREE, map = new Map();
    var self = this;
    Object.keys(this.parts).forEach(function (n) {
      var p = self.parts[n], b = p.body, bq = bodyQuat(T, b), bp = new T.Vector3(b.position.x, b.position.y, b.position.z);
      p.offsets.forEach(function (o) { map.set(o.bone, { p: o.p.clone().applyQuaternion(bq).add(bp), q: bq.clone().multiply(o.q) }); });
    });
    this.model.updateMatrixWorld(true);
    this.boneOrder.forEach(function (bone) {
      var w = map.get(bone);
      if (!w) return;
      var pq = bone.parent.getWorldQuaternion(new T.Quaternion()), pp = bone.parent.getWorldPosition(new T.Vector3());
      bone.quaternion.copy(pq.invert()).multiply(w.q);
      bone.position.copy(w.p.sub(pp).applyQuaternion(pq));   // pq is inverted now
      bone.updateMatrixWorld(true);
    });
    this.updateFingers(dt || 1 / 120);
  };

  // Apply a hit impulse to the body closest to the contact point.
  P.hit = function (point, impulse) {
    var C = this.C, best = null, bd = Infinity, self = this;
    Object.keys(this.parts).forEach(function (n) {
      var b = self.parts[n].body, d = Math.hypot(b.position.x - point.x, b.position.y - point.y, b.position.z - point.z);
      if (d < bd) { bd = d; best = b; }
    });
    if (!best) return null;
    best.wakeUp();
    best.applyImpulse(new C.Vec3(impulse.x, impulse.y, impulse.z), new C.Vec3(point.x - best.position.x, point.y - best.position.y, point.z - best.position.z));
    return best;
  };

  // Largest speed of any body (for settle detection).
  P.avgSpeed = function () { return this._avg == null ? Infinity : this._avg; };

  P.maxSpeed = function () {
    var m = 0, self = this;
    Object.keys(this.parts).forEach(function (n) {
      var b = self.parts[n].body;
      m = Math.max(m, b.velocity.length() + 0.3 * b.angularVelocity.length());
    });
    return m;
  };

  // Which way is he lying? Uses the torso body: its local "up" (spine) and "forward" (chest) captured at the hit.
  P.setTorsoFrame = function (upWorld, fwdWorld) {
    var inv = bodyQuat(this.THREE, this.parts.torso.body).invert();
    this.torsoUp0 = upWorld.clone().applyQuaternion(inv); this.torsoFwd0 = fwdWorld.clone().applyQuaternion(inv);
  };
  P.lyingState = function () {
    var T = this.THREE, b = this.parts.torso.body, q = bodyQuat(T, b);
    var fwd = this.torsoFwd0.clone().applyQuaternion(q), side = new T.Vector3().crossVectors(this.torsoUp0, this.torsoFwd0).normalize().applyQuaternion(q);
    if (fwd.y > 0.45) return 'back';
    if (fwd.y < -0.45) return 'front';
    return side.y > 0 ? 'sideLeft' : 'sideRight';
  };


  // ---------- floppy fingers (procedural, no physics bodies) ----------
  // Each finger bone gets a damped spring on its bend angle. The spring target follows gravity and the hand's
  // acceleration (the finger lags behind the hand), with soft limits. fingerFlop 0 = frozen in the captured pose.
  P.initFingers = function () {
    var self = this;
    this.fingers = [];
    this.model.traverse(function (o) {
      if (o.isBone && /^FNG_/.test(o.name)) self.fingers.push({ bone: o, side: o.name.slice(-1), a: 0, v: 0, rest: null });
    });
    this._handPrev = {};
  };
  P.captureFingers = function () {
    this.fingers.forEach(function (f) { f.rest = f.bone.quaternion.clone(); f.a = 0; f.v = 0; });
    this._handPrev = {};
  };
  P.updateFingers = function (dt) {
    if (!this.fingers.length || dt <= 0) return;
    var T = this.THREE, flop = this.params.fingerFlop == null ? 0.6 : this.params.fingerFlop;
    var self = this;
    if (!this.active) return;
    ['L', 'R'].forEach(function (side) {
      var fs = self.fingers.filter(function (f) { return f.side === side; });
      if (!fs.length) return;
      var hb = self.parts['lowerArm' + side].body;
      var hp = new T.Vector3(hb.position.x, hb.position.y, hb.position.z);
      var prev = self._handPrev[side], acc = new T.Vector3();
      if (prev) {
        var vel = hp.clone().sub(prev.p).multiplyScalar(1 / dt);
        if (prev.v) acc = vel.clone().sub(prev.v).multiplyScalar(1 / dt);
        self._handPrev[side] = { p: hp, v: vel };
      } else self._handPrev[side] = { p: hp, v: null };
      if (acc.length() > 60) acc.multiplyScalar(60 / acc.length());
      // drive = gravity + opposite of hand acceleration (inertia lag), in world
      var drive = new T.Vector3(0, -9.8, 0).sub(acc.multiplyScalar(0.6));
      fs.forEach(function (f) {
        if (!f.rest) f.rest = f.bone.quaternion.clone();
        if (flop <= 0) { f.bone.quaternion.copy(f.rest); f.a = 0; f.v = 0; return; }
        var parent = f.bone.parent;
        var pq = parent.getWorldQuaternion(new T.Quaternion());
        // finger axis: local Y of the rest bone; bend around local X
        var bendAxisLocal = new T.Vector3(1, 0, 0);
        var fingerDir = new T.Vector3(0, 1, 0).applyQuaternion(pq.clone().multiply(f.rest));
        var axisW = bendAxisLocal.clone().applyQuaternion(pq.clone().multiply(f.rest));
        var perp = drive.clone().sub(fingerDir.clone().multiplyScalar(drive.dot(fingerDir)));
        var want = new T.Vector3().crossVectors(fingerDir, perp).dot(axisW) / 9.8;   // -1..1-ish
        var target = T.MathUtils.clamp(want * 0.45 * flop, -0.7, 0.7);
        var k = 90, c = 11;
        f.v += (-k * (f.a - target) - c * f.v) * dt;
        f.a += f.v * dt;
        var limA = 0.8;
        if (f.a > limA) { f.a = limA + (f.a - limA) * 0.3; if (f.v > 0) f.v *= 0.5; }
        if (f.a < -limA) { f.a = -limA + (f.a + limA) * 0.3; if (f.v < 0) f.v *= 0.5; }
        f.bone.quaternion.copy(f.rest).multiply(new T.Quaternion().setFromAxisAngle(bendAxisLocal, f.a));
      });
    });
  };

  // Back to animated: bodies become kinematic again and are parked on the bones by syncKinematic.
  P.deactivate = function () {
    var self = this, C = this.C;
    this.removeJoints();
    Object.keys(this.parts).forEach(function (n) {
      var b = self.parts[n].body;
      b.type = C.BODY_TYPES.KINEMATIC; b.mass = 0; b.updateMassProperties();
      b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0);
    });
    Object.keys(this.parts).forEach(function (n) { self.parts[n]._prev = null; });
    this.fingers.forEach(function (f) { if (f.rest) f.bone.quaternion.copy(f.rest); });
    this._avg = null;
    this.active = false;
  };

  P.parts3 = function () { return this.parts; };

  root.BHRagdoll = { Ragdoll: Ragdoll, PARTS: PARTS, JOINTS: JOINTS, GROUPS: { RAGDOLL: GROUP_RAGDOLL, WORLD: GROUP_WORLD, FIST: GROUP_FIST } };
})(window);
