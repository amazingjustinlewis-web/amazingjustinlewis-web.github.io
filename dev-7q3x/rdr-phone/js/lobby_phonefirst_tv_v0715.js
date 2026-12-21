/* RED DEER RICH TV v0.7.15: phone-first lobby.
   Once at least one phone is seated in the lobby, the TV stops offering START GAME and shows
   "Start from your phone" instead (the host phone has the setup controls and START GAME).
   With no phones seated (AI-only / TV demo), the TV START GAME button works as before.
   Display only: host_v074.js is unchanged. */
(function (w) {
  'use strict';
  var btn = document.getElementById('startBtn'); if (!btn) return;
  var note = document.createElement('div');
  note.id = 'phoneFirstNote'; note.hidden = true;
  note.setAttribute('role', 'status');
  note.innerHTML = '<b>&#128241; Start from your phone</b><span>The host phone picks the setup and taps START GAME.</span>';
  btn.parentNode.insertBefore(note, btn.nextSibling);
  var css = document.createElement('style');
  css.textContent = '#phoneFirstNote{margin:14px 0 6px;padding:16px 18px;border-radius:16px;text-align:center;background:linear-gradient(180deg,#2a2440,#1d1930);border:2px solid #ffd23f;box-shadow:0 0 0 3px rgba(255,210,63,.15)}' +
    '#phoneFirstNote b{display:block;font-size:26px;color:#ffd23f;letter-spacing:.5px}#phoneFirstNote span{display:block;margin-top:4px;font-size:15px;color:#cfc8e6}' +
    '#startBtn.pf-hidden{display:none!important}';
  document.head.appendChild(css);
  function phonesSeated() {
    var g = w.RDR && RDR.game; if (!g) return 0;
    return g.players.filter(function (p) { return !p.ai && p.clientId; }).length;
  }
  function tick() {
    try {
      var g = w.RDR && RDR.game, lobby = document.getElementById('lobby');
      var on = !!(g && g.phase === 'lobby' && lobby && !lobby.hidden && phonesSeated() > 0);
      btn.classList.toggle('pf-hidden', on);
      if (on) btn.setAttribute('aria-hidden', 'true'); else btn.removeAttribute('aria-hidden');
      note.hidden = !on;
      document.body.classList.toggle('phone-first', on);
    } catch (e) {}
  }
  setInterval(tick, 250); tick();
  w.RDRPhoneFirst = { phonesSeated: phonesSeated, active: function () { return document.body.classList.contains('phone-first'); } };
})(window);
