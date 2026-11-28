export type AudioCategory = 'ambient' | 'ui' | 'voice';

export type AudioVolumes = Record<AudioCategory, number>;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;

  private ambientOscs: OscillatorNode[] = [];
  private ambientRunning = false;

  private muted = false;
  private volumes: AudioVolumes = {
    ambient: 0.45,
    ui: 0.8,
    voice: 0.85,
  };

  private ensureContext(allowWhenMuted = false): AudioContext | null {
    if (this.muted && !allowWhenMuted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.volumes.ambient * 0.14;
      this.ambientGain.connect(this.masterGain);

      this.uiGain = this.ctx.createGain();
      this.uiGain.gain.value = this.volumes.ui;
      this.uiGain.connect(this.masterGain);

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = this.volumes.voice;
      this.voiceGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private syncGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.03);
    }
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(this.volumes.ambient * 0.14, now, 0.05);
    }
    if (this.uiGain) {
      this.uiGain.gain.setTargetAtTime(this.volumes.ui, now, 0.02);
    }
    if (this.voiceGain) {
      this.voiceGain.gain.setTargetAtTime(this.volumes.voice, now, 0.02);
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.syncGains();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolumes(): AudioVolumes {
    return { ...this.volumes };
  }

  public setCategoryVolume(category: AudioCategory, value: number) {
    const clamped = Math.max(0, Math.min(1, value));
    this.volumes = { ...this.volumes, [category]: clamped };
    this.syncGains();

    if (category === 'ambient' && clamped > 0 && !this.ambientRunning && !this.muted) {
      this.startAmbient();
    }
    if (category === 'voice' && clamped === 0 && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public startAmbient() {
    if (this.ambientRunning) return;
    const ctx = this.ensureContext(true);
    if (!ctx || !this.ambientGain) return;

    // Warm low salon room chord (C2 + G2 + D3 filtered pad)
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    filter.connect(this.ambientGain);

    const freqs = [65.41, 98.0, 146.83];
    this.ambientOscs = freqs.map((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (idx - 1) * 4;
      osc.connect(filter);
      osc.start();
      return osc;
    });

    this.ambientRunning = true;
    this.syncGains();
  }

  public stopAmbient() {
    if (!this.ambientRunning) return;
    for (const osc of this.ambientOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // ignore already stopped
      }
    }
    this.ambientOscs = [];
    this.ambientRunning = false;
  }

  public speak(text: string) {
    if (this.muted || this.volumes.voice <= 0.01) return;
    if (typeof window === 'undefined') return;

    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.volume = this.volumes.voice;
        utter.rate = 1.02;
        utter.pitch = 0.96;
        window.speechSynthesis.speak(utter);
        return;
      } catch {
        // Fall through to synthesized voice chime
      }
    }

    // Fallback synthesized formant cue routed to voiceGain
    this.playVoiceCue();
  }

  public playVoiceCue() {
    if (this.muted || this.volumes.voice <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.voiceGain) return;
    const now = ctx.currentTime;
    [392, 523.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(this.voiceGain!);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  public previewCategory(category: AudioCategory) {
    if (this.muted) return;
    if (category === 'ambient') {
      this.startAmbient();
      this.syncGains();
    } else if (category === 'ui') {
      this.playCashTransfer();
    } else if (category === 'voice') {
      this.speak('Exchange voice channel ready.');
    }
  }

  private getUiOut(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted || this.volumes.ui <= 0.01) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.uiGain) return null;
    return { ctx, out: this.uiGain };
  }

  public playDiceRoll() {
    const audio = this.getUiOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180 + Math.random() * 140, t);
      osc.frequency.exponentialRampToValueAtTime(70, t + 0.05);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  public playHop(stepIndex = 0) {
    const audio = this.getUiOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 260 + (stepIndex % 6) * 28;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.55, now + 0.07);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playPurchase() {
    const audio = this.getUiOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playBuild() {
    const audio = this.getUiOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const notes = [329.63, 440, 659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playCashTransfer() {
    const audio = this.getUiOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playGavel() {
    const audio = this.getUiOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.18);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playAlert() {
    const audio = this.getUiOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playVictory() {
    const audio = this.getUiOut();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.1;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }
}

export const soundEngine = new SoundEngine();
