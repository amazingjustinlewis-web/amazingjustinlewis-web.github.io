/* v0.9.141 b9 practice sliders: adds b9 dials (peg safety, joined-phone smoothing, bar crowd) under the b8 panel. */
(function (root) {
  'use strict';
  var B = root.Bubble, D = root.document; if (!B || !B.F141B9) return;
  var F = B.F141B9;
  var SL9 = [
    ['pegfix', 'Peg fix on (0/1)', 0, 1, 1],
    ['pegai', 'AI safety return beyond (rink units)', .1, .4, .01],
    ['peghum', 'Human safety return beyond (rink units)', .15, .6, .01],
    ['padsmooth', 'Joined-phone smoothing (0/1)', 0, 1, 1],
    ['padelay', 'Smoothing delay scale', .5, 2, .05],
    ['crowdvar', 'Bar crowd individual interest (0/1)', 0, 1, 1],
    ['crowdreach', 'Bar crowd approach distance x', 0, 1, .05]
  ];
  function mount() {
    var body = D.getElementById('px141b');
    if (!body) return setTimeout(mount, 300);
    if (D.getElementById('px141b9')) return;
    var wrap = D.createElement('div'); wrap.id = 'px141b9';
    var h = '<hr style="border:0;border-top:1px solid #ffffff22;margin:8px 0"><div style="margin:6px 0 4px;font-weight:700;color:#ffd166">b9 pegs, smoothing &amp; crowd</div>';
    SL9.forEach(function (d) {
      h += '<label style="display:block;margin-top:5px">' + d[1] + ' <span id="pv9_' + d[0] + '">' + F[d[0]] + '</span><input type="range" id="pr9_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '" value="' + F[d[0]] + '" style="width:100%"></label>';
    });
    wrap.innerHTML = h;
    body.appendChild(wrap);
    SL9.forEach(function (d) {
      var e = D.getElementById('pr9_' + d[0]);
      e.oninput = function () { F[d[0]] = +e.value; D.getElementById('pv9_' + d[0]).textContent = e.value; };
    });
  }
  mount();
})(window);
