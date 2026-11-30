// Small synthesised sounds, all WebAudio, no files: a chop thock, a pickup blip, a
// berry munch, a building thud, a hurt yelp, a wolf growl and a night howl. The context is
// created on the first user gesture; before that every call is a silent no-op, which is
// also what keeps the screenshot scenes quiet.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, endFreq, dur, type, gain, when) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + (when || 0);
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + dur);
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function noise(dur, freq, gain) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      const amp = ctx.createGain();
      amp.gain.value = gain;
      source.connect(filter);
      filter.connect(amp);
      amp.connect(ctx.destination);
      source.start();
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    chop() { noise(0.09, 900, 0.5); tone(170, 90, 0.09, 'square', 0.16); },
    pickup() { tone(660, 880, 0.12, 'sine', 0.2); },
    eat() { tone(320, 240, 0.08, 'sine', 0.2); tone(300, 220, 0.08, 'sine', 0.18, 0.09); },
    build() { noise(0.16, 500, 0.5); tone(120, 60, 0.18, 'triangle', 0.3); },
    hurt() { tone(220, 90, 0.25, 'sawtooth', 0.22); },
    wolfDie() { tone(300, 140, 0.2, 'sawtooth', 0.16); },
    howl() { tone(420, 700, 0.5, 'sine', 0.12); tone(700, 340, 0.7, 'sine', 0.12, 0.5); },
    dawn() { tone(523, 523, 0.16, 'sine', 0.14); tone(659, 659, 0.16, 'sine', 0.14, 0.14); tone(784, 784, 0.3, 'sine', 0.14, 0.28); },
  };
}
