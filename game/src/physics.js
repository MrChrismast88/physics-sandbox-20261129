// physics.js — Bridgewright's verlet physics core.
//
// One job: move points under gravity, hold them together with distance
// constraints, and keep them out of solid ground. No rendering, no input,
// no level knowledge lives here — only numbers in, numbers out.

export const GRAVITY = 0.35;
export const CONSTRAINT_PASSES = 40;

export function makeParticle(x, y, radius, pinned = false) {
  return {
    x, y, px: x, py: y, radius,
    pinned,
    invMass: pinned ? 0 : 1,
    // Debris flag: a snapped beam end that no longer belongs to a structure.
    debris: false,
    // Visual tint id so the renderer can colour a particle's owner part.
    tint: 0,
  };
}

export function makeConstraint(a, b, kind, breakStrain = Infinity) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b, kind, // 'beam' | 'plank' | 'rope' | 'brace'
    rest: Math.hypot(dx, dy),
    breakStrain,
    broken: false,
  };
}

// One verlet step: gravity + damping, then constraint relaxation passes.
export function stepParticles(particles, dt = 1) {
  for (const p of particles) {
    if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
    const vx = (p.x - p.px) * 0.995;
    const vy = (p.y - p.py) * 0.995;
    p.px = p.x; p.py = p.y;
    p.x += vx;
    p.y += vy + GRAVITY * dt * dt;
  }
}

export function relaxConstraints(constraints, onSnap) {
  for (let pass = 0; pass < CONSTRAINT_PASSES; pass++) {
    for (const c of constraints) {
      if (c.broken) continue;
      const { a, b } = c;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      // Ropes only pull when stretched; they never push two points apart.
      if (c.kind === 'rope' && dist <= c.rest) continue;
      const strain = dist / c.rest;
      if (strain > c.breakStrain) {
        c.broken = true;
        a.debris = true; b.debris = true;
        if (onSnap) onSnap(c, strain);
        continue;
      }
      const diff = (dist - c.rest) / dist;
      const wSum = a.invMass + b.invMass;
      if (wSum === 0) continue;
      const aShare = a.invMass / wSum;
      const bShare = b.invMass / wSum;
      // Beams and planks are stiff; ropes settle a little softer.
      const stiffness = c.kind === 'rope' ? 0.9 : 1;
      const ox = dx * diff * stiffness;
      const oy = dy * diff * stiffness;
      a.x += ox * aShare; a.y += oy * aShare;
      b.x -= ox * bShare; b.y -= oy * bShare;
    }
  }
}

// Keep every particle out of solid axis-aligned ground rectangles and
// inside the world walls. Returns how many contacts were resolved.
export function collideWithGround(particles, grounds, worldWidth, worldHeight) {
  let contacts = 0;
  for (const p of particles) {
    if (p.pinned) continue;
    if (p.x < p.radius) { p.x = p.radius; contacts++; }
    if (p.x > worldWidth - p.radius) { p.x = worldWidth - p.radius; contacts++; }
    if (p.y > worldHeight - p.radius) {
      p.y = worldHeight - p.radius;
      // A little bounce off the floor keeps balls lively.
      p.py = p.y + (p.y - p.py) * 0.35;
      contacts++;
    }
    for (const g of grounds) {
      if (p.x > g.x - p.radius && p.x < g.x + g.w + p.radius &&
          p.y > g.y - p.radius && p.y < g.y + g.h + p.radius) {
        // Push out along the shallowest penetration axis.
        const pushLeft = p.x - (g.x - p.radius);
        const pushRight = (g.x + g.w + p.radius) - p.x;
        const pushUp = p.y - (g.y - p.radius);
        const pushDown = (g.y + g.h + p.radius) - p.y;
        const min = Math.min(pushLeft, pushRight, pushUp, pushDown);
        if (min === pushUp) { p.y = g.y - p.radius; p.py = p.y + (p.y - p.py) * 0.3; }
        else if (min === pushDown) { p.y = g.y + g.h + p.radius; }
        else if (min === pushLeft) { p.x = g.x - p.radius; }
        else { p.x = g.x + g.w + p.radius; }
        contacts++;
      }
    }
  }
  return contacts;
}

// Push overlapping free particles apart (ball vs ball, ball vs beam ends).
// The test ball (tint 5) is exempt from particle bumps against beam,
// plank and anchor particles: it rolls on those parts as smooth segments
// (see collideBallWithSegments), and a point bump would stop it dead.
export function collideParticles(particles) {
  for (let i = 0; i < particles.length; i++) {
    const a = particles[i];
    for (let j = i + 1; j < particles.length; j++) {
      const b = particles[j];
      if (isBallBumpPair(a, b)) continue;
      const minDist = a.radius + b.radius;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const overlap = (minDist - dist) / dist;
      const wSum = a.invMass + b.invMass;
      if (wSum === 0) continue;
      const aShare = a.invMass / wSum;
      const bShare = b.invMass / wSum;
      a.x -= dx * overlap * aShare; a.y -= dy * overlap * aShare;
      b.x += dx * overlap * bShare; b.y += dy * overlap * bShare;
    }
  }
}

function isBallBumpPair(a, b) {
  const ball = a.tint === 5 ? a : b.tint === 5 ? b : null;
  if (!ball) return false;
  const other = ball === a ? b : a;
  return other.tint === 1 || other.tint === 2 || other.tint === 9;
}

// Roll a ball along beam and plank segments as if they were smooth rails:
// the closest point on each segment pushes the ball out along the
// segment's normal, so a deck of chained particles rides like one surface.
export function collideBallWithSegments(ball, constraints) {
  if (!ball) return;
  for (const c of constraints) {
    if (c.broken) continue;
    if (c.kind !== 'beam' && c.kind !== 'plank') continue;
    const dx = c.b.x - c.a.x;
    const dy = c.b.y - c.a.y;
    const lenSq = dx * dx + dy * dy || 0.0001;
    let t = ((ball.x - c.a.x) * dx + (ball.y - c.a.y) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = c.a.x + dx * t;
    const cy = c.a.y + dy * t;
    const ox = ball.x - cx;
    const oy = ball.y - cy;
    const dist = Math.hypot(ox, oy);
    if (dist >= ball.radius || dist === 0) continue;
    const push = (ball.radius - dist) / dist;
    const nx = ox / dist;
    const ny = oy / dist;
    // Push the ball out along the segment's normal — and move its previous
    // position by the same amount, so the contact does not eat the ball's
    // rolling speed. Without this a deck entrance (a beam sitting at the
    // ball's own height) stalls the ball dead; with it the ball ratchets
    // up the small step and rolls on.
    ball.x += ox * push;
    ball.y += oy * push;
    ball.px += ox * push;
    ball.py += oy * push;
    // A ball resting on a nearly flat beam would otherwise stockpile
    // falling speed (gravity adds every step while the push holds its
    // place) and tunnel through the beam in a single step. When the
    // surface normal points mostly up — the ball is rolling along the
    // beam, not climbing a bump — drop the velocity driving into the
    // surface and keep the rolling speed.
    if (ny < -0.7) {
      const vx = ball.x - ball.px;
      const vy = ball.y - ball.py;
      const vn = vx * nx + vy * ny;
      if (vn < 0) {
        ball.px = ball.x - (vx - vn * nx);
        ball.py = ball.y - (vy - vn * ny);
      }
    }
  }
}

export function removeBrokenConstraints(constraints) {
  return constraints.filter((c) => !c.broken);
}
