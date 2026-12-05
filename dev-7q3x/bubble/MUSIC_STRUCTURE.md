# Bubble Hockey music structure (v02 engine) 

Everything the music does is data plus one scheduler. The synth parts are stand-ins: any layer can be replaced by a recorded stem
(Justin + Michael's band takes) without touching the logic. Live data: `MusicEngine.DATA` and `MusicEngine.LOGIC` (read/modify at runtime).
Files: `music_engine_v02.js` (engine), `music_game_v01.js` (game glue, `window.BHMUSIC`), `music_lab_v02.html` (test bench).

## Time grid
128 BPM, 4/4. 1 bar = 16 steps (16th notes) = 1.875 s. A phrase = 8 bars = 15 s. Structural changes land on a **bar line**; fills on a **beat**.
Every recorded stem must be exactly **8 bars (15.0 s) at 128 BPM**, loop-clean, one file per layer per section.

## Blocks (what can be playing)
| block  | bars | what it is |
|---|---|---|
| intro  | 8, loops | soft pads + bells + sub; a very soft pulse from bar 5. Menu / attract / period break / lost game. |
| section A / B / C | 8 | the play music, 5 intensity tiers. Rotates A>B>C every N phrases (default 2). |
| bridge | 2 | between sections, and intro/goal -> section ("build"). Pre-chord, then the dominant of the target; snare roll + riser; last 16th breathes. |
| goal   | 8, holds (loops bars 5-8) up to 28 | bright C major, half-time, fanfare motif, fireworks. Held while the replay runs. `against` variant = subdued minor wash. |

Chords (A minor family, same mood as the original game score): A = Am F C G Am F Dm E, B = F G Am C F G E E, C = Dm Am F C Dm Am E E, goal = C C G G F F C G(sus).
Bridge chords into A = F,E; into B = Dm,C; into C = G,A(major).

## Layers (8 buses, each with its own level per tier and crossfade time)
`pad, arp, bass, kick, snare, hat, perc, lead` (plus an always-open `sfx` bus for fills, crashes and fireworks).
Drum layers (`kick snare hat perc`) share the **Drum level** dial.

Tier levels (`DATA.tierLevels`, 0..1):
| layer | T1 | T2 | T3 | T4 | T5 peak |
|---|---|---|---|---|---|
| pad | .85 | .8 | .7 | .65 | .6 |
| arp | .6 | .7 | .8 | .75 | .7 |
| bass | .7 | .85 | .95 | 1 | 1 |
| kick | .8 | .9 | 1 | 1 | 1 |
| snare | .5 | .75 | .9 | 1 | 1 |
| hat | .55 | .7 | .8 | .9 | .9 |
| perc | 0 | .4 | .7 | .8 | .9 |
| lead | 0 | 0 | .7 | 1 | 1 |
Crossfade time constants (`DATA.crossfadeTC`): kick/snare .04 s, hat .06, bass .12, arp .25, lead .3, pad .5.
So a drum groove is present in every tier (soft in tier 1); intensity only changes level + pattern density.

## Fills (10, fire on the next beat; `MusicEngine.fill(name)`)
snare roll, tom run, cymbal swell, bass slide, riser, stutter/glitch, snare flams, hat roll, kick run, tom+snare. Default lengths in `DATA.fills` (in 16th steps).
Auto fills: end of every phrase (bigger with tier), mid-phrase hat rolls, random flams on odd bars, scaled by the **Fill density** dial.
Event fills: goal = crash + duck on the next beat, hit = tom run, breakaway = riser, faceoff = riser, shot (tier 3+) = snare flick.

## Logic tree (`MusicEngine.LOGIC`, plain numbers you can tune)
Inputs (`setState`): `zone def|neu|att`, `shot 0..1`, `diff` (me - them), `time` (s left), `bigHit`, `breakaway`, `goal`, `replay`, `faceoff`, `menu`, `goals`, plus dials `bias`, `drums`, `fillDensity`.
1. Block choice (checked each bar line): menu -> intro. goal -> goal cue (held while replay; then 2-bar build). else section.
2. Target = 1 + zone(0/.45/1) + 1.5*shot + score (close +.4, down 2+ +.3, up 3+ -.5) + time (ramps to +.9 over the last 90 s, +.5 clutch) + breakaway (+1.2) + hit pulse (+.8, fades 3 s) + faceoff-drop pulse (+1, fades 6 s) + **bias**. Replay caps it at 1.6; faceoff caps the tier at 2.
3. Smoothing: rises with a 1.2 s time constant, falls with 5 s. Tier changes only on bar lines, past the halfway point by 0.2; up by at most 2, down by 1.
4. Sections rotate after N phrases through a bridge; last minute alternates B and C, one phrase each.

## Dropping in recorded stems
```js
await MusicEngine.stems.register('drums', 'A', 'stems/A_drums.mp3');   // replaces kick+snare+hat+perc synths in section A
await MusicEngine.stems.register('bass',  'A', 'stems/A_bass.mp3');
await MusicEngine.stems.register('lead',  'B', audioBufferYouDecodedYourself);
MusicEngine.stems.list();  MusicEngine.stems.clear('bass','A');  MusicEngine.stems.clear();   // clear one / all
```
Layer names: `pad arp bass kick snare hat perc lead` or `drums` (all four drum layers). Sections: `A B C`.
At the start of each 8-bar phrase of that section the file is started on the bar line and routed through that layer's bus, so **tier levels, crossfades and
the drum dial still apply** (record a "full" take; the tier fade does the build-up, or record separate per-tier files and register them under different layers).
The matching synth layer goes silent for that section. Intro, goal cue and bridges stay synth until stems exist (next step: same hook per cue).
Suggested stem set per section: drums, bass, rhythm guitar (arp/pad slot), lead/vocal hook (lead) -> 4 files x 3 sections = 12 phrase loops, 128 BPM, same chords as above (or change `DATA.progressions`).
Use `MusicEngine.DATA.chords/progressions/lead/arp/bass` as the reference score; fills and crashes can be replaced by editing the `FILLS` functions to play buffers.

## Game wiring (`music_game_v01.js`)
menu/attract/period break/lost = intro; human game on = build -> section; puck-drop pause / countdown = faceoff; puck zone, closeness to my net, speed toward it = zone + shot pressure;
score diff + clock; `ev` shot/save/glove = shot, bigcheck/knockdown = hit; fast rush into the attack half = breakaway; score change = goal cue (celebrate for me, subdued against), held through replay, then build -> faceoff; game won = celebration held.
Dials (note-button gear panel, also in the practice room): music on/off, mute (M), volume, intensity bias, drum level, fill density, Lite. `?music=0` = off. Settings persist (`localStorage bh_music3`).
Lite: no convolver reverb, single-oscillator pads, no doubling/extra voices, 24-voice cap, thinner 16th hats (about half the CPU). On by default for phones.
