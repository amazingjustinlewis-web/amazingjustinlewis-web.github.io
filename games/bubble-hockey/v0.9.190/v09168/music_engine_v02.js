/* Zero to Phi - Bubble Hockey ADAPTIVE MUSIC ENGINE v02 (dev).  v02: steady drum groove in EVERY tier (soft on 1), 10 fills + denser auto-fills, dials (intensity bias / drum level / fill density), real Lite mode, data-driven layers/logic (MusicEngine.DATA), recorded-stem hook (MusicEngine.stems), subdued 'conceded goal' wash. See MUSIC_STRUCTURE.md.
 * (v01 text follows)  All music is original and generated live (WebAudio, no samples).
 * Key/mood matches the existing game score (music_v01/v02): A minor family, 128 BPM, soft chiptune-techno, Am F C G / Dm E colours.
 * API:  MusicEngine.start(opts) .stop() .setState({...}) .event('goal'|'hit'|'breakaway'|'shot'|'faceoff') .setVolume(0..1)
 *       .fill(name,{beats}) .forceSection('A'|'B'|'C'|null) .forceTier(1..5|null) .info() .stats() .on('bar'|'block', fn)
 * State inputs (setState): zone:'def'|'neu'|'att'  shot:0..1 (shot pressure)  diff:int (my score - their score)  time:seconds left
 *   bigHit:bool(edge) breakaway:bool goal:bool(edge) replay:bool faceoff:bool menu:bool goals:int (goals so far -> fireworks)
 * Architecture: lookahead scheduler on a 16th-note grid; every structural change lands on a BAR line, fills on a BEAT line.
 * Blocks: intro(8 bars, loops) | section A/B/C (8-bar phrases, tiers 1-5) | bridge (2 bars) | goal cue (8 bars, holds while replay) .
 */
(function (root) {
  'use strict';
  var BPM = 128, STEP = 60 / BPM / 4, BEAT = STEP * 4, BAR = STEP * 16;
  var SECS = ['A', 'B', 'C'];
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  // ---------------------------------------------------------------- chords (A minor family, same colours as the game score)
  //  [bass root midi, pad triad midi]
  var CH = { Am: [45, [57, 60, 64]], F: [41, [57, 60, 65]], C: [48, [55, 60, 64]], G: [43, [55, 59, 62]], Dm: [38, [57, 62, 65]], E: [40, [56, 59, 64]], A: [45, [57, 61, 64]],
    // bright goal voicings (major, one octave up, with a 4th tone)
    gC: [36, [60, 64, 67, 72]], gG: [43, [59, 62, 67, 74]], gF: [41, [60, 65, 69, 72]], gGs: [43, [62, 67, 71, 74]] };
  var PROG = {
    A: ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E'],
    B: ['F', 'G', 'Am', 'C', 'F', 'G', 'E', 'E'],
    C: ['Dm', 'Am', 'F', 'C', 'Dm', 'Am', 'E', 'E'],
    I: ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E'],
    G: ['gC', 'gC', 'gG', 'gG', 'gF', 'gF', 'gC', 'gGs'],
    GA: ['Am', 'Am', 'F', 'F', 'Dm', 'Dm', 'Am', 'E']
  };
  var FIRST = { A: 'Am', B: 'F', C: 'Dm' };
  // 2-bar bridge chords INTO a section: [pre chord, dominant of the target]
  var BRIDGE = { A: ['F', 'E'], B: ['Dm', 'C'], C: ['G', 'A'] };
  // ---------------------------------------------------------------- lead melodies, 8 bars each: [step, midi, lenSteps]   (original)
  var LEAD = {
    A: [[[0, 76, 3], [4, 79, 2], [6, 76, 2], [8, 74, 4], [12, 72, 4]], [[0, 72, 3], [4, 77, 2], [6, 76, 2], [8, 72, 4], [12, 69, 4]],
      [[0, 76, 3], [4, 79, 2], [6, 81, 2], [8, 79, 4], [12, 76, 4]], [[0, 74, 4], [4, 71, 2], [6, 74, 2], [8, 79, 6]],
      [[0, 76, 3], [4, 79, 2], [6, 81, 2], [8, 84, 4], [12, 81, 4]], [[0, 77, 3], [4, 81, 2], [6, 79, 2], [8, 77, 4], [12, 76, 4]],
      [[0, 74, 3], [4, 77, 2], [6, 81, 2], [8, 77, 4], [12, 74, 4]], [[0, 76, 3], [4, 80, 2], [6, 83, 2], [8, 80, 6], [14, 76, 2]]],
    B: [[[0, 81, 4], [4, 79, 2], [6, 77, 2], [8, 72, 4], [12, 77, 4]], [[0, 79, 4], [4, 77, 2], [6, 74, 2], [8, 71, 4], [12, 74, 4]],
      [[0, 76, 4], [4, 81, 4], [8, 79, 2], [10, 76, 2], [12, 72, 4]], [[0, 72, 2], [2, 76, 2], [4, 79, 4], [8, 84, 6], [14, 79, 2]],
      [[0, 81, 4], [4, 84, 2], [6, 81, 2], [8, 79, 4], [12, 77, 4]], [[0, 83, 4], [4, 81, 2], [6, 79, 2], [8, 74, 4], [12, 79, 4]],
      [[0, 80, 4], [4, 76, 4], [8, 83, 4], [12, 80, 4]], [[0, 81, 2], [2, 80, 2], [4, 76, 4], [8, 71, 8]]],
    C: [[[0, 74, 2], [2, 77, 2], [4, 81, 4], [8, 77, 2], [10, 74, 2], [12, 77, 4]], [[0, 76, 2], [2, 79, 2], [4, 81, 4], [8, 79, 2], [10, 76, 2], [12, 72, 4]],
      [[0, 77, 2], [2, 81, 2], [4, 84, 4], [8, 81, 2], [10, 77, 2], [12, 81, 4]], [[0, 79, 2], [2, 76, 2], [4, 72, 4], [8, 76, 2], [10, 79, 2], [12, 84, 4]],
      [[0, 86, 4], [4, 84, 2], [6, 81, 2], [8, 77, 4], [12, 74, 4]], [[0, 81, 4], [4, 79, 2], [6, 76, 2], [8, 72, 4], [12, 76, 4]],
      [[0, 83, 2], [2, 80, 2], [4, 76, 2], [6, 80, 2], [8, 83, 4], [12, 88, 4]], [[0, 88, 2], [2, 86, 2], [4, 83, 4], [8, 80, 4], [12, 76, 4]]]
  };
  // goal fanfare motif (C major, bright): idx = bar of the 8-bar cue
  var GOALM = [[[0, 72, 2], [2, 76, 2], [4, 79, 2], [6, 84, 10]], [[8, 83, 2], [10, 84, 2], [12, 86, 4]], [[0, 79, 2], [2, 83, 2], [4, 86, 2], [6, 91, 10]], [[8, 88, 2], [10, 86, 2], [12, 83, 4]],
    [[0, 84, 4], [4, 81, 2], [6, 84, 2], [8, 89, 8]], [[0, 88, 2], [2, 86, 2], [4, 84, 4], [8, 81, 4], [12, 84, 4]], [[0, 79, 2], [2, 84, 2], [4, 88, 2], [6, 91, 6], [12, 88, 2], [14, 86, 2]], [[0, 86, 4], [4, 83, 2], [6, 79, 2], [8, 83, 4], [12, 86, 4]]];
  // arp patterns: 16 steps -> index into [t0,t1,t2,t0+12] or -1
  var ARP = {
    A: [[-1, -1, 0, -1, -1, -1, 1, -1, -1, -1, 2, -1, -1, -1, 1, -1], [0, -1, 1, -1, 2, -1, 1, -1, 0, -1, 1, -1, 2, -1, 3, -1], [0, 1, 2, 3, 2, 1, 2, 1, 0, 1, 2, 3, 2, 3, 2, 1]],
    B: [[0, -1, -1, 2, -1, -1, 1, -1, -1, 2, -1, -1, 3, -1, -1, -1], [0, -1, -1, 2, -1, 1, -1, -1, 2, -1, -1, 3, -1, 2, -1, 1], [0, -1, 2, 2, 1, -1, 2, 3, 0, -1, 2, 2, 3, -1, 2, 1]],
    C: [[-1, -1, 1, -1, -1, -1, 2, -1, -1, -1, 1, -1, -1, -1, 3, -1], [0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 1, 1, 2, 2, 3, 3], [0, 0, 1, 2, 3, 2, 1, 0, 0, 0, 1, 2, 3, 3, 2, 1]]
  };
  var BASSP = {   // [step, lenSteps, semitone offset]  by section and tier group (1,2,3,4+)
    A: [[[0, 6, 0], [8, 6, 0]], [[0, 2, 0], [3, 2, 0], [6, 2, 12], [8, 2, 0], [11, 2, 0], [14, 2, 7]], null, [[0, 2, 0], [2, 1, 12], [3, 1, 0], [6, 2, 0], [8, 2, 0], [10, 1, 12], [11, 1, 0], [14, 2, 7]]],
    B: [[[0, 4, 0], [6, 2, 0], [10, 4, 0]], [[0, 3, 0], [3, 3, 0], [6, 2, 7], [10, 3, 0], [13, 2, 12]], [[0, 2, 0], [3, 2, 0], [6, 2, 0], [8, 2, 12], [10, 2, 0], [12, 2, 7], [14, 2, 0]], [[0, 2, 0], [3, 1, 12], [4, 1, 0], [6, 2, 7], [8, 2, 0], [11, 1, 12], [12, 2, 0], [14, 1, 7], [15, 1, 12]]],
    C: [[[0, 8, 0], [8, 8, 0]], [[0, 3, 0], [4, 3, 0], [8, 3, 0], [12, 3, 0]], [[0, 2, 0], [2, 2, 0], [4, 2, 0], [6, 2, 12], [8, 2, 0], [10, 2, 0], [12, 2, 0], [14, 2, 12]], null]
  };
  function bassPat(sec, T) {
    var g = T <= 1 ? 0 : T === 2 ? 1 : T === 3 ? 2 : 3, p = BASSP[sec][g];
    if (p) return p;
    var o = []; for (var s = 0; s < 16; s += 2) o.push([s, 2, s % 4 ? 12 : 0]);   // octave-pump 8ths (A T3)
    if (g === 3 && sec === 'C') { o = []; for (s = 0; s < 16; s++) o.push([s, 1, (s === 7 || s === 15) ? 12 : 0]); }   // rolling 16ths (C full)
    return o;
  }
  // per-tier layer levels (bus targets):            T1   T2   T3   T4   T5
  var LV = { pad: [.85, .8, .7, .65, .6], arp: [.6, .7, .8, .75, .7], bass: [.7, .85, .95, 1, 1], kick: [.8, .9, 1, 1, 1], snare: [.5, .75, .9, 1, 1], hat: [.55, .7, .8, .9, .9], perc: [0, .4, .7, .8, .9], lead: [0, 0, .7, 1, 1] };
  var LAYERS = ['pad', 'arp', 'bass', 'kick', 'snare', 'hat', 'perc', 'lead'];
  var TC = { pad: .5, arp: .25, bass: .12, kick: .04, snare: .04, hat: .06, perc: .08, lead: .3 };   // crossfade time constants
  var PADLP = [900, 1400, 2200, 3200, 4600];                                                           // pad brightness by tier
  var FILLDEF = { none: 0, snare: 8, tom: 4, swell: 16, bass: 8, riser: 16, stutter: 8, flam: 8, hatroll: 4, kickrun: 4, tomsnare: 8 };
  var FILLNAMES = ['snare', 'tom', 'swell', 'bass', 'riser', 'stutter', 'flam', 'hatroll', 'kickrun', 'tomsnare'];
  var DRUMS = { kick: 1, snare: 1, hat: 1, perc: 1 };
  var CAP = 40, CAPLITE = 24;                                                                                          // soft voice cap

  // ---------------------------------------------------------------- logic tree weights (DATA: tweak without touching code)
  var LOGIC = { base: 1, zone: { def: 0, neu: .45, att: 1.0 }, shot: 1.5, shotPulse: .45, closeGame: .4, trailing2: .3, blowout: -.5, blowoutDiff: 3, timeRampSec: 90, timeMax: .9, clutchSec: 30, clutch: .5,
    breakaway: 1.2, hit: .8, drop: 1.0, replayCap: 1.6, faceoffTierCap: 2, rise: 1.2, fall: 5.0, hysteresis: .2, maxUp: 2, maxDown: 1, finalMinuteSec: 60 };
  var DATA = { version: 'v02', bpm: BPM, beatsPerBar: 4, stepsPerBar: 16, phraseBars: 8, tiers: 5, sections: SECS, layers: LAYERS, tierLevels: LV, crossfadeTC: TC, padBrightness: PADLP, chords: CH, progressions: PROG, bridgeChords: BRIDGE,
    lead: LEAD, arp: ARP, bass: BASSP, goalMotif: GOALM, fills: FILLDEF, logic: LOGIC,
    cues: { intro: { bars: 8, loops: true }, goal: { bars: 8, holdLoopFrom: 4, maxBars: 28, leavesAfterReplay: true }, bridge: { bars: 2 }, build: { bars: 2 } } };
  // ================================================================ engine
  var ctx, tmr, running = false, manual = false, clockNow = 0, lite = false;
  var out = {}, L = {}, noiseBuf, nextT, stepNo, stepInBar, blk, S, pend, fillsQ, live, stat, rngS, listeners = {};
  function rnd() { rngS = (rngS * 1664525 + 1013904223) >>> 0; return rngS / 4294967296; }
  function now() { return manual ? clockNow : (ctx ? ctx.currentTime : 0); }

  function resetState() {
    S = { inp: { zone: 'neu', shot: 0, diff: 0, time: 180, bigHit: false, breakaway: false, goal: false, replay: false, faceoff: false, menu: true, goals: 0 },
      bias: 0, drum: 1.2, fillDens: 1, sm: 1, tier: 1, tgt: 1, parts: {}, bumpHit: 0, bumpShot: 0, bumpBrk: 0, bumpDrop: 0, faceoffUntil: 0, sawReplay: false, sec: 'A', phrases: 0, nPhrases: 2,
      forceSec: null, forceTier: null, lastFill: -9, lastShotFill: -9, lastT: 0, bars: 0, lastTierChange: 0 };
    pend = { goal: false, against: false, drop: false, forceSec: null }; fillsQ = []; live = []; rngS = 12345; blk = null;
    stat = { nodes: 0, win: [], schedMs: 0, schedMax: 0, schedN: 0, dropped: 0 };
  }
  resetState();

  // ---------------------------------------------------------------- graph
  function mkGain(v) { var g = ctx.createGain(); g.gain.value = v; return g; }
  function build(o) {
    var AC = root.AudioContext || root.webkitAudioContext; ctx = o.ctx || new AC({ latencyHint: 'interactive' });
    lite = !!o.lite;
    out.master = mkGain(o.volume == null ? 0.5 : o.volume);
    out.comp = ctx.createDynamicsCompressor(); out.comp.threshold.value = -14; out.comp.knee.value = 12; out.comp.ratio.value = 3; out.comp.attack.value = .006; out.comp.release.value = .18;
    out.duck = mkGain(1); out.gate = mkGain(1); out.pump = mkGain(1);
    out.pump.connect(out.duck); out.duck.connect(out.gate); out.gate.connect(out.master); out.master.connect(out.comp); out.comp.connect(ctx.destination);
    // fx send: ping-pong-ish feedback delay (dotted 8th) + optional small generated-IR reverb
    out.fxIn = mkGain(1); out.fxRet = mkGain(.9);
    var d = ctx.createDelay(1.0); d.delayTime.value = BEAT * .75; var fb = mkGain(.38), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
    out.fxIn.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(out.fxRet);
    out.wash = mkGain(0);   // extra wash send level (goal / replay)
    if (!lite) {
      var len = Math.floor(ctx.sampleRate * 1.7), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (var c = 0; c < 2; c++) { var ch = ir.getChannelData(c); for (var i = 0; i < len; i++) ch[i] = (rnd() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
      var cv = ctx.createConvolver(); cv.buffer = ir; var cg = mkGain(.55);
      out.fxIn.connect(cv); cv.connect(cg); cg.connect(out.fxRet);
    }
    out.fxRet.connect(out.gate);
    // noise buffer (shared by all drums / fx)
    var nl = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, nl, ctx.sampleRate); var nd = noiseBuf.getChannelData(0); for (i = 0; i < nl; i++) nd[i] = rnd() * 2 - 1;
    // layers: in -> [filter] -> fade -> dry -> (pump|duck) ; fade -> send -> fxIn
    LAYERS.forEach(function (n) {
      var fade = mkGain(0), dry = mkGain(1), send = mkGain(0), inp, flt = null;
      if (n === 'pad' || n === 'arp' || n === 'bass' || n === 'lead') { flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = n === 'pad' ? 1200 : n === 'bass' ? 700 : n === 'arp' ? 3500 : 4500; flt.Q.value = n === 'bass' ? 1.5 : .5; flt.connect(fade); inp = flt; }
      else if (n === 'hat' || n === 'perc') { flt = ctx.createBiquadFilter(); flt.type = 'highpass'; flt.frequency.value = n === 'hat' ? 6500 : 1800; flt.connect(fade); inp = flt; }
      else inp = fade;
      fade.connect(dry); dry.connect(n === 'pad' || n === 'arp' ? out.pump : out.duck); fade.connect(send); send.connect(out.fxIn);
      L[n] = { in: inp, flt: flt, fade: fade, send: send };
    });
    L.pad.send.gain.value = .35; L.arp.send.gain.value = .45; L.lead.send.gain.value = .3; L.snare.send.gain.value = .12; L.perc.send.gain.value = .15;
    // sfx bus (fills, crashes, fireworks): always open
    out.sfx = mkGain(1); out.sfxSend = mkGain(.25); out.sfx.connect(out.gate); out.sfx.connect(out.sfxSend); out.sfxSend.connect(out.fxIn);
  }

  // ---------------------------------------------------------------- voices
  function prune(t) { var j = 0; for (var i = 0; i < live.length; i++) if (live[i] > t) live[j++] = live[i]; live.length = j; }
  function ok(prio, t) { prune(t); var n = live.length, cap = lite ? CAPLITE : CAP; if (lite && prio > 3) { stat.dropped++; return false; } if (n >= cap + 8 || (n >= cap && prio > 1)) { stat.dropped++; return false; } return true; }
  function tone(o) {   // {type,f,f2,glide,t,dur,vol,att,rel,pluck,det,dest,prio,vib}
    if (!ok(o.prio || 2, o.t)) return;
    var t = o.t, osc = ctx.createOscillator(), g = ctx.createGain(), a = o.att || .005, r = o.rel || .08, v = o.vol, end = t + o.dur + (o.pluck ? 0 : r);
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || o.dur));
    if (o.det) osc.detune.value = o.det;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a);
    if (o.pluck) g.gain.exponentialRampToValueAtTime(.0001, t + o.dur); else { g.gain.setValueAtTime(v, t + o.dur); g.gain.linearRampToValueAtTime(.0001, t + o.dur + r); }
    osc.connect(g); g.connect(o.dest); osc.onended = function () { try { osc.disconnect(); g.disconnect(); } catch (e) {} }; osc.start(t); osc.stop(end + .02); stat.nodes += 2;
    if (o.vib) { var lf = ctx.createOscillator(), lg = ctx.createGain(); lf.frequency.value = 5.3; lg.gain.value = 14; lf.connect(lg); lg.connect(osc.detune); lf.onended = function () { try { lf.disconnect(); lg.disconnect(); } catch (e) {} }; lf.start(t + .15); lf.stop(end + .02); stat.nodes += 2; }
    live.push(end);
  }
  function nz(o) {   // noise burst: {t,dur,vol,dest,type,f,f2,q,prio,att}
    if (!ok(o.prio || 1, o.t)) return;
    var t = o.t, s = ctx.createBufferSource(), g = ctx.createGain(), n = 2;
    s.buffer = noiseBuf; s.loop = true; var off = rnd() * 1.5; var node = s;
    if (o.type) { var f = ctx.createBiquadFilter(); f.type = o.type; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur); f.Q.value = o.q || 1; s.connect(f); node = f; n = 3; }
    var a = o.att || .001;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.vol, t + a);
    if (o.rise) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(o.vol, t + o.dur); g.gain.linearRampToValueAtTime(.0001, t + o.dur + .12); }
    else g.gain.exponentialRampToValueAtTime(.0001, t + o.dur);
    node.connect(g); g.connect(o.dest); s.onended = function () { try { s.disconnect(); if (f) f.disconnect(); g.disconnect(); } catch (e) {} }; s.start(t, off); s.stop(t + o.dur + .15); stat.nodes += n; live.push(t + o.dur + .15);
  }
  // drums
  function kick(t, v) { tone({ type: 'sine', f: 150, f2: 44, glide: .11, t: t, dur: .22, vol: .9 * v, att: .002, pluck: true, dest: L.kick.in, prio: 0 }); nz({ t: t, dur: .012, vol: .25 * v, dest: L.kick.in, type: 'highpass', f: 2500, prio: 0 }); }
  function snare(t, v, clap) {
    nz({ t: t, dur: clap ? .18 : .14, vol: .5 * v, dest: L.snare.in, type: 'bandpass', f: clap ? 1500 : 2200, q: .9, prio: 0 });
    if (!clap) tone({ type: 'triangle', f: 220, f2: 150, glide: .08, t: t, dur: .1, vol: .35 * v, pluck: true, dest: L.snare.in, prio: 0 });
    else { nz({ t: t + .012, dur: .1, vol: .3 * v, dest: L.snare.in, type: 'bandpass', f: 1500, q: .9, prio: 0 }); }
  }
  function hat(t, v, open) { nz({ t: t, dur: open ? .22 : .045, vol: .28 * v, dest: L.hat.in, prio: 1 }); }
  function rim(t, v) { tone({ type: 'square', f: 1750, t: t, dur: .03, vol: .13 * v, pluck: true, dest: L.perc.in, prio: 1 }); }
  function shaker(t, v) { nz({ t: t, dur: .06, vol: .22 * v, dest: L.perc.in, att: .02, prio: 1 }); }
  function tom(t, f, v, dest) { tone({ type: 'sine', f: f * 1.5, f2: f, glide: .08, t: t, dur: .26, vol: .7 * v, att: .003, pluck: true, dest: dest || out.sfx, prio: 0 }); }
  function crash(t, v) { nz({ t: t, dur: 1.5, vol: .42 * v, dest: out.sfx, type: 'highpass', f: 3800, prio: 0 }); }

  // ---------------------------------------------------------------- fills (scheduled whole at their start beat)
  var FILLS = {
    none: function () {},
    flam: function (t, n, v) { for (var i = 0; i < n; i += 2) { var tt = t + i * STEP; snare(tt, .35 * v); snare(tt + .028, (.75 + .1 * i / n) * v); } },
    hatroll: function (t, n, v) { var k = n * 2; for (var i = 0; i < k; i++) hat(t + i * STEP / 2, (.3 + .6 * i / k) * v, i === k - 1); },
    kickrun: function (t, n, v) { for (var i = 0; i < n; i++) kick(t + i * STEP, (.7 + .3 * i / n) * v); },
    tomsnare: function (t, n, v) { var f = [210, 165, 125, 92], h = Math.floor(n / 2); for (var i = 0; i < h; i++) tom(t + i * STEP, f[Math.min(3, Math.floor(i * 4 / h))], .8 * v); for (i = h; i < n; i++) snare(t + i * STEP, (.3 + .6 * (i - h) / (n - h)) * v); },
    snare: function (t, n, v) { for (var i = 0; i < n; i++) { var r = i / n, tt = t + i * STEP; snare(tt, (.25 + .6 * r) * v); if (i >= n - 4) snare(tt + STEP / 2, (.3 + .6 * r) * v * .8); } },
    tom: function (t, n, v) { var f = [210, 165, 125, 92]; for (var i = 0; i < n; i++) tom(t + i * STEP, f[Math.min(3, Math.floor(i * 4 / n))], (.8 - .1 * (i / n)) * v); },
    swell: function (t, n, v) { var d = n * STEP; nz({ t: t, dur: d, vol: .38 * v, dest: out.sfx, type: 'highpass', f: 1500, f2: 9000, rise: true, q: .7, prio: 0 }); crash(t + d, .7 * v); },
    bass: function (t, n, v) { var r = CH[curChord()][0]; var d = n * STEP; tone({ type: 'sawtooth', f: mtof(r + 24), f2: mtof(r), glide: d * .8, t: t, dur: d, vol: .2 * v, att: .01, rel: .08, dest: L.bass.in, prio: 1 });
      tone({ type: 'sine', f: mtof(r + 12), f2: mtof(r), glide: d * .8, t: t, dur: d, vol: .35 * v, att: .01, rel: .08, dest: L.bass.in, prio: 1 }); },
    riser: function (t, n, v) { var d = n * STEP; nz({ t: t, dur: d, vol: .3 * v, dest: out.sfx, type: 'bandpass', f: 400, f2: 7000, q: 2, rise: true, prio: 1 });
      tone({ type: 'sawtooth', f: 220, f2: 1760, glide: d, t: t, dur: d, vol: .07 * v, att: d * .5, rel: .05, dest: out.sfx, prio: 1 }); },
    stutter: function (t, n, v) { var r = CH[curChord()][1][0] + 12, k = n * 2, g = out.gate.gain; g.cancelScheduledValues(t);
      for (var i = 0; i < k; i++) { g.setValueAtTime(i % 2 ? .08 : 1, t + i * STEP / 2); if (!(i % 2)) tone({ type: 'square', f: mtof(r + (i % 8 === 0 ? 12 : 0)), t: t + i * STEP / 2, dur: STEP * .4, vol: .09 * v, pluck: true, dest: out.sfx, prio: 1 }); }
      g.setValueAtTime(1, t + k * STEP / 2); }
  };
  function curChord() { return (blk && blk.chordNow) || 'Am'; }
  function startFill(f, t) { var n = f.steps || FILLDEF[f.name]; (FILLS[f.name])(t, n, f.vol == null ? 1 : f.vol); if (f.crash) crash(t, f.crash); if (f.duck) out.duck.gain.setTargetAtTime(.3, t, .03); }
  function queueFill(name, o, force) {
    o = o || {}; var t = now();
    if (!force && t - S.lastFill < BEAT * 1.5) return false;
    S.lastFill = t; fillsQ.push({ name: name, steps: o.beats ? o.beats * 4 : (o.steps || 0), vol: o.vol, crash: o.crash, duck: o.duck }); return true;
  }

  // ---------------------------------------------------------------- logic tree: inputs -> intensity target (1..5)
  function computeTarget(dt) {
    var i = S.inp, p = {}, v = LOGIC.base, G = LOGIC;
    p.base = G.base;
    p.zone = G.zone[i.zone] || 0; v += p.zone;
    p.shot = G.shot * clamp(i.shot, 0, 1) + S.bumpShot; v += p.shot;
    var close = 1 - Math.min(1, Math.abs(i.diff) / 3);
    p.score = G.closeGame * close + (i.diff <= -2 ? G.trailing2 : 0) + (i.diff >= G.blowoutDiff ? G.blowout : 0); v += p.score;
    var tl = clamp((G.timeRampSec - i.time) / G.timeRampSec, 0, 1); p.time = G.timeMax * tl + (i.time < G.clutchSec && Math.abs(i.diff) <= 1 ? G.clutch : 0); v += p.time;
    p.brk = (i.breakaway ? G.breakaway : 0) + S.bumpBrk; v += p.brk;
    p.hit = G.hit * S.bumpHit; v += p.hit;
    p.drop = S.bumpDrop * G.drop; v += p.drop;
    p.bias = S.bias; v += S.bias;
    if (i.replay) { v = Math.min(v, G.replayCap + Math.max(0, S.bias)); p.replayCap = G.replayCap; }
    return { v: clamp(v, 1, 5), p: p };
  }
  function updateSmooth(dt) {
    var T = computeTarget(), a = T.v > S.sm ? LOGIC.rise : LOGIC.fall;   // rise fast, fall slow
    S.sm += (T.v - S.sm) * (1 - Math.exp(-dt / a)); S.tgt = T.v; S.parts = T.p;
    S.bumpHit *= Math.exp(-dt / 3); S.bumpShot *= Math.exp(-dt / 1.5); S.bumpBrk *= Math.exp(-dt / 5); S.bumpDrop *= Math.exp(-dt / 6);
  }
  function tierFromSmooth(cur) {   // hysteresis: need to be 0.2 past the halfway point; up by max 2, down by 1 per bar
    var s = S.sm, H = LOGIC.hysteresis, t = cur, c = clamp(Math.round(s), 1, 5);
    if (c > t && s > t + .5 + H) t = Math.min(c, t + LOGIC.maxUp); else if (c < t && s < t - .5 - H) t = t - LOGIC.maxDown;
    return clamp(t, 1, 5);
  }
  function nextSec(sec) { var i = SECS.indexOf(sec); if (S.inp.time < LOGIC.finalMinuteSec) return sec === 'B' ? 'C' : 'B'; return SECS[(i + 1) % 3]; }
  function phrasesNeeded() { return S.inp.time < LOGIC.finalMinuteSec ? 1 : S.nPhrases; }
  function mkBlock(kind, o) { var b = { kind: kind, sec: o.sec || S.sec, len: o.len || 8, cur: -1, to: o.to, from: o.from, flavor: o.flavor, tier: o.tier || S.tier, chordNow: 'Am', loopFrom: o.loopFrom }; return b; }

  // Decide what happens at the NEXT bar line. Pure (no mutation) so the UI can peek at it.
  function plan() {
    var c = blk, i = S.inp, P = { kind: 'cont', tier: S.tier, text: '' };
    if (!c) { P.kind = 'new'; if (i.menu) { P.blk = mkBlock('intro', { len: 8 }); P.text = 'start: intro'; } else { P.blk = mkBlock('section', { sec: S.sec, tier: S.tier }); P.tier = S.tier; P.text = 'start: section ' + S.sec; } return P; }
    var nxt = c.cur + 1, end = nxt >= c.len;
    if (pend.goal && c.kind !== 'goal' && c.kind !== 'intro') { P.kind = 'new'; P.blk = mkBlock('goal', { len: 28, loopFrom: 4 }); P.blk.against = !!pend.against; P.text = pend.against ? 'goal against: subdued wash' : 'goal cue (half-time celebration)'; return P; }
    if (i.menu && c.kind !== 'intro') { P.kind = 'new'; P.blk = mkBlock('intro', { len: 8 }); P.text = 'cut back to intro (menu)'; return P; }
    if (c.kind === 'intro') {
      if (!i.menu) { P.kind = 'new'; P.blk = mkBlock('bridge', { len: 2, from: 'I', to: S.sec, flavor: 'build', tier: 1 }); P.text = 'intro -> build -> section ' + S.sec; return P; }
      if (end) { P.kind = 'new'; P.blk = mkBlock('intro', { len: 8 }); P.text = 'intro loops'; } return P;
    }
    if (c.kind === 'goal') {
      var leave = i.faceoff ? nxt >= 4 : S.sawReplay ? (!i.replay && nxt >= 4) : nxt >= 8;
      if (nxt >= 28) leave = true;
      if (leave) { P.kind = 'new'; P.blk = mkBlock('bridge', { len: 2, from: 'G', to: S.sec, flavor: 'build', tier: 1 }); P.text = 'goal cue -> build -> section ' + S.sec; }
      else P.text = 'goal cue continues (' + (i.replay ? 'replay still running' : 'finishing phrase') + ')';
      return P;
    }
    if (c.kind === 'bridge') {
      if (end) { P.kind = 'new'; var t0 = c.flavor === 'build' ? clamp(Math.max(2, tierFromSmooth(S.tier)), 2, i.faceoff ? LOGIC.faceoffTierCap : 5) : tierFromSmooth(S.tier); P.tier = S.forceTier || t0;
        P.blk = mkBlock('section', { sec: c.to, tier: P.tier }); P.text = 'bridge ends -> section ' + c.to + ' tier ' + P.tier; } else P.text = 'bridge bar 2 -> section ' + c.to; return P;
    }
    // section
    var tn = S.forceTier || tierFromSmooth(S.tier); if (i.faceoff && !S.forceTier) tn = Math.min(tn, LOGIC.faceoffTierCap); P.tier = tn;
    if (pend.forceSec && pend.forceSec !== c.sec) { P.kind = 'new'; P.blk = mkBlock('bridge', { len: 2, from: c.sec, to: pend.forceSec, tier: S.tier }); P.text = 'bridge ' + c.sec + ' -> ' + pend.forceSec + ' (forced)'; return P; }
    if (end) {
      var ph = S.phrases + 1;
      if (S.forceSec === c.sec) { P.kind = 'new'; P.blk = mkBlock('section', { sec: c.sec, tier: tn }); P.text = 'phrase repeats (section locked to ' + c.sec + ')'; return P; }
      if (ph >= phrasesNeeded()) { var to = nextSec(c.sec); P.kind = 'new'; P.blk = mkBlock('bridge', { len: 2, from: c.sec, to: to, tier: S.tier }); P.text = 'bridge ' + c.sec + ' -> ' + to; P.tier = S.tier; }
      else { P.kind = 'new'; P.blk = mkBlock('section', { sec: c.sec, tier: tn }); P.text = 'phrase ' + (ph + 1) + ' of ' + phrasesNeeded() + ' in ' + c.sec; }
      return P;
    }
    P.text = tn !== S.tier ? 'tier ' + S.tier + ' -> ' + tn : 'no change (phrase ends in ' + (c.len - nxt) + ' bars)';
    return P;
  }
  function commit(P, t) {
    var prevKind = blk && blk.kind;
    if (P.kind === 'new') {
      var old = blk; blk = P.blk; pend.drop = false; if (blk.kind === 'intro') pend.goal = false;
      if (blk.kind === 'goal') { pend.goal = false; pend.against = false; S.sawReplay = S.inp.replay; }
      if (blk.kind === 'section') { if (old && old.kind === 'section' && old.sec === blk.sec) S.phrases++; else S.phrases = 0; S.sec = blk.sec; if (pend.forceSec === blk.sec) pend.forceSec = null; }
      if (blk.kind === 'bridge') { if (pend.forceSec === blk.to) pend.forceSec = null; }
      emit('block', info());
    }
    if (blk.kind === 'section' || (blk.kind === 'bridge' && P.kind === 'new')) { S.tier = P.tier || S.tier; }
    if (P.kind === 'cont' && blk.kind === 'section') { if (P.tier !== S.tier) S.lastTierChange = S.bars; S.tier = P.tier; }
    if (P.kind === 'new' && blk.kind === 'section') S.tier = P.tier;
    if (blk.kind === 'section') blk.tier = S.tier;
    blk.cur++; S.bars++; blk.idx = blk.loopFrom != null && blk.cur >= 8 ? blk.loopFrom + ((blk.cur - blk.loopFrom) % 4) : blk.cur;
    if (S.inp.replay) S.sawReplay = true;
    // goal block also tracks "replay seen" to know whether a skip happened
    if (pend.drop && blk.kind === 'section') { pend.drop = false; crash(t, .7); S.bumpDrop = 1.0; }
    out.duck.gain.setTargetAtTime(1, t, .12);
    applyLevels(t);
    emit('bar', info());
  }

  // ---------------------------------------------------------------- per-bar layer profile (crossfades)
  function profile() {
    var b = blk, T = clamp(b.tier || S.tier, 1, 5), p = {}, k;
    if (b.kind === 'section') { for (k in LV) p[k] = LV[k][T - 1]; }
    else if (b.kind === 'intro') p = { pad: 1, arp: .9, bass: .55, kick: .5, snare: 0, hat: .4, perc: .3, lead: 0 };
    else if (b.kind === 'goal') p = { pad: 1, arp: .9, bass: .8, kick: .85, snare: .95, hat: .65, perc: .55, lead: 1 };
    else { var f = b.flavor === 'build'; var bt = f ? 2 : clamp(b.tier, 1, 5); for (k in LV) p[k] = LV[k][bt - 1]; p.lead = 0; if (f) { p.kick = b.cur === 0 ? 0 : .8; p.snare = b.cur === 0 ? 0 : .9; p.hat = .7; p.perc = 0; p.bass = .7; p.arp = .7; } else { p.snare = .9; } }
    return p;
  }
  function applyLevels(t) {
    var p = profile(), T = clamp(blk.tier || S.tier, 1, 5);
    LAYERS.forEach(function (n) { L[n].fade.gain.setTargetAtTime((p[n] || 0) * (DRUMS[n] ? S.drum : 1), t, TC[n]); });
    L.pad.flt.frequency.setTargetAtTime(blk.kind === 'intro' ? 700 + blk.cur * 190 : blk.kind === 'goal' ? 5200 : PADLP[T - 1], t, .5);
    L.bass.flt.frequency.setTargetAtTime(blk.kind === 'section' ? 420 + T * 140 : 600, t, .3);
    L.arp.send.gain.setTargetAtTime(blk.kind === 'goal' ? .7 : blk.kind === 'intro' ? .75 : .4, t, .4);
    L.pad.send.gain.setTargetAtTime(blk.kind === 'goal' ? .6 : blk.kind === 'intro' ? .55 : .3, t, .4);
    L.lead.send.gain.setTargetAtTime(blk.kind === 'goal' ? .55 : .3, t, .4);
    L.snare.send.gain.setTargetAtTime(blk.kind === 'goal' ? .5 : .12, t, .2);
    // replay without a goal cue: add a washy tail to everything for the "watching" feel
    out.sfxSend.gain.setTargetAtTime(blk.kind === 'goal' ? .6 : .25, t, .3);
  }

  // ---------------------------------------------------------------- step generators
  function chordOf(b) {
    if (b.kind === 'section') return PROG[b.sec][b.idx % 8];
    if (b.kind === 'intro') return PROG.I[b.idx % 8];
    if (b.kind === 'goal') return b.against ? PROG.GA[b.idx % 8] : PROG.G[b.idx % 8];
    var br = BRIDGE[b.to]; return b.cur === 0 ? br[0] : br[1];
  }
  function padNotes(b, t, chord, bars) {
    var c = CH[chord], tri = b.kind === 'goal' || b.kind === 'intro', d = BAR * bars, base = b.kind === 'intro' ? .05 : b.kind === 'goal' ? .05 : .04;
    for (var i = 0; i < c[1].length; i++) {
      var f = mtof(c[1][i]);
      tone({ type: tri ? 'triangle' : 'sawtooth', f: f, t: t, dur: d + .15, vol: base, att: b.kind === 'intro' ? .9 : .3, rel: .6, det: -7, dest: L.pad.in, prio: 1 });
      if (!lite) tone({ type: b.kind === 'goal' ? 'sawtooth' : 'sine', f: f * (b.kind === 'goal' ? 1 : 2), t: t, dur: d + .15, vol: b.kind === 'goal' ? .03 : base * .7, att: b.kind === 'intro' ? 1.1 : .3, rel: .6, det: 7, dest: L.pad.in, prio: 1 });
    }
  }
  function tonesOf(chord, hi) { var tr = CH[chord][1]; return [tr[0] + hi, tr[1] + hi, tr[2] + hi, tr[0] + 12 + hi]; }
  function schedStep(t, s) {
    var b = blk, bi = b.idx, T = clamp(b.tier || S.tier, 1, 5), chord = chordOf(b), sec = b.sec, K = CH[chord], P = profile();
    b.chordNow = chord;
    if (b.kind === 'section') return stepSection(t, s, b, bi, T, chord, sec, K);
    if (b.kind === 'intro') return stepIntro(t, s, b, bi, chord, K);
    if (b.kind === 'goal') return stepGoal(t, s, b, bi, chord, K);
    return stepBridge(t, s, b, chord, K);
  }
  function pumpAt(t, depth) { out.pump.gain.setValueAtTime(depth, t); out.pump.gain.linearRampToValueAtTime(1, t + .2); }
  function stepIntro(t, s, b, bi, chord, K) {
    if (s === 0) { padNotes(b, t, chord, 1); tone({ type: 'sine', f: mtof(K[0] + 12), t: t, dur: BAR * .98, vol: .22, att: .5, rel: .5, dest: L.bass.in, prio: 2 }); }
    if (bi >= 4) { if (s % 8 === 0) { kick(t, .5); if (s === 0) pumpAt(t, .8); } if (s % 4 === 2) hat(t, .35); if (bi === 7 && s >= 12) { snare(t, .15 + (s - 12) * .06); } if (bi >= 6 && (s === 4 || s === 12)) rim(t, .5); }
    var pat = (bi % 2) ? [[4, 1], [8, 2], [14, 3]] : [[0, 0], [6, 2], [10, 1]];
    for (var i = 0; i < pat.length; i++) if (pat[i][0] === s) { var tn = tonesOf(chord, 12); tone({ type: 'sine', f: mtof(tn[pat[i][1]] + 12), t: t, dur: .7, vol: .07, att: .004, pluck: true, dest: L.arp.in, prio: 3 }); }
  }
  function stepGoal(t, s, b, bi, chord, K) {
    var ag = !!b.against, big = (b.cur === 0 || (b.cur >= 4 && (b.cur - 4) % 4 === 0)), g = L; var T = 3;
    if (s === 0) {
      if (bi % 2 === 0 || bi >= 6) padNotes(b, t, chord, (bi % 2 === 0 && bi < 6) ? 2 : 1);
      if (big && !ag) crash(t, b.cur === 0 ? .8 : .45);
      tone({ type: 'sine', f: mtof(K[0] + 12), t: t, dur: BAR * .9, vol: .3, att: .02, rel: .3, dest: L.bass.in, prio: 1 });
      tone({ type: 'sawtooth', f: mtof(K[0] + 12), t: t, dur: BAR * .9, vol: .06, att: .02, rel: .3, dest: L.bass.in, prio: 2 });
      // swell into the next big downbeat (last 2 bars of each 4)
      if (b.cur >= 3 && (b.cur % 4 === 3 || (b.cur >= 4 && (b.cur - 4) % 4 === 3))) FILLS.swell(t, 16, .55);
      // fireworks: more and fancier the higher the goal count (v0.9.166: cap in lite mode so booms never starve music voices on phones)
      if (!ag) { var fw = clamp(S.inp.goals, 1, 8), pops = lite ? Math.min(2, 1 + (fw >= 4 ? 1 : 0)) : Math.min(9, 1 + Math.floor(fw * 1.1)), per = lite ? 1 : (fw >= 6 ? 3 : fw >= 3 ? 2 : 1);
      if (b.cur >= 1 && (!lite || b.cur % 2 === 1)) for (var q = 0; q < pops; q++) firework(t + (1 + rnd() * 13.5) * STEP, fw, per); }
    }
    // half-time drums: kick on 1 (+ a pickup), big snare+clap on 3 (step 8)
    if (s === 0) kick(t, 1); if (s === 10 && bi >= 2) kick(t, .6); if (s === 14 && (bi === 3 || bi === 7)) kick(t, .5);
    if (s === 8) { snare(t, ag ? .6 : .9); if (!ag) snare(t, .6, true); }
    if (s % 2 === 0) hat(t, s % 4 === 2 ? .55 : .35, s === 14); if (s % 4 === 3 || s === 5) shaker(t, .5);
    if (s === 12 && (bi === 3 || bi === 7)) { FILLS.tom(t, 4, .8); }
    // sparkly bell arp (8ths), bright
    if (s % 2 === 0) { var idx = [0, 1, 2, 3, 2, 1, 2, 3][s / 2], tn = tonesOf(chord, 12); tone({ type: 'sine', f: mtof(tn[idx] + 12), t: t, dur: .5, vol: .05, att: .003, pluck: true, dest: L.arp.in, prio: 3 });
      if (s % 4 === 0) tone({ type: 'triangle', f: mtof(tn[idx] + 24), t: t, dur: .3, vol: .03, pluck: true, dest: L.arp.in, prio: 3 }); }
    // fanfare motif
    var m = ag ? [] : GOALM[bi % 8]; for (var i = 0; i < m.length; i++) if (m[i][0] === s) { var n = m[i], f = mtof(n[1]), d = n[2] * STEP * .96;
      tone({ type: 'sawtooth', f: f, t: t, dur: d, vol: .075, att: .008, rel: .12, det: -6, dest: L.lead.in, prio: 1, vib: n[2] >= 8 });
      tone({ type: 'square', f: f * 2, t: t, dur: d, vol: .03, att: .008, rel: .12, det: 6, dest: L.lead.in, prio: 2 }); }
  }
  function firework(t, fw, per) {
    var f0 = 700 + rnd() * 700, pan = (!lite && ctx.createStereoPanner) ? ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = rnd() * 1.6 - .8; pan.connect(out.sfx); var ms = Math.max(800, Math.round((t - now() + 2.2) * 1000)); setTimeout(function () { try { pan.disconnect(); } catch (e) {} }, ms); }
    var dst = pan || out.sfx, bp = lite ? 3 : 2;
    tone({ type: 'sine', f: f0, f2: f0 * 3.2, glide: .22, t: t, dur: .22, vol: .05, att: .02, rel: .02, dest: dst, prio: 4 });
    var tp = t + .24;
    nz({ t: tp, dur: .22, vol: .26, dest: dst, type: 'highpass', f: 1600, prio: bp });
    tone({ type: 'sine', f: 120, f2: 55, glide: .14, t: tp, dur: .16, vol: .25, pluck: true, dest: dst, prio: bp });
    for (var k = 0; k < per; k++) for (var j = 0; j < (lite ? 2 : 3 + fw); j++) nz({ t: tp + .12 + k * .16 + rnd() * .35, dur: .02, vol: .05 + rnd() * .05, dest: dst, type: 'highpass', f: 5000 + rnd() * 3000, prio: 4 });
    if (!lite && fw >= 4) tone({ type: 'sine', f: f0 * 4, f2: f0 * 2.2, glide: .6, t: tp + .05, dur: .7, vol: .02, pluck: true, dest: dst, prio: 4 });   // glitter shimmer
  }
  function kickSet(sec, T, s) {   // returns velocity or 0
    if (s % 4 === 0) return 1;
    if (sec === 'A') return T >= 5 && s === 14 ? .6 : 0;
    if (sec === 'B') return (T >= 3 && s === 10) ? .5 : (T >= 4 && s === 6) ? .6 : (T >= 5 && s === 15) ? .6 : 0;
    return (T >= 3 && s === 14) ? .6 : (T >= 4 && s === 7) ? .6 : (T >= 5 && s === 15) ? .6 : 0;
  }
  function hatPat(sec, T, s, t) {   // schedules hats incl. swing for B
    var sw = (sec === 'B' && T >= 2 && T <= 4 && s % 2) ? STEP * .16 : 0, tt = t + sw;
    if (lite && T >= 3 && s % 2) return;
    if (T === 1) { if (s % 4 === 2) hat(tt, .6); else if (s % 4 === 0) hat(tt, .22); return; }
    if (T === 2) { if (s % 2 === 0) hat(tt, s % 4 === 2 ? .8 : .4, s === 14); return; }
    if (T === 3) { hat(tt, s % 4 === 2 ? .9 : s % 2 === 0 ? .55 : .3); return; }
    hat(tt, s % 4 === 2 ? 1 : s % 2 === 0 ? .6 : .35, T === 5 ? s % 4 === 2 : s === 14);
  }
  // ---------------------------------------------------------------- recorded stems (drop-in replacement for synth layers; see MUSIC_STRUCTURE.md)
  var STEMS = {}, NOOP = function () {};
  function mu(layer, sec) { return !!(STEMS[layer + '|' + sec] || (DRUMS[layer] && STEMS['drums|' + sec])); }
  var STEMAPI = {
    // register(layer, section, urlOrAudioBuffer): layer = pad|arp|bass|kick|snare|hat|perc|lead|drums (drums replaces kick+snare+hat+perc). One file = one full 8-bar phrase at 128 BPM.
    register: function (layer, sec, src) { var key = layer + '|' + sec; if (src && src.getChannelData) { STEMS[key] = src; return Promise.resolve(src); }
      return fetch(src).then(function (r) { return r.arrayBuffer(); }).then(function (ab) { return new Promise(function (ok2, bad) { ctx.decodeAudioData(ab, ok2, bad); }); }).then(function (buf) { STEMS[key] = buf; return buf; }); },
    clear: function (layer, sec) { if (layer) delete STEMS[layer + '|' + sec]; else STEMS = {}; },
    list: function () { return Object.keys(STEMS); }
  };
  function startStems(t, b) {
    for (var key in STEMS) { var q = key.split('|'); if (q[1] !== b.sec) continue; var tgt = q[0] === 'drums' ? 'kick' : q[0]; if (!L[tgt]) continue;
      var bs = ctx.createBufferSource(); bs.buffer = STEMS[key]; bs.connect(L[tgt].in); bs.start(t); bs.stop(t + b.len * BAR + .05); stat.nodes++; }
  }
  var K0 = { kick: kick, snare: snare, hat: hat, rim: rim, shaker: shaker, tom: tom };
  function stepSection(t, s, b, bi, T, chord, sec, K) {
    var kick = mu('kick', sec) ? NOOP : K0.kick, snare = mu('snare', sec) ? NOOP : K0.snare, hat = mu('hat', sec) ? NOOP : K0.hat, rim = mu('perc', sec) ? NOOP : K0.rim, shaker = rim, tom = mu('perc', sec) ? NOOP : K0.tom;
    if (s === 0 && b.cur === 0) startStems(t, b);
    // pad + chord stabs
    if (s === 0) { if (!mu('pad', sec)) padNotes(b, t, chord, 1); if (T >= 2 && (b.cur === 0)) crash(t, T >= 4 ? .75 : .45); if (T === 5 && b.cur === 0) crash(t, .2); }
    var kv = kickSet(sec, T, s); if (kv) { kick(t, kv); if (s % 4 === 0) pumpAt(t, T >= 4 ? .5 : .7); }
    if (s === 4 || s === 12) { snare(t, T === 1 ? .7 : 1); if (T >= 4) snare(t + .004, .5, true); }
    if (T <= 2 && s === 7 && sec !== 'A') snare(t, .14);   // ghost note keeps T1/T2 grooving
    if (T >= 3 && s === 15 && sec !== 'A') snare(t, .22);
    if (T >= 5 && s === 10) snare(t, .3);
    if (!mu('hat', sec)) hatPat(sec, T, s, t);
    if (T >= 3) { if (sec === 'A' && (s === 3 || s === 11)) rim(t, .9); if (sec === 'B' && (s % 2 === 1)) shaker(t, s % 4 === 3 ? .8 : .5); if (sec === 'C' && (s === 6 || s === 14 || (T >= 4 && s === 10))) tom(t, s === 14 ? 140 : 105, .35, L.perc.in); }
    // bass
    var bp = mu('bass', sec) ? [] : bassPat(sec, T); for (var i = 0; i < bp.length; i++) if (bp[i][0] === s) { var m = K[0] + bp[i][2], d = bp[i][1] * STEP * .95;
      tone({ type: 'sine', f: mtof(m), t: t, dur: d, vol: .36, att: .006, rel: .04, dest: L.bass.in, prio: 1 });
      tone({ type: 'sawtooth', f: mtof(m), t: t, dur: d, vol: T >= 3 ? .13 : .1, att: .006, rel: .04, dest: L.bass.in, prio: 1 }); }
    if (T === 5 && s === 0 && !mu('bass', sec)) tone({ type: 'sine', f: mtof(K[0] - 12 < 28 ? K[0] : K[0] - 12), t: t, dur: BAR * .95, vol: .3, att: .02, rel: .1, dest: L.bass.in, prio: 2 });
    // arp
    var set = T <= 1 ? 0 : T <= 3 ? 1 : 2, ai = ARP[sec][set][s];
    if (ai >= 0 && !mu('arp', sec)) { var tn = tonesOf(chord, 12); tone({ type: sec === 'B' ? 'sawtooth' : 'square', f: mtof(tn[ai] + (T === 5 && s % 4 === 0 ? 12 : 0)), t: t, dur: sec === 'C' ? .1 : .2, vol: sec === 'A' ? .05 : .045, att: .003, pluck: true, dest: L.arp.in, prio: 3 }); }
    // lead
    if (T >= 3 && !mu('lead', sec)) { var notes = LEAD[sec][bi % 8], full = T >= 4;
      for (i = 0; i < notes.length; i++) { var n = notes[i]; if (n[0] !== s) continue;
        if (!full && (bi % 2 === 1 || i > 2)) continue;   // tier 3: sparse call-and-rest
        var f = mtof(n[1]), d = n[2] * STEP * .95, ty = sec === 'A' ? 'square' : 'sawtooth', v = sec === 'A' ? .075 : .06;
        tone({ type: ty, f: f, t: t, dur: d, vol: v, att: .01, rel: .1, det: sec === 'A' ? 0 : -8, dest: L.lead.in, prio: 1, vib: n[2] >= 6 });
        if (sec !== 'A') tone({ type: ty, f: f, t: t, dur: d, vol: v, att: .01, rel: .1, det: 8, dest: L.lead.in, prio: 2 });
        if (sec === 'C') tone({ type: 'triangle', f: f / 2, t: t, dur: d, vol: .08, att: .01, rel: .1, dest: L.lead.in, prio: 2 });
        if (T === 5) { tone({ type: 'sawtooth', f: f * 2, t: t, dur: d, vol: .03, att: .01, rel: .1, det: 5, dest: L.lead.in, prio: 4 }); tone({ type: 'square', f: f * 1.5, t: t, dur: d, vol: .025, att: .01, rel: .1, dest: L.lead.in, prio: 4 }); } } }
    // automatic fills (density dial S.fillDens: 0 = none, 1 = normal, 2 = lots). Every tier gets some; higher tiers get bigger ones.
    var dn = S.fillDens, last = b.cur === b.len - 1;
    if (dn > 0) {
      if (last) {
        if (s === 12) { if (T === 1) { FILLS.snare(t, 4, .4); hat(t, .5); } else if (T === 2) FILLS.flam(t, 4, .6); }
        if (s === 8) { if (T === 3) FILLS.snare(t, 8, .75); if (T === 4) FILLS.tomsnare(t, 8, .9); if (T === 5) { FILLS.snare(t, 8, 1); } }
        if (s === 4 && T === 5) FILLS.hatroll(t, 4, .8);
        if (s === 0 && T >= 4 && dn >= 1.4) FILLS.kickrun(t + 4 * STEP * 0, 4, .7);
        if (s === 14 && T >= 2) { hat(t, .8, true); hat(t + STEP / 2, .5); }
      }
      if (b.cur === 3 && s === 12) { if (T >= 2) FILLS.hatroll(t, 4, .5); if (T >= 4) FILLS.tom(t, 4, .5); }
      if (b.cur === 3 && s === 14 && T >= 4) { hat(t, .9, true); hat(t + STEP / 2, .6); }
      if (!last && b.cur % 2 === 1 && s === 14 && rnd() < .5 * dn && T >= 2) { if (T === 2) FILLS.flam(t, 2, .4); else snare(t, .5), snare(t + STEP / 2, .6); }
      if (!last && b.cur % 4 === 1 && s === 12 && T >= 3 && rnd() < .5 * dn) FILLS.hatroll(t, 4, .55);
    }
  }
  function stepBridge(t, s, b, chord, K) {
    var build = b.flavor === 'build', second = b.cur === 1, fromI = b.from === 'I';
    if (s === 0) { padNotes(b, t, chord, 1); if (second) FILLS.riser(t, 16, 1); }
    if (!second) {   // bar 1: pad + bass hold, groove thins out (a build starts almost bare)
      if (s % 8 === 0 && !fromI && !(build && s === 0)) kick(t, .8);
      if (build && !fromI && s === 4) kick(t, .6);
      if (s % 2 === 0 && (!build || s >= 8)) hat(t, s % 4 === 2 ? .6 : .35);
      if (s === 0 || s === 8) tone({ type: 'sine', f: mtof(K[0]), t: t, dur: STEP * 7, vol: .36, att: .01, rel: .05, dest: L.bass.in, prio: 1 });
      if (s % 2 === 0 && s >= 8) { var tn = tonesOf(chord, 12); tone({ type: 'square', f: mtof(tn[(s / 2) % 3]), t: t, dur: .12, vol: .04, pluck: true, dest: L.arp.in, prio: 3 }); }
      if (build && s === 8) tom(t, 120, .5);
    } else {         // bar 2: kicks fall away, snare roll builds, last 16th breathes
      if (s < 12 && s % 4 === 0) kick(t, s === 0 ? .9 : .5);
      if (s === 0) tone({ type: 'sine', f: mtof(K[0]), t: t, dur: STEP * 11, vol: .36, att: .01, rel: .05, dest: L.bass.in, prio: 1 });
      if (s >= 4) { snare(t, .2 + .6 * (s - 4) / 12); if (s >= 12) snare(t + STEP / 2, .35 + .5 * (s - 12) / 4); }
      if (s % 2 === 0 && s < 12) hat(t, .4);
      if (s === 14) out.duck.gain.setTargetAtTime(.45, t, .02);
    }
  }

  // ---------------------------------------------------------------- scheduler
  function tick(tnow) {
    if (!running) return;
    var t0 = (typeof performance !== 'undefined') ? performance.now() : 0, nowT = tnow == null ? now() : tnow;
    if (manual) clockNow = nowT;
    var dt = clamp(nowT - S.lastT, 0, .5); S.lastT = nowT;
    if (dt > 0) updateSmooth(dt);
    // auto-expiring faceoff countdown
    if (S.faceoffUntil && nowT > S.faceoffUntil) { S.faceoffUntil = 0; if (S.inp.faceoff) { S.inp.faceoff = false; pend.drop = true; } }
    var LOOK = manual ? .25 : (lite ? .28 : .2);
    while (nextT < nowT + LOOK) {
      var t = nextT;
      if (stepInBar === 0) { var P = plan(); commit(P, t); }
      // beat-quantised fills
      if (stepInBar % 4 === 0 && fillsQ.length) { var f; while ((f = fillsQ.shift())) startFill(f, t); }
      schedStep(t, stepInBar);
      stepInBar = (stepInBar + 1) % 16; nextT += STEP; stepNo++;
    }
    if (typeof performance !== 'undefined') { var ms = performance.now() - t0; stat.schedMs += ms; stat.schedN++; if (ms > stat.schedMax) stat.schedMax = ms; }
  }
  function emit(ev, d) { var a = listeners[ev]; if (a) for (var i = 0; i < a.length; i++) try { a[i](d); } catch (e) {} }

  // ---------------------------------------------------------------- public API
  function info() {
    var b = blk, nt = now();
    var barEnd = nextT + (stepInBar === 0 ? 0 : (16 - stepInBar) * STEP);   // time of the next bar line
    var pl = (running && b) ? plan() : null;
    return { running: running, section: b ? (b.kind === 'section' ? b.sec : b.kind === 'bridge' ? 'bridge ' + (b.from || '') + '>' + b.to : b.kind === 'goal' ? 'GOAL' : 'intro') : '-', kind: b ? b.kind : '-',
      sec: S.sec, tier: b && (b.kind === 'section' || b.kind === 'bridge') ? clamp(b.tier || S.tier, 1, 5) : 0, bar: b ? b.cur : 0, idx: b ? b.idx : 0, barLen: b ? b.len : 0, bars: S.bars, step: stepInBar,
      chord: b ? b.chordNow : '-', target: S.tgt, smooth: S.sm, parts: S.parts, phrases: S.phrases, phrasesNeeded: phrasesNeeded(),
      next: pl ? pl.text : '-', nextIn: Math.max(0, barEnd - nt), forceSec: S.forceSec, forceTier: S.forceTier, pendingForceSec: pend.forceSec, goalPending: pend.goal, state: JSON.parse(JSON.stringify(S.inp)), bias: S.bias, drum: S.drum, fillDens: S.fillDens, lite: lite };
  }
  var API = {
    BPM: BPM, FILLS: FILLNAMES, SECTIONS: SECS,
    start: function (o) {
      o = o || {}; if (running) return API;
      var keep = S ? JSON.parse(JSON.stringify(S.inp)) : null; resetState(); if (keep && !o.freshState) { for (var k in keep) S.inp[k] = keep[k]; }
      manual = !!o.manual; build(o);
      if (!manual && ctx.state === 'suspended' && ctx.resume) { try { var pr = ctx.resume(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
      running = true; stepNo = 0; stepInBar = 0; nextT = now() + .12; S.lastT = now();
      L.pad && 0; out.master.gain.setValueAtTime(0, now()); out.master.gain.linearRampToValueAtTime(o.volume == null ? .5 : o.volume, now() + .25); S.vol = o.volume == null ? .5 : o.volume;
      if (!manual) tmr = setInterval(function () { tick(); }, 25);
      return API;
    },
    stop: function () {
      if (!running) return API; running = false; if (tmr) clearInterval(tmr);
      var t = now(); out.master.gain.cancelScheduledValues(t); out.master.gain.setTargetAtTime(0, t, .08);
      var c = ctx; if (!manual) setTimeout(function () { try { c.close(); } catch (e) {} }, 700); blk = null; return API;
    },
    setState: function (st) {
      var i = S.inp, nt = now();
      for (var k in st) {
        var v = st[k];
        if (k === 'bigHit') { if (v && !i.bigHit) API.event('hit'); i.bigHit = !!v; }
        else if (k === 'goal') { if (v && !i.goal) API.event('goal'); i.goal = !!v; }
        else if (k === 'breakaway') { if (v && !i.breakaway) API.event('breakaway'); i.breakaway = !!v; }
        else if (k === 'faceoff') { if (v && !i.faceoff) API.event('faceoff'); if (!v && i.faceoff) { pend.drop = true; S.faceoffUntil = 0; } i.faceoff = !!v; }
        else if (k === 'replay') { i.replay = !!v; if (v) S.sawReplay = true; }
        else if (k === 'menu') { i.menu = !!v; }
        else if (k === 'shot') i.shot = clamp(+v || 0, 0, 1);
        else if (k === 'time') i.time = Math.max(0, +v);
        else if (k === 'diff') i.diff = Math.round(+v) || 0;
        else if (k === 'goals') i.goals = Math.max(0, Math.round(+v) || 0);
        else if (k === 'zone') i.zone = v === 'att' || v === 'def' ? v : 'neu';
        else if (k === 'phrases') S.nPhrases = clamp(Math.round(+v) || 2, 1, 4);
        else if (k === 'bias') S.bias = clamp(+v || 0, -2, 2);
        else if (k === 'fillDensity') S.fillDens = clamp(+v, 0, 2);
        else if (k === 'drums') { S.drum = clamp(+v, 0, 1.5); if (running && blk) applyLevels(now()); }
      }
      return API;
    },
    event: function (name, arg) {
      if (!running) return API;
      if (name === 'goal') { if (blk && blk.kind === 'intro') return API; pend.goal = true; pend.against = !!(arg && arg.against); if (!pend.against) S.inp.goals++; S.sawReplay = false; queueFill('none', { crash: pend.against ? .3 : 1, duck: true }, true); S.inp.faceoff = false; S.faceoffUntil = 0; }
      else if (name === 'hit') { S.bumpHit = 1; queueFill('tom', { beats: 1, vol: .8 }); }
      else if (name === 'breakaway') { S.bumpBrk = 1; queueFill('riser', { beats: 4, vol: 1 }, true); }
      else if (name === 'shot') { S.bumpShot = Math.min(1, S.bumpShot + .45); if (S.tier >= 3 && now() - S.lastShotFill > BEAT * 4) { S.lastShotFill = now(); queueFill('snare', { beats: 1, vol: .45 }); } }
      else if (name === 'faceoff') { S.inp.faceoff = true; S.faceoffUntil = now() + 3.5; queueFill('riser', { beats: 4, vol: .9 }, true); }
      return API;
    },
    fill: function (name, o) { if (running && FILLS[name]) queueFill(name, o, true); return API; },
    forceSection: function (s, lock) { S.forceSec = s && lock !== false ? s : null; pend.forceSec = s || null; return API; },
    forceTier: function (t) { S.forceTier = t ? clamp(Math.round(t), 1, 5) : null; return API; },
    setVolume: function (v) { S.vol = clamp(v, 0, 1); if (running) out.master.gain.setTargetAtTime(S.vol, now(), .03); return API; },
    setDrumLevel: function (v) { return API.setState({ drums: v }); }, setBias: function (v) { return API.setState({ bias: v }); }, setFillDensity: function (v) { return API.setState({ fillDensity: v }); },
    DATA: DATA, LOGIC: LOGIC, stems: STEMAPI,
    info: info,
    stats: function () { var t = now(), w = stat.win; w.push([t, stat.nodes]); while (w.length > 1 && t - w[0][0] > 5) w.shift(); var nps = w.length > 1 ? (w[w.length - 1][1] - w[0][1]) / Math.max(.001, w[w.length - 1][0] - w[0][0]) : 0;
      prune(t); return { voices: live.length, nodesPerSec: Math.round(nps), schedAvgMs: stat.schedN ? stat.schedMs / stat.schedN : 0, schedMaxMs: stat.schedMax, dropped: stat.dropped, lite: lite }; },
    resetStats: function () { stat.schedMs = 0; stat.schedN = 0; stat.schedMax = 0; stat.dropped = 0; },
    on: function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); return API; },
    _tick: tick, _ctx: function () { return ctx; }
  };
  root.MusicEngine = API;
})(typeof window !== 'undefined' ? window : this);
