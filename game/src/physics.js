// Tumbleworks physics engine: a small original 2D rigid-body engine.
// Gravity, box/circle collision (SAT for boxes, closest-point for circles),
// restitution, Coulomb friction, sleeping bodies and distance constraints
// (chains, car axles). No external library.

export const GRAVITY = 1500;
export const WORLD_W = 1280;
export const WORLD_H = 560;

let nextBodyId = 1;

export function makeBody(opts) {
  const b = {
    id: nextBodyId++,
    shape: opts.shape || 'box',
    x: opts.x || 0, y: opts.y || 0,
    vx: opts.vx || 0, vy: opts.vy || 0,
    angle: opts.angle || 0, av: opts.av || 0,
    w: opts.w || 50, h: opts.h || 50, r: opts.r || 25,
    mass: opts.mass || 1, restitution: opts.restitution ?? 0.25,
    friction: opts.friction ?? 0.55, static: !!opts.static,
    color: opts.color || '#e07a3f', label: opts.label || '',
    kind: opts.kind || 'box', sleeping: false, sleepTimer: 0, supported: false,
    group: opts.group || 0, bornAt: 0,
  };
  b.invMass = b.static ? 0 : 1 / b.mass;
  const inertia = b.shape === 'circle'
    ? 0.5 * b.mass * b.r * b.r
    : (b.mass * (b.w * b.w + b.h * b.h)) / 12;
  b.invInertia = b.static ? 0 : 1 / inertia;
  return b;
}

export function createWorld(onImpact) {
  const world = {
    bodies: [], constraints: [], time: 0, impacts: 0,
    onImpact: onImpact || null, groundY: WORLD_H - 26,
  };
  // Static ground + side walls + ceiling (invisible walls keep parts in the yard).
  world.bodies.push(makeBody({ shape: 'box', x: WORLD_W / 2, y: world.groundY + 26, w: WORLD_W + 400, h: 52, static: true, color: '#7a5230', kind: 'ground' }));
  world.bodies.push(makeBody({ shape: 'box', x: -26, y: WORLD_H / 2, w: 52, h: WORLD_H * 2, static: true, color: '#7a5230', kind: 'wall' }));
  world.bodies.push(makeBody({ shape: 'box', x: WORLD_W + 26, y: WORLD_H / 2, w: 52, h: WORLD_H * 2, static: true, color: '#7a5230', kind: 'wall' }));
  return world;
}

export function addBody(world, body) {
  body.bornAt = world.time;
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  const i = world.bodies.indexOf(body);
  if (i >= 0) world.bodies.splice(i, 1);
  world.constraints = world.constraints.filter((c) => c.a !== body && c.b !== body);
}

export function addConstraint(world, c) { world.constraints.push(c); return c; }

export function clearDynamic(world) {
  world.bodies = world.bodies.filter((b) => b.static);
  world.constraints = [];
  world.impacts = 0;
}

function boxCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return pts.map(([px, py]) => ({ x: b.x + px * c - py * s, y: b.y + px * s + py * c }));
}

function projectCorners(corners, ax, ay) {
  let mn = Infinity, mx = -Infinity;
  for (const p of corners) { const d = p.x * ax + p.y * ay; if (d < mn) mn = d; if (d > mx) mx = d; }
  return [mn, mx];
}

function pointInBox(px, py, b) {
  const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
  const dx = px - b.x, dy = py - b.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) <= b.w / 2 + 0.5 && Math.abs(ly) <= b.h / 2 + 0.5;
}

// The contact point is the average of the corners that actually touch:
// the midpoint of the two centres is a terrible lever arm when one body
// is huge (the ground's centre is far from a box resting on it), and it
// spins boxes for no reason.
function contactPoint(a, b, ca, cb) {
  const pts = [];
  for (const p of ca) if (pointInBox(p.x, p.y, b)) pts.push(p);
  for (const p of cb) if (pointInBox(p.x, p.y, a)) pts.push(p);
  if (pts.length === 0) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  let x = 0, y = 0;
  for (const p of pts) { x += p.x; y += p.y; }
  return { x: x / pts.length, y: y / pts.length };
}

function collideBoxBox(a, b) {
  const ca = boxCorners(a), cb = boxCorners(b);
  const axes = [];
  for (const [c, s] of [[Math.cos(a.angle), Math.sin(a.angle)], [Math.cos(b.angle), Math.sin(b.angle)]]) {
    axes.push([c, s]); axes.push([-s, c]);
  }
  let minOverlap = Infinity, best = null;
  // For a contact with a static body (the ground, the walls), the normal
  // must come from the static body's faces — a tilted thin box on flat
  // ground is pushed straight up, never sideways along its own tilted
  // axis. Using the box's own axis as the normal shoves it sideways and
  // breaks domino chains (the tile slides away from the next tile).
  let staticMin = Infinity, staticBest = null;
  const staticBody = a.static ? a : (b.static ? b : null);
  for (const [ax, ay] of axes) {
    const [mnA, mxA] = projectCorners(ca, ax, ay);
    const [mnB, mxB] = projectCorners(cb, ax, ay);
    const overlap = Math.min(mxA, mxB) - Math.max(mnA, mnB);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) { minOverlap = overlap; best = [ax, ay]; }
    if (staticBody) {
      const alongStatic = Math.abs(ax - Math.cos(staticBody.angle)) < 0.01 || Math.abs(ay - Math.sin(staticBody.angle)) < 0.01
        || Math.abs(ax + Math.sin(staticBody.angle)) < 0.01 || Math.abs(ay - Math.cos(staticBody.angle)) < 0.01;
      if (alongStatic && overlap < staticMin) { staticMin = overlap; staticBest = [ax, ay]; }
    }
  }
  if (staticBest) { minOverlap = staticMin; best = staticBest; }
  let [nx, ny] = best;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  const pt = contactPoint(a, b, ca, cb);
  return { nx, ny, depth: minOverlap, px: pt.x, py: pt.y };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy), sum = a.r + b.r;
  if (dist >= sum || dist === 0) return null;
  return { nx: dx / dist, ny: dy / dist, depth: sum - dist, px: (a.x + b.x) / 2, py: (a.y + b.y) / 2 };
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const cx = Math.max(-box.w / 2, Math.min(box.w / 2, lx));
  const cy = Math.max(-box.h / 2, Math.min(box.h / 2, ly));
  const ddx = lx - cx, ddy = ly - cy;
  const distSq = ddx * ddx + ddy * ddy;
  if (distSq > circle.r * circle.r) return null;
  const cc = Math.cos(box.angle), ss = Math.sin(box.angle);
  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const nx = (ddx / dist) * cc - (ddy / dist) * ss;
    const ny = (ddx / dist) * ss + (ddy / dist) * cc;
    return { nx, ny, depth: circle.r - dist, px: box.x + cx * cc - cy * ss, py: box.y + cx * ss + cy * cc };
  }
  // Circle centre inside the box: push out along the smallest penetration axis.
  const px = box.w / 2 - Math.abs(lx), py = box.h / 2 - Math.abs(ly);
  if (px < py) {
    const sgn = lx >= 0 ? 1 : -1;
    return { nx: sgn * cc, ny: sgn * ss, depth: circle.r + px, px: circle.x, py: circle.y };
  }
  const sgn = ly >= 0 ? 1 : -1;
  return { nx: -sgn * ss, ny: sgn * cc, depth: circle.r + py, px: circle.x, py: circle.y };
}

function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle') { const r = collideCircleBox(a, b); return r ? { nx: -r.nx, ny: -r.ny, depth: r.depth, px: r.px, py: r.py } : null; }
  if (b.shape === 'circle') return collideCircleBox(b, a);
  return collideBoxBox(a, b);
}

function resolveCollision(world, a, b, col, h, reportImpact) {
  // Linear impulse at the contact, plus a small spin from off-centre hits.
  // The spin is deliberately tiny and damped (see stepWorld): a full
  // rotational solve with a single midpoint contact winds spin up without
  // bound when boxes sit side by side, so spin here is flavour, not load
  // bearing. Real toppling comes from the gravity torque in stepWorld.
  // Relative velocity AT THE CONTACT POINT, including spin: a falling
  // domino's centre barely moves, so a centre-only vn reads ~0 and the
  // next tile never wakes and never gets pushed. The impulse itself stays
  // linear (plus the small spin term below) so spin cannot wind up.
  const raX0 = col.px - a.x, raY0 = col.py - a.y;
  const rbX0 = col.px - b.x, rbY0 = col.py - b.y;
  const rvx = (b.vx - b.av * rbY0) - (a.vx - a.av * raY0);
  const rvy = (b.vy + b.av * rbX0) - (a.vy + a.av * raX0);
  const vn = rvx * col.nx + rvy * col.ny;
  const impactSpeed = -vn;
  if (impactSpeed > 25) { a.sleeping = false; b.sleeping = false; }
  const invA = a.sleeping ? 0 : a.invMass;
  const invB = b.sleeping ? 0 : b.invMass;
  const invSum = invA + invB;
  if (invSum === 0) return;
  // Baumgarte bias: a resting stack has ~zero relative velocity (gravity
  // pulls every box down together), so a plain impulse never fires. The
  // bias turns penetration into a separating velocity, which is what makes
  // stacks stand still instead of slowly sinking into each other.
  const bias = Math.min(30, (0.1 / h) * Math.max(0, col.depth - 2));
  if (vn < 0 || bias > 0) {
    // Restitution only for genuinely hard hits; resting contacts get e=0
    // so stacked boxes do not bounce and jitter forever.
    const e = impactSpeed > 60 ? Math.min(a.restitution, b.restitution) : 0;
    const j = (-(1 + e) * Math.min(vn, 0) + bias) / invSum;
    const ix = j * col.nx, iy = j * col.ny;
    a.vx -= ix * invA; a.vy -= iy * invA;
    b.vx += ix * invB; b.vy += iy * invB;
    // Tangential friction impulse (contact-point velocity, as above).
    const tx = -col.ny, ty = col.nx;
    const vt = rvx * tx + rvy * ty;
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = Math.max(-mu * j, Math.min(mu * j, -vt / invSum));
    a.vx -= jt * tx * invA; a.vy -= jt * ty * invA;
    b.vx += jt * tx * invB; b.vy += jt * ty * invB;
    // A little spin from off-centre hits, so boxes tumble instead of
    // sliding flat. Kept small and clamped in stepWorld.
    const raX = col.px - a.x, raY = col.py - a.y;
    const rbX = col.px - b.x, rbY = col.py - b.y;
    a.av -= (raX * iy - raY * ix) * (a.sleeping ? 0 : a.invInertia) * 0.5;
    b.av += (rbX * iy - rbY * ix) * (b.sleeping ? 0 : b.invInertia) * 0.5;
    if (impactSpeed > 130 && reportImpact) {
      world.impacts++;
      if (world.onImpact) world.onImpact(a, b, impactSpeed, col.px, col.py);
    }
  }
  // Mark support: a body with something solid underneath it can tip.
  if (col.ny > 0.6) a.supported = true;
  if (col.ny < -0.6) b.supported = true;
  // Positional correction so parts never sink into each other.
  const percent = 0.75, slop = 0.5;
  const corr = (Math.max(col.depth - slop, 0) / invSum) * percent;
  a.x -= col.nx * corr * invA; a.y -= col.ny * corr * invA;
  b.x += col.nx * corr * invB; b.y += col.ny * corr * invB;
}

function solveConstraints(world) {
  for (const c of world.constraints) {
    if (c.type === 'anchor') {
      const dx = c.a.x - c.px, dy = c.a.y - c.py;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - c.rest) / dist;
      c.a.x -= dx * diff * 0.9; c.a.y -= dy * diff * 0.9;
      const vn = (c.a.vx * dx + c.a.vy * dy) / dist;
      c.a.vx -= (dx / dist) * vn * 0.9; c.a.vy -= (dy / dist) * vn * 0.9;
    } else if (c.type === 'distance') {
      const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - c.rest) / dist;
      const sum = c.a.invMass + c.b.invMass;
      if (sum === 0) continue;
      const ka = c.a.invMass / sum, kb = c.b.invMass / sum;
      c.a.x += dx * diff * ka; c.a.y += dy * diff * ka;
      c.b.x -= dx * diff * kb; c.b.y -= dy * diff * kb;
    }
  }
}

export function stepWorld(world, dt) {
  world.time += dt;
  const sub = 2, h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const b of world.bodies) {
      if (b.static || b.sleeping) continue;
      b.vy += GRAVITY * h;
      // Gravity torque for a supported box: below its critical angle the
      // contact restores it flat (towers stand); past it — when the centre
      // of mass hangs past the support edge — it keeps toppling (dominoes
      // fall). Critical angle comes from the shape: atan(w/h), so a thin
      // domino tips at ~14 deg while a square box holds to ~45 deg.
      // Without this the engine has no torque from gravity at all, since
      // gravity acts at the centre of mass, and leaning parts freeze.
      if (b.supported && b.shape === 'box') {
        const crit = Math.atan(b.w / b.h);
        const quarter = Math.PI / 2;
        let tilt = ((b.angle % quarter) + quarter) % quarter;
        if (tilt > quarter / 2) tilt -= quarter;
        if (Math.abs(tilt) >= crit) b.av += Math.sin(tilt) * 8 * h;
        else b.av -= Math.sin(tilt) * 10 * h;
        // A toppling domino pivots on its bottom edge, so its centre
        // travels in the fall direction as it rotates — without this the
        // tile spins in place and its top never reaches the next tile.
        if (b.kind === 'domino' && Math.abs(tilt) > 0.15) {
          b.vx += Math.sign(tilt) * 200 * h;
        }
      }
      b.vx *= 0.999; b.vy *= 0.999; b.av *= 0.985;
      if (b.shape === 'box') b.av = Math.max(-3, Math.min(3, b.av));
      b.x += b.vx * h; b.y += b.vy * h; b.angle += b.av * h;
      if (b.angle > Math.PI) b.angle -= Math.PI * 2;
      if (b.angle < -Math.PI) b.angle += Math.PI * 2;
      // Sleep when a body has come to rest on something — but never while
      // it is tilted: a leaning domino must keep falling, not freeze mid-air.
      const speed = Math.hypot(b.vx, b.vy) + Math.abs(b.av) * 30;
      const quarter = Math.PI / 2;
      const tiltRaw = ((b.angle % quarter) + quarter) % quarter;
      const tilt = Math.min(tiltRaw, quarter - tiltRaw);
      if (speed < 40 && tilt < 0.15) {
        b.sleepTimer += h;
        if (b.sleepTimer > 0.5) { b.sleeping = true; b.vx = 0; b.vy = 0; b.av = 0; }
      } else b.sleepTimer = 0;
    }
    // Sequential-impulse iterations: one pass only propagates the ground's
    // cancellation one link up a stack, so tall stacks sink and jitter.
    // Three passes let a resting chain settle like a real pile.
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < world.bodies.length; i++) {
        for (let j = i + 1; j < world.bodies.length; j++) {
          const a = world.bodies[i], b = world.bodies[j];
          if (a.invMass === 0 && b.invMass === 0) continue;
          if (a.sleeping && b.sleeping) continue;
          if (a.sleeping && b.static) continue;
          if (b.sleeping && a.static) continue;
          const col = collide(a, b);
          if (col) resolveCollision(world, a, b, col, h, iter === 0);
        }
      }
    }
    for (let k = 0; k < 3; k++) solveConstraints(world);
  }
}

export function wakeBody(b) { b.sleeping = false; b.sleepTimer = 0; }

export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.static) continue;
    if (b.shape === 'circle') { if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b; }
    else {
      const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
      const dx = x - b.x, dy = y - b.y;
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
    }
  }
  return null;
}

export function dynamicBodies(world) { return world.bodies.filter((b) => !b.static); }
