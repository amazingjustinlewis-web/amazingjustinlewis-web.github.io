/* Bubble Hockey v0.9.155 — Goal-Net Module (custom Blender net GLB + momentum-absorbing bulge + skater exclusion)
   ----------------------------------------------------------------------------------------------------------
   Default asset: assets/bubble_goal_net_v09153.glb (built from BubbleHockeyNet.blend), exactly 2 meshes per goal = 4 draw calls total:
     1. 'frame'   — the thick bent-tube metal frame (3 pieces merged, UV-unwrapped, 512 painted/scuffed texture). Rigid: the sim keeps its crisp,
                    lively post/bar bounce (NET.post / NET.bar); nothing here ever deforms it.
     2. 'netting' — ONE draped quad mesh (thick-wicker composite weave, alpha-cut, DoubleSide) attached along the front posts / crossbar / base loop,
                    rolled over the top-back bar and down to the base. It DISTENDS when the puck hits it: a localized Gaussian bulge on the vertices along
                    the impact vector, driven by a heavily damped spring (momentum-absorbing, weighty, no ringing). Perimeter vertices are pinned
                    (weight 0) so the net stays attached to the metal.
   Convention (same as v0.9.150): origin on the goal line centre on the ice, +X into the net, +Y up, Z across the mouth. Side 0 at y = GY, side 1 at y = L - GY
   (the view mirrors scale.x). The GLB is auto-calibrated to the rink's exact mouth half-width / height / depth (Bubble.GW, Bubble.NETS.h, Bubble.BOX.ND)
   and sits flush on the ice. ?netglb=path.glb overrides the asset; ?netglb=0 forces the old procedural net. No lights live on the nets any more.
*/
(function (root) {
  'use strict';
  var T = root.THREE;

  var DEFAULTS = {
    depth: 0.07,       // net depth behind goal line (rink units) = Bubble.BOX.ND
    height: 0.101,     // crossbar height = Bubble.NETS.h
    postR: 0.0048,     // metal post/crossbar tube radius
    frameRest: 0.78,   // lively metallic bounce off posts/crossbar
    netDamp: 0.14,     // puck-absorbing netting damping (v0.9.158: keeps 14% speed, was 28%, so pucks settle inside more often)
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

  // ======================= v0.9.154 runtime =======================
  var _instances = [null, null];
  var _tpl = null;            // loaded gltf.scene (template)
  var _nominal = null;        // { halfWidth, height, depth } the GLB was baked for
  var _glbUrl = null;
  var _failed = false;
  var DEFAULT_GLB = 'assets/bubble_goal_net_v09153.glb';
  var _bumpMat = null, _bumpFrameMat = null;

  function netDims() {
    var B = root.Bubble || {};
    return {
      halfWidth: B.GW || 0.077,
      height: (B.NETS && B.NETS.h) || DEFAULTS.height,
      depth: (B.BOX && B.BOX.ND) || DEFAULTS.depth
    };
  }

  // Perimeter pin weights: 0 on boundary vertices (attached to the metal), ramping to 1 a short distance inside
  function buildPins(geo) {
    var pos = geo.attributes.position, n = pos.count, idx = geo.index;
    var key = function (i) { return Math.round(pos.getX(i) * 1e5) + '_' + Math.round(pos.getY(i) * 1e5) + '_' + Math.round(pos.getZ(i) * 1e5); };
    var canon = new Int32Array(n), map = {};
    for (var i = 0; i < n; i++) { var k = key(i); if (map[k] === undefined) map[k] = i; canon[i] = map[k]; }
    var edges = {}, bnd = {};
    function addE(a, b) { a = canon[a]; b = canon[b]; if (a === b) return; var kk = a < b ? a + ':' + b : b + ':' + a; edges[kk] = (edges[kk] || 0) + 1; }
    var tri = idx ? idx.count / 3 : n / 3;
    for (var t = 0; t < tri; t++) {
      var a = idx ? idx.getX(t * 3) : t * 3, b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      addE(a, b); addE(b, c); addE(c, a);
    }
    var bv = [];
    for (var e in edges) if (edges[e] === 1) { var p = e.split(':'); bnd[p[0]] = 1; bnd[p[1]] = 1; }
    for (var q in bnd) bv.push(+q);
    var w = new Float32Array(n), ramp = 0.9 * 0.0115 * 6.0;   // ~ one weave-cell worth of falloff in model units (scaled below)
    var ext = 0; geo.computeBoundingBox(); var bb = geo.boundingBox; ext = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z);
    ramp = ext * 0.11;
    for (var v = 0; v < n; v++) {
      var vx = pos.getX(v), vy = pos.getY(v), vz = pos.getZ(v), d2 = 1e9;
      for (var j = 0; j < bv.length; j++) {
        var u = bv[j], dx = vx - pos.getX(u), dy = vy - pos.getY(u), dz = vz - pos.getZ(u), dd = dx * dx + dy * dy + dz * dz;
        if (dd < d2) d2 = dd;
      }
      var s = Math.min(1, Math.sqrt(d2) / ramp);
      w[v] = s * s * (3 - 2 * s);
    }
    return w;
  }

  function initDeformData(mesh) {
    if (!mesh || !mesh.geometry || !mesh.geometry.attributes || !mesh.geometry.attributes.position) return;
    var pos = mesh.geometry.attributes.position;
    mesh.userData.restPos = new Float32Array(pos.array);
    mesh.userData.pin = buildPins(mesh.geometry);
    mesh.userData.bulges = [];
  }

  function matsFromGLB(frameMesh, netMesh) {
    // frame keeps the GLB painted-metal material (shared); netting gets a cheap Lambert with the weave map
    if (netMesh) {
      var src = netMesh.material, map = src && src.map;
      if (map) { map.anisotropy = 4; map.needsUpdate = true; }
      if (!_bumpMat) _bumpMat = new T.MeshLambertMaterial({ map: map || null, color: 0xffffff, transparent: true, alphaTest: 0.22, depthWrite: true, side: T.DoubleSide });
      netMesh.material = _bumpMat;
    }
    if (frameMesh && frameMesh.material && frameMesh.material.map) { frameMesh.material.map.anisotropy = 4; }
  }

  function fill(inst) {
    var grp = inst.group;
    while (grp.children.length) grp.remove(grp.children[0]);
    inst.frame = inst.netting = null; inst.custom = false;
    var frameMesh = null, netMesh = null;
    if (_tpl) {
      var clone = _tpl.clone(true);
      var cal = { x: 1, y: 1, z: 1 };
      if (_nominal) {
        cal.x = inst.dims.depth / _nominal.depth; cal.y = inst.dims.hh / _nominal.height; cal.z = inst.dims.hw / _nominal.halfWidth;
        if (Math.abs(cal.x - 1) < 0.002) cal.x = 1; if (Math.abs(cal.y - 1) < 0.002) cal.y = 1; if (Math.abs(cal.z - 1) < 0.002) cal.z = 1;
      }
      clone.scale.set(cal.x, cal.y, cal.z);
      clone.name = 'goal_net_glb';
      clone.traverse(function (o) {
        if (!o.isMesh) return;
        o.castShadow = false; o.receiveShadow = false; o.frustumCulled = true;
        var nm = String(o.name || '').toLowerCase();
        if (nm.indexOf('net') >= 0) { netMesh = o; o.geometry = o.geometry.clone(); }
        else frameMesh = o;
      });
      matsFromGLB(frameMesh, netMesh);
      if (netMesh) initDeformData(netMesh);
      grp.add(clone);
      inst.cal = cal; inst.custom = true;
    } else if (_failed) {
      var hw = inst.dims.hw, hh = inst.dims.hh, depth = inst.dims.depth, mats = getMaterials();
      frameMesh = new T.Mesh(buildFrameGeo(hw, hh, depth, DEFAULTS.postR), mats.frame); frameMesh.name = 'frame';
      netMesh = new T.Mesh(buildNettingGeo(hw, hh, depth), mats.netting); netMesh.name = 'netting';
      grp.add(frameMesh); grp.add(netMesh);
      initDeformData(netMesh);
      inst.cal = { x: 1, y: 1, z: 1 };
    } else return;   // GLB still loading: empty group for now
    if (netMesh) netMesh.userData.isNetting = true;
    inst.frame = frameMesh; inst.netting = netMesh;
    grp.userData.frame = frameMesh; grp.userData.netting = netMesh; grp.userData.glbNet = inst.custom;
    var par = grp.parent;
    if (par && inst.custom) { par.userData.noStretch = true; par.scale.y = 1; }   // the GLB is already built to the exact net height
  }

  // Build a goal net Group for side (0 or 1). With the GLB loaded it is ready immediately; otherwise it fills in when the file arrives.
  function buildMesh(side, dims) {
    if (!T) return null;
    var nd = netDims();
    var dm = {
      hw: (dims && dims.halfWidth) || nd.halfWidth,
      hh: nd.height,         // always the sim's real net height / depth (view3d passes a stale .045 / .05)
      depth: nd.depth
    };
    var grp = new T.Group();
    grp.name = 'goal_net_' + side;
    var inst = { group: grp, frame: null, netting: null, dims: dm, side: side, cal: { x: 1, y: 1, z: 1 }, custom: false };
    _instances[side] = inst;
    if (!_tpl && !_glbUrl && !_failed) startLoad(DEFAULT_GLB);
    fill(inst);
    return grp;
  }

  function startLoad(url, onDone) {
    if (!T || !T.GLTFLoader || !url) { _failed = true; refillAll(); return false; }
    _glbUrl = url; _failed = false;
    var loader = new T.GLTFLoader();
    loader.load(url, function (gltf) {
      _tpl = gltf.scene;
      var ex = gltf.asset && gltf.asset.extras && gltf.asset.extras.nominal;
      _nominal = ex ? { halfWidth: ex.halfWidth, height: ex.height, depth: ex.depth } : null;
      if (!_nominal) {   // fall back to measuring the frame
        var bb = new T.Box3().setFromObject(_tpl);
        _nominal = { halfWidth: (bb.max.z - bb.min.z) / 2 - DEFAULTS.postR * 0.6, height: bb.max.y, depth: bb.max.x };
      }
      _bumpMat = null;
      refillAll();
      if (onDone) onDone(null, _tpl);
    }, undefined, function (err) {
      _failed = true; _tpl = null;
      try { console.warn('[goal_net] GLB failed, using procedural net:', url, err && err.message || err); } catch (e) {}
      refillAll();
      if (onDone) onDone(err);
    });
    return true;
  }
  function refillAll() { for (var s = 0; s < 2; s++) if (_instances[s]) fill(_instances[s]); }
  function loadGLB(url, onDone) { _tpl = null; _failed = false; _glbUrl = null; return startLoad(url, onDone); }

  // ---- momentum-absorbing net distension ----
  // A hit adds a Gaussian-weighted displacement field on the netting vertices along the impact vector. Each hit carries its own
  // heavily damped spring (zeta 0.7, w 11 rad/s: ~0.1 s to peak, settled in ~0.8 s): the net takes the puck's momentum, sags out with weight, then settles without ringing.
  var SP = { w: 11, zeta: 0.7, sigma: 0.030, k: 0.15 };
  function triggerBulge(side, lx, ly, lz, strength, dir) {
    var inst = _instances[side];
    if (!inst || !inst.netting || !inst.netting.userData.restPos) return;
    var ud = inst.netting.userData, cal = inst.cal || { x: 1, y: 1, z: 1 };
    var rest = ud.restPos, n = rest.length / 3;
    // impact point in geometry space; snap to the nearest netting vertex so a puck sitting just inside the net still pulls the surface
    var px = lx / cal.x, py = ly / cal.y, pz = lz / cal.z, best = -1, bd = 1e9;
    for (var i = 0; i < n; i++) {
      var dx = rest[i * 3] - px, dy = rest[i * 3 + 1] - py, dz = rest[i * 3 + 2] - pz, d = dx * dx + dy * dy + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0 || bd > 0.09 * 0.09) return;
    var ax = dir ? dir[0] : 1, ay = dir ? dir[1] : 0, az = dir ? dir[2] : 0, m = Math.hypot(ax, ay, az) || 1;
    ax /= m; ay /= m; az /= m;
    var sc = (cal.x + cal.y + cal.z) / 3;
    var b = ud.bulges;
    b.push({ cx: rest[best * 3], cy: rest[best * 3 + 1], cz: rest[best * 3 + 2], ax: ax, ay: ay, az: az,
      x: 0, v: Math.min(0.30, 0.04 + strength * SP.k) / sc, amp: DEFAULTS.bulgeMax / sc, sig: SP.sigma / sc, t: 0 });
    if (b.length > 4) b.shift();
    ud.active = true;
  }

  function stepDeform(dt) {
    if (!(dt > 0)) return;
    if (dt > 0.05) dt = 0.05;
    for (var s = 0; s < 2; s++) {
      var inst = _instances[s];
      if (!inst || !inst.netting) continue;
      var ud = inst.netting.userData, bulges = ud.bulges;
      if (!bulges || !ud.restPos) continue;
      if (!bulges.length) {
        if (ud.active) { ud.active = false; inst.netting.geometry.attributes.position.array.set(ud.restPos); inst.netting.geometry.attributes.position.needsUpdate = true; }
        continue;
      }
      var rest = ud.restPos, pin = ud.pin, pos = inst.netting.geometry.attributes.position, arr = pos.array, n = pos.count;
      arr.set(rest);
      var w = SP.w, z = SP.zeta;
      for (var bi = bulges.length - 1; bi >= 0; bi--) {
        var bl = bulges[bi];
        bl.t += dt;
        // semi-implicit damped spring: x'' = -w^2 x - 2 z w v
        bl.v += (-w * w * bl.x - 2 * z * w * bl.v) * dt;
        bl.x += bl.v * dt;
        if (bl.x > bl.amp) { bl.x = bl.amp; if (bl.v > 0) bl.v = 0; }
        if (bl.x < -bl.amp * 0.35) { bl.x = -bl.amp * 0.35; if (bl.v < 0) bl.v = 0; }
        if (bl.t > 0.15 && Math.abs(bl.x) < 0.00005 && Math.abs(bl.v) < 0.002) { bulges.splice(bi, 1); continue; }
        var inv = 1 / (2 * bl.sig * bl.sig), cut = 9 * bl.sig * bl.sig;
        for (var vi = 0; vi < n; vi++) {
          var pw = pin[vi]; if (pw <= 0.001) continue;
          var dx = rest[vi * 3] - bl.cx, dy = rest[vi * 3 + 1] - bl.cy, dz = rest[vi * 3 + 2] - bl.cz, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > cut) continue;
          var g = Math.exp(-d2 * inv) * pw * bl.x;
          arr[vi * 3] += bl.ax * g; arr[vi * 3 + 1] += bl.ay * g; arr[vi * 3 + 2] += bl.az * g;
        }
      }
      pos.needsUpdate = true;
    }
  }

  // Puck-vs-Netting absorption helper called from sim when the puck impacts the net. 'mesh' hits (puck touching the net from outside / the sides)
  // only distend the cloth; 'back' / 'side' / 'top' / in-box hits also eat the puck's speed (netDamp) so ripped shots settle in the net.
  function absorbPuckInNet(sim, side, hitType) {
    if (!sim || !sim.v) return;
    var B = root.Bubble;
    var spd = Math.hypot(sim.v[0], sim.v[1], sim.vz || 0);
    var dir = side ? 1 : -1;
    if (hitType === 'back' || hitType === 'side' || hitType === 'top') {
      var d = DEFAULTS.netDamp;
      sim.v[0] *= d; sim.v[1] *= d;
      if (sim.vz) sim.vz *= d * 0.7;
    } else if (hitType !== 'mesh' && hitType !== 'in') return;
    var gy = side ? (B.L - B.GY) : B.GY;
    var nd = netDims();
    var lx = Math.max(0.004, Math.min(nd.depth, (sim.p[1] - gy) * dir));
    var lz = sim.p[0] - 0.5;
    var ly = Math.max(0.006, Math.min(nd.height * 0.95, sim.z || 0.015));
    // impact vector in net-local coordinates (x into net, y up, z across), using the speed from BEFORE the damping
    var inv = (hitType === 'back' || hitType === 'side' || hitType === 'top') ? 1 / Math.max(0.05, DEFAULTS.netDamp) : 1;
    triggerBulge(side, lx, ly, lz, spd * inv, [sim.v[1] * dir * inv, (sim.vz || 0) * inv, sim.v[0] * inv]);
  }

  // Hard geometric exclusion clamp: keeps EVERY skater (especially defensemen!) outside both goal net boxes
  function clampSkaterOutsideNet(x, y, extraPad) {
    var B = root.Bubble;
    var L = (B && B.L) || 2.0;
    var GY = (B && B.GY) || 0.128;
    var GW = (B && B.GW) || 0.095;
    var ND = (B && B.BOX && B.BOX.ND) || DEFAULTS.depth;
    var pad = (extraPad != null ? extraPad : DEFAULTS.skaterPad) + ((B && B.R) ? B.R * 0.55 : 0.018);

    var outX = x, outY = y, clamped = false;
    for (var g = 0; g < 2; g++) {
      var gl = g ? (L - GY) : GY;
      var dir = g ? 1 : -1;
      var past = (outY - gl) * dir;
      var bx = outX - 0.5;
      if (Math.abs(bx) < GW + pad && past > -pad * 0.85 && past < ND + pad) {
        clamped = true;
        var dFront = past + pad * 0.85;
        var dBack = (ND + pad) - past;
        var dSide = (GW + pad) - Math.abs(bx);
        if (dFront <= dSide && dFront <= dBack) outY = gl - dir * (pad * 0.85);
        else if (dSide <= dBack) outX = 0.5 + (bx >= 0 ? 1 : -1) * (GW + pad);
        else outY = gl + dir * (ND + pad);
      }
    }
    return { x: outX, y: outY, clamped: clamped };
  }

  var api = {
    defaults: DEFAULTS,
    version: '0.9.153',
    buildMesh: buildMesh,
    loadGLB: loadGLB,
    triggerBulge: triggerBulge,
    stepDeform: stepDeform,
    absorbPuckInNet: absorbPuckInNet,
    clampSkaterOutsideNet: clampSkaterOutsideNet,
    instances: _instances,
    spring: SP,
    stats: function () {
      var out = { glb: _glbUrl, loaded: !!_tpl, failed: _failed, nets: [] };
      _instances.forEach(function (i) {
        if (!i) { out.nets.push(null); return; }
        out.nets.push({ custom: i.custom, frameVerts: i.frame ? i.frame.geometry.attributes.position.count : 0, netVerts: i.netting ? i.netting.geometry.attributes.position.count : 0, cal: i.cal });
      });
      return out;
    },
    get glbUrl() { return _glbUrl; }
  };

  root.Bubble = root.Bubble || {};
  root.Bubble.GoalNet = api;

  // Register with Bubble3D's model hook so view3d uses this net automatically
  root.BubbleNetModel = function (side, dims) { return buildMesh(side, dims); };

  // Asset: default GLB, or ?netglb=path.glb override, or ?netglb=0 for the legacy procedural net
  var netGlb = root.BH152 && root.BH152.qs ? root.BH152.qs('netglb', '') : (root.BH150 && root.BH150.qs ? root.BH150.qs('netglb', '') : '');
  if (netGlb === '0' || netGlb === 'none') { _failed = true; _glbUrl = 'procedural'; }
  else startLoad(netGlb || DEFAULT_GLB);
})(window);
