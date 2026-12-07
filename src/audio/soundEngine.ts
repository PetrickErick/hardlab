class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private fanGain: GainNode | null = null;
  private fanNode: AudioNode | null = null;
  private musicTimer: number | null = null;
  private chordIndex = 0;

  private muted = false;
  private musicEnabled = true;
  private isMusicPlaying = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.14 : 0;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.45;
      this.sfxGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlockAndStartMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.isMusicPlaying && this.musicEnabled) {
      this.startAmbientLoop();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.14 : 0, this.ctx.currentTime, 0.08);
    }
    if (enabled && !this.isMusicPlaying) {
      this.ensureContext();
      this.startAmbientLoop();
    }
  }

  public isMusicOn(): boolean {
    return this.musicEnabled;
  }

  private startAmbientLoop(): void {
    if (this.musicTimer !== null) return;
    this.isMusicPlaying = true;

    // Gentle relaxing Cmaj7 -> Am7 -> Fmaj7 -> G6 chord progression (Hz)
    const chords = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 329.63], // G6
    ];

    const playChord = () => {
      if (!this.ctx || !this.musicGain || !this.musicEnabled || this.muted) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const notes = chords[this.chordIndex % chords.length];
      this.chordIndex = (this.chordIndex + 1) % chords.length;

      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.musicGain) return;
        const osc = this.ctx.createOscillator();
        const noteGain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.09);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(900, now);

        noteGain.gain.setValueAtTime(0.0001, now + idx * 0.09);
        noteGain.gain.linearRampToValueAtTime(0.11 / notes.length, now + idx * 0.09 + 0.45);
        noteGain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.09 + 3.4);

        osc.connect(filter);
        filter.connect(noteGain);
        noteGain.connect(this.musicGain);

        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 3.6);
      });

      // Soft melodic chime note on top
      const topFreq = notes[notes.length - 1] * 2;
      const bell = this.ctx.createOscillator();
      const bellGain = this.ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(topFreq, now + 0.8);
      bellGain.gain.setValueAtTime(0.0001, now + 0.8);
      bellGain.gain.linearRampToValueAtTime(0.025, now + 0.85);
      bellGain.gain.exponentialRampToValueAtTime(0.0005, now + 2.2);
      bell.connect(bellGain);
      bellGain.connect(this.musicGain);
      bell.start(now + 0.8);
      bell.stop(now + 2.3);
    };

    playChord();
    this.musicTimer = window.setInterval(playChord, 3400);
  }

  public playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.055);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playSnapSuccess(isCable = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;

    // 1. Tactile mechanical click/thud
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(isCable ? 190 : 280, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(isCable ? 85 : 115, now + 0.055);
    bodyGain.gain.setValueAtTime(0.32, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.sfxGain);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.07);

    // 2. Crisp latch snap transient
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(isCable ? 1200 : 1850, now + 0.015);
    clickOsc.frequency.exponentialRampToValueAtTime(600, now + 0.038);
    clickGain.gain.setValueAtTime(0.09, now + 0.015);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    clickOsc.connect(clickGain);
    clickGain.connect(this.sfxGain);
    clickOsc.start(now + 0.015);
    clickOsc.stop(now + 0.045);

    // 3. Pleasant educational confirmation interval
    const chimeNotes = isCable ? [523.25, 659.25] : [587.33, 880.0];
    chimeNotes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.04 + i * 0.055);
      gain.gain.setValueAtTime(0.001, now + 0.04 + i * 0.055);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.055 + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28 + i * 0.055);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + 0.04 + i * 0.055);
      osc.stop(now + 0.3 + i * 0.055);
    });
  }

  public playError(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;

    [255, 205].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.18, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.16);
    });
  }

  public playHint(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;

    [659.25, 987.77].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      gain.gain.setValueAtTime(0.12, now + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.26);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.28);
    });
  }

  public playPowerFail(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;

    [410, 310].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.16, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.13);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.15);
    });
  }

  public playPowerOn(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;

    // Tactile power button click
    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(920, now);
    click.frequency.exponentialRampToValueAtTime(220, now + 0.03);
    clickGain.gain.setValueAtTime(0.12, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    click.connect(clickGain);
    clickGain.connect(this.sfxGain);
    click.start(now);
    click.stop(now + 0.04);

    // Warm startup fanfare chord
    const bootNotes = [261.63, 329.63, 392.0, 523.25, 659.25];
    bootNotes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.12 + i * 0.09);
      gain.gain.setValueAtTime(0.001, now + 0.12 + i * 0.09);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.18 + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85 + i * 0.09);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + 0.12 + i * 0.09);
      osc.stop(now + 0.9 + i * 0.09);
    });

    this.startFanHum();
  }

  private startFanHum(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.fanNode) return;

    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, ctx.currentTime);
    filter.frequency.linearRampToValueAtTime(280, ctx.currentTime + 1.2);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.025, ctx.currentTime + 1.2);

    whiteNoise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    whiteNoise.start();

    this.fanNode = whiteNoise;
    this.fanGain = gain;
  }

  public stopFanHum(): void {
    if (this.fanGain && this.ctx) {
      this.fanGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
    if (this.fanNode) {
      const node = this.fanNode as AudioBufferSourceNode;
      setTimeout(() => {
        try {
          node.stop();
          node.disconnect();
        } catch {
          // ignore already stopped
        }
      }, 220);
      this.fanNode = null;
      this.fanGain = null;
    }
  }

  public playKeyClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const jitter = 0.92 + Math.random() * 0.16;
    osc.frequency.setValueAtTime(680 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.022);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }
}

export const soundEngine = new SoundEngine();
