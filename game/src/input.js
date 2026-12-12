// Keyboard and mouse input. Movement keys are held state; one-shot actions
// are queued as named events the main loop drains each frame.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    events: [],
    mouseX: 640,
    mouseY: 360,
    mouseDown: false
  };

  const moveKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

  window.addEventListener('keydown', (event) => {
    if (moveKeys.includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    input.keys.add(event.code);
    const named = {
      Space: 'compass',
      KeyC: 'chalk',
      KeyP: 'pause',
      Escape: 'pause',
      KeyR: 'restart',
      KeyM: 'mute',
      Enter: 'confirm'
    }[event.code];
    if (named) input.events.push(named);
  });
  window.addEventListener('keyup', (event) => input.keys.delete(event.code));
  window.addEventListener('blur', () => input.keys.clear());

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const pos = canvasPos(event);
    input.mouseX = pos.x;
    input.mouseY = pos.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const pos = canvasPos(event);
    input.mouseX = pos.x;
    input.mouseY = pos.y;
    input.mouseDown = true;
    if (event.button === 2) input.events.push('compass');
    else input.events.push({ type: 'click', x: pos.x, y: pos.y });
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    input.events.push(event.deltaY < 0 ? 'zoom-in' : 'zoom-out');
  }, { passive: false });

  return input;
}

export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  const len = Math.hypot(x, y);
  if (len > 0) {
    x /= len;
    y /= len;
  }
  return { x, y, sprint: input.keys.has('ShiftLeft') || input.keys.has('ShiftRight') };
}
