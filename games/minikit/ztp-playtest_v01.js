/* Zero to Phi playtest membership v01.
   Layered on the current account system (ztp-account_v04.js: window.Acct). Optional, anonymous-friendly.
   - An invite link carries ?inv=TOKEN. A valid token marks this device/account as a playtester (member).
   - Membership is a permanent toggle: PT.setOn(true|false) checks in or out at any time, for life.
   - Validation tiers: (1) Firestore ptInvites/{token} (needs firestore.rules_v08); (2) if rules are not
     published yet / offline: a checksum "soft" token (courtesy gate only, not security).
   - State lives in localStorage (ztp:pt) so every page on this origin sees it; it is mirrored to Firestore
     ptMembers/{uid} when the rules allow, and restored from there on a new device after Google sign-in.
   PT.state() PT.isMember() PT.isOn() PT.redeem(tok) PT.setOn(b) PT.fromUrl() PT.mountCard(el)
   PT.makeInvite(label) PT.listInvites() PT.revokeInvite(tok) PT.listMembers()  (invite tools: Founder #1 only)
   Event: window 'ztp-pt-change'. No emails are ever stored. */
(function (root) {
  'use strict';
  if (root.PT) return;
  var KEY = 'ztp:pt', SDK = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
  var SALT = 'zpt-2026', ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
  var TOK_RE = /^pt[a-z0-9]{8,24}$/;

  function jget(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function check(prefix) { var h = hash(prefix + SALT); return ALPHA.charAt(h % ALPHA.length) + ALPHA.charAt((h >>> 8) % ALPHA.length); }
  function cleanTok(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 26); }
  function randToken() {
    var a = new Uint8Array(8), body = '';
    try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256); }
    for (var j = 0; j < 8; j++) body += ALPHA.charAt(a[j] % ALPHA.length);
    var p = 'pt' + body; return p + check(p);
  }
  function softValid(t) { return /^pt[a-z0-9]{10}$/.test(t) && check(t.slice(0, 10)) === t.slice(10); }

  function state() {
    var s = jget(KEY, null) || {};
    return { member: !!s.member, on: !!(s.member && s.on), inv: s.inv || '', via: s.via || '', ts: s.ts || 0, synced: !!s.synced, why: s.why || '' };
  }
  function save(s) { jset(KEY, { member: !!s.member, on: !!s.on, inv: s.inv || '', via: s.via || '', ts: s.ts || Date.now(), synced: !!s.synced, why: s.why || '' }); try { root.dispatchEvent(new CustomEvent('ztp-pt-change', { detail: state() })); } catch (e) {} }

  function fsx() {
    if (!root.Acct || !root.Acct.ready) return Promise.reject(new Error('noacct'));
    return root.Acct.ready.then(function (S) {
      if (!S || !S.online || !S.db || !S.user) throw new Error('offline');
      return import(SDK).then(function (fs) { return { fs: fs, db: S.db, user: S.user }; });
    });
  }

  // mirror this membership to ptMembers/{uid}; resolves 'ok' or rejects (rules not pasted / offline / bad invite)
  function pushRemote(st) {
    return fsx().then(function (x) {
      var ref = x.fs.doc(x.db, 'ptMembers', x.user.uid);
      return x.fs.getDoc(ref).then(function (d) {
        if (d.exists()) {
          if (d.data().on === !!st.on) return 'ok';
          return x.fs.updateDoc(ref, { on: !!st.on, ut: x.fs.serverTimestamp() }).then(function () { return 'ok'; });
        }
        if (!st.inv) throw new Error('noinv');
        return x.fs.setDoc(ref, { on: !!st.on, inv: st.inv, ts: x.fs.serverTimestamp() }).then(function () { return 'ok'; });
      });
    });
  }
  function markSynced(ok, why) {
    var s = jget(KEY, null); if (!s) return;
    s.synced = !!ok; s.why = ok ? '' : String(why || '').slice(0, 60); jset(KEY, s);
    try { root.dispatchEvent(new CustomEvent('ztp-pt-change', { detail: state() })); } catch (e) {}
  }
  function sync() {
    var st = state(); if (!st.member) return Promise.resolve(false);
    return pushRemote(st).then(function () { markSynced(true); return true; }).catch(function (e) { markSynced(false, e && (e.code || e.message)); return false; });
  }

  // new device, same Google account: bring membership back from ptMembers/{uid}
  function restore() {
    if (state().member) return Promise.resolve(state());
    return fsx().then(function (x) {
      if (x.user.isAnonymous) return state();
      return x.fs.getDoc(x.fs.doc(x.db, 'ptMembers', x.user.uid)).then(function (d) {
        if (d.exists()) { var v = d.data(); save({ member: true, on: !!v.on, inv: v.inv || '', via: 'account', ts: Date.now(), synced: true }); }
        return state();
      });
    }).catch(function () { return state(); });
  }

  function redeem(tok) {
    tok = cleanTok(tok);
    if (!TOK_RE.test(tok)) return Promise.resolve({ ok: false, why: 'format' });
    function accept(via) {
      save({ member: true, on: true, inv: tok, via: via, ts: Date.now(), synced: false });
      return sync().then(function () { return { ok: true, via: via, state: state() }; });
    }
    return fsx().then(function (x) {
      return x.fs.getDoc(x.fs.doc(x.db, 'ptInvites', tok)).then(function (d) {
        if (!d.exists()) return { ok: false, why: 'unknown' };
        if (d.data().revoked) return { ok: false, why: 'revoked' };
        return accept('invite');
      });
    }).catch(function () {
      // rules not published yet, or offline: courtesy checksum
      return softValid(tok) ? accept('soft') : { ok: false, why: 'unknown' };
    });
  }

  function setOn(b) {
    var st = state(); if (!st.member) return Promise.resolve(false);
    save({ member: true, on: !!b, inv: st.inv, via: st.via, ts: st.ts, synced: false });
    return sync().then(function () { return true; });
  }

  // handle ?inv=TOKEN in the current URL (removes it from the address bar). Resolves {ok,why,via} or null
  function fromUrl() {
    var m = /[?&]inv=([^&#]*)/.exec(location.search); if (!m) return Promise.resolve(null);
    var tok = decodeURIComponent(m[1]);
    try { var u = new URL(location.href); u.searchParams.delete('inv'); history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } catch (e) {}
    return redeem(tok);
  }

  function device() {
    var u = navigator.userAgent, os = /iPhone|iPad/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'other';
    var br = /Edg\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'browser';
    return os + ' / ' + br + ' / ' + screen.width + 'x' + screen.height + (navigator.maxTouchPoints ? ' / touch' : '');
  }

  // ---- invite tools (Founder #1): write/list/revoke ptInvites. Rules decide who may.
  function makeInvite(label) {
    var tok = randToken(), lab = String(label || '').replace(/[^\w .'-]/g, '').trim().slice(0, 40);
    return fsx().then(function (x) {
      return x.fs.setDoc(x.fs.doc(x.db, 'ptInvites', tok), { label: lab, revoked: false, ts: x.fs.serverTimestamp() })
        .then(function () { return { token: tok, label: lab, stored: true }; });
    }).catch(function (e) { return { token: tok, label: lab, stored: false, err: String((e && (e.code || e.message)) || 'offline') }; });
  }
  function listInvites() {
    return fsx().then(function (x) {
      return x.fs.getDocs(x.fs.query(x.fs.collection(x.db, 'ptInvites'), x.fs.orderBy('ts', 'desc'), x.fs.limit(100))).then(function (sn) {
        var l = []; sn.forEach(function (d) { var v = d.data(); l.push({ token: d.id, label: v.label || '', revoked: !!v.revoked }); }); return l;
      });
    });
  }
  function revokeInvite(tok, on) {
    return fsx().then(function (x) { return x.fs.updateDoc(x.fs.doc(x.db, 'ptInvites', cleanTok(tok)), { revoked: on !== false }); });
  }
  function listMembers() {
    return fsx().then(function (x) {
      return x.fs.getDocs(x.fs.query(x.fs.collection(x.db, 'ptMembers'), x.fs.limit(500))).then(function (sn) {
        var l = []; sn.forEach(function (d) { var v = d.data(); l.push({ uid: d.id.slice(0, 6), on: !!v.on, inv: v.inv || '' }); }); return l;
      });
    });
  }

  // ---- profile card: permanent check in / out toggle (only drawn for people who have joined)
  function mountCard(el, o) {
    o = o || {};
    if (!el) return;
    function paint() {
      var st = state();
      if (!st.member) { el.hidden = true; return; }
      el.hidden = false;
      var sync = st.synced ? 'Saved on your account too.' : 'Saved on this device. It will sync to your account once playtest accounts are switched on.';
      el.innerHTML = '<div class="mut">Playtest group</div>' +
        '<label style="display:flex;gap:10px;align-items:center;margin:8px 0 2px;font-size:17px;font-weight:700;opacity:1">' +
        '<input id="ptOn" type="checkbox" style="width:22px;height:22px;margin:0" ' + (st.on ? 'checked' : '') + '>I am in the playtest group</label>' +
        '<div class="mut" id="ptSt">' + (st.on ? 'Checked in. Extra feedback tools are on for you.' : 'Checked out. Nothing is lost; check back in any time, for life.') + ' ' + esc(sync) + '</div>';
      var cb = el.querySelector('#ptOn');
      cb.onchange = function () { setOn(cb.checked).then(function () { paint(); if (o.onChange) o.onChange(state()); }); };
    }
    paint();
    root.addEventListener('ztp-pt-change', paint);
    if (root.Acct && root.Acct.ready) root.Acct.ready.then(function () { restore().then(paint); sync().then(paint); });
  }

  root.PT = { state: state, isMember: function () { return state().member; }, isOn: function () { return state().on; },
    redeem: redeem, setOn: setOn, sync: sync, restore: restore, fromUrl: fromUrl, mountCard: mountCard, device: device,
    makeInvite: makeInvite, listInvites: listInvites, revokeInvite: revokeInvite, listMembers: listMembers,
    softValid: softValid, _randToken: randToken, _cleanTok: cleanTok };
})(window);
