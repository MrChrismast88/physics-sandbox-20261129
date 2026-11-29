// input.js — Bridgewright's mouse and keyboard controls.
//
// One job: translate pointer drags and key presses into game actions
// (choose a tool, drag a part into the world, erase, roll the ball).
// It owns the toolbar state and the drag preview, nothing else.

export const TOOLS = ['beam', 'plank', 'rope', 'ball', 'eraser'];

export function createInputState() {
  return {
    tool: 'beam',
    drag: null, // { active, tool, x1, y1, x2, y2 }
    mouse: { x: 0, y: 0, down: false },
  };
}

export function toolLabel(tool) {
  return {
    beam: 'Beam — drag between two points',
    plank: 'Plank — drag to lay a wide board',
    rope: 'Rope — drag to hang a sagging line',
    ball: 'Ball — click to drop a spare ball',
    eraser: 'Eraser — click a part to remove it',
  }[tool] ?? tool;
}

export function attachPointerHandlers(canvas, input, actions) {
  const toWorld = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  canvas.addEventListener('pointerdown', (event) => {
    const p = toWorld(event);
    input.mouse = { x: p.x, y: p.y, down: true };
    canvas.setPointerCapture(event.pointerId);
    if (input.tool === 'ball') { actions.placeBall(p.x, p.y); return; }
    if (input.tool === 'eraser') { actions.eraseAt(p.x, p.y); return; }
    input.drag = { active: true, tool: input.tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = toWorld(event);
    input.mouse = { x: p.x, y: p.y, down: input.mouse.down };
    if (input.drag) { input.drag.x2 = p.x; input.drag.y2 = p.y; }
  });

  const finishDrag = () => {
    if (!input.drag) return;
    const d = input.drag;
    input.drag = null;
    input.mouse.down = false;
    if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) < 12) return;
    if (d.tool === 'beam') actions.placeBeam(d.x1, d.y1, d.x2, d.y2);
    else if (d.tool === 'plank') actions.placePlank(d.x1, d.y1, d.x2, d.y2);
    else if (d.tool === 'rope') actions.placeRope(d.x1, d.y1, d.x2, d.y2);
  };
  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', () => { input.drag = null; input.mouse.down = false; });
}

export function attachKeyboardHandlers(actions) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === '1') actions.chooseTool('beam');
    else if (key === '2') actions.chooseTool('plank');
    else if (key === '3') actions.chooseTool('rope');
    else if (key === '4') actions.chooseTool('ball');
    else if (key === '5' || key === 'e') actions.chooseTool('eraser');
    else if (key === ' ' || key === 'r') { event.preventDefault(); actions.rollBall(); }
    else if (key === 'c') actions.clearParts();
    else if (key === 'n') actions.nextLevel();
    else if (key === 'm') actions.toggleMute();
  });
}
