/* v0.9.117 practice: goalie pose preview panel + live save-pose tallies. */
(function (root) {
  'use strict';
  var PRETTY = {
    ready: 'Ready stance',
    G_ready: 'Ready stance',
    G_neutral: 'Neutral',
    G_padL: 'Pad left',
    G_padR: 'Pad right',
    G_lowblock: 'Low block',
    G_launchL: 'Launch left',
    G_launchR: 'Launch right',
    G_smother: 'Smother / cover',
    G_kickL: 'Kick save left',
    G_kickR: 'Kick save right',
    G_gloveHighL: 'Glove high left',
    G_gloveHighR: 'Glove high right',
    G_gloveMidL: 'Glove mid left',
    G_gloveMidR: 'Glove mid right',
    G_gloveLowL: 'Glove low left',
    G_gloveLowR: 'Glove low right',
    G_stretchLowL: 'Stretch save, low, his left',
    G_stretchLowR: 'Stretch save, low, his right',
    G_stretchHighL: 'Stretch save, upright, his left',
    G_stretchHighR: 'Stretch save, upright, his right',
    G_lungeL: 'High lunge to his LEFT (full clip, mirrors for R)',
    G_lungeR: 'High lunge to his RIGHT (mirrored clip)',
    G_glovesave: 'Glove save (lunge + catch: puck sticks, whistle)',
    G_hit: 'HIT (full move: wind-up, strike, follow, coil)',
    G_hitWind: 'Hit key f11: crouched wind-up',
    G_hitStrike: 'Hit key f14: two-arm strike',
    G_hitFollow: 'Hit key f18: follow-through',
    G_hitCoil: 'Hit key f27: coiled horse stance',
    G_stance: 'Ready stance',
    J_maxReachGlove: 'Max reach glove',
    J_kneeHipsUpStickHigh: 'Knee up, stick high',
    J_tallStretch: 'Tall stretch',
    J_verticalArch: 'Vertical arch',
    J_fiveHoleStretchBack: 'Five-hole stretch back',
    J_jumpTop: 'Jump (top)',
    J_jumpRise: 'Jump rise',
    J_wideCrouch: 'Wide crouch',
    J_lowCrouch: 'Low crouch',
    J_land: 'Land',
    J_landBounce: 'Land bounce',
    J_landSettle: 'Land settle',
    J_settled: 'Settled',
    J_sprawlFeetBack: 'Sprawl, feet back',
    J_archHeadToSkates: 'Arch, head to skates'
  };
  var CORE = ['ready', 'G_neutral', 'G_padL', 'G_padR', 'G_lowblock', 'G_launchL', 'G_launchR', 'G_smother'];
  var JORD = ['J_maxReachGlove', 'J_kneeHipsUpStickHigh', 'J_tallStretch', 'J_verticalArch', 'J_fiveHoleStretchBack', 'J_jumpTop', 'J_jumpRise', 'J_wideCrouch', 'J_lowCrouch', 'J_land', 'J_landBounce', 'J_landSettle', 'J_settled', 'J_sprawlFeetBack', 'J_archHeadToSkates'];
  var EXTRA_G = ['G_kickL', 'G_kickR', 'G_gloveHighL', 'G_gloveHighR', 'G_gloveMidL', 'G_gloveMidR', 'G_gloveLowL', 'G_gloveLowR'];
  var GKF = { ready: [1, 0], G_ready: [1, 0], G_neutral: [0, 0], G_padL: [2, -.14], G_padR: [2, .14], G_lowblock: [3, 0], G_launchL: [4, -.14], G_launchR: [4, .14], G_smother: [5, 0], G_kickL: [8, -.14], G_kickR: [8, .14] };
  var API = root.BH110 = { counts: {}, total: 0, list: [], phase: null, force: null, hold: 1.05, log: [] };
  function pretty(id) { return PRETTY[id] || String(id).replace(/^J_/, '').replace(/^G_/, '').replace(/([A-Z])/g, ' $1').trim(); }
  function hasG(id) {
    var R3 = root.R3 || root.BHP && BHP.R3, L = R3 && R3.poses;
    if (L && L[id]) return true;
    if (root.BH_GOALIE && BH_GOALIE.poses && BH_GOALIE.poses[id]) return true;
    return false;
  }
  function hasJ(id) { var L = root.BH994 && BH994.lib && BH994.lib.poses; return !!(L && L[id]); }
  function buildList() {
    var L = [], seen = {};
    function add(id, opt) { if (seen[id]) return; seen[id] = 1; L.push({ id: id, name: pretty(id), ph: !!(opt && opt.ph) }); }
    add('ready');
    CORE.slice(1).forEach(function (id) { add(id); });
    ['G_hit', 'G_lungeL', 'G_lungeR', 'G_glovesave', 'G_stretchLowL', 'G_stretchLowR', 'G_stretchHighL', 'G_stretchHighR'].forEach(function (id) { add(id); });
    EXTRA_G.forEach(function (id) { if (hasG(id) || /kick/i.test(id)) add(id, { ph: /glove/.test(id) && !hasG(id) }); });
    JORD.forEach(function (id) { add(id); });
    if (root.BH994 && BH994.lib && BH994.lib.poses) {
      Object.keys(BH994.lib.poses).sort().forEach(function (id) { add(id); });
    }
    API.list = L; return L;
  }
  function busy() {
    var P = root.PRAC; if (!P) return true;
    if (P.ph && P.ph !== 'idle') return true;
    if (P.extra && P.extra.length) return true;
    if (P.S && P.S.rapid) return true;
    return false;
  }
  function clearForce() {
    API.force = null; API.phase = null; API.t = 0;
    if (root.BH994) BH994.force = null;
    root.BH_GKF = null; root.BH_GKSLOT = null;
  }
  function apply(id) {
    if (root.BH994) BH994.force = null;
    root.BH_GKF = null; root.BH_GKSLOT = null;
    if (!id) return;
    if (id === 'ready' || id === 'G_ready' || id === 'G_stance') {
      if (root.BH994) BH994.force = 'ready';
      root.BH_GKF = [1, 0];
    } else if (id.indexOf('J_') === 0 || id.indexOf('G_stretch') === 0 || id.indexOf('G_hit') === 0) {
      if (root.BH994) BH994.force = id;
    } else if (GKF[id]) {
      root.BH_GKF = GKF[id].slice();
      if (id.indexOf('G_kick') === 0) {
        var P = root.PRAC, sim = P && P.sim, t = 0;
        if (sim && sim.gm) { var sp = GKF[id][1]; sim.gm[t] = [8, .5 + sp, (sim.gm[t] && sim.gm[t][2] || 0) + 1, 2, sp < 0 ? -1 : 1]; }
      }
    } else if (id.indexOf('G_') === 0) {
      root.BH_GKSLOT = id;
    }
  }
  function click(id) {
    if (busy()) { tip('Pause rapid fire and wait for pucks to settle, then click a pose.'); API.log.push(['busy', id]); return; }
    if (id === 'G_hit') {   // the whole move, through the real sim trigger (so the push and the view clip run exactly as in a game)
      var P0 = root.PRAC, gi0 = practiceGi(P0), ok = root.BH994 && BH994.playHit && BH994.playHit(gi0 >= 0 && gi0 < 6 ? 0 : (gi0 >= 6 ? 1 : 0));
      API.log.push(['hit', ok]); tip(ok ? 'Goalie hit: wind-up, strike, follow-through, coil, back to ready.' : 'Hit already playing.'); return;
    }
    if (id === 'G_lungeL' || id === 'G_lungeR' || id === 'G_glovesave') {   // the real sim trigger: root travel, catch test and whistle all run exactly as in a game
      var P1 = root.PRAC, gi1 = practiceGi(P1), tm1 = gi1 >= 6 ? 1 : (gi1 >= 0 ? 0 : 1), sim1 = P1 && P1.sim, ok1 = false;
      if (sim1 && sim1.triggerGoalieLunge) ok1 = sim1.triggerGoalieLunge(tm1, id === 'G_lungeR' ? 'R' : 'L', id === 'G_glovesave');
      API.log.push(['lunge', id, ok1]); tip(ok1 ? (id === 'G_glovesave' ? 'Glove save: lunge, catch, puck sticks in the glove, whistle.' : 'High lunge: crouch, launch, hang, slide, roll, stand.') : 'Lunge already playing (or clip not loaded yet).'); return;
    }
    API.force = id; API.phase = 'in'; API.t0 = performance.now(); apply(id); API.log.push(['show', id]); paint(id);
  }
  function tip(s) {
    var el = document.getElementById('bh110tip'); if (!el) return; el.textContent = s; el.style.opacity = 1;
    clearTimeout(tip._t); tip._t = setTimeout(function () { el.style.opacity = 0; }, 2200);
  }

  function hookGk() {
    var R3c = root.Bubble3D; if (!R3c || !R3c.prototype || R3c.prototype._v110) return;
    var o = R3c.prototype.gkPose; if (!o) return; R3c.prototype._v110 = 1;
    R3c.prototype.gkPose = function (st, dt) {
      if (API.force && API.force.indexOf("G_kick") === 0 && st && st.gm) {
        var t = 0, sp = API.force === "G_kickL" ? -.14 : .14;
        st.gm[t] = [8, .5 + sp, (st.gm[t] && st.gm[t][2] || 0), 2, sp < 0 ? -1 : 1];
        var prev = root.BH_GKF; root.BH_GKF = [8, sp];
        var r = o.apply(this, arguments); root.BH_GKF = prev; return r;
      }
      return o.apply(this, arguments);
    };
  }
  hookGk(); setTimeout(hookGk, 500);

  API.show = click;
  API.clear = function () { API.counts = {}; API.total = 0; API.lastLive = null; API.lastHot = null; API.lastSer = null; API.peek = null; paint(); };
  function easeS() { var P = root.PRAC, S = P && P.S; return (S && S.poseEase) || .35; }
  function tick() {
    if (!API.phase) return;
    var t = (performance.now() - (API.t0 || 0)) / 1000, ez = easeS(), hold = API.hold;
    if (API.phase === 'in' && t >= ez) { API.phase = 'hold'; API.t0 = performance.now(); }
    else if (API.phase === 'hold' && t >= hold) { API.phase = 'out'; API.t0 = performance.now(); apply('ready'); }
    else if (API.phase === 'out' && t >= ez + .15) { clearForce(); paint(); }
  }
  function mapMode(gm) {
    if (!gm) return null;
    var m = gm[0], v = gm[3], side = (gm[1] != null && gm[1] < .5) ? "L" : "R";
    if (m === 0) return "G_neutral";
    if (m === 1) return "ready";
    if (m === 2) return "G_pad" + side;
    if (m === 3) return "G_lowblock";
    if (m === 4 || m === 6) return "G_launch" + side;
    if (m === 5) return "G_smother";
    if (m === 7) return "J_tallStretch";
    if (m === 8) return v === 1 ? "G_pad" + side : v === 2 ? "G_kick" + side : "G_lowblock";
    return null;
  }
  function isReady(n) { return !n || n === "ready" || n === "G_ready" || n === "G_stance"; }
  function practiceGi(P) {
    var B = root.Bubble, sim = P && P.sim, best = -1, bd = 9, GY = (B && B.GY) || .128;
    if (sim && sim.pp && B && B.TR) {
      for (var i = 0; i < 12; i++) if (B.TR[i] && B.TR[i].k === "G") {
        var q = sim.pp(i), d = Math.hypot(q[0] - .5, q[1] - GY);
        if (d < bd) { bd = d; best = i; }
      }
    }
    return best;
  }
  function currentPose() {
    var P = root.PRAC, sim = P && P.sim, lab = mapMode(sim && sim.gm && sim.gm[0]);
    var i = practiceGi(P), R3 = root.R3 || (root.BHP && BHP.R3);
    if (R3 && R3.pl && i >= 0 && R3.pl[i] && R3.pl[i].userData && R3.pl[i].userData.sk && R3.pl[i].userData.sk.gk) {
      var g = R3.pl[i].userData.sk.gk, dbg = g.dbg && g.dbg[1], vis = g.lab || g.cur;
      if (dbg && !isReady(dbg)) lab = dbg;
      else if (vis && !isReady(vis) && dbg === vis) lab = vis;
    }
    var st = root.BH994 && BH994.st && i >= 0 && (BH994.st[i] || BH994.st[0]);
    if (st && st.hot && !isReady(st.hot)) lab = st.hot;
    return lab;
  }
  function bump(n) { if (!n) return; API.counts[n] = (API.counts[n] || 0) + 1; API.total++; }
  function markSave(c) {
    if (!c || c.out !== "save" || c._bh110) return;
    c._bh110 = 1;
    var lab = API.peek || currentPose() || "ready";
    bump(lab);
  }
  API.tally = tallyLive;
  function hookPost() {
    var P = root.PRAC; if (!P || !P.post || P._bh110post) return; P._bh110post = 1;
    var o = P.post;
    P.post = function () { var r = o.apply(this, arguments); try { tallyLive(); } catch (e) {} return r; };
  }
  hookPost(); setTimeout(hookPost, 400); setTimeout(hookPost, 1200);
  function tallyLive() {
    if (API.phase) return;
    var P = root.PRAC; if (!P || !P.sim) return;
    var playing = (P.ph && P.ph !== "idle") || (P.extra && P.extra.length) || (P.S && P.S.rapid);
    if (!playing) { API.peek = null; API.lastLive = null; API.lastHot = null; API.lastSer = null; }
    if (root.BH994 && BH994.tq) { while (BH994.tq.length) bump(BH994.tq.shift()); }
    var hn = root.BH994 && BH994.hitN | 0; if (API.lastHitN == null) API.lastHitN = hn; if (hn > API.lastHitN) { for (var q = API.lastHitN; q < hn; q++) bump('G_hit'); API.lastHitN = hn; }
    var pose = currentPose();
    if (playing && !isReady(pose)) API.peek = pose;
    if (P.cur) markSave(P.cur);
    if (P.shots) for (var i = Math.max(0, P.shots.length - 8); i < P.shots.length; i++) markSave(P.shots[i]);
  }
  function paint(hi) {
    var box = document.getElementById('bh110rows'); if (!box) return;
    var L = API.list.length ? API.list : buildList(), tot = API.total || 0;
    box.innerHTML = L.map(function (p, i) {
      var n = i + 1, c = API.counts[p.id] || (p.id === 'ready' ? (API.counts.G_ready || 0) : 0), pct = tot ? Math.round(1000 * c / tot) / 10 : 0, on = API.force === p.id, dim = c === 0;
      return '<button class="bh110p' + (on ? ' on' : '') + (dim ? ' dim' : '') + '" data-id="' + p.id + '"><b>' + n + '</b><span class="nm">' + p.name + (p.ph ? ' <i>(placeholder)</i>' : '') + '</span><span class="ct">' + c + (tot ? ' <small>' + pct + '%</small>' : '') + '</span></button>';
    }).join('');
    box.querySelectorAll('.bh110p').forEach(function (b) { b.onclick = function () { click(b.dataset.id); }; });
    var sum = document.getElementById('bh110sum'); if (sum) sum.textContent = tot ? (tot + ' pose entries') : 'no save poses yet';
  }
  API.paint = paint; API.buildList = buildList; API.pretty = pretty;
  function mount() {
    if (document.getElementById('bh110')) return;
    var css = document.createElement('style');
    css.textContent = '#bh110{position:fixed;left:12px;bottom:12px;z-index:22;width:min(320px,46vw);max-height:min(58vh,520px);display:flex;flex-direction:column;background:rgba(8,12,28,.9);border:1px solid #6b86c9;border-radius:12px;color:#fff;font:12px system-ui,sans-serif;overflow:hidden}'
      + '#bh110 h3{margin:0;padding:8px 10px;font:700 13px system-ui;letter-spacing:.04em;background:#152044;cursor:pointer;display:flex;justify-content:space-between;align-items:center}'
      + '#bh110 h3 small{font-weight:500;opacity:.7}'
      + '#bh110body{overflow:auto;padding:6px;display:none}'
      + '#bh110.open #bh110body{display:block}'
      + '#bh110tip{min-height:1.2em;color:#ffd27a;opacity:0;padding:0 6px 6px;font-weight:600;transition:opacity .2s}'
      + '.bh110p{display:flex;align-items:center;gap:8px;width:100%;text-align:left;border:0;border-radius:8px;padding:5px 7px;margin:0 0 3px;background:rgba(255,255,255,.06);color:#fff;cursor:pointer;font:600 12px system-ui}'
      + '.bh110p:hover{background:rgba(255,210,80,.18)}'
      + '.bh110p.on{background:#2f6fe0}'
      + '.bh110p.dim{opacity:.45}'
      + '.bh110p b{min-width:1.6em;color:#ffd27a}'
      + '.bh110p .nm{flex:1;font-weight:500}'
      + '.bh110p .ct{font:600 11px ui-monospace,system-ui;opacity:.9}'
      + '.bh110p i{opacity:.7;font-style:normal;font-size:10px}'
      + '@media (max-width:700px){#bh110{width:calc(100vw - 24px);left:12px;max-height:36vh}}';
    document.head.appendChild(css);
    var d = document.createElement('div'); d.id = 'bh110';
    d.innerHTML = '<h3 id="bh110tog">Goalie poses <small id="bh110sum">tap to open</small></h3><div id="bh110body"><div id="bh110tip"></div><div id="bh110rows"></div></div>';
    document.body.appendChild(d);
    document.getElementById('bh110tog').onclick = function () { d.classList.toggle('open'); if (d.classList.contains('open')) { buildList(); paint(); } };
    buildList(); paint();
  }
  function loop() {
    requestAnimationFrame(loop);
    var now = performance.now(), dt = API._t ? Math.min(.05, (now - API._t) / 1000) : 0; API._t = now;
    tick(); tallyLive();
    if (API._dirty !== API.total + (API.force || '') + (API.phase || '')) { API._dirty = API.total + (API.force || '') + (API.phase || ''); if (document.getElementById('bh110') && document.getElementById('bh110').classList.contains('open')) paint(); else { var sm = document.getElementById('bh110sum'); if (sm && !document.getElementById('bh110').classList.contains('open')) sm.textContent = (API.total || 0) ? (API.total + ' entries') : 'tap to open'; } }
    if (root.BH994 && BH994.lib && API.list.length < 16) { buildList(); }
  }
  function start() { mount(); loop(); }
  setInterval(function () { tick(); tallyLive(); }, 50);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 400); });
  else setTimeout(start, 400);
})(window);

/* v0.9.130: buttons for every goalie clip registered through B.GKCLIPS.add({ name, label, play(view, team) }). Adding a clip = one add() call. */
(function () { var tries = 0; var iv = setInterval(function () { var R = window.Bubble && Bubble.GKCLIPS; if (++tries > 40) clearInterval(iv); if (!R || !R.list.length) return;
  var host = document.querySelector('#gkbtns, #poses, .gkbtns') || document.body; if (document.getElementById('gkclips130')) { clearInterval(iv); return; }
  var box = document.createElement('div'); box.id = 'gkclips130'; box.style.cssText = 'position:fixed;left:6px;bottom:60px;z-index:80;display:flex;flex-wrap:wrap;gap:4px;max-width:60vw';
  R.list.forEach(function (c) { var b = document.createElement('button'); b.textContent = c.label || c.name; b.style.cssText = 'font:600 11px system-ui;padding:4px 7px;border-radius:8px';
    b.addEventListener('click', function (e) { e.stopPropagation(); try { c.play && c.play(Bubble._r3, 0); } catch (x) { } }); box.appendChild(b); });
  host.appendChild(box); clearInterval(iv); }, 500); })();
