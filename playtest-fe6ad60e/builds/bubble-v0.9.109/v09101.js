/* v0.9.101 view overlay (main game, TV + phone; loaded after v09100.js; not the practice room):
   - WHISTLE REPLAY: one slow-mo clip of [whistle-3 s, whistle+1 s], started ~1 s after the whistle so the after-frames exist (replaces the best-highlight-clips whistle replay). Respects the replay chip (Off = none).
   - BREATHER: during the whistle (sim.pg) skaters stay relaxed (idle / glide, staggered by the sim) instead of dropping into the faceoff crouch; the crouch comes when the faceoff starts.
   - Bubble.REPHOLD keeps the sim break alive while the replay / period montage plays (TV and phone pages share the sim hook).
   - PERIOD BREAK: best-plays montage (startReel) placeholder instead of the whistle replay. ?wrrate= ?wrdelay= tune the slow-mo. */
(function (root) {
  'use strict';
  var B = root.Bubble, R3 = root.Bubble3D; if (!B || !R3 || /practice/.test(root.location ? root.location.pathname : '')) return;
  var Q = root.location ? root.location.search : '', qn = function (k, d) { var m = new RegExp('[?&]' + k + '=([\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; };
  var WRN = { pre: 3, post: 1, rate: qn('wrrate', .55), delay: qn('wrdelay', 1.0), perReel: qn('perreel', 20), on: !/[?&]whrep=0/.test(Q) }, L = B.L || 2;
  if (R3.HLK && !R3.HLK.wstop) R3.HLK.wstop = [0, 'REPLAY'];
  root.BH101 = { WRN: WRN };
  var oWh = R3.prototype.whRec;
  R3.prototype.whRec = function (st) {
    if (!WRN.on) return oWh.apply(this, arguments);
    var w = st.wh || 0; if (this.whN == null) { this.whN = w; this.whT = this.clock; return; } if (w === this.whN) return; this.whN = w; var t0 = this.clock; this.whT = t0;
    var per = /^(END OF|OVERTIME|FINAL|TIED|SHOOTOUT)/.test(st.msg || '') || st.ev === 'period' || st.ov >= 0;
    if (per) { if (!(st.ov >= 0) && !this.reelOn && (this.hl || []).length >= 2) { this.rep = null; this.wrOn = false; this.wrQ = []; this.wrArm = null; if (this.startReel(WRN.perReel)) return; } this.imStart(st); return; }   // period break: best-plays montage (placeholder)
    if (st.msg === 'FIGHT!' || st.msg === 'GOAL!' || this.reelOn || this.rep) return;
    if (root.BH995 && root.BH995.mode && root.BH995.mode() === 'off') return;
    this.wrArm = { at: t0 + WRN.delay, t0: t0, p: (st.p || [.5, L / 2]).slice() }; };
  function fire(me) { var A = me.wrArm; me.wrArm = null; if (!A || me.rep || me.reelOn) return; var F = (me.hist || []).filter(function (f) { return f.t >= A.t0 - WRN.pre; }); if (F.length < 10) return;
    var W = R3.WR, sv = { pre: W.pre, post: W.post, rate: W.rate }; W.pre = WRN.pre; W.post = WRN.post; W.rate = WRN.rate;
    try { me.rep = me.clipRep({ k: 'wstop', s: 0, F: F, team: A.p[1] < L / 2 ? 0 : 1, t: A.t0, p: A.p }, 'side', false); me.rep.wr = true; me.rep.w101 = 1; } finally { W.pre = sv.pre; W.post = sv.post; W.rate = sv.rate; } }
  var oRen = R3.prototype.render;
  R3.prototype.render = function (st, dt, opt) { B._r3 = this; if (this.wrArm && this.clock >= this.wrArm.at) fire(this); if (this.wrArm && st && (st.pz > 0 && st.pz < 1.4 || !st.pg)) this.wrArm = null; if (this.reelDone && st && !(st.ov >= 0)) this.reelDone = false; return oRen.apply(this, arguments); };
  B.REPHOLD = function () { var r = B._r3; if (!r) return false; var busy = !!(r.wrArm || r.wrBusy() || r.reelOn); if (!busy) { r._hS = 0; return false; } var n = root.performance.now(); r._hS = r._hS || n; return n - r._hS < 26000; };
  var oAv = R3.prototype.avPose;
  if (oAv) R3.prototype.avPose = function (st, dt, chk) { if (st && st.pg && st.pz > 0 && !(st.ov >= 0)) st = Object.assign({}, st, { pz: 0 }); return oAv.call(this, st, dt, chk); };   // relaxed during the whistle, crouch only at the faceoff
})(window);
