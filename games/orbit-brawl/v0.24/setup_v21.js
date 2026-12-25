/* ORBIT BRAWL v0.21 - match setup pills (Mode / Teams / Ships), shared by the phone join card, the host phone's end screen and the TV lobby.
   OrbitSetup.load() -> { mode: 'battle'|'ctf', teams: 0|2|3|4, ships: 4|6|8|12 }   (saved in localStorage; ?mode=ctf&teams=4&ships=8 overrides)
   OrbitSetup.mount(el, cfg, onChange) paints the pills into el and mutates cfg in place when one is tapped. */
(function (root) {
  'use strict';
  var KEY = 'orbit-setup-v21', TC = ['#38e8ff', '#ff4d5a', '#ffd24a', '#4cff88'];
  function norm(o) { o = o || {}; var mode = o.mode === 'ctf' ? 'ctf' : 'battle', t = +o.teams | 0; if (mode === 'ctf') t = Math.max(2, Math.min(4, t || 2)); else t = t >= 2 ? Math.min(4, t) : 0; var s = +o.ships | 0; if (s < 2 || s > 20) s = 8; return { mode: mode, teams: t, ships: s }; }
  function load() { var o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {} try { var q = new URLSearchParams(location.search);
      if (q.get('mode')) o.mode = q.get('mode') === 'ctf' ? 'ctf' : 'battle'; if (q.get('teams') != null && q.get('teams') !== '') o.teams = q.get('teams') === 'ffa' ? 0 : +q.get('teams'); if (q.get('ships')) o.ships = +q.get('ships'); } catch (e) {} return norm(o); }
  function save(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }
  var css = '.osu{display:flex;flex-direction:column;gap:7px;margin:8px 0;font-family:Fredoka,system-ui,sans-serif}.osu .r{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center}.osu .l{font-size:10px;letter-spacing:.12em;opacity:.65;width:100%;text-align:center;margin-bottom:-2px}' +
    '.osu .p{appearance:none;font:600 13px/1 Fredoka,system-ui,sans-serif;color:#dff6ff;background:#0b1830cc;border:1.5px solid #4ef0e044;border-radius:99px;padding:8px 13px;min-height:34px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;-webkit-tap-highlight-color:transparent}' +
    '.osu .p.on{background:#164a5a;border-color:#4ef0e0;box-shadow:0 0 10px #4ef0e055;color:#fff}.osu .p.dis{opacity:.3;pointer-events:none}.osu .p i{display:inline-block;width:8px;height:8px;border-radius:50%}' +
    '@media (max-height:520px){.osu{gap:4px;margin:4px 0}.osu .p{padding:6px 11px;min-height:28px;font-size:12px}}';
  function pill(g, v, label, on, dis, dots) { return '<button type="button" class="p' + (on ? ' on' : '') + (dis ? ' dis' : '') + '" data-g="' + g + '" data-v="' + v + '">' + (dots ? '<span style="display:inline-flex;gap:2px">' + TC.slice(0, dots).map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</span>' : '') + label + '</button>'; }
  function html(c) { var ctf = c.mode === 'ctf';
    return '<div class="r"><span class="l">MODE</span>' + pill('mode', 'battle', 'Battle', !ctf) + pill('mode', 'ctf', '\u2691 Capture the Flag', ctf) + '</div>' +
      '<div class="r"><span class="l">TEAMS</span>' + pill('teams', 0, 'FFA', c.teams === 0, ctf) + [2, 3, 4].map(function (n) { return pill('teams', n, n + ' Teams', c.teams === n, false, n); }).join('') + '</div>' +
      '<div class="r"><span class="l">SHIPS</span>' + [4, 6, 8, 12].map(function (n) { return pill('ships', n, n, c.ships === n); }).join('') + '</div>'; }
  function summary(c) { return (c.mode === 'ctf' ? 'Capture the Flag' : c.teams ? 'Team Battle' : 'Free-for-all') + (c.teams ? ' \u00b7 ' + c.teams + ' teams' : '') + ' \u00b7 ' + c.ships + ' ships'; }
  function mount(el, cfg, onChange) { if (!document.getElementById('osu-css')) { var st = document.createElement('style'); st.id = 'osu-css'; st.textContent = css; document.head.appendChild(st); }
    function paint() { el.innerHTML = '<div class="osu">' + html(cfg) + '</div>'; el.querySelectorAll('.p').forEach(function (b) { b.onclick = function (ev) { ev.preventDefault(); ev.stopPropagation(); var g = b.dataset.g, v = g === 'mode' ? b.dataset.v : +b.dataset.v;
        if (g === 'mode') { cfg.mode = v; if (v === 'ctf' && cfg.teams < 2) cfg.teams = 2; } else cfg[g] = v; var n = norm(cfg); cfg.mode = n.mode; cfg.teams = n.teams; cfg.ships = n.ships; save(cfg); paint(); if (onChange) onChange(cfg, g); }; }); }
    paint(); return { paint: paint }; }
  root.OrbitSetup = { load: load, save: save, mount: mount, norm: norm, summary: summary, TC: TC };
})(window);
