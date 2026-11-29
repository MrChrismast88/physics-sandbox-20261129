// world.js — Bridgewright's buildable world.
//
// One job: own the simulation state — particles, constraints, parts the
// player built, the rolling ball and the goal — and turn level data plus
// player actions into that state. Physics steps live in physics.js.

import {
  makeParticle, makeConstraint, stepParticles, relaxConstraints,
  collideWithGround, collideParticles, collideBallWithSegments,
} from './physics.js';
import { WORLD_WIDTH, WORLD_HEIGHT } from './levels.js';

export const PART_COST = { beam: 1, plank: 2, rope: 1, ball: 1 };
export const BEAM_BREAK_STRAIN = 1.45;
export const PLANK_BREAK_STRAIN = 1.55;

export function createWorld(level) {
  const world = {
    level,
    particles: [],
    constraints: [],
    parts: [],          // { kind, particleIds, label } for scoring + erasing
    anchors: [],        // pinned particles placed on the level's bolts
    ball: null,         // the rolling test ball particle
    ballReleased: false,
    ballAtGoal: false,
    snaps: 0,           // beams broken so far — the collapse counter
    contacts: 0,
    time: 0,
    partsUsed: 0,
  };
  for (const a of level.anchors) {
    const p = makeParticle(a.x, a.y, 6, true);
    p.tint = 9;
    world.anchors.push(p);
    world.particles.push(p);
  }
  return world;
}

function nearestParticle(world, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const p of world.particles) {
    if (p.pinned && p.tint === 9) {
      // Anchor bolts are always valid snap targets.
    } else if (p.debris) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) { best = p; bestDist = d; }
  }
  return best;
}

function endpointParticle(world, x, y) {
  const snapped = nearestParticle(world, x, y, 26);
  if (snapped) return snapped;
  const p = makeParticle(x, y, 5);
  p.tint = 1;
  world.particles.push(p);
  return p;
}

export function addBeam(world, x1, y1, x2, y2, breakStrain = BEAM_BREAK_STRAIN) {
  const a = endpointParticle(world, x1, y1);
  const b = endpointParticle(world, x2, y2);
  if (a === b) return null;
  const total = Math.hypot(b.x - a.x, b.y - a.y);
  if (total < 24) return null;
  // A beam is a chain of short segments, not one long stick: the rolling
  // ball needs support along the whole span, and a long beam should sag
  // and snap in the middle, not at its ends. Segments stay long (80px):
  // the ball rides the segment lines, so fewer links means less sag.
  const steps = Math.max(1, Math.round(total / 80));
  const points = [a];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const p = makeParticle(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 5);
    p.tint = 1;
    world.particles.push(p);
    points.push(p);
  }
  points.push(b);
  const links = [];
  for (let i = 0; i < points.length - 1; i++) {
    const c = makeConstraint(points[i], points[i + 1], 'beam', breakStrain);
    world.constraints.push(c);
    links.push(c);
  }
  world.parts.push({ kind: 'beam', constraints: links, label: 'Beam' });
  world.partsUsed += PART_COST.beam;
  return links;
}

export function addPlank(world, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 40) return null;
  const nx = -dy / len * 9;
  const ny = dx / len * 9;
  const corners = [
    makeParticle(x1 + nx, y1 + ny, 5),
    makeParticle(x2 + nx, y2 + ny, 5),
    makeParticle(x2 - nx, y2 - ny, 5),
    makeParticle(x1 - nx, y1 - ny, 5),
  ];
  for (const p of corners) { p.tint = 2; world.particles.push(p); }
  // Mid-edge beads so a rolling ball can ride the plank's face instead of
  // falling through its middle.
  const midTop = [1, 2].map((i) => {
    const t = i / 3;
    const p = makeParticle(corners[0].x + (corners[1].x - corners[0].x) * t,
      corners[0].y + (corners[1].y - corners[0].y) * t, 5);
    p.tint = 2; world.particles.push(p); return p;
  });
  const midBottom = [1, 2].map((i) => {
    const t = i / 3;
    const p = makeParticle(corners[3].x + (corners[2].x - corners[3].x) * t,
      corners[3].y + (corners[2].y - corners[3].y) * t, 5);
    p.tint = 2; world.particles.push(p); return p;
  });
  const topChain = [corners[0], ...midTop, corners[1]];
  const bottomChain = [corners[3], ...midBottom, corners[2]];
  const edges = [];
  for (let i = 0; i < topChain.length - 1; i++) edges.push(makeConstraint(topChain[i], topChain[i + 1], 'plank', PLANK_BREAK_STRAIN));
  for (let i = 0; i < bottomChain.length - 1; i++) edges.push(makeConstraint(bottomChain[i], bottomChain[i + 1], 'plank', PLANK_BREAK_STRAIN));
  for (let i = 0; i < 3; i++) edges.push(makeConstraint(topChain[i], bottomChain[i], 'plank', PLANK_BREAK_STRAIN));
  edges.push(makeConstraint(corners[0], corners[2], 'plank', PLANK_BREAK_STRAIN));
  edges.push(makeConstraint(corners[1], corners[3], 'plank', PLANK_BREAK_STRAIN));
  for (const c of edges) world.constraints.push(c);
  world.parts.push({ kind: 'plank', constraints: edges, corners, label: 'Plank' });
  world.partsUsed += PART_COST.plank;
  return edges;
}

export function addRope(world, x1, y1, x2, y2) {
  const a = endpointParticle(world, x1, y1);
  const b = endpointParticle(world, x2, y2);
  if (a === b) return null;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 24) return null;
  // A rope sags: chain it through two loose middle beads.
  const beads = [a];
  for (let i = 1; i <= 2; i++) {
    const t = i / 3;
    const p = makeParticle(
      a.x + (b.x - a.x) * t,
      a.y + (b.y - a.y) * t + 18 * Math.sin(t * Math.PI),
      4,
    );
    p.tint = 3;
    world.particles.push(p);
    beads.push(p);
  }
  beads.push(b);
  const links = [];
  for (let i = 0; i < beads.length - 1; i++) {
    const c = makeConstraint(beads[i], beads[i + 1], 'rope', Infinity);
    world.constraints.push(c);
    links.push(c);
  }
  world.parts.push({ kind: 'rope', constraints: links, label: 'Rope' });
  world.partsUsed += PART_COST.rope;
  return links;
}

export function addBall(world, x, y, radius = 13) {
  const p = makeParticle(x, y, radius);
  p.tint = 4;
  world.particles.push(p);
  world.parts.push({ kind: 'ball', particle: p, label: 'Ball' });
  world.partsUsed += PART_COST.ball;
  return p;
}

export function releaseTestBall(world) {
  if (world.ball) return world.ball;
  const s = world.level.start;
  const p = makeParticle(s.x, s.y, 15);
  p.tint = 5;
  // A firm nudge to the right so the ball always sets off with enough
  // speed to cross a bridge before air drag bleeds it away.
  p.px = p.x - 6;
  world.particles.push(p);
  world.ball = p;
  world.ballReleased = true;
  return p;
}

export function eraseAt(world, x, y) {
  // Remove the nearest player-built part within reach.
  let bestPart = null;
  let bestDist = 30;
  for (const part of world.parts) {
    const pts = partPoints(part);
    for (const pt of pts) {
      const d = Math.hypot(pt.x - x, pt.y - y);
      if (d < bestDist) { bestPart = part; bestDist = d; }
    }
  }
  if (!bestPart) return false;
  removePart(world, bestPart);
  return true;
}

function partPoints(part) {
  if (part.kind === 'beam') return part.constraints.flatMap((c) => [c.a, c.b]);
  if (part.kind === 'ball') return [part.particle];
  return part.constraints.flatMap((c) => [c.a, c.b]);
}

function removePart(world, part) {
  const drop = (list, item) => {
    const i = list.indexOf(item);
    if (i >= 0) list.splice(i, 1);
  };
  drop(world.parts, part);
  world.partsUsed -= PART_COST[part.kind] ?? 0;
  const constraints = part.kind === 'ball' ? [] : part.constraints;
  for (const c of constraints) {
    c.broken = true;
    drop(world.constraints, c);
  }
  if (part.kind === 'ball') {
    drop(world.particles, part.particle);
    return;
  }
  // Drop orphaned particles (free ends not shared with another constraint).
  const keep = new Set();
  for (const c of world.constraints) { keep.add(c.a); keep.add(c.b); }
  for (const a of world.anchors) keep.add(a);
  if (world.ball) keep.add(world.ball);
  const orphans = partPoints(part).filter((p) => !keep.has(p) && !p.pinned);
  for (const p of orphans) drop(world.particles, p);
}

export function clearPlayerParts(world) {
  const keepAnchors = new Set(world.anchors);
  world.particles = world.particles.filter((p) => keepAnchors.has(p));
  world.constraints = [];
  world.parts = [];
  world.ball = null;
  world.ballReleased = false;
  world.ballAtGoal = false;
  world.snaps = 0;
  world.partsUsed = 0;
}

export function stepWorld(world, onSnap) {
  stepParticles(world.particles);
  relaxConstraints(world.constraints, (c, strain) => {
    world.snaps++;
    if (onSnap) onSnap(c, strain);
  });
  world.constraints = world.constraints.filter((c) => !c.broken);
  collideBallWithSegments(world.ball, world.constraints);
  collideParticles(world.particles);
  world.contacts = collideWithGround(world.particles, world.level.grounds, WORLD_WIDTH, WORLD_HEIGHT);
  world.time++;
  if (world.ball && !world.ballAtGoal) {
    const g = world.level.goal;
    // The flag's landing pad sits on the ground: the ball wins by rolling
    // onto the pad, not by touching the flag's tip.
    if (Math.abs(world.ball.x - g.x) < 46 && world.ball.y > g.y - 20) {
      world.ballAtGoal = true;
    }
  }
}

export function ballFellOut(world) {
  return world.ball && world.ball.y > WORLD_HEIGHT - 20 && !world.ballAtGoal;
}

export function scoreFor(world, seconds) {
  const base = 1000;
  const partPenalty = world.partsUsed * 20;
  const timePenalty = Math.min(400, Math.floor(seconds) * 5);
  const snapPenalty = world.snaps * 25;
  return Math.max(50, base - partPenalty - timePenalty - snapPenalty);
}
