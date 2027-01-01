/* v0.9.184: per-skater mute weight k.fightMute184. 0/undefined = normal hockey,
   1 = skip the skating layer, between = scale that layer during a 0.22 / 0.35 s fade.
   Only transitioning fighters keep two temporary poses, so successive layers share one fade. */
(function (root) {
  'use strict';
  var T = root.THREE, q = new T.Quaternion(), v = new T.Vector3();
  var M = root.BHFM184 = { pending: null, stats: { skipped: {}, faded: {} } };
  function count(o, n) { o[n] = (o[n] || 0) + 1; }
  function arr(L) { return new Float64Array(L.length * 7 + 1); }
  function save(k, x, a) {
    for (var j = 0; j < x.L.length; j++) { var b = x.L[j], o = j * 7, Q = b.quaternion, P = b.position;
      a[o] = Q.x; a[o+1] = Q.y; a[o+2] = Q.z; a[o+3] = Q.w; a[o+4] = P.x; a[o+5] = P.y; a[o+6] = P.z; }
    a[x.L.length * 7] = k.m.position.y;
  }
  function put(b, a, o) { b.quaternion.set(a[o], a[o+1], a[o+2], a[o+3]); b.position.set(a[o+4], a[o+5], a[o+6]); }
  M.begin = function (k) {
    var x = k._bh184;
    if (!x || x.model !== k.m) {
      var L = []; k.m.traverse(function (o) { if (o.isBone) L.push(o); });
      x = k._bh184 = { model: k.m, L: L, base: arr(L), full: arr(L), shown: arr(L), has: false };
    }
    save(k, x, x.base); x.full.set(x.base); x.shown.set(x.base); x.has = true;
  };
  M.clear = function (k) { if (!k) return; k.fightMute184 = 0; if (k._bh184) k._bh184.has = false; };
  M.gate = function (k, layer) {
    var w = k && k.fightMute184;
    if (!w || !k.m || !k.m.traverse) return false;
    if (w >= 1) {
      count(M.stats.skipped, layer);
      if (layer === 'legs' && k.lb) { k.lb.pre = null; k.lb.last = null; }
      return true;
    }
    if (M.pending === k) { M.depth++; return false; }
    M.end();
    var x = k._bh184; if (!x || !x.has || x.model !== k.m) { M.begin(k); x = k._bh184; }
    // Carry over changes made by layers between the muted skating layers.
    for (var j = 0; j < x.L.length; j++) {
      var b = x.L[j], o = j * 7, Q = b.quaternion, P = b.position, a = x.shown;
      if (Q.x !== a[o] || Q.y !== a[o+1] || Q.z !== a[o+2] || Q.w !== a[o+3] ||
          P.x !== a[o+4] || P.y !== a[o+5] || P.z !== a[o+6]) {
        var f = x.full;
        f[o]=Q.x; f[o+1]=Q.y; f[o+2]=Q.z; f[o+3]=Q.w; f[o+4]=P.x; f[o+5]=P.y; f[o+6]=P.z;
      }
      put(b, x.full, o);
    }
    var yi = x.L.length * 7;
    if (k.m.position.y !== x.shown[yi]) x.full[yi] = k.m.position.y;
    k.m.position.y = x.full[yi];
    k.m.updateMatrixWorld(true);
    M.pending = k; M.layer = layer; M.depth = 0;
    count(M.stats.faded, layer);
    return false;
  };
  M.end = function () {
    var k = M.pending; if (!k) return;
    if (M.depth > 0) { M.depth--; return; }
    M.pending = null;
    var x = k._bh184, w = k.fightMute184 || 0;
    save(k, x, x.full);
    for (var j = 0; j < x.L.length; j++) {
      var b = x.L[j], o = j * 7, a = x.base;
      q.set(a[o], a[o+1], a[o+2], a[o+3]);
      if (!b.quaternion.equals(q)) b.quaternion.slerp(q, w);
      v.set(a[o+4], a[o+5], a[o+6]);
      if (!b.position.equals(v)) b.position.lerp(v, w);
    }
    var yi = x.L.length * 7;
    k.m.position.y += (x.base[yi] - k.m.position.y) * w;
    if (M.layer === 'legs' && k.lb) { k.lb.pre = null; k.lb.last = null; }
    save(k, x, x.shown);
    k.m.updateMatrixWorld(true);
  };
})(window);

/* Bubble Hockey v0.9.150 — Consolidated 3D/2D Renderer & Animation Stack */

/* ---- view_v09141.js ---- */
/* BUBBLE HOCKEY v0.1 - minimalist top-down table. view(team) puts that team's goal at the bottom of the screen. */
(function (root) {
  'use strict';
  var B = root.Bubble, COL = ['#ff5a6e', '#3aa8ff'];
  function View() { this.team = 0; this.s = 1; this.ox = 0; this.oy = 0; this.fit(innerWidth, innerHeight, 0); }
  View.prototype.fit = function (W, H, top, horiz, bot) { top = top || 0; this.horiz = !!horiz; if (horiz) { bot = bot || 0; this.s = Math.min(W * .9 / B.L, (H - top - bot) * .84); this.ox = W / 2 - this.s * B.L / 2; this.oy = top + (H - top - bot) / 2 - this.s / 2; return; } this.s = Math.min(W * .74, (H - top) * .84 / B.L); this.ox = W / 2 - this.s / 2; this.oy = top + (H - top) / 2 - this.s * B.L / 2; };
  View.prototype.w2s = function (x, y) { if (this.team) { x = 1 - x; y = B.L - y; } return this.horiz ? [this.ox + y * this.s, this.oy + x * this.s] : [this.ox + (1 - x) * this.s, this.oy + y * this.s]; };   // v0.9.46: portrait = landscape rotated 90deg (x flipped), not mirrored
  View.prototype.s2w = function (X, Y) { var x = (X - this.ox) / this.s, y = (Y - this.oy) / this.s; if (this.horiz) { var tq = x; x = y; y = tq; } else x = 1 - x; return this.team ? [1 - x, B.L - y] : [x, y]; };
  // v0.1.1: classic bubble hockey cabinet. Wood-ish cabinet, rink boards with yellow kickplate, metal-rimmed player slots,
  // rod knobs on the side rails, a glass dome over the whole rink, and a tiny metal serve slot at centre ice.
  View.prototype.draw = function (c, st, o) {
    o = o || {}; var me = this, s = this.s, L = B.L, P = function (x, y) { return me.w2s(x, y); }, now = performance.now() / 1000;
    var a = P(0, 0), b = P(1, L), x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]), HZ = this.horiz;
    // cabinet + side rails with rod knobs
    var cg = c.createLinearGradient(x0 - s * .12, 0, x0 + w + s * .12, 0); cg.addColorStop(0, '#1d2a52'); cg.addColorStop(.5, '#2c3d74'); cg.addColorStop(1, '#1d2a52');
    c.fillStyle = cg; rr(c, x0 - s * .1, y0 - s * .1, w + s * .2, h + s * .2, s * .16); c.fill();
    c.strokeStyle = '#ffffff22'; c.lineWidth = 2; rr(c, x0 - s * .1, y0 - s * .1, w + s * .2, h + s * .2, s * .16); c.stroke();
    for (var i = 0; i < 12; i++) { var tr = B.TR[i], mid = B.pos(tr, .5), Q = P(mid[0], mid[1]), left = (tr.t === 0) !== !!this.team; var kx = left ? x0 - s * .075 : x0 + w + s * .075;
      var kg = c.createLinearGradient(kx - s * .02, 0, kx + s * .02, 0); kg.addColorStop(0, '#8d97a6'); kg.addColorStop(.5, '#eef2f7'); kg.addColorStop(1, '#6f7886');
      if (HZ) { var ky = tr.t === 0 ? y0 + h + s * .075 : y0 - s * .075; c.fillStyle = '#c9d0d9'; c.fillRect(Q[0] - s * .012, ky - s * .022, s * .024, s * .044); c.fillStyle = COL[tr.t]; c.beginPath(); c.arc(Q[0], tr.t === 0 ? ky + s * .03 : ky - s * .03, s * .018, 0, 7); c.fill(); continue; }
      c.fillStyle = kg; c.fillRect(kx - s * .022, Q[1] - s * .012, s * .044, s * .024); c.fillStyle = COL[tr.t]; c.beginPath(); c.arc(left ? kx - s * .03 : kx + s * .03, Q[1], s * .018, 0, 7); c.fill(); }
    // boards: white with a yellow kickplate, then the ice
    c.fillStyle = '#f6f8fb'; rr(c, x0 - s * .035, y0 - s * .035, w + s * .07, h + s * .07, s * .15); c.fill();
    c.strokeStyle = '#f2c230'; c.lineWidth = s * .014; rr(c, x0 - s * .02, y0 - s * .02, w + s * .04, h + s * .04, s * .13); c.stroke();
    var ig = c.createLinearGradient(0, y0, 0, y0 + h); ig.addColorStop(0, '#e6eef8'); ig.addColorStop(.5, '#f4f8fc'); ig.addColorStop(1, '#e6eef8');
    c.fillStyle = ig; rr(c, x0, y0, w, h, s * .11); c.fill();
    c.save(); rr(c, x0, y0, w, h, s * .11); c.clip();
    // lines: red centre, blue lines, red goal lines, faceoff circles
    c.lineWidth = Math.max(3, s * .012); c.strokeStyle = '#d8344ccc'; line(c, P(0, L / 2), P(1, L / 2));
    c.lineWidth = Math.max(3, s * .016); c.strokeStyle = '#2f6fd1cc'; line(c, P(0, B.BL), P(1, B.BL)); line(c, P(0, L - B.BL), P(1, L - B.BL));
    c.lineWidth = Math.max(2, s * .005); c.strokeStyle = '#d8344c99'; line(c, P(0, B.GY), P(1, B.GY)); line(c, P(0, L - B.GY), P(1, L - B.GY));
    var m = P(.5, L / 2); c.strokeStyle = '#2f6fd1aa'; c.beginPath(); c.arc(m[0], m[1], s * .1, 0, 7); c.stroke();
    [[.25, .36], [.75, .36], [.25, L - .36], [.75, L - .36]].forEach(function (f) { var q = P(f[0], f[1]); c.strokeStyle = '#d8344c66'; c.beginPath(); c.arc(q[0], q[1], s * .075, 0, 7); c.stroke(); c.fillStyle = '#d8344c99'; c.beginPath(); c.arc(q[0], q[1], s * .008, 0, 7); c.fill(); });
    // creases + nets
    [[B.GY, 1], [L - B.GY, -1]].forEach(function (g) { var q = P(.5, g[0]); c.fillStyle = '#5aa0ff33'; c.beginPath(); c.arc(q[0], q[1], s * B.GW * 1.15, 0, 7); c.fill(); });
    [[B.GY, -1], [L - B.GY, 1]].forEach(function (g) { var p1 = P(.5 - B.GW, g[0]), p2 = P(.5 + B.GW, g[0] + g[1] * .05), X = Math.min(p1[0], p2[0]), Y = Math.min(p1[1], p2[1]), Wd = Math.abs(p2[0] - p1[0]), Hd = Math.abs(p2[1] - p1[1]);
      c.fillStyle = '#dfe6ee'; c.fillRect(X, Y, Wd, Hd); c.strokeStyle = '#9aa6b5'; c.lineWidth = 1; for (var k = 1; k < 8; k++) line(c, [X + Wd * k / 8, Y], [X + Wd * k / 8, Y + Hd]); c.strokeStyle = '#d8344c'; c.lineWidth = Math.max(2, s * .008); c.strokeRect(X, Y, Wd, Hd); });
    // player slots: metal rim + dark groove (the rods run underneath)
    c.lineCap = 'round'; c.lineJoin = 'round'; B.TR.forEach(function (tr) { function path() { c.beginPath(); tr.p.forEach(function (q, k) { var Q = P(q[0], q[1]); if (k) c.lineTo(Q[0], Q[1]); else c.moveTo(Q[0], Q[1]); }); c.stroke(); }
      c.strokeStyle = '#c3ccd666'; c.lineWidth = s * .017; path(); c.strokeStyle = '#4a556a55'; c.lineWidth = s * .007; path(); });
    // centre-ice serve slot (tiny metal rectangle). The puck blasts up out of it at every face-off.
    var sw = s * .075, sh = s * .022, mg = c.createLinearGradient(m[0] - sw / 2, m[1] - sh, m[0] + sw / 2, m[1] + sh); mg.addColorStop(0, '#f1f4f8'); mg.addColorStop(.5, '#8b95a3'); mg.addColorStop(1, '#d7dde5');
    c.fillStyle = mg; c.fillRect(m[0] - sw / 2 - 2, m[1] - sh / 2 - 2, sw + 4, sh + 4); c.fillStyle = '#05070c'; c.fillRect(m[0] - sw / 2 + 2, m[1] - sh / 2 + 2, sw - 4, sh - 4);
    // players: shadow, stick, jersey, helmet
    for (i = 0; i < 12; i++) { var tr2 = B.TR[i], q = B.pos(tr2, st.u[i]), q = st.o ? [q[0] + st.o[i][0], q[1] + st.o[i][1]] : q, Qp = P(q[0], q[1]), t = tr2.t, fy = (t ? 1 : -1) * (this.team ? -1 : 1), r = B.R * s;
      c.fillStyle = '#0003'; c.beginPath(); c.ellipse(Qp[0] + r * .18, Qp[1] + r * .25, r * 1.02, r * 1.02, 0, 0, 7); c.fill();
      var an = st.a ? st.a[i] : (t ? -1.57 : 1.57), Tw = [q[0] + Math.cos(an) * (B.R * .5 + tr2.sl * .25), q[1] + Math.sin(an) * (B.R * .5 + tr2.sl * .25)], Tq = P(Tw[0], Tw[1]), Bw = P(q[0] + Math.cos(an) * B.R * .4, q[1] + Math.sin(an) * B.R * .4);
      c.strokeStyle = '#0003'; c.lineWidth = r * .32; line(c, [Bw[0] + r * .15, Bw[1] + r * .2], [Tq[0] + r * .15, Tq[1] + r * .2]);
      c.strokeStyle = st.sw === i ? '#fff' : '#3b2a1a'; c.lineWidth = r * .3; line(c, Bw, Tq); c.fillStyle = '#111'; c.beginPath(); c.arc(Tq[0], Tq[1], r * .26, 0, 7); c.fill();
      var jg = c.createRadialGradient(Qp[0] - r * .3, Qp[1] - r * .3, r * .1, Qp[0], Qp[1], r); jg.addColorStop(0, '#fff8'); jg.addColorStop(.35, COL[t]); jg.addColorStop(1, t ? '#1d5fae' : '#b02a40'); c.fillStyle = jg; c.beginPath(); c.arc(Qp[0], Qp[1], r, 0, 7); c.fill();
      c.fillStyle = tr2.k === 'G' ? '#f6f8fb' : '#20242e'; c.beginPath(); c.arc(Qp[0], Qp[1], r * .42, 0, 7); c.fill(); var Hq = P(q[0] + Math.cos(an) * B.R * .55, q[1] + Math.sin(an) * B.R * .55); c.fillStyle = '#fff9'; c.beginPath(); c.arc(Hq[0], Hq[1], r * .14, 0, 7); c.fill();
      if (st.g && st.g[t] === i) { c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.beginPath(); c.arc(Qp[0], Qp[1], r * 1.35, 0, 7); c.stroke(); }
      if (st.c === i) { c.strokeStyle = COL[t]; c.globalAlpha = .45 + .25 * Math.sin(now * 8); c.lineWidth = 3; c.beginPath(); c.arc(Qp[0], Qp[1], r * 1.7, 0, 7); c.stroke(); c.globalAlpha = 1; } }
    // puck: during a face-off it waits in the slot, then blasts up and drops onto the ice
    var pk = P(st.p[0], st.p[1]), pz = st.pz || 0, POP = .55;
    if (pz > POP) { /* still in the slot */ }
    else { var hgt = 0; if (pz > 0) { var u = 1 - pz / POP; hgt = Math.sin(u * Math.PI) * (1 - u * .3); pk = [m[0], m[1]]; if (u < .25) { c.fillStyle = 'rgba(255,255,255,' + (1 - u * 4) * .8 + ')'; c.beginPath(); c.ellipse(m[0], m[1], sw * (.6 + u * 3), sh * (1 + u * 4), 0, 0, 7); c.fill(); } }
      var pr = B.PR * s * (1 + hgt * 1.3); c.fillStyle = 'rgba(0,0,0,' + (.3 - hgt * .15) + ')'; c.beginPath(); c.ellipse(pk[0] + hgt * s * .03, pk[1] + hgt * s * .05, B.PR * s, B.PR * s * .8, 0, 0, 7); c.fill();
      c.fillStyle = '#111'; c.beginPath(); c.arc(pk[0], pk[1] - hgt * s * .09, pr, 0, 7); c.fill(); c.strokeStyle = '#444'; c.lineWidth = 1; c.stroke();
      if (o.trail && !pz) { c.strokeStyle = '#11111133'; c.lineWidth = B.PR * s; o.trail.forEach(function (tp, k) { if (k) line(c, P(o.trail[k - 1][0], o.trail[k - 1][1]), P(tp[0], tp[1])); }); } }
    c.restore();
    // glass dome over the rink: tint, rim, and specular streaks
    var dg = c.createRadialGradient(x0 + w * .35, y0 + h * .3, s * .1, x0 + w / 2, y0 + h / 2, h * .62); dg.addColorStop(0, '#ffffff10'); dg.addColorStop(.8, '#bfe0ff12'); dg.addColorStop(1, '#bfe0ff40');
    c.fillStyle = dg; rr(c, x0 - s * .035, y0 - s * .035, w + s * .07, h + s * .07, s * .15); c.fill();
    c.strokeStyle = '#d8ecff66'; c.lineWidth = Math.max(2, s * .012); rr(c, x0 - s * .04, y0 - s * .04, w + s * .08, h + s * .08, s * .16); c.stroke();
    c.strokeStyle = '#ffffff40'; c.lineWidth = s * .025; c.beginPath(); c.ellipse(x0 + w * .5, y0 + h * .5, w * .46, h * .46, 0, Math.PI * 1.08, Math.PI * 1.32); c.stroke();
    c.strokeStyle = '#ffffff22'; c.lineWidth = s * .012; c.beginPath(); c.ellipse(x0 + w * .5, y0 + h * .5, w * .4, h * .4, 0, Math.PI * 1.12, Math.PI * 1.25); c.stroke();
    c.strokeStyle = '#ffffff18'; c.lineWidth = s * .03; c.beginPath(); c.ellipse(x0 + w * .5, y0 + h * .5, w * .44, h * .46, 0, Math.PI * .1, Math.PI * .22); c.stroke();
  };
  function line(c, a, b) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  // touch -> intents. send(m) gets {t:'grab',i} {t:'drag',x,y} {t:'rel'} {t:'tap'} {t:'flick',dx,dy,sp} in rink coords
  // v0.9.101 THUMB PRECISION: thumb-down inside this radius (rink widths) of a teammate grabs exactly him; outside it auto-grabs the teammate closest to the puck (next closest if another hand holds him). ?thumb=precise|medium|wide, chip on the phone.
  var TH = { precise: .045, medium: .09, wide: .16 }, THN = { precise: 'Precise', medium: 'Medium', wide: 'Wide' }, FLICK_MIN = .045;
  var Thumb = root.BubbleThumb = { mode: function () { var m = /[?&]thumb=(precise|medium|wide)/.exec(location.search); if (m) return m[1]; try { m = localStorage.getItem('bh-thumb'); } catch (e) {} return TH[m] ? m : 'medium'; }, set: function (m) { try { localStorage.setItem('bh-thumb', m); } catch (e) {} paintTh(); }, r: function () { return TH[Thumb.mode()]; }, FLICK_MIN: FLICK_MIN };
  var thChip = null; function paintTh() { if (thChip) thChip.textContent = '\u261D Thumb: ' + THN[Thumb.mode()]; }
  function mkThChip() { if (thChip || !document.body) return; thChip = document.createElement('button'); thChip.id = 'bhThumbChip';
    thChip.style.cssText = 'position:fixed;right:8px;top:calc(env(safe-area-inset-top,0px) + 206px);z-index:60;font:600 12px system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.35);border-radius:14px;padding:5px 10px;opacity:.85';
    thChip.addEventListener('pointerdown', function (e) { e.stopPropagation(); }, true); thChip.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
    thChip.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var ks = ['precise', 'medium', 'wide']; Thumb.set(ks[(ks.indexOf(Thumb.mode()) + 1) % 3]); }); document.body.appendChild(thChip); paintTh(); }
  function Gestures(el, V, getSt, send) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mkThChip); else mkThChip();
    var FING = B.FING = B.FING || { px: (function () { var m = String(location.search || '').match(/[?&]fingoff=(-?[\d.]+)/); return m ? parseFloat(m[1]) : 56; })() };   // v0.9.109: aim point sits above the thumb
    function pick(X, Y, raw) { if (V.unrot) { var u = V.unrot(X, Y); X = u[0]; Y = u[1]; } if (!raw && FING.px) { V.touchPx = [X, Y]; Y -= FING.px; V.aimPx = [X, Y]; } else { V.touchPx = [X, Y]; V.aimPx = [X, Y]; } var w = V.pick && V.pick(X, Y); return w || V.s2w(X, Y); }
    var id = null, pts = [], t0 = 0, start = null, goalieT = null, gv = null, GSWIPE = 1.1;   // strip finger speed (rink widths/s) that triggers a goalie reach
    // goalie strip spans 2x the net, centred; finger travel maps 2:1 so the strip ends put the goalie a hair past each post
    function gmap(x) { var k = (B.GW + .006) / (2 * B.GW); return .5 + Math.max(-2 * B.GW, Math.min(2 * B.GW, x - .5)) * k; }
    var ML = root.BubbleMoveLog, plen = 0;   // v0.9.19 move report hooks (no-ops unless the log is on)
    el.addEventListener('pointerdown', function (e) { if (id !== null) { if ((ML = root.BubbleMoveLog) && ML.on) { ML.down({ multi: 1, best: -1 }); ML.up({ kind: 'tap', dur: 0, path: 0, sp: 0, vx: 0, vy: 0 }); } send({ t: 'tap' }); return; } id = e.pointerId; var w = pick(e.clientX, e.clientY), st = getSt(); t0 = performance.now(); start = w; pts = [[w[0], w[1], t0]];
      // goalie strip: touches behind your own goal line (the edge nearest you) slide your goalie; he never leaves his line
      var gl = V.team ? B.GY : B.L - B.GY, behind = (V.team ? w[1] < gl - .015 : w[1] > gl + .015) && Math.abs(w[0] - .5) < 2 * B.GW + .01, gi = V.team * 6;
      if (behind && !V.horiz && (!V.allow || V.allow.indexOf(gi) >= 0)) { var gq = B.pos(B.TR[gi], .5); goalieT = gq[1]; gv = { x: w[0], y: w[1], t: t0, rt: 0 }; if ((ML = root.BubbleMoveLog) && ML.on) { plen = 0; ML.down({ goalie: 1, best: gi }); } send({ t: 'grab', i: gi }); send({ t: 'drag', x: gmap(w[0]), y: goalieT }); return; } goalieT = null; plen = 0;
      var best = -1, bd = 9, THR = Thumb.r();
      if (st) {
        if (B.pickTeammate && B.REGRAB && B.REGRAB.nat) {
          var pk = B.pickTeammate(st, w, V.team, V.allow, { incGoalie: 1 });
          best = pk.i; bd = pk.d;
        } else {
          for (var i = V.team * 6; i < V.team * 6 + 6; i++) { if (V.allow && V.allow.indexOf(i) < 0) continue; var q = B.pos(B.TR[i], st.u[i]); if (st.o) q = [q[0] + st.o[i][0], q[1] + st.o[i][1]]; var d = Math.hypot(q[0] - w[0], q[1] - w[1]); if (d < bd) { bd = d; best = i; } }
        }
      }
      /* v0.9.117 selrule: nearest natural centre always wins (no puck-closest fallback) */ var snag = 0; if (st && (best < 0 || bd > THR) && !(B.F117 && B.F117.selrule > 0 && best >= 0)) { var mh = V.myHand ? V.myHand() : -1, pk = st.p, ab = -1, ad = 9, pass2;   // outside the thumb radius: the teammate closest to the puck, skipping anyone another hand holds
        for (pass2 = 0; pass2 < 2 && ab < 0; pass2++) for (i = V.team * 6; i < V.team * 6 + 6; i++) { if (V.allow && V.allow.indexOf(i) < 0) continue; if (B.TR[i].k === 'G') continue; if (st.dn && st.dn[i] > 0) continue;
          if (!pass2 && st.g) { var heldO = false; for (var hh = 0; hh < st.g.length; hh++) if (st.g[hh] === i && hh !== mh) heldO = true; if (heldO) continue; }
          var q3 = (B.REGRAB && B.REGRAB.nat && B.natCentre) ? B.natCentre(st, i) : B.pos(B.TR[i], st.u[i]); if (!(B.REGRAB && B.REGRAB.nat) && st.o) q3 = [q3[0] + st.o[i][0], q3[1] + st.o[i][1]]; var dp = Math.hypot(q3[0] - pk[0], q3[1] - pk[1]); if (dp < ad) { ad = dp; ab = i; } }
        if (ab >= 0) { best = ab; snag = (st.c < 0 || (st.c < 6 ? 0 : 1) !== V.team) ? 1 : 0; } else if (bd > THR) best = -1; }
      if ((ML = root.BubbleMoveLog) && ML.on) ML.down({ best: best, bd: bd < .1 ? bd : (best >= 0 && st ? Math.hypot(B.pos(B.TR[best], st.u[best])[0] - w[0], B.pos(B.TR[best], st.u[best])[1] - w[1]) : 0), snag: snag, pd: st ? Math.hypot(st.p[0] - w[0], st.p[1] - w[1]) : 0 }); send({ t: 'grab', i: best, snag: snag }); send({ t: 'drag', x: w[0], y: w[1] }); });
    el.addEventListener('pointermove', function (e) { if (e.pointerId !== id) return; var w = pick(e.clientX, e.clientY), n = performance.now(); if (goalieT != null) { send({ t: 'drag', x: gmap(w[0]), y: goalieT + (w[1] - gv.y) }); var gdt = (n - gv.t) / 1000; if (gdt > .006) { var gvx = (w[0] - gv.x) / gdt; if (Math.abs(gvx) > GSWIPE && n - gv.rt > 400) { gv.rt = n; gv.rc = 1; send({ t: 'reach', d: gvx }); } gv.x = w[0]; gv.t = n; } return; } var lp = pts[pts.length - 1]; if (lp) plen += Math.hypot(w[0] - lp[0], w[1] - lp[1]); pts.push([w[0], w[1], n]); if (pts.length > 30) pts.shift(); if (!this.lt || n - this.lt > 30) { this.lt = n; send({ t: 'drag', x: w[0], y: w[1] }); } });
    function up(e) { if (e.pointerId !== id) return; id = null; if (goalieT != null) { goalieT = null; if ((ML = root.BubbleMoveLog) && ML.on) { ML.up({ kind: 'goalie', dur: (performance.now() - t0) / 1000, path: 0, sp: 0, vx: 0, vy: 0, reach: gv.rc }); } send({ t: 'rel' }); return; } var n = performance.now(), rec = pts.filter(function (p) { return n - p[2] < 120; }); var w = pick(e.clientX, e.clientY), moved = Math.hypot(w[0] - start[0], w[1] - start[1]);
      send({ t: 'rel' });
      var mlI = (ML = root.BubbleMoveLog) && ML.on ? { dur: (n - t0) / 1000, path: plen + Math.hypot(w[0] - (pts[pts.length - 1] || w)[0], w[1] - (pts[pts.length - 1] || w)[1]), sp: 0, vx: 0, vy: 0 } : null;
      var trav = pts.length > 1 ? Math.hypot(w[0] - pts[Math.max(0, pts.length - 4)][0], w[1] - pts[Math.max(0, pts.length - 4)][1]) : 0;   // v0.9.101: small movements stay taps (backwards-tap fix)
      if (n - t0 < 260 && moved < .035) { if (mlI) { mlI.kind = 'tap'; ML.up(mlI); } send({ t: 'tap', x: start[0], y: start[1] }); return; }
      var fl = false; if (rec.length < 2) rec = pts.slice(-3); if (rec.length >= 2) { var a = rec[0], b = rec[rec.length - 1], dt = Math.max(.016, (b[2] - a[2]) / 1000), dx = (b[0] - a[0]) / dt, dy = (b[1] - a[1]) / dt, sp = Math.hypot(dx, dy); if (mlI) { mlI.sp = sp; mlI.vx = dx; mlI.vy = dy; } if (sp > .9 && Math.max(trav, Math.hypot(b[0] - a[0], b[1] - a[1])) >= FLICK_MIN) { fl = true; send({ t: 'flick', dx: dx, dy: dy, sp: Math.min(3.4, Math.max(.8, sp * .5)), len: Math.max(moved, trav) }); } }
      if (!fl && moved >= .05) {   // v0.9.117: a forward flick that stops short of the release threshold = fake shot (swing-and-reset, the goalie bites)
        var fpk = 0, fdx = 0, fdy = 0; for (var fk = 1; fk < pts.length; fk++) { var fa = pts[fk - 1], fb = pts[fk], fdt = Math.max(.008, (fb[2] - fa[2]) / 1000), fvx = (fb[0] - fa[0]) / fdt, fvy = (fb[1] - fa[1]) / fdt, fs = Math.hypot(fvx, fvy); if (n - fb[2] < 400 && fs > fpk) { fpk = fs; fdx = fvx; fdy = fvy; } }
        if (fpk >= (B.FAKE_MINSP || .55) && fdy * (V.team ? 1 : -1) > 0 && Math.abs(fdy) > Math.abs(fdx) * .5) { send({ t: 'fake', dx: fdx, dy: fdy, len: moved }); fl = 'fake'; } }
      if (!fl && moved < .05 && n - t0 < 600) { send({ t: 'tap', x: start[0], y: start[1] }); fl = 'tap'; }   // v0.9.101: a wobbly tap is still a tap, never a random-direction pass
      if (mlI) { mlI.flick = fl; mlI.kind = fl ? 'flick' : moved < .035 ? 'hold' : mlI.dur < .5 && mlI.sp > .3 ? 'flick' : 'drag'; ML.up(mlI); } }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    // thumb point for the phone's held-player cue (visual only)
    el.addEventListener('pointerdown', function (e) { if (e.pointerId === id) V.thumb = pick(e.clientX, e.clientY); }); el.addEventListener('pointermove', function (e) { if (e.pointerId === id) V.thumb = pick(e.clientX, e.clientY); });
    function tclr(e) { if (id === null) V.thumb = null; } el.addEventListener('pointerup', tclr); el.addEventListener('pointercancel', tclr);
  }
  root.BubbleView = View; root.BubbleGestures = Gestures; root.BubbleCOL = COL;
})(window);


/* ---- view3d_v09141.js ---- */
/* v0.9.102: copy of view3d_v0999.js; frameAt() now interpolates the recorded net body np (was dropped -> replays drew a null net). */
// v0.9.66: stride swing cut + leg extension clamp (feet under body), compact/shorter knockdown (KDV), fighters never pegged.
// v0.9.65: UPRIGHT (spine/hip lean cap, no root pitch), CAMG camera guard (room box, boards/glass/player clearance), FSTART fight opener (stick released at f15 as physics prop), FTLEG fighter footwork.
/* v0.9.64 (view): Justin's five separate pose files (Animations/Skater/Hockey_Pose_<name>_v01.blend, frame 1, ZTP_Rig + Stick_Rig) replace the
   HockeyPlayerPoses.blend stills: HP_*_v03.json (index_v0963.json). Casual -> HP_glide (idle / glide base), ReachHigh -> HP_reachHigh (high catch / jump),
   PuckDown -> HP_puckDown (after a catch + NEW carrier control layer PCTL: the puck carrier blends partly into puckDown while he holds it, ?pctl=0 off),
   SlapShotWindup -> HP_slapWind, SlapShotFollowThrough -> HP_slapFire (shot windup -> follow via ALIAS). Same rig + bone names as v02, so missing v03 files
   fall back to nothing new. Rig + 5 one-frame actions also in anim/poses_v01/Hockey_Poses_v01.glb (meshopt, reference). Copy of view3d_v0962.js. */
/* v0.9.62 (view): stick attached to Hand_R per pose (HP_*_v02.json stick.bones), blended with the body poses; see STICK-IN-HAND. */
/* v0.9.61 (view): Justin's HockeyPlayerPoses.blend frames 1-5 (HockeyPlayer_012_rig, evaluated/baked pose) in anim/poses_v01 via index_v0961.json:
   HP_glide (base skating upper body for every skater; procedural strides stay on the legs; ?glide=0 off), HP_reachHigh (high catch + small jump
   held until landing; also pegjump launch/air), HP_puckDown (blends straight in from reachHigh after the catch, no in-between yet),
   HP_slapWind (shot windup + impact hold), HP_slapFire (shot follow). Lefty-authored; ?hand=R|mix mirror unchanged. Copy of view3d_v0960.js. */
/* v0.9.60 (view): post-goal settle uses a smooth ~3.5 s continuous arena pan (skaters skate back)
   instead of short random-angle cine shots, then eases back to play view; skippable via existing
   skipCinema / tap. Temporary DEV rink-board ads: plain text "Your business here" on two premium
   long-side dasher spots (generic sans font, no logo); ?ad=0 turns them off. Built on v0.9.59. */
/* v0.9.59 (view): goal / highlight replay records full pose state per frame (goalie move gm +
   blend weights + head look, body facing fa, knockdown dn/kd, lunge ln, reach gr, smother gsm,
   high-catch hc, shot hook sht, fx) and plays it back so save animations match live. Replay no
   longer re-aims the goalie from the puck alone. Helmet props and hail-mary dives also run off
   the recorded knockdown / motion during replay. Copy of view3d_v0957.js. */
/* v0.9.52 (view): procedural LEG LAYER on top of any pose (skaters + goalies), live, in replays and highlights.
   Authored poses = upper body, feet square and directly under the player. Each frame, after the clips / BH_POSE_HOOK, the leg bones
   (Thigh/Shin/Foot/Toe _L/_R) are pulled to the captured square stance and then driven by the player's motion:
   stride (alternating kick-back + push, length and cadence scale with speed, forward lean on Hips), small shuffle steps at low speed,
   glide when coasting, crossover hint on hard turns, hockey-stop stance + snow spray on sharp decel. Goalies: shuffle / butterfly from lateral speed.
   Tunables: R3.LEGS (root.BH_LEGS). ?legs=0 = v0.9.48 behaviour. Pose library: anim/poses_v01/index.json + HP_<label>_v01.json (see applyPose).
   Copy of view3d_v0948.js. */
/* v0.9.48 (view): highlight cinema on TV AND phones (same view, no mirroring).
   - Event recorder runs on both devices from snapshot counters (fx check/bigcheck/knockdown/poke, rx glass, fight KO, score, st.ev extras);
     clips are 30 fps, capped at HL.cap (30) for the whole game, lowest score dropped; a per-stretch list feeds whistle replays.
   - Whistle/stoppage (st.wh++ that is not a period end or fight start): 1-2 best clips of that stretch, ~3 s each at 0.5x around the moment.
   - Period end: intermission montage (behind the glass, low corner, overhead swoop, end glass) aimed at the players, until the break ends.
   - Game end: reel also starts on phones (st.ov >= 0); the moment itself plays in slow motion. Tap (phone or TV) skips any of these.
   - Generic pose hook: root.BH_POSE_HOOK(r3, {mode, kind, t, k, players}) is called each frame of a replay/intermission (no-op by default).
   Copy of view3d_v0946.js. */
/* v0.9.43 (view): players 20% smaller (?pscale= default 1.2, visual only); goalies now use the animated player model posed from Justin's 3 hand-posed goalie
   poses (anim/goalie_v01: ready, lowL, lowR; evaluated from ReadyStance.blend with leg IK baked), blending toward the near post's low pose by the puck's lateral
   offset and threat in his half (~0.2 s smoothing). Visual only; pegs fallback unchanged; ?gpose=0 keeps the old goalie proxy. Copy of view3d_v0942.js. */
/* v0.9.42 (view): fight camera half as far (?fcam= distance scale, default 0.5), fighters slowly circle each other (faster during exchanges) with a lagged,
   damped camera that keeps them side-on, light blood spray on hits once a fighter is below ~30% balance (?blood=0 or ?family=1 turns it off; the kit has no
   content-mode flag yet), and the other 10 players mill about near their spots facing the fight instead of freezing. Copy of view3d_v0941.js. */
/* v0.9.46: replays and fight cinematics on the phone were left/right mirrored against the TV. Root cause: the phone's portrait View
   (x right, y down) was a REFLECTION of the TV's landscape View (screen = rink y,x), and the 3D group was mirrored (G.scale.z = -1)
   to match it, so every perspective camera on the phone (replays, moments, fights) showed a mirror image of the TV world.
   Fix: view_v0946.js flips x in portrait so the phone is the TV rotated 90deg, and the phone group is no longer mirrored.
   v0.9.41: same as view3d_v0940.js plus cineCam (shot director: bar dolly, orbit, ice drift, over-the-jumbotron, corner pan) replacing domeCam when the host passes opt.cine. */
/* BUBBLE HOCKEY v0.4 - Three.js renderer. Gameplay/physics stay 2D (sim.js). The 2D View (view.js) still owns the
   screen<->rink mapping for touches; the default orthographic top-down camera is built from that same mapping, so it
   looks exactly like the old 2D view. Rink coords (x across 0..1, y along 0..L, h up) -> group-local (y, h, x).
   Phones mirror the group (scale.z = -1) because the portrait mapping is a reflection of the landscape one.
   Goals: fireworks + banner + crowd flash, then a cinematic replay of recorded history (low tracking cam, ice-level
   side cam and net-cam at ~20% speed), then back to top-down for the faceoff serve. */
(function (root) {
  'use strict';
  var B = root.Bubble, COLS = [0xff5a6e, 0x3aa8ff], L = B.L;
  function R3(canvas, V, opt) {
    opt = opt || {}; this.V = V; this.phone = !!opt.phone; this.cv = canvas;
    var g = this.gl = new THREE.WebGLRenderer({ canvas: canvas, antialias: true }); g.setPixelRatio(Math.min(this.phone && ANIM ? AVP.T[AVP.start].pr : 2, devicePixelRatio || 1)); g.setClearColor(0x0c1226); if (root.Perf) root.Perf.wrap(g, 'render', 'r');
    var sc = this.scene = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x445066, .55)); var dl = new THREE.DirectionalLight(0xffffff, .55); dl.position.set(.6, 3, 1.2); sc.add(dl);
    var G = this.G = new THREE.Group(); sc.add(G);   // v0.9.46: no phone mirror; the portrait View is now a rotation of the TV's
    this.ortho = new THREE.OrthographicCamera(0, 1, 0, -1, .01, 50); this.persp = new THREE.PerspectiveCamera(52, 1, .005, 40);
    this.build(); if (!this.phone) { this.buildRoom(); this.bc = new THREE.PerspectiveCamera(38, 16 / 9, .02, 60); this.dof = new DOF(g); }
    this.camMode = 'bcast'; this.dofOn = true; this.hist = []; this.clock = 0; this.rep = null; this.sc = null; this.fw = []; this.trail = [];
    this.dom(); this.held = -1;
  }
  function L3(x, y, h) { return new THREE.Vector3(y, h || 0, x); }   // rink -> group-local
  R3.prototype.build = function () {
    var G = this.G, mat = function (c, o) { return new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {})); };
    // ice texture: markings, track grooves, serve slot
    var CW = 2048, CH = 1024, cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; var c = cv.getContext('2d');
    var P = function (x, y) { return [y / L * CW, x * CH]; }, S = CH;
    var gr = c.createLinearGradient(0, 0, CW, 0); gr.addColorStop(0, '#e3ecf7'); gr.addColorStop(.5, '#f5f9fd'); gr.addColorStop(1, '#e3ecf7'); c.fillStyle = gr; c.fillRect(0, 0, CW, CH);
    function ln(a, b, col, w) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    ln(P(0, L / 2), P(1, L / 2), '#d8344c', S * .012); [B.BL, L - B.BL].forEach(function (y) { ln(P(0, y), P(1, y), '#2f6fd1', S * .016); }); [B.GY, L - B.GY].forEach(function (y) { ln(P(0, y), P(1, y), '#d8344c', S * .005); });
    var m = P(.5, L / 2); c.strokeStyle = '#2f6fd1'; c.lineWidth = S * .005; c.beginPath(); c.arc(m[0], m[1], S * .1, 0, 7); c.stroke();
    [[.25, .36], [.75, .36], [.25, L - .36], [.75, L - .36]].forEach(function (f) { var q = P(f[0], f[1]); c.strokeStyle = '#d8344c88'; c.beginPath(); c.arc(q[0], q[1], S * .075, 0, 7); c.stroke(); c.fillStyle = '#d8344c'; c.beginPath(); c.arc(q[0], q[1], S * .008, 0, 7); c.fill(); });
    [B.GY, L - B.GY].forEach(function (y, k) { var q = P(.5, y); c.fillStyle = '#5aa0ff44'; c.beginPath(); c.arc(q[0], q[1], S * B.GW * 1.2, k ? Math.PI / 2 : -Math.PI / 2, k ? Math.PI * 1.5 : Math.PI / 2); c.fill(); });
    c.lineCap = 'round'; c.lineJoin = 'round'; B.TR.forEach(function (tr) { function path(col, w) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); tr.p.forEach(function (q, k) { var Q = P(q[0], q[1]); if (k) c.lineTo(Q[0], Q[1]); else c.moveTo(Q[0], Q[1]); }); c.stroke(); }
      path('#c3ccd6aa', S * .017); path('#3a4558aa', S * .008); });
    var sw = S * .016, sl = S * .08; m = [Math.round(L / 2 / L * CW), Math.round(.5 * CH)]; c.fillStyle = '#aab3bf'; c.fillRect(m[0] - sw / 2 - 3, m[1] - sl / 2 - 3, sw + 6, sl + 6); c.fillStyle = '#05070c'; c.fillRect(m[0] - sw / 2, m[1] - sl / 2, sw, sl);
    // round the ice corners to the boards (r = .12 units) so nothing pokes past the arena model's corner boards
    c.globalCompositeOperation = 'destination-in'; var rc = .12 * CH; c.beginPath(); c.moveTo(rc, 0); c.arcTo(CW, 0, CW, CH, rc); c.arcTo(CW, CH, 0, CH, rc); c.arcTo(0, CH, 0, 0, rc); c.arcTo(0, 0, CW, 0, rc); c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over';
    var tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    var ice = new THREE.Mesh(new THREE.PlaneGeometry(L, 1), new THREE.MeshLambertMaterial({ map: tex, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })); ice.rotation.x = -Math.PI / 2; ice.position.set(L / 2, 0, .5); G.add(ice);
    // boards (rounded rect ring) + yellow kickplate + cabinet
    function rr(w, h, r, x, y) { var s = new THREE.Shape(); s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
    function ring(pad, th, hgt, col, y0) { var o = rr(L + 2 * (pad + th), 1 + 2 * (pad + th), .14 + pad + th, -pad - th, -pad - th), hole = rr(L + 2 * pad, 1 + 2 * pad, .12 + pad, -pad, -pad); o.holes.push(hole);
      var geo = new THREE.ExtrudeGeometry(o, { depth: hgt, bevelEnabled: false }), me = new THREE.Mesh(geo, mat(col)); me.rotation.x = Math.PI / 2; me.position.y = y0 + hgt; G.add(me); return me; }
    var proc = [ring(0, .03, .07, 0xf6f8fb, 0), ring(-.004, .012, .018, 0xf2c230, 0), ring(.03, .1, .02, 0x24356a, -.0)];
    var cab = new THREE.Mesh(new THREE.BoxGeometry(L + .5, .3, 1.5), mat(0x18244a)); cab.position.set(L / 2, -.16, .5); G.add(cab); proc.push(cab);
    this.proc = proc; this.loadArena(proc); this.buildAds(); if (ANIM) { this.loadAnim(); this.loadPoses(); } else if (!CYL.on) this.loadSkaters();
    // nets: red frame + translucent mesh box
    var self = this; this.nets = [];
    // model hook: window.BubbleNetModel(side, dims) may return a Group with children named 'post_l', 'post_r', 'crossbar' (metal) and 'mesh' (soft, wobbles); origin on the goal line centre, +x into the net
    [[B.GY, -1], [L - B.GY, 1]].forEach(function (gq, side) { var n = new THREE.Group(), red = mat(0xd8344c), d = .05 * gq[1], hh = .045, custom = root.BubbleNetModel ? root.BubbleNetModel(side, { depth: (B.BOX && B.BOX.ND) || .07, height: (B.NETS && B.NETS.h) || hh, halfWidth: B.GW }) : null;   // v0.9.152: real sim dims (the GLB net is auto-calibrated to them)
      if (custom) { custom.scale.x *= gq[1]; n.add(custom); n.userData.mesh = custom.getObjectByName('mesh'); if (custom.userData && custom.userData.glbNet) n.userData.noStretch = 1; } else {
      [-B.GW, B.GW].forEach(function (z, k) { var post = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, hh, 8), red); post.name = k ? 'post_r' : 'post_l'; post.position.set(0, hh / 2, z); n.add(post); });
      var bar = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, B.GW * 2, 8), red); bar.name = 'crossbar'; bar.rotation.x = Math.PI / 2; bar.position.set(0, hh, 0); n.add(bar);
      var mg = new THREE.BoxGeometry(Math.abs(d), hh, B.GW * 2); mg.translate(Math.abs(d) / 2, hh / 2, 0); var mesh = new THREE.Mesh(mg, new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: .35, side: THREE.DoubleSide })); mesh.name = 'mesh'; mesh.scale.x = gq[1]; n.add(mesh); n.userData.mesh = mesh; }
      /* v0.9.152: the red goal-light beacons on the nets are gone (n.userData.light stays undefined; every consumer null-checks it). Goal celebration = the end-board strobe strip (see SR152 / flash block at the end of this file). */
      n.position.copy(L3(.5, gq[0])); G.add(n); self.nets.push(n); });
    // players: solid team-colour cylinders + stick + blade; blob shadow
    this.pl = B.TR.map(function (tr) { var p = new THREE.Group(); man(p, COLS[tr.t], tr.k === 'G'); if (CYL.on) cyl(p, COLS[tr.t], tr.k === 'G');
      var len = B.R * .5 + tr.sl * .25, st = new THREE.Mesh(new THREE.BoxGeometry(len, .008, .009), mat(0x5a3a1c)); st.position.set(len / 2, .012, 0); p.add(st);
      var bl = new THREE.Mesh(new THREE.BoxGeometry(.012, .012, .03), mat(0x111111)); bl.position.set(len, .008, -.008); p.add(bl);
      var sh = new THREE.Mesh(new THREE.CircleGeometry(B.R * .62, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .18 })); sh.rotation.x = -Math.PI / 2; sh.position.set(.006, .001, .006); p.add(sh);
      p.userData.stick = st; p.userData.blade = bl; p.userData.len = len;
      // controller ring in the grabbing person's colour; the gap inside it (body edge to inner radius) is kept free for a future health ring
      var rg = new THREE.Mesh(new THREE.RingGeometry(B.R * .85, B.R * 1.05, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .95, depthWrite: false })); rg.rotation.x = -Math.PI / 2; rg.position.y = .0025; rg.visible = false; p.add(rg); p.userData.ring = rg; G.add(p); return p; });
    var pk = this.puck = new THREE.Mesh(new THREE.CylinderGeometry(B.PR, B.PR, .012, 20), mat(0x111111)); G.add(pk); /* v0.9.57: full-size puck again, v0.9.55 rim removed */
    var gm = new THREE.SpriteMaterial({ map: dotTex('rgba(150,220,255,1)'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); this.glow = new THREE.Sprite(gm); this.glow.scale.set(.09, .09, 1); G.add(this.glow);
    // trail + fireworks + held-player particles share one Points buffer
    this.NP = 900; var pg = new THREE.BufferGeometry(); this.pPos = new Float32Array(this.NP * 3); this.pCol = new Float32Array(this.NP * 3); pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    this.pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .018, vertexColors: true, map: dotTex('#fff'), transparent: true, depthWrite: false })); this.pts.frustumCulled = false; G.add(this.pts); this.parts = [];
    this.NF = this.phone ? 140 : 700; var fg = new THREE.BufferGeometry(); this.fPos = new Float32Array(this.NF * 3); this.fCol = new Float32Array(this.NF * 3); fg.setAttribute('position', new THREE.BufferAttribute(this.fPos, 3)); fg.setAttribute('color', new THREE.BufferAttribute(this.fCol, 3));
    this.fpts = new THREE.Points(fg, new THREE.PointsMaterial({ size: .02, vertexColors: true, map: dotTex('#fff'), transparent: true, depthWrite: false })); this.fpts.frustumCulled = false; G.add(this.fpts); this.fl = []; this.fsp = 0;
  };
  // simple beefy proxy skater: radius ~B.R/2, height .05 (legs, pants, jersey torso, shoulders, helmet head). Goalie gets pads.
  // v0.9.20 temporary look (?cyl=0 = v0.9.19 proxies/skaters): plain team cylinder, flat white facing wedge on top (engine-chosen facing, sim fa), straight stick from the centre toward the puck
  var HP012 = /[?&]hp012(=1)?(&|$)/.test(location.search);   // v0.9.27 dev flag: Justin's rig 012 + mocap clips (implies ?cyl=0)
  // v0.9.37 ANIM: rig ZTP_Rig_v03 mocap clips from anim/v01 (idle_ready, skate_stride_loop, faceoff_draw, onetimer_slap, body_check) on the TV by default.
  // ?anim=0 = the v0.9.36 look (cylinders). v0.9.38: phones (pad.html) load GLTFLoader too (see AVP safeguards). Missing model -> old skater loaders.
  var ANIM = !/[?&]anim=0/.test(location.search) && !HP012 && !!(window.THREE && THREE.GLTFLoader);
  // v0.9.38 phones: pad.html loads GLTFLoader too, so phones get the mocap players everywhere (live, replays, cinematics). Graduated quality,
  // biased to full: tier 0 full (pr 1.5) > 1 pr 1.0 > 2 only the AVP.near skaters nearest the puck animated, rest pegs > 3 pr .75 all pegs.
  // Step down after AVP.bad 1 s windows under AVP.lo fps, step back up after AVP.good windows over AVP.hi. Logged to console + localStorage
  // 'bh-anim-perf' + Perf.cur.anim (minikit perf log). ?anim=0 off, ?avtier=N pins a tier.
  var ZQ = (window.ZTP && ZTP.quality) || null;   // shared minikit/quality.js tier (high/medium/low/minimal = AVP.T[0..3]); ?q= pins, remembered per device
  var AVP = { T: [{ pr: 1.5, n: 12 }, { pr: 1, n: 12 }, { pr: 1, n: 12 }, { pr: .75, n: 0 }] /* v0.9.164: tier 2 keeps full models on all skaters (was n 6, far skaters became pegs) */, warm: 3,
    pin: ZQ && ZQ.pinned ? ZQ.idx : (location.search.match(/[?&]avtier=(\d)/) || [])[1] };
  AVP.start = AVP.pin != null ? +AVP.pin : (ZQ ? ZQ.idx : 0);
  /* v0.9.165: a remembered 'minimal' tier (localStorage ztp-quality) started phones on all-peg skaters and only steps up after
     6 windows over 50 fps. Unless the tier is pinned (?q= / ?avtier=), phones start no lower than tier 2 (full models on every skater). */
  if (AVP.pin == null && AVP.start > 2) AVP.start = 2;
  // v0.9.39: ?rspd= replay speed vs v0.9.38 (default .5 = half speed; also slows mocap playback during replays). ?pscale= player model size (default 1.5, visual only).
  var RSPD = Math.max(.1, Math.min(2, parseFloat((location.search.match(/[?&]rspd=([\d.]+)/) || [])[1]) || .5)), PSC = Math.max(.5, Math.min(3, parseFloat((location.search.match(/[?&]pscale=([\d.]+)/) || [])[1]) || 1.2));
  var CYL = { on: !/[?&]cyl=0/.test(location.search) && !HP012 && !ANIM, h: .04 * PSC, r: .5 * PSC, mark: .75 };
  function cyl(p, col, goalie) { while (p.children.length) p.remove(p.children[0]); var r = B.R * CYL.r, c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, CYL.h, 20), new THREE.MeshLambertMaterial({ color: goalie ? new THREE.Color(col).lerp(new THREE.Color(0xffffff), .35) : col })); c.position.y = CYL.h / 2; p.add(c); p.userData.cm = c.material;
    var fm = new THREE.Group(), w = new THREE.Mesh(new THREE.CircleGeometry(r * CYL.mark, 3), new THREE.MeshBasicMaterial({ color: 0xffffff })); w.rotation.x = -Math.PI / 2; w.scale.set(1.25, .7, 1); fm.add(w); fm.position.y = CYL.h + .0015; p.add(fm); p.userData.fm = fm; p.userData.body = []; }
  // v0.9.21 3D check wedge (TV + phone 3D): feathered red cone on the ice from the checker toward the hit, fades over CHKW.ms
  var CHKW = { ms: 380, len: .2, spread: 1.0, op: .9 }, chkTex = null;
  function chkTexture() { if (chkTex) return chkTex; var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d'); g.filter = 'blur(5px)'; var gr = g.createRadialGradient(8, 64, 0, 8, 64, 120); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,40,40,.95)'); gr.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(8, 64); g.lineTo(124, 10); g.lineTo(124, 118); g.closePath(); g.fill(); chkTex = new THREE.CanvasTexture(c); return chkTex; }
  function man(p, col, goalie, opa) { var M = function (c) { return new THREE.MeshLambertMaterial(opa ? { color: c, transparent: true, opacity: opa, depthWrite: false } : { color: c }); }, r = B.R * .5, dark = M(0x1a1d26), jer = M(col);
    [-1, 1].forEach(function (sd) { var lg = new THREE.Mesh(new THREE.BoxGeometry(r * .55, .018, r * (goalie ? .8 : .55)), goalie ? M(0xeeeeee) : dark); lg.position.set(0, .009, sd * r * .45); p.add(lg); });
    var pant = new THREE.Mesh(new THREE.CylinderGeometry(r * .85, r * .8, .008, 14), dark); pant.position.y = .022; p.add(pant);
    var tor = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.0, r * .85, .016, 14), jer); tor.position.y = .034; p.add(tor);
    var sh = new THREE.Mesh(new THREE.SphereGeometry(r * 1.0, 14, 8, 0, 7, 0, Math.PI / 2), jer); sh.scale.y = .45; sh.position.y = .042; p.add(sh);
    var hd = new THREE.Mesh(new THREE.SphereGeometry(r * .5, 12, 10), M(goalie ? 0xf2f2f2 : 0x20242e)); hd.position.y = .05 - r * .45; p.add(hd);
    p.userData.body = p.children.slice(); if (PSC !== 1) p.userData.body.forEach(function (o) { o.position.multiplyScalar(PSC); o.scale.multiplyScalar(PSC); });
    // v0.9.99: the proxy glove-grab (jersey box + dark glove sphere) is a skater-only placeholder. A goalie never gets one (it used to float above him, v0.9.66-v0.9.98).
    p.userData.arm = null; if (!goalie) { var arm = new THREE.Group(), ab = new THREE.Mesh(new THREE.BoxGeometry(r * .45, .022, r * .45), jer), gl = new THREE.Mesh(new THREE.SphereGeometry(r * .42, 8, 6), dark); ab.position.y = .011; gl.position.y = .024; arm.add(ab); arm.add(gl); arm.position.set(0, .042, -r * .95); arm.visible = false; p.add(arm); p.userData.arm = arm; }
    return p; }
  function beamTex() { var c = document.createElement('canvas'); c.width = 128; c.height = 32; var x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 14); x.lineTo(128, 0); x.lineTo(128, 32); x.lineTo(0, 18); x.fill(); return new THREE.CanvasTexture(c); }
  // phone held-player cue: thick feathered ring + soft glow under the thumb + feathered tether between them
  var CUE = { ringIn: .85, ringOut: 1.55, solid: .45, feather: .55, ringA: .9, glowR: .8, glowA: .45, tetherW: .5, tetherA: .3 };
  function ringTex() { var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'), ri = CUE.ringIn / CUE.ringOut, rs = ri + (1 - ri) * CUE.solid, g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(Math.max(0, ri - .02), 'rgba(255,255,255,0)'); g.addColorStop(ri, 'rgba(255,255,255,1)'); g.addColorStop(rs, 'rgba(255,255,255,1)'); g.addColorStop(Math.min(1, rs + (1 - rs) * (1 - CUE.feather) * .5), 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
  function tetherTex() { var c = document.createElement('canvas'); c.width = 64; c.height = 64; var x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
  R3.prototype.thumbCue = function (held, dt) { var G = this.puck.parent, c = this.cue;
    if (!c) { function m(t) { return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false }); } function pl(t) { var q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m(t)); q.rotation.x = -Math.PI / 2; q.renderOrder = 3; G.add(q); return q; }
      c = this.cue = { ring: pl(ringTex()), glow: pl(dotTex('rgba(255,255,255,1)')), teth: pl(tetherTex()), a: 0, last: -1 }; c.teth.rotation.order = 'YXZ'; }
    var on = held >= 0 && this.pl[held]; if (on) c.last = held; c.a += ((on ? 1 : 0) - c.a) * Math.min(1, dt * (on ? 14 : 8)); var i = c.last, vis = c.a > .01 && i >= 0;
    [c.ring, c.glow, c.teth].forEach(function (q) { q.visible = vis; }); if (!vis) return;
    var p = this.pl[i], hp = p.position, rgm = p.userData.ring, col = rgm.material.color; if (on) rgm.visible = false;
    var d = B.R * CUE.ringOut * 2; c.ring.scale.set(d, d, 1); c.ring.position.set(hp.x, .003, hp.z); c.ring.material.color.copy(col); c.ring.material.opacity = CUE.ringA * c.a;
    var T = this.V.thumb; if (on && T) { var nw = performance.now(), cp0 = c.pv, sp0 = cp0 && nw - cp0[2] > 1 ? Math.hypot(T[0] - cp0[0], T[1] - cp0[1]) / ((nw - cp0[2]) / 1000) : 0; c.pv = [T[0], T[1], nw]; c.sp = c.sp != null ? c.sp * .5 + sp0 * .5 : sp0; var cs = this._cueSt; if (B.leash && cs && cs.u && B.F117 && B.F117.leash > 0 && i >= 0) { var cn = B.pos(B.TR[i], cs.u[i]); T = B.leash(cn, T, c.sp) || T; } c.tp = L3(T[0], T[1], 0); } if (!c.tp) { c.glow.visible = c.teth.visible = false; return; }
    var gx = c.tp.x, gz = c.tp.z, g = B.R * CUE.glowR * 2; c.glow.scale.set(g, g, 1); c.glow.position.set(gx, .0035, gz); c.glow.material.color.copy(col); c.glow.material.opacity = CUE.glowA * c.a;
    var dx = gx - hp.x, dz = gz - hp.z, len = Math.hypot(dx, dz); c.teth.visible = len > B.R * .3; c.teth.position.set((gx + hp.x) / 2, .0032, (gz + hp.z) / 2); c.teth.rotation.set(-Math.PI / 2, Math.atan2(-dz, dx), 0, 'YXZ'); c.teth.scale.set(len, B.R * CUE.tetherW * 2, 1); c.teth.material.color.copy(c.glow.material.color); c.teth.material.opacity = CUE.tetherA * c.a; };
  function dotTex(col) { var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
  R3.prototype.dom = function () {
    var d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden';
    d.innerHTML = '<div class="b3flash" style="position:absolute;inset:0;opacity:0;background:radial-gradient(circle,#fff,#fff0 70%)"></div><div class="b3ban" style="position:absolute;left:0;right:0;top:38%;text-align:center;font:700 16vmin Fredoka,sans-serif;opacity:0;-webkit-text-stroke:3px #0008"></div>' +
      '<div class="b3rep" style="position:absolute;left:3vw;top:3vh;font:700 3.6vmin Fredoka,sans-serif;color:#fff;background:#d8344c;padding:.3em .8em;border-radius:.4em;opacity:0">\u25CF INSTANT REPLAY <span style="font-weight:400;opacity:.8;font-size:.7em">\u00b7 tap to skip</span></div><div class="b3fade" style="position:absolute;inset:0;background:#000;opacity:0;pointer-events:none"></div><div class="b3bars" style="position:absolute;inset:0;opacity:0;box-shadow:inset 0 9vh 0 #000,inset 0 -9vh 0 #000"></div>';
    document.body.appendChild(d); this.d = d; this.flashes = [];
  };
  // breakaway: carrier with no skater (goalie excluded) between him and the net within BREAK.dist. Camera eases toward that end.
  var BREAK_ZOOM_PCT = 100;   // Justin: scale the breakaway zoom by percent (0 = off, 100 = default gentle, 200 = double)
  var BREAK = { dist: .95, lane: .14 };
  R3.prototype.breakaway = function (st) { var i = st.c, t = i < 6 ? 0 : 1, q = B.pos(B.TR[i], st.u[i]), gy = t ? L - B.GY : B.GY, dy = gy - q[1]; if (Math.abs(dy) > BREAK.dist || Math.hypot(.5 - q[0], dy) > BREAK.dist) return null;
    for (var j = (1 - t) * 6; j < (1 - t) * 6 + 6; j++) { if (B.TR[j].k === 'G') continue; var p = B.pos(B.TR[j], st.u[j]); if (st.o) p = [p[0] + st.o[j][0], p[1] + st.o[j][1]]; var f = (p[1] - q[1]) / dy; if (f <= 0 || f >= 1) continue; var lx = q[0] + (.5 - q[0]) * f; if (Math.abs(p[0] - lx) < BREAK.lane) return null; }
    return [.5, gy]; };
  // small edge markers for players pushed off-screen by the zoom; smaller the further away
  R3.prototype.markers = function (cam, on) { if (!this.mk) { this.mk = []; for (var i = 0; i < 12; i++) { var d = document.createElement('div'); d.style.cssText = 'position:absolute;border-radius:50%;pointer-events:none;z-index:3;border:2px solid #fff;display:none;transform:translate(-50%,-50%)'; d.style.background = '#' + (i < 6 ? 'ff5a6e' : '3aa8ff'); this.d.appendChild(d); this.mk.push(d); } }
    var W = this.cv.clientWidth, H = this.cv.clientHeight, v = new THREE.Vector3();
    for (i = 0; i < 12; i++) { var m = this.mk[i]; if (!on) { m.style.display = 'none'; continue; } this.pl[i].getWorldPosition(v); v.project(cam); var ax = Math.abs(v.x), ay = Math.abs(v.y), out = Math.max(ax, ay); if (out <= 1) { m.style.display = 'none'; continue; }
      var k = .96 / out, sz = Math.max(5, 16 / (1 + (out - 1) * 3)); m.style.display = 'block'; m.style.width = m.style.height = sz + 'px'; m.style.left = ((v.x * k + 1) / 2 * W) + 'px'; m.style.top = ((1 - v.y * k) / 2 * H) + 'px'; m.style.opacity = .85; } };
  var PHONE_ZIP = 7;   // phones: zip-zoom rate, same in and out for replays and live moments (exponential: fast, then a slow taper)
  var PHONE_MO_ZOOM = 1.4;   // phones: extra top-down zoom at full slow-mo (1.4 = 2.4x)
  R3.prototype.setTop = function (st, dt) {   // orthographic camera that reproduces the 2D View mapping exactly
    var V = this.V, W = this.cv.clientWidth, H = this.cv.clientHeight, a = V.s2w(0, 0), bx = V.s2w(1, 0), by = V.s2w(0, -1), cam = this.ortho, G = this.G;
    var o = G.localToWorld(L3(a[0], a[1], 5)), right = G.localToWorld(L3(bx[0], bx[1], 5)).sub(o).normalize(), up = G.localToWorld(L3(by[0], by[1], 5)).sub(o).normalize();
    cam.position.copy(o); cam.up.copy(up); cam.lookAt(o.clone().add(new THREE.Vector3(0, -1, 0))); cam.left = 0; cam.right = W / V.s; cam.top = 0; cam.bottom = -H / V.s;
    // action camera (TV): tighten slowly on a held puck, open back out quickly on release
    var z = this.az || 1; if (st) { var held = st.c >= 0 && !(st.pz > 0) && !this.rep, bk = held ? this.breakaway(st) : null; this.bk = (this.bk || 0) + ((bk ? 1 : 0) - (this.bk || 0)) * Math.min(1, dt * (bk ? 1.5 : 4));
      var zt = held ? 1.45 + (BREAK_ZOOM_PCT / 100 * .1) * this.bk : 1; z += zt > z ? (zt - z) * (1 - Math.exp(-dt * (.55 + this.bk))) : (zt - z) * (1 - Math.exp(-dt * 6));
      if (held) { var fx = st.p[0], fy = st.p[1]; if (bk) { fx += (.5 - fx) * .3 * this.bk; fy += (bk[1] - fy) * .25 * this.bk; } var fs = V.w2s(fx, fy); this.af = this.af ? [this.af[0] + (fs[0] - this.af[0]) * Math.min(1, dt * 3), this.af[1] + (fs[1] - this.af[1]) * Math.min(1, dt * 3)] : fs; } }
    else if (this.phone && this.pzc > .002 && this.pmoPt) { z = 1 + this.pzc * PHONE_MO_ZOOM; this.af = V.w2s(this.pmoPt[0], this.pmoPt[1]); } else z = 1; this.az = z;
    if (z > 1.001 && this.af) { var k = (z - 1) / .45 * .7, px2 = (this.af[0] - W / 2) * k, py2 = (this.af[1] - H / 2) * k, c1 = V.w2s(-.07, -.07), c2 = V.w2s(1.07, L + .07);
      // keep the zoomed window over the rink (no panning out past the boards)
      var x0 = Math.min(c1[0], c2[0]), x1 = Math.max(c1[0], c2[0]), y0 = Math.min(c1[1], c2[1]), y1 = Math.max(c1[1], c2[1]), hw = W / 2 / z, hh = H / 2 / z;
      var cx = W / 2 + px2, cy = H / 2 + py2; cx = x1 - x0 > 2 * hw ? Math.max(x0 + hw, Math.min(x1 - hw, cx)) : (x0 + x1) / 2; cy = y1 - y0 > 2 * hh ? Math.max(y0 + hh, Math.min(y1 - hh, cy)) : (y0 + y1) / 2;
      var dx = (cx - W / 2) / V.s, dy = (cy - H / 2) / V.s; cam.position.addScaledVector(right, dx).addScaledVector(up, -dy); }
    cam.zoom = z; cam.updateProjectionMatrix(); return cam;
  };
  var AC = null; function buzz() { if (root.BH_MUTE) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); var t = AC.currentTime, o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain();
      o.type = 'sawtooth'; o.frequency.value = 196; o2.type = 'square'; o2.frequency.value = 203; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .03); g.gain.setValueAtTime(.18, t + .42); g.gain.linearRampToValueAtTime(0, t + .5);
      o.connect(g); o2.connect(g); g.connect(AC.destination); o.start(t); o2.start(t); o.stop(t + .52); o2.stop(t + .52); } catch (e) {} }
  root.BubbleBuzz = buzz;
  function whistle() { if (root.BH_MUTE) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); var t = AC.currentTime, o = AC.createOscillator(), l = AC.createOscillator(), lg = AC.createGain(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = 2900; l.frequency.value = 38; lg.gain.value = 180; l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.14, t + .03); g.gain.setValueAtTime(.14, t + .55); g.gain.linearRampToValueAtTime(0, t + .65); o.connect(g); g.connect(AC.destination); o.start(t); l.start(t); o.stop(t + .7); l.stop(t + .7); } catch (e) {} }
  // v0.9.24 board ping: short low knock + a tick (player bounced off the boards)
  function bthud() { if (root.BH_MUTE) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(), o2 = AC.createOscillator(), g2 = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(70, t + .16); g.gain.setValueAtTime(.22, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o2.type = 'triangle'; o2.frequency.setValueAtTime(1400, t); g2.gain.setValueAtTime(.05, t); g2.gain.exponentialRampToValueAtTime(.001, t + .07); o.connect(g); o2.connect(g2); g.connect(AC.destination); g2.connect(AC.destination); o.start(t); o2.start(t); o.stop(t + .22); o2.stop(t + .08); } catch (e) {} }
  function ping() { if (root.BH_MUTE) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(2300, t); o.frequency.exponentialRampToValueAtTime(1800, t + .25); g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .32); } catch (e) {} }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function ftAt(F, t) { var b = null; for (var i = 0; i < F.length && F[i].t <= t; i++) b = F[i]; return b ? b.ft || null : null; }
function frameAt(F, t) { var i = 1; while (i < F.length - 1 && F[i].t < t) i++; var a = F[i - 1], b = F[i], k = Math.max(0, Math.min(1, (t - a.t) / ((b.t - a.t) || 1))), N = k < .5 ? a : b;
    function angL(x, y) { return x + Math.atan2(Math.sin(y - x), Math.cos(y - x)) * k; }
    function arrL(x, y) { if (!x) return y ? y.slice() : null; if (!y) return x.slice(); return x.map(function (v, j) { return typeof v === 'number' ? lerp(v, y[j], k) : v; }); }
    function gkL(x, y) { if (!x && !y) return null; x = x || y; y = y || x; return [0, 1].map(function (t) { var p = x[t] || [1, 0, 0, 0], q = y[t] || p; return [N.gk ? (N.gk[t] ? N.gk[t][0] : p[0]) : p[0], lerp(p[1] || 0, q[1] || 0, k), lerp(p[2] || 0, q[2] || 0, k), lerp(p[3] || 0, q[3] || 0, k), p[4] || q[4] || 0]; }); }
    return { p: [lerp(a.p[0], b.p[0], k), lerp(a.p[1], b.p[1], k)], u: a.u.map(function (v, j) { return lerp(v, b.u[j], k); }), o: a.o.map(function (v, j) { return [lerp(v[0], b.o[j][0], k), lerp(v[1], b.o[j][1], k)]; }),
      a: a.a.map(function (v, j) { return angL(v, b.a[j]); }), c: N.c, gc: N.gc, z: lerp(a.z || 0, b.z || 0, k), pz: 0,
      fa: a.fa && b.fa ? a.fa.map(function (v, j) { return angL(v, b.fa[j]); }) : (N.fa || null),
      gm: N.gm ? [N.gm[0].slice(), N.gm[1].slice()] : null, gk: gkL(a.gk, b.gk),
      dn: arrL(a.dn, b.dn), kd: arrL(a.kd, b.kd), ln: arrL(a.ln, b.ln), gr: arrL(a.gr, b.gr),
      gsm: arrL(a.gsm, b.gsm), hc: N.hc ? N.hc.slice() : null, sht: N.sht ? N.sht.slice() : null,
      fx: N.fx ? N.fx.slice() : null, pv: a.pv && b.pv ? [lerp(a.pv[0], b.pv[0], k), lerp(a.pv[1], b.pv[1], k)] : (N.pv || null), to: N.to, np: npL(a.np, b.np), jc: N.jc || null, gp: N.gp || null, hlmP: hlmL(a.hlmP, b.hlmP), hlmO: N.hlmO ? N.hlmO.slice() : null, stkO: N.stkO ? N.stkO.slice() : null };
    function hlmL(x, y) { if (!x && !y) return null; if (!x || !y) return N.hlmP ? N.hlmP.map(function (q) { return q.slice(); }) : null; var out = [], ym = {}, seen = {}; for (var i = 0; i < y.length; i++) ym[y[i][0] + ':' + y[i][1]] = y[i]; for (var j = 0; j < x.length; j++) { var p = x[j], key = p[0] + ':' + p[1], q = ym[key]; seen[key] = 1; if (!q) { if (k < .5) out.push(p.slice()); continue; } out.push([p[0], p[1], lerp(p[2], q[2], k), lerp(p[3], q[3], k), lerp(p[4], q[4], k), angL(p[5], q[5]), angL(p[6], q[6]), angL(p[7], q[7])]); } if (k >= .5) for (var j2 = 0; j2 < y.length; j2++) { var q2 = y[j2], k2 = q2[0] + ':' + q2[1]; if (!seen[k2]) out.push(q2.slice()); } return out; }
    function npL(x, y) { if (!x && !y) return null; x = x || y; y = y || x; return [0, 1].map(function (g) { var p = x[g], q = y[g]; if (!p || !q) return (p || q || [0, 0, 0, 0, 0, 0, 0]).slice(); if (p[6] !== q[6]) return (k < .5 ? p : q).slice(); return [lerp(p[0], q[0], k), lerp(p[1], q[1], k), lerp(p[2], q[2], k), angL(p[3], q[3]), angL(p[4], q[4]), angL(p[5], q[5]), p[6]]; }); } }   // v0.9.102: replay frames carry the net body (pose + on/off) so a clip shows the net ON, then flying off
  var SPRING_W = 160;   // visual smoothing stiffness (rad/s); higher = tighter. ~6 ms time constant: lag ~2v/W, about .012 at a fast 1 rink-width/s
  var CHASE = { minSp: 1.8, p: .4, rate: .18, pre: .4 };   // chase-cam variant: shots faster than minSp replace angle 2 with probability p; very slow (rate), from ~pre s before the goal
  var CAMLIM = { v: 1.6, a: 6, lv: 1.2, la: 5 };   // replay / slow-mo camera limits: position and look-target max speed (rink units/s) and acceleration
  function camLim(S, want, dt, mv, ma) { if (!S.v) S.v = new THREE.Vector3(); if (dt <= 0) return; var w = 7, e = want.clone().sub(S.p), acc = e.multiplyScalar(w * w).addScaledVector(S.v, -2 * w); if (acc.length() > ma) acc.setLength(ma); S.v.addScaledVector(acc, dt); if (S.v.length() > mv) S.v.setLength(mv); S.p.addScaledVector(S.v, dt); }
  // v0.9.59: pack everything the goal/highlight replay needs so poses match live (not just pegs + stick angle).
  function packHist(st, clock) {
    function cp2(g) { return g ? [g[0].slice(), g[1].slice()] : null; }
    function cpA(a) { return a ? a.slice() : null; }
    return { t: clock, p: st.p.slice(), u: st.u.slice(), o: (st.o || st.u.map(function () { return [0, 0]; })).map(function (q) { return q.slice(); }),
      a: (st.a || st.u.map(function () { return 0; })).slice(), c: st.c, z: st.z || 0, e: st.ev || '', tk: st.tk || null,
      gc: st.gc ? st.gc.slice() : null, ft: st.ft || null, fa: cpA(st.fa), gm: cp2(st.gm),
      dn: cpA(st.dn), kd: cpA(st.kd), ln: cpA(st.ln), gr: cpA(st.gr), gsm: cpA(st.gsm),
      hc: st.hc ? st.hc.slice() : null, sht: st.sht ? st.sht.slice() : null, fx: st.fx ? st.fx.slice() : null,
      pv: st.pv ? st.pv.slice() : null, to: st.to, gk: null, np: st.np ? st.np.map(function (a) { return a.slice(); }) : null, jc: st.jc ? st.jc.slice() : null, gp: st.gp ? st.gp.slice() : null };   // v0.9.122: jump-catch + gear-pop events ride the history
  }
  function showFromFr(fr, st) {
    return { p: fr.p, u: fr.u, o: fr.o, a: fr.a, c: fr.c, z: fr.z, gc: fr.gc, ft: fr.ft || null, sc: st.sc, sw: -1,
      fa: fr.fa || null, gm: fr.gm || null, gk: fr.gk || null, dn: fr.dn || null, kd: fr.kd || null, ln: fr.ln || null,
      gr: fr.gr || null, gsm: fr.gsm || null, hc: fr.hc || null, sht: fr.sht || null, fx: fr.fx || null, pv: fr.pv || null, to: fr.to, np: fr.np || null, hlmP: fr.hlmP || null, hlmO: fr.hlmO || null, stkO: fr.stkO || null };
  }
  R3.H118 = { frameAt: frameAt, showFromFr: showFromFr, packHist: packHist, ftAt: ftAt };   // v0.9.122: replay overlay helpers
  R3.prototype.stampGk = function (fr) {
    if (!fr) return; var out = [[1, 0, 0, 0, 0], [1, 0, 0, 0, 0]];
    for (var i = 0; i < 12; i++) { var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.gk || !B.TR[i] || B.TR[i].k !== 'G') continue;
      var g = k.gk, tm = B.TR[i].t, L = g.look || [0, 0], a = g.dbg ? g.dbg[2] : (g.tb && g.dur ? Math.min(1, g.tb / g.dur) : 0);
      out[tm] = [g.mode != null ? g.mode : 1, Math.round((a || 0) * 1000) / 1000, Math.round(L[0] * 1000) / 1000, Math.round(L[1] * 1000) / 1000, g.lab || 0]; }
    fr.gk = out;
  };
  // v0.9.160: stamp loose helmets/sticks + bareheaded/stickless players on every live history frame
  R3.prototype.stampHlm = function (fr) {
    if (!fr) return; var H = this.hlm; if (!H) return;
    var props = [];
    if (H.props && H.props.length) {
      for (var j = 0; j < H.props.length; j++) {
        var Q = H.props[j]; if (!Q || Q.dead || !Q.g) continue;
        var p = Q.g.position, r = Q.g.rotation;
        props.push([Q.kind, Q.i, Math.round(p.x * 10000) / 10000, Math.round(p.y * 10000) / 10000, Math.round(p.z * 10000) / 10000,
          Math.round(r.x * 1000) / 1000, Math.round(r.y * 1000) / 1000, Math.round(r.z * 1000) / 1000]);
      }
    }
    var hlmO = [], stkO = [];
    if (H.o) {
      for (var i in H.o) {
        var O = H.o[i]; if (!O || O.ph === 'done') continue;
        if ((O.h && !O.h.dead && O.ph !== 'back') || O.ph === 'held') hlmO.push(+i);
        if (O.ph !== 'back' && !O.sb) stkO.push(+i);
      }
    }
    fr.hlmP = props; fr.hlmO = hlmO; fr.stkO = stkO;
  };
  R3.prototype.withRepGear = function (fr, fn) {
    var me = this, H = me.hlm, savedP = [], savedH = [], savedS = [], pool = me._repProps || (me._repProps = {});
    var used = {};
    try {
      if (H && H.props) for (var j = 0; j < H.props.length; j++) { var Q = H.props[j]; if (!Q || !Q.g) continue; savedP.push([Q.g, Q.g.visible]); Q.g.visible = false; }
      var hSet = {}, sSet = {};
      if (fr && fr.hlmO) for (var hi = 0; hi < fr.hlmO.length; hi++) hSet[fr.hlmO[hi]] = 1;
      if (fr && fr.stkO) for (var si = 0; si < fr.stkO.length; si++) sSet[fr.stkO[si]] = 1;
      if (fr && (fr.hlmO != null || fr.stkO != null)) {
        for (var i = 0; i < (me.pl || []).length; i++) {
          var pl = me.pl[i], k = pl && pl.userData && pl.userData.sk; if (!k || !B.TR[i] || B.TR[i].k === 'G') continue;
          var hp = me.helmParts ? me.helmParts(k) : null;
          if (hp && hp.h && fr.hlmO != null) { hp.h.forEach(function (o) { savedH.push([o, o.visible]); o.visible = !hSet[i]; }); }
          if (fr.stkO != null && k.sticks) { var inFt = fr.ft && ((fr.ft.i === i || fr.ft.j === i) || (Array.isArray(fr.ft.p) && (fr.ft.p[0] === i || fr.ft.p[1] === i)) || (Array.isArray(fr.ft) && (fr.ft[0] === i || fr.ft[1] === i))); k.sticks.forEach(function (o) { savedS.push([o, o.visible]); if (sSet[i]) o.visible = false; else if (!inFt) o.visible = true; }); }
        }
      }
      if (fr && fr.hlmP && fr.hlmP.length && me.G) {
        for (var j2 = 0; j2 < fr.hlmP.length; j2++) {
          var e = fr.hlmP[j2], kind = e[0], pi = e[1], key = kind + ':' + pi; used[key] = 1;
          var cg = pool[key];
          if (!cg) {
            var src = null;
            if (H && H.props) for (var j3 = 0; j3 < H.props.length; j3++) { var Q3 = H.props[j3]; if (Q3 && !Q3.dead && Q3.g && Q3.kind === kind && Q3.i === pi) { src = Q3.g; break; } }
            if (src) { cg = src.clone(); }
            else {
              var pl2 = me.pl && me.pl[pi], k2 = pl2 && pl2.userData && pl2.userData.sk, hp2 = k2 && me.helmParts ? me.helmParts(k2) : null;
              if (hp2 && kind === 'h' && hp2.h && hp2.h.length) { cg = me.helmProp(hp2.h); me.G.remove(cg); }
              else if (hp2 && kind === 's' && hp2.s) { cg = me.helmProp(hp2.s, true); me.G.remove(cg); }
            }
            if (cg) { cg.traverse(function (o) { o.visible = true; if (o.isMesh) o.frustumCulled = false; }); me.G.add(cg); pool[key] = cg; }
          }
          if (cg) { cg.position.set(e[2], e[3], e[4]); cg.rotation.set(e[5], e[6], e[7]); cg.visible = true; }
        }
      }
      for (var pk in pool) if (!used[pk] && pool[pk]) pool[pk].visible = false;
      return fn();
    } finally {
      for (var pk2 in pool) if (pool[pk2]) pool[pk2].visible = false;
      for (var a = 0; a < savedP.length; a++) savedP[a][0].visible = savedP[a][1];
      for (var b = 0; b < savedH.length; b++) savedH[b][0].visible = savedH[b][1];
      for (var c = 0; c < savedS.length; c++) savedS[c][0].visible = savedS[c][1];
    }
  };
  var REP_TAIL = 0, REP_POST = 1.8;   // each angle shows ~1.2 s (replay time) of live footage after the goal: puck bouncing in the net (was a 0.4 s freeze)
  R3.prototype.place = function (st) { this.spr = this.spr || [];
    for (var i = 0; i < 12; i++) { var tr = B.TR[i], q = B.pos(tr, st.u[i]), o = st.o ? st.o[i] : [0, 0], p = this.pl[i], an = st.a ? st.a[i] : 0;
      var tg = L3(q[0] + o[0], q[1] + o[1], 0), sp = this.spr[i], h = this._dt || 0;   // visual-only critically damped spring (sim keeps true positions)
      if (!sp || h <= 0 || Math.hypot(sp.x - tg.x, sp.z - tg.z) > .15) sp = this.spr[i] = { x: tg.x, z: tg.z, vx: 0, vz: 0 };
      else { var ex = Math.exp(-SPRING_W * h), e1 = sp.x - tg.x, j1 = sp.vx + SPRING_W * e1, e2 = sp.z - tg.z, j2 = sp.vz + SPRING_W * e2; sp.x = tg.x + (e1 + j1 * h) * ex; sp.vx = (sp.vx - j1 * SPRING_W * h) * ex; sp.z = tg.z + (e2 + j2 * h) * ex; sp.vz = (sp.vz - j2 * SPRING_W * h) * ex; }
      p.position.set(sp.x, 0, sp.z); var rgc = st.gc && st.gc[i]; p.userData.ring.visible = !!rgc; if (rgc) p.userData.ring.material.color.set(rgc); p.rotation.set(0, Math.atan2(-Math.cos(an), Math.sin(an)), 0); if (p.userData.fm) { var fav = st.fa ? st.fa[i] : an; p.userData.fm.rotation.y = Math.atan2(-Math.cos(fav), Math.sin(fav)) - Math.atan2(-Math.cos(an), Math.sin(an)); } p.userData.stick.material.color.setHex(st.sw === i ? 0xffffff : 0x5a3a1c);
      var lnv = st.ln ? st.ln[i] : 0, dnv = st.dn ? st.dn[i] : 0, sk = p.userData.stick, bl = p.userData.blade, ln0 = p.userData.len, ext = 1 + Math.min(1, lnv / .3) * 2.2;   // snag/check lunge: lean in, stick shoots out
      sk.scale.x = ext; sk.position.x = ln0 * ext / 2; bl.position.x = ln0 * ext; p.position.y = 0;
      var skm = p.userData.sk; if (skm) { sk.visible = bl.visible = ext > 1.05 && !(skm.m && !skm.pegged);   /* v0.9.161: the old proxy poke-check stick/blade never shows once a skinned model is loaded (the replay's 2nd draw skipped the BH150 hide) */ var swc = st.sw === i ? 0xffffff : 0x8c5c2e; skm.sticks.forEach(function (o) { o.material.color.setHex(swc); }); }
      var kdv = st.kd ? st.kd[i] : 0; if (p.userData.cm) p.userData.cm.emissive.setRGB(kdv > .7 ? 1 : 0, kdv > .7 ? .85 : 0, kdv > .7 ? .85 : 0);
      if (kdv > 0) { var kup = Math.min(1, (1 - kdv) / .15) * Math.min(1, kdv / .3); p.userData.kdA = p.userData.kdA || (Math.random() < .5 ? 1 : -1); p.rotateZ(p.userData.kdA * kup * 1.0); p.position.y = kup * .006; }   // v0.9.21 knockdown: quick tip + white flash, back up as it ends
      else if (dnv > 0) { var tt = 1.5 - dnv, lie = tt < .25 ? tt / .25 : dnv < KDV.up ? dnv / KDV.up : 1; p.userData.lie = lie; p.userData.spin = (p.userData.spin || (Math.random() - .5) * 16); p.rotateY(p.userData.spin * Math.max(0, 1 - tt) * .05); p.rotateZ(lie * Math.PI / 2 * KDV.ang); p.position.y = lie * .006 + Math.abs(Math.sin(tt * 9)) * .006 * Math.max(0, 1 - tt * 2); }
      else { p.userData.spin = 0; p.userData.lie = 0; if (lnv > 0) p.rotateZ(-Math.min(1, lnv / .3) * .55); }
      if (tr.k === 'G') { var grv = st.gr ? st.gr[tr.t] : 0, rp = p.userData.rpad; if (!rp) { rp = p.userData.rpad = new THREE.Mesh(new THREE.BoxGeometry(.012, .02, .03), new THREE.MeshLambertMaterial({ color: tr.t ? 0x3aa8ff : 0xff5a6e })); rp.name = 'reachPad'; this.G.add(rp); }   // proxy blocker/pad (Justin's model reach animation drops in later)
        rp.visible = !!grv && !(p.userData.sk && p.userData.sk.gk) && !(window.Bubble && Bubble.F134 && Bubble.F134.gproxyshow > 0); if (rp.visible) {   /* v0.9.134: the blue proxy reach box only shows for the old proxy goalie; hidden once the animated goalie model is loaded */ var gx = sp.z, gz = sp.x; p.position.z += grv * .008; p.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), grv * .5)); rp.position.copy(L3(gx + grv * (B.R * .5 + .012), gz, .01)); rp.scale.set(1, 1, .6 + Math.abs(grv) * .7); } } }
    this.fightPlace(st, this._dt || 0);
    this.skPose(st, this._dt || 0);
    var pz = st.pz || 0, h = 0, px = st.p[0], py = st.p[1]; this.puck.visible = (!(pz > 0) || !!st.pg) && !st.gone;   // faceoff: hidden in the slot until it launches
    if (st.z) h = st.z; this.puck.position.copy(L3(px, py, .006 + h)); var gs = 1 + h * 7; this.puck.scale.set(gs, 1, gs);
    if (!this.pshad) { this.pshad = new THREE.Mesh(new THREE.CircleGeometry(B.PR, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, depthWrite: false })); this.pshad.rotation.x = -Math.PI / 2; this.G.add(this.pshad); }
    this.pshad.position.copy(L3(px + h * .45, py + h * .3, .0015)); this.pshad.scale.setScalar(1 + h * 2.5); this.pshad.material.opacity = this.puck.visible && h > .004 ? Math.max(.22, .5 - h * 1.6) : 0;
    // proxy glove grab: players near an airborne puck lean in and reach up
    for (var gi = 0; gi < 12; gi++) { var pl = this.pl[gi], q0 = pl.position, dd = Math.hypot(q0.z - px, q0.x - py), reach = this.puck.visible && h > .02 && st.c < 0 && !(st.dn && st.dn[gi] > 0) ? Math.max(0, 1 - dd / .16) : 0, arm = pl.userData.arm;
      if (!arm) continue;   // goalies have no proxy arm and no reach lean
      arm.visible = reach > 0 && !pl.userData.sk; if (reach > 0) { pl.rotateZ(-reach * .3); arm.rotation.set(0, 0, -.5 + reach * .3); arm.scale.y = 1 + reach * .8; } } return [px, py];
  };
  R3.prototype.emit = function (x, y, h, n, col, spd, life, grav) { for (var k = 0; k < n && this.parts.length < this.NP; k++) { var a = Math.random() * 7, e = Math.random() * 1.4 - .2, v = spd * (.4 + Math.random() * .6);
      this.parts.push({ p: L3(x, y, h), v: new THREE.Vector3(Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + (grav ? spd * .3 : 0), Math.sin(a) * Math.cos(e) * v), c: new THREE.Color(col), l: life * (.6 + Math.random() * .5), l0: life, g: grav || 0 }); } };
  R3.prototype.chkFx = function (st, dt) { var f = st && st.fx, L0 = this.chkL = this.chkL || [];
    if (f && f[0] !== this.chkN) { var first = this.chkN == null; this.chkN = f[0]; if (!first && (f[1] === 'C' || f[1] === 'B' || f[1] === 'K')) { var i = f[2], q = B.pos(B.TR[i], st.u[i]), o = st.o ? st.o[i] : [0, 0], big = f[1] !== 'C' ? 1.35 : 1, ln = CHKW.len * big, g = new THREE.PlaneGeometry(ln, ln * CHKW.spread); g.translate(ln / 2, 0, 0); g.rotateX(-Math.PI / 2);
        var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: chkTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })), an = Math.atan2(f[4], f[3]); m.position.copy(L3(q[0] + o[0], q[1] + o[1], .004)); m.rotation.y = Math.atan2(-Math.cos(an), Math.sin(an)); m.renderOrder = 4; this.G.add(m); L0.push({ m: m, t: 0 }); } }
    for (var k = L0.length - 1; k >= 0; k--) { var e = L0[k]; e.t += dt * 1000 / CHKW.ms; var a = e.t < .25 ? e.t / .25 : Math.max(0, 1 - (e.t - .25) / .75); e.m.material.opacity = a * CHKW.op; e.m.scale.setScalar(.7 + .4 * Math.min(1, e.t * 1.5)); if (e.t >= 1) { this.G.remove(e.m); e.m.geometry.dispose(); e.m.material.dispose(); L0.splice(k, 1); } } };
  R3.prototype.render = function (st, dt, opt) {
    opt = opt || {}; this.clock += dt; this.chkFx(st, dt); var W = this.cv.clientWidth, H = this.cv.clientHeight; if (this.W !== W || this.H !== H) { this.W = W; this.H = H; this.gl.setSize(W, H, false); }
    // record history (skip while paused)
    if (!this.rep && (!this._gsRun || this._gsRun.rec) && (!(st.pz > 0) || st.pg)) { this.hist.push(packHist(st, this.clock));   // v0.9.117: longer goal package keeps 16 s while it records, stops recording once it rewinds
      var keepH = this._gsRun ? 16 : 12;   /* v0.9.158: 7 -> 12 s so a shot-to-goal replay window is always in the history */ if (B.F118 && B.F118.ovl > 0) keepH = Math.max(keepH, 7 + (B.F118.ovpre || 0) + (B.F118.ovpremax || 1.5) + (B.F118.ovpost || 0) + (B.F118.ovpostmax || 1) + 1); while (this.hist.length && this.hist[0].t < this.clock - keepH) this.hist.shift(); }
    // buzzer right before the puck is spat out (pz counts down; pop starts at .55)
    if (st.pz > .02 && st.pz < .5 && !this.buzzed) { this.buzzed = true; if (!(st.ov >= 0) && !(root.document && document.body && document.body.classList.contains('bh-end'))) buzz(); } if (!(st.pz > 0)) this.buzzed = false;
    var fdv = this.d.querySelector('.b3fade'); if (this.fadeOut > 0) { this.fadeOut -= dt; fdv.style.opacity = Math.max(0, this.fadeOut / CINE.fade); } else if (!(this.rep && this.rep.cine)) fdv.style.opacity = 0;
    if (this.phone && st.rp && this.rep && !this.rep.hl) { this.rep = null; this.d.querySelector('.b3rep').style.opacity = 0; this.d.querySelector('.b3ban').style.opacity = 0; this.d.querySelector('.b3flash').style.opacity = 0; }
    // tap-to-skip: the sim cut the pause short, so end the replay too
    if (this.rep && st.pz > 0 && st.pz < 1.1) { if (this.rep.cine) this.fadeOut = CINE.fade * .5; this.rep = null; this.d.querySelector('.b3rep').style.opacity = 0; this.d.querySelector('.b3bars').style.opacity = 0; this.d.querySelector('.b3ban').style.opacity = 0; this.d.querySelector('.b3flash').style.opacity = 0; }
    // goal detection by score change (works on remote phones too)
    var tot = st.sc[0] + st.sc[1]; if (this.sc != null && tot > this.sc && this.hist.length > 10) this.goal(st.sc[0] > this.lastSc[0] ? 0 : 1);
    this.sc = tot; this.lastSc = st.sc.slice();
    if (this.phone) { var mtg = st.mo ? st.mo.c : 0; if (st.mo) this.pmoPt = st.mo.pt; if (this.rep) { mtg = 1; this.pmoPt = [.5, this.rep.gy]; } this.pzc = this.pzc || 0; this.pzc += (mtg - this.pzc) * (1 - Math.exp(-dt * PHONE_ZIP)); }   // fast in / fast out, slow tapers; tighter going in
    this.hlRec(st); this.whRec(st);
    if (this.phone) this.phoneMir(-1);   // v0.9.46: live top-down view uses the reflected group
    var cam = this.setTop(opt.action ? st : null, dt), show = st, MO = opt.moment && !this.rep ? opt.moment : null, R = this.rep, flash = this.d.querySelector('.b3flash'), ban = this.d.querySelector('.b3ban');
    if (R && st.pg) R.F.push(packHist(st, this.clock));
    if (R && R.cine) { var crs = this.cineStep(R, st, dt, W, H); if (crs) { show = crs.show; cam = crs.cam; } else R = null; }
    else if (R && R.goalSeq) { /* v0.9.117: goal package is driven in v09117.js; do not walk classic segs */ }
    else if (R) { R.t += (this.phone && R.t >= R.wait && (this.pzc || 0) < .97) ? 0 : dt; var T = R.t - R.wait;   // phones: hold the cut until the zip-zoom-in has landed
      if (R.t < R.wait && R.hl) { var k = R.t / R.wait; flash.style.opacity = 0; ban.style.opacity = Math.min(1, R.t * 3) * (k < .75 ? 1 : (1 - k) / .25) * .85; ban.style.transform = 'scale(1)'; }
      else if (R.t < R.wait) { var k = R.t / R.wait; flash.style.opacity = Math.max(0, .85 - k * 2.5) * (1 + Math.sin(R.t * 40) * .2); ban.style.opacity = Math.min(1, R.t * 5) * (k < .85 ? 1 : (1 - k) / .15); ban.style.transform = 'scale(' + (1 + Math.max(0, .25 - R.t) * 2) + ')';
        if (Math.random() < dt * 5) { var gy = R.team ? L - B.GY : B.GY; this.emit(.2 + Math.random() * .6, gy + (R.team ? -1 : 1) * (.1 + Math.random() * .4), .15 + Math.random() * .2, 70, R.team ? 0x9fd4ff : 0xffb3be, .5, 1.3, 1); }
        if (Math.random() < dt * 22) this.camFlash(); }
      else { ban.style.opacity = 0; flash.style.opacity = 0; var seg = null, acc = 0; for (var si = 0; si < R.segs.length; si++) { var sg = R.segs[si], dur = (sg[1] - sg[0]) / sg[2] + REP_TAIL; if (T < acc + dur) { seg = sg; break; } acc += dur; }
        if (!seg) { this.rep = null; this.d.querySelector('.b3rep').style.opacity = 0; this.d.querySelector('.b3bars').style.opacity = 0; if (!R.hl) this.hlAdd({ k: 'goal', s: HLK.goal[0] + Math.random(), F: R.F.filter(function (f) { return f.t >= R.F[R.F.length - 1].t - HL.pre - HL.post - REP_POST; }), team: R.team, t: this.clock }); if (this.reelOn) this.reelNext(); else if (R.wr) this.wrNext(); }
        else { this._segRate = seg[2]; var ct = Math.min(seg[1], seg[0] + (T - acc) * seg[2]), fr = frameAt(R.F, R.F[0].t + ct); this._repFr160 = fr; show = showFromFr(fr, st); show.ft = ftAt(R.F, R.F[0].t + ct); this.d.querySelector('.b3rep').style.opacity = 1; this.poseCall('replay', R.kind || 'goal', ct, seg[2] < 1 ? 1 : 0, show); this.d.querySelector('.b3bars').style.opacity = this.phone ? 0 : 1;
          cam = this.persp; cam.aspect = W / H; cam.updateProjectionMatrix(); if (this.phone) this.phoneMir(1); this.shot(seg[3], fr, R, dt, seg !== R.cur); R.cur = seg; } } }
        if (MO && !R) {   // crazy-moment camera: swoops from high over the impact point down toward ice level as time slows
      if (this.phone) this.phoneMir(1); var Gq = this.G, P3 = function (x, y, h) { return Gq.localToWorld(L3(x, y, h)); }, c = MO.c, d = MO.dir, sd = MO.pt[0] < .5 ? 1 : -1, hi = P3(MO.pt[0] - d[0] * .15, MO.pt[1] - d[1] * .15, 1.25), lo = P3(MO.pt[0] - d[0] * .34 + sd * .12, MO.pt[1] - d[1] * .34, .085);
      cam = this.persp; cam.aspect = W / H; cam.fov = 50 - c * 8; var wp = hi.lerp(lo, c), wl = P3(MO.pt[0], MO.pt[1], .005); if (!this.mcs || this.lastCam !== this.persp) { this.mcs = { p: wp.clone() }; this.mls = { p: wl.clone() }; } else { camLim(this.mcs, wp, dt, CAMLIM.v * 2.5, CAMLIM.a * 3); camLim(this.mls, wl, dt, CAMLIM.lv, CAMLIM.la); } cam.position.copy(this.mcs.p); cam.up.set(0, 1, 0); cam.lookAt(this.mls.p); cam.updateProjectionMatrix(); }
this.cheerAnim(dt);
this._dt = dt; var pp = this.place(show); if (!this.rep && this.hist.length) { var _lh = this.hist[this.hist.length - 1]; this.stampGk(_lh); if (this.stampHlm) this.stampHlm(_lh); } this.refStep(show, dt);
    // puck trail + glow at speed (visual only)
    var lt = this.trail; lt.push([pp[0], pp[1]]); if (lt.length > 8) lt.shift(); var sp = lt.length > 1 ? Math.hypot(lt[lt.length - 1][0] - lt[lt.length - 2][0], lt[lt.length - 1][1] - lt[lt.length - 2][1]) / Math.max(dt, .001) : 0;
    this.glow.position.copy(this.puck.position); this.glow.material.opacity = (B.F117 && B.F117.glow > 0 ? 1 : 0) * Math.max(0, Math.min(.8, (sp - .6) * .5)) * (this.puck.visible ? 1 : 0);   // v0.9.117: puck glow removed (?glow=1 brings it back)
    // comet thread: a thin gold ribbon behind the puck, tapering to nothing and fading fast; length/brightness scale mildly with speed
    this.fsp += (sp - this.fsp) * Math.min(1, dt * 8); this.ribbon(pp, this.puck.position.y, this.puck.visible, dt);
    // the player under your thumb sparkles (phone)
    this._cueSt = st; this.thumbCue(opt.held, dt);
    // particles
    var P = this.parts, n = 0, pos = this.pPos, col = this.pCol; this.parts = P.filter(function (p) { p.l -= dt; if (p.l <= 0) return false; p.v.y -= p.g * .9 * dt; p.p.addScaledVector(p.v, dt); return true; });
    this.parts.forEach(function (p) { if (n >= 900) return; var f = Math.min(1, p.l / p.l0 * 1.5); pos[n * 3] = p.p.x; pos[n * 3 + 1] = p.p.y; pos[n * 3 + 2] = p.p.z; col[n * 3] = lerp(1, p.c.r, f); col[n * 3 + 1] = lerp(1, p.c.g, f); col[n * 3 + 2] = lerp(1, p.c.b, f); n++; });
    for (var z = n; z < 900; z++) pos[z * 3 + 1] = -9; this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true;
    if (!this.phone && this.bc && this.camMode === 'bcast' && cam === this.ortho) cam = this.bcastCam(st, dt, W, H);
    cam = this.orbitCam(cam, R, MO, dt, W, H);
    cam = opt.cine != null ? this.cineCam(cam, st, opt.cine, dt, W, H) : this.domeCam(cam, st, opt.dome ? 1 : 0, dt, W, H);   // v0.9.41
    cam = this.fightCam(cam, st, dt, W, H);   // v0.9.40 fight: low side view
    if (root.BHI && root.BHI.on()) cam = root.BHI.cam(this, cam, st, dt, W, H) || cam;   // v0.9.54 pregame intro camera
    cam = this.interCam(cam, st, dt, W, H);   // v0.9.48 period-end montage
    if (this.phone && st.ov >= 0 && !this.reelOn && !this.reelDone && !this.rep && !(root.document && document.body && document.body.classList.contains('bh-end')) && (this.ovT = (this.ovT || 0) + dt) > 3) this.startReel(HL.reel); if (!(st.ov >= 0)) { this.ovT = 0; if (this.phone) this.reelDone = false; }
    this.pts.material.size = cam === this.ortho ? Math.max(4, this.V.s * .018) * Math.min(2, devicePixelRatio || 1) : .012; this.pts.material.sizeAttenuation = true;
    this.markers(cam, cam === this.ortho && (this.az || 1) > 1.05);
    var mwv = st.mw || 0, pyv = st.p[1], nowv = performance.now() / 1000; this.nets.forEach(function (n, k) { var ms = n.userData.mesh; if (ms) { var w = (k ? pyv > L / 2 : pyv < L / 2) ? mwv : 0, sx = ms.scale.x < 0 ? -1 : 1; ms.scale.set(sx * (1 + w * .12 * Math.sin(nowv * 38)), 1 + w * .05 * Math.sin(nowv * 31 + 1), 1 + w * .04 * Math.sin(nowv * 27)); } });
    // v0.9.24 board ping: sparks + flash at the contact, small board shake, knock sound (BPING tunable)
    if (st.bpg && this.lastBpg != null && st.bpg[0] !== this.lastBpg && !this.rep) { var bi = st.bpg[1], bq = B.pos(B.TR[bi], st.u[bi]), bo = st.o ? st.o[bi] : [0, 0], bx = bq[0] + bo[0] - st.bpg[2] * B.R * .5, by = bq[1] + bo[1] - st.bpg[3] * B.R * .5; this.emit(bx, by, .03, BPING.n, 0xfff2c0, BPING.sp, .35, 1); this.bShake = BPING.t; bthud(); }
    if (st.bpg) this.lastBpg = st.bpg[0];
    this.ripFx(st, dt);
    this.possFx(st, dt);
    if (this.bShake > 0) { this.bShake -= dt; var ka = Math.max(0, this.bShake / BPING.t) * BPING.amp, jx = (Math.random() - .5) * ka, jz = (Math.random() - .5) * ka; if (this.arena) { this.arena.position.x = L / 2 + jx; this.arena.position.z = .5 + jz; } (this.proc || []).forEach(function (m) { if (m.userData.p0 == null) m.userData.p0 = m.position.clone(); m.position.set(m.userData.p0.x + jx, m.userData.p0.y, m.userData.p0.z + jz); }); if (this.bShake <= 0) { if (this.arena) this.arena.position.set(L / 2, 0, .5); (this.proc || []).forEach(function (m) { if (m.userData.p0) m.position.copy(m.userData.p0); }); } }
    if ((st.ev === 'post' || st.ev === 'bar') && this.lastPing !== st) { this.lastPing = st; ping(); }
    if (st.wh != null && this.lastWh != null && st.wh !== this.lastWh && !(st.ov >= 0) && !(root.document && document.body && document.body.classList.contains('bh-end'))) whistle(); this.lastWh = st.wh;
    var rep = !!this.rep; this.nets.forEach(function (n) { var l = n.userData.light; if (!l) return; if (l.t > 0) l.t -= dt; if (!rep) l.rep = false; l.on = l.t > 0 || l.rep;
      var k = l.on ? .75 + .25 * Math.sin(performance.now() / 90) : 0; l.dome.material.color.setHex(l.on ? 0xff3030 : 0x551018); l.spin.rotation.y += dt * 9; l.spin.children.forEach(function (b) { b.children[0].material.opacity = k * .8; }); l.halo.material.opacity = k * .9; });
    if ((R || MO) && cam.isPerspectiveCamera) this.camClear(cam, R && R.ls ? R.ls.p : MO && this.mls ? this.mls.p : null);
    if (cam.isPerspectiveCamera) this.camGuard(cam, R && R.ls ? R.ls.p : MO && this.mls ? this.mls.p : this.im && this.im.ls ? this.im.ls.p : null);
    this.lastCam = cam; var dS = 0, D = this.dof; if (D && D.ok && this.dofOn && cam.isPerspectiveCamera) dS = R ? (R.hl ? DOFK.reel : R.cine && R.dofK != null ? R.dofK : DOFK.replay) : MO ? DOFK.replay * .7 : DOFK.live;
    this.dofS = (this.dofS || 0) + (dS - (this.dofS || 0)) * Math.min(1, dt * 4);
    var _rfr = this._repFr160; this._repFr160 = null; var _meR = this;
    if (!R && this.headlock186) { try { this.headlock186(); } catch (eHL) { } }
    if (B.RAG135 && B.RAG135.before186 && !R) B.RAG135.before186(this, show, dt);
    var _drawR = function () {
      if (_meR.stickLockPass && !_meR._noPose) { try { _meR.stickLockPass(); } catch (eSL) { } }   // v0.9.170
      if (D && _meR.dofS > .03) { var fp = R && R.ls ? R.ls.p : MO && _meR.mls ? _meR.mls.p : (_meR.focusPt || _meR.puck.getWorldPosition(new THREE.Vector3())); D.render(_meR.scene, cam, _meR.dofS, cam.position.distanceTo(fp), dt); }
      else _meR.gl.render(_meR.scene, cam);
    };
    if (R && _rfr && this.withRepGear) this.withRepGear(_rfr, _drawR); else _drawR();
  };
  // screen -> rink through whatever camera drew the last frame (keeps touches right while zoomed)
  R3.prototype.toRink = function (X, Y) { var cam = this.lastCam; if (!cam) return null; var r = this.V.unrot ? { left: 0, top: 0, width: this.cv.clientWidth, height: this.cv.clientHeight } : this.cv.getBoundingClientRect(), nd = new THREE.Vector2((X - r.left) / r.width * 2 - 1, -((Y - r.top) / r.height) * 2 + 1), rc = this.rc || (this.rc = new THREE.Raycaster());
    rc.setFromCamera(nd, cam); var o = rc.ray.origin, d = rc.ray.direction; if (Math.abs(d.y) < 1e-6) return null; var t = -o.y / d.y, w = o.clone().addScaledVector(d, t), l = this.G.worldToLocal(w); return [l.z, l.x]; };
  var TRAIL = { n: 40, w: .0075, life: .11, lifeK: .05, minSp: .35 };
  R3.prototype.ribbon = function (pp, h, vis, dt) { var T = this.rib; if (!T) { var g = new THREE.BufferGeometry(), N = TRAIL.n, idx = [];
      for (var k = 0; k < N - 1; k++) { var a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 8), 4));
      var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 2; this.G.add(m);
      if (this.fpts) this.fpts.visible = false; T = this.rib = { m: m, pts: [], t: 0 }; }
    T.t += dt; var P = T.pts, last = P[P.length - 1];
    if (!vis || (last && Math.hypot(last.x - pp[0], last.y - pp[1]) > .25)) P.length = 0;   // hidden puck or a cut/teleport
    if (vis && dt > 0) P.push({ x: pp[0], y: pp[1], h: h, t: T.t });
    var spd = Math.max(0, this.fsp - TRAIL.minSp), life = TRAIL.life + Math.min(.12, spd * TRAIL.lifeK), bright = Math.min(1, spd / 2.4);
    while (P.length && (T.t - P[0].t > life || P.length > TRAIL.n)) P.shift();
    var pos = T.m.geometry.attributes.position.array, col = T.m.geometry.attributes.color.array, n = P.length;
    for (var k = 0; k < TRAIL.n; k++) { var j = Math.min(n - 1, k), q = P[n - 1 - j]; if (!q || n < 2) { for (var z = 0; z < 6; z++) pos[k * 6 + z] = 0; col[k * 8 + 3] = col[k * 8 + 7] = 0; continue; }
      var q2 = P[Math.max(0, n - 2 - j)], q1 = P[Math.min(n - 1, n - j)], dx = q1.x - q2.x, dy = q1.y - q2.y, m2 = Math.hypot(dx, dy) || 1, f = Math.min(1, (T.t - q.t) / life), w = TRAIL.w * (.4 + bright * .6) * Math.pow(1 - f, 1.6), nx = -dy / m2 * w, ny = dx / m2 * w;
      var A = L3(q.x + nx, q.y + ny, q.h + .002), Bv = L3(q.x - nx, q.y - ny, q.h + .002); pos[k * 6] = A.x; pos[k * 6 + 1] = A.y; pos[k * 6 + 2] = A.z; pos[k * 6 + 3] = Bv.x; pos[k * 6 + 4] = Bv.y; pos[k * 6 + 5] = Bv.z;
      var al = Math.pow(1 - f, 2.2) * (.15 + bright * .85) * (k >= n ? 0 : 1); for (var e = 0; e < 2; e++) { var o = k * 8 + e * 4; col[o] = 1; col[o + 1] = .62 + .2 * (1 - f); col[o + 2] = .08 + .3 * (1 - f) * bright; col[o + 3] = al; } }
    T.m.geometry.attributes.position.needsUpdate = true; T.m.geometry.attributes.color.needsUpdate = true; };
  R3.prototype.camFlash = function () { var f = document.createElement('div'), s = 4 + Math.random() * 10; f.style.cssText = 'position:absolute;width:' + s + 'px;height:' + s + 'px;border-radius:50%;background:#fff;box-shadow:0 0 14px 6px #fff;left:' + (Math.random() * 100) + '%;top:' + (Math.random() < .5 ? Math.random() * 14 : 86 + Math.random() * 14) + '%;transition:opacity .25s;opacity:1';
    this.d.appendChild(f); setTimeout(function () { f.style.opacity = 0; }, 60); setTimeout(function () { f.remove(); }, 400); };
  // Justin's arena model (Blender, metres, rink centred at origin, long axis +Y, ice at z=0, 1 game unit = ARENA_UNIT m).
  // TV only; the procedural boards/cabinet stay as the fallback until it loads. The game keeps its own ice markings, nets and lights.
  // v0.9.6: Justin's skater GLB (player_skater.glb, 23 deform joints, actions 'glide' + 'faceoff'). Skaters only (goalies keep the padded proxy).
  // Glide during play, blend to faceoff while the puck waits in the slot, back to glide when it drops. Proxy stays as fallback; the model's own stick
  // is used; the proxy stick/blade only shows during a lunge (stick shoots out) and the model stick turns white on a swing like the proxy did. ?noskaters disables; phones off unless ?skaters=1.
  var SKATER = { url: 'player_skater.glb', yaw: Math.PI / 2, h: .085, blendIn: 3.5, blendOut: 6, tint: .85 };
  // v0.9.27 ?hp012: rig 012 GLB (60 deform joints + 12-joint stick). Faces +Z in glTF (old skater faces -Z) -> yaw + PI. Clips: ready (faceoff wait),
  // idle (standing still), glide (skating, retargeted old pose), check (one-shot on own body check), stick (one-shot on swing / lunge). Falls back to player_skater.glb.
  // v0.9.28: player_hp012_v05.glb adds Justin's own mocap (m_idle, m_skate, m_fopose, m_fodraw, m_check); old clips stay as fallbacks, v04 GLB if v05 fails.
  var HPK = { url: 'player_hp012_v05.glb', drawRate: 1.2, yaw: Math.PI / 2 + Math.PI, h: .085, tint: .85, idleV: .02, idleT: .6, fade: 8, oneFade: 10, stickRate: 1.6, stickS: [1.2, 2.6], checkRate: 1.1 };
  R3.prototype.loadSkaters = function () { var self = this; if (!THREE.GLTFLoader || /noskaters/.test(location.search) || (this.phone && !/skaters=1/.test(location.search))) return;
    var go = function (cfg, hp, fail) { fetch(cfg.url).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (buf) {
      self.pl.forEach(function (p, i) { var tr = B.TR[i]; if (tr.k === 'G') return;
        new THREE.GLTFLoader().parse(buf.slice(0), '', function (g) { var sticks = [], m = g.scene, box = new THREE.Box3().setFromObject(m), ht = box.max.y - box.min.y || 1.6, sc = cfg.h / ht;
          m.traverse(function (o) { if (!o.isMesh) return; o.frustumCulled = false; if (/^GK_/.test(o.name)) { o.material = new THREE.MeshStandardMaterial({ color: GGEAR.col(o.name, new THREE.Color(COLS[tr.t])), roughness: .55, side: THREE.DoubleSide }); return; } if (isG && GGEAR.on && /stick/i.test(o.name)) { o.visible = false; return; } if (/^stick$/i.test(o.name)) { o.material = o.material.clone(); sticks.push(o); return; } var mt = o.material; if (mt && mt.name === 'Jersey') { mt = o.material = mt.clone(); mt.color.set(COLS[tr.t]).lerp(new THREE.Color(0xffffff), 1 - cfg.tint); } });
          var wrap = new THREE.Group(); m.scale.setScalar(sc); m.rotation.y = cfg.yaw; wrap.add(m); p.add(wrap);
          var mix = new THREE.AnimationMixer(m), clip = function (n) { var c = THREE.AnimationClip.findByName(g.animations, n); return c && mix.clipAction(c); };
          if (hp) { var A = { glide: clip('m_skate') || clip('glide'), ready: clip('m_fopose') || clip('ready'), idle: clip('m_idle') || clip('idle'), check: clip('m_check') || clip('check'), stick: clip('stick'), draw: clip('m_fodraw') }, mfo = !!clip('m_fopose');
            if (!A.glide || !A.ready) { wrap.parent.remove(wrap); return; }
            ['glide', 'ready', 'idle'].forEach(function (n) { if (A[n]) { A[n].play(); A[n].setEffectiveWeight(n === 'glide' ? 1 : 0); } });
            ['check', 'stick', 'draw'].concat(mfo ? ['ready'] : []).forEach(function (n) { if (A[n]) { A[n].setLoop(THREE.LoopOnce, 1); A[n].clampWhenFinished = true; } });
            p.userData.sk = { m: wrap, mix: mix, hp: A, wb: { glide: 1, ready: 0, idle: 0 }, one: null, ow: 0, still: 0, sticks: sticks, lp: null };
          } else { var aG = clip('glide'), aF = clip('faceoff'); [aG, aF].forEach(function (a) { if (a) { a.play(); a.setEffectiveWeight(0); } }); if (aG) aG.setEffectiveWeight(1);
            p.userData.sk = { m: wrap, mix: mix, g: aG, f: aF, w: 0, sticks: sticks }; }
          p.userData.body.forEach(function (o) { o.visible = false; }); }, function () { if (fail && i === 0) fail(); }); }); }).catch(function () { if (fail) fail(); }); };
    var HPK4 = Object.assign({}, HPK, { url: 'player_hp012_v04.glb' });
    if (HP012) go(HPK, true, function () { if (self._hp5Fell) return; self._hp5Fell = true; self.pl.forEach(function (p) { var k = p.userData.sk; if (k && k.m.parent) k.m.parent.remove(k.m); p.userData.sk = null; }); go(HPK4, true, function () { if (!self._hpFell) { self._hpFell = true; self.pl.forEach(function (p) { var k = p.userData.sk; if (k && k.m.parent) k.m.parent.remove(k.m); p.userData.sk = null; }); go(SKATER, false); } }); }); else go(SKATER, false); };
  // v0.9.52 goalie gear: Justin's ReadyStance rig exported with the goalie stick (re-parented to Hand_R), blocker (Hand_R), catcher (Hand_L) and the two
  // leg pads (Shin_L / Shin_R) as bone children: goalie_gear_v01.glb. Goalies load it instead of the skater base model (no skater stick). ?ggear=0 = old model.
  var GGEAR = { on: !/[?&]ggear=0/.test(location.search), url: 'goalie_gear_v01.glb?b=952', col: function (n, team) { if (/Stk/.test(n)) return /Blade/.test(n) ? 0x222222 : 0xd9c7a0; if (/Pad/.test(n)) return 0xf4f4f4; return team.clone().lerp(new THREE.Color(0xffffff), .45); } }; R3.GGEAR = GGEAR;
  var AV = { dir: 'anim/v01/', base: 'HP_idle_ready_v01', clips: { idle: 'HP_idle_ready_v01', skate: 'HP_skate_stride_loop_v01', draw: 'HP_faceoff_draw_v01', slap: 'HP_onetimer_slap_v01', check: 'HP_body_check_v01',
      fstance: '../v02/HP_fight_stance_v01', phR: '../v02/HP_punch_high_R_v01', phL: '../v02/HP_punch_high_L_v01', plR: '../v02/HP_punch_low_R_v02', plL: '../v02/HP_punch_low_L_v01', dh: '../v02/HP_dodge_high_v01', dl: '../v02/HP_dodge_low_v01', esc: '../v02/HP_escape_lean_v01', grab: '../v02/HP_grab_jersey_v01', pull: '../v02/HP_grabbed_pullaway_v01' },   // v0.9.40 fight clips
    h: .085, yaw: Math.PI / 2, fade: .15, skateV: .012, minRate: .6, maxRate: 1.8, moveV: .006, lead: .06, cols: null };
  R3.prototype.loadAnim = function () { var self = this, ld = function (n) { return new Promise(function (ok) { new THREE.GLTFLoader().load(AV.dir + n + '.glb', ok, null, function () { ok(null); }); }); },
      meta = function (n) { return fetch(AV.dir + n + '.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }, keys = Object.keys(AV.clips);
    Promise.all(keys.map(function (k) { return Promise.all([ld(AV.clips[k]), meta(AV.clips[k])]); })).then(function (res) {
      var G = {}, M = {}; keys.forEach(function (k, j) { var g = res[j][0]; if (g && g.animations.length) { G[k] = new THREE.AnimationClip('a_' + k, -1, [].concat.apply([], g.animations.map(function (c) { return c.tracks; }))); } M[k] = res[j][1] || {}; });
      if (!G.idle) { console.warn('[anim] v01 clips missing, falling back'); self.loadSkaters(); return; }
      self.avMeta = M; var parsed = 0; self.gPoses = null;
      if (GPOSE.on) Promise.all(GPOSE.n.map(function (n) { return fetch(GPOSE.dir + 'G_' + n + '_v01.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); })).then(function (r) { if (r.every(Boolean)) { self.gPoses = {}; GPOSE.n.forEach(function (n, j) { self.gPoses[n] = r[j].bones; }); console.log('[anim] goalie poses on'); } });
      fetch(AV.dir + AV.base + '.glb').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (buf) {
      self.pl.forEach(function (p, i) { var tr = B.TR[i]; if (tr.k === 'G' && !GPOSE.on) return; var isG = tr.k === 'G';
        (isG && GGEAR.on ? function (cb) { new THREE.GLTFLoader().load(GGEAR.url, cb, null, function () { console.warn('[anim] goalie gear glb failed, base model'); new THREE.GLTFLoader().parse(buf.slice(0), '', cb, function () {}); }); } : function (cb) { new THREE.GLTFLoader().parse(buf.slice(0), '', cb, function () {}); })(function (g) { var m = g.scene, box = new THREE.Box3().setFromObject(m), ht = box.max.y - box.min.y || 1.8, sc = AV.h * PSC / ht, sticks = [], col = new THREE.Color(COLS[tr.t]);
        m.traverse(function (o) { if (!o.isMesh) return; o.frustumCulled = false; if (/^GK_/.test(o.name)) { o.material = new THREE.MeshStandardMaterial({ color: GGEAR.col(o.name, col), roughness: .55, side: THREE.DoubleSide }); return; } if (isG && GGEAR.on && /stick/i.test(o.name)) { o.visible = false; return; } if (/stick/i.test(o.name)) { o.material = new THREE.MeshStandardMaterial({ color: 0x8c5c2e, roughness: .7 }); sticks.push(o); }
          else if (/^Body/i.test(o.name)) o.material = new THREE.MeshStandardMaterial({ color: col, roughness: .6 }); else if (/^Head/i.test(o.name)) o.material = new THREE.MeshStandardMaterial({ color: 0xe8c39e, roughness: .8 }); });
        var wrap = new THREE.Group(); m.scale.setScalar(sc); m.rotation.y = AV.yaw; wrap.add(m); p.add(wrap);
        if (isG) { var gb = {}; m.traverse(function (o) { if (o.name && !gb[o.name]) gb[o.name] = o; }); p.userData.sk = { m: wrap, mm: m, av: null, gk: { b: gb, w: [0, 0], sc: sc }, sticks: sticks }; p.userData.body.forEach(function (o) { o.visible = false; }); parsed++; return; }
        var mix = new THREE.AnimationMixer(m), A = {}; for (var k in G) { A[k] = mix.clipAction(G[k]); if (k === 'idle' || k === 'skate' || k === 'fstance') { A[k].play(); A[k].setEffectiveWeight(k === 'idle' ? 1 : 0); A[k].time = Math.random() * G[k].duration; } else { A[k].setLoop(THREE.LoopOnce, 1); A[k].clampWhenFinished = true; } }
        p.userData.sk = { m: wrap, mix: mix, av: A, wb: { idle: 1, skate: 0, fstance: 0 }, one: null, ow: 0, sticks: sticks };
        p.userData.body.forEach(function (o) { o.visible = false; }); parsed++; }); }); }).catch(function () { console.warn('[anim] base model failed, falling back'); self.avMeta = null; self.loadSkaters(); });
      console.log('[anim] v01 on: ' + Object.keys(G).join(','));
    }); };
  R3.prototype.avPeg = function (p, on) { var k = p.userData.sk; if (!k) return; if (on && !k.peg) { var r = B.R * CYL.r, tr = B.TR[this.pl.indexOf(p)], g = new THREE.Group(),
      c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, CYL.h, 16), new THREE.MeshLambertMaterial({ color: COLS[tr.t] })); c.position.y = CYL.h / 2; g.add(c);
      var w = new THREE.Mesh(new THREE.CircleGeometry(r * CYL.mark, 3), new THREE.MeshBasicMaterial({ color: 0xffffff })); w.rotation.x = -Math.PI / 2; w.scale.set(1.25, .7, 1); w.position.y = CYL.h + .0015; g.add(w); p.add(g); k.peg = g; }
    if (k.peg) k.peg.visible = !!on; k.m.visible = !on; k.pegged = !!on; };
  R3.prototype.avSetTier = function (t, fps) { var q = this.avq, T = AVP.T[t]; q.tier = t; this.gl.setPixelRatio(Math.min(T.pr, devicePixelRatio || 1)); this.W = -1;
    var rec = { t: Date.now(), build: 'v0.9.46', tier: t, q: ZQ ? ZQ.tiers[t] : t, pr: T.pr, anim: T.n, fps: Math.round(fps || 0), ua: navigator.userAgent, scr: screen.width + 'x' + screen.height, dpr: devicePixelRatio, cores: navigator.hardwareConcurrency || 0, mem: navigator.deviceMemory || 0 };
    console.log('[anim] phone tier ' + t + ' (pr ' + T.pr + ', animated ' + T.n + ') at ' + rec.fps + ' fps'); window.BH_ANIM_TIER = t;
    try { var L = JSON.parse(localStorage.getItem('bh-anim-perf') || '[]'); L.push(rec); localStorage.setItem('bh-anim-perf', JSON.stringify(L.slice(-100))); } catch (e) {}
    if (root.Perf) { root.Perf.anim = rec; if (root.Perf.cur) root.Perf.cur.anim = rec; } };
  R3.prototype.avFps = function (dt) { if (!this.phone || !this.avMeta || !(dt > 0) || dt > .5) return; var q = this.avq;
    if (!q) { var self = this; q = this.avq = { t: 0, n: 0, w: 0, tier: 0, fs: [] }; this.avSetTier(AVP.start, 0); if (ZQ) ZQ.onChange(function (t) { if (self.avMeta) self.avSetTier((!ZQ.pinned && t > 2) ? 2 : t, ZQ.fps); }); /* v0.9.165: unpinned phones never drop to all-peg tier 3 */ }
    q.t += dt; if (q.t < AVP.warm) return; q.w += dt; q.n++; if (q.w < 1) return; var fps = q.n / q.w; q.w = 0; q.n = 0; window.BH_ANIM_FPS = fps;
    q.fs.push(fps); if (q.fs.length >= 10) { console.log('[anim] phone fps avg ' + Math.round(q.fs.reduce(function (a, b) { return a + b; }, 0) / q.fs.length) + ' tier ' + q.tier); q.fs = []; }
    if (ZQ) ZQ.sample(fps); };
  R3.prototype.avPick = function () { var q = this.avq, n = this.phone && q ? AVP.T[q.tier].n : 12, on = {}; if (n < 12 && n > 0 && this.puck) { var pp = this.puck.position, self = this,
      ix = []; this.pl.forEach(function (p, i) { if (p.userData.sk && (p.userData.sk.av || p.userData.sk.gk)) ix.push([p.position.distanceToSquared(pp), i]); }); ix.sort(function (a, b) { return a[0] - b[0]; }); ix.slice(0, n).forEach(function (x) { on[x[1]] = 1; }); }
    for (var i = 0; i < 12; i++) { var p = this.pl[i]; if (!p.userData.sk || !(p.userData.sk.av || p.userData.sk.gk)) continue; var ftk = this.ftIdx && this.ftIdx[i] != null; this.avPeg(p, !ftk && (n === 0 || (n < 12 && !on[i]))); } };   // v0.9.66: fighters always get full models (low phone tier pegged them in wide fight shots)
  // ---- v0.9.49 procedural legs ----
  // v0.9.65 FTLEG: fighters keep the procedural leg layer (shuffle / stride from their own on-ice slide, x FTLEG.k so small circling still steps) instead of sliding rigid. ?ftlegs=0 off.
  // v0.9.66 KDV: compact knockdown: body tips KDV.ang x 90 deg (was .92), knees + arms tucked (curl) so he lies small; get-up starts at dn < KDV.up (was .45 of 1.5 s), flat time ~.8 -> ~.45 s. ?kdc=0 old look.
  var KDV = /[?&]kdc=0/.test(location.search) ? { up: .45, ang: .92, curl: 0 } : { up: .8, ang: .72, curl: 1 }; R3.KDV = KDV;
  var FTLEG = { on: !/[?&]ftlegs=0/.test(location.search), k: 2.2 };
  var LEGS = root.BH_LEGS = { on: !/[?&]legs=0/.test(location.search), vRun: .14, vMin: .012, vShuf: .05, cad0: 1.1, cad1: 2.6, amp0: .17, amp1: .36, lim: !/[?&]leglim=0/.test(location.search), thLim: .42, shLim: .75, txMax: .34, txMin: -.38, tzMax: .16, kneeMax: .7, hold: 1.6, lean: .3, crouch: .25,
      glideT: .35, turnW: 2.6, brakeA: 2.2, stopA: .9, stopV: .06, gLat: .025, gFly: .09, fade: 6, sprayN: 10 };
  var LB = ['Thigh_L', 'Shin_L', 'Foot_L', 'Toe_L', 'Thigh_R', 'Shin_R', 'Foot_R', 'Toe_R'], _lq = new THREE.Quaternion(), _lq2 = new THREE.Quaternion(), _le = new THREE.Euler();
  // bone-local axes (measured): Thigh +X = hip flex (foot forward), Shin -X = knee bend, Hips +X = lean forward, Thigh_L +Z / Thigh_R -Z = leg out, Thigh Y = toe out (twist)
  var rot = function (b, x, y, z) { if (!b || !(x || y || z)) return; _le.set(x, y, z, 'XYZ'); b.quaternion.multiply(_lq.setFromEuler(_le)); };
  // v0.9.117 replay-speed fix (t2389u): ONE actual-rate getter. Every per-frame animation clock (skater/goalie mixers, hcatch/shot/dive timers, stride) advances at this rate, so nothing scrambles at real speed while the sim/history is slowed.
  R3.prototype.rr = function () { var b = B && B.REPSLOW; if (b > 0) return b; var R = this.rep; if (!R) return 1; if (R.ovl) return R.rate > 0 ? R.rate : 1; if (R.goalSeq) return 1; return this._segRate > 0 ? this._segRate : RSPD; };
  R3.prototype.legPose = function (st, dt) { if (!LEGS.on || !dt) return; var C = LEGS, rd = this.rr();
    for (var i = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), i < 12; i++) { var p = this.pl[i], k = p.userData.sk; if (!k || k.pegged || !(k.av || k.gk)) continue; if (k.fightMute184 && window.BHFM184.gate(k, 'legs')) continue; var isG = !!k.gk;
      if (!k.lb) { k.lb = {}; var bb = k.gk ? k.gk.b : null; if (!bb) { bb = {}; k.m.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); } k.lb.b = bb; k.lb.sq = {}; LB.forEach(function (n) { if (bb[n]) k.lb.sq[n] = bb[n].quaternion.clone(); }); k.lb.ph = Math.random() * 6.3; k.lb.w = {}; k.lb.v = 0; k.lb.h = p.rotation.y; k.lb.co = 0; k.lb.sp = 0; }
      var Lg = k.lb, b = Lg.b; if (isG && !this.gPoses) continue;
      if (Lg.pre) for (var rn in Lg.pre) { var rb = b[rn]; if (rb && rb.quaternion.equals(Lg.last[rn])) rb.quaternion.copy(Lg.pre[rn]); }   // nobody reset this bone since our last write: undo it (no drift)
      Lg.pre = {}; Lg.last = {}; LB.concat(['Hips']).forEach(function (n) { if (b[n]) Lg.pre[n] = b[n].quaternion.clone(); });
      var sp = this.spr && this.spr[i], vx = sp ? sp.vx : 0, vz = sp ? sp.vz : 0, ftg = FTLEG.on && this.ftIdx && this.ftIdx[i] != null;
      if (ftg) { var fpq = Lg.fp || (Lg.fp = p.position.clone()), fvx = (p.position.x - fpq.x) / dt, fvz = (p.position.z - fpq.z) / dt; Lg.fv = Lg.fv || [0, 0]; Lg.fv[0] += (fvx - Lg.fv[0]) * Math.min(1, dt * 10); Lg.fv[1] += (fvz - Lg.fv[1]) * Math.min(1, dt * 10); vx = Lg.fv[0] * FTLEG.k; vz = Lg.fv[1] * FTLEG.k; } Lg.fp = p.position.clone();   // v0.9.65 fighters: legs follow their own slide
      var v = Math.hypot(vx, vz), hy = p.rotation.y, fx = Math.cos(hy), fz = -Math.sin(hy);
      var vf = vx * fx + vz * fz, vl = -vx * fz + vz * fx, acc = (v - Lg.v) / dt, dh = Math.atan2(Math.sin(hy - Lg.h), Math.cos(hy - Lg.h)) / dt; Lg.v = v; Lg.h = hy;
      Lg.acc = (Lg.acc || 0) + (acc - (Lg.acc || 0)) * Math.min(1, dt * 8); Lg.turn = (Lg.turn || 0) + (dh - (Lg.turn || 0)) * Math.min(1, dt * 6);
      var off = (this.ftIdx && this.ftIdx[i] != null && !FTLEG.on) || (st && ((st.kd && st.kd[i] > 0) || (st.dn && st.dn[i] > 0))), W = off ? 0 : 1 - (k.ow || 0) * .6, e = Math.min(1, dt * C.fade);
      Lg.W = (Lg.W == null ? W : Lg.W) + (W - (Lg.W == null ? W : Lg.W)) * e; if (Lg.W < .01) { Lg.pre = null; continue; }
      // targets (0..1) for each mode, smoothed
      var vn = Math.min(1.3, v / C.vRun), mov = v > C.vMin ? 1 : 0, stop = !isG && Lg.acc < -C.stopA && v > C.stopV ? 1 : 0; Lg.co = Lg.acc < .05 && v > C.vShuf ? Lg.co + dt : 0;
      var tg = isG ? { sh: Math.min(1, Math.abs(vl) / C.gLat) * (Math.abs(vl) < C.gFly ? 1 : 0), bf: Math.abs(vl) >= C.gFly || (st && st.gr && st.gr[B.TR[i].t]) ? 1 : 0 }
        : { st: mov && v >= C.vShuf && !stop ? 1 : 0, sh: mov && v < C.vShuf ? 1 : 0, gl: Lg.co > C.glideT && !stop ? 1 : 0, cx: Math.abs(Lg.turn) > C.turnW && v > C.vShuf ? 1 : 0, sp: stop, bk: stop && Lg.acc < -C.brakeA ? 1 : 0 };
      if (tg.bk && !(Lg.w.bk > .1)) Lg.bks = vl >= 0 ? 1 : -1;   // v0.9.53 hard sideways stop: hips turn 90 deg across the travel
      for (var n in tg) { Lg.w[n] = (Lg.w[n] || 0) + (tg[n] - (Lg.w[n] || 0)) * e; }
      var w = Lg.w, ws = w.st || 0, wg = w.gl || 0, push = ws * (1 - wg);
      // phase: cadence scales with speed (shuffle quick and small)
      var cad = isG ? 3 + Math.abs(vl) * 20 : (ws > (w.sh || 0) ? C.cad0 + (C.cad1 - C.cad0) * Math.min(1, vn) : 2.6); Lg.ph += dt * rd * cad * Math.PI * 2 * Math.max(push, w.sh || 0, isG ? w.sh || 0 : 0, .0001 + (1 - wg) * .0);
      // 1) pull leg bones to the square stance (feet under the player) by layer weight, keep whatever is above the hips
      if (!isG) for (var bn in Lg.sq) { var bo = b[bn]; if (bo) bo.quaternion.slerp(Lg.sq[bn], Lg.W); }
      var ww = Lg.W * this.footSync(k, Lg, dt, v);
      if (!isG) { var A = (C.amp0 + (C.amp1 - C.amp0) * Math.min(1, vn)) * push + .12 * (w.sh || 0), cr = C.crouch * Math.min(1, vn) * ws + .1 * wg + .35 * (w.sp || 0);
        for (var sd = 0; sd < 2; sd++) { var L = sd === 0, sg = L ? 1 : -1, ph = Lg.ph + sd * Math.PI, kick = Math.min(1, Math.max(0, Math.sin(ph)) * C.hold), rec = Math.min(1, Math.max(0, -Math.sin(ph)) * C.hold),   // v0.9.66: extension holds at full reach instead of overshooting
             T = b[L ? 'Thigh_L' : 'Thigh_R'], S = b[L ? 'Shin_L' : 'Shin_R'], F = b[L ? 'Foot_L' : 'Foot_R'];
          // stride: kick back + out (push), recover forward with knee lift; glide = both knees soft, legs together; crouch deepens with speed
          var tx = -A * kick + A * .55 * rec + cr * .7, tz = sg * A * .55 * kick, sx = -A * .9 * rec - cr * 1.2 - .15 * kick * A, fxr = cr * .45 + A * .3 * kick;
          // crossover hint: outside leg steps over the inside one on a hard turn
          var cs = Lg.turn > 0 ? -1 : 1, outside = (L ? 1 : -1) === cs, cw = w.cx || 0; if (outside) { tz -= sg * .45 * cw * rec; tx += .25 * cw * rec; } else tz += sg * .12 * cw;
          // hockey stop: both feet turned sideways, knees bent, weight back
          var stw = Math.max(w.sp || 0, (w.bk || 0) * 1.25), ty = sg * .9 * stw * (L ? 1 : .8);
          tx = Math.max(C.txMin, Math.min(C.txMax + cr * .7, tx)); tz = Math.max(-C.tzMax, Math.min(C.tzMax, tz)); sx = Math.max(-C.kneeMax - cr * 1.2, sx);   // v0.9.66 clamp: feet stay under the body
          rot(T, tx * ww, ty * ww, tz * ww); rot(S, sx * ww, 0, 0); rot(F, fxr * ww, 0, 0); }
        if ((w.bk || 0) > .02) rot(b.Hips, -.3 * w.bk * ww, (Lg.bks || 1) * 1.2 * w.bk * ww, 0);
        this.skateRef(k, Lg, v, ww);
        if (C.lim) ['Thigh_L', 'Thigh_R', 'Shin_L', 'Shin_R'].forEach(function (n) { var bo = b[n], q0 = Lg.sq[n]; if (!bo || !q0) return; var a = q0.angleTo(bo.quaternion), m = (n.charAt(0) === 'T' ? C.thLim : C.shLim) + cr; if (a > m) { _lq.copy(q0); _lq.slerp(bo.quaternion, m / a); bo.quaternion.copy(_lq); } });   // v0.9.66 hard stop: leg can't swing past full reach from the stance
        rot(b.Hips, (C.lean * Math.min(1, vn) * ws - .22 * (w.sp || 0)) * ww, 0, 0);
        if ((w.sp || 0) > .5 && !Lg.spr && sp) { Lg.spr = 1; this.emit(sp.z, sp.x, .004, C.sprayN, 0xf4fbff, .25, .45, 1); } if ((w.sp || 0) < .2) Lg.spr = 0; }
      else { var gLib = k.gk && k.gk.lib, bfw = gLib ? 0 : w.bf || 0, shw = (w.sh || 0) * (1 - bfw) * (gLib ? k.gk.shuf : 1), dir = vl > 0 ? 1 : -1;
        for (var gs = 0; gs < 2; gs++) { var GL = gs === 0, gsg = GL ? 1 : -1, gph = Lg.ph + gs * Math.PI, st1 = Math.max(0, Math.sin(gph)) * shw, lead = (GL ? 1 : -1) === dir ? 1 : 0;
          // shuffle: lead pad steps out, trail pad follows; butterfly: knees in and down, pads flared out
          rot(b[GL ? 'Thigh_L' : 'Thigh_R'], (.35 * bfw + .1 * st1) * ww, (-gsg * .9 * bfw) * ww, (gsg * (.18 * st1 * (lead ? 1.4 : .6) + .5 * bfw)) * ww);
          rot(b[GL ? 'Shin_L' : 'Shin_R'], (-1.3 * bfw - .25 * st1) * ww, 0, (gsg * .35 * bfw) * ww); } }
      var PO = this.pr && this.pr.o[i]; if (PO && PO.lr) { for (var pn in PO.lr) { var pr3 = PO.lr[pn]; rot(b[pn], pr3[0], pr3[1], pr3[2]); } PO.lr = null; }   // v0.9.54: peg-jump leg splay/springs written inside the leg layer (no drift, not overwritten)
      for (var ln in Lg.pre) Lg.last[ln] = b[ln].quaternion.clone(); } if (window.BHFM184.pending) window.BHFM184.end(); };
  // optional authored pose library: anim/poses_v01/index.json = ["label", ...] -> HP_<label>_v01.json { bones: { Name: [qx,qy,qz,qw(,px,py,pz)] } }
  var PLIB = { dir: 'anim/poses_v01/', index: 'index_v0964.json', ver: { HP_glide: '_v04', HP_reachHigh: '_v04', HP_puckDown: '_v04', HP_slapWind: '_v04', HP_slapFire: '_v04' }, legs: /^(Thigh|Shin|Foot|Toe|IK_Thigh|IK_Shin|IKC_Foot|POLE_Leg|MCH_(Heel|Tip|Ball|FootIK|ToeIK))/ }; R3.PLIB = PLIB;
  R3.prototype.loadPoses = function () { var self = this; this.poses = {}; fetch(PLIB.dir + PLIB.index).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }).then(function (L0) {
      (Array.isArray(L0) ? L0 : (L0 && L0.poses) || []).forEach(function (n) { fetch(PLIB.dir + (/^(G|HP)_/.test(n) ? n : 'HP_' + n) + (PLIB.ver[n] || '_v01') + '.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) { if (j && j.bones) { self.poses[n] = j.bones; self.poseMeta = self.poseMeta || {}; self.poseMeta[n] = j; if (j.stick && j.stick.bones) { self.poseStick = self.poseStick || {}; self.poseStick[n] = j.stick.bones; } } }); }); }); };
  // blend a library pose onto player i (weight w); leg bones are skipped, the leg layer owns them. Call from root.BH_POSE_HOOK.
  R3.prototype.applyPose = function (i, label, w) {
    var k184 = this.pl[i] && this.pl[i].userData.sk;
    if (k184 && k184.fightMute184) {
      var M184 = window.BHFM184;
      if (M184.gate(k184, 'poses')) return false;
      try { return applyPoseBase184.call(this, i, label, w); }
      finally { M184.end(); }
    }
    return applyPoseBase184.call(this, i, label, w);
  };
  var applyPoseBase184 = function (i, label, w) { var P = this.poses && this.poses[label], k = this.pl[i] && this.pl[i].userData.sk; if (!P || !k) return false; w = w == null ? 1 : w;
    var bb = (k.lb && k.lb.b) || (k.gk && k.gk.b); if (!bb) { bb = {}; k.m.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); k.lb = k.lb || null; }
    for (var n in P) { if (PLIB.legs.test(n)) continue; var b = bb[n], a = P[n]; if (!b) continue; b.quaternion.slerp(_lq2.set(a[0], a[1], a[2], a[3]), w); if (a.length > 4 && n !== 'Hips' && n !== 'COG') b.position.lerp(new THREE.Vector3(a[4], a[5], a[6]), w); } return true; };
  // ---- v0.9.53 pose hooks (all optional data; missing poses = procedural fallback) ----
  // FOOT MARKERS: any pose in poses_v01/index.json may carry meta {foot:'Lback'|'Rback'|'square', step:'L'|'R', lower:0..1}. When the pose plays (applyPose w > .3) the
  // leg layer pulls its stride phase so that foot is the pushing (back) one, 'square' quiets the stride, step = one quick step on that foot, lower = how much the
  // authored pose owns the legs (0 = procedural legs, 1 = authored legs). Clip keys may do the same: meta.keys = [{t, foot, step, lower}] (t s from the clip start).
  var FTV2 = { twist: .55, byR: .2, byPush: .07, byT: .5 }, SK = { lv: ['gentle', 'medium', 'fast'], vv: [.3, .75, 1.15], w: .6, hips: /[?&]skhips=1/.test(location.search) }, SHT = { wind: .38, fr: 1 / 30, hit: .06, fol: .4, back: .25, late: .12, win: .25 };
  R3.FTV2 = FTV2; R3.SK = SK; R3.SHT = SHT;
  var oAP = R3.prototype.applyPose; R3.prototype.applyPose = function (i, label, w) { var r = oAP.call(this, i, label, w), M = this.poseMeta && this.poseMeta[label], k = this.pl[i] && this.pl[i].userData.sk;
    if (r && M && k && (w == null || w > .3) && (M.foot || M.step || M.lower != null)) this.footMark(i, M); return r; };
  R3.prototype.footMark = function (i, m) { var k = this.pl[i] && this.pl[i].userData.sk; if (!k) return; var o = k.fm || (k.fm = {}); o.foot = m.foot || o.foot; o.lower = m.lower != null ? m.lower : o.lower; o.at = this.clock || 0; if (m.step && m.step !== o.stepS) { o.step = m.step; o.stepT = .25; } o.stepS = m.step; };
  R3.prototype.footSync = function (k, Lg, dt, v) { var f = k.fm; if (!f || (this.clock || 0) - f.at > .4) return 1; var tgt = f.foot === 'Lback' ? Math.PI / 2 : f.foot === 'Rback' ? Math.PI * 1.5 : null;
    if (tgt != null) { var d = Math.atan2(Math.sin(tgt - Lg.ph), Math.cos(tgt - Lg.ph)); Lg.ph += d * Math.min(1, dt * 8); }
    if (f.stepT > 0) { f.stepT -= dt; Lg.ph += (f.step === 'L' ? 1 : -1) * dt * 6; }
    return (1 - (f.lower || 0)) * (f.foot === 'square' ? .4 : 1); };
  // SKATE REFERENCES: HP_skate_gentle|medium|fast _L / _R (left / right kickoff; or meta.foot 'Lback'/'Rback') = authored leg positions per stride state. Blended by actual speed
  // (SK.vv = speed in run units where each level is full) and by stride phase between the L and R kickoffs, laid over the procedural stride (weight SK.w).
  R3.prototype.skateRef = function (k, Lg, v, ww) { var P = this.poses, M = this.poseMeta || {}; if (!P) return; var refs = [];
    SK.lv.forEach(function (n, li) { var l = P['HP_skate_' + n + '_L'], r = P['HP_skate_' + n + '_R'], b0 = P['HP_skate_' + n];
      if (!l && b0 && M['HP_skate_' + n] && M['HP_skate_' + n].foot === 'Lback') l = b0; if (!r && b0 && M['HP_skate_' + n] && M['HP_skate_' + n].foot === 'Rback') r = b0; if (l && r) refs.push([SK.vv[li], l, r]); });
    if (!refs.length) return; var vn = v / LEGS.vRun, a = refs[0], b = refs[0], f = 0; for (var q = 0; q < refs.length; q++) { if (refs[q][0] <= vn) a = refs[q]; if (refs[q][0] >= vn) { b = refs[q]; break; } b = refs[q]; }
    if (b !== a) f = Math.max(0, Math.min(1, (vn - a[0]) / (b[0] - a[0]))); var u = (Math.sin(Lg.ph) + 1) / 2, mv = Math.min(1, v / LEGS.vMin / 2), W = SK.w * ww * mv;
    var bb = Lg.b; (SK.hips ? LB.concat(['Hips']) : LB).forEach(function (n) { var bo = bb[n]; if (!bo) return; var x = [a[1][n], a[2][n], b[1][n], b[2][n]]; if (!x[0] || !x[1] || !x[2] || !x[3]) return;
      _lq.set(x[1][0], x[1][1], x[1][2], x[1][3]).slerp(_lq2.set(x[0][0], x[0][1], x[0][2], x[0][3]), u); var qb = new THREE.Quaternion(x[3][0], x[3][1], x[3][2], x[3][3]).slerp(new THREE.Quaternion(x[2][0], x[2][1], x[2][2], x[2][3]), u);
      _lq.slerp(qb, f); bo.quaternion.slerp(_lq, W); }); Lg.ref = [a[0], b[0], Math.round(f * 100) / 100]; };
  // RELATIVE DIRECTION: where a rink point (x, y) is from player i: 'front' | 'left' | 'right' | 'behind' (+ angle a, rad, + = his left). Used by transitions and hooks.
  // GRADED MISSES (no shot after the puck went by): closest approach H.md vs MISS (rink units, blade/capture circle ~ .03): far = clean blend back ('back'), near = light
  // wobble follow-through while skating ('wobble'), within inches = full swing at air ('air'), extreme near miss x MISS.fall chance = off-balance fall ('fall': tumble on the
  // existing rig, then HP_getup_back / HP_getup_front blended into skating; the sim keeps steering him on his peg/control path so he rejoins it in an arc).
  var MISS = { near: .07, inch: .03, xtr: .015, fall: .03, fallT: .75, upT: .7 }; R3.MISS = MISS;
  R3.prototype.shotMiss = function (H, st) { var d = H.md == null ? 9 : H.md; H.t = 0; H.ph = d > MISS.near ? 'back' : d > MISS.inch ? 'wobble' : (d < MISS.xtr && Math.random() < (root.BH_MISSFALL != null ? root.BH_MISSFALL : MISS.fall)) ? 'fall' : 'air';
    if (H.ph === 'fall') { H.face = Math.random() < .5 ? 'back' : 'front'; H.sd = Math.random() < .5 ? 1 : -1; } try { if (root.BH_POSE_HOOK) root.BH_POSE_HOOK(this, { mode: 'shot', phase: 'miss', grade: H.ph, d: d, players: [{ i: H.i, g: this.pl[H.i] }] }); } catch (e) { } };
  R3.prototype.shotFall = function (H, st, rd) { var p = this.pl[H.i], k = p && p.userData.sk, m = k && k.m; if (!m) { this.shT = null; return; }
    if (H.ph === 'fall') { var u = Math.min(1, H.t / MISS.fallT), e = Math.sin(Math.min(1, u * 1.6) * Math.PI / 2);   // simple tumble: tip over, bounce, settle
      m.rotation.x = (H.face === 'back' ? -1 : 1) * 1.35 * e + Math.sin(u * 14) * .08 * (1 - u); m.rotation.z = H.sd * .35 * e; m.position.y = -Math.abs(Math.sin(u * 9)) * .002 * (1 - u);
      if (H.t > MISS.fallT) { H.ph = 'getup'; H.t = 0; } }
    else { var g = Math.min(1, H.t / MISS.upT), ez = g * g * (3 - 2 * g); m.rotation.x = (H.face === 'back' ? -1 : 1) * 1.35 * (1 - ez); m.rotation.z = H.sd * .35 * (1 - ez); m.position.y = 0;
      this.applyPose(H.i, 'HP_getup_' + H.face, 1 - ez); if (g >= 1) { m.rotation.x = m.rotation.z = 0; this.shT = null; } }
    try { if (root.BH_POSE_HOOK) root.BH_POSE_HOOK(this, { mode: H.ph, face: H.face, t: H.t, players: [{ i: H.i, g: p }] }); } catch (e) { } };
  // HAIL-MARY DIVE: a sustained hard slide (|du/dt| > DIVE.v for DIVE.t s) toward a loose puck (st.c < 0) within DIVE.r, or across a shot lane (block attempt) =
  // dive that way: HP_dive_1..3 in sequence (+ procedural lean placeholder), BH_POSE_HOOK {mode:'dive', dir, kind:'loose'|'block'}. Visual only (scoring untouched).
  var DIVE = { on: !/[?&]dive=0/.test(location.search), v: .9, t: .3, r: .16, T: .9, cd: 2.5 }; R3.DIVE = DIVE;
  R3.prototype.diveStep = function (st, dt) { if (this.ftIdx && this.dv && this.dv.on) { for (var di in this.dv.on) { var dp = this.pl[di], dm = dp && dp.userData.sk && dp.userData.sk.m; if (dm) dm.rotation.z = 0; delete this.dv.on[di]; } } /* v0.9.156: a dive cut off by a fight must not leave the lean */
    if (!DIVE.on || !st || !st.u || this.ftIdx) return; var D = this.dv || (this.dv = { u: st.u.slice(), h: st.u.map(function () { return 0; }), cd: st.u.map(function () { return 0; }), on: {} });
    for (var i = 0; i < st.u.length; i++) { var p = this.pl[i], du = dt > 0 ? (st.u[i] - D.u[i]) / dt : 0; D.u[i] = st.u[i]; D.cd[i] -= dt; if (!p || B.TR[i].k === 'G') continue;
      D.h[i] = Math.abs(du) > DIVE.v ? D.h[i] + dt : 0; var O = D.on[i];
      if (!O && D.h[i] > DIVE.t && D.cd[i] <= 0) { var P = p.position, dx = st.p[0] - P.z, dy = st.p[1] - P.x, dd = Math.hypot(dx, dy), pv = st.pv || [0, 0], kind = null;
        if (st.c < 0 && dd < DIVE.r) kind = Math.hypot(pv[0], pv[1]) > .6 && B.TR[i].t !== (st.to >= 0 ? B.TR[st.to].t : -1) ? 'block' : 'loose';
        if (kind) { O = D.on[i] = { t: 0, s: du > 0 ? 1 : -1, kind: kind, dir: this.relDir(i, st.p[0], st.p[1]).dir }; D.cd[i] = DIVE.cd; } }
      if (O) { O.t += dt; var u = O.t / DIVE.T, k = p.userData.sk, m = k && k.m, n = Math.min(3, 1 + Math.floor(u * 3)), lean = Math.sin(Math.min(1, u) * Math.PI);
        if (m) m.rotation.z = O.s * .9 * lean; this.applyPose(i, 'HP_dive_' + n, lean); try { if (root.BH_POSE_HOOK) root.BH_POSE_HOOK(this, { mode: 'dive', step: n, kind: O.kind, dir: O.dir, players: [{ i: i, g: p }] }); } catch (e) { }
        if (u >= 1) { if (m) m.rotation.z = 0; delete D.on[i]; } } } };
  // KNOCKED OFF THE PEG (st.dn / st.kd): a sheared-metal stub stays on the ice where he left the peg (fades PEG.stubT s). The sim keeps the player on his peg (link never
  // lost); the view slides his body off on residual momentum, then on the get-up: control eases in over PEG.ctrlN frames, he sprints (PEG.vmax) back to the (possibly
  // moving) peg along an arc. PEG.longP of returns go the long way round the nearest player; passing within PEG.near of someone = HP_frustrate_L|R|F (by relDir) on him
  // and HP_stumble_shove for a few frames on the bystander (BH_POSE_HOOK {mode:'frustrate'} / {mode:'shove'}).
  var PEG = { on: !/[?&]pegfx=0/.test(location.search), stubT: 4, fric: 1.6, push: 1, ctrlN: 4, vmax: .55, arc: .9, longP: .08, near: .035, shoveT: .15, maxR: .25, jumpR: .06, jumpT: .5, jumpH: .035, splay: .7, settleT: .45, spring: [90, 7] }; R3.PEG = PEG;
  R3.prototype.pegStep = function (st, dt) { if (!PEG.on || !st || !st.dn || this.rep || !(dt > 0)) return; var me = this, R = this.pr || (this.pr = { o: {}, pv: {}, stubs: [], sh: {} });
    for (var i = 0; i < this.pl.length; i++) { var p = this.pl[i]; if (!p || !B.TR[i] || B.TR[i].k === 'G') continue; var P = p.position, down = st.dn[i] > 0 || (st.kd && st.kd[i] > 0), O = R.o[i], q = R.pv[i];
      var vx = q ? (P.z - q[0]) / dt : 0, vy = q ? (P.x - q[1]) / dt : 0; R.pv[i] = [P.z, P.x];
      if (down && !O) { O = R.o[i] = { ph: 'down', x: 0, y: 0, vx: vx * PEG.push, vy: vy * PEG.push, n: 0 }; this.pegStub(P.z, P.x); }
      if (!O) continue;
      if (O.ph === 'down') { if (!down) { O.ph = 'get'; O.n = 0; var r0 = Math.hypot(O.x, O.y), lg = Math.random() < PEG.longP; O.sg = Math.random() < .5 ? 1 : -1;
          if (lg) { var bj = -1, bd = 9; for (var j = 0; j < this.pl.length; j++) if (j !== i && this.pl[j]) { var dd = Math.hypot(this.pl[j].position.z - (P.z + O.x), this.pl[j].position.x - (P.x + O.y)); if (dd < bd) { bd = dd; bj = j; } } O.lg = bj; O.arc = Math.PI * .9; } else O.arc = PEG.arc; O.a0 = Math.atan2(O.y, O.x); O.r0 = r0 || 1e-3; O.k = 0; } }
      var e = Math.exp(-dt * PEG.fric);
      if (O.ph === 'down') { O.x += O.vx * dt; O.y += O.vy * dt; O.vx *= e; O.vy *= e; }
      else { O.n++; var c = Math.min(1, O.n / PEG.ctrlN); O.x += O.vx * dt * (1 - c); O.y += O.vy * dt * (1 - c); O.vx *= e; O.vy *= e;   // residual slide fades as control eases in
        if (O.ph === 'jump' || O.ph === 'land') { this.pegJump(i, O, P, dt); if (O.done) { delete R.o[i]; continue; } }
        else if (c >= 1) { if (O.k === 0) { O.a0 = Math.atan2(O.y, O.x); O.r0 = Math.hypot(O.x, O.y) || 1e-3; } O.k = Math.min(1, O.k + dt * PEG.vmax / (O.r0 * (1 + O.arc * .6))); var r = O.r0 * (1 - O.k), a = O.a0 + O.sg * O.arc * Math.sin(O.k * Math.PI) * .5 + O.sg * O.arc * O.k * 0; O.x = Math.cos(a) * r; O.y = Math.sin(a) * r;
          if (!O.fr) for (var j2 = 0; j2 < this.pl.length; j2++) { var pj = this.pl[j2]; if (j2 === i || !pj || R.o[j2]) continue; if (Math.hypot(pj.position.z - (P.z + O.x), pj.position.x - (P.x + O.y)) < PEG.near) { O.fr = 1; var rd = this.relDir(i, pj.position.z, pj.position.x).dir, lab = 'HP_frustrate_' + (rd === 'left' ? 'L' : rd === 'right' ? 'R' : 'F'); O.frL = lab; O.frT = .5; R.sh[j2] = PEG.shoveT;
              try { if (root.BH_POSE_HOOK) { root.BH_POSE_HOOK(this, { mode: 'frustrate', pose: lab, dir: rd, players: [{ i: i, g: p }], target: j2 }); root.BH_POSE_HOOK(this, { mode: 'shove', pose: 'HP_stumble_shove', players: [{ i: j2, g: pj }], by: i }); } } catch (er) { } break; } }
          if (Math.hypot(O.x, O.y) < PEG.jumpR || O.k >= 1) { O.ph = 'jump'; O.jt = 0; O.jx = O.x; O.jy = O.y; } } }
      var m = Math.hypot(O.x, O.y); if (m > PEG.maxR) { O.x *= PEG.maxR / m; O.y *= PEG.maxR / m; } P.z += O.x; P.x += O.y; R.pv[i] = [P.z - O.x, P.x - O.y];
      if (O.frT > 0) { O.frT -= dt; this.applyPose(i, O.frL, Math.min(1, O.frT * 4)); } }
    for (var k in R.sh) { if (R.sh[k] <= 0) { delete R.sh[k]; continue; } R.sh[k] -= dt; var b = this.pl[k]; if (b) { b.position.x += Math.sin(R.sh[k] * 60) * .003; this.applyPose(+k, 'HP_stumble_shove', 1); } }
    R.stubs = R.stubs.filter(function (S) { S.t += dt; var a = 1 - Math.max(0, (S.t - PEG.stubT * .6) / (PEG.stubT * .4)); S.m.material.opacity = a; if (a <= 0) { me.G.remove(S.m); S.m.geometry.dispose(); S.m.material.dispose(); return false; } return true; }); };
  // PEG JUMP: close to his peg he leaps back on: HP_pegjump_launch -> _air (legs splay out then fold in) -> _land (limbs flop down, settle on springs into his exact play
  // position + facing; the sim position is the target so it always ends exact). Placeholder = damped springs (PEG.spring = [stiffness, damping]) on arms, legs and head.
  R3.prototype.pegJump = function (i, O, P, dt) { var p = this.pl[i], k = p.userData.sk, bb = (k && k.lb && k.lb.b) || {}, S = O.sp || (O.sp = { x: 0, v: 0 }), K = PEG.spring;
    O.jt += dt; var hk = function (ph, u) { try { if (root.BH_POSE_HOOK) root.BH_POSE_HOOK(this, { mode: 'pegjump', phase: ph, u: u, players: [{ i: i, g: p }] }); } catch (e) { } }.bind(this);
    if (O.ph === 'jump') { var u = Math.min(1, O.jt / PEG.jumpT), ez = u * u * (3 - 2 * u); O.x = O.jx * (1 - ez); O.y = O.jy * (1 - ez); P.y += Math.sin(u * Math.PI) * PEG.jumpH;
      var sp = Math.sin(Math.min(1, u * 1.8) * Math.PI) * PEG.splay * (u < .55 ? 1 : 1 - (u - .55) / .45);   // splay out, then fold in
      O.lr = { Thigh_L: [0, 0, sp], Thigh_R: [0, 0, -sp], Shin_L: [-sp * .8, 0, 0], Shin_R: [-sp * .8, 0, 0] };   // Thigh_L +Z / Thigh_R -Z = leg out, Shin -X = knee bend
      var lab = u < .2 ? 'HP_pegjump_launch' : 'HP_pegjump_air'; this.applyPose(i, lab, 1); hk(u < .2 ? 'launch' : 'air', u); S.v -= dt * 3 * Math.cos(u * Math.PI);   // limbs lag the rise / fall
      if (u >= 1) { O.ph = 'land'; O.jt = 0; S.v += 2.2; } }
    else { O.x = O.y = 0; var a = -K[0] * S.x - K[1] * S.v; S.v += a * dt; S.x += S.v * dt; this.applyPose(i, 'HP_pegjump_land', Math.max(0, 1 - O.jt / PEG.settleT)); hk('land', O.jt / PEG.settleT);
      if (O.jt > PEG.settleT * 2 && Math.abs(S.x) < .002) O.done = 1; }
    var f = S.x; ['UpperArm_L', 'UpperArm_R', 'Head'].forEach(function (n, q) { var b = bb[n]; if (b) b.rotateX(f * (q === 2 ? .35 : .6)); }); var L2 = O.lr || (O.lr = {}); ['Thigh_L', 'Thigh_R'].forEach(function (n) { var a = L2[n] || [0, 0, 0]; L2[n] = [a[0] + f * .25, a[1], a[2]]; }); };
  R3.prototype.pegStub = function (x, y) { var R = this.pr; if (R.stubs.length > 6) return; var g = new THREE.CylinderGeometry(.0035, .004, .006, 7, 1, false), pos = g.attributes.position;
    for (var v = 0; v < pos.count; v++) if (pos.getY(v) > 0) pos.setY(v, .003 + (Math.sin(v * 2.7) * .5 + .5) * .004 * (pos.getX(v) > 0 ? 1 : .4));   // sheared, jagged top
    g.computeVertexNormals(); var m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: .9, roughness: .35, transparent: true })); m.position.copy(L3(x, y, .002)); m.rotation.y = Math.random() * 6; this.G.add(m); R.stubs.push({ m: m, t: 0 }); };
  // v0.9.54: verified headless against the rig (Thigh_L / Thigh_R world positions): the v0.9.53 left/right was mirrored; lt sign flipped. Now matches R3.relDirOf.
  R3.prototype.relDir = function (i, x, y) { var p = this.pl[i]; if (!p) return { dir: 'front', a: 0 }; var hy = p.rotation.y, fx = Math.cos(hy), fz = -Math.sin(hy), dx = y - p.position.x, dz = x - p.position.z;
    var fw = dx * fx + dz * fz, lt = dx * fz - dz * fx, a = Math.atan2(lt, fw), A = Math.abs(a); return { dir: A < Math.PI / 4 ? 'front' : A > Math.PI * .75 ? 'behind' : a > 0 ? 'left' : 'right', a: a }; };
  R3.relDirOf = function (fwdX, fwdY, tx, ty) { var a = Math.atan2(fwdX * ty - fwdY * tx, fwdX * tx + fwdY * ty), A = Math.abs(a); return A < Math.PI / 4 ? 'front' : A > Math.PI * .75 ? 'behind' : a > 0 ? 'left' : 'right'; };
  // ARRIVAL-TIMED SHOTS: pass on its way (st.to = receiver, st.pv = puck velocity): predict arrival on his blade, ramp HP_shot_windup so it is full SHT.fr (1 frame) before
  // arrival, HP_shot_impact (stick bend) at contact, then HP_shot_follow if he shoots (st.sht) within SHT.win s, else blend back to skating over SHT.back s.
  // Arrival already closer than SHT.late s when first seen = off-balance: HP_shot_catchweight instead of the follow. BH_POSE_HOOK gets {mode:'shot', phase, w, dir}.
  R3.prototype.shotTime = function (st, dt) { if (!st || this.ftIdx) { var H0 = this.shT; if (H0 && (H0.ph === 'fall' || H0.ph === 'getup')) { var p0 = this.pl[H0.i], m0 = p0 && p0.userData.sk && p0.userData.sk.m; if (m0) { m0.rotation.x = 0; m0.rotation.z = 0; m0.position.y = 0; } } /* v0.9.156: an interrupted fall must not leave the body tipped */ this.shT = null; return; } var H = this.shT, rd = (dt || 0) * this.rr(), to = st.to, pv = st.pv;
    if (to >= 0 && st.c < 0 && pv && Math.hypot(pv[0], pv[1]) > .2 && this.pl[to]) { var P = this.pl[to].position, rx = P.z - st.p[0], ry = P.x - st.p[1], v2 = pv[0] * pv[0] + pv[1] * pv[1], ta = (rx * pv[0] + ry * pv[1]) / v2;
      if (!H || H.i !== to || H.ph === 'follow' || H.ph === 'back') H = this.shT = { i: to, ph: 'windup', late: ta < SHT.late, t: 0, ta: ta }; else H.ta = ta; }
    if (!H) return; H.t += rd; var w = 0; if (H.ph === 'windup' || H.ph === 'impact') { var Pp = this.pl[H.i].position, md = Math.hypot(Pp.z - st.p[0], Pp.x - st.p[1]); H.md = Math.min(H.md == null ? 9 : H.md, md); }
    if (H.ph === 'fall' || H.ph === 'getup') return this.shotFall(H, st, rd);
    if (H.ph === 'windup') { if (st.to !== H.i && st.c !== H.i) { H.ph = 'back'; H.t = 0; } else { H.ta -= 0; var lead = H.ta - SHT.fr; w = Math.max(0, Math.min(1, 1 - lead / SHT.wind)); w = w * w * (3 - 2 * w); if (H.ta <= 0 || st.c === H.i) { H.ph = 'impact'; H.t = 0; } } }
    if (H.ph === 'impact') { w = 1; var sh = st.sht && st.sht[1] === H.i && st.sht[0] !== this.shSeen; if (sh) { this.shSeen = st.sht[0]; H.ph = 'follow'; H.t = 0; } else if (H.t > SHT.win) { /* v0.9.174 catch blend: a receiver who caught the puck and did not shoot is not a miss; blend back to skating instead of the miss wobble / HP_shot_follow. */ if (st.c === H.i && !/[?&]catchblend=0/.test(location.search)) { H.ph = 'back'; H.t = 0; } else this.shotMiss(H, st); } }
    if (H.ph === 'fall' || H.ph === 'getup') return;
    if (H.ph === 'wobble') { w = .5 * (1 - H.t / SHT.fol) * (1 + .3 * Math.sin(H.t * 30)); if (H.t > SHT.fol) { this.shotT = null; this.shT = null; return; } H.lab0 = 'HP_shot_follow'; }
    if (H.ph === 'air') { w = 1 - Math.max(0, (H.t - SHT.fol * .7) / (SHT.fol * .5)); if (H.t > SHT.fol * 1.2) { this.shT = null; return; } }
    if (H.ph === 'follow') { w = 1 - Math.max(0, (H.t - SHT.fol * .6) / (SHT.fol * .4)); if (H.t > SHT.fol) { this.shT = null; return; } }
    if (H.ph === 'back') { w = 1 - H.t / SHT.back; if (w <= 0) { this.shT = null; return; } }
    var lab = H.ph === 'wobble' || H.ph === 'air' ? 'HP_shot_follow' : H.ph === 'windup' ? 'HP_shot_windup' : H.ph === 'impact' ? 'HP_shot_impact' : H.ph === 'follow' ? (H.late ? 'HP_shot_catchweight' : 'HP_shot_follow') : 'HP_shot_windup';
    if (!this.applyPose(H.i, lab, w) && lab === 'HP_shot_catchweight') this.applyPose(H.i, 'HP_shot_follow', w);
    H.w = Math.round(w * 100) / 100; H.lab = lab; try { if (root.BH_POSE_HOOK) root.BH_POSE_HOOK(this, { mode: 'shot', phase: H.ph, late: H.late, w: w, t: H.ta, players: [{ i: H.i, g: this.pl[H.i] }], dir: this.relDir(H.i, st.p[0], st.p[1]).dir }); } catch (e) { } };
  // FIGHT ROLE POSES: the sim's combo move (st.ft.mv / la, Bubble.CB.mv[move].poses = {anticipation, hit, recovery}) picks the role by time since the tap; the pose plays
  // over the clip when it exists (BH_POSE_HOOK {mode:'fight', move, role, stance}). Stance (st.ft.st: 0 = left lead, 1 = right lead) is sent as a foot marker.
  R3.prototype.fightRoles = function (st) { var F = st && st.ft, CB = B.CB; this.ftRole = null; if (!F || !F.mv || !CB) return; var out = [];
    for (var s = 0; s < 2; s++) { var i = s ? F.b : F.a, M = CB.mv[F.mv[s]]; this.footMark(i, { foot: F.st[s] ? 'Rback' : 'Lback', lower: 1 }); if (!M) continue; var tl = F.t - F.la[s];
      var role = tl < M.wind * .75 ? 'anticipation' : tl < M.wind + .06 ? 'hit' : tl < M.busy + .25 ? 'recovery' : null; if (!role) continue; var nm = M.poses && M.poses[role], u = role === 'recovery' ? 1 - (tl - M.wind - .06) / (M.busy + .19) : 1;
      if (nm) this.applyPose(i, nm, Math.max(0, Math.min(1, u))); out.push([s, F.mv[s], role]); try { if (root.BH_POSE_HOOK) root.BH_POSE_HOOK(this, { mode: 'fight', move: F.mv[s], role: role, stance: F.st[s], step: F.cs[s], players: [{ i: i, g: this.pl[i] }] }); } catch (e) { } }
    this.ftRole = out; };
  // screen side of the two fighters (index 0 = F.a on the left, 1 = F.b on the left), with a little hysteresis
  R3.prototype.ftSideL = function (F) { var C = this.ftC, T = THREE; if (!C || !C.p || !this.persp) return null; var G = this.G, pc = this.persp, pr = function (q) { var v = G.localToWorld(new T.Vector3(q[1], .03, q[0])); pc.updateMatrixWorld(); v.project(pc); return v.x; };
    var d = pr(C.p[1]) - pr(C.p[0]); if (this.ftSL == null || C.id !== this.ftSLid) { this.ftSL = d >= 0 ? 0 : 1; this.ftSLid = C.id; } else if (Math.abs(d) > .04) this.ftSL = d > 0 ? 0 : 1; return this.ftSL; };
  R3.LEGS = LEGS;
  var GPOSE = { on: !/[?&]gpose=0/.test(location.search), dir: 'anim/goalie_v01/', n: ['ready', 'lowL', 'lowR'], tau: .2, lat: .16, near: .1, far: .8 };
  var _gq = new THREE.Quaternion(), _gq2 = new THREE.Quaternion(), _gp = new THREE.Vector3();
  // v0.9.43 goalie poses: puck in the goalie's model space (glTF: +Z = where he faces, +X = his left). Lean toward the near post's low pose by lateral offset x threat.
  // v0.9.52 goalie move poses (Justin's ReadyStance frames 1-8 in anim/poses_v01): the sim picks the move (st.gm[team] = [mode, target x, serial]) and the
  // save area to match; here we snap/blend to the pose in GM2.fr frames (1-3 @30fps), side-picked pads/launches by each pose's 'cover' (+1 = model +X = his left).
  var GM2 = { on: !/[?&]gm=0/.test(location.search), fps: 30, fr: [3, 2, 1, 2, 1, 2, 3], shuf: .35, drift: .035, lab: ['G_neutral', 'G_ready', 'pad', 'G_lowblock', 'launch', 'G_smother', 'post'], postW: .7 }; R3.GM2 = GM2; GM2.snap = !/[?&]gsnap=0/.test(location.search); GM2.v8 = !/[?&]gvar=0/.test(location.search); if (GM2.snap) GM2.fr[5] = 1;   // v0.9.107: snappier cover entry + block variants (gm[3]: 0 knees-down upright, 1 half-butterfly, 2 pad stack / kick)
  var _g51 = new THREE.Vector3(), _g52 = new THREE.Vector3(), _g53 = new THREE.Vector3();
  R3.prototype.gkPose = function (st, dt) { var L = this.poses || {}, M = this.poseMeta || {}; if (!GM2.on || !L.G_ready || !L.G_neutral || !L.G_padL || !L.G_launchR) return this.gkPose0(st, dt); root.BH_GK = this;
    var rd = (dt || 0) * this.rr(), replaying = !!this.rep;
    for (var i = 0; i < 12; i++) { var k = this.pl[i].userData.sk; if (!k || !k.gk || k.pegged) continue; var g = k.gk, tm = B.TR[i].t, gm = st && st.gm ? st.gm[tm] : null, rec = st && st.gk ? st.gk[tm] : null, mode = gm ? gm[0] : 1;
      if (rec && replaying) mode = rec[0];   // v0.9.59: replay uses recorded mode + blend, never re-picks from live puck AI
      if (!replaying && (this.ftIdx || !st || st.ov >= 0)) mode = st && st.ov >= 0 ? 0 : 1;
      if (!replaying && root.BH_GKF) { var sf = this.spr && this.spr[i]; mode = root.BH_GKF[0]; gm = [mode, (sf ? sf.z : .5) + root.BH_GKF[1]]; }   // test hook: force a goalie move [mode, x offset]
      var lab = GM2.lab[mode] || 'G_ready'; if (mode === 8 && GM2.v8 && gm && gm[3] != null) { lab = gm[3] === 1 ? 'pad' : gm[3] === 2 ? (L.G_kickL && L.G_kickR ? 'kick' : 'launch') : 'G_lowblock'; } if (lab === 'post') lab = 'launch';   // v0.9.53 post lock: launch-side pose held part way against the post
      if (lab === 'pad' || lab === 'launch' || lab === 'kick') { var sp = this.spr && this.spr[i], off = gm ? gm[1] - (sp ? sp.z : .5) : 0;   // rink x offset of the target (group z = rink x)
        this.G.updateWorldMatrix(true, false); k.mm.updateWorldMatrix(true, false); _g51.set(0, 0, 0); _g52.set(0, 0, 1); this.G.localToWorld(_g51); this.G.localToWorld(_g52); k.mm.worldToLocal(_g51); k.mm.worldToLocal(_g52);
        var sx = (_g52.x - _g51.x) * (off >= 0 ? 1 : -1) >= 0 ? 1 : -1, A = lab === 'pad' ? ['G_padL', 'G_padR'] : lab === 'kick' ? ['G_kickL', 'G_kickR'] : ['G_launchL', 'G_launchR'];
        lab = (M[A[1]] && M[A[1]].cover === sx) ? A[1] : (M[A[0]] && M[A[0]].cover === sx) ? A[0] : A[sx > 0 ? 1 : 0]; }
      g.lib = 1; g.shuf = mode <= 1 ? GM2.shuf : 0; g.out = g.out || {};
      if (lab !== g.cur || mode !== g.mode) { g.from = {}; for (var on in g.out) g.from[on] = g.out[on]; g.cur = lab; g.tb = 0; g.dur = (GM2.fr[mode] || 2) / GM2.fps; g.mode = mode; g.lab = lab; }
      var a; if (replaying && rec) { a = Math.max(0, Math.min(1, rec[1] != null ? rec[1] : 1)); g.tb = a * (g.dur || .05); }
      else { g.tb += rd; a = Math.min(1, g.tb / (g.dur || .05)); }
      var ez = (mode === 8 ? (GM2.snap ? 1 - Math.pow(1 - a, 3) : (a < .5 ? 4 * a * a * a : 1 - Math.pow(-2 * a + 2, 3) / 2)) : mode === 5 && GM2.snap ? 1 - (1 - a) * (1 - a) : a * a * (3 - 2 * a)) * (mode === 6 ? GM2.postW : 1), P = L[lab] || L.G_ready;
      for (var n in P) { var b = g.b[n]; if (!b) continue; var c = P[n], f = g.from && g.from[n] || c; _gq.set(f[0], f[1], f[2], f[3]); _gq2.set(c[0], c[1], c[2], c[3]); b.quaternion.copy(_gq).slerp(_gq2, ez);
        if (c.length > 4) b.position.set(f[4] + (c[4] - f[4]) * ez, f[5] + (c[5] - f[5]) * ez, f[6] + (c[6] - f[6]) * ez);
        var o = g.out[n] || (g.out[n] = []); o[0] = b.quaternion.x; o[1] = b.quaternion.y; o[2] = b.quaternion.z; o[3] = b.quaternion.w; if (c.length > 4) { o[4] = b.position.x; o[5] = b.position.y; o[6] = b.position.z; } }
      if (mode === 0 && !replaying) { var tt = this.clock || 0, sb = g.b.Spine1, hb = g.b.Hips; if (sb) sb.rotateY(Math.sin(tt * .7 + i) * GM2.drift); if (hb) hb.rotateZ(Math.sin(tt * .45 + i * 2) * GM2.drift * .5); }   // neutral: subtle drift (live only)
      if (replaying && rec) { g.look = g.look || [0, 0]; g.look[0] = rec[2] || 0; g.look[1] = rec[3] || 0; this.gkLookApply(k, g); }
      else this.gkLook(k, g, rd);
      g.dbg = [mode, lab, Math.round(a * 100) / 100]; } };
  // v0.9.52 head + neck track the puck inside a GLOOK.cone (rad) cone, yaw and pitch combined, split Neck/Head, smoothed
  var GLOOK = { on: !/[?&]glook=0/.test(location.search), cone: 40 * Math.PI / 180, neck: .4, k: 9 }, _gl1 = new THREE.Vector3(), _gl2 = new THREE.Vector3(), _glq = new THREE.Quaternion(), _glq2 = new THREE.Quaternion(), _glm = new THREE.Matrix4(); R3.GLOOK = GLOOK;
  R3.prototype.gkLook = function (k, g, rd) { var hb = g.b.Head, nb = g.b.Neck; if (!GLOOK.on || !hb || !nb || !this.puck) return; k.mm.updateMatrixWorld(true);
    this.puck.getWorldPosition(_gl1); k.mm.worldToLocal(_gl1); hb.getWorldPosition(_gl2); k.mm.worldToLocal(_gl2); _gl1.sub(_gl2);   // puck from the head, in model space (+Z facing, +X his left, +Y up)
    var yw = Math.atan2(_gl1.x, _gl1.z), pt = Math.atan2(_gl1.y, Math.hypot(_gl1.x, _gl1.z)), mg = Math.hypot(yw, pt); if (mg > GLOOK.cone) { yw *= GLOOK.cone / mg; pt *= GLOOK.cone / mg; }
    var L = g.look || (g.look = [0, 0]), e = 1 - Math.exp(-(rd || 0) * GLOOK.k); L[0] += (yw - L[0]) * e; L[1] += (pt - L[1]) * e;
    var self = this; [[nb, GLOOK.neck], [hb, 1 - GLOOK.neck]].forEach(function (q) { var b = q[0], w = q[1]; b.parent.updateMatrixWorld(true);
      _glm.copy(k.mm.matrixWorld).invert().multiply(b.parent.matrixWorld); _glq2.setFromRotationMatrix(_glm);   // model <- parent rotation
      _glq.setFromAxisAngle(_gl2.set(0, 1, 0), L[0] * w).multiply(new THREE.Quaternion().setFromAxisAngle(_gl1.set(-1, 0, 0), L[1] * w));   // model-space yaw then pitch (up = +)
      var pinv = _glq2.clone().invert(); b.quaternion.premultiply(pinv.multiply(_glq).multiply(_glq2)); b.updateMatrixWorld(true); }); };
  // v0.9.59: apply already-recorded head look (no live puck chase during replay)
  R3.prototype.gkLookApply = function (k, g) { var hb = g.b.Head, nb = g.b.Neck, L = g.look; if (!GLOOK.on || !hb || !nb || !L) return;
    [[nb, GLOOK.neck], [hb, 1 - GLOOK.neck]].forEach(function (q) { var b = q[0], w = q[1]; b.parent.updateMatrixWorld(true);
      _glm.copy(k.mm.matrixWorld).invert().multiply(b.parent.matrixWorld); _glq2.setFromRotationMatrix(_glm);
      _glq.setFromAxisAngle(_gl2.set(0, 1, 0), L[0] * w).multiply(new THREE.Quaternion().setFromAxisAngle(_gl1.set(-1, 0, 0), L[1] * w));
      var pinv = _glq2.clone().invert(); b.quaternion.premultiply(pinv.multiply(_glq).multiply(_glq2)); b.updateMatrixWorld(true); }); };
  R3.prototype.gkPose0 = function (st, dt) { root.BH_GK = this; var P = this.gPoses; if (!P) return; var e = 1 - Math.exp(-(dt || 0) / GPOSE.tau);
    for (var i = 0; i < 12; i++) { var k = this.pl[i].userData.sk; if (!k || !k.gk || k.pegged) continue; var g = k.gk, wl = 0, wr = 0, rec = st && st.gk ? st.gk[B.TR[i].t] : null;
      if (this.rep && rec) { wl = Math.max(0, rec[1] || 0); wr = 0; g.w[0] = wl; g.w[1] = wr; }   // v0.9.59: recorded blend, no live puck lean in replay
      else if (st && this.puck) { k.mm.updateWorldMatrix(true, false); this.puck.getWorldPosition(_gp); k.mm.worldToLocal(_gp); var lat = _gp.x * g.sc, fwd = _gp.z * g.sc; g.dbg = [lat, fwd];
        var thr = fwd < -.03 ? 0 : Math.max(0, Math.min(1, 1 - (fwd - GPOSE.near) / (GPOSE.far - GPOSE.near))), s = Math.max(-1, Math.min(1, lat / GPOSE.lat)) * thr;
        if (s > 0) wl = s; else wr = -s; }
      if (!this.rep && (this.ftIdx || (st && st.pz > 0))) wl = wr = 0;
      g.w[0] += (wl - g.w[0]) * e; g.w[1] += (wr - g.w[1]) * e; var side = g.w[0] >= g.w[1] ? P.lowL : P.lowR, w = Math.max(g.w[0], g.w[1]);
      for (var n in P.ready) { var b = g.b[n]; if (!b) continue; var a = P.ready[n], c = side[n] || a; _gq.set(a[0], a[1], a[2], a[3]); _gq2.set(c[0], c[1], c[2], c[3]); b.quaternion.copy(_gq).slerp(_gq2, w);
        if (a.length > 4) b.position.set(a[4] + (c[4] - a[4]) * w, a[5] + (c[5] - a[5]) * w, a[6] + (c[6] - a[6]) * w); } } };
  // v0.9.52 high-glove catch hook: the sim catches an airborne puck inside a player's catch sphere (st.hc = [player, serial, height]). If Justin's 3 stills
  // exist (poses_v01: HP_catch1/2/3 for skaters, G_catch1/2/3 for goalies = reach high, halfway, to the ice) they play over HC.t s; until then BH_POSE_HOOK
  // gets {mode:'catch', kind:'high'} each frame of the catch with t 0..1 so a pose can be dropped in.
  var HC = { t: .3, fr: [0, .35, 1] }; R3.HC = HC;
  R3.prototype.hcatch = function (st, dt) { var hc = st && st.hc; if (hc && hc[1] !== this.hcSeen) { if (this.hcSeen != null || !this.rep) this.hcRun = { i: hc[0], t: 0, z: hc[2] }; this.hcSeen = hc[1]; }
    var H = this.hcRun; if (!H) return; H.t += (dt || 0) * this.rr(); var u = Math.min(1, H.t / HC.t), k = this.pl[H.i] && this.pl[H.i].userData.sk, pre = k && k.gk ? 'G_' : 'HP_', L = this.poses || {};
    var seq = [L[pre + 'catch1'], L[pre + 'catch2'], L[pre + 'catch3']]; if (seq[0] && seq[1] && seq[2] && k) { var s3 = u < .5 ? 0 : 1, w = u < .5 ? u / .5 : (u - .5) / .5, w0 = Math.sin(Math.min(1, u * 4) * Math.PI / 2) * (1 - Math.max(0, (u - .85) / .15));
        this.applyPose(H.i, pre + 'catch' + (s3 + 1), w0 * (1 - w)); this.applyPose(H.i, pre + 'catch' + (s3 + 2), w0 * w); }
    try { if (root.BH_POSE_HOOK) root.BH_POSE_HOOK(this, { mode: 'catch', kind: 'high', t: u, players: [{ i: H.i, g: this.pl[H.i] }], z: H.z }); } catch (e) { }
    if (u >= 1) this.hcRun = null; };
  // ---- v0.9.61 Justin skater poses (frames 1-5) ----
  // ALIAS: older hook labels play the new stills when no pose of that name exists. GLIDE: base upper body for skaters, applied after the clips each frame.
  // HCJ: skater high catch = reachHigh (ramp in rT s; if the puck was above JMP.z a small hop of JMP.h held in reachHigh for JMP.t s until he lands), then
  // (catches below HCJ.hi skip the reach and go straight to puckDown) puckDown blended straight in over pdT s (no in-between pose yet), held pdH s, released over outT s. Goalies keep the v0.9.52 catch.
  var ALIAS = { HP_shot_windup: 'HP_slapWind', HP_shot_impact: 'HP_slapWind', HP_shot_follow: 'HP_slapFire', HP_pegjump_launch: 'HP_reachHigh', HP_pegjump_air: 'HP_reachHigh' };
  var GLIDE = { on: !/[?&]glide=0/.test(location.search), w: 1 }, HCJ = { hi: .05, rT: .08, pdT: .22, pdH: .25, outT: .25, JMP: { z: .088, h: .028, t: .42 } };
  R3.ALIAS = ALIAS; R3.GLIDE = GLIDE; R3.HCJ = HCJ;
  var oAP61 = R3.prototype.applyPose; R3.prototype.applyPose = function (i, label, w) { var P = this.poses || {}; if (!P[label] && ALIAS[label] && P[ALIAS[label]]) label = ALIAS[label]; return oAP61.call(this, i, label, w); };
  // v0.9.62 STICK-IN-HAND: HP_*_v02.json carry stick.bones = each deform stick bone's evaluated transform in Hand_R space (xyzw + t, glTF Y-up, from
  //   HockeyPlayerPoses.blend frames 1-5, STK_Top keyed by Justin). Every applyPose of such a pose blends that set into k.stkA (same weights as the body pose);
  //   stickAttach() (end of the frame, after legs/shots/fights) then places STK_Butt / STK_Shaft_0-7 / STK_Blade at Hand_R.matrixWorld x rel.
  //   Mirror comes free (wrap scale.x=-1 sits above Hand_R). Skipped for goalies, fights (sticks hidden), and while a helmet/stick ragdoll is out
  //   (hlm.o[i]); clips/physics own the stick then exactly as in v0.9.61. ?stickhand=0 turns it off. Replays use the same render path.
  var STKH = { on: !/[?&]stickhand=0/.test(location.search), order: ['STK_Butt', 'STK_Shaft_0', 'STK_Shaft_1', 'STK_Shaft_2', 'STK_Shaft_3', 'STK_Shaft_4', 'STK_Shaft_5', 'STK_Shaft_6', 'STK_Shaft_7', 'STK_Blade'] }; R3.STKH = STKH;
  var oAP62 = R3.prototype.applyPose; R3.prototype.applyPose = function (i, label, w) { var r = oAP62.call(this, i, label, w); if (!r || !STKH.on) return r;
    var P = this.poses || {}; if (!P[label] && ALIAS[label]) label = ALIAS[label]; var S = this.poseStick && this.poseStick[label], k = this.pl[i] && this.pl[i].userData.sk; if (!S || !k || k.gk) return r;
    w = w == null ? 1 : Math.max(0, Math.min(1, w)); if (!(w > 0)) return r; var A = k.stkA;
    if (!A) { A = k.stkA = { a: w, b: {} }; for (var n in S) { var v = S[n]; A.b[n] = { q: new THREE.Quaternion(v[0], v[1], v[2], v[3]), t: new THREE.Vector3(v[4], v[5], v[6]) }; } }
    else { for (var n2 in S) { var v2 = S[n2], c = A.b[n2]; if (!c) continue; c.q.slerp(_lq2.set(v2[0], v2[1], v2[2], v2[3]), w); c.t.lerp(new THREE.Vector3(v2[4], v2[5], v2[6]), w); } A.a += (1 - A.a) * w; }
    return r; };
  var _sm = new THREE.Matrix4(), _sm2 = new THREE.Matrix4(), _sp = new THREE.Vector3(), _sq = new THREE.Quaternion(), _ss = new THREE.Vector3(), _sp2 = new THREE.Vector3(), _sq2 = new THREE.Quaternion(), _one = new THREE.Vector3(1, 1, 1);
  // v0.9.170 STICK LOCK: every skater who is holding his stick gets ONE fixed grip in Hand_R space, the shared grip of
  //   Hockey_Pose_IdleGlide_v01.blend frame 1 (= HP_idleGlide_v01.json stick.bones; FaceoffTense, TenseGlide, SkateSlow/Fast and
  //   BodyCheckFront carry the same one). Per-pose stick offsets are no longer blended and the stick never falls back to the clip path.
  //   Left on the v0.9.168 behaviour: fights, a dropped/loose stick, knockdowns (st.dn / st.kd, rag135, shot-miss fall/getup) and the
  //   goalie toss (lift / ragdoll / scramble). A stick that has come back into his hands after a helmet pop (hlm.o[i].sb) is locked again.
  //   Goalies untouched. ?sticklock=0 = v0.9.168 behaviour; ?stickhand=0 still turns all hand attachment off.
  var STKLOCK = { on: STKH.on && !/[?&]sticklock=0/.test(location.search), grip: {"STK_Butt":[-0.55515,-0.38133,0.69537,0.25071,-0.02403,0.06337,-0.04635],"STK_Shaft_0":[0.38133,-0.55515,-0.25071,0.69537,-0.02403,0.06337,-0.04635],"STK_Shaft_1":[0.38133,-0.55515,-0.25071,0.69537,-0.03323,0.1352,0.0532],"STK_Shaft_2":[0.38122,-0.55521,-0.25061,0.69542,-0.04243,0.20703,0.15276],"STK_Shaft_3":[0.38122,-0.55521,-0.25061,0.69542,-0.05163,0.27886,0.25232],"STK_Shaft_4":[0.38122,-0.55521,-0.25061,0.69542,-0.06083,0.35069,0.35188],"STK_Shaft_5":[0.38122,-0.55521,-0.25061,0.69542,-0.07003,0.42252,0.45144],"STK_Shaft_6":[0.38133,-0.55515,-0.25071,0.69537,-0.07922,0.49435,0.551],"STK_Shaft_7":[0.38133,-0.55515,-0.25071,0.69537,-0.08842,0.56618,0.65055],"STK_Blade":[0.55369,-0.38346,-0.4814,0.56093,-0.09762,0.63801,0.75011]}, A: null, locked: 0, free: 0 };
  R3.STKLOCK = STKLOCK; root.BH_STKLOCK = STKLOCK;
  STKLOCK.A = { a: 1, b: {} };
  for (var gn in STKLOCK.grip) { var gv = STKLOCK.grip[gn]; STKLOCK.A.b[gn] = { q: new THREE.Quaternion(gv[0], gv[1], gv[2], gv[3]).normalize(), t: new THREE.Vector3(gv[4], gv[5], gv[6]) }; }
  R3.prototype.stickLockFree = function (i, k) {
    var st = this._stkSt, rep = !!this.rep;
    if (!k || k.gk || k.pegged || !k.m || (B.TR && B.TR[i] && B.TR[i].k === 'G')) return 'skip';
    if ((this.ftIdx && this.ftIdx[i] != null) || (st && st.ft && (st.ft.a === i || st.ft.b === i || st.ft.i === i || st.ft.j === i || (Array.isArray(st.ft) && (st.ft[0] === i || st.ft[1] === i)) || (Array.isArray(st.ft.p) && (st.ft.p[0] === i || st.ft.p[1] === i))))) return 'fight';
    if (st && ((st.dn && st.dn[i] > 0) || (st.kd && st.kd[i] > 0))) return 'knockdown';
    if (this.shT && this.shT.i === i && (this.shT.ph === 'fall' || this.shT.ph === 'getup')) return 'fall';
    if (!rep) {
      if (B.RAG135 && B.RAG135.active && B.RAG135.active[i]) return 'ragdoll';
      var T8 = root.BH994 && root.BH994.tossed8 && root.BH994.tossed8[i]; if (T8 && T8.phase !== 'approach') return 'toss';
      var O = this.hlm && this.hlm.o && this.hlm.o[i]; if (O && O.ph !== 'done' && O.ph !== 'back' && !O.sb) return 'loose';
    } else if (st && st.stkO && st.stkO.indexOf && st.stkO.indexOf(i) >= 0) return 'loose';
    if (!rep && k.sticks && k.sticks.length && !k.sticks.some(function (o) { return o.visible; })) return 'loose';
    return '';
  };
  R3.prototype.stickLockOne = function (k) {
    var bb = k.stkB; if (!bb) { bb = k.stkB = {}; k.m.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); }
    var hand = bb.Hand_R; if (!hand || !bb.STK_Butt) return false;
    k.m.updateMatrixWorld(true);
    for (var j = 0; j < STKH.order.length; j++) { var b = bb[STKH.order[j]], c = STKLOCK.A.b[STKH.order[j]]; if (!b || !c || !b.parent) continue;
      _sm.compose(c.t, c.q, _one).premultiply(hand.matrixWorld);
      _sm2.copy(b.parent.matrixWorld).invert().multiply(_sm); _sm2.decompose(b.position, b.quaternion, b.scale); b.updateMatrixWorld(true); }
    // v0.9.170: HP_idle_ready_v01.glb skins the whole visible Stick mesh to STK_Rigid (child of STK_Top), not to the deform bones above.
    //   Carry STK_Rigid along with STK_Shaft_0 using their bind-pose relation, so the rendered shaft and blade sit on the locked grip.
    var rg = bb.STK_Rigid, s0 = bb.STK_Shaft_0;
    if (rg && rg.parent && s0) {
      if (k.stkRg === undefined) { k.stkRg = null; var sm = k.sticks && k.sticks[0], skl = sm && sm.skeleton;
        if (skl) { var ir = skl.bones.indexOf(rg), i0 = skl.bones.indexOf(s0);
          if (ir >= 0 && i0 >= 0) k.stkRg = new THREE.Matrix4().copy(skl.boneInverses[i0]).multiply(new THREE.Matrix4().copy(skl.boneInverses[ir]).invert()); } }
      if (k.stkRg) { _sm.multiplyMatrices(s0.matrixWorld, k.stkRg); _sm2.copy(rg.parent.matrixWorld).invert().multiply(_sm); _sm2.decompose(rg.position, rg.quaternion, rg.scale); rg.updateMatrixWorld(true); k.stkRgOn = 1; }
    }
    k.stkOn = 1; return true;
  };
  R3.prototype.stickLockRelease = function (k) {   // the mixer skips unchanged tracks, so hand STK_Rigid back to its rest offset explicitly
    if (!k.stkRgOn) return; k.stkRgOn = 0; var rg = k.stkB && k.stkB.STK_Rigid; if (!rg) return;
    rg.position.set(0, 0, 0); rg.quaternion.set(0, 0, 0, 1); rg.scale.set(1, 1, 1); rg.updateMatrixWorld(true); };
  R3.prototype.stickLockPass = function () {   // re-seat every locked stick on the final hand transform
    if (!STKLOCK.on || !this.pl || this._noPose) return;
    for (var i = 0; i < this.pl.length; i++) { var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.stkLock) continue;
      if (this.stickLockFree(i, k)) { k.stkLock = 0; this.stickLockRelease(k); continue; }
      this.stickLockOne(k); }
  };
  R3.prototype.stickAttach = function () { var H = this.hlm && this.hlm.o;
    for (var i = 0; i < this.pl.length; i++) { var k = this.pl[i] && this.pl[i].userData.sk; if (!k) continue; var A = k.stkA; k.stkA = null;
      k.stkLock = 0;
      if (STKLOCK.on && !k.gk) { var why = this.stickLockFree(i, k); k.stkWhy = why;
        if (!why) { if (this.stickLockOne(k)) { k.stkLock = 1; STKLOCK.locked++; continue; } }
        else if (why !== 'skip') STKLOCK.free++; }
      if (k.stkRgOn) this.stickLockRelease(k);
      if (!STKH.on || !A || k.gk || (H && H[i]) || (this.ftIdx && this.ftIdx[i] != null)) { k.stkOn = 0; continue; }
      var bb = k.stkB; if (!bb) { bb = k.stkB = {}; k.m.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); }
      var hand = bb.Hand_R; if (!hand || !bb.STK_Butt) continue; k.m.updateMatrixWorld(true); k.stkOn = A.a;
      for (var j = 0; j < STKH.order.length; j++) { var b = bb[STKH.order[j]], c = A.b[STKH.order[j]]; if (!b || !c || !b.parent) continue;
        _sm.compose(c.t, c.q, _one).premultiply(hand.matrixWorld);   // target world
        if (A.a < .999) { _sm.decompose(_sp, _sq, _ss); b.matrixWorld.decompose(_sp2, _sq2, _ss); _sp2.lerp(_sp, A.a); _sq2.slerp(_sq, A.a); _sm.compose(_sp2, _sq2, _ss); }
        _sm2.copy(b.parent.matrixWorld).invert().multiply(_sm); _sm2.decompose(b.position, b.quaternion, b.scale); b.updateMatrixWorld(true); } } };
  R3.prototype.glideBase = function (st) { if (!GLIDE.on || !this.poses || !this.poses.HP_glide) return; for (var i = 0; i < 12; i++) { var p = this.pl[i], k = p && p.userData.sk; if (!k || k.gk || k.pegged || !k.av) continue;
      if (this.ftIdx && this.ftIdx[i] != null) continue; this.applyPose(i, 'HP_glide', GLIDE.w); } };
  var oHC61 = R3.prototype.hcatch; R3.prototype.hcatch = function (st, dt) { this.glideBase(st); var hc = st && st.hc, L = this.poses || {};
    if (!L.HP_reachHigh || !L.HP_puckDown) return oHC61.call(this, st, dt);
    if (hc && hc[1] !== this.hcSeen) { var k0 = this.pl[hc[0]] && this.pl[hc[0]].userData.sk; if (k0 && k0.gk) return oHC61.call(this, st, dt);
      if (this.hcSeen != null || !this.rep) this.hcRun = { i: hc[0], t: 0, z: hc[2], sk: 1, hi: hc[2] > HCJ.hi, jump: hc[2] > HCJ.JMP.z }; this.hcSeen = hc[1]; }
    var H = this.hcRun; if (!H || !H.sk) return oHC61.call(this, st, dt); H.t += (dt || 0) * this.rr();
    var p = this.pl[H.i], k = p && p.userData.sk, wr = k && k.m && k.m.parent, J = HCJ.JMP, ta = H.jump ? J.t : H.hi ? HCJ.rT : 0, t = H.t, rw, pw, u;
    if (wr) wr.position.y = H.jump && t < J.t ? J.h * Math.sin(Math.PI * t / J.t) : 0;
    if (t < ta) { rw = H.jump ? Math.min(1, t / HCJ.rT) : t / HCJ.rT; pw = 0; H.ph = H.jump ? 'air' : 'reach'; }
    else { u = t - ta; rw = 1; pw = Math.min(1, u / HCJ.pdT); H.ph = 'down'; if (u > HCJ.pdT + HCJ.pdH) { var o = 1 - (u - HCJ.pdT - HCJ.pdH) / HCJ.outT; rw = pw = Math.max(0, o); H.ph = 'out'; } }
    if (H.hi) this.applyPose(H.i, 'HP_reachHigh', rw); else if (H.ph === 'down') pw = Math.min(1, (t - ta) / HCJ.pdT); if (pw > 0) this.applyPose(H.i, 'HP_puckDown', H.ph === 'out' ? 1 : pw);
    if (H.ph === 'out') this.applyPose(H.i, 'HP_glide', 1 - rw);
    try { if (root.BH_POSE_HOOK) root.BH_POSE_HOOK(this, { mode: 'catch', kind: 'high', phase: H.ph, jump: H.jump, t: t, players: [{ i: H.i, g: p }], z: H.z }); } catch (e) { }
    if (H.ph === 'out' && rw <= 0) { if (wr) wr.position.y = 0; this.hcRun = null; } };
  // v0.9.63 PCTL: carrier (st.c) holding the puck on his stick blends toward HP_puckDown by PCTL.w (smoothed, PCTL.tau s); skipped during a catch run,
  //   a shot run, faceoffs, fights and for goalies. Weight decays back to the glide base when he loses the puck.
  var PCTL = { on: !/[?&]pctl=0/.test(location.search), w: .45, tau: .15 }; R3.PCTL = PCTL;
  var oHC63 = R3.prototype.hcatch; R3.prototype.hcatch = function (st, dt) { oHC63.call(this, st, dt); if (!PCTL.on || !st || !this.poses || !this.poses.HP_puckDown) return;
    var W = this.pctlW = this.pctlW || [], e = Math.min(1, (dt || 0) / PCTL.tau), hc = this.hcRun, sh = this.shT && this.shT.ph !== 'back' ? this.shT : null;
    for (var i = 0; i < 12; i++) { var k = this.pl[i] && this.pl[i].userData.sk; if (!k || k.gk || k.pegged) { W[i] = 0; continue; }
      var on = st.c === i && !(st.pz > 0) && !(this.ftIdx && this.ftIdx[i] != null) && !(hc && hc.i === i) && !(sh && sh.i === i) ? PCTL.w : 0;
      W[i] = (W[i] || 0) + (on - (W[i] || 0)) * e; if (W[i] > .01) this.applyPose(i, 'HP_puckDown', W[i]); } };
  // headless pose check: root.BH_POSE_TEST = 'HP_slapWind' etc holds that pose on every skater (?posetest=label)
  var PT = (location.search.match(/[?&]posetest=(\w+)/) || [])[1]; if (PT) root.BH_POSE_TEST = PT;
  var oGB = R3.prototype.glideBase; R3.prototype.glideBase = function (st) { oGB.call(this, st); var T = root.BH_POSE_TEST; if (!T || !this.poses || !this.poses[T]) return; for (var i = 0; i < 12; i++) { var k = this.pl[i] && this.pl[i].userData.sk; if (k && !k.gk) this.applyPose(i, T, 1); } };
  // v0.9.64 SWING: the carrier's own shot (avOne 'slap', st.sw) now plays Justin's stills: HP_slapWind ramps in up to the clip's hit marker, then HP_slapFire
  //   through the follow-through, fading back to the glide base at the end of the clip. ?swing=0 = v0.9.63 (clip only).
  var SWING = { on: !/[?&]swing=0/.test(location.search), inT: .12, outT: .25 }; R3.SWING = SWING;
  var oHC64 = R3.prototype.hcatch; R3.prototype.hcatch = function (st, dt) { oHC64.call(this, st, dt); if (!SWING.on || !this.poses || !this.poses.HP_slapWind || !this.poses.HP_slapFire) return;
    var M = this.avMeta || {}, hit = (M.slap && M.slap.hit_s) || .4;
    for (var i = 0; i < 12; i++) { var k = this.pl[i] && this.pl[i].userData.sk; if (!k || k.gk || !k.av || !k.av.slap) continue; var a = k.av.slap;
      if (k.one !== a || !a.isRunning()) continue; var t = a.time, d = a.getClip().duration || 1, wI = Math.min(1, t / SWING.inT), wO = Math.min(1, Math.max(0, (d - t) / SWING.outT));
      if (t < hit) this.applyPose(i, 'HP_slapWind', wI * wO); else { this.applyPose(i, 'HP_slapWind', wO); this.applyPose(i, 'HP_slapFire', Math.min(1, (t - hit) / .08) * wO); } } };
  // v0.9.65 UPRIGHT: before the stick is placed, each skater's Hips->Head line is capped at UPRIGHT.max rad from the wrap's vertical. The excess
  //   is taken out on the Hips bone only (thighs counter-rotated so legs keep their pose); the wrap/root (k.m, k.m.parent) is never tilted.
  //   The skating clip's COG pitch + glide still read ~52 deg in v0.9.64; now a modest crouch. Goalies untouched. ?upright=0 off.
  var UPRIGHT = { on: !/[?&]upright=0/.test(location.search), max: .3, tau: .06, feet: !/[?&]upfeet=0/.test(location.search) }; var _uf0 = new THREE.Vector3(), _uf1 = new THREE.Vector3(), _uf2 = new THREE.Vector3(); R3.UPRIGHT = UPRIGHT;
  var _ua = new THREE.Vector3(), _ub = new THREE.Vector3(), _uu = new THREE.Vector3(), _uq = new THREE.Quaternion(), _uq2 = new THREE.Quaternion(), _uq3 = new THREE.Quaternion(), _uqL = new THREE.Quaternion(), _uqR = new THREE.Quaternion();
  var oSA65 = R3.prototype.stickAttach; R3.prototype.stickAttach = function () { if (UPRIGHT.on) this.upright(); oSA65.call(this); };
  R3.prototype.upright = function () { var dt = this.lastDt || .016, U = this.upC = this.upC || [];
    for (var i = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), i < this.pl.length; i++) { var p = this.pl[i], k = p && p.userData.sk; if (!k || k.gk || !k.m || !k.m.parent) continue; if (k.fightMute184 && window.BHFM184.gate(k, 'upright')) continue;
      var bb = k.stkB; if (!bb) { bb = k.stkB = {}; k.m.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); }
      var hip = bb.Hips, hd = bb.Head; if (!hip || !hd || !hip.parent) continue; if (UPRIGHT.feet) { if (!k.cg0) k.cg0 = hip.parent.position.clone(); hip.parent.position.copy(k.cg0); } k.m.updateMatrixWorld(true);   // v0.9.66: COG shift re-based each frame (no accumulation)
      hip.getWorldPosition(_ua); hd.getWorldPosition(_ub); _ub.sub(_ua); k.m.parent.getWorldQuaternion(_uq); _uu.set(0, 1, 0).applyQuaternion(_uq);
      var ang = _ub.angleTo(_uu), ex = Math.max(0, ang - UPRIGHT.max), e = Math.min(1, dt / UPRIGHT.tau); U[i] = (U[i] || 0) + (ex - (U[i] || 0)) * e;
      var c = Math.min(U[i], ex + .05); if (!(c > 1e-3)) continue; _ua.crossVectors(_ub, _uu); if (_ua.lengthSq() < 1e-12) continue; _ua.normalize();
      var tL = bb.Thigh_L, tR = bb.Thigh_R; if (tL) tL.getWorldQuaternion(_uqL); if (tR) tR.getWorldQuaternion(_uqR);
      var fL = bb.Foot_L, fR = bb.Foot_R, fk = UPRIGHT.feet && fL && fR; if (fk) { fL.getWorldPosition(_uf0); fR.getWorldPosition(_uf1); _uf0.add(_uf1).multiplyScalar(.5); }
      hip.getWorldQuaternion(_uq2); _uq3.setFromAxisAngle(_ua, c).multiply(_uq2);                       // new Hips world
      hip.parent.getWorldQuaternion(_uq); hip.quaternion.copy(_uq.invert().multiply(_uq3)); hip.updateMatrixWorld(true);
      [[tL, _uqL], [tR, _uqR]].forEach(function (t) { if (!t[0] || !t[0].parent) return; t[0].parent.getWorldQuaternion(_uq); t[0].quaternion.copy(_uq.invert().multiply(t[1])); });
      k.m.updateMatrixWorld(true);
      if (fk) { var cg = hip.parent; fL.getWorldPosition(_uf1); fR.getWorldPosition(_uf2); _uf1.add(_uf2).multiplyScalar(.5).sub(_uf0); _uf1.projectOnPlane(_uu);   // v0.9.66: feet stay where they were planted; the body (COG) carries the correction
        if (cg.parent) { cg.getWorldPosition(_uf2).sub(_uf1); cg.parent.worldToLocal(_uf2); cg.position.copy(_uf2); k.m.updateMatrixWorld(true); } } } if (window.BHFM184.pending) window.BHFM184.end(); };
  // v0.9.64 GROUND: after every layer (clips, stills, procedural legs, stick) the lowest toe / foot of each skater is snapped onto the ice (smoothed, clamped
  //   to GROUND.max) so no pose can leave him floating or sunk. Jumps lift the outer wrap, so they still read. ?ground=0 off.
  var GROUND = { on: !/[?&]ground=0/.test(location.search), toe: .0031, max: .03, tau: .05 }; R3.GROUND = GROUND; var _gv = new THREE.Vector3();
  var oSA64 = R3.prototype.stickAttach; R3.prototype.stickAttach = function () { oSA64.call(this); if (!GROUND.on) return; var dt = this.lastDt || .016;
    for (var i = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), i < this.pl.length; i++) { var p = this.pl[i], k = p && p.userData.sk; if (!k || k.gk || !k.m || !k.m.parent) continue; if (k.fightMute184 && window.BHFM184.gate(k, 'ground')) continue;
      var bb = k.stkB; if (!bb) { bb = k.stkB = {}; k.m.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); } if (!bb.Toe_L || !bb.Toe_R) continue;
      var wr = k.m.parent; wr.updateMatrixWorld(true); var base = wr.getWorldPosition(_gv).y, lo = 9;
      ['Toe_L', 'Toe_R', 'Foot_L', 'Foot_R'].forEach(function (n) { if (bb[n]) lo = Math.min(lo, bb[n].getWorldPosition(_gv).y - base); });
      var sy = k.m.position.y, tgt = Math.max(-GROUND.max, Math.min(GROUND.max, sy + GROUND.toe - lo)); k.m.position.y = sy + (tgt - sy) * Math.min(1, dt / GROUND.tau); k.m.updateMatrixWorld(true); } if (window.BHFM184.pending) window.BHFM184.end(); };
  // v0.9.64 CAM CLEAR: replay / cine / slow-mo cameras could end up behind the boards or inside the cabinet (Justin's clip 0:34 / 0:38: a grey wall fills the screen).
  //   Before rendering those cameras, a ray from the shot's look point to the camera is tested against the boards / cabinet / table; on a hit the camera is pulled in
  //   to CAMC.gap in front of it. Live broadcast camera untouched. ?camclear=0 off.
  var CAMC = { on: !/[?&]camclear=0/.test(location.search), gap: .04 }; R3.CAMC = CAMC; var _rc = new THREE.Raycaster(), _c0 = new THREE.Vector3(), _c1 = new THREE.Vector3();
  R3.prototype.camClear = function (cam, look) { if (!CAMC.on) return; var self = this;
    if (!this.camBlk || this.camBlkA !== !!this.arena) { var bl = []; (this.proc || []).forEach(function (m) { if (m.isMesh && m.visible) bl.push(m); });
      if (this.arena) this.arena.traverse(function (o) { if (o.isMesh && o.visible && /^(boards|cabinet|table_top)/.test(o.name)) bl.push(o); }); this.camBlk = bl; this.camBlkA = !!this.arena; }
    if (!this.camBlk.length) return; if (!look) look = this.puck ? this.puck.getWorldPosition(_c1) : null; if (!look) return;
    _c0.copy(cam.position).sub(look); var dist = _c0.length(); if (dist < 1e-4) return; _c0.divideScalar(dist); _rc.set(look, _c0); _rc.far = dist; _rc.near = 0;
    var h = _rc.intersectObjects(this.camBlk, false)[0]; if (!h) return; cam.position.copy(look).addScaledVector(_c0, Math.max(.02, h.distance - CAMC.gap)); cam.lookAt(look); cam.updateMatrixWorld(true); };
  // v0.9.65 CAM GUARD: every perspective camera (live phone/TV views, replays, cine, fights, intro, period-end pull-outs) is checked last, before render:
  //   kept inside the bar room box (ROOM minus CAMG.room, under the ceiling line), pulled in front of the boards / cabinet / table when they block the look
  //   point, moved off the glass dome surface (camera near-plane was slicing it), and pushed out of any player's body column. Orientation is kept.
  //   The top-down ortho view is untouched. ?camguard=0 off.
  var CAMG = { on: !/[?&]camguard=0/.test(location.search), gap: .04, glass: .04, pr: .045, ph: .16, room: .5 }; R3.CAMG = CAMG; var _g0 = new THREE.Vector3(), _g1 = new THREE.Vector3(), _g2 = new THREE.Vector3(), _grc = new THREE.Raycaster();
  R3.prototype.camGuard = function (cam, look) { if (!CAMG.on) return; var mv = 0, self = this;
    if (!this.cgB || this.cgA !== !!this.arena) { var op = [], gl = []; (this.proc || []).forEach(function (m) { if (m.isMesh && m.visible) op.push(m); });
      if (this.arena) this.arena.traverse(function (o) { if (!o.isMesh || !o.visible) return; if (/^(boards|cabinet|table_top)/.test(o.name)) op.push(o); else if (/^glass/.test(o.name)) gl.push(o); }); this.cgB = { op: op, gl: gl }; this.cgA = !!this.arena; }
    if (this.room) { var p = this.G.worldToLocal(_g0.copy(cam.position)), m = CAMG.room, cx = L / 2, cz = .5, x0 = p.x, y0 = p.y, z0 = p.z;
      p.x = Math.max(cx - ROOM.w / 2 + m, Math.min(cx + ROOM.w / 2 - m, p.x)); p.z = Math.max(cz - ROOM.d / 2 + m, Math.min(cz + ROOM.d / 2 - m, p.z)); p.y = Math.max(ROOM.floor + m, Math.min(ROOM.floor + ROOM.h - m, p.y));
      if (p.x !== x0 || p.y !== y0 || p.z !== z0) { cam.position.copy(this.G.localToWorld(p)); mv = 1; } }
    if (!look && this.puck) look = this.puck.getWorldPosition(_g1);
    if (look) { _g2.copy(cam.position).sub(look); var dist = _g2.length(); if (dist > 1e-4) { _g2.divideScalar(dist); _grc.set(look, _g2); _grc.near = 0; _grc.far = dist + CAMG.glass;
      var h = this.cgB.op.length ? _grc.intersectObjects(this.cgB.op, false).filter(function (q) { return q.distance < dist; })[0] : null, nd = dist;
      if (h) nd = Math.max(.02, h.distance - CAMG.gap);
      if (this.cgB.gl.length) _grc.intersectObjects(this.cgB.gl, false).forEach(function (q) { if (q.distance < nd + CAMG.glass && q.distance > nd - CAMG.glass) nd = Math.max(.02, q.distance - CAMG.glass); });
      if (nd < dist) { cam.position.copy(look).addScaledVector(_g2, nd); mv = 1; } } }
    (this.pl || []).forEach(function (g) { if (!g || !g.visible) return; var q = g.getWorldPosition(_g0), dx = cam.position.x - q.x, dz = cam.position.z - q.z, d = Math.hypot(dx, dz);
      if (d >= CAMG.pr || cam.position.y > q.y + CAMG.ph || cam.position.y < q.y - .01) return; if (d < 1e-5) { dx = 1; dz = 0; d = 1; } cam.position.x = q.x + dx / d * CAMG.pr; cam.position.z = q.z + dz / d * CAMG.pr; mv = 1; });
    if (mv) cam.updateMatrixWorld(true); this.cgMv = (this.cgMv || 0) + mv; };
  R3.prototype.avOne = function (k, n, t0) { var a = k.av[n]; if (!a) return; if (k.one && k.one !== a) k.one.stop(); k.hold = 0; a.reset(); a.time = Math.max(0, t0 || 0); a.timeScale = 1; a.setEffectiveWeight(1); a.play(); k.one = a; };
  R3.prototype.avPose = function (st, dt, chk) { var fo = st && st.pz > 0 ? 1 : 0, sw = st ? st.sw : -1, M = this.avMeta || {}, hs = function (n) { return (M[n] && M[n].hit_s) || .4; };
    var newSw = sw >= 0 && sw !== this.avSw ? sw : -1; this.avSw = sw;
    for (var i = 0; i < 12; i++) { var k = this.pl[i].userData.sk; if (!k || !k.av) continue; var A = k.av;
      var sp = this.spr && this.spr[i], v = sp ? Math.hypot(sp.vx, sp.vz) : 0, base = !fo && v > AV.moveV && A.skate && !LEGS.on ? 'skate' : 'idle', fti = this.ftIdx ? this.ftIdx[i] : null; if (fti != null) base = A.fstance ? 'fstance' : 'idle';
      if (fti != null && this.ftOne && this.ftOne[i]) { var fo1 = this.ftOne[i]; this.ftOne[i] = null; if (A[fo1[0]]) this.avOne(k, fo1[0], Math.max(0, hs(fo1[0]) - fo1[1])); }
      if (A.skate) A.skate.timeScale = Math.max(AV.minRate, Math.min(AV.maxRate, v / AV.skateV));
      if (fo && !k.fo && A.draw) { this.avOne(k, 'draw', 0); A.draw.paused = true; k.hold = 1; } if (!fo && k.fo && A.draw) { k.hold = 0; A.draw.paused = false; this.avOne(k, 'draw', hs('draw') - AV.lead); } k.fo = fo;   // crouch on the dot (held at frame 0), snap on the drop
      if (chk === i && A.check) this.avOne(k, 'check', hs('check') - .25);
      if (newSw === i && A.slap && !(k.one === A.check && A.check.isRunning())) this.avOne(k, 'slap', hs('slap') - AV.lead);   // hit marker lands on the puck release
      var on = k.one && (k.one.isRunning() || (k.hold && k.one === A.draw)) ? 1 : 0, e = Math.min(1, dt / AV.fade); k.ow += (on - k.ow) * e; if (k.one) k.one.setEffectiveWeight(k.ow);
      for (var n in k.wb) { k.wb[n] += ((n === base ? 1 : 0) - k.wb[n]) * e; if (A[n]) A[n].setEffectiveWeight(k.wb[n] * (1 - k.ow)); }
      if (!k.pegged) k.mix.update(dt * this.rr()); } };
  // ---- v0.9.40 FIGHT MODE (view): fighters square off at the fight spot, sticks hidden, flame aura in team colour, low side camera, balance meters. Others idle where they stand.
  var FTQ = typeof location !== 'undefined' ? location.search : '', FTqn = function (k, d) { var m = new RegExp('[?&]' + k + '=([\\d.]+)').exec(FTQ); return m ? parseFloat(m[1]) : d; };
  var FTV = { blood: !/[?&](blood=0|family=1|kid=1)/.test(FTQ), fcam: Math.max(.15, FTqn('fcam', .5)), gap: .03, gapGrab: .019, camD: 3.4, camH: .5, look: .48, intro: 1.6, aura: 1 };
  function flameTex(col) { var c = document.createElement('canvas'); c.width = 64; c.height = 128; var x = c.getContext('2d'), cc = new THREE.Color(col), rgb = function (a) { return 'rgba(' + (cc.r * 255 | 0) + ',' + (cc.g * 255 | 0) + ',' + (cc.b * 255 | 0) + ',' + a + ')'; };
    var g = x.createRadialGradient(32, 92, 4, 32, 80, 60); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.25, rgb(.85)); g.addColorStop(.7, rgb(.25)); g.addColorStop(1, rgb(0)); x.fillStyle = g;
    x.beginPath(); x.moveTo(32, 2); x.bezierCurveTo(52, 40, 64, 70, 60, 100); x.bezierCurveTo(56, 124, 8, 124, 4, 100); x.bezierCurveTo(0, 70, 12, 40, 32, 2); x.fill(); var t = new THREE.CanvasTexture(c); return t; }
  R3.prototype.fightHud = function (F, st) { if (typeof document === 'undefined') return; var h = this.ftHud;
    if (!h) { h = this.ftHud = document.createElement('div'); h.id = 'fthud'; h.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:' + (this.phone ? '9vh' : '12vh') + ';width:min(80vw,640px);z-index:8;pointer-events:none;display:none;font:700 ' + (this.phone ? '3.4vw' : '18px') + ' Fredoka,sans-serif;color:#fff;text-shadow:0 2px 4px #000';
      h.innerHTML = '<div style="text-align:center;letter-spacing:.15em;margin-bottom:4px" id="ftt">FIGHT</div><div style="display:flex;gap:4%"><div style="flex:1;height:14px;border-radius:7px;background:#0008;overflow:hidden;border:2px solid #fff8"><div id="ftb0" style="height:100%;width:100%;float:right"></div></div><div style="flex:1;height:14px;border-radius:7px;background:#0008;overflow:hidden;border:2px solid #fff8"><div id="ftb1" style="height:100%;width:100%"></div></div></div>'; document.body.appendChild(h); }
    if (!F) { h.style.display = 'none'; return; } h.style.display = 'block'; var ta = B.TR[F.a].t, tb = B.TR[F.b].t, b0 = h.querySelector('#ftb0'), b1 = h.querySelector('#ftb1'), lt = ta === 0 ? 0 : 1; var sl = this.ftSideL(F); if (sl != null) lt = sl;   // v0.9.53: left meter = whoever is on the left of the screen (follows swaps)
    var hpL = lt === 0 ? F.hp[0] : F.hp[1], hpR = lt === 0 ? F.hp[1] : F.hp[0]; b0.style.width = (hpL * 100).toFixed(0) + '%'; b1.style.width = (hpR * 100).toFixed(0) + '%'; b0.style.background = '#' + new THREE.Color(COLS[B.TR[lt === 0 ? F.a : F.b].t]).getHexString(); b1.style.background = '#' + new THREE.Color(COLS[B.TR[lt === 0 ? F.b : F.a].t]).getHexString();
    var rs = { graze: 'GRAZED', hitH: 'HIT!', hitL: 'BODY SHOT', miss: 'DODGED', grab: 'GRABBED!', pull: 'BROKE FREE', stuck: 'HELD' }[F.res] || ''; h.querySelector('#ftt').textContent = F.ph === 'intro' ? 'FIGHT!' : F.ph === 'end' ? 'DOWN!' : (rs || 'BALANCE'); };
  R3.prototype.fightPlace = function (st, dt) { var F = st && st.ft, self = this; this.ftT = (this.ftT || 0) + dt; this.fightHud(F, st);
    if (!F) { if (this.ftWas) { this.ftWas.forEach(function (i) { var p = self.pl[i], k = p.userData.sk; if (k) k.sticks.forEach(function (o) { o.visible = true; }); if (!k) p.userData.stick.visible = p.userData.blade.visible = true; }); this.ftWas = null; this.ftIdx = null; this.ftC = null; }
      (this.aura || []).forEach(function (a) { a.visible = false; }); return; }
    var fx163 = B.FIX163 !== 0, lg163 = B.FIX163_LOG;
    var fi = [F.a, F.b], ph = AV.h * PSC; if (!this.ftC || this.ftC.id !== F.id) { var pa = this.pl[F.a].position, pb = this.pl[F.b].position;
      var paz = pa.z, pax = pa.x, pbz = pb.z, pbx = pb.x;
      if (fx163 && (!Number.isFinite(paz) || !Number.isFinite(pax) || !Number.isFinite(pbz) || !Number.isFinite(pbx))) {
        paz = Number.isFinite(paz) ? paz : 0.45; pax = Number.isFinite(pax) ? pax : L / 2;
        pbz = Number.isFinite(pbz) ? pbz : 0.55; pbx = Number.isFinite(pbx) ? pbx : L / 2;
        if (lg163) lg163.ftC++;
      }
      var mx = (paz + pbz) / 2, my = (pax + pbx) / 2;
      this.ftC = { id: F.id, x: mx < .5 ? .36 : .64, y: Math.max(.3, Math.min(L - .3, my)), p: [[paz, pax], [pbz, pbx]], n: F.n.slice(), rn: F.rn, rec: [0, 0], a: 0, ad: Math.random() < .5 ? 1 : -1, ca: 0, home: {} }; this.ftOne = {}; }
    var C = this.ftC;
    if (fx163 && (!Number.isFinite(C.x) || !Number.isFinite(C.y) || !Number.isFinite(C.a) || !Number.isFinite(C.ca) || !Number.isFinite(C.tw || 0))) {
      C.x = 0.5; C.y = L / 2; C.a = 0; C.ca = 0; C.tw = 0; C.p = [[0.45, L / 2], [0.55, L / 2]]; if (lg163) lg163.ftC++;
    }
    this.ftWas = fi; this.ftIdx = {}; this.ftIdx[F.a] = 0; this.ftIdx[F.b] = 1; this.ftOne = this.ftOne || {};
    if (F.rn !== C.rn) { C.rn = F.rn; var d = 1 - F.rs; if (F.res === 'hitH' || F.res === 'hitL') { C.rec[d] = 1; bthud(); var dp = C.p[d]; this.emit(dp[0], dp[1] + (d ? -1 : 1) * .012, ph * (F.res === 'hitH' ? .85 : .55), 10, 0xffffff, .12, .25, 1);
      var hpv = F.hp[d]; if (FTV.blood && hpv < .3) { var nb = Math.round(4 + (.3 - hpv) / .3 * 14); this.emit(dp[0], dp[1], ph * (F.res === 'hitH' ? .82 : .55), nb, 0xd8101c, .11, .7, 1.2); C.bl = C.bl || [0, 0]; C.bl[d] = 1; } } else if (F.res === 'pull') C.rec[F.rs] = .6; }
    var gap = F.gr >= 0 ? FTV.gapGrab : FTV.gap, e = 1 - Math.exp(-dt * 5);
    var actv = C.act ? Math.max(C.act[0], C.act[1]) : 0; if (F.ph === 'fight') { C.a += C.ad * dt * (.1 + actv * .9); if (Math.abs(C.a) > .75) { C.a = Math.sign(C.a) * .75; C.ad = -C.ad; } }   // v0.9.42 gentle circling, bounded so the camera stays on the open side
    if (F.scr && F.scr !== C.scr) { C.scr = F.scr; C.tw = (C.tw || 0) + (F.scd || 1) * FTV2.twist; C.byN = (C.byN || 0) + 1; }   // v0.9.53 big twist: small scramble round, camera follows
    C.tw = C.tw || 0; var ux = Math.sin(C.a + C.tw), uy = Math.cos(C.a + C.tw);
    if (FTV.blood && C.bl) for (var bs = 0; bs < 2; bs++) if (F.hp[bs] < .3 && F.ph !== 'intro' && Math.random() < dt * (3 + (.3 - F.hp[bs]) * 20)) { var bq = C.p[bs]; this.emit(bq[0], bq[1], ph * (.5 + Math.random() * .3), 1, 0xc8101a, .03, .6, 1.4); }
    for (var s = 0; s < 2; s++) { var i = fi[s], p = this.pl[i], k = p.userData.sk, sg = s ? 1 : -1, gd = sg * (gap + C.rec[s] * .014), tx = C.x + ux * gd, ty = C.y + uy * gd, q = C.p[s]; C.rec[s] = Math.max(0, C.rec[s] - dt * 3);
      q[0] += (tx - q[0]) * e; q[1] += (ty - q[1]) * e; p.position.set(q[1], 0, q[0]); p.rotation.set(0, (s ? Math.PI : 0) - C.a - C.tw, 0);
      if (k) k.sticks.forEach(function (o) { o.visible = false; }); p.userData.stick.visible = p.userData.blade.visible = false; if (p.userData.ring) p.userData.ring.visible = false;
      if (F.n[s] !== C.n[s]) { C.n[s] = F.n[s]; var a = F.k[s], W = (B.FT && B.FT.wind) || {}, nm = a === 'hi' ? (F.sd[s] ? 'phR' : 'phL') : a === 'lo' ? (F.sd[s] ? 'plR' : 'plL') : a === 'esc' ? (F.gr === fi[1 - s] ? 'pull' : 'esc') : a; this.ftOne[i] = [nm, W[a] || .15]; C.act = C.act || [0, 0]; C.act[s] = .45; }
      C.act = C.act || [0, 0]; C.act[s] = Math.max(0, C.act[s] - dt);
      if (!k || !k.av || k.pegged) { p.position.y = Math.abs(Math.sin(this.ftT * 7 + s * 1.7)) * .004; if (C.act[s] > 0) p.rotateZ(-.35 * Math.sin(C.act[s] / .45 * Math.PI)); }   // pegs fallback: bob + lunge
      if (C.rec[s] > 0) p.rotateZ(C.rec[s] * .25);
      if (F.ph === 'end' && s !== F.w && !((F.headKO || (F.v181 && !/[?&]fko=0(?:&|#|$)/.test(FTQ))) && F.why === 'ko' && B.RAG135 && B.F135 && B.F135.rag > 0 && k && k.av && !k.pegged)) { var lie = Math.min(1, F.t / .35); p.rotateZ(lie * Math.PI / 2 * .92); p.position.y = lie * .01; }
      // aura: flame sprite + rising sparks in team colour (phone: only your fighter)
      var tm = B.TR[i].t, mine = !this.phone || tm === this.V.team; this.aura = this.aura || []; var au = this.aura[s];
      if (!au || au.userData.t !== tm) { if (au) this.G.remove(au); au = this.aura[s] = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex(COLS[tm]), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); au.userData.t = tm; this.G.add(au); }
      au.visible = FTV.aura && mine && !(F.ph === 'end' && s !== F.w); if (au.visible) { var fl = 1 + Math.sin(this.ftT * 13 + s) * .06 + Math.sin(this.ftT * 29) * .04; au.position.set(q[1], ph * .62, q[0]); au.scale.set(ph * .95 * fl, ph * 1.55 * (2 - fl), 1); au.material.opacity = .55 + .2 * Math.sin(this.ftT * 17 + s * 2);
        if (Math.random() < dt * 40) this.emit(q[0] + (Math.random() - .5) * .012, q[1] + (Math.random() - .5) * .012, ph * (.2 + Math.random() * .6), 1, COLS[tm], .04, .6, -.25); } }
    // v0.9.42: everyone else mills about near where they stopped, facing the fight, kept clear of the circle and the camera lane
    var sxo = C.x < .5 ? 1 : -1, vx = Math.cos(C.ca) * sxo, vy = -Math.sin(C.ca) * sxo, tt = this.ftT;
    for (var j = 0; j < 12; j++) { if (j === F.a || j === F.b) continue; var pl = this.pl[j], pj = pl.position, H = C.home[j]; if (!H) H = C.home[j] = { x: pj.z, y: pj.x, ph: Math.random() * 6.3, f: .25 + Math.random() * .25, r: .012 + Math.random() * .014, cx: pj.z, cy: pj.x };
      var hx = H.x + Math.sin(tt * H.f + H.ph) * H.r, hy = H.y + Math.sin(tt * H.f * .77 + H.ph * 1.3) * H.r, dx = hx - C.x, dy = hy - C.y, dd = Math.hypot(dx, dy), al = dx * vx + dy * vy, pe = -dx * vy + dy * vx;
      if (al > -.03 && Math.abs(pe) < .16) { pe = pe < 0 ? -.16 : .16; hx = C.x + al * vx - pe * vy; hy = C.y + al * vy + pe * vx; }   // out of the camera lane
      else if (dd < .14 && dd > 1e-4) { hx = C.x + dx / dd * .14; hy = C.y + dy / dd * .14; }
      if (C.byN && H.byN !== C.byN) { H.byN = C.byN; if (dd < FTV2.byR) { H.x += dx / (dd || 1) * FTV2.byPush; H.y += dy / (dd || 1) * FTV2.byPush; H.jb = FTV2.byT; try { if (root.BH_POSE_HOOK) root.BH_POSE_HOOK(this, { mode: 'jumpback', players: [{ i: j, g: pl }], dir: this.relDir(j, C.x, C.y) }); } catch (e2) { } } }   // v0.9.53 the fight lurched at him: jump back
      var em = 1 - Math.exp(-dt * (H.jb > 0 ? 6 : 1.5)); H.cx += (hx - H.cx) * em; H.cy += (hy - H.cy) * em; pj.z = H.cx; pj.x = H.cy; if (H.jb > 0) { H.jb -= dt; pl.position.y = Math.sin(Math.max(0, H.jb) / FTV2.byT * Math.PI) * .008; this.ftJB = this.ftJB || {}; this.ftJB[j] = Math.max(0, H.jb) / FTV2.byT; }
      pl.rotation.set(0, -Math.atan2(C.x - H.cx, C.y - H.cy), 0); } };
  R3.prototype.fightCam = function (cam, st, dt, W, H) { var F = st && st.ft, C = this.ftC; if (!F || !C || this.rep) return cam; if (this.phone) this.phoneMir(1); this.puck.visible = false; if (this.pshad) this.pshad.material.opacity = 0; if (this.glow) this.glow.material.opacity = 0; var G = this.G, P3 = function (x, y, h) { return G.localToWorld(L3(x, y, h)); }, ph = AV.h * PSC;
    var u = F.ph === 'intro' ? Math.min(1, F.t / FTV.intro) : 1, e = u * u * (3 - 2 * u), cd = FTV.camD * FTV.fcam * (this.phone && W < H ? 1.6 : 1), dist = ph * (cd + (1 - e) * 5), hh = ph * (FTV.camH * (this.phone ? 1.4 : 1) + (1 - e) * 4.5), sx = C.x < .5 ? 1 : -1;   // camera on the open side of the rink
    var fx163 = B.FIX163 !== 0, lg163 = B.FIX163_LOG;
    if (fx163 && (!Number.isFinite(C.x) || !Number.isFinite(C.y) || !Number.isFinite(C.a) || !Number.isFinite(C.ca) || !Number.isFinite(C.tw || 0) || !Number.isFinite(dist) || !Number.isFinite(hh))) {
      C.x = 0.5; C.y = L / 2; C.a = 0; C.ca = 0; C.tw = 0; if (lg163) lg163.fcam++;
      var fbp = this.persp; fbp.aspect = W / H; fbp.fov = 44; if (fbp.near !== .005) fbp.near = .005; fbp.updateProjectionMatrix();
      fbp.position.copy(P3(-.62, L / 2, .62)); fbp.up.set(0, 1, 0); fbp.lookAt(P3(.5, L / 2, -.04)); return fbp;
    }
    C.ca += (C.a + (C.tw || 0) - C.ca) * (1 - Math.exp(-dt * (C.tw ? 2 : 1.2)));   // lagged, damped follow of the circling
    var pc = this.persp; pc.aspect = W / H; pc.fov = this.phone && W < H ? 62 : 44; if (pc.near !== .005) pc.near = .005; pc.updateProjectionMatrix();
    var fpx = C.x + sx * dist * Math.cos(C.ca), fpy = C.y - sx * dist * Math.sin(C.ca) + Math.sin(this.ftT * .3) * ph * .2;
    var wp = P3(fpx, fpy, hh), wl = P3(C.x, C.y, ph * FTV.look);
    if (fx163 && (!Number.isFinite(wp.x) || !Number.isFinite(wp.y) || !Number.isFinite(wp.z) || !Number.isFinite(wl.x) || !Number.isFinite(wl.y) || !Number.isFinite(wl.z))) {
      if (lg163) lg163.fcam++;
      C.x = 0.5; C.y = L / 2; C.a = 0; C.ca = 0; C.tw = 0;
      wp = P3(-.62, L / 2, .62); wl = P3(.5, L / 2, -.04);
    }
    pc.position.copy(wp); pc.up.set(0, 1, 0); pc.lookAt(wl); return pc; };
  R3.prototype.hpOne = function (k, n, rate, t0) { var a = k.hp[n]; if (!a || k.one === a && a.isRunning()) return; if (k.one && k.one !== a) k.one.stop(); a.reset(); a.timeScale = rate || 1; a.time = t0 || 0; a.setEffectiveWeight(1); a.play(); k.one = a; k.oneEnd = t0 && n === 'stick' ? HPK.stickS[1] : null; };
  R3.prototype.skPose = function (st, dt) { this._stkSt = st; var fo = st && st.pz > 0 ? 1 : 0, f = st && st.fx, chk = -1;
    if (f && f[0] !== this.hpChkN) { if (this.hpChkN != null && (f[1] === 'C' || f[1] === 'B' || f[1] === 'K')) chk = f[2]; this.hpChkN = f[0]; }
    this.avFps(dt); if (this.avMeta) { if (this.phone) this.avPick(); this.avPose(st, dt, chk); this.gkPose(st, dt); this.hcatch(st, dt); this.poseCall('frame', this.rep ? 'replay' : 'live', this.clock, 0, st); this.pegStep(st, dt); if (root.BHI && root.BHI.on()) root.BHI.frame(this, st, dt); this.legPose(st, dt); this.shotTime(st, dt); this.diveStep(st, dt); this.fightRoles(st); this.stickAttach(); return; }
    for (var i = 0; i < 12; i++) { var k = this.pl[i].userData.sk; if (!k) continue;
      if (!k.hp) { k.w += (fo - k.w) * Math.min(1, dt * (fo ? SKATER.blendIn : SKATER.blendOut)); if (k.g) k.g.setEffectiveWeight(1 - k.w); if (k.f) k.f.setEffectiveWeight(k.w); k.mix.update(dt * this.rr()); continue; }
      var sp = this.spr && this.spr[i], v = sp ? Math.hypot(sp.vx, sp.vz) : 1; k.still = v < HPK.idleV ? k.still + dt * this.rr() : 0;
      var base = fo ? 'ready' : (k.still > HPK.idleT || !st ? 'idle' : 'glide'), e = Math.min(1, dt * HPK.fade);
      if (fo && !k.fo && k.hp.ready) { k.hp.ready.reset(); k.hp.ready.play(); } if (!fo && k.fo && k.hp.draw) this.hpOne(k, 'draw', HPK.drawRate); k.fo = fo;
      if (chk === i) this.hpOne(k, 'check', HPK.checkRate);
      var lnv = st && st.ln ? st.ln[i] : 0, sw = st && st.sw === i, trig = lnv > 0 || sw; if (trig && !k.lt && !(k.one === k.hp.check && k.one.isRunning())) this.hpOne(k, 'stick', HPK.stickRate, HPK.stickS[0]); k.lt = trig;
      if (k.one && k.oneEnd && k.one.time >= k.oneEnd) k.one.stop();
      var on = k.one && k.one.isRunning() ? 1 : 0; k.ow += (on - k.ow) * Math.min(1, dt * HPK.oneFade); if (k.one) k.one.setEffectiveWeight(k.ow);
      for (var n in k.wb) { k.wb[n] += ((n === base ? 1 : 0) - k.wb[n]) * e; if (k.hp[n]) k.hp[n].setEffectiveWeight(k.wb[n] * (1 - k.ow)); }
      k.mix.update(dt * this.rr()); } };
  var ARENA_URL = 'arena_classic.glb', ARENA_UNIT = .62, ARENA_HIDE = /^(rink_surface|post_[lr]_|crossbar_|net_mesh_|goal_light_|serve_slot)/;
  R3.prototype.loadArena = function (proc) { var self = this; if (this.phone || !THREE.GLTFLoader || /noarena/.test(location.search)) return;
    new THREE.GLTFLoader().load(ARENA_URL, function (g) { var A = g.scene; A.scale.setScalar(1 / ARENA_UNIT); A.rotation.y = -Math.PI / 2; A.position.set(L / 2, 0, .5);
      A.traverse(function (o) { if (!o.isMesh) return; if (ARENA_HIDE.test(o.name)) { o.visible = false; return; }
        if (/glass_dome/.test(o.name)) { o.material = new THREE.MeshPhongMaterial({ color: 0xdff0ff, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, shininess: 90, specular: 0x88aacc }); o.renderOrder = 3; }
        else if (/boards/.test(o.name)) o.material.side = THREE.DoubleSide; });
      self.G.add(A); self.arena = A; proc.forEach(function (m) { m.visible = false; }); }, undefined, function () { /* keep the procedural arena */ }); };
  R3.prototype.goal = function (team) { var nl = this.nets[team] && this.nets[team].userData.light; if (nl) { nl.t = 4.5; nl.rep = true; }
    if (CINE.on && !this.phone && !this.reelOn) { var cp = this.cinePlan(team); if (cp) { var bn = this.d.querySelector('.b3ban'); bn.textContent = 'GOAL!'; bn.style.fontSize = ''; bn.style.color = team ? '#3aa8ff' : '#ff5a6e'; this.resetGkReplay(); this.rep = cp; this.lastCine = cp.cine; return; } }
    var F = this.hist.slice(); while (F.length > 2 && Math.hypot(F[F.length - 1].p[0] - .5, F[F.length - 1].p[1] - L / 2) < .02) F.pop();   // drop the reset frame
    var D = this.phone ? 2.0 : 3.6, t1 = F[F.length - 1].t; F = F.filter(function (f) { return f.t >= t1 - D; }); if (F.length < 4) return; D = t1 - F[0].t;
    var ban = this.d.querySelector('.b3ban'); ban.textContent = 'GOAL!'; ban.style.fontSize = ''; ban.style.color = team ? '#3aa8ff' : '#ff5a6e';
    // angle 1: high 3/4 view 1.5x out, normal speed; angle 2: 1.2x out at 75%; angle 3: close net cam at 2/3 of the old slow-mo (.2)
    var a1 = this.phone ? 1.4 : 2.0, a2 = this.phone ? .8 : 1.2, a3 = this.phone ? .35 : .45;
    var r1 = RSPD, r2 = .75 / 1.1 * RSPD, r3 = .2 * 2 / 3 / 1.15 * RSPD, segs = [[Math.max(0, D - a1), D + REP_POST * r1, r1, 'top'], [Math.max(0, D - a2), D + REP_POST * r2, r2, 'side'], [Math.max(0, D - a3), D + REP_POST * r3, r3, 'net']];
    // hard/clean shot: sometimes swap angle 2 for a very slow chase cam off the stick into the net
    var n = F.length, ts = -1, sp = 0; for (var q = n - 1; q > 0 && F[n - 1].t - F[q].t < 1.2; q--) { var f0 = F[q - 1], f1 = F[q], v = Math.hypot(f1.p[0] - f0.p[0], f1.p[1] - f0.p[1]) / ((f1.t - f0.t) || 1); if (v > sp) sp = v; if (f0.c >= 0) { ts = f1.t - F[0].t; break; } }
    this.lastShotSp = sp; var force = root.BH_CHASE; if ((sp > CHASE.minSp && Math.random() < CHASE.p) || force) { var st0 = Math.max(0, ts >= 0 ? Math.max(ts - .05, D - CHASE.pre) : D - CHASE.pre), f2 = frameAt(F, F[0].t + st0), f3 = frameAt(F, F[0].t + Math.min(D, st0 + .08)), dv = [f3.p[0] - f2.p[0], f3.p[1] - f2.p[1]], dm = Math.hypot(dv[0], dv[1]) || 1;
      segs[1] = [st0, D + REP_POST * CHASE.rate, CHASE.rate, 'chase']; this.chaseDir = dm > .004 ? [dv[0] / dm, dv[1] / dm] : [0, R0dir(team)]; }
    this.resetGkReplay(); this.rep = { F: F, team: team, t: 0, wait: this.phone ? 1.2 : 1.5, segs: segs, gy: team ? L - B.GY : B.GY, dir: team ? 1 : -1 };
  };
  function R0dir(team) { return team ? 1 : -1; }
  R3.prototype.shot = function (kind, fr, R, dt, cut) {   // replay cameras, all at ice level
    var cam = this.persp, G = this.G, pk = new THREE.Vector3(fr.p[0], 0, fr.p[1]), want, look;
    var P = function (x, y, h) { return G.localToWorld(L3(x, y, h)); }, puck = P(fr.p[0], fr.p[1], .01);
    if (cut || R.sd == null) R.sd = fr.p[0] < .5 ? -1 : 1;   // shot spot side picked once per angle, then held
    if (kind === 'chase') { var cd = this.chaseDir || [0, R.dir], inNet = (fr.p[1] - R.gy) * R.dir > 0, back = inNet ? .16 : .09; want = P(fr.p[0] - cd[0] * back + R.sd * .03, fr.p[1] - cd[1] * back, .035 + (fr.z || 0)); look = P(fr.p[0] + cd[0] * .05, fr.p[1] + cd[1] * .05, .008 + (fr.z || 0)); if (inNet) { want = P(.5 - cd[0] * .14 + R.sd * .03, R.gy - R.dir * .14, .05); look = P(fr.p[0], fr.p[1], .01); } }
    else if (kind === 'top') { var sd = R.sd; want = P(fr.p[0] + sd * .3, fr.p[1] - R.dir * .55, .5); look = P(fr.p[0], fr.p[1] + R.dir * .1, 0); }
    else if (kind === 'track') { var dx = R.gy - fr.p[1], side = fr.p[0] < .5 ? -1 : 1; want = P(fr.p[0] + side * .2, fr.p[1] - R.dir * .38, .07); look = P(fr.p[0], fr.p[1] + R.dir * .12, .01); }
    else if (kind === 'focus' && R.fp) { var fx0 = R.fp[0], fy0 = R.fp[1], fs = fx0 < .5 ? -1 : 1; if (R.lock158) want = P(fx0 < .5 ? -.22 : 1.22, fy0 - R.dir * .31, .15); /* v0.9.159: locked hit clips pulled back ~25% */ else want = P(fx0 < .5 ? -.1 : 1.1, fy0 - R.dir * .22, .1); look = P(fx0 * .8 + fr.p[0] * .2, fy0 * .8 + fr.p[1] * .2, .03); }
    else if (kind === 'side') { var sx = R.sd < 0 ? .95 : .05; sx = .5 + (sx - .5) * 1.2; want = P(sx, R.gy - R.dir * .41, .14); look = P(fr.p[0], fr.p[1], .015); }
    else if (kind !== 'chase') { want = P(.5 + (R.sd < 0 ? -.03 : .03), R.gy + R.dir * .045, .115); look = P(fr.p[0], fr.p[1], 0); }
    var ch = kind === 'chase' ? 2.2 : 1; if (cut || !R.cs) { R.cs = { p: want.clone() }; R.ls = { p: look.clone() }; } else { camLim(R.cs, want, dt, CAMLIM.v * ch, CAMLIM.a * ch); camLim(R.ls, look, dt, CAMLIM.lv * ch, CAMLIM.la * ch); }   // smoothed, rate-limited position + look-at: no whip
    cam.position.copy(R.cs.p); cam.up.set(0, 1, 0); cam.lookAt(R.ls.p); cam.fov = kind === 'net' ? 60 : kind === 'chase' ? 40 : 50; cam.updateProjectionMatrix();
  };
  // ref: 50% see-through, follows play at half player speed, no effect on the game. Hard contact knocks him over (cosmetic).
  R3.prototype.refStep = function (st, dt) { var F = this.ref; if (!F) { F = this.ref = { g: man(new THREE.Group(), 0xf4f4f4, false, .5), x: .9, y: L / 2, down: 0, prev: [], hd: 0 };
      var stripe = new THREE.Mesh(new THREE.CylinderGeometry(B.R * .52, B.R * .45, .005, 14), new THREE.MeshLambertMaterial({ color: 0x111111, transparent: true, opacity: .5, depthWrite: false })); stripe.position.y = .034; F.g.add(stripe); this.G.add(F.g); }
    if (!dt) return; var tx = st.p[0] < .5 ? Math.min(.92, st.p[0] + .32) : Math.max(.08, st.p[0] - .32), ty = st.p[1] - (st.p[1] - L / 2) * .25, g = F.g;
    for (var i = 0; i < 12; i++) { var q = this.pl[i].position, pv = F.prev[i]; if (pv && !F.down) { var sp = Math.hypot(q.x - pv[0], q.z - pv[1]) / dt, d = Math.hypot(q.z - F.x, q.x - F.y); if (d < B.R * .9 && sp > .7) { F.down = 2.2; F.dir = Math.atan2(q.x - pv[0], q.z - pv[1]); F.vx = Math.sin(F.dir) * .35; F.vy = Math.cos(F.dir) * .35; F.spin = (Math.random() - .5) * 14; } } F.prev[i] = [q.x, q.z]; }
    if (F.down > 0) { F.down -= dt; var t = 2.2 - F.down; F.x += F.vy * dt; F.y += F.vx * dt; F.vx *= Math.exp(-dt * 3); F.vy *= Math.exp(-dt * 3);
      var lie = t < .3 ? t / .3 : F.down < .5 ? F.down / .5 : 1; g.rotation.set(0, g.rotation.y + F.spin * dt * (1 - t / 2.2), 0); g.rotateX(lie * Math.PI / 2 * .95); g.position.y = lie * .008; if (F.down <= 0) { F.down = 0; g.rotation.set(0, 0, 0); g.position.y = 0; } }
    else { var dx = tx - F.x, dy = ty - F.y, m = Math.hypot(dx, dy), v = .5; if (m > .01) { var k = Math.min(m, v * dt) / m; F.x += dx * k; F.y += dy * k; F.hd = Math.atan2(dx, dy); } g.rotation.set(0, F.hd, 0); }
    F.x = Math.max(.04, Math.min(.96, F.x)); F.y = Math.max(.12, Math.min(L - .12, F.y)); g.position.x = F.y; g.position.z = F.x; };
  // ---- v0.9.23 pass -> redirect/one-timer cinematic (TV): speed-ramped replay built on the recorded history ----
  // Trigger: the last touches before the goal are [teammate pass] -> [receiver touch (one-timer or deflection)], nobody else touched it in between
  // (sim touch log st.tk), receiver had it <= hold s, any skaters/goalies of the scoring team. Celebration (horn/lights/banner) first, then:
  // frozen orbit around the whole bar -> accelerating zoom down to the passer -> slow-mo off his stick -> fast -> slow-mo off the receiver's stick
  // -> fast -> steady slow-mo ~final s of game time, pulling back over the last half (goal, goalies, players, bar) -> fade to faceoff. ?cine=0 disables.
  // v0.9.25 max-rip + dispenser fx (visual only; thresholds live in sim.js RIP / SRV)
  var RIPFX = { fireN: 3, crackT: 3.2, netT: 2.4, tearT: 3, srvN: 26, blastN: 60 };
  function crackTex() { var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d'); x.strokeStyle = 'rgba(230,245,255,.95)'; x.lineCap = 'round';
    for (var k = 0; k < 14; k++) { var a = k / 14 * 6.283 + Math.random() * .3, r = 0, px = 128, py = 128; x.lineWidth = 2.6; x.beginPath(); x.moveTo(px, py); while (r < 120) { r += 10 + Math.random() * 14; a += (Math.random() - .5) * .5; px = 128 + Math.cos(a) * r; py = 128 + Math.sin(a) * r; x.lineTo(px, py); x.lineWidth *= .9; } x.stroke(); }
    for (var q = 1; q < 4; q++) { x.lineWidth = 1.2; x.beginPath(); for (var k2 = 0; k2 <= 24; k2++) { var a2 = k2 / 24 * 6.283, rr = q * 26 + Math.random() * 8; x[k2 ? 'lineTo' : 'moveTo'](128 + Math.cos(a2) * rr, 128 + Math.sin(a2) * rr); } x.stroke(); }
    var t = new THREE.CanvasTexture(c); return t; }
  function smash() { if (root.BH_MUTE) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); var t = AC.currentTime, n = AC.sampleRate * .6, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2) * (Math.random() < .02 ? 3 : 1); var src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); f.type = 'highpass'; f.frequency.value = 1800; g.gain.value = .5; src.buffer = b; src.connect(f); f.connect(g); g.connect(AC.destination); src.start(t); } catch (e) {} }
  function chug() { if (root.BH_MUTE) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); var t = AC.currentTime; for (var k = 0; k < 3; k++) { var o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; o.frequency.setValueAtTime(70 + k * 8, t + k * .11); g.gain.setValueAtTime(0, t + k * .11); g.gain.linearRampToValueAtTime(.08, t + k * .11 + .01); g.gain.exponentialRampToValueAtTime(.001, t + k * .11 + .09); o.connect(g); g.connect(AC.destination); o.start(t + k * .11); o.stop(t + k * .11 + .1); } } catch (e) {} }
  R3.prototype.ripFx = function (st, dt) { var me = this, rep = !!this.rep, now = performance.now() / 1000;
    // burning puck: flame particles off the puck while st.fi (tier 1..3 = hotter)
    if (st.fi && this.puck.visible) { var pw = this.puck.position, n = RIPFX.fireN * st.fi; for (var k = 0; k < n; k++) this.emitW(pw.x, pw.y + .006, pw.z, k % 3 ? 0xff7a1a : 0xffd040, .12, .28, -.4); }
    // rip events (counter in st.rx)
    if (st.rx && this.lastRx != null && st.rx[0] !== this.lastRx && !rep) { var kd = st.rx[1];
      if (kd === 'glass') { var gx = st.rx[2], gy = st.rx[3], gz = st.rx[4]; if (!this.crack) { this.crack = new THREE.Sprite(new THREE.SpriteMaterial({ map: crackTex(), transparent: true, depthWrite: false })); this.G.add(this.crack); }
        this.crack.position.copy(L3(gx, gy, gz + .05)); this.crack.scale.set(.32, .32, 1); this.crack.material.opacity = 1; this.crackEnd = now + RIPFX.crackT; this.emit(gx, gy, gz + .05, 90, 0xdff4ff, .9, .9, 1); this.emit(gx, gy, gz + .05, 30, 0xff8a30, .6, .5, 1); this.bShake = .35; smash(); }
      if (kd === 'netoff' || kd === 'tear') { var nt = this.nets[st.rx[2]]; if (nt) { nt.userData.knock = { end: now + (kd === 'netoff' ? RIPFX.netT : RIPFX.tearT), t: 1, k: kd, sx: (Math.random() - .5) * .06, r: (Math.random() - .5) * .5 }; this.emit(.5, st.rx[2] ? B.L - B.GY : B.GY, .03, 40, kd === 'tear' ? 0xffffff : 0xffc040, .5, .6, 1); bthud(); } } }
    if (st.rx) this.lastRx = st.rx[0];
    if (this.crack) { var cr = this.crackEnd - now; this.crack.material.opacity = Math.max(0, Math.min(1, cr)); this.crack.visible = cr > 0; }
    this.nets.forEach(function (n, k) { var q = n.userData.knock; if (n.userData.p0 == null) n.userData.p0 = n.position.clone(); if (!q) return; q.t = q.end - now; var f = Math.max(0, Math.min(1, q.t * 2)), ms = n.userData.mesh;
      if (q.k === 'netoff') { n.position.set(n.userData.p0.x + (k ? .05 : -.05) * f, n.userData.p0.y, n.userData.p0.z + q.sx * f); n.rotation.y = q.r * f; n.rotation.x = (k ? .25 : -.25) * f; }
      else if (ms) { ms.traverse(function (o) { if (o.material && o.material.opacity != null) { if (o.userData.op0 == null) o.userData.op0 = o.material.opacity; o.material.transparent = true; o.material.opacity = o.userData.op0 * (1 - .8 * f); } }); }
      if (q.t <= 0) { n.position.copy(n.userData.p0); n.rotation.set(0, 0, 0); if (ms) ms.traverse(function (o) { if (o.userData.op0 != null) o.material.opacity = o.userData.op0; }); n.userData.knock = null; } });
    // dispenser serves: pulse open with fiery sparks (more for a blast), mechanical chug
    if (st.srv && this.lastSrv != null && st.srv[0] !== this.lastSrv && !rep) { var kd2 = st.srv[1]; if (kd2 !== 'dot') { var nn = kd2 === 'blast' ? RIPFX.blastN : RIPFX.srvN; this.emit(.5, B.L / 2, .01, nn, 0xff9a2a, kd2 === 'blast' ? .8 : .45, .5, 1); this.emit(.5, B.L / 2, .01, nn >> 1, 0xffe080, .3, .35, 1); this.srvPulse = .5; chug(); } }
    if (st.srv) this.lastSrv = st.srv[0];
    if (this.srvPulse > 0) { this.srvPulse -= Math.min(.05, Math.max(dt, .016)); if (!this.srvRing) { this.srvRing = new THREE.Mesh(new THREE.RingGeometry(.012, .03, 24), new THREE.MeshBasicMaterial({ color: 0xff8a20, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.srvRing.rotation.x = -Math.PI / 2; this.srvRing.position.copy(L3(.5, B.L / 2, .002)); this.G.add(this.srvRing); } var pf = Math.max(0, this.srvPulse / .5); this.srvRing.material.opacity = pf; this.srvRing.scale.setScalar(1 + (1 - pf) * 1.5); this.srvRing.visible = pf > 0; } };
  // world-space (group-local) emitter for the flame trail
  R3.prototype.emitW = function (x, y, z, col, spd, life, grav) { if (this.parts.length >= this.NP) return; var c = new THREE.Color(col), a = Math.random() * 7, v = spd * (.3 + Math.random() * .7); this.parts.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(Math.cos(a) * v * .4, v * .5, Math.sin(a) * v * .4), l: life * (.6 + Math.random() * .4), l0: life, c: c, g: grav }); };
  // v0.9.26 possession border: a line round the whole rink in the colour of the team with the puck (fades over fade s when it changes). TV adds a soft additive glow; phone = plain colour line. ?pglow=0 off
  var PGLOW = { on: !/[?&]pglow=0/.test(location.search), col: [0xff5a6e, 0x3aa8ff], h: .074, glow: .6, line: .95, fade: .35, pad: .015 };
  R3.prototype.possFx = function (st, dt) { if (!PGLOW.on) return; var me = this, P = this.pB;
    if (!P) { var r = .12 + PGLOW.pad, x0 = -PGLOW.pad, y0 = -PGLOW.pad, w = L + 2 * PGLOW.pad, hh = 1 + 2 * PGLOW.pad, sh = new THREE.Shape(); sh.moveTo(x0 + r, y0); sh.lineTo(x0 + w - r, y0); sh.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); sh.lineTo(x0 + w, y0 + hh - r); sh.quadraticCurveTo(x0 + w, y0 + hh, x0 + w - r, y0 + hh); sh.lineTo(x0 + r, y0 + hh); sh.quadraticCurveTo(x0, y0 + hh, x0, y0 + hh - r); sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0);
      var pts = sh.getSpacedPoints(160).map(function (q) { return new THREE.Vector3(q.x, PGLOW.h, q.y); }), cv = new THREE.CatmullRomCurve3(pts, true);
      P = this.pB = { col: new THREE.Color(PGLOW.col[0]), tgt: -1, a: 0 };
      P.line = new THREE.Mesh(new THREE.TubeGeometry(cv, 320, this.phone ? .006 : .004, 6, true), new THREE.MeshBasicMaterial({ color: P.col, transparent: true, opacity: 0, depthWrite: false })); this.G.add(P.line);
      if (!this.phone) { P.glow = new THREE.Mesh(new THREE.TubeGeometry(cv, 320, .018, 8, true), new THREE.MeshBasicMaterial({ color: P.col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); this.G.add(P.glow); } }
    var tm = st.c >= 0 ? (st.c < 6 ? 0 : 1) : P.tgt; if (st.pg || (st.pz > 0 && st.c < 0)) tm = -1;
    if (tm !== P.tgt) { P.tgt = tm; P.dip = 1; }
    if (P.dip > 0) { P.dip -= dt / PGLOW.fade; if (P.dip <= .5 && P.tgt >= 0) P.col.setHex(PGLOW.col[P.tgt]); }
    var want = P.tgt >= 0 ? 1 : 0, dipK = P.dip > 0 ? Math.abs(P.dip - .5) * 2 : 1; P.a += (want - P.a) * Math.min(1, dt / PGLOW.fade * 3); var k = P.a * dipK, pulse = .85 + .15 * Math.sin(performance.now() / 260);
    P.line.material.color.copy(P.col); P.line.material.opacity = k * PGLOW.line; if (P.glow) { P.glow.material.color.copy(P.col); P.glow.material.opacity = k * PGLOW.glow * pulse; } };
  var BPING = { n: 14, sp: .35, t: .16, amp: .006 };   // v0.9.24 board ping fx: sparks, spark speed, shake s, shake amplitude (units)
  R3.BPING = BPING;
  var CINE = { on: !/[?&]cine=0/.test(location.search), wait: 3.0, blackIn: .35, orbit: 3.6, orbitDeg: 300, orbitR: [6.5, 8.5], orbitH: 2.0, zoom: 1.6, zoomFov: [58, 44],
    preP: 1.0, offP: .03, preS: .5, offS: B.PR, nearG: 2 * B.PR, final: 4.0, hold: .4, maxGap: 2.5,
    slowP: .22, slowS: .18, slowG: .25, fast: 1.7, ease: 4, look: .3, fade: .9, budget: 45,
    pull: { at: .5, x: .55, y: .38, h: .36 }, cam: { v: 2.6, a: 11, lv: 2.6, la: 13 }, domeQ: .85, edge: .035, fov: 46, dofBar: .15 };
  R3.CINE = CINE; root.BubbleCINE = CINE;
  function ppos(f, i) { var q = B.pos(B.TR[i], f.u[i]), o = f.o ? f.o[i] : [0, 0]; return [q[0] + o[0], q[1] + o[1]]; }
  function cineClamp(x, y, h) { x = Math.max(CINE.edge, Math.min(1 - CINE.edge, x)); y = Math.max(CINE.edge, Math.min(L - CINE.edge, y)); h = Math.max(.03, h);   // inside the boards, above the ice
    var dx = (x - .5) / .70, dy = (y - L / 2) / 1.05, dz = h / .58, q = dx * dx + dy * dy + dz * dz;   // and inside the glass dome (sim DOME ellipsoid)
    if (q > CINE.domeQ) { var k = Math.sqrt(CINE.domeQ / q); x = .5 + (x - .5) * k; y = L / 2 + (y - L / 2) * k; h = Math.max(.03, h * k); } return [x, y, h]; }
  function tmOf(i) { return i < 6 ? 0 : 1; }
  R3.prototype.cineNo = function (why) { this.cineWhy = why; return null; };
  R3.prototype.cinePlan = function (team) { this.cineWhy = '';
    var F = this.hist.slice(); while (F.length > 2 && Math.hypot(F[F.length - 1].p[0] - .5, F[F.length - 1].p[1] - L / 2) < .02) F.pop(); var n = F.length; if (n < 20) return this.cineNo('short history');
    var T = []; for (var q = 1; q < n; q++) { var a0 = F[q - 1].tk, a1 = F[q].tk; if (a0 && a1 && a0[0] !== a1[0]) T.push({ q: q, i: a1[1], t: F[q].t }); }
    while (T.length && T[T.length - 1].i >= 0 && B.TR[T[T.length - 1].i].k === 'G' && tmOf(T[T.length - 1].i) !== team) T.pop();   // a goalie getting a piece of it on the way in still counts
    if (!T.length) return this.cineNo('no touches'); var last = T[T.length - 1], rc = last.i; if (rc < 0 || tmOf(rc) !== team) return this.cineNo('last touch not the scoring team');
    var a = T.length - 1; while (a > 0 && T[a - 1].i === rc) a--; if (a === 0) return this.cineNo('no pass before the receiver');
    var pv = T[a - 1], pa = pv.i; if (pa < 0 || tmOf(pa) !== team) return this.cineNo('previous touch not a teammate (opponent/scramble)');
    var ks = last.q; for (var q1 = T[a].q - 1; q1 < n; q1++) if (F[q1].c === rc) ks = Math.min(n - 1, q1 + 1); if (F[ks].t - T[a].t > CINE.hold) return this.cineNo('receiver held it');
    var kp = pv.q; for (var q2 = Math.max(0, pv.q - 1); q2 < T[a].q; q2++) if (F[q2].c === pa) kp = q2 + 1;
    if (F[n - 1].t - F[ks].t > CINE.maxGap) return this.cineNo('shot too long before the goal');
    var gy = team ? L - B.GY : B.GY, dir = team ? 1 : -1, T0 = F[0].t, find = function (from, fn, def) { for (var z = from; z < n; z++) if (fn(F[z])) return F[z].t - T0; return def; };
    var tpr = F[kp].t - T0, ts = F[ks].t - T0, tg = find(ks, function (f) { return (f.p[1] - gy) * dir > 0; }, F[n - 1].t - T0);
    var tpOff = find(kp, function (f) { return Math.hypot(f.p[0] - F[kp].p[0], f.p[1] - F[kp].p[1]) > CINE.offP; }, tpr + .05), tsOff = find(ks, function (f) { return Math.hypot(f.p[0] - F[ks].p[0], f.p[1] - F[ks].p[1]) > CINE.offS; }, ts + .03);
    var tgN = Math.min(tg, find(ks, function (f) { return (f.p[1] - gy) * dir > -CINE.nearG; }, tg)); tsOff = Math.min(tsOff, tg); tpOff = Math.min(tpOff, T[a].t - T0);
    var t0 = Math.max(0, tpr - CINE.preP), pp = ppos(F[kp], pa), ps = ppos(F[ks], rc), pd = [ps[0] - pp[0], ps[1] - pp[1]], pm = Math.hypot(pd[0], pd[1]) || 1; pd = [pd[0] / pm, pd[1] / pm];
    var net = [.5, gy + dir * .015];
    // receiver angle: ring around him; want receiver + net both in frame (small separation, receiver nearer), puck arriving from the side, inside dome/boards
    var best = null; for (var k = 0; k < 24; k++) { var th = k / 24 * Math.PI * 2, c = cineClamp(ps[0] + Math.cos(th) * .24, ps[1] + Math.sin(th) * .24, .11), moved = Math.hypot(c[0] - ps[0] - Math.cos(th) * .24, c[1] - ps[1] - Math.sin(th) * .24);
      var vs = [ps[0] - c[0], ps[1] - c[1]], vn = [net[0] - c[0], net[1] - c[1]], ds = Math.hypot(vs[0], vs[1]) || 1, dn = Math.hypot(vn[0], vn[1]) || 1, sep = Math.acos(Math.max(-1, Math.min(1, (vs[0] * vn[0] + vs[1] * vn[1]) / ds / dn))) * 180 / Math.PI;
      var sc = Math.abs(sep - 16) / 10 + (sep > CINE.fov * .42 ? 5 : 0) + (dn < ds ? 4 : 0) + moved * 20 + Math.abs((vs[0] * pd[0] + vs[1] * pd[1]) / ds) * .6;
      if (!best || sc < best.s) best = { s: sc, c: c }; }
    var sx = ps[0] < .5 ? -1 : 1, fc = cineClamp(.5 + sx * .2, gy - dir * .17, .1), pb = [.5 - sx * CINE.pull.x, gy - dir * CINE.pull.y, CINE.pull.h];   // net-side cam; pull-back point out past the far boards (bar behind the goal)
    var P = { F: F, team: team, gy: gy, dir: dir, sh: rc, pa: pa, pd: pd, net: net, t0: t0, tpr: tpr, tpOff: tpOff, ts: ts, tsOff: tsOff, tgN: tgN, tg: tg, scam: best.c, fcam: fc, pb: pb, k: 1, redirect: F[ks].t - T[a].t < .02 };
    for (var it = 0; it < 6; it++) { if (this.cineDur(P) <= CINE.budget) break; P.k *= 1.2; }
    P.est = this.cineDur(P); return { cine: P, F: F, team: team, t: 0, wait: CINE.wait, segs: [], gy: gy, dir: dir, ct: t0, r: 0 };
  };
  R3.prototype.cineZones = function (P) { var s = function (r) { return Math.min(1, r * P.k); }, Z = [];
    Z.push([P.t0, P.tpOff, s(CINE.slowP), 'pass']);
    var s0 = Math.max(P.tpOff, P.ts - CINE.preS); if (s0 > P.tpOff + .01) Z.push([P.tpOff, s0, CINE.fast, 'travel']);
    Z.push([s0, P.tsOff, s(CINE.slowS), 'shot']);
    var g0 = Math.max(P.tsOff, P.tgN); if (g0 > P.tsOff + .01) Z.push([P.tsOff, g0, CINE.fast, 'fly']);
    Z.push([g0, g0 + CINE.final, s(CINE.slowG), 'goal']); return { Z: Z, g0: g0, end: g0 + CINE.final }; };
  R3.prototype.cineRate = function (P, c) { var z = (P.zones || (P.zones = this.cineZones(P))).Z; for (var q = 0; q < z.length; q++) if (c < z[q][1]) return z[q][2]; return z[z.length - 1][2]; };
  R3.prototype.cineTgt = function (P, c, r) { return Math.min(this.cineRate(P, c), this.cineRate(P, c + Math.max(r, .05) * CINE.look)); };
  R3.prototype.cineDur = function (P) { P.zones = null; var Z = this.cineZones(P), c = P.t0, r = 0, t = CINE.wait + CINE.orbit + CINE.zoom, h = 1 / 60;
    while (c < Z.end && t < 200) { r += (this.cineTgt(P, c, r) - r) * (1 - Math.exp(-h * CINE.ease)); c += r * h; t += h; } return t + CINE.fade; };
  R3.prototype.cineEndRep = function (R) { this.rep = null; this.cineEnd = true; var d = this.d; ['.b3rep', '.b3bars', '.b3ban', '.b3flash'].forEach(function (k) { d.querySelector(k).style.opacity = 0; }); this.fadeOut = CINE.fade;
    if (!this.phone) this.hlAdd({ k: 'goal', s: HLK.goal[0] + 1 + Math.random(), F: R.F.filter(function (f) { return f.t >= R.F[0].t + R.cine.t0 && f.t <= R.F[0].t + R.cine.tg + 1.4; }), team: R.team, t: this.clock }); };
  R3.prototype.cineStep = function (R, st, dt, W, H) { var P = R.cine, Z = P.zones || (P.zones = this.cineZones(P)), d = this.d, flash = d.querySelector('.b3flash'), ban = d.querySelector('.b3ban'), fade = d.querySelector('.b3fade');
    R.t += dt; if (R.t < R.wait) { var kw = R.t / R.wait; flash.style.opacity = Math.max(0, .85 - kw * 2.5) * (1 + Math.sin(R.t * 40) * .2); ban.style.opacity = Math.min(1, R.t * 5) * (kw < .85 ? 1 : (1 - kw) / .15); ban.style.transform = 'scale(' + (1 + Math.max(0, .25 - R.t) * 2) + ')';
      if (Math.random() < dt * 5) this.emit(.2 + Math.random() * .6, R.gy + (R.team ? -1 : 1) * (.1 + Math.random() * .4), .15 + Math.random() * .2, 70, R.team ? 0x9fd4ff : 0xffb3be, .5, 1.3, 1); if (Math.random() < dt * 22) this.camFlash();
      fade.style.opacity = Math.max(0, 1 - (R.wait - R.t) / CINE.blackIn); this.cheerK = 1; this.cineDbg = { ph: 'celebrate', ct: R.ct, r: 1, D: R.t - R.wait }; return null; }   // live celebration, dips to black at the end
    ban.style.opacity = 0; flash.style.opacity = 0; d.querySelector('.b3rep').style.opacity = 1; d.querySelector('.b3bars').style.opacity = 1;
    var D = R.t - R.wait, T0 = R.F[0].t, phase, u = 0, G = this.G, W3 = function (v) { return G.localToWorld(L3(v[0], v[1], v[2])); }, sm = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    if (D < CINE.orbit) { phase = 'orbit'; R.ct = P.t0; R.r = 0; u = D / CINE.orbit; }
    else if (D < CINE.orbit + CINE.zoom) { phase = 'zoom'; R.ct = P.t0; R.r = 0; u = (D - CINE.orbit) / CINE.zoom; }
    else { R.r += (this.cineTgt(P, R.ct, R.r) - R.r) * (1 - Math.exp(-dt * CINE.ease)); R.ct += R.r * dt * RSPD; this._segRate = Math.max(.02, R.r * RSPD); phase = 'play';
      if (R.ct >= Z.end - CINE.slowG * P.k * CINE.fade) fade.style.opacity = Math.min(1, (R.ct - (Z.end - CINE.slowG * P.k * CINE.fade)) / (CINE.slowG * P.k * CINE.fade)); else fade.style.opacity = 0;
      if (R.ct >= Z.end) { this.cineEndRep(R); return null; } }
    if (phase !== 'play') fade.style.opacity = phase === 'orbit' ? Math.max(0, 1 - D / CINE.blackIn) : 0;
    var fr = frameAt(R.F, T0 + R.ct), show = showFromFr(fr, st);
    var cam = this.persp, want, look, zone = 'pass'; for (var q = 0; q < Z.Z.length; q++) if (R.ct < Z.Z[q][1]) { zone = Z.Z[q][3]; break; } if (R.ct >= Z.end) zone = 'goal';
    var pp = ppos(fr, P.pa), ps = ppos(fr, P.sh), pk = [fr.p[0], fr.p[1], .012 + (fr.z || 0)], side = pp[0] < .5 ? 1 : -1, nrm = [-P.pd[1] * side, P.pd[0] * side];
    var pcam = cineClamp(pp[0] - P.pd[0] * .2 + nrm[0] * .09, pp[1] - P.pd[1] * .2 + nrm[1] * .09, .075), plook = [pp[0] + P.pd[0] * .06, pp[1] + P.pd[1] * .06, .015];
    if (phase !== 'play') {   // frozen: orbit the whole bar, ending on the passer's bearing, then dive at him faster and faster
      var bx = pcam[0] - .5, by = pcam[1] - L / 2, thE = Math.atan2(bx / CINE.orbitR[0], by / CINE.orbitR[1]), uo = phase === 'orbit' ? .5 - .5 * Math.cos(Math.PI * u) : 1, th = thE - (1 - uo) * CINE.orbitDeg * Math.PI / 180;
      var oc = [.5 + CINE.orbitR[0] * Math.sin(th), L / 2 + CINE.orbitR[1] * Math.cos(th), CINE.orbitH], ol = [.5, L / 2, -.4];
      if (phase === 'orbit') { want = oc; look = ol; cam.fov = CINE.zoomFov[0]; R.dofK = CINE.dofBar; }
      else { var e = u * u * u, el = u * u * (3 - 2 * u); want = [lerp(oc[0], pcam[0], e), lerp(oc[1], pcam[1], e), lerp(oc[2], pcam[2], e)]; look = [lerp(ol[0], plook[0], el), lerp(ol[1], plook[1], el), lerp(ol[2], plook[2], el)]; cam.fov = lerp(CINE.zoomFov[0], CINE.zoomFov[1], el); R.dofK = lerp(CINE.dofBar, DOFK.replay, e); }
      R.cs = { p: W3(want) }; R.ls = { p: W3(look) }; cam.near = .03; }
    else { cam.near = .005; R.dofK = DOFK.replay; var direct = false;
      if (zone === 'pass') { want = pcam; look = [lerp(plook[0], pk[0], .5), lerp(plook[1], pk[1], .5), .015]; }
      else if (zone === 'travel' || zone === 'shot') { want = P.scam; look = zone === 'travel' ? [lerp(pk[0], ps[0], .6), lerp(pk[1], ps[1], .6), .015] : [lerp(ps[0], P.net[0], .3), lerp(ps[1], P.net[1], .3), .02]; }
      else if (zone === 'fly' || R.ct < Z.g0 + CINE.final * CINE.pull.at) { want = P.fcam; look = [lerp(pk[0], P.net[0], .45), lerp(pk[1], P.net[1], .45), .02]; R.pull0 = null; }
      else {   // last half: slow pull back revealing the goal, goalies, players and the bar
        var kp = sm((R.ct - Z.g0 - CINE.final * CINE.pull.at) / (CINE.final * (1 - CINE.pull.at))); if (!R.pull0) R.pull0 = { p: R.cs.p.clone(), l: R.ls.p.clone() };
        var wl = [lerp(pk[0], P.net[0], .45), lerp(pk[1], P.net[1], .45), .02], wl2 = [.5, P.gy - P.dir * .25, .03];
        R.cs.p.copy(R.pull0.p).lerp(W3(P.pb), kp); R.ls.p.copy(R.pull0.l).lerp(W3([lerp(wl[0], wl2[0], kp), lerp(wl[1], wl2[1], kp), lerp(wl[2], wl2[2], kp)]), Math.min(1, kp * 1.5)); direct = true; cam.fov = CINE.fov + kp * 6; }
      if (!direct) { camLim(R.cs, W3(want), dt, CINE.cam.v, CINE.cam.a); camLim(R.ls, W3(look), dt, CINE.cam.lv, CINE.cam.la); cam.fov = CINE.fov; } }
    this.cheerK = R.ct >= P.tg ? 1 : 0; this.cheerRate = phase === 'play' ? R.r : 0;
    cam.aspect = W / H; cam.position.copy(R.cs.p); cam.up.set(0, 1, 0); cam.lookAt(R.ls.p); cam.updateProjectionMatrix(); R.zone = phase === 'play' ? zone : phase; this.cineDbg = { ph: R.zone, ct: R.ct, r: R.r, D: D };
    return { show: show, cam: cam }; };
  // patrons bounce while a goal is being celebrated (live + in the cinematic once the puck is in, at replay speed)
  R3.prototype.cheerAnim = function (dt) { var P = this.pats; if (!P) return; var live = this.rep && !this.rep.cine && !this.rep.hl && this.rep.t < this.rep.wait, cine = this.rep && this.rep.cine; if (!cine) { this.cheerK = live ? 1 : 0; this.cheerRate = 1; }
    this.chA = (this.chA || 0) + ((this.cheerK || 0) - (this.chA || 0)) * Math.min(1, dt * (cine ? 3 * (this.cheerRate || 0) + .01 : 3)); this.chT = (this.chT || 0) + dt * (cine ? (this.cheerRate || 0) : 1); var k = this.chA, t = this.chT;
    for (var i = 0; i < P.length; i++) { var o = P[i], h = k * o.a * Math.abs(Math.sin(t * 6 + o.ph)); o.m[0].position.y = o.y[0] + h; o.m[1].position.y = o.y[1] + h; } };
  R3.prototype.phoneMir = function (z) { return;   // v0.9.46 kept as a no-op: the group is never mirrored now
     var G = this.G; if (G && G.scale.z !== z) { G.scale.z = z; G.updateMatrixWorld(true); } };
  R3.prototype.replaying = function () { return !!this.rep; };
  // ---- highlights (TV): small capped clip buffer, post-game reel ----
  var HL = { cap: 30, pre: 3.0, post: 1.4, fps: 30, reel: 180, wait: 1.1, same: 1.2 };
  var HLK = { goal: [10, 'GOAL'], post: [6, 'OFF THE POST'], bar: [6.5, 'OFF THE BAR'], rim: [3, 'JUST WIDE'], bigcheck: [5, 'BIG HIT'], steal: [3, 'TAKEAWAY'], poke: [2.5, 'POKE CHECK'], glove: [5, 'GLOVE SAVE'], onetimer: [5.5, 'ONE-TIMER'], check: [2, 'BODY CHECK'], knockdown: [6, 'KNOCKED DOWN'], fightko: [8, 'DOWN GOES HE!'], glass: [7, 'THROUGH THE GLASS'] };
  var WR = { n: 2, min: 2, pre: .9, post: .6, rate: .5, wait: .6 }, IM = { shot: 2.6, k: 1.1 }; R3.WR = WR; R3.IM = IM;
  R3.HL = HL; R3.HLK = HLK; root.BubbleHL = HL;
  R3.prototype.hlEv = function (st) { var e = [], fx = st.fx, rx = st.rx, F = st.ft, k0 = st.ev;
    if (fx && fx.length > 1 && this.hlFx !== fx[0]) { if (this.hlFx != null) { var i = fx[2], q = i >= 0 && st.u[i] != null ? B.pos(B.TR[i], st.u[i]) : st.p; e.push([{ C: 'check', B: 'bigcheck', K: 'knockdown', P: 'poke' }[fx[1]], [q[0], q[1]]]); } this.hlFx = fx[0]; }
    if (rx && rx.length > 1 && this.hlRx !== rx[0]) { if (this.hlRx != null && rx[1] === 'glass') e.push(['glass', st.p.slice()]); this.hlRx = rx[0]; }
    var fe = F && F.ph === 'end'; if (fe && !this.hlFe && this.ftC) e.push(['fightko', [this.ftC.x, this.ftC.y]]); this.hlFe = fe;
    if (k0 && HLK[k0] && !/^(goal|poke|bigcheck|check|knockdown|glass|fightko)$/.test(k0)) e.push([k0, st.p.slice()]);
    return e; };
  R3.prototype.hlRec = function (st) { this.hl = this.hl || []; this.hlP = this.hlP || []; var me = this, EV = this.hlEv(st);
    EV.forEach(function (ev) { var k = ev[0]; if (!(k && HLK[k] && !me.reelOn && !me.rep && (!(st.pz > 0) || st.ft || !me.hlPz))) return; var lp = me.hlP[me.hlP.length - 1];
      if (lp && me.clock - lp.t < HL.same) { if (HLK[k][0] > HLK[lp.k][0]) { lp.k = k; lp.s = HLK[k][0] + Math.random(); lp.p = ev[1]; lp.t = me.clock; lp.at = me.clock + HL.post; } }
      else me.hlP.push({ k: k, t: me.clock, at: me.clock + HL.post, p: ev[1], s: HLK[k][0] + Math.random() * 1.5 }); });
    this.hlPz = st.pz > 0; this.hlFlush(false); };
  R3.prototype.hlFlush = function (now) { var me = this;
    if (this.rep || this.reelOn) { this.hlP = this.hlP.filter(function (q) { return me.clock - q.t < 8; }); return; }
    while (this.hlP.length && (now || this.clock >= this.hlP[0].at)) { var q = this.hlP.shift(), t0 = q.t - HL.pre, F = this.hist.filter(function (f) { return f.t >= t0; }); if (F.length < 20) continue;
      var gy = q.p[1] < L / 2 ? B.GY : L - B.GY; this.hlAdd({ k: q.k, s: q.s, F: F, team: gy === B.GY ? 0 : 1, t: q.t, p: q.p }); } };
  // ---- v0.9.48 whistle replays: best 1-2 moments of the stretch since the last stoppage, slow motion ----
  R3.prototype.whRec = function (st) { var w = st.wh || 0, me = this; if (this.whN == null) { this.whN = w; this.whT = this.clock; return; } if (w === this.whN) return; this.whN = w;
    var per = /^(END OF|OVERTIME|FINAL|TIED|SHOOTOUT)/.test(st.msg || '') || st.ev === 'period' || st.ov >= 0, t0 = this.whT; this.whT = this.clock;
    if (per) { this.imStart(st); return; } if (st.msg === 'FIGHT!' || st.msg === 'GOAL!' || this.reelOn || this.rep) return;
    this.hlFlush(true); var C = (this.hl || []).filter(function (c) { return c.t >= t0 && c.k !== 'goal' && HLK[c.k][0] >= WR.min; }).sort(function (a, b) { return b.s - a.s; }).slice(0, WR.n).sort(function (a, b) { return a.t - b.t; });
    if (!C.length) return; this.wrQ = C; this.wrOn = true; this.wrNext(); };
  R3.prototype.resetGkReplay = function () { for (var i = 0; i < (this.pl || []).length; i++) { var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.gk) continue; k.gk.cur = null; k.gk.mode = -1; k.gk.tb = 0; k.gk.from = {}; k.gk.look = [0, 0]; } this.dv = null; this.hlm = this.hlm || null; if (this.hlm) { this.hlm.d = {}; } };
  R3.prototype.clipRep = function (c, slowCam, full) { this.resetGkReplay(); var t0 = c.F[0].t, span = c.F[c.F.length - 1].t - t0, te = Math.max(0, Math.min(span, (c.t || t0) - t0)), a = Math.max(0, te - WR.pre), b = Math.min(span, te + WR.post), fp = c.p || null;
    var sl = fp && c.k !== 'goal' ? 'focus' : slowCam, segs = full ? [] : [[a, b, WR.rate, sl]]; if (full) { if (a > .05) segs.push([0, a, 1, 'top']); segs.push([a, b, WR.rate, sl]); if (span - b > .05) segs.push([b, span, 1, 'top']); }
    var ban = this.d.querySelector('.b3ban'); ban.textContent = HLK[c.k][1]; ban.style.color = c.k === 'goal' ? (c.team ? '#3aa8ff' : '#ff5a6e') : '#ffffffdd'; ban.style.fontSize = '7vmin';
    return { F: c.F, team: c.team, t: 0, wait: full ? HL.wait : WR.wait, segs: segs, gy: c.team ? L - B.GY : B.GY, dir: c.team ? 1 : -1, hl: true, kind: c.k, fp: fp }; };
  R3.prototype.wrNext = function () { var c = this.wrQ && this.wrQ.shift(); if (!c) { this.wrOn = false; return; } this.rep = this.clipRep(c, 'side', false); this.rep.wr = true; };
  R3.prototype.wrBusy = function () { return !!(this.wrOn || (this.rep && this.rep.wr)); };
  // ---- v0.9.48 intermission: cinematic views from outside the glass while the players skate around ----
  R3.prototype.imStart = function (st) { if (this.reelOn) return; this.rep = null; this.wrOn = false; this.wrQ = []; this.im = { t: 0, o: Math.floor(Math.random() * 4) }; };
  R3.prototype.cinemaOn = function () { return !!(this.rep || this.im || this.reelOn); };
  R3.prototype.interCam = function (cam, st, dt, W, H) { var M = this.im; if (!M) return cam; var bars = this.d.querySelector('.b3bars');
    if (this.rep || this.reelOn || st.ft || !(st.pz > IM.k) || st.ov >= 0) { if (M.t > .1 || !(st.pz > IM.k) || this.reelOn) { this.im = null; bars.style.opacity = 0; } return cam; }
    M.t += dt; var G = this.G, P = function (x, y, h) { return G.localToWorld(L3(x, y, h)); }, cx = 0, cy = 0, n = 0;
    st.u.forEach(function (u, i) { var q = B.pos(B.TR[i], u), o = st.o ? st.o[i] : [0, 0]; cx += q[0] + o[0]; cy += q[1] + o[1]; n++; }); cx = n ? cx / n : .5; cy = n ? cy / n : L / 2;
    var si = Math.floor(M.t / IM.shot), k = (M.t % IM.shot) / IM.shot, kind = (si + M.o) % 4, want, look = P(cx, cy, .03);
    if (kind === 0) want = P(-.14, cy - .35 + k * .7, .09);   // behind the side glass, dolly along
    else if (kind === 1) want = P(1.07, (cy < L / 2 ? -.07 : L + .07), .045 + k * .03);   // low corner
    else if (kind === 2) { want = P(.5 + .15 * Math.sin(k * 3), L * (.18 + k * .64), 1.25 - k * .45); look = P(cx, cy, 0); }   // overhead swoop
    else want = P(.5 + (k - .5) * .5, (cy < L / 2 ? L + .16 : -.16), .13);   // end glass, behind the net
    cam = this.persp; cam.aspect = W / H; cam.fov = kind === 2 ? 55 : 42; if (si !== M.si || !M.cs) { M.si = si; M.cs = { p: want.clone() }; M.ls = { p: look.clone() }; } else { camLim(M.cs, want, dt, CAMLIM.v * 1.5, CAMLIM.a * 1.5); camLim(M.ls, look, dt, CAMLIM.lv, CAMLIM.la); }
    cam.position.copy(M.cs.p); cam.up.set(0, 1, 0); cam.lookAt(M.ls.p); cam.updateProjectionMatrix(); bars.style.opacity = this.phone ? 0 : 1;
    this.poseCall('inter', ['glass', 'corner', 'swoop', 'end'][kind], M.t, 0, st); return cam; };
  R3.prototype.skipCinema = function () { var any = !!(this.rep || this.im || this.reelOn || this.wrOn); if (this.reelOn) this.skipReel(); this.wrOn = false; this.wrQ = []; if (this.rep && this.rep.hl) this.rep = null; this.im = null; var d = this.d; ['.b3rep', '.b3bars', '.b3ban', '.b3flash'].forEach(function (k) { d.querySelector(k).style.opacity = 0; }); return any; };
  // generic pose hook for labelled poses later: root.BH_POSE_HOOK = function (r3, info) { ... } (info.players = [{i, g}] scene groups)
  R3.prototype.poseCall = function (mode, kind, t, slow, st) { var h = root.BH_POSE_HOOK; if (typeof h !== 'function') return; var me = this; try { h(this, { mode: mode, kind: kind, t: t, slow: slow, st: st, players: (this.pl || []).map(function (g, i) { return { i: i, g: g }; }) }); } catch (e) { if (!this.poseErr) { this.poseErr = 1; console.warn('BH_POSE_HOOK', e); } } };
  R3.prototype.hlAdd = function (c) { var D = [], lt = -1; c.F.forEach(function (f) { if (f.t - lt >= 1 / HL.fps - 1e-4) { D.push(f); lt = f.t; } }); c.F = D; if (D.length < 10) return;   // downsampled to HL.fps
    var H = this.hl = this.hl || []; H.push(c); while (H.length > HL.cap) { var mi = 0; for (var i = 1; i < H.length; i++) if (H[i].s < H[mi].s) mi = i; H.splice(mi, 1); } };
  R3.prototype.hlDur = function (c) { return c.F[c.F.length - 1].t - c.F[0].t + HL.wait + (WR.pre + WR.post) * (1 / WR.rate - 1); };
  R3.prototype.startReel = function (dur) { dur = dur || HL.reel; var H = (this.hl || []).slice().sort(function (a, b) { return b.s - a.s; }), pick = [], tot = 0, me = this;
    H.forEach(function (c) { var d = me.hlDur(c); if (tot + d <= dur || !pick.length) { pick.push(c); tot += d; } }); if (!pick.length) return false;
    var best = pick[0]; pick = pick.slice(1).sort(function (a, b) { return a.t - b.t; }); pick.push(best);   // chronological, ending on the best
    this.reelQ = pick; this.reelOn = true; this.reelLen = tot; this.reelNext(); return true; };
  R3.prototype.reelNext = function () { var c = this.reelQ && this.reelQ.shift(); if (!c) { this.reelOn = false; this.reelDone = true; return; }
    var ban = this.d.querySelector('.b3ban'); ban.textContent = HLK[c.k][1]; ban.style.color = c.k === 'goal' ? (c.team ? '#3aa8ff' : '#ff5a6e') : '#ffffffdd'; ban.style.fontSize = '7vmin';
    this.rep = this.clipRep(c, 'side', true); };
  R3.prototype.skipReel = function () { if (!this.reelOn) return; this.reelQ = []; this.reelOn = false; this.reelDone = true; this.rep = null; var d = this.d; ['.b3rep', '.b3bars', '.b3ban', '.b3flash'].forEach(function (k) { d.querySelector(k).style.opacity = 0; }); d.querySelector('.b3ban').style.fontSize = ''; };

  // ---- v0.9.60 DEV rink-board ads: plain text on 1-2 premium long-side dashers; ?ad=0 off ----
  R3.prototype.buildAds = function () { if (this.phone || /[?&]ad=0/.test(location.search)) { this.ads = null; return; }
    var cv = document.createElement('canvas'); cv.width = 640; cv.height = 96; var x = cv.getContext('2d');
    x.fillStyle = '#0c1a2e'; x.fillRect(0, 0, 640, 96); x.fillStyle = '#e8ecf2'; x.font = '600 40px system-ui,Segoe UI,Helvetica,Arial,sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Your business here', 320, 50);
    var tx = new THREE.CanvasTexture(cv); tx.anisotropy = 4; var matA = new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide, depthWrite: true });
    var ads = [], G = this.G; [[.028, L / 2], [.972, L / 2]].forEach(function (q) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(.85, .07), matA); m.position.copy(L3(q[0], q[1], .042));
      // PlaneGeometry faces +Z; left board (small z) faces center (+Z), right faces center with π
      m.rotation.y = q[0] < .5 ? 0 : Math.PI; m.renderOrder = 2; G.add(m); ads.push(m); });
    this.ads = ads; };
  // ---- v0.9.36 jumbotron: a proxy scoreboard cube hanging on cables over centre ice, above the dome (period, clock, score) + a slow orbit around it for goal settles and period breaks ----
  var DCAM = { r: 1.15, h: 1.0, look: .5, speed: .16, ease: 1.6, fov: 42, bh: .70 };
  R3.DCAM = DCAM;
  R3.prototype.buildBoard = function () { var cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; var tx = new THREE.CanvasTexture(cv), m = new THREE.MeshBasicMaterial({ map: tx }), dk = new THREE.MeshBasicMaterial({ color: 0x111116 });
    var g = new THREE.Group(), fm = [0, 1, 2, 3].map(function () { return new THREE.MeshBasicMaterial({ map: tx }); }), box = new THREE.Mesh(new THREE.BoxGeometry(.36, .17, .36), [fm[0], fm[1], dk, dk, fm[2], fm[3]]);   // v0.9.122: four independent screens (stats / replay) box.position.y = .085; g.add(box);
    [-.12, .12].forEach(function (z) { var cab = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .5, 6), dk); cab.position.set(z, .42, z); g.add(cab); }); [0, .17].forEach(function (y) { var rim = new THREE.Mesh(new THREE.BoxGeometry(.38, .014, .38), new THREE.MeshBasicMaterial({ color: 0xc8a040 })); rim.position.y = y; g.add(rim); });
    g.position.copy(L3(.5, L / 2, DCAM.bh)); g.visible = false; this.G.add(g); this.board = { g: g, cv: cv, tx: tx, key: '', faces: fm, box: box }; };
  R3.prototype.drawBoard = function (st) { var B2 = this.board, per = st.per || 1, ps = per > (B.PER ? B.PER.n : 3) ? 'OT' : ['1ST', '2ND', '3RD', '4TH', '5TH'][per - 1], tm = Math.max(0, st.tm || 0), cl = st.pon ? Math.floor(tm / 60) + ':' + ('0' + (tm % 60)).slice(-2) : '--:--', sc = st.sc || [0, 0], key = ps + cl + sc.join(); if (key === B2.key) return; B2.key = key;
    var x = B2.cv.getContext('2d'); x.fillStyle = '#0b0b10'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#3a3a48'; x.lineWidth = 8; x.strokeRect(4, 4, 504, 248); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 64px monospace'; x.fillStyle = '#ffb02a'; x.shadowColor = '#ff8a00'; x.shadowBlur = 14; x.fillText(ps + '  ' + cl, 256, 70);
    x.font = 'bold 96px monospace'; x.shadowBlur = 18; x.fillStyle = '#ff5a6e'; x.shadowColor = '#ff2a40'; x.fillText(sc[0], 130, 180); x.fillStyle = '#3aa8ff'; x.shadowColor = '#1a7aff'; x.fillText(sc[1], 382, 180); x.fillStyle = '#ddd'; x.shadowBlur = 0; x.font = 'bold 30px monospace'; x.fillText('RED        BLUE', 256, 124); B2.tx.needsUpdate = true; };
  R3.prototype.domeCam = function (cam, st, want, dt, W, H) { if (this.phone || !this.G) return cam; if (!this.board) this.buildBoard(); var o = this.dcs = this.dcs || { k: 0, a: 0 };
    o.k += (want - o.k) * (1 - Math.exp(-dt * DCAM.ease * (want ? 1 : 2.2))); if (o.k < .003 && !want) { o.k = 0; this.board.g.visible = false; o.a = -1; return cam; }
    if (o.a < 0 || o.a == null) o.a = Math.random() * 6.3; o.a += dt * DCAM.speed; this.board.g.visible = true; this.drawBoard(st); this.board.g.rotation.y = Math.sin(this.clock * .5) * .04;
    var G = this.G, P3 = function (x, y, h) { return G.localToWorld(L3(x, y, h)); }, pc = this.persp, e = o.k * o.k * (3 - 2 * o.k), ctr = P3(.5, L / 2, DCAM.look), op = P3(.5 + DCAM.r * Math.sin(o.a), L / 2 + DCAM.r * 1.35 * Math.cos(o.a), DCAM.h);
    var from = cam.position.clone(), q0 = cam.quaternion.clone(); pc.aspect = W / H; pc.fov = DCAM.fov; pc.near = .02; pc.updateProjectionMatrix(); pc.position.copy(from).lerp(op, e); pc.up.set(0, 1, 0); pc.lookAt(ctr); var q1 = pc.quaternion.clone(); pc.quaternion.copy(q0).slerp(q1, Math.min(1, e * 1.2)); return pc; };
  // end a regular (non-cinematic) goal replay early (host caps the goal pause)
  R3.prototype.endRep = function () { if (!this.rep || this.rep.hl || this.rep.cine) return; this.rep = null; var d = this.d; ['.b3rep', '.b3bars', '.b3ban', '.b3flash'].forEach(function (k) { d.querySelector(k).style.opacity = 0; }); };
  // ---- attract-mode orbit: alternating segments, slow orbit around the dome, eased in and out of the normal camera ----
  var ORB = { onMin: 20, onMax: 40, offMin: 20, offMax: 40, speed: .07, rx: 1.7, ry: 2.4, h: 1.15, ease: .35 };
  R3.ORB = ORB;
  R3.prototype.orbitCam = function (cam, R, MO, dt, W, H) { var o = this.orb = this.orb || { k: 0, on: false, left: ORB.offMin, a: 0 };
    if (!this.orbitOn) { o.on = false; o.left = ORB.offMin * .5; } else { o.left -= dt; if (o.left <= 0) { o.on = !o.on; o.left = o.on ? ORB.onMin + Math.random() * (ORB.onMax - ORB.onMin) : ORB.offMin + Math.random() * (ORB.offMax - ORB.offMin); } }
    var want = o.on && !R && !MO ? 1 : 0; o.k += (want - o.k) * (1 - Math.exp(-dt * (R || MO ? 6 : ORB.ease))); if (o.k < .002 || (cam !== this.ortho && cam !== this.bc)) { if (o.k < .002) o.k = 0; if (this.persp.near !== .005) { this.persp.near = .005; this.persp.updateProjectionMatrix(); } return cam; }
    o.a += dt * ORB.speed * (.4 + .6 * o.k); var G = this.G, P3 = function (x, y, h) { return G.localToWorld(L3(x, y, h)); }, ctr = P3(.5, L / 2, 0), oc = cam, pc = this.persp;
    pc.aspect = W / H; pc.fov = 45; pc.near = .1; pc.updateProjectionMatrix(); var back = new THREE.Vector3(0, 0, 1).applyQuaternion(oc.quaternion), hh = (L / 2 + .25) / Math.tan(22.5 * Math.PI / 180) / Math.max(1, pc.aspect), top = cam === this.bc ? cam.position.clone() : ctr.clone().addScaledVector(back, hh);
    var op = P3(.5 + ORB.rx * Math.sin(o.a), L / 2 + ORB.ry * Math.cos(o.a), ORB.h), e = o.k * o.k * (3 - 2 * o.k);
    pc.position.copy(top).lerp(op, e); var q0 = oc.quaternion.clone(); pc.up.set(0, 1, 0); pc.lookAt(ctr); var q1 = pc.quaternion.clone(); pc.quaternion.copy(q0).slerp(q1, Math.min(1, e * 1.3)); return pc; };
  // ---- v0.9.7 bar room proxy (TV): boxes around the table, warm dim lights; the rink keeps the brightest light ----
  var ROOM = { floor: -1.5, w: 26, d: 20, h: 5.5, warm: 0xffb36b, rink: .5 };   // game units (1 = .62 m); room is unlit MeshBasic (baked warm shading) so it costs ~nothing per pixel
  R3.prototype.buildRoom = function () { var G = this.G, R = new THREE.Group(), M = function (c) { return new THREE.MeshBasicMaterial({ color: c }); }, cx = L / 2, cz = .5, F = ROOM.floor;
    var pats = []; function box(w, h, d, x, y, z, c) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); m.position.set(cx + x, y, cz + z); R.add(m); return m; }
    function person(x, z, c, sit) { var hgt = sit ? 2.1 : 2.8, b = new THREE.Mesh(new THREE.CylinderGeometry(.3, .36, hgt * .62, 8), M(c)); b.position.set(cx + x, F + hgt * .31 + (sit ? .7 : 0), cz + z); R.add(b); var hd = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), M(0x4a3428)); hd.position.set(cx + x, F + hgt * .62 + .2 + (sit ? .7 : 0), cz + z); R.add(hd); pats.push({ m: [b, hd], y: [b.position.y, hd.position.y], ph: Math.random() * 6.3, a: sit ? .25 : .45 }); }
    var fl = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), M(0x1e130c)); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, F, cz); R.add(fl);
    [[0, ROOM.d / 2, ROOM.w, 0], [0, -ROOM.d / 2, ROOM.w, 0], [ROOM.w / 2, 0, ROOM.d, 1], [-ROOM.w / 2, 0, ROOM.d, 1]].forEach(function (q) { var wl = new THREE.Mesh(new THREE.PlaneGeometry(q[2], ROOM.h), M(0x2a1a12)); wl.position.set(cx + q[0], F + ROOM.h / 2, cz + q[1]); wl.rotation.y = q[3] ? (q[0] > 0 ? -Math.PI / 2 : Math.PI / 2) : (q[1] > 0 ? Math.PI : 0); R.add(wl); });
    box(1, 1.2, 1, -L / 2 - 2.2, F + .6, .4, 0x1c1a1e); box(1, 1.2, 1, L / 2 + 2.2, F + .6, -.5, 0x1c1a1e); person(-L / 2 - 3.4, -.6, 0x3a3a4a, false); person(L / 2 + 3.6, 1.0, 0x4a3030, false);   // stools / crates past both ends of the table
    box(11, 1.8, 1.1, 0, F + .9, 7.5, 0x3a2010); box(11.3, .1, 1.4, 0, F + 1.85, 7.5, 0x6a3c1c); box(11, 3, .5, 0, F + 3.2, 9.6, 0x1e120a);   // bar counter, top, back shelf
    for (var k = -3; k <= 3; k++) box(.25, .6, .25, k * 1.4, F + 2.6, 9.25, [0x3d7a3a, 0x9a5a20, 0x5a2a6a][(k + 3) % 3]);   // bottles
    [[-6, -5.5], [6.5, -5.8], [-8, 3], [8, 3.4]].forEach(function (t, i) { box(1.6, .08, 1.6, t[0], F + 1.2, t[1], 0x4a2e18); box(.16, 1.2, .16, t[0], F + .6, t[1], 0x1a100a); person(t[0] + 1.2, t[1] + .3, [0x5a5f7a, 0x7a4a4a, 0x4a6a5a, 0x6a5a3a][i], true); });
    [[-3, 6.4, 0x3a3448], [-.5, 6.5, 0x483c2a], [2.4, 6.3, 0x2c3440], [-4.5, -7, 0x382c2c], [4.8, -6.8, 0x2c2c3c]].forEach(function (q) { person(q[0], q[1], q[2], false); });
    // v0.9.23 placeholder bar props (silhouettes): stools along the bar, pool table, dartboard, wall TV, neon sign, a crowd watching the table
    for (var st2 = -4; st2 <= 4; st2 += 1.6) { box(.5, .08, .5, st2, F + 1.25, 6.4, 0x2a1a10); box(.1, 1.25, .1, st2, F + .62, 6.4, 0x140c08); }
    box(4.4, .9, 2.4, -8.5, F + .45, -1.2, 0x2a1608); box(4, .06, 2, -8.5, F + .93, -1.2, 0x1f5a2c);   // pool table
    var dart = new THREE.Mesh(new THREE.CircleGeometry(.5, 24), M(0x1a1a1a)); dart.position.set(cx - ROOM.w / 2 + .05, F + 2.6, cz - 4); dart.rotation.y = Math.PI / 2; R.add(dart); var dr = new THREE.Mesh(new THREE.RingGeometry(.2, .32, 24), M(0x8a2020)); dr.position.copy(dart.position); dr.position.x += .01; dr.rotation.y = Math.PI / 2; R.add(dr);
    box(.15, 1.6, 2.8, ROOM.w / 2 - .1, F + 3, -2, 0x0a0a0a); var tvs = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.35), M(0x24486a)); tvs.position.set(cx + ROOM.w / 2 - .2, F + 3, cz - 2); tvs.rotation.y = -Math.PI / 2; R.add(tvs);   // wall TV
    var nc = document.createElement('canvas'); nc.width = 256; nc.height = 64; var nx = nc.getContext('2d'); nx.font = 'bold 44px sans-serif'; nx.textAlign = 'center'; nx.shadowColor = '#ff4fa0'; nx.shadowBlur = 16; nx.fillStyle = '#ffd0ea'; nx.fillText('BUBBLE BAR', 128, 47);
    var neon = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(nc), transparent: true, depthWrite: false })); neon.position.set(cx, F + 4.4, cz + ROOM.d / 2 - .1); neon.rotation.y = Math.PI; R.add(neon);
    [[-2.6, -3.2], [-1, -3.4], [.8, -3.3], [2.5, -3.1], [-2, 3.3], [0, 3.5], [2.2, 3.2], [-L / 2 - 2.6, 1.6], [L / 2 + 2.8, -1.4]].forEach(function (q, i) { person(q[0], q[1], [0x3a4a6a, 0x6a3a3a, 0x4a5a3a, 0x5a4a6a, 0x6a5a3a, 0x3a5a5a][i % 6], false); });   // crowd around the table
    // warm dim lamps (pendants over tables + bar); a cooler bright light over the rink itself
    var glowM = new THREE.SpriteMaterial({ map: dotTex('rgba(255,170,90,1)'), color: ROOM.warm, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending });
    [[-3, 7.5], [3, 7.5], [-6, -5.5], [6.5, -5.8], [-8, 3], [8, 3.4]].forEach(function (q) { var sh = new THREE.Mesh(new THREE.ConeGeometry(.4, .35, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb860, side: THREE.DoubleSide })); sh.position.set(cx + q[0], F + 4.2, cz + q[1]); R.add(sh); var gw = new THREE.Sprite(glowM); gw.scale.set(3, 3, 1); gw.position.copy(sh.position); gw.position.y -= .3; R.add(gw); var pool = new THREE.Mesh(new THREE.CircleGeometry(1.4, 20), new THREE.MeshBasicMaterial({ color: 0x5a3a20, transparent: true, opacity: .5, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.set(cx + q[0], F + .01, cz + q[1]); R.add(pool); });
    var sp = new THREE.SpotLight(0xf4f8ff, ROOM.rink, 6, .7, .6, 1); sp.position.set(cx, 2.4, cz); sp.target.position.set(cx, 0, cz); R.add(sp); R.add(sp.target);   // the one extra real light: over the rink
    G.add(R); this.room = R; this.pats = pats; this.scene.children.forEach(function (o) { if (o.isHemisphereLight) { o.intensity = .42; o.groundColor.setHex(0x3a2a20); } }); this.gl.setClearColor(0x120a06); };
  // ---- v0.9.7 broadcast camera (TV default): gentle 3/4 view from the near side, low enough that puck lift reads ----
  var BCAST = { side: -.62, h: .62, back: 0, fov: 40, follow: .55, across: .25, k: 1.1, look: -.04 };
  R3.BCAST = BCAST;
  R3.prototype.bcastCam = function (st, dt, W, H) { var fx163 = B.FIX163 !== 0, lg163 = B.FIX163_LOG;
    var c = this.bc, G = this.G, b = this.bcs = this.bcs || { y: L / 2, x: .5 };
    var py = st.p[1], px = st.p[0];
    if (fx163) {
      if (!Number.isFinite(px) || !Number.isFinite(py)) { px = .5; py = L / 2; if (lg163) lg163.bcam++; }
      if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) { b.x = .5; b.y = L / 2; if (lg163) lg163.bcs++; }
    }
    var ty = L / 2 + (py - L / 2) * BCAST.follow, tx = .5 + (px - .5) * BCAST.across, k = 1 - Math.exp(-dt * BCAST.k); b.y += (ty - b.y) * k; b.x += (tx - b.x) * k;
    if (fx163 && (!Number.isFinite(b.x) || !Number.isFinite(b.y))) { b.x = .5; b.y = L / 2; if (lg163) lg163.bcs++; }
    var pos = G.localToWorld(L3(BCAST.side, b.y, BCAST.h)), look = G.localToWorld(L3(b.x, b.y, BCAST.look));
    if (fx163 && (!Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z) || !Number.isFinite(look.x) || !Number.isFinite(look.y) || !Number.isFinite(look.z))) {
      b.x = .5; b.y = L / 2; if (lg163) lg163.bcam++;
      pos = G.localToWorld(L3(BCAST.side, L / 2, BCAST.h)); look = G.localToWorld(L3(.5, L / 2, BCAST.look));
    }
    c.aspect = W / H; c.fov = BCAST.fov; c.updateProjectionMatrix(); c.position.copy(pos); c.up.set(0, 1, 0); c.lookAt(look); this.focusPt = G.localToWorld(L3(px, py, .02)); return c; };
  // ---- v0.9.7 depth of field: one extra pass (scene -> RT with depth, then a 16-tap disk blur scaled by circle of confusion) ----
  var DOFK = { live: 0, replay: 1, reel: 1, maxPx: 7, range: .35, slowMs: 45, slowFor: 4 };
  R3.DOFK = DOFK;
  function DOF(gl) { this.gl = gl; this.rt = null; var q = this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
      uniforms: { tC: { value: null }, tD: { value: null }, near: { value: .01 }, far: { value: 40 }, focus: { value: 1 }, range: { value: DOFK.range }, maxB: { value: 0 }, res: { value: new THREE.Vector2(1, 1) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'uniform sampler2D tC; uniform sampler2D tD; uniform float near, far, focus, range, maxB; uniform vec2 res; varying vec2 vUv;' +
        'float lin(float d){ return near * far / (far - d * (far - near)); } float coc(vec2 uv){ return clamp(abs(lin(texture2D(tD, uv).x) - focus) / (range * focus), 0., 1.) * maxB; }' +
        'void main(){ float c0 = coc(vUv); vec4 acc = texture2D(tC, vUv); float wsum = 1.; if (c0 > .5) { for (int i = 0; i < 16; i++) { float fi = float(i); float r = sqrt((fi + .5) / 16.) * c0; float a = fi * 2.39996; vec2 o = vec2(cos(a), sin(a)) * r / res; float cs = coc(vUv + o); float w = smoothstep(0., 1., cs / max(r, .5) + .2); acc += texture2D(tC, vUv + o) * w; wsum += w; } }' +
        ' gl_FragColor = acc / wsum; }' }));
    this.sc = new THREE.Scene(); this.sc.add(q); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.slow = 0; this.ok = true; }
  DOF.prototype.render = function (scene, cam, strength, focus, dt) { var gl = this.gl, sz = gl.getDrawingBufferSize(new THREE.Vector2());
    if (!this.rt || this.rt.width !== sz.x || this.rt.height !== sz.y) { if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(sz.x, sz.y); this.rt.depthTexture = new THREE.DepthTexture(sz.x, sz.y); this.rt.depthTexture.type = THREE.UnsignedIntType; }
    var u = this.quad.material.uniforms; u.tC.value = this.rt.texture; u.tD.value = this.rt.depthTexture; u.near.value = cam.near; u.far.value = cam.far; u.focus.value = Math.max(.02, focus); u.maxB.value = DOFK.maxPx * strength * (sz.y / 1080); u.res.value.set(sz.x, sz.y);
    gl.setRenderTarget(this.rt); gl.render(scene, cam); gl.setRenderTarget(null); gl.render(this.sc, this.oc);
    // weak-device fallback: if frames stay slow with DOF on, switch it off for the session
    if (dt > DOFK.slowMs / 1000) this.slow += dt; else this.slow = Math.max(0, this.slow - dt * .5); if (this.slow > DOFK.slowFor) { this.ok = false; console.warn('Bubble: DOF auto-off (slow frames)'); } };
  // ---- v0.9.41 cinematic shot director (TV). mode 1 = stoppage / after-goal settle (always on, frames the ice), 2 = watch-mode live play (alternates
  // CINE.liveOn s of cine shots with CINE.liveOff s of the normal camera, framing the puck). Shots blend into each other over CINE.blend s; jumbotron cube shown. ----
  var CINE = { dur0: 6, dur1: 10, blend: 1.8, ease: 1.4, liveOn: [14, 22], liveOff: [10, 16], shots: ['bar', 'orbit', 'ice', 'jumbo', 'pan', 'bar', 'orbit'] };
  R3.CINE = CINE;
  function rr(a) { return a[0] + Math.random() * (a[1] - a[0]); }
  R3.prototype.cineShot = function (sh, u, f) { var L2 = L / 2, d = sh.dir, a;
    switch (sh.n) {
      case 'bar': return { p: [-.62, sh.y0 + d * u * .055, .30], l: [.5 + (f[0] - .5) * .5, sh.y0 + d * u * .055 + (f[1] - sh.y0) * .35, .03], fov: 36 };   // sideways dolly just outside the dome, from the bar
      case 'orbit': a = sh.a0 + d * u * .085; return { p: [.5 + 1.2 * Math.sin(a), L2 + 1.55 * Math.cos(a), .58], l: [.5 + (f[0] - .5) * .6, L2 + (f[1] - L2) * .6, 0], fov: 40 };
      case 'ice': return { p: [sh.x0 + d * u * .022, sh.e ? L - .1 : .1, .035], l: [.5 + (f[0] - .5) * .4, L2 + (f[1] - L2) * .3, .02], fov: 50 };   // low ice-level drift from behind a net
      case 'jumbo': a = sh.a0 + d * u * .06; return { p: [.5 + .3 * Math.sin(a), L2 + .42 * Math.cos(a), 1.02], l: [.5 + (f[0] - .5) * .7, L2 + (f[1] - L2) * .7, 0], fov: 56 };   // over the jumbotron cube, looking down past it
      default: var k = Math.min(1, u / Math.max(1, sh.dur)), k2 = k * k * (3 - 2 * k); return { p: [sh.e ? 1.32 : -.32, sh.e ? L + .32 : -.32, .5], l: [.5 + (f[0] - .5) * .3 + (k2 - .5) * .5 * d, L2 + (f[1] - L2) * .3 + (k2 - .5) * .6, 0], fov: 38 };   // corner pan
    } };
  // v0.9.60 settle pan: smooth continuous orbit ~3.5 s around centre ice (mode 1), then ease back to play cam
  var SPAN = { dur: 3.6, r: 1.22, ry: 1.48, h: .68, look: .12, fov: 42, turn: Math.PI * 1.15 };
  R3.SPAN = SPAN;
  R3.prototype.cineCam = function (cam, st, mode, dt, W, H) { if (this.phone || !this.G || this.rep || (st && st.ft)) { if (this.cn) this.cn.k = 0; if (this.board) this.board.g.visible = false; return cam; }
    if (!this.board) this.buildBoard(); var o = this.cn = this.cn || { k: 0, sh: null, t: 0, live: false, lt: rr(CINE.liveOff), last: null, from: null, bt: 9, fx: [.5, L / 2], i: Math.floor(Math.random() * 5), pan: null };
    if (mode === 2) { o.lt -= dt; if (o.lt <= 0) { o.live = !o.live; o.lt = rr(o.live ? CINE.liveOn : CINE.liveOff); } } else { o.live = false; o.lt = Math.min(o.lt, 4); }
    var want = mode === 1 || (mode === 2 && o.live) ? 1 : 0; o.k += (want - o.k) * (1 - Math.exp(-dt * CINE.ease * (want ? 1 : 1.6))); if (o.k < .003 && !want) { o.k = 0; o.sh = null; o.pan = null; this.board.g.visible = false; return cam; }
    var G = this.G, P3v = function (x, y, h) { return G.localToWorld(L3(x, y, h)); }, pos, look, fov;
    if (mode === 1) {
      // dedicated smooth arena pan while skaters skate back; restart angle only when entering settle
      if (!o.pan) o.pan = { a0: Math.random() * 6.283, t: 0 }; o.pan.t += dt;
      var u = Math.min(1, o.pan.t / SPAN.dur), ee = u * u * (3 - 2 * u), a = o.pan.a0 + ee * SPAN.turn;
      pos = P3v(.5 + SPAN.r * Math.sin(a), L / 2 + SPAN.ry * Math.cos(a), SPAN.h); look = P3v(.5, L / 2, SPAN.look); fov = SPAN.fov;
      o.sh = null;   // don't carry a random shot into the next live cut
    } else {
      o.pan = null;
      var tf = mode === 2 && st ? [st.p[0], st.p[1]] : [.5 + (st ? (st.p[0] - .5) * .2 : 0), L / 2]; o.fx[0] += (tf[0] - o.fx[0]) * (1 - Math.exp(-dt * 1.2)); o.fx[1] += (tf[1] - o.fx[1]) * (1 - Math.exp(-dt * 1.2));
      if (!o.sh || o.t >= o.sh.dur) { if (o.sh && o.last) { o.from = o.last; o.bt = 0; } o.i = (o.i + 1 + Math.floor(Math.random() * 2)) % CINE.shots.length; o.sh = { n: CINE.shots[o.i], dur: rr([CINE.dur0, CINE.dur1]), dir: Math.random() < .5 ? -1 : 1, y0: L * (.3 + Math.random() * .4), x0: .2 + Math.random() * .6, a0: Math.random() * 6.3, e: Math.random() < .5 }; o.t = 0; }
      o.t += dt; o.bt += dt; var s = this.cineShot(o.sh, o.t, o.fx), P3 = function (q) { return G.localToWorld(L3(q[0], q[1], q[2])); }; pos = P3(s.p); look = P3(s.l); fov = s.fov;
      if (o.from && o.bt < CINE.blend) { var b = o.bt / CINE.blend; b = b * b * (3 - 2 * b); pos = o.from.pos.clone().lerp(pos, b); look = o.from.look.clone().lerp(look, b); fov = o.from.fov + (fov - o.from.fov) * b; }
    }
    o.last = { pos: pos.clone(), look: look.clone(), fov: fov };
    this.board.g.visible = true; this.drawBoard(st); this.board.g.rotation.y = Math.sin(this.clock * .5) * .04;
    var pc = this.persp, e = o.k * o.k * (3 - 2 * o.k), q0 = cam.quaternion.clone(), from = cam.position.clone(); pc.aspect = W / H; pc.fov = fov; pc.near = .02; pc.updateProjectionMatrix(); pc.position.copy(from).lerp(pos, e); pc.up.set(0, 1, 0); pc.lookAt(look); var q1 = pc.quaternion.clone(); pc.quaternion.copy(q0).slerp(q1, Math.min(1, e * 1.2)); this.focusPt = look; return pc; };
  // v0.9.57 HELMET + STICK PROPS: when a skater goes down (st.dn / st.kd rising edge), HELM.p of the time his helmet (Head_mesh + Visor_mesh) and his stick
  // pop off as tumbling rigid props (gravity, ice bounce, spin, friction, kept inside the boards). On his return to the peg (PEG return finished) the helmet flies
  // back onto his head (HELM.backT s) and the stick fades back into his hands (HELM.fadeT s). Pop choice is hashed from the check counter + player so TV and
  // phones agree. ?helmet=0 disables. Rigged skaters only (the proxy-cylinder fallback has no helmet).
  var HELM = { on: !/[?&]helmet=0/.test(location.search), p: 1 / 3, g: 1.6, up: [.45, .7], kick: .5, spin: 14, rest: .35, fric: 2.2, backT: .35, fadeT: .3, maxT: 8 }; R3.HELM = HELM;
  var _hv = new THREE.Vector3(), _hq = new THREE.Quaternion(), _hs = new THREE.Vector3();
  function hrnd(a, b) { var x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); }
  R3.prototype.helmParts = function (k) { if (k.hm !== undefined) return k.hm; var H = [], S = null; k.m.traverse(function (o) { if (o.isMesh && /^(Head_mesh|Visor_mesh)$/.test(o.name)) H.push(o); if (o.isMesh && /^stick$/i.test(o.name)) S = o; }); return (k.hm = H.length ? { h: H, s: S } : null); };
  R3.prototype.helmProp = function (src, skinned) { var g = new THREE.Group(), me = this; this.G.updateMatrixWorld(true);
    if (skinned) { var bb = new THREE.Box3().setFromObject(src), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3()), len = Math.max(sz.x, sz.y, sz.z) || .05;   // skinned stick: rebuild as shaft + blade
      var sh = new THREE.Mesh(new THREE.BoxGeometry(len * .03, len * .03, len), new THREE.MeshStandardMaterial({ color: src.material.color.getHex(), roughness: .6 })), bl = new THREE.Mesh(new THREE.BoxGeometry(len * .06, len * .025, len * .2), sh.material);
      bl.position.set(len * .045, -len * .01, len * .45); g.add(sh); g.add(bl); this.G.worldToLocal(c); g.position.copy(c); var gs = this.G.getWorldScale(new THREE.Vector3()); g.scale.set(1 / gs.x, 1 / gs.y, 1 / gs.z); g.rotation.set(0, Math.random() * 6.3, .2); }
    else { src.forEach(function (o) { var cl = o.clone(); o.matrixWorld.decompose(_hv, _hq, _hs); var inv = new THREE.Matrix4().copy(me.G.matrixWorld).invert(), mw = new THREE.Matrix4().compose(_hv, _hq, _hs).premultiply(inv); cl.matrixAutoUpdate = true; mw.decompose(cl.position, cl.quaternion, cl.scale); g.add(cl); }); var c0 = g.children[0].position.clone(); g.children.forEach(function (cl) { cl.position.sub(c0); }); g.position.copy(c0); }
    this.G.add(g); return g; };
  R3.prototype.helmStep = function (st, dt) { if (!HELM.on || !st || !(dt > 0) || this.rep) return;   // v0.9.160: replay renders recorded loose gear snapshots instead of running live physics
    var R = this.hlm || (this.hlm = { d: {}, o: {}, props: [] }), me = this, f = st.fx || [0];
    for (var i = 0; i < this.pl.length; i++) { var p = this.pl[i], k = p && p.userData.sk; if (!k || !B.TR[i] || B.TR[i].k === 'G') continue; var hp = this.helmParts(k); if (!hp) continue;
      var down = (st.dn && st.dn[i] > 0) || (st.kd && st.kd[i] > 0), O = R.o[i];
      if (down && !R.d[i] && !O && hrnd(f[0] + 1, i + 1) < HELM.p) { var P = p.position, q = this.pr && this.pr.pv[i], vx = 0, vy = 0;
        if (q) { vx = (P.z - q[0]) / Math.max(dt, .008); vy = (P.x - q[1]) / Math.max(dt, .008); var vm = Math.hypot(vx, vy); if (vm > 2) { vx *= 2 / vm; vy *= 2 / vm; } }
        O = R.o[i] = { t: 0, ph: 'off' }; var mk = function (g, kind) { var a = Math.random() * 6.3; return { g: g, kind: kind, i: i, v: [Math.cos(a) * HELM.kick * .3 + vy * .6, (HELM.up[0] + Math.random() * (HELM.up[1] - HELM.up[0])) * (kind === 's' ? .5 : 1), Math.sin(a) * HELM.kick * .3 + vx * .6], w: [(Math.random() - .5) * HELM.spin, (Math.random() - .5) * HELM.spin, (Math.random() - .5) * HELM.spin], t: 0, rest: 0 }; };
        O.h = mk(this.helmProp(hp.h), 'h'); hp.h.forEach(function (o) { o.visible = false; }); R.props.push(O.h);
        if (hp.s) { O.s = mk(this.helmProp(hp.s, true), 's'); R.props.push(O.s); }
        var sx = this.stat3 = this.stat3 || {}; sx.helm = (sx.helm || 0) + 1; this.ev3 = 'helmet'; }
      R.d[i] = down;
      if (O) { O.t += dt; var back = O.ph === 'off' && O.t > .6 && !down && !(this.pr && this.pr.o[i]); if (O.t > HELM.maxT && !down) back = true;
        if (back) { O.ph = 'back'; O.bt = 0; O.h.fly = 1; if (O.s) { this.G.remove(O.s.g); O.s.dead = 1; } O.fade = 0; }
        if (O.ph !== 'done') { k.sticks.forEach(function (o) { o.visible = O.ph === 'back'; }); p.userData.stick.visible = p.userData.blade.visible = false; }
        if (O.ph === 'back') { O.bt += dt; var u = Math.min(1, O.bt / HELM.backT), uf = Math.min(1, O.bt / HELM.fadeT);
          k.sticks.forEach(function (o) { o.material.transparent = uf < 1; o.material.opacity = uf; });
          var tg = new THREE.Vector3(); hp.h[0].getWorldPosition(tg); this.G.worldToLocal(tg); O.h.g.position.lerp(tg, u * u); O.h.g.rotation.x *= (1 - u); O.h.g.rotation.z *= (1 - u);
          if (u >= 1 && uf >= 1) { hp.h.forEach(function (o) { o.visible = true; }); this.G.remove(O.h.g); O.h.dead = 1; O.ph = 'done'; delete R.o[i]; } } } }
    var gs = this.G.getWorldScale(_hs).y || 1, Y0 = .002;
    R.props = R.props.filter(function (Q) { if (Q.dead) return false; if (Q.fly) return true; var g = Q.g, v = Q.v, qY0 = Q.yRest != null ? Q.yRest : Y0; Q.t += dt; v[1] -= HELM.g * dt; g.position.x += v[0] * dt; g.position.y += v[1] * dt; g.position.z += v[2] * dt;
      g.rotation.x += Q.w[0] * dt; g.rotation.y += Q.w[1] * dt; g.rotation.z += Q.w[2] * dt;
      if (g.position.y < qY0) { g.position.y = qY0; if (v[1] < 0) { v[1] = -v[1] * HELM.rest; if (v[1] < .05) v[1] = 0; Q.w = Q.w.map(function (w) { return w * .6; }); } var e = Math.exp(-dt * HELM.fric); v[0] *= e; v[2] *= e; Q.w = Q.w.map(function (w) { return w * e; });
        if (v[1] === 0 && Q.kind === 's') { g.rotation.x *= Math.exp(-dt * 6); g.rotation.z += (Math.sign(g.rotation.z || 1) * Math.PI / 2 * 0 - g.rotation.z) * (1 - Math.exp(-dt * 6)); } }
      if (g.position.x < .02 || g.position.x > L - .02) { g.position.x = Math.max(.02, Math.min(L - .02, g.position.x)); v[0] = -v[0] * .4; }
      if (g.position.z < .02 || g.position.z > .98) { g.position.z = Math.max(.02, Math.min(.98, g.position.z)); v[2] = -v[2] * .4; }
      return true; }); };
  var oPegStep = R3.prototype.pegStep; R3.prototype.pegStep = function (st, dt) { oPegStep.call(this, st, dt); try { this.helmStep(st, dt); } catch (e) { if (!this.hlErr) { this.hlErr = 1; console.warn('helmStep', e); } } };
  // v0.9.65 FSTART: fight opener from Hockey_Pose_FightStart_v01 (24 f @24fps, baked in Blender to parent-local bone quats, Root dropped, COG keeps its translation).
  //   Played on both fighters when a new fight (F.id) starts, blended out into the fight stance over the last frames. The stick stays in the hand (normal
  //   stickAttach) until frame 15 (FSTART.rel), then is released as a physics prop (helmProp / helm props: gravity, bounce, friction) and the in-hand
  //   stick is hidden; the prop is removed when the fight ends. ?fstart=0 off.
  var FSTART = { on: !/[?&]fstart=0/.test(location.search), d: null, rel: 15, fade: 5 }; R3.FSTART = FSTART;
  if (FSTART.on) try { fetch('anim/poses_v01/HP_fight_start_v01.json?b=965').then(function (r) { return r.json(); }).then(function (j) { FSTART.d = j; }).catch(function () {}); } catch (e) {}
  var _fsq = new THREE.Quaternion();
  R3.prototype.fstartStep = function (st, dt) { var F = st && st.ft, D = FSTART.d, S = this.fs || (this.fs = { id: null, t: 0, pr: [] }), me = this;
    if (!F || !this.ftIdx) { if (S.pr.length) { S.pr.forEach(function (Q) { me.G.remove(Q.g); Q.dead = 1; }); S.pr = []; } return; }   // id kept: a later round of the same fight does not replay the opener
    if (S.id !== F.id) { S.id = F.id; S.t = 0; S.go = [0, 0]; } else S.t += dt;
    if (!D) return; var fr = S.t * D.fps, n = D.n;
    [F.a, F.b].forEach(function (i, s) { var p = me.pl[i], k = p && p.userData.sk; if (!k || k.gk || !k.m) return;
      if (fr < n && !(k.fightMute184 >= 1)) { var f0 = Math.min(n - 1, Math.floor(fr)), f1 = Math.min(n - 1, f0 + 1), u = fr - f0, w = Math.min(1, (n - fr) / FSTART.fade) * (1 - (k.fightMute184 || 0)), bm = k.fsB || (k.fsB = {});
        for (var nm in D.b) { var b = bm[nm]; if (b === undefined) b = bm[nm] = k.m.getObjectByName(nm) || null; if (!b) continue; var a = D.b[nm][f0], c = D.b[nm][f1];
          _fsq.set(a[0], a[1], a[2], a[3]).slerp(_fsq.clone().set(c[0], c[1], c[2], c[3]), u); b.quaternion.slerp(_fsq, w);
          if (nm === 'COG') b.position.lerp(_g0.set(a[4] + (c[4] - a[4]) * u, a[5] + (c[5] - a[5]) * u, a[6] + (c[6] - a[6]) * u), w); } }
      // v0.9.188: the new intro owns the stick drop at frame 12; keep this layer's animation only.
      if (F.v181 && !/[?&]fintro=0(?:&|#|$)/.test(location.search)) {
        var I188 = me._intro188, same188 = I188 && I188.id === F.id;
        var dropped188 = F.ph !== 'intro' || F.t >= 11 / 24 || (same188 && I188.thrown && I188.thrown[s]);
        k.fsHeld = !dropped188;
        if (k.sticks) k.sticks.forEach(function (o) { o.visible = !dropped188; });
        if (p.userData.stick) p.userData.stick.visible = false;
        if (p.userData.blade) p.userData.blade.visible = false;
        S.go[s] = dropped188 ? 1 : 0;
        return;
      }
      var held = fr < FSTART.rel; k.fsHeld = held;
      if (!held && !S.go[s]) { S.go[s] = 1; var hp = me.helmParts(k); if (hp && hp.s) { k.sticks.forEach(function (o) { o.visible = true; }); me.G.updateMatrixWorld(true);
          var g = me.helmProp(hp.s, true), hy = p.rotation.y, R = me.hlm || (me.hlm = { d: {}, o: {}, props: [] });
          g.position.y = Math.max(g.position.y, .01); var Q = { g: g, kind: 's', i: i, v: [Math.cos(hy) * .25 + (Math.random() - .5) * .2, .35, -Math.sin(hy) * .25 + (Math.random() - .5) * .2], w: [(Math.random() - .5) * 10, (Math.random() - .5) * 6, (Math.random() - .5) * 10], t: 0, rest: 0 };
          R.props.push(Q); S.pr.push(Q); var sx = me.stat3 = me.stat3 || {}; sx.fstart = (sx.fstart || 0) + 1; } } });
  };
  var oLP65 = R3.prototype.legPose; R3.prototype.legPose = function (st, dt) { if (FSTART.on) try { this.fstartStep(st, dt); } catch (e) { if (!this.fsErr) { this.fsErr = 1; console.warn('fstart', e); } } var r = oLP65.call(this, st, dt); if (KDV.curl) for (var ci = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), ci < 12; ci++) { var cp = this.pl[ci], ck = cp && cp.userData.sk, cl = cp && cp.userData.lie; if (!ck || ck.gk || !cl || !ck.m || ck.pegged) continue; if (ck.fightMute184 && window.BHFM184.gate(ck, 'curl')) continue; var cb = ck.lb && ck.lb.b; if (!cb) continue;
      ['L', 'R'].forEach(function (sd) { rot(cb['Thigh_' + sd], .45 * cl, 0, 0); rot(cb['Shin_' + sd], -.6 * cl, 0, 0); }); rot(cb.UpperArm_L, .25 * cl, 0, 0); rot(cb.UpperArm_R, .25 * cl, 0, 0); } if (window.BHFM184.pending) window.BHFM184.end(); return r; };   // knees + arms tucked while down; v0.9.159: looser, flatter sprawl (was 1.05 / -1.5 / .5)
  var oSA65f = R3.prototype.stickAttach; R3.prototype.stickAttach = function () { var me = this, hold = [];
    if (FSTART.on && this.ftIdx) for (var j in this.ftIdx) { var k = this.pl[j] && this.pl[j].userData.sk; if (k && k.fsHeld) { k.sticks.forEach(function (o) { o.visible = true; }); hold.push(k); } }
    oSA65f.call(this); };
  // v0.9.57 HANDEDNESS: the rigged skater can be mirrored as a whole (wrap.scale.x = -1) -> a right-handed shooter (stick on the other side, every pose mirrored).
  // ?hand=L (default, Justin poses lefty) | R (all right) | mix (~40% right, fixed per player). Per-player flag B.TR[i].sh = 'L'|'R'. Cosmetic only (sim unchanged).
  var HAND = (location.search.match(/[?&]hand=(L|R|mix)/i) || [0, 'L'])[1].toUpperCase(); R3.HAND = HAND;
  B.TR.forEach(function (tr, i) { tr.sh = tr.k === 'G' ? 'L' : HAND === 'R' || (HAND === 'MIX' && hrnd(i + 3, 7) < .4) ? 'R' : 'L'; });
  R3.prototype.handStep = function () { if (HAND === 'L') return; for (var i = 0; i < this.pl.length; i++) { var p = this.pl[i], k = p && p.userData.sk; if (!k || !k.m || !B.TR[i] || B.TR[i].k === 'G') continue; var sx = Math.abs(k.m.scale.x) || 1; k.m.scale.x = B.TR[i].sh === 'R' ? -sx : sx; } };
  var oPegStep2 = R3.prototype.pegStep; R3.prototype.pegStep = function (st, dt) { oPegStep2.call(this, st, dt); this.handStep(); };
  root.Bubble3D = R3;
})(window);


/* ---- boards_v0975.js ---- */
/* v0.9.75: rink boards are half their previous height and half their thickness.
   Arena model (arena_classic.glb) and the procedural fallback are both resized.
   The inner face stays on the ice edge so playable area and sim walls (x 0..1, y .05..L-.05)
   still meet the visual inner face. Those walls have no height cap, so the puck cannot fly
   over the lower boards. Cabinet / table_top / glass are unchanged.
   Ads (placeholder "Your business here" and any future logos) are recentered on the shorter dashers
   and sized to the new board height so the text still reads. ?boards=0 disables. */
(function (root) {
  'use strict';
  if (/[?&]boards=0/.test(location.search)) return;
  var R3 = root.Bubble3D; if (!R3 || R3.__boards975) return; R3.__boards975 = 1;
  var proto = R3.prototype;
  var B = root.Bubble, L = B && B.L != null ? B.L : 2;
  // arena_classic.glb is modelled in metres, Y-up after glTF, ice at y=0. 1 game unit = 0.62 m.
  var UNIT = .62, INNER_X = .31, INNER_Z = .62, CORNER = .12 * UNIT;
  var BOARD_H = 0.06142416 / UNIT;          // ~0.099 game units before this shrink
  var NEW_H = BOARD_H * .5;                 // ~0.0495
  var AD_H = NEW_H * .88;                   // almost full dasher height, small pad
  var AD_Z = NEW_H * .5;
  var AD_W = .85;

  function shrinkXZ(x, z) {
    var ax = Math.abs(x), az = Math.abs(z);
    var sx = x < 0 ? -1 : 1, sz = z < 0 ? -1 : 1;
    var bx = INNER_X - CORNER, bz = INNER_Z - CORNER;
    var qx = ax - bx, qz = az - bz;
    var sdf, nx, nz;
    if (qx > 0 && qz > 0) {
      var len = Math.sqrt(qx * qx + qz * qz) || 1;
      sdf = len - CORNER;
      nx = sx * qx / len; nz = sz * qz / len;
    } else if (qx > qz) {
      sdf = qx - CORNER;
      nx = sx; nz = 0;
    } else {
      sdf = qz - CORNER;
      nx = 0; nz = sz;
    }
    if (!(sdf > 1e-8)) return [x, z];
    var d = sdf * .5;                       // half the outward thickness, inner face stays
    return [x - nx * d, z - nz * d];
  }

  function shrinkArenaBoards(A) {
    if (!A || A.userData.b975) return;
    A.userData.b975 = 1;
    A.traverse(function (o) {
      if (!o.isMesh || !/^boards/.test(o.name)) return;
      var g = o.geometry, pos = g && g.attributes && g.attributes.position; if (!pos) return;
      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        var xz = shrinkXZ(x, z);
        pos.setXYZ(i, xz[0], y * .5, xz[1]);
      }
      pos.needsUpdate = true;
      if (o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      o.geometry.computeBoundingBox();
      o.geometry.computeBoundingSphere();
    });
  }

  function rr(w, h, r, x, y) {
    var s = new THREE.Shape();
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  function ringGeo(pad, th, hgt) {
    var o = rr(L + 2 * (pad + th), 1 + 2 * (pad + th), .14 + pad + th, -pad - th, -pad - th);
    var hole = rr(L + 2 * pad, 1 + 2 * pad, .12 + pad, -pad, -pad); o.holes.push(hole);
    return new THREE.ExtrudeGeometry(o, { depth: hgt, bevelEnabled: false });
  }
  function shrinkProc(proc) {
    if (!proc || proc._b975) return;
    proc._b975 = 1;
    // proc[0] white dashers (was th .03 h .07), proc[1] yellow kickplate (was th .012 h .018)
    // inner hole (pad) unchanged so the inner face stays on the ice edge
    if (proc[0] && proc[0].geometry) {
      proc[0].geometry.dispose();
      proc[0].geometry = ringGeo(0, .015, .035);
      proc[0].position.y = .035;
      if (proc[0].userData.p0) proc[0].userData.p0.y = .035;
    }
    if (proc[1] && proc[1].geometry) {
      proc[1].geometry.dispose();
      proc[1].geometry = ringGeo(-.002, .006, .009);
      proc[1].position.y = .009;
      if (proc[1].userData.p0) proc[1].userData.p0.y = .009;
    }
  }

  var oLA = proto.loadArena;
  proto.loadArena = function (proc) {
    shrinkProc(proc);
    if (!oLA) return;
    oLA.call(this, proc);
    var self = this, n = 0;
    var t = setInterval(function () {
      n++;
      if (self.arena) { shrinkArenaBoards(self.arena); clearInterval(t); }
      else if (n > 200) clearInterval(t);
    }, 50);
  };

  var oAds = proto.buildAds;
  proto.buildAds = function () {
    if (oAds) oAds.call(this);
    var ads = this.ads; if (!ads) return;
    ads.forEach(function (m) {
      m.geometry.dispose();
      m.geometry = new THREE.PlaneGeometry(AD_W, AD_H);
      m.position.y = AD_Z;
    });
    // redraw the text canvas at an aspect that matches the shorter plane so the type stays readable
    var cv = document.createElement('canvas'); cv.width = 640; cv.height = 56;
    var x = cv.getContext('2d');
    x.fillStyle = '#0c1a2e'; x.fillRect(0, 0, 640, 56);
    x.fillStyle = '#e8ecf2';
    x.font = '600 32px system-ui,Segoe UI,Helvetica,Arial,sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('Your business here', 320, 30);
    var tx = new THREE.CanvasTexture(cv); tx.anisotropy = 4; tx.needsUpdate = true;
    if (ads[0] && ads[0].material) {
      if (ads[0].material.map) ads[0].material.map.dispose();
      ads[0].material.map = tx;
      ads[0].material.needsUpdate = true;
    }
  };
})(window);


/* ---- poses_rig014_v05.js ---- */
/* v0.9.80: Rig014 locomotion plus BodyCheckFront (16-frame clip) and TenseGlide stance.
   On a body check the full clip plays (frame 1 wound, frame 5 impact). From frame 5 the
   remaining 11 frames softly blend into the next loco state (glide / skate / faceoff).
   During those 11 blend frames the skater cannot reach or catch. Frame 16 is also a
   TenseGlide hold stance the locomotion can pick. Copy of v0.9.77 plus the check work.
/* v0.9.77: Rig014 locomotion (same bands as v0.9.76) plus a Root lock after every blend/crossfade
   (including the authored COG). Root stays at ice height (bind translation 0) with only yaw kept;
   pitch/roll are zeroed against the glTF bind (-90 X). Authored COG crouch is applied absolutely
   once from the blended poses, never added to the clip or re-added mid-crossfade.
   Stick is placed in Hand_R after the authored COG is applied. Shots/passes/one-timers still write swings via stkA.
   Speed is the peg's travel along its rod (|du/dt| * track length), not the 2D visual spring.
   Bands (rink units / s, hysteresis): hold < 0.16–0.24 (no stride, static IdleGlide or FaceoffTense crouch),
   SkateSlow 0.24–0.88 (medium glide), SkateFast >= 0.78–0.88 (quick dashes; AI cap ~0.94, held-peg cap 3.2).
   ~6-frame crossfades; playback rate scales within each band. ?r14=0 disables.
   ?loco=idleGlide|skateSlow|skateFast|faceoffTense|tenseGlide forces a state. ?locodbg=1 shows each skater's band. */
(function (root) {
  'use strict';
  if (/[?&]r14=0/.test(location.search)) return;
  var DIR = 'anim/poses_rig014_v01/';
  var FILES = { HP_idleGlide: 'HP_idleGlide_v01.json', HP_faceoffTense: 'HP_faceoffTense_v01.json', HP_skateSlow: 'HP_skateSlow_v01.json', HP_skateFast: 'HP_skateFast_v01.json', HP_tenseGlide: 'HP_tenseGlide_v01.json', HP_bodyCheckFront: 'HP_bodyCheckFront_v01.json' };
  var FPS = 24, XFADE = 6 / 24, FO_MIN = 3 / 24, FO_MAX = 10 / 24, FO_DEF = 6 / 24;
  var CHK = { impact: 4 / 24, end: 15 / 24, blend: 11 / 24, frames: 16 };   // frame 5 = 4/24, then 11 frames to 16
  var FO_NEAR = .03, FO_BLEND = .12;
  // Peg-along-rod speed bands (world units / s). AI dash cap ~0.94 (AISPD * (0.75+diff*0.35));
  // defending D ~0.75; AI carrier ~0.32; held-thumb cap 3.2. Widened so idle drift does not
  // stride, medium movement stays on SkateSlow, and a committed dash hits SkateFast.
  var LOCO = {
    holdOut: .16,   // drop out of a stride when slower than this
    slowIn:  .24,   // start the SkateSlow cycle above this
    fastOut: .78,   // drop from SkateFast below this
    fastIn:  .88,   // enter SkateFast above this (AI forward cap ~0.94 is Fast; defending D ~0.75 and carriers ~0.32 stay Slow)
    near:    .16,   // hold-crouch if this close to the puck
    vFastRef: 1.6,  // speed at which SkateFast rate reaches RATE_FAST[1]
    rateSlow: [.65, 1.15],
    rateFast: [.95, 2.0]
  };
  var FORCE = (location.search.match(/[?&]loco=(idleGlide|skateSlow|skateFast|faceoffTense|tenseGlide)/) || [])[1] || null;
  var LOCODBG = /[?&]locodbg=1/.test(location.search);
  var LEGS = /^(Thigh|Shin|Foot|Toe|IK_Thigh|IK_Shin|IKC_Foot|POLE_Leg|MCH_(Heel|Tip|Ball|FootIK|ToeIK))/;
  // only deform + COG + hand-IK helpers (same set as HP_glide). Control/IKC/POLE/AX bones would double-transform the body.
  var SKIP = /^(Root|AX_|IKC_|POLE_|IK_|MCH_(Ball|FootIK|Heel|Tip|ToeIK|Lead|IKT|HandTwist))/;
  var _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _e = new THREE.Euler();

  function boneMap(k) {
    var bb = (k.lb && k.lb.b) || k.r14b;
    if (!bb) { bb = {}; k.m.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); k.r14b = bb; if (k.lb) k.lb.b = bb; }
    return bb;
  }

  function slerpBones(bb, bones, w, legs) {
    if (!bones || !(w > 0)) return;
    for (var n in bones) {
      if (n === 'Root' || SKIP.test(n)) continue;
      var isLeg = LEGS.test(n);
      if (legs === 'body' && isLeg) continue;
      if (legs === 'legs' && !isLeg) continue;
      var b = bb[n], a = bones[n]; if (!b || !a) continue;
      if (n === 'COG') continue;   // applied after upright so the wrap/root stays flat
      b.quaternion.slerp(_q.set(a[0], a[1], a[2], a[3]), w);
      if (a.length > 4 && n !== 'Hips') b.position.lerp(_v.set(a[4], a[5], a[6]), w);
    }
  }

  function mixStick(k, stick, w) {
    if (!stick) return;
    w = w == null ? 1 : Math.max(0, Math.min(1, w)); if (!(w > 0)) return;
    var A = k.stkA;
    if (!A) {
      A = k.stkA = { a: w, b: {} };
      for (var n in stick) { var v = stick[n]; A.b[n] = { q: new THREE.Quaternion(v[0], v[1], v[2], v[3]), t: new THREE.Vector3(v[4], v[5], v[6]) }; }
    } else {
      for (var n2 in stick) {
        var v2 = stick[n2], c = A.b[n2]; if (!c) continue;
        c.q.slerp(_q.set(v2[0], v2[1], v2[2], v2[3]), w);
        c.t.lerp(_v.set(v2[4], v2[5], v2[6]), w);
      }
      A.a += (1 - A.a) * w;
    }
  }

  function cogOf(bones) {
    var a = bones && bones.COG; if (!a || a.length < 7) return null;
    return { q: [a[0], a[1], a[2], a[3]], t: [a[4], a[5], a[6]] };
  }

  function sampleCycle(clip, ph) {
    var per = clip.period || 12, frs = clip.frames, f = ((ph % 1) + 1) % 1 * per, i0 = Math.floor(f), t = f - i0, i1 = i0 + 1;
    if (i0 >= frs.length) i0 = frs.length - 1;
    if (i1 >= frs.length) i1 = 0;
    var a = frs[i0], b = frs[i1];
    if (t < 1e-4) return { bones: a.bones, stick: a.stick, cog: cogOf(a.bones) };
    var bones = {}, n, va, vb, qa, qb, s;
    var keys = {};
    for (n in a.bones) keys[n] = 1; for (n in b.bones) keys[n] = 1;
    for (n in keys) {
      va = a.bones[n] || b.bones[n]; vb = b.bones[n] || va;
      qa = _q.set(va[0], va[1], va[2], va[3]); qb = _q2.set(vb[0], vb[1], vb[2], vb[3]);
      if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w);
      qa.slerp(qb, t);
      s = [qa.x, qa.y, qa.z, qa.w];
      if (va.length > 4 || vb.length > 4) {
        var ax = va[4] || 0, ay = va[5] || 0, az = va[6] || 0, bx = vb[4] || 0, by = vb[5] || 0, bz = vb[6] || 0;
        s.push(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t);
      }
      bones[n] = s;
    }
    var stick = {}, sk = {};
    if (a.stick) for (n in a.stick) sk[n] = 1;
    if (b.stick) for (n in b.stick) sk[n] = 1;
    for (n in sk) {
      va = (a.stick && a.stick[n]) || (b.stick && b.stick[n]); vb = (b.stick && b.stick[n]) || va;
      qa = _q.set(va[0], va[1], va[2], va[3]); qb = _q2.set(vb[0], vb[1], vb[2], vb[3]);
      if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w);
      qa.slerp(qb, t);
      stick[n] = [qa.x, qa.y, qa.z, qa.w, va[4] + (vb[4] - va[4]) * t, va[5] + (vb[5] - va[5]) * t, va[6] + (vb[6] - va[6]) * t];
    }
    return { bones: bones, stick: stick, cog: cogOf(bones) };
  }

  function sampleClip(clip, frame) {
    var frs = clip.frames, n = frs.length;
    if (!n) return { bones: {}, stick: {}, cog: null };
    var f0 = (clip.frame0 != null) ? clip.frame0 : (frs[0].frame || 1);
    var x = frame - f0;
    if (x <= 0) return { bones: frs[0].bones, stick: frs[0].stick, cog: cogOf(frs[0].bones) };
    if (x >= n - 1) return { bones: frs[n - 1].bones, stick: frs[n - 1].stick, cog: cogOf(frs[n - 1].bones) };
    var i0 = Math.floor(x), t = x - i0, i1 = i0 + 1;
    var a = frs[i0], b = frs[i1], bones = {}, stick = {}, keys = {}, sk = {}, nme, va, vb, qa, qb, s;
    for (nme in a.bones) keys[nme] = 1; for (nme in b.bones) keys[nme] = 1;
    for (nme in keys) {
      va = a.bones[nme] || b.bones[nme]; vb = b.bones[nme] || va;
      qa = _q.set(va[0], va[1], va[2], va[3]); qb = _q2.set(vb[0], vb[1], vb[2], vb[3]);
      if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w);
      qa.slerp(qb, t);
      s = [qa.x, qa.y, qa.z, qa.w];
      if (va.length > 4 || vb.length > 4) {
        var ax = va[4] || 0, ay = va[5] || 0, az = va[6] || 0, bx = vb[4] || 0, by = vb[5] || 0, bz = vb[6] || 0;
        s.push(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t);
      }
      bones[nme] = s;
    }
    if (a.stick) for (nme in a.stick) sk[nme] = 1;
    if (b.stick) for (nme in b.stick) sk[nme] = 1;
    for (nme in sk) {
      va = (a.stick && a.stick[nme]) || (b.stick && b.stick[nme]); vb = (b.stick && b.stick[nme]) || va;
      qa = _q.set(va[0], va[1], va[2], va[3]); qb = _q2.set(vb[0], vb[1], vb[2], vb[3]);
      if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w);
      qa.slerp(qb, t);
      stick[nme] = [qa.x, qa.y, qa.z, qa.w, va[4] + (vb[4] - va[4]) * t, va[5] + (vb[5] - va[5]) * t, va[6] + (vb[6] - va[6]) * t];
    }
    return { bones: bones, stick: stick, cog: cogOf(bones) };
  }

  function stillOf(P, name) {
    var j = P[name]; if (!j) return null;
    return { bones: j.bones, stick: j.stick && j.stick.bones, cog: cogOf(j.bones) };
  }


  function trackLen(i) {
    var B = root.Bubble, tr = B && B.TR && B.TR[i];
    return (tr && tr.len) || 1;
  }

  // How fast the peg is travelling along its rod, in rink units / second.
  function pegSpeed(view, st, i, dt) {
    var len = trackLen(i);
    var sim = root.BHT && root.BHT.sim;
    var live = !!(sim && !view.rep);
    var raw = null;
    if (live) {
      // Held thumbs update u via mv and never write lu (lu stays 0); use mv then.
      if (sim.fg && sim.fg(i) && sim.mv) raw = Math.abs(sim.mv[i] || 0) * len;
      else if (sim.lu) raw = Math.abs(sim.lu[i] || 0) * len;
    }
    var u = (live && sim.u) ? sim.u[i] : (st && st.u ? st.u[i] : null);
    view.r14U = view.r14U || [];
    view.r14V = view.r14V || [];
    if (raw == null) {
      if (u != null && view.r14U[i] != null && dt > 1e-4) raw = Math.abs(u - view.r14U[i]) / dt * len;
      else raw = view.r14V[i] || 0;
    }
    if (u != null) view.r14U[i] = u;
    // sim.lu / sim.mv are already smoothed; use them as-is so dash peaks actually reach the cap.
    // Only EMA the snap-differentiated fallback (quantized u).
    if (live && raw != null && (sim.lu || sim.mv)) { view.r14V[i] = raw; return raw; }
    var old = view.r14V[i] || 0;
    var sm = old + (raw - old) * Math.min(1, (dt || .016) * 10);
    view.r14V[i] = sm;
    return sm;
  }

  function bandOf(name) {
    if (name === 'skateFast') return 'fast';
    if (name === 'skateSlow') return 'slow';
    return 'hold';
  }

  function pickBand(cur, v) {
    if (cur === 'fast') {
      if (v >= LOCO.fastOut) return 'fast';
      if (v >= LOCO.holdOut) return 'slow';
      return 'hold';
    }
    if (cur === 'slow') {
      if (v >= LOCO.fastIn) return 'fast';
      if (v >= LOCO.holdOut) return 'slow';
      return 'hold';
    }
    if (v >= LOCO.fastIn) return 'fast';
    if (v >= LOCO.slowIn) return 'slow';
    return 'hold';
  }

  function holdPose(view, st, i) {
    var B = root.Bubble; if (!B || !st || !st.p || !st.u) return 'idleGlide';
    var tr = B.TR[i], q = B.pos(tr, st.u[i]), puck = st.p;
    var d = Math.hypot(q[0] - puck[0], q[1] - puck[1]);
    var team = tr.t, gyOwn = team ? B.GY : B.L - B.GY;
    var ownHas = st.c >= 0 && B.TR[st.c] && B.TR[st.c].t === team;
    var inOwnEnd = Math.abs(puck[1] - gyOwn) < Math.abs(puck[1] - (B.L - gyOwn));
    if (d < LOCO.near || (!ownHas && inOwnEnd)) return 'faceoffTense';
    var after = view.r14ChkCool && view.r14ChkCool[i] > 0;
    if (after || (d < .42 && st.c < 0)) return 'tenseGlide';
    return 'idleGlide';
  }

  function rateInBand(band, v) {
    if (band === 'fast') {
      var t = (v - LOCO.fastOut) / Math.max(1e-4, LOCO.vFastRef - LOCO.fastOut);
      t = Math.max(0, Math.min(1, t));
      return LOCO.rateFast[0] + (LOCO.rateFast[1] - LOCO.rateFast[0]) * t;
    }
    if (band === 'slow') {
      var t2 = (v - LOCO.slowIn) / Math.max(1e-4, LOCO.fastIn - LOCO.slowIn);
      t2 = Math.max(0, Math.min(1, t2));
      return LOCO.rateSlow[0] + (LOCO.rateSlow[1] - LOCO.rateSlow[0]) * t2;
    }
    return 1;
  }


  // After every pose blend (including authored COG): Root at ice (bind loc 0) and only yaw.
  // Bind is the glTF -90 X rest — zeroing that X would flatten the whole skater.
  function pinRoot(k) {
    if (!k || k.gk) return;
    var bb = boneMap(k), r = bb && bb.Root; if (!r) return;
    if (!k.rootBind) k.rootBind = { p: new THREE.Vector3(0, 0, 0), q: new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2) };
    r.position.copy(k.rootBind.p);
    _q.copy(k.rootBind.q).invert().multiply(r.quaternion);
    if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
    _e.setFromQuaternion(_q, 'XYZ');
    _e.x = 0; _e.y = 0;
    r.quaternion.copy(k.rootBind.q).multiply(_q2.setFromEuler(_e));
    if (r.scale) r.scale.set(1, 1, 1);
  }

  // Authored COG only (never lerp from the live clip bone, never +=). Mid-crossfade is A↔B, once.
  function blendCog(cogA, cogB, tw) {
    if (cogA && cogB && tw > 0 && tw < 1) {
      _q.set(cogA.q[0], cogA.q[1], cogA.q[2], cogA.q[3]);
      _q2.set(cogB.q[0], cogB.q[1], cogB.q[2], cogB.q[3]);
      if (_q.dot(_q2) < 0) _q2.set(-_q2.x, -_q2.y, -_q2.z, -_q2.w);
      _q.slerp(_q2, tw);
      return { q: [_q.x, _q.y, _q.z, _q.w], t: [cogA.t[0] + (cogB.t[0] - cogA.t[0]) * tw, cogA.t[1] + (cogB.t[1] - cogA.t[1]) * tw, cogA.t[2] + (cogB.t[2] - cogA.t[2]) * tw] };
    }
    return (tw > .5 && cogB) ? cogB : cogA;
  }

  function hook(R3) {
    if (!R3 || R3.__r14) return; R3.__r14 = 1;
    var proto = R3.prototype;

    function loadOnto(view) {
      if (view._r14Ready) return;
      var pack = root.BH_R14 && root.BH_R14.pack;
      if (pack) { view.r14 = pack; view._r14Ready = 1; installPoses(view, pack); return; }
      if (view._r14Load) return;
      view._r14Load = 1;
      var names = Object.keys(FILES);
      Promise.all(names.map(function (n) {
        return fetch(DIR + FILES[n] + '?b=980').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
      })).then(function (arr) {
        var pack = {}; names.forEach(function (n, i) { if (arr[i]) pack[n] = arr[i]; });
        if (!pack.HP_idleGlide || !pack.HP_faceoffTense || !pack.HP_skateSlow || !pack.HP_skateFast) { console.warn('[r14] pose files missing', pack); return; }
        root.BH_R14 = root.BH_R14 || {}; root.BH_R14.pack = pack; root.BH_R14.CHK = CHK;
        view.r14 = pack; view._r14Ready = 1; installPoses(view, pack);
        console.log('[r14] locomotion poses on (IdleGlide / SkateSlow / SkateFast / FaceoffTense / TenseGlide / BodyCheckFront)');
      });
    }

    function installPoses(view, pack) {
      view.poses = view.poses || {};
      view.poseMeta = view.poseMeta || {};
      view.poseStick = view.poseStick || {};
      ['HP_idleGlide', 'HP_faceoffTense', 'HP_tenseGlide'].forEach(function (n) {
        var j = pack[n]; if (!j || !j.bones) return;
        view.poses[n] = j.bones; view.poseMeta[n] = j;
        if (j.stick && j.stick.bones) view.poseStick[n] = j.stick.bones;
      });
    }

    function slotDist(view, st, i) {
      if (!st || !root.Bubble || !view.pl[i]) return 0;
      var B = root.Bubble, u = st.u && st.u[i] != null ? st.u[i] : .5, q = B.pos(B.TR[i], u), p = view.pl[i].position;
      return Math.hypot(p.z - q[0], p.x - q[1]);
    }

    function pickState(view, st, i, v, L) {
      var force = (root.BH_R14 && root.BH_R14.force) || FORCE;
      if (force) return { name: force, fade: XFADE, tense: force === 'faceoffTense' ? 1 : 0, band: bandOf(force) };
      var foWait = st && st.pz > 0 && !st.pg;
      if (foWait) {
        var d = slotDist(view, st, i), tense = 0;
        // only settle into the faceoff crouch once the peg has slowed; otherwise keep striding in
        if (v < LOCO.slowIn && d <= FO_NEAR) tense = 1;
        else if (v < LOCO.slowIn && d < FO_BLEND) tense = Math.max(0, Math.min(1, 1 - (d - FO_NEAR) / (FO_BLEND - FO_NEAR)));
        else if (v < LOCO.holdOut && d < FO_BLEND * 1.4) tense = .5;
        if (tense > .01) {
          var fade = FO_DEF;
          if (v > .002) fade = Math.max(FO_MIN, Math.min(FO_MAX, d / v));
          return { name: tense >= .97 ? 'faceoffTense' : 'idleGlide', fade: fade, tense: tense, skate: 0, band: 'hold' };
        }
      }
      var Lc = L || (view.r14Loco && view.r14Loco[i]), cur = bandOf((Lc && (Lc.to || Lc.name)) || 'idleGlide');
      var band = pickBand(cur, v);
      var name = band === 'fast' ? 'skateFast' : band === 'slow' ? 'skateSlow' : holdPose(view, st, i);
      return { name: name, fade: XFADE, tense: 0, skate: band !== 'hold' ? 1 : 0, band: band };
    }

    var oGB = proto.glideBase;
    proto.glideBase = function (st) {
      loadOnto(this);
      if (!this._r14Ready) return oGB.call(this, st);
      var pack = this.r14, dt = this.lastDt || this._dt || .016, rd = this.rep && root.BH_RSPD ? root.BH_RSPD : 1;
      this.r14Loco = this.r14Loco || [];
      this.r14Cog = this.r14Cog || [];
      for (var i = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), i < 12; i++) {
        var p = this.pl[i], k = p && p.userData.sk;
        if (!k || k.gk || k.pegged || !k.av) continue;
        if (this.ftIdx && this.ftIdx[i] != null) continue;
        if (st && ((st.kd && st.kd[i] > 0) || (st.dn && st.dn[i] > 0))) continue; if (k.fightMute184 && window.BHFM184.gate(k, 'locomotion')) continue;
        var v = pegSpeed(this, st, i, dt * rd);
        // rising-edge body check (C/B/K) starts the 16-frame clip
        var fx = st && st.fx;
        if (fx && fx[0] !== this.r14ChkN) {
          if (this.r14ChkN != null && 'CBK'.indexOf(fx[1]) >= 0 && fx[2] >= 0) {
            this.r14Chk = this.r14Chk || [];
            this.r14Chk[fx[2]] = { t: 0, n: fx[0] };
          }
          this.r14ChkN = fx[0];
        }
        this.r14ChkCool = this.r14ChkCool || [];
        if (this.r14ChkCool[i] > 0) this.r14ChkCool[i] = Math.max(0, this.r14ChkCool[i] - dt * rd);
        var want = pickState(this, st, i, v, this.r14Loco[i]);
        var L = this.r14Loco[i] || (this.r14Loco[i] = { name: want.name, w: 1, ph: (FORCE === 'skateFast' || FORCE === 'skateSlow') ? .5 : Math.random(), from: null, to: want.name, fade: XFADE, tense: 0, band: want.band, v: v });
        if (want.name !== L.to) { L.from = L.name; L.to = want.name; L.w = 0; L.fade = want.fade || XFADE; }
        L.fade = want.fade || L.fade || XFADE;
        L.w = Math.min(1, L.w + (dt * rd) / Math.max(.06, L.fade));
        if (L.w >= 1) { L.name = L.to; L.from = null; }
        L.tense = want.tense || 0;
        L.band = want.band || bandOf(L.to);
        L.v = v;
        if (L.band === 'slow' || L.band === 'fast' || /^skate/.test(L.to) || /^skate/.test(L.name)) {
          var tgt = /^skate/.test(L.to) ? L.to : L.name;
          var clip = tgt === 'skateFast' ? pack.HP_skateFast : pack.HP_skateSlow;
          var rate = rateInBand(L.band === 'hold' ? bandOf(tgt) : L.band, v);
          if (((root.BH_R14 && root.BH_R14.force) || FORCE) === 'skateFast' || ((root.BH_R14 && root.BH_R14.force) || FORCE) === 'skateSlow') rate = 1;
          L.rate = rate;
          L.ph = (L.ph + dt * rd * rate * FPS / ((clip && clip.period) || (tgt === 'skateFast' ? 12 : 18))) % 1;
        } else {
          L.rate = 0;
        }
        var A, B, tw = L.w;
        function poseOf(name) {
          if (name === 'skateFast') return sampleCycle(pack.HP_skateFast, L.ph);
          if (name === 'skateSlow') return sampleCycle(pack.HP_skateSlow, L.ph);
          if (name === 'faceoffTense') return stillOf(pack, 'HP_faceoffTense');
          if (name === 'tenseGlide') return stillOf(pack, 'HP_tenseGlide') || stillOf(pack, 'HP_idleGlide');
          return stillOf(pack, 'HP_idleGlide');
        }
        var Ck = this.r14Chk && this.r14Chk[i], chkClip = pack.HP_bodyCheckFront;
        if (Ck && chkClip && chkClip.frames) {
          Ck.t += dt * rd;
          var fr = 1 + Ck.t * FPS;
          var chkPose = sampleClip(chkClip, fr);
          if (Ck.t <= CHK.impact) { A = chkPose; B = null; tw = 1; }
          else if (Ck.t < CHK.end) {
            var u = (Ck.t - CHK.impact) / CHK.blend;
            u = u * u * (3 - 2 * u);
            A = chkPose; B = poseOf(want.name); tw = u;
          } else {
            this.r14Chk[i] = null; this.r14ChkCool[i] = 1.2;
            if (want.name === 'idleGlide') want.name = 'tenseGlide';
            L.name = want.name; L.to = want.name; L.from = null; L.w = 1;
            A = poseOf(L.name); B = null; tw = 1;
          }
          L.chk = 1;
        } else {
        if (L.from && tw < 1) { A = poseOf(L.from); B = poseOf(L.to); }
        else { A = poseOf(L.name); B = null; tw = 1; }
        L.chk = 0;
        }
        if (L.tense > 0 && L.to !== 'faceoffTense' && L.name !== 'faceoffTense') {
          B = stillOf(pack, 'HP_faceoffTense'); tw = L.tense; A = A || poseOf('idleGlide');
        }
        var bb = boneMap(k);
        if (A) { slerpBones(bb, A.bones, 1, 'body'); mixStick(k, A.stick, 1); }
        if (B && tw > 0) { slerpBones(bb, B.bones, tw, 'body'); mixStick(k, B.stick, tw); }
        var cogA = A && A.cog, cogB = B && B.cog, cog = blendCog(cogA, cogB, tw);
        this.r14Cog[i] = cog;
        k.r14Pose = { A: A, B: B, tw: tw, name: L.to, lower: 1, band: L.band, v: v, rate: L.rate || 0 };
        // authored COG absolutely once from A↔B (not added to the clip, not stacked mid-crossfade)
        applyCog(k, cog);
        pinRoot(k);
      } if (window.BHFM184.pending) window.BHFM184.end();
    };

    var oLP = proto.legPose;
    proto.legPose = function (st, dt) {
      if (this._r14Ready) {
        for (var i = 0; i < 12; i++) {
          var k0 = this.pl[i] && this.pl[i].userData.sk;
          if (k0 && k0.r14Pose && !k0.gk && !(k0.fightMute184 >= 1)) {
            k0.fm = k0.fm || {}; k0.fm.lower = 1; k0.fm.at = this.clock || 0;
            if (k0.lb) k0.lb.W = 0;
          }
        }
      }
      if (oLP) oLP.call(this, st, dt);
      if (!this._r14Ready) return;
      for (var i = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), i < 12; i++) {
        var k = this.pl[i] && this.pl[i].userData.sk, P = k && k.r14Pose; if (!P || !P.A) continue;
        if (k.pegged || k.gk) continue;
        if (this.ftIdx && this.ftIdx[i] != null) continue;
        if (st && ((st.kd && st.kd[i] > 0) || (st.dn && st.dn[i] > 0))) continue; if (k.fightMute184 && window.BHFM184.gate(k, 'locomotionLegs')) continue;
        var bb = boneMap(k);
        slerpBones(bb, P.A.bones, 1, 'legs');
        if (P.B && P.tw > 0) slerpBones(bb, P.B.bones, P.tw, 'legs');
        // re-apply Hips after the procedural layer (it may have leaned them)
        if (P.A.bones && P.A.bones.Hips) {
          var h = P.A.bones.Hips, hb = bb.Hips;
          if (hb) { hb.quaternion.set(h[0], h[1], h[2], h[3]); }
          if (P.B && P.tw > 0 && P.B.bones.Hips && hb) hb.quaternion.slerp(_q.set(P.B.bones.Hips[0], P.B.bones.Hips[1], P.B.bones.Hips[2], P.B.bones.Hips[3]), P.tw);
        }
        applyCog(k, this.r14Cog && this.r14Cog[i]);
        pinRoot(k);
        if (k.fm) { k.fm.lower = 1; k.fm.at = this.clock || 0; }
      } if (window.BHFM184.pending) window.BHFM184.end();
    };

    var oUp = proto.upright;
    proto.upright = function () {
      if (!oUp) return;
      if (!this._r14Ready) return oUp.call(this);
      var saved = [];
      for (var i = 0; i < (this.pl || []).length; i++) {
        var k = this.pl[i] && this.pl[i].userData.sk;
        if (k && k.r14Pose && k.m) { saved.push([k, k.m]); k.m = { parent: null }; }
      }
      try { oUp.call(this); } finally { saved.forEach(function (s) { s[0].m = s[1]; }); }
    };

    function applyCog(k, cog) {
      if (!k || !cog) return;
      var bb = boneMap(k), cogB = bb.COG; if (!cogB) return;
      // Absolute overwrite of the clip COG (never +=). Mid-crossfade already blended A↔B into `cog`;
      // calling this again later in the frame just restores the same pose (idempotent, not a second crouch).
      if (cog.q) cogB.quaternion.set(cog.q[0], cog.q[1], cog.q[2], cog.q[3]);
      cogB.position.set(cog.t[0], cog.t[1], cog.t[2]);
      if (k.m && k.m.updateMatrixWorld) k.m.updateMatrixWorld(true);
      else cogB.updateMatrixWorld(true);
    }

    var oSA = proto.stickAttach;
    proto.stickAttach = function () {
      // same authored COG (overwrite) then Root lock, then attach / GROUND, then lock again so GROUND cannot tilt or sink Root
      if (this._r14Ready) {
        for (var i = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), i < (this.pl || []).length; i++) {
          var k = this.pl[i] && this.pl[i].userData.sk, cog = this.r14Cog && this.r14Cog[i];
          if (!k || k.gk) continue; if (k.fightMute184 && window.BHFM184.gate(k, 'cog')) continue;
          if (cog) applyCog(k, cog);
          pinRoot(k);
        } if (window.BHFM184.pending) window.BHFM184.end();
      }
      if (oSA) oSA.call(this);
      if (this._r14Ready) {
        for (var j = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), j < (this.pl || []).length; j++) {
          var k2 = this.pl[j] && this.pl[j].userData.sk;
          if (!k2 || k2.gk || !k2.r14Pose) continue; if (k2.fightMute184 && window.BHFM184.gate(k2, 'root')) continue;
          pinRoot(k2);
          if (k2.m && k2.m.position.y < 0) k2.m.position.y = 0;
          if (k2.m && k2.m.updateMatrixWorld) k2.m.updateMatrixWorld(true);
        } if (window.BHFM184.pending) window.BHFM184.end();
      }
    };

    var oAP = proto.avPose;
    proto.avPose = function (st, dt, chk) {
      this.lastDt = dt;
      if (this._r14Ready) {
        var fo = st && st.pz > 0 ? 1 : 0;
        for (var i = 0; i < 12; i++) { var k = this.pl[i] && this.pl[i].userData.sk; if (k && k.av) k.fo = fo; }
      }
      if (oAP) oAP.call(this, st, dt, chk);
    };

    function drawLocoDbg(view, st) {
      if (!LOCODBG) return;
      var host = view.d || document.body;
      var d = view._r14Dbg;
      if (!d) {
        d = view._r14Dbg = document.createElement('div');
        d.id = 'r14dbg';
        d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;font:700 12px/1.15 ui-monospace,SFMono-Regular,Menlo,monospace;text-shadow:0 1px 2px #000,0 0 4px #000';
        host.appendChild(d);
      }
      var cam = view.persp || view.cam, gl = view.gl && view.gl.domElement;
      if (!cam || !gl) return;
      var W = gl.clientWidth, H = gl.clientHeight, html = '';
      html += '<div style="position:absolute;left:10px;top:10px;padding:6px 8px;background:rgba(0,0,0,.55);color:#fff;border-radius:6px;font-size:11px">';
      html += 'loco v0.9.80  peg |du|·len<br>HOLD &lt;' + LOCO.holdOut + '–' + LOCO.slowIn + ' (Idle / TenseGlide / Faceoff)<br>SLOW ' + LOCO.slowIn + '–' + LOCO.fastIn + '<br>FAST ≥' + LOCO.fastOut + '–' + LOCO.fastIn + '</div>';
      var _p = new THREE.Vector3();
      for (var i = 0; i < (view.pl || []).length; i++) {
        var p = view.pl[i], k = p && p.userData.sk, L = view.r14Loco && view.r14Loco[i];
        if (!p || !k || k.gk) continue;
        var band = (L && L.band) || (k.r14Pose && k.r14Pose.band) || 'hold';
        var name = (L && (L.to || L.name)) || 'idleGlide';
        var vv = (L && L.v) || 0, rate = (L && L.rate) || 0;
        var col = band === 'fast' ? '#ff6b4a' : band === 'slow' ? '#ffd24a' : '#7dff9a';
        _p.set(p.position.x, p.position.y + .11, p.position.z);
        _p.project(cam);
        if (_p.z < -1 || _p.z > 1) continue;
        var x = (_p.x * .5 + .5) * W, y = (-_p.y * .5 + .5) * H;
        var lab = band.toUpperCase() + ' ' + vv.toFixed(2) + (rate ? ' ×' + rate.toFixed(2) : '') + '<br>' + name;
        html += '<div style="position:absolute;left:' + x.toFixed(0) + 'px;top:' + y.toFixed(0) + 'px;transform:translate(-50%,-120%);color:' + col + ';text-align:center;white-space:nowrap">' + lab + '</div>';
      }
      d.innerHTML = html;
    }

    var oRen = proto.render;
    proto.render = function (st, dt, opt) {
      this.lastDt = dt; this._dt = dt; loadOnto(this);
      var r = oRen.call(this, st, dt, opt);
      if (LOCODBG) drawLocoDbg(this, st);
      return r;
    };
  }

  hook(root.Bubble3D);
  root.BH_R14 = root.BH_R14 || {};
  root.BH_R14.force = FORCE;
  root.BH_R14.hook = hook;
  root.BH_R14.loco = LOCO;
  root.BH_R14.dbg = LOCODBG;
  root.BH_R14.pinRoot = pinRoot;
  root.BH_R14.CHK = CHK;
})(window);


/* ---- goalie_v0994.js ---- */
/* v0.9.94: copy of goalie_v0977.js with the collider name fix (stick collider looked for GK_Stk_Blade; the node is GK_StkBlade). */
/* v0.9.77: pose-blend-driven goalie library. Register a named slot and blend to it over a
   per-transition frame count. Existing Ready/pad/launch/smother poses fill those slots;
   glove / kick / slash / shove slots use procedural placeholders until Justin's hand-posed
   files arrive. Pads, stick and body colliders follow the current pose. Glove capture uses
   a proximity radius around the catcher (Hand_L). The goalie stick visual is left unchanged. */
(function (root) {
  'use strict';
  var FPS = 30, GLOVE_R = .05, FIX = !/[?&]goalieposes=0/.test(location.search);   // v0.9.94: collider names match the gear glb (GK_StkBlade, GK_PadL/R); ?goalieposes=0 = old lookup
  var _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

  // Slot names Justin can drop posed JSON onto (register or a file named <slot>_v01.json).
  var SLOTS = {
    G_stance:     { frames: 6, alias: 'G_ready',    kind: 'stance' },
    G_ready:      { frames: 6, kind: 'stance' },
    G_neutral:    { frames: 8, kind: 'stance' },
    G_padL:       { frames: 4, kind: 'pad' },
    G_padR:       { frames: 4, kind: 'pad' },
    G_lowblock:   { frames: 4, kind: 'block' },
    G_launchL:    { frames: 3, kind: 'launch' },
    G_launchR:    { frames: 3, kind: 'launch' },
    G_smother:    { frames: 6, kind: 'smother' },
    G_gloveHighL: { frames: 4, kind: 'glove', side: 'L', height: 'high' },
    G_gloveHighR: { frames: 4, kind: 'glove', side: 'R', height: 'high' },
    G_gloveMidL:  { frames: 4, kind: 'glove', side: 'L', height: 'mid' },
    G_gloveMidR:  { frames: 4, kind: 'glove', side: 'R', height: 'mid' },
    G_gloveLowL:  { frames: 4, kind: 'glove', side: 'L', height: 'low' },
    G_gloveLowR:  { frames: 4, kind: 'glove', side: 'R', height: 'low' },
    G_kickL:      { frames: 5, kind: 'kick', side: 'L' },
    G_kickR:      { frames: 5, kind: 'kick', side: 'R' },
    G_slashL:     { frames: 4, kind: 'slash', side: 'L' },
    G_slashR:     { frames: 4, kind: 'slash', side: 'R' },
    G_shoveL:     { frames: 4, kind: 'shove', side: 'L' },
    G_shoveR:     { frames: 4, kind: 'shove', side: 'R' }
  };

  var poses = {};   // name -> { Name: [qx,qy,qz,qw(,px,py,pz)] }
  var srcOf = {};   // name -> 'authored' | 'placeholder' | 'alias'

  function clonePose(src) {
    var out = {}, n, a;
    if (!src) return out;
    for (n in src) { a = src[n]; out[n] = a.slice(); }
    return out;
  }

  function rotBone(pose, name, ax, ay, az, ang) {
    var a = pose[name]; if (!a) return;
    _q.set(a[0], a[1], a[2], a[3]);
    _q2.setFromAxisAngle(_v.set(ax, ay, az), ang);
    _q.premultiply(_q2);
    a[0] = _q.x; a[1] = _q.y; a[2] = _q.z; a[3] = _q.w;
  }

  function placeholder(kind, side, height, base) {
    var P = clonePose(base); if (!P || !Object.keys(P).length) return P;
    var sgn = side === 'R' ? -1 : 1;
    if (kind === 'glove') {
      var lift = height === 'high' ? .9 : height === 'low' ? .15 : .5;
      var out = height === 'low' ? .35 : .55;
      rotBone(P, 'Shoulder_L', 1, 0, 0, -lift * .7);
      rotBone(P, 'Arm_L', 0, 0, 1, sgn * out);
      rotBone(P, 'ForeArm_L', 0, 1, 0, -lift * .4);
      rotBone(P, 'Hand_L', 0, 0, 1, sgn * .25);
      if (side === 'R') {
        rotBone(P, 'Shoulder_R', 1, 0, 0, -lift * .35);
        rotBone(P, 'Spine1', 0, 1, 0, -sgn * .15);
      } else {
        rotBone(P, 'Spine1', 0, 1, 0, sgn * .2);
      }
    } else if (kind === 'kick') {
      rotBone(P, side === 'R' ? 'Thigh_R' : 'Thigh_L', 1, 0, 0, -.85);
      rotBone(P, side === 'R' ? 'Shin_R' : 'Shin_L', 1, 0, 0, .35);
      rotBone(P, 'Hips', 0, 0, 1, sgn * .12);
    } else if (kind === 'slash') {
      // Body/arm pose only — do not retarget or hide the goalie stick mesh.
      rotBone(P, 'Shoulder_R', 0, 0, 1, sgn * .4);
      rotBone(P, 'Arm_R', 0, 1, 0, sgn * .55);
      rotBone(P, 'Spine1', 0, 1, 0, -sgn * .2);
    } else if (kind === 'shove') {
      rotBone(P, 'Spine1', 0, 1, 0, -sgn * .28);
      rotBone(P, 'Shoulder_L', 0, 0, 1, sgn * .2);
      rotBone(P, 'Shoulder_R', 0, 0, 1, -sgn * .2);
      rotBone(P, 'Hips', 0, 0, 1, sgn * .1);
    }
    return P;
  }

  function register(name, pose, opt) {
    opt = opt || {};
    if (!SLOTS[name]) SLOTS[name] = { frames: opt.frames || 6, kind: opt.kind || 'custom' };
    if (opt.frames) SLOTS[name].frames = opt.frames;
    poses[name] = pose;
    srcOf[name] = opt.source || 'authored';
    return name;
  }

  function ensureLib(view) {
    var L = (view && view.poses) || {}, n, sl, base, aliased;
    base = L.G_ready || poses.G_ready || L.G_neutral;
    for (n in SLOTS) {
      sl = SLOTS[n];
      if (poses[n] && srcOf[n] === 'authored') continue;
      if (L[n]) { register(n, L[n], { source: 'authored', frames: sl.frames, kind: sl.kind }); continue; }
      aliased = sl.alias && (L[sl.alias] || poses[sl.alias]);
      if (aliased) { register(n, aliased, { source: 'alias', frames: sl.frames, kind: sl.kind }); continue; }
      if (base && (sl.kind === 'glove' || sl.kind === 'kick' || sl.kind === 'slash' || sl.kind === 'shove')) {
        register(n, placeholder(sl.kind, sl.side, sl.height, base), { source: 'placeholder', frames: sl.frames, kind: sl.kind });
      }
    }
    return poses;
  }

  function applyBlend(bb, from, to, w) {
    if (!to || !bb) return;
    var n, b, a, f;
    w = Math.max(0, Math.min(1, w));
    for (n in to) {
      b = bb[n]; if (!b) continue;
      a = to[n]; f = (from && from[n]) || a;
      _q.set(f[0], f[1], f[2], f[3]);
      _q2.set(a[0], a[1], a[2], a[3]);
      if (_q.dot(_q2) < 0) _q2.set(-_q2.x, -_q2.y, -_q2.z, -_q2.w);
      b.quaternion.copy(_q).slerp(_q2, w);
      if (a.length > 4) {
        var fx = f[4] || 0, fy = f[5] || 0, fz = f[6] || 0;
        b.position.set(fx + (a[4] - fx) * w, fy + (a[5] - fy) * w, fz + (a[6] - fz) * w);
      }
    }
  }

  function blendTo(k, name, frames) {
    if (!k || !k.gk) return;
    var sl = SLOTS[name] || { frames: 6 };
    var g = k.gk;
    g.bhFrom = {};
    if (g.out) { for (var n in g.out) g.bhFrom[n] = g.out[n].slice(); }
    g.bhSlot = name;
    g.bhT = 0;
    g.bhDur = Math.max(1, frames != null ? frames : sl.frames) / FPS;
  }

  function boneOf(k, names) {
    var bb = (k.gk && k.gk.b) || {};
    for (var i = 0; i < names.length; i++) if (bb[names[i]]) return bb[names[i]];
    return null;
  }

  function worldRink(view, obj) {
    if (!obj || !view || !view.G) return null;
    obj.getWorldPosition(_v);
    view.G.worldToLocal(_v2.copy(_v));
    // L3(x, y, h) = (y, h, x)  =>  rink x = local.z, rink y = local.x, h = local.y
    return [_v2.z, _v2.x, _v2.y];
  }

  function gloveRink(i) {
    var view = root.BH_GK || (root.BHT && root.BHT.R3);
    if (!view || !view.pl || !view.pl[i]) return null;
    var k = view.pl[i].userData.sk; if (!k || !k.gk) return null;
    var b = boneOf(k, ['GK_Catcher', 'GK_Catch', 'Catcher', 'Glove', 'Hand_L']);
    return b ? worldRink(view, b) : null;
  }

  function colliders(i) {
    var view = root.BH_GK || (root.BHT && root.BHT.R3);
    if (!view || !view.pl || !view.pl[i]) return null;
    var k = view.pl[i].userData.sk; if (!k || !k.gk) return null;
    function sph(names, r) {
      var b = boneOf(k, names), q = b && worldRink(view, b);
      return q ? [q[0], q[1], q[2], r] : null;
    }
    return {
      glove: sph(['GK_Catcher', 'GK_Catch', 'Catcher', 'Glove', 'Hand_L'], GLOVE_R),
      padL: sph(FIX ? ['GK_PadL', 'GK_Pad_L', 'Pad_L', 'Shin_L'] : ['GK_Pad_L', 'Pad_L', 'Shin_L'], .03),
      padR: sph(FIX ? ['GK_PadR', 'GK_Pad_R', 'Pad_R', 'Shin_R'] : ['GK_Pad_R', 'Pad_R', 'Shin_R'], .03),
      // collision only — does not move or restyle the stick mesh
      stick: sph(FIX ? ['GK_StkBlade', 'GK_Stk_Blade', 'STK_Blade', 'Blade'] : ['GK_Stk_Blade', 'STK_Blade', 'Blade'], .018),
      body: sph(['Spine1', 'Hips', 'COG'], .04)
    };
  }

  function hook(R3) {
    if (!R3 || R3.__gk977) return; R3.__gk977 = 1;
    var proto = R3.prototype;
    var oGk = proto.gkPose;
    proto.gkPose = function (st, dt) {
      ensureLib(this);
      if (oGk) oGk.call(this, st, dt);
      var rd = (dt || 0) * (this.rep && root.BH_RSPD ? root.BH_RSPD : 1);
      for (var i = 0; i < 12; i++) {
        var k = this.pl && this.pl[i] && this.pl[i].userData.sk;
        if (!k || !k.gk || k.pegged) continue;
        var g = k.gk, want = null, fr;
        // optional test/override: BH_GKSLOT = 'G_gloveHighL' (or [name, frames])
        var ov = root.BH_GKSLOT;
        if (ov) want = Array.isArray(ov) ? ov[0] : ov, fr = Array.isArray(ov) ? ov[1] : null;
        if (want && want !== g.bhSlot) blendTo(k, want, fr);
        if (g.bhSlot && poses[g.bhSlot]) {
          g.bhT = (g.bhT || 0) + rd;
          var a = Math.min(1, g.bhT / (g.bhDur || .05));
          var ez = a * a * (3 - 2 * a);
          applyBlend(g.b, g.bhFrom, poses[g.bhSlot], ez);
          // keep g.out in sync so the next authored GM2 fade starts from this pose
          var P = poses[g.bhSlot], n, o;
          for (n in P) {
            var b = g.b[n]; if (!b) continue;
            o = g.out[n] || (g.out[n] = []);
            o[0] = b.quaternion.x; o[1] = b.quaternion.y; o[2] = b.quaternion.z; o[3] = b.quaternion.w;
            if (P[n].length > 4) { o[4] = b.position.x; o[5] = b.position.y; o[6] = b.position.z; }
          }
          g.lab = g.bhSlot;
        }
        if (k.mm && k.mm.updateMatrixWorld) k.mm.updateMatrixWorld(true);
      }
      this._gkCol = this._gkCol || [];
      for (var j = 0; j < 12; j++) this._gkCol[j] = colliders(j);
    };

    // Keep the visual puck at PR0 even though sim collision uses 88% of that.
    var oPlace = proto.place;
    proto.place = function (st) {
      var r = oPlace ? oPlace.call(this, st) : undefined;
      var B = root.Bubble, pk = this.puck;
      var visR = B && (B.PR0 || B.PR_VIS || (B.GEO && B.GEO.PR0) || .0176);
      var colR = B && (B.PR || (B.GEO && B.GEO.PR) || visR);
      if (pk && visR && colR) {
        var vis = visR / colR, h = (st && st.z) || 0, gs = 1 + h * 7;
        pk.scale.set(gs * vis, 1, gs * vis);
        if (this.pshad) this.pshad.scale.setScalar((1 + h * 2.5) * vis);
      }
      return r;
    };
  }

  hook(root.Bubble3D);
  root.BH_GOALIE = {
    slots: SLOTS,
    poses: poses,
    src: srcOf,
    register: register,
    blendTo: function (view, i, name, frames) {
      var k = view && view.pl && view.pl[i] && view.pl[i].userData.sk;
      ensureLib(view);
      blendTo(k, name, frames);
    },
    gloveRadius: GLOVE_R,
    gloveRink: gloveRink,
    colliders: colliders,
    hook: hook,
    names: function () { return Object.keys(SLOTS); }
  };
})(window);


/* ---- v0978.js ---- */
/* v0.9.78: remaining punch-list polish (keep it light).
   - Loose-puck gravity ramps in over 0–2 s after last touch (GRAV.ramp).
   - Head look: 5% (neck) / 15% (head) springs, 5% bleed into the upper spine. Goalies + skaters.
   - Stick blade ice clamp (rigid Hand_R attach stays; blade is lifted onto the ice when not shooting).
   - First pass of a 3D metal serve-slot box at centre ice (the painted slot remains).
   - First pass of team-tint on the glass dome (home/away colours at each end).
   ?gravramp=0, ?look=0, ?iceclamp=0, ?slotbox=0, ?teamglass=0 disable each. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D;
  if (!B || !R3) return;
  var qoff = function (n) { return new RegExp('[?&]' + n + '=0(?:&|$)').test(location.search); };
  var COLS = [0xff5a6e, 0x3aa8ff];
  var L = B.L || 2;
  var _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
  var _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _s = new THREE.Vector3();

  // ---- 8. loose-puck 0–2 s gravity ramp ----
  if (!qoff('gravramp') && B.GRAV) {
    var G = B.GRAV;
    if (G.ramp == null) G.ramp = 2;
    if (G.baseScale == null) G.baseScale = G.scale;
    var oStep = B.Sim.prototype.step;
    B.Sim.prototype.step = function (dt) {
      var t = this.lt || 0, k = 0;
      if (this.c < 0 && !this.pg && !this.air && !(this.z > .016) && !this.launch) {
        k = Math.min(1, t / Math.max(.001, G.ramp));
        k = k * k * (3 - 2 * k);
      }
      G.scale = G.baseScale * k;
      return oStep.call(this, dt);
    };
  }

  function hook(R) {
    if (!R || R.__v0978) return; R.__v0978 = 1;
    var proto = R.prototype;

    // ---- 11. head look 5% / 15% spring + 5% bleed ----
    if (!qoff('look')) {
      var LOOK = { on: 1, slow: 0.05, fast: 0.15, bleed: 0.05, cone: 40 * Math.PI / 180, skaterCone: 28 * Math.PI / 180 };
      R.LOOK = LOOK;
      function spring(prev, tgt, pct, dt) {
        var k = -Math.log(1 - pct) * 60;          // pct per frame at 60 fps, frame-rate independent
        var e = 1 - Math.exp(-(dt || 0) * k);
        return prev + (tgt - prev) * e;
      }
      function lookAtPuck(k, neck, head, spine, rd, cone) {
        if (!neck || !head || !k.mm && !k.m) return;
        var rootM = k.mm || k.m, puck = this.puck; if (!puck) return;
        rootM.updateMatrixWorld(true);
        puck.getWorldPosition(_v); rootM.worldToLocal(_v);
        head.getWorldPosition(_v2); rootM.worldToLocal(_v2); _v.sub(_v2);
        var yw = Math.atan2(_v.x, _v.z), pt = Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), mg = Math.hypot(yw, pt);
        if (mg > cone) { yw *= cone / mg; pt *= cone / mg; }
        var L = k.look || (k.look = { n: [0, 0], h: [0, 0] });
        L.n[0] = spring(L.n[0], yw, LOOK.slow, rd); L.n[1] = spring(L.n[1], pt, LOOK.slow, rd);
        L.h[0] = spring(L.h[0], yw, LOOK.fast, rd); L.h[1] = spring(L.h[1], pt, LOOK.fast, rd);
        function apply(b, yaw, pit) {
          if (!b || !b.parent) return;
          b.parent.updateMatrixWorld(true);
          _m.copy(rootM.matrixWorld).invert().multiply(b.parent.matrixWorld);
          _q2.setFromRotationMatrix(_m);
          _q.setFromAxisAngle(_v2.set(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromAxisAngle(_v.set(-1, 0, 0), pit));
          var pinv = _q2.clone().invert();
          b.quaternion.premultiply(pinv.multiply(_q).multiply(_q2));
          b.updateMatrixWorld(true);
        }
        apply(neck, L.n[0], L.n[1]);
        apply(head, L.h[0] - L.n[0], L.h[1] - L.n[1]);   // head is the leftover of the faster spring
        if (spine) {
          var by = (L.n[0] + L.h[0]) * .5 * LOOK.bleed, bp = (L.n[1] + L.h[1]) * .5 * LOOK.bleed;
          spine.rotateY(by); spine.rotateX(-bp);
        }
        if (k.gk) k.gk.look = [L.h[0], L.h[1]];
      }
      var oGk = proto.gkLook;
      proto.gkLook = function (k, g, rd) {
        if (!g || !g.b) { if (oGk) return oGk.call(this, k, g, rd); return; }
        var hb = g.b.Head, nb = g.b.Neck, sp = g.b.Spine1 || g.b.Spine || g.b.Chest;
        if (!hb || !nb) { if (oGk) return oGk.call(this, k, g, rd); return; }
        // use the new springs instead of GLOOK.k
        k.mm = k.mm || k.m;
        lookAtPuck.call(this, k, nb, hb, sp, rd, LOOK.cone);
      };
      proto._lookAtPuck = lookAtPuck;
      proto._LOOK = LOOK;
    }

    // ---- 4. stick blade ice clamp (after attach, not during a swing/shot) ----
    if (!qoff('iceclamp')) {
      var oSA = proto.stickAttach;
      proto.stickAttach = function () {
        if (oSA) oSA.call(this);
        var st = (root.BHT && root.BHT.sim && root.BHT.sim.snap && root.BHT.sim.snap()) || this._lastSt;
        for (var i = 0; i < (this.pl || []).length; i++) {
          var k = this.pl[i] && this.pl[i].userData.sk;
          if (!k || k.gk || k.pegged || !k.stkOn || k.stkLock) continue;   // v0.9.170: the locked grip wins over the ice clamp
          if (st && ((st.sw === i) || (st.ln && st.ln[i] > 0))) continue;
          if (k.one && k.one.isRunning && k.one.isRunning()) continue;
          var bb = k.stkB; if (!bb || !bb.STK_Blade) continue;
          k.m.updateMatrixWorld(true);
          bb.STK_Blade.getWorldPosition(_v);
          var ice = 0.0015, dy = ice - _v.y;
          if (!(dy > 0.0004) || dy > 0.02) continue;   // only small sinks; don't yank a high follow-through
          ['STK_Butt', 'STK_Shaft_0', 'STK_Shaft_1', 'STK_Shaft_2', 'STK_Shaft_3', 'STK_Shaft_4', 'STK_Shaft_5', 'STK_Shaft_6', 'STK_Shaft_7', 'STK_Blade'].forEach(function (n) {
            var b = bb[n]; if (!b || !b.parent) return;
            b.getWorldPosition(_v2); _v2.y += dy;
            b.parent.worldToLocal(_v2); b.position.copy(_v2); b.updateMatrixWorld(true);
          });
        }
      };
    }

    // ---- 10. 3D serve-slot box (first pass) + 6. team glass tint ----
    function addSlotBox(view) {
      if (qoff('slotbox') || view._slotBox) return;
      // Narrow recessed well + raised metal lip. Phong so it reads under the existing lights
      // (Standard + high metalness goes almost black without an env map).
      var wellW = .012, wellL = .08, lip = .0032, h = .0024, depth = .003;
      var g = new THREE.Group(); g.name = 'serve_slot_box';
      var metal = new THREE.MeshPhongMaterial({ color: 0xc5ced6, specular: 0xffffff, shininess: 80 });
      var dark = new THREE.MeshPhongMaterial({ color: 0x14181e, specular: 0x222428, shininess: 12 });
      var well = new THREE.Mesh(new THREE.BoxGeometry(wellL, depth, wellW), dark);
      well.position.y = -depth / 2 + .0002; g.add(well);
      [[wellL / 2 + lip / 2, 0, lip, wellW + lip * 2], [-(wellL / 2 + lip / 2), 0, lip, wellW + lip * 2],
       [0, wellW / 2 + lip / 2, wellL, lip], [0, -(wellW / 2 + lip / 2), wellL, lip]].forEach(function (q) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(q[2], h, q[3]), metal);
        m.position.set(q[0], h / 2, q[1]); g.add(m);
      });
      g.position.copy(new THREE.Vector3(L / 2, 0, .5));   // L3(.5, L/2, 0)
      /* v0.9.167: the box was long along the rink length, crossing the red line. The painted slot on the ice
         is long along the red line (and matches the phone view), so turn the box a quarter turn to match it.
         The box only exists on the screen view (not phones). ?slotrot=0 restores the v0.9.166 orientation. */
      if (!/[?&]slotrot=0(?:&|$)/.test(location.search)) g.rotation.y = Math.PI / 2;
      view.G.add(g); view._slotBox = g;
    }
    function tintGlass(view) {
      if (qoff('teamglass') || !view.arena || view._teamGlass) return;
      view.arena.traverse(function (o) {
        if (!o.isMesh || !/glass_dome/.test(o.name)) return;
        var mat = o.material;
        if (!mat || mat.userData.teamGlass) return;
        mat.userData.teamGlass = 1;
        mat.onBeforeCompile = function (shader) {
          shader.vertexShader = 'varying vec3 vWPos;\n' + shader.vertexShader.replace(
            '#include <worldpos_vertex>',
            '#include <worldpos_vertex>\n vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
          );
          shader.fragmentShader = 'varying vec3 vWPos;\n' + shader.fragmentShader.replace(
            '#include <color_fragment>',
            '#include <color_fragment>\n' +
            'float g = clamp(vWPos.x / ' + L.toFixed(3) + ', 0.0, 1.0);\n' +
            'vec3 t0 = vec3(1.0, 0.353, 0.431);\n' +
            'vec3 t1 = vec3(0.227, 0.659, 1.0);\n' +
            'diffuseColor.rgb = mix(diffuseColor.rgb, mix(t0, t1, g), 0.28);\n'
          );
        };
        mat.needsUpdate = true;
        view._teamGlass = 1;
      });
      // leave arena serve_slot hidden — it is almost flush and stacks with the procedural box
    }
    var oBuild = proto.build;
    proto.build = function () {
      var r = oBuild.call(this);
      if (!this.phone) addSlotBox(this);
      return r;
    };
    var oLoad = proto.loadArena;
    proto.loadArena = function (proc) {
      var self = this, fn = oLoad.call(this, proc);
      // loadArena is async; poll once the arena is on
      var n = 0, t = setInterval(function () {
        n++; if (self.arena || n > 80) { clearInterval(t); if (self.arena) tintGlass(self); if (!self._slotBox && !self.phone) addSlotBox(self); }
      }, 100);
      return fn;
    };
    // if this instance already built (script loaded after construct) — hook via render once
    var oRen2 = proto.render;
    proto.render = function (st, dt, opt) {
      this._lastSt = st;
      if (!this._v0978Init && this.G) {
        this._v0978Init = 1;
        if (!this.phone && !this._slotBox) addSlotBox(this);
        if (this.arena) tintGlass(this);
      }
      if (this._slotBox && this.srvPulse > 0) {
        var pf = Math.max(0, this.srvPulse / .5);
        this._slotBox.position.y = 0.001 * pf;
      } else if (this._slotBox) this._slotBox.position.y = 0;
      var LOOK = this._LOOK || (R && R.LOOK);
      if (LOOK && LOOK.on && this.puck && this.pl && !this.rep) {
        var rd = dt || this.lastDt || .016;
        for (var i = 0; i < this.pl.length; i++) {
          var p = this.pl[i], sk = p && p.userData.sk;
          if (!sk || sk.gk || sk.pegged || !sk.m) continue;
          if (this.ftIdx && this.ftIdx[i] != null) continue;
          var bb = (sk.lb && sk.lb.b) || sk.r14b || sk.stkB;
          if (!bb || !bb.Head || !bb.Neck) continue;
          var host = sk.mm || (sk.m.children && sk.m.children[0]) || sk.m;
          var saved = sk.mm; sk.mm = host;
          (this._lookAtPuck || lookAtPuck).call(this, sk, bb.Neck, bb.Head, bb.Spine1 || bb.Spine, rd, LOOK.skaterCone);
          sk.mm = saved;
        }
      }
      return oRen2.call(this, st, dt, opt);
    };
  }

  hook(R3);
  if (root.BHT && root.BHT.R3) hook(root.BHT.R3.constructor);
  root.BH_V0978 = { hook: hook };
})(window);


/* ---- v0980.js ---- */
/* v0.9.80: longer secondary-replay tails, cameras stay above the ice, phone funnel/slot
   + rattle, goalie claw (G_clawL / G_clawR), phone cinematics, 180-rule cine with rare
   Matrix 360s on big moments, mirrored cine set when sides change, puck tumbling.
   ?digout=0, ?tumble=0, ?claw=0, ?camclamp=0, ?phonecine=0, ?loa=0 disable pieces. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D;
  if (!B || !R3) return;
  var qoff = function (n) { return new RegExp('[?&]' + n + '=0(?:&|$)').test(location.search || ''); };
  var L = B.L || 2, GY = B.GY || .128, GW = B.GW || .07;
  var BOX = (B.BOX || { ND: .07, depth: .051, slot: 1.5 * (B.PR0 || .0176) * 2, slotPast: .035, NH: .045 });
  var CAMMIN = { y: .12, look: .025, slotLook: .012, iceShot: .16 };
  var WR_POST = 2.2, HL_POST = 2.2, REP_POST = 2.4;   // ~1.6–2.0 s more tail than v0.9.79 (WR.post was .6)
  var TUMBLE_ON = !qoff('tumble'), CLAW_ON = !qoff('claw'), CAM_ON = !qoff('camclamp');
  var PHONE_CINE = !qoff('phonecine'), LOA_ON = !qoff('loa');
  var _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

  // ---- 1. longer secondary (and highlight / goal) replay tails ----
  if (R3.WR) R3.WR.post = WR_POST;
  if (typeof WR !== 'undefined' && WR) WR.post = WR_POST;
  // HL / REP_POST live in the view3d closure; hook clipRep + goal segs below.

  // ---- 5. claw slots (placeholders until Justin authors poses) ----
  function clawPlaceholder(side, base) {
    var P = {}, n, a, Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3();
    if (!base) return P;
    for (n in base) { a = base[n]; P[n] = a.slice(); }
    function rot(name, ax, ay, az, ang) {
      var b = P[name]; if (!b) return;
      Q.set(b[0], b[1], b[2], b[3]);
      Q2.setFromAxisAngle(V.set(ax, ay, az), ang);
      Q.premultiply(Q2);
      b[0] = Q.x; b[1] = Q.y; b[2] = Q.z; b[3] = Q.w;
    }
    var sgn = side === 'R' ? -1 : 1;
    // two-handed overhand reach from the crouch/smother: lift one arm high, the other plants
    rot('Spine1', 0, 0, 1, sgn * .18);
    rot('Spine1', 1, 0, 0, -.28);
    rot(side === 'R' ? 'Shoulder_R' : 'Shoulder_L', 1, 0, 0, -1.15);
    rot(side === 'R' ? 'Arm_R' : 'Arm_L', 0, 0, 1, sgn * .45);
    rot(side === 'R' ? 'ForeArm_R' : 'ForeArm_L', 0, 1, 0, -.55);
    rot(side === 'R' ? 'Hand_R' : 'Hand_L', 1, 0, 0, -.35);
    rot(side === 'R' ? 'Shoulder_L' : 'Shoulder_R', 1, 0, 0, -.25);
    rot('Hips', 1, 0, 0, .12);
    return P;
  }
  function ensureClaw(view) {
    var api = root.BH_GOALIE; if (!api || !api.register) return;
    var Lpos = (view && view.poses) || api.poses || {};
    var base = Lpos.G_smother || api.poses.G_smother || Lpos.G_lowblock || Lpos.G_ready;
    if (!base) return;
    if (!api.poses.G_clawL || api.src.G_clawL === 'placeholder') {
      api.register('G_clawL', clawPlaceholder('L', base), { source: Lpos.G_clawL ? 'authored' : 'placeholder', frames: 5, kind: 'claw', side: 'L' });
    }
    if (!api.poses.G_clawR || api.src.G_clawR === 'placeholder') {
      api.register('G_clawR', clawPlaceholder('R', base), { source: Lpos.G_clawR ? 'authored' : 'placeholder', frames: 5, kind: 'claw', side: 'R' });
    }
    if (api.slots) {
      if (!api.slots.G_clawL) api.slots.G_clawL = { frames: 5, kind: 'claw', side: 'L' };
      if (!api.slots.G_clawR) api.slots.G_clawR = { frames: 5, kind: 'claw', side: 'R' };
    }
  }

  // ---- 2 + 8 + 9. camera helpers (stay above ice, 180-rule, side-change mirror) ----
  function L3(x, y, h) { return new THREE.Vector3(y, h || 0, x); }
  function sideFlip(st) { return (LOA_ON && st && (st.per || 1) % 2 === 0) ? -1 : 1; }
  function mx(x, flip) { return flip < 0 ? 1 - x : x; }
  function inFunnel(st, fr) {
    var z = (fr && fr.z != null) ? fr.z : (st && st.z);
    var ib = (fr && fr.inbox != null) ? fr.inbox : (st && st.inbox);
    return (ib != null && ib >= 0) || (z != null && z < -0.002);
  }
  function slotMouth(st, fr) {
    var ib = (fr && fr.inbox != null) ? fr.inbox : (st && st.inbox);
    var p = (fr && fr.p) || (st && st.p) || [.5, L / 2];
    if (!(ib >= 0)) ib = p[1] < L / 2 ? 0 : 1;
    var gl = ib ? L - GY : GY, dir = ib ? 1 : -1;
    return [0.5, gl + dir * 0.008, CAMMIN.slotLook];
  }
  function clampLocal(view, pos, look, st, fr) {
    if (!CAM_ON || !view || !view.G) return look;
    view.G.worldToLocal(_v.copy(pos));
    if (_v.y < CAMMIN.y) { _v.y = CAMMIN.y; pos.copy(view.G.localToWorld(_v)); }
    if (!look) return look;
    view.G.worldToLocal(_v2.copy(look));
    if (inFunnel(st, fr)) {
      var m = slotMouth(st, fr);
      _v2.set(m[1], m[2], m[0]);   // L3: (rinkY, h, rinkX)
    } else if (_v2.y < CAMMIN.look) {
      _v2.y = CAMMIN.look;
    }
    look.copy(view.G.localToWorld(_v2));
    return look;
  }

  function hook(R) {
    if (!R || R.__v0980) return; R.__v0980 = 1;
    var proto = R.prototype;

    // longer tails on whistle / highlight clips
    var oClip = proto.clipRep;
    proto.clipRep = function (c, slowCam, full) {
      var wr = R.WR || root.Bubble3D && root.Bubble3D.WR;
      if (wr && wr.post < WR_POST) wr.post = WR_POST;
      var r = oClip ? oClip.call(this, c, slowCam, full) : null;
      return r;
    };

    // goal replay segs: extend each angle's post-moment tail (REP_POST was 1.8)
    var oGoal = proto.goal;
    proto.goal = function (team) {
      var r = oGoal ? oGoal.call(this, team) : undefined;
      var Rpl = this.rep;
      if (Rpl && Rpl.segs && !Rpl.cine) {
        Rpl.segs = Rpl.segs.map(function (s) {
          var a = s.slice();
          // s = [start, end, rate, kind]; extend end by ~0.6 s of recorded time
          if (a[1] != null) a[1] = a[1] + 0.7;
          return a;
        });
      }
      return r;
    };

    // camera: after shot / cine / inter / cineCam / camGuard, clamp height
    var oShot = proto.shot;
    proto.shot = function (kind, fr, Rp, dt, cut) {
      if (oShot) oShot.call(this, kind, fr, Rp, dt, cut);
      var cam = this.persp, look = Rp && Rp.ls && Rp.ls.p;
      if (cam) clampLocal(this, cam.position, look, this._lastSt, fr);
      if (cam && look) { cam.up.set(0, 1, 0); cam.lookAt(look); }
    };

    var oGuard = proto.camGuard;
    proto.camGuard = function (cam, look) {
      if (oGuard) oGuard.call(this, cam, look);
      if (!CAM_ON || !cam || !cam.isPerspectiveCamera || !this.G) return;
      clampLocal(this, cam.position, look, this._lastSt, null);
    };

    var oCineShot = proto.cineShot;
    proto.cineShot = function (sh, u, f) {
      var s = oCineShot ? oCineShot.call(this, sh, u, f) : null;
      if (!s) return s;
      // ice-level drift was at y=.035 and crashed through the cabinet; keep it up
      if (sh && sh.n === 'ice') { if (s.p[2] < CAMMIN.iceShot) s.p[2] = CAMMIN.iceShot; if (s.l[2] < CAMMIN.look) s.l[2] = CAMMIN.look; }
      if (s.p[2] < CAMMIN.y) s.p[2] = CAMMIN.y;
      if (s.l[2] < CAMMIN.look) s.l[2] = CAMMIN.look;
      var st = this._lastSt, flip = sideFlip(st);
      if (flip < 0) { s.p[0] = mx(s.p[0], flip); s.l[0] = mx(s.l[0], flip); }
      return s;
    };

    // line-change / settle: stay on the line of action, end on a flattering bar+ice angle (no random wrap-under the table)
    var oCineCam = proto.cineCam;
    proto.cineCam = function (cam, st, mode, dt, W, H) {
      var phone = this.phone;
      // 7. allow soft phone cinematics (previously early-returned)
      if (phone && PHONE_CINE && mode) {
        return phoneCine.call(this, cam, st, mode, dt, W, H);
      }
      var out = oCineCam ? oCineCam.call(this, cam, st, mode, dt, W, H) : cam;
      // fix mode-1 settle / line-change ending: if the live SPAN orbit put us too low or through the cabinet, lift and yaw back to the bar side
      if (CAM_ON && out && out.isPerspectiveCamera && this.G) {
        var look = this.focusPt || (this.cn && this.cn.last && this.cn.last.look);
        clampLocal(this, out.position, look, st, null);
        if (look) { out.up.set(0, 1, 0); out.lookAt(look); }
      }
      // 8. 360 Matrix orbit only on big moments (goal / epic save). Line changes stay on the 180 side.
      if (mode === 1 && this.cn && this.cn.pan && st) {
        var msg = st.msg || '', lineCh = /^END OF|LINE CHANGE|OVERTIME/.test(msg);
        var big = msg === 'GOAL!' || st.ev === 'glove' || (st.ev === 'save' && st.z > .02);
        if (lineCh && !big) {
          // keep the settle arc on one side of the line of action and end looking at ice + jumbo / bar
          var o = this.cn.pan, flip = sideFlip(st);
          var u = Math.min(1, (o.t || 0) / 3.6), ee = u * u * (3 - 2 * u);
          // start and end on the bar side (rink x ≈ -0.15 or 1.15 when flipped), 70° sweep only
          var a0 = flip < 0 ? Math.PI * 0.15 : Math.PI * 0.85 + Math.PI;
          // reinterpret: bar cameras live at rink x < 0 (x ≈ -0.62). Legal side is x <= 0.2 (or >= 0.8 when flipped).
          var ang0 = flip < 0 ? 1.85 : -0.35, ang1 = ang0 + 0.95;
          var a = ang0 + ee * (ang1 - ang0);
          var px = mx(0.5 + 1.15 * Math.sin(a), flip), py = L / 2 + 1.35 * Math.cos(a), ph = 0.42;
          if (ph < CAMMIN.y) ph = CAMMIN.y;
          var want = this.G.localToWorld(L3(px, py, ph));
          var look2 = this.G.localToWorld(L3(0.5, L / 2, 0.18));
          out.position.lerp(want, Math.min(1, dt * 2.2));
          out.up.set(0, 1, 0); out.lookAt(look2);
          if (this.cn.last) { this.cn.last.pos = out.position.clone(); this.cn.last.look = look2; }
          this.focusPt = look2;
        } else if (big && !this.cn.mtx && phone === false) {
          this.cn.mtx = { t: 0, a0: sideFlip(st) < 0 ? Math.PI : 0 };
        }
      }
      if (this.cn && this.cn.mtx && mode === 1 && st && (st.msg === 'GOAL!' || st.ev === 'glove')) {
        var M = this.cn.mtx; M.t = (M.t || 0) + dt;
        if (M.t < 3.2) {
          var uf = Math.min(1, M.t / 3.2), a = M.a0 + uf * Math.PI * 2;
          var p3 = this.G.localToWorld(L3(0.5 + 1.25 * Math.sin(a), L / 2 + 1.45 * Math.cos(a), 0.38 + 0.12 * Math.sin(uf * Math.PI)));
          var l3 = this.G.localToWorld(L3(0.5, L / 2, 0.08));
          out.position.copy(p3); out.up.set(0, 1, 0); out.lookAt(l3); this.focusPt = l3;
        }
      }
      return out;
    };

    function phoneCine(cam, st, mode, dt, W, H) {
      if (!this.G) return cam;
      this._pcn = this._pcn || { k: 0, t: 0, a: sideFlip(st) < 0 ? 2.2 : -0.4, fx: [.5, L / 2] };
      var o = this._pcn, want = mode ? 1 : 0;
      o.k += (want - o.k) * (1 - Math.exp(-dt * 0.8));
      if (o.k < .003 && !want) return cam;
      ensurePhoneBar(this);
      var p = st && st.p ? st.p : [.5, L / 2];
      // slowly follow players / puck
      var tx = 0, ty = 0, n = 0;
      if (st && st.u && B.pos && B.TR) {
        for (var i = 0; i < 12; i++) {
          var q = B.pos(B.TR[i], st.u[i]), oo = st.o && st.o[i] ? st.o[i] : [0, 0];
          tx += q[0] + oo[0]; ty += q[1] + oo[1]; n++;
        }
      }
      if (n) { tx /= n; ty /= n; } else { tx = p[0]; ty = p[1]; }
      o.fx[0] += (tx - o.fx[0]) * (1 - Math.exp(-dt * 0.45));
      o.fx[1] += (ty - o.fx[1]) * (1 - Math.exp(-dt * 0.45));
      o.t += dt;
      var flip = sideFlip(st);
      // wide, low ice-POV on the 180 side, monolith behind the far bar
      var a = (flip < 0 ? 2.4 : -0.45) + Math.sin(o.t * 0.12) * 0.18;
      var px = mx(0.5 + 1.05 * Math.sin(a) * 0.15 - 0.55 * (flip < 0 ? -1 : 1), 1);
      // keep camera on legal long side
      px = flip < 0 ? Math.max(0.92, Math.min(1.28, 1.12 + Math.sin(o.t * 0.1) * 0.08))
                    : Math.min(0.08, Math.max(-0.28, -0.12 + Math.sin(o.t * 0.1) * 0.08));
      var py = o.fx[1] + (o.fx[1] - L / 2) * 0.15;
      var ph = 0.18 + 0.04 * Math.sin(o.t * 0.2);
      if (ph < CAMMIN.y) ph = CAMMIN.y;
      var pos = this.G.localToWorld(L3(px, py, ph));
      var look = this.G.localToWorld(L3(o.fx[0], o.fx[1], 0.04));
      // peek the monolith: bias look slightly toward centre-ice height so the tall bar piece reads behind
      var pc = this.persp, e = o.k * o.k * (3 - 2 * o.k);
      pc.aspect = W / H; pc.fov = 54; pc.near = .02; pc.updateProjectionMatrix();
      pc.position.copy(cam.position).lerp(pos, e);
      pc.up.set(0, 1, 0); pc.lookAt(look);
      clampLocal(this, pc.position, look, st, null);
      pc.lookAt(look);
      this.focusPt = look;
      return pc;
    }

    function ensurePhoneBar(view) {
      if (view._phoneBar || !view.G) return;
      var g = new THREE.Group(); g.name = 'phone_bar_set';
      var floor = new THREE.Mesh(new THREE.BoxGeometry(8, .04, 6), new THREE.MeshLambertMaterial({ color: 0x1a1420 }));
      floor.position.set(L / 2, -0.08, .5); g.add(floor);
      // tall monolith behind the bar (legal-side long wall at rink x < 0)
      var mon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.6, 0.55), new THREE.MeshLambertMaterial({ color: 0x141018 }));
      mon.position.set(L / 2, 0.7, -0.85); g.add(mon);
      var mon2 = mon.clone(); mon2.position.set(L / 2, 0.7, 1.85); g.add(mon2);
      var bar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.28), new THREE.MeshLambertMaterial({ color: 0x3a2418 }));
      bar.position.set(L / 2, 0.12, -0.62); g.add(bar);
      var bar2 = bar.clone(); bar2.position.z = 1.62; g.add(bar2);
      view.G.add(g); view._phoneBar = g;
    }

    // 3. phone funnel / dark slot (v0979 already adds the metal hopper if loaded; lighten + guarantee on phone)
    function phoneSlot(view) {
      if (!view || !view.G) return;
      // make sure 979 funnel exists (install is idempotent)
      if (root.BH_V0979 && root.BH_V0979.install) root.BH_V0979.install(view);
      if (view._phoneSlot) return;
      if (root.BH153_NOWELL !== false) { view._phoneSlot = new THREE.Group(); view._phoneSlot.name = 'phone_net_wells_off'; return; }   /* v0.9.154: the black 'well' box poked 2 cm above the ice and hid the funnel; the real funnel lives in net_rig.js */
      var dark = new THREE.MeshPhongMaterial({ color: 0x07080b, transparent: true, opacity: view.phone ? 0.85 : 0.95, side: THREE.DoubleSide });
      function chute(gy, dir) {
        var grp = new THREE.Group();
        // descending gradient well: stacked darkening planes under the slot mouth
        for (var i = 0; i < 5; i++) {
          var a = 0.25 + i * 0.15, h = -0.008 - i * 0.012;
          var m = new THREE.Mesh(new THREE.PlaneGeometry(GW * 2.05, BOX.ND + .01), new THREE.MeshBasicMaterial({
            color: 0x000000, transparent: true, opacity: (view.phone ? 0.22 : 0.35) * (i + 1) / 5, side: THREE.DoubleSide, depthWrite: false
          }));
          m.rotation.x = Math.PI / 2; m.position.set(gy + dir * (BOX.ND / 2), h, .5); grp.add(m);
        }
        var well = new THREE.Mesh(new THREE.BoxGeometry(BOX.ND + .01, BOX.depth + .06, GW * 2.05), dark);
        well.position.set(gy + dir * (BOX.ND / 2), -BOX.depth / 2 - .01, .5); grp.add(well);
        return grp;
      }
      var g = new THREE.Group(); g.name = 'phone_net_wells';
      g.add(chute(GY, -1)); g.add(chute(L - GY, 1));
      view.G.add(g); view._phoneSlot = g;
    }

    // 10. puck tumbling
    var oPlace = proto.place;
    proto.place = function (st) {
      var r = oPlace ? oPlace.call(this, st) : undefined;
      tumblePuck.call(this, st);
      return r;
    };
    function tumblePuck(st) {
      var pk = this.puck; if (!pk || !st) return;
      var T = this._tumble || (this._tumble = { w: [0, 0, 0], edge: 0, flat: 1, ev: '' });
      if (!TUMBLE_ON) { pk.rotation.set(0, 0, 0); T.w = [0, 0, 0]; T.flat = 1; return; }
      var held = st.c >= 0, z = st.z || 0, inbox = st.inbox != null ? st.inbox : -1;
      var vx = (st.pv && st.pv[0]) || 0, vy = (st.pv && st.pv[1]) || 0;
      // no pv on some snaps: estimate from last p
      if (!st.pv) {
        if (T.lp) { vx = (st.p[0] - T.lp[0]) * 60; vy = (st.p[1] - T.lp[1]) * 60; }
      }
      T.lp = st.p ? st.p.slice() : T.lp;
      var spd = Math.hypot(vx, vy);
      if (held || st.pg && inbox < 0 && z <= 0 && st.msg !== 'GOAL!') {
        // snap flat when captured / dead on the ice
        T.w = [0, 0, 0]; T.edge = 0;
        T.flat += (1 - T.flat) * 0.55;
        pk.quaternion.slerp(_q.identity(), Math.min(1, T.flat));
        if (T.flat > .97) pk.rotation.set(0, 0, 0);
        return;
      }
      T.flat = 0;
      // angular velocity from travel: spin around vertical + tilt from speed
      var yaw = (vx + vy) * 1.8;
      if (inbox >= 0) {
        // keep the rattle's horizontal momentum — spin/tumble but stay mostly on-edge or flat, bouncing off walls
        yaw = (vx * 4 + vy * 4);
        T.w[1] = yaw;
        T.w[0] += (Math.sin((this.clock || 0) * 18) * 2.5 - T.w[0]) * .2;
        T.w[2] += (Math.cos((this.clock || 0) * 14) * 2.2 - T.w[2]) * .2;
      } else {
        if (st.ev && st.ev !== T.ev && /post|bar|board|mesh|land|bump|padsave/.test(st.ev)) {
          T.w[0] += (Math.random() - .5) * 10;
          T.w[2] += (Math.random() - .5) * 10;
          T.w[1] += (Math.random() - .5) * 6;
          if (Math.random() < 0.28) T.edge = 1;
        }
        T.ev = st.ev || T.ev;
        if (T.edge && spd > 0.35) {
          // roll on the rim
          T.w[0] = -vy * 8; T.w[2] = vx * 8; T.w[1] *= 0.9;
        } else {
          T.w[1] = yaw + T.w[1] * 0.85;
          T.w[0] *= Math.exp(-0.8 / 60);
          T.w[2] *= Math.exp(-0.8 / 60);
          if (spd < 0.25 && z <= 0.002) T.edge = 0;
        }
      }
      var dt = this.lastDt || .016;
      pk.rotateX(T.w[0] * dt);
      pk.rotateY(T.w[1] * dt);
      pk.rotateZ(T.w[2] * dt);
      if (T.edge) {
        // hold ~90° tilt so the cylinder rolls on its edge
        pk.rotation.z += (Math.PI / 2 * Math.sign(pk.rotation.z || 1) - pk.rotation.z) * 0.15;
      }
    }

    // 5+6. claw drive + dig-out pose
    var oGk = proto.gkPose;
    proto.gkPose = function (st, dt) {
      ensureClaw(this);
      clawStep.call(this, st, dt);
      if (oGk) return oGk.call(this, st, dt);
    };
    function clawStep(st, dt) {
      if (!CLAW_ON || !st || !root.BH_GOALIE) return;
      var api = root.BH_GOALIE;
      this._claw = this._claw || [{ t: 0, side: 0, on: 0, n: -1 }, { t: 0, side: 0, on: 0, n: -1 }];
      for (var t = 0; t < 2; t++) {
        var g = t * 6, C = this._claw[t], k = this.pl && this.pl[g] && this.pl[g].userData.sk;
        if (!k || !k.gk) continue;
        var G = (st.u && B.pos) ? (function () { var q = B.pos(B.TR[g], st.u[g]), o = st.o && st.o[g] ? st.o[g] : [0, 0]; return [q[0] + o[0], q[1] + o[1]]; })() : [.5, t ? L - GY : GY];
        var p = st.p || [.5, L / 2], d = Math.hypot(p[0] - G[0], p[1] - G[1]);
        var loose = st.c < 0 && !(st.pz > 0 && !st.pg) && !st.gone;
        var near = loose && d < 0.13 && (st.z || 0) < 0.03;
        var digging = st.dig && st.dig[1] === g;
        // team 0 defends the L-GY net (inbox 1); team 1 defends GY (inbox 0)
        var inHisNet = st.inbox === (1 - t);
        if (digging || (inHisNet && loose)) near = true;
        if (near || digging) {
          C.t += dt || .016;
          if (!C.on || C.t > 0.28) {
            C.side = 1 - C.side; C.t = 0; C.on = 1;
            var slot = C.side ? 'G_clawR' : 'G_clawL';
            try { api.blendTo(this, g, slot, 5); } catch (e) {}
          }
          // cover if the puck is right under him and slow
          var sp = st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 0;
          if (!digging && d < 0.05 && sp < 0.45 && (st.z || 0) <= 0.006) {
            try { api.blendTo(this, g, 'G_smother', 6); } catch (e2) {}
            C.on = 0;
          }
        } else if (C.on) {
          C.on = 0; C.t = 0;
        }
      }
    }

    var oBuild = proto.build;
    proto.build = function () {
      var r = oBuild ? oBuild.call(this) : undefined;
      phoneSlot(this);
      if (this.phone) ensurePhoneBar(this);
      return r;
    };

    var oRen = proto.render;
    proto.render = function (st, dt, opt) {
      this._lastSt = st; this.lastDt = dt;
      if (!this._v0980Init && this.G) { this._v0980Init = 1; phoneSlot(this); if (this.phone) ensurePhoneBar(this); ensureClaw(this); }
      return oRen.call(this, st, dt, opt);
    };

    // cineStep orbit was looking at height -0.4 (through the table). Hook after it if present.
    var oStep = proto.cineStep;
    if (oStep) {
      proto.cineStep = function (Rp, st, dt, W, H) {
        var out = oStep.call(this, Rp, st, dt, W, H);
        if (this.persp && CAM_ON) {
          var look = Rp && Rp.ls && Rp.ls.p;
          var fr = null;
          clampLocal(this, this.persp.position, look, st, fr);
          if (look) { this.persp.up.set(0, 1, 0); this.persp.lookAt(look); }
        }
        return out;
      };
    }

    var oInter = proto.interCam;
    if (oInter) {
      proto.interCam = function (cam, st, dt, W, H) {
        var out = oInter.call(this, cam, st, dt, W, H);
        if (out && out.isPerspectiveCamera && this.G && CAM_ON) {
          var look = this.im && this.im.ls && this.im.ls.p;
          clampLocal(this, out.position, look, st, null);
          if (look) { out.up.set(0, 1, 0); out.lookAt(look); }
        }
        return out;
      };
    }
  }

  hook(R3);
  if (root.BHT && root.BHT.R3) hook(root.BHT.R3.constructor);
  root.BH_V0980 = { hook: hook, CAMMIN: CAMMIN, WR_POST: WR_POST };
})(window);


/* ---- v0981.js ---- */
/* v0.9.81: holographic board strip, glass wrapped to the boards, BoardHit/GlassBreak
   procedural slots, phone haptics, meatier pad-save thud, 5–8 s live linger + Cheer/Sad,
   longer/wider replays, disc puck (no ice penetration, 2–6 frame flatten),
   scrimmage highlight reel, check reach +8%, rail-chase replay cam,
   game-wide highlight ledger (top 10 at the end, top 30 browsable).
   Flags: ?holo=0 ?glasswrap=0 ?boardhit=0 ?bh=0 ?glassbreak=0 ?haptic=0 ?padsfx=0 ?scrimreel=0 ?reel=0
   (plus existing ?digout=0 ?tumble=0 ?claw=0 ?camclamp=0 ?phonecine=0 ?loa=0
   ?funnel=0 ?goalbox=0 ?cine=0 ?r14=0). Do not import BoardHitFront clips yet. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D;
  if (!B || !R3) return;
  var qoff = function (n) { return new RegExp('[?&]' + n + '=0(?:&|$)').test(location.search || ''); };
  var L = B.L || 2, UNIT = .62;
  var HOLO_ON = !qoff('holo'), WRAP_ON = !qoff('glasswrap');
  var BH_ON = !qoff('boardhit') && !qoff('bh');
  var HAP_ON = !qoff('haptic'), PADSFX_ON = !qoff('padsfx');
  var SCRIM_ON = !qoff('scrimreel');
  var REEL_ON = !qoff('reel');
  var NEW_H = (0.06142416 / UNIT) * .5;           // ~0.0495 game units (halved boards)
  var STRIP_Y = .105;                             // hover at old board-top so torsos/heads pass through
  var INNER_X = .31, INNER_Z = .62, CORNER = .12 * UNIT;
  var BOARD_TH = .007515, GLASS_GAP = .004;
  var TX = INNER_X + BOARD_TH + GLASS_GAP, TZ = INNER_Z + BOARD_TH + GLASS_GAP;
  var CR = CORNER + BOARD_TH + GLASS_GAP;
  var COL_HOME = 0xff5a6e, COL_AWAY = 0x3aa8ff;
  var HH = .006, PR0 = B.PR0 || .0176;
  var _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3();
  var BH_END = 16 / 24, BH_SLAM = 5 / 24, BH_IMPACT = 4 / 24;

  function support(n) {
    var nz = n ? n[2] : 1, a = Math.max(0, Math.min(1, Math.abs(nz)));
    return HH * a + PR0 * Math.sqrt(Math.max(0, 1 - a * a));
  }

  // ---- 13. haptics (guarded; no-op if vibrate missing) ----
  var hapEv = '', hapClk = -1;
  function hap(pattern) {
    if (!HAP_ON) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
    } catch (e) {}
  }
  function hapticTick(st) {
    if (!HAP_ON || !st) return;
    var ev = st.ev || '', clk = st.t != null ? st.t : (st.tm != null ? st.tm : ev);
    if (ev && ev !== hapEv) {
      if (ev.indexOf('goal') === 0) hap([70, 60, 70, 60, 120]);          // triple buzz
      else if (ev === 'padsave') hap(40);                               // quick short buzz
      else if (ev === 'onetimer' || ev === 'shot' || ev === 'slap') hap(18); // tiny buzz
    }
    hapEv = ev; hapClk = clk;
  }
  root.BH_HAPTIC = { tick: hapticTick, buzz: hap };

  // ---- 14. meatier pad-save thud (retro sine+triangle, heavier than bthud); hook BHSFX ----
  var sfxAC = null, sfxEv = '';
  function padThud() {
    if (!PADSFX_ON || root.BH_MUTE) return;
    try {
      sfxAC = sfxAC || new (window.AudioContext || window.webkitAudioContext)();
      var t = sfxAC.currentTime, o = sfxAC.createOscillator(), g = sfxAC.createGain();
      var o2 = sfxAC.createOscillator(), g2 = sfxAC.createGain();
      var o3 = sfxAC.createOscillator(), g3 = sfxAC.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + .28);
      g.gain.setValueAtTime(.34, t); g.gain.exponentialRampToValueAtTime(.001, t + .32);
      o2.type = 'triangle'; o2.frequency.setValueAtTime(420, t); o2.frequency.exponentialRampToValueAtTime(110, t + .12);
      g2.gain.setValueAtTime(.16, t); g2.gain.exponentialRampToValueAtTime(.001, t + .14);
      o3.type = 'square'; o3.frequency.setValueAtTime(90, t); o3.frequency.exponentialRampToValueAtTime(40, t + .08);
      g3.gain.setValueAtTime(.07, t); g3.gain.exponentialRampToValueAtTime(.001, t + .09);
      o.connect(g); o2.connect(g2); o3.connect(g3);
      g.connect(sfxAC.destination); g2.connect(sfxAC.destination); g3.connect(sfxAC.destination);
      o.start(t); o2.start(t); o3.start(t); o.stop(t + .34); o2.stop(t + .15); o3.stop(t + .1);
    } catch (e) {}
  }
  function hookSfx() {
    var api = root.BHSFX; if (!api || api.__v0981) return;
    api.__v0981 = 1;
    var oTick = api.tick;
    api.tick = function (s, rep, demo, attract) {
      if (oTick) oTick.call(this, s, rep, demo, attract);
      if (!s || rep || demo || attract) return;
      var ev = s.ev || '';
      if (ev && ev !== sfxEv && ev === 'padsave') padThud();
      sfxEv = ev;
    };
  }
  hookSfx();
  setTimeout(hookSfx, 0);

  // ---- glass wrap: pull glass_dome in to sit just outside the halved boards and wrap the cap ----
  function targetWall(x, z) {
    var ax = Math.abs(x), az = Math.abs(z);
    var sx = x < 0 ? -1 : 1, sz = z < 0 ? -1 : 1;
    var bx = TX - CR, bz = TZ - CR;
    var qx = ax - bx, qz = az - bz;
    var px, pz;
    if (qx > 0 && qz > 0) {
      var len = Math.sqrt(qx * qx + qz * qz) || 1;
      var k = CR / len;
      px = sx * (bx + qx * k); pz = sz * (bz + qz * k);
    } else if (qx > qz) { px = sx * TX; pz = z; }
    else { px = x; pz = sz * TZ; }
    return [px, pz];
  }
  function wrapGlass(A) {
    if (!A || A.userData.g981 || !WRAP_ON) return;
    A.userData.g981 = 1;
    var capY = NEW_H * UNIT, wrapDown = .01, wallTop = .22;
    A.traverse(function (o) {
      if (!o.isMesh || !/glass_dome/.test(o.name)) return;
      var g = o.geometry, pos = g && g.attributes && g.attributes.position; if (!pos) return;
      if (!g.userData) g.userData = {};
      if (g.userData.g981) return;
      g.userData.g981 = 1;
      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        var tw = targetWall(x, z);
        var ny;
        if (y < capY + .008) {
          // ice flange and lower curtain: wrap over the cap and a centimetre down the outside
          var u = Math.max(0, Math.min(1, y / Math.max(.001, capY)));
          ny = capY - wrapDown * (1 - u * .35);
          pos.setXYZ(i, tw[0], ny, tw[1]);
        } else if (y < wallTop) {
          var f = 1 - (y - capY) / (wallTop - capY);
          f = f * f * (3 - 2 * f);
          pos.setXYZ(i, x + (tw[0] - x) * f, y, z + (tw[1] - z) * f);
        }
      }
      pos.needsUpdate = true;
      if (o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      o.geometry.computeBoundingBox();
      o.geometry.computeBoundingSphere();
    });
  }

  function ringShape(pad, th) {
    function rr(w, h, r, x, y) {
      var s = new THREE.Shape();
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
    }
    var o = rr(L + 2 * (pad + th), 1 + 2 * (pad + th), .14 + pad + th, -pad - th, -pad - th);
    var hole = rr(L + 2 * pad, 1 + 2 * pad, .12 + pad, -pad, -pad); o.holes.push(hole);
    return o;
  }
  function addProcGlass(view) {
    if (!WRAP_ON || !view || !view.G || view._procGlass981) return;
    // If the arena model loaded, its wrapped glass is enough. Otherwise add a tight skirt.
    if (view.arena) return;
    view._procGlass981 = 1;
    var hgt = .22;
    var geo = new THREE.ExtrudeGeometry(ringShape(.012, .006), { depth: hgt, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    var mat = new THREE.MeshPhongMaterial({ color: 0xdff0ff, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, shininess: 90, specular: 0x88aacc });
    var m = new THREE.Mesh(geo, mat);
    m.position.y = hgt; m.name = 'glass_dome_proc'; m.renderOrder = 3;
    view.G.add(m); view._procGlassMesh = m;
  }

  // ---- 12a. holographic team strip ----
  function holoMat(color, sideSign) {
    var uniforms = {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uRip: { value: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // 4 ripples × (x, y, age)
      uSide: { value: sideSign }
    };
    var mat = new THREE.ShaderMaterial({
      uniforms: uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: [
        'uniform float uTime;',
        'uniform float uRip[12];',
        'varying vec2 vUv; varying float vPulse; varying vec3 vPos;',
        'void main(){',
        '  vUv = uv; vPos = position;',
        '  vec3 p = position;',
        '  float rip = 0.0;',
        '  for (int i = 0; i < 4; i++){',
        '    float rx = uRip[i*3+0], ry = uRip[i*3+1], age = uRip[i*3+2];',
        '    if (age > 0.001 && age < 1.2){',
        '      float d = distance(vec2(p.x, p.z), vec2(ry, rx));',
        '      float env = exp(-age * 2.4) * exp(-abs(d - age * 0.28) * 28.0);',
        '      rip += env * 0.012;',
        '    }',
        '  }',
        '  p.y += rip + sin(uTime * 3.2 + p.x * 18.0 + p.z * 14.0) * 0.0015;',
        '  vPulse = rip;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uColor; uniform float uTime;',
        'varying vec2 vUv; varying float vPulse; varying vec3 vPos;',
        'void main(){',
        '  float scan = 0.55 + 0.45 * sin(vPos.x * 40.0 + uTime * 6.0);',
        '  float edge = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.85, vUv.y);',
        '  float a = (0.28 + vPulse * 8.0 + scan * 0.15) * edge;',
        '  gl_FragColor = vec4(uColor * (0.85 + vPulse * 6.0), a);',
        '}'
      ].join('\n')
    });
    mat.userData.u = uniforms;
    return mat;
  }
  function addHoloStrip(view) {
    if (!HOLO_ON || !view || !view.G || view._holo981) return;
    view._holo981 = 1;
    var g = new THREE.Group(); g.name = 'HoloStrip';
    var th = .01, hgt = .012, pad = .001;
    function makeSide(color, sign, y0, y1) {
      // two long-side + end segments as thin boxes so players visibly pass through (no collision)
      var mat = holoMat(color, sign);
      var segs = [];
      function box(lx, lz, w, d) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(d, hgt, w), mat);
        m.position.set(lz, STRIP_Y, lx);
        m.renderOrder = 4;
        g.add(m); segs.push(m);
      }
      // long sides (x=0 and x=1) covering this team's half of the length
      var mid = L / 2, yA = sign < 0 ? 0.06 : mid, yB = sign < 0 ? mid : L - 0.06, len = yB - yA, cy = (yA + yB) / 2;
      box(0, cy, th, len);
      box(1, cy, th, len);
      // end boards of this team
      var ey = sign < 0 ? 0.05 : L - 0.05;
      box(0.5, ey, 1 - .02, th);
      return mat;
    }
    var m0 = makeSide(COL_HOME, -1);
    var m1 = makeSide(COL_AWAY, 1);
    view.G.add(g);
    view._holo = { g: g, mats: [m0, m1], rip: [], lastIn: [] };
  }
  function holoStep(view, st, dt) {
    if (!HOLO_ON || !view._holo || !st) return;
    var H = view._holo, t = (view.clock || 0);
    H.mats.forEach(function (m) { if (m && m.userData.u) m.userData.u.uTime.value = t; });
    var rip = H.rip;
    var arr0 = H.mats[0] && H.mats[0].userData.u && H.mats[0].userData.u.uRip.value;
    var arr1 = H.mats[1] && H.mats[1].userData.u && H.mats[1].userData.u.uRip.value;
    for (var r = 0; r < rip.length; r++) rip[r].age += dt;
    while (rip.length && rip[0].age > 1.2) rip.shift();
    function pack(arr) {
      if (!arr) return;
      for (var i = 0; i < 4; i++) {
        var rp = rip[i];
        arr[i * 3] = rp ? rp.x : 0;
        arr[i * 3 + 1] = rp ? rp.y : 0;
        arr[i * 3 + 2] = rp ? rp.age : 0;
      }
    }
    pack(arr0); pack(arr1);

    function posOf(i) {
      var tr = B.TR && B.TR[i], u = st.u && st.u[i];
      if (!tr || u == null || !B.pos) return null;
      var q = B.pos(tr, u), o = st.o && st.o[i] ? st.o[i] : [0, 0];
      return [q[0] + o[0], q[1] + o[1]];
    }
    function inStrip(p) {
      if (!p) return false;
      var m = .035;
      return p[0] < m || p[0] > 1 - m || p[1] < .05 + m || p[1] > L - .05 - m;
    }
    H.lastIn = H.lastIn || [];
    for (var i = 0; i < 12; i++) {
      var p = posOf(i), now = inStrip(p);
      if (now && !H.lastIn[i] && p) {
        rip.unshift({ x: p[0], y: p[1], age: 0.001 });
        if (rip.length > 8) rip.pop();
        var col = (B.TR && B.TR[i] && B.TR[i].t) ? COL_AWAY : COL_HOME;
        if (view.emit) view.emit(p[0], p[1], STRIP_Y, 14, col, .18, .35, .2);
      }
      H.lastIn[i] = now;
    }
  }

  // ---- 12c + 15. procedural BoardHit / GlassBreak / Cheer / Sad overlays ----
  function bonesOf(k) {
    if (!k) return null;
    if (k.r14b) return k.r14b;
    if (k.lb && k.lb.b) return k.lb.b;
    var bb = {};
    if (k.m) k.m.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; });
    k.r14b = bb; return bb;
  }
  function rotB(bb, name, ax, ay, az, ang) {
    var b = bb[name]; if (!b || !ang) return;
    _q2.setFromAxisAngle(_v.set(ax, ay, az), ang);
    b.quaternion.premultiply(_q2);
  }
  function applyBoardHit(view, st) {
    if (!BH_ON || !st || !st.bh || !view.pl) return;
    for (var i = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), i < 12; i++) {
      var b = st.bh[i]; if (!b || !b.t) continue;
      var k = view.pl[i] && view.pl[i].userData.sk; if (!k || k.gk) continue; if (k.fightMute184 && window.BHFM184.gate(k, 'board')) continue;
      var bb = bonesOf(k); if (!bb) continue;
      var t = b.t, u, slam, shove;
      if (t <= BH_IMPACT) { slam = t / BH_IMPACT; shove = 0; }
      else if (t <= BH_SLAM) { slam = 1; shove = 0; }
      else if (t < BH_END) { slam = 1 - (t - BH_SLAM) / (BH_END - BH_SLAM); shove = (t - BH_SLAM) / (BH_END - BH_SLAM); }
      else { slam = 0; shove = 1; if (t > BH_END + .2) continue; }
      var dir = b.dir || 'Front', sL = dir === 'Left' ? 1 : dir === 'Right' ? -1 : 0;
      var front = dir === 'Front' ? 1 : dir === 'Back' ? -1 : 0;
      // brace into the boards, squash at impact, shove back out
      rotB(bb, 'Spine1', 1, 0, 0, (-.55 * front + .12 * Math.abs(sL)) * slam + .28 * front * shove);
      rotB(bb, 'Spine2', 1, 0, 0, (-.35 * front) * slam);
      rotB(bb, 'Hips', 1, 0, 0, (.22 * front) * slam);
      rotB(bb, 'Spine1', 0, 0, 1, sL * .7 * slam - sL * .35 * shove);
      rotB(bb, 'Head', 1, 0, 0, -.25 * front * slam);
      rotB(bb, 'Shoulder_L', 1, 0, 0, (-.5 - .2 * slam) * (front >= 0 ? 1 : .4));
      rotB(bb, 'Shoulder_R', 1, 0, 0, (-.45 - .15 * slam) * (front >= 0 ? 1 : .4));
      rotB(bb, 'Arm_L', 0, 0, 1, .35 * slam);
      rotB(bb, 'Arm_R', 0, 0, 1, -.3 * slam);
      if (b.slide) rotB(bb, 'Hips', 0, 0, 1, sL * .25 * slam);
      if (b.glass && t > BH_SLAM) {
        rotB(bb, 'Spine1', 1, 0, 0, -1.1 * front * Math.min(1, (t - BH_SLAM) / .25));
        rotB(bb, 'Head', 1, 0, 0, -.6 * front);
      }
    } if (window.BHFM184.pending) window.BHFM184.end();
  }
  function applyCele(view, st) {
    if (!st || !view.pl) return;
    var team = st.cel, linger = !!(view.rep && view.rep.t < (view.rep.wait || 0));
    var on = (st.pg || linger || st.msg === 'GOAL!') && team != null;
    if (!on) return;
    for (var i = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), i < 12; i++) {
      var k = view.pl[i] && view.pl[i].userData.sk; if (!k || k.gk) continue; if (k.fightMute184 && window.BHFM184.gate(k, 'celebration')) continue;
      var bb = bonesOf(k); if (!bb) continue;
      var mine = B.TR && B.TR[i] && B.TR[i].t === team;
      if (mine) {
        // Cheer: hands up
        rotB(bb, 'Shoulder_L', 1, 0, 0, -1.35);
        rotB(bb, 'Shoulder_R', 1, 0, 0, -1.35);
        rotB(bb, 'Arm_L', 0, 0, 1, .45);
        rotB(bb, 'Arm_R', 0, 0, 1, -.45);
        rotB(bb, 'ForeArm_L', 0, 1, 0, -.2);
        rotB(bb, 'ForeArm_R', 0, 1, 0, .2);
        rotB(bb, 'Spine1', 1, 0, 0, -.15);
        rotB(bb, 'Head', 1, 0, 0, -.12);
      } else {
        // Sad: head down, arms slack
        rotB(bb, 'Spine1', 1, 0, 0, .28);
        rotB(bb, 'Head', 1, 0, 0, .45);
        rotB(bb, 'Shoulder_L', 1, 0, 0, .25);
        rotB(bb, 'Shoulder_R', 1, 0, 0, .25);
        rotB(bb, 'Arm_L', 0, 0, 1, .2);
        rotB(bb, 'Arm_R', 0, 0, 1, -.2);
      }
    } if (window.BHFM184.pending) window.BHFM184.end();
  }

  // ---- 17. disc puck visual: support height, pn-driven tilt, 2–6 frame flatten already in sim ----
  function orientPuck(view, st) {
    var pk = view.puck; if (!pk || !st || !st.p) return;
    var n = st.pn || [0, 0, 1];
    var z = st.z || 0;
    var sup = support(n);
    // Three.js Y is height; L3(x,y,h) = (y, h, x)
    pk.position.set(st.p[1], sup + z, st.p[0]);
    // local +Y (cylinder axis) → game normal (nx, ny, nz) → Three (ny, nz, nx)
    var up = _v.set(n[1], n[2], n[0]);
    if (up.lengthSq() < 1e-8) up.set(0, 1, 0);
    else up.normalize();
    _q2.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    if (st.c >= 0 && st.a && st.a[st.c] != null) {
      // yaw the flat disc with the carrier
      _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), st.a[st.c]);
      _q2.multiply(_q);
    }
    pk.quaternion.copy(_q2);
  }

  // ---- 15 + 16. linger, longer first/second replay, wider cams ----
  function stretchSegs(segs) {
    if (!segs || segs.length < 2) return segs;
    var a = segs[0].slice(), b = segs[1].slice();
    var play0 = (a[1] - a[0]) / (a[2] || 1);
    var play0b = play0 * 1.5;                         // first replay 50% longer
    a[1] = a[0] + play0b * (a[2] || 1);
    var play1 = play0b + 3;                           // second = first + ~3 s
    b[1] = b[0] + play1 * (b[2] || 1);
    var out = [a, b];
    for (var i = 2; i < segs.length; i++) out.push(segs[i].slice());
    return out;
  }
  function widenShot(kind, cam, look) {
    if (!cam || !look) return;
    var dx = cam.x - look.x, dy = cam.y - look.y, dz = cam.z - look.z;
    var k = kind === 'top' ? 1.10 : 1.08;            // top-down 10% less close; others a little wider
    cam.x = look.x + dx * k;
    cam.y = look.y + dy * k;
    cam.z = look.z + dz * k;
    if (kind === 'top' && cam.y < .55) cam.y = Math.max(cam.y, .55);
  }


  // ---- 18. scrimmage reel: after a 15 s+ live stretch, top 3 distinct highlights, slow-mo ----
  var HLKex = {
    shot: [4.2, 'HARD SHOT'],
    padsave: [5.2, 'PAD SAVE'],
    save: [4.2, 'BIG SAVE'],
    knock: [4.6, 'STICK KNOCKOUT'],
    air: [3.6, 'AIRBORNE'],
    popup: [3.6, 'AIRBORNE'],
    miss: [3.8, 'NEAR MISS'],
    rattle: [12, 'OFF THE POST AND IN'],
    netoff: [7.8, 'NET KNOCK-OFF'],
    tear: [7.2, 'NET TORN OFF'],
    steal: [5, 'INTERCEPTION'],
    chain: [6.2, 'PASSING PLAY'],
    scramble: [5.4, 'FACEOFF SCRAMBLE']
  };
  if (R3.HLK) {
    Object.keys(HLKex).forEach(function (k) { if (!R3.HLK[k]) R3.HLK[k] = HLKex[k]; });
  }
  var RAIL_KINDS = { onetimer: 1, shot: 1, padsave: 1, save: 1, glove: 1, miss: 1, rim: 1, goal: 1 };

  function ledgerBoost(view, c) {
    if (!c) return 0;
    var b = 0, clk = view.clock || 0, k = c.k;
    if (k === 'rattle') b += 8;
    if (k === 'goal' && view._lastOT && clk - view._lastOT < 2.4) b += 6;
    if (k === 'onetimer' && view._goalT && clk - view._goalT < 2.4) b += 6;
    if (k === 'bigcheck' || k === 'knockdown') b += 2;
    if (k === 'steal') b += 2;
    if (k === 'chain') b += 4;
    if (k === 'netoff' || k === 'tear') b += 5;
    if (k === 'scramble') b += 3;
    return b;
  }
  function noteLedger(view, st) {
    if (!view || !st) return;
    var clk = view.clock || 0, ev = st.ev || '';
    view._postHits = view._postHits || [];
    if (ev && ev !== view._ledEv && (ev === 'post' || ev === 'bar' || ev === 'mesh' || ev === 'rim')) {
      view._postHits.push(clk);
    }
    view._postHits = view._postHits.filter(function (t) { return clk - t < 2.8; });
    if (ev === 'onetimer' && ev !== view._ledEv) view._lastOT = clk;
    if (ev && ev.indexOf('goal') === 0 && ev !== view._ledEv) {
      view._goalT = clk;
      if (view._postHits.length >= 2) view._rattle = clk;
      if (view._chainAt && clk - view._chainAt < 3) view._chainGoal = clk;
    }
    if (ev === 'pass' && ev !== view._ledEv) {
      view._passes = view._passes || [];
      var ti = st.tk && st.tk[1] >= 0 ? st.tk[1] : st.c;
      var tm = (B.TR && ti >= 0 && B.TR[ti]) ? B.TR[ti].t : -1;
      view._passes.push({ t: clk, tm: tm });
      view._passes = view._passes.filter(function (p) { return clk - p.t < 4 && (tm < 0 || p.tm === tm || p.tm < 0); });
      var same = view._passes.filter(function (p) { return tm < 0 || p.tm === tm; });
      if (same.length >= 3) view._chainAt = clk;
    }
    if ((ev === 'popup' || ev === 'scramble') && ev !== view._ledEv && view._foT && clk - view._foT < 3.2) view._foScr = clk;
    if (st.msg === 'FACE OFF' || st.launch) view._foT = clk;
    if (st.rx && st.rx[0] !== view._ledRx && (st.rx[1] === 'netoff' || st.rx[1] === 'tear')) view._netoff = clk;
    if (st.rx) view._ledRx = st.rx[0];
    view._ledEv = ev;
  }


  function pickScrim(view, t0) {
    var C = (view.hl || []).filter(function (c) { return c && c.t >= t0 && c.F && c.F.length >= 10; });
    if (!C.length) return [];
    C = C.slice().sort(function (a, b) { return b.s - a.s; });
    var span = Math.max(15, (view.clock || 0) - t0);
    var gap = Math.max(2.4, Math.min(4.2, span / 5));
    function take(g) {
      var pick = [];
      C.forEach(function (c) {
        if (pick.length >= 3) return;
        var ok = pick.every(function (p) { return Math.abs(p.t - c.t) >= g; });
        if (ok) pick.push(c);
      });
      return pick;
    }
    var pick = take(gap);
    if (pick.length < 3) pick = take(Math.max(1.4, gap * .55));
    pick.sort(function (a, b) { return a.t - b.t; });
    return pick;
  }
  function startScrimReel(view) {
    var C = view._srQ;
    if (!SCRIM_ON || !C || !C.length) return false;
    if (view.rep || view.reelOn || view.im) return false;
    view._srQ = null;
    view.wrQ = C.slice();
    view.wrOn = true;
    if (view.wrNext) view.wrNext();
    return true;
  }
  function nearMiss(st) {
    if (!st || !st.p || st.c >= 0) return false;
    var GY = B.GY || .128, GW = B.GW || .07, L0 = B.L || L;
    var gy = st.p[1] < L0 / 2 ? GY : L0 - GY;
    var dy = Math.abs(st.p[1] - gy), dx = Math.abs(st.p[0] - .5);
    var sp = st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 0;
    return sp > 1.4 && dy < .08 && dx > GW && dx < GW + .06;
  }
  function isRush(F, team) {
    if (!F || F.length < 6) return false;
    var gy = team ? (B.L || L) - (B.GY || .128) : (B.GY || .128);
    var a = F[0].p, b = F[F.length - 1].p;
    if (!a || !b) return false;
    var toward = (a[1] - gy) * (a[1] - b[1]); // moved toward net if start was farther and we closed the gap
    var dy = Math.abs(b[1] - a[1]);
    return dy > .55 && toward > 0;
  }
  function hasKind(F, k) {
    if (!F) return false;
    for (var i = 0; i < F.length; i++) if (F[i].ev === k) return true;
    return false;
  }

  // ---- 20. rail-chase replay cam: low, above ice, lengthwise toward the net, loose puck follow ----
  function L3g(x, y, h) { return new THREE.Vector3(y, h || 0, x); }
  function railChase(view, kind, fr, Rp, dt, cut) {
    if (!fr || !fr.p || !view.G || !Rp) return false;
    var G = view.G, dir = Rp.dir != null ? Rp.dir : -1, gy = Rp.gy != null ? Rp.gy : (B.GY || .128);
    var P = function (x, y, h) { return G.localToWorld(L3g(x, y, h)); };
    var px = fr.p[0], py = fr.p[1], z = .01 + (fr.z || 0);
    var toNet = (py - gy) * (-dir);
    var back = toNet < 0 ? .14 : Math.max(.12, Math.min(.4, .15 + toNet * .38));
    if (toNet < .4) back = Math.max(.12, back * (.5 + Math.max(0, toNet) / .4 * .5));
    // rail X: lengthwise lane, eased toward the puck so a centre-line one-timer can pull the look
    if (cut || Rp._railX == null) {
      var lane = px;
      if (fr.u && B.TR && B.pos && Rp.team != null) {
        var xs = [];
        for (var i = 0; i < 12; i++) {
          if (!B.TR[i] || B.TR[i].t !== Rp.team || B.TR[i].k === 'G') continue;
          var q = B.pos(B.TR[i], fr.u[i]);
          xs.push(q[0]);
        }
        if (xs.length >= 2) {
          xs.sort(function (a, b) { return Math.abs(a - px) - Math.abs(b - px); });
          lane = (xs[0] + xs[1]) * .5;
        }
      }
      Rp._railX = 0.5 + (lane - 0.5) * 0.7;
    } else {
      Rp._railX += (px - Rp._railX) * Math.min(1, (dt || .016) * 1.8);
    }
    var wantY = py - dir * back;
    if (dir < 0) wantY = Math.max(gy + .1, Math.min((B.L || L) - .08, wantY));
    else wantY = Math.min(gy - .1, Math.max(.08, wantY));
    var want = P(Rp._railX, wantY, .13);
    var look = P(px, py, Math.max(.008, z));
    var cam = view.persp;
    if (cut || !Rp.cs) { Rp.cs = { p: want.clone() }; Rp.ls = { p: look.clone() }; }
    else {
      var k = 1 - Math.exp(-(dt || .016) * 4.2);
      var lk = 1 - Math.exp(-(dt || .016) * 7.5); // look snaps faster than the rail, so it can turn onto a one-timer
      Rp.cs.p.lerp(want, k);
      Rp.ls.p.lerp(look, lk);
    }
    if (Rp.cs.p.y < .12) Rp.cs.p.y = .12;
    if (cam) {
      cam.position.copy(Rp.cs.p);
      cam.up.set(0, 1, 0);
      cam.lookAt(Rp.ls.p);
      cam.fov = 46;
      cam.updateProjectionMatrix();
    }
    return true;
  }

  function hook(R) {
    if (!R || R.__v0981) return; R.__v0981 = 1;
    var proto = R.prototype;

    var oBuild = proto.build;
    proto.build = function () {
      var r = oBuild ? oBuild.call(this) : undefined;
      addProcGlass(this);
      addHoloStrip(this);
      var self = this, n = 0;
      if (WRAP_ON) {
        var t = setInterval(function () {
          n++;
          if (self.arena && self.arena.userData && self.arena.userData.b975) {
            wrapGlass(self.arena); addHoloStrip(self); clearInterval(t);
          } else if (n > 240) { if (self.arena) wrapGlass(self.arena); addHoloStrip(self); clearInterval(t); }
        }, 50);
      } else {
        addHoloStrip(this);
      }
      return r;
    };

    var oPlace = proto.place;
    proto.place = function (st) {
      var r = oPlace ? oPlace.call(this, st) : undefined;
      orientPuck(this, st);
      return r;
    };

    var oGB = proto.glideBase;
    proto.glideBase = function (st) {
      var r = oGB ? oGB.call(this, st) : undefined;
      applyBoardHit(this, st);
      applyCele(this, st);
      return r;
    };

    var oGoal = proto.goal;
    proto.goal = function (team) {
      var r = oGoal ? oGoal.call(this, team) : undefined;
      var Rpl = this.rep;
      if (Rpl) {
        Rpl.wait = 5 + Math.random() * 3;             // linger on the live cam 5–8 s
        if (Rpl.segs && Rpl.segs.length) Rpl.segs = stretchSegs(Rpl.segs);
        if (Rpl.team == null) Rpl.team = team;
      }

      // 18: queue a scrimmage reel if this goal ended a 15 s+ stretch; 20: rail cam on one-timers/rushes
      if (SCRIM_ON) {
        var t0g = this.whT != null ? this.whT : (this.clock || 0) - 15;
        if ((this.clock || 0) - t0g > 15) {
          if (this.hlFlush) this.hlFlush(true);
          var Cg = pickScrim(this, t0g);
          if (Cg.length) this._srQ = Cg;
        }
      }
      if (Rpl && Rpl.segs && Rpl.segs.length) {
        var rush = isRush(Rpl.F, Rpl.team), ot = hasKind(Rpl.F, 'onetimer');
        if (rush || ot) {
          var si = 1;
          if (Rpl.segs[si] && Rpl.segs[si][3] === 'chase') si = 1;
          if (Rpl.segs[si]) Rpl.segs[si][3] = 'rail';
          else if (Rpl.segs[0]) Rpl.segs[0][3] = 'rail';
        }
      }

      return r;
    };

    var oShot = proto.shot;
    proto.shot = function (kind, fr, Rp, dt, cut) {
      if (kind === 'rail' || kind === 'railchase') {
        railChase(this, kind, fr, Rp, dt, cut);
        return;
      }
      if (oShot) oShot.call(this, kind, fr, Rp, dt, cut);
      var cam = this.persp, look = Rp && Rp.ls && Rp.ls.p;
      if (cam && look && Rp && Rp.cs && Rp.cs.p) {
        widenShot(kind, Rp.cs.p, look);
        cam.position.copy(Rp.cs.p);
        cam.up.set(0, 1, 0);
        cam.lookAt(look);
      } else if (cam && look) {
        widenShot(kind, cam.position, look);
        cam.up.set(0, 1, 0);
        cam.lookAt(look);
      }
    };

    var oHlEv = proto.hlEv;
    if (oHlEv) {
      proto.hlEv = function (st) {
        var e = oHlEv.call(this, st) || [];
        if (!st) return e;
        function has(k) { for (var i = 0; i < e.length; i++) if (e[i][0] === k) return true; return false; }
        var ev = st.ev || '', p = st.p ? st.p.slice() : [0, 0];
        var sp = st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 0;
        if ((ev === 'shot' || ev === 'slap') && sp >= 1.8 && !has('shot')) e.push(['shot', p]);
        if (ev === 'padsave' && !has('padsave')) e.push(['padsave', p]);
        if (ev === 'save' && !has('save') && !has('padsave') && !has('glove')) e.push(['save', p]);
        if (ev === 'knock' && !has('knock')) e.push(['knock', p]);
        if ((ev === 'popup' || ev === 'air') && !has('air') && !has('popup')) e.push(['air', p]);
        if ((st.z || 0) > .045 && (this._srZ || 0) <= .045 && st.c < 0 && !has('air')) e.push(['air', p]);
        this._srZ = st.z || 0;
        if (nearMiss(st) && ev !== 'goal' && !has('miss') && !has('post') && !has('bar') && !has('rim')) e.push(['miss', p]);
        noteLedger(this, st);
        var clk = this.clock || 0, p2 = p;
        if (this._rattle && clk - this._rattle < .2 && !has('rattle')) e.push(['rattle', p2]);
        if (this._chainAt && ev && ev.indexOf('goal') === 0 && clk - this._chainAt < 3 && !has('chain')) e.push(['chain', p2]);
        if (this._foScr && clk - this._foScr < .2 && !has('scramble')) e.push(['scramble', p2]);
        if (this._netoff && clk - this._netoff < .2 && !has('netoff') && !has('tear')) e.push([st.rx && st.rx[1] === 'tear' ? 'tear' : 'netoff', p2]);
        if (ev === 'steal' && !has('steal')) e.push(['steal', p2]);
        return e;
      };
    }

    var oWh = proto.whRec;
    if (oWh) {
      proto.whRec = function (st) {
        var t0 = this.whT, w0 = this.whN;
        var r = oWh.call(this, st);
        if (!SCRIM_ON || !st) return r;
        if (this.whN === w0) return r;
        var dur = (this.clock || 0) - (t0 || 0);
        var per = /^(END OF|OVERTIME|FINAL|TIED|SHOOTOUT)/.test(st.msg || '') || st.ev === 'period' || st.ov >= 0;
        if (per || st.msg === 'FIGHT!' || dur <= 15) return r;
        if (this.hlFlush) this.hlFlush(true);
        var C = pickScrim(this, t0 || 0);
        if (!C.length) return r;
        if (st.msg === 'GOAL!' || (this.rep && !this.rep.wr)) { this._srQ = C; return r; }
        this.wrQ = C.slice();
        this.wrOn = true;
        this.rep = this.clipRep(this.wrQ.shift(), RAIL_KINDS[C[0].k] ? 'rail' : 'side', false);
        if (this.rep) this.rep.wr = true;
        return r;
      };
    }

    var oClip = proto.clipRep;
    if (oClip) {
      proto.clipRep = function (c, slowCam, full) {
        if (c && RAIL_KINDS[c.k] && slowCam !== 'top') slowCam = 'rail';
        return oClip.call(this, c, slowCam, full);
      };
    }

    var oCineEnd = proto.cineEndRep;
    if (oCineEnd) {
      proto.cineEndRep = function (Rpl) {
        var r = oCineEnd.call(this, Rpl);
        startScrimReel(this);
        return r;
      };
    }

    var oHlAdd = proto.hlAdd;
    if (oHlAdd) {
      proto.hlAdd = function (c) {
        if (c) c.s = (c.s || 0) + ledgerBoost(this, c);
        return oHlAdd.call(this, c);
      };
    }

    var oStartReel = proto.startReel;
    proto.startReel = function (dur) {
      if (!REEL_ON) return false;
      this.hlFlush && this.hlFlush(true);
      var H = (this.hl || []).slice().sort(function (a, b) { return b.s - a.s; });
      this._hlBook = H.slice(0, 30);
      var pick = H.slice(0, 10);
      if (!pick.length) return oStartReel ? oStartReel.call(this, dur) : false;
      var best = pick[0];
      var rest = pick.slice(1).sort(function (a, b) { return a.t - b.t; });
      rest.push(best); // highest last, as the finale
      this.reelQ = rest;
      this.reelOn = true;
      this.reelDone = false;
      this.browseOn = false;
      this._hlIdx = 0;
      this._hlAutoI = 0;
      this._hlAutoN = rest.length;
      this.reelNext();
      return true;
    };

    var oReelNext = proto.reelNext;
    proto.reelNext = function () {
      var r = oReelNext ? oReelNext.call(this) : undefined;
      if (this.rep && this.reelOn) {
        if (!this.browseOn) this._hlAutoI = (this._hlAutoI || 0) + 1;
        var cur = this.rep;
        var book = this._hlBook || this.hl || [];
        for (var i = 0; i < book.length; i++) if (book[i] && cur && book[i].t === cur.t && book[i].k === cur.kind) { this._hlIdx = i; break; }
      }
      return r;
    };

    proto.playLedger = function (i) {
      var H = this._hlBook || this.hl || [];
      if (i < 0 || i >= H.length || !H[i]) return false;
      this.browseOn = true;
      this.reelOn = true;
      this.reelDone = false;
      this.reelQ = [];
      this._hlIdx = i;
      var c = H[i], cam = (typeof RAIL_KINDS !== 'undefined' && RAIL_KINDS[c.k]) ? 'rail' : 'side';
      this.rep = this.clipRep(c, cam, true);
      if (this.rep) this.rep.hl = true;
      return true;
    };


    var oRen = proto.render;
    proto.render = function (st, dt, opt) {
      this.clock = (this.clock || 0) + (dt || 0);
      if (!this._v0981Init) {
        this._v0981Init = 1;
        hookSfx();
        addProcGlass(this);
        addHoloStrip(this);
        if (this.arena && WRAP_ON) wrapGlass(this.arena);
      } else if (this.arena && WRAP_ON && !this.arena.userData.g981 && this.arena.userData.b975) {
        wrapGlass(this.arena);
      }
      holoStep(this, st, dt || 0);
      hapticTick(st);
      if (st && st.ev === 'padsave' && st.ev !== this._padEv) padThud();
      this._padEv = st && st.ev;
      if (st && st.bh && this.emit) {
        for (var i = 0; i < 12; i++) {
          var b = st.bh[i];
          if (b && b.glass && b.t > BH_SLAM && b.t < BH_SLAM + .08 && !b._sparked) {
            b._sparked = 1;
            var tr = B.TR && B.TR[i], u = st.u && st.u[i];
            if (tr && u != null && B.pos) {
              var q = B.pos(tr, u);
              this.emit(q[0], q[1], .08, 40, 0xdff4ff, .55, .6, 1);
            }
          }
        }
      }
      var out = oRen.call(this, st, dt, opt);
      if (SCRIM_ON && this._srQ && !this.rep && !this.reelOn && !this.im) startScrimReel(this);
      return out;
    };
  }

  hook(R3);
  if (root.BHT && root.BHT.R3) hook(root.BHT.R3.constructor);
  root.BH_V0981 = {
    hook: hook,
    flags: { holo: HOLO_ON, glasswrap: WRAP_ON, boardhit: BH_ON, haptic: HAP_ON, padsfx: PADSFX_ON, scrimreel: SCRIM_ON, reel: REEL_ON },
    STRIP_Y: STRIP_Y,
    slots: {
      BoardHit: ['Hockey_Pose_BoardHitFront_v01.blend', 'Hockey_Pose_BoardHitBack_v01.blend', 'Hockey_Pose_BoardHitLeft_v01.blend', 'Hockey_Pose_BoardHitRight_v01.blend'],
      GlassBreak: ['Hockey_Pose_GlassBreakFront_v01.blend', 'Hockey_Pose_GlassBreakBack_v01.blend', 'Hockey_Pose_GlassBreakLeft_v01.blend', 'Hockey_Pose_GlassBreakRight_v01.blend'],
      Cheer: 'Hockey_Pose_Cheer_v01.blend',
      Sad: 'Hockey_Pose_Sad_v01.blend',
      frames: '24 fps, frames 1–16; frame 1 start/contact, frame 5 peak slam, frames 5–16 shove back. Stick in Hand_R may be authored; game still allows knock-loose. Front = hit comes FROM the front. Do not import until Justin says they are animated. Expected JSON later: anim/poses_rig014_v01/HP_boardHitFront_v01.json (and Back/Left/Right, glassBreak*, cheer, sad).'
    }
  };
})(window);


/* ---- v0982.js ---- */
/* v0.9.82: mixed closer bar cine with the table always framed; bar darkened
   from the outside in (radial falloff on the room, not a post overlay);
   post-goal chill / light skate / drift, then a gradual gather for the faceoff;
   first-replay camera clamp (981 widenShot was compounding every frame);
   phone double-tap / pinch zoom lock.
   Built on v0.9.81. Do not overwrite earlier versioned sources.
   Flags: ?bardark=0  ?pgchill=0  ?repclamp=0  ?padzoom=0  ?cineorbit=0 */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D; if (!R3) return;
  var B = root.Bubble, L = (B && B.L) || 2;
  function qoff(n) { return new RegExp('[?&]' + n + '=0').test(location.search); }
  var BARDARK = !qoff('bardark'), PGCHILL = !qoff('pgchill');
  var REPCLAMP = !qoff('repclamp'), CINEORB = !qoff('cineorbit');
  var PADZOOM = !qoff('padzoom');

  function L3(x, y, h) { return new root.THREE.Vector3(y, h || 0, x); }

  // ---- 1. Distant bar cine: mix closer distances, always frame the table ----
  // v0.9.66 defaults were orbitR [6.5, 8.5], orbitH 2.0, look height -0.4, 300°.
  // The long y-radius plus a look point under the cabinet swung onto the end-wall
  // TV / pool table and left the bubble table a small side subject.
  var CINE = root.BubbleCINE;
  if (CINE && CINEORB) {
    CINE.orbitR = [4.2, 5.2];
    CINE.orbitH = 1.42;
    CINE.orbitDeg = 200;
  }

  function pickOrbit() {
    if (Math.random() < 0.55) {
      return { rx: 3.5 + Math.random() * 0.9, ry: 4.1 + Math.random() * 0.9, h: 1.12 + Math.random() * 0.28, lookH: 0.08, deg: 185 + Math.random() * 25 };
    }
    return { rx: 4.8 + Math.random() * 0.7, ry: 5.2 + Math.random() * 0.7, h: 1.42 + Math.random() * 0.28, lookH: 0.07, deg: 195 + Math.random() * 30 };
  }

  // Keep the camera in the bar around the table, short of the end-wall screen (~13.9)
  // and the far-side pool table. Look stays on the lit ice.
  function frameTable(view, cam, look) {
    if (!view || !view.G || !cam) return look;
    var G = view.G, loc = G.worldToLocal(cam.position.clone());
    // local = (game y, height, game x)
    var cy = L / 2, cx = 0.5;
    loc.x = Math.max(cy - 6.0, Math.min(cy + 6.0, loc.x));
    loc.z = Math.max(cx - 6.2, Math.min(cx + 6.2, loc.z));
    loc.y = Math.max(0.35, Math.min(3.2, loc.y));
    cam.position.copy(G.localToWorld(loc));
    if (!look) look = G.localToWorld(L3(0.5, L / 2, 0.08));
    else {
      var ll = G.worldToLocal(look.clone());
      // if the look has drifted off the table toward a wall prop, pull it back
      if (Math.abs(ll.x - cy) > 1.2 || Math.abs(ll.z - cx) > 1.1) {
        ll.x = cy + (ll.x - cy) * 0.15;
        ll.z = cx + (ll.z - cx) * 0.15;
      }
      ll.y = Math.max(0.02, ll.y);
      look = G.localToWorld(ll);
    }
    cam.up.set(0, 1, 0);
    cam.lookAt(look);
    return look;
  }

  // ---- Replay camera: 981 called widenShot (×1.08 / ×1.10) every frame on
  // the persistent Rp.cs.p. camLim could not pull back faster than the 8–10%
  // push, so over the 50%-longer first angle the camera ran away to infinity
  // and the world shrank to a pinprick. The second angle starts with cut=true
  // and resets cs, which is why it usually looked fine. ----
  var WIDEN = { top: 1.10, other: 1.08 };
  var MAX_REP_DIST = 3.8;     // ice-level replay shots
  var MAX_CINE_DIST = 9.5;    // distant bar orbit
  var MAX_FOV = 68, MIN_FOV = 24;

  function dist3(a, b) {
    var dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  function scaleOff(cam, look, k) {
    if (!cam || !look || !(k > 0)) return;
    cam.x = look.x + (cam.x - look.x) * k;
    cam.y = look.y + (cam.y - look.y) * k;
    cam.z = look.z + (cam.z - look.z) * k;
  }
  function clampDist(cam, look, maxD) {
    if (!cam || !look) return;
    var d = dist3(cam, look);
    if (d > maxD && d > 1e-6) scaleOff(cam, look, maxD / d);
  }
  function clampFov(cam) {
    if (!cam) return;
    if (cam.fov > MAX_FOV) cam.fov = MAX_FOV;
    if (cam.fov < MIN_FOV) cam.fov = MIN_FOV;
    if (cam.updateProjectionMatrix) cam.updateProjectionMatrix();
  }
  function clampReplayCam(view, Rp, mode) {
    if (!REPCLAMP || !view) return;
    var cam = view.persp, look = (Rp && Rp.ls && Rp.ls.p) || (view.focusPt);
    if (!cam) return;
    var cine = mode === 'cine' || (Rp && Rp.cine);
    clampDist(cam.position, look, cine ? MAX_CINE_DIST : MAX_REP_DIST);
    if (Rp && Rp.cs && Rp.cs.p) clampDist(Rp.cs.p, look, cine ? MAX_CINE_DIST : MAX_REP_DIST);
    clampFov(cam);
    if (look) { cam.up.set(0, 1, 0); cam.lookAt(look); }
  }

  // ---- 2. Bar darker from the outside in (room meshes only) ----
  function afterRoom(view) {
    if (!BARDARK || !view || !view.room || view._barDark) return;
    var THREE = root.THREE; if (!THREE) return;
    var uC = { value: new THREE.Vector3(L / 2, 0, 0.5) };
    var uR0 = { value: 2.35 }, uR1 = { value: 10.4 }, uEdge = { value: 0.11 };
    view._barU = { uC: uC, uR0: uR0, uR1: uR1, uEdge: uEdge };
    view.room.traverse(function (o) {
      if (o.isLight) return;
      if (o.isSprite && o.material) {
        var sm = o.material, base = sm.color ? sm.color.clone() : new THREE.Color(0xffffff);
        o.userData.barBase = base;
        o.onBeforeRender = function () {
          var w = o.getWorldPosition(new THREE.Vector3());
          var d = Math.hypot(w.x - uC.value.x, w.z - uC.value.z);
          var t = d <= uR0.value ? 1 : d >= uR1.value ? 0 : 1 - (d - uR0.value) / (uR1.value - uR0.value);
          t = t * t * (3 - 2 * t);
          var f = uEdge.value + (1 - uEdge.value) * t;
          sm.color.copy(base).multiplyScalar(f);
        };
        return;
      }
      if (!o.isMesh || !o.material) return;
      var orig = o.material, col = orig.color ? orig.color.clone() : new THREE.Color(0x221108);
      var mat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: col },
          uC: uC, uR0: uR0, uR1: uR1, uEdge: uEdge,
          uOp: { value: orig.opacity != null ? orig.opacity : 1 },
          uMap: { value: orig.map || null },
          uUseMap: { value: orig.map ? 1 : 0 }
        },
        transparent: !!orig.transparent || (orig.opacity != null && orig.opacity < 1),
        depthWrite: orig.depthWrite !== false,
        side: orig.side != null ? orig.side : THREE.FrontSide,
        lights: false,
        vertexShader: 'varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: 'uniform vec3 uColor,uC; uniform float uR0,uR1,uEdge,uOp,uUseMap; uniform sampler2D uMap; varying vec3 vW; varying vec2 vUv; void main(){ float d = length(vW.xz - uC.xz); float f = mix(uEdge, 1.0, smoothstep(uR1, uR0, d)); vec3 c = uColor; if (uUseMap > 0.5) c *= texture2D(uMap, vUv).rgb; gl_FragColor = vec4(c * f, uOp); }'
      });
      if (orig.map) { mat.uniforms.uMap.value = orig.map; mat.uniforms.uUseMap.value = 1; }
      o.material = mat;
    });
    view._barDark = 1;
  }
  function updateBarCenter(view) {
    if (!view || !view._barU || !view.G) return;
    view._barU.uC.value.copy(view.G.localToWorld(new root.THREE.Vector3(L / 2, 0, 0.5)));
  }

  // ---- 3. Post-goal loco: standing chill, light SkateSlow, floating, then gather ----
  function isLinger(view) {
    return !!(view && view.rep && view.rep.t < (view.rep.wait || 0) && !view.rep.cine);
  }
  function boneMap(k) {
    var m = {}, rootO = k && (k.m || k.g);
    if (!rootO || !rootO.traverse) return m;
    rootO.traverse(function (o) { if (o && o.name) m[o.name] = o; });
    return m;
  }
  function applyBones(k, bones) {
    if (!k || !bones) return;
    var bb = boneMap(k), n, b, a;
    for (n in bones) {
      b = bb[n]; a = bones[n];
      if (!b || !a || !b.quaternion) continue;
      b.quaternion.set(a[0], a[1], a[2], a[3]);
    }
  }
  function prepPgLoco(view, st) {
    if (!PGCHILL || !st || !st.pg || isLinger(view)) return;
    var sim = root.BHT && root.BHT.sim;
    view._pgStyle = view._pgStyle || [];
    view.r14V = view.r14V || [];
    for (var i = 0; i < 12; i++) {
      var k = view.pl && view.pl[i] && view.pl[i].userData.sk;
      if (!k || k.gk) continue;
      if (view._pgStyle[i] == null) view._pgStyle[i] = i % 3; // 0 idle, 1 tense, 2 slow
      var style = view._pgStyle[i];
      var len = (B.TR && B.TR[i] && B.TR[i].len) || 1;
      var v = style === 2 ? 0.30 : 0;          // just inside the slow band, never fast
      view.r14V[i] = v;
      if (sim && sim.lu) sim.lu[i] = v / len;
      if (sim && sim.fg && sim.fg(i) && sim.mv) sim.mv[i] = 0;
    }
  }
  function restorePgPose(view, st) {
    if (!PGCHILL || !st || !st.pg || isLinger(view)) return;
    for (var i = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), i < 12; i++) {
      var k = view.pl && view.pl[i] && view.pl[i].userData.sk;
      if (!k || k.gk) continue; if (k.fightMute184 && window.BHFM184.gate(k, 'goalLocomotion')) continue;
      var P = k.r14Pose, Loco = view.r14Loco && view.r14Loco[i];
      if (Loco && (Loco.to === 'skateFast' || Loco.name === 'skateFast')) {
        Loco.to = view._pgStyle && view._pgStyle[i] === 2 ? 'skateSlow' : (view._pgStyle[i] === 1 ? 'tenseGlide' : 'idleGlide');
        Loco.band = Loco.to === 'skateSlow' ? 'slow' : 'hold';
        Loco.rate = Loco.to === 'skateSlow' ? 0.45 : 0;
      }
      if (P && P.A && P.A.bones) {
        applyBones(k, P.A.bones);
        if (P.B && P.tw > 0 && P.B.bones) {
          var bb = boneMap(k), n, b, a, t = P.tw, q = new root.THREE.Quaternion(), q2 = new root.THREE.Quaternion();
          for (n in P.B.bones) {
            b = bb[n]; a = P.B.bones[n];
            if (!b || !a) continue;
            q.copy(b.quaternion); q2.set(a[0], a[1], a[2], a[3]);
            if (q.dot(q2) < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w);
            q.slerp(q2, t); b.quaternion.copy(q);
          }
        }
      }
    } if (window.BHFM184.pending) window.BHFM184.end();
  }

  // ---- Phone zoom lock (pad page). Does not hook visibility / blur / music. ----
  function installPadZoom() {
    if (!PADZOOM || root.__BH_PADZOOM) return;
    var onPad = /pad[_v.]/i.test(location.pathname) || !!root.ZTP_TABLE;
    if (!onPad) return;
    root.__BH_PADZOOM = 1;
    var META = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
    function meta() {
      var m = document.querySelector('meta[name=viewport]');
      if (!m) { m = document.createElement('meta'); m.name = 'viewport'; (document.head || document.documentElement).appendChild(m); }
      m.setAttribute('content', META);
    }
    function reset() {
      meta();
      try { document.documentElement.style.zoom = '1'; } catch (e) {}
      try { window.scrollTo(0, 0); } catch (e2) {}
    }
    function maybe() { var vv = window.visualViewport; if (vv && vv.scale > 1.001) reset(); }
    function pd(e) { e.preventDefault(); }
    meta();
    document.addEventListener('dblclick', pd, { capture: true });
    document.addEventListener('gesturestart', pd, { capture: true, passive: false });
    document.addEventListener('gesturechange', pd, { capture: true, passive: false });
    document.addEventListener('gestureend', pd, { capture: true, passive: false });
    document.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches.length > 1) e.preventDefault();
    }, { capture: true, passive: false });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', maybe);
      window.visualViewport.addEventListener('scroll', maybe);
    }
    window.addEventListener('resize', maybe);
    setInterval(maybe, 400);
  }
  try { installPadZoom(); } catch (e) {}

  function hook(R) {
    if (!R || R.__v0982) return; R.__v0982 = 1;
    var proto = R.prototype;

    var oBuild = proto.build;
    proto.build = function () {
      var r = oBuild ? oBuild.call(this) : undefined;
      afterRoom(this);
      return r;
    };

    var oGB = proto.glideBase;
    proto.glideBase = function (st) {
      prepPgLoco(this, st);
      var r = oGB ? oGB.call(this, st) : undefined;
      restorePgPose(this, st);
      if (!(st && st.pg)) this._pgStyle = null;
      return r;
    };

    // Undo 981's per-frame widen before camLim, then let 981 apply it once.
    // During a cut, cs is rebuilt from `want`, so leave it. After the last
    // source frame (held tail / 50% longer first angle) the same once-wide
    // framing is held instead of extrapolating out.
    var oShot = proto.shot;
    proto.shot = function (kind, fr, Rp, dt, cut) {
      if (REPCLAMP && Rp && Rp.cs && Rp._widK && !cut && kind !== 'rail' && kind !== 'railchase') {
        var look0 = Rp.ls && Rp.ls.p;
        if (look0) scaleOff(Rp.cs.p, look0, 1 / Rp._widK);
        Rp._widK = 0;
      }
      if (oShot) oShot.call(this, kind, fr, Rp, dt, cut);
      if (REPCLAMP && Rp && kind !== 'rail' && kind !== 'railchase') {
        Rp._widK = kind === 'top' ? WIDEN.top : WIDEN.other;
      } else if (Rp) {
        Rp._widK = 0;
      }
      clampReplayCam(this, Rp, 'shot');
    };

    var oStep = proto.cineStep;
    if (oStep) {
      proto.cineStep = function (Rp, st, dt, W, H) {
        if (CINEORB && Rp && Rp.cine && !Rp._orb982) Rp._orb982 = pickOrbit();
        var C = root.BubbleCINE, prev = null;
        if (C && Rp && Rp._orb982) {
          prev = { orbitR: C.orbitR, orbitH: C.orbitH, orbitDeg: C.orbitDeg };
          C.orbitR = [Rp._orb982.rx, Rp._orb982.ry];
          C.orbitH = Rp._orb982.h;
          C.orbitDeg = Rp._orb982.deg;
        }
        var out = oStep.call(this, Rp, st, dt, W, H);
        if (prev && C) { C.orbitR = prev.orbitR; C.orbitH = prev.orbitH; C.orbitDeg = prev.orbitDeg; }
        var cam = this.persp, zone = Rp && Rp.zone, G = this.G;
        if (CINEORB && cam && G && Rp && (zone === 'orbit' || zone === 'zoom')) {
          var o = Rp._orb982 || { lookH: 0.08 };
          var look = Rp.ls && Rp.ls.p;
          if (look) {
            var ll = G.worldToLocal(look.clone());
            if (zone === 'orbit') ll.y = o.lookH;
            else ll.y = Math.max(ll.y, o.lookH * 0.5);
            look = G.localToWorld(ll);
            Rp.ls.p.copy(look);
          }
          look = frameTable(this, cam, look || (Rp.ls && Rp.ls.p));
          if (look && Rp.ls) Rp.ls.p.copy(look);
          if (Rp.cs && Rp.cs.p) Rp.cs.p.copy(cam.position);
        }
        clampReplayCam(this, Rp, 'cine');
        return out;
      };
    }

    var oCS = proto.cineShot;
    if (oCS) {
      proto.cineShot = function (sh, u, f) {
        var s = oCS.call(this, sh, u, f);
        if (!s || !sh) return s;
        if (sh.n === 'bar') {
          if (sh._bar982 == null) sh._bar982 = Math.random() < 0.5 ? 0.46 + Math.random() * 0.16 : 0.72 + Math.random() * 0.5;
          s.p[0] = -sh._bar982;
          s.p[2] = Math.max(0.18, Math.min(0.62, s.p[2] + (sh._bar982 - 0.62) * 0.15));
          s.l[2] = Math.max(0.03, s.l[2]);
          s.fov = sh._bar982 < 0.62 ? 38 : 36;
        }
        // never let a live cine look wander off the table toward a wall prop
        if (s.l) {
          s.l[0] = 0.5 + (s.l[0] - 0.5) * 0.85;
          if (s.l[1] < 0.15) s.l[1] = 0.15;
          if (s.l[1] > L - 0.15) s.l[1] = L - 0.15;
        }
        return s;
      };
    }

    var oRen = proto.render;
    proto.render = function (st, dt, opt) {
      if (this.room && !this._barDark) afterRoom(this);
      updateBarCenter(this);
      var out = oRen ? oRen.call(this, st, dt, opt) : undefined;
      if (this.rep && this.persp) clampReplayCam(this, this.rep, this.rep.cine ? 'cine' : 'shot');
      return out;
    };
  }

  hook(R3);
  if (root.BHT && root.BHT.R3) hook(root.BHT.R3.constructor);
  root.BH_V0982 = {
    hook: hook,
    WIDEN: WIDEN,
    MAX_REP_DIST: MAX_REP_DIST,
    MAX_CINE_DIST: MAX_CINE_DIST,
    scaleOff: scaleOff,
    clampDist: clampDist,
    dist3: dist3
  };
})(window);


/* ---- v0983.js ---- */
/* v0.9.83: Bubble Hockey rink-board ads from ZTPSponsors.
   Empty slots: gold-on-black "Your business here". ?sponsors=0 hides the boards
   (including the older hard-coded text). Red Deer Rich is not wired here —
   see sponsors_v01.json docs for the get('red-deer-rich','board-property') hook.
   ?shot=boards parks a still camera on the near long-side board (dev captures). */
(function (root) {
  'use strict';
  var OFF = /[?&]sponsors=0(?:&|$)/.test(location.search);
  var SHOT = /[?&]shot=boards(?:&|$)/.test(location.search);
  var NEW_H = 0.04954, AD_H = NEW_H * 0.88, AD_Z = NEW_H * 0.5, AD_W = 0.85, AD_W_END = 0.56;
  var CW = 640, CH = 56;
  function L3(x, y, h) { return new THREE.Vector3(y, h || 0, x); }
  function iceL() { return (root.Bubble && root.Bubble.L) || 2; }
  function placeOf(m, L) {
    var x = m.position.z, y = m.position.x;
    if (x < 0.5 && Math.abs(y - L / 2) < 0.25) return 'long-near';
    if (x >= 0.5 && Math.abs(y - L / 2) < 0.25) return 'long-far';
    if (y < L / 2) return 'end-south';
    return 'end-north';
  }
  function makePlane(place, L) {
    var w = (place === 'end-south' || place === 'end-north') ? AD_W_END : AD_W;
    var m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, AD_H),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthWrite: true, color: 0xffffff })
    );
    if (place === 'long-near') {
      m.position.copy(L3(0.028, L / 2, AD_Z));
      m.rotation.y = 0;
    } else if (place === 'long-far') {
      m.position.copy(L3(0.972, L / 2, AD_Z));
      m.rotation.y = Math.PI;
    } else if (place === 'end-south') {
      m.position.copy(L3(0.5, 0.028, AD_Z));
      m.rotation.y = -Math.PI / 2;
    } else {
      m.position.copy(L3(0.5, L - 0.028, AD_Z));
      m.rotation.y = Math.PI / 2;
    }
    m.renderOrder = 2;
    m.userData.ztpPlace = place;
    return m;
  }
  function applySlot(m, slot) {
    var cv = document.createElement('canvas');
    cv.width = CW; cv.height = CH;
    var S = root.ZTPSponsors;
    var done = S && S.paint ? S.paint(cv, slot) : Promise.resolve(cv);
    return Promise.resolve(done).then(function () {
      var tx = new THREE.CanvasTexture(cv);
      tx.anisotropy = 4;
      tx.needsUpdate = true;
      if (m.material && m.material.map) m.material.map.dispose();
      if (!m.material || m.material === m._shared) {
        m.material = new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide, depthWrite: true });
      } else {
        m.material.map = tx;
        m.material.needsUpdate = true;
      }
      m.userData.ztpSlot = slot ? slot.id : null;
      m.userData.ztpLink = slot && slot.link ? slot.link : '';
    });
  }
  function hideAds(R) {
    var ads = R.ads || [];
    ads.forEach(function (m) {
      if (m.parent) m.parent.remove(m);
      m.visible = false;
    });
    R.ads = [];
  }
  function apply(R) {
    if (!R || R.phone || OFF) { if (R && OFF) hideAds(R); return; }
    var S = root.ZTPSponsors;
    var list = S && S.get ? S.get('bubble-hockey', 'rink-board') : [];
    var L = iceL();
    var G = R.G;
    if (!R.ads) R.ads = [];
    var byPlace = {};
    R.ads.forEach(function (m) { byPlace[m.userData.ztpPlace || placeOf(m, L)] = m; });
    var want = list.length ? list : [
      { place: 'long-near' }, { place: 'long-far' },
      { place: 'end-south' }, { place: 'end-north' }
    ];
    want.forEach(function (slot) {
      var place = slot.place;
      if (!place) return;
      var m = byPlace[place];
      if (!m) {
        m = makePlane(place, L);
        if (G) G.add(m);
        R.ads.push(m);
        byPlace[place] = m;
      } else {
        m.visible = true;
        m.position.y = AD_Z;
      }
      applySlot(m, slot);
    });
    if (SHOT) root.ZTP_SHOT_BOARDS = 1;
  }
  function parkCam(R) {
    if (!R || !R.gl || !R.scene) return false;
    var L = iceL();
    var cam = R._ztpShotCam;
    if (!cam) {
      cam = R._ztpShotCam = new THREE.PerspectiveCamera(38, 16 / 9, 0.01, 40);
    }
    var el = R.gl.domElement;
    var w = el.width || el.clientWidth || 1280, h = el.height || el.clientHeight || 720;
    cam.aspect = w / h || 16 / 9;
    cam.fov = 38;
    cam.position.set(L / 2, 0.18, 0.36);
    cam.lookAt(L / 2, AD_Z, 0.028);
    cam.updateProjectionMatrix();
    R.gl.render(R.scene, cam);
    return true;
  }
  function hook(R) {
    if (!R || !R.prototype || R.prototype._ztp983) return;
    R.prototype._ztp983 = true;
    var oAds = R.prototype.buildAds;
    R.prototype.buildAds = function () {
      if (oAds) oAds.call(this);
      if (OFF) { hideAds(this); return; }
      var self = this;
      var go = function () { apply(self); };
      go();
      if (root.ZTPSponsors && root.ZTPSponsors.ready) {
        root.ZTPSponsors.ready().then(go);
        if (root.ZTPSponsors.onUpdate) root.ZTPSponsors.onUpdate(go);
      }
    };
    if (SHOT) {
      var oRender = R.prototype.render;
      R.prototype.render = function (st, dt, opt) {
        if (oRender) oRender.apply(this, arguments);
        if (this.ads && this.ads.length) parkCam(this);
      };
      root.ZTP_parkBoardCam = function () {
        var inst = root.BHT && root.BHT.R3;
        return inst ? parkCam(inst) : false;
      };
    }
  }
  var R3 = root.Bubble3D;
  if (R3) hook(R3);
  if (root.BHT && root.BHT.R3) hook(root.BHT.R3.constructor);
  root.ZTP983 = { hook: hook, apply: apply, off: OFF };
})(window);


/* ---- v0989.js ---- */
/* v0.9.89: fix the v0.9.88 startup crash and keep the BoardHitFront clip.
   Cause: v0988.js hooked Bubble3D.place to yaw a skater into the boards, but did
   not return the puck position array place() already returned. view3d_v0966.js
   render line 319-321 does `var pp = this.place(show)` then `pp[0]`. When pp is
   undefined, Firefox reports: "TypeError: can't access property 0, pp is undefined
   (line 321)". Chromium would throw "Cannot read properties of undefined (reading '0')".
   The rink could still draw behind the error banner because place() itself ran.
   This file returns that array, and guards board-hit / pose code so missing clip
   or pose data cannot hard-fail startup.
   Playback and flags are the same as v0.9.88 (?boardhit=0, ?bh=0, ?bhtest=1, ?bhdemo=1). */
(function (root) {
  'use strict';
  var B = root.Bubble;
  var qoff = function (n) { return new RegExp('[?&]' + n + '=0(?:&|$)').test(location.search || ''); };
  var qon = function (n) { return new RegExp('[?&]' + n + '=1(?:&|$)').test(location.search || ''); };
  var BH_ON = !qoff('boardhit') && !qoff('bh');
  var BH_TEST = qon('bhtest') || /[?&]boardhit=test(?:&|$)/.test(location.search || '');
  var BH_DEMO = qon('bhdemo');
  var FPS = 24, IN = 5 / 24, OUT = 5 / 24, F0 = 1, IMPACT = 2, FN = 16;
  var PLAY = IN + (FN - IMPACT) / FPS;
  var DIR = 'anim/v02/', FILE = 'HP_BoardHitFront_v02.json';
  var SKIP = /^(Root|AX_|IKC_|POLE_|IK_|MCH_(Ball|FootIK|Heel|Tip|ToeIK|Lead|IKT|HandTwist))/;
  var LEGS = /^(Thigh|Shin|Foot|Toe|IK_Thigh|IK_Shin|IKC_Foot|POLE_Leg|MCH_(Heel|Tip|Ball|FootIK|ToeIK))/;
  var NEAR = BH_TEST ? .22 : .12, OUTDOT = BH_TEST ? 0 : .08;
  var _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _e = new THREE.Euler();
  var CLIP = null, CLIP_LOAD = 0;

  function loadClip() {
    if (CLIP || CLIP_LOAD || !BH_ON) return;
    CLIP_LOAD = 1;
    fetch(DIR + FILE + '?b=989').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.frames) { console.warn('[v0989] BoardHitFront_v02 missing'); return; }
      CLIP = j;
      root.BH_BOARDHIT_CLIPS = root.BH_BOARDHIT_CLIPS || {};
      root.BH_BOARDHIT_CLIPS.Front = j;
      root.BH_BOARDHIT_CLIPS.HP_BoardHitFront_v02 = j;
      console.log('[v0989] BoardHitFront_v02 on (' + j.n + ' frames, impact f' + (j.impact || 2) + ')');
    }).catch(function (e) { console.warn('[v0989] BoardHitFront_v02 failed', e); });
  }

  function boneMap(k) {
    var bb = (k.lb && k.lb.b) || k.r14b;
    if (!bb) { bb = {}; k.m && k.m.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); k.r14b = bb; if (k.lb) k.lb.b = bb; }
    return bb;
  }

  function cogOf(bones) {
    var a = bones && bones.COG; if (!a || a.length < 7) return null;
    return { q: [a[0], a[1], a[2], a[3]], t: [a[4], a[5], a[6]] };
  }

  function copyMap(m) {
    var o = {}, n;
    if (!m) return o;
    for (n in m) if (m[n] && m[n].slice) o[n] = m[n].slice();
    return o;
  }

  function blendPose(A, B, t) {
    if (!A) return B;
    if (!B || !(t > 0)) return { bones: copyMap(A.bones), stick: copyMap(A.stick), cog: A.cog ? { q: A.cog.q.slice(), t: A.cog.t.slice() } : cogOf(A.bones) };
    if (t >= 1) return { bones: copyMap(B.bones), stick: copyMap(B.stick), cog: B.cog ? { q: B.cog.q.slice(), t: B.cog.t.slice() } : cogOf(B.bones) };
    var bones = {}, stick = {}, keys = {}, sk = {}, n, va, vb, qa, qb, s;
    if (A.bones) for (n in A.bones) keys[n] = 1;
    if (B.bones) for (n in B.bones) keys[n] = 1;
    for (n in keys) {
      va = (A.bones && A.bones[n]) || (B.bones && B.bones[n]); vb = (B.bones && B.bones[n]) || va;
      qa = _q.set(va[0], va[1], va[2], va[3]); qb = _q2.set(vb[0], vb[1], vb[2], vb[3]);
      if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w);
      qa.slerp(qb, t);
      s = [qa.x, qa.y, qa.z, qa.w];
      if (va.length > 4 || vb.length > 4) {
        s.push((va[4] || 0) + ((vb[4] || 0) - (va[4] || 0)) * t,
               (va[5] || 0) + ((vb[5] || 0) - (va[5] || 0)) * t,
               (va[6] || 0) + ((vb[6] || 0) - (va[6] || 0)) * t);
      }
      bones[n] = s;
    }
    if (A.stick) for (n in A.stick) sk[n] = 1;
    if (B.stick) for (n in B.stick) sk[n] = 1;
    for (n in sk) {
      va = (A.stick && A.stick[n]) || (B.stick && B.stick[n]); vb = (B.stick && B.stick[n]) || va;
      qa = _q.set(va[0], va[1], va[2], va[3]); qb = _q2.set(vb[0], vb[1], vb[2], vb[3]);
      if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w);
      qa.slerp(qb, t);
      stick[n] = [qa.x, qa.y, qa.z, qa.w,
        va[4] + (vb[4] - va[4]) * t, va[5] + (vb[5] - va[5]) * t, va[6] + (vb[6] - va[6]) * t];
    }
    var cogA = A.cog || cogOf(A.bones), cogB = B.cog || cogOf(B.bones), cog = cogA;
    if (cogA && cogB) {
      _q.set(cogA.q[0], cogA.q[1], cogA.q[2], cogA.q[3]);
      _q2.set(cogB.q[0], cogB.q[1], cogB.q[2], cogB.q[3]);
      if (_q.dot(_q2) < 0) _q2.set(-_q2.x, -_q2.y, -_q2.z, -_q2.w);
      _q.slerp(_q2, t);
      cog = { q: [_q.x, _q.y, _q.z, _q.w], t: [cogA.t[0] + (cogB.t[0] - cogA.t[0]) * t, cogA.t[1] + (cogB.t[1] - cogA.t[1]) * t, cogA.t[2] + (cogB.t[2] - cogA.t[2]) * t] };
    } else if (cogB && t > .5) cog = cogB;
    return { bones: bones, stick: stick, cog: cog };
  }

  function sampleClip(clip, frame) {
    var frs = clip && clip.frames, n = frs ? frs.length : 0;
    if (!n) return { bones: {}, stick: {}, cog: null };
    var f0 = (clip.frame0 != null) ? clip.frame0 : (frs[0].frame || 1);
    var x = frame - f0;
    if (x <= 0) return { bones: frs[0].bones, stick: frs[0].stick, cog: cogOf(frs[0].bones) };
    if (x >= n - 1) return { bones: frs[n - 1].bones, stick: frs[n - 1].stick, cog: cogOf(frs[n - 1].bones) };
    var i0 = Math.floor(x), t = x - i0, a = frs[i0], b = frs[i0 + 1];
    return blendPose(a, b, t);
  }

  function snapFrom(k) {
    var P = k && k.r14Pose;
    if (P && P.A) return blendPose(P.A, P.B, P.tw || 0);
    return null;
  }

  function slerpBones(bb, bones, w, legs) {
    if (!bones || !(w > 0)) return;
    for (var n in bones) {
      if (n === 'Root' || SKIP.test(n)) continue;
      var isLeg = LEGS.test(n);
      if (legs === 'body' && isLeg) continue;
      if (legs === 'legs' && !isLeg) continue;
      var b = bb[n], a = bones[n]; if (!b || !a) continue;
      if (n === 'COG') continue;
      b.quaternion.slerp(_q.set(a[0], a[1], a[2], a[3]), w);
      if (a.length > 4 && n !== 'Hips') b.position.lerp(_v.set(a[4], a[5], a[6]), w);
    }
  }

  function mixStick(k, stick, w) {
    if (!stick) return;
    w = w == null ? 1 : Math.max(0, Math.min(1, w)); if (!(w > 0)) return;
    var A = k.stkA;
    if (!A) {
      A = k.stkA = { a: w, b: {} };
      for (var n in stick) { var v = stick[n]; A.b[n] = { q: new THREE.Quaternion(v[0], v[1], v[2], v[3]), t: new THREE.Vector3(v[4], v[5], v[6]) }; }
    } else {
      for (var n2 in stick) {
        var v2 = stick[n2], c = A.b[n2]; if (!c) continue;
        c.q.slerp(_q.set(v2[0], v2[1], v2[2], v2[3]), w);
        c.t.lerp(_v.set(v2[4], v2[5], v2[6]), w);
      }
      A.a += (1 - A.a) * w;
    }
  }

  function applyCog(k, cog) {
    if (!k || !cog) return;
    var bb = boneMap(k), cogB = bb.COG; if (!cogB) return;
    if (cog.q) cogB.quaternion.set(cog.q[0], cog.q[1], cog.q[2], cog.q[3]);
    cogB.position.set(cog.t[0], cog.t[1], cog.t[2]);
    if (k.m && k.m.updateMatrixWorld) k.m.updateMatrixWorld(true);
    else cogB.updateMatrixWorld(true);
  }

  function pinRoot(k) {
    if (root.BH_R14 && root.BH_R14.pinRoot) { root.BH_R14.pinRoot(k); return; }
    if (!k || k.gk) return;
    var bb = boneMap(k), r = bb && bb.Root; if (!r) return;
    if (!k.rootBind) k.rootBind = { p: new THREE.Vector3(0, 0, 0), q: new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2) };
    r.position.copy(k.rootBind.p);
    _q.copy(k.rootBind.q).invert().multiply(r.quaternion);
    if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
    _e.setFromQuaternion(_q, 'XYZ');
    _e.x = 0; _e.y = 0;
    r.quaternion.copy(k.rootBind.q).multiply(_q2.setFromEuler(_e));
    if (r.scale) r.scale.set(1, 1, 1);
  }

  function smooth(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }

  function outN(p, L) {
    L = L == null ? ((B && B.L) || 2) : L;
    var left = p[0], right = 1 - p[0], bot = p[1] - .05, top = L - .05 - p[1], m = Math.min(left, right, bot, top);
    if (m === left) return [-1, 0];
    if (m === right) return [1, 0];
    if (m === bot) return [0, -1];
    return [0, 1];
  }

  function nearBoard(p, m, L) {
    L = L == null ? ((B && B.L) || 2) : L;
    m = m == null ? .05 : m;
    return p[0] < m || p[0] > 1 - m || p[1] < .05 + m || p[1] > L - .05 - m;
  }

  function yawFor(nx, ny) {
    var an = Math.atan2(-ny, -nx);
    return Math.atan2(-Math.cos(an), Math.sin(an));
  }

  function angLerp(a, b, t) {
    var d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * Math.max(0, Math.min(1, t));
  }

  function forceHit(sim, i, nx, ny) {
    if (!sim || i == null) return null;
    var P = sim.pp ? sim.pp(i) : [0.5, 1];
    var on = (nx != null && ny != null) ? [nx, ny] : outN(P);
    var tang = [-on[1], on[0]];
    sim.bh = sim.bh || [];
    sim.bhT = sim.bhT || [];
    sim.bh[i] = { t: 1e-4, dir: 'Front', slide: 0, glass: 0, nx: on[0], ny: on[1], tx: tang[0], ty: tang[1] };
    sim.bhT[i] = 1e-4;
    return sim.bh[i];
  }

  function maybeLooseHit(sim) {
    if (!BH_ON || !sim || !sim.fx || !sim.hit) return;
    if (!sim.fx[1] || 'CBK'.indexOf(sim.fx[1]) < 0) return;
    var j = sim.hit.j, chk = sim.fx[2], T = B && B.TR;
    if (j == null || j < 0 || !T || !T[j] || (T[j].k !== 'W' && T[j].k !== 'D')) return;
    if (sim.bh && sim.bh[j]) return;
    if (typeof sim.pp !== 'function') return;
    var P = sim.pp(j), Q = (chk >= 0) ? sim.pp(chk) : P;
    if (!P) return;
    var knx = P[0] - Q[0], kny = P[1] - Q[1], km = Math.hypot(knx, kny) || 1;
    knx /= km; kny /= km;
    var on = outN(P), outDot = knx * on[0] + kny * on[1];
    if (outDot > OUTDOT && (nearBoard(P, NEAR) || (sim.bpg && sim.bpg[1] === j))) {
      var tang = [-on[1], on[0]];
      var slide = Math.abs(knx * tang[0] + kny * tang[1]) > .35;
      sim.bh = sim.bh || [];
      sim.bhT = sim.bhT || [];
      sim.bh[j] = { t: 1e-4, dir: 'Front', slide: slide ? 1 : 0, glass: 0, nx: on[0], ny: on[1], tx: tang[0], ty: tang[1] };
      sim.bhT[j] = 1e-4;
    }
  }

  function maybeDemo(sim, dt) {
    if (!BH_DEMO || !sim || !BH_ON) return;
    sim._bh989demo = (sim._bh989demo || 0) + (dt || 0);
    if (sim._bh989demoFired) return;
    if (sim.pz > 0) return;
    if (sim._bh989demo < .55) return;
    var T = B && B.TR, i, best = -1, bestD = 9;
    for (i = 0; i < 12; i++) {
      if (!T || !T[i] || (T[i].k !== 'W' && T[i].k !== 'D')) continue;
      var P = sim.pp(i), L = (B && B.L) || 2;
      var d = Math.min(P[0], 1 - P[0], P[1] - .05, L - .05 - P[1]);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best >= 0) { forceHit(sim, best); sim._bh989demoFired = 1; }
  }

  function playAt(rec, t) {
    if (!CLIP || !CLIP.frames || !CLIP.frames.length) return { A: rec && rec.from, B: null, tw: 1, ph: F0, pose: rec && rec.from };
    /* Map wall-clock t: 0..IN overlaps f1→f2; then 24 fps to f16. */
    var uIn = t <= 0 ? 0 : (t >= IN ? 1 : smooth(t / IN));
    var ph;
    if (t <= IN) ph = F0 + (IMPACT - F0) * (t / Math.max(1e-6, IN));
    else ph = IMPACT + (t - IN) * FPS;
    if (ph > FN) ph = FN;
    var clipPose = sampleClip(CLIP, ph);
    var A, B, tw;
    if (t <= IN) {
      A = rec.from || clipPose; B = clipPose; tw = uIn;
    } else if (ph >= FN - OUT * FPS) {
      var uOut = smooth((ph - (FN - OUT * FPS)) / Math.max(.001, OUT * FPS));
      A = clipPose; B = rec.loco || null; tw = rec.loco ? uOut : 0;
    } else {
      A = clipPose; B = null; tw = 1;
    }
    return { A: A, B: B, tw: tw, ph: ph, pose: (B && tw > 0) ? blendPose(A, B, tw) : A };
  }

  function applyHits(view, st) {
    if (!BH_ON || !view || !view.pl) return;
    loadClip();
    view._bh989 = view._bh989 || [];
    var dt = view.lastDt || view._dt || .016;
    var rd = view.rep && root.BH_RSPD ? root.BH_RSPD : 1;
    var i, p, k, b, rec, hit, pose, bb, tw;
    for (i = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), i < 12; i++) {
      p = view.pl[i]; k = p && p.userData && p.userData.sk;
      b = st && st.bh && st.bh[i];
      rec = view._bh989[i];
      if (BH_ON && b && b.t && CLIP && (!rec || rec.done) && b.t < .08) {
        rec = view._bh989[i] = {
          t: 0, nx: b.nx, ny: b.ny, dir: 'Front',
          from: snapFrom(k), yaw0: p ? p.rotation.y : 0, done: 0
        };
        if (view.r14Chk) view.r14Chk[i] = null;
      }
      rec = view._bh989[i];
      if (!rec || rec.done) continue;
      if (k && k.r14Pose && !k.r14Pose.bh) rec.loco = blendPose(k.r14Pose.A, k.r14Pose.B, k.r14Pose.tw || 0);
      /* Keep the most recent loco as the blend-out target, but freeze it once out-blend starts so it does not drift. */
      if (rec.outLock) {
        /* already frozen */
      } else if (rec.t + dt * rd > PLAY - OUT - 1e-4) {
        rec.outLock = rec.loco;
      }
      if (rec.outLock) rec.loco = rec.outLock;
      rec.t += dt * rd;
      if (!CLIP) continue;
      if (rec.t >= PLAY) {
        rec.done = 1;
        continue;
      }
      if (!k || k.gk) continue; if (k.fightMute184 && window.BHFM184.gate(k, 'boardClip')) continue;
      hit = playAt(rec, rec.t);
      pose = hit.pose; tw = hit.tw;
      bb = boneMap(k);
      slerpBones(bb, pose.bones, 1, 'body');
      slerpBones(bb, pose.bones, 1, 'legs');
      mixStick(k, pose.stick, 1);
      applyCog(k, pose.cog);
      pinRoot(k);
      k.r14Pose = { A: hit.A, B: hit.B, tw: (hit.B && hit.tw) ? hit.tw : 1, name: 'boardHitFront', lower: 1, band: 'hold', v: 0, rate: 0, bh: 1, ph: hit.ph };
      if (!view.r14Cog) view.r14Cog = [];
      view.r14Cog[i] = pose.cog;
      rec.yaw = yawFor(rec.nx, rec.ny);
      rec.yawW = rec.t < IN ? smooth(rec.t / IN) : 1;
    } if (window.BHFM184.pending) window.BHFM184.end();
  }

  function applyYaw(view) {
    if (!view || !view._bh989 || !view.pl) return;
    for (var i = 0; i < 12; i++) {
      var rec = view._bh989[i], p = view.pl[i];
      if (!rec || rec.done || rec.yaw == null || !p) continue;
      var y = angLerp(rec.yaw0, rec.yaw, rec.yawW == null ? 1 : rec.yawW);
      p.rotation.set(0, y, 0);
      if (p.userData && p.userData.fm) p.userData.fm.rotation.y = 0;
    }
  }

  function hookSim() {
    B = root.Bubble;
    if (!BH_ON || !B || !B.Sim || !B.Sim.prototype || B.Sim.prototype._z989) return !!B;
    var S = B.Sim.prototype;
    S._z989 = 1;
    var oStep = S.step;
    S.step = function (dt) {
      var fx0 = this.fx && this.fx[0];
      root.ZTP989.sim = this;
      var r = oStep.call(this, dt);
      if (this.fx && this.fx[0] !== fx0) maybeLooseHit(this);
      maybeDemo(this, dt || 0);
      return r;
    };
    return true;
  }

  function hookView() {
    var R3 = root.Bubble3D;
    if (!R3 || !R3.prototype || R3.prototype._z989) return !!R3;
    R3.prototype._z989 = 1;
    var proto = R3.prototype;
    var oGB = proto.glideBase;
    proto.glideBase = function (st) {
      if (oGB) oGB.call(this, st);
      try { applyHits(this, st); } catch (e) { console.warn('[v0989] board-hit pose', e); }
    };
    var oLP = proto.legPose;
    proto.legPose = function (st, dt) {
      if (oLP) oLP.call(this, st, dt);
      /* Re-assert clip legs after the loco layer, same as a live check clip. */
      if (!BH_ON || !CLIP || !this._bh989) return;
      for (var i = 0; (window.BHFM184.pending ? window.BHFM184.end() : 0), i < 12; i++) {
        var rec = this._bh989[i], k = this.pl[i] && this.pl[i].userData.sk;
        if (!rec || rec.done || !k || k.gk) continue; if (k.fightMute184 && window.BHFM184.gate(k, 'boardLegs')) continue;
        var P = k.r14Pose;
        if (!P || !P.bh || !P.A) continue;
        var bb = boneMap(k);
        slerpBones(bb, P.A.bones, 1, 'legs');
        if (P.B && P.tw > 0) slerpBones(bb, P.B.bones, P.tw, 'legs');
        if (P.A.bones && P.A.bones.Hips) {
          var h = P.A.bones.Hips, hb = bb.Hips;
          if (hb) { hb.quaternion.set(h[0], h[1], h[2], h[3]); }
          if (P.B && P.tw > 0 && P.B.bones && P.B.bones.Hips && hb) hb.quaternion.slerp(_q.set(P.B.bones.Hips[0], P.B.bones.Hips[1], P.B.bones.Hips[2], P.B.bones.Hips[3]), P.tw);
        }
        applyCog(k, this.r14Cog && this.r14Cog[i]);
        pinRoot(k);
      } if (window.BHFM184.pending) window.BHFM184.end();
    };
    var oPlace = proto.place;
    proto.place = function (st) {
      /* v0.9.88 dropped this return; view3d render does pp = this.place(show); pp[0]
         and Firefox reports "can't access property 0, pp is undefined (line 321)". */
      var pp = oPlace ? oPlace.call(this, st) : null;
      try { applyYaw(this); } catch (e) { console.warn('[v0989] yaw', e); }
      return pp;
    };
    var oRen = proto.render;
    proto.render = function (st, dt, opt) {
      this.lastDt = dt; this._dt = dt;
      loadClip();
      root.ZTP989.view = this; root.ZTP989.st = st;
      var r = oRen.call(this, st, dt, opt);
      return r;
    };
    return true;
  }

  function boot() {
    loadClip();
    hookSim();
    hookView();
    var n = 0;
    var t = setInterval(function () {
      n++;
      hookSim(); hookView();
      if (n > 80) clearInterval(t);
    }, 50);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  root.ZTP989 = {
    on: BH_ON, test: BH_TEST, demo: BH_DEMO,
    in: IN, out: OUT, play: PLAY, impact: IMPACT,
    near: NEAR, outDot: OUTDOT, file: DIR + FILE,
    forceHit: forceHit, loadClip: loadClip,
    sample: function (fr) { return CLIP ? sampleClip(CLIP, fr) : null; },
    clip: function () { return CLIP; },
    poseAt: function (view, i, fr, nx, ny) {
      if (!view || !CLIP) return null;
      var p = view.pl && view.pl[i], k = p && p.userData && p.userData.sk;
      if (!k) return null;
      var pose = sampleClip(CLIP, fr);
      var bb = boneMap(k);
      slerpBones(bb, pose.bones, 1, 'body');
      slerpBones(bb, pose.bones, 1, 'legs');
      mixStick(k, pose.stick, 1);
      applyCog(k, pose.cog);
      pinRoot(k);
      k.r14Pose = { A: pose, B: null, tw: 1, name: 'boardHitFront', lower: 1, band: 'hold', v: 0, rate: 0, bh: 1, ph: fr };
      if (!view.r14Cog) view.r14Cog = [];
      view.r14Cog[i] = pose.cog;
      if (nx != null && ny != null && p) {
        var y = yawFor(nx, ny);
        p.rotation.set(0, y, 0);
        if (p.userData && p.userData.fm) p.userData.fm.rotation.y = 0;
      }
      if (k.m && k.m.updateMatrixWorld) k.m.updateMatrixWorld(true);
      return pose;
    }
  };
})(window);


/* ---- v0990.js ---- */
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


/* ---- v0991.js ---- */
/* v0.9.91: reset goal replays, sit the team-colour cap on the board tops,
   and a snappier puck-feel experiment.
   Replays: ~1.85 s before the goal, through ~2 s after, at 1/3 speed, three
   camera cuts (wide ~80% of the puck's action area, mid, close action-angle
   floored at ~40%). Camera always tracks the puck, mixed with a static rig
   via ?replaycam=0..1 (default 0.4). Skippable; BHSET.cap opened to fit.
   Board cap: v0.9.90 extruded the top-edge ring with rotateX(-90) so ice Y
   mapped to negative Z, leaving a second coloured outline beside the rink
   in the phone top-down view. This build flips Z so the cap sits on the boards.
   Puck feel (v0.9.90 values in comments):
     ?puckspd=1.2     initial shot/pass/flick speed (v0.9.90 = 1)
     ?puckdecay=0.44  ice friction k; v0.9.90 = 0.55 (~25% longer coast)
     ?catchpull=2     gravity catch reaches full strength in half the time
                      (v0.9.90 = 1; scales GRAV.exp 1.5 and earlier ramp) */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, THREE = root.THREE;
  function qnum(n, def) {
    var m = new RegExp('[?&]' + n + '=([0-9.]+)' ).exec(location.search || '');
    return m ? parseFloat(m[1]) : def;
  }
  var TRACK = Math.max(0, Math.min(1, qnum('replaycam', 0.4)));
  var RATE = 1 / 3;
  var PRE = 1.85, POST = 2;
  var PUCKSPD = qnum('puckspd', 1.2);
  var DECAY990 = 0.55, DECAY = qnum('puckdecay', 0.44);
  var CATCH = qnum('catchpull', 2);
  var L = (B && B.L) || 2;
  var NEW_H = 0.04954, CAP_H = 0.0055;
  var COL_RED = 0xff5a6e, COL_BLUE = 0x3aa8ff;
  var GRAV990 = { r: 0.30, k: 1.45, vmax: 1.35, exp: 1.5 };

  function L3(x, y, h) { return new THREE.Vector3(y, h || 0, x); }
  function Pw(view, x, y, h) { return view.G.localToWorld(L3(x, y, h)); }

  /* ---------- board-top cap: correct Z so the ring sits on the dashers ---------- */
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
    return new THREE.ShaderMaterial({
      uniforms: uniforms,
      side: THREE.DoubleSide,
      lights: false,
      vertexShader: [
        'varying float vAlong; varying vec3 vN;',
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
  }
  function stripOldCap(view) {
    if (!view || !view.G) return;
    var dump = [];
    view.G.traverse(function (o) { if (o && o.name === 'BoardTopColors') dump.push(o); });
    dump.forEach(function (o) {
      if (o.parent) o.parent.remove(o);
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
    });
    view._topCap = null;
    view._topCap990 = 1;
  }
  function addCap(view) {
    if (!view || !view.G || !THREE || view._topCap991) return;
    try {
      stripOldCap(view);
      var geo = new THREE.ExtrudeGeometry(ringShape(), { depth: CAP_H, bevelEnabled: false, curveSegments: 16 });
      geo.rotateX(-Math.PI / 2);
      geo.scale(1, 1, -1); /* ice Y (shape Y) must map to +Z, not -Z */
      var m = new THREE.Mesh(geo, capMat());
      m.position.y = NEW_H;
      m.name = 'BoardTopColors';
      m.renderOrder = 4;
      view.G.add(m);
      view._topCap = m;
      view._topCap991 = 1;
    } catch (err) { view._topCap991 = 0; }
  }

  /* ---------- goal replays ---------- */
  function pathStats(F, t0, t1, rMin, rMax) {
    var pts = [], i;
    for (i = 0; i < F.length; i++) {
      if (!F[i] || !F[i].p) continue;
      if (F[i].t < t0 - 0.02 || F[i].t > t1 + 0.02) continue;
      pts.push(F[i].p);
    }
    if (!pts.length && F.length) {
      var mid = F[Math.max(0, F.length - 3)];
      if (mid && mid.p) pts.push(mid.p);
    }
    if (!pts.length) return { c: [0.5, L / 2], r: rMin || 0.22, dir: [0, 1] };
    var sx = 0, sy = 0;
    for (i = 0; i < pts.length; i++) { sx += pts[i][0]; sy += pts[i][1]; }
    var c = [sx / pts.length, sy / pts.length], r = 0;
    for (i = 0; i < pts.length; i++) r = Math.max(r, Math.hypot(pts[i][0] - c[0], pts[i][1] - c[1]));
    r = Math.max(rMin || 0.10, Math.min(rMax || 0.55, r + 0.04));
    var dir = [pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]];
    var m = Math.hypot(dir[0], dir[1]);
    if (m < 0.02) dir = [0, (c[1] > L / 2 ? 1 : -1)];
    else dir = [dir[0] / m, dir[1] / m];
    return { c: c, r: r, dir: dir };
  }
  function replayCam(view, kind, fr, Rp, dt, cut) {
    if (!view || !view.G || !view.persp || !fr || !fr.p) return view.persp;
    var cam = view.persp, F = Rp.F || [], t0 = F.length ? F[0].t : 0;
    var tEnd = F.length ? F[F.length - 1].t : t0 + PRE + POST;
    var cur = Rp.cur, a = t0, b = tEnd;
    if (cur) { a = t0 + cur[0]; b = t0 + cur[1]; }
    /* wide frames the whole rush; mid uses this cut plus a little context; close tightens on the goal */
    var st, fill, fov, elev, back, side, along, dMin, dMax;
    if (kind === 'rwide') {
      st = pathStats(F, t0, Math.min(tEnd, t0 + PRE + 0.15), 0.28, 0.52);
      fill = 0.80; fov = 46; elev = 28; back = 0.70; side = 0.42; along = -0.04; dMin = 0.55; dMax = 1.05;
    } else if (kind === 'rmid') {
      st = pathStats(F, a - 0.25, b, 0.16, 0.38);
      fill = 0.58; fov = 42; elev = 20; back = 0.36; side = 0.78; along = 0.06; dMin = 0.40; dMax = 0.78;
    } else {
      st = pathStats(F, Math.max(a, tEnd - POST - 0.45), tEnd, 0.10, 0.22);
      fill = 0.40; fov = 36; elev = 15; back = 0.48; side = 0.72; along = 0.04; dMin = 0.30; dMax = 0.55;
    }
    var dist = st.r / (Math.tan(fov * Math.PI / 360) * Math.max(0.35, fill));
    dist = Math.max(dMin, Math.min(dMax, dist));
    var height = Math.max(0.08, dist * Math.tan(elev * Math.PI / 180));
    if (kind === 'rwide') height = Math.max(0.32, Math.min(0.62, height));
    else if (kind === 'rmid') height = Math.max(0.16, Math.min(0.36, height));
    else height = Math.max(0.08, Math.min(0.20, height));
    var sd = Rp._rsd;
    if (sd == null || cut) {
      sd = Rp._rsd = (st.dir[0] >= 0 ? 1 : -1);
      if (fr.p[0] < 0.28) sd = 1;
      if (fr.p[0] > 0.72) sd = -1;
    }
    var dx = -st.dir[0] * back + st.dir[1] * side * sd + st.dir[0] * along;
    var dy = -st.dir[1] * back - st.dir[0] * side * sd + st.dir[1] * along;
    var om = Math.hypot(dx, dy) || 1;
    dx /= om; dy /= om;
    function place(cx, cy, h) {
      var x = Math.max(-0.18, Math.min(1.18, cx + dx * dist));
      var y = Math.max(-0.22, Math.min(L + 0.22, cy + dy * dist));
      return Pw(view, x, y, h);
    }
    var staticPos = place(st.c[0], st.c[1], height);
    var staticLook = Pw(view, st.c[0], st.c[1], 0.02);
    var puckLook = Pw(view, fr.p[0], fr.p[1], 0.015 + (fr.z || 0));
    var puckPos = place(fr.p[0], fr.p[1], height);
    var k = TRACK;
    var want = staticPos.clone().lerp(puckPos, k);
    var look = staticLook.clone().lerp(puckLook, Math.max(k, 0.45));
    if (want.y < 0.07) want.y = 0.07;
    if (cut || !Rp.cs) { Rp.cs = { p: want.clone() }; Rp.ls = { p: look.clone() }; }
    else {
      var dtm = dt || 0.016;
      Rp.cs.p.lerp(want, 1 - Math.exp(-dtm * (2.4 + k * 2)));
      Rp.ls.p.lerp(look, 1 - Math.exp(-dtm * (3.2 + k * 3)));
    }
    if (Rp.cs.p.y < 0.07) Rp.cs.p.y = 0.07;
    cam.position.copy(Rp.cs.p);
    cam.up.set(0, 1, 0);
    cam.lookAt(Rp.ls.p);
    cam.fov = fov;
    if (cam.near > 0.04) { cam.near = 0.04; }
    cam.far = 40;
    cam.updateProjectionMatrix();
    return cam;
  }
  function rebuildGoal(view, team, Rp) {
    if (!Rp || Rp.cine || Rp.hl) return;
    var t1;
    if (Rp.F && Rp.F.length) t1 = Rp.F[Rp.F.length - 1].t;
    var hist = view.hist && view.hist.length ? view.hist : (Rp.F || []);
    if (!hist.length) return;
    if (t1 == null) t1 = hist[hist.length - 1].t;
    /* drop a post-goal reset frame at centre ice if it's already in this slice */
    var F = hist.filter(function (f) { return f && f.t >= t1 - (PRE + 0.5) && f.t <= t1 + 0.05; }).map(function (f) { return f; });
    while (F.length > 2 && Math.hypot(F[F.length - 1].p[0] - 0.5, F[F.length - 1].p[1] - L / 2) < 0.02) F.pop();
    if (F.length < 4) F = (Rp.F || F);
    if (F.length < 4) return;
    t1 = F[F.length - 1].t;
    var t0 = t1 - PRE;
    if (F[0].t > t0 + 0.2) t0 = F[0].t;
    /* hold the last (goal) pose for POST seconds so the close cut has something to look at */
    var last = F[F.length - 1], hold, hi;
    if (last && last.p) {
      for (hi = 1; hi <= 8; hi++) {
        hold = {};
        for (var hk in last) if (Object.prototype.hasOwnProperty.call(last, hk)) hold[hk] = last[hk];
        hold.t = t1 + POST * (hi / 8);
        hold.p = last.p.slice();
        F.push(hold);
      }
    }
    /* rebase so segs are relative to F[0].t */
    var base = F[0].t, D = t1 - base, post = POST;
    var end = D + post;
    /* three cuts in one 1/3-speed pass: approach, action, finish */
    var a = Math.max(0.01, D * 0.38);
    var b = Math.max(a + 0.2, D + post * 0.25);
    Rp.F = F;
    Rp.segs = [
      [0, a, RATE, 'rwide'],
      [a, b, RATE, 'rmid'],
      [b, end, RATE, 'rclose']
    ];
    Rp.wait = view.phone ? 0.28 : 0.35;
    Rp._v991 = 1;
    Rp._rsd = null;
    Rp.cs = null; Rp.ls = null;
    var mid = F[Math.floor(F.length * 0.55)] || F[F.length - 1];
    Rp._playCenter = mid && mid.p ? mid.p.slice() : [0.5, t1 && F[0] ? (F[0].p[1] + F[F.length - 1].p[1]) / 2 : L / 2];
    var wall = Rp.wait, i;
    for (i = 0; i < Rp.segs.length; i++) wall += (Rp.segs[i][1] - Rp.segs[i][0]) / Rp.segs[i][2];
    Rp._wall = wall;
    if (root.BHSET) root.BHSET.cap = Math.max(root.BHSET.cap || 0, wall + 0.6);
  }

  function hookReplay(R) {
    if (!R || !R.prototype || R.prototype._rep991) return;
    R.prototype._rep991 = 1;
    var oGoal = R.prototype.goal;
    R.prototype.goal = function (team) {
      var r = oGoal ? oGoal.call(this, team) : undefined;
      if (this.rep) rebuildGoal(this, team, this.rep);
      return r;
    };
    var oShot = R.prototype.shot;
    R.prototype.shot = function (kind, fr, Rp, dt, cut) {
      if (kind === 'rwide' || kind === 'rmid' || kind === 'rclose') {
        return replayCam(this, kind, fr, Rp, dt, cut);
      }
      return oShot ? oShot.apply(this, arguments) : this.persp;
    };
    var oSet = R.prototype.setTop;
    if (oSet) {
      R.prototype.setTop = function (st, dt) {
        if (this.phone && this.rep && this.rep._playCenter) {
          this.pmoPt = this.rep._playCenter.slice();
        }
        return oSet.apply(this, arguments);
      };
    }
    var oRen = R.prototype.render;
    if (oRen) {
      R.prototype.render = function () {
        var out = oRen.apply(this, arguments);
        try { addCap(this); } catch (e) {}
        return out;
      };
    }
  }

  /* ---------- puck feel ---------- */
  function hookSim(S) {
    if (!S || !S.prototype || S.prototype._feel991) return;
    S.prototype._feel991 = 1;
    var oRel = S.prototype.release;
    if (oRel) {
      S.prototype.release = function (dir, sp, to, pt) {
        if (sp != null && isFinite(sp)) sp = sp * PUCKSPD;
        return oRel.call(this, dir, sp, to, pt);
      };
    }
    var oStep = S.prototype.step;
    if (oStep) {
      S.prototype.step = function (dt) {
        var loose = this.c < 0 && !(this.pg) && !this.launch && !(this.inBox >= 0) && (this.z || 0) < 0.016;
        var sp0 = loose && this.v ? Math.hypot(this.v[0], this.v[1]) : 0;
        oStep.call(this, dt);
        if (!(dt > 0)) return;
        /* slower ice taper: original k=0.55 applied over the step; correct to DECAY */
        if (this.c < 0 && !(this.pg) && !this.launch && !(this.inBox >= 0) && (this.z || 0) < 0.016 && this.v) {
          var corr = Math.exp((DECAY990 - DECAY) * dt);
          this.v[0] *= corr; this.v[1] *= corr;
        }
        /* catch-pull: apply the difference between new and v0.9.90 grav curves */
        if (CATCH !== 1 && this.c < 0 && this.tip && this.v && !(this.pg) && !this.air && (this.z || 0) < 0.016 && !(this.inBox >= 0)) {
          var gsp = Math.hypot(this.v[0], this.v[1]);
          var scale = (typeof this.grav === 'number') ? 1 : 1;
          var qg = /[?&]grav=([0-9.]+)/.exec(location.search || '');
          scale = qg ? Math.max(0, Math.min(2, parseFloat(qg[1]))) : 1;
          if (scale <= 0) return;
          var evOld = Math.pow(Math.max(0, 1 - gsp / GRAV990.vmax), GRAV990.exp);
          var evNew = Math.pow(Math.max(0, 1 - gsp / GRAV990.vmax), GRAV990.exp / Math.max(0.25, CATCH));
          var dg = (evNew - evOld) * scale;
          if (Math.abs(dg) < 0.002) return;
          var gb = this.gravI, tip;
          if (gb == null || gb < 0) return;
          try { tip = this.tip(gb); } catch (e) { return; }
          if (!tip) return;
          var gdd = Math.hypot(tip[0] - this.p[0], tip[1] - this.p[1]);
          if (gdd < 0.004 || gdd > GRAV990.r) return;
          var ga = GRAV990.k * dg * Math.max(0, 1 - gdd / GRAV990.r);
          this.v[0] += (tip[0] - this.p[0]) / gdd * ga * dt;
          this.v[1] += (tip[1] - this.p[1]) / gdd * ga * dt;
        }
      };
    }
  }

  hookReplay(R3);
  if (root.BHT && root.BHT.R3 && root.BHT.R3.constructor) hookReplay(root.BHT.R3.constructor);
  hookSim(B && B.Sim);
  if (root.BHT && root.BHT.sim && root.BHT.sim.constructor) hookSim(root.BHT.sim.constructor);

  var n = 0, iv = setInterval(function () {
    hookReplay(root.Bubble3D);
    hookSim(root.Bubble && root.Bubble.Sim);
    if (++n > 80) clearInterval(iv);
  }, 100);

  root.ZTP991 = {
    TRACK: TRACK, RATE: RATE, PUCKSPD: PUCKSPD, DECAY: DECAY, DECAY990: DECAY990,
    CATCH: CATCH, PRE: PRE, POST: POST, addCap: addCap, rebuildGoal: rebuildGoal
  };
})(window);


/* ---- v0993.js ---- */
/* v0.9.93: visible-size puck at the net (?puckfull=1 restores PR0 margins),
   smooth goal replays (no leftover board/goal shake or 991 reslice jitter),
   helmet stays off until the next whistle / faceoff / goal, post/bar sparks
   and a sharp ping, ice-dust puff + thud when a pad catch stops the puck. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, THREE = root.THREE;
  var FULL = typeof location !== 'undefined' && /[?&]puckfull=1(?:&|$)/.test(location.search || '');
  var PR0 = (B && B.PR0) || 0.0176;
  var PR = (B && B.PR) || (PR0 * 0.88);
  var VIS = FULL ? PR0 : PR;
  var L = (B && B.L) || 2;

  function hookVisual(R) {
    if (!R || !R.prototype || R.prototype._vis993) return;
    R.prototype._vis993 = 1;
    var oPlace = R.prototype.place;
    R.prototype.place = function (st) {
      var r = oPlace ? oPlace.call(this, st) : undefined;
      var pk = this.puck, visR = (B && B.PR_VIS) || VIS;
      var colR = (B && B.PR) || visR;
      if (pk && visR && colR) {
        var vis = visR / colR, h = (st && st.z) || 0, gs = 1 + h * 7;
        pk.scale.set(gs * vis, 1, gs * vis);
        if (this.pshad) this.pshad.scale.setScalar((1 + h * 2.5) * vis);
      }
      return r;
    };
  }

  function clearShake(view) {
    if (!view) return;
    view.bShake = 0;
    if (view.arena) view.arena.position.set(L / 2, 0, 0.5);
    (view.proc || []).forEach(function (m) {
      if (m && m.userData && m.userData.p0) m.position.copy(m.userData.p0);
    });
  }

  function hookReplay(R) {
    if (!R || !R.prototype || R.prototype._rep993) return;
    R.prototype._rep993 = 1;

    var oGoal = R.prototype.goal;
    R.prototype.goal = function (team) {
      clearShake(this);
      var r = oGoal ? oGoal.call(this, team) : undefined;
      var Rp = this.rep;
      if (Rp && !Rp.cine && !Rp.hl) {
        /* 991 reslice jitter: drop a late reset/teleport frame, keep times
           strictly increasing, and give the first cut a real duration so the
           first couple of angles don't whip. */
        var F = Rp.F || [];
        if (F.length) {
          var i, cleaned = [F[0]];
          for (i = 1; i < F.length; i++) {
            if (!F[i] || !F[i].p) continue;
            if (!(F[i].t > cleaned[cleaned.length - 1].t + 1e-4)) continue;
            cleaned.push(F[i]);
          }
          while (cleaned.length > 3) {
            var last = cleaned[cleaned.length - 1], prev = cleaned[cleaned.length - 2];
            var atC = Math.hypot(last.p[0] - 0.5, last.p[1] - L / 2) < 0.06;
            var jump = Math.hypot(last.p[0] - prev.p[0], last.p[1] - prev.p[1]);
            if (atC && jump > 0.12) cleaned.pop();
            else break;
          }
          if (cleaned.length >= 4) Rp.F = cleaned;
        }
        F = Rp.F || F;
        if (F.length >= 4 && Rp.segs && Rp.segs.length >= 3 && !Rp._j993) {
          var rate = Rp.segs[0][2] || (1 / 3);
          var D = F[F.length - 1].t - F[0].t;
          /* ignore synthetic hold frames when measuring the live rush */
          var liveEnd = D, hi;
          for (hi = F.length - 1; hi > 2; hi--) {
            if (Math.hypot(F[hi].p[0] - F[hi - 1].p[0], F[hi].p[1] - F[hi - 1].p[1]) > 1e-5) { liveEnd = F[hi].t - F[0].t; break; }
          }
          var a = Math.max(0.35, Math.min(liveEnd * 0.45, liveEnd - 0.15));
          if (a < 0.35 && liveEnd > 0.5) a = Math.max(0.28, liveEnd * 0.5);
          var end = Rp.segs[Rp.segs.length - 1][1];
          var b = Math.max(a + 0.35, Math.min(end - 0.35, liveEnd + Math.max(0.2, (end - liveEnd) * 0.25)));
          if (b > end - 0.2) b = Math.max(a + 0.25, end - 0.25);
          Rp.segs = [
            [0, a, rate, 'rwide'],
            [a, b, rate, 'rmid'],
            [b, end, rate, 'rclose']
          ];
          Rp._j993 = 1;
        }
        Rp.cur = null;
        Rp.cs = null;
        Rp.ls = null;
        Rp._rsd = null;
        Rp._dtCap = 1;
      }
      return r;
    };

    var oShot = R.prototype.shot;
    R.prototype.shot = function (kind, fr, Rp, dt, cut) {
      if (Rp && Rp._dtCap && dt > 0.05) dt = 0.05;
      return oShot ? oShot.call(this, kind, fr, Rp, dt, cut) : this.persp;
    };

    var oRen = R.prototype.render;
    if (oRen) {
      R.prototype.render = function (st, dt, opt) {
        if (this.rep) {
          clearShake(this);
          if (dt > 0.05) dt = 0.05;
        }
        return oRen.call(this, st, dt, opt);
      };
    }
  }

  function helmReset(st, view) {
    if (!st) return false;
    if (view && view.rep) return false;
    if (st.pz > 0) return true;
    var ev = st.ev || '';
    if (ev === 'whistle' || ev === 'goal0' || ev === 'goal1') return true;
    var msg = st.msg || '';
    if (msg === 'WHISTLE' || msg === 'GOAL!') return true;
    return false;
  }

  function hookHelm(R) {
    if (!R || !R.prototype || !R.prototype.helmStep || R.prototype._helm993) return;
    R.prototype._helm993 = 1;
    var oHelm = R.prototype.helmStep;
    R.prototype.helmStep = function (st, dt) {
      if (this.rep) return;
      var H = this.hlm, reset = helmReset(st, this), i, O;
      if (H && H.o) {
        for (i in H.o) {
          if (!Object.prototype.hasOwnProperty.call(H.o, i)) continue;
          O = H.o[i];
          if (O && O.ph === 'off') {
            if (reset) { if (O.t < 0.62) O.t = 0.62; }
            else if (O.t > 0.55) O.t = 0.55;
          }
        }
      }
      return oHelm.call(this, st, dt);
    };
  }

  function metalPing() {
    if (root.BH_MUTE) return;
    try {
      var AC = root.__bhAC993 || (root.__bhAC993 = new (window.AudioContext || window.webkitAudioContext)());
      var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
      var o2 = AC.createOscillator(), g2 = AC.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(2650, t); o.frequency.exponentialRampToValueAtTime(1400, t + 0.07);
      g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o2.type = 'triangle'; o2.frequency.setValueAtTime(4200, t); o2.frequency.exponentialRampToValueAtTime(2100, t + 0.05);
      g2.gain.setValueAtTime(0.05, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      o.connect(g); o2.connect(g2); g.connect(AC.destination); g2.connect(AC.destination);
      o.start(t); o2.start(t); o.stop(t + 0.1); o2.stop(t + 0.07);
    } catch (e) {}
  }

  function dullThud() {
    if (root.BH_MUTE) return;
    try {
      var AC = root.__bhAC993 || (root.__bhAC993 = new (window.AudioContext || window.webkitAudioContext)());
      var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
      var o2 = AC.createOscillator(), g2 = AC.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
      g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o2.type = 'triangle'; o2.frequency.setValueAtTime(220, t); o2.frequency.exponentialRampToValueAtTime(80, t + 0.1);
      g2.gain.setValueAtTime(0.08, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      o.connect(g); o2.connect(g2); g.connect(AC.destination); g2.connect(AC.destination);
      o.start(t); o2.start(t); o.stop(t + 0.18); o2.stop(t + 0.14);
    } catch (e) {}
  }

  function hookFx(R) {
    if (!R || !R.prototype || R.prototype._fx993) return;
    R.prototype._fx993 = 1;
    var oRen = R.prototype.render;
    if (!oRen) return;
    /* render may already be wrapped for shake; chain on the current one */
    var prev = R.prototype.render;
    R.prototype.render = function (st, dt, opt) {
      var ev = st && st.ev, r;
      r = prev.call(this, st, dt, opt);
      if (!st || !this.emit) return r;
      if ((ev === 'post' || ev === 'bar') && this._ping993 !== ev + ':' + (st.clk || this.clock)) {
        this._ping993 = ev + ':' + (st.clk || this.clock);
        this.emit(st.p[0], st.p[1], 0.02 + (st.z || 0), 18, 0xfff4c8, 0.55, 0.16, 0);
        this.emit(st.p[0], st.p[1], 0.025 + (st.z || 0), 8, 0xffffff, 0.35, 0.1, 0);
        /* existing view3d ping() already plays; sparks are the missing piece */
      }
      var dead = ev === 'padsave' || ev === 'save';
      if (dead && this._pad993 !== ev + ':' + (st.clk || this.clock)) {
        var held = st.c >= 0, sp = (st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 0);
        var stop = ev === 'padsave' || (ev === 'save' && (held || sp < 0.35));
        if (stop) {
          this._pad993 = ev + ':' + (st.clk || this.clock);
          this.emit(st.p[0], st.p[1], 0.008, 16, 0xe8f4ff, 0.22, 0.22, 1);
          this.emit(st.p[0], st.p[1], 0.006, 8, 0xcfdde8, 0.12, 0.18, 1);
          if (ev === 'save') dullThud();  /* padsave already has v0981 padThud */
        }
      }
      return r;
    };
  }

  function hookAll() {
    B = root.Bubble; R3 = root.Bubble3D; THREE = root.THREE;
    if (B) {
      if (!FULL) B.PR_VIS = B.PR || PR;
      else B.PR_VIS = B.PR0 || PR0;
    }
    hookVisual(R3);
    hookReplay(R3);
    hookHelm(R3);
    hookFx(R3);
    if (root.BHT && root.BHT.R3 && root.BHT.R3.constructor) {
      hookVisual(root.BHT.R3.constructor);
      hookReplay(root.BHT.R3.constructor);
      hookHelm(root.BHT.R3.constructor);
      hookFx(root.BHT.R3.constructor);
    }
  }

  hookAll();
  var n = 0, iv = setInterval(function () {
    hookAll();
    if (++n > 80) clearInterval(iv);
  }, 100);

  root.ZTP993 = { full: FULL, PR: PR, PR0: PR0, vis: VIS, PRnet: FULL ? PR0 : PR };
})(window);


/* ---- v0999_gk_v09141.js ---- */
/* v0.9.99 copy of v0994.js: pose ease (CFG.ease), high catch (mode 7 -> J_tallStretch, 1-2 frames), feet shuffle (visual only).
   v0.9.94: Justin's goalie pose library, first pass.
   anim/goalie_v02/goalie_lib_v0994.json (from his Blender files, exported from temp copies):
     ready  = IntenseIntimidatingReady loop frames 1-59 (24 fps, frame 60 dropped so the loop has no double frame)
     J_tallStretch / J_jumpRise / J_jumpTop / J_wideCrouch / J_lowCrouch / J_land / J_landBounce / J_landSettle / J_settled = MaxTallStretch_Land f1,6,8,10,12,14,17,20,28
     J_archHeadToSkates / J_sprawlFeetBack / J_verticalArch / J_fiveHoleStretchBack / J_kneeHipsUpStickHigh / J_maxReachGlove = StretchBack f4,5,8,12,16,30
   Every pose is re-centred so the pelvis (Hips) sits over the model origin (pelvis = root; Blender -Y forward = model +Z).
   Layer runs after the GM2 goalie each frame and blends freely between any of them:
     - neutral/ready moves: the Ready loop (full weight at medium range, lighter when the puck is far); rising intensity mixes in the
       deeper landing/crouch stances; quick-recovering fatigue (decays in ~2 s) pulls him back toward plain Ready and slows the return.
     - save moves (pad, low block, launch, post): picks the pose whose glove / blocker / stick point is nearest the puck's side and height
       (fatigue penalises the most athletic ones); puck behind him in the crease picks the scramble/stretch-back poses. Holds briefly, then eases back.
     - smother / claw (non-ready bhSlot) / fights / pegged: the layer fades out and the old goalie owns him.
   Pads are left slightly in the ice (Justin will refit). Goalie gear: goalie_gear_v02.glb (stick pieces scale-applied, parented to CTRL_stick).
   ?goalieposes=0 = old goalie (v01 gear, no layer, old collider names). ?nets=h,w see sim_v0994.js.
   Test hook: BH994.force = 'J_maxReachGlove' (or 'ready') holds a pose on both goalies; BH994.force = null releases. */
(function (root) {
  'use strict';
  var Q = location.search, ON = !/[?&]goalieposes=0/.test(Q), R3 = root.Bubble3D;
  if (!R3) return;
  if (ON && R3.GGEAR) R3.GGEAR.url = 'goalie_gear_v02.glb?b=994';
  var qn107 = function (k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; };
  var CFG = { snap: qn107('gsnap', 1.4), hold: qn107('ghold', 1.5), ease: .35, shuf: 1, shufAmp: .035, rateIn: 10, rateOut: 3.4, wFar: .5, mid: 12, far: 22, holdT: .4, fUp: .3, fTau: 2.1, lookW: .35, saveW: .9, hotMax: .75 };
  var API = root.BH994 = { on: ON, cfg: CFG, lib: null, force: null, st: [], hitN: 0, hitLog: [], dbg: 0, ver: 115, tq: [], gloveN: 0, lungeN: { L: 0, R: 0 }, lgLog: [] };
  var LIB = null, NB = 0, NAMES = null;
  if (ON) fetch('anim/goalie_v02/goalie_lib_v09114.json?b=9114').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (j) { if (!j || !j.bones) return; LIB = API.lib = j; NAMES = j.bones; NB = NAMES.length; });
  var LUN = null;   // v0.9.117 High Lunge clip (L + mirrored R); the sim reads glove / root from Bubble.GLUNGE.d
  if (ON) fetch('anim/goalie_v02/goalie_lunge_v09116.json?b=9117').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (j) { if (!j || !j.L || !j.L.frames) return; LUN = API.lunge = j; if (root.Bubble && root.Bubble.GLUNGE) root.Bubble.GLUNGE.d = j; });
  var REACH = ['G_stretchLowL', 'G_stretchLowR', 'G_stretchHighL', 'G_stretchHighR', 'J_maxReachGlove', 'J_kneeHipsUpStickHigh', 'J_tallStretch', 'J_verticalArch', 'J_fiveHoleStretchBack', 'J_jumpTop', 'J_jumpRise', 'J_wideCrouch', 'J_lowCrouch', 'J_land'];
  var ATHL = { G_stretchLowL: 1, G_stretchLowR: 1, G_stretchHighL: .9, G_stretchHighR: .9, J_maxReachGlove: 1, J_tallStretch: 1, J_verticalArch: 1, J_kneeHipsUpStickHigh: .7, J_fiveHoleStretchBack: .8, J_jumpTop: .6, J_archHeadToSkates: 1, J_sprawlFeetBack: 1 };
  var SCRAMBLE = ['J_sprawlFeetBack', 'J_archHeadToSkates', 'J_fiveHoleStretchBack'];
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mix(a, b, u, out) {   // per-bone nlerp (quat) + lerp (pos) of flat [qx,qy,qz,qw,px,py,pz] arrays
    for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, x = 0, k;
      for (k = 0; k < 4; k++) { out[o + k] = a[o + k] + (s * b[o + k] - a[o + k]) * u; x += out[o + k] * out[o + k]; }
      x = 1 / Math.sqrt(x || 1); for (k = 0; k < 4; k++) out[o + k] *= x;
      for (k = 4; k < 7; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * u; }
    return out; }
  function readyAt(t, out) { var R = LIB.ready, n = R.length, x = ((t * LIB.fps) % n + n) % n, i0 = Math.floor(x); return mix(R[i0], R[(i0 + 1) % n], x - i0, out); }
  function pickReach(px, py, pz, F, last, tm) {
    // v0.9.117 wide lateral reach: puck (or its predicted arrival, tm = model-space x metres) far to one side -> long stretch across the net, low vs high by puck height. +X = his left.
    var GS = root.Bubble && root.Bubble.GSTR;
    if (GS && GS.on > 0 && LIB.poses.G_stretchLowL) { var wx = (tm != null && Math.abs(tm) > Math.abs(px)) ? tm : px;
      if (Math.abs(wx) > GS.w) return 'G_stretch' + (py < GS.h ? 'Low' : 'High') + (wx > 0 ? 'L' : 'R'); }
    if (pz < -.15 && py < .7) return SCRAMBLE[(Math.abs(px) > .45 ? 2 : py < .25 ? 1 : 0)];
    var best = null, bd = 1e9;
    for (var i = 0; i < REACH.length; i++) { var P = LIB.poses[REACH[i]]; if (!P) continue; var m = P.m, d = 1e9;
      ['glove', 'blocker', 'blade'].forEach(function (k) { var v = m[k]; if (v) d = Math.min(d, Math.hypot(px - v[0], (py - v[1]) * 1.2)); });
      d += (ATHL[REACH[i]] || 0) * F * .6 + (REACH[i] === last ? .12 : 0);
      if (d < bd) { bd = d; best = REACH[i]; } }
    return best; }
  var _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _dq = new THREE.Quaternion();
  function shuffleFeet(view, k, g, S, i, rd) {
    var sh = S.sh || (S.sh = { t: Math.random() * 2, L: { c: 0, g: 0, n: .3 + Math.random() }, R: { c: 0, g: 0, n: .8 + Math.random() }, px: null, mv: 0 });
    var pp = view.pl[i].position; if (sh.px) { var sp = Math.hypot(pp.x - sh.px[0], pp.z - sh.px[1]) / Math.max(1e-3, rd); sh.mv += (Math.min(1, sp / .35) - sh.mv) * Math.min(1, rd * 6); } sh.px = [pp.x, pp.z]; sh.t += rd;
    var amp = CFG.shufAmp * (this_w(S));
    ['L', 'R'].forEach(function (sd) {
      var f = sh[sd]; if (sh.t >= f.n) { f.g = Math.random() < .3 ? 0 : (Math.random() * 2 - 1) * amp; f.n = sh.t + (.35 + Math.random() * 1.3) * (1 - .55 * sh.mv); }
      f.c += (f.g - f.c) * (1 - Math.exp(-rd * 16));
      var th = g.b['Thigh_' + sd], ft = g.b['Foot_' + sd]; if (!th || !ft || Math.abs(f.c) < 1e-4 || !th.parent) return;
      k.mm.updateMatrixWorld(true); ft.getWorldQuaternion(_qf);
      k.mm.getWorldQuaternion(_qa); _a.set(0, 0, 1).applyQuaternion(_qa); th.parent.getWorldQuaternion(_qb); _a.applyQuaternion(_qb.invert());
      _dq.setFromAxisAngle(_a, f.c); th.quaternion.premultiply(_dq); k.mm.updateMatrixWorld(true);
      ft.parent.getWorldQuaternion(_qb); ft.quaternion.copy(_qb.invert().multiply(_qf));
    });
    k.mm.updateMatrixWorld(true);
  }
  function this_w(S) { return Math.max(0, Math.min(1, S.w)); }
  // ---- v0.9.117 GOALIE HIT (ReadyStance f11 wind-up -> f14 strike -> f18 follow-through -> f27 coiled horse stance)
  // Triggered by the sim (snap.gh serial). From ANY visible pose (kneeling, standing, jump landing) the actual bone pose is captured, blended over ?ghitbl frames (3) into f11,
  // then the per-frame samples of his keyed clip play (?ghitspd), hold the coil, and ease back to Ready (?ghitout frames). Pose sampling only (63 bones x lerp), no extra meshes.
  function ss(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }
  function GHd() { return (root.Bubble && root.Bubble.GHIT) || { spd: 1, bl: 3, out: 8, hold: .25 }; }
  function capture(g, S) {
    var f = new Float32Array(NB * 7); for (var bj = 0, o = 0; bj < NB; bj++, o += 7) { var b = g.b[NAMES[bj]]; if (!b) { f[o + 3] = 1; continue; } f[o] = b.quaternion.x; f[o + 1] = b.quaternion.y; f[o + 2] = b.quaternion.z; f[o + 3] = b.quaternion.w; f[o + 4] = b.position.x; f[o + 5] = b.position.y; f[o + 6] = b.position.z; }
    S.hit = { t: 0, from: f, ph: 'in' }; API.hitN++; API.hitLog.push({ ev: 'start', hot: S.hot, t: +(S.hitClk || 0).toFixed(2) }); if (API.hitLog.length > 400) API.hitLog.shift();
  }
  function hitFrame(view, k, g, S, i, rd, clock, save, mode) {
    var H = LIB.hit; if (!H || !H.frames || !H.frames.length) { S.hit = null; return false; }
    var D = GHd(), spd = Math.max(.1, D.spd || 1), bl = Math.max(0, D.bl == null ? 3 : D.bl), fps = H.fps || 24, blT = bl / fps / spd, nC = H.frames.length, lastF = nC - 1, clipLen = lastF / (fps * spd);
    var outT = Math.max(1, D.out == null ? 8 : D.out) / fps / spd, holdT = Math.max(0, D.hold == null ? .25 : D.hold), T = S.hit; T.t += rd;
    if (!S.cur) S.cur = new Float32Array(S.tgt);
    var tgt = S.tgt, prev = API.dbg ? new Float32Array(S.cur) : null;
    if (blT > 0 && T.t < blT) { T.ph = 'in'; mix(T.from, H.frames[0], ss(T.t / blT), tgt); }
    else {
      var ct = T.t - blT, fi = ct * fps * spd;
      if (fi <= lastF) { T.ph = 'play'; var i0 = Math.min(lastF - 1, Math.max(0, Math.floor(fi))); mix(H.frames[i0], H.frames[Math.min(lastF, i0 + 1)], Math.min(1, fi - i0), tgt); }
      else if (ct - clipLen < holdT) { T.ph = 'hold'; tgt.set(H.frames[lastF]); }
      else {
        var u = (ct - clipLen - holdT) / outT, rdy = readyAt(clock + S.ph, S.tmp); T.ph = 'out'; T.u = Math.min(1, u);
        // a shot arriving while he is coiled: hand over to the save logic from the pose he is in now
        if (save && mode !== 5 && mode !== 8 && u < .85) { S.hit = null; S.ezHot = null; S.ez = null; API.hitLog.push({ ev: 'cancel', t: +u.toFixed(2) }); return false; }
        mix(H.frames[lastF], rdy, ss(u), tgt);
        if (u >= 1) { S.hit = null; S.hot = null; S.ezHot = null; S.ez = null; API.hitLog.push({ ev: 'end' }); }
      }
    }
    if (prev) { var md = 0; for (var q = 0; q < tgt.length; q++) { var d = Math.abs(tgt[q] - prev[q]); if (q % 7 > 3) d *= .5; if (d > md) md = d; } API.hitLog.push({ ev: 'f', ph: T.ph, d: +md.toFixed(4) }); }
    S.cur.set(tgt); S.w = 1;
    var lw = T.ph === 'out' ? 1 - (1 - CFG.lookW) * ss(T.u || 0) : 1;   // out-blend: head / neck hand back to the normal look-at weight so the last hit frame meets the first normal frame exactly
    for (var bi = 0, o = 0; bi < NB; bi++, o += 7) { var nn = NAMES[bi], b = g.b[nn]; if (!b) continue;
      if (lw < 1 && (nn === 'Neck' || nn === 'Head')) { _q.set(tgt[o], tgt[o + 1], tgt[o + 2], tgt[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); b.quaternion.slerp(_q, lw); b.position.set(b.position.x + (tgt[o + 4] - b.position.x) * lw, b.position.y + (tgt[o + 5] - b.position.y) * lw, b.position.z + (tgt[o + 6] - b.position.z) * lw); continue; }
      b.quaternion.set(tgt[o], tgt[o + 1], tgt[o + 2], tgt[o + 3]); b.position.set(tgt[o + 4], tgt[o + 5], tgt[o + 6]); }
    k.mm.updateMatrixWorld(true);
    if (view._gkCol && root.BH_GOALIE && root.BH_GOALIE.colliders) view._gkCol[i] = root.BH_GOALIE.colliders(i);
    var wr = k.m && k.m.parent; if (wr && wr.userData._hiLift) { wr.position.y = 0; wr.userData._hiLift = 0; }
    g.dbg994 = [mode, 'G_hit_' + T.ph, 1, +S.I.toFixed(2), +S.F.toFixed(2)]; API.hitPh = API.hitPh || []; API.hitPh[i] = T.ph;
    return true;
  }
  API.playHit = function (team) { var R = root.R3 || (root.BHP && BHP.R3), sim = (root.PRAC && PRAC.sim) || (root.BHP && BHP.sim); if (sim && sim.triggerGoalieHit) return sim.triggerGoalieHit(team); return false; };
  // ---- v0.9.117 HIGH LUNGE (Justin's Hockey_Goalie__High Lunge__Left__v01.blend f1..f75, R = X mirror). The sim starts it (snap.lg = [serial, 1 L / 2 R, caught, branch]) and moves his root;
  // here: capture the visible pose, blend ?glungebl frames into f1, play the clip at ?glungespd. CATCH (sim flag): the puck sticks in the glove bone, the clip plays on to f75, then eases to Ready
  // over ?glungeout frames. NO CATCH by f12: blend ?glungeout frames into a branch pose (1 low crouch, 2 knees facing across, 3 the existing pose that fits the puck), then the normal layer holds / releases it.
  function captureLg(g, S) { var f = new Float32Array(NB * 7); for (var bj = 0, o = 0; bj < NB; bj++, o += 7) { var b = g.b[NAMES[bj]]; if (!b) { f[o + 3] = 1; continue; } f[o] = b.quaternion.x; f[o + 1] = b.quaternion.y; f[o + 2] = b.quaternion.z; f[o + 3] = b.quaternion.w; f[o + 4] = b.position.x; f[o + 5] = b.position.y; f[o + 6] = b.position.z; }
    var d = S.lg.dir; S.lg = { t: 0, from: f, ph: 'in', dir: d, caught: 0, bt: 0 }; API.lungeN[d]++; API.tq.push('G_lunge' + d); API.lgLog.push({ ev: 'start', dir: d, hot: S.hot }); if (API.lgLog.length > 400) API.lgLog.shift(); }
  function lungeFrame(view, k, g, S, i, rd, clock, st, px, py, pz, save, mode) {
    var LG = S.lg, GD = (root.Bubble && root.Bubble.GLUNGE) || { spd: 1, bl: 3, out: 6 }, C = LUN[LG.dir].frames, spd = Math.max(.1, GD.spd || 1), bl = Math.max(0, GD.bl == null ? 3 : GD.bl), fps = LUN.fps || 24, blT = bl / fps / spd, outT = Math.max(1, GD.out == null ? 6 : GD.out) / fps / spd;
    var lgv = st && st.lg ? st.lg[i < 6 ? 0 : 1] : null, tgt = S.tgt, rdy; LG.t += rd;
    if (!S.cur) S.cur = new Float32Array(S.tgt);
    if (lgv && lgv[2] && !LG.caught) { LG.caught = 1; API.gloveN++; API.tq.push('G_glovesave'); API.lgLog.push({ ev: 'catch', t: +LG.t.toFixed(3) }); }
    var prev = API.dbg ? new Float32Array(S.cur) : null, lw = 1, n = C.length - 1, fi = (LG.t - blT) * fps * spd;
    if (LG.ph === 'branch') {
      LG.bt += rd; var ub = ss(LG.bt / outT); mix(LG.bf, LG.bp, ub, tgt); lw = 1 - (1 - CFG.lookW) * ub;
      if (ub >= 1) { S.lg = null; S.hot = LG.pn; S.hotT = 0; S.ezHot = LG.pn; S.ez = null; API.lgLog.push({ ev: 'branchEnd', pose: LG.pn }); }
    } else if (blT > 0 && LG.t < blT) { LG.ph = 'in'; mix(LG.from, C[0], ss(LG.t / blT), tgt); }
    else if (!LG.caught && fi >= 11 && lgv && lgv[3] > 0) {   // the sim says no catch (it decides at f12): branch from the exact clip pose he is in
      var br = lgv ? lgv[3] : 0, pn = br === 1 ? 'J_lowCrouch' : br === 3 ? (pickReach(px, py, pz, S.F, S.last, null) || 'J_lowCrouch') : 'J_landSettle';
      if (!LIB.poses[pn]) pn = LIB.poses.J_lowCrouch ? 'J_lowCrouch' : 'J_settled';
      LG.ph = 'branch'; LG.pn = pn; var bi0 = Math.min(n - 1, Math.max(0, Math.floor(fi))); LG.bf = mix(C[bi0], C[Math.min(n, bi0 + 1)], Math.min(1, Math.max(0, fi - bi0)), new Float32Array(NB * 7)); LG.bp = LIB.poses[pn].b; LG.bt = 0; LG.br = br; API.lgLog.push({ ev: 'branch', br: br, pose: pn }); mix(LG.bf, LG.bp, 0, tgt);
    } else if (fi <= n) { LG.ph = 'play'; var i0 = Math.min(n - 1, Math.max(0, Math.floor(fi))); mix(C[i0], C[Math.min(n, i0 + 1)], Math.min(1, Math.max(0, fi - i0)), tgt); }
    else {
      var u = (fi - n) / (fps * spd) / outT; LG.ph = 'out'; rdy = readyAt(clock + S.ph, S.tmp); var uu = Math.min(1, Math.max(0, u)); mix(C[n], rdy, ss(uu), tgt); lw = 1 - (1 - CFG.lookW) * ss(uu);
      if (u >= 1) { S.lg = null; S.hot = null; S.ezHot = null; S.ez = null; API.lgLog.push({ ev: 'end' }); }
    }
    if (prev) { var md = 0; for (var q = 0; q < tgt.length; q++) { if (q % 7 > 3) continue; var d = Math.abs(tgt[q] - prev[q]); if (d > md) md = d; } API.lgLog.push({ ev: 'f', ph: LG.ph, d: +md.toFixed(4) }); }
    S.cur.set(tgt); S.w = 1;
    for (var bi = 0, o = 0; bi < NB; bi++, o += 7) { var nn = NAMES[bi], b = g.b[nn]; if (!b) continue;
      if (lw < 1 && (nn === 'Neck' || nn === 'Head')) { _q.set(tgt[o], tgt[o + 1], tgt[o + 2], tgt[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); b.quaternion.slerp(_q, lw); b.position.set(b.position.x + (tgt[o + 4] - b.position.x) * lw, b.position.y + (tgt[o + 5] - b.position.y) * lw, b.position.z + (tgt[o + 6] - b.position.z) * lw); continue; }
      b.quaternion.set(tgt[o], tgt[o + 1], tgt[o + 2], tgt[o + 3]); b.position.set(tgt[o + 4], tgt[o + 5], tgt[o + 6]); }
    k.mm.updateMatrixWorld(true);
    if (view._gkCol && root.BH_GOALIE && root.BH_GOALIE.colliders) view._gkCol[i] = root.BH_GOALIE.colliders(i);
    API.lgPh = API.lgPh || []; API.lgPh[i] = S.lg ? S.lg.ph : null; API.lgStick = S.lg && S.lg.caught ? { i: i, bone: LG.dir === 'L' ? (LUN.handL || 'Hand_L') : (LUN.handR || 'Hand_R'), off: LG.dir === 'L' ? LUN.gloveLocal : (LUN.gloveLocalR || LUN.gloveLocal), k: k, g: g } : (API.lgStick && API.lgStick.i === i ? null : API.lgStick);
    g.dbg994 = [mode, 'G_lunge' + LG.dir + '_' + LG.ph, 1, +S.I.toFixed(2), +S.F.toFixed(2)];
    return true;
  }
  // the puck is placed by place() AFTER skPose / gkPose: re-seat it in the glove bone once the sim has frozen it
  (function () { var Rp = R3.prototype, oPlace = Rp.place; if (!oPlace) return;
    Rp.place = function (st) { var r = oPlace.apply(this, arguments); var K = API.lgStick;
      /* v0.9.154: pin the puck mesh in the glove ONLY while that exact goalie still owns the puck (st.c === K.i). Once he outlets / is poked loose / play stops,
         drop the pin so the mesh stays where place() put it = st.p (the sim puck, which the spotlight follows). */
      if (K && !(st && st.c === K.i && !(st.pg) && !(st.gone))) { API.lgStick = null; K = null; API.lgPinDrop154 = (API.lgPinDrop154 || 0) + 1; }
      if (K && this.puck && this.G && !this.rep) { var b = K.g.b[K.bone]; if (b) { b.updateWorldMatrix(true, false); _a.set(K.off[0], K.off[1], K.off[2]); b.localToWorld(_a); this.G.worldToLocal(_a); this.puck.position.copy(_a); this.puck.scale.set(1, 1, 1); this.puck.visible = true; } } return r; }; })();
  var oGk = R3.prototype.gkPose;
  R3.prototype.gkPose = function (st, dt) {
    var G2 = R3.GM2, F21 = root.Bubble && root.Bubble.F121; if (G2 && G2.fr && F21) G2.fr[5] = Math.max(.5, F21.gcovfr || 1);   // v0.9.121: drop-to-cover = 1-frame blend (?gcovfr)
    if (G2 && G2.fr) G2.fr[8] = Math.max(1, Math.round(CFG.ease / Math.max(1, CFG.snap || 1) * (G2.fps || 30)));   // BLOCK blend length = pose ease (s)
    var r = oGk ? oGk.apply(this, arguments) : undefined;
    if (!ON || !LIB || !this.pl) return r;
    var rd = (dt || 0) * (this.rep && root.BH_RSPD ? root.BH_RSPD : 1), clock = this.clock || 0;
    for (var i = 0; i < this.pl.length; i++) {
      var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.gk || !k.gk.b || !k.mm) continue;
      var g = k.gk, S = g.j994; if (!S) { S = g.j994 = API.st[i] = { cur: null, tgt: new Float32Array(NB * 7), tmp: new Float32Array(NB * 7), w: 0, I: 0, F: 0, hot: null, hotT: 0, ph: Math.random() * 3, mode: -1 }; }
      var mode = g.mode == null ? 1 : g.mode, off = k.pegged || (g.bhSlot && !/^G_(ready|stance|neutral)$/.test(g.bhSlot)) || (this.ftIdx && this.ftIdx[i] != null) || mode === 5;   // ready-type bhSlot (faceoff reset) keeps the layer on
      // puck in model space (+X his left, +Y up, +Z facing), metres
      var px = 0, py = 0, pz = 5, dist = 5;
      if (this.puck) { k.mm.updateMatrixWorld(true); this.puck.getWorldPosition(_v); k.mm.worldToLocal(_v); px = _v.x; py = Math.max(0, _v.y); pz = _v.z; dist = Math.hypot(px, pz); }
      var tm = null;   // predicted arrival x in his model frame (metres, +X his left), from the sim's target x for this goalie (st.gm[team][1])
      if (st && st.gm && st.gm[i < 6 ? 0 : 1] && this.G && root.THREE && mode >= 2) { var gx = st.gm[i < 6 ? 0 : 1][1]; if (gx != null) { _a.set(this.pl[i].position.x, 0, gx); this.G.localToWorld(_a); k.mm.worldToLocal(_a); tm = _a.x; } }
      var save = mode >= 2 && mode !== 5, blk = mode === 8;
      if (S.mode === 5 && mode !== 5) S.pop = 1;   // v0.9.121: missed / released cover -> pop straight up (?gpopfr frames)
      if (mode === 5 && F21) { S.w = 0; S.pop = 0; }   // covering: the GM2 smother pose owns him this frame (no slow fade of the stand-up layer)
      // v0.9.117 goalie hit: the sim's serial (snap.gh) starts it; never in a replay / fight / smother / forced-pose preview
      var ghv = st && !this.rep && st.gh ? st.gh[i < 6 ? 0 : 1] : null;
      if (ghv != null) { if (S.ghSer == null) S.ghSer = ghv; else if (ghv !== S.ghSer) { S.ghSer = ghv; if (!off && !S.hit && !S.lg && LIB.hit && !API.force) { S.hit = { pend: 1 }; S.hitClk = clock; } } }
      if (S.hit && !S.hit.pend && (this.rep || k.pegged || (this.ftIdx && this.ftIdx[i] != null) || API.force)) S.hit = null;
      if (S.hit && !S.hit.pend) { if (hitFrame(this, k, g, S, i, rd, clock, save, mode)) { g.dbg994[2] = 1; continue; } }
      var lgv0 = st && !this.rep && st.lg ? st.lg[i < 6 ? 0 : 1] : null;
      if (lgv0) { if (S.lgSer == null) S.lgSer = lgv0[0]; else if (lgv0[0] !== S.lgSer) { S.lgSer = lgv0[0]; if (!off && !S.hit && !S.lg && LUN && lgv0[1] && !API.force) { S.lg = { pend: 1, dir: lgv0[1] === 2 ? 'R' : 'L' }; } } }
      if (S.lg && !S.lg.pend && (this.rep || k.pegged || (this.ftIdx && this.ftIdx[i] != null) || API.force)) { S.lg = null; API.lgStick = null; }
      if (S.lg && !S.lg.pend && LUN) { if (lungeFrame(this, k, g, S, i, rd, clock, st, px, py, pz, save, mode)) { continue; } }
      // intensity: proximity + save, fast rise, slow fall; fatigue: bumps on each big move, recovers in ~2 s
      var It = cl(1 - (dist - 2) / CFG.mid, 0, 1) * .8 + (save ? .4 : 0); It = cl(It, 0, 1);
      S.I += (It - S.I) * (1 - Math.exp(-rd * (It > S.I ? 3 : .6)));
      S.F *= Math.exp(-rd / CFG.fTau);
      var wT, rate = CFG.rateIn, fz = API.force, hi7 = mode === 7;
      if (fz) { if (fz === 'ready') readyAt(clock + S.ph, S.tgt); else if (LIB.poses[fz]) S.tgt.set(LIB.poses[fz].b); wT = 1; S.hot = fz; }
      else if (off) { wT = 0; }
      else if (blk) {   // BLOCK: the GM2 pose (upright, pads dropped straight down) is the pose; this layer only follows it (no library lunge poses), so its own ease / delay come from GM2.fr[8] + the sim's poseDelay
        for (var bj = 0, bo = 0; bj < NB; bj++, bo += 7) { var bb = g.b[NAMES[bj]]; if (!bb) continue; S.tgt[bo] = bb.quaternion.x; S.tgt[bo + 1] = bb.quaternion.y; S.tgt[bo + 2] = bb.quaternion.z; S.tgt[bo + 3] = bb.quaternion.w; S.tgt[bo + 4] = bb.position.x; S.tgt[bo + 5] = bb.position.y; S.tgt[bo + 6] = bb.position.z; }
        S.hot = null; S.ez = null; S.ezHot = null; wT = 1; rate = 40;
      }
      else if (save) {
        if (!S.hot || S.mode !== mode) { var pk = pickReach(px, py, pz, S.F, S.last, tm); if (pk !== S.hot) { S.hot = pk; S.last = pk; S.F = Math.min(1, S.F + CFG.fUp * (ATHL[pk] ? 1 : .5)); } S.hotT = 0; }
        if (hi7 && S.hot !== 'J_tallStretch') { S.hot = 'J_tallStretch'; S.last = S.hot; }
        S.hotT += rd; S.tgt.set(LIB.poses[S.hot].b); wT = CFG.saveW;
        if (S.ezHot !== S.hot) { S.ezHot = S.hot; S.ez = hi7 ? null : { from: new Float32Array(S.cur || S.tgt), t: (CFG.snap > 0 && S.pSave ? -CFG.hold / (G2 && G2.fps || 30) : 0) }; }   // v0.9.107: pose-to-pose = brief hold (?ghold frames) then a fast attack   // v0.9.99: soft ease INTO the save pose (high catch snaps)
        if (hi7) rate = 24 / Math.max(1, Math.min(2, root.BH_BLEND || 2));
      } else {
        S.ezHot = null; S.ez = null;
        // after a save: hold, then ease back to Ready (slower when tired)
        if (S.hot && !LIB.poses[S.hot]) { API.badHot = S.hot; S.hot = null; }   // v0.9.117 guard: a non-pose label (e.g. forced 'ready' from the panel) must never be read as a pose
        if (S.hot && S.hotT < CFG.holdT) { S.hotT += rd; S.tgt.set(LIB.poses[S.hot].b); }
        else {
          S.hot = null; readyAt(clock + S.ph, S.tgt);
          var hotW = cl((S.I - .5) / .45, 0, 1) * (1 - S.F) * CFG.hotMax;
          if (hotW > .01) { var H = LIB.poses[S.I > .85 ? 'J_wideCrouch' : 'J_settled']; if (H) mix(S.tgt, H.b, hotW, S.tgt); }
          rate = CFG.rateOut * (1 - .45 * S.F);
        }
        wT = dist < CFG.mid ? 1 : dist > CFG.far ? CFG.wFar : 1 - (1 - CFG.wFar) * (dist - CFG.mid) / (CFG.far - CFG.mid);
      }
      S.mode = mode; S.pSave = save;
      if (!S.cur) S.cur = new Float32Array(S.tgt);
      var popNow = S.pop && !save && !fz; if (popNow) { S.cur.set(S.tgt); S.pop = 0; }
      if (save && S.ez && !fz) { S.ez.t += rd; var eu = Math.max(0, Math.min(1, S.ez.t / Math.max(.05, CFG.ease / (CFG.snap > 0 ? Math.max(1, CFG.snap) : 1)))); eu = CFG.snap > 0 ? 1 - Math.pow(1 - eu, 3) : (eu < .5 ? 4 * eu * eu * eu : 1 - Math.pow(-2 * eu + 2, 3) / 2); mix(S.ez.from, S.tgt, eu, S.cur); }   // steep arching ease-in-out over CFG.ease s
      else { var e = 1 - Math.exp(-rd * rate); if (this.rep && !rd) e = 0; mix(S.cur, S.tgt, e, S.cur); }
      S.w += (wT - S.w) * (popNow && F21 ? Math.min(1, 1 / Math.max(1, F21.gpopfr || 1)) : (1 - Math.exp(-rd * (wT > S.w ? 8 : 5))));
      if (S.w < .003) { if (S.hit && S.hit.pend) capture(g, S); if (S.lg && S.lg.pend) captureLg(g, S); continue; }
      var c = S.cur, w = S.w;
      for (var bi = 0, o = 0; bi < NB; bi++, o += 7) {
        var n = NAMES[bi], b = g.b[n]; if (!b) continue;
        var bw = (n === 'Neck' || n === 'Head') && !save && !fz ? w * CFG.lookW : w;
        _q.set(c[o], c[o + 1], c[o + 2], c[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
        b.quaternion.slerp(_q, bw);
        b.position.set(b.position.x + (c[o + 4] - b.position.x) * bw, b.position.y + (c[o + 5] - b.position.y) * bw, b.position.z + (c[o + 6] - b.position.z) * bw);
      }
      if (S.lg && S.lg.pend) captureLg(g, S);
      if (S.hit && S.hit.pend) capture(g, S);   // pose he is actually showing = where the hit blends from
      k.mm.updateMatrixWorld(true);
      if (this._gkCol && root.BH_GOALIE && root.BH_GOALIE.colliders) this._gkCol[i] = root.BH_GOALIE.colliders(i);
      // a little lift so the high catch reads as up on his toes
      var wr = k.m && k.m.parent; if (wr) { if (hi7) { wr.position.y = .01; wr.userData._hiLift = 1; } else if (wr.userData._hiLift) { wr.position.y = 0; wr.userData._hiLift = 0; } }
      // v0.9.99 FEET SHUFFLE (visual only, applied after the colliders were read): tiny random side-to-side scooches while standing / ready, more often while he moves
      if (CFG.shuf && !save && !fz && !off) shuffleFeet(this, k, g, S, i, rd);
      g.dbg994 = [mode, S.hot || 'ready', +S.w.toFixed(2), +S.I.toFixed(2), +S.F.toFixed(2)];
    }
    return r;
  };
  // ?nets=: the view's net frame is built at .045 high; stretch it to the sim's net height (width already follows Bubble.GW)
  var NT = root.Bubble && root.Bubble.NETS;
  if (NT && NT.on) { var oPl = R3.prototype.place; R3.prototype.place = function (st) { var r = oPl ? oPl.apply(this, arguments) : undefined;
    if (!this._nets994 && this.nets && this.nets.length) { this._nets994 = 1; var sy = NT.h / .045; this.nets.forEach(function (n) { if (!n.userData.noStretch) n.scale.y *= sy; }); } return r; }; }   // v0.9.152: the custom GLB net is already built to NETS.h
})(window);


/* ---- gksnap_v09141.js ---- */
/* v0.9.122 goalie clips (anim/goalie_v02/goalie_snap_v09122.json, exported from temp copies of his two new .blend files):
   1. BREATHING READY: IntenseIntimidatingReady__Center__v01 f1-59 replaces the ready loop the goalie layer idles in (it already blends in/out of every
      save / hit / lunge and runs wherever he is, in or out of the net). ?gbreath = breathing intensity (scales each frame's offset from the loop's mean pose; 0 = still, 1 = as keyed).
   2. SNAP GLOVE SAVE (LeftMid): f1 = ready, f1-3 twist-and-snap (f3 = contact), caught branch f9 caught / f15 settle / f20 look at glove / f26 toss / f30 ready.
      Trigger: an inbound puck predicted to arrive glove-side, upper-middle, close to his body. Contact = puck within ?gcatchr metres of the Hand_L glove point during f2-f4.
      Caught (the sim gives the goalie the puck within a few frames of contact): puck pinned to the glove until the f26 toss, clip plays to f30 and blends out.
      Missed: ?gmissfr follow-through frames past f3, then a ?gmissbl-frame blend into whatever the layer underneath is doing.
      ?gsnapspd: speed of f1-f3 (1 = keyed 3 frames to contact at 24 fps = 125 ms; 1.5 = 2 frames = 83 ms). ?gsnapbl: blend-in frames into f1.
      RECOIL (additive, on top of any blend): Hand_L rolls back on the wrist (?grec rad) and LowerArm_L takes a small knock along the impact direction (?grecarm rad), over ?grecfr frames.
      Mirror for the blocker side: ?gsnapr=1 (default 0: Hand_R carries the blocker + CTRL_stick, so a mirrored "glove" catch would catch with the blocker).
   No control objects: the glove point is the Hand_L bone world matrix x gloveLocal (same offset as the High Lunge).
   Cost: one extra 63-bone pose mix + write only while a snap clip plays (~0.5 s, about 0.05 ms/frame); breathing = the existing ready lookup (no extra cost),
   re-scaled only when the dial changes; trigger test = a few vector ops per goalie per frame. JSON ~320 KB, loaded once. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, API = root.BH994; if (!R3 || !API || !API.on || R3.prototype._gks122) return; R3.prototype._gks122 = 1;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }
  var F = B.F122 = { gbreath: qn('gbreath', 1), gsnap: qn('gsnap', 1), gsnapspd: qn('gsnapspd', 1), gsnapbl: qn('gsnapbl', 1), gcatchr: qn('gcatchr', .3), gmissfr: qn('gmissfr', 2), gmissbl: qn('gmissbl', 4),
    grec: qn('grec', .5), grecarm: qn('grecarm', .2), grecfr: qn('grecfr', 5), gsnapr: qn('gsnapr', 0), log: { start: 0, contact: 0, caught: 0, miss: 0, toss: 0 } };
  var D = null, NB = 0, NAMES = null, readyRaw = null, breathK = null, mean = null;
  fetch('anim/goalie_v02/goalie_snap_v09122.json?b=9122').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) { if (!j || !j.snap) return; D = API.snap122 = j; NAMES = j.bones; NB = NAMES.length; readyRaw = j.ready; });
  function nlerp(a, b, u, out) { for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, x = 0, k;
      for (k = 0; k < 4; k++) { out[o + k] = a[o + k] + (s * b[o + k] - a[o + k]) * u; x += out[o + k] * out[o + k]; } x = 1 / Math.sqrt(x || 1); for (k = 0; k < 4; k++) out[o + k] *= x;
      for (k = 4; k < 7; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * u; } return out; }
  function applyBreath() {   // ready loop = mean + k x (frame - mean), quats renormalised
    var LIB = API.lib; if (!LIB || !readyRaw || breathK === F.gbreath) return; breathK = F.gbreath; var n = readyRaw.length, L = readyRaw[0].length, i, j;
    if (!mean) { mean = new Float32Array(L); for (i = 0; i < n; i++) for (j = 0; j < L; j++) mean[j] += readyRaw[i][j] / n; }
    LIB.ready = readyRaw.map(function (f) { return Array.from(nlerp(mean, f, breathK, new Float32Array(L))); }); API.breath122 = breathK; }
  function clipPose(C, fi, out) { var n = C.length - 1, f = Math.max(0, Math.min(n, fi - 1)), i0 = Math.floor(f); return nlerp(C[i0], C[Math.min(n, i0 + 1)], f - i0, out); }
  var V = function () { return new THREE.Vector3(); }, _p = V(), _g = V(), _w = V(), _ax = V(), _q = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _qp = new THREE.Quaternion();
  function glovePt(k, side, out) { var b = k.gk.b[side === 'R' ? 'Hand_R' : 'Hand_L']; if (!b) return null; var gl = side === 'R' ? D.snap.gloveLocalR : D.snap.gloveLocal; b.updateWorldMatrix(true, false); out.set(gl[0], gl[1], gl[2]); b.localToWorld(out); return out; }
  API.snapPlay = function (team, caught, side) { API.snapReq = { t: team == null ? -1 : team, caught: caught == null ? 1 : caught, side: side || 'L' }; return true; };
  var oGk = R3.prototype.gkPose;
  R3.prototype.gkPose = function (st, dt) {
    var r = oGk ? oGk.apply(this, arguments) : undefined;
    try { if (!D || !API.lib || !this.pl) return r; applyBreath(); var rd = dt || 0, me = this;
      for (var i = 0; i < this.pl.length; i++) { var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.gk || !k.gk.b || !k.mm) continue;
        var g = k.gk, G = g.s122 || (g.s122 = { on: 0, pv: null }), S = g.j994 || {}, team = i < 6 ? 0 : 1, live = !this.rep && st && !st.pg;
        // puck in his model frame (metres) + velocity
        if (this.puck) { k.mm.updateMatrixWorld(true); this.puck.getWorldPosition(_p); k.mm.worldToLocal(_p); } var vx = 0, vy = 0, vz = 0;
        if (G.pv && rd > 1e-4) { vx = (_p.x - G.pv[0]) / rd; vy = (_p.y - G.pv[1]) / rd; vz = (_p.z - G.pv[2]) / rd; } G.pv = [_p.x, _p.y, _p.z];
        var req = API.snapReq && (API.snapReq.t < 0 || API.snapReq.t === team) ? API.snapReq : null;
        if (!G.on && (req || (live && F.gsnap > 0 && st.c !== i && !S.hit && !S.lg && !API.force && vz < -1.5))) {
          var tC = (2 / 24) / Math.max(.3, F.gsnapspd) + F.gsnapbl / 24, tA = req ? 0 : _p.z / -vz, ax = _p.x + vx * tA, ay = _p.y + vy * tA, side = req ? req.side : ax > 0 ? 'L' : 'R';
          var ok = req || (tA > 0 && tA < tC + .06 && Math.abs(ax) > .12 && Math.abs(ax) < .8 && ay > .6 && ay < 1.3 && (side === 'L' || F.gsnapr > 0));
          if (ok) { G.on = 1; G.t = 0; G.side = side; G.fi = 1; G.ph = 'snap'; G.caught = 0; G.contact = 0; G.forced = req ? req.caught : -1; G.w = 0; G.rec = null; G.from = null; G.cf = -1; F.log.start++; API.snapReq = null; }
        }
        if (!G.on) { if (G.pin) G.pin = 0; if (API.snapPin && API.snapPin.k === k) API.snapPin = null; continue; }   /* v0.9.154: no stale pin */
        if (this.rep || k.pegged || (this.ftIdx && this.ftIdx[i] != null)) { G.on = 0; G.pin = 0; if (API.snapPin && API.snapPin.k === k) API.snapPin = null; continue; }   /* v0.9.154 */
        G.t += rd; var bl = Math.max(1e-3, F.gsnapbl / 24), C = D.snap[G.side].frames, cw = D.snap.catchWin, wT = 1;
        if (G.ph === 'snap') { G.fi = 1 + Math.max(0, G.t - bl) * 24 * Math.max(.3, F.gsnapspd); G.w = Math.min(1, G.t / bl);
          if (G.fi >= cw[0] && !G.contact) { var gp = glovePt(k, G.side, _g); if (gp) { k.mm.worldToLocal(_w.copy(gp)); var dd = Math.hypot(_w.x - _p.x, _w.y - _p.y, _w.z - _p.z);
              if (dd < F.gcatchr || G.forced >= 0) { G.contact = 1; G.cf = G.fi; F.log.contact++; var vm = Math.hypot(vx, vy, vz) || 1; G.rec = { t: 0, d: G.forced >= 0 ? [0, 0, -1] : [vx / vm, vy / vm, vz / vm] }; } } }
          if (G.contact && !G.caught && (G.forced === 1 || (G.forced < 0 && st && st.c === i))) { G.caught = 1; F.log.caught++; }
          if (G.fi >= 3) { if (G.caught || (G.contact && G.forced < 0 && G.fi < cw[1])) { if (G.caught) { G.ph = 'hold'; G.th = 0; G.pin = 1; } }
            if (!G.caught && G.fi >= cw[1]) { G.ph = 'miss'; G.th = 0; F.log.miss++; } } }
        else if (G.ph === 'hold') { G.th += rd; G.fi = Math.min(30, 3 + G.th * 24); if (G.forced < 0 && st && st.c !== i && G.fi < 26) G.pin = 0; if (G.fi >= 26 && G.pin) { G.pin = 0; F.log.toss++; } if (G.fi >= 27) wT = Math.max(0, (30 - G.fi) / 3); if (G.fi >= 30) G.on = 0; }
        else if (G.ph === 'miss') { G.th += rd; G.fi = Math.min(30, 3 + Math.min(F.gmissfr, G.th * 24)); var mb = Math.max(1, F.gmissbl) / 24, tm = G.th - F.gmissfr / 24; if (tm > 0) wT = Math.max(0, 1 - tm / mb); if (wT <= 0) G.on = 0; }
        var w = Math.min(G.w, wT); API.snapState = API.snapState || []; API.snapState[i] = { ph: G.ph, fi: +G.fi.toFixed(2), w: +w.toFixed(2), caught: G.caught, contact: G.contact, side: G.side };
        if (!G.on) { if (API.snapPin && API.snapPin.k === k) API.snapPin = null; continue; }   /* v0.9.154: snap finished this frame -> clear its pin */
        var cur = G.buf || (G.buf = new Float32Array(NB * 7)); clipPose(C, G.fi, cur);
        for (var bi = 0, o = 0; bi < NB; bi++, o += 7) { var b = g.b[NAMES[bi]]; if (!b) continue; _q.set(cur[o], cur[o + 1], cur[o + 2], cur[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); b.quaternion.slerp(_q, w);
          b.position.set(b.position.x + (cur[o + 4] - b.position.x) * w, b.position.y + (cur[o + 5] - b.position.y) * w, b.position.z + (cur[o + 6] - b.position.z) * w); }
        // additive recoil on top of whatever is blended
        if (G.rec) { G.rec.t += rd; var T = Math.max(1, F.grecfr) / 24, u = G.rec.t / T; if (u >= 1) G.rec = null; else { var env = Math.sin(Math.PI * u) * (1 - u * .3), sgn = G.side === 'R' ? -1 : 1;
            var hb = g.b[G.side === 'R' ? 'Hand_R' : 'Hand_L']; if (hb) { _q.setFromAxisAngle(_ax.set(1, 0, 0), -F.grec * env * sgn); hb.quaternion.multiply(_q); }
            var la = g.b[G.side === 'R' ? 'LowerArm_R' : 'LowerArm_L']; if (la && la.parent) { _w.set(G.rec.d[0], G.rec.d[1], G.rec.d[2]).transformDirection(k.mm.matrixWorld); _ax.set(0, 1, 0).cross(_w); if (_ax.lengthSq() > 1e-8) { _ax.normalize();
                _qw.setFromAxisAngle(_ax, F.grecarm * env); la.parent.getWorldQuaternion(_qp); _q.copy(_qp).invert().multiply(_qw).multiply(_qp); la.quaternion.premultiply(_q); } } } }
        k.mm.updateMatrixWorld(true);
        API.snapPin = G.pin ? { k: k, side: G.side } : (API.snapPin && API.snapPin.k === k ? null : API.snapPin);
      }
    } catch (e) { if (!API._e122) { API._e122 = String(e); try { console.error('[v0.9.122 gksnap]', e); } catch (e2) { } } }
    return r;
  };
  var oPl = R3.prototype.place; R3.prototype.place = function (st) { var r = oPl ? oPl.apply(this, arguments) : undefined; var P = API.snapPin;
    /* v0.9.154: same rule for the snap-glove hold: only while the goalie this glove belongs to owns the puck */
    if (P && !(st && this.pl && (function () { for (var q = 0; q < this.pl.length; q++) { var kk = this.pl[q] && this.pl[q].userData && this.pl[q].userData.sk; if (kk === P.k) return st.c === q; } return false; }).call(this) && !(st.pg) && !(st.gone))) { API.snapPin = null; P = null; API.snapPinDrop154 = (API.snapPinDrop154 || 0) + 1; }
    if (P && D && this.puck && this.G && !this.rep && glovePt(P.k, P.side, _g)) { this.G.worldToLocal(_g); this.puck.position.copy(_g); this.puck.visible = true; } return r; };
  // practice page: buttons for the new clips
  if (/practice/.test(location.pathname)) { var mk = function () { var d = document.createElement('div'); d.id = 'gks122'; d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:40;display:flex;gap:6px;flex-wrap:wrap;font:700 12px system-ui';
      [['Snap glove: catch', function () { API.snapPlay(-1, 1, 'L'); }], ['Snap glove: miss', function () { API.snapPlay(-1, 0, 'L'); }], ['Snap (mirror R)', function () { API.snapPlay(-1, 1, 'R'); }], ['Breathing ready', function () { API.force = API.force === 'ready' ? null : 'ready'; }]].forEach(function (b) {
        var e = document.createElement('button'); e.textContent = b[0]; e.className = 'gks122'; e.style.cssText = 'padding:8px 12px;border-radius:16px;border:2px solid #7dffb0;background:#0b2a1c;color:#7dffb0;cursor:pointer'; e.addEventListener('click', function (ev) { ev.stopPropagation(); b[1](); }); d.appendChild(e); });
      document.body.appendChild(d); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mk); else mk(); }
})(window);


/* ---- gkkick_v09141_b6.js ---- */
/* v0.9.141 b6 GOALIE SPINNING ROUNDHOUSE KICK (view layer + small sim nudge), from Justin's Hockey_Goalie__LeftSpinningRoundhouseKick.blend
   (anim/goalie_v02/goalie_kick_v09141_b6.json, exported from a copy). Despite the file name, the kicking leg is the RIGHT foot:
   frames 3-7 the right skate swings around behind him, frames 9-10 full extension out in front at about chest height (skate ~1.0-1.14 m),
   frame 22 back in his ready pose. The clip is blended in from his current pose over gkickbl frames and back out over the last 3 frames.
   Trigger (live play; b6 uses puck closing on the goalie along local forward z): a lobbed puck (airborne, coming down) or a puck heading to a spot roughly in front of him, arriving in about the
   time it takes to reach frame 9. Practice: "Roundhouse kick" button previews it.
   Contact: if the puck meets the right skate around frames 8-11 he drills it away (out toward the side boards / up ice).
   Optional rare chop (gkchop 0 by default = off; gkchopp chance when enabled, default .15): the puck splits in two and play stops for a face-off.
   Practice controls: "Chop puck on/off". Dials: gkick 1, gkickspd 1, gkickbl 2, gkickr .6, gkickpow 2.6, gkchop 0, gkchopp .15. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, API = root.BH994; if (!R3 || !B || !API || R3.prototype._gkkick6) return; R3.prototype._gkkick6 = 1;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }
  var F = B.F141K = { gkick: qn('gkick', 1), gkickspd: qn('gkickspd', 1), gkickbl: qn('gkickbl', 2), gkickr: qn('gkickr', .6), gkickpow: qn('gkickpow', 2.6),
    gkchop: qn('gkchop', 0), gkchopp: qn('gkchopp', .15), gkickw: qn('gkickw', .09), gkickh0: qn('gkickh0', .03), gkickh1: qn('gkickh1', .1), gkickd: qn('gkickd', .07), log: { start: 0, preview: 0, contact: 0, drill: 0, chop: 0, done: 0 } };
  var D = null, NB = 0, NAMES = null;
  fetch('anim/goalie_v02/goalie_kick_v09141_b6.json?b=91416').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) {
    if (!j || !j.frames) return; D = API.kick6 = j; NAMES = j.bones; NB = NAMES.length; F.log.loaded = j.frames.length; });
  function nlerp(a, b, u, out) { for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, x = 0, k;
      for (k = 0; k < 4; k++) { out[o + k] = a[o + k] + (s * b[o + k] - a[o + k]) * u; x += out[o + k] * out[o + k]; } x = 1 / Math.sqrt(x || 1); for (k = 0; k < 4; k++) out[o + k] *= x;
      for (k = 4; k < 7; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * u; } return out; }
  function clipPose(C, fi, out) { var n = C.length - 1, f = Math.max(0, Math.min(n, fi - 1)), i0 = Math.floor(f); return nlerp(C[i0], C[Math.min(n, i0 + 1)], f - i0, out); }
  var _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion();
  API.kickPlay = function (team) { API.kickReq = { t: team == null ? -1 : team }; return true; };
  function simOf() { return (root.BHT && root.BHT.sim) || (root.PRAC && root.PRAC.sim) || (root.BHP && root.BHP.sim) || (B.MENU141 && B.MENU141.sim) || null; }
  function gkIndex(team) { var TR = B.TR || []; for (var i = 0; i < TR.length; i++) if (TR[i] && TR[i].k === 'G' && TR[i].t === team) return i; return team === 0 ? 0 : 6; }

  // ---------- sim side: drill the puck away, or the rare chop ----------
  var chop = null;
  function drill(sim, team, chopIt) {
    var gq = null; try { gq = B.pos(B.TR[gkIndex(team)], .5); } catch (e) {}
    var face = gq ? (gq[1] < 1 ? 1 : -1) : (team === 0 ? -1 : 1);   // bottom goalie faces +y, top goalie faces -y: drill up ice
    if (chopIt) {
      chop = { p: sim.p.slice(), t: 0, dir: face }; sim.v = [0, 0]; sim.vz = 0; sim.pause = Math.max(sim.pause || 0, 2.2); sim.msg = 'PUCK CHOPPED!';
      F.log.chop++;
      setTimeout(function () { try { if (chop) { chop = null; if (sim.faceoff) sim.faceoff(); sim.msg = ''; } } catch (e) {} }, 2000);
      return;
    }
    var side = sim.p[0] >= .5 ? 1 : -1;
    sim.v = [side * F.gkickpow * .75, face * F.gkickpow * .66]; sim.vz = .6; sim.c = -1; sim.cool = gkIndex(team); sim.coolT = .3;
    F.log.drill++;
  }

  var oGk = R3.prototype.gkPose;
  R3.prototype.gkPose = function (st, dt) {
    var r = oGk ? oGk.apply(this, arguments) : undefined;
    try {
      if (!D || !this.pl) return r; var rd = dt || 0;
      for (var i = 0; i < this.pl.length; i++) { var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.gk || !k.gk.b || !k.mm) continue;
        var g = k.gk, K = g.k6 || (g.k6 = { on: 0, pv: null }), team = i < 6 ? 0 : 1, live = !this.rep && st && !st.pg;
        // b6: read the puck from the sim (rink units). The goalie model's local frame turns with him, which made local puck positions jump.
        var sim = simOf(), px = 0, py = 0, pz = 0, pvx = 0, pvy = 0, pvz = 0, haveP = false;
        if (sim && sim.p && sim.v) { px = sim.p[0]; py = sim.p[1]; pz = sim.z || 0; pvx = sim.v[0]; pvy = sim.v[1]; pvz = sim.vz || 0; haveP = true; }
        var req = API.kickReq && (API.kickReq.t < 0 || API.kickReq.t === team) ? API.kickReq : null;
        var snapOn = g.s122 && g.s122.on;
        var sst = sim || st;
        if (!K.on && haveP && (req || (live && F.gkick > 0 && !snapOn && sst.c !== i && !(sst.dn && sst.dn[i] > 0)))) {
          var spd = Math.max(.3, F.gkickspd), tHit = (8 / 24) / spd + F.gkickbl / 24;
          var ok = false, kind = '';
          if (req) { ok = true; kind = 'preview'; }
          else {
            var gq = null; try { gq = B.pos(B.TR[i], .5); } catch (e) {}
            if (gq) {
              var face = gq[1] < 1 ? 1 : -1;                 // bottom goalie (y ~ .18) faces +y, top goalie faces -y
              var dyF = (py - gq[1]) * face, vToward = -pvy * face;   // distance in front of him, speed closing on him
              if (dyF > .02 && vToward > .25) {
                var tA = Math.max(0, dyF - F.gkickd) / vToward, ax = (px + pvx * tA) - gq[0];   // meet the puck about gkickd in front of him, where the extended skate reaches
                var hA = pz + pvz * tA - 1.8 * tA * tA, hb = hA, tb = tA;   // if it lands first, follow the bounce (restitution ~.7)
                for (var bi2 = 0; bi2 < 3 && hb < 0; bi2++) { var disc = pvz * pvz + 7.2 * pz; var tl = (pvz + Math.sqrt(Math.max(0, disc))) / 3.6; if (tl >= tb || tl < 0) break;
                  var vl = -(pvz - 3.6 * tl) * .7, tr = tb - tl; hb = vl * tr - 1.8 * tr * tr; tb = tr; pvz = vl - 3.6 * tr; pz = 0; }
                hA = hb;
                var inFront = Math.abs(ax) < F.gkickw && hA > F.gkickh0 && hA < F.gkickh1;
                var lob = pz > .03 || hA > .035;
                if (tA > .1 && tA < tHit + .1 && inFront) { ok = true; kind = lob ? 'lob' : 'front'; }
              }
            }
          }
          if (ok) { K.on = 1; K.t = 0; K.fi = 1; K.hit = 0; K.kind = kind; K.preview = !!req; API.kickReq = null; F.log.start++; if (req) F.log.preview++; F.log.lastKind = kind; }
        }
        if (!K.on) continue;
        if ((this.rep && !K.preview) || k.pegged || (this.ftIdx && this.ftIdx[i] != null)) { K.on = 0; continue; }
        K.t += rd; var spd2 = Math.max(.3, F.gkickspd);
        K.fi = 1 + K.t * 24 * spd2;
        var bl = Math.max(1e-3, F.gkickbl / 24 / spd2), w = Math.min(1, K.t / bl);
        if (K.fi > 19) w = Math.min(w, Math.max(0, (22 - K.fi) / 3));
        if (K.fi >= 22) { K.on = 0; F.log.done++; API.kickState = API.kickState || []; API.kickState[i] = { on: 0, fi: 22 }; continue; }
        API.kickState = API.kickState || []; API.kickState[i] = { on: 1, fi: +K.fi.toFixed(2), w: +w.toFixed(2), kind: K.kind, hit: K.hit };
        var cur = K.buf || (K.buf = new Float32Array(NB * 7)); clipPose(D.frames, K.fi, cur);
        for (var bi = 0, o = 0; bi < NB; bi++, o += 7) { var b = g.b[NAMES[bi]]; if (!b) continue; _q.set(cur[o], cur[o + 1], cur[o + 2], cur[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); b.quaternion.slerp(_q, w);
          b.position.set(b.position.x + (cur[o + 4] - b.position.x) * w, b.position.y + (cur[o + 5] - b.position.y) * w, b.position.z + (cur[o + 6] - b.position.z) * w); }
        k.mm.updateMatrixWorld(true);
        K.posed = 1;
        // contact window around full extension (frames 8-11)
        if (!K.hit && !K.preview && K.posed && K.fi >= 8 && K.fi <= 11 && this.puck) {
          var tb = g.b.Toe_R || g.b.Foot_R;
          if (tb) { tb.updateWorldMatrix(true, false); _s.setFromMatrixPosition(tb.matrixWorld); if (g.b.Toe_R) { _s.set(0, 0, 0); tb.localToWorld(_s); }
            k.mm.updateMatrixWorld(true); this.puck.getWorldPosition(_p); k.mm.worldToLocal(_p); k.mm.worldToLocal(_s); var dd = _s.distanceTo(_p);
            if (dd < F.gkickr) { K.hit = 1; F.log.contact++; F.log.contactFrame = +K.fi.toFixed(2); F.log.contactDist = +dd.toFixed(3);
              var sim2 = simOf(); if (sim2 && sim2.p && sim2.v && !(sim2.c === i)) { var chopIt = F.gkchop > 0 && Math.random() < F.gkchopp; drill(sim2, team, chopIt); K.chop = chopIt ? 1 : 0; } } }
        }
      }
      if (chop) chop.t += rd;
    } catch (e) { if (!F.err) { F.err = String(e && e.stack || e); try { console.error('[b6 kick]', e); } catch (e2) {} } }
    return r;
  };

  // chopped puck halves: drawn over the rink while play is stopped
  var oR = R3.prototype.render;
  if (oR) R3.prototype.render = function () {
    var r = oR.apply(this, arguments);
    try {
      if (chop && this.puck) {
        if (!this._chop6) { var m = this.puck.material; this._chop6 = [0, 1].map(function () { var h = this.puck.clone(); h.material = m; h.scale.set(.5, 1, 1); this.puck.parent.add(h); return h; }, this); }
        this.puck.visible = false; var u = Math.min(1, chop.t / .35), off = .012 + u * .05;
        this._chop6[0].visible = this._chop6[1].visible = true;
        this._chop6[0].position.copy(this.puck.position); this._chop6[1].position.copy(this.puck.position);
        this._chop6[0].position.x -= off; this._chop6[1].position.x += off; this._chop6[0].rotation.z = u * .5; this._chop6[1].rotation.z = -u * .5;
      } else if (this._chop6) { this._chop6[0].visible = this._chop6[1].visible = false; if (this.puck) this.puck.visible = true; }
    } catch (e) {}
    return r;
  };

  // practice buttons
  if (/practice/.test(location.pathname)) { var mk = function () { var d = document.createElement('div'); d.id = 'gkk6'; d.style.cssText = 'position:fixed;right:8px;top:44%;z-index:85;display:flex;gap:6px;flex-wrap:wrap;font:700 12px system-ui';
      var bs = [['Roundhouse kick', function () { API.kickPlay(-1); }], ['Chop puck: off', function (e) { F.gkchop = F.gkchop > 0 ? 0 : 1; e.textContent = F.gkchop > 0 ? 'Chop puck: on' : 'Chop puck: off'; }]];
      bs.forEach(function (b) { var e = document.createElement('button'); e.textContent = b[0]; e.className = 'gkk6'; e.style.cssText = 'padding:8px 12px;border-radius:16px;border:2px solid #ffd27a;background:#2a1c0b;color:#ffd27a;cursor:pointer';
        e.addEventListener('click', function (ev) { ev.stopPropagation(); b[1](e); }); d.appendChild(e); });
      document.body.appendChild(d); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mk); else mk(); }
})(window);


/* ---- v0995.js ---- */
/* v0.9.95 view/UI layer (sim tricks live in simfx_v0995.js).
   - Replay mode, saved in localStorage 'bh-replay': 'normal' (v0.9.94 replays), 'gc' (goalie cam), 'off' (goal banner only).
     ?replay=normal|gc|off overrides for the session. In-game chip (bottom-left) cycles it.
   - Goalie cam: the last 5 s before the goal from three slow 3/4 rails around the defending goalie
     (dolly / slow pan, goalie + puck framed to ~1/3-2/3 of the frame), last part in slow motion.
   - Whip-spin calming on every non-cut replay shot: camera turn rate capped (?calm=deg/s, default 60; 0 = off)
     and camera travel capped. BH995.audit records the raw peak turn rate per shot kind before the cap.
   - Intro: the anthem line-up shot (was H*8 high, heads at the bottom edge) now sits low at about chest height.
   - Puck tilt / wobble / spin: simfx_v0995.js drives the existing disc model (st.pn), which v0981.js already draws.
   - AI vs AI: pad button + ?aivai=1 (pad_v0995.html), ?aivai=1 on the TV starts the watch mode. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, THREE = root.THREE, Q = location.search || '';
  if (!R3 || !B || !THREE) return;
  var L = (B.GEO && B.GEO.L) || B.L || 2, GY = (B.GEO && B.GEO.GY) || B.GY;
  function qn(n, d) { var m = new RegExp('[?&]' + n + '=([0-9.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(u) { u = cl(u, 0, 1); return u * u * (3 - 2 * u); }
  function L3(x, y, h) { return new THREE.Vector3(y, h || 0, x); }
  function Pw(view, x, y, h) { return view.G.localToWorld(L3(x, y, h)); }
  var MODES = ['normal', 'gc', 'off'], NAMES = { normal: 'Normal', gc: 'Goalie cam', off: 'Off' };
  var qm = /[?&]replay=(normal|gc|off)/.exec(Q);
  function mode() { if (qm) return qm[1]; var m = null; try { m = localStorage.getItem('bh-replay'); } catch (e) {} return MODES.indexOf(m) >= 0 ? m : 'normal'; }
  function setMode(m) { qm = null; try { localStorage.setItem('bh-replay', m); } catch (e) {} paintChip(); }
  var CALM = { deg: qn('calm', 60), v: 1.6 };
  var GC = { pre: 5, hold: 1.0, rate3: .5 };
  var API = root.BH995 = { mode: mode, setMode: setMode, calm: CALM, gc: GC, audit: {}, last: null };

  /* ---------- chip ---------- */
  var chip = null;
  function paintChip() { if (chip) chip.textContent = '\u23EA Replay: ' + NAMES[mode()]; }
  function mkChip() {
    if (chip || !document.body) return;
    chip = document.createElement('button'); chip.id = 'bhReplayChip';
    chip.style.cssText = 'position:fixed;right:8px;top:calc(env(safe-area-inset-top,0px) + 170px);z-index:60;font:600 12px system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.35);border-radius:14px;padding:5px 10px;opacity:.8;touch-action:manipulation';
    function cyc(e) { e.preventDefault(); e.stopPropagation(); var i = MODES.indexOf(mode()); setMode(MODES[(i + 1) % 3]); }
    chip.addEventListener('pointerdown', function (e) { e.stopPropagation(); }, true);
    chip.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
    chip.addEventListener('click', cyc);
    document.body.appendChild(chip); paintChip();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mkChip); else mkChip();

  /* ---------- frames ---------- */
  function trimReset(F) {
    var out = [], i;
    for (i = 0; i < F.length; i++) { var f = F[i]; if (!f || !f.p) continue; if (out.length && !(f.t > out[out.length - 1].t + 1e-4)) continue; out.push(f); }
    while (out.length > 3) {
      var a = out[out.length - 1], b = out[out.length - 2];
      var atC = Math.hypot(a.p[0] - .5, a.p[1] - L / 2) < .06, jump = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]);
      if (atC && (jump > .05 || Math.hypot(a.p[0] - .5, a.p[1] - L / 2) < .02)) out.pop(); else break;
    }
    return out;
  }
  function goalieOf(fr, gy) {
    var bi = -1, bd = 1e9, i, TR = B.TR;
    for (i = 0; i < TR.length; i++) {
      if (TR[i].k !== 'G' || !fr.u) continue;
      var q = B.pos(TR[i], fr.u[i]), o = fr.o && fr.o[i] ? fr.o[i] : [0, 0], x = q[0] + o[0], y = q[1] + o[1], d = Math.abs(y - gy);
      if (d < bd) { bd = d; bi = i; API._g = [x, y]; }
    }
    return bi >= 0 ? API._g.slice() : [.5, gy];
  }
  function buildGC(view, team) {
    var F = trimReset((view.hist || []).slice());
    if (F.length < 20) return false;
    var t1 = F[F.length - 1].t;
    F = F.filter(function (f) { return f.t >= t1 - GC.pre; });
    if (F.length < 20) return false;
    var last = F[F.length - 1], k, hk;
    for (k = 1; k <= 10; k++) { var h = {}; for (hk in last) if (Object.prototype.hasOwnProperty.call(last, hk)) h[hk] = last[hk]; h.t = t1 + GC.hold * k / 10; h.p = last.p.slice(); F.push(h); }
    var D = t1 - F[0].t, end = D + GC.hold, a = Math.max(.6, D - 2.8), b = Math.max(a + .5, D - 1.0);
    var sg = Math.random() < .5 ? 1 : -1;
    var gyN = team ? L - GY : GY;
    var Rp = { F: F, team: team, t: 0, wait: view.phone ? 1.0 : 1.2, gy: gyN, dir: team ? 1 : -1, gc995: 1, sgn: sg,
      segs: [[0, a, 1, 'gc1'], [a, b, .8, 'gc2'], [b, end, GC.rate3, 'gc3']], _playCenter: [.5, gyN] };
    var wall = Rp.wait; for (k = 0; k < Rp.segs.length; k++) wall += (Rp.segs[k][1] - Rp.segs[k][0]) / Rp.segs[k][2] + .3;
    Rp._wall = wall; if (root.BHSET) root.BHSET.cap = Math.max(root.BHSET.cap || 0, wall + .6);
    view.rep = Rp; API.last = { kind: 'gc', D: D, wall: wall, segs: Rp.segs };
    return true;
  }
  function hideRep(view) { try { ['.b3rep', '.b3bars'].forEach(function (k) { var e = view.d.querySelector(k); if (e) e.style.opacity = 0; }); } catch (e) {} }

  /* ---------- goalie-cam rail ---------- */
  var RAIL = {
    gc1: { az0: 62, az1: 40, el: 19, fov: 40, fill: .42 },
    gc2: { az0: -52, az1: -30, el: 13, fov: 38, fill: .52 },
    gc3: { az0: 24, az1: 10, el: 8, fov: 34, fill: .62 }
  };
  function gcCam(view, kind, fr, Rp, dt, cut) {
    var cam = view.persp, P = RAIL[kind], seg = null, i;
    for (i = 0; i < Rp.segs.length; i++) if (Rp.segs[i][3] === kind) seg = Rp.segs[i];
    if (cut || Rp._gcK !== kind) { Rp._gcK = kind; Rp._gcT = 0; } else Rp._gcT += (dt || 0) * (seg ? seg[2] : 1);
    var u = seg ? cl(Rp._gcT / ((seg[1] - seg[0]) || 1), 0, 1) : 0;
    var gy = Rp.gy, fwd = gy < L / 2 ? 1 : -1, g = goalieOf(fr, gy), p = fr.p, H = view.introH || .1;
    var dx = p[0] - g[0], dy = p[1] - g[1], dd = Math.hypot(dx, dy);
    var w = dd > .45 ? .45 * .5 / dd : .5;   // puck far away: lean the frame toward the goalie
    var cx = g[0] + dx * w, cy = g[1] + dy * w;
    var span = Math.max(H * 1.3, Math.min(.75, dd * (w * 2) + .07));
    var fov = P.fov, dist = cl(span / (2 * Math.tan(fov * Math.PI / 360) * P.fill), .2, 1.0);
    var az = (P.az0 + (P.az1 - P.az0) * ease(u)) * Rp.sgn * Math.PI / 180;
    var S = Rp.gcs;
    if (cut || !S) S = Rp.gcs = { cx: cx, cy: cy, d: dist };
    else { var kc = 1 - Math.exp(-dt * 2.2), kd = 1 - Math.exp(-dt * 1.3); S.cx += (cx - S.cx) * kc; S.cy += (cy - S.cy) * kc; S.d += (dist - S.d) * kd; }
    var vx = Math.sin(az), vy = Math.cos(az) * fwd;
    var camX = cl(S.cx + vx * S.d, -.12, 1.12), camY = cl(S.cy + vy * S.d, -.15, L + .15), camH = Math.max(.035, S.d * Math.tan(P.el * Math.PI / 180) + H * .3);
    if (!isFinite(camX + camY + camH + S.cx + S.cy)) return view.persp;
    cam.position.copy(Pw(view, camX, camY, camH));
    cam.up.set(0, 1, 0);
    cam.lookAt(Pw(view, S.cx, S.cy, H * .42 + (fr.z || 0) * .3));
    cam.fov = fov; if (cam.near > .02) cam.near = .02; cam.far = 40; cam.updateProjectionMatrix();
    Rp._gcInfo = { kind: kind, u: u, dist: S.d, span: span, g: g, p: p.slice() };
    return cam;
  }

  /* ---------- whip-spin calming ---------- */
  var qa = new THREE.Quaternion(), va = new THREE.Vector3();
  function wscale(view) { if (!view._ws995) view._ws995 = Pw(view, 0, 0, 0).distanceTo(Pw(view, 1, 0, 0)) || 1; return view._ws995; }
  function calm(view, cam, Rp, kind, dt, cut) {
    if (!cam || !Rp) return;
    var C = Rp._c995;
    if (cut || !C || !(dt > 0)) { Rp._c995 = { q: cam.quaternion.clone(), p: cam.position.clone() }; return; }
    var ang = C.q.angleTo(cam.quaternion), rate = ang / dt * 180 / Math.PI;
    var A = API.audit[kind] = API.audit[kind] || { peak: 0, n: 0, capped: 0 };
    A.n++; if (rate > A.peak) A.peak = Math.round(rate);
    if (CALM.deg > 0) {
      var maxA = CALM.deg * Math.PI / 180 * dt;
      if (ang > maxA) { A.capped++; qa.copy(C.q).slerp(cam.quaternion, maxA / ang); cam.quaternion.copy(qa); }
      va.copy(cam.position).sub(C.p); var md = CALM.v * wscale(view) * dt, dl = va.length();
      if (dl > md) cam.position.copy(C.p).addScaledVector(va, md / dl);
      cam.updateMatrixWorld();
    }
    C.q.copy(cam.quaternion); C.p.copy(cam.position);
  }

  function hook(R) {
    if (!R || !R.prototype || R.prototype._v995) return;
    var P = R.prototype; P._v995 = 1;
    var oGoal = P.goal;
    P.goal = function (team) {
      var r = oGoal ? oGoal.apply(this, arguments) : undefined;
      if (this.reelOn) return r;
      var m = mode();
      if (m === 'gc') { if (!buildGC(this, team) && this.rep && this.rep.cine) this.rep = null; }
      else if (m === 'off' && this.rep && !this.rep.hl) {
        var Rp = this.rep;
        this.rep = { F: (Rp.F && Rp.F.length ? Rp.F : trimReset((this.hist || []).slice())), team: team, t: 0, wait: this.phone ? 1.0 : 1.2, segs: [], gy: team ? L - GY : GY, dir: team ? 1 : -1, off995: 1 };
        if (!this.rep.F.length) this.rep = null;
        hideRep(this);
      }
      if (this.rep) API.last = API.last && API.last.kind === 'gc' && m === 'gc' ? API.last : { kind: m, segs: this.rep.segs };
      return r;
    };
    var oShot = P.shot;
    P.shot = function (kind, fr, Rp, dt, cut) {
      if (dt > .05) dt = .05;
      var cam = (Rp && Rp.gc995 && RAIL[kind]) ? gcCam(this, kind, fr, Rp, dt, cut) : (oShot ? oShot.apply(this, arguments) : this.persp);
      calm(this, cam || this.persp, Rp, kind, dt, cut);
      return cam;
    };
  }
  hook(R3);

  /* ---------- intro line-up reframe ---------- */
  function hookIntro() {
    var I = root.BHI; if (!I || I._v995 || !I.cam) return !!(I && I._v995);
    I._v995 = 1;
    var oCam = I.cam, T = I.T || { look: 7, beat: 12.03, unzip: 10.9 }, cam2 = null;
    var LO = { h: qn('introh', 2.6), aim: qn('introaim', .5), back: qn('introback', 1.25), fov: qn('introfov', 44) };
    API.intro = LO;
    I.cam = function (r, c0, st, dt, W, H0) {
      var c = oCam.apply(this, arguments);
      if (!c || !I.on || !I.on()) return c;
      var t = I.time ? I.time() : 0, mat = I.mode && I.mode() === 'mature' && (!root.ZTP || !root.ZTP.mode || root.ZTP.mode() === 'mature');
      if (!(t >= T.look && t < T.beat - .45)) return c;
      if (mat && t >= T.unzip) return c;
      var H = r.introH || .1, G = r.G;
      function wp(x, y, h) { return G.localToWorld(new THREE.Vector3(y, h, x)); }
      var a2 = (t - T.look) * .08;
      c.position.copy(wp(.5 + Math.sin(a2) * .12, 1 - LO.back, H * LO.h));
      c.lookAt(wp(.5, 1, H * LO.aim));
      c.fov = LO.fov; c.updateProjectionMatrix();
      return c;
    };
    return true;
  }
  if (!hookIntro()) { var ni = 0, iv = setInterval(function () { if (hookIntro() || ++ni > 100) clearInterval(iv); }, 100); }

  /* ---------- TV: ?aivai=1 starts watch mode ---------- */
  if (/[?&]aivai=1/.test(Q) && !/pad/.test(location.pathname)) {
    var na = 0, ia = setInterval(function () { var T = root.BHT; if (T && T.startWatch && T.R3) { clearInterval(ia); try { T.startWatch(); } catch (e) {} } if (++na > 100) clearInterval(ia); }, 200);
  }
})(window);


/* ---- v0999.js ---- */
/* v0.9.99: goalie / view add-ons loaded after v0995.js.
   - GM2 mode 7 (high catch: J_tallStretch via the v0999_gk layer, 1-2 frames) + 1-2 frame drop.
   - Arm safety net: a goalie NEVER keeps the proxy glove-grab (jersey box + dark sphere). view3d_v0999 no longer builds it; this sweeps anyway
     (every place() call: live, replay frames, any extra view instance, GLB / LOD swaps) and removes any arm-shaped group left on a goalie, and hides it on posed skaters.
   - Extra goalie colliders for the sim: head, blocker hand, both forearms (BH_GOALIE.colliders).
   - Puck shadow follows the visual puck mesh, not the collider (BH_fixShadow, also called by the practice room after its own puck scaling). */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, THREE = root.THREE; if (!R3 || !B) return;
  function hookGM2() {
    var G = R3.GM2; if (!G || G._v0999) return; G._v0999 = 1; G.lab = G.lab.slice(); G.fr = G.fr.slice();
    G.lab[7] = 'G_ready'; G.fr[7] = 2; G.lab[8] = 'G_lowblock'; G.fr[8] = 10;   // 8 = BLOCK (upright, pads straight down); its blend length follows the pose ease dial G.fr[5] = Math.min(G.fr[5] || 2, 2);
  }
  hookGM2();
  function isArm(o) { if (!o || !o.isGroup || o.children.length !== 2) return false; var a = o.children[0], b = o.children[1];
    return a.geometry && b.geometry && a.geometry.type === 'BoxGeometry' && b.geometry.type === 'SphereGeometry' && a.geometry.parameters.height === .022; }
  function sweep(view) {
    if (!view || !view.pl) return;
    for (var i = 0; i < view.pl.length; i++) { var p = view.pl[i]; if (!p) continue; var tr = B.TR && B.TR[i], isG = tr && tr.k === 'G', ud = p.userData || {};
      if (isG) { if (ud.arm) { if (ud.arm.parent) ud.arm.parent.remove(ud.arm); ud.arm = null; } for (var c = p.children.length - 1; c >= 0; c--) if (isArm(p.children[c])) p.remove(p.children[c]); }
      else if (ud.sk && ud.arm) ud.arm.visible = false; }
    root.BH_ARMS = (root.BH_ARMS || 0);
  }
  function hookPlace(R) {
    if (!R || !R.prototype || R.prototype._v0999) return; R.prototype._v0999 = 1; var o = R.prototype.place;
    R.prototype.place = function (st) { var r = o ? o.apply(this, arguments) : undefined; sweep(this); fixShadow(this, st); return r; };
  }
  hookPlace(R3);
  function fixShadow(view, st) {
    var pk = view && view.puck, sh = view && view.pshad; if (!pk || !sh || !pk.geometry || !sh.geometry || !pk.geometry.parameters || !sh.geometry.parameters) return;
    var pr = pk.geometry.parameters.radiusTop, sr = sh.geometry.parameters.radius, h = (st && st.z) || 0; if (!(pr > 0 && sr > 0)) return;
    // The shadow disc's own radius is built from the sim (collider) radius B.PR, while the puck mesh is the full-size model (2x PR with the collider at x0.50), and every older
    // wrapper scaled the shadow from PR. So the shadow was ~half the puck's width and never followed the puck's squash. Now: shadow width = the puck mesh's actual world width x1.08 (a hair of spread when high).
    sh.scale.setScalar(Math.max(.01, pk.scale.x * (pr / sr) * 1.08 * (1 + Math.max(0, h) * 1.5)));
  }
  root.BH_fixShadow = fixShadow;
  // extra colliders
  var _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
  function sph(view, k, names, r) { for (var n = 0; n < names.length; n++) { var b = k.gk && k.gk.b && k.gk.b[names[n]]; if (b) { b.getWorldPosition(_v); view.G.worldToLocal(_v2.copy(_v)); return [_v2.z, _v2.x, _v2.y, r]; } } return null; }
  function hookCol() {
    var G = root.BH_GOALIE; if (!G || !G.colliders || G._v0999) return; G._v0999 = 1; var oc = G.colliders;
    G.colliders = function (i) { var c = oc(i); if (!c) return c; var view = root.BH_GK || (root.BHT && root.BHT.R3) || root.R3; var k = view && view.pl && view.pl[i] && view.pl[i].userData.sk; if (!k || !k.gk || !view.G) return c;
      c.head = sph(view, k, ['Head'], .026); c.blocker = sph(view, k, ['GK_Blocker', 'Hand_R'], .02); c.armL = sph(view, k, ['LowerArm_L'], .015); c.armR = sph(view, k, ['LowerArm_R'], .015); return c; };
  }
  hookCol();
  var n = 0, iv = setInterval(function () { hookGM2(); hookCol(); if (root.BHT && root.BHT.R3 && root.BHT.R3.constructor) hookPlace(root.BHT.R3.constructor); if (++n > 80) clearInterval(iv); }, 100);
  root.BH999 = { sweep: sweep, high: 'J_tallStretch', isArm: isArm };
})(window);


/* ---- v09100.js ---- */
/* v0.9.100 MAIN GAME goalie / net defaults (Justin's liked practice settings), loaded after v0999.js on index / pad only (not the practice room, which sets its own dials):
   pose blend 1 frame for drop / high catch, fatigue reset 10 s, max slowdown 20% (per goalie), pose ease 0.35 s (pose delay 0.2 s, net stability .55, deflect .6, possession + momentum defaults live in sim_v09100.js).
   Main game net stays .154 x .112 (practice-only .160 x .076 is NOT applied); puck collider x0.50 / puckair / true-cylinder are NOT applied to the main game. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, K = root.BH994; if (!B || !R3 || !K || /practice/.test(root.location ? root.location.pathname : '')) return;
  var C = K.cfg; C.rateIn = 24; C.rateOut = 24 * .34; C.fTau = Math.max(.3, 10 / 3); C.ease = .35; root.BH_BLEND = 1;
  function gm2() { var G = R3.GM2; if (G && G.fr && !G._v09100) { G._v09100 = 1; G.fr[5] = 1; G.fr[7] = 1; } }
  gm2(); var n = 0, iv = setInterval(function () { gm2(); if (++n > 60) clearInterval(iv); }, 100);
  B.GK.poseDelay = B.GK.poseDelay == null ? .2 : B.GK.poseDelay; B.GK.poseEase = .35; B.GK.latSpdT = [0, 0];
  var o = R3.prototype.place;
  R3.prototype.place = function (st) { var r = o ? o.apply(this, arguments) : undefined;
    if (this.pl && !this.rep) { var F = [0, 0], base = (B.GK.latSpd0 = B.GK.latSpd0 || B.GK.latSpd);
      for (var i = 0; i < this.pl.length; i++) { var tr = B.TR && B.TR[i]; if (!tr || tr.k !== 'G') continue; var k = this.pl[i] && this.pl[i].userData.sk, g = k && k.gk; if (g && g.dbg994) F[tr.t] = Math.max(0, Math.min(1, g.dbg994[4] || 0)); }
      B.GK.latSpdT[0] = base * (1 - .2 * F[0]); B.GK.latSpdT[1] = base * (1 - .2 * F[1]); }
    return r; };
  root.BH100 = { on: true };
})(window);


/* ---- v09101.js ---- */
/* v0.9.101 view overlay (main game, TV + phone; loaded after v09100.js; not the practice room):
   - WHISTLE REPLAY: one slow-mo clip of [whistle-3 s, whistle+1 s], started ~1 s after the whistle so the after-frames exist (replaces the best-highlight-clips whistle replay). Respects the replay chip (Off = none).
   - BREATHER: during the whistle (sim.pg) skaters stay relaxed (idle / glide, staggered by the sim) instead of dropping into the faceoff crouch; the crouch comes when the faceoff starts.
   - Bubble.REPHOLD keeps the sim break alive while the replay / period montage plays (TV and phone pages share the sim hook).
   - PERIOD BREAK: best-plays montage (startReel) placeholder instead of the whistle replay. ?wrrate= ?wrdelay= tune the slow-mo. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D; if (!B || !R3 || /practice/.test(root.location ? root.location.pathname : '')) return;
  var Q = root.location ? root.location.search : '', qn = function (k, d) { var m = new RegExp('[?&]' + k + '=([\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; };
  var WRN = { pre: 3, post: 1, rate: qn('wrrate', .55), delay: qn('wrdelay', 1.0), perReel: qn('perreel', 20), on: !/[?&]whrep=0/.test(Q) }, L = B.L || 2;
  if (R3.HLK && !R3.HLK.wstop) R3.HLK.wstop = [0, 'REPLAY'];
  root.BH101 = { WRN: WRN };
  var oWh = R3.prototype.whRec;
  R3.prototype.whRec = function (st) {
    if (!WRN.on) return oWh.apply(this, arguments);
    var w = st.wh || 0; if (this.whN == null) { this.whN = w; this.whT = this.clock; return; } if (w === this.whN) return; this.whN = w; var t0 = this.clock; this.whT = t0;
    var per = /^(END OF|OVERTIME|FINAL|TIED|SHOOTOUT)/.test(st.msg || '') || st.ev === 'period' || st.ov >= 0;
    if (per) { if (!(st.ov >= 0) && !this.reelOn && (this.hl || []).length >= 2) { this.rep = null; this.wrOn = false; this.wrQ = []; this.wrArm = null; if (this.startReel(WRN.perReel)) return; } this.imStart(st); return; }   // period break: best-plays montage (placeholder)
    if (st.msg === 'FIGHT!' || st.msg === 'GOAL!' || this.reelOn || this.rep) return;
    if (root.BH995 && root.BH995.mode && root.BH995.mode() === 'off') return;
    this.wrArm = { at: t0 + WRN.delay, t0: t0, p: (st.p || [.5, L / 2]).slice() }; };
  function fire(me) { var A = me.wrArm; me.wrArm = null; if (!A || me.rep || me.reelOn) return; var F = (me.hist || []).filter(function (f) { return f.t >= A.t0 - WRN.pre; }); if (F.length < 10) return;
    var W = R3.WR, sv = { pre: W.pre, post: W.post, rate: W.rate }; W.pre = WRN.pre; W.post = WRN.post; W.rate = WRN.rate;
    try { me.rep = me.clipRep({ k: 'wstop', s: 0, F: F, team: A.p[1] < L / 2 ? 0 : 1, t: A.t0, p: A.p }, 'side', false); me.rep.wr = true; me.rep.w101 = 1; } finally { W.pre = sv.pre; W.post = sv.post; W.rate = sv.rate; } }
  var oRen = R3.prototype.render;
  R3.prototype.render = function (st, dt, opt) { B._r3 = this; if (this.wrArm && this.clock >= this.wrArm.at) fire(this); if (this.wrArm && st && (st.pz > 0 && st.pz < 1.4 || !st.pg)) this.wrArm = null; if (this.reelDone && st && !(st.ov >= 0)) this.reelDone = false; return oRen.apply(this, arguments); };
  B.REPHOLD = function () { var r = B._r3; if (!r) return false; var busy = !!(r.wrArm || r.wrBusy() || r.reelOn); if (!busy) { r._hS = 0; return false; } var n = root.performance.now(); r._hS = r._hS || n; return n - r._hS < 26000; };
  var oAv = R3.prototype.avPose;
  if (oAv) R3.prototype.avPose = function (st, dt, chk) { if (st && st.pg && st.pz > 0 && !(st.ov >= 0)) st = Object.assign({}, st, { pz: 0 }); return oAv.call(this, st, dt, chk); };   // relaxed during the whistle, crouch only at the faceoff
})(window);


/* ---- v09102.js ---- */
/* v0.9.102 view overlay (load last). NET FIX: the fire-puck rip used to tip the whole net group (ripFx knock) and the net-body code cleared that knock the next frame
   before ripFx could put the net back, so the net stayed tipped off its pegs (live + every replay). The sim now pops the real net body instead; this overlay also
   heals any net group left off its base pose when no knock is running, and treats a frame without net-body data as 'net on'. Replay frames carry np (view3d_v09102.js). */
(function (root) {
  'use strict';
  var R = root.Bubble3D; if (!R || !R.prototype) return; var P = R.prototype, oPlace = P.place, H = root.BH102 = root.BH102 || { heal: 0 };
  P.place = function (st) {
    var r = oPlace ? oPlace.apply(this, arguments) : undefined, np = st && st.np;
    (this.nets || []).forEach(function (n, gs) {
      var b = n.userData.body; if (b && !(np && np[gs])) { b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); b.userData.off = 0; }
      var u = n.userData; if (!u.base102) u.base102 = { p: (u.p0 || n.position).clone(), r: n.rotation.clone() };
      if (u.knock) return; var B0 = u.base102;
      if (n.position.distanceToSquared(B0.p) > 1e-10 || Math.abs(n.rotation.x - B0.r.x) + Math.abs(n.rotation.y - B0.r.y) + Math.abs(n.rotation.z - B0.r.z) > 1e-6) { n.position.copy(B0.p); n.rotation.copy(B0.r); H.heal++; }
    });
    return r;
  };
})(window);


/* ---- v09107.js ---- */
/* v0.9.104 view overlay (load last). PUCK-DROP COUNTDOWN: after a whistle replay the sim runs a short countdown (st.cd 0..1, st.cdf = where the puck will pop).
   The centre puck-dispenser rectangle (or a ring at a faceoff dot) flashes: flash, flash, then a quick accelerating flicker with a small synthesized siren (WebAudio
   oscillators, no samples), then the puck pops. A pea-style whistle marks the start. Pop spin (st.srv[5]) gives the puck a visible spin. ?cdfx=0 turns the visuals + sound off. */
(function (root) {
  'use strict';
  var R = root.Bubble3D; if (!R || !R.prototype) return; var P = R.prototype, B = root.Bubble || {}, oRender = P.render;
  var Q = String(root.location && root.location.search || ''), ON = !/[?&]cdfx=0/.test(Q);
  var AC = null, S = { on: 0, fl: 0, sir: null, sirStop: 0 };
  function ac() { try { AC = AC || new (root.AudioContext || root.webkitAudioContext)(); if (AC.state === 'suspended' && AC.resume) AC.resume(); } catch (e) { AC = null; } return AC; }
  function tone(f0, f1, dur, gain, type, tremHz) { if (root.BH_MUTE) return null; var a = ac(); if (!a) return null; try { var t = a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.linearRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + .012); g.gain.setValueAtTime(gain, t + Math.max(.02, dur - .04)); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      if (tremHz) { var l = a.createOscillator(), lg = a.createGain(); l.frequency.value = tremHz; lg.gain.value = gain * .55; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t + dur + .02); }
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .03); return { o: o, g: g }; } catch (e) { return null; } }
  function whistleStart() { tone(2750, 2650, .22, .06, 'sine', 38); }
  function beep(f) { tone(f, f, .13, .07, 'square'); }
  function siren(T) {   // small two-sweep siren that ends with the pop
    if (root.BH_MUTE) return; var a = ac(); if (!a) return; try { var t = a.currentTime, o = a.createOscillator(), g = a.createGain(), n = 3, seg = T / n;
      o.type = 'triangle'; o.frequency.setValueAtTime(520, t); for (var i = 0; i < n; i++) { o.frequency.linearRampToValueAtTime(1500 - i * 60, t + seg * (i + .5)); o.frequency.linearRampToValueAtTime(520 + i * 40, t + seg * (i + 1)); }
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(.05, t + .03); g.gain.setValueAtTime(.05, t + T - .03); g.gain.linearRampToValueAtTime(0.0001, t + T);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + T + .03); S.sir = o; } catch (e) { } }
  function stopSiren() { try { if (S.sir) S.sir.stop(); } catch (e) { } S.sir = null; }
  // flash schedule on progress p (0..1): whistle 0-.1, flash .12-.24, flash .34-.46, accelerating flicker .58-1
  function lit(p) { if (p >= .12 && p < .24) return 1; if (p >= .34 && p < .46) return 1; if (p >= .58) { var u = (p - .58) / .42, ph = (u * 6 + u * u * 14); return (Math.floor(ph) % 2 === 0) ? 1 : 0; } return 0; }
  // v0.9.106 FLASH LOOK: the slot stays dark; only the thin raised BORDER around it flashes (bright amber) with a soft feathered additive-free glow on the ice around it
  // (one cached radial-gradient texture on a single plane, cheap). Thicker border + bigger glow on the phone so it still reads.
  var GLOWTEX = null;
  function glowTex(T) { if (GLOWTEX) return GLOWTEX; var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 6, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,170,40,.0)'); g.addColorStop(.22, 'rgba(255,170,40,.7)'); g.addColorStop(.5, 'rgba(255,130,20,.34)'); g.addColorStop(1, 'rgba(255,110,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); GLOWTEX = new T.CanvasTexture(c); return GLOWTEX; }
  function frameGeo(T, iw, ih, bt) { var ow = iw + 2 * bt, oh = ih + 2 * bt, sh = new T.Shape(); sh.moveTo(-ow / 2, -oh / 2); sh.lineTo(ow / 2, -oh / 2); sh.lineTo(ow / 2, oh / 2); sh.lineTo(-ow / 2, oh / 2); sh.lineTo(-ow / 2, -oh / 2);
    var h = new T.Path(); h.moveTo(-iw / 2, -ih / 2); h.lineTo(-iw / 2, ih / 2); h.lineTo(iw / 2, ih / 2); h.lineTo(iw / 2, -ih / 2); h.lineTo(-iw / 2, -ih / 2); sh.holes.push(h); return new T.ShapeGeometry(sh); }
  function mk(view) {
    var T = root.THREE; if (!T || !view.G || view._cdFx) return; var g = new T.Group(); g.name = 'countdown_fx'; g.visible = false; var ph = !!view.phone;
    var iw = ph ? .08 : .082, ih = ph ? .026 : .016, bt = ph ? .011 : .006;   // slot (hole) size + border thickness; along sim x on the phone, along the rink on the TV
    var nm = function (c, o) { return new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide }); };
    var frame = new T.Mesh(frameGeo(T, iw, ih, bt), nm(0xffc23a, 1)), glow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: glowTex(T), transparent: true, opacity: 1, depthWrite: false, side: T.DoubleSide })),
      hole = new T.Mesh(new T.PlaneGeometry(iw, ih), nm(0x05070c, .96)), disc = new T.Mesh(new T.CircleGeometry(.03, 24), nm(0xffb400, 1)), ring = new T.Mesh(new T.RingGeometry(.04, .052, 28), nm(0xff6a00, .95));
    glow.scale.set(ph ? .3 : .2, ph ? .16 : .1, 1); [frame, glow, hole, disc, ring].forEach(function (m) { m.rotation.x = -Math.PI / 2; }); [frame, glow, hole].forEach(function (m) { g.add(m); }); var gd = new T.Group(); gd.name = 'countdown_dot'; gd.visible = false; gd.add(disc); gd.add(ring);   // v0.9.107: the slot (centre) flashes its border; the DOT keeps the round glow
    glow.position.y = .0042; frame.position.y = .0062; hole.position.y = .0058; disc.position.y = .006; ring.position.y = .0045;
    view.G.add(g); view.G.add(gd); view._cdFx = { g: g, gd: gd, frame: frame, glow: glow, hole: hole, disc: disc, ring: ring }; }
  P.render = function (st, dt, opt) {
    var r = oRender ? oRender.apply(this, arguments) : undefined;
    try { if (!ON || !st) return r; var rep = this.rep; mk(this); var F = this._cdFx, cd = (st.cd > 0 && !rep) ? st.cd : 0, Lh = B.L || 2;
      if (F) { if (cd > 0 && st.cdf) { var ctr = Math.abs(st.cdf[0] - .5) < .01 && Math.abs(st.cdf[1] - Lh / 2) < .01, on = lit(cd), pulse = .75 + .25 * Math.sin(cd * 40);
          F.g.visible = true; F.g.position.set(Lh / 2, 0, .5); F.g.rotation.y = (this.phone || !/[?&]slotrot=0(?:&|$)/.test(location.search)) ? Math.PI / 2 : 0; /* v0.9.168: the TV launch flash turns a quarter turn with the slot (v0.9.167) so it lies along the slot and the red line. ?slotrot=0 restores the old orientation */ F.gd.visible = !ctr; F.gd.position.set(st.cdf[1], 0, st.cdf[0]);
          F.frame.visible = true; F.glow.visible = true; F.hole.visible = true; F.disc.visible = !ctr; F.ring.visible = !ctr;
          F.frame.material.opacity = on ? 1 : 0; F.glow.material.opacity = on ? pulse : 0; F.hole.material.opacity = on ? .96 : 0; F.disc.material.opacity = on ? 1 : 0; F.ring.material.opacity = on ? .95 * pulse : .15; }
        else { F.g.visible = false; F.gd.visible = false; } }
      // sounds (edge-triggered off the progress value)
      if (cd > 0) { if (!S.on) { S.on = 1; S.fl = 0; whistleStart(); }
        if (S.fl < 1 && cd >= .12) { S.fl = 1; beep(880); } if (S.fl < 2 && cd >= .34) { S.fl = 2; beep(1040); }
        if (S.fl < 3 && cd >= .58) { S.fl = 3; siren(Math.max(.3, (1 - cd) * (st.cdl || 1.5))); } }
      else if (S.on) { S.on = 0; S.fl = 0; stopSiren(); }
      // pop spin
      if (st.srv && this._cdSrv != null && st.srv[0] !== this._cdSrv && st.srv[5]) { var T0 = this._tumble; if (T0 && T0.w) { T0.w[1] += st.srv[5] * .6; T0.edge = 0; } }
      if (st.srv) this._cdSrv = st.srv[0];
    } catch (e) { if (!root.BH104err) { root.BH104err = 1; try { console.error('[v09104 view]', e); } catch (e2) { } } }
    return r; };
  // 2D top-down table (the phone's live view): same flash on the drawn serve slot / faceoff dot
  var V0 = root.BubbleView; if (V0 && V0.prototype && V0.prototype.draw && !V0.prototype._cd104) { V0.prototype._cd104 = 1; var oD = V0.prototype.draw;
    V0.prototype.draw = function (c, st, o) { var r = oD.apply(this, arguments);
      try { if (ON && st && st.cd > 0 && st.cdf) { var sc = this.s, Lh = B.L || 2, on = lit(st.cd), ctr = Math.abs(st.cdf[0] - .5) < .01 && Math.abs(st.cdf[1] - Lh / 2) < .01, m = this.w2s(.5, Lh / 2), md = this.w2s(st.cdf[0], st.cdf[1]);
          c.save(); var gl = sc * (.1 + .015 * Math.sin(st.cd * 50)), sw = sc * .075, sh = sc * .022, bw = Math.max(5, sc * .014);
          if (on) { var g = c.createRadialGradient(m[0], m[1], 0, m[0], m[1], gl * 1.5); g.addColorStop(0, 'rgba(255,170,40,0)'); g.addColorStop(.3, 'rgba(255,170,40,.65)'); g.addColorStop(.6, 'rgba(255,130,20,.3)'); g.addColorStop(1, 'rgba(255,110,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(m[0], m[1], gl * 1.5, 0, 7); c.fill();
            c.shadowColor = '#ff8a1e'; c.shadowBlur = sc * .04; c.fillStyle = '#ffc23a'; c.fillRect(m[0] - sw / 2 - bw, m[1] - sh / 2 - bw, sw + 2 * bw, sh + 2 * bw); c.shadowBlur = 0; c.fillStyle = '#05070c'; c.fillRect(m[0] - sw / 2, m[1] - sh / 2, sw, sh);
            if (!ctr) { c.shadowColor = '#ff8a1e'; c.shadowBlur = sc * .04; c.fillStyle = '#ffb400'; c.beginPath(); c.arc(md[0], md[1], sc * .03, 0, 7); c.fill(); } }
          else { c.strokeStyle = '#ff8a1ecc'; c.lineWidth = 3; c.strokeRect(m[0] - sw / 2 - bw / 2, m[1] - sh / 2 - bw / 2, sw + bw, sh + bw); if (!ctr) { c.beginPath(); c.arc(md[0], md[1], sc * .03, 0, 7); c.stroke(); } }
          c.restore(); } } catch (e) { }
      return r; }; }
})(window);

/* v0.9.105 view: GEAR FIX. A helmet that pops off stays on the ice as a loose prop and the player stays bareheaded (through whistles, faceoffs and replays) until the game restarts
   (match clock jumps up). The old 'helmet flies back onto the head' respawn is removed, which also removes the duplicate (helmet on the head AND on the ice). A stick that goes flying
   pops back into his hands after ?stickback seconds (default 1.5). */
(function (root) {
  'use strict';
  var R = root.Bubble3D; if (!R || !R.prototype || !R.prototype.helmStep || R.prototype._gear105) return; R.prototype._gear105 = 1;
  var Q = String(root.location && root.location.search || ''), m = /[?&]stickback=([\d.]+)/.exec(Q), SB = m ? parseFloat(m[1]) : 1.5; root.BH105 = root.BH105 || {}; root.BH105.gear = { stickback: SB };
  var oH = R.prototype.helmStep;
  function clearAll(view) { var H = view.hlm; if (!H) return; for (var i in H.o) { var O = H.o[i], p = view.pl[i], k = p && p.userData.sk, hp = k && view.helmParts && view.helmParts(k);
      try { if (O.h) { view.G.remove(O.h.g); O.h.dead = 1; } if (O.s) { view.G.remove(O.s.g); O.s.dead = 1; } if (hp) hp.h.forEach(function (o) { o.visible = true; }); } catch (e) { } } H.o = {}; H.d = {}; }
  R.prototype.helmStep = function (st, dt) {
    if (this.rep) return;
    var H = this.hlm, G = root.BH105.gear;
    if (st && st.tm != null && this._tm105 != null && st.tm > this._tm105 + 5 && H) clearAll(this);   // new game / new period: gear back on
    if (st && st.tm != null) this._tm105 = st.tm; H = this.hlm;
    if (H && H.o) for (var i in H.o) { var O = H.o[i]; if (O && O.ph === 'held') { O.t = 0; if (O.s && !O.sb && dt > 0) { O.sT = (O.sT || 0) + dt; if (O.sT >= G.stickback) { O.sb = 1; try { this.G.remove(O.s.g); } catch (e) { } O.s.dead = 1; } } } }
    var r = oH.apply(this, arguments); H = this.hlm;
    if (H && H.o) for (var j in H.o) { var Q2 = H.o[j]; if (!Q2) continue; if (Q2.ph === 'off' || Q2.ph === 'back') { Q2.ph = 'held'; Q2.t = 0; Q2.bt = 0; if (Q2.h) Q2.h.fly = 0; }
      if (Q2.ph === 'held' && Q2.sb) { var pk = this.pl[j], kk = pk && pk.userData.sk; if (kk && kk.sticks) kk.sticks.forEach(function (o) { o.visible = true; if (o.material) { o.material.transparent = false; o.material.opacity = 1; } }); } }
    return r; };
})(window);

/* v0.9.106 PUCK FOCUS EXPERIMENT (dev only, default OFF). A soft vignette centred on the puck's screen position (smoothed): DARKEN = radial-gradient overlay (cheap),
   BLUR = backdrop-filter blur masked by the same radial gradient (edges slightly out of focus; light, one extra compositor pass, auto-falls back to darken-only when FPS drops).
   Dials: ?pfdark=0/1 ?pfblur=0/1 ?pfsize=wide|med|close ?pfstr=0..1 (default .5) ?pfauto=0 (disable the FPS fallback). Toggle: the round focus button on the dev game / pad / practice room. */
(function (root) {
  'use strict';
  var R = root.Bubble3D; if (!R || !R.prototype || R.prototype._pf106) return; R.prototype._pf106 = 1; var P = R.prototype, oRender = P.render;
  var Q = String(root.location && root.location.search || '');
  function qs(k, d) { var m = new RegExp('[?&]' + k + '=([^&]*)').exec(Q); return m ? decodeURIComponent(m[1]) : d; }
  var saved = {}; try { saved = JSON.parse(root.localStorage.getItem('bhpf106') || '{}') || {}; } catch (e) { }
  var PF = { dark: +qs('pfdark', saved.dark != null ? saved.dark : 0) ? 1 : 0, blur: +qs('pfblur', saved.blur != null ? saved.blur : 0) ? 1 : 0, size: qs('pfsize', saved.size || 'med'), str: +qs('pfstr', saved.str != null ? saved.str : .5), auto: !/[?&]pfauto=0/.test(Q), blurOff: 0, fps: 60 };
  var SZ = { wide: [.62, 1.35], med: [.4, .98], close: [.22, .62] };
  var API = root.BH106 = { pf: PF, save: function () { try { root.localStorage.setItem('bhpf106', JSON.stringify({ dark: PF.dark, blur: PF.blur, size: PF.size, str: PF.str })); } catch (e) { } }, sync: function () { } };
  var dD = null, dB = null, btn = null, pan = null, pos = null, cam = null, v3 = null, last = 0, fa = [], bad = 0;
  function mk() { if (dD || !document.body) return;
    var css = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;display:none;';
    dB = document.createElement('div'); dB.id = 'pfB'; dB.style.cssText = css + 'z-index:3;'; dD = document.createElement('div'); dD.id = 'pfD'; dD.style.cssText = css + 'z-index:4;'; document.body.appendChild(dB); document.body.appendChild(dD);
    btn = document.createElement('div'); btn.id = 'pfBtn'; btn.textContent = '\u25CE'; btn.title = 'Puck focus (experiment)';
    btn.style.cssText = 'position:fixed;left:6px;top:46%;z-index:60;width:34px;height:34px;border-radius:50%;background:#0b1530cc;color:#ffd24a;border:1.5px solid #ffd24a99;font:700 20px/31px system-ui,sans-serif;text-align:center;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;opacity:.85';
    pan = document.createElement('div'); pan.id = 'pfPan'; pan.style.cssText = 'position:fixed;left:46px;top:40%;z-index:61;display:none;background:#0b1530ee;color:#fff;border:1px solid #ffd24a88;border-radius:12px;padding:10px 12px;font:600 13px system-ui,sans-serif;min-width:170px';
    pan.innerHTML = '<div style="color:#ffd24a;margin-bottom:6px">Puck focus (experiment)</div><label style="display:block;margin:4px 0"><input type="checkbox" id="pfcD"> Darken edges</label><label style="display:block;margin:4px 0"><input type="checkbox" id="pfcB"> Blur edges <span id="pfnote" style="color:#ff9a6a"></span></label>' +
      '<div style="margin:6px 0">Feather: <select id="pfsz"><option value="wide">Wide</option><option value="med">Medium</option><option value="close">Close</option></select></div><div>Strength <input type="range" id="pfst" min="0.1" max="1" step="0.05" style="width:110px;vertical-align:middle"></div>';
    document.body.appendChild(btn); document.body.appendChild(pan);
    var $ = function (i) { return document.getElementById(i); };
    function ui() { $('pfcD').checked = !!PF.dark; $('pfcB').checked = !!PF.blur; $('pfsz').value = PF.size; $('pfst').value = PF.str; $('pfnote').textContent = PF.blurOff ? '(auto-off: low FPS)' : ''; }
    API.sync = ui; ui();
    btn.addEventListener('pointerdown', function (e) { e.stopPropagation(); pan.style.display = pan.style.display === 'none' ? 'block' : 'none'; ui(); }, true); pan.addEventListener('pointerdown', function (e) { e.stopPropagation(); }, true);
    $('pfcD').onchange = function () { PF.dark = this.checked ? 1 : 0; API.save(); }; $('pfcB').onchange = function () { PF.blur = this.checked ? 1 : 0; PF.blurOff = 0; bad = 0; API.save(); ui(); };
    $('pfsz').onchange = function () { PF.size = this.value; API.save(); }; $('pfst').oninput = function () { PF.str = +this.value; API.save(); }; }
  function hook(view) { if (view._pfGl || !view.gl) return; view._pfGl = 1; var g = view.gl, o = g.render; g.render = function (sc, c) { if (c && c.isCamera && sc === view.scene) cam = c; return o.apply(this, arguments); }; }
  P.render = function (st, dt, opt) {
    var r = oRender ? oRender.apply(this, arguments) : undefined;
    try { mk(); hook(this); var now = performance.now(); if (last) { var d = now - last; if (d > 0 && d < 500) { fa.push(d); if (fa.length >= 60) { var s = 0; fa.forEach(function (x) { s += x; }); PF.fps = Math.round(1000 / (s / fa.length)); fa = [];
              if (PF.blur && PF.auto && !PF.blurOff) { if (PF.fps < 24) { if (++bad >= 3) { PF.blurOff = 1; API.sync(); } } else bad = 0; } } } } last = now;
      var on = PF.dark || (PF.blur && !PF.blurOff); if (!dD) return r; if (!on) { dD.style.display = 'none'; dB.style.display = 'none'; return r; }
      var W = root.innerWidth, H = root.innerHeight, tx = pos ? pos[0] : W / 2, ty = pos ? pos[1] : H / 2;
      if (cam && this.puck && root.THREE) { v3 = v3 || new root.THREE.Vector3(); this.puck.getWorldPosition(v3); v3.project(cam); if (isFinite(v3.x) && isFinite(v3.y) && v3.z < 1) { var rc = this.cv && this.cv.getBoundingClientRect ? this.cv.getBoundingClientRect() : { left: 0, top: 0, width: W, height: H }; tx = rc.left + (v3.x * .5 + .5) * rc.width; ty = rc.top + (-v3.y * .5 + .5) * rc.height; } }
      var k = 1 - Math.exp(-(dt > 0 && dt < .25 ? dt : .016) * 7); pos = pos ? [pos[0] + (tx - pos[0]) * k, pos[1] + (ty - pos[1]) * k] : [tx, ty];
      var sz = SZ[PF.size] || SZ.med, u = Math.min(W, H), r1 = Math.round(sz[0] * u), r2 = Math.round(sz[1] * u), cx = Math.round(pos[0]), cy = Math.round(pos[1]), key = [PF.dark, PF.blur && !PF.blurOff ? 1 : 0, cx, cy, r1, r2, PF.str].join();
      if (key !== this._pfKey) { this._pfKey = key;
        if (PF.dark) { dD.style.display = 'block'; dD.style.background = 'radial-gradient(circle at ' + cx + 'px ' + cy + 'px, rgba(0,0,0,0) ' + r1 + 'px, rgba(0,0,0,' + (PF.str * .7).toFixed(2) + ') ' + r2 + 'px)'; } else dD.style.display = 'none';
        if (PF.blur && !PF.blurOff) { var m = 'radial-gradient(circle at ' + cx + 'px ' + cy + 'px, transparent ' + r1 + 'px, #000 ' + r2 + 'px)', bl = 'blur(' + (PF.str * 12).toFixed(1) + 'px)'; dB.style.display = 'block'; dB.style.backdropFilter = bl; dB.style.webkitBackdropFilter = bl; dB.style.webkitMaskImage = m; dB.style.maskImage = m; } else dB.style.display = 'none'; } }
    catch (e) { if (!root.BH106err) { root.BH106err = 1; try { console.error('[v09106 focus]', e); } catch (e2) { } } }
    return r; };
})(window);

/* v0.9.106: any key press during the whistle replay skips it (TV keyboard). Taps are handled in the sim (input0). */
(function (root) { root.addEventListener('keydown', function (e) { if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Shift') return; var H = root.BHT || root.BHP, s = H && H.sim; if (s && s.pg && s.pause > 1.1) s.input0 ? s.input0(0, { t: 'skip' }, 0) : 0; }, true); })(window);

/* v0.9.107 view:
   - REPLAY CAMERA: the last ~3 s (?reptail) of the whistle replay plays from a MEDIUM-WIDE side angle (60%) or, varied, a cinematic angle (low dolly / behind-the-net / slow orbit). ?repcam=0 = old.
   - HIGHLIGHT CANDIDATES for the period montage: sim snap.hk ('netkiss' = puck partly in the net then out, 'flurry' = 3+ quick saves) join the big hits / post / bar / knockdown events.
   - SHOTS ON GOAL: the sim's own touch/angle/radius counter (sim.sog7) replaces the old save-based count in snap.zs.sog (live stats + end-of-game table read it).
   - NET TAPER: the popped-off net's visible back edges get a slight rolled fillet matching the collision chamfer (top/back + bottom/back). */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, T = root.THREE; if (!R3 || !B || !T || R3.prototype._v107) return; R3.prototype._v107 = 1;
  var Q = String(root.location && root.location.search || ''), qn = function (k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }, L = B.L || 2;
  var CAM = B.REPCAM = { on: !/[?&]repcam=0/.test(Q), tail: qn('reptail', 3), log: [] };
  var oClip = R3.prototype.clipRep;
  R3.prototype.clipRep = function (c) {
    var rep = oClip.apply(this, arguments);
    try { if (CAM.on && c && c.k === 'wstop' && rep && rep.segs && rep.segs.length === 1) { var sg = rep.segs[0], rate = sg[2], a = sg[0], b = sg[1], tail = Math.min(CAM.tail * rate, (b - a) * .62);
        if (tail > .3) { var r = Math.random(), k = r < .6 ? 'mw' : r < .73 ? 'cine1' : r < .87 ? 'cine2' : 'cine3'; rep.segs = [[a, b - tail, rate, sg[3]], [b - tail, b, rate, k]]; rep.tailKind = k; CAM.log.push(k); if (CAM.log.length > 200) CAM.log.shift(); } } } catch (e) { }
    return rep; };
  var oShot = R3.prototype.shot;
  R3.prototype.shot = function (kind, fr, Rp, dt, cut) {
    if (kind !== 'mw' && kind !== 'cine1' && kind !== 'cine2' && kind !== 'cine3') return oShot.apply(this, arguments);
    var cam = this.persp, G = this.G, P = function (x, y, h) { return G.localToWorld(new T.Vector3(y, h || 0, x)); }, px = fr.p[0], py = fr.p[1], dir = Rp.dir || 1, side = Rp.mwS != null ? Rp.mwS : (Rp.mwS = px < .5 ? 1 : -1), want, look, fov = 56;
    if (kind === 'mw') { want = P(side > 0 ? 1.34 : -.34, py - dir * .12, .24); look = P(.5 + (px - .5) * .55, py + dir * .04, .02); fov = 54; }
    else if (kind === 'cine1') { want = P(px + side * .28, py - dir * .26, .05); look = P(px, py + dir * .05, .012); fov = 44; }
    else if (kind === 'cine2') { want = P(.5 + (px - .5) * .3, (Rp.gy || py) + dir * .3, .17); look = P(px, py, .015); fov = 50; }
    else { Rp.mwT0 = Rp.mwT0 || root.performance.now(); var th = (root.performance.now() - Rp.mwT0) / 1000 * .45 + (side > 0 ? 0 : Math.PI); want = P(px + Math.cos(th) * .34, py + Math.sin(th) * .34, .15); look = P(px, py, .02); fov = 52; }
    if (cut || !Rp.cs) { Rp.cs = { p: want.clone() }; Rp.ls = { p: look.clone() }; Rp.mwT0 = null; } else { var k1 = 1 - Math.exp(-dt * (kind === 'cine3' ? 6 : 3)), k2 = 1 - Math.exp(-dt * 6); Rp.cs.p.lerp(want, k1); Rp.ls.p.lerp(look, k2); }
    cam.position.copy(Rp.cs.p); cam.up.set(0, 1, 0); cam.lookAt(Rp.ls.p); cam.fov = fov; cam.updateProjectionMatrix(); };
  if (R3.HLK) { if (!R3.HLK.netkiss) R3.HLK.netkiss = [5, 'SO CLOSE']; if (!R3.HLK.flurry) R3.HLK.flurry = [6.5, 'SAVE FLURRY']; }
  var oEv = R3.prototype.hlEv;
  if (oEv) R3.prototype.hlEv = function (st) { var e = oEv.apply(this, arguments) || []; try { if (st && st.hk && this._hk7 !== st.hk[0]) { if (this._hk7 != null) e.push([st.hk[1], (st.p || [.5, L / 2]).slice()]); this._hk7 = st.hk[0]; } } catch (er) { } return e; };
  // shots on goal from the sim
  var S = B.Sim && B.Sim.prototype; if (S && !S._sog107) { S._sog107 = 1; var oSn = S.snap; S.snap = function () { var s = oSn.apply(this, arguments); try { if (s && s.zs && this.sog7 && B.SOG && B.SOG.on) s.zs.sog = this.sog7.slice(); } catch (e) { } return s; }; }
  // net taper
  var oRen = R3.prototype.render;
  function taper(view) {
    (view.nets || []).forEach(function (n) { var up = n.userData && n.userData.up; if (!up || up.userData.t107) return; up.userData.t107 = 1;
      var GW = (B.GEO && B.GEO.GW) || .12, N = B.NETS || {}, BX = B.BOX || {}, hh = N.h || BX.NH || .045, ND = BX.ND || .07, bv = Math.min(.016, hh * .18), r = Math.max(.003, bv * .42), ss = ND * .5;
      var amber = new T.MeshPhongMaterial({ color: 0xe0a93a, specular: 0x666666, shininess: 40 }), grey = new T.MeshPhongMaterial({ color: 0x7a8088, specular: 0x222222, shininess: 12 });
      [[ND - ss, hh - r * .4, amber, r * .8], [ND - r * .3, hh - ss, amber, r * .8], [ND - r * .45, r * .9, grey, r]].forEach(function (q) { var m = new T.Mesh(new T.CylinderGeometry(q[3], q[3], GW * 2, 8, 1), q[2]); m.rotation.x = Math.PI / 2; m.position.set(q[0], q[1], 0); m.name = 'goal_taper'; up.add(m); }); }); }
  R3.prototype.render = function (st, dt, opt) { var r = oRen.apply(this, arguments); try { taper(this); } catch (e) { } return r; };
})(window);


/* ---- v09141.js ---- */
/* v0.9.117: puck-focus OFF by default (vignette only with ?pf=1); Soft Follow (?cam=follow, bhcam110);
   gold equator grab-band; possession board-line bulges; guarded goal replay package;
   wider human centre carry. Follow remains a damped pan / zoom / slight tilt (transforms only). */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B) return;
  var Q = String(root.location && root.location.search || '');
  function qs(k, d) { var m = new RegExp('[?&]' + k + '=([^&]*)').exec(Q); return m ? decodeURIComponent(m[1]) : d; }
  function qn(k, d) { var v = parseFloat(qs(k, '')); return isNaN(v) ? d : v; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function qnPresent(k) { return new RegExp('[?&]' + k + '=').test(Q); }

  /* ---------- puck focus defaults ---------- */
  function pf110() {
    var D = root.BH106, PF = D && D.pf;
    var on = /[?&]pf=1(?:&|$)/.test(Q);
    if (PF) {
      if (!on) { PF.dark = 0; PF.blur = 0; }
      else {
        PF.dark = 1; PF.blur = 1;
        if (!PF.size) PF.size = 'closish';
        if (qs('pfsize')) PF.size = qs('pfsize');
        if (qnPresent('pfdark')) PF.dark = +qs('pfdark') ? 1 : 0;
        if (qnPresent('pfblur')) PF.blur = +qs('pfblur') ? 1 : 0;
        if (qnPresent('pfstr')) PF.str = qn('pfstr', PF.str);
      }
    }
    function hide() {
      ['pfD', 'pfB'].forEach(function (id) {
        var e = root.document.getElementById(id); if (!e) return;
        if (!on) { e.style.display = 'none'; e.style.pointerEvents = 'none'; e.style.opacity = '0'; }
      });
      if (!on) {
        ['pfBtn', 'pfPan'].forEach(function (id) {
          var e = root.document.getElementById(id); if (e) e.style.display = 'none';
        });
      }
    }
    hide();
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', hide);
    setTimeout(hide, 200); setTimeout(hide, 800); setTimeout(hide, 2000);
    var R = root.Bubble3D; if (!R || !R.prototype || R.prototype._pf111) return; R.prototype._pf111 = 1;
    var oR = R.prototype.render;
    R.prototype.render = function () {
      var r = oR.apply(this, arguments);
      try { hide(); } catch (e) { }
      return r;
    };
  }

  /* ---------- Soft Follow ---------- */
  var CF = B.CF = { on: 0, maxZ: qn('cfz', .33), maxTilt: qn('cftilt', 10), smooth: qn('cfsmooth', .22), st: null };
  (function initCam() {
    var want = (qs('cam', '') || '').toLowerCase(), saved = '';
    try { saved = (root.localStorage.getItem('bhcam110') || '').toLowerCase(); } catch (e) { }
    CF.on = want === 'follow' || want === 'soft' || want === 'softfollow' ? 1 : want === 'locked' || want === 'lock' ? 0 : saved === 'follow' ? 1 : 0;
  })();
  CF.set = function (on) {
    CF.on = on ? 1 : 0; CF.st = null;
    try { root.localStorage.setItem('bhcam110', CF.on ? 'follow' : 'locked'); } catch (e) { }
    var b = root.document.getElementById('bhCam'); if (b) b.textContent = CF.on ? 'View: Soft Follow' : 'View: Locked';
  };

  function L3(x, y, h) { return new root.THREE.Vector3(y, h || 0, x); }
  function rawW2s(V, x, y) { var t = V._cfOn; V._cfOn = 0; var p = V._w2s0 ? V._w2s0(x, y) : V.w2s(x, y); V._cfOn = t; return p; }
  function rawS2w(V, X, Y) { var t = V._cfOn; V._cfOn = 0; var p = V._s2w0 ? V._s2w0(X, Y) : V.s2w(X, Y); V._cfOn = t; return p; }

  function unproj(V, X, Y) {
    var cam = V._cfCam, G = V._cfG, THREE = root.THREE; if (!cam || !G || !THREE) return null;
    var W = V._cfW, H = V._cfH; if (!(W > 0 && H > 0)) return null;
    var ndc = new THREE.Vector2((X / W) * 2 - 1, -(Y / H) * 2 + 1), rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, cam);
    var p0 = G.localToWorld(new THREE.Vector3(0, 0, 0)), p1 = G.localToWorld(new THREE.Vector3(0, 1, 0));
    var n = p1.sub(p0).normalize(), origin = G.localToWorld(L3(.5, 1, 0));
    var plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, origin), hit = new THREE.Vector3();
    if (!rc.ray.intersectPlane(plane, hit)) return null;
    var loc = G.worldToLocal(hit); return [loc.z, loc.x];
  }
  function proj(V, x, y) {
    var cam = V._cfCam, G = V._cfG, THREE = root.THREE; if (!cam || !G || !THREE) return null;
    var v = G.localToWorld(L3(x, y, 0)); v.project(cam);
    if (!isFinite(v.x) || !isFinite(v.y)) return null;
    return [(v.x + 1) / 2 * V._cfW, (1 - v.y) / 2 * V._cfH];
  }

  function hookView() {
    var V = B.View; if (!V || !V.prototype || V.prototype._cf110) return; V.prototype._cf110 = 1;
    var P = V.prototype;
    P._w2s0 = P.w2s; P._s2w0 = P.s2w;
    P.w2s = function (x, y) {
      if (this._cfOn && this._cfCam && !this._cfBuild) { var p = proj(this, x, y); if (p) return p; }
      return this._w2s0(x, y);
    };
    P.s2w = function (X, Y) {
      if (this._cfOn && this._cfCam && !this._cfBuild) { var p = unproj(this, X, Y); if (p) return p; }
      return this._s2w0(X, Y);
    };
  }

  function spring(st, key, vk, tgt, k, dmp, dt) {
    st[vk] += ((tgt - st[key]) * k - st[vk] * dmp) * dt;
    st[key] += st[vk] * dt;
  }

  function applyFollow(R, cam, st, dt) {
    var V = R.V, THREE = root.THREE;
    V._cfCam = cam; V._cfG = R.G; V._cfW = R.cv.clientWidth; V._cfH = R.cv.clientHeight;
    if (!R.phone || !CF.on || R.rep || R._gsRun || !st || !st.p || !THREE || (R.az > 1.08)) { V._cfOn = 0; CF.st = null; return; }
    dt = Math.max(.001, Math.min(dt || .016, .05));
    var W = V._cfW, H = V._cfH, L = B.L || 2, GY = B.GY || .128, ownY = V.team ? L - GY : GY, oppY = V.team ? GY : L - GY;
    var p = st.p, mid = L / 2, inOpp = V.team ? (p[1] < mid) : (p[1] > mid);
    var near = Math.min(Math.abs(p[1] - ownY), Math.abs(p[1] - oppY));
    var closeK = cl(1 - near / (L * .28), 0, 1); closeK = closeK * closeK * (3 - 2 * closeK);
    var zT = 1 + CF.maxZ * closeK;
    var fy = inOpp ? (p[1] + (oppY - p[1]) * .28) : (p[1] + (ownY - p[1]) * .32);
    var fx = .5 + (p[0] - .5) * .55;
    var S = CF.st;
    if (!S) S = CF.st = { z: 1, fx: fx, fy: fy, vz: 0, vfx: 0, vfy: 0, tilt: 0, vt: 0 };
    var sm = Math.max(.05, CF.smooth || .22), k = 1 / (sm * sm), dmp = 2 * .7 / sm;
    spring(S, 'z', 'vz', zT, k, dmp, dt);
    spring(S, 'fx', 'vfx', fx, k, dmp, dt);
    spring(S, 'fy', 'vfy', fy, k, dmp, dt);
    S.z = cl(S.z, 1, 1 + CF.maxZ + .06);
    var z = S.z, pad = 36;
    var ownS = rawW2s(V, .5, ownY), oppS = rawW2s(V, .5, oppY), fs = rawW2s(V, S.fx, S.fy), ps = rawW2s(V, p[0], p[1]);
    var cx = fs[0], cy = fs[1], oppAtTop = oppS[1] < ownS[1];
    function mapY(sy) { return (sy - cy) * z + H / 2; }
    function mapX(sx) { return (sx - cx) * z + W / 2; }
    if (inOpp) {
      var ogy = mapY(oppS[1]);
      if (oppAtTop) { if (ogy < pad) cy -= (pad - ogy) / z; } else { if (ogy > H - pad) cy += (ogy - (H - pad)) / z; }
    } else {
      var ogy2 = mapY(ownS[1]);
      if (oppAtTop) { if (ogy2 > H - pad) cy += (ogy2 - (H - pad)) / z; } else { if (ogy2 < pad) cy -= (pad - ogy2) / z; }
    }
    var ppx = mapX(ps[0]), ppy = mapY(ps[1]);
    if (ppx < pad) cx -= (pad - ppx) / z; if (ppx > W - pad) cx += (ppx - (W - pad)) / z;
    if (ppy < pad) cy -= (pad - ppy) / z; if (ppy > H - pad) cy += (ppy - (H - pad)) / z;

    var a = rawS2w(V, 0, 0), bx = rawS2w(V, 1, 0), by = rawS2w(V, 0, -1), G = R.G;
    var o0 = G.localToWorld(L3(a[0], a[1], 5)), right = G.localToWorld(L3(bx[0], bx[1], 5)).sub(o0.clone()).normalize();
    var up = G.localToWorld(L3(by[0], by[1], 5)).sub(o0.clone()).normalize();
    cam.zoom = z;
    var dx = (cx - W / 2) / V.s, dy = (cy - H / 2) / V.s;
    cam.position.addScaledVector(right, dx).addScaledVector(up, -dy);

    var iceN = G.localToWorld(new THREE.Vector3(0, 1, 0)).sub(G.localToWorld(new THREE.Vector3(0, 0, 0))).normalize();
    var ice0 = G.localToWorld(L3(.5, 1, 0)), plane = new THREE.Plane().setFromNormalAndCoplanarPoint(iceN, ice0);
    var look = new THREE.Vector3(), ray = new THREE.Ray(cam.position.clone(), iceN.clone().negate());
    if (!ray.intersectPlane(plane, look)) look = G.localToWorld(L3(S.fx, S.fy, 0));
    var pW = G.localToWorld(L3(p[0], p[1], 0));
    var dir = pW.clone().sub(look); dir.sub(iceN.clone().multiplyScalar(dir.dot(iceN)));
    var tiltT = 0;
    if (dir.length() > 1e-4) {
      dir.normalize();
      tiltT = (CF.maxTilt * Math.PI / 180) * cl(closeK * .7 + (inOpp ? .25 : .15), 0, 1);
    }
    spring(S, 'tilt', 'vt', tiltT, k, dmp, dt);
    S.tilt = cl(S.tilt, 0, (CF.maxTilt + 1) * Math.PI / 180);
    if (S.tilt > 1e-4 && dir.lengthSq() > .25) {
      var axis = iceN.clone().cross(dir).normalize();
      if (axis.lengthSq() > .25) {
        var q = new THREE.Quaternion().setFromAxisAngle(axis, S.tilt);
        var rel = cam.position.clone().sub(look); rel.applyQuaternion(q);
        var up0 = cam.up.clone(); up0.applyQuaternion(q);
        cam.position.copy(look).add(rel); cam.up.copy(up0); cam.lookAt(look);
      }
    }
    cam.updateProjectionMatrix();
    V._cfOn = 1;
  }

  function hookCam() {
    hookView();
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._cf110) return; R3.prototype._cf110 = 1;
    var oRen = R3.prototype.render;
    if (oRen) R3.prototype.render = function (st, dt, opt) { this._liveSt = st; return oRen.apply(this, arguments); };
    var oSet = R3.prototype.setTop;
    if (oSet) R3.prototype.setTop = function (st, dt) {
      var V = this.V; if (V) V._cfBuild = 1;
      var cam = oSet.apply(this, arguments);
      if (V) V._cfBuild = 0;
      var live = st || this._liveSt || (root.BHP && BHP.sim) || (root.BHT && BHT.sim) || (root.PRAC && PRAC.sim);
      try { applyFollow(this, cam, live, dt); } catch (e) { if (!root.BH110err) { root.BH110err = 1; try { console.error('[v09117 cam]', e); } catch (e2) { } } }
      return cam;
    };
  }

  function camUI() {
    if (root.document.getElementById('bhCam')) return;
    var host = root.BHP || root.BHT; if (!(host && host.R3 && host.R3.phone)) return;
    var b = root.document.createElement('button');
    b.id = 'bhCam'; b.type = 'button';
    b.textContent = CF.on ? 'View: Soft Follow' : 'View: Locked';
    b.title = 'Locked keeps the ice fixed. Soft Follow gently pans, zooms, and tilts toward the action.';
    b.style.cssText = 'position:fixed;right:8px;top:36px;z-index:70;padding:6px 10px;border-radius:16px;border:1.5px solid #ffd24a99;background:#0b1530cc;color:#ffd24a;font:700 11px/1.2 system-ui,sans-serif;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;opacity:.9';
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); CF.set(!CF.on); }, true);
    root.document.body.appendChild(b);
  }

  /* gold equator grab-band on a loose puck (grows, glows, thickens; snaps back on grab) */
  var GRING = B.GRABRING = { on: !/[?&]grabring=0/.test(Q) };
  function hookGrabRing() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._gr110) return; R3.prototype._gr110 = 1;
    var oR = R3.prototype.render, THREE = root.THREE, PR = (B.PR || (B.GEO && B.GEO.PR) || .015);
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try {
        if (!THREE || !this.G || !this.puck) return r;
        var m = this._gr110m;
        if (!m) {
          m = this._gr110m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false }));
          m.visible = false; this.G.add(m);
        }
        var sim = (root.BHP && BHP.sim) || (root.BHT && BHT.sim) || (root.PRAC && PRAC.sim);
        var loose = GRING.on && st && st.c < 0 && !st.pg && !st.gone && this.puck.visible;
        if (!loose) {
          if (m.visible) { var pr0 = PR * 1.04; m.scale.set(pr0, .0026, pr0); m.position.copy(this.puck.position); m.material.opacity = 0; m.visible = false; }
          return r;
        }
        var rad = (sim && sim.grabRange) ? sim.grabRange() : .36, grow = Math.max(0, Math.min(1, (rad - .3) / .55));
        var band = PR * (1.06 + grow * (rad / Math.max(PR, .01) * .35));
        var thick = .0022 + grow * .007;
        m.visible = true; m.position.copy(this.puck.position);
        m.scale.set(band, thick, band);
        m.material.opacity = .45 + grow * .5;
        m.material.color.setHex(grow > .55 ? 0xfff0a8 : 0xffd24a);
      } catch (e) { }
      return r;
    };
  }

  /* subtle elongated bulges on the existing possession board-top glow */
  var EL = B.EDGELUMP = { on: !/[?&]edgelump=0/.test(Q), sz: qn('edgelumpsz', 1) };
  if (/[?&]edgelump=0/.test(Q)) EL.on = 0;
  function hookEdgeLumps() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._el111) return; R3.prototype._el111 = 1;
    ['bhElSide', 'bhElTop'].forEach(function (id) { var e = root.document.getElementById(id); if (e) { e.style.display = 'none'; e.style.pointerEvents = 'none'; } });
    var oFx = R3.prototype.possFx;
    if (!oFx) return;
    R3.prototype.possFx = function (st, dt) {
      var r = oFx.apply(this, arguments);
      try {
        var THREE = root.THREE, P = this.pB, G = this.G;
        if (!THREE || !G) return r;
        if (!this._elB) {
          var geo = new THREE.SphereGeometry(1, 12, 8);
          var mk = function () {
            var mat = new THREE.MeshBasicMaterial({ color: 0xff5a6e, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
            var m = new THREE.Mesh(geo, mat); m.visible = false; G.add(m); return m;
          };
          this._elB = { L: mk(), R: mk(), T: mk() };
        }
        var lumps = this._elB;
        var show = EL.on && EL.sz > 0 && st && st.p && P && P.a > .04;
        if (this.rep && this.rep.goalSeq && this.rep.phase && this.rep.phase !== 'desc' && this.rep.phase !== 'aft' && this.rep.phase !== 'back') show = false;
        if (this.rep && !this.rep.goalSeq) show = false;
        if (!show) { lumps.L.visible = lumps.R.visible = lumps.T.visible = false; return r; }
        var pad = .015, h = .074, L = B.L || 2;
        var x = Math.max(0, Math.min(1, st.p[0])), y = Math.max(0, Math.min(L, st.p[1]));
        var sz = Math.max(.15, EL.sz), along = .055 * sz, fat = .0075 * sz, tall = .009 * sz;
        var col = P.col, op = Math.max(0, Math.min(.7, ((P.line && P.line.material && P.line.material.opacity) || P.a || 0) * .85));
        function place(m, rx, ry, axis) {
          m.visible = true;
          m.position.set(ry, h, rx);
          m.scale.set(axis === 'y' ? along : fat, tall, axis === 'x' ? along : fat);
          m.material.color.copy(col); m.material.opacity = op;
        }
        place(lumps.L, -pad, y, 'y');
        place(lumps.R, 1 + pad, y, 'y');
        var farY = (this.V && this.V.team) ? -pad : L + pad;
        place(lumps.T, x, farY, 'x');
      } catch (e) { }
      return r;
    };
  }

  /* goal replay: descent, rewind, snap, snap, slow, aftermath, fly-back */
  var RP = B.RPSEQ = {
    // v0.9.117: rp1len/rp2len = game seconds at rp1spd/rp2spd; rp3len = ON-SCREEN seconds of the quarter-speed snippet (game window = rp3len * rp3spd)
    rp1len: qn('rp1len', 3), rp1spd: qn('rp1spd', .5), rp2len: qn('rp2len', 3), rp2spd: qn('rp2spd', .5), rp3len: qn('rp3len', 6), rp3spd: qn('rp3spd', .25),
    aft: qn('rpaft', 6), aftramp: qn('rpaftramp', 2.5), desc: qn('rpdesc', 3), rew: qn('rprew', 1), back: qn('rpback', .9),
    descp: qn('rpdescp', 42), desch: qn('rpdesch', .26),      // first replay camera: pitch below horizontal (deg) and height above the ice
    orb: qn('rporb', 1), pinch: qn('rppinch', 1), skipd: qn('rpskipd', .9)
  };
  function tGoalOf(F, team) {
    if (!F || !F.length) return 0;
    var L = B.L || 2, GY = B.GY || .128, line = team ? GY : L - GY, dir = team ? -1 : 1;
    for (var i = 1; i < F.length; i++) {
      var a = F[i - 1], b = F[i];
      if (!a || !a.p || !b || !b.p) continue;
      var y0 = a.p[1], y1 = b.p[1];
      if ((y0 - line) * (y1 - line) <= 0 && (y1 - y0) * dir >= 0) return b.t;
    }
    var last = F[F.length - 1];
    return last && last.t != null ? last.t : 0;
  }
  function frAt(F, t) {
    if (!F || !F.length) return null;
    if (!F[0] || F[0].t == null) return F[0] || null;
    if (t <= F[0].t) return F[0];
    var last = F[F.length - 1];
    if (last && last.t != null && t >= last.t) return last;
    var i = 1; while (i < F.length && F[i] && F[i].t < t) i++;
    return F[i - 1] || last || null;
  }
  function showFr(fr, st) {
    if (!fr || !fr.p) return st || null;
    return { p: fr.p, u: fr.u || (st && st.u), o: fr.o || (st && st.o), a: fr.a, c: fr.c, z: fr.z || 0, gc: fr.gc, ft: fr.ft || null, sc: st && st.sc, sw: -1,
      fa: fr.fa || (st && st.fa), gm: fr.gm, gk: fr.gk, dn: fr.dn, kd: fr.kd, ln: fr.ln, gr: fr.gr, gsm: fr.gsm, hc: fr.hc, sht: fr.sht, fx: fr.fx, pv: fr.pv, to: fr.to, np: fr.np };
  }
  B._ovh = { frAt: frAt, showFr: showFr, tGoalOf: tGoalOf, camCapture: camCapture };   // v0.9.122 overlay helpers
  function camCapture(cam) {
    if (!cam || !root.THREE) return null;
    var d = new root.THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    return { p: cam.position.clone(), up: cam.up.clone(), look: cam.position.clone().add(d.multiplyScalar(.8)) };
  }
  function camApply(cam, a, b, k) {
    if (!a || !b) return;
    k = k < 0 ? 0 : k > 1 ? 1 : k; k = k * k * (3 - 2 * k);
    cam.position.lerpVectors(a.p, b.p, k);
    cam.up.copy(a.up).lerp(b.up, k).normalize();
    cam.lookAt(a.look.clone().lerp(b.look, k));
    cam.updateProjectionMatrix();
  }
  function hookGoalSeq() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._gs110) return; R3.prototype._gs110 = 1;
    var THREE = root.THREE, L = B.L || 2, GY = B.GY || .128;
    function icons(R) {
      if (R._gsIco) return R._gsIco;
      var d = R.d || root.document.body;
      var rew = root.document.createElement('div'); rew.className = 'b3rew';
      rew.textContent = '\u23EA'; rew.style.cssText = 'position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);z-index:8;color:#fff;opacity:0;pointer-events:none;font:700 18vmin/1 system-ui;text-shadow:0 0 22px #000,0 0 6px #000';
      var play = root.document.createElement('div'); play.className = 'b3play';
      play.textContent = '\u25B6'; play.style.cssText = 'position:absolute;left:50%;top:3.2vh;transform:translateX(-50%);z-index:8;color:#fff;opacity:0;pointer-events:none;font:700 6.5vmin/1 system-ui;text-shadow:0 0 12px #000;background:#0007;padding:.2em .5em;border-radius:.4em';
      var pau = root.document.createElement('div'); pau.className = 'b3pause';
      pau.textContent = '\u23F8'; pau.style.cssText = 'position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);z-index:8;color:#fff;opacity:0;pointer-events:none;font:700 14vmin/1 system-ui;text-shadow:0 0 22px #000,0 0 6px #000;transition:opacity .25s';
      if (!root.document.getElementById('b3popcss')) { var cs = root.document.createElement('style'); cs.id = 'b3popcss'; cs.textContent = '@keyframes b3pop{0%{transform:translate(-50%,-50%) scale(.2);opacity:0}60%{transform:translate(-50%,-50%) scale(1.25);opacity:1}100%{transform:translate(-50%,-50%) scale(1);opacity:1}}'; root.document.head.appendChild(cs); }
      d.appendChild(rew); d.appendChild(play); d.appendChild(pau); R._gsIco = { rew: rew, play: play, pau: pau }; return R._gsIco;
    }
    function setIco(R, which) {
      var I = icons(R); I.pau.style.opacity = which === 'pause' ? '1' : '0';
      if (which === 'rew' && R._gsPop) { R._gsPop = 0; I.rew.style.animation = 'none'; void I.rew.offsetWidth; I.rew.style.animation = 'b3pop .5s ease-out forwards'; }
      else if (which === 'play' && R._gsPop) { R._gsPop = 0; }
      I.rew.style.opacity = which === 'rew' ? '1' : '0'; if (which !== 'rew') I.rew.style.animation = ''; I.play.style.opacity = which === 'play' ? '1' : '0';
    }
    // ---- orbit / pinch / Skip (v0.9.117): a full-screen layer only while the goal package runs; tap does nothing
    function ctrls(R) {
      if (R._gsCtl) return R._gsCtl; var D = root.document, ov = D.createElement('div'), sk = D.createElement('button');
      ov.className = 'b3rin'; ov.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:55;touch-action:none;display:none;background:transparent;-webkit-tap-highlight-color:transparent';
      sk.className = 'b3skip'; sk.type = 'button'; sk.textContent = 'Skip \u25B8\u25B8'; sk.style.cssText = 'position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);z-index:75;padding:7px 18px;border-radius:18px;border:1.5px solid #ffffffaa;background:#0b1530d9;color:#fff;font:700 13px/1.2 system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .35s;cursor:pointer';
      D.body.appendChild(ov); D.body.appendChild(sk);
      var C = R._gsCtl = { ov: ov, sk: sk, ptr: {}, n: 0, last: null, pd: 0 };
      function xy(e) { var q = R.V && R.V.unrot ? R.V.unrot(e.clientX, e.clientY) : [e.clientX, e.clientY]; return q; }
      function rp() { return R._gsRun || R.rep; }
      ov.addEventListener('pointerdown', function (e) { var GS = rp(); if (!GS || !GS.goalSeq) return; e.preventDefault(); try { ov.setPointerCapture(e.pointerId); } catch (x) { } C.ptr[e.pointerId] = xy(e); C.n = Object.keys(C.ptr).length; C.pd = 0; if (C.n === 2) { var a = Object.keys(C.ptr).map(function (k) { return C.ptr[k]; }); C.pd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); } GS.orb = GS.orb || { yaw: 0, pitch: 0, zoom: 1 }; });
      ov.addEventListener('pointermove', function (e) { var GS = rp(); if (!GS || !GS.goalSeq || !C.ptr[e.pointerId]) return; e.preventDefault(); var o = GS.orb = GS.orb || { yaw: 0, pitch: 0, zoom: 1 }, q = xy(e), pv = C.ptr[e.pointerId], W = Math.min(R.cv.clientWidth || 400, R.cv.clientHeight || 400) || 400; C.ptr[e.pointerId] = q;
        if (C.n >= 2) { var a = Object.keys(C.ptr).map(function (k) { return C.ptr[k]; }), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (C.pd > 8 && d > 8) { o.zoom = Math.max(.5, Math.min(2.6, o.zoom * Math.pow(d / C.pd, RP.pinch))); } C.pd = d; }
        else { o.yaw = Math.max(-1.7, Math.min(1.7, o.yaw - (q[0] - pv[0]) / W * 3.4 * RP.orb)); o.pitch = Math.max(-.55, Math.min(.7, o.pitch + (q[1] - pv[1]) / W * 1.8 * RP.orb)); }
        R._gsOrbN = (R._gsOrbN || 0) + 1; });
      function up(e) { delete C.ptr[e.pointerId]; C.n = Object.keys(C.ptr).length; C.pd = 0; }
      ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up);
      sk.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); if (R.rep && R.rep.goalSeq) R.beginGoalFlyback(); });
      sk.addEventListener('click', function (e) { e.stopPropagation(); if (R.rep && R.rep.goalSeq) R.beginGoalFlyback(); });
      return C;
    }
    function ctrlsShow(R, GS) { var C = ctrls(R); if (C.ov.style.display !== 'block') { C.ov.style.display = 'block'; C.t0 = GS.t || 0; C.ptr = {}; C.n = 0; }
      var on = GS.phase !== 'back' && (GS.t > RP.skipd || GS.phase !== 'desc'); C.sk.style.opacity = on ? '1' : '0'; C.sk.style.pointerEvents = on ? 'auto' : 'none'; C.ov.style.pointerEvents = GS.phase === 'back' ? 'none' : 'auto'; }
    function ctrlsHide(R) { var C = R._gsCtl; if (!C) return; C.ov.style.display = 'none'; C.sk.style.opacity = '0'; C.sk.style.pointerEvents = 'none'; C.ptr = {}; C.n = 0; }
    R3.prototype.beginGoalFlyback = function () {
      var GS = this.rep; if (!GS || !GS.goalSeq || GS.phase === 'back') return;
      GS.phase = 'back'; GS.t = 0; GS.from = this._gsLast || null; setIco(this, 0);
      var ban = this.d && this.d.querySelector('.b3ban'), fl = this.d && this.d.querySelector('.b3flash'), rp = this.d && this.d.querySelector('.b3rep');
      if (ban) ban.style.opacity = 0; if (fl) fl.style.opacity = 0; if (rp) rp.style.opacity = 0;
    };
    R3.prototype.startGoalSeq = function (team) {
      var nl = this.nets && this.nets[team] && this.nets[team].userData.light; if (nl) { nl.t = 4.5; nl.rep = true; }
      if (this.resetGkReplay) this.resetGkReplay();
      var F = (this.hist || []).slice();
      while (F.length > 2) {
        var last = F[F.length - 1];
        if (!last || !last.p) { F.pop(); continue; }
        if (Math.hypot(last.p[0] - .5, last.p[1] - L / 2) < .02) { F.pop(); continue; }
        break;
      }
      var usable = 0, i;
      for (i = 0; i < F.length; i++) if (F[i] && F[i].p) usable++;
      var ban = this.d && this.d.querySelector('.b3ban');
      if (ban) { ban.textContent = 'GOAL!'; ban.style.fontSize = ''; ban.style.color = team ? '#3aa8ff' : '#ff5a6e'; ban.style.opacity = '1'; }
      if (usable < 4) return;
      icons(this);
      this.rep = { goalSeq: 1, rec: 1, team: team, F: F, t: 0, phase: 'desc', tG: tGoalOf(F, team), tStart: this.clock,
        gy: team ? L - GY : GY, dir: team ? 1 : -1, need: .75, kind: 'top', wait: 99 };
    };
    var oGoal = R3.prototype.goal;
    R3.prototype.goal = function (team) { this._pendingGoal = team; };
    var oSkip = R3.prototype.skipCinema;
    R3.prototype.skipCinema = function () {
      if (this.rep && this.rep.goalSeq && this.rep.phase !== 'back') { this.beginGoalFlyback(); return true; }
      return oSkip ? oSkip.apply(this, arguments) : false;
    };
    var oHold = B.REPHOLD;
    B.REPHOLD = function () {
      var r = B._r3;
      if (r && r.rep && r.rep.goalSeq) { var n = (root.performance && performance.now()) || 0; r._hS = r._hS || n; return n - r._hS < 45000; }
      return oHold ? oHold() : false;
    };
    R3.prototype.advanceGoalSeq = function (st, dt) {
      var GS = this.rep; if (!GS || !GS.goalSeq) return;
      dt = dt || .016; GS.t += dt;
      if (GS.rec && this.hist && this.hist.length) GS.F = this.hist.slice();
      var F = GS.F;
      if (!F || !F.length) { this.beginGoalFlyback(); return; }
      var tG = GS.tG != null ? GS.tG : 0, ico = '0', flash = this.d && this.d.querySelector('.b3flash'), ban = this.d && this.d.querySelector('.b3ban');
      var snap2 = GS.phase === 'snap2', wLen = snap2 ? RP.rp2len : RP.rp1len, wSpd = Math.max(.05, snap2 ? RP.rp2spd : RP.rp1spd);
      var tA1 = tG - RP.rp1len * .7, tA = tG - wLen * .7, tB = tA + wLen, slowWin = RP.rp3len * RP.rp3spd, tS0 = tG - slowWin * .62, tS1 = tS0 + slowWin;
      var kinds = ['top', 'side', 'net'];
      function lastT() { var last = F[F.length - 1]; return last && last.t != null ? last.t : tG; }
      if (GS.phase === 'desc') {
        ico = GS.t < Math.max(.5, RP.desc * .6) ? 'pause' : 0; if (ban) { ban.style.opacity = String(Math.max(0, 1 - GS.t / Math.max(.4, RP.desc * .4))); }
        if (Math.random() < dt * 8) { var gy = GS.team ? GY : L - GY; this.emit && this.emit(.2 + Math.random() * .6, gy + (GS.team ? 1 : -1) * (.1 + Math.random() * .4), .15, 50, GS.team ? 0x9fd4ff : 0xffb3be, .5, 1.2, 1); }
        this._gsK = Math.min(1, GS.t / Math.max(.15, RP.desc));
        this._gsKind = 'top'; this._gsCut = 1;
        var frD = frAt(F, Math.min(lastT(), tG));
        this._gsShow = frD && st ? showFr(frD, st) : null;
        this._gsLerp = this._gsK;
        if (GS.t >= Math.max(RP.desc, GS.need) && lastT() >= tG + GS.need - .05) { GS.phase = 'rew'; GS.t = 0; GS.rec = 0; GS.F = F.slice(); GS.tRew0 = lastT(); GS.tRew1 = Math.max(F[0].t, tA1 - .12); GS.orb = null; this._gsPop = 1; }
      } else if (GS.phase === 'rew') {
        ico = 'rew';
        var u = Math.min(1, GS.t / Math.max(.15, RP.rew)), tt = GS.tRew0 + (GS.tRew1 - GS.tRew0) * u + (Math.random() - .5) * .025 * (1 - u);
        var fr = frAt(F, tt); this._gsShow = fr && st ? showFr(fr, st) : null; this._gsKind = 'top'; this._gsLerp = 1; this._gsCut = 0;
        if (u >= 1) { GS.phase = 'snap1'; GS.t = 0; GS.orb = null; if (flash) { flash.style.opacity = .7; } }
      } else if (GS.phase === 'snap1' || GS.phase === 'snap2') {
        ico = GS.phase === 'snap1' ? 'play' : 0;
        if (flash && flash.style.opacity > 0) flash.style.opacity = String(Math.max(0, parseFloat(flash.style.opacity) - dt * 4));
        var dur = wLen / wSpd, u2 = Math.min(1, GS.t / dur), tt2 = tA + (tB - tA) * u2;
        B.REPSLOW = wSpd; var fr2 = frAt(F, tt2); this._gsShow = fr2 && st ? showFr(fr2, st) : null;
        this._gsKind = GS.phase === 'snap1' ? kinds[0] : kinds[1]; this._gsLerp = 1; this._gsCut = (GS.t < dt * 2) ? 1 : 0;
        if (u2 >= 1) {
          if (GS.phase === 'snap1') { GS.phase = 'snap2'; GS.t = 0; GS.orb = null; if (flash) flash.style.opacity = .85; }
          else { GS.phase = 'slow'; GS.t = 0; GS.orb = null; this._gsPop = 1; }
        }
      } else if (GS.phase === 'slow') {
        ico = 0; B.REPSLOW = RP.rp3spd;
        var durS = Math.max(.5, RP.rp3len), u3 = Math.min(1, GS.t / durS), tt3 = tS0 + (tS1 - tS0) * u3;
        var fr3 = frAt(F, tt3); this._gsShow = fr3 && st ? showFr(fr3, st) : (st && lastT() < tS1 ? st : (frAt(F, lastT()) && showFr(frAt(F, lastT()), st)));
        this._gsKind = 'net'; this._gsLerp = 1; this._gsCut = 0;
        if (u3 >= 1) { GS.phase = 'aft'; GS.t = 0; GS.orb = null; }
      } else if (GS.phase === 'aft') {
        ico = 0; this._gsShow = st; this._gsKind = 'cine'; this._gsLerp = 1; this._gsCut = 0;
        B.REPSLOW = .25 + .75 * Math.min(1, GS.t / Math.max(.2, RP.aftramp)); if (B.REPSLOW > .999) B.REPSLOW = null;   // slow motion eases into normal speed
        if (GS.t >= RP.aft) this.beginGoalFlyback();
      } else if (GS.phase === 'back') {
        ico = 0; this._gsShow = st; this._gsKind = 'back'; this._gsLerp = Math.min(1, GS.t / Math.max(.15, RP.back)); this._gsCut = 0;
        if (this._gsLerp >= 1) {
          this.rep = null; this._gsRun = null; B.REPSLOW = null; setIco(this, 0); this._gsCam = null; this._gsShow = null; ctrlsHide(this);
          var sim = (root.BHP && BHP.sim) || (root.BHT && BHT.sim);
          if (sim && sim.pg && sim.pause > 1.05) sim.pause = 1.05;
        }
      }
      setIco(this, ico);
      var rp = this.d && this.d.querySelector('.b3rep');
      if (rp) rp.style.opacity = (GS.phase === 'snap1' || GS.phase === 'snap2' || GS.phase === 'slow') ? '1' : '0';
    };
    function hookGl(R) {
      if (R._gsHooked || !R.gl || !R.gl.render) return; R._gsHooked = 1;
      var og = R.gl.render.bind(R.gl), me = R;
      R.gl.render = function (sc, c) {
        try {
          var GS = (me._gsRun && me._gsRun.goalSeq) ? me._gsRun : (me.rep && me.rep.goalSeq ? me.rep : null);
          if (GS && GS.phase === 'desc' && !GS.topCam && c) GS.topCam = camCapture(c);
          if (GS && GS.phase === 'back' && me._gsLerp != null) {
            if (!GS.from && me.persp) GS.from = camCapture(me.persp);
            var tgt = camCapture(c);
            if (GS.from && tgt) { camApply(me.persp, GS.from, tgt, me._gsLerp); if (me._gsLerp < .999) c = me.persp; }
          } else if (me._gsShow || (GS && GS.phase && GS.phase !== 'back')) {
            var fr = me._gsShow, kind = me._gsKind || 'top';
            if (fr && fr.p && me.place) { try { me.place(fr); } catch (ePl) { } }
            if (GS && me.shot && me.persp && fr && fr.p && kind !== 'back' && kind !== 'cine') {
              me.persp.aspect = (me.cv.clientWidth || 1) / (me.cv.clientHeight || 1); me.persp.updateProjectionMatrix();
              if (me.phone && me.phoneMir) me.phoneMir(1);
              try { me.shot(kind, { p: fr.p, z: fr.z || 0 }, GS, .016, me._gsCut); } catch (eSh) { }
              var want = camCapture(me.persp);
              if (GS.phase === 'desc' && GS.topCam && want) {
                var k = me._gsLerp || 0; camApply(me.persp, GS.topCam, want, k); 
              }
              c = me.persp; me._gsLast = camCapture(c);
            } else if (kind === 'cine' && me.persp && fr && fr.p && GS) {
              var W = me.cv.clientWidth, H = me.cv.clientHeight, P3 = function (x, y, h) { return me.G.localToWorld(new THREE.Vector3(y, h || 0, x)); };
              me.persp.aspect = W / H; me.persp.fov = 46; me.persp.updateProjectionMatrix();
              if (me.phone && me.phoneMir) me.phoneMir(1);
              var ang = (GS.t || 0) * .28, gy = GS.gy, dir = GS.dir, px = fr.p[0], py = fr.p[1];
              var arcE = (1 - Math.cos((GS.t || 0) * .45)) / 2; me.persp.position.copy(P3(.5 + Math.cos(ang) * (.38 - .08 * Math.sin((GS.t || 0) * .5)), gy - dir * .32, (me.phone ? .17 : .1) + (me.phone ? .16 : .12) * arcE));
              me.persp.up.set(0, 1, 0); me.persp.lookAt(P3(px * .45 + .5 * .55, py * .45 + gy * .55, .02));
              c = me.persp; me._gsLast = camCapture(c);
            }
          }
          if (GS && GS.orb && GS.phase !== 'back' && c === me.persp && me._gsShow && me._gsShow.p && THREE) {   // orbit / pinch around the current replay focus (relative to the playing shot)
            var ob = GS.orb, fp = me._gsShow, Fw = me.G.localToWorld(new THREE.Vector3(fp.p[1], .02 + (fp.z || 0), fp.p[0])), rel = me.persp.position.clone().sub(Fw), rr = Math.max(.06, rel.length());
            var az = Math.atan2(rel.x, rel.z) + ob.yaw, el = Math.max(.05, Math.min(1.45, Math.asin(Math.max(-1, Math.min(1, rel.y / rr))) + ob.pitch)), r2 = Math.max(.07, rr / ob.zoom);
            me.persp.position.set(Fw.x + r2 * Math.cos(el) * Math.sin(az), Fw.y + r2 * Math.sin(el), Fw.z + r2 * Math.cos(el) * Math.cos(az)); me.persp.up.set(0, 1, 0); me.persp.lookAt(Fw); me.persp.updateProjectionMatrix();
            me._gsLast = camCapture(me.persp);
          }
        } catch (e) { if (!me._gsErr) { me._gsErr = 1; try { console.error('[v09117 goalseq]', e); } catch (e2) { } } }
        return og(sc, c);
      };
    }
    var oShot = R3.prototype.shot;
    R3.prototype.shot = function (kind, fr, R, dt, cut) {
      if (R && R.goalSeq && (kind === 'top' || kind === 'net') && THREE && fr && fr.p) {
        var cam = this.persp, Gp = this.G, P = function (x, y, h) { return Gp.localToWorld(new THREE.Vector3(y, h || 0, x)); }, want, look;
        if (cut || R.sd == null) R.sd = fr.p[0] < .5 ? -1 : 1;
        if (kind === 'top') {   // real drop into the rink: low height, ~40 deg pitch (dials rpdescp / rpdesch)
          var h0 = Math.max(.05, RP.desch), tn = Math.tan(Math.max(8, Math.min(80, RP.descp)) * Math.PI / 180), dist = h0 / tn;
          want = P(fr.p[0] + R.sd * dist * .45, fr.p[1] - R.dir * dist * .89, h0); look = P(fr.p[0], fr.p[1] + R.dir * .02, .01);
        } else {                // third angle: slow arc from behind the net round to the front, looking at the puck
          var u = Math.min(1, (R.t || 0) / Math.max(.5, RP.rp3len)), e = u * u * (3 - 2 * u);
          want = P(.5 + R.sd * (.035 + .2 * e), R.gy + R.dir * (.045 - .30 * e), .11 + .09 * e); look = P(fr.p[0], fr.p[1], .012);
        }
        var kS = 1 - Math.exp(-(dt || .016) * (kind === 'top' ? 7 : 4));
        if (cut || !R._gc || R._gk !== kind) { R._gc = want.clone(); R._gl = look.clone(); R._gk = kind; } else { R._gc.lerp(want, kS); R._gl.lerp(look, kS); }
        cam.position.copy(R._gc); cam.up.set(0, 1, 0); cam.lookAt(R._gl); cam.fov = kind === 'net' ? 58 : (this.phone ? 56 : 50); cam.updateProjectionMatrix();
        return;
      }
      return oShot.apply(this, arguments);
    };
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      hookGl(this);
      if (this._pendingGoal != null) {
        var tg = this._pendingGoal; this._pendingGoal = null;
        try { this.startGoalSeq(tg); } catch (e0) { try { console.error('[v09117 startGoalSeq]', e0); } catch (e1) { } }
      }
      if (this.rep && this.rep.goalSeq) this.advanceGoalSeq(st, dt);
      var held = (this.rep && this.rep.goalSeq) ? this.rep : null;
      if (held) { this.rep = null; this._gsRun = held; }
      else if (!(this.rep && this.rep.goalSeq)) { if (this._gsRun) ctrlsHide(this); this._gsRun = null; B.REPSLOW = null; }
      if (held) ctrlsShow(this, held);
      var r = oRen.apply(this, arguments);
      if (held && !this.rep) this.rep = held;
      return r;
    };
  }

  // ---- v0.9.117: whip flash + gear pick-up (view side of B.GEAR; same page only)
  function hookFx113() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._fx113) return; R3.prototype._fx113 = 1; var THREE = root.THREE;
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oRen.apply(this, arguments);
      try {
        if (st && st.wf && this.emit) { if (this._wf113 == null) this._wf113 = st.wf[0]; else if (st.wf[0] !== this._wf113) { this._wf113 = st.wf[0]; this.emit(st.wf[1], st.wf[2], .03, 18, 0xfff4c0, .35, .28, 0); this.emit(st.wf[1], st.wf[2], .02, 8, 0xffffff, .2, .18, 0); this._whipN = (this._whipN || 0) + 1; } }
      } catch (e) { if (!this._fxErr) { this._fxErr = 1; try { console.error('[v09117 fx]', e); } catch (e2) { } } }
      return r;
    };
    var oH = R3.prototype.helmStep;
    if (oH) R3.prototype.helmStep = function (st, dt) {
      if (this.rep) return;
      var r = oH.apply(this, arguments);
      try {
        var H = this.hlm, GE = B.GEAR; if (!H || !H.o || !GE) return r;
        for (var i in H.o) { var O = H.o[i]; if (!O || !O.h || O.h.dead) continue; var it = GE.get(+i).helmet;
          if (O.ph === 'held' && !O.reg) { O.reg = 1; O.pk0 = it.pk; GE.drop(+i, 'helmet', O.h.g.position.z, O.h.g.position.x, this.clock); }   // first frame it rests on the ice: register the drop
          else if (O.ph === 'held' && !O.puton && !it.on && it.x != null) { it.x = O.h.g.position.z; it.y = O.h.g.position.x; }               // keep the resting position fresh while it slides
          if (!O.puton && O.reg && it.on && it.pk > O.pk0) { O.puton = 1; O.pt = 0; }
          if (O.puton && dt > 0) { O.pt += dt; var u = Math.min(1, O.pt / .4), k = this.pl[i] && this.pl[i].userData.sk, hp = k && this.helmParts && this.helmParts(k);
            if (hp && THREE) { var tg = new THREE.Vector3(); hp.h[0].getWorldPosition(tg); this.G.worldToLocal(tg); O.h.g.position.lerp(tg, u * u); O.h.g.rotation.x *= (1 - u); O.h.g.rotation.z *= (1 - u); }
            if (u >= 1) { if (hp) hp.h.forEach(function (o) { o.visible = true; }); this.G.remove(O.h.g); O.h.dead = 1; if (O.s && !O.s.dead) { this.G.remove(O.s.g); O.s.dead = 1; } delete H.o[i]; this._gearOn = (this._gearOn || 0) + 1; } }
        }
      } catch (e) { if (!this._fxErr) { this._fxErr = 1; try { console.error('[v09117 gear]', e); } catch (e2) { } } }
      return r;
    };
  }

  function boot() { pf110(); hookCam(); hookGrabRing(); hookEdgeLumps(); hookGoalSeq(); hookFx113(); if (root.document.body) camUI(); }
  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', boot); else boot();
  setTimeout(function () { hookCam(); hookGrabRing(); hookEdgeLumps(); hookGoalSeq(); hookFx113(); camUI(); }, 400);
  setTimeout(function () { hookCam(); hookGrabRing(); hookEdgeLumps(); hookGoalSeq(); hookFx113(); camUI(); }, 1200);
})(window);

/* v0.9.117 GOAL FIREWORKS. On each counted goal, shells pop off the top of the scored net and along the back edge of the boards; the show grows with the goal count (more bursts, a wider
   palette, up to 4 layers: peony -> ring -> willow -> crackle; the first colours are the two team colours). It runs through the goal / replay window (live sim is frozen there, so it gets
   the larger budget; the cap is 60% when play is live again). Own Points pool (no change to the 900-particle FX pool); CPU cost = one pass over <= fwmax particles per frame.
   BUDGET: an EMA of the frame time scales every burst's particle count down (q 1 -> .2) when fps dips, and back up when there is headroom; phones are capped at fwphone particles.
   Dials: ?fw=0|1  ?fwscale=1 (x counts)  ?fwmax=1400 (desktop pool cap)  ?fwphone=450 (phone cap). Practice sliders: fw, fwscale, fwmax, fwphone. Bubble.FW.plan(n) / .st expose the plan + stats. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D; if (!B || !R3 || !R3.prototype) return;
  var Q = String(root.location && root.location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var FW = B.FW = { on: qn('fw', 1), scale: qn('fwscale', 1), max: qn('fwmax', 1400), phone: qn('fwphone', 450), q: 1, minQ: 1, ema: 0, tgtDesk: 1000 / 55, tgtPhone: 1000 / 45, peak: 0, emitted: 0, shells: 0, bursts: 0, shows: 0, last: null, live: 0 };
  var TEAM = [0xff5a6e, 0x3aa8ff], PAL = [0xffd040, 0xffffff, 0x55ff9a, 0xff7a1a, 0xc66bff, 0x40e0ff, 0xff4fa3];
  FW.plan = function (n) {   // what the show for the n-th goal contains (before the budget scales it)
    n = Math.max(1, n | 0); var layers = Math.min(4, 1 + Math.floor((n - 1) / 2)), bursts = Math.min(26, 3 + 2 * n), cols = Math.min(2 + PAL.length, 1 + n), per = 26 + 6 * layers;
    return { goal: n, layers: layers, bursts: bursts, colours: cols, perBurst: per, planned: bursts * per, dur: 3.2 + Math.min(5, .5 * n), kinds: ['peony', 'ring', 'willow', 'crackle'].slice(0, layers) };
  };
  function toL(x, y, h) { return new THREE.Vector3(y, h, x); }   // rink (x, y, height) -> group-local (same as the view's L3)
  var tex = null; function dot() { if (tex) return tex; var c = document.createElement('canvas'); c.width = c.height = 32; var g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); tex = new THREE.CanvasTexture(c); return tex; }
  function pool(view) {
    if (view._fw) return view._fw;
    var N = Math.max(64, Math.floor(FW.max)), g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setDrawRange(0, 0);
    var pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .02, vertexColors: true, map: dot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pts.frustumCulled = false; pts.renderOrder = 9; pts.visible = false; view.G.add(pts);
    return view._fw = { N: N, pos: pos, col: col, g: g, pts: pts, n: 0, vx: new Float32Array(N), vy: new Float32Array(N), vz: new Float32Array(N), l: new Float32Array(N), l0: new Float32Array(N), gr: new Float32Array(N), cr: new Float32Array(N), cg: new Float32Array(N), cb: new Float32Array(N), ev: [], sh: [], t: 0, show: null };
  }
  function cap(view) { var c = view.phone ? Math.min(FW.max, FW.phone) : FW.max, replay = !!(view.rep || view._gsRun); return Math.max(0, Math.floor(c * (replay ? 1 : .6))); }
  function add(view, P, x, y, z, vx, vy, vz, life, gr, hex) {
    if (P.n >= P.N || P.n >= cap(view)) return false; var i = P.n++, c = tmpc.setHex(hex); P.pos[i * 3] = x; P.pos[i * 3 + 1] = y; P.pos[i * 3 + 2] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.l[i] = life; P.l0[i] = life; P.gr[i] = gr; P.cr[i] = c.r; P.cg[i] = c.g; P.cb[i] = c.b; FW.emitted++; return true;
  }
  var tmpc = null;
  function burst(view, P, o, kind, hex, hex2) {   // o = group-local burst centre
    var q = FW.q * FW.scale, base = (kind === 'ring' ? 30 : kind === 'willow' ? 34 : kind === 'crackle' ? 22 : 44), n = Math.max(4, Math.round(base * q)), sp = .13 + Math.random() * .06;
    FW.bursts++;
    for (var k = 0; k < n; k++) {
      var a = Math.random() * 6.2832, e, v, life, gr, h = (k & 1) && hex2 != null ? hex2 : hex;
      if (kind === 'ring') { e = (Math.random() - .5) * .18; v = sp * 1.05; life = 1.3; gr = .05; a = k / n * 6.2832; }
      else if (kind === 'willow') { e = Math.random() * 1.3 - .1; v = sp * .55 * (.6 + Math.random() * .6); life = 2.1 + Math.random() * .6; gr = .16; }
      else if (kind === 'crackle') { e = Math.random() * 3 - 1.5; v = sp * .8 * Math.random(); life = .8 + Math.random() * .4; gr = .09; }
      else { e = Math.asin(Math.random() * 2 - 1); v = sp * (.55 + Math.random() * .45); life = 1.3 + Math.random() * .6; gr = .08; }
      add(view, P, o.x, o.y, o.z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, life, gr, h);
    }
    if (kind === 'crackle' && FW.q > .45) for (var m = 0; m < 3; m++) P.ev.push({ t: P.t + .35 + m * .2 + Math.random() * .15, kind: 'pop', o: o.clone().add(new THREE.Vector3((Math.random() - .5) * .08, -.03 * m, (Math.random() - .5) * .08)), hex: hex });
  }
  FW.start = function (view, team, n) {
    if (!(FW.on > 0) || !view || !view.G || !root.THREE) return null; if (!tmpc) tmpc = new THREE.Color();
    var P = pool(view), plan = FW.plan(n), L = B.L || 2, GYv = B.GY || .128, netY = team === 0 ? GYv : L - GYv, edgeY = team === 0 ? .004 : L - .004, pal = [TEAM[team], TEAM[1 - team]].concat(PAL);
    P.ev.length = 0; P.t = 0; P.show = plan; P.pts.visible = true; FW.shows++; FW.last = plan; FW.minQ = FW.q = Math.max(FW.q, .6);
    for (var i = 0; i < plan.bursts; i++) {
      var fromNet = i % 2 === 0, lx = fromNet ? .5 + (Math.random() - .5) * .14 : .1 + Math.random() * .8, ly = fromNet ? netY : edgeY, kind = plan.kinds[i % plan.kinds.length], ci = i % plan.colours;
      P.ev.push({ t: .15 + i * (plan.dur - 1.3) / Math.max(1, plan.bursts) + Math.random() * .12, kind: 'shell', x: lx, y: ly, h0: fromNet ? .05 : .03, apex: (fromNet ? .22 : .30) + Math.random() * .18, fuse: .45 + Math.random() * .3, shape: kind, hex: pal[ci], hex2: pal[(ci + 2) % plan.colours] });
    }
    P.ev.sort(function (a, b) { return a.t - b.t; }); return plan;
  };
  FW.update = function (view, dt) {
    var P = view && view._fw; if (!P || !P.pts.visible) return; dt = Math.min(.1, Math.max(0, dt || 0));
    // frame-time budget (dt is the view's own frame time): scale burst sizes down when slow, back up with headroom
    var ms = (view._dtRaw != null ? view._dtRaw : dt) * 1000; FW.ema = FW.ema ? FW.ema + (ms - FW.ema) * .12 : ms; var tgt = view.phone ? FW.tgtPhone : FW.tgtDesk;
    if (FW.ema > tgt * 1.12) FW.q = Math.max(.2, FW.q * .93); else if (FW.ema < tgt * .88) FW.q = Math.min(1, FW.q + .012); FW.minQ = Math.min(FW.minQ, FW.q);
    P.t += dt; var pos = P.pos, col = P.col, ev = P.ev;
    while (ev.length && ev[0].t <= P.t) { var e = ev.shift(); if (e.kind === 'shell') { P.sh.push({ e: e, t0: P.t }); FW.shells++; } else if (e.kind === 'pop') burst(view, P, e.o, 'peony', e.hex, null); }
    for (var s = P.sh.length - 1; s >= 0; s--) {
      var sh = P.sh[s], e2 = sh.e, u = (P.t - sh.t0) / e2.fuse; if (u >= 1) { burst(view, P, toL(e2.x, e2.y, e2.h0 + e2.apex), e2.shape, e2.hex, e2.hex2); P.sh.splice(s, 1); continue; }
      if (FW.q > .35) add(view, P, e2.y, e2.h0 + e2.apex * (1 - (1 - u) * (1 - u)), e2.x, (Math.random() - .5) * .01, -.02, (Math.random() - .5) * .01, .35, .02, 0xffb060);
    }
    var n = P.n; for (var i = 0; i < n; i++) {
      P.l[i] -= dt; if (P.l[i] <= 0) { n--; if (i < n) { P.pos[i * 3] = P.pos[n * 3]; P.pos[i * 3 + 1] = P.pos[n * 3 + 1]; P.pos[i * 3 + 2] = P.pos[n * 3 + 2]; P.vx[i] = P.vx[n]; P.vy[i] = P.vy[n]; P.vz[i] = P.vz[n]; P.l[i] = P.l[n]; P.l0[i] = P.l0[n]; P.gr[i] = P.gr[n]; P.cr[i] = P.cr[n]; P.cg[i] = P.cg[n]; P.cb[i] = P.cb[n]; } i--; continue; }
      P.vy[i] -= P.gr[i] * dt; P.vx[i] *= .995; P.vz[i] *= .995; pos[i * 3] += P.vx[i] * dt; pos[i * 3 + 1] += P.vy[i] * dt; pos[i * 3 + 2] += P.vz[i] * dt;
      var f = Math.min(1, P.l[i] / P.l0[i] * 1.6); col[i * 3] = P.cr[i] * f; col[i * 3 + 1] = P.cg[i] * f; col[i * 3 + 2] = P.cb[i] * f;
    }
    P.n = n; FW.live = n; FW.peak = Math.max(FW.peak, n); P.g.setDrawRange(0, n); P.g.attributes.position.needsUpdate = true; P.g.attributes.color.needsUpdate = true;
    if (!n && !P.sh.length && !ev.length) P.pts.visible = false;
  };
  function install() {
    var Rp = R3.prototype, o = Rp.place; if (!o || o._fw115) return;
    Rp.place = function (st) {
      var r = o.apply(this, arguments);
      try {
        if (FW.on > 0 && st && st.sc && !this.rep) {   // a counted goal = the live score total went up (never during a replay: the replay's own frames carry old scores)
          var tot = st.sc[0] + st.sc[1], pv = this._fwSc;
          if (pv && tot > pv[0] + pv[1] && this.G) { var team = st.sc[0] > pv[0] ? 0 : 1; FW.start(this, team, tot); }
          this._fwSc = [st.sc[0], st.sc[1]];
        }
        if (this._fw) { var nw = (root.performance && performance.now()) || Date.now(); if (!(nw - (this._fwT || 0) < 1)) { this._fwT = nw; this._dtRaw = this._dt; FW.update(this, this._dt || 0); } }
      } catch (e) { if (!FW._err) { FW._err = 1; try { console.error('[v09117 fireworks]', e); } catch (e2) { } } }
      return r;
    };
    Rp.place._fw115 = 1;
  }
  install(); setTimeout(install, 300); setTimeout(install, 1500);
  FW.demo = function (n, team) { var v = root.R3 || (root.BHP && root.BHP.R3); return v ? FW.start(v, team || 0, n || 1) : null; };
  var dn = qn('fwdemo', 0); if (dn > 0) setTimeout(function () { FW.demo(dn, 0); }, 2500);
})(window);

/* v0.9.117: BOTH puck glows are gone (blue speed halo handled in view3d_v09117; the gold charged-pass sprite from v09108.js is hidden here).
   ?glow=1 brings the glows back. The charged-pass power bonus is off by default too (?ctrchg=.05 restores it). */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble; if (!R3 || R3.prototype._g117) return; R3.prototype._g117 = 1;
  var oRen = R3.prototype.render;
  R3.prototype.render = function (st, dt, opt) {
    var F = B && B.F117, k = F && F.tempo > 0 && !this.rep ? F.tk : 1; if (k !== 1 && dt > 0) dt = dt * k;   // v0.9.117 tempo: view clocks follow the sim factor (never during replays)
    var r = oRen.call(this, st, dt, opt);
    try { if (!(B && B.F117 && B.F117.glow > 0)) { var pk = this.puck, g = pk && pk.userData && pk.userData.g108; if (g) { g.visible = false; if (g.material) g.material.opacity = 0; } if (this.glow) { this.glow.visible = false; this.glow.material.opacity = 0; } } } catch (e) { }
    return r;
  };
})(window);

/* v0.9.117 puck-lock haptic (t2397u-t2399u). The ONE in-play vibration: a single ultra-short tick (hlockms, default 6 ms, clamped 3-20) when the puck locks onto the skater you hold
   (it slides into him or you grab it), debounced 250 ms. Every other vibrate() call on the page (goal/save/shot buzzes from v0981, fight-pad button buzzes, how-to) is silenced unless ?hapother=1.
   navigator.vibrate exists on Android Chrome; iOS Safari has no Vibration API, so this is a silent no-op there. Cost: one compare per frame. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble; if (!R3 || !B || R3.prototype._hlock117) return; R3.prototype._hlock117 = 1;
  var nav = root.navigator, orig = nav && typeof nav.vibrate === 'function' ? nav.vibrate : null, ours = 0;
  if (orig) { try { nav.vibrate = function (p) { var F = B.F117; if (ours || (F && F.hapother > 0)) return orig.call(nav, p); return false; }; } catch (e) { } }
  B.hlockTick = function () { var F = B.F117; if (!orig || !F || !(F.hlock > 0)) return false; var ms = Math.max(3, Math.min(20, +F.hlockms || 6)); if (B.F129 && B.F129.hapmin > ms) ms = B.F129.hapmin; ours = 1; var r = false; try { r = orig.call(nav, ms); } catch (e) { } ours = 0; return r; };
  /* v0.9.122 haptic set (HP-20). Patterns are [on, off, on, ...] ms built on Fibonacci steps (3-5-8-13-21-34-55, consecutive ratios ~ golden ratio) so each reads
     as a texture rather than a generic buzz. navigator.vibrate has no amplitude, so each intensity dial scales the ON times (0 = off). Android Chrome only:
     iOS Safari has no Vibration API (silent no-op). Cost: a few compares per frame + one vibrate() call per event.
       lock  [5,8,3]            held skater gains the puck (subtle friction tick)             ?haplock
       hit   [21,13,8]          you deliver a check with your held skater                     ?haphit
       mate  [3,5,3,8,2]        a teammate you are not holding is knocked down               ?hapmate
       jar   [55,21,34,13,21]   your held skater is checked down (x hapjarpk if he had the puck) ?hapjar ?hapjarpk   ?hap=0 mutes all four */
  var PAT = { lock: [5, 8, 3], hit: [21, 13, 8], mate: [3, 5, 3, 8, 2], jar: [55, 21, 34, 13, 21] };
  B.hapLog = []; B.hapN = {};
  B.hapPlay = function (kind, mul) { var F = B.F121, base = PAT[kind]; if (!base || !F || !(F.hap > 0) || !(mul > 0)) return false; var m = mul * F.hap, pat = base.map(function (x, j) { return j % 2 ? x : Math.max(1, Math.round(x * m)); });
    B.hapN[kind] = (B.hapN[kind] || 0) + 1; B.hapLog.push([kind, pat]); if (B.hapLog.length > 20) B.hapLog.shift(); if (!orig) return false; var mn = B.F129 && B.F129.hapmin > 0 ? B.F129.hapmin : 0; if (mn) pat = pat.map(function (x, j) { return j % 2 ? x : (x > 0 ? Math.max(x, mn) : x); }); if (B.F129) { B.F129.hapLog = B.F129.hapLog || []; B.F129.hapLog.push(['hapPlay', kind, pat]); if (B.F129.hapLog.length > 30) B.F129.hapLog.shift(); } ours = 1; var r = false; try { r = orig.call(nav, pat); } catch (e) { } ours = 0; return r; };
  var oRen = R3.prototype.render, last = -1, lastT = -1e9, tries = 0, pdn = null, pfx = null, pc = -1;
  R3.prototype.render = function (st, dt, opt) {
    var r = oRen.apply(this, arguments);
    try {
      var F = B.F121, h = opt && opt.held != null ? opt.held : -1, c = st ? st.c : -1, live = st && !this.rep && !(st.pg) && !(st.pause > 0);
      if (live && h >= 0 && c === h && last !== h) { var nw = (root.performance && performance.now()) || Date.now(); if (nw - lastT > 250) { lastT = nw; tries++; if (F) B.hapPlay('lock', F.haplock); else B.hlockTick(); B.hlockN = (B.hlockN || 0) + 1; } }
      last = live && h >= 0 && c === h ? h : -1;
      if (F && st && st.dn) {
        var myT = h >= 0 ? (h < 6 ? 0 : 1) : (this.V && this.V.team != null ? this.V.team : -1), fx = st.fx || [0];
        if (live && pfx != null && fx[0] !== pfx && fx[1] && 'CBK'.indexOf(fx[1]) >= 0 && h >= 0 && fx[2] === h) B.hapPlay('hit', F.haphit);
        if (live && pdn && myT >= 0) { var jar = 0, mate = 0; for (var i = myT * 6; i < myT * 6 + 6; i++) { if (!(st.dn[i] > 0) || pdn[i] > 0) continue; if (i === h) jar = pc === h ? 2 : 1; else mate = 1; }
          if (jar) B.hapPlay('jar', F.hapjar * (jar === 2 ? F.hapjarpk : 1)); else if (mate) B.hapPlay('mate', F.hapmate); }
        pdn = st.dn.slice(); pfx = fx[0]; pc = c;
      }
    } catch (e) { }
    return r;
  };
})(window);

/* ===== v0.9.122 VIEW: replay OVERLAY window, subject-locked cinematic cameras, intermission flow, gear dip / jump-catch poses, scorebox TV screens =====
   Replay is a WINDOW over the live scene: the live frame renders first (full canvas, dimmed by a scrim), then the replay pass (history frame + replay-mode poses at rr() speed) renders into a scissored
   rectangle. The replay pass owns the pose machines while any replay is on screen (the live pass only places meshes), so animation clocks always advance at the replay speed.
   Controls: SKIP REPLAY (top left) -> telecast close (window swells then shrinks away) -> gentle overhead cinematic; LOOP toggle under it; top-right bubble cycles the view type; drag = pan,
   pinch / wheel = zoom, bottom slider = replay speed (wired through rr()). Tap on the live area closes it too. ?ovl=0 keeps the v0.9.117 full-screen goal package.
   Cameras are rigs in rink coordinates: they always look at a SUBJECT clamped inside the rink (or table) bounds and soft-blend subject changes (position and look lerp, both in bounds). */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, THREE = root.THREE, D = root.document;
  if (!R3 || !B || !THREE || !B.F118 || !B._ovh || !R3.H118) return;
  var F8 = B.F118, H = R3.H118, GH = B._ovh, L = B.L || 2, GYv = B.GY || .128, BH = .70;
  function now() { return (root.performance && performance.now()) || Date.now(); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sm(x) { x = cl(x, 0, 1); return x * x * (3 - 2 * x); }
  function lerp3(a, b, k) { return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }
  var BND = { rink: { x0: 0, x1: 1, y0: 0, y1: L }, table: { x0: -.2, x1: 1.2, y0: -.3, y1: L + .3 } };
  var KINDS = ['SIDE', 'NET', 'OVERHEAD', 'CLUSTER', 'TABLE'], LABEL = { SIDE: 'SIDE VIEW', NET: 'NET CAM', OVERHEAD: 'OVERHEAD', CLUSTER: 'PLAYER CLUSTER', TABLE: 'WHOLE TABLE', CINE: 'OVERHEAD', TVBOX: 'SCOREBOX', TVTOP: 'SCOREBOX TOP', TABLEPAN: 'TABLE PAN' };
  var OVL = B.OVL = { opened: 0, closed: 0, cycled: 0, trace: null, perf: { ema: 16, tvOff: false, reason: '' }, onShare: null, share: function (clip) { if (typeof OVL.onShare === 'function') return OVL.onShare(clip); return null; }, KINDS: KINDS, BND: BND };

  // ---------- rig (rink coordinates; every position the camera looks at is clamped into the bounds) ----------
  function newRig() { return { kind: null, from: null, b: 1, pos: null, look: null, fov: 50, sp: null }; }
  function rigStep(rig, kind, spec, dt, blendT, bnd) {
    var lk = [cl(spec.look[0], bnd.x0, bnd.x1), cl(spec.look[1], bnd.y0, bnd.y1), Math.max(0, spec.look[2])], ps = [spec.pos[0], spec.pos[1], Math.max(.02, spec.pos[2])];
    if (!rig.sp) rig.sp = { pos: ps.slice(), look: lk.slice(), fov: spec.fov };
    else { var e = 1 - Math.exp(-dt * 7); rig.sp.pos = lerp3(rig.sp.pos, ps, e); rig.sp.look = lerp3(rig.sp.look, lk, e); rig.sp.fov = lerp(rig.sp.fov, spec.fov, e); }
    if (rig.kind !== kind) { rig.from = rig.pos ? { pos: rig.pos.slice(), look: rig.look.slice(), fov: rig.fov } : null; rig.kind = kind; rig.b = rig.from ? 0 : 1; }
    rig.b = Math.min(1, rig.b + dt / Math.max(.05, blendT)); var k = rig.from ? sm(rig.b) : 1, f = rig.from;
    rig.pos = f ? lerp3(f.pos, rig.sp.pos, k) : rig.sp.pos.slice(); rig.look = f ? lerp3(f.look, rig.sp.look, k) : rig.sp.look.slice(); rig.fov = f ? lerp(f.fov, rig.sp.fov, k) : rig.sp.fov;
    rig.look = [cl(rig.look[0], bnd.x0, bnd.x1), cl(rig.look[1], bnd.y0, bnd.y1), Math.max(0, rig.look[2])];
    rig.inB = rig.look[0] >= bnd.x0 - 1e-6 && rig.look[0] <= bnd.x1 + 1e-6 && rig.look[1] >= bnd.y0 - 1e-6 && rig.look[1] <= bnd.y1 + 1e-6;
    if (OVL.trace) OVL.trace.push({ kind: kind, look: rig.look.slice(), pos: rig.pos.slice(), b: rig.b, inB: rig.inB, tbl: bnd === BND.table });
    return rig;
  }
  function specFor(kind, c) {
    var z = Math.max(.4, c.zoom || 1), pan = c.pan || [0, 0], sx = cl(c.pk[0] + pan[0], .02, .98), sy = cl(c.pk[1] + pan[1], .02, L - .02), t = c.t || 0, side = c.side || 1, dir = c.dir || 1, S, look, pos, fov = 50, bnd = BND.rink;
    switch (kind) {
      case 'SIDE': look = [sx, sy, .012]; pos = [sx + side * .30 / z, sy - dir * .26 / z, .10 + .03 / z]; fov = 50; break;
      case 'NET': S = [lerp(sx, .5, .4), lerp(sy, c.gy, .55)]; look = [S[0], S[1], .02]; pos = [.5 + side * .06 / z, c.gy + dir * .06, .06 + .05 / z]; fov = 60; break;
      case 'OVERHEAD': S = [lerp(.5, sx, .35), lerp(L / 2, sy, .35)]; look = [S[0], S[1], 0]; pos = [S[0] + side * .12 / z, S[1] - dir * .35 / z, 1.15 / z]; fov = 48; break;
      case 'CLUSTER': S = [cl(c.cluster[0] + pan[0], .04, .96), cl(c.cluster[1] + pan[1], .04, L - .04)]; look = [S[0], S[1], .03]; pos = [S[0] + side * .25 / z, S[1] - dir * .4 / z, .30 / z + .05]; fov = 46; break;
      case 'TABLE': bnd = BND.table; var a = t * .3 + side * .6, r = 2.2 / z; look = [.5, L / 2, .05]; pos = [.5 + Math.cos(a) * r * .6, L / 2 + Math.sin(a) * r, .85 / Math.sqrt(z)]; fov = 44; break;
      case 'CINE': var e = sm(t / 10), kk = F8.cinek || 1; S = [lerp(.5, c.cluster[0], .3), lerp(L / 2, c.cluster[1], .3)]; look = [S[0], S[1], 0];
        pos = [S[0] + side * lerp(.35, .18, e) + Math.sin(t * .2) * .06, S[1] - lerp(.55, .3, e), lerp(1.65, 1.08, e) * kk]; fov = 46; break;
      case 'TVBOX': look = [.5, L / 2, BH + .08]; pos = [.5, L / 2 - .40, BH + .08 + .40]; fov = 46; break;
      case 'TVTOP': look = [.58, L / 2, BH + .1]; pos = [.5 + .28, L / 2 - .26, 1.6]; fov = 44; break;
      case 'TABLEPAN': bnd = BND.table; var a2 = t * .22 - .4 + side * .5, r2 = 2.6 + .5 * Math.sin(t * .2); look = [.5, L / 2, .06]; pos = [.5 + Math.cos(a2) * r2 * .75, L / 2 + Math.sin(a2) * r2, .55 + .45 * sm(t / 12)]; fov = 48; break;
      default: look = [sx, sy, 0]; pos = [sx, sy - .3, .5];
    }
    return { look: look, pos: pos, fov: fov, bnd: bnd };
  }
  function Pw(v, x, y, h) { return v.G.localToWorld(new THREE.Vector3(y, h || 0, x)); }
  function applyRig(v, cam, rig, aspect) { cam.position.copy(Pw(v, rig.pos[0], rig.pos[1], rig.pos[2])); cam.up.set(0, 1, 0); cam.lookAt(Pw(v, rig.look[0], rig.look[1], rig.look[2])); cam.fov = rig.fov; cam.aspect = aspect; cam.near = .01; cam.far = 40; cam.updateProjectionMatrix(); }
  function clusterOf(st, pk) {
    var P = [], i; for (i = 0; i < 12; i++) { if (B.TR[i].k === 'G') continue; var q = B.pos(B.TR[i], st.u[i]), o = st.o ? st.o[i] : [0, 0]; P.push([q[0] + o[0], q[1] + o[1], Math.hypot(q[0] + o[0] - pk[0], q[1] + o[1] - pk[1])]); }
    P.sort(function (a, b) { return a[2] - b[2]; }); var n = Math.min(5, P.length), cx = pk[0], cy = pk[1], w = 1; for (i = 0; i < n; i++) { cx += P[i][0]; cy += P[i][1]; w++; } return [cx / w, cy / w];
  }

  // ---------- DOM ----------
  function btnCss(extra) { return 'position:fixed;z-index:2147483000;border:0;font:800 14px/1.1 system-ui,sans-serif;letter-spacing:.04em;color:#fff;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;' + extra; }
  function dom(v) {
    if (v._ovd) return v._ovd; var d = v._ovd = {};
    var css = D.createElement('style'); css.textContent = '#ov118back{position:fixed;left:0;top:0;width:100%;height:100%;z-index:60;display:none;background:rgba(4,8,20,.55);touch-action:none}' +
      '#ov118win{position:fixed;z-index:62;display:none;border:3px solid #fff;border-radius:12px;box-shadow:0 8px 40px #000c,0 0 0 2px #0b1530;touch-action:none;overflow:hidden;box-sizing:border-box}' +
      '#ov118win .lab{position:absolute;left:8px;top:6px;padding:3px 9px;border-radius:10px;background:#0b1530cc;color:#fff;font:700 12px system-ui;pointer-events:none}' +
      '#ov118win .spd{position:absolute;left:0;right:0;bottom:0;padding:6px 12px 8px;background:linear-gradient(#0000,#000c);display:flex;flex-direction:column;gap:5px;color:#fff;font:700 11px system-ui}' +
      '#ov118win .spd .row{display:flex;align-items:center;gap:10px}' +
      '#ov118win .spd input{flex:1;height:26px;accent-color:#ffd24a;touch-action:pan-x}' +
      '#ov118win .trim{flex:1;position:relative;height:28px;border-radius:14px;background:#ffffff22;touch-action:none}' +
      '#ov118win .trim .tfill{position:absolute;top:6px;height:16px;border-radius:8px;background:#ffd24acc;pointer-events:none}' +
      '#ov118win .trim .th{position:absolute;top:2px;width:24px;height:24px;margin-left:-12px;border-radius:12px;background:#fff;border:2px solid #ffd24a;box-shadow:0 1px 4px #0008;z-index:2}' +
      '#ov118stats{position:fixed;z-index:58;left:50%;top:15%;transform:translateX(-50%);display:none;min-width:260px;padding:14px 22px;border-radius:14px;background:#0b1530e6;border:2px solid #ffffff99;color:#fff;font:700 15px system-ui;text-align:center;pointer-events:none}' +
      '#ov118stats h2{margin:0 0 8px;font:900 28px system-ui;letter-spacing:.08em;color:#ffd24a}#ov118stats table{width:100%;border-collapse:collapse}#ov118stats td{padding:2px 8px}';
    D.head.appendChild(css);
    var host = D.getElementById('rot') || D.body;   // the pad page counter-rotates a wrapper (#rot): our UI must live inside it
    function mk(id, tag) { var e = D.createElement(tag || 'div'); e.id = id; host.appendChild(e); return e; }
    d.back = mk('ov118back'); d.win = mk('ov118win'); d.stats = mk('ov118stats'); d.fade = mk('ov118fade'); d.fade.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:59;background:#000;opacity:0;pointer-events:none';
    d.win.innerHTML = '<div class="lab"></div><div class="spd"><div class="row"><span>TRIM</span><div class="trim"><i class="tfill"></i><b class="th th0" data-h="0"></b><b class="th th1" data-h="1"></b></div></div><div class="row"><span>SPEED</span><input type="range" min="0.1" max="1.5" step="0.05" value="0.5"><b class="sv">0.50\u00d7</b></div></div>';
    d.lab = d.win.querySelector('.lab'); d.sl = d.win.querySelector('input'); d.sv = d.win.querySelector('.sv'); d.trim = d.win.querySelector('.trim'); d.tfill = d.win.querySelector('.tfill'); d.th0 = d.win.querySelector('.th0'); d.th1 = d.win.querySelector('.th1');
    d.skip = mk('ov118skip', 'button'); d.skip.type = 'button'; d.skip.textContent = 'SKIP REPLAY \u25B8\u25B8'; d.skip.style.cssText = btnCss('left:max(10px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));padding:12px 20px;border-radius:12px;background:#d8232f;box-shadow:0 3px 14px #000a;font-size:16px;display:none');
    d.loop = mk('ov118loop', 'button'); d.loop.type = 'button'; d.loop.style.cssText = btnCss('left:max(10px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));padding:8px 16px;border-radius:18px;background:#26385f;border:2px solid #ffffffaa;display:none');
    d.view = mk('ov118view', 'button'); d.view.type = 'button'; d.view.style.cssText = btnCss('right:max(10px,env(safe-area-inset-right));top:max(10px,env(safe-area-inset-top));padding:11px 18px;border-radius:24px;background:#1f6fd8;box-shadow:0 3px 14px #000a;display:none');
    d.share = mk('ov118share', 'button'); d.share.type = 'button'; d.share.textContent = 'SHARE'; d.share.style.cssText = btnCss('right:max(10px,env(safe-area-inset-right));top:calc(max(10px,env(safe-area-inset-top)) + 52px);padding:7px 14px;border-radius:16px;background:#3a3a4a;display:none'); d.share.setAttribute('data-hook', 'share');   // future "share to social": hidden stub, never shown or sent
    function stop(e) { e.preventDefault(); e.stopPropagation(); }
    d.skip.addEventListener('pointerdown', function (e) { stop(e); closeOvl(v, 'skip'); });
    d.loop.addEventListener('pointerdown', function (e) { stop(e); var O = v._ov; if (O) { O.loop = !O.loop; } });
    d.view.addEventListener('pointerdown', function (e) { stop(e); cycleView(v); });
    d.share.addEventListener('pointerdown', function (e) { stop(e); var O = v._ov; OVL.share(O ? { mode: O.mode, kind: O.kind, t0: O.t0, t1: O.t1 } : null); });
    d.back.addEventListener('pointerdown', function (e) { stop(e); closeOvl(v, 'tap'); });
    d.sl.addEventListener('input', function () { var O = v._ov; if (O) { O.speed = parseFloat(d.sl.value) || .5; O.slider = (O.slider || 0) + 1; } });
    ['pointerdown', 'pointerup', 'click'].forEach(function (n) { d.sl.addEventListener(n, function (e) { e.stopPropagation(); }); });
    function trimAt(e) { var O = v._ov; if (!O || !d.trim) return; var r = d.trim.getBoundingClientRect(), u = cl((e.clientX - r.left) / Math.max(1, r.width), 0, 1); return O.t0min + u * (O.t1max - O.t0min); }
    function setTrim(O, which, t) { var gap = .6; if (which === 0) O.t0 = cl(t, O.t0min, O.t1 - gap); else O.t1 = cl(t, O.t0 + gap, O.t1max); if (O.ct < O.t0) O.ct = O.t0; if (O.ct > O.t1) O.ct = O.t1; O.trimN = (O.trimN || 0) + 1; }
    var dragH = null;
    function trimDown(e) { var O = v._ov; if (!O || O.fixSpeed) return; stop(e); dragH = e.currentTarget.getAttribute('data-h') === '1' ? 1 : 0; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { } setTrim(O, dragH, trimAt(e)); }
    function trimMove(e) { var O = v._ov; if (dragH == null || !O) return; e.preventDefault(); e.stopPropagation(); setTrim(O, dragH, trimAt(e)); }
    function trimUp() { dragH = null; }
    [d.th0, d.th1].forEach(function (h) { h.addEventListener('pointerdown', trimDown); h.addEventListener('pointermove', trimMove); h.addEventListener('pointerup', trimUp); h.addEventListener('pointercancel', trimUp); });
    d.trim.addEventListener('pointerdown', function (e) { if (e.target === d.th0 || e.target === d.th1) return; var O = v._ov; if (!O || O.fixSpeed) return; stop(e); var t = trimAt(e); dragH = (Math.abs(t - O.t0) <= Math.abs(t - O.t1)) ? 0 : 1; setTrim(O, dragH, t); });
    // pan / pinch / wheel inside the window
    var ptr = {}, pd = 0;
    function cnt() { return Object.keys(ptr).length; }
    d.win.addEventListener('pointerdown', function (e) { if (e.target === d.sl) return; e.preventDefault(); e.stopPropagation(); try { d.win.setPointerCapture(e.pointerId); } catch (x) { } ptr[e.pointerId] = [e.clientX, e.clientY]; if (cnt() === 2) { var a = Object.keys(ptr).map(function (k) { return ptr[k]; }); pd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); } });
    d.win.addEventListener('pointermove', function (e) { var O = v._ov; if (!O || !ptr[e.pointerId]) return; e.preventDefault(); var pv = ptr[e.pointerId], q = [e.clientX, e.clientY]; ptr[e.pointerId] = q;
      if (cnt() >= 2) { var a = Object.keys(ptr).map(function (k) { return ptr[k]; }), dd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pd > 8 && dd > 8) zoomBy(O, dd / pd); pd = dd; }
      else { var U = v.V && v.V.unrot, a0 = U ? U(pv[0], pv[1]) : pv, a1 = U ? U(q[0], q[1]) : q; panBy(v, O, a1[0] - a0[0], a1[1] - a0[1]); } });
    function up(e) { delete ptr[e.pointerId]; pd = 0; }
    d.win.addEventListener('pointerup', up); d.win.addEventListener('pointercancel', up);
    d.win.addEventListener('wheel', function (e) { var O = v._ov; if (!O) return; e.preventDefault(); zoomBy(O, Math.exp(-e.deltaY * .0015)); }, { passive: false });
    d.win.addEventListener('dblclick', function () { var O = v._ov; if (O) { O.pan = [0, 0]; O.zoom = 1; } });
    return d;
  }
  function zoomBy(O, k) { O.zoom = cl(O.zoom * k, .5, 2.6); O.zn = (O.zn || 0) + 1; }
  function panBy(v, O, dx, dy) {   // drag moves the scene with the finger: subject moves opposite, in the camera's ground-plane frame
    var r = O.rig; if (!r || !r.pos) return; var fx = r.look[0] - r.pos[0], fy = r.look[1] - r.pos[1], fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;
    var rx = -fy, ry = fx, k = .0016 / O.zoom, mx = -dx * k, my = -dy * k * ((B.F121 && B.F121.ovpanv) || 1);   // screen-right ~ rotate forward by -90deg in (x,y); up-screen = forward
    O.pan = [cl(O.pan[0] + rx * mx + fx * my, -.6, .6), cl(O.pan[1] + ry * mx + fy * my, -1.2, 1.2)]; O.pn = (O.pn || 0) + 1;
  }
  function cycleView(v) { var O = v._ov; if (!O || O.phase === 'close' || O.phase === 'gone') return; O.kindI = (O.kindI + 1) % KINDS.length; O.kind = KINDS[O.kindI]; OVL.cycled++; O.pan = [0, 0]; O.zoom = 1; }

  // ---------- overlay state ----------
  function rectOf(v, O) {
    var W = v.cv.clientWidth, Hh = v.cv.clientHeight, rc = { left: v.cv.offsetLeft || 0, top: v.cv.offsetTop || 0 }, land = W > Hh * 1.15;
    var w = land ? W * .66 : W * .94, h = land ? Hh * .62 : Hh * .46, x = (W - w) / 2, y = land ? Hh * .17 : Hh * .15, s = Math.max(.001, O.scale), cx = x + w / 2, cy = y + h / 2;
    w *= s; h *= s; x = cx - w / 2; y = cy - h / 2; return { x: x, y: y, w: w, h: h, l: rc.left + x, t: rc.top + y, W: W, H: Hh };
  }
  function punchScrim(d, R) {   // keep the dimmer OFF the replay window so the clip stays full brightness
    if (!d || !d.back || !R) return; var x = R.l, y = R.t, w = R.w, h = R.h;
    d.back.style.clipPath = 'polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ' + x + 'px ' + y + 'px, ' + x + 'px ' + (y + h) + 'px, ' + (x + w) + 'px ' + (y + h) + 'px, ' + (x + w) + 'px ' + y + 'px, ' + x + 'px ' + y + 'px)';
    d.back.style.webkitClipPath = d.back.style.clipPath;
  }
  function paintTrim(d, O) {
    if (!d.trim || !O || O.t1max <= O.t0min) return; var span = O.t1max - O.t0min, a = (O.t0 - O.t0min) / span, b = (O.t1 - O.t0min) / span;
    d.th0.style.left = (a * 100) + '%'; d.th1.style.left = (b * 100) + '%'; d.tfill.style.left = (a * 100) + '%'; d.tfill.style.width = ((b - a) * 100) + '%';
  }
  function sideOf(F, tG) { var fr = H.frameAt(F, tG); return fr && fr.p && fr.p[0] < .5 ? -1 : 1; }
  function openOvl(v, o) {
    var d = dom(v), spd = o.speed || F8.ovspd || .5, gy = o.team ? L - GYv : GYv, dir = o.team ? 1 : -1;
    var O = v._ov = { phase: 'open', t: 0, F: o.F, t0: o.t0, t1: o.t1, ct: o.t0, team: o.team, mode: o.mode || 'goal', clips: o.clips || null, ci: 0, speed: spd, loop: F8.ovloop > 0 && (o.mode !== 'montage'), kindI: o.kindI || 0, kind: KINDS[o.kindI || 0], rig: newRig(), cam: new THREE.PerspectiveCamera(50, 1, .01, 40),
      pan: [0, 0], zoom: 1, spr: [], scale: .55, side: o.side || 1, gy: gy, dir: dir, tail: 0, fake: { ovl: 1, rate: spd, F: o.F, t: 0, wait: 0, segs: [], team: o.team, gy: gy, dir: dir }, slider: 0, passes: 0, rate: spd };
    O.kind = KINDS[O.kindI]; if (o.lockSpeed) O.fixSpeed = o.lockSpeed;
    var F0 = (o.F && o.F.length) ? o.F[0].t : o.t0, F1 = (o.F && o.F.length) ? o.F[o.F.length - 1].t : o.t1;
    O.base0 = o.t0; O.base1 = o.t1; O.t0min = Math.max(F0, o.t0 - (F8.ovpremax || 1.5)); O.t1max = Math.min(F1, o.t1 + (F8.ovpostmax || 1));
    d.back.style.display = 'block'; d.win.style.display = 'block'; d.skip.style.display = 'none'; d.loop.style.display = O.mode === 'montage' ? 'none' : 'block'; d.view.style.display = 'block'; d.share.style.display = 'none';
    d.sl.value = String(spd); if (v.resetGkReplay) v.resetGkReplay(); OVL.opened++; v._ovHold = true; return O;
  }
  function closeOvl(v, why) {
    var O = v._ov; if (!O || O.phase === 'close' || O.phase === 'gone') return false; O.phase = 'close'; O.t = 0; O.why = why; OVL.closed++; var d = dom(v); d.back.style.display = 'none'; d.skip.style.display = 'none'; d.loop.style.display = 'none'; d.view.style.display = 'none';
    if (v.resetGkReplay) v.resetGkReplay();
    if (O.mode !== 'montage') startCine(v, why); else if (v._im118) { v._im118.stage = 'done'; v._im118.doneT = 0; }
    return true;
  }
  function ovTick(v, st, dt) {
    var O = v._ov; if (!O || O.phase === 'gone') return; var d = dom(v); O.t += dt;
    if (O.phase === 'open') { var k = Math.min(1, O.t / .28), e = 1 - Math.pow(1 - k, 3); O.scale = .55 + .45 * e + Math.sin(k * Math.PI) * .03; if (k >= 1) { O.phase = 'run'; O.scale = 1; } }
    else if (O.phase === 'close') { if (O.t < .12) O.scale = 1 + .07 * sm(O.t / .12); else { var kk = (O.t - .12) / .34; O.scale = 1.07 * (1 - sm(kk)); if (kk >= 1) { O.phase = 'gone'; O.scale = 0; d.win.style.display = 'none'; v._ovHold = false; v._ovKeep = O; return; } } }
    if (O.fixSpeed) O.speed = O.fixSpeed; O.rate = O.speed; O.fake.rate = O.speed;
    if (O.phase === 'open' || O.phase === 'run') {
      O.ct += dt * O.speed; if (O.ct >= O.t1) {
        if (O.mode === 'montage') { if (O.clips && O.ci + 1 < O.clips.length) { var c = O.clips[++O.ci]; O.F = c.F; O.t0 = c.t0; O.t1 = c.t1; O.ct = c.t0; O.fake.F = c.F; O.kindI = (O.kindI + 1) % 3; O.kind = KINDS[[0, 2, 1][O.kindI % 3]]; O.rig.sp = null; O.pan = [0, 0]; if (v.resetGkReplay) v.resetGkReplay(); } else closeOvl(v, 'end'); }
        else if (O.loop) { O.tail += dt; O.ct = O.t0; if (v.resetGkReplay) v.resetGkReplay(); } else { O.ct = O.t1; O.ended = true; } }
    }
    var R = rectOf(v, O); d.win.style.left = R.l + 'px'; d.win.style.top = R.t + 'px'; d.win.style.width = R.w + 'px'; d.win.style.height = R.h + 'px'; d.win.style.opacity = O.phase === 'close' && O.t > .12 ? String(Math.max(0, 1 - (O.t - .12) / .34)) : '1';
    d.lab.textContent = (O.mode === 'montage' ? 'HIGHLIGHT ' + (O.ci + 1) + '/' + (O.clips ? O.clips.length : 1) : 'REPLAY') + ' \u00b7 ' + (LABEL[O.kind] || O.kind) + ' \u00b7 ' + O.speed.toFixed(2) + '\u00d7';
    d.view.textContent = (LABEL[O.kind] || O.kind) + ' \u25B8'; d.loop.textContent = 'LOOP ' + (O.loop ? 'ON' : 'OFF'); d.loop.style.background = O.loop ? '#2f8a4a' : '#26385f'; d.sv.textContent = O.speed.toFixed(2) + '\u00d7'; if (Math.abs(parseFloat(d.sl.value) - O.speed) > .001) d.sl.value = String(O.speed);
    d.win.querySelector('.spd').style.display = O.fixSpeed ? 'none' : 'flex'; punchScrim(d, R); paintTrim(d, O);
  }
  function ovPass(v, st, dt) {   // replay pass: history frame + replay-mode poses at the replay rate, into the scissored window
    var O = v._ov; if (!O || O.phase === 'gone' || !(O.scale > .02) || !O.F || O.F.length < 2) return; var gl = v.gl, R = rectOf(v, O), aspect = Math.max(.2, R.w / Math.max(1, R.h));
    var fr = H.frameAt(O.F, cl(O.ct, O.F[0].t, O.F[O.F.length - 1].t)); if (!fr || !fr.p) return; var show = H.showFromFr(fr, st || { sc: [0, 0] }); show.ft = H.ftAt(O.F, O.ct);
    var ctx = { pk: fr.p, cluster: clusterOf(show, fr.p), gy: O.gy, dir: O.dir, side: O.side, t: O.t, pan: O.pan, zoom: O.zoom }, sp = specFor(O.kind, ctx);
    rigStep(O.rig, O.kind, sp, Math.max(.001, dt), .7, sp.bnd); applyRig(v, O.cam, O.rig, aspect);
    var spr0 = v.spr, dt0 = v._dt, off0 = v._offMask; v.spr = O.spr; v.rep = O.fake; v._dt = Math.max(1e-4, dt); v._noPose = false; v._offMask = 0; var hs0 = v.hcSeen, hr0 = v.hcRun; v.hcSeen = O.hcs; v.hcRun = O.hcr;
    try { v.place(show); } finally { O.hcs = v.hcSeen; O.hcr = v.hcRun; v.hcSeen = hs0; v.hcRun = hr0; v.spr = spr0; v.rep = null; v._dt = dt0; v._offMask = off0; }
    /* v0.9.152: scissored replay window retired (replay is now the single full-screen camera in the SR152 block at the end of this file) */ O.passes++;
    // keep the clip for the scorebox screens
    v._tvClip = O;
  }

  // ---------- gentle overhead cinematic + intermission pans + scorebox TV cam ----------
  function startCine(v, why) {
    var tv = F8.tvcam > 0 && !v.phone && !OVL.perf.tvOff, seq = tv ? [['CINE', 5], ['TVBOX', 4.5], ['TVTOP', 3.5], ['CINE', 30]] : [['CINE', 60]];
    v._cine = { on: true, t: 0, seq: seq, rig: newRig(), side: v._ov ? v._ov.side : 1, dir: v._ov ? v._ov.dir : 1, why: why }; v._holdTill = now() + (F8.ovhold || 7) * 1000; v._ovFade = .25;
  }
  function cineKind(c) { var t = c.t, a = 0; for (var i = 0; i < c.seq.length; i++) { a += c.seq[i][1]; if (t < a) return c.seq[i][0]; } return c.seq[c.seq.length - 1][0]; }
  function cineCam(v, c, st, dt, W, Hh) {
    c.t += dt; var kind = c.kind118 || cineKind(c), pk = st.p || [.5, L / 2], ctx = { pk: pk, cluster: clusterOf(st, pk), gy: c.dir > 0 ? L - GYv : GYv, dir: c.dir, side: c.side, t: c.t, pan: [0, 0], zoom: 1 }, sp = specFor(kind, ctx);
    rigStep(c.rig, kind, sp, dt, .9, sp.bnd); var cam = v.persp; applyRig(v, cam, c.rig, W / Hh); v._tvOn = (kind === 'TVBOX' || kind === 'TVTOP') && F8.tvcam > 0 && !OVL.perf.tvOff; c.cur = kind; return cam;
  }
  var oIC = R3.prototype.interCam;

  // ---------- intermission (period end) ----------
  function imBegin(v, st) { v._im118 = { t: 0, stage: 'beat', exitT: null, clips: null }; v._holdTill = now() + 60000; dom(v).stats.style.display = 'none'; }
  function popc(m) { var n = 0; while (m) { n += m & 1; m >>>= 1; } return n; }
  function imTick(v, st, dt) {
    var M = v._im118; if (!M) return; var d = dom(v); M.t += dt; var fs = st.fs118, off = fs ? fs[1] | 0 : 0;
    if (M.stage === 'beat' && M.t >= (F8.whbeat || 1.4)) {
      M.stage = 'stats'; var sc = st.sc || [0, 0], sg = st.sg7 || [0, 0], per = Math.max(1, (st.per || 2) - 1), ps = ['1ST', '2ND', '3RD', '4TH', '5TH'][per - 1] || per + 'TH';
      d.stats.innerHTML = '<h2>PERIOD OVER</h2><div style="opacity:.8;margin-bottom:6px">' + ps + ' PERIOD</div><table><tr><td></td><td style="color:#ff5a6e">RED</td><td style="color:#3aa8ff">BLUE</td></tr><tr><td>GOALS</td><td>' + sc[0] + '</td><td>' + sc[1] + '</td></tr><tr><td>SHOTS ON GOAL</td><td>' + sg[0] + '</td><td>' + sg[1] + '</td></tr></table>'; d.stats.style.display = 'block'; }
    if (M.stage === 'stats') { if (off && M.exitT == null) M.exitT = M.t; if (popc(off) >= 8 || (M.exitT != null && M.t - M.exitT > 7) || M.t > (F8.whbeat || 1.4) + (F8.igather || 3.2) + 12) { M.stage = 'montage'; M.mT = 0; d.stats.style.display = 'none'; startPans(v); startMontage(v, st); } }
    else if (M.stage === 'montage') { M.mT += dt; if ((!v._ov || v._ov.phase === 'gone') && M.mT > 1.5 && M.clipsStarted) { M.stage = 'done'; M.doneT = 0; } else if (!M.clipsStarted && M.mT > 4) { M.stage = 'done'; M.doneT = 0; } }
    else if (M.stage === 'done') { M.doneT = (M.doneT || 0) + dt; if (M.doneT > .4) { v._holdTill = 0; M.stage = 'end'; } }
    if (M.t > 45 && M.stage !== 'end') { v._holdTill = 0; M.stage = 'end'; d.stats.style.display = 'none'; }
  }
  function startPans(v) { v._cine = { on: true, t: 0, seq: [['TABLEPAN', 90]], rig: newRig(), side: 1, dir: 1, why: 'intermission' }; v._ovFade = .2; }
  function startMontage(v, st) {
    var HLc = (v.hl || []).slice().sort(function (a, b) { return b.s - a.s; }).slice(0, F8.imont || 3).sort(function (a, b) { return a.t - b.t; }), clips = [];
    HLc.forEach(function (c) { if (!c.F || c.F.length < 4) return; var te = Math.max(c.F[0].t + .5, Math.min(c.F[c.F.length - 1].t - .5, c.t || c.F[0].t + 1)); clips.push({ F: c.F, t0: te - .5, t1: te + .5, team: c.team }); });
    if (!clips.length) return; var c0 = clips[0]; v._im118.clipsStarted = true;
    openOvl(v, { F: c0.F, t0: c0.t0, t1: c0.t1, team: c0.team, mode: 'montage', clips: clips, speed: .25, lockSpeed: .25, kindI: 0, side: 1 });
  }

  // ---------- goal ----------
  function goalBegin(v, team) { var nl = v.nets && v.nets[team] && v.nets[team].userData.light; if (nl) { nl.t = 4.5; nl.rep = true; } v._ovPend = { team: team, due: v.clock + (F8.whbeat || 1.4) }; v._holdTill = now() + ((F8.whbeat || 1.4) + 3) * 1000; }
  function goalOpen(v, st, team) {
    var F = (v.hist || []).slice(); if (F.length < 4) { startCine(v, 'nohist'); return; } var tG = GH.tGoalOf(F, team), last = F[F.length - 1].t, len = F8.ovlen || 3, t0 = Math.max(F[0].t, tG - len * .7 - (F8.ovpre || 0)), t1 = Math.min(last, tG + len * .3 + .2 + (F8.ovpost || 0)); var AN = B.replayAnchor125 ? B.replayAnchor125(F, team, tG) : null; if (AN) { t0 = AN.t0; t1 = AN.t1; tG = AN.tDrop; }   // v0.9.125 anchored goal replay
    if (t1 - t0 < .8) { startCine(v, 'short'); return; } openOvl(v, { F: F, t0: t0, t1: t1, team: team, mode: 'goal', speed: F8.ovspd, kindI: 0, side: sideOf(F, tG) });
  }

  // ---------- poses: gear dip (puck-down frame) + jump catch ----------
  function fx118(v, st, dt) {
    if (!st) return; var mode = v.rep ? 'rep' : 'live', X = v._fxm = v._fxm || {}; if (X.mode !== mode) { X.mode = mode; X.gp = st.gp ? st.gp[1] : null; X.jc = st.jc ? st.jc[1] : null; }
    var gp = st.gp, jc = st.jc, rr = v.rr ? v.rr() : 1, fr = 1 / 30, i;
    if (gp && gp[1] !== X.gp) { X.gp = gp[1]; (v._dip = v._dip || {})[gp[0]] = { n: Math.max(1, gp[3] | 0) }; v._dipN = (v._dipN || 0) + 1; }
    if (jc && jc[1] !== X.jc) { X.jc = jc[1]; (v._jmp = v._jmp || {})[jc[0]] = { t: 0, hang: (jc[3] || 4) * fr, caught: jc[2] | 0, lift: 0 }; v._jmpN = (v._jmpN || 0) + 1; }
    for (i in v._dip) { var D0 = v._dip[i]; if (--D0.n >= 0) { v.applyPose(+i, 'HP_puckDown', 1); v._dipPoses = (v._dipPoses || 0) + 1; } else delete v._dip[i]; }
    for (i in v._jmp) { var J = v._jmp[i]; J.t += dt * rr; var up = fr, hg = up + J.hang, land = hg + fr, tail = J.caught ? land + 2 * fr : land;
      if (J.t < land) { v.applyPose(+i, 'HP_reachHigh', 1); J.lift = J.t < up ? .04 * sm(J.t / up) : J.t < hg ? .04 : 0; v._jmpFrames = (v._jmpFrames || 0) + 1; }
      else if (J.t < tail) { v.applyPose(+i, J.caught ? 'HP_puckDown' : 'HP_reachHigh', J.t < land + fr ? 1 : .5); J.lift = 0; }
      else delete v._jmp[i]; }
  }

  // ---------- install (after the 0.9.117 boot hooks so this layer is outermost) ----------
  function install() {
    if (R3.prototype._ovl118i) return true; if (!R3.prototype._gs110 || !R3.prototype.startGoalSeq || !R3.prototype.interCam) return false; R3.prototype._ovl118i = 1;
    var oSGS = R3.prototype.startGoalSeq; R3.prototype.startGoalSeq = function (team) { if (B.SR152 && B.SR152.on) return B.SR152.begin(this, team); /* v0.9.152: single-camera slow-mo replay */ if (!(F8.ovl > 0)) return oSGS.apply(this, arguments); goalBegin(this, team); };
    var oIM = R3.prototype.imStart; R3.prototype.imStart = function (st) { if (!(F8.ovl > 0) || !(F8.fsfree > 0) || (st && st.ov >= 0)) return oIM.apply(this, arguments); this.rep = null; this.wrOn = false; this.wrQ = []; imBegin(this, st); };
    R3.prototype.interCam = function (cam, st, dt, W, Hh) { var c = this._cine; if (c && c.on && st && !(st.ov >= 0) && F8.ovl > 0) return cineCam(this, c, st, dt, W, Hh); return oIC.apply(this, arguments); };
    var oSP = R3.prototype.skPose; R3.prototype.skPose = function () { if (this._noPose) return; return oSP.apply(this, arguments); };
    var oFP = R3.prototype.fightPlace; R3.prototype.fightPlace = function () { if (this._noPose) return; return oFP.apply(this, arguments); };
    var oHC = R3.prototype.hcatch; R3.prototype.hcatch = function (st, dt) { var r = oHC.apply(this, arguments); try { fx118(this, st, dt); } catch (e) { if (!this._fxE) { this._fxE = 1; try { console.error('[v0.9.122 fx]', e); } catch (e2) { } } } return r; };
    var oPl = R3.prototype.place; R3.prototype.place = function (st) { var r = oPl.apply(this, arguments); try { var J = this._jmp, m = this._offMask | 0, i; if (J && !this._noPose) for (i in J) { var p = this.pl[+i]; if (p && J[i].lift) p.position.y += J[i].lift; } if (this.pl) for (i = 0; i < 12; i++) if (this.pl[i]) this.pl[i].visible = !(m & (1 << i)); } catch (e) { } return r; };
    var oDC = R3.prototype.domeCam; if (oDC) R3.prototype.domeCam = function () { var r = oDC.apply(this, arguments); if (this._tvOn && this.board) this.board.g.visible = true; return r; };
    var oEnd = R3.prototype.endRep;
    var oHold = B.REPHOLD; B.REPHOLD = function () { var r = B._r3; if (r && ((r._ov && r._ov.phase !== 'gone') || (r._holdTill && r._holdTill > now()) || r._ovPend)) return true; return oHold ? oHold() : false; };
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var v = this, t0 = now(); B._r3 = v;
      if (!(F8.ovl > 0) || !st) return oRen.apply(this, arguments);
      var d = dom(v), pg = !!st.pg;
      // frame-time EMA (real intervals) for the auto-disable guard
      if (v._lastRT) { var ft = t0 - v._lastRT; if (ft < 500) OVL.perf.ema += (ft - OVL.perf.ema) * .06; } v._lastRT = t0;
      // pending goal: wait out the whistle beat, then open the window
      if (v._ovPend && v.clock >= v._ovPend.due) { var tg = v._ovPend.team; v._ovPend = null; try { goalOpen(v, st, tg); } catch (e) { if (!OVL.err) { OVL.err = String(e); try { console.error('[v0.9.122 goal]', e); } catch (e2) { } } } }
      if (v._im118) { try { imTick(v, st, dt); } catch (e) { if (!OVL.err) { OVL.err = String(e); try { console.error('[v0.9.122 im]', e); } catch (e2) { } } } }
      ovTick(v, st, dt);
      var O = v._ov, active = !!(O && O.phase !== 'gone'), c = v._cine;
      if (c && c.on && !pg) { c.on = false; v._tvOn = false; v._cine = null; v._ovFade = .3; if (v._im118 && v._im118.stage !== 'end') { v._im118 = null; d.stats.style.display = 'none'; } }
      else if (!pg && v._ovPend) { v._ovPend = null; }
      if (!pg && v._im118) { v._im118 = null; d.stats.style.display = 'none'; v._holdTill = 0; }
      if (!pg && active) { O.phase = 'close'; O.t = .12; O.why = 'live'; OVL.closed++; d.skip.style.display = d.loop.style.display = d.view.style.display = 'none'; if (v.resetGkReplay) v.resetGkReplay(); if (v._im118) { v._im118.stage = 'end'; } }
      v._offMask = st.fs118 ? st.fs118[1] | 0 : 0;
      // TV screen replay frame due?
      var tvOn = !!(v._tvOn && v.board && v._tvClip && !OVL.perf.tvOff), tvDue = false;
      if (tvOn) { v._tvAcc = (v._tvAcc || 0) + dt; if (v._tvAcc >= 1 / Math.max(5, F8.tvfps)) { tvDue = true; } }
      v._noPose = active || tvDue || (tvOn && v._tvLast);
      var r = oRen.apply(this, arguments); v._noPose = false;
      if (active) { try { ovPass(v, st, dt); } catch (e) { if (!OVL.err) { OVL.err = String(e); try { console.error('[v0.9.122 pass]', e); } catch (e2) { } } v.rep = null; } }
      if (tvDue) { try { tvPass(v, st, v._tvAcc); } catch (e) { if (!OVL.err) { OVL.err = String(e); try { console.error('[v0.9.122 tv]', e); } catch (e2) { } } v.rep = null; } v._tvAcc = 0; v._tvLast = true; }
      if (v._tvOn) tvFaces(v, st, dt); else v._tvLast = false;
      // soft fade when the camera system hands back to the normal view
      if (v._ovFade > 0) { v._ovFade = Math.max(0, v._ovFade - dt); d.fade.style.opacity = String(Math.min(.55, v._ovFade * 2.2)); } else if (d.fade.style.opacity !== '0') d.fade.style.opacity = '0';
      d.back.style.display = active && O.phase !== 'close' ? 'block' : 'none';
      var hid = active && O.phase !== 'gone'; if (hid !== !!v._pbHid) { v._pbHid = hid; ['ztppb', 'ztpChip', 'fbBtn'].forEach(function (id) { var pb = D.getElementById(id); if (pb) pb.style.visibility = hid ? 'hidden' : ''; }); }   // hide Feedback / playbar so they don't cover LOOP or eat tap-out; restore when the window closes
      // perf guard: sustained bad frame time turns the heavy scorebox screens off
      perfGuard(v, dt);
      OVL.perf.last = now() - t0; return r;
    };
    return true;
  }
  function perfGuard(v, dt) {   // sustained bad frame time turns the heavy scorebox screens off
    if (v._tvOn && OVL.perf.ema > (F8.tvbad || 32)) { v._tvBad = (v._tvBad || 0) + dt; if (v._tvBad > 2.5) { OVL.perf.tvOff = true; OVL.perf.reason = 'frame time ' + OVL.perf.ema.toFixed(1) + ' ms'; v._tvOn = false; if (v._cine) { v._cine.seq = [['CINE', 60]]; v._cine.rig.kind = null; } } } else v._tvBad = 0;
  }
  OVL.perfGuard = function (dt) { perfGuard(B._r3, dt); };
  // ---------- scorebox screens (render-to-texture, low res, ~tvfps) ----------
  function tvPass(v, st, acc) { if (v && v.phone) return; /* v0.9.150: skip extra full-scene RTT pass on phones */
    var O = v._tvClip; if (!O || !O.F || O.F.length < 2) return; var res = Math.max(128, Math.min(512, F8.tvres | 0 || 320)), gl = v.gl;
    if (!v._tvRT || v._tvRT.width !== res) { if (v._tvRT) v._tvRT.dispose(); v._tvRT = new THREE.WebGLRenderTarget(res, Math.round(res * .5625), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }); v._tvCam = new THREE.PerspectiveCamera(48, 16 / 9, .01, 40); v._tvRig = newRig(); v._tvSpr = []; v._tvT = O.t0; }
    var rate = O.rate || .5; v._tvT += acc * rate; if (v._tvT > O.t1) v._tvT = O.t0;
    var fr = H.frameAt(O.F, cl(v._tvT, O.F[0].t, O.F[O.F.length - 1].t)); if (!fr || !fr.p) return; var show = H.showFromFr(fr, st); var ctx = { pk: fr.p, cluster: clusterOf(show, fr.p), gy: O.gy, dir: O.dir, side: O.side, t: v._tvT, pan: [0, 0], zoom: 1 }, sp = specFor('OVERHEAD', ctx);
    rigStep(v._tvRig, 'OVERHEAD', sp, Math.max(.001, acc), .5, sp.bnd); applyRig(v, v._tvCam, v._tvRig, 16 / 9);
    var spr0 = v.spr, dt0 = v._dt, off0 = v._offMask, fake = O.fake; v.spr = v._tvSpr; v.rep = fake; v._dt = Math.max(1e-4, acc); v._noPose = false; v._offMask = 0; var rate0 = fake.rate; fake.rate = rate; var hs0 = v.hcSeen, hr0 = v.hcRun; v.hcSeen = v._tvHcs; v.hcRun = v._tvHcr;
    var _tvDraw = function () {
      try { v.place(show); } finally { v._tvHcs = v.hcSeen; v._tvHcr = v.hcRun; v.hcSeen = hs0; v.hcRun = hr0; v.spr = spr0; v.rep = null; v._dt = dt0; v._offMask = off0; fake.rate = rate0; }
      gl.setRenderTarget(v._tvRT); gl.clear(true, true, true); gl.render(v.scene, v._tvCam); gl.setRenderTarget(null); OVL.tvFrames = (OVL.tvFrames || 0) + 1;
    };
    if (v.withRepGear) v.withRepGear(fr, _tvDraw); else _tvDraw();
  }
  function tvFaces(v, st, dt) {
    var b = v.board; if (!b || !b.faces) return; v._tvTime = (v._tvTime || 0) + dt; var T = v._tvTime, have = !!(v._tvRT && v._tvClip && !OVL.perf.tvOff), rtt = have ? v._tvRT.texture : null; try { v.drawBoard(st); } catch (e) { }
    b.faces.forEach(function (m, k) { var ph = ((T * .35 + k * .27) % 1), show = have && ph > .15 && ph < .75, gl = Math.abs(ph - .15) < .035 || Math.abs(ph - .75) < .035; if (gl && Math.random() < .5) show = !show; var tex = show ? rtt : b.tx; if (m.map !== tex) { m.map = tex; m.needsUpdate = true; } m.color.setScalar(show && gl ? 1.25 : .92 + .08 * Math.sin(T * 9 + k)); });
    OVL.tvShown = b.faces.map(function (m) { return m.map === rtt && !!rtt ? 'replay' : 'stats'; });
  }
  B.OVL.open = function (o) { var v = B._r3; return v ? openOvl(v, o) : null; };
  B.OVL.close = function (why) { var v = B._r3; return v ? closeOvl(v, why || 'api') : false; };
  B.OVL.cycle = function () { var v = B._r3; if (v) cycleView(v); };
  B.OVL.trim = function (t0, t1) { var v = B._r3, O = v && v._ov; if (!O) return null; if (t0 != null) O.t0 = cl(t0, O.t0min, O.t1 - .6); if (t1 != null) O.t1 = cl(t1, O.t0 + .6, O.t1max); if (O.ct < O.t0) O.ct = O.t0; if (O.ct > O.t1) O.ct = O.t1; O.trimN = (O.trimN || 0) + 1; return { t0: O.t0, t1: O.t1, t0min: O.t0min, t1max: O.t1max, base0: O.base0, base1: O.base1 }; };
  B.OVL.state = function () { var v = B._r3, O = v && v._ov; return O ? { phase: O.phase, kind: O.kind, speed: O.speed, loop: O.loop, ct: O.ct, t0: O.t0, t1: O.t1, t0min: O.t0min, t1max: O.t1max, base0: O.base0, base1: O.base1, trimN: O.trimN || 0, zoom: O.zoom, pan: O.pan.slice(), passes: O.passes, scale: O.scale, mode: O.mode } : null; };
  B.OVL.specFor = specFor; B.OVL.rigStep = rigStep; B.OVL.newRig = newRig;
  if (!install()) { var tries = 0, iv = setInterval(function () { if (install() || ++tries > 60) clearInterval(iv); }, 250); }
})(window);


/* ---- bh130_v09141.js ---- */
/* v0.9.130 view layer:
   11 glove snap clip triggered by the sim glove catch (st.g130) and by high catches (st.hc)  [correction b visual]
   12/c full-screen goal replay: full screen, min ?repmin 1.5 s, pan + pinch only, Skip replay = vote, trim/speed at bottom,
        game score shown, trim range widened so the clip sits in the middle, no LOOP / VIEW / share, no tap-to-close.
   c  end-game highlight deck: ?endcards 3 (up to 6) best moments from the whistle-card moment tracking, at game end.
   13 puck: scale ?puckk .85; soft feathered gold glow on the phone (?pglow .55); TV minimal (?pglowtv 0); hard shots catch fire (?firev).
   14 TV: score + stats strip along the top, join QR top-right.
   Goalie clips: B.GKCLIPS registry: B.GKCLIPS.add({ name, label, test(sim, team), play(view, team) }) + practice button per clip.
   Cost: full-screen replay = one extra render of the scene per frame only while it shows (same as before, bigger scissor). Puck glow = 1 sprite.
   Fire = max 24 pooled particles. Stats strip repaint <= 4x/s. */
(function (root) {
  var R3 = root.Bubble3D, B = root.Bubble, D = document, T = root.THREE; if (!B) return;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F130 = B.F130 || {};
  var DEF = { glovsnap: 1, repfull: 0, repmin: 1.5, reptrimx: .6, repvote: 1, puckk: .85, pglow: .55, pglowtv: 0, firev: 2.6, fire: 1, tvtop: 1, endcards: 3, enddeck: 1, endcardlen: 2.2 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]); var LG = F.log130 = F.log130 || {};
  function now() { return (root.performance && performance.now()) || Date.now(); }
  var isPad = /pad/.test(location.pathname) || !!root.BHP, isTV = /index/.test(location.pathname) && !isPad;

  // ---------- goalie clip registry (easy to add clips + triggers) ----------
  var REG = B.GKCLIPS = B.GKCLIPS || { list: [], add: function (c) { if (c && c.name) { this.list = this.list.filter(function (x) { return x.name !== c.name; }); this.list.push(c); } return c; } };

  function install() {
    if (!R3 || !R3.prototype.render) return false; if (R3.prototype._bh130) return true; R3.prototype._bh130 = 1;

    // ---------- 11 / b: snap glove clip on catches ----------
    var oR0 = R3.prototype.render;
    // snap request: use BH994 / snap API if it accepts snapReq
    function snapReq(team, side) { try { var A = root.BH994; if (!A) return false; if (A.snapPlay) { A.snapPlay(team, 1, side === 2 ? 'R' : 'L'); return true; } A.snapReq = { t: team, side: side === 2 ? 'R' : 'L', caught: 1, at: now() }; return true; } catch (e) { return false; } }

    // v0.9.152: removed the gl.setViewport/setScissor/render monkey-patch that widened the replay window (source of the shifted / broken viewport).

    // ---------- 13 puck ----------
    var glowTex = null;
    function softTex() { if (glowTex || !T) return glowTex; var c = D.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,215,110,.95)'); gr.addColorStop(.35, 'rgba(255,190,70,.45)'); gr.addColorStop(1, 'rgba(255,170,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowTex = new T.CanvasTexture(c); return glowTex; }
    var FIRE = null;
    function fireSys(v) { if (FIRE || !T) return FIRE; var N = 24, geo = new T.BufferGeometry(), pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
      geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
      var pts = new T.Points(geo, new T.PointsMaterial({ size: .022, vertexColors: true, map: softTex(), transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true })); pts.frustumCulled = false; pts.renderOrder = 9;
      if (v.puck && v.puck.parent) v.puck.parent.add(pts); FIRE = { pts: pts, pos: pos, col: col, P: [], N: N, last: null }; return FIRE; }
    function fireTick(v, st, dt) { var S = fireSys(v); if (!S || !st || !st.p) return; var sp = st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 0, hot = F.fire > 0 && st.c < 0 && sp >= F.firev;
      if (hot && Math.random() < .8) { var q = S.P.length < S.N ? {} : S.P.shift(); q.x = st.p[1]; q.y = (st.z || 0) + .006; q.z = st.p[0]; q.vx = (Math.random() - .5) * .08 - (st.pv[1] || 0) * .05; q.vz = (Math.random() - .5) * .08 - (st.pv[0] || 0) * .05; q.vy = .05 + Math.random() * .06; q.l = q.L = .28 + Math.random() * .18; S.P.push(q); }
      for (var i = S.P.length - 1; i >= 0; i--) { var p = S.P[i]; p.l -= dt; if (p.l <= 0) { S.P.splice(i, 1); continue; } p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; }
      for (var j = 0; j < S.N; j++) { var a = S.P[j], f = a ? a.l / a.L : 0; S.pos[j * 3] = a ? a.x : 0; S.pos[j * 3 + 1] = a ? a.y : -9; S.pos[j * 3 + 2] = a ? a.z : 0; S.col[j * 3] = f; S.col[j * 3 + 1] = f * f * .55; S.col[j * 3 + 2] = f * f * f * .1; }
      S.pts.geometry.attributes.position.needsUpdate = true; S.pts.geometry.attributes.color.needsUpdate = true; S.pts.visible = S.P.length > 0; if (hot) LG.fire = (LG.fire || 0) + 1; }

    R3.prototype.render = function (st, dt, opt) {
      var r = oR0.apply(this, arguments);
      try {
        var pk = this.puck;
        if (pk) { if (pk.scale.x !== F.puckk) pk.scale.set(F.puckk, 1, F.puckk);
          var ga = isTV ? F.pglowtv : F.pglow, g = pk.userData.g130;
          if (ga > 0 && T && !g) { g = pk.userData.g130 = new T.Sprite(new T.SpriteMaterial({ map: softTex(), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); g.scale.set(.075, .075, 1); g.position.y = .004; g.renderOrder = 8; pk.add(g); }
          if (g) { var replaying = !!(this.rep || this._ov || this._gsRun); g.material.opacity = replaying ? 0 : ga; g.visible = !replaying && ga > 0; } }
        fireTick(this, st, dt);
        // glove snap on catches
        if (F.glovsnap > 0 && st) { var gg = st.g130 || null, hc = st.hc || null;
          if (gg && this._g130s !== gg[0]) { this._g130s = gg[0]; if (snapReq(gg[1], gg[2])) LG.snapReq = (LG.snapReq || 0) + 1; }
          if (hc && this._h130s !== hc[1]) { this._h130s = hc[1]; var tm = B.TR[hc[0]] ? B.TR[hc[0]].t : 0; if (snapReq(tm, 1)) LG.snapReqHc = (LG.snapReqHc || 0) + 1; } }
        replayTick(this, st, dt); deckTick(this, st, dt); if (isTV) tvTick(this, st);
        for (var ci = 0; ci < REG.list.length; ci++) { var C = REG.list[ci]; if (C.tick) try { C.tick(this, st, dt); } catch (e) { } }
      } catch (e) { if (!LG.err) LG.err = String(e); }
      return r;
    };
    return true;
  }

  // ---------- 12 / c: full-screen replay ----------
  var RP = { el: null, votes: {}, serial: 0, start: 0, cur: null };
  function isMulti() { try { var h = root.BHP && root.BHP.host; if (h && h.players) { var p = h.players, n = Array.isArray(p) ? p.length : Object.keys(p).length; return n >= 2; } } catch (e) { } return false; }
  function repDom() {
    if (RP.el) return RP.el; var css = D.createElement('style');
    css.textContent = '#ov118win.r130{left:0!important;top:0!important;width:100%!important;height:100%!important;border:0!important;border-radius:0!important;box-shadow:none!important}' +
      '#ov118win.r130 .spd{padding:10px 18px calc(env(safe-area-inset-bottom,0px) + 12px)!important;background:linear-gradient(#0000,#000a 60%)!important}' +
      '#ov118back.r130{display:none!important}#rp130bar{position:fixed;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:2147483001;display:none;justify-content:center;align-items:center;gap:12px;pointer-events:none;font:800 14px system-ui;color:#fff}' +
      '#rp130bar .sc{padding:6px 14px;border-radius:14px;background:#0b1530cc;letter-spacing:.06em}#rp130bar button{pointer-events:auto;border:0;padding:9px 16px;border-radius:14px;background:#d8232f;color:#fff;font:800 14px system-ui}' +
      '#rp130bar .lab{padding:6px 10px;border-radius:12px;background:#0b1530aa;font-size:12px;letter-spacing:.12em}';
    D.head.appendChild(css); var bar = D.createElement('div'); bar.id = 'rp130bar'; bar.innerHTML = '<span class="lab">REPLAY</span><span class="sc"></span><button type="button">SKIP REPLAY</button>';
    D.body.appendChild(bar); ['pointerdown', 'touchstart'].forEach(function (n) { bar.addEventListener(n, function (e) { e.stopPropagation(); }); });
    bar.querySelector('button').addEventListener('click', function (e) { e.stopPropagation(); vote('me'); });
    RP.el = bar; return bar;
  }
  function close() { var v = B._r3; if (!v || !v._ov) return; var d = D.getElementById('ov118skip'); if (d) { d.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); } }
  function vote(who) { var v = B._r3, O = v && v._ov; if (!O) return; if (now() - RP.start < F.repmin * 1000) { LG.skipEarly = (LG.skipEarly || 0) + 1; }
    RP.votes[who] = 1; var need = isMulti() && F.repvote > 0 ? 2 : 1, got = Object.keys(RP.votes).length; LG.votes = got;
    var btn = RP.el && RP.el.querySelector('button');
    if (got >= need) { RP.force = 1; close(); }
    else if (btn) btn.textContent = 'SKIP VOTED ' + got + '/' + need; }
  B.replay130 = { vote: vote, state: RP };
  function replayTick(v, st, dt) {
    if (!(F.repfull > 0)) return; var O = v._ov, bar = repDom(), win = D.getElementById('ov118win'), back = D.getElementById('ov118back');
    var on = !!(O && O.phase !== 'gone' && O.mode !== 'montage');
    if (win) win.classList.toggle('r130', on); if (back) back.classList.toggle('r130', on);
    if (on) {
      if (RP.cur !== O) { RP.cur = O; RP.start = now(); RP.votes = {}; RP.force = 0; bar.querySelector('button').textContent = 'SKIP REPLAY';
        // trim range: widen symmetrically so the playing portion sits in the middle
        var mid = (O.t0 + O.t1) / 2, half = (O.t1 - O.t0) / 2 + (F.reptrimx || 0), F0 = O.F && O.F.length ? O.F[0].t : O.t0, F1 = O.F && O.F.length ? O.F[O.F.length - 1].t : O.t1;
        var h2 = Math.max(.3, Math.min(half, mid - F0, F1 - mid)); O.t0min = Math.min(O.t0, mid - h2); O.t1max = Math.max(O.t1, mid + h2); LG.repOpen = (LG.repOpen || 0) + 1; }
      ['ov118skip', 'ov118loop', 'ov118view', 'ov118share', 'invite'].forEach(function (id) { var e = D.getElementById(id); if (e && e.style.display !== 'none') e.style.display = 'none'; });
      bar.style.display = 'flex'; var sc = st && st.sc ? st.sc : [0, 0]; bar.querySelector('.sc').innerHTML = '<b style="color:#ff5a6e">RED ' + sc[0] + '</b> &nbsp;:&nbsp; <b style="color:#3aa8ff">' + sc[1] + ' BLUE</b>';
      // min time on screen: hold the replay open
      if (now() - RP.start < F.repmin * 1000 && O.phase === 'close' && !RP.force) { O.phase = 'run'; O.t = 0; O.scale = 1; if (O._ct0 == null) O._ct0 = 1;  win && (win.style.display = 'block'); LG.repHeld = (LG.repHeld || 0) + 1; }
      if (O.phase === 'run' && O.ended && now() - RP.start < F.repmin * 1000) { O.ended = false; O.ct = O.t0; }
    } else { if (bar.style.display !== 'none') bar.style.display = 'none'; RP.cur = null; var iv = D.getElementById('invite'); if (iv && iv._h130) { iv.style.visibility = ''; iv._h130 = 0; } }
    if (on) { var iv2 = D.getElementById('invite'); if (iv2) { iv2.style.visibility = 'hidden'; iv2._h130 = 1; } }
    // montage (end deck / intermission) keeps its window but no save/loop buttons
    if (O && O.mode === 'montage' && O.phase !== 'gone') ['ov118loop', 'ov118share'].forEach(function (id) { var e = D.getElementById(id); if (e) e.style.display = 'none'; });
  }
  // no tap-to-close on the backdrop (only pan / pinch / Skip vote)
  D.addEventListener('pointerdown', function (e) { var v = B._r3, O = v && v._ov; if (!(F.repfull > 0) || !O || O.phase === 'gone') return; if (e.target && e.target.id === 'ov118back') { e.stopPropagation(); e.preventDefault(); } }, true);

  // ---------- c: end-game highlight deck ----------
  var DK = { on: 0, i: 0, t: 0, list: null, el: null };
  function moments() { var L = []; try { var X = B.moments130 || null; if (X) L = X; } catch (e) { } return L; }
  function deckDom() { if (DK.el) return DK.el; var d = D.createElement('div'); d.id = 'deck130'; d.style.cssText = 'position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 14px);z-index:59;display:none;justify-content:center;gap:8px;pointer-events:none;font:800 12px system-ui;color:#fff'; D.body.appendChild(d); DK.el = d; return d; }
  B.deck130 = DK;
  function deckTick(v, st, dt) {
    if (!(F.enddeck > 0) || !st) return; var over = st.ov >= 0, d = deckDom();
    if (over && !DK.seen) { DK.seen = 1; var L = moments().slice().sort(function (a, b) { return b.s - a.s; }).slice(0, Math.max(1, Math.min(6, Math.round(F.endcards))));
      if (!L.length && v.hl) L = v.hl.slice().sort(function (a, b) { return b.s - a.s; }).slice(0, Math.max(1, Math.min(6, F.endcards)));
      DK.list = L.sort(function (a, b) { return a.t - b.t; }); DK.i = 0; DK.on = DK.list.length ? 1 : 0; DK.wait = 2.5; LG.deck = DK.list.length; }
    if (!over) { if (DK.seen) { DK.seen = 0; DK.on = 0; d.style.display = 'none'; } return; }
    if (!DK.on) return;
    if (DK.wait > 0) { DK.wait -= dt; return; }
    var O = v._ov; if (O && O.phase !== 'gone') return;
    if (DK.i >= DK.list.length) { DK.on = 0; d.style.display = 'none'; return; }
    var m = DK.list[DK.i], MF = m.F; if (!MF || MF.length < 4 || !B.OVL || !B.OVL.open) { DK.i++; return; }
    var te = Math.max(MF[0].t + .8, Math.min(MF[MF.length - 1].t - .3, m.t));
    B.OVL.open({ F: MF, t0: te - 1.2, t1: te + .4, team: m.team || 0, mode: 'montage', clips: [{ F: MF, t0: te - 1.2, t1: te + .4, team: m.team || 0 }], speed: .5, lockSpeed: .5, kindI: DK.i % 3, side: 1 });
    d.style.display = 'flex'; d.innerHTML = DK.list.map(function (x, j) { return '<span style="padding:6px 10px;border-radius:10px;background:' + (j === DK.i ? '#ffd24a' : '#0b1530cc') + ';color:' + (j === DK.i ? '#111' : '#fff') + '">' + (x.lab || x.k || 'HIGHLIGHT').toUpperCase() + '</span>'; }).join('');
    DK.i++; LG.deckShown = (LG.deckShown || 0) + 1;
  }

  // ---------- 14 TV ----------
  var TVS = { t: 0 };
  function tvTick(v, st) {
    if (!(F.tvtop > 0) || !st) return; var j = D.getElementById('join'); if (j) { j.style.right = '1.5vw'; j.style.top = '1.5vh'; j.style.left = 'auto'; }
    var box = D.getElementById('tv130'); if (!box) { box = D.createElement('div'); box.id = 'tv130'; box.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(1.6vh + 5.5vh);z-index:5;display:flex;gap:1.2vw;font:700 1.7vh system-ui;color:#fff;pointer-events:none'; D.body.appendChild(box); }
    var n = now(); if (n - TVS.t < 250) return; TVS.t = n; var s = st.stat || {}, ps = st.poss || null;
    var z = st.zs || {}, sh = z.shot || [0, 0], sg = z.sog || [0, 0], sv = z.save || [0, 0];
    var rows = [['SHOTS', sh[0], sh[1]], ['ON GOAL', sg[0], sg[1]], ['SAVES', sv[0], sv[1]]];
    box.innerHTML = rows.map(function (r) { return '<span style="padding:.3vh .8vw;border-radius:1vh;background:#050814aa"><span style="color:#ff5a6e">' + (r[1] || 0) + '</span> ' + r[0] + ' <span style="color:#3aa8ff">' + (r[2] || 0) + '</span></span>'; }).join('');
  }

  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
})(window);


/* ---- bh131_v09141.js ---- */
/* v0.9.131:
   1 glove debug counter: counts sim glove catches (st.g130 serial) and all 'glove' events; window.__BH131.glove().
   2 goalie clip registry: starfish, pad-down L/R and snap glove registered in B.GKCLIPS (practice buttons come from the registry).
   3 skip-replay votes over the table connection: a phone sends {t:'rskip131'}; the table (host pad or TV) records the voter in sim.skv131 and
     every device reads it back from the snapshot stream (st.skv131). Skip when all connected phones have voted (CPU agrees in solo).
   4 end-game deck debug. */
(function (root) {
  var B = root.Bubble, D = document; if (!B) return;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F131 = B.F131 || {}; if (F.skipnet == null) F.skipnet = qn('skipnet', 1);
  var LG = F.log = F.log || {}; var X = root.__BH131 = { log: LG };
  // ---------- sim side: vote relay ----------
  var S = B.Sim && B.Sim.prototype;
  if (S && !S._v131) { S._v131 = 1;
    var oIn = S.input;
    S.input = function (team, m, hand) {
      if (m && m.t === 'rskip131') { var V = this.skv131 || (this.skv131 = [0, {}]); if (m.s !== V[0]) { V[0] = m.s; V[1] = {}; } V[1]['h' + (hand == null ? team : hand)] = 1; LG.votesIn = (LG.votesIn || 0) + 1; return; }
      return oIn.apply(this, arguments); };
    var oSnap = S.snap;
    S.snap = function () { var o = oSnap.apply(this, arguments); if (this.skv131) o.skv131 = [this.skv131[0], Object.keys(this.skv131[1]).length]; return o; };
  }
  // ---------- view side ----------
  var R3 = root.Bubble3D;
  function isClient() { try { return !!(root.BHP && root.BHP.pad && !root.BHP.sim); } catch (e) { return false; } }
  function hostObj() { try { return (root.BHP && root.BHP.host) || root.BHT || null; } catch (e) { return null; } }
  function phones() { var h = hostObj(); if (!h || !h.players) return 1; var p = h.players, n = Array.isArray(p) ? p.length : Object.keys(p).length; return Math.max(1, n + (root.BHP && root.BHP.host ? 1 : 0)); }
  X.phones = phones; X.client = isClient;
  var lastSt = null;
  function install() {
    if (!R3 || !R3.prototype.render) return false; if (R3.prototype._bh131) return true; R3.prototype._bh131 = 1;
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try { if (st) { lastSt = st;
          if (st.ev === 'glove' && this._ev131 !== 'glove') LG.gloveEv = (LG.gloveEv || 0) + 1; this._ev131 = st.ev;
          var g = st.g130; if (g && this._g131 !== g[0]) { this._g131 = g[0]; LG.gloveNew = (LG.gloveNew || 0) + 1; }
          netTick(this, st); } } catch (e) { if (!LG.err) LG.err = String(e); }
      return r; };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
  X.glove = function () { return { newRule: LG.gloveNew || 0, gloveEvents: LG.gloveEv || 0, sim: B.F130 && B.F130.log }; };

  // ---------- 3. skip votes ----------
  var NV = { serial: 0, mine: 0, cur: null };
  function sendVote() {
    NV.serial = (NV.serial % 999) + 1;
    var sim = root.BHP && root.BHP.sim;
    if (sim) { sim.input(0, { t: 'rskip131', s: NV.serial }, 0); LG.voteLocal = (LG.voteLocal || 0) + 1; return; }
    var c = root.BHP && root.BHP.pad; if (c && c.send) { try { c.send({ t: 'rskip131', s: NV.serial }); LG.voteSent = (LG.voteSent || 0) + 1; } catch (e) { } }
  }
  function remoteVotes() { var s = lastSt && lastSt.skv131; return s ? s[1] : 0; }
  X.sendVote = sendVote; X.votes = NV;
  function netTick(v, st) {
    if (!(F.skipnet > 0) || !B.replay130) return; var O = v._ov, RP = B.replay130.state; if (!O || O.phase === 'gone' || O.mode === 'montage') { NV.cur = null; return; }
    if (NV.cur !== O) { NV.cur = O; NV.mine = 0; NV.base = st.skv131 ? st.skv131[0] : 0; NV.baseN = remoteVotes(); }
    var need = phones(); if (need < 2) return;               // solo: local vote is enough (130 behaviour)
    var got = remoteVotes(); if (NV.mine && got < 1) got = 1;
    var btn = D.querySelector('#rp130bar button');
    if (got >= need) { if (!NV.done) { NV.done = 1; RP.force = 1; var sk = D.getElementById('ov118skip'); if (sk) sk.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); LG.skipAll = (LG.skipAll || 0) + 1; } }
    else if (btn && NV.mine) btn.textContent = 'SKIP VOTED ' + Math.max(1, got) + '/' + need;
    if (NV.cur !== O) NV.done = 0;
  }
  // intercept the local Skip button: in multiplayer, send the vote instead of skipping right away
  D.addEventListener('click', function (e) {
    var t = e.target; if (!(F.skipnet > 0) || !t || !t.closest || !t.closest('#rp130bar button')) return;
    var need = phones(); if (need < 2 && !isClient()) return;
    e.stopImmediatePropagation(); e.preventDefault(); NV.mine = 1; sendVote();
    var btn = t.closest('button'); if (btn) btn.textContent = 'SKIP VOTED 1/' + Math.max(2, need);
  }, true);

  // ---------- 2. registry ----------
  function reg() {
    var R = B.GKCLIPS; if (!R) return false;
    if (!B.gkMovePlay127 && !(root.BH994 && root.BH994.snapPlay)) return false;
    if (B.gkMovePlay127) {
      R.add({ name: 'starfish', label: 'Starfish jump', play: function (v, team) { B.gkMovePlay127('star', 'L', team == null ? -1 : team); } });
      R.add({ name: 'paddownL', label: 'Pad-down low (L)', play: function (v, team) { B.gkMovePlay127('pad', 'L', team == null ? -1 : team); } });
      R.add({ name: 'paddownR', label: 'Pad-down low (R)', play: function (v, team) { B.gkMovePlay127('pad', 'R', team == null ? -1 : team); } });
    }
    if (root.BH994 && root.BH994.snapPlay) {
      R.add({ name: 'snapL', label: 'Snap glove (L)', play: function (v, team) { root.BH994.snapPlay(team == null ? -1 : team, 1, 'L'); } });
      R.add({ name: 'snapR', label: 'Snap glove (R)', play: function (v, team) { root.BH994.snapPlay(team == null ? -1 : team, 1, 'R'); } });
    }
    LG.clips = R.list.map(function (c) { return c.name; }); return true;
  }
  var rn = 0, ri = setInterval(function () { if (reg() || ++rn > 60) clearInterval(ri); }, 250);

  // debug badge (?dbg131=1)
  if (/[?&]dbg131=1/.test(Q)) { setInterval(function () { var d = D.getElementById('dbg131'); if (!d) { d = D.createElement('div'); d.id = 'dbg131'; d.style.cssText = 'position:fixed;left:4px;bottom:4px;z-index:99;font:11px monospace;color:#0f0;background:#000a;padding:2px 5px;pointer-events:none'; D.body.appendChild(d); }
      var L = (B.F130 && B.F130.log) || {}; d.textContent = 'glove ' + (L.glove || 0) + ' ev ' + (LG.gloveEv || 0) + ' high ' + (L.gloveHigh || 0) + ' reach ' + (L.gloveReach || 0) + ' phones ' + phones() + (isClient() ? ' client' : ''); }, 500); }
})(window);

/* v0.9.131 item 15 name flow:
   - profile display name pre-fills the per-game name field (#kname) when it is empty or still the default; the field stays editable.
   - leaderboard posts use the profile name (Acct.myName wrapped).
   - at game end, guests (no profile) get "Post score to global leaderboard" and "Save clip"; either opens profile creation (the profile panel). */
(function () {
  var root = window, B = root.Bubble, D = document; if (!B) return; var F = B.F131 = B.F131 || {}; var LG = F.log = F.log || {};
  var Q = String(location.search || ''); if (F.nameflow == null) F.nameflow = /[?&]nameflow=0/.test(Q) ? 0 : 1;
  function prof() { try { return JSON.parse(localStorage.getItem('ztp:profile') || 'null') || null; } catch (e) { return null; } }
  function pname() { var p = prof(); var n = (p && p.name) || ''; try { n = n || localStorage.getItem('ztp:dname') || ''; n = n.replace(/^"|"$/g, ''); } catch (e) { } return String(n || '').trim(); }
  function hasProfile() { var p = prof(); return !!(p && (p.name || p.initials)); }
  // prefill
  var edited = false;
  function prefill() { if (!(F.nameflow > 0) || edited) return; var k = D.getElementById('kname'); if (!k || k._pf131) return; var n = pname(); if (!n) return;
    var cur = (k.value || '').trim(); if (!cur || /^(player|host|you|guest)$/i.test(cur) || cur === (localStorage.getItem('ztp-mini-name') || '')) { k.value = n.slice(0, 12); k._pf131 = 1; LG.prefill = (LG.prefill || 0) + 1; }
    k.addEventListener('input', function () { edited = true; }); }
  setInterval(prefill, 700);
  // leaderboard name
  var tries = 0, ai = setInterval(function () { if (++tries > 60) clearInterval(ai); var A = root.Acct; if (!A || !A.myName || A._mn131) return; A._mn131 = 1; var o = A.myName;
    A.myName = function (fb) { var n = pname(); if (F.nameflow > 0 && n) return n; return o.apply(this, arguments); }; clearInterval(ai); }, 250);
  // end-of-game guest buttons
  function openProfile() { var chip = D.getElementById('ztpChip'); if (chip) { chip.click(); LG.profileOpened = (LG.profileOpened || 0) + 1; return true; } return false; }
  function over() { try { var s = root.BHP && root.BHP.sim; if (s && s.over >= 0) return true; } catch (e) { } var v = B._r3; return !!(v && v._lastOv131); }
  var box = null;
  function guestTick() {
    if (!(F.nameflow > 0) || !/pad/.test(location.pathname)) return;
    var s = root.BHP && root.BHP.sim, isOver = !!(s && s.over >= 0);
    if (isOver && !hasProfile()) { if (!box) { box = D.createElement('div'); box.id = 'guest131';
        box.style.cssText = 'position:fixed;left:5vw;right:5vw;bottom:calc(env(safe-area-inset-bottom,0px) + 70px);z-index:72;display:flex;flex-direction:column;gap:8px;align-items:center';
        [['Post score to global leaderboard', 'post'], ['Save clip', 'clip']].forEach(function (x) { var b = D.createElement('button'); b.type = 'button'; b.textContent = x[0]; b.dataset.k = x[1];
          b.style.cssText = 'font:800 15px system-ui;padding:11px 18px;border-radius:14px;border:0;background:' + (x[1] === 'post' ? '#ffc83a' : '#1f6fd8') + ';color:' + (x[1] === 'post' ? '#211' : '#fff') + ';min-width:78%';
          b.addEventListener('click', function (e) { e.stopPropagation(); LG['guest_' + x[1]] = (LG['guest_' + x[1]] || 0) + 1; try { sessionStorage.setItem('bh-guest131', x[1]); } catch (y) { } openProfile(); box.style.display = 'none'; });
          box.appendChild(b); });
        var h = D.createElement('div'); h.style.cssText = 'font:600 11px system-ui;color:#fff;opacity:.75'; h.textContent = 'Make a profile to post scores and save clips'; box.appendChild(h);
        D.body.appendChild(box); }
      if (box.style.display === 'none' && !box._hid) { } else box.style.display = 'flex';
    } else if (box) box.style.display = 'none';
  }
  setInterval(guestTick, 600);
})();


/* ---- bh132_v09141.js ---- */
/* v0.9.132 view layer
   6 jump catch: animation time x 1/?jclen (.7 length -> plays 1/0.7 faster).
   7 procedural foot shuffle on goalies, driven by lateral velocity: ?shuf 1, ?shufamp 1, ?shufspd 1.
   8 net dowel pegs + collars thinned (?pegk .55) so they sit inside the posts.
   9 post paint chips: hard post hits leave small white decals (?postmarks 1), pooled, max ?postmarkmax 8 per post, cleared each game.
   10 head tracking: heads/necks turn toward the puck on top of the animation (?headtrk .15 blend, ?headtrkmax 30 deg, lag ?headlag 50-200 ms random per player).
   Cost: per frame ~12 players x a few trig ops (head), 2 goalies x 4 bones (shuffle); decals are <= 32 small planes total. */
(function (root) {
  var R3 = root.Bubble3D, B = root.Bubble, D = document, T = root.THREE; if (!B) return;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F132 = B.F132 || {};
  var DEF = { jclen: 1, shuf: 1, shufamp: 1, shufspd: 1, pegk: .55, postmarks: 1, postmarkmax: 8, postmarkv: 1.2, headtrk: .15, headtrkmax: 30, headlag: 1 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]); var LG = F.log132 = F.log132 || {};

  function bonesOf(k) { if (k._b132) return k._b132; var bb = k.gk && k.gk.b; if (!bb || !bb.Head) { bb = {}; var rt = k.m || k.mix || null; if (rt) rt.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); if (!bb.Head && k.hp) { } } if (!bb.Head && k._pl132) k._pl132.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); k._b132 = bb; return bb; }

  // ---------- 9 post marks ----------
  var PM = { pool: [], by: {}, geo: null, mat: null };
  function markGeo(n) { var s = new T.Shape(), r = .004 + Math.random() * .003; for (var i = 0; i < 7; i++) { var a = i / 7 * Math.PI * 2, rr = r * (.6 + Math.random() * .6); var x = Math.cos(a) * rr, y = Math.sin(a) * rr * 1.6; if (i) s.lineTo(x, y); else s.moveTo(x, y); } s.closePath(); return new T.ShapeGeometry(s); }
  function addMark(v, gs, side, y, sp) {
    if (!(F.postmarks > 0) || !T) return; var net = v.nets && v.nets[gs]; if (!net) return;
    var post = net.getObjectByName(side ? 'post_r' : 'post_l'); if (!post) return;
    var key = gs + ':' + side, list = PM.by[key] || (PM.by[key] = []);
    if (list.length >= F.postmarkmax) { var old = list.shift(); old.parent && old.parent.remove(old); old.geometry.dispose(); }
    var m = new T.Mesh(markGeo(), PM.mat || (PM.mat = new T.MeshBasicMaterial({ color: 0xf4f4f4, polygonOffset: true, polygonOffsetFactor: -2 })));
    var pr = .0052; m.position.set(0, Math.max(-.04, Math.min(.04, y || 0)), pr); m.rotation.z = Math.random() * 6.28; m.rotation.y = side ? 0 : 0;
    post.add(m); list.push(m); LG.postMarks = (LG.postMarks || 0) + 1;
  }
  function clearMarks() { for (var key in PM.by) { PM.by[key].forEach(function (m) { m.parent && m.parent.remove(m); m.geometry.dispose(); }); } PM.by = {}; }
  B.postMarks132 = { clear: clearMarks, state: PM };

  // ---------- 8 pegs ----------
  function pegs(v) { if (!v.nets || v._peg132) return; var n = 0; v.nets.forEach(function (net) { net.traverse(function (o) { if ((o.name === 'goal_dowel' || o.name === 'goal_dowel_collar') && !o.userData.bh165Baked) { o.scale.x *= F.pegk; o.scale.z *= F.pegk; n++; } }); }); if (n) { v._peg132 = 1; LG.pegs = n; } }

  function install() {
    if (!R3 || !R3.prototype.render || !T) return false; if (R3.prototype._bh132) return true; R3.prototype._bh132 = 1;
    var oR = R3.prototype.render;
    var _v1 = new T.Vector3(), _v2 = new T.Vector3(), _q = new T.Quaternion(), _m = new T.Matrix4(), _ax = new T.Vector3();
    function turnBone(k, b, yaw, pitch, w) { if (!b || !b.parent || !w) return; b.parent.updateMatrixWorld(true);
      _m.copy(k.mm.matrixWorld).invert().multiply(b.parent.matrixWorld); var pq = new T.Quaternion().setFromRotationMatrix(_m);
      var add = new T.Quaternion().setFromAxisAngle(_ax.set(0, 1, 0), yaw * w).multiply(new T.Quaternion().setFromAxisAngle(_v1.set(-1, 0, 0), pitch * w));
      b.quaternion.premultiply(pq.clone().invert().multiply(add).multiply(pq)); }

    // 6 jump catch speed
    if (R3.prototype.hcatch) { var oH = R3.prototype.hcatch; R3.prototype.hcatch = function (st, dt) { var k = F.jclen > 0 ? 1 / F.jclen : 1; return oH.call(this, st, (dt || 0) * k); /* skater jump: jclen default 1 = 131 behaviour */ }; }

    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try {
        var v = this, rd = Math.min(.05, dt || .016); if (!v.pl || !st) return r;
        pegs(v);
        // new game -> clear marks
        var sc = st.sc ? st.sc[0] + st.sc[1] : 0; if (v._sc132 != null && sc < v._sc132) clearMarks(); v._sc132 = sc;
        // post hits
        if (st.ev === 'post' && v._pev132 !== 'post') { var gs = st.p[1] < 1 ? 0 : 1; /* nearest goal end */ gs = Math.abs(st.p[1] - (B.GY || .128)) < Math.abs(st.p[1] - ((B.L || 2) - (B.GY || .128))) ? 0 : 1;
          var sp = st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 2; if (sp >= F.postmarkv) addMark(v, gs, st.p[0] > .5 ? 1 : 0, (st.z || 0) - .04, sp); }
        v._pev132 = st.ev;
        var pk = v.puck; if (!pk) return r;
        for (var i = 0; i < v.pl.length && i < 12; i++) { var p = v.pl[i], k = p && p.userData.sk; if (!k || !(k.mm || k.m) || k.pegged) continue;
          k._pl132 = p; k.mm = k.mm || k.m; var bb = bonesOf(k), isG = B.TR[i] && B.TR[i].k === 'G';
          // ---------- 10 head tracking ----------
          if (F.headtrk > 0 && bb.Head && !v.rep) {
            var H = k._h132 || (k._h132 = { lag: .05 + Math.random() * .15, buf: [], yaw: 0, pt: 0 });
            k.mm.updateMatrixWorld(true); pk.getWorldPosition(_v1); k.mm.worldToLocal(_v1); bb.Head.getWorldPosition(_v2); k.mm.worldToLocal(_v2); _v1.sub(_v2);
            var yw = Math.atan2(_v1.x, _v1.z), pt = Math.atan2(_v1.y, Math.hypot(_v1.x, _v1.z)), mx = F.headtrkmax * Math.PI / 180, mg = Math.hypot(yw, pt);
            if (mg > mx) { yw *= mx / mg; pt *= mx / mg; }
            H.buf.push([rd, yw, pt]); var acc = 0, tgt = null, lag = F.headlag > 0 ? H.lag : 0;
            for (var j = H.buf.length - 1; j >= 0; j--) { acc += H.buf[j][0]; if (acc >= lag) { tgt = H.buf[j]; break; } }
            while (H.buf.length > 2 && H.buf.length > 30) H.buf.shift();
            if (tgt) { var e = 1 - Math.exp(-rd * 10); H.yaw += (tgt[1] - H.yaw) * e; H.pt += (tgt[2] - H.pt) * e; }
            var w = F.headtrk; turnBone(k, bb.Neck, H.yaw, H.pt, w * .4); turnBone(k, bb.Head, H.yaw, H.pt, w * .6); LG.head = (LG.head || 0) + 1;
          }
          // ---------- 7 shuffle ----------
          if (isG && F.shuf > 0 && bb.Foot_L && bb.Thigh_L && !v.rep) {
            var S = k._s132 || (k._s132 = { px: null, vx: 0, ph: 0, face: 0 });
            var x = k.mm.position.x /* unused */ , wp = new T.Vector3(); k.mm.getWorldPosition(wp);
            var cur = st.u ? st.u[i] : 0;
            if (S.pu == null) S.pu = cur; var vel = (cur - S.pu) / Math.max(1e-3, rd); S.pu = cur; S.vx += (vel - S.vx) * (1 - Math.exp(-rd * 12));
            var sp2 = Math.abs(S.vx), amp = F.shufamp;
            if (sp2 > .02) { var freq = (1.5 + Math.min(6, sp2 * 6)) * F.shufspd; S.ph += rd * freq * Math.PI * 2; }
            var a = Math.min(1, sp2 / .6) * amp, sw = Math.sin(S.ph);
            // direction of travel along the track: lead foot slides toward travel, back foot pushes
            var dirS = S.vx >= 0 ? 1 : -1;
            var lead = dirS > 0 ? 'R' : 'L', back = dirS > 0 ? 'L' : 'R';
            // backward? compare travel with facing: model faces +Z; use sign of facing vs world - approximate by goalie always facing out; treat "backward" when moving away from centre toward his net is unknown -> use slow rule
            var tl = bb['Thigh_' + lead], tb = bb['Thigh_' + back];
            if (a > .01) {
              tl.rotateZ(dirS * .10 * a * Math.max(0, sw)); tl.rotateX(.06 * a * Math.max(0, sw));
              tb.rotateX(-.12 * a * Math.max(0, -sw)); tb.rotateZ(-dirS * .04 * a * Math.max(0, -sw));
              LG.shuf = (LG.shuf || 0) + 1;
            } else if (Math.abs(vel) < .02) { /* idle: nothing */ }
            // turns / direction changes: small wiggles
            if (S.pd != null && S.pd !== dirS && sp2 > .01) S.wig = .25; S.pd = dirS;
            if (S.wig > 0) { S.wig -= rd; var ww = Math.sin(S.wig * 40) * .05 * amp; bb.Foot_L.rotateY(ww); bb.Foot_R.rotateY(-ww); }
          }
        }
      } catch (e) { if (!LG.err) LG.err = String(e); }
      return r;
    };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
})(window);

/* v0.9.133: goalie jump catch = the starfish jump clip. Whole animation ~70% of its length (?gjlen .7 -> plays 1/0.7 faster), hang at the top ?gjhang frames (default 2). Skater jump catch restored to 131 (jclen 1, jhang 4). */
(function () { var B = window.Bubble; if (!B) return; var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F133 = B.F133 || {}; if (F.gjlen == null) F.gjlen = qn('gjlen', .7); if (F.gjhang == null) F.gjhang = qn('gjhang', 2); })();


/* ---- bh134_v09141.js ---- */
/* v0.9.134 view layer.
   B. Camera reset: when a replay (goal sequence, overlay replay, highlight cards) ends or is skipped, clear every replay camera leftover
      (goal-sequence show/kind, replay orbit pan/zoom, phone zip-zoom pzc, ortho zoom/action zoom) so the live top view comes back. ?camreset=0 disables.
   C. SKIP REPLAY button only when 2+ phones are connected (vote case). Solo: a plain tap on the replay skips it after the ?repmin lockout (default 1.5 s).
   Cost: a few comparisons per frame; the reset runs once per replay end. */
(function (root) {
  var B = root.Bubble; if (!B) return; var D = document, Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F134 = B.F134 || {}; var DEF = { camreset: 1, skipsbtn: 1, solotap: 1, gproxyshow: 0 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var LG = B.log134 = B.log134 || {};
  function hostObj() { try { return (root.BHP && root.BHP.host) || root.BHT || null; } catch (e) { return null; } }
  function phones() { try { if (root.BHP && root.BHP.pad && !root.BHP.sim) return 2; var h = hostObj(); if (!h || !h.players) return 1; var p = h.players, n = Array.isArray(p) ? p.length : Object.keys(p).length; return Math.max(1, n + (root.BHP && root.BHP.host ? 1 : 0)); } catch (e) { return 1; } }
  B.phones134 = phones;
  function replayOn(v) { var O = v._ov; return !!((v.rep && v.rep.goalSeq) || v._gsRun || (O && O.phase !== 'gone')); }
  function reset(v) {
    v._gsShow = null; v._gsRun = null; v._gsKind = null; v._gsLast = null; v._gsLerp = null;
    v.pzc = 0; v.az = 1; v.af = null;
    try { if (v.ortho) { v.ortho.zoom = 1; v.ortho.updateProjectionMatrix(); } if (v.persp) { v.persp.zoom = 1; v.persp.updateProjectionMatrix(); } } catch (e) { }
    LG.resets = (LG.resets || 0) + 1;
  }
  function tick(v) {
    var on = replayOn(v);
    if (F.camreset > 0) {
      if (v._rp134 && !on) { reset(v); v._rp134 = 0; v._rp134g = 2; }
      if (on) v._rp134 = 1;
      if (v._rp134g > 0 && !on) { v._rp134g--; reset(v); }   // two extra frames in case a layer restores state late
    }
    if (F.skipsbtn > 0) { var btn = D.querySelector('#rp130bar button'); if (btn) { var multi = phones() >= 2; if (btn._m134 !== multi) { btn._m134 = multi; btn.style.display = multi ? '' : 'none'; } } }
  }
  function install() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || !R3.prototype.render) return false; if (R3.prototype._bh134) return true; R3.prototype._bh134 = 1;
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) { var r = oR.apply(this, arguments); try { tick(this); } catch (e) { if (!LG.err) { LG.err = String(e); } } return r; };
    // solo tap to skip
    var down = null;
    D.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY, performance.now(), e.pointerType]; }, true);
    D.addEventListener('pointerup', function (e) {
      if (!(F.solotap > 0) || !down) return; var d0 = down; down = null;
      if (phones() >= 2) return;
      var v = B._r3; if (!v) return; var t = e.target;
      if (t && t.closest && t.closest('button,input,#deck130,.spd')) return;
      if (Math.hypot(e.clientX - d0[0], e.clientY - d0[1]) > 12 || performance.now() - d0[2] > 350) return;   // drag / pinch = not a tap
      var O = v._ov, RP = B.replay130 && B.replay130.state, F130 = B.F130 || {}, repmin = F130.repmin != null ? F130.repmin : 1.5;
      if (O && O.phase !== 'gone' && O.mode !== 'montage') {
        if (RP && performance.now() - RP.start < repmin * 1000) { LG.tapEarly = (LG.tapEarly || 0) + 1; return; }
        if (RP) RP.force = 1; var sk = D.getElementById('ov118skip'); if (sk) sk.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); LG.soloTap = (LG.soloTap || 0) + 1; return;
      }
      if (v.rep && v.rep.goalSeq && v.rep.phase !== 'back') { if ((v.rep.t || 0) < repmin && v.rep.phase !== 'aft') { LG.tapEarly = (LG.tapEarly || 0) + 1; return; } v.beginGoalFlyback(); LG.soloTap = (LG.soloTap || 0) + 1; }
    }, true);
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 200) clearInterval(iv); }, 50); }
})(window);

/* v0.9.134 (6) end-game layout: while the end-game highlight deck plays, the "Red wins / Play Again" panel (#bhEnd, z 80) becomes a compact bar at the bottom
   (title + buttons on one row, stats list hidden) and its dark backdrop is removed, so the highlight window and the deck cards stay readable. ?endbar=0 = old layout. */
(function (root) {
  var B = root.Bubble; if (!B) return; var D = document, Q = String(location.search || '');
  var F = B.F134 = B.F134 || {}; if (F.endbar == null) { var m = /[?&]endbar=(-?[\d.]+)/.exec(Q); F.endbar = m ? parseFloat(m[1]) : 1; }
  var css = D.createElement('style');
  css.textContent = '#bhEnd.endbar134{background:none!important;justify-content:flex-end!important;padding:0 3vw calc(env(safe-area-inset-bottom,0px) + 8px)!important;pointer-events:none}' +
    '#bhEnd.endbar134 .panel{height:auto!important;max-height:none!important;flex-direction:row!important;align-items:center;gap:10px;padding:6px 10px!important;pointer-events:auto;width:min(520px,94vw)}' +
    '#bhEnd.endbar134 .panel h2{margin:0!important;font-size:16px!important;flex:1;text-align:left!important;white-space:nowrap}' +
    '#bhEnd.endbar134 .panel .list{display:none!important}#bhEnd.endbar134 .panel .btns{margin:0!important;display:flex;gap:6px}' +
    '#bhEnd.endbar134 .panel button{padding:7px 12px!important;font-size:14px!important}' +
    '#deck130.deck134{bottom:calc(env(safe-area-inset-bottom,0px) + 64px)!important;z-index:85!important}';
  D.head.appendChild(css);
  setInterval(function () {
    try {
      var end = D.getElementById('bhEnd'), deck = D.getElementById('deck130'), DK = B.deck130;
      var showing = !!(deck && deck.style.display === 'flex');
      var on = F.endbar > 0 && showing && end && end.style.display !== 'none' && DK && DK.on;
      if (end) end.classList.toggle('endbar134', !!on);
      if (deck) deck.classList.toggle('deck134', !!on);
      var g = D.getElementById('guest131'); if (g) { if (on) { if (g.style.display !== 'none') { g._h134 = 1; g.style.display = 'none'; } } else if (g._h134) { g._h134 = 0; g.style.display = 'flex'; } }   /* guest buttons wait until the deck is done */
    } catch (e) { }
  }, 200);
})(window);

/* v0.9.134 (E/7) pegs: the 132 thinning (?pegk .55) never stuck, because the net builder recreates the dowels + collars after it ran (134 measured the same sizes as 131).
   Now every dowel / collar mesh is scaled once, on its own flag: total diameter = pegk (.55) x pegk134. Default pegk134 .85 -> 0.47 of the 131 size,
   so the collar (the wide ring on the ice, .017 vs post .010) drops to ~.008, inside the post. Length (y) unchanged. Re-applied if the slider changes. Cost: one traverse of 2 nets per frame, ~8 compares. */
(function (root) {
  var B = root.Bubble; if (!B) return; var F = B.F134 = B.F134 || {}; var m = /[?&]pegk134=(-?[\d.]+)/.exec(String(location.search || '')); if (F.pegk134 == null) F.pegk134 = m ? parseFloat(m[1]) : .85;
  function go() { var R3 = root.Bubble3D; if (!R3 || !R3.prototype || !R3.prototype.render) return false; if (R3.prototype._peg134) return true; R3.prototype._peg134 = 1;
    var o = R3.prototype.render; R3.prototype.render = function () { var r = o.apply(this, arguments); try { if (this.nets) { var pk = B.F132 && B.F132.pegk > 0 ? B.F132.pegk : 1, k2 = F.pegk134 > 0 ? F.pegk134 : 1, k = pk * k2;
        this.nets.forEach(function (net) { net.traverse(function (q) { if ((q.name === 'goal_dowel' || q.name === 'goal_dowel_collar') && !q.userData.bh165Baked) { if (q.userData.pegBase == null) q.userData.pegBase = [q.scale.x, q.scale.z];
            if (q.userData.pegK134 !== k) { q.scale.x = q.userData.pegBase[0] * k; q.scale.z = q.userData.pegBase[1] * k; q.userData.pegK134 = k; } } }); }); } } catch (e) { } return r; }; return true; }
  if (!go()) { var n = 0, iv = setInterval(function () { if (go() || ++n > 200) clearInterval(iv); }, 50); }
})(window);


/* ---- rag135_v09141.js ---- */
/* v0.9.135 LIGHTWEIGHT BODY-CHECK RAGDOLL (no physics library). View-side only; the sim is untouched.
   Trigger: a skater's down timer st.dn[i] jumps up (knockdown / big check) with a peak >= ?ragthr (default .8; big checks are 1.5, normal knockdowns .6-.9).
   Body: the player root is a rigid body with 2 lean angles (pitch/roll) + height: hit impulse (?ragk) tips him in the hit direction, gravity pulls him over,
   ice contact stops him lying flat (or draped on the boards if he reaches them). 10 bones (Spine1, Spine3, Neck/Head, UpperArm/LowerArm L/R, Thigh/Shin L/R)
   are damped springs on top, kicked by the impulse, pulled by gravity, with joint limits: elbows/knees never bend backward past straight, spine/neck bend + twist limited.
   After ?ragdur (1.5 s) it reads the end pose: mostly on his back / stomach / draped over the boards -> slot GetUpBack / GetUpFront / GetUpBoards
   (Bubble.RAG135.slots; Justin's clips drop in later), and blends smoothly back to the animated pose meanwhile (?ragup .6 s).
   Max ?ragmax concurrent ragdolls (2 on phones, 4 on TV); extra knockdowns keep the old tip animation.
   Replays: every live frame the ragdoll bone/root pose is stamped on the history frame (fr.r135); replays, goal sequences and highlight cards re-apply the recorded pose.
   Dials (?name=): rag 1, ragdur 1.5, ragmax (2 phone / 4 TV), ragk 1, ragthr .8, ragup .6.
   Cost: per active ragdoll ~11 spring steps + ~40 quaternion ops per frame (well under 0.1 ms); recording ~ 60 numbers per frame per ragdoll in the history. */
(function (root) {
  var B = root.Bubble; if (!B) return; var D = document, Q = String(location.search || ''), THREE = root.THREE;
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var isPhone = /pad/.test(location.pathname) || /practice/.test(location.pathname);
  var F = B.F135 = B.F135 || {}; var DEF = { rag: 1, ragdur: 1.5, ragmax: isPhone ? 2 : 4, ragk: 1, ragthr: .8, ragup: .6 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var LG = B.log135 = B.log135 || { starts: 0, capped: 0, ends: {}, ms: 0, n: 0 };
  var R = B.RAG135 = { slots: { GetUpBack: null, GetUpFront: null, GetUpBoards: null }, active: {}, lastT: null, replay: false };
  R.register = function (slot, clip) { if (slot in R.slots) R.slots[slot] = clip; };
  var BONES = ['Spine1', 'Spine3', 'Neck', 'UpperArm_L', 'LowerArm_L', 'UpperArm_R', 'LowerArm_R', 'Thigh_L', 'Shin_L', 'Thigh_R', 'Shin_R'];
  // joint limits in radians relative to the pose at impact: [max swing angle, twist limit]
  var LIM = { Spine1: [.45, .4], Spine3: [.4, .4], Neck: [.6, .7], UpperArm_L: [1.9, 1.2], UpperArm_R: [1.9, 1.2], LowerArm_L: [2.3, .3], LowerArm_R: [2.3, .3],
    Thigh_L: [1.5, .6], Thigh_R: [1.5, .6], Shin_L: [2.2, .2], Shin_R: [2.2, .2] };
  var HINGE = { LowerArm_L: -1, LowerArm_R: -1, Shin_L: -1, Shin_R: -1 };   // elbows/knees bend toward local -X only (measured: Shin -X = knee bend)
  var _q = null, _q2 = null, _v = null, _e = null;
  function T3() { if (!_q) { _q = new THREE.Quaternion(); _q2 = new THREE.Quaternion(); _v = new THREE.Vector3(); _e = new THREE.Euler(); } }
  function bones(p) { var k = p.userData.sk; if (!k || k.gk) return null; if (k._rb135) return k._rb135; var bb = {}; (k.mm || k.m).traverse(function (o) { if (o.isBone && BONES.indexOf(o.name) >= 0 && !bb[o.name]) bb[o.name] = o; });
    if (!bb.Spine1) return null; k._rb135 = bb; return bb; }
  function rnd(s) { s.seed = (s.seed * 16807) % 2147483647; return s.seed / 2147483647; }
  function start(v, i, st, str, dir) {
    var p = v.pl[i], bb = bones(p); if (!bb) return false;
    var n = 0; for (var j in R.active) n++; if (n >= F.ragmax) { LG.capped++; return false; }
    var s = { i: i, t: 0, ph: 'fall', str: str, seed: 1 + ((i * 7919 + Math.round((v.clock || 0) * 1000)) % 2000000), bones: {}, blend: 1 };
    // hit direction in rink coords -> world (rink x = world z, rink y = world x)
    var dx = dir ? dir[0] : 0, dy = dir ? dir[1] : 1, m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    s.wx = dy; s.wz = dx;                       // world hit direction
    s.tip = 0; s.h = 0;
    var kk = F.ragk * Math.min(2, Math.max(.5, str));
    s.vp = 2.2 * kk; s.vh = .05 * kk;           // tip rate, small hop
    s.yaw0 = p.rotation.y;
    BONES.forEach(function (nm) { var b = bb[nm]; if (!b) return; s.bones[nm] = { q0: b.quaternion.clone(), a: [0, 0, 0], w: [(rnd(s) - .5) * 6 * kk, (rnd(s) - .5) * 4 * kk, (rnd(s) - .5) * 6 * kk] }; });
    // root quaternion at start
    s.root0 = p.quaternion.clone();
    R.active[i] = s; LG.starts++;
    return true;
  }
  function hitDir(st, i) { var best = null, bd = 9; if (!st || !st.u) return null; for (var j = 0; j < 12; j++) { if (j === i || B.TR[j].t === B.TR[i].t) continue; var a = B.pos(B.TR[i], st.u[i]), b = B.pos(B.TR[j], st.u[j]); var d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < bd) { bd = d; best = [a[0] - b[0], a[1] - b[1]]; } } return best; }
  function nearBoards(v, p) { // rink half extents in world: boards at |x| ~ .5+ and |z| ~ L/2+
    var wp = new THREE.Vector3(); p.getWorldPosition(wp); var lp = v.G.worldToLocal(wp.clone());
    var L = B.L || 2; var rx = lp.z, ry = lp.x;   /* v0.9.135 fix: L3 puts rink x on world z and rink y (length) on world x; boards: x 0..1, y 0..L */
    return rx < .07 || rx > .93 || ry < .07 || ry > L - .07; }
  function stepBone(nm, b, bs, dt, s, fall) {
    // spring toward a gravity-sag target, integrated, then clamped to limits relative to q0
    var L = LIM[nm], tgt = [0, 0, 0];
    var sag = Math.min(1, fall) * .6;
    if (/UpperArm/.test(nm)) { tgt[0] = -.9 * sag; tgt[2] = (nm.slice(-1) === 'L' ? 1 : -1) * .7 * sag; }
    else if (/LowerArm/.test(nm)) tgt[0] = -.8 * sag;
    else if (/Thigh/.test(nm)) tgt[0] = .5 * sag;
    else if (/Shin/.test(nm)) tgt[0] = -.7 * sag;
    else if (nm === 'Neck') tgt[0] = -.35 * sag;
    else tgt[0] = .15 * sag;
    for (var c = 0; c < 3; c++) { var acc = (tgt[c] - bs.a[c]) * 40 - bs.w[c] * 7; bs.w[c] += acc * dt; bs.a[c] += bs.w[c] * dt; }
    if (HINGE[nm]) { if (bs.a[0] > .05) { bs.a[0] = .05; if (bs.w[0] > 0) bs.w[0] *= -.2; } if (bs.a[0] < -L[0]) { bs.a[0] = -L[0]; bs.w[0] *= -.2; } bs.a[1] = Math.max(-L[1], Math.min(L[1], bs.a[1])); bs.a[2] = Math.max(-.3, Math.min(.3, bs.a[2])); }
    else { var sw = Math.hypot(bs.a[0], bs.a[2]); if (sw > L[0]) { bs.a[0] *= L[0] / sw; bs.a[2] *= L[0] / sw; bs.w[0] *= .3; bs.w[2] *= .3; } bs.a[1] = Math.max(-L[1], Math.min(L[1], bs.a[1])); }
    _e.set(bs.a[0], bs.a[1], bs.a[2], 'XYZ'); _q.setFromEuler(_e); b.quaternion.copy(bs.q0).multiply(_q);
  }
  function applyRoot(v, p, s, w) {
    // tip around the horizontal axis perpendicular to the hit direction, in world, then convert into parent space
    var ang = s.tip * w; var ax = new THREE.Vector3(s.wz, 0, -s.wx).normalize();   // axis = up x dir
    var qTip = new THREE.Quaternion().setFromAxisAngle(ax, ang);
    var pq = new THREE.Quaternion(); p.parent.getWorldQuaternion(pq);
    var local = pq.clone().invert().multiply(qTip).multiply(pq);
    p.quaternion.copy(local).multiply(s.root0);
    p.position.y = s.h * w + .004 * Math.sin(Math.min(Math.PI, s.tip)) * w;
    // v0.9.135 visual fix: tipping around the feet swung the body under the ice (bbox min y ~ -.088). Lift the root so the lowest point rests on the ice.
    p.updateMatrixWorld(true);
    if (s.ko186) {
      // Relax the bent body as it collapses, including a victim released from a headlock.
      if (!s.relax186) {
        s.relax186 = [];
        var sk0 = p.userData.sk;
        (sk0.mm || sk0.m).traverse(function (o) {
          if (o.isBone && (o.name === 'COG' || o.name === 'Hips')) {
            var target = o.name === 'COG' ? new THREE.Quaternion() : new THREE.Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
            s.relax186.push({ b: o, q: o.quaternion.clone(), target: target });
          }
        });
      }
      var relax = Math.min(1, s.t / .7);
      relax = relax * relax * (3 - 2 * relax);
      s.relax186.forEach(function (x) { x.b.quaternion.copy(x.q).slerp(x.target, relax * .8); });
      p.updateMatrixWorld(true);
      // Use the posed skeleton: mesh bounds can include hidden sticks and lift the body off the ice.
      var sk = p.userData.sk;
      if (!s.ground186) {
        s.ground186 = [];
        (sk.mm || sk.m).traverse(function (o) {
          if (o.isBone && /^(Hips|Spine[123]|Neck|Head|UpperArm_[LR]|LowerArm_[LR]|Hand_[LR]|Thigh_[LR]|Shin_[LR]|Foot_[LR]|Toe_[LR])$/.test(o.name)) s.ground186.push(o);
        });
      }
      var lo = Infinity;
      for (var gi = 0; gi < s.ground186.length; gi++) {
        var bone = s.ground186[gi], bp = bone.getWorldPosition(_v);
        if (isFinite(bp.y)) lo = Math.min(lo, bp.y);
      }
      if (isFinite(lo)) {
        var ice = p.parent.getWorldPosition(new THREE.Vector3()).y;
        var radius = .003 + .002 * Math.sin(Math.min(Math.PI / 2, Math.max(0, s.tip)));
        var dy = ice + radius - lo;
        // Retain the starting height on the first instants, then settle fully onto the ice.
        var settle = Math.min(1, s.t / .25);
        settle = settle * settle * (3 - 2 * settle);
        if (dy > 0) p.position.y += dy;
        else p.position.y += dy * settle;
        p.updateMatrixWorld(true);
      }
      return;
    }
    var bb = new THREE.Box3().setFromObject(p);
    if (isFinite(bb.min.y) && bb.min.y < .001) p.position.y += (.001 - bb.min.y);
  }
  function classify(v, p, s) {
    if (nearBoards(v, p) && s.tip < 1.25) return 'boards';
    // chest facing: compare world up of the body with world up
    var up = new THREE.Vector3(0, 1, 0).applyQuaternion(p.getWorldQuaternion(new THREE.Quaternion()));
    var fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(p.getWorldQuaternion(new THREE.Quaternion()));
    // body "up" axis of the model is +Y; lying on back => model up points up-ish? lying on back: face (+Z model? ) ...
    if (up.y > .3) return fwd.y >= 0 ? 'back' : 'front';
    return up.y >= 0 ? 'back' : 'front';
  }
  function liveStep(v, st, dt) {
    T3(); var dn = st.dn || [], prev = v._dn135 || (v._dn135 = []);
    for (var i = 0; i < 12; i++) { var d = dn[i] || 0, p0 = prev[i] || 0;
      var newKO186 = !/[?&]fko=0(?:&|#|$)/.test(Q);
      var fightKO = st.ft && st.ft.v181 && (st.ft.headKO || newKO186) && st.ft.w >= 0 && st.ft.ph === 'end' && st.ft.why === 'ko' &&
        i === (st.ft.w === 0 ? st.ft.b : st.ft.a);
      if (fightKO && F.rag > 0) {
        var koKey = st.ft.id;
        if (v._ko184 !== koKey || v._ko184i !== i) {
          if (!R.active[i]) {
            var loserP = v.pl[i], winnerP = v.pl[st.ft.w === 0 ? st.ft.a : st.ft.b];
            var dir184 = winnerP && loserP ? [loserP.position.z - winnerP.position.z, loserP.position.x - winnerP.position.x] : hitDir(st, i);
            // Make room for the decisive knockout if the concurrent ragdoll limit is reached.
            var count184 = Object.keys(R.active).length;
            if (count184 >= F.ragmax && F.ragmax > 0) delete R.active[Object.keys(R.active)[0]];
            if (start(v, i, st, newKO186 ? .5 : 1, dir184)) R.active[i].fightKO184 = koKey;
          } else {
            if (newKO186) {
              // Start again from the current fight pose rather than inheriting an earlier knockback.
              delete R.active[i];
              start(v, i, st, .5, dir184);
            }
            if (R.active[i]) R.active[i].fightKO184 = koKey;
          }
          if (newKO186 && R.active[i]) {
            var kr = R.active[i];
            kr.ko186 = 1; kr.vp = 1.25; kr.vh = 0; kr.h = 0;
            for (var kb in kr.bones) kr.bones[kb].w = kr.bones[kb].w.map(function (w) { return w * .2; });
            if (!st.ft.headKO && (st.ft.res === 'hitH' || st.ft.res === 'hitL')) {
              var sdK = (st.ft.res === 'hitL' ? -1 : 1) * ((st.ft.w === 0 ? 1 : 0) ? -1 : 1) * .3;
              var uxK = kr.wz, uyK = kr.wx;
              var nz = uxK + uyK * sdK, nx = uyK - uxK * sdK, nk = Math.hypot(nx, nz) || 1;
              kr.wz = nz / nk; kr.wx = nx / nk;
            }
          }
          if (R.active[i]) { v._ko184 = koKey; v._ko184i = i; }
        } else if (!R.active[i] && d > 0 && !prev[i]) { }
      } else if (F.rag > 0 && d > p0 + .05 && d >= F.ragthr && !R.active[i] && B.TR[i].k !== 'G') start(v, i, st, d / 1.0, hitDir(st, i));
      prev[i] = d; }
    var t0 = performance.now();
    for (var k in R.active) { var s = R.active[k], p = v.pl[s.i], bb = bones(p); if (!bb) { delete R.active[k]; continue; }
      if (R.pracHome && R.pracHome[s.i]) { var g0 = v.pl[0] && v.pl[0].position; p.position.x = g0 ? g0.x - .22 : 1.5; p.position.z = .5; }
      if (s.ph === 'fall') {
        s.t += dt;
        // root: tip toward hit direction; gravity torque grows with lean
        var g = 9 * Math.sin(Math.min(Math.PI / 2, s.tip + .25)) * .35; s.vp += g * dt * 3; s.vp *= Math.exp(-dt * 1.2);
        s.tip = (s.tip || 0) + s.vp * dt;
        s.vh -= 0.6 * dt; s.h += s.vh * dt; if (s.h < 0) { s.h = 0; s.vh = 0; }
        var maxTip = nearBoards(v, p) ? 1.05 : Math.PI / 2;
        if (s.tip >= maxTip) { s.tip = maxTip; if (s.vp > 0) { s.bounce = (s.bounce || 0) + 1; s.vp = -s.vp * .25; if (s.bounce > 1 || Math.abs(s.vp) < .6) s.vp = 0; } }
        var fall = s.tip / (Math.PI / 2);
        for (var nm in s.bones) stepBone(nm, bb[nm], s.bones[nm], dt, s, fall);
        applyRoot(v, p, s, 1);
        if (s.fightKO184 != null && st.ft && st.ft.id === s.fightKO184 && st.ft.ph === 'end') {
          // Stay down through the knockout beat.
        } else if (s.ko186 && !(st.ft && st.ft.id === s.fightKO184)) {
          // The KO beat is over; return directly to the normal post-fight face-off.
          delete R.active[k];
          p.position.y = 0;
          p.quaternion.copy(s.root0);
          for (var kb2 in s.bones) bb[kb2].quaternion.copy(s.bones[kb2].q0);
          if (s.relax186) s.relax186.forEach(function (x) { x.b.quaternion.copy(x.q); });
          continue;
        } else if (s.t >= F.ragdur) { s.ph = 'up'; s.t = 0; s.end = classify(v, p, s); s.slot = s.end === 'boards' ? 'GetUpBoards' : s.end === 'back' ? 'GetUpBack' : 'GetUpFront'; LG.ends[s.end] = (LG.ends[s.end] || 0) + 1;
          s.endQ = {}; for (var n2 in s.bones) s.endQ[n2] = bb[n2].quaternion.clone();
          var clip = R.slots[s.slot]; if (clip && v.applyPose) { try { s.clip = clip; } catch (e) { } } }
      } else {
        s.t += dt; var u = Math.min(1, s.t / Math.max(.1, F.ragup)), e = u * u * (3 - 2 * u); s.blend = 1 - e;
        // blend ragdoll bones toward whatever the animation system posed this frame
        for (var n3 in s.endQ) bb[n3].quaternion.slerp(s.endQ[n3], s.blend);
        applyRoot(v, p, s, s.blend);
        if (u >= 1) { if (R.pracHome && R.pracHome[s.i]) { p.position.copy(R.pracHome[s.i]); delete R.pracHome[s.i]; } delete R.active[k]; continue; }
      }
      record(v, s, p);
    }
    var ms = performance.now() - t0; if (Object.keys(R.active).length) { LG.ms += ms; LG.n++; }
  }
  function record(v, s, p) { var h = v.hist; if (!h || !h.length) return; var fr = h[h.length - 1]; var r = fr.r135 || (fr.r135 = {});
    var o = [p.quaternion.x, p.quaternion.y, p.quaternion.z, p.quaternion.w, p.position.y]; var bb = bones(p);
    for (var n = 0; n < BONES.length; n++) { var b = bb[BONES[n]]; if (b) o.push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); else o.push(0, 0, 0, 1); }
    r[s.i] = o.map(function (x) { return Math.round(x * 1000) / 1000; }); }
  function replayApply(v) {
    var t = R.lastT; if (t == null) return; var Fh = (v.rep && v.rep.F) || (v._gsRun && v._gsRun.F) || v._hlF135; if (!Fh || !Fh.length) return;
    var lo = 0, hi = Fh.length - 1; while (lo < hi) { var md = (lo + hi) >> 1; if (Fh[md].t < t) lo = md + 1; else hi = md; } var fr = Fh[lo]; if (lo > 0 && Math.abs(Fh[lo - 1].t - t) < Math.abs(fr.t - t)) fr = Fh[lo - 1];
    if (!fr || !fr.r135) return; T3();
    for (var i in fr.r135) { var o = fr.r135[i], p = v.pl[i], bb = bones(p); if (!bb) continue; p.quaternion.set(o[0], o[1], o[2], o[3]); p.position.y = o[4];
      for (var n = 0; n < BONES.length; n++) { var b = bb[BONES[n]]; if (b) b.quaternion.set(o[5 + n * 4], o[6 + n * 4], o[7 + n * 4], o[8 + n * 4]); } LG.replayApplied = (LG.replayApplied || 0) + 1; }
  }
  R.pracShow = function (v, i) {  /* practice: skaters are parked off the rink; show this one on the ice in front of the goalie while it ragdolls */
    var p = v.pl[i]; if (!p) return; if (!R.pracHome) R.pracHome = {}; if (!R.pracHome[i]) R.pracHome[i] = p.position.clone();
    var g = v.pl[0] && v.pl[0].position; p.position.x = g ? g.x - .22 : 1.5; p.position.z = .5; p.visible = true; var k = p.userData.sk; if (k && k.m) k.m.visible = true; };
  R.force = function (v, i, str) { if (/practice/.test(location.pathname)) R.pracShow(v, i); return start(v, i, null, str || 1.5, [Math.random() - .5, (Math.random() - .5)]); };
  function install() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || !R3.prototype.render || !THREE) return false; if (R3.prototype._rag135) return true; R3.prototype._rag135 = 1;
    if (R3.H118 && R3.H118.frameAt) { var oF = R3.H118.frameAt; R3.H118.frameAt = function (Fh, t) { R.lastT = t; R.Fh = Fh; return oF.apply(this, arguments); }; }
    R.before186 = function (v, st, dt) {
      if (!st || !v) return;
      var activeNew = false;
      for (var i in R.active) if (R.active[i].ko186) activeNew = true;
      var F0 = st.ft;
      var newKO = F0 && F0.v181 && F0.ph === 'end' && F0.why === 'ko' && F0.w >= 0 && !/[?&]fko=0(?:&|#|$)/.test(Q);
      if ((!activeNew && !newKO) || v.rep || v._gsRun || (v._sr && v._sr.phase === 'play')) return;
      try { liveStep(v, st, Math.min(.05, dt || .016)); v._rag186done = true; }
      catch (e) { if (!LG.err) { LG.err = String(e && e.stack || e); try { console.error('[rag186]', e); } catch (x) { } } }
    };
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      this._rag186done = false;
      var r = oR.apply(this, arguments);
      if (this._rag186done) { this._rag186done = false; return r; }
      try { var replaying = !!(this.rep || this._gsRun || (this._sr && this._sr.phase === 'play'));
        if (replaying) replayApply(this); else if (st) liveStep(this, st, Math.min(.05, dt || .016));
      } catch (e) { if (!LG.err) { LG.err = String(e && e.stack || e); try { console.error('[rag135]', e); } catch (x) { } } }
      return r; };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 200) clearInterval(iv); }, 50); }
  // practice button
  if (/practice/.test(location.pathname)) { var add = function () { var box = D.getElementById('gm125') || D.body; if (D.getElementById('rag135btn')) return true; if (!D.getElementById('gm125')) return false;
      var e = D.createElement('button'); e.textContent = 'Ragdoll a skater'; e.id = 'rag135btn'; e.style.cssText = 'padding:6px 9px;border-radius:12px;border:1px solid #ffd24a;background:#1a2340;color:#fff;font:700 13px system-ui;margin:3px';
      e.addEventListener('click', function (ev) { ev.stopPropagation(); var v = B._r3 || (root.BHP && root.BHP.R3) || root.R3; if (!v) return; var c = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11]; R.prac = ((R.prac || 0) + 1) % c.length; R.force(v, c[R.prac], 1.5); });
      box.appendChild(e); return true; };
    var tries = 0, iv2 = setInterval(function () { add(); if (++tries > 240) clearInterval(iv2); }, 250); D.addEventListener('click', function () { setTimeout(add, 50); }, true); }   /* the goalie-moves panel rebuilds its buttons when opened, so re-add */
})(window);


/* ---- bh136_v09141.js ---- */
/* v0.9.136 goalie SLAP CLEAR playback (view side) + registry + practice button.
   Plays anim/goalie_v02/goalie_slap_v09136.json (24 f @ 24 fps) on the goalie of team st.sl136[1] when the serial st.sl136[0] changes
   (sim side, sim_v09136.js). Blends in over 3 frames, blends out over the last 4 frames (f21-24, "blend out any time after impact").
   Practice: Bubble.slapPlay136(team) plays it on a goalie. Cost: only while a clip is playing, ~63 bones. */
(function (root) {
  var D = root.document, B = root.Bubble, T = root.THREE; if (!B || !T || B._bh136) return; B._bh136 = 1;
  var LG = B.log136 = B.log136 || {};
  var MV = null, NAMES = null, NB = 0;
  fetch('anim/goalie_v02/goalie_slap_v09136.json?b=9136').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) { if (j && j.slap) { MV = j; NAMES = j.bones; NB = NAMES.length; } });
  function nlerp(a, b, u, out) { for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, x = 0, q;
      for (q = 0; q < 4; q++) { out[o + q] = a[o + q] + (s * b[o + q] - a[o + q]) * u; x += out[o + q] * out[o + q]; } x = 1 / Math.sqrt(x || 1); for (q = 0; q < 4; q++) out[o + q] *= x;
      for (q = 4; q < 7; q++) out[o + q] = a[o + q] + (b[o + q] - a[o + q]) * u; } return out; }
  var _q = null;
  B.slapPlay136 = function (team) { B._slapReq136 = { t: team == null ? -1 : team }; };
  function tick(v, st, dt) {
    if (!MV || !v.pl) return; if (!_q) _q = new T.Quaternion();
    var seen = v._sl136 || (v._sl136 = { n: -1, act: {} });
    var ev = st && st.sl136;
    if (ev && ev[0] !== seen.n) { if (seen.n >= 0 || ev[0] === 1) { for (var tt = 0; tt < 2; tt++) if (ev[1] < 0 || ev[1] === tt) seen.act[tt] = { e: 0 }; } seen.n = ev[0]; }
    if (B._slapReq136) { var rq = B._slapReq136; B._slapReq136 = null; for (var t2 = 0; t2 < 2; t2++) if (rq.t < 0 || rq.t === t2) seen.act[t2] = { e: 0 }; LG.prac = (LG.prac || 0) + 1; }
    var C = MV.slap.frames, n = C.length;
    for (var t = 0; t < 2; t++) { var A = seen.act[t]; if (!A) continue; var i = t * 6, p = v.pl[i], k = p && p.userData && p.userData.sk;
      A.e += dt; var fi = 1 + A.e * 24;
      if (fi >= n || !k || !k.gk || !k.gk.b) { delete seen.act[t]; continue; }
      var w = Math.min(1, (fi - 1) / 3 + .34); if (fi > n - 4) w = Math.min(w, Math.max(0, (n - fi) / 4));
      var cur = A.buf || (A.buf = new Float32Array(NB * 7)), f = Math.max(0, Math.min(n - 1, fi - 1)), i0 = Math.floor(f); nlerp(C[i0], C[Math.min(n - 1, i0 + 1)], f - i0, cur);
      var g = k.gk;
      for (var bi = 0, o = 0; bi < NB; bi++, o += 7) { var b = g.b[NAMES[bi]]; if (!b) continue; _q.set(cur[o], cur[o + 1], cur[o + 2], cur[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); b.quaternion.slerp(_q, w);
        b.position.set(b.position.x + (cur[o + 4] - b.position.x) * w, b.position.y + (cur[o + 5] - b.position.y) * w, b.position.z + (cur[o + 6] - b.position.z) * w); }
      k.mm.updateMatrixWorld(true); A.fi = fi; LG.frames = (LG.frames || 0) + 1;
    }
  }
  B.slapTick136 = tick;
  function install() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || !R3.prototype.render) return false; if (R3.prototype._bh136) return true; R3.prototype._bh136 = 1;
    var oR = R3.prototype.render; R3.prototype.render = function (st, dt, opt) { var r = oR.apply(this, arguments);
      try { var t0 = performance.now(); tick(this, st, Math.min(.05, dt || .016)); var c = performance.now() - t0; LG.msAvg = (LG.msAvg || 0) * .98 + c * .02; } catch (e) { if (!LG.viewErr) LG.viewErr = String(e && e.stack || e); }
      return r; };
    return true; }
  if (!install()) { var m = 0, iv = setInterval(function () { if (install() || ++m > 200) clearInterval(iv); }, 50); }
  function reg() { var R = B.GKCLIPS; if (!R || !R.add) return false; R.add({ name: 'slapclear', label: 'Slap clear', play: function (v, team) { B.slapPlay136(team == null ? -1 : team); } }); return true; }
  var rn = 0, ri = setInterval(function () { if (reg() || ++rn > 80) clearInterval(ri); }, 250);
  if (/practice/.test(location.pathname)) { var add = function () { var box = D.getElementById('gm125'); if (!box || D.getElementById('slap136btn')) return;
      var e = D.createElement('button'); e.textContent = 'Slap clear'; e.id = 'slap136btn'; e.style.cssText = 'padding:6px 9px;border-radius:12px;border:1px solid #ffd24a;background:#1a2340;color:#fff;font:700 13px system-ui;margin:3px';
      e.addEventListener('click', function (ev) { ev.stopPropagation(); var v = B._r3 || root.R3, S = v && (v.sim || v.S || (root.BHP && root.BHP.sim));
        if (S && B.slapStart136 && !S.slp136) B.slapStart136(S, 0, 0); else B.slapPlay136(0); });
      box.appendChild(e); };
    setInterval(add, 250); D.addEventListener('click', function () { setTimeout(add, 50); }, true); }
})(window);


/* ---- bh137_v09141.js ---- */
/* v0.9.137
   1 highlight cards: stay up until a tap (solo) / skip vote (2+ phones), mini replays loop, spread out (cardhold 0 = until tap, cardspread 1). (card layout/loop in bh126_v09137.js)
   2 haptics: event buzzes routed straight to the native vibrate (the 117 filter silenced every call not marked "ours", which included the Test buzz button),
     feelable pulses (hapk scales length), double pulse on possession gain / grabbing a puck carrier, glove catch buzz, throttle, ?hapdebug=1 overlay + call log with return values.
     Dials: hapgain 1, hapcatch 1, hapk 1.
   3 knocked-down skaters: half transparent, soft gray/team-colour flash while out. Dials: kotrans .5, koflash 1.2 (Hz).
   Cost: see report. */
(function (root) {
  'use strict';
  var D = root.document, B = root.Bubble, T = root.THREE; if (!B || B._bh137) return; B._bh137 = 1;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F137 = B.F137 || {};
  var DEF = { cardhold: 0, cardspread: 1, hapgain: 1, hapcatch: 1, hapk: 1, hapthr: .12, ko: 1, kotrans: .5, koflash: 1.2, hapdebug: /[?&]hapdebug=1/.test(Q) ? 1 : 0 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  Object.defineProperty(F, 'cardhold137', { get: function () { return F.cardhold; } });
  var LG = B.log137 = B.log137 || {};
  var isPad = /pad/.test(location.pathname);
  function now() { return performance.now(); }

  // ======================= 2. haptics =======================
  var nav = root.navigator, H = B.HAP137 = { log: [], last: -1e9, busyUntil: 0, native: null };
  // native vibrate = the browser's own function. Earlier layers wrapped navigator.vibrate; the 117 wrapper drops calls that are not its own ("ours")
  // unless hapother=1, and it captured the native function, so calls that pass it reach the device. We call the native function directly.
  (function () { try { H.native = nav && typeof nav.vibrate === 'function' ? nav.vibrate.bind(nav) : null; } catch (e) { H.native = null; } })();
  function uaStr() { var ua = nav && nav.userActivation; return ua ? (ua.isActive ? 'active' : 'inactive') + (ua.hasBeenActive ? '+been' : '') : 'nua'; }
  function flash(txt, ok) { if (!(F.hapdebug > 0)) return; var d = D.getElementById('hapdbg137');
    if (!d) { d = D.createElement('div'); d.id = 'hapdbg137'; d.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:2147483000;pointer-events:none;font:800 13px monospace;color:#111;background:#ffd24a;padding:6px 10px;border-radius:10px;opacity:0;transition:opacity .15s;max-width:90vw;text-align:center'; (D.getElementById('rot') || D.body).appendChild(d); }
    d.textContent = txt; d.style.background = ok ? '#7dffb0' : '#ff7a7a'; d.style.opacity = 1; clearTimeout(d._t); d._t = setTimeout(function () { d.style.opacity = 0; }, 700); }
  H.buzz = function (kind, pat, force) {
    var t = now(), k = Math.max(.2, F.hapk || 1), p = pat.map(function (x, j) { return j % 2 ? Math.round(x) : Math.round(x * k); });
    var entry = [Math.round(t), kind, JSON.stringify(p), null, uaStr(), root.top !== root.self ? 'iframe' : 'top'];
    if (!force && t - H.last < (F.hapthr || .12) * 1000) { entry[3] = 'throttled'; LG.thr = (LG.thr || 0) + 1; }
    else if (!H.native) { entry[3] = 'no-api'; }
    else { var r = false, F117 = B.F117, prevO = F117 ? F117.hapother : null; if (F117) F117.hapother = 1; try { r = H.native(p); } catch (e) { r = 'err ' + e; } if (F117) F117.hapother = prevO; entry[3] = r; H.last = t; var dur = p.reduce(function (a, b) { return a + b; }, 0); H.busyUntil = t + dur; LG['buzz_' + kind] = (LG['buzz_' + kind] || 0) + 1; }
    H.log.push(entry); if (H.log.length > 40) H.log.shift();
    flash('BUZZ ' + kind + ' ' + JSON.stringify(p) + ' -> ' + entry[3] + ' (' + entry[4] + ', ' + entry[5] + ')', entry[3] === true);
    return entry[3];
  };
  // route the existing haptic players through H.buzz with feelable lengths
  function route() {
    if (B.hapPlay && !B.hapPlay._r137) { var o = B.hapPlay; var f = function (kind, mul) { if (!(mul > 0)) return false; var F121 = B.F121; if (F121 && !(F121.hap > 0)) return false;
        if (kind === 'lock') return H.buzz('gain', [34, 50, 34]);
        var P = { hit: [32, 20, 14], mate: [24], jar: [60, 30, 40] }[kind] || [32]; return H.buzz(kind, P); };
      f._r137 = 1; f._o = o; B.hapPlay = f; }
    if (B.hlockTick && !B.hlockTick._r137) { var g = function () { return H.buzz('gain', [34, 50, 34]); }; g._r137 = 1; B.hlockTick = g; }
    // Test buzz button + every other caller: log what the (wrapped) navigator.vibrate returns
    if (nav && nav.vibrate && !nav.vibrate._r137) { var w = nav.vibrate; var ww = function (p) { var r = w.apply(nav, arguments); var e = [Math.round(now()), 'nav.vibrate', JSON.stringify(p), r, uaStr(), root.top !== root.self ? 'iframe' : 'top']; H.log.push(e); if (H.log.length > 40) H.log.shift(); flash('CALL nav.vibrate ' + JSON.stringify(p) + ' -> ' + r + ' (' + e[4] + ')', r === true); return r; }; ww._r137 = 1; try { nav.vibrate = ww; } catch (e) { } }
    // Test buzz: call native directly so the 117 filter cannot swallow it
    var F129 = B.F129; if (F129 && F129.testBuzz && !F129.testBuzz._r137) { var tb = function (pat) { return H.buzz('test', pat || [60, 60, 120], true); }; tb._r137 = 1; F129.testBuzz = tb; }
    return !!(B.hapPlay && B.hapPlay._r137);
  }
  var rn = 0, ri = setInterval(function () { route(); if (++rn > 100) clearInterval(ri); }, 100);

  // extra events: grabbing/selecting a skater who has the puck is covered by the lock rule (held changes to the carrier);
  // glove catch / save by MY goalie: st.ev 'glove' (and padsave) while the puck is held by a goalie of my team.
  function myTeam(v, opt) { var h = opt && opt.held != null ? opt.held : -1; if (h >= 0) return h < 6 ? 0 : 1; if (v.V && v.V.team != null && isPad) return v.V.team; return -1; }
  function hapEvents(v, st, opt) {
    var E = v._h137 = v._h137 || { ev: null, c: -1, h: -1 };
    var ev = st.ev;
    if (ev && ev !== E.ev) { if (ev === 'glove' || ev === 'padsave' || ev === 'save') { var mt = myTeam(v, opt), c = st.c;
        if (F.hapcatch > 0 && (mt < 0 || c < 0 || (c < 6 ? 0 : 1) === mt)) H.buzz(ev === 'glove' ? 'glove' : 'save', ev === 'glove' ? [45, 40, 25] : [36]); } }
    E.ev = ev;
    // grabbing a skater who already has the puck (selection change onto the carrier)
    var h = opt && opt.held != null ? opt.held : -1;
    if (h >= 0 && h !== E.h && st.c === h && F.hapgain > 0) H.buzz('grabcarrier', [34, 50, 34]);
    E.h = h;
  }

  // ======================= 1. cards: dismiss by tap / vote =======================
  var CV = { mine: 0, base: null, serial: 0, shownAt: 0, cur: null, votes: {} };
  function phones() { try { if (B.phones134) return B.phones134(); } catch (e) { } return 1; }
  function whOf(st) { return st && st.wh || 0; }
  function cardSerial(st) { return 137000 + (whOf(st) % 800); }   // shared across devices: same whistle -> same vote serial
  function sendCardVote(st) { var s = cardSerial(st), sim = root.BHP && root.BHP.sim;
    if (sim) { try { sim.input(0, { t: 'rskip131', s: s }, 0); } catch (e) { } return; }
    var c = root.BHP && root.BHP.pad; if (c && c.send) { try { c.send({ t: 'rskip131', s: s }); } catch (e) { } } }
  var lastSt = null;
  function cardsOn() { return !!(B.cards126 && B.cards126.active() && F.cardhold === 0); }
  function cardsNet() {
    if (!cardsOn()) { CV.cur = null; return; }
    var C = B.cards126.get(); if (CV.cur !== C) { CV.cur = C; CV.mine = 0; CV.shownAt = now(); }
    var need = phones(); if (need < 2 || !lastSt) return;
    var sk = lastSt.skv131; if (sk && sk[0] === cardSerial(lastSt) && sk[1] >= need) { B.cards126.hide(); LG.cardVoteAll = (LG.cardVoteAll || 0) + 1; }
  }
  var down = null;
  D.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY, now()]; if (cardsOn() && CV.cur !== B.cards126.get()) { CV.cur = B.cards126.get(); CV.shownAt = now(); CV.mine = 0; } }, true);
  D.addEventListener('pointerup', function (e) {
    if (!down) return; var d0 = down; down = null; if (!cardsOn()) return;
    var t = e.target; if (t && t.closest && t.closest('button,input,a,#deck130')) return;
    if (Math.hypot(e.clientX - d0[0], e.clientY - d0[1]) > 12 || now() - d0[2] > 350) return;
    if (now() - CV.shownAt < 450) return;   // ignore the tap that ended the replay / a stray touch right as the cards pop
    if (phones() >= 2) { if (!CV.mine) { CV.mine = 1; sendCardVote(lastSt); LG.cardVote = (LG.cardVote || 0) + 1; } return; }
    B.cards126.hide(); LG.cardTap = (LG.cardTap || 0) + 1;
  }, true);

  // ======================= 3. knocked-down look =======================
  var GRAY = T ? new T.Color(0.55, 0.55, 0.55) : null;
  function mats(p) { if (p._ko137m) return p._ko137m; var L = []; p.traverse(function (m) { if ((m.isMesh || m.isSkinnedMesh) && m.material) { (Array.isArray(m.material) ? m.material : [m.material]).forEach(function (mm) { if (L.indexOf(mm) < 0) L.push(mm); }); } });
    // clone so shared materials are not changed for other skaters
    var map = new Map(); p.traverse(function (m) { if ((m.isMesh || m.isSkinnedMesh) && m.material) { var one = function (mm) { if (!map.has(mm)) { var c = mm.clone(); c.userData = Object.assign({}, mm.userData, { o137: { transparent: mm.transparent, opacity: mm.opacity, depthWrite: mm.depthWrite, color: mm.color ? mm.color.clone() : null } }); map.set(mm, c); } return map.get(mm); };
        m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material); } });
    p._ko137m = Array.from(map.values()); return p._ko137m; }
  function koRestore(p) { if (!p._ko137on || !p._ko137m) return; p._ko137m.forEach(function (m) { var o = m.userData.o137; m.transparent = o.transparent; m.opacity = o.opacity; m.depthWrite = o.depthWrite; if (o.color && m.color) m.color.copy(o.color); m.needsUpdate = true; }); p._ko137on = 0; LG.koEnd = (LG.koEnd || 0) + 1; }
  function koTick(v, st) {
    if (!v.pl || !st || !st.dn) return; var t = now() / 1000;
    for (var i = 0; i < v.pl.length && i < st.dn.length; i++) { var p = v.pl[i]; if (!p) continue; var out = F.ko > 0 && st.dn[i] > 0 && !(v.rep && v.rep.card);
      if (st.ft && st.ft.v181 && st.ft.ph === 'end' && st.ft.why === 'ko' && st.ft.w >= 0 &&
          i === (st.ft.w === 0 ? st.ft.b : st.ft.a) && !/[?&]fko=0(?:&|#|$)/.test(String(location.search || ''))) out = false;
      if (!out) { koRestore(p); continue; }
      var M = mats(p); if (!p._ko137on) { p._ko137on = 1; LG.koStart = (LG.koStart || 0) + 1; }
      var fl = .5 + .5 * Math.sin(t * Math.PI * 2 * (F.koflash || 1.2)), a = Math.max(.05, Math.min(1, F.kotrans));
      for (var j = 0; j < M.length; j++) { var m = M[j], o = m.userData.o137; m.transparent = true; m.opacity = a * (o.opacity != null ? o.opacity : 1); m.depthWrite = true;
        if (o.color && m.color) m.color.copy(o.color).lerp(GRAY, 1 - fl); }
    }
  }

  function install() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || !R3.prototype.render) return false; if (R3.prototype._bh137) return true; R3.prototype._bh137 = 1;
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try { if (st) lastSt = st; var t0 = performance.now();
        if (st && !this.rep) { hapEvents(this, st, opt); koTick(this, st); } else if (this.rep && this.pl && st) { /* keep KO look during replays of live state */ koTick(this, st); }
        cardsNet();
        var c = performance.now() - t0; LG.ms = (LG.ms || 0) * .98 + c * .02;
      } catch (e) { if (!LG.err) { LG.err = String(e && e.stack || e); try { console.error('[bh137]', e); } catch (x) { } } }
      return r; };
    return true; }
  if (!install()) { var m = 0, iv = setInterval(function () { if (install() || ++m > 200) clearInterval(iv); }, 50); }
})(window);


/* ---- bh140_v09141.js ---- */
/* v0.9.140 GOALIE ALIVE BETWEEN SHOTS (view side, procedural, added on top of the current goalie pose after gkPose).
   Scaled by the goalie's lateral speed along his line:
     idle (speed ~0): subtle weight shifts side to side, feet barely moving (gidle 1)
     slow drift: tiny steps (gshuffle 1)
     scuttle: real shuffle plus hip and shoulder twist (gshuffle, gtwist 1)
   Plus: shadow the puck angle (torso/hips turn slightly toward the puck, gshadow .6), react to cross-slot passes
   (puck moving fast across the slot -> lean/step toward it), small stance shifts and stick taps while ready.
   Not applied during save poses (mode >= 2 except 5), replays, fights, or when the goalie is a peg.
   Phones: goalies are kept as full rigged models on animation tiers 0-2 (gphone 1), so the layer shows on phones; tier 3 (all pegs) is left alone.
   Dials: galive 1, gidle 1, gshuffle 1, gtwist 1, gshadow .6, gcross 1, gtaps 1, gphone 1.
   Cost: ~10 bone rotations per goalie per frame, 2 goalies. */
(function (root) {
  var B = root.Bubble, T = root.THREE, R3 = root.Bubble3D; if (!B || !T || !R3 || B._bh140) return; B._bh140 = 1;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F140 = B.F140 || {}; var DEF = { galive: 1, gidle: 1, gshuffle: 1, gtwist: 1, gshadow: .6, gcross: 1, gtaps: 1, gphone: 1 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var LG = B.log140 = {};
  var _q = new T.Quaternion(), _e = new T.Euler();
  function rot(b, x, y, z) { if (!b) return; _e.set(x, y, z, 'XYZ'); _q.setFromEuler(_e); b.quaternion.multiply(_q); }
  function bones(k) { if (k._b140) return k._b140; var bb = (k.gk && k.gk.b) || {}; if (!bb.Hips) { bb = {}; (k.mm || k.m).traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); } k._b140 = bb; return bb; }
  function tick(v, st, dt) {
    if (!(F.galive > 0) || !v.pl || !st || v.rep) return;
    var rd = Math.min(.05, dt || .016);
    // phones: keep goalies rigged on tiers 0-2
    if (F.gphone > 0 && v.phone && v.avq && v.avq.tier < 3) for (var gi = 0; gi < 12; gi++) { var gp = v.pl[gi]; if (gp && gp.userData.sk && gp.userData.sk.gk && gp.userData.sk.pegged && B.TR[gi] && B.TR[gi].k === 'G') { v.avPeg(gp, false); LG.unpeg = (LG.unpeg || 0) + 1; } }
    for (var i = 0; i < 12 && i < v.pl.length; i++) {
      var p = v.pl[i], k = p && p.userData.sk; if (!k || !k.gk || k.pegged || !B.TR[i] || B.TR[i].k !== 'G') continue;
      if (v.ftIdx && v.ftIdx[i] != null) continue;
      var g = k.gk, mode = g.mode == null ? 1 : g.mode; if (mode >= 2 && mode !== 5) { if (k._a140) k._a140.save = 1; continue; }
      var bb = bones(k); if (!bb.Hips) continue;
      var A = k._a140 || (k._a140 = { pu: null, vx: 0, ph: Math.random() * 6, idle: Math.random() * 6, tap: 2 + Math.random() * 3, tapA: 0, shift: 3 + Math.random() * 4, shiftA: 0, px: null, cr: 0 });
      var team = B.TR[i].t, u = st.u ? st.u[i] : .5;
      if (A.pu == null) A.pu = u; var vel = (u - A.pu) / Math.max(1e-3, rd); A.pu = u;
      A.vx += (vel - A.vx) * (1 - Math.exp(-rd * 10)); var sp = Math.abs(A.vx);
      var live = !(st.pg) && !(st.pause > 0);
      // speed bands: idle < .03, drift .03-.25, scuttle > .25 (in u/s)
      var idleW = Math.max(0, 1 - sp / .05), drift = Math.min(1, Math.max(0, (sp - .02) / .2)), scut = Math.min(1, Math.max(0, (sp - .2) / .5));
      A.idle += rd * (1.1 + .4 * Math.sin(A.idle * .3));
      // idle weight shift
      var ws = Math.sin(A.idle) * .035 * F.gidle * idleW, ws2 = Math.sin(A.idle * .5 + 1) * .02 * F.gidle * idleW;
      rot(bb.Hips, 0, 0, ws); rot(bb.Spine1, 0, ws2, -ws * .5);
      if (idleW > .2) { var fb = Math.sin(A.idle * .5) * .012 * F.gidle * idleW; rot(bb.Foot_L, fb, 0, 0); rot(bb.Foot_R, -fb, 0, 0); }
      // steps / shuffle
      var amp = (drift * .05 + scut * .16) * F.gshuffle;
      if (amp > .002) { var freq = 1.6 + drift * 1.6 + scut * 3.2; A.ph += rd * freq * Math.PI * 2; }
      var s = Math.sin(A.ph), dir = A.vx >= 0 ? 1 : -1;
      if (amp > .002) {
        rot(bb.Thigh_L, s * amp, 0, dir * Math.max(0, s) * amp * .5);
        rot(bb.Thigh_R, -s * amp, 0, dir * Math.max(0, -s) * amp * .5);
        rot(bb.Shin_L, Math.max(0, -s) * amp * .8, 0, 0); rot(bb.Shin_R, Math.max(0, s) * amp * .8, 0, 0);
        rot(bb.Foot_L, -s * amp * .3, 0, 0); rot(bb.Foot_R, s * amp * .3, 0, 0);
        // twist: hips counter to shoulders, stronger when scuttling
        var tw = (drift * .03 + scut * .12) * F.gtwist;
        rot(bb.Hips, 0, s * tw * .6 * dir, 0); rot(bb.Spine2, 0, -s * tw, 0); rot(bb.Spine3, 0, -s * tw * .6, 0);
        rot(bb.Clavicle_L, 0, -s * tw * .4, 0); rot(bb.Clavicle_R, 0, -s * tw * .4, 0);
      }
      // shadow the puck angle: puck offset across from goalie -> turn torso toward it
      if (F.gshadow > 0 && st.p) {
        var G = null; try { G = [p.position.z, p.position.x]; } catch (e) {}
        var gx = st.u ? null : null;
        var across = 0; // rink x of puck relative to goalie: estimate from world z
        across = st.p[0] - (0.5 + (u - .5) * 0); 
        var gpos = null; if (st.px && st.px[i]) gpos = st.px[i];
      }
      if (F.gshadow > 0 && st.p) {
        var gxp = p.position.z; // rink x = world z
        var rel = st.p[0] - gxp; var depth = Math.abs(st.p[1] - (team ? 2 : 0));
        var ang = Math.atan2(rel, Math.max(.15, depth * .0 + Math.abs((team ? 2 - st.p[1] : st.p[1])) ));
        ang = Math.max(-.6, Math.min(.6, ang)) * F.gshadow * (team ? -1 : 1);
        A.sh = (A.sh || 0) + (ang - (A.sh || 0)) * (1 - Math.exp(-rd * 4));
        rot(bb.Spine1, 0, A.sh * .25, 0); rot(bb.Spine3, 0, A.sh * .3, 0); rot(bb.Neck, 0, A.sh * .3, 0);
      }
      // cross-slot pass: puck moving fast across the rink while in the offensive half near this goalie
      if (F.gcross > 0 && st.p && st.v) {
        var vx = st.v[0], inHalf = team ? st.p[1] > 1.2 : st.p[1] < .8;
        if (live && inHalf && Math.abs(vx) > .8 && Math.abs(vx) > Math.abs(st.v[1] || 0) * .8) A.cr = Math.min(1, A.cr + rd * 6); else A.cr = Math.max(0, A.cr - rd * 2);
        if (A.cr > .01) { var cd = vx >= 0 ? 1 : -1; rot(bb.Spine2, 0, 0, -cd * .06 * A.cr * F.gcross); rot(bb.Hips, 0, cd * .08 * A.cr * F.gcross, 0); rot(bb.Thigh_L, 0, 0, cd * .05 * A.cr); rot(bb.Thigh_R, 0, 0, cd * .05 * A.cr); LG.cross = (LG.cross || 0) + 1; }
      }
      // stance shifts and stick taps while ready
      if (F.gtaps > 0 && live) {
        A.shift -= rd; if (A.shift <= 0) { A.shift = 3 + Math.random() * 5; A.shiftA = .5; }
        if (A.shiftA > 0) { A.shiftA -= rd; var sa = Math.sin(Math.max(0, A.shiftA) / .5 * Math.PI) * .03 * (1 - scut); rot(bb.Hips, sa * .5, 0, sa); }
        A.tap -= rd; if (A.tap <= 0) { A.tap = 2.5 + Math.random() * 4; A.tapA = .35; LG.taps = (LG.taps || 0) + 1; }
        if (A.tapA > 0) { A.tapA -= rd; var ta = Math.abs(Math.sin(Math.max(0, A.tapA) / .35 * Math.PI * 2)) * .12; rot(bb.CTRL_stick, ta, 0, 0); rot(bb.LowerArm_R, ta * .4, 0, 0); }
      }
      LG.frames = (LG.frames || 0) + 1;
      (k.mm || k.m).updateMatrixWorld(true);
    }
  }
  function install() {
    if (!R3.prototype.gkPose || R3.prototype._bh140) return !!R3.prototype._bh140; R3.prototype._bh140 = 1;
    var o = R3.prototype.gkPose;
    R3.prototype.gkPose = function (st, dt) { var r = o.apply(this, arguments); var t0 = performance.now(); try { tick(this, st, dt); } catch (e) { if (!LG.err) LG.err = String(e && e.stack || e); } LG.ms = (LG.ms || 0) * .95 + (performance.now() - t0) * .05; return r; };
    return true;
  }
  var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 200);
})(window);


/* ---- gktoss_v09141_b8.js ---- */
/* v0.9.141 b8 GOALIE SHOULDER TOSS + PLAYER TOSSED OVER NET + UPSIDE-DOWN AIRBORNE RAGDOLL + NO REFEREE
   From Justin's two Blender animations (exported from read-only copies):
   - Hockey_Goalie__LeftSpinningRoundhouseKick2.blend -> anim/goalie_v02/goalie_toss_v09141_b8.json (f1-18 @ 24 fps)
     f1 ready stance, f5 crouched shoulder forward stick back, f11 full overhead toss, f14 recovery, f18 ready stance.
   - Hockey_Pose_TossedOver_v01.blend -> anim/poses_rig014_v01/player_tossed_v09141_b8.json (f1-6 @ 24 fps; scene 1-10 holds f6)
     f1 gut on goalie shoulder, f4 inverted lift, f6 airborne upside-down over net -> ragdoll handoff.
   Sync: goalie f5..10 maps 1:1 to player f1..6. At player f6 (goalie f10), skater hands off to upside-down airborne ragdoll
   preserving upward/backward momentum over the back of the net, bouncing off glass/boards, landing on ice, and scrambling back to his peg.
   Puck: if tossed player has the puck, goalie catches it in his glove or knocks it away hard (gktosspuck: 0=50/50 mix, 1=glove, 2=knock).
   Trigger: opposing skater rushes into goalie's face / close to net at closing speed >= gktossthr (default 0.42 rink u/s). Slow contact does not trigger.
   Also hides the floating referee across TV, phone, practice, and replays (other characters and bar crowd unchanged).
   Dials (?name= & practice sliders): gktoss 1, gktossfreq 1, gktossthr .42, gktossspd 1, gktossbl 2, gktosspow 1, gktosspuck 0.
   Cost: idle ~10 distance checks/frame (<0.01 ms); active toss ~63 bone slerps + 11 spring ragdoll bones (<0.1 ms/frame). */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, API = root.BH994, THREE = root.THREE;
  if (!R3 || !B || !API || !THREE || R3.prototype._gktoss8) return;
  R3.prototype._gktoss8 = 1;

  // Remove floating referee everywhere (TV, phone, practice, live play, replays)
  R3.prototype.refStep = function () {
    if (this.ref && this.ref.g) this.ref.g.visible = false;
  };

  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }

  var F = B.F141T = {
    gktoss: qn('gktoss', 1),
    gktossfreq: qn('gktossfreq', 0.87),   // v0.9.160: ~13% less frequent on routine rushes; hard rushes & checks still toss
    gktossthr: qn('gktossthr', 0.42),
    gktossspd: qn('gktossspd', 1),
    gktossbl: qn('gktossbl', 2),
    gktosspow: qn('gktosspow', 1),
    gktosspuck: qn('gktosspuck', 0),
    gktossdist: qn('gktossdist', 0.115),
    gktosslat: qn('gktosslat', 0.095),
    gktosscd: qn('gktosscd', 1.6),
    log: {
      loadedG: 0, loadedP: 0, start: 0, solo: 0, pair: 0, live: 0, slowSkip: 0,
      handoff: 0, overNet: 0, boardBounce: 0, landed: 0, scramble: 0, done: 0,
      puckGlove: 0, puckKnock: 0, lastPair: null
    }
  };

  var DG = null, DP = null, NBG = 0, NBP = 0, NAMESG = null, NAMESP = null;
  fetch('anim/goalie_v02/goalie_toss_v09141_b8.json?b=91418')
    .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (j) { if (!j || !j.frames) return; DG = API.tossG8 = j; NAMESG = j.bones; NBG = NAMESG.length; F.log.loadedG = j.frames.length; });
  fetch('anim/poses_rig014_v01/player_tossed_v09141_b8.json?b=91418')
    .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (j) { if (!j || !j.frames) return; DP = API.tossP8 = j; NAMESP = j.bones; NBP = NAMESP.length; F.log.loadedP = j.frames.length; });

  function nlerp(a, b, u, out) {
    for (var o = 0; o < a.length; o += 7) {
      var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, x = 0, k;
      for (k = 0; k < 4; k++) { out[o + k] = a[o + k] + (s * b[o + k] - a[o + k]) * u; x += out[o + k] * out[o + k]; }
      x = 1 / Math.sqrt(x || 1);
      for (k = 0; k < 4; k++) out[o + k] *= x;
      for (k = 4; k < 7; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * u;
    }
    return out;
  }
  function clipPose(C, fi, out) {
    var n = C.length - 1, f = Math.max(0, Math.min(n, fi - 1)), i0 = Math.floor(f);
    return nlerp(C[i0], C[Math.min(n, i0 + 1)], f - i0, out);
  }
  function sampleDisp(disp, fi) {
    var n = disp.length - 1, f = Math.max(0, Math.min(n, fi - 1)), i0 = Math.floor(f), i1 = Math.min(n, i0 + 1), u = f - i0;
    return [
      disp[i0][0] + (disp[i1][0] - disp[i0][0]) * u,
      disp[i0][1] + (disp[i1][1] - disp[i0][1]) * u,
      disp[i0][2] + (disp[i1][2] - disp[i0][2]) * u
    ];
  }

  function simOf() { return (root.BHT && root.BHT.sim) || (root.PRAC && root.PRAC.sim) || (root.BHP && root.BHP.sim) || (B.MENU141 && B.MENU141.sim) || null; }
  function oppSkaterFor(team) {
    var TR = B.TR || [], opp = 1 - team;
    for (var i = 0; i < TR.length; i++) if (TR[i] && TR[i].t === opp && TR[i].k === 'C') return i;
    for (var j = 0; j < TR.length; j++) if (TR[j] && TR[j].t === opp && TR[j].k !== 'G') return j;
    return opp === 1 ? 9 : 3;
  }
  function boneMapSk(k) {
    var bb = (k.lb && k.lb.b) || k.r14b || k._tb8;
    if (!bb && (k.m || k.mm)) {
      bb = {};
      (k.m || k.mm).traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; });
      k._tb8 = bb;
    }
    return bb;
  }

  API.tossPlay = function (team) {
    API.tossReq = { mode: 'solo', t: team == null ? 0 : team };
    return true;
  };
  API.tossPair = function (team, opts) {
    opts = opts || {};
    API.tossReq = {
      mode: 'pair',
      t: team == null ? 0 : team,
      skater: opts.skater != null ? opts.skater : null,
      withPuck: opts.withPuck != null ? !!opts.withPuck : true,
      puckMode: opts.puckMode != null ? opts.puckMode : null
    };
    return true;
  };

  var TOSSED = API.tossed8 = {};
  var prevPos = {};
  var gkCool = {};
  var M2R = 0.0591;
  var RAG_BONES = ['Spine1', 'Spine3', 'Neck', 'UpperArm_L', 'LowerArm_L', 'UpperArm_R', 'LowerArm_R', 'Thigh_L', 'Shin_L', 'Thigh_R', 'Shin_R'];
  var RAG_LIM = { Spine1: [.55, .45], Spine3: [.5, .45], Neck: [.65, .7], UpperArm_L: [2.0, 1.2], UpperArm_R: [2.0, 1.2], LowerArm_L: [2.3, .3], LowerArm_R: [2.3, .3], Thigh_L: [1.6, .6], Thigh_R: [1.6, .6], Shin_L: [2.2, .2], Shin_R: [2.2, .2] };
  var HINGE = { LowerArm_L: -1, LowerArm_R: -1, Shin_L: -1, Shin_R: -1 };
  var _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _ax = new THREE.Vector3();

  function getPos(st, idx) {
    var tr = B.TR && B.TR[idx];
    if (!tr) return null;
    var u = (st && st.u && st.u[idx] != null) ? st.u[idx] : 0.5;
    var p = B.pos(tr, u);
    var o = st && st.o && st.o[idx];
    return [p[0] + (o ? o[0] : 0), p[1] + (o ? o[1] : 0), p[0], p[1]];
  }

  function handlePuck(sim, gi, si, sx, face, forceMode) {
    if (!sim) return null;
    var hasPuck = (sim.c === si) || (forceMode != null);
    if (!hasPuck && sim.p) {
      var gq = getPos(sim, gi);
      if (gq && Math.hypot(sim.p[0] - gq[0], sim.p[1] - gq[1]) < 0.085 && sim.c < 0) hasPuck = true;
    }
    if (!hasPuck) return null;
    var pm = forceMode != null ? forceMode : F.gktosspuck;
    var choice = pm === 1 ? 'glove' : pm === 2 ? 'knock' : (Math.random() < 0.5 ? 'glove' : 'knock');
    if (choice === 'glove') {
      sim.c = gi; sim.hold = 0; sim.v = [0, 0]; sim.vz = 0; sim.z = 0.04;
      sim.cool = si; sim.coolT = 0.55;
      F.log.puckGlove++;
    } else {
      var side = sx >= 0.5 ? 1 : -1;
      sim.c = -1;
      sim.v = [side * 1.85, face * 2.15];
      sim.vz = 0.48;
      sim.cool = si; sim.coolT = 0.55;
      F.log.puckKnock++;
    }
    return choice;
  }

  function startPair(v, st, sim, gi, team, si, kind, opts) {
    var gp = getPos(sim || st, gi);
    var gx = gp ? gp[0] : 0.5;
    var gy = gp ? gp[1] : (team === 0 ? 1.83 : 0.17);
    var face = gy < 1 ? 1 : -1;
    var cx = gx;
    var cy = gy + face * 0.032;
    var sp0 = getPos(sim || st, si);
    var startX = sp0 ? sp0[0] : cx;
    var startY = sp0 ? sp0[1] : (cy + face * 0.085);
    var isPrac = /practice/.test(location.pathname);

    if (kind === 'pair') {
      startX = cx;
      startY = cy + face * 0.085;
      if (isPrac && v.pl && v.pl[si]) {
        v.pl[si].visible = true;
        var skm = v.pl[si].userData && v.pl[si].userData.sk;
        if (skm && skm.m) skm.m.visible = true;
      }
      if (opts && opts.withPuck && sim) {
        sim.c = si; sim.hold = 0; sim.v = [0, 0]; sim.vz = 0; sim.z = 0;
        sim.p = [startX, startY - face * 0.02];
      }
    }

    var rec = {
      gi: gi, si: si, team: team, face: face, kind: kind,
      phase: 'approach',
      cx: cx, cy: cy, sx0: startX, sy0: startY,
      rx: startX, ry: startY, h: 0,
      vx: 0, vy: 0, vz: 0,
      gf: 1, pf: 1, t: 0, ragT: 0, landT: 0, scramT: 0,
      puckDone: 0, puckOutcome: null, puckMode: opts && opts.puckMode != null ? opts.puckMode : null,
      overNet: false, boardBounce: false, landed: false,
      peakH: 0, minY: startY, maxY: startY,
      spinAng: 0, spinRate: 7.4, rollAng: 0, rollRate: 0,
      bones: null, buf: null, scramStart: null
    };
    TOSSED[si] = rec;
    F.log.lastPair = {
      gi: gi, si: si, team: team, kind: kind, overNet: false, boardBounce: false,
      landed: false, peakH: 0, puckOutcome: null, done: false
    };
    if (sim) {
      sim.dn = sim.dn || [];
      sim.dn[si] = Math.max(sim.dn[si] || 0, 2.6);
      if (sim.koff) sim.koff[si] = 1;
    }
    return rec;
  }

  // ---------- 1. Goalie pose & live collision trigger ----------
  var oGk = R3.prototype.gkPose;
  R3.prototype.gkPose = function (st, dt) {
    var r = oGk ? oGk.apply(this, arguments) : undefined;
    try {
      if (!DG || !this.pl) return r;
      var rd = Math.min(0.05, Math.max(0, dt || 0));
      var now = this.clock || 0;
      var sim = simOf();
      var sst = sim || st;
      var live = !this.rep && sst && !sst.pg;

      if (live && rd > 1e-4) {
        for (var s0 = 0; s0 < 12; s0++) {
          if (!B.TR[s0] || B.TR[s0].k === 'G') continue;
          var sp = getPos(sst, s0);
          if (!sp) continue;
          var pv = prevPos[s0];
          if (pv && now - pv[2] > 1e-4 && now - pv[2] < 0.25) {
            var ddt = now - pv[2];
            var jdist = Math.hypot(sp[0] - pv[0], sp[1] - pv[1]); if (jdist > 0.22) { prevPos[s0] = [sp[0], sp[1], now, 0, 0]; continue; } var vx = (sp[0] - pv[0]) / ddt, vy = (sp[1] - pv[1]) / ddt;
            pv[3] = pv[3] != null ? pv[3] * 0.55 + vx * 0.45 : vx;
            pv[4] = pv[4] != null ? pv[4] * 0.55 + vy * 0.45 : vy;
            pv[0] = sp[0]; pv[1] = sp[1]; pv[2] = now;
          } else {
            prevPos[s0] = [sp[0], sp[1], now, 0, 0];
          }
        }
      }

      for (var i = 0; i < this.pl.length; i++) {
        var k = this.pl[i] && this.pl[i].userData && this.pl[i].userData.sk;
        if (!k || !k.gk || !k.gk.b || !k.mm) continue;
        var g = k.gk, T = g.t8 || (g.t8 = { on: 0 }), team = i < 6 ? 0 : 1;
        var req = API.tossReq && (API.tossReq.t < 0 || API.tossReq.t === team) ? API.tossReq : null;
        var kickOn = g.k6 && g.k6.on;
        var snapOn = g.s122 && g.s122.on;

        if (!T.on && (req || (live && F.gktoss > 0 && F.gktossfreq > 0 && !kickOn && !snapOn && !(sst.dn && sst.dn[i] > 0) && now >= (gkCool[i] || 0)))) {
          var trig = false, kind = '', pairSi = -1, reqOpts = null;
          if (req) {
            trig = true; kind = req.mode; reqOpts = req;
            if (kind === 'pair') pairSi = req.skater != null ? req.skater : oppSkaterFor(team);
            API.tossReq = null;
          } else {
            var gp = getPos(sst, i);
            if (gp) {
              var gx = gp[0], gy = gp[1], face = gy < 1 ? 1 : -1;
              for (var s = 0; s < 12; s++) {
                if (!B.TR[s] || B.TR[s].k === 'G' || B.TR[s].t === team) continue;
                if (TOSSED[s] || (sst.dn && sst.dn[s] > 0)) continue;
                if (this.ftIdx && this.ftIdx[s] != null) continue;
                var pv2 = prevPos[s]; if (!pv2) continue;
                var sx = pv2[0], sy = pv2[1], svy = pv2[4] || 0;
                var dyF = (sy - gy) * face;
                var dx = Math.abs(sx - gx);
                var vToward = -svy * face;
                if (dyF > -0.025 && dyF < F.gktossdist && dx < F.gktosslat) {
                  var checking = !!(sst.sn && sst.sn[s] > 0);
                  var effSpeed = vToward + (checking ? 0.14 : 0);
                  if (effSpeed >= F.gktossthr) {
                    var tossP = (checking || effSpeed >= F.gktossthr * 1.45) ? 1 : F.gktossfreq;
                    if (Math.random() <= tossP) { trig = true; kind = 'live'; pairSi = s; break; }
                  } else if (vToward > 0.04 && dyF < 0.075) {
                    F.log.slowSkip++;
                  }
                }
              }
            }
          }
          if (trig) {
            T.on = 1; T.t = 0; T.fi = 1; T.kind = kind; T.preview = (kind !== 'live');
            T.pairSi = pairSi;
            gkCool[i] = now + F.gktosscd;
            F.log.start++;
            if (kind === 'solo') F.log.solo++;
            else if (kind === 'pair') F.log.pair++;
            else F.log.live++;
            if (pairSi >= 0 && DP) startPair(this, st, sim, i, team, pairSi, kind, reqOpts);
          }
        }

        if (!T.on) continue;
        if (this.rep && !T.preview) continue;   // v0.9.160: pause live toss during replay instead of killing or overriding it
        if (k.pegged || (this.ftIdx && this.ftIdx[i] != null)) { T.on = 0; continue; }

        T.t += rd;
        var spd = Math.max(0.25, F.gktossspd);
        T.fi = 1 + T.t * 24 * spd;
        var bl = Math.max(1e-3, F.gktossbl / 24 / spd), w = Math.min(1, T.t / bl);
        if (T.fi > 15.5) w = Math.min(w, Math.max(0, (18 - T.fi) / 2.5));
        if (T.fi >= 18) {
          T.on = 0;
          API.tossState = API.tossState || [];
          API.tossState[i] = { on: 0, fi: 18, kind: T.kind };
          continue;
        }
        API.tossState = API.tossState || [];
        API.tossState[i] = { on: 1, fi: +T.fi.toFixed(2), w: +w.toFixed(2), kind: T.kind, pairSi: T.pairSi };

        var cur = T.buf || (T.buf = new Float32Array(NBG * 7));
        clipPose(DG.frames, T.fi, cur);
        for (var bi = 0, o = 0; bi < NBG; bi++, o += 7) {
          var b = g.b[NAMESG[bi]]; if (!b) continue;
          _q.set(cur[o], cur[o + 1], cur[o + 2], cur[o + 3]);
          if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
          b.quaternion.slerp(_q, w);
          b.position.set(
            b.position.x + (cur[o + 4] - b.position.x) * w,
            b.position.y + (cur[o + 5] - b.position.y) * w,
            b.position.z + (cur[o + 6] - b.position.z) * w
          );
        }
        k.mm.updateMatrixWorld(true);
        if (T.pairSi >= 0 && TOSSED[T.pairSi]) TOSSED[T.pairSi].gf = T.fi;
      }
    } catch (e) {
      if (!F.err) { F.err = String((e && e.stack) || e); try { console.error('[b8 toss gk]', e); } catch (e2) {} }
    }
    return r;
  };

  // ---------- 2. Skater synchronized toss + airborne upside-down ragdoll + scramble (runs in place(), BEFORE gl.render!) ----------
  function initRagdollBones(bb, rec) {
    rec.bones = {};
    var seed = 1 + ((rec.si * 9173 + Math.round(rec.t * 1000)) % 2000000);
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    RAG_BONES.forEach(function (nm) {
      var b = bb && bb[nm]; if (!b) return;
      rec.bones[nm] = {
        q0: b.quaternion.clone(),
        a: [0, 0, 0],
        w: [(rnd() - 0.5) * 9, (rnd() - 0.5) * 5, (rnd() - 0.5) * 9]
      };
    });
  }

  function stepRagdollBones(bb, rec, dt, blend) {
    if (!bb || !rec.bones) return;
    for (var n = 0; n < RAG_BONES.length; n++) {
      var nm = RAG_BONES[n], b = bb[nm], bs = rec.bones[nm];
      if (!b || !bs) continue;
      var L = RAG_LIM[nm], tgt = [0, 0, 0];
      if (/UpperArm/.test(nm)) { tgt[0] = -0.65; tgt[2] = (nm.slice(-1) === 'L' ? 1 : -1) * 0.65; }
      else if (/LowerArm/.test(nm)) tgt[0] = -0.7;
      else if (/Thigh/.test(nm)) tgt[0] = 0.45;
      else if (/Shin/.test(nm)) tgt[0] = -0.8;
      else if (nm === 'Neck') tgt[0] = -0.35;
      for (var c = 0; c < 3; c++) {
        var acc = (tgt[c] - bs.a[c]) * 32 - bs.w[c] * 6;
        bs.w[c] += acc * dt;
        bs.a[c] += bs.w[c] * dt;
      }
      if (HINGE[nm]) {
        if (bs.a[0] > 0.05) { bs.a[0] = 0.05; if (bs.w[0] > 0) bs.w[0] *= -0.25; }
        if (bs.a[0] < -L[0]) { bs.a[0] = -L[0]; bs.w[0] *= -0.25; }
        bs.a[1] = cl(bs.a[1], -L[1], L[1]);
        bs.a[2] = cl(bs.a[2], -0.3, 0.3);
      } else {
        var sw = Math.hypot(bs.a[0], bs.a[2]);
        if (sw > L[0]) { var sc = L[0] / sw; bs.a[0] *= sc; bs.a[2] *= sc; bs.w[0] *= -0.25; bs.w[2] *= -0.25; }
        bs.a[1] = cl(bs.a[1], -L[1], L[1]);
      }
      _e.set(bs.a[0], bs.a[1], bs.a[2], 'XYZ');
      _q2.setFromEuler(_e);
      _q.copy(bs.q0).multiply(_q2);
      if (blend >= 0.999) b.quaternion.copy(_q);
      else b.quaternion.slerp(_q, blend);
    }
  }

  function applyTossClipToSkater(bb, cur, w) {
    if (!bb || !NAMESP) return;
    for (var bi = 0, o = 0; bi < NBP; bi++, o += 7) {
      var nm = NAMESP[bi];
      if (nm === 'Root') continue;
      var b = bb[nm]; if (!b) continue;
      _q.set(cur[o], cur[o + 1], cur[o + 2], cur[o + 3]);
      if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
      if (w >= 0.999) b.quaternion.copy(_q);
      else b.quaternion.slerp(_q, w);
      if (nm === 'COG') {
        if (w >= 0.999) b.position.set(cur[o + 4], cur[o + 5], cur[o + 6]);
        else b.position.set(
          b.position.x + (cur[o + 4] - b.position.x) * w,
          b.position.y + (cur[o + 5] - b.position.y) * w,
          b.position.z + (cur[o + 6] - b.position.z) * w
        );
      }
    }
  }

  var oPlace = R3.prototype.place;
  if (oPlace) R3.prototype.place = function (st) {
    var r = oPlace.apply(this, arguments);
    try {
      if (this.ref && this.ref.g) this.ref.g.visible = false;
      if (this.rep) return r;   // v0.9.160: never overwrite tossed player positions or tick scramble during replay
      if (!DP || !this.pl) return r;
      var rd = Math.min(0.05, Math.max(0, this._dt || (1 / 60)));
      var sim = simOf();
      var sst = sim || st;
      var L = B.L || 2.0;
      var GY = 0.128, GW = 0.06;

      for (var key in TOSSED) {
        var rec = TOSSED[key]; if (!rec) continue;
        var si = rec.si, p = this.pl[si];
        if (!p) { delete TOSSED[key]; continue; }
        var k = p.userData && p.userData.sk;
        var bb = k ? boneMapSk(k) : null;
        var face = rec.face;
        var yaw = face > 0 ? Math.PI : 0;

        if (B.RAG135 && B.RAG135.active && B.RAG135.active[si]) delete B.RAG135.active[si];

        rec.t += rd;
        var spd = Math.max(0.25, F.gktossspd);
        var gkP = this.pl[rec.gi], gkSk = gkP && gkP.userData && gkP.userData.sk;
        var gkT = gkSk && gkSk.gk && gkSk.gk.t8;
        if (gkT && gkT.on) rec.gf = gkT.fi;
        else rec.gf += rd * 24 * spd;

        if (rec.phase === 'approach') {
          var uA = cl((rec.gf - 1) / 4, 0, 1);
          rec.rx = rec.sx0 + (rec.cx - rec.sx0) * uA;
          rec.ry = rec.sy0 + (rec.cy - rec.sy0) * uA;
          rec.h = 0;
          p.visible = true;
          if (k && k.m) k.m.visible = true;
          p.position.set(rec.ry, 0, rec.rx);
          p.rotation.set(0, yaw, 0);

          if (rec.gf >= 3.5 && bb) {
            var bw = cl((rec.gf - 3.5) / 1.5, 0, 1);
            var buf0 = rec.buf || (rec.buf = new Float32Array(NBP * 7));
            clipPose(DP.frames, 1, buf0);
            applyTossClipToSkater(bb, buf0, bw);
          }

          if (!rec.puckDone && rec.gf >= 4.5) {
            rec.puckDone = 1;
            rec.puckOutcome = handlePuck(sim, rec.gi, si, rec.rx, face, rec.puckMode);
            if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.puckOutcome = rec.puckOutcome;
          }

          if (rec.gf >= 5) { rec.phase = 'lift'; rec.pf = 1; }
        }

        if (rec.phase === 'lift') {
          rec.pf = cl(1 + (rec.gf - 5), 1, 6);
          var d = sampleDisp(DP.disp, rec.pf);
          rec.rx = rec.cx + d[0] * M2R;
          rec.ry = rec.cy - face * (d[1] * M2R);
          rec.h = d[2] * M2R;
          if (rec.h > rec.peakH) rec.peakH = rec.h;
          if (rec.ry < rec.minY) rec.minY = rec.ry;
          if (rec.ry > rec.maxY) rec.maxY = rec.ry;

          p.visible = true;
          if (k && k.m) k.m.visible = true;
          p.position.set(rec.ry, 0, rec.rx);
          p.rotation.set(0, yaw, 0);

          var buf1 = rec.buf || (rec.buf = new Float32Array(NBP * 7));
          clipPose(DP.frames, rec.pf, buf1);
          applyTossClipToSkater(bb, buf1, 1);

          if (!rec.puckDone) {
            rec.puckDone = 1;
            rec.puckOutcome = handlePuck(sim, rec.gi, si, rec.rx, face, rec.puckMode);
            if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.puckOutcome = rec.puckOutcome;
          }

          if (rec.pf >= 6) {
            rec.phase = 'ragdoll';
            rec.ragT = 0;
            var pow = Math.max(0.4, F.gktosspow);
            rec.vy = -face * 0.78 * pow;
            rec.vx = (rec.rx >= 0.5 ? 0.16 : -0.16) * pow;
            rec.vz = 0.22 * pow;
            rec.spinAng = 0;
            rec.spinRate = 7.6 * pow;
            rec.rollAng = 0;
            rec.rollRate = (rec.vx >= 0 ? 1.8 : -1.8) * pow;
            initRagdollBones(bb, rec);
            F.log.handoff++;
          }
        } else if (rec.phase === 'ragdoll') {
          rec.ragT += rd;
          if (!rec.landed) {
            rec.vz -= 1.65 * rd;
            rec.rx += rec.vx * rd;
            rec.ry += rec.vy * rd;
            rec.h += rec.vz * rd;
            rec.spinAng += rec.spinRate * rd;
            rec.rollAng += rec.rollRate * rd;

            if (rec.h > rec.peakH) rec.peakH = rec.h;
            if (rec.ry < rec.minY) rec.minY = rec.ry;
            if (rec.ry > rec.maxY) rec.maxY = rec.ry;

            if (!rec.overNet && ((face > 0 && rec.ry < GY) || (face < 0 && rec.ry > L - GY))) {
              rec.overNet = true;
              F.log.overNet++;
              if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.overNet = true;
            }

            var overNetY = face > 0 ? (rec.ry < GY && rec.ry > GY - 0.048) : (rec.ry > L - GY && rec.ry < L - GY + 0.048);
            if (overNetY && Math.abs(rec.rx - 0.5) < GW && rec.h < 0.074) {
              rec.h = 0.074;
              if (rec.vz < 0) rec.vz = Math.max(0.08, -rec.vz * 0.45);
              rec.vy *= 0.92;
            }

            if (rec.ry < 0.032) {
              rec.ry = 0.032; rec.vy = Math.abs(rec.vy) * 0.52; rec.vx += (rec.rx >= 0.5 ? 0.18 : -0.18);
              rec.spinRate *= -0.5;
              if (!rec.boardBounce) { rec.boardBounce = true; F.log.boardBounce++; if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.boardBounce = true; }
            } else if (rec.ry > L - 0.032) {
              rec.ry = L - 0.032; rec.vy = -Math.abs(rec.vy) * 0.52; rec.vx += (rec.rx >= 0.5 ? 0.18 : -0.18);
              rec.spinRate *= -0.5;
              if (!rec.boardBounce) { rec.boardBounce = true; F.log.boardBounce++; if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.boardBounce = true; }
            }
            if (rec.rx < 0.042) {
              rec.rx = 0.042; rec.vx = Math.abs(rec.vx) * 0.52;
              if (!rec.boardBounce) { rec.boardBounce = true; F.log.boardBounce++; if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.boardBounce = true; }
            } else if (rec.rx > 0.958) {
              rec.rx = 0.958; rec.vx = -Math.abs(rec.vx) * 0.52;
              if (!rec.boardBounce) { rec.boardBounce = true; F.log.boardBounce++; if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.boardBounce = true; }
            }

            var ex = (rec.rx - 0.5) / 0.47, ey = (rec.ry - 1.0) / 0.97, er = ex * ex + ey * ey;
            if (er > 1) {
              var inv = 1 / Math.sqrt(er);
              rec.rx = 0.5 + ex * inv * 0.468; rec.ry = 1.0 + ey * inv * 0.968;
              var nx = ex / 0.47, ny = ey / 0.97, nm = Math.hypot(nx, ny) || 1; nx /= nm; ny /= nm;
              var vn = rec.vx * nx + rec.vy * ny;
              if (vn > 0) { rec.vx -= 1.52 * vn * nx; rec.vy -= 1.52 * vn * ny; }
              if (!rec.boardBounce) { rec.boardBounce = true; F.log.boardBounce++; if (F.log.lastPair && F.log.lastPair.si === si) F.log.lastPair.boardBounce = true; }
            }

            if (rec.h <= 0.016) {
              rec.h = 0.016;
              if (Math.abs(rec.vz) > 0.22) {
                rec.vz = Math.abs(rec.vz) * 0.28; rec.vx *= 0.72; rec.vy *= 0.72; rec.spinRate *= 0.4;
              } else {
                rec.vz = 0; rec.landed = true; rec.landT = 0; F.log.landed++;
                if (F.log.lastPair && F.log.lastPair.si === si) { F.log.lastPair.landed = true; F.log.lastPair.peakH = +rec.peakH.toFixed(3); }
              }
            }
          } else {
            rec.landT += rd;
            var drag = Math.exp(-rd * 5.0);
            rec.vx *= drag; rec.vy *= drag;
            rec.rx = cl(rec.rx + rec.vx * rd, 0.045, 0.955);
            rec.ry = cl(rec.ry + rec.vy * rd, 0.035, L - 0.035);
            rec.spinRate *= Math.exp(-rd * 8);
            rec.spinAng += rec.spinRate * rd;
            if (rec.landT >= 0.45) {
              rec.phase = 'scramble'; rec.scramT = 0; rec.scramStart = [rec.rx, rec.ry, rec.h]; F.log.scramble++;
            }
          }

          p.visible = true;
          if (k && k.m) k.m.visible = true;
          if (bb) {
            var buf6 = rec.buf || (rec.buf = new Float32Array(NBP * 7));
            clipPose(DP.frames, 6, buf6);
            applyTossClipToSkater(bb, buf6, 1);
            if (bb.COG) bb.COG.position.set(0, 0, 0.45);
            stepRagdollBones(bb, rec, rd, 1);
          }
          p.position.set(rec.ry, Math.max(0, rec.h - 0.026), rec.rx);
          p.rotation.set(0, yaw, 0);
          _ax.set(0, 0, 1);
          _q.setFromAxisAngle(_ax, face > 0 ? rec.spinAng : -rec.spinAng);
          p.quaternion.multiply(_q);
          _ax.set(1, 0, 0);
          _q2.setFromAxisAngle(_ax, rec.rollAng);
          p.quaternion.multiply(_q2);
        } else if (rec.phase === 'scramble') {
          rec.scramT += rd;
          var dur = 0.425, uS = cl(rec.scramT / dur, 0, 1), ease = uS * uS * (3 - 2 * uS);   // v0.9.160: half-time recovery back to spot
          var tr = B.TR[si];
          var peg = tr ? B.pos(tr, (sst && sst.u && sst.u[si] != null) ? sst.u[si] : 0.5) : [0.5, face > 0 ? 0.4 : 1.6];
          var tx = peg[0], ty = peg[1];
          if (rec.kind === 'pair' && /practice/.test(location.pathname)) {
            tx = rec.cx + (rec.scramStart[0] >= 0.5 ? 0.14 : -0.14);
            ty = rec.cy + face * 0.16;
          }
          var behind = face > 0 ? (rec.scramStart[1] < GY) : (rec.scramStart[1] > L - GY);
          var sideOut = rec.scramStart[0] >= 0.5 ? Math.max(rec.scramStart[0], 0.5 + GW + 0.045) : Math.min(rec.scramStart[0], 0.5 - GW - 0.045);
          if (behind && uS < 0.55) {
            var u1 = uS / 0.55;
            rec.rx = rec.scramStart[0] + (sideOut - rec.scramStart[0]) * u1;
            rec.ry = rec.scramStart[1] + ((face > 0 ? GY + 0.03 : L - GY - 0.03) - rec.scramStart[1]) * u1;
          } else {
            var u2 = behind ? (uS - 0.55) / 0.45 : ease;
            var sx2 = behind ? sideOut : rec.scramStart[0];
            var sy2 = behind ? (face > 0 ? GY + 0.03 : L - GY - 0.03) : rec.scramStart[1];
            rec.rx = sx2 + (tx - sx2) * u2;
            rec.ry = sy2 + (ty - sy2) * u2;
          }
          rec.h = Math.max(0, (1 - ease) * 0.016);
          p.visible = true;
          if (k && k.m) k.m.visible = true;
          p.position.set(rec.ry, 0, rec.rx);
          _q.setFromEuler(_e.set(0, yaw, 0));
          p.quaternion.slerp(_q, Math.min(1, ease * 1.4));
          if (bb) stepRagdollBones(bb, rec, rd, Math.max(0, 1 - ease * 1.3));

          if (uS >= 1) {
            if (sim && sim.o && sim.o[si]) { sim.o[si][0] = 0; sim.o[si][1] = 0; }
            if (sim && sim.dn) sim.dn[si] = 0;
            if (sim && sim.koff) sim.koff[si] = 0;
            F.log.done++;
            if (F.log.lastPair && F.log.lastPair.si === si) {
              F.log.lastPair.done = true;
              F.log.lastPair.peakH = +rec.peakH.toFixed(3);
              F.log.lastPair.minY = +rec.minY.toFixed(3);
              F.log.lastPair.maxY = +rec.maxY.toFixed(3);
            }
            delete TOSSED[key];
            continue;
          }
        }

        if (sim && sim.o && sim.o[si] && B.TR[si]) {
          var pegNow = B.pos(B.TR[si], sim.u[si]);
          sim.o[si][0] = rec.rx - pegNow[0];
          sim.o[si][1] = rec.ry - pegNow[1];
        }
      }
    } catch (e) {
      if (!F.err) { F.err = String((e && e.stack) || e); try { console.error('[b8 toss place]', e); } catch (e2) {} }
    }
    return r;
  };

  // ---------- 3. Practice preview buttons ----------
  if (/practice/.test(location.pathname)) {
    var mk = function () {
      var d = document.createElement('div');
      d.id = 'gkt8';
      d.style.cssText = 'position:fixed;right:8px;top:52%;z-index:86;display:flex;gap:6px;flex-wrap:wrap;max-width:270px;justify-content:flex-end;font:700 12px system-ui';
      var puckLabel = function () { return F.gktosspuck === 1 ? 'Toss puck: glove' : F.gktosspuck === 2 ? 'Toss puck: knock' : 'Toss puck: mix'; };
      var bs = [
        ['Goalie toss', function () { var t = (root.PRAC && root.PRAC.gi != null && B.TR[root.PRAC.gi]) ? B.TR[root.PRAC.gi].t : 1; API.tossPlay(t); }],
        ['Paired toss', function () { var t = (root.PRAC && root.PRAC.gi != null && B.TR[root.PRAC.gi]) ? B.TR[root.PRAC.gi].t : 1; API.tossPair(t, { withPuck: true }); }],
        [puckLabel(), function (e) { F.gktosspuck = (F.gktosspuck + 1) % 3; e.textContent = puckLabel(); }]
      ];
      bs.forEach(function (b) {
        var e = document.createElement('button');
        e.textContent = b[0];
        e.className = 'gkt8';
        e.style.cssText = 'padding:8px 11px;border-radius:16px;border:2px solid #7dffb0;background:#0d261a;color:#7dffb0;cursor:pointer';
        e.addEventListener('click', function (ev) { ev.stopPropagation(); b[1](e); });
        d.appendChild(e);
      });
      document.body.appendChild(d);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mk);
    else mk();
  }
})(window);


/* ---- b11_v09141_b11.js ---- */
/* v0.9.141 b11 = b10 + goalie reaction poses (Justin, Dec 18 2026 4:12-4:15 PM). b10 / b9r / b9 / b8 files unchanged.
   Loaded after b10_v09141_b10.js on the b11 pages.
   1. BEFORE THE SHOT IS RELEASED (a skater carries the puck, or a faceoff / pause): the goalie stays in his intense ready pose
      (Hockey_Goalie__IntenseIntimidatingReady__Center__v01 loop). Save modes the older layers picked while a player still had the puck
      (pad / low block / launch / post / high catch / block / cover) go back to ready (mode 1), and view-side clips started from puck motion alone
      (SnapLowSavePaddown, JumpStarfish, snap glove save) are cancelled while the puck is carried. Positioning is untouched; the existing feet shuffle /
      alive layers keep running in ready. Also closes a gap: the b132 shot-only gate did not cover mode 6 (post lock) or mode 5 (cover).
   2. AFTER RELEASE, save choice by where the shot arrives:
      - low shot (arrival height <= gklowh .035 rink u) in front of him (|offset| <= gkfrontx .075): mode 8 block variant 0 = upright, pads straight down
        (GM2 block pose). The bh127 SnapLowSavePaddown clip still plays on low inbound pucks.
      - high shot straight at him (arrival height >= gkhighh .06, |offset| <= gkstraightx .05): mode 7 -> J_tallStretch (standing, together up high).
      - shot to the side needing distance (|offset| >= gkdistx .075): reach / lunge modes (2 pad / 4 launch); the pose library picks the wide stretches
        (G_stretchLow/High L/R) and the sim's High Lunge clip can play. Lateral movement speed is NOT changed.
   3. GRAB AFTER THE PADS DROP: a drop to cover / grab (mode 5, not already holding) only if he dropped to his pads (mode 8) within gkpadwin .9 s AND the puck
      is loose, slow (<= gkgrabv .45) and right in front of him (<= gkgrabd .09 rink u from his feet). Otherwise the grab becomes the upright pads block while a
      shot is live, or he pops back up to ready.
   4. Links: Display/Controller switch points to the b11 pages.
   Knock over the net (b8 shoulder toss) and spinning roundhouse kick (b6) untouched.
   Dials: gkreact11 1, gkpre11 1, gklowh .035, gkfrontx .075, gkhighh .06, gkstraightx .05, gkdistx .075, gkgrab11 1, gkpadwin .9, gkgrabd .09, gkgrabv .45. */
(function (root) {
  'use strict';
  var D = root.document, B = root.Bubble, R3 = root.Bubble3D; if (!B || B._b11) return; B._b11 = 1;
  var S = B.Sim && B.Sim.prototype, E = B.GEO, TR = B.TR;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F141B11 = { gkreact11: qn('gkreact11', 1), gkpre11: qn('gkpre11', 1), gklowh: qn('gklowh', .035), gkfrontx: qn('gkfrontx', .075),
    gkhighh: qn('gkhighh', .06), gkstraightx: qn('gkstraightx', .05), gkdistx: qn('gkdistx', .075),
    gkgrab11: qn('gkgrab11', 1), gkpadwin: qn('gkpadwin', .9), gkgrabd: qn('gkgrabd', .09), gkgrabv: qn('gkgrabv', .45) };
  var LG = B.log141b11 = { preReady: 0, lowPads: 0, highStand: 0, distReach: 0, grabOk: 0, grabToPads: 0, grabToReady: 0, preClipCancel: 0, prePoseReset: 0 };
  function isSave(m) { return m === 2 || m === 3 || m === 4 || m === 5 || m === 6 || m === 7 || m === 8; }
  function carried(sim) { var c = sim.c; return c >= 0 && TR[c] && TR[c].k !== 'G'; }
  function gl0(G) { return G[1] < E.L / 2 ? E.GY : E.L - E.GY; }

  if (S && S.gmStep && E) {
    var oGm = S.gmStep;
    S.gmStep = function (dt) {
      var r = oGm.apply(this, arguments);
      try {
        if (!(F.gkreact11 > 0) || !this.gm || this.ft) return r;
        var clk = this.clk || 0; this._b11 = this._b11 || [{ padT: -99 }, { padT: -99 }];
        var held = carried(this), stopped = this.pause > 0 && !this.pg;
        for (var t = 0; t < 2; t++) {
          var cur = this.gm[t]; if (!cur) continue; var g = t * 6, st = this._b11[t], m = cur[0];
          var G = this.pp(g);
          if (F.gkpre11 > 0 && (held || stopped) && this.c !== g && !this.pg) {
            if (isSave(m)) { this.gm[t] = [1, G[0], ++this.gmN]; LG.preReady++; if (this.gmP) this.gmP[t] = null; if (this.gmH) this.gmH[t] = 0; }
            continue;
          }
          if (this.pg || this.pause > 0) continue;
          if (m === 8) st.padT = clk;
          if (F.gkgrab11 > 0 && m === 5 && this.c !== g) {
            var Gf = G; try { if (this.gkFeetPos) Gf = this.gkFeetPos(g) || G; } catch (e) {}
            var sp = Math.hypot(this.v[0], this.v[1]), d = Math.hypot(this.p[0] - Gf[0], this.p[1] - Gf[1]);
            var gl = gl0(G), dgl = G[1] < E.L / 2 ? this.p[1] - gl : gl - this.p[1];
            var ok = this.c < 0 && clk - st.padT <= F.gkpadwin && d <= F.gkgrabd && sp <= F.gkgrabv && dgl > -.01 && (this.z || 0) < .025;
            if (ok) { LG.grabOk++; continue; }
            var dir0 = G[1] < E.L / 2 ? -1 : 1, live = this.c < 0 && this.v[1] * dir0 > .2;
            if (live || clk - st.padT <= F.gkpadwin) { this.gm[t] = [8, cur[1], ++this.gmN, 0, cur[1] >= G[0] ? 1 : -1]; LG.grabToPads++; st.padT = clk; }
            else { this.gm[t] = [1, G[0], ++this.gmN]; LG.grabToReady++; }
            continue;
          }
          if (this.c === g) continue;
          var dir = G[1] < E.L / 2 ? -1 : 1, vy = this.v[1] * dir;
          if (!(this.c < 0 && vy > .3 && (gl0(G) - this.p[1]) * dir > -.02) || !isSave(m) || m === 5) continue;
          var tt = (gl0(G) - this.p[1]) * dir / vy; if (!(tt > 0 && tt < 1.5)) continue;
          var px = this.p[0] + this.v[0] * tt, ao = Math.abs(px - G[0]);
          var hz = (this.z || 0) + (this.vz || 0) * tt - 1.75 * tt * tt;
          var nm = m;
          if (hz <= F.gklowh && ao <= F.gkfrontx) nm = 8;
          else if (hz >= F.gkhighh && ao <= F.gkstraightx) nm = 7;
          else if (ao >= F.gkdistx && (m === 3 || m === 8 || m === 6)) nm = hz <= F.gklowh ? 2 : 4;
          if (nm !== m || (nm === 8 && cur[3] !== 0)) {
            this.gmN = (this.gmN || 0) + 1;
            this.gm[t] = nm === 8 ? [8, Math.round(px * 1000) / 1000, this.gmN, 0, px >= G[0] ? 1 : -1] : [nm, Math.round(px * 1000) / 1000, this.gmN, cur[3], px >= G[0] ? 1 : -1];
            if (nm === 8) { LG.lowPads++; st.padT = clk; } else if (nm === 7) LG.highStand++; else LG.distReach++;
          }
        }
      } catch (x) { if (!LG.errG) LG.errG = String(x); }
      return r;
    };
  }

  function simOf() { try { return (root.BHT && BHT.sim) || (root.PRAC && PRAC.sim) || (root.BHP && BHP.sim) || null; } catch (e) { return null; } }
  var buf = null, _qr = null;
  function readyFrame(LIB, clock, out) { var R = LIB.ready, n = R.length, x = ((clock * (LIB.fps || 24)) % n + n) % n, i0 = Math.floor(x), a = R[i0], b = R[(i0 + 1) % n], u = x - i0;
    for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, q = 0, k;
      for (k = 0; k < 4; k++) { out[o + k] = a[o + k] + (s * b[o + k] - a[o + k]) * u; q += out[o + k] * out[o + k]; } q = 1 / Math.sqrt(q || 1); for (k = 0; k < 4; k++) out[o + k] *= q;
      for (k = 4; k < 7; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * u; } }
  if (R3 && R3.prototype && R3.prototype.gkPose) {
    var oGk = R3.prototype.gkPose;
    R3.prototype.gkPose = function (st, dt) {
      var r = oGk.apply(this, arguments);
      try {
        if (!(F.gkreact11 > 0 && F.gkpre11 > 0) || this.rep || !this.pl || !root.THREE) return r;
        var sim = simOf() || st; if (!sim || sim.c == null) return r;
        var API = root.BH994, LIB = API && API.lib; if (!LIB || !LIB.ready || !LIB.bones) return r;
        var held = carried(sim), stopped = (sim.pause > 0 || (st && st.pz > 0)) && !sim.pg;
        var clock = this.clock || 0, rd = Math.min(.05, dt || 0);
        _qr = _qr || new root.THREE.Quaternion();
        for (var i = 0; i < this.pl.length; i++) {
          var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.gk || !k.gk.b || !k.mm || k.pegged) continue;
          var g = k.gk, P = g._b11 || (g._b11 = { w: 0 });
          var pre = (held || stopped) && sim.c !== i && !sim.pg && !(this.ftIdx && this.ftIdx[i] != null);
          if (pre) {
            if (g.m127 && g.m127.on) { g.m127.on = null; LG.preClipCancel++; }
            if (g.s122 && g.s122.on) { g.s122.on = 0; g.s122.pin = 0; LG.preClipCancel++; }
          }
          var busy = (g.k6 && g.k6.on) || (g.t8 && g.t8.on) || (g.j994 && (g.j994.hit || g.j994.lg)) || (g.bhSlot && !/^G_(ready|stance|neutral)$/.test(g.bhSlot));
          if (pre && !busy) P.w = Math.min(1, P.w + rd / .08); else P.w = Math.max(0, P.w - rd / .06);
          if (P.w <= 0) continue;
          if (!buf || buf.length !== LIB.ready[0].length) buf = new Float32Array(LIB.ready[0].length);
          readyFrame(LIB, clock + i * .37, buf);
          var N = LIB.bones, w = P.w;
          for (var bi = 0, o = 0; bi < N.length; bi++, o += 7) { var b = g.b[N[bi]]; if (!b) continue;
            _qr.set(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
            if (w >= .999) b.quaternion.copy(_qr); else b.quaternion.slerp(_qr, w);
            b.position.set(b.position.x + (buf[o + 4] - b.position.x) * w, b.position.y + (buf[o + 5] - b.position.y) * w, b.position.z + (buf[o + 6] - b.position.z) * w); }
          if (w >= .999) LG.prePoseReset++;
          k.mm.updateMatrixWorld(true);
        }
      } catch (e) { if (!LG.errV) LG.errV = String(e); }
      return r;
    };
  }

  setInterval(function () {
    try {
      var db = D.getElementById('m141dev');
      if (db && !db._b11) { db._b11 = 1;
        db.onclick = function (e) {
          var _fbP = (root.BHFALLBACK_PAGES && root.BHFALLBACK_PAGES.phone) || 'pad.html';
          var _fbS = (root.BHFALLBACK_PAGES && root.BHFALLBACK_PAGES.screen) || 'index.html';
          var lbl = D.getElementById('m141dlbl'), toPhone = lbl && /Display/i.test(lbl.textContent);
          var extra = /[?&]local=1(?:&|$)/.test(Q) ? '&local=1' : '';
          var code = (root.BHT && BHT.host && BHT.host.code) || (root.BHP && BHP.pad && BHP.pad.room) || (root.BHP && BHP.host && BHP.host.code) || (root.BHFALLBACK && BHFALLBACK.hostCode) || (/[?&](?:table|room)=([A-Za-z]+)/.exec(Q) || [])[1] || '';
          if (toPhone) location.href = _fbP + (extra ? '?' + extra.slice(1) : ''); /* v0.9.172: Display->Controller = play on this phone; don't carry this screen's own (now abandoned) room code */
          else location.href = _fbS + '?tv=1' + (code ? '&table=' + code : '') + extra;
        }; }
    } catch (e) {}
  }, 500);
})(window);


/* ---- b12_v09141_b12.js ---- */
/* v0.9.141 b12 = b11 + three goalie fixes (Justin, Dec 18 2026 9:36 PM playtest). b11 / b10 / b9r / b9 / b8 unchanged.
   Loaded after b11_v09141_b11.js on the b12 pages.
   1. PRE-RELEASE SNAP still seen in b11. Causes found:
      a) Replays: b11's ready-pose override skipped replays (this.rep), and replay frames carry the recorded save modes, so in a replay the goalie
         still showed save poses on frames where a skater held the puck. Justin's feedback came with replay screenshots.
      b) Goalie Practice: the practice puck is placed and waits ~0.35 s before it is launched, with no carrier (c = -1), so b11 did not treat that
         wait as "before release".
      c) Faceoffs: b11 only held ready during a pause, not during the faceoff countdown.
      b12 decides "before release" from the frame being drawn (live or replay): a skater carries the puck, play is paused / faceoff, the faceoff
      countdown, or practice waiting to launch. While that holds it puts save modes back to ready in the drawn frame, cancels the motion-triggered
      view clips (pad-down, starfish, snap glove) and draws the intense ready loop. Live sim: same rule, save modes back to ready before release.
   2. GATE TURN: the goalie squared up to the puck with his turn allowed up to +-90 deg from straight out (sim facing), so on wide / side pucks he
      swung sideways like a gate and showed his side or back to the ice. b12 caps the goalie's facing (fa and body angle ang, sent as snapshot a) to +-gkyawmax deg (40)
      from straight out toward the ice, live and in replays. Knock-over toss and roundhouse kick are not touched (they animate bones, not facing).
   3. SIDE-TO-SIDE SPEED: GK.latSpd (and any per-team GK.latSpdT) x gklatk 1.2. This is the goalie's slide speed along his line, so it also covers
      moving into dives, reaches, lunges and stretches.
   4. Links: Display/Controller switch and phone-host join QR point to b12.
   Dials: gkpre12 1, gkyaw12 1, gkyawmax 40 (deg), gklat12 1, gklatk 1.2 */
(function (root) {
  'use strict';
  var D = root.document, B = root.Bubble, R3 = root.Bubble3D; if (!B || B._b12) return; B._b12 = 1;
  var S = B.Sim && B.Sim.prototype, TR = B.TR;
  var Q = String(location.search || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F141B12 = { gkpre12: qn('gkpre12', 1), gkyaw12: qn('gkyaw12', 1), gkyawmax: qn('gkyawmax', 40), gklat12: qn('gklat12', 1), gklatk: qn('gklatk', 1.2) };
  var LG = B.log141b12 = { simPreReady: 0, viewPreReady: 0, replayPreReady: 0, pracPreReady: 0, clipCancel: 0, yawClamped: 0, latBoost: 0 };
  var isPractice = /practice/.test(location.pathname);
  function isSave(m) { return m === 2 || m === 3 || m === 4 || m === 5 || m === 6 || m === 7 || m === 8; }
  function carried(c) { return c != null && c >= 0 && TR[c] && TR[c].k !== 'G'; }
  function adiff(a, b) { var d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

  // ---- 3. lateral speed +20% ----
  try { if (F.gklat12 > 0 && B.GK && B.GK.latSpd > 0) { LG.latBefore = B.GK.latSpd; B.GK.latSpd *= F.gklatk; if (B.GK.latSpdT) for (var q = 0; q < B.GK.latSpdT.length; q++) if (B.GK.latSpdT[q] > 0) B.GK.latSpdT[q] *= F.gklatk; LG.latBoost = B.GK.latSpd; } } catch (e) { LG.errLat = String(e); }

  function simPre(sim) {
    if (!sim) return false;
    if (carried(sim.c)) return true;
    if (sim.pg) return false;
    if (sim.pause > 0 || sim.cdOn) return true;
    if (isPractice && root.PRAC && PRAC.ph === 'spawn') return true;
    return false;
  }
  // ---- 1a + 2. live sim ----
  if (S && S.gmStep) {
    var oGm = S.gmStep;
    S.gmStep = function (dt) {
      var r = oGm.apply(this, arguments);
      try {
        if (F.gkpre12 > 0 && this.gm && !this.ft && simPre(this)) {
          for (var t = 0; t < 2; t++) { var cur = this.gm[t], g = t * 6; if (cur && isSave(cur[0]) && this.c !== g) { this.gm[t] = [1, this.pp(g)[0], ++this.gmN]; LG.simPreReady++; } }
        }
      } catch (x) { if (!LG.errG) LG.errG = String(x); }
      return r;
    };
  }
  if (S && S.step) {
    var oStep = S.step;
    S.step = function (dt) {
      // practice rewrites GK.latSpd from its settings (fatigue) - apply the +20% for this step only, then restore
      var lat0 = null;
      try { if (isPractice && F.gklat12 > 0 && B.GK && B.GK.latSpd > 0) { lat0 = B.GK.latSpd; B.GK.latSpd = lat0 * F.gklatk; LG.pracLat = B.GK.latSpd; } } catch (e) {}
      var r;
      try { r = oStep.apply(this, arguments); } finally { if (lat0 != null) B.GK.latSpd = lat0; }
      try {
        if (F.gkyaw12 > 0 && !this.ft) {
          var mx = F.gkyawmax * Math.PI / 180;
          for (var t = 0; t < 2; t++) { var g = t * 6; if (this.dn && this.dn[g] > 0) continue;
            var P = this.pp(g), fo = P[1] < B.GEO.L / 2 ? Math.PI / 2 : -Math.PI / 2;
            if (this.fa) { var d = adiff(this.fa[g], fo); if (Math.abs(d) > mx) { this.fa[g] = fo + (d > 0 ? mx : -mx); LG.yawClamped++; } }
            var AA = this.a || this.ang; if (AA) { var d2 = adiff(AA[g], fo); if (Math.abs(d2) > mx) { AA[g] = fo + (d2 > 0 ? mx : -mx); LG.yawClamped++; } }
          }
        }
      } catch (x) { if (!LG.errY) LG.errY = String(x); }
      return r;
    };
  }

  // ---- view ----
  function simOf() { try { return (root.BHT && BHT.sim) || (root.PRAC && PRAC.sim) || (root.BHP && BHP.sim) || null; } catch (e) { return null; } }
  function framePre(view, st) {
    if (!st) return false;
    if (carried(st.c)) return true;
    if (st.pg) return false;
    if (st.pz > 0) return true;
    if (!view.rep) { var sim = simOf(); if (sim && (sim.cdOn || (isPractice && root.PRAC && PRAC.ph === 'spawn'))) return true; }
    return false;
  }
  // replay facing clamp: runs before place() turns the frame into rotations
  if (R3 && R3.prototype.render) {
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      try {
        if (F.gkyaw12 > 0 && this.rep && st && B.GEO) {
          var mx = F.gkyawmax * Math.PI / 180;
          for (var t = 0; t < 2; t++) { var g = t * 6, fo = t ? -Math.PI / 2 : Math.PI / 2;
            // team 0 defends the low-y net? decide from the goalie's lane position
            try { var P = B.pos(TR[g], st.u[g]); fo = P[1] < B.GEO.L / 2 ? Math.PI / 2 : -Math.PI / 2; } catch (e) {}
            if (st.fa && st.fa[g] != null) { var d = adiff(st.fa[g], fo); if (Math.abs(d) > mx) { if (!st._b12fa) { st.fa = st.fa.slice(); st._b12fa = 1; } st.fa[g] = fo + (d > 0 ? mx : -mx); LG.yawClamped++; } }
            if (st.a && st.a[g] != null) { var d2 = adiff(st.a[g], fo); if (Math.abs(d2) > mx) { if (!st._b12a) { st.a = st.a.slice(); st._b12a = 1; } st.a[g] = fo + (d2 > 0 ? mx : -mx); LG.yawClamped++; } }
          }
        }
      } catch (x) { if (!LG.errRY) LG.errRY = String(x); }
      return oR.apply(this, arguments);
    };
  }
  var buf = null, _qr = null;
  function readyFrame(LIB, clock, out) { var R = LIB.ready, n = R.length, x = ((clock * (LIB.fps || 24)) % n + n) % n, i0 = Math.floor(x), a = R[i0], b = R[(i0 + 1) % n], u = x - i0;
    for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, q = 0, k;
      for (k = 0; k < 4; k++) { out[o + k] = a[o + k] + (s * b[o + k] - a[o + k]) * u; q += out[o + k] * out[o + k]; } q = 1 / Math.sqrt(q || 1); for (k = 0; k < 4; k++) out[o + k] *= q;
      for (k = 4; k < 7; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * u; } }
  if (R3 && R3.prototype && R3.prototype.gkPose) {
    var oGk = R3.prototype.gkPose;
    R3.prototype.gkPose = function (st, dt) {
      var pre = false;
      try { pre = F.gkpre12 > 0 && framePre(this, st); } catch (e) {}
      if (pre && st && st.gm) {   // drawn frame: save modes back to ready before release (also fixes recorded replay frames)
        for (var t = 0; t < 2; t++) { var m = st.gm[t]; if (m && isSave(m[0]) && st.c !== t * 6) { if (!st._b12gm) { st.gm = [st.gm[0].slice(), st.gm[1].slice()]; st._b12gm = 1; } st.gm[t] = [1, m[1], m[2]]; } }
      }
      var r = oGk.apply(this, arguments);
      try {
        if (!pre || !this.pl || !root.THREE) return r;
        var API = root.BH994, LIB = API && API.lib; if (!LIB || !LIB.ready || !LIB.bones) return r;
        _qr = _qr || new root.THREE.Quaternion();
        for (var i = 0; i < this.pl.length; i++) {
          var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.gk || !k.gk.b || !k.mm || k.pegged) continue;
          var g = k.gk; if (st.c === i) continue;
          if (g.m127 && g.m127.on) { g.m127.on = null; LG.clipCancel++; }
          if (g.s122 && g.s122.on) { g.s122.on = 0; g.s122.pin = 0; LG.clipCancel++; }
          var busy = (g.k6 && g.k6.on) || (g.t8 && g.t8.on) || (g.j994 && (g.j994.hit || g.j994.lg)) || (g.bhSlot && !/^G_(ready|stance|neutral)$/.test(g.bhSlot)) || (this.ftIdx && this.ftIdx[i] != null);
          if (busy) continue;
          if (!buf || buf.length !== LIB.ready[0].length) buf = new Float32Array(LIB.ready[0].length);
          readyFrame(LIB, (this.clock || 0) + i * .37, buf);
          var N = LIB.bones;
          for (var bi = 0, o = 0; bi < N.length; bi++, o += 7) { var b = g.b[N[bi]]; if (!b) continue; b.quaternion.set(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]); b.position.set(buf[o + 4], buf[o + 5], buf[o + 6]); }
          LG.viewPreReady++; if (this.rep) LG.replayPreReady++; if (isPractice && root.PRAC && PRAC.ph === 'spawn') LG.pracPreReady++;
          k.mm.updateMatrixWorld(true);
        }
      } catch (e) { if (!LG.errV) LG.errV = String(e); }
      return r;
    };
  }

  // ---- 4. links ----
  setInterval(function () {
    try {
      var db = D.getElementById('m141dev');
      if (db && !db._b12) { db._b12 = 1;
        db.onclick = function (e) {
          var _fbP = (root.BHFALLBACK_PAGES && root.BHFALLBACK_PAGES.phone) || 'pad.html';
          var _fbS = (root.BHFALLBACK_PAGES && root.BHFALLBACK_PAGES.screen) || 'index.html';
          var lbl = D.getElementById('m141dlbl'), toPhone = lbl && /Display/i.test(lbl.textContent);
          var extra = /[?&]local=1(?:&|$)/.test(Q) ? '&local=1' : '';
          var code = (root.BHT && BHT.host && BHT.host.code) || (root.BHP && BHP.pad && BHP.pad.room) || (root.BHP && BHP.host && BHP.host.code) || (root.BHFALLBACK && BHFALLBACK.hostCode) || (/[?&](?:table|room)=([A-Za-z]+)/.exec(Q) || [])[1] || '';
          if (toPhone) location.href = _fbP + (extra ? '?' + extra.slice(1) : ''); /* v0.9.172: Display->Controller = play on this phone; don't carry this screen's own (now abandoned) room code */
          else location.href = _fbS + '?tv=1' + (code ? '&table=' + code : '') + extra;
        }; }
      var qr = D.getElementById('b9hostqr'), h = root.BHP && BHP.host;
      if (qr && h && h.code && !qr._b12 && root.Kit && Kit.qrSvg) {
        var _fbQ = (root.BHFALLBACK_PAGES && root.BHFALLBACK_PAGES.phone) || 'pad.html';
        var url = location.href.replace(/[^\/]*([?#].*)?$/, '') + _fbQ + '?room=' + h.code + (/[?&]local=1(?:&|$)/.test(Q) ? '&local=1' : '') + '&g=hockey';
        qr.innerHTML = Kit.qrSvg(url) + '<div style="font:700 13px system-ui;margin-top:4px">Scan to join \u00b7 ' + h.code + '</div>';
        var svg = qr.querySelector('svg'); if (svg) { svg.style.width = '100%'; svg.style.height = 'auto'; svg.style.display = 'block'; }
        qr._b12 = 1; LG.hostQR = url;
      }
      var gp = D.getElementById('gprac'); if (gp && gp.getAttribute('href') !== 'practice.html') gp.setAttribute('href', 'practice.html');
    } catch (e) {}
  }, 500);
})(window);


/* ---- bh141_b7.js ---- */
/* Bubble Hockey v0.9.141 b7 — Replay Direct Cuts, Wide Dome & Ice-Level Tracking Cinematics, Dynamic Bar Crowd.
   Loads after bh141x_v09141_b5.js (and in practice_v09141_b7.html).
   Dials on Bubble.F141B7 (query overrides & practice sliders):
     repcut   1    1 = cut directly to replays (no zoom-down into the ice); game-start dive stays unchanged
     cinecut  1    1 = hard cuts between cinematic views (no slow blend)
     crowdint -1   -1 = auto game interest; 0..1 = manual override for testing/practice
     crowdspd 1    bar patron walk speed multiplier
   Reusable cinematic angle API on Bubble.CINE141. Crowd state on Bubble.CROWD141. */
(function (root) {
  'use strict';
  var B = root.Bubble, T = root.THREE, R3 = root.Bubble3D;
  if (!B || !R3 || B._bh141b7) return;
  B._bh141b7 = 1;

  var L = B.L || 2;
  var Q = String(location.search || '');
  function qn(k, d) {
    var m = new RegExp('[?&]' + k + '=(-?[\d.]+)').exec(Q);
    if (!m) return d;
    var v = parseFloat(m[1]);
    return isNaN(v) ? d : v;
  }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }

  var F = B.F141B7 = {
    ver: '0.9.141b7',
    repcut: qn('repcut', 1),
    cinecut: qn('cinecut', 1),
    crowdint: qn('crowdint', -1),
    crowdspd: qn('crowdspd', 1)
  };
  var LG = B.log141b7 = {
    repCuts: 0,
    cineCuts: 0,
    lastAngle: null,
    crowdUpdates: 0
  };

  function getSim() {
    return (root.BHT && root.BHT.sim) || (root.PRAC && root.PRAC.sim) || (root.BHP && root.BHP.sim) || (B.MENU141 && B.MENU141.sim) || null;
  }
  function getSt(view) {
    var s = getSim();
    if (s && s.p) {
      return {
        p: s.p, pv: s.v || [0, 0], sc: s.sc || [0, 0],
        ev: s.ev || '', fx: s.fx || null, ft: s.ft || null,
        dn: s.dn || null, kd: s.kd || null, c: s.c != null ? s.c : -1,
        pz: s.pause || 0
      };
    }
    if (root.BHP && root.BHP.st) return root.BHP.st;
    if (view && view._lastSt) return view._lastSt;
    return null;
  }

  // =========================================================================
  // 1. REPLAYS: CUT DIRECTLY TO REPLAY VIEW (NO ZOOM-DOWN INTO THE ICE)
  //    Game-start dive in bh141_v09141_b7.js is completely separate & untouched.
  // =========================================================================
  if (root.BubbleCINE && F.repcut > 0) {
    root.BubbleCINE.orbit = 0;
    root.BubbleCINE.zoom = 0;
  }

  // Hook v09141.js goalSeq so replays cut directly without descending from topCam
  function patchGoalSeq() {
    var P = R3.prototype;
    if (P.advanceGoalSeq && !P._adv141b7) {
      P._adv141b7 = 1;
      var oAdv = P.advanceGoalSeq;
      P.advanceGoalSeq = function (st, dt) {
        var GS = this.rep;
        if (F.repcut > 0 && GS && GS.goalSeq) {
          if (GS.phase === 'desc') {
            GS.topCam = null; // never lerp from top-down camera into the ice
            if (!GS._cutLogged) { GS._cutLogged = 1; LG.repCuts++; }
          }
          if (GS.phase === 'back') {
            // Cut cleanly back to live camera instead of flying back out
            GS.t = Math.max(GS.t || 0, 99);
          }
        }
        var r = oAdv.apply(this, arguments);
        if (F.repcut > 0 && this.rep && this.rep.goalSeq) {
          if (this.rep.phase === 'desc') {
            this._gsLerp = 1;
            this.rep.topCam = null;
          } else if (this.rep.phase === 'back') {
            this._gsLerp = 1;
          }
        }
        return r;
      };
    }
    if (P.cineStep && !P._cs141b7) {
      P._cs141b7 = 1;
      var oCS = P.cineStep;
      P.cineStep = function (R, st, dt, W, H) {
        if (F.repcut > 0 && root.BubbleCINE) {
          root.BubbleCINE.orbit = 0;
          root.BubbleCINE.zoom = 0;
        }
        if (F.repcut > 0 && R && R.cine && !R._cutLogged) {
          R._cutLogged = 1;
          LG.repCuts++;
        }
        return oCS.apply(this, arguments);
      };
    }
    if (P.draw && !P._dr141b7) {
      P._dr141b7 = 1;
      var oDraw = P.draw;
      P.draw = function (st, dt) {
        if (st) this._lastSt = st;
        if (F.repcut > 0 && this.phone && this.rep && this.pzc < 1) {
          this.pzc = 1; // bypass phone zip-zoom wait before replay cut
        }
        return oDraw.apply(this, arguments);
      };
    }
  }
  patchGoalSeq();
  setTimeout(patchGoalSeq, 300);

  // =========================================================================
  // 2. CINEMATIC VIEWS: HARD CUTS, WIDE DOME VIEWS, ICE-LEVEL TRACKING VIEWS
  // =========================================================================
  // Coordinates are in game-local space (x: 0..1 across rink, y: 0..L along rink, h: height above ice).
  // L3(x, y, h) maps to THREE.Vector3(y, h, x) inside view.G.
  var ANGLES = [
    // --- Big cinematic wide views around the dome ---
    {
      id: 'wideDome', group: 'wide', label: 'Wide Dome',
      eval: function (sh, u, f) {
        var a = (sh.a0 != null ? sh.a0 : 0.75) + (sh.dir || 1) * u * 0.045;
        return {
          p: [0.5 + 3.6 * Math.sin(a), L / 2 + 4.2 * Math.cos(a), 1.65],
          l: [0.5 + (f[0] - 0.5) * 0.25, L / 2 + (f[1] - L / 2) * 0.25, 0.14],
          fov: 46
        };
      }
    },
    {
      id: 'wideBar', group: 'wide', label: 'Wide Bar',
      eval: function (sh, u, f) {
        var d = sh.dir || 1;
        return {
          p: [-3.85, L / 2 + d * (0.65 + u * 0.06), 1.48],
          l: [0.5 + (f[0] - 0.5) * 0.2, L / 2 + (f[1] - L / 2) * 0.3, 0.15],
          fov: 48
        };
      }
    },
    {
      id: 'wideHigh', group: 'wide', label: 'Wide Corner High',
      eval: function (sh, u, f) {
        var s = sh.e ? 1 : -1;
        var sx = (sh.dir || 1) > 0 ? 3.3 : -2.4;
        return {
          p: [sx, L / 2 + s * (3.1 + u * 0.05), 2.35],
          l: [0.5 + (f[0] - 0.5) * 0.25, L / 2 + (f[1] - L / 2) * 0.25, 0.10],
          fov: 48
        };
      }
    },
    {
      id: 'wideEnd', group: 'wide', label: 'Wide End Room',
      eval: function (sh, u, f) {
        var d = sh.dir || 1;
        return {
          p: [0.5 + d * (1.75 + u * 0.04), sh.e ? L + 3.4 : -3.4, 1.55],
          l: [0.5 + (f[0] - 0.5) * 0.3, L / 2 + (f[1] - L / 2) * 0.35, 0.14],
          fov: 46
        };
      }
    },
    // --- Ice-level cinematic tracking views (reusable for live action & approaching the dome) ---
    {
      id: 'iceTrack', group: 'ice', label: 'Ice Track',
      eval: function (sh, u, f) {
        var side = sh.e ? 1.18 : -0.18;
        var py = cl(f[1], 0.25, L - 0.25);
        var cy = cl(py + (sh.dir || 1) * 0.32, 0.18, L - 0.18);
        return {
          p: [side, cy, 0.095],
          l: [cl(f[0], 0.08, 0.92), py, 0.035],
          fov: 48
        };
      }
    },
    {
      id: 'iceCrease', group: 'ice', label: 'Ice Crease',
      eval: function (sh, u, f) {
        var nearTop = f[1] > L / 2;
        var gy = nearTop ? L - 0.12 : 0.12;
        var sx = f[0] < 0.5 ? 0.86 : 0.14;
        return {
          p: [sx, gy, 0.075],
          l: [0.5 + (f[0] - 0.5) * 0.7, cl(f[1], 0.12, L - 0.12), 0.03],
          fov: 46
        };
      }
    },
    {
      id: 'iceBoards', group: 'ice', label: 'Ice Boards',
      eval: function (sh, u, f) {
        var sx = sh.e ? 0.93 : 0.07;
        var cy = cl(L / 2 + (f[1] - L / 2) * 0.55 + (sh.dir || 1) * u * 0.04, 0.2, L - 0.2);
        return {
          p: [sx, cy, 0.09],
          l: [cl(f[0], 0.1, 0.9), cl(f[1], 0.15, L - 0.15), 0.03],
          fov: 50
        };
      }
    },
    {
      id: 'iceSlot', group: 'ice', label: 'Ice Slot',
      eval: function (sh, u, f) {
        var endY = f[1] > L / 2 ? L - 0.18 : 0.18;
        var sx = (sh.dir || 1) > 0 ? 0.88 : 0.12;
        return {
          p: [sx, endY, 0.115],
          l: [cl(f[0], 0.12, 0.88), cl(f[1], 0.2, L - 0.2), 0.035],
          fov: 45
        };
      }
    },
    {
      id: 'iceApproach', group: 'ice', label: 'Ice Approach',
      eval: function (sh, u, f) {
        // Low ice-level angle just outside the glass looking into the rink — reusable as people approach the dome
        var a = (sh.a0 != null ? sh.a0 : 0.9) + (sh.dir || 1) * u * 0.05;
        return {
          p: [0.5 + 1.25 * Math.sin(a), L / 2 + 1.45 * Math.cos(a), 0.14],
          l: [0.5 + (f[0] - 0.5) * 0.65, L / 2 + (f[1] - L / 2) * 0.65, 0.04],
          fov: 47
        };
      }
    }
  ];

  var ANGLE_MAP = {};
  ANGLES.forEach(function (a) { ANGLE_MAP[a.id] = a; });

  if (R3.CINE) {
    R3.CINE.shots = ['wideDome', 'iceTrack', 'wideBar', 'iceCrease', 'wideHigh', 'iceBoards', 'iceApproach', 'wideEnd', 'iceSlot'];
    if (F.cinecut > 0) R3.CINE.blend = 0;
  }

  var oCineShot = R3.prototype.cineShot;
  R3.prototype.cineShot = function (sh, u, f) {
    if (sh && sh.n && ANGLE_MAP[sh.n]) {
      return ANGLE_MAP[sh.n].eval(sh, u || 0, f || [0.5, L / 2]);
    }
    return oCineShot ? oCineShot.call(this, sh, u, f) : { p: [-0.62, L / 2, 0.3], l: [0.5, L / 2, 0.03], fov: 40 };
  };

  var oCineCam = R3.prototype.cineCam;
  R3.prototype.cineCam = function (cam, st, mode, dt, W, H) {
    if (this.phone || !this.G || this.rep || (st && st.ft)) {
      if (this.cn) this.cn.k = 0;
      if (this.board) this.board.g.visible = false;
      return cam;
    }
    if (F.cinecut <= 0 && oCineCam) {
      return oCineCam.apply(this, arguments);
    }
    if (!this.board) this.buildBoard();
    var C = R3.CINE;
    var o = this.cn = this.cn || {
      k: 0, sh: null, t: 0, live: false, lt: 10,
      last: null, from: null, bt: 9, fx: [0.5, L / 2],
      i: 0, pan: null
    };
    if (mode === 2) {
      o.lt -= dt;
      if (o.lt <= 0) {
        o.live = !o.live;
        var span = o.live ? C.liveOn : C.liveOff;
        o.lt = span[0] + Math.random() * (span[1] - span[0]);
        if (o.live) o.sh = null;
      }
    } else {
      o.live = false;
      o.lt = Math.min(o.lt, 4);
    }
    var want = (mode === 1 || (mode === 2 && o.live)) ? 1 : 0;
    // Hard cut into and out of cinematic views
    if (want !== o.k) {
      o.k = want;
      if (want) { o.sh = null; LG.cineCuts++; }
    }
    if (!o.k) {
      o.sh = null; o.pan = null;
      if (this.board) this.board.g.visible = false;
      return cam;
    }
    var tf = st && st.p ? [st.p[0], st.p[1]] : [0.5, L / 2];
    var trackRate = (o.sh && ANGLE_MAP[o.sh.n] && ANGLE_MAP[o.sh.n].group === 'ice') ? 4.5 : 1.6;
    o.fx[0] += (tf[0] - o.fx[0]) * (1 - Math.exp(-dt * trackRate));
    o.fx[1] += (tf[1] - o.fx[1]) * (1 - Math.exp(-dt * trackRate));

    if (!o.sh || o.t >= o.sh.dur) {
      o.i = (o.i + 1) % C.shots.length;
      var pick = mode === 1 ? (Math.random() < 0.55 ? 'wideDome' : 'iceApproach') : C.shots[o.i];
      o.sh = {
        n: pick,
        dur: (mode === 1 ? 4.5 : C.dur0 + Math.random() * (C.dur1 - C.dur0)),
        dir: Math.random() < 0.5 ? -1 : 1,
        y0: L * (0.3 + Math.random() * 0.4),
        x0: 0.2 + Math.random() * 0.6,
        a0: Math.random() * 6.283,
        e: Math.random() < 0.5
      };
      o.t = 0;
      LG.cineCuts++;
      LG.lastAngle = pick;
    }
    o.t += dt;
    var s = this.cineShot(o.sh, o.t, o.fx);
    var G = this.G;
    var pos = G.localToWorld(new T.Vector3(s.p[1], s.p[2], s.p[0]));
    var look = G.localToWorld(new T.Vector3(s.l[1], s.l[2], s.l[0]));
    var fov = s.fov || 46;
    o.last = { pos: pos.clone(), look: look.clone(), fov: fov };

    if (this.board) {
      this.board.g.visible = true;
      this.drawBoard(st);
      this.board.g.rotation.y = Math.sin(this.clock * 0.5) * 0.04;
    }
    var pc = this.persp;
    pc.aspect = W / H;
    pc.fov = fov;
    pc.near = 0.02;
    pc.position.copy(pos);
    pc.up.set(0, 1, 0);
    pc.lookAt(look);
    pc.updateProjectionMatrix();
    this.focusPt = look;
    return pc;
  };

  // Manual / reusable cinematic angle controller (works on TV & in Practice!)
  var manual = { id: null, sh: null, t: 0, fx: [0.5, L / 2], lastAt: 0 };
  function hookManualRender(view) {
    if (!view || !view.gl || view._cine141Hook) return;
    view._cine141Hook = 1;
    var oR = view.gl.render.bind(view.gl);
    view.gl.render = function (scene, cam) {
      if (manual.id && ANGLE_MAP[manual.id] && scene === view.scene && view.G && view.persp && !view.rep) {
        var now = performance.now();
        var dt = manual.lastAt ? Math.min(0.05, (now - manual.lastAt) / 1000) : 0.016;
        manual.lastAt = now;
        manual.t += dt;
        var st = getSt(view);
        var tf = st && st.p ? [st.p[0], st.p[1]] : [0.5, L / 2];
        var trk = ANGLE_MAP[manual.id].group === 'ice' ? 5.0 : 2.0;
        manual.fx[0] += (tf[0] - manual.fx[0]) * (1 - Math.exp(-dt * trk));
        manual.fx[1] += (tf[1] - manual.fx[1]) * (1 - Math.exp(-dt * trk));
        var s = ANGLE_MAP[manual.id].eval(manual.sh, manual.t, manual.fx);
        var pos = view.G.localToWorld(new T.Vector3(s.p[1], s.p[2], s.p[0]));
        var look = view.G.localToWorld(new T.Vector3(s.l[1], s.l[2], s.l[0]));
        var pc = view.persp;
        var W = (view.cv && view.cv.clientWidth) || root.innerWidth || 1280;
        var H = (view.cv && view.cv.clientHeight) || root.innerHeight || 720;
        pc.aspect = W / H;
        pc.fov = s.fov || 46;
        pc.near = 0.02;
        pc.position.copy(pos);
        pc.up.set(0, 1, 0);
        pc.lookAt(look);
        pc.updateProjectionMatrix();
        return oR(scene, pc);
      }
      return oR(scene, cam);
    };
  }

  function activeView() {
    return (root.BHT && root.BHT.R3) || (root.PRAC && root.PRAC.R3) || (root.BHP && root.BHP.R3) || root.R3 || B._r3 || null;
  }
  setInterval(function () { var v = activeView(); if (v) hookManualRender(v); }, 400);

  B.CINE141 = {
    angles: ANGLES.map(function (a) { return { id: a.id, group: a.group, label: a.label }; }),
    cutTo: function (id, view) {
      var v = view || activeView();
      if (v) hookManualRender(v);
      if (!id || !ANGLE_MAP[id]) { manual.id = null; return false; }
      manual.id = id;
      manual.t = 0;
      manual.lastAt = performance.now();
      manual.sh = { n: id, dir: 1, a0: 0.75, e: false };
      LG.cineCuts++;
      LG.lastAngle = id;
      return true;
    },
    clearCut: function () { manual.id = null; },
    state: function () {
      var v = activeView();
      return {
        manual: manual.id,
        autoShot: v && v.cn && v.cn.sh ? v.cn.sh.n : null,
        cineActive: !!(manual.id || (v && v.cn && v.cn.k > 0.5)),
        cuts: LG.cineCuts,
        lastAngle: LG.lastAngle,
        repcut: F.repcut,
        cinecut: F.cinecut
      };
    }
  };

  // =========================================================================
  // 3. BAR PEOPLE: PHYSICALLY CROWD AROUND THE DOME WHEN GAME IS INTERESTING
  // =========================================================================
  var crowd = {
    interest: 0.12,
    pulse: 0,
    lastFx: null,
    lastScSum: 0,
    gathered: 0,
    total: 0
  };

  function initPatrons(view) {
    var P = view && view.pats;
    if (!P || !P.length || view._pats141Init) return;
    view._pats141Init = 1;
    var cx = L / 2, cz = 0.5;
    var n = P.length;
    crowd.total = n;
    for (var i = 0; i < n; i++) {
      var o = P[i];
      var b = o.m[0], hd = o.m[1];
      var hx = b.position.x, hz = b.position.z;
      var homeDist = Math.hypot(hx - cx, hz - cz);
      var sit = o.a < 0.35; // buildRoom sets a = sit ? .25 : .45
      // Assign a nicely spaced gathering spot around the dome perimeter (outside the dome table)
      var ang = Math.atan2(hz - cz, hx - cx) + ((i % 3) - 1) * 0.14;
      var ring = i % 2;
      var rx = 1.92 + ring * 0.52;
      var rz = 1.52 + ring * 0.46;
      var dx = cx + Math.cos(ang) * rx;
      var dz = cz + Math.sin(ang) * rz;
      // Nearby standing patrons gather first; far or seated patrons gather when excitement gets high
      var baseT = cl((homeDist - 2.6) / 9.5, 0.08, 0.68) + (sit ? 0.16 : 0);
      o._c141 = {
        hx: hx, hz: hz,
        dx: dx, dz: dz,
        x: hx, z: hz,
        sit: sit,
        standDy: sit ? 0.28 : 0, // seated patrons stand up slightly when walking to the dome
        thresh: cl(baseT, 0.10, 0.80),
        wph: Math.random() * 6.283,
        frac: 0
      };
    }
  }

  function updateInterest(st, dt) {
    if (F.crowdint >= 0) {
      crowd.interest = cl(F.crowdint, 0, 1);
      return crowd.interest;
    }
    crowd.pulse = Math.max(0, crowd.pulse - dt * 0.22);
    var target = 0.10;
    if (st) {
      // Puck speed excitement
      if (st.pv) {
        var sp = Math.hypot(st.pv[0] || 0, st.pv[1] || 0);
        target += cl(sp / 3.2, 0, 0.36);
      }
      // Puck near either net (scoring chance!)
      if (st.p) {
        var py = st.p[1];
        if (py < 0.45 || py > L - 0.45) target += 0.24;
      }
      // Active fight! Everyone rushes the dome
      if (st.ft) {
        target = Math.max(target, 0.95);
        crowd.pulse = Math.max(crowd.pulse, 0.85);
      }
      // Goals / posts / bars / big hits
      if (st.ev === 'goal') crowd.pulse = 1.0;
      else if (st.ev === 'post' || st.ev === 'bar') crowd.pulse = Math.max(crowd.pulse, 0.72);
      else if (st.ev === 'save' || st.ev === 'glove') crowd.pulse = Math.max(crowd.pulse, 0.48);

      if (st.fx && st.fx[0] !== crowd.lastFx) {
        crowd.lastFx = st.fx[0];
        if (st.fx[1] === 'B' || st.fx[1] === 'K') crowd.pulse = Math.max(crowd.pulse, 0.65);
        else if (st.fx[1] === 'C') crowd.pulse = Math.max(crowd.pulse, 0.35);
      }
      if (st.sc) {
        var sum = (st.sc[0] || 0) + (st.sc[1] || 0);
        if (sum > crowd.lastScSum) { crowd.pulse = 1.0; crowd.lastScSum = sum; }
        if (sum > 0 && Math.abs((st.sc[0] || 0) - (st.sc[1] || 0)) <= 1) target += 0.16;
      }
    }
    var want = cl(Math.max(target, crowd.pulse), 0, 1);
    var rate = want > crowd.interest ? 2.2 : 0.32;
    crowd.interest += (want - crowd.interest) * Math.min(1, dt * rate);
    return crowd.interest;
  }

  var _lastCrowdMs = 0;
  var oCheer = R3.prototype.cheerAnim;
  R3.prototype.cheerAnim = function (dt) {
    if (oCheer) oCheer.call(this, dt);
    var P = this.pats;
    if (!P || !P.length) return;
    initPatrons(this);
    var nowMs = performance.now();
    var rdt = _lastCrowdMs ? Math.min(0.1, Math.max(dt || 0.016, (nowMs - _lastCrowdMs) / 1000)) : (dt || 0.016);
    _lastCrowdMs = nowMs;
    var st = getSt(this);
    var intr = updateInterest(st, rdt);
    var spd = Math.max(0.1, F.crowdspd || 1) * 2.5;
    var gathered = 0;
    for (var i = 0; i < P.length; i++) {
      var o = P[i], c = o._c141;
      if (!c) continue;
      // How strongly this patron wants to crowd around the dome (0 = stay at bar, 1 = right at dome)
      var wantF = intr > c.thresh ? cl((intr - c.thresh) / Math.max(0.18, 1 - c.thresh), 0, 1) : 0;
      var tx = c.hx + (c.dx - c.hx) * wantF;
      var tz = c.hz + (c.dz - c.hz) * wantF;
      var ex = tx - c.x, ez = tz - c.z;
      var dist = Math.hypot(ex, ez);
      var step = Math.min(dist, spd * rdt);
      if (dist > 0.005) {
        c.x += (ex / dist) * step;
        c.z += (ez / dist) * step;
        c.wph += rdt * (7.5 + (i % 3));
      }
      var homeSpan = Math.max(0.25, Math.hypot(c.dx - c.hx, c.dz - c.hz));
      c.frac = cl(Math.hypot(c.x - c.hx, c.z - c.hz) / homeSpan, 0, 1);
      if (c.frac > 0.45) gathered++;

      var bob = dist > 0.04 ? Math.abs(Math.sin(c.wph)) * 0.075 : 0;
      var standUp = c.standDy * Math.min(1, c.frac * 2.5);
      o.m[0].position.x = c.x;
      o.m[0].position.z = c.z;
      o.m[0].position.y += bob + standUp;
      o.m[1].position.x = c.x;
      o.m[1].position.z = c.z;
      o.m[1].position.y += bob + standUp;
    }
    crowd.gathered = gathered;
    crowd.total = P.length;
    LG.crowdUpdates++;
  };

  B.CROWD141 = {
    get interest() { return crowd.interest; },
    get gathered() { return crowd.gathered; },
    get total() { return crowd.total; },
    setOverride: function (v) { F.crowdint = v; },
    state: function () {
      var v = activeView();
      var avgD = null;
      if (v && v.pats && v.pats.length) {
        var cx = L / 2, cz = 0.5, sum = 0;
        for (var i = 0; i < v.pats.length; i++) {
          var b = v.pats[i].m[0];
          sum += Math.hypot(b.position.x - cx, b.position.z - cz);
        }
        avgD = +(sum / v.pats.length).toFixed(2);
      }
      return {
        interest: +crowd.interest.toFixed(3),
        override: F.crowdint,
        gathered: crowd.gathered,
        total: crowd.total,
        avgDistToDome: avgD
      };
    }
  };
})(window);


/* ---- v0.9.150 Clean View3D Post-Pass (Draw-Call Trim, Flat Bases, Lighting Hook, Phone Replays) ---- */
(function (root) {
  'use strict';
  var T = root.THREE, B = root.Bubble, R3 = root.Bubble3D;
  if (!R3 || !R3.prototype || !T) return;
  var P = R3.prototype;
  var CFG = root.BH150 || {};
  var isPad = !!CFG.isPad;
  var qy = new T.Quaternion(), qn2 = new T.Quaternion(), AY = new T.Vector3(0, 1, 0);
  var phoneSmoother = (B && B.Net && B.Net.createPhoneSmoother) ? B.Net.createPhoneSmoother() : null;

  function applyPhoneRpSeq() {
    if (isPad && B && B.RPSEQ) {
      B.RPSEQ.rp1spd = 1;
      B.RPSEQ.desc = 1.2;
      B.RPSEQ.rew = 0.6;
    }
  }
  applyPhoneRpSeq();

  function clearPhoneReplay(v) {
    v.rep = null; v._gsRun = null; v._gsShow = null;
    v.wrArm = 0; v.wrQ = []; v.wrOn = false; v.reelOn = false; v.im = null;
    if (B) B.REPSLOW = 0;
    if (v.d) {
      var els = v.d.querySelectorAll('.b3rep,.b3bars,.b3ban,.b3flash,.b3ico,.b3gsico');
      for (var i = 0; i < els.length; i++) els[i].style.opacity = '0';
    }
    var C = v._gsCtl;
    if (C) {
      if (C.ov) C.ov.style.display = 'none';
      if (C.sk) { C.sk.style.opacity = '0'; C.sk.style.pointerEvents = 'none'; }
      C.ptr = {}; C.n = 0;
    }
  }

  // Phone whistle replays off (period breaks still show)
  if (P.whRec && !P.whRec._bh150) {
    var oWh = P.whRec;
    P.whRec = function (st) {
      if (this.phone) {
        var w = (st && st.wh) || 0;
        if (this.whN == null) { this.whN = w; this.whT = this.clock; return; }
        if (w === this.whN) return;
        var per = /^(END OF|OVERTIME|FINAL|TIED|SHOOTOUT)/.test((st && st.msg) || '') || !!(st && (st.ev === 'period' || st.ov >= 0));
        if (!per) { this.whN = w; this.whT = this.clock; return; }
      }
      return oWh.apply(this, arguments);
    };
    P.whRec._bh150 = 1;
  }

  // Phone goal replay = single 1x un-zoomed instant replay then flyback
  if (P.advanceGoalSeq && !P.advanceGoalSeq._bh150) {
    var oAdv = P.advanceGoalSeq;
    P.advanceGoalSeq = function (st, dt) {
      if (this.phone) applyPhoneRpSeq();
      var r = oAdv.apply(this, arguments);
      if (this.phone && this.rep && this.rep.goalSeq && (this.rep.phase === 'snap2' || this.rep.phase === 'slow' || this.rep.phase === 'aft')) {
        if (this.beginGoalFlyback) this.beginGoalFlyback();
      }
      return r;
    };
    P.advanceGoalSeq._bh150 = 1;
  }

  // Casual goalie after a goal (view-level only; replays still show the real save)
  if (P.gkPose && !P.gkPose._bh150) {
    var oGk = P.gkPose;
    P.gkPose = function (st, dt) {
      var inRep = !!(this._gsRun && /^(rew|snap1|snap2|slow)$/.test(this._gsRun.phase));
      if (st && st.pg && st.msg === 'GOAL!' && !this.rep && !inRep) {
        var st2 = Object.assign({}, st);
        if (st.gm) {
          st2.gm = [
            st.gm[0] ? [0, st.gm[0][1], st.gm[0][2]] : [0, 0, 0],
            st.gm[1] ? [0, st.gm[1][1], st.gm[1][2]] : [0, 0, 0]
          ];
        }
        var b9 = root.BH994 && root.BH994.st;
        if (b9) { for (var gi in b9) if (b9[gi]) { b9[gi].hit = null; b9[gi].lg = null; } }
        return oGk.call(this, st2, dt);
      }
      return oGk.apply(this, arguments);
    };
    P.gkPose._bh150 = 1;
  }

  // Draw-call & base-flatness pass before every scene render
  function preRenderPass(v) {
    if (v._bh150Done === v._bh150Frame) return;
    v._bh150Done = v._bh150Frame;
    try { if (B && B.VIS155 && B.VIS155.guard) B.VIS155.guard(v); } catch (eV) { }   /* v0.9.155 visibility guard right before the scene draw */
    var st = v._bh150St, dt = v._bh150Dt;

    // 1. One-time scene cleanup: hide unused REF (14 draw calls), hide obstructive phone_bar_set pillars, lower table_top
    if (v.ref && v.ref.g && v.ref.g.visible) v.ref.g.visible = false;
    /* v0.9.165: the arena GLB streams in after this one-time cleanup ran, so table_top was never lowered and its top
       (y ~ 0) z-fought the ice from overhead (blue wash at the start). Lower it once, as soon as it exists. */
    if (v.scene && !v._bh165TableLow) {
      var tt165 = v.scene.getObjectByName('table_top');
      if (tt165) { v._bh165TableLow = 1; if (!tt165.userData.bh150Low) { tt165.userData.bh150Low = 1; tt165.position.y -= 0.065; } }
    }
    if (v.scene && !v._bh150SceneClean) {
      v._bh150SceneClean = 1;
      v.scene.traverse(function (o) {
        if (o.name === 'REF') o.visible = false;
        if (o.name === 'table_top' && !o.userData.bh150Low) { o.userData.bh150Low = 1; o.position.y -= 0.065; }
        if (o.name === 'glass_dome_proc' && !o.userData.bh151Glass) { o.userData.bh151Glass = 1; if (v.arena) o.visible = false; else { o.scale.z = -1; o.position.y = 0; } }
        if (o.parent && o.parent.name === 'phone_bar_set' && o.isMesh && o.visible) {
          var pp = o.geometry && o.geometry.parameters;
          if (pp && (pp.height > 1 || (pp.height < 0.3 && pp.width > 2 && pp.depth < 0.5))) o.visible = false;
        }
      });
    }

    // 2. Clean skater/goalie proxies & keep bases flat on the ice
    for (var i = 0; i < (v.pl ? v.pl.length : 0); i++) {
      var p = v.pl[i];
      if (!p) continue;
      var k = p.userData && p.userData.sk;
      if (!k || !k.m) continue;
      var down = !!(st && ((st.kd && st.kd[i] > 0) || (st.dn && st.dn[i] > 0)));
      var modelOn = !!(k.m.visible && !k.pegged);

      if (modelOn) {
        // Hide proxy stick + blade + proxy body parts when animated GLB SkinnedMesh is showing
        if (p.userData.stick && p.userData.stick.visible) p.userData.stick.visible = false;
        if (p.userData.blade && p.userData.blade.visible) p.userData.blade.visible = false;
        if (p.userData.body && p.userData.body.length) {
          for (var b = 0; b < p.userData.body.length; b++) {
            if (p.userData.body[b] && p.userData.body[b].visible) p.userData.body[b].visible = false;
          }
        }
      }

      var sh = p.userData._bh150Sh;
      if (sh === undefined) {
        sh = p.userData._bh150Sh = null;
        for (var c = 0; c < p.children.length; c++) {
          if (p.children[c].geometry && p.children[c].geometry.type === 'CircleGeometry') { sh = p.children[c]; break; }
        }
      }
      if (sh) { sh.position.x = 0; sh.position.z = 0; }

      if (!modelOn || down) {
        if (k.m._bh150Out && k.m.quaternion.equals(k.m._bh150Out)) k.m.quaternion.copy(k.m._bh150Base);
        continue;
      }

      var w = k.m, an = st && st.a ? st.a[i] : null;
      var yaw = an != null ? Math.atan2(-Math.cos(an), Math.sin(an)) : new T.Euler().setFromQuaternion(p.quaternion, 'YXZ').y;
      qy.setFromAxisAngle(AY, yaw);
      var wb = (w._bh150Out && w.quaternion.equals(w._bh150Out)) ? w._bh150Base : w.quaternion.clone();
      if (Math.abs(p.quaternion.dot(qy)) > 0.99999) {
        if (w._bh150Out) { w.quaternion.copy(wb); w._bh150Out = null; }
      } else {
        qn2.copy(qy).invert().multiply(p.quaternion).multiply(wb);
        w._bh150Base = wb;
        w.quaternion.copy(qn2);
        w._bh150Out = w.quaternion.clone();
        p.quaternion.copy(qy);
      }
      if (w.position.y !== 0 && !(p.position.y > 0.0005)) w.position.y = 0;
      if (p.position.y < 0) p.position.y = 0;
    }

    // 3. Step cheap goal-net vertex-bulge deformation
    if (B && B.GoalNet && B.GoalNet.stepDeform) B.GoalNet.stepDeform(dt);

    // 4. Update Follow-Spot & balanced scene lighting (NEVER collapses on goals/menus!)
    if (B && B.Lighting && B.Lighting.update) B.Lighting.update(v, st, dt);
  }

  // Single clean outermost render wrapper
  if (P.render && !P.render._bh150) {
    var oRender = P.render;
    P.render = function (st, dt, opt) {
      var v = this;
      root.__bh150View = root.__b14view = v;
      if (isPad && phoneSmoother && st) st = phoneSmoother.filter(st);
      v._bh150St = st; v._bh150Dt = dt; v._bh150Frame = (v._bh150Frame || 0) + 1;

      var live = !!(v.phone && st && !st.pg && !st.rp && !st.hlmode && st.ov < 0);
      if (live && (v.rep || v._gsRun || v._gsShow || v.wrArm || (v.wrQ && v.wrQ.length) || v.wrOn || v.reelOn || v.im || (B && B.REPSLOW))) {
        clearPhoneReplay(v);
      }
      if (v.phone && st && !v.rep && !v.im && !v.reelOn && !v._gsRun) {
        st.mo = null;
        v.pzc = 0;
      }

      var g = v.gl;
      if (g && !g._bh150) {
        g._bh150 = 1;
        g.info.autoReset = false;
        var origGlRender = g.render;
        g.render = function (scene, cam) {
          if (scene === v.scene) preRenderPass(v);
          return origGlRender.call(g, scene, cam);
        };
      }
      if (g) g.info.reset();

      var res = oRender.call(this, st, dt, opt);

      if (live && (v.rep || v._gsRun || v._gsShow || v.wrArm || (v.wrQ && v.wrQ.length) || v.wrOn || v.reelOn || v.im || (B && B.REPSLOW))) {
        clearPhoneReplay(v);
      }
      if (v.phone && !v.rep && !v.im && !v.reelOn && !v._gsRun) v.pzc = 0;
      if (B && B.Lighting && B.Lighting.recordFrame) B.Lighting.recordFrame(g);
      return res;
    };
    P.render._bh150 = 1;
  }
})(window);


/* ===== v0.9.152 SR152: ONE full-screen slow-mo goal replay + end-board goal strobe =====
   Replaces the v0.9.122 scissored replay window / 3 mini-replay cards (multi-viewport passes that could leave the WebGL viewport shifted and the HUD overlapping).
   REPLAY: after the whistle beat, the last ~1 s of history frames (puck + players + goalies, replay-mode poses) plays at ~0.4x for ~2.5 s through ONE camera
   (shot-follow, low behind the puck on the shooter's side, easing toward the net mouth) rendered full-canvas over the live frame. No scissor, no viewport changes
   other than "full canvas", no extra render targets. A minimal "REPLAY · Tap to skip" pill; any tap on the canvas skips. When it ends (or the sim leaves its
   goal pause) the DOM is removed and the live camera / viewport / HUD are exactly what the normal render already drew.
   GOAL STROBE: one flat emissive cap strip (+ one additive glow strip) per end laid on the TOP of the end boards, ONLY the end behind the scored-on net, flashing
   team colour / white-hot for ~2.6 s. MeshBasicMaterial only: no lights, no shader, no particles. Possession lighting on the board tops is untouched. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, THREE = root.THREE, D = root.document;
  if (!R3 || !B || !THREE) return;
  var Q = String(root.location ? root.location.search : '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var x = parseFloat(m[1]); return isNaN(x) ? d : x; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function sm(x) { x = cl(x, 0, 1); return x * x * (3 - 2 * x); }
  function nowMs() { return (root.performance && performance.now()) || Date.now(); }
  var L = B.L || 2, GYv = B.GY || .128;
  var H = R3.H118, GH = B._ovh;
  function R162() { return !/[?&]rep162=0/.test(String(root.location ? root.location.search : '')); }   /* v0.9.162 replay controls toggle */
  var CFG = B.SR152 = {
    on: !/[?&]sr152=0/.test(Q) && !!H, len: qn('srlen', 2.5), rate: qn('srrate', .25), win: qn('srwin', .25), pre: qn('srpre', .17), post: qn('srpost', .08), nang: 3,
    pre158: qn('sr158pre', .1), post158: qn('sr158post', .3), fb158: qn('sr158fb', 1), maxSpan: qn('sr158max', 8),   /* v0.9.158 review: was 1.0, which cut off the shot / one-timer pass; 8 s safety ceiling only */ otWin: qn('sr158ot', .7), wins: [],
    beat: (B.F118 && B.F118.whbeat > 0) ? B.F118.whbeat : 1.4, flash: !/[?&]goalflash=0/.test(Q), flashLen: qn('flashlen', 2.6),
    log: { started: 0, ended: 0, tapped: 0, nohist: 0, errors: 0, scissorCalls: 0, lastWhy: '', lastErr: '' }
  };
  if (B.F118) B.F118.ovl = 0;                 // retire the scissored overlay window
  B.F126 = B.F126 || {}; B.F126.cards = 0;    // retire the 3 mini-replay cards

  // ---------------- DOM ----------------
  var pill = null, tap = null;
  function domOpen(v) {
    if (!pill) {
      pill = D.createElement('div'); pill.id = 'sr152pill'; pill.textContent = 'REPLAY 1/3';
      pill.style.cssText = 'position:fixed;left:50%;bottom:calc(104px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147482000;padding:8px 18px;border-radius:999px;background:rgba(8,14,30,.78);border:1px solid rgba(255,255,255,.35);color:#fff;font:800 13px/1 system-ui,sans-serif;letter-spacing:.07em;pointer-events:none;white-space:nowrap;text-shadow:0 1px 2px #000a';
      tap = D.createElement('div'); tap.id = 'sr152tap';
      tap.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:55;background:transparent;touch-action:none;-webkit-tap-highlight-color:transparent';
      tap.addEventListener('pointerdown', function (e) { var vv = B._r3; if (vv && vv._sr) { e.preventDefault(); e.stopPropagation(); if (R162()) { CFG.log.down162 = (CFG.log.down162 || 0) + 1; } else if (vv._sr.phase === 'play' && vv._sr.ang > 0) { CFG.log.tapped++; end(vv, 'tap'); } else { CFG.log.blocked = (CFG.log.blocked || 0) + 1; } } }, true);   /* v0.9.162: skip decided on release by REP162 (tap vs drag/pinch), locked for the whole first angle */
    }
    pill.textContent = 'REPLAY 1/3';   /* v0.9.155 */
    D.body.appendChild(tap); D.body.appendChild(pill);
  }
  function domClose() { if (pill && pill.parentNode) pill.parentNode.removeChild(pill); if (tap && tap.parentNode) tap.parentNode.removeChild(tap); }

  // ---------------- replay ----------------
  /* v0.9.158 goal replay window: from ~0.1 s before the scoring team's shooter releases the puck (for a one-timer, ~0.1 s before
     the pass that set it up was released) to ~0.3 s after the puck crosses the line. Uses the recorded shot event sht=[serial, shooter, kind]
     and possession c. Fallback when no shot/release is found: ~1 s before the crossing. The span is capped at maxSpan (1.0 s of play,
     = 4 s per angle / 12 s for all three angles at quarter speed) so the 14 s goal-break watchdog never cuts a replay. v0.9.158 review: cap raised to 8 s; the watchdogs are extended while a long replay plays (sim.js SR158). */
  function teamOf158(i) { return i < 6 ? 0 : 1; }
  /* v0.9.158: time the puck last crossed the scored-on goal line into the net. Team t scores in the net at t ? L-GY : GY (Bubble goalOf). */
  function tGoal158(F, team) {
    var L2 = B.L || 2, GY2 = B.GY || .128, line = team ? L2 - GY2 : GY2, dir = team ? 1 : -1, tg = null;
    for (var i = 1; i < F.length; i++) { var a = F[i - 1], b = F[i]; if (!a || !a.p || !b || !b.p) continue;
      var y0 = a.p[1], y1 = b.p[1];
      if ((y0 - line) * (y1 - line) <= 0 && (y1 - y0) * dir > 0 && Math.abs(b.p[0] - .5) < .2) tg = b.t; }
    if (tg == null) { var lf = F[F.length - 1]; return lf && lf.t != null ? lf.t : 0; }
    return tg;
  }
  function win158(F, team, tG, last) {
    var n = F.length, i, first = F[0].t, dir = team ? 1 : -1, info = { kind: 'fallback' };   /* team t attacks toward t ? L-GY : GY */
    var iG = n - 1; for (i = 0; i < n; i++) { if (F[i].t >= tG - 1e-6) { iG = i; break; } }
    var shot = null;
    for (i = iG; i >= 1; i--) { var a = F[i - 1], b = F[i]; if (!b || !b.sht) continue;
      var ps = a && a.sht ? a.sht[0] : null;
      if (b.sht[0] !== ps && b.sht[1] >= 0 && teamOf158(b.sht[1]) === team && b.t <= tG + .02) { shot = { t: b.t, who: b.sht[1], kind: b.sht[2], i: i }; break; } }
    var start = null;
    if (shot) {
      start = shot.t; info.kind = shot.kind || 'shot'; info.shooter = shot.who; info.tShot = +shot.t.toFixed(3);
      var oneT = shot.kind === 'onetimer';
      // reception: last frame before the shot where the shooter gained the puck
      var iR = -1; for (i = shot.i; i >= 1; i--) { if (F[i].c === shot.who && F[i - 1].c !== shot.who) { iR = i; break; } if (F[i - 1].c === shot.who && i < shot.i - 1) break; }
      if (!oneT && iR >= 0 && shot.t - F[iR].t <= CFG.otWin) {   // redirected soon after receiving: treat as a one-timer
        var from = F[iR - 1].c; if (from >= 0 && from !== shot.who && teamOf158(from) === team) oneT = true; else if (from < 0) {
          for (var j = iR - 1; j >= 1 && F[iR].t - F[j].t < 1.2; j--) { if (F[j].c >= 0) { if (F[j].c !== shot.who && teamOf158(F[j].c) === team) oneT = true; break; } } } }
      if (oneT) {
        var tPass = null;
        for (i = (iR >= 0 ? iR : shot.i) - 1; i >= 1; i--) { var c0 = F[i - 1].c;
          if (c0 != null && c0 >= 0 && c0 !== shot.who && teamOf158(c0) === team && F[i].c !== c0) { tPass = F[i].t; info.passer = c0; break; }
          if (c0 === shot.who) break; }
        if (tPass != null) { start = tPass; info.kind = 'onetimer'; info.tPass = +tPass.toFixed(3); }
      }
    } else {
      // no shot event: last release by a scoring-team skater before the goal, puck then heading toward that net
      for (i = iG; i >= 1; i--) { var p0 = F[i - 1], p1 = F[i]; if (!p0 || !p1) continue; var cc = p0.c;
        if (cc == null || cc < 0 || teamOf158(cc) !== team) continue; if (p1.c === cc) continue;
        var dtv = p1.t - p0.t, vy = dtv > 0 ? (p1.p[1] - p0.p[1]) / dtv : 0;
        if (vy * dir > .15 || tG - p1.t < .05) { start = p1.t; info.kind = 'release'; info.shooter = cc; break; } }
    }
    var t1 = Math.min(last, tG + CFG.post158), t0;
    if (start != null) t0 = Math.max(first, start - CFG.pre158); else t0 = Math.max(first, tG - CFG.fb158);
    info.rawSpan = +(t1 - t0).toFixed(3); info.capped = 0;
    if (t1 - t0 > CFG.maxSpan) { t0 = Math.max(first, t1 - CFG.maxSpan); info.capped = 1; }   /* safety ceiling only (8 s of play) */
    info.need = +(CFG.beat + CFG.nang * (t1 - t0) / CFG.rate + 3).toFixed(2);   /* sim seconds the goal break must stay open for beat + 3 angles */
    if (t1 - t0 < .35) t0 = Math.max(first, t1 - .35);
    info.tG = +tG.toFixed(3); info.t0 = +t0.toFixed(3); info.t1 = +t1.toFixed(3); info.span = +(t1 - t0).toFixed(3);
    info.last = +(+last).toFixed(3); info.n = n; info.histFrom = +first.toFixed(3); info.startFound = start != null ? +start.toFixed(3) : null;
    CFG.wins.push(info); if (CFG.wins.length > 20) CFG.wins.shift(); CFG.lastWin = info;
    return { t0: t0, t1: t1 };
  }
  function Pw(v, x, y, h) { return v.G.localToWorld(new THREE.Vector3(y, h || 0, x)); }
  function begin(v, team) {
    flashStart(v, team);
    if (v._sr) return;
    var S = v._sr = { phase: 'wait', team: team, t: 0, due: CFG.beat, gy: team ? L - GYv : GYv, dir: team ? 1 : -1, spr: [], hcs: undefined, hcr: undefined, cam: new THREE.PerspectiveCamera(50, 1, .01, 40), sp: null };
    S.fake = { ovl: 1, rate: CFG.rate, F: null, t: 0, wait: 0, segs: [], team: team, gy: S.gy, dir: S.dir };
    v._holdTill = nowMs() + (CFG.beat + CFG.nang * CFG.maxSpan / CFG.rate + 2) * 1000;   /* v0.9.158: cover the longest allowed replay */
    CFG.log.started++;
  }
  function openPlay(v, st) {
    var S = v._sr, F = (v.hist || []).slice();
    if (F.length < 4) { CFG.log.nohist++; return end(v, 'nohist'); }
    var last = F[F.length - 1].t, tG = tGoal158(F, S.team);   /* v0.9.158 fix: tGoalOf (older code) checks the wrong net for the scoring team; team t shoots at t ? L-GY : GY */
    if (!(tG > F[0].t)) tG = last - .3;
    var WN = win158(F, S.team, tG, last);   /* v0.9.158: shot (or one-timer pass) release -> just after the goal */
    var t0 = WN.t0, t1 = WN.t1; S.win158 = WN;
    if (t1 - t0 < .2) { CFG.log.nohist++; return end(v, 'short'); }
    v._holdTill = Math.max(v._holdTill || 0, nowMs() + (CFG.nang * (t1 - t0) / CFG.rate + 4) * 1000);
    S.F = F; S.t0 = t0; S.t1 = t1; S.ct = t0; S.fake.F = F;
    var f0 = H.frameAt(F, tG); S.side = f0 && f0.p && f0.p[0] < .5 ? 1 : -1;
    S.phase = 'play'; S.t = 0; S.ang = 0;
    if (v.resetGkReplay) v.resetGkReplay();
    domOpen(v);
  }
  function end(v, why) {
    var S = v._sr; if (!S) return;
    v._sr = null; v.rep = null; v._noPose = false; v._holdTill = 0; CFG.log.ended++; if (v._repProps) { for (var _rk in v._repProps) { try { v.G.remove(v._repProps[_rk]); } catch (e) {} } v._repProps = null; } CFG.log.lastWhy = why;
    domClose();
    try { if (v.resetGkReplay) v.resetGkReplay(); } catch (e) { }
    try { var cvv = v.cv; if (v.gl && cvv) { v.gl.setScissorTest(false); v.gl.setViewport(0, 0, cvv.clientWidth, cvv.clientHeight); } } catch (e2) { }
  }
  function OT174(S) { return !!(S && S.win158 && S.win158.kind === 'onetimer') && !/[?&]otpull=0/.test(location.search); }   /* v0.9.174 */
  function pass(v, st, dt) {
    var S = v._sr, gl = v.gl, cv = v.cv, W = cv.clientWidth, Hh = cv.clientHeight, F = S.F;
    var _dtR = dt > 0 && dt < .25 ? dt : .016;
    S.ct += _dtR * (S.rate162 > 0 ? S.rate162 : CFG.rate);   /* v0.9.162: speed slider (default = CFG.rate) */
    if (S.ct >= S.t1) {
      if ((S.ang || 0) < CFG.nang - 1) { S.ang = (S.ang || 0) + 1; S.ct = S.t0; S.sp = null; CFG.log.angles = (CFG.log.angles || 0) + 1; if (pill) pill.textContent = 'REPLAY ' + (S.ang + 1) + '/3 \u00b7 Tap to skip'; }
      else return end(v, 'done');
    }
    var fr = H.frameAt(F, cl(S.ct, F[0].t, F[F.length - 1].t)); if (!fr || !fr.p) return end(v, 'noframe');
    var show = H.showFromFr(fr, st || { sc: [0, 0] }); show.ft = H.ftAt(F, S.ct);
    var p = cl((S.ct - S.t0) / Math.max(.01, S.t1 - S.t0), 0, 1), k = sm(p), pk = fr.p, aspect = Math.max(.2, W / Math.max(1, Hh));
    var look, pos;
    if (S.ang === 1) {          // angle 2: low side view across the rink, slow drift toward the net
      look = [lerp(pk[0], .5, .25), lerp(pk[1], S.gy, .25 + .2 * k), .02];
      var ot174b = OT174(S);   /* v0.9.174: modest pullback (further to the side, a little higher) on a one-timer goal */
      pos = [cl(pk[0] + S.side * (.42 - .05 * k + (ot174b ? .12 : 0)), .04, .96), cl(pk[1] - S.dir * (.10 - .12 * k), .04, L - .04), .10 + .03 * k + (ot174b ? .06 : 0)];
    } else if (S.ang === 2) {   // angle 3: behind the scored-on net, looking out at the shooter, gentle rise
      look = [pk[0], pk[1], .02];
      pos = [cl(.5 - S.side * (.06 + .06 * k), .1, .9), S.gy + S.dir * (.36 - .04 * k), .34 + .05 * k];   /* high enough to look over the net */
    } else {                    // angle 1: v0.9.152 shot-follow, low behind the puck on the shooter's side
      look = [lerp(pk[0], .5, .12 + .38 * k), lerp(pk[1], S.gy, .12 + .38 * k), .02];
      var back = .36 - .08 * k, sd = S.side * (.12 - .06 * k), ot174 = OT174(S);
      if (ot174) { back += .16; }   /* v0.9.174: modest pullback on a one-timer goal so the centre player's angle shows */
      pos = [cl(pk[0] + sd, .08, .92), cl(pk[1] - S.dir * back, .06, L - .06), .19 + .05 * k + (ot174 ? .05 : 0)];
    }
    if (!S.sp) S.sp = { pos: pos.slice(), look: look.slice() };
    else { var e = 1 - Math.exp(-Math.max(.001, dt) * 7); for (var i = 0; i < 3; i++) { S.sp.pos[i] = lerp(S.sp.pos[i], pos[i], e); S.sp.look[i] = lerp(S.sp.look[i], look[i], e); } }
    var cam = S.cam; cam.position.copy(Pw(v, S.sp.pos[0], S.sp.pos[1], S.sp.pos[2])); cam.up.set(0, 1, 0); cam.lookAt(Pw(v, S.sp.look[0], S.sp.look[1], S.sp.look[2]));
    if (S.orb162 && B.REP162 && B.REP162.cam) { try { B.REP162.cam(v, S, cam, fr); } catch (eO) { if (!CFG.log.orbErr) CFG.log.orbErr = String(eO); } }   /* v0.9.162: user orbit / pinch zoom */
    cam.fov = aspect < 1 ? 64 : 50; cam.aspect = aspect; cam.near = .01; cam.far = 40; cam.updateProjectionMatrix();
    // history frame + replay-mode poses at the replay rate (same machinery the old overlay used)
    var spr0 = v.spr, dt0 = v._dt, off0 = v._offMask, hs0 = v.hcSeen, hr0 = v.hcRun;
    v.spr = S.spr; v.rep = S.fake; v._dt = Math.max(1e-4, dt); v._noPose = false; v._offMask = 0; v.hcSeen = S.hcs; v.hcRun = S.hcr;
    var drawRep = function () {
      try { v.place(show); } finally { S.hcs = v.hcSeen; S.hcr = v.hcRun; v.hcSeen = hs0; v.hcRun = hr0; v.spr = spr0; v.rep = null; v._dt = dt0; v._offMask = off0; }
      if (fr && fr.r135 && v.pl) {
        try {
          for (var ri in fr.r135) {
            var ro = fr.r135[ri], rp = v.pl[ri]; if (!rp || !ro) continue;
            rp.quaternion.set(ro[0], ro[1], ro[2], ro[3]); rp.position.y = ro[4];
          }
        } catch (eR) {}
      }
      // ONE full-canvas draw over the live frame: no scissor, viewport = whole canvas
      if (v.rep161Apply) { try { v.rep161Apply(fr); } catch (e161) { if (!v._rep161Err) { v._rep161Err = 1; try { console.warn('[v0.9.161 replay pose]', e161); } catch (e2) {} } } }
      // ONE full-canvas draw over the live frame: no scissor, viewport = whole canvas
      gl.setScissorTest(false); gl.setViewport(0, 0, W, Hh); gl.clear(true, true, true);
      if (!/[?&]rep161=0/.test(String(root.location ? root.location.search : '')) && gl.info && gl.info.autoReset === false) gl.info.reset();   /* v0.9.161: new renderer frame so skinned bodies update their bone matrices for the replay pose (gear follows bones) */
      gl.render(v.scene, cam);
    };
    if (v.withRepGear) v.withRepGear(fr, drawRep); else drawRep();
    S.passes = (S.passes || 0) + 1;
  }

  // ---------------- goal strobe on the end-board tops ----------------
  var STROBE_Y = .0765, HALF = .26, TEAMCOL = [0xff5a6e, 0x3aa8ff];
  function flashBuild(v) {
    if (v._gf) return v._gf;
    var G = v.G; if (!G) return null;
    var gf = v._gf = { t: -1, team: 0, ends: [] };
    for (var e = 0; e < 2; e++) {
      var y = e ? L + .015 : -.015;
      var strip = new THREE.Mesh(new THREE.BoxGeometry(.03, .0035, HALF * 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      strip.position.set(y, STROBE_Y, .5); strip.visible = false; strip.renderOrder = 8; strip.name = 'goal_strobe_' + e; strip.frustumCulled = false;
      var gg = new THREE.PlaneGeometry(.10, HALF * 2 + .08); gg.rotateX(-Math.PI / 2);
      var glow = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.position.set(y, STROBE_Y + .001, .5); glow.visible = false; glow.renderOrder = 9; glow.frustumCulled = false; glow.name = 'goal_strobe_glow_' + e;
      G.add(strip); G.add(glow); gf.ends.push({ strip: strip, glow: glow });
    }
    return gf;
  }
  function flashStart(v, team) { if (!CFG.flash) return; var gf = flashBuild(v); if (!gf) return; gf.t = 0; gf.team = team ? 1 : 0; }
  function flashTick(v, dt) {
    var gf = v._gf; if (!gf || gf.t < 0) return;
    gf.t += dt; var t = gf.t, T = CFG.flashLen, env = t < T - .6 ? 1 : Math.max(0, (T - t) / .6);
    for (var e = 0; e < 2; e++) { var o = gf.ends[e], act = e === gf.team && t < T; o.strip.visible = o.glow.visible = act; }
    if (t >= T) { gf.t = -1; return; }
    var o2 = gf.ends[gf.team], ph = Math.floor(t * 16) & 1, hot = ph === 1;
    o2.strip.material.color.setHex(hot ? 0xffffff : TEAMCOL[gf.team]);
    o2.glow.material.color.setHex(hot ? 0xfff2cc : TEAMCOL[gf.team]);
    o2.glow.material.opacity = (hot ? .95 : .7) * env;
    o2.strip.scale.set(1, hot ? 1.6 : 1, hot ? 1.05 : 1);
  }

  // ---------------- render wrapper (outermost) ----------------
  function install() {
    if (R3.prototype._sr152) return true; if (!R3.prototype.render) return false; R3.prototype._sr152 = 1;
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var v = this, S = v._sr;
      if (v._gf) { try { flashTick(v, dt > 0 && dt < .25 ? dt : .016); } catch (ef) { } }
      if (!S || !st) return oRen.apply(this, arguments);
      try {
        if (S.phase === 'wait') { S.t += dt > 0 && dt < .25 ? dt : .016; if (!st.pg && S.t > .2) { end(v, 'live'); S = null; } else if (S.t >= S.due) openPlay(v, st); }
        else if (S.phase === 'play' && !st.pg) end(v, 'live');
      } catch (e) { CFG.log.errors++; CFG.log.lastErr = String(e); end(v, 'error'); }
      S = v._sr; var active = !!(S && S.phase === 'play');
      v._noPose = active;
      var r = oRen.apply(this, arguments); v._noPose = false;
      if (active) { try { pass(v, st, dt); } catch (e2) { CFG.log.errors++; CFG.log.lastErr = String(e2); try { console.error('[v0.9.152 replay]', e2); } catch (e3) { } v.rep = null; end(v, 'error'); } }
      return r;
    };
    CFG.begin = begin; CFG.end = end;
    return true;
  }
  CFG.begin = begin; CFG.end = end; CFG.flashStart = flashStart;
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 200) clearInterval(iv); }, 50); }
})(window);

/* ===== v0.9.155 VIS155: skater body visibility guard =====
   Playtest: a skater's body can vanish while he keeps playing (shadow / stick left behind). Captured frames showed every
   skater's model root, Body mesh and parents still visible, scale 1, opacity 1, bones finite, skinned bounds normal size and
   in place, so the cause is not proven. This guard runs once per rendered frame and, for each active skater that is not
   intentionally pegged (low-perf peg mode) and whose root is not parked off the rink, restores the root, the model wrap,
   its inner model and the Body mesh to visible with normal scale and full opacity. Helmet / visor / stick meshes are never
   touched, so gear legitimately knocked off stays off. ?vis155=0 disables. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble;
  if (!R3 || !R3.prototype || /[?&]vis155=0/.test(String(root.location ? root.location.search : ''))) return;
  var LOG = (B || {}).VIS155 = { frames: 0, fixes: 0, byPlayer: {}, last: '' };
  function fixScale(o, tag, i) { if (o && (Math.abs(o.scale.x) < 1e-3 || Math.abs(o.scale.y) < 1e-3 || Math.abs(o.scale.z) < 1e-3)) { o.scale.set(1, 1, 1); note(i, tag + ' scale'); } }
  function note(i, why) { LOG.fixes++; LOG.byPlayer[i] = (LOG.byPlayer[i] || 0) + 1; LOG.last = i + ':' + why; }
  function guard(v) {
    if (!v || !v.pl) return; LOG.frames++;
    for (var i = 0; i < v.pl.length && i < 12; i++) {
      var p = v.pl[i]; if (!p) continue;
      var k = p.userData && p.userData.sk; if (!k || !k.m) continue;
      if (k.pegged) continue;                                   // intentional low-perf peg
      var pp = p.position; if (Math.abs(pp.x) > 20 || Math.abs(pp.z) > 20 || pp.y < -5) continue;   // parked off the rink
      if (!p.visible) { p.visible = true; note(i, 'root hidden'); }
      fixScale(p, 'root', i);
      if (!k.m.visible) { k.m.visible = true; note(i, 'model hidden'); }
      fixScale(k.m, 'model', i);
      var inner = k.mm || k.m.children[0];
      if (inner && inner !== k.m) { if (!inner.visible) { inner.visible = true; note(i, 'inner hidden'); } }
      if (!k._vis155Body || !k._vis155Body.parent) { k._vis155Body = null; k.m.traverse(function (o) { if (!k._vis155Body && o.isMesh && o.name === 'Body') k._vis155Body = o; }); }
      var b = k._vis155Body;
      /* v0.9.166: during replays, keep active non-pegged players above the opaque ice plane (y=0) */
      if ((v.rep || v.reelOn) && pp.y < -0.04) { pp.y = 0; note(i, 'replay root under ice'); }
      if ((v.rep || v.reelOn) && k.m.position && k.m.position.y < -0.04) { k.m.position.y = 0; note(i, 'replay model under ice'); }
      if (b) {
        if (b.frustumCulled !== false) { b.frustumCulled = false; }
        var q = b; while (q && q !== p) { if (!q.visible) { q.visible = true; note(i, 'body ancestor hidden'); } q = q.parent; }
        if (!b.visible) { b.visible = true; note(i, 'body hidden'); }
        var mt = Array.isArray(b.material) ? b.material : [b.material];
        for (var j = 0; j < mt.length; j++) { var m = mt[j]; if (!m) continue; if (m.visible === false) { m.visible = true; note(i, 'body material hidden'); } if (m.opacity < .99) { m.opacity = 1; note(i, 'body opacity'); } if (m.colorWrite === false) { m.colorWrite = true; note(i, 'body colorWrite'); } }
      }
    }
  }
  LOG.guard = guard;
  function install() {
    if (R3.prototype._vis155) return true; if (!R3.prototype.render) return false; R3.prototype._vis155 = 1;
    var oRen = R3.prototype.render;
    R3.prototype.render = function () { try { guard(this); } catch (e) { if (!LOG.err) LOG.err = String(e); } return oRen.apply(this, arguments); };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 200) clearInterval(iv); }, 50); }
})(window);


/* ===== v0.9.156 UP156: upright guard + stale replay cleanup =====
   TIPPED SKATER: a skater's model could stay rolled onto its side (dive lean up to +-0.9 rad, or a shot-miss fall) after the
   move that wrote the roll stopped updating it, and the v0.9.150 base-flattening pass could save that rolled orientation as
   k.m._bh150Base and put it back. Every rendered frame, an active skater who is not knocked down, not diving, not in a
   shot-miss fall / get-up and not in a fight gets his model (and a rolled saved base) back to upright, keeping his facing.
   Real dives, knockdowns, falls and fights are left alone. ?up156=0 disables.
   STALE REPLAY: once the goal replays have ended, or the sim has left the goal break, any leftover replay state (_sr) and its
   full-screen tap layer are cleared, so a tap in the top-down casual break always reaches the game. ?sr156=0 disables. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble;
  if (!R3 || !R3.prototype) return;
  var Q = String(root.location ? root.location.search : '');
  var UP = !/[?&]up156=0/.test(Q), SR = !/[?&]sr156=0/.test(Q);
  var LOG = (B || {}).UP156 = { frames: 0, upright: 0, base: 0, staleSr: 0, staleTap: 0, byPlayer: {} };
  function yawOnly(q) { var n = Math.hypot(q.y, q.w); if (n < 1e-6) { q.set(0, 0, 0, 1); } else { q.set(0, q.y / n, 0, q.w / n); } }
  function rolled(q) { return Math.abs(q.x) > 0.02 || Math.abs(q.z) > 0.02; }
  function guard(v, st) {
    if (!v || !v.pl || !st) return; LOG.frames++;
    var now = (root.performance && performance.now()) || Date.now();
    var since = v._up156Since || (v._up156Since = {});
    for (var i = 0; i < v.pl.length && i < 12; i++) {
      var p = v.pl[i]; if (!p) continue;
      var k = p.userData && p.userData.sk; if (!k || !k.m || k.gk || k.pegged) { since[i] = 0; continue; }
      if (B && B.TR && B.TR[i] && B.TR[i].k === 'G') continue;
      var pp = p.position; if (Math.abs(pp.x) > 20 || Math.abs(pp.z) > 20 || pp.y < -5) continue;
      var m = k.m;
      if (m._bh150Base && rolled(m._bh150Base)) { yawOnly(m._bh150Base); LOG.base++; }
      var busy = (st.dn && st.dn[i] > 0) || (st.kd && st.kd[i] > 0) || (v.pr && v.pr.o && v.pr.o[i]) || (v.dv && v.dv.on && v.dv.on[i])
        || (v.shT && v.shT.i === i && (v.shT.ph === 'fall' || v.shT.ph === 'getup')) || (v.ftIdx && v.ftIdx[i] != null) || (st.ft && (st.ft.a === i || st.ft.b === i));
      if (busy) { since[i] = 0; continue; }
      var isRolled = rolled(m.quaternion) || m.position.y < -0.004;
      if (!isRolled) { since[i] = 0; continue; }
      if (!since[i]) { since[i] = now; continue; }
      if (now - since[i] < 1200) continue;
      if (rolled(m.quaternion)) yawOnly(m.quaternion);
      if (m._bh150Out) m._bh150Out = null;
      if (m.position.y < -0.004 && !(pp.y > 0.0005)) m.position.y = 0;
      LOG.upright++; LOG.byPlayer[i] = (LOG.byPlayer[i] || 0) + 1;
    }
  }
  function staleReplay(v, st) {
    var S = v._sr, tap = root.document.getElementById('sr152tap'), pill = root.document.getElementById('sr152pill');
    var now = (root.performance && performance.now()) || Date.now();
    if (S) {
      if (!S._w156) S._w156 = now;
      var over = st && !st.pg;                                   // sim left the goal break
      var tooLong = false;
      if (over || tooLong) { try { if (B.SR152 && B.SR152.end) B.SR152.end(v, 'stale156'); } catch (e) { } v._sr = null; v._holdTill = 0; LOG.staleSr++; S = null; tap = root.document.getElementById('sr152tap'); pill = root.document.getElementById('sr152pill'); }
    }
    if (!v._sr) {
      if (tap && tap.parentNode) { tap.parentNode.removeChild(tap); LOG.staleTap++; }
      if (pill && pill.parentNode) pill.parentNode.removeChild(pill);
    }
  }
  function install() {
    if (R3.prototype._up156) return true; if (!R3.prototype.render) return false; R3.prototype._up156 = 1;
    var oRen = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      if (SR) { try { staleReplay(this, st); } catch (e0) { } }
      var r = oRen.apply(this, arguments);
      if (UP && !(this._sr && this._sr.phase === 'play')) { try { guard(this, st); } catch (e1) { if (!LOG.err) LOG.err = String(e1); } }
      return r;
    };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 200) clearInterval(iv); }, 50); }
})(window);

/* ===== v0.9.158 HL158: hit / collision highlight cameras hold on the hit =====
   Before: highlight clips used the 'focus' camera (look = 80% event point + 20% puck) and the whistle clip (kind 'wstop')
   set its focus to the puck at the whistle, so its tail cameras (mw / cine1-3) followed the puck away from the moment.
   Now: hit-type highlight clips aim at the stored event position with no puck pull, and a whistle clip picks the best recent
   hit / moment before the whistle (from the highlight list) and centres on it. With no such moment, behaviour is unchanged.
   Goal replays (SR152) are not touched. ?hl158=0 disables. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble; if (!R3 || !R3.prototype || /[?&]hl158=0/.test(String(root.location ? root.location.search : ''))) return;
  var LOG = (B || {}).HL158 = { hits: 0, hlLocked: 0, wstopLocked: 0, wstopPlain: 0, last: null };
  var HITK = { check: 1, bigcheck: 1, knockdown: 1, poke: 1, glass: 1, fightko: 1 };
  var MOMK = { check: 1, bigcheck: 1, knockdown: 1, poke: 1, glass: 1, fightko: 1, post: 1, bar: 1, glove: 1, steal: 1, onetimer: 1, netkiss: 1, flurry: 1, rim: 1 };
  function install() {
    if (R3.prototype._hl158) return true; if (!R3.prototype.clipRep || !R3.prototype.shot || !R3.prototype.hlEv) return false; R3.prototype._hl158 = 1;
    var oEv = R3.prototype.hlEv;
    R3.prototype.hlEv = function (st) { var e = oEv.apply(this, arguments) || [];
      try { if (e.length) { var L0 = this._hl158L = this._hl158L || []; for (var i = 0; i < e.length; i++) { if (e[i] && e[i][0] && e[i][1]) { L0.push({ k: e[i][0], t: this.clock, p: [e[i][1][0], e[i][1][1]] }); LOG.hits++; } } while (L0.length > 40) L0.shift(); } } catch (er) { }
      return e; };
    var oClip = R3.prototype.clipRep;
    R3.prototype.clipRep = function (c) {
      var lock = false, cc = c;
      try {
        if (c && c.k && HITK[c.k] && c.p) lock = true;
        else if (c && c.k === 'wstop') {
          var best = null, list = (this._hl158L || []).concat((this.hl || []).map(function (h) { return { k: h.k, t: h.t, p: h.p }; })), HK = R3.HLK || {};
          for (var i = 0; i < list.length; i++) { var h = list[i]; if (!h || !MOMK[h.k] || !h.p) continue; if (h.t > c.t + .05 || c.t - h.t > 8) continue;
            var sc = (HK[h.k] ? HK[h.k][0] : 1) - (c.t - h.t) * .15; if (!best || sc > best.sc) best = { sc: sc, h: h }; }
          if (best) { cc = {}; for (var kk in c) cc[kk] = c[kk]; cc.p = [best.h.p[0], best.h.p[1]]; cc.t = Math.max(c.F[0].t + .1, Math.min(c.t, best.h.t)); lock = true; LOG.wstopLocked++; LOG.last = { wstop: best.h.k, p: cc.p, dt: +(c.t - best.h.t).toFixed(2) }; }
          else LOG.wstopPlain++;
        }
      } catch (e0) { LOG.err = String(e0); }
      var rep = oClip.call(this, cc);
      if (rep && lock) { rep.lock158 = 1; if (cc.k !== 'wstop') LOG.hlLocked++; }
      return rep;
    };
    var oShot = R3.prototype.shot;
    R3.prototype.shot = function (kind, fr, Rp, dt, cut) {
      if (Rp && Rp.lock158 && Rp.fp && fr && fr.p && kind !== 'top') { var f2 = {}; for (var k in fr) f2[k] = fr[k]; f2.p = [Rp.fp[0], Rp.fp[1]]; return oShot.call(this, kind, f2, Rp, dt, cut); }
      return oShot.apply(this, arguments);
    };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 200) clearInterval(iv); }, 50); }
})(window);

/* ===== v0.9.159 BH159: full view reset on a new game (Play Again / tap after game over), fight-lockup watchdog,
   error log for Copy Metrics, loose-helmet floor fix, ragdoll root cleanup ===== */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, D = root.document; if (!R3 || !R3.prototype) return;
  var Q = String(root.location ? root.location.search : '');
  var M = root.BH159 = { ver: 'v0.9.165', ev: [], errs: [], resets: 0, wd: 0, wdLast: null, helmFixed: 0, ragCleared: 0, frames: 0 };
  function now() { return (root.performance && performance.now()) || Date.now(); }
  function ts() { return +(now() / 1000).toFixed(2); }
  M.log = function (kind, info) { M.ev.push({ t: ts(), k: kind, i: info == null ? undefined : info }); if (M.ev.length > 60) M.ev.shift(); };
  M.err = function (e, where) { var s = String(e && e.stack || e && e.message || e).slice(0, 900); M.errs.push({ t: ts(), w: where || '', e: s }); if (M.errs.length > 20) M.errs.shift(); M.errN = (M.errN || 0) + 1; try { console.error('[bh159 ' + (where || '') + ']', e); } catch (x) { } };
  root.addEventListener('error', function (e) { if (e && e.message) M.err(e.error || e.message, 'window'); });
  root.addEventListener('unhandledrejection', function (e) { M.err(e && e.reason, 'promise'); });

  function view() { return B && B._r3 || (root.BHP && root.BHP.R3) || (root.BHT && root.BHT.R3) || null; }
  function rmEl(id) { var e = D.getElementById(id); if (e && e.parentNode) e.parentNode.removeChild(e); }
  function showAll(v) {
    if (!v || !v.pl) return;
    v._offMask = 0;
    for (var i = 0; i < v.pl.length; i++) { var p = v.pl[i]; if (!p) continue; p.visible = true;
      var k = p.userData && p.userData.sk; if (k && k.m && !k.pegged) k.m.visible = true; }
    if (v.puck) v.puck.visible = true;
  }
  function hideFades(v) {
    try { if (v && v.d) { ['.b3fade', '.b3rep', '.b3bars', '.b3ban', '.b3flash'].forEach(function (s) { var e = v.d.querySelector(s); if (e) e.style.opacity = 0; }); } v.fadeOut = 0; } catch (e) { }
    try { var f = D.getElementById('ov118fade'); if (f) f.style.opacity = 0; } catch (e) { }
    rmEl('sr152tap'); rmEl('sr152pill');
  }
  // Clear everything the 3D view holds between games. Sim state is reset by sim.reset() itself.
  M.viewReset = function (why) {
    var v = view(); M.resets++; M.log('reset', why || '');
    if (!v) return false;
    try { if (v._sr && B.SR152 && B.SR152.end) B.SR152.end(v, 'reset159'); } catch (e) { }
    v._sr = null; v.rep = null; v._holdTill = 0; v._noPose = false;
    if (v._repProps) { for (var _rk1 in v._repProps) { try { v.G.remove(v._repProps[_rk1]); } catch (e) {} } v._repProps = null; }
    v._ovPend = null; if (v._ov) { try { v._ov.phase = 'gone'; } catch (e) { } v._ov = null; }
    v._cine = null; v._im118 = null; v._tvOn = false; v._gsRun = null; v.wrOn = false; if (v.wrQ) v.wrQ = [];
    v._hl158L = []; v.lock158 = 0;
    v.ftIdx = null; v._ftCam = null;
    v._offMask = 0;
    showAll(v); hideFades(v);
    try { if (v.resetGkReplay) v.resetGkReplay(); } catch (e) { }
    // music: resume a suspended audio context; the music tick itself follows the new game state
    try { var Mi = root.BHMUSIC && BHMUSIC.engine, ctx = Mi && (Mi.ctx || Mi.ac || Mi.context); if (ctx && ctx.state === 'suspended' && ctx.resume) ctx.resume(); M.musicResumed = !!(ctx && ctx.state); } catch (e) { }
    M._wdT = 0; M._wdKey = null;
    return true;
  };
  // hook sim.reset (Play Again button, tap after game over, new game from the menu all go through it)
  function hookReset() {
    var S = B && B.Sim; if (!S || !S.prototype || !S.prototype.reset) return false; if (S.prototype._bh159) return true; S.prototype._bh159 = 1;
    var oR = S.prototype.reset;
    S.prototype.reset = function () { var r = oR.apply(this, arguments); try { if (view()) M.viewReset('sim.reset'); } catch (e) { M.err(e, 'reset'); } return r; };
    return true;
  }
  if (!hookReset()) { var n0 = 0, iv0 = setInterval(function () { if (hookReset() || ++n0 > 200) clearInterval(iv0); }, 50); }

  // ---------- watchdog: view stuck in a replay / goal / fade state while the sim is live ----------
  var WDSEC = 4;
  function fadeStuck() { try { var f = D.getElementById('ov118fade'); if (f && parseFloat(f.style.opacity) > .9) return 'ov118fade'; } catch (e) { } return null; }
  function watchdog(v, st) {
    if (!v || !st) return;
    var live = !st.pg && !(st.pz > 0) && !(st.over >= 0) && !st.ft && !(v.ftIdx);
    var why = null;
    if (live) {
      if (v._sr) why = 'sr';
      else if (v.rep && !v.reelOn) why = 'rep';
      else if (v._holdTill && v._holdTill > now() + 1500 && !v._im118) why = 'hold';
      else if (v._ov && v._ov.phase !== 'gone') why = 'ov';
      else why = fadeStuck();
      if (!why && v.pl && !v._sr) { var hid = 0, tot = 0; for (var i = 0; i < v.pl.length && i < 12; i++) { var p = v.pl[i]; if (!p) continue; tot++; var k = p.userData && p.userData.sk; if (!p.visible || (k && k.m && !k.m.visible && !(k.peg && k.peg.visible))) hid++; } if (tot && hid >= tot - 1) why = 'hidden'; }
    }
    var t = now();
    if (!why) { M._wdT = 0; M._wdKey = null; return; }
    if (M._wdKey !== why) { M._wdKey = why; M._wdT = t; M._wdProg = v._sr ? (v._sr.ct || 0) + (v._sr.ang || 0) * 100 + (v._sr.t || 0) : (v.rep ? v.rep.t || 0 : 0); return; }
    var prog = v._sr ? (v._sr.ct || 0) + (v._sr.ang || 0) * 100 + (v._sr.t || 0) : (v.rep ? v.rep.t || 0 : 0);
    if (why !== 'hidden' && Math.abs(prog - M._wdProg) > 1e-4 && (t - M._wdT) < WDSEC * 1000) { /* progressing: keep waiting unless it never finishes */ }
    if (t - M._wdT < WDSEC * 1000) return;
    M.wd++; M.wdLast = { t: ts(), why: why }; M.log('watchdog', why);
    try { if (v._sr && B.SR152 && B.SR152.end) B.SR152.end(v, 'wd159'); } catch (e) { }
    v._sr = null; v.rep = null; v._holdTill = 0; v._noPose = false; v._ovPend = null;
    if (v._repProps) { for (var _rk2 in v._repProps) { try { v.G.remove(v._repProps[_rk2]); } catch (e) {} } v._repProps = null; }
    if (v._ov) { try { v._ov.phase = 'gone'; } catch (e) { } v._ov = null; }
    v._cine = null; v._tvOn = false;
    showAll(v); hideFades(v);
    M._wdT = 0; M._wdKey = null;
  }

  // ---------- loose helmets: keep the prop's lowest point on the ice (a tilted helmet's centre sits above its rim) ----------
  var _b159 = null;
  function helmFloor(v) {
    if (v.rep || (v._sr && v._sr.phase === 'play')) return;
    var H = v.hlm; if (!H || !H.props || !H.props.length || !root.THREE) return;
    if (!_b159) _b159 = new THREE.Box3();
    for (var j = 0; j < H.props.length; j++) { var Qp = H.props[j]; if (!Qp || Qp.dead || !Qp.g || Qp.kind !== 'h') continue; var g = Qp.g;
      // a loose helmet more than 1.3 s after it came off has landed; if its lowest point is still above the ice, settle it
      if (!(Qp.t > 1.3) || Qp.fly) continue;
      g.updateMatrixWorld(true); _b159.setFromObject(g);
      var lo = _b159.min.y; if (!isFinite(lo)) continue;
      if (lo < -.002) { g.position.y += (.0005 - lo); Qp.yRest = g.position.y; M.helmFixed++; }
      else if (lo > .012) { g.position.y -= (lo - .001); Qp.yRest = g.position.y; M.helmFixed++; }
    }
  }

  // ---------- ragdoll root cleanup: after a rag135 ragdoll ends, clear leftover root tilt on skaters that are back up ----------
  function ragClean(v, st) {
    var R = B.RAG135; if (!R || !v.pl || !st) return;
    var was = v._r159was || (v._r159was = {});
    for (var i = 0; i < 12 && i < v.pl.length; i++) {
      var act = !!R.active[i], p = v.pl[i];
      if (was[i] && !act && p) {
        var down = (st.dn && st.dn[i] > 0) || (st.kd && st.kd[i] > 0);
        if (!down && !(v.rep || v._sr)) { var q = p.quaternion; if (Math.abs(q.x) > .05 || Math.abs(q.z) > .05) { var n = Math.hypot(q.y, q.w) || 1; q.set(0, q.y / n, 0, q.w / n); M.ragCleared++; } if (p.position.y > .02 || p.position.y < -.01) { p.position.y = 0; M.ragCleared++; } }
      }
      was[i] = act;
    }
  }

  // event tracking for metrics
  var prev = {};
  function track(v, st) {
    if (!st) return;
    var ft = !!st.ft; if (ft !== !!prev.ft) M.log(ft ? 'fight start' : 'fight end', st.ft ? st.ft.ph : undefined); prev.ft = ft;
    var sc = st.sc ? st.sc[0] + st.sc[1] : 0; if (prev.sc != null && sc !== prev.sc) M.log('goal', st.sc.slice()); prev.sc = sc;
    var sr = v._sr ? v._sr.phase + '/' + (v._sr.ang || 0) : ''; if (sr !== (prev.sr || '')) M.log('goal replay', sr || 'end'); prev.sr = sr;
    var rp = !!v.rep; if (rp !== !!prev.rp) M.log('replay', rp ? 'start' : 'end'); prev.rp = rp;
    var ov = st.over; if (ov !== prev.ov && ov != null) M.log('game over state', ov); prev.ov = ov;
  }

  function install() {
    if (R3.prototype._bh159r) return true; if (!R3.prototype.render) return false; R3.prototype._bh159r = 1;
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments); M.frames++; B._r3 = this;
      if (!/[?&]bh159=0/.test(Q)) {
        try { track(this, st); } catch (e) { }
        try { watchdog(this, st); } catch (e) { if (!M.wdErr) { M.wdErr = 1; M.err(e, 'watchdog'); } }
        try { helmFloor(this); } catch (e) { if (!M.hErr) { M.hErr = 1; M.err(e, 'helm'); } }
        try { ragClean(this, st); } catch (e) { if (!M.rErr) { M.rErr = 1; M.err(e, 'rag'); } }
      }
      return r;
    };
    return true;
  }
  if (!install()) { var n1 = 0, iv1 = setInterval(function () { if (install() || ++n1 > 200) clearInterval(iv1); }, 50); }

  // ---------- Copy Metrics report ----------
  M.report = function () {
    var v = view(), sim = (root.BHP && BHP.sim) || (root.BHT && BHT.sim), L = [];
    L.push('Bubble Hockey ' + M.ver + ' metrics  ' + new Date().toString());
    L.push('page: ' + location.pathname.split('/').pop() + location.search + '  screen ' + innerWidth + 'x' + innerHeight + ' dpr ' + (devicePixelRatio || 1));
    try { var mt = D.getElementById('bh150met'); L.push('fps: ' + (mt ? mt.textContent : '?') + (root.BH_ANIM_FPS ? '  anim fps ' + Math.round(BH_ANIM_FPS) : '') + (root.BH_ANIM_TIER != null ? '  anim tier ' + BH_ANIM_TIER : '')); } catch (e) { }
    if (v) {
      var cam = ''; try { var c = v.persp && v.persp.parent ? 'persp' : 'ortho'; cam = 'camMode=' + v.camMode + ' pzc=' + (v.pzc != null ? (+v.pzc).toFixed(2) : '-'); } catch (e) { }
      L.push('view: ' + cam + '  sr=' + (v._sr ? v._sr.phase + '/' + (v._sr.ang || 0) : 'none') + '  rep=' + (v.rep ? 'yes' : 'no') + '  holdTill=' + (v._holdTill ? Math.round(v._holdTill - now()) + 'ms' : 0) + '  ov=' + (v._ov ? v._ov.phase : 'none') + '  offMask=' + (v._offMask | 0) + '  ftIdx=' + (v.ftIdx ? 'yes' : 'no'));
      try { var vis = []; for (var i = 0; i < v.pl.length && i < 12; i++) { var p = v.pl[i], k = p.userData && p.userData.sk; vis.push((p.visible ? 1 : 0) + '' + (k && k.m ? (k.m.visible ? 1 : 0) : '-') + (k && k.pegged ? 'p' : '')); } L.push('players visible(root,model): ' + vis.join(' ')); } catch (e) { }
      try { var sp = null; v.scene.traverse(function (o) { if (o.isSpotLight && o.name === 'bh150_followspot') sp = o; }); if (sp) L.push('spotlight intensity ' + sp.intensity.toFixed(3) + ' visible ' + sp.visible); } catch (e) { }
    }
    if (sim) L.push('sim: msg=' + (sim.msg || '') + ' pg=' + !!sim.pg + ' pause=' + (+(sim.pause || 0)).toFixed(2) + ' over=' + sim.over + ' sc=' + (sim.sc || []).join('-') + ' per=' + sim.per + ' time=' + Math.round(sim.time || 0) + ' ft=' + (sim.ft ? sim.ft.ph : 'none'));
    try { var mi = root.BHMUSIC && BHMUSIC.info ? BHMUSIC.info() : null; if (mi) { var ctx = BHMUSIC.engine && (BHMUSIC.engine.ctx || BHMUSIC.engine.ac); L.push('music: started=' + mi.started + ' ctx=' + (ctx ? ctx.state : '?') + ' cfg=' + JSON.stringify(mi.cfg)); } else L.push('music: n/a'); } catch (e) { L.push('music: err'); }
    L.push('resets=' + M.resets + ' watchdog restores=' + M.wd + (M.wdLast ? ' last ' + JSON.stringify(M.wdLast) : '') + ' loop errors=' + (M.errN || 0) + ' frames=' + M.frames);
    L.push('events (t s, since load):'); M.ev.forEach(function (e) { L.push('  ' + e.t + '  ' + e.k + (e.i !== undefined ? '  ' + JSON.stringify(e.i) : '')); });
    L.push('errors (' + M.errs.length + '):'); M.errs.forEach(function (e) { L.push('  ' + e.t + ' [' + e.w + '] ' + e.e); });
    try { if (root.__BH_ERRS && __BH_ERRS.length) L.push('load errors: ' + __BH_ERRS.join(' | ')); } catch (e) { }
    return L.join('\n');
  };
})(window);

/* ===== v0.9.161 REP161: goal replays show the live visual pose =====
   Live, some player motion is applied on top of the simulation and never reached the replay history: the goalie toss
   flight over the net (gktoss), peg knock-off slides (pegStep) and ragdoll bone poses. Each live rendered frame now
   stamps the final drawn pose of every player (root position/rotation/visibility, model wrap, every bone) on the newest
   history frame, together with a small loose-gear template per loose helmet/stick. The SR152 goal replay interpolates
   those stamps back onto the players right before its draw, so the replayed bodies, gear and loose props match live.
   Live play is untouched (record only reads). ?rep161=0 disables. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, THREE = root.THREE;
  if (!R3 || !B || !THREE) return;
  if (/[?&]rep161=0/.test(String(root.location ? root.location.search : ''))) return;
  var LOG = B.REP161 = { stamped: 0, applied: 0, gearBuilt: 0, gearFromTemplate: 0, err: '' };
  function r4(x) { return Math.round(x * 10000) / 10000; }
  function nodes(k) {
    if (k._n161 && k._n161.root === k.m) return k._n161;
    var list = []; k.m.traverse(function (o) { list.push(o); });
    return (k._n161 = { root: k.m, list: list });
  }
  function stamp(v) {
    var h = v.hist; if (!h || !h.length || !v.pl) return;
    var fr = h[h.length - 1]; if (fr.v161) return;
    var out = [];
    for (var i = 0; i < 12; i++) {
      var p = v.pl[i]; if (!p) { out.push(null); continue; }
      var k = p.userData && p.userData.sk, e = [r4(p.position.x), r4(p.position.y), r4(p.position.z), r4(p.quaternion.x), r4(p.quaternion.y), r4(p.quaternion.z), r4(p.quaternion.w), p.visible ? 1 : 0];
      if (k && k.m) {
        var m = k.m; e.push(r4(m.position.x), r4(m.position.y), r4(m.position.z), r4(m.quaternion.x), r4(m.quaternion.y), r4(m.quaternion.z), r4(m.quaternion.w), m.visible ? 1 : 0);
        var L = nodes(k).list, b = [];
        for (var j = 0; j < L.length; j++) { var o = L[j]; if (!o.isBone) continue; b.push(r4(o.quaternion.x), r4(o.quaternion.y), r4(o.quaternion.z), r4(o.quaternion.w), r4(o.position.x), r4(o.position.y), r4(o.position.z)); }
        e.push(b);
      }
      out.push(e);
    }
    fr.v161 = out; LOG.stamped++;
    // loose gear templates: remember how each loose helmet / stick looked when it was live, so a replay never rebuilds it from a later pose
    var H = v.hlm;
    if (H && H.props && v.G) {
      var T = v._gear161 || (v._gear161 = {}), live = {};
      for (var q = 0; q < H.props.length; q++) {
        var Q = H.props[q]; if (!Q || Q.dead || !Q.g) continue;
        var key = Q.kind + ':' + Q.i; live[key] = 1;
        if (!T[key] || T[key].src !== Q.g) { var c = Q.g.clone(); c.traverse(function (o) { o.visible = true; }); T[key] = { src: Q.g, c: c }; }
      }
      for (var kk in T) if (!live[kk] && T[kk].gone == null) T[kk].gone = v.clock;
      for (var k2 in T) if (T[k2].gone != null && v.clock - T[k2].gone > 20) delete T[k2];
    }
  }
  var _qa = null, _qb = null, _qo = null;
  function sq(ax, ay, az, aw, bx, by, bz, bw, t, o) {
    if (!_qa) { _qa = new THREE.Quaternion(); _qb = new THREE.Quaternion(); _qo = new THREE.Quaternion(); }
    _qa.set(ax, ay, az, aw).normalize(); _qb.set(bx, by, bz, bw).normalize(); _qo.copy(_qa).slerp(_qb, t);
    o.quaternion.copy(_qo);
  }
  function lp(a, b, t) { return a + (b - a) * t; }
  R3.prototype.rep161Apply = function (fr) {
    var v = this; if (!fr || !v.pl) return;
    var F = (v._sr && v._sr.F) || null, A = fr, Bf = fr, t = 0;
    if (F && F.length) {
      var ct = v._sr.ct, lo = 0, hi = F.length - 1;
      while (lo < hi) { var md = (lo + hi + 1) >> 1; if (F[md].t <= ct) lo = md; else hi = md - 1; }
      A = F[lo]; Bf = F[Math.min(F.length - 1, lo + 1)];
      if (A.t != null && Bf.t > A.t) t = Math.max(0, Math.min(1, (ct - A.t) / (Bf.t - A.t)));
    }
    var va = A && A.v161, vb = Bf && Bf.v161;
    if (!va && !vb) return;
    if (!va) { va = vb; t = 1; } if (!vb) vb = va;
    for (var i = 0; i < 12; i++) {
      var p = v.pl[i], a = va[i], b = vb[i] || a; if (!p || !a) continue;
      p.position.set(lp(a[0], b[0], t), lp(a[1], b[1], t), lp(a[2], b[2], t));
      sq(a[3], a[4], a[5], a[6], b[3], b[4], b[5], b[6], t, p);
      p.visible = (t < .5 ? a[7] : b[7]) === 1;
      var k = p.userData && p.userData.sk;
      if (k && k.m && a.length > 8 && b.length > 8) {
        var m = k.m;
        m.position.set(lp(a[8], b[8], t), lp(a[9], b[9], t), lp(a[10], b[10], t));
        sq(a[11], a[12], a[13], a[14], b[11], b[12], b[13], b[14], t, m);
        if (m._bh150Out) m._bh150Out = null;
        var ba = a[16], bb = b[16] || ba;
        if (ba && bb) {
          var L = nodes(k).list, n = 0, lim = Math.min(ba.length, bb.length);
          for (var j = 0; j < L.length && n + 6 < lim; j++) {
            var o = L[j]; if (!o.isBone) continue;
            sq(ba[n], ba[n + 1], ba[n + 2], ba[n + 3], bb[n], bb[n + 1], bb[n + 2], bb[n + 3], t, o);
            o.position.set(lp(ba[n + 4], bb[n + 4], t), lp(ba[n + 5], bb[n + 5], t), lp(ba[n + 6], bb[n + 6], t));
            n += 7;
          }
        }
      }
    }
    LOG.applied++;
  };
  // record after the whole live frame (all wrappers, including toss / peg / ragdoll) has drawn
  function installRec() {
    if (R3.prototype._rep161rec) return true; if (!R3.prototype.render) return false; R3.prototype._rep161rec = 1;
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try { if (!this.rep && !this._gsRun && !(this._sr && this._sr.phase === 'play')) stamp(this); } catch (e) { if (!LOG.err) LOG.err = String(e && e.stack || e); }
      return r;
    };
    return true;
  }
  if (!installRec()) { var n0 = 0, iv0 = setInterval(function () { if (installRec() || ++n0 > 200) clearInterval(iv0); }, 50); }
  // loose-gear replay clones: prefer the live prop clone, then the remembered template, then rebuild
  if (R3.prototype.withRepGear) {
    var oW = R3.prototype.withRepGear;
    R3.prototype.withRepGear = function (fr, fn) {
      var v = this, T = v._gear161, pool = null;
      if (T && fr && fr.hlmP && fr.hlmP.length) {
        pool = v._repProps || (v._repProps = {});
        for (var j = 0; j < fr.hlmP.length; j++) {
          var e = fr.hlmP[j], key = e[0] + ':' + e[1];
          if (pool[key] || !T[key]) continue;
          var cg = T[key].c.clone(); cg.traverse(function (o) { o.visible = true; if (o.isMesh) o.frustumCulled = false; }); v.G.add(cg); pool[key] = cg; LOG.gearFromTemplate++;
        }
      }
      return oW.call(this, fr, fn);
    };
  }
})(window);

/* ===== v0.9.162 REP162: full-screen goal replay controls =====
   On the existing full-screen SR152 goal replay (no picture-in-picture, no old overlay window):
   - LENGTH and SPEED sliders along the bottom. Untouched, the replay plays the automatic window at quarter speed.
     LENGTH moves the clip start earlier (longer) or later (shorter) inside the recorded history; the end (just after the goal) stays put.
   - One finger drag orbits the replay camera around the play; two finger pinch zooms. No two-finger pan.
   - Skip taps: ignored for the WHOLE first angle (leftover taps from shooting). From the second angle on, one tap goes to the next
     angle; a tap on the last angle ends the replay. A drag, a pinch or a slider touch is never a skip tap.
   ?rep162=0 turns all of this off (v0.9.161 replay behaviour). Light: DOM only while a replay plays, a few multiplies per replay frame. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, THREE = root.THREE, D = root.document;
  if (!R3 || !B || !THREE || !B.SR152) return;
  var Q = String(root.location ? root.location.search : '');
  if (/[?&]rep162=0/.test(Q)) return;
  var CFG = B.SR152;
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var x = parseFloat(m[1]); return isNaN(x) ? d : x; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  var LOG = B.REP162 = { on: 1, log: { goals: 0, trimmed: 0, lenMoves: 0, spdMoves: 0, orbits: 0, pinches: 0, taps: 0, tapLocked: 0, tapAdvance: 0, tapEnd: 0, dragNotTap: 0 }, wins: [] };
  var MINLEN = .35, SPDMIN = .08, SPDMAX = 1, TAPMOVE = 12, TAPMS = 600;

  // ---------------- window fix ----------------
  var W162 = !/[?&]win162=0/.test(Q), BACK = qn('win162back', .3), LATE = qn('win162late', 1.6);
  function teamOf(i) { return i < 6 ? 0 : 1; }
  function releases(F, team, tA, tG) {
    var out = [], dir = team ? 1 : -1;
    for (var i = 1; i < F.length; i++) {
      var a = F[i - 1], b = F[i]; if (!a || !b || !a.p || !b.p) continue;
      if (b.t <= tA + .03 || b.t > tG + .02) continue;
      var cc = a.c; if (cc == null || cc < 0 || teamOf(cc) !== team) continue;
      if (b.c === cc) continue;
      var dt = b.t - a.t; if (!(dt > 0)) continue;
      var vy = (b.p[1] - a.p[1]) / dt;
      out.push({ t: b.t, who: cc, toward: vy * dir });
    }
    return out;
  }
  function wentBack(F, dir, tA, tB) {
    var ext = null;
    for (var i = 0; i < F.length; i++) { var f = F[i]; if (!f || !f.p) continue;
      if (f.t < tA - .02) continue; if (f.t > tB + .001) break;
      var prog = f.p[1] * dir; if (ext == null || prog > ext) ext = prog; else if (ext - prog > BACK) return 1; }
    return 0;
  }
  var OTMAX = qn('win162otmax', 1.6);
  function oppHeldBetween(F, team, tA, tB) {
    for (var i = 0; i < F.length; i++) {
      var f = F[i]; if (!f || f.t <= tA + .03) continue; if (f.t > tB + .001) break;
      if (f.c != null && f.c >= 0 && teamOf(f.c) !== team) return f.t;
    }
    return null;
  }
  function win162(S) {
    var W = (S.win158 && S.win158.tG != null) ? S.win158 : CFG.lastWin, F = S.F;
    if (!W162 || !W || !F || F.length < 4) return;
    var t0old = S.t0, info = { t0old: t0old, t1: S.t1, kind: W.kind, changed: 0, why: 'keep' };
    LOG.wins.push(info); if (LOG.wins.length > 20) LOG.wins.shift();
    S.w162 = info;
    var team = S.team, tG = W.tG, tS = W.startFound != null ? W.startFound : S.t0, dir = team ? 1 : -1;
    // Check for puck going back up ice (rebound / clear / scramble), opponent possession, or an overly long window
    var back = wentBack(F, dir, tS, tG);
    var opp = oppHeldBetween(F, team, tS, tG);
    var tooLongOt = W.kind === 'onetimer' && (tG - tS) > OTMAX;
    if (back || opp != null || tooLongOt || (tG - tS) > LATE) {
      var R = releases(F, team, Math.max(tS, opp != null ? opp - .01 : tS), tG), pick = null;
      // Prefer the last scoring-team release after any backward travel / opponent touch that heads toward the net
      for (var k = R.length - 1; k >= 0; k--) {
        var r = R[k]; if (!(r.toward > .12 || tG - r.t < .15)) continue;
        if (!wentBack(F, dir, r.t, tG) && (tG - r.t) <= OTMAX) { pick = r; break; }
      }
      var nt0 = null;
      if (pick) {
        nt0 = Math.max(F[0].t, pick.t - CFG.pre158);
        info.why = back ? 'back+rel' : opp != null ? 'opp+rel' : tooLongOt ? 'otcap+rel' : 'late+rel';
        info.rel = +pick.t.toFixed(3); info.who = pick.who;
      } else if (back || opp != null || tooLongOt) {
        nt0 = Math.max(F[0].t, opp != null ? opp : tG - CFG.fb158);
        info.why = back ? 'back+fb' : opp != null ? 'opp+fb' : 'otcap+fb';
      }
      if (nt0 != null && nt0 > S.t0 + .05) { S.t0 = nt0; info.changed = 1; LOG.log.trimmed++; }
    }
    if (S.t1 - S.t0 < MINLEN) S.t0 = Math.max(F[0].t, S.t1 - MINLEN);
    info.t0 = +S.t0.toFixed(3); info.spanOld = +(S.t1 - t0old).toFixed(3); info.span = +(S.t1 - S.t0).toFixed(3);
  }

  // ---------------- length / speed ----------------
  function bounds(S) { var first = S.F[0].t; return { minT0: first, maxT0: Math.max(first, S.t1 - MINLEN) }; }
  function applyLen(S, u) {
    var b = bounds(S), t0 = b.maxT0 - u * (b.maxT0 - b.minT0);   // u=0 shortest, u=1 longest (earliest start)
    S.t0 = cl(t0, b.minT0, b.maxT0);
    if (S.ct < S.t0 || S.ct > S.t1) S.ct = S.t0;
  }
  function lenU(S) { var b = bounds(S); return b.maxT0 - b.minT0 > 1e-6 ? (b.maxT0 - S.t0) / (b.maxT0 - b.minT0) : 0; }

  // ---------------- DOM ----------------
  var ui = null, shown = null;
  function host() { return D.body; }
  var _bhScVis = null;
  function scoreHide(on) { var sc = D.getElementById('bhScore'); if (!sc) return; if (on) { if (_bhScVis === null) _bhScVis = sc.style.visibility || ''; sc.style.visibility = 'hidden'; } else if (_bhScVis !== null) { sc.style.visibility = _bhScVis; _bhScVis = null; } }
  function build() {
    if (ui) return ui;
    var css = D.createElement('style'); css.id = 'rep162css';
    css.textContent = '#rep162bar{position:fixed;left:50%;bottom:calc(56px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147482001;display:flex;gap:10px;align-items:center;box-sizing:border-box;width:calc(100% - 20px);max-width:560px;justify-content:center;padding:4px 10px;border-radius:16px;background:rgba(8,14,30,.72);border:1px solid rgba(255,255,255,.24);touch-action:none;pointer-events:auto;-webkit-tap-highlight-color:transparent}' +
      '#rep162bar .r{display:flex;align-items:center;gap:5px;flex:1 1 0;min-width:0;color:#fff;font:800 10px/1 system-ui,sans-serif;letter-spacing:.05em;white-space:nowrap;text-shadow:0 1px 2px #000a}' +
      '#rep162bar input[type=range]{flex:1 1 0;min-width:0;width:auto;height:36px;margin:0;accent-color:#ffd24a;background:transparent;touch-action:none}' +
      '#rep162bar b{min-width:34px;font-weight:800;color:#ffd24a;text-align:right;font-variant-numeric:tabular-nums}';
    D.head.appendChild(css);
    var bar = D.createElement('div'); bar.id = 'rep162bar';
    bar.innerHTML = '<div class="r"><span>LENGTH</span><input id="rep162len" type="range" min="0" max="1000" step="1" aria-label="Replay length"><b id="rep162lenv"></b></div>' +
      '<div class="r"><span>SPEED</span><input id="rep162spd" type="range" min="0" max="1000" step="1" aria-label="Replay speed"><b id="rep162spdv"></b></div>';
    ['pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'click'].forEach(function (n) { bar.addEventListener(n, function (e) { e.stopPropagation(); }, false); });
    ui = { bar: bar, len: bar.querySelector('#rep162len'), spd: bar.querySelector('#rep162spd'), lenv: bar.querySelector('#rep162lenv'), spdv: bar.querySelector('#rep162spdv') };
    ui.len.addEventListener('input', function () { var v = B._r3, S = v && v._sr; if (!S || S.phase !== 'play') return; applyLen(S, (+ui.len.value) / 1000); S.lenMoved = 1; LOG.log.lenMoves++; label(S); });
    ui.spd.addEventListener('input', function () { var v = B._r3, S = v && v._sr; if (!S) return; S.rate162 = spdOf((+ui.spd.value) / 1000); S.spdMoved = 1; LOG.log.spdMoves++; label(S); });
    return ui;
  }
  var SPDDEF = .35;
  function spdOf(x) { var r0 = CFG.rate || .25; if (x <= SPDDEF) return SPDMIN + (r0 - SPDMIN) * (x / SPDDEF); return r0 + (SPDMAX - r0) * ((x - SPDDEF) / (1 - SPDDEF)); }
  function xOfSpd(r) { var r0 = CFG.rate || .25; if (r <= r0) return SPDDEF * (r - SPDMIN) / Math.max(1e-6, r0 - SPDMIN); return SPDDEF + (1 - SPDDEF) * (r - r0) / (SPDMAX - r0); }
  function label(S) { if (!ui) return; ui.lenv.textContent = (S.t1 - S.t0).toFixed(1) + 's'; ui.spdv.textContent = (S.rate162 > 0 ? S.rate162 : CFG.rate).toFixed(2) + '\u00d7'; }
  function syncUI(S) { if (!ui) return; if (!S.lenMoved) ui.len.value = String(Math.round(lenU(S) * 1000)); if (!S.spdMoved) ui.spd.value = String(Math.round(xOfSpd(CFG.rate) * 1000)); label(S); }
  function show(S) { var u = build(); if (u.bar.parentNode !== host()) host().appendChild(u.bar); shown = S; syncUI(S); pillPlace(true); scoreHide(true); }
  function hide() { if (ui && ui.bar.parentNode) ui.bar.parentNode.removeChild(ui.bar); shown = null; pillPlace(false); scoreHide(false); }
  function pillPlace(on) { var p = D.getElementById('sr152pill'); if (!p) return; if (on) { if (!p._b162) p._b162 = p.style.bottom; p.style.bottom = 'calc(110px + env(safe-area-inset-bottom,0px))'; } else if (p._b162) { p.style.bottom = p._b162; } }

  // ---------------- pointer: orbit / pinch / tap ----------------
  var P = { ptr: {}, n: 0, pd: 0, x0: 0, y0: 0, t0: 0, moved: 0, multi: 0, id: null };
  function unrot(x, y) { try { var V = (root.BHP && BHP.V) || null; if (V && V.unrot) return V.unrot(x, y); } catch (e) { } return [x, y]; }
  function onTapLayer(e) { var t = e.target; return !!(t && t.id === 'sr152tap'); }
  function down(e) {
    var q = unrot(e.clientX, e.clientY);
    P.ptr[e.pointerId] = q; P.n = Object.keys(P.ptr).length;
    if (P.n === 1) { P.x0 = q[0]; P.y0 = q[1]; P.t0 = performance.now(); P.moved = 0; P.multi = 0; P.id = e.pointerId; }
    if (P.n >= 2) { P.multi = 1; var a = Object.keys(P.ptr).map(function (k) { return P.ptr[k]; }); P.pd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); }
  }
  function move(e) {
    if (!P.ptr[e.pointerId]) return;
    var v = B._r3, S = v && v._sr; if (!S || S.phase !== 'play') return;
    var q = unrot(e.clientX, e.clientY), pv = P.ptr[e.pointerId]; P.ptr[e.pointerId] = q;
    if (Math.hypot(q[0] - P.x0, q[1] - P.y0) > TAPMOVE) P.moved = 1;
    var o = S.orb162 || (S.orb162 = { yaw: 0, pitch: 0, zoom: 1 });
    if (P.n >= 2) {
      var a = Object.keys(P.ptr).map(function (k) { return P.ptr[k]; }), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
      if (P.pd > 8 && d > 8) { o.zoom = cl(o.zoom * (d / P.pd), .5, 2.6); LOG.log.pinches++; }
      P.pd = d;
    } else if (P.n === 1 && P.moved) {
      var Wd = Math.min(innerWidth, innerHeight) || 400;
      o.yaw = cl(o.yaw - (q[0] - pv[0]) / Wd * 3.4, -2.6, 2.6); o.pitch = cl(o.pitch + (q[1] - pv[1]) / Wd * 1.8, -.6, .9); LOG.log.orbits++;
    }
  }
  function up(e) {
    if (!P.ptr[e.pointerId]) return;
    delete P.ptr[e.pointerId]; P.n = Object.keys(P.ptr).length; P.pd = 0;
    if (e.pointerId !== P.id || P.n > 0) return;
    var v = B._r3, S = v && v._sr; if (!S || S.phase !== 'play') return;
    var isTap = !P.moved && !P.multi && performance.now() - P.t0 < TAPMS;
    if (!isTap) { LOG.log.dragNotTap++; return; }
    LOG.log.taps++;
    var ang = S.ang || 0;
    if (ang === 0) { LOG.log.tapLocked++; CFG.log.blocked = (CFG.log.blocked || 0) + 1; return; }
    if (ang < CFG.nang - 1) { S.ang = ang + 1; S.ct = S.t0; S.sp = null; LOG.log.tapAdvance++; var p = D.getElementById('sr152pill'); if (p) p.textContent = 'REPLAY ' + (S.ang + 1) + '/3 \u00b7 Tap to skip'; }
    else { LOG.log.tapEnd++; CFG.log.tapped++; CFG.end(v, 'tap'); }
  }
  D.addEventListener('pointerdown', function (e) { if (onTapLayer(e)) down(e); }, true);
  D.addEventListener('pointermove', move, true);
  D.addEventListener('pointerup', up, true);
  D.addEventListener('pointercancel', function (e) { if (P.ptr[e.pointerId]) { delete P.ptr[e.pointerId]; P.n = Object.keys(P.ptr).length; P.moved = 1; } }, true);

  // ---------------- camera orbit ----------------
  LOG.cam = function (v, S, cam, fr) {
    var o = S.orb162; if (!o || (Math.abs(o.yaw) < 1e-5 && Math.abs(o.pitch) < 1e-5 && Math.abs(o.zoom - 1) < 1e-5)) return;
    var pk = fr && fr.p; if (!pk) return;
    var Fw = v.G.localToWorld(new THREE.Vector3(pk[1], .02 + (fr.z || 0), pk[0]));
    var rel = cam.position.clone().sub(Fw), rr = Math.max(.06, rel.length());
    var az = Math.atan2(rel.x, rel.z) + o.yaw, el = cl(Math.asin(cl(rel.y / rr, -1, 1)) + o.pitch, .04, 1.45), r2 = Math.max(.07, rr / o.zoom);
    cam.position.set(Fw.x + r2 * Math.cos(el) * Math.sin(az), Fw.y + r2 * Math.sin(el), Fw.z + r2 * Math.cos(el) * Math.cos(az));
    cam.up.set(0, 1, 0); cam.lookAt(Fw);
  };

  // ---------------- per-frame watch ----------------
  function install() {
    if (R3.prototype._rep162) return true; if (!R3.prototype.render) return false; R3.prototype._rep162 = 1;
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try {
        var S = this._sr;
        if (S && S.phase === 'play' && S.F) {
          if (!S._w162done) { S._w162done = 1; LOG.log.goals++; win162(S); S.ct = S.t0; }
          if (shown !== S) show(S); else syncUI(S);
        } else if (shown) hide();
      } catch (e) { if (!LOG.err) LOG.err = String(e); }
      return r;
    };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 200) clearInterval(iv); }, 50); }
})(window);

/* ===== v0.9.170 STICK LOCK final pass: re-seat locked sticks after every place() layer (toss approach, jumps) ===== */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D; if (!R3 || !R3.prototype || !R3.prototype.stickLockPass || R3.prototype._sl170) return;
  R3.prototype._sl170 = 1;
  var oP = R3.prototype.place;
  R3.prototype.place = function () { var r = oP.apply(this, arguments); try { this.stickLockPass(); } catch (e) { } return r; };
})(window);

/* ===== v0.9.174 DEKE STICKHANDLING (placeholder pass): while the sim's deke is on (st.dk > 0), the carrier's right hand
   swings side to side about the world vertical, and the locked stick is re-seated on that hand, so the blade sweeps left/right
   like stickhandling. Runs after the v0.9.170 final stick-lock pass. The grip itself is untouched (stick stays locked in the hand).
   ?dekeanim=0 turns it off. */
(function (root) {
  'use strict';
  if (/[?&]dekeanim=0/.test(location.search)) return;
  var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._dk174) return;
  R3.prototype._dk174 = 1;
  var oP = R3.prototype.place, _q = null, _wq = null, _pq = null, _up = null;
  R3.prototype.place = function (st) {
    var r = oP.apply(this, arguments);
    try {
      if (!st || this._noPose || !(st.dk > 0.02) || !(st.c >= 0) || !this.pl || typeof THREE === 'undefined') return r;
      var i = st.c, g = this.pl[i], k = g && g.userData && g.userData.sk; if (!k || k.gk) return r;
      if (this.stickLockFree && this.stickLockFree(i, k)) return r;
      var bb = k.stkB; if (!bb) { bb = k.stkB = {}; k.m.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); }
      var hand = bb.Hand_R; if (!hand || !hand.parent) return r;
      if (!_q) { _q = new THREE.Quaternion(); _wq = new THREE.Quaternion(); _pq = new THREE.Quaternion(); _up = new THREE.Vector3(0, 1, 0); }
      var now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
      var amp = 0.42 * Math.min(1, st.dk), a = amp * Math.sin(now * 2 * Math.PI * 2.6);
      k.m.updateMatrixWorld(true);
      hand.getWorldQuaternion(_wq); hand.parent.getWorldQuaternion(_pq);
      _q.setFromAxisAngle(_up, a);
      _wq.premultiply(_q); _pq.invert();
      hand.quaternion.copy(_pq.multiply(_wq)); hand.updateMatrixWorld(true);
      if (k.stkLock && this.stickLockOne) this.stickLockOne(k);
      this._dk174n = (this._dk174n || 0) + 1;
    } catch (e) { }
    return r;
  };
})(window);
