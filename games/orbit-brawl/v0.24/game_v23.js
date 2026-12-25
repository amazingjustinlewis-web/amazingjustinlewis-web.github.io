/* ORBIT BRAWL v0.23 (game_v23: state carries the shield cap + base turret bolts; was game_v22: "oc" overcook messages from phones, state carries MG heat + bomb magazine; was game_v21: o.setup = { mode: 'battle'|'ctf', teams: 0|2|3|4, ships } picks the match (next(setup) / setSetup(setup) change it between rounds); state carries team scores, bases and flags; was game_v20: 'lkp' lock-progress messages from phones, state carries the threat list; was game_v18: bomb messages carry a lock target; state adds rocks/pickups/weapon). Based on game_v08 (loadout + long escape messages) - host loop (runs on the TV, or on the phone when playing on a phone). Owns the sim, players, bots and rounds. */
(function (root) {
  'use strict';
  function Game(o) {
    var g = this; this.o = o || {}; this.setup = root.Orbit.normSetup(o.setup); this.sim = new root.Orbit.Sim(null, this.setup); this.byKey = {}; this.sendT = 0; this.endT = 0; this.round = 1;
    this.sim.fill();
    if (o.net !== false) this.host = root.Kit.host({ max: root.Orbit.C.MAX - (o.localName ? 1 : 0),
      onJoin: function (p) { var s = g.byKey[p.id]; if (!s || g.sim.ships.indexOf(s) < 0) { s = g.byKey[p.id] = g.sim.add({ key: p.id, name: p.name }); g.sim.fill(); }
        s.name = p.name; g.sim.lastFull = -9; g.host.send(p, { t: 'you', ship: s.id }); root.Kit.phase('play'); if (o.onJoin) o.onJoin(p, s); },
      onLeave: function (p) { var s = g.byKey[p.id]; if (s) { g.sim.remove(s); delete g.byKey[p.id]; g.sim.fill(); } },
      onMsg: function (p, m) { var s = g.byKey[p.id]; if (!s) return; if (m.t === 'in') { var a = m.a || []; s.inp.tx = +a[0] || 0; s.inp.tz = +a[1] || 0; s.inp.p = +a[2] || 0; s.inp.y = +a[3] || 0; s.inp.r = +a[4] || 0; s.inp.fire = !!m.f; }
        else if (m.t === 'bomb') g.sim.bomb(s, +m.c || 0, m.lk && typeof m.lk === 'object' ? { ty: String(m.lk.ty), id: +m.lk.id || 0, k: +m.lk.k || 0 } : null); else if (m.t === 'lkp') g.sim.lockMsg(s, String(m.ty || ''), +m.id || 0, +m.p || 0); else if (m.t === 'oc') g.sim.overcook(s, +m.d || 0); else if (m.t === 'man') g.sim.maneuver(s, +m.k || 0); else if (m.t === 'lman') g.sim.longMan(s, +m.k || 0, !!m.on); else if (m.t === 'lo' && m.lo) { s.lo0 = m.lo; g.sim.setLo(s, m.lo); } } });
    if (o.localName) { this.me = this.sim.add({ key: 'me', name: o.localName, lo: o.lo }); this.me.lo0 = o.lo; this.sim.fill(); }
  }
  Game.prototype.humans = function () { return this.sim.ships.filter(function (s) { return !s.bot; }).length; };
  Game.prototype.step = function (dt) {
    var sim = this.sim, o = this.o, acc = (this.acc || 0) + dt, h = 1 / 60;
    while (acc >= h) { acc -= h; sim.step(h); var ev = sim.ev; sim.ev = []; if (o.onEv) ev.forEach(function (e) { o.onEv(e); }); }
    this.acc = acc;
    if (sim.over) { this.endT += dt; if (this.endT > (o.endHold || 12) && !o.holdEnd) this.next(); }
    if (this.host) { this.sendT += dt; if (this.sendT >= .05) { this.sendT = 0; var snap = sim.snap(); this.host.all(snap); } }
  };
  Game.prototype.setSetup = function (setup) { this.pendingSetup = root.Orbit.normSetup(setup); };   // applies at the next round
  Game.prototype.next = function (setup) {   // new round, same pilots (optionally a new match setup)
    if (setup) this.pendingSetup = root.Orbit.normSetup(setup); if (this.pendingSetup) { this.setup = this.pendingSetup; this.pendingSetup = null; }
    var old = this.sim, sim = this.sim = new root.Orbit.Sim(null, this.setup), map = {}, g = this; this.endT = 0; this.round++;
    old.ships.filter(function (s) { return !s.bot; }).forEach(function (s) { var n = sim.add({ key: s.key, name: s.name, lo: s.lo0 || s.lo }); n.lo0 = s.lo0; map[s.id] = n; if (s === g.me) g.me = n; });
    Object.keys(this.byKey).forEach(function (k) { var n = map[g.byKey[k].id]; if (n) g.byKey[k] = n; });
    sim.fill();
    if (this.host) this.host.players.forEach(function (p) { var s = g.byKey[p.id]; if (s) g.host.send(p, { t: 'you', ship: s.id }); });
    if (this.o.onRound) this.o.onRound();
  };
  Game.prototype.state = function () { var sim = this.sim, ts = sim.teamState(); return { seed: sim.seed, time: Math.ceil(sim.time), over: sim.over, feed: sim.feed,
    ships: sim.ships.map(function (s) { return { id: s.id, p: s.p, q: s.q, v: s.v, col: s.col, name: s.name, alive: s.alive, sh: s.sh, hull: s.hull, k: s.k, d: s.d, bot: s.bot, hit: s.hitT < .25, sec: s.sec, hs: s.hitSec == null ? -1 : s.hitSec, man: s.man ? s.man.k : -1, killer: s.killer || 0, launch: sim.t - (s.spawnT || -9) < .9, cdLeft: Math.max(0, (s.manCD || 0) - sim.t), en: s.en, lman: s.lman ? s.lman.k : -1, lo: s.lo, lcd: Math.max(0, (s.lmanCD || 0) - sim.t), wp: s.wp ? s.wp.k : 0, ammo: s.wp ? s.wp.ammo : 0, bmp: sim.t - (s.bumpT || -9) < .3 ? (s.bumpK || 0) : 0, team: s.team, car: s.flag, dock: sim.t - (s.dockT || -9) < .25, heat: s.heat || 0, oh: !!s.oh, bmag: s.bmag == null ? 3 : s.bmag, cap: s.cap == null ? 100 : Math.round(s.cap) }; }),
    bul: sim.bul.map(function (b) { return [b.p.x, b.p.y, b.p.z, b.v.x, b.v.y, b.v.z]; }), bombs: sim.bombList(), rocks: sim.rockList(), pk: sim.pkList(),
    fx: sim.fx.map(function (f) { return [f.k, f.x, f.y, f.z, f.r, f.t, f.life, f.col]; }), th: sim.thSnap(), tb: sim.tb.length ? sim.tbSnap() : [], cf: ts.cf, bases: ts.bases, flags: ts.flags }; };
  root.OrbitGame = Game;
})(window);
