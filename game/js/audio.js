// Procedural WebAudio: engine hum, item jingles and a small marimba-style loop.
// No audio files, everything is oscillators and filtered noise.

let ctx = null, master = null, engineOsc = null, engineGain = null, musicTimer = 0, step = 0;
export let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
  engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 60;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  engineGain = ctx.createGain(); engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(master); engineOsc.start();
}
export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function engineSound(speedRatio, racing) {
  if (!ctx) return;
  engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, ctx.currentTime, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.035 + speedRatio * 0.03 : 0, ctx.currentTime, 0.1);
}
function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(master); osc.start(t); osc.stop(t + dur + 0.02);
}
export const sfx = {
  pickup() { tone(880, 0.12, 'triangle', 0.18); tone(1318, 0.16, 'triangle', 0.16, null, 0.07); },
  boost() { tone(300, 0.45, 'sawtooth', 0.1, 980); },
  drift() { tone(1200, 0.2, 'square', 0.035, 700); },
  hit() { tone(220, 0.35, 'square', 0.14, 70); },
  shieldPop() { tone(660, 0.25, 'sine', 0.18, 180); },
  launch() { tone(520, 0.3, 'triangle', 0.14, 1560); },
  count(final) { tone(final ? 1046 : 523, final ? 0.5 : 0.18, 'triangle', 0.2); },
  lap() { [784, 988, 1175].forEach((f, i) => tone(f, 0.16, 'triangle', 0.16, null, i * 0.09)); },
  finish() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.18, null, i * 0.13)); },
  click() { tone(740, 0.07, 'triangle', 0.12); },
};

// Cheerful pentatonic loop, scheduled from the game loop so pause stops it.
const MELODY = [523, 587, 659, 784, 659, 587, 523, 587, 440, 523, 587, 659, 587, 523, 440, 392];
export function musicTick(dt, racing) {
  if (!ctx || muted || !racing) return;
  musicTimer -= dt;
  if (musicTimer <= 0) {
    musicTimer = 0.24;
    tone(MELODY[step % MELODY.length], 0.22, 'triangle', 0.055);
    if (step % 4 === 0) tone(MELODY[step % MELODY.length] / 2, 0.4, 'sine', 0.07);
    step++;
  }
}
