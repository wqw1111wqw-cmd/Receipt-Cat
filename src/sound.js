class RetroSound {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  _ac() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  playKnobClick() {
    const ac = this._ac();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.04);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playThermalPrint() {
    const ac = this._ac();
    if (!ac) return;
    const now = ac.currentTime;
    // Stepper motor whir + thermal buzz
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.055;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145 + (i % 2) * 35, t);
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
      osc.connect(g).connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.05);
    }
  }

  playPenStrike() {
    const ac = this._ac();
    if (!ac) return;
    const now = ac.currentTime;
    const len = Math.floor(ac.sampleRate * 0.14);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env * 0.14;
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const flt = ac.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1900, now);
    flt.Q.setValueAtTime(2.2, now);
    src.connect(flt).connect(ac.destination);
    src.start(now);
  }

  playTear() {
    const ac = this._ac();
    if (!ac) return;
    const now = ac.currentTime;
    const len = Math.floor(ac.sampleRate * 0.24);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 0.7);
      d[i] = (Math.random() * 2 - 1) * env * 0.22;
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const flt = ac.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.setValueAtTime(1200, now);
    src.connect(flt).connect(ac.destination);
    src.start(now);
  }
}

window.retroSound = new RetroSound();
