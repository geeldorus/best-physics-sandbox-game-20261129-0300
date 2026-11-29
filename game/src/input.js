// Mouse and keyboard input, in world coordinates: the canvas is a fixed 1280x720
// backing store scaled by CSS, so client pixels are mapped back through its rect.
import { WORLD_WIDTH, WORLD_HEIGHT } from './config.js';

export const ACTION_PAUSE = 1;
export const ACTION_CLEAR = 2;
export const ACTION_RESET = 4;
export const ACTION_MUTE = 8;
export const ACTION_NEXT_LEVEL = 16;
export const ACTION_RELEASE_BALL = 32;

export function createInput(canvas) {
  const mouse = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, down: false, downX: 0, downY: 0, moved: 0 };
  const keysDown = new Set();
  let actions = 0;
  let toolKey = null;

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * WORLD_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * WORLD_HEIGHT,
    };
  }

  canvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    const p = toWorld(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.downX = p.x;
    mouse.downY = p.y;
    mouse.moved = 0;
  });

  window.addEventListener('mousemove', (event) => {
    const p = toWorld(event);
    mouse.x = p.x;
    mouse.y = p.y;
    if (mouse.down) mouse.moved += Math.abs(p.x - mouse.downX) + Math.abs(p.y - mouse.downY);
  });

  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    keysDown.add(key);
    if (key === ' ') {
      actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (key === 'c') actions |= ACTION_CLEAR;
    else if (key === 'r') actions |= ACTION_RESET;
    else if (key === 'm') actions |= ACTION_MUTE;
    else if (key === 'l') actions |= ACTION_NEXT_LEVEL;
    else if (key === 'b') actions |= ACTION_RELEASE_BALL;
    else if ('1234567890x'.includes(key)) toolKey = key;
  });

  window.addEventListener('keyup', (event) => {
    keysDown.delete(event.key.toLowerCase());
  });

  return {
    mouse,
    isDown() {
      return mouse.down;
    },
    /** One-shot actions since the last call (pause, clear, reset, mute, level, ball). */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A tool key pressed since the last call ('1'..'0', 'x'), or null. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = null;
      return taken;
    },
  };
}
