/* v0.9.99 copy of v0997_net.js: net body group (posts, crossbar, back wall, sides, top, 45-degree slope wall) moves from sim np; dowels + collars on the table; hopper stays put. ?slope=0 hides the slope. */
/* v0.9.97 copy of v0979.js: funnel/back wall/frame rebuilt live from the sim geometry (GW, net height, slot); black well box hidden; ice hole + table wells follow the net width.
   v0.9.79: in-net goal funnel, keep + rotate the centre-ice serve slot, pin goalie pad-down root.
   ?goalbox=0, ?funnel=0, ?gkpin=0 disable pieces. The 978 serve slot stays on (rotate only). */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D;
  if (!B || !R3) return;
  var qoff = function (n) { return new RegExp('[?&]' + n + '=0(?:&|$)').test(location.search); };
  var L = B.L || 2, GY = B.GY || .128, GW = B.GW || .07;
  var BOX = B.BOX || { ND: .07, depth: .051, slot: 1.5 * (B.PR0 || .0176) * 2, slotPast: .035, NH: .045 };

  function trap(ax0, ay0, az0, ax1, ay1, az1, bx1, by1, bz1, bx0, by0, bz0) {
    var g = new THREE.BufferGeometry();
    var v = new Float32Array([ax0, ay0, az0, ax1, ay1, az1, bx1, by1, bz1, ax0, ay0, az0, bx1, by1, bz1, bx0, by0, bz0]);
    g.setAttribute('position', new THREE.BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  }

  // v0.9.97: geometry is read live from the sim (GW, net height, slot) so the visuals always match the colliders and follow the width/height sliders.
  //   Above the ice: a simple square back wall (+ light side walls, top netting). Below the ice: a four-face hopper funnel down to a slot slightly bigger than the puck, a small dark chute only UNDER the slot.
  //   (The v0.9.80 'phone_net_wells' dark box poked 2 cm above the ice behind the goal line - that was the black block - and is now hidden.)
  function geo() { var BX = B.BOX || BOX, N = B.NETS || {}; return { GW: B.GW || GW, hh: (N.h || BX.NH || .045), ND: BX.ND, D: BX.depth, S: BX.slot, sp: BX.slotPast }; }
  function geoKey() { var q = geo(); return [q.GW, q.hh, q.ND, q.D, q.S, q.sp].map(function (v) { return Math.round(v * 1e5); }).join('|'); }
  function disposeGroup(g) { g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); if (g.parent) g.parent.remove(g); }
  function addFunnel(net, dir) {
    var q = geo(), GW = q.GW, ND = q.ND, D = q.D, S = q.S, sp = q.sp, hh = q.hh;
    if (net.userData.funnel) disposeGroup(net.userData.funnel);
    var g = new THREE.Group(); g.name = 'goal_funnel';
    // local +X = into the net (same convention as the mesh, then scale.x = dir)
    var grey = new THREE.MeshPhongMaterial({ color: 0x8a9098, specular: 0x333333, shininess: 18, side: THREE.DoubleSide });
    var dark = new THREE.MeshPhongMaterial({ color: 0x0b0d10, specular: 0x111111, shininess: 8, side: THREE.DoubleSide });
    var metal = new THREE.MeshPhongMaterial({ color: 0xb4bcc4, specular: 0xffffff, shininess: 70 });
    var hx = S / 2, hy = S / 2, x0 = sp - hy, x1 = sp + hy, z0 = -hx, z1 = hx;
    // four steep hopper faces: rim at y=0 (ice) down to the slot at y=-D
    g.add(new THREE.Mesh(trap(0, 0, -GW, 0, 0, GW, x0, -D, z1, x0, -D, z0), grey));           // mouth side
    g.add(new THREE.Mesh(trap(ND, 0, GW, ND, 0, -GW, x1, -D, z0, x1, -D, z1), grey));         // back
    g.add(new THREE.Mesh(trap(0, 0, GW, ND, 0, GW, x1, -D, z1, x0, -D, z1), grey));           // +Z side
    g.add(new THREE.Mesh(trap(ND, 0, -GW, 0, 0, -GW, x0, -D, z0, x1, -D, z0), grey));         // -Z side
    // dark chute strictly below the slot (the puck drops out of sight)
    var chute = new THREE.Mesh(new THREE.BoxGeometry(S * 1.05, .04, S * 1.05), dark);
    chute.position.set(sp, -D - .02, 0); g.add(chute);
    // thin metal lip around the slot
    var lip = .0022, lh = .0016;
    [[x0 - lip / 2, S, lip], [x1 + lip / 2, S, lip], [sp, lip, S + lip * 2], [sp, lip, S + lip * 2]].forEach(function (qq, i) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(i < 2 ? lip : S + lip * 2, lh, i < 2 ? S + lip * 2 : lip), metal);
      m.position.set(i < 2 ? qq[0] : sp, -D + lh / 2, i < 2 ? 0 : (i === 2 ? z1 + lip / 2 : z0 - lip / 2));
      g.add(m);
    });
    var up = new THREE.Group(); up.name = 'goal_body_up';   // everything above the ice moves with the net body (rattle / knocked off); the hopper + pegs stay on the table
    // above the ice only: square back wall, light side walls, faint top netting. The mouth stays open.
    var wall = new THREE.MeshPhongMaterial({ color: 0x7a8088, specular: 0x222222, shininess: 12, side: THREE.DoubleSide, transparent: true, opacity: .92 });
    var side = new THREE.MeshPhongMaterial({ color: 0x9aa2ac, side: THREE.DoubleSide, transparent: true, opacity: .3, depthWrite: false });
    var back = new THREE.Mesh(new THREE.BoxGeometry(.003, hh, GW * 2), wall); back.position.set(ND, hh / 2, 0); back.name = 'goal_back_wall'; up.add(back);
    var sideL = new THREE.Mesh(new THREE.BoxGeometry(ND, hh, .002), side); sideL.position.set(ND / 2, hh / 2, GW); up.add(sideL);
    var sideR = sideL.clone(); sideR.position.z = -GW; up.add(sideR);
    var netting = new THREE.MeshPhongMaterial({ color: 0xd8dee6, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false });
    var top = new THREE.Mesh(new THREE.PlaneGeometry(ND, GW * 2), netting);
    top.rotation.x = Math.PI / 2; top.position.set(ND / 2, hh, 0); up.add(top);
    // v0.9.99 45-degree wall across the back of the top: triangle ND/2 x ND/2 in the top-back corner, face pointing forward + down (matches the boxStep collider)
    if (!qoff('slope')) { var ss = ND * .5, tv = new Float32Array([ND - ss, hh, -GW, ND, hh - ss, -GW, ND - ss, hh, GW, ND, hh - ss, GW, ND, hh, -GW, ND, hh, GW]);
      var sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(tv, 3));
      sg.setIndex([0, 2, 1, 1, 2, 3, 0, 1, 4, 2, 5, 3, 0, 4, 5, 0, 5, 2, 1, 3, 5, 1, 5, 4]); sg.computeVertexNormals();
      var slope = new THREE.Mesh(sg, new THREE.MeshPhongMaterial({ color: 0xe0a93a, specular: 0x666666, shininess: 40, side: THREE.DoubleSide, transparent: true, opacity: .9 })); slope.name = 'goal_slope_wall'; up.add(slope); }
    // dowels: two steel pegs under the front posts, a little into the ice and a little up into the posts, plus a collar ring on the ice
    var pegM = new THREE.MeshPhongMaterial({ color: 0xc9d0d8, specular: 0xffffff, shininess: 80 });
    [-GW, GW].forEach(function (zz) { var pg = new THREE.Mesh(new THREE.CylinderGeometry(.0042, .0042, .03, 12), pegM); pg.position.set(0, .005, zz); pg.name = 'goal_dowel'; g.add(pg);
      var cr = new THREE.Mesh(new THREE.CylinderGeometry(.0085, .0085, .0014, 16), pegM); cr.position.set(0, .0007, zz); cr.name = 'goal_dowel_collar'; g.add(cr); });
    g.scale.x = dir; up.scale.x = dir;
    net.add(g); net.userData.funnel = g;
    if (net.userData.up) disposeGroup(net.userData.up);
    var body = ensureBody(net); body.add(up); net.userData.up = up;
    var mesh = net.userData.mesh; if (mesh) mesh.visible = false;   // old solid mesh box would cover the funnel
  }
  function ensureBody(net) {
    var b = net.userData.body; if (b) return b;
    b = new THREE.Group(); b.name = 'net_body'; net.add(b); net.userData.body = b;
    net.children.slice().forEach(function (o) { if (o === b || o === net.userData.funnel) return;
      if (o.name === 'post_l' || o.name === 'post_r' || o.name === 'crossbar' || (o.isGroup && !o.name && o.children.length && o.children[0].geometry && o.children[0].geometry.type === 'CylinderGeometry')) b.add(o); });
    return b;
  }
  // posts / crossbar / light follow the live net size; the net group itself is never scaled (so nothing distorts the funnel or slot)
  function fitFrame(view) {
    var q = geo(), pk = (root.BH_NET && root.BH_NET.post) || 1;
    (view.nets || []).forEach(function (n) {
      n.scale.set(1, 1, 1);
      var kids = n.children.concat(n.userData.body ? n.userData.body.children : []);
      kids.forEach(function (o) {
        if (o.name === 'post_l' || o.name === 'post_r') { o.scale.set(pk, q.hh / .045, pk); o.position.set(0, q.hh / 2, o.name === 'post_r' ? q.GW : -q.GW); }
        else if (o.name === 'crossbar') { if (!n.userData.gw0) n.userData.gw0 = (o.geometry && o.geometry.parameters && o.geometry.parameters.height / 2) || q.GW; o.scale.set(pk, q.GW / n.userData.gw0, pk); o.position.set(0, q.hh, 0); }
        else if (o.isGroup && o.userData && o.position && !o.name && n.userData.light && o.children.length && o.children[0].geometry && o.children[0].geometry.type === 'CylinderGeometry') { var dd = n.position.x > L / 2 ? 1 : -1; o.position.y = q.hh + .004; o.position.x = .05 * dd * .6; }
      });
    });
  }
  function syncNet(view) {
    if (!view || !view.nets || !view.nets.length) return;
    var k = geoKey() + '|' + ((root.BH_NET && root.BH_NET.post) || 1);
    if (view._netKey !== k || view.nets[0].scale.y !== 1 || view.nets[0].scale.z !== 1) {
      view._netKey = k;
      view.nets.forEach(function (n) { var dir = n.position && n.position.x > L / 2 ? 1 : -1; if (!qoff('funnel')) addFunnel(n, dir); });
      fitFrame(view); punchIceHoles(view, true); updateWells();
    }
    if (view._phoneSlot && view._phoneSlot.visible) view._phoneSlot.visible = false;   // the black block
  }

  function punchIceHoles(view, redo) {
    if (!view || !view.G || (view._iceHoles && !redo)) return;
    var ice = null;
    view.G.traverse(function (o) {
      if (ice || !o.isMesh || !o.geometry || !o.geometry.parameters) return;
      var p = o.geometry.parameters;
      if (o.material && o.material.map && o.material.alphaTest > 0 && Math.abs((p.width || 0) - L) < .01 && Math.abs((p.height || 0) - 1) < .01) ice = o;
    });
    if (!ice || !ice.material || !ice.material.map || !ice.material.map.image) return;
    var cv = ice.material.map.image, c = cv.getContext('2d'); if (!c) return;
    if (!view._iceOrig) { var oc = document.createElement('canvas'); oc.width = cv.width; oc.height = cv.height; oc.getContext('2d').drawImage(cv, 0, 0); view._iceOrig = oc; } else { c.save(); c.globalCompositeOperation = 'copy'; c.drawImage(view._iceOrig, 0, 0); c.restore(); }
    var GW = geo().GW;
    var CW = cv.width, CH = cv.height;
    var P = function (x, y) { return [y / L * CW, x * CH]; };
    c.save();
    c.globalCompositeOperation = 'destination-out';
    [GY, L - GY].forEach(function (gy, k) {
      var dir = k ? 1 : -1, y0 = k ? gy : gy - BOX.ND, y1 = k ? gy + BOX.ND : gy;
      var a = P(.5 - GW - .006, y0), b = P(.5 + GW + .006, y1);
      var x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]);
      c.fillStyle = '#000'; c.fillRect(x, y, w, h);
    });
    c.restore();
    ice.material.map.needsUpdate = true;
    view._iceHoles = 1;
  }

  var WU = { w0: { value: new THREE.Vector4() }, w1: { value: new THREE.Vector4() } };   // x0,x1,z0,z1 of each table well (live uniforms)
  function updateWells() {
    var q = geo(), eps = .01;
    WU.w0.value.set(GY - q.ND - eps, GY + eps, .5 - q.GW - eps, .5 + q.GW + eps);
    WU.w1.value.set(L - GY - eps, L - GY + q.ND + eps, .5 - q.GW - eps, .5 + q.GW + eps);
  }
  function punchTableWells(view) {
    if (!view) return;
    updateWells();
    var chunk =
      'varying vec3 vWellPos;\nuniform vec4 uW0;\nuniform vec4 uW1;\n' +
      'bool bhInWell(vec3 p) {\n' +
      '  if (p.y > 0.008) return false;\n' +
      '  if (p.x > uW0.x && p.x < uW0.y && p.z > uW0.z && p.z < uW0.w) return true;\n' +
      '  if (p.x > uW1.x && p.x < uW1.y && p.z > uW1.z && p.z < uW1.w) return true;\n' +
      '  return false;\n}\n';
    function punch(o) {
      var mat = o.material; if (!mat || mat.userData.wellPunch) return;
      mat.userData.wellPunch = 1;
      var prev = mat.onBeforeCompile;
      mat.onBeforeCompile = function (shader) {
        if (prev) prev(shader);
        shader.uniforms.uW0 = WU.w0; shader.uniforms.uW1 = WU.w1;
        shader.vertexShader = 'varying vec3 vWellPos;\n' + shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          '#include <worldpos_vertex>\n#ifdef USE_ENVMAP\n#else\n#endif\n vWellPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
        );
        // worldpos_vertex may already exist; also inject after project_vertex as a fallback
        if (shader.vertexShader.indexOf('vWellPos =') < 0) {
          shader.vertexShader = shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n vWellPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
          );
        }
        shader.fragmentShader = chunk + shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\n if (bhInWell(vWellPos)) discard;'
        );
      };
      mat.needsUpdate = true;
    }
    if (view.arena) view.arena.traverse(function (o) {
      if (o.isMesh && /table_top|cabinet|table/i.test(o.name)) punch(o);
    });
    (view.proc || []).forEach(function (o) { if (o && o.isMesh) punch(o); });
    view._tableHoles = 1;
  }

  function rotateServeSlot(view) {
    var g = view && view._slotBox; if (!g) return;
    // 978 built the well long along the rink (goal-to-goal). Real bubble-hockey
    // (and the painted ice texture) run the slot across the rink, along the red line.
    if (!g.userData.rot90) { g.rotation.y = Math.PI / 2; g.userData.rot90 = 1; }
  }

  function pinGoalieRoot(view) {
    if (qoff('gkpin') || !view || !view.pl) return;
    var ready = view.poses && view.poses.G_ready, cx = 0, cz = 0, has = false;
    if (ready && ready.COG && ready.COG.length > 6) { cx = ready.COG[4] || 0; cz = ready.COG[6] || 0; has = true; }
    for (var i = 0; i < 12; i++) {
      var k = view.pl[i] && view.pl[i].userData.sk; if (!k || !k.gk || k.pegged) continue;
      var g = k.gk, b = g.b || {}, lab = g.lab || g.cur || '';
      // Pad-down / low-block is the reported swim; pin every pose so Root/COG never leave the track.
      var cog = b.COG, rootB = b.Root;
      if (cog) {
        if (!g.cogBind) g.cogBind = cog.position.clone();
        var rx = has ? cx : g.cogBind.x, rz = has ? cz : g.cogBind.z;
        cog.position.x = rx; cog.position.z = rz;
        cog.updateMatrixWorld(true);
      }
      if (rootB) {
        if (!g.rootBind) g.rootBind = rootB.position.clone();
        rootB.position.x = g.rootBind.x; rootB.position.z = g.rootBind.z;
        rootB.updateMatrixWorld(true);
      }
    }
  }

  // v0.9.99: the net is a box on two dowels: sim state np[gs] = [dx, dy, lift, pitch, roll, yaw, off] (sim units / radians) moves everything above the ice
  function applyBody(view, st) {
    if (!view || !view.nets) return; var np = st && st.np;
    view.nets.forEach(function (n, gs) { var b = n.userData.body; if (!b) return; var a = np && np[gs];
      if (!a) { b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); return; }
      b.position.set(a[1], a[2], a[0]); b.rotation.set(a[4], a[5], -a[3]); b.userData.off = a[6];
      if (n.userData.knock && n.userData.knock.k === 'netoff') n.userData.knock = null; });
  }
  function hook(R) {
    if (!R || R.__v0979) return; R.__v0979 = 1;
    var proto = R.prototype;
    var oBuild = proto.build;
    proto.build = function () {
      var r = oBuild.call(this);
      install(this);
      return r;
    };
    var oGk = proto.gkPose;
    proto.gkPose = function (st, dt) {
      var out = oGk ? oGk.call(this, st, dt) : undefined;
      pinGoalieRoot(this);
      return out;
    };
    var oPlace9 = proto.place;
    proto.place = function (st) {
      var r = oPlace9 ? oPlace9.apply(this, arguments) : undefined; applyBody(this, st); return r;
    };
    var oRen = proto.render;
    proto.render = function (st, dt, opt) {
      if (!this._v0979Init && this.G) { this._v0979Init = 1; install(this); }
      syncNet(this);
      return oRen.call(this, st, dt, opt);
    };
  }
  function install(view) {
    if (!view) return;
    rotateServeSlot(view);
    if (!qoff('funnel') && view.nets) {
      view.nets.forEach(function (n, side) {
        var dir = n.position && n.position.x > L / 2 ? 1 : -1;
        if (!n.userData.funnel) addFunnel(n, dir);
      });
      punchIceHoles(view);
      punchTableWells(view);
      syncNet(view);
      if (!view._wellPoll) {
        view._wellPoll = 1;
        var n = 0, self = view;
        var t = setInterval(function () {
          n++; punchTableWells(self);
          if (self.arena || n > 80) clearInterval(t);
        }, 100);
      }
    }
  }

  hook(R3);
  if (root.BHT && root.BHT.R3) { hook(root.BHT.R3.constructor); install(root.BHT.R3); }
  root.BH_V0979 = { hook: hook, install: install, BOX: BOX };
  root.BH_NET = root.BH_NET || { post: 1 }; root.BH_NET.sync = syncNet; root.BH_NET.geo = geo;
})(window);
