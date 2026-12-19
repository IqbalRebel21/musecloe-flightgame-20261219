// input.js — keyboard and mouse flight controls. Held keys give smooth pitch/bank/
// throttle; mouse drag steers like a stick, the wheel works the throttle, and
// one-shot keys (gear, flaps, camera, drop) are queued as actions for main.js.

export function createInput(canvas) {
  const keys = new Set();
  const actions = [];
  const mouse = { down: false, x: 0, y: 0, dx: 0, dy: 0, wheel: 0 };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) {
      if (k === 'g') actions.push('gear');
      else if (k === 'f') actions.push('flaps');
      else if (k === 'c') actions.push('camera');
      else if (k === ' ') actions.push('drop');
      else if (k === 'p') actions.push('pause');
      else if (k === 'm') actions.push('mute');
      else if (k === 'escape') actions.push('menu');
      else if (k === 'enter') actions.push('confirm');
      else if (k === 'arrowleft' || k === 'a') actions.push('left');
      else if (k === 'arrowright' || k === 'd') actions.push('right');
      else if (k === 'arrowup' || k === 'w') actions.push('up');
      else if (k === 'arrowdown' || k === 's') actions.push('down');
    }
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY;
    actions.push('pointer');
  });
  window.addEventListener('pointermove', (e) => {
    if (!mouse.down) return;
    mouse.dx += e.clientX - mouse.x;
    mouse.dy += e.clientY - mouse.y;
    mouse.x = e.clientX; mouse.y = e.clientY;
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    mouse.wheel += e.deltaY < 0 ? 1 : -1;
  }, { passive: false });

  return {
    /** Continuous flight input for this step; consumes accumulated mouse motion. */
    read() {
      let pitch = 0, roll = 0, throttleDelta = 0;
      if (keys.has('arrowup') || keys.has('w')) pitch += 1;
      if (keys.has('arrowdown') || keys.has('s')) pitch -= 1;
      if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
      if (keys.has('arrowright') || keys.has('d')) roll += 1;
      if (keys.has('shift')) throttleDelta += 1;
      if (keys.has('control')) throttleDelta -= 1;
      if (mouse.down) {
        roll += clamp(mouse.dx / 46, -1.2, 1.2);
        pitch += clamp(-mouse.dy / 52, -1.2, 1.2);
      }
      mouse.dx *= 0.55; mouse.dy *= 0.55;
      throttleDelta += mouse.wheel * 0.9;
      mouse.wheel = 0;
      return {
        pitch: clamp(pitch, -1.25, 1.25),
        roll: clamp(roll, -1.25, 1.25),
        throttleDelta: clamp(throttleDelta, -1.4, 1.4),
        brake: keys.has(' '),
      };
    },
    /** One-shot actions queued since the last call (gear, camera, confirm...). */
    takeActions() {
      const out = actions.slice();
      actions.length = 0;
      return out;
    },
  };
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
