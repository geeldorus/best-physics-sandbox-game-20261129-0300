// A small custom 2D rigid-body engine: circles and boxes, gravity, friction,
// restitution, springs and ropes, solved with sequential impulses in substeps.
// No library, no engine vendored: every line here is the game's own.
import { GRAVITY, MAX_SPEED, AIR_DRAG, ANGULAR_DRAG } from './config.js';

const SUBSTEPS = 3;
const ITERATIONS = 10;
const CORRECTION = 0.4;
const SLOP = 0.5;

let nextBodyId = 1;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function bodyDefaults(opts) {
  return {
    type: 'circle',
    x: 0, y: 0, angle: 0,
    vx: 0, vy: 0, angVel: 0,
    restitution: 0.2, friction: 0.5,
    material: 'wood',
    isStatic: false,
    radius: 20,
    hw: 35, hh: 35,
    ...opts,
  };
}

/** A circle body. `density` scales mass with area; static bodies have infinite mass. */
export function makeCircle(x, y, radius, opts = {}) {
  const density = opts.density ?? 0.0012;
  const mass = opts.isStatic ? 0 : density * Math.PI * radius * radius;
  const body = {
    ...bodyDefaults({ ...opts, type: 'circle', x, y, radius }),
    id: nextBodyId++,
    mass,
    invMass: mass > 0 ? 1 / mass : 0,
    inertia: mass > 0 ? 0.5 * mass * radius * radius : 0,
  };
  body.invInertia = body.inertia > 0 ? 1 / body.inertia : 0;
  return body;
}

/** A box body, `w` by `h`, at `angle` radians. */
export function makeBox(x, y, w, h, angle = 0, opts = {}) {
  const density = opts.density ?? 0.001;
  const mass = opts.isStatic ? 0 : density * w * h;
  const body = {
    ...bodyDefaults({ ...opts, type: 'box', x, y, angle, hw: w / 2, hh: h / 2 }),
    id: nextBodyId++,
    mass,
    invMass: mass > 0 ? 1 / mass : 0,
    inertia: mass > 0 ? (mass * (w * w + h * h)) / 12 : 0,
  };
  body.invInertia = body.inertia > 0 ? 1 / body.inertia : 0;
  return body;
}

/** A static box (ground, cliffs, platforms): infinite mass, never moves. */
export function makeStaticBox(x, y, w, h, angle = 0, opts = {}) {
  return makeBox(x, y, w, h, angle, { ...opts, isStatic: true });
}

/** World point of a body's local offset (rotated by the body's angle). */
export function localToWorld(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

/** Local offset of a world point, in the body's frame. */
export function worldToLocal(body, wx, wy) {
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const dx = wx - body.x;
  const dy = wy - body.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

// ---- collision: each test returns null, or { px, py, nx, ny, depth } ----

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const sum = a.radius + b.radius;
  if (distSq >= sum * sum || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  return {
    px: a.x + (dx / dist) * a.radius,
    py: a.y + (dy / dist) * a.radius,
    nx: dx / dist, ny: dy / dist,
    depth: sum - dist,
  };
}

function circleBox(circle, box) {
  const local = worldToLocal(box, circle.x, circle.y);
  const cx = clamp(local.x, -box.hw, box.hw);
  const cy = clamp(local.y, -box.hh, box.hh);
  let dx = local.x - cx;
  let dy = local.y - cy;
  const distSq = dx * dx + dy * dy;
  if (distSq >= circle.radius * circle.radius) return null;
  let nx;
  let ny;
  let depth;
  if (distSq > 1e-9) {
    const dist = Math.sqrt(distSq);
    nx = dx / dist;
    ny = dy / dist;
    depth = circle.radius - dist;
  } else {
    // Centre inside the box: push out along the least-penetration face.
    const px = box.hw - Math.abs(local.x);
    const py = box.hh - Math.abs(local.y);
    if (px < py) {
      nx = local.x >= 0 ? 1 : -1;
      ny = 0;
      depth = circle.radius + px;
    } else {
      nx = 0;
      ny = local.y >= 0 ? 1 : -1;
      depth = circle.radius + py;
    }
  }
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  const wnX = nx * c - ny * s;
  const wnY = nx * s + ny * c;
  const closest = localToWorld(box, cx, cy);
  return { px: closest.x, py: closest.y, nx: wnX, ny: wnY, depth };
}

function boxVertices(box) {
  const { hw, hh } = box;
  return [
    localToWorld(box, -hw, -hh),
    localToWorld(box, hw, -hh),
    localToWorld(box, hw, hh),
    localToWorld(box, -hw, hh),
  ];
}

function boxAxes(box) {
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  return [
    { x: c, y: s },
    { x: -s, y: c },
  ];
}

/** Least penetration of `inc` into `ref` along one of `ref`'s face axes (Box2D-lite). */
function axisLeastPenetration(ref, inc) {
  const refVerts = boxVertices(ref);
  const incVerts = boxVertices(inc);
  let bestSeparation = -Infinity;
  let bestIndex = 0;
  for (let i = 0; i < 2; i++) {
    const axis = boxAxes(ref)[i];
    // Project both boxes onto the axis; the separation is the gap between spans.
    let minRef = Infinity;
    let maxRef = -Infinity;
    for (const v of refVerts) {
      const d = v.x * axis.x + v.y * axis.y;
      if (d < minRef) minRef = d;
      if (d > maxRef) maxRef = d;
    }
    let minI = Infinity;
    let maxI = -Infinity;
    for (const v of incVerts) {
      const d = v.x * axis.x + v.y * axis.y;
      if (d < minI) minI = d;
      if (d > maxI) maxI = d;
    }
    const sep = Math.max(minRef - maxI, minI - maxRef);
    if (sep > bestSeparation) {
      bestSeparation = sep;
      bestIndex = i;
    }
  }
  return { separation: bestSeparation, faceIndex: bestIndex };
}

function incidentFace(ref, inc, normal) {
  // The incident face is the one whose outward normal is most opposed to `normal`:
  // the incident axis most parallel to the reference face normal.
  const incAxes = boxAxes(inc);
  let best = 0;
  let bestDot = -Infinity;
  for (let i = 0; i < 2; i++) {
    const dot = Math.abs(normal.x * incAxes[i].x + normal.y * incAxes[i].y);
    if (dot > bestDot) {
      bestDot = dot;
      best = i;
    }
  }
  const verts = boxVertices(inc);
  // The face whose outward normal is most opposed to ref's normal.
  const faceVerts = [];
  const axis = incAxes[best];
  const centre = { x: inc.x, y: inc.y };
  const half = best === 0 ? inc.hw : inc.hh;
  const sign = (normal.x * axis.x + normal.y * axis.y) > 0 ? -1 : 1;
  for (const v of verts) {
    const d = (v.x - centre.x) * axis.x + (v.y - centre.y) * axis.y;
    if (Math.abs(d - sign * half) < 0.01) faceVerts.push(v);
  }
  return faceVerts.length === 2 ? faceVerts : [verts[0], verts[1]];
}

function clipSegment(points, nx, ny, offset) {
  const out = [];
  const d0 = points[0].x * nx + points[0].y * ny - offset;
  const d1 = points[1].x * nx + points[1].y * ny - offset;
  if (d0 <= 0) out.push(points[0]);
  if (d1 <= 0) out.push(points[1]);
  if (d0 * d1 < 0) {
    const t = d0 / (d0 - d1);
    out.push({
      x: points[0].x + (points[1].x - points[0].x) * t,
      y: points[0].y + (points[1].y - points[0].y) * t,
    });
  }
  return out;
}

function boxBox(a, b) {
  const ab = axisLeastPenetration(a, b);
  if (ab.separation > 0) return null;
  const ba = axisLeastPenetration(b, a);
  if (ba.separation > 0) return null;
  // Reference face: the deeper penetration wins.
  let ref;
  let inc;
  let refFace;
  let flip;
  if (ba.separation > ab.separation) {
    ref = b;
    inc = a;
    refFace = ba.faceIndex;
    flip = true;
  } else {
    ref = a;
    inc = b;
    refFace = ab.faceIndex;
    flip = false;
  }
  const refAxes = boxAxes(ref);
  let normal = refAxes[refFace];
  // The reference face is the one facing the incident box: flip the axis
  // normal when the incident box sits on the negative side of the axis,
  // otherwise contacts push the box INTO the reference box.
  const toIncX = inc.x - ref.x;
  const toIncY = inc.y - ref.y;
  if (toIncX * normal.x + toIncY * normal.y < 0) {
    normal = { x: -normal.x, y: -normal.y };
  }
  const tangent = { x: -normal.y, y: normal.x };
  const refCentre = { x: ref.x, y: ref.y };
  const half = refFace === 0 ? ref.hw : ref.hh;
  // Clip the incident face to the reference face's side planes.
  let clipped = incidentFace(ref, inc, normal);
  if (clipped.length < 2) return null;
  const sideOffset = refCentre.x * tangent.x + refCentre.y * tangent.y;
  const sideHalf = refFace === 0 ? ref.hh : ref.hw;
  clipped = clipSegment(clipped, tangent.x, tangent.y, sideOffset + sideHalf);
  if (clipped.length < 2) return null;
  clipped = clipSegment(clipped, -tangent.x, -tangent.y, -(sideOffset - sideHalf));
  if (clipped.length < 2) return null;
  // Keep points below the reference face, and build the contact from the deepest.
  const faceOffset = refCentre.x * normal.x + refCentre.y * normal.y + half;
  let deepest = null;
  let deepestSep = Infinity;
  for (const p of clipped) {
    const sep = p.x * normal.x + p.y * normal.y - faceOffset;
    if (sep < deepestSep) {
      deepestSep = sep;
      deepest = p;
    }
  }
  if (deepest === null || deepestSep > 0) return null;
  const nx = flip ? -normal.x : normal.x;
  const ny = flip ? -normal.y : normal.y;
  return { px: deepest.x, py: deepest.y, nx, ny, depth: -deepestSep };
}

function collide(a, b) {
  if (a.type === 'circle' && b.type === 'circle') return circleCircle(a, b);
  if (a.type === 'circle' && b.type === 'box') {
    const hit = circleBox(a, b);
    return hit === null ? null : { ...hit, nx: -hit.nx, ny: -hit.ny };
  }
  if (a.type === 'box' && b.type === 'circle') return circleBox(b, a);
  return boxBox(a, b);
}

// ---- the engine ----

export function createPhysics(onImpact) {
  const bodies = [];
  const constraints = [];

  function addBody(body) {
    bodies.push(body);
    return body;
  }

  function removeBody(body) {
    const index = bodies.indexOf(body);
    if (index !== -1) bodies.splice(index, 1);
    for (let i = constraints.length - 1; i >= 0; i--) {
      if (constraints[i].a === body || constraints[i].b === body) constraints.splice(i, 1);
    }
  }

  function addConstraint(constraint) {
    constraints.push(constraint);
    return constraint;
  }

  function removeConstraint(constraint) {
    const index = constraints.indexOf(constraint);
    if (index !== -1) constraints.splice(index, 1);
  }

  /** Radial blast: push every body inside `radius` away from (x, y). */
  function explode(x, y, radius, power) {
    for (const body of bodies) {
      if (body.isStatic || body.invMass === 0) continue;
      const dx = body.x - x;
      const dy = body.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius + 40) continue;
      const falloff = 1 - clamp(dist / radius, 0, 1);
      const push = power * falloff;
      const nx = dist > 0.01 ? dx / dist : 0;
      const ny = dist > 0.01 ? dy / dist : -1;
      body.vx += nx * push * body.invMass * 60;
      body.vy += ny * push * body.invMass * 60 - 180 * falloff;
      body.angVel += (Math.random() - 0.5) * 6 * falloff;
    }
  }

  function applySpringForce(c, dt) {
    const pa = localToWorld(c.a, c.ax, c.ay);
    const pb = localToWorld(c.b, c.bx, c.by);
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.01) return;
    const nx = dx / len;
    const ny = dy / len;
    const relVel =
      (c.b.vx + -c.b.angVel * (pb.y - c.b.y) - (c.a.vx + -c.a.angVel * (pa.y - c.a.y))) * nx +
      (c.b.vy + c.b.angVel * (pb.x - c.b.x) - (c.a.vy + c.a.angVel * (pa.x - c.a.x))) * ny;
    const stretch = len - c.rest;
    const force = -c.k * stretch - c.damping * relVel;
    const ix = nx * force * dt;
    const iy = ny * force * dt;
    if (c.a.invMass > 0) {
      c.a.vx -= ix * c.a.invMass;
      c.a.vy -= iy * c.a.invMass;
      c.a.angVel -= c.a.invInertia * ((pa.x - c.a.x) * iy - (pa.y - c.a.y) * ix);
    }
    if (c.b.invMass > 0) {
      c.b.vx += ix * c.b.invMass;
      c.b.vy += iy * c.b.invMass;
      c.b.angVel += c.b.invInertia * ((pb.x - c.b.x) * iy - (pb.y - c.b.y) * ix);
    }
  }

  /** Rope: a distance limit between two attachment points. Solved as a
   * velocity constraint with a Baumgarte bias, with the impulse applied AT
   * the attachment points (linear + angular), like a contact. Applying the
   * correction at the body centre instead lets a loaded rope spin the body
   * and sink forever: gravity keeps adding velocity that nothing removes. */
  function solveRope(c, dt) {
    const pa = localToWorld(c.a, c.ax, c.ay);
    const pb = localToWorld(c.b, c.bx, c.by);
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.01) return;
    const nx = dx / len;
    const ny = dy / len;
    const stretch = len - c.maxLen;
    const raX = pa.x - c.a.x;
    const raY = pa.y - c.a.y;
    const rbX = pb.x - c.b.x;
    const rbY = pb.y - c.b.y;
    const vaX = c.a.vx - c.a.angVel * raY;
    const vaY = c.a.vy + c.a.angVel * raX;
    const vbX = c.b.vx - c.b.angVel * rbY;
    const vbY = c.b.vy + c.b.angVel * rbX;
    const relVel = (vbX - vaX) * nx + (vbY - vaY) * ny;
    if (stretch <= 0 && relVel <= 0) return;
    const bias = stretch > 0 ? (0.2 * stretch) / dt : 0;
    const raCn = raX * ny - raY * nx;
    const rbCn = rbX * ny - rbY * nx;
    const massSum =
      c.a.invMass + c.b.invMass + c.a.invInertia * raCn * raCn + c.b.invInertia * rbCn * rbCn;
    if (massSum === 0) return;
    // Rope pulls only: clamp the impulse to non-negative.
    const j = Math.max((relVel + bias) / massSum, 0);
    const ix = nx * j;
    const iy = ny * j;
    if (c.a.invMass > 0) {
      c.a.vx += ix * c.a.invMass;
      c.a.vy += iy * c.a.invMass;
      c.a.angVel += c.a.invInertia * (raX * iy - raY * ix);
    }
    if (c.b.invMass > 0) {
      c.b.vx -= ix * c.b.invMass;
      c.b.vy -= iy * c.b.invMass;
      c.b.angVel -= c.b.invInertia * (rbX * iy - rbY * ix);
    }
  }

  function solveContact(contact, dt) {
    const { a, b, px, py, nx, ny, depth } = contact;
    const raX = px - a.x;
    const raY = py - a.y;
    const rbX = px - b.x;
    const rbY = py - b.y;
    const vaX = a.vx - a.angVel * raY;
    const vaY = a.vy + a.angVel * raX;
    const vbX = b.vx - b.angVel * rbY;
    const vbY = b.vy + b.angVel * rbX;
    const rvX = vbX - vaX;
    const rvY = vbY - vaY;
    const velAlong = rvX * nx + rvY * ny;
    const restitution = Math.min(a.restitution, b.restitution);
    const bias = velAlong < -1 ? -restitution * velAlong : 0;
    const raCn = raX * ny - raY * nx;
    const rbCn = rbX * ny - rbY * nx;
    const massSum =
      a.invMass + b.invMass + a.invInertia * raCn * raCn + b.invInertia * rbCn * rbCn;
    if (massSum === 0) return;
    let jn = (-(velAlong - bias) / massSum);
    const oldJn = contact.jn;
    contact.jn = Math.max(oldJn + jn, 0);
    jn = contact.jn - oldJn;
    const ix = nx * jn;
    const iy = ny * jn;
    a.vx -= ix * a.invMass;
    a.vy -= iy * a.invMass;
    a.angVel -= a.invInertia * (raX * iy - raY * ix);
    b.vx += ix * b.invMass;
    b.vy += iy * b.invMass;
    b.angVel += b.invInertia * (rbX * iy - rbY * ix);
    // Friction, along the tangent.
    const tx = -ny;
    const ty = nx;
    const vtX = vbX - (a.vx - a.angVel * raY);
    const vtY = vbY - (a.vy + a.angVel * raX);
    const velTangent = vtX * tx + vtY * ty;
    const raCt = raX * ty - raY * tx;
    const rbCt = rbX * ty - rbY * tx;
    const massT =
      a.invMass + b.invMass + a.invInertia * raCt * raCt + b.invInertia * rbCt * rbCt;
    if (massT === 0) return;
    const friction = Math.sqrt(a.friction * b.friction);
    let jt = -velTangent / massT;
    const maxFriction = friction * contact.jn;
    const oldJt = contact.jt;
    contact.jt = clamp(oldJt + jt, -maxFriction, maxFriction);
    jt = contact.jt - oldJt;
    const fx = tx * jt;
    const fy = ty * jt;
    a.vx -= fx * a.invMass;
    a.vy -= fy * a.invMass;
    a.angVel -= a.invInertia * (raX * fy - raY * fx);
    b.vx += fx * b.invMass;
    b.vy += fy * b.invMass;
    b.angVel += b.invInertia * (rbX * fy - rbY * fx);
    void dt;
  }

  function stepSub(dt) {
    for (const body of bodies) {
      if (body.isStatic) continue;
      body.vy += GRAVITY * dt;
      const drag = Math.exp(-AIR_DRAG * dt);
      body.vx *= drag;
      body.vy *= drag;
      body.angVel *= Math.exp(-ANGULAR_DRAG * dt);
      const speed = Math.hypot(body.vx, body.vy);
      if (speed > MAX_SPEED) {
        body.vx *= MAX_SPEED / speed;
        body.vy *= MAX_SPEED / speed;
      }
    }
    for (const c of constraints) {
      if (c.type === 'spring') applySpringForce(c, dt);
      if (c.type === 'grab') {
        const p = localToWorld(c.body, c.lx, c.ly);
        const dx = c.tx - p.x;
        const dy = c.ty - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.01) {
          const pull = Math.min(dist * c.k * dt, 900);
          c.body.vx += (dx / dist) * pull * c.body.invMass * 60 * dt * 10;
          c.body.vy += (dy / dist) * pull * c.body.invMass * 60 * dt * 10;
        }
      }
    }
    for (const body of bodies) {
      if (body.isStatic) continue;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.angle += body.angVel * dt;
    }
    // Contacts, then impulses, then positional correction.
    const contacts = [];
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        if (a.invMass === 0 && b.invMass === 0) continue;
        if (a.isStatic && b.isStatic) continue;
        const hit = collide(a, b);
        if (hit === null) continue;
        contacts.push({ a, b, ...hit, jn: 0, jt: 0 });
      }
    }
    for (let iter = 0; iter < ITERATIONS; iter++) {
      for (const contact of contacts) solveContact(contact, dt);
    }
    for (const contact of contacts) {
      const { a, b, nx, ny, depth } = contact;
      const totalInv = a.invMass + b.invMass;
      if (totalInv === 0) continue;
      const push = Math.max(depth - SLOP, 0) * CORRECTION / totalInv;
      a.x -= nx * push * a.invMass;
      a.y -= ny * push * a.invMass;
      b.x += nx * push * b.invMass;
      b.y += ny * push * b.invMass;
      if (onImpact) {
        const impact = Math.abs(
          (b.vx - a.vx) * nx + (b.vy - a.vy) * ny,
        );
        if (impact > 120) onImpact(a, b, impact, contact.px, contact.py);
      }
    }
    for (let iter = 0; iter < 3; iter++) {
      for (const c of constraints) {
        if (c.type === 'rope') solveRope(c, dt);
      }
    }
  }

  function step(dt) {
    const sub = dt / SUBSTEPS;
    for (let i = 0; i < SUBSTEPS; i++) stepSub(sub);
  }

  return { bodies, constraints, addBody, removeBody, addConstraint, removeConstraint, explode, step };
}
