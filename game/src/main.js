// Tumbleworks — main game glue: input, tools, presets, missions, particles,
// car driving, grab-drag spring, HUD and the deterministic screenshot mode.
// Shot mode: ?shot=tower|wrecker|domino|car&seed=1 builds a preset, steps the
// world a fixed number of times and freezes it, so screenshots are stable.

import { createWorld, stepWorld, addBody, makeBody, removeBody, clearDynamic, bodyAt, wakeBody, dynamicBodies, WORLD_W } from './physics.js';
import { drawScene } from './render.js';
import { PRESETS, MISSIONS, missionProgress, spawnBox, spawnBall, spawnPlank, spawnDomino, spawnWrecker, spawnCar } from './scenes.js';
import { playThud, playClick, playPop, playStar, playCrash, setMuted, isMuted, ensureAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

// Seeded random for screenshot mode so every render is reproducible.
if (params.get('seed')) {
  let s = Number(params.get('seed')) || 1;
  Math.random = function seededRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const world = createWorld(onImpact);
const particles = [];
const fx = [];
const session = { smashes: 0, wreckerKnocked: 0, stars: new Set(), scene: null, sceneName: '' };
let currentTool = 'grab';
let paused = false;
let dragging = null; // { body, mx, my, px, py }
let mouse = { x: 0, y: 0, down: false };
let keys = {};
let lastTime = 0;
let missionTimer = 0;

const hudBodies = document.getElementById('hudBodies');
const hudSmashes = document.getElementById('hudSmashes');
const hudStars = document.getElementById('hudStars');
const banner = document.getElementById('banner');
const toast = document.getElementById('missionToast');

function onImpact(a, b, speed, x, y) {
  session.smashes++;
  const strength = Math.min(1, speed / 700);
  spawnDust(x, y, 4 + Math.floor(strength * 10), strength);
  fx.push({ x, y, r: 10 + strength * 26, life: 0.35, maxLife: 0.35 });
  if (strength > 0.55) playThud(strength);
  if (strength > 0.85) playCrash();
  // Wrecker mission: count stack boxes knocked far from the car scene stack.
  if (session.sceneName === 'car') {
    for (const body of [a, b]) {
      const stackX = (session.scene && session.scene.stackX) || 900;
      if (body.kind === 'box' && Math.abs(body.x - stackX) > 110 && !body.counted) {
        body.counted = true; session.wreckerKnocked++;
      }
    }
  }
}

function spawnDust(x, y, n, strength) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 20 + Math.random() * 90 * (0.4 + strength);
    particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      r: 2 + Math.random() * 4, life: 0.5 + Math.random() * 0.4, maxLife: 0.9,
      color: Math.random() < 0.5 ? '#d9c9a8' : '#b8a888',
    });
  }
}

function showBanner(html, ms) {
  banner.innerHTML = html;
  banner.classList.remove('hidden');
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => banner.classList.add('hidden'), ms || 2600);
}

// ---- Tools ----

function selectTool(tool) {
  currentTool = tool;
  document.querySelectorAll('.tool').forEach((el) => el.classList.toggle('active', el.dataset.tool === tool));
  canvas.style.cursor = tool === 'grab' ? 'grab' : tool === 'eraser' ? 'not-allowed' : 'crosshair';
  playClick();
}

document.querySelectorAll('.tool').forEach((el) => {
  el.addEventListener('click', () => { ensureAudio(); selectTool(el.dataset.tool); });
});

function loadPreset(name) {
  clearDynamic(world);
  particles.length = 0; fx.length = 0;
  session.sceneName = name;
  session.wreckerKnocked = 0;
  session.scene = PRESETS[name](world);
  session.startPos = new Map(dynamicBodies(world).map((b) => [b.id, [b.x, b.y]]));
  document.querySelectorAll('.preset').forEach((el) => el.classList.toggle('active', el.dataset.preset === name));
  toast.textContent = `Preset loaded: ${session.scene.name} — go break it!`;
  playPop();
  updateMissions(true);
}

document.querySelectorAll('.preset').forEach((el) => {
  el.addEventListener('click', () => { ensureAudio(); loadPreset(el.dataset.preset); });
});

document.getElementById('btnClear').addEventListener('click', () => {
  clearDynamic(world); particles.length = 0; fx.length = 0;
  session.sceneName = ''; session.scene = null; session.wreckerKnocked = 0;
  document.querySelectorAll('.preset').forEach((el) => el.classList.remove('active'));
  toast.textContent = 'Yard cleared — build something new!';
  playClick(); updateMissions(true);
});

document.getElementById('btnPause').addEventListener('click', togglePause);
document.getElementById('btnMute').addEventListener('click', (e) => {
  const m = setMuted(!isMuted());
  e.currentTarget.textContent = m ? '🔇 Muted' : '🔊 Sound';
  if (!m) playClick();
});

function togglePause() {
  paused = !paused;
  document.getElementById('btnPause').textContent = paused ? '▶ Resume' : '⏸ Pause';
}

// ---- Missions ----

function buildMissionList() {
  const list = document.getElementById('missionList');
  list.innerHTML = '';
  for (const m of MISSIONS) {
    const li = document.createElement('li');
    li.id = 'mission-' + m.id;
    li.innerHTML = `<strong>${m.title}</strong><br>${m.text}<span class="m-prog"></span>`;
    li.title = m.hint;
    list.appendChild(li);
  }
}

function updateMissions(force) {
  for (const m of MISSIONS) {
    const prog = missionProgress(m.id, world, session.scene, session);
    const li = document.getElementById('mission-' + m.id);
    if (!li) continue;
    li.querySelector('.m-prog').textContent = prog.label;
    if (prog.done && !session.stars.has(m.id)) {
      session.stars.add(m.id);
      li.classList.add('done');
      playStar();
      showBanner(`★ STAR EARNED ★<small>${m.title}</small>`, 3000);
      toast.textContent = `Star earned: ${m.title} (${session.stars.size}/5)`;
    } else if (session.stars.has(m.id)) li.classList.add('done');
  }
  hudStars.textContent = '★'.repeat(session.stars.size) + '☆'.repeat(5 - session.stars.size);
}

// ---- Input ----

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvas.width,
    y: ((e.clientY - rect.top) / rect.height) * canvas.height,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  const p = canvasPos(e);
  mouse.x = p.x; mouse.y = p.y; mouse.down = true;
  canvas.setPointerCapture(e.pointerId);
  if (currentTool === 'grab') {
    const b = bodyAt(world, p.x, p.y);
    if (b) { wakeBody(b); dragging = { body: b, mx: p.x, my: p.y, px: p.x, py: p.y }; }
  } else if (currentTool === 'eraser') {
    const b = bodyAt(world, p.x, p.y);
    if (b) { removeBody(world, b); spawnDust(p.x, p.y, 8, 0.5); playPop(); }
  } else if (currentTool === 'box') spawnBox(world, p.x, p.y);
  else if (currentTool === 'ball') spawnBall(world, p.x, p.y);
  else if (currentTool === 'plank') spawnPlank(world, p.x, p.y);
  else if (currentTool === 'domino') spawnDomino(world, p.x, p.y - 20, Math.floor(Math.random() * 5));
  else if (currentTool === 'wrecker') spawnWrecker(world, p.x, Math.min(p.y, 300));
  if (currentTool !== 'grab' && currentTool !== 'eraser') playPop();
});

canvas.addEventListener('pointermove', (e) => {
  const p = canvasPos(e);
  mouse.x = p.x; mouse.y = p.y;
  if (dragging) { dragging.mx = p.x; dragging.my = p.y; }
});

function endDrag() { dragging = null; mouse.down = false; }
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

window.addEventListener('keydown', (e) => {
  keys[e.key] = true;
  if (e.key === ' ') { e.preventDefault(); togglePause(); }
  if (e.key === 'c' || e.key === 'C') document.getElementById('btnClear').click();
  const toolKeys = { 1: 'grab', 2: 'box', 3: 'ball', 4: 'plank', 5: 'domino', 6: 'wrecker', 7: 'eraser' };
  if (toolKeys[e.key]) selectTool(toolKeys[e.key]);
});
window.addEventListener('keyup', (e) => { keys[e.key] = false; });

function driveCar(dt) {
  const cars = dynamicBodies(world).filter((b) => b.kind === 'carbody');
  if (!cars.length) return;
  const dir = (keys['ArrowRight'] ? 1 : 0) - (keys['ArrowLeft'] ? 1 : 0);
  if (!dir) return;
  for (const car of cars) {
    const wheels = dynamicBodies(world).filter((b) => b.kind === 'wheel');
    for (const w of wheels) {
      if (Math.abs(w.x - car.x) < 90) {
        wakeBody(w); w.vx += dir * 2800 * dt; w.vx = Math.max(-700, Math.min(700, w.vx));
        // Roll, don't slide: match the wheel's spin to its speed so the
        // contact point is still and ground friction stops braking it.
        w.av = (w.vx / w.r) * 0.95;
      }
    }
    wakeBody(car); car.vx += dir * 500 * dt; car.vx = Math.max(-620, Math.min(620, car.vx));
  }
}

// ---- Simulation loop ----

let acc = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - lastTime) / 1000 || 1 / 60);
  lastTime = t;
  if (!paused) {
    // Fixed 1/60 s physics steps: the same simulation on every machine,
    // so stacks settle and domino chains behave identically everywhere.
    acc += dt;
    let steps = 0;
    while (acc >= 1 / 60 && steps < 3) {
      const h = 1 / 60;
      if (dragging) {
        const b = dragging.body;
        const dx = dragging.mx - b.x, dy = dragging.my - b.y;
        b.vx += dx * 1.68; b.vy += dy * 1.68;
        b.vx = Math.max(-900, Math.min(900, b.vx));
        b.vy = Math.max(-900, Math.min(900, b.vy));
        wakeBody(b);
      }
      driveCar(h);
      stepWorld(world, h);
      acc -= h; steps++;
    }
    if (steps === 3) acc = 0;
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt; }
    for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0) particles.splice(i, 1);
    for (const f of fx) f.life -= dt;
    for (let i = fx.length - 1; i >= 0; i--) if (fx[i].life <= 0) fx.splice(i, 1);
    missionTimer += dt;
    if (missionTimer > 0.5) { missionTimer = 0; updateMissions(); }
  }
  const goal = session.sceneName === 'bridge'
    ? { x: 1000, y: world.groundY - 150, w: 220, h: 150, visible: true }
    : { visible: false };
  drawScene(ctx, world, particles, fx, goal);
  hudBodies.textContent = String(dynamicBodies(world).length);
  hudSmashes.textContent = String(session.smashes);
}

// Debug/test handle (read-only state for automated play-testing).
window.__tw = { world, session, get currentTool() { return currentTool; }, selectTool, loadPreset, spawnBox, spawnBall };

 // ---- Boot + deterministic screenshot mode ----

buildMissionList();
updateMissions(true);

const shot = params.get('shot');
if (shot && PRESETS[shot]) {
  loadPreset(shot);
  // Stage the action so the shot shows motion, then freeze.
  if (shot === 'domino') {
    // Gentle tip: teleporting the angle deep-overlaps the next tile and
    // scatters the start of the chain; angular velocity alone runs it.
    const tiles = dynamicBodies(world).filter((b) => b.kind === 'domino');
    if (tiles[0]) { tiles[0].sleeping = false; tiles[0].av = 3.5; tiles[0].vx = 90; }
  }
  if (shot === 'wrecker' || shot === 'car') {
    const balls = dynamicBodies(world).filter((b) => b.label === 'wrecker');
    for (const b of balls) { b.x -= 160; b.y -= 40; b.vx = 520; b.vy = 0; }
  }
  if (shot === 'car') {
    keys['ArrowRight'] = true;
    for (let i = 0; i < 150; i++) { driveCar(1 / 60); stepWorld(world, 1 / 60); }
    keys['ArrowRight'] = false;
  } else {
    // Domino chains need a few seconds to run to the end.
    const steps = shot === 'domino' ? 280 : 110;
    for (let i = 0; i < steps; i++) stepWorld(world, 1 / 60);
  }
  updateMissions(true);
  // Shot captures freeze mid-motion: dust from every impact would otherwise
  // pile up at full opacity (particles only age in the live loop), so clear
  // the effect layers and let the fallen scene speak for itself.
  particles.length = 0; fx.length = 0;
  banner.classList.add('hidden');
  hudBodies.textContent = String(dynamicBodies(world).length);
  hudSmashes.textContent = String(session.smashes);
  hudStars.textContent = '★'.repeat(session.stars.size) + '☆'.repeat(5 - session.stars.size);
  paused = true;
  document.getElementById('btnPause').textContent = '▶ Resume';
  drawScene(ctx, world, particles, fx, shot === 'bridge' ? { x: 1000, y: world.groundY - 150, w: 220, h: 150, visible: true } : { visible: false });
  document.title = 'Tumbleworks — ' + shot;
} else {
  loadPreset('tower');
  requestAnimationFrame(frame);
}
