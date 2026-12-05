/* v0.9.98 Goalie Practice Room (copy of practice_v0997.js): 1/2-frame blend, high-catch pose, real awareness/memory/react/latSpd/holdDur, collider min 0.1.
   v0.9.97 Goalie Practice Room (copy of practice_v0996.js): goalie possession dials, rapid fire (pucks stay in play), live-sized net sync. Sim side is practice_core_v0997.js. */
(function (root) {
  'use strict';
  var B = root.Bubble, P = root.PRAC, R3c = root.Bubble3D, THREE = root.THREE, Q = location.search || '';
  if (!B || !P || !R3c || !THREE) return;
  var $ = function (i) { return document.getElementById(i); }, L = B.L || 2, GY = B.GY, S = P.S, sim = new B.Sim(), V = new root.BubbleView(), cv = $('cv'), R3 = null;
  P.init(sim);
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function L3(x, y, h) { return new THREE.Vector3(y, h || 0, x); }
  function Pw(v, x, y, h) { return v.G.localToWorld(L3(x, y, h)); }
  function size() { V.fit(innerWidth, innerHeight, innerHeight * .1, true, innerHeight * .08); } addEventListener('resize', size); size();
  var AIR = B.AIR995, CYL = B.CYL995, GK994 = root.BH994, MODES = ['straight', '34L', '34R', 'medium', 'wide', 'top', 'cine'], MN = { straight: 'Straight-on', '34L': '3/4 L', '34R': '3/4 R', medium: 'Medium', wide: 'Wide', top: '3/4 top-down', cine: 'Cinematic' };
  var RC = ['34L', 'straight', 'cine'], RCN = { '34L': '3/4', straight: 'straight-on', cine: 'cinematic' };   // replay camera cycle
  var RS = { spd: .25, ci: 0, active: false };
  var tcam = 0, rfT = 0, xp = [];

  /* ---------------- camera ---------------- */
  function camTarget(mode, t, st) {
    var gx = .5, gy = GY, p = st && st.p ? st.p : [.5, GY + .3], az = 0, dist = .75, h = .13, look = [.5 + (p[0] - .5) * .25, GY + .02 + (p[1] - GY) * .12, .04], fov = 42;
    if (mode === 'straight') { az = 0; dist = .78; h = .13; }
    else if (mode === '34L') { az = -38; dist = .8; h = .15; }
    else if (mode === '34R') { az = 38; dist = .8; h = .15; }
    else if (mode === 'medium') { az = 0; dist = .5; h = .1; fov = 40; look = [.5 + (p[0] - .5) * .2, GY + .05, .035]; }
    else if (mode === 'wide') { az = 0; dist = 1.55; h = .55; fov = 46; look = [.5, GY + .3, 0]; }
    else if (mode === 'top') { az = 24; dist = .62; h = .78; fov = 44; look = [.5, GY + .14, .0]; }
    else if (mode === 'cine') { az = Math.sin(t * .3) * 58; dist = .72 + .14 * Math.sin(t * .17); h = .12 + .07 * Math.sin(t * .23 + 1); fov = 38; }
    var a = az * Math.PI / 180;
    return { pos: [gx + Math.sin(a) * dist, gy + Math.cos(a) * dist, h], look: look, fov: fov };
  }
  function applyCam(view, mode, st, dt) {
    var cam = view.persp, c = camTarget(mode, tcam, st), wp = Pw(view, c.pos[0], c.pos[1], c.pos[2]), wl = Pw(view, c.look[0], c.look[1], c.look[2]);
    if (!view._pc || view._pcm !== mode && false) view._pc = { p: wp.clone(), l: wl.clone(), f: c.fov };
    var k = 1 - Math.exp(-(dt || .016) * 4), K = view._pc; K.p.lerp(wp, k); K.l.lerp(wl, k * 1.4); K.f += (c.fov - K.f) * k;
    cam.position.copy(K.p); cam.up.set(0, 1, 0); cam.lookAt(K.l); cam.fov = K.f; cam.aspect = innerWidth / innerHeight; cam.near = .02; cam.far = 40; cam.updateProjectionMatrix(); return cam;
  }

  /* ---------------- R3 hooks ---------------- */
  var P3 = R3c.prototype, oTop = P3.setTop, oShot = P3.shot, oPlace = P3.place, oGoal = P3.goal, oRen = P3.render;
  P3.setTop = function (st, dt) { oTop.apply(this, arguments); tcam += dt || 0; return applyCam(this, S.cam, st, dt); };
  P3.shot = function (kind, fr, Rp, dt, cut) { if (Rp && Rp.prac) { tcam += 0; return applyCam(this, RC[RS.ci], fr, dt); } return oShot.apply(this, arguments); };
  P3.goal = function (team) { var nl = this.nets && this.nets[team] && this.nets[team].userData.light; if (nl) { nl.t = 1.2; nl.rep = false; } };
  var prev = null, pvel = null, imp = null, spawnK = 1;
  P3.place = function (st) {
    var r = oPlace.apply(this, arguments), g = P.gi, i;
    for (i = 0; i < this.pl.length; i++) if (this.pl[i]) this.pl[i].visible = (i === g);
    var pk = this.puck, dt = this._dt || .016, rate = this.rep && this.rep.cur ? this.rep.cur[2] : 1;
    if (pk && st && st.p) {
      var v = prev ? [(st.p[0] - prev[0]) / Math.max(1e-4, dt * rate), (st.p[1] - prev[1]) / Math.max(1e-4, dt * rate)] : null, sp = v ? Math.hypot(v[0], v[1]) : 0;
      if (v && pvel) { var ps = Math.hypot(pvel[0], pvel[1]), dv = [v[0] - pvel[0], v[1] - pvel[1]], dm = Math.hypot(dv[0], dv[1]);
        if (ps > .3 && dm > ps * .45 && st.z < .03 && !(imp && imp.t < .06)) imp = { t: 0, n: [dv[0] / dm, dv[1] / dm], a: Math.min(.5, .2 + dm * .06) }; }
      prev = st.p.slice(); pvel = v;
      var sx = 1, sy = 1, sz = 1;
      if (imp) { imp.t += dt * rate; var sq = 5 / 60, jg = 9 / 60, a = imp.a, f;
        if (imp.t < sq) f = Math.sin(imp.t / sq * Math.PI / 2); else if (imp.t < sq + jg) { var u = (imp.t - sq) / jg; f = Math.cos(u * Math.PI * 4) * (1 - u); } else { imp = null; f = 0; }
        if (imp) { var nx = imp.n[0], ny = imp.n[1]; sx = 1 - a * f * ny * ny; sz = 1 - a * f * nx * nx; sy = 1 + a * f * .35; } }
      pk.visible = P.ph !== 'idle' || RS.active;
      var sp0 = spawnK < 1 ? Math.max(.02, spawnK) : 1; pk.scale.set(sx * sp0, sy * sp0, sz * sp0);
    }
    if (root.BH_fixShadow) root.BH_fixShadow(this, st);
    return r;
  };
  /* ---------------- net / goalie live settings ---------------- */
  function applyNet() {
    var R = R3; if (!R || !R.nets) return;
    P.setNet(S.netH, S.netW, .6 - S.mesh * .58, S.coll);
    root.BH_NET = root.BH_NET || { post: 1 }; root.BH_NET.post = S.post; if (root.BH_NET.sync) root.BH_NET.sync(R);   // v0997_net.js rebuilds frame/back wall/funnel from the live sim size (no group scaling)
  }
  function applyGoalie() {
    var C = GK994 && GK994.cfg; if (C) { var fr = 24 / S.blend; C.rateIn = fr * 1.0; C.rateOut = fr * .34; C.fTau = Math.max(.3, S.fatReset / 3); C.ease = S.poseEase; }
    if (B.GK) { var F = 0, gk = R3 && R3.pl[P.gi] && R3.pl[P.gi].userData.sk && R3.pl[P.gi].userData.sk.gk; if (gk && gk.dbg994) F = cl(gk.dbg994[4] || 0, 0, 1);
      B.GK.latSpd = (S.latSpd || P.gkBase) * (1 - S.maxSlow / 100 * F); B.GK.shotReact = (S.reactMs || 0) / 1000; B.GK.poseDelay = S.poseDelay; B.GK.dropDelay = S.dropDelay; if (B.GM) B.GM.blockH = S.blockH; B.GK.poseEase = S.poseEase; B.GK.aware = S.awareness || 'precise'; B.GK.memory = S.memory; P.fatigue = F; }
    var K = B.GKP; if (K) { K.gloveR = S.gloveR; K.feetR = S.feetR; K.maxSpd = S.capSpd; K.pull = S.pull; K.shake = S.shake; K.holdDur = S.holdDur; K.deflect = S.deflect; }
    if (B.NETP) B.NETP.stab = cl(S.stab, 0, 1);
    var M = B.GKM; if (M) { M.on = S.mom !== false; M.accelMs = S.accelMs; M.slide = S.slide; M.overshoot = S.overshoot; }
    root.BH_BLEND = S.blend; if (R3c && R3c.GM2 && R3c.GM2.fr) { R3c.GM2.fr[5] = Math.min(2, S.blend); R3c.GM2.fr[7] = Math.min(2, S.blend); }
    if (AIR) { AIR.k = S.air; AIR.x = Math.max(0, (S.air - 1) * 2); } if (CYL) CYL.on = !!S.cyl;
  }

  /* ---------------- UI ---------------- */
  var css = document.createElement('style'); css.textContent = [
    'body{margin:0;background:#0c1226;overflow:hidden;font-family:system-ui,Segoe UI,sans-serif;color:#fff}',
    '#ztpSetup,#bhLiveStats,#bhScore,#fthud,#bhReplayChip,.ztp-end{display:none!important}','.pz{position:fixed;z-index:20;font-size:12px;text-shadow:0 1px 2px #000}', '.pz label{display:block;opacity:.9;margin-bottom:2px;font-weight:600;letter-spacing:.3px}',
    '.pz input[type=range]{width:100%;height:26px;margin:0}', '.hs{left:36%;right:30%;top:12px}', '.hb{left:20%;right:20%;bottom:12px}',
    '.vs{width:44vh;height:46px;top:50%;transform-origin:center}', '.vl{left:34px;transform:translate(-50%,-50%) rotate(-90deg)}', '.vr{right:34px;left:auto;transform:translate(50%,-50%) rotate(-90deg)}',
    '.pb{background:rgba(10,16,34,.72);border:1px solid rgba(255,255,255,.28);color:#fff;border-radius:10px;padding:6px 10px;font:600 12px system-ui;cursor:pointer;touch-action:manipulation}', '.pb.on{background:#2f6fe0;border-color:#9cc2ff}',
    '#cams{left:66px;top:10px;display:flex;flex-wrap:wrap;gap:5px;max-width:330px}', '#gear{right:12px;top:10px;font-size:18px;padding:6px 12px}',
    '#set{right:64px;top:52px;width:260px;max-height:52vh;overflow-y:auto;background:rgba(8,12,28,.9);border:1px solid #6b86c9;border-radius:12px;padding:10px;display:none}', '#set select,#set input[type=text]{width:100%;box-sizing:border-box;background:#101a3a;color:#fff;border:1px solid #567;border-radius:6px;padding:4px;margin-bottom:6px}',
    '#set .row{display:flex;gap:5px;margin-bottom:6px}', '#set .row .pb{flex:1}', '#rep{right:64px;top:52px;width:260px;text-align:center}', '#rep .rbig{width:100%;font:800 20px system-ui;padding:12px;border-radius:22px;border:3px solid #fff;background:linear-gradient(180deg,#ff8fb8,#ff4f8b);box-shadow:0 6px 0 #b0285d,0 0 18px #ff4f8b88;cursor:pointer;color:#fff}',
    '#rep .rbig:active{transform:translateY(3px);box-shadow:0 3px 0 #b0285d}', '#rep .rbig[disabled]{filter:grayscale(.8);opacity:.5}', '#rep .sm{display:flex;gap:6px;margin-top:6px;align-items:center}',
    '#rn{left:calc(50% + 100px);bottom:80px;z-index:30}#rn button{font:800 15px system-ui;padding:12px 16px;border-radius:24px;border:3px solid #ffd27a;background:#7a4a00;color:#fff;cursor:pointer;box-shadow:0 2px 10px #000a;white-space:nowrap}#rn button.off{background:#c0392b;border-color:#fff;animation:rnp .7s infinite alternate}@keyframes rnp{to{transform:scale(1.08)}}', '#net{left:312px;top:96px;width:176px;max-height:min(272px,calc(100vh - 380px));overflow-y:auto;background:rgba(8,12,28,.7);border:1px solid #567;border-radius:10px;padding:8px}', '#shoot{left:50%;bottom:78px;transform:translateX(-50%);font:800 22px system-ui;padding:12px 34px;border-radius:30px;border:3px solid #fff;background:linear-gradient(180deg,#5fd18a,#1f9d57);box-shadow:0 5px 0 #0d6b38;color:#fff;cursor:pointer;touch-action:manipulation}',
    '#ro{left:66px;top:96px;width:236px;background:rgba(8,12,28,.72);border:1px solid #567;border-radius:10px;padding:8px;font:10px/1.3 ui-monospace,Consolas,monospace;white-space:pre}', '#spd{right:64px;bottom:62px;width:200px}', '#rf{left:50%;bottom:142px;transform:translateX(-50%);width:250px;background:rgba(8,12,28,.72);border:1px solid #567;border-radius:10px;padding:7px}', '#bRF.on{background:#d8344c;border-color:#ffb0b8}', '#out{left:50%;top:60px;transform:translateX(-50%);font:800 28px system-ui;opacity:0;transition:opacity .25s;pointer-events:none}',
    '@media (max-width:700px){#cams{left:56px;top:6px;max-width:250px}#cams .pb{padding:4px 7px;font-size:11px}#gear{right:8px;top:6px}.hs{left:56px;right:56px;top:84px}#ro{display:none}#set{right:50px;top:46px;width:210px;max-height:60vh}#rep{right:50px;top:auto;bottom:178px;width:150px}#rep .rbig{font-size:14px;padding:8px;border-width:2px}#net{left:50px;bottom:150px;width:128px;padding:5px}#net label{font-size:10px}#shoot{bottom:62px;font-size:18px;padding:8px 24px}#rf{bottom:112px;width:200px;padding:5px}#spd{right:50px;bottom:118px;width:150px}.hb{left:56px;right:56px;bottom:8px}.vs{width:40vh}.vl{left:26px}.vr{right:26px}}'
  ].join('\n'); document.head.appendChild(css);
  function html(id, cls, inner, style) { var d = document.createElement('div'); d.id = id; d.className = cls || ''; if (style) d.style.cssText = style; d.innerHTML = inner; document.body.appendChild(d); return d; }
  html('t', 'pz hs', '<label id="lT"></label><input id="sT" type="range" min="-1.4" max="1.4" step=".01" value="0">');
  html('b', 'pz hb', '<label id="lP"></label><input id="sP" type="range" min="0" max="1.5" step=".01" value="1">');
  html('l', 'pz vs vl', '<label id="lA"></label><input id="sA" type="range" min="-85" max="85" step="1" value="0">');
  html('r', 'pz vs vr', '<label id="lS" style="text-align:right"></label><input id="sS" type="range" min="0" max="1" step=".01" value="0">');
  html('cams', 'pz', MODES.map(function (m) { return '<button class="pb" data-cam="' + m + '">' + MN[m] + '</button>'; }).join(''));
  html('gear', 'pz pb', '\u2699');
  html('set', 'pz', '<label>Distance</label><select id="xD"><option value="close">a few feet in front</option><option value="mid">mid</option><option value="half">halfway</option><option value="red">red line</option></select>'
    + '<label>Goalie awareness</label><div class="row" id="xAw"><button class="pb" data-v="precise">precise</button><button class="pb" data-v="broad">broad</button><button class="pb" data-v="wide">wide</button></div>'
    + '<label>Pose blend (frames)</label><div class="row" id="xBl"><button class="pb" data-v="1">1</button><button class="pb" data-v="2">2</button><button class="pb" data-v="3">3</button><button class="pb" data-v="5">5</button><button class="pb" data-v="12">12</button></div>'
    + '<label>Fatigue full reset (s)</label><input id="xFr" type="text" value="5"><label>Max slowdown %</label><input id="xMs" type="text" value="50"><label>Memory window (s)</label><input id="xMm" type="text" value="0.33">'
    + '<label>Positional reaction delay (ms)</label><input id="xRd" type="text" value="0"><label>Max lateral speed</label><input id="xLs" type="text" value="1.38"><label>Hold duration (s)</label><input id="xHd" type="text" value="2.6">'
    + '<label style="color:#ffd27a">Pose reaction</label><label>Pose reaction delay (s)</label><input id="xPd" type="text" value="0.2"><label>Pose ease time (s)</label><input id="xPe" type="text" value="0.35"><label>Capture drop delay (s)</label><input id="xDd" type="text" value="0.05"><label>Block height (x net, low puck = block)</label><input id="xBh" type="text" value="0.5"><label>High-save glove deflect (0-1)</label><input id="xDf" type="text" value="0.6">'
    + '<label style="color:#ffd27a">Goalie momentum</label><div class="row"><button class="pb" id="xMom">momentum: on</button></div><label>Accel ramp (ms)</label><input id="xAc" type="text" value="150"><label>Slide drift</label><input id="xSl" type="text" value="1.0"><label>Overshoot</label><input id="xOv" type="text" value="0.22">'
    + '<label>Shot height (x net height)</label><input id="xH" type="text" value="0.45"><label>Lift / deflection (puckair)</label><input id="xAir" type="text" value="1.5"><label>Puck collider size x <i style="opacity:.6">(min 0.1)</i></label><input id="xCo" type="text" value="0.50">'
    + '<label style="color:#ffd27a">Goalie possession (v0.9.97)</label><label>Glove capture radius</label><input id="xGl" type="text" value="0.035"><label>Feet capture radius</label><input id="xFe" type="text" value="0.022">'
    + '<label>Max capture speed (feet zone)</label><input id="xCs" type="text" value="0.9"><label>Influence pull strength</label><input id="xPu" type="text" value="0.6"><label>Shake-loose intensity (checks / hacks)</label><input id="xSh" type="text" value="1.4">'
    + '<div class="row"><button class="pb" id="xCy">true-cylinder: off</button><button class="pb" id="xCh">3 s chain +10%: on</button></div><div class="row"><button class="pb" id="xAu">auto-fire: off</button></div>'
    + '<div style="opacity:.6;font-size:11px">stubs (UI only): per-surface bounce, peg jostle, reach/pad size</div>');
  html('rep', 'pz', '<button class="rbig" id="bR">Replay last 0</button><div class="sm"><button class="pb" id="bC">Clear</button><span id="rN" style="flex:1;text-align:right;opacity:.8"></span></div>', '');
  html('net', 'pz', '<label style="color:#8fc2ff">Net width <span id="nW"></span></label><input id="sNW" type="range" min=".06" max=".30" step=".002">'
    + '<label style="color:#8fc2ff">Net height <span id="nH"></span></label><input id="sNH" type="range" min=".02" max=".15" step=".001">'
    + '<label style="color:#ffb25a">Post thickness <span id="nP"></span></label><input id="sNP" type="range" min=".5" max="3" step=".05" value="1" style="accent-color:#ff9a2a">'
    + '<label style="color:#6be3c5">Mesh density <span id="nM"></span></label><input id="sNM" type="range" min="0" max="1" step=".01" value=".6" style="accent-color:#2ad1a8">'
    + '<label style="color:#ffd27a">Net stability <span id="nS"></span><i style="opacity:.6"> (low = tight, pops off easy \u00b7 high = loose rattle, stays on)</i></label><input id="sNS" type="range" min="0" max="1" step=".01" value=".55" style="accent-color:#ffd27a">'
    + '<div class="row" style="margin-top:6px"><button class="pb" id="bJNet" title="w 0.138 · h 0.072 · post x0.75">Justin net</button><button class="pb" id="bRN" style="flex:1">Reset Net</button></div>');
  html('rn', 'pz', '<button id="bRN2" title="Put the net back on its dowels (key: R)">\u21ba Reset Net</button>');
  html('shoot', 'pz', 'SHOOT', ''); $('shoot').className = ''; $('shoot').style.cssText = ''; var sh = $('shoot'); sh.id = 'shoot'; sh.setAttribute('style', ''); sh.style.zIndex = 21; sh.style.position = 'fixed';
  html('spd', 'pz', '<label>Replay speed <span id="rS"></span></label><input id="sR" type="range" min=".1" max="1.5" step=".05" value=".25">');
  html('ro', 'pz', '<div id="roT" style="overflow:hidden"></div><button class="pb" id="bCopy" style="margin-top:6px;white-space:normal">Copy settings</button>');
  html('rf', 'pz', '<div style="display:flex;gap:6px;align-items:center"><button class="pb" id="bRF" style="flex:1;font-weight:800">RAPID FIRE</button><button class="pb" id="bRR">randomize: off</button></div>'
    + '<label style="margin-top:4px">Interval <span id="rfI"></span></label><input id="sRF" type="range" min=".5" max="3" step=".05" value="1.2">'
    + '<div id="rfC" style="font:700 13px ui-monospace,Consolas,monospace;margin-top:4px;text-align:center"></div>');
  html('out', '', '');
  var shootBtn = document.querySelector('#shoot'); shootBtn.outerHTML = '<button id="shoot" class="pz">SHOOT</button>';
  function v(id) { return $(id); }
  function num(id, d) { var x = parseFloat(v(id).value); return isFinite(x) ? x : d; }
  function readout() {
    var g = P.geom(), c = P.stats(), eff = P.speed();
    var lines = ['Goalie Practice v0.9.116', 'target: ' + (S.target >= 0 ? 'R ' : 'L ') + Math.abs(S.target).toFixed(2) + ' (1.00 = post, x=' + P.aimX().toFixed(3) + ')',
      'angle: ' + S.angle + ' deg from centre (' + g.lineAng.toFixed(0) + ' deg to goal line)', 'spin: ' + P.spinName(S.spin) + ' (' + S.spin.toFixed(2) + ')',
      'power: ' + (S.power * 100).toFixed(0) + '% (speed ' + eff.toFixed(2) + (P.chainN && S.chain ? ', chain x' + (1 + .1 * Math.min(6, P.chainN + 1)).toFixed(1) : '') + ')',
      'distance: ' + S.dist + ' (eff ' + g.D.toFixed(2) + ', spawn ' + g.x.toFixed(2) + ',' + g.y.toFixed(2) + ')', 'shot height: ' + S.height + ' x net',
      'awareness: ' + S.awareness, 'blend: ' + S.blend + ' frames (drop / high catch: ' + Math.min(2, S.blend) + ')', 'fatigue reset: ' + S.fatReset + ' s (now ' + (P.fatigue || 0).toFixed(2) + ')', 'max slowdown: ' + S.maxSlow + '%', 'memory: ' + S.memory + ' s', 'reaction delay: ' + S.reactMs + ' ms (positional)', 'pose reaction delay: ' + S.poseDelay + ' s | pose ease: ' + S.poseEase + ' s | BLOCK (low puck in front: upright, pads straight down; uses delay + ease) below ' + S.blockH + ' x net | capture drop (smother slow loose puck in the feet zone): ' + S.dropDelay + ' s', 'glove / high-save deflect: ' + S.deflect, 'max lateral speed: ' + S.latSpd, 'hold duration: ' + S.holdDur + ' s',
      'momentum: ' + (S.mom !== false ? 'on' : 'off') + ' | accel ramp ' + S.accelMs + ' ms | slide drift ' + S.slide + ' | overshoot ' + S.overshoot,
      'net stability: ' + S.stab.toFixed(2) + ' (low = tight, pops off easily; high = loose rattle, stays on) | pops ' + (B.NETP ? B.NETP.pops : 0) + ' | net ' + (B.NETP && (B.NETP.b[0].off || B.NETP.b[1].off) ? 'OFF' : 'on'), 'net: w ' + S.netW.toFixed(3) + ' h ' + S.netH.toFixed(3) + ' post x' + S.post.toFixed(2) + ' mesh dens ' + S.mesh.toFixed(2), 'puck collider: x' + S.coll.toFixed(2), 'puckair: ' + S.air, 'true cylinder: ' + (S.cyl ? 'on' : 'off'),
      'goalie possession: glove r ' + S.gloveR + ' | feet r ' + S.feetR + ' | max capture speed ' + S.capSpd + ' | pull ' + S.pull + ' | shake-loose ' + S.shake,
      'rapid fire: ' + (S.rapid ? 'ON' : 'off') + ' every ' + S.rapidT.toFixed(2) + ' s, randomize ' + (S.rapidRand ? 'on' : 'off') + ' | pucks in play ' + P.extra.length,
      'camera: ' + MN[S.cam] + ' | replay cam ' + RCN[RC[RS.ci]] + ' @ ' + RS.spd + 'x', 'shots: ' + c.n + ' goals ' + c.goal + ' saves ' + c.save + ' other ' + c.miss];
    return lines.join('\n');
  }
  function sync() {
    $('lT').textContent = 'Target on net: ' + (S.target >= 0 ? 'R ' : 'L ') + Math.abs(S.target * 100).toFixed(0) + '%  (\u00b1100 = post, beyond = outside)'; $('lP').textContent = 'Power: ' + (S.power * 100).toFixed(0) + '% of a game shot';
    $('lA').textContent = 'Angle: ' + S.angle + '\u00b0 (centre \u2194 outer)'; $('lS').textContent = 'Spin: ' + P.spinName(S.spin); $('rS').textContent = RS.spd.toFixed(2) + 'x';
    $('nW').textContent = S.netW.toFixed(3); $('nH').textContent = S.netH.toFixed(3); $('nP').textContent = 'x' + S.post.toFixed(2); $('nM').textContent = S.mesh.toFixed(2); $('nS').textContent = S.stab.toFixed(2);
    document.querySelectorAll('[data-cam]').forEach(function (b) { b.classList.toggle('on', b.dataset.cam === S.cam); });
    document.querySelectorAll('#xAw .pb').forEach(function (b) { b.classList.toggle('on', b.dataset.v === S.awareness); }); document.querySelectorAll('#xBl .pb').forEach(function (b) { b.classList.toggle('on', +b.dataset.v === S.blend); });
    $('xCy').textContent = 'true-cylinder: ' + (S.cyl ? 'on' : 'off'); $('xCh').textContent = '3 s chain +10%: ' + (S.chain ? 'on' : 'off'); $('xAu').textContent = 'auto-fire: ' + (S.auto ? 'on' : 'off');
    if ($('xMom')) { $('xMom').textContent = 'momentum: ' + (S.mom !== false ? 'on' : 'off'); $('xMom').classList.toggle('on', S.mom !== false); }
    var cs = P.stats(); $('bRF').textContent = S.rapid ? 'STOP' : 'RAPID FIRE'; $('bRF').classList.toggle('on', !!S.rapid); $('bRR').textContent = 'randomize: ' + (S.rapidRand ? 'on' : 'off'); $('bRR').classList.toggle('on', !!S.rapidRand); $('rfI').textContent = S.rapidT.toFixed(2) + ' s';
    $('rfC').textContent = 'Goals ' + cs.goal + '  Saves ' + cs.save + '  Pucks ' + P.extra.length;
    var n = Math.min(10, P.shots.length); $('bR').textContent = RS.active ? 'Camera: ' + RCN[RC[RS.ci]] + ' (tap)' : 'Replay last ' + n; $('bR').disabled = !n && !RS.active; $('rN').textContent = P.shots.length + ' since clear';
    $('roT').textContent = readout(); var so = $('set'); if (innerWidth > 700) $('rep').style.top = so.style.display === 'block' ? (so.offsetHeight + 62) + 'px' : '52px';
  }
  var A = { sRF: function (x) { S.rapidT = x; }, sT: function (x) { S.target = x; }, sP: function (x) { S.power = x; }, sA: function (x) { S.angle = x; }, sS: function (x) { S.spin = x; }, sNW: function (x) { S.netW = x; }, sNH: function (x) { S.netH = x; }, sNP: function (x) { S.post = x; }, sNM: function (x) { S.mesh = x; }, sNS: function (x) { S.stab = x; }, sR: function (x) { RS.spd = x; if (R3 && R3.rep && R3.rep.prac) R3.rep.segs.forEach(function (s) { s[2] = x; }); } };
  Object.keys(A).forEach(function (id) { var e = v(id); e.addEventListener('input', function () { A[id](+e.value); sync(); }); });
  [['sT', 'target'], ['sP', 'power'], ['sA', 'angle'], ['sS', 'spin'], ['sNW', 'netW'], ['sNH', 'netH'], ['sNP', 'post'], ['sNM', 'mesh'], ['sNS', 'stab']].forEach(function (p) { v(p[0]).value = S[p[1]]; });
  v('sR').value = RS.spd; v('sNW').value = S.netW; v('sNH').value = S.netH;
  document.querySelectorAll('[data-cam]').forEach(function (b) { b.onclick = function () { S.cam = b.dataset.cam; sync(); }; });
  $('gear').onclick = function () { var s = $('set'); s.style.display = s.style.display === 'block' ? 'none' : 'block'; if (innerWidth > 700) $('rep').style.top = s.style.display === 'block' ? (s.offsetHeight + 62) + 'px' : '52px'; };
  document.querySelectorAll('#xAw .pb').forEach(function (b) { b.onclick = function () { S.awareness = b.dataset.v; sync(); }; }); document.querySelectorAll('#xBl .pb').forEach(function (b) { b.onclick = function () { S.blend = +b.dataset.v; sync(); }; });
  $('xD').onchange = function () { S.dist = $('xD').value; sync(); }; $('xD').value = S.dist;
  [["xGl", "gloveR", .035], ['xFe', 'feetR', .022], ['xCs', 'capSpd', .9], ['xPu', 'pull', .6], ['xSh', 'shake', 1.4], ['xFr', 'fatReset', 6], ['xMs', 'maxSlow', 50], ['xMm', 'memory', .33], ['xRd', 'reactMs', 0], ['xLs', 'latSpd', 1.38], ['xHd', 'holdDur', 2.6], ['xAc', 'accelMs', 150], ['xSl', 'slide', 1], ['xOv', 'overshoot', .22], ['xPd', 'poseDelay', .2], ['xPe', 'poseEase', .35], ['xDf', 'deflect', .6], ['xDd', 'dropDelay', .05], ['xBh', 'blockH', .5], ['xH', 'height', .45], ['xAir', 'air', 1.5], ['xCo', 'coll', 1]].forEach(function (p) { v(p[0]).addEventListener('input', function () { S[p[1]] = num(p[0], p[2]); if (p[1] === 'coll') S.coll = cl(S.coll, .1, 1.2); if (p[1] === 'poseDelay') S.poseDelay = cl(S.poseDelay, 0, 2); if (p[1] === 'poseEase') S.poseEase = cl(S.poseEase, .05, 1.5); if (p[1] === 'dropDelay') S.dropDelay = cl(S.dropDelay, 0, 1); if (p[1] === 'blockH') S.blockH = cl(S.blockH, 0, 2); if (p[1] === 'deflect') S.deflect = cl(S.deflect, 0, 1); if (p[1] === 'reactMs') S.reactMs = cl(S.reactMs, 0, 2000); if (p[1] === 'latSpd') S.latSpd = cl(S.latSpd, .2, 3); if (p[1] === 'holdDur') S.holdDur = cl(S.holdDur, 0, 30); if (p[1] === 'accelMs') S.accelMs = cl(S.accelMs, 0, 800); if (p[1] === 'slide') S.slide = cl(S.slide, .2, 2.5); if (p[1] === 'overshoot') S.overshoot = cl(S.overshoot, 0, 1); sync(); }); });
  $('xCy').onclick = function () { S.cyl = !S.cyl; sync(); }; $('xCh').onclick = function () { S.chain = !S.chain; sync(); }; $('xAu').onclick = function () { S.auto = !S.auto; sync(); };
  $('xMom').onclick = function () { S.mom = !S.mom; sync(); }; $('bRN').onclick = function () { P.resetNet(); sync(); }; $('bJNet').onclick = function () { S.netW=.138; S.netH=.072; S.post=.75; v('sNW').value=S.netW; v('sNH').value=S.netH; v('sNP').value=S.post; applyNet(); sync(); }; $('bRN2').onclick = function () { P.resetNet(); sync(); }; addEventListener('keydown', function (e) { if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { P.resetNet(); sync(); } });
  [['xFr', 'fatReset'], ['xMs', 'maxSlow'], ['xMm', 'memory'], ['xRd', 'reactMs'], ['xLs', 'latSpd'], ['xHd', 'holdDur'], ['xPd', 'poseDelay'], ['xPe', 'poseEase'], ['xDf', 'deflect'], ['xDd', 'dropDelay'], ['xBh', 'blockH'], ['xAc', 'accelMs'], ['xSl', 'slide'], ['xOv', 'overshoot'], ['xH', 'height'], ['xAir', 'air'], ['xCo', 'coll'], ['xGl', 'gloveR'], ['xFe', 'feetR'], ['xCs', 'capSpd'], ['xPu', 'pull'], ['xSh', 'shake']].forEach(function (q) { if (v(q[0])) v(q[0]).value = S[q[1]]; });
  rfT = 0; $('bRF').onclick = function () { S.rapid = !S.rapid; rfT = 99; sync(); }; $('bRR').onclick = function () { S.rapidRand = !S.rapidRand; sync(); }; v('sRF').value = S.rapidT;
  $('shoot').onclick = function () { if (!RS.active) P.fire(); }; addEventListener('keydown', function (e) { if (e.code === 'Space' && !/INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); if (!RS.active) P.fire(); } });
  $('bC').onclick = function () { P.shots.length = 0; P.clearX(); stopReplay(); if (root.BH110 && BH110.clear) BH110.clear(); sync(); };
  $('bCopy').onclick = function () { var t = readout(), ok = function () { $('bCopy').textContent = 'Copied \u2713'; setTimeout(function () { $('bCopy').textContent = 'Copy settings'; }, 1400); };
    window.__lastCopy = t; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, fb); else fb(); function fb() { var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = 0; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove(); ok(); } };

  /* ---------------- replay ---------------- */
  function stopReplay() { RS.active = false; if (R3 && R3.rep && R3.rep.prac) R3.rep = null; }
  $('bR').onclick = function () {
    if (RS.active) { RS.ci = (RS.ci + 1) % RC.length; sync(); return; }
    var sh = P.shots.slice(-Math.min(10, P.shots.length)); if (!sh.length || !R3) return; var F = [], base = 0, gap = .02;
    sh.forEach(function (c) { var fs = c.F || []; if (fs.length < 3) return; var t0 = fs[0].t; if (F.length) base = F[F.length - 1].t + gap; fs.forEach(function (f) { var o = Object.assign({}, f); o.t = base + (f.t - t0); F.push(o); }); });
    if (F.length < 4) return; var D = F[F.length - 1].t - F[0].t; R3.resetGkReplay && R3.resetGkReplay(); R3._pc = null;
    R3.rep = { F: F, team: 0, t: 0, wait: .15, segs: [[0, D, RS.spd, 'prac']], gy: GY, dir: -1, prac: 1 }; RS.active = true; RS.ci = 0; sync();
  };
  P.onEnd = function (c) { var f = R3 ? R3.hist.filter(function (q) { return q.t >= c.t0 - .15; }) : []; c.F = f; var o = $('out'); o.textContent = c.out === 'goal' ? 'GOAL' : c.out === 'save' ? 'SAVE' : c.out.toUpperCase(); o.style.color = c.out === 'goal' ? '#ff5a6e' : c.out === 'save' ? '#7dffb0' : '#ffd24a'; o.style.opacity = 1; setTimeout(function () { o.style.opacity = 0; }, 900); sync(); };
  var oFire = P.fire; P.fire = function () { var ok = oFire.apply(null, arguments); if (ok && P.cur) { P.cur.t0 = R3 ? R3.clock : 0; spawnK = 0; } return ok; };

  P.onRetire = function (c) { var f = R3 ? R3.hist.filter(function (q) { return q.t >= c.t0 - .15; }) : []; c.F = f; };
  function drawX() {   // extra pucks: one cloned puck mesh per retired puck, same placement rule as the main puck
    if (!R3 || !R3.puck) return; var pk = R3.puck, par = pk.parent, n = P.extra.length, i;
    while (xp.length < n) { var m = new THREE.Mesh(pk.geometry, pk.material); par.add(m); xp.push(m); }
    for (i = 0; i < xp.length; i++) { var m = xp[i]; if (i >= n) { m.visible = false; continue; } var x = P.extra[i].sim, h = x.z || 0; m.visible = !RS.active && !x.gone; m.position.copy(L3(x.p[0], x.p[1], .006 + h)); var gs = 1 + Math.max(0, h) * 7; m.scale.set(gs, 1, gs); m.rotation.set(0, 0, 0); }
  }
  /* ---------------- loop ---------------- */
  var last = 0, autoT = 0, simAcc = 0;
  (function loop(t) {
    var dt = Math.min(.05, (t - last) / 1000 || 0); last = t; P.pre(dt); sim.step(dt); P.stepX(dt); P.post(dt);
    var st = sim.snap(); st.gc = []; for (var g = 0; g < 12; g++) st.gc.push(null);
    if (!R3) { R3 = new root.Bubble3D(cv, V); R3.dofOn = false; root.R3 = R3; S.netH = P.netBase.h; S.netW = P.netBase.w; v('sNW').value = S.netW; v('sNH').value = S.netH; }
    if (spawnK < 1) spawnK = Math.min(1, spawnK + dt / .3); if (P.ph === 'idle' || P.ph === 'spawn') { if (P.ph === 'idle') spawnK = 1; }
    applyNet(); applyGoalie(); (function () { var nb = B.NETP && B.NETP.b, off = !!(nb && (nb[0].off || nb[1].off)), el = $('bRN2'); if (el && el._off !== off) { el._off = off; el.classList.toggle('off', off); el.textContent = off ? '\u21ba NET OFF \u2013 Reset Net' : '\u21ba Reset Net'; } })();
    if (S.auto && P.ph === 'idle' && !RS.active) { autoT += dt; if (autoT > 1.2) { autoT = 0; P.fire(); } }
    if (S.rapid && !RS.active) { rfT += dt; if (rfT >= S.rapidT) { rfT = 0; var ov = null; if (S.rapidRand) ov = { target: cl(S.target + (Math.random() - .5) * .7, -1.4, 1.4), angle: Math.round(cl(S.angle + (Math.random() - .5) * 24, -85, 85)), height: Math.random() < .3 ? .85 + Math.random() * .55 : null }; P.fire(true, ov); } }
    R3.render(st, dt, { action: true }); drawX();
    if (RS.active && !R3.rep) { RS.active = false; sync(); }
    if (((t / 250) | 0) !== simAcc) { simAcc = (t / 250) | 0; sync(); }
    requestAnimationFrame(loop);
  })(0);
  sync(); root.BHP = { R3: null, sim: sim }; Object.defineProperty(root.BHP, 'R3', { get: function () { return R3; } }); root.PRUI = { S: S, RS: RS, readout: readout, sync: sync };
})(window);
