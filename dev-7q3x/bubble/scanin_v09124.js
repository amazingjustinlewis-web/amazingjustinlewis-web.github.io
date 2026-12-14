/* Bubble Hockey v0.9.124 - TV scan-in + phone menu (v0.9.123 scan-in kept).
   4) The big-QR menu gains "Play on this phone" (pad.html?cpu=1 = the old "Play the computer" local match)
      and "Invite a friend" (the existing Invite panel). On a phone-sized screen the menu also shows
      without ?tv=1, so every route lands on the same menu. pad.html?cpu=1 auto-starts the local match.
   v0.9.123 - TV scan-in fix (loads after the game scripts).
   1) ?tv=1: the how-to carousel (#ztpSetup) is hidden and a big "Scan to play" join QR is shown
      on the rink until a phone joins.
   2) Any TV: when a phone joins (or the lobby starts), the carousel is removed so the TV shows
      the lobby / rink.
   3) The TV join QR (#join, also cloned by the carousel's "Invite / code" sheet) points at
      pad.html?table=CODE&g=hockey, which opens the phone's TV-join flow (?room=CODE did not).
   Performance: one 300 ms timer that only reads a few DOM flags; QR redrawn only when the code changes. */
(function () {
  if (/pad/.test(location.pathname)) {                 // phone page: ?cpu=1 = start the local match vs the computer
    if (new URLSearchParams(location.search).get('cpu') !== '1') return;
    var tries = 0, iv = setInterval(function () {
      tries++;
      var v = document.getElementById('vsai');
      if (v) { clearInterval(iv); v.click(); if (window.ZTP985 && ZTP985.teardown) { try { ZTP985.teardown(); } catch (e) {} } }
      else if (tries > 100) clearInterval(iv);
    }, 100);
    return;
  }
  var Q = new URLSearchParams(location.search), TV = Q.get('tv') === '1' || Math.min(screen.width, screen.height) < 600;   // 124: phones get the same menu
  var lastUrl = '', panel = null, dismissed = false, userHid = false, inviteWas = false;
  function host() { return (window.Kit && Kit.lastHost) || (window.BHT && BHT.host) || null; }
  function joinUrl(code) {
    var u = location.href.replace(/[^/]*([?#].*)?$/, '') + 'pad.html?table=' + code + '&g=hockey';
    if (Q.get('local') === '1') u += '&local=1';
    return u;
  }
  function svg(u) { try { return Kit.qrSvg ? Kit.qrSvg(u) : ''; } catch (e) { return ''; } }
  function joined() {
    var ps = (window.BHT && BHT.plist) || [], h = host();
    if (!ps.length && h && h.players) ps = h.players;
    return ps.filter(function (p) { return p && !p.mir; }).length > 0 || !!(window.LOB && LOB.started);
  }
  function dropCarousel() {
    var box = document.getElementById('ztpSetup');
    if (!box) return;
    if (window.ZTP985 && ZTP985.teardown) { try { ZTP985.teardown(); } catch (e) {} }
    box = document.getElementById('ztpSetup'); if (box && box.parentNode) box.parentNode.removeChild(box);
    document.body.classList.remove('ztp-setup');
  }
  function fixCornerQr(h) {
    var j = document.getElementById('join'); if (!j || !h || h.status !== 'online' || !h.code) return;
    var u = joinUrl(h.code); if (u === lastUrl && j.getAttribute('data-s123') === u) return;
    lastUrl = u;
    j.innerHTML = '<div class="kqr">' + svg(u) + '</div><div class="kcode">' + h.code + '</div>';
    j.setAttribute('data-s123', u);
  }
  function css() {
    if (document.getElementById('s123css')) return;
    var s = document.createElement('style'); s.id = 's123css';
    s.textContent = '#s123tv{position:fixed;inset:0;z-index:11000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.2vh;background:rgba(3,3,4,.82);color:#f3dc95;font-family:Georgia,"Times New Roman",serif;text-align:center}' +
      '#s123tv h1{margin:0;font-weight:400;letter-spacing:.3em;font-size:clamp(22px,4.6vh,48px);text-transform:uppercase}' +
      '#s123tv .q{background:#fff;padding:1.6vh;border-radius:2vh;width:min(46vh,60vw);box-shadow:0 2vh 6vh #000}' +
      '#s123tv .q svg{display:block;width:100%;height:auto}' +
      '#s123tv .c{font-size:clamp(26px,6vh,64px);letter-spacing:.35em;color:#fff;font-weight:700}' +
      '#s123tv p{margin:0;font-size:clamp(14px,2.4vh,24px);color:#d8c48a;letter-spacing:.06em}' +
      '#s123tv .w{display:flex;flex-wrap:wrap;justify-content:center;gap:1vh 1.2vw;margin-top:.6vh}' +
      '#zinv{z-index:11500!important}' +
      '#s123tv button{font:400 clamp(13px,2vh,20px) Georgia,serif;letter-spacing:.08em;border:1px solid rgba(226,184,74,.5);background:transparent;color:#e2b84a;border-radius:999px;padding:.6em 1.2em;cursor:pointer}' +
      'body.s123-tv #ztpSetup{display:none!important}';
    document.head.appendChild(s);
  }
  function showPanel(h) {
    if (!panel) {
      panel = document.createElement('div'); panel.id = 's123tv';
      panel.innerHTML = '<h1>Bubble Hockey</h1><div class="q"></div><div class="c"></div><p>Scan with your phone camera to join, then press Start on your phone</p>' +
        '<div class="w"><button type="button" data-a="phone">\uD83D\uDCF1 Play on this phone</button><button type="button" data-a="invite">\uD83D\uDD17 Invite a friend</button></div>' +
        '<div class="w"><button type="button" data-a="watch">&#9654; Watch AI vs AI</button><button type="button" data-a="rink">Show the rink</button></div>';
      panel.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.a === 'phone') { location.href = 'pad.html?cpu=1' + (Q.get('local') === '1' ? '&local=1' : ''); return; }
        if (b.dataset.a === 'invite') { hidePanel(); inviteWas = true; var ib = document.getElementById('zinvB'); if (ib) ib.click(); return; }
        userHid = true; hidePanel();
        if (b.dataset.a === 'watch') { var w = document.getElementById('watchBtn'); if (window.BHT && BHT.startWatch) BHT.startWatch(); else if (w) w.click(); }
      });
      document.body.appendChild(panel);
    }
    panel.style.display = 'flex';
    if (h && h.status === 'online' && h.code && panel.getAttribute('data-code') !== h.code + '|' + lastUrl) {
      panel.querySelector('.q').innerHTML = svg(joinUrl(h.code));
      panel.querySelector('.c').textContent = h.code;
      panel.setAttribute('data-code', h.code + '|' + lastUrl);
    } else if (!h || h.status !== 'online') {
      panel.querySelector('.c').textContent = 'connecting\u2026';
    }
  }
  function hidePanel() { if (panel) panel.style.display = 'none'; }
  css();
  if (TV) document.body.classList.add('s123-tv');
  setInterval(function () {
    var h = host();
    fixCornerQr(h);
    var j = joined();
    if (j && !dismissed) { dropCarousel(); dismissed = true; }
    if (TV) {
      dropCarousel();
      var zi = document.getElementById('zinv'), invOpen = !!(zi && zi.classList.contains('on'));
      if (inviteWas && !invOpen) inviteWas = false;          // invite closed: menu comes back
      if (j || userHid || invOpen || inviteWas) hidePanel(); else showPanel(h);
    }
  }, 300);
})();
