// main.js — Bridgewright's game loop and front desk.
//
// One job: wire the canvas, the toolbar and the keyboard to the world,
// run the simulation, keep the score, and stage the four screenshot
// scenes (?shot=cover|collapse|goal|sandbox) for the maker's camera.
// Physics lives in physics.js, the world in world.js, drawing in render.js.

import { createWorld, addBeam, addPlank, addRope, addBall, releaseTestBall,
  eraseAt, clearPlayerParts, stepWorld, ballFellOut, scoreFor } from './world.js';
import { levelById, WORLD_WIDTH, WORLD_HEIGHT } from './levels.js';
import { paintScene } from './render.js';
import { createInputState, attachPointerHandlers, attachKeyboardHandlers, toolLabel } from './input.js';
import { createSoundBoard } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const bannerEl = document.getElementById('banner');
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level-name');
const partsEl = document.getElementById('parts-used');
const hintEl = document.getElementById('hint');
const rollBtn = document.getElementById('roll-btn');

const sounds = createSoundBoard();
const input = createInputState();
const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed') ?? 1);

const game = {
  levelId: 1,
  world: null,
  totalScore: 0,
  levelsCleared: 0,
  startedAt: 0,
  rollTime: 0,
  won: false,
  lost: false,
  popups: [],
  shotFrames: 0,
  shotStaged: false,
};

function announce(text) {
  statusEl.textContent = text;
}

function showBanner(text, tone) {
  bannerEl.textContent = text;
  bannerEl.dataset.tone = tone;
  bannerEl.hidden = !text;
}

function popup(text, x, y, color = '#fff') {
  game.popups.push({ text, x, y, color, life: 70 });
}

function loadLevel(id) {
  game.levelId = id;
  game.world = createWorld(levelById(id));
  game.won = false;
  game.lost = false;
  game.startedAt = performance.now();
  game.rollTime = 0;
  showBanner('', '');
  levelEl.textContent = `Level ${id} — ${game.world.level.name}`;
  hintEl.textContent = game.world.level.hint;
  announce(`Level ${id}, ${game.world.level.name}. ${game.world.level.hint}`);
  refreshHud();
}

function refreshHud() {
  const w = game.world;
  scoreEl.textContent = `Score ${game.totalScore}`;
  partsEl.textContent = `Parts ${w.partsUsed}/${w.level.budget} · Snaps ${w.snaps}`;
  for (const btn of document.querySelectorAll('[data-tool]')) {
    btn.classList.toggle('active', btn.dataset.tool === input.tool);
    btn.setAttribute('aria-pressed', btn.dataset.tool === input.tool ? 'true' : 'false');
  }
  document.getElementById('tool-help').textContent = toolLabel(input.tool);
  rollBtn.disabled = !!w.ballReleased;
}

function addPopupAtWorld(text, x, y, color) {
  popup(text, x, y, color);
}

const actions = {
  chooseTool(tool) {
    input.tool = tool;
    refreshHud();
  },
  placeBeam(x1, y1, x2, y2) {
    const links = addBeam(game.world, x1, y1, x2, y2);
    if (links) { sounds.place(); popup('Beam!', (x1 + x2) / 2, (y1 + y2) / 2 - 14, '#ffe9a8'); }
    refreshHud();
  },
  placePlank(x1, y1, x2, y2) {
    if (addPlank(game.world, x1, y1, x2, y2)) { sounds.place(); refreshHud(); }
  },
  placeRope(x1, y1, x2, y2) {
    if (addRope(game.world, x1, y1, x2, y2)) { sounds.place(); refreshHud(); }
  },
  placeBall(x, y) {
    addBall(game.world, x, y);
    sounds.place();
    refreshHud();
  },
  eraseAt(x, y) {
    if (eraseAt(game.world, x, y)) { sounds.erase(); refreshHud(); }
  },
  rollBall() {
    if (game.world.ballReleased) return;
    releaseTestBall(game.world);
    game.rollTime = performance.now();
    sounds.roll();
    announce('Ball rolling! Watch your bridge hold — or snap.');
    refreshHud();
  },
  clearParts() {
    clearPlayerParts(game.world);
    showBanner('', '');
    announce('Cleared. Build again.');
    refreshHud();
  },
  nextLevel() {
    const next = game.levelId >= 3 ? 1 : game.levelId + 1;
    loadLevel(next);
    stageForShot();
  },
  toggleMute() {
    sounds.muted = !sounds.muted;
    document.getElementById('mute-btn').textContent = sounds.muted ? '🔇 Muted' : '🔊 Sound';
  },
};

attachPointerHandlers(canvas, input, actions);
attachKeyboardHandlers(actions);

for (const btn of document.querySelectorAll('[data-tool]')) {
  btn.addEventListener('click', () => actions.chooseTool(btn.dataset.tool));
}
for (const btn of document.querySelectorAll('[data-level]')) {
  btn.addEventListener('click', () => { loadLevel(Number(btn.dataset.level)); stageForShot(); });
}
rollBtn.addEventListener('click', () => actions.rollBall());
document.getElementById('clear-btn').addEventListener('click', () => actions.clearParts());
document.getElementById('mute-btn').addEventListener('click', () => actions.toggleMute());

// ---- Screenshot staging -------------------------------------------------
// Each ?shot= scene is built from the real game: real parts, real physics,
// just pre-built and pre-rolled so the camera catches the best moment.

function deckBridge(world, y = 700) {
  // Main deck across the level's first gap, flush with the ground the ball
  // rolls on, a top chord above it, and a Warren truss underneath: the
  // bottom chord's ends hang from the two end anchors, and diagonals carry
  // the deck's load to them, so the deck cannot sag into a valley.
  // Every truss member stays below the ball's path (y >= 700).
  const g = world.level.grounds;
  const left = g[0].x + g[0].w - 20;
  const right = g[1].x + 20;
  const mid = (left + right) / 2;
  const q1 = left + (right - left) / 4;
  const q3 = left + 3 * (right - left) / 4;
  const low = y + 45;
  addBeam(world, left, y, right, y);
  addBeam(world, left, y - 48, right, y - 48);
  addBeam(world, left, y, left, low);
  addBeam(world, right, y, right, low);
  addBeam(world, left, low, right, low);
  addBeam(world, left, y, q1, low);
  addBeam(world, q1, low, mid, y);
  addBeam(world, mid, y, q3, low);
  addBeam(world, q3, low, right, y);
}

function stageForShot() {
  const w = game.world;
  if (!shotMode) return;
  if (shotMode === 'cover') {
    deckBridge(w);
    // A short rope dangling from the left anchor and a spare ball by the
    // goal: both clear of the test ball's path, so it rolls unimpeded.
    addRope(w, 400, 640, 400, 560);
    addBall(w, 1050, 620);
    settleWorld(w, 60);
    actions.rollBall();
    game.shotFrames = 0;
  } else if (shotMode === 'collapse') {
    loadLevelSilent(3);
    deckBridge(game.world);
    // A deliberately weak deck beam over the long span, laid on the real
    // deck: it sags with it and snaps under the ball. (Long diagonals are
    // left out — a 400px beam sags like a rope and hangs across the ball's
    // path, which would stall the shot before the collapse.)
    addBeam(game.world, 340, 700, 940, 700, 1.04);
    addBall(game.world, 1050, 600);
    addBall(game.world, 1150, 640);
    settleWorld(game.world, 40);
    actions.rollBall();
    game.shotFrames = 0;
  } else if (shotMode === 'goal') {
    deckBridge(w);
    settleWorld(w, 60);
    actions.rollBall();
    game.shotFrames = 0;
  } else if (shotMode === 'sandbox') {
    loadLevelSilent(2);
    const w2 = game.world;
    addPlank(w2, 280, 640, 560, 640);
    addBeam(w2, 280, 700, 580, 600);
    addBeam(w2, 700, 700, 1000, 640);
    addRope(w2, 580, 560, 700, 640);
    addBall(w2, 750, 600);
    addBall(w2, 640, 560);
    addBall(w2, 900, 600);
    settleWorld(w2, 40);
    actions.rollBall();
    game.shotFrames = 0;
  }
  game.shotStaged = true;
}

// Let a staged structure sag into its resting shape before the ball
// arrives, so the camera catches a settled bridge, not the first-frame
// drop — and so transient strain spikes do not snap members mid-shot.
function settleWorld(world, steps) {
  for (let i = 0; i < steps; i++) stepWorld(world, null);
  world.snaps = 0;
}

function loadLevelSilent(id) {
  game.levelId = id;
  game.world = createWorld(levelById(id));
  game.won = false; game.lost = false;
  game.startedAt = performance.now();
  levelEl.textContent = `Level ${id} — ${game.world.level.name}`;
  hintEl.textContent = game.world.level.hint;
}

function stepShotStaging() {
  if (!shotMode || !game.shotStaged) return;
  game.shotFrames++;
  if (shotMode === 'cover') {
    // Snap the middle of the top chord mid-crossing so the cover shows a
    // structure mid-collapse with debris falling while the ball keeps rolling.
    if (game.shotFrames === 105) {
      const chords = game.world.constraints.filter((c) => c.kind === 'beam' && c.b.y < 660 && c.a.y < 660);
      const chord = chords[Math.floor(chords.length / 2)];
      if (chord) { chord.broken = true; chord.a.debris = true; chord.b.debris = true; game.world.snaps++; sounds.snap(); refreshHud(); }
    }
    if (game.shotFrames === 125) finishShot();
  } else if (shotMode === 'collapse') {
    // Cut the deck's mid-span open under the ball so the whole span gives
    // way and the ball plunges into the valley.
    if (game.shotFrames === 170) {
      for (const c of game.world.constraints) {
        if (c.kind !== 'beam' || c.broken) continue;
        const midX = (c.a.x + c.b.x) / 2;
        if (midX > 560 && midX < 660 && c.a.y >= 680 && c.b.y >= 680) {
          c.broken = true; c.a.debris = true; c.b.debris = true; game.world.snaps++;
        }
      }
      sounds.snap();
      refreshHud();
    }
    if (game.shotFrames === 230) finishShot();
  } else if (shotMode === 'goal') {
    if (game.world.ballAtGoal || game.shotFrames > 700) finishShot();
  } else if (shotMode === 'sandbox') {
    if (game.shotFrames === 150) finishShot();
  }
}

function finishShot() {
  window.__shotReady = true;
  window.__shotState = {
    shot: shotMode,
    level: game.levelId,
    score: game.totalScore,
    parts: game.world.partsUsed,
    snaps: game.world.snaps,
    ballAtGoal: game.world.ballAtGoal,
    ballX: game.world.ball ? Math.round(game.world.ball.x) : null,
    ballY: game.world.ball ? Math.round(game.world.ball.y) : null,
  };
}

// ---- Main loop ----------------------------------------------------------

let lastTick = performance.now();
let accumulator = 0;

function frame(now) {
  const elapsed = Math.min(100, now - lastTick);
  lastTick = now;
  accumulator += elapsed;
  const stepMs = 1000 / 60;
  let steps = 0;
  while (accumulator >= stepMs && steps < 5) {
    stepWorld(game.world, (c, strain) => {
      sounds.snap();
      popup('SNAP!', (c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2 - 16, '#ff7a5a');
      announce(`A beam snapped under ${Math.round(strain * 100)} percent strain.`);
    });
    accumulator -= stepMs;
    steps++;
    stepShotStaging();
  }
  // Win / lose transitions, once each.
  const w = game.world;
  if (w.ballAtGoal && !game.won) {
    game.won = true;
    const seconds = (performance.now() - game.rollTime) / 1000;
    const earned = scoreFor(w, seconds);
    game.totalScore += earned;
    game.levelsCleared++;
    sounds.win();
    showBanner(`LEVEL COMPLETE! +${earned} points — press N for the next valley`, 'win');
    announce(`Level complete! ${earned} points. Total ${game.totalScore}.`);
    refreshHud();
  }
  if (ballFellOut(w) && !game.lost && !game.won) {
    game.lost = true;
    sounds.thud();
    showBanner('The ball fell into the valley. Press C to clear and rebuild!', 'lose');
    announce('The ball fell. Clear and rebuild.');
  }
  for (const p of game.popups) { p.y -= 0.6; p.life--; }
  game.popups = game.popups.filter((p) => p.life > 0);
  paintScene(ctx, w, { drag: input.drag, popups: game.popups });
  requestAnimationFrame(frame);
}

loadLevel(1);
stageForShot();
window.__bridgewright = {
  get state() {
    return {
      level: game.levelId,
      score: game.totalScore,
      levelsCleared: game.levelsCleared,
      partsUsed: game.world.partsUsed,
      snaps: game.world.snaps,
      ballReleased: game.world.ballReleased,
      ballAtGoal: game.world.ballAtGoal,
      ballX: game.world.ball ? Math.round(game.world.ball.x) : null,
      ballY: game.world.ball ? Math.round(game.world.ball.y) : null,
      ballVx: game.world.ball ? +(game.world.ball.x - game.world.ball.px).toFixed(2) : null,
      ballVy: game.world.ball ? +(game.world.ball.y - game.world.ball.py).toFixed(2) : null,
      tool: input.tool,
    };
  },
  get world() { return game.world; },
};
requestAnimationFrame(frame);
