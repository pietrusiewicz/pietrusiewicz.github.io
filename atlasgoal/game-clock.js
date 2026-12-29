(function (root) {
  "use strict";
  // A fixed 60 Hz simulation, independent of how fast the canvas is drawn.
  const STEP_MS = 1000 / 60;
  const MAX_STEPS = 6;
  function createClock() {
    let last = null, accumulator = 0;
    function reset() { last = null; accumulator = 0; }
    function advance(now, step) {
      if (!Number.isFinite(now)) return 0;
      if (last === null) { last = now; return 0; }
      accumulator += Math.max(0, Math.min(now - last, STEP_MS * MAX_STEPS));
      last = now;
      let ticks = 0;
      while (accumulator + 1e-7 >= STEP_MS && ticks < MAX_STEPS) {
        accumulator = Math.max(0, accumulator - STEP_MS);
        ticks++;
        if (step() === false) { accumulator = 0; break; }
      }
      return ticks;
    }
    return Object.freeze({ advance, reset });
  }
  const api = Object.freeze({ createClock, STEP_MS });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.VirsligaClock = api;
})(globalThis);
