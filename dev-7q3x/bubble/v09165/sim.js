/* Bubble Hockey v0.9.150 — Consolidated Simulation Engine */
/* BUBBLE HOCKEY v0.9.101 (dev): sim_v09100 + net reset on whistle/faceoff/serve + watchdog + robust main-sim link; held-skater possession gravity (?hreach ?hgrav ?hcatch);
   tapShoot (?tapr ?tapsp ?tapshot=0); post-whistle staggered relax/glide. */
/* v0.9.103: copy of sim_v09102.js + speed-dependent block width (?blkmin ?blkv; goalies unchanged) + winger-to-centre catch x?ctrcatch (1.10)
   + centre wide carry (?ctrwide) with auto-poke only halfway into the extra (?ctrpoke) + loose-puck grab growth for every skater (?lslow ?ltime ?lcap ?lrate).
   v0.9.102: copy of sim_v09101.js + random tap aim (?tapspread), tap radius pop+shoot (?tapr; old tap-location radius is now ?taploc), slow-puck grab for the held skater (?hslow ?hslowr ?hslowv),
   fire-puck 'NET OFF' rip now pops the real net body (NETP) instead of a view-only knock that stuck the net tilted.
   v0.9.100: sim_v0999 + MAIN-GAME net whistle (NETP.whistle; pop = whistle + faceoff reset, no goal while off) + Justin's possession/momentum defaults (gloveR .002, feetR .0022, maxSpd 1, slide 2, overshoot .5).
   v0.9.99: copy of sim_v0998.js + pose reaction delay (GK.poseDelay) / ease (GK.poseEase), net body on dowels (Bubble.NETP) with rattle / pop-off / stability, 45-deg back-top slope in the net box,
   edge aims just outside / above the net (Bubble.EDGE), glove + high-body deflections (GKP.deflect). ?posedelay=0 ?netphys=0 ?netslope=0 ?edge=0 restore the old behaviour.
   v0.9.98: copy of sim_v0997.js + reaction delay on new shots, awareness/memory, hold-duration, high-catch mode 7.
   v0.9.97: copy of sim_v0996.js + goalie possession rework (Bubble.GKP: only the glove sphere and a slow-puck feet zone capture; everything else bounces), net defaults .154 x .112, slot 1.25 x puck diameter.
/* v0.9.96: copy of sim_v0994.js + Bubble.setNet(h, w, mesh, puckF) so the Goalie Practice Room can resize the net / mesh / puck collider live.
   v0.9.94: copy of sim_v0993.js. ?nets=h,w sets the net height and mouth width for physics AND view (default unchanged: .045 high, .14 wide).
   Values above .3 are metres on Justin's scale (goalie 1.727 m = .102 units, so 1 m = .0591): ?nets=1.22,1.83 = his real net (.072 x .108).
   ?nets=real is the same preset. Values .3 or below are game units (full mouth width). */
/* v0.9.93: net / post / goal-box / funnel collisions use the visible puck radius
   (PR = PR0 * 0.88) so the opening matches what you see. Board and player
   contact already used PR. ?puckfull=1 restores the old PR0 (.0176) net margins
   for comparison. Copy of sim_v0982.js with PRnet only at those collision sites.
   Reach, catch, poke and carry still use PR0.
*/
/* v0.9.82: post-goal wander then gather (chill / light skate, no hard dashes). Built on v0.9.81. */
/* v0.9.81: 15% bouncier than v0.9.80, disc ice contact, tighter glass when wrap is on,
   BoardHit / GlassBreak triggers, body-check reach +8%. Built on the v0.9.80 sim.
   ?glasswrap=0 ?boardhit=0 ?bh=0 ?glassbreak=0 */
/* v0.9.80: bouncier puck (boards/posts/nets/funnel) + rare goalie dig-out of the funnel before the
   slot drop (~4%, ?digout=0 off). Copy of sim_v0979.js. Goalie difficulty unchanged.
   ?goalbox=0 restores instant mouth-line goals. */
/* v0.9.79: goal only when the puck drops through the in-net funnel slot (BOX). Pucks can rattle
   inside the cage and bounce back out the mouth with no goal. Posts / net-off unchanged.
   Copy of sim_v0977.js plus the BOX interior. ?goalbox=0 restores instant mouth-line goals. */
/* v0.9.77: copy of sim_v0972.js. Puck collision radius is 88% of the visual (PR = PR0 * 0.88);
   PR0 stays the visual / reach / net-margin size. AI is sharper (higher diff, slightly faster,
   more drive-in plays, quicker goalie track, better glove chance). Glove proximity uses BH_GOALIE
   when the view has a posed catcher; pad/stick/body colliders can follow the pose too. */
/* v0.9.72: copy of sim_v0971.js + nearest-wins loose-puck gravity (GRAV). When the puck is loose, it is pulled toward the single nearest player's blade (not summed from everyone, so it can't hover between two sticks). Reach is a decent distance (~2-3x the tight blade magnet). Strength ramps up as the puck slows (fast shots/passes basically unaffected). Hysteresis keeps the target from flickering when two players are nearly even; a short grace after a shot/pass ignores the shooter's blade so it isn't sucked back. Players a human is holding ('on the guy'), and AI-controlled players, are preferred. ?grav=0..2 scales the pull (1 default, 0 off). The v0.9.71 MAGN all-blades pull stays off while GRAV is on so the two don't fight (?magn=1 re-enables it; ?grav=0 restores MAGN). Tight inverse-square blade magnet unchanged. */
/* v0.9.61: skater catch sphere raised a little above the head (CAP.hS) so a nearby high puck can be caught (view plays reachHigh/jump -> puckDown).
   Goalie catch height unchanged. Copy of sim_v0960.js. */
/* v0.9.60: goalie (and near-net skater) passes never travel through own goal mouth —
   ownNetHit thickened + always applied for goalies / near-own-net; if blocked, bank off boards,
   retarget, or clear up-and-out / hold. Fights ~1/3 as often (FT.chance). Glass breaks ~1/4
   (RIP.glassP .4 -> .1). Built from v0.9.59. */
/* v0.9.58: copy of sim_v0957.js. Goalie ~20% slower lateral slide (latSpd 1.28 vs 1.6) + ~0.25 s reaction delay before re-tracking cross-crease / sideways puck moves; straight-shot intercepts stay immediate. ?gk=57 restores the v0.9.57 goalie. Glove / full puck / first-bounce damping unchanged. */
/* v0.9.57: puck back to full size (PR = PR0 = .0176 everywhere); first-bounce damping kept. v0.9.56: copy of sim_v0955.js; goalie body/pads/stick contact uses the old puck radius PR0 (.0176), skaters keep PR (.0088). */
/* v0.9.55: copy of sim_v0954.js. Puck radius halved (PR .0176 -> .0088) for contact/boards/bodies; PR0 (old size) kept for reach, capture, poke, net/post margins. First bounce after a shot/pass loses 40% restitution (60% off a goalie). */
/* v0.9.54: copy of sim_v0953.js + content-mode block at the end (kid mode = no fights, o.zm in snap). Goalie unchanged. */
/* v0.9.43: unchanged copy of sim_v0942.js (version bump only). */
/* v0.9.53: copy of sim_v0952.js + the v0.9.53 block at the end (fight combos, goalie butterfly/smother/post lock). */
/* v0.9.42 (sim): fighters twice as tough by default (?fhp= toughness multiplier, default 2; damage per hit divided by it). Copy of sim_v0941.js. */
/* v0.9.41: same as sim_v0940.js plus a slow after-goal settle (sim.slowS, ?settle=) and CPU body checks in watch mode (sim.cpuChk), appended at the end. */
/* v0.9.40: same as sim_v0939.js plus FIGHT MODE appended at the end. */
/* BUBBLE HOCKEY v0.9.35 (forked from sim_v0929.js) - v0.1 - table-top rod hockey sim. Rink is 1 wide x 1.8 long. Team 0 defends the bottom goal and attacks up; team 1 is the
   point-mirror (x -> 1-x, y -> 1.8-y). Every player rides a fixed track (u = 0..1). AI slides everyone you are not touching. */
(function (root) {
  'use strict';
  var NETS = (function () { var q = typeof location !== 'undefined' ? location.search : '', m = q.match(/[?&]nets=([^&]+)/), h = (typeof location !== 'undefined' && /[?&]neth=([\d.]+)/.test(location.search) ? parseFloat(RegExp.$1) : .101), w = .154, M = .102 / 1.727, on = true;   // v0.9.97 defaults .154 wide x .112 high (Justin's practice numbers); ?nets=old = the previous .14 x .045
    if (m && /^old$/i.test(decodeURIComponent(m[1]))) { h = .045; w = .14; on = false; m = null; }
    if (m) { var v = decodeURIComponent(m[1]); if (/^real$/i.test(v)) v = '1.22,1.83'; var a = v.split(',').map(parseFloat);
      if (a[0] > 0) h = a[0] > .3 ? a[0] * M : a[0]; if (a[1] > 0) w = a[1] > .3 ? a[1] * M : a[1]; h = Math.max(.02, Math.min(.15, h)); w = Math.max(.06, Math.min(.3, w)); }
    return { h: h, w: w, on: on }; })();
  var L = 2.0, PR0 = .0176, PR = PR0 * .88, R = .034, GW = NETS.w / 2, GY = .128, BL = .66, REACH = .055, GOALP = 16.8 + Math.min(20, 8 * (1 / Math.max(.1, Math.min(2, parseFloat((location.search.match(/[?&]rspd=([\d.]+)/) || [])[1]) || .5)) - 1)),   // v0.9.39 longer goal pause for half-speed replays (tap still skips)
   _GP0 = 16.8, MAGR = .045, MAGK = .0007, WIN = 5, TIME = 180;
  var PUCKFULL = typeof location !== 'undefined' && /[?&]puckfull=1(?:&|$)/.test(location.search || '');
  var PRnet = PUCKFULL ? PR0 : PR;   // v0.9.93: collisions at the net match the visible puck unless ?puckfull=1
  // v0.3 tracks come from tracks.js (sketch pixels, Catmull-Rom). Team 0 = sketch green (guards y=L), team 1 = sketch blue (guards y=0).
  var TB = root.BUBBLE_TRACKS, SK = TB.sketch;
  function sk(q) { return [(q[1] - SK.y0) / (SK.y1 - SK.y0), (q[0] - SK.x0) / (SK.x1 - SK.x0) * L]; }
  function spline(P) { var out = [P[0]]; for (var j = 0; j < P.length - 1; j++) { var p0 = P[Math.max(0, j - 1)], p1 = P[j], p2 = P[j + 1], p3 = P[Math.min(P.length - 1, j + 2)];
      for (var k = 1; k <= 8; k++) { var t = k / 8, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(function (d) { return .5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3); })); } } return out; }
  var TR = []; [['green', 0], ['blue', 1]].forEach(function (g) { TB[g[0]].forEach(function (k) { var p = spline(k.pts.map(sk)), cum = [0], t = g[1];
    for (var j = 1; j < p.length; j++) cum.push(cum[j - 1] + Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]));
    TR.push({ p: p, cum: cum, len: cum[cum.length - 1], k: k.k, sl: k.sl, t: t, a: p[0], b: p[p.length - 1] }); }); });
  // v0.7 tunables. SL: visual/solid stick = 25% of the track's sl; the old reach is kept by a weak blade magnet out to (sl * MAGOUT).
  var SL = .25, MAGOUT = .85, MAG2K = .00035, AISPD = .98;
  // v0.8: snag (thumb-down pick), one-timer, body checks
  var SUP = { on: !qoff('sup'), re: .15, n: 24, blue: .25, blueTol: .08, lead: .02, minD: .12, clr: .1, wLane: 4, wBlue: 3, wRel: .5, wAng: .08, wFar: .06, wStick: .15, wNet: .05, k: 6 };
  var SNAG = { t: .45, spd: 4.2, free: .05 }, OT = { arm: 2.5, base: 2, press: 4, bounce: 3, max: 10, sp: 3.3 }, CHK = { min: .5, hard: 1.5, kb: .55, down: 1.0, cd: .4, maxO: .16 };   // v0.9.160: down 1.5 -> 1.0 s (~2/3)
  var FO = { vz: 1.05, grabZ: .03 };   // faceoff: puck pops straight up out of the centre slot
  var POKEX = 1.3;   // tap stick-check reach vs normal poke reach
  var NET = { post: .99, bar: .96, mesh: .25, give: .71 };   // v0.9.81 ~15% bouncier than v0.9.80; ?goalbox=0 unchanged.
  // v0.9.79 in-net goal box: floor funnels down to a slot ~50% bigger than the puck, depth ~half a player.
  // AV.h*.5*PSC ≈ .051. Slot = 1.5 * puck diameter. ?goalbox=0 = old instant-goal-on-mouth.
  var BOX = { on: !(typeof location !== 'undefined' && /[?&]goalbox=0(?:&|$)/.test(location.search)),
    ND: .07, NH: NETS.h, depth: .051, slot: 1.25 * PRnet * 2, slotPast: .035,
    rest: .55, give: .78, slope: 9, damp: .87, lip: .003 };   // v0.9.81 ~15% bouncier funnel rattle
  var DIGOUT = { on: !(typeof location !== 'undefined' && /[?&]digout=0(?:&|$)/.test(location.search || '')), p: .04, wait: .38, near: .16 };
  var GREACH = { t: .35, ext: .022, cd: .2 };   // quick goalie swipe: lunge toward d for t s, save area extends ext on that side
  var MOVE_SPRING = 30;   // thumb-held players trail the finger on a critically damped spring (rad/s; higher = crisper, lower = floatier)
  // v0.9.15 spring operator test: held player follows the thumb on a spring-damper with a little lag/overshoot. w = stiffness (rad/s), zeta = damping (1 = no overshoot).
  // ?spring=0 on the page that runs the sim (TV page for TV games, phone page for phone-vs-computer) = rigid (player sits exactly on the thumb's slot point).
  var SPRING = { on: !(typeof location !== 'undefined' && /[?&]spring=0/.test(location.search)), w: 24, zeta: .55 };
  var WHIP = .3;          // share of the carried puck's own velocity (glide + stick spin) a flick keeps
  var GKP = { on: !(typeof location !== 'undefined' && /[?&]gkposs=0/.test(location.search)), gloveR: .002, feetR: .0022, feetFwd: .012, maxSpd: 1, pull: .6, pullK: 2.2, shake: 1.4, downMul: 1.7, standHack: .3, holdDur: 2.6, deflect: .6, gloveCap: 2 };
  var GKM = { on: !(typeof location !== 'undefined' && /[?&]gkmom=0/.test(location.search)), accelMs: 150, slide: 2, overshoot: .5, fric: 4, padMul: .55 };   // v0.9.98 goalie momentum: accel ramp, pad-landing slide, slight overshoot on a big push. ?gkmom=0 off.   // v0.9.97 goalie possession: only the glove sphere (gloveR 0 = pose default) and a slow-puck feet zone capture; everything else bounces
  var EDGE = { on: !(typeof location !== 'undefined' && /[?&]edge=0/.test(location.search)), p: .22, lo: .8, hi: 1.12, upP: .5 };   // v0.9.99 AI edge aims: sometimes at the post / just outside it, tap shots sometimes just above the bar
  var FREEZE = { t: 5, glove: .42, gloveMax: 3.4, pause: 3.2, hack: .12 };   // goalie covers ~t s -> whistle; glove-save chance on hard shots to his glove side; coast time; chance scale for opponents knocking a covered puck loose
  var GD = { out: 1.5, back: .25, wPx: R, rateAI: 3.2, rateHand: 14, quiet: .9, wide: .33, brk: 1.0, norm: .62, push: .85, shove: 5 };   // goalie depth: out/back in goalie widths (R); AI settle rates; puck range he reacts to; breakaway share of max, normal share; body shove
  var WILD = { on: true, p: .15, k: .5, max: .75, bounce: .45 };   // v0.9.35: p .4 -> .15 (stays on the ice more)   // 'Wild puck': rebounds/rolling pucks lift more often/higher, livelier landings. on=false = exact v0.9 behaviour
  var AIF = { drive: .45, shootFar: .85, shootNear: .42 };   // AI forwards: chance a possession drives in (shoots only when close), otherwise shoot from up to shootFar
  var HACK = { r: .14, max: Infinity, reach: .035, kick: 1.3, steal: .35 };   // slow-mo scramble: taps make your players near the puck jab at it (max = cap on players in the sphere)
  // v0.9.16 conservative goalie (AI + auto-assist; a thumb on the goalie strip is unchanged): lateral cap as a share of the half net width (GW = post offset from centre) (tighter when a shot is likely),
  // depth multipliers on GD (out/brk/norm) and an extra squeeze when an opposing carrier is in shooting range with a lane.
  // v0.9.17 puck physics (Justin feedback). BNC: every board/post/crossbar bounce keeps n of the speed along the surface normal and t of the speed along it (both .8 = ~20% total speed lost per bounce); stick shots are untouched.
  // v0.9.20 switches: each new piece can be turned off on the page that runs the sim (TV page for TV games, phone page for phone-vs-computer) with ?face=0 ?pivot=0 ?hands=0 ?bnc=0 ?grav=0 (= v0.9.19 behaviour for that piece).
  function qoff(k) { return typeof location !== 'undefined' && new RegExp('[?&]' + k + '=0').test(location.search); }
  function qnum(k, def) { if (typeof location === 'undefined') return def; var m = String(location.search || '').match(new RegExp('[?&]' + k + '=(-?[\\d.]+)')); if (!m) return def; var v = parseFloat(m[1]); return isNaN(v) ? def : v; }
  var GRAV_SCALE = Math.max(0, Math.min(2, qnum('grav', 1)));
  // v0.9.21 KD: strong (non-big) checks can knock the hit skater down briefly, pushed off his slot spot. Chance rises from 0 at check speed min to p at CHK.hard; down t0..t1 s (can't play the puck), push = extra knockback per unit of check speed. ?kd=0 disables.
  // v0.9.24 BRD: players never leave the rink. Body centre clamped m inside the boards (x 0..1, y .05..L-.05); a check/knockdown/stretch that hits the boards
  // pings him back off them at >= v (rink/s; e = share of the incoming speed kept), at most once per cd s per player. Snap bpg = [counter, player, nx, ny].
  var BRD = { m: .02, v: .35, e: .45, cd: .3, minIn: .05, cr: .12 };   // cr = corner radius of the boards (matches the 3D rink)
  var KD = { on: !qoff('kd'), min: .8, p: .55, t0: .4, t1: .6, push: .35 };   // v0.9.160: ~2/3 duration, scaled by hit strength
  var V20 = { face: !qoff('face'), pivot: !qoff('pivot'), hands: !qoff('hands'), bnc: !qoff('bnc'), grav: GRAV_SCALE > 0 };
  // FACE: engine-chosen facing. Carrier faces up-ice / the net; an opponent within r turns his shoulder (body between checker and puck, stick reaches away). sh = 0 open .. 1 fully shielded.
  // Poke / passive stick-check success: pokeOpen when facing forward, pokeShield when fully shielded (blend between). turn = facing turn rate (rad/s).
  var FACE = { r: .12, pokeOpen: .7, pokeShield: .25, turn: 8, reach: .9 };
  // PIVOT: carrier held by a thumb: thumb = where the puck goes; he pivots around it. k = soft spring rate on the thumb point (1/s, high = nearly unnoticeable), stretch = max off-slot lean toward it.
  var PIVOT = { k: 22, stretch: .02 };
  // HANDS: stickhandling. Moving faster than vmin (rink/s): puck rocks across the blade amp rad at f Hz; slower: held on the forehand side (side rad).
  var HANDS = { vmin: .06, amp: .16, f: 2.2, side: .35, ease: 4 };
  // v0.9.26 DEKE (gear-shift zigzag): the carrier's thumb zigzags side to side (each swing >= amp rink units; n reversals within win s) -> stickhandle widens into a wide
  // side-to-side deke (wide rad, follows the current zig/zag side), with a slight lateral drift on the peg (drift rink/s, via the knock offset). A shot flick during the deke
  // releases from the current side and leans aim k toward it. ease = blend in/out per s. ?deke=0 off.
  var DEKE = { on: !qoff('deke'), amp: .035, n: 2, win: 1.0, wide: .9, drift: .12, aim: .18, ease: 6 };
  // v0.9.72 GRAV: nearest-wins claim on a loose puck. r = reach (rink units, ~2-3x tight blade magnet), k = accel at the blade (falls to 0 at r),
  // vmax = no pull at/above this puck speed, exp = how sharply strength rises as the puck slows, hyst = switch only if the new target is this fraction closer,
  // grace = s after a shot/pass where the shooter's blade is ignored, onMul = distance discount for a player a human/AI is "on", gkMul = goalies slightly less preferred,
  // scale = ?grav=0..2 (1 default, 0 off).
  var GRAV = { r: .30, k: 1.45, vmax: 1.35, exp: 1.5, hyst: .15, grace: .4, onMul: .72, gkMul: 1.12, scale: GRAV_SCALE };
  GRAV.hR = qnum('hreach', 1.35); GRAV.hK = qnum('hgrav', 1.8); GRAV.hC = qnum('hcatch', .012);   // v0.9.101: thumb-held skater only: reach x, pull x, extra blade-catch radius
  var GR = { k: qnum('grabr', 1.2) };   // v0.9.105 general grab/intercept sphere scale (radius + height), layered under blkmin / loose growth
  var TAP = { on: !/[?&]tapshot=0/.test(typeof location !== 'undefined' ? location.search : ''), r: qnum('taploc', .22), pr: qnum('tapr', .12), sp: qnum('tapsp', 3.2), depth: .012, spread: qnum('tapspread', 1) };   // v0.9.102: r = finger-to-carrier tap radius (now ?taploc), pr = PUCK circle of influence around your skater (?tapr): a tap with a loose puck inside it pops it to him + shoots; spread = random-aim margin x half a puck diameter (?tapspread)
  var HSLOW = { r: qnum('hslowr', .16), k: qnum('hslow', 6), vmax: qnum('hslowv', 2.4), exp: 2 };   // v0.9.102 speed-dependent grab for the thumb-held skater: within r of his blade, extra pull k x (1 - v/vmax)^exp (strongest on a slow puck, 0 at/above vmax)
  var BLK = { on: !/[?&]blk=0/.test(typeof location !== 'undefined' ? location.search : ''), min: qnum('blkmin', .25), v: qnum('blkv', 3.0) };   // v0.9.103: non-intended skater block/deflect width: 1 at slow speed, BLK.min at/above BLK.v (one-timer territory). Goalie and the intended receiver stay at full width. ?blk=0 off.
  var CTRC = { k: qnum('ctrcatch', 1.10) };   // v0.9.103: winger -> centre pass: the centre's catch/intercept radius is this times the usual reach
  var CTRW = { ex: qnum('ctrexag', 1.8), k: qnum('ctrwide', 1.5), poke: qnum('ctrpoke', .5) };   // v0.9.103: centre off the line to the net extends the carried puck laterally by k x one skater width (2R); auto-pokes only reach `poke` of that extra
  var LG = { slow: qnum('lslow', 1.8), time: qnum('ltime', .45), cap: qnum('lcap', 2.5), rate: qnum('lrate', 2.8), v: 1.5 };   // v0.9.103: all skaters' grab sphere grows as the puck slows and as time-loose rises, capped at `cap`. Fast pucks stay at 1 (block width still uses blkMul).
  // v0.9.71 MAGN tunables kept for ?magn=1 / ?grav=0. Off while GRAV is on so the two don't fight (summed MAGN can hover a puck between two blades).
  var magnWant = typeof location !== 'undefined' && /[?&]magn=1(?:&|$)/.test(location.search || '');
  var MAGN = { on: magnWant || (!qoff('magn') && !(GRAV_SCALE > 0)), r: .12, k: .45, ramp: 1, held: 1.8, gk: .35, vmax: 1.2 };
  // BNC v0.9.20: livelier boards 0.86 (v0.9.17-19: .8); heavy puck landing: restitution land, at most hops small hops then it sits.
  var BNC = V20.bnc ? { n: .96, t: .95, land: .55, hops: 3 } : { n: .88, t: .88 };   // v0.9.81 ~15% bouncier boards / landings
  // KNOCK: on a body check, a loose puck within r of the checked player (or one he carries) gets knocked along the checker's motion with chance p at speed sp (+ k x checker speed, capped at max).
  var KNOCK = { p: .65, r: .09, sp: 1.0, k: .3, max: 1.8 };
  // SCR: scramble pop-up. Two opposing sticks reach a loose puck within dt s of each other -> chance p it pops straight up at vz (hits the dome); untouchable until it drops (like the faceoff). cd = min s between scramble rolls; v = assumed stick closing speed (opponent counts if his blade is within reach + dt*v).
  var SCR = { dt: .15, p: .15, vz: 2.9, side: .3, reach: .02, cd: 2, v: .3 };
  // DOME: glass dome as an ellipsoid over the rink centre (half-width a, half-length b, height c, from arena_classic.glb glass_dome / ARENA_UNIT); e = restitution off the glass.
  var GLASSWRAP = !(typeof location !== 'undefined' && /[?&]glasswrap=0(?:&|$)/.test(location.search));
  var DOME = { a: GLASSWRAP ? .548 : .70, b: GLASSWRAP ? .985 : 1.05, c: .58, e: .90 };   // v0.9.81 tighter wall when glass meets boards; 15% livelier
  // v0.9.18 dead puck: a loose puck no stick has touched for t s (live play only, not airborne) -> whistle + faceoff at the nearest zone dot (end-zone dots if |y - centre| > zone, else centre ice).
  var DEAD = { t: 5, zone: .45 };
  // v0.9.25 MAX RIP: top of the existing flick range (phone sends 0.8..3.4). fire = puck catches fire (trail) for t s; net = a burning puck that hits a post/net frame knocks the net
  // off its moorings (whistle, centre serve), and a burning goal tears out the back mesh; glass = a burning puck at the very top that hits the boards/dome smashes the dome glass,
  // leaves, play resets with the dispenser arc serve. minSp = puck must still be this fast. ?rip=0 turns it off; ?riplo=1 lowers all three thresholds by .8 (testing).
  var RIP = { on: !qoff('rip'), fire: 3.0, net: 3.2, glass: 3.35, glassP: .1, t: 2.2, minSp: 1.2 }   // v0.9.60: glassP .4 -> .1 (~1/4 as often); v0.9.33 note: was halved once already;
  if (typeof location !== 'undefined' && /[?&]riplo=1/.test(location.search)) { RIP.fire -= .8; RIP.net -= .8; RIP.glass -= .8; }
  // v0.9.25 serves from the centre dispenser. open = opening faceoff: straight up, small jitter (most consistent). reg = crowd spectrum: sticks (both teams) within r of the slot
  // add up crowd c (each 1 - d/r); below tight it pops diagonally out through the widest gap between sticks (side speed falls as c rises); at/above tight it blasts straight up with sparks.
  // arc = reset after a glass smash: the dispenser chugs the puck out in an arc onto one of the four zone dots (height/spin vary). Puck bounciness on landing is unchanged (BNC).
  var LCHG = { on: /[?&]linechg=1/.test(typeof location !== 'undefined' ? location.search : '') };   // v0.9.107: line changes disabled behind a flag
  var SRV = { r: .14, tight: 2.6, side: [.55, .2], vzReg: [.85, 1.05], blast: 1.35, open: .05, arcVz: [1.15, 1.45], spin: .5, dots: [[.25, .36], [.75, .36], [.25, L - .36], [.75, L - .36]] };
  var GSAFE = { lat: .8, latShot: .85, outK: .8, shotK: .7, shotRange: .5 };
  // v0.9.35 PER: 3 periods of len s (clock stops during whistles/goal pauses), brk s intermission + line change, tied after 3 -> overtime sudden death. ?periods=0 = old untimed-to-5 game.
  var PER = { on: !qoff('periods'), n: 3, len: 180, brk: 7 };
  // v0.9.36 ?plen=<seconds per period, 60..600> and ?pn=<periods, 1..5>; break 7 s (dome-clock orbit on the TV)
  (function () { if (typeof location === 'undefined') return; var m = /[?&]plen=(\d+)/.exec(location.search), n = /[?&]pn=(\d)/.exec(location.search); if (m) PER.len = Math.max(60, Math.min(600, +m[1])); if (n) PER.n = Math.max(1, Math.min(5, +n[1])); })();
  // v0.9.35 GK: goalie tracks the puck laterally (share of the puck's x offset), hugs the puck-side post when the puck is behind the goal line
  var gk57 = typeof location !== 'undefined' && /[?&]gk=57(?:&|$)/.test(location.search);   // ?gk=57 = v0.9.57 goalie (full lat speed, no react delay)
  var GK = root.BH_GKT = { on: !qoff('gk'), track: .3, lat: .85, post: .3, pinch: .9, sharp: 1.0, shotV: .5, crossW: 1.15, shotS: 1.2, crossK: .45, yawBehind: .5,
    latSpd: gk57 ? 1.6 : 1.38, react: gk57 ? 0 : .16, dropDelay: .05, poseDelay: (typeof location !== 'undefined' && /[?&]posedelay=0/.test(location.search)) ? 0 : .2, poseEase: .35, shotReact: 0,  // v0.9.99 poseDelay: seconds before he makes a save POSE after a shot starts (positioning is unchanged), poseEase: seconds to ease into it (view); v0.9.98: delay before responding to a new inbound shot (0 = previous immediate intercept)
    aware: 'precise', memory: .33, awErr: { precise: 0, broad: .22, wide: .45 } };   // v0.9.58: latSpd replaces the old hard-coded 1.6 goalie slide multiplier (~20% slower); react = delay (s) before re-tracking sideways/cross-crease moves. ?gk=57 restores 1.6 / 0.
  // v0.9.35 KO: a check can knock the victim right off his peg (chance p0..p1 scaled by impact), slides away up to maxO, lies down t s, then blends back at rate back/s. JUT = held-skater stretch gain (2x farther off the peg). ?ko=0 ?jut=0
  var KO = { on: !qoff('ko'), p0: .25, p1: .4, push: .9, maxO: .3, back: 2.2 }, JUT = (qoff('jut') ? 1 : 2) * (function () { var m = /[?&]linestretch=(-?[\d.]+)/.exec(typeof location !== 'undefined' ? location.search : ''); var v = m ? parseFloat(m[1]) : 1.3; return isNaN(v) ? 1.3 : Math.max(.2, v); })();   // v0.9.137 linestretch: skaters reach further off their lanes (default 1.3)
  var AI = { goalieOut: .045, dMid: .22, dPress: .16, dStretch: .05, safeRe: .4, beat: .35, press: .055, rimP: .35, oneT: .4 };
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function proj(tr, x, y) { var best = 0, bd = 9; for (var j = 1; j < tr.p.length; j++) { var a = tr.p[j - 1], b = tr.p[j], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, f = cl(((x - a[0]) * dx + (y - a[1]) * dy) / l2, 0, 1), px = a[0] + dx * f - x, py = a[1] + dy * f - y, d = px * px + py * py;
    if (d < bd) { bd = d; best = (tr.cum[j - 1] + Math.sqrt(l2) * f) / tr.len; } } return best; }
  function pos(tr, u) { var s = cl(u, 0, 1) * tr.len; for (var j = 1; j < tr.p.length; j++) if (s <= tr.cum[j] || j === tr.p.length - 1) { var a = tr.p[j - 1], b = tr.p[j], f = (s - tr.cum[j - 1]) / ((tr.cum[j] - tr.cum[j - 1]) || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; } }
  function adiff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
  // v0.9.51 goalie moves (drive the authored poses AND the save area): 0 neutral, 1 ready, 2 pad (down, covers a side low), 3 low block (square, centre),
  // 4 launch (push off a post across: long reach), 5 smother (drop on a loose puck). gm[t] = [mode, target rink x, serial]. CAP = capture sphere for airborne pucks.
  var GM = { on: !/[?&]gm=0/.test(location.search), shotV: .9, tMax: .55, wide: 2.4, low: .5, pad: 1.5, highZ: .03, smR: (GKP.on ? .045 : .07), smV: .55, blockH: .5, hold: .55, holdN: .25, extPad: .02, extLaunch: .04, extLow: .006, T: .5 };
  var CAP = { on: !/[?&]cap=0/.test(location.search), z0: .016, r: .03, rG: .04, h: .075, hS: .115, v: 2.2, vG: 3.4 };
  function face(t) { return t ? 1 : -1; }   // y direction a team attacks
  function goalOf(t) { return t ? L - GY : GY; } // the goal line team t shoots at
  function Sim() { this.ai = [false, true]; this.diff = 1.0; this.reset(); }
  Sim.prototype.reset = function () { this.u = TR.map(function (tr) { return tr.k === 'G' || tr.k === 'D' ? .5 : .5; }); this.sc = [0, 0]; this.per = 1; this.time = PER.on ? PER.len : TIME; this.over = -1; this.grab = []; this.fing = []; for (var h0 = 0; h0 < 10; h0++) { this.grab.push(-1); this.fing.push(null); } this.side = 0; this.o = TR.map(function () { return [0, 0]; }); this.ko = TR.map(function () { return [0, 0]; }); this.dn = TR.map(function () { return 0; }); this.sn = TR.map(function () { return 0; }); this.ln = TR.map(function () { return 0; }); this.ot = [null, null]; this.lf = [-9, -9, -9, -9, -9, -9, -9, -9, -9, -9]; this.cd = {}; this.prevP = []; this.ang = TR.map(function (tr) { return tr.t ? Math.PI / 2 : -Math.PI / 2; }); this.fa = this.ang.slice(); this.sh = TR.map(function () { return 0; }); this.srvK = 'open'; this.faceoff(); };
  Sim.prototype.faceoff = function (pt) { this.fo = pt || [.5, L / 2]; this.p = this.fo.slice(); this.z = 0; this.vz = 0; this.launch = true; this.air = false; this.v = [(Math.random() - .5) * .25, (Math.random() - .5) * .25]; this.c = -1; this.pause = 1.1; this.msg = 'FACE OFF'; this.to = -1; this.cool = -1; this.coolT = 0; this.gravSkip = -1; this.gravSkipT = 0; this.gravI = -1; this.hold = 0; this.ev = ''; this.gone = 0; this.arc = null; this.fire = 0; this.rt = 0; this.inBox = -1; this.dig = null; this._digMark = -1; this._digT = 0; this._digGo = 0; };
  Sim.prototype.pp = function (i) { var q = pos(TR[i], this.u[i]), o = this.o ? this.o[i] : null; return o ? [q[0] + o[0], q[1] + o[1]] : q; };
  Sim.prototype.team = function (i) { return i < 6 ? 0 : 1; };
  Sim.prototype.carryPos = function () { var i = this.c, P = this.pp(i), a = this.ang[i], d = R * .5 + TR[i].sl * SL * .75 + PR0 * .9, x = P[0] + Math.cos(a) * d, y = P[1] + Math.sin(a) * d, bx = x, by = y;
    this._cwE = null; this._cwB = null;
    if (i >= 0 && TR[i].k === 'C' && (CTRW.k > 0 || CTRW.ex > 1)) { var t = this.team(i), gy = goalOf(t), peg = pos(TR[i], this.u[i]), tx = .5 - peg[0], ty = gy - peg[1], tl = Math.hypot(tx, ty) || 1, rx = -ty / tl, ry = tx / tl, off = (P[0] - peg[0]) * rx + (P[1] - peg[1]) * ry, sc = cl(Math.abs(off) / (2 * R), 0, 1), extra = CTRW.k * (2 * R) * sc * (off >= 0 ? 1 : -1) + (CTRW.ex - 1) * off;
      this._cwB = [x, y]; this._cwE = [rx * extra, ry * extra]; x += this._cwE[0]; y += this._cwE[1]; }
    return netOut([cl(x, PR0, 1 - PR0), cl(y, .05 + PR0, L - .05 - PR0)], PR0); };   // v0.9.103: centre off the line to the net extends the carried puck laterally; v0.9.35/24 cage + boards clamp
  Sim.prototype.tip = function (i) { var P = this.pp(i), a = this.ang[i], d = R * .5 + TR[i].sl * SL; return [P[0] + Math.cos(a) * d, P[1] + Math.sin(a) * d]; };
  Sim.prototype.release = function (dir, sp, to, pt) { var i = this.c; if (i < 0) return; var t0 = this.team(i), cp0 = this.carryPos(), d0 = pt ? [pt[0] - cp0[0], pt[1] - cp0[1]] : dir;
    // v0.9.60: never let a goalie (or any skater releasing near his own net) fire a pass/clear through his own mouth — bank, retarget already handled by caller; here force an up-and-out clear
    var nearOwn = TR[i].k === 'G' || Math.abs(cp0[1] - (t0 ? GY : L - GY)) < .55;
    if (nearOwn && this.ownNetHit(t0, cp0, d0)) { var alt = this.safeClearDir(t0, cp0); dir = alt; pt = null; to = -1; var sx = this.stat = this.stat || {}; sx.ownNetAvoid = (sx.ownNetAvoid || 0) + 1; }
    else if (this.ai[t0] && !this.held(t0) && this.ownNetHit(t0, cp0, d0)) { var alt2 = this.safeClearDir(t0, cp0); dir = alt2; pt = null; to = -1; var sx2 = this.stat = this.stat || {}; sx2.ownNetAvoid = (sx2.ownNetAvoid || 0) + 1; }
    var m = Math.hypot(dir[0], dir[1]) || 1; this.ang[i] = Math.atan2(dir[1], dir[0]); this.swing = [i, .18]; this.p = this.carryPos(); if (pt) { dir = [pt[0] - this.p[0], pt[1] - this.p[1]]; m = Math.hypot(dir[0], dir[1]) || 1; }
    // final belt: if the resolved velocity still clips own net, shove it up-and-out
    if (this.ownNetHit(t0, this.p, dir)) { dir = this.safeClearDir(t0, this.p); m = Math.hypot(dir[0], dir[1]) || 1; pt = null; to = -1; var sx3 = this.stat = this.stat || {}; sx3.ownNetAvoid = (sx3.ownNetAvoid || 0) + 1; }
    this.v = [dir[0] / m * sp, dir[1] / m * sp]; this.cool = i; this.coolT = .25; this.gravSkip = i; this.gravSkipT = GRAV.grace; this.gravI = -1; this.z = 0; this.vz = sp > 2.0 ? Math.min(.6, (sp - 2.0) * .6 * (.3 + Math.random())) : 0; this.to = to == null ? -1 : to; this.pf = i; this.c = -1; this.hold = 0; this.side = 0; };
  // v0.9.35 net box helpers: inside(p, g) = point within goal g's cage footprint (+pad); netOut pushes a point out through the nearest face; ownNetHit = pass/clear line from p along d crosses team t's own net
  function netD() { return BOX.on ? BOX.ND : .05; }
  function netIn(p, g, pad) { var gl = g ? L - GY : GY, dir = g ? 1 : -1, past = (p[1] - gl) * dir; return past > -pad && past < netD() + pad && Math.abs(p[0] - .5) < GW + pad; }
  function netOut(p, pad) { for (var g = 0; g < 2; g++) { if (!netIn(p, g, pad)) continue; var gl = g ? L - GY : GY, dir = g ? 1 : -1, past = (p[1] - gl) * dir, bx = p[0] - .5, dF = past + pad, dB = netD() + pad - past, dS = GW + pad - Math.abs(bx), m = Math.min(dF, dB, dS);
      if (m === dS) p[0] = .5 + (bx > 0 ? 1 : -1) * (GW + pad); else if (m === dB) p[1] = gl + dir * (.05 + pad); else p[1] = gl - dir * pad; } return p; }
  // v0.9.60: thicker mouth pad + longer sample; also flags a target sitting behind/inside own cage
  Sim.prototype.ownNetHit = function (t, p, d) { var m = Math.hypot(d[0], d[1]) || 1, g = t ? 0 : 1, pad = Math.max(PR0 * 2.2, GW * .55); for (var s = .01; s < 1.1; s += .008) { if (netIn([p[0] + d[0] / m * s, p[1] + d[1] / m * s], g, pad)) return true; } return false; };
  Sim.prototype.safeClearDir = function (t, p) { var cpx = p[0], side = cpx < .5 ? -1 : 1, ownY = t ? GY : L - GY, behind = (p[1] - ownY) * face(t) < .02;
    // prefer hard up-and-out along the near boards; if that still clips, go almost pure up-ice
    var d1 = [side * .95, face(t) * (behind ? .35 : .75)]; if (!this.ownNetHit(t, p, d1)) return d1;
    var d2 = [side * 1.2, face(t) * .15]; if (!this.ownNetHit(t, p, d2)) return d2;
    return [side * .5, face(t)]; };
  Sim.prototype.dekeStep = function (i, dt) { var F = DEKE.on ? this.fg(i) : null, z = this.dz;
    if (!F) { this.dz = null; this.dk = Math.max(0, (this.dk || 0) - dt * DEKE.ease); return; }
    if (!z || z.i !== i) z = this.dz = { i: i, ext: F[0], d: 0, rv: [] };
    var clk = this.clk || 0; if (z.d >= 0 && F[0] > z.ext || z.d <= 0 && F[0] < z.ext) { if (z.d === 0 && Math.abs(F[0] - z.ext) > DEKE.amp) z.d = F[0] > z.ext ? 1 : -1; if (z.d !== 0) z.ext = F[0]; }
    else if (Math.abs(F[0] - z.ext) > DEKE.amp) { z.d = F[0] > z.ext ? 1 : -1; z.ext = F[0]; z.rv.push(clk); }
    z.rv = z.rv.filter(function (c) { return clk - c < DEKE.win; }); var on = z.rv.length >= DEKE.n, was = (this.dk || 0) > .5;
    this.dk = cl((this.dk || 0) + (on ? 1 : -1) * dt * DEKE.ease, 0, 1);
    if (this.dk > .5 && !was) { this.dke = [(this.dke ? this.dke[0] : 0) + 1, i, z.d]; var s = this.stat = this.stat || {}; s.deke = (s.deke || 0) + 1; }
    if (this.dk > 0 && z.d) { var kv = this.ko[i]; kv[0] += z.d * DEKE.drift * this.dk * dt; } };
  Sim.prototype.shoot = function (dir, sp) { var i = this.c; if (i < 0) return; var t = this.team(i), cp = this.carryPos(), gy = goalOf(t);
    if (dir && (this.dk || 0) > .3 && this.dz && this.dz.d) { var dm = Math.hypot(dir[0], dir[1]) || 1; dir = [dir[0] + this.dz.d * DEKE.aim * dm, dir[1]]; this.dks = [(this.dks ? this.dks[0] : 0) + 1, i, this.dz.d]; var s2 = this.stat = this.stat || {}; s2.dekeShot = (s2.dekeShot || 0) + 1; }
    if (!dir) { var ln = this.lane(cp, t); dir = [ln[0], ln[1]]; var pt = [ln[3][0] + (Math.random() - .5) * .03, ln[3][1]]; sp = 2.8; }
    this.release(dir, cl(sp || 2.6, 1.4, 3.5), null, pt); this.ev = 'shot'; };
  Sim.prototype.tapAim = function (t) { var gy = goalOf(t), nh = (BOX && BOX.NH) || .045, m = PR0 * Math.max(0, TAP.spread);   // v0.9.102: uniform random point in the mouth grown by half a puck diameter (x spread) left/right/top; bottom = ice
    return { x: .5 - GW - m + Math.random() * 2 * (GW + m), z: Math.random() * (nh + m), gy: gy }; };
  Sim.prototype.tapShoot = function () { var i = this.c; if (i < 0) return; var t = this.team(i), cp = this.carryPos(), A = this.tapAim(t), gy = A.gy, pt = [A.x, gy];
    var sx = this.stat = this.stat || {}; sx.tapShot = (sx.tapShot || 0) + 1; this.release([pt[0] - cp[0], pt[1] - cp[1]], cl(TAP.sp, 1.4, 3.5), null, pt); this.ev = 'shot';
    var nh = (BOX && BOX.NH) || .045, d = Math.hypot(pt[0] - this.p[0], pt[1] - this.p[1]), v = Math.hypot(this.v[0], this.v[1]) || 1, tt = d / v; this.vz = Math.max(0, Math.min(1.1, (A.z + 1.75 * tt * tt) / Math.max(.05, tt))); this.z = 0; this.tapPt = [A.x, A.z]; sx.tapZ = (sx.tapZ || 0) + A.z; };   // v0.9.102: lift so it arrives at the random height
  // pick the most open lane to the net: sample aim points across the mouth, score by clearance from every body and stick blade on the way
  Sim.prototype.lane = function (cp, t) { var gy = goalOf(t), best = .5, bc = -1, me = this, bk = 0;
    for (var k = -4; k <= 4; k++) { var ax = .5 + k / 4 * GW * .45, dx = ax - cp[0], dy = gy - face(t) * .02 - cp[1], l2 = dx * dx + dy * dy, cmin = 9;
      for (var i = 0; i < 12; i++) { if (i === this.c) continue; [this.pp(i), this.tip(i)].forEach(function (q) { var f = cl(((q[0] - cp[0]) * dx + (q[1] - cp[1]) * dy) / l2, 0, 1); if (f < .02) return; var d = Math.hypot(cp[0] + dx * f - q[0], cp[1] + dy * f - q[1]); if (d < cmin) cmin = d; }); }
      cmin -= Math.abs(k) * .002; if (cmin > bc) { bc = cmin; best = ax; bk = k; } }
    this._edgeUp = false; if (EDGE.on && Math.random() < EDGE.p) { var esg = Math.abs(bk) >= 3 ? (bk < 0 ? -1 : 1) : (Math.random() < .5 ? -1 : 1); best = .5 + esg * GW * (EDGE.lo + Math.random() * (EDGE.hi - EDGE.lo)); this._edgeUp = Math.random() < EDGE.upP; bc = Math.max(bc, .02); }
    return [best - cp[0], gy - cp[1], bc, [best, gy - face(t) * .02]]; };
  // pass: generous aim assist. Picks the teammate closest in angle (within 75 deg). Within 40% of that cone the pass is near-straight;
  // further off, the pass errs in proportion to how far off the flick was.
  Sim.prototype.pass = function (dir, sp) { var i = this.c; if (i < 0) return; this.ripT(sp); var t = this.team(i), cp = this.carryPos(), fa = Math.atan2(dir[1], dir[0]), best = -1, bd = 9, me = this;
    var gy = goalOf(t), ga = Math.atan2(gy - cp[1], .5 - cp[0]), gd = Math.abs(Math.atan2(Math.sin(fa - ga), Math.cos(fa - ga)));
    for (var j = t * 6; j < t * 6 + 6; j++) { if (j === i) continue; var q = this.pp(j), a = Math.atan2(q[1] - cp[1], q[0] - cp[0]), d = Math.atan2(Math.sin(fa - a), Math.cos(fa - a)); if (Math.abs(d) < Math.abs(bd)) { bd = d; best = j; } }
    var CONE = 75 * Math.PI / 180, W = CONE * .4;
    if (gd < Math.min(.45, Math.abs(bd)) && (cp[1] - gy) * face(t) < 0 && sp > 1.6) { this.shoot(dir, sp * 1.1); return 'shot'; }
    if (best < 0 || Math.abs(bd) > CONE) { this.release(dir, cl(sp, .8, 2.2)); return 'loose'; }
    var q2 = this.pp(best), exact = Math.atan2(q2[1] - cp[1], q2[0] - cp[0]), ad = Math.abs(bd), err = ad <= W ? ad * .12 : W * .12 + (ad - W) * .75;
    var ang = exact + Math.sign(bd) * err, dist = Math.hypot(q2[0] - cp[0], q2[1] - cp[1]);
    this.release([Math.cos(ang), Math.sin(ang)], cl(sp, .8, 3.2), best); this.ev = 'pass'; return best; };
  // input from a team (local or over the net): {t:'grab',i} {t:'drag',x,y} {t:'rel'} {t:'tap'} {t:'flick',dx,dy,sp}
  Sim.prototype.fg = function (i) { for (var h = 0; h < 10; h++) if (this.grab[h] === i && this.fing[h]) return this.fing[h]; return null; };
  Sim.prototype.held = function (t) { for (var h = t; h < 10; h += 2) if (this.grab[h] >= 0) return true; return false; };
  Sim.prototype.blkMul = function (i) { if (!BLK.on || !TR[i] || TR[i].k === 'G' || i === this.to) return 1; var sp = Math.hypot(this.v[0], this.v[1]), v1 = Math.max(.2, BLK.v), v0 = Math.min(1.2, v1 * .4); if (!(sp > v0)) return 1; if (sp >= v1) return BLK.min; return 1 + (BLK.min - 1) * (sp - v0) / (v1 - v0); };   // v0.9.103
  Sim.prototype.ctrMul = function (i) { if (!(CTRC.k > 1) || !TR[i] || TR[i].k !== 'C' || !(this.pf >= 0) || !TR[this.pf] || TR[this.pf].k !== 'W' || this.team(this.pf) !== this.team(i)) return 1; return CTRC.k; };
  Sim.prototype.grabMul = function (i) { if (!TR[i] || TR[i].k === 'G') return 1; var sp = Math.hypot((this.v && this.v[0]) || 0, (this.v && this.v[1]) || 0), slow = Math.pow(Math.max(0, 1 - sp / LG.v), 1.2); if (slow < .001) return GR.k; var lt = this.lt || 0, ramp = 1 - Math.exp(-LG.rate * lt), mul = 1 + slow * ((LG.slow - 1) * ramp + LG.time * lt); return Math.min(LG.cap, Math.max(1, mul)) * GR.k; };   // v0.9.103 loose-puck grab growth
  Sim.prototype.stickPad = function (i) { return PR0 + (i === this.to ? .018 : .006) + (this.fg(i) ? GRAV.hC : 0); };
  Sim.prototype.stickCatchR = function (i) { return this.stickPad(i) * this.ctrMul(i) * this.grabMul(i); };
  Sim.prototype.stickBumpR = function (i) { return this.stickPad(i) * this.blkMul(i); };
  Sim.prototype.bodyCatchR = function (i) { var r = R * .5 + PR; if (TR[i].k === 'G') return r; return r * Math.max(1, this.ctrMul(i)) * this.grabMul(i); };
  Sim.prototype.bodyBumpR = function (i) { var r = R * .5 + PR; if (TR[i].k === 'G') return r; return r * this.blkMul(i); };
  // hand (default = team) lets several phones share a side; allow = list of player indexes that phone may grab
  // v0.9.19 move report: remember what an input did (iev = [counter, team, ev, target, carrier before]); data only, read by the phone's movelog.js via snap
  Sim.prototype.input = function (team, m, hand, allow) { var e0 = this.ev, c0 = this.c; this.ev = ''; this.input0(team, m, hand, allow); if (this.ev) this.iev = [((this.iev || [0])[0] + 1) % 1000, team, this.ev, this.to, c0]; else this.ev = e0; };
  Sim.prototype.input0 = function (team, m, hand, allow) { if (hand == null) hand = team;
    if (this.over >= 0) { if (m.t === 'tap') this.reset(); return; }
    if ((m.t === 'tap' || m.t === 'skip') && this.msg === 'GOAL!' && this.pause > 1.05) { this.pause = 1.05; return; }   // tap-to-skip the goal pause
    // tap anytime: acts through YOUR player closest to the tap point (he shoots if he has the puck, else stick-checks).
    // After a flick, a tap before contact arms a guaranteed one-timer for the next friendly touch (unless that receiver is held by a finger).
    if (m.t === 'tap' && this.pause <= 0) { if (this.c < 0 && (this.clk || 0) - this.lf[hand] < OT.arm) { this.ot[team] = { t: this.clk, hand: hand }; this.ev = 'arm'; return; }
      if (TAP.on && this.c < 0 && !this.pg && !this.launch && !(this.inBox >= 0) && (this.z || 0) < .03 && TAP.pr > 0) { var tw = -1, twd = 9;   // v0.9.102 TAP RADIUS: loose puck inside the circle around your skater -> it pops to him and he fires
        var gh = this.grab[hand], fx0 = gh != null && gh >= 0 && this.team(gh) === team ? [gh] : []; for (var tj = team * 6; tj < team * 6 + 6; tj++) if (fx0.indexOf(tj) < 0) fx0.push(tj);
        for (var tk = 0; tk < fx0.length; tk++) { var tq2 = fx0[tk]; if (TR[tq2].k === 'G' || this.dn[tq2] > 0 || (allow && allow.indexOf(tq2) < 0)) continue; var oh2 = -1; for (var h2 = team; h2 < 10; h2 += 2) if (h2 !== hand && this.grab[h2] === tq2) oh2 = h2; if (oh2 >= 0) continue;
          var tb = this.tip(tq2), dd2 = Math.min(Math.hypot(tb[0] - this.p[0], tb[1] - this.p[1]), Math.hypot(this.pp(tq2)[0] - this.p[0], this.pp(tq2)[1] - this.p[1])); if (dd2 <= TAP.pr && (tk === 0 && fx0[0] === gh ? -1 : dd2) < twd) { twd = tk === 0 && fx0[0] === gh ? -1 : dd2; tw = tq2; } }
        if (tw >= 0) { this.c = tw; this.hold = 0; this.side = 0; this.to = -1; this.aimA = null; this.v = [0, 0]; this.z = 0; this.vz = 0; this.air = false; this.arc = null; this.p = this.carryPos(); var sxr = this.stat = this.stat || {}; sxr.tapPop = (sxr.tapPop || 0) + 1; this.tapShoot(); return; } }
      if (this.mo && (this.c < 0 || this.team(this.c) !== team)) { this.hack(team, allow); return; }
      if (TAP.on && this.c >= 0 && this.team(this.c) === team && this.dn[this.c] <= 0 && TR[this.c].k !== 'G' && (!allow || allow.indexOf(this.c) >= 0)) { var cq0 = this.pp(this.c), tx0 = m.x != null ? m.x : cq0[0], ty0 = m.y != null ? m.y : cq0[1];   // v0.9.101: a tap near the carrier you control = hard shot at the net mouth
        if (Math.hypot(cq0[0] - tx0, cq0[1] - ty0) <= TAP.r) { var oh0 = -1; for (var h0 = team; h0 < 10; h0 += 2) if (this.grab[h0] === this.c) oh0 = h0; if (oh0 < 0 || oh0 === hand) { this.tapShoot(); return; } } }
      var tx = m.x != null ? m.x : this.p[0], ty = m.y != null ? m.y : this.p[1], who = -1, wd = 9; for (var ti = team * 6; ti < team * 6 + 6; ti++) { if (allow && allow.indexOf(ti) < 0) continue; if (this.dn[ti] > 0) continue; var tq = this.pp(ti), td = Math.hypot(tq[0] - tx, tq[1] - ty); if (td < wd) { wd = td; who = ti; } }
      if (who < 0) return; if (who === this.c) { var oh = -1; for (var hh = team; hh < 10; hh += 2) if (this.grab[hh] === this.c) oh = hh; if (oh < 0 || oh === hand) this.shoot(); return; }
      this.stickCheck(team, allow, who); return; }
    if (m.t === 'grab') { var gi = (m.i >= team * 6 && m.i < team * 6 + 6 && (!allow || allow.indexOf(m.i) >= 0)) ? m.i : -1; this.grab[hand] = gi; this.fing[hand] = null;
      if (gi >= 0 && m.snag && TR[gi].k !== 'G' && (gi !== this.c || (root.Bubble.F139 && root.Bubble.F139.carrysnag > 0)) && this.dn[gi] <= 0 && this.clear(this.pp(gi), team) > SNAG.free) { this.sn[gi] = SNAG.t; this.ln[gi] = .4; this.ev = 'snag'; } }
    else if (m.t === 'drag') this.fing[hand] = [m.x, m.y];
    else if (m.t === 'reach') { var gk = team * 6; if (!allow || allow.indexOf(gk) >= 0) { this.gr = this.gr || [null, null]; if (!this.gr[team] || this.gr[team].t < GREACH.t - GREACH.cd) { this.gr[team] = { d: m.d > 0 ? 1 : -1, t: GREACH.t }; this.ev = 'reach'; } } return; }
    else if (m.t === 'rel') { this.grab[hand] = -1; this.fing[hand] = null; }
    else if (this.c >= 0 && this.team(this.c) === team && this.pause <= 0) { if (m.t === 'flick') { var wv = this.cpv || [0, 0], wm = Math.hypot(wv[0], wv[1]); if (wm > 2) wv = [wv[0] / wm * 2, wv[1] / wm * 2]; this.pass([m.dx, m.dy], m.sp); if (this.c < 0) { this.v[0] += wv[0] * WHIP; this.v[1] += wv[1] * WHIP; } this.lf[hand] = this.clk || 0; } } };
  // clearance of a point from the other team's bodies and blades
  Sim.prototype.clear = function (q, t) { var m = 9; for (var j = (1 - t) * 6; j < (1 - t) * 6 + 6; j++) { var a = this.pp(j), b = this.tip(j); m = Math.min(m, Math.hypot(a[0] - q[0], a[1] - q[1]), Math.hypot(b[0] - q[0], b[1] - q[1])); } return m; };
  // safest spot along player i's track (sampled), nudged toward the attacking end; cached for AI.safeRe seconds
  Sim.prototype.safeU = function (i) { this.spot = this.spot || []; var S = this.spot[i], now = this.clk || 0; if (S && now - S.t < AI.safeRe) return S.u;
    var tr = TR[i], t = tr.t, best = this.u[i], bs = -9; for (var k = 0; k <= 8; k++) { var u = cl(this.u[i] + (k - 4) * .06, 0, 1), q = pos(tr, u), sc = Math.min(.12, this.clear(q, t)) - Math.abs(q[1] - goalOf(t)) * .03 - Math.abs(u - this.u[i]) * .05; if (sc > bs) { bs = sc; best = u; } }
    this.spot[i] = { u: best, t: now }; return best; };
  // v0.9.29: center support. Human team's winger carries -> the AI-moved center skates up with the rush (around the offensive blue line,
  // a little ahead/behind the carrier) and picks the spot on his track with the clearest pass lane from the carrier (opposing D/bodies/blades)
  // plus a one-timer look at the net. Re-evaluated every SUP.re s, target smoothed so he glides instead of twitching. ?sup=0 turns it off.
  Sim.prototype.supU = function (i) { var now = this.clk || 0, S = (this.sup = this.sup || [])[i], tr = TR[i], t = tr.t;
    if (!S || S.c !== this.c) S = this.sup[i] = { u: this.u[i], g: this.u[i], t: -9, c: this.c };
    if (now - S.t >= SUP.re) { S.t = now; var cp = this.carryPos(), fw = face(t), gy = goalOf(t), blue = L / 2 + fw * SUP.blue, best = S.g, bs = -99;
      for (var k = 0; k <= SUP.n; k++) { var u = k / SUP.n, q = pos(tr, u), ly = q[1] - cp[1], ll = Math.hypot(q[0] - cp[0], ly); if (ll < SUP.minD) continue;
        var cmin = 9; for (var j = (1 - t) * 6; j < (1 - t) * 6 + 6; j++) { if (this.dn[j] > 0) continue; var wt = TR[j].k === 'D' ? 1 : TR[j].k === 'G' ? .5 : .8; [this.pp(j), this.tip(j)].forEach(function (o) { var dx = q[0] - cp[0], dy = q[1] - cp[1], f = cl(((o[0] - cp[0]) * dx + (o[1] - cp[1]) * dy) / (dx * dx + dy * dy), 0, 1); if (f < .05) return; var d = Math.hypot(cp[0] + dx * f - o[0], cp[1] + dy * f - o[1]) / wt; if (d < cmin) cmin = d; }); }
        var depth = (q[1] - blue) * fw, rel = (q[1] - cp[1]) * fw, ga = Math.abs(Math.atan2(q[0] - .5, Math.abs(gy - q[1]) + 1e-3)), sideX = (q[0] - .5) * (cp[0] - .5) < 0 ? 1 : 0;
        var sc = Math.min(SUP.clr, cmin) * SUP.wLane + (depth > -SUP.blueTol ? 0 : (depth + SUP.blueTol) * SUP.wBlue) - Math.abs(rel - SUP.lead) * SUP.wRel - ga * SUP.wAng + sideX * SUP.wFar - Math.abs(u - S.g) * SUP.wStick - Math.abs(q[1] - gy) * SUP.wNet;
        if (sc > bs) { bs = sc; best = u; } }
      S.g = best; }
    S.u += (S.g - S.u) * Math.min(1, SUP.k * (now - (S.lt == null ? now : S.lt))); S.lt = now; return S.u; };
  // where a non-held player wants to be
  Sim.prototype.aiWant = function (i, tgt, own, dt) { var tr = TR[i], t = tr.t, k = tr.k; this.pk = this.pk || []; this.pk[i] = null; if (i === this.to) return this.u[i];   // pass receiver waits where the pass was aimed
    if (k === 'G') { var gy = t ? GY : L - GY, gc = [.5, gy], dx = tgt[0] - gc[0], dy = tgt[1] - gc[1], m = Math.hypot(dx, dy) || 1, gx = gc[0] + dx / m * AI.goalieOut, lim = GW * (GK.on ? GK.lat : GSAFE.lat * (this.shotLikely(t) ? GSAFE.latShot : 1));
      if (GK.on) { lim = GW * Math.max(GK.lat, GK.pinch); var Pk = this.c >= 0 ? this.carryPos() : this.p, ex = Pk[0] - .5, ey = (Pk[1] - gy) * face(t), vin = -this.v[1] * face(t);   // v0.9.52: angle-cut on the REAL puck (the old .18 s lead point flew past the goal line on corner shots and sent him to the far post)
        /* base: angle-cut */
        if (ey < .01) gx = .5 + (ex > 0 ? 1 : -1) * GW * GK.pinch;   // behind / on the goal line: hug the near post
        else { var an = Math.atan2(Math.abs(ex), ey); gx = .5 + (ex > 0 ? 1 : -1) * GW * GK.pinch * Math.min(1, Math.sin(an) / Math.sin(GK.sharp)); }   // on the puck-centre line, post hug on sharp angles
        var cx = this.c < 0 && ey > .005 && vin > GK.shotV ? Pk[0] + this.v[0] * (ey / vin) - .5 : 9, isShot = Math.abs(cx) < GW * GK.crossW && Math.hypot(this.v[0], this.v[1]) > GK.shotS;
        if (isShot) gx = .5 + cx * GK.crossK + (1 - GK.crossK) * (gx - .5);
        // v0.9.98: reaction delay also applies to a new inbound shot (default 0 = previous immediate intercept). Awareness adds a sticky aim error held for the memory window.
        this.gkRx = this.gkRx || [{ x: .5, until: 0, lastEx: 0 }, { x: .5, until: 0, lastEx: 0 }];
        var Rx = this.gkRx[t], now = this.clk || 0, jump = Math.abs(gx - Rx.x) > .012;
        var near = ey > .005 && ey < .5, sideWays = Math.abs(this.v[0]) > .22 && Math.abs(this.v[0]) >= Math.abs(vin) * .45;
        var cross = !isShot && near && jump && (sideWays || ex * Rx.lastEx < 0 || Math.abs(ex - Rx.lastEx) > .025 || Math.abs(gx - Rx.x) > .028);
        if (GK.react > 0 && cross) {
          if (now >= Rx.until) Rx.until = now + GK.react;
          else if (sideWays || ex * Rx.lastEx < 0) Rx.until = Math.max(Rx.until, now + GK.react * .5);
        }
        // new-shot reaction: on the rising edge of isShot, freeze the current x for GK.react seconds
        if (isShot) { if (!Rx.shot) { Rx.shot = 1; Rx.shotUntil = now + (GK.shotReact != null ? GK.shotReact : 0); } }
        else Rx.shot = 0;
        Rx.lastEx = ex;
        if ((isShot && (GK.shotReact || 0) > 0 && now < (Rx.shotUntil || 0)) || (!isShot && GK.react > 0 && now < Rx.until)) gx = Rx.x;
        else {
          var awN = GK.aware || 'precise', awE = (GK.awErr && GK.awErr[awN]) || 0, mem = GK.memory || 0;
          if (awE > 0) {
            if (!Rx.aw || now >= Rx.awUntil) { Rx.aw = (Math.random() * 2 - 1) * awE * GW; Rx.awUntil = now + Math.max(.05, mem); }
            gx += Rx.aw;
          }
          if (awN === 'broad') gx = gx * .7 + Pk[0] * .3;
          else if (awN === 'wide') gx = gx * .4 + Pk[0] * .35 + .5 * .25;
          Rx.x = gx;
        }
        this.gkx = this.gkx || [0, 0]; this.gkx[t] = gx; } gx = cl(gx, .5 - lim, .5 + lim); return proj(tr, gx, gc[1] + dy / m * AI.goalieOut); }   // on the puck line, squared to the shooter; v0.9.16: lateral capped inside the posts (GSAFE)   // on the puck line, squared to the shooter
    if (own === 1 - t && this.c >= 0) { var cp = this.carryPos(), mine = (cp[1] - L / 2) * face(t) < 0;   // opponent has it
      if (k === 'D' && mine && Math.abs(cp[0] - .5) < AI.dMid) { var u = proj(tr, cp[0], cp[1]), q = pos(tr, u); if (Math.hypot(q[0] - cp[0], q[1] - cp[1]) < AI.dPress) this.pk[i] = cp; return u; } }
    if (own === t && this.c >= 0 && k === 'C' && !this.ai[t] && TR[this.c].k === 'W' && SUP.on) return this.supU(i);   // v0.9.29: center supports a winger rush
    if (own === t && this.c >= 0) { if (k === 'W' || k === 'C') return this.safeU(i); }   // forwards hunt open one-timer spots
    var lead = own === t && k !== 'D' ? face(t) * .12 : 0; return proj(tr, tgt[0], tgt[1] + lead); };
  Sim.prototype.aiCarrier = function (dt) { var i = this.c, t = this.team(i), P = this.pp(i), gy = goalOf(t); var TT = root.Bubble.AITEAM && root.Bubble.AITEAM.traits139 ? root.Bubble.AITEAM.traits139(this, t) : null; this.hold += dt / (TT ? Math.max(.4, TT.pat) : 1);   // v0.9.139 patience if (TR[i].k === 'G' && this.clear(P, t) < .06 && this.hold < FREEZE.t + 1) return;   // pressured: cover it (freeze)
    if (TR[i].k === 'G') { var hd = (GKP.holdDur != null ? GKP.holdDur : 2.6); if (this.hold < hd) return; var gpx = this.carryPos()[0]; this.release([(gpx < .5 ? -1 : 1) * .7, face(t)], 1.6); this.ev = 'pass'; return; }   // v0.9.98: hold-duration dial (default 2.6 s, the previous auto-clear)
    var P0 = this.pp(i); this.aimA = Math.atan2(gy - P0[1], .5 - P0[0]) + Math.sin(this.hold * 7 + i) * .7;
    if (this.hold < .55 + (1 - this.diff) * .8) return;
    var cpp = this.carryPos(), pres = this.clear(cpp, t) < AI.press, settled = Math.abs(this.safeU(i) - this.u[i]) < .02; this.beatT = settled ? (this.beatT || 0) + dt : 0;
    if (!pres && this.beatT < AI.beat && this.hold < 2.4) return;
    if (TR[i].k === 'D' && Math.abs(P[1] - (t ? GY : L - GY)) < .45 && Math.random() < AI.rimP) { var mates = [], me = this; for (var j = t * 6; j < t * 6 + 6; j++) if (j !== i && TR[j].k !== 'G') mates.push(j);
      var D2 = mates.filter(function (j) { return TR[j].k === 'D'; })[0], Wg = mates.filter(function (j) { return TR[j].k === 'W'; }).sort(function (a, b) { return Math.abs(me.pp(a)[0] - P[0]) - Math.abs(me.pp(b)[0] - P[0]); })[0];
      var by = t ? .05 : L - .05, tgtM, ref;
      if (D2 != null && Math.random() < .5) { tgtM = D2; var q3 = this.pp(D2); ref = [q3[0], 2 * by - q3[1]]; }   // rim behind the net off the end boards
      else if (Wg != null) { tgtM = Wg; var q4 = this.pp(Wg), bx = q4[0] < .5 ? 0 : 1; ref = [2 * bx - q4[0], q4[1]]; }   // hard around the side boards up to a forward
      if (ref) { this.release([ref[0] - cpp[0], ref[1] - cpp[1]], 2.8, tgtM); this.ev = 'rim'; return; } }
    if (TT && TT.play && TR[i].k === 'C' && this.hold < .55 + 1.6 * TT.play.centreDeke * 2) return;   // v0.9.139 centre deke: carry/deke longer before releasing
    var dg = Math.abs(P[1] - gy), fw = TR[i].k === 'C' || TR[i].k === 'W'; if (fw && this.drvI !== i) { this.drvI = i; this.drv = Math.random() < AIF.drive; } if (!fw) this.drvI = -1; var lim = fw ? (this.drv ? AIF.shootNear : AIF.shootFar) : .62; if (TT && TT.play && fw) lim += .25 * TT.play.netCrashTap; if (dg < lim) { var ln = this.lane(this.carryPos(), t); if (ln[2] < PR0 + .01 && this.hold < 2.2 && dg > .3) return; ln[3][0] += (Math.random() - .5) * .06 * (1.4 - this.diff); this.release([ln[0], ln[1]], 2.5, null, ln[3]); this.ev = 'shot'; return; }
    var best = -1, by = 9, cp = this.carryPos(), isG = TR[i].k === 'G', ownY = t ? GY : L - GY, nearOwn = isG || Math.abs(P[1] - ownY) < .55;
    for (var j = t * 6; j < t * 6 + 6; j++) { if (j === i) continue; var q = this.pp(j), adv = Math.abs(q[1] - gy); if (adv < Math.abs(P[1] - gy) - .05 && adv < by) {
        // v0.9.60: skip teammates whose direct pass lane crosses our own net
        if (nearOwn && this.ownNetHit(t, cp, [q[0] - cp[0], q[1] - cp[1]])) continue;
        by = adv; best = j; } }
    if (best < 0 && nearOwn) {
      // no safe up-ice target: try a boards bank (rim) to a winger / D, else clear up-and-out, else hold
      var mates = [], me2 = this; for (var j2 = t * 6; j2 < t * 6 + 6; j2++) if (j2 !== i && TR[j2].k !== 'G') mates.push(j2);
      var Wg2 = mates.filter(function (j) { return TR[j].k === 'W'; }).sort(function (a, b) { return Math.abs(me2.pp(a)[0] - P[0]) - Math.abs(me2.pp(b)[0] - P[0]); })[0];
      var D22 = mates.filter(function (j) { return TR[j].k === 'D'; })[0];
      var byb = t ? .05 : L - .05;
      if (D22 != null && Math.random() < .45) { var q3b = this.pp(D22), refb = [q3b[0], 2 * byb - q3b[1]]; if (!this.ownNetHit(t, cp, [refb[0] - cp[0], refb[1] - cp[1]])) { this.release([refb[0] - cp[0], refb[1] - cp[1]], 2.6, D22); this.ev = 'rim'; return; } }
      if (Wg2 != null) { var q4b = this.pp(Wg2), bxb = q4b[0] < .5 ? 0 : 1, refw = [2 * bxb - q4b[0], q4b[1]]; if (!this.ownNetHit(t, cp, [refw[0] - cp[0], refw[1] - cp[1]])) { this.release([refw[0] - cp[0], refw[1] - cp[1]], 2.6, Wg2); this.ev = 'rim'; return; } }
      if (isG && this.hold < FREEZE.t + .5 && this.clear(P, t) < .1) return;   // cover / hold
      var clr = this.safeClearDir(t, cp); this.release(clr, 1.7); this.ev = 'pass'; return;
    }
    if (TT && TT.play && !nearOwn) { var cen = -1; for (var jc = t * 6; jc < t * 6 + 6; jc++) if (TR[jc].k === 'C' && jc !== i && this.dn[jc] <= 0) cen = jc;
      var kk0 = TR[i].k, pw = TT.play, want = kk0 === 'D' ? pw.dCentreRip : kk0 === 'W' ? pw.wingCentreOneT : 0;
      if (cen >= 0 && Math.random() < Math.min(.9, want * 2)) { best = cen; this.pb139 = [((this.pb139 || [0])[0] + 1) % 1000, kk0 === 'D' ? 'dCentreRip' : 'wingCentreOneT', t]; var LG9 = root.Bubble.log139 = root.Bubble.log139 || {}; var key9 = (kk0 === 'D' ? 'dC' : 'wC') + t; LG9[key9] = (LG9[key9] || 0) + 1; } }
    if (best < 0) best = t * 6 + 4; var q2 = this.pp(best), dx = q2[0] - cp[0], dy = q2[1] - cp[1], e = (Math.random() - .5) * .3 * (1.2 - this.diff), a = Math.atan2(dy, dx) + e;
    if (nearOwn && this.ownNetHit(t, cp, [Math.cos(a), Math.sin(a)])) { var clr2 = this.safeClearDir(t, cp); this.release(clr2, 1.7); this.ev = 'pass'; return; }
    this.release([Math.cos(a), Math.sin(a)], cl(Math.hypot(dx, dy) * 2.4 + .7, 1.1, 2.4), best); this.ev = 'pass'; };
  Sim.prototype.step = function (dt) {
    var me = this, F; this.ev = ''; this.clk = (this.clk || 0) + dt;
    if (this.over >= 0) return;
    if (PER.on) { if (this.pause <= 0 && !this.pg && this.per <= PER.n) { this.time -= dt; if (this.time <= 0) { this.time = 0; if (this.periodEnd()) return; } } if (this.per > PER.n && this.pause <= 0) this.msg = 'OVERTIME'; }
    else { this.time -= dt; if (this.time <= 0) { this.time = 0; if (this.sc[0] !== this.sc[1]) { this.over = this.sc[0] > this.sc[1] ? 0 : 1; return; } this.msg = 'SUDDEN DEATH'; } }
    if (this.swing) this.swing[1] -= dt; if (this.gr) for (var gq = 0; gq < 2; gq++) if (this.gr[gq]) { this.gr[gq].t -= dt; if (this.gr[gq].t <= 0) this.gr[gq] = null; } if (this.mw > 0 && !this.pg) this.mw = Math.max(0, this.mw - dt * 1.5);
    if (this.pause > 0) { this.pause -= dt; if (this.pg && this.pause <= 1.1) { this.pg = false; var pl0 = this.pause, fz = this.fz; this.fz = null; this.faceoff(fz); this.pause = Math.max(.02, pl0); var PVc = root.Bubble && root.Bubble.PV; if (PVc && PVc.cdlen > 0) { this.pause = PVc.cdlen; this.cdOn = true; this.cdT = 0; this.cdL = PVc.cdlen; this.msg = 'FACE OFF'; } this.uv = (this.lu || this.u.map(function () { return 0; })).slice(); this._pgW = null; this._pgPh = null; } if (this.pause <= 0) { this.msg = ''; this.cdOn = false;
      if (this.launch) { this.launch = false; this.serve(); } } }
    // move players
    var tgt = this.c >= 0 ? this.carryPos() : [this.p[0] + this.v[0] * .18, this.p[1] + this.v[1] * .18], own = this.c >= 0 ? this.team(this.c) : -1;
    for (var i = 0; i < 12; i++) { var tr = TR[i], t = tr.t, want, spd;
      if (this.cdOn && !this.pg) { this.uv = this.uv || (this.lu || this.u.map(function () { return 0; })).slice(); var rem = Math.max(.15, this.pause), hv2 = cl((.5 - this.u[i]) / (rem * .8), -.45, .45); this.uv[i] += (hv2 - this.uv[i]) * (1 - Math.exp(-dt * 5)); this.u[i] = cl(this.u[i] + this.uv[i] * dt, 0, 1); this.lu = this.lu || this.u.map(function () { return 0; }); this.lu[i] = this.uv[i]; want = this.u[i]; spd = 0; }
      else if (this.pg) { this.uv = this.uv || this.u.map(function () { return 0; }); this._pgW = this._pgW || this.u.slice(); this._pgPh = this._pgPh || this.u.map(function () { return Math.random() * 6.3; });
        this._pgPh[i] += dt * (0.35 + (i % 5) * 0.07);
        if (this._pgW[i] == null) this._pgW[i] = this.u[i];
        // retarget a wander point now and then so they float around instead of marching straight to centre
        if (Math.random() < dt * 0.35) this._pgW[i] = cl(this.u[i] + (Math.random() - .5) * 0.42 + Math.sin(this._pgPh[i]) * 0.08, .08, .92);
        var gK = cl(((this._pgT || 0) - .6) * (this._gR ? this._gR[i] : .18), 0, .6);   // v0.9.104: slow, individual drift back toward the faceoff spots (final slide = countdown)
        var tgtU = this._pgW[i] * (1 - gK) + .5 * gK;
        var vmax = (this._rlT && this._pgT >= this._rlT[i]) ? .02 : (gK > .65 ? .07 : .048);   // never a hard dash; slightly quicker only when gathering
        var hv = cl((tgtU - this.u[i]) * (0.55 + gK * 0.5), -vmax, vmax), kk0 = 1 - Math.exp(-dt * 1.15);
        this.uv[i] += (hv - this.uv[i]) * kk0; this.u[i] = cl(this.u[i] + this.uv[i] * dt, 0, 1);
        this.lu = this.lu || this.u.map(function () { return 0; }); this.lu[i] = this.uv[i];
        want = this.u[i]; spd = 0; }
      else if (this.dn[i] > 0) { want = this.u[i]; spd = 0; }
      else if (this.sn[i] > 0 && (this.c !== i || (root.Bubble.F139 && root.Bubble.F139.carrysnag > 0 && this._csT139 && this._csT139[i] != null))) { var ctp = this.p; if (this.c === i && this._csT139 && TR[this._csT139[i]]) ctp = this.pp(this._csT139[i]); want = proj(tr, ctp[0], ctp[1]); spd = SNAG.spd; }   // v0.9.139 carrier lunge toward nearest opponent
      else if ((F = (this.ctrl ? this.ctrl(i) : this.fg(i)))) { this.mv = this.mv || this.u.map(function () { return 0; }); var wu = proj(tr, F[0], F[1]), w = SPRING.w, vm = 3.2 / tr.len, mvi = this.mv[i] + (w * w * (wu - this.u[i]) - 2 * SPRING.zeta * w * this.mv[i]) * dt; mvi = cl(mvi, -vm, vm); if (!SPRING.on) { mvi = dt > 0 ? (wu - this.u[i]) / dt : 0; mvi = cl(mvi, -vm * 3, vm * 3); } this.mv[i] = mvi; this.u[i] = cl(this.u[i] + mvi * dt, 0, 1); want = this.u[i]; spd = 0; }
      else if (i === this.c && this.ai[t]) { want = this.safeU(i); spd = .35 * AISPD; }
      else if (i === this.c) { want = this.u[i]; spd = 0; this.side *= Math.exp(-dt * 2); }
      else { want = this.aiWant(i, tgt, own, dt); spd = AISPD * (this.ai[t] ? .75 + this.diff * .35 : 1.0) * (tr.k === 'G' ? ((GK.latSpdT && GK.latSpdT[t]) || GK.latSpd) : tr.k === 'D' && own >= 0 && own !== t ? .8 : 1); }
      if (this.mv && !this.fg(i)) this.mv[i] = this.lu ? this.lu[i] || 0 : 0;
      var du = want - this.u[i], mx = spd * dt / tr.len, u0 = this.u[i]; if (GKM.on && tr.k === 'G' && !this.pg && !this.fg(i)) this.u[i] = this.gkMom(i, want, spd, dt); else this.u[i] += cl(du, -mx, mx); if (!this.pg && dt > 0) { this.lu = this.lu || this.u.map(function () { return 0; }); this.lu[i] += ((this.u[i] - u0) / dt - this.lu[i]) * Math.min(1, dt * 12); }
      // stretch off the line toward the finger: offset saturates at REACH with an inverse-cube pull back
      if (this.sn[i] > 0) this.sn[i] -= dt; if (this.ln[i] > 0) this.ln[i] -= dt;
      var oo = this.o[i], kv = this.ko[i]; if (tr.k === 'G') { kv[0] = kv[1] = 0; this.gd = this.gd || [0, 0]; var gt = this.pg ? 0 : this.gDepth(i), gdv = this.gd[t], rt = this.fg(i) ? GD.rateHand : GD.rateAI; gdv += (gt - gdv) * (1 - Math.exp(-dt * rt)); this.gd[t] = gdv; oo[0] = 0; oo[1] = face(t) * gdv; }   // goalie: lateral on his crease line + depth in/out
      else if (kv[0] || kv[1] || this.dn[i] > 0 || (this.koff && this.koff[i])) { var kof = this.koff && this.koff[i]; oo[0] += kv[0] * dt; oo[1] += kv[1] * dt; var kd = Math.exp(-dt * 3.5); kv[0] *= kd; kv[1] *= kd; if (Math.abs(kv[0]) + Math.abs(kv[1]) < .01) kv[0] = kv[1] = 0;
        var om = Math.hypot(oo[0], oo[1]), mO = kof ? KO.maxO : CHK.maxO; if (om > mO) { oo[0] *= mO / om; oo[1] *= mO / om; kv[0] *= -.4; kv[1] *= -.4; this.ev = 'thud'; }   // springs/bounces back at the max knockback
        var bp = pos(tr, this.u[i]), wx = bp[0] + oo[0], wy = bp[1] + oo[1]; /* v0.9.24: side boards handled by the BRD clamp + ping below */
        for (var gs2 = 0; gs2 < 2; gs2++) { var gl2 = gs2 ? L - GY : GY, dr2 = gs2 ? 1 : -1, ps2 = (wy - gl2) * dr2; if (Math.abs(wx - .5) < GW + .02 && ps2 > -.02 && ps2 < .07) { kv[1] = -kv[1] * .6; kv[0] = kv[0] * .6 + (wx > .5 ? .3 : -.3); oo[1] += (ps2 < .025 ? -1 : 1) * dr2 * .01; this.ev = 'netbang'; } }
        if (this.dn[i] > 0) { this.dn[i] -= dt; var sl2 = Math.exp(-dt * (kof ? .5 : 1.2)); oo[0] *= sl2; oo[1] *= sl2; } else if (kof) { var bk = Math.exp(-dt * KO.back); oo[0] *= bk; oo[1] *= bk; if (Math.hypot(oo[0], oo[1]) < .004) this.koff[i] = 0; } else { /* v0.9.35: knocked off the peg -> gets up and glides back on */ var dk0 = Math.exp(-dt * 5); oo[0] *= dk0; oo[1] *= dk0; } }
      else if (!this.pg && V20.pivot && i === this.c && (F = this.fg(i))) { var bqp = pos(tr, this.u[i]), cd2 = R * .5 + tr.sl * SL * .75 + PR0 * .9, aP = this.ang[i], bx2 = F[0] - Math.cos(aP) * cd2 - bqp[0], by2 = F[1] - Math.sin(aP) * cd2 - bqp[1], bm2 = Math.hypot(bx2, by2) || 1e-6, slC = (tr.k === 'C' && this.ai && !this.ai[t] && CTRW.slide) ? CTRW.slide : 1, be = Math.min(bm2, PIVOT.stretch * slC), kk3 = Math.min(1, dt * 10); oo[0] += (bx2 / bm2 * be - oo[0]) * kk3; oo[1] += (by2 / bm2 * be - oo[1]) * kk3; }
      else if (!this.pg && (F = (this.ctrl ? this.ctrl(i) : this.fg(i)))) { var bq = pos(tr, this.u[i]), ddx = F[0] - bq[0], ddy = F[1] - bq[1], m = Math.hypot(ddx, ddy) || 1e-6, mj = m * JUTX(), slC2 = (tr.k === 'C' && this.ai && !this.ai[t] && CTRW.slide) ? CTRW.slide : 1, eff = mj / Math.cbrt(1 + Math.pow(mj / (REACH * JUTX() * slC2), 3)), kk = Math.min(1, dt * 18);
        oo[0] += (ddx / m * eff - oo[0]) * kk; oo[1] += (ddy / m * eff - oo[1]) * kk; } else if (this.pk && this.pk[i]) { var pk = this.pk[i], bq2 = pos(tr, this.u[i]), ex = pk[0] - bq2[0], ey = pk[1] - bq2[1], em = Math.hypot(ex, ey) || 1e-6, ef = Math.min(em, AI.dStretch), k2 = Math.min(1, dt * 6); oo[0] += (ex / em * ef - oo[0]) * k2; oo[1] += (ey / em * ef - oo[1]) * k2; } else { var dk = Math.exp(-dt * 9); oo[0] *= dk; oo[1] *= dk; }
      { var bq9 = pos(tr, this.u[i]), lo = [BRD.m, .05 + BRD.m], hi = [1 - BRD.m, L - .05 - BRD.m];   // v0.9.24 board clamp + ping
        for (var ax = 0; ax < 2; ax++) { var w9 = bq9[ax] + oo[ax], sd9 = w9 < lo[ax] ? 1 : w9 > hi[ax] ? -1 : 0; if (!sd9) continue; oo[ax] = (sd9 > 0 ? lo[ax] : hi[ax]) - bq9[ax];
          if (tr.k === 'G') continue; this.bpT = this.bpT || TR.map(function () { return -9; }); var inV = Math.max(0, -kv[ax] * sd9);
          if ((inV > BRD.minIn || this.dn[i] > 0) && (this.clk || 0) - this.bpT[i] > BRD.cd) { this.bpT[i] = this.clk || 0; kv[ax] = sd9 * Math.max(BRD.v, inV * BRD.e); this.bpg = [((this.bpg || [0])[0] + 1) % 1000, i, ax === 0 ? sd9 : 0, ax === 1 ? sd9 : 0]; this.ev = 'boardping'; var bs = this.stat = this.stat || {}; bs.bping = (bs.bping || 0) + 1; }
          else if (kv[ax] * sd9 < 0) kv[ax] = 0; }
        var cx9 = cl(bq9[0] + oo[0], BRD.cr, 1 - BRD.cr), cy9 = cl(bq9[1] + oo[1], .05 + BRD.cr, L - .05 - BRD.cr), ex9 = bq9[0] + oo[0] - cx9, ey9 = bq9[1] + oo[1] - cy9, ed9 = Math.hypot(ex9, ey9), rr9 = BRD.cr - BRD.m;   // rounded corners
        if (ed9 > rr9) { var nx9 = ex9 / ed9, ny9 = ey9 / ed9; oo[0] = cx9 + nx9 * rr9 - bq9[0]; oo[1] = cy9 + ny9 * rr9 - bq9[1];
          if (tr.k !== 'G') { this.bpT = this.bpT || TR.map(function () { return -9; }); var vin = kv[0] * nx9 + kv[1] * ny9;
            if ((vin > BRD.minIn || this.dn[i] > 0) && (this.clk || 0) - this.bpT[i] > BRD.cd) { this.bpT[i] = this.clk || 0; var out = Math.max(BRD.v, vin * BRD.e); kv[0] += -nx9 * (vin + out); kv[1] += -ny9 * (vin + out); this.bpg = [((this.bpg || [0])[0] + 1) % 1000, i, -nx9, -ny9]; this.ev = 'boardping'; var bs2 = this.stat = this.stat || {}; bs2.bping = (bs2.bping || 0) + 1; }
            else if (vin > 0) { kv[0] -= nx9 * vin; kv[1] -= ny9 * vin; } } } }
      var P = this.pp(i), ta;
      var fF = !this.pg && tr.k !== 'G' ? this.fg(i) : null; if (fF && i === this.c && V20.pivot) { var pv = this.pvF = this.pvF && this.pvI === i ? this.pvF : [fF[0], fF[1]], kp = 1 - Math.exp(-dt * PIVOT.k); this.pvI = i; pv[0] += (fF[0] - pv[0]) * kp; pv[1] += (fF[1] - pv[1]) * kp; ta = Math.atan2(pv[1] - P[1], pv[0] - P[0]); if (V20.face) this.shieldA(i, P, dt); }   // pivot: stick (puck) points at the thumb
      else if (fF && !V20.face && Math.hypot(fF[0] - P[0], fF[1] - P[1]) > R * .8) ta = Math.atan2(fF[1] - P[1], fF[0] - P[0]);
      else if (i === this.c && V20.face) ta = this.shieldA(i, P, dt);
      else if (i === this.c) ta = this.aimA != null && this.ai[t] ? this.aimA : Math.atan2(goalOf(t) - P[1], .5 - P[0]) + Math.sin(this.hold * 6 + i) * .6;
      else ta = Math.atan2(tgt[1] - P[1], tgt[0] - P[0]);
      if (V20.hands && i === this.c) { this.dekeStep(i, dt); var hv2 = Math.abs((this.lu && this.lu[i]) || 0) * tr.len + Math.hypot(this.cpv ? this.cpv[0] : 0, this.cpv ? this.cpv[1] : 0) * .3, hk = cl((hv2 - HANDS.vmin) / HANDS.vmin, 0, 1); this.hm = (this.hm || 0) + (hk - (this.hm || 0)) * Math.min(1, dt * HANDS.ease); this.hph = (this.hph || 0) + dt * HANDS.f * Math.PI * 2; var dkb = this.hm * Math.sin(this.hph) * HANDS.amp + (1 - this.hm) * HANDS.side * (t ? -1 : 1), dkk = this.dk || 0; ta += (1 - dkk) * dkb + dkk * -(this.dz ? this.dz.d : 0) * DEKE.wide * Math.sin(ta); }   // stickhandling rock / hold on the forehand
      var rate = i === this.c ? 7 : 10; this.ang[i] += cl(adiff(ta, this.ang[i]), -rate * dt, rate * dt);
      var tf = !V20.face ? this.ang[i] : i === this.c ? (this.faT != null ? this.faT : ta) : tr.k === 'G' ? face(t) * Math.PI / 2 * -1 + Math.PI : Math.atan2(tgt[1] - P[1], tgt[0] - P[0]); if (tr.k === 'G') { var Pf = this.c >= 0 ? this.carryPos() : this.p, fo = face(t) > 0 ? Math.PI / 2 : -Math.PI / 2, fd = adiff(Math.atan2(Pf[1] - P[1], Pf[0] - P[0]), fo); if ((Pf[1] - (t ? GY : L - GY)) * face(t) < 0) fd *= GK.yawBehind; tf = fo + cl(fd, -Math.PI * .5, Math.PI * .5); } /* v0.9.52: square to the real puck; behind the net only half the turn */ this.faT = null; this.fa[i] += cl(adiff(tf, this.fa[i]), -FACE.turn * dt, FACE.turn * dt); if (i !== this.c) this.sh[i] *= Math.exp(-dt * 6); }
    this.gBody(dt); if (!this.pg) this.checks(dt);
    if (this.pause > 0 && !this.pg) return;
    if (this.pg) { this.puckPG(dt); return; }
    if (this.c >= 0 && this.c !== this.lastC) { this.touch(this.c); this.onCatch(this.c); } this.lastC = this.c;
    if (this.coolT > 0) { this.coolT -= dt; if (this.coolT <= 0) this.cool = -1; }
    if (this.c >= 0 && TR[this.c].k === 'G' && this.hold >= FREEZE.t) { this.freeze(); return; }
    if (this.c >= 0) { this.lt = 0; var ct = this.team(this.c);
      if (this.ai[ct] && !this.held(ct)) this.aiCarrier(dt); else { this.hold += dt; if (this.hold > 6) { this.ev = 'auto'; this.pass([0, face(ct)], 1.6); } }
      if (this.c >= 0) { var cp = this.carryPos(); if (this.lcp && this.lcpI === this.c && dt > 0) { var nv = [(cp[0] - this.lcp[0]) / dt, (cp[1] - this.lcp[1]) / dt], kv0 = Math.min(1, dt * 15); this.cpv = this.cpv ? [this.cpv[0] + (nv[0] - this.cpv[0]) * kv0, this.cpv[1] + (nv[1] - this.cpv[1]) * kv0] : nv; } else this.cpv = [0, 0]; this.lcp = cp; this.lcpI = this.c; this.p = cp; this.v = [0, 0]; this.z = 0; this.vz = 0;
        for (i = (1 - ct) * 6; i < (1 - ct) * 6 + 6; i++) { var q = this.tip(i);
          if (this._cwE && TR[this.c].k === 'C' && TR[i].k !== 'G') { var E = this._cwE, B0 = this._cwB, el2 = E[0] * E[0] + E[1] * E[1]; if (el2 > 1e-8) { var tt = ((q[0] - B0[0]) * E[0] + (q[1] - B0[1]) * E[1]) / el2; if (tt > CTRW.poke) continue; } }   // v0.9.103: auto-poke (D and other skaters) only reaches ctrpoke of the centre's extra width
          if (Math.hypot(q[0] - cp[0], q[1] - cp[1]) < PR0 + .02 && !this.noCatch(i)) { var gk = (TR[this.c].k === 'G' ? FREEZE.hack * this.gkHackMul(this.c) : 1) * (V20.face ? (FACE.pokeOpen + (FACE.pokeShield - FACE.pokeOpen) * (this.sh[this.c] || 0)) / FACE.pokeOpen : 1); if (Math.random() < dt * 2.2 * gk) { this.c = i; this.hold = 0; this.side = 0; this.ev = 'steal'; } else if (Math.random() < dt * 2 * gk) { var n = [cp[0] - q[0], cp[1] - q[1]], m = Math.hypot(n[0], n[1]) || 1; this.cool = this.c; this.coolT = .3; this.c = -1; this.v = [n[0] / m * .7, n[1] / m * .7]; this.ev = 'poke'; this.touch(i); } break; } } }
      if (this.c >= 0) return; }
    // loose puck. v0.9.18 dead-puck clock (reset by any stick touch; paused while airborne / stopped play)
    if (this.pause > 0 || this.pg || this.launch || this.air || this.z > 0 || this.inBox >= 0) this.lt = 0; else { this.lt = (this.lt || 0) + dt; var lst = this.stat = this.stat || {}; lst.ltMax = Math.max(lst.ltMax || 0, this.lt); if (this.lt >= DEAD.t) { this.dead(); return; } }
    var sub = 4; for (var k = 0; k < sub; k++) { var h = dt / sub, p0x = this.p[0], p0y = this.p[1]; this.p[0] += this.v[0] * h; this.p[1] += this.v[1] * h; var f = Math.exp(-.55 * h); this.v[0] *= f; this.v[1] *= f;
      // tight inverse-square magnet around each stick blade so the puck isn't lost on tight edges
      for (var mg = 0; mg < 12 && this.z < .016; mg++) { if (mg === this.cool) continue; var bt = this.tip(mg), mx2 = bt[0] - this.p[0], my2 = bt[1] - this.p[1], md = Math.hypot(mx2, my2); var mr = Math.max(MAGR, TR[mg].sl * MAGOUT) * this.blkMul(mg) * this.ctrMul(mg) * this.grabMul(mg); if (md > mr || md < .004) continue; var acc = Math.min(6, MAGK / (md * md) + MAG2K / (md * md) * (1 - md / mr)); this.v[0] += mx2 / md * acc * h; this.v[1] += my2 / md * acc * h; }
      if (V20.grav && this.z < .016 && !this.air && !(this.inBox >= 0)) { var gsp = Math.hypot(this.v[0], this.v[1]), gvf = Math.pow(Math.max(0, 1 - gsp / GRAV.vmax), GRAV.exp) * GRAV.scale; this.gravSkipT = Math.max(0, (this.gravSkipT || 0) - h);
        if (gvf > .001) { var gbh = 0, gb = -1, gbs = 1e9, gbt = null, prev = this.gravI, prevD = 1e9, prevT = null;
          for (var gq = 0; gq < 12; gq++) { if (this.dn[gq] > 0) continue; if (gq === this.cool && this.coolT > 0) continue; if ((this.gravSkipT || 0) > 0 && gq === this.gravSkip) continue; if ((this.lt || 0) < GRAV.grace && (gq === this.pf || gq === this.cool || (this.tk && gq === this.tk[1]))) continue;
            var gt2 = this.tip(gq), gd0 = Math.hypot(gt2[0] - this.p[0], gt2[1] - this.p[1]); var hh0 = this.fg(gq) ? 1 : 0; if (gd0 > GRAV.r * (hh0 ? GRAV.hR : 1) * this.grabMul(gq)) continue;
            var gsc = gd0; if (this.fg(gq)) gsc *= GRAV.onMul; else if (this.ai[this.team(gq)] && !this.held(this.team(gq))) gsc *= GRAV.onMul; if (TR[gq].k === 'G') gsc *= GRAV.gkMul;
            if (gsc < gbs) { gbs = gsc; gb = gq; gbt = gt2; gbh = hh0; } if (gq === prev) { prevD = gsc; prevT = gt2; } }
          if (prev >= 0 && prevT && prevD < 1e8 && !(gb >= 0 && gbs < prevD * (1 - GRAV.hyst))) { gb = prev; gbs = prevD; gbt = prevT; gbh = this.fg(prev) ? 1 : 0; }
          this.gravI = gb;
          if (gb >= 0 && gbt) { var gdd = Math.hypot(gbt[0] - this.p[0], gbt[1] - this.p[1]); if (gdd > .004) { var ga = GRAV.k * gvf * (gbh ? GRAV.hK : 1) * Math.max(0, 1 - gdd / (GRAV.r * (gbh ? GRAV.hR : 1))); this.v[0] += (gbt[0] - this.p[0]) / gdd * ga * h; this.v[1] += (gbt[1] - this.p[1]) / gdd * ga * h; } } }
        else this.gravI = -1; }   // v0.9.72 nearest-wins gravity, speed-scaled, hysteresis + shooter grace
      if (HSLOW.k > 0 && this.c < 0 && this.z < .016 && !this.air && !this.pg && !(this.inBox >= 0)) { var hsp = Math.hypot(this.v[0], this.v[1]), hvf = Math.pow(Math.max(0, 1 - hsp / HSLOW.vmax), HSLOW.exp);   // v0.9.102 slow puck = stronger pull to the thumb-held skater
        if (hvf > .001) for (var hq = 0; hq < 12; hq++) { if (!this.fg(hq) || this.dn[hq] > 0 || TR[hq].k === 'G' || (hq === this.cool && this.coolT > 0)) continue; if ((this.lt || 0) < GRAV.grace && hq === this.pf) continue; var hb = this.tip(hq), hdx = hb[0] - this.p[0], hdy = hb[1] - this.p[1], hd = Math.hypot(hdx, hdy); if (hd > HSLOW.r || hd < .003) continue;
          var hR162 = HSLOW.r * ((root.Bubble && root.Bubble.GRAB162 && root.Bubble.GRAB162.k) ? root.Bubble.GRAB162.k(hsp) : 1); if (hd > hR162) continue; var hac = HSLOW.k * hvf * (1 - hd / hR162); this.v[0] += hdx / hd * hac * h; this.v[1] += hdy / hd * hac * h; } }
      if (MAGN.on && this.c < 0 && this.z < .016 && !this.air && !this.pg && !(this.inBox >= 0)) { var mrr = Math.min(1, (this.lt || 0) / MAGN.ramp), msp = Math.hypot(this.v[0], this.v[1]), mvf = Math.max(0, 1 - msp / MAGN.vmax); mrr = mrr * mrr * (3 - 2 * mrr) * mvf;   // v0.9.71 MAGN: all blades pull, ramped since last touch
        if (mrr > .001) for (var mq = 0; mq < 12; mq++) { if (mq === this.cool || this.dn[mq] > 0) continue; var mt = this.tip(mq), mdx = mt[0] - this.p[0], mdy = mt[1] - this.p[1], mdd = Math.hypot(mdx, mdy); if (mdd > MAGN.r || mdd < .004) continue; var mk = MAGN.k * mrr * (1 - mdd / MAGN.r) * (this.fg(mq) ? MAGN.held : 1) * (TR[mq].k === 'G' ? MAGN.gk : 1); this.v[0] += mdx / mdd * mk * h; this.v[1] += mdy / mdd * mk * h; } }
      // 3D puck height: gravity, strong pull back to the ice (upward motion damped), low bounce on landing
      if (this.inBox >= 0 || this.z > 0 || this.vz > 0) { this.vz -= 3.5 * h; if (this.vz > 0) this.vz *= Math.exp(-h * 1.4); this.z += this.vz * h; if (this.inBox < 0 && this.z <= 0) { this.z = 0; if (this.vz < -.18 && (!BNC.hops || (this.hop = (this.hop || 0) + 1) <= BNC.hops)) { this.vz = -this.vz * (BNC.land || ((this.wild != null ? this.wild : WILD.on) ? WILD.bounce : .32)); this.ev = this.ev || 'land'; } else { this.vz = 0; this.hop = 0; } } this.dome(); }
      if (this.arc) { var A = this.arc; A.t += h; var af = Math.min(1, A.t / A.T); this.p = [A.a[0] + (A.b[0] - A.a[0]) * af, A.a[1] + (A.b[1] - A.a[1]) * af]; this.v = A.v.slice(); if (this.z <= 0 || af >= 1) { var ca = Math.cos(A.sp), sa = Math.sin(A.sp); this.v = [(A.v[0] * ca - A.v[1] * sa) * .12, (A.v[0] * sa + A.v[1] * ca) * .12]; this.arc = null; } }
      if (this.fire > 0) { this.fire -= h; if (this.c >= 0 || Math.hypot(this.v[0], this.v[1]) < RIP.minSp * .5) this.fire = 0; if (this.fire <= 0) { this.fire = 0; this.rt = 0; } }
      var x = this.p[0], y = this.p[1], NH = NETS.h, ND = BOX.on ? BOX.ND : .05, sp0 = Math.hypot(this.v[0], this.v[1]);
      // goal only when the puck centre (50% of it) is past the goal line, under the crossbar, inside the posts
      // v0.9.35 solid cage: if the puck got into the cage footprint this sub-step but did NOT come through the mouth (it was behind or beside the net), push it back out the way it came and bounce
      for (var gs = 0; gs < 2; gs++) { if (NETP.isOff(gs)) { if (NETP.puckHit) NETP.puckHit(this, gs, h, p0x, p0y); continue; } var gl = gs ? L - GY : GY, dir = gs ? 1 : -1, past = (y - gl) * dir, inM = Math.abs(x - .5) < GW - PRnet * .3, pp0 = (p0y - gl) * dir, bx0 = Math.abs(p0x - .5);
        if (this.inBox !== gs && this.z < NH && past > 0 && past < ND + PRnet && Math.abs(x - .5) < GW + PRnet && !(pp0 <= 0 && bx0 < GW)) { this.netHit(gs, 'mesh', sp0 * .8, 0, dir, this.z); if (pp0 >= ND + PRnet - .001 || (pp0 > ND * .5 && bx0 < GW + PRnet)) { this.p[1] = y = gl + dir * (ND + PRnet); past = ND + PRnet; this.v[1] = Math.abs(this.v[1]) * dir * Math.max(NET.mesh, .3); this.v[0] *= .7; }
          else { var sg0 = (pp0 > 0 ? p0x : x) > .5 ? 1 : -1; this.p[0] = x = .5 + sg0 * (GW + PRnet); this.v[0] = Math.abs(this.v[0]) * sg0 * Math.max(NET.mesh, .3); this.v[1] *= .7; }
          inM = false; this.ev = this.ev || 'mesh'; this.mw = Math.min(1, sp0 * .6); var sn = this.stat = this.stat || {}; sn.cageBlock = (sn.cageBlock || 0) + 1; }
        if (inM && past > 0 && past < ND) { if (this.z < NH) { if (!(pp0 <= .0005 || this.gm === gs)) { var sb = this.stat = this.stat || {}; sb.behindBlock = (sb.behindBlock || 0) + 1; continue; }
            // v0.9.60: never count a goalie putting the puck in his own net (pass/clear/rebound still credited to him via pf)
            if (this.pf >= 0 && TR[this.pf].k === 'G' && this.team(this.pf) !== gs) { var sx = this.stat = this.stat || {}; sx.ownNetGoalBlock = (sx.ownNetGoalBlock || 0) + 1; this.p[1] = gl - dir * (PRnet + .01); this.v[1] = -Math.abs(this.v[1]) * dir * .5; this.v[0] *= .6; this.ev = 'ownblock'; continue; }
            if (!BOX.on) { this.goal(gs); return; }
            // v0.9.79: entering the net is not yet a goal — rattle in the box / funnel
            if (this.inBox !== gs) { this.inBox = gs; var si = this.stat = this.stat || {}; si.boxIn = (si.boxIn || 0) + 1; this.ev = 'boxin'; this._digMark = gs; this._digT = 0; this._digGo = 0; this._digRollDone = 0; }
            } else if (this.v[1] * dir > 0) { this.v[1] = -this.v[1] * (this.bncE ? this.bncE('bar', BNC.n) : BNC.n); this.v[0] *= BNC.t; this.bnc(sp0); this.vz = Math.abs(this.vz) * .5 + .08; this.ev = 'bar'; this.netHit(gs, 'bar', sp0, 0, -dir, NH); } }
        // back/sides of the net cage: bounce off from outside (skipped while the puck is already inside this net)
        var bx = Math.abs(x - .5); if (this.inBox !== gs && this.z < NH && bx < GW + PRnet && past > ND - .004 && past < ND + PRnet) { this.netHit(gs, 'mesh', Math.abs(this.v[1]), 0, dir, this.z); this.p[1] = gl + dir * (ND + PRnet); this.v[1] = Math.abs(this.v[1]) * dir * NET.mesh; this.v[0] *= .5; this.ripHit('mesh', sp0); this.ev = this.ev === 'netoff' ? 'netoff' : 'mesh'; this.mw = Math.min(1, sp0 * .6); }
        if (this.inBox !== gs && this.z < NH && past > 0 && past < ND && bx > GW - PRnet * .3 && bx < GW + PRnet) { var sg = x > .5 ? 1 : -1; this.netHit(gs, 'mesh', Math.abs(this.v[0]), sg, 0, this.z); this.p[0] = .5 + sg * (GW + PRnet); this.v[0] = Math.abs(this.v[0]) * sg * NET.mesh; this.v[1] *= .5; this.ripHit('mesh', sp0); this.ev = this.ev === 'netoff' ? 'netoff' : 'mesh'; this.mw = Math.min(1, sp0 * .6); } }
      if (BOX.on && this.inBox >= 0) { if (this.boxStep(h, p0x, p0y)) return; }
      if (this.fire > 0 && (x < PR || x > 1 - PR || y < .05 + PR || y > L - .05 - PR)) { this.ripHit('board', sp0); if (this.rxStop) { this.rxStop = 0; return; } }
      if (x < PR) { this.p[0] = PR; this.v[0] = Math.abs(this.v[0]) * (this.bncE ? this.bncE('board', BNC.n) : BNC.n); this.v[1] *= BNC.t; this.bnc(sp0); this.lift(sp0); } if (x > 1 - PR) { this.p[0] = 1 - PR; this.v[0] = -Math.abs(this.v[0]) * (this.bncE ? this.bncE('board', BNC.n) : BNC.n); this.v[1] *= BNC.t; this.bnc(sp0); this.lift(sp0); }
      if (y < .05 + PR) { this.p[1] = .05 + PR; this.v[1] = Math.abs(this.v[1]) * (this.bncE ? this.bncE('board', BNC.n) : BNC.n); this.v[0] *= BNC.t; this.bnc(sp0); this.lift(sp0); } if (y > L - .05 - PR) { this.p[1] = L - .05 - PR; this.v[1] = -Math.abs(this.v[1]) * (this.bncE ? this.bncE('board', BNC.n) : BNC.n); this.v[0] *= BNC.t; this.bnc(sp0); this.lift(sp0); }
      // posts
      [[.5 - GW, GY], [.5 + GW, GY], [.5 - GW, L - GY], [.5 + GW, L - GY]].forEach(function (po, pix) { if (NETP.isOff(pix >> 1)) return; var dx = me.p[0] - po[0], dy = me.p[1] - po[1], d = Math.hypot(dx, dy); if (d < PR + .008) { var nx = dx / d, ny = dy / d, vn = me.v[0] * nx + me.v[1] * ny; me.p = [po[0] + nx * (PR + .008), po[1] + ny * (PR + .008)]; if (vn < 0) { var tx = me.v[0] - vn * nx, ty = me.v[1] - vn * ny; var eP = me.bncE ? me.bncE('post', BNC.n) : BNC.n; me.v[0] = tx * BNC.t - vn * eP * nx; me.v[1] = ty * BNC.t - vn * eP * ny; me.bnc(sp0); } me.lift(sp0 * 1.3); me.ev = 'post'; me.ripHit('post', sp0); if (vn < 0) me.netHit(pix >> 1, 'post', -vn, nx, ny, me.z); } });
      if (this.rxStop) { this.rxStop = 0; return; }
      var boxDeep = false; if (this.inBox >= 0) { var glb = this.inBox ? L - GY : GY, dirb = this.inBox ? 1 : -1; boxDeep = (this.p[1] - glb) * dirb > PRnet * 1.15; }
      var off = Math.random() < .5 ? 0 : 6; for (var n = 0; n < 12; n++) { i = (n + off) % 12; if (boxDeep) continue; if (this.air && this.vz < 0 && this.z < FO.grabZ) this.air = false; if (!this.air && this.z < .016 && this.dn[i] <= 0) { var rt = this.tip(i); if (Math.hypot(rt[0] - this.p[0], rt[1] - this.p[1]) < PR0 + SCR.reach) { if (this.scramble(i)) return; } } if (CAP.on && !(GKP.on && TR[i].k === 'G') && !this.air && this.z > CAP.z0 && i !== this.cool && this.dn[i] <= 0 && !this.noCatch(i)) { var Pc = this.pp(i), spc = Math.hypot(this.v[0], this.v[1]), rc = (TR[i].k === 'G' ? CAP.rG : CAP.r) * this.grabMul(i); if (Math.hypot(this.p[0] - Pc[0], this.p[1] - Pc[1]) < rc && this.z < (TR[i].k === 'G' ? CAP.h : CAP.hS * GR.k) && spc < (TR[i].k === 'G' ? CAP.vG : CAP.v)) { var hz = this.z; this.z = 0; this.vz = 0; this.c = i; this.hold = 0; this.side = 0; this.to = -1; this.aimA = null; this.ev = TR[i].k === 'G' ? 'glove' : 'hcatch'; this.hcN = (this.hcN || 0) + 1; this.hc = [i, this.hcN, Math.round(hz * 1000) / 1000]; this.touch(i); return; } }   // v0.9.51 capture sphere: an airborne loose puck inside a player's catch sphere is caught and brought to the ice
        if (GKP.on && TR[i].k === 'G' && this.gkFeet(i)) return;
        if (this.gkProx && this.gkProx(i)) return;
        if (i === this.cool || this.z > .05 || this.air || this.dn[i] > 0) continue; var Pb = this.pp(i), Tp = this.tip(i), sx = Tp[0] - Pb[0], sy = Tp[1] - Pb[1], sl2 = sx * sx + sy * sy, ff = cl(((this.p[0] - Pb[0]) * sx + (this.p[1] - Pb[1]) * sy) / sl2, 0, 1), cx = Pb[0] + sx * ff, cy = Pb[1] + sy * ff, ddx = this.p[0] - cx, ddy = this.p[1] - cy, dd = Math.hypot(ddx, ddy);
        if (ff > .45 && this.z < .016 && !this.noCatch(i)) { var sp3 = Math.hypot(this.v[0], this.v[1]), canCatch = sp3 < (i === this.to ? 9 : TR[i].k === 'G' ? (GKP.on ? -1 : 1.6) : 1.2);
          if (canCatch && dd < this.stickCatchR(i)) { this.c = i; this.hold = 0; this.to = -1; this.aimA = null; if (TR[i].k === 'G') this.ev = 'save'; return; }
          if (dd < this.stickBumpR(i)) { var nx2 = ddx / (dd || 1), ny2 = ddy / (dd || 1), vn2 = this.v[0] * nx2 + this.v[1] * ny2; this.p = [cx + nx2 * ((PR) + .006), cy + ny2 * ((PR) + .006)]; if (vn2 < 0) { var eB = this.bncE ? this.bncE('bump', .7) : .7; this.v[0] -= (1 + eB) * vn2 * nx2; this.v[1] -= (1 + eB) * vn2 * ny2; } this.lt = 0; this.ev = TR[i].k === 'G' ? 'save' : 'bump'; this.touch(i); continue; } }
        var Q = this.pp(i), grq = TR[i].k === 'G' && this.gr && this.gr[TR[i].t]; if (grq) { var ge = (grq.ext || GREACH.ext) * Math.min(1, grq.t / (grq.T || GREACH.t) * 2.5); if ((this.p[0] - Q[0]) * grq.d > 0) Q = [Q[0] + grq.d * Math.min(ge, Math.abs(this.p[0] - Q[0])), Q[1]]; }
        if (GKP.on && TR[i].k === 'G' && !grq && (this.z || 0) < .012 && root.BH_GOALIE && root.BH_GOALIE.colliders && root.BH_GOALIE.colliders(i)) continue;   // v0.9.97 with a posed goalie the pads/body/stick colliders do the blocking: an ice puck can slide through the five-hole
        var dx = this.p[0] - Q[0], dy = this.p[1] - Q[1], d = Math.hypot(dx, dy); if (d >= this.bodyCatchR(i) && d >= this.bodyBumpR(i)) continue;
        var spd2 = Math.hypot(this.v[0], this.v[1]), catchV = i === this.to ? 9 : TR[i].k === 'G' ? 1.7 : 1.25;
        if (TR[i].k === 'G' && !GKP.on && spd2 >= catchV && spd2 < FREEZE.gloveMax && (this.p[0] - Q[0]) * (TR[i].t ? -1 : 1) > R * .15 && Math.random() < FREEZE.glove) { this.c = i; this.hold = 0; this.side = 0; this.to = -1; this.ev = 'glove'; this.freeze(); return; }
        if (spd2 < catchV && d < this.bodyCatchR(i) && !this.noCatch(i) && !(GKP.on && TR[i].k === 'G')) { this.c = i; this.hold = 0; this.side = 0; this.to = -1; this.aimA = null; if (TR[i].k === 'G') this.ev = 'save'; return; }
        if (d < this.bodyBumpR(i)) { var nx = dx / d, ny = dy / d, vn = this.v[0] * nx + this.v[1] * ny; this.p = [Q[0] + nx * (R * .5 + (PR)), Q[1] + ny * (R * .5 + (PR))]; if (vn < 0) { var eBd = this.bncE ? this.bncE('bump', .7) : .7; this.v[0] -= (1 + eBd) * vn * nx; this.v[1] -= (1 + eBd) * vn * ny; this.v[0] *= .8; this.v[1] *= .8; this.lift(spd2); } this.ev = TR[i].k === 'G' ? 'save' : 'bump'; this.touch(i); } } }
  };
  // held player moving fast into an opponent body-checks him: knockback off his track, hard hits knock him down sliding
  // v0.9.17 helpers: bounce stats, dome, check knock, scramble pop-up
  // v0.9.20 shield: returns the stick angle for carrier i; sets body facing target (faT) and shield amount sh[i]

  // v0.9.77: glove proximity (posed catcher) + pose-following pad/stick/body spheres from BH_GOALIE.
  Sim.prototype.gkProx = function (i) {
    if (!root.BH_GOALIE || TR[i].k !== 'G' || this.c >= 0 || this.dn[i] > 0 || i === this.cool || this.pg || this.air) return false;
    var api = root.BH_GOALIE, gr = (GKP.on && GKP.gloveR > 0) ? GKP.gloveR : (api.gloveRadius || .05), gp = api.gloveRink && api.gloveRink(i);
    if (gp && Math.hypot(this.p[0] - gp[0], this.p[1] - gp[1]) <= gr && Math.abs((this.z || 0) - (gp[2] || 0)) <= gr + .02) {
      var hz = this.z || 0, spG = Math.hypot(this.v[0], this.v[1], this.vz || 0), pcG = (1 - GKP.deflect) + GKP.deflect * cl(1 - (spG - .5) / Math.max(.1, GKP.gloveCap), 0, 1);
      if (Math.random() >= pcG) return this.gkDeflect(i, gp, gr, 'glove');   // v0.9.99: a high save is not always a catch: it can be knocked away in any direction
      this.z = 0; this.vz = 0; this.c = i; this.hold = 0; this.side = 0; this.to = -1; this.aimA = null;
      this.ev = 'glove'; this.hcN = (this.hcN || 0) + 1; this.hc = [i, this.hcN, Math.round(hz * 1000) / 1000];
      this.touch(i); return true;
    }
    var col = api.colliders && api.colliders(i); if (!col) return false;
    var parts = [col.padL, col.padR, col.stick, col.body, col.head, col.blocker, col.armL, col.armR], pi, C, cd, cr, nx, ny, vn;
    for (pi = 0; pi < parts.length; pi++) {
      C = parts[pi]; if (!C) continue;
      cr = C[3] || .02; cd = Math.hypot(this.p[0] - C[0], this.p[1] - C[1]);
      if ((C[2] || 0) - cr > .012 || (pi >= 4 && (this.z || 0) > .02)) { if (Math.hypot(cd, (this.z || 0) - (C[2] || 0)) < cr + PR) { this.gkDeflect(i, C, cr, 'body'); return false; } continue; }   // v0.9.99 elevated spheres (torso, head, arms, blocker): true 3D contact, varied deflection
      if (pi >= 4) continue;
      if (cd >= cr + PR || (this.z || 0) > (C[2] || 0) + cr + .02) continue;
      if (GKP.on && pi === 3 && (this.z || 0) < (C[2] || 0) - cr) continue;   // torso collider is a sphere above the ice: a flat puck passes under it
      nx = (this.p[0] - C[0]) / (cd || 1); ny = (this.p[1] - C[1]) / (cd || 1);
      vn = this.v[0] * nx + this.v[1] * ny;
      this.p = [C[0] + nx * (cr + PR), C[1] + ny * (cr + PR)];
      if (vn < 0) { var eG = this.bncE ? this.bncE('save', .7) : .7; this.v[0] -= (1 + eG) * vn * nx; this.v[1] -= (1 + eG) * vn * ny; this.v[0] *= .8; this.v[1] *= .8; }
      this.lt = 0; this.ev = 'save'; this.touch(i); return false;
    }
    return false;
  };

  // v0.9.99: bounce off a goalie sphere in 3D with a random restitution, sideways scatter and an up / down kick, so high saves go in all kinds of directions
  Sim.prototype.gkDeflect = function (i, C, cr, kind) {
    var dx = this.p[0] - C[0], dy = this.p[1] - C[1], dz = (this.z || 0) - (C[2] || 0), d = Math.hypot(dx, dy, dz) || 1e-4, nx = dx / d, ny = dy / d, nz = dz / d, vz = this.vz || 0, vn = this.v[0] * nx + this.v[1] * ny + vz * nz, rr = cr + PR + .002, sp = Math.hypot(this.v[0], this.v[1], vz);
    this.p = [C[0] + nx * rr, C[1] + ny * rr]; this.z = Math.max(0, (C[2] || 0) + nz * rr);
    if (vn < 0) { var e = .3 + Math.random() * .6; if (this.bncE) e = this.bncE('save', e); this.v[0] -= (1 + e) * vn * nx; this.v[1] -= (1 + e) * vn * ny; vz -= (1 + e) * vn * nz; }
    var a = (Math.random() - .5) * 1.3, ca = Math.cos(a), sa = Math.sin(a), vx = this.v[0], vy = this.v[1]; this.v[0] = vx * ca - vy * sa; this.v[1] = vx * sa + vy * ca;
    vz += (Math.random() - .3) * (.12 + .07 * sp); this.vz = Math.max(-.6, Math.min(.85, vz));
    this.v[0] *= .88; this.v[1] *= .88; this.lt = 0; this.ev = 'save'; this.touch(i); var s0 = this.stat = this.stat || {}; s0.deflect = (s0.deflect || 0) + 1; if (kind === 'glove') s0.gloveDeflect = (s0.gloveDeflect || 0) + 1; return false;
  };
  Sim.prototype.shieldA = function (i, P, dt) { var t = this.team(i), aiA = this.ai[t] && !this.fg(i) && this.aimA != null, up = aiA ? this.aimA : Math.atan2(goalOf(t) - P[1], .5 - P[0]), best = -1, bd = FACE.r;
    for (var j = (1 - t) * 6; j < (1 - t) * 6 + 6; j++) { if (this.dn[j] > 0 || TR[j].k === 'G') continue; var q = this.pp(j), d = Math.hypot(q[0] - P[0], q[1] - P[1]); if (d < bd) { bd = d; best = j; } }
    var w = best < 0 ? 0 : cl(1 - (bd - R) / (FACE.r - R), 0, 1); this.sh[i] += (w - this.sh[i]) * Math.min(1, dt * 6); var k = this.sh[i];
    if (best < 0 || k < .02) { this.faT = up; return up + (aiA ? 0 : Math.sin((this.hold || 0) * 6 + i) * .25); }
    var Q = this.pp(best), th = Math.atan2(Q[1] - P[1], Q[0] - P[0]), away = th + Math.PI, s1 = th + Math.PI / 2, s2 = th - Math.PI / 2, side = Math.abs(adiff(s1, up)) < Math.abs(adiff(s2, up)) ? s1 : s2;
    this.faT = up + adiff(side, up) * k; return up + adiff(away, up) * k * FACE.reach; };
  Sim.prototype.pokeOK = function () { if (!V20.face || this.c < 0) return true; var k = this.sh[this.c] || 0; return Math.random() < FACE.pokeOpen + (FACE.pokeShield - FACE.pokeOpen) * k; };
  Sim.prototype.bnc = function (sp0) { if (sp0 > .3) { var s = this.stat = this.stat || {}; s.bn = (s.bn || 0) + 1; s.br = (s.br || 0) + Math.hypot(this.v[0], this.v[1]) / sp0; } };
  Sim.prototype.dome = function () { var dx = (this.p[0] - .5) / DOME.a, dy = (this.p[1] - L / 2) / DOME.b, dz = this.z / DOME.c, q = dx * dx + dy * dy + dz * dz; if (q < 1 || this.z <= 0) return;
    var k = 1 / Math.sqrt(q); this.z *= k; var nx = dx / DOME.a, ny = dy / DOME.b, nz = dz / DOME.c, nm = Math.hypot(nx, ny, nz); nx /= nm; ny /= nm; nz /= nm; var vn = this.v[0] * nx + this.v[1] * ny + this.vz * nz;
    if (vn > 0) { var f = (1 + (this.bncE ? this.bncE('dome', DOME.e) : DOME.e)) * vn; this.v[0] -= f * nx; this.v[1] -= f * ny; this.vz -= f * nz; } this.ripHit('dome', Math.hypot(this.v[0], this.v[1])); if (this.ev !== 'glass') this.ev = 'dome'; var s = this.stat = this.stat || {}; s.dome = (s.dome || 0) + 1; };
  Sim.prototype.knock = function (j, vx, vy) { if (GKP.on && TR[j].k === 'G' && this.c === j) return; var Pj = this.pp(j), loose = this.c < 0 && this.z < .05 && !this.air && Math.hypot(this.p[0] - Pj[0], this.p[1] - Pj[1]) < KNOCK.r; if (!(loose || this.c === j) || Math.random() >= KNOCK.p) return;
    var m = Math.hypot(vx, vy); if (m < 1e-6) return; var sp = Math.min(KNOCK.max, KNOCK.sp + KNOCK.k * m); if (this.c === j) { this.p = this.carryPos(); this.c = -1; } this.cool = j; this.coolT = .35; this.v = [vx / m * sp, vy / m * sp]; this.to = -1; this.pf = -1; this.lt = 0; this.ev = 'knock'; var s = this.stat = this.stat || {}; s.knock = (s.knock || 0) + 1; };
  Sim.prototype.scramble = function (i) { if (this.clk - (this.scrT || -9) < SCR.cd) return false; var t = TR[i].t, nr = PR0 + SCR.reach + SCR.dt * SCR.v, hit = false; for (var j = (1 - t) * 6; j < (1 - t) * 6 + 6; j++) { if (this.dn[j] > 0) continue; var q = this.tip(j); if (Math.hypot(q[0] - this.p[0], q[1] - this.p[1]) < nr) hit = true; } if (!hit) return false; var s0 = this.stat = this.stat || {}; s0.scr = (s0.scr || 0) + 1; this.scrT = this.clk; if (Math.random() >= SCR.p) return false;
    this.v = [(Math.random() - .5) * SCR.side, (Math.random() - .5) * SCR.side]; this.z = .002; this.vz = SCR.vz * (.95 + Math.random() * .1); this.air = true; this.cool = -1; this.to = -1; this.pf = -1; this.ev = 'popup'; this.touch(-2); var s = this.stat = this.stat || {}; s.pop = (s.pop || 0) + 1; return true; };
  Sim.prototype.checks = function (dt) { var pv = this.prevP, P = []; for (var i = 0; i < 12; i++) P.push(this.pp(i)); this.prevP = P; if (!pv.length || dt <= 0) return;
    for (var i = 0; i < 12; i++) { if (!this.fg(i) && this.sn[i] <= 0) continue; var ix = (P[i][0] - pv[i][0]) / dt, iy = (P[i][1] - pv[i][1]) / dt, vh = (this.vh = this.vh || [])[i] || [0, 0], hd = Math.exp(-dt * 7); if (Math.hypot(ix, iy) > Math.hypot(vh[0], vh[1]) * hd) vh = [ix, iy]; else vh = [vh[0] * hd, vh[1] * hd]; this.vh[i] = vh; var vx = vh[0], vy = vh[1], sp = Math.max(Math.hypot(vx, vy), Math.hypot(ix, iy)); if (sp < CHK.min) continue;
      for (var j = (1 - TR[i].t) * 6; j < (1 - TR[i].t) * 6 + 6; j++) { var dx = P[j][0] - P[i][0], dy = P[j][1] - P[i][1], d = Math.hypot(dx, dy) || 1e-6, key = i * 12 + j; if (d > R * 2.268 || (this.cd[key] || 0) > this.clk) continue;  // v0.9.81: +8% check reach (was R*2.1)
        var nx = dx / d, ny = dy / d, into = Math.max(vx * nx + vy * ny, ix * nx + iy * ny); if (into < CHK.min * .7) continue; this.cd[key] = this.clk + CHK.cd; var cks = this.stat = this.stat || {}; cks.chk = (cks.chk || 0) + 1;
        var kb = CHK.kb * (TR[j].k === 'G' ? .5 : 1) * into; this.ko[j][0] += nx * kb + vx * .15; this.ko[j][1] += ny * kb + vy * .15;
        var kos = cl((into - CHK.min) / (CHK.hard - CHK.min), 0, 1); if (KO.on && TR[j].k !== 'G' && this.dn[j] <= 0 && Math.random() < KO.p0 + (KO.p1 - KO.p0) * kos) { this.koff = this.koff || TR.map(function () { return 0; }); this.koff[j] = 1; var ktKO = CHK.down * (.8 + .3 * kos); this.dn[j] = ktKO; this.kdT = this.kdT || TR.map(function () { return 0; }); this.kdT[j] = ktKO; this.ko[j][0] += nx * KO.push * into; this.ko[j][1] += ny * KO.push * into; if (this.c === j) { this.c = -1; this.cool = j; this.coolT = .4; this.v = [nx * 1.2 + vx * .3, ny * 1.2 + vy * .3]; } this.kdn = [((this.kdn || [0])[0] + 1) % 1000, j, i]; var ko2 = this.stat = this.stat || {}; ko2.koff = (ko2.koff || 0) + 1; this.ev = 'bigcheck'; }
        else if (KD.on && into <= CHK.hard && TR[j].k !== 'G' && this.dn[j] <= 0 && Math.random() < KD.p * cl((into - KD.min) / (CHK.hard - KD.min), 0, 1)) { var kdStr = cl((into - KD.min) / (CHK.hard - KD.min), 0, 1); var kt = cl(KD.t0 + (KD.t1 - KD.t0) * kdStr + (Math.random() - .5) * .08, KD.t0 * .9, KD.t1 * 1.05); this.dn[j] = kt; this.kdT = this.kdT || TR.map(function () { return 0; }); this.kdT[j] = kt; this.ko[j][0] += nx * KD.push * into; this.ko[j][1] += ny * KD.push * into; if (this.c === j) { this.c = -1; this.cool = j; this.coolT = .4; this.v = [nx * 1.0 + vx * .3, ny * 1.0 + vy * .3]; } this.kdn = [((this.kdn || [0])[0] + 1) % 1000, j, i]; var ks = this.stat = this.stat || {}; ks.kd = (ks.kd || 0) + 1; this.ev = 'knockdown'; }
        else if (into > CHK.hard && TR[j].k !== 'G') { var ktBC = CHK.down * (.85 + .35 * cl((into - CHK.hard) / 1.5, 0, 1)); this.dn[j] = ktBC; this.kdT = this.kdT || TR.map(function () { return 0; }); this.kdT[j] = ktBC; this.ev = 'bigcheck'; this.kdn = [((this.kdn || [0])[0] + 1) % 1000, j, i]; if (this.c === j) { this.c = -1; this.cool = j; this.coolT = .4; this.v = [nx * 1.2 + vx * .3, ny * 1.2 + vy * .3]; } } else this.ev = 'check';   // v0.9.138 follow-up: record hitter on hard checks too
        this.knock(j, vx, vy); this.chkHV138 = [i, j];
        this.fx = [((this.fx || [0])[0] + 1) % 1000, this.ev === 'bigcheck' ? 'B' : this.ev === 'knockdown' ? 'K' : 'C', i, Math.round(nx * 100) / 100, Math.round(ny * 100) / 100];
        this.hit = { j: j, s: Math.min(1, into / 3) }; this.ln[i] = .35; this.ko[i][0] += nx * kb * .3; this.ko[i][1] += ny * kb * .3; } } };
  // armed one-timer: next own player to touch the puck fires it at the net, error cone grows with pressure / bouncing puck
  // v0.9.34 AUTO ONE-TIMER: a human team's winger -> center pass that the center receives is shot at once (same aim as the armed one-timer),
  // unless a finger is already holding that center (then he keeps it). ?auto1t=0 turns it off.
  var AUTO1T = !qoff('auto1t');
  Sim.prototype.onCatch = function (i) { var t = this.team(i), A = this.ot[t], pf = this.pf; this.pf = -1; this.ot[1 - t] = null;
    if (!A && AUTO1T && !this.ai[t] && pf >= 0 && pf !== i && this.team(pf) === t && TR[pf].k === 'W' && TR[i].k === 'C') A = { auto: 1 };
    if (!A) return; this.ot[t] = null; for (var fh = t; fh < 10; fh += 2) if (this.grab[fh] === i && (this.fing[fh] || A.auto)) { this.ev = 'catch'; return; }   // auto: thumb down on him (even still) = keep it
    if (A.auto) { var st = this.stat = this.stat || {}; st.auto1t = (st.auto1t || 0) + 1; }
    var cp = this.carryPos(), gy = goalOf(t), pres = Math.max(0, 1 - this.clear(cp, t) / .08), bounce = this.z > .003 || Math.hypot(this.v[0], this.v[1]) > 2.2 ? 1 : 0, err = Math.min(OT.max, OT.base + OT.press * pres + OT.bounce * bounce) * Math.PI / 180 * (Math.random() * 2 - 1);
    var a = Math.atan2(gy - cp[1], .5 + (Math.random() - .5) * GW * .6 - cp[0]) + err; this.release([Math.cos(a), Math.sin(a)], OT.sp); this.ev = 'onetimer'; this.otFx = 1; };
  // v0.9.16 poke aim: the poke (fx dir, stick angle afterwards, phone red bar) points at the opposing carrier; the reach test still uses the stick toward the puck (unchanged steal odds)
  Sim.prototype.stickCheck = function (team, allow, who) { var best = who != null ? who : -1, bd = who != null ? -1 : 9; for (var i = team * 6; i < team * 6 + 6; i++) { if (allow && allow.indexOf(i) < 0) continue; if (bd < 0) break; if (this.dn[i] > 0 || TR[i].k === 'G') continue; var q = this.pp(i), d = Math.hypot(q[0] - this.p[0], q[1] - this.p[1]); if (d < bd) { bd = d; best = i; } }
    if (best < 0) return; var P = this.pp(best), oc = this.c >= 0 && this.team(this.c) !== team ? this.pp(this.c) : null, aim = oc || this.p; this.pkAim = aim; this.ang[best] = Math.atan2(this.p[1] - P[1], this.p[0] - P[0]); var aa = Math.atan2(aim[1] - P[1], aim[0] - P[0]); this.fx = [((this.fx || [0])[0] + 1) % 1000, 'P', best, Math.round(Math.cos(aa) * 100) / 100, Math.round(Math.sin(aa) * 100) / 100]; this.ln[best] = .25; this.swing = [best, .15]; var T = this.tip(best), dd = Math.hypot(T[0] - this.p[0], T[1] - this.p[1]), reach = (PR0 + .02) * POKEX;
    if (oc) this.ang[best] = Math.atan2(oc[1] - P[1], oc[0] - P[0]);   // stick (and the phone's red poke bar) point at the opposing carrier
    if (dd > reach || this.air) return; if (this.c >= 0 && this.team(this.c) !== team && !this.pokeOK()) { this.ev = 'shielded'; return; } if (this.c >= 0) { var n = [this.p[0] - T[0], this.p[1] - T[1]], m = Math.hypot(n[0], n[1]) || 1; this.cool = this.c; this.coolT = .3; this.c = -1; this.v = [n[0] / m * .9, n[1] / m * .9]; this.ev = 'poke'; this.touch(best); }
    else { var gy = goalOf(team), a = Math.atan2(gy - this.p[1], .5 - this.p[0]) + (Math.random() - .5) * .8; this.v[0] += Math.cos(a) * 1.1; this.v[1] += Math.sin(a) * 1.1; this.lt = 0; this.ev = 'jab'; this.touch(best); } };
  Sim.prototype.hack = function (team, allow) { var me = this, ids = []; for (var i = team * 6; i < team * 6 + 6; i++) { if (allow && allow.indexOf(i) < 0) continue; if (this.dn[i] > 0) continue; var q = this.pp(i), d = Math.hypot(q[0] - this.p[0], q[1] - this.p[1]); if (d < HACK.r) ids.push([d, i]); }
    ids.sort(function (a, b) { return a[0] - b[0]; }); ids = ids.slice(0, HACK.max); var gy = goalOf(team);
    ids.forEach(function (e) { var i = e[1], P = me.pp(i); me.ang[i] = Math.atan2(me.p[1] - P[1], me.p[0] - P[0]) + (Math.random() - .5) * .5; me.ln[i] = .22; me.swing = [i, .15]; var T = me.tip(i), dd = Math.hypot(T[0] - me.p[0], T[1] - me.p[1]);
      if (dd < HACK.reach + PR0 && !me.air) { if (me.c >= 0 && Math.random() < HACK.steal * me.gkHackMul(me.c)) { me.c = i; me.hold = 0; me.ev = 'steal'; return; } if (me.c < 0) { var a = Math.atan2(gy - me.p[1], .5 - me.p[0]) + (Math.random() - .5) * 1.2; me.v[0] += Math.cos(a) * HACK.kick; me.v[1] += Math.sin(a) * HACK.kick; me.lt = 0; me.ev = 'jab'; me.touch(i); } } }); };
  // v0.9.23 touch log for replays: tk = [counter, player] on every stick contact (catch, bump/redirect, poke, jab); -2 = scramble (contested)
  Sim.prototype.touch = function (i) { this.tk = [((this.tk || [0])[0] + 1) % 1000, i]; };
  Sim.prototype.puckPG = function (dt) { if (this.fz && !this.keepPuck) { this.v = [0, 0]; return; } if (this.mw > 0) this.mw = Math.max(0, this.mw - dt * 1.5); var h = dt / 3; for (var k = 0; k < 3; k++) { var q0x = this.p[0], q0y = this.p[1]; this.p[0] += this.v[0] * h; this.p[1] += this.v[1] * h; if (NETP.puckHit) { if (NETP.isOff(0)) NETP.puckHit(this, 0, h, q0x, q0y); if (NETP.isOff(1)) NETP.puckHit(this, 1, h, q0x, q0y); } var f = Math.exp(-(this.keepPuck ? .8 : 1.4) * h); this.v[0] *= f; this.v[1] *= f;
      if (this.inBox >= 0 || this.z > 0 || this.vz > 0) { this.vz -= 3.5 * h; this.z += this.vz * h; if (this.inBox < 0 && this.z <= 0) { this.z = 0; this.vz = this.vz < -.15 ? -this.vz * (this.keepPuck ? .5 : .3) : 0; } }
      if (BOX.on && this.inBox >= 0) { this.boxStep(h, this.p[0], this.p[1]); continue; }
      var bot = this.p[1] > L / 2, gl = bot ? L - GY : GY, dir = bot ? 1 : -1, past = (this.p[1] - gl) * dir, ND = .05, x = this.p[0];
      if (past > -PRnet && !(this.keepPuck && NETP.isOff(bot ? 1 : 0))) { var sp = Math.hypot(this.v[0], this.v[1]);
        if (past < PRnet * .6) { this.p[1] = gl + dir * PRnet * .6; this.v[1] = Math.abs(this.v[1]) * dir * NET.post; }   // mouth: back off the posts (hard)
        if (past > ND - PRnet && this.v[1] * dir > 0) { this.p[1] = gl + dir * (ND - PRnet); this.v[1] = -this.v[1] * NET.mesh; this.v[0] *= NET.give; if (this.z > .004) this.vz = Math.min(this.vz, -.05); this.mw = Math.max(this.mw || 0, Math.min(1, sp * .7)); this.ev = 'mesh'; }   // soft back: catches it, drops it
        if (Math.abs(x - .5) > GW - PRnet && (x - .5) * this.v[0] > 0) { var sg = x > .5 ? 1 : -1; this.p[0] = .5 + sg * (GW - PRnet); this.v[0] = -this.v[0] * NET.mesh; this.v[1] *= NET.give; this.mw = Math.max(this.mw || 0, Math.min(1, sp * .7)); this.ev = 'mesh'; } }
      if (this.p[1] < .05 + PR) { this.p[1] = .05 + PR; this.v[1] = Math.abs(this.v[1]) * .7; } if (this.p[1] > L - .05 - PR) { this.p[1] = L - .05 - PR; this.v[1] = -Math.abs(this.v[1]) * .7; } if (this.p[0] < PR) { this.p[0] = PR; this.v[0] = Math.abs(this.v[0]) * .7; } if (this.p[0] > 1 - PR) { this.p[0] = 1 - PR; this.v[0] = -Math.abs(this.v[0]) * .7; } } };
  // v0.9.79: interior of the net box — walls, steep funnel floor, slot trigger, mouth exit.
  // Returns true if a goal was just scored (caller should return from step).
  Sim.prototype.boxFloor = function (x, past) {
    var S = BOX.slot, cx = .5, cy = BOX.slotPast, hx = S / 2, hy = S / 2;
    var dx = Math.abs(x - cx) - hx, dy = Math.abs(past - cy) - hy;
    if (dx <= 0 && dy <= 0) return -BOX.depth;
    var tu = dx <= 0 ? 0 : dx / Math.max(1e-6, GW - hx);
    var tv = 0;
    if (dy > 0) tv = dy / Math.max(1e-6, past < cy ? Math.max(1e-6, cy - hy) : Math.max(1e-6, BOX.ND - (cy + hy)));
    var t = Math.min(1, Math.max(0, Math.max(tu, tv)));
    return -BOX.depth * (1 - t);
  };
  Sim.prototype.boxStep = function (h, p0x, p0y) {
    var gs = this.inBox; if (gs < 0 || !BOX.on) return false;
    var gl = gs ? L - GY : GY, dir = gs ? 1 : -1, ND = BOX.ND, x = this.p[0], y = this.p[1];
    var past = (y - gl) * dir, scored = this.msg === 'GOAL!' || this.lastGoal === gs && this.pg;
    var S = BOX.slot, hx = S / 2, hy = S / 2, over = Math.abs(x - .5) <= hx && Math.abs(past - BOX.slotPast) <= hy;
    // already through the slot after a goal: keep falling in the chute
    if (scored && (over || this.z < -BOX.depth * .6)) {
      this.z = Math.max(-BOX.depth - .08, this.z + Math.min(0, this.vz) * h);
      if (this.z <= -BOX.depth - .06) { this.vz = 0; this.v[0] = 0; this.v[1] = 0; }
      return false;
    }
    // mouth exit (must be up on the ice to climb out); otherwise the ice lip holds it in
    if (past < 0) {
      if (this.z >= -BOX.lip) {
        var so = this.stat = this.stat || {}; so.boxOut = (so.boxOut || 0) + 1; this.inBox = -1; this.ev = 'boxout';
        if (this.z < 0) { this.z = 0; this.vz = Math.max(0, this.vz); }
        return false;
      }
      this.p[1] = y = gl + dir * PRnet * .35; past = (y - gl) * dir;
      this.v[1] = Math.abs(this.v[1]) * dir * .4; this.vz = Math.max(this.vz, .02);
    }
    // back / side / roof walls (no ripHit — rattling inside shouldn't knock the net off)
    if (past > ND - PRnet) { this.p[1] = y = gl + dir * (ND - PRnet); past = (y - gl) * dir; if (this.v[1] * dir > 0) { this.netHit(gs, 'in', Math.abs(this.v[1]), 0, -dir, this.z); var lowBack = (this.z || 0) <= BOX.NH / 3; var bRest = lowBack ? BOX.rest / 3 : BOX.rest; if (lowBack && Math.abs(this.v[1]) > .35 && !this.ev) this.ev = 'post'; this.v[1] = -this.v[1] * bRest; this.v[0] *= BOX.give; } this.mw = Math.max(this.mw || 0, .3); }
    if (Math.abs(x - .5) > GW - PRnet) { var sg = x > .5 ? 1 : -1; this.p[0] = x = .5 + sg * (GW - PRnet); if ((x - .5) * this.v[0] > 0 || Math.abs(this.p[0] - x) < 1e-9) { if (sg * this.v[0] > 0) { this.netHit(gs, 'in', Math.abs(this.v[0]), -sg, 0, this.z); this.v[0] = -this.v[0] * BOX.rest; } this.v[1] *= BOX.give; } }
    if (this.z > BOX.NH - PRnet * .5) { this.z = BOX.NH - PRnet * .5; if (this.vz > 0) { this.netHit(gs, 'in', this.vz, 0, 0, BOX.NH); this.vz = -this.vz * BOX.rest; } }
    // v0.9.99: 45-degree wall across the back of the top (triangle ND/2 x ND/2 in the top-back corner). Its face points forward and down, so a high puck that reaches the back is thrown DOWN into the net.
    if (NETP.on && NETP.slope && this.z > 0) { var sS = ND * .5, Kc = ND + BOX.NH - sS, rc = PRnet * .5 * 1.41421, sc = past + this.z;
      if (sc > Kc - rc) { var pen = (sc - (Kc - rc)) * .5; this.p[1] = y = y - dir * pen; past = (y - gl) * dir; this.z -= pen; var vp = this.v[1] * dir, vzz = this.vz || 0, vnn = (-vp - vzz) * .70711;
        if (vnn < 0) { var fx = (1 + (BOX.rest + .1)) * vnn * .70711; vp += fx; vzz += fx; this.netHit(gs, 'in', -vnn, 0, -dir, BOX.NH); this.v[1] = vp * dir; this.vz = vzz; this.v[0] *= .9; var sl = this.stat = this.stat || {}; sl.slope = (sl.slope || 0) + 1; this.ev = this.ev || 'slope'; } } }
    // steep funnel floor
    var zf = this.boxFloor(x, past);
    if (!over && this.z < zf) { this.z = zf; if (this.vz < 0) this.vz = -this.vz * .22; }
    if (!over && this.z <= zf + .003) {
      // accelerate downhill toward the slot (gradient of the rectangular hopper)
      var dx = Math.abs(x - .5) - hx, dy = Math.abs(past - BOX.slotPast) - hy;
      var tu = dx <= 0 ? 0 : dx / Math.max(1e-6, GW - hx);
      var tv = 0; if (dy > 0) tv = dy / Math.max(1e-6, past < BOX.slotPast ? Math.max(1e-6, BOX.slotPast - hy) : Math.max(1e-6, ND - (BOX.slotPast + hy)));
      var ax = 0, ay = 0;
      if (tu >= tv && tu > 0) ax = (x > .5 ? -1 : 1) * BOX.slope;
      else if (tv > 0) ay = (past > BOX.slotPast ? -1 : 1) * BOX.slope;
      this.v[0] += ax * h; this.v[1] += ay * dir * h;
      this.v[0] *= Math.exp(-BOX.damp * h); this.v[1] *= Math.exp(-BOX.damp * h);
    }
    // v0.9.80 blue-moon dig-out: rarely the covering goalie claws the puck back out of the funnel before it drops.
    var gi = (1 - gs) * 6, gNear = 0;
    if (DIGOUT.on) {
      var Gpos = this.pp(gi), dnG = this.dn && this.dn[gi] > 0;
      gNear = !dnG && Math.hypot((Gpos[0] - .5), (Gpos[1] - gl)) < DIGOUT.near;
      this._digT = (this._digT || 0) + h;
      if (!this._digRollDone) {
        this._digRollDone = 1;
        this._digGo = (gNear && Math.random() < DIGOUT.p) ? 1 : 0;
      }
      if (this._digGo && this._digT >= DIGOUT.wait && !scored) {
        var so = this.stat = this.stat || {}; so.digOut = (so.digOut || 0) + 1; so.boxOut = (so.boxOut || 0) + 1;
        this.inBox = -1; this._digGo = 0; this._digRollDone = 0; this._digMark = -1;
        this.p[0] = .5 + (Math.random() - .5) * .03;
        this.p[1] = gl - dir * (PRnet * 1.6 + .012);
        this.z = .008 + Math.random() * .01;
        this.vz = .22 + Math.random() * .16;
        var outSp = .85 + Math.random() * .55, ang = (Math.random() - .5) * .8;
        this.v[0] = Math.sin(ang) * outSp; this.v[1] = -dir * Math.cos(ang) * outSp;
        this.ev = 'digout'; this.dig = [(this.digN = (this.digN || 0) + 1), gi, 1];
        return false;
      }
      // hold a pending dig-out off the slot so it can't drop during the claw
      if (this._digGo && over && this.z <= -BOX.depth + PRnet * .3) {
        this.z = -BOX.depth + PRnet * .45; if (this.vz < 0) this.vz = .06;
        this.p[0] += ( .5 - this.p[0]) * .15; this.v[0] *= .6; this.v[1] *= .5;
      }
    }
    // slot trigger: puck centre over the hole and at / below the well floor
    if (over && this.z <= -BOX.depth + PRnet * .3) {
      if (!scored) { var sg2 = this.stat = this.stat || {}; sg2.boxGoal = (sg2.boxGoal || 0) + 1; this.ev = 'boxslot'; this.goal(gs); return true; }
    }
    return false;
  };
  Sim.prototype.dead = function () { this.lt = 0; this.freeze(); if (Math.abs(this.p[1] - L / 2) <= DEAD.zone) this.fz = [.5, L / 2]; this.ev = 'whistle'; var s = this.stat = this.stat || {}; s.dead = (s.dead || 0) + 1; };
  Sim.prototype.freeze = function () { var g = this.c, P = g >= 0 ? this.pp(g) : this.p, end = P[1] < L / 2; this.fz = [P[0] < .5 ? .25 : .75, end ? .36 : L - .36];   // faceoff dot in that defensive zone, on the puck's side
    this.pg = true; this.fzk = 1; this.uv = (this.lu || this.u.map(function () { return 0; })).slice(); this.c = -1; this.to = -1; this.ot = [null, null]; this.v = [0, 0]; this.vz = 0; this.msg = 'WHISTLE'; this.pause = FREEZE.pause + 1.1; this.ev = this.ev === 'glove' ? 'glove' : 'whistle'; this.wh = (this.wh || 0) + 1; };
  Sim.prototype.lift = function (sp) { var on = this.wild != null ? this.wild : WILD.on; if (sp > 1.3 && Math.random() < .25) this.vz = Math.max(this.vz, Math.min(.4, (sp - 1.3) * .3 * Math.random()));
    if (on && sp > 1.0 && Math.random() < WILD.p) this.vz = Math.max(this.vz, Math.min(WILD.max, (sp - 1.0) * WILD.k * Math.random())); };
  // goalie depth target (rink units, + = out toward the play)
  Sim.prototype.gDepth = function (i) { var t = TR[i].t, W = GD.wPx, mx = GD.out * W, mn = -GD.back * W, F = this.fg(i);
    if (F) { var Q = pos(TR[i], this.u[i]); return cl((F[1] - Q[1]) * face(t), mn, mx); }
    var gl = goalOf(1 - t), along = (this.p[1] - gl) * face(t), wide = Math.abs(this.p[0] - .5);
    if (along < .02 || wide > GD.wide || along > GD.quiet) return 0;   // behind the net / wide / quiet: settle back on the line
    var k = cl((GD.quiet - along) / .6, 0, 1) * (1 - wide / GD.wide), brk = this.c >= 0 && this.team(this.c) !== t && this.clear(this.carryPos(), 1 - t) > .12;
    return mx * GSAFE.outK * k * (brk ? GD.brk : GD.norm) * (this.shotLikely(t) ? GSAFE.shotK : 1); };
  Sim.prototype.shotLikely = function (t) { if (this.c < 0 || this.team(this.c) === t) return false; var P = this.pp(this.c), gy = goalOf(1 - t); return Math.abs(P[1] - gy) < GSAFE.shotRange && Math.abs(P[0] - .5) < .42; };   // opposing carrier in range of OUR net (t defends goalOf(1-t))
  // goalie <-> skater bodies: shove each other for space (skaters can't skate through him)
  Sim.prototype.gBody = function (dt) { for (var t = 0; t < 2; t++) { var g = t * 6, G = this.pp(g); for (var j = 0; j < 12; j++) { if (j === g || TR[j].k === 'G') continue; var Q = this.pp(j), dx = Q[0] - G[0], dy = Q[1] - G[1], d = Math.hypot(dx, dy) || 1e-6; if (d >= R) continue;
      var nx = dx / d, ny = dy / d, ov = R - d; this.o[j][0] += nx * ov * GD.push; this.o[j][1] += ny * ov * GD.push; this.ko[j][0] += nx * ov * GD.shove; this.ko[j][1] += ny * ov * GD.shove; if (this.gd) this.gd[t] = Math.max(-GD.back * GD.wPx, this.gd[t] - ny * face(t) * ov * (1 - GD.push)); } } };
  Sim.prototype.periodEnd = function () { var sc = this.sc, ORD = ['1ST', '2ND', '3RD', '4TH', '5TH'];
    if (this.per >= PER.n && sc[0] !== sc[1]) { this.over = sc[0] > sc[1] ? 0 : 1; this.msg = ''; this.ev = 'final'; return true; }
    var m = this.per < PER.n ? 'END OF ' + ORD[this.per - 1] + (LCHG.on ? ' \u00b7 LINE CHANGE' : '') : 'TIED \u00b7 OVERTIME'; this.per++; this.time = this.per <= PER.n ? PER.len : 0;
    this.pg = true; this.fz = null; this.uv = this.u.map(function () { return 0; }); this.c = -1; this.to = -1; this.ot = [null, null]; this.v = [0, 0]; this.vz = 0; this.z = 0; this.air = false; this.arc = null; this.fire = 0; this.rt = 0;
    if (LCHG.on) { for (var i = 0; i < 12; i++) { this.dn[i] = 0; this.ko[i] = [0, 0]; } this.koff = null; this.line = (this.line || 0) + 1; }   // line change (v0.9.107: OFF by default, ?linechg=1): fresh legs, everyone glides back to his spot
    this.msg = m; this.pause = PER.brk + 1.1; this.srvK = 'open'; this.ev = 'period'; this.wh = (this.wh || 0) + 1; return false; };
  Sim.prototype.goal = function (t) { this.sc[t]++; this.ev = 'goal' + t; if ((!PER.on && this.sc[t] >= WIN) || (!PER.on && this.time <= 0) || (PER.on && this.per > PER.n)) { this.over = t; this.msg = ''; return; } this.pg = true; this.fz = null; this.uv = (this.lu || this.u.map(function () { return 0; })).slice(); this.c = -1; this.to = -1; this.ot = [null, null]; this.ev = 'goal' + t; this.msg = 'GOAL!'; this.pause = GOALP; this.lastGoal = t; this.gIn = t; if (this.fire > 0 && this.rt >= 2) this.rx = [(this.rx ? this.rx[0] : 0) + 1, 'tear', t]; this.fire = 0; this.rt = 0; this.srvK = 'reg'; };
  // ---- v0.9.25 max rip + dispenser serves ----
  Sim.prototype.ripT = function (sp) { var t = !RIP.on ? 0 : sp >= RIP.glass ? 3 : sp >= RIP.net ? 2 : sp >= RIP.fire ? 1 : 0; this.rt = t; this.fire = t ? RIP.t : 0; this.rg = t >= 3 && Math.random() < (RIP.glassP == null ? 1 : RIP.glassP); if (t) { this.rx = [(this.rx ? this.rx[0] : 0) + 1, 'fire', t]; var s = this.stat = this.stat || {}; s.rip = (s.rip || 0) + 1; } };
  Sim.prototype.ripHit = function (k, sp) { if (!RIP.on || !(this.fire > 0) || sp < RIP.minSp || this.pg) return; var s = this.stat = this.stat || {}, n = this.rx ? this.rx[0] : 0;
    if (this.rt >= 3 && this.rg && (k === 'board' || k === 'dome')) { this.rx = [n + 1, 'glass', Math.round(this.p[0] * 1000) / 1000, Math.round(this.p[1] * 1000) / 1000, Math.round(Math.max(this.z, .06) * 1000) / 1000]; this.out(3.4, 'arc', 'GLASS!'); this.ev = 'glass'; s.glass = (s.glass || 0) + 1; }
    else if (this.rt >= 2 && (k === 'post' || k === 'mesh')) { this.rx = [n + 1, 'netoff', this.p[1] > L / 2 ? 1 : 0]; this.out(2.6, 'reg', 'NET OFF!'); this.ev = 'netoff'; s.netoff = (s.netoff || 0) + 1; } };
  Sim.prototype.out = function (pz, k, msg) { this.pg = true; this.fz = null; this.uv = (this.lu || this.u.map(function () { return 0; })).slice(); this.c = -1; this.to = -1; this.ot = [null, null]; this.v = [0, 0]; this.vz = 0; this.z = 0; this.air = false; this.arc = null;
    this.pause = pz; this.srvK = k; this.fire = 0; this.rt = 0; this.gone = 1; this.msg = msg; this.wh = (this.wh || 0) + 1; this.p = [.5, L / 2]; this.rxStop = 1; };
  function airT(vz) { var z = .002, h = 1 / 480, t = 0; while (t < 4) { vz -= 3.5 * h; if (vz > 0) vz *= Math.exp(-h * 1.4); z += vz * h; t += h; if (z <= 0) break; } return t; }
  Sim.prototype.serve = function () { var fo = this.fo || [.5, L / 2], k = this.srvK || 'reg', R0 = Math.random, ctr = Math.abs(fo[0] - .5) < .01 && Math.abs(fo[1] - L / 2) < .01, c = 0, dx = 0, dy = 0;
    this.srvK = 'reg'; if (!ctr) k = 'dot'; this.p = fo.slice(); this.z = .002; this.air = true; this.ev = 'launch'; this.arc = null; this.gone = 0;
    if (k === 'open' || k === 'dot') { var j = k === 'open' ? SRV.open : .08; this.v = [(R0() - .5) * j * 2, (R0() - .5) * j * 2]; this.vz = FO.vz * (k === 'open' ? .97 + R0() * .06 : .92 + R0() * .16); }
    else if (k === 'arc') { var d = SRV.dots[Math.floor(R0() * 4)], vz = SRV.arcVz[0] + (SRV.arcVz[1] - SRV.arcVz[0]) * R0(), T = airT(vz); this.vz = vz; this.v = [(d[0] - fo[0]) / T, (d[1] - fo[1]) / T]; this.arc = { a: fo.slice(), b: d.slice(), T: T, t: 0, v: this.v.slice(), sp: (R0() - .5) * 2 * SRV.spin }; dx = d[0]; dy = d[1]; }
    else { var an = []; for (var i = 0; i < 12; i++) { var q = this.tip(i), dd = Math.hypot(q[0] - fo[0], q[1] - fo[1]); if (dd < SRV.r) { c += 1 - dd / SRV.r; an.push(Math.atan2(q[1] - fo[1], q[0] - fo[0])); } }
      if (c >= SRV.tight) { k = 'blast'; this.v = [(R0() - .5) * .04, (R0() - .5) * .04]; this.vz = FO.vz * SRV.blast * (.96 + R0() * .08); }
      else { k = 'diag'; var a;
        if (an.length < 2) a = (R0() < .5 ? 1 : -1) * (R0() < .5 ? Math.PI / 4 : 3 * Math.PI / 4);   // nobody close: either diagonal
        else { an.sort(function (x, y) { return x - y; }); var bg = -1; for (var m = 0; m < an.length; m++) { var a0 = an[m], a1 = m + 1 < an.length ? an[m + 1] : an[0] + 2 * Math.PI, g = a1 - a0; if (g > bg) { bg = g; a = a0 + g / 2; } } }
        a += (R0() - .5) * .35; var f = Math.min(1, c / SRV.tight), spd = (SRV.side[0] + (SRV.side[1] - SRV.side[0]) * f) * (.85 + R0() * .3);
        this.v = [Math.cos(a) * spd, Math.sin(a) * spd]; this.vz = (SRV.vzReg[0] + (SRV.vzReg[1] - SRV.vzReg[0]) * f) * FO.vz * (.95 + R0() * .1); dx = Math.cos(a); dy = Math.sin(a); } }
    var r3 = function (x) { return Math.round(x * 1000) / 1000; }; this.srv = [(this.srv ? this.srv[0] : 0) + 1, k, r3(c), r3(dx), r3(dy)]; var s = this.stat = this.stat || {}; s['srv_' + k] = (s['srv_' + k] || 0) + 1; };
  Sim.prototype.snap = function () { var me = this; function r(x) { return Math.round(x * 1000) / 1000; } return { t: 's', u: this.u.map(r), o: this.o.map(function (q) { return [r(q[0]), r(q[1])]; }), p: this.p.map(r), c: this.c, sd: r(this.side), a: this.ang.map(r), sw: this.swing && this.swing[1] > 0 ? this.swing[0] : -1, sc: this.sc, tm: Math.ceil(this.time), per: this.per || 1, pon: PER.on ? 1 : 0, ov: this.over, msg: this.msg, pz: r(Math.max(0, this.pause)), z: r(this.z || 0), dn: this.dn.map(function (x) { return x > 0 ? r(x) : 0; }), ln: this.ln.map(function (x) { return x > 0 ? r(x) : 0; }), ot: this.ot.map(function (x) { return x ? 1 : 0; }), g: this.grab.slice(), ev: this.ev, fx: this.fx || [0], pg: this.pg ? 1 : 0, wh: this.wh || 0, gr: this.gr ? this.gr.map(function (g) { return g ? Math.round(g.d * Math.min(1, g.t / GREACH.t * 2.5) * 100) / 100 : 0; }) : [0, 0], mw: Math.round((this.mw || 0) * 100) / 100, iev: this.iev || null, fa: this.fa ? this.fa.map(r) : null, sh: this.c >= 0 && this.sh ? r(this.sh[this.c]) : 0, kdn: this.kdn || null, tk: this.tk || [0, -1], bpg: this.bpg || null, fi: this.fire > 0 ? this.rt : 0, dk: r(this.dk || 0), dke: this.dke || null, dks: this.dks || null, rx: this.rx || null, srv: this.srv || null, gone: this.gone ? 1 : 0, inbox: this.inBox == null ? -1 : this.inBox, dig: this.dig || null, arc: this.arc ? 1 : 0, kd: this.kdT ? this.kdT.map(function (k, j) { return k > 0 && me.dn[j] > 0 ? r(me.dn[j] / k) : 0; }) : null }; };
  function setNet(h, w, mesh, pf) { if (h > 0) { NETS.h = h; BOX.NH = h; } if (w > 0) { NETS.w = w; GW = w / 2; if (root.Bubble) { root.Bubble.GW = GW; root.Bubble.GEO.GW = GW; } } if (mesh != null) NET.mesh = mesh;
    if (pf > 0) { PR = PR0 * .88 * pf; PRnet = PUCKFULL ? PR0 : PR; BOX.slot = 1.25 * PRnet * 2; if (root.Bubble) { root.Bubble.PR = PR; root.Bubble.PRnet = PRnet; root.Bubble.GEO.PR = PR; root.Bubble.GEO.PRnet = PRnet; } } }
  Sim.prototype.gkMom = function (i, want, spd, dt) {
    this.gvu = this.gvu || TR.map(function () { return 0; });
    var v = this.gvu[i] || 0, len = TR[i].len, maxV = (spd || 0) / len, u = this.u[i];
    var tau = Math.max(.02, (GKM.accelMs || 150) / 1000), fric = (GKM.fric || 4) / Math.max(.2, GKM.slide || 1), ov = GKM.overshoot || 0;
    var mode = this.gm && this.gm[TR[i].t] ? this.gm[TR[i].t][0] : 1, onPads = mode === 2 || mode === 3 || mode === 5;
    var du = want - u, aim = want;
    if (maxV > 1e-6 && Math.abs(du) > .002) aim = want + (du > 0 ? 1 : -1) * Math.min(.12, Math.abs(du) * ov + Math.abs(v) * ov * .08);
    var vDes = maxV > 1e-6 ? cl((aim - u) * 8, -maxV, maxV) : 0;
    if (onPads) { v *= Math.exp(-fric * (GKM.padMul || .55) * dt); if (maxV > 0) v += (vDes * .35 - v) * (1 - Math.exp(-dt / (tau * 1.6))); }
    else if (maxV < 1e-6) v *= Math.exp(-fric * dt);
    else v += (vDes - v) * (1 - Math.exp(-dt / tau));
    u += v * dt; if (u < 0) { u = 0; v = 0; } if (u > 1) { u = 1; v = 0; }
    this.gvu[i] = v; return u;
  };

  // v0.9.99 NET BODY: the net is a box standing on two dowels under the front posts. Hits rattle it (snappy damped springs on slide / tilt / yaw / hop);
  //   a hard enough hit (or cumulative wear) knocks it off the pegs. While off the net has no collider and no goal counts until the whistle (serve) or Reset Net.
  //   NETP.stab 0..1: low = tight net that pops off easily with little rattle, high = loose net that rattles a lot and stays on. ?netphys=0 off, ?netstab=0.55.
  var NETP = { on: !(typeof location !== 'undefined' && /[?&]netphys=0/.test(location.search)), stab: (function () { var m = typeof location !== 'undefined' && location.search.match(/[?&]netstab=([\d.]+)/); return m ? Math.max(0, Math.min(1, parseFloat(m[1]))) : .55; })(),
    slope: !(typeof location !== 'undefined' && /[?&]netslope=0/.test(location.search)), w: 36, zeta: .1, pops: 0, hits: 0, evN: 0, main: null, whistle: !(typeof location !== 'undefined' && /[?&]netwhistle=0/.test(location.search)), b: [0, 1].map(function () { return nbNew(); }), peg: .012 };
  function nbNew() { return { dx: 0, dy: 0, dz: 0, pi: 0, ro: 0, yw: 0, vx: 0, vy: 0, vz: 0, vp: 0, vr: 0, vw: 0, off: 0, rp: 0, rr: 0, ry: 0, wear: 0, popT: 0 }; }
  NETP.isMain = function (sim) { return NETP.main === sim || !NETP.main || Date.now() - (NETP.mainAt || 0) > 400; };
  NETP.resetDelay = (function () { var m = typeof location !== 'undefined' && location.search.match(/[?&]netreset=([\d.]+)/); return m ? parseFloat(m[1]) : .6; })();   // s after the whistle before the net hops back on its dowels
  NETP.isOff = function (gs) { return NETP.on && NETP.b[gs] && NETP.b[gs].off; };
  NETP.tol = function () { return .5 + 1.7 * NETP.stab; };
  NETP.rat = function () { return .6 + .8 * NETP.stab; };
  NETP.Jpop = function () { return 2.2 * NETP.tol(); };
  NETP.reset = function (gs) { var a = gs == null ? [0, 1] : [gs]; a.forEach(function (g) { var was = NETP.b[g].off; NETP.b[g] = nbNew(); if (was) { NETP.b[g].vz = .06; NETP.b[g].vp = (Math.random() - .5) * 1.6; } NETP.evN++; }); };
  NETP.pack = function () { function r(x) { return Math.round(x * 10000) / 10000; } return NETP.b.map(function (b) { return [r(b.dx), r(b.dy), r(b.dz), r(b.pi), r(b.ro), r(b.yw), b.off ? 1 : 0]; }); };
  Sim.prototype.netHit = function (gs, kind, vn, nx, ny, z) {
    if (!NETP.on) return; var b = NETP.b[gs]; if (!b || b.off) return; vn = Math.abs(vn); if (!(vn > .05)) return;
    var rat = NETP.rat(), kk = kind === 'post' ? 1 : kind === 'bar' ? 1.1 : kind === 'mesh' ? .8 : .24, zz = Math.min(1.4, Math.max(0, z || 0) / Math.max(.02, NETS.h)), J = vn * kk;
    NETP.hits++; if (kind !== 'in') NETP.last = { gs: gs, kind: kind, J: J, t: this.clk || 0 };
    b.vx += -nx * J * .06 * rat; b.vy += -ny * J * .06 * rat; b.vz += J * (kind === 'in' ? .008 : .022) * rat * (.6 + Math.random() * .8);
    b.vp += -ny * J * (.4 + .9 * zz) * rat; b.vr += -nx * J * (.4 + .9 * zz) * rat; b.vw += (Math.random() - .5) * J * .9 * rat + nx * J * .3 * rat;
    if (kind === 'in') return;
    b.wear += J / (NETP.Jpop() * 1.5);
    if (J >= NETP.Jpop() || b.wear >= 1) this.netPop(gs, J, nx, ny);
  };
  Sim.prototype.netPop = function (gs, J, nx, ny) {
    var b = NETP.b[gs]; if (b.off) return; b.off = 1; NETP.pops++; NETP.evN++; var f = gs ? -1 : 1, ex = Math.min(2, J / NETP.Jpop()), sg = Math.abs(nx) > .2 ? (nx > 0 ? -1 : 1) : (Math.random() < .5 ? -1 : 1);
    b.vz = .22 + .12 * ex + Math.random() * .08; b.vx = sg * (.14 + Math.random() * .2 + .06 * ex); b.vy = f * (.03 + Math.random() * .08);
    b.vp = (Math.random() - .5) * 7; b.vr = sg * (2 + Math.random() * 3); b.vw = (Math.random() - .5) * 4; b.rp = (Math.random() - .5) * .22; b.rr = sg * (.12 + Math.random() * .3); b.ry = (Math.random() - .5) * .8;
    var s0 = this.stat = this.stat || {}; s0.netPop = (s0.netPop || 0) + 1; this.ev = 'netpop'; if (this.inBox === gs) this.inBox = -1;
    // v0.9.100 MAIN GAME: the net coming off its dowels is a WHISTLE (stop play, no goal while it is off); the faceoff serve puts it back on the dowels. The practice room sets NETP.whistle = false.
    if (NETP.whistle && NETP.isMain(this) && !this.pg && !(this.pause > 0) && !(this.over >= 0) && this.dead) { this.fz = null; this.deadNet(); this.msg = 'NET OFF'; this.wst = 'net'; }
  };
  NETP.step = function (sim, dt) {
    var n = Math.max(1, Math.ceil(dt / .004)), h = dt / n, w = NETP.w, z2 = 2 * NETP.zeta * w, w2 = w * w, k, gs, b;
    for (gs = 0; gs < 2; gs++) { b = NETP.b[gs]; var f = gs ? -1 : 1;
      for (k = 0; k < n; k++) {
        if (!b.off) {
          b.vx += (-w2 * b.dx - z2 * b.vx) * h; b.dx += b.vx * h; b.vy += (-w2 * b.dy - z2 * b.vy) * h; b.dy += b.vy * h;
          b.vp += (-w2 * b.pi - z2 * b.vp) * h; b.pi += b.vp * h; b.vr += (-w2 * b.ro - z2 * b.vr) * h; b.ro += b.vr * h; b.vw += (-w2 * b.yw - z2 * b.vw) * h; b.yw += b.vw * h;
          b.vz += (-w2 * b.dz - z2 * b.vz) * h; b.dz += b.vz * h; if (b.dz < 0) { b.dz = 0; if (b.vz < 0) b.vz = -b.vz * .4; }   // hop: the net is lifted a little on the pegs, never into the ice
        } else {
          b.vz -= 3.5 * h; b.dz += b.vz * h; var gnd = false;
          if (b.dz <= 0) { b.dz = 0; if (b.vz < -.06) b.vz = -b.vz * .32; else { b.vz = 0; gnd = true; } }
          b.dx += b.vx * h; b.dy += b.vy * h; b.pi += b.vp * h; b.ro += b.vr * h; b.yw += b.vw * h;
          if (NETP.solidStep) NETP.solidStep(b, gs, h);
          if (gnd && !NETP.solid) { var fr = Math.exp(-4 * h); b.vx *= fr; b.vy *= fr; b.vw *= Math.exp(-3 * h); b.vp += (b.rp - b.pi) * 30 * h; b.vr += (b.rr - b.ro) * 30 * h; b.vp *= Math.exp(-6 * h); b.vr *= Math.exp(-6 * h); b.yw += (b.ry - b.yw) * 1.5 * h; }
          if (b.dy * f < 0) { b.dy = 0; if (b.vy * f < 0) b.vy = 0; }   // the end boards are right behind the net
          if (Math.abs(b.dx) > .22) { b.dx = b.dx > 0 ? .22 : -.22; b.vx *= -.3; }
        }
      }
      if (!b.off) { var E = (b.dx * b.dx + b.dy * b.dy) / (.008 * .008 * NETP.tol() * NETP.tol()) + (b.pi * b.pi + b.ro * b.ro) / (.2 * .2 * NETP.tol() * NETP.tol()); b.wear *= Math.exp(-dt * .45); if (E >= 1 && sim) sim.netPop(gs, NETP.Jpop(), 0, 0); }
    }
  };
  var __bhPreNet = root.Bubble && root.Bubble.Net;   /* v0.9.154: v09150/net.js (loaded before this file) attaches Bubble.Net; this assignment replaced the whole object, so the TV state pusher was null and phones that scanned the QR never received any state (blank rink) */
  root.Bubble = { NETP: NETP, EDGE: EDGE, GKP: GKP, GKM: GKM, setNet: setNet, NET: NET, NETS: NETS, GM: GM, CAP: CAP, GEO: { L: L, GY: GY, GW: GW, R: R, PR: PR, PR0: PR0, PRnet: PRnet }, PR_VIS: (PUCKFULL ? PR0 : PR), PR0: PR0, PRnet: PRnet, PUCKFULL: PUCKFULL, PER: PER, GK: GK, KO: KO, DEKE: DEKE, RIP: RIP, SRV: SRV, BRD: BRD, V20: V20, FACE: FACE, PIVOT: PIVOT, HANDS: HANDS, GRAV: GRAV, MAGN: MAGN, BNC: BNC, SPRING: SPRING, WILD: WILD, GD: GD, BOX: BOX, NET: NET, DIGOUT: DIGOUT, Sim: Sim, TR: TR, L: L, BL: BL, GOALP: GOALP, PR: PR, R: R, GW: GW, GY: GY, pos: pos, proj: proj };
  if (__bhPreNet && !root.Bubble.Net) root.Bubble.Net = __bhPreNet;
  function JUTX() { var F = root.Bubble.F137, k = F && F.linestretch != null ? F.linestretch : null; return k == null ? JUT : JUT / 1.3 * Math.max(.2, k); }   // v0.9.137 live line-stretch dial
  root.Bubble.GR = GR; root.Bubble.TAP = TAP; root.Bubble.HSLOW = HSLOW; root.Bubble.BLK = BLK; root.Bubble.CTRC = CTRC; root.Bubble.CTRW = CTRW; root.Bubble.LG = LG;   // v0.9.102/103 dials (practice sliders)
})(window);
/* BUBBLE HOCKEY v0.9.40 FIGHT MODE (sim side). Patches Bubble.Sim: a skater who takes N body checks inside a window (?fightn=3, FT.win s) drops the gloves with the
   last checker. Whistle, play freezes, side-view fight (view3d_v0940.js), 6 phone buttons (fightpad_v0940.js). Core hockey untouched; ?fight=0 off, ?fightnow=1 starts one right away.
   Inputs: {t:'fight', a:'hi'|'lo'|'grab'|'dh'|'dl'|'esc'}. Simple timing: an attack lands after its wind-up unless the defender is in the matching dodge (hi<->dh, lo<->dl) or leaning back (esc).
   Hits drain balance; first to 0 falls, then a centre face-off. Grab: holder's hits count more and can't be dodged; the grabbed player swings blind (weak) and must Escape to pull away. */
(function (root) {
  'use strict';
  var B = root.Bubble, S = B.Sim.prototype, Q = typeof location !== 'undefined' ? location.search : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=([\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }
  var FT = { on: !/[?&]fight=0/.test(Q), now: /[?&]fightnow=1/.test(Q), n: Math.max(1, qn('fightn', 3)), win: 25, intro: 1.6, end: 2.6, cd: qn('fightcd', 20), chance: qn('fightp', 1/3),   // v0.9.60: ~1/3 as often via chance (one roll per check-window; ?fightp= / ?fightcd=)
    wind: { hi: .30, lo: .26, grab: .32, esc: .22 }, busy: { hi: .55, lo: .5, grab: .6, dh: .5, dl: .5, esc: .55 }, dodge: .45,
    dmg: { hi: .2, lo: .14 }, held: 1.35, blind: .4, escP: .75, aiRate: [.35, .8], aiDodge: .5, fcd: qn('fcd', .5), fhp: Math.max(.1, qn('fhp', 2)) };
  B.FT = FT;
  var oReset = S.reset, oStep = S.step, oInput = S.input0, oChecks = S.checks, oSnap = S.snap;
  S.reset = function () { oReset.call(this); this.ft = null; this.ftLog = TR().map(function () { return []; }); this.ftNow = FT.now; this.ftEnd = -99; this.ftN = 0; };
  function TR() { return B.TR; }
  S.checks = function (dt) { var f0 = this.fx ? this.fx[0] : 0; oChecks.call(this, dt); var f = this.fx;
    if (!FT.on || !f || f[0] === f0 || 'CBK'.indexOf(f[1]) < 0 || !this.hit) return; var j = this.hit.j, i = f[2], now = this.clk || 0; if (TR()[j].k === 'G' || this.team(i) === this.team(j)) return;
    var L = this.ftLog[j] = (this.ftLog[j] || []).filter(function (t) { return now - t < FT.win; }); L.push(now);
    if (L.length >= FT.n && !this.ft && !this.ftQ && now - this.ftEnd > FT.cd) {
      // v0.9.60: one roll per check-window (reset log either way) so FT.chance ≈ true rate cut
      if (Math.random() < (FT.chance == null ? 1 : FT.chance)) this.ftQ = [i, j];
      this.ftLog[j] = []; } };
  S.fightStart = function (a, b) { var s = this.stat = this.stat || {}; s.fights = (s.fights || 0) + 1; this.ftN++;
    this.ft = { a: a, b: b, ph: 'intro', t: 0, hp: [1, 1], k: ['', ''], kt: [0, 0], n: [0, 0], side: [0, 0], done: [1, 1], gr: -1, w: -1, ai: [0, 0], res: '', rn: 0, id: this.ftN };
    this.c = -1; this.v = [0, 0]; this.vz = 0; this.z = 0; this.air = false; this.arc = null; this.to = -1; this.ot = [null, null]; this.fire = 0; this.rt = 0;
    for (var h = 0; h < 10; h++) { this.grab[h] = -1; this.fing[h] = null; } this.msg = 'FIGHT!'; this.ev = 'fight'; this.wh = (this.wh || 0) + 1; this.dn[a] = this.dn[b] = 0; };
  S.fighter = function (team) { var F = this.ft; if (!F) return -1; return this.team(F.a) === team ? 0 : this.team(F.b) === team ? 1 : -1; };
  S.fightAct = function (s, a) { var F = this.ft; if (!F || F.ph !== 'fight' || F.w >= 0) return; if (F.t - F.kt[s] < (FT.busy[F.k[s]] || 0) * (1 + FT.fcd)) return;   // v0.9.41: move + cooldown (fcd x move length), CPU too
    if (a === 'grab' && F.gr >= 0) a = 'hi';   // already tangled up: grab = another shot
    F.k[s] = a; F.kt[s] = F.t; F.n[s]++; F.done[s] = 0; if (a === 'hi' || a === 'lo') F.side[s] = 1 - F.side[s]; };
  S.fightStep = function (dt) { var F = this.ft, me = this; F.t += dt; this.clk = (this.clk || 0) + dt;
    if (F.ph === 'intro') { if (F.t >= FT.intro) { F.ph = 'fight'; F.t = 0; F.kt = [-9, -9]; this.msg = ''; } return; }
    if (F.ph === 'end') { if (F.t >= FT.end) this.fightOver(); return; }
    for (var s = 0; s < 2; s++) { var who = s ? F.b : F.a, t = this.team(who);
      if (this.ai[t] && !this.held(t)) { F.ai[s] -= dt; if (F.ai[s] <= 0) { F.ai[s] = FT.aiRate[0] + Math.random() * (FT.aiRate[1] - FT.aiRate[0]); var o = 1 - s, ok = F.k[o], inc = !F.done[o] && (ok === 'hi' || ok === 'lo' || ok === 'grab'), r = Math.random(), a;
          if (F.gr === (o ? F.b : F.a)) a = r < .6 ? 'esc' : r < .8 ? 'hi' : 'lo';
          else if (inc && r < FT.aiDodge * this.diff) a = ok === 'hi' ? 'dh' : ok === 'lo' ? 'dl' : 'esc';
          else a = r < .42 ? 'hi' : r < .82 ? 'lo' : 'grab';
          this.fightAct(s, a); } } }
    for (s = 0; s < 2; s++) { var k = F.k[s]; if (F.done[s] || !FT.wind[k] || F.t - F.kt[s] < FT.wind[k]) continue; F.done[s] = 1;
      var o2 = 1 - s, me2 = s ? F.b : F.a, op = s ? F.a : F.b, dk = F.k[o2], dAct = F.t - F.kt[o2] < FT.dodge, iHold = F.gr === me2, iHeld = F.gr === op;
      if (k === 'esc') { if (iHeld) { if (Math.random() < FT.escP) { F.gr = -1; this.fightRes('pull', s); } else this.fightRes('stuck', s); } continue; }
      var dodged = !iHold && dAct && ((k === 'hi' && dk === 'dh') || (k === 'lo' && dk === 'dl') || (dk === 'esc' && F.gr < 0) || (k === 'grab' && (dk === 'dh' || dk === 'dl')));
      if (dodged) { this.fightRes('miss', s); continue; }
      if (k === 'grab') { F.gr = me2; this.fightRes('grab', s); continue; }
      var d = FT.dmg[k] / FT.fhp * (iHold ? FT.held : 1) * (iHeld ? FT.blind : 1) * (.85 + Math.random() * .3); F.hp[o2] = Math.max(0, F.hp[o2] - d); this.fightRes(k === 'hi' ? 'hitH' : 'hitL', s);
      if (F.hp[o2] <= 0) { F.w = s; F.ph = 'end'; F.t = 0; F.gr = -1; this.dn[op] = FT.end + .2; this.koff = this.koff || TR().map(function () { return 0; }); this.msg = 'DOWN!'; this.ev = 'fightko'; } } };
  S.fightRes = function (r, s) { var F = this.ft; F.res = r; F.rs = s; F.rn++; this.ev = 'f_' + r; };
  S.fightOver = function () { var F = this.ft; this.ft = null; this.ftEnd = this.clk || 0; this.dn[F.a] = this.dn[F.b] = 0; this.c = -1; this.freeze(); this.fz = [.5, B.L / 2]; this.msg = 'FACE OFF'; this.pause = 2.6; };
  S.step = function (dt) { if (this.ft) { this.ev = ''; this.fightStep(dt); return; }
    oStep.call(this, dt);
    if (!FT.on || this.over >= 0) return;
    if (this.ftNow && (this.clk || 0) > 1.2) { this.ftNow = false; var ca = -1, cb = -1; for (var i = 0; i < 12; i++) { if (B.TR[i].k === 'C') { if (i < 6) ca = i; else cb = i; } } this.ftQ = [ca >= 0 ? ca : 3, cb >= 0 ? cb : 9]; }
    if (this.ftQ && !(this.pause > 0) && !this.pg) { var q = this.ftQ; this.ftQ = null; this.fightStart(q[0], q[1]); } };
  S.input0 = function (team, m, hand, allow) { if (this.ft) { if (m.t === 'fight') { var s = this.fighter(team); if (s >= 0) this.fightAct(s, m.a); } else if (m.t === 'rel') { if (hand == null) hand = team; this.grab[hand] = -1; this.fing[hand] = null; } return; }
    if (m.t === 'fight') return; oInput.call(this, team, m, hand, allow); };
  S.gmStep = function (dt) { var GM = B.GM, E = B.GEO; if (!GM.on) return; this.gm = this.gm || [[0, .5, 0], [0, .5, 0]]; this.gmH = this.gmH || [0, 0]; this.gmN = this.gmN || 0;
    for (var t = 0; t < 2; t++) { var g = t * 6, G = this.pp(g), gy = t ? E.GY : E.L - E.GY, dir = gy > E.L / 2 ? 1 : -1, cur = this.gm[t], m = 0, tx = G[0], grN = null;
      if ((this.gmH[t] -= dt) > 0 && cur[0] >= 2) continue;
      var own = (this.p[1] - E.L / 2) * dir > 0, vy = this.v[1] * dir, sp = Math.hypot(this.v[0], this.v[1]);
      if (this.pause > 0 || this.pg) m = 1 * own;
      else if (this.c === g) m = 1;
      else if (!own) m = 0;
      else { m = 1; var dG = Math.hypot(this.p[0] - G[0], this.p[1] - G[1]);
        var F = G; try { if (this.gkFeetPos) F = this.gkFeetPos(g) || G; } catch (eF) {} var dF = Math.hypot(this.p[0] - F[0], this.p[1] - F[1]);
        var smR = Math.max(GM.smR || 0, (B.GKP && B.GKP.on) ? Math.max(.10, (B.GKP.feetR || 0) * (B.GKP.pullK || 2.2)) : 0);
        if (this.c < 0 && dF < smR && sp < GM.smV && this.z < .025) { m = 5; tx = this.p[0]; }
        else if (this.c < 0 && sp > GM.shotV && vy > GM.shotV * .3) { var tt = (gy - this.p[1]) * dir / vy;
          if (tt > 0 && tt < GM.tMax) { var px = this.p[0] + this.v[0] * tt, off = px - G[0], ao = Math.abs(off), hz = this.z + (this.vz || 0) * tt;
            if (ao < E.GW * GM.wide) { tx = px; var R0 = E.R, hiZ = Math.max(.035, ((B.NETS && B.NETS.h) || .112) * .55);   // top half of the net
              var hzG = hz - 1.75 * tt * tt, bZ = (GM.blockH || 0) * (((B.NETS && B.NETS.h) || .112));   // arrival height with gravity
              if (bZ > 0 && ao < R0 * GM.pad && hzG <= bZ) m = 8;   // v0.9.99 BLOCK: low puck in front -> stays upright, pads drop straight down in its path (no lunge)
              else if (hz > hiZ) m = 7;   // v0.9.98 high catch: tippy-toe, hands at chest
              else m = ao < R0 * GM.low ? 3 : ao < R0 * GM.pad ? 2 : 4;
              if (m >= 2 && m !== 7) { var ext = m === 4 ? GM.extLaunch : m === 2 ? GM.extPad : GM.extLow; grN = { d: off > 0 ? 1 : -1, t: GM.T, T: GM.T, ext: ext }; } } } } }
      if (m < 2 && this.gr && this.gr[t] && !this.gr[t].ext) { m = 2; tx = G[0] + this.gr[t].d * .05; }   // player-driven reach swipe shows as a pad drop
      if (m !== cur[0] || ((m >= 2 || m === 7) && Math.abs(tx - cur[1]) > .02)) {
        // v0.9.99 pose reaction: he starts the save POSE only poseDelay s after the shot is first read (positioning / tracking above is untouched). Changes between save poses are immediate.
        var pd = m === 5 ? (B.GK.dropDelay != null ? B.GK.dropDelay : .05) : (B.GK.poseDelay || 0), intoSave = (m >= 2 || m === 7) && (cur[0] < 2 || (m === 5 && cur[0] !== 5));   // block / reach poses wait poseDelay; the capture drop (5) only waits the short dropDelay once the puck is slow this.gmP = this.gmP || [null, null];
        if (pd > 0 && intoSave) { var Pp = this.gmP[t] || (this.gmP[t] = { t: 0 }); Pp.t += dt; if (Pp.t < pd) continue; this.gmP[t] = null; } else this.gmP[t] = null;
        if (grN) { this.gr = this.gr || [null, null]; this.gr[t] = grN; }
        this.gm[t] = [m, Math.round(tx * 1000) / 1000, ++this.gmN]; this.gmH[t] = (m >= 2 || m === 7) ? GM.hold : GM.holdN; }
      else if (this.gmP && this.gmP[t]) this.gmP[t] = null; } };
  var oStep51 = S.step; S.step = function (dt) { oStep51.call(this, dt); try { this.gmStep(dt); } catch (e) { if (!S._gmErr) { S._gmErr = 1; if (typeof console !== "undefined") console.error("gmStep", e); } } };
  S.snap = function () { var o = oSnap.call(this), F = this.ft; o.gm = this.gm ? [this.gm[0].slice(), this.gm[1].slice()] : null; o.hc = this.hc || null; if (F) { var r = function (x) { return Math.round(x * 100) / 100; };
      o.ft = { a: F.a, b: F.b, ph: F.ph, t: r(F.t), hp: F.hp.map(r), k: F.k.slice(), n: F.n.slice(), sd: F.side.slice(), gr: F.gr, w: F.w, res: F.res, rs: F.rs, rn: F.rn, id: F.id, cd: [0, 1].map(function (q) { return r(Math.max(0, (FT.busy[F.k[q]] || 0) * (1 + FT.fcd) - (F.t - F.kt[q]))); }) }; } return o; };
})(window);

/* v0.9.41 add-ons. slowS: set by the TV during the after-goal settle; players drift to their spots so they arrive as the pause ends (cleared when the pause hands over to the face-off).
   cpuChk: watch mode (AI vs AI) - every CHKW.min..max s a CPU skater near the opposing puck carrier lunges (snag) at him, so body checks and fights happen without phones. */
(function (root) { var B = root.Bubble, S = B.Sim.prototype, oStep = S.step, CHKW = { min: 2, max: 5, r: .3, sp: 1.1 }; B.CHKW = CHKW;
  S.step = function (dt) { var wi = this.cwI; if (this.cpuChk && wi != null && this.sn[wi] > 0 && this.c >= 0 && this.team(this.c) !== this.team(wi) && !this.pg) { var a0 = this.pp(wi), b0 = this.pp(this.c), dx = b0[0] - a0[0], dy = b0[1] - a0[1], dd = Math.hypot(dx, dy) || 1e-6; if (dd < B.R * 2.592) { this.vh = this.vh || []; this.vh[wi] = [dx / dd * CHKW.sp, dy / dd * CHKW.sp]; } }   // v0.9.81: +8% lunge reach (was 2.4) so watch-mode checks still connect
    oStep.call(this, dt); if (this.slowS && (!this.pg || !(this.pause > 1.1))) this.slowS = false;
    if (!this.cpuChk || this.ft || this.pause > 0 || this.pg || this.over >= 0) return; this.cwT = (this.cwT == null ? CHKW.min : this.cwT) - dt; if (this.cwT > 0 || this.c < 0) return;
    this.cwT = CHKW.min + Math.random() * (CHKW.max - CHKW.min); var cp = this.pp(this.c), t = this.team(this.c), best = -1, bd = CHKW.r;
    for (var j = (1 - t) * 6; j < (1 - t) * 6 + 6; j++) { if (B.TR[j].k === 'G' || this.dn[j] > 0 || !this.ai[1 - t]) continue; var q = this.pp(j), d = Math.hypot(q[0] - cp[0], q[1] - cp[1]), rq = B.pos(B.TR[j], B.proj(B.TR[j], cp[0], cp[1])); if (d < bd && Math.hypot(rq[0] - cp[0], rq[1] - cp[1]) < B.R * 1.8) { bd = d; best = j; } }   // his track must actually reach the carrier
    if (best < 0) this.cwT = .4; else { this.cwI = best; this.sn[best] = .6; this.ln[best] = .4; } };
})(window);

/* v0.9.53 (sim): fight combos + hold-to-defend, goalie butterfly / pad rebounds / smother whistle / post lock. Data-driven tables, all on Bubble.CB / Bubble.GKX.
   CB.mv: one entry per move: wind (s to impact), busy (s before the next chained tap is accepted), dmg (x base), lead ('lead' = thrown with the lead hand, 'rear'),
   foot ('swap' = the landing changes stance: lead hand flips), twist (chance the landing twists into a scramble), poses {anticipation, hit, recovery} = pose names the view
   blends in when they exist (Justin's 1-3 keyframes). seq = chain order. Tap within CB.chain s of the last tap = next step; within CB.beat = resume from the step before; later = restart. */
(function (root) {
  'use strict';
  var B = root.Bubble, S = B.Sim.prototype, FT = B.FT, TR = function () { return B.TR; };
  var CB = B.CB = { on: !/[?&]combo=0/.test(location.search), chain: .42, beat: 1.1, seq: ['jab', 'jab', 'swing'], grace: 2, graze: .25,
    mv: { jab: { wind: .16, busy: .22, dmg: .55, lead: 'lead', foot: '', twist: 0, poses: { anticipation: 'F_jab_ant', hit: 'F_jab_hit', recovery: 'F_jab_rec' } },
          swing: { wind: .3, busy: .42, dmg: 1.35, lead: 'rear', foot: 'swap', twist: .3, poses: { anticipation: 'F_swing_ant', hit: 'F_swing_hit', recovery: 'F_swing_rec' } } } };
  var oAct = S.fightAct, oFStep = S.fightStep, oIn = S.input0, oSnap = S.snap, oStart = S.fightStart;
  S.fightStart = function (a, b) { oStart.call(this, a, b); var F = this.ft; F.cs = [-1, -1]; F.la = [-9, -9]; F.mv = ['', '']; F.wd = [0, 0]; F.st = [0, 1]; F.hd = [-1, -1]; F.hc = [0, 0]; F.scr = 0; F.scd = 0; F.byN = 0; };
  S.fightAct = function (s, a, hold) { var F = this.ft; if (!F) return; if (F.hd && (a === 'dh' || a === 'dl' || a === 'esc')) F.hd[s] = hold ? F.t : -1;
    if (!CB.on || !F.cs || (a !== 'hi' && a !== 'lo') || F.gr >= 0) return oAct.call(this, s, a);
    if (F.ph !== 'fight' || F.w >= 0) return; var cur = CB.mv[F.mv[s]], gap = F.t - F.la[s]; if (cur && gap < cur.busy) { F.qa = F.qa || ['', '']; F.qa[s] = a; return; }   // still throwing: buffer one tap
    if (cur) gap -= cur.busy;   // chain / beat windows count from the end of the last move
    var oc = F.mv[s] ? (FT.busy[F.k[s]] || 0) : 0; if (!cur && F.t - F.kt[s] < oc * (1 + FT.fcd)) return;   // after a non-combo move: old cooldown
    var n = CB.seq.length, st = gap < CB.chain ? (F.cs[s] + 1) % n : gap < CB.beat ? Math.max(0, F.cs[s]) : 0; if (st < 0) st = 0;
    if (gap >= CB.chain) F.hc[s] = 0;   // chain broken: the defender's grace counter restarts
    var nm = CB.seq[st], M = CB.mv[nm]; F.cs[s] = st; F.la[s] = F.t; F.mv[s] = nm; F.wd[s] = M.wind;
    F.k[s] = a; F.kt[s] = F.t - ((FT.wind[a] || .3) - M.wind); F.n[s]++; F.done[s] = 0; F.side[s] = M.lead === 'lead' ? F.st[s] : 1 - F.st[s]; };
  S.fightStep = function (dt) { var F = this.ft; if (!F || !F.cs) return oFStep.call(this, dt); if (F.qa) for (var q = 0; q < 2; q++) { var cq = CB.mv[F.mv[q]]; if (F.qa[q] && cq && F.t - F.la[q] >= cq.busy) { var qa = F.qa[q]; F.qa[q] = ''; this.fightAct(q, qa); } } var hp0 = F.hp.slice(), rn0 = F.rn;
    oFStep.call(this, dt); F = this.ft; if (!F || F.rn === rn0 || (F.res !== 'hitH' && F.res !== 'hitL')) return;
    var s = F.rs, o = 1 - s, M = CB.mv[F.mv[s]]; if (!M) return; F.hc[s]++; var d = hp0[o] - F.hp[o], gz = F.hd[o] >= 0 && F.hc[s] > CB.grace;
    var nd = d * M.dmg * (gz ? CB.graze : 1); F.hp[o] = Math.max(0, hp0[o] - nd); if (gz) this.fightRes('graze', s);
    if (F.hp[o] > 0 && F.ph === 'end' && F.w === s) { F.ph = 'fight'; F.w = -1; this.msg = ''; this.dn[o ? F.b : F.a] = 0; }
    if (F.hp[o] <= 0 && F.ph !== 'end') { var op = o ? F.b : F.a; F.w = s; F.ph = 'end'; F.t = 0; F.gr = -1; this.dn[op] = FT.end + .2; this.koff = this.koff || TR().map(function () { return 0; }); this.msg = 'DOWN!'; this.ev = 'fightko'; return; }
    if (M.foot === 'swap') F.st[s] = 1 - F.st[s];
    if (M.twist && Math.random() < M.twist) { F.scr++; F.scd = Math.random() < .5 ? 1 : -1; F.byN++; this.ev = 'f_scr'; } };
  S.input0 = function (team, m, hand, allow) { if (this.ft && m.t === 'fight') { var s = this.fighter(team); if (s < 0) return; if (m.a === 'up') { if (this.ft.hd) this.ft.hd[s] = -1; return; } this.fightAct(s, m.a, m.h); return; } return oIn.call(this, team, m, hand, allow); };

  // ---- goalie ----
  // long (dist > lng) shots along the ice (z < gz) -> straight butterfly (mode 3) on the puck-net line; saves off the pads in mode 2/3 rebound flat (no lift) at rb x speed,
  // spread sideways. Goalie covering with an attacker within smR: whistle after smT s; a stick on the covered puck pops it loose (no clean steal) at poke chance x FREEZE.
  // Body check on a covering goalie: no effect, st.gst = [serial, goalie] stumble hook. Puck wide (angle > postA rad) or behind the goal line, within postR: mode 6 post lock.
  var E = B.GEO, GKX = B.GKX = { on: !/[?&]gkx=0/.test(location.search), lng: .5, gz: .012, rb: .7, spread: .5, smR: .09, smT: 3, postA: 1.05, postR: .6 };
  var oGm = S.gmStep, oStepG = S.step, oChk = S.checks, gs = 0;
  S.gmStep = function (dt) { oGm.call(this, dt); if (!GKX.on || !this.gm) return;
    for (var t = 0; t < 2; t++) { var g = t * 6, G = this.pp(g), gy = t ? E.GY : E.L - E.GY, dir = gy > E.L / 2 ? 1 : -1, cur = this.gm[t], m = cur[0], tx = cur[1];
      var Pk = this.c >= 0 ? this.carryPos() : this.p, ex = Pk[0] - .5, ey = (gy - Pk[1]) * dir, dG = Math.hypot(ex, ey);
      if (this.c === g && this.gsm && this.gsm[t] > 0) { m = 5; tx = G[0]; }
      else if (m >= 2 && m <= 4 && this.c < 0 && this.z < GKX.gz && dG > GKX.lng) m = 8;
      else if (m === 1 && this.c !== g && dG < GKX.postR && (ey < .01 || Math.atan2(Math.abs(ex), ey) > GKX.postA)) { m = 6; tx = .5 + (ex > 0 ? 1 : -1) * E.GW; }
      if (m !== cur[0]) this.gm[t] = [m, Math.round(tx * 1000) / 1000, ++this.gmN]; } };
  S.step = function (dt) { var c0 = this.c, gm0 = this.gm ? [this.gm[0][0], this.gm[1][0]] : [1, 1]; oStepG.call(this, dt); if (!GKX.on || this.ft) return;
    if (this.ev === 'save' && this.c < 0 && (gm0[c0 >= 0 ? 0 : 0] >= 0)) { var tg = this.p[1] < E.L / 2 ? 1 : 0, gmode = gm0[tg]; if (gmode === 2 || gmode === 3 || gmode === 8) { this.z = 0; this.vz = 0; this.air = false; var sp = Math.hypot(this.v[0], this.v[1]) * GKX.rb; var a = Math.atan2(this.v[1], this.v[0]) + (Math.random() - .5) * GKX.spread; this.v = [Math.cos(a) * sp, Math.sin(a) * sp]; this.ev = 'padsave'; } }
    if (this.ev === 'steal' && c0 >= 0 && TR()[c0].k === 'G' && this.c >= 0) { var q = this.pp(this.c); this.c = -1; this.cool = c0; this.coolT = .3; this.v = [(this.p[0] - q[0]) * 8, (this.p[1] - q[1]) * 8]; this.ev = 'poke'; }   // poke pops it loose, never a clean steal off the goalie
    if ((this.ev === 'shot' || this.ev === 'onetimer') && c0 >= 0) { this.sht = [((this.sht || [0])[0] + 1) % 1000, c0, this.ev]; var ss = this.stat = this.stat || {}; ss.shot = (ss.shot || 0) + 1; if (this.ev === 'onetimer') ss.onetimer = (ss.onetimer || 0) + 1; }   // v0.9.53 shot hook + v0.9.80 stat.shot
    this.gsm = this.gsm || [0, 0];
    for (var t = 0; t < 2; t++) { var g = t * 6; if (this.c !== g || this.pause > 0 || this.pg) { this.gsm[t] = 0; continue; } var G = this.pp(g), near = 0; for (var j = (1 - t) * 6; j < (1 - t) * 6 + 6; j++) { var P = this.pp(j); if (Math.hypot(P[0] - G[0], P[1] - G[1]) < GKX.smR) near = 1; }
      if (near || this.gsm[t] > 0) this.gsm[t] += dt; if (this.gsm[t] >= GKX.smT) { this.gsm[t] = 0; this.freeze(); } } };
  S.checks = function (dt) { var f0 = this.fx ? this.fx[0] : 0; oChk.call(this, dt); var f = this.fx; if (!f || f[0] === f0 || 'CBK'.indexOf(f[1]) < 0 || !this.hit) return; var j = this.hit.j;
    if (TR()[j].k === 'G' && this.c === j) { this.gst = [++gs % 1000, j]; this.ev = 'gk_stumble'; } };
  S.snap = function () { var o = oSnap.call(this), F = this.ft; if (this.gst) o.gst = this.gst; o.pv = [Math.round(this.v[0] * 1000) / 1000, Math.round(this.v[1] * 1000) / 1000]; o.to = this.to; if (this.sht) o.sht = this.sht; if (this.gsm) o.gsm = this.gsm.map(function (x) { return Math.round(x * 10) / 10; });
    if (F && F.cs && o.ft) { o.ft.cs = F.cs.slice(); o.ft.mv = F.mv.slice(); o.ft.st = F.st.slice(); o.ft.scr = F.scr; o.ft.scd = F.scd; o.ft.hd = [F.hd[0] >= 0 ? 1 : 0, F.hd[1] >= 0 ? 1 : 0]; o.ft.wd = F.wd.slice(); o.ft.la = F.la.map(function (x) { return Math.round(x * 100) / 100; }); } return o; };
  // ---- v0.9.54 content mode (ZTP.sessionMode): kid mode = no fights. Goalie untouched. ----
  (function () { var S = root.Bubble.Sim.prototype, oS = S.fightStart, oN = S.snap;
    S.zmode = function () { return this.zm || (root.ZTP ? root.ZTP.mode() : 'family'); };
    S.setMode = function (m) { var was = this.zmode(); this.zm = m; if (was === m) return; if (m === 'kid') { this.ftQ = null; if (this.ft) this.fightOver(); }
      if (root.ZTP && (was === 'kid') !== (m === 'kid')) root.ZTP.note(m === 'kid' ? 'Kid mode: fights are off' : 'Fights are back on'); };
    S.fightStart = function (a, b) { if (this.zmode() === 'kid') { this.ftQ = null; return; } return oS.call(this, a, b); };
    S.snap = function () { var o = oN.call(this); o.zm = this.zmode(); return o; }; })();
  // ---- v0.9.55 first-bounce damping: after a release (shot/pass/poke: carrier -> free puck), the first planar bounce off anything keeps only 60% of its
  // outgoing normal speed (40% less restitution); off a goalie (body, pads or stick) 40% (60% less). Later bounces unchanged. Tunable: Bubble.FB.
  (function () { var B = root.Bubble, S = B.Sim.prototype, oStep = S.step, TRf = function () { return B.TR; };
    var FB = B.FB = { any: .4, gk: .6, cos: .8, dv: .25, gkR: .075, minV: .12 };
    S.step = function (dt) { var c0 = this.c, v0 = this.v ? [this.v[0], this.v[1]] : null, r = oStep.apply(this, arguments);
      if (c0 >= 0 && this.c < 0) { this.fb1 = 1; return r; } if (this.c >= 0 || !this.fb1 || !v0 || this.pause > 0) { if (this.c >= 0) this.fb1 = 0; return r; }
      var v = this.v, s0 = Math.hypot(v0[0], v0[1]), s1 = Math.hypot(v[0], v[1]); if (s0 < FB.minV) return r;
      var dx = v[0] - v0[0], dy = v[1] - v0[1], dm = Math.hypot(dx, dy), cs = s1 > 1e-6 ? (v[0] * v0[0] + v[1] * v0[1]) / (s0 * s1) : -1;
      if (dm < FB.dv * s0 || cs > FB.cos) return r;   // friction / gentle curve, not a bounce
      var nx = dx / dm, ny = dy / dm, vn = v[0] * nx + v[1] * ny, gk = false, T = TRf();
      for (var j = 0; j < T.length && !gk; j++) { if (T[j].k !== 'G') continue; var q = this.pp(j), tp = this.tip ? this.tip(j) : q;
        if (Math.hypot(q[0] - this.p[0], q[1] - this.p[1]) < FB.gkR || Math.hypot(tp[0] - this.p[0], tp[1] - this.p[1]) < FB.gkR * .6) gk = true; }
      if (vn > 0) { var k = gk ? FB.gk : FB.any; v[0] -= nx * vn * k; v[1] -= ny * vn * k; }
      this.fb1 = 0; this.fbLast = gk ? 'gk' : 'any'; this.fbN = (this.fbN || 0) + 1; return r; }; })();
  // v0.9.80: no reach / catch during BodyCheckFront blend frames (5-16, 11 frames @ 24 fps)
  (function () {
    var B = root.Bubble, S = B.Sim.prototype, oStep = S.step, TRf = function () { return B.TR; };
    var IMPACT = 4 / 24, END = 15 / 24;
    S.noCatch = function (i) {
      var T = TRf();
      return !!(this.chkB && this.chkB[i] && T[i] && T[i].k !== 'G');
    };
    S.step = function (dt) {
      this.chkT = this.chkT || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      this.chkB = this.chkB || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      var f0 = this.fx && this.fx[0], i;
      for (i = 0; i < 12; i++) {
        if (this.chkT[i] > 0) {
          this.chkT[i] += dt;
          this.chkB[i] = (this.chkT[i] >= IMPACT && this.chkT[i] < END) ? 1 : 0;
          if (this.chkT[i] >= END + 1 / 24) { this.chkT[i] = 0; this.chkB[i] = 0; }
        } else this.chkB[i] = 0;
      }
      var r = oStep.apply(this, arguments);
      if (this.fx && this.fx[0] !== f0 && this.fx[1] && 'CBK'.indexOf(this.fx[1]) >= 0 && this.fx[2] >= 0) this.chkT[this.fx[2]] = 1e-4;
      return r;
    };
    var oSnap = S.snap;
    S.snap = function () {
      var o = oSnap.call(this);
      if (this.chkB) o.chkB = this.chkB.map(function (x) { return x ? 1 : 0; });
      return o;
    };
  })();
})(window);

/* v0.9.81: disc ice support, board-hit / glass-break triggers, celebration team, flatten-on-catch. */
(function () {
  var root = window, B = root.Bubble; if (!B || !B.Sim) return;
  var S = B.Sim.prototype, L = B.L || 2, TR = function () { return B.TR; };
  var PR0 = B.PR0 || .0176, HH = .006;
  var qoff = function (n) { return new RegExp('[?&]' + n + '=0(?:&|$)').test(location.search || ''); };
  var BH_ON = !qoff('boardhit') && !qoff('bh');
  var GB_ON = !qoff('glassbreak');
  var BH_END = 16 / 24, BH_SLAM = 5 / 24, GB_P = .04;

  function support(n) {
    var nz = n ? n[2] : 1, a = Math.max(0, Math.min(1, Math.abs(nz)));
    return HH * a + PR0 * Math.sqrt(Math.max(0, 1 - a * a));
  }
  function nrm(n) {
    var m = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0] / m, n[1] / m, n[2] / m];
  }
  function outN(p) {
    var left = p[0], right = 1 - p[0], bot = p[1] - .05, top = L - .05 - p[1], m = Math.min(left, right, bot, top);
    if (m === left) return [-1, 0];
    if (m === right) return [1, 0];
    if (m === bot) return [0, -1];
    return [0, 1];
  }
  function nearBoard(p, m) {
    m = m == null ? .05 : m;
    return p[0] < m || p[0] > 1 - m || p[1] < .05 + m || p[1] > L - .05 - m;
  }
  function hitDir(ang, nx, ny) {
    // incoming hit FROM the attacker: vector from victim to checker = (-nx, -ny) when nx is checker→victim
    var fx = Math.cos(ang || 0), fy = Math.sin(ang || 0);
    var ix = -nx, iy = -ny, im = Math.hypot(ix, iy) || 1;
    ix /= im; iy /= im;
    var dot = fx * ix + fy * iy, cr = fx * iy - fy * ix;
    var a = Math.atan2(cr, dot);
    if (Math.abs(a) < Math.PI / 4) return 'Front';
    if (Math.abs(a) > 3 * Math.PI / 4) return 'Back';
    return a > 0 ? 'Left' : 'Right';
  }

  var oStep = S.step;
  S.step = function (dt) {
    this.pn = this.pn || [0, 0, 1];
    this.pw = this.pw || [0, 0, 0];
    this.bh = this.bh || [];
    this.bhOut = this.bhOut || [];
    var c0 = this.c, ev0 = this.ev, f0 = this.fx && this.fx[0];
    var r = oStep.apply(this, arguments);

    // disc: possession flatten 2–6 frames; loose puck never sinks through the ice
    var n = this.pn, w = this.pw, z = this.z || 0;
    if (this.c >= 0) {
      if (c0 < 0 || !this._flatT) this._flatT = (2 + Math.random() * 4) / 24;
      this._flatA = (this._flatA || 0) + dt;
      var u = Math.min(1, this._flatA / Math.max(.001, this._flatT));
      u = u * u * (3 - 2 * u);
      n[0] += (0 - n[0]) * u; n[1] += (0 - n[1]) * u; n[2] += (1 - n[2]) * u;
      this.pn = nrm(n);
      w[0] *= 1 - u; w[1] *= 1 - u; w[2] *= 1 - u;
      this.z = 0; this.vz = 0;
    } else {
      this._flatA = 0; this._flatT = 0;
      var vx = this.v[0] || 0, vy = this.v[1] || 0, vz = this.vz || 0;
      // tumble integration: impacts kick angular velocity; contact rolls on the rim
      if (this.ev && this.ev !== ev0 && /post|bar|board|mesh|land|bump|padsave|dome/.test(this.ev)) {
        w[0] += (Math.random() - .5) * 12;
        w[1] += (Math.random() - .5) * 8;
        w[2] += (Math.random() - .5) * 12;
      }
      var spd = Math.hypot(vx, vy);
      var nz0 = n[2];
      var onEdge = Math.abs(nz0) < .55 && spd > .3;
      if ((this.z || 0) <= support(n) - HH + 1e-4 && onEdge) {
        // roll: ω ≈ (v × up) / R, keep face normal mostly horizontal
        w[0] += (-vy / PR0 - w[0]) * Math.min(1, dt * 8);
        w[1] *= Math.exp(-dt * 1.2);
        w[2] += (vx / PR0 - w[2]) * Math.min(1, dt * 8);
      } else {
        w[0] *= Math.exp(-dt * .7);
        w[2] *= Math.exp(-dt * .7);
      }
      // integrate n = n + (ω × n) dt
      var nx = n[0] + (w[1] * n[2] - w[2] * n[1]) * dt;
      var ny = n[1] + (w[2] * n[0] - w[0] * n[2]) * dt;
      var nz = n[2] + (w[0] * n[1] - w[1] * n[0]) * dt;
      n = nrm([nx, ny, nz]);
      if (spd < .2 && (this.z || 0) <= .002 && Math.abs(n[2]) > .55) n = nrm([n[0] * .7, n[1] * .7, n[2] + (1 - n[2]) * Math.min(1, dt * 6)]);
      this.pn = n; this.pw = w;
      var sup = support(n), floor = sup - HH;
      if (this.inBox == null || this.inBox < 0) {
        if ((this.z || 0) < floor) {
          this.z = floor;
          if ((this.vz || 0) < -.18) {
            this.vz = -this.vz * (B.BNC && B.BNC.land != null ? B.BNC.land : .55);
            this.ev = this.ev || 'land';
          } else if ((this.vz || 0) < 0) this.vz = 0;
        }
      }
    }

    // board-hit / glass-break triggers (wingers + defence, outward checks)
    if (BH_ON) {
      var T = TR(), i, b;
      this.bhT = this.bhT || [];
      if (this.fx && this.fx[0] !== f0 && this.fx[1] && 'CBK'.indexOf(this.fx[1]) >= 0 && this.hit) {
        var j = this.hit.j, chk = this.fx[2];
        if (j >= 0 && T[j] && (T[j].k === 'W' || T[j].k === 'D')) {
          var P = this.pp(j), Q = (chk >= 0) ? this.pp(chk) : P;
          var knx = P[0] - Q[0], kny = P[1] - Q[1], km = Math.hypot(knx, kny) || 1;
          knx /= km; kny /= km;
          var on = outN(P), outDot = knx * on[0] + kny * on[1];
          if (outDot > .22 && (nearBoard(P, .07) || this.bpg && this.bpg[1] === j)) {
            var tang = [-on[1], on[0]];
            var slide = Math.abs(knx * tang[0] + kny * tang[1]) > .35;
            var glass = GB_ON && Math.random() < (B.F117 && B.F117.gbp != null ? B.F117.gbp : GB_P);
            this.bh[j] = { t: 1e-4, dir: hitDir(this.ang[j], knx, kny), slide: slide ? 1 : 0, glass: glass ? 1 : 0, nx: on[0], ny: on[1], tx: tang[0], ty: tang[1] };
            this.bhT[j] = 1e-4;
            if (glass) { this.bhOut[j] = .55; this.ev = this.ev || 'glassbreak'; }
          }
        }
      }
      for (i = 0; i < 12; i++) {
        b = this.bh[i];
        if (!b) continue;
        b.t += dt;
        if (b.slide && b.t < BH_END) {
          var P2 = this.pp(i);
          this.ko = this.ko || [];
          if (!this.ko[i]) this.ko[i] = [0, 0];
          var along = (b.t < BH_SLAM ? .55 : .25);
          this.ko[i][0] += b.tx * along * dt * 2;
          this.ko[i][1] += b.ty * along * dt * 2;
        }
        if (b.glass && this.bhOut[i] > 0) {
          this.bhOut[i] -= dt;
          // loosen the board clamp briefly so they travel through the glass, then pull back
          var P3 = this.pp(i), on2 = outN(P3);
          if (this.bhOut[i] > .22) {
            this.ko = this.ko || [];
            if (!this.ko[i]) this.ko[i] = [0, 0];
            this.ko[i][0] += on2[0] * 1.6 * dt;
            this.ko[i][1] += on2[1] * 1.6 * dt;
          } else {
            this.ko = this.ko || [];
            if (!this.ko[i]) this.ko[i] = [0, 0];
            this.ko[i][0] -= on2[0] * 2.2 * dt;
            this.ko[i][1] -= on2[1] * 2.2 * dt;
          }
        }
        if (b.t >= BH_END + (b.glass ? .25 : 0)) { this.bh[i] = null; this.bhOut[i] = 0; }
      }
    }

    // celebration team: last scorer while the goal pause / linger is up
    if (this.pg && this._cel == null && this.ev && String(this.ev).indexOf('goal') === 0) {
      var g = String(this.ev).match(/goal(\d)/);
      this._cel = g ? +g[1] : (this.sc && this._sc0 && this.sc[1] > this._sc0[1] ? 1 : 0);
    }
    if (!this.pg) this._cel = null;
    this._sc0 = this.sc ? this.sc.slice() : this._sc0;
    return r;
  };

  var oNC = S.noCatch;
  S.noCatch = function (i) {
    if (oNC && oNC.call(this, i)) return true;
    var b = this.bh && this.bh[i];
    if (b && (b.t < BH_END || b.glass)) return true;
    return false;
  };

  var oSnap = S.snap;
  S.snap = function () {
    var o = oSnap.call(this);
    if (this.pn) o.pn = [Math.round(this.pn[0] * 1000) / 1000, Math.round(this.pn[1] * 1000) / 1000, Math.round(this.pn[2] * 1000) / 1000];
    if (this.bh) {
      o.bh = this.bh.map(function (b) {
        return b ? { t: Math.round(b.t * 1000) / 1000, dir: b.dir, slide: b.slide, glass: b.glass, nx: b.nx, ny: b.ny } : 0;
      });
    }
    if (this._cel != null) o.cel = this._cel;
    return o;
  };
})();


/* v0.9.97 goalie possession. gkh[t] = 0 none / 1 standing hold (glove catch) / 2 down hold (feet catch).
   Capture zones: the glove sphere (gkProx) and a slow-puck feet zone (gkFeet). Everything else on the goalie bounces (pads/stick/body colliders).
   Down hold: pose forced to the smother pose, nearly immune (hack x0, shake threshold x downMul). Standing hold: hacks x standHack, shake needs GKP.shake intensity.
   After a loss the goalie stands straight back to ready (no lingering down). */
(function () {
  var root = window, B = root.Bubble; if (!B || !B.Sim || !B.GKP) return; var S = B.Sim.prototype, GKP = B.GKP, TR = B.TR, L = B.L || 2, PR0 = B.PR0 || .0176;
  S.gkHackMul = function (c) { if (!GKP.on || !TR[c] || TR[c].k !== 'G') return 1; var h = this.gkh ? this.gkh[TR[c].t] : 0; return h === 2 ? 0 : GKP.standHack; };
  S.gkFeetPos = function (i) { var api = root.BH_GOALIE, col = api && api.colliders && api.colliders(i), P = this.pp(i), fwd = P[1] < L / 2 ? 1 : -1;
    if (col && col.padL && col.padR) return [(col.padL[0] + col.padR[0]) / 2, (col.padL[1] + col.padR[1]) / 2 + fwd * GKP.feetFwd]; return [P[0], P[1] + fwd * (GKP.feetFwd + .01)]; };
  S.gkFeet = function (i) {
    if (this.c >= 0 || this.dn[i] > 0 || i === this.cool || this.pg || this.air || (this.z || 0) > .016 || this.inBox >= 0) return false;
    var F = this.gkFeetPos(i), dx = F[0] - this.p[0], dy = F[1] - this.p[1], d = Math.hypot(dx, dy), sp = Math.hypot(this.v[0], this.v[1]);
    if (d <= GKP.feetR && sp <= GKP.maxSpd) { this.c = i; this.hold = 0; this.side = 0; this.to = -1; this.aimA = null; this.ev = 'save'; this._gkFeet = 1; this.touch(i); return true; }
    if (GKP.pull > 0 && d <= GKP.feetR * GKP.pullK && sp <= GKP.maxSpd && d > 1e-5) { var k = GKP.pull * (1 - d / (GKP.feetR * GKP.pullK)) / 60; this.v[0] += dx / d * k; this.v[1] += dy / d * k; }   // tiny sphere of influence
    return false; };
  var oStep = S.step;
  S.step = function (dt) {
    var c0 = this.c; this.gkh = this.gkh || [0, 0]; this._gkFeet = 0; var r = oStep.apply(this, arguments); if (!GKP.on) return r;
    for (var t = 0; t < 2; t++) { var g = t * 6;
      if (c0 !== g && this.c === g) this.gkh[t] = this._gkFeet ? 2 : 1;
      else if (c0 === g && this.c !== g) { this.gkh[t] = 0; this.gm = this.gm || [[0, .5, 0], [0, .5, 0]]; this.gmH = this.gmH || [0, 0]; this.gmN = this.gmN || 0; this.gm[t] = [1, this.pp(g)[0], ++this.gmN]; this.gmH[t] = 0; if (this.gsm) this.gsm[t] = 0; }
      else if (this.c !== g) this.gkh[t] = 0;
      this.gdT = this.gdT || [0, 0];
      if (this.c === g && this.gkh[t] === 2 && this.gm && this.gm[t][0] !== 5) { this.gdT[t] += dt; if (this.gdT[t] >= (B.GK.dropDelay != null ? B.GK.dropDelay : .05)) { this.gm[t] = [5, this.pp(g)[0], ++this.gmN]; this.gmH[t] = .3; this.gdT[t] = 0; } } else if (this.gm && this.gm[t][0] === 5 || this.c !== g) this.gdT[t] = 0;
      // shake loose: a body check on the holder only frees the puck above the intensity threshold (down hold needs downMul x more)
      if (this.c === g && this.hit && this.hit.j === g && this.fx && this.fx !== this._gkFx && 'CBK'.indexOf(this.fx[1]) >= 0) { this._gkFx = this.fx; var into = this.hit.s * 3, th = GKP.shake * (this.gkh[t] === 2 ? GKP.downMul : 1);
        var st = this.stat = this.stat || {}; st.gkHit = (st.gkHit || 0) + 1;
        if (into >= th) { this.c = -1; this.cool = g; this.coolT = .35; this.v = [(this.fx[3] || 0) * 1.1, (this.fx[4] || 0) * 1.1]; this.gkh[t] = 0; this.gm[t] = [1, this.pp(g)[0], ++this.gmN]; this.gmH[t] = 0; st.gkShake = (st.gkShake || 0) + 1; } } }
    return r; };
})();

/* v0.9.99: net body + pose reaction plumbing (runs after every earlier Sim.prototype patch). */
(function () {
  var root = window, B = root.Bubble; if (!B || !B.Sim || !B.NETP) return; var S = B.Sim.prototype, NETP = B.NETP;
  var oReset = S.reset, oStep = S.step, oSnap = S.snap, oServe = S.serve, oFace = S.faceoff;
  NETP.age = 0; NETP.mainAt = 0;
  S.reset = function () { var r = oReset.apply(this, arguments); NETP.main = this; NETP.mainAt = Date.now(); NETP.age = 0; NETP.reset(); this.gmP = [null, null]; this.gdT = [0, 0]; this._rlT = null; this._pgT = 0; return r; };
  S.serve = function () { var r = oServe.apply(this, arguments); if (NETP.main === this || !NETP.main) NETP.reset(); return r; };
  S.faceoff = function () { var r = oFace.apply(this, arguments); if (NETP.whistle && NETP.isMain(this)) NETP.reset(); return r; };   // v0.9.101: faceoff also puts both nets back on their dowels
  S.step = function (dt) {
    var now = Date.now(); if (!NETP.main || (NETP.main !== this && now - NETP.mainAt > 400)) NETP.main = this; if (NETP.main === this) NETP.mainAt = now;   // robust main-sim link
    var pg0 = !!this.pg, REP = root.Bubble && root.Bubble.REPHOLD; if (this.pg && REP && dt > 0 && REP() && this.pause < 2.2 && this.pause > 1.1) this.pause = 2.2;
    { var rv8 = root.Bubble && root.Bubble._r3; if (this.pg && this.msg === 'GOAL!' && rv8 && rv8._sr && dt > 0 && this.pause < 2.2 && this.pause > 1.1) this.pause = 2.2; }   /* v0.9.158 SR158: hold the goal break while the shot-to-goal replay (_sr) is waiting/playing, even after the wall-clock _holdTill ran out */   // v0.9.104: hold at 2.2 so the live casual skate shows ~1.1 s after the replay, then whistle + countdown. Hold the break while the whistle replay / period montage plays (TV + phone)
    this.act = this.act || this.u.map(function () { return 0; }); this._pu = this._pu || this.u.slice();
    var r = oStep.apply(this, arguments);
    if (dt > 0) { var me = this;
      if (!pg0 && !this.pg) { this.u.forEach(function (u, i) { var tr = B.TR[i], sp = Math.abs(u - me._pu[i]) * (tr.len || 1) / dt, a = me.act[i]; me.act[i] = a + (Math.min(3, sp + (i === me.c ? .6 : 0)) - a) * Math.min(1, dt * .8); }); }
      this.u.forEach(function (u, i) { me._pu[i] = u; });
      if (this.pg && !pg0) { var ord = this.act.map(function (a, i) { return [a, i]; }).sort(function (x, y) { return x[0] - y[0]; }); this._rlT = []; ord.forEach(function (q, k) { me._rlT[q[1]] = .5 + k / 11 * 2.4; }); this._pgT = 0; }   // quiet skaters relax first, busy ones last
      if (this.pg) this._pgT = (this._pgT || 0) + dt; }
    if (NETP.main === this && dt > 0) { NETP.step(this, Math.min(.05, dt));
      var off = NETP.b[0].off || NETP.b[1].off;
      if (!off) NETP.age = 0; else if (NETP.whistle) { NETP.age += dt;
        if (this.pg) { if (NETP.age >= NETP.resetDelay) { NETP.reset(); NETP.age = 0; } }
        else if (NETP.age > .25 && !(this.over >= 0) && !(this.pause > 0) && this.dead && !this.fz) { this.deadNet(); this.msg = 'NET OFF'; this.wst = 'net'; }   // watchdog 1: net left off in play -> whistle
        else if (NETP.age > 1.2) { NETP.reset(); NETP.age = 0; var sx = this.stat = this.stat || {}; sx.netWatchdog = (sx.netWatchdog || 0) + 1; } } }   // watchdog 2: no whistle possible -> just put it back
    return r; };
  S.snap = function () { var o = oSnap.apply(this, arguments); o.np = NETP.on ? NETP.pack() : null; o.nev = NETP.evN; return o; };
  S.resetNet = function (gs) { NETP.reset(gs); };
  // v0.9.102 REAL CAUSE of 'net stays off': a burning (fire tier 2) puck hitting a post/mesh fired the old v0.9.25 rip 'netoff' -> the VIEW tipped the whole net group
  // (ripFx knock), and the v0.9.99 net-body code cleared that knock on the very next frame before it could restore the pose -> the net stayed tilted off its pegs forever
  // (live and in every replay). Now that rip pops the REAL net body (NETP): physics, whistle, replay frames and the post-whistle reset all handle it.
  var oRip = S.ripHit;
  S.ripHit = function (k, sp) { var RIPc = B.RIP || {}; if (NETP.on && RIPc.on && this.fire > 0 && sp >= (RIPc.minSp || 1.2) && !this.pg && this.rt >= 2 && (k === 'post' || k === 'mesh') && !(this.rt >= 3 && this.rg && (k === 'board' || k === 'dome'))) {
      var gs = this.p[1] > (B.L || 2) / 2 ? 1 : 0, s0 = this.stat = this.stat || {}; s0.netoff = (s0.netoff || 0) + 1; this.fire = 0; this.rt = 0; if (!NETP.b[gs].off) this.netPop(gs, NETP.Jpop() * 1.6, (this.p[0] - .5) * 4, gs ? 1 : -1); return; }
    return oRip.apply(this, arguments); };
})();

/* v0.9.104 (runs after every earlier Sim.prototype patch):
   1. NET-OFF PUCK: a net knocked off still whistles, but the puck keeps its velocity/height and bounces and settles through the whistle (no goals while the net is off).
   2. WHISTLE FLOW: every skater drifts back toward the faceoff spots slowly at his own pace (_gR) while the replay plays; after the replay a COUNTDOWN (?cdlen, default 1.5 s)
      slides everybody into final faceoff position while the view flashes the dispenser; the puck pops the instant it ends (control resumes with it).
   3. POP VARIATION: mostly sideways (either side), sometimes straight; with or without spin; mild height/direction jitter (?popv); harder pops as the recent whistle/goal rate
      climbs (?popint).
   4. NET PEG LOCK: pegs stay attached (lift/tug up to ?pegmax, no pop-off) for ?lockon s of every (lockon+lockoff) s (default 2 + 1); unlocked, the old pop-off rules apply. */
(function () {
  var root = window, B = root.Bubble; if (!B || !B.Sim || !B.NETP) return; var S = B.Sim.prototype, NETP = B.NETP, TRq = B.TR;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var PV = B.PV = { popv: qn('popv', 1), popint: qn('popint', 1), cdlen: qn('cdlen', 1.5), side: .72, win: 90, per: 5 };
  var NLK = B.NLK = { on: qn('lockon', 2.0), off: qn('lockoff', 1.0), max: qn('pegmax', .01) };
  NLK.locked = function (t) { if (!(NLK.on > 0)) return false; if (!(NLK.off > 0)) return true; var T = NLK.on + NLK.off, c = t != null ? t : (NETP.clk || 0); return (c % T) < NLK.on; };
  var oReset = S.reset, oStep = S.step, oServe = S.serve, oFace = S.faceoff, oSnap = S.snap, oNetPop = S.netPop, oNS = NETP.step;
  var rnd = Math.random;
  S.reset = function () { var r = oReset.apply(this, arguments); this.cdOn = false; this.cdT = 0; this.keepPuck = false; this._ih = []; this._it = 0; this._whS = this.wh || 0; this._scS = 0; return r; };
  S.faceoff = function () { var r = oFace.apply(this, arguments); this.keepPuck = false; return r; };
  S.deadNet = function () { var hold = this.c >= 0, v = this.v.slice(), vz = this.vz || 0, z = this.z || 0; this.dead();
    if (hold) { this.v = [(rnd() - .5) * .5, (rnd() - .5) * .5]; this.vz = 0; this.z = 0; } else { this.v = v; this.vz = vz; this.z = z; }
    this.keepPuck = true; this.air = z > 0; };
  S.intens = function () { var t = this._it || 0, n = 0, h = this._ih || []; for (var i = 0; i < h.length; i++) if (t - h[i] <= PV.win) n++; return Math.max(0, Math.min(1, (n - 1) / PV.per)); };
  S.step = function (dt) { var pg0 = !!this.pg, r = oStep.apply(this, arguments);
    if (dt > 0) { this._it = (this._it || 0) + dt; var sc = (this.sc ? this.sc[0] + this.sc[1] : 0); this._ih = this._ih || [];
      if ((this.wh || 0) !== this._whS) { this._whS = this.wh || 0; this._ih.push(this._it); }
      if (sc !== this._scS) { if (sc > (this._scS || 0)) this._ih.push(this._it); this._scS = sc; }
      if (this._ih.length > 24) this._ih.shift();
      if (this.pg && !pg0) { this._gR = []; for (var i = 0; i < 12; i++) this._gR[i] = .07 + rnd() * .2; }   // each skater drifts back at his own pace
      if (this.cdOn) this.cdT = (this.cdT || 0) + dt; }
    return r; };
  S.serve = function () { var k0 = this.srvK, fo0 = (this.fo || [.5, B.L / 2]).slice(), r = oServe.apply(this, arguments), sv = this.srv; if (!sv) return r;
    var k = sv[1], I = this.intens(), pi = PV.popint, pv = PV.popv, L0 = B.L, v0 = this.v.slice(), sp0 = Math.hypot(v0[0], v0[1]), vzs = 1 + .2 * I * pi, spin = 0, an = [];
    if (k === 'arc') return r; this._lastI = I;
    var kind = k;
    if (pv > 0 && (k === 'diag' || k === 'open')) {
      for (var i = 0; i < 12; i++) { var q = this.tip(i), dd = Math.hypot(q[0] - fo0[0], q[1] - fo0[1]); if (dd < .2) an.push(Math.atan2(q[1] - fo0[1], q[0] - fo0[0])); }
      function clear(a) { var m = 9; an.forEach(function (b) { var d = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); if (d < m) m = d; }); return m; }
      var side = rnd() < PV.side, c = side ? [0, Math.PI] : [Math.PI / 2, -Math.PI / 2], c0 = clear(c[0]), c1 = clear(c[1]), best = c0 >= c1 ? 0 : 1, a = c[rnd() < .75 ? best : 1 - best];
      a += (rnd() - .5) * .5 * pv; var base = k === 'open' ? .12 + rnd() * .16 : Math.max(.2, sp0), spd = base * (1 + .5 * I * pi) * (1 + (rnd() - .5) * .3 * pv);
      this.v = [Math.cos(a) * spd, Math.sin(a) * spd]; kind = side ? 'side' : 'straight';
      this.vz = this.vz * vzs * (1 + (rnd() - .5) * .22 * pv); if (rnd() < .5) spin = (rnd() < .5 ? -1 : 1) * (8 + rnd() * 10) * (1 + .6 * I * pi) * pv;
      sv[3] = Math.round(Math.cos(a) * 1000) / 1000; sv[4] = Math.round(Math.sin(a) * 1000) / 1000; }
    else if (k === 'dot' || k === 'blast') { this.vz = this.vz * vzs * (1 + (rnd() - .5) * .16 * pv); if (k === 'dot' && pv > 0) { var j = (rnd() - .5) * .1 * pv * (1 + I * pi); this.v = [this.v[0] + j, this.v[1] + (rnd() - .5) * .1 * pv * (1 + I * pi)]; } }
    sv[5] = Math.round(spin * 10) / 10; sv[6] = kind; sv[7] = Math.round(I * 100) / 100;
    var s = this.stat = this.stat || {}; s['pop_' + kind] = (s['pop_' + kind] || 0) + 1; s.popI = (s.popI || 0) + I; s.popN = (s.popN || 0) + 1; s.popSp = (s.popSp || 0) + Math.hypot(this.v[0], this.v[1]);
    return r; };
  // peg lock
  S.netPop = function (gs, J, nx, ny) { var b = NETP.b[gs]; if (b.off) return;
    if (NLK.locked()) { var ex = Math.min(2, J / NETP.Jpop()), w = NETP.w, m = NLK.max;
      b.wear = Math.min(b.wear, .7); b.vz = Math.max(b.vz, w * m * (.5 + .3 * Math.min(1, ex)) * .9); b.vp += (rnd() - .5) * 3; b.vr += (rnd() - .5) * 3; b.vw += (rnd() - .5) * 2;
      var tl = NETP.tol(), E = (b.dx * b.dx + b.dy * b.dy) / (.008 * .008 * tl * tl) + (b.pi * b.pi + b.ro * b.ro) / (.2 * .2 * tl * tl);
      if (E > .8) { var f = Math.sqrt(.8 / E); b.dx *= f; b.dy *= f; b.pi *= f; b.ro *= f; b.vx *= f; b.vy *= f; b.vp *= f; b.vr *= f; }
      var s0 = this.stat = this.stat || {}; s0.netTug = (s0.netTug || 0) + 1; NETP.tugs = (NETP.tugs || 0) + 1; return; }
    return oNetPop.apply(this, arguments); };
  NETP.step = function (sim, dt) { oNS.apply(this, arguments);
    if (NLK.locked()) for (var gs = 0; gs < 2; gs++) { var b = NETP.b[gs]; if (!b.off && b.dz > NLK.max) { b.dz = NLK.max; if (b.vz > 0) b.vz = 0; } } };
  var oRun = S.step; S.step = function (dt) { if (NETP.main === this || !NETP.main) NETP.clk = this.clk || 0; return oRun.apply(this, arguments); };
  S.snap = function () { var o = oSnap.apply(this, arguments); o.cd = this.cdOn ? Math.round(Math.min(1, (this.cdT || 0) / (this.cdL || 1)) * 1000) / 1000 : 0; o.cdf = this.cdOn ? [Math.round((this.fo || [.5, 0])[0] * 1000) / 1000, Math.round((this.fo || [0, B.L / 2])[1] * 1000) / 1000] : null; o.cdl = this.cdOn ? this.cdL : 0; o.nlk = NLK.locked() ? 1 : 0; o.kp = this.keepPuck ? 1 : 0; return o; };
})();

/* v0.9.105 (runs after every earlier Sim.prototype patch):
   1. ONE-TIMER ANYWHERE NEAR (?otr radius x, ?oth max puck height): an armed one-timer (tap arm / winger->centre auto) snaps off the receiver whenever the puck passes within
      otr x his (bigger) body/blade sphere in 3D and below oth, at ANY puck speed (it used to need a slow puck on the ice or the speed-gated waist sphere).
   2. GRAB SPHERE ?grabr (radius + height) lives in grabMul (patched above).   3. NET HEIGHT ?neth (patched above).   5. ?ctrexag (patched above).   6. ?tapr .12 (patched above).
   4. SOLID POPPED NET: the knocked-off net is a stiff rigid box (8 corners, 45-degree back-top wall) that collides with the ice: penalty contact lifts it, tumbles it, it bounces and rests (can flip).
   7. HIGH-PUCK KNOCKDOWN ?hiknock: a loose puck above oth and below hiknock inside a skater's grab sphere is reached up for (reach-high pose via st.hc) and dropped to his feet under control. */
(function () {
  var root = window, B = root.Bubble; if (!B || !B.Sim || !B.NETP) return; var S = B.Sim.prototype, NETP = B.NETP, TR = B.TR, L = B.L;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var OT2 = B.OT2 = { otr: qn('otr', 1.0), oth: qn('oth', .085), hik: qn('hiknock', .17), hikv: 3.4, base: 2.2 };
  var oStep = S.step, AUTO1T = !/[?&]auto1t=0/.test(Q);
  S.otArmed = function (i) { var t = this.team(i), pf = this.pf; if (this.ot[t]) return true; return !!(AUTO1T && !this.ai[t] && pf >= 0 && pf !== i && this.team(pf) === t && TR[pf].k === 'W' && TR[i].k === 'C'); };
  S.step = function (dt) {
    if (dt > 0 && this.c < 0 && !(this.pause > 0) && !this.pg && !this.launch && !(this.inBox >= 0) && !(this.over >= 0)) {
      var z = this.z || 0, sp = Math.hypot(this.v[0], this.v[1]), best = -1, bd = 9, hi = z > OT2.oth && z <= OT2.hik && sp < OT2.hikv;
      for (var i = 0; i < 12; i++) { if (TR[i].k === 'G' || i === this.cool || this.dn[i] > 0 || this.noCatch(i)) continue;
        var P = this.pp(i), Tp = this.tip(i), sc = this.grabMul(i), rb = (this.bodyCatchR(i) + .012) * OT2.base * OT2.otr * (OT2.otr > 0 ? 1 : 0) + sp * dt * 1.5, rh = (this.bodyCatchR(i) + .012) * 1.9 * sc / (this.grabMul(i) ? 1 : 1);
        var d1 = Math.hypot(this.p[0] - P[0], this.p[1] - P[1]), d2 = Math.hypot(this.p[0] - Tp[0], this.p[1] - Tp[1]), d = Math.min(d1, d2);
        if (z <= OT2.oth && OT2.otr > 0 && d < rb && this.otArmed(i) && d < bd) { bd = d; best = i; }
        else if (hi && OT2.hik > OT2.oth && d < rh && d < bd && !(this.otArmed(i) && OT2.otr > 0)) { bd = d; best = i + 100; } }
      if (best >= 100) { var j = best - 100, hz = this.z; this.z = 0; this.vz = 0; this.c = j; this.hold = 0; this.side = 0; this.to = -1; this.aimA = null; this.ev = 'hcatch'; this.hcN = (this.hcN || 0) + 1; this.hc = [j, this.hcN, Math.round(hz * 1000) / 1000]; this.hiK = [j, this.hcN]; this.touch(j); var s1 = this.stat = this.stat || {}; s1.hiKnock = (s1.hiKnock || 0) + 1; }
      else if (best >= 0) { this.z = 0; this.vz = 0; this.c = best; this.hold = 0; this.side = 0; this.to = -1; this.aimA = null; var s2 = this.stat = this.stat || {}; s2.otNear = (s2.otNear || 0) + 1; } }
    return oStep.apply(this, arguments); };
  // rigid popped net
  NETP.solid = !/[?&]netsolid=0/.test(Q);
  // v0.9.106: net profile (depth, height): open mouth at the front, flat top, 45-degree back-top wall, back edges rolled (chamfered) top and bottom. Used for ice contact + puck collision.
  function prof() { var N = B.NETS, H = (N && N.h) || .101, ND = (B.BOX && B.BOX.ND) || .07, tb = ND * .4, bv = Math.min(.016, H * .18), ex = tb - ND, el = Math.hypot(ex, H), ux = ex / el, uy = H / el;   // ux<0: unit vector from bottom-back D toward top-back B
    return [[0, H], [tb - bv, H], [tb - ux * bv, H - uy * bv], [ND + ux * bv, uy * bv], [ND - bv, 0]]; }
  function corners(gs) { var N = B.NETS, GW = (N && N.w ? N.w / 2 : .077), sd = gs ? 1 : -1, p = prof(), out = [];
    // base (ice contact) points: every profile vertex plus the front-bottom and the back-bottom, at both side walls
    var pts = [[0, 0]].concat(p, [[(B.BOX && B.BOX.ND) || .07, 0]]); pts.forEach(function (q) { out.push([sd * q[0], q[1], -GW], [sd * q[0], q[1], GW]); }); return out; }
  function hgt(b, c) { var cx = Math.cos(b.ro), sx = Math.sin(b.ro), cy = Math.cos(b.yw), sy = Math.sin(b.yw), pz = -b.pi, cz = Math.cos(pz), sz = Math.sin(pz), x = c[0], y = c[1], z = c[2];
    var x1 = x * cz - y * sz, y1 = x * sz + y * cz, z1 = z;             // Rz
    var x2 = x1 * cy + z1 * sy, z2 = -x1 * sy + z1 * cy, y2 = y1;        // Ry
    return y2 * cx - z2 * sx; }                                          // Rx -> world up component
  NETP.solidStep = function (b, gs, h) { if (!NETP.solid) return; var cs = corners(gs), hit = false, KC = 3500, CD = 36, KA = 80;
    for (var k = 0; k < cs.length; k++) { var c = cs[k], y = b.dz + hgt(b, c); if (y < 0) { hit = true; var vh = b.vz - c[2] * b.vr - c[0] * b.vp, F = Math.max(0, KC * (-y) - CD * vh); b.vz += F * h * .35; b.vr += -F * c[2] * h * KA * .35; b.vp += -F * c[0] * h * KA * .35; if (b.vz > 1.2) b.vz = 1.2; } }
    var dm = Math.exp(-(hit ? 2.8 : .35) * h); b.vp *= dm; b.vr *= dm; b.vw *= Math.exp(-(hit ? 3 : .2) * h);
    if (hit) { var fr = Math.exp(-3.5 * h); b.vx *= fr; b.vy *= fr; } };
  NETP.minCorner = function (gs) { var b = NETP.b[gs], cs = corners(gs), m = 9; cs.forEach(function (c) { m = Math.min(m, b.dz + hgt(b, c)); }); return m; };
  // puck vs the popped-off net body (stiff shell: top, 45-degree back wall with rolled edges, two sides; mouth open at the front): the puck bounces off it. No goals while the net is off.
  function rot(b, v, inv) { var cx = Math.cos(b.ro), sx = Math.sin(b.ro), cy = Math.cos(b.yw), sy = Math.sin(b.yw), pz = -b.pi, cz = Math.cos(pz), sz = Math.sin(pz), x = v[0], y = v[1], z = v[2];
    if (!inv) { var x1 = x * cz - y * sz, y1 = x * sz + y * cz, z1 = z; var x2 = x1 * cy + z1 * sy, z2 = -x1 * sy + z1 * cy, y2 = y1; return [x2, y2 * cx - z2 * sx, y2 * sx + z2 * cx]; }
    var y3 = y * cx + z * sx, z3 = -y * sx + z * cx, x3 = x; var x4 = x3 * cy - z3 * sy, z4 = x3 * sy + z3 * cy, y4 = y3; return [x4 * cz + y4 * sz, -x4 * sz + y4 * cz, z4]; }
  NETP.puckHit = function (sim, gs, h, p0x, p0y) { if (!NETP.solid || !NETP.on) return; var b = NETP.b[gs]; if (!b || !b.off) return; var N = B.NETS, GW = (N && N.w ? N.w / 2 : .077), ND = (B.BOX && B.BOX.ND) || .07, H = (N && N.h) || .101, sd = gs ? 1 : -1, PRn = B.PRnet || .0115, gl = gs ? L - B.GY : B.GY;
    var org = [gl + b.dy, b.dz, .5 + b.dx], W = [sim.p[1] - org[0], (sim.z || 0) - org[1], sim.p[0] - org[2]]; if (Math.abs(W[0]) > .25 || Math.abs(W[2]) > .25 || W[1] > .25) return;
    var Wp = [p0y - org[0], (sim.z || 0) - (sim.vz || 0) * h - org[1], p0x - org[2]], l = rot(b, W, true), lp = rot(b, Wp, true), dep = sd * l[0], dpp = sd * lp[0], y = l[1], yp = lp[1], z = l[2], zp = lp[2], nd = null, pen = 0, p = prof(), k;
    if (Math.abs(z) < GW + PRn) for (k = 0; k < p.length - 1 && !nd; k++) { var A = p[k], C = p[k + 1], ex = C[0] - A[0], ey = C[1] - A[1], el2 = ex * ex + ey * ey, el = Math.sqrt(el2), t = Math.max(0, Math.min(1, ((dep - A[0]) * ex + (y - A[1]) * ey) / el2)), qx = A[0] + ex * t, qy = A[1] + ey * t, dx = dep - qx, dy = y - qy, dd = Math.hypot(dx, dy), nsx = -ey / el, nsy = ex / el,
        sc = (dep - A[0]) * nsx + (y - A[1]) * nsy, sp0 = (dpp - A[0]) * nsx + (yp - A[1]) * nsy, tp = ((dpp - A[0]) * ex + (yp - A[1]) * ey) / el2, cross = sc * sp0 < 0 && t > 0 && t < 1 && tp > -.2 && tp < 1.2;
      if (dd < PRn || cross) { var sg = sp0 !== 0 ? (sp0 > 0 ? 1 : -1) : (sc >= 0 ? 1 : -1); nd = [nsx * sg, nsy * sg, 0]; pen = cross ? PRn + Math.abs(sc) : PRn - dd; } }
    if (!nd && dep > -PRn && dep < ND + PRn && y > -PRn && y < H + PRn) for (var sgn = -1; sgn <= 1; sgn += 2) { var ds = (z - sgn * GW) * sgn, dsp = (zp - sgn * GW) * sgn; if (Math.abs(ds) < PRn || ds * dsp < 0) { var side = dsp !== 0 ? (dsp > 0 ? 1 : -1) : (ds >= 0 ? 1 : -1); nd = [0, 0, sgn * side]; pen = ds * dsp < 0 ? PRn + Math.abs(ds) : PRn - Math.abs(ds); break; } }
    if (!nd) return; var nl = [sd * nd[0], nd[1], nd[2]], nw = rot(b, nl, false), vw = [sim.v[1], sim.vz || 0, sim.v[0]], vn = vw[0] * nw[0] + vw[1] * nw[1] + vw[2] * nw[2];
    sim.p[1] += nw[0] * pen; sim.z = Math.max(0, (sim.z || 0) + nw[1] * pen); sim.p[0] += nw[2] * pen;
    if (vn < 0) { var e = 1.5; vw[0] -= e * vn * nw[0]; vw[1] -= e * vn * nw[1]; vw[2] -= e * vn * nw[2]; vw[0] *= .94; vw[2] *= .94; sim.v[1] = vw[0]; sim.vz = vw[1]; sim.v[0] = vw[2]; var s0 = sim.stat = sim.stat || {}; s0.netBounce = (s0.netBounce || 0) + 1; NETP.bounces = (NETP.bounces || 0) + 1; if (sim.z > 0) sim.air = true; sim.ev = sim.ev || 'mesh'; } };
  // v0.9.106 TAP SKIPS THE WHISTLE REPLAY: any tap/skip during the break (replay or live skate) ends the replay at once and starts the glide + countdown; the tap is swallowed (no shot/poke).
  var oIn0 = S.input0;
  S.input0 = function (team, m, hand, allow) { if (m && (m.t === 'tap' || m.t === 'skip') && this.pg && this.pause > 1.1 && !(this.over >= 0)) { this.pause = 1.05; var r3 = B._r3; try { if (r3 && r3.skipCinema) r3.skipCinema(); if (r3) { r3._hS = 0; r3.wrArm = null; } } catch (e) { } var s9 = this.stat = this.stat || {}; s9.replaySkip = (s9.replaySkip || 0) + 1; return; }
    return oIn0.apply(this, arguments); };
})();

/* v0.9.107 (runs after every earlier Sim.prototype patch):
   1. DOT FACEOFFS: the puck pops from the CENTRE slot and arcs onto the faceoff dot (?dotarc=0 old pop-at-dot, ?dotjit mild landing spread, default .035).
   2. LINE CHANGES are OFF (flag ?linechg=1 brings them back; patched in periodEnd above).
   3. WHISTLE AFTERMATH: the puck / loose objects keep moving through the whistle (?aftermath=0 = old pinned puck). While the break lasts skaters MILL (soft drift, looking around,
      one poke at a near puck, a much-hit player may give a light shove: B.MILL, sim.mill = spectator-cinematic state, snap.ml). The net slides back + everybody blends to faceoff
      positions only once the COUNTDOWN starts (exact landing when the puck pops; pace = distance / countdown length). ?mill=0 old behaviour.
   4. SHOTS ON GOAL (B.SOG, ?sogr radius): a loose puck last touched by an opposing skater, moving toward the net inside the net-front angle + ?sogfg degrees each side, inside
      the radius, counts once per touch (+ any goal not already counted). sim.sog7 is exposed through snap.zs.sog.
   5. HIGHLIGHT candidates for the period montage (snap.hk): puck partly in the net then out, 3+ quick saves.
   6. SCRAMBLE TAPS ?tapscr (default 1.8): bigger tap circle when the puck is near a net.   7. FLICK LIFT ?flicklift (default .5, 0 = off): short flicks lift, long ones stay low + harder.
   9-11. goalie: ?gslide (default 1.2 = +20% slide on pads), ?gcover (cover preference 0..1, default .25) + block variants (mode 8: v0 knees-down upright, v1 half-butterfly, v2 pad stack / kick), ?gvar=0 = old. */
(function () {
  var root = window, B = root.Bubble; if (!B || !B.Sim || !B.NETP) return;
  var S = B.Sim.prototype, NETP = B.NETP, TR = B.TR, E = B.GEO, L = E.L, GY = E.GY, GW = E.GW, rnd = Math.random;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function adiff(a, b) { var d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
  function team(i) { return i < 6 ? 0 : 1; }
  var SOG = B.SOG = { r: qn('sogr', .62), fg: qn('sogfg', 10), minSp: .3, on: qn('sog107', 1) > 0 };
  var DOT = B.DOTARC = { on: qn('dotarc', 1) > 0, jit: qn('dotjit', .035) };
  var AFT = B.AFT = { on: qn('aftermath', 1) > 0 };
  var MIL = B.MILL = { on: qn('mill', 1) > 0, k: qn('millk', 1), poke: qn('millpoke', 1), shove: qn('millshove', 1), hits: 3 };
  var SCR = B.TAPSCR = { k: qn('tapscr', 1.8), r: qn('tapscrr', .3) };
  var FLK = B.FLICK = { k: qn('flicklift', .5), lo: .06, hi: .4 };
  var GSL = B.GSLIDE = { k: qn('gslide', 1.2) };
  var GC = B.GCOVER = { pref: qn('gcover', .25), vr: qn('gvar', 1) > 0, wide: 3 };
  NETP.resetDelay = qn('netreset', 1e9);   // the popped net stays where it lies until the countdown starts
  if (B.GKM && !B.GKM._g107) { B.GKM._g107 = 1; B.GKM.padMul = (B.GKM.padMul != null ? B.GKM.padMul : .55) / GSL.k; }

  var oReset = S.reset, oStep = S.step, oSnap = S.snap, oFace = S.faceoff, oServe = S.serve, oFreeze = S.freeze, oIn = S.input0, oKnock = S.knock, oGm = S.gmStep, oNR = NETP.reset;

  function airT(vz) { var z = .002, h = 1 / 480, t = 0; while (t < 4) { vz -= 3.5 * h; if (vz > 0) vz *= Math.exp(-h * 1.4); z += vz * h; t += h; if (z <= 0) break; } return t; }
  function stat(sim, k, n) { var s = sim.stat = sim.stat || {}; s[k] = (s[k] || 0) + (n == null ? 1 : n); }

  S.reset = function () { var r = oReset.apply(this, arguments); this.sog7 = [0, 0]; this._sgId = 0; this._sgDone = -1; this._sgC = -1; this._sgPf = -1; this.lastSk = null; this.mill = null; this._bl = null; this.hitC = []; this.hitT = []; this.hk = null; this._hkN = 0; this._svT = [[], []]; this._inB = -1; this._inBT = 0; this._gcEp = [null, null]; this._gmS = [0, 0]; NETP.sl = null; return r; };
  S.knock = function (j) { this.hitC = this.hitC || []; this.hitT = this.hitT || []; var c = this.clk || 0; if (c - (this.hitT[j] || -999) > 45) this.hitC[j] = 0; this.hitC[j] = (this.hitC[j] || 0) + 1; this.hitT[j] = c; return oKnock.apply(this, arguments); };

  // ---- 3a. the puck keeps its motion through a whistle
  S.freeze = function () { var hold = this.c >= 0, gk = hold && TR[this.c].k === 'G', v = this.v.slice(), vz = this.vz || 0, z = this.z || 0; var r = oFreeze.apply(this, arguments);
    if (AFT.on && !(this.over >= 0)) { if (hold) { var a = rnd() * 6.283, s = gk ? .02 : .12 + rnd() * .18; this.v = [Math.cos(a) * s, Math.sin(a) * s]; this.vz = 0; this.z = 0; } else { this.v = v; this.vz = vz; this.z = z; this.air = z > 0 || vz > 0; } this.keepPuck = true; }
    return r; };

  // ---- 3b. net slides back during the countdown, players blend to faceoff
  NETP.reset = function (gs) {
    if (NETP._slide && MIL.on) { var a = gs == null ? [0, 1] : [gs]; a.forEach(function (g) { var b = NETP.b[g]; if (b.off) { NETP.sl = NETP.sl || {}; NETP.sl[g] = { f: { dx: b.dx, dy: b.dy, dz: b.dz, pi: b.pi, ro: b.ro, yw: b.yw } }; } else oNR.call(NETP, g); }); return; }
    if (NETP.sl) { if (gs == null) NETP.sl = null; else delete NETP.sl[gs]; }
    return oNR.apply(this, arguments); };
  S.faceoff = function () { var me = this; if (MIL.on) NETP._slide = true; var r; try { r = oFace.apply(this, arguments); } finally { NETP._slide = false; }
    if (MIL.on) { this._bl = { u0: this.u.slice(), o0: this.o.map(function (q) { return [q[0], q[1]]; }) }; if (this.mill) this.mill.ph = 'blend'; for (var i = 0; i < 12; i++) { if (this.dn[i] > 0) this.dn[i] = 0; if (this.ko) this.ko[i] = [0, 0]; if (this.koff) this.koff[i] = 0; } }
    return r; };

  // ---- 1. dot faceoffs: pop from the centre slot, arc onto the dot
  S.serve = function () { var fo = (this.fo || [.5, L / 2]).slice(), ctr = Math.abs(fo[0] - .5) < .01 && Math.abs(fo[1] - L / 2) < .01; var r = oServe.apply(this, arguments);
    if (DOT.on && !ctr && this.srv) { var a = [.5, L / 2], rr = DOT.jit * (.25 + .75 * Math.sqrt(rnd())), th = rnd() * 6.283, b = [cl(fo[0] + Math.cos(th) * rr, .08, .92), cl(fo[1] + Math.sin(th) * rr, .12, L - .12)], vz = 1.15 + .3 * rnd(), T = airT(vz);
      this.p = a.slice(); this.z = .002; this.vz = vz; this.air = true; this.v = [(b[0] - a[0]) / T, (b[1] - a[1]) / T]; this.arc = { a: a, b: b, T: T, t: 0, v: this.v.slice(), sp: (rnd() - .5) * 2 * .5 };
      this.srv[1] = 'arc'; this.srv[3] = Math.round(b[0] * 1000) / 1000; this.srv[4] = Math.round(b[1] * 1000) / 1000; this.srv[5] = 0; stat(this, 'srv_dotarc'); this.dotB = b; }
    return r; };

  // ---- mill
  function projU(i, pt) { var tr = TR[i], best = .5, bd = 9; for (var k = 0; k <= 16; k++) { var u = k / 16, q = B.pos(tr, u), d = Math.hypot(q[0] - pt[0], q[1] - pt[1]); if (d < bd) { bd = d; best = u; } } return best; }
  function mInit(sim) {
    var M = sim.mill = { on: true, ph: 'mill', t: 0, n: [] }; sim.uv = sim.uv || sim.u.map(function () { return 0; }); sim.lu = sim.lu || sim.u.map(function () { return 0; });
    for (var i = 0, n0; i < 12; i++) { var G = TR[i].k === 'G'; M.n[i] = { G: G, u: sim.u[i], uv: sim.uv[i] || 0, tu: sim.u[i], mode: 'drift', mt: .2 + rnd() * 1.2, vmax: (.035 + rnd() * .05) * MIL.k, o: [sim.o[i][0], sim.o[i][1]], ot: [0, 0], ph: rnd() * 6.3, amp: .012 + rnd() * .025, lk: 'puck', la: 0, lt: .1 + rnd() * 1.2, lj: -1, poked: 0, shoved: 0, tc: 0, gd0: rnd() * 2.5, gst: 'stand' }; if (G) { n0 = M.n[i]; if (sim._goalAt != null) { n0.mt = 0; } } } }
  function pickMode(sim, n, i) {
    var r = rnd(), P = sim.p, pq = sim.pp(i), dP = Math.hypot(P[0] - pq[0], P[1] - pq[1]); n.mt = 1.2 + rnd() * 2.8;
    if (n.G) {   // v0.9.114: once the goal is COUNTED the goalie stands (or sits relaxed in a crouch) and drifts off along the crease, looking away, disinterested
      if (sim._goalAt != null) { n.mode = 'chill'; n.gst = r < .55 ? 'stand' : 'crouch'; n.tu = cl(n.u + (rnd() - .5) * .3, .36, .64); n.vmax = .012 + rnd() * .016; n.mt = 2 + rnd() * 3; n.lt = 0; return; }
      n.mode = r < .5 ? 'idle' : 'drift'; n.tu = cl(.5 + (rnd() - .5) * .2, .4, .6); return; }
    if (r < .2) { n.mode = 'drift'; n.tu = cl(n.u + (rnd() - .5) * .45, .08, .92); n.vmax = (.035 + rnd() * .05) * MIL.k; }
    else if (r < .32) n.mode = 'idle';
    else if (r < .42) { n.mode = 'toward'; n.tu = .5; n.vmax = (.025 + rnd() * .03) * MIL.k; }
    else if (r < .54) { n.mode = 'circle'; n.amp = .015 + rnd() * .03; }
    else if (r < .68) { n.mode = 'wander'; n.wv = [(rnd() - .5) * 2 * .045, (rnd() - .5) * 2 * .045]; n.tu = cl(n.u + (rnd() - .5) * .2, .08, .92); n.vmax = (.015 + rnd() * .025) * MIL.k; }
    else if (r < .78) { n.mode = 'sway'; n.amp = .01 + rnd() * .02; n.sw = .5 + rnd() * .8; }
    else if (r < .86) { n.mode = 'pace'; n.tu = cl(n.u + (rnd() < .5 ? -1 : 1) * (.12 + rnd() * .18), .08, .92); n.vmax = (.03 + rnd() * .03) * MIL.k; n.mt = 1.5 + rnd() * 1.5; }
    else if (dP < .6) { n.mode = 'chase'; n.mt = 1 + rnd() * 1.6; }
    else { n.mode = 'drift'; n.tu = cl(n.u + (rnd() - .5) * .3, .08, .92); } }
  function mStep(sim, dt) {
    var M = sim.mill; M.t += dt; var P = sim.p, clk = sim.clk || 0;
    for (var i = 0; i < 12; i++) { var n = M.n[i], tr = TR[i];
      if (sim.dn[i] > 0 || (sim.koff && sim.koff[i])) { n.u = sim.u[i]; n.uv = 0; n.o = [sim.o[i][0], sim.o[i][1]]; n.mode = 'down'; continue; }
      if (n.mode === 'down') { n.mode = 'idle'; n.mt = .5; }
      var pq = sim.pp(i), GE = !n.G && B.GEAR ? B.GEAR.missing(i) : null;
      if (GE && GE.length && !(B.F118 && B.F118.fsfree > 0) && !n.beat && n.mode !== 'gear' && M.t > 1.6 + n.gd0 + (i % 6) * .35 && !(n.gWait && M.t < n.gWait)) { n.mode = 'gear'; n.gi = GE[0]; n.mt = 99; n.gT0 = M.t; n.gBest = null; n.gImp = null; }   // skater who lost gear goes to pick it up
      if (n.mode === 'gear') { var gi = B.GEAR.items[i] && B.GEAR.items[i][n.gi];
        if (!gi || gi.on || gi.x == null) { n.mode = 'idle'; n.mt = .6; n.beat = null; } }
      n.mt -= dt; if (n.mt <= 0) pickMode(sim, n, i);
      var vm = n.vmax;
      if (n.mode === 'gear') { var it = B.GEAR.items[i][n.gi]; if (n.beat) { vm = 0; n.tu = n.u; } else { n.tu = projU(i, [it.x, it.y]); vm = .06 * MIL.k; } }
      if (n.mode === 'idle') n.tu = n.u; else if (n.mode === 'chase') { n.tc -= dt; if (n.tc <= 0) { n.tc = .3; n.tu = projU(i, P); } vm = .08 * MIL.k; }
      if (n.G) { n.tu = n.mode === 'chill' ? cl(n.tu, .36, .64) : cl(n.tu, .4, .6); vm = Math.min(vm, n.mode === 'chill' ? .02 : .03); }
      var hv = cl((n.tu - n.u) * .9, -vm, vm); n.uv += (hv - n.uv) * (1 - Math.exp(-dt * 1.4)); n.u = cl(n.u + n.uv * dt, n.G ? .36 : .06, n.G ? .64 : .94);
      sim.u[i] = n.u; sim.uv[i] = n.uv; sim.lu[i] = n.uv;
      if (!n.G) {   // soft offsets off the rod
        if (n.mode === 'circle') { n.ph += dt * (.6 + (i % 4) * .15); n.ot = [Math.cos(n.ph) * n.amp, Math.sin(n.ph) * n.amp]; }
        else if (n.mode === 'wander') n.ot = n.wv;
        else if (n.mode === 'sway') { n.ph += dt * n.sw; n.ot = [Math.sin(n.ph) * n.amp * 1.6, Math.sin(n.ph * 2) * n.amp * .6]; }
        else if (n.mode === 'gear') { var gt = B.GEAR.items[i][n.gi], gbq = B.pos(tr, n.u), gdx = gt.x - gbq[0], gdy = gt.y - gbq[1], gdm = Math.hypot(gdx, gdy) || 1, gl = Math.min(gdm, 1.6); n.ot = [gdx / gdm * gl, gdy / gdm * gl]; }
        else if (n.mode === 'chase') { var dx = P[0] - pq[0], dy = P[1] - pq[1], dd = Math.hypot(dx, dy) || 1; var e = Math.min(.04, dd * .5); n.ot = dd < .3 ? [dx / dd * e, dy / dd * e] : [0, 0]; }
        else n.ot = [0, 0];
        var k = 1 - Math.exp(-dt * 2.2); n.o[0] += (n.ot[0] - n.o[0]) * k; n.o[1] += (n.ot[1] - n.o[1]) * k;
        var bq = B.pos(tr, n.u), wx = cl(bq[0] + n.o[0], .07, .93), wy = cl(bq[1] + n.o[1], .12, L - .12); n.o[0] = wx - bq[0]; n.o[1] = wy - bq[1]; sim.o[i][0] = n.o[0]; sim.o[i][1] = n.o[1];
        // v0.9.114: start the pickup beat AFTER this frame's pose is written (pq at the top of mStep was stale). Arrive if gd < .06, or if distance stops falling for ~.4 s while under .1; give up cleanly after 6 s.
        if (n.mode === 'gear') {
          if (!n.beat) {
            var gtt = B.GEAR.items[i] && B.GEAR.items[i][n.gi], nowP = sim.pp(i), gd = (gtt && !gtt.on && gtt.x != null) ? Math.hypot(gtt.x - nowP[0], gtt.y - nowP[1]) : 9;
            if (!(gd >= 0)) gd = 9;
            if (n.gT0 == null) n.gT0 = M.t;
            if (n.gBest == null || gd < n.gBest - .002) { n.gBest = gd; n.gImp = M.t; }
            if (gd < .06 || (gd < .1 && n.gImp != null && M.t - n.gImp >= .4)) { n.beat = { t: 0, dur: 1.0, item: n.gi, did: 0 }; sim.ln[i] = .3; stat(sim, 'gearPickup'); }
            else if (M.t - n.gT0 >= 6) { n.mode = 'idle'; n.mt = .8; n.beat = null; n.gWait = M.t + 3; n.gT0 = n.gBest = n.gImp = null; stat(sim, 'gearGive'); }
          }
          if (n.beat) { n.beat.t += dt; if (!n.beat.did && n.beat.t >= .55) { n.beat.did = 1; B.GEAR.pick(i, n.gi); sim.ln[i] = .3; }
            if (n.beat.t >= n.beat.dur) { n.beat = null; n.mode = 'idle'; n.mt = .7; n.gT0 = n.gBest = n.gImp = null; } }
        }
        // one poke at a puck that comes near
        if (MIL.poke > 0 && !n.poked && sim.c < 0 && (sim.z || 0) < .03) { var tp = sim.tip(i), d2 = Math.hypot(tp[0] - P[0], tp[1] - P[1]);
          if (d2 < .085 && rnd() < dt * 3) { n.poked = 1; var px = P[0] - pq[0], py = P[1] - pq[1], pm = Math.hypot(px, py) || 1, s = .3 + rnd() * .35; sim.v[0] += px / pm * s; sim.v[1] += py / pm * s; sim.ln[i] = .3; stat(sim, 'millPoke'); } }
        // a much-hit skater may give an opponent a light shove
        var hc = sim.hitC && (clk - (sim.hitT[i] || -999) < 45) ? sim.hitC[i] || 0 : 0;
        if (MIL.shove > 0 && hc >= MIL.hits && !n.shoved && rnd() < dt * .6) { for (var j = (1 - team(i)) * 6; j < (1 - team(i)) * 6 + 6; j++) { if (TR[j].k === 'G' || sim.dn[j] > 0) continue; var qj = sim.pp(j), sx = qj[0] - pq[0], sy = qj[1] - pq[1], sd = Math.hypot(sx, sy);
            if (sd < .17 && sd > 1e-4) { n.shoved = 1; sim.hitC[i] = 0; var nj = M.n[j]; nj.o[0] += sx / sd * .03; nj.o[1] += sy / sd * .03; n.o[0] -= sx / sd * .008; n.o[1] -= sy / sd * .008; sim.ln[i] = .35; stat(sim, 'millShove'); break; } } }
        // looking around
        n.lt -= dt; if (n.lt <= 0) { var r = rnd(); n.lt = 1 + rnd() * 2.5; if (r < .42) n.lk = 'puck'; else if (r < .68) { n.lk = 'player'; n.lj = Math.floor(rnd() * 12); if (n.lj === i) n.lj = (i + 1) % 12; } else if (r < .88) { n.lk = 'away'; n.la = rnd() * 6.283; } else n.lk = 'fo'; }
        var ta = n.lk === 'puck' ? Math.atan2(P[1] - pq[1], P[0] - pq[0]) : n.lk === 'player' ? (function () { var q = sim.pp(n.lj); return Math.atan2(q[1] - pq[1], q[0] - pq[0]); })() : n.lk === 'fo' ? Math.atan2(L / 2 - pq[1], .5 - pq[0]) : n.la;
        sim.fa[i] += cl(adiff(ta, sim.fa[i]), -2.2 * dt, 2.2 * dt); sim.ang[i] += cl(adiff(ta + Math.sin(M.t * .8 + i) * .25, sim.ang[i]), -3 * dt, 3 * dt); }
      else if (n.mode === 'chill') {   // goalie: disinterested, looks off to the side, tiny foot shuffles via the angle sway
        n.lt -= dt; if (n.lt <= 0) { n.lt = 1.6 + rnd() * 2.6; n.la = (tr.t ? -Math.PI / 2 : Math.PI / 2) + (rnd() < .5 ? -1 : 1) * (.7 + rnd() * .9); }
        sim.fa[i] += cl(adiff(n.la != null ? n.la : sim.fa[i], sim.fa[i]), -1.1 * dt, 1.1 * dt); sim.ang[i] += cl(adiff(sim.fa[i] + Math.sin(M.t * 1.3 + i) * .18, sim.ang[i]), -2 * dt, 2 * dt); } } }
  function bStep(sim, fin) {
    var bl = sim._bl, T = sim.cdL || 1.5, f = fin ? 1 : cl((sim.cdT || 0) / T, 0, 1), s = f * f * f * (f * (f * 6 - 15) + 10), ds = 30 * f * f * (1 - f) * (1 - f) / T; sim.uv = sim.uv || sim.u.map(function () { return 0; }); sim.lu = sim.lu || sim.u.map(function () { return 0; });
    for (var i = 0; i < 12; i++) { var u0 = bl.u0[i], d = .5 - u0; sim.u[i] = u0 + d * s; sim.uv[i] = d * ds; sim.lu[i] = d * ds; if (TR[i].k !== 'G') { sim.o[i][0] = bl.o0[i][0] * (1 - s); sim.o[i][1] = bl.o0[i][1] * (1 - s); } }
    if (NETP.sl) for (var g in NETP.sl) { var b = NETP.b[g], F = NETP.sl[g].f, k = 1 - s; b.dx = F.dx * k; b.dy = F.dy * k; b.dz = F.dz * k; b.pi = F.pi * k; b.ro = F.ro * k; b.yw = F.yw * k; b.vx = b.vy = b.vz = b.vp = b.vr = b.vw = 0; } }

  // ---- 4. shots on goal
  function sogStep(sim, sc0, sc1) {
    var Z = SOG; sim.sog7 = sim.sog7 || [0, 0];
    if (sim.c >= 0 && !sim.pg) { if (sim.c !== sim._sgC) { sim._sgC = sim.c; sim._sgId++; } sim.lastSk = { i: sim.c, t: team(sim.c), g: TR[sim.c].k === 'G' }; } else if (sim.c < 0) sim._sgC = -1;
    if (sim.pf != null && sim.pf >= 0 && sim.pf !== sim._sgPf) { sim._sgPf = sim.pf; sim._sgId++; sim.lastSk = { i: sim.pf, t: team(sim.pf), g: TR[sim.pf].k === 'G' }; } else if (sim.pf === -1) sim._sgPf = -1;
    var sc = sim.sc; if (sc && (sc[0] > sc0 || sc[1] > sc1)) { var tg = sc[0] > sc0 ? 0 : 1; if (sim._sgDone !== sim._sgId || !sim.lastSk || sim.lastSk.t !== tg) { sim.sog7[tg]++; sim._sgDone = sim._sgId; stat(sim, 'sogGoal'); } return; }
    var k = sim.lastSk; if (!Z.on || !k || k.g || sim._sgDone === sim._sgId || sim.c >= 0 || sim.pg || sim.pause > 0 || sim.launch || sim.over >= 0 || sim.inBox >= 0) return;
    var gs = k.t, gl = gs ? L - GY : GY, dn = gs ? 1 : -1, p = sim.p, v = sim.v, vn = v[1] * dn, past = (p[1] - gl) * dn, fd = -past;
    if (vn < Z.minSp || fd < -.01 || (sim.z || 0) > .12) return; var dist = Math.hypot(p[0] - .5, fd); if (dist > Z.r) return;
    var f = Math.max(.005, fd), a = Math.atan2(v[0], vn), aL = Math.atan2(.5 - GW - p[0], f), aR = Math.atan2(.5 + GW - p[0], f), m = Z.fg * Math.PI / 180;
    if (a >= Math.min(aL, aR) - m && a <= Math.max(aL, aR) + m) { sim.sog7[gs]++; sim._sgDone = sim._sgId; stat(sim, 'sogShot'); if (!sim.sogLog) sim.sogLog = []; if (sim.sogLog.length < 400) sim.sogLog.push([+(sim.clk || 0).toFixed(2), gs, +p[0].toFixed(3), +p[1].toFixed(3), +v[0].toFixed(2), +v[1].toFixed(2)]); } }

  S.step = function (dt) {
    var sc0 = this.sc ? this.sc[0] : 0, sc1 = this.sc ? this.sc[1] : 0, gm0 = this.ev, inB0 = this.inBox, cd0 = this.cdOn && !this.pg;
    var r = oStep.apply(this, arguments);
    if (dt > 0 && cd0 && !this.cdOn && this._bl && MIL.on && !this.ft) { bStep(this, true); this._bl = null; }
    if (!(dt > 0) || this.ft) return r;
    if (this.pg && MIL.on && !(this.over >= 0)) { if (!this.mill || this.mill.ph !== 'mill') mInit(this); mStep(this, dt); }
    else if (this.cdOn && !this.pg && this._bl && MIL.on) { bStep(this); }
    else if (!this.pg && !this.cdOn && this.mill && this.mill.ph === 'blend' && (this.pause <= 0)) { this.mill.ph = 'live'; this._bl = null; }
    try { sogStep(this, sc0, sc1); } catch (e) { if (!S._sgE) { S._sgE = 1; if (typeof console !== 'undefined') console.error('[v09107 sog]', e); } }
    // highlight candidates
    var clk = this.clk || 0;
    if (this.inBox >= 0) { this._inB = this.inBox; this._inBT = this._inBT || clk; } else if (this._inB >= 0) { var sc = this.sc[0] + this.sc[1]; if (sc === sc0 + sc1 && !this.pg && clk - this._inBT < 3) { this.hk = [(this._hkN = ((this._hkN || 0) + 1) % 1000), 'netkiss']; stat(this, 'hlNetkiss'); } this._inB = -1; this._inBT = 0; }
    if (this.ev !== gm0 && (this.ev === 'save' || this.ev === 'glove' || this.ev === 'padsave')) { var gt = this.p[1] < L / 2 ? 0 : 1, a = this._svT[gt] = (this._svT[gt] || []).filter(function (x) { return clk - x < 2.5; }); a.push(clk); if (a.length >= 3) { this.hk = [(this._hkN = ((this._hkN || 0) + 1) % 1000), 'flurry']; stat(this, 'hlFlurry'); this._svT[gt] = []; } }
    return r; };

  // ---- 6/7. scramble taps, flick lift
  S.input0 = function (team0, m, hand, allow) {
    if (m && m.t === 'tap' && SCR.k !== 1 && B.TAP && !this.pg && this.c < 0) { var p = this.p, near = false; for (var gs = 0; gs < 2; gs++) { var gl = gs ? L - GY : GY; if (Math.hypot(p[0] - .5, p[1] - gl) < SCR.r) near = true; }
      if (near) { var pr0 = B.TAP.pr; B.TAP.pr = pr0 * SCR.k; try { return oIn.call(this, team0, m, hand, allow); } finally { B.TAP.pr = pr0; } } }
    if (m && m.t === 'flick' && FLK.k > 0 && this.c >= 0 && this.team(this.c) === team0 && this.pause <= 0) { var r0 = oIn.call(this, team0, m, hand, allow);
      if (this.c < 0) { var len = m.len != null ? m.len : .16, f = cl(1 - (len - FLK.lo) / (FLK.hi - FLK.lo), 0, 1), sp = Math.hypot(this.v[0], this.v[1]), fac = cl(1 + FLK.k * (.22 * (1 - f) - .1 * f), .8, 1.35), sp2 = Math.min(3.9, sp * fac), lift = 1 + FLK.k * f * (.7 + .6 * rnd());
        if (sp > 1e-6) { this.v[0] *= sp2 / sp; this.v[1] *= sp2 / sp; } this.vz = (this.vz || 0) * (.15 + .85 * f) * lift; if (f > .2) this.air = true; stat(this, f > .5 ? 'flickShort' : 'flickLong'); this._flk = [len, f, this.vz]; }
      return r0; }
    return oIn.call(this, team0, m, hand, allow); };

  // ---- 11. cover only to capture; block variants are the primary low-shot response
  S.gmStep = function (dt) { var prev = this.gm ? [this.gm[0][2], this.gm[1][2]] : [-1, -1], pm = this.gm ? [this.gm[0][0], this.gm[1][0]] : [-1, -1], pv = this.gm ? [this.gm[0][3], this.gm[1][3]] : [-1, -1]; oGm.apply(this, arguments); if (!this.gm) return; var clk = this.clk || 0; this._gv = this._gv || [null, null];
    for (var t = 0; t < 2; t++) { var cur = this.gm[t]; if (cur[2] === prev[t]) continue; var m = cur[0], g = t * 6, G = this.pp(g), tx = cur[1], vv = null;
      if (GC.vr) {
        if (m === 5 && this.c !== g) { var ep = this._gcEp[t]; if (!ep || clk > ep.until) ep = this._gcEp[t] = { allow: rnd() < GC.pref, until: clk + 1.5 }; if (!ep.allow) m = 8; }
        else if ((m === 2 || m === 3 || m === 4) && this.c < 0 && (this.z || 0) < .03 && (this.vz || 0) < .5 && Math.abs(tx - G[0]) < E.R * GC.wide) m = 8;
        if (m === 8) { var gv = this._gv[t]; if (gv && clk - gv.t < 1.2) vv = gv.v; else { var off = Math.abs(tx - G[0]); vv = off < E.R * .55 ? 0 : off < E.R * 1.6 ? 1 : 2; if (rnd() < .2) vv = Math.max(0, vv - 1); this._gv[t] = { v: vv, t: clk }; }
          this.gm[t] = [8, cur[1], cur[2], vv, tx >= G[0] ? 1 : -1]; }
        else if (m !== cur[0]) this.gm[t] = [m, cur[1], cur[2]]; }
      if (m !== pm[t] || (m === 8 && vv !== pv[t])) { var key = m === 5 ? (this.c === g ? 'gm5hold' : 'gm5cap') : m === 8 && GC.vr ? 'gm8v' + vv : 'gm' + m; stat(this, key); if (cur[0] === 5 && m === 8) stat(this, 'coverToBlock'); } } };

  S.snap = function () { var o = oSnap.apply(this, arguments); o.sg7 = this.sog7 ? this.sog7.slice() : null; o.hk = this.hk || null; var M = this.mill; o.ml = M && M.ph === 'mill' && M.n ? M.n.map(function (n) { return [n.mode, n.lk, Math.round(n.u * 1000) / 1000]; }) : null; o.dotb = this.dotB || null; return o; };
  B.Mill = { get: function (sim) { return sim && sim.mill ? sim.mill : null; } };
})();

/* v0.9.108 centre breakaway shooting (human-controlled centre only; AI and wingers unchanged, winger one-timers untouched)
   - facing: centre carrying stays within ?ctrface (deg, 22) of facing the goalie
   - spring axis: the carried puck lags / leads along his line with his speed (?ctrspr, .035)
   - release: short quick flick = snappy straight zero-spin wrist shot (+?ctrsnap 22%); long flick = harder (+12%) but chaotic (?ctrchaos .09 rad + random spin)
     pull back along his line before release = slapshot wind-up (+?ctrwind 30% at full wind-up, more lift); blends with the wrist/chaos mix
   - lateral offset of the puck from his line = C-curve with twist (?ctrcurve 1); near centre = straight
   - D -> C pass arrives CHARGED (gold glow in the view); charge grows as he moves with it (?ctrchgg) and feeds shot power (+?ctrchg 5% per level, max 3 levels) */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis, B = root.Bubble; if (!B || !B.Sim) return; var S = B.Sim.prototype, TR = B.TR, G = B.GEO || {}, L = B.L || G.L || 2, GY = B.GY || G.GY, R = G.R || .03;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : ''; function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var CS = B.CTRS = { on: qn('ctrshot', 1) > 0, face: qn('ctrface', 22), spr: qn('ctrspr', .035), snap: qn('ctrsnap', .22), chaos: qn('ctrchaos', .09), wind: qn('ctrwind', .30), curve: qn('ctrcurve', 1), chg: qn('ctrchg', 0), chgG: qn('ctrchgg', 2.5), cap: qn('ctrcap', 4.1), log: [] };
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; } var rnd = function () { return Math.random(); };
  function gyOf(t) { return t ? L - GY : GY; }
  function isHumC(sim, i) { return i >= 0 && TR[i].k === 'C' && sim.ai && !sim.ai[sim.team(i)]; }
  var oCarry = S.carryPos; S.carryPos = function () { var p = oCarry.apply(this, arguments), i = this.c; if (!CS.on || !isHumC(this, i) || !this._ch) return p;
    var vy = this._ch.vy || 0; return [p[0], p[1] - cl(vy * CS.spr, -2 * R, 2 * R)]; };   // lags behind / leads with his speed along the line
  var oStep = S.step; S.step = function (dt) { var c0 = this._pc108 != null ? this._pc108 : this.c, r = oStep.apply(this, arguments); if (!(dt > 0) || !CS.on) return r; var i = this.c; this._pc108 = i;
    if (i >= 0 && i !== c0) { var ch = null; if (TR[i].k === 'C' && this._lh != null && this._lh >= 0 && TR[this._lh].k === 'D' && this.team(this._lh) === this.team(i) && (this.clk || 0) - (this._lhT || 0) < 2.5) ch = 1; this._chg = ch ? { i: i, v: 1, last: this.pp(i) } : null; this._ch = null; }
    if (i >= 0) { this._lh = i; this._lhT = this.clk || 0; }
    if (i >= 0 && this._chg && this._chg.i === i) { var q = this.pp(i), d = Math.hypot(q[0] - this._chg.last[0], q[1] - this._chg.last[1]); this._chg.v = Math.min(3, this._chg.v + d * CS.chgG); this._chg.last = q; }
    else if (i < 0 && this._chg && !this._chgF) this._chg = null;
    if (this._chgF) { this._chgF.t -= dt; if (this._chgF.t <= 0) this._chgF = null; }
    if (isHumC(this, i)) { var P = this.pp(i), h = this._ch = this._ch || { hist: [] }, t = this.team(i), dyg = gyOf(t) > L / 2 ? 1 : -1; h.hist.push([this.clk || 0, P[1] * dyg]); while (h.hist.length && (this.clk || 0) - h.hist[0][0] > .6) h.hist.shift(); var n = h.hist.length; h.vy = n > 1 ? (h.hist[n - 1][1] - h.hist[Math.max(0, n - 4)][1]) / Math.max(1e-3, h.hist[n - 1][0] - h.hist[Math.max(0, n - 4)][0]) * dyg : 0;
      if (this.ang) { var ga = Math.atan2(gyOf(t) - P[1], .5 - P[0]), d2 = Math.atan2(Math.sin(this.ang[i] - ga), Math.cos(this.ang[i] - ga)), m = CS.face * Math.PI / 180; if (Math.abs(d2) > m) this.ang[i] = ga + (d2 > 0 ? m : -m); } }
    // C-curve on a released centre shot
    var cc = this._cc; if (cc) { cc.t += dt; if (this.c >= 0 || this.pg || cc.t > cc.T) this._cc = null; else { var v = this.v, sp = Math.hypot(v[0], v[1]); if (sp > .2) { var a = cc.k * sp * dt, nx = -v[1] / sp, ny = v[0] / sp; v[0] += nx * a; v[1] += ny * a; var s2 = Math.hypot(v[0], v[1]); v[0] *= sp / s2; v[1] *= sp / s2; } } }
    return r; };
  var oIn = S.input0; S.input0 = function (team0, m, hand, allow) {
    if (!(CS.on && m && m.t === 'flick' && this.c >= 0 && isHumC(this, this.c) && this.team(this.c) === team0 && this.pause <= 0)) return oIn.apply(this, arguments);
    var i = this.c, P = this.pp(i), t = this.team(i), gy = gyOf(t), dyg = gy > L / 2 ? 1 : -1, cp = this.carryPos(), h = this._ch || { hist: [] };
    var best = -1e9; h.hist.forEach(function (e) { if (e[1] > best) best = e[1]; }); var wind = h.hist.length ? cl((best - P[1] * dyg) / .12, 0, 1) : 0;   // pulled back along his line in the last .6 s
    var gx = .5 - P[0], gyd = gy - P[1], gl = Math.hypot(gx, gyd) || 1, lat = cl(((cp[0] - P[0]) * (-gyd / gl) + (cp[1] - P[1]) * (gx / gl)) / (3 * R), -1, 1);
    var len = m.len != null ? m.len : .16, f = cl(1 - (len - .06) / .34, 0, 1), chg = this._chg && this._chg.i === i ? this._chg.v : 0;
    var r0 = oIn.apply(this, arguments); if (this.c >= 0 || this.c === i) return r0;   // no release (pass kept etc.)
    var v = this.v, sp = Math.hypot(v[0], v[1]); if (sp < 1e-4) return r0; var dirTo = Math.atan2(gyd, gx), a0 = Math.atan2(v[1], v[0]), toGoal = Math.abs(Math.atan2(Math.sin(a0 - dirTo), Math.cos(a0 - dirTo))) < .6;
    if (!toGoal) { if (chg) { this._chgF = null; this._chg = null; } return r0; }
    var mul = (1 + CS.snap * f + .12 * (1 - f)) * (1 + CS.wind * wind) * (1 + CS.chg * chg), jit = (1 - f) * (1 - .5 * wind) * CS.chaos * (rnd() * 2 - 1), a1 = a0 + jit - lat * .12 * CS.curve, sp2 = Math.min(CS.cap, sp * mul);
    v[0] = Math.cos(a1) * sp2; v[1] = Math.sin(a1) * sp2;
    this.vz = (this.vz || 0) * (f > .6 ? .5 : 1);
    var spinK = Math.abs(lat) * CS.curve; this.pw = [ (1 - f) * (rnd() - .5) * 24, (1 - f) * (rnd() - .5) * 12, 28 * lat * CS.curve ]; if (f > .7 && spinK < .25) this.pw = [0, 0, 0];   // snappy wrist: zero spin
    if (Math.abs(lat) > .15 && CS.curve > 0) this._cc = { t: 0, T: 1.1, k: 0 };
    if (this._cc) { var side = Math.atan2(Math.sin(a1 - dirTo), Math.cos(a1 - dirTo)); this._cc.k = -Math.sign(side || lat) * Math.abs(lat) * .9 * CS.curve; }   // bend back toward the aim line: a C
    if (chg) { this._chgF = { t: .6, v: chg }; this._chg = null; }
    var st = this.stat = this.stat || {}; st.ctrShot = (st.ctrShot || 0) + 1; if (CS.log.length < 200) CS.log.push({ f: +f.toFixed(2), wind: +wind.toFixed(2), lat: +lat.toFixed(2), chg: +chg.toFixed(2), sp0: +sp.toFixed(2), sp: +sp2.toFixed(2), pw: this.pw.map(function (x) { return Math.round(x); }), jit: +jit.toFixed(3), cc: this._cc ? +this._cc.k.toFixed(2) : 0 });
    return r0; };
  var oSnap = S.snap; S.snap = function () { var o = oSnap.apply(this, arguments); o.chg = this._chg ? Math.round(this._chg.v * 100) / 100 : this._chgF ? Math.round(this._chgF.v * this._chgF.t / .6 * 100) / 100 : 0; return o; };
})();

/* v0.9.114: human-centre carry (~2.8 body widths, ctrlat 3.6, +10% body slide off the peg). Along-line
   spring unchanged. Released shots inherit spring / lateral velocity; lift, raw-flick aim, spring spin. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis, B = root.Bubble; if (!B || !B.Sim) return;
  var S = B.Sim.prototype, TR = B.TR, G = B.GEO || {}, L = B.L || G.L || 2, GY = B.GY || G.GY || .128, R = (G.R || .034), PR0 = B.PR0 || .0176, SL = B.SL || .25;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function gyOf(t) { return t ? L - GY : GY; }
  function isHumC(sim, i) { return i >= 0 && TR[i] && TR[i].k === 'C' && sim.ai && !sim.ai[sim.team(i)]; }
  function trackPos(tr, u) {
    if (!tr || !tr.p || !tr.cum) return [0.5, L / 2];
    var s = cl(u, 0, 1) * tr.len;
    for (var j = 1; j < tr.p.length; j++) if (s <= tr.cum[j] || j === tr.p.length - 1) {
      var a = tr.p[j - 1], b = tr.p[j], f = (s - tr.cum[j - 1]) / ((tr.cum[j] - tr.cum[j - 1]) || 1);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    return tr.p[0];
  }
  function WK() { var f = B.F117; return f && f.whipk != null ? f.whipk : 1; }   // v0.9.117 whip range scale (1 = v0.9.116)
  var CTRW = B.CTRW || (B.CTRW = {});
  CTRW.lat = qn('ctrlat', CTRW.lat != null ? CTRW.lat : 3.6);
  CTRW.kH = qn('ctrwmax', CTRW.kH != null ? CTRW.kH : 2.8);
  CTRW.slide = qn('ctrslide', CTRW.slide != null ? CTRW.slide : 1.10);
  var CS = B.CTRS || (B.CTRS = {});
  CS.spk = qn('ctrspk', CS.spk != null ? CS.spk : 120);
  CS.spd = qn('ctrspd', CS.spd != null ? CS.spd : 9);
  if (CS.spr == null) CS.spr = qn('ctrspr', .035);

  function restCarry(sim, i) {
    var P = sim.pp(i), a = sim.ang[i], d = R * .5 + (TR[i].sl || 1) * SL * .75 + PR0 * .9;
    var x = P[0] + Math.cos(a) * d, y = P[1] + Math.sin(a) * d;
    var t = sim.team(i), gy = gyOf(t), peg = trackPos(TR[i], sim.u[i]);
    var tx = .5 - peg[0], ty = gy - peg[1], tl = Math.hypot(tx, ty) || 1, rx = -ty / tl, ry = tx / tl;
    var src = (sim.fg && sim.fg(i)) || P;
    var off = (src[0] - peg[0]) * rx + (src[1] - peg[1]) * ry;
    var maxW = (CTRW.kH != null ? CTRW.kH : 2.8) * (2 * R) * WK();
    var lat = (CTRW.lat != null ? CTRW.lat : 3.6) * WK();
    var lag = sim._cwL, plat = P[0] * rx + P[1] * ry, lead = (lag && lag.i === i) ? (plat - lag.s) : 0;
    var extra = cl(off * lat + lead * lat, -maxW, maxW);
    x += rx * extra; y += ry * extra;
    sim._cwE = [rx * extra, ry * extra]; sim._cwB = [P[0] + Math.cos(a) * d, P[1] + Math.sin(a) * d];
    return [x, y];
  }

  var oCarry = S.carryPos;
  S.carryPos = function () {
    var i = this.c;
    if (!isHumC(this, i)) return oCarry.apply(this, arguments);
    var rest = restCarry(this, i), t = this.team(i), P = this.pp(i), gy = gyOf(t);
    var gx = .5 - P[0], gyd = gy - P[1], gl = Math.hypot(gx, gyd) || 1, lx = gx / gl, ly = gyd / gl;
    var sp = this._csp;
    if (!sp || sp.i !== i) { this._csp = sp = { i: i, s: 0, v: 0, rest: rest.slice(), wv: [0, 0] }; return rest; }
    var k = CS.spk || 0, spr = CS.spr != null ? CS.spr : .035;
    var maxS = Math.max(2 * R, spr * 6) * WK();
    var s = cl(sp.s, -maxS, maxS);
    return [rest[0] + lx * s, rest[1] + ly * s];
  };

  var oStep = S.step;
  S.step = function (dt) {
    var i0 = this.c, hum = isHumC(this, i0);
    if (hum && dt > 0) {
      dt = Math.min(.05, dt);
      var Ppre = this.pp(i0), tpre = this.team(i0), gypre = gyOf(tpre), pegpre = trackPos(TR[i0], this.u[i0]);
      var txp = .5 - pegpre[0], typ = gypre - pegpre[1], tlp = Math.hypot(txp, typ) || 1, rxp = -typ / tlp, ryp = txp / tlp;
      var plat = Ppre[0] * rxp + Ppre[1] * ryp;
      if (!this._cwL || this._cwL.i !== i0) this._cwL = { i: i0, s: plat };
      else this._cwL.s += (plat - this._cwL.s) * (1 - Math.exp(-dt * 3.2));
      var rest = restCarry(this, i0), t = this.team(i0), P = this.pp(i0), gy = gyOf(t);
      var gx = .5 - P[0], gyd = gy - P[1], gl = Math.hypot(gx, gyd) || 1, lx = gx / gl, ly = gyd / gl;
      var sp = this._csp;
      if (!sp || sp.i !== i0) sp = this._csp = { i: i0, s: 0, v: 0, rest: rest.slice(), wr: [0, 0], wv: [0, 0] };
      var wr = [(rest[0] - sp.rest[0]) / dt, (rest[1] - sp.rest[1]) / dt];
      var wa = sp.wr ? [(wr[0] - sp.wr[0]) / dt, (wr[1] - sp.wr[1]) / dt] : [0, 0];
      var k = CS.spk || 0, dmp = CS.spd != null ? CS.spd : 9;
      var restA = (wa[0] * lx + wa[1] * ly) * WK();
      if (k > 0) { sp.v += (-k * sp.s - dmp * sp.v - restA) * dt; sp.s += sp.v * dt; }
      else { sp.s = 0; sp.v = 0; }
      var spr = CS.spr != null ? CS.spr : .035, maxS = Math.max(2 * R, spr * 6) * WK();
      if (sp.s > maxS) { sp.s = maxS; if (sp.v > 0) sp.v = 0; }
      if (sp.s < -maxS) { sp.s = -maxS; if (sp.v < 0) sp.v = 0; }
      sp.rest = rest; sp.wr = wr;
      sp.wv = [wr[0] + lx * sp.v, wr[1] + ly * sp.v];
    } else if (!hum) this._csp = null;
    return oStep.apply(this, arguments);
  };

  var oIn = S.input0;
  S.input0 = function (team0, m, hand, allow) {
    var c0 = this.c, wv = this._csp && this._csp.wv && this._csp.wv.slice();
    var r = oIn.apply(this, arguments);
    if (c0 >= 0 && this.c < 0 && wv && isHumC(this, c0)) {
      this.v = this.v || [0, 0];
      this.v[0] += wv[0]; this.v[1] += wv[1];
    }
    if (this.c < 0) { this._csp = null; this._cwL = null; }
    return r;
  };
})();

/* v0.9.114 grab-offset decay (not the game centre), noticeably bigger taps, faster loose-puck grab growth,
   extra friction after a slow loose puck (~1 s), grabRange() for the faint ring. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis, B = root.Bubble; if (!B || !B.Sim) return;
  var S = B.Sim.prototype, TR = B.TR, G = B.GEO || {}, L = B.L || G.L || 2, R = (G.R || .034), REACH = .055;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function has(k) { return new RegExp('[?&]' + k + '=').test(Q); }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }

  if (B.TAP && !has('tapr')) B.TAP.pr = .20;
  if (B.TAPSCR && !has('tapscr')) B.TAPSCR.k = 2.05;
  if (B.LG && !has('lrate')) B.LG.rate = 4.6;

  var GCD = B.GCD = { max: qn('gcdmax', .5), rate: qn('gcdrate', 6), back: qn('gcdback', 90) };
  var LD = B.LDRIFT = { k: qn('ldrift', 2.4), t: qn('ldriftt', 1) };

  function capD() { return REACH + (GCD.max != null ? GCD.max : .5) * 2 * R; }
  function capVec(dx, dy, m) { var d = Math.hypot(dx, dy); if (d > m && d > 1e-9) { var k = m / d; return [dx * k, dy * k]; } return [dx, dy]; }

  S.ctrl = function (i) {
    var F = this.fg(i); if (!F) return null;
    var g = this.gcd && this.gcd[i]; if (!g) return F;
    return [F[0] - g[0], F[1] - g[1]];
  };

  S.grabRange = function () {
    var LG = B.LG, GR = B.GR || { k: 1.2 }, base = .30, sp = Math.hypot((this.v && this.v[0]) || 0, (this.v && this.v[1]) || 0);
    if (!LG) return base * (GR.k || 1);
    var slow = Math.pow(Math.max(0, 1 - sp / (LG.v || 1.5)), 1.2);
    if (slow < .001) return base * (GR.k || 1);
    var lt = this.lt || 0, ramp = 1 - Math.exp(-(LG.rate || 2.8) * lt);
    var mul = 1 + slow * (((LG.slow || 1.8) - 1) * ramp + (LG.time || .45) * lt);
    return base * Math.min(LG.cap || 2.5, Math.max(1, mul)) * (GR.k || 1);
  };

  var oStep = S.step;
  S.step = function (dt) {
    dt = dt || 0;
    this.gcd = this.gcd || TR.map(function () { return [0, 0]; });
    this._gcdH = this._gcdH || TR.map(function () { return 0; });
    var cap = capD();
    for (var i = 0; i < 12; i++) {
      if (!TR[i] || TR[i].k === 'G') continue;
      var g = this.gcd[i] || (this.gcd[i] = [0, 0]), F = this.fg(i);
      if (F && this.pause <= 0 && !this.pg) {
        var P = this.pp(i);
        if (!this._gcdH[i]) {
          var off = capVec(F[0] - P[0], F[1] - P[1], cap);
          g[0] = off[0]; g[1] = off[1];
        } else if (dt > 0) {
          var k = Math.exp(-dt * (GCD.rate || 6));
          g[0] *= k; g[1] *= k;
          if (Math.hypot(g[0], g[1]) < 1e-4) { g[0] = 0; g[1] = 0; }
        }
        this._gcdH[i] = 1;
      } else {
        this._gcdH[i] = 0;
        if (dt > 0 && (g[0] || g[1])) {
          var kb = Math.exp(-dt * (GCD.back || 90));
          g[0] *= kb; g[1] *= kb;
          if (Math.hypot(g[0], g[1]) < 1e-4) { g[0] = 0; g[1] = 0; }
        }
      }
    }
    var r3 = B._r3;
    if (this.pg && r3 && r3.rep && r3.rep.goalSeq && this.pause > 0 && this.pause <= 2.2) this.pause = 2.2;
    var r = oStep.apply(this, arguments);
    if (this.c < 0 && !this.pg && !this.air && !(this.pause > 0) && (this.z || 0) < .016 && !(this.inBox >= 0) && (this.lt || 0) >= (LD.t || 1) && LD.k > 0) {
      var sp = Math.hypot(this.v[0], this.v[1]);
      if (sp < 1) { var f = Math.exp(-LD.k * (dt || 0)); this.v[0] *= f; this.v[1] *= f; }
    }
    return r;
  };

  if (B.PV) {
    if (!has('popv')) B.PV.popv = 1.18;
    if (!has('popint')) B.PV.popint = 1.18;
  }
  var oIn = S.input0;
  S.input0 = function (team, m, hand, allow) {
    var r3 = B._r3;
    if (m && (m.t === 'tap' || m.t === 'skip') && r3 && r3.rep && r3.rep.goalSeq && r3.rep.phase !== 'back') {
      if (r3.beginGoalFlyback) r3.beginGoalFlyback();
      return;
    }
    return oIn.apply(this, arguments);
  };
})();

/* v0.9.114 (t2354u–t2359u): bounce fall-off, re-grab helpers, spring-axis lift,
   raw-flick aim assist, spring-offset spin. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis, B = root.Bubble;
  if (!B || !B.Sim) return;
  var S = B.Sim.prototype, TR = B.TR, G = B.GEO || {}, L = B.L || G.L || 2, GY = B.GY || G.GY || .128, R = G.R || .034;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function adiff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
  function gyOf(t) { return t ? L - GY : GY; }
  function isHum(sim, i) { return i >= 0 && sim.ai && !sim.ai[sim.team(i)]; }
  function isHumC(sim, i) { return isHum(sim, i) && TR[i] && TR[i].k === 'C'; }

  // ---- bounce restitution fall-off
  var BF = B.BNCFALL = {
    k: qn('bncfall', 1),
    all: qn('bncall', 0),   // 0 = fall-off ONLY on pucks launched by the human centre's spring shot (tagged on release, cleared on any stick touch / possession / reset)
    reset: qn('bncreset', .5),
    post: qn('bncpost', 1) > 0,
    steps: [.05, .10, .15, .20, .30, .40, .50],
    floor: .15
  };
  S.bncReset = function () { this._bncN = 0; this._bncRem = 1; this._bncT = 0; this._sprTag = 0; };
  S.bncE = function (kind, e0) {
    e0 = e0 != null ? e0 : 1;
    if (!(BF.k > 0)) return e0;
    if (!(BF.all > 0) && !this._sprTag) return e0;
    if (BF.post && (kind === 'post' || kind === 'bar')) return e0;
    var now = this.clk || 0;
    if (this._bncT == null || (now - this._bncT) > (BF.reset || .5)) { this._bncN = 0; this._bncRem = 1; }
    var steps = BF.steps, i = Math.min(this._bncN || 0, steps.length - 1);
    var cut = Math.min(.85, steps[i] * BF.k);
    this._bncRem = (this._bncRem != null ? this._bncRem : 1) * (1 - cut);
    if (this._bncRem < BF.floor) this._bncRem = BF.floor;
    this._bncN = (this._bncN || 0) + 1;
    this._bncT = now;
    var e = e0 * this._bncRem;
    var flo = Math.max(.12, e0 * .20);
    if (e < flo) e = flo;
    var st = this.stat = this.stat || {};
    st.bncFall = (st.bncFall || 0) + 1;
    st.bncRem = this._bncRem;
    return e;
  };

  // ---- re-grab: natural (unstretched) body centre
  B.REGRAB = { nat: qn('regrabnat', 1) > 0 };
  B.natCentre = function (st, i) {
    if (!st || i == null || i < 0 || !TR || !TR[i] || !st.u) return null;
    return B.pos ? B.pos(TR[i], st.u[i]) : null;   // b2 hotfix: pos is private to the main sim closure
  };
  B.pickTeammate = function (st, w, team, allow, opts) {
    var best = -1, bd = 9, n = (TR && TR.length) || 12;
    var useNat = !(opts && opts.nat === 0) && B.REGRAB && B.REGRAB.nat;
    var incG = opts && opts.incGoalie;
    function allowed(i) {
      if (!allow) return true;
      if (Object.prototype.toString.call(allow) === '[object Array]') return allow.indexOf(i) >= 0;
      return !!allow[i];
    }
    for (var i = 0; i < n; i++) {
      if (!allowed(i)) continue;
      if (team != null && ((i < 6) ? 0 : 1) !== team) continue;
      if (!incG && TR[i] && TR[i].k === 'G') continue;
      var q;
      if (useNat && B.natCentre) q = B.natCentre(st, i);
      else if (st && st.o && st.o[i] && B.pos) { var p0 = B.pos(TR[i], st.u[i]); q = [p0[0] + st.o[i][0], p0[1] + st.o[i][1]]; }
      else if (st && st.pp && st.pp[i]) q = st.pp[i];
      if (!q) continue;
      var d = Math.hypot(w[0] - q[0], w[1] - q[1]);
      if (d < bd) { bd = d; best = i; }
    }
    return { i: best, d: bd };
  };

  // ---- aim assist (raw flick + cone)
  var AIM = B.AIM = {
    cone: qn('aimcone', 20),
    max: qn('aimmax', 10)
  };
  S.openNetAim = function (cp, t) {
    if (this.lane) {
      var ln = this.lane(cp, t);
      if (ln && ln[0] != null) return { dir: [ln[0], ln[1]], pt: ln[3], open: ln[2] };
    }
    var gy = gyOf(t), dx = .5 - cp[0], dy = gy - cp[1], l = Math.hypot(dx, dy) || 1;
    return { dir: [dx / l, dy / l], pt: [.5, gy], open: 1 };
  };
  S.aimCorrect = function (dir, cp, t) {
    var cone = (AIM.cone || 0) * Math.PI / 180, maxc = (AIM.max || 0) * Math.PI / 180;
    var a0 = Math.atan2(dir[1], dir[0]);
    if (!(cone > 0) || !(maxc > 0) || !dir) return { dir: dir, corr: 0, a0: a0 };
    var open = this.openNetAim(cp, t);
    var a1 = Math.atan2(open.dir[1], open.dir[0]);
    var d = adiff(a1, a0), ad = Math.abs(d);
    if (!(ad < cone)) return { dir: [dir[0], dir[1]], corr: 0, a0: a0, open: open, ad: ad };
    var u = 1 - ad / cone;
    u = u * u * (3 - 2 * u);
    var corr = (d === 0 ? 0 : (d > 0 ? 1 : -1)) * Math.min(maxc, ad) * u;
    var a = a0 + corr;
    return { dir: [Math.cos(a), Math.sin(a)], corr: corr, a0: a0, open: open, ad: ad };
  };

  // ---- spring-axis lift (human centre)
  var LF = B.CTRLIFT = {
    k: qn('ctrlift', 1),
    max: qn('ctrliftmax', .034),
    flat: qn('ctrflat', .10)
  };
  S.applyCtrLift = function (s0, team) {
    if (!(LF.k > 0) || s0 == null) return;
    var spr = (B.CTRS && B.CTRS.spr != null) ? B.CTRS.spr : .035;
    var maxS = Math.max(2 * R, spr * 6) || .21;
    var sp = Math.hypot(this.v[0], this.v[1]) || 1e-6;
    var t = team;
    if (t == null && this._lh != null && this.team) t = this.team(this._lh);
    if (t == null) t = 0;
    var gy = gyOf(t), dist = Math.abs((this.p ? this.p[1] : 0) - gy);
    var fly = Math.max(.08, Math.min(1.6, dist / sp));
    var st = this.stat = this.stat || {};
    if (s0 < 0) {
      var back = cl(-s0 / maxS, 0, 1);
      var zWant = LF.k * back * LF.max;
      var g = 3.5, z0 = this.z || 0, vz0 = this.vz || 0;
      var zExp = z0 + vz0 * fly - .5 * g * fly * fly;
      var need = zWant - zExp;
      this.vz = vz0 + need / fly;
      if (zWant > .01) this.air = true;
      st.ctrLift = (st.ctrLift || 0) + 1;
      st.ctrLiftZ = zWant;
      st.ctrLiftS = s0;
    } else {
      var fwd = cl(s0 / maxS, 0, 1);
      this.vz = (this.vz || 0) * (1 - .55 * LF.k * (0.35 + .65 * fwd));
      var bonus = LF.flat * LF.k * (0.35 + .65 * fwd);
      if (bonus > 0) { this.v[0] *= 1 + bonus; this.v[1] *= 1 + bonus; }
      st.ctrFlat = (st.ctrFlat || 0) + 1;
      st.ctrLiftS = s0;
    }
  };

  // ---- spring-offset spin
  var SPN = B.SPRSPIN = { k: qn('sprspin', .3) };
  S.applySprSpin = function (thumb, puck, dir) {
    if (!(SPN.k > 0) || !thumb || !puck) return;
    var ox = puck[0] - thumb[0], oy = puck[1] - thumb[1];
    var mag = Math.hypot(ox, oy);
    if (mag < 1e-6) return;
    var sp = Math.hypot(dir[0], dir[1]) || 1;
    var nx = -dir[1] / sp, ny = dir[0] / sp;
    var side = ox * nx + oy * ny;
    var k = SPN.k;
    this.pw = this.pw || [0, 0, 0];
    this.pw[0] += 6 * mag * k * (side >= 0 ? 1 : -1);
    this.pw[1] += 3 * mag * k;
    this.pw[2] += 18 * side * k;
    var ck = -Math.sign(side || 1) * Math.min(.55, Math.abs(side) * 2.2) * k * .45;
    if (Math.abs(ck) > .02) {
      if (!this._cc) this._cc = { t: 0, T: 1.0, k: 0 };
      this._cc.k = (this._cc.k || 0) + ck;
    }
    this._sprLast = { side: side, mag: mag };
    var st = this.stat = this.stat || {};
    st.sprSpin = (st.sprSpin || 0) + 1;
    st.sprSide = side;
    st.sprMag = mag;
  };

  // possession / catch resets bounce fall-off (not bump-only touch())
  var oStep = S.step;
  S.step = function (dt) {
    if (this.c >= 0) this.bncReset();
    return oStep.apply(this, arguments);
  };

  function flushRel112(sim) {
    var rel = sim._rel112;
    if (rel && sim.c < 0) {
      if (rel.s0 != null && rel.lift !== 0) sim.applyCtrLift(rel.s0, rel.team);
      if (rel.thumb && rel.puck && rel.spin !== 0) sim.applySprSpin(rel.thumb, rel.puck, sim.v || rel.dir);
    }
    sim._rel112 = null;
  }
  var oRel = S.release;
  S.release = function (dir, sp, to, target) {
    var i = this.c, hum = isHum(this, i), humC = isHumC(this, i);
    var s0 = this._csp && this._csp.i === i ? this._csp.s : null;
    var thumb = (this.fg && i >= 0 && this.fg(i)) || (this.ctrl && i >= 0 && this.ctrl(i)) || null;
    var cp = this.carryPos ? this.carryPos() : (this.p && this.p.slice());
    var shot = (to == null || to < 0);
    var useDir = dir;
    if (hum && shot && dir && AIM && (AIM.cone > 0) && this.aimCorrect) {
      var t = this.team(i), ac = this.aimCorrect(dir, cp || this.p, t);
      useDir = ac.dir;
      this._aimLast = ac.corr;
      var st = this.stat = this.stat || {};
      st.aimN = (st.aimN || 0) + 1;
      st.aimSum = (st.aimSum || 0) + Math.abs(ac.corr);
      if (Math.abs(ac.corr) > 0) st.aimHit = (st.aimHit || 0) + 1;
    }
    var r = oRel.call(this, useDir, sp, to, target);
    if (hum && this.c < 0) {
      var dd = this.v || useDir || dir || [0, 1];
      var stillShot = shot || this.to == null || this.to < 0 || this.ev === 'shot' || this.ev === 'loose';
      this._rel112 = { s0: humC ? s0 : null, thumb: thumb, puck: this.p ? this.p.slice() : (cp && cp.slice()), dir: [dd[0], dd[1]], team: this.team ? this.team(i) : 0, lift: stillShot && humC ? 1 : 0, spin: 1 };
      if (!this._in112) flushRel112(this);
    }
    return r;
  };

  var oIn = S.input0;
  S.input0 = function (team0, m, hand, allow) {
    this._in112 = 1;
    var r = oIn.apply(this, arguments);
    flushRel112(this);
    this._in112 = 0;
    return r;
  };
})();

/* v0.9.114: crack-of-the-whip (?whip ?whipwin), against-the-grain (?grain ?grainms), fake shot (?fake ?fakebite),
   screens (?scrR ?scrms ?scrfall), shot log (B.SHOTLOG). tap-to-skip of the goal replay is OFF (Skip button instead). */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis, B = root.Bubble;
  if (!B || !B.Sim) return;
  var S = B.Sim.prototype, TR = B.TR, G = B.GEO || {}, L = B.L || G.L || 2, GY = B.GY || G.GY || .128, GW0 = G.GW || .077, R = G.R || .034;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function goalY(t) { return t ? L - GY : GY; }               // net team t shoots at
  function isHum(sim, i) { return i >= 0 && sim.ai && !sim.ai[sim.team(i)]; }
  function isHumC(sim, i) { return isHum(sim, i) && TR[i] && TR[i].k === 'C'; }
  function stat(sim, k, n) { var s = sim.stat = sim.stat || {}; s[k] = (s[k] || 0) + (n == null ? 1 : n); }

  var WH = B.WHIP = { k: qn('whip', .18), win: qn('whipwin', .8) };
  var GR = B.GRAIN = { k: qn('grain', .10), ms: qn('grainms', 50), ref: .5 };
  var FK = B.FAKE = { k: qn('fake', 1), ms: qn('fakebite', 450), cd: .6 };
  var SC = B.SCREEN = { R: qn('scrR', .045), ms: qn('scrms', 140), fall: qn('scrfall', 1.5) };
  var LOG = B.SHOTLOG = B.SHOTLOG || []; B.SHOTLOG_MAX = 400;

  // ---- goalie lateral velocity tracker (smoothed), cheap
  var oStep = S.step;
  S.step = function (dt) {
    if (B.REPSLOW && this.pg && dt > 0) { dt *= B.REPSLOW; arguments[0] = dt; }   // replay slow-motion: the live aftermath runs slowed while the goal package plays
    var r = oStep.apply(this, arguments);
    if (dt > 0) {
      var gv = this._gkv = this._gkv || [{ x: null, v: 0 }, { x: null, v: 0 }];
      for (var t = 0; t < 2; t++) { var x = this.pp(t * 6)[0], g = gv[t]; if (g.x != null) { var v = (x - g.x) / dt; g.v += (v - g.v) * Math.min(1, dt * 12); } g.x = x; }
      slStep(this, dt);
    }
    return r;
  };

  // ---- extra reaction delay (ms) on the defending AI goalie: reuses the v0.9.98 new-shot freeze (GK.shotReact)
  var oAiWant = S.aiWant;
  S.aiWant = function (i, tgt, own, dt) {
    var rx = this._rx113;
    if (rx && TR[i].k === 'G' && TR[i].t === rx.gt && (this.clk || 0) < rx.until && B.GK) {
      var GK = B.GK, base = GK.shotReact || 0; GK.shotReact = base + rx.ms / 1000;
      try { return oAiWant.apply(this, arguments); } finally { GK.shotReact = base; }
    }
    var u = oAiWant.apply(this, arguments), f = this._fk113;
    if (f && TR[i].k === 'G' && TR[i].t === f.gt && (this.clk || 0) < f.until && B.proj && B.pos) {
      var q = B.pos(TR[i], u), gx = .5 + (f.x - .5) * FK.k; gx = cl(gx, .5 - GW0 * 1.05, .5 + GW0 * 1.05);
      return B.proj(TR[i], gx, q[1]);
    }
    return u;
  };

  // ---- screens
  S.screenOcc = function (p, gp, skip, defT) {
    var dx = gp[0] - p[0], dy = gp[1] - p[1], len2 = dx * dx + dy * dy, keep = 1;
    if (len2 < 1e-8) return 0;
    for (var j = 0; j < 12; j++) {
      if (j === skip || TR[j].k === 'G' || this.dn[j] > 0) continue;
      var q = this.pp(j), tt = cl(((q[0] - p[0]) * dx + (q[1] - p[1]) * dy) / len2, 0, 1), cx = p[0] + dx * tt, cy = p[1] + dy * tt, d = Math.hypot(q[0] - cx, q[1] - cy);
      if (d >= SC.R) continue;
      var o = Math.pow(1 - d / SC.R, SC.fall) * (.6 + .4 * tt);
      keep *= (1 - cl(o, 0, .98));
    }
    return 1 - keep;
  };

  // ---- shot log
  var oRel = S.release;
  S.release = function (dir, sp, to, target) {
    var i = this.c, hum = isHum(this, i), humC = isHumC(this, i), t = i >= 0 ? this.team(i) : 0;
    var s0 = this._csp && this._csp.i === i ? this._csp.s : null, cp = this.carryPos ? this.carryPos() : this.p.slice();
    this._sprLast = null; this._aimLast = null;
    var r = oRel.call(this, dir, sp, to, target);
    if (i >= 0 && this.c < 0) {
      this._r113 = { i: i, t: t, hum: hum, humC: humC, s0: s0, cp: cp, to: to, spot: cp.slice() };
      if (!this._in113) fin113(this);
    }
    return r;
  };
  var oIn = S.input0;
  S.input0 = function (team0, m, hand, allow) {
    if (m && (m.t === 'tap' || m.t === 'skip') && B._r3 && ((B._r3.rep && B._r3.rep.goalSeq) || B._r3._gsRun)) return;   // tap no longer skips the goal replay
    if (m && m.t === 'fake') { this.doFake(team0, m); return; }
    this._in113 = 1; this._r113 = null;
    var r = oIn.apply(this, arguments);
    fin113(this); this._in113 = 0;
    return r;
  };

  S.doFake = function (team, m) {
    var i = this.c; if (!(FK.k > 0) || i < 0 || this.team(i) !== team || this.pause > 0 || this.pg || TR[i].k === 'G') return;
    var now = this.clk || 0; if (now - (this._fkT || -9) < FK.cd) return; this._fkT = now;
    var P = this.carryPos(), t = this.team(i), gy = goalY(t), dx = m.dx || 0, dy = m.dy || 0, dm = Math.hypot(dx, dy) || 1; dx /= dm; dy /= dm;
    var toward = (gy - P[1]) * dy > 0, x = .5;
    if (toward && Math.abs(dy) > .05) x = P[0] + dx / Math.abs(dy) * Math.abs(gy - P[1]); else x = .5 + (dx > 0 ? 1 : -1) * GW0 * .6;
    this._fk113 = { gt: 1 - t, x: cl(x, .5 - GW0 * 1.4, .5 + GW0 * 1.4), until: now + FK.ms / 1000 };
    this.ln = this.ln || TR.map(function () { return 0; }); this.ln[i] = .3;             // stick swings out and resets, no puck contact
    this.ev = 'fake'; this._fkN = ((this._fkN || 0) + 1) % 1000; stat(this, 'fake');
    if (!toward) return;
    stat(this, 'fakeBite');
  };

  function shotLike(sim, p, v, t) {
    var sp = Math.hypot(v[0], v[1]), gy = goalY(t), dyv = (gy - p[1]) * v[1]; if (sp < 1.1 || dyv <= 0 || Math.abs(v[1]) < .3) return null;
    var dist = Math.abs(gy - p[1]); if (dist > 1.0) return null;
    var xa = p[0] + v[0] / Math.abs(v[1]) * dist; if (Math.abs(xa - .5) > GW0 * 2.2) return null;
    return { xa: xa, dist: dist, sp: sp };
  }
  function fin113(sim) {
    var r = sim._r113; if (!r) return; sim._r113 = null;
    if (sim.c >= 0) return;
    sim._sprTag = (r.humC && r.s0 != null) ? 1 : 0;      // spring-launched puck: bounce fall-off applies until a stick touches it
    var t = r.t, v = sim.v, sl = shotLike(sim, sim.p, v, t); if (!sl) return;
    var gt = 1 - t, g = gt * 6, gp = sim.pp(g), info = { whip: 0, grain: 0, grainMs: 0, scrMs: 0, scr: 0 };
    // crack of the whip: near-full forward spring stretch
    if (r.humC && r.s0 != null && WH.k > 0) {
      var spr = (B.CTRS && B.CTRS.spr != null) ? B.CTRS.spr : .035, maxS = Math.max(2 * R, spr * 6) || .21, f = r.s0 / maxS;
      if (f >= WH.win) { var kk = 1 + WH.k * cl((f - WH.win) / Math.max(.05, 1 - WH.win) * .5 + .5, 0, 1); v[0] *= kk; v[1] *= kk; info.whip = +(kk - 1).toFixed(3);
        sim._wf = [((sim._wf && sim._wf[0] || 0) + 1) % 1000, +sim.p[0].toFixed(3), +sim.p[1].toFixed(3)]; stat(sim, 'whip'); }
    }
    // against the grain
    var gv = sim._gkv && sim._gkv[gt] ? sim._gkv[gt].v : 0, ex = 0;
    if (GR.k > 0 || GR.ms > 0) {
      var xa = sl.xa, dx = xa - gp[0];
      if (dx * gv < 0 && Math.abs(dx) > .01) { var sg = cl(Math.abs(gv) / GR.ref, 0, 1);
        if (GR.k > 0) { var k2 = 1 + GR.k * sg; v[0] *= k2; v[1] *= k2; info.grain = +(k2 - 1).toFixed(3); }
        ex += GR.ms * sg; info.grainMs = +(GR.ms * sg).toFixed(1); stat(sim, 'grain'); }
    }
    // screens
    var occ = SC.ms > 0 ? sim.screenOcc(r.spot || sim.p, gp, r.i, gt) : 0;
    if (occ > 0) { if (sim.vz > .45) occ *= .6; info.scr = +occ.toFixed(3); info.scrMs = +(SC.ms * occ).toFixed(1); ex += SC.ms * occ; stat(sim, 'screen'); }
    if (ex > 0) sim._rx113 = { gt: gt, ms: ex, until: (sim.clk || 0) + .5 };
    slBegin(sim, r, sl, info);
  }
  function slBegin(sim, r, sl, info) {
    var t = r.t, P = r.spot || sim.p, spr = (B.CTRS && B.CTRS.spr != null) ? B.CTRS.spr : .035, maxS = Math.max(2 * R, spr * 6) || .21;
    var rec = { n: (sim._slN = (sim._slN || 0) + 1), clk: +(sim.clk || 0).toFixed(2), who: (r.hum ? 'H' : 'AI') + (TR[r.i].k || ''), team: t,
      spX: +((P[0] - .5) / GW0).toFixed(2), spD: +Math.abs(goalY(t) - P[1]).toFixed(3), sprFA: r.s0 != null ? +(r.s0 / maxS).toFixed(2) : '',
      sprSide: sim._sprLast ? +sim._sprLast.side.toFixed(3) : '', lift: +(sim.vz || 0).toFixed(3), spin: sim.pw ? +sim.pw[2].toFixed(2) : 0,
      speed: +Math.hypot(sim.v[0], sim.v[1]).toFixed(2), aim: sim._aimLast != null ? +(sim._aimLast * 180 / Math.PI).toFixed(2) : '',
      whip: info.whip, grain: info.grain, scrMs: info.scrMs, grainMs: info.grainMs, res: '' };
    sim._sl = { rec: rec, t0: sim.clk || 0, sc0: sim.sc ? sim.sc[0] + sim.sc[1] : 0, saw: '', post: 0 };
    if (LOG.length >= B.SHOTLOG_MAX) LOG.shift(); LOG.push(rec);
  }
  S.logShotMark = function (info) { var P = this.p, t = info && info.team != null ? info.team : 0; slBegin(this, { t: t, i: 0, hum: false, humC: false, s0: null, spot: P.slice() }, {}, { whip: 0, grain: 0, grainMs: 0, scrMs: 0, scr: 0 }); if (this._sl && info) { this._sl.rec.who = info.who || 'P'; } };
  function slStep(sim, dt) {
    var q = sim._sl; if (!q) return;
    var rec = q.rec, tot = sim.sc ? sim.sc[0] + sim.sc[1] : 0, ev = sim.ev, el = (sim.clk || 0) - q.t0;
    if (tot > q.sc0 || sim.msg === 'GOAL!') { rec.res = 'goal'; sim._sl = null; return; }
    if (ev === 'save' || ev === 'glove' || ev === 'padsave') q.saw = 'save';
    else if ((ev === 'bump') && !q.saw) q.saw = 'block';
    else if ((ev === 'post' || ev === 'bar') && !q.saw) q.post = ev;
    if (sim.c >= 0 || sim.pg || el > 3.2) { rec.res = q.saw || q.post || (el > .15 ? 'miss' : 'miss'); sim._sl = null; }
  }

  // ---- snap extras (whip flash / fake)
  var oSnap = S.snap;
  S.snap = function () { var o = oSnap.apply(this, arguments); if (this._wf) o.wf = this._wf; if (this._fkN) o.fk = this._fkN; return o; };

  // practice-room shots from P.fire are marked by the practice extra (B.SHOTLOG shared).
  B.shotLogCSV = function () {
    var cols = ['n', 'clk', 'who', 'team', 'spX', 'spD', 'sprFA', 'sprSide', 'lift', 'spin', 'speed', 'aim', 'whip', 'grain', 'grainMs', 'scrMs', 'res'];
    return cols.join(',') + '\n' + LOG.map(function (r) { return cols.map(function (c) { return r[c] == null ? '' : r[c]; }).join(','); }).join('\n');
  };
  B.shotLogTXT = function () {
    var cols = ['n', 'clk', 'who', 'spX', 'spD', 'sprFA', 'sprSide', 'lift', 'spin', 'speed', 'aim', 'whip', 'grain', 'scrMs', 'res'];
    return cols.join('\t') + '\n' + LOG.map(function (r) { return cols.map(function (c) { return r[c] == null ? '' : r[c]; }).join('\t'); }).join('\n');
  };
})();

/* v0.9.114: a stick touch ends the spring-shot tag (bounce fall-off only for pucks launched by the human centre's spring) */
(function () {
  var B = typeof window !== 'undefined' ? window.Bubble : globalThis.Bubble; if (!B || !B.Sim) return;
  var P = B.Sim.prototype, oT = P.touch;
  P.touch = function (i) { this._sprTag = 0; return oT.apply(this, arguments); };
  var oR = P.reset; P.reset = function () { this._sprTag = 0; return oR.apply(this, arguments); };
})();

/* v0.9.114: (C) the goalie only settles once the goal is COUNTED; gear data (per-player, per-item) for the aftermath pick-up. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis, B = root.Bubble; if (!B || !B.Sim) return;
  var P = B.Sim.prototype, TR = B.TR;
  // ---- gear: per player, per item. on = worn; x,y = world (rink) position where it was dropped; pk = pick-up counter (the view re-equips on a change).
  //   Hooks for later: B.GEAR.hooks.pickup[item] / .puton[item] (keyed animations), B.GEAR.fight (glove-drop variants: 'both' | 'one' | 'none').
  var GEAR = B.GEAR = B.GEAR || {
    ITEMS: ['helmet', 'gloveL', 'gloveR', 'stick', 'pads'], items: {}, hooks: { pickup: {}, puton: {} }, fight: { gloves: 'both' }, ev: 0,
    get: function (i) { var o = this.items[i]; if (!o) { o = this.items[i] = {}; this.ITEMS.forEach(function (k) { o[k] = { on: true, x: null, y: null, t: null, pk: 0 }; }); } return o; },
    drop: function (i, item, x, y, t) { var it = this.get(i)[item]; if (!it) return; it.on = false; it.x = x; it.y = y; it.t = t != null ? t : it.t; },   // call again to update the resting position
    pick: function (i, item) { var it = this.get(i)[item]; if (!it || it.on) return; it.on = true; it.pk++; it.x = it.y = null; this.ev = (this.ev + 1) % 1000; var h = this.hooks.puton[item]; if (h) { try { h(i, item); } catch (e) { } } },
    missing: function (i) { var o = this.get(i), a = []; this.ITEMS.forEach(function (k) { if (!o[k].on && o[k].x != null) a.push(k); }); return a; },
    reset: function () { this.items = {}; }
  };
  var oGoal = P.goal;
  P.goal = function (t) { var r = oGoal.apply(this, arguments); this._goalAt = this.clk || 0; return r; };
  var oRs = P.reset; P.reset = function () { this._goalAt = null; GEAR.reset(); return oRs.apply(this, arguments); };
  var oSt = P.step; P.step = function (dt) { if (!this.pg && this._goalAt != null) this._goalAt = null; return oSt.apply(this, arguments); };
  var oGm = P.gmStep;
  P.gmStep = function (dt) {
    var hold = null, gm = this.gm;
    if (gm && !this.pg && this.inBox >= 0) hold = [gm[0].slice(), gm[1].slice()];   // puck in the net but not counted yet: he keeps scrambling in his save pose
    var r = oGm.apply(this, arguments); gm = this.gm; if (!gm) return r;
    if (hold) { for (var t = 0; t < 2; t++) { if (hold[t][0] >= 2 && gm[t][0] < 2) gm[t] = hold[t]; } }
    else if (this.pg && this._goalAt != null && this.mill && this.mill.ph === 'mill') {   // counted: stand / relaxed crouch while he drifts off
      for (var g = 0; g < 2; g++) { var n = this.mill.n[g * 6]; if (!n || n.mode !== 'chill') continue; var m = n.gst === 'crouch' ? 1 : 0, c = gm[g];
        if (c[0] !== m && c[0] < 2 || (c[0] === 1 && m === 0)) { this.gmN = (this.gmN || 0) + 1; gm[g] = [m, this.pp(g * 6)[0], this.gmN]; } } }
    return r;
  };
})();

/* v0.9.114: goalie hit (Justin's ReadyStance f11-f27) trigger + force, and the wide-stretch save dials.
   The sim only decides WHEN (a skater in his crease/reach) and applies the push at the keyed strike frame (f14); the view layer (v0999_gk_v09114.js) plays the clip
   from snap.gh serials. Dials: ?ghit=0|1|2 (0 off, 1 AI goalie only, 2 any; default 2) ?ghitspd ?ghitbl ?ghitr ?ghitf ?ghitkd ?ghitcd ?ghitdly ?ghitout ?ghithold
   Stretch saves: ?gstrw (|puck x| in model metres beyond which he stretches, default .8) ?gstrh (puck height split low/high, default .55) ?gstr=0 off. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis, B = root.Bubble;
  if (!B || !B.Sim) return;
  var S = B.Sim.prototype, TR = B.TR;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var GH = B.GHIT = { on: qn('ghit', 2), spd: qn('ghitspd', 1), bl: qn('ghitbl', 3), r: qn('ghitr', .13), f: qn('ghitf', 1), kd: qn('ghitkd', .35), cd: qn('ghitcd', 2.5), dly: qn('ghitdly', .12), out: qn('ghitout', 8), hold: qn('ghithold', .25) };
  B.GSTR = { on: qn('gstr', 1), w: qn('gstrw', .8), h: qn('gstrh', .55) };
  GH.tStrike = function () { return (Math.max(0, GH.bl) + 3) / 24 / Math.max(.1, GH.spd); };   // f11 -> f14 = 3 keyed frames after the blend-in
  function stat(sim, k, n) { var s = sim.stat = sim.stat || {}; s[k] = (s[k] || 0) + (n == null ? 1 : n); }
  function strike(sim, t) {
    var g = t * 6, G = sim.pp(g), n = 0;
    for (var j = (1 - t) * 6; j < (1 - t) * 6 + 6; j++) {
      if (TR[j].k === 'G' || sim.dn[j] > 0) continue;
      var q = sim.pp(j), dx = q[0] - G[0], dy = q[1] - G[1], d = Math.hypot(dx, dy);
      if (d > GH.r * 1.25) continue;
      if (d < 1e-4) { dx = 0; dy = t ? -1 : 1; d = 1; }
      var nx = dx / d, ny = dy / d, kb = .55 * 1.2 * GH.f * (1 - .4 * d / (GH.r * 1.25));
      sim.ko[j][0] += nx * kb; sim.ko[j][1] += ny * kb;
      if (Math.random() < GH.kd * Math.min(1.5, GH.f)) { var gStr = cl(GH.f * (1 - .4 * d / (GH.r * 1.25)), .35, 1.2); var kt = cl(.47 + .26 * (gStr - .35) / .85 + (Math.random() - .5) * .06, .45, .75); sim.dn[j] = kt; sim.kdT = sim.kdT || TR.map(function () { return 0; }); sim.kdT[j] = kt; sim.kdn = [((sim.kdn || [0])[0] + 1) % 1000, j, g]; stat(sim, 'gHitDown'); }
      if (sim.c === j) { sim.c = -1; sim.cool = j; sim.coolT = .4; sim.v = [nx * 1.2, ny * 1.2]; stat(sim, 'gHitStrip'); }
      sim.hit = { j: j, s: Math.min(1, .35 + .3 * GH.f) }; n++;
    }
    if (n) stat(sim, 'gHitPush', n);
  }
  function ghStep(sim, dt) {
    if (!(GH.on > 0)) return;
    var clk = sim.clk || 0, gh = sim._gh = sim._gh || [null, null], ser = sim._ghS = sim._ghS || [0, 0], inn = sim._ghIn = sim._ghIn || [0, 0], last = sim._ghLast = sim._ghLast || [-99, -99];
    for (var t = 0; t < 2; t++) {
      var h = gh[t], g = t * 6;
      if (h) { if (!h.struck && clk - h.t0 >= GH.tStrike()) { h.struck = 1; strike(sim, t); } if (clk - h.t0 > 3) gh[t] = null; continue; }
      if (sim.pg || sim.pause > 0 || sim.over >= 0 || sim.launch || sim.c === g || sim.dn[g] > 0 || (sim.ai && sim.ai[t] === false && GH.on < 2) || clk - last[t] < GH.cd) { inn[t] = 0; continue; }
      var G = sim.pp(g), gy = G[1], any = false, vn = (gy - sim.p[1]) * sim.v[1] > 0 ? Math.hypot(sim.v[0], sim.v[1]) : 0;
      if (sim.c < 0 && vn > 1.2 && Math.abs(sim.p[1] - gy) < .7) { inn[t] = 0; continue; }   // a shot is coming: he is busy saving
      for (var j = (1 - t) * 6; j < (1 - t) * 6 + 6; j++) {
        if (TR[j].k === 'G' || sim.dn[j] > 0) continue;
        var q = sim.pp(j), tp = sim.tip ? sim.tip(j) : q; if ((Math.hypot(q[0] - G[0], q[1] - G[1]) < GH.r || Math.hypot(tp[0] - G[0], tp[1] - G[1]) < GH.r * .8) && Math.abs(q[1] - gy) < .16) { any = true; break; }
      }
      inn[t] = any ? inn[t] + dt : 0;
      if (inn[t] >= GH.dly) { inn[t] = 0; gh[t] = { t0: clk, struck: 0 }; ser[t] = (ser[t] + 1) % 1000; last[t] = clk; sim.ev = 'ghit'; stat(sim, 'gHit'); }
    }
  }
  var oStep = S.step; S.step = function (dt) { var r = oStep.apply(this, arguments); if (dt > 0) { try { ghStep(this, dt); } catch (e) { if (!S._ghE) { S._ghE = 1; try { console.error('[v09114 ghit]', e); } catch (e2) { } } } } return r; };
  var oRs = S.reset; S.reset = function () { this._gh = [null, null]; this._ghIn = [0, 0]; this._ghLast = [-99, -99]; return oRs.apply(this, arguments); };
  var oSn = S.snap; S.snap = function () { var o = oSn.apply(this, arguments); if (this._ghS) o.gh = this._ghS.slice(); return o; };
  S.triggerGoalieHit = function (t) { var gh = this._gh = this._gh || [null, null], ser = this._ghS = this._ghS || [0, 0]; if (gh[t]) return false; var clk = this.clk || 0; gh[t] = { t0: clk, struck: 0 }; ser[t] = (ser[t] + 1) % 1000; (this._ghLast = this._ghLast || [-99, -99])[t] = clk; stat(this, 'gHit'); return true; };
})();

/* v0.9.117 HIGH LUNGE (sim side). Justin's Hockey_Goalie__High Lunge__Left__v01.blend (f1..f75; R = mirror). The sim decides WHEN (wide, high-ish, reachable shot to one side), moves the goalie
   with the clip's root travel (clamped to the crease), and decides the CATCH: glove sphere (glungecatch metres) vs the puck between the keyed launch (f6) and contact (f12) -> the puck is
   frozen in the glove, whistle (freeze), glove save counted. No catch by f12 -> branch hint for the view (1 crouch if messy, 2 knees facing across, 3 scramble toward the puck).
   Dials (?name= or practice sliders): glunge 0/1, glungespd 1, glungebl 3 (frames), glungereach 1 (x clip root travel and max lateral reach), glungecatch .35 (m), glungeh .30 (min puck height / arrival, m),
   glungeout 6 (branch / end blend, frames). Clip data comes from anim/goalie_v02/goalie_lunge_v09116.json via Bubble.GLUNGE.d (the goalie layer loads it; tests set it directly). */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis, B = root.Bubble;
  if (!B || !B.Sim) return;
  var S = B.Sim.prototype, TR = B.TR;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var GL = B.GLUNGE = { on: qn('glunge', 1), spd: qn('glungespd', 1), bl: qn('glungebl', 3), reach: qn('glungereach', 1), catchR: qn('glungecatch', .35), h: qn('glungeh', .30), out: qn('glungeout', 6),
    K: .0589, minLat: 1.1, maxOff: .11, cd: 4, p: 1, d: null, pre: .06 };
  function sL(t) { return t === 1 ? -1 : 1; }          // his left in rink x (team 1 goalie sits at the low-y end facing +y)
  function dY(t) { return t === 1 ? 1 : -1; }
  function stat(sim, k, n) { var s = sim.stat = sim.stat || {}; s[k] = (s[k] || 0) + (n == null ? 1 : n); }
  function samp(a, f) { var x = Math.max(0, Math.min(a.length - 1, f - 1)), i0 = Math.floor(x), i1 = Math.min(a.length - 1, i0 + 1), u = x - i0, o = []; for (var k = 0; k < a[i0].length; k++) o.push(a[i0][k] + (a[i1][k] - a[i0][k]) * u); return o; }
  GL.blT = function () { return Math.max(0, GL.bl) / 24 / Math.max(.1, GL.spd); };
  GL.frameAt = function (ct) { return 1 + Math.max(0, ct - GL.blT()) * 24 * Math.max(.1, GL.spd); };
  GL.total = function () { return GL.blT() + 74 / (24 * Math.max(.1, GL.spd)); };
  // rink-space glove position (x, y, height) at clip frame f for goalie g, using the goalie's un-lunged position + glove relative to hips
  function gloveAt(sim, g, lg, f) {
    var D = GL.d[lg.dir], t = TR[g].t, gl = samp(D.glove, f), rt = samp(D.root, f), K = GL.K, off = rootOff(sim, lg, f, t);
    return [lg.base[0] + off[0] + sL(t) * (gl[0] - rt[0]) * K, lg.base[1] + off[1] + dY(t) * (gl[2] - rt[1]) * K, gl[1] * K];
  }
  function rootOff(sim, lg, f, t) {
    var D = GL.d[lg.dir], rt = samp(D.root, f), K = GL.K, ox = sL(t) * rt[0] * GL.reach * K, oy = dY(t) * rt[1] * GL.reach * K;
    var tx = lg.base[0] + ox, cl = Math.max(.5 - GL.maxOff, Math.min(.5 + GL.maxOff, tx)); ox += cl - tx;
    return [ox, oy];
  }
  GL.rootOff = rootOff; GL.gloveAt = gloveAt;
  S.triggerGoalieLunge = function (t, dir, force) {
    if (!GL.d || !(GL.on > 0)) return false; var lgs = this._lg = this._lg || [null, null]; if (lgs[t]) return false;
    var g = t * 6, base = this.pp(g).slice(), ser = this._lgS = this._lgS || [[0, 0, 0, 0], [0, 0, 0, 0]], d = dir === 'R' ? 'R' : 'L';
    lgs[t] = { t0: this.clk || 0, dir: d, base: base, caught: 0, force: !!force, br: 0, f: 1, dec: 0 }; ser[t][0] = (ser[t][0] + 1) % 1000; ser[t][1] = d === 'L' ? 1 : 2; ser[t][2] = 0; ser[t][3] = 0;
    (this._lgLast = this._lgLast || [-99, -99])[t] = this.clk || 0; stat(this, 'gLunge'); stat(this, 'gLunge' + d); this.ev = 'lunge'; return true;
  };
  function branchPick(sim, g, lg) {
    var P = sim.p, G = sim.pp(g), d = Math.hypot(P[0] - G[0], P[1] - G[1]) / GL.K, sp = Math.hypot(sim.v[0], sim.v[1]);
    if (d < 3.2 && sp < 1.1) return 1;     // loose / messy next to him -> crouch
    if (d < 4.5 && sp >= 1.1) return 3;    // still live toward him -> scramble to the pose that fits the puck
    return 2;                              // land on the knees facing across
  }
  // the goalie's o[] is rewritten every live step but NOT during pauses; add / remove my offset idempotently
  function applyOff(sim, g, add) { var o = sim.o[g], pv = (sim._lgPv = sim._lgPv || {})[g]; if (pv && o[0] === pv.w[0] && o[1] === pv.w[1]) { o[0] -= pv.a[0]; o[1] -= pv.a[1]; } o[0] += add[0]; o[1] += add[1]; sim._lgPv[g] = { w: [o[0], o[1]], a: [add[0], add[1]] }; }
  function lgStep(sim, dt) {
    if (!GL.d) return; var clk = sim.clk || 0, lgs = sim._lg = sim._lg || [null, null], ser = sim._lgS = sim._lgS || [[0, 0, 0, 0], [0, 0, 0, 0]], last = sim._lgLast = sim._lgLast || [-99, -99], dec = sim._lgDec = sim._lgDec || [null, null];
    for (var t = 0; t < 2; t++) {
      var g = t * 6, lg = lgs[t], K = GL.K;
      if (lg) {
        var ct = clk - lg.t0, f = GL.frameAt(ct); lg.f = f; var off = rootOff(sim, lg, Math.min(75, f), t);
        if (f > 75) { dec[t] = [off[0], off[1]]; lgs[t] = null; ser[t][1] = 0; lg = null; }
        else {
          applyOff(sim, g, off);
          if (!lg.caught && f >= 6 && f <= 12.5) {
            var gw = gloveAt(sim, g, lg, f), P = sim.p, dx = P[0] - gw[0], dy = P[1] - gw[1], dz = (sim.z || 0) + .006 - gw[2], dd = Math.hypot(dx, dy, dz), hit = dd < GL.catchR * K * 1.0;
            if (lg.force && f >= 9) { hit = true; sim.p = [gw[0], gw[1]]; sim.z = gw[2]; }
            if (hit && (sim.c < 0 || lg.force) && !sim.pg && !(sim.over >= 0)) {
              lg.caught = f; ser[t][2] = 1; sim.c = g; sim.ev = 'glove'; stat(sim, 'gloveSave'); stat(sim, 'gLungeCatch'); sim.freeze(); sim.ev = 'glove';
              sim.pause = Math.max(sim.pause, GL.total() - ct + .8);
            }
          }
          if (lg.caught) { var gw2 = gloveAt(sim, g, lg, Math.min(75, f)); sim.p = [gw2[0], gw2[1]]; sim.v = [0, 0]; sim.vz = 0; sim.z = gw2[2]; sim.air = false; }
          else if (!lg.br && f >= 12) { lg.br = branchPick(sim, g, lg); ser[t][3] = lg.br; stat(sim, 'gLungeMiss'); }
          if (lg && lg.br && f > 18 && !lg.caught) { /* branch handed to the view; the sim goalie logic carries on */ }
          if (lg && !lg.caught && f > 18) { dec[t] = [off[0], off[1]]; lgs[t] = null; ser[t][1] = 0; lg = null; }   // missed: the view eases into the branch pose; the offset decays
        }
        if (lg) continue;
      }
      if (dec[t]) { var k = Math.exp(-dt * 3); dec[t][0] *= k; dec[t][1] *= k; var small = Math.abs(dec[t][0]) + Math.abs(dec[t][1]) < 1e-4; applyOff(sim, g, small ? [0, 0] : dec[t]); if (small) dec[t] = null; }
      // trigger
      if (!(GL.on > 0) || sim.pg || sim.pause > 0 || sim.over >= 0 || sim.launch || sim.c >= 0 || sim.dn[g] > 0 || clk - last[t] < GL.cd || dec[t]) continue;
      var G = sim.pp(g), gy = G[1], vyTo = (gy - sim.p[1]) * sim.v[1] > 0 ? Math.abs(sim.v[1]) : 0; if (vyTo < .8) continue;
      var ta = Math.abs(gy - sim.p[1]) / vyTo, lead = GL.blT() + 8 / (24 * Math.max(.1, GL.spd));
      if (ta > lead + GL.pre || ta < lead - .3) continue;
      var xa = sim.p[0] + sim.v[0] * ta, lat = sL(t) * (xa - G[0]) / K, za = Math.max(sim.z || 0, (sim.z || 0) + (sim.vz || 0) * ta) / K;
      if (Math.abs(lat) < GL.minLat || Math.abs(lat) > 2.5 * GL.reach || za < GL.h) continue;
      sim.triggerGoalieLunge(t, lat > 0 ? 'L' : 'R');
    }
  }
  var oStep = S.step; S.step = function (dt) { var r = oStep.apply(this, arguments); if (dt > 0) { try { lgStep(this, dt); } catch (e) { if (!S._lgE) { S._lgE = 1; try { console.error('[v09117 lunge]', e); } catch (e2) { } } } } return r; };
  var oRs = S.reset; S.reset = function () { this._lg = [null, null]; this._lgDec = [null, null]; this._lgLast = [-99, -99]; return oRs.apply(this, arguments); };
  var oFo = S.faceoff; S.faceoff = function () { this._lg = [null, null]; this._lgDec = [null, null]; if (this._lgS) { this._lgS[0][1] = this._lgS[1][1] = 0; } return oFo.apply(this, arguments); };
  var oSn = S.snap; S.snap = function () { var o = oSn.apply(this, arguments); if (this._lgS) o.lg = [this._lgS[0].slice(), this._lgS[1].slice()]; return o; };
})();

/* v0.9.117 FEEL PASS (Justin t2373u..t2374u). One dial table, Bubble.F117, appended last so it wraps everything above.
   Every dial has a neutral value that restores v0.9.116 exactly (seeded A/B test t117_equiv.js):
   whipk 1, prec 0, selrule 0, leash 0, tempo 0, gkcalm 0, glassthr 3.35, glassp .1, gbp .04, gcdrate 6, aimcone 20, aimmax 10, ctrchg .05, selboost 0.
   whipk   .5  carry width + spring lag of the human centre (x of v0.9.116); the puck whips half as far
   prec    .7  0..1 shrinks the held-skater catch pad / catch bias / grab range / tap pop toward the Tara build (.0236 vs .0427)
   selrule 1   touch-down: the skater whose NATURAL centre is nearest wins, no puck-closest fallback (view side, Gestures)
   selboost 5  1/s extra pull of a freshly grabbed skater toward the thumb for selT s;  gcdrate 16 (was 6) grip-centre drift
   leash 1, leashmax 3 (aimer-circle diameters = 3 x 2 x R x 1.55 = .316), leashsoft .5 (fraction where softening starts), leashfast 1.4 (rink widths/s: above it the soft zone is bypassed)
   tempo 1 (0 off), tempomin .85, tempomax 1.10, tempoknee 1.6 (tanh S-curve; 0 = linear): sim speed follows puck speed + pass rate + movement; the view clocks (skater/goalie animation) run at the same factor
   gkcalm .18 s low-pass on the goalie's lateral target while the opponent carries the puck and no shot is likely (0 off)
   glassthr 3.9 (was 3.35), glassp .06 (was .1), gbp .02 (was .04) */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis, B = root.Bubble; if (!B || !B.Sim || B.F117) return;
  var S = B.Sim.prototype, TR = B.TR, G = B.GEO || {}, L = B.L || G.L || 2, R = G.R || .034;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function has(k) { return new RegExp('[?&]' + k + '=').test(Q); }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  var F = B.F117 = { ver: '0.9.117', whipk: qn('whipk', .5), selrule: qn('selrule', 1), selboost: qn('selboost', 5), selT: qn('selT', .3),
    leash: qn('leash', 1), leashmax: qn('leashmax', 3), leashsoft: qn('leashsoft', .5), leashfast: qn('leashfast', 1.4),
    tempo: qn('tempo', 1), tempomin: qn('tempomin', .85), tempomax: qn('tempomax', 1.10), tempoknee: qn('tempoknee', 1.6), hlock: qn('hlock', 1), hlockms: qn('hlockms', 6), hapother: qn('hapother', 0), gkcalm: qn('gkcalm', .18),
    glassthr: qn('glassthr', 3.9), glassp: qn('glassp', .06), gbp: qn('gbp', .02), glow: qn('glow', 0), tk: 1, act: .45, log: { leashed: 0 } };
  var P0 = { hC: B.GRAV ? B.GRAV.hC : .012, hK: B.GRAV ? B.GRAV.hK : 1.8, hR: B.GRAV ? B.GRAV.hR : 1.35, tpr: B.TAP ? B.TAP.pr : .2 }, _prec = qn('prec', .7);
  function applyPrec() { if (B.GRAV) { B.GRAV.hC = P0.hC; B.GRAV.hK = P0.hK * (1 - .35 * _prec); } if (B.TAP && !has('tapr')) B.TAP.pr = P0.tpr * (1 - .3 * _prec); }
  Object.defineProperty(F, 'prec', { get: function () { return _prec; }, set: function (v) { _prec = cl(+v || 0, 0, 1); applyPrec(); }, enumerable: true });
  var _gcd = qn('gcdrate', 16); Object.defineProperty(F, 'gcdrate', { get: function () { return _gcd; }, set: function (v) { _gcd = +v || 0; if (B.GCD) B.GCD.rate = _gcd; }, enumerable: true });
  if (B.GCD && !has('gcdrate')) B.GCD.rate = _gcd; else _gcd = B.GCD ? B.GCD.rate : _gcd;
  var _aimc = qn('aimcone', 16), _aimm = qn('aimmax', 6);
  Object.defineProperty(F, 'aimcone', { get: function () { return _aimc; }, set: function (v) { _aimc = +v; if (B.AIM) B.AIM.cone = _aimc; }, enumerable: true });
  Object.defineProperty(F, 'aimmax', { get: function () { return _aimm; }, set: function (v) { _aimm = +v; if (B.AIM) B.AIM.max = _aimm; }, enumerable: true });
  if (B.AIM) { B.AIM.cone = _aimc; B.AIM.max = _aimm; }
  Object.defineProperty(F, 'glassthr', { get: function () { return B.RIP.glass; }, set: function (v) { B.RIP.glass = +v; }, enumerable: true });
  Object.defineProperty(F, 'glassp', { get: function () { return B.RIP.glassP; }, set: function (v) { B.RIP.glassP = +v; }, enumerable: true });
  if (B.RIP) { B.RIP.glass = qn('glassthr', 3.9); B.RIP.glassP = qn('glassp', .06); if (/[?&]riplo=1/.test(Q)) B.RIP.glass -= .8; }
  var _chg = qn('ctrchg', 0); Object.defineProperty(F, 'ctrchg', { get: function () { return B.CTRS.chg; }, set: function (v) { B.CTRS.chg = +v; }, enumerable: true });
  applyPrec();

  // ---- catch precision (prec): held-skater pad, catch bias, grab range
  var oPad = S.stickPad; S.stickPad = function (i) { var r = oPad.apply(this, arguments); if (!(F.prec > 0)) return r; return r - (this.fg(i) ? P0.hC * .6 * F.prec : 0); };
  var oCM = S.ctrMul; S.ctrMul = function (i) { var m = oCM.apply(this, arguments); return F.prec > 0 ? 1 + (m - 1) * (1 - F.prec) : m; };
  var oGM = S.grabMul; S.grabMul = function (i) { var m = oGM.apply(this, arguments); return F.prec > 0 ? 1 + (m - 1) * (1 - .6 * F.prec) : m; };
  var oGR = S.grabRange; if (oGR) S.grabRange = function () { var r = oGR.apply(this, arguments); return F.prec > 0 ? r * (1 - .25 * F.prec) : r; };

  // ---- leash: soft resistance on the thumb target, hard cap leashmax aimer-circle diameters; quick motions bypass the softening
  var DIAM = 2 * R * 1.55;   // yellow aimer ring diameter (CUE.ringOut 1.55 x body radius x 2)
  B.leash = function (c, f, speed) {
    if (!(F.leash > 0) || !c || !f) return f;
    var dx = f[0] - c[0], dy = f[1] - c[1], d = Math.hypot(dx, dy), cap = F.leashmax * DIAM; if (d <= 1e-9 || cap <= 0) return f;
    var s0 = cap * cl(F.leashsoft, 0, .99), soft = d <= s0 ? d : s0 + (cap - s0) * (1 - Math.exp(-(d - s0) / (cap - s0)));
    var hard = Math.min(d, cap), w = cl((speed - F.leashfast) / (F.leashfast * .6 + 1e-6), 0, 1), o = soft + (hard - soft) * w; if (o >= d) return f;
    return [c[0] + dx / d * o, c[1] + dy / d * o]; };
  var oFg = S.fg;
  S.fg = function (i) {
    var raw = oFg.apply(this, arguments); if (!raw || !(F.leash > 0)) return raw;
    var h = -1; for (var k = 0; k < 10; k++) if (this.grab[k] === i && this.fing[k]) { h = k; break; } if (h < 0) return raw;
    var c = B.pos(TR[i], this.u[i]), sp = this._fsp ? this._fsp[h] || 0 : 0, out = B.leash(c, raw, sp);
    if (out !== raw) F.log.leashed++; return out; };
  var oIn = S.input0; S.input0 = function (team, m, hand, allow) {
    if (m && m.t === 'drag') { this._fsp = this._fsp || []; this._fpt = this._fpt || []; var now = this.clk || 0, pv = this._fpt[hand]; if (pv && now - pv[2] > 1e-4 && now - pv[2] < .3) { var v = Math.hypot(m.x - pv[0], m.y - pv[1]) / (now - pv[2]); this._fsp[hand] = this._fsp[hand] != null ? this._fsp[hand] * .5 + v * .5 : v; } else this._fsp[hand] = 0; this._fpt[hand] = [m.x, m.y, now]; }
    if (m && m.t === 'grab') { var gi = m.i; this._gT = this._gT || []; if (gi >= 0) this._gT[gi] = this.clk || 0; this._fsp = this._fsp || []; this._fsp[hand] = 0; this._fpt = this._fpt || []; this._fpt[hand] = null; }
    return oIn.apply(this, arguments); };

  // ---- tempo + selection boost + goalie calm
  var oAI = S.aiWant; if (oAI) S.aiWant = function (i, tgt, own, dt) {
    var w = oAI.apply(this, arguments); if (!(F.gkcalm > 0) || !TR[i] || TR[i].k !== 'G' || !(dt > 0)) return w;
    var t = TR[i].t, calm = this.c >= 0 && this.team(this.c) !== t && !this.fg(i) && !(this.shotLikely && this.shotLikely(t)) && !this.pg;
    this._gkw = this._gkw || []; var pv = this._gkw[i];
    if (!calm || pv == null || typeof w !== 'number') { this._gkw[i] = w; return w; }
    var o = pv + (w - pv) * (1 - Math.exp(-dt / F.gkcalm)); this._gkw[i] = o; return o; };
  var oStep = S.step;
  S.step = function (dt) {
    var k = 1; if (F.tempo > 0 && dt > 0) { var live = this.pause <= 0 && !this.pg && !this.cdOn && !this.ft && this.over < 0 && !this.cpuChk; k = live ? 1 + (F.tk - 1) * F.tempo : 1; }
    var d2 = dt * k, r = oStep.call(this, d2);
    if (dt > 0) { try { post(this, dt, d2); } catch (e) { if (!S._f117e) { S._f117e = 1; try { console.error('[v09117 f117]', e); } catch (e2) { } } } }
    return r; };
  function post(sim, dt, d2) {
    // selection boost: a freshly grabbed skater closes the gap to the thumb faster
    if (F.selboost > 0 && sim._gT && sim.pause <= 0 && !sim.pg) for (var i = 0; i < 12; i++) { var t0 = sim._gT[i]; if (t0 == null) continue; var age = (sim.clk || 0) - t0; if (age > F.selT) continue; if (TR[i].k === 'G') continue;
      var Fp = sim.fg(i); if (!Fp || sim.dn[i] > 0) continue; var u = B.proj(TR[i], Fp[0], Fp[1]); sim.u[i] = cl(sim.u[i] + (u - sim.u[i]) * Math.min(1, dt * F.selboost * (1 - age / F.selT)), 0, 1); }
    // tempo: activity = puck speed + passes + player movement, smoothed (fast up, slow down)
    var a = sim._act || (sim._act = { sp: 0, pass: 0, mv: 0, ev: '' });
    if (sim.pause > 0 || sim.pg) { F.tk += (1 - F.tk) * Math.min(1, dt * 1.5); return; }
    var sp = Math.hypot(sim.v[0], sim.v[1]), cs = sim.c >= 0 ? Math.hypot(sim.cpv ? sim.cpv[0] : 0, sim.cpv ? sim.cpv[1] : 0) : 0, mv = 0; for (var q = 0; q < 12; q++) mv += Math.abs((sim.lu && sim.lu[q]) || 0) * (TR[q].len || 1);
    var ev = sim.ev; if (ev === 'pass' || ev === 'shot') a.pass += 1;
    var kU = Math.min(1, dt * .9), kD = Math.min(1, dt * .35); a.sp += ((sim.c >= 0 ? cs : sp) - a.sp) * (sim.c >= 0 && cs > a.sp || sp > a.sp ? kU : kD); a.mv += (mv - a.mv) * Math.min(1, dt * .8); a.pass *= Math.exp(-dt * .5);
    var act = .5 * cl(a.sp / 2.0, 0, 1) + .3 * cl(a.pass * .5 / .8, 0, 1) + .2 * cl(a.mv / 4.5, 0, 1);
    F.act += (act - F.act) * Math.min(1, dt * (act > F.act ? .9 : .4));
    // soft S-curve: tanh knees taper into each end (lots of action holds at tempomax, lots of slowdown settles at tempomin), natural through the middle; tempoknee 0 = straight line
    var z = cl((F.act - .45) / .45, -1, 1), g = Math.max(0, F.tempoknee), sc = g < .01 ? z : Math.tanh(g * z) / Math.tanh(g);
    var tgt = sc >= 0 ? 1 + (F.tempomax - 1) * sc : 1 + (1 - F.tempomin) * sc;
    F.tk += (cl(tgt, Math.min(F.tempomin, 1), Math.max(F.tempomax, 1)) - F.tk) * Math.min(1, dt * 1.2); }
  var oRs = S.reset; S.reset = function () { var r = oRs.apply(this, arguments); this._gkw = null; this._gT = null; this._fsp = null; this._fpt = null; this._act = null; F.tk = 1; F.act = .45; return r; };
})();


/* v0.9.121 SIM (whistle-to-faceoff flow, gear pop, jump catch, intermission). Every dial's neutral value restores v0.9.117 behaviour.
   fsfree 1  FREE-SKATE: after a whistle the skaters stop for ?whbeat s (default 1.4, standing neutral), then skate gently completely free of their rod lanes (soft separation, they walk up to each other and
             stand facing / chatting), ?fsk speed scale. The existing faceoff blend (bStep) carries them from wherever they stand back onto the exact locked lane spots over the countdown.
   gearrad   .30   skaters only go for their own knocked-away gear (stick/helmet/gloves/pads) when it lies within this distance (free-skate, intermission ignores it). 0 = never.
   gear pop  in REGULAR play (and free-skate) skating within .07 of own missing gear = instant pickup + a 'dip' event (snap.gp = [i, serial, item, frames]); the view plays the lowest puck-down crouch frame for ?gearfr frames (default 2).
   jcatch 1  JUMP CATCH: a loose, slow puck above max catch reach (hiknock, .17) and up to ?jover (.2) above it inside a skater's grab sphere makes him jump (snap.jc = [i, serial, caught, hangFrames]); ?jhang hang frames (3-5, default 4).
             Puck at <= reach*(1+jover/2) is caught on the jump, higher is a miss (he jumps, can't get it).
   iexit 1   INTERMISSION: period end -> skaters gather gear (?igather s), then skate off through the side gates; they enter again via the faceoff blend. snap.fs118 = [active, offMask]. */
(function () {
  var root = window, B = root.Bubble; if (!B || !B.Sim) return;
  var S = B.Sim.prototype, TR = B.TR, L = B.L || 2, GYv = B.GY || .128, GWv = (B.GEO && B.GEO.GW) || .125, GEAR = B.GEAR, R0 = .034;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function adiff(a, b) { var d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
  var phoneUA = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent || '');
  var F8 = B.F118 = {
    fsfree: qn('fsfree', 1), whbeat: qn('whbeat', 1.4), fsk: qn('fsk', 1), fsint: qn('fsint', 1),
    gearrad: qn('gearrad', .3), gearpop: qn('gearpop', .07), gearfr: qn('gearfr', 3),
    jcatch: qn('jcatch', 1), jhang: qn('jhang', 4), jover: qn('jover', .2),
    iexit: qn('iexit', 1), igather: qn('igather', 3.2),
    // view dials (read by v09120.js)
    ovl: qn('ovl', 1), ovloop: qn('ovloop', 1), ovspd: qn('ovspd', .5), ovlen: qn('ovlen', 3), ovpre: qn('ovpre', 2), ovpost: qn('ovpost', 0), ovpremax: qn('ovpremax', 2), ovpostmax: qn('ovpostmax', .7), ovhold: qn('ovhold', 7),
    tvcam: qn('tvcam', phoneUA ? 0 : 1), tvfps: qn('tvfps', 18), tvres: qn('tvres', 320), cinek: qn('cinek', 1), imont: qn('imont', 3)
  };
  function stat(sim, k, n) { var s = sim.stat = sim.stat || {}; s[k] = (s[k] || 0) + (n == null ? 1 : n); }
  function projU(i, pt) { var tr = TR[i], best = .5, bd = 9; for (var k = 0; k <= 32; k++) { var u = k / 32, q = B.pos(tr, u), d = Math.hypot(q[0] - pt[0], q[1] - pt[1]); if (d < bd) { bd = d; best = u; } } return best; }
  var GATE = [[-.14, L * .3], [-.14, L * .7]];   // side gates: team 0 leaves on the lower-left, team 1 on the upper-left (they come back in through the faceoff blend)
  function inNet(x, y) { return Math.abs(x - .5) < GWv + .035 && (y < GYv + .1 || y > L - GYv - .1); }
  function fsInit(sim) {
    var fs = sim.fs = { t: 0, n: [], tg: 0 };
    for (var i = 0; i < 12; i++) { var q = sim.pp(i); fs.n[i] = { x: q[0], y: q[1], vx: 0, vy: 0, mode: 'stand', mt: .2, tx: q[0], ty: q[1], j: -1, off: false, sp: .04 + Math.random() * .05, ar: false, at: 0 }; }
    return fs;
  }
  function pickMode(sim, fs, i, n, inter) {
    var r = Math.random(), P = [n.x, n.y]; n.mt = 1.2 + Math.random() * 2.6; n.j = -1;
    if (r < .22) { n.mode = 'stand'; return; }
    if (r < .52 && F8.fsint > 0) {   // walk up to a nearby skater and stand facing him
      var bj = -1, bd = .55; for (var j = 0; j < 12; j++) { if (j === i || TR[j].k === 'G' || fs.n[j].off) continue; var m = fs.n[j], d = Math.hypot(m.x - n.x, m.y - n.y); if (d > .12 && d < bd) { bd = d; bj = j; } }
      if (bj >= 0) { n.mode = 'meet'; n.j = bj; n.mt = 3 + Math.random() * 2; return; } }
    n.mode = 'wander'; var a = Math.random() * 6.283, l = .1 + Math.random() * .22; n.tx = cl(n.x + Math.cos(a) * l, .09, .91); n.ty = cl(n.y + Math.sin(a) * l, GYv + .13, L - GYv - .13);
    if (inNet(n.tx, n.ty)) { n.tx = n.x; n.ty = n.y; } n.sp = (.035 + Math.random() * .05) * F8.fsk;
  }
  function fsStep(sim, dt) {
    var fs = sim.fs || fsInit(sim), inter = sim._inter, T = fs.t += dt, beat = F8.whbeat;
    if (inter) inter.t += dt;
    var anyMiss = false; if (inter && GEAR) for (var gi0 = 0; gi0 < 12 && !anyMiss; gi0++) if (TR[gi0].k !== 'G' && GEAR.missing(gi0).length) anyMiss = true;
    var phase = !inter ? 'play' : (inter.t < beat ? 'beat' : (!F8.iexit ? 'gather' : ((anyMiss ? inter.t < beat + F8.igather + 3 : inter.t < beat + Math.min(F8.igather, 1.5)) ? 'gather' : 'exit')));
    for (var i = 0; i < 12; i++) {
      var tr = TR[i]; if (tr.k === 'G') continue; var n = fs.n[i];
      if (sim.dn[i] > 0 || (sim.koff && sim.koff[i])) { var q0 = sim.pp(i); n.x = q0[0]; n.y = q0[1]; n.vx = n.vy = 0; continue; }
      var dvx = 0, dvy = 0, face = null;
      if (T >= beat) {
        n.mt -= dt;
        var ge = GEAR ? GEAR.missing(i) : [];
        if (ge.length && n.mode !== 'gear' && n.mode !== 'exit') {   // go for own gear only when it is within gearrad (intermission: always)
          var it = GEAR.items[i][ge[0]], dg = it ? Math.hypot(it.x - n.x, it.y - n.y) : 9;
          if (it && (dg < F8.gearrad || phase === 'gather') && F8.gearrad > 0) { n.mode = 'gear'; n.gi = ge[0]; n.mt = 99; n.gt0 = T; }
        }
        if (phase === 'exit' && n.mode !== 'exit') { n.mode = 'exit'; n.mt = 99; }
        if (n.mode === 'gear') { var it2 = GEAR.items[i] && GEAR.items[i][n.gi]; if (!it2 || it2.on || it2.x == null || T - n.gt0 > 8) { n.mode = 'stand'; n.mt = .5; } else { n.tx = it2.x; n.ty = it2.y; n.sp = (phase === 'gather' ? .17 : .1) * F8.fsk; } }
        else if (n.mode === 'exit') { var g = GATE[tr.t ? 1 : 0]; n.tx = g[0]; n.ty = g[1]; n.sp = .13 * F8.fsk; }
        else if (n.mt <= 0 && !(inter && phase === 'gather' && !GEAR.missing(i).length && n.mode === 'stand' && Math.random() < .5)) pickMode(sim, fs, i, n, inter);
        if (n.mode === 'wander' || n.mode === 'gear' || n.mode === 'exit') {
          var dx = n.tx - n.x, dy = n.ty - n.y, dm = Math.hypot(dx, dy);
          if (dm > .012) { var sp = Math.min(n.sp, dm * 1.6 + .01); dvx = dx / dm * sp; dvy = dy / dm * sp; } else if (n.mode === 'wander') { n.mode = 'stand'; n.mt = 1 + Math.random() * 2; }
        } else if (n.mode === 'meet' && n.j >= 0) {
          var m = fs.n[n.j], mx = m.x - n.x, my = m.y - n.y, md = Math.hypot(mx, my) || 1;
          if (md > .095) { var sp2 = Math.min(.07 * F8.fsk, (md - .085) * 1.8 + .01); dvx = mx / md * sp2; dvy = my / md * sp2; } face = Math.atan2(my, mx);
        }
        // pop gear: passing within gearpop of an own missing item
        if (GEAR && F8.gearpop > 0) { var gm2 = GEAR.missing(i); for (var k = 0; k < gm2.length; k++) { var q = GEAR.items[i][gm2[k]]; if (q && Math.hypot(q.x - n.x, q.y - n.y) < F8.gearpop) { gearPop(sim, i, gm2[k]); if (n.mode === 'gear') { n.mode = 'stand'; n.mt = .5; } break; } } }
      }
      // separation + keep-out
      for (var j2 = 0; j2 < 12; j2++) { if (j2 === i || TR[j2].k === 'G') continue; var o2 = fs.n[j2], sx = n.x - o2.x, sy = n.y - o2.y, sd = Math.hypot(sx, sy); if (sd < .07 && sd > 1e-4 && !o2.off) { var pu = (.07 - sd) * 1.6; dvx += sx / sd * pu; dvy += sy / sd * pu; } }
      if (phase !== 'exit' && n.mode !== 'exit' && !n.off) { if (inNet(n.x + dvx * .2, n.y + dvy * .2)) { var ny = n.y < L / 2 ? GYv + .14 : L - GYv - .14; dvy += (ny - n.y) * 1.2; } }
      var k2 = 1 - Math.exp(-dt * 2.6); n.vx += (dvx - n.vx) * k2; n.vy += (dvy - n.vy) * k2;
      n.x += n.vx * dt; n.y += n.vy * dt;
      if (n.mode === 'exit' || n.off) { n.x = cl(n.x, -.2, .93); n.y = cl(n.y, .06, L - .06); if (n.x < -.02) n.off = true; } else { n.x = cl(n.x, .07, .93); n.y = cl(n.y, GYv + .04, L - GYv - .04); }
      var u = projU(i, [n.x, n.y]), bq = B.pos(tr, u); sim.u[i] = u; sim.o[i][0] = n.x - bq[0]; sim.o[i][1] = n.y - bq[1];
      if (sim.uv) { sim.uv[i] = 0; } if (sim.lu) sim.lu[i] = 0;
      var spd = Math.hypot(n.vx, n.vy), hd = face != null ? face : (spd > .015 ? Math.atan2(n.vy, n.vx) : null);
      if (hd != null) { sim.fa[i] += cl(adiff(hd, sim.fa[i]), -3 * dt, 3 * dt); sim.ang[i] += cl(adiff(hd, sim.ang[i]), -3.5 * dt, 3.5 * dt); }
    }
    fs.off = 0; for (var q2 = 0; q2 < 12; q2++) if (fs.n[q2] && fs.n[q2].off) fs.off |= 1 << q2;
  }
  function gearPop(sim, i, item) {
    if (!GEAR) return; GEAR.pick(i, item); sim.gpkN = (sim.gpkN || 0) + 1; sim.gp = [i, sim.gpkN, GEAR.ITEMS.indexOf(item), Math.max(1, Math.min(3, Math.round(F8.gearfr)))]; stat(sim, 'gearPop');
  }
  function gearLive(sim) {
    if (!(F8.gearpop > 0) || !GEAR) return; var items = GEAR.items; for (var i in items) { var ii = +i; if (TR[ii].k === 'G' || sim.dn[ii] > 0) continue; var ms = GEAR.missing(ii); if (!ms.length) continue; var P = sim.pp(ii);
      for (var k = 0; k < ms.length; k++) { var q = items[i][ms[k]]; if (q && Math.hypot(q.x - P[0], q.y - P[1]) < F8.gearpop) { gearPop(sim, ii, ms[k]); break; } } }
  }
  function jumpCatch(sim, dt) {
    if (!(F8.jcatch > 0) || sim.c >= 0 || sim.pause > 0 || sim.pg || sim.launch || sim.inBox >= 0 || sim.over >= 0) return;
    var OT = B.OT2 || { hik: .17, hikv: 3.4 }, z = sim.z || 0, reach = OT.hik, top = reach * (1 + F8.jover); if (!(z > reach && z <= top)) return;
    var sp = Math.hypot(sim.v[0], sim.v[1]); if (sp > OT.hikv * 1.25) return; var clk = sim.clk || 0, best = -1, bd = 9; sim._jcT = sim._jcT || [];
    for (var i = 0; i < 12; i++) { if (TR[i].k === 'G' || i === sim.cool || sim.dn[i] > 0 || (sim.noCatch && sim.noCatch(i)) || (sim._jcT[i] || 0) > clk) continue;
      var P = sim.pp(i), rh = (sim.bodyCatchR(i) + .012) * 1.9 * sim.grabMul(i), d = Math.hypot(sim.p[0] - P[0], sim.p[1] - P[1]); if (d < rh && d < bd) { bd = d; best = i; } }
    if (best < 0) return; var j = best, caught = z <= reach * (1 + F8.jover * .5) ? 1 : 0; sim._jcT[j] = clk + 1.1; sim.jcN = (sim.jcN || 0) + 1;
    sim.jc = [j, sim.jcN, caught, Math.max(3, Math.min(5, Math.round(F8.jhang)))]; stat(sim, caught ? 'jcCatch' : 'jcMiss');
    if (caught) { sim.z = 0; sim.vz = 0; sim.c = j; sim.hold = 0; sim.side = 0; sim.to = -1; sim.aimA = null; sim.ev = 'jcatch'; sim.touch(j); }
  }
  var oStep = S.step;
  S.step = function (dt) {
    var live = dt > 0 && !this.pg && !(this.pause > 0);
    if (live) { try { jumpCatch(this, dt); gearLive(this); } catch (e) { if (!S._f118e) { S._f118e = 1; try { console.error('[v0.9.121 sim]', e); } catch (e2) { } } } }
    var r = oStep.apply(this, arguments);
    if (dt > 0) { try {
      if (this.pg && !(this.over >= 0) && F8.fsfree > 0 && this.mill && this.mill.ph === 'mill') fsStep(this, dt);
      else if (!this.pg && this.fs) { this.fs = null; this._inter = null; }
    } catch (e) { if (!S._f118e) { S._f118e = 1; try { console.error('[v0.9.121 fs]', e); } catch (e2) { } } } }
    return r;
  };
  var oFace = S.faceoff; S.faceoff = function () { var r = oFace.apply(this, arguments); this.fs = null; this._inter = null; return r; };
  var oRs = S.reset; S.reset = function () { var r = oRs.apply(this, arguments); this.fs = null; this._inter = null; this.jc = null; this.gp = null; this._jcT = []; return r; };
  var oPE = S.periodEnd; S.periodEnd = function () { var r = oPE.apply(this, arguments); if (!(this.over >= 0) && F8.fsfree > 0 && !r) { this._inter = { t: 0 }; this.fs = null; } return r; };
  var oSnap = S.snap; S.snap = function () { var o = oSnap.apply(this, arguments); o.jc = this.jc || null; o.gp = this.gp || null; o.fs118 = this.fs ? [this.fs.t < F8.whbeat ? 0 : 1, this.fs.off | 0, this._inter ? Math.round(this._inter.t * 10) / 10 : -1] : null; return o; };
  var oIn = S.input0; S.input0 = function (team, m, hand, allow) { var r3 = B._r3; if (m && (m.t === 'tap' || m.t === 'skip') && r3 && r3._ov && r3._ov.phase !== 'gone') return; return oIn.apply(this, arguments); };
  B.F118.fsStep = fsStep; B.F118.projU = projU;
})();

/* v0.9.119: a grounded loose puck must not stay marked airborne.
   After a short flick (or a soft landing) the `air` flag could stay true while z=0 and vz=0.
   The stick/body catch loop then skipped every skater (`if (this.air) continue`), so a slow puck
   slid past a held player. Taps ignore `air` and still popped it — matching the playtest report.
   Clear `air` when the puck is on the ice and not going up. Faceoff launch, goalie, and checks are unchanged. */
(function (root) {
  var B = root.Bubble, S = B && B.Sim && B.Sim.prototype;
  if (!S || S._air119) return; S._air119 = 1;
  var oStep = S.step;
  S.step = function (dt) {
    if (this.c < 0 && !this.launch && !this.pg && (this.z || 0) < .016 && (this.vz || 0) <= 0) this.air = false;
    return oStep.apply(this, arguments);
  };
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));

/* v0.9.121 (HP-20): held-skater reach, AI unstick poke, AI lane stretch, haptic/goalie/view dials (B.F121).
   HELD REACH: the skater under your thumb catches a slow loose puck at hcatchk x his normal stick-catch radius, and reels in a slow puck
   (< hreelv) inside hreel x the tap-to-shoot radius (TAP.pr) with an hreelk pull, so his reach is bigger than tap reach. Cost: one 12-loop compare per step.
   AI POKE: a slow loose puck pinned on the boards / behind a net for > pokestall s gets poked loose by the nearest unheld skater whose blade is within pokeR
   (pokecd s cooldown each). If nobody can reach it for 3x pokestall the puck squirts out toward the slot (boards/net corner rattle). Cost: one 12-loop per step while stalled.
   AI STRETCH: an AI centre now and then (aistr episodes/min) drifts off his lane up to aistrmax, full near centre ice and tapering to 0 by the blue lines. Cost: negligible. */
(function (root) {
  var B = root.Bubble, S = B && B.Sim && B.Sim.prototype; if (!S || S._f121) return; S._f121 = 1;
  var TR = B.TR, L = B.L || 2, GY = B.GY || .128, BL = B.BL || .66;
  function qn(k, d) { var m = typeof location !== 'undefined' && String(location.search || '').match(new RegExp('[?&]' + k + '=(-?[\\d.]+)')); return m ? parseFloat(m[1]) : d; }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  var F = B.F121 = {
    fingline: qn('fingline', 0), ovpanv: qn('ovpanv', 1),
    hcatchk: qn('hcatchk', 1.25), hreel: qn('hreel', 1.1), hreelk: qn('hreelk', 5), hreelv: qn('hreelv', .7),
    aipoke: qn('aipoke', 1), pokestall: qn('pokestall', .7), pokeR: qn('poker', .1), pokesp: qn('pokesp', .8), pokecd: qn('pokecd', .6),
    aistr: qn('aistr', 1.5), aistrmax: qn('aistrmax', .1),
    hap: qn('hap', 1), haplock: qn('haplock', 1), haphit: qn('haphit', 1), hapmate: qn('hapmate', 1), hapjar: qn('hapjar', 1), hapjarpk: qn('hapjarpk', 1.2),
    gcovfr: qn('gcovfr', 1), gpopfr: qn('gpopfr', 1), log: { hcatch: 0, reel: 0, poke: 0, squirt: 0, str: 0 } };
  function live(s) { return !s.pg && !(s.pause > 0) && !s.launch && !(s.inBox >= 0) && !s.ft && !(s.over >= 0); }
  function heldReach(s, dt) {
    if (s.c >= 0 || s.air || (s.z || 0) > .016 || !live(s)) return;
    var sp = Math.hypot(s.v[0], s.v[1]), rr = ((B.TAP && B.TAP.pr) || .158) * F.hreel, best = -1, bd = 9, bt = null;
    for (var i = 0; i < 12; i++) { if (TR[i].k === 'G' || !s.fg(i) || s.dn[i] > 0 || i === s.cool || (s.noCatch && s.noCatch(i))) continue;
      var t = s.tip(i), d = Math.hypot(t[0] - s.p[0], t[1] - s.p[1]); if (d < bd) { bd = d; best = i; bt = t; } }
    if (best < 0) return;
    if (sp < 1.2 && bd < s.stickCatchR(best) * F.hcatchk) { s.c = best; s.hold = 0; s.side = 0; s.to = -1; s.aimA = null; if (s.touch) s.touch(best); F.log.hcatch++; return; }
    if (sp < F.hreelv && bd < rr && bd > 1e-4 && F.hreelk > 0) { var a = F.hreelk * (1 - bd / rr * .5) * dt, ux = (bt[0] - s.p[0]) / bd, uy = (bt[1] - s.p[1]) / bd, vn = s.v[0] * ux + s.v[1] * uy;
      s.v[0] = (s.v[0] - vn * ux) * (1 - Math.min(1, 4 * dt)) + (vn + a) * ux; s.v[1] = (s.v[1] - vn * uy) * (1 - Math.min(1, 4 * dt)) + (vn + a) * uy; F.log.reel++; }
  }
  function aiPoke(s, dt) {
    if (!(F.aipoke > 0) || s.c >= 0 || !live(s) || (s.z || 0) > .02) { s._stl = 0; return; }
    var p = s.p, sp = Math.hypot(s.v[0], s.v[1]), behind = p[1] < GY + .01 || p[1] > L - GY - .01, boards = p[0] < .07 || p[0] > .93 || p[1] < .12 || p[1] > L - .12;
    if (sp > .25 || !(behind || boards)) { s._stl = 0; return; }
    s._stl = (s._stl || 0) + dt; if (s._stl < F.pokestall) return;
    var clk = s.clk || 0, best = -1, bd = 9; s._pkT = s._pkT || [];
    for (var i = 0; i < 12; i++) { if (TR[i].k === 'G' || s.fg(i) || s.dn[i] > 0 || (s._pkT[i] || 0) > clk) continue; var t = s.tip(i), d = Math.hypot(t[0] - p[0], t[1] - p[1]); if (d < F.pokeR && d < bd) { bd = d; best = i; } }
    var tx = .5, ty = p[1] < L / 2 ? GY + .35 : L - GY - .35, k = 0;
    if (behind && Math.abs(p[0] - .5) < .2) tx = .5 + (p[0] < .5 ? -1 : 1) * .3;   // behind the net: out around the near post
    if (best >= 0) { s._pkT[best] = clk + F.pokecd; k = F.pokesp; F.log.poke++; s.ev = 'poke'; s.ang[best] = Math.atan2(p[1] - s.pp(best)[1], p[0] - s.pp(best)[0]); }
    else if (s._stl > F.pokestall * 3) { k = F.pokesp * .55; F.log.squirt++; }
    if (!k) return; var a = Math.atan2(ty - p[1], tx - p[0]) + (Math.random() - .5) * 1.1; s.v = [Math.cos(a) * k, Math.sin(a) * k]; s.cool = -1; s._stl = 0;
  }
  function aiStretch(s, dt) {
    if (!(F.aistr > 0) || !live(s)) return; s._ast = s._ast || [];
    for (var i = 0; i < 12; i++) { var tr = TR[i], t = tr.t; if (tr.k !== 'C' || !s.ai[t] || s.fg(i) || s.dn[i] > 0 || (s.koff && s.koff[i]) || (s.ko[i][0] || s.ko[i][1])) { s._ast[i] = null; continue; }
      var E = s._ast[i]; if (!E) { if (Math.random() < F.aistr / 60 * dt) { var bq = B.pos(tr, s.u[i]); E = s._ast[i] = { t: 0, T: 1.2 + Math.random() * 1.8, sd: (s.p[0] - bq[0]) > .01 ? 1 : (s.p[0] - bq[0]) < -.01 ? -1 : (Math.random() < .5 ? -1 : 1) }; F.log.str++; } else continue; }
      E.t += dt; if (E.t > E.T) { s._ast[i] = null; continue; }
      var b = B.pos(tr, s.u[i]), dy = Math.abs(b[1] - L / 2), span = L / 2 - BL, taper = cl((span - dy) / Math.max(.01, span * .6), 0, 1), env = Math.sin(Math.PI * E.t / E.T), tgt = E.sd * F.aistrmax * taper * env;
      tgt = cl(b[0] + tgt, .06, .94) - b[0]; var o = s.o[i]; o[0] += (tgt - o[0]) * (1 - Math.exp(-dt * 30)); }
  }
  var oStep = S.step;
  S.step = function (dt) { var r = oStep.apply(this, arguments); if (dt > 0) { try { heldReach(this, dt); aiPoke(this, dt); aiStretch(this, dt); } catch (e) { if (!S._f121e) { S._f121e = 1; try { console.error('[v0.9.121 sim]', e); } catch (e2) { } } } } return r; };
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));

/* v0.9.125 cover gate (outermost gmStep wrapper). */
(function (root) {
  var B = root.Bubble, S = B && B.Sim && B.Sim.prototype; if (!S || S._gc125) return; S._gc125 = 1; var E = B.GEO;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  /* v0.9.125 COVER GATE: the goalie only DROPS to cover a loose puck (mode 5, not holding it) when the puck is slow and right in front of him
     (within ?gcovd rink units of his feet, inside his crease ?gcovcr from the goal line, in front of the goal line). On shots / faster pucks he uses a
     save (block mode 8) and stays up. Holding it under the pads (c === goalie) is untouched. ?gcovgate=0 restores 124 behaviour. */
  var F125 = B.F125 = { gcovgate: qn('gcovgate', 1), gcovsp: qn('gcovsp', .45), gcovd: qn('gcovd', .1), gcovcr: qn('gcovcr', .17), log: { cover: 0, gate: 0 } };
  var oGmG = S.gmStep;
  S.gmStep = function (dt) { var r = oGmG.apply(this, arguments); if (!(F125.gcovgate > 0) || !this.gm) return r;
    for (var t = 0; t < 2; t++) { var cur = this.gm[t], g = t * 6; if (!cur || cur[0] !== 5 || this.c === g) continue;
      var G = this.pp(g); try { if (this.gkFeetPos) G = this.gkFeetPos(g) || G; } catch (e) {}
      var sp = Math.hypot(this.v[0], this.v[1]), d = Math.hypot(this.p[0] - G[0], this.p[1] - G[1]), gl = t ? E.GY : E.L - E.GY, dg = t ? this.p[1] - gl : gl - this.p[1];
      var ok = this.c < 0 && sp <= F125.gcovsp && d <= F125.gcovd && dg > -.01 && dg <= F125.gcovcr && (this.z || 0) < .025;
      if (ok) { F125.log.cover++; continue; }
      this.gm[t] = [8, cur[1], cur[2], cur[3] != null ? cur[3] : 1, cur[4] != null ? cur[4] : (cur[1] >= G[0] ? 1 : -1)]; F125.log.gate++; }
    return r; };
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));

/* v0.9.126 RIPPED SHOT INTO A BODY: when a fast loose puck (speed >= ?bhitv) bumps a skater's body (ev 'bump', not a stick bump / goalie save), it loses ?bhitabs of its
   momentum (default .6 -> keeps 40%) and gets spin (?bhitspin, visual-only spin rate on snap.psp). Straight-on hits (head-on within ?bhitang of the normal) thud and drop
   (extra ?bhitdrop damping); glancing hits ricochet. Cost: a handful of compares per step, only on a bump. ?bhit=0 = 125 behaviour. */
(function (root) {
  var B = root.Bubble, S = B && B.Sim && B.Sim.prototype; if (!S || S._bh126) return; S._bh126 = 1;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F126 = B.F126 || {}; var DEF = { bhit: 1, bhitv: 1.6, bhitabs: .6, bhitspin: 14, bhitdrop: .5, bhitang: .45 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]); F.log = F.log || {};
  var oStep = S.step;
  S.step = function (dt) {
    var pv = [this.v[0], this.v[1]], pc = this.c, pp = [this.p[0], this.p[1]];
    var r = oStep.apply(this, arguments);
    if (this.psp) { this.psp *= Math.exp(-dt * 2.2); if (Math.abs(this.psp) < .05) this.psp = 0; }
    try {
      if (F.bhit > 0 && pc < 0 && this.c < 0 && this.ev === 'bump') {
        var sp0 = Math.hypot(pv[0], pv[1]);
        if (sp0 >= F.bhitv) {
          // nearest skater body to the puck = the one it hit
          var bi = -1, bd = 9; for (var i = 0; i < 12; i++) { if (B.TR[i].k === 'G') continue; var q = this.pp(i), d = Math.hypot(q[0] - this.p[0], q[1] - this.p[1]); if (d < bd) { bd = d; bi = i; } }
          if (bi >= 0 && bd < .12) {
            var q2 = this.pp(bi), nx = this.p[0] - q2[0], ny = this.p[1] - q2[1], nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
            var head = -(pv[0] * nx + pv[1] * ny) / sp0;   // 1 = straight on
            var keep = 1 - Math.max(0, Math.min(.95, F.bhitabs)); if (head > 1 - F.bhitang * .5) keep *= (1 - F.bhitdrop * .5);
            this.v[0] *= keep; this.v[1] *= keep;
            var tang = pv[0] * -ny + pv[1] * nx; this.psp = (tang >= 0 ? 1 : -1) * F.bhitspin * Math.min(2, sp0 / 2) * (1 - .5 * Math.max(0, head));
            this.bh126 = [((this.bh126 || [0])[0] + 1) % 1000, bi, Math.round(sp0 * 100) / 100, head > 1 - F.bhitang * .5 ? 1 : 0];
            F.log.body = (F.log.body || 0) + 1;
          }
        }
      }
    } catch (e) { if (!F.log.err) F.log.err = String(e); }
    return r;
  };
  var oSnap = S.snap; S.snap = function () { var o = oSnap.apply(this, arguments); o.psp = this.psp ? Math.round(this.psp * 10) / 10 : 0; o.bh126 = this.bh126 || null; o.lch = this.launch ? 1 : 0; return o; };
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));

/* v0.9.129 NET: (a) the window in which the net is even ABLE to come off shrinks from 1/3 to ?netable (default .2 = 1/5) of the lock cycle
   (NLK lockon 2.0 s locked / lockoff 1.0 s unlocked -> unlocked = netable/(1-netable) * lockon). (b) a puck that ricocheted / was deflected
   (board, dome, rim, post, bar, mesh, player bump/thud, save, padsave, glove, own block) since the last shot/pass/release can never knock the net off:
   it only rattles hard (velocity kick x ?netratk). Direct shots still need a strong hit (J >= Jpop) as before. Cost: a few compares per step. */
(function (root) {
  var B = root.Bubble, S = B && B.Sim && B.Sim.prototype; if (!S || S._net129 || !B.NETP) return; S._net129 = 1;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F129 = B.F129 || {}; if (F.netable == null) F.netable = qn('netable', .2); if (F.netratk == null) F.netratk = qn('netratk', 1.6); if (F.netdefl == null) F.netdefl = qn('netdefl', 1);
  F.netlog = F.netlog || {};
  var NLK = B.NLK; if (NLK) { var on0 = NLK.on; NLK.able129 = F.netable; NLK.off = Math.max(.01, on0 * F.netable / Math.max(.01, 1 - F.netable)); }
  var DEFL = { boardping: 1, dome: 1, rim: 1, bar: 1, post: 1, mesh: 1, netbang: 1, bump: 1, thud: 1, save: 1, padsave: 1, glove: 1, ownblock: 1, knock: 1, catch: 0 };
  var DIRECT = { shot: 1, onetimer: 1, pass: 1, launch: 1 };
  var oStep = S.step;
  S.step = function (dt) { var r = oStep.apply(this, arguments); var e = this.ev;
    if (e) { if (DIRECT[e]) { this._defl129 = 0; } else if (DEFL[e]) { this._defl129 = 1; } }
    if (this.c >= 0) this._defl129 = 0;
    return r; };
  var oPop = S.netPop;
  S.netPop = function (gs, J, nx, ny) {
    if (NLK && Math.abs((NLK.able129 || 0) - F.netable) > 1e-9) { NLK.able129 = F.netable; NLK.off = Math.max(.01, NLK.on * F.netable / Math.max(.01, 1 - F.netable)); }
    if (F.netdefl > 0 && this._defl129) { var NETP = B.NETP, b = NETP.b[gs]; F.netlog.deflBlocked = (F.netlog.deflBlocked || 0) + 1;
      if (b && !b.off) { var k = F.netratk || 1; b.vz += .03 * k; b.vp += (Math.random() - .5) * 2 * k; b.vr += (Math.random() - .5) * 2 * k; b.vw += (Math.random() - .5) * 2 * k; b.wear = Math.min(b.wear, .6); }
      return; }
    return oPop.apply(this, arguments); };
})(typeof window !== 'undefined' ? window : this);

/* v0.9.130 GOALIE SAVE REWORK (item 11) + GLOVE CATCH (correction b).
   - Drop/cover (mode 5, not holding) only for a loose, slow puck inside a BIG scoop sphere (?gscoopr, default .2 rink units) around his feet, in front of the goal line,
     and NOT while a shot is live toward his net (?gshotlive s after a shot/onetimer/pass, default 1.2) unless the puck has died (speed < ?gdeadsp). Otherwise -> positional save (block 8).
   - Shots straight at his body (|predicted x - his x| < ?gbodyx) -> butterfly block (mode 3, knees down, body closed). Wide shots (|off| > ?gwidex) -> launch/lunge (mode 4).
   - Wrong-side fix: a side save (modes 2/4/8 with a side) whose target is on the opposite side of his body from the puck's predicted arrival x is flipped to the puck side.
   - Glove catch: a loose puck arriving high (z >= ?gglovez) within ?gglovecatch of his glove side / body, moving toward him, is caught in the glove (ev 'glove', hc counter for the snap clip),
     with probability ?gglovep. Visual: snap glove clip is requested via snap.g130 = [serial, team, side].
   Cost: a few compares per goalie per step. */
(function (root) {
  var B = root.Bubble, S = B && B.Sim && B.Sim.prototype, E = B && B.GEO; if (!S || S._gk130) return; S._gk130 = 1;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F130 = B.F130 || {};
  var DEF = { gkrework: 1, gscoopr: .2, gshotlive: 1.2, gdeadsp: .35, gbodyx: .035, gwidex: .075, gsidefix: 1, gglove: 1, gglovez: .014, gglovecatch: .085, gglovep: .85 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]); var LG = F.log = F.log || {};
  var oStep = S.step;
  S.step = function (dt) { var r = oStep.apply(this, arguments);
    try { var e = this.ev; if (e === 'shot' || e === 'onetimer' || e === 'pass' || e === 'launch') this._shotT130 = this.clk || 0;
      // glove catch
      if (F.gglove > 0 && this.c < 0 && !this.pg && !(this.pause > 0)) {
        for (var t = 0; t < 2; t++) { var g = t * 6; if (this.dn && this.dn[g] > 0) continue; var G = this.pp(g);
          /* v0.9.131 fix: the end is taken from where the goalie stands (130 used the opposite goal line for each team, so "in front of him" and
             "moving toward him" were both tested at the far end -> never true). Height: incoming lifted pucks near the net sit around z .015-.03,
             so the old .045 minimum was above almost all of them. */
          var gy = G[1] < E.L / 2 ? E.GY : E.L - E.GY, dir = gy < E.L / 2 ? -1 : 1;
          var dg = (this.p[1] - gy) * -dir; if (dg < -.01 || dg > .18) continue;           // in front of his goal line, close
          if (this.v[1] * dir <= .3) continue;                                             // moving toward his net
          LG.gloveToward = (LG.gloveToward || 0) + 1;
          var dx = this.p[0] - G[0]; if ((this.z || 0) < F.gglovez) continue; LG.gloveHigh = (LG.gloveHigh || 0) + 1;
          if (Math.abs(dx) > F.gglovecatch) continue; LG.gloveReach = (LG.gloveReach || 0) + 1;
          if (Math.hypot(dx, dg) > .12) continue;
          if (Math.random() > F.gglovep) { LG.gloveMiss = (LG.gloveMiss || 0) + 1; this._gloveSkip = (this.clk || 0); continue; }
          var hz = this.z || 0; this.z = 0; this.vz = 0; this.c = g; this.hold = 0; this.side = 0; this.to = -1; this.v = [0, 0];
          this.ev = 'glove'; this.hcN = (this.hcN || 0) + 1; this.hc = [g, this.hcN, Math.round(hz * 1000) / 1000];
          this.g130 = [((this.g130 || [0])[0] + 1) % 1000, t, dx >= 0 ? 1 : 2]; LG.glove = (LG.glove || 0) + 1; break; } }
    } catch (x) { if (!LG.errS) LG.errS = String(x); }
    return r; };
  var oSnap = S.snap; S.snap = function () { var o = oSnap.apply(this, arguments); o.g130 = this.g130 || null; return o; };
  function F125ok(sim, t, g, G, sp, gy, dir) { var d = Math.hypot(sim.p[0] - G[0], sim.p[1] - G[1]), dgl = (sim.p[1] - gy) * -dir, clk = sim.clk || 0;
    var shotLive = sim._shotT130 != null && clk - sim._shotT130 < F.gshotlive && sp >= F.gdeadsp;
    return sp <= Math.max(F.gdeadsp, (B.F125 && B.F125.gcovsp) || .45) * 1.6 && d <= F.gscoopr && dgl > -.01 && (sim.z || 0) < .03 && !shotLive; }
  var oGm = S.gmStep;
  S.gmStep = function (dt) { var r = oGm.apply(this, arguments); if (!(F.gkrework > 0) || !this.gm) return r;
    try { var clk = this.clk || 0, sp = Math.hypot(this.v[0], this.v[1]);
      for (var t = 0; t < 2; t++) { var cur = this.gm[t], g = t * 6; if (!cur) continue; var m = cur[0];
        var G = this.pp(g); try { if (this.gkFeetPos) G = this.gkFeetPos(g) || G; } catch (e) {}
        var gy = t ? E.GY : E.L - E.GY, dir = gy > E.L / 2 ? 1 : -1;
        if (m === 8 && this.c < 0 && F125ok(this, t, g, G, sp, gy, dir)) { this.gm[t] = [5, cur[1], cur[2]]; cur = this.gm[t]; m = 5; LG.scoopFrom8 = (LG.scoopFrom8 || 0) + 1; }
        if (m === 5 && this.c !== g) {
          var d = Math.hypot(this.p[0] - G[0], this.p[1] - G[1]), dgl = (this.p[1] - gy) * -dir;
          var shotLive = this._shotT130 != null && clk - this._shotT130 < F.gshotlive && sp >= F.gdeadsp;
          var ok = this.c < 0 && sp <= Math.max(F.gdeadsp, (B.F125 && B.F125.gcovsp) || .45) * 1.6 && d <= F.gscoopr && dgl > -.01 && (this.z || 0) < .03 && !shotLive;
          if (!ok) { this.gm[t] = [8, cur[1], cur[2], 1, cur[1] >= G[0] ? 1 : -1]; LG.dropBlocked = (LG.dropBlocked || 0) + 1; }
          else { LG.scoop = (LG.scoop || 0) + 1; if (d > ((B.F125 && B.F125.gcovd) || .1)) LG.scoopWide = (LG.scoopWide || 0) + 1; }
          continue; }
        // shot classification + side fix
        if (this.c < 0 && (m === 2 || m === 3 || m === 4 || m === 7 || m === 8) && this.v[1] * dir > .3) {
          var tt = (gy - this.p[1]) * dir / (this.v[1] * dir), px = tt > 0 && tt < 1.5 ? this.p[0] + this.v[0] * tt : this.p[0], off = px - G[0], ao = Math.abs(off);
          if (!cur._c130 && (m === 2 || m === 4 || m === 8)) { var nm = m;
            if (ao < F.gbodyx && (this.z || 0) < .05) nm = 3; else if (ao > F.gwidex && m !== 4) nm = 4;
            if (nm !== m) { this.gm[t] = [nm, Math.round(px * 1000) / 1000, cur[2], cur[3], off >= 0 ? 1 : -1]; LG['cls' + nm] = (LG['cls' + nm] || 0) + 1; cur = this.gm[t]; m = nm; } }
          if (F.gsidefix > 0 && (m === 2 || m === 4) && ao > .02) { var want = px >= G[0] ? 1 : -1; if (Math.abs(cur[1] - px) > .03 && (cur[1] - G[0]) * (px - G[0]) < 0) { this.gm[t] = [m, Math.round(px * 1000) / 1000, cur[2], cur[3], want]; LG.sideFix = (LG.sideFix || 0) + 1; } }
        } }
    } catch (x) { if (!LG.errG) LG.errG = String(x); }
    return r; };
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));

/* v0.9.132 SIM
   1 ?gkshotonly 1: save poses (modes 2,3,4,7,8 from the shot read) only while a shot is live toward his net (?gkshotwin s after a shot/onetimer/pass by the other team,
     or a loose puck moving at him faster than ?gkshotv). Otherwise he stays ready (mode 1). Cover (5) and post (6) untouched.
   2 ?gtrapflat 1: while he holds the puck down (cover, gkh 2) the puck is flat on the ice (z 0, no vertical speed), spin 0, and it rides with him; his own motion is damped
     to leftover momentum (?gtrapdamp per s), no extra moving around.
   3 ?gglovelock 1: after a glove catch the puck may spin for ?gglovespin s, then locks with no spin.
   4 ?gwhist .15 s: in a real game (not practice) a glove catch or held cover blows the whistle gwhist s after the catch. Practice keeps the current loop.
   5 ?greadyfast 1: save-pose holds shortened (GM.hold / GM.holdN x ?gholdk .45) so he is back to ready fast; an incoming shot still overrides immediately.
   6 jump catch: hang frames default ?jhang 2 (was 4), clamp widened to 1..5.
   Cost: a handful of compares per goalie per step. */
(function (root) {
  var B = root.Bubble, S = B && B.Sim && B.Sim.prototype, E = B && B.GEO, TR = B && B.TR; if (!S || S._s132) return; S._s132 = 1;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F132 = B.F132 || {};
  var DEF = { gkshotonly: 1, gkshotwin: 1.6, gkshotv: .6, gtrapflat: 1, gtrapdamp: 6, gglovelock: 1, gglovespin: .12, gwhist: .15, gwhiston: 1, greadyfast: 1, gholdk: .45 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]); var LG = F.log = F.log || {};
  var isPractice = typeof location !== 'undefined' && /practice/.test(location.pathname);
  try {  } catch (e) { }
  var oStep = S.step;
  S.step = function (dt) {
    var c0 = this.c, r = oStep.apply(this, arguments);
    try {
      var e = this.ev, clk = this.clk || 0;
      if (e === 'shot' || e === 'onetimer') { this._sh132 = clk; }
      this.gkh = this.gkh || [0, 0];
      for (var t = 0; t < 2; t++) { var g = t * 6;
        if (this.c === g) {
          if (c0 !== g) { this._gkHoldT = 0; this._gkHoldKind = this.gkh[t]; LG.gkCatch = (LG.gkCatch || 0) + 1; }
          this._gkHoldT = (this._gkHoldT || 0) + dt;
          var glove = this.gkh[t] === 1;
          // 2 cover trap
          if (F.gtrapflat > 0 && !glove) { this.z = 0; this.vz = 0; if (this.pw) { this.pw[0] = this.pw[1] = this.pw[2] = 0; } if (this.pn) this.pn = [0, 0, 1];
            var dmp = Math.exp(-(F.gtrapdamp || 0) * dt); if (this.gv) { } LG.trap = (LG.trap || 0) + 1; this._trapDamp = dmp; }
          // 3 glove lock
          if (F.gglovelock > 0 && glove && this._gkHoldT > F.gglovespin && this.pw) { this.pw[0] = this.pw[1] = this.pw[2] = 0; }
          // 4 whistle
          if (F.gwhiston > 0 && !isPractice && this._gkHoldT >= F.gwhist && !(this.pause > 0) && !this.pg && !(glove === false && window.Bubble.F134 && Bubble.F134.gcoverwh > F.gwhist))   /* v0.9.134: covers use gcoverwh (below) */ { LG.whistle = (LG.whistle || 0) + 1; this.freeze(); this._gkHoldT = 0; }
        } }
    } catch (x) { if (!LG.errS) LG.errS = String(x); }
    return r; };
  // 2: damp goalie movement while trapping: scale his track velocity after the step
  var oGm = S.gmStep;
  S.gmStep = function (dt) {
    var r = oGm.apply(this, arguments);
    try {
      var clk = this.clk || 0;
      if (F.gkshotonly > 0 && this.gm) {
        for (var t = 0; t < 2; t++) { var cur = this.gm[t], m = cur && cur[0]; if (!cur || !(m === 2 || m === 3 || m === 4 || m === 7 || m === 8)) continue;
          var g = t * 6, G = this.pp(g), gy = G[1] < E.L / 2 ? E.GY : E.L - E.GY, dir = gy < E.L / 2 ? -1 : 1;
          var shotRecent = this._sh132 != null && clk - this._sh132 < F.gkshotwin;
          var toward = this.c < 0 && this.v[1] * dir > F.gkshotv && (gy - this.p[1]) * dir > -.02;
          if (!(shotRecent && toward) && !(toward && this._sh132 != null && clk - this._sh132 < F.gkshotwin * 2)) { this.gm[t] = [1, G[0], cur[2]]; LG.preShotBlocked = (LG.preShotBlocked || 0) + 1; } } }
      // 2: trap drift
      if (F.gtrapflat > 0 && this.c >= 0 && TR[this.c] && TR[this.c].k === 'G' && this.gkh && this.gkh[TR[this.c].t] === 2 && this._trapDamp) {
        var i = this.c; if (this.gvu && this.gvu[i] != null) this.gvu[i] *= this._trapDamp; }
    } catch (x) { if (!LG.errG) LG.errG = String(x); }
    return r; };
  // 5: shorter holds
  setTimeout(function () { try { if (F.greadyfast > 0 && B.GM) { B.GM.hold *= F.gholdk; B.GM.holdN *= F.gholdk; } } catch (e) { } }, 0);
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));

/* v0.9.134 GOALIE DROP / HOLD (Justin D).
   - ?gdropstrict 1: a drop to cover (mode 5, not yet holding) only when the puck is loose, inside his sphere (?gscoopr), slow (<= ?gdropv .3) and low (z < ?gdroplow .012),
     and no shot is live toward his net (?gshotlive after a shot/onetimer) unless the puck is nearly dead (<= ?gdropdead .12). Rebounds off a save count as still live. Otherwise he stays up (block 8).
   - ?gholdkeep 1: once he holds a covered puck (down hold) he keeps it: pokes/steals and shake-offs are undone unless ?gpokemeter hard pokes land (?gpokemeter 4, each poke counts once per ?gpokegap .18 s).
   - ?gcoverwh 1.5 s: in a real game the whistle after a held COVER comes gcoverwh s after he gets it; glove catches keep the quick ?gwhist (.15).
   Cost: a few compares per goalie per step. */
(function (root) {
  var B = root.Bubble, S = B && B.Sim && B.Sim.prototype, E = B && B.GEO, TR = B && B.TR; if (!S || S._gk134) return; S._gk134 = 1;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F134 = B.F134 || {};
  var DEF = { gdropstrict: 1, gdropv: .3, gdroplow: .012, gdropdead: .12, gholdkeep: 1, gpokemeter: 4, gpokegap: .18, gcoverwh: 1.5 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]); var LG = B.log134 = B.log134 || {};
  var isPractice = typeof location !== 'undefined' && /practice/.test(location.pathname);
  var oStep = S.step;
  S.step = function (dt) {
    var c0 = this.c, e0 = this.ev, r = oStep.apply(this, arguments);
    try {
      if (F.gholdkeep > 0 && c0 >= 0 && TR[c0] && TR[c0].k === 'G' && this.gkh && this._gkWasDown && this.c !== c0 && !(this.pause > 0) && !this.pg) {
        // he lost a covered puck this step: count it as a poke; restore unless the meter is full
        var now = this.clk || 0;
        if (this._pokeLast == null || now - this._pokeLast >= F.gpokegap) { this._pokeN = (this._pokeN || 0) + 1; this._pokeLast = now; }
        if (this._pokeN < F.gpokemeter) {
          var loser = this.c; this.c = c0; if (loser >= 0) { this.cool = loser; this.coolT = Math.max(this.coolT || 0, .2); }
          this.gkh[TR[c0].t] = 2; this.ev = e0 === this.ev ? e0 : ''; this._gkRestored = 1; LG.pokeHeld = (LG.pokeHeld || 0) + 1;
        } else { LG.pokeFreed = (LG.pokeFreed || 0) + 1; this._pokeN = 0; }
      }
      this._gkWasDown = this.c >= 0 && TR[this.c] && TR[this.c].k === 'G' && this.gkh && this.gkh[TR[this.c].t] === 2;
      if (this.c < 0 || !this._gkWasDown) { if (this.c < 0) this._pokeN = this._gkWasDown ? this._pokeN : 0; }
      // cover whistle timing
      if (this.c >= 0 && TR[this.c] && TR[this.c].k === 'G') {
        var t = TR[this.c].t; if (c0 !== this.c) this._hold134 = 0; this._hold134 = (this._hold134 || 0) + dt;
        var cover = this.gkh && this.gkh[t] === 2;
        if (cover && !isPractice && this._hold134 >= F.gcoverwh && !(this.pause > 0) && !this.pg) { LG.coverWhistle = (LG.coverWhistle || 0) + 1; this.freeze(); this._hold134 = 0; }
      } else this._hold134 = 0;
    } catch (x) { if (!LG.errS) LG.errS = String(x); }
    return r; };
  // the 132 quick whistle must not fire early on a cover: only glove catches use gwhist
  var F132 = B.F132;
  var oFr = S.freeze;
  // strict drop gate (outermost gmStep wrapper)
  var oGm = S.gmStep;
  S.gmStep = function (dt) {
    var r = oGm.apply(this, arguments);
    try {
      if (F.gdropstrict > 0 && this.gm) { var F130 = B.F130 || {}, clk = this.clk || 0;
        for (var t = 0; t < 2; t++) { var cur = this.gm[t], g = t * 6; if (!cur || cur[0] !== 5 || this.c === g) continue;
          var G = this.pp(g); try { if (this.gkFeetPos) G = this.gkFeetPos(g) || G; } catch (e) { }
          var sp = Math.hypot(this.v[0], this.v[1]), d = Math.hypot(this.p[0] - G[0], this.p[1] - G[1]), gl = G[1] < E.L / 2 ? E.GY : E.L - E.GY, dir = gl < E.L / 2 ? -1 : 1;
          var shotLive = this._shotT130 != null && clk - this._shotT130 < (F130.gshotlive || 1.2);
          var toward = this.v[1] * dir > .2 && (gl - this.p[1]) * dir > -.02;
          var ok = this.c < 0 && d <= (F130.gscoopr || .2) && sp <= F.gdropv && (this.z || 0) < F.gdroplow && !((shotLive || toward) && sp > F.gdropdead);
          if (!ok) { this.gm[t] = [8, cur[1], cur[2], cur[3] != null ? cur[3] : 1, cur[4] != null ? cur[4] : 1]; LG.dropBlocked = (LG.dropBlocked || 0) + 1; } else LG.dropOk = (LG.dropOk || 0) + 1; } }
    } catch (x) { if (!LG.errG) LG.errG = String(x); }
    return r; };
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));

/* v0.9.136 GOALIE SLAP CLEAR (Justin: Hockey_Goalie__FOuttaHerev01, 24 f @ 24 fps).
   - Trigger (live play): a slow loose puck (?gslapv .45 max speed) trickling toward him, in front of him within ?gslapr .2, not during a live shot
     (?gshotlive after a shot). Rolled once per approach with chance ?gslapch (.5). Used instead of the scoop/cover.
   - Clip timing from the start: f15-17 = impact window (.583-.708 s). A puck in the zone in front of him (within ?gslapr, in front of the goal line side)
     during that window is blasted at ?gslapk (1.6 rink units/s) in a random direction within +-?gslapsp (40 deg) of straight out from his net. Outside the window: plain physics.
   - After a cover whistle (pg), with chance ?gslapwh (.35), he plays the clip cosmetically; at its impact the puck is smacked away visually (it is reset at the faceoff anyway).
   - Event for the view: sim.sl136 = [serial, team, kind 0 live / 1 whistle]. ?gslap 0 disables.
   Cost: a handful of compares per goalie per step. */
(function (root) {
  var B = root.Bubble, S = B && B.Sim && B.Sim.prototype, E = B && B.GEO, TR = B && B.TR; if (!S || S._slap136) return; S._slap136 = 1;
  var Q = typeof location !== 'undefined' ? String(location.search || '') : '';
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var v = parseFloat(m[1]); return isNaN(v) ? d : v; }
  var F = B.F136 = B.F136 || {};
  var DEF = { gslap: 1, gslapk: 1.6, gslapsp: 40, gslapch: .5, gslapwh: .35, gslapv: .45, gslapr: .2 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]); var LG = B.log136 = B.log136 || {};
  var T_IMP0 = 14 / 24, T_IMP1 = 17 / 24, T_END = 23 / 24;
  function blast(sim, t, k) {
    var G = sim.pp(t * 6), gl = G[1] < E.L / 2 ? -1 : 1;    // outward direction along rink y: away from his own goal line
    var base = gl < 0 ? Math.PI / 2 : -Math.PI / 2;          // direction angle of "out from his net" in (x, y)
    var a = base + (Math.random() * 2 - 1) * F.gslapsp * Math.PI / 180;
    sim.v = [Math.cos(a) * F.gslapk * k, Math.sin(a) * F.gslapk * k]; sim.z = 0; sim.vz = 0; sim.air = false;
    if (sim.c === t * 6) { sim.c = -1; }
    LG.hits = (LG.hits || 0) + 1;
  }
  function inZone(sim, t) { var g = t * 6, G = sim.pp(g); var d = Math.hypot(sim.p[0] - G[0], sim.p[1] - G[1]); var gl = G[1] < E.L / 2 ? E.GY : E.L - E.GY; var front = G[1] < E.L / 2 ? sim.p[1] > gl - .02 : sim.p[1] < gl + .02; return d <= F.gslapr && front; }
  B.slapStart136 = function (sim, t, kind) { sim.slp136 = { t: t, e: 0, kind: kind, hit: false }; sim.slN136 = ((sim.slN136 || 0) % 999) + 1; sim.sl136 = [sim.slN136, t, kind]; LG.starts = (LG.starts || 0) + 1; };
  var oStep = S.step;
  S.step = function (dt) {
    var r = oStep.apply(this, arguments);
    try {
      if (!(F.gslap > 0)) return r;
      var clk = this.clk || 0, S6 = this.slp136;
      if (S6) {
        S6.e += dt;
        if (!S6.hit && S6.e >= T_IMP0 && S6.e <= T_IMP1) {
          if (S6.kind === 0) { if (this.c < 0 && !this.pg && inZone(this, S6.t)) { blast(this, S6.t, 1); S6.hit = true; this.ev = 'slapclear'; } }
          else { blast(this, S6.t, .8); S6.hit = true; LG.whHits = (LG.whHits || 0) + 1; }
        }
        if (S6.e > T_END + .1) this.slp136 = null;
        return r;
      }
      if (this.pg) {
        // post-cover-whistle cosmetic
        if (!this._wh136) { this._wh136 = 1; var holder = this._coverTeam136; this._coverTeam136 = null;
          if (holder != null && Math.random() < F.gslapwh) { B.slapStart136(this, holder, 1); LG.whStarts = (LG.whStarts || 0) + 1; } }
        return r;
      }
      this._wh136 = 0;
      // (cover team for the whistle cosmetic is remembered in the freeze wrapper)
      if (0 && this.c >= 0 && TR[this.c] && TR[this.c].k === 'G' && this.gkh && this.gkh[TR[this.c].t] === 2) this._coverTeam136 = TR[this.c].t; else if (this.c >= 0) this._coverTeam136 = null;
      if (this.c >= 0 || this.pause > 0 || this.ft) return r;
      var F130 = B.F130 || {}, live = this._shotT130 != null && clk - this._shotT130 < (F130.gshotlive || 1.2);
      var sp = Math.hypot(this.v[0], this.v[1]);
      for (var t = 0; t < 2; t++) { var g = t * 6; if (this.dn && this.dn[g] > 0) continue; var G = this.pp(g);
        var d = Math.hypot(this.p[0] - G[0], this.p[1] - G[1]); if (d > F.gslapr * 1.6 || d < .01) continue;
        var toward = ((G[0] - this.p[0]) * this.v[0] + (G[1] - this.p[1]) * this.v[1]) > 0;
        var gl = G[1] < E.L / 2 ? E.GY : E.L - E.GY, front = G[1] < E.L / 2 ? this.p[1] > gl - .02 : this.p[1] < gl + .02;
        var key = t; this._slapRoll = this._slapRoll || [0, 0];
        if (!live && sp <= F.gslapv && sp > .01 && toward && front && (this.z || 0) < .02) {
          if (!this._slapRoll[key]) { this._slapRoll[key] = 1; LG.cand = (LG.cand || 0) + 1; if (Math.random() < F.gslapch) { B.slapStart136(this, t, 0); break; } }
        } else if (d > F.gslapr * 1.5) this._slapRoll[key] = 0;
      }
      if (sp > F.gslapv * 2) this._slapRoll = [0, 0];
    } catch (x) { if (!LG.err) LG.err = String(x); }
    return r; };
(function (S) { var TR = B.TR; var oF = S.freeze; S.freeze = function () { var g = this.c; this._coverTeam136 = (g >= 0 && TR[g] && TR[g].k === 'G') ? TR[g].t : null; return oF.apply(this, arguments); };
  var oSn = S.snap; S.snap = function () { var o = oSn.apply(this, arguments); if (this.sl136) o.sl136 = this.sl136; return o; };
  B.slapBlends136 = 1; })(S);
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));

/* v0.9.137 AI AGGRESSION + line stretch dial. Per-team AI profile object B.AITEAM.profiles (default now; later teams override).
   mood[t]: aggression = profile.agg * aiagg; vicious rises while trailing (aivicious) and for a few seconds after one of its skaters is checked down.
   AI body checks: every ~CHKW interval / aggression, an AI skater near the opposing carrier lunges (snag), also outside watch mode (watch mode keeps its own cpuChk).
   AI poke checks: when vicious, every ~1.2 s / (aipoke * vicious) an AI skater whose blade is near the opposing carrier calls stickCheck.
   linestretch (default 1.3) scales the held/AI off-lane reach (JUT). Cost: a few compares per step. */
(function (root) {
  var B = root.Bubble, S = B.Sim.prototype, TR = B.TR; if (S._ai137) return; S._ai137 = 1;
  function qn(k, d) { var m = typeof location !== 'undefined' && String(location.search || '').match(new RegExp('[?&]' + k + '=(-?[\\d.]+)')); return m ? parseFloat(m[1]) : d; }
  var F = B.F137 = B.F137 || {}; var DEF = { linestretch: 1.3, aiagg: 1, aipoke: 1, aivicious: 1, aiwatchk: .6 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var A = B.AITEAM = B.AITEAM || { profiles: {} };
  A.profiles.default = A.profiles.default || { agg: 1, poke: 1, vicious: 1, chkEvery: [2.2, 4.5], pokeEvery: 1.2 };
  A.profileOf = function (t) { return A.profiles[A.team && A.team[t]] || A.profiles.default; };
  var LG = B.log137 = B.log137 || {};
  var oStep = S.step;
  S.step = function (dt) {
    var dn0 = this.dn ? this.dn.slice() : null;
    var r = oStep.apply(this, arguments);
    try {
      if (!(dt > 0) || this.pg || this.pause > 0 || this.ft || this.over >= 0) return r;
      var M = this.mood137 = this.mood137 || [{ v: 0, chkT: 2, pkT: 1.5 }, { v: 0, chkT: 3, pkT: 2 }];
      for (var t = 0; t < 2; t++) { if (!this.ai || !this.ai[t]) continue; var P = A.profileOf(t), m = M[t];
        // vicious: trailing + recently checked
        var trail = this.sc ? Math.max(0, (this.sc[1 - t] || 0) - (this.sc[t] || 0)) : 0;
        var checked = 0; if (dn0) for (var j = t * 6; j < t * 6 + 6; j++) if (this.dn[j] > 0 && !(dn0[j] > 0)) checked = 1;
        if (checked) m.v = Math.min(1, m.v + .35);
        m.v = Math.max(0, m.v - dt * .08);
        var vic = Math.min(2, (Math.min(1, trail * .5) * .7 + m.v) * (P.vicious || 1) * F.aivicious * (this.aiT138 && this.aiT138[t] ? this.aiT138[t].tr.vic : 1) + (this.aiT138 && this.aiT138[t] && this.aiT138[t].lineVic > 0 ? .8 : 0));   // v0.9.138 trait
        m.vic = vic;
        var agg = (P.agg || 1) * F.aiagg * (this.aiT138 && this.aiT138[t] ? this.aiT138[t].tr.agg : 1) * (this.mood137 && this.mood137[t] && this.mood137[t].chess ? this.mood137[t].chess : 1);   // v0.9.138 trait + 139 body chess
        // body checks
        if (agg > 0) { m.chkT -= dt * agg * (this.cpuChk ? F.aiwatchk : 1); if (m.chkT <= 0) { var ce = P.chkEvery || [2.2, 4.5]; m.chkT = ce[0] + Math.random() * (ce[1] - ce[0]);   // v0.9.138: also in watch mode, slowed by aiwatchk
            if (this.c >= 0 && this.team(this.c) !== t) { var cp = this.pp(this.c), best = -1, bd = .3;
              for (var i = t * 6; i < t * 6 + 6; i++) { if (TR[i].k === 'G' || this.dn[i] > 0 || (this.fg && this.fg(i))) continue; var q = this.pp(i), d = Math.hypot(q[0] - cp[0], q[1] - cp[1]); if (d < bd) { bd = d; best = i; } }
              if (best >= 0) { this.sn[best] = .6; this.ln[best] = .4; LG.aiChecks = (LG.aiChecks || 0) + 1; } } } }
        // poke checks when vicious
        var pk = (P.poke || 1) * F.aipoke * vic;
        if (pk > 0) { m.pkT -= dt * pk; if (m.pkT <= 0) { m.pkT = P.pokeEvery || 1.2;
            if (this.c >= 0 && this.team(this.c) !== t && this.stickCheck) { this.stickCheck(t); LG.aiPokes = (LG.aiPokes || 0) + 1; } } }
      }
    } catch (e) { if (!LG.simErr) LG.simErr = String(e); }
    return r; };
})(typeof window !== 'undefined' ? window : this);

/* v0.9.138
   2 CHECK-TIMING SPECTRUM. Check start time of a skater = the moment his lunge (snag: thumb-down pick, AI check lunge, cpuChk lunge) begins,
     i.e. when his sn timer goes from 0 to > 0. A checking skater counts as "checking" while sn > 0 or for chkwin s after that start.
     When a check lands (kdn / dn rising on the victim j, hitter i) and BOTH i and j are checking, gap = |start_i - start_j|:
       gap <= chkeven (.04): both go flat (dn = CHK.down) and the puck pops up (vz) in a random direction.
       gap <= chkclose (.12): the later starter (loser) stumbles chkstag s, keeps the puck, drag chkdrag for chkdragt s.
       gap <= chkwin (.25): same stumble + drag, and the puck is knocked free if the loser had it.
       otherwise: unchanged full result.
     Stumble = existing knockdown look for chkstag s plus a small sideways offset. Drag: the loser's slide speed along his rod and his off-lane follow are scaled by chkdrag.
     Applies to carriers too (a carrier can be lunged at / lunge... a carrier's own lunge is not started by the grab rule, so carrier-vs-carrier needs the carrier to have lunged earlier).
   Cost: small arrays per step. */
(function (root) {
  var B = root.Bubble, S = B.Sim.prototype, TR = B.TR; if (S._ck138) return; S._ck138 = 1;
  function qn(k, d) { var m = typeof location !== 'undefined' && String(location.search || '').match(new RegExp('[?&]' + k + '=(-?[\\d.]+)')); return m ? parseFloat(m[1]) : d; }
  var F = B.F138 = B.F138 || {}; var DEF = { chkspec: 1, chkeven: .04, chkclose: .12, chkwin: .25, chkdrag: .5, chkdragt: 1, chkstag: .45, chkpop: .9 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var LG = B.log138 = B.log138 || {};
  function checking(s, i, now) { var st = s._ckS && s._ckS[i]; return st != null && (s.sn[i] > 0 || now - st <= F.chkwin); }
  function stumble(s, j, drag) { s.stag138 = s.stag138 || TR.map(function () { return 0; }); s.drag138 = s.drag138 || TR.map(function () { return 0; });
    s.stag138[j] = F.chkstag; s.drag138[j] = F.chkdragt; if (s.dn[j] <= 0) { s.dn[j] = F.chkstag; s.kdT = s.kdT || TR.map(function () { return 0; }); s.kdT[j] = F.chkstag; }
    s.o[j][0] += (Math.random() - .5) * .05; }
  var oStep = S.step;
  S.step = function (dt) {
    var u0 = this.u ? this.u.slice() : null, o0 = this.o ? this.o.map(function (x) { return x.slice(); }) : null;
    this._c0_139 = this.c;
    var sn0 = this.sn ? this.sn.slice() : null, dn0 = this.dn ? this.dn.slice() : null, kdn0 = this.kdn ? this.kdn[0] : null;
    var r = oStep.apply(this, arguments);
    try {
      if (!(dt > 0) || !this.sn) return r; var now = this.clk || 0;
      var CS = this._ckS = this._ckS || TR.map(function () { return null; });
      if (sn0) for (var i = 0; i < 12; i++) if (this.sn[i] > 0 && !(sn0[i] > 0)) CS[i] = now;
      this.drag138 = this.drag138 || TR.map(function () { return 0; }); this.stag138 = this.stag138 || TR.map(function () { return 0; });
      for (var q = 0; q < 12; q++) { if (this.drag138[q] > 0) this.drag138[q] -= dt; if (this.stag138[q] > 0) this.stag138[q] -= dt; }
      if (u0 && o0 && F.chkdrag < 1) for (var q2 = 0; q2 < 12; q2++) if (this.drag138[q2] > 0) { var kd = Math.max(0, Math.min(1, F.chkdrag)); this.u[q2] = u0[q2] + (this.u[q2] - u0[q2]) * kd; if (this.uv) this.uv[q2] = (this.uv[q2] || 0) * kd; if (this.mv) this.mv[q2] = (this.mv[q2] || 0) * kd;
        this.o[q2][0] = o0[q2][0] + (this.o[q2][0] - o0[q2][0]) * kd; this.o[q2][1] = o0[q2][1] + (this.o[q2][1] - o0[q2][1]) * kd; }
      if (!(F.chkspec > 0) || !dn0 || this.pg) return r;
      // find a landed check this step
      var hits = [];
      if (this.fx && this.fx.length > 2 && 'CBK'.indexOf(this.fx[1]) >= 0 && this.fx[0] !== this._fx138) { if (this.chkHV138 && this.chkHV138[0] === this.fx[2]) hits.push([this.chkHV138[1], this.fx[2]]); }
      if (this.fx) this._fx138 = this.fx[0];
      for (var n = 0; n < hits.length; n++) { var v = hits[n][0], hi = hits[n][1]; if (hi == null || hi < 0) continue;
        var pk2 = Math.min(hi, v) * 12 + Math.max(hi, v); this._ckPair = this._ckPair || {}; if (this._ckPair[pk2] != null && now - this._ckPair[pk2] < .35) continue; this._ckPair[pk2] = now;   // one spectrum result per clash
        if (!checking(this, hi, now) || !checking(this, v, now)) continue;
        var gap = Math.abs(CS[hi] - CS[v]); LG.spec = (LG.spec || 0) + 1;
        if (gap <= F.chkeven) {
          this.dn[hi] = Math.max(this.dn[hi], CHK.down); this.dn[v] = Math.max(this.dn[v], CHK.down); this.kdT = this.kdT || TR.map(function () { return 0; });
          if (this.c === hi || this.c === v) { this.c = -1; }
          var a = Math.random() * 6.283; this.v = [Math.cos(a) * .5, Math.sin(a) * .5]; this.vz = F.chkpop; this.z = Math.max(this.z || 0, .01); this.air = true; this.cool = -1;
          this.ev = 'chkclash'; LG.even = (LG.even || 0) + 1; this._ckDone = now;
        } else if (gap <= F.chkwin) {
          var loser = CS[hi] < CS[v] ? v : hi;   // the later starter loses the timing
          var hadPuck = this.c === loser || this._c0_139 === loser;   // v0.9.139: carrier before this step
          stumble(this, loser);
          // undo the flatten on the loser if the normal result flattened him
          if (gap <= F.chkclose) { LG.close = (LG.close || 0) + 1; if (hadPuck && this.c !== loser) { this.c = loser; } }
          else { LG.win = (LG.win || 0) + 1; if (this.c === loser) { this.c = -1; this.cool = loser; this.coolT = .35; var b = Math.random() * 6.283; this.v = [Math.cos(b) * .9, Math.sin(b) * .9]; } }
          this._ckDone = now;
        } else LG.full = (LG.full || 0) + 1;
      }
    } catch (e) { if (!LG.ckErr) LG.ckErr = String(e); }
    return r; };
  // drag: scale rod speed and offset follow for a dragged skater
  S.dragK138 = function (i) { return this.drag138 && this.drag138[i] > 0 ? F.chkdrag : 1; };
})(typeof window !== 'undefined' ? window : this);

/* v0.9.138 item 3: AI TEAM PERSONALITIES on B.AITEAM.profiles.
   Traits (same dials for every team, 0..2, 1 = neutral): agg (aggression/checks), vic (vicious/pokes), pat (patience: holds the puck longer before shooting/passing),
   risk (risk / line stretch), disc (discipline: fewer risky plays), gk (goalie temperament: 0 = stays home, 1 = plays out / slap clear).
   Profile = { name, start:{traits}, drift:{trait: direction when WINNING}, fallback:{trait: target when TRAILING}, play:{archetype weights} }.
   Events nudge traits by aimood x momentum: goal for -> lean into drift (strengths); goal against / trailing -> toward fallback; big hit on own skater -> Ridge Wolves line goes vicious ~20 s.
   aidrift = how fast traits relax back toward their current target. aiwolves 0 = Red uses default.
   Applied: agg/vic scale the 137 AI check & poke timers; gk scales slap-clear chances (gslapch/gslapwh) for that team's goalie; risk scales AI centre stretch amplitude.
   pat/disc/playbook weights are exposed on B.AITEAM.state for later use (not yet wired into shot/pass choice). */
(function (root) {
  var B = root.Bubble, S = B.Sim.prototype, TR = B.TR; if (S._aw138) return; S._aw138 = 1;
  function qn(k, d) { var m = typeof location !== 'undefined' && String(location.search || '').match(new RegExp('[?&]' + k + '=(-?[\\d.]+)')); return m ? parseFloat(m[1]) : d; }
  var F = B.F138;
  var DEF = { aiwolves: 1, aimood: 1, aidrift: .05 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var A = B.AITEAM = B.AITEAM || { profiles: {} };
  var TK = ['agg', 'vic', 'pat', 'risk', 'disc', 'gk'];
  A.profiles.default = Object.assign({ name: 'Default', start: { agg: 1, vic: 1, pat: 1, risk: 1, disc: 1, gk: .5 }, drift: { agg: .1, pat: .05 }, fallback: { agg: 1.2, vic: 1.2 },
    play: { dCentreRip: .2, centreDeke: .2, wingCentreOneT: .2, netCrashTap: .2, bodyChess: .2 } }, A.profiles.default || {});
  A.profiles.ridgeWolves = { name: 'Ridge Wolves', start: { agg: .8, vic: .6, pat: 1.3, risk: .9, disc: 1.3, gk: .25 },
    drift: { pat: .15, disc: .15, risk: -.05 },                                  // winning: lean further into tidy passing
    fallback: { agg: 1.6, vic: 1.7, pat: .8, disc: .9 },                          // trailing: meaner, the further behind the stronger
    lineVicious: 20,
    play: { dCentreRip: .3, centreDeke: .1, wingCentreOneT: .35, netCrashTap: .1, bodyChess: .15 } };
  A.team = A.team || ['ridgeWolves', null];   // Red (0) = Ridge Wolves, Blue (1) = default
  A.profileOf = function (t) { if (t === 0 && !(F.aiwolves > 0)) return A.profiles.default; return A.profiles[A.team && A.team[t]] || A.profiles.default; };
  var LG = B.log138 = B.log138 || {};
  function init(s) { if (s.aiT138) return s.aiT138; var st = []; for (var t = 0; t < 2; t++) { var P = A.profileOf(t), o = {}; TK.forEach(function (k) { o[k] = P.start[k] != null ? P.start[k] : 1; }); st.push({ tr: o, mood: 'calm', lineVic: 0, hold: 0, sc: s.sc ? s.sc.slice() : [0, 0], dn: null }); } s.aiT138 = st; A.state = st; return st; }
  var oStep = S.step;
  S.step = function (dt) {
    var r = oStep.apply(this, arguments);
    try {
      if (!(dt > 0) || !this.sc) return r; var ST = init(this);
      for (var t = 0; t < 2; t++) { var P = A.profileOf(t), m = ST[t], tr = m.tr;
        var diff = (this.sc[t] || 0) - (this.sc[1 - t] || 0), mom = 1 + Math.min(1, Math.abs(diff)) * .5;   // momentum grows with the score gap
        // events
        if (this.sc[t] > m.sc[t]) { for (var k in (P.drift || {})) tr[k] = cl(tr[k] + P.drift[k] * F.aimood * mom); m.mood = 'winning: into strengths'; LG.evFor = (LG.evFor || 0) + 1; }
        if (this.sc[1 - t] > m.sc[1 - t]) { m.mood = 'conceded'; }
        m.sc = this.sc.slice();
        var flat = 0; if (this.dn) { if (m.dn) for (var j = t * 6; j < t * 6 + 6; j++) if (this.dn[j] > 0 && !(m.dn[j] > 0)) flat = 1; m.dn = this.dn.slice(); }
        if (flat && P.lineVicious) { m.lineVic = P.lineVicious; LG.lineVic = (LG.lineVic || 0) + 1; }
        if (m.lineVic > 0) m.lineVic -= dt;
        if (this.c >= 0 && this.team(this.c) === t) m.hold += dt; else m.hold = 0;
        // targets
        var tgt = {}; TK.forEach(function (k) { tgt[k] = P.start[k] != null ? P.start[k] : 1; });
        if (diff > 0) { for (var k2 in (P.drift || {})) tgt[k2] = cl(tgt[k2] + P.drift[k2] * 2 * mom); m.mood = 'winning: into strengths'; }
        else if (diff < 0) { var w = Math.min(1, -diff / 3) * mom; for (var k3 in (P.fallback || {})) tgt[k3] = tgt[k3] + (P.fallback[k3] - tgt[k3]) * Math.min(1, w); m.mood = 'trailing by ' + (-diff); }
        else if (m.mood !== 'calm' && !/^winning/.test(m.mood)) m.mood = 'calm';
        if (m.lineVic > 0) { tgt.vic = Math.max(tgt.vic, 1.8); tgt.agg = Math.max(tgt.agg, 1.5); m.mood += ' + line vicious ' + m.lineVic.toFixed(0) + 's'; }
        // goalie temperament: stays home until under pressure (opponent carries in our half / trailing) then more slap clear
        var press = (this.c >= 0 && this.team(this.c) !== t && ((t === 0) === (this.p[1] < 1))) || diff < 0;
        tgt.gk = press ? Math.min(2, (P.start.gk || .5) + .9) : (P.start.gk || .5); m.press = press ? 1 : 0;
        var late = this.time != null && this.time < 30; if (late && diff < 0) { tgt.risk = cl(tgt.risk + .3); tgt.agg = cl(tgt.agg + .2); }
        var rate = Math.min(1, F.aidrift * dt * 10);
        TK.forEach(function (k) { tr[k] += (tgt[k] - tr[k]) * rate; });
        m.tgt = tgt; m.play = P.play; m.name = P.name;
        // apply to 137 mood timers
        if (this.mood137 && this.ai && this.ai[t]) { var M = this.mood137[t]; M.traitAgg = tr.agg * F.aiagg; M.traitVic = tr.vic; }
        if (B.F136 && this.ai && this.ai[t]) { /* slap clear chance per team applied in slap wrapper below */ }
      }
    } catch (e) { if (!LG.aiErr) LG.aiErr = String(e); }
    return r; };
  function cl(x) { return Math.max(0, Math.min(2, x)); }
  // scale the 137 timers by traits: wrap happens implicitly because 137 uses F.aiagg; instead adjust mood timers here is complex, so scale via per-team multipliers read by 137? 137 doesn't read them.
  // -> patch: multiply by adjusting chkT decay is inside 137. Use F proxies: not per team. So re-apply by directly running extra lunges? Simpler: override F.aiagg dynamically per call not possible.
  // Slap clear: wrap Math.random? Instead scale F136 chances temporarily per step based on which goalie is involved is not exposed. Left as state only unless hooks exist.
  B.slapStart136 && (function () { var o = B.slapStart136; B.slapStart136 = function (sim, t, kind) { var st = sim.aiT138 && sim.aiT138[t]; if (st && sim.ai && sim.ai[t]) { var g = st.tr.gk; if (Math.random() > Math.max(.05, Math.min(1, g * 1.2 + .1))) { LG.slapHeld = (LG.slapHeld || 0) + 1; return; } } return o.apply(this, arguments); }; })();
})(typeof window !== 'undefined' ? window : this);

/* v0.9.139: traits accessor + discipline/risk application + carrier-lunge target + spectrum puck retention.
   discipline: low discipline -> AI skaters chase the puck more (drift off lane toward puck) ; high -> stay on lane.
   risk: scales AI off-lane offset (linestretch) per team.
   body chess: playbook weight raises that team's check likelihood (via aggression multiplier). */
(function (root) {
  var B = root.Bubble, S = B.Sim.prototype, TR = B.TR; if (S._t139) return; S._t139 = 1;
  function qn(k, d) { var m = typeof location !== 'undefined' && String(location.search || '').match(new RegExp('[?&]' + k + '=(-?[\\d.]+)')); return m ? parseFloat(m[1]) : d; }
  var F = B.F139 = B.F139 || {}; var DEF = { carrysnag: 1, aidisc: 1, airisk: 1, aiplay: 1 };
  for (var k in DEF) if (F[k] == null) F[k] = qn(k, DEF[k]);
  var A = B.AITEAM;
  A.traits139 = function (s, t) { if (!s.ai || !s.ai[t] || !s.aiT138) return null; var m = s.aiT138[t]; if (!m) return null; var o = {}; for (var k in m.tr) o[k] = m.tr[k]; o.play = m.play || null; return o; };
  var LG = B.log139 = B.log139 || {};
  // carrier lunge: remember nearest opponent at lunge start
  var oIn = S.input0 || S.input;
  function markCarrier(s) { if (!(F.carrysnag > 0) || s.c < 0 || !(s.sn[s.c] > 0)) return; var c = s.c; s._csT139 = s._csT139 || []; if (s._csT139[c] != null && s._csPrevSn === s.sn[c]) return; }
  var oStep = S.step;
  S.step = function (dt) {
    var sn0 = this.sn ? this.sn.slice() : null, c0 = this.c, dn0 = this.dn ? this.dn.slice() : null;
    // spectrum: remember who had the puck before the step
    var r = oStep.apply(this, arguments);
    try {
      if (!(dt > 0)) return r;
      // carrier lunge target
      if (F.carrysnag > 0 && sn0 && this.c >= 0 && this.sn[this.c] > 0 && !(sn0[this.c] > 0)) { var c = this.c, t = this.team(c), best = -1, bd = 9, P = this.pp(c);
        for (var j = (1 - t) * 6; j < (1 - t) * 6 + 6; j++) { if (TR[j].k === 'G') continue; var q = this.pp(j), d = Math.hypot(q[0] - P[0], q[1] - P[1]); if (d < bd) { bd = d; best = j; } }
        this._csT139 = this._csT139 || []; this._csT139[c] = best; LG.carrierLunge = (LG.carrierLunge || 0) + 1; }
      if (this.c >= 0 && !(this.sn[this.c] > 0) && this._csT139) this._csT139[this.c] = null;
      // spectrum retention for a carrier who lost the puck in a clash: handled below via last carrier
      // discipline / risk: AI skaters off-lane offsets (v0.9.163: ?fix163=0 restores old compounding)
      var fx163 = B.FIX163 !== 0;
      if (this.aiT138 && this.o && !this.pg && !(fx163 && this.ft)) { for (var i = 0; i < 12; i++) { var t2 = TR[i].t; if (!this.ai || !this.ai[t2] || TR[i].k === 'G' || this.dn[i] > 0) continue; if (fx163 && this.ft && (this.ft.a === i || this.ft.b === i)) continue; var m = this.aiT138[t2]; if (!m) continue;
          var risk = 1 + (m.tr.risk - 1) * F.airisk, disc = m.tr.disc;
          var oo = this.o[i];
          if (!fx163 && risk !== 1) { oo[0] *= 1 + (risk - 1) * Math.min(1, dt * 60); oo[1] *= 1 + (risk - 1) * Math.min(1, dt * 60); }
          // discipline: low discipline chases the puck off the lane
          var chase = Math.max(0, 1 - disc) * F.aidisc;
          if (chase > 0 && this.c !== i) { var bq = B.pos(TR[i], this.u[i]), px = this.p[0] - bq[0], py = this.p[1] - bq[1], pm = Math.hypot(px, py) || 1, reach = Math.min(pm, .12) * chase; var kk = Math.min(1, dt * 3);
            oo[0] += (px / pm * reach - oo[0]) * kk; oo[1] += (py / pm * reach - oo[1]) * kk; }
          if (fx163) { if (!Number.isFinite(oo[0]) || !Number.isFinite(oo[1])) { oo[0] = 0; oo[1] = 0; } else { var om = Math.hypot(oo[0], oo[1]); if (om > .32) { var os = .32 / om; oo[0] *= os; oo[1] *= os; } } }
        } }
      // body chess weight -> aggression bump
      if (this.aiT138 && this.mood137) for (var t3 = 0; t3 < 2; t3++) { var mm = this.aiT138[t3]; if (mm && mm.play && this.mood137[t3]) this.mood137[t3].chess = 1 + (mm.play.bodyChess - .2) * 2 * F.aiplay; }
    } catch (e) { if (!LG.err) LG.err = String(e); }
    return r; };
})(typeof window !== 'undefined' ? window : this);

/* v0.9.103: copy of simfx_v09102.js (no behaviour change; pages stay version-matched). */
/* v0.9.102: copy of simfx_v09101.js; D-pass boost = cosine decay from x?dboost (1.4) at the catch to x1 over ?ddecay (1.0) s; centre one-timer open-side aim bias ?openbias (.55); tap shots -> sim tapShoot (random aim). */
/* v0.9.99: copy of simfx_v0995.js: tap shots may aim at / just outside the post and just above the bar (Bubble.EDGE, ?edge=0 off).
   v0.9.95 sim tricks (pure sim, no rendering; also loaded by the headless AI-vs-AI runner).
   POWER (?power=0 off):
     a) a pass from a back defenceman (D) up to the centre or a winger that the receiver shoots or one-times within PT.dWin s of catching it: x PT.dBoost speed.
     b) tap shots aim at a fixed point inside the real net mouth (no random jitter) with a lift that arrives under the crossbar;
        shots by the same team within PT.chainWin s of the previous one add +10% speed each (up to +60%), reset after a gap.
   FLICK: human flick speed -> release speed ramps exponentially: sp' = FX.ref * (sp / FX.ref)^exp, capped at FX.cap. ?flickexp=2.3 (default; v0.9.101, was 1.8); ?flickexp=1 = old linear.
   ?puckcyl=1: true short-cylinder puck (see below).
   PUCK AIR: ?puckair=1.5 (default; 1 = v0.9.94 behaviour, 2.5 = a lot). Drives the puck's EXISTING disc model (sim_v0994 v0.9.81 block: pn = face normal, pw = angular
     velocity, support() = short-cylinder ice contact, radius PR0 .0176 / half-thickness .006, rim-rolling when |nz| < .55, rendered by v0981.js).
     Adds: loose-puck deflections (a sudden turn of the velocity off bodies, blades, posts, boards) lift the puck (random contact height across
     the 1.2 cm thickness: below-centre contact pops it up) and kick its tilt/spin; the existing impact kicks are scaled by puckair.
   Collision shape now: in the ice plane a 2D circle (PR / PRnet) for posts, boards, net, bodies; height = centre z (crossbar/net checks z < NH,
     the dome uses a 3D normal); ice contact = true short cylinder (support height from the tilt, edge rolling).
   ?puckcyl=1 makes lift and edge behaviour respect the cylinder too (see CYL below). */
(function (root) {
  'use strict';
  var B = root.Bubble, S = B && B.Sim; if (!S || S.prototype._fx995) return; S.prototype._fx995 = 1;
  var Q = (typeof location !== 'undefined' && location.search) || '';
  function qn(k, d) { var m = Q.match(new RegExp('[?&]' + k + '=([\\d.]+)')); return m ? parseFloat(m[1]) : d; }
  var PT = B.PT995 = { on: !/[?&]power=0/.test(Q), dBoost: qn('dboost', 1.4), dDecay: qn('ddecay', 1.0), dWin: 1.0, openBias: qn('openbias', .55), chain: .10, chainWin: 3, chainMax: 6, tapSp: 2.8, maxSp: 4.4 };
  var FX = B.FX995 = { exp: qn('flickexp', 2.3), ref: 2.0, cap: 3.6 };
  var AIR = B.AIR995 = { k: qn('puckair', 1.5), x: 0, turn: .45, minSp: .7, lift: .55, maxVz: .7, thick: .012 };
  var TR = B.TR, GOAL = function (t) { return t ? (B.L || 2) - (B.GY || .128) : (B.GY || .128); };   // v0.9.101 FIX: was inverted vs the sim's goalOf(t) (team 0 shoots at GY, team 1 at L-GY), so a human TAP shot in the attacking half fired toward YOUR OWN net / back down the ice (the 'backwards tap')
  AIR.x = Math.max(0, (AIR.k - 1) * 2);   // extra deflection lift/kick strength: 0 at puckair=1 (v0.9.94), 1 at 1.5, 3 at 2.5
  function stat(s, k) { var st = s.stat = s.stat || {}; st[k] = (st[k] || 0) + 1; }
  // shot power: chain + D-pass connect boost, scales the velocity the release just set
  function boost(s, i) { if (!PT.on || i < 0 || !s.v) return; var t = s.team(i), clk = s.clk || 0, ch = s._ch995 = s._ch995 || [{ t: -9, n: 0 }, { t: -9, n: 0 }], c = ch[t];
    c.n = clk - c.t < PT.chainWin ? Math.min(PT.chainMax, c.n + 1) : 0; c.t = clk; var m = 1 + PT.chain * c.n;
    var dc = s._dpc995; if (dc && dc.i === i && clk - dc.t <= PT.dDecay) { var dd = Math.max(0, clk - dc.t) / Math.max(.05, PT.dDecay), dm = 1 + (PT.dBoost - 1) * .5 * (1 + Math.cos(Math.PI * Math.min(1, dd))); m *= dm; s.dBoostM = dm; s._dpc995 = null; stat(s, 'dBoost'); }   // v0.9.102: max at the catch, smooth (cosine) decay to x1 over PT.dDecay s
    if (c.n) stat(s, 'chain');
    var sp = Math.hypot(s.v[0], s.v[1]), ns = Math.min(PT.maxSp * (B.PUCKSPD995 || 1), sp * m); if (sp > 0) { s.v[0] *= ns / sp; s.v[1] *= ns / sp; } s.pw995 = m; }
  var oRel = S.prototype.release;
  S.prototype.release = function (dir, sp, to, pt) { var i = this.c, r = oRel.apply(this, arguments);
    if (i >= 0 && to != null && to >= 0 && TR[i] && TR[i].k === 'D' && TR[to] && (TR[to].k === 'C' || TR[to].k === 'W')) this._dp995 = { to: to, t: this.clk || 0 };
    return r; };
  var oCatch = S.prototype.onCatch;
  S.prototype.onCatch = function (i) { var dp = this._dp995; if (dp && dp.to === i && (this.clk || 0) - dp.t < 3) this._dpc995 = { i: i, t: this.clk || 0 }; this._dp995 = null;
    var r = oCatch.apply(this, arguments); if (this.ev === 'onetimer') { openSide(this, i); boost(this, i); } return r; };
  // v0.9.102 OPEN-SIDE AIM: a centre's one-timer aim spectrum balloons and leans toward the side of the net the goalie is furthest from (skill-based: random pull, not a guaranteed snipe). ?openbias=0 off.
  function openSide(s, i) { if (!(PT.openBias > 0) || !TR[i] || TR[i].k !== 'C' || !s.v) return; var t = s.team(i), gy = GOAL(t), vy = s.v[1]; if (Math.abs(vy) < .05) return;
    var gw = B.GW || .07, gi = -1; for (var k = 0; k < 12; k++) if (TR[k].k === 'G' && TR[k].t !== t) gi = k; if (gi < 0) return;
    var gx = s.pp(gi)[0], x0 = s.p[0] + s.v[0] * (gy - s.p[1]) / vy, gL = gx - (.5 - gw), gR = (.5 + gw) - gx, side = gR >= gL ? 1 : -1, gap = Math.max(0, side > 0 ? gR : gL), oc = side > 0 ? gx + gap * .62 : gx - gap * .62;
    var u = Math.random(), xt = x0 + (oc - x0) * PT.openBias * (.25 + .9 * u) + (Math.random() - .5) * gw * .7 * PT.openBias;   // pull 25..115% of bias toward the open-gap centre + a wider spray
    xt = Math.max(.5 - gw - .025, Math.min(.5 + gw + .025, xt)); var sp = Math.hypot(s.v[0], s.v[1]), a = Math.atan2(gy - s.p[1], xt - s.p[0]); s.v = [Math.cos(a) * sp, Math.sin(a) * sp]; s.openAim = [Math.round(x0 * 1000) / 1000, Math.round(xt * 1000) / 1000, Math.round(gx * 1000) / 1000]; stat(s, 'openAim'); }
  var oTap = S.prototype.tapShoot; if (oTap) S.prototype.tapShoot = function () { var i = this.c, r = oTap.apply(this, arguments); if (i >= 0 && this.c < 0) boost(this, i); return r; };   // v0.9.102: tap shots get the chain / decaying D-pass boost too
  var oShoot = S.prototype.shoot;
  S.prototype.shoot = function (dir, sp) { var i = this.c; if (i < 0) return;
    if (dir || !PT.on || ((this.dk || 0) > .3 && this.dz && this.dz.d)) { oShoot.apply(this, arguments); if (this.ev === 'shot') boost(this, i); return; }
    if (this.tapShoot && !(this.ai && this.ai[this.team(i)])) { this.tapShoot(); stat(this, 'tapAim'); return; }   // v0.9.102: every human tap shot = the sim's random-aim tapShoot (AI shots keep their aim)
    var t = this.team(i), cp = this.carryPos(), ln = this.lane(cp, t), gw = B.GW, pr = B.PRnet || B.PR || .0155, EG = B.EDGE && B.EDGE.on, ax = EG ? Math.max(.5 - gw * 1.15, Math.min(.5 + gw * 1.15, ln[3][0])) : Math.max(.5 - gw + pr * 1.3, Math.min(.5 + gw - pr * 1.3, ln[3][0])), gy = GOAL(t);   // v0.9.99: edge aims may sit just outside the post
    this.release([ax - cp[0], gy - cp[1]], PT.tapSp, null, [ax, gy]); this.ev = 'shot'; boost(this, i);
    var nh = (B.BOX && B.BOX.NH) || .045, d = Math.hypot(ax - this.p[0], gy - this.p[1]), v = Math.hypot(this.v[0], this.v[1]) || 1, tt = d / v, zT = nh * (this._edgeUp ? .8 + Math.random() * .5 : .45);   // v0.9.99: edge aims sometimes go just above the bar
    this.vz = Math.max(0, Math.min(.9, (zT + 1.75 * tt * tt) / Math.max(.05, tt))); this.z = 0; stat(this, 'tapAim'); };
  var oAi = S.prototype.aiCarrier;
  S.prototype.aiCarrier = function (dt) { var i = this.c, r = oAi.apply(this, arguments); if (this.ev === 'shot' && i >= 0 && this.c < 0) boost(this, i); return r; };
  var oIn = S.prototype.input0;
  S.prototype.input0 = function (team, m, hand, allow) { if (m && m.t === 'flick' && m.sp > 0 && FX.exp !== 1) { var s = FX.ref * Math.pow(m.sp / FX.ref, FX.exp); m = Object.assign({}, m, { sp: Math.min(FX.cap, s) }); } return oIn.call(this, team, m, hand, allow); };
  // ---- puck air (drives pn / pw of the existing disc model) ----
  // ?puckcyl=1, true short cylinder for lift and edges:
  //   - side hits: the rim contact normal tilts with the disc, so a tilted puck climbs off posts/boards/blades (lift ~ vn * sin(tilt)),
  //     off-centre contact height adds tilt torque;
  //   - landing tilted: the rim strikes first -> a smaller second hop, a skid kick sideways and extra spin (edgeHop);
  //   - rolling on the rim curves toward the side it leans (edge roll), until it falls flat.
  var CYL = B.CYL995 = { on: /[?&]puckcyl=1/.test(Q), edgeE: .5, rollCurve: 2.2 };
  var PR0 = B.PR0 || .0176, HH = .006, IMP = /post|bar|board|mesh|land|bump|padsave|dome/;
  function sup(n) { var a = Math.min(1, Math.abs(n ? n[2] : 1)); return HH * a + PR0 * Math.sqrt(Math.max(0, 1 - a * a)) - HH; }
  function rot(v, a) { var c = Math.cos(a), s = Math.sin(a), x = v[0]; v[0] = x * c - v[1] * s; v[1] = x * s + v[1] * c; }
  function addT(s, k, dt) { var st = s.stat = s.stat || {}; st[k] = (st[k] || 0) + dt; }
  var oStep = S.prototype.step;
  S.prototype.step = function (dt) {
    var v0 = this.v ? [this.v[0], this.v[1]] : null, c0 = this.c, z0 = this.z || 0, vz0 = this.vz || 0, ev0 = this.ev, f0 = sup(this.pn);
    var r = oStep.apply(this, arguments);
    if (!(dt > 0) || !this.v || !this.pw || !this.pn) return r;
    var w = this.pw, n = this.pn, loose = c0 < 0 && this.c < 0 && !this.pg && !this.launch && !(this.inBox >= 0);
    if (!loose) return r;
    var nz = Math.min(1, Math.abs(n[2])), tilt = Math.acos(nz), z = this.z || 0, fl = sup(n);
    // existing impact kicks (random tumble) scaled by puckair
    if (AIR.k !== 1 && this.ev && this.ev !== ev0 && IMP.test(this.ev)) { var ek = AIR.k - 1; w[0] += (Math.random() - .5) * 12 * ek; w[1] += (Math.random() - .5) * 8 * ek; w[2] += (Math.random() - .5) * 12 * ek; }
    if (AIR.x > 0 && v0) { var s0 = Math.hypot(v0[0], v0[1]), s1 = Math.hypot(this.v[0], this.v[1]);
      if (s0 > AIR.minSp && s1 > .2) { var cs = (v0[0] * this.v[0] + v0[1] * this.v[1]) / (s0 * s1), turn = Math.acos(Math.max(-1, Math.min(1, cs)));
        if (turn > AIR.turn) {
          var h = (Math.random() - .5) * AIR.thick, e = -h / (AIR.thick / 2), vn = s0 * Math.sin(Math.min(turn, 1.4)), lift;
          if (CYL.on) lift = (vn * Math.sin(tilt) * .8 + Math.max(0, e) * vn * .08) * AIR.x;
          else lift = Math.max(0, e) * vn * .25 * AIR.lift * AIR.x;
          if (lift > .02 && z < .02) { this.vz = Math.min(AIR.maxVz, Math.max(this.vz || 0, lift)); stat(this, 'airLift'); }
          // tilt torque about the horizontal axis across the new direction, plus spin from the glancing side
          var ux = this.v[0] / s1, uy = this.v[1] / s1, tq = e * turn * s0 * 9 * AIR.x * (CYL.on ? 1 + Math.sin(tilt) : 1);
          w[0] += -uy * tq; w[1] += ux * tq;
          var cr = v0[0] * this.v[1] - v0[1] * this.v[0]; w[2] += (cr > 0 ? 1 : -1) * turn * s0 * 5 * AIR.x; stat(this, 'tiltKick');
        } } }
    if (CYL.on) {
      // rim strikes first when landing tilted
      if (z0 > f0 + .001 && z <= fl + 1e-4 && vz0 < -.15 && tilt > .15) {
        this.vz = Math.min(.5, -vz0 * CYL.edgeE * Math.sin(tilt)); this.z = fl + .0005; rot(this.v, (Math.random() - .5) * tilt * .5);
        w[0] += (Math.random() - .5) * 16 * Math.sin(tilt); w[1] += (Math.random() - .5) * 16 * Math.sin(tilt); w[2] += (Math.random() - .5) * 10; stat(this, 'edgeHop'); }
      // rolling on the rim curves toward the lean
      var sp = Math.hypot(this.v[0], this.v[1]);
      if (nz < .55 && sp > .3 && z <= fl + 2e-3) { var lean = this.v[0] * n[1] - this.v[1] * n[0]; rot(this.v, (lean * n[2] > 0 ? 1 : -1) * CYL.rollCurve * dt * nz); }
    }
    if (z > fl + .003) addT(this, 'airSec', dt);
    if (tilt > .35) addT(this, 'tiltSec', dt);
    if (nz < .55 && z <= fl + 2e-3) addT(this, 'edgeSec', dt);
    return r; };
})(typeof window !== 'undefined' ? window : globalThis);

/* gk_unstick_v01.js
   Fix for the v0.9.80 claw / smother / dig-out pose getting stuck.

   Root cause:
   - sim_v0982 sets this.dig on a successful dig-out and only clears it in faceoff().
     After a rare (~4%) dig-out the puck is back in play, but st.dig stays set, so
     v0980 clawStep treats the goalie as "digging" for the rest of the play and
     keeps calling blendTo(G_clawL/R) / G_smother while he slides around.
   - clawStep also forces near=true whenever the puck is loose in his net box
     (inHisNet && loose), with no max duration.
   - On exit it only clears C.on — it never blendTo's G_ready. goalie_v0977 then
     keeps applying g.bhSlot every frame, so the crouch never ends, including
     through the next faceoff.

   This hook (does not edit those files):
   - expires this.dig ~0.7 s after it is set, and on pause / goal / faceoff
   - caps claw/smother at 1.2 s, then blends back to G_ready and clears bhSlot
     so GM2 can drive the stance again
   - hard-resets dig, gsm, _claw and bhSlot on every faceoff and after a goal
   ?gkunstick=0 disables.
*/
(function (root) {
  'use strict';
  if (/[?&]gkunstick=0(?:&|$)/.test(location.search || '')) return;
  var CLAW = { G_clawL: 1, G_clawR: 1, G_smother: 1 };
  var DIG_HOLD = 0.7;
  var CLAW_MAX = 1.2;
  var READY = 'G_ready';

  function hookSim() {
    var B = root.Bubble; if (!B || !B.Sim) return;
    var S = B.Sim.prototype;
    if (S._gkUnstick) return;
    S._gkUnstick = 1;
    function clearDig(sim) {
      sim.dig = null;
      sim._digHold = 0;
      if (sim.gsm) sim.gsm[0] = sim.gsm[1] = 0;
    }
    var oStep = S.step;
    S.step = function (dt) {
      var r = oStep.apply(this, arguments);
      if (this.dig) {
        this._digHold = (this._digHold || 0) + (dt || 0);
        if (this._digHold > DIG_HOLD || this.pause > 0 || this.pg || this.msg === 'FACE OFF' || this.msg === 'GOAL!') clearDig(this);
      } else this._digHold = 0;
      if (this.msg === 'FACE OFF' || this.msg === 'GOAL!' || this.pg) {
        if (this.gsm) this.gsm[0] = this.gsm[1] = 0;
      }
      return r;
    };
    var oFo = S.faceoff;
    S.faceoff = function () {
      var r = oFo.apply(this, arguments);
      clearDig(this);
      return r;
    };
    var oGoal = S.goal;
    S.goal = function () {
      var r = oGoal.apply(this, arguments);
      clearDig(this);
      return r;
    };
  }

  function teamOf(i) { return i < 6 ? 0 : 1; }

  function hardResetGoalie(view, i) {
    var k = view.pl && view.pl[i] && view.pl[i].userData.sk;
    if (!k || !k.gk) return;
    var g = k.gk;
    if (view._claw && view._claw[teamOf(i)]) {
      view._claw[teamOf(i)].on = 0;
      view._claw[teamOf(i)].t = 0;
    }
    g.bhSlot = null;
    g.bhT = 0;
    g.bhFrom = {};
    if (g.lab && CLAW[g.lab]) g.lab = READY;
  }

  function toReady(view, i, api) {
    var k = view.pl && view.pl[i] && view.pl[i].userData.sk;
    if (!k || !k.gk) return;
    if (api && api.blendTo) {
      try { api.blendTo(view, i, READY, 6); } catch (e) {}
    } else {
      k.gk.bhSlot = READY;
      k.gk.bhT = 0;
      k.gk.bhDur = 6 / 30;
    }
  }

  function hookView(R) {
    if (!R || !R.prototype || R.prototype._gkUnstick) return;
    R.prototype._gkUnstick = 1;
    var oGk = R.prototype.gkPose;
    R.prototype.gkPose = function (st, dt) {
      this._gkHold = this._gkHold || [{ t: 0, lock: 0, exiting: 0 }, { t: 0, lock: 0, exiting: 0 }];
      var reset = !!(st && (st.msg === 'FACE OFF' || st.msg === 'GOAL!' || st.pg));
      // Expire a stale dig on the snapshot *before* v0.9.80 clawStep reads it.
      if (st && st.dig) {
        var n = st.dig[0];
        this._digSeenN = this._digSeenN == null ? n : this._digSeenN;
        if (this._digSeenN !== n) { this._digSeenN = n; this._digSeenT = 0; }
        this._digSeenT = (this._digSeenT || 0) + (dt || 0);
        if (this._digSeenT > DIG_HOLD || reset) st.dig = null;
      } else this._digSeenT = 0;
      if (reset) {
        this._gkLock = [1, 1];
        if (st) st.dig = null;
      }
      if (oGk) oGk.call(this, st, dt);
      var api = root.BH_GOALIE;
      for (var t = 0; t < 2; t++) {
        var i = t * 6, k = this.pl && this.pl[i] && this.pl[i].userData.sk;
        if (!k || !k.gk) continue;
        var g = k.gk, H = this._gkHold[t], slot = g.bhSlot;
        if (reset) {
          hardResetGoalie(this, i);
          H.t = 0; H.exiting = 0;
          continue;
        }
        // Play is live again — drop the post-goal / faceoff lock unless a cap-exit is in progress.
        if (this._gkLock && !H.exiting) this._gkLock[t] = 0;
        if (CLAW[slot]) {
          H.t += dt || 0;
          if (H.t > CLAW_MAX) {
            this._gkLock = this._gkLock || [0, 0];
            this._gkLock[t] = 1;
            toReady(this, i, api);
            H.exiting = 1;
            H.t = 0;
          }
        } else {
          if (H.exiting && (!slot || slot === READY) && g.bhT >= (g.bhDur || 0)) {
            g.bhSlot = null;
            g.bhT = 0;
            H.exiting = 0;
            if (this._gkLock) this._gkLock[t] = 0;
          }
          if (!CLAW[slot]) H.t = 0;
        }
      }
    };
    // While a side is locked (capped or reset), ignore further claw/smother blendTo.
    var wrapBlend = function () {
      var api = root.BH_GOALIE; if (!api || api._gkUnstickBlend) return;
      var oBlend = api.blendTo;
      if (!oBlend) return;
      api._gkUnstickBlend = 1;
      api.blendTo = function (view, i, name, frames) {
        if (view && view._gkLock && CLAW[name] && view._gkLock[teamOf(i)]) return;
        return oBlend.call(this, view, i, name, frames);
      };
    };
    wrapBlend();
    var oRen = R.prototype.render;
    R.prototype.render = function () {
      wrapBlend();
      return oRen.apply(this, arguments);
    };
  }

  function boot() {
    hookSim();
    if (root.Bubble3D) hookView(root.Bubble3D);
    if (root.BHT && root.BHT.R3) hookView(root.BHT.R3.constructor);
  }
  boot();
  root.BH_GK_UNSTICK = { hook: boot, DIG_HOLD: DIG_HOLD, CLAW_MAX: CLAW_MAX };
})(window);


/* v0.9.150 Core Sim Fixes: Hard Peg/Track Clamp, Goal-Net Exclusion & Puck-Absorbing Netting */
(function (root) {
  'use strict';
  var B = root.Bubble;
  if (!B || !B.Sim || !B.Sim.prototype || !B.TR) return;
  var S = B.Sim.prototype, TR = B.TR;
  var LG = (root.BH150 && root.BH150.log) || {};

  // Apply goalie tuning defaults from lighting.js if loaded
  if (B.Lighting && B.Lighting.applyGoalieTuning) B.Lighting.applyGoalieTuning();
  if (B.GCOVER) B.GCOVER.pref = 0.08;

  // Wrap netHit to trigger GoalNet puck absorption + vertex-bulge deformation on inside netting hits
  if (S.netHit && !S.netHit._bh150) {   // v0.9.152: unchanged wrapper (momentum-absorbing net bulge lives in goal_net.js)
    var origNetHit = S.netHit;
    S.netHit = function (gs, kind) {
      var r = origNetHit.apply(this, arguments);
      try {
        if (B.GoalNet && (this.inBox === gs || kind === 'back' || kind === 'side' || kind === 'top' || kind === 'mesh')) {   // v0.9.152: 'mesh' hits distend the net too
          B.GoalNet.absorbPuckInNet(this, gs, kind || 'back');
        }
      } catch (e) {}
      return r;
    };
    S.netHit._bh150 = 1;
  }

  // Wrap Sim.prototype.step with clean peg clamp + hard goal-net exclusion (live AND post-goal!)
  var origStep = S.step;
  S.step = function (dt) {
    var r = origStep.apply(this, arguments);
    if (!(dt > 0) || !this.o) return r;
    try {
      var live = !this.pg && !(this.pause > 0) && !(this.over >= 0);

      // 1. Faceoff transition (paused -> live): every skater starts cleanly on its peg
      if (this._bh150Paused && live) {
        for (var f = 0; f < 12; f++) {
          var tf = TR[f]; if (!tf || tf.k === 'G' || !this.o[f]) continue;
          this.o[f][0] = 0; this.o[f][1] = 0;
          if (this.koff && this.koff[f] && !(this.dn && this.dn[f] > 0)) this.koff[f] = 0;
          if (this._riskU3 && this._riskU3[f]) { this._riskU3[f][0] = 0; this._riskU3[f][1] = 0; }
        }
      }
      this._bh150Paused = !live;

      // 2. Post-goal: cancel any puck-chasing mill targets immediately
      if (this.pg && this.mill && this.mill.n) {
        for (var m = 0; m < 12; m++) {
          var mn = this.mill.n[m];
          if (mn && mn.mode === 'chase') {
            mn.mode = 'drift';
            mn.tu = this.u ? this.u[m] : mn.u;
            mn.ot = [0, 0];
            mn.mt = 1.2;
          }
        }
      }

      // 3. Per-skater peg/track clamp + HARD goal-net exclusion on EVERY frame (live AND post-goal!)
      for (var i = 0; i < 12; i++) {
        var tr = TR[i];
        if (!tr || tr.k === 'G' || !this.o[i]) continue;

        var isDown = !!(this.dn && this.dn[i] > 0);
        var isFight = !!(this.ft && (this.ft.a === i || this.ft.b === i));
        var isTossed = !!(root.BH994 && root.BH994.tossed8 && root.BH994.tossed8[i]);
        var oo = this.o[i];

        // Cap & ease off-peg offset (strictly tighter during post-goal/pause so defenders stay on pegs!)
        if (!isDown && !isFight && !isTossed) {
          var ai = !!(this.ai && this.ai[tr.t]);
          var maxOff = !live ? 0.08 : (ai ? 0.16 : 0.26);
          if (!live) {
            // Smoothly return skaters to their pegs during goal celebration / whistle pause
            var ease = Math.exp(-dt * 4.5);
            oo[0] *= ease;
            oo[1] *= ease;
          }
          var mag = Math.hypot(oo[0], oo[1]);
          if (mag > maxOff && mag > 1e-6) {
            var s = maxOff / mag;
            oo[0] *= s;
            oo[1] *= s;
            if (this._riskU3 && this._riskU3[i]) {
              this._riskU3[i][0] *= s;
              this._riskU3[i][1] *= s;
            }
          }
        }

        // HARD Goal-Net Exclusion Box (runs for ALL skaters including defensemen, even if knocked/milling!)
        if (B.GoalNet && B.GoalNet.clampSkaterOutsideNet && this.pp) {
          var wp = this.pp(i);
          var res = B.GoalNet.clampSkaterOutsideNet(wp[0], wp[1]);
          if (res.clamped) {
            oo[0] += (res.x - wp[0]);
            oo[1] += (res.y - wp[1]);
            if (this.ko && this.ko[i]) {
              this.ko[i][0] *= -0.25;
              this.ko[i][1] *= -0.25;
            }
            LG.netSkaterClamps = (LG.netSkaterClamps || 0) + 1;
          }
        }
      }
    } catch (e) {
      if (!LG.simClampErr) LG.simClampErr = String(e);
    }
    return r;
  };
})(window);

/* v0.9.154 goalie cover cap + fast outlet pass (outermost step wrapper; ?gk153=0 = off). Goalie MOVEMENT is untouched (no speed / reach / glove changes).
   Every time a goalie takes the puck in a real game (not practice) he rolls once:
     - PLAY IT (?gkpass, default .6, AI-controlled goalies only): after ?gkdelay s (.22) he rips an outlet pass (speed ?gkpspd 2.7) to the most open winger (else defenceman)
       whose lane clears every opponent and his own net. No safe target -> he falls back to covering.
     - COVER: whistle at ?gkcap1..?gkcap2 s (1.5..2.0, rolled per possession) whatever his hold state, so the brief poke-check / hit window stays but a long freeze can't happen.
   Pokes / body checks / glove saves are not touched; the older v0.9.134 cover whistle (1.5 s) and 2.6 s clear still win if they fire first. */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B || !B.Sim || !B.TR) return;
  var Q = String((root.location && root.location.search) || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }
  if (qn('gk153', 1) <= 0) return;
  if (/practice/.test((root.location && root.location.pathname) || '')) return;
  var TR = B.TR, S = B.Sim.prototype;
  var G = B.GK153 = { pass: qn('gkpass', .6), delay: qn('gkdelay', .22), spd: qn('gkpspd', 2.7), cap1: qn('gkcap1', 1.5), cap2: qn('gkcap2', 2.0), log: { took: 0, pass: 0, whistle: 0, noLane: 0 } };
  function segDist(a, b, p) { var dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-9, u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)); return Math.hypot(a[0] + u * dx - p[0], a[1] + u * dy - p[1]); }
  function pickTarget(sim, g, t) {
    var cp = sim.carryPos(), best = -1, bs = -9, GYt = t ? B.L - B.GY : B.GY;
    for (var pass = 0; pass < 2 && best < 0; pass++) {
      for (var j = t * 6; j < t * 6 + 6; j++) {
        if (j === g || !TR[j] || TR[j].k === 'G' || TR[j].k === 'C') continue;
        if ((pass === 0) !== (TR[j].k === 'W')) continue;
        if (sim.dn && sim.dn[j] > 0) continue;
        var q = sim.pp(j), d = [q[0] - cp[0], q[1] - cp[1]], dist = Math.hypot(d[0], d[1]);
        if (dist < .25 || dist > 1.6) continue;
        if (sim.ownNetHit(t, cp, d)) continue;
        var lane = 9; for (var k = (1 - t) * 6; k < (1 - t) * 6 + 6; k++) { if (TR[k].k === 'G') continue; lane = Math.min(lane, segDist(cp, q, sim.pp(k)), segDist(cp, q, sim.tip(k))); }
        if (lane < .05) continue;
        var s = Math.min(sim.clear(q, t), .5) + Math.min(lane, .3) + Math.min(dist, 1) * .15; if (s > bs) { bs = s; best = j; }
      }
    }
    return best;
  }
  var oStep = S.step;
  S.step = function (dt) {
    var r = oStep.apply(this, arguments);
    try {
      if (!(dt > 0)) return r;
      var c = this.c, st = this._gk153;
      var live = c >= 0 && TR[c] && TR[c].k === 'G' && !this.pg && !(this.pause > 0) && !(this.over >= 0) && !this.ft && !this.cdOn && !this.launch;
      if (!live) { if (st) this._gk153 = null; return r; }
      var t = TR[c].t;
      if (!st || st.c !== c) { st = this._gk153 = { c: c, t: 0, cap: G.cap1 + Math.random() * Math.max(0, G.cap2 - G.cap1), play: Math.random() < G.pass && !!(this.ai && this.ai[t]) }; G.log.took++; }
      st.t += dt;
      if (st.play && st.t >= G.delay) {
        var tg = pickTarget(this, c, t);
        if (tg >= 0) { var cp = this.carryPos(), q = this.pp(tg); this.release([q[0] - cp[0], q[1] - cp[1]], G.spd, tg, [q[0], q[1]]); this.ev = 'pass'; G.log.pass++; this._gk153 = null; return r; }
        if (!st.noLane) { st.noLane = 1; G.log.noLane++; }
      }
      if (st.t >= st.cap) { G.log.whistle++; this._gk153 = null; this.freeze(); }
    } catch (e) { if (!G.err) { G.err = String(e); try { console.error('[v09155 gk]', e); } catch (e2) { } } }
    return r;
  };
})(window);


/* v0.9.154 goal-pause release (outermost step wrapper; ?goalfast=0 = old behaviour).
   WHY: the goal pause (GOALP ~ 24.8 s) was sized for the old 3-angle replay package. Since v0.9.152 the replay is ONE short camera (~1.4 s beat + ~2.5 s clip), so after it
   ended (or if it never started: no history, perf guard, exception) the phone sat on the 'GOAL!' banner for ~20 s with the players idle and no replay pill, which reads as a lock-up
   - for either team. Now: once nothing is holding the break (Bubble.REPHOLD false: replay finished / never started) and >= ?goalmin s (1.6) have passed, the pause is cut to a short
   tail (?goaltail .9 s) and the normal faceoff + countdown follows. Hard watchdog: a goal pause can never last more than ?goalmax s (14) of sim time. Replays, period montages and the
   end-of-game flow are untouched (only msg === 'GOAL!' pauses are shortened, and REPHOLD still extends them while a replay is running). */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B || !B.Sim) return;
  var Q = String((root.location && root.location.search) || '');
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); return m ? parseFloat(m[1]) : d; }
  if (qn('goalfast', 1) <= 0) return;
  var S = B.Sim.prototype, GF = B.GOALFAST153 = { min: qn('goalmin', 1.6), tail: qn('goaltail', .9), max: qn('goalmax', 14), log: { goals: 0, cut: 0, watchdog: 0 } };
  var oStep = S.step;
  S.step = function (dt) {
    var r = oStep.apply(this, arguments);
    try {
      if (!(dt > 0)) return r;
      var g = this._gf153;
      if (!this.pg || this.over >= 0 || this.msg !== 'GOAL!') { if (g) this._gf153 = null; return r; }
      if (!g) { g = this._gf153 = { t: 0, cut: 0 }; GF.log.goals++; }
      g.t += dt;
      var hold = false; try { var rv = B._r3; hold = !!(B.REPHOLD && B.REPHOLD()) || !!(rv && rv._sr); } catch (e1) { }   /* _sr = the v0.9.152 single-camera replay is waiting/playing */
      var lim158 = GF.max; try { var sv = B._r3, ss = sv && sv._sr; if (ss && B.SR152 && B.SR152.lastWin && B.SR152.lastWin.need > lim158) lim158 = B.SR152.lastWin.need; } catch (e4) { }   /* v0.9.158 SR158: a longer shot-to-goal replay extends the 14 s watchdog for its own duration */
      if (g.t >= lim158 && this.pause > 1.2) { this.pause = 1.2; GF.log.watchdog++; }
      else if (!hold && g.t >= GF.min && this.pause > 1.1 + GF.tail) { this.pause = 1.1 + GF.tail; if (!g.cut) { g.cut = 1; GF.log.cut++; } }
    } catch (e) { if (!GF.err) { GF.err = String(e); try { console.error('[v09155 goalfast]', e); } catch (e2) { } } }
    return r;
  };
})(window);


/* v0.9.155: while the goal replay (_sr) is waiting or playing, a tap/skip input never ends the goal pause.
   Skip rules live in the SR152 tap layer: replay 1 cannot be skipped; from replay 2 on a tap ends the replays (not the casual break). */
(function (root) { var B = root.Bubble; if (!B || !B.Sim) return; var S = B.Sim.prototype, oIn = S.input0;
  S.input0 = function (team, m, hand, allow) { var rv = B._r3;
    if (m && (m.t === 'tap' || m.t === 'skip') && rv && rv._sr) {
      if (this.pg && rv._sr.phase !== 'done') return;            /* replays running: skip rules live in the replay tap layer */
      try { if (B.SR152 && B.SR152.end) B.SR152.end(rv, 'staleTap156'); } catch (e) { } rv._sr = null;   /* v0.9.156: leftover replay state after the break ended never eats a tap */
    }
    return oIn.apply(this, arguments); };
})(window);


/* v0.9.156 goal-break release: the replay holds (sim.js ~1268 / ~1817) put the goal pause back to 2.2 whenever it sits between
   1.1 and 2.2 while a replay reports busy. If a hold stays stuck after the replays are over, the break (and a tap that set the
   pause to 1.05 is safe, but the automatic end is not) could never finish. Now, once the goal replays are over (no _sr) the
   automatic cut to the short tail is re-applied every step, and the hard watchdog always wins, so the casual break always ends. */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B || !B.Sim) return;
  var S = B.Sim.prototype, oStep = S.step, LOG = B.GB156 = { recut: 0, watch: 0 };
  S.step = function (dt) {
    var r = oStep.apply(this, arguments);
    try {
      if (!(dt > 0) || !this.pg || this.over >= 0 || this.msg !== 'GOAL!') return r;
      var g = this._gf153; if (!g) return r;
      var rv = B._r3, srOn = !!(rv && rv._sr);
      if (srOn) return r;
      var GF = B.GOALFAST153 || { min: 1.6, tail: .9, max: 14 };
      if (g.t >= GF.max) { if (this.pause > 1.05) { this.pause = 1.05; LOG.watch++; } }
      else if (g.t >= GF.min + 6 && this.pause > 1.1 + GF.tail) { this.pause = 1.1 + GF.tail; LOG.recut++; }
    } catch (e) { }
    return r;
  };
})(window);

/* ===== v0.9.162 GRAB162: skater grab / receive range shrinks smoothly as the puck moves faster =====
   Playtest: players have a pretty big grab range, and fast shots ripped at the goalie sometimes go off line and get sucked toward a
   player they never came close to. The blade magnet (pull radius max(.045, sl x .85) x blkMul x grabMul) and the skater catch spheres
   use grabMul, which never drops below GR.k (1.2) however fast the puck is.
   Now every skater's grabMul is multiplied by a smooth speed factor: 1 at/below ?grab162v0 (1.0, slow passes unchanged), easing down to
   ?grab162min (0.5) at/above ?grab162v1 (3.0). Goalies are unchanged (their grabMul stays 1). ?grab162=0 restores v0.9.161. */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B || !B.Sim) return;
  var Q = String(root.location ? root.location.search : '');
  if (/[?&]grab162=0/.test(Q)) return;
  function qn(k, d) { var m = new RegExp('[?&]' + k + '=(-?[\\d.]+)').exec(Q); if (!m) return d; var x = parseFloat(m[1]); return isNaN(x) ? d : x; }
  var G = B.GRAB162 = { v0: qn('grab162v0', .9), v1: qn('grab162v1', 2.6), min: qn('grab162min', .5) };
  var S = B.Sim.prototype, TR = function () { return B.TR; };
  G.k = function (sp) { if (!(sp > G.v0)) return 1; if (sp >= G.v1) return G.min; var u = (sp - G.v0) / Math.max(.01, G.v1 - G.v0); u = u * u * (3 - 2 * u); return 1 + (G.min - 1) * u; };
  var oGM = S.grabMul;
  if (!oGM) return;
  S.grabMul = function (i) {
    var m = oGM.apply(this, arguments), T = TR();
    if (!T[i] || T[i].k === 'G') return m;
    var sp = Math.hypot((this.v && this.v[0]) || 0, (this.v && this.v[1]) || 0);
    return m * G.k(sp);
  };
})(window);


/* ===== v0.9.163 FIX163: stop AI risk-offset compounding during fights/pauses + finite guards =====
   Default ON. ?fix163=0 restores v0.9.162 behaviour (compounding multipliers & unguarded cameras). */
(function (root) {
  'use strict';
  var B = root.Bubble; if (!B || !B.Sim) return;
  var Q = String(root.location ? root.location.search : '');
  var ON = !/[?&]fix163=0(?:&|$)/.test(Q);
  B.FIX163 = ON ? 1 : 0;
  var LOG = B.FIX163_LOG = B.FIX163_LOG || { o: 0, ko: 0, p: 0, v: 0, z: 0, ftC: 0, bcs: 0, fcam: 0, bcam: 0 };
  if (!ON) return;
  var S = B.Sim.prototype, L2 = (B.L || 2.0) * 0.5;
  function fin(x) { return Number.isFinite(x); }
  function sanitizeSim(s) {
    if (s.o) for (var i = 0; i < 12; i++) {
      var oi = s.o[i];
      if (oi && (!fin(oi[0]) || !fin(oi[1]))) {
        oi[0] = 0; oi[1] = 0;
        if (s._riskU3 && s._riskU3[i]) s._riskU3[i] = null;
        LOG.o++;
      }
    }
    if (s.ko) for (var j = 0; j < 12; j++) {
      var kj = s.ko[j];
      if (kj && (!fin(kj[0]) || !fin(kj[1]))) { kj[0] = 0; kj[1] = 0; LOG.ko++; }
    }
    if (s.p && (!fin(s.p[0]) || !fin(s.p[1]))) { s.p[0] = 0.5; s.p[1] = L2; LOG.p++; }
    if (s.v && (!fin(s.v[0]) || !fin(s.v[1]))) { s.v[0] = 0; s.v[1] = 0; LOG.v++; }
    if (s.z != null && !fin(s.z)) { s.z = 0; LOG.z++; }
  }
  B._sanitize163 = sanitizeSim;
  var oStep = S.step;
  S.step = function (dt) {
    sanitizeSim(this);
    var r = oStep.apply(this, arguments);
    sanitizeSim(this);
    return r;
  };
})(typeof window !== 'undefined' ? window : this);
