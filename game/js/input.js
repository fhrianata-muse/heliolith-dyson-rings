// input.js — unified keyboard + mouse-drag + touch controls. Produces one
// normalized intent object per frame; the game never reads keys directly.
HL.createInput = function () {
  const keys = new Set();
  const input = {
    thrust: false, brake: false, yaw: 0, vert: 0,
    boost: false, scan: false, // edge-triggered, consumed by main
    dragYaw: 0, dragPitch: 0,
    touch: { active: false, x: 0, y: 0 },
  };
  let drag = null;

  window.addEventListener('keydown', function (e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyF' || e.code === 'Enter') input.scan = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.boost = true;
    if (e.code === 'Tab' || e.code === 'KeyL') HL.toggleLog();
    if (e.code === 'KeyR') HL.recenterCamera();
    if (e.code === 'Escape' || e.code === 'KeyH') HL.togglePause();
  });
  window.addEventListener('keyup', function (e) { keys.delete(e.code); });
  window.addEventListener('blur', function () { keys.clear(); drag = null; });

  const canvas = document.getElementById('scene-canvas');
  canvas.addEventListener('pointerdown', function (e) {
    drag = { x: e.clientX, y: e.clientY };
    HL.userGesture();
  });
  window.addEventListener('pointermove', function (e) {
    if (!drag) return;
    input.dragYaw = THREE.MathUtils.clamp((e.clientX - drag.x) / 240, -1, 1);
    input.dragPitch = THREE.MathUtils.clamp((drag.y - e.clientY) / 240, -1, 1);
  });
  window.addEventListener('pointerup', function () { drag = null; input.dragYaw = 0; input.dragPitch = 0; });
  canvas.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    input.scan = true;
    HL.userGesture();
  });

  // touch overlay: left stick + right thumb buttons
  const stick = document.getElementById('touch-stick');
  const knob = document.getElementById('touch-knob');
  let stickId = null;
  function stickMove(e) {
    const r = stick.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    knob.style.transform = 'translate(' + (dx * 44) + 'px,' + (dy * 44) + 'px)';
    input.touch.active = true;
    input.touch.x = dx; input.touch.y = dy;
  }
  stick.addEventListener('pointerdown', function (e) { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); stickMove(e); HL.userGesture(); });
  stick.addEventListener('pointermove', function (e) { if (e.pointerId === stickId) stickMove(e); });
  function stickEnd(e) {
    if (e.pointerId !== stickId) return;
    stickId = null;
    input.touch.active = false; input.touch.x = 0; input.touch.y = 0;
    knob.style.transform = 'translate(0,0)';
  }
  stick.addEventListener('pointerup', stickEnd);
  stick.addEventListener('pointercancel', stickEnd);
  document.getElementById('touch-scan').addEventListener('pointerdown', function (e) { e.preventDefault(); input.scan = true; HL.userGesture(); });
  document.getElementById('touch-boost').addEventListener('pointerdown', function (e) { e.preventDefault(); input.boost = true; HL.userGesture(); });
  document.getElementById('touch-up').addEventListener('pointerdown', function (e) { e.preventDefault(); keys.add('KeyE'); });
  document.getElementById('touch-up').addEventListener('pointerup', function () { keys.delete('KeyE'); });
  document.getElementById('touch-down').addEventListener('pointerdown', function (e) { e.preventDefault(); keys.add('KeyQ'); });
  document.getElementById('touch-down').addEventListener('pointerup', function () { keys.delete('KeyQ'); });
  window.addEventListener('touchstart', function () {
    document.getElementById('touch-controls').classList.remove('hidden');
  }, { once: true, passive: true });

  input.read = function () {
    let yaw = 0, vert = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) yaw += 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) yaw -= 1;
    yaw += input.dragYaw;
    if (keys.has('KeyE') || keys.has('Space')) vert += 1;
    if (keys.has('KeyQ') || keys.has('KeyC')) vert -= 1;
    if (input.touch.active) {
      yaw -= input.touch.x;
      // B3: stick up = thrust only (see read() thrust below); ascend/descend
      // is the ▲/▼ thumb buttons (KeyE/KeyQ) — the stick must not lift the
      // probe while the player pushes forward.
    }
    return {
      thrust: keys.has('KeyW') || keys.has('ArrowUp') || (input.touch.active && input.touch.y < -0.35),
      brake: keys.has('KeyS') || keys.has('ArrowDown') || (input.touch.active && input.touch.y > 0.55),
      yaw: THREE.MathUtils.clamp(yaw, -1, 1),
      vert: THREE.MathUtils.clamp(vert, -1, 1),
      boost: input.boost,
      scan: input.scan,
    };
  };
  input.consumeEdges = function () { input.boost = false; input.scan = false; };
  return input;
};
