// Tumbleworks audio: tiny WebAudio synth for thuds, clicks and star chimes.
// No audio files — every sound is generated, so the game stays offline.

let audioCtx = null;
let muted = false;

export function isMuted() { return muted; }

export function setMuted(m) {
  muted = !!m;
  return muted;
}

export function ensureAudio() {
  if (!audioCtx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol || 0.2, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, lowFreq) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = lowFreq || 500;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol || 0.3, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  src.start(t0);
}

export function playThud(strength) {
  const s = Math.max(0, Math.min(1, strength || 0.5));
  noiseBurst(0.12 + s * 0.1, 0.12 + s * 0.35, 320 + s * 420);
  tone(90 + s * 40, 0.14, 'sine', 0.18 + s * 0.2, 45);
}

export function playClick() { tone(660, 0.06, 'square', 0.08, 880); }

export function playPop() { tone(320, 0.09, 'sine', 0.16, 640); }

export function playStar() {
  tone(880, 0.16, 'sine', 0.2);
  setTimeout(() => tone(1174, 0.2, 'sine', 0.2), 90);
  setTimeout(() => tone(1568, 0.3, 'sine', 0.22), 180);
}

export function playCrash() {
  noiseBurst(0.35, 0.4, 900);
  tone(70, 0.3, 'sine', 0.3, 35);
}
