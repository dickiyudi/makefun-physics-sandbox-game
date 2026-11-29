// Tumbleworks scene builders — every preset is a function that drops a
// ready-made construction into the world and returns what it placed.
// Scenes are the game's content: tower, bridge, pyramid, dominoes, car,
// wrecking ball, plus the star targets the challenge scores on.

import { makeBody, addBody, addRod } from './physics.js';

export const STAR_SPOTS = 5;

export function floorY(world) {
  return world.height - 46;
}

export function clearWorld(world) {
  world.bodies.length = 0;
  world.joints.length = 0;
  world.particles.length = 0;
  world.popups.length = 0;
  world.shake = 0;
}

export function starBody(world, x, y) {
  const s = makeBody('circle', x, y, { r: 24, material: 'gold', restitution: 0.4, isStar: true });
  s.mass = 2.2;
  s.invMass = 1 / s.mass;
  addBody(world, s);
  return s;
}

export function woodBlock(world, x, y, w = 64, h = 24, angle = 0) {
  return addBody(world, makeBody('box', x, y, { w, h, angle, material: 'wood', color: 'wood' }));
}

export function steelBlock(world, x, y, w = 64, h = 24, angle = 0) {
  return addBody(world, makeBody('box', x, y, { w, h, angle, material: 'steel', color: 'steel', restitution: 0.15 }));
}

export function ball(world, x, y, r = 20, color = 'red') {
  return addBody(world, makeBody('circle', x, y, { r, material: color, color, restitution: 0.62 }));
}

// A Jenga-style tower with a golden star on top and stars tucked in its
// middle floors — the challenge scene and the cover shot.
export function buildTower(world) {
  clearWorld(world);
  const cx = world.width * 0.62;
  const fy = floorY(world);
  const placed = [];
  const rows = 7;
  for (let r = 0; r < rows; r++) {
    const y = fy - 12 - r * 26;
    const horizontal = r % 2 === 0;
    if (horizontal) {
      placed.push(woodBlock(world, cx - 46, y, 64, 24));
      placed.push(woodBlock(world, cx + 46, y, 64, 24));
      placed.push(steelBlock(world, cx, y, 64, 24));
    } else {
      placed.push(woodBlock(world, cx, y - 6, 24, 64));
      placed.push(woodBlock(world, cx - 52, y - 6, 24, 64));
      placed.push(woodBlock(world, cx + 52, y - 6, 24, 64));
    }
  }
  const topY = fy - 12 - rows * 26 - 30;
  placed.push(starBody(world, cx, topY));
  placed.push(starBody(world, cx - 120, fy - 12 - 3 * 26 - 34));
  placed.push(starBody(world, cx + 120, fy - 12 - 5 * 26 - 34));
  // The last two stars sit on small pedestals, never on the floor itself,
  // so they only score once the player knocks them down.
  const pedestal = (x) => {
    woodBlock(world, x, fy - 12, 64, 24);
    woodBlock(world, x, fy - 38, 64, 24);
    placed.push(starBody(world, x, fy - 80));
  };
  pedestal(cx - 200);
  pedestal(cx + 200);
  // A few loose balls waiting to be thrown.
  ball(world, world.width * 0.12, fy - 20, 22, 'blue');
  ball(world, world.width * 0.2, fy - 20, 18, 'green');
  ball(world, world.width * 0.28, fy - 20, 26, 'red');
  return placed;
}

// A plank bridge slung between two stone pillars, held by rods.
export function buildBridge(world) {
  clearWorld(world);
  const fy = floorY(world);
  const left = world.width * 0.24, right = world.width * 0.78;
  const topY = fy - 220;
  const pillar = (x) => {
    for (let i = 0; i < 5; i++) {
      addBody(world, makeBody('box', x, fy - 24 - i * 46, {
        w: 70, h: 44, material: 'stone', color: 'stone', restitution: 0.1,
      }));
    }
  };
  pillar(left);
  pillar(right);
  // Anchor planks across the gap, chained by rods.
  let prev = null;
  const n = 9;
  for (let i = 0; i < n; i++) {
    const x = left + 46 + ((right - left - 92) * i) / (n - 1);
    const plank = addBody(world, makeBody('box', x, topY, {
      w: 74, h: 16, material: 'wood', color: 'wood', restitution: 0.2,
    }));
    if (prev) addRod(world, prev, plank, 34, 0, -34, 0, 0.9);
    prev = plank;
  }
  starBody(world, (left + right) / 2, topY - 60);
  starBody(world, left + 60, topY - 110);
  ball(world, world.width * 0.1, fy - 20, 24, 'red');
  ball(world, world.width * 0.88, fy - 20, 20, 'blue');
  return [];
}

// A pyramid of crates with a star on the peak.
export function buildPyramid(world) {
  clearWorld(world);
  const cx = world.width * 0.55;
  const fy = floorY(world);
  const colors = ['wood', 'steel', 'stone', 'red', 'green'];
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const count = rows - r;
    const y = fy - 22 - r * 46;
    for (let i = 0; i < count; i++) {
      const x = cx + (i - (count - 1) / 2) * 68;
      const c = colors[(r + i) % colors.length];
      addBody(world, makeBody('box', x, y, {
        w: 64, h: 42, material: c, color: c, restitution: 0.2,
      }));
    }
  }
  starBody(world, cx, fy - 22 - rows * 46 - 40);
  starBody(world, cx - 220, fy - 26);
  ball(world, world.width * 0.12, fy - 20, 26, 'blue');
  return [];
}

// A domino run: a line of thin blocks, a ramp, and a ball to start it.
export function buildDomino(world) {
  clearWorld(world);
  const fy = floorY(world);
  let x = world.width * 0.12;
  for (let i = 0; i < 14; i++) {
    addBody(world, makeBody('box', x, fy - 34, {
      w: 14, h: 68, material: 'red', color: i % 2 ? 'red' : 'blue', restitution: 0.25,
    }));
    x += 52;
  }
  // Ramp up to a platform, then a second row falling the other way.
  const ramp = addBody(world, makeBody('box', x + 90, fy - 90, {
    w: 180, h: 16, angle: -0.42, material: 'steel', color: 'steel', fixed: true,
  }));
  void ramp;
  const platform = addBody(world, makeBody('box', x + 220, fy - 150, {
    w: 200, h: 18, material: 'wood', color: 'wood', fixed: true,
  }));
  void platform;
  starBody(world, x + 220, fy - 190);
  ball(world, x + 40, fy - 260, 22, 'green');
  ball(world, world.width * 0.06, fy - 20, 20, 'red');
  return [];
}

// A driveable car: wooden chassis on two wheels, pinned by rods.
// Arrow keys spin the wheels; it can climb the ramp and smash towers.
export function buildCar(world, x = null, y = null) {
  const fy = floorY(world);
  const cx = x ?? world.width * 0.2;
  const cy = y ?? fy - 60;
  const chassis = addBody(world, makeBody('box', cx, cy - 26, {
    w: 150, h: 30, material: 'red', color: 'red', restitution: 0.2,
  }));
  const wheelL = addBody(world, makeBody('circle', cx - 48, cy + 6, {
    r: 26, material: 'rubber', color: 'rubber', restitution: 0.3, isWheel: true,
  }));
  const wheelR = addBody(world, makeBody('circle', cx + 48, cy + 6, {
    r: 26, material: 'rubber', color: 'rubber', restitution: 0.3, isWheel: true,
  }));
  addRod(world, chassis, wheelL, -48, 12, 0, 0, 1);
  addRod(world, chassis, wheelR, 48, 12, 0, 0, 1);
  chassis.isCar = true;
  wheelL.isWheel = true;
  wheelR.isWheel = true;
  world.car = { chassis, wheelL, wheelR };
  return [chassis, wheelL, wheelR];
}

// A wrecking ball on a chain from a crane arm, mid-swing.
export function buildWrecker(world) {
  clearWorld(world);
  const fy = floorY(world);
  const anchorX = world.width * 0.5, anchorY = 110;
  // Crane mast and arm (fixed).
  addBody(world, makeBody('box', world.width * 0.5, 60, {
    w: 420, h: 18, material: 'steel', color: 'steel', fixed: true,
  }));
  addBody(world, makeBody('box', world.width * 0.5 - 190, 150, {
    w: 22, h: 180, material: 'steel', color: 'steel', fixed: true,
  }));
  const ballBody = addBody(world, makeBody('circle', anchorX + 190, 300, {
    r: 44, material: 'steel', color: 'steel', restitution: 0.25,
  }));
  ballBody.isWrecker = true;
  // Chain: anchor -> links -> ball.
  let prev = { x: anchorX, y: anchorY, fixed: true, invMass: 0 };
  const links = 5;
  for (let i = 1; i <= links; i++) {
    const t = i / links;
    const link = addBody(world, makeBody('circle', anchorX + 190 * t, anchorY + (300 - anchorY) * t, {
      r: 7, material: 'steel', color: 'steel', restitution: 0.1,
    }));
    link.mass = 0.4;
    link.invMass = 1 / 0.4;
    addRod(world, prev, link, 0, 0, 0, 0, 1);
    prev = link;
  }
  addRod(world, prev, ballBody, 0, 0, 0, 0, 1);
  ballBody.vx = 320;
  world.wrecker = ballBody;
  // A small tower to smash.
  const cx = world.width * 0.82;
  for (let r = 0; r < 5; r++) {
    const y = fy - 12 - r * 26;
    woodBlock(world, cx - 40, y, 64, 24);
    woodBlock(world, cx + 40, y, 64, 24);
  }
  starBody(world, cx, fy - 12 - 5 * 26 - 30);
  return [];
}

export const PRESETS = {
  tower: buildTower,
  bridge: buildBridge,
  pyramid: buildPyramid,
  domino: buildDomino,
  car: (world) => { clearWorld(world); buildCar(world); return []; },
  wrecker: buildWrecker,
};

// A lively default scene so the first paint already shows a sandbox in play.
export function buildOpening(world) {
  buildTower(world);
  const fy = floorY(world);
  ball(world, world.width * 0.42, fy - 260, 20, 'green');
  ball(world, world.width * 0.5, fy - 320, 16, 'blue');
}
