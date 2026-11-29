// Tumbleworks physics engine — circles and boxes, gravity, SAT collision,
// impulse resolution, distance joints (rods) and a mouse spring for grabbing.
// No dependencies, no network: pure arithmetic over plain body objects.

export const GRAVITY = 1400; // px / s^2 at 1.0x

export function makeBody(kind, x, y, opts = {}) {
  const body = {
    kind, // 'circle' | 'box'
    x, y, vx: 0, vy: 0,
    angle: opts.angle || 0,
    angVel: 0,
    fixed: !!opts.fixed,
    material: opts.material || 'wood',
    restitution: opts.restitution ?? 0.35,
    friction: opts.friction ?? 0.6,
    id: opts.id || ('b' + Math.random().toString(36).slice(2, 9)),
    dead: false,
    color: opts.color || null,
    label: opts.label || null,
    isStar: !!opts.isStar,
    isWheel: !!opts.isWheel,
    scored: false,
    sleep: 0,
  };
  if (kind === 'circle') {
    body.r = opts.r || 20;
    body.mass = Math.PI * body.r * body.r / 400;
  } else {
    body.w = opts.w || 60;
    body.h = opts.h || 24;
    body.mass = (body.w * body.h) / 400;
  }
  body.invMass = body.fixed ? 0 : 1 / body.mass;
  // Moment of inertia (circle: 1/2 m r^2, box: m(w^2+h^2)/12), scaled for play.
  body.inertia = kind === 'circle'
    ? 0.5 * body.mass * body.r * body.r
    : body.mass * (body.w * body.w + body.h * body.h) / 12;
  body.invInertia = body.fixed ? 0 : 1 / body.inertia;
  return body;
}

export function makeWorld(width, height) {
  return {
    width, height,
    gravity: GRAVITY,
    bodies: [],
    joints: [], // {a, b, ax, ay, bx, by, rest, stiff}
    particles: [],
    popups: [],
    shake: 0,
    time: 0,
    impacts: [], // {x, y, power} drained each frame for sound/effects
  };
}

export function addBody(world, body) {
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  body.dead = true;
}

export function addRod(world, a, b, ax, ay, bx, by, stiff = 1) {
  const dx = (b.x + bx) - (a.x + ax);
  const dy = (b.y + by) - (a.y + ay);
  const joint = { a, b, ax, ay, bx, by, rest: Math.hypot(dx, dy), stiff };
  world.joints.push(joint);
  return joint;
}

// ---- geometry helpers -------------------------------------------------
function boxCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return pts.map(([px, py]) => ({
    x: b.x + px * c - py * s,
    y: b.y + px * s + py * c,
  }));
}

function boxAxes(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function project(corners, ax) {
  let min = Infinity, max = -Infinity;
  for (const p of corners) {
    const d = p.x * ax.x + p.y * ax.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function applyImpulse(body, ix, iy, px, py) {
  if (body.fixed) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x, ry = py - body.y;
  body.angVel += body.invInertia * (rx * iy - ry * ix);
}

function resolvePair(world, a, b, nx, ny, depth, px, py) {
  // Positional correction, split by inverse mass.
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  const percent = 0.8;
  const corr = (depth * percent) / totalInv;
  a.x -= nx * corr * a.invMass;
  a.y -= ny * corr * a.invMass;
  b.x += nx * corr * b.invMass;
  b.y += ny * corr * b.invMass;

  // Relative velocity at the contact point.
  const rax = px - a.x, ray = py - a.y;
  const rbx = px - b.x, rby = py - b.y;
  const avx = a.vx - a.angVel * ray, avy = a.vy + a.angVel * rax;
  const bvx = b.vx - b.angVel * rby, bvy = b.vy + b.angVel * rbx;
  const rvx = bvx - avx, rvy = bvy - avy;
  const vn = rvx * nx + rvy * ny;
  if (vn > 0) return; // separating
  const e = Math.min(a.restitution, b.restitution);
  const rnA = rax * ny - ray * nx;
  const rnB = rbx * ny - rby * nx;
  const kn = totalInv + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  const jn = -(1 + e) * vn / kn;
  const ix = jn * nx, iy = jn * ny;
  applyImpulse(a, -ix, -iy, px, py);
  applyImpulse(b, ix, iy, px, py);

  // Coulomb friction along the tangent.
  const tx = -ny, ty = nx;
  const vt = (bvx - avx) * tx + (bvy - avy) * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  const rtA = rax * ty - ray * tx;
  const rtB = rbx * ty - rby * tx;
  const kt = totalInv + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
  let jt = -vt / kt;
  jt = Math.max(-jn * mu, Math.min(jn * mu, jt));
  applyImpulse(a, -jt * tx, -jt * ty, px, py);
  applyImpulse(b, jt * tx, jt * ty, px, py);

  const power = Math.abs(vn);
  if (power > 180) {
    world.impacts.push({ x: px, y: py, power });
    if (power > 700) world.shake = Math.min(14, world.shake + power / 160);
  }
}

function collideCircleCircle(world, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const depth = a.r + b.r - dist;
  if (depth <= 0) return;
  const nx = dist > 0.001 ? dx / dist : 1, ny = dist > 0.001 ? dy / dist : 0;
  resolvePair(world, a, b, nx, ny, depth, a.x + nx * a.r, a.y + ny * a.r);
}

function collideCircleBox(world, circle, box) {
  // Work in the box's local frame.
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const hw = box.w / 2, hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let nx, ny, depth, px, py;
  if (cx === lx && cy === ly) {
    // Circle centre inside the box: push out along the smallest axis.
    const ox = hw - Math.abs(lx), oy = hh - Math.abs(ly);
    if (ox < oy) { nx = lx >= 0 ? 1 : -1; ny = 0; depth = ox + circle.r; }
    else { nx = 0; ny = ly >= 0 ? 1 : -1; depth = oy + circle.r; }
    const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
    const wx = nx * wc - ny * ws, wy = nx * ws + ny * wc;
    px = circle.x; py = circle.y;
    resolvePair(world, box, circle, wx, wy, depth, px, py);
    return;
  }
  const ddx = lx - cx, ddy = ly - cy;
  const dist = Math.hypot(ddx, ddy);
  if (dist >= circle.r) return;
  depth = circle.r - dist;
  const lnx = ddx / dist, lny = ddy / dist;
  const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
  nx = lnx * wc - lny * ws;
  ny = lnx * ws + lny * wc;
  px = box.x + (cx * wc - cy * ws);
  py = box.y + (cx * ws + cy * wc);
  resolvePair(world, box, circle, nx, ny, depth, px, py);
}

function collideBoxBox(world, a, b) {
  const ca = boxCorners(a), cb = boxCorners(b);
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let minOverlap = Infinity, bestAxis = null;
  for (const ax of axes) {
    const pa = project(ca, ax), pb = project(cb, ax);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return;
    if (overlap < minOverlap) { minOverlap = overlap; bestAxis = ax; }
  }
  // Face the axis from a toward b.
  let nx = bestAxis.x, ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  // Contact point: average of the deepest corners of b inside a's span.
  let px = (a.x + b.x) / 2, py = (a.y + b.y) / 2, n = 0;
  for (const p of [...ca, ...cb]) { px += p.x; py += p.y; n++; }
  px /= n; py /= n;
  resolvePair(world, a, b, nx, ny, minOverlap, px, py);
}

function collideWithWalls(world, b) {
  const w = world.width, h = world.height;
  const floorY = h - 46;
  if (b.kind === 'circle') {
    if (b.y + b.r > floorY) {
      b.y = floorY - b.r;
      if (b.vy > 0) {
        if (b.vy > 240) world.impacts.push({ x: b.x, y: floorY, power: b.vy });
        b.vy = -b.vy * b.restitution;
        b.vx *= 0.985;
      }
      b.angVel *= 0.98;
    }
    if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx) * b.restitution; }
    if (b.x + b.r > w) { b.x = w - b.r; b.vx = -Math.abs(b.vx) * b.restitution; }
    if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy) * 0.4; }
  } else {
    const corners = boxCorners(b);
    let minY = Infinity;
    for (const p of corners) minY = Math.min(minY, p.y);
    const radius = Math.hypot(b.w, b.h) / 2;
    if (minY < 0) { b.y += -minY; if (b.vy < 0) b.vy = 0; }
    // Floor: push the box up by its lowest corner.
    let maxY = -Infinity;
    for (const p of corners) maxY = Math.max(maxY, p.y);
    if (maxY > floorY) {
      b.y -= (maxY - floorY);
      if (b.vy > 0) {
        if (b.vy > 240) world.impacts.push({ x: b.x, y: floorY, power: b.vy });
        b.vy = -b.vy * b.restitution;
        b.vx *= 0.96;
        b.angVel *= 0.9;
      }
    }
    if (b.x - radius < 0) { b.x = radius; b.vx = Math.abs(b.vx) * 0.3; }
    if (b.x + radius > w) { b.x = w - radius; b.vx = -Math.abs(b.vx) * 0.3; }
  }
}

export function explode(world, x, y, radius = 260, power = 2600) {
  for (const b of world.bodies) {
    if (b.fixed || b.dead) continue;
    const dx = b.x - x, dy = b.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius + 60) continue;
    const fall = Math.max(0.15, 1 - d / (radius + 60));
    const nx = d > 1 ? dx / d : 0, ny = d > 1 ? dy / d : -1;
    b.vx += nx * power * fall * b.invMass * 8;
    b.vy += (ny * power * fall - 500 * fall) * b.invMass * 8;
    b.angVel += (Math.random() - 0.5) * 14 * fall;
  }
  world.shake = 16;
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 520;
    world.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160,
      life: 0.5 + Math.random() * 0.6, max: 1.1,
      size: 3 + Math.random() * 6,
      color: ['#ffd94a', '#ff8a3d', '#ff5a3d', '#fff3c4'][i % 4],
    });
  }
  world.impacts.push({ x, y, power: 900 });
}

export function stepWorld(world, dt, mouse) {
  world.time += dt;
  world.impacts.length = 0;
  const sub = 3;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const b of world.bodies) {
      if (b.fixed || b.dead) continue;
      b.vy += world.gravity * h;
      // Light air drag so fast parts settle instead of sliding forever.
      const drag = 1 - 0.12 * h;
      b.vx *= drag;
      b.vy *= 1 - 0.02 * h;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.angVel * h;
      b.angVel *= (1 - 0.06 * h);
    }
    // Mouse spring: grab and fling.
    if (mouse && mouse.body && !mouse.body.dead) {
      const b = mouse.body;
      const k = 0.09, damp = 0.86;
      const fx = (mouse.x - b.x) * k * 60;
      const fy = (mouse.y - b.y) * k * 60;
      b.vx = b.vx * damp + fx * h * 60 * 0.16;
      b.vy = b.vy * damp + fy * h * 60 * 0.16;
      b.angVel *= 0.92;
    }
    // Distance joints, a few relaxation passes.
    for (let it = 0; it < 4; it++) {
      for (const j of world.joints) {
        if (j.a.dead || j.b.dead) continue;
        const ax = j.a.x + j.ax, ay = j.a.y + j.ay;
        const bx = j.b.x + j.bx, by = j.b.y + j.by;
        const dx = bx - ax, dy = by - ay;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = (d - j.rest) / d;
        const wa = j.a.invMass, wb = j.b.invMass;
        const sum = wa + wb;
        if (sum === 0) continue;
        const corr = diff * 0.5 * j.stiff;
        j.a.x += dx * corr * (wa / sum);
        j.a.y += dy * corr * (wa / sum);
        j.b.x -= dx * corr * (wb / sum);
        j.b.y -= dy * corr * (wb / sum);
      }
    }
    // Pairwise collisions (n is small in a sandbox; brute force is fine).
    const list = world.bodies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead) continue;
      for (let k = i + 1; k < list.length; k++) {
        const b = list[k];
        if (b.dead || (a.fixed && b.fixed)) continue;
        if (a.kind === 'circle' && b.kind === 'circle') collideCircleCircle(world, a, b);
        else if (a.kind === 'circle') collideCircleBox(world, a, b);
        else if (b.kind === 'circle') collideCircleBox(world, b, a);
        else collideBoxBox(world, a, b);
      }
      collideWithWalls(world, a);
    }
  }
  world.bodies = world.bodies.filter((b) => !b.dead);
  world.joints = world.joints.filter((j) => !j.a.dead && !j.b.dead);
  // Particles and popups age out.
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 900 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const p of world.popups) { p.life -= dt; p.y -= 34 * dt; }
  world.popups = world.popups.filter((p) => p.life > 0);
  world.shake = Math.max(0, world.shake - dt * 26);
}

export function burstParticles(world, x, y, color, count = 14, speed = 260) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
      life: 0.4 + Math.random() * 0.5, max: 0.9,
      size: 2 + Math.random() * 4, color,
    });
  }
}
