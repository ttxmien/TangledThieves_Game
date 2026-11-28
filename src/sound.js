// Web Audio Synthesizer for Toy-World & Meme Sound Effects (zero external audio files needed)
class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastEoTime = 0;
  }

  init() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  playTone(freq, endFreq, duration, type = 'sine', gainVal = 0.15) {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch (_) {}
  }

  jump() {
    this.playTone(280, 580, 0.16, 'sine', 0.14);
  }

  anchor() {
    this.playTone(180, 110, 0.12, 'triangle', 0.18);
  }

  slingshot() {
    this.playTone(220, 880, 0.28, 'sawtooth', 0.14);
    setTimeout(() => this.playTone(520, 1040, 0.2, 'sine', 0.12), 60);
  }

  eoSqueak(pitchShift = 1.0) {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      const nowMs = performance.now();
      if (nowMs - this.lastEoTime < 340) return;
      this.lastEoTime = nowMs;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const baseF = 440 * pitchShift;
      osc.frequency.setValueAtTime(baseF, now);
      osc.frequency.exponentialRampToValueAtTime(baseF * 1.45, now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.72, now + 0.24);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } catch (_) {}
  }

  whistle() {
    this.playTone(1150, 1680, 0.14, 'sine', 0.13);
    setTimeout(() => this.playTone(1580, 1920, 0.18, 'sine', 0.13), 120);
  }

  pickup() {
    this.playTone(587.33, 880, 0.12, 'sine', 0.16);
    setTimeout(() => this.playTone(880, 1174.66, 0.18, 'triangle', 0.16), 80);
  }

  bounce() {
    this.playTone(190, 640, 0.25, 'sine', 0.2);
  }

  fall() {
    this.playTone(440, 95, 0.45, 'sawtooth', 0.16);
  }

  alertWake() {
    this.playTone(220, 130, 0.35, 'sawtooth', 0.18);
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.02, 0.25, 'triangle', 0.16), idx * 110);
    });
  }
}

export const sfx = new SoundFX();
