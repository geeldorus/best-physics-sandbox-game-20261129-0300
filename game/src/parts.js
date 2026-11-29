// The parts a player can spawn: what each one is made of, how heavy it is, how it
// looks, and the defaults for dragging one out on the canvas.
import { makeBox, makeCircle } from './physics.js';

/** Spawn defaults per tool kind: size, density, restitution, friction, material. */
export const PART_DEFS = {
  block: { label: 'Block', w: 70, h: 70, density: 0.001, restitution: 0.15, friction: 0.6, material: 'wood' },
  plank: { label: 'Plank', w: 130, h: 18, density: 0.0009, restitution: 0.15, friction: 0.55, material: 'wood' },
  ball: { label: 'Ball', r: 26, density: 0.0022, restitution: 0.25, friction: 0.4, material: 'steel' },
  wheel: { label: 'Wheel', r: 30, density: 0.0011, restitution: 0.3, friction: 0.25, material: 'wheel' },
  bouncy: { label: 'Bouncy', r: 22, density: 0.0009, restitution: 0.85, friction: 0.3, material: 'bouncy' },
  bomb: { label: 'Bomb', r: 20, density: 0.0016, restitution: 0.2, friction: 0.5, material: 'bomb' },
  pin: { label: 'Pin', r: 9, density: 0, restitution: 0, friction: 0.8, material: 'pin' },
};

/** Spawn one part of `kind` at (x, y); planks may be dragged out at an angle. */
export function spawnPart(kind, x, y, angle = 0, opts = {}) {
  const def = PART_DEFS[kind];
  if (!def) return null;
  if (kind === 'pin') {
    const pin = makeCircle(x, y, def.r, { isStatic: true, material: 'pin', restitution: 0, friction: 0.8 });
    pin.isPin = true;
    return pin;
  }
  if (def.r !== undefined) {
    const body = makeCircle(x, y, def.r, {
      density: def.density,
      restitution: def.restitution,
      friction: def.friction,
      material: def.material,
    });
    body.kind = kind;
    if (kind === 'bomb') {
      body.fuse = 2.2;
      body.isBomb = true;
    }
    return body;
  }
  const w = opts.w ?? def.w;
  const h = opts.h ?? def.h;
  const body = makeBox(x, y, w, h, angle, {
    density: def.density,
    restitution: def.restitution,
    friction: def.friction,
    material: def.material,
  });
  body.kind = kind;
  return body;
}

/** A gold target crate for the knock-down level: worth 100 points when it falls. */
export function spawnTarget(x, y) {
  const body = makeBox(x, y, 54, 54, 0, {
    density: 0.0009, restitution: 0.2, friction: 0.5, material: 'target',
  });
  body.kind = 'target';
  body.isTarget = true;
  return body;
}

/** A plain wooden crate for the knock-down castle. */
export function spawnCrate(x, y, w = 60, h = 60) {
  const body = makeBox(x, y, w, h, 0, {
    density: 0.0009, restitution: 0.15, friction: 0.55, material: 'wood',
  });
  body.kind = 'block';
  return body;
}
