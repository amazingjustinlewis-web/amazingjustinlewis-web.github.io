/* v0.9.177: starting device role and a consistent first-visit Display / Controller switch. */
(function (W) {
  'use strict';
  var D = W.document, N = W.navigator || {};
  var LEARNED = 'bh-device-switch-learned';
  var ROLE = 'bh-device-role';
  var q = new URLSearchParams(location.search);
  var isPad = /pad[^/]*\.html$/i.test(location.pathname);
  if (/practice/i.test(location.pathname)) return;

  function get(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { W.localStorage.setItem(k, v); } catch (e) {} }

  var signals = (function () {
    var ua = N.userAgent || '';
    var coarse = !!(W.matchMedia && W.matchMedia('(pointer: coarse)').matches);
    var fine = !!(W.matchMedia && W.matchMedia('(pointer: fine)').matches);
    var sw = (W.screen && W.screen.width) || W.innerWidth;
    var sh = (W.screen && W.screen.height) || W.innerHeight;
    return {
      tv: /SmartTV|SMART-TV|HbbTV|Web0S|webOS|Tizen|BRAVIA|CrKey|GoogleTV|Google TV|AppleTV|Roku|AFT[A-Z0-9]|VIDAA|Xbox|PlayStation|Android TV|\bTV\b/i.test(ua),
      coarse: coarse,
      fine: fine,
      touch: coarse || (N.maxTouchPoints || 0) > 0,
      shortSide: Math.min(sw, sh),
      small: Math.min(sw, sh) < 900,
      mobile: /iPhone|iPod|Windows Phone|IEMobile|BlackBerry|Opera Mini/i.test(ua) ||
        (/Android/i.test(ua) && /Mobile/i.test(ua)) || !!(N.userAgentData && N.userAgentData.mobile)
    };
  })();

  function detect() {
    var d = signals;
    if (d.tv) return 'display';
    // All main signals agree: a phone, a handheld tablet, or a phone in desktop-site mode.
    if (d.touch && d.small && (d.mobile || d.coarse)) return 'controller';
    // A known phone can report an unusual screen size (for example a foldable).
    if (d.mobile && d.coarse) return 'controller';
    // Large screens, TVs, and devices whose primary pointer is a mouse remain displays.
    return 'display';
  }

  var joinKey = ['table','room','pair','join'].filter(function (k) { return !!q.get(k); })[0] || '';
  var detected = detect();
  var saved = get(ROLE);
  var hasSaved = saved === 'display' || saved === 'controller';
  var reason = 'device';
  var preferred = detected;

  // A current QR/join invitation joins that specific screen as its controller.
  // Otherwise a previous manual choice overrides the automatic device guess.
  if (joinKey) { preferred = 'controller'; reason = 'join'; }
  else if (hasSaved) { preferred = saved; reason = 'saved'; }

  var displayOnly = ['adopt','watch','demo','attract','devlight','display'].some(function (k) { return q.has(k); });
  if (q.get('tv') === '1' || (!isPad && displayOnly)) { preferred = 'display'; reason = 'display-link'; }
  else if (q.get('phone') === '1') { preferred = 'controller'; reason = 'controller-link'; }
  else if (!isPad && !joinKey && (q.get('menu') === '0' || q.has('host'))) { preferred = 'display'; reason = 'display-link'; }

  W.BHDevice177 = { detected: detected, preferred: preferred, reason: reason, signals: signals };

  if (!isPad && !/[?&]practice=1/.test(location.search) && preferred === 'controller') {
    var target = new URLSearchParams(location.search);
    if (joinKey === 'join') {
      if (!target.get('room')) target.set('room', target.get('join'));
      target.delete('join');
    }
    var query = joinKey === 'join' ? '?' + target.toString() : location.search;
    location.replace(location.href.replace(/[^/]*([?#].*)?$/, '') + 'pad.html' + query + location.hash);
    return;
  }

  var learned = get(LEARNED) === '1';
  var current = isPad ? (joinKey ? (signals.mobile || detected === 'controller' ? 'This phone is your controller' : 'This device is your controller') : (signals.mobile || detected === 'controller' ? 'Playing solo on this phone' : 'This device is your controller')) : 'This is the big screen';
  var action = isPad ? 'Tap to switch to Display' : 'On a phone? Tap to switch';

  var css = D.createElement('style');
  css.id = 'bh177-switch-style';
  css.textContent = "#m141 #m141hint{display:none!important}\n#m141 #m141dev.bh177 [hidden]{display:none!important}\n#m141 #m141dev.bh177{position:absolute;box-sizing:border-box;display:grid;grid-template-columns:var(--bh-icon) minmax(0,1fr);grid-template-rows:auto auto;align-items:center;column-gap:10px;row-gap:2px;padding:7px 14px 7px 10px;border:2px solid #7dd3fc66;border-radius:18px;background:rgba(12,20,42,.94);box-shadow:none;color:#fff;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation;z-index:7;font-family:Fredoka,system-ui,sans-serif;line-height:1.15;transition:none;--bh-icon:36px;width:max-content}\n#m141 #m141dev.bh177 .dico{grid-column:1;grid-row:1/span 2;display:flex;align-items:center;justify-content:center;min-height:0;width:var(--bh-icon)}\n#m141 #m141dev.bh177 .dico svg{display:block;width:var(--bh-icon);height:calc(var(--bh-icon)*.85)}\n#m141 #m141dev.bh177 .bh177title{grid-column:2;grid-row:1;align-self:end;text-align:left;font-size:17px;font-weight:700;color:#fff;line-height:1.15}\n#m141 #m141dev.bh177 .dsub{grid-column:2;grid-row:2;align-self:start;font-size:14px;font-weight:600;line-height:1.2;color:#bae6fd;opacity:1;text-align:left}\n#m141 #m141dev.bh177.first{border-color:#bae6fd;background:#14223e}\n#m141 #m141dev.bh177.pulse{animation:bh177pulse 1.4s ease-in-out 3}\n#m141 #m141dev.bh177::after{content:\"\";position:absolute;inset:-2px;border:2px solid #bae6fd;border-radius:inherit;pointer-events:none;opacity:0}\n#m141 #m141dev.bh177.pulse::after{animation:bh177ring 1.4s ease-out 3}\n#m141 #m141dev.bh177:focus-visible{outline:3px solid #fff;outline-offset:3px}\n#m141 #m141dev.bh177:hover{background:#1c2945}\n#m141 #m141dev.bh177.calm .dsub{font-weight:500;color:#cbd5e1}\n@keyframes bh177pulse{0%,100%{transform:scale(1)}35%{transform:scale(1.025)}70%{transform:scale(1)}}\n@keyframes bh177ring{0%{opacity:.85;transform:scale(1)}75%,100%{opacity:0;transform:scale(1.04,1.1)}}\n@media (orientation:portrait){\n #m141 #m141dev.bh177{left:0;right:0;top:auto;max-width:90vw;margin:0 auto;bottom:calc(2.4vh + env(safe-area-inset-bottom,0px));min-height:60px}\n}\n@media (orientation:portrait) and (min-width:601px){\n #m141 #m141dev.bh177{--bh-icon:clamp(36px,7vw,70px);column-gap:clamp(10px,1.8vw,18px);row-gap:clamp(2px,.4vw,5px);padding:clamp(7px,1.3vw,14px) clamp(14px,2.5vw,26px);border-radius:clamp(18px,3vw,30px);min-height:clamp(60px,11vw,112px)}\n #m141 #m141dev.bh177 .bh177title{font-size:clamp(17px,3.4vw,34px)}\n #m141 #m141dev.bh177 .dsub{font-size:clamp(14px,2.8vw,28px)}\n}\n@media (orientation:landscape){\n #m141 #m141dev.bh177{left:auto;right:max(2vw,env(safe-area-inset-right,0px));max-width:32vw;top:auto;bottom:max(5vh,env(safe-area-inset-bottom,0px));min-height:58px}\n}\n@media (orientation:landscape) and (max-width:950px){\n #m141 #m141dev.bh177{--bh-icon:28px;width:32vw;padding:6px 8px;column-gap:6px;border-radius:14px;min-height:48px}\n #m141 #m141dev.bh177 .bh177title{font-size:14px}\n #m141 #m141dev.bh177 .dsub{font-size:12px}\n}\n\n#m141 #m141qr:not(.big){display:flex;flex-direction:column;align-items:center;gap:4px;border:2px solid #fff;border-radius:16px;background:#fff;box-shadow:0 4px 0 #0006;z-index:6;padding:10px;font-family:Fredoka,system-ui,sans-serif}\n#m141 #m141qrc{width:100%;min-width:0}\n#m141 #m141qr .kqr{box-sizing:border-box!important;width:100%!important;max-width:100%!important;height:auto!important;padding:2px!important;margin:0!important}\n#m141 #m141qr .kqr svg,#m141 #m141qr canvas,#m141 #m141qr img{display:block!important;width:100%!important;height:auto!important}\n#m141 #m141qr .qcap{font-family:Fredoka,system-ui,sans-serif;font-weight:800;color:#0c142a;line-height:1.12;margin:0;text-align:center}\n#m141 #m141qr .kcode{font-size:inherit;margin-top:3px}\n#m141 #m141qr:not(.big) .qcap{order:-1}\n@media (orientation:landscape){\n #m141 #m141qr:not(.big){right:2vw;top:3.5vh;width:clamp(160px,min(19vw,34vh),300px);padding:clamp(8px,1.4vh,14px);gap:6px}\n #m141 #m141qr .qcap{font-size:clamp(16px,2.8vh,26px)}\n #m141 #m141qr .kcode{font-size:clamp(13px,2.1vh,19px);line-height:1.1}\n}\n@media (orientation:landscape) and (max-height:500px){\n #m141 #m141qr:not(.big){width:145px;top:3vh;padding:6px;gap:3px;border-radius:12px}\n #m141 #m141qr .qcap{font-size:14px}\n #m141 #m141qr .kcode{font-size:12px}\n}\n@media (orientation:portrait){\n #m141 #m141qr:not(.big){right:3vw;left:auto;top:50vh;width:88vw;max-width:620px;display:grid;grid-template-columns:var(--bh-qr,88px) minmax(0,1fr);grid-template-rows:auto auto;align-items:center;column-gap:12px;row-gap:2px;padding:6px 12px 6px 6px;border-radius:14px;box-sizing:border-box}\n #m141 #m141qr:not(.big) #m141qrc{display:contents}\n #m141 #m141qr:not(.big) .kqr{grid-column:1;grid-row:1/span 2;width:var(--bh-qr,88px)!important}\n #m141 #m141qr:not(.big) .qcap{grid-column:2;grid-row:1;align-self:end;text-align:left;font-size:clamp(16px,4.1vw,30px)}\n #m141 #m141qr:not(.big) .kcode{grid-column:2;grid-row:2;align-self:start;text-align:left;font-size:clamp(12px,3vw,22px);line-height:1.1;margin:0}\n}\n@media (prefers-reduced-motion:reduce){\n #m141 #m141dev.bh177.pulse,#m141 #m141dev.bh177.pulse::after{animation:none!important}\n}";
  (D.head || D.documentElement).appendChild(css);

  var btn = null, timer = null;
  function calm() {
    if (!btn) return;
    btn.classList.remove('first','pulse');
    btn.classList.add('calm');
  }
  function learn() {
    if (!learned) { learned = true; set(LEARNED,'1'); }
    calm();
    if (timer) { W.clearInterval(timer); timer = null; }
  }

  D.addEventListener('click', function (e) {
    var t = e.target;
    var target = t && t.closest ? t.closest('#m141dev') : null;
    if (!target) return;
    set(ROLE, isPad ? 'display' : 'controller');
    learn();
  }, true);


  function attach() {
    if (btn && btn.isConnected && btn.classList.contains('bh177')) return true;
    var menu = D.getElementById('m141');
    btn = D.getElementById('m141dev');
    if (!menu || !btn) { btn = null; return false; }
    var top = btn.querySelector('.dtop'), label = D.getElementById('m141dlbl'), sub = btn.querySelector('.dsub');
    if (top && label) {
      var title = D.createElement('div'); title.className = 'bh177title';
      btn.insertBefore(title, top);
      title.textContent = current;
      // Keep the original label: existing switching handlers read its text.
      top.hidden = true;
      label.hidden = true;
    }
    if (sub) sub.textContent = action;
    if (!isPad) {
      var qr = D.getElementById('m141qr');
      var cap = qr && qr.querySelector('.qcap');
      if (cap) {
        cap.textContent = 'Scan with your phone to play';
        qr.setAttribute('aria-label','Scan with your phone to play. Tap to enlarge the QR code.');
      }
    }
    btn.classList.add('bh177', learned ? 'calm' : 'first');
    function beginPulse() {
      W.setTimeout(function () {
        if (!learned && btn) btn.classList.add('pulse');
      }, 300);
    }
    if (D.readyState === 'complete') beginPulse();
    else W.addEventListener('load', beginPulse, { once:true });
    btn.setAttribute('role','button');
    btn.setAttribute('tabindex','0');
    btn.setAttribute('aria-label',current + '. ' + action);
    btn.addEventListener('animationend', function (e) {
      if (e.target === btn && e.animationName === 'bh177pulse') btn.classList.remove('pulse');
    });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); e.stopPropagation();
        if (!e.repeat) btn.click();
      }
    });

    if (!isPad) {
      var panel = D.getElementById('m141qr');
      var lobby = D.getElementById('m141lob');
      var playBtn = D.getElementById('m141play');
      if (panel && lobby && playBtn) {
        var actions = D.getElementById('m141actions');
        var placeQR = function () {
          panel.style.removeProperty('top');
          panel.style.removeProperty('bottom');
          panel.style.removeProperty('--bh-qr');
          playBtn.style.removeProperty('top');
          if (actions) actions.style.removeProperty('top');
          btn.style.removeProperty('bottom');

          if (innerHeight <= innerWidth) return;
          var lb = lobby.getBoundingClientRect(), pb = playBtn.getBoundingClientRect();
          if (!pb.height) return;
          var gap = pb.top - lb.bottom;

          // On short portrait displays, move the main controls up only as needed
          // and place the join QR and fallback switch in the freed bottom space.
          if (gap < 96 && actions) {
            var shift = Math.max(0, gap - 10);
            [playBtn, actions].forEach(function (el) {
              var computed = parseFloat(W.getComputedStyle(el).top);
              if (!isNaN(computed)) el.style.setProperty('top', (computed - shift) + 'px', 'important');
            });
            var ab = actions.getBoundingClientRect();
            var available = innerHeight - ab.bottom;
            var switchHeight = btn.offsetHeight;
            var compactSize = Math.floor(Math.max(60, Math.min(112, available - switchHeight - 40)));
            panel.style.setProperty('--bh-qr', compactSize + 'px');
            panel.style.setProperty('top', 'auto', 'important');
            panel.style.setProperty('bottom', '8px', 'important');
            btn.style.setProperty('bottom', (panel.offsetHeight + 16) + 'px', 'important');
            return;
          }

          var desired = Math.min(160, Math.max(84, innerWidth * .22));
          var size = Math.floor(Math.max(52, Math.min(desired, gap - 30)));
          panel.style.setProperty('--bh-qr', size + 'px');
          var height = panel.offsetHeight || (size + 16);
          panel.style.setProperty('top', Math.round(lb.bottom + Math.max(6, (gap-height)/2)) + 'px', 'important');
          panel.style.setProperty('bottom', 'auto', 'important');
        };
        placeQR();
        W.addEventListener('resize', placeQR);
        W.addEventListener('load', placeQR, {once:true});
        if (W.ResizeObserver) {
          var ro = new W.ResizeObserver(placeQR);
          ro.observe(lobby); ro.observe(playBtn);
        }
      }
    }

    if (!learned) {
      timer = W.setInterval(function () {
        var m = W.Bubble && W.Bubble.MENU141;
        if (m && (m.played141 || menu.classList.contains('blip') || m.state === 'dive' || m.state === 'release' || m.state === 'hold' || m.state === 'play')) learn();
      }, 300);
    }
    return true;
  }

  // Observe only until the lobby exists; no extra work during a match after learning.
  if (!attach()) {
    var obs = new W.MutationObserver(function () { if (attach()) obs.disconnect(); });
    obs.observe(D.documentElement, { childList:true, subtree:true });
    D.addEventListener('DOMContentLoaded', function () { if (attach()) obs.disconnect(); }, {once:true});
  }
  W.addEventListener('storage', function (e) {
    if (e.key === LEARNED && e.newValue === '1') { learned = true; calm(); if (timer) { W.clearInterval(timer); timer = null; } }
  });
  W.addEventListener('pageshow', function (e) {
    if (get(LEARNED) === '1') { learned = true; calm(); if (timer) { W.clearInterval(timer); timer = null; } }
  });
})(window);
