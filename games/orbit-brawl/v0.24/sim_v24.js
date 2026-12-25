/* ORBIT BRAWL v0.24 sim (was sim_v23): maneuver k=3 = 180 flip (tap), longMan k=3 = LIGHTSPEED boost (hold). Everything else is v0.23. */
/* ORBIT BRAWL v0.23 (sim_v23: shield max cap that chips down under sustained shield hits and is restored by shield pickups / friendly base charge pads (shields recharge only up to the cap), defensive base turrets that fire team-coloured bolts at approaching enemies; cap + bolts ride in the snapshot) - was v0.22 (sim_v22: machine-gun heat (fire rate slows as heat builds, overheat lockout), 3-round bomb magazine that reloads, overcook damage; heat / magazine ride in the snapshot) - was sim_v21: modes (Battle FFA / Team Battle / Capture the Flag), 2-4 teams, friendly fire off, spring-anchored floating hex bases with friendly charge pads, CTF flag loop (carry / adrift countdown / friendly speed-up / enemy re-grab), CTF bot AI, buffed machine gun + hit sparks) - based on sim_v20 ( snappy lock cadence for bots, AI lock tracking, per-player threat list (locking / incoming / asteroid-occluded / fizzle) in snapshots) - based on sim_v18: v0.8 hulls/loadouts/energy/long escapes + v0.18: 3-tier destructible asteroids with real mass, shield/hull/weapon pickups, charged weapons (heavy bomb, spreader, saw blade, energy pulse). Based on sim_v17. Shared sim (host only: TV, or the phone that hosts). Ships fly in a sphere arena with asteroids.
   Ship forward is -Z (same as glTF / a Blender pod with its nose on +Y). Units ~ metres; a pod is about 4 m. */
(function (root) {
  'use strict';
  var T = root.THREE, V = function (x, y, z) { return new T.Vector3(x || 0, y || 0, z || 0); };
  /* v0.17 machine-gun aim assist tunables. URL ?assist=0..2 multiplies strength (0 = off). */
  var AS = { CONE: 0.14, MAX: 0.85, POW: 1.5, RANGE: 280, HOME: 1.6 };
  AS.MUL = (function () { try { var v = parseFloat(new URLSearchParams(root.location.search).get('assist')); return isNaN(v) ? 1 : Math.max(0, Math.min(2, v)); } catch (e) { return 1; } })();
  var C = { R: 420, SPEED: 76, STRAFE: 80, LOCK: .16, LOCK_D: 320, HOME: 2.6, BOOSTDRAG: 1.6, TURN: 2.09, SHIELD: 100, HULL: 100, BUL: 150, BLIFE: 1.4, RATE: 0.09, DMG: 12,
    BOMB_MAX: 1.6, WAVE_R: 32, WAVE_DMG: 48, WAVE_T: .55, RESPAWN: 3, ROUND: 180, SHIP_R: 2.6, RK_SAFE: 16, RK_DMG: 2.4, RK_GRAZE: .35, RK_POW: 1.15, REV: 1.5, FILL: 8, MAX: 20 };
  var TCOL = ['#38e8ff', '#ff4d5a', '#ffd24a', '#4cff88'], TNAME = ['Cyan', 'Coral', 'Gold', 'Emerald'];
  var COLS = ['#ff5a6e', '#3aa8ff', '#5fdc7a', '#ffc93f', '#c77dff', '#ff9f43', '#4ef0e0', '#ff7fd0', '#b8ff5a', '#ffffff'];
  var BOTN = ['Vex', 'Nyx', 'Orrin', 'Kestra', 'Juno', 'Rook', 'Talon', 'Pip', 'Zed', 'Mira', 'Quill', 'Sable', 'Dax', 'Lumo', 'Echo', 'Fen', 'Brix', 'Ivo', 'Wren', 'Cass'];
  // v0.8 hangar: hull + front guns + rear engines. Weight lowers handling; guns raise gun/bomb power; engines raise thrust.
  var HULLS = [{ n: 'Fast', spd: 1.22, arm: .72, turn: 1.18, w: 0 }, { n: 'Regular', spd: 1, arm: 1, turn: 1, w: 1 }, { n: 'Heavy', spd: .82, arm: 1.45, turn: .84, w: 2.2 }];
  var GUNS = [{ n: 'Light', dmg: .8, rate: .85, bomb: .85, w: 0 }, { n: 'Medium', dmg: 1, rate: 1, bomb: 1, w: .8 }, { n: 'Powerful', dmg: 1.35, rate: 1.12, bomb: 1.3, w: 1.7 }];
  var ENG = [{ n: 'Light', thr: .9, w: 0 }, { n: 'Medium', thr: 1.06, w: .7 }, { n: 'Powerful', thr: 1.24, w: 1.5 }];
  var LONG = [{ n: 'Boost escape', ic: '\u2604\uFE0F' }, { n: 'Corkscrew under', ic: '\uD83C\uDF00' }, { n: 'Zigzag dive', ic: '\u26A1' }];
  var HEAT = { PER: .04, SLOW: 2.2, DELAY: .3, COOL: .55, OHCOOL: .38, OHEND: .35 }, BMAG = { CAP: 3, REGEN: 4.5 }, OC = { DPS: 16 };
  var EN = { MAX: 100, REGEN: 11, START: 18, DRAIN: 24, MIN: 1.1, MAXT: 4.5, CD: 5, DR: .5 };
  function stats(lo) { lo = lo || {}; var h = HULLS[lo.h == null ? 1 : lo.h] || HULLS[1], g = GUNS[lo.g == null ? 1 : lo.g] || GUNS[1], e = ENG[lo.e == null ? 1 : lo.e] || ENG[1], w = h.w + g.w + e.w;
    var heavy = 1 - w * .055;   // 0.75 .. 1
    return { spd: h.spd * e.thr * (1 - w * .03), arm: h.arm, turn: h.turn * heavy, gun: g.dmg, rate: g.rate, bomb: g.bomb, w: w,
      bars: { speed: Math.min(1, h.spd * e.thr * (1 - w * .03) / 1.5), armor: Math.min(1, h.arm / 1.5), handling: Math.min(1, h.turn * heavy / 1.2), firepower: Math.min(1, g.dmg * g.bomb / 1.8) } }; }
  function randLo() { return { h: (Math.random() * 3) | 0, g: (Math.random() * 3) | 0, e: (Math.random() * 3) | 0, l: (Math.random() * 3) | 0 }; }
  // v0.16 heat-seeker lock: enemy nearest the nose/aim line inside a small cone. k = 1 at dead centre, 0 at the cone edge. Works on sim ships or view state ships ({p,q,alive,id}).
  function lock(me, ships) { if (!me || !me.alive) return null; var f = new T.Vector3(0, 0, -1).applyQuaternion(me.q), best = null, bk = 0;
    ships.forEach(function (o) { if (o === me || o.id === me.id || !o.alive) return; var to = o.p.clone().sub(me.p), d = to.length(); if (d < 8 || d > C.LOCK_D) return; var ang = Math.acos(Math.max(-1, Math.min(1, to.divideScalar(d).dot(f)))); if (ang > C.LOCK) return; var k = 1 - ang / C.LOCK; if (k > bk) { bk = k; best = o; } });
    return best ? { s: best, k: bk } : null; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function randDir() { var v = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); return v.lengthSq() < 1e-4 ? V(0, 0, 1) : v.normalize(); }
  // seeded asteroids so every screen builds the same field from one seed
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function field(seed) { var r = rng(seed || 7), out = [];
    for (var i = 0; i < 69; i++) { var d = V(r() * 2 - 1, (r() * 2 - 1) * .7, r() * 2 - 1); if (d.length() < .05) continue; d.normalize().multiplyScalar(C.R * .85 * (.14 + .86 * Math.pow(r(), 1.7))); d.y *= .75; /* v0.14: +50% rocks, bunched toward the middle */ out.push({ x: d.x, y: d.y, z: d.z, r: 6 + Math.pow(r(), 2.2) * 30, s: (r() * 1e6) | 0 }); }
    return out; }
  function Sim(seed, cfg) {
    this.seed = seed || ((Math.random() * 1e6) | 0); this.rmv = []; this.lastFull = -9; this.pk = []; this.pkQ = []; this.pid = 1; this.t = 0; this.initRocks(); this.ships = []; this.bul = []; this.tb = []; this.tshots = 0; this.tby = []; this.bombs = []; this.fx = []; this.feed = []; this.t = 0; this.time = C.ROUND; this.over = false; this.nid = 1; this.ev = []; this.waves = []; this.initPickups(); this.setupTeams(cfg);
  }
  Sim.prototype.free = function () { for (var k = 0; k < 120; k++) { var p = randDir().multiplyScalar(rnd(60, C.R * .8)), ok = true;
      this.rocks.forEach(function (a) { if (p.distanceTo(V(a.x, a.y, a.z)) < a.r + 14) ok = false; }); if (ok) return p; } return V(0, 0, 0); };
  Sim.prototype.add = function (o) {
    var used = this.ships.map(function (s) { return s.col; }), col = COLS.filter(function (c) { return used.indexOf(c) < 0; })[0] || COLS[this.ships.length % COLS.length], team = this.nt ? this.pickTeam() : -1; if (team >= 0) col = TCOL[team];
    var s = { team: team, flag: -1, id: this.nid++, key: o.key || null, name: o.name || 'Pilot', bot: !!o.bot, col: col, p: V(), v: V(), q: new T.Quaternion(), inp: { tx: 0, tz: 0, p: 0, y: 0, r: 0, fire: false },
      sh: C.SHIELD, hull: C.HULL, alive: true, dead: 0, cd: 0, hitT: 9, k: 0, d: 0, charge: 0, last: null, en: EN.MAX, lman: null, lmanCD: 0, heat: 0, heatT: 0, oh: false, bmag: BMAG.CAP, cap: 100 };
    this.setLo(s, o.lo || (o.bot ? randLo() : null));
    this.spawn(s); this.ships.push(s); return s;
  };
  Sim.prototype.setLo = function (s, lo) { lo = lo || { h: 1, g: 1, e: 1, l: 0 }; s.lo = { h: lo.h | 0, g: lo.g | 0, e: lo.e | 0, l: lo.l | 0 }; s.st = stats(s.lo); s.mass = RK.SHIPM + s.st.w * 2.5; };
  Sim.prototype.remove = function (s) { this.dropFlagOf(s); this.ships = this.ships.filter(function (x) { return x !== s; }); };
  Sim.prototype.spawn = function (s) { s.heat = 0; s.heatT = 0; s.oh = false; s.bmag = BMAG.CAP; s.cap = 100; s.p.copy(this.spawnPos(s)); s.flag = -1; s.rech = false; s.v.set(0, 0, 0); var m = new T.Matrix4().lookAt(s.p, V(0, 0, 0), V(0, 1, 0)); s.q.setFromRotationMatrix(m); s.sec = [100, 100, 100, 100, 100, 100]; s.sh = C.SHIELD; s.hull = C.HULL; s.alive = true; s.hitT = 9; s.spawnT = this.t; s.en = EN.MAX; s.lman = null; s.wp = null; s.v.copy(this.fwd(s)).multiplyScalar(85); if (this.fx) this.fx.push({ k: 'launch', x: s.p.x, y: s.p.y, z: s.p.z, r: 9, t: 0, life: .9, col: s.col }); };
  // keep 'fill' ships in play: bots join/leave as people come and go
  Sim.prototype.fill = function (n) { n = n == null ? this.want : n; var hum = this.ships.filter(function (s) { return !s.bot; }).length, bots = this.ships.filter(function (s) { return s.bot; }), want = Math.max(0, Math.min(C.MAX, n) - hum);
    while (bots.length > want) { var db = this.dropBot(bots); bots.splice(bots.indexOf(db), 1); this.remove(db); }
    while (bots.length < want) { var nm = BOTN.filter(function (n) { return !this.ships.some(function (s) { return s.name === n; }); }, this)[0] || 'Bot'; bots.push(this.add({ name: nm, bot: true })); } };
  Sim.prototype.fwd = function (s) { return V(0, 0, -1).applyQuaternion(s.q); };
  Sim.prototype.section = function (s, from) { if (!from) return (Math.random() * 6) | 0; var d = from.clone().sub(s.p).applyQuaternion(s.q.clone().invert()), ax = Math.abs(d.x), ay = Math.abs(d.y), az = Math.abs(d.z);
    return az >= ax && az >= ay ? (d.z < 0 ? 0 : 1) : ax >= ay ? (d.x < 0 ? 2 : 3) : (d.y > 0 ? 4 : 5); };
  // v0.23 shield cap: every shield-absorbed hit chips SCAP.K x its shield damage (max 40 per hit) off the ship's max shield (never below SCAP.MIN); a shield pickup restores SCAP.PK, a friendly base pad SCAP.DOCK per second
  var SCAP = { K: .05, MIN: 30, PK: 50, DOCK: 40 };
  Sim.prototype.damage = function (s, n, by, kind, from) {
    if (!s.alive || this.t - s.spawnT < 1.5 || this.t < (s.ifr || 0)) return; if (this.nt && by && by !== s && by.team === s.team) return; n = n / ((s.st && s.st.arm) || 1) * (s.lman ? EN.DR : 1); var k = this.section(s, from), sec = s.sec, shield = sec[k] > 0; sec[k] -= n * 2.2; if (sec[k] < 0) { s.hull += sec[k] / 2.2; sec[k] = 0; }
    if (shield) { s.cap = Math.max(SCAP.MIN, (s.cap == null ? 100 : s.cap) - Math.min(n * 2.2, 40) * SCAP.K); for (var ci = 0; ci < 6; ci++) if (sec[ci] > s.cap) sec[ci] = s.cap; }
    s.sh = (sec[0] + sec[1] + sec[2] + sec[3] + sec[4] + sec[5]) / 6; s.hitT = 0; s.hitSec = k; if (by && by !== s) { s.lastBy = by; s.lastByT = this.t; }
    this.ev.push({ e: 'hit', id: s.id, sh: shield ? 1 : 0, by: by ? by.id : 0, sec: k, cap: Math.round(s.cap) });
    if (s.hull <= 0) { s.alive = false; s.dead = s.bot ? C.RESPAWN : 12.8; s.killer = by && by !== s ? by.id : 0; s.man = null; s.lman = null; s.d++; if (by && by !== s) { by.k++; if (this.mode === 'tdm' && by.team >= 0) this.sc[by.team]++; }
      this.fx.push({ k: 'boom', x: s.p.x, y: s.p.y, z: s.p.z, r: 10, t: 0, life: 1.2, col: s.col });
      this.waves.push({ p: s.p.clone(), src: s, by: by && by !== s ? by : s, t: 0, hit: {} }); this.fx.push({ k: 'wave', x: s.p.x, y: s.p.y, z: s.p.z, r: C.WAVE_R, t: 0, life: C.WAVE_T * 1.4, col: '#9fdcff' });   // v0.14 shockwave
      this.ev.push({ e: 'kill', id: s.id, by: by ? by.id : 0, kind: kind });
      this.feed.unshift({ a: by && by !== s ? by.name : '', ac: by ? by.col : '#fff', b: s.name, bc: s.col, kind: kind, t: this.t }); this.feed.length = Math.min(this.feed.length, 5); }
  };
  // evasive maneuvers: 0 corkscrew barrel roll, 1 split-S reversal, 2 snap juke sideslip. Brief, aggressive, short cooldown, small i-frame window.
  var MAN = [{ dur: .9, ifr: .45, cd: 2.6 }, { dur: 1.05, ifr: .4, cd: 3.2 }, { dur: .35, ifr: .3, cd: 1.8 }, { dur: .42, ifr: .35, cd: 1.4 }];   /* v0.24: [3] = quick 180 flip (default tap) */
  // v0.22: machine-gun heat. Every shot adds HEAT.PER; after HEAT.DELAY of not firing it cools. The gap between shots grows with heat^2 (fast and punchy when cold),
  // at full heat the gun locks out (overheated) until heat falls under HEAT.OHEND. Also reloads the 3-round bomb magazine (bots ignore it).
  Sim.prototype.heatStep = function (s, dt) { if (s.heat == null) { s.heat = 0; s.bmag = BMAG.CAP; }
    if (s.heatT > 0) s.heatT -= dt; else if (s.heat > 0) { s.heat = Math.max(0, s.heat - (s.oh ? HEAT.OHCOOL : HEAT.COOL) * dt); } if (s.oh && s.heat <= HEAT.OHEND) { s.oh = false; this.ev.push({ e: 'ohend', id: s.id }); }
    if (s.bmag < BMAG.CAP) s.bmag = Math.min(BMAG.CAP, s.bmag + dt / BMAG.REGEN); };
  // v0.22: overcooked bomb charge (held past the grace window) burns hull, never lethal
  Sim.prototype.overcook = function (s, d) { if (!s || !s.alive) return; d = Math.max(0, Math.min(.5, +d || 0)); s.hull = Math.max(1, s.hull - OC.DPS * d); s.hitT = 0; };
  Sim.prototype.maneuver = function (s, k, side) { k = Math.max(0, Math.min(3, k | 0)); if (!s.alive || s.man || this.t < (s.manCD || 0)) return false; var M = MAN[k];
    s.man = { k: k, t: 0, dur: M.dur, side: side || (s.inp.y > .1 ? -1 : s.inp.y < -.1 ? 1 : (Math.random() < .5 ? -1 : 1)) }; s.ifr = this.t + M.ifr; s.manCD = this.t + M.cd; this.ev.push({ e: 'man', id: s.id, k: k }); return true; };
  Sim.prototype.manStep = function (s, dt) { var m = s.man, u0 = m.t / m.dur; m.t += dt; var u1 = Math.min(1, m.t / m.dur), du = u1 - u0, f = this.fwd(s), q = new T.Quaternion();
    if (m.k === 0) { q.setFromAxisAngle(V(0, 0, 1), -m.side * Math.PI * 2 * du); s.q.multiply(q).normalize(); var r = V(Math.cos(u1 * 6.28), Math.sin(u1 * 6.28), 0).applyQuaternion(s.q);
      s.v.copy(f.multiplyScalar(C.SPEED * 1.15)).addScaledVector(r, 22); }
    else if (m.k === 1) { if (u1 <= .35) q.setFromAxisAngle(V(0, 0, 1), Math.PI * du / .35); else q.setFromAxisAngle(V(1, 0, 0), Math.PI * (u1 - Math.max(.35, u0)) / .65); s.q.multiply(q).normalize();
      s.v.multiplyScalar(Math.exp(-2.5 * dt)).addScaledVector(this.fwd(s), 60 * dt); }
    else if (m.k === 3) { var e0 = u0 * u0 * (3 - 2 * u0), e1 = u1 * u1 * (3 - 2 * u1); q.setFromAxisAngle(V(0, 1, 0), m.side * Math.PI * (e1 - e0)); s.q.multiply(q).normalize(); s.v.multiplyScalar(Math.exp(-3.2 * dt)); }   /* v0.24 flip: a smoothstep half-turn about the ship's own up axis, momentum bleeds off so the new heading takes over */
    else { var sd = V(m.side, 0, 0).applyQuaternion(s.q); q.setFromAxisAngle(V(0, 0, 1), -m.side * Math.sin(u1 * Math.PI) * .5 - (-m.side * Math.sin(u0 * Math.PI) * .5)); s.q.multiply(q).normalize(); s.v.copy(this.fwd(s).multiplyScalar(C.SPEED)).addScaledVector(sd, 55 * Math.sin(u1 * Math.PI) + 10); }
    s.p.addScaledVector(s.v, dt); if (s.p.length() > C.R + 60) s.p.multiplyScalar((C.R + 60) / s.p.length()); s.cd -= dt;
    if (m.t >= m.dur) s.man = null; return true; };
  // v0.8 long escapes (press and hold): 0 boost escape that curves away from the edge, 1 corkscrew looping under, 2 zigzag dive.
  // Start costs energy, holding drains it; ends on release (after a short minimum), empty energy or max time; then a cooldown.
  Sim.prototype.longMan = function (s, k, on) { if (!on) { if (s.lman) s.lman.rel = true; return true; }
    k = Math.max(0, Math.min(3, k == null ? s.lo.l : k | 0)); if (!s.alive || s.lman || this.t < (s.lmanCD || 0) || s.en < EN.START + 8) return false;
    s.man = null; s.en -= EN.START; s.lman = { k: k, t: 0, rel: false, side: Math.random() < .5 ? -1 : 1 }; this.ev.push({ e: 'lman', id: s.id, k: k }); return true; };
  function toward(s, dir, rate, dt) { var m = new T.Matrix4().lookAt(V(), dir, Math.abs(dir.y) > .95 ? V(1, 0, 0) : V(0, 1, 0)), q = new T.Quaternion().setFromRotationMatrix(m); s.q.slerp(q, 1 - Math.exp(-rate * dt)).normalize(); }
  Sim.prototype.lmanStep = function (s, dt) { var m = s.lman; m.t += dt; s.en = Math.max(0, s.en - EN.DRAIN * dt);
    var f = this.fwd(s), L = s.p.length(), sp = C.SPEED * (s.st ? s.st.spd : 1), q = new T.Quaternion(), inward = s.p.clone().multiplyScalar(-1 / (L || 1));
    if (m.k === 0) {   // big power-draw boost: long arcing run, bends away from the arena edge instead of hitting it
      var tang = f.clone().addScaledVector(inward, -f.dot(inward)).normalize(), want = f.clone().applyAxisAngle(V(0, 1, 0).applyQuaternion(s.q), m.side * .55 * dt * 2);
      if (L > C.R * .55) want.addScaledVector(inward, (L - C.R * .55) / (C.R * .3)).addScaledVector(tang, .6);
      toward(s, want.normalize(), 3, dt); var ramp = Math.min(1, m.t / .5); s.v.lerp(this.fwd(s).multiplyScalar(sp * (1 + 1.5 * ramp)), 1 - Math.exp(-4 * dt));
      if (Math.random() < dt * 20) this.fx.push({ k: 'spark', x: s.p.x, y: s.p.y, z: s.p.z, r: 2, t: 0, life: .3, col: s.col }); }
    else if (m.k === 1) {   // corkscrew: nose loops down and under while rolling, drifting along
      q.setFromAxisAngle(V(1, 0, 0), -Math.PI * 2 / 1.4 * dt); s.q.multiply(q); q.setFromAxisAngle(V(0, 0, 1), m.side * Math.PI * 2 / 2.1 * dt); s.q.multiply(q).normalize();
      if (L > C.R * .7) toward(s, inward, 1.2, dt);
      s.v.copy(this.fwd(s).multiplyScalar(sp * 1.2)).addScaledVector(V(0, -1, 0).applyQuaternion(s.q), 14).addScaledVector(L > C.R * .7 ? inward : f, 18); }
    else if (m.k === 3) {   // v0.24 LIGHTSPEED: very fast straight run (about 3.4x normal top speed), light steering, bends gently away from the arena edge
      var I3 = s.inp || {}, st3 = s.st || { turn: 1 }, e3 = new T.Euler((I3.p || 0) * C.TURN * st3.turn * .8 * .5 * dt, (I3.y || 0) * C.TURN * st3.turn * .5 * dt, ((I3.r || 0) * 2.2 - (I3.y || 0) * .35) * st3.turn * .5 * dt, 'XYZ'); s.q.multiply(q.setFromEuler(e3)).normalize();
      if (L > C.R * .8) toward(s, this.fwd(s).addScaledVector(inward, (L - C.R * .8) / (C.R * .2) * 1.2).normalize(), 2, dt);
      var ramp3 = Math.min(1, m.t / .22); s.v.lerp(this.fwd(s).multiplyScalar(sp * 3.4 * ramp3 + sp * (1 - ramp3)), 1 - Math.exp(-7 * dt)); }
    else {   // zigzag dive: nose down ~35 deg, sharp side cuts every 0.45 s
      var seg = Math.floor(m.t / .45), sd = seg % 2 ? 1 : -1; if (m.seg !== seg) { m.seg = seg; m.side = sd; }
      var down = V(0, -1, 0).applyQuaternion(s.q), dive = f.clone().multiplyScalar(.82).addScaledVector(down, .57); if (L > C.R * .65) dive.addScaledVector(inward, 1.4);
      toward(s, dive.normalize(), 2, dt); q.setFromAxisAngle(V(0, 0, 1), (-sd * .9 - (m.roll || 0)) * Math.min(1, dt * 10)); m.roll = (m.roll || 0) + (-sd * .9 - (m.roll || 0)) * Math.min(1, dt * 10); s.q.multiply(q).normalize();
      s.v.copy(this.fwd(s).multiplyScalar(sp * 1.45)).addScaledVector(V(sd, 0, 0).applyQuaternion(s.q), 48); }
    s.p.addScaledVector(s.v, dt); if (s.p.length() > C.R + 60) s.p.multiplyScalar((C.R + 60) / s.p.length()); s.cd -= dt;
    if ((m.rel && m.t >= EN.MIN) || s.en <= 0 || m.t >= EN.MAXT) { s.lman = null; s.lmanCD = this.t + EN.CD; s.v.multiplyScalar(.8); } return true; };
  
  Sim.prototype.bot = function (s, dt) {
    this.botLock(s, dt);
    var me = this, best = null, bd = 1e9, f = this.fwd(s);
    this.ships.forEach(function (o) { if (o === s || !o.alive || me.ally(o, s)) return; var d = o.p.distanceTo(s.p) * (o.bot ? 1 : .8); if (d < bd) { bd = d; best = o; } });
    if (!s.bt || this.t > s.btT) { s.btT = this.t + rnd(5, 9); s.bt = best; s.skill = s.skill || rnd(.55, .9); s.wob = randDir(); }
    var tg = s.bt && s.bt.alive ? s.bt : best, aim = V();
    // v0.14 fight back: whoever just shot us, or a ship sitting on our tail, becomes the target (turn and engage instead of only fleeing)
    if (s.lastBy && s.lastBy.alive && this.t - s.lastByT < 6) tg = s.lastBy;
    var chaser = null; this.ships.forEach(function (o) { if (o === s || !o.alive || me.ally(o, s)) return; var to = s.p.clone().sub(o.p), dd = to.length(); if (dd < 170 && to.divideScalar(dd).dot(me.fwd(o)) > .9 && to.dot(f) > .3) chaser = o; });
    if (chaser) { tg = chaser; s.bt = chaser; s.btT = this.t + rnd(4, 7); if (!s.man && this.t > (s.revT || 0) && Math.random() < dt * .9) { s.revT = this.t + rnd(3, 5); this.maneuver(s, 1); } } if (!tg) { aim.copy(s.p).negate(); }
    else { var d = tg.p.distanceTo(s.p); aim.copy(tg.p).addScaledVector(tg.v, d / C.BUL * s.skill).sub(s.p).addScaledVector(s.wob, d * .12 * (1 - s.skill)); }
    if (!chaser) { var gp = this.botPick(s), d0 = tg ? tg.p.distanceTo(s.p) : 999; if (gp && d0 > 80) aim.copy(gp.p).sub(s.p); }
    s.obj = 0; if (this.nt) this.teamAim(s, aim, tg);   // v0.21: recharge at the home base / play the flag
    // dodge rocks + bounds
    // v0.17 sweeping flight: long curved arcs (bend aim around a slowly changing axis) when not lined up for a close shot
    if (!s.swT || this.t > s.swT) { s.swT = this.t + rnd(4, 8); s.sw = randDir(); }
    var aL = aim.length(), dT = tg ? tg.p.distanceTo(s.p) : 999; if (aL > 1 && !chaser && !s.obj) { var sweep = Math.min(1, Math.max(0, (dT - 140) / 120)); aim.addScaledVector(aim.clone().cross(s.sw).normalize(), aL * .45 * sweep); }
    // rocks: steer around them tangentially (curve past) instead of bouncing straight away
    var fv = s.v.lengthSq() > 1 ? s.v.clone().normalize() : f; this.rocks.forEach(function (a) { var ap = V(a.x, a.y, a.z), d = ap.distanceTo(s.p) - a.r; if (d < 60) { var away = s.p.clone().sub(ap).normalize(), tan = away.clone().addScaledVector(fv, -away.dot(fv)); if (tan.lengthSq() < 1e-4) tan = away; aim.addScaledVector(tan.normalize(), (60 - d) * 4).addScaledVector(away, (60 - d) * 2.5); } });
    if (s.p.length() > C.R * .85) aim.addScaledVector(s.p, -2);
    var loc = aim.clone().normalize().applyQuaternion(s.q.clone().invert());   // in ship frame
    var ang = Math.acos(Math.max(-1, Math.min(1, -loc.z)));
    s.inp.y = Math.max(-1, Math.min(1, -loc.x * 3)); s.inp.p = Math.max(-1, Math.min(1, loc.y * 3)); s.inp.r = 0;
    var dist = tg ? tg.p.distanceTo(s.p) : 999;
    s.inp.tz = s.obj ? (ang > 1.3 ? .45 : s.objD < 18 ? .35 : 1) : dist < 35 ? -.4 : ang > 1.2 ? .5 : 1; s.inp.tx = (chaser ? (Math.sin(this.t * 1.9 + s.id) > 0 ? 1 : -1) : Math.sin(this.t * .7 + s.id) * .5) * .5;   /* v0.17 strafe doubled: bots keep v0.16 jink strength */   /* v0.16 bots jink sideways when chased */
    s.inp.fire = s.obj ? (!!s.objF && Math.random() < s.skill + .15) : !!tg && ang < .12 && dist < 230 && Math.random() < s.skill + .15;
    if (s.hitT < .1 && Math.random() < .14) this.maneuver(s, Math.random() < .5 ? 1 : (Math.random() * 3) | 0);
    if (!s.lman && s.hitT < .2 && s.hull < 40 && Math.random() < .12 && this.longMan(s, s.lo.l, true)) s.lmanRel = this.t + rnd(1.2, 2.6);
    if (s.lman && this.t > (s.lmanRel || 0)) this.longMan(s, 0, false);
    if (tg && dist > 45 && dist < 130 && ang < .15 && Math.random() < dt * .12) this.bomb(s, rnd(.2, .9));
    if (s.lkO && s.lkP >= 1 && this.t > (s.bbT || 0) && s.lkO.alive) { var ld = s.lkO.p.distanceTo(s.p); if (ld > 45 && ld < 260 && Math.random() < dt * .5) { s.bbT = this.t + rnd(4, 6.5); this.bomb(s, rnd(.2, .8)); } }   // v0.20: a bot with a solid lock fires its homer
  };
  Sim.prototype.step = function (dt) {
    var me = this; this.t += dt; if (!this.over) { this.time -= dt; if (this.time <= 0) { this.time = 0; this.over = true; this.decide(); this.ev.push({ e: 'over' }); } }
    var qd = new T.Quaternion(), e = new T.Euler();
    this.ships.forEach(function (s) {
      if (!s.alive) { s.dead -= dt; if (s.dead <= 0 && !me.over) me.spawn(s); return; }
      if (s.bot) me.bot(s, dt);
      var I = s.inp, st = s.st; s.hitT += dt; me.heatStep(s, dt); if (!s.lman) s.en = Math.min(EN.MAX, s.en + EN.REGEN * dt); if (s.lman && me.lmanStep(s, dt)) return; if (s.man && me.manStep(s, dt)) return;
      if (s.hitT > (s.bot ? 4 : 3) && s.sh < s.cap - .05) { var rg = (s.bot ? 15 : 22) * dt; for (var si = 0; si < 6; si++) s.sec[si] = Math.min(s.cap, s.sec[si] + rg); s.sh = (s.sec[0] + s.sec[1] + s.sec[2] + s.sec[3] + s.sec[4] + s.sec[5]) / 6; }
      var dk = .6 + .4 * Math.max(0, Math.min(1, s.hull / C.HULL)); s.dk = dk;   // v0.11 damage degradation: speed + turn fall to 60% near zero hull
      e.set(I.p * C.TURN * st.turn * dk * .8 * dt, I.y * C.TURN * st.turn * dt, (I.r * 2.2 - I.y * .35) * st.turn * dk * dt, 'XYZ'); qd.setFromEuler(e); s.q.multiply(qd).normalize();
      var want = V(I.tx * C.STRAFE, 0, -(I.tz >= 0 ? I.tz * C.SPEED * st.spd * dk + 8 : I.tz * C.SPEED * st.spd * dk * C.REV)).applyQuaternion(s.q);
      s.v.lerp(want, 1 - Math.exp(-C.BOOSTDRAG * dt)); s.p.addScaledVector(s.v, dt);
      // bounds: soft push back
      var L = s.p.length(); if (L > C.R) { s.v.addScaledVector(s.p, -(L - C.R) * .08 * dt * 10 / L); if (L > C.R + 60) s.p.multiplyScalar((C.R + 60) / L); }
      me.rocks.forEach(function (a) { me.shipRock(s, a); });
      s.cd -= dt; if (I.fire && s.cd <= 0 && !s.oh) { var hk = s.heat || 0; s.cd = C.RATE * st.rate * (1 + HEAT.SLOW * hk * hk); s.heat = Math.min(1, hk + HEAT.PER); s.heatT = HEAT.DELAY; if (s.heat >= 1) { s.oh = true; me.ev.push({ e: 'oh', id: s.id }); } var f = me.fwd(s), side = (s.gs = -(s.gs || 1)) * 1.1, r = V(1, 0, 0).applyQuaternion(s.q);
        // v0.17 aim assist: strength scales with how centred the reticle is on a target (0 outside AS.CONE)
        var best = null, bk = 0; if (AS.MUL > 0) me.ships.forEach(function (o) { if (o === s || !o.alive || me.ally(o, s)) return; var to = o.p.clone().sub(s.p), d = to.length(); if (d > AS.RANGE || d < 1) return; var ang = Math.acos(Math.max(-1, Math.min(1, to.divideScalar(d).dot(f)))); if (ang > AS.CONE) return; var k = Math.pow(1 - ang / AS.CONE, AS.POW); if (k > bk) { bk = k; best = o; } });
        var dir = f.clone(), ak = Math.min(1, bk * AS.MAX * AS.MUL); if (best) { var d2 = best.p.distanceTo(s.p), lead = best.p.clone().addScaledVector(best.v, d2 / C.BUL).sub(s.p).normalize(); dir.lerp(lead, ak).normalize(); }
        var p0 = s.p.clone().addScaledVector(r, side).addScaledVector(f, 3);
        me.bul.push({ o: s, dm: st.gun, p: p0, v: dir.multiplyScalar(C.BUL).add(s.v), t: 0, tg: best, ak: ak }); me.ev.push({ e: 'fire', id: s.id }); }
    });
    this.teamStep(dt);
    // bullets (swept test against ships + rocks)
    var seg = V(), tmp = V();
    this.bul = this.bul.filter(function (b) { b.t += dt; if (b.t > C.BLIFE) return false;
      if (b.tg && b.tg.alive && b.ak > 0) { var sp = b.v.length(), want = b.tg.p.clone().sub(b.p), wl = want.length(); if (wl > 2 && want.dot(b.v) > 0) { var nv = b.v.clone().divideScalar(sp).lerp(want.divideScalar(wl), Math.min(1, AS.HOME * b.ak * dt)).normalize(); b.v.copy(nv.multiplyScalar(sp)); } } seg.copy(b.v).multiplyScalar(dt); var len = seg.length(); seg.divideScalar(len);
      for (var i = 0; i < me.ships.length; i++) { var s = me.ships[i]; if (s === b.o || !s.alive || me.ally(s, b.o)) continue; tmp.copy(s.p).sub(b.p); var u = Math.max(0, Math.min(len, tmp.dot(seg))); if (tmp.addScaledVector(seg, -u).lengthSq() < 12.5) { me.damage(s, C.DMG * (b.dm || 1), b.o, 'gun', b.p.clone().addScaledVector(b.v, -.02)); me.fx.push({ k: 'spark', x: s.p.x, y: s.p.y, z: s.p.z, r: 3, t: 0, life: .25, col: s.sh > 0 ? '#7fd8ff' : '#ffb347' }); me.mgSpark(b.p, s, s.sh > 0 ? '#8fe3ff' : '#ffb347', 2.5); s.v.addScaledVector(seg, .9); return false; } }
      b.p.addScaledVector(seg, len);
      for (var j = 0; j < me.rocks.length; j++) { var a = me.rocks[j], dx = b.p.x - a.x, dy = b.p.y - a.y, dz = b.p.z - a.z; if (a.alive && dx * dx + dy * dy + dz * dz < a.r * a.r) { me.mgSpark(b.p, a, '#ffd9a0', 0); me.rockHit(a, 2.6 * (b.dm || 1), b.p, 7 * (b.dm || 1), b.o); return false; } }
      return true; });
    this.bombs = this.bombs.filter(function (b) { return me.bombStep(b, dt); }); this.rocksStep(dt); this.pickStep(dt);
    // v0.14 explosion shockwave: expanding shell, hits each ship once as it passes, damage falls off with distance
    this.waves = this.waves.filter(function (w) { w.t += dt; var rr = C.WAVE_R * Math.min(1, w.t / C.WAVE_T);
      me.ships.forEach(function (s) { if (s === w.src || !s.alive || w.hit[s.id]) return; var d = s.p.distanceTo(w.p); if (d > rr) return; w.hit[s.id] = 1;
        var k = 1 - d / C.WAVE_R; me.damage(s, C.WAVE_DMG * (.25 + .75 * k), w.by, 'blast', w.p); s.v.addScaledVector(s.p.clone().sub(w.p).normalize(), 35 * k); });
      return w.t < C.WAVE_T; });
    this.fx = this.fx.filter(function (f) { f.t += dt; return f.t < f.life; });
    this.threatStep(dt);
  };
    // ======== v0.18: pooled destructible asteroids (3 tiers, real mass), pickups, weapon kinds (heavy / spreader / saw blade / energy pulse) ========
  function Rock() {}
  Object.defineProperties(Rock.prototype, { x: { get: function () { return this.p.x; } }, y: { get: function () { return this.p.y; } }, z: { get: function () { return this.p.z; } } });
  // RK: rock pool + physics. MAX = hard cap on live rocks (pool size); mass = r^3 * DENS; ships ~22 + weight. REST = bounce restitution, DAMP = space drag on drifting chunks.
  var RK = { MAX: 150, DENS: .03, SHIPM: 22, REST: .55, DAMP: .12, VMAX: 95, K2: .58, K1: .55, MIN2: 3, MIN1: 1.7, LIFE1: 45, RESP: 6, KEEP3: 34 };
  var WP = [{ n: 'Heavy Bomb', ic: '\uD83D\uDCA3', col: '#ffd27a', ammo: 0 }, { n: 'Spreader', ic: '\u2734\uFE0F', col: '#6dff7a', ammo: 3 }, { n: 'Saw Blade', ic: '\u2699\uFE0F', col: '#d36bff', ammo: 3 }, { n: 'Energy Pulse', ic: '\u26A1', col: '#8ff6ff', ammo: 2 }];
  var PK = [{ n: 'Shield', col: '#35b6ff', ic: 'S' }, { n: 'Hull', col: '#ff7a3a', ic: 'H' }, { n: 'Spreader', col: '#6dff7a', ic: '\u2734' }, { n: 'Saw Blade', col: '#d36bff', ic: '\u2699' }, { n: 'Energy Pulse', col: '#8ff6ff', ic: '\u26A1' }];
  var PKC = { SHIELD: 60, HULL: 45, R: 6.5, RESP: 14, RESPW: 18 };
  function capV(v) { var l = v.length(); if (l > RK.VMAX) v.multiplyScalar(RK.VMAX / l); }
  function mkRock(sim, o) { var a = new Rock(), r = o.r, tier = o.tier || 3;
    a.id = sim.rid++; a.p = V(o.x, o.y, o.z); a.v = V(o.vx, o.vy, o.vz); a.r = r; a.s = o.s | 0; a.tier = tier; a.m = r * r * r * RK.DENS;
    a.hp = a.hpMax = tier === 3 ? 30 + r * 2 : tier === 2 ? 20 + r * 1.6 : 12 + r * 2; a.alive = true; a.dirty = .6; a.awake = a.v.lengthSq() > 0; a.born = sim.t || 0; a.fxT = 0; return a; }
  Sim.prototype.initRocks = function () { var me = this; this.rid = 1; this.rocks = field(this.seed).map(function (a) { return mkRock(me, { x: a.x, y: a.y, z: a.z, r: a.r, s: a.s, tier: 3, vx: 0, vy: 0, vz: 0 }); }); this.dead = 0; this.respT = 0; };
  Sim.prototype.liveRocks = function () { var n = 0; for (var i = 0; i < this.rocks.length; i++) if (this.rocks[i].alive) n++; return n; };
  // damage a rock; J = impulse (mass * velocity) pushed away from 'from'. At 0 hp it fractures: tier 3 -> 2-3 tier 2, tier 2 -> 2-3 tier 1, tier 1 -> dust poof.
  Sim.prototype.rockHit = function (a, dmg, from, J, by) { if (!a.alive) return;
    if (J && from) { var d = a.p.clone().sub(from); if (d.lengthSq() < 1e-6) d = randDir(); d.normalize(); a.v.addScaledVector(d, J / a.m); capV(a.v); a.awake = true; }
    a.dirty = .6; a.hp -= dmg; if (a.hp <= 0) this.fracture(a, from, by); else if (dmg >= 2 && this.t > a.fxT) { a.fxT = this.t + .12; this.fx.push({ k: 'spark', x: a.p.x, y: a.p.y, z: a.p.z, r: Math.min(2.2, .6 + a.r * .08), t: 0, life: .22, col: '#ffcf8a' }); } };
  Sim.prototype.fracture = function (a, from, by) { if (!a.alive) return; a.alive = false; this.dead++; this.rmv.push({ id: a.id, t: this.t });
    var tier = a.tier, nr = tier === 3 ? a.r * RK.K2 : a.r * RK.K1, room = RK.MAX - this.liveRocks(), n = tier === 1 ? 0 : Math.min(2 + (Math.random() < .5 ? 1 : 0), room); if (nr < (tier === 3 ? RK.MIN2 : RK.MIN1)) n = 0;
    this.ev.push({ e: n ? 'crack' : 'poof', x: a.p.x, y: a.p.y, z: a.p.z, tier: tier, r: a.r, by: by ? by.id : 0 });
    if (!n) { this.fx.push({ k: 'dust', x: a.p.x, y: a.p.y, z: a.p.z, r: Math.max(4, a.r * 3.2), t: 0, life: .7, col: '#cdb89c' }); return; }
    this.fx.push({ k: 'dust', x: a.p.x, y: a.p.y, z: a.p.z, r: Math.max(6, a.r * 1.8), t: 0, life: .6, col: '#cdb89c' });
    var dir0 = from ? a.p.clone().sub(from).normalize() : randDir(); if (dir0.lengthSq() < .1) dir0 = randDir();
    for (var i = 0; i < n; i++) { var d = randDir().addScaledVector(dir0, .9).normalize(), sp = rnd(9, 22) * (tier === 3 ? 1 : 1.25);
      var c = mkRock(this, { x: a.p.x + d.x * a.r * .65, y: a.p.y + d.y * a.r * .65, z: a.p.z + d.z * a.r * .65, r: nr * rnd(.9, 1.1), s: (Math.random() * 1e6) | 0, tier: tier - 1, vx: a.v.x + d.x * sp, vy: a.v.y + d.y * sp, vz: a.v.z + d.z * sp }); c.dirty = 1; c.awake = true; this.rocks.push(c); } };
  Sim.prototype.rocksStep = function (dt) { var R = this.rocks, n = R.length, i, j, a, b, rr = C.R * .97, me = this;
    for (i = 0; i < n; i++) { a = R[i]; if (!a.alive) continue;
      if (a.v.lengthSq() > .09) { a.v.multiplyScalar(Math.exp(-RK.DAMP * dt)); a.p.addScaledVector(a.v, dt); a.awake = true; } else if (a.awake) { a.v.set(0, 0, 0); a.awake = false; a.dirty = .4; }
      var L = a.p.length(); if (L + a.r > rr) { var nn = a.p.clone().divideScalar(L || 1), vn = a.v.dot(nn); a.p.addScaledVector(nn, -(L + a.r - rr)); if (vn > 0) { a.v.addScaledVector(nn, -vn * 1.5); a.awake = true; } a.dirty = .6; }
      if (a.dirty > 0) a.dirty -= dt; if (a.tier === 1 && this.t - a.born > RK.LIFE1) this.fracture(a, null, null); }
    for (i = 0; i < n; i++) { a = R[i]; if (!a.alive) continue;
      for (j = i + 1; j < n; j++) { b = R[j]; if (!b.alive || !(a.awake || b.awake)) continue;
        var dx = b.p.x - a.p.x, dy = b.p.y - a.p.y, dz = b.p.z - a.p.z, rs = a.r + b.r, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= rs * rs) continue;
        var d = Math.sqrt(d2) || .01, nx = dx / d, ny = dy / d, nz = dz / d, ia = 1 / a.m, ib = 1 / b.m, tot = ia + ib, pen = rs - d;
        a.p.x -= nx * pen * ia / tot; a.p.y -= ny * pen * ia / tot; a.p.z -= nz * pen * ia / tot; b.p.x += nx * pen * ib / tot; b.p.y += ny * pen * ib / tot; b.p.z += nz * pen * ib / tot;
        var rv = (b.v.x - a.v.x) * nx + (b.v.y - a.v.y) * ny + (b.v.z - a.v.z) * nz;
        if (rv < 0) { var J = -(1 + RK.REST) * rv / tot; a.v.x -= nx * J * ia; a.v.y -= ny * J * ia; a.v.z -= nz * J * ia; b.v.x += nx * J * ib; b.v.y += ny * J * ib; b.v.z += nz * J * ib; capV(a.v); capV(b.v); a.awake = b.awake = true; a.dirty = b.dirty = .6;
          var rel = -rv; if (rel > 28) { var lt = a.m < b.m ? a : b, hv = lt === a ? b : a; this.rockHit(lt, (rel - 28) * .9 * hv.m / (lt.m + hv.m), null, 0, null); } } } }
    if (this.dead > 0) { this.rocks = this.rocks.filter(function (x) { return x.alive; }); this.dead = 0; }
    this.rmv = this.rmv.filter(function (r) { return me.t - r.t < 1.5; });
    // keep the big rocks coming: if the large asteroids are being cleared out, a new one drifts in from the rim (pool stays under RK.MAX)
    if (this.t > this.respT) { this.respT = this.t + RK.RESP; var big = 0; this.rocks.forEach(function (x) { if (x.tier === 3) big++; });
      if (big < RK.KEEP3 && this.rocks.length < RK.MAX - 8) { var dr = randDir(), pos = dr.clone().multiplyScalar(C.R * .8), ok = true; this.ships.forEach(function (s) { if (s.p.distanceTo(pos) < 60) ok = false; }); this.bases.forEach(function (bb) { if (bb.a.distanceTo(pos) < BASE.CLEAR + 40) ok = false; });
        if (ok) { var r = rnd(8, 22), nr = mkRock(this, { x: pos.x, y: pos.y * .75, z: pos.z, r: r, s: (Math.random() * 1e6) | 0, tier: 3, vx: -dr.x * 5, vy: -dr.y * 5, vz: -dr.z * 5 }); this.rocks.push(nr); } } } };
  // ship <-> rock: impulse exchange by real mass (a ship bouncing off a big rock hardly moves it; a chunk gets launched), damage scales with chunk mass and closing speed
  Sim.prototype.shipRock = function (s, a) { if (!a.alive) return; var me = this, dx = s.p.x - a.p.x, dy = s.p.y - a.p.y, dz = s.p.z - a.p.z, m = a.r + C.SHIP_R, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= m * m) return;
    var d = Math.sqrt(d2) || .01, n = V(dx / d, dy / d, dz / d), ms = s.mass || RK.SHIPM, mr = a.m, tot = 1 / ms + 1 / mr, pen = m - d;
    s.p.addScaledVector(n, pen / ms / tot); a.p.addScaledVector(n, -pen / mr / tot);
    var rv = s.v.clone().sub(a.v), vn = rv.dot(n); if (vn >= 0) return;
    var vt = rv.clone().addScaledVector(n, -vn).length(), imp = -vn + vt * C.RK_GRAZE, J = -(1 + RK.REST) * vn / tot;
    s.v.addScaledVector(n, J / ms); a.v.addScaledVector(n, -J / mr); capV(a.v); a.awake = true; a.dirty = .6;
    if (imp > 4 && me.t > (s.rkFx || 0)) { s.rkFx = me.t + .12; var cp = a.p.clone().addScaledVector(n, a.r); me.fx.push({ k: 'spark', x: cp.x, y: cp.y, z: cp.z, r: Math.min(1.6, .5 + imp * .03), t: 0, life: .3, col: '#ffcf8a' }); }
    var mf = .1 + .9 * mr / (mr + 2 * ms);   // mass factor: tiny chunk ~0.1, medium ~0.35, big rock ~0.9+
    if (imp > 4 && me.t > (s.bumpT || 0) + .1) { s.bumpT = me.t; s.bumpK = Math.min(1, imp / 80 * (.4 + .6 * mf)); me.ev.push({ e: 'bump', id: s.id, imp: imp, mf: mf }); }
    if (imp > C.RK_SAFE && me.t > (s.rockT || 0)) { s.rockT = me.t + .25; me.damage(s, Math.pow(imp - C.RK_SAFE, C.RK_POW) * C.RK_DMG * mf, null, 'rock', a.p); }
    if (imp > 22 && a.tier < 3) me.rockHit(a, (imp - 20) * 1.1 * ms / (ms + mr), s.p, 0, s); };
  Sim.prototype.findT = function (lk) { var id = lk.id | 0, i, L; if (lk.ty === 's') { L = this.ships; for (i = 0; i < L.length; i++) if (L[i].id === id && L[i].alive) return L[i]; } else if (lk.ty === 'r') { L = this.rocks; for (i = 0; i < L.length; i++) if (L[i].id === id && L[i].alive) return L[i]; } else if (lk.ty === 'p') { L = this.pk; for (i = 0; i < L.length; i++) if (L[i].id === id && L[i].alive) return L[i]; } return null; };
  // ---- pickups: glowing shield / hull / weapon orbs inside the arena bubble (view draws them with additive sprites, no point lights)
  Sim.prototype.pkPos = function () { for (var k = 0; k < 50; k++) { var p = randDir().multiplyScalar(rnd(40, C.R * .6)); p.y *= .8; var ok = true; this.rocks.forEach(function (a) { if (a.alive && p.distanceTo(a.p) < a.r + 10) ok = false; }); this.pk.forEach(function (q) { if (q.alive && p.distanceTo(q.p) < 40) ok = false; }); if (ok) return p; } return randDir().multiplyScalar(120); };
  Sim.prototype.mkPk = function (ty) { return { id: this.pid++, ty: ty, p: this.pkPos(), v: V(), alive: true }; };
  Sim.prototype.initPickups = function () { this.pid = 1; this.pk = []; this.pkQ = []; var me = this; [0, 0, 0, 1, 1, 1, 2, 3, 4, 2 + ((Math.random() * 3) | 0)].forEach(function (ty) { me.pk.push(me.mkPk(ty)); }); };
  Sim.prototype.killPk = function (p) { if (!p.alive) return; p.alive = false; this.pkQ.push({ at: this.t + (p.ty >= 2 ? PKC.RESPW : PKC.RESP), ty: p.ty < 2 ? p.ty : 2 + ((Math.random() * 3) | 0) }); this.fx.push({ k: 'spark', x: p.p.x, y: p.p.y, z: p.p.z, r: 6, t: 0, life: .4, col: PK[p.ty].col }); };
  Sim.prototype.pickStep = function (dt) { var me = this;
    this.pkQ = this.pkQ.filter(function (q) { if (me.t < q.at) return true; me.pk.push(me.mkPk(q.ty)); return false; });
    this.pk.forEach(function (p) { if (!p.alive) return;
      for (var i = 0; i < me.ships.length; i++) { var s = me.ships[i]; if (!s.alive || s.p.distanceTo(p.p) > C.SHIP_R + PKC.R) continue;
        if (p.ty === 0) { if (s.sh >= 99 && s.cap >= 99) continue; s.cap = Math.min(100, s.cap + SCAP.PK); for (var k = 0; k < 6; k++) s.sec[k] = Math.min(s.cap, s.sec[k] + PKC.SHIELD); s.sh = (s.sec[0] + s.sec[1] + s.sec[2] + s.sec[3] + s.sec[4] + s.sec[5]) / 6; }
        else if (p.ty === 1) { if (s.hull >= C.HULL - 1) continue; s.hull = Math.min(C.HULL, s.hull + PKC.HULL); }
        else s.wp = { k: p.ty - 1, ammo: WP[p.ty - 1].ammo };
        me.killPk(p); me.ev.push({ e: 'pick', id: s.id, ty: p.ty }); break; } });
    this.pk = this.pk.filter(function (p) { return p.alive; }); };
  Sim.prototype.botPick = function (s) { var best = null, bd = 190; this.pk.forEach(function (p) { if (!p.alive) return; var want = p.ty === 0 ? (s.sh < 78 || s.cap < 70) : p.ty === 1 ? s.hull < 82 : !s.wp; if (!want) return; var d = p.p.distanceTo(s.p); if (d < bd) { bd = d; best = p; } }); return best; };
  // ---- weapons. c = charge 0..1 (hold time / BOMB_MAX). lk = optional {ty:'s'|'r'|'p', id, k} from the phone's lock-on tracker (k = lock strength 0..1). Bots use the old instant ship lock.
  Sim.prototype.bomb = function (s, c, lk) { if (!s.alive) return; c = Math.max(0, Math.min(1, +c || 0)); var f = this.fwd(s), tg = null, lkv = 0, pw = (s.st && s.st.bomb) || 1, k = s.wp && s.wp.ammo > 0 ? s.wp.k : 0;
    if (!s.bot && !k) { var bm = s.bmag == null ? BMAG.CAP : s.bmag; if (bm < 1) { this.ev.push({ e: 'dry', id: s.id }); return; } s.bmag = bm - 1; }   // v0.22: standard bombs come from a 3-round magazine
    if (s.bot) { if (s.lkO && s.lkO.alive && s.lkP >= .35) { tg = s.lkO; lkv = Math.max(.5, s.lkK || 1) * (s.lkP >= 1 ? 1 : s.lkP * .6); } } else if (lk && lk.ty) { tg = this.findT(lk); if (tg && this.ally(tg, s)) tg = null; lkv = tg ? Math.max(0, Math.min(1, +lk.k || 0)) : 0; if (lkv < .05) { tg = null; lkv = 0; } }
    if (k) { s.wp.ammo--; if (s.wp.ammo <= 0) s.wp = null; }
    var dir = f.clone(); if (tg && lkv > .3 && k !== 0) { var to = tg.p.clone().addScaledVector(tg.v, Math.min(.5, tg.p.distanceTo(s.p) / 250)).sub(s.p).normalize(); dir.lerp(to, Math.min(1, lkv)).normalize(); }
    var o = { k: k, tg: tg, lk: lkv, id: this.nid++, o: s, c: c, pw: pw, t: 0 };
    if (k === 0) this.bombs.push(Object.assign(o, { p: s.p.clone().addScaledVector(f, 5), v: s.v.clone().addScaledVector(f, 55 + 95 * c), fuse: 2.4 }));
    else if (k === 1) { var n = 3 + Math.round(4 * c), up = V(0, 1, 0).applyQuaternion(s.q), rt = V(1, 0, 0).applyQuaternion(s.q);
      for (var i = 0; i < n; i++) { var ang = (i - (n - 1) / 2) * .12, d2 = dir.clone().applyAxisAngle(up, ang).applyAxisAngle(rt, rnd(-.04, .04)).normalize();
        this.bombs.push({ k: 1, tg: tg, lk: lkv * .6, id: this.nid++, o: s, c: .15 + .3 * c, pw: pw, t: 0, fuse: 1.7, p: s.p.clone().addScaledVector(f, 5), v: s.v.clone().multiplyScalar(.6).addScaledVector(d2, 115 + 45 * c) }); } }
    else if (k === 2) this.bombs.push(Object.assign(o, { p: s.p.clone().addScaledVector(f, 6), base: dir.clone(), v: dir.clone().multiplyScalar(80), sp: 78 + 42 * c, ph: Math.random() * 6.28, life: 3.4 + 1.2 * c, hit: {}, left: 3 + Math.round(2 * c) }));
    else this.bombs.push(Object.assign(o, { p: s.p.clone().addScaledVector(f, 6), v: dir.clone().multiplyScalar(260).addScaledVector(s.v, .3), life: 1.2, hit: {}, w: 4 + 4 * c }));
    this.ev.push({ e: 'throw', id: s.id, k: k }); };
  Sim.prototype.bombStep = function (b, dt) { var me = this; b.t += dt; if (b.k === 2) return this.sawStep(b, dt); if (b.k === 3) return this.pulseStep(b, dt);
    // v0.16 homing: turn rate scales with how centred the lock was; limited so a hard break or a rock still beats it
    if (b.tg && b.tg.alive && b.t > .12 && b.lk > 0) { var sp = b.v.length(), want = b.tg.p.clone().addScaledVector(b.tg.v, Math.min(.6, b.tg.p.distanceTo(b.p) / Math.max(40, sp))).sub(b.p).normalize(), cur = b.v.clone().divideScalar(sp || 1), ang = Math.acos(Math.max(-1, Math.min(1, cur.dot(want)))), mx = C.HOME * (.25 + .75 * b.lk) * dt;
      if (ang > 1e-4) { var ax = cur.clone().cross(want).normalize(); cur.applyAxisAngle(ax, Math.min(ang, mx)); } b.v.copy(cur.multiplyScalar(Math.max(sp, b.k === 1 ? 90 : 70))); }
    b.p.addScaledVector(b.v, dt); var go = b.t > b.fuse;
    if (b.t > .35) this.ships.forEach(function (s) { if (s !== b.o && s.alive && !me.ally(s, b.o) && s.p.distanceTo(b.p) < 7) go = true; });
    for (var i = 0; i < this.rocks.length; i++) { var a = this.rocks[i]; if (a.alive && b.p.distanceTo(a.p) < a.r) { go = true; break; } }
    if (b.tg && b.tg.ty != null && b.tg.alive && b.p.distanceTo(b.tg.p) < 6) go = true;   // locked onto a pickup: detonate on it
    if (!go) return true; return this.explode(b); };
  Sim.prototype.explode = function (b) { var me = this, sp = b.k === 1, c = b.c, R = sp ? 8 + 4 * c : 16 + 18 * c, hits = 0, kills = 0, dm = sp ? 26 + 26 * c : 55 + 70 * c, rd = sp ? 32 + 40 * c : 70 + 110 * c, rj = sp ? 140 * (.5 + c) : 700 * (.4 + c);
    me.fx.push({ k: 'bomb', x: b.p.x, y: b.p.y, z: b.p.z, r: R, t: 0, life: sp ? .6 : 1.1, col: sp ? '#8dff9a' : '#ffd27a' });
    me.ships.forEach(function (s) { if (!s.alive) return; var d = s.p.distanceTo(b.p); if (d > R) return; var was = s.alive; me.damage(s, dm * (b.pw || 1) * (1 - d / R * (sp ? .5 : .6)), b.o, 'bomb', b.p); if (s !== b.o) { hits++; if (was && !s.alive) kills++; }
      s.v.addScaledVector(s.p.clone().sub(b.p).normalize(), (sp ? 25 : 40) * (1 - d / R)); });
    this.rocks.slice().forEach(function (a) { if (!a.alive) return; var dd = a.p.distanceTo(b.p) - a.r; if (dd > R) return; var fall = 1 - Math.max(0, dd) / R * .5; me.rockHit(a, rd * (b.pw || 1) * fall, b.p, rj * (b.pw || 1) * fall, b.o); });
    me.baseBlast(b.p, R, rj * (b.pw || 1));
    me.pk.forEach(function (p) { if (p.alive && p.p.distanceTo(b.p) < R * .5) me.killPk(p); });
    me.ev.push({ e: 'boom', id: b.o.id, x: b.p.x, y: b.p.y, z: b.p.z, r: R, hits: hits, kills: kills }); return false; };
  // twisting saw blade: spinning disc on a corkscrew path, slices through a few targets (rocks, ships, pickups) then dies
  Sim.prototype.sawStep = function (b, dt) { var me = this, o = b.o;
    if (b.t > b.life || b.left <= 0 || b.p.length() > C.R + 60) { me.fx.push({ k: 'spark', x: b.p.x, y: b.p.y, z: b.p.z, r: 4, t: 0, life: .35, col: '#d36bff' }); return false; }
    if (b.tg && b.tg.alive && b.lk > 0) { var want = b.tg.p.clone().sub(b.p).normalize(); b.base.lerp(want, Math.min(1, 2.4 * (.3 + .7 * b.lk) * dt)).normalize(); }
    var up = Math.abs(b.base.y) > .95 ? V(1, 0, 0) : V(0, 1, 0), u = V().crossVectors(b.base, up).normalize(), w = V().crossVectors(b.base, u); b.ph += dt * 9; var lat = 24 * (.35 + .65 * Math.min(1, b.t / .5));
    b.v.copy(b.base).multiplyScalar(b.sp).addScaledVector(u, Math.cos(b.ph) * lat).addScaledVector(w, Math.sin(b.ph) * lat); b.p.addScaledVector(b.v, dt);
    this.ships.forEach(function (s) { if (s === o || me.ally(s, o) || !s.alive || b.left <= 0 || b.t - (b.hit[s.id] || -9) < .8 || s.p.distanceTo(b.p) > 5.5) return; b.hit[s.id] = b.t; b.left--; me.damage(s, (60 + 70 * b.c) * b.pw, o, 'saw', b.p); s.v.addScaledVector(b.base, 30);
      me.fx.push({ k: 'spark', x: s.p.x, y: s.p.y, z: s.p.z, r: 4, t: 0, life: .3, col: '#d36bff' }); });
    this.rocks.slice().forEach(function (a) { if (!a.alive || b.left <= 0 || b.hit['r' + a.id] || a.p.distanceTo(b.p) > a.r + 2.5) return; b.hit['r' + a.id] = 1; b.left--; me.rockHit(a, (90 + 100 * b.c) * b.pw, b.p, 500 * (.5 + b.c) * b.pw, o); });
    this.pk.forEach(function (p) { if (p.alive && p.p.distanceTo(b.p) < 5) me.killPk(p); });
    return true; };
  // energy pulse: huge fast straight wave, passes through everything it hits (ships once, rocks once) and tears rocks apart along its line
  Sim.prototype.pulseStep = function (b, dt) { var me = this, o = b.o; if (b.t > b.life || b.p.length() > C.R + 80) return false;
    var p0 = b.p.clone(), seg = b.v.clone().multiplyScalar(dt), len = seg.length(), dn = seg.clone().divideScalar(len || 1); b.p.add(seg);
    function dist(q) { var tt = Math.max(0, Math.min(len, q.clone().sub(p0).dot(dn))); return q.distanceTo(p0.clone().addScaledVector(dn, tt)); }
    this.ships.forEach(function (s) { if (s === o || me.ally(s, o) || !s.alive || b.hit[s.id] || dist(s.p) > b.w + 3) return; b.hit[s.id] = 1; me.damage(s, (65 + 95 * b.c) * b.pw, o, 'pulse', p0); s.v.addScaledVector(dn, 60); me.fx.push({ k: 'spark', x: s.p.x, y: s.p.y, z: s.p.z, r: 5, t: 0, life: .3, col: '#8ff6ff' }); });
    this.rocks.slice().forEach(function (a) { if (!a.alive || b.hit['r' + a.id] || dist(a.p) > a.r + b.w) return; b.hit['r' + a.id] = 1; me.rockHit(a, (130 + 170 * b.c) * b.pw, a.p.clone().sub(dn), 1500 * (.5 + b.c) * b.pw, o); });
    this.pk.forEach(function (p) { if (p.alive && dist(p.p) < b.w + 4) me.killPk(p); });
    return true; };
  Sim.prototype.rockList = function (rd) { return this.rocks.map(function (a) { return [a.id, a.p.x, a.p.y, a.p.z, a.v.x, a.v.y, a.v.z, a.r, a.tier]; }); };
  Sim.prototype.pkList = function () { return this.pk.map(function (p) { return [p.id, p.ty, p.p.x, p.p.y, p.p.z]; }); };
  Sim.prototype.bombList = function () { return this.bombs.map(function (b) { return [b.p.x, b.p.y, b.p.z, b.c, b.k || 0, b.v.x, b.v.y, b.v.z]; }); };
  // network snapshot: ships/bombs every time; rocks only while awake or just changed (clients extrapolate by velocity), full rock list once a second; recently removed rock ids ride along
  Sim.prototype.snap = function () { var me = this, o = this.snap0(), full = this.t - this.lastFull >= 1 || this.t < .1; if (full) this.lastFull = this.t;
    o.s.forEach(function (r, i) { var s = me.ships[i]; r.push(s.wp ? s.wp.k : 0, s.wp ? s.wp.ammo : 0, me.t - (s.bumpT || -9) < .3 ? Math.round((s.bumpK || 0) * 100) / 100 : 0, s.team, s.flag, me.t - (s.dockT || -9) < .25 ? 1 : 0, Math.round((s.heat || 0) * 100), s.oh ? 1 : 0, Math.round((s.bmag == null ? BMAG.CAP : s.bmag) * 100) / 100, Math.round(s.cap == null ? 100 : s.cap)); });
    o.m = this.bombs.map(function (b) { return [r1(b.p.x), r1(b.p.y), r1(b.p.z), r1(b.c), b.k || 0, r1(b.v.x), r1(b.v.y), r1(b.v.z)]; });
    o.pk = this.pk.map(function (p) { return [p.id, p.ty, r1(p.p.x), r1(p.p.y), r1(p.p.z)]; });
    var rk = []; this.rocks.forEach(function (a) { if (full || a.awake || a.dirty > 0) rk.push([a.id, r1(a.p.x), r1(a.p.y), r1(a.p.z), r1(a.v.x), r1(a.v.y), r1(a.v.z), Math.round(a.r * 100) / 100, a.tier]); });
    o.rk = rk; o.rf = full ? 1 : 0; o.rm = this.rmv.map(function (r) { return r.id; }); var th = this.thSnap(); if (th.length) o.th = th; o.cf = this.cfSnap(); if (this.nt) { o.bs = this.baseSnap(); o.fl = this.flagSnap(); } if (this.tb.length) o.tb = this.tbSnap(); return o; };
  // compact network snapshot (rounded) - phones and the TV draw from this
  function r1(x) { return Math.round(x * 10) / 10; } function r3(x) { return Math.round(x * 1000) / 1000; }
  Sim.prototype.snap0 = function () { var me = this; return { t: 's', T: r1(this.t), tm: Math.ceil(this.time), ov: this.over ? 1 : 0, seed: this.seed,
    s: this.ships.map(function (s) { return [s.id, r1(s.p.x), r1(s.p.y), r1(s.p.z), r3(s.q.x), r3(s.q.y), r3(s.q.z), r3(s.q.w), Math.round(s.sh), Math.round(s.hull), s.alive ? 1 : 0, s.k, s.d, s.hitT < .25 ? 1 : 0, r1(s.v.x), r1(s.v.y), r1(s.v.z), s.bot ? 1 : 0, s.sec.map(Math.round), s.hitSec == null ? -1 : s.hitSec, s.killer || 0, me.t - (s.spawnT || -9) < .9 ? 1 : 0, Math.round(s.en), s.lman ? s.lman.k : -1, [s.lo.h, s.lo.g, s.lo.e, s.lo.l], Math.max(0, r1((s.lmanCD || 0) - me.t)), s.inp && s.inp.fire ? 1 : 0]; }),
    n: this.ships.map(function (s) { return [s.id, s.name, s.col, s.team]; }),
    b: this.bul.map(function (b) { return [r1(b.p.x), r1(b.p.y), r1(b.p.z), r1(b.v.x), r1(b.v.y), r1(b.v.z)]; }),
    m: this.bombs.map(function (b) { return [r1(b.p.x), r1(b.p.y), r1(b.p.z), r1(b.c)]; }),
    f: this.fx.map(function (f) { return [f.k, r1(f.x), r1(f.y), r1(f.z), f.r, r1(f.t), f.life, f.col]; }),
    k: this.feed.slice(0, 4) }; };

  // ======== v0.20: lock cadence + threat tracking (who is locking me, what is incoming, is a rock in the way, did the cover work) ========
  // Cadence (seconds from the start of a lock): double blip 0 / .2, fast triple .4 / .54 / .68, solid LOCKED at LT (~.9). Same schedule the phone's own tracker plays (lock_v20.js), so the HUD ripple matches the attacker's beeps.
  var TH = { LT: .9, SCH: [0, .2, .4, .54, .68], FIZ: .45, HOLD: 1.35, DECAY: 1.6, STALE: .5, MISS: 24, TCA: 4, RMAX: 380, DT: .05, MAXE: 6 };
  var ST = { LOCKING: 1, LOCKED: 2, RED: 3, YELLOW: 4, FIZZLE: 5 };   // incoming_red = 3, occluded_yellow = 4, fizzle = 5
  var _bf = V(), _bt = V();
  // bot lock tracker: same forgiving cone as v0.16/v0.18 (C.LOCK, held out to LOCK*HOLD), progress p builds over TH.LT seconds, decays when the target leaves. No allocations per call.
  Sim.prototype.botLock = function (s, dt) { var f = _bf.set(0, 0, -1).applyQuaternion(s.q), ships = this.ships, best = null, bk = 0, cur = null, i, o, d, a;
    for (i = 0; i < ships.length; i++) { o = ships[i]; if (o === s || !o.alive || this.ally(o, s)) continue; _bt.copy(o.p).sub(s.p); d = _bt.length(); if (d < 8 || d > C.LOCK_D) continue; a = Math.acos(Math.max(-1, Math.min(1, _bt.dot(f) / d)));
      if (o === s.lkO && a < C.LOCK * TH.HOLD) cur = o; if (a <= C.LOCK) { var k = 1 - a / C.LOCK; if (k > bk) { bk = k; best = o; } } }
    var use = cur && (!best || best === cur || s.lkP >= 1) ? cur : best;
    if (use) { if (use !== s.lkO) { s.lkO = use; s.lkP = 0; } s.lkK = use === best ? bk : Math.max(.1, s.lkK || .1); if (use === best || s.lkP < 1) s.lkP = Math.min(1, (s.lkP || 0) + dt / TH.LT * (use === best ? 1 : 0)); }
    else { s.lkP = Math.max(0, (s.lkP || 0) - dt * TH.DECAY); if (s.lkP <= 0) s.lkO = null; } };
  // a human attacker's lock progress arrives from their phone (game_v20 'lkp' message): target ship id + p 0..1
  Sim.prototype.lockMsg = function (s, ty, id, p) { var m = s.lkM || (s.lkM = { ty: '', id: 0, p: 0, at: -9 }); m.ty = ty; m.id = id | 0; m.p = Math.max(0, Math.min(1, +p || 0)); m.at = this.t; };
  // true when a live rock sits on the segment A->B (sphere/segment test, no allocations). The ship at B is never "behind" a rock it is touching.
  function blocked(sim, ax, ay, az, bx, by, bz) { var ux = bx - ax, uy = by - ay, uz = bz - az, ll = ux * ux + uy * uy + uz * uz; if (ll < 1) return false; var rs = sim.rocks, i, a, cx, cy, cz, t, dx, dy, dz, r;
    for (i = 0; i < rs.length; i++) { a = rs[i]; if (!a.alive) continue; r = a.r; cx = a.p.x; cy = a.p.y; cz = a.p.z; t = Math.max(0, Math.min(1, ((cx - ax) * ux + (cy - ay) * uy + (cz - az) * uz) / ll)); dx = ax + ux * t - cx; dy = ay + uy * t - cy; dz = az + uz * t - cz; if (dx * dx + dy * dy + dz * dz >= r * r) continue;
      dx = bx - cx; dy = by - cy; dz = bz - cz; if (dx * dx + dy * dy + dz * dz < (r + 1.5) * (r + 1.5)) continue; return true; }
    return false; }
  function shotFrom(m, id) { for (var q = 0; q < 4; q++) { var r = m['m' + id + '_' + q]; if (r && r.seen) return true; } return false; }
  function thGet(m, key, kind, att) { var r = m[key]; if (!r) { r = m[key] = { kind: kind, att: att, st: 0, dx: 0, dy: 0, dz: 1, p: 0, pk: 0, d: 0, seen: false, num: 0 }; } r.seen = true; return r; }
  function thFizz(P, r) { var f = P.thf, i; for (i = 0; i < f.length; i++) if (f[i].num === r.num) { f[i].age = 0; return; } f.push({ num: r.num, kind: r.kind, st: ST.FIZZLE, dx: r.dx, dy: r.dy, dz: r.dz, d: r.d, age: 0 }); }
  Sim.prototype.threatStep = function (dt) { this.thT = (this.thT || 0) + dt; if (this.thT < TH.DT) return; var h = this.thT; this.thT = 0; var ships = this.ships, bombs = this.bombs, i, j, k, P, A, m, r, dx, dy, dz, d, pp, b;
    for (i = 0; i < ships.length; i++) { P = ships[i]; if (P.bot) continue; if (!P.thm) { P.thm = {}; P.thf = []; } m = P.thm;
      if (!P.alive) { for (k in m) delete m[k]; P.thf.length = 0; continue; }
      for (k in m) m[k].seen = false;
      for (j = 0; j < bombs.length; j++) { b = bombs[j]; if (b.o === P || !b.o || this.ally(b.o, P)) continue; dx = b.p.x - P.p.x; dy = b.p.y - P.p.y; dz = b.p.z - P.p.z; d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < 1 || d > TH.RMAX) continue;
        var homing = b.tg === P && b.lk > 0, vx = b.v.x - P.v.x, vy = b.v.y - P.v.y, vz = b.v.z - P.v.z, vv = vx * vx + vy * vy + vz * vz, hit = false;
        if (homing) hit = dx * vx + dy * vy + dz * vz < 0; else if (vv > 900) { var tc = -(dx * vx + dy * vy + dz * vz) / vv; if (tc > 0 && tc < TH.TCA) { var mx = dx + vx * tc, my = dy + vy * tc, mz = dz + vz * tc; hit = mx * mx + my * my + mz * mz < TH.MISS * TH.MISS; } }
        if (!hit) continue; var key = 'm' + b.o.id + '_' + (b.k || 0); r = m[key]; if (r && r.seen && r.d <= d) continue;
        r = thGet(m, key, 1, b.o.id); r.num = b.o.id * 16 + 1 + (b.k || 0); r.d = d; r.dx = dx / d; r.dy = dy / d; r.dz = dz / d; r.p = 100; r.pk = 1; r.st = blocked(this, b.p.x, b.p.y, b.p.z, P.p.x, P.p.y, P.p.z) ? ST.YELLOW : ST.RED; }
      for (j = 0; j < ships.length; j++) { A = ships[j]; if (A === P || !A.alive || this.ally(A, P)) continue; pp = 0;
        if (A.bot) { if (A.lkO === P && A.lkP > .04) pp = A.lkP; } else if (A.lkM && A.lkM.id === P.id && A.lkM.ty === 's' && this.t - A.lkM.at < TH.STALE) pp = A.lkM.p; if (pp <= .04) continue; if (shotFrom(m, A.id)) continue;   // a shot already in flight from this attacker replaces its lock warning
        dx = A.p.x - P.p.x; dy = A.p.y - P.p.y; dz = A.p.z - P.p.z; d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < 1 || d > C.LOCK_D + 60) continue;
        r = thGet(m, 'l' + A.id, 0, A.id); r.num = A.id * 16; r.d = d; r.dx = dx / d; r.dy = dy / d; r.dz = dz / d; r.p = pp; if (pp > r.pk) r.pk = pp; if (pp < .02) r.pk = 0;
        r.st = blocked(this, A.p.x, A.p.y, A.p.z, P.p.x, P.p.y, P.p.z) ? ST.YELLOW : pp >= .999 ? ST.LOCKED : ST.LOCKING; }
      for (k in m) { r = m[k]; if (r.seen) continue;
        if (r.kind === 0) { var fired = false; for (var k2 in m) if (m[k2].seen && m[k2].kind === 1 && m[k2].att === r.att) fired = true; if (r.pk > .25 && !fired) thFizz(P, r); }
        else if (!(r.d < 30 && P.hitT < .7)) thFizz(P, r);   // an incoming shot that vanished: exploded on a rock, timed out or flew past (not a hit on us)
        delete m[k]; }
      var f = P.thf, w = 0; for (j = 0; j < f.length; j++) { f[j].age += h; if (f[j].age < TH.FIZ) f[w++] = f[j]; } f.length = w; } };
  // compact list for snapshots + local state: [shipId, kind(0 lock,1 shot), st, dirX, dirY, dirZ (unit, world, ship -> threat), p 0..100 (fizzle: age %), key, dist]
  Sim.prototype.thSnap = function () { var out = [], ships = this.ships, i, k, r, P, n; for (i = 0; i < ships.length; i++) { P = ships[i]; if (P.bot || !P.thm || !P.alive) continue; n = 0;
      for (k in P.thm) { r = P.thm[k]; if (n++ >= TH.MAXE) break; out.push([P.id, r.kind, r.st, Math.round(r.dx * 100) / 100, Math.round(r.dy * 100) / 100, Math.round(r.dz * 100) / 100, Math.round(r.p * (r.kind ? 1 : 100)), r.num, Math.round(r.d)]); }
      P.thf.forEach(function (f) { out.push([P.id, f.kind, ST.FIZZLE, Math.round(f.dx * 100) / 100, Math.round(f.dy * 100) / 100, Math.round(f.dz * 100) / 100, Math.round(f.age / TH.FIZ * 100), f.num + 100000, Math.round(f.d)]); }); }
    return out; };

  // ======== v0.21: modes + teams, floating hex bases, capture the flag, machine-gun sparks ========
  // Modes: 'ffa' (Battle, free for all), 'tdm' (Battle with 2-4 teams), 'ctf' (Capture the Flag, 2-4 teams). Friendly fire is off in team modes.
  // BASE: one indestructible hex ring per team. RC/RI = outer/inner circumradius, DH = half thickness. AO/AI = apothems (distance to the flat faces).
  // Ships dock to the OUTSIDE of their own base (within DOCK of a face) to recharge; the open centre (hole, along the ring axis) holds the flag.
  var BASE = { D: 300, RC: 34, RI: 19.5, DH: 6, DOCK: 12, FLAG_R: 12, FLAG_ADRIFT_R: 9, CAP_R: 40, MASS: 260, K: 1.5, DMP: 1.1, KQ: 2.2, DQ: 2.4, CLEAR: 100, T: 19, NEAR: 45, FAST: 4.5, CAPS: 3, TIME_CTF: 300, CHG: 60, CHGEN: 70 };
  BASE.AO = BASE.RC * Math.cos(Math.PI / 6); BASE.AI = BASE.RI * Math.cos(Math.PI / 6);
  var HN = [], hexI = 0; for (var hi0 = 0; hi0 < 6; hi0++) HN.push([Math.cos(Math.PI / 6 + hi0 * Math.PI / 3), Math.sin(Math.PI / 6 + hi0 * Math.PI / 3)]);
  function hexH(x, y) { var m = -1e9, i, v; for (i = 0; i < 6; i++) { v = x * HN[i][0] + y * HN[i][1]; if (v > m) { m = v; hexI = i; } } return m; }
  function normSetup(o) { o = o || {}; var mode = o.mode === 'ctf' ? 'ctf' : 'battle', t = +o.teams | 0; if (mode === 'ctf') t = Math.max(2, Math.min(4, t || 2)); else t = t >= 2 ? Math.min(4, t) : 0; var sh = +o.ships | 0; if (sh < 2 || sh > C.MAX) sh = 8; return { mode: mode, teams: t, ships: sh }; }
  var _q1 = new T.Quaternion(), _q2 = new T.Quaternion(), _v1 = V(), _v2 = V(), _v3 = V(), _ax = V(0, 0, 1), _ay = V(1, 0, 0);
  Sim.prototype.setupTeams = function (cfg) {
    var o = normSetup(cfg), nt = o.teams, me = this; this.cfg = o; this.nt = nt; this.mode = o.mode === 'ctf' ? 'ctf' : nt ? 'tdm' : 'ffa'; this.want = o.ships;
    this.sc = []; for (var i = 0; i < nt; i++) this.sc.push(0); this.bases = []; this.flags = []; this.win = -1; if (!nt) return;
    var L = nt === 2 ? [[1, 0, 0], [-1, 0, 0]] : nt === 3 ? [[1, 0, 0], [-.5, 0, .866], [-.5, 0, -.866]] : [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
    L.forEach(function (d, i) { var a = V(d[0], d[1], d[2]).normalize().multiplyScalar(BASE.D), b = { team: i, a: a, p: a.clone(), v: V(), q: new T.Quaternion(), q0: new T.Quaternion(), qd: new T.Quaternion(), w: V(), glow: 0, ph: i * 1.7 + .6, dockT: -9 };
      b.q0.setFromUnitVectors(V(0, 0, 1), a.clone().negate().normalize()); b.q.copy(b.q0); b.qd.copy(b.q0); me.bases.push(b); });
    this.rocks = this.rocks.filter(function (r) { return me.bases.every(function (b) { return r.p.distanceTo(b.a) > BASE.CLEAR + r.r; }); });
    if (this.mode === 'ctf') { this.time = BASE.TIME_CTF; for (i = 0; i < nt; i++) this.flags.push({ team: i, st: 0, car: null, p: this.bases[i].p.clone(), v: V(), t: 0, aura: 0 }); }
  };
  Sim.prototype.ally = function (a, b) { return this.nt > 0 && a !== b && a.team >= 0 && a.team === b.team; };
  Sim.prototype.teamCounts = function () { var n = []; for (var i = 0; i < this.nt; i++) n.push(0); this.ships.forEach(function (s) { if (s.team >= 0) n[s.team]++; }); return n; };
  Sim.prototype.pickTeam = function () { var n = this.teamCounts(), b = 0; for (var i = 1; i < this.nt; i++) if (n[i] < n[b]) b = i; return b; };
  Sim.prototype.dropBot = function (bots) { if (!this.nt) return bots[bots.length - 1]; var n = this.teamCounts(), best = bots[bots.length - 1], bn = -1; bots.forEach(function (b) { if (n[b.team] >= bn) { bn = n[b.team]; best = b; } }); return best; };
  Sim.prototype.spawnPos = function (s) { if (this.nt && s.team >= 0 && this.bases[s.team]) { var b = this.bases[s.team];
      for (var k = 0; k < 40; k++) { var p = b.p.clone().add(randDir().multiplyScalar(rnd(60, 100))), ok = p.length() < C.R * .92; if (ok) this.rocks.forEach(function (a) { if (ok && p.distanceTo(a.p) < a.r + 14) ok = false; }); if (ok) return p; } }
    return this.free(); };
  // machine-gun hit sparks: one 'mgs' fx per hit (throttled per target); the view draws a short burst of streak particles from it
  Sim.prototype.mgSpark = function (p, tgt, col, off) { if (this.t < (tgt.sprkT || 0) || this.fx.length > 90) return; tgt.sprkT = this.t + .035;
    var x = p.x, y = p.y, z = p.z; if (off) { var dx = p.x - tgt.p.x, dy = p.y - tgt.p.y, dz = p.z - tgt.p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; x = tgt.p.x + dx / d * off; y = tgt.p.y + dy / d * off; z = tgt.p.z + dz / d * off; }
    this.fx.push({ k: 'mgs', x: x, y: y, z: z, r: 1, t: 0, life: .32, col: col }); };
  Sim.prototype.baseBlast = function (p, R, J) { if (!this.nt) return; this.bases.forEach(function (b) { var d = b.p.distanceTo(p) - BASE.RC; if (d > R) return; var k = 1 - Math.max(0, d) / R * .6, dir = b.p.clone().sub(p).normalize();
      b.v.addScaledVector(dir, J * k / BASE.MASS * 2.5); if (b.v.length() > 35) b.v.setLength(35); b.w.add(randDir().multiplyScalar(k * .35)); }); };
  Sim.prototype.feedAdd = function (a, ac, b, bc, kind) { this.feed.unshift({ a: a, ac: ac, b: b, bc: bc, kind: kind, t: this.t }); this.feed.length = Math.min(this.feed.length, 5); };
  Sim.prototype.decide = function () { if (!this.nt) return; var mx = -1, n = 0, w = -1, i; for (i = 0; i < this.nt; i++) { if (this.sc[i] > mx) { mx = this.sc[i]; w = i; n = 1; } else if (this.sc[i] === mx) n++; } this.win = n > 1 ? -2 : w; };
  Sim.prototype.teamStep = function (dt) { if (!this.nt) return; var me = this; this.bases.forEach(function (b) { me.baseStep(b, dt); }); this.turretStep(dt); if (this.mode === 'ctf') this.flagStep(dt); };
  // base: spring toward its anchor (with a slow wander), spring toward its home orientation (with a slow wobble), ship collisions with the hex ring body, docking + charging for the owner's team
  Sim.prototype.baseStep = function (b, dt) { var me = this, t = this.t, ph = b.ph, i;
    _v1.set(b.a.x + Math.sin(t * .17 + ph) * 4, b.a.y + Math.sin(t * .13 + ph * 1.7) * 4, b.a.z + Math.cos(t * .15 + ph) * 4).sub(b.p);
    b.v.addScaledVector(_v1, BASE.K * dt).multiplyScalar(Math.exp(-BASE.DMP * dt)); if (b.v.length() > 35) b.v.setLength(35); b.p.addScaledVector(b.v, dt);
    _q1.setFromAxisAngle(_ax, Math.sin(t * .11 + ph) * .35); _q2.setFromAxisAngle(_ay, Math.sin(t * .07 + ph) * .08); b.qd.copy(b.q0).multiply(_q1).multiply(_q2);
    _q1.copy(b.q).invert().premultiply(b.qd); if (_q1.w < 0) { _q1.x = -_q1.x; _q1.y = -_q1.y; _q1.z = -_q1.z; _q1.w = -_q1.w; }
    var ang = 2 * Math.acos(Math.min(1, _q1.w)), sn = Math.sqrt(Math.max(0, 1 - _q1.w * _q1.w)); if (sn > 1e-4) { _v1.set(_q1.x / sn, _q1.y / sn, _q1.z / sn); b.w.addScaledVector(_v1, ang * BASE.KQ * dt); }
    b.w.multiplyScalar(Math.exp(-BASE.DQ * dt)); var wl = b.w.length(); if (wl > 1.2) { b.w.multiplyScalar(1.2 / wl); wl = 1.2; } if (wl > 1e-5) { _q1.setFromAxisAngle(_v1.copy(b.w).divideScalar(wl), wl * dt); b.q.premultiply(_q1).normalize(); }
    var inv = _q2.copy(b.q).invert(), far = (BASE.RC + BASE.DH + 24) * (BASE.RC + BASE.DH + 24), lp = _v2, n = _v3, r = C.SHIP_R;
    this.ships.forEach(function (s) { if (!s.alive) return; lp.copy(s.p).sub(b.p).applyQuaternion(inv); if (lp.lengthSq() > far) return;
      var h = hexH(lp.x, lp.y), hi = hexI, az = Math.abs(lp.z);
      if (s.team === b.team && h >= BASE.AI - 1) { var dh = h - BASE.AO, dz = az - BASE.DH, d = Math.hypot(Math.max(dh, 0), Math.max(dz, 0)) + Math.min(Math.max(dh, dz), 0);
        if (d < BASE.DOCK) { var kk = BASE.CHG * dt; s.cap = Math.min(100, s.cap + SCAP.DOCK * dt); for (var si = 0; si < 6; si++) s.sec[si] = Math.min(s.cap, s.sec[si] + kk); s.sh = (s.sec[0] + s.sec[1] + s.sec[2] + s.sec[3] + s.sec[4] + s.sec[5]) / 6; s.en = Math.min(EN.MAX, s.en + BASE.CHGEN * dt);
          if (t - (s.dockT || -9) > .4) me.ev.push({ e: 'dock', id: s.id, team: b.team }); s.dockT = t; b.dockT = t; } }
      if (h > BASE.AI - r && h < BASE.AO + r && az < BASE.DH + r) {
        var pOut = BASE.AO + r - h, pIn = h - (BASE.AI - r), pAx = BASE.DH + r - az, pen;
        if (pOut <= pIn && pOut <= pAx) { n.set(HN[hi][0], HN[hi][1], 0); pen = pOut; } else if (pIn <= pAx) { n.set(-HN[hi][0], -HN[hi][1], 0); pen = pIn; } else { n.set(0, 0, lp.z >= 0 ? 1 : -1); pen = pAx; }
        n.applyQuaternion(b.q); var ms = s.mass || RK.SHIPM, mb = BASE.MASS, tot = 1 / ms + 1 / mb;
        s.p.addScaledVector(n, pen * mb / (ms + mb)); b.p.addScaledVector(n, -pen * ms / (ms + mb));
        var rvn = (s.v.x - b.v.x) * n.x + (s.v.y - b.v.y) * n.y + (s.v.z - b.v.z) * n.z;
        if (rvn < 0) { var J = -(1 + (-rvn > 15 ? .45 : .1)) * rvn / tot; s.v.addScaledVector(n, J / ms); b.v.addScaledVector(n, -J / mb); _v1.copy(s.p).sub(b.p).cross(n).multiplyScalar(-J / (mb * BASE.RC * BASE.RC * .8)); b.w.add(_v1);
          if (-rvn > 10 && t > (s.bumpT || 0) + .1) { s.bumpT = t; s.bumpK = Math.min(1, -rvn / 80); me.ev.push({ e: 'bump', id: s.id, imp: -rvn, mf: .9 }); } } } });
    this.rocks.forEach(function (a) { if (!a.alive || !a.awake) return; _v1.copy(a.p).sub(b.p); var d = _v1.length(), m = BASE.RC + 4 + a.r; if (d >= m || d < .01) return; _v1.divideScalar(d); a.p.addScaledVector(_v1, m - d); var vn = a.v.dot(_v1);
      if (vn < 0) { a.v.addScaledVector(_v1, -vn * 1.6); a.awake = true; a.dirty = .6; b.v.addScaledVector(_v1, vn * a.m / BASE.MASS * .6); } });
    b.glow += ((t - b.dockT < .25 ? 1 : 0) - b.glow) * Math.min(1, dt * 6); };

  // ---- v0.23 defensive base turrets: TUR.N turrets sit on alternate hex vertices of every base ring. Each one tracks the nearest enemy ship inside TUR.R and fires a slow, inaccurate, light team-coloured bolt
  // (TUR.DMG per hit, ~1.8 shots/s per turret, aim lead TUR.LEAD + TUR.SPREAD jitter) - enough to punish loitering at an enemy base, not enough to delete a flag runner on the way past. Friendly ships are never targeted or hit.
  var TUR = { N: 3, R: 140, RATE: .55, DMG: 4.2, SPD: 150, LIFE: 1.1, SPREAD: .05, HIT: 3.4, MAXB: 36, LEAD: .8, MUZ: 6.5, L: [] };
  for (var tui = 0; tui < TUR.N; tui++) TUR.L.push([Math.cos(tui * 2 * Math.PI / TUR.N), Math.sin(tui * 2 * Math.PI / TUR.N)]);   // local x,y unit (ring vertices at 0 / 120 / 240 deg); radius = BASE.RC
  var _tp = V(), _td = V(), _ta = V();
  Sim.prototype.turretPos = function (b, i, out) { return out.set(TUR.L[i][0] * (BASE.RC + 1.5), TUR.L[i][1] * (BASE.RC + 1.5), 0).applyQuaternion(b.q).add(b.p); };
  Sim.prototype.turretStep = function (dt) { var me = this, t = this.t, j, i, bl = this.tb;
    this.bases.forEach(function (b) { if (!b.tcd) b.tcd = [.2, .55, .9];
      for (j = 0; j < TUR.N; j++) { b.tcd[j] -= dt; if (b.tcd[j] > 0) continue; me.turretPos(b, j, _tp); var best = null, bd = TUR.R * TUR.R;
        for (i = 0; i < me.ships.length; i++) { var s = me.ships[i]; if (!s.alive || s.team < 0 || s.team === b.team) continue; var d = s.p.distanceToSquared(_tp); if (d < bd) { bd = d; best = s; } }
        if (!best || bl.length >= TUR.MAXB) { b.tcd[j] = .15; continue; }
        var dist = Math.sqrt(bd); _ta.copy(best.p).addScaledVector(best.v, dist / TUR.SPD * TUR.LEAD); _td.copy(_ta).sub(_tp).normalize();
        _td.x += (Math.random() - .5) * 2 * TUR.SPREAD; _td.y += (Math.random() - .5) * 2 * TUR.SPREAD; _td.z += (Math.random() - .5) * 2 * TUR.SPREAD; _td.normalize();
        bl.push({ p: _tp.clone().addScaledVector(_td, TUR.MUZ), o: _tp.clone(), v: _td.clone().multiplyScalar(TUR.SPD), t: 0, team: b.team }); b.tcd[j] = TUR.RATE * (.9 + Math.random() * .25); me.tshots++; me.ev.push({ e: 'tfire', team: b.team, x: _tp.x, y: _tp.y, z: _tp.z }); } });
    if (!bl.length) return; var R2 = TUR.HIT * TUR.HIT;
    this.tb = bl.filter(function (bt) { bt.t += dt; if (bt.t > TUR.LIFE) return false; bt.p.addScaledVector(bt.v, dt);
      for (var k = 0; k < me.ships.length; k++) { var s = me.ships[k]; if (!s.alive || s.team < 0 || s.team === bt.team) continue; if (s.p.distanceToSquared(bt.p) > R2) continue;
        var by = me.tby[bt.team] || (me.tby[bt.team] = { id: 0, team: bt.team, name: 'Turret', col: TCOL[bt.team], k: 0, d: 0 }); me.damage(s, TUR.DMG, by, 'turret', bt.o);
        if (me.fx.length < 90) me.fx.push({ k: 'spark', x: bt.p.x, y: bt.p.y, z: bt.p.z, r: 2, t: 0, life: .22, col: TCOL[bt.team] }); return false; }
      return true; }); };
  Sim.prototype.tbSnap = function () { return this.tb.map(function (b) { return [r1(b.p.x), r1(b.p.y), r1(b.p.z), r1(b.v.x), r1(b.v.y), r1(b.v.z), b.team]; }); };
  // ---- capture the flag
  Sim.prototype.flagStep = function (dt) { var me = this;
    this.flags.forEach(function (f) { var b = me.bases[f.team];
      if (f.st === 1) { var c = f.car; if (!c || !c.alive || me.ships.indexOf(c) < 0) me.dropFlag(f, c); else { f.p.copy(c.p); f.v.copy(c.v); } }
      if (f.st === 0) { f.p.copy(b.p); f.aura = 0; }
      else if (f.st === 2) { f.v.multiplyScalar(Math.exp(-.5 * dt)); f.p.addScaledVector(f.v, dt); var L = f.p.length(); if (L > C.R * .95) { f.p.multiplyScalar(C.R * .95 / L); f.v.multiplyScalar(-.3); }
        var near = false; me.ships.forEach(function (s) { if (s.alive && s.team === f.team && s.p.distanceTo(f.p) < BASE.NEAR) near = true; });
        f.aura += ((near ? 1 : 0) - f.aura) * Math.min(1, dt * 5); f.t -= dt * (near ? BASE.FAST : 1); if (f.t <= 0) me.returnFlag(f, 'timeout'); }
      if (f.st !== 1 && !me.over) { var R = f.st === 0 ? BASE.FLAG_R : BASE.FLAG_ADRIFT_R, thief = null; me.ships.forEach(function (s) { if (!thief && s.alive && s.team !== f.team && s.flag < 0 && s.p.distanceTo(f.p) < R) thief = s; }); if (thief) me.takeFlag(f, thief); } });
    if (!this.over) this.ships.forEach(function (s) { if (s.alive && s.flag >= 0 && s.p.distanceTo(me.bases[s.team].p) < BASE.CAP_R) me.capture(s); }); };
  Sim.prototype.takeFlag = function (f, s) { f.st = 1; f.car = s; f.aura = 0; s.flag = f.team; this.ev.push({ e: 'flag', k: 'take', team: f.team, id: s.id });
    this.feedAdd(s.name, s.col, TNAME[f.team] + ' flag taken', TCOL[f.team], 'flag'); this.fx.push({ k: 'bomb', x: f.p.x, y: f.p.y, z: f.p.z, r: 10, t: 0, life: .6, col: TCOL[f.team] }); };
  Sim.prototype.dropFlag = function (f, c) { f.st = 2; f.car = null; f.aura = 0; f.t = BASE.T; if (c) { f.p.copy(c.p); f.v.copy(c.v).multiplyScalar(.6); if (c.flag === f.team) c.flag = -1; }
    this.ev.push({ e: 'flag', k: 'drop', team: f.team, id: c ? c.id : 0 }); this.feedAdd('', '#fff', TNAME[f.team] + ' flag dropped', TCOL[f.team], 'flag'); };
  Sim.prototype.dropFlagOf = function (s) { var me = this; (this.flags || []).forEach(function (f) { if (f.car === s) me.dropFlag(f, s); }); };
  Sim.prototype.returnFlag = function (f, why) { f.st = 0; f.car = null; f.t = 0; f.aura = 0; f.v.set(0, 0, 0); f.p.copy(this.bases[f.team].p); this.ev.push({ e: 'flag', k: 'return', team: f.team, why: why });
    this.feedAdd('', '#fff', TNAME[f.team] + ' flag returned', TCOL[f.team], 'flag'); this.fx.push({ k: 'bomb', x: f.p.x, y: f.p.y, z: f.p.z, r: 14, t: 0, life: .7, col: TCOL[f.team] }); };
  Sim.prototype.capture = function (s) { var f = this.flags[s.flag]; if (!f) { s.flag = -1; return; } s.flag = -1; f.st = 0; f.car = null; f.t = 0; f.aura = 0; f.v.set(0, 0, 0); f.p.copy(this.bases[f.team].p);
    this.sc[s.team]++; this.ev.push({ e: 'flag', k: 'cap', team: s.team, id: s.id, from: f.team }); this.feedAdd(s.name, s.col, TNAME[s.team] + ' SCORES', TCOL[s.team], 'flag');
    var bp = this.bases[s.team].p; this.fx.push({ k: 'bomb', x: bp.x, y: bp.y, z: bp.z, r: 40, t: 0, life: 1.2, col: TCOL[s.team] });
    if (this.sc[s.team] >= BASE.CAPS) { this.over = true; this.decide(); this.ev.push({ e: 'over' }); } };
  // ---- CTF bot brain: returns a point to fly to (or null = normal fighting AI)
  Sim.prototype.dockPoint = function (b, p) { var lp = p.clone().sub(b.p).applyQuaternion(b.q.clone().invert()), u = V(lp.x, lp.y, 0); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); var h = hexH(u.x, u.y); return u.multiplyScalar(BASE.AO / h + 7).applyQuaternion(b.q).add(b.p); };
  Sim.prototype.flagApproach = function (b, p) { var lp = p.clone().sub(b.p).applyQuaternion(b.q.clone().invert()), rho = Math.hypot(lp.x, lp.y), az = Math.abs(lp.z); if (az > 14 && rho < az * .5) return b.p.clone(); return V(0, 0, (lp.z >= 0 ? 1 : -1) * 50).applyQuaternion(b.q).add(b.p); };
  Sim.prototype.ctfGoal = function (s, b) { var me = this, fl = this.flags, own = fl[s.team], t = this.t;
    if (s.flag >= 0) return b.p.clone();
    if (own.st === 2) { var dm = s.p.distanceTo(own.p), nearest = true; this.ships.forEach(function (o) { if (o !== s && o.alive && o.team === s.team && o.p.distanceTo(own.p) < dm - 1) nearest = false; }); if (nearest) return own.p.clone(); }
    if (own.st === 1 && own.car && own.car.alive) { var dc = s.p.distanceTo(own.car.p), rank = 0; this.ships.forEach(function (o) { if (o !== s && o.alive && o.team === s.team && o.p.distanceTo(own.car.p) < dc) rank++; }); if (rank < 2) return own.car.p.clone().addScaledVector(own.car.v, .6); }
    if (s.id % 3 !== 0) { var bf = null, bd = 1e9; fl.forEach(function (f) { if (f.team === s.team || f.st === 1) return; var d = f.p.distanceTo(s.p); if (d < bd) { bd = d; bf = f; } });
      if (bf) return bf.st === 2 ? bf.p.clone() : this.flagApproach(this.bases[bf.team], s.p);
      var car = null; this.ships.forEach(function (o) { if (o !== s && o.alive && o.flag >= 0 && o.team === s.team) car = o; }); if (car) return car.p.clone().addScaledVector(car.v, .3); }
    var en = false; this.ships.forEach(function (o) { if (o !== s && o.alive && !me.ally(o, s) && o.p.distanceTo(b.p) < 160) en = true; }); if (en) return null;
    var a = t * .25 + s.id * 2.1; return b.p.clone().add(V(Math.cos(a) * 85, Math.sin(a * .7) * 45, Math.sin(a) * 85)); };
  Sim.prototype.teamAim = function (s, aim, tg) { var me = this, b = this.bases[s.team], f = this.fwd(s), tp = null, be = null, bd = 230;
    this.ships.forEach(function (o) { if (o === s || !o.alive || me.ally(o, s)) return; var d = o.p.distanceTo(s.p); if (d < bd && o.p.clone().sub(s.p).normalize().dot(f) > .985) { bd = d; be = o; } }); s.objF = !!be;
    if (s.sh < 32 || s.hull < 30) s.rech = true; else if (s.sh > Math.min(90, s.cap - 3)) s.rech = false;
    if (s.rech && s.flag < 0) tp = this.dockPoint(b, s.p); else if (this.mode === 'ctf') tp = this.ctfGoal(s, b);
    if (!tp) return; s.obj = 1; aim.copy(tp).sub(s.p); s.objD = aim.length(); };
  // ---- snapshots: cf = [mode 0 ffa / 1 tdm / 2 ctf, teams, caps to win, winner (-1 none, -2 draw), score per team...]
  Sim.prototype.cfSnap = function () { return [this.mode === 'ctf' ? 2 : this.nt ? 1 : 0, this.nt, BASE.CAPS, this.win].concat(this.sc); };
  Sim.prototype.baseSnap = function () { return this.bases.map(function (b) { return [b.team, r1(b.p.x), r1(b.p.y), r1(b.p.z), r3(b.q.x), r3(b.q.y), r3(b.q.z), r3(b.q.w), Math.round(b.glow * 100)]; }); };
  Sim.prototype.flagSnap = function () { return this.flags.map(function (f) { return [f.team, f.st, r1(f.p.x), r1(f.p.y), r1(f.p.z), f.car ? f.car.id : 0, f.st === 2 ? Math.round(f.t / BASE.T * 100) : 0, Math.round(f.aura * 100)]; }); };
  // same data for local viewers (the host phone / the TV), in the shape the view reads
  Sim.prototype.teamState = function () { var me = this; return { cf: { mode: this.mode, nt: this.nt, cap: BASE.CAPS, win: this.win, sc: this.sc.slice() },
    bases: this.bases.map(function (b) { return { team: b.team, p: b.p, q: b.q, glow: b.glow }; }),
    flags: this.flags.map(function (f) { return { team: f.team, s: f.st, p: f.p, car: f.car ? f.car.id : 0, t: f.st === 2 ? f.t / BASE.T : 0, aura: f.aura }; }) }; };
  root.Orbit = { BASE: BASE, TCOL: TCOL, TNAME: TNAME, normSetup: normSetup, Sim: Sim, C: C, field: field, COLS: COLS, HULLS: HULLS, GUNS: GUNS, ENG: ENG, LONG: LONG, EN: EN, stats: stats, randLo: randLo, VER: 'v0.24', TUR: TUR, SCAP: SCAP, HEAT: HEAT, BMAG: BMAG, OC: OC, TH: TH, ST: ST, lock: lock, AS: AS, WP: WP, PK: PK, RK: RK, PKC: PKC };
})(window);
