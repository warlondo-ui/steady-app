export type AmbientWeatherMode = 'clear' | 'rain' | 'storm';

/**
 * Procedural offline Web Audio engine for the 3D Desert Sanctuary:
 * - Warm desert breeze (LFO-modulated low-pass brown noise)
 * - Gentle rain vs fuller storm rain layer (smoothly crossfaded by WeatherMode)
 * - Multi-layered rolling canyon thunder triggered only during Storm mode
 */
export class DesertAmbientAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private breezeGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private breezeSource: AudioBufferSourceNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private lfo: OscillatorNode | null = null;
  private isPlaying = false;
  private weather: AmbientWeatherMode = 'clear';
  private pendingThunderTimers: Set<number> = new Set();

  private clearPendingThunder() {
    this.pendingThunderTimers.forEach((id) => window.clearTimeout(id));
    this.pendingThunderTimers.clear();
  }

  private getTargets(weather: AmbientWeatherMode) {
    if (weather === 'storm') {
      return { rainGain: 0.185, rainFreq: 1650, breezeGain: 0.11 };
    }
    if (weather === 'rain') {
      return { rainGain: 0.125, rainFreq: 1260, breezeGain: 0.07 };
    }
    return { rainGain: 0.0001, rainFreq: 1350, breezeGain: 0.115 };
  }

  start(weather: AmbientWeatherMode) {
    this.weather = weather;
    if (this.isPlaying) {
      this.setWeather(weather);
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const targets = this.getTargets(weather);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(1.0, now + 0.9);
      masterGain.connect(ctx.destination);

      // 1. Desert breeze (brown noise + slow LFO sweep)
      const breezeLen = ctx.sampleRate * 4;
      const breezeBuf = ctx.createBuffer(1, breezeLen, ctx.sampleRate);
      const breezeData = breezeBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < breezeLen; i++) {
        const white = Math.random() * 2 - 1;
        breezeData[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = breezeData[i];
        breezeData[i] *= 2.3;
      }

      const breezeSource = ctx.createBufferSource();
      breezeSource.buffer = breezeBuf;
      breezeSource.loop = true;

      const breezeFilter = ctx.createBiquadFilter();
      breezeFilter.type = 'lowpass';
      breezeFilter.frequency.value = 340;
      breezeFilter.Q.value = 0.7;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 110;
      lfo.connect(lfoGain);
      lfoGain.connect(breezeFilter.frequency);

      const breezeGain = ctx.createGain();
      breezeGain.gain.setValueAtTime(targets.breezeGain, now);

      breezeSource.connect(breezeFilter);
      breezeFilter.connect(breezeGain);
      breezeGain.connect(masterGain);

      // 2. Soft rain / storm rain patter layer (filtered noise with gentle drop texture)
      const rainLen = ctx.sampleRate * 3;
      const rainBuf = ctx.createBuffer(1, rainLen, ctx.sampleRate);
      const rainData = rainBuf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < rainLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.95 * b2 + w * 0.048;
        const dropPop = Math.random() > 0.9985 ? (Math.random() - 0.5) * 0.7 : 0;
        rainData[i] = (b0 + b1 + b2 + w * 0.08 + dropPop) * 0.8;
      }

      const rainSource = ctx.createBufferSource();
      rainSource.buffer = rainBuf;
      rainSource.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = targets.rainFreq;
      rainFilter.Q.value = 0.55;

      const rainGain = ctx.createGain();
      rainGain.gain.setValueAtTime(targets.rainGain, now);

      rainSource.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(masterGain);

      breezeSource.start();
      lfo.start();
      rainSource.start();

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.breezeGain = breezeGain;
      this.rainGain = rainGain;
      this.rainFilter = rainFilter;
      this.breezeSource = breezeSource;
      this.rainSource = rainSource;
      this.lfo = lfo;
      this.isPlaying = true;
    } catch {
      // Audio playback blocked or unavailable; fail gracefully
    }
  }

  setWeather(weather: AmbientWeatherMode) {
    this.weather = weather;
    if (weather !== 'storm') {
      this.clearPendingThunder();
    }
    if (!this.isPlaying || !this.ctx || !this.rainGain || !this.breezeGain) return;
    const now = this.ctx.currentTime;
    const targets = this.getTargets(weather);

    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setTargetAtTime(targets.rainGain, now, 0.5);
    this.breezeGain.gain.cancelScheduledValues(now);
    this.breezeGain.gain.setTargetAtTime(targets.breezeGain, now, 0.5);
    if (this.rainFilter) {
      this.rainFilter.frequency.cancelScheduledValues(now);
      this.rainFilter.frequency.setTargetAtTime(targets.rainFreq, now, 0.5);
    }
  }

  triggerDistantThunder(intensity = 0.85) {
    if (!this.isPlaying || this.weather !== 'storm' || !this.ctx || !this.masterGain) return;
    const clampedIntensity = Math.max(0.45, Math.min(1.0, intensity));
    // Closer strikes arrive sooner with a sharp crack; distant ones arrive slightly later with a deeper canyon roll
    const delayMs = clampedIntensity > 0.82 ? 220 + Math.random() * 480 : 620 + Math.random() * 880;
    const timerId = window.setTimeout(() => {
      this.pendingThunderTimers.delete(timerId);
      if (!this.isPlaying || this.weather !== 'storm' || !this.ctx || !this.masterGain) return;
      try {
        const ctx = this.ctx;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;

        // Layer 1: Deep rolling canyon rumble (4.2s - 5.4s with organic echo swells)
        const rumbleDur = 4.2 + Math.random() * 1.3;
        const rumbleLen = Math.floor(ctx.sampleRate * rumbleDur);
        const rumbleBuf = ctx.createBuffer(1, rumbleLen, ctx.sampleRate);
        const rumbleData = rumbleBuf.getChannelData(0);
        let prev = 0;
        let prev2 = 0;
        const echo1 = 0.22 + Math.random() * 0.14;
        const echo2 = 0.48 + Math.random() * 0.16;
        for (let i = 0; i < rumbleLen; i++) {
          const t = i / rumbleLen;
          const attack = Math.sin(Math.min(1, t * 14.0) * Math.PI * 0.5);
          const decay = Math.pow(1 - t, 1.55);
          const swell1 = Math.exp(-Math.pow((t - echo1) / 0.085, 2)) * 0.65;
          const swell2 = Math.exp(-Math.pow((t - echo2) / 0.11, 2)) * 0.42;
          const env = (attack * decay + swell1 + swell2) * (1 - t * 0.55);
          const white = Math.random() * 2 - 1;
          prev = (prev + 0.065 * white) / 1.065;
          prev2 = (prev2 + 0.18 * prev) / 1.18;
          rumbleData[i] = Math.max(-1, Math.min(1, (prev * 2.8 + prev2 * 3.2) * env));
        }

        const rumbleSrc = ctx.createBufferSource();
        rumbleSrc.buffer = rumbleBuf;

        const rumbleLp = ctx.createBiquadFilter();
        rumbleLp.type = 'lowpass';
        rumbleLp.frequency.setValueAtTime(310 + clampedIntensity * 140, now);
        rumbleLp.frequency.exponentialRampToValueAtTime(115, now + rumbleDur * 0.85);
        rumbleLp.Q.value = 0.9;

        const rumbleGain = ctx.createGain();
        rumbleGain.gain.setValueAtTime(0.001, now);
        rumbleGain.gain.linearRampToValueAtTime(0.56 * clampedIntensity, now + 0.09);
        rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + rumbleDur);

        rumbleSrc.connect(rumbleLp);
        rumbleLp.connect(rumbleGain);
        rumbleGain.connect(this.masterGain);
        rumbleSrc.start(now);

        // Layer 2: Mid-range atmospheric thunder crackle (clearly audible on phone/laptop speakers)
        const crackDur = 0.72 + Math.random() * 0.35;
        const crackLen = Math.floor(ctx.sampleRate * crackDur);
        const crackBuf = ctx.createBuffer(1, crackLen, ctx.sampleRate);
        const crackData = crackBuf.getChannelData(0);
        for (let i = 0; i < crackLen; i++) {
          const t = i / crackLen;
          const burstA = Math.exp(-t * 9.5);
          const burstB = Math.exp(-Math.pow((t - 0.17) / 0.055, 2)) * 0.78;
          const burstC = Math.exp(-Math.pow((t - 0.34) / 0.08, 2)) * 0.45;
          const env = (burstA + burstB + burstC) * (1 - t);
          crackData[i] = (Math.random() * 2 - 1) * env;
        }

        const crackSrc = ctx.createBufferSource();
        crackSrc.buffer = crackBuf;

        const crackBp = ctx.createBiquadFilter();
        crackBp.type = 'bandpass';
        crackBp.frequency.setValueAtTime(420 + clampedIntensity * 260, now);
        crackBp.frequency.exponentialRampToValueAtTime(190, now + crackDur);
        crackBp.Q.value = 0.65;

        const crackGain = ctx.createGain();
        crackGain.gain.setValueAtTime(0.28 * clampedIntensity, now);
        crackGain.gain.exponentialRampToValueAtTime(0.001, now + crackDur);

        crackSrc.connect(crackBp);
        crackBp.connect(crackGain);
        crackGain.connect(this.masterGain);
        crackSrc.start(now);

        // Layer 3: Subtle deep sub-bass pressure thump
        const subOsc = ctx.createOscillator();
        subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(64, now);
        subOsc.frequency.exponentialRampToValueAtTime(34, now + 1.35);

        const subGain = ctx.createGain();
        subGain.gain.setValueAtTime(0.0001, now);
        subGain.gain.linearRampToValueAtTime(0.16 * clampedIntensity, now + 0.08);
        subGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

        subOsc.connect(subGain);
        subGain.connect(this.masterGain);
        subOsc.start(now);
        subOsc.stop(now + 1.5);
      } catch {
        // Ignore transient audio scheduling error
      }
    }, delayMs);
    this.pendingThunderTimers.add(timerId);
  }

  stop() {
    this.clearPendingThunder();
    if (!this.isPlaying) return;
    this.isPlaying = false;
    const ctx = this.ctx;
    const masterGain = this.masterGain;
    const breezeSource = this.breezeSource;
    const rainSource = this.rainSource;
    const lfo = this.lfo;

    this.ctx = null;
    this.masterGain = null;
    this.breezeGain = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.breezeSource = null;
    this.rainSource = null;
    this.lfo = null;

    try {
      if (masterGain && ctx) {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setTargetAtTime(0.0001, now, 0.22);
      }
      window.setTimeout(() => {
        try {
          breezeSource?.stop();
          rainSource?.stop();
          lfo?.stop();
          ctx?.close();
        } catch {}
      }, 420);
    } catch {}
  }
}
