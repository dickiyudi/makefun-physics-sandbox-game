// Tumbleworks renderer: draws the yard, the bodies, chains, dust and goals
// on a 2D canvas. Everything is drawn from code — no image assets.

export function drawStar(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y); ctx.fillStyle = color; ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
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

export function drawBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y); ctx.rotate(b.angle);
  if (b.shape === 'circle') {
    const grad = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, b.r * 0.1, 0, 0, b.r);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.25, b.color); grad.addColorStop(1, shade(b.color, -40));
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
    // Spokes so rolling is visible.
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(b.r * 0.85, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-b.r * 0.6, b.r * 0.6); ctx.stroke();
    if (b.label === 'wrecker') {
      ctx.fillStyle = '#123'; ctx.font = `900 ${Math.max(12, b.r * 0.55)}px Trebuchet MS, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('💣', 0, 1);
    }
  } else {
    const grad = ctx.createLinearGradient(0, -b.h / 2, 0, b.h / 2);
    grad.addColorStop(0, shade(b.color, 28)); grad.addColorStop(1, shade(b.color, -28));
    ctx.fillStyle = grad;
    roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, Math.min(8, b.h / 3));
    ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.stroke();
    if (b.kind === 'plank' || b.kind === 'box') {
      ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-b.w / 2 + 6, 0); ctx.lineTo(b.w / 2 - 6, 0); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      ctx.beginPath(); ctx.arc(-b.w / 4, -b.h / 4, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(b.w / 4, b.h / 4, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    if (b.kind === 'domino') {
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath(); ctx.arc(0, -b.h / 4, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, b.h / 4, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    }
    if (b.kind === 'carbody') {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.fillRect(-b.w / 2 + 8, -b.h / 2 + 6, b.w * 0.32, b.h * 0.42);
      ctx.fillRect(b.w * 0.05, -b.h / 2 + 6, b.w * 0.3, b.h * 0.42);
      ctx.fillStyle = '#123'; ctx.font = '900 13px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center'; ctx.fillText('WRECKER', 0, b.h / 2 - 9);
    }
  }
  ctx.restore();
  if (b.label === 'star') drawStar(ctx, b.x, b.y, 26, '#ffd166');
}

export function shade(hex, amt) {
  const n = hex.replace('#', '');
  const num = parseInt(n.length === 3 ? n.split('').map((c) => c + c).join('') : n, 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amt));
  const bl = Math.max(0, Math.min(255, (num & 0xff) + amt));
  return `rgb(${r},${g},${bl})`;
}

export function drawScene(ctx, world, particles, fx, goal) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#6ec6ff'); sky.addColorStop(0.62, '#aee6ff'); sky.addColorStop(1, '#ffe9a8');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // Sun + clouds.
  ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(1120, 74, 42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.9)'; ctx.lineWidth = 6;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(1120 + Math.cos(a) * 52, 74 + Math.sin(a) * 52);
    ctx.lineTo(1120 + Math.cos(a) * 66, 74 + Math.sin(a) * 66); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (const [cx, cy, s] of [[220, 80, 1], [520, 55, 0.7], [820, 95, 0.85]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34 * s, cy + 6 * s, 36 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 36 * s, cy + 7 * s, 32 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#8fd694';
  ctx.beginPath(); ctx.moveTo(0, world.groundY); ctx.quadraticCurveTo(300, world.groundY - 90, 640, world.groundY);
  ctx.quadraticCurveTo(980, world.groundY - 70, 1280, world.groundY); ctx.lineTo(1280, world.groundY); ctx.lineTo(0, world.groundY); ctx.fill();
  // Ground.
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(0, world.groundY, W, H - world.groundY);
  ctx.fillStyle = '#6f4525'; ctx.fillRect(0, world.groundY, W, 6);
  ctx.fillStyle = '#a06a3d';
  for (let x = 20; x < W; x += 90) { ctx.fillRect(x, world.groundY + 12, 34, 5); }
  // Goal zone for the bridge mission.
  if (goal && goal.visible) {
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.2 * Math.sin(performance.now() / 240);
    ctx.fillStyle = '#2ec4b6'; ctx.fillRect(goal.x, goal.y, goal.w, goal.h);
    ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]); ctx.strokeRect(goal.x, goal.y, goal.w, goal.h); ctx.setLineDash([]);
    ctx.fillStyle = '#fff'; ctx.font = '900 20px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('★ GOAL ★', goal.x + goal.w / 2, goal.y + 30);
    ctx.restore();
  }
  // Wrecker chains (anchor constraints).
  for (const c of world.constraints) {
    if (c.type === 'anchor') {
      ctx.strokeStyle = '#333'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(c.px, c.py); ctx.lineTo(c.a.x, c.a.y); ctx.stroke();
      ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(c.px, c.py, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(c.px, c.py); ctx.lineTo(c.a.x, c.a.y); ctx.stroke();
    } else if (c.type === 'distance') {
      ctx.strokeStyle = '#123'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
    }
  }
  // Bodies (ground drawn as part of the yard, skip its box).
  for (const b of world.bodies) {
    if (b.kind === 'ground' || b.kind === 'wall') continue;
    drawBody(ctx, b);
  }
  // Impact flash rings.
  for (const f of fx) {
    ctx.save(); ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.6 - f.life / f.maxLife), 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // Dust particles.
  for (const p of particles) {
    ctx.save(); ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
