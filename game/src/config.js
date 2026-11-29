// Constants for Tumbleworks: the world size, the physics tuning, the palette and
// the toolbar tools. One place for every number the rest of the game shares.
export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const TOOLBAR_HEIGHT = 64;
export const GROUND_Y = 656;
export const STEP = 1 / 60;
export const GRAVITY = 1500;
export const MAX_SPEED = 2400;
export const AIR_DRAG = 0.12;
export const ANGULAR_DRAG = 0.4;

/** Palette: sky, ground, wood, steel, rope and UI, all drawn in code. */
export const COLORS = {
  skyTop: '#7ec8f2',
  skyBottom: '#dff3ff',
  sun: '#ffd94d',
  hillFar: '#a8d08d',
  hillNear: '#7fb069',
  grass: '#5da244',
  dirt: '#8a5a33',
  dirtDark: '#6f4525',
  wood: '#b07a3e',
  woodDark: '#8a5a28',
  woodLight: '#d09a58',
  steel: '#9aa7b5',
  steelDark: '#5f6d7d',
  wheel: '#2b2f36',
  wheelHub: '#e8e8e8',
  bouncy: '#ff5a7a',
  bomb: '#23262b',
  fuse: '#ffb347',
  rope: '#d8c49a',
  spring: '#e0e0e0',
  pin: '#c0c8d0',
  target: '#ffcf3f',
  flag: '#ff5a5a',
  uiBar: '#20242c',
  uiBarEdge: '#3a4150',
  uiText: '#f2f5f8',
  uiMuted: '#9aa7b5',
  uiAccent: '#ffd94d',
  uiButton: '#2e3442',
  uiButtonHot: '#ffd94d',
  ghost: 'rgba(255, 217, 77, 0.55)',
  danger: '#ff5a5a',
};

/** The build toolbar, in order. `key` is the keyboard shortcut, `kind` the part it spawns. */
export const TOOLS = [
  { id: 'block', label: 'Block', key: '1', kind: 'block' },
  { id: 'plank', label: 'Plank', key: '2', kind: 'plank' },
  { id: 'ball', label: 'Ball', key: '3', kind: 'ball' },
  { id: 'wheel', label: 'Wheel', key: '4', kind: 'wheel' },
  { id: 'bouncy', label: 'Bouncy', key: '5', kind: 'bouncy' },
  { id: 'bomb', label: 'Bomb', key: '6', kind: 'bomb' },
  { id: 'spring', label: 'Spring', key: '7', kind: 'spring' },
  { id: 'rope', label: 'Rope', key: '8', kind: 'rope' },
  { id: 'pin', label: 'Pin', key: '9', kind: 'pin' },
  { id: 'grab', label: 'Grab', key: '0', kind: 'grab' },
  { id: 'erase', label: 'Erase', key: 'x', kind: 'erase' },
];

/** Levels: free play plus three goals beyond it. */
export const LEVELS = [
  { id: 'free', name: 'Free Play', hint: 'Build anything. Drag parts, throw them, blow them up.' },
  { id: 'bridge', name: 'Bridge the Gap', hint: 'Build a bridge, then roll the ball to the flag. 14 planks max.' },
  { id: 'tower', name: 'Tower Up', hint: 'Stack a tower past the dashed line and hold it for 3 seconds.' },
  { id: 'knockdown', name: 'Knock Down', hint: 'Knock every gold target off the platform. 3 bombs, 5 balls.' },
];

export const BRIDGE_PLANK_BUDGET = 14;
export const TOWER_HOLD_SECONDS = 3;
export const KNOCKDOWN_BOMBS = 3;
export const KNOCKDOWN_BALLS = 5;
export const BEST_KEY = 'tumbleworks-best';
