/*
 * lab_v01.js - Bubble Hockey "ragdoll lab" (experimental test room, not linked from the game).
 *
 * One skater in a small room, a big fist you can place anywhere around him, LAUNCH to hit him,
 * full physics ragdoll on contact (cannon-es), tuning sliders, presets, and a get-up hook.
 *
 * Modules (plain scripts loaded before this one):
 *   ragdoll_v01.js  physics bodies, joints, bone mapping
 *   getup_v01.js    settle -> lying detection -> get-up slots / placeholder blend
 */
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js';

(function () {
  'use strict';
  var T = THREE;

  // ---------------- tuning defaults ----------------
  var DEFAULTS = {
    fistForce: 1.0,        // multiplier on the hit impulse
    fistSize: 0.30,        // metres, longest side of the fist (about half his torso)
    fistSpeed: 7.0,        // m/s launch speed
    fistAngle: 35,         // degrees around him, 0 = in front (+Z)
    fistHeight: 1.15,      // metres
    fistDist: 1.6,         // metres from his centre
    jointLimits: 1.5,      // v05: end-of-playtest panel value
    jointStiffness: 0,     // v03: 0 = floppy, 1 = stiff end-stop springs + extra joint damping
    angularDamping: 0.35,
    linearDamping: 0.08,
    iceFriction: 0.04,     // v05: end-of-playtest panel value
    restitution: 0.05,
    gravity: 25,           // v05: end-of-playtest panel value
    holdPose: 0.15,        // 0 = pure ragdoll (no pose torque); higher = stronger pull toward the target pose
    limpPull: 1.0,         // target pose choice: 0 = the pose he was hit in, 1 = relaxed limp pose
    limitSoftness: 0.15,   // v03: how far past a joint end-stop the limb may go against the spring (Justin preferred low)
    endStopSpring: 0.25,   // v04: strength of the springy end stops (only past the limits); Justin wants him loose
    fingerFlop: 0.6,       // floppy fingers (procedural); 0 = frozen
    bodyMass: 35,          // kg (v05: end-of-playtest panel value)
    timeScale: 1.0,
    roomSize: 9.4,         // metres, inner square (v05: large, end-of-playtest panel value)
    wallHeight: 0.6,
    autoGetUp: 1
  };
  var params = Object.assign({}, DEFAULTS);

  // slider definitions: key, label, min, max, step
  var SLIDERS = [
    ['fist', 'Fist', [
      ['fistAngle', 'Orbit angle', 0, 360, 1], ['fistHeight', 'Height', 0.1, 2.4, 0.01], ['fistDist', 'Distance', 0.5, 3.5, 0.01],
      ['fistForce', 'Fist force', 0.1, 10, 0.05], ['fistSpeed', 'Fist speed', 1, 50, 0.1], ['fistSize', 'Fist size', 0.12, 0.7, 0.01]]],
    ['body', 'Ragdoll', [
      ['jointLimits', 'Joint limits', 0.7, 2, 0.05], ['jointStiffness', 'Joint stiffness', 0, 1, 0.01],
      ['angularDamping', 'Angular damping', 0, 0.95, 0.01], ['linearDamping', 'Linear damping', 0, 0.95, 0.01],
      ['bodyMass', 'Body mass (kg)', 10, 160, 1],
      ['holdPose', 'Hold pose', 0, 1, 0.01], ['limpPull', 'Limp pull (target)', 0, 1, 0.01],
      ['limitSoftness', 'Limit softness', 0, 1, 0.01], ['endStopSpring', 'End-stop spring', 0, 2, 0.01],
      ['fingerFlop', 'Finger flop', 0, 1, 0.01]]],
    ['world', 'Ice & world', [
      ['iceFriction', 'Ice friction', 0, 2, 0.01], ['restitution', 'Restitution', 0, 1, 0.01], ['gravity', 'Gravity', 0, 25, 0.1],
      ['timeScale', 'Time scale (slow-mo)', 0.05, 1.5, 0.05], ['roomSize', 'Room size', 2.5, 10, 0.1], ['wallHeight', 'Wall height', 0.1, 2, 0.05]]]
  ];

  // ---------------- renderer / scene ----------------
  var canvas = document.getElementById('view');
  var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputEncoding = T.sRGBEncoding;
  var scene = new T.Scene();
  scene.background = new T.Color(0x1b2433);
  scene.fog = new T.Fog(0x1b2433, 14, 30);
  var camera = new T.PerspectiveCamera(42, 1, 0.05, 100);

  scene.add(new T.HemisphereLight(0xdfe9ff, 0x3a4458, 0.85));
  var sun = new T.DirectionalLight(0xffffff, 1.1);
  sun.position.set(3, 6, 2.5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -5; sun.shadow.camera.right = 5; sun.shadow.camera.top = 5; sun.shadow.camera.bottom = -5;
  scene.add(sun);

  // ---------------- room (ice + low walls), rebuilt when size changes ----------------
  var room = new T.Group(); scene.add(room);
  var OUT_DROP = 0.4;   // v05: outside floor this far below the ice
  var iceTex = (function () {
    var c = document.createElement('canvas'); c.width = c.height = 512; var g = c.getContext('2d');
    g.fillStyle = '#dfeaf3'; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2;
    for (var i = 0; i < 40; i++) { g.beginPath(); var x = Math.random() * 512, y = Math.random() * 512; g.moveTo(x, y); g.bezierCurveTo(x + 40, y + 20, x + 80, y - 30, x + 150, y + 10); g.stroke(); }
    g.strokeStyle = 'rgba(200,40,50,.55)'; g.lineWidth = 6; g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.stroke();
    g.strokeStyle = 'rgba(40,80,200,.55)'; g.beginPath(); g.arc(256, 256, 70, 0, Math.PI * 2); g.stroke();
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  })();
  function buildRoom() {
    while (room.children.length) { var c = room.children.pop(); c.geometry && c.geometry.dispose(); }
    var s = params.roomSize, h = params.wallHeight, th = 0.12;
    var floor = new T.Mesh(new T.PlaneGeometry(s + th * 2, s + th * 2), new T.MeshStandardMaterial({ map: iceTex, roughness: 0.25, metalness: 0.05 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; room.add(floor);
    var wallMat = new T.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.6 });
    var kick = new T.MeshStandardMaterial({ color: 0xd9a520, roughness: 0.6 });
    [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (d) {
      var horiz = d[1] !== 0, len = s + th * 2;
      var w = new T.Mesh(new T.BoxGeometry(horiz ? len : th, h, horiz ? th : len), wallMat);
      w.position.set(d[0] * (s / 2 + th / 2), h / 2, d[1] * (s / 2 + th / 2)); w.castShadow = true; w.receiveShadow = true; room.add(w);
      var k = new T.Mesh(new T.BoxGeometry(horiz ? len : th + 0.01, Math.min(0.12, h), horiz ? th + 0.01 : len), kick);
      k.position.set(w.position.x, Math.min(0.12, h) / 2, w.position.z); room.add(k);
    });
    var outside = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({ color: 0x273244, roughness: 1 }));
    outside.rotation.x = -Math.PI / 2; outside.position.y = -OUT_DROP; room.add(outside);
    // v05: the rink is a raised slab, so the floor outside the boards sits OUT_DROP below the ice
    var slab = new T.Mesh(new T.BoxGeometry(s + th * 2, OUT_DROP, s + th * 2), new T.MeshStandardMaterial({ color: 0xb9c6d4, roughness: 0.8 }));
    slab.position.y = -OUT_DROP / 2 - 0.002; slab.receiveShadow = true; room.add(slab);
    buildRoomPhysics();
  }

  // ---------------- physics world ----------------
  var world = new CANNON.World({ gravity: new CANNON.Vec3(0, -params.gravity, 0) });
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.solver.iterations = 20;
  world.allowSleep = false;
  var iceMat = new CANNON.Material('ice'), fistMat = new CANNON.Material('fist'), boardMat = new CANNON.Material('boards');
  var cmIce, cmFist, cmFistIce, cmArmIce;
  var ARM_GRIP = 0.35;   // v04: arms/hands grip the ice this much more than the rest of him
  function applyContactParams() {
    world.gravity.set(0, -params.gravity, 0);
    [cmIce, cmFist].forEach(function (cm) { if (cm) { cm.friction = params.iceFriction; cm.restitution = params.restitution; } });
    if (cmArmIce) { cmArmIce.friction = Math.min(1, params.iceFriction + ARM_GRIP); cmArmIce.restitution = params.restitution; }
  }
  var roomBodies = [];
  function buildRoomPhysics() {
    roomBodies.forEach(function (b) { world.removeBody(b); }); roomBodies.length = 0;
    var G = BHRagdoll.GROUPS;
    // v05: the ice is a slab (top at y = 0) covering the rink and its boards, and the floor outside is a plane
    // OUT_DROP below it, so going over the boards reads as a drop.
    var s = params.roomSize, th = 0.12;
    var floor = new CANNON.Body({ mass: 0, material: iceMat, collisionFilterGroup: G.WORLD,
      shape: new CANNON.Box(new CANNON.Vec3(s / 2 + th, 0.5, s / 2 + th)) });
    floor.position.set(0, -0.5, 0); world.addBody(floor); roomBodies.push(floor);
    var out = new CANNON.Body({ mass: 0, material: iceMat, shape: new CANNON.Plane(), collisionFilterGroup: G.WORLD });
    out.quaternion.setFromEuler(-Math.PI / 2, 0, 0); out.position.set(0, -OUT_DROP, 0); world.addBody(out); roomBodies.push(out);
    // v05: the board colliders follow the visible Wall height (v04 used a fixed 3 m, so he could never clear them),
    // and reach down to the outside floor so nothing slips under the boards from outside.
    var h = Math.max(0.05, params.wallHeight), bottom = -OUT_DROP, hh = (h - bottom) / 2;
    [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (d) {
      var horiz = d[1] !== 0;
      var w = new CANNON.Body({ mass: 0, material: boardMat, collisionFilterGroup: G.WORLD,
        shape: new CANNON.Box(new CANNON.Vec3(horiz ? s / 2 + th : th / 2, hh, horiz ? th / 2 : s / 2 + th)) });
      w.position.set(d[0] * (s / 2 + th / 2), bottom + hh, d[1] * (s / 2 + th / 2)); world.addBody(w); roomBodies.push(w);
    });
  }

  // ---------------- skater ----------------
  var skater = { model: null, mixer: null, stance: null, ragdoll: null, wrap: new T.Group() };
  scene.add(skater.wrap);
  var loader = new T.GLTFLoader();
  var loadGLB = function (u) { return new Promise(function (ok, bad) { loader.load(u, ok, null, bad); }); };

  // The game's skater GLB has Hips straight under ZTP_Rig, but Justin's newer animation exports (ReadySwim, fight clips)
  // carry two extra bones, Root (the Blender Z-up -> Y-up turn) and COG. Put them back so those clips play upright.
  function insertRootCOG(model, animScene) {
    var rig = model.getObjectByName('ZTP_Rig'), hips = model.getObjectByName('Hips');
    var sRoot = animScene.getObjectByName('Root'), sCOG = animScene.getObjectByName('COG'), sHips = animScene.getObjectByName('Hips');
    if (!rig || !hips || !sRoot || !sCOG || model.getObjectByName('COG')) return;
    var Root = new T.Bone(); Root.name = 'Root'; Root.quaternion.copy(sRoot.quaternion);
    var COG = new T.Bone(); COG.name = 'COG'; COG.position.copy(sCOG.position); COG.quaternion.copy(sCOG.quaternion);
    rig.remove(hips); rig.add(Root); Root.add(COG); COG.add(hips);
    hips.position.set(0, 0, 0); hips.quaternion.copy(sHips.quaternion);
  }

  // ---------------- fist ----------------
  var fist = { group: new T.Group(), body: null, mesh: null, state: 'placed', vel: new T.Vector3(), hitDone: false, flight: 0 };
  scene.add(fist.group);
  var aimLine = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), new T.LineDashedMaterial({ color: 0xffcc55, dashSize: 0.08, gapSize: 0.06, transparent: true, opacity: 0.7 }));
  scene.add(aimLine);
  var targetMark = new T.Mesh(new T.SphereGeometry(0.035, 12, 8), new T.MeshBasicMaterial({ color: 0xffcc55 }));
  scene.add(targetMark);

  function buildFist() {
    if (fist.mesh) { fist.group.remove(fist.mesh); fist.mesh.geometry.dispose(); }
    var s = params.fistSize;
    // rounded fist: a squashed sphere reads as a big glove/fist at this scale and is cheap
    var geo = new T.SphereGeometry(0.5, 20, 14);
    fist.mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.45 }));
    fist.mesh.scale.set(s * 0.95, s * 0.8, s);
    fist.mesh.castShadow = true;
    // knuckles hint: four small bumps on the front
    for (var i = 0; i < 4; i++) {
      var kn = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), fist.mesh.material);
      kn.position.set(-0.33 + i * 0.22, 0.22, 0.36); fist.mesh.add(kn);
    }
    var cuff = new T.Mesh(new T.CylinderGeometry(0.3, 0.34, 0.25, 14), new T.MeshStandardMaterial({ color: 0x2b3a67, roughness: 0.7 }));
    cuff.rotation.x = Math.PI / 2; cuff.position.z = -0.5; fist.mesh.add(cuff);
    fist.group.add(fist.mesh);
    if (fist.body) world.removeBody(fist.body);
    var G = BHRagdoll.GROUPS;
    fist.body = new CANNON.Body({ mass: 6, material: fistMat, shape: new CANNON.Sphere(s * 0.46), collisionFilterGroup: G.FIST,
      collisionFilterMask: G.WORLD | G.RAGDOLL, allowSleep: false });
    world.addBody(fist.body);
    placeFist();
  }

  function chestPoint() {
    var b = skater.model && skater.model.getObjectByName('Spine3');
    if (skater.ragdoll && skater.ragdoll.active) { var p = skater.ragdoll.parts.torso.body.position; return new T.Vector3(p.x, p.y, p.z); }
    return b ? b.getWorldPosition(new T.Vector3()) : new T.Vector3(0, 1.1, 0);
  }

  // Orbit centre = the skater's current hips (XZ), so repeated hits work wherever he got up.
  function orbitCentre() {
    var h = skater.model && skater.model.getObjectByName('Hips');
    if (!h) return new T.Vector3();
    var p = h.getWorldPosition(new T.Vector3());
    if (skater.ragdoll && skater.ragdoll.active) { var b = skater.ragdoll.parts.pelvis.body; p.set(b.position.x, p.y, b.position.z); }
    return p;
  }

  function fistPlacedPos() {
    var a = T.MathUtils.degToRad(params.fistAngle), c = orbitCentre();
    return new T.Vector3(c.x + Math.sin(a) * params.fistDist, params.fistHeight, c.z + Math.cos(a) * params.fistDist);
  }

  function placeFist() {
    if (!fist.body) return;
    fist.state = 'placed'; fist.hitDone = false;
    var p = fistPlacedPos();
    fist.body.type = CANNON.BODY_TYPES.KINEMATIC;
    fist.body.position.set(p.x, p.y, p.z); fist.body.velocity.set(0, 0, 0); fist.body.angularVelocity.set(0, 0, 0);
    fist.group.position.copy(p);
    aimFist();
  }

  function aimFist() {
    var tgt = chestPoint();
    fist.group.lookAt(tgt);
    var pos = aimLine.geometry.attributes.position;
    pos.setXYZ(0, fist.group.position.x, fist.group.position.y, fist.group.position.z); pos.setXYZ(1, tgt.x, tgt.y, tgt.z); pos.needsUpdate = true;
    aimLine.computeLineDistances();
    targetMark.position.copy(tgt);
    var show = fist.state === 'placed';
    aimLine.visible = show; targetMark.visible = show;
  }

  function launch() {
    try {
      if (!skater.ragdoll || mode === 'loading') return;
      if (!fist.body || fist.body.world !== world || !finiteBody(fist.body)) { if (fist.body && fist.body.world === world) world.removeBody(fist.body); buildFist(); }
      // v04: a launch always starts from a freshly placed fist, whatever state the last one ended in
      placeFist();
      var tgt = chestPoint(), p = fist.group.position;
      fist.vel.copy(tgt).sub(p);
      if (!isFinite(fist.vel.lengthSq()) || fist.vel.lengthSq() < 1e-8) fist.vel.set(0, 0, -1);
      fist.vel.normalize().multiplyScalar(params.fistSpeed);
      if (!isFinite(fist.vel.x + fist.vel.y + fist.vel.z)) fist.vel.set(0, 0, -7);
      fist.state = 'flying'; fist.hitDone = false; fist.flight = 0;
      fist.body.type = CANNON.BODY_TYPES.KINEMATIC;
      fist.body.velocity.set(fist.vel.x, fist.vel.y, fist.vel.z);
      setStatus('Fist launched');
    } catch (e) {
      console.warn('launch recovered: ' + e.message);
      try { buildFist(); } catch (e2) {}
    }
  }

  // ---------------- state machine ----------------
  // stance -> (hit) ragdoll -> settled -> getup -> stance
  var mode = 'loading';
  var settleT = 0, settledHold = 0, lying = null, getup = null;
  var statusEl = document.getElementById('status'), stateEl = document.getElementById('lying');
  function setStatus(s) { statusEl.textContent = s; }

  function finiteBody(b) {
    if (!b) return true;
    var p = b.position, q = b.quaternion, v = b.velocity, w = b.angularVelocity;
    return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z, w.x, w.y, w.z].every(isFinite);
  }

  function resetAll() {
    if (!skater.ragdoll) return;
    var broken = false;
    try { broken = stepFailed || skater.ragdoll.hasNaN() || !finiteBody(fist.body); } catch (e) { broken = true; }
    try {
      if (skater.ragdoll.active) skater.ragdoll.deactivate();
      if (getup) { getup.active = false; getup.placement = null; }
      restoreStancePose();
      skater.wrap.position.set(0, 0, 0); skater.wrap.quaternion.identity();
    } catch (e) { broken = true; console.warn('reset: ' + e.message); }
    mode = 'stance'; settleT = 0; settledHold = 0; lying = null; stateEl.textContent = '';
    // v04: Reset always clears the launch / fist state and any pending glitch flag, not only after a NaN
    stepFailed = false;
    acc = 0;
    fist.state = 'placed'; fist.hitDone = false; fist.flight = 0; fist.vel.set(0, 0, 0);
    try {
      if (broken || !fist.body || fist.body.world !== world) {
        if (fist.body) { skater.ragdoll.cleanReset(fist.body); if (fist.body.world === world) world.removeBody(fist.body); }
        buildFist();
        orbit.target.set(0, 0.9, 0);
      } else {
        skater.ragdoll.cleanReset(fist.body);
      }
      skater.ragdoll.recover();
      skater.ragdoll.applyMass();          // v04: a pending Body mass change is applied on reset
    } catch (e) { console.warn('reset recover: ' + e.message); try { buildFist(); } catch (e2) {} }
    placeFist();
    try { skater.mixer.clipAction(skater.stance).play(); } catch (e) {}
    setStatus('Standing in hockey stance');
  }

  var stanceLocals = null;
  function saveStanceLocals() {
    stanceLocals = [];
    skater.model.traverse(function (o) { if (o.isBone) stanceLocals.push({ b: o, p: o.position.clone(), q: o.quaternion.clone() }); });
  }
  function restoreStancePose() {
    if (!stanceLocals) return;
    stanceLocals.forEach(function (s) { s.b.position.copy(s.p); s.b.quaternion.copy(s.q); });
    skater.model.updateMatrixWorld(true);
  }

  // Overlap test between the flying fist and the parked ragdoll bodies (bounding spheres, good enough for a hit).
  function checkFistOverlap() {
    if (!skater.ragdoll || fist.hitDone) return;
    var fp = fist.body.position, fr = params.fistSize * 0.46, parts = skater.ragdoll.parts;
    for (var n in parts) {
      var b = parts[n].body, sh = b.shapes[0];
      var br = sh.radius || sh.boundingSphereRadius || (sh.halfExtents ? sh.halfExtents.length() : 0.1);
      var d = Math.hypot(b.position.x - fp.x, b.position.y - fp.y, b.position.z - fp.z);
      if (d < br + fr) {
        var k = br / Math.max(1e-4, d);
        var pt = new CANNON.Vec3(b.position.x + (fp.x - b.position.x) * k, b.position.y + (fp.y - b.position.y) * k, b.position.z + (fp.z - b.position.z) * k);
        onFistHit({ bi: b, bj: fist.body, ri: new CANNON.Vec3(pt.x - b.position.x, pt.y - b.position.y, pt.z - b.position.z), rj: new CANNON.Vec3() }, b);
        return;
      }
    }
  }

  function onFistHit(contact, other) {
    if (fist.hitDone) return;
    fist.hitDone = true;
    var pt = new T.Vector3();
    // contact point in world
    var cp = new CANNON.Vec3();
    if (contact.bi === fist.body) contact.bi.position.vadd(contact.ri, cp); else contact.bj.position.vadd(contact.rj, cp);
    pt.set(cp.x, cp.y, cp.z);
    var wasActive = skater.ragdoll.active;
    if (!wasActive && mode !== 'getup') {
      /* keep the current pose: stopping actions would snap the rig back to its bind pose */
      skater.ragdoll.activate();
      captureTorsoFrame();
      mode = 'ragdoll'; settleT = 0;
    }
    if (mode === 'getup') { /* ignore hits while getting up */ fist.hitDone = true; }
    // impulse = fist momentum x force slider, along the fist velocity, applied at the contact point
    var dir = fist.vel.clone().normalize();
    var mag = fist.body.mass * fist.vel.length() * params.fistForce;
    // v04: harder hits allowed (sliders up to 2.5x). Soft clamp: unchanged up to 110, then eases toward 300,
    // so the top of the sliders hits much harder but the impulse can never blow up to NaN.
    if (!isFinite(mag) || mag < 0) mag = 0;
    if (mag > 110) mag = 110 + 190 * (1 - Math.exp(-(mag - 110) / 190));
    // v03: light bodies get a proportionally smaller impulse, and bad values never reach the solver
    mag *= Math.min(1, skater.ragdoll.safeTotalMass() / 40);
    if (!isFinite(mag)) mag = 0;
    if (skater.ragdoll.active) skater.ragdoll.hit(pt, dir.multiplyScalar(mag));
    fist.state = 'spent';
    fist.body.type = CANNON.BODY_TYPES.DYNAMIC; fist.body.wakeUp();
    fist.body.velocity.set(-fist.vel.x * 0.25, Math.abs(fist.vel.y) * 0.2 + 0.8, -fist.vel.z * 0.25);   // glance off and drop
    setStatus(wasActive ? 'Hit again' : 'Hit! Ragdoll');
  }

  function captureTorsoFrame() {
    // chest forward = direction from the spine toward the front of the body, from the head/feet layout.
    // Use the model's facing: at the hit he faces where the stance faces. Compute from shoulders and spine.
    var m = skater.model; m.updateMatrixWorld(true);
    var hips = m.getObjectByName('Hips').getWorldPosition(new T.Vector3()), neck = m.getObjectByName('Neck').getWorldPosition(new T.Vector3());
    var l = m.getObjectByName('UpperArm_L').getWorldPosition(new T.Vector3()), r = m.getObjectByName('UpperArm_R').getWorldPosition(new T.Vector3());
    var up = neck.sub(hips).normalize();
    var left = l.sub(r).normalize();
    var fwd = new T.Vector3().crossVectors(left, up).normalize();
    // make sure fwd points to the chest side: toes point forward
    var foot = m.getObjectByName('Foot_L').getWorldPosition(new T.Vector3()), toe = m.getObjectByName('Toe_L').getWorldPosition(new T.Vector3());
    if (toe.sub(foot).dot(fwd) < 0) fwd.negate();
    // bodies start identity-rotated, so world frame == body local frame at the hit
    skater.ragdoll.setTorsoFrame(up, fwd);
  }

  // ---------------- orbit camera (mouse + touch, pinch zoom) ----------------
  var orbit = { theta: 0.7, phi: 1.15, radius: 4.6, target: new T.Vector3(0, 0.9, 0) };
  function updateCamera() {
    var s = Math.sin(orbit.phi);
    camera.position.set(orbit.target.x + orbit.radius * s * Math.sin(orbit.theta), orbit.target.y + orbit.radius * Math.cos(orbit.phi), orbit.target.z + orbit.radius * s * Math.cos(orbit.theta));
    camera.lookAt(orbit.target);
  }
  var pointers = new Map(), pinchD = 0, dragFist = null;
  var ray = new T.Raycaster();
  function ndc(e) { var r = canvas.getBoundingClientRect(); return new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); }
  canvas.addEventListener('pointerdown', function (e) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { var a = Array.from(pointers.values()); pinchD = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); dragFist = null; return; }
    // desktop / touch: grab the fist directly while it is placed
    if (fist.mesh && fist.state === 'placed') {
      ray.setFromCamera(ndc(e), camera);
      if (ray.intersectObject(fist.mesh, true).length) {
        var plane = new T.Plane(new T.Vector3(0, 1, 0), -fist.group.position.y);
        dragFist = { plane: plane, y0: e.clientY, h0: params.fistHeight, vertical: e.shiftKey || e.pointerType === 'touch' && false };
      }
    }
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!pointers.has(e.pointerId)) return;
    var prev = pointers.get(e.pointerId), dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      var a = Array.from(pointers.values()), d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      if (pinchD > 0) orbit.radius = T.MathUtils.clamp(orbit.radius * pinchD / d, 1.5, 14);
      pinchD = d; return;
    }
    if (dragFist) {
      if (e.shiftKey) {   // shift-drag: up / down
        params.fistHeight = T.MathUtils.clamp(params.fistHeight - dy * 0.006, 0.1, 2.4);
      } else {
        ray.setFromCamera(ndc(e), camera);
        var hit = new T.Vector3();
        if (ray.ray.intersectPlane(dragFist.plane, hit)) {
          var oc = orbitCentre();
          var dist = Math.hypot(hit.x - oc.x, hit.z - oc.z);
          var ang = T.MathUtils.radToDeg(Math.atan2(hit.x - oc.x, hit.z - oc.z)); if (ang < 0) ang += 360;
          params.fistAngle = Math.round(ang); params.fistDist = T.MathUtils.clamp(dist, 0.5, 3.5);
        }
      }
      placeFist(); syncUI(); return;
    }
    orbit.theta -= dx * 0.006;
    orbit.phi = T.MathUtils.clamp(orbit.phi - dy * 0.006, 0.12, 1.5);
  });
  function endPointer(e) { pointers.delete(e.pointerId); dragFist = null; pinchD = 0; }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('wheel', function (e) { e.preventDefault(); orbit.radius = T.MathUtils.clamp(orbit.radius * (1 + Math.sign(e.deltaY) * 0.08), 1.5, 14); }, { passive: false });

  // ---------------- UI ----------------
  var ui = {};
  function buildUI() {
    var host = document.getElementById('sliders');
    SLIDERS.forEach(function (grp) {
      var h = document.createElement('div'); h.className = 'grp'; h.textContent = grp[1]; host.appendChild(h);
      grp[2].forEach(function (s) {
        var row = document.createElement('label'); row.className = 'row';
        var name = document.createElement('span'); name.textContent = s[1];
        var inp = document.createElement('input'); inp.type = 'range'; inp.min = s[2]; inp.max = s[3]; inp.step = s[4]; inp.value = params[s[0]];
        var val = document.createElement('output');
        inp.addEventListener('input', function () { params[s[0]] = parseFloat(inp.value); onParam(s[0]); syncUI(); });
        row.appendChild(name); row.appendChild(inp); row.appendChild(val); host.appendChild(row);
        ui[s[0]] = { inp: inp, val: val };
      });
    });
    var au = document.getElementById('autoGetUp');
    au.addEventListener('change', function () { params.autoGetUp = au.checked ? 1 : 0; });
  }
  function syncUI() {
    Object.keys(ui).forEach(function (k) { ui[k].inp.value = params[k]; ui[k].val.textContent = (+params[k]).toFixed(params[k] >= 10 || Number.isInteger(params[k]) && k !== 'timeScale' ? 0 : 2); });
    document.getElementById('autoGetUp').checked = !!params.autoGetUp;
  }
  function onParam(k) {
    if (k === 'fistAngle' || k === 'fistHeight' || k === 'fistDist') { if (fist.state === 'placed') placeFist(); }
    if (k === 'fistSize') buildFist();
    if (k === 'roomSize' || k === 'wallHeight') buildRoom();
    if (k === 'iceFriction' || k === 'restitution' || k === 'gravity') applyContactParams();
    sanitizeParams();
    if (k === 'bodyMass' && skater.ragdoll) skater.ragdoll.applyMass();
    if ((k === 'linearDamping' || k === 'angularDamping') && skater.ragdoll) skater.ragdoll.applyDamping();
    if (k === 'jointLimits' && skater.ragdoll && skater.ragdoll.active) skater.ragdoll.buildJoints();
  }
  // v03: keep every tuning value finite and body mass >= 10 kg (presets or scripts could set anything)
  function sanitizeParams() {
    Object.keys(DEFAULTS).forEach(function (k) { if (typeof DEFAULTS[k] === 'number' && !isFinite(params[k])) params[k] = DEFAULTS[k]; });
    params.bodyMass = Math.max(10, Math.min(400, params.bodyMass));
    params.jointLimits = Math.max(0.7, Math.min(2, params.jointLimits));   // v05: presets cannot go below the stable minimum
  }
  function applyAll() { sanitizeParams(); buildRoom(); applyContactParams(); if (fist.body) buildFist(); if (skater.ragdoll) { skater.ragdoll.applyMass(); skater.ragdoll.applyDamping(); if (skater.ragdoll.active) skater.ragdoll.buildJoints(); } syncUI(); }

  // presets (localStorage)
  var LS = 'ragdollLab.presets.v05';
  function readPresets() { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { return {}; } }
  function refreshPresetList() {
    var sel = document.getElementById('presetList'), all = readPresets();
    sel.innerHTML = '';
    Object.keys(all).forEach(function (n) { var o = document.createElement('option'); o.value = n; o.textContent = n; sel.appendChild(o); });
  }
  function settingsJSON() { var o = { lab: 'ragdoll', version: 'v05', settings: {} }; Object.keys(DEFAULTS).forEach(function (k) { o.settings[k] = params[k]; }); return JSON.stringify(o, null, 2); }

  function syncPanelBtn() { var c = document.getElementById('panel').classList.contains('closed'); document.getElementById('panelToggle').textContent = c ? 'Tuning ▴' : 'Tuning ▾'; }
  function wireButtons() {
    document.getElementById('launch').addEventListener('click', launch);
    document.getElementById('reset').addEventListener('click', resetAll);
    var panel = document.getElementById('panel');
    document.getElementById('panelToggle').addEventListener('click', function () { panel.classList.toggle('closed'); syncPanelBtn(); });
    if (window.innerWidth <= 640) panel.classList.add('closed');   // phones: start with the room visible
    syncPanelBtn();
    document.getElementById('savePreset').addEventListener('click', function () {
      var n = (document.getElementById('presetName').value || '').trim() || 'preset ' + (Object.keys(readPresets()).length + 1);
      var all = readPresets(); all[n] = JSON.parse(settingsJSON()).settings; localStorage.setItem(LS, JSON.stringify(all)); refreshPresetList();
      document.getElementById('presetList').value = n; setStatus('Saved preset "' + n + '"');
    });
    document.getElementById('loadPreset').addEventListener('click', function () {
      var n = document.getElementById('presetList').value, all = readPresets(); if (!all[n]) return;
      Object.keys(DEFAULTS).forEach(function (k) { if (typeof all[n][k] === 'number' && isFinite(all[n][k])) params[k] = all[n][k]; });
      sanitizeParams();
      applyAll(); setStatus('Loaded preset "' + n + '"');
    });
    document.getElementById('defaults').addEventListener('click', function () { params = Object.assign(params, DEFAULTS); applyAll(); setStatus('Defaults restored'); });
    document.getElementById('copyJSON').addEventListener('click', function () {
      var txt = settingsJSON(), done = function () { setStatus('Settings JSON copied'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { fallbackCopy(txt); done(); });
      else { fallbackCopy(txt); done(); }
    });
    document.getElementById('showBodies').addEventListener('change', function () { debug.visible = this.checked; });
    window.addEventListener('keydown', function (e) { if (e.code === 'Space') { e.preventDefault(); launch(); } if (e.key === 'r' || e.key === 'R') resetAll(); });
  }
  function fallbackCopy(txt) {
    var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }

  // debug view of physics bodies
  var debug = new T.Group(); debug.visible = false; scene.add(debug);
  var dbgMeshes = {};
  function updateDebug() {
    if (!debug.visible || !skater.ragdoll) return;
    var parts = skater.ragdoll.parts;
    Object.keys(parts).forEach(function (n) {
      var b = parts[n].body, m = dbgMeshes[n];
      if (!m) {
        var sh = b.shapes[0], g;
        if (sh instanceof CANNON.Sphere) g = new T.SphereGeometry(sh.radius, 10, 8);
        else if (sh instanceof CANNON.Box) g = new T.BoxGeometry(sh.halfExtents.x * 2, sh.halfExtents.y * 2, sh.halfExtents.z * 2);
        else { var r = sh.radiusTop || 0.05; g = new T.CylinderGeometry(r, sh.radiusBottom || r, sh.height, 8); }
        m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x33ff99, wireframe: true }));
        dbgMeshes[n] = m; debug.add(m);
        if (b.shapeOffsets.length) { m.userData.off = b.shapeOffsets[0]; m.userData.oq = b.shapeOrientations[0]; }
      }
      var q = new T.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      var p = new T.Vector3(b.position.x, b.position.y, b.position.z);
      if (m.userData.off) { var o = m.userData.off; p.add(new T.Vector3(o.x, o.y, o.z).applyQuaternion(q)); var oq = m.userData.oq; q.multiply(new T.Quaternion(oq.x, oq.y, oq.z, oq.w)); }
      m.position.copy(p); m.quaternion.copy(q);
    });
  }

  // ---------------- main loop ----------------
  var clock = new T.Clock(), acc = 0, STEP = 1 / 240, stepFailed = false;
  function frame() {
    requestAnimationFrame(frame);
    try { frameBody(); } catch (e) {
      // v04: nothing in a frame may kill the loop (which would make LAUNCH look dead)
      console.warn('frame recovered: ' + e.message);
      try { resetAll(); } catch (e2) {}
    }
  }
  function frameBody() {
    var dt = Math.min(0.05, clock.getDelta());
    if (mode === 'loading') { renderer.render(scene, camera); return; }
    var sdt = dt * params.timeScale;

    if (fist.state === 'placed' && mode !== 'ragdoll') placeFist();   // keep the orbit centred on him

    if (mode === 'stance') {
      skater.mixer.update(sdt);
      skater.model.updateMatrixWorld(true);
      skater.ragdoll.syncKinematic(sdt);
    }

    // fist flight (kinematic until it hits, so the launch path is exactly aimed)
    if (fist.state === 'flying') {
      fist.flight += sdt;
      // kinematic-vs-kinematic pairs raise no contact events, so test overlap directly.
      // v04: check along the whole path in short steps so a fast fist cannot jump through him between frames.
      checkFistOverlap();
      var travel = fist.vel.length() * sdt;
      var partsN = isFinite(travel) ? Math.max(1, Math.min(200, Math.ceil(travel / 0.08))) : 1;
      var start = fist.body.position.clone();
      for (var fi = 1; fi <= partsN && fist.state === 'flying'; fi++) {
        fist.body.position.set(start.x + fist.vel.x * sdt * fi / partsN, start.y + fist.vel.y * sdt * fi / partsN, start.z + fist.vel.z * sdt * fi / partsN);
        if (fi < partsN) checkFistOverlap();
      }
      if (fist.flight > 3) { fist.state = 'spent'; }
    }

    acc += sdt;
    var n = 0;
    while (acc >= STEP && n < 24) {
      try {
        world.step(STEP);
        if (skater.ragdoll.active) skater.ragdoll.afterStep(STEP);
        if (skater.ragdoll.hasNaN() || !finiteBody(fist.body)) { stepFailed = true; acc = 0; break; }
      } catch (err) {
        // v03: a solver exception (e.g. NaN reaching the narrowphase) must not freeze the room
        stepFailed = true;
        acc = 0;
        break;
      }
      acc -= STEP; n++;
    }
    if (n === 24) acc = 0;

    // v03: if the solver ever blows up (NaN / infinite body), put him back at the centre instead of freezing
    if (stepFailed || (skater.ragdoll.active && skater.ragdoll.hasNaN())) {
      resetAll();
      stepFailed = false;
      setStatus('Physics glitch caught: reset to centre');
    }

    if (skater.ragdoll.active && mode === 'ragdoll') {
      skater.ragdoll.applyToBones(sdt);
      // settle detection: all bodies slow for ~0.5 s
      if (skater.ragdoll.avgSpeed() < 0.6) settleT += sdt; else settleT = 0;   // 0.25 s rolling average of the fastest body
      if (settleT >= 0.3) {
        lying = skater.ragdoll.lyingState();
        stateEl.textContent = 'Lying: ' + ({ back: 'on his BACK', front: 'on his FRONT', sideLeft: 'on his LEFT SIDE', sideRight: 'on his RIGHT SIDE' })[lying];
        mode = 'settled'; settledHold = 0;
        setStatus('Settled');
      }
    } else if (mode === 'settled') {
      skater.ragdoll.applyToBones(sdt);
      settledHold += sdt;
      if (params.autoGetUp && settledHold > 0.45) {
        skater.ragdoll.deactivate();
        getup.start(lying, 1.0, settledPlacement());
        mode = 'getup';
        setStatus('Getting up (' + (getup.usedClip ? 'clip' : 'placeholder blend') + ')');
      }
    } else if (mode === 'getup') {
      if (!getup.update(sdt)) {
        restoreStanceIfDone();
      }
    }

    // sync visuals
    fist.group.position.set(fist.body.position.x, fist.body.position.y, fist.body.position.z);
    if (fist.state === 'placed') aimFist(); else { aimLine.visible = false; targetMark.visible = false; }
    updateDebug();
    updateCamera();
    renderer.render(scene, camera);
  }
  // Where he settled: wrapper position so the stance hips land on the settled hips (XZ), facing a sensible way.
  var stanceHipsLocal = null;
  function settledPlacement() {
    var m = skater.model; m.updateMatrixWorld(true);
    var hips = m.getObjectByName('Hips').getWorldPosition(new T.Vector3());
    var fwd = null;
    var rd = skater.ragdoll, tb = rd.parts.torso.body;
    var q = new T.Quaternion(tb.quaternion.x, tb.quaternion.y, tb.quaternion.z, tb.quaternion.w);
    var chest = rd.torsoFwd0.clone().applyQuaternion(q);
    var flat = new T.Vector3(chest.x, 0, chest.z);
    if (flat.length() > 0.4) fwd = flat.normalize();          // on his side: chest points sideways, use it
    else {
      var head = m.getObjectByName('Head').getWorldPosition(new T.Vector3());
      var feet = m.getObjectByName('Foot_L').getWorldPosition(new T.Vector3()).add(m.getObjectByName('Foot_R').getWorldPosition(new T.Vector3())).multiplyScalar(0.5);
      // on his back the face points up, so he stands facing toward his feet; face down, toward his head
      fwd = lying === 'front' ? head.sub(feet) : feet.sub(head);
      fwd.y = 0;
      if (fwd.length() < 0.08) {
        var l = m.getObjectByName('Thigh_L').getWorldPosition(new T.Vector3()), r = m.getObjectByName('Thigh_R').getWorldPosition(new T.Vector3());
        fwd = new T.Vector3().crossVectors(l.sub(r).normalize(), new T.Vector3(0, 1, 0));
      }
      fwd.normalize();
    }
    var yaw = Math.atan2(fwd.x, fwd.z);                         // stance faces +Z
    if (!stanceHipsLocal) {
      var save = stanceLocals.map(function (s) { return { b: s.b, p: s.b.position.clone(), q: s.b.quaternion.clone() }; });
      var wp = skater.wrap.position.clone(), wq = skater.wrap.quaternion.clone();
      skater.wrap.position.set(0, 0, 0); skater.wrap.quaternion.identity();
      restoreStancePose();
      stanceHipsLocal = m.getObjectByName('Hips').getWorldPosition(new T.Vector3());
      save.forEach(function (s) { s.b.position.copy(s.p); s.b.quaternion.copy(s.q); });
      skater.wrap.position.copy(wp); skater.wrap.quaternion.copy(wq);
      m.updateMatrixWorld(true);
    }
    var off = stanceHipsLocal.clone().applyAxisAngle(new T.Vector3(0, 1, 0), yaw);
    return { pos: new T.Vector3(hips.x - off.x, 0, hips.z - off.z), yaw: yaw };
  }

  function restoreStanceIfDone() {
    mode = 'stance'; lying = null; stateEl.textContent = '';
    if (getup.placement) {
      skater.wrap.position.copy(getup.placement.pos);
      skater.wrap.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), getup.placement.yaw);
      restoreStancePose();
    }
    skater.mixer.clipAction(skater.stance).play();
    placeFist();
    setStatus('Back in hockey stance');
  }

  function resize() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  // ---------------- boot ----------------
  async function boot() {
    buildUI(); wireButtons(); refreshPresetList(); syncUI();
    buildRoom();
    cmIce = new CANNON.ContactMaterial(iceMat, skaterMatSafe(), { friction: params.iceFriction, restitution: params.restitution });
    world.addContactMaterial(cmIce);
    cmFist = new CANNON.ContactMaterial(fistMat, skaterMatSafe(), { friction: 0.3, restitution: 0.1 });
    world.addContactMaterial(cmFist);
    cmFistIce = new CANNON.ContactMaterial(fistMat, iceMat, { friction: 0.2, restitution: 0.3 });
    world.addContactMaterial(cmFistIce);
    applyContactParams();

    var g = await loadGLB('assets/player_hp012_v05.glb');
    var a = await loadGLB('assets/HP_ready_swim_01_v01.glb');
    var m = g.scene;
    insertRootCOG(m, a.scene);
    var stick = m.getObjectByName('Stick_Rig'); if (stick) stick.visible = false;   // fighters drop their sticks
    m.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    skater.wrap.add(m); skater.model = m;
    skater.mixer = new T.AnimationMixer(m);
    var tracks = a.animations[0].tracks.filter(function (t) { return m.getObjectByName(t.name.split('.')[0]); });
    skater.stance = new T.AnimationClip('stance', -1, tracks);
    skater.mixer.clipAction(skater.stance).play();
    skater.mixer.update(0.3);
    m.updateMatrixWorld(true);
    saveStanceLocals();

    skater.ragdoll = new BHRagdoll.Ragdoll({ CANNON: CANNON, world: world, model: m, params: params });
    // v04: the ice contact material was paired with a material no body used, so the skater slid on the
    // default friction (0.3). Pair the ice with the ragdoll's real materials: body keeps 0.3, arms/hands grip more.
    world.addContactMaterial(new CANNON.ContactMaterial(iceMat, skater.ragdoll.mat, { friction: 0.3, restitution: params.restitution }));
    cmArmIce = new CANNON.ContactMaterial(iceMat, skater.ragdoll.armMat, { friction: Math.min(1, params.iceFriction + ARM_GRIP), restitution: params.restitution });
    world.addContactMaterial(cmArmIce);
    // v05: boards are a bit springy so he bounces off them; self-contacts are firm with a little grip
    [skater.ragdoll.mat, skater.ragdoll.armMat].forEach(function (m2) {
      world.addContactMaterial(new CANNON.ContactMaterial(boardMat, m2, { friction: 0.25, restitution: 0.3 }));
      world.addContactMaterial(new CANNON.ContactMaterial(m2, m2, { friction: 0.4, restitution: 0.02 }));
    });
    world.addContactMaterial(new CANNON.ContactMaterial(skater.ragdoll.mat, skater.ragdoll.armMat, { friction: 0.4, restitution: 0.02 }));
    world.addContactMaterial(new CANNON.ContactMaterial(boardMat, fistMat, { friction: 0.2, restitution: 0.3 }));
    getup = new BHGetUp.GetUp(m); getup.captureStance();
    skater.ragdoll.parts && Object.keys(skater.ragdoll.parts).forEach(function (n) { skater.ragdoll.parts[n].body.addEventListener('collide', function (e) {
      if (e.body === fist.body && fist.state === 'flying') onFistHit(e.contact, e.body);
    }); });
    buildFist();
    mode = 'stance';
    setStatus('Standing in hockey stance');
    resize();
    window.RAGLAB = { refreshFist: function () { if (fist.state === 'placed') placeFist(); }, params: params, launch: launch, reset: resetAll, mode: function () { return mode; }, lying: function () { return lying; },
      ragdoll: function () { return skater.ragdoll; }, fist: fist, getupSlots: BHGetUp.SLOTS, settingsJSON: settingsJSON, skater: skater };
  }
  var _sm = null;
  function skaterMatSafe() { if (!_sm) _sm = new CANNON.Material('ragdoll'); return _sm; }

  resize();
  requestAnimationFrame(frame);
  boot().catch(function (e) { setStatus('Load error: ' + e.message); console.error(e); });
})();
