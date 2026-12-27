class HighwaySoundEngine {
  private ctx: AudioContext | null = null;
  private dieselOsc: OscillatorNode | null = null;
  private dieselSub: OscillatorNode | null = null;
  private dieselFilter: BiquadFilterNode | null = null;
  private dieselGain: GainNode | null = null;
  private dirtNoise: AudioBufferSourceNode | null = null;
  private dirtGain: GainNode | null = null;
  private muted = false;
  private running = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx) return;
    if (this.dieselGain) {
      this.dieselGain.gain.setTargetAtTime(muted || !this.running ? 0 : 0.055, this.ctx.currentTime, 0.04);
    }
    if (this.dirtGain && (muted || !this.running)) {
      this.dirtGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  public start(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.running) return;

    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.value = 54;
    sub.type = 'triangle';
    sub.frequency.value = 27;

    filter.type = 'lowpass';
    filter.frequency.value = 210;
    filter.Q.value = 1.6;

    gain.gain.value = this.muted ? 0 : 0.05;

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    sub.start();

    // Subtle looping noise buffer for red-dirt gravel rumble
    const len = ctx.sampleRate * 1.5;
    const noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const dirtSrc = ctx.createBufferSource();
    dirtSrc.buffer = noiseBuf;
    dirtSrc.loop = true;

    const dirtFilter = ctx.createBiquadFilter();
    dirtFilter.type = 'bandpass';
    dirtFilter.frequency.value = 340;
    dirtFilter.Q.value = 0.7;

    const dirtGain = ctx.createGain();
    dirtGain.gain.value = 0;

    dirtSrc.connect(dirtFilter);
    dirtFilter.connect(dirtGain);
    dirtGain.connect(ctx.destination);
    dirtSrc.start();

    this.dieselOsc = osc;
    this.dieselSub = sub;
    this.dieselFilter = filter;
    this.dieselGain = gain;
    this.dirtNoise = dirtSrc;
    this.dirtGain = dirtGain;
    this.running = true;
  }

  public update(speedKmh: number, throttle: boolean, braking: boolean, onDirt: boolean): void {
    if (!this.running || !this.ctx || !this.dieselOsc || !this.dieselSub || !this.dieselFilter || !this.dieselGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const n = Math.max(0, Math.min(1, (speedKmh - 80) / 125));
    const freq = (42 + n * 48) * (throttle ? 1.12 : braking ? 0.88 : 1);

    this.dieselOsc.frequency.setTargetAtTime(freq, now, 0.08);
    this.dieselSub.frequency.setTargetAtTime(freq * 0.5, now, 0.08);
    this.dieselFilter.frequency.setTargetAtTime(160 + n * 310 + (throttle ? 120 : 0), now, 0.08);
    this.dieselGain.gain.setTargetAtTime(this.muted ? 0 : throttle ? 0.075 : 0.048, now, 0.06);

    if (this.dirtGain) {
      const targetDirt = this.muted ? 0 : onDirt ? 0.09 : braking ? 0.035 : 0;
      this.dirtGain.gain.setTargetAtTime(targetDirt, now, 0.06);
    }
  }

  public stop(): void {
    if (!this.running) return;
    try {
      this.dieselOsc?.stop();
      this.dieselSub?.stop();
      this.dirtNoise?.stop();
      this.dieselOsc?.disconnect();
      this.dieselSub?.disconnect();
      this.dieselFilter?.disconnect();
      this.dieselGain?.disconnect();
      this.dirtNoise?.disconnect();
      this.dirtGain?.disconnect();
    } catch {
      // Ignore already-stopped nodes
    }
    this.dieselOsc = null;
    this.dieselSub = null;
    this.dieselFilter = null;
    this.dieselGain = null;
    this.dirtNoise = null;
    this.dirtGain = null;
    this.running = false;
  }

  public playAirHorn(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Deep twin-tone truck air horn (F3 + A3/C4 brassy chord)
    [174.61, 220.0, 261.63].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.985, now + 0.42);

      filter.type = 'bandpass';
      filter.frequency.value = freq * 2.5;
      filter.Q.value = 1.4;

      const peak = idx === 2 ? 0.055 : 0.085;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.025);
      gain.gain.setValueAtTime(peak, now + 0.28);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }

  public playClosePass(streak: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Doppler wind whoosh
    const bufferSize = Math.floor(ctx.sampleRate * 0.22);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(170, now + 0.22);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    // Subtle reward chime
    const chime = ctx.createOscillator();
    const cGain = ctx.createGain();
    chime.type = 'triangle';
    const base = 440 + Math.min(streak, 8) * 38;
    chime.frequency.setValueAtTime(base, now);
    chime.frequency.exponentialRampToValueAtTime(base * 1.25, now + 0.12);
    cGain.gain.setValueAtTime(0.07, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    chime.connect(cGain);
    cGain.connect(ctx.destination);
    chime.start(now);
    chime.stop(now + 0.18);
  }

  public playSafeClear(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.065, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.16);
    });
  }

  public playFuelPickup(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [440, 587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      gain.gain.setValueAtTime(0.07, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.16);
    });
  }

  public playImpact(heavy: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * (heavy ? 0.34 : 0.16));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(heavy ? 950 : 520, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + (heavy ? 0.32 : 0.15));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.28 : 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.34 : 0.16));

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playLevelComplete(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }
}

export const highwaySoundEngine = new HighwaySoundEngine();
