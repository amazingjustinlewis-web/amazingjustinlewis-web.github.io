/* v0.9.193 pad grab: thumb radius 18% more forgiving than v0.9.189
   (medium .09 -> .1062 rink widths). ?grab193=0 disables. */
(function () {
  if (/[?&]grab193=0(?:&|#|$)/.test(location.search)) return;
  var K = 1.18;
  if (window.BubbleThumb && !BubbleThumb._r193) {
    var r0 = BubbleThumb.r;
    BubbleThumb.r = function () { return r0.call(BubbleThumb) * K; };
    BubbleThumb._r193 = K;
  }
})();
