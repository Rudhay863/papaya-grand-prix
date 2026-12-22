// Keyboard + mouse input. Arrows/WASD drive, Shift or Space drifts,
// E / Enter / mouse click uses the held item, holding the mouse steers
// toward the pointer (steering assist) while accelerating.

export const keys = new Set();
export const mouse = { x: 640, y: 360, down: false, clicked: false };
let itemQueued = false;

export function initInput(canvas, onPause, onMute) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyE' || e.code === 'Enter') itemQueued = true;
    if (e.code === 'KeyP' || e.code === 'Escape') onPause();
    if (e.code === 'KeyM') onMute();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('pointerdown', (e) => {
    mouse.down = true;
    if (e.button === 0) { mouse.clicked = true; itemQueued = true; }
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
}

const down = (...codes) => codes.some((c) => keys.has(c));
export function readControls() {
  const controls = {
    throttle: down('ArrowUp', 'KeyW') ? 1 : down('ArrowDown', 'KeyS') ? -0.55 : 0,
    steer: (down('ArrowLeft', 'KeyA') ? -1 : 0) + (down('ArrowRight', 'KeyD') ? 1 : 0),
    drift: down('ShiftLeft', 'ShiftRight', 'Space'),
    useItem: itemQueued,
    mouseSteer: mouse.down,
  };
  itemQueued = false;
  mouse.clicked = false;
  return controls;
}
export function queueItemUse() { itemQueued = true; }
