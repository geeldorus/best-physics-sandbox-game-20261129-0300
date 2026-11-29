// The four levels: what static scenery each one builds, what counts as winning,
// and how the goal is scored. The physics world itself lives in world.js.
import { WORLD_WIDTH, GROUND_Y, BRIDGE_PLANK_BUDGET, KNOCKDOWN_BOMBS, KNOCKDOWN_BALLS } from './config.js';
import { makeStaticBox } from './physics.js';
import { spawnTarget, spawnCrate, spawnPart } from './parts.js';

/** The static scenery of a level: ground, cliffs, platforms, ramps, flag pads. */
export function buildLevelScenery(physics, levelId) {
  const statics = [];
  const add = (body) => {
    body.isScenery = true;
    physics.addBody(body);
    statics.push(body);
    return body;
  };
  // The floor is always there.
  add(makeStaticBox(WORLD_WIDTH / 2, GROUND_Y + 32, WORLD_WIDTH, 64, 0, { material: 'ground', friction: 0.8 }));
  // Walls left and right keep parts in the frame.
  add(makeStaticBox(-20, WORLD_WIDTH / 2, 40, 1400, 0, { material: 'wall', friction: 0.2 }));
  add(makeStaticBox(WORLD_WIDTH + 20, WORLD_WIDTH / 2, 40, 1400, 0, { material: 'wall', friction: 0.2 }));

  if (levelId === 'bridge') {
    // Two cliffs with a gap between them; the ball starts on a ramp at the left.
    add(makeStaticBox(190, 592, 380, 128, 0, { material: 'ground', friction: 0.8 }));
    add(makeStaticBox(1090, 592, 380, 128, 0, { material: 'ground', friction: 0.8 }));
    // A small ramp so the released ball rolls toward the gap.
    add(makeStaticBox(300, 520, 120, 16, 0.18, { material: 'wood', friction: 0.3 }));
  } else if (levelId === 'knockdown') {
    // A raised platform on the right holding the castle; the cannon sits left.
    add(makeStaticBox(1010, 560, 420, 192, 0, { material: 'ground', friction: 0.8 }));
    add(makeStaticBox(150, 600, 130, 24, 0, { material: 'wood', friction: 0.5 }));
  }
  return statics;
}

/** The ball that rolls across the bridge level, parked on the left ramp. */
export function buildBridgeBall(physics) {
  const ball = spawnPart('ball', 250, 470, 0);
  ball.isBridgeBall = true;
  physics.addBody(ball);
  return ball;
}

/** The crate castle of the knock-down level; returns the gold target bodies. */
export function buildCastle(physics) {
  const targets = [];
  const baseY = 464;
  const cx = 1010;
  // Bottom row: three crates, two with a target on top of each outer one.
  for (const dx of [-90, 0, 90]) {
    physics.addBody(spawnCrate(cx + dx, baseY, 62, 62));
  }
  // Middle row: two crates.
  for (const dx of [-45, 45]) {
    physics.addBody(spawnCrate(cx + dx, baseY - 62, 62, 62));
  }
  // Top: one crate, crowned by two gold targets.
  physics.addBody(spawnCrate(cx, baseY - 124, 62, 62));
  for (const dx of [-62, 62]) {
    const target = spawnTarget(cx + dx, baseY - 124);
    physics.addBody(target);
    targets.push(target);
  }
  // Two more targets perched on the bottom row's outer crates.
  for (const dx of [-90, 90]) {
    const target = spawnTarget(cx + dx, baseY - 62 - 27);
    physics.addBody(target);
    targets.push(target);
  }
  return targets;
}

/** A fresh per-level state object the world resets on every level load. */
export function freshLevelState(levelId) {
  return {
    levelId,
    score: 0,
    won: false,
    winTimer: 0,
    planksUsed: 0,
    plankBudget: levelId === 'bridge' ? BRIDGE_PLANK_BUDGET : Infinity,
    bombsLeft: levelId === 'knockdown' ? KNOCKDOWN_BOMBS : Infinity,
    ballsLeft: levelId === 'knockdown' ? KNOCKDOWN_BALLS : Infinity,
    ballReleased: false,
    ball: null,
    targets: [],
    targetsDown: 0,
    message: '',
    messageTimer: 0,
  };
}

/** Where the bridge flag pad is: the ball wins by resting on the right cliff past it. */
export const BRIDGE_FLAG = { x: 1150, y: 528 };

/** The tower line: any dynamic body held above this height wins the level. */
export const TOWER_LINE_Y = 220;

/** A target counts as down once it has fallen off its platform to the floor. */
export function targetIsDown(target) {
  return target.y > GROUND_Y - 40 || target.x < 780 || target.x > 1240;
}
