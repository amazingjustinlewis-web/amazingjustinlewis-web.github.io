/* RED DEER RICH phone controller v0.8.7 (Red Deer Rich v0.7.18; behaviour identical to polish_pad_v086.js, kept as the versioned last-loaded polish file). Loaded last on controller_v086.html. Includes everything polish_pad_v085.js did:
   1. Once the bottom "Connection lost . room CODE . RECONNECT" bar (#rdrLostBar) is up, the older "Still connecting..." help panel (#netHelp) stays hidden (body.rdr-lost).
   2. body.rdr-lobby-pad lets the CSS keep the faint ZTPNet pill clear of the lobby rows.
   New in v0.8.6:
   3. SMACK is off: #smackPad is removed whenever it shows up (controller_smack_v079.js is no longer loaded; the pad itself is mounted by controller_tv077.js).
   4. The ZTPInvite button lives inside the game header while a game is on screen (so it can never sit on top of the cash amount) and goes back to its own corner in the lobby.
   5. body.rdr-ingame / body.rdr-dealmode / body.rdr-portrait classes drive the portrait scaling and the compact header while a deal is being built. */
(function (w) {
  'use strict';
  var D = w.document;
  function lostUp() {
    var el = D.getElementById('rdrLostBar');
    return !!(el && !el.hidden && w.getComputedStyle(el).display !== 'none');
  }
  function lobbyUp() {
    var el = D.getElementById('lobby');
    return !!(el && !el.hidden);
  }
  function shown(id) { var el = D.getElementById(id); return !!(el && !el.hidden); }
  function tick() {
    if (!D.body) return;
    var lost = lostUp();
    D.body.classList.toggle('rdr-lost', lost);
    D.body.classList.toggle('rdr-lobby-pad', lobbyUp());
    if (lost) { var h = D.getElementById('netHelp'); if (h) h.classList.remove('show'); }   // and it will not pop back while the bar is up
    // 3. no smack pad
    var sp = D.getElementById('smackPad'); if (sp && sp.parentNode) sp.parentNode.removeChild(sp);
    // 4./5.
    var ingame = shown('game');
    D.body.classList.toggle('rdr-ingame', ingame);
    var tm = D.getElementById('tab-msgs');
    D.body.classList.toggle('rdr-dealmode', !!(ingame && tm && !tm.hidden && /\bdealmode\b/.test(tm.className)));
    var inv = D.getElementById('zinvB'), head = D.querySelector('#game .ghead');
    if (inv && head) {
      if (ingame && inv.parentNode !== head) head.appendChild(inv);
      else if (!ingame && inv.parentNode === head) D.body.appendChild(inv);
    }
  }
  setInterval(tick, 250);
  if (D.readyState !== 'loading') tick(); else D.addEventListener('DOMContentLoaded', tick);
  w.RDRPadPolish087 = w.RDRPadPolish086 = { tick: tick };
})(window);
