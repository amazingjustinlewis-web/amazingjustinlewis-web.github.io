/* Bubble Hockey v0.9.155 - Sponsor ads as ONE UV-mapped texture strip on the inner rink-board geometry.
   Replaces the floating BoardAd992 ad planes (v0.9.92, 12 separate planes = 12 draw calls, corners left bare) with a single ribbon that follows the
   rounded inner board face all the way around the rink, including the curved corners. 1 draw call, sits just in front of the board face (no z-fighting),
   above the board-base LED strip so the LED glow still feathers up the boards under the ads.
   The strip texture is one offscreen 2D canvas: every existing ad panel (its own canvas art, unchanged look) is drawn at the arc-length position
   that matches where that panel used to hang, so dynamic sponsor lists / art stay exactly as before. Panel art is re-checked cheaply (a few times a second)
   and the strip is repainted only when a panel texture changes.
   Visibility (same as before, plus the sponsors flags): shown by default on TV, phone and practice; ?sponsors=0 or ?ads=0 hides it; ?sponsors=1 forces it on.
   ?boardstrip=0 restores the old floating planes. */
(function (root) {
  'use strict';
  var B = root.Bubble, T = root.THREE; if (!B || !T) return;
  var Q = String((root.location && root.location.search) || '');
  if (/[?&]boardstrip=0(?:&|$)/.test(Q)) return;
  var S0 = /[?&]sponsors=0(?:&|$)/.test(Q), S1 = /[?&]sponsors=1(?:&|$)/.test(Q), A0 = /[?&]ads=0(?:&|$)/.test(Q);
  var SHOW = S1 || !(S0 || A0);
  var L = B.L || 2, W = 1, RAD = 0.12, M = 0.026, INSET = 0.0012;
  var FACE = 0.001;                     /* v0.9.164: strip sits 0.001 in front of the board inner face (ice edge, straight sides 0, corner radius .12). Was on the LED ring inset (0.0248), ~0.025 toward the ice. */
  var Y0 = 0.0092, Y1 = 0.0452;                 /* above the LED strip (top .0075), below the coloured board-top cap (.0495) */
  var TW = 4096, TH = 128;
  var LOG = B.BOARDADS154 = { show: SHOW, built: 0, paints: 0, panels: 0, hiddenPlanes: 0 };

  /* rounded-rectangle loop, counter-clockwise seen from above, in (rink-x across, rink-y along). Same loop as the LED ring. */
  function loop(inset) {
    /* v0.9.164: parallel offset of the board inner face: straight sides at FACE, corner radius .12 - FACE (corner centre stays at .12).
       ?adsface=0 restores the v0.9.163 LED-ring loop. */
    if (!/[?&]adsface=0(?:&|$)/.test(Q)) {
      var mf = FACE, rf = RAD - FACE, pf = [], nf = 24;
      var csf = [[W - RAD, RAD, -90], [W - RAD, L - RAD, 0], [RAD, L - RAD, 90], [RAD, RAD, 180]];
      csf.forEach(function (c) { for (var j = 0; j <= nf; j++) { var af = (c[2] + 90 * j / nf) * Math.PI / 180; pf.push([c[0] + rf * Math.cos(af), c[1] + rf * Math.sin(af)]); } });
      pf.push(pf[0].slice());
      var sf = [0]; for (var q = 1; q < pf.length; q++) sf.push(sf[q - 1] + Math.hypot(pf[q][0] - pf[q - 1][0], pf[q][1] - pf[q - 1][1]));
      LOG.face = mf;
      return { pts: pf, s: sf, total: sf[sf.length - 1] };
    }
    var m = M - inset, r = RAD + inset, pts = [], n = 24;
    var x0 = m, x1 = W - m, y0 = m, y1 = L - m;
    var cs = [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]];
    cs.forEach(function (c) { for (var i = 0; i <= n; i++) { var a = (c[2] + 90 * i / n) * Math.PI / 180; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } });
    pts.push(pts[0].slice());
    var s = [0]; for (var i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts: pts, s: s, total: s[s.length - 1] };
  }
  function arcOf(P, x, y) {   /* arc length of the loop point closest to (x, y) */
    var best = 1e9, bs = 0;
    for (var i = 1; i < P.pts.length; i++) {
      var a = P.pts[i - 1], b = P.pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-12;
      var u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
      var d = Math.hypot(a[0] + u * dx - x, a[1] + u * dy - y);
      if (d < best) { best = d; bs = P.s[i - 1] + u * Math.sqrt(l2); }
    }
    return bs;
  }
  function ribbon(P) {
    var pos = [], uv = [], idx = [], N = P.pts.length;
    for (var i = 0; i < N; i++) {
      var p = P.pts[i], u = P.s[i] / P.total;
      /* rink (x,y) -> local (X = y, Z = x) */
      pos.push(p[1], Y0, p[0]); uv.push(u, 0);
      pos.push(p[1], Y1, p[0]); uv.push(u, 1);
      if (i < N - 1) { var a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  function panelList(v) {
    var out = [], seen = [];
    function add(m) { if (m && seen.indexOf(m) < 0) { seen.push(m); out.push(m); } }
    (v._ads992 || []).forEach(add);
    (v.ads || []).forEach(add);
    if (v.G) v.G.traverse(function (o) { if (o && o.isMesh && o.name !== 'BoardAdsStrip154' && (o.name === 'BoardAd992' || (o.userData && o.userData.ztpPlace))) add(o); });
    return out;
  }
  function hidePlanes(v) {
    var n = 0;
    panelList(v).forEach(function (m) { if (m.visible || m.parent) n++; m.visible = false; if (m.parent) m.parent.remove(m); });
    if (n) LOG.hiddenPlanes += n;
  }
  function sig(v, list) {
    return list.map(function (m) { var t = m.material && m.material.map; var im = t && t.image; return (m.userData.adKind || m.userData.ztpSlot || '') + ':' + (t ? t.uuid : '') + ':' + (im ? (im.width + 'x' + im.height) : ''); }).join('|');
  }
  function paint(v, P, list) {
    var S = v._strip154, cv = S.cv, x = S.ctx;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = '#e9edf1'; x.fillRect(0, 0, TW, TH);   /* plain white board between the panels */
    x.fillStyle = 'rgba(20,40,70,0.10)'; x.fillRect(0, TH - 6, TW, 6);
    var pxPer = TW / P.total, drawn = 0;
    list.forEach(function (m) {
      var t = m.material && m.material.map, im = t && t.image; if (!im || !im.width) return;
      var wp = m.geometry && m.geometry.parameters && m.geometry.parameters.width || 0.3;
      var rx = m.position.z, ry = m.position.x;           /* local (X=y, Z=x) -> rink (x, y) */
      var sc = arcOf(P, rx, ry), cx = sc * pxPer, w = wp * pxPer * 0.98, h = TH * 0.90, y0 = TH * 0.04;
      try {
        x.save();
        x.beginPath(); x.rect(cx - w / 2, y0, w, h); x.clip();
        x.drawImage(im, cx - w / 2, y0, w, h);
        x.restore();
        x.strokeStyle = 'rgba(10,16,28,0.55)'; x.lineWidth = 3; x.strokeRect(cx - w / 2, y0, w, h);
        drawn++;
      } catch (e) { }
    });
    S.tex.needsUpdate = true; LOG.paints++; LOG.panels = drawn;
  }
  function build(v) {
    if (!v || !v.G || v._strip154) return;
    var P = loop(INSET);
    var cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
    var tex = new T.CanvasTexture(cv); tex.anisotropy = 4; tex.wrapS = T.RepeatWrapping;
    if ('colorSpace' in tex && T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    var geo = ribbon(P);
    /* the loop is counter-clockwise from above; pick the side whose normal faces the ice */
    geo.computeVertexNormals();
    var nrm = geo.getAttribute('normal'), mid = Math.floor(nrm.count / 2), inward = true;
    var mat = new T.MeshBasicMaterial({ map: tex, side: T.FrontSide, fog: false });
    var mesh = new T.Mesh(geo, mat); mesh.name = 'BoardAdsStrip154'; mesh.renderOrder = 3;
    v.G.add(mesh);
    v._strip154 = { mesh: mesh, cv: cv, ctx: cv.getContext('2d'), tex: tex, P: P, sig: null, last: 0, flipChecked: 0 };
    LOG.built++;
  }
  function faceCheck(v) {   /* make sure the textured front faces the ice; flip winding once if not */
    var S = v._strip154; if (!S || S.flipChecked) return;
    var geo = S.mesh.geometry, nrm = geo.getAttribute('normal'), pos = geo.getAttribute('position');
    var i = 0, bestZ = 1e9;   /* a vertex on the near long board (small rink x = small local Z) */
    for (var k = 0; k < pos.count; k++) { if (pos.getZ(k) < bestZ) { bestZ = pos.getZ(k); i = k; } }
    S.flipChecked = 1;
    if (nrm.getZ(i) < 0) {   /* normal points away from the ice: reverse the winding so the FRONT face looks at the ice (BackSide would mirror the text) */
      var ix = geo.getIndex(), arr = ix.array;
      for (var k = 0; k < arr.length; k += 3) { var t = arr[k + 1]; arr[k + 1] = arr[k + 2]; arr[k + 2] = t; }
      ix.needsUpdate = true; geo.computeVertexNormals();
    }
    S.mesh.material.side = T.FrontSide;
    LOG.side = 'front';
  }
  function tick(v) {
    if (!v || !v.G) return;
    build(v);
    var S = v._strip154; if (!S) return;
    faceCheck(v);
    if (!SHOW) { S.mesh.visible = false; hidePlanes(v); return; }
    /* v0.9.154: never show an unpainted strip (practice builds no ad panels by default -> the blank canvas would draw a dark band) */
    S.mesh.visible = LOG.paints > 0;
    var list = panelList(v);
    var now = performance.now();
    if (now - S.last > 300) {
      S.last = now;
      var sg = sig(v, list);
      if (sg !== S.sig && list.length) { S.sig = sg; paint(v, S.P, list); }
    }
    hidePlanes(v);
  }
  (function () {   /* wrap render so the floating planes never get a visible frame */
    var R = root.Bubble3D; if (!R || !R.prototype || R.prototype._adsStrip154) return; R.prototype._adsStrip154 = 1;
    var oR = R.prototype.render;
    R.prototype.render = function () { try { if (this._strip154) hidePlanes(this); } catch (e) { } /* v0.9.164: also hide BEFORE drawing, so planes re-added after the last frame (ui.js ensureAds) never get a drawn frame at real frame rates */
    var out = oR ? oR.apply(this, arguments) : undefined; try { if (this._strip154) hidePlanes(this); } catch (e) { } return out; };
  })();
  var n = 0, iv = setInterval(function () {
    var vs = []; if (B._r3) vs.push(B._r3);
    if (root.BHT && root.BHT.R3 && vs.indexOf(root.BHT.R3) < 0) vs.push(root.BHT.R3);
    if (root.BHP && root.BHP.R3 && vs.indexOf(root.BHP.R3) < 0) vs.push(root.BHP.R3);
    vs.forEach(function (v) { try { tick(v); } catch (e) { if (!LOG.err) { LOG.err = String(e); try { console.error('[v09155 boardads]', e); } catch (e2) { } } } });
    if (!vs.length && ++n > 600) clearInterval(iv);
  }, 120);
})(window);
