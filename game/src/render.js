// render.js — Bridgewright's canvas painter.
//
// One job: draw the world — sky, ground, anchors, parts, ball, goal flag,
// drag preview and floating score popups — from the world state. It never
// changes the simulation.

import { WORLD_WIDTH, WORLD_HEIGHT } from './levels.js';

const WOOD = '#b07a3f';
const WOOD_DARK = '#8a5a28';
const PLANK = '#c99a55';
const ROPE = '#e8dcc0';
const STEEL = '#dfe6ee';
const STEEL_DARK = '#7d8aa0';
const ANCHOR = '#ffd34d';

export function paintScene(ctx, world, view) {
  paintSky(ctx);
  paintDistantHills(ctx);
  paintGrounds(ctx, world.level.grounds);
  paintAnchors(ctx, world.anchors);
  paintGoal(ctx, world.level.goal, world.ballAtGoal);
  paintStartRamp(ctx, world.level.start);
  paintParts(ctx, world);
  paintBall(ctx, world.ball);
  paintDragPreview(ctx, view);
  paintPopups(ctx, view.popups);
}

function paintSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  sky.addColorStop(0, '#8ec9ee');
  sky.addColorStop(0.55, '#cfe8f7');
  sky.addColorStop(1, '#f6e3b8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  // A low sun and a few drifting clouds, drawn fresh each frame.
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(1120, 110, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[220, 130, 1], [520, 90, 1.3], [860, 170, 0.9]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34 * s, cy + 6, 34 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintDistantHills(ctx) {
  ctx.fillStyle = '#9dbf8e';
  ctx.beginPath();
  ctx.moveTo(0, 700);
  ctx.quadraticCurveTo(240, 560, 480, 690);
  ctx.quadraticCurveTo(760, 600, 1020, 690);
  ctx.quadraticCurveTo(1160, 640, 1280, 690);
  ctx.lineTo(1280, 700); ctx.lineTo(0, 700);
  ctx.fill();
}

function paintGrounds(ctx, grounds) {
  for (const g of grounds) {
    ctx.fillStyle = '#6d9e57';
    ctx.fillRect(g.x, g.y, g.w, 14);
    ctx.fillStyle = '#8a6a45';
    ctx.fillRect(g.x, g.y + 14, g.w, g.h - 14);
    ctx.fillStyle = '#7a5c38';
    for (let x = g.x + 18; x < g.x + g.w; x += 46) {
      ctx.fillRect(x, g.y + 26, 10, 8);
      ctx.fillRect(x + 22, g.y + 52, 12, 8);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(g.x, g.y + g.h - 6, g.w, 6);
  }
}

function paintAnchors(ctx, anchors) {
  for (const a of anchors) {
    ctx.fillStyle = ANCHOR;
    ctx.beginPath(); ctx.arc(a.x, a.y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a5a00';
    ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(122,90,0,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(a.x, a.y, 13, 0, Math.PI * 2); ctx.stroke();
  }
}

function paintGoal(ctx, goal, reached) {
  const { x, y } = goal;
  // Flag pole and waving pennant.
  ctx.strokeStyle = '#5b4636';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, y + 78); ctx.lineTo(x, y - 52); ctx.stroke();
  ctx.fillStyle = reached ? '#37c978' : '#ff5a5a';
  ctx.beginPath();
  ctx.moveTo(x, y - 52);
  ctx.quadraticCurveTo(x + 26, y - 44, x + 44, y - 36);
  ctx.quadraticCurveTo(x + 26, y - 28, x, y - 22);
  ctx.closePath(); ctx.fill();
  // Landing pad ring.
  ctx.strokeStyle = reached ? '#37c978' : '#ff8a5a';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(x, y + 80, 46, 10, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#5b4636';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GOAL', x, y + 106);
}

function paintStartRamp(ctx, start) {
  ctx.fillStyle = '#8a6a45';
  ctx.beginPath();
  ctx.moveTo(start.x - 60, 700);
  ctx.lineTo(start.x + 40, 700);
  ctx.lineTo(start.x + 40, start.y + 26);
  ctx.lineTo(start.x - 60, start.y + 44);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5b4636';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START', start.x - 8, start.y - 34);
}

function paintParts(ctx, world) {
  for (const part of world.parts) {
    if (part.kind === 'beam') for (const link of part.constraints) paintBeam(ctx, link);
    else if (part.kind === 'plank') paintPlank(ctx, part);
    else if (part.kind === 'rope') paintRope(ctx, part.constraints);
    else if (part.kind === 'ball') paintFreeBall(ctx, part.particle);
  }
  // Loose debris particles (snapped beam ends) as small wood chips.
  for (const p of world.particles) {
    if (p.debris && p.tint === 1) {
      ctx.fillStyle = WOOD_DARK;
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function paintBeam(ctx, c) {
  const { a, b } = c;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  ctx.save();
  ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
  ctx.rotate(angle);
  ctx.fillStyle = WOOD;
  ctx.fillRect(-len / 2, -5, len, 10);
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(-len / 2, 2, len, 3);
  ctx.fillStyle = '#5b4636';
  ctx.beginPath(); ctx.arc(-len / 2 + 4, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(len / 2 - 4, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function paintPlank(ctx, part) {
  const pts = part.corners;
  if (!pts || pts.length < 4) return;
  ctx.fillStyle = PLANK;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = WOOD_DARK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(138,90,40,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[2].x, pts[2].y);
  ctx.moveTo(pts[1].x, pts[1].y); ctx.lineTo(pts[3].x, pts[3].y);
  ctx.stroke();
}

function paintRope(ctx, links) {
  ctx.strokeStyle = ROPE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(links[0].a.x, links[0].a.y);
  for (const c of links) ctx.lineTo(c.b.x, c.b.y);
  ctx.stroke();
  ctx.fillStyle = '#b9a06a';
  for (const c of links) {
    ctx.beginPath(); ctx.arc(c.b.x, c.b.y, 3, 0, Math.PI * 2); ctx.fill();
  }
}

function paintFreeBall(ctx, p) {
  ctx.fillStyle = '#c98f2e';
  ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(p.x - 4, p.y - 4, p.radius * 0.45, 0, Math.PI * 2); ctx.fill();
}

function paintBall(ctx, ball) {
  if (!ball) return;
  ctx.fillStyle = STEEL_DARK;
  ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.radius + 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = STEEL;
  ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ball.x - 5, ball.y - 5, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = STEEL_DARK;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.radius - 5, 0, Math.PI * 2); ctx.stroke();
}

function paintDragPreview(ctx, view) {
  const d = view.drag;
  if (!d || !d.active) return;
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = d.tool === 'rope' ? ROPE : '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(d.x1, d.y1); ctx.lineTo(d.x2, d.y2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const len = Math.round(Math.hypot(d.x2 - d.x1, d.y2 - d.y1));
  ctx.fillText(`${d.tool} · ${len}px`, d.x2 + 10, d.y2 - 10);
}

function paintPopups(ctx, popups) {
  ctx.textAlign = 'center';
  for (const p of popups) {
    ctx.globalAlpha = Math.max(0, p.life / 60);
    ctx.fillStyle = p.color;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(p.text, p.x, p.y);
    ctx.globalAlpha = 1;
  }
}
