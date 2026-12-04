// audio.js — procedural Web Audio: no audio files. A low ion hum while
// thrusting, sonar pings for scans, harmonic chords for relays, a brass
// grind for shutters, bells for gates. Starts on first user gesture.
HL.audio = (function () {
  let ctx = null, master = null, hum = null, humGain = null;
  let enabled = true;

  function ensure() {
    if (ctx) return ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // thruster hum: sawtooth through a lowpass, gain driven per frame
      hum = ctx.createOscillator();
      hum.type = 'sawtooth';
      hum.frequency.value = 46;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 320;
      humGain = ctx.createGain(); humGain.gain.value = 0;
      hum.connect(filt).connect(humGain).connect(master);
      hum.start();
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ensure() || !enabled) return;
    const t0 = ctx.currentTime + (when || 0);
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol || 0.15, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, freq, when) {
    if (!ensure() || !enabled) return;
    const t0 = ctx.currentTime + (when || 0);
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass'; filt.frequency.value = freq || 400; filt.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.value = vol || 0.2;
    src.connect(filt).connect(g).connect(master);
    src.start(t0);
  }

  return {
    start: function () { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setHum: function (level, throttle) {
      if (!ctx || !humGain) return;
      humGain.gain.value = level ? 0.02 + throttle * 0.05 : 0;
      hum.frequency.value = 42 + throttle * 52;
    },
    scan: function () { tone(880, 0.9, 'sine', 0.16, 0, 220); tone(1320, 0.5, 'sine', 0.08, 0.05); },
    discovery: function () { tone(523.25, 0.5, 'sine', 0.14); tone(659.25, 0.5, 'sine', 0.14, 0.09); tone(783.99, 0.8, 'sine', 0.14, 0.18); },
    relay: function () { tone(392, 0.4, 'triangle', 0.16); tone(587.33, 0.6, 'triangle', 0.16, 0.08); },
    shutter: function () { noise(1.4, 0.22, 180); tone(98, 1.2, 'sawtooth', 0.07, 0, 65); },
    gate: function () { tone(261.63, 1.6, 'sine', 0.18); tone(329.63, 1.6, 'sine', 0.15, 0.12); tone(523.25, 2.0, 'sine', 0.15, 0.24); },
    boost: function () { noise(0.4, 0.25, 900); tone(180, 0.35, 'sawtooth', 0.1, 0, 420); },
    alarm: function () { tone(220, 0.3, 'square', 0.08); tone(220, 0.3, 'square', 0.08, 0.35); },
    win: function () {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, 1.8, 'sine', 0.15, i * 0.16); });
    },
    lose: function () { tone(330, 1.4, 'sine', 0.14, 0, 110); tone(165, 1.8, 'sine', 0.12, 0.3, 82); },
  };
})();
