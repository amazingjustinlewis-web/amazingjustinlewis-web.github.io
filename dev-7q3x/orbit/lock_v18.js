/* ORBIT BRAWL v0.18 - forgiving lock-on tracker (phone side). Pure logic, no DOM/audio: the pad reads its state to draw the reticle and play the beeps.
   Targets: enemy ships, pickups, large rocks. A wide acquire circle (ACQ) builds lock progress p 0..1: slow blink + slow beeps, faster as p rises; at p = 1 the lock is "held" (steady tone, tight reticle)
   and stays held while the target is inside the even wider HOLD circle. Releasing the weapon fires with lk = {ty,id,k}: partial lock (p > 0.35) still gives weaker homing. */
(function (root) {
  'use strict';
  var T = root.THREE;
  var LK = { ACQ: .30, HOLD: .42, D: 340, MIND: 8, T0: 1.5, T1: .55, DECAY: 1.6, MINR: 7, BEEP0: .75, BEEP1: .1, W: { s: 1, p: .8, r: .6 }, MINP: .35 };
  var FW = new T.Vector3(0, 0, -1), TMP = new T.Vector3(), TO = new T.Vector3();
  function Tracker() { this.reset(); }
  Tracker.prototype.reset = function () { this.p = 0; this.tg = null; this.locked = false; this.k = 0; this.bt = 0; this.beep = false; this.beepAt = -9; this.period = LK.BEEP0; this.gone = 0; this.pos = new T.Vector3(); this.r = 0; };
  // angle between the aim axis and target c, minus the target's own angular radius (aiming anywhere on a big rock counts as dead centre)
  function eff(fwd, me, c) { TO.set(c.x, c.y, c.z).sub(me.p); var d = TO.length(); if (d < LK.MIND || d > LK.D || (c.ty === 'r' && d < c.r + 14)) return null; var a = Math.acos(Math.max(-1, Math.min(1, TO.divideScalar(d).dot(fwd)))), rad = Math.asin(Math.min(.95, (c.r || 0) / d)); return { a: Math.max(0, a - rad), d: d }; }
  Tracker.prototype.cands = function (me, st) { var out = [];
    st.ships.forEach(function (s) { if (s.id !== me.id && s.alive) out.push({ ty: 's', id: s.id, x: s.p.x, y: s.p.y, z: s.p.z, r: 2.6 }); });
    (st.pk || []).forEach(function (a) { out.push({ ty: 'p', id: a[0], x: a[2], y: a[3], z: a[4], r: 2.5 }); });
    (st.rocks || []).forEach(function (a) { if (a[7] >= LK.MINR) out.push({ ty: 'r', id: a[0], x: a[1], y: a[2], z: a[3], r: a[7] }); });
    return out; };
  Tracker.prototype.update = function (dt, me, st) { var tr = this;
    if (!me || !me.alive || !st || st.over) { if (tr.tg || tr.p) tr.reset(); return tr; }
    var fwd = TMP.copy(FW).applyQuaternion(me.q).clone(), cs = tr.cands(me, st), best = null, bs = 0, cur = null, ce = null;
    cs.forEach(function (c) { var e = eff(fwd, me, c); if (!e) return; if (tr.tg && c.ty === tr.tg.ty && c.id === tr.tg.id) { cur = c; ce = e; } if (e.a >= LK.ACQ) return; var sc = (1 - e.a / LK.ACQ) * (LK.W[c.ty] || .5); if (sc > bs) { bs = sc; best = { c: c, e: e }; } });
    var keep = cur && ce.a < LK.HOLD && !(best && (best.c.ty !== cur.ty || best.c.id !== cur.id) && bs > (1 - Math.min(1, ce.a / LK.ACQ)) * (LK.W[cur.ty] || .5) * 1.5 && !tr.locked);
    var useC = null, useE = null;
    if (keep) { useC = cur; useE = ce; } else if (best) { if (!tr.tg || tr.tg.ty !== best.c.ty || tr.tg.id !== best.c.id) { tr.p = 0; tr.locked = false; } useC = best.c; useE = best.e; } else if (cur && ce.a < LK.HOLD) { useC = cur; useE = ce; }
    if (!useC) { tr.p = Math.max(0, tr.p - dt * LK.DECAY); tr.locked = false; if (tr.p <= 0) { tr.tg = null; tr.k = 0; } tr.beep = false; return tr; }
    tr.tg = { ty: useC.ty, id: useC.id }; tr.pos.set(useC.x, useC.y, useC.z); tr.r = useC.r; tr.k = Math.max(0, 1 - useE.a / LK.ACQ);
    if (useE.a < LK.ACQ) { var lt = LK.T0 - (LK.T0 - LK.T1) * tr.k; tr.p = Math.min(1, tr.p + dt / lt); } else if (tr.locked) tr.p = 1; else tr.p = Math.max(0, tr.p - dt * LK.DECAY);   // inside HOLD ring but outside ACQ: keeps a held lock, loses a partial one
    tr.locked = tr.p >= 1;
    if (tr.locked) { tr.beep = false; tr.period = 0; } else { tr.period = LK.BEEP0 + (LK.BEEP1 - LK.BEEP0) * Math.pow(tr.p, .8); tr.bt -= dt; tr.beep = false; if (tr.bt <= 0) { tr.bt = tr.period; tr.beep = true; tr.beepAt = performance.now() / 1000; } }
    return tr; };
  // blink state for the reticle: on right after each beep, steady on when locked
  Tracker.prototype.blinkOn = function (now) { if (!this.tg) return false; if (this.locked) return true; return now - this.beepAt < Math.max(.04, this.period * .5); };
  // payload for the bomb message (null = no/weak lock)
  Tracker.prototype.lk = function () { if (!this.tg || this.p < LK.MINP) return null; return { ty: this.tg.ty, id: this.tg.id, k: this.locked ? 1 : Math.round(this.p * .6 * 100) / 100 }; };
  root.Orbit = root.Orbit || {}; root.Orbit.LK = LK; root.Orbit.LockTracker = Tracker;
})(window);
