// Procedural Web Audio API stadium sound engine (100% offline, zero audio files needed).
(function () {
  window.VF = window.VF || {};

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.master = null;
      this.crowdGain = null;
      this.rainGain = null;
      this.noiseBuffer = null;
      this.weather = 'sunny';
      this.started = false;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.7;
      this.master.connect(this.ctx.destination);

      // Generate 2-second reusable white noise buffer
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      this.startAmbience();
    }

    setMuted(flag) {
      this.muted = flag;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(flag ? 0 : 0.7, this.ctx.currentTime, 0.05);
      }
    }

    startAmbience() {
      if (!this.ctx || this.started) return;
      this.started = true;

      // Stadium crowd murmur loop
      const crowdSrc = this.ctx.createBufferSource();
      crowdSrc.buffer = this.noiseBuffer;
      crowdSrc.loop = true;
      const crowdFilter = this.ctx.createBiquadFilter();
      crowdFilter.type = 'bandpass';
      crowdFilter.frequency.value = 620;
      crowdFilter.Q.value = 0.7;
      this.crowdGain = this.ctx.createGain();
      this.crowdGain.gain.value = 0.055;
      crowdSrc.connect(crowdFilter);
      crowdFilter.connect(this.crowdGain);
      this.crowdGain.connect(this.master);
      crowdSrc.start();

      // Rain patter loop
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = this.noiseBuffer;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1800;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = this.weather === 'rain' ? 0.065 : 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.master);
      rainSrc.start();
    }

    setWeather(weather) {
      this.weather = weather;
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setTargetAtTime(weather === 'rain' ? 0.075 : 0, this.ctx.currentTime, 0.35);
      }
    }

    setCrowdLevel(level, duration) {
      if (!this.crowdGain || !this.ctx) return;
      const t = this.ctx.currentTime;
      this.crowdGain.gain.cancelScheduledValues(t);
      this.crowdGain.gain.setTargetAtTime(level, t, duration || 0.25);
    }

    kick(power, isLoft) {
      if (!this.ctx || this.muted) return;
      const p = Math.max(0.2, Math.min(1, power || 0.5));
      const t = this.ctx.currentTime;

      // Low body thud
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isLoft ? 150 + p * 60 : 120 + p * 70, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.13);
      g.gain.setValueAtTime(0.32 * p + 0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.16);

      // Leather snap
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = isLoft ? 1600 : 1050;
      f.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.16 * p, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      n.connect(f);
      f.connect(ng);
      ng.connect(this.master);
      n.start(t);
      n.stop(t + 0.06);
    }

    bounce(intensity) {
      if (!this.ctx || this.muted || intensity < 0.08) return;
      const t = this.ctx.currentTime;
      const v = Math.min(1, intensity);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(95 + v * 35, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.06);
      g.gain.setValueAtTime(0.1 * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.07);
    }

    postHit() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      [420, 790, 1260].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.94, t + 0.45);
        g.gain.setValueAtTime(0.16 / (idx + 1), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.48 - idx * 0.08);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.5);
      });
      this.nearMiss();
    }

    netSwish() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1400, t);
      f.frequency.exponentialRampToValueAtTime(600, t + 0.3);
      f.Q.value = 1.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      n.connect(f);
      f.connect(g);
      g.connect(this.master);
      n.start(t);
      n.stop(t + 0.34);
    }

    whistle(type) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const blasts = type === 'fulltime' ? [[0, 0.25], [0.34, 0.25], [0.68, 0.72]]
        : type === 'halftime' ? [[0, 0.22], [0.30, 0.55]]
        : type === 'goal' ? [[0, 0.45]]
        : [[0, 0.32]];

      blasts.forEach(([offset, dur]) => {
        const start = t + offset;
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        const g = this.ctx.createGain();

        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(2720, start);
        osc2.frequency.setValueAtTime(2860, start);

        lfo.frequency.value = 34;
        lfoGain.gain.value = 65;
        lfo.connect(lfoGain);
        lfoGain.connect(osc1.frequency);

        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.14, start + 0.02);
        g.gain.setValueAtTime(0.12, start + dur - 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, start + dur);

        osc1.connect(g);
        osc2.connect(g);
        g.connect(this.master);
        osc1.start(start);
        osc2.start(start);
        lfo.start(start);
        osc1.stop(start + dur + 0.02);
        osc2.stop(start + dur + 0.02);
        lfo.stop(start + dur + 0.02);
      });
    }

    goalRoar() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      // Surge main crowd ambience
      this.setCrowdLevel(0.28, 0.2);
      setTimeout(() => this.setCrowdLevel(0.065, 1.8), 3200);

      // Extra warm roar burst
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(520, t);
      f.frequency.linearRampToValueAtTime(1100, t + 0.6);
      f.frequency.linearRampToValueAtTime(620, t + 3.0);
      f.Q.value = 0.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.25, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, t + 3.4);
      n.connect(f);
      f.connect(g);
      g.connect(this.master);
      n.start(t);
      n.stop(t + 3.5);
    }

    nearMiss() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(900, t);
      f.frequency.linearRampToValueAtTime(460, t + 0.8);
      f.Q.value = 0.9;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      n.connect(f);
      f.connect(g);
      g.connect(this.master);
      n.start(t);
      n.stop(t + 0.95);
    }

    tackle() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(850, t);
      f.frequency.exponentialRampToValueAtTime(220, t + 0.2);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      n.connect(f);
      f.connect(g);
      g.connect(this.master);
      n.start(t);
      n.stop(t + 0.24);
    }
  }

  window.VF.Audio = new SoundEngine();
})();
