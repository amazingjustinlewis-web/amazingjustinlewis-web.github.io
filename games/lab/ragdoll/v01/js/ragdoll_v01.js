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
 * Bodies are aligned to the WORLD axes when the ragdoll starts (identity rotation), so joint frames are easy
 * to reason about: the limits are measured from the pose he was in when he was hit.
 */
(function (root) {
  'use strict';

  // ---------- ragdoll layout ----------
  // bone: the bone this body drives.  tail: bone (or bones, averaged) at the far end of the segment, or a length
  // past the bone along its own axis ('tip').  r: radius as a fraction of segment length (boxes use it as half-width).
  var PARTS = [
    { name: 'pelvis',    bone: 'Hips',       tail: 'Spine1',     shape: 'box', r: 0.95, mass: 0.14 },
    { name: 'torso',     bone: 'Spine1',     tail: 'Neck',       shape: 'box', r: 0.42, mass: 0.30 },
    { name: 'head',      bone: 'Head',      tail: { tip: 0.24 }, shape: 'sphere', r: 0.46, mass: 0.07 },
    { name: 'upperArmL', bone: 'UpperArm_L', tail: 'LowerArm_L', shape: 'cyl', r: 0.20, mass: 0.035 },
    { name: 'lowerArmL', bone: 'LowerArm_L', tail: { tip: 0.36 }, shape: 'cyl', r: 0.17, mass: 0.03 },
    { name: 'upperArmR', bone: 'UpperArm_R', tail: 'LowerArm_R', shape: 'cyl', r: 0.20, mass: 0.035 },
    { name: 'lowerArmR', bone: 'LowerArm_R', tail: { tip: 0.36 }, shape: 'cyl', r: 0.17, mass: 0.03 },
    { name: 'thighL',    bone: 'Thigh_L',    tail: 'Shin_L',     shape: 'cyl', r: 0.22, mass: 0.11 },
    { name: 'shinL',     bone: 'Shin_L',     tail: 'Foot_L',     shape: 'cyl', r: 0.16, mass: 0.05 },
    { name: 'footL',     bone: 'Foot_L',     tail: 'Toe_L',      shape: 'box', r: 0.22, mass: 0.015 },
    { name: 'thighR',    bone: 'Thigh_R',    tail: 'Shin_R',     shape: 'cyl', r: 0.22, mass: 0.11 },
    { name: 'shinR',     bone: 'Shin_R',     tail: 'Foot_R',     shape: 'cyl', r: 0.16, mass: 0.05 },
    { name: 'footR',     bone: 'Foot_R',     tail: 'Toe_R',      shape: 'box', r: 0.22, mass: 0.015 }
  ];

  // Joints. type 'cone' = ball joint with a swing cone + twist limit (limits in degrees, scaled by the
  // "joint limits" slider). type 'hinge' = one-axis joint (elbows, knees) with a min/max bend in degrees.
  // pivot: the bone whose origin is the joint position.
  var JOINTS = [
    { a: 'pelvis', b: 'torso',     pivot: 'Spine1',     type: 'cone',  swing: 35, twist: 30 },
    { a: 'torso',  b: 'head',      pivot: 'Neck',       type: 'cone',  swing: 40, twist: 40 },
    { a: 'torso',  b: 'upperArmL', pivot: 'UpperArm_L', type: 'cone',  swing: 80, twist: 50 },
    { a: 'torso',  b: 'upperArmR', pivot: 'UpperArm_R', type: 'cone',  swing: 80, twist: 50 },
    { a: 'upperArmL', b: 'lowerArmL', pivot: 'LowerArm_L', type: 'hinge', min: -5,  max: 145 },
    { a: 'upperArmR', b: 'lowerArmR', pivot: 'LowerArm_R', type: 'hinge', min: -5,  max: 145 },
    { a: 'pelvis', b: 'thighL',    pivot: 'Thigh_L',    type: 'cone',  swing: 70, twist: 35 },
    { a: 'pelvis', b: 'thighR',    pivot: 'Thigh_R',    type: 'cone',  swing: 70, twist: 35 },
    { a: 'thighL', b: 'shinL',     pivot: 'Shin_L',     type: 'hinge', min: -140, max: 5 },
    { a: 'thighR', b: 'shinR',     pivot: 'Shin_R',     type: 'hinge', min: -140, max: 5 },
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
    this.build();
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

  P.build = function () {
    var C = this.C, self = this;
    this.mat = new C.Material('ragdoll');
    PARTS.forEach(function (def) {
      var seg = self.segment(def), r = Math.max(0.025, def.r * seg.len), shape, half = null;
      if (def.shape === 'sphere') { shape = new C.Sphere(Math.max(0.08, r * seg.len * 1.1)); }
      else if (def.shape === 'box') {
        half = def.name === 'pelvis' ? [seg.len * 1.6, seg.len * 0.8, seg.len * 1.0]
             : def.name === 'torso' ? [seg.len * r * 1.25, seg.len * 0.55, seg.len * r * 0.8]
             : [seg.len * 0.5, 0.045, seg.len * r];
        // feet: long axis along the foot (a -> toe); pelvis/torso: wider than deep
        if (def.name.indexOf('foot') === 0) {
          var d = seg.b.clone().sub(seg.a);
          half = Math.abs(d.x) > Math.abs(d.z) ? [seg.len * 0.55, 0.045, 0.05] : [0.05, 0.045, seg.len * 0.55];
        }
        shape = new C.Box(new C.Vec3(half[0], half[1], half[2]));
      } else {
        shape = new C.Cylinder(r, r, seg.len * 0.92, 8);
        // cylinders are Y-aligned; rotate the shape so it follows the segment's main world axis
        var d2 = seg.b.clone().sub(seg.a).normalize(), ax = Math.abs(d2.x) > Math.abs(d2.y) ? (Math.abs(d2.x) > Math.abs(d2.z) ? 'x' : 'z') : (Math.abs(d2.y) > Math.abs(d2.z) ? 'y' : 'z');
        var q = new C.Quaternion();
        if (ax === 'x') q.setFromAxisAngle(new C.Vec3(0, 0, 1), Math.PI / 2);
        if (ax === 'z') q.setFromAxisAngle(new C.Vec3(1, 0, 0), Math.PI / 2);
        shape = { shape: shape, q: q };
      }
      var body = new C.Body({ mass: 0, type: C.BODY_TYPES.KINEMATIC, material: self.mat, collisionFilterGroup: GROUP_RAGDOLL, collisionFilterMask: GROUP_WORLD | GROUP_FIST, allowSleep: false });
      if (shape.shape) body.addShape(shape.shape, new C.Vec3(), shape.q); else body.addShape(shape);
      body.position.set(seg.c.x, seg.c.y, seg.c.z);
      self.world.addBody(body);
      self.parts[def.name] = { def: def, body: body, massFrac: def.mass, driven: [] };
    });
    // Bones driven by each body: the part bone plus in-between bones that should follow it rigidly.
    var follow = { pelvis: ['Hips'], torso: ['Spine1', 'Spine2', 'Spine3', 'Clavicle_L', 'Clavicle_R'], head: ['Neck', 'Head'],
      lowerArmL: ['LowerArm_L'], lowerArmR: ['LowerArm_R'] };
    Object.keys(this.parts).forEach(function (n) {
      var p = self.parts[n], names = follow[n] || [p.def.bone];
      p.driven = names.map(function (bn) { return self.bones[bn]; }).filter(Boolean);
    });
    // Bone update order: parents before children.
    var list = [];
    this.model.traverse(function (o) { if (o.isBone) list.push(o); });
    this.boneOrder = list;
    this.applyMass();
  };

  P.applyMass = function () {
    var self = this, total = this.params.bodyMass;
    Object.keys(this.parts).forEach(function (n) {
      var p = self.parts[n];
      p.mass = Math.max(0.2, total * p.massFrac);
      if (self.active) { p.body.mass = p.mass; p.body.updateMassProperties(); }
    });
  };

  P.applyDamping = function () {
    var self = this, ld = this.params.linearDamping, ad = this.params.angularDamping;
    Object.keys(this.parts).forEach(function (n) { var b = self.parts[n].body; b.linearDamping = ld; b.angularDamping = ad; });
  };

  // While animated: park every body on its segment (called every frame before the hit).
  P.syncKinematic = function (dt) {
    var self = this;
    Object.keys(this.parts).forEach(function (n) {
      var p = self.parts[n], seg = self.segment(p.def), b = p.body, prev = self._prev[n];
      if (prev && dt > 0) { b.velocity.set((seg.c.x - prev.x) / dt, (seg.c.y - prev.y) / dt, (seg.c.z - prev.z) / dt); }
      b.position.set(seg.c.x, seg.c.y, seg.c.z);
      b.quaternion.set(0, 0, 0, 1);
      self._prev[n] = seg.c.clone();
    });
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
      b.velocity.scale(1, b.velocity);          // keep pose velocity estimated while kinematic
      b.angularVelocity.set(0, 0, 0);
      // very thin bodies (feet, forearms) have tiny inertia and spin wildly; give them a floor
      var I = b.inertia, fl = 0.012 * b.mass;
      I.set(Math.max(I.x, fl), Math.max(I.y, fl), Math.max(I.z, fl));
      b.invInertia.set(1 / I.x, 1 / I.y, 1 / I.z);
      b.wakeUp();
      // capture offsets: body is identity-rotated and centred on the segment right now
      p.offsets = p.driven.map(function (bone) {
        var wp = bone.getWorldPosition(new T.Vector3()), wq = bone.getWorldQuaternion(new T.Quaternion());
        return { bone: bone, p: wp.sub(new T.Vector3(b.position.x, b.position.y, b.position.z)), q: wq };
      });
    });
    this.applyDamping();
    this.buildJoints();
    this.active = true;
  };

  P.buildJoints = function () {
    var self = this, C = this.C, T = this.THREE, lim = this.params.jointLimits;
    this.removeJoints();
    JOINTS.forEach(function (j) {
      var A = self.parts[j.a].body, B = self.parts[j.b].body, piv = self.bonePos(j.pivot, new T.Vector3());
      var pA = new C.Vec3(piv.x - A.position.x, piv.y - A.position.y, piv.z - A.position.z);
      var pB = new C.Vec3(piv.x - B.position.x, piv.y - B.position.y, piv.z - B.position.z);
      var con, info = { def: j, a: A, b: B, pA: pA, pB: pB };
      // Positional joint only. cannon-es cone-twist / hinge axis equations injected spin into the light
      // limb bodies (they never settled), so angular limits are applied softly in afterStep instead.
      con = new C.PointToPointConstraint(A, pA, B, pB, 1e6);
      con.collideConnected = false;
      if (j.type === 'cone') {
        var segB = self.segment(self.parts[j.b].def), ax = segB.b.clone().sub(segB.a).normalize();
        if (j.b === 'torso') ax.set(0, 1, 0);
        info.axis = ax;
      } else {
        var sA = self.segment(self.parts[j.a].def), sB = self.segment(self.parts[j.b].def);
        var dA = sA.b.clone().sub(sA.a).normalize(), dB = sB.b.clone().sub(sB.a).normalize();
        var hx = new T.Vector3().crossVectors(dA, dB);
        if (hx.lengthSq() < 1e-4) hx.crossVectors(dA, new T.Vector3(0, 0, 1));
        if (hx.lengthSq() < 1e-4) hx.set(1, 0, 0);
        hx.normalize();
        info.axis = hx; info.dA = dA; info.dB = dB;
        info.rest = signedAngle(dA, dB, hx);
      }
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

  // Called after each physics step.
  //  - soft joint limits: when a joint bends past its limit, bleed off the relative spin that pushes it further
  //    (velocity only, never a position snap, so it cannot inject energy)
  //  - joint stiffness: gentle velocity spring back toward the pose at the hit (0 by default)
  //  - spin cap, and extra damping once the body is down on the ice so it comes to rest
  P.afterStep = function (dt) {
    if (!this.active) return;
    var self = this, T = this.THREE, lim = this.params.jointLimits, stiff = this.params.jointStiffness;
    var down = this.parts.pelvis.body.position.y < 0.45;
    this.joints.forEach(function (j) {
      var qA = bodyQuat(T, j.a), qB = bodyQuat(T, j.b);
      if (j.def.type === 'hinge') {
        var dA = j.dA.clone().applyQuaternion(qA), dB = j.dB.clone().applyQuaternion(qB), ax = j.axis.clone().applyQuaternion(qA);
        var bend = signedAngle(dA, dB, ax) - j.rest;
        var lo = T.MathUtils.degToRad(j.def.min * lim), hi = T.MathUtils.degToRad(j.def.max * lim);
        var over = bend < lo ? -1 : bend > hi ? 1 : 0;      // -1 below min, +1 above max
        if (over !== 0) {
          var rel = relSpin(j.b, j.a, ax);                  // d(bend)/dt sign
          if (rel * over > 0) addSpin(j.b, ax, -rel * 0.5), addSpin(j.a, ax, rel * 0.5);
        }
      } else {
        var axA = j.axis.clone().applyQuaternion(qA), axB = j.axis.clone().applyQuaternion(qB);
        var ang = axA.angleTo(axB), maxA = T.MathUtils.degToRad(j.def.swing * lim);
        if (ang > maxA) {
          var n = new T.Vector3().crossVectors(axA, axB);
          if (n.lengthSq() > 1e-8) {
            n.normalize();
            var rs = relSpin(j.b, j.a, n);
            if (rs > 0) { addSpin(j.b, n, -rs * 0.5); addSpin(j.a, n, rs * 0.5); }
          }
        }
      }
      if (stiff > 0) {
        var relq = qA.clone().invert().multiply(qB);
        var an = 2 * Math.acos(Math.min(1, Math.abs(relq.w)));
        if (an > 1e-3) {
          var sq = Math.sqrt(Math.max(1e-9, 1 - relq.w * relq.w)), axis = new T.Vector3(relq.x / sq, relq.y / sq, relq.z / sq).applyQuaternion(qA);
          if (relq.w < 0) axis.negate();
          var k = Math.min(0.5, stiff * dt * 6) * an * 4;
          addSpin(j.b, axis, -k * 0.5); addSpin(j.a, axis, k * 0.5);
        }
      }
    });
    Object.keys(this.parts).forEach(function (n) {
      var b = self.parts[n].body, w = b.angularVelocity, L = w.length();
      if (L > 14) w.scale(14 / L, w);                         // spin cap
      if (down) {                                            // extra ice damping once he is down
        var f = Math.max(0, 1 - 2.5 * dt), g = Math.max(0, 1 - 3.0 * dt);
        b.velocity.scale(f, b.velocity); w.scale(g, w);
      }
    });
    // rolling average of the fastest body over the last ~0.5 s (used for settle detection)
    var sp = this.maxSpeed();
    this._avg = this._avg == null ? sp : this._avg + (sp - this._avg) * Math.min(1, dt / 0.5);
  };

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
  P.applyToBones = function () {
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
  P.setTorsoFrame = function (upWorld, fwdWorld) { this.torsoUp0 = upWorld.clone(); this.torsoFwd0 = fwdWorld.clone(); };
  P.lyingState = function () {
    var T = this.THREE, b = this.parts.torso.body, q = bodyQuat(T, b);
    var fwd = this.torsoFwd0.clone().applyQuaternion(q), side = new T.Vector3().crossVectors(this.torsoUp0, this.torsoFwd0).normalize().applyQuaternion(q);
    if (fwd.y > 0.45) return 'back';
    if (fwd.y < -0.45) return 'front';
    return side.y > 0 ? 'sideLeft' : 'sideRight';
  };

  // Back to animated: bodies become kinematic again and are parked on the bones by syncKinematic.
  P.deactivate = function () {
    var self = this, C = this.C;
    this.removeJoints();
    Object.keys(this.parts).forEach(function (n) {
      var b = self.parts[n].body;
      b.type = C.BODY_TYPES.KINEMATIC; b.mass = 0; b.updateMassProperties();
      b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0);
      b.quaternion.set(0, 0, 0, 1);
    });
    this._prev = {};
    this._avg = null;
    this.active = false;
  };

  P.parts3 = function () { return this.parts; };

  root.BHRagdoll = { Ragdoll: Ragdoll, PARTS: PARTS, JOINTS: JOINTS, GROUPS: { RAGDOLL: GROUP_RAGDOLL, WORLD: GROUP_WORLD, FIST: GROUP_FIST } };
})(window);
