/*
 * getup_v02.js - "state between states" get-up hook.
 *
 * After a ragdoll settles, the lab asks: is he on his back, front or side? Then it plays the get-up for that case.
 * Each case has a named SLOT. A slot is null until Justin's scramble-up clip exists; while it is null the
 * placeholder (a smooth procedural blend from the ragdoll pose back to the standing stance) is used.
 *
 * v02: the placeholder rises IN PLACE. The lab passes a placement (where his hips settled, and a sensible
 * facing); the stance target is the stance pose moved there, and the blend runs in world space. At the end
 * the lab puts that placement on the skater's wrapper so the stance clip keeps him there.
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

  GetUp.prototype.clipFor = function (state, speed) {
    var slot = GETUP_SLOTS[state] || GETUP_SLOTS.back;
    return slot[speed || 'slow'] || null;
  };

  function worldOf(b, T) { return { p: b.getWorldPosition(new T.Vector3()), q: b.getWorldQuaternion(new T.Quaternion()) }; }

  // Start getting up from the current (ragdoll) pose.
  // placement: { pos: Vector3 (wrapper position), yaw: number } or null for the old centre-of-room behaviour.
  GetUp.prototype.start = function (state, duration, placement) {
    var T = root.THREE, self = this;
    var clip = this.clipFor(state, 'slow');
    this.state = state;
    this.duration = duration || 1.0;
    this.t = 0;
    this.active = true;
    this.usedClip = !!clip;
    this.placement = placement || null;
    if (clip) { this.playClip(clip); return; }
    this.model.updateMatrixWorld(true);
    this.from = this.bones.map(function (b) { return worldOf(b, T); });
    // target: stance locals, with the wrapper moved to the placement
    var wrap = this.model.parent;
    var savedWrap = wrap ? { p: wrap.position.clone(), q: wrap.quaternion.clone() } : null;
    var savedBones = this.bones.map(function (b) { return { p: b.position.clone(), q: b.quaternion.clone() }; });
    if (wrap && placement) { wrap.position.copy(placement.pos); wrap.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), placement.yaw); }
    this.stance.forEach(function (s) { s.b.position.copy(s.p); s.b.quaternion.copy(s.q); });
    this.model.updateMatrixWorld(true);
    this.to = this.bones.map(function (b) { return worldOf(b, T); });
    this.bones.forEach(function (b, i) { b.position.copy(savedBones[i].p); b.quaternion.copy(savedBones[i].q); });
    if (wrap && savedWrap) { wrap.position.copy(savedWrap.p); wrap.quaternion.copy(savedWrap.q); }
    this.model.updateMatrixWorld(true);
  };

  GetUp.prototype.playClip = function (clip) {
    // Future: play the scramble-up clip here (it should switch off the skating leg stack while it runs).
    // Until clips exist this is never called.
  };

  // Advance the blend (world space, parents before children). Returns true while running.
  GetUp.prototype.update = function (dt) {
    if (!this.active) return false;
    var T = root.THREE;
    this.t += dt;
    var u = Math.min(1, this.t / this.duration);
    var e = u * u * (3 - 2 * u);
    var from = this.from, to = this.to;
    this.bones.forEach(function (b, i) {
      var wp = from[i].p.clone().lerp(to[i].p, e);
      var wq = from[i].q.clone().slerp(to[i].q, e);
      var pq = b.parent.getWorldQuaternion(new T.Quaternion()), pp = b.parent.getWorldPosition(new T.Vector3());
      b.quaternion.copy(pq.invert()).multiply(wq);
      b.position.copy(wp.sub(pp).applyQuaternion(pq));
      b.updateMatrixWorld(true);
    });
    if (u >= 1) { this.active = false; return false; }
    return true;
  };

  root.BHGetUp = { GetUp: GetUp, SLOTS: GETUP_SLOTS };
})(window);
