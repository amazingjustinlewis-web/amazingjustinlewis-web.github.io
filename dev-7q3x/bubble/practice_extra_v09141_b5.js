/* v0.9.141 b5 practice sliders for Bubble.F141X (bh141x_v09141_b5.js). Collapsible panel "b5 dials" bottom-right; values apply live. */
(function (root) {
  'use strict';
  var B = root.Bubble, D = root.document; if (!B || !B.F141X) return; var F = B.F141X;
  var SL = [
    ['shotspd', 'Initial shot speed x', .4, 1.2, .02],
    ['crange', 'Centre range x', .5, 1.1, .02],
    ['netdamp', 'Net back keeps speed', 0, 1, .05],
    ['pbounce', 'Bounce restitution x', .3, 1.2, .02],
    ['pfric', 'Ice drag (1/s)', 0, 1, .05],
    ['repzoom', 'Replay zoom out (FOV x)', .8, 1.6, .05],
    ['skiplock', 'Replay skip lock (s)', 0, 4, .1],
    ['fightfreq', 'Fight frequency x', 0, 3, .1],
    ['downtime', 'Knockdown time x', .5, 3, .1],
    ['downflash', 'Down team-colour flash', 0, 1, .05],
    ['thumbr', 'Medium thumb radius', .03, .16, .005],
    ['thumbring', 'Yellow aim ring (0/1)', 0, 1, 1],
    ['doffline', 'D off-line x', 1, 3, .1],
    ['cdrift', 'Carrier drift', 0, 1, .05],
    ['aisupport', 'Teammate support AI', 0, 1, .05],
    ['spotfollow', 'Puck spotlight', 0, 2, .05],
    ['spotlerp', 'Spotlight follow rate', .5, 12, .5],
    ['callsize', 'Callout size', .5, 2, .05]
  ];
  var box = D.createElement('div'); box.id = 'px141'; box.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:9999;max-height:70vh;overflow:auto;background:rgba(8,10,16,.92);color:#fff;font:12px system-ui,sans-serif;border:1px solid #ffffff26;border-radius:8px;padding:6px 8px;width:255px';
  var h = '<b style="cursor:pointer" id="px141h">b5 dials \u25BE</b><div id="px141b" style="display:none">';
  SL.forEach(function (d) { h += '<label style="display:block;margin-top:5px">' + d[1] + ' <span id="pv141_' + d[0] + '">' + F[d[0]] + '</span><input type="range" id="pr141_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '" value="' + F[d[0]] + '" style="width:100%"></label>'; });
  box.innerHTML = h + '</div>'; (D.body || D.documentElement).appendChild(box);
  D.getElementById('px141h').onclick = function () { var b = D.getElementById('px141b'); b.style.display = b.style.display === 'none' ? 'block' : 'none'; };
  SL.forEach(function (d) { var e = D.getElementById('pr141_' + d[0]); e.oninput = function () { F[d[0]] = +e.value; D.getElementById('pv141_' + d[0]).textContent = e.value; if (d[0] === 'fightfreq' && F.apply) F.apply(); }; });
  root.PX141 = { SL: SL };
})(window);
