// audio.js — procedural WebAudio: engine hum that follows throttle and speed,
// wind rush, ring chimes, delivery thuds, warning beeps and landing rumble.
// No audio files; everything is oscillators and filtered noise, created lazily
// on the first user gesture so browsers allow it.

export function createAudio() {
  let ctx = null, master = null, engineOsc = null, engineGain = null;
  let windGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    // Engine: sawtooth + sub oscillator through a lowpass, pitch from throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 70;
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.value = 35;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520; filter.Q.value = 2;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter); sub.connect(filter);
    filter.connect(engineGain); engineGain.connect(master);
    engineOsc.start(); sub.start();
    engineOsc._sub = sub; engineOsc._filter = filter;
    // Wind: looped noise buffer through a bandpass.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 700; band.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(band); band.connect(windGain); windGain.connect(master);
    noise.start();
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    /** Continuous engine/wind levels from the flight state, called per frame. */
    update(plane, flying) {
      if (!ctx || !engineOsc) return;
      const t = ctx.currentTime;
      const rpm = flying ? 0.25 + plane.throttle * 0.95 : 0;
      engineOsc.frequency.setTargetAtTime(52 + rpm * 128, t, 0.08);
      engineOsc._sub.frequency.setTargetAtTime(26 + rpm * 64, t, 0.08);
      engineOsc._filter.frequency.setTargetAtTime(340 + rpm * 900, t, 0.1);
      engineGain.gain.setTargetAtTime(flying ? 0.05 + plane.throttle * 0.1 : 0, t, 0.12);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.16, plane.speed / 900) : 0, t, 0.15);
    },
    ring(combo) { tone(880 + Math.min(combo, 8) * 60, 0.34, 'sine', 0.26); tone(1320 + combo * 60, 0.4, 'sine', 0.16); },
    photo() { tone(1560, 0.1, 'square', 0.12); setTimeout(() => tone(1040, 0.16, 'square', 0.1), 90); },
    drop() { tone(520, 0.5, 'sine', 0.18, 180); },
    thud() { tone(96, 0.4, 'sine', 0.4, 48); },
    warn() { tone(1180, 0.16, 'square', 0.1); },
    takeoff() { tone(392, 0.3, 'triangle', 0.2); setTimeout(() => tone(587, 0.42, 'triangle', 0.2), 160); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.24), i * 150)); },
    crash() { tone(160, 0.9, 'sawtooth', 0.34, 38); },
  };
}
