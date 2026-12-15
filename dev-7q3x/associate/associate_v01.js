/* Zero to Phi Associate simulator v0.1 — local simulation only (no network writes). */
(function () {
'use strict';
var $ = function (i) { return document.getElementById(i); };
var GOLD = '#e2b84a', TEAL = '#5ef2c8';
var KEY = 'ztp_associate_v01';
var SITE = 'https://amazingjustinlewis-web.github.io/';
var GAME = '../bubble/index.html?intro=0&menu=0&watch=1&tv=1';
var DAY = 36;                 // real seconds per simulated day at 1x
var SHOP_W = 150, GAP = 18, STREET_X0 = 120;

var SHOPS = [
  { id: 'cafe', name: 'Corner Cafe', kind: 'cafe', col: '#c8763f', awn: '#e8a15a', owner: 'Mara',
    greet: 'Morning! What can I get you?', obj: "We've got regulars, but the afternoons are dead. What's this about?" },
  { id: 'bar', name: 'Lantern Bar', kind: 'bar', col: '#6d4bb5', awn: '#9a74e0', owner: 'Dez',
    greet: "Hey. We're not buying anything today.", obj: "Last screen thing we tried needed a box and a guy to install it." },
  { id: 'laundry', name: 'Spin Cycle Laundry', kind: 'laundry', col: '#3f86b5', awn: '#6fb6df', owner: 'Pat',
    greet: 'Hi there. People just wait here for their clothes.', obj: "People sit here bored for an hour. But I don't want to pay for anything." },
  { id: 'barber', name: 'Clip Joint Barbers', kind: 'barber', col: '#b5484f', awn: '#e07a7a', owner: 'Lou',
    greet: 'Take a seat, I am with a customer.', obj: "What's the catch? Nothing is free." },
  { id: 'pizza', name: 'Oven Street Pizza', kind: 'pizza', col: '#b5803f', awn: '#e0b060', owner: 'Nico',
    greet: 'Ciao! Pickup or delivery?', obj: 'Our TV just plays the sports channel. Why would I change it?' },
  { id: 'arcade', name: 'Glow Arcade', kind: 'arcade', col: '#2f9c86', awn: '#5ad6bb', owner: 'Rin',
    greet: 'Welcome in! Careful, it gets loud.', obj: "We already have games. Wouldn't this compete with our machines?" }
];
var REPLIES = [
  { k: 'free', t: "It's free. Free games for your customers, no cost to you.", good: ['laundry', 'barber', 'cafe'] },
  { k: 'setup', t: 'Nothing to set up. Just open this web address on your TV.', good: ['bar', 'pizza'] },
  { k: 'drink', t: 'People stay longer and play again. Longer stays, more drinks and orders.', good: ['cafe', 'pizza', 'bar', 'arcade'] },
  { k: 'ads', t: 'Later, paid plans can put local ads on the screen, and you share in that.', good: ['arcade', 'laundry', 'barber'] }
];
var OBJ2 = {
  free: "Okay, free is good. And who sets it all up?",
  setup: "Huh, just a web address. So what do my customers actually get out of it?",
  drink: "Longer stays, sure. But will people really stop and play?",
  ads: "Ads, maybe later. What does it cost me to start?"
};

// ---------------- state ----------------
var S = null;
function fresh(name) {
  return { v: 1, name: name || 'Joe', code: code6(), started: false, day: 0, hour: 9, speed: 1,
    shops: SHOPS.map(function () { return { st: 'new', visits: 0, tier: 0, soldDay: 0, users: 0, plays: 0, drinks: 0, nextTier: 0 }; }),
    users: 0, plays: 0, drinks: 0, sales: 0, comm: 0, monthsPaid: 0, ads: 0, spread: 0, remoteShops: 0, remoteUsers: 0, truck: 50, lastMonth: 0 };
}
function code6() { var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = ''; for (var i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1 && s.shops && s.shops.length === 6) return s; } catch (e) {} return null; }

function soldCount() { var n = 0; S.shops.forEach(function (s) { if (s.st === 'sold') n++; }); return n; }
function allSold() { return soldCount() === SHOPS.length; }
function fmt(n) { n = Math.floor(n); if (n < 10000) return n.toLocaleString(); var u = ['K', 'M', 'B', 'T'], i = -1; while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; } return (n >= 100 ? Math.round(n) : n.toFixed(1)) + u[i]; }
function money(n) { if (n >= 10000) return '$' + fmt(n); return '$' + (n >= 1000 ? Math.round(n).toLocaleString() : n.toFixed(n < 100 ? 2 : 0)); }

// ---------------- QR ----------------
function qrSvg(text) { try { var q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); } catch (e) { return ''; } }
function refUrl() { return SITE + '?ref=' + S.code; }

// ---------------- screens ----------------
var saved = load();
if (saved && saved.started) { $('resume').classList.remove('hidden'); }
$('become').onclick = function () {
  S = fresh('Joe'); showCard();
};
$('resume').onclick = function () { S = saved; enterWorld(); };
function showCard() {
  $('start').classList.add('hidden'); $('cardScreen').classList.remove('hidden');
  $('cardName').value = S.name; $('cardCode').textContent = S.code;
  $('cardQr').innerHTML = qrSvg(refUrl());
}
$('cardName').oninput = function () { S.name = this.value.trim() || 'Joe'; save(); };
$('toStreet').onclick = function () { S.started = true; save(); enterWorld(); };

function enterWorld() {
  $('start').classList.add('hidden'); $('cardScreen').classList.add('hidden');
  resize(); hud(); updateSpeedUI();
  feed('Welcome, ' + S.name + '. Six shops on this street.', true);
}

// card modal
$('cardBtn').onclick = function () {
  var m = $('cardModal'); m.innerHTML = '';
  var c = $('card').cloneNode(true); c.querySelector('.nm').removeAttribute('id'); c.querySelector('#cardCode') && (c.querySelector('#cardCode').removeAttribute('id'));
  var q = c.querySelector('.qr'); q.removeAttribute('id'); q.innerHTML = qrSvg(refUrl());
  var inp = c.querySelector('.nm'); inp.value = S.name; inp.oninput = function () { S.name = this.value.trim() || 'Joe'; $('cardName').value = S.name; save(); };
  c.querySelector('.code b').textContent = S.code;
  m.appendChild(c);
  var b = document.createElement('button'); b.className = 'btn ghost'; b.textContent = 'Close'; b.onclick = function () { m.classList.add('hidden'); };
  m.appendChild(b);
  var r = document.createElement('button'); r.className = 'btn ghost'; r.textContent = 'Start over'; r.onclick = function () { if (confirm('Start a fresh simulation?')) { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); } };
  m.appendChild(r);
  m.classList.remove('hidden');
};

// ---------------- feed / toast ----------------
var feedT = [];
function feed(msg, gold) {
  var f = $('feed'), d = document.createElement('div'); d.className = 'ev' + (gold ? ' g' : ''); d.textContent = msg;
  f.appendChild(d); while (f.children.length > 3) f.removeChild(f.firstChild);
  setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 5000);
}
function toast(msg) {
  var t = document.createElement('div'); t.id = 'toast'; t.innerHTML = msg; $('world').appendChild(t);
  setTimeout(function () { t.remove(); }, 3200);
}

// ---------------- HUD ----------------
function hud() {
  if (!S) return;
  $('hUsers').textContent = fmt(S.users + S.remoteUsers);
  $('hShops').textContent = S.remoteShops >= 1 ? fmt(soldCount() + S.remoteShops) : soldCount() + ' / 6';
  $('hAds').textContent = fmt(S.ads);
  $('hEng').textContent = fmt(S.plays + S.remoteUsers * 3);
  $('hSales').textContent = '$' + fmt(S.sales);
  $('hComm').textContent = money(S.comm);
  var h = Math.floor(S.hour), m = Math.floor((S.hour - h) * 60), ap = h >= 12 ? 'PM' : 'AM', h12 = h % 12 || 12;
  $('clock').textContent = 'Day ' + (Math.floor(S.day) + 1) + ' · ' + h12 + ':' + (m < 10 ? '0' : '') + m + ' ' + ap + (S.speed > 1 ? ' · ' + S.speed + 'x' : '');
}
function updateSpeedUI() {
  var sp = $('speed'); if (allSold()) sp.classList.remove('hidden'); else sp.classList.add('hidden');
  Array.prototype.forEach.call(sp.children, function (b) { b.classList.toggle('on', +b.dataset.s === S.speed); });
}
$('speed').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; S.speed = +b.dataset.s; updateSpeedUI(); hud(); };

// ---------------- canvas / street ----------------
var cv = $('cv'), ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1;
var scv = $('shopCv'), sctx = scv.getContext('2d'), SW = 0, SH = 0;
var rcv = $('radar'), rctx = rcv.getContext('2d');
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  SW = scv.clientWidth; SH = scv.clientHeight; scv.width = Math.round(SW * dpr); scv.height = Math.round(SH * dpr);
  var tv = $('tvWrap'), f = tv.querySelector('iframe');
  if (f) { var k = tv.clientWidth / 960; f.style.transform = 'scale(' + k + ')'; }
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });

function shopX(i) { return STREET_X0 + i * (SHOP_W + GAP); }
var STREET_LEN = STREET_X0 + 6 * (SHOP_W + GAP) + 80;
var cam = 0, target = null, nearShop = -1, truckDir = 1, walkT = 0;

function nightAmt() { // 0 day .. 1 night
  if (!S) return 0; var h = S.hour;
  if (h >= 7 && h < 17) return 0;
  if (h >= 17 && h < 21) return (h - 17) / 4;
  if (h >= 21 || h < 5) return 1;
  return 1 - (h - 5) / 2;
}

function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

function drawPerson(c, x, y, s, shirt, skin, pose, t) {
  // s = height in px; simple premium-ish figure
  c.save(); c.translate(x, y); c.scale(s / 40, s / 40);
  var bob = pose === 'walk' ? Math.abs(Math.sin(t * 9)) * 1.2 : 0;
  c.translate(0, -bob);
  // legs
  c.strokeStyle = '#4a5180'; c.lineWidth = 4; c.lineCap = 'round';
  var sw = pose === 'walk' ? Math.sin(t * 9) * 5 : 0;
  if (pose === 'sit') { c.beginPath(); c.moveTo(-2, -14); c.lineTo(5, -12); c.lineTo(6, -3); c.moveTo(2, -14); c.lineTo(8, -12); c.lineTo(9, -3); c.stroke(); }
  else { c.beginPath(); c.moveTo(-2, -15); c.lineTo(-3 + sw, 0); c.moveTo(2, -15); c.lineTo(3 - sw, 0); c.stroke(); }
  // body
  c.fillStyle = shirt; roundRect(c, -6, -30, 12, 16, 4); c.fill();
  // arms
  c.strokeStyle = shirt; c.lineWidth = 3.5;
  c.beginPath();
  if (pose === 'play') { c.moveTo(-5, -27); c.lineTo(-10, -22); c.lineTo(-12, -26); c.moveTo(5, -27); c.lineTo(10, -22); c.lineTo(12, -26); }
  else if (pose === 'scan') { c.moveTo(-5, -27); c.lineTo(-7, -20); c.moveTo(5, -27); c.lineTo(2, -31); }
  else if (pose === 'drink') { c.moveTo(-5, -27); c.lineTo(-8, -20); c.moveTo(5, -27); c.lineTo(7, -31 - Math.sin(t * 2)); }
  else { var a = pose === 'walk' ? Math.sin(t * 9) * 4 : 0; c.moveTo(-5, -27); c.lineTo(-7 - a, -17); c.moveTo(5, -27); c.lineTo(7 + a, -17); }
  c.stroke();
  // head
  c.fillStyle = skin; c.beginPath(); c.arc(0, -35, 5, 0, 7); c.fill();
  c.fillStyle = '#2a1d14'; c.beginPath(); c.arc(0, -36.5, 5, Math.PI, 2 * Math.PI); c.fill();
  if (pose === 'scan') { c.fillStyle = '#bfe9ff'; c.fillRect(0, -33, 3, 5); }
  c.restore();
}

var SKINS = ['#f1c9a5', '#d9a377', '#a9714b', '#7a4b2e', '#f6d7bd', '#c68a5e'];
var SHIRTS = ['#e2b84a', '#5ef2c8', '#ff7a7a', '#8ea2ff', '#ffffff', '#ffb3e0', '#9be07a', '#ff9f43'];

function drawStreet(t) {
  var c = ctx, n = nightAmt();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  // sky
  var sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, mix('#2a3a78', '#070a1c', n)); sky.addColorStop(1, mix('#6d6a9a', '#141833', n));
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // sun / moon
  var horizon = H * 0.40;
  c.save();
  if (n < 0.6) { c.fillStyle = 'rgba(255,225,150,' + (0.9 - n) + ')'; c.beginPath(); c.arc(W * 0.22, horizon * 0.45, 22, 0, 7); c.fill(); }
  if (n > 0.3) { c.fillStyle = 'rgba(230,235,255,' + n + ')'; c.beginPath(); c.arc(W * 0.3, horizon * 0.4, 16, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,' + (n * 0.7) + ')'; for (var st = 0; st < 40; st++) { var sx = (st * 97) % W, sy = (st * 53) % (horizon * 0.9); c.fillRect(sx, sy, 1.5, 1.5); } }
  c.restore();
  // far skyline (parallax)
  c.fillStyle = mix('#3a4178', '#121630', n);
  for (var b = -2; b < 14; b++) { var bx = b * 90 - cam * 0.25 % 90, bh = 40 + ((b * 37) % 5) * 18; c.fillRect(bx, horizon - bh, 70, bh + 10); }

  var ground = H * 0.82;
  var portrait = H > W * 1.1;
  var scale = Math.min(1.6, Math.max(0.8, W / 390)) * (portrait ? Math.min(1.35, Math.max(1, H / 760)) : (H < 500 ? Math.max(0.5, (H - 150) / 260) : 0.9));
  var baseY = ground;

  c.save(); c.translate(-cam, 0);
  // sidewalk
  c.fillStyle = mix('#4a4f72', '#262a48', n); c.fillRect(cam, ground - 26 * scale, W, 26 * scale);
  c.fillStyle = mix('#2b2f4c', '#171a30', n); c.fillRect(cam, ground, W, H - ground);
  c.strokeStyle = 'rgba(226,184,74,.55)'; c.lineWidth = 3; c.setLineDash([26, 20]);
  c.beginPath(); c.moveTo(cam, ground + (H - ground) * 0.62); c.lineTo(cam + W, ground + (H - ground) * 0.62); c.stroke(); c.setLineDash([]);

  for (var i = 0; i < SHOPS.length; i++) drawShopFront(c, i, baseY, scale, n, t);
  // street lamps
  for (var L = 0; L < 7; L++) { var lx = STREET_X0 - 10 + L * (SHOP_W + GAP) - GAP / 2; if (lx < cam - 20 || lx > cam + W + 20) continue;
    c.fillStyle = '#1a1d33'; c.fillRect(lx - 2, ground - 150 * scale, 4, 126 * scale);
    c.fillStyle = n > 0.2 ? '#ffe2a0' : '#555b80'; c.beginPath(); c.arc(lx, ground - 152 * scale, 6, 0, 7); c.fill();
    if (n > 0.2) { var g = c.createRadialGradient(lx, ground - 150 * scale, 2, lx, ground - 150 * scale, 70 * scale); g.addColorStop(0, 'rgba(255,220,150,' + 0.35 * n + ')'); g.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = g; c.fillRect(lx - 70 * scale, ground - 220 * scale, 140 * scale, 220 * scale); } }
  // truck + associate
  drawTruck(c, S.truck, ground + (H - ground) * 0.30, scale, t);
  c.restore();
  // night tint
  if (n > 0) { c.fillStyle = 'rgba(6,8,24,' + 0.25 * n + ')'; c.fillRect(0, 0, W, H); }
}

function mix(a, b, k) {
  var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  var r = Math.round((pa >> 16) * (1 - k) + (pb >> 16) * k), g = Math.round(((pa >> 8) & 255) * (1 - k) + ((pb >> 8) & 255) * k), bl = Math.round((pa & 255) * (1 - k) + (pb & 255) * k);
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

var mini = []; // mini rink state per shop
for (var mi = 0; mi < 6; mi++) mini.push({ px: Math.random(), py: Math.random(), vx: (Math.random() - .5) * 1.4, vy: (Math.random() - .5) * .9, rod: 0 });

function drawShopFront(c, i, baseY, sc, n, t) {
  var sh = SHOPS[i], st = S.shops[i], x = shopX(i), w = SHOP_W * sc, h = 170 * sc, y = baseY - 26 * sc - h;
  if (x + w < cam - 10 || x > cam + W + 10) return;
  // building
  c.fillStyle = mix('#2a2f52', '#1a1e38', n); c.fillRect(x - 4 * sc, y - 34 * sc, w + 8 * sc, h + 34 * sc);
  c.fillStyle = sh.col; c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x, y, w, 6 * sc);
  // sign
  c.fillStyle = '#0e1126'; roundRect(c, x + 8 * sc, y - 26 * sc, w - 16 * sc, 22 * sc, 5); c.fill();
  c.strokeStyle = st.st === 'sold' ? TEAL : GOLD; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = st.st === 'sold' ? TEAL : '#ffe6a8'; c.font = '700 ' + Math.round(11 * sc) + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(sh.name.toUpperCase(), x + w / 2, y - 15 * sc, w - 22 * sc);
  // awning stripes
  for (var a = 0; a < 8; a++) { c.fillStyle = a % 2 ? '#f3efe6' : sh.awn; c.fillRect(x + a * w / 8, y + 12 * sc, w / 8 + .5, 16 * sc); }
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, y + 28 * sc, w, 3 * sc);
  // window with TV
  var wx = x + 10 * sc, wy = y + 38 * sc, ww = w * 0.56, wh = h * 0.42;
  c.fillStyle = '#0a0d1c'; c.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
  if (st.st === 'sold') { drawMiniRink(c, wx, wy, ww, wh, i, t, st); }
  else { c.fillStyle = n > 0.3 ? '#3b3a55' : '#232a4d'; c.fillRect(wx, wy, ww, wh); c.fillStyle = 'rgba(255,255,255,.25)'; c.font = '600 ' + Math.round(8 * sc) + 'px system-ui'; c.fillText('TV', wx + ww / 2, wy + wh / 2); }
  // door
  var dx = x + w - 44 * sc, dw = 32 * sc, dy = y + 40 * sc, dh = h - 40 * sc;
  c.fillStyle = '#1a1530'; c.fillRect(dx, dy, dw, dh);
  c.fillStyle = n > 0.3 ? 'rgba(255,214,140,.55)' : 'rgba(190,220,255,.25)'; c.fillRect(dx + 4 * sc, dy + 4 * sc, dw - 8 * sc, dh * 0.45);
  c.fillStyle = GOLD; c.beginPath(); c.arc(dx + dw - 6 * sc, dy + dh * 0.55, 1.8 * sc, 0, 7); c.fill();
  // window bottom band / details
  c.fillStyle = 'rgba(255,255,255,.10)'; c.fillRect(wx, wy + wh + 8 * sc, ww, h - (wy - y) - wh - 8 * sc);
  // status badge
  if (st.st !== 'new') {
    var lab = st.st === 'sold' ? (st.tier ? 'SIGNED · $' + st.tier + '/mo' : 'SIGNED UP') : st.st === 'maybe' ? 'MAYBE LATER' : 'NOT NOW';
    c.font = '800 ' + Math.round(8.5 * sc) + 'px system-ui'; var tw = c.measureText(lab).width + 12 * sc;
    c.fillStyle = st.st === 'sold' ? TEAL : st.st === 'maybe' ? GOLD : '#8a90b8'; roundRect(c, x + w / 2 - tw / 2, baseY - 26 * sc - 14 * sc, tw, 13 * sc, 6); c.fill();
    c.fillStyle = '#0b0e1f'; c.fillText(lab, x + w / 2, baseY - 26 * sc - 7.5 * sc);
  }
  // highlight if truck is here
  if (nearShop === i) { c.strokeStyle = 'rgba(226,184,74,.9)'; c.lineWidth = 2.5; roundRect(c, x - 6 * sc, y - 30 * sc, w + 12 * sc, h + 34 * sc, 8); c.stroke(); }
}

function drawMiniRink(c, x, y, w, h, i, t, st) {
  var m = mini[i];
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = '#dfeeff'; c.fillRect(x, y, w, h);
  c.strokeStyle = '#e04a4a'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.stroke();
  c.strokeStyle = '#4a78e0'; c.beginPath(); c.arc(x + w / 2, y + h / 2, h * 0.22, 0, 7); c.stroke();
  // rods
  for (var r = 0; r < 4; r++) { var rx = x + w * (0.18 + r * 0.21) + Math.sin(t * 3 + r + i) * w * 0.02; c.strokeStyle = 'rgba(60,60,80,.7)'; c.beginPath(); c.moveTo(rx, y); c.lineTo(rx, y + h); c.stroke();
    for (var p = 0; p < 2; p++) { var py = y + h * (0.3 + p * 0.4) + Math.sin(t * 4 + r * 2 + p) * h * 0.12; c.fillStyle = r % 2 ? '#3a6fe0' : '#e04040'; c.fillRect(rx - 2, py - 3, 4, 6); } }
  // puck
  m.px += m.vx * 0.016; m.py += m.vy * 0.016;
  if (m.px < 0.04 || m.px > 0.96) { m.vx *= -1; m.px = Math.max(0.04, Math.min(0.96, m.px)); }
  if (m.py < 0.08 || m.py > 0.92) { m.vy *= -1; m.py = Math.max(0.08, Math.min(0.92, m.py)); }
  c.fillStyle = '#111'; c.beginPath(); c.arc(x + m.px * w, y + m.py * h, Math.max(1.6, h * 0.05), 0, 7); c.fill();
  // glow
  c.fillStyle = 'rgba(94,242,200,.10)'; c.fillRect(x, y, w, h);
  if (st.tier) { c.fillStyle = GOLD; c.fillRect(x, y + h - 3, w * ((t * 0.2 + i * 0.3) % 1), 3); }
  c.restore();
}

function drawTruck(c, tx, ty, sc, t) {
  var moving = target !== null;
  var bob = moving ? Math.sin(t * 22) * 0.8 : 0;
  c.save(); c.translate(tx, ty + bob); c.scale(truckDir * sc, sc);
  // shadow
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(0, 14, 46, 5, 0, 0, 7); c.fill();
  // cargo box
  c.fillStyle = '#1b2147'; roundRect(c, -44, -30, 52, 36, 4); c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = GOLD; c.font = '800 9px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.save(); if (truckDir < 0) c.scale(-1, 1); c.fillText('0-Φ', truckDir < 0 ? 18 : -18, -12); c.restore();
  // cab
  c.fillStyle = TEAL; c.beginPath(); c.moveTo(8, 6); c.lineTo(8, -24); c.lineTo(26, -24); c.lineTo(38, -8); c.lineTo(42, -8); c.lineTo(42, 6); c.closePath(); c.fill();
  c.fillStyle = '#cfefff'; c.beginPath(); c.moveTo(12, -21); c.lineTo(24, -21); c.lineTo(33, -10); c.lineTo(12, -10); c.closePath(); c.fill();
  // driver
  c.fillStyle = SKINS[1]; c.beginPath(); c.arc(21, -16, 3.6, 0, 7); c.fill();
  // wheels
  [-28, 26].forEach(function (wx) { c.fillStyle = '#0b0c14'; c.beginPath(); c.arc(wx, 8, 7, 0, 7); c.fill(); c.fillStyle = '#8a90b8'; c.beginPath(); c.arc(wx, 8, 3, 0, 7); c.fill();
    if (moving) { c.strokeStyle = '#cfd3ea'; c.beginPath(); c.moveTo(wx - 3 * Math.cos(t * 20), 8 - 3 * Math.sin(t * 20)); c.lineTo(wx + 3 * Math.cos(t * 20), 8 + 3 * Math.sin(t * 20)); c.stroke(); } });
  // headlight at night
  if (nightAmt() > 0.3) { var g = c.createLinearGradient(42, 0, 120, 0); g.addColorStop(0, 'rgba(255,240,190,.45)'); g.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(42, -4); c.lineTo(120, -18); c.lineTo(120, 16); c.closePath(); c.fill(); }
  c.restore();
  // associate standing beside truck when parked
  if (!moving && walkT <= 0) { var side = truckDir; if (tx - truckDir * 56 * sc - cam < 16 * sc) side = -truckDir; drawPerson(c, tx - side * 56 * sc, ty + 14 * sc, 46 * sc, GOLD, SKINS[1], 'idle', t); }
}

// ---------------- street input ----------------
var downXY = null;
cv.addEventListener('pointerdown', function (e) { downXY = [e.clientX, e.clientY]; });
cv.addEventListener('pointerup', function (e) {
  if (!S || !downXY) return; var dx = e.clientX - downXY[0], dy = e.clientY - downXY[1]; downXY = null;
  if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return;
  var r = cv.getBoundingClientRect(), x = e.clientX - r.left + cam;
  var best = -1;
  for (var i = 0; i < SHOPS.length; i++) { var sx = shopX(i); if (x >= sx - GAP / 2 && x <= sx + SHOP_W + GAP / 2) best = i; }
  if (best < 0) { // tapped road: drive there
    target = { x: Math.max(40, Math.min(STREET_LEN - 40, x)), shop: -1 }; return;
  }
  goToShop(best);
});
function goToShop(i) {
  var sx = shopX(i) + SHOP_W * 0.55;
  if (Math.abs(S.truck - sx) < 6) { openShop(i); return; }
  target = { x: sx, shop: i, enter: true };
  $('hint').textContent = 'Driving to ' + SHOPS[i].name + '…';
}
$('enterBtn').onclick = function () { if (nearShop >= 0) openShop(nearShop); };

function updateTruck(dt, t) {
  if (target) {
    var d = target.x - S.truck, sp = 260 * dt * (S.speed > 1 && !$('shop').contains(document.activeElement) ? 1 : 1);
    truckDir = d >= 0 ? 1 : -1;
    if (Math.abs(d) <= sp) { S.truck = target.x; var s = target.shop, en = target.enter; target = null; if (s >= 0 && en) openShop(s); else if (s >= 0) nearShop = -2; }
    else S.truck += Math.sign(d) * sp;
  }
  // camera follows truck
  var want = Math.max(0, Math.min(Math.max(0, STREET_LEN - W), S.truck - W * 0.5));
  if (STREET_LEN < W) want = (STREET_LEN - W) / 2;
  cam += (want - cam) * Math.min(1, dt * 5);
  // near shop?
  var ns = -1;
  for (var i = 0; i < SHOPS.length; i++) if (Math.abs(S.truck - (shopX(i) + SHOP_W * 0.55)) < 30) ns = i;
  if (ns !== nearShop) {
    nearShop = ns;
    var eb = $('enterBtn');
    if (ns >= 0 && !target) { eb.classList.remove('hidden'); eb.textContent = (S.shops[ns].st === 'sold' ? 'Visit ' : 'Go into ') + SHOPS[ns].name;
      $('hint').textContent = 'Tap Go in, or tap another shop to drive on.'; }
    else { eb.classList.add('hidden'); if (!target) $('hint').textContent = allSold() ? 'Every shop on the street is signed up. Speed up time and watch it spread.' : 'Tap a shop to drive over and walk in.'; }
  }
}

// ---------------- simulation clock ----------------
var TIERS = [5, 10, 15, 20];
var acc = 0, hudAcc = 0, saveAcc = 0;
function simStep(dtReal) {
  var sp = S.speed, days = dtReal * sp / DAY;
  var prevDay = S.day;
  S.day += days; S.hour = (S.hour + days * 24) % 24;
  // patrons activity factor by hour
  var h = S.hour, act = (h >= 10 && h < 23) ? (h >= 17 && h < 22 ? 1.3 : 0.8) : 0.08;
  S.shops.forEach(function (s, i) {
    if (s.st !== 'sold') return;
    var u = days * act * (2.2 + i * 0.3) * (s.tier ? 1.25 : 1); // new sign-ups per day-ish
    s.users += u; S.users += u;
    var p = days * act * (9 + i);
    s.plays += p; S.plays += p;
    var d = days * act * (6 + i * 0.5);
    s.drinks += d; S.drinks += d; S.sales += d * 5.5;
    // paid tier decisions: after a shop has been live a couple of days, chance to pick a plan, can upgrade later
    if (S.day - s.soldDay > 1.5 && S.day > s.nextTier) {
      s.nextTier = S.day + 4 + Math.random() * 6;
      var opts = TIERS.filter(function (x) { return x > s.tier; });
      if (opts.length && Math.random() < (s.tier ? 0.35 : 0.6)) {
        var pick = opts[Math.floor(Math.random() * Math.min(opts.length, s.tier ? 2 : 3))];
        s.tier = pick; S.ads = S.shops.filter(function (q) { return q.tier > 0; }).length + Math.floor(S.remoteShops * 0.3);
        feed(SHOPS[i].name + ' upgraded to the $' + pick + '/mo plan with ad tools.', true);
        if (curShop === i) shopStats();
      }
    }
  });
  // organic spread after the street is sold
  if (allSold()) {
    var months = S.day / 30;
    S.spread = Math.min(1, S.spread + days / 150);
    var K = 24000; var growth = days * (0.25 + 0.05 * S.remoteShops) * Math.max(0, 1 - S.remoteShops / K); // logistic: fast early, levels off worldwide
    S.remoteShops += growth;
    S.remoteUsers += days * S.remoteShops * 2.6 * act + days * 0.5;
    S.sales += days * S.remoteShops * 20 * act;
    S.plays += days * S.remoteShops * 8 * act;
    S.ads = S.shops.filter(function (q) { return q.tier > 0; }).length + Math.floor(S.remoteShops * 0.3);
  }
  // monthly billing
  var m = Math.floor(S.day / 30);
  while (S.lastMonth < m) {
    S.lastMonth++;
    var rev = 0; S.shops.forEach(function (s) { rev += s.tier; });
    rev += S.remoteShops * 0.3 * 11; // remote paid shops average tier
    var rate = S.lastMonth <= 6 ? 0.40 : 0.10;
    S.comm += rev * rate; S.monthsPaid++;
    if (rev > 0) feed('Month ' + S.lastMonth + ' paid: ' + money(rev * rate) + ' commission (' + Math.round(rate * 100) + '%).', true);
    else feed('Month ' + S.lastMonth + ': all shops still on the free plan.', false);
  }
  // live commission accrual within the month (smooth ticker)
  var cur = 0; S.shops.forEach(function (s) { cur += s.tier; }); cur += S.remoteShops * 0.3 * 11;
  S.commLive = cur * (m < 6 ? 0.4 : 0.1) * (S.day / 30 - m);
}
function commShown() { return S.comm + (S.commLive || 0); }

// ---------------- shop interior ----------------
var curShop = -1, patrons = [], spawnT = 0, chat = null, frameLoaded = false;
var SLOTS = { door: 0.06, tvL: 0.27, tvR: 0.73, bar: 0.86 };

function openShop(i) {
  curShop = i; patrons = []; spawnT = 0.5;
  $('shop').classList.remove('hidden');
  $('shopName').textContent = SHOPS[i].name;
  var sold = S.shops[i].st === 'sold';
  setShopState();
  $('shopStats').classList.toggle('hidden', !sold);
  if (sold) { mountGame(); shopStats(); soldDialog(); } else { unmountGame(); startChat(i); }
  S.shops[i].visits++;
  resize();
}
function setShopState() {
  var s = S.shops[curShop], el = $('shopState');
  el.textContent = s.st === 'sold' ? (s.tier ? 'Signed · $' + s.tier + '/mo' : 'Signed up · free') : s.st === 'maybe' ? 'Maybe later' : s.st === 'no' ? 'Said no' : 'Not signed';
  el.className = s.st === 'sold' ? 'sold' : '';
}
function mountGame() {
  var tv = $('tvWrap'); if (tv.querySelector('iframe')) return;
  var f = document.createElement('iframe'); f.src = GAME; f.title = 'Bubble Hockey on the shop TV'; f.setAttribute('allow', 'autoplay'); f.loading = 'eager';
  f.onload = function () { muteFrame(f); };
  tv.appendChild(f); $('tvOff').classList.add('hidden'); $('tvTag').classList.remove('hidden');
  var k = tv.clientWidth / 960; f.style.transform = 'scale(' + k + ')';
  // keep muting for a few seconds in case the game unmutes itself when watch mode starts
  var n = 0, iv = setInterval(function () { muteFrame(f); if (++n > 12 || !f.isConnected) clearInterval(iv); }, 500);
}
function muteFrame(f) {
  try { var d0 = f.contentDocument; if (d0 && !d0.getElementById('assocHide')) { var st = d0.createElement('style'); st.id = 'assocHide';
      st.textContent = '#s123tv,#s123tv *,#gprac,#watchBtn,#join,#fbBtn,#ztpFbB,#ztppb,#zinvB,#kjoin,[id^="ztpInvite"],#big{display:none!important}'; (d0.head || d0.documentElement).appendChild(st); } } catch (e) {}
  try { var w = f.contentWindow; w.BH_MUTE = true; var d = f.contentDocument; d.querySelectorAll('audio,video').forEach(function (a) { a.muted = true; }); } catch (e) {}
}
function unmountGame() { var f = $('tvWrap').querySelector('iframe'); if (f) f.remove(); $('tvOff').classList.remove('hidden'); $('tvTag').classList.add('hidden'); }
$('leaveBtn').onclick = function () { closeShop(); };
function closeShop() { curShop = -1; chat = null; unmountGame(); $('shop').classList.add('hidden'); nearShop = -2; save(); hud(); updateSpeedUI(); }

function shopStats() {
  if (curShop < 0) return; var s = S.shops[curShop];
  $('pIn').textContent = patrons.filter(function (p) { return p.state !== 'leave'; }).length;
  $('pPlay').textContent = patrons.filter(function (p) { return p.state === 'play'; }).length;
  $('pUsers').textContent = Math.floor(s.users);
  $('pTier').textContent = s.tier ? '$' + s.tier + '/mo' : 'Free';
}

// ---- chat ----
function startChat(i) {
  var sh = SHOPS[i], s = S.shops[i];
  chat = { step: 0, score: 0, used: [] };
  var d = $('dialog'); d.innerHTML = '';
  bubble(d, 'own', sh.owner + ', owner', s.st === 'maybe' ? "Oh, you're back. Still thinking about it." : s.st === 'no' ? "You again? I said no before." : sh.greet);
  setTimeout(function () { if (curShop !== i || !chat) return; bubble(d, 'me', null, "Hi " + sh.owner + ", I'm " + S.name + " with Zero to Phi. We put free arcade games like Bubble Hockey on shop screens."); }, 500);
  setTimeout(function () { if (curShop !== i || !chat) return; bubble(d, 'own', sh.owner, sh.obj); replies(d, i); }, 1200);
}
function bubble(d, who, name, text) {
  var b = document.createElement('div'); b.className = 'bubble ' + who; if (name) { var s = document.createElement('small'); s.textContent = name; b.appendChild(s); } b.appendChild(document.createTextNode(text));
  d.appendChild(b); while (d.querySelectorAll('.bubble').length > 3) d.removeChild(d.querySelector('.bubble'));
  return b;
}
function replies(d, i) {
  var r = document.createElement('div'); r.className = 'replies';
  var opts = REPLIES.filter(function (o) { return chat.used.indexOf(o.k) < 0; });
  opts.slice(0, 3).forEach(function (o) {
    var b = document.createElement('button'); b.textContent = o.t;
    b.onclick = function () { pick(d, i, o, r); };
    r.appendChild(b);
  });
  d.appendChild(r);
}
function pick(d, i, o, r) {
  r.remove(); chat.used.push(o.k); chat.step++;
  var good = o.good.indexOf(SHOPS[i].id) >= 0; chat.score += good ? 2 : 1;
  bubble(d, 'me', null, o.t);
  var sh = SHOPS[i];
  if (chat.step < 2) {
    setTimeout(function () { if (curShop !== i || !chat) return; bubble(d, 'own', sh.owner, good ? OBJ2[o.k] : "Hmm. " + OBJ2[o.k]); replies(d, i); }, 650);
  } else {
    setTimeout(function () { if (curShop !== i || !chat) return; decide(d, i); }, 700);
  }
}
function decide(d, i) {
  var s = S.shops[i], sh = SHOPS[i];
  var pYes = 0.25 + chat.score * 0.14 + (s.st === 'maybe' ? 0.15 : 0) + (s.visits > 2 ? 0.08 : 0) - (s.st === 'no' ? 0.1 : 0);
  pYes = Math.max(0.1, Math.min(0.92, pYes));
  var roll = Math.random(), out;
  if (roll < pYes) out = 'yes'; else if (roll < pYes + (1 - pYes) * 0.6) out = 'maybe'; else out = 'no';
  var line = out === 'yes' ? "You know what, let's do it. Put it on the TV." : out === 'maybe' ? "Maybe later. Let me think about it and come back." : "No thanks, not for us right now.";
  bubble(d, 'own', sh.owner, line);
  var o = document.createElement('div'); o.className = 'outcome';
  if (out === 'yes') {
    s.st = 'sold'; s.soldDay = S.day; s.nextTier = S.day + 2;
    feed(sh.name + ' signed up! Bubble Hockey is on their TV.', false);
    var b = document.createElement('button'); b.className = 'btn teal'; b.textContent = 'Set up the TV';
    b.onclick = function () { mountGame(); $('shopStats').classList.remove('hidden'); setShopState(); shopStats(); soldDialog(); if (allSold()) { toast('Every shop on the street is signed up!<br><small>Speed-up unlocked</small>'); updateSpeedUI(); } };
    o.appendChild(b);
  } else {
    s.st = out === 'maybe' ? 'maybe' : 'no'; setShopState();
    var b2 = document.createElement('button'); b2.className = 'btn ghost'; b2.textContent = 'Back to the street'; b2.onclick = closeShop;
    var b3 = document.createElement('button'); b3.className = 'btn gold'; b3.textContent = 'Pitch again'; b3.onclick = function () { startChat(i); };
    o.appendChild(b2); o.appendChild(b3);
  }
  d.appendChild(o); save(); hud();
}
function soldDialog() {
  var d = $('dialog'), s = S.shops[curShop]; d.innerHTML = '';
  bubble(d, 'own', SHOPS[curShop].owner, s.tier ? "The ad plan is working nicely. Customers love the games." : "People keep scanning in to play. It's bringing life to the place.");
  var o = document.createElement('div'); o.className = 'outcome';
  var b = document.createElement('button'); b.className = 'btn gold'; b.textContent = allSold() ? 'Back to the street · watch it spread' : 'Back to the street · next shop'; b.onclick = closeShop;
  o.appendChild(b); d.appendChild(o);
}

// ---- patrons ----
function updatePatrons(dt, t) { dt = dtRealLast;
  if (curShop < 0) return;
  var s = S.shops[curShop];
  if (s.st === 'sold') {
    spawnT -= dt;
    var cap = 7;
    if (spawnT <= 0 && patrons.length < cap) {
      spawnT = 1.6 + Math.random() * 2.4;
      var act = (S.hour >= 9 && S.hour < 23.5) ? 1 : 0.3;
      if (Math.random() < act + 0.2) patrons.push({ x: -0.05, tx: 0, state: 'in', timer: 0, skin: SKINS[Math.floor(Math.random() * 6)], shirt: SHIRTS[Math.floor(Math.random() * 8)], side: Math.random() < .5 ? 'tvL' : 'tvR', drink: false, ph: Math.random() * 6, seat: Math.random() });
    }
  }
  var playing = patrons.filter(function (p) { return p.state === 'play'; });
  patrons.forEach(function (p) {
    p.timer -= dt;
    var goal = p.tx;
    switch (p.state) {
      case 'in': p.tx = 0.18 + p.seat * 0.1; if (Math.abs(p.x - p.tx) < 0.01) { p.state = Math.random() < 0.7 ? 'toScan' : 'toBar'; } break;
      case 'toScan': p.tx = SLOTS[p.side] + (p.side === 'tvL' ? -0.05 : 0.05); if (Math.abs(p.x - p.tx) < 0.01) { p.state = 'scan'; p.timer = 1.6; } break;
      case 'scan': if (p.timer <= 0) { p.state = 'queue'; p.tx = SLOTS[p.side]; } break;
      case 'queue': // wait for a free rod side
        var busy = patrons.some(function (q) { return q !== p && q.side === p.side && (q.state === 'play' || q.state === 'toPlay'); });
        if (!busy) { p.state = 'toPlay'; }
        else if (p.timer < -6) { p.state = 'toBar'; }
        break;
      case 'toPlay': p.tx = SLOTS[p.side]; if (Math.abs(p.x - p.tx) < 0.01) { p.state = 'play'; p.timer = 7 + Math.random() * 6; s.plays += 0; } break;
      case 'play': if (p.timer <= 0) { p.state = Math.random() < 0.65 ? 'toBar' : 'leave'; if (p.state === 'leave') p.tx = -0.08; } break;
      case 'toBar': p.tx = 0.80 + p.seat * 0.12; if (Math.abs(p.x - p.tx) < 0.01) { p.state = 'bar'; p.timer = 1.4; } break;
      case 'bar': if (p.timer <= 0) { p.drink = true; p.state = 'sit'; p.timer = 5 + Math.random() * 5; } break;
      case 'sit': if (p.timer <= 0) { p.state = 'leave'; p.tx = -0.08; } break;
    }
    var sp = 0.16 * dt * (p.state === 'leave' ? 1.2 : 1);
    if (p.state !== 'scan' && p.state !== 'play' && p.state !== 'bar' && p.state !== 'sit' && p.state !== 'queue') { var dd = p.tx - p.x; if (Math.abs(dd) > sp) p.x += Math.sign(dd) * sp; else p.x = p.tx; }
    if (p.state === 'queue') { var dq = p.tx - p.x; if (Math.abs(dq) > sp) p.x += Math.sign(dq) * sp; }
  });
  patrons = patrons.filter(function (p) { return !(p.state === 'leave' && p.x < -0.06); });
}

function drawInterior(t) {
  if (curShop < 0) return;
  var c = sctx, sh = SHOPS[curShop], s = S.shops[curShop], n = nightAmt();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, SW, SH);
  var floorY = SH * 0.78;
  // wall
  var wg = c.createLinearGradient(0, 0, 0, floorY); wg.addColorStop(0, mix(sh.col, '#0b0e1f', 0.55 + n * 0.2)); wg.addColorStop(1, mix(sh.col, '#0b0e1f', 0.75 + n * 0.15));
  c.fillStyle = wg; c.fillRect(0, 0, SW, floorY);
  // floor
  c.fillStyle = mix('#3a3350', '#221e36', n); c.fillRect(0, floorY, SW, SH - floorY);
  c.strokeStyle = 'rgba(255,255,255,.05)'; for (var fx = 0; fx < SW; fx += 40) { c.beginPath(); c.moveTo(fx, floorY); c.lineTo(fx - 20, SH); c.stroke(); }
  // door
  c.fillStyle = '#14122a'; c.fillRect(0, floorY - SH * 0.62, SW * 0.10, SH * 0.62);
  c.fillStyle = 'rgba(200,225,255,.18)'; c.fillRect(SW * 0.015, floorY - SH * 0.58, SW * 0.07, SH * 0.3);
  // game table (bubble hockey) in middle
  var gx = SW * 0.5, gw = SW * 0.36, gy = floorY - SH * 0.10;
  // wall TV glow above table
  var tg = c.createRadialGradient(gx, 0, 4, gx, 0, SW * 0.4); tg.addColorStop(0, s.st === 'sold' ? 'rgba(94,242,200,.18)' : 'rgba(255,255,255,.04)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = tg; c.fillRect(0, 0, SW, floorY);
  // table top
  c.fillStyle = '#1d2347'; roundRect(c, gx - gw / 2, gy - SH * 0.10, gw, SH * 0.12, 6); c.fill();
  c.fillStyle = s.st === 'sold' ? '#dfeeff' : '#2b3158'; roundRect(c, gx - gw / 2 + 5, gy - SH * 0.09, gw - 10, SH * 0.09, 4); c.fill();
  if (s.st === 'sold') { var m = mini[curShop]; c.fillStyle = '#111'; c.beginPath(); c.arc(gx - gw / 2 + 5 + m.px * (gw - 10), gy - SH * 0.085 + m.py * SH * 0.075, 3, 0, 7); c.fill();
    c.strokeStyle = 'rgba(224,74,74,.8)'; c.beginPath(); c.moveTo(gx, gy - SH * 0.09); c.lineTo(gx, gy - SH * 0.005); c.stroke(); }
  else { c.fillStyle = 'rgba(255,255,255,.35)'; c.font = '600 10px system-ui'; c.textAlign = 'center'; c.fillText('space for a game', gx, gy - SH * 0.04); }
  c.fillStyle = '#12152c'; c.fillRect(gx - gw / 2 + 8, gy + SH * 0.02, 6, floorY - gy - SH * 0.02 + SH * 0.1); c.fillRect(gx + gw / 2 - 14, gy + SH * 0.02, 6, floorY - gy - SH * 0.02 + SH * 0.1);
  // rods handles
  c.fillStyle = '#888'; for (var r = 0; r < 3; r++) { c.fillRect(gx - gw / 2 - 8, gy - SH * 0.085 + r * SH * 0.028, 8, 3); c.fillRect(gx + gw / 2, gy - SH * 0.085 + r * SH * 0.028, 8, 3); }
  // counter on right
  var bx = SW * 0.80;
  c.fillStyle = mix(sh.awn, '#0b0e1f', 0.35); c.fillRect(bx, floorY - SH * 0.22, SW - bx, SH * 0.22 + SH * 0.08);
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(bx, floorY - SH * 0.22, SW - bx, 4);
  c.fillStyle = '#fff'; c.font = '800 10px system-ui'; c.textAlign = 'center'; c.fillText(sh.kind === 'laundry' ? 'DESK' : sh.kind === 'barber' ? 'MIRROR' : 'COUNTER', bx + (SW - bx) / 2, floorY - SH * 0.12);
  // owner behind counter
  drawPerson(c, bx + (SW - bx) * 0.55, floorY - SH * 0.21, Math.min(64, SH * 0.36), sh.col, SKINS[2], 'idle', t);
  c.fillStyle = GOLD; c.font = '700 9px system-ui'; c.fillText(sh.owner, bx + (SW - bx) * 0.55, floorY - SH * 0.21 - Math.min(64, SH * 0.36) - 4);
  // stools
  for (var k = 0; k < 2; k++) { var sx = 0.70 * SW + k * 0.0; }
  // associate (you) when not sold: standing left of table talking
  var size = Math.min(70, SH * 0.42);
  if (s.st !== 'sold') {
    drawPerson(c, SW * 0.24, floorY + SH * 0.10, size, GOLD, SKINS[1], 'idle', t);
    c.fillStyle = TEAL; c.font = '700 9px system-ui'; c.fillText(S.name, SW * 0.24, floorY + SH * 0.10 - size - 4);
  } else {
    // patrons, sorted by depth
    patrons.slice().forEach(function (p) {
      var px = p.x * SW, py = floorY + SH * 0.12;
      var pose = 'walk';
      if (p.state === 'scan') pose = 'scan'; else if (p.state === 'play') pose = 'play'; else if (p.state === 'sit' || p.state === 'bar') pose = p.drink ? 'drink' : 'idle';
      else if (p.state === 'queue') pose = 'idle';
      if (p.state === 'play' || p.state === 'scan') py = floorY + SH * 0.06;
      drawPerson(c, px, py, size * 0.9, p.shirt, p.skin, pose, t + p.ph);
      if (p.state === 'scan') { // scan beam to QR on table
        c.strokeStyle = 'rgba(94,242,200,' + (0.4 + 0.4 * Math.sin(t * 8)) + ')'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(px, py - size * 0.75); c.lineTo(gx + (p.side === 'tvL' ? -gw * 0.3 : gw * 0.3), gy - SH * 0.05); c.stroke(); c.setLineDash([]);
        c.fillStyle = TEAL; c.font = '800 9px system-ui'; c.fillText('scan', px, py - size - 2);
      }
      if (p.drink && (p.state === 'sit' || p.state === 'bar')) { c.fillStyle = '#f6c66b'; c.fillRect(px + 9, py - size * 0.86, 5, 7); }
    });
    // QR stand on the table edge
    c.fillStyle = '#fff'; c.fillRect(gx - 7, gy + SH * 0.0 - 2, 14, 14); c.fillStyle = '#000'; c.fillRect(gx - 5, gy - 0, 4, 4); c.fillRect(gx + 1, gy + 4, 4, 4);
  }
}

// ---------------- radar ----------------
var radarZoom = 0; // 0 street, 1 city, 2 globe
var NODES = [];
(function () { for (var i = 0; i < 90; i++) { var a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()); NODES.push({ a: a, r: r, lat: (Math.random() - .5) * Math.PI * 0.9, lon: Math.random() * Math.PI * 2, d: Math.random() }); } })();
function drawRadar(t) {
  var c = rctx, N = 240; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, N, N);
  c.save(); c.beginPath(); c.arc(N / 2, N / 2, N / 2, 0, 7); c.clip();
  c.fillStyle = '#070a18'; c.fillRect(0, 0, N, N);
  var sold = soldCount();
  var total = sold + S.remoteShops;
  var want = total < 6 ? 0 : total < 40 ? 1 : 2;
  if (sold < 6) want = 0;
  radarZoom += (want - radarZoom) * 0.02;
  var z = radarZoom;
  // grid rings
  c.strokeStyle = 'rgba(94,242,200,.13)'; c.lineWidth = 1;
  for (var rr = 1; rr <= 3; rr++) { c.beginPath(); c.arc(120, 120, rr * 36, 0, 7); c.stroke(); }
  c.beginPath(); c.moveTo(120, 0); c.lineTo(120, 240); c.moveTo(0, 120); c.lineTo(240, 120); c.stroke();
  // sweep
  var sw = (t * 1.2) % (Math.PI * 2);
  var g = c.createConicGradient ? c.createConicGradient(sw, 120, 120) : null;
  if (g) { g.addColorStop(0, 'rgba(94,242,200,.22)'); g.addColorStop(0.12, 'rgba(94,242,200,0)'); g.addColorStop(1, 'rgba(94,242,200,0)'); c.fillStyle = g; c.fillRect(0, 0, 240, 240); }

  var aStreet = Math.max(0, 1 - z * 1.3), aCity = Math.max(0, 1 - Math.abs(z - 1) * 1.3), aGlobe = Math.max(0, (z - 1) * 1.1);
  if (aStreet > 0.01) {
    c.globalAlpha = aStreet;
    // street line with 6 shops
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 10; c.beginPath(); c.moveTo(20, 150); c.lineTo(220, 150); c.stroke();
    for (var i = 0; i < 6; i++) { var x = 40 + i * 32; c.fillStyle = S.shops[i].st === 'sold' ? GOLD : 'rgba(255,255,255,.35)'; c.fillRect(x - 9, 104, 18, 30);
      if (S.shops[i].st === 'sold') { c.shadowColor = GOLD; c.shadowBlur = 10; c.fillRect(x - 9, 104, 18, 30); c.shadowBlur = 0; } }
    var tx = 40 + (S.truck - shopX(0)) / (SHOP_W + GAP) * 32; c.fillStyle = TEAL; c.beginPath(); c.arc(Math.max(24, Math.min(216, tx)), 172, 5, 0, 7); c.fill();
    c.globalAlpha = 1;
  }
  if (aCity > 0.01) {
    c.globalAlpha = aCity;
    c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 3;
    for (var k = 0; k < 7; k++) { c.beginPath(); c.moveTo(k * 40 - 10, 0); c.lineTo(k * 40 + 20, 240); c.stroke(); c.beginPath(); c.moveTo(0, k * 40); c.lineTo(240, k * 40 - 15); c.stroke(); }
    var cityN = Math.min(NODES.length, Math.floor(6 + S.remoteShops));
    // threads from home
    c.strokeStyle = 'rgba(226,184,74,.55)'; c.lineWidth = 1.2;
    for (var j = 0; j < cityN - 6; j++) { var nd = NODES[j], nx = 120 + Math.cos(nd.a) * nd.r * 100, ny = 120 + Math.sin(nd.a) * nd.r * 100;
      c.beginPath(); c.moveTo(120, 120); c.quadraticCurveTo((120 + nx) / 2 + 10, (120 + ny) / 2 - 10, nx, ny); c.stroke();
      c.fillStyle = GOLD; c.beginPath(); c.arc(nx, ny, 2.6, 0, 7); c.fill(); }
    c.fillStyle = TEAL; c.beginPath(); c.arc(120, 120, 5, 0, 7); c.fill();
    c.globalAlpha = 1;
  }
  if (aGlobe > 0.01) {
    c.globalAlpha = Math.min(1, aGlobe);
    var R = 92, rot = t * 0.25;
    var gg = c.createRadialGradient(95, 90, 10, 120, 120, R); gg.addColorStop(0, '#1d3a5c'); gg.addColorStop(1, '#0a1630');
    c.fillStyle = gg; c.beginPath(); c.arc(120, 120, R, 0, 7); c.fill();
    c.strokeStyle = 'rgba(94,242,200,.22)'; c.lineWidth = 1;
    for (var la = -60; la <= 60; la += 30) { var yy = 120 + Math.sin(la * Math.PI / 180) * R, xr = Math.cos(la * Math.PI / 180) * R; c.beginPath(); c.ellipse(120, yy, xr, xr * 0.18, 0, 0, 7); c.stroke(); }
    for (var lo = 0; lo < 6; lo++) { var ph = rot + lo * Math.PI / 6; c.beginPath(); c.ellipse(120, 120, Math.abs(Math.cos(ph)) * R, R, 0, 0, 7); c.stroke(); }
    c.strokeStyle = 'rgba(226,184,74,.6)'; c.beginPath(); c.arc(120, 120, R, 0, 7); c.stroke();
    // golden threads wrapping the globe between lit cities
    var gn = Math.min(NODES.length, Math.floor(S.remoteShops / 2) + 3);
    var pts = [];
    for (var q = 0; q < gn; q++) { var nd2 = NODES[q], lon = nd2.lon + rot, vis = Math.cos(lon); if (vis < -0.05) { pts.push(null); continue; }
      pts.push([120 + Math.sin(lon) * Math.cos(nd2.lat) * R, 120 - Math.sin(nd2.lat) * R, vis]); }
    c.lineWidth = 1.1;
    for (var p1 = 0; p1 < pts.length; p1++) { if (!pts[p1]) continue; var p2 = (p1 + 1) % pts.length, p3 = (p1 + 3) % pts.length;
      [p2, p3].forEach(function (b) { if (!pts[b]) return; var A = pts[p1], B = pts[b]; c.strokeStyle = 'rgba(226,184,74,' + (0.35 + 0.35 * Math.min(A[2], B[2])) + ')';
        c.beginPath(); c.moveTo(A[0], A[1]); c.quadraticCurveTo((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 18, B[0], B[1]); c.stroke(); });
      c.fillStyle = '#ffe29a'; c.beginPath(); c.arc(pts[p1][0], pts[p1][1], 2.2, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }
  c.restore();
  $('radarLbl').textContent = z < 0.5 ? 'Street' : z < 1.5 ? 'City' : 'Globe';
}

// ---------------- main loop ----------------
var dtRealLast = 0.016;
  var last = performance.now(), time0 = last, frames = 0, costAcc = 0, costN = 0;
window.ASSOC_PERF = { avgMs: 0, maxMs: 0 };
function loop(now) {
  dtRealLast = Math.min(0.25, (now - last) / 1000); var dt = Math.min(0.1, dtRealLast); last = now;
  var t = (now - time0) / 1000;
  var t0 = performance.now();
  if (S && S.started) {
    simStep(dt);
    if (curShop < 0) { updateTruck(dt, t); drawStreet(t); drawRadar(t); }
    else { updatePatrons(dt, t); drawInterior(t); if (frames % 15 === 0) shopStats(); }
    hudAcc += dt; if (hudAcc > 0.25) { hudAcc = 0; var cs = S.comm; S.comm = commShown(); hud(); S.comm = cs; }
    saveAcc += dt; if (saveAcc > 3) { saveAcc = 0; save(); }
  }
  var cost = performance.now() - t0; costAcc += cost; costN++; if (cost > window.ASSOC_PERF.maxMs) window.ASSOC_PERF.maxMs = cost;
  if (costN >= 120) { window.ASSOC_PERF.avgMs = costAcc / costN; costAcc = 0; costN = 0; }
  frames++;
  requestAnimationFrame(loop);
}
resize();
requestAnimationFrame(loop);

// test hooks
window.ASSOC = {
  state: function () { return S; },
  sellAll: function () { S.shops.forEach(function (s) { if (s.st !== 'sold') { s.st = 'sold'; s.soldDay = S.day; } }); updateSpeedUI(); hud(); save(); },
  open: function (i) { goToShop(i); S.truck = shopX(i) + SHOP_W * 0.55; target = null; openShop(i); },
  speed: function (x) { S.speed = x; updateSpeedUI(); },
  patrons: function () { return patrons.map(function (p) { return [p.state, +p.x.toFixed(3), +p.tx.toFixed(3), +p.timer.toFixed(1)]; }); },
  skipDays: function (d) { var sp0 = S.speed; S.speed = 1; for (var k = 0; k < d * 10; k++) simStep(DAY / 10); S.speed = sp0; hud(); }
};
})();
