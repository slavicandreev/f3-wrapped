// Background music for F3 Wrapped: an original 8-bar loop synthesized in the browser
// (Web Audio, no audio file). 112 BPM, G major, G - D - Em - C.
// createLoop(ctx, out) returns {stepTime, steps, play(step, time)}; the page scheduler calls play()
// for each 16th note slightly ahead of time. The same code renders the offline preview.
const F3Music = (() => {
  const BPM = 112, STEP = 60 / BPM / 4, STEPS = 128;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const CHORDS = [
    {bass: 43, pad: [55, 59, 62]},  // G
    {bass: 38, pad: [50, 54, 57]},  // D
    {bass: 40, pad: [52, 55, 59]},  // Em
    {bass: 36, pad: [48, 52, 55]}   // C
  ];
  // 16th-note arpeggio over the chord (index into pad tones, +12 = octave up); null = rest
  const ARP = [0, null, 2, null, 1, 3, null, 2, 0, null, 2, 3, 1, null, 2, null];
  // bell melody, bars 5-8: [bar, step, midi, length in steps]
  const MELODY = [
    [4, 0, 74, 6], [4, 6, 71, 2], [4, 8, 74, 4], [4, 12, 76, 4],
    [5, 0, 74, 6], [5, 6, 69, 2], [5, 8, 71, 4], [5, 12, 69, 4],
    [6, 0, 76, 6], [6, 6, 74, 2], [6, 8, 71, 4], [6, 12, 74, 4],
    [7, 0, 76, 4], [7, 4, 74, 4], [7, 8, 67, 8]
  ];

  function createLoop(ctx, out) {
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const env = (g, t, peak, attack, decay) => {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    };
    function tone(type, freq, t, peak, attack, decay, filter) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      let node = o;
      if (filter) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = filter; node.connect(f); node = f; }
      node.connect(g); g.connect(out);
      env(g, t, peak, attack, decay);
      o.start(t); o.stop(t + attack + decay + 0.05);
    }
    function hiss(t, peak, decay, type, freq, q = 0.8) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
      s.connect(f); f.connect(g); g.connect(out);
      env(g, t, peak, 0.002, decay);
      s.start(t, Math.random() * 0.5); s.stop(t + decay + 0.05);
    }
    function kick(t) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
      o.connect(g); g.connect(out); env(g, t, 0.55, 0.003, 0.28);
      o.start(t); o.stop(t + 0.35);
    }
    function pad(notes, t, length) {
      for (const m of notes) for (const detune of [-7, 7]) {
        const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = "sawtooth"; o.frequency.value = hz(m); o.detune.value = detune;
        f.type = "lowpass"; f.frequency.value = 1000;
        o.connect(f); f.connect(g); g.connect(out);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.018, t + 0.35);
        g.gain.setValueAtTime(0.018, t + length - 0.3);
        g.gain.linearRampToValueAtTime(0.0001, t + length + 0.15);
        o.start(t); o.stop(t + length + 0.2);
      }
    }

    function play(n, t) {
      const step = n % STEPS, bar = Math.floor(step / 16), beatStep = step % 16;
      const chord = CHORDS[bar % 4], tones = [...chord.pad, chord.pad[0] + 12];
      if (beatStep === 0) pad(chord.pad, t, STEP * 16);
      if (beatStep % 4 === 0) kick(t);
      if (beatStep === 4 || beatStep === 12) hiss(t, 0.16, 0.13, "bandpass", 1600, 0.7);
      if (beatStep % 4 === 2) hiss(t, 0.07, 0.045, "highpass", 7500);
      else if (bar >= 4 && beatStep % 2 === 1) hiss(t, 0.025, 0.03, "highpass", 9000);
      if ([0, 6, 8, 14].includes(beatStep)) {
        const m = beatStep === 8 ? chord.bass + 12 : beatStep === 14 ? chord.bass + 7 : chord.bass;
        tone("triangle", hz(m), t, 0.32, 0.005, STEP * 3, 700);
      }
      const a = ARP[beatStep];
      if (a !== null) tone("triangle", hz(tones[a] + 12), t, 0.07, 0.003, 0.22, 3200);
      for (const [mb, ms, m, len] of MELODY) if (mb === bar && ms === beatStep) {
        tone("sine", hz(m), t, 0.09, 0.004, Math.max(0.5, STEP * len));
        tone("sine", hz(m + 12), t, 0.025, 0.002, 0.25);
      }
    }
    return {stepTime: STEP, steps: STEPS, play};
  }
  return {createLoop};
})();
