/* Bubble Hockey v0.9.155 — Net rig: visible goal funnel + pegs + knock-off-the-pegs body (loads AFTER view3d.js)
   ----------------------------------------------------------------------------------------------------------------
   WHY: the v0.9.150 consolidation dropped the old v0.9.99 "net body" layer, so the sim's net-off state (Bubble.NETP.b[gs] -> st.np) never reached the
   view: 'NET OFF' fired but the GLB net never left the table, and the funnel the puck rattles down was never drawn (only a black 'phone_net_wells' box
   poking 2 cm above the ice). This module restores them for the GLB net, with no new lights and 3 small meshes per goal:
     * goal_funnel  (static, stays on the table) : 4-face steel hopper from the ice rim down to the slot + dark chute UNDER the slot + metal slot lip   (~30 tris)
     * goal_pegs    (static, stays on the table) : 2 front + 2 rear steel pegs with collar rings, ONE merged mesh                                        (~200 tris)
     * net_body     (moves)                      : the whole GLB group (red frame + wicker netting). np[gs] = [dx, dy, lift, pitch, roll, yaw, off] from the
                                                  sim moves it, so a NET OFF visibly slides / tilts / tumbles off the pegs and settles beside the goal, then
                                                  the faceoff reset hops it back onto the pegs (NETP.reset).
   The ice plane gets a hole (canvas destination-out) over each net box and the table-top/cabinet meshes discard fragments inside the wells, so the funnel is
   visible from above. ?funnel=0 disables the funnel+holes; ?netrig=0 disables this whole module. Geometry is read live from the sim (Bubble.GW / NETS.h / BOX).
*/
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, T = root.THREE;
  if (!B || !R3 || !T || !R3.prototype) return;
  var Q = String((root.location && root.location.search) || '');
  var qoff = function (n) { return new RegExp('[?&]' + n + '=0(?:&|$)').test(Q); };
  if (qoff('netrig')) return;
  var L = B.L || 2, GY = B.GY || .128;
  var BOX0 = { ND: .07, depth: .051, slot: 1.5 * (B.PR0 || .0176) * 2, slotPast: .035, NH: .101 };

  function geo() {
    var BX = B.BOX || BOX0, N = B.NETS || {};
    return { GW: B.GW || .077, hh: (N.h || BX.NH || .101), ND: BX.ND || .07, D: BX.depth || .051, S: BX.slot || BOX0.slot, sp: BX.slotPast || .035 };
  }
  function geoKey() { var q = geo(); return [q.GW, q.hh, q.ND, q.D, q.S, q.sp].map(function (v) { return Math.round(v * 1e5); }).join('|'); }
  function disposeGroup(g) { g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); if (g.parent) g.parent.remove(g); }
  function trap(ax0, ay0, az0, ax1, ay1, az1, bx1, by1, bz1, bx0, by0, bz0) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([ax0, ay0, az0, ax1, ay1, az1, bx1, by1, bz1, ax0, ay0, az0, bx1, by1, bz1, bx0, by0, bz0]), 3));
    g.computeVertexNormals();
    return g;
  }
  var _mats = null;
  function mats() {
    if (_mats) return _mats;
    _mats = {
      hopper: new T.MeshPhongMaterial({ color: 0x9aa3ad, specular: 0x444444, shininess: 24, side: T.DoubleSide }),
      dark: new T.MeshPhongMaterial({ color: 0x0b0d10, specular: 0x111111, shininess: 8, side: T.DoubleSide }),
      metal: new T.MeshPhongMaterial({ color: 0xc4ccd4, specular: 0xffffff, shininess: 80 })
    };
    return _mats;
  }

  // Merge simple indexed/non-indexed geos into one non-indexed BufferGeometry (positions + normals)
  function merge(geos) {
    var parts = geos.map(function (g) { return g.index ? g.toNonIndexed() : g; }), n = 0, i;
    for (i = 0; i < parts.length; i++) n += parts[i].attributes.position.count;
    var pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), off = 0;
    for (i = 0; i < parts.length; i++) { pos.set(parts[i].attributes.position.array, off); nrm.set(parts[i].attributes.normal.array, off); off += parts[i].attributes.position.array.length; geos[i].dispose(); if (parts[i] !== geos[i]) parts[i].dispose(); }
    var o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(pos, 3)); o.setAttribute('normal', new T.BufferAttribute(nrm, 3)); return o;
  }

  function addFunnel(net, dir) {
    var q = geo(), GW = q.GW, ND = q.ND, D = q.D, S = q.S, sp = q.sp, M = mats();
    if (net.userData.funnel) disposeGroup(net.userData.funnel);
    if (net.userData.pegs) disposeGroup(net.userData.pegs);
    var g = new T.Group(); g.name = 'goal_funnel';
    var hx = S / 2, x0 = sp - S / 2, x1 = sp + S / 2, z0 = -hx, z1 = hx;
    // four steep hopper faces: rim at y=0 (ice) down to the slot at y=-D   (local +X = into the net; group scale.x = dir flips it for the far goal)
    var fg = merge([
      trap(0, 0, -GW, 0, 0, GW, x0, -D, z1, x0, -D, z0),
      trap(ND, 0, GW, ND, 0, -GW, x1, -D, z0, x1, -D, z1),
      trap(0, 0, GW, ND, 0, GW, x1, -D, z1, x0, -D, z1),
      trap(ND, 0, -GW, 0, 0, -GW, x0, -D, z0, x1, -D, z0)
    ]);
    var hop = new T.Mesh(fg, M.hopper); hop.name = 'goal_hopper'; g.add(hop);
    // dark chute strictly below the slot (the puck drops out of sight)
    var chute = new T.Mesh(new T.BoxGeometry(S * 1.05, .04, S * 1.05), M.dark); chute.position.set(sp, -D - .02, 0); chute.name = 'goal_chute'; g.add(chute);
    // thin metal lip around the slot (merged into one mesh)
    var lip = .0022, lh = .0016, lg = [], bx;
    [[x0 - lip / 2, 0, lip, S + lip * 2], [x1 + lip / 2, 0, lip, S + lip * 2], [sp, z1 + lip / 2, S + lip * 2, lip], [sp, z0 - lip / 2, S + lip * 2, lip]].forEach(function (c) {
      bx = new T.BoxGeometry(c[2], lh, c[3]); bx.translate(c[0], -D + lh / 2, c[1]); lg.push(bx);
    });
    var lipM = new T.Mesh(merge(lg), M.metal); lipM.name = 'goal_slot_lip'; g.add(lipM);
    g.scale.x = dir; net.add(g); net.userData.funnel = g;
    // pegs: 2 front (under the posts) + 2 rear (under the back corners), ONE merged mesh; they stay on the ice when the net is knocked off
    var pg = new T.Group(); pg.name = 'goal_pegs'; var pgs = [], pr = .0036, ph = .018, cr = .0078, ch = .0016;
    [[0, -GW], [0, GW]].forEach(function (p) {   // v0.9.159: only the two front pegs (under the posts); rear pegs removed from view
      var c = new T.CylinderGeometry(pr, pr, ph, 10); c.translate(p[0], ph / 2 - .004, p[1]); pgs.push(c);
      var r = new T.CylinderGeometry(cr, cr, ch, 14); r.translate(p[0], ch / 2, p[1]); pgs.push(r);
    });
    var pm = new T.Mesh(merge(pgs), M.metal); pm.name = 'goal_dowel'; pg.add(pm);
    /* v0.9.165: the v0.9.134 thinning scaled this MERGED mesh (both pegs, origin at the goal centre) to ~0.26 in x/z, which also
       pulled the pegs inward to ~0.26 x GW. Bake the thinning into each peg's own radius instead and keep the mesh scale at 1,
       so the pegs stay under the front bottom corners of the net (+-GW). The 134 pass is told to leave this mesh alone. */
    pm.userData.bh165Baked = 1;
    (function () { var k = .55 * .85 * .55, pos = pm.geometry.getAttribute('position'), cs = [[0, -GW], [0, GW]];
      for (var i = 0; i < pos.count; i++) { var x = pos.getX(i), z = pos.getZ(i), c = Math.abs(z - cs[0][1]) < Math.abs(z - cs[1][1]) ? cs[0] : cs[1];
        pos.setX(i, c[0] + (x - c[0]) * k); pos.setZ(i, c[1] + (z - c[1]) * k); }
      pos.needsUpdate = true; })();
    pg.scale.x = dir; net.add(pg); net.userData.pegs = pg;
  }

  // The GLB group (frame + netting) goes inside net_body; everything the sim moves lives there
  function ensureBody(net) {
    var b = net.userData.body;
    if (!b) { b = new T.Group(); b.name = 'net_body'; net.add(b); net.userData.body = b; }
    net.children.slice().forEach(function (o) { if (o === b || o === net.userData.funnel || o === net.userData.pegs) return; b.add(o); });
    return b;
  }

  function punchIceHoles(view, redo) {
    if (!view || !view.G || (view._iceHoles153 && !redo)) return;
    var ice = null;
    view.G.traverse(function (o) {
      if (ice || !o.isMesh || !o.geometry || !o.geometry.parameters) return;
      var p = o.geometry.parameters;
      if (o.material && o.material.map && o.material.alphaTest > 0 && Math.abs((p.width || 0) - L) < .01 && Math.abs((p.height || 0) - 1) < .01) ice = o;
    });
    if (!ice || !ice.material.map.image) return;
    var cv = ice.material.map.image, c = cv.getContext && cv.getContext('2d'); if (!c) return;
    if (!view._iceOrig153) { var oc = document.createElement('canvas'); oc.width = cv.width; oc.height = cv.height; oc.getContext('2d').drawImage(cv, 0, 0); view._iceOrig153 = oc; }
    else { c.save(); c.globalCompositeOperation = 'copy'; c.drawImage(view._iceOrig153, 0, 0); c.restore(); }
    var q = geo(), CW = cv.width, CH = cv.height, P = function (x, y) { return [y / L * CW, x * CH]; };
    c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
    [GY, L - GY].forEach(function (gy, k) {
      var y0 = k ? gy : gy - q.ND, y1 = k ? gy + q.ND : gy, a = P(.5 - q.GW - .004, y0), b = P(.5 + q.GW + .004, y1);
      c.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    });
    c.restore(); ice.material.map.needsUpdate = true; view._iceHoles153 = 1; view._ice153 = ice;
  }

  var WU = { w0: { value: new T.Vector4() }, w1: { value: new T.Vector4() } };
  function updateWells() {
    var q = geo(), eps = .004;
    WU.w0.value.set(GY - q.ND - eps, GY + eps, .5 - q.GW - eps, .5 + q.GW + eps);
    WU.w1.value.set(L - GY - eps, L - GY + q.ND + eps, .5 - q.GW - eps, .5 + q.GW + eps);
  }
  function punchTableWells(view) {
    if (!view) return; updateWells();
    var chunk = 'varying vec3 vWellPos;\nuniform vec4 uW0;\nuniform vec4 uW1;\nbool bhInWell(vec3 p) {\n  if (p.y > 0.008) return false;\n' +
      '  if (p.x > uW0.x && p.x < uW0.y && p.z > uW0.z && p.z < uW0.w) return true;\n  if (p.x > uW1.x && p.x < uW1.y && p.z > uW1.z && p.z < uW1.w) return true;\n  return false;\n}\n';
    function punch(o) {
      var mat = o.material; if (!mat || mat.userData.wellPunch153) return; mat.userData.wellPunch153 = 1;
      var prev = mat.onBeforeCompile;
      mat.onBeforeCompile = function (shader) {
        if (prev) prev(shader);
        shader.uniforms.uW0 = WU.w0; shader.uniforms.uW1 = WU.w1;
        shader.vertexShader = 'varying vec3 vWellPos;\n' + shader.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWellPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        if (shader.vertexShader.indexOf('vWellPos =') < 0) shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWellPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = chunk + shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (bhInWell(vWellPos)) discard;');
      };
      mat.needsUpdate = true;
    }
    if (view.arena) { view.arena.traverse(function (o) { if (o.isMesh && /table_top|cabinet|table|rink_surface/i.test(o.name)) punch(o); }); view._arenaPunched153 = 1; }
    (view.proc || []).forEach(function (o) { if (o && o.isMesh) punch(o); });
    view._tableHoles153 = 1;
  }

  function sync(view) {
    if (!view || !view.nets || !view.nets.length || !view.G) return;
    var k = geoKey();
    view.nets.forEach(function (n) { if (!n.userData.body || n.children.some(function (o) { return o !== n.userData.body && o !== n.userData.funnel && o !== n.userData.pegs; })) ensureBody(n); });
    if (view._netKey153 !== k) {
      view._netKey153 = k;
      if (!qoff('funnel')) { view.nets.forEach(function (n) { addFunnel(n, n.position && n.position.x > L / 2 ? 1 : -1); }); punchIceHoles(view, true); punchTableWells(view); }
    }
    if (view.arena && !view._arenaPunched153 && !qoff('funnel')) punchTableWells(view);   // the arena GLB streams in after the first frames
    view.nets.forEach(function (n) { if (n.userData.body && n.userData.body.children.length) { n.userData.noStretch = true; if (n.scale.y !== 1) n.scale.y = 1; } });   // the GLB is built to the exact net height; never stretch the funnel/pegs
    if (view._phoneSlot && view._phoneSlot.visible) view._phoneSlot.visible = false;   // the old black block
  }

  // sim net body np[gs] = [dx, dy, lift, pitch, roll, yaw, off]  (sim units / radians) -> moves everything above the ice
  function applyBody(view, st) {
    if (!view || !view.nets) return; var np = st && st.np;
    view.nets.forEach(function (n, gs) {
      var b = n.userData.body; if (!b) return; var a = np && np[gs];
      if (!a) { b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); b.userData.off = 0; return; }
      b.position.set(a[1], a[2], a[0]); b.rotation.set(a[4], a[5], -a[3]); b.userData.off = a[6];
    });
  }
  // the old whole-group 'netoff' tip would drag the funnel + pegs along: the body now does that, so drop it
  function cancelOldKnock(view) {
    (view.nets || []).forEach(function (n) {
      var q = n.userData.knock; if (!q || q.k !== 'netoff' || !n.userData.body) return;
      n.userData.knock = null; if (n.userData.p0) n.position.copy(n.userData.p0); n.rotation.set(0, 0, 0);
    });
  }

  var P = R3.prototype;
  if (!P.__netrig153) {
    P.__netrig153 = 1;
    var oPlace = P.place, oRip = P.ripFx, oRen = P.render;
    P.place = function (st) { var r = oPlace ? oPlace.apply(this, arguments) : undefined; try { applyBody(this, st); } catch (e) { } return r; };
    if (oRip) P.ripFx = function () { var r = oRip.apply(this, arguments); try { cancelOldKnock(this); } catch (e) { } return r; };
    P.render = function () { try { sync(this); } catch (e) { try { console.warn('[netrig]', e); } catch (e2) { } } return oRen.apply(this, arguments); };
  }
  B.NetRig = { geo: geo, sync: sync, punchIceHoles: punchIceHoles, version: '0.9.153' };
})(window);
