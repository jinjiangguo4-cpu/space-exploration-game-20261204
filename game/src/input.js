// Vela Reach — keyboard and mouse: keys held, clicks on the map, one-shot actions.
// One job: turn raw browser input into the game's controls.

/** Fresh input state: which keys are held, the last click, and keys pressed since last read. */
export function createInput() {
  return {
    keys: new Set(),
    queued: new Set(),
    click: null,
    consumeClick() {
      const c = this.click;
      this.click = null;
      return c;
    },
  };
}

/** Wire keyboard and mouse listeners onto the canvas; returns the input state. */
export function bindInput(canvas, input) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    input.keys.add(event.key.toLowerCase());
    // Queue the press separately: a quick tap must survive even if keyup lands first.
    input.queued.add(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
      button: event.button,
    };
  });
  return input;
}

/** Read the held keys as a movement command: turn -1..1, thrust 0/1, brake. */
export function readMovement(input) {
  const k = input.keys;
  const left = k.has('a') || k.has('arrowleft');
  const right = k.has('d') || k.has('arrowright');
  const thrust = k.has('w') || k.has('arrowup');
  const brake = k.has('s') || k.has('arrowdown') || k.has(' ');
  return { turn: (right ? 1 : 0) - (left ? 1 : 0), thrust: thrust ? 1 : 0, brake };
}

/** True once for the frame in which a key was pressed (edge-triggered actions). */
export function pressed(input, key) {
  if (!input.queued.has(key)) return false;
  input.queued.delete(key);
  return true;
}
