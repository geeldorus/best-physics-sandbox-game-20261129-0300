// Synthesised sounds, all WebAudio, no audio files: thuds that scale with impact,
// clicks, pops, chimes and a win fanfare.
export function createAudio() {
  let context = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (context === null) {
      try {
        context = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function noise() {
    if (noiseBuffer !== null) return noiseBuffer;
    const ctx = ensure();
    if (ctx === null) return null;
    const length = Math.floor(ctx.sampleRate * 0.5);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return noiseBuffer;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    const ctx = ensure();
    if (ctx === null) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), start + dur);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  function burst(dur, filterFreq, gain, when = 0) {
    const ctx = ensure();
    const buf = noise();
    if (ctx === null || buf === null) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime + when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(filterFreq / 8, 40), ctx.currentTime + when + dur);
    const amp = ctx.createGain();
    const start = ctx.currentTime + when;
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    src.start(start);
    src.stop(start + dur + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    /** A thud whose weight follows the impact speed (0..1). */
    thud(strength) {
      if (muted || strength <= 0.05) return;
      burst(0.12, 500 + strength * 400, 0.12 + strength * 0.4);
      tone(90 + strength * 40, 0.12, 'sine', 0.2 + strength * 0.3, 0, 45);
    },
    click() {
      if (muted) return;
      tone(880, 0.05, 'square', 0.06);
    },
    place() {
      if (muted) return;
      tone(520, 0.07, 'triangle', 0.12);
      tone(780, 0.06, 'triangle', 0.08, 0.04);
    },
    pop() {
      if (muted) return;
      burst(0.5, 2400, 0.5);
      tone(160, 0.4, 'sine', 0.4, 0, 38);
    },
    chime() {
      if (muted) return;
      tone(660, 0.18, 'sine', 0.14);
      tone(990, 0.22, 'sine', 0.12, 0.1);
    },
    win() {
      if (muted) return;
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => tone(freq, 0.35, 'triangle', 0.16, i * 0.12));
      tone(1319, 0.5, 'triangle', 0.12, 0.5);
    },
  };
}
