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
