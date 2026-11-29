// levels.js — Bridgewright's three valleys.
//
// One job: describe the ground, the anchors, the start ramp and the goal
// flag of each level. Everything here is data; the world module turns it
// into particles and constraints.

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 800;
export const GROUND_TOP = 700;

export const LEVELS = [
  {
    id: 1,
    name: 'First Crossing',
    hint: 'Drag a beam from bolt to bolt across the gap, then press ROLL.',
    par: 4,
    start: { x: 120, y: 620 },
    goal: { x: 1140, y: 620 },
    grounds: [
      { x: 0, y: GROUND_TOP, w: 420, h: 100 },
      { x: 700, y: GROUND_TOP, w: 580, h: 100 },
    ],
    // Fixed bolt anchors the player can snap beams, planks and ropes to.
    anchors: [
      { x: 400, y: 700 }, { x: 400, y: 640 },
      { x: 720, y: 700 }, { x: 720, y: 640 },
    ],
    budget: 12,
  },
  {
    id: 2,
    name: 'Twin Gaps',
    hint: 'Two gaps, one island. Rope the middle island down or bridge both.',
    par: 8,
    start: { x: 90, y: 620 },
    goal: { x: 1170, y: 620 },
    grounds: [
      { x: 0, y: GROUND_TOP, w: 300, h: 100 },
      { x: 560, y: GROUND_TOP, w: 160, h: 100 },
      { x: 980, y: GROUND_TOP, w: 300, h: 100 },
    ],
    anchors: [
      { x: 280, y: 700 }, { x: 280, y: 640 },
      { x: 580, y: 700 }, { x: 580, y: 640 },
      { x: 700, y: 700 }, { x: 700, y: 640 },
      { x: 1000, y: 700 }, { x: 1000, y: 640 },
    ],
    budget: 18,
  },
  {
    id: 3,
    name: 'The Long Span',
    hint: 'A 520px void. Triangulate! Braces snap beams before they sag.',
    par: 14,
    start: { x: 80, y: 600 },
    goal: { x: 1180, y: 600 },
    grounds: [
      { x: 0, y: GROUND_TOP, w: 360, h: 100 },
      { x: 920, y: GROUND_TOP, w: 360, h: 100 },
    ],
    anchors: [
      { x: 340, y: 700 }, { x: 340, y: 630 },
      { x: 940, y: 700 }, { x: 940, y: 630 },
      { x: 340, y: 560 }, { x: 940, y: 560 },
    ],
    budget: 26,
  },
];

export function levelById(id) {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0];
}
