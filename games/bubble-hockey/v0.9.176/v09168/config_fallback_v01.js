/* Bubble Hockey v0.9.155 — Config, Version Routing, Query Helpers & Preset Defaults */
(function (root) {
  'use strict';
  var D = root.document;
  var Q = String(root.location ? root.location.search : '');

  var _fbP = root.BHFALLBACK_PAGES || {};
  var PAGES = {
    idx: _fbP.screen || 'index.html',
    pad: _fbP.phone || 'pad.html',
    prac: 'practice.html'
  };

  function qn(k, d) {
    var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q);
    if (!m) return d;
    var v = parseFloat(m[1]);
    return isNaN(v) ? d : v;
  }

  function qs(k, d) {
    var m = new RegExp('[?&]' + k + '=([^&]+)').exec(Q);
    return m ? decodeURIComponent(m[1]) : d;
  }

  function qb(k, d) {
    var m = new RegExp('[?&]' + k + '=(0|1|true|false)').exec(Q);
    if (!m) return d;
    return m[1] === '1' || m[1] === 'true';
  }

  function fixUrl(u) {
    if (typeof u !== 'string') return u;
    return u
      .replace(/\/pad(?:_v\d+(?:_b\d+r?)?)?\.html/g, '/' + PAGES.pad)
      .replace(/\/index(?:_v\d+(?:_b\d+r?)?)?\.html/g, '/' + PAGES.idx)
      .replace(/\/practice(?:_v\d+(?:_b\d+r?)?)?\.html/g, '/' + PAGES.prac);
  }

  var path = String(root.location ? root.location.pathname : '');
  var isPad = /pad[^/]*\.html$/i.test(path);
  var isPrac = /practice[^/]*\.html$/i.test(path);
  var isTV = !isPad && !isPrac;
  var isTouch = ('ontouchstart' in root) || (root.navigator && root.navigator.maxTouchPoints > 0);

  // Separate TV and Phone dev-light / tuning defaults (v0.9.154 baked presets: phone = b16 top-down follow-spot look, amb 1.00 / cone 17.5 deg, v0.9.155: split the difference (amb 1.00 -> .85))
  var PAD_DEFAULTS = {
    on: true,
    amb: 0.85,
    ang: 17.5,
    pen: 1.00,
    inten: 1.10,
    dist: 5.0,
    lag: 0.00,
    shq: 512,
    gkr: 2.60,
    gkc: 1.00,
    gks: 1.00
  };

  var TV_DEFAULTS = {
    on: false,
    amb: 0.10,
    ang: 20,
    pen: 0.60,
    inten: 1.70,
    dist: 5.0,
    lag: 0.25,
    shq: 1024,
    gkr: 1.00,
    gkc: 1.00,
    gks: 1.00
  };

  var CFG = root.BH150 = {
    version: '0.9.168',
    pages: PAGES,
    isPad: isPad,
    isPrac: isPrac,
    isTV: isTV,
    isTouch: isTouch,
    storageKey: isPad ? 'bh_v09158_dev_pad' : 'bh_v09158_dev_tv',
    defaults: isPad ? PAD_DEFAULTS : TV_DEFAULTS,
    padDefaults: PAD_DEFAULTS,
    tvDefaults: TV_DEFAULTS,
    qn: qn,
    qs: qs,
    qb: qb,
    fixUrl: fixUrl,
    baseUrl: function () {
      return String(root.location ? root.location.href : '').replace(/[^/]*([?#].*)?$/, '');
    },
    localQuery: function () {
      return /[?&]local=1/.test(Q) ? '&local=1' : '';
    },
    log: {}
  };

  // Compatibility alias for shared scripts that rewrite invite/QR links
  root.__b14FixUrl = fixUrl;
  root.__BH150_VERSION = CFG.version;

  // Ensure QR / clipboard / invite URLs always point to v0.9.154 pages
  var embedQR = null;
  try {
    Object.defineProperty(root, 'ZTP_QR', {
      configurable: true,
      get: function () {
        if (!embedQR) return embedQR;
        return function (u) { return embedQR.call(this, fixUrl(u)); };
      },
      set: function (v) { embedQR = v; }
    });
  } catch (e) {}

  try {
    if (root.Kit && root.Kit.qrSvg && !root.Kit.qrSvg._bh150) {
      var origQr = root.Kit.qrSvg;
      root.Kit.qrSvg = function (u) {
        var a = Array.prototype.slice.call(arguments);
        a[0] = fixUrl(u);
        return origQr.apply(this, a);
      };
      root.Kit.qrSvg._bh150 = 1;
    }
  } catch (e) {}

  try {
    if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText && !root.navigator.clipboard.writeText._bh150) {
      var origClip = root.navigator.clipboard.writeText.bind(root.navigator.clipboard);
      root.navigator.clipboard.writeText = function (t) { return origClip(fixUrl(t)); };
      root.navigator.clipboard.writeText._bh150 = 1;
    }
  } catch (e) {}

  // Phone auto-redirect on index_v09162.html unless ?tv=1, and ?practice=1 -> practice_v09162.html
  if (isTV && root.location) {
    if (/[?&]practice=1/.test(Q)) {
      root.location.replace(CFG.baseUrl() + PAGES.prac + Q);
      return;
    }
    var wantTV = /[?&]tv=1/.test(Q) || !!_fbP.defaultScreen;
    var smallPhone = isTouch && Math.min(root.innerWidth || 999, root.innerHeight || 999) <= 600;
    if (smallPhone && !wantTV && !/[?&](room|watch|demo|attract|devlight)=/.test(Q)) {
      root.location.replace(CFG.baseUrl() + PAGES.pad + Q);
    }
  }
})(window);
