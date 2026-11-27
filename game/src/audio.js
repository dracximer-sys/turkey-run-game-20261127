// audio.js — every sound is synthesized with WebAudio: no audio files,
// no network, just oscillators and noise shaped into gobbles, thuds and
// a little autumn tune. The context is created on the first user gesture
// (browsers demand that); every method is a no-op until then, so the
// game also runs fine headless with no sound at all.

export class AudioBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  // Call from the first key press or click. Safe to call repeatedly.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  get ready() {
    return !!this.ctx && !this.muted;
  }

  // A short oscillator blip with a pitch slide and a fade.
  tone(freqFrom, freqTo, seconds, type, volume, delay = 0) {
    if (!this.ready) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqFrom), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  // Filtered noise: footsteps, wing flaps, the oven's whoosh.
  noise(seconds, filterFreq, volume, delay = 0) {
    if (!this.ready) return;
    const t0 = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t0);
  }

  // The turkey's signature: two quick gobbles, pitch wobbling down.
  gobble() {
    if (!this.ready) return;
    for (let i = 0; i < 2; i++) {
      this.tone(320 - i * 30, 140, 0.09, 'sawtooth', 0.22, i * 0.11);
      this.tone(640 - i * 60, 280, 0.07, 'square', 0.08, i * 0.11 + 0.02);
    }
  }

  flap() {
    this.noise(0.12, 900, 0.16);
    this.tone(220, 330, 0.1, 'triangle', 0.1);
  }

  thud() {
    this.noise(0.1, 300, 0.3);
    this.tone(120, 55, 0.12, 'sine', 0.3);
  }

  // The farmer spots the turkey: a rising two-note alarm.
  spotted() {
    this.tone(520, 520, 0.12, 'square', 0.14);
    this.tone(780, 780, 0.16, 'square', 0.14, 0.13);
  }

  // A corn kernel pops into the basket.
  pickup() {
    this.tone(880, 1320, 0.09, 'sine', 0.18);
  }

  goldenFeather() {
    [523, 659, 784, 1047].forEach((freq, i) => this.tone(freq, freq, 0.14, 'triangle', 0.16, i * 0.07));
  }

  // The oven door blasts open.
  ovenBlast() {
    this.noise(0.5, 500, 0.35);
    this.tone(180, 60, 0.4, 'sawtooth', 0.12);
  }

  // The carving knife whistles past.
  knifeWhistle() {
    this.tone(1400, 500, 0.22, 'sine', 0.12);
  }

  // Caught: a sad little descending trombone.
  caughtSting() {
    [392, 370, 349, 311].forEach((freq, i) => this.tone(freq, freq * 0.98, 0.3, 'sawtooth', 0.16, i * 0.28));
  }

  // Escaped: a bright little fanfare.
  escapeFanfare() {
    [523, 659, 784, 1047, 1319].forEach((freq, i) => this.tone(freq, freq, 0.22, 'triangle', 0.18, i * 0.1));
    this.tone(1047, 1047, 0.5, 'triangle', 0.12, 0.5);
  }

  // A gentle autumn music-box loop, one bar at a time on a timer.
  // Notes of a simple original melody in C major, pentatonic-ish.
  startMusic() {
    if (this.musicTimer || !this.ctx) return;
    const melody = [523, 587, 659, 784, 659, 587, 523, 392, 440, 523, 587, 659, 587, 523, 440, 392];
    this.musicStep = 0;
    this.musicTimer = setInterval(() => {
      if (!this.ready) return;
      const note = melody[this.musicStep % melody.length];
      this.tone(note, note, 0.42, 'triangle', 0.05);
      if (this.musicStep % 4 === 0) this.tone(note / 2, note / 2, 0.5, 'sine', 0.05);
      this.musicStep++;
    }, 300);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
