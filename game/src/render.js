// Tumbleworks renderer — canvas 2D. Sky, workshop backdrop, materials with
// texture and weight, impact particles, score popups and the mouse tether.

const MATERIAL = {
  wood: { base: '#c98f4e', dark: '#a06a2e', light: '#e0aa63', line: '#8a5a24' },
  steel: { base: '#7d93a8', dark: '#55697d', light: '#a9bccd', line: '#46586a' },
  rubber: { base: '#3d4b5c', dark: '#2a3542', light: '#5a6d80', line: '#222c37' },
  stone: { base: '#9a938a', dark: '#6f6862', light: '#bdb5ab', line: '#5d5750' },
  glass: { base: '#8fd0dd', dark: '#5da8b8', light: '#c4e9f0', line: '#4a8a99' },
  gold: { base: '#ffd94a', dark: '#d9a91f', light: '#ffec9e', line: '#a87f0e' },
  red: { base: '#d95f4b', dark: '#a83a2c', light: '#ef8a72', line: '#8a2f22' },
  green: { base: '#6fae5f', dark: '#4c7f42', light: '#93c985', line: '#3c6234' },
  blue: { base: '#5b8fd9', dark: '#3a68a8', light: '#8ab4ea', line: '#2f5488' },
};

export function materialColors(name) {
  return MATERIAL[name] || MATERIAL.wood;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackdrop(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#8ec7e8');
  sky.addColorStop(0.55, '#cfe8f5');
  sky.addColorStop(0.56, '#e8d9a8');
  sky.addColorStop(1, '#d9c48a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Distant hills and clouds.
  ctx.fillStyle = 'rgba(122, 158, 110, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, h - 180);
  ctx.quadraticCurveTo(w * 0.25, h - 300, w * 0.5, h - 190);
  ctx.quadraticCurveTo(w * 0.75, h - 280, w, h - 170);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const [cx, cy, s] of [[180, 90, 1], [520, 60, 0.7], [900, 110, 0.9], [1150, 70, 0.6]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 22 * s, 0, Math.PI * 2);
    ctx.arc(cx + 26 * s, cy + 4 * s, 17 * s, 0, Math.PI * 2);
    ctx.arc(cx - 26 * s, cy + 5 * s, 15 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Workshop floor with plank seams.
  const floorY = h - 46;
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(0, floorY, w, 46);
  ctx.fillStyle = '#a37f52';
  ctx.fillRect(0, floorY, w, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = 14; x < w; x += 72) ctx.fillRect(x, floorY + 6, 3, 40);
  ctx.fillStyle = '#6f5433';
  ctx.fillRect(0, floorY + 40, w, 6);
}

function drawCircleBody(ctx, b) {
  const m = materialColors(b.color || (b.isWheel ? 'rubber' : 'red'));
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  const grad = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.1, 0, 0, b.r);
  grad.addColorStop(0, m.light);
  grad.addColorStop(0.7, m.base);
  grad.addColorStop(1, m.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = m.line;
  ctx.stroke();
  if (b.isWheel) {
    ctx.fillStyle = m.dark;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = m.light; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.42, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = m.light;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * b.r * 0.68, Math.sin(a) * b.r * 0.68, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Shine arc so balls read as solid and bouncy.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, b.r * 0.62, Math.PI * 1.1, Math.PI * 1.6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBoxBody(ctx, b) {
  const m = materialColors(b.color || 'wood');
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  const grad = ctx.createLinearGradient(0, -hh, 0, hh);
  grad.addColorStop(0, m.light);
  grad.addColorStop(0.5, m.base);
  grad.addColorStop(1, m.dark);
  ctx.fillStyle = grad;
  roundRect(ctx, -hw, -hh, b.w, b.h, Math.min(5, hh * 0.5));
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = m.line;
  ctx.stroke();
  if (b.color === 'wood' || !b.color) {
    // Wood grain.
    ctx.strokeStyle = 'rgba(122, 82, 32, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-hw + 6, -hh * 0.3);
    ctx.lineTo(hw - 6, -hh * 0.3);
    ctx.moveTo(-hw + 6, hh * 0.35);
    ctx.lineTo(hw - 6, hh * 0.35);
    ctx.stroke();
    // End bolts.
    ctx.fillStyle = m.dark;
    ctx.beginPath(); ctx.arc(-hw + 8, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hw - 8, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (b.color === 'steel') {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-hw + 5, -hh + 4, b.w - 10, 4);
  }
  ctx.restore();
}

export function drawStar(ctx, x, y, r, color = '#ffd94a') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#a87f0e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawBody(ctx, b) {
  if (b.isStar) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    drawStar(ctx, 0, 0, 26);
    ctx.restore();
    return;
  }
  if (b.kind === 'circle') drawCircleBody(ctx, b);
  else drawBoxBody(ctx, b);
}

export function drawWorld(ctx, world, opts = {}) {
  const { width: w, height: h } = world;
  ctx.save();
  if (world.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackdrop(ctx, w, h);

  // Rods (joints) first, under bodies.
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#4a3421';
  for (const j of world.joints) {
    if (j.a.dead || j.b.dead) continue;
    ctx.beginPath();
    ctx.moveTo(j.a.x + j.ax, j.a.y + j.ay);
    ctx.lineTo(j.b.x + j.bx, j.b.y + j.by);
    ctx.stroke();
  }

  // Motion trails: faint ghost of fast bodies.
  if (opts.trails) {
    ctx.globalAlpha = 0.18;
    for (const b of world.bodies) {
      if (b.fixed || b.dead) continue;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp < 260) continue;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x - b.vx * 0.05, b.y - b.vy * 0.05, (b.kind === 'circle' ? b.r : 12), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  for (const b of world.bodies) {
    if (!b.dead) drawBody(ctx, b);
  }

  // Particles.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Score popups.
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  for (const p of world.popups) {
    ctx.globalAlpha = Math.max(0, p.life / 1.1);
    ctx.fillStyle = '#fff3c4';
    ctx.strokeStyle = '#7a5a10';
    ctx.lineWidth = 4;
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;

  // Grab tether.
  if (opts.mouse && opts.mouse.body && !opts.mouse.body.dead) {
    ctx.strokeStyle = 'rgba(255, 217, 138, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(opts.mouse.x, opts.mouse.y);
    ctx.lineTo(opts.mouse.body.x, opts.mouse.body.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e8a33d';
    ctx.beginPath();
    ctx.arc(opts.mouse.x, opts.mouse.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5a10';
    ctx.stroke();
  }
  ctx.restore();
}
