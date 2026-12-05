/* v0.9.90: fix phone thumb-drag (v0.9.86 rotlock CSS made #score a full-height
   overlay with height:100%!important winning over height:auto), hide the lifted
   holographic rim, paint a team-colour gradient on the board top edge (red at
   the red end, blue at the blue end), and keep rink-board ads off/neutral.
   ?holo=1 restores the old lifted strip. ?sponsors=1 turns ads back on. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D;
  var ADS_ON = /[?&]sponsors=1(?:&|$)/.test(location.search || '');
  var HOLO_BACK = /[?&]holo=1(?:&|$)/.test(location.search || '');
  var L = (B && B.L) || 2;
  var NEW_H = 0.04954;
  var CAP_H = 0.0055;
  var COL_RED = 0xff5a6e, COL_BLUE = 0x3aa8ff;

  function css() {
    if (document.getElementById('ztp990css')) return;
    var s = document.createElement('style');
    s.id = 'ztp990css';
    s.textContent =
      'body.ztp-rotlock #rot #score{' +
        'inset:auto 0 auto 0!important;top:6px!important;bottom:auto!important;' +
        'height:auto!important;max-height:3.2em!important;width:100%!important;' +
        'pointer-events:none!important}' +
      'body.ztp-rotlock #rot #tip{' +
        'inset:auto 0 8px 0!important;top:auto!important;bottom:8px!important;' +
        'height:auto!important;max-height:4em!important;pointer-events:none!important}' +
      'body.ztp-rotlock #rot #big,' +
      'body.ztp-rotlock #rot #fx,' +
      'body.ztp-rotlock #rot #stage,' +
      'body.ztp-rotlock #rot #wrap,' +
      'body.ztp-rotlock #rot #pad{pointer-events:none!important}';
    (document.head || document.documentElement).appendChild(s);
  }
  css();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', css);

  function hideHolo(view) {
    if (HOLO_BACK || !view) return;
    if (view._holo && view._holo.g) view._holo.g.visible = false;
    if (view.G) view.G.traverse(function (o) {
      if (o && o.name === 'HoloStrip') o.visible = false;
    });
  }

  function hideAds(R) {
    if (ADS_ON || !R) return;
    var ads = R.ads || [];
    ads.forEach(function (m) {
      if (!m) return;
      m.visible = false;
      if (m.parent) m.parent.remove(m);
    });
    R.ads = [];
  }

  function ringShape() {
    function rr(w, h, r, x, y) {
      var s = new THREE.Shape();
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
    }
    var pad = 0, th = 0.011;
    var o = rr(L + 2 * (pad + th), 1 + 2 * (pad + th), 0.14 + pad + th, -pad - th, -pad - th);
    var hole = rr(L + 2 * pad, 1 + 2 * pad, 0.12 + pad, -pad, -pad);
    o.holes.push(hole);
    return o;
  }

  function capMat() {
    var uniforms = {
      uRed: { value: new THREE.Color(COL_RED) },
      uBlue: { value: new THREE.Color(COL_BLUE) },
      uLen: { value: L }
    };
    var mat = new THREE.ShaderMaterial({
      uniforms: uniforms,
      side: THREE.DoubleSide,
      lights: false,
      vertexShader: [
        'varying float vAlong;',
        'varying vec3 vN;',
        'void main(){',
        '  vAlong = position.x;',
        '  vN = normalize(normalMatrix * normal);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uRed, uBlue; uniform float uLen;',
        'varying float vAlong; varying vec3 vN;',
        'void main(){',
        '  float t = clamp(vAlong / max(uLen, 0.001), 0.0, 1.0);',
        '  t = smoothstep(0.12, 0.88, t);',
        '  vec3 col = mix(uRed, uBlue, t);',
        '  float lit = 0.55 + 0.45 * abs(vN.y);',
        '  gl_FragColor = vec4(col * lit + col * 0.22, 1.0);',
        '}'
      ].join('\n')
    });
    return mat;
  }

  function addBoardTop(view) {
    if (!view || !view.G || !root.THREE || view._topCap990) return;
    view._topCap990 = 1;
    try {
      var geo = new THREE.ExtrudeGeometry(ringShape(), { depth: CAP_H, bevelEnabled: false, curveSegments: 16 });
      geo.rotateX(-Math.PI / 2);
      var m = new THREE.Mesh(geo, capMat());
      m.position.y = NEW_H;
      m.name = 'BoardTopColors';
      m.renderOrder = 4;
      view.G.add(m);
      view._topCap = m;
    } catch (err) {
      view._topCap990 = 0;
    }
  }

  function hookAds(R) {
    if (!R || !R.prototype || R.prototype._ztp990ads || ADS_ON) return;
    R.prototype._ztp990ads = true;
    var oAds = R.prototype.buildAds;
    R.prototype.buildAds = function () {
      if (oAds) oAds.call(this);
      hideAds(this);
    };
  }

  function hookRender(R) {
    if (!R || !R.prototype || R.prototype._ztp990ren) return;
    R.prototype._ztp990ren = true;
    var oRender = R.prototype.render;
    R.prototype.render = function (st, dt, opt) {
      var out = oRender ? oRender.apply(this, arguments) : undefined;
      try {
        hideHolo(this);
        addBoardTop(this);
        if (!ADS_ON) hideAds(this);
      } catch (err) {}
      return out;
    };
  }

  if (R3) { hookRender(R3); hookAds(R3); }
  if (root.BHT && root.BHT.R3 && root.BHT.R3.constructor) {
    hookRender(root.BHT.R3.constructor);
    hookAds(root.BHT.R3.constructor);
  }
  root.ZTP990 = { css: css, hideHolo: hideHolo, hideAds: hideAds, addBoardTop: addBoardTop };
})(window);
