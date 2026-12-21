/* Bubble Hockey v0.9.150 — Isolated Goal-Net Module (Geometry + GLB Swap-In + Physics + Skater Exclusion)
   ----------------------------------------------------------------------------------------------------------
   Replaces the legacy 28-mesh / 91-draw-call-per-net procedural build with a crisp 2-mesh net per end:
     1. 'frame'   — single merged BufferGeometry for red metal posts, crossbar, top/bottom skirt bars, and dowels.
                    Rigid & lively metallic bounce + ping when struck by the puck.
     2. 'netting' — single subdivided ~220-tri translucent white mesh for back, side, and top netting.
                    Absorbs puck energy (netdamp = 0.28) so ripped shots settle cleanly in the net, with cheap
                    per-vertex impact bulge deformation on mobile.

   BLENDER .GLB SWAP-IN HOOK:
     Call Bubble.GoalNet.loadGLB('models/goal_net.glb') or pass ?netglb=models/goal_net.glb.
     Expected .glb convention:
       - Origin centered at goal line on the ice (X = 0 goal line, +X into net, Y = 0 ice surface, Z = 0 center).
       - 2 meshes/materials:
           * mesh named 'frame'   (rigid metal posts/crossbar/base; bouncy collision)
           * mesh named 'netting' (150-300 tris; soft puck-absorbing collision + cheap vertex-bulge deform)
       - Automatically mirrored/oriented for both ends (side 0 at y = GY, side 1 at y = L - GY).
*/
(function (root) {
  'use strict';
  var T = root.THREE;

  var DEFAULTS = {
    depth: 0.058,      // net depth behind goal line (rink units)
    height: 0.052,     // crossbar height
    postR: 0.0048,     // metal post/crossbar tube radius
    frameRest: 0.78,   // lively metallic bounce off posts/crossbar
    netDamp: 0.28,     // puck-absorbing netting damping (keeps 28% speed so pucks settle inside)
    bulgeMax: 0.018,   // max vertex bulge displacement on netting hit
    bulgeRadius: 0.045,// local vertex influence radius
    bulgeDecay: 8.5,   // spring recovery rate (1/s)
    skaterPad: 0.022   // extra exclusion margin around net box for skaters
  };

  // Merge an array of non-indexed BufferGeometries into one single BufferGeometry (1 draw call!)
  function mergeGeos(geos) {
    if (!T || !geos.length) return null;
    var parts = geos.map(function (g) {
      var ng = g.index ? g.toNonIndexed() : g;
      if (!ng.attributes.normal) ng.computeVertexNormals();
      return ng;
    });
    var totalVerts = 0;
    for (var i = 0; i < parts.length; i++) totalVerts += parts[i].attributes.position.count;
    var pos = new Float32Array(totalVerts * 3);
    var nrm = new Float32Array(totalVerts * 3);
    var off = 0;
    for (var j = 0; j < parts.length; j++) {
      var pa = parts[j].attributes.position.array;
      var na = parts[j].attributes.normal.array;
      pos.set(pa, off);
      nrm.set(na, off);
      off += pa.length;
      if (parts[j] !== geos[j]) parts[j].dispose();
      geos[j].dispose();
    }
    var out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nrm, 3));
    return out;
  }

  // Build 1 merged metal frame geometry: 2 posts + crossbar + 2 side bottom rails + back bottom rail + 2 top back elbows
  function buildFrameGeo(hw, hh, depth, r) {
    var geos = [];
    function addCyl(rTop, rBot, len, segs, rx, ry, rz, px, py, pz) {
      var g = new T.CylinderGeometry(rTop, rBot, len, segs, 1, false);
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      g.translate(px, py, pz);
      geos.push(g);
    }
    // Left & right vertical goal posts at x = 0, z = +-hw
    addCyl(r, r, hh, 8, 0, 0, 0, 0, hh * 0.5, -hw);
    addCyl(r, r, hh, 8, 0, 0, 0, 0, hh * 0.5, hw);
    // Crossbar along Z at x = 0, y = hh
    addCyl(r, r, hw * 2 + r * 1.4, 8, Math.PI * 0.5, 0, 0, 0, hh, 0);
    // Top side depth bars (sloping slightly down toward back)
    var backH = hh * 0.88;
    var topLen = Math.hypot(depth, hh - backH);
    var topAng = Math.atan2(hh - backH, depth);
    addCyl(r * 0.8, r * 0.8, topLen, 6, 0, 0, Math.PI * 0.5 + topAng, depth * 0.5, (hh + backH) * 0.5, -hw * 0.94);
    addCyl(r * 0.8, r * 0.8, topLen, 6, 0, 0, Math.PI * 0.5 + topAng, depth * 0.5, (hh + backH) * 0.5, hw * 0.94);
    // Back top bar
    addCyl(r * 0.8, r * 0.8, hw * 1.88, 6, Math.PI * 0.5, 0, 0, depth, backH, 0);
    // Bottom base skirt rails (left, right, back)
    var br = r * 0.85;
    addCyl(br, br, depth, 6, 0, 0, Math.PI * 0.5, depth * 0.5, br, -hw * 0.96);
    addCyl(br, br, depth, 6, 0, 0, Math.PI * 0.5, depth * 0.5, br, hw * 0.96);
    addCyl(br, br, hw * 1.92, 6, Math.PI * 0.5, 0, 0, depth, br, 0);
    // Back vertical support posts
    addCyl(r * 0.72, r * 0.72, backH, 6, 0, 0, 0, depth, backH * 0.5, -hw * 0.94);
    addCyl(r * 0.72, r * 0.72, backH, 6, 0, 0, 0, depth, backH * 0.5, hw * 0.94);
    return mergeGeos(geos);
  }

  // Build 1 merged subdivided netting geometry (~220 tris) with rest positions stored for cheap vertex-bulge deform
  function buildNettingGeo(hw, hh, depth) {
    var backH = hh * 0.88;
    var hwB = hw * 0.94;
    var geos = [];

    // Back wall (6x4 grid = 48 tris)
    var back = new T.PlaneGeometry(hwB * 2, backH, 6, 4);
    back.rotateY(Math.PI * 0.5);
    back.translate(depth, backH * 0.5, 0);
    geos.push(back);

    // Left & right side walls (4x4 grids = 32 tris each)
    for (var s = -1; s <= 1; s += 2) {
      var side = new T.PlaneGeometry(depth, hh * 0.94, 4, 4);
      if (s < 0) side.rotateY(Math.PI);
      side.translate(depth * 0.5, hh * 0.47, s * hw * 0.96);
      geos.push(side);
    }

    // Top roof panel (6x3 grid = 36 tris)
    var top = new T.PlaneGeometry(depth, hw * 1.92, 3, 6);
    top.rotateX(-Math.PI * 0.5);
    top.translate(depth * 0.5, (hh + backH) * 0.5, 0);
    geos.push(top);

    var merged = mergeGeos(geos);
    // Generate simple UVs so a crisp procedural net-diamond texture maps cleanly
    var pos = merged.attributes.position;
    var uv = new Float32Array(pos.count * 2);
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      uv[i * 2] = (z + x) * 24;
      uv[i * 2 + 1] = (y + x * 0.5) * 24;
    }
    merged.setAttribute('uv', new T.BufferAttribute(uv, 2));
    return merged;
  }

  var _netTex = null;
  function getNetTexture() {
    if (_netTex || !T || !root.document) return _netTex;
    var c = root.document.createElement('canvas');
    c.width = 64; c.height = 64;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = 'rgba(245,248,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 32); ctx.lineTo(32, 0); ctx.lineTo(64, 32); ctx.lineTo(32, 64); ctx.closePath();
    ctx.moveTo(0, 0); ctx.lineTo(64, 64);
    ctx.moveTo(64, 0); ctx.lineTo(0, 64);
    ctx.stroke();
    _netTex = new T.CanvasTexture(c);
    _netTex.wrapS = T.RepeatWrapping;
    _netTex.wrapT = T.RepeatWrapping;
    _netTex.needsUpdate = true;
    return _netTex;
  }

  var _frameMat = null;
  var _netMat = null;
  function getMaterials() {
    if (!T) return {};
    if (!_frameMat) {
      _frameMat = new T.MeshStandardMaterial({
        color: 0xd8283e,
        roughness: 0.35,
        metalness: 0.45
      });
    }
    if (!_netMat) {
      _netMat = new T.MeshLambertMaterial({
        color: 0xf4f7fb,
        map: getNetTexture(),
        transparent: true,
        opacity: 0.62,
        side: T.DoubleSide,
        depthWrite: false
      });
    }
    return { frame: _frameMat, netting: _netMat };
  }

  // Runtime state for the 2 live net instances + optional custom GLB template
  var _instances = [null, null];
  var _glbTemplate = null;
  var _glbUrl = null;

  function initDeformData(mesh) {
    if (!mesh || !mesh.geometry || !mesh.geometry.attributes || !mesh.geometry.attributes.position) return;
    var pos = mesh.geometry.attributes.position;
    mesh.userData.restPos = new Float32Array(pos.array);
    mesh.userData.bulges = [];
  }

  // Trigger a cheap local vertex bulge on netting mesh when puck hits inside/back of net
  function triggerBulge(side, localX, localY, localZ, strength) {
    var inst = _instances[side];
    if (!inst || !inst.netting || !inst.netting.userData.restPos) return;
    var b = inst.netting.userData.bulges;
    b.push({
      x: localX,
      y: localY,
      z: localZ,
      amp: Math.min(DEFAULTS.bulgeMax, Math.max(0.004, strength * 0.012)),
      t: 0
    });
    if (b.length > 3) b.shift();
  }

  // Step cheap vertex-bulge deformation (only touches vertices while a bulge is active)
  function stepDeform(dt) {
    if (!(dt > 0)) return;
    for (var s = 0; s < 2; s++) {
      var inst = _instances[s];
      if (!inst || !inst.netting) continue;
      var ud = inst.netting.userData;
      var bulges = ud.bulges;
      if (!bulges || !bulges.length) continue;

      var rest = ud.restPos;
      var pos = inst.netting.geometry.attributes.position;
      var arr = pos.array;
      arr.set(rest);

      var r2 = DEFAULTS.bulgeRadius * DEFAULTS.bulgeRadius;
      for (var bi = bulges.length - 1; bi >= 0; bi--) {
        var b = bulges[bi];
        b.t += dt;
        var env = Math.exp(-b.t * DEFAULTS.bulgeDecay) * Math.cos(b.t * 18);
        if (Math.abs(env) < 0.02 && b.t > 0.25) {
          bulges.splice(bi, 1);
          continue;
        }
        var disp = b.amp * env;
        for (var vi = 0; vi < pos.count; vi++) {
          var vx = rest[vi * 3], vy = rest[vi * 3 + 1], vz = rest[vi * 3 + 2];
          // Pin front posts (x near 0) and floor edge (y near 0) so netting stays attached to frame
          if (vx < 0.006 || vy < 0.004) continue;
          var dx = vx - b.x, dy = vy - b.y, dz = vz - b.z;
          var d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= r2) continue;
          var w = 1 - d2 / r2;
          arr[vi * 3] += disp * w * w;
        }
      }
      pos.needsUpdate = true;
    }
  }

  // Build a 2-mesh goal net Group for side (0 or 1)
  function buildMesh(side, dims) {
    if (!T) return null;
    var hw = (dims && dims.halfWidth) || (root.Bubble && root.Bubble.GW) || 0.095;
    var hh = (dims && dims.height) || DEFAULTS.height;
    var depth = (dims && dims.depth) || DEFAULTS.depth;

    var grp = new T.Group();
    grp.name = 'goal_net_' + side;
    var frameMesh = null, netMesh = null;

    if (_glbTemplate) {
      var clone = _glbTemplate.clone(true);
      clone.traverse(function (o) {
        if (!o.isMesh) return;
        o.castShadow = false;
        o.receiveShadow = false;
        var nm = String(o.name || '').toLowerCase();
        if (nm.indexOf('net') >= 0 || nm.indexOf('mesh') >= 0) {
          netMesh = o;
          o.geometry = o.geometry.clone();
          initDeformData(o);
        } else {
          frameMesh = o;
        }
      });
      grp.add(clone);
    } else {
      var mats = getMaterials();
      frameMesh = new T.Mesh(buildFrameGeo(hw, hh, depth, DEFAULTS.postR), mats.frame);
      frameMesh.name = 'frame';
      frameMesh.castShadow = false;
      frameMesh.receiveShadow = false;
      grp.add(frameMesh);

      netMesh = new T.Mesh(buildNettingGeo(hw, hh, depth), mats.netting);
      netMesh.name = 'netting';
      netMesh.castShadow = false;
      netMesh.receiveShadow = false;
      initDeformData(netMesh);
      grp.add(netMesh);
    }

    // Expose 'mesh' alias so legacy wobble/replay references stay compatible
    if (netMesh) netMesh.userData.isNetting = true;
    grp.userData.frame = frameMesh;
    grp.userData.netting = netMesh;
    _instances[side] = { group: grp, frame: frameMesh, netting: netMesh, dims: { hw: hw, hh: hh, depth: depth } };
    return grp;
  }

  // Hot-swap a Blender .glb model into both live nets
  function loadGLB(url, onDone) {
    if (!T || !T.GLTFLoader || !url) return false;
    _glbUrl = url;
    var loader = new T.GLTFLoader();
    loader.load(url, function (gltf) {
      _glbTemplate = gltf.scene;
      for (var s = 0; s < 2; s++) {
        var inst = _instances[s];
        if (!inst || !inst.group || !inst.group.parent) continue;
        var parent = inst.group.parent;
        var sx = inst.group.scale.x;
        parent.remove(inst.group);
        var fresh = buildMesh(s, { halfWidth: inst.dims.hw, height: inst.dims.hh, depth: inst.dims.depth });
        fresh.scale.x = sx;
        parent.add(fresh);
        if (parent.userData) parent.userData.mesh = fresh.userData.netting;
      }
      if (onDone) onDone(null, _glbTemplate);
    }, undefined, function (err) {
      if (onDone) onDone(err);
    });
    return true;
  }

  // Puck-vs-Netting absorption helper called from sim when puck impacts inside/back of net
  function absorbPuckInNet(sim, side, hitType) {
    if (!sim || !sim.v) return;
    var d = DEFAULTS.netDamp;
    if (hitType === 'back' || hitType === 'side' || hitType === 'top') {
      var spd = Math.hypot(sim.v[0], sim.v[1], sim.vz || 0);
      sim.v[0] *= d;
      sim.v[1] *= d;
      if (sim.vz) sim.vz *= d * 0.7;
      var B = root.Bubble;
      var gy = side ? (B.L - B.GY) : B.GY;
      var dir = side ? 1 : -1;
      var localX = Math.max(0.01, Math.min(DEFAULTS.depth, (sim.p[1] - gy) * dir));
      var localZ = (sim.p[0] - 0.5);
      var localY = Math.max(0.008, Math.min(DEFAULTS.height * 0.9, sim.z || 0.015));
      triggerBulge(side, localX, localY, localZ, spd);
    }
  }

  // Hard geometric exclusion clamp: keeps EVERY skater (especially defensemen!) outside both goal net boxes
  function clampSkaterOutsideNet(x, y, extraPad) {
    var B = root.Bubble;
    var L = (B && B.L) || 2.0;
    var GY = (B && B.GY) || 0.128;
    var GW = (B && B.GW) || 0.095;
    var ND = DEFAULTS.depth;
    var pad = (extraPad != null ? extraPad : DEFAULTS.skaterPad) + ((B && B.R) ? B.R * 0.55 : 0.018);

    var outX = x, outY = y, clamped = false;
    for (var g = 0; g < 2; g++) {
      var gl = g ? (L - GY) : GY;
      var dir = g ? 1 : -1; // +1 into net at top end, -1 into net at bottom end
      var past = (outY - gl) * dir; // > 0 means behind the goal line (inside/behind net)
      var bx = outX - 0.5;
      if (Math.abs(bx) < GW + pad && past > -pad * 0.85 && past < ND + pad) {
        clamped = true;
        // Push out along the shallowest axis: front of goal line, left/right side, or behind back bar
        var dFront = past + pad * 0.85;
        var dBack = (ND + pad) - past;
        var dSide = (GW + pad) - Math.abs(bx);
        if (dFront <= dSide && dFront <= dBack) {
          outY = gl - dir * (pad * 0.85);
        } else if (dSide <= dBack) {
          outX = 0.5 + (bx >= 0 ? 1 : -1) * (GW + pad);
        } else {
          outY = gl + dir * (ND + pad);
        }
      }
    }
    return { x: outX, y: outY, clamped: clamped };
  }

  var api = {
    defaults: DEFAULTS,
    buildMesh: buildMesh,
    loadGLB: loadGLB,
    triggerBulge: triggerBulge,
    stepDeform: stepDeform,
    absorbPuckInNet: absorbPuckInNet,
    clampSkaterOutsideNet: clampSkaterOutsideNet,
    instances: _instances,
    get glbUrl() { return _glbUrl; }
  };

  root.Bubble = root.Bubble || {};
  root.Bubble.GoalNet = api;

  // Register directly with Bubble3D's model hook so view3d uses our 2-mesh net automatically
  root.BubbleNetModel = function (side, dims) {
    return buildMesh(side, dims);
  };

  // Optional query-param GLB override (?netglb=path/to/net.glb)
  var netGlb = root.BH150 && root.BH150.qs ? root.BH150.qs('netglb', '') : '';
  if (netGlb) {
    root.addEventListener('load', function () { loadGLB(netGlb); });
  }
})(window);
