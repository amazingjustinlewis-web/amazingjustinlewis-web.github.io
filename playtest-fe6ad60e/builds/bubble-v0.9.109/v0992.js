/* v0.9.92 Pass 1: live top-band stats, springy split-bar score, end-of-game
   stat overlay with a rotating chill-pose skater, and framed board-panel ads.
   Keeps v0.9.91 replays, board-top colours, thumb control, and puck feel.
   ?ads=0 hides board ads (they are on by default in this build). */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D, THREE = root.THREE;
  var L = (B && B.L) || 2;
  var COL_RED = '#ff5a6e', COL_BLUE = '#3aa8ff';
  var ADS_OFF = /[?&]ads=0(?:&|$)/.test(location.search || '');
  var NEW_H = 0.04954, AD_H = NEW_H * 0.68, AD_Z = NEW_H * 0.52;
  var CORN = 0.14, NET_HALF = 0.13;

  function qon(n) { return new RegExp('[?&]' + n + '=').test(location.search || ''); }
  function L3(x, y, h) { return new THREE.Vector3(y, h || 0, x); }
  function teamOf(sim, i) {
    if (i == null || i < 0) return -1;
    try { if (sim && typeof sim.team === 'function') return sim.team(i); } catch (e) {}
    return i >= 6 ? 1 : 0;
  }
  function zs0() {
    return {
      sog: [0, 0], shot: [0, 0], hit: [0, 0], kd: [0, 0],
      save: [0, 0], poss: [0, 0], fast: [0, 0]
    };
  }
  function packZs(z) {
    function r(a) { return [Math.round((a[0] || 0) * 100) / 100, Math.round((a[1] || 0) * 100) / 100]; }
    return {
      sog: (z.sog || [0, 0]).slice(), shot: (z.shot || [0, 0]).slice(),
      hit: (z.hit || [0, 0]).slice(), kd: (z.kd || [0, 0]).slice(),
      save: (z.save || [0, 0]).slice(), poss: r(z.poss || [0, 0]),
      fast: r(z.fast || [0, 0])
    };
  }
  function savePct(z, t) {
    var ga = z && z.sog ? (z.sog[1 - t] || 0) : 0; /* goals are also SOG; saves vs SOG against */
    var sv = z && z.save ? (z.save[t] || 0) : 0;
    var shotsAgainst = sv + (/* goals against */ 0);
    /* Save % = saves / (saves + goals against). Goals against ≈ opponent goals. */
    return savePct2(sv, arguments[2] != null ? arguments[2] : 0);
  }
  function savePctOf(z, t, goalsAgainst) {
    var sv = (z && z.save && z.save[t]) || 0;
    var den = sv + (goalsAgainst || 0);
    if (den <= 0) return null;
    return Math.round(100 * sv / den);
  }

  /* ---------- live stats from the sim ---------- */
  function hookSim(S) {
    if (!S || !S.prototype || S.prototype._stat992) return;
    S.prototype._stat992 = 1;
    var oStep = S.prototype.step;
    if (oStep) {
      S.prototype.step = function (dt) {
        var z = this._zs992 = this._zs992 || zs0();
        if (this.c >= 0) this._carryT992 = teamOf(this, this.c);
        var ev0 = this.ev, f0 = this.fx && this.fx[0];
        var sc0 = this.sc ? this.sc[0] : 0, sc1 = this.sc ? this.sc[1] : 0;
        var spd0 = this.v ? Math.hypot(this.v[0], this.v[1]) : 0;
        oStep.call(this, dt);
        if (!(dt > 0)) return;
        if (this.pause <= 0 && this.over < 0 && !this.pg && !this.launch && this.c >= 0) {
          var ct = teamOf(this, this.c);
          if (ct === 0 || ct === 1) z.poss[ct] += dt;
        }
        if (this.ev && this.ev !== ev0) {
          if (this.ev === 'shot' || this.ev === 'onetimer') {
            var t = this._carryT992;
            if (t !== 0 && t !== 1 && this.c >= 0) t = teamOf(this, this.c);
            if (t === 0 || t === 1) {
              z.shot[t]++;
              var sp = this.v ? Math.hypot(this.v[0], this.v[1]) : spd0;
              if (sp > z.fast[t]) z.fast[t] = sp;
              this._pend992 = { t: t, until: (this.clk || 0) + 2.2, sog: 0 };
            }
          }
          if (this.ev === 'save' || this.ev === 'glove' || this.ev === 'padsave') {
            var gt = -1;
            if (this.c >= 0 && teamOf(this, this.c) >= 0 && (B.TR && B.TR[this.c] && B.TR[this.c].k === 'G')) gt = teamOf(this, this.c);
            if (gt < 0) gt = (this.p && this.p[1] < L / 2) ? 0 : 1;
            if (gt === 0 || gt === 1) {
              z.save[gt]++;
              var p = this._pend992;
              if (p && p.t !== gt && !p.sog) { z.sog[p.t]++; p.sog = 1; }
            }
          }
          if (this.ev === 'goal0' || this.ev === 'goal1') {
            var gt2 = this.ev === 'goal1' ? 1 : 0;
            var p2 = this._pend992;
            if (p2 && p2.t === gt2 && !p2.sog) { z.sog[gt2]++; p2.sog = 1; }
            else if (!p2 || !p2.sog) z.sog[gt2]++;
          }
        }
        if (this.sc && (this.sc[0] > sc0 || this.sc[1] > sc1)) {
          var tg = this.sc[0] > sc0 ? 0 : 1;
          var p3 = this._pend992;
          if (!(p3 && p3.sog && p3.t === tg)) {
            /* goal() may not set ev to goalN on every path */
            if (!(this.ev === 'goal0' || this.ev === 'goal1')) z.sog[tg]++;
          }
        }
        if (this.fx && this.fx[0] !== f0 && this.fx[1] && 'CBK'.indexOf(this.fx[1]) >= 0) {
          var hi = this.fx[2], ht = teamOf(this, hi);
          if (ht === 0 || ht === 1) {
            z.hit[ht]++;
            if (this.fx[1] === 'K') z.kd[ht]++;
          }
        }
        if (this._pend992 && (this.clk || 0) > this._pend992.until) this._pend992 = null;
      };
    }
    var oSnap = S.prototype.snap;
    if (oSnap) {
      S.prototype.snap = function () {
        var s = oSnap.call(this);
        s.zs = packZs(this._zs992 || zs0());
        return s;
      };
    }
    var oReset = S.prototype.reset;
    if (oReset) {
      S.prototype.reset = function () {
        this._zs992 = zs0();
        this._pend992 = null;
        this._carryT992 = -1;
        return oReset.apply(this, arguments);
      };
    }
  }

  /* ---------- HUD: top stats + bottom split score ---------- */
  var hud = {
    w: 0.5, v: 0, target: 0.5, last0: 0, last1: 0,
    flourishUntil: 0, flourishTo: 0.5, sprung: 0
  };
  function shareW(s0, s1) {
    var t = (s0 || 0) + (s1 || 0), min = 0.14;
    if (t <= 0) return 0.5;
    return Math.max(min, Math.min(1 - min, s0 / t));
  }
  function bumpScore(s0, s1) {
    s0 = s0 || 0; s1 = s1 || 0;
    if (s0 === hud.last0 && s1 === hud.last1) return;
    var wasZero = (hud.last0 + hud.last1) === 0;
    hud.last0 = s0; hud.last1 = s1;
    if (s0 + s1 === 0) {
      hud.target = 0.5; hud.flourishUntil = 0;
    } else if (wasZero && (s0 + s1) === 1) {
      hud.target = s0 ? 0.955 : 0.045;
      hud.flourishTo = shareW(s0, s1);
      hud.flourishUntil = performance.now() + 560;
      hud.v += (hud.target - hud.w) * 10;
    } else {
      hud.target = shareW(s0, s1);
      hud.flourishUntil = 0;
    }
  }
  function stepBar(dt) {
    if (hud.flourishUntil && performance.now() > hud.flourishUntil) {
      hud.target = hud.flourishTo;
      hud.flourishUntil = 0;
    }
    var k = hud.flourishUntil ? 260 : 140, d = hud.flourishUntil ? 16 : 12;
    var a = (hud.target - hud.w) * k - hud.v * d;
    hud.v += a * dt;
    hud.w += hud.v * dt;
    if (hud.w < 0.02) hud.w = 0.02;
    if (hud.w > 0.98) hud.w = 0.98;
  }
  function cssHud() {
    if (document.getElementById('bh992css')) return;
    var s = document.createElement('style');
    s.id = 'bh992css';
    s.textContent = [
      '#score,#sc{pointer-events:none!important}',
      '#bhLiveStats{position:fixed;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;',
      'display:flex;gap:10px;justify-content:center;align-items:stretch;flex-wrap:wrap;',
      'max-width:min(92vw,720px);width:86%;font:600 11px/1.15 system-ui,Segoe UI,sans-serif;color:#e8eef8;',
      'text-shadow:0 1px 2px #000a}',
      'body.bh-phone #bhLiveStats{top:calc(env(safe-area-inset-top, 0px) + 92px)}',
      'body.bh-tv #bhLiveStats{top:7.2vh;width:min(70vw,820px)}',
      '.bhStat{flex:1 1 70px;min-width:70px;background:#0c1226bb;border:1px solid #ffffff22;border-radius:10px;padding:4px 6px 5px}',
      '.bhStat .k{display:block;text-align:center;font-size:9px;letter-spacing:.08em;text-transform:uppercase;opacity:.7;margin-bottom:2px}',
      '.bhStat .row{display:flex;justify-content:space-between;align-items:baseline;gap:6px}',
      '.bhStat .n0{color:' + COL_RED + ';font-weight:800;font-size:13px}',
      '.bhStat .n1{color:' + COL_BLUE + ';font-weight:800;font-size:13px}',
      '.bhStat .sub{display:flex;justify-content:space-between;font-size:9px;opacity:.85;margin-top:1px}',
      '#bhScore{position:fixed;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;',
      'height:56px;width:min(88vw,640px);border-radius:14px;overflow:hidden;',
      'box-shadow:0 6px 18px #0008, inset 0 0 0 2px #0006}',
      'body.bh-phone #bhScore{bottom:36px;height:52px;width:min(74vw,300px)}',
      'body.bh-tv #bhScore{bottom:7.4vh;height:72px;width:min(54vw,760px)}',
      '#bhScore .fill{position:absolute;top:0;bottom:0}',
      '#bhScore .fill0{left:0;background:linear-gradient(180deg,#ff7a8a 0%,#ff5a6e 55%,#e0374c 100%)}',
      '#bhScore .fill1{right:0;background:linear-gradient(180deg,#6bc2ff 0%,#3aa8ff 55%,#1a7ae0 100%)}',
      '#bhScore .num{position:absolute;top:50%;transform:translate(-50%,-50%);',
      'font:800 42px/1 system-ui,Segoe UI,sans-serif;color:#fff;letter-spacing:-.02em;',
      '-webkit-text-stroke:2px #111;paint-order:stroke fill;',
      'text-shadow:1px 0 0 #000, -1px 0 0 #000, 0 1px 0 #000, 0 -1px 0 #000, 0 2px 0 #0003}',
      'body.bh-tv #bhScore .num{font-size:56px;-webkit-text-stroke:2.4px #111}',
      '#bhScore .num.center{left:50%}',
      '#score, #sc{font-size:15px!important;font-weight:700}',
      '#score > span:not(.t), #sc > span:not(.t){display:none!important}',
      'body.bh-tv #sc{top:1.4vh;font-size:2.4vh!important}',
      'body.bh-end #big{opacity:0!important;visibility:hidden!important;pointer-events:none!important}',
      '#bhEnd{position:fixed;inset:0;z-index:80;display:none;flex-direction:column;align-items:center;',
      'justify-content:flex-end;padding:22vh 4vw 3vh;box-sizing:border-box;',
      'background:radial-gradient(ellipse at 50% 28%, rgba(8,12,24,.18) 0%, rgba(8,12,24,.78) 52%, rgba(8,12,24,.94) 100%);',
      'color:#fff;font:16px/1.3 system-ui,Segoe UI,sans-serif}',
      'body.bh-phone #bhEnd{padding:10vh 4vw 8vh}',
      '#bhEnd .panel{width:min(520px,94vw);background:#0c1226ee;border:1px solid #ffffff22;border-radius:16px;',
      'padding:10px 14px 12px;height:min(56vh, 520px);max-height:56vh;overflow:hidden;box-shadow:0 12px 40px #000c;display:flex;flex-direction:column;min-height:0}',
      '#bhEnd .list{overflow:auto;flex:1;min-height:0}',
      '#bhEnd h2{margin:0 0 8px;text-align:center;font:800 20px/1.2 system-ui,sans-serif}',
      '#bhEnd .erow{margin:0 0 6px}',
      '#bhEnd .elab{font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.7;text-align:center;margin-bottom:3px}',
      '#bhEnd .ebar{display:flex;height:16px;border-radius:8px;overflow:hidden;box-shadow:inset 0 0 0 1px #0006}',
      '#bhEnd .ebar>i{display:block;height:100%;min-width:8px}',
      '#bhEnd .ebar .a{background:' + COL_RED + '}',
      '#bhEnd .ebar .b{background:' + COL_BLUE + '}',
      '#bhEnd .evals{display:flex;justify-content:space-between;font-weight:800;margin-top:2px}',
      '#bhEnd .evals span:first-child{color:' + COL_RED + '}',
      '#bhEnd .evals span:last-child{color:' + COL_BLUE + '}',
      '#bhEnd .btns{display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap}',
      '#bhEnd button{pointer-events:auto;cursor:pointer;font:700 15px system-ui,sans-serif;border:0;border-radius:10px;',
      'padding:10px 18px;background:#ffc83a;color:#211}',
      '#bhEnd button.alt{background:#ffffff1a;color:#fff;border:1px solid #fff4}',
      '#bhEnd.stage2 .panel{max-height:40vh}'
    ].join('');
    (document.head || document.documentElement).appendChild(s);
  }
  function el(id, html, css) {
    var n = document.getElementById(id);
    if (!n) { n = document.createElement('div'); n.id = id; if (css) n.style.cssText = css; document.body.appendChild(n); }
    if (html != null) n.innerHTML = html;
    return n;
  }
  function fmtPoss(s) {
    s = Math.round(s || 0);
    var m = Math.floor(s / 60);
    return m > 0 ? (m + ':' + ('0' + (s % 60)).slice(-2)) : (s + 's');
  }
  function possPct(z, t) {
    var a = (z && z.poss && z.poss[0]) || 0, b = (z && z.poss && z.poss[1]) || 0, tot = a + b;
    if (tot < 0.2) return '—';
    return Math.round(100 * (t ? b : a) / tot) + '%';
  }
  function paintLive(st) {
    cssHud();
    document.body.classList.toggle('bh-phone', isPhone());
    document.body.classList.toggle('bh-tv', !isPhone());
    var z = (st && st.zs) || zs0();
    var sc = (st && st.sc) || [0, 0];
    var ga0 = sc[1] || 0, ga1 = sc[0] || 0;
    var p0 = savePctOf(z, 0, ga0), p1 = savePctOf(z, 1, ga1);
    var box = el('bhLiveStats');
    function cell(lab, a, b, sa, sb) {
      return '<div class="bhStat"><span class="k">' + lab + '</span><div class="row"><span class="n0">' + a + '</span><span class="n1">' + b + '</span></div>' +
        (sa || sb ? '<div class="sub"><span>' + (sa || '') + '</span><span>' + (sb || '') + '</span></div>' : '') + '</div>';
    }
    box.innerHTML =
      cell('Shots on goal', z.sog[0] || 0, z.sog[1] || 0) +
      cell('Hits', z.hit[0] || 0, z.hit[1] || 0) +
      cell('Saves', z.save[0] || 0, z.save[1] || 0, p0 == null ? '' : p0 + '%', p1 == null ? '' : p1 + '%') +
      cell('Possession', possPct(z, 0), possPct(z, 1));
    paintScoreBar(st);
    shrinkHeader(st);
  }
  function paintScoreBar(st) {
    var sc = (st && st.sc) || [0, 0];
    bumpScore(sc[0], sc[1]);
    var box = el('bhScore',
      '<div class="fill fill0"></div><div class="fill fill1"></div>' +
      '<div class="num n0"></div><div class="num n1"></div><div class="num center"></div>');
    var f0 = box.querySelector('.fill0'), f1 = box.querySelector('.fill1');
    var n0 = box.querySelector('.n0'), n1 = box.querySelector('.n1'), nc = box.querySelector('.center');
    var w = hud.w;
    f0.style.width = (w * 100).toFixed(2) + '%';
    f1.style.width = ((1 - w) * 100).toFixed(2) + '%';
    var tiedZero = (sc[0] + sc[1]) === 0;
    if (tiedZero) {
      nc.style.display = 'block'; nc.textContent = '0';
      n0.style.display = 'none'; n1.style.display = 'none';
    } else {
      nc.style.display = 'none';
      n0.style.display = 'block'; n1.style.display = 'block';
      n0.textContent = String(sc[0]);
      n1.textContent = String(sc[1]);
      n0.style.left = (w * 50).toFixed(2) + '%';
      n1.style.left = (w * 100 + (1 - w) * 50).toFixed(2) + '%';
    }
  }
  function shrinkHeader(st) {
    var clock = '';
    if (st) {
      var tm = Math.max(0, st.tm || 0);
      clock = (st.pon ? (st.per > 3 ? 'OT ' : 'P' + st.per + ' ') : '') +
        (st.pon && st.per > 3 ? '' : Math.floor(tm / 60) + ':' + ('0' + (tm % 60)).slice(-2));
      if (!st.pon) clock = Math.floor(tm / 60) + ':' + ('0' + (tm % 60)).slice(-2);
    }
    var scEl = document.getElementById('score') || document.getElementById('sc');
    if (!scEl) return;
    /* Keep period/clock only — scores live in the bottom split bar. */
    if (scEl.dataset.bh992 !== clock) {
      scEl.dataset.bh992 = clock;
      scEl.innerHTML = '<span class="t">' + clock + '</span>';
    }
  }
  function isPhone() {
    if (root.BHP && root.BHP.R3 && root.BHP.R3.phone) return true;
    if (root.BHT && root.BHT.R3 && root.BHT.R3.phone) return true;
    return /pad/i.test(location.pathname || '');
  }

  /* ---------- end-of-game overlay ---------- */
  var end = { on: 0, stage: 0, hero: -1, ang: 0, hid: null, cb: null, lastOver: -1 };
  function statRows(st) {
    var z = (st && st.zs) || zs0();
    var sc = (st && st.sc) || [0, 0];
    function pctLabel(v) { return v == null ? '—' : (v + '%'); }
    var p0 = savePctOf(z, 0, sc[1]), p1 = savePctOf(z, 1, sc[0]);
    var rows = [
      ['Goals', sc[0] || 0, sc[1] || 0, String(sc[0] || 0), String(sc[1] || 0)],
      ['Shots on goal', z.sog[0] || 0, z.sog[1] || 0, String(z.sog[0] || 0), String(z.sog[1] || 0)],
      ['Shot attempts', z.shot[0] || 0, z.shot[1] || 0, String(z.shot[0] || 0), String(z.shot[1] || 0)],
      ['Saves', z.save[0] || 0, z.save[1] || 0, String(z.save[0] || 0), String(z.save[1] || 0)],
      ['Save %', p0 == null ? 0 : p0, p1 == null ? 0 : p1, pctLabel(p0), pctLabel(p1)],
      ['Hits', z.hit[0] || 0, z.hit[1] || 0, String(z.hit[0] || 0), String(z.hit[1] || 0)],
      ['Knockdowns', z.kd[0] || 0, z.kd[1] || 0, String(z.kd[0] || 0), String(z.kd[1] || 0)],
      ['Possession', z.poss[0] || 0, z.poss[1] || 0, fmtPoss(z.poss[0]), fmtPoss(z.poss[1])],
      ['Possession %', parseFloat(possPct(z, 0)) || 0, parseFloat(possPct(z, 1)) || 0, possPct(z, 0), possPct(z, 1)],
      ['Fastest shot', z.fast[0] || 0, z.fast[1] || 0, (z.fast[0] ? z.fast[0].toFixed(2) : '—'), (z.fast[1] ? z.fast[1].toFixed(2) : '—')]
    ];
    return rows.map(function (r) {
      var lab = r[0], na = r[1], nb = r[2], sa = r[3], sb = r[4];
      if (na == null) na = 0;
      if (nb == null) nb = 0;
      var tot = Math.abs(na) + Math.abs(nb);
      var wa = tot > 0 ? Math.max(8, 100 * Math.abs(na) / tot) : 50;
      var wb = tot > 0 ? Math.max(8, 100 * Math.abs(nb) / tot) : 50;
      if (tot > 0) { var s = wa + wb; wa = 100 * wa / s; wb = 100 * wb / s; }
      return '<div class="erow"><div class="elab">' + lab + '</div>' +
        '<div class="ebar"><i class="a" style="width:' + wa.toFixed(1) + '%"></i><i class="b" style="width:' + wb.toFixed(1) + '%"></i></div>' +
        '<div class="evals"><span>' + sa + '</span><span>' + sb + '</span></div></div>';
    }).join('');
  }
  function showEnd(st, cb) {
    cssHud();
    end.on = 1; end.stage = 1; end.cb = cb || null; end.ang = Math.random() * 6.28;
    document.body.classList.add('bh-end');
    var w = st && st.ov;
    var title = (w === 0 ? 'Red wins' : w === 1 ? 'Blue wins' : 'Final');
    if (st && st.sc) title += '  ' + st.sc[0] + '–' + st.sc[1];
    var box = el('bhEnd');
    box.className = '';
    box.style.display = 'flex';
    box.innerHTML = '<div class="panel"><h2>' + title + '</h2><div class="list">' + statRows(st) + '</div>' +
      '<div class="btns"><button id="bhEndGo">Continue</button></div></div>';
    var go = document.getElementById('bhEndGo');
    if (go) go.onclick = function (e) { e.preventDefault(); e.stopPropagation(); endContinue(st); };
    var big = document.getElementById('big');
    if (big) { end.hid = big.style.opacity; big.style.opacity = '0'; }
    pickHero(st);
    try {
      var R = (root.BHT && root.BHT.R3) || (root.BHP && root.BHP.R3);
      if (R) { R.rep = null; if (R.endRep) R.endRep(); }
    } catch (e) {}

    /* auto-advance so the account prompt still arrives if they don't tap */
    clearTimeout(end.timer);
    end.timer = setTimeout(function () { if (end.on && end.stage === 1) endContinue(st); }, 9000);
  }
  function endContinue(st) {
    if (end.stage !== 1) return;
    end.stage = 2;
    clearTimeout(end.timer);
    var box = document.getElementById('bhEnd');
    if (box) {
      box.className = 'stage2';
      var pan = box.querySelector('.panel');
      if (pan) {
        var h = pan.querySelector('h2');
        pan.innerHTML = (h ? h.outerHTML : '') +
          '<div class="btns"><button id="bhPlayAgain">Play Again</button></div>';
      }
      var again = document.getElementById('bhPlayAgain');
      if (again) again.onclick = function (e) { e.preventDefault(); playAgain(); };
    }
    var fn = end.cb; end.cb = null;
    if (fn) try { fn(); } catch (err) { console.warn('bh992 end', err); }
  }
  function hideEnd() {
    end.on = 0; end.stage = 0; end.hero = -1; end.cb = null;
    document.body.classList.remove('bh-end');
    clearTimeout(end.timer);
    var box = document.getElementById('bhEnd');
    if (box) box.style.display = 'none';
    var big = document.getElementById('big');
    if (big && end.hid != null) big.style.opacity = end.hid;
    restoreSkaters();
  }
  function playAgain() {
    hideEnd();
    var sim = (root.BHT && root.BHT.sim) || (root.BHP && root.BHP.sim);
    if (sim && typeof sim.reset === 'function') { sim.reset(); return; }
    if (sim && typeof sim.input === 'function') { sim.input(0, { t: 'tap' }); return; }
    try {
      var c = root.BHP && root.BHP.R3;
      /* phone controller: send a tap to the host */
      var ev = new PointerEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10 });
      var cv = document.getElementById('cv');
      if (cv) cv.dispatchEvent(ev);
    } catch (e) {}
  }
  function pickHero(st) {
    var w = (st && st.ov >= 0) ? st.ov : 0;
    end.hero = w * 6 + 3; /* a forward */
  }
  var hiddenPl = [];
  function restoreSkaters() {
    hiddenPl.forEach(function (o) { if (o.p) o.p.visible = o.v; });
    hiddenPl = [];
    if (end.puck) { end.puck.visible = end.puckVis; end.puck = null; }
  }
  function poseIdle(p) {
    if (!p || !p.userData) return;
    var k = p.userData.sk;
    if (!k) return;
    try {
      if (k.av) {
        if (k.av.idle) { k.av.idle.play(); k.av.idle.setEffectiveWeight(1); }
        if (k.av.skate) k.av.skate.setEffectiveWeight(0);
        if (k.wb) { k.wb.idle = 1; k.wb.skate = 0; }
      }
      if (k.hp) {
        if (k.hp.idle) { k.hp.idle.play(); k.hp.idle.setEffectiveWeight(1); }
        if (k.hp.glide) k.hp.glide.setEffectiveWeight(0);
        if (k.wb) { k.wb.idle = 1; k.wb.glide = 0; k.wb.ready = 0; }
      }
    } catch (e) {}
  }
  function endCam(view, dt) {
    if (!view || !view.persp || !view.G || end.hero < 0) return view.persp;
    var pl = view.pl && view.pl[end.hero];
    if (!pl) {
      var list = view.pl || [];
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].visible !== false) { pl = list[i]; end.hero = i; break; }
    }
    if (!pl) return view.persp;
    if (!hiddenPl.length) {
      (view.pl || []).forEach(function (p, i) {
        hiddenPl.push({ p: p, v: p.visible });
        if (i !== end.hero) p.visible = false;
        else { p.visible = true; poseIdle(p); }
      });
      if (view.puck) { end.puck = view.puck; end.puckVis = view.puck.visible; view.puck.visible = false; }
    } else {
      poseIdle(pl);
    }
    end.ang += (dt || 0.016) * 0.45;
    var c = new THREE.Vector3();
    pl.getWorldPosition(c);
    c.y += 0.07;
    var rad = 0.55, h = 0.22;
    var cam = view.persp;
    cam.position.set(c.x + Math.sin(end.ang) * rad, c.y + h, c.z + Math.cos(end.ang) * rad);
    cam.up.set(0, 1, 0);
    cam.lookAt(c);
    cam.fov = 36;
    cam.near = 0.04; cam.far = 40;
    cam.updateProjectionMatrix();
    return cam;
  }
  function watchOver() {
    if (root.BHT && (BHT.demo || BHT.attract)) return;
    var st = latestSt();
    if (!st) return;
    var ov = (st.ov != null) ? st.ov : -1;
    if (ov >= 0 && end.lastOver < 0 && !end.on) {
      /* HTML watch hooks may also fire; show overlay first if they haven't. */
      if (!document.getElementById('bhEnd') || document.getElementById('bhEnd').style.display !== 'flex') {
        showEnd(st, null);
      }
    }
    if (ov < 0 && end.on) hideEnd();
    end.lastOver = ov;
  }

  /* ---------- board ads ---------- */
  var adVis = { frames: 0, hit: 0, panelSum: 0, lastLog: 0 };
  function adArt(kind, cv) {
    var x = cv.getContext('2d'), W = cv.width, H = cv.height;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    function round() { x.beginPath(); x.roundRect ? x.roundRect(0, 0, W, H, 8) : x.rect(0, 0, W, H); }
    function word(txt, y, font, col) { x.fillStyle = col; x.font = font; x.fillText(txt, W / 2, y); }
    if (kind === 'squirrel') {
      x.fillStyle = '#1a0e08'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#3a2214'; x.fillRect(0, H * 0.72, W, H * 0.28);
      x.strokeStyle = '#e8b86a'; x.lineWidth = 3; x.strokeRect(8, 6, W - 16, H - 12);
      word('QUESTIONABLE', H * 0.32, '700 22px Georgia,serif', '#f3d19a');
      word('Squirrel Ink', H * 0.58, 'italic 700 28px Georgia,serif', '#ff8a3d');
      word('tattoos  ·  walk-ins  ·  after dark', H * 0.82, '600 13px system-ui', '#c9a07a');
    } else if (kind === 'pink') {
      x.fillStyle = '#0a0a0a'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#ff4da8'; x.fillRect(0, 0, 10, H);
      x.fillRect(W - 10, 0, 10, H);
      word('Lady in Pink', H * 0.48, 'italic 700 36px "Palatino Linotype",Georgia,serif', '#ff7ac3');
      word('boutique  ·  after hours', H * 0.78, '600 14px system-ui', '#ffb3d9');
    } else if (kind === 'greyweb') {
      x.fillStyle = '#2a2d32'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#8b9098'; x.lineWidth = 1; x.globalAlpha = 0.35;
      for (var gx = 0; gx < W; gx += 24) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); }
      for (var gy = 0; gy < H; gy += 16) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
      x.globalAlpha = 1;
      word('GREY WEB', H * 0.46, '800 34px system-ui,sans-serif', '#e6e8ec');
      word('networks for small towns', H * 0.76, '600 14px system-ui', '#b0b4ba');
    } else if (kind === 'musical') {
      x.fillStyle = '#241536'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#e6c35c'; x.fillRect(0, H - 8, W, 8);
      word('The next big musical', H * 0.40, '700 26px Georgia,serif', '#f4e2a0');
      word('funded by your favourite locals', H * 0.70, 'italic 600 16px Georgia,serif', '#d8c48a');
    } else if (kind === 'biz') {
      x.fillStyle = '#0c0c10'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#e0b84e'; x.lineWidth = 3; x.strokeRect(8, 6, W - 16, H - 12);
      word('Your business here', H * 0.52, '700 30px system-ui,sans-serif', '#e0b84e');
    } else if (kind === 'donuts') {
      x.fillStyle = '#1a2248'; x.fillRect(0, 0, W, H);
      x.beginPath(); x.arc(70, H / 2, 22, 0, 6.28); x.fillStyle = '#f3c9a3'; x.fill();
      x.beginPath(); x.arc(70, H / 2, 9, 0, 6.28); x.fillStyle = '#1a2248'; x.fill();
      word('Prairie Night Donuts', H * 0.42, '700 26px Georgia,serif', '#f6e2c4');
      word('open late  ·  always glazed', H * 0.74, '600 14px system-ui', '#d9b896');
    } else if (kind === 'hardware') {
      x.fillStyle = '#2c3a44'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#8aa4b3'; x.fillRect(0, 0, W, 8);
      word('COLD SNAP', H * 0.38, '800 28px system-ui,sans-serif', '#f2f5f7');
      word('HARDWARE', H * 0.68, '700 22px system-ui,sans-serif', '#b8c9d2');
    } else if (kind === 'coffee') {
      x.fillStyle = '#3a2618'; x.fillRect(0, 0, W, H);
      word('RINKSIDE COFFEE', H * 0.42, '700 26px "Palatino Linotype",Georgia,serif', '#f0d4b0');
      word('two blocks from the barn', H * 0.74, 'italic 600 14px Georgia,serif', '#c9a984');
    } else if (kind === 'garage') {
      x.fillStyle = '#f2e6d4'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#c44b2b'; x.fillRect(0, 0, W, 7); x.fillRect(0, H - 7, W, 7);
      word('Maple Street Garage', H * 0.42, '700 26px Georgia,serif', '#3a2418');
      word('tune-ups  ·  honest work', H * 0.74, '600 14px system-ui', '#6a4030');
    } else if (kind === 'boot') {
      x.fillStyle = '#4a3728'; x.fillRect(0, 0, W, H);
      word('Dusty Boot Co-op', H * 0.42, '700 28px Georgia,serif', '#f0dfc6');
      word('workwear on the prairie', H * 0.74, '600 14px system-ui', '#cbb89a');
    } else if (kind === 'apothecary') {
      x.fillStyle = '#1d3a30'; x.fillRect(0, 0, W, H);
      word('Riverbend Apothecary', H * 0.42, 'italic 700 26px Georgia,serif', '#e7f3ea');
      word('herbs  ·  tonics  ·  kind advice', H * 0.74, '600 14px system-ui', '#b7d4c4');
    } else if (kind === 'radio') {
      x.fillStyle = '#120e08'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#f0c14a'; x.fillRect(16, 8, 8, H - 16);
      word('MIDNIGHT PUCK RADIO', H * 0.42, '800 22px system-ui,sans-serif', '#f0c14a');
      word('late scores  ·  local voices', H * 0.74, '600 14px system-ui', '#efe0a8');
    } else if (kind === 'biz2') {
      x.fillStyle = '#10261c'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#d5e8c8'; x.lineWidth = 2; x.strokeRect(8, 6, W - 16, H - 12);
      word('Your business here', H * 0.52, '700 28px system-ui,sans-serif', '#e8f6dc');
    } else {
      x.fillStyle = '#0c1a2e'; x.fillRect(0, 0, W, H);
      word('Your business here', H * 0.52, '700 28px system-ui,sans-serif', '#e8ecf2');
    }
  }
  var AD_KINDS = ['squirrel', 'pink', 'greyweb', 'musical', 'donuts', 'hardware', 'coffee', 'garage', 'boot', 'apothecary', 'radio', 'biz', 'biz2'];
  function makeAdTex(kind) {
    var cv = document.createElement('canvas');
    cv.width = 640; cv.height = 80;
    adArt(kind, cv);
    var tx = new THREE.CanvasTexture(cv);
    tx.anisotropy = 4;
    tx.needsUpdate = true;
    return tx;
  }
  function panelSlots() {
    var slots = [], i, y0 = CORN + 0.08, y1 = L - CORN - 0.08, nLong = 4;
    var span = y1 - y0, gap = 0.035, pw = (span - gap * (nLong - 1)) / nLong;
    for (i = 0; i < nLong; i++) {
      var yc = y0 + pw * 0.5 + i * (pw + gap);
      slots.push({ x: 0.028, y: yc, w: pw * 0.92, rot: 0, wall: 'long-near' });
      slots.push({ x: 0.972, y: yc, w: pw * 0.92, rot: Math.PI, wall: 'long-far' });
    }
    var xL = (CORN + 0.04 + (0.5 - NET_HALF - 0.03)) / 2;
    var xR = (0.5 + NET_HALF + 0.03 + (1 - CORN - 0.04)) / 2;
    var wE = (0.5 - NET_HALF - 0.03) - (CORN + 0.04);
    if (wE > 0.12) {
      slots.push({ x: xL, y: 0.028, w: wE * 0.9, rot: -Math.PI / 2, wall: 'end-south' });
      slots.push({ x: xR, y: 0.028, w: wE * 0.9, rot: -Math.PI / 2, wall: 'end-south' });
      slots.push({ x: xL, y: L - 0.028, w: wE * 0.9, rot: Math.PI / 2, wall: 'end-north' });
      slots.push({ x: xR, y: L - 0.028, w: wE * 0.9, rot: Math.PI / 2, wall: 'end-north' });
    }
    return slots;
  }
  function buildAds(view) {
    if (!view || !view.G || !THREE || view._ads992built) return;
    stripOldAds(view);
    if (ADS_OFF) { view._ads992built = 1; view._ads992 = []; return; }
    var slots = panelSlots(), ads = [], i;
    for (i = 0; i < slots.length; i++) {
      var s = slots[i], kind = AD_KINDS[i % AD_KINDS.length];
      var mat = new THREE.MeshBasicMaterial({
        map: makeAdTex(kind), side: THREE.DoubleSide, depthWrite: true
      });
      var m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, AD_H), mat);
      m.position.copy(L3(s.x, s.y, AD_Z));
      m.rotation.y = s.rot;
      m.renderOrder = 2;
      m.name = 'BoardAd992';
      m.userData.adKind = kind;
      m.userData.ztpPlace = s.wall;
      view.G.add(m);
      ads.push(m);
    }
    view._ads992 = ads;
    view.ads = ads;
    view._ads992built = 1;
  }
  function stripOldAds(view) {
    var dump = [], i;
    (view.ads || []).forEach(function (m) { dump.push(m); });
    if (view.G) view.G.traverse(function (o) {
      if (o && (o.name === 'BoardAd992' || (o.userData && (o.userData.ztpPlace || o.userData.adKind)))) dump.push(o);
    });
    for (i = 0; i < dump.length; i++) {
      var o = dump[i];
      if (o.parent) o.parent.remove(o);
      o.visible = false;
    }
    view.ads = [];
  }
  function ensureAds(view) {
    if (!view || !view.G) return;
    if (ADS_OFF) {
      if (view._ads992) view._ads992.forEach(function (m) { m.visible = false; if (m.parent) m.parent.remove(m); });
      return;
    }
    if (!view._ads992built) buildAds(view);
    var ads = view._ads992 || [];
    ads.forEach(function (m) {
      if (!m.parent && view.G) view.G.add(m);
      m.visible = true;
    });
    view.ads = ads;
  }
  function sampleAdVis(view) {
    if (ADS_OFF || !view || !view._ads992 || !view._ads992.length) return;
    if (view.rep) return; /* main camera only */
    var cam = view.lastCam || view.persp;
    if (!cam || !cam.isCamera) return;
    cam.updateMatrixWorld(true);
    view.G.updateMatrixWorld(true);
    var n = view._ads992.length, vis = 0, i;
    var tmp = new THREE.Vector3(), nrm = new THREE.Vector3();
    for (i = 0; i < n; i++) {
      var m = view._ads992[i];
      if (!m.visible) continue;
      m.updateMatrixWorld(true);
      tmp.set(0, 0, 0).applyMatrix4(m.matrixWorld);
      tmp.project(cam);
      var inF = Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 && tmp.z > -1 && tmp.z < 1;
      nrm.set(0, 0, 1).transformDirection(m.matrixWorld);
      var toCam = cam.position.clone().sub(new THREE.Vector3().setFromMatrixPosition(m.matrixWorld));
      var facing = nrm.dot(toCam) > 0.05;
      if (inF && facing) vis++;
    }
    adVis.frames++;
    if (vis > 0) adVis.hit++;
    adVis.panelSum += vis / n;
    var now = performance.now();
    if (now - adVis.lastLog > 10000 && adVis.frames > 20) {
      adVis.lastLog = now;
      var pct = Math.round(100 * adVis.hit / adVis.frames);
      var avg = (adVis.panelSum / adVis.frames * 100).toFixed(0);
      console.log('[bh992] board ads visible ~' + pct + '% of main-camera time (avg ' + avg + '% of panels in frame, n=' + adVis.frames + ')');
    }
  }

  function latestSt() {
    if (root.BHT && root.BHT.sim && root.BHT.sim.snap) return root.BHT.sim.snap();
    if (root.BHP && root.BHP.st) return root.BHP.st;
    if (root.BHP && root.BHP.sim && root.BHP.sim.snap) return root.BHP.sim.snap();
    return null;
  }

  function hookView(R) {
    if (!R || !R.prototype || R.prototype._hud992) return;
    R.prototype._hud992 = 1;
    var oRen = R.prototype.render;
    R.prototype.render = function (st, dt, opt) {
      var view = this, endNow = end.on, oSet = null;
      if (endNow) {
        oSet = view.setTop;
        view.setTop = function () { return endCam(view, dt || 0.016); };
      }
      var out = oRen ? oRen.apply(this, arguments) : undefined;
      if (endNow) {
        view.setTop = oSet;
        /* phone/TV may have used bcast; draw the orbit pass */
        if (view.gl && view.scene && view.persp) {
          endCam(view, 0);
          try { view.gl.setRenderTarget(null); view.gl.render(view.scene, view.persp); } catch (e) {}
        }
      }
      try {
        ensureAds(view);
        sampleAdVis(view);
        var use = st || latestSt();
        if (use) {
          stepBar(typeof dt === 'number' && dt > 0 && dt < 0.2 ? dt : 0.016);
          paintLive(use);
        }
        watchOver();
      } catch (e) {}
      return out;
    };
    var oAds = R.prototype.buildAds;
    R.prototype.buildAds = function () {
      if (oAds) oAds.call(this);
      if (ADS_OFF) return;
      /* ignore the two-panel placeholder; we rebuild after 990 hides them */
      buildAds(this);
    };
  }

  hookSim(B && B.Sim);
  if (root.BHT && root.BHT.sim && root.BHT.sim.constructor) hookSim(root.BHT.sim.constructor);
  hookView(R3);
  if (root.BHT && root.BHT.R3 && root.BHT.R3.constructor) hookView(root.BHT.R3.constructor);
  if (root.BHP && root.BHP.R3 && root.BHP.R3.constructor) hookView(root.BHP.R3.constructor);

  var n = 0, iv = setInterval(function () {
    hookSim(root.Bubble && root.Bubble.Sim);
    hookView(root.Bubble3D);
    if (root.BHT && root.BHT.R3) hookView(root.BHT.R3.constructor);
    if (root.BHP && root.BHP.R3) hookView(root.BHP.R3.constructor);
    try { cssHud(); } catch (e) {}
    if (++n > 80) clearInterval(iv);
  }, 100);

  /* also tick the bar if render is paused */
  var lastT = performance.now();
  function tick() {
    var now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    stepBar(dt);
    var st = latestSt();
    if (st) {
      paintLive(st);
      watchOver();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);


  /* Reword auto one-timer help: the pass is manual, the centre shoots on catch. */
  function patchHowTo992() {
    var pan = document.getElementById('htPan');
    if (!pan || pan.getAttribute('data-bh992')) return;
    var blocks = pan.querySelectorAll('#htScroll .s');
    var i, k, changed = 0;
    for (i = 0; i < blocks.length; i++) {
      k = blocks[i].querySelector('b.k');
      if (!k) continue;
      if (/^one-timer$/i.test(k.textContent || '')) {
        var rest = k.nextSibling;
        var html = '<b>Pass to centre = auto one-timer</b> — you make the pass; the centre shoots as soon as he catches it. No tap needed.';
        /* keep the optional armed-tap as a second sentence if we want? Task is to make the auto pass clear. */
        blocks[i].innerHTML = '<b class="k">One-timer</b>' + html;
        changed = 1;
      }
    }
    if (changed) pan.setAttribute('data-bh992', '1');
  }
  setInterval(patchHowTo992, 400);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', patchHowTo992);
  else patchHowTo992();

  root.ZTP992 = {
    ADS_OFF: ADS_OFF, showEnd: showEnd, hideEnd: hideEnd, playAgain: playAgain,
    adVis: adVis, paintLive: paintLive, hud: hud, zs0: zs0,
    visReport: function () {
      if (!adVis.frames) return { pct: 0, avgPanels: 0, frames: 0 };
      return {
        pct: Math.round(100 * adVis.hit / adVis.frames),
        avgPanels: adVis.panelSum / adVis.frames,
        frames: adVis.frames
      };
    }
  };
})(window);
