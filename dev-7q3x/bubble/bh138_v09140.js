/* v0.9.138 ?aidebug=1: small readout of each AI team's profile, traits, targets and mood. Cost: DOM text update every 500 ms. */
(function (root) {
  var D = root.document, B = root.Bubble; if (!B || !/[?&]aidebug=1/.test(location.search)) return;
  setInterval(function () { var A = B.AITEAM, st = A && A.state; var d = D.getElementById('aidebug138');
    if (!d) { d = D.createElement('div'); d.id = 'aidebug138'; d.style.cssText = 'position:fixed;right:4px;top:30%;z-index:2147483000;pointer-events:none;font:700 10px monospace;color:#fff;background:#000a;padding:4px 6px;border-radius:6px;white-space:pre;max-width:48vw'; (D.getElementById('rot') || D.body).appendChild(d); }
    if (!st) { d.textContent = 'AI: no state yet'; return; }
    d.textContent = st.map(function (m, t) { var s = (t ? 'BLUE ' : 'RED ') + (m.name || '') + ' | ' + m.mood + '\n'; ['agg', 'vic', 'pat', 'risk', 'disc', 'gk'].forEach(function (k) { s += k + ' ' + m.tr[k].toFixed(2) + '  '; }); return s; }).join('\n') + '\nlog ' + JSON.stringify(B.log138 || {}); }, 500);
})(window);
