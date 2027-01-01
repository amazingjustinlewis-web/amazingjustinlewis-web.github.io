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
  // v03: limits are in degrees AT THE DEFAULT "Joint limits" slider of 2 (v02 used 1), and the slider scales all of
  // them (effective = value * slider / 2). Hinges also carry off-axis limits: twist = rotation around the child
  // bone axis, side = sideways bend. cap = hard anatomical ceiling in degrees that the slider can never exceed.
  var JOINTS = [
    { a: 'pelvis', b: 'torso',     pivot: 'Spine1',     type: 'cone',  swing: 50, twist: 35 },
    { a: 'torso',  b: 'head',      pivot: 'Neck',       type: 'cone',  swing: 60, twist: 80, loose: true },
    { a: 'torso',  b: 'upperArmL', pivot: 'UpperArm_L', type: 'cone',  swing: 85, twist: 30 },
    { a: 'torso',  b: 'upperArmR', pivot: 'UpperArm_R', type: 'cone',  swing: 85, twist: 30 },
    { a: 'upperArmL', b: 'lowerArmL', pivot: 'LowerArm_L', type: 'hinge', min: 0,    max: 150, twist: 15, side: 10, capMin: -4, capMax: 152 },
    { a: 'upperArmR', b: 'lowerArmR', pivot: 'LowerArm_R', type: 'hinge', min: 0,    max: 150, twist: 15, side: 10, capMin: -4, capMax: 152 },
    { a: 'pelvis', b: 'thighL',    pivot: 'Thigh_L',    type: 'cone',  swing: 65, twist: 25 },
    { a: 'pelvis', b: 'thighR',    pivot: 'Thigh_R',    type: 'cone',  swing: 65, twist: 25 },
    { a: 'thighL', b: 'shinL',     pivot: 'Shin_L',     type: 'hinge', min: -150, max: 4, twist: 10, side: 8, capMin: -155, capMax: 6 },
    { a: 'thighR', b: 'shinR',     pivot: 'Shin_R',     type: 'hinge', min: -150, max: 4, twist: 10, side: 8, capMin: -155, capMax: 6 },
    { a: 'shinL',  b: 'footL',     pivot: 'Foot_L',     type: 'cone',  swing: 30, twist: 15 },
    { a: 'shinR',  b: 'footR',     pivot: 'Foot_R',     type: 'cone',  swing: 30, twist: 15 }
  ];

  var HIP_TWIST_CAP = 22;     // v05: hip twist never exceeds 22 degrees
  var JOINT_LIMITS_MIN = 0.7; // v05: below this the joint snap safety fires constantly (limbs stretch / flail)
  var GROUP_RAGDOLL = 2, GROUP_WORLD = 1, GROUP_FIST = 4;

  // v05: selective self-collision. Every part keeps the RAGDOLL bit (so the world and fist still see it) and gets
  // its own bit; a part's mask lists the bits of the parts it may touch. Only the pairs below collide:
  // forearms (which carry the hands) vs torso, the opposite forearm and the opposite upper arm, and
  // left thigh/shin vs right thigh/shin. Jointed neighbours are never paired, and the joints also skip them.
  var PART_BIT = { pelvis: 8, torso: 16, head: 32, upperArmL: 64, lowerArmL: 128, upperArmR: 256, lowerArmR: 512,
    thighL: 1024, shinL: 2048, footL: 4096, thighR: 8192, shinR: 16384, footR: 32768 };
  var SELF_PAIRS = [
    ['lowerArmL', 'torso'], ['lowerArmR', 'torso'],
    ['lowerArmL', 'lowerArmR'],
    ['lowerArmL', 'upperArmR'], ['lowerArmR', 'upperArmL'],
    ['thighL', 'thighR'], ['thighL', 'shinR'], ['shinL', 'thighR'], ['shinL', 'shinR']
  ];
  var SELF_MASK = {};
  Object.keys(PART_BIT).forEach(function (n) { SELF_MASK[n] = 0; });
  SELF_PAIRS.forEach(function (pr) { SELF_MASK[pr[0]] |= PART_BIT[pr[1]]; SELF_MASK[pr[1]] |= PART_BIT[pr[0]]; });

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
    this.armMat = new C.Material('ragdollArms');   // v04: arms/hands get their own material so they grip the ice a bit more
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
        // v05: the fitted thigh cylinders start too close together at the hips. Slim only their colliders,
        // most at the hips where they overlap in the stance, keeping more of the width toward the knees.
        if (/^thigh[LR]$/.test(def.name)) {
          var hipR = r * 0.58, kneeR = r * 0.82;
          var plusYIsKnee = lb.y >= la.y;
          shape = new C.Cylinder(plusYIsKnee ? kneeR : hipR, plusYIsKnee ? hipR : kneeR, Math.max(0.04, len - r * 0.5), 8);
          info.radius = Math.max(hipR, kneeR);
        }
      }
      var body = new C.Body({ mass: 0, type: C.BODY_TYPES.KINEMATIC, material: /Arm/.test(def.name) ? self.armMat : self.mat, collisionFilterGroup: GROUP_RAGDOLL | PART_BIT[def.name], collisionFilterMask: GROUP_WORLD | GROUP_FIST | SELF_MASK[def.name], allowSleep: false });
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
    // v03: the wrists (Hand_*) and forearm twist bones are driven explicitly by the forearm body, with the offset
    // captured at the hit, so the hands always stay locked to the forearm.
    var follow = { pelvis: ['Hips'], torso: ['Spine1', 'Spine2', 'Spine3', 'Clavicle_L', 'Clavicle_R'], head: ['Neck', 'Head'],
      lowerArmL: ['LowerArm_L', 'TW_LowerArm0_L', 'TW_LowerArm1_L', 'TW_LowerArm2_L', 'Hand_L'],
      lowerArmR: ['LowerArm_R', 'TW_LowerArm0_R', 'TW_LowerArm1_R', 'TW_LowerArm2_R', 'Hand_R'],
      upperArmL: ['UpperArm_L', 'TW_UpperArm_L'], upperArmR: ['UpperArm_R', 'TW_UpperArm_R'] };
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

  // v03: body mass can never go below 10 kg (0 made every body ~0.2 kg and the solver blew up to NaN).
  P.safeTotalMass = function () {
    var t = +this.params.bodyMass;
    if (!isFinite(t)) t = 80;
    return Math.max(10, Math.min(400, t));
  };

  // v04: p.mass is the mass the bodies currently HAVE; p.targetMass is what the Body mass slider asks for.
  // While he is ragdolled a change is blended in over at most 1.5 s (stepMass), so the solver never sees a sudden
  // jump. While he is standing (parked, kinematic) the new mass is simply used on the next ragdoll.
  P.computeTargets = function () {
    var self = this, total = this.safeTotalMass();
    var t = {};
    Object.keys(this.parts).forEach(function (n) {
      var p = self.parts[n];
      t[n] = Math.max(0.3, total * p.massFrac);
      if (!isFinite(t[n])) t[n] = 1;
    });
    // minimum mass ratio between connected bodies: a very light forearm / foot next to a heavy neighbour
    // makes the point constraint fight wildly, so lift light bodies toward 1/3 of their neighbour.
    for (var it = 0; it < 3; it++) JOINTS.forEach(function (j) {
      if (t[j.b] < t[j.a] / 3) t[j.b] = t[j.a] / 3;
      if (t[j.a] < t[j.b] / 3) t[j.a] = t[j.b] / 3;
    });
    Object.keys(this.parts).forEach(function (n) { self.parts[n].targetMass = t[n]; });
  };

  P.setBodyMass = function (p, m) {
    if (!isFinite(m) || m <= 0) return;
    p.mass = m;
    if (this.active) {
      p.body.mass = m;
      p.body.updateMassProperties();     // mass and inertia are rescaled together
      this.inertiaFloor(p.body);
      p.body.wakeUp();
    }
  };

  P.applyMass = function () {
    var self = this;
    this.computeTargets();
    var snap = !this.active || this.maxSpeed() < 0.35;    // standing or at rest: apply straight away
    Object.keys(this.parts).forEach(function (n) {
      var p = self.parts[n];
      if (snap || !(p.mass > 0)) self.setBodyMass(p, p.targetMass);
    });
    this.scaleConstraints();
  };

  // Blend the applied mass toward the requested mass (every physics step while ragdolled).
  // A full 80 -> 10 kg change, or any larger one, arrives in 1.5 s; smaller changes arrive sooner.
  P.stepMass = function (dt) {
    var self = this;
    if (!this.active) return;
    var changed = false;
    Object.keys(this.parts).forEach(function (n) {
      var p = self.parts[n];
      if (!(p.targetMass > 0) || !(p.mass > 0) || p.mass === p.targetMass) return;
      if (!p._mb || p._mb.to !== p.targetMass || p._mb.last !== p.mass) {
        var lr = Math.log(p.targetMass / p.mass);
        p._mb = { from: p.mass, to: p.targetMass, lr: lr, t: 0, dur: Math.max(0.15, 1.5 * Math.min(1, Math.abs(lr) / Math.log(8))), last: p.mass };
      }
      var m = p._mb;
      m.t += dt;
      var nm = m.t >= m.dur ? m.to : m.from * Math.exp(m.lr * m.t / m.dur);
      self.setBodyMass(p, nm);
      m.last = p.mass;
      if (nm === m.to) p._mb = null;
      changed = true;
    });
    if (changed) this.scaleConstraints();
  };

  // v04: joint constraint strength follows the body mass, so a light body never gets relatively
  // over-strong constraint impulses (what makes light ragdolls jitter or explode).
  P.scaleConstraints = function () {
    var f = Math.max(0.1, Math.min(5, this.safeTotalMass() / 80));
    this.joints.forEach(function (j) {
      if (!j.con) return;
      j.con.equations.forEach(function (e) { e.maxForce = 1e7 * f; });
    });
  };

  P.inertiaFloor = function (b) {
    var I = b.inertia, m = isFinite(b.mass) && b.mass > 0 ? b.mass : 1, fl = 0.012 * m;
    var ix = isFinite(I.x) ? I.x : 0, iy = isFinite(I.y) ? I.y : 0, iz = isFinite(I.z) ? I.z : 0;
    I.set(Math.max(ix, fl), Math.max(iy, fl), Math.max(iz, fl));
    b.invInertia.set(1 / I.x, 1 / I.y, 1 / I.z);
    b.invMass = b.type === this.C.BODY_TYPES.DYNAMIC ? 1 / m : 0;
  };

  // v03: true if any body has a non-finite position, rotation or velocity.
  P.hasNaN = function () {
    var bad = !!this.broken;
    Object.keys(this.parts).forEach(function (n) {
      var b = this.parts[n].body, q = b.quaternion, p = b.position, v = b.velocity, w = b.angularVelocity;
      if (![p.x, p.y, p.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z, w.x, w.y, w.z].every(isFinite)) bad = true;
      if (Math.abs(p.x) > 1e4 || Math.abs(p.y) > 1e4 || Math.abs(p.z) > 1e4) bad = true;
    }, this);
    return bad;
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
      if (p.targetMass > 0) p.mass = p.targetMass;   // v04: standing mass changes apply on the next ragdoll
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
    this.scaleConstraints();
    this.captureFingers();
    this.snapCount = 0; this.maxSep = 0; this.broken = false;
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
  // v03: joint angle measurements in world space, all relative to the pose at the hit.
  // twist of B relative to A around a world axis: swing-twist decomposition of the relative rotation change.
  function relChange(T, j, qA, qB) {
    // rotation that takes A's hit orientation to now, and same for B; relative change of B vs A, in world
    var dA = qA.clone().multiply(j.qA0.clone().invert());
    var dB = qB.clone().multiply(j.qB0.clone().invert());
    var rel = dB.multiply(dA.clone().invert());     // world-space rotation of B relative to A since the hit
    if (rel.w < 0) rel.set(-rel.x, -rel.y, -rel.z, -rel.w);
    return rel;
  }
  function twistOf(rel, axisW) {
    var proj = rel.x * axisW.x + rel.y * axisW.y + rel.z * axisW.z;
    return 2 * Math.atan2(proj, rel.w);
  }
  // swing-twist: remove the twist around axisW, return remaining rotation quaternion (world)
  function swingOf(T, rel, axisW) {
    var proj = rel.x * axisW.x + rel.y * axisW.y + rel.z * axisW.z;
    var tw = new T.Quaternion(axisW.x * proj, axisW.y * proj, axisW.z * proj, rel.w);
    if (tw.lengthSq() < 1e-12) return rel.clone();
    tw.normalize();
    var sw = rel.clone().multiply(tw.invert());
    if (sw.w < 0) sw.set(-sw.x, -sw.y, -sw.z, -sw.w);
    return sw;
  }
  function quatAngle(q) { return 2 * Math.atan2(Math.hypot(q.x, q.y, q.z), Math.abs(q.w)); }
  function quatAxis(T, q) {
    var v = new T.Vector3(q.x, q.y, q.z), l = v.length();
    if (l < 1e-9) return null;
    if (q.w < 0) v.negate();
    return v.multiplyScalar(1 / l);
  }

  // Firm, damped pull-back used only once a joint is past its limit plus the allowed slack.
  // Rotates the bodies back toward the limit by a small fraction per step (capped), so a hard hit can never
  // leave a limb folded backwards, while staying smooth.
  function pullBack(j, axisWorld, excess, wA, wB) {
    if (!(excess > 0) || !axisWorld) return;
    var corr = Math.min(excess * 0.5, 0.15);
    rotateBody(j.b, axisWorld, -corr * wB);
    rotateBody(j.a, axisWorld, corr * wA);
  }

  // Called after each physics step.
  P.afterStep = function (dt) {
    if (!this.active) return;
    var self = this, T = this.THREE, P_ = this.params;
    if (!(dt > 0) || !isFinite(dt)) return;
    this.stepMass(dt);
    // v03: "Joint limits" default 2 == the old feel of 1; the slider scales every limit.
    var limRaw = P_.jointLimits == null ? 2 : +P_.jointLimits;
    if (!isFinite(limRaw)) limRaw = 2;
    var lim = Math.max(JOINT_LIMITS_MIN, limRaw) / 2;   // v05: never below the stable slider minimum
    var soft = P_.limitSoftness == null ? 0.15 : +P_.limitSoftness;
    if (!isFinite(soft)) soft = 0.15;
    soft = Math.max(0, Math.min(1, soft));
    var stiff = P_.jointStiffness == null ? 0 : +P_.jointStiffness;
    if (!isFinite(stiff)) stiff = 0;
    stiff = Math.max(0, Math.min(1, stiff));
    // v03: Joint stiffness scales the end-stop springs (was unused in v02)
    var kEnd = (P_.endStopSpring == null ? 0.6 : P_.endStopSpring) * 320 * (0.6 + 1.6 * stiff);
    if (!isFinite(kEnd)) kEnd = 190;
    var ramp = T.MathUtils.degToRad(3 + 22 * soft);
    var slack = T.MathUtils.degToRad(2 + 10 * soft);   // how far past the limit before the firm pull-back
    var hold = P_.holdPose == null ? 0 : P_.holdPose;
    // v04: the pose-hold / limp pull is scaled by gravity. With no gravity nothing counters it, so it
    // slowly crunched the arms inward; at or below zero gravity it is off, fading in up to ~1 g.
    var grav = P_.gravity == null ? 12.8 : +P_.gravity;
    if (!isFinite(grav)) grav = 12.8;
    hold = hold * (grav <= 0 ? 0 : Math.min(1, grav / 9.8));
    // v04 OPEN: in zero or negative gravity the arms can still swing inward after a hit, even with Hold pose 0.
    // Tested separately: end stops, shoulder/elbow limits, joint forces, angular damping, collisions, spent fist
    // and bone driving. None was identified as the sole cause. With no hit he stays perfectly still, and the
    // arms also swing inward with afterStep off. Joints are positional PointToPointConstraints (no motors),
    // and the ragdoll bodies do not collide with each other.
    var limp = P_.limpPull == null ? 1 : P_.limpPull;
    var down = this.parts.pelvis.body.position.y < 0.45;
    var D2R = T.MathUtils.degToRad;
    // keep value within [lo, hi]: spring end stop + firm pull-back + stiffness damping. axisW is the world axis
    // along which +spin increases value.
    function limitPair(j, axisW, value, lo, hi, wA, wB, k) {
      if (!axisW || !isFinite(value)) return;
      var rel = relSpin(j.b, j.a, axisW);
      // v04: end stops act only PAST the limits, never as a pull toward a pose from inside the range
      var push = endStopPush(value - hi, rel, k, dt) - endStopPush(lo - value, -rel, k, dt);
      if (push !== 0 && isFinite(push)) { addSpin(j.b, axisW, push * wB); addSpin(j.a, axisW, -push * wA); }
      if ((value > hi && rel > 0) || (value < lo && rel < 0)) { var kill = -rel * 0.5; addSpin(j.b, axisW, kill * wB); addSpin(j.a, axisW, -kill * wA); }
      if (value > hi + slack) pullBack(j, axisW, value - (hi + slack), wA, wB);
      else if (value < lo - slack) { var neg = axisW.clone().negate(); pullBack(j, neg, (lo - slack) - value, wA, wB); }
      if (stiff > 0) {
        var dd = -rel * Math.min(0.5, stiff * 6 * dt);
        if (isFinite(dd)) { addSpin(j.b, axisW, dd * wB); addSpin(j.a, axisW, -dd * wA); }
      }
    }
    this.joints.forEach(function (j) {
      var qA = bodyQuat(T, j.a), qB = bodyQuat(T, j.b);
      var mB = j.b.mass, mA = j.a.mass;
      if (!(mA > 0) || !(mB > 0)) { mA = 1; mB = 1; }
      var wB = mA / (mA + mB), wA = mB / (mA + mB);
      var dAw = qA.clone();   // v03: local axes are in body space, so rotate by the current body orientation
      var rel = relChange(T, j, qA, qB);
      if (j.def.type === 'hinge') {
        var hW = j.axA.clone().applyQuaternion(dAw).normalize();          // hinge axis, carried by parent
        var bend = twistOf(rel, hW);
        var lo = D2R(j.def.min * lim), hi = D2R(j.def.max * lim);
        if (j.def.capMin != null) lo = Math.max(lo, D2R(j.def.capMin));
        if (j.def.capMax != null) hi = Math.min(hi, D2R(j.def.capMax));
        limitPair(j, hW, bend, lo, hi, wA, wB, kEnd);
        // off-axis rotation = what's left after removing the bend
        var sw = swingOf(T, rel, hW);
        var dBw = qB.clone();
        var childW = j.dB.clone().applyQuaternion(dBw).normalize();       // child bone axis now
        var sideW = new T.Vector3().crossVectors(hW, j.dA.clone().applyQuaternion(dAw)).normalize();
        var twc = twistOf(sw, childW), sdc = twistOf(sw, sideW);
        var tmax = D2R((j.def.twist || 12) * lim), smax = D2R((j.def.side || 10) * lim);
        limitPair(j, childW, twc, -tmax, tmax, wA, wB, kEnd);
        limitPair(j, sideW, sdc, -smax, smax, wA, wB, kEnd);
        if (hold > 0) {
          var isKnee = j.def.min < -50;
          var target = isKnee ? j.rest + limp * (D2R(-28) - j.rest) * 0.8 : j.rest + limp * (D2R(30) - j.rest) * 0.6;
          var err = target - bend;
          var c = hold * (err * 18 * dt * 6 - relSpin(j.b, j.a, hW) * Math.min(1, 6 * dt) * 0.5);
          c = Math.max(-0.8, Math.min(0.8, c));
          addSpin(j.b, hW, c * wB); addSpin(j.a, hW, -c * wA);
        }
      } else {
        var axA = j.axA.clone().applyQuaternion(qA), axB = j.axB.clone().applyQuaternion(qB);
        var ang = axA.angleTo(axB), maxA = D2R(j.def.swing * lim);
        var n = new T.Vector3().crossVectors(axA, axB);
        if (n.lengthSq() > 1e-8) {
          n.normalize();
          var rs = relSpin(j.b, j.a, n);
          var push2 = endStopPush(ang - maxA, rs, kEnd, dt);   // v04: only past the swing limit
          if (push2 !== 0) { addSpin(j.b, n, push2 * wB); addSpin(j.a, n, -push2 * wA); }
          if (ang > maxA + slack) pullBack(j, n, ang - (maxA + slack), wA, wB);
          if (hold > 0 && limp > 0 && j.nameB === 'torso') {
            var fwd = self.torsoFwd0 ? self.torsoFwd0.clone().applyQuaternion(qB.clone().multiply(j.qB0.clone().invert())) : null;
            if (fwd) {
              var curl = new T.Vector3().crossVectors(axB, fwd).normalize();
              var targetA = D2R(14) * limp;
              var signed = ang * (n.dot(curl) >= 0 ? 1 : -1);
              var e2 = targetA - signed;
              var rs2 = relSpin(j.b, j.a, curl);
              var c2 = hold * limp * (e2 * 6 - rs2 * 0.5) * Math.min(1, dt * 6);
              c2 = Math.max(-0.5, Math.min(0.5, c2));
              addSpin(j.b, curl, c2 * wB); addSpin(j.a, curl, -c2 * wA);
            }
          }
        }
        // v03 twist around the joint axis (the child bone direction carried by the parent)
        var axisW = axA;
        var swT = swingOf(T, rel, axisW);   // unused, twist below
        var tw = twistOf(rel, axisW);
        var tmax2 = D2R((j.def.twist || 30) * lim);
        // v05: hip twist keeps the slider scaling but never exceeds 22 degrees (upper thighs twisted too far)
        if (/^thigh[LR]$/.test(j.nameB)) tmax2 = Math.min(tmax2, D2R(HIP_TWIST_CAP));
        if (j.def.loose) {
          var tv0 = relSpin(j.b, j.a, axisW);
          var tp0 = endStopPush(tw - tmax2, tv0, kEnd * 0.5, dt) - endStopPush(-tw - tmax2, -tv0, kEnd * 0.5, dt);
          if (tp0 !== 0) { addSpin(j.b, axisW, tp0 * wB); addSpin(j.a, axisW, -tp0 * wA); }
        } else if (/^(thigh|upperArm)[LR]$/.test(j.nameB)) {
          // v03: hips and shoulders have firmer twist end stops. Free inside the range, a stronger
          // damped spring near the end, and a full positional correction just past the limit.
          limitPair(j, axisW, tw, -tmax2, tmax2, wA, wB, kEnd * 3);
          var excess = Math.abs(tw) - tmax2;
          var extra = D2R(1 + 8 * Math.max(0, soft - 0.15));
          // v05: hips get almost no slack past the twist limit, so the 22 degree cap really holds
          if (/^thigh[LR]$/.test(j.nameB)) extra = D2R(0.3);
          if (isFinite(excess) && excess > extra) {
            // re-measure: other corrections in this step may already have moved these bodies
            var qa = bodyQuat(T, j.a), qb = bodyQuat(T, j.b);
            var axis = j.axA.clone().applyQuaternion(qa).normalize();
            var now = twistOf(relChange(T, j, qa, qb), axis);
            var over = Math.abs(now) - tmax2 - extra;
            if (isFinite(over) && over > 0) {
              if (now < 0) axis.negate();
              var corr = Math.min(over, 0.35);
              rotateBody(j.b, axis, -corr * wB);
              rotateBody(j.a, axis, corr * wA);
              var out = relSpin(j.b, j.a, axis);
              if (isFinite(out) && out > 0) { addSpin(j.b, axis, -out * wB); addSpin(j.a, axis, out * wA); }
            }
          }
        } else {
          limitPair(j, axisW, tw, -tmax2, tmax2, wA, wB, kEnd * 1.5);
        }
      }
      if (hold > 0 && (1 - limp) > 0) {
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
    // v05: hard final hip twist clamp, after every solver and repair step.
    // Decompose the relative rotation into twist around the hip axis followed by swing, then replace only
    // an excessive twist. The shared pelvis is left alone, so correcting one hip cannot undo the other.
    this.joints.forEach(function (j) {
      if (!/^thigh[LR]$/.test(j.nameB)) return;
      var limRaw = P_.jointLimits == null ? 1.5 : +P_.jointLimits;
      if (!isFinite(limRaw)) limRaw = 1.5;
      var cap = Math.min(D2R(HIP_TWIST_CAP), D2R((j.def.twist || 25) * Math.max(JOINT_LIMITS_MIN, limRaw) / 2) + D2R(0.3));
      var qa = bodyQuat(T, j.a), qb = bodyQuat(T, j.b);
      var axis = j.axA.clone().applyQuaternion(qa).normalize();
      var rel = relChange(T, j, qa, qb);
      var now = twistOf(rel, axis);
      if (!isFinite(now) || Math.abs(now) <= cap) return;
      var sgn = now < 0 ? -1 : 1;
      var tw = new T.Quaternion().setFromAxisAngle(axis, now);
      var swing = tw.clone().invert().multiply(rel);
      var limited = new T.Quaternion().setFromAxisAngle(axis, sgn * cap).multiply(swing);
      var dA = qa.clone().multiply(j.qA0.clone().invert());
      var next = limited.multiply(dA).multiply(j.qB0).normalize();
      if (![next.x, next.y, next.z, next.w].every(isFinite)) return;
      // rotate around the hip pivot so the joint stays as connected as it was
      var before = new T.Vector3(j.pB.x, j.pB.y, j.pB.z).applyQuaternion(qb);
      var after = new T.Vector3(j.pB.x, j.pB.y, j.pB.z).applyQuaternion(next);
      j.b.position.x += before.x - after.x;
      j.b.position.y += before.y - after.y;
      j.b.position.z += before.z - after.z;
      j.b.quaternion.set(next.x, next.y, next.z, next.w);
      var spin = relSpin(j.b, j.a, axis) * sgn;
      if (isFinite(spin) && spin > 0) addSpin(j.b, axis, -sgn * spin);
    });
    var vcap = P_.velocityCap || 16;
    Object.keys(this.parts).forEach(function (n) {
      var b = self.parts[n].body, w = b.angularVelocity, L = w.length(), v = b.velocity, vl = v.length();
      if (L > 18 && isFinite(L)) w.scale(18 / L, w);
      if (vl > vcap && isFinite(vl)) v.scale(vcap / vl, v);
      if (!isFinite(vl) || !isFinite(L)) { self.broken = true; }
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
    if (!this.fingers.length || !(dt > 0) || !isFinite(dt)) return;
    var T = this.THREE, flop = this.params.fingerFlop == null ? 0.6 : +this.params.fingerFlop;
    if (!isFinite(flop)) flop = 0;
    flop = Math.max(0, Math.min(1, flop));
    var self = this;
    if (!this.active) return;
    var MAXA = T.MathUtils.degToRad(35);          // v03: hard clamp on the flop angle
    dt = Math.min(dt, 1 / 30);
    ['L', 'R'].forEach(function (side) {
      var fs = self.fingers.filter(function (f) { return f.side === side; });
      if (!fs.length) return;
      var hb = self.parts['lowerArm' + side].body;
      var hp = new T.Vector3(hb.position.x, hb.position.y, hb.position.z);
      var prev = self._handPrev[side], acc = new T.Vector3();
      if (prev && isFinite(hp.x + hp.y + hp.z)) {
        var vel = hp.clone().sub(prev.p).multiplyScalar(1 / dt);
        if (prev.v) acc = vel.clone().sub(prev.v).multiplyScalar(1 / dt);
        // smooth the acceleration so a single physics jolt doesn't snap the fingers
        if (prev.a) acc.lerp(prev.a, 0.6);
        self._handPrev[side] = { p: hp, v: vel, a: acc.clone() };
      } else self._handPrev[side] = { p: hp, v: null, a: null };
      if (!isFinite(acc.x + acc.y + acc.z)) acc.set(0, 0, 0);
      if (acc.length() > 40) acc.multiplyScalar(40 / acc.length());
      var drive = new T.Vector3(0, -9.8, 0).sub(acc.multiplyScalar(0.6));
      fs.forEach(function (f) {
        if (!f.rest) f.rest = f.bone.quaternion.clone();
        if (flop <= 0) { f.bone.quaternion.copy(f.rest); f.a = 0; f.v = 0; return; }
        // v03: everything is computed in the finger bone's own local frame. The rig's finger bones sit on the
        // wrist (no offsets), so the finger direction is taken from the hand bone's local +Y carried into the
        // finger's parent frame, and the bend axis is the finger's local X. The result is always
        // rest local rotation * small local offset; never a world-space rotation.
        var parent = f.bone.parent;
        var hand = self.bones['Hand_' + side] || parent;
        var hq = hand.getWorldQuaternion(new T.Quaternion());
        var pq = parent.getWorldQuaternion(new T.Quaternion());
        var fingerDirP = new T.Vector3(0, 1, 0).applyQuaternion(hq);          // world
        fingerDirP.applyQuaternion(pq.clone().invert());                         // in parent frame
        var restDir = fingerDirP.clone().applyQuaternion(f.rest).normalize();    // finger dir in bone-local frame
        var bendAxisLocal = new T.Vector3(1, 0, 0);
        var driveP = drive.clone().applyQuaternion(pq.clone().invert()).applyQuaternion(f.rest).normalize(); // drive in bone-local
        var perp = driveP.clone().sub(restDir.clone().multiplyScalar(driveP.dot(restDir)));
        var want = new T.Vector3().crossVectors(restDir, perp).dot(bendAxisLocal);
        if (!isFinite(want)) want = 0;
        var target = T.MathUtils.clamp(want * 0.6 * flop, -MAXA, MAXA);
        var k = 90, c = 14;
        f.v += (-k * (f.a - target) - c * f.v) * dt;
        f.a += f.v * dt;
        if (!isFinite(f.a) || !isFinite(f.v)) { f.a = 0; f.v = 0; }
        if (f.a > MAXA) { f.a = MAXA; if (f.v > 0) f.v = 0; }
        if (f.a < -MAXA) { f.a = -MAXA; if (f.v < 0) f.v = 0; }
        // rest local rotation times a small springy offset in bone-local space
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
      b.force.set(0, 0, 0); b.torque.set(0, 0, 0);
      // v03: never carry a broken (NaN) transform back into the stance
      var q = b.quaternion, pp = b.position;
      if (![pp.x, pp.y, pp.z, q.x, q.y, q.z, q.w].every(isFinite)) { pp.set(0, 1, 0); q.set(0, 0, 0, 1); }
      b.previousPosition.copy(pp); b.interpolatedPosition.copy(pp);
    });
    Object.keys(this.parts).forEach(function (n) { self.parts[n]._prev = null; });
    this.fingers.forEach(function (f) { if (f.rest) f.bone.quaternion.copy(f.rest); });
    this._avg = null;
    this.broken = false;
    this.active = false;
  };

  // v03: clear every cached physics value after a bad step, then park all bodies on the restored stance.
  P.cleanReset = function (body) {
    var b = body;
    if (!b) return;
    b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0);
    b.force.set(0, 0, 0); b.torque.set(0, 0, 0);
    if (b.vlambda) b.vlambda.set(0, 0, 0);
    if (b.wlambda) b.wlambda.set(0, 0, 0);
    var p = b.position, q = b.quaternion;
    if (![p.x, p.y, p.z, q.x, q.y, q.z, q.w].every(isFinite) || (q.x*q.x + q.y*q.y + q.z*q.z + q.w*q.w) < 1e-8) {
      p.set(0, 1, 0); q.set(0, 0, 0, 1);
    }
    ['previousPosition', 'interpolatedPosition', 'initPosition'].forEach(function (k) { if (b[k]) b[k].copy(b.position); });
    ['previousQuaternion', 'interpolatedQuaternion', 'initQuaternion'].forEach(function (k) { if (b[k]) b[k].copy(b.quaternion); });
    if (b.initVelocity) b.initVelocity.set(0, 0, 0);
    if (b.initAngularVelocity) b.initAngularVelocity.set(0, 0, 0);
    if (b.invInertiaWorld) b.invInertiaWorld.setZero();
    if (b.invInertiaWorldSolve) b.invInertiaWorldSolve.setZero();
    b.aabbNeedsUpdate = true;
    if (b.wakeUp) b.wakeUp();
  };

  P.recover = function () {
    var self = this;
    if (this.active) this.deactivate();
    this.syncKinematic(0);
    Object.keys(this.parts).forEach(function (n) {
      var b = self.parts[n].body;
      b.updateMassProperties();
      self.cleanReset(b);
      b.aabbNeedsUpdate = true;
      if (b.aabb) {
        // give the broadphase a finite box until the next step recomputes it
        b.aabb.lowerBound.set(b.position.x - 1, b.position.y - 1, b.position.z - 1);
        b.aabb.upperBound.set(b.position.x + 1, b.position.y + 1, b.position.z + 1);
      }
    });
    var w = this.world;
    if (w.contacts) w.contacts.length = 0;
    if (w.frictionEquations) w.frictionEquations.length = 0;
    this._avg = null;
  };

  P.parts3 = function () { return this.parts; };

  root.BHRagdoll = { Ragdoll: Ragdoll, PARTS: PARTS, JOINTS: JOINTS, GROUPS: { RAGDOLL: GROUP_RAGDOLL, WORLD: GROUP_WORLD, FIST: GROUP_FIST }, PART_BIT: PART_BIT, SELF_PAIRS: SELF_PAIRS,
    HIP_TWIST_CAP: HIP_TWIST_CAP, JOINT_LIMITS_MIN: JOINT_LIMITS_MIN };
})(window);
