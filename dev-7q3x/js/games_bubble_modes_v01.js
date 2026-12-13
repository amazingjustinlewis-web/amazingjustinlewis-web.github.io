/* Dev launcher: Bubble Hockey TV / phone choices v01. Loads last, after games_solo_v3.
   - Bubble Hockey tile: version read live from bubble/index.html (the stub that always
     redirects to the newest dev build), default launch = TV screen (bubble/index.html?tv=1).
   - Two choices: "TV screen: scan to play" (this screen shows the rink + join QR, phones scan in)
     and "Phone controller" (bubble/pad.html, also a latest-build stub).
   - Portrait/grid layout shows them via g.modes; the wide card deck gets the same two buttons
     drawn on the selected Bubble Hockey card.
   Earlier catalogues and launcher.js are left untouched. */
(function () {
  var TV = 'bubble/index.html?tv=1', PAD = 'bubble/pad.html';
  var LBL_TV = '\uD83D\uDCFA TV screen: scan to play', LBL_PAD = '\uD83D\uDCF1 Phone controller';
  var bubble = null;
  (window.DEV_GAMES || []).concat(window.DEV_OLD || []).forEach(function (g) {
    if (g.id !== 'bubble' || g.old) return;
    bubble = g;
    g.url = TV;
    g.tag = 'TV screen on this computer, scan the QR with your phone to join \u00b7 or use this device as the phone controller';
    g.modes = [
      { id: 'match', label: LBL_TV, url: TV },
      { id: 'phone', label: LBL_PAD, url: PAD }
    ];
  });
  if (!bubble) return;

  function launchUrl(url) {
    var prev = bubble.url; bubble.url = url;
    try { window.DEV.launch('bubble'); } finally { bubble.url = prev; }
  }

  // wide (landscape) card deck: add the two buttons to the selected Bubble Hockey card
  var deck = document.getElementById('deck');
  function paintDeck() {
    if (!deck || document.body.classList.contains('pt') || document.body.classList.contains('playing')) return;
    var cards = deck.querySelectorAll('.card.sel');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i], nm = c.querySelector('.nm');
      if (!nm || nm.textContent !== bubble.name || c.querySelector('.bhmodes')) continue;
      var bar = document.createElement('div'); bar.className = 'bhmodes';
      [[LBL_TV, TV, '#5b6cff', '#fff'], [LBL_PAD, PAD, '#ffd23f', '#1a1400']].forEach(function (m) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = m[0];
        b.style.cssText = 'border:0;border-radius:1.2vh;padding:1vh 1.1vw;font:600 2.3vh Fredoka,system-ui,sans-serif;cursor:pointer;background:' + m[2] + ';color:' + m[3];
        b.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); launchUrl(m[1]); });
        bar.appendChild(b);
      });
      bar.style.cssText = 'display:flex;gap:.8vw;padding:0 2.4vw 2vh';
      bar.addEventListener('click', function (e) { e.stopPropagation(); });
      c.appendChild(bar);
    }
  }
  if (deck && window.MutationObserver) new MutationObserver(paintDeck).observe(deck, { childList: true });
  if (window.matchMedia) { var mq = matchMedia('(orientation: portrait)'); if (mq.addEventListener) mq.addEventListener('change', function () { setTimeout(paintDeck, 50); }); }
  paintDeck();

  // live version label from the redirect stub
  try {
    fetch('bubble/index.html?vts=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      var m = /index_v(\d{4,5})\.html/.exec(t || ''); if (!m) return;
      var n = m[1];                                   // 09122 -> v0.9.122
      bubble.ver = 'v0.' + n.charAt(1) + '.' + String(+n.slice(2));
      if (deck) deck.querySelectorAll('.card').forEach(function (c) {
        var nm = c.querySelector('.nm'), vr = c.querySelector('.vr');
        if (nm && vr && nm.textContent === bubble.name) vr.textContent = bubble.ver;
      });
      var pg = document.getElementById('pgrid');
      if (pg) pg.querySelectorAll('.pt-t').forEach(function (t) {
        var nm = t.querySelector('.nm'), vr = t.querySelector('.vr');
        if (nm && vr && nm.textContent === bubble.name) vr.textContent = bubble.ver;
      });
    }).catch(function () {});
  } catch (e) {}
})();
