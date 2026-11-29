// Tumbleworks main — game loop, mouse/keyboard input, toolbar wiring,
// scoring (stars + impact bonuses), demo scenes for screenshots, and the
// challenge banner. Everything the player touches lives here.

import { GRAVITY, makeWorld, makeBody, addBody, stepWorld, explode, burstParticles } from './physics.js';
import { drawWorld } from './render.js';
import { PRESETS, buildOpening, buildTower, buildCar, floorY, clearWorld, starBody, woodBlock } from './scenes.js';
import { playThud, playPop, playBlast, playStar, playWin, setSoundEnabled } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const el = (id) => document.getElementById(id);
const scoreEl = el('score'), starsEl = el('stars'), partsEl = el('parts'), bestEl = el('best');
const statusEl = el('status'), fpsEl = el('fps'), toastEl = el('toast');
const bannerEl = el('banner'), bannerTitle = el('banner-title'), bannerText = el('banner-text');

const world = makeWorld(1280, 800);
const mouse = { x: 0, y: 0, down: false, body: null };
let tool = 'grab';
let paused = false;
let slowmo = false;
let trails = false;
let score = 0;
let starsGot = 0;
let starsTotal = 5;
let best = 0;
try { best = Number(localStorage.getItem('tumbleworks-best') || 0); } catch { best = 0; }
let lastTime = performance.now();
let fpsAccum = 0, fpsFrames = 0, fpsShown = 0;
let toastTimer = null;
let challengeActive = false;
let keys = {};

bestEl.textContent = best;

function toast(msg, ms = 2400) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}

function updateHud() {
  scoreEl.textContent = score;
  starsEl.textContent = starsGot + ' / ' + starsTotal;
  partsEl.textContent = world.bodies.length;
  bestEl.textContent = best;
}

function addScore(n, x, y, label) {
  score += n;
  if (score > best) {
    best = score;
    try { localStorage.setItem('tumbleworks-best', String(best)); } catch { /* hosted play: no storage */ }
  }
  if (x !== undefined) {
    world.popups.push({ x, y: y - 20, text: (label || '+') + n, life: 1.1 });
  }
  updateHud();
}

function countStars() {
  starsTotal = world.bodies.filter((b) => b.isStar).length;
  updateHud();
}

function checkStars() {
  for (const b of world.bodies) {
    if (!b.isStar || b.scored) continue;
    // A star counts as collected when it rests on the floor or leaves the tower.
    if (b.y > floorY(world) - 30 || Math.abs(b.vx) > 320 || Math.abs(b.vy) > 320) {
      if (b.y > floorY(world) - 60) {
        b.scored = true;
        starsGot++;
        addScore(100, b.x, b.y, '★ +');
        burstParticles(world, b.x, b.y, '#ffd94a', 22, 320);
        playStar();
        if (starsGot >= starsTotal && starsTotal > 0) winChallenge();
        updateHud();
      }
    }
  }
}

function winChallenge() {
  if (!challengeActive) return;
  challengeActive = false;
  playWin();
  bannerTitle.textContent = 'All Stars Collected!';
  bannerText.textContent = 'You knocked every star off the tower — score ' + score + '. Build it again and beat it.';
  bannerEl.classList.remove('hidden');
}

function showBanner(title, text) {
  bannerTitle.textContent = title;
  bannerText.textContent = text;
  bannerEl.classList.remove('hidden');
}

// ---- tools ------------------------------------------------------------
const TOOL_ORDER = ['grab', 'ball', 'block', 'plank', 'wheel', 'bomb', 'erase'];

function setTool(name) {
  tool = name;
  document.querySelectorAll('.tool').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === name);
  });
  const hints = {
    grab: 'Grab tool — drag parts, fling them across the yard.',
    ball: 'Ball — click to drop a bouncy ball.',
    block: 'Block — click to place a wooden block.',
    plank: 'Plank — click to place a long beam.',
    wheel: 'Wheel — click to roll a wheel in.',
    bomb: 'Blast — click anywhere to detonate!',
    erase: 'Erase — click a part to remove it.',
  };
  statusEl.textContent = hints[name] || '';
}

function bodyAt(x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.fixed || b.dead) continue;
    if (b.kind === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
    } else {
      const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
      const dx = x - b.x, dy = y - b.y;
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
    }
  }
  return null;
}

function spawnAt(name, x, y) {
  const bounce = Number(el('bounce').value) / 100;
  if (name === 'ball') {
    const colors = ['red', 'blue', 'green'];
    const c = colors[Math.floor(Math.random() * colors.length)];
    addBody(world, makeBody('circle', x, y, {
      r: 16 + Math.random() * 14, material: c, color: c, restitution: 0.4 + bounce,
    }));
    playPop();
  } else if (name === 'block') {
    addBody(world, makeBody('box', x, y, {
      w: 62, h: 24, material: 'wood', color: 'wood', restitution: bounce,
    }));
    playPop();
  } else if (name === 'plank') {
    addBody(world, makeBody('box', x, y, {
      w: 150, h: 16, material: 'wood', color: 'wood', restitution: bounce,
    }));
    playPop();
  } else if (name === 'wheel') {
    addBody(world, makeBody('circle', x, y, {
      r: 26, material: 'rubber', color: 'rubber', restitution: 0.3 + bounce * 0.5, isWheel: true,
    }));
    playPop();
  }
  updateHud();
}

function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (canvas.width / rect.width),
    y: (evt.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('pointerdown', (evt) => {
  const p = canvasPos(evt);
  mouse.x = p.x; mouse.y = p.y; mouse.down = true;
  canvas.setPointerCapture(evt.pointerId);
  if (tool === 'grab') {
    const b = bodyAt(p.x, p.y);
    if (b) { mouse.body = b; statusEl.textContent = 'Holding a part — fling it!'; }
  } else if (tool === 'bomb') {
    explode(world, p.x, p.y);
    playBlast();
    burstParticles(world, p.x, p.y, '#ff8a3d', 10, 200);
    statusEl.textContent = 'BOOM! The yard felt that one.';
  } else if (tool === 'erase') {
    const b = bodyAt(p.x, p.y);
    if (b) {
      burstParticles(world, b.x, b.y, '#ffffff', 12, 180);
      b.dead = true;
      playPop();
      countStars();
      updateHud();
    }
  } else {
    spawnAt(tool, p.x, p.y);
  }
});

canvas.addEventListener('pointermove', (evt) => {
  const p = canvasPos(evt);
  mouse.x = p.x; mouse.y = p.y;
});

function releaseMouse() {
  mouse.down = false;
  mouse.body = null;
}
canvas.addEventListener('pointerup', releaseMouse);
canvas.addEventListener('pointercancel', releaseMouse);

// ---- toolbar wiring ----------------------------------------------------
document.querySelectorAll('.tool').forEach((btn) => {
  btn.addEventListener('click', () => setTool(btn.dataset.tool));
});
document.querySelectorAll('.preset').forEach((btn) => {
  btn.addEventListener('click', () => {
    const fn = PRESETS[btn.dataset.preset];
    if (!fn) return;
    fn(world);
    starsGot = 0;
    challengeActive = btn.dataset.preset === 'tower';
    countStars();
    updateHud();
    toast(btn.textContent.trim() + ' built!');
    statusEl.textContent = 'Scene built — now break it.';
  });
});

el('btn-challenge').addEventListener('click', () => {
  buildTower(world);
  score = 0;
  starsGot = 0;
  challengeActive = true;
  countStars();
  updateHud();
  bannerEl.classList.add('hidden');
  toast('★ Challenge started — knock all 5 stars down!');
});

el('banner-btn').addEventListener('click', () => {
  bannerEl.classList.add('hidden');
  buildTower(world);
  score = 0;
  starsGot = 0;
  challengeActive = true;
  countStars();
  updateHud();
});

function setPaused(v) {
  paused = v;
  el('btn-pause').textContent = paused ? '▶ Resume' : '⏸ Pause';
  statusEl.textContent = paused ? 'Paused — press Space to resume.' : 'Running.';
}
el('btn-pause').addEventListener('click', () => setPaused(!paused));

el('btn-clear').addEventListener('click', () => {
  clearWorld(world);
  starsGot = 0;
  challengeActive = false;
  countStars();
  updateHud();
  toast('Yard cleared — a blank canvas.');
});

el('btn-sound').addEventListener('click', (evt) => {
  const on = evt.currentTarget.textContent.includes('🔊');
  setSoundEnabled(!on);
  evt.currentTarget.textContent = !on ? '🔊 Sound' : '🔇 Muted';
});

el('gravity').addEventListener('input', (evt) => {
  const v = Number(evt.target.value) / 100;
  world.gravity = GRAVITY * v;
  el('gravity-val').textContent = v.toFixed(1) + '×';
});
el('bounce').addEventListener('input', (evt) => {
  el('bounce-val').textContent = (Number(evt.target.value) / 100).toFixed(2);
});
el('trails').addEventListener('change', (evt) => { trails = evt.target.checked; });
el('slowmo').addEventListener('change', (evt) => { slowmo = evt.target.checked; });

// ---- keyboard ----------------------------------------------------------
window.addEventListener('keydown', (evt) => {
  keys[evt.code] = true;
  if (evt.code === 'Space') { evt.preventDefault(); setPaused(!paused); }
  else if (evt.code === 'KeyM') { el('btn-sound').click(); }
  else if (evt.code === 'KeyC') { el('btn-clear').click(); }
  else if (evt.code === 'KeyS') { el('slowmo').checked = !el('slowmo').checked; slowmo = el('slowmo').checked; }
  else if (evt.code === 'KeyR') {
    buildTower(world);
    starsGot = 0; challengeActive = true; countStars(); updateHud();
  }
  else if (evt.code === 'KeyG') { setTool('grab'); }
  else if (evt.code === 'KeyE') { setTool('erase'); }
  else if (/^Digit[1-7]$/.test(evt.code)) {
    setTool(TOOL_ORDER[Number(evt.code.slice(5)) - 1]);
  }
});
window.addEventListener('keyup', (evt) => { keys[evt.code] = false; });

// ---- car driving -------------------------------------------------------
function driveCar(dt) {
  const car = world.car;
  if (!car || car.chassis.dead) return;
  const dir = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
  if (!dir) return;
  for (const w of [car.wheelL, car.wheelR]) {
    w.angVel += dir * 42 * dt;
    w.vx += dir * 170 * dt;
  }
}

// ---- resize ------------------------------------------------------------
function fitCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const scale = Math.min(rect.width / 1280, rect.height / 800);
  canvas.style.width = Math.floor(1280 * scale) + 'px';
  canvas.style.height = Math.floor(800 * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);

// ---- demo scenes (?scene=tower|bridge|pyramid|domino|car|wrecker) -----
function applyDemo() {
  const params = new URLSearchParams(location.search);
  const scene = params.get('scene');
  if (scene === 'car') {
    // Car scene is built by hand here: buildTower() clears the world,
    // so the ramp and the car must come after any clearing preset.
    clearWorld(world);
    addBody(world, makeBody('box', world.width * 0.48, floorY(world) - 130, {
      w: 300, h: 18, angle: -0.3, material: 'steel', color: 'steel', fixed: true,
    }));
    const tx = world.width * 0.82;
    const fy2 = floorY(world);
    for (let r = 0; r < 4; r++) {
      const y = fy2 - 12 - r * 26;
      woodBlock(world, tx - 40, y, 64, 24);
      woodBlock(world, tx + 40, y, 64, 24);
    }
    starBody(world, tx, fy2 - 12 - 4 * 26 - 30);
    buildCar(world, world.width * 0.14, floorY(world) - 60);
    keys.ArrowRight = true; // drive toward the ramp for the shot
  } else if (scene && PRESETS[scene]) {
    PRESETS[scene](world);
    challengeActive = scene === 'tower';
    if (scene === 'wrecker') {
      // Let the ball swing into the tower before the shot.
      world.wrecker.vx = 420;
    }
    if (scene === 'domino') {
      // Tip the first domino so the run is mid-collapse.
      const first = world.bodies.find((b) => b.kind === 'box' && b.h === 68);
      if (first) { first.angle = 0.5; first.angVel = 2.2; }
    }
  } else {
    buildOpening(world);
  }
  countStars();
  updateHud();
}

// ---- main loop ----------------------------------------------------------
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  fpsAccum += dt; fpsFrames++;
  if (fpsAccum >= 0.5) {
    fpsShown = Math.round(fpsFrames / fpsAccum);
    fpsAccum = 0; fpsFrames = 0;
    fpsEl.textContent = fpsShown + ' fps · ' + world.bodies.length + ' parts';
  }
  if (!paused) {
    const step = slowmo ? dt * 0.35 : dt;
    stepWorld(world, step, mouse.down ? mouse : null);
    driveCar(step);
    // Impact sounds + bonus points for hard hits.
    for (const hit of world.impacts) {
      playThud(hit.power);
      if (hit.power > 620) {
        addScore(5, hit.x, hit.y, '+');
        burstParticles(world, hit.x, hit.y, '#ffd94a', 8, 200);
      }
    }
    checkStars();
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawWorld(ctx, world, { trails, mouse: mouse.down ? mouse : null });
}

applyDemo();
fitCanvas();
setTool('grab');
requestAnimationFrame(frame);
