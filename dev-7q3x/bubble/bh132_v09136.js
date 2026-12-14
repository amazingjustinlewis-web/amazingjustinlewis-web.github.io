/* v0.9.132 view layer
   6 jump catch: animation time x 1/?jclen (.7 length -> plays 1/0.7 faster).
   7 procedural foot shuffle on goalies, driven by lateral velocity: ?shuf 1, ?shufamp 1, ?shufspd 1.
   8 net dowel pegs + collars thinned (?pegk .55) so they sit inside the posts.
   9 post paint chips: hard post hits leave small white decals (?postmarks 1), pooled, max ?postmarkmax 8 per post, cleared each game.
   10 head tracking: heads/necks turn toward the puck on top of the animation (?headtrk .15 blend, ?headtrkmax 30 deg, lag ?headlag 50-200 ms random per player).
   Cost: per frame ~12 players x a few trig ops (head), 2 goalies x 4 bones (shuffle); decals are <= 32 small planes total. */
(function (root) {
  var R3 = root.Bubble3D, B = root.Bubble, D = document, T = root.THREE; if (!B) return;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F132 = B.F132 || {};
  var DEF = { jclen: 1, shuf: 1, shufamp: 1, shufspd: 1, pegk: .55, postmarks: 1, postmarkmax: 8, postmarkv: 1.2, headtrk: .15, headtrkmax: 30, headlag: 1 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]); var LG = F.log132 = F.log132 || {};

  function bonesOf(k) { if (k._b132) return k._b132; var bb = k.gk && k.gk.b; if (!bb || !bb.Head) { bb = {}; var rt = k.m || k.mix || null; if (rt) rt.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); if (!bb.Head && k.hp) { } } if (!bb.Head && k._pl132) k._pl132.traverse(function (o) { if (o.name && !bb[o.name]) bb[o.name] = o; }); k._b132 = bb; return bb; }

  // ---------- 9 post marks ----------
  var PM = { pool: [], by: {}, geo: null, mat: null };
  function markGeo(n) { var s = new T.Shape(), r = .004 + Math.random() * .003; for (var i = 0; i < 7; i++) { var a = i / 7 * Math.PI * 2, rr = r * (.6 + Math.random() * .6); var x = Math.cos(a) * rr, y = Math.sin(a) * rr * 1.6; if (i) s.lineTo(x, y); else s.moveTo(x, y); } s.closePath(); return new T.ShapeGeometry(s); }
  function addMark(v, gs, side, y, sp) {
    if (!(F.postmarks > 0) || !T) return; var net = v.nets && v.nets[gs]; if (!net) return;
    var post = net.getObjectByName(side ? 'post_r' : 'post_l'); if (!post) return;
    var key = gs + ':' + side, list = PM.by[key] || (PM.by[key] = []);
    if (list.length >= F.postmarkmax) { var old = list.shift(); old.parent && old.parent.remove(old); old.geometry.dispose(); }
    var m = new T.Mesh(markGeo(), PM.mat || (PM.mat = new T.MeshBasicMaterial({ color: 0xf4f4f4, polygonOffset: true, polygonOffsetFactor: -2 })));
    var pr = .0052; m.position.set(0, Math.max(-.04, Math.min(.04, y || 0)), pr); m.rotation.z = Math.random() * 6.28; m.rotation.y = side ? 0 : 0;
    post.add(m); list.push(m); LG.postMarks = (LG.postMarks || 0) + 1;
  }
  function clearMarks() { for (var key in PM.by) { PM.by[key].forEach(function (m) { m.parent && m.parent.remove(m); m.geometry.dispose(); }); } PM.by = {}; }
  B.postMarks132 = { clear: clearMarks, state: PM };

  // ---------- 8 pegs ----------
  function pegs(v) { if (!v.nets || v._peg132) return; var n = 0; v.nets.forEach(function (net) { net.traverse(function (o) { if (o.name === 'goal_dowel' || o.name === 'goal_dowel_collar') { o.scale.x *= F.pegk; o.scale.z *= F.pegk; n++; } }); }); if (n) { v._peg132 = 1; LG.pegs = n; } }

  function install() {
    if (!R3 || !R3.prototype.render || !T) return false; if (R3.prototype._bh132) return true; R3.prototype._bh132 = 1;
    var oR = R3.prototype.render;
    var _v1 = new T.Vector3(), _v2 = new T.Vector3(), _q = new T.Quaternion(), _m = new T.Matrix4(), _ax = new T.Vector3();
    function turnBone(k, b, yaw, pitch, w) { if (!b || !b.parent || !w) return; b.parent.updateMatrixWorld(true);
      _m.copy(k.mm.matrixWorld).invert().multiply(b.parent.matrixWorld); var pq = new T.Quaternion().setFromRotationMatrix(_m);
      var add = new T.Quaternion().setFromAxisAngle(_ax.set(0, 1, 0), yaw * w).multiply(new T.Quaternion().setFromAxisAngle(_v1.set(-1, 0, 0), pitch * w));
      b.quaternion.premultiply(pq.clone().invert().multiply(add).multiply(pq)); }

    // 6 jump catch speed
    if (R3.prototype.hcatch) { var oH = R3.prototype.hcatch; R3.prototype.hcatch = function (st, dt) { var k = F.jclen > 0 ? 1 / F.jclen : 1; return oH.call(this, st, (dt || 0) * k); /* skater jump: jclen default 1 = 131 behaviour */ }; }

    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try {
        var v = this, rd = Math.min(.05, dt || .016); if (!v.pl || !st) return r;
        pegs(v);
        // new game -> clear marks
        var sc = st.sc ? st.sc[0] + st.sc[1] : 0; if (v._sc132 != null && sc < v._sc132) clearMarks(); v._sc132 = sc;
        // post hits
        if (st.ev === 'post' && v._pev132 !== 'post') { var gs = st.p[1] < 1 ? 0 : 1; /* nearest goal end */ gs = Math.abs(st.p[1] - (B.GY || .128)) < Math.abs(st.p[1] - ((B.L || 2) - (B.GY || .128))) ? 0 : 1;
          var sp = st.pv ? Math.hypot(st.pv[0], st.pv[1]) : 2; if (sp >= F.postmarkv) addMark(v, gs, st.p[0] > .5 ? 1 : 0, (st.z || 0) - .04, sp); }
        v._pev132 = st.ev;
        var pk = v.puck; if (!pk) return r;
        for (var i = 0; i < v.pl.length && i < 12; i++) { var p = v.pl[i], k = p && p.userData.sk; if (!k || !(k.mm || k.m) || k.pegged) continue;
          k._pl132 = p; k.mm = k.mm || k.m; var bb = bonesOf(k), isG = B.TR[i] && B.TR[i].k === 'G';
          // ---------- 10 head tracking ----------
          if (F.headtrk > 0 && bb.Head && !v.rep) {
            var H = k._h132 || (k._h132 = { lag: .05 + Math.random() * .15, buf: [], yaw: 0, pt: 0 });
            k.mm.updateMatrixWorld(true); pk.getWorldPosition(_v1); k.mm.worldToLocal(_v1); bb.Head.getWorldPosition(_v2); k.mm.worldToLocal(_v2); _v1.sub(_v2);
            var yw = Math.atan2(_v1.x, _v1.z), pt = Math.atan2(_v1.y, Math.hypot(_v1.x, _v1.z)), mx = F.headtrkmax * Math.PI / 180, mg = Math.hypot(yw, pt);
            if (mg > mx) { yw *= mx / mg; pt *= mx / mg; }
            H.buf.push([rd, yw, pt]); var acc = 0, tgt = null, lag = F.headlag > 0 ? H.lag : 0;
            for (var j = H.buf.length - 1; j >= 0; j--) { acc += H.buf[j][0]; if (acc >= lag) { tgt = H.buf[j]; break; } }
            while (H.buf.length > 2 && H.buf.length > 30) H.buf.shift();
            if (tgt) { var e = 1 - Math.exp(-rd * 10); H.yaw += (tgt[1] - H.yaw) * e; H.pt += (tgt[2] - H.pt) * e; }
            var w = F.headtrk; turnBone(k, bb.Neck, H.yaw, H.pt, w * .4); turnBone(k, bb.Head, H.yaw, H.pt, w * .6); LG.head = (LG.head || 0) + 1;
          }
          // ---------- 7 shuffle ----------
          if (isG && F.shuf > 0 && bb.Foot_L && bb.Thigh_L && !v.rep) {
            var S = k._s132 || (k._s132 = { px: null, vx: 0, ph: 0, face: 0 });
            var x = k.mm.position.x /* unused */ , wp = new T.Vector3(); k.mm.getWorldPosition(wp);
            var cur = st.u ? st.u[i] : 0;
            if (S.pu == null) S.pu = cur; var vel = (cur - S.pu) / Math.max(1e-3, rd); S.pu = cur; S.vx += (vel - S.vx) * (1 - Math.exp(-rd * 12));
            var sp2 = Math.abs(S.vx), amp = F.shufamp;
            if (sp2 > .02) { var freq = (1.5 + Math.min(6, sp2 * 6)) * F.shufspd; S.ph += rd * freq * Math.PI * 2; }
            var a = Math.min(1, sp2 / .6) * amp, sw = Math.sin(S.ph);
            // direction of travel along the track: lead foot slides toward travel, back foot pushes
            var dirS = S.vx >= 0 ? 1 : -1;
            var lead = dirS > 0 ? 'R' : 'L', back = dirS > 0 ? 'L' : 'R';
            // backward? compare travel with facing: model faces +Z; use sign of facing vs world - approximate by goalie always facing out; treat "backward" when moving away from centre toward his net is unknown -> use slow rule
            var tl = bb['Thigh_' + lead], tb = bb['Thigh_' + back];
            if (a > .01) {
              tl.rotateZ(dirS * .10 * a * Math.max(0, sw)); tl.rotateX(.06 * a * Math.max(0, sw));
              tb.rotateX(-.12 * a * Math.max(0, -sw)); tb.rotateZ(-dirS * .04 * a * Math.max(0, -sw));
              LG.shuf = (LG.shuf || 0) + 1;
            } else if (Math.abs(vel) < .02) { /* idle: nothing */ }
            // turns / direction changes: small wiggles
            if (S.pd != null && S.pd !== dirS && sp2 > .01) S.wig = .25; S.pd = dirS;
            if (S.wig > 0) { S.wig -= rd; var ww = Math.sin(S.wig * 40) * .05 * amp; bb.Foot_L.rotateY(ww); bb.Foot_R.rotateY(-ww); }
          }
        }
      } catch (e) { if (!LG.err) LG.err = String(e); }
      return r;
    };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
})(window);

/* v0.9.133: goalie jump catch = the starfish jump clip. Whole animation ~70% of its length (?gjlen .7 -> plays 1/0.7 faster), hang at the top ?gjhang frames (default 2). Skater jump catch restored to 131 (jclen 1, jhang 4). */
(function () { var B = window.Bubble; if (!B) return; var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F133 = B.F133 || {}; if (F.gjlen == null) F.gjlen = qn('gjlen', .7); if (F.gjhang == null) F.gjhang = qn('gjhang', 2); })();
