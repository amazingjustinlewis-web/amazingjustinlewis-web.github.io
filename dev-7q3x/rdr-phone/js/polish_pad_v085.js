/* RED DEER RICH phone controller v0.8.5 (v0.7.16): two small v0.7.14 / v0.7.15 polish fixes. Loaded last on controller_v085.html.
   1. Once the bottom "Connection lost . room CODE . RECONNECT" bar (#rdrLostBar) is up, the older "Still connecting..." help
      panel (#netHelp) stays hidden (body.rdr-lost), so two disconnect prompts never show at once.
   2. Phone lobby: body.rdr-lobby-pad lets the CSS keep the faint ZTPNet pill clear of the Regular / Medium / Quick + AI row. */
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
  function tick() {
    if (!D.body) return;
    var lost = lostUp();
    D.body.classList.toggle('rdr-lost', lost);
    D.body.classList.toggle('rdr-lobby-pad', lobbyUp());
    if (lost) { var h = D.getElementById('netHelp'); if (h) h.classList.remove('show'); }   // and it will not pop back while the bar is up
  }
  setInterval(tick, 250);
  if (D.readyState !== 'loading') tick(); else D.addEventListener('DOMContentLoaded', tick);
  w.RDRPadPolish085 = { tick: tick };
})(window);
