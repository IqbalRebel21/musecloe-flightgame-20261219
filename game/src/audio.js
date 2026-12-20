// Procedural WebAudio: engine hum tracking throttle, wind rush, chimes.
// No audio files, no network. Starts on first user gesture; M mutes.
let ctx = null, master = null, engineOsc = null, engineGain = null, windGain = null;
export let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 70;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(lp).connect(engineGain).connect(master);
    engineOsc.start();
    // Wind: filtered noise buffer.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    src.connect(bp).connect(windGain).connect(master);
    src.start();
  } catch { ctx = null; }
}

export function updateAudio(throttle, speed, flying) {
  if (!ctx) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + throttle * 115, t, 0.08);
  engineGain.gain.setTargetAtTime(flying ? 0.035 + throttle * 0.075 : 0, t, 0.1);
  windGain.gain.setTargetAtTime(flying ? Math.min(0.11, speed / 2600) : 0, t, 0.15);
}

function tone(freq, dur, type = 'sine', vol = 0.16, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  ring: (combo) => { tone(660 * Math.pow(1.059, Math.min(combo, 12)), 0.35, 'sine', 0.18); tone(990 * Math.pow(1.059, Math.min(combo, 12)), 0.4, 'sine', 0.1, 0.05); },
  drop: () => tone(220, 0.25, 'triangle', 0.14),
  thud: () => tone(82, 0.3, 'sine', 0.3),
  photo: () => { tone(1320, 0.09, 'square', 0.07); tone(1760, 0.12, 'square', 0.07, 0.07); },
  warn: () => tone(880, 0.14, 'square', 0.06),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, 'triangle', 0.16, i * 0.13)),
  fail: () => [392, 330, 262].forEach((f, i) => tone(f, 0.4, 'triangle', 0.14, i * 0.16)),
  click: () => tone(740, 0.07, 'triangle', 0.08),
};
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
