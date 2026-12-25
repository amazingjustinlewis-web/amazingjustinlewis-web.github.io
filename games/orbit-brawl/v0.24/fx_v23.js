/* ORBIT BRAWL v0.23 cockpit FX (fx_v23: non-linear thumb curve, tapered throttle bar, shield strain vignette, escalating cockpit corner damage (cracks / bent struts / loose wires / sparks / steam / red-alert strobe), holographic SHIELD CRITICAL + HULL CRITICAL banners, heal ripple, canopy impact flash, white-out) - all 2D canvas, pooled arrays, no shaders. window.OrbitFX23 */
(function (root) {
  'use strict';
  var FX = {}, TAU = Math.PI * 2;
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  // ---- thumb curve: input k 0..1 (thumb offset past the deadzone) -> response. Soft + fine near the anchor (k=.2 -> .06), about the old curve around .8, then a bonus past 1 (up to 1.28) for snappy 180s.
  FX.thumbCurve = function (k) { k = cl(k, 0, 1); return (.2 * k + .8 * Math.pow(k, 2.2)) * (1 + .28 * k * k * k * k); };
  // ---- tapered throttle: width in px at throttle v (TMIN..1): thin at neutral zero, widening to full forward thrust, widening a little into reverse
  FX.thrW = function (v, tmin) { return v >= 0 ? 4 + 18 * cl(v, 0, 1) : 4 + 6 * cl(v / tmin, 0, 1); };
  FX.drawThrottle = function (hx, o) { var cx = o.x, top = o.top, h = o.h, tmin = o.tmin, n = 30, i, zero = top + h * (1 / (1 - tmin)), vy = top + h * (1 - (o.v - tmin) / (1 - tmin));
    function yOf(v) { return top + h * (1 - (v - tmin) / (1 - tmin)); }
    hx.save(); hx.beginPath(); for (i = 0; i <= n; i++) { var v = 1 - i / n * (1 - tmin); hx.lineTo(cx - FX.thrW(v, tmin) / 2, yOf(v)); } for (i = n; i >= 0; i--) { var v2 = 1 - i / n * (1 - tmin); hx.lineTo(cx + FX.thrW(v2, tmin) / 2, yOf(v2)); } hx.closePath();
    hx.fillStyle = '#0008'; hx.fill(); hx.strokeStyle = '#ffffff44'; hx.lineWidth = 1; hx.stroke();
    var a = Math.min(o.v, 0), b = Math.max(o.v, 0), m = Math.max(2, Math.ceil(Math.abs(o.v) * n)); hx.beginPath(); for (i = 0; i <= m; i++) { var u = i / m, vv = o.v >= 0 ? o.v * (1 - u) : o.v * u; hx.lineTo(cx - FX.thrW(vv, tmin) / 2 + 1, yOf(vv)); } for (i = m; i >= 0; i--) { var u2 = i / m, v3 = o.v >= 0 ? o.v * (1 - u2) : o.v * u2; hx.lineTo(cx + FX.thrW(v3, tmin) / 2 - 1, yOf(v3)); } hx.closePath();
    hx.fillStyle = o.v >= 0 ? '#5fdc7a' : '#ff9f43'; hx.shadowColor = hx.fillStyle; hx.shadowBlur = Math.abs(o.v) > .7 ? 8 : 0; hx.fill(); hx.shadowBlur = 0;
    hx.fillStyle = '#fff'; var hw = FX.thrW(o.v, tmin) + 12; hx.fillRect(cx - hw / 2, vy - 2, hw, 4); hx.fillRect(cx - 9, zero - 1, 18, 2);
    if (o.active) { hx.strokeStyle = '#ffffff33'; hx.strokeRect(cx - 17, top - 6, 34, h + 12); } hx.restore(); };

  // ---- cockpit state
  var S = { dh: 100, t: 0, sparks: [], steam: [], heal: -1, banners: [], canopy: [], crit: { s: false, h: false }, last: { s: -99, h: -99 }, sv: 0, gl: 0, strain: 0, cp: [] };
  FX.S = S;
  FX.reset = function () { S.dh = 100; S.sparks.length = 0; S.steam.length = 0; S.heal = -1; S.banners.length = 0; S.canopy.length = 0; S.crit.s = S.crit.h = false; S.last.s = S.last.h = -99; S.sv = 0; S.gl = 0; };
  // fixed crack patterns per corner (normalised to the screen, fan out from the corner strut)
  (function () { var seed = 7; function r() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; } for (var c = 0; c < 4; c++) { var ls = []; for (var k = 0; k < 4; k++) { var a = r() * 1.2 + .15, L = .12 + r() * .16, pts = [[0, 0]]; for (var j = 1; j <= 3; j++) pts.push([Math.cos(a + (r() - .5) * .5) * L * j / 3, Math.sin(a + (r() - .5) * .5) * L * j / 3 * 1.6]); ls.push(pts); } S.cp.push(ls); } })();
  FX.stage = function (hull) { return hull < 15 ? 3 : hull < 35 ? 2 : hull < 65 ? 1 : 0; };
  FX.heal = function () { S.heal = 0; FX.banner('heal'); };
  FX.canopy = function (k, W, H) { S.canopy.push({ t: 0, k: k, x: W * (.3 + Math.random() * .4), y: H * (.3 + Math.random() * .35), cr: [rnd(0, TAU), rnd(0, TAU), rnd(0, TAU), rnd(0, TAU), rnd(0, TAU), rnd(0, TAU)] }); if (S.canopy.length > 3) S.canopy.shift(); };
  var BN = { shield: { txt: 'SHIELD CRITICAL', sub: 'ENERGY GRID FAILING', c1: '#4ef0ff', c2: '#ffb347' }, hull: { txt: 'HULL CRITICAL', sub: 'STRUCTURAL INTEGRITY LOW', c1: '#ff3b3b', c2: '#ff3b3b' }, heal: { txt: 'HULL RESTORED', sub: 'REPAIR COMPLETE', c1: '#7dffc4', c2: '#7dffc4' } };
  FX.banner = function (k) { S.banners.push({ k: k, t: 0, life: k === 'heal' ? 1.6 : 2.6 }); if (S.banners.length > 3) S.banners.shift(); };
  // returns the list of warnings that should chime now ('shield' / 'hull'); re-arms with hysteresis, repeats softly every 8 s while still critical
  FX.check = function (me, now) { var out = [];
    if (!me || !me.alive) { S.crit.s = S.crit.h = false; return out; }
    var s = me.sh < 25, h = me.hull < 30;
    if (s && !S.crit.s) { S.crit.s = true; S.last.s = now; out.push('shield'); FX.banner('shield'); } else if (s && now - S.last.s > 8) { S.last.s = now; out.push('shield'); FX.banner('shield'); } else if (!s && me.sh > 40) S.crit.s = false;
    if (h && !S.crit.h) { S.crit.h = true; S.last.h = now; out.push('hull'); FX.banner('hull'); } else if (h && now - S.last.h > 8) { S.last.h = now; out.push('hull'); FX.banner('hull'); } else if (!h && me.hull > 45) S.crit.h = false;
    return out; };
  FX.whiteout = function (hx, W, H, t) { var a = t < .1 ? t / .1 : t < .6 ? 1 : Math.max(0, 1 - (t - .6) / 1.5); if (a <= 0) return 0; hx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')'; hx.fillRect(0, 0, W, H); return a; };

  var CORN = [[1, 1], [-1, 1], [1, -1], [-1, -1]];   // [side (1 = left), top (1 = top)]
  function strutAB(c, W, H) { var sx = CORN[c][0], tp = CORN[c][1], ax, ay, bx, by; if (tp > 0) { ax = .18; ay = 0; bx = .06; by = .30; } else { ax = .22; ay = 1; bx = .10; by = .86; }
    if (sx < 0) { ax = 1 - ax; bx = 1 - bx; } return [ax * W, ay * H, bx * W, by * H]; }
  function spark(c, W, H) { var p = strutAB(c, W, H), u = Math.random(), x = p[0] + (p[2] - p[0]) * u, y = p[1] + (p[3] - p[1]) * u, ang = rnd(0, TAU);
    for (var i = 0; i < 5 && S.sparks.length < 60; i++) { var a = ang + rnd(-.9, .9), sp = rnd(60, 220); S.sparks.push({ x: x, y: y, vx: Math.cos(a) * sp + (W / 2 - x) * .15, vy: Math.sin(a) * sp + (H / 2 - y) * .15, t: 0, life: rnd(.18, .5) }); } }
  function steam(c, W, H) { if (S.steam.length >= 30) return; var p = strutAB(c, W, H), u = Math.random(), x = p[0] + (p[2] - p[0]) * u, y = p[1] + (p[3] - p[1]) * u; S.steam.push({ x: x, y: y, vx: (W / 2 - x) * rnd(.02, .08) + rnd(-12, 12), vy: (H / 2 - y) * rnd(.02, .06) + rnd(-12, 12), r: rnd(8, 18), t: 0, life: rnd(1.2, 2.4), d: Math.random() < .35 }); }
  function hexEdge(hx, W, H, a, jit, t) { var R = 26, dx = R * Math.sqrt(3), dy = R * 1.5, cx = W / 2, cy = H / 2, mr = Math.hypot(cx, cy); hx.beginPath();
    for (var r = -1, y = -R; y < H + R; r++, y += dy) for (var x = (r & 1 ? dx / 2 : 0) - dx; x < W + dx; x += dx) { var d = Math.hypot(x - cx, y - cy) / mr; if (d < .6) continue; var jx = (Math.random() - .5) * jit, jy = (Math.random() - .5) * jit;
      for (var i = 0; i < 6; i++) { var an = Math.PI / 3 * i + Math.PI / 6; hx[i ? 'lineTo' : 'moveTo'](x + jx + Math.cos(an) * R * .9, y + jy + Math.sin(an) * R * .9); } hx.closePath(); }
    hx.lineWidth = 1.3; hx.strokeStyle = 'rgba(90,190,255,' + a.toFixed(3) + ')'; hx.stroke(); }
  // one call per frame: o = { me, dt, first (cockpit visible), land }
  FX.step = function (hx, W, H, o) { var me = o.me, dt = o.dt || .016, i, c, p; S.t += dt; var t = S.t;
    if (!me || !me.alive) return;
    // eased displayed hull: drops follow right away, heals sweep up quickly so the damage layers peel off
    S.dh += (me.hull - S.dh) * Math.min(1, dt * (me.hull > S.dh ? 4 : 14));
    // ---- shield strain: edge hex grid, visible only while the grid is worn (cap chipped) or struggling to recharge
    var shv = (me.sh == null ? 100 : me.sh) / 100, cap = (me.cap == null ? 100 : me.cap) / 100, rech = shv < cap - .02, strain = rech ? cl((.55 - shv) / .55, 0, 1) : 0, calm = rech && strain <= 0 ? .2 * (1 - shv / Math.max(.05, cap)) : 0, worn = (1 - cap) * .4, tg = Math.max(calm, worn, rech ? .1 + .45 * strain : 0);
    S.sv += (tg - S.sv) * Math.min(1, dt * (tg > S.sv ? 20 : 3)); S.strain = strain; S.gl = Math.max(0, S.gl - dt); if (strain > .3 && Math.random() < dt * 8 * strain) S.gl = rnd(.06, .16);
    if (S.sv > .012) { var ga = S.sv * (S.gl > 0 ? (Math.random() < .5 ? 0 : 1.8) : 1); if (ga > .01) hexEdge(hx, W, H, cl(ga, 0, .9), strain * 4.5, t); }
    // ---- cockpit corner damage
    var st = FX.stage(S.dh), sev = cl((70 - S.dh) / 70, 0, 1);
    if (o.first && st > 0) {
      var rate = [0, 1.2, 3.2, 7][st]; if (Math.random() < dt * rate) spark((Math.random() * 4) | 0, W, H); if (st >= 2 && Math.random() < dt * (st === 3 ? 7 : 3.5)) steam((Math.random() * 4) | 0, W, H);
      hx.save(); hx.lineCap = 'round'; hx.lineJoin = 'round';
      for (c = 0; c < 4; c++) { var sx = CORN[c][0], tp = CORN[c][1], ab = strutAB(c, W, H), ox = sx > 0 ? 0 : W, oy = tp > 0 ? 0 : H;
        // cracks (stage 1+): glass fractures fanning out from the corner
        var ca = cl((65 - S.dh) / 25, 0, 1) * .6; hx.strokeStyle = 'rgba(220,238,255,' + ca.toFixed(3) + ')'; hx.lineWidth = 1.1; var ls = S.cp[c], nl = st >= 2 ? 4 : 2;
        for (i = 0; i < nl; i++) { hx.beginPath(); ls[i].forEach(function (q, j) { var x = ab[2] + sx * q[0] * W, y = ab[3] + tp * q[1] * H; hx[j ? 'lineTo' : 'moveTo'](x, y); }); hx.stroke(); }
        // bent strut (stage 2+): the frame edge kinks inward and a tear glows orange at stage 3
        if (st >= 2) { var bend = (.012 + .03 * sev) * W * (c % 2 ? -1 : 1), mx = (ab[0] + ab[2]) / 2 + bend, my = (ab[1] + ab[3]) / 2 + bend * .5; hx.strokeStyle = '#161b28'; hx.lineWidth = 7; hx.beginPath(); hx.moveTo(ab[0], ab[1]); hx.quadraticCurveTo(mx, my, ab[2], ab[3]); hx.stroke(); hx.strokeStyle = 'rgba(150,170,210,.55)'; hx.lineWidth = 1.3; hx.stroke();
          if (st === 3) { var fl = .5 + .5 * Math.sin(t * 9 + c * 2); hx.strokeStyle = 'rgba(255,140,50,' + (.35 + .45 * fl).toFixed(2) + ')'; hx.lineWidth = 2.5; hx.shadowColor = '#ff7a2a'; hx.shadowBlur = 8; hx.beginPath(); hx.moveTo(mx - 6 * sx, my - 3); hx.lineTo(mx + 8 * sx, my + 9 * tp); hx.stroke(); hx.shadowBlur = 0; } }
        // loose wires (stage 2: two corners, stage 3: all four) swinging from the strut
        if (st >= 3 || (st === 2 && c < 2)) { var wc = ['#ff4a3a', '#3aa8ff', '#ffd24a', '#7dffa8'][c], sw = Math.sin(t * 2.3 + c * 1.7), len = (.09 + .05 * sev) * H, wx = (ab[0] * .45 + ab[2] * .55), wy = (ab[1] * .45 + ab[3] * .55), ex = wx + sx * (10 + 16 * sw), ey = wy + tp * -1 * 0 + len * (tp > 0 ? 1 : -1) * .85;
          hx.strokeStyle = wc; hx.lineWidth = 2; hx.beginPath(); hx.moveTo(wx, wy); hx.quadraticCurveTo(wx + sx * 24 * sw, (wy + ey) / 2, ex, ey); hx.stroke(); if (Math.random() < .12) { hx.fillStyle = '#fff6b0'; hx.shadowColor = '#ffd24a'; hx.shadowBlur = 10; hx.beginPath(); hx.arc(ex, ey, 3 + Math.random() * 2, 0, TAU); hx.fill(); hx.shadowBlur = 0; if (Math.random() < .5 && S.sparks.length < 56) { for (i = 0; i < 3; i++) S.sparks.push({ x: ex, y: ey, vx: rnd(-120, 120), vy: rnd(-120, 120), t: 0, life: rnd(.15, .35) }); } } } }
      hx.restore(); }
    // steam + dust
    for (i = S.steam.length - 1; i >= 0; i--) { p = S.steam[i]; p.t += dt; if (p.t > p.life) { S.steam.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; var sa = (1 - p.t / p.life) * (p.d ? .13 : .16); hx.fillStyle = p.d ? 'rgba(170,140,110,' + sa.toFixed(3) + ')' : 'rgba(210,215,228,' + sa.toFixed(3) + ')'; hx.beginPath(); hx.arc(p.x, p.y, p.r * (1 + p.t * 1.4), 0, TAU); hx.fill(); }
    // pooled corner sparks
    hx.lineWidth = 1.6; for (i = S.sparks.length - 1; i >= 0; i--) { p = S.sparks[i]; p.t += dt; if (p.t > p.life) { S.sparks.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; hx.strokeStyle = 'rgba(255,' + (190 + Math.random() * 50 | 0) + ',90,' + (1 - p.t / p.life).toFixed(2) + ')'; hx.beginPath(); hx.moveTo(p.x, p.y); hx.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); hx.stroke(); }
    // ---- red alert (hull < 15): strobing wash + vignette take over the screen as hull -> 0; softer slow pulse from 35
    if (S.dh < 35) { var r = cl(1 - S.dh / 15, 0, 1), sq = st === 3 ? (Math.sin(t * TAU * (1.7 + 1.5 * r)) > 0 ? 1 : .2) : .5 + .5 * Math.sin(t * 3.2), edge = (st === 3 ? .34 + .5 * r : .12) * (.5 + .5 * sq);
      var g = hx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .78); g.addColorStop(0, 'rgba(255,30,30,0)'); g.addColorStop(1, 'rgba(255,30,30,' + edge.toFixed(3) + ')'); hx.fillStyle = g; hx.fillRect(0, 0, W, H);
      if (st === 3) { hx.fillStyle = 'rgba(255,24,24,' + ((.08 + .32 * r) * sq).toFixed(3) + ')'; hx.fillRect(0, 0, W, H); } }
    // ---- canopy impact flash + glass cracks
    for (i = S.canopy.length - 1; i >= 0; i--) { var k = S.canopy[i]; k.t += dt; var life = .4; if (k.t > life) { S.canopy.splice(i, 1); continue; } var fa = 1 - k.t / life, rr = Math.min(W, H) * (.25 + .35 * k.k) * (.6 + k.t * 2);
      var gg = hx.createRadialGradient(k.x, k.y, 0, k.x, k.y, rr); gg.addColorStop(0, 'rgba(255,255,255,' + (.75 * fa * Math.min(1, k.k)).toFixed(3) + ')'); gg.addColorStop(.35, 'rgba(255,190,150,' + (.3 * fa).toFixed(3) + ')'); gg.addColorStop(1, 'rgba(255,120,80,0)'); hx.fillStyle = gg; hx.fillRect(k.x - rr, k.y - rr, rr * 2, rr * 2);
      hx.strokeStyle = 'rgba(235,245,255,' + (.8 * fa).toFixed(3) + ')'; hx.lineWidth = 1.3; k.cr.forEach(function (a, j) { var L = (50 + 40 * j % 70) * (.7 + k.k) * Math.min(1, k.t * 8 + .3); hx.beginPath(); hx.moveTo(k.x, k.y); hx.lineTo(k.x + Math.cos(a) * L * .55, k.y + Math.sin(a) * L * .55); hx.lineTo(k.x + Math.cos(a + .35) * L, k.y + Math.sin(a + .35) * L); hx.stroke(); }); }
    // ---- holographic heal ripple: a scan band sweeping up the cockpit, hex dots inside it
    if (S.heal >= 0) { S.heal += dt; var hp = S.heal / 1.1; if (hp >= 1) S.heal = -1; else { var yc = H * (1.1 - 1.2 * hp), bh = H * .2, ga2 = Math.sin(Math.PI * Math.min(1, hp * 1.1)) * .9;
        var hg = hx.createLinearGradient(0, yc - bh, 0, yc + bh); hg.addColorStop(0, 'rgba(120,255,210,0)'); hg.addColorStop(.5, 'rgba(120,255,210,' + (.34 * ga2).toFixed(3) + ')'); hg.addColorStop(1, 'rgba(120,255,210,0)'); hx.fillStyle = hg; hx.fillRect(0, yc - bh, W, bh * 2);
        hx.fillStyle = 'rgba(210,255,240,' + (.8 * ga2).toFixed(3) + ')'; hx.fillRect(0, yc - 1, W, 2); hx.strokeStyle = 'rgba(150,255,220,' + (.35 * ga2).toFixed(3) + ')'; hx.lineWidth = 1; hx.beginPath(); for (var yy = yc - bh; yy < yc + bh; yy += 9) { hx.moveTo(0, yy); hx.lineTo(W, yy); } hx.stroke();
        hx.fillStyle = 'rgba(120,255,210,' + (.1 * (1 - hp)).toFixed(3) + ')'; hx.fillRect(0, 0, W, H); } }
    // ---- holographic warning banners
    var by = H * (o.land ? .27 : .32); for (i = S.banners.length - 1; i >= 0; i--) { var b = S.banners[i]; b.t += dt; if (b.t > b.life) { S.banners.splice(i, 1); continue; } }
    for (i = 0; i < S.banners.length; i++) { var bn = S.banners[i], d = BN[bn.k], al = Math.min(1, bn.t / .12, (bn.life - bn.t) / .5), fl2 = Math.random() < .06 ? .55 : 1, col = bn.k === 'shield' ? (Math.sin(t * 12) > 0 ? d.c1 : d.c2) : d.c1, bw = Math.min(W * .84, 300), bx = W / 2 - bw / 2, bh2 = 50;
      hx.save(); hx.globalAlpha = al * fl2; var bg = hx.createLinearGradient(bx, 0, bx + bw, 0); bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(.5, 'rgba(0,10,20,.55)'); bg.addColorStop(1, 'rgba(0,0,0,0)'); hx.fillStyle = bg; hx.fillRect(bx, by, bw, bh2);
      hx.strokeStyle = col; hx.lineWidth = 2; hx.shadowColor = col; hx.shadowBlur = 10; hx.beginPath(); hx.moveTo(bx, by + 8); hx.lineTo(bx, by); hx.lineTo(bx + 14, by); hx.moveTo(bx + bw - 14, by + bh2); hx.lineTo(bx + bw, by + bh2); hx.lineTo(bx + bw, by + bh2 - 8); hx.moveTo(bx + 10, by + bh2); hx.lineTo(bx + bw - 10, by + bh2); hx.globalAlpha = al * fl2 * .5; hx.moveTo(bx + 10, by); hx.lineTo(bx + bw - 10, by); hx.stroke(); hx.globalAlpha = al * fl2;
      hx.shadowBlur = 12; hx.fillStyle = col; hx.textAlign = 'center'; hx.font = '800 22px Fredoka,system-ui'; hx.fillText(d.txt, W / 2, by + 26); hx.font = '600 10px Fredoka,system-ui'; hx.globalAlpha = al * fl2 * .8; hx.fillText(d.sub, W / 2, by + 42); hx.shadowBlur = 0;
      hx.globalAlpha = al * .18; hx.fillStyle = '#fff'; for (var sl = (t * 40) % 6; sl < bh2; sl += 6) hx.fillRect(bx + 4, by + sl, bw - 8, 1); hx.restore(); by += bh2 + 8; hx.textAlign = 'left'; } };
  root.OrbitFX23 = FX;
})(window);
