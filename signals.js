/* The circuit board. The pictures and the moving signals are plain HTML and CSS; this links the chips up as you read,
   and rests anything that is off the screen. */
(function () {
  "use strict";
  var D = document, still = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches;
  function each(q, f) { Array.prototype.forEach.call(D.querySelectorAll(q), f); }
  each("[data-link]", function (sec) {
    if (still) { sec.classList.add("low"); return; }
    function look() { var r = sec.getBoundingClientRect(); if (r.height) sec.classList.toggle("low", (innerHeight * .45 - r.top) / (r.height * .55) > .55); }
    addEventListener("scroll", look, { passive: true }); addEventListener("resize", look); look();
  });
  if (still || !window.IntersectionObserver) return;
  var see = new IntersectionObserver(function (es) { es.forEach(function (x) { x.target.classList.toggle("rest", !x.isIntersecting); }); });
  each(".pcb", function (s) { see.observe(s); });
})();
