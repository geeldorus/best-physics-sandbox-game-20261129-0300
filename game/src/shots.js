// The screenshot scenes behind ?shot=cover|build|collapse|goal. Each one loads a
// level, builds a real construction with the same calls a player makes, then runs
// the simulation forward a fixed number of steps, so the frame is what the game
// really looks like mid-play and the same seed always gives the same frame.
import { STEP, WORLD_WIDTH, GROUND_Y } from './config.js';

/** A bridge across the gap: a plank deck on pillars, ball mid-crossing. */
function stageCover(world) {
  world.reset('bridge');
  // Deck: five thin planks resting on the cliff tops (bottom 528); pillars are
  // vertical planks standing on the gap floor under the deck joints.
  const deckY = 523;
  const deckXs = [415, 545, 675, 805, 935];
  for (const px of deckXs) {
    world.placePart('plank', px, deckY, 0, { w: 130, h: 10 });
  }
  for (const px of [480, 610, 740, 870]) {
    world.placePart('plank', px, 592, Math.PI / 2, { w: 128 });
  }
  // The bridge ball rolling across; a spare ball on the left cliff and a
  // bouncy ball waiting by the flag on the right cliff.
  world.releaseBridgeBall();
  world.placePart('ball', 200, 470, 0);
  world.placePart('bouncy', 1150, 470, 0);
  for (let i = 0; i < 90; i++) world.step(STEP, false);
  return { levelId: 'bridge' };
}

/** Free play mid-build: a small tower, a wheel, a ghost plank being dragged. */
function stageBuild(world) {
  world.reset('free');
  world.placePart('block', 420, 620, 0);
  world.placePart('block', 420, 550, 0.06);
  world.placePart('block', 490, 620, 0);
  world.placePart('plank', 455, 505, 0.05);
  world.placePart('ball', 700, 600, 0);
  world.placePart('wheel', 820, 610, 0);
  world.placePart('bouncy', 940, 580, 0);
  world.placePart('block', 1040, 620, -0.08);
  for (let i = 0; i < 30; i++) world.step(STEP, false);
  return {
    levelId: 'free',
    ghost: { kind: 'plank', x: 600, y: 430, angle: -0.35, w: 150, h: 18 },
  };
}

/** The knock-down castle a moment after a bomb goes off: crates flying. */
function stageCollapse(world) {
  world.reset('knockdown');
  const state = world.state();
  const bomb = world.placePart('bomb', 1010, 330, 0);
  world.placePart('ball', 760, 620, 0);
  world.placePart('ball', 830, 620, 0);
  if (bomb !== null) {
    bomb.fuse = 0.01;
  }
  for (let i = 0; i < 24; i++) world.step(STEP, false);
  void state;
  return { levelId: 'knockdown' };
}

/** The tower level won: a tower past the line, confetti in the air. */
function stageGoal(world) {
  world.reset('tower');
  // A pyramid base with a single column on top, reaching past the line at y=220.
  const spots = [
    [570, 620], [640, 620], [710, 620],
    [605, 550], [675, 550],
    [640, 480], [640, 410], [640, 340], [640, 270], [640, 200],
  ];
  spots.forEach(([x, y], i) => {
    world.placePart('block', x, y, i % 2 === 0 ? 0.02 : -0.02);
  });
  world.placePart('bouncy', 780, 600, 0);
  for (let i = 0; i < 90; i++) world.step(STEP, false);
  // Force the win banner for the shot: the tower stands past the line.
  const state = world.state();
  state.level.won = true;
  state.level.score = 740;
  state.level.message = 'Tower past the line — held!';
  state.level.messageTimer = 5;
  return { levelId: 'tower' };
}

/**
 * Set `world` to the named scene and return the UI overrides the renderer needs
 * (a ghost preview for the build scene). Any other name stages the cover.
 */
export function stageShot(name, world) {
  if (name === 'build') return stageBuild(world);
  if (name === 'collapse') return stageCollapse(world);
  if (name === 'goal') return stageGoal(world);
  return stageCover(world);
}

export { WORLD_WIDTH, GROUND_Y };
