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
