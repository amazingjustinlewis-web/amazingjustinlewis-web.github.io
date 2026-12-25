/* ORBIT BRAWL v0.24 (lock_v24: ENEMY SHIPS ONLY are lock candidates; lock speed scales with (1 - rockThickness/LK.TH) and is blocked while the summed rock chord thickness >= LK.TH, exposed as tr.thick / tr.occ / tr.blocked for the reticle; was lock_v22: aimErr() gives the soft auto-tracking pull its target direction while a SHIP lock is solid; was lock_v21: teammates are never lock candidates in team modes) - based on v0.20 lock-on tracker + threat HUD logic (phone side). Pure logic, no DOM/audio: the pad reads state to draw the reticle / hologram and play the beeps.
   OFFENSIVE LOCK (LockTracker): wide forgiving acquire circle (ACQ) as in v0.18, but the lock now takes ~0.85-0.95 s and plays a rhythm:
     double blip (t = 0, .20 s)  ->  fast triple (t = .40, .54, .68 s)  ->  solid LOCKED at p = 1 (t = .85-.95 s). Blip index i is in tr.beepI (0..4); tr.justLocked pulses on the frame the lock completes.
     The lock stays held while the target is inside the wider HOLD circle. Releasing the weapon fires with lk = {ty,id,k}: partial lock (p > 0.35) still gives weaker homing.
   THREATS (Threats): reads state.th (sim_v20 threat list for this ship) and keeps 5 preallocated slots with the threat direction in ship-local space, a local lock clock (so the ripple + warning pings follow the attacker's blips),
   and one-shot events (tr.ev) for audio. States: 1 locking, 2 locked, 3 incoming_red, 4 occluded_yellow, 5 fizzle. */
(function (root) {
  'use strict';
  var T = root.THREE;
  var LK = { TH: 24, ACQ: .30, HOLD: .42, D: 340, MIND: 8, T0: .95, T1: .85, DECAY: 1.6, MINR: 7, REF: .9, SCH: [0, .2, .4, .54, .68], W: { s: 1, p: .8, r: .6 }, MINP: .35 };
  var FW = new T.Vector3(0, 0, -1), TMP = new T.Vector3(), TO = new T.Vector3();
  function Tracker() { this.reset(); }
  Tracker.prototype.reset = function () { this.p = 0; this.tg = null; this.locked = false; this.k = 0; this.beep = false; this.beepI = -1; this.beepAt = -9; this.justLocked = false; this.pt = -1; this.gone = 0; this.pos = new T.Vector3(); this.r = 0; this.period = 0; this.thick = 0; this.occ = 0; this.blocked = false; };
  // angle between the aim axis and target c, minus the target's own angular radius (aiming anywhere on a big rock counts as dead centre)
  function eff(fwd, me, c) { TO.set(c.x, c.y, c.z).sub(me.p); var d = TO.length(); if (d < LK.MIND || d > LK.D || (c.ty === 'r' && d < c.r + 14)) return null; var a = Math.acos(Math.max(-1, Math.min(1, TO.divideScalar(d).dot(fwd)))), rad = Math.asin(Math.min(.95, (c.r || 0) / d)); return { a: Math.max(0, a - rad), d: d }; }
  Tracker.prototype.cands = function (me, st) { var out = [];
    var tm = st.cf && st.cf.nt > 0 && me.team >= 0; st.ships.forEach(function (s) { if (s.id !== me.id && s.alive && !(tm && s.team === me.team)) out.push({ ty: 's', id: s.id, x: s.p.x, y: s.p.y, z: s.p.z, r: 2.6 }); });
    return out; };   /* v0.24: ENEMY SHIPS ONLY - rocks and pickups are never lock candidates */
  /* v0.24 rock occlusion: ray segment me -> foe against every rock sphere; sums the chord 2*sqrt(r^2-d^2) of each rock the segment pierces (rocks wholly behind me / past the foe are ignored). */
  var OA = new T.Vector3(), OU = new T.Vector3();
  function thickness(me, c, rocks) { if (!rocks || !rocks.length) return 0; OU.set(c.x - me.p.x, c.y - me.p.y, c.z - me.p.z); var L = OU.length(); if (L < 1e-3) return 0; OU.divideScalar(L); var sum = 0;
    for (var i = 0; i < rocks.length; i++) { var a = rocks[i], r = a[7]; if (!(r > 0)) continue; OA.set(a[1] - me.p.x, a[2] - me.p.y, a[3] - me.p.z); var t = OA.dot(OU), d2 = OA.lengthSq() - t * t, r2 = r * r; if (d2 >= r2) continue; var h = Math.sqrt(r2 - d2); if (t + h <= 0 || t - h >= L) continue; sum += Math.min(t + h, L) - Math.max(t - h, 0); }
    return sum; }
  Tracker.thickness = thickness;
  Tracker.prototype.update = function (dt, me, st) { var tr = this; tr.beep = false; tr.justLocked = false;
    if (!me || !me.alive || !st || st.over) { if (tr.tg || tr.p) tr.reset(); return tr; }
    var fwd = TMP.copy(FW).applyQuaternion(me.q).clone(), cs = tr.cands(me, st), best = null, bs = 0, cur = null, ce = null;
    cs.forEach(function (c) { var e = eff(fwd, me, c); if (!e) return; if (tr.tg && c.ty === tr.tg.ty && c.id === tr.tg.id) { cur = c; ce = e; } c.th = thickness(me, c, st.rocks); if (e.a >= LK.ACQ) return; var sc = (1 - e.a / LK.ACQ) * (LK.W[c.ty] || .5) * (1 - .8 * Math.min(1, c.th / LK.TH)); if (sc > bs) { bs = sc; best = { c: c, e: e }; } });
    var keep = cur && ce.a < LK.HOLD && !(best && (best.c.ty !== cur.ty || best.c.id !== cur.id) && bs > (1 - Math.min(1, ce.a / LK.ACQ)) * (LK.W[cur.ty] || .5) * 1.5 && !tr.locked);
    var useC = null, useE = null;
    if (keep) { useC = cur; useE = ce; } else if (best) { if (!tr.tg || tr.tg.ty !== best.c.ty || tr.tg.id !== best.c.id) { tr.p = 0; tr.locked = false; tr.pt = -1; } useC = best.c; useE = best.e; } else if (cur && ce.a < LK.HOLD) { useC = cur; useE = ce; }
    if (!useC) { tr.thick = 0; tr.occ = 0; tr.blocked = false; tr.p = Math.max(0, tr.p - dt * LK.DECAY); tr.locked = false; if (tr.p <= 0) { tr.tg = null; tr.k = 0; tr.pt = -1; } tr.period = 0; return tr; }
    tr.tg = { ty: useC.ty, id: useC.id }; tr.pos.set(useC.x, useC.y, useC.z); tr.r = useC.r; tr.k = Math.max(0, 1 - useE.a / LK.ACQ);
    tr.thick = useC.th || 0; tr.occ = Math.min(1, tr.thick / LK.TH); tr.blocked = tr.thick >= LK.TH;   /* v0.24: rock chord thickness: slows the lock in proportion, blocks it past LK.TH */
    var was = tr.locked;
    if (tr.blocked) { tr.p = Math.max(0, tr.p - dt * LK.DECAY); }
    else if (useE.a < LK.ACQ) { var lt = LK.T0 - (LK.T0 - LK.T1) * tr.k; tr.p = Math.min(1, tr.p + dt / lt * (1 - tr.occ)); } else if (tr.locked) tr.p = 1; else tr.p = Math.max(0, tr.p - dt * LK.DECAY);   // inside HOLD ring but outside ACQ: keeps a held lock, loses a partial one
    tr.locked = tr.p >= 1; if (tr.locked && !was) tr.justLocked = true;
    // rhythm: blip i fires when the lock clock (p scaled to LK.REF seconds) crosses LK.SCH[i]
    var tm = tr.p * LK.REF; if (tr.pt > tm) tr.pt = tm - 1e-4; if (!tr.locked) { for (var i = 0; i < LK.SCH.length; i++) { if (tr.pt < LK.SCH[i] && tm >= LK.SCH[i]) { tr.beep = true; tr.beepI = i; tr.beepAt = performance.now() / 1000; } } } tr.pt = tm;
    return tr; };
  // blink state for the reticle: on for ~90 ms after each blip, steady on when locked
  Tracker.prototype.blinkOn = function (now) { if (!this.tg) return false; if (this.locked) return true; return now - this.beepAt < .09; };
  // v0.22: direction error to the locked ship in ship-local space (x right, y up, both ~sin of the angle) + the angle; null unless a ship lock is solid
  var INVQ = new T.Quaternion(), ERR = new T.Vector3();
  Tracker.prototype.aimErr = function (me) { if (!me || !this.locked || !this.tg || this.tg.ty !== 's') return null; INVQ.copy(me.q).invert(); ERR.copy(this.pos).sub(me.p); var d = ERR.length(); if (d < 1) return null; ERR.divideScalar(d).applyQuaternion(INVQ);
    return { x: ERR.x, y: ERR.y, a: Math.acos(Math.max(-1, Math.min(1, -ERR.z))) }; };
  // payload for the bomb message (null = no/weak lock)
  Tracker.prototype.lk = function () { if (!this.tg || this.p < LK.MINP) return null; return { ty: this.tg.ty, id: this.tg.id, k: this.locked ? 1 : Math.round(this.p * .6 * 100) / 100 }; };

  // ---------------- threats against me ----------------
  var PRI = [0, 3, 4, 5, 2, 1];   // sort weight: incoming_red > locked > locking > yellow > fizzle
  function Threats() { this.S = []; for (var i = 0; i < 5; i++) this.S.push({ on: false, key: 0, kind: 0, st: 0, d: 0, p: 0, tm: 0, bi: -1, a: 0, fp: 0, seen: false, wt: 0, w: new T.Vector3(), l: new T.Vector3(), t0: 0 }); this.ev = []; this.pri = null; this.inv = new T.Quaternion(); this.any = false; }
  Threats.prototype.reset = function () { this.S.forEach(function (s) { s.on = false; s.a = 0; }); this.pri = null; this.any = false; this.ev.length = 0; };
  function prio(s) { return (s.st === 3 ? 5 : s.st === 2 ? 4 : s.st === 1 ? 3 : s.st === 4 ? 2 : 1) * 10 + s.a; }
  Threats.prototype.update = function (dt, me, th) { var S = this.S, i, j, s, e, n = 0, now = performance.now() / 1000; this.ev.length = 0;
    for (i = 0; i < S.length; i++) S[i].seen = false;
    if (me && me.alive && th && th.length) { this.inv.copy(me.q).invert();
      for (j = 0; j < th.length; j++) { e = th[j]; if (e[0] !== me.id) continue; s = null; for (i = 0; i < S.length; i++) if (S[i].on && S[i].key === e[7]) { s = S[i]; break; }
        if (!s) { for (i = 0; i < S.length; i++) if (!S[i].on) { s = S[i]; break; } if (!s) { s = S[0]; for (i = 1; i < S.length; i++) if (prio(S[i]) < prio(s)) s = S[i]; if (prio(s) >= 35) continue; }
          s.on = true; s.key = e[7]; s.kind = e[1]; s.st = 0; s.a = 0; s.tm = e[1] === 0 ? e[6] / 100 * LK.REF : 0; s.bi = -1; for (i = 0; i < LK.SCH.length; i++) if (s.tm > LK.SCH[i] + (i === 0 ? .12 : .02)) s.bi = i; s.wt = 0; s.t0 = now; }
        s.seen = true; s.kind = e[1]; s.w.set(e[3], e[4], e[5]); s.d = e[8]; s.p = e[6];
        if (e[2] !== s.st) { var o = s.st; s.st = e[2]; if (s.st === 3) { this.ev.push('inc'); s.wt = 0; } else if (s.st === 4 && o !== 4) this.ev.push('cover'); else if (s.st === 5) this.ev.push('fizz'); else if (s.st === 2) this.ev.push('lockd'); else if (s.st === 1 && o === 0) this.ev.push('warn'); }
        if (s.st === 5) s.fp = Math.min(1, s.p / 100);
        else if (s.kind === 0) { var srv = s.p / 100 * LK.REF; s.tm += dt; if (Math.abs(s.tm - srv) > .12 || s.st === 2) s.tm = s.st === 2 ? LK.REF : srv; if (s.tm < 0) s.tm = 0; }
        if (s.st === 3) { s.wt -= dt; if (s.wt <= 0) { this.ev.push('incp'); s.wt = .2 + .3 * Math.min(1, s.d / 300); } }
        else if (s.st === 2) { s.wt -= dt; if (s.wt <= 0) { this.ev.push('lkp'); s.wt = .7; } }
        else if (s.st === 1) { for (i = 0; i < LK.SCH.length; i++) if (i > s.bi && s.tm >= LK.SCH[i]) { s.bi = i; this.ev.push('lb' + i); } if (s.bi >= 0 && s.tm < LK.SCH[s.bi] - .2) { s.bi = -1; for (i = 0; i < LK.SCH.length; i++) if (s.tm >= LK.SCH[i]) s.bi = i; } } } }
    this.pri = null; var pp = -1;
    for (i = 0; i < S.length; i++) { s = S[i]; if (!s.on) continue; if (s.seen) s.a += (1 - s.a) * Math.min(1, dt * 14); else { s.a -= dt * 6; if (s.a <= .01) { s.on = false; s.a = 0; continue; } }
      s.l.copy(s.w).applyQuaternion(this.inv); n++; var q = prio(s); if (s.a > .1 && q > pp) { pp = q; this.pri = s; } }
    this.any = n > 0; return this; };
  // short cockpit-readable direction word for the label
  Threats.prototype.dirWord = function (s) { var x = s.l.x, y = s.l.y, z = s.l.z, ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z); return az >= ax && az >= ay ? (z < 0 ? 'FRONT' : 'REAR') : ax >= ay ? (x < 0 ? 'LEFT' : 'RIGHT') : (y > 0 ? 'ABOVE' : 'BELOW'); };
  root.Orbit = root.Orbit || {}; root.Orbit.LK = LK; root.Orbit.LockTracker = Tracker; root.Orbit.Threats = Threats;
})(window);
