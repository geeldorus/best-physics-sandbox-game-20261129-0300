// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The toolbar, the drag to
// place, the grab joint and the level buttons are all orchestrated here.
//
// ?shot=cover|build|collapse|goal (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { STEP, BEST_KEY, TOOLS, LEVELS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_THUD, EVENT_EXPLODE, EVENT_WIN, EVENT_PLACE } from './world.js';
import { worldToLocal } from './physics.js';
import { ACTION_PAUSE, ACTION_CLEAR, ACTION_RESET, ACTION_MUTE, ACTION_NEXT_LEVEL, ACTION_RELEASE_BALL, createInput } from './input.js';
import { createRenderer, toolbarLayout } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const SHOT_TIME = 4;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

const ui = {
  tool: 'block',
  levelId: 'free',
  paused: false,
  muted: false,
  best: readBest(),
  help: true,
  ghost: null,
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

/** Tool for a keyboard key: '1'..'9' and '0' follow the toolbar order, 'x' erases. */
function toolForKey(key) {
  if (key === 'x') return 'erase';
  const index = key === '0' ? 9 : Number.parseInt(key, 10) - 1;
  return TOOLS[index] ? TOOLS[index].id : null;
}

function selectTool(id) {
  ui.tool = id;
  audio.click();
  const tool = TOOLS.find((t) => t.id === id);
  announce(tool ? `${tool.label} selected.` : '');
}

function loadLevel(levelId) {
  world.reset(levelId);
  ui.levelId = levelId;
  ui.paused = false;
  ui.ghost = null;
  grabConstraint = null;
  const level = LEVELS.find((l) => l.id === levelId);
  announce(level ? `${level.name}. ${level.hint}` : '');
}

function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** A toolbar click: tool, level or action. Returns true when the click was on it. */
function handleToolbarClick(x, y) {
  const layout = toolbarLayout();
  for (const button of layout.tools) {
    if (pointInRect(x, y, button)) {
      selectTool(button.id);
      return true;
    }
  }
  for (const button of layout.levels) {
    if (pointInRect(x, y, button)) {
      loadLevel(button.id);
      return true;
    }
  }
  for (const button of layout.actions) {
    if (pointInRect(x, y, button)) {
      if (button.id === 'pause') {
        ui.paused = !ui.paused;
        announce(ui.paused ? 'Paused.' : 'Playing.');
      } else if (button.id === 'clear') {
        world.clearDynamic();
        announce('Cleared.');
      } else if (button.id === 'reset') {
        loadLevel(ui.levelId);
        announce('Level reset.');
      } else if (button.id === 'sound') {
        ui.muted = !ui.muted;
        audio.setMuted(ui.muted);
        announce(ui.muted ? 'Muted.' : 'Sound on.');
      }
      return true;
    }
  }
  return false;
}

let dragStart = null;
let grabConstraint = null;
let lastThudAt = 0;

function beginFieldDrag(x, y) {
  ui.help = false;
  audio.unlock();
  const body = world.bodyAt(x, y);
  const local = body === null ? null : worldToLocal(body, x, y);
  dragStart = { x, y, body, local };
  if (ui.tool === 'grab' && body !== null && !body.isStatic) {
    grabConstraint = world.state().physics.addConstraint({
      type: 'grab', body, lx: local.x, ly: local.y, tx: x, ty: y, k: 60,
    });
  } else if (ui.tool === 'erase' && body !== null && !body.isScenery && !body.isBridgeBall && !body.isTarget) {
    world.removeBody(body);
  }
}

function updateFieldDrag(x, y) {
  if (dragStart === null) return;
  if (ui.tool === 'grab' && grabConstraint !== null) {
    grabConstraint.tx = x;
    grabConstraint.ty = y;
    ui.ghost = null;
    return;
  }
  if (ui.tool === 'erase') {
    const body = world.bodyAt(x, y);
    if (body !== null && !body.isScenery && !body.isBridgeBall && !body.isTarget) world.removeBody(body);
    ui.ghost = null;
    return;
  }
  if (ui.tool === 'plank') {
    const dx = x - dragStart.x;
    const dy = y - dragStart.y;
    const len = Math.hypot(dx, dy);
    ui.ghost = {
      kind: 'plank',
      x: (dragStart.x + x) / 2,
      y: (dragStart.y + y) / 2,
      angle: Math.atan2(dy, dx),
      w: Math.max(Math.min(len, 260), 40),
      h: 18,
    };
    return;
  }
  if (ui.tool === 'spring' || ui.tool === 'rope') {
    ui.ghost = { kind: ui.tool, from: { x: dragStart.x, y: dragStart.y }, to: { x, y } };
    return;
  }
  const defs = { block: { w: 70, h: 70 }, ball: { r: 26 }, wheel: { r: 30 }, bouncy: { r: 22 }, bomb: { r: 20 }, pin: { r: 9 } };
  const def = defs[ui.tool];
  if (def !== undefined) ui.ghost = { kind: ui.tool, x, y, ...def, angle: 0 };
}

function endFieldDrag(x, y) {
  if (dragStart === null) return;
  if (ui.tool === 'grab') {
    if (grabConstraint !== null) {
      world.state().physics.removeConstraint(grabConstraint);
      grabConstraint = null;
    }
    dragStart = null;
    ui.ghost = null;
    return;
  }
  if (ui.tool === 'erase') {
    dragStart = null;
    return;
  }
  if (ui.tool === 'plank') {
    const dx = x - dragStart.x;
    const dy = y - dragStart.y;
    const len = Math.hypot(dx, dy);
    if (len >= 30) {
      world.placePart('plank', (dragStart.x + x) / 2, (dragStart.y + y) / 2, Math.atan2(dy, dx), {
        w: Math.max(Math.min(len, 260), 40),
        h: 18,
      });
    } else {
      world.placePart('plank', dragStart.x, dragStart.y, 0);
    }
  } else if (ui.tool === 'spring' || ui.tool === 'rope') {
    const startBody = dragStart.body ?? world.addPin(dragStart.x, dragStart.y);
    const startLocal = dragStart.body === null ? { x: 0, y: 0 } : dragStart.local;
    const endBody = world.bodyAt(x, y) ?? world.addPin(x, y);
    const endLocal = endBody.isPin ? { x: 0, y: 0 } : worldToLocal(endBody, x, y);
    if (startBody !== endBody || startLocal.x !== endLocal.x || startLocal.y !== endLocal.y) {
      if (ui.tool === 'spring') world.addSpring(startBody, startLocal, endBody, endLocal);
      else world.addRope(startBody, startLocal, endBody, endLocal);
      audio.place();
    }
  } else {
    world.placePart(ui.tool, x, y, 0);
  }
  dragStart = null;
  ui.ghost = null;
}

function runShot(name) {
  const scene = stageShot(name, world);
  ui.levelId = scene.levelId;
  ui.ghost = scene.ghost ?? null;
  ui.help = false;
  let painted = 0;
  function paint() {
    renderer.draw(world.state(), ui, SHOT_TIME);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  let lastTime = 0;

  canvas.addEventListener('mousedown', (event) => {
    const mouse = input.mouse;
    if (mouse.y < 64) {
      handleToolbarClick(mouse.x, mouse.y);
      return;
    }
    beginFieldDrag(mouse.x, mouse.y);
  });
  window.addEventListener('mousemove', () => {
    if (input.isDown() && dragStart !== null) updateFieldDrag(input.mouse.x, input.mouse.y);
  });
  window.addEventListener('mouseup', () => {
    if (dragStart !== null) endFieldDrag(input.mouse.x, input.mouse.y);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !ui.paused) {
      ui.paused = true;
      announce('Paused.');
    }
  });

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_PAUSE) {
      ui.paused = !ui.paused;
      announce(ui.paused ? 'Paused.' : 'Playing.');
    }
    if (actions & ACTION_CLEAR) world.clearDynamic();
    if (actions & ACTION_RESET) loadLevel(ui.levelId);
    if (actions & ACTION_MUTE) {
      ui.muted = !ui.muted;
      audio.setMuted(ui.muted);
    }
    if (actions & ACTION_NEXT_LEVEL) {
      const index = LEVELS.findIndex((l) => l.id === ui.levelId);
      loadLevel(LEVELS[(index + 1) % LEVELS.length].id);
    }
    if (actions & ACTION_RELEASE_BALL) world.releaseBridgeBall();
    const toolKey = input.takeToolKey();
    if (toolKey !== null) {
      const id = toolForKey(toolKey);
      if (id !== null) selectTool(id);
    }
  }

  function handleEvents(events, now) {
    const state = world.state();
    if (events & EVENT_THUD && now - lastThudAt > 60) {
      audio.thud(state.lastThud.strength);
      lastThudAt = now;
    }
    if (events & EVENT_EXPLODE) audio.pop();
    if (events & EVENT_PLACE) audio.place();
    if (events & EVENT_WIN) {
      audio.win();
      if (state.level.score > ui.best) {
        ui.best = state.level.score;
        saveBest(ui.best);
      }
      announce(`${state.level.message} Score ${state.level.score}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const time = now / 1000;
    lastTime = time;
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP && !ui.paused) {
      const events = world.step(STEP, false);
      handleEvents(events, now);
      accumulator -= STEP;
    }
    if (ui.paused) accumulator = 0;
    renderer.draw(world.state(), ui, time);
  }

  void lastTime;
  announce('Tumbleworks. Pick a part and drag to build. Press B to roll the ball on the bridge level.');
  requestAnimationFrame(frame);
}

// For the CDP play-test: the world and the UI state, reachable from the page.
window.__tumble = { world, ui, loadLevel, selectTool };

if (shot) runShot(shot);
else runGame();
