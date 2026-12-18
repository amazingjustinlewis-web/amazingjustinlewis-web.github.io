/* v0.9.141 b7 practice sliders: includes all b5 dials + b7 replay cut, cinematic angle cuts & bar crowd dials. */
(function (root) {
  'use strict';
  var B = root.Bubble, D = root.document; if (!B) return;
  var F = B.F141X || {};
  var F7 = B.F141B7 || {};
  var SL = [
    ['shotspd', 'Initial shot speed x', .4, 1.2, .02, F],
    ['crange', 'Centre range x', .5, 1.1, .02, F],
    ['netdamp', 'Net back keeps speed', 0, 1, .05, F],
    ['pbounce', 'Bounce restitution x', .3, 1.2, .02, F],
    ['pfric', 'Ice drag (1/s)', 0, 1, .05, F],
    ['repzoom', 'Replay zoom out (FOV x)', .8, 1.6, .05, F],
    ['skiplock', 'Replay skip lock (s)', 0, 4, .1, F],
    ['fightfreq', 'Fight frequency x', 0, 3, .1, F],
    ['downtime', 'Knockdown time x', .5, 3, .1, F],
    ['downflash', 'Down team-colour flash', 0, 1, .05, F],
    ['thumbr', 'Medium thumb radius', .03, .16, .005, F],
    ['thumbring', 'Yellow aim ring (0/1)', 0, 1, 1, F],
    ['doffline', 'D off-line x', 1, 3, .1, F],
    ['cdrift', 'Carrier drift', 0, 1, .05, F],
    ['aisupport', 'Teammate support AI', 0, 1, .05, F],
    ['spotfollow', 'Puck spotlight', 0, 2, .05, F],
    ['spotlerp', 'Spotlight follow rate', .5, 12, .5, F],
    ['callsize', 'Callout size', .5, 2, .05, F]
  ];
  var SL7 = [
    ['repcut', 'Replay direct cut (0/1)', 0, 1, 1, F7],
    ['cinecut', 'Cine hard cuts (0/1)', 0, 1, 1, F7],
    ['crowdint', 'Crowd interest (-1=auto)', -1, 1, .05, F7],
    ['crowdspd', 'Crowd walk speed x', .2, 3, .1, F7]
  ];

  var box = D.createElement('div');
  box.id = 'px141';
  box.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:9999;max-height:74vh;overflow:auto;background:rgba(8,10,16,.92);color:#fff;font:12px system-ui,sans-serif;border:1px solid #ffffff26;border-radius:8px;padding:6px 8px;width:265px';
  var h = '<b style="cursor:pointer" id="px141h">b7 dials &amp; cams \u25BE</b><div id="px141b" style="display:none">';
  h += '<div style="margin:6px 0 4px;font-weight:700;color:#7dffb0">Cinematic Cuts</div>';
  h += '<div id="px141cams" style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px">' +
    '<button data-cam="">Live</button>' +
    '<button data-cam="wideDome">Wide Dome</button>' +
    '<button data-cam="wideBar">Wide Bar</button>' +
    '<button data-cam="wideHigh">Wide High</button>' +
    '<button data-cam="iceTrack">Ice Track</button>' +
    '<button data-cam="iceCrease">Ice Crease</button>' +
    '<button data-cam="iceBoards">Ice Boards</button>' +
    '<button data-cam="iceApproach">Ice Approach</button>' +
    '</div>';
  SL7.forEach(function (d) {
    var val = d[5][d[0]] != null ? d[5][d[0]] : 0;
    h += '<label style="display:block;margin-top:5px">' + d[1] + ' <span id="pv141_' + d[0] + '">' + val + '</span><input type="range" id="pr141_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '" value="' + val + '" style="width:100%"></label>';
  });
  h += '<hr style="border:0;border-top:1px solid #ffffff22;margin:8px 0">';
  SL.forEach(function (d) {
    var val = d[5][d[0]] != null ? d[5][d[0]] : 0;
    h += '<label style="display:block;margin-top:5px">' + d[1] + ' <span id="pv141_' + d[0] + '">' + val + '</span><input type="range" id="pr141_' + d[0] + '" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '" value="' + val + '" style="width:100%"></label>';
  });
  box.innerHTML = h + '</div>';
  (D.body || D.documentElement).appendChild(box);

  D.getElementById('px141h').onclick = function () {
    var b = D.getElementById('px141b');
    b.style.display = b.style.display === 'none' ? 'block' : 'none';
  };
  box.querySelectorAll('#px141cams button').forEach(function (btn) {
    btn.style.cssText = 'font:600 11px system-ui;padding:3px 6px;border-radius:5px;border:1px solid #ffffff33;background:#1a243a;color:#fff;cursor:pointer';
    btn.onclick = function () {
      var id = btn.getAttribute('data-cam');
      if (B.CINE141) { if (id) B.CINE141.cutTo(id); else B.CINE141.clearCut(); }
    };
  });
  SL7.concat(SL).forEach(function (d) {
    var e = D.getElementById('pr141_' + d[0]);
    if (!e) return;
    e.oninput = function () {
      d[5][d[0]] = +e.value;
      D.getElementById('pv141_' + d[0]).textContent = e.value;
      if (d[0] === 'fightfreq' && F.apply) F.apply();
    };
  });
  root.PX141 = { SL: SL7.concat(SL) };
})(window);
