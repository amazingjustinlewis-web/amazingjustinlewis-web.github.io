/* v0.9.136 goalie SLAP CLEAR playback (view side) + registry + practice button.
   Plays anim/goalie_v02/goalie_slap_v09136.json (24 f @ 24 fps) on the goalie of team st.sl136[1] when the serial st.sl136[0] changes
   (sim side, sim_v09136.js). Blends in over 3 frames, blends out over the last 4 frames (f21-24, "blend out any time after impact").
   Practice: Bubble.slapPlay136(team) plays it on a goalie. Cost: only while a clip is playing, ~63 bones. */
(function (root) {
  var D = root.document, B = root.Bubble, T = root.THREE; if (!B || !T || B._bh136) return; B._bh136 = 1;
  var LG = B.log136 = B.log136 || {};
  var MV = null, NAMES = null, NB = 0;
  fetch('anim/goalie_v02/goalie_slap_v09136.json?b=9136').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) { if (j && j.slap) { MV = j; NAMES = j.bones; NB = NAMES.length; } });
  function nlerp(a, b, u, out) { for (var o = 0; o < a.length; o += 7) { var d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -1 : 1, x = 0, q;
      for (q = 0; q < 4; q++) { out[o + q] = a[o + q] + (s * b[o + q] - a[o + q]) * u; x += out[o + q] * out[o + q]; } x = 1 / Math.sqrt(x || 1); for (q = 0; q < 4; q++) out[o + q] *= x;
      for (q = 4; q < 7; q++) out[o + q] = a[o + q] + (b[o + q] - a[o + q]) * u; } return out; }
  var _q = null;
  B.slapPlay136 = function (team) { B._slapReq136 = { t: team == null ? -1 : team }; };
  function tick(v, st, dt) {
    if (!MV || !v.pl) return; if (!_q) _q = new T.Quaternion();
    var seen = v._sl136 || (v._sl136 = { n: -1, act: {} });
    var ev = st && st.sl136;
    if (ev && ev[0] !== seen.n) { if (seen.n >= 0 || ev[0] === 1) { for (var tt = 0; tt < 2; tt++) if (ev[1] < 0 || ev[1] === tt) seen.act[tt] = { e: 0 }; } seen.n = ev[0]; }
    if (B._slapReq136) { var rq = B._slapReq136; B._slapReq136 = null; for (var t2 = 0; t2 < 2; t2++) if (rq.t < 0 || rq.t === t2) seen.act[t2] = { e: 0 }; LG.prac = (LG.prac || 0) + 1; }
    var C = MV.slap.frames, n = C.length;
    for (var t = 0; t < 2; t++) { var A = seen.act[t]; if (!A) continue; var i = t * 6, p = v.pl[i], k = p && p.userData && p.userData.sk;
      A.e += dt; var fi = 1 + A.e * 24;
      if (fi >= n || !k || !k.gk || !k.gk.b) { delete seen.act[t]; continue; }
      var w = Math.min(1, (fi - 1) / 3 + .34); if (fi > n - 4) w = Math.min(w, Math.max(0, (n - fi) / 4));
      var cur = A.buf || (A.buf = new Float32Array(NB * 7)), f = Math.max(0, Math.min(n - 1, fi - 1)), i0 = Math.floor(f); nlerp(C[i0], C[Math.min(n - 1, i0 + 1)], f - i0, cur);
      var g = k.gk;
      for (var bi = 0, o = 0; bi < NB; bi++, o += 7) { var b = g.b[NAMES[bi]]; if (!b) continue; _q.set(cur[o], cur[o + 1], cur[o + 2], cur[o + 3]); if (b.quaternion.dot(_q) < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); b.quaternion.slerp(_q, w);
        b.position.set(b.position.x + (cur[o + 4] - b.position.x) * w, b.position.y + (cur[o + 5] - b.position.y) * w, b.position.z + (cur[o + 6] - b.position.z) * w); }
      k.mm.updateMatrixWorld(true); A.fi = fi; LG.frames = (LG.frames || 0) + 1;
    }
  }
  B.slapTick136 = tick;
  function install() {
    var R3 = root.Bubble3D; if (!R3 || !R3.prototype || !R3.prototype.render) return false; if (R3.prototype._bh136) return true; R3.prototype._bh136 = 1;
    var oR = R3.prototype.render; R3.prototype.render = function (st, dt, opt) { var r = oR.apply(this, arguments);
      try { var t0 = performance.now(); tick(this, st, Math.min(.05, dt || .016)); var c = performance.now() - t0; LG.msAvg = (LG.msAvg || 0) * .98 + c * .02; } catch (e) { if (!LG.viewErr) LG.viewErr = String(e && e.stack || e); }
      return r; };
    return true; }
  if (!install()) { var m = 0, iv = setInterval(function () { if (install() || ++m > 200) clearInterval(iv); }, 50); }
  function reg() { var R = B.GKCLIPS; if (!R || !R.add) return false; R.add({ name: 'slapclear', label: 'Slap clear', play: function (v, team) { B.slapPlay136(team == null ? -1 : team); } }); return true; }
  var rn = 0, ri = setInterval(function () { if (reg() || ++rn > 80) clearInterval(ri); }, 250);
  if (/practice/.test(location.pathname)) { var add = function () { var box = D.getElementById('gm125'); if (!box || D.getElementById('slap136btn')) return;
      var e = D.createElement('button'); e.textContent = 'Slap clear'; e.id = 'slap136btn'; e.style.cssText = 'padding:6px 9px;border-radius:12px;border:1px solid #ffd24a;background:#1a2340;color:#fff;font:700 13px system-ui;margin:3px';
      e.addEventListener('click', function (ev) { ev.stopPropagation(); var v = B._r3 || root.R3, S = v && (v.sim || v.S || (root.BHP && root.BHP.sim));
        if (S && B.slapStart136 && !S.slp136) B.slapStart136(S, 0, 0); else B.slapPlay136(0); });
      box.appendChild(e); };
    setInterval(add, 250); D.addEventListener('click', function () { setTimeout(add, 50); }, true); }
})(window);
