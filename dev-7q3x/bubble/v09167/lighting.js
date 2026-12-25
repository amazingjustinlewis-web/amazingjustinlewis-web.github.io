/* Bubble Hockey v0.9.155 — Lighting, Follow-Spot & Collapsible Dev Tuning Drawer
   ------------------------------------------------------------------------------
   Root fixes baked in:
     1. Separate localStorage presets: bh_v09158_dev_pad (phone) and bh_v09158_dev_tv (TV).
     2. Phone defaults: spotlight ON, ambient 0.80, cone 29 deg, feather 1.00, intensity 1.10,
        lag 0.00 (true zero-delay, slider min 0), shadow 512, goalie reaction 2.60x.
        TV defaults: ambient 0.10, cone 20 deg, feather 0.60, intensity 1.70, lag 0.25, shadow 1024.
     3. v0.9.154: the v0.9.150 directional key floor (>= .22 on top of .80 phone ambient) double-lit the rink and washed out the follow-spot.
        The floor now only exists during goal / pause / menu transitions (eased in and out) and is small, so live play is spot + hemisphere only,
        exactly like b16. Phone defaults went back to b16: ambient .63, cone 15 deg.
     3. Post-goal / menu spotlight dimming glitch FIXED at the root:
        - Keeps a balanced directional key floor (never zeroes every non-hemisphere light).
        - Clamps spotlight target to valid on-ice bounds; during goals (st.pg), faceoff pauses,
          menus, or whenever the puck is hidden / dropped into the hopper, anchors target smoothly
          to the goal mouth or center ice so the rink NEVER collapses into flat dark hemisphere light.
*/
(function (root) {
  'use strict';
  var D = root.document, T = root.THREE;
  var CFG = root.BH150 || {};
  var Q = String(root.location ? root.location.search : '');
  var isPad = !!CFG.isPad;
  var SPOT159 = qn159();
  var STORE_KEY = CFG.storageKey || (isPad ? 'bh_v09158_dev_pad' : 'bh_v09158_dev_tv');
  var DEF = Object.assign({}, CFG.defaults || (isPad ? {
    on: true, amb: 0.80, ang: 29, pen: 1.00, inten: 1.10, dist: 5.0, lag: 0.00, shq: 512, gkr: 2.60, gkc: 1.00, gks: 1.00
  } : {
    on: false, amb: 0.10, ang: 20, pen: 0.60, inten: 1.70, dist: 5.0, lag: 0.25, shq: 1024, gkr: 1.00, gkc: 1.00, gks: 1.00
  }));

  function qn159() { var m = /[?&]spot159=(-?[\d.]+)/.exec(Q); var v = m ? parseFloat(m[1]) : NaN; return isNaN(v) ? 0.91 : v; }
  function qn(k, d) {
    var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q);
    if (!m) return d;
    var v = parseFloat(m[1]);
    return isNaN(v) ? d : v;
  }

  function loadState() {
    var s = Object.assign({}, DEF);
    try {
      var raw = root.localStorage && root.localStorage.getItem(STORE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        for (var k in DEF) {
          if (parsed[k] !== undefined && parsed[k] !== null) s[k] = parsed[k];
        }
      }
    } catch (e) {}
    // Query-string overrides always win
    if (/[?&]spot=(0|1)/.test(Q)) s.on = /[?&]spot=1/.test(Q);
    s.amb = qn('amb', s.amb);
    s.ang = qn('spotang', s.ang);
    s.pen = qn('spotpen', s.pen);
    s.inten = qn('spoti', s.inten);
    s.dist = qn('spotd', s.dist);
    s.lag = Math.max(0, qn('spotlag', s.lag));
    s.shq = qn('shq', s.shq);
    s.gkr = qn('gkr', s.gkr);
    s.gkc = qn('gkc', s.gkc);
    s.gks = qn('gks', s.gks);
    return s;
  }

  var S = loadState();
  function saveState() {
    try {
      if (root.localStorage) root.localStorage.setItem(STORE_KEY, JSON.stringify(S));
    } catch (e) {}
  }

  // Goalie multipliers (gkr = reaction speed, gkc = reach, gks = lateral slide speed)
  var GK0 = null;
  function applyGoalieTuning() {
    var B = root.Bubble;
    if (!B || !B.GK) return;
    if (!GK0) {
      GK0 = {
        react: B.GK.react,
        lat: B.GK.lat,
        pinch: B.GK.pinch,
        latSpd: B.GK.latSpd,
        latSpdT: B.GK.latSpdT ? B.GK.latSpdT.slice() : null
      };
    }
    if (GK0.react > 0) B.GK.react = GK0.react / Math.max(0.2, S.gkr);
    B.GK.lat = Math.max(0.3, Math.min(1.5, GK0.lat * S.gkc));
    B.GK.pinch = Math.max(0.3, Math.min(1.5, GK0.pinch * S.gkc));
    if (GK0.latSpd > 0) B.GK.latSpd = GK0.latSpd * S.gks;
    if (GK0.latSpdT && B.GK.latSpdT) {
      for (var i = 0; i < GK0.latSpdT.length; i++) B.GK.latSpdT[i] = GK0.latSpdT[i] * S.gks;
    }
  }

  // Lighting & Follow-Spot state
  var spot = null;
  var shOn = false;
  var markTimer = 0;
  var tmpTarget = T ? new T.Vector3() : null;
  var curTarget = T ? new T.Vector3(1, 0, 0.5) : null;
  var targetInit = false;
  var _dirMix = 0;               // 0 = live play (no key floor), 1 = transition (post-goal / pause / menu)
  var TRANS_FLOOR = 0.06;        // v0.9.154: was .16 - the post-goal pause artificially brightened the ice; now a faint floor only (menu / faceoff transitions never go black: hemisphere ambient is .70)

  var metrics = { fps: 0, ms: 0, calls: 0, tris: 0, _n: 0, _t0: 0, _last: 0 };

  function allMaterials(scene, fn) {
    scene.traverse(function (o) {
      var m = o.material;
      if (!m) return;
      if (Array.isArray(m)) {
        for (var i = 0; i < m.length; i++) if (m[i] && !m[i].isShaderMaterial) fn(m[i]);
      } else if (!m.isShaderMaterial) {
        fn(m);
      }
    });
  }

  function markShadowFlags(v) {
    if (!v || !v.scene || !T) return;
    try {
      // Only active visible player models + puck cast shadows (keeps shadow pass cheap!)
      for (var i = 0; i < (v.pl ? v.pl.length : 0); i++) {
        var pl = v.pl[i];
        if (!pl) continue;
        var sk = pl.userData && pl.userData.sk;
        var hasModel = !!(sk && sk.m && sk.m.visible && !sk.pegged);
        pl.traverse(function (o) {
          if (!o.isMesh) return;
          if (hasModel) {
            o.castShadow = !!o.isSkinnedMesh;
          } else {
            o.castShadow = (o !== pl.userData.ring && o !== pl.userData._b14sh);
          }
        });
      }
      if (v.puck) v.puck.castShadow = true;
      if (!v._iceMesh150) {
        var best = null, bb = new T.Box3(), sz = new T.Vector3();
        v.scene.traverse(function (o) {
          if (best || !o.isMesh || !o.material || !o.material.map || o.material.isShaderMaterial) return;
          bb.setFromObject(o); bb.getSize(sz);
          if (sz.x > 1.7 && sz.x < 2.4 && sz.y < 0.02 && sz.z > 0.8) best = o;
        });
        v._iceMesh150 = best;
      }
      if (v._iceMesh150) v._iceMesh150.receiveShadow = true;
    } catch (e) {}
  }

  function syncShadows(v) {
    if (!v || !v.gl || !T) return;
    var want = !!(S.on && S.shq > 0);
    var g = v.gl;
    if (spot) {
      if (want) {
        var sz = S.shq | 0;
        if (!spot.castShadow || spot.shadow.mapSize.x !== sz) {
          if (spot.shadow.map) { spot.shadow.map.dispose(); spot.shadow.map = null; }
          spot.shadow.mapSize.set(sz, sz);
        }
        spot.castShadow = true;
        spot.shadow.bias = -0.0004;
        spot.shadow.normalBias = 0.002;
        spot.shadow.radius = 2;
        spot.shadow.camera.near = 0.4;
        spot.shadow.camera.far = Math.max(3, S.dist + 1);
      } else {
        spot.castShadow = false;
      }
    }
    if (want !== shOn) {
      shOn = want;
      g.shadowMap.enabled = want;
      if (want) {
        g.shadowMap.type = T.PCFSoftShadowMap;
        markShadowFlags(v);
      }
      allMaterials(v.scene, function (m) { m.needsUpdate = true; });
    } else if (want && (markTimer -= 1) <= 0) {
      markTimer = 90;
      markShadowFlags(v);
    }
  }

  function ensureSpot(v) {
    if (!T || !v || !v.scene) return null;
    if (spot && spot.parent === v.scene) return spot;
    var B = root.Bubble;
    var cx = (B && B.L ? B.L * 0.5 : 1.0);
    spot = new T.SpotLight(0xfff2e0, S.inten, S.dist, S.ang * Math.PI / 180, S.pen, 1.15);
    spot.name = 'bh150_followspot';
    spot.position.set(cx, 2.25, 0.5);
    spot.target.position.set(cx, 0, 0.5);
    spot.visible = false;
    v.scene.add(spot);
    v.scene.add(spot.target);
    curTarget.set(cx, 0, 0.5);
    targetInit = true;
    return spot;
  }

  // Compute a rock-solid on-ice target for the spotlight so it NEVER dips into the hopper or goes dark
  function computeSpotTarget(v, st) {
    var B = root.Bubble;
    var L = (B && B.L) || 2.0;
    var GY = (B && B.GY) || 0.128;
    var cx = L * 0.5, cz = 0.5;
    var extraDeg = 0;

    var inMenu = !!(B && B.MENU141 && B.MENU141.state === 'menu');
    var inGoal = !!(st && st.pg);
    var inPause = !!(st && (st.pz > 0 || st.gone));
    var puckVis = !!(v.puck && v.puck.visible);

    if (inMenu) {
      tmpTarget.set(cx, 0, cz);
      extraDeg = 8;
    } else if (inGoal && st && st.p) {
      // Anchor to the scored end's goal mouth on the ice surface (never down in the hopper!)
      var goalEndX = st.p[1] < cx ? (GY + 0.08) : (L - GY - 0.08);
      tmpTarget.set(goalEndX, 0, 0.5);
      extraDeg = 6;
    } else if (puckVis && !inPause) {
      v.puck.getWorldPosition(tmpTarget);
      // Guard against NaN or off-ice / hopper coordinates
      if (!isFinite(tmpTarget.x) || !isFinite(tmpTarget.z) || tmpTarget.y < -0.02) {
        tmpTarget.set(cx, 0, cz);
      } else {
        tmpTarget.x = Math.max(0.12, Math.min(L - 0.12, tmpTarget.x));
        tmpTarget.y = 0;
        tmpTarget.z = Math.max(0.06, Math.min(0.94, tmpTarget.z));
      }
    } else {
      // Faceoff / whistle reset: hold evenly over center ice
      tmpTarget.set(cx, 0, cz);
      extraDeg = 6;
    }
    return extraDeg;
  }

  function update(v, st, dt) {
    if (!v || !v.scene || !T) return;
    if (S.on) {
      ensureSpot(v);
      spot.visible = true;
      var extraDeg = computeSpotTarget(v, st);
      var targetAngle = Math.max(0.05, Math.min(1.25, (S.ang + extraDeg) * Math.PI / 180));
      spot.intensity = S.inten * (isPad ? SPOT159 : 1);   // v0.9.159: phone spotlight ~9% lower (applied after saved Dev settings)
      spot.distance = S.dist;
      spot.angle = targetAngle;
      spot.penumbra = S.pen;

      // Lag 0 = locked immediately to target during live play; gentle ease during goal/menu transitions
      var inTransition = !!(st && (st.pg || st.pz > 0)) || !!(root.Bubble && root.Bubble.MENU141 && root.Bubble.MENU141.state === 'menu');
      var effLag = inTransition ? Math.max(S.lag, 0.18) : S.lag;
      if (!targetInit || effLag <= 0) {
        curTarget.copy(tmpTarget);
        targetInit = true;
      } else {
        var k = 1 - Math.exp(-(dt > 0 ? dt : 0.016) / Math.max(0.005, effLag));
        curTarget.lerp(tmpTarget, k);
      }
      spot.target.position.copy(curTarget);
      spot.target.updateMatrixWorld();

      // Balanced scene light floor: NEVER zero out directional key completely so rink never collapses flat/dark
      // v0.9.154: key floor ONLY during transitions (goal pause / faceoff pause / menu), eased in/out; live play = b16 spot + hemisphere only
      var needFloor = inTransition || !!(st && st.gone) || !(v.puck && v.puck.visible);
      _dirMix += ((needFloor ? 1 : 0) - _dirMix) * Math.min(1, (dt > 0 ? dt : 0.016) * (needFloor ? 4 : 2.2));
      if (_dirMix < 0.004) _dirMix = 0;
      var dirFloor = TRANS_FLOOR * _dirMix;
      v.scene.traverse(function (L) {
        if (!L.isLight || L === spot) return;
        if (!L._bh150Saved) { L._bh150Saved = 1; L._bh150Orig = L.intensity; }
        if (L.isHemisphereLight) {
          L.intensity = S.amb;
        } else if (L.isDirectionalLight) {
          L.intensity = Math.min(L._bh150Orig, dirFloor);   // 0 in live play
        } else {
          L.intensity = 0;
        }
      });
      v._bh150SpotOn = true;
    } else if (v._bh150SpotOn) {
      v._bh150SpotOn = false;
      if (spot) spot.visible = false;
      v.scene.traverse(function (L) {
        if (L.isLight && L._bh150Saved) {
          L.intensity = L._bh150Orig;
          L._bh150Saved = 0;
        }
      });
    }
    syncShadows(v);
  }

  function recordFrame(gl) {
    var now = performance.now();
    if (gl && gl.info && gl.info.render) {
      metrics.calls = gl.info.render.calls;
      metrics.tris = gl.info.render.triangles;
    }
    if (metrics._last) {
      metrics._n++;
      if (now - metrics._t0 >= 500) {
        metrics.fps = metrics._n * 1000 / (now - metrics._t0);
        metrics.ms = (now - metrics._t0) / metrics._n;
        metrics._n = 0;
        metrics._t0 = now;
      }
    } else {
      metrics._t0 = now;
    }
    metrics._last = now;
  }

  // Collapsible Dev Tuning Drawer (?devlight=1 opens immediately; "Dev" chip toggles)
  var drawerBuilt = false;
  function buildDrawer() {
    if (drawerBuilt || !D || !D.body) return;
    drawerBuilt = true;

    var stEl = D.createElement('style');
    stEl.textContent =
      '#bh150devChip{position:fixed;right:10px;bottom:10px;z-index:2147483640;padding:5px 10px;border-radius:999px;background:rgba(12,18,32,.86);color:#f2d27a;border:1px solid rgba(242,210,122,.45);font:700 11px/1 system-ui,sans-serif;cursor:pointer;letter-spacing:.04em}' +
      '#bh150dev{position:fixed;right:10px;bottom:42px;z-index:2147483641;width:274px;max-height:78vh;overflow:auto;padding:10px 12px;border-radius:12px;background:rgba(10,15,28,.94);color:#e8eef8;border:1px solid rgba(242,210,122,.35);font:12px/1.35 system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.55);display:none}' +
      '#bh150dev.open{display:block}' +
      '#bh150dev .hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-weight:700;color:#f2d27a}' +
      '#bh150dev .met{font:600 11px/1.3 ui-monospace,monospace;color:#9ed4ff;background:rgba(255,255,255,.06);padding:5px 7px;border-radius:6px;margin-bottom:8px}' +
      '#bh150dev .row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:5px 0}' +
      '#bh150dev label{flex:1;color:#cbd5e1;font-size:11px}' +
      '#bh150dev input[type=range]{width:118px;accent-color:#f2c230}' +
      '#bh150dev .val{width:40px;text-align:right;font:600 11px ui-monospace,monospace;color:#fff}' +
      '#bh150dev .btns{display:flex;gap:6px;margin-top:8px}' +
      '#bh150dev button{flex:1;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:#fff;font:600 11px system-ui,sans-serif;cursor:pointer}';
    D.head.appendChild(stEl);

    var chip = D.createElement('button');
    chip.id = 'bh150devChip';
    chip.type = 'button';
    chip.textContent = 'Dev';
    D.body.appendChild(chip);

    var panel = D.createElement('div');
    panel.id = 'bh150dev';
    if (/[?&]devlight=1/.test(Q)) panel.className = 'open';
    panel.innerHTML =
      '<div class="hd"><span>v' + ((root.BH150 && BH150.version) || '0.9.167') + ' Dev Tuning (' + (isPad ? 'Phone' : 'TV') + ')</span><span id="bh150close" style="cursor:pointer;padding:0 4px">✕</span></div>' +
      '<div class="met" id="bh150met">-- FPS | -- ms | -- calls | -- tris</div>' +
      '<div class="btns" style="margin-top:6px"><button type="button" id="bh159metrics">Copy Metrics</button></div>' +
      '<div class="row"><label>Follow Spotlight</label><input type="checkbox" id="bh150_on"></div>' +
      '<div id="bh150sliders"></div>' +
      '<div class="row"><label>Shadow Map</label><select id="bh150_shq" style="background:#182238;color:#fff;border:1px solid #334155;border-radius:5px;padding:2px 6px;font-size:11px"><option value="0">Off</option><option value="512">512</option><option value="1024">1024</option><option value="2048">2048</option></select></div>' +
      '<div class="btns"><button type="button" id="bh150copy">Copy Preset</button><button type="button" id="bh150reset">Reset</button></div>' +
      '<textarea id="bh159mtxt" readonly style="display:none;width:100%;height:120px;margin-top:6px;font:10px monospace;background:#0b1220;color:#cfe">' + '</textarea>';
    D.body.appendChild(panel);

    chip.onclick = function () { panel.classList.toggle('open'); };
    panel.querySelector('#bh150close').onclick = function () { panel.classList.remove('open'); };

    var cbOn = panel.querySelector('#bh150_on');
    var selShq = panel.querySelector('#bh150_shq');
    var slWrap = panel.querySelector('#bh150sliders');

    var specs = [
      { k: 'amb', label: 'Ambient', min: 0.05, max: 1.5, step: 0.01, fmt: function (v) { return v.toFixed(2); } },
      { k: 'ang', label: 'Cone Angle', min: 8, max: 55, step: 1, fmt: function (v) { return Math.round(v) + '°'; } },
      { k: 'pen', label: 'Feather', min: 0, max: 1, step: 0.05, fmt: function (v) { return v.toFixed(2); } },
      { k: 'inten', label: 'Intensity', min: 0.2, max: 3.5, step: 0.05, fmt: function (v) { return v.toFixed(2); } },
      { k: 'lag', label: 'Follow Lag (s)', min: 0, max: 0.6, step: 0.01, fmt: function (v) { return v.toFixed(2); } },
      { k: 'gkr', label: 'Goalie React', min: 0.5, max: 4.0, step: 0.05, fmt: function (v) { return v.toFixed(2) + '×'; } },
      { k: 'gkc', label: 'Goalie Reach', min: 0.5, max: 1.5, step: 0.05, fmt: function (v) { return v.toFixed(2) + '×'; } },
      { k: 'gks', label: 'Goalie Slide', min: 0.5, max: 2.0, step: 0.05, fmt: function (v) { return v.toFixed(2) + '×'; } }
    ];

    var inputs = {};
    specs.forEach(function (sp) {
      var row = D.createElement('div');
      row.className = 'row';
      row.innerHTML = '<label>' + sp.label + '</label><input type="range" min="' + sp.min + '" max="' + sp.max + '" step="' + sp.step + '"><span class="val"></span>';
      var inp = row.querySelector('input');
      var val = row.querySelector('.val');
      inp.oninput = function () {
        S[sp.k] = parseFloat(inp.value);
        val.textContent = sp.fmt(S[sp.k]);
        applyGoalieTuning();
        saveState();
      };
      inputs[sp.k] = { inp: inp, val: val, sp: sp };
      slWrap.appendChild(row);
    });

    function syncUI() {
      cbOn.checked = !!S.on;
      selShq.value = String(S.shq | 0);
      specs.forEach(function (sp) {
        inputs[sp.k].inp.value = String(S[sp.k]);
        inputs[sp.k].val.textContent = sp.fmt(S[sp.k]);
      });
    }

    cbOn.onchange = function () { S.on = cbOn.checked; saveState(); };
    selShq.onchange = function () { S.shq = parseInt(selShq.value, 10) || 0; saveState(); };
    panel.querySelector('#bh150reset').onclick = function () {
      Object.assign(S, DEF);
      applyGoalieTuning();
      saveState();
      syncUI();
    };
    panel.querySelector('#bh150copy').onclick = function () {
      var qs = '?spot=' + (S.on ? 1 : 0) + '&amb=' + S.amb.toFixed(2) + '&spotang=' + Math.round(S.ang) +
        '&spotpen=' + S.pen.toFixed(2) + '&spoti=' + S.inten.toFixed(2) + '&spotlag=' + S.lag.toFixed(2) +
        '&shq=' + (S.shq | 0) + '&gkr=' + S.gkr.toFixed(2) + '&gkc=' + S.gkc.toFixed(2) + '&gks=' + S.gks.toFixed(2);
      var txt = JSON.stringify(S) + '\n' + qs;
      if (root.navigator && root.navigator.clipboard) root.navigator.clipboard.writeText(txt).catch(function () {});
      var btn = panel.querySelector('#bh150copy');
      btn.textContent = 'Copied!';
      setTimeout(function () { btn.textContent = 'Copy Preset'; }, 1200);
    };

    (function () {   // v0.9.159 Copy Metrics
      var mb = panel.querySelector('#bh159metrics'); if (!mb) return;
      mb.onclick = function () {
        var txt = ''; try { txt = root.BH159 && BH159.report ? BH159.report() : 'metrics not available'; } catch (e) { txt = 'metrics error: ' + e; }
        var ta = panel.querySelector('#bh159mtxt'), done = function (ok) { mb.textContent = ok ? 'Copied!' : 'Select + copy below'; setTimeout(function () { mb.textContent = 'Copy Metrics'; }, 1800); };
        var fallback = function () { if (ta) { ta.style.display = 'block'; ta.value = txt; ta.focus(); ta.select(); try { done(D.execCommand('copy')); } catch (e) { done(false); } } };
        try { if (root.navigator && navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { done(true); }, fallback); else fallback(); } catch (e) { fallback(); }
        root.__bh159LastMetrics = txt;
      };
      ['pointerdown', 'touchstart', 'mousedown'].forEach(function (ev) { mb.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    })();
    syncUI();
    var metEl = panel.querySelector('#bh150met');
    setInterval(function () {
      if (!panel.classList.contains('open')) return;
      metEl.textContent = Math.round(metrics.fps) + ' FPS | ' + metrics.ms.toFixed(1) + ' ms | ' +
        metrics.calls + ' calls | ' + metrics.tris.toLocaleString() + ' tris';
    }, 350);
  }

  root.Bubble = root.Bubble || {};
  root.Bubble.Lighting = {
    state: S,
    defaults: DEF,
    storageKey: STORE_KEY,
    metrics: metrics,
    update: update,
    recordFrame: recordFrame,
    applyGoalieTuning: applyGoalieTuning,
    buildDrawer: buildDrawer,
    get spot() { return spot; }
  };

  applyGoalieTuning();
  if (D && D.body) buildDrawer();
  else if (D) D.addEventListener('DOMContentLoaded', function () { applyGoalieTuning(); buildDrawer(); });
})(window);
