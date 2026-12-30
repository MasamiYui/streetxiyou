// Web Audio API procedural anime-campus rock & retro arcade synthesizer
// Zero external asset dependency, instant playback, clean dynamic mixing.

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private bgmTimer: number | null = null;
  private bgmMode: 'none' | 'campus' | 'boss' | 'victory' = 'none';
  private stepIndex = 0;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.22;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.65;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  public setBgm(mode: 'none' | 'campus' | 'boss' | 'victory'): void {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.stepIndex = 0;
    if (mode === 'none') return;

    const tempoMs = mode === 'boss' ? 128 : mode === 'victory' ? 155 : 148;
    this.bgmTimer = window.setInterval(() => {
      this.playBgmStep();
    }, tempoMs);
  }

  public dispose(): void {
    this.setBgm('none');
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private playBgmStep(): void {
    if (!this.ctx || !this.bgmGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const step = this.stepIndex++;

    if (this.bgmMode === 'campus') {
      // Bright sunny Japanese/Chinese anime campus upbeat melody (C major / pentatonic sparkle)
      const lead = [
        523.25, 0, 659.25, 783.99, 880, 0, 783.99, 659.25,
        587.33, 659.25, 783.99, 0, 1046.5, 0, 880, 783.99,
        659.25, 0, 783.99, 880, 987.77, 0, 880, 783.99,
        659.25, 587.33, 523.25, 0, 587.33, 659.25, 523.25, 0,
      ];
      const bass = [
        130.81, 0, 130.81, 196, 174.61, 0, 174.61, 220,
        146.83, 0, 146.83, 220, 196, 0, 196, 246.94,
      ];
      const lFreq = lead[step % lead.length];
      const bFreq = bass[step % bass.length];
      if (lFreq > 0) this.synthTone(lFreq, 'triangle', 0.13, 0.28, this.bgmGain, now);
      if (bFreq > 0) this.synthTone(bFreq, 'sine', 0.16, 0.32, this.bgmGain, now);
      if (step % 4 === 0) this.synthKick(now, 0.25, this.bgmGain);
      if (step % 4 === 2) this.synthHiHat(now, 0.08, this.bgmGain);
    } else if (this.bgmMode === 'boss') {
      // Urgent arcade rock groove (D minor energetic riff)
      const lead = [
        293.66, 349.23, 440, 0, 523.25, 440, 392, 349.23,
        293.66, 0, 440, 466.16, 587.33, 0, 523.25, 440,
        349.23, 440, 523.25, 587.33, 659.25, 587.33, 523.25, 440,
        392, 440, 466.16, 440, 349.23, 329.63, 293.66, 0,
      ];
      const bass = [146.83, 146.83, 174.61, 146.83, 116.54, 116.54, 130.81, 146.83];
      const lFreq = lead[step % lead.length];
      const bFreq = bass[step % bass.length];
      if (lFreq > 0) this.synthTone(lFreq, 'sawtooth', 0.11, 0.16, this.bgmGain, now);
      if (bFreq > 0) this.synthTone(bFreq, 'square', 0.12, 0.14, this.bgmGain, now);
      if (step % 2 === 0) this.synthKick(now, 0.32, this.bgmGain);
      if (step % 2 === 1) this.synthHiHat(now, 0.11, this.bgmGain);
    } else if (this.bgmMode === 'victory') {
      const fanfare = [523.25, 659.25, 783.99, 1046.5, 0, 880, 1046.5, 0];
      const f = fanfare[step % fanfare.length];
      if (f > 0) this.synthTone(f, 'triangle', 0.22, 0.26, this.bgmGain, now);
      if (step % 4 === 0) this.synthKick(now, 0.18, this.bgmGain);
    }
  }

  public playSwing(pitch = 1): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(110 * pitch, now + 0.085);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playHit(heavy = false, isCounter = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Punchy low thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(heavy ? 185 : 240, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (heavy ? 0.15 : 0.09));
    gain.gain.setValueAtTime(heavy ? 0.42 : 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.16 : 0.1));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);

    // Crisp noise crack
    this.synthNoiseBurst(now, heavy ? 0.09 : 0.05, heavy ? 0.3 : 0.18, 1800);

    // Elemental counter chime!
    if (isCounter) {
      this.synthTone(987.77, 'sine', 0.14, 0.34, this.sfxGain, now);
      this.synthTone(1479.98, 'triangle', 0.2, 0.28, this.sfxGain, now + 0.045);
    }
  }

  public playJump(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.13);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playDodge(perfect = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.synthNoiseBurst(now, 0.08, 0.2, 2600);
    if (perfect) {
      this.synthTone(659.25, 'sine', 0.14, 0.35, this.sfxGain, now);
      this.synthTone(987.77, 'sine', 0.18, 0.35, this.sfxGain, now + 0.05);
      this.synthTone(1318.5, 'triangle', 0.26, 0.32, this.sfxGain, now + 0.1);
    }
  }

  public playChargeTick(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.synthTone(440 + Math.random() * 140, 'sine', 0.08, 0.12, this.sfxGain, now);
  }

  public playSpecial(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [392, 523.25, 659.25, 1046.5];
    freqs.forEach((f, i) => {
      this.synthTone(f, 'sawtooth', 0.15, 0.22, this.sfxGain!, now + i * 0.035);
    });
    this.synthNoiseBurst(now, 0.2, 0.25, 1200);
  }

  public playUniteCutIn(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((f, i) => {
      this.synthTone(f, 'triangle', 0.45, 0.26, this.sfxGain!, now + i * 0.04);
    });
    this.synthKick(now, 0.55, this.sfxGain);
    this.synthNoiseBurst(now + 0.1, 0.28, 0.3, 1500);
  }

  public playPickup(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.synthTone(587.33, 'triangle', 0.09, 0.28, this.sfxGain, now);
    this.synthTone(880, 'triangle', 0.14, 0.3, this.sfxGain, now + 0.06);
  }

  public playCameraShutter(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.synthNoiseBurst(now, 0.04, 0.45, 4200);
    this.synthNoiseBurst(now + 0.055, 0.05, 0.38, 3000);
    this.synthTone(1567.98, 'sine', 0.28, 0.26, this.sfxGain, now + 0.07);
  }

  public playWhistle(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2200, now);
    lfo.frequency.setValueAtTime(32, now);
    lfoGain.gain.setValueAtTime(140, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.35);
    lfo.stop(now + 0.35);
  }

  public playGuardBreak(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.synthNoiseBurst(now, 0.16, 0.42, 3400);
    this.synthTone(880, 'square', 0.12, 0.25, this.sfxGain, now);
    this.synthTone(1318.5, 'triangle', 0.25, 0.3, this.sfxGain, now + 0.05);
    this.synthTone(1760, 'sine', 0.32, 0.28, this.sfxGain, now + 0.1);
  }

  public playSlip(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.22);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playUiClick(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.synthTone(720, 'triangle', 0.06, 0.22, this.sfxGain, now);
  }

  private synthTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    dest: AudioNode,
    startTime: number,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private synthKick(startTime: number, volume: number, dest: AudioNode): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, startTime);
    osc.frequency.exponentialRampToValueAtTime(38, startTime + 0.11);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.12);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.13);
  }

  private synthHiHat(startTime: number, volume: number, dest: AudioNode): void {
    this.synthNoiseBurst(startTime, 0.03, volume, 6000, dest);
  }

  private synthNoiseBurst(
    startTime: number,
    duration: number,
    volume: number,
    cutoff: number,
    dest?: AudioNode,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(dest ?? this.sfxGain);
    source.start(startTime);
  }
}
