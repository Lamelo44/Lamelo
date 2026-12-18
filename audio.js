const STORAGE_KEY = 'fmx-infinite-audio';

export class Soundscape {
  constructor() {
    this.context = null;
    this.master = null;
    this.engineGain = null;
    this.engineTone = null;
    this.engineHarmonic = null;
    this.windGain = null;
    this.airyGain = null;
    this.enabled = this.readPreference();
    this.paused = false;
  }

  readPreference() {
    try {
      return localStorage.getItem(STORAGE_KEY) !== 'off';
    } catch {
      return true;
    }
  }

  start() {
    if (!this.enabled) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    if (!this.context) {
      this.context = new AudioContextClass();
      const ctx = this.context;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -20;
      compressor.knee.value = 14;
      compressor.ratio.value = 4;
      compressor.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.gain.value = 0.62;
      this.master.connect(compressor);

      const motorFilter = ctx.createBiquadFilter();
      motorFilter.type = 'lowpass';
      motorFilter.frequency.value = 420;
      motorFilter.Q.value = 1.1;
      this.engineTone = ctx.createOscillator();
      this.engineTone.type = 'sawtooth';
      this.engineTone.frequency.value = 52;
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0.035;
      this.engineTone.connect(motorFilter);
      motorFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineTone.start();

      this.engineHarmonic = ctx.createOscillator();
      this.engineHarmonic.type = 'triangle';
      this.engineHarmonic.frequency.value = 112;
      const harmonicGain = ctx.createGain();
      harmonicGain.gain.value = 0.012;
      this.engineHarmonic.connect(harmonicGain);
      harmonicGain.connect(this.master);
      this.engineHarmonic.start();

      const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * 0.45;

      const wind = ctx.createBufferSource();
      wind.buffer = noise;
      wind.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'lowpass';
      windFilter.frequency.value = 520;
      const windHighpass = ctx.createBiquadFilter();
      windHighpass.type = 'highpass';
      windHighpass.frequency.value = 70;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0.018;
      wind.connect(windHighpass);
      windHighpass.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      wind.start();

      const air = ctx.createBufferSource();
      air.buffer = noise;
      air.loop = true;
      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.value = 1450;
      airFilter.Q.value = 0.45;
      this.airyGain = ctx.createGain();
      this.airyGain.gain.value = 0.004;
      air.connect(airFilter);
      airFilter.connect(this.airyGain);
      this.airyGain.connect(this.master);
      air.start();
    }

    if (this.context.state === 'suspended') void this.context.resume();
    this.applyEnabled();
  }

  update(speed, airborne) {
    if (!this.context || !this.enabled) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const normalized = Math.max(0, Math.min(1, speed / 39));
    this.engineTone.frequency.setTargetAtTime(48 + normalized * 165, now, 0.09);
    this.engineHarmonic.frequency.setTargetAtTime(104 + normalized * 350, now, 0.1);
    this.engineGain.gain.setTargetAtTime(this.paused ? 0.003 : 0.025 + normalized * 0.055, now, 0.13);
    this.windGain.gain.setTargetAtTime(this.paused ? 0.006 : 0.014 + normalized * 0.034, now, 0.2);
    this.airyGain.gain.setTargetAtTime(this.paused ? 0.001 : airborne ? 0.012 + normalized * 0.02 : 0.003, now, 0.18);
  }

  setPaused(value) {
    this.paused = value;
    this.update(0, false);
  }

  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem(STORAGE_KEY, this.enabled ? 'on' : 'off');
    } catch {}
    if (this.enabled) this.start();
    this.applyEnabled();
    return this.enabled;
  }

  applyEnabled() {
    if (!this.master || !this.context) return;
    this.master.gain.setTargetAtTime(this.enabled ? 0.62 : 0, this.context.currentTime, 0.06);
  }
}
