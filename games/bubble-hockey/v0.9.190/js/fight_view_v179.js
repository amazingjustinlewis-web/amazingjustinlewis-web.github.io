/* Bubble Hockey v0.9.179 FIGHT BASE (view + phone pad).
   ANIMATION SLOTS: BHFIGHT179.slots maps a fight role to a clip. To slot a new clip (e.g. a dodge or a new hit reaction),
   add it to clips { url, loop } and point the role at it. Roles used now:
     stance, punchLead, punchRear, grab, grabbed, hold, held, holdPunch, struggle, breakFree, hitLead, hitRear, down
   Reserved for later (loaded only when a role points at them): dodgeHigh, dodgeLow, escapeLean.
   Clips are authored left-handed (left fist forward); right-handed players are mirrored by the existing wrap.scale.x = -1. */
(function (root) {
  'use strict';
  var B = root.Bubble, D = root.document; if (!B) return;
  var Q = String(root.location ? root.location.search : ''); if (/[?&]fight179=0/.test(Q)) return;
  var DEV = /[?&]dev=1/.test(Q);
  var API = root.BHFIGHT179 = {
    clips: {
      stance:     { url: 'anim/v02/HP_fight_stance_v01.glb', loop: 1 },
      punchL2:    { url: 'anim/v03/HP_punch_high_L_v02.glb' },
      punchR2:    { url: 'anim/v03/HP_punch_high_R_v02.glb' },
      hitL2:      { url: 'anim/v03/HP_hit_L_head_v02.glb' },
      hitR2:      { url: 'anim/v03/HP_hit_R_head_v02.glb' },
      dodge3:     { url: 'anim/v04/HP_dodge_v03.glb' },
      // spare hand-made clips, not used by the two-button base; point a role at one to bring it in
      grabJersey: { url: 'anim/v02/HP_grab_jersey_v01.glb', lazy: 1 },
      grabbed2:   { url: 'anim/v03/HP_grabbed_v02.glb', lazy: 1 },
      scramble2:  { url: 'anim/v03/HP_grabscramble_v02.glb', lazy: 1 },
      hlHold:     { url: 'anim/v03/HP_headlock_hold_v02.glb', loop: 1, lazy: 1 },
      hlPunch:    { url: 'anim/v03/HP_headlock_punch_v02.glb', lazy: 1 },
      dodgeHigh:  { url: 'anim/v02/HP_dodge_high_v01.glb', lazy: 1 },
      dodgeLow:   { url: 'anim/v02/HP_dodge_low_v01.glb', lazy: 1 },
      escapeLean: { url: 'anim/v02/HP_escape_lean_v01.glb', lazy: 1 }
    },
    slots: {
      punchLead: 'punchL2', punchRear: 'punchR2', dodge: 'dodge3',
      hitLead: 'hitL2', hitRear: 'hitR2'
    },
    rate: { punchL2: 1.6, punchR2: 1.5, hitL2: 1.5, hitR2: 1.5, dodge3: 1.0 },
    log: []
  };

  // ---------------- VIEW ----------------
  function hookView() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || R3.prototype._f179) return !!R3; R3.prototype._f179 = 1;
    var P = R3.prototype, loaded = null, clips = {};
    function loadClips() {
      if (loaded) return loaded; loaded = 1;
      if (!(root.THREE && THREE.GLTFLoader)) return;
      Object.keys(API.clips).forEach(function (n) { var c = API.clips[n]; if (c.lazy && !roleUses(n)) return;
        new THREE.GLTFLoader().load(c.url, function (g) { if (!g.animations.length) return;
          clips[n] = new THREE.AnimationClip('f179_' + n, -1, [].concat.apply([], g.animations.map(function (a) { return a.tracks; })));
          API.log.push('loaded ' + n + ' ' + clips[n].duration.toFixed(2) + 's'); }, null, function () { API.log.push('missing ' + c.url); }); });
      return loaded;
    }
    function roleUses(n) { for (var r in API.slots) if (API.slots[r] === n) return true; return false; }
    function mixerHook() { if (!root.THREE || THREE.AnimationMixer.prototype._f179) return; THREE.AnimationMixer.prototype._f179 = 1;
      var ou = THREE.AnimationMixer.prototype.update;
      THREE.AnimationMixer.prototype.update = function (dt) { var k = this._f179k;
        if (k && k.f179cur) { var a = k.f179cur, cn = a.getClip().name.replace('f179_', ''), loop = API.clips[cn] && API.clips[cn].loop;
          var live = loop ? a.isRunning() : (a.isRunning() && a.time < a.getClip().duration - .001);
          if (live) { a.setEffectiveWeight(1); var A = k.av || {}; for (var bn in k.wb) if (A[bn]) A[bn].setEffectiveWeight(0); if (k.one) k.one.setEffectiveWeight(0); }
          else if (!loop) { a.stop(); k.f179cur = null; k.f179role = null; } }
        return ou.call(this, dt); }; }
    function action(k, n) { if (!clips[n] || !k.mix) return null; k.f179 = k.f179 || {}; if (!k.f179[n]) { var a = k.mix.clipAction(clips[n]); a.setLoop(API.clips[n].loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; k.f179[n] = a; } return k.f179[n]; }
    function play(view, i, role, opt) {
      var p = view.pl[i], k = p && p.userData.sk; if (!k || !k.av) return; var n = API.slots[role] || role; var a = action(k, n); if (!a) return;
      if (k.f179cur && k.f179cur !== a) k.f179cur.stop();
      a.reset(); a.timeScale = (opt && opt.rate) || API.rate[n] || 1; a.setEffectiveWeight(1); a.play(); k.f179cur = a; k.f179role = role; k.mix._f179k = k; mixerHook(); k.f179hold = !!(opt && opt.hold);
    }
    function stop(view, i) { var p = view.pl[i], k = p && p.userData.sk; if (k && k.f179cur) { k.f179cur.stop(); k.f179cur = null; k.f179role = null; } }
    API.play = play;

    var oAv = P.avPose;
    P.avPose = function (st, dt, chk) {
      var F = st && st.ft, on = !!(F && F.v179);
      if (on) { loadClips(); if (this.ftOne) { this.ftOne = {}; } }
      var r = oAv.call(this, st, dt, chk);
      try { this.f179Anim(st, dt); } catch (e) { if (!this._f179e) { this._f179e = 1; console.warn('[f179 anim]', e); } }
      return r;
    };
    P.f179Anim = function (st, dt) {
      var F = st && st.ft, S = this._f179s || (this._f179s = {});
      if (!F || !F.v179) { if (S.id != null) { if (S.a != null) { stop(this, S.a); stop(this, S.b); } S.id = null; } return; }
      if (S.id !== F.id) { S.id = F.id; S.a = F.a; S.b = F.b; S.n = F.n.slice(); S.rn = F.rn; S.gr = F.gr; S.ph = F.ph; S.hold = [0, 0]; }
      var fi = [F.a, F.b], mv = F.mv || ['', ''], sd = F.sd || [0, 0];
      for (var s = 0; s < 2; s++) { var i = fi[s], o = 1 - s;
        if (F.n[s] !== S.n[s]) { S.n[s] = F.n[s]; var m = mv[s];
          if (m === 'punch') play(this, i, sd[s] ? 'punchRear' : 'punchLead');
          else if (m === 'dodge') play(this, i, 'dodge');
        }
      }
      if (F.rn !== S.rn) { S.rn = F.rn; var d = 1 - F.rs, di = fi[d];
        if (F.res === 'hitH' || F.res === 'hitL') { play(this, di, F.res === 'hitH' ? 'hitRear' : 'hitLead'); if (F.ph === 'end' || (F.res === 'hitH' && F.hp[d] < .45)) popHelmet(this, di, fi[F.rs], F.ph === 'end'); }
        if (F.ph === 'end' && F.why === 'time') popHelmet(this, fi[1 - F.w], fi[F.w]);
      }
      if (F.ph !== S.ph) { S.ph = F.ph; if (F.ph === 'end' && F.w >= 0 && F.why === 'ko' && !S.koPop) { S.koPop = 1; } }
      if (F.id !== S.koId) { S.koId = F.id; S.koPop = 0; }
    };

    // helmet pop on a big hit
    function popHelmet(view, i, from, force) {
      try {
        if (!view.helmParts || !view.helmProp) return; var p = view.pl[i], k = p && p.userData.sk; if (!k) return; var hp = view.helmParts(k); if (!hp) return;
        var R = view.hlm || (view.hlm = { d: {}, o: {}, props: [] }); if (R.o[i]) return;
        var O = R.o[i] = { t: 0, ph: 'held' }; var g = view.helmProp(hp.h); hp.h.forEach(function (o) { o.visible = false; });
        var fp = view.pl[from] ? view.pl[from].position : p.position, dx = p.position.x - fp.x, dz = p.position.z - fp.z, L = Math.hypot(dx, dz) || 1;
        var sp = force ? .55 : .38; O.h = { g: g, kind: 'h', i: i, v: [dx / L * sp + (Math.random() - .5) * .15, .55 + Math.random() * .2, dz / L * sp + (Math.random() - .5) * .15], w: [(Math.random() - .5) * 14, (Math.random() - .5) * 14, (Math.random() - .5) * 14] };
        R.props.push(O.h); API.helmets = (API.helmets || 0) + 1;
      } catch (e) { console.warn('[f179 helmet]', e); }
    }
    API.popHelmet = popHelmet;

    // HUD text: clear winner beat
    var oHud = P.fightHud;
    if (oHud) P.fightHud = function (F, st) { oHud.call(this, F, st); if (!F || !F.v179 || !this.ftHud) return; var t = this.ftHud.querySelector('#ftt'); if (!t) return;
      if (F.ph === 'intro') t.textContent = 'FIGHT!';
      else if (F.ph === 'end') { var w = F.w >= 0 ? F.w : 0, wi = w ? F.b : F.a, tn = B.TR[wi].t === 0 ? 'WOLVES' : 'FOXES'; t.textContent = (F.why === 'time' ? 'BREAK IT UP! ' : '') + tn + ' WIN THE FIGHT'; }
      else { var rs = { hitH: 'HIT!', hitL: 'HIT!', miss: 'DODGED!' }[F.res] || ''; t.textContent = rs || 'FIGHT'; }
    };
    return true;
  }

  // ---------------- PHONE PAD ----------------
  // Spatial layout: [DODGE <-]  (your fighter)  [fist -> PUNCH]  (opponent). Flipped when your fighter is on the right.
  var FIST = '<svg viewBox="0 0 64 40" width="58" height="36" aria-hidden="true"><g fill="#fff"><rect x="6" y="12" width="24" height="20" rx="6"/><rect x="8" y="6" width="6" height="10" rx="3"/><rect x="15" y="4" width="6" height="11" rx="3"/><rect x="22" y="5" width="6" height="10" rx="3"/><rect x="2" y="18" width="8" height="9" rx="4"/></g><path d="M34 20 H54 M48 13 L56 20 L48 27" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var BACK = '<svg viewBox="0 0 48 40" width="44" height="36" aria-hidden="true"><path d="M42 20 H12 M20 11 L10 20 L20 29" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function pad() {
    if (!/pad/.test(location.pathname) || D.getElementById('f179pad')) return;
    var css = D.createElement('style'); css.textContent = '#ftpad{display:none!important}' +
      '#f179pad{position:fixed;inset:0;z-index:30;display:none;pointer-events:none}' +
      '#f179pad button{position:absolute;pointer-events:auto;width:92px;height:92px;border-radius:46px;border:3px solid rgba(255,255,255,.85);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:800 15px/1 Fredoka,system-ui,sans-serif;color:#fff;letter-spacing:.06em;text-shadow:0 2px 4px #0008;touch-action:none;transform:translate(-50%,-50%);box-shadow:0 6px 18px #0007}' +
      '#f179pad .p{background:rgba(214,60,54,.86)}#f179pad .d{background:rgba(47,127,224,.86)}#f179pad button.on{filter:brightness(1.35)}' +
      '#f179pad .flip svg{transform:scaleX(-1)}' +
      '#f179dev{position:fixed;right:8px;top:40vh;z-index:40;font:700 13px system-ui;padding:8px 10px;border-radius:10px;background:#222;color:#fd5;border:1px solid #fd5}';
    D.head.appendChild(css);
    var el = D.createElement('div'); el.id = 'f179pad';
    el.innerHTML = '<button class="d" aria-label="Dodge">' + BACK + '<span>DODGE</span></button><button class="p" aria-label="Punch">' + FIST + '<span>PUNCH</span></button>';
    D.body.appendChild(el);
    var bp = el.querySelector('.p'), bd = el.querySelector('.d');
    function send(a) { var P = root.BHP; if (!P) return; var m = { t: 'fight', a: a }, tm = P.team141 || 0;
      try { if (P.sim) { P.sim.input(tm, m, tm); return; } } catch (e) {}
      try { if (P.pad && P.pad.send) P.pad.send(m); } catch (e) {} }
    function bind(btn, a) { btn.addEventListener('pointerdown', function (e) { e.preventDefault(); btn.classList.add('on'); send(a); if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) {} });
      var up = function () { btn.classList.remove('on'); }; btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up); }
    bind(bp, 'punch'); bind(bd, 'dodge');
    if (DEV) { var db = D.createElement('button'); db.id = 'f179dev'; db.textContent = 'DEV: fight'; D.body.appendChild(db); db.onclick = function () { var s = root.BHP && BHP.sim; if (!s) return; var ca = -1, cb = -1; for (var i = 0; i < 12; i++) if (B.TR[i].k === 'C') { if (i < 6) ca = i; else cb = i; } s.ftQ = [ca, cb]; }; }
    function proj(view, i) { var T = root.THREE, p = view && view.pl && view.pl[i]; if (!T || !p || !view.persp) return null;
      var v = new T.Vector3(); p.getWorldPosition(v); v.y += .045; view.persp.updateMatrixWorld(); v.project(view.persp);
      if (!isFinite(v.x) || !isFinite(v.y)) return null; return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight }; }
    function place(btn, x, y) { var W = innerWidth, H = innerHeight, r = 50;
      x = Math.max(r, Math.min(W - r, x)); y = Math.max(H * .2 + r, Math.min(H - r - 70, y));
      btn.style.left = x + 'px'; btn.style.top = y + 'px'; }
    setInterval(function () {
      var P = root.BHP; if (!P) return;
      var F = P.sim ? P.sim.ft : (P.st && P.st.ft);
      var tm = P.team141 || 0;
      var mine = F && F.v179 && (B.TR[F.a].t === tm || B.TR[F.b].t === tm), on = !!(mine && F.ph === 'fight');
      el.style.display = on ? 'block' : 'none';
      if (!on) return;
      var s = B.TR[F.a].t === tm ? 0 : 1, view = P.R3;
      var me = proj(view, s ? F.b : F.a), op = proj(view, s ? F.a : F.b);
      var W = innerWidth, H = innerHeight;
      if (!me || !op) { me = { x: W * .32, y: H * .55 }; op = { x: W * .68, y: H * .55 }; }
      var dir = op.x >= me.x ? 1 : -1, span = Math.abs(op.x - me.x);
      var y = Math.max(me.y, op.y) + 92;   // just below the fighters, clear of their bodies
      var px = me.x + dir * Math.max(58, Math.min(span * .55, 120));
      var dx = me.x - dir * 78;
      if (dir > 0 && dx < 50) dx = 50; if (dir < 0 && dx > W - 50) dx = W - 50;
      if (Math.abs(px - dx) < 100) px = dx + dir * 100;
      place(bp, px, y); place(bd, dx, y);
      bp.classList.toggle('flip', dir < 0); bd.classList.toggle('flip', dir < 0);
    }, 80);
  }

  // TV dev button
  function tvdev() { if (!DEV || /pad/.test(location.pathname) || D.getElementById('f179dev')) return;
    var db = D.createElement('button'); db.id = 'f179dev'; db.textContent = 'DEV: fight'; db.style.cssText = 'position:fixed;right:8px;bottom:80px;z-index:40;font:700 13px system-ui;padding:8px 10px;border-radius:10px;background:#222;color:#fd5;border:1px solid #fd5'; D.body.appendChild(db);
    db.onclick = function () { var s = root.BHT && BHT.sim; if (!s) { for (var k in root) {} return; } var ca = -1, cb = -1; for (var i = 0; i < 12; i++) if (B.TR[i].k === 'C') { if (i < 6) ca = i; else cb = i; } s.ftQ = [ca, cb]; }; }

  var tries = 0, iv = setInterval(function () { tries++; var ok = hookView(); if ((ok && root.Bubble3D.prototype._f179) || tries > 200) clearInterval(iv); }, 50);
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () { pad(); tvdev(); }); else { pad(); tvdev(); }
})(window);
