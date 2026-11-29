# Bridgewright — a physics sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/MrChrismast88/physics-sandbox-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/MrChrismast88/physics-sandbox-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Built for [make.fun's "Make the best physics sandbox game" bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

Build beams, planks, ropes and balls to carry a steel ball across three
valleys to the goal flag. Every structure is real physics: gravity, verlet
particles, distance constraints that sag and snap under strain, and
collisions with the ground and each other. A bridge that is too thin
collapses mid-crossing — triangulate it, roll again, and beat your score.

## How to play

- **Drag** on the canvas to place the selected part. Beams, planks and
  ropes snap to the golden bolt anchors on the valley edges.
- **Toolbar / keys 1–5:** Beam, Plank, Rope, Ball, Eraser.
- **Space / Roll the ball:** release the steel ball from the start ramp.
- **C:** clear your parts and rebuild. **N:** next valley. **M:** mute.
- Score: 1000 base, minus 20 per part, minus time, minus 25 per snapped
  beam. Fewer parts and a bridge that holds = a better score.

## Levels

1. **First Crossing** — one 280px gap, 12 parts.
2. **Twin Gaps** — two gaps around a middle island, 18 parts.
3. **The Long Span** — a 560px void that only triangulation survives, 26 parts.

## Tech

- Static files only (`game/`): `index.html`, `style.css`, and ES modules
  under `game/src/` — `physics.js` (verlet engine), `world.js` (parts and
  scoring), `levels.js` (valley data), `render.js` (canvas painting),
  `input.js` (mouse/keyboard), `audio.js` (synthesized WebAudio sounds),
  `main.js` (game loop, HUD, screenshot staging).
- No libraries, no build step, no network requests. Sounds are synthesized
  with WebAudio oscillators; all art is drawn on the canvas.
- Play locally: `node serve.ts`, then open http://localhost:8080.
- Screenshots in `screenshots/` are real renders of this game in desktop
  Chrome: `1-bridge.jpg` (cover — bridge mid-collapse, ball crossing),
  `2-collapse.jpg`, `3-goal.jpg`, `4-sandbox.jpg`.

## License

MIT — see LICENSE.
