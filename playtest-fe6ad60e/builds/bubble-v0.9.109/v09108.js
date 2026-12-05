/* v0.9.108 page layer
   1. SINGLE-PLAYER AUTO-PAUSE: when the page is hidden (visibilitychange / pagehide) and this device runs a single-player sim
      (pad: solo vs the computer or AI vs AI with no joined phones; TV: watch mode with no phones), the sim stops stepping.
      Coming back shows a "Paused - tap to resume" card; the tap shows "Ready..." and play resumes .8 s later (not instantly).
      Multi-phone sessions (host with joined phones, TV with phones / controller pads) are never paused. ?autopause=0 = off.
   2. CHARGED PUCK GLOW: a cheap additive gold sprite on the puck while st.chg > 0 (D -> C charged pass, see sim_v09108.js). */
(function (root) {
  var B = root.Bubble; if (!B || !B.Sim) return; var Q = String(location.search || ''), path = location.pathname;
  var isPad = /pad_v|pad\.html/.test(path), isTV = /index_v|index\.html/.test(path) || (!isPad && !/practice/.test(path));
  var PZ = root.BH108P = { on: !/[?&]autopause=0/.test(Q), paused: false, sim: null, log: [], resumeT: .8 };
  var oStep = B.Sim.prototype.step; B.Sim.prototype.step = function (dt) { if (PZ.paused && this === PZ.sim) return; return oStep.apply(this, arguments); };
  function single() {
    if (/practice/.test(path)) return null;
    if (isPad) { var P = root.BHP; if (!P || !P.sim) return null; var h = P.host; if (h && h.players && h.players.length) return null; return P.sim; }
    var T = root.BHT; if (!T || !T.sim || !T.watch) return null; if (T.plist && T.plist.length) return null; if (T.host && T.host.players && T.host.players.length) return null; return T.sim; }
  var card = null; function showCard(txt, tap) { if (!card) { card = document.createElement('div'); card.id = 'bh108pause'; card.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2vh;background:rgba(8,12,28,.82);color:#ffd27a;font:800 7vmin system-ui,sans-serif;letter-spacing:.06em;text-align:center;touch-action:manipulation;cursor:pointer';
      card.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); if (card._tap) card._tap(); }, true); card.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true }); document.body.appendChild(card); }
    card.innerHTML = txt; card._tap = tap; card.style.display = 'flex'; }
  function hideCard() { if (card) card.style.display = 'none'; }
  function pause(why) { if (!PZ.on || PZ.paused) return; var s = single(); if (!s) { PZ.log.push(['skip', why]); return; } PZ.paused = true; PZ.sim = s; PZ.log.push(['pause', why]);
    showCard('\u23F8 PAUSED<div style="font:600 3.6vmin system-ui;color:#fff;opacity:.85;letter-spacing:0">tap to resume</div>', resume); }
  function resume() { if (!PZ.paused) return; showCard('READY\u2026', null); PZ.log.push(['tap']); setTimeout(function () { PZ.paused = false; PZ.log.push(['resume']); hideCard(); }, PZ.resumeT * 1000); }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') pause('hidden'); });
  root.addEventListener('pagehide', function () { pause('pagehide'); });
  PZ.pause = pause; PZ.resume = resume; PZ.single = single;

  var R3 = root.Bubble3D, T = root.THREE; if (!R3 || !T || R3.prototype._v108) return; R3.prototype._v108 = 1;
  var tex = null; function glowTex() { if (tex) return tex; var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,236,160,1)'); gr.addColorStop(.35, 'rgba(255,190,40,.55)'); gr.addColorStop(1, 'rgba(255,150,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); tex = new T.CanvasTexture(c); return tex; }
  var oRen = R3.prototype.render; R3.prototype.render = function (st, dt, opt) { var r = oRen.apply(this, arguments);
    try { var pk = this.puck, k = st && st.chg || 0; if (pk) { var sp = pk.userData.g108; if (!sp && k > 0) { sp = pk.userData.g108 = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: 0xffc040, blending: T.AdditiveBlending, transparent: true, depthWrite: false })); pk.add(sp); }
        if (sp) { sp.visible = k > 0; if (k > 0) { var pr = (B.PR || .02), tt = (performance.now() / 1000), s = pr * (4.5 + 1.6 * k + .5 * Math.sin(tt * 9)); sp.scale.set(s, s, s); sp.material.opacity = Math.min(1, .45 + .2 * k); } } } } catch (e) { }
    return r; };
})(window);
