// Tumbleworks sound — tiny WebAudio synth. Every thud, pop and chime is
// generated in code, so the game ships no audio files at all.

let ctx = null;
let enabled = true;
let lastThud = 0;

export function setSoundEnabled(on) {
  enabled = on;
  if (!on && ctx) void ctx.suspend();
  if (on && ctx) void ctx.resume();
}

export function isSoundEnabled() {
  return enabled;
}

function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo = null) {
  if (!enabled) return;
  const ac = audioContext();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// A soft wooden knock, scaled by impact power; throttled so a collapse
// does not become a wall of noise.
export function playThud(power) {
  if (!enabled) return;
  const now = performance.now();
  if (now - lastThud < 70) return;
  lastThud = now;
  const vol = Math.min(0.35, 0.05 + power / 2600);
  tone(150 + Math.random() * 60, 0.09, 'triangle', vol, 70);
  tone(90, 0.12, 'sine', vol * 0.8, 45);
}

export function playPop() {
  tone(520, 0.08, 'square', 0.12, 880);
  tone(1040, 0.05, 'sine', 0.06, 1320);
}

export function playBlast() {
  tone(220, 0.5, 'sawtooth', 0.3, 40);
  tone(90, 0.6, 'sine', 0.35, 30);
}

export function playStar() {
  tone(880, 0.12, 'sine', 0.22);
  setTimeout(() => tone(1174, 0.14, 'sine', 0.22), 90);
  setTimeout(() => tone(1568, 0.22, 'sine', 0.22), 180);
}

export function playWin() {
  const notes = [523, 659, 784, 1046, 1318];
  notes.forEach((n, i) => setTimeout(() => tone(n, 0.25, 'triangle', 0.22), i * 110));
}
