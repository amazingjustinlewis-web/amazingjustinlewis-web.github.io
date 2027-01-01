/*
 * getup_v01.js - "state between states" get-up hook.
 *
 * After a ragdoll settles, the lab asks: is he on his back, front or side? Then it plays the get-up for that case.
 * Each case has a named SLOT. A slot is null until Justin's scramble-up clip exists; while it is null the
 * placeholder (a smooth procedural blend from the ragdoll pose back to the standing stance) is used.
 *
 * To plug in a real clip later:
 *   GETUP_SLOTS.back.slow = { url: 'anim/.../HP_getup_back_slow_v01.glb' };
 * and teach playClip() to run it on the mixer, then hand back to the stance. The rest of the flow stays the same.
 */
(function (root) {
  'use strict';

  var GETUP_SLOTS = {
    back:      { slow: null, fast: null },   // lying face up   -> scramble up from the back
    front:     { slow: null, fast: null },   // lying face down -> scramble up from the front
    sideLeft:  { slow: null, fast: null },   // lying on his left side
    sideRight: { slow: null, fast: null }    // lying on his right side
  };

  function GetUp(model) {
    this.model = model;
    this.bones = [];
    var self = this;
    model.traverse(function (o) { if (o.isBone) self.bones.push(o); });
    this.active = false;
    this.t = 0;
  }

  // Remember the standing pose (local transforms of every bone) so we can blend back to it.
  GetUp.prototype.captureStance = function () {
    this.stance = this.bones.map(function (b) { return { b: b, p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() }; });
  };

  // Pick the clip for a case, or null for the placeholder.
  GetUp.prototype.clipFor = function (state, speed) {
    var slot = GETUP_SLOTS[state] || GETUP_SLOTS.back;
    return slot[speed || 'slow'] || null;
  };

  // Start getting up from the current (ragdoll) pose.
  GetUp.prototype.start = function (state, duration) {
    var clip = this.clipFor(state, 'slow');
    this.state = state;
    this.duration = duration || 1.0;
    this.t = 0;
    this.active = true;
    this.usedClip = !!clip;
    if (clip) { this.playClip(clip); return; }
    // placeholder: snapshot the ragdoll pose, blend to the stance
    this.from = this.bones.map(function (b) { return { p: b.position.clone(), q: b.quaternion.clone() }; });
  };

  GetUp.prototype.playClip = function (clip) {
    // Future: play the scramble-up clip here (it should switch off the skating leg stack while it runs).
    // Until clips exist this is never called.
  };

  // Advance the blend. Returns true while running.
  GetUp.prototype.update = function (dt) {
    if (!this.active) return false;
    this.t += dt;
    var u = Math.min(1, this.t / this.duration);
    var e = u * u * (3 - 2 * u);                 // smoothstep: slow start and slow finish
    var stance = this.stance, from = this.from;
    this.bones.forEach(function (b, i) {
      b.position.lerpVectors(from[i].p, stance[i].p, e);
      b.quaternion.copy(from[i].q).slerp(stance[i].q, e);
    });
    if (u >= 1) { this.active = false; return false; }
    return true;
  };

  root.BHGetUp = { GetUp: GetUp, SLOTS: GETUP_SLOTS };
})(window);
