(function (root) {
  "use strict";
  function joystickVector(x, y, radius) {
    const length = Math.hypot(x, y);
    const deadZone = Math.max(1, radius * 0.12);
    if (!(radius > deadZone) || length <= deadZone) return { x: 0, y: 0 };
    const strength = Math.min(1, (length - deadZone) / (radius - deadZone));
    return { x: x / length * strength, y: y / length * strength };
  }
  function createTouchControls({ canvas, screen, joystick, knob, sprint, onLook, onChange, active }) {
    let motion = { x: 0, y: 0 }, running = false;
    let moveId = null, sprintId = null, look = null;
    let touchMode = matchMedia("(pointer: coarse)").matches;
    const hint = document.getElementById("lock-hint");
    function refreshMode() {
      screen.classList.toggle("touch-mode", touchMode);
      hint.classList.toggle("hidden", touchMode || document.pointerLockElement === canvas);
    }
    function setTouchMode(value) {
      touchMode = value;
      if (touchMode && document.pointerLockElement === canvas) document.exitPointerLock?.();
      refreshMode();
    }
    function drawStick() {
      const travel = joystick.clientWidth * 0.30;
      knob.style.transform = "translate(" + (motion.x * travel) + "px," + (motion.y * travel) + "px)";
    }
    function updateStick(e) {
      const box = joystick.getBoundingClientRect();
      motion = joystickVector(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2, box.width * 0.36);
      drawStick(); onChange();
    }
    function releaseMove(e) {
      if (e.pointerId !== moveId) return;
      moveId = null; motion = {x: 0, y: 0}; drawStick(); onChange();
    }
    function releaseSprint(e) {
      if (e.pointerId !== sprintId) return;
      sprintId = null; running = false; sprint.setAttribute("aria-pressed", "false"); onChange();
    }
    function reset() {
      const held = [[joystick,moveId],[sprint,sprintId],[canvas,look?.id]];
      moveId = sprintId = null; look = null;
      motion = {x:0,y:0}; running = false; drawStick(); sprint.setAttribute("aria-pressed","false");
      for (const [element,id] of held) if(id != null && element.hasPointerCapture?.(id))element.releasePointerCapture(id);
      onChange();
    }
    joystick.addEventListener("pointerdown", e => {
      if (!active() || moveId !== null) return;
      e.preventDefault(); e.stopPropagation(); moveId = e.pointerId;
      joystick.setPointerCapture(e.pointerId); updateStick(e);
    });
    joystick.addEventListener("pointermove", e => { if(e.pointerId === moveId) { e.preventDefault(); updateStick(e); } });
    for(const name of ["pointerup","pointercancel","lostpointercapture"])joystick.addEventListener(name,releaseMove);
    sprint.addEventListener("pointerdown", e => {
      if (!active() || sprintId !== null) return;
      e.preventDefault(); e.stopPropagation(); sprintId=e.pointerId;
      sprint.setPointerCapture(e.pointerId); running=true; sprint.setAttribute("aria-pressed","true"); onChange();
    });
    for(const name of ["pointerup","pointercancel","lostpointercapture"])sprint.addEventListener(name,releaseSprint);
    canvas.addEventListener("pointerdown", e => {
      if (!active() || e.pointerType !== "touch" || look) return;
      e.preventDefault(); setTouchMode(true); look = { id:e.pointerId, x:e.clientX, y:e.clientY };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", e => {
      if (!look || look.id !== e.pointerId) return;
      e.preventDefault(); onLook(e.clientX-look.x,e.clientY-look.y);
      look.x=e.clientX; look.y=e.clientY;
    });
    for(const name of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(name,e=>{if(look?.id===e.pointerId)look=null;});
    canvas.addEventListener("pointerdown", e=>{if(e.pointerType==="mouse"&&!matchMedia("(pointer: coarse)").matches)setTouchMode(false);});
    refreshMode();
    return Object.freeze({ read:()=>({forward:-motion.y,strafe:motion.x,sprint:running}), reset, isTouch:()=>touchMode, refreshMode });
  }
  const api = Object.freeze({ joystickVector, createTouchControls });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.VirsligaTouch = api;
})(globalThis);
