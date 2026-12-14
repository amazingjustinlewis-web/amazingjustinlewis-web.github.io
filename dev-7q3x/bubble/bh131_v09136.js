/* v0.9.131:
   1 glove debug counter: counts sim glove catches (st.g130 serial) and all 'glove' events; window.__BH131.glove().
   2 goalie clip registry: starfish, pad-down L/R and snap glove registered in B.GKCLIPS (practice buttons come from the registry).
   3 skip-replay votes over the table connection: a phone sends {t:'rskip131'}; the table (host pad or TV) records the voter in sim.skv131 and
     every device reads it back from the snapshot stream (st.skv131). Skip when all connected phones have voted (CPU agrees in solo).
   4 end-game deck debug. */
(function (root) {
  var B = root.Bubble, D = document; if (!B) return;
  var Q = String(location.search || ''); function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F131 = B.F131 || {}; if (F.skipnet == null) F.skipnet = qn('skipnet', 1);
  var LG = F.log = F.log || {}; var X = root.__BH131 = { log: LG };
  // ---------- sim side: vote relay ----------
  var S = B.Sim && B.Sim.prototype;
  if (S && !S._v131) { S._v131 = 1;
    var oIn = S.input;
    S.input = function (team, m, hand) {
      if (m && m.t === 'rskip131') { var V = this.skv131 || (this.skv131 = [0, {}]); if (m.s !== V[0]) { V[0] = m.s; V[1] = {}; } V[1]['h' + (hand == null ? team : hand)] = 1; LG.votesIn = (LG.votesIn || 0) + 1; return; }
      return oIn.apply(this, arguments); };
    var oSnap = S.snap;
    S.snap = function () { var o = oSnap.apply(this, arguments); if (this.skv131) o.skv131 = [this.skv131[0], Object.keys(this.skv131[1]).length]; return o; };
  }
  // ---------- view side ----------
  var R3 = root.Bubble3D;
  function isClient() { try { return !!(root.BHP && root.BHP.pad && !root.BHP.sim); } catch (e) { return false; } }
  function hostObj() { try { return (root.BHP && root.BHP.host) || root.BHT || null; } catch (e) { return null; } }
  function phones() { var h = hostObj(); if (!h || !h.players) return 1; var p = h.players, n = Array.isArray(p) ? p.length : Object.keys(p).length; return Math.max(1, n + (root.BHP && root.BHP.host ? 1 : 0)); }
  X.phones = phones; X.client = isClient;
  var lastSt = null;
  function install() {
    if (!R3 || !R3.prototype.render) return false; if (R3.prototype._bh131) return true; R3.prototype._bh131 = 1;
    var oR = R3.prototype.render;
    R3.prototype.render = function (st, dt, opt) {
      var r = oR.apply(this, arguments);
      try { if (st) { lastSt = st;
          if (st.ev === 'glove' && this._ev131 !== 'glove') LG.gloveEv = (LG.gloveEv || 0) + 1; this._ev131 = st.ev;
          var g = st.g130; if (g && this._g131 !== g[0]) { this._g131 = g[0]; LG.gloveNew = (LG.gloveNew || 0) + 1; }
          netTick(this, st); } } catch (e) { if (!LG.err) LG.err = String(e); }
      return r; };
    return true;
  }
  if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 100) clearInterval(iv); }, 100); }
  X.glove = function () { return { newRule: LG.gloveNew || 0, gloveEvents: LG.gloveEv || 0, sim: B.F130 && B.F130.log }; };

  // ---------- 3. skip votes ----------
  var NV = { serial: 0, mine: 0, cur: null };
  function sendVote() {
    NV.serial = (NV.serial % 999) + 1;
    var sim = root.BHP && root.BHP.sim;
    if (sim) { sim.input(0, { t: 'rskip131', s: NV.serial }, 0); LG.voteLocal = (LG.voteLocal || 0) + 1; return; }
    var c = root.BHP && root.BHP.pad; if (c && c.send) { try { c.send({ t: 'rskip131', s: NV.serial }); LG.voteSent = (LG.voteSent || 0) + 1; } catch (e) { } }
  }
  function remoteVotes() { var s = lastSt && lastSt.skv131; return s ? s[1] : 0; }
  X.sendVote = sendVote; X.votes = NV;
  function netTick(v, st) {
    if (!(F.skipnet > 0) || !B.replay130) return; var O = v._ov, RP = B.replay130.state; if (!O || O.phase === 'gone' || O.mode === 'montage') { NV.cur = null; return; }
    if (NV.cur !== O) { NV.cur = O; NV.mine = 0; NV.base = st.skv131 ? st.skv131[0] : 0; NV.baseN = remoteVotes(); }
    var need = phones(); if (need < 2) return;               // solo: local vote is enough (130 behaviour)
    var got = remoteVotes(); if (NV.mine && got < 1) got = 1;
    var btn = D.querySelector('#rp130bar button');
    if (got >= need) { if (!NV.done) { NV.done = 1; RP.force = 1; var sk = D.getElementById('ov118skip'); if (sk) sk.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); LG.skipAll = (LG.skipAll || 0) + 1; } }
    else if (btn && NV.mine) btn.textContent = 'SKIP VOTED ' + Math.max(1, got) + '/' + need;
    if (NV.cur !== O) NV.done = 0;
  }
  // intercept the local Skip button: in multiplayer, send the vote instead of skipping right away
  D.addEventListener('click', function (e) {
    var t = e.target; if (!(F.skipnet > 0) || !t || !t.closest || !t.closest('#rp130bar button')) return;
    var need = phones(); if (need < 2 && !isClient()) return;
    e.stopImmediatePropagation(); e.preventDefault(); NV.mine = 1; sendVote();
    var btn = t.closest('button'); if (btn) btn.textContent = 'SKIP VOTED 1/' + Math.max(2, need);
  }, true);

  // ---------- 2. registry ----------
  function reg() {
    var R = B.GKCLIPS; if (!R) return false;
    if (!B.gkMovePlay127 && !(root.BH994 && root.BH994.snapPlay)) return false;
    if (B.gkMovePlay127) {
      R.add({ name: 'starfish', label: 'Starfish jump', play: function (v, team) { B.gkMovePlay127('star', 'L', team == null ? -1 : team); } });
      R.add({ name: 'paddownL', label: 'Pad-down low (L)', play: function (v, team) { B.gkMovePlay127('pad', 'L', team == null ? -1 : team); } });
      R.add({ name: 'paddownR', label: 'Pad-down low (R)', play: function (v, team) { B.gkMovePlay127('pad', 'R', team == null ? -1 : team); } });
    }
    if (root.BH994 && root.BH994.snapPlay) {
      R.add({ name: 'snapL', label: 'Snap glove (L)', play: function (v, team) { root.BH994.snapPlay(team == null ? -1 : team, 1, 'L'); } });
      R.add({ name: 'snapR', label: 'Snap glove (R)', play: function (v, team) { root.BH994.snapPlay(team == null ? -1 : team, 1, 'R'); } });
    }
    LG.clips = R.list.map(function (c) { return c.name; }); return true;
  }
  var rn = 0, ri = setInterval(function () { if (reg() || ++rn > 60) clearInterval(ri); }, 250);

  // debug badge (?dbg131=1)
  if (/[?&]dbg131=1/.test(Q)) { setInterval(function () { var d = D.getElementById('dbg131'); if (!d) { d = D.createElement('div'); d.id = 'dbg131'; d.style.cssText = 'position:fixed;left:4px;bottom:4px;z-index:99;font:11px monospace;color:#0f0;background:#000a;padding:2px 5px;pointer-events:none'; D.body.appendChild(d); }
      var L = (B.F130 && B.F130.log) || {}; d.textContent = 'glove ' + (L.glove || 0) + ' ev ' + (LG.gloveEv || 0) + ' high ' + (L.gloveHigh || 0) + ' reach ' + (L.gloveReach || 0) + ' phones ' + phones() + (isClient() ? ' client' : ''); }, 500); }
})(window);

/* v0.9.131 item 15 name flow:
   - profile display name pre-fills the per-game name field (#kname) when it is empty or still the default; the field stays editable.
   - leaderboard posts use the profile name (Acct.myName wrapped).
   - at game end, guests (no profile) get "Post score to global leaderboard" and "Save clip"; either opens profile creation (the profile panel). */
(function () {
  var root = window, B = root.Bubble, D = document; if (!B) return; var F = B.F131 = B.F131 || {}; var LG = F.log = F.log || {};
  var Q = String(location.search || ''); if (F.nameflow == null) F.nameflow = /[?&]nameflow=0/.test(Q) ? 0 : 1;
  function prof() { try { return JSON.parse(localStorage.getItem('ztp:profile') || 'null') || null; } catch (e) { return null; } }
  function pname() { var p = prof(); var n = (p && p.name) || ''; try { n = n || localStorage.getItem('ztp:dname') || ''; n = n.replace(/^"|"$/g, ''); } catch (e) { } return String(n || '').trim(); }
  function hasProfile() { var p = prof(); return !!(p && (p.name || p.initials)); }
  // prefill
  var edited = false;
  function prefill() { if (!(F.nameflow > 0) || edited) return; var k = D.getElementById('kname'); if (!k || k._pf131) return; var n = pname(); if (!n) return;
    var cur = (k.value || '').trim(); if (!cur || /^(player|host|you|guest)$/i.test(cur) || cur === (localStorage.getItem('ztp-mini-name') || '')) { k.value = n.slice(0, 12); k._pf131 = 1; LG.prefill = (LG.prefill || 0) + 1; }
    k.addEventListener('input', function () { edited = true; }); }
  setInterval(prefill, 700);
  // leaderboard name
  var tries = 0, ai = setInterval(function () { if (++tries > 60) clearInterval(ai); var A = root.Acct; if (!A || !A.myName || A._mn131) return; A._mn131 = 1; var o = A.myName;
    A.myName = function (fb) { var n = pname(); if (F.nameflow > 0 && n) return n; return o.apply(this, arguments); }; clearInterval(ai); }, 250);
  // end-of-game guest buttons
  function openProfile() { var chip = D.getElementById('ztpChip'); if (chip) { chip.click(); LG.profileOpened = (LG.profileOpened || 0) + 1; return true; } return false; }
  function over() { try { var s = root.BHP && root.BHP.sim; if (s && s.over >= 0) return true; } catch (e) { } var v = B._r3; return !!(v && v._lastOv131); }
  var box = null;
  function guestTick() {
    if (!(F.nameflow > 0) || !/pad/.test(location.pathname)) return;
    var s = root.BHP && root.BHP.sim, isOver = !!(s && s.over >= 0);
    if (isOver && !hasProfile()) { if (!box) { box = D.createElement('div'); box.id = 'guest131';
        box.style.cssText = 'position:fixed;left:5vw;right:5vw;bottom:calc(env(safe-area-inset-bottom,0px) + 70px);z-index:72;display:flex;flex-direction:column;gap:8px;align-items:center';
        [['Post score to global leaderboard', 'post'], ['Save clip', 'clip']].forEach(function (x) { var b = D.createElement('button'); b.type = 'button'; b.textContent = x[0]; b.dataset.k = x[1];
          b.style.cssText = 'font:800 15px system-ui;padding:11px 18px;border-radius:14px;border:0;background:' + (x[1] === 'post' ? '#ffc83a' : '#1f6fd8') + ';color:' + (x[1] === 'post' ? '#211' : '#fff') + ';min-width:78%';
          b.addEventListener('click', function (e) { e.stopPropagation(); LG['guest_' + x[1]] = (LG['guest_' + x[1]] || 0) + 1; try { sessionStorage.setItem('bh-guest131', x[1]); } catch (y) { } openProfile(); box.style.display = 'none'; });
          box.appendChild(b); });
        var h = D.createElement('div'); h.style.cssText = 'font:600 11px system-ui;color:#fff;opacity:.75'; h.textContent = 'Make a profile to post scores and save clips'; box.appendChild(h);
        D.body.appendChild(box); }
      if (box.style.display === 'none' && !box._hid) { } else box.style.display = 'flex';
    } else if (box) box.style.display = 'none';
  }
  setInterval(guestTick, 600);
})();
