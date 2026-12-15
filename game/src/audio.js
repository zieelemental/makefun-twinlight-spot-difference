// audio.js — every Twinlight sound is synthesized with WebAudio: soft
// chimes for a find, a low buzz for a miss, a sparkle for a hint, a small
// fanfare for finishing a picture, and a gentle two-chord pad underneath.
// Nothing is loaded; the context starts on the first user gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.padNodes = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.startPad();
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  tone(freq, at, dur, type = 'sine', gain = 0.16, slideTo = null) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  click() { this.tone(660, 0, 0.07, 'triangle', 0.08); }

  found(streak = 1) {
    const base = 523.25 * Math.pow(2, Math.min(streak - 1, 7) / 12);
    this.tone(base, 0, 0.22, 'sine', 0.18);
    this.tone(base * 1.25, 0.07, 0.26, 'sine', 0.16);
    this.tone(base * 1.5, 0.14, 0.34, 'triangle', 0.14);
  }

  wrong() {
    this.tone(150, 0, 0.24, 'sawtooth', 0.07, 105);
    this.tone(98, 0, 0.24, 'square', 0.045, 82);
  }

  hint() {
    this.tone(1174.66, 0, 0.3, 'sine', 0.1);
    this.tone(1567.98, 0.1, 0.36, 'sine', 0.09);
    this.tone(2093, 0.2, 0.4, 'sine', 0.06);
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, i * 0.13, 0.42, 'triangle', 0.15));
    this.tone(1318.5, 0.82, 0.7, 'sine', 0.13);
  }

  startPad() {
    // A quiet breathing pad: two detuned triangles through a slow filter.
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.028;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 640; filter.Q.value = 0.4;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 260;
    lfo.connect(lfoGain); lfoGain.connect(filter.frequency);
    const oscs = [196, 246.94, 293.66].map((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = f; o.detune.value = i * 4 - 4;
      o.connect(filter); o.start();
      return o;
    });
    filter.connect(gain); gain.connect(this.master);
    lfo.start();
    this.padNodes = { oscs, lfo, gain };
  }
}
