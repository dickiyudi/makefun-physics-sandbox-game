// Tumbleworks scenes: one-click preset builders and the five star missions.
// Every preset builds a complete, playable scene from the physics engine.

import { makeBody, addBody, addConstraint, WORLD_W } from './physics.js';

const WOOD = ['#e07a3f', '#d96f32', '#eda15c', '#c96a2e'];
const PLANK = '#b07a45';
const DOMINO_COLORS = ['#e63946', '#2a9d8f', '#e9c46a', '#4361ee', '#f3722c'];

export function spawnBox(world, x, y, size) {
  const s = size || 46;
  return addBody(world, makeBody({
    shape: 'box', x, y, w: s, h: s, mass: s / 46,
    color: WOOD[Math.floor(Math.random() * WOOD.length)], kind: 'box',
  }));
}

export function spawnBall(world, x, y, r) {
  const rad = r || 22;
  return addBody(world, makeBody({
    shape: 'circle', x, y, r: rad, mass: 2.0, restitution: 0.62,
    color: '#e63946', kind: 'ball',
  }));
}

export function spawnPlank(world, x, y, angle) {
  return addBody(world, makeBody({
    shape: 'box', x, y, w: 150, h: 16, mass: 1.4, color: PLANK,
    kind: 'plank', angle: angle || 0, friction: 0.7,
  }));
}

export function spawnDomino(world, x, y, colorIdx) {
  return addBody(world, makeBody({
    shape: 'box', x, y, w: 16, h: 70, mass: 0.5, friction: 0.7,
    color: DOMINO_COLORS[(colorIdx || 0) % DOMINO_COLORS.length], kind: 'domino',
  }));
}

export function spawnWrecker(world, x, y) {
  const anchorX = x, anchorY = 60;
  const ball = addBody(world, makeBody({
    shape: 'circle', x, y, r: 34, mass: 6, restitution: 0.15,
    color: '#3a3a3a', kind: 'ball', label: 'wrecker', friction: 0.3,
  }));
  addConstraint(world, { type: 'anchor', a: ball, px: anchorX, py: anchorY, rest: Math.hypot(x - anchorX, y - anchorY) });
  ball.vx = 260;
  return ball;
}

export function spawnCar(world, x, y) {
  // Wheels touch the ground and sit 2px clear of the body: overlapping
  // wheels wedge under the body and their constant collision brakes the car.
  const wheelR = 17;
  const wheelY = world.groundY - wheelR;
  const bodyY = wheelY - 34;
  const body = addBody(world, makeBody({
    shape: 'box', x: x || 300, y: bodyY, w: 110, h: 30, mass: 3.6,
    color: '#e63946', kind: 'carbody', friction: 0.4,
  }));
  const w1 = addBody(world, makeBody({ shape: 'circle', x: body.x - 34, y: wheelY, r: wheelR, mass: 1, color: '#222', kind: 'wheel', friction: 0.9 }));
  const w2 = addBody(world, makeBody({ shape: 'circle', x: body.x + 34, y: wheelY, r: wheelR, mass: 1, color: '#222', kind: 'wheel', friction: 0.9 }));
  addConstraint(world, { type: 'distance', a: body, b: w1, rest: 48 });
  addConstraint(world, { type: 'distance', a: body, b: w2, rest: 48 });
  return { body, wheels: [w1, w2] };
}

// ---- Presets (each returns a handle the game uses for missions) ----

export function buildStarTower(world) {
  const cx = 640, baseY = world.groundY;
  const size = 52, gap = 2, step = size + gap;
  // Stepped pyramid [5,3,3,1]: every box sits squarely on exactly one box
  // below it, so the tower stands still until the player knocks it down.
  const rows = [5, 3, 3, 1];
  let placed = 0;
  rows.forEach((count, row) => {
    const y = baseY - size / 2 - row * step;
    for (let i = 0; i < count; i++) {
      const x = cx + (i - (count - 1) / 2) * step;
      spawnBox(world, x, y, size);
      placed++;
    }
  });
  // A plank cap and the golden star on top.
  const topY = baseY - rows.length * step;
  spawnPlank(world, cx, topY - 10, 0);
  const star = addBody(world, makeBody({
    shape: 'circle', x: cx, y: topY - 52, r: 24,
    mass: 0.4, color: '#ffd166', kind: 'star', label: 'star', restitution: 0.4,
  }));
  return { name: 'tower', towerBlocks: placed, star };
}

export function buildBridge(world) {
  const leftX = 300, rightX = 980, deckY = world.groundY - 150;
  // Two support towers.
  for (const sx of [leftX, rightX]) {
    for (let r = 0; r < 3; r++) spawnBox(world, sx, world.groundY - 26 - r * 54, 52);
  }
  // Plank deck across the gap.
  for (let i = 0; i < 6; i++) {
    spawnPlank(world, leftX + 40 + i * 108, deckY, 0);
  }
  // A ball waiting on the left bank, ready to roll across.
  const ball = spawnBall(world, 210, deckY - 60, 22);
  ball.color = '#4361ee';
  return { name: 'bridge', ball, deckY, goalX: 1000 };
}

export function buildPyramid(world) {
  const cx = 640, size = 50, step = size + 2;
  // Aligned columns [6,4,2]: each box rests on exactly one box below.
  const rows = [6, 4, 2];
  let placed = 0;
  rows.forEach((count, row) => {
    const y = world.groundY - size / 2 - row * step;
    for (let i = 0; i < count; i++) {
      spawnBox(world, cx + (i - (count - 1) / 2) * step, y, size);
      placed++;
    }
  });
  spawnBall(world, 200, world.groundY - 120, 24);
  return { name: 'pyramid', blocks: placed };
}

export function buildDominoRun(world) {
  const startX = 180, y = world.groundY - 35;
  const tiles = [];
  for (let i = 0; i < 14; i++) tiles.push(spawnDomino(world, startX + i * 42, y, i));
  // A spare ball waiting on flat ground: the preset sits still until
  // the player rolls the ball at the first tile.
  const ball = spawnBall(world, 100, world.groundY - 60, 20);
  ball.color = '#f3722c';
  return { name: 'domino', tiles, ball };
}

export function buildWreckerCar(world) {
  const car = spawnCar(world, 320);
  const cx = 820, size = 50, step = size + 2;
  let placed = 0;
  for (const [row, count] of [[0, 4], [1, 4], [2, 2]]) {
    const y = world.groundY - size / 2 - row * step;
    for (let i = 0; i < count; i++) {
      const b = spawnBox(world, cx + (i - (count - 1) / 2) * step, y, size);
      b.friction = 0.35;
      placed++;
    }
  }
  spawnWrecker(world, 640, 260);
  return { name: 'car', car, stackBlocks: placed, stackX: cx };
}

export function buildWreckerScene(world) {
  // A block stack in range of the chained wrecker ball: the ball hangs
  // from an anchor at x=480 on a 260px chain and swings straight through
  // the stack at x=700. Spare balls sit on the ground to throw.
  const cx = 700, size = 50, step = size + 2;
  let placed = 0;
  for (const [row, count] of [[0, 4], [1, 4], [2, 2]]) {
    const y = world.groundY - size / 2 - row * step;
    for (let i = 0; i < count; i++) {
      const b = spawnBox(world, cx + (i - (count - 1) / 2) * step, y, size);
      b.friction = 0.35;
      placed++;
    }
  }
  const star = addBody(world, makeBody({
    shape: 'circle', x: cx, y: world.groundY - 4 * (size + 2) - 46, r: 24,
    mass: 0.4, color: '#ffd166', kind: 'star', label: 'star', restitution: 0.4,
  }));
  spawnWrecker(world, 480, 320);
  spawnBall(world, 200, world.groundY - 60, 22);
  spawnBall(world, 300, world.groundY - 60, 22).color = '#2a9d8f';
  return { name: 'wrecker', stackBlocks: placed, star, stackX: cx };
}

export const PRESETS = {
  wrecker: buildWreckerScene,
  tower: buildStarTower,
  bridge: buildBridge,
  pyramid: buildPyramid,
  domino: buildDominoRun,
  car: buildWreckerCar,
};

// ---- Star missions ----

export const MISSIONS = [
  {
    id: 'topple', title: 'Topple the Star Tower',
    text: 'Knock down the tower — 6+ blocks must fall or tip over.',
    hint: 'Preset: Star Tower, then fling a ball or swing the wrecker.',
  },
  {
    id: 'domino', title: 'Domino Run',
    text: 'Knock down all 14 domino tiles in one run.',
    hint: 'Preset: Domino Run, then tip the first tile with the ball.',
  },
  {
    id: 'bridge', title: 'Cross the Bridge',
    text: 'Roll a ball across the plank bridge into the GOAL zone.',
    hint: 'Preset: Bridge, then grab the blue ball and roll it right.',
  },
  {
    id: 'wrecker', title: 'Wrecker Car Smash',
    text: 'Drive the wrecker car into the stack and knock 4+ blocks loose.',
    hint: 'Preset: Wrecker Car, then hold → to drive right.',
  },
  {
    id: 'stack', title: 'Sky-High Stack',
    text: 'Stack 6 boxes so the top one rests above the yellow line.',
    hint: 'Use the Box tool — grab and place them gently.',
  },
];

export function missionProgress(missionId, world, scene, session) {
  const sceneName = session.sceneName || '';
  const needsScene = { topple: 'tower', domino: 'domino', bridge: 'bridge', wrecker: 'car' };
  if (needsScene[missionId] && sceneName !== needsScene[missionId] && !(missionId === 'wrecker' && sceneName === 'wrecker')) {
    const presetName = { topple: 'Star Tower', domino: 'Domino Run', bridge: 'Bridge', wrecker: 'Wrecker Car' }[missionId];
    return { done: false, label: `load the ${presetName} preset` };
  }
  const dyn = world.bodies.filter((b) => !b.static);
  if (missionId === 'topple') {
    const boxes = dyn.filter((b) => b.kind === 'box');
    const fallen = boxes.filter((b) => {
      const s0 = session.startPos && session.startPos.get(b.id);
      const moved = s0
        ? (Math.abs(b.x - s0[0]) > 60 || Math.abs(b.y - s0[1]) > 60)
        : Math.abs(b.x - 640) > 220;
      return moved || Math.abs(b.angle) > 0.5;
    }).length;
    return { done: fallen >= 6, label: `${fallen}/6 blocks down` };
  }
  if (missionId === 'domino') {
    const tiles = dyn.filter((b) => b.kind === 'domino');
    const down = tiles.filter((b) => {
      const s0 = session.startPos && session.startPos.get(b.id);
      const moved = s0 ? Math.abs(b.x - s0[0]) > 25 : false;
      return Math.abs(b.angle) > 0.3 || b.y > world.groundY - 8 || moved;
    }).length;
    return { done: tiles.length >= 10 && down >= tiles.length, label: `${down}/${tiles.length || 14} tiles down` };
  }
  if (missionId === 'bridge') {
    const balls = dyn.filter((b) => b.kind === 'ball' && b.label !== 'wrecker');
    const crossed = balls.some((b) => b.x > 1000 && b.y < world.groundY - 40);
    return { done: crossed, label: crossed ? 'ball reached the GOAL!' : 'roll a ball past x=1000' };
  }
  if (missionId === 'wrecker') {
    const stackX = (session.scene && session.scene.stackX) || 700;
    const boxes = dyn.filter((b) => b.kind === 'box');
    const moved = boxes.filter((b) => Math.abs(b.x - stackX) > 90 || Math.abs(b.angle) > 0.6).length;
    session.wreckerKnocked = Math.max(session.wreckerKnocked || 0, moved);
    return { done: moved >= 4, label: `${moved}/4 blocks smashed` };
  }
  // (stack position comes from session.scene.stackX; see onImpact in main.js)
  if (missionId === 'stack') {
    // Only boxes the player placed themselves count — a preset's own
    // boxes (recorded in startPos) must not fake progress.
    const boxes = dyn.filter((b) => b.kind === 'box' && b.sleeping && !(session.startPos && session.startPos.has(b.id)));
    const high = boxes.filter((b) => b.y < world.groundY - 230).length;
    const top = boxes.length ? Math.min(...boxes.map((b) => b.y)) : world.groundY;
    return { done: high >= 1 && boxes.length >= 6, label: `${boxes.length}/6 stacked · top ${Math.round(world.groundY - top)}px high` };
  }
  return { done: false, label: '' };
}
