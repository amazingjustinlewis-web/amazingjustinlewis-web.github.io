/* v0.9.122 goalie clips (anim/goalie_v02/goalie_snap_v09122.json, exported from temp copies of his two new .blend files):
   1. BREATHING READY: IntenseIntimidatingReady__Center__v01 f1-59 replaces the ready loop the goalie layer idles in (it already blends in/out of every
      save / hit / lunge and runs wherever he is, in or out of the net). ?gbreath = breathing intensity (scales each frame's offset from the loop's mean pose; 0 = still, 1 = as keyed).
   2. SNAP GLOVE SAVE (LeftMid): f1 = ready, f1-3 twist-and-snap (f3 = contact), caught branch f9 caught / f15 settle / f20 look at glove / f26 toss / f30 ready.
      Trigger: an inbound puck predicted to arrive glove-side, upper-middle, close to his body. Contact = puck within ?gcatchr metres of the Hand_L glove point during f2-f4.
      Caught (the sim gives the goalie the puck within a few frames of contact): puck pinned to the glove until the f26 toss, clip plays to f30 and blends out.
      Missed: ?gmissfr follow-through frames past f3, then a ?gmissbl-frame blend into whatever the layer underneath is doing.
      ?gsnapspd: speed of f1-f3 (1 = keyed 3 frames to contact at 24 fps = 125 ms; 1.5 = 2 frames = 83 ms). ?gsnapbl: blend-in frames into f1.
      RECOIL (additive, on top of any blend): Hand_L rolls back on the wrist (?grec rad) and LowerArm_L takes a small knock along the impact direction (?grecarm rad), over ?grecfr frames.
      Mirror for the blocker side: ?gsnapr=1 (default 0: Hand_R carries the blocker + CTRL_stick, so a mirrored "glove" catch would catch with the blocker).
   No control objects: the glove point is the Hand_L bone world matrix x gloveLocal (same offset as the High Lunge).
   Cost: one extra 63-bone pose mix + write only while a snap clip plays (~0.5 s, about 0.05 ms/frame); breathing = the existing ready lookup (no extra cost),
   re-scaled only when the dial changes; trigger test = a few vector ops per goalie per frame. JSON ~320 KB, loaded once. */
(function (root) {
  'use strict';
  var R3 = root.Bubble3D, B = root.Bubble, API = root.BH994; if (!R3 || !API || !API.on || R3.prototype._gks122) return; R3.prototype._gks122 = 1;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }
  var F = B.F122 = { gbreath: qn('gbreath', 1), gsnap: qn('gsnap', 1), gsnapspd: qn('gsnapspd', 1), gsnapbl: qn('gsnapbl', 1), gcatchr: qn('gcatchr', .3), gmissfr: qn('gmissfr', 2), gmissbl: qn('gmissbl', 4),
    grec: qn('grec', .5), grecarm: qn('grecarm', .2), grecfr: qn('grecfr', 5), gsnapr: qn('gsnapr', 0), log: { start: 0, contact: 0, caught: 0, miss: 0, toss: 0 } };
  var D = null, NB = 0, NAMES = null, readyRaw = null, breathK = null, mean = null;
  fetch('anim/goalie_v02/goalie_snap_v09122.json?b=9122').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) { if (!j || !j.snap) return; D = API.snap122 = j; NAMES = j.bones; NB = NAMES.length; readyRaw = j.ready; });
  function nlerp(a, b, u, out) { for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, x = 0, k;
      for (k = 0; k < 4; k++) { out[o + k] = a[o + k] + (s * b[o + k] - a[o + k]) * u; x += out[o + k] * out[o + k]; } x = 1 / Math.sqrt(x || 1); for (k = 0; k < 4; k++) out[o + k] *= x;
      for (k = 4; k < 7; k++) out[o + k] = a[o + k] + (b[o + k] - a[o + k]) * u; } return out; }
  function applyBreath() {   // ready loop = mean + k x (frame - mean), quats renormalised
    var LIB = API.lib; if (!LIB || !readyRaw || breathK === F.gbreath) return; breathK = F.gbreath; var n = readyRaw.length, L = readyRaw[0].length, i, j;
    if (!mean) { mean = new Float32Array(L); for (i = 0; i < n; i++) for (j = 0; j < L; j++) mean[j] += readyRaw[i][j] / n; }
    LIB.ready = readyRaw.map(function (f) { return Array.from(nlerp(mean, f, breathK, new Float32Array(L))); }); API.breath122 = breathK; }
  function clipPose(C, fi, out) { var n = C.length - 1, f = Math.max(0, Math.min(n, fi - 1)), i0 = Math.floor(f); return nlerp(C[i0], C[Math.min(n, i0 + 1)], f - i0, out); }
  var V = function () { return new THREE.Vector3(); }, _p = V(), _g = V(), _w = V(), _ax = V(), _q = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _qp = new THREE.Quaternion();
  function glovePt(k, side, out) { var b = k.gk.b[side === 'R' ? 'Hand_R' : 'Hand_L']; if (!b) return null; var gl = side === 'R' ? D.snap.gloveLocalR : D.snap.gloveLocal; b.updateWorldMatrix(true, false); out.set(gl[0], gl[1], gl[2]); b.localToWorld(out); return out; }
  API.snapPlay = function (team, caught, side) { API.snapReq = { t: team == null ? -1 : team, caught: caught == null ? 1 : caught, side: side || 'L' }; return true; };
  var oGk = R3.prototype.gkPose;
  R3.prototype.gkPose = function (st, dt) {
    var r = oGk ? oGk.apply(this, arguments) : undefined;
    try { if (!D || !API.lib || !this.pl) return r; applyBreath(); var rd = dt || 0, me = this;
      for (var i = 0; i < this.pl.length; i++) { var k = this.pl[i] && this.pl[i].userData.sk; if (!k || !k.gk || !k.gk.b || !k.mm) continue;
        var g = k.gk, G = g.s122 || (g.s122 = { on: 0, pv: null }), S = g.j994 || {}, team = i < 6 ? 0 : 1, live = !this.rep && st && !st.pg;
        // puck in his model frame (metres) + velocity
        if (this.puck) { k.mm.updateMatrixWorld(true); this.puck.getWorldPosition(_p); k.mm.worldToLocal(_p); } var vx = 0, vy = 0, vz = 0;
        if (G.pv && rd > 1e-4) { vx = (_p.x - G.pv[0]) / rd; vy = (_p.y - G.pv[1]) / rd; vz = (_p.z - G.pv[2]) / rd; } G.pv = [_p.x, _p.y, _p.z];
        var req = API.snapReq && (API.snapReq.t < 0 || API.snapReq.t === team) ? API.snapReq : null;
        if (!G.on && (req || (live && F.gsnap > 0 && st.c !== i && !S.hit && !S.lg && !API.force && vz < -1.5))) {
          var tC = (2 / 24) / Math.max(.3, F.gsnapspd) + F.gsnapbl / 24, tA = req ? 0 : _p.z / -vz, ax = _p.x + vx * tA, ay = _p.y + vy * tA, side = req ? req.side : ax > 0 ? 'L' : 'R';
          var ok = req || (tA > 0 && tA < tC + .06 && Math.abs(ax) > .12 && Math.abs(ax) < .8 && ay > .6 && ay < 1.3 && (side === 'L' || F.gsnapr > 0));
          if (ok) { G.on = 1; G.t = 0; G.side = side; G.fi = 1; G.ph = 'snap'; G.caught = 0; G.contact = 0; G.forced = req ? req.caught : -1; G.w = 0; G.rec = null; G.from = null; G.cf = -1; F.log.start++; API.snapReq = null; }
        }
        if (!G.on) { if (G.pin) G.pin = 0; continue; }
        if (this.rep || k.pegged || (this.ftIdx && this.ftIdx[i] != null)) { G.on = 0; G.pin = 0; continue; }
        G.t += rd; var bl = Math.max(1e-3, F.gsnapbl / 24), C = D.snap[G.side].frames, cw = D.snap.catchWin, wT = 1;
        if (G.ph === 'snap') { G.fi = 1 + Math.max(0, G.t - bl) * 24 * Math.max(.3, F.gsnapspd); G.w = Math.min(1, G.t / bl);
          if (G.fi >= cw[0] && !G.contact) { var gp = glovePt(k, G.side, _g); if (gp) { k.mm.worldToLocal(_w.copy(gp)); var dd = Math.hypot(_w.x - _p.x, _w.y - _p.y, _w.z - _p.z);
              if (dd < F.gcatchr || G.forced >= 0) { G.contact = 1; G.cf = G.fi; F.log.contact++; var vm = Math.hypot(vx, vy, vz) || 1; G.rec = { t: 0, d: G.forced >= 0 ? [0, 0, -1] : [vx / vm, vy / vm, vz / vm] }; } } }
          if (G.contact && !G.caught && (G.forced === 1 || (G.forced < 0 && st && st.c === i))) { G.caught = 1; F.log.caught++; }
          if (G.fi >= 3) { if (G.caught || (G.contact && G.forced < 0 && G.fi < cw[1])) { if (G.caught) { G.ph = 'hold'; G.th = 0; G.pin = 1; } }
            if (!G.caught && G.fi >= cw[1]) { G.ph = 'miss'; G.th = 0; F.log.miss++; } } }
        else if (G.ph === 'hold') { G.th += rd; G.fi = Math.min(30, 3 + G.th * 24); if (G.forced < 0 && st && st.c !== i && G.fi < 26) G.pin = 0; if (G.fi >= 26 && G.pin) { G.pin = 0; F.log.toss++; } if (G.fi >= 27) wT = Math.max(0, (30 - G.fi) / 3); if (G.fi >= 30) G.on = 0; }
        else if (G.ph === 'miss') { G.th += rd; G.fi = Math.min(30, 3 + Math.min(F.gmissfr, G.th * 24)); var mb = Math.max(1, F.gmissbl) / 24, tm = G.th - F.gmissfr / 24; if (tm > 0) wT = Math.max(0, 1 - tm / mb); if (wT <= 0) G.on = 0; }
        var w = Math.min(G.w, wT); API.snapState = API.snapState || []; API.snapState[i] = { ph: G.ph, fi: +G.fi.toFixed(2), w: +w.toFixed(2), caught: G.caught, contact: G.contact, side: G.side };
        if (!G.on) continue;
        var cur = G.buf || (G.buf = new Float32Array(NB * 7)); clipPose(C, G.fi, cur);
        for (var bi = 0, o = 0; bi < NB; bi++, o += 7) { var b = g.b[NAMES[bi]]; if (!b) continue; _q.set(cur[o], cur[o + 1], cur[o + 2], cur[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); b.quaternion.slerp(_q, w);
          b.position.set(b.position.x + (cur[o + 4] - b.position.x) * w, b.position.y + (cur[o + 5] - b.position.y) * w, b.position.z + (cur[o + 6] - b.position.z) * w); }
        // additive recoil on top of whatever is blended
        if (G.rec) { G.rec.t += rd; var T = Math.max(1, F.grecfr) / 24, u = G.rec.t / T; if (u >= 1) G.rec = null; else { var env = Math.sin(Math.PI * u) * (1 - u * .3), sgn = G.side === 'R' ? -1 : 1;
            var hb = g.b[G.side === 'R' ? 'Hand_R' : 'Hand_L']; if (hb) { _q.setFromAxisAngle(_ax.set(1, 0, 0), -F.grec * env * sgn); hb.quaternion.multiply(_q); }
            var la = g.b[G.side === 'R' ? 'LowerArm_R' : 'LowerArm_L']; if (la && la.parent) { _w.set(G.rec.d[0], G.rec.d[1], G.rec.d[2]).transformDirection(k.mm.matrixWorld); _ax.set(0, 1, 0).cross(_w); if (_ax.lengthSq() > 1e-8) { _ax.normalize();
                _qw.setFromAxisAngle(_ax, F.grecarm * env); la.parent.getWorldQuaternion(_qp); _q.copy(_qp).invert().multiply(_qw).multiply(_qp); la.quaternion.premultiply(_q); } } } }
        k.mm.updateMatrixWorld(true);
        API.snapPin = G.pin ? { k: k, side: G.side } : (API.snapPin && API.snapPin.k === k ? null : API.snapPin);
      }
    } catch (e) { if (!API._e122) { API._e122 = String(e); try { console.error('[v0.9.122 gksnap]', e); } catch (e2) { } } }
    return r;
  };
  var oPl = R3.prototype.place; R3.prototype.place = function (st) { var r = oPl ? oPl.apply(this, arguments) : undefined; var P = API.snapPin;
    if (P && D && this.puck && this.G && !this.rep && glovePt(P.k, P.side, _g)) { this.G.worldToLocal(_g); this.puck.position.copy(_g); this.puck.visible = true; } return r; };
  // practice page: buttons for the new clips
  if (/practice/.test(location.pathname)) { var mk = function () { var d = document.createElement('div'); d.id = 'gks122'; d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:40;display:flex;gap:6px;flex-wrap:wrap;font:700 12px system-ui';
      [['Snap glove: catch', function () { API.snapPlay(-1, 1, 'L'); }], ['Snap glove: miss', function () { API.snapPlay(-1, 0, 'L'); }], ['Snap (mirror R)', function () { API.snapPlay(-1, 1, 'R'); }], ['Breathing ready', function () { API.force = API.force === 'ready' ? null : 'ready'; }]].forEach(function (b) {
        var e = document.createElement('button'); e.textContent = b[0]; e.className = 'gks122'; e.style.cssText = 'padding:8px 12px;border-radius:16px;border:2px solid #7dffb0;background:#0b2a1c;color:#7dffb0;cursor:pointer'; e.addEventListener('click', function (ev) { ev.stopPropagation(); b[1](); }); d.appendChild(e); });
      document.body.appendChild(d); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mk); else mk(); }
})(window);
