// The world: the physics engine plus the game's own state — parts, constraints,
// particles, the level's goal, and the events the renderer and the sounds read.
import { STEP, WORLD_WIDTH, GROUND_Y, TOWER_HOLD_SECONDS } from './config.js';
import { createPhysics, localToWorld, worldToLocal } from './physics.js';
import { spawnPart } from './parts.js';
import { buildLevelScenery, buildBridgeBall, buildCastle, freshLevelState, targetIsDown, BRIDGE_FLAG, TOWER_LINE_Y } from './levels.js';

export const EVENT_NONE = 0;
export const EVENT_THUD = 1;
export const EVENT_EXPLODE = 2;
export const EVENT_WIN = 4;
export const EVENT_PLACE = 8;

/** A burst of dust, sparks or confetti the renderer draws and forgets. */
function makeParticle(x, y, vx, vy, life, size, color, gravity = 0.4) {
  return { x, y, vx, vy, life, maxLife: life, size, color, gravity };
}

export function createWorld(random) {
  let physics = null;
  let level = freshLevelState('free');
  let particles = [];
  let pendingEvents = EVENT_NONE;
  let lastThud = { strength: 0, x: 0, y: 0 };
  let shake = 0;
  let slowmo = false;

  function onImpact(a, b, speed, x, y) {
    if (speed < 140) return;
    lastThud = { strength: Math.min(speed / 900, 1), x, y };
    pendingEvents |= EVENT_THUD;
    const count = Math.min(2 + Math.floor(speed / 300), 8);
    for (let i = 0; i < count; i++) {
      particles.push(makeParticle(
        x, y,
        random.range(-90, 90), random.range(-140, -20),
        random.range(0.3, 0.7), random.range(2, 5),
        'rgba(180, 160, 120, 0.8)',
      ));
    }
    if (speed > 500) shake = Math.min(shake + speed / 2400, 0.5);
  }

  function reset(levelId) {
    physics = createPhysics(onImpact);
    level = freshLevelState(levelId);
    particles = [];
    pendingEvents = EVENT_NONE;
    shake = 0;
    slowmo = false;
    buildLevelScenery(physics, levelId);
    if (levelId === 'bridge') {
      level.ball = buildBridgeBall(physics);
    } else if (levelId === 'knockdown') {
      level.targets = buildCastle(physics);
    }
  }

  function explodeBomb(bomb) {
    physics.explode(bomb.x, bomb.y, 260, 26);
    pendingEvents |= EVENT_EXPLODE;
    shake = Math.min(shake + 0.6, 1);
    for (let i = 0; i < 26; i++) {
      const angle = random.range(0, Math.PI * 2);
      const speed = random.range(60, 420);
      particles.push(makeParticle(
        bomb.x, bomb.y,
        Math.cos(angle) * speed, Math.sin(angle) * speed - 60,
        random.range(0.4, 0.9), random.range(3, 8),
        random.pick(['#ff9a3d', '#ff5a3d', '#ffd94d', '#8a8a8a']),
        0.7,
      ));
    }
    physics.removeBody(bomb);
  }

  function step(dt, paused) {
    if (paused) return pendingEvents;
    const scaled = slowmo ? dt * 0.35 : dt;
    physics.step(scaled);
    // Bombs tick down and blow on a hard hit or when the fuse runs out.
    for (const body of [...physics.bodies]) {
      if (!body.isBomb) continue;
      body.fuse -= scaled;
      if (body.fuse <= 0) explodeBomb(body);
    }
    // Particles age.
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= scaled;
      p.vy += 500 * p.gravity * scaled;
      p.x += p.vx * scaled;
      p.y += p.vy * scaled;
      if (p.life <= 0) particles.splice(i, 1);
    }
    shake = Math.max(0, shake - scaled * 1.4);
    checkGoal(scaled);
    const events = pendingEvents;
    pendingEvents = EVENT_NONE;
    return events;
  }

  function checkGoal(dt) {
    if (level.won) return;
    if (level.levelId === 'bridge') {
      const ball = level.ball;
      if (ball && level.ballReleased && ball.x > BRIDGE_FLAG.x && ball.y < GROUND_Y - 20) {
        level.winTimer += dt;
        if (level.winTimer > 0.6) winLevel('The ball crossed! Bridge holds!');
      }
    } else if (level.levelId === 'tower') {
      const top = physics.bodies.find(
        (b) => !b.isStatic && !b.isScenery && b.y < TOWER_LINE_Y,
      );
      if (top) {
        level.winTimer += dt;
        if (level.winTimer > TOWER_HOLD_SECONDS) winLevel('Tower past the line — held!');
      } else {
        level.winTimer = 0;
      }
    } else if (level.levelId === 'knockdown') {
      let down = 0;
      for (const t of level.targets) {
        if (targetIsDown(t)) down++;
      }
      if (down > level.targetsDown) {
        level.score += (down - level.targetsDown) * 100;
        level.targetsDown = down;
        level.message = `${down} of ${level.targets.length} targets down!`;
        level.messageTimer = 2;
      }
      if (level.targets.length > 0 && down === level.targets.length) {
        winLevel('Every target down!');
      }
    }
    if (level.messageTimer > 0) level.messageTimer -= dt;
  }

  function winLevel(message) {
    level.won = true;
    level.score += 500;
    level.message = message;
    level.messageTimer = 5;
    pendingEvents |= EVENT_WIN;
    const colors = ['#ff5a7a', '#ffd94d', '#7ec8f2', '#7fd08a', '#c9a2ff'];
    for (let i = 0; i < 90; i++) {
      particles.push(makeParticle(
        random.range(200, WORLD_WIDTH - 200), random.range(60, 220),
        random.range(-160, 160), random.range(-40, 120),
        random.range(1.2, 2.2), random.range(3, 7),
        random.pick(colors),
        0.25,
      ));
    }
  }

  function addScore(points) {
    level.score += points;
  }

  /** Place a part; enforces the level's budgets (planks, bombs, balls). */
  function placePart(kind, x, y, angle = 0, opts = {}) {
    if (level.levelId === 'bridge' && kind === 'plank') {
      if (level.planksUsed >= level.plankBudget) {
        level.message = 'Out of planks!';
        level.messageTimer = 1.5;
        return null;
      }
      level.planksUsed++;
    }
    if (level.levelId === 'knockdown' && kind === 'bomb') {
      if (level.bombsLeft <= 0) {
        level.message = 'Out of bombs!';
        level.messageTimer = 1.5;
        return null;
      }
      level.bombsLeft--;
    }
    if (level.levelId === 'knockdown' && kind === 'ball') {
      if (level.ballsLeft <= 0) {
        level.message = 'Out of balls!';
        level.messageTimer = 1.5;
        return null;
      }
      level.ballsLeft--;
    }
    const body = spawnPart(kind, x, y, angle, opts);
    if (body === null) return null;
    physics.addBody(body);
    pendingEvents |= EVENT_PLACE;
    return body;
  }

  function addSpring(a, aLocal, b, bLocal) {
    const pa = localToWorld(a, aLocal.x, aLocal.y);
    const pb = localToWorld(b, bLocal.x, bLocal.y);
    const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    return physics.addConstraint({
      type: 'spring', a, b, ax: aLocal.x, ay: aLocal.y, bx: bLocal.x, by: bLocal.y,
      rest: Math.max(rest, 20), k: 900, damping: 12,
    });
  }

  function addRope(a, aLocal, b, bLocal) {
    const pa = localToWorld(a, aLocal.x, aLocal.y);
    const pb = localToWorld(b, bLocal.x, bLocal.y);
    const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    return physics.addConstraint({
      type: 'rope', a, b, ax: aLocal.x, ay: aLocal.y, bx: bLocal.x, by: bLocal.y,
      maxLen: Math.max(len, 20),
    });
  }

  /** A static pin at (x, y) for ropes and springs to hang from. */
  function addPin(x, y) {
    const pin = spawnPart('pin', x, y);
    physics.addBody(pin);
    return pin;
  }

  function bodyAt(x, y) {
    for (let i = physics.bodies.length - 1; i >= 0; i--) {
      const body = physics.bodies[i];
      if (body.isScenery) continue;
      if (body.type === 'circle') {
        if (Math.hypot(x - body.x, y - body.y) <= body.radius + 4) return body;
      } else {
        const local = worldToLocal(body, x, y);
        if (Math.abs(local.x) <= body.hw + 4 && Math.abs(local.y) <= body.hh + 4) return body;
      }
    }
    return null;
  }

  function removeBody(body) {
    physics.removeBody(body);
  }

  function clearDynamic() {
    for (const body of [...physics.bodies]) {
      if (!body.isStatic && !body.isScenery) physics.removeBody(body);
    }
    for (const c of [...physics.constraints]) physics.removeConstraint(c);
    particles = [];
    if (level.levelId === 'bridge') {
      level.ball = buildBridgeBall(physics);
      level.ballReleased = false;
      level.planksUsed = 0;
    }
    if (level.levelId === 'knockdown') {
      level.targets = buildCastle(physics);
      level.targetsDown = 0;
      level.bombsLeft = 3;
      level.ballsLeft = 5;
    }
    level.won = false;
    level.winTimer = 0;
  }

  function releaseBridgeBall() {
    if (level.levelId !== 'bridge' || level.ballReleased) return;
    level.ballReleased = true;
    if (level.ball) {
      level.ball.vx = 540;
      level.ball.vy = -40;
    }
  }

  function state() {
    return {
      physics,
      level,
      particles,
      shake,
      slowmo,
      setSlowmo(value) {
        slowmo = value;
      },
      lastThud,
    };
  }

  reset('free');
  return {
    reset, step, state, placePart, addSpring, addRope, addPin, bodyAt,
    removeBody, clearDynamic, releaseBridgeBall, addScore, explodeBomb,
    STEP,
  };
}
