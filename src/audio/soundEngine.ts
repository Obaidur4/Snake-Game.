class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = false;
  private vibrationEnabled = true;
  private musicTimer: number | null = null;
  private musicStep = 0;

  // Classic pentatonic arcade bass + lead sequence (frequencies in Hz)
  private readonly bassLine = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
  private readonly leadLine = [440, 0, 523.25, 0, 659.25, 587.33, 523.25, 0];

  public configure(sfx: boolean, music: boolean, vibration: boolean): void {
    this.sfxEnabled = sfx;
    this.vibrationEnabled = vibration;
    const prevMusic = this.musicEnabled;
    this.musicEnabled = music;

    if (music && !prevMusic && this.ctx && this.ctx.state === 'running') {
      this.startMusicLoop();
    } else if (!music && prevMusic) {
      this.stopMusicLoop();
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Autoplay restriction — will resume on next direct gesture.
      });
    }
    if (this.musicEnabled && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startOffset = 0,
    endFreq?: number
  ): void {
    if (!this.ctx || !this.sfxEnabled) return;
    try {
      const now = this.ctx.currentTime + startOffset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio scheduling errors in restricted contexts.
    }
  }

  public vibrate(pattern: number | number[]): void {
    if (!this.vibrationEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Vibration API unsupported or blocked.
      }
    }
  }

  public playClick(): void {
    this.unlock();
    this.playTone(620, 0.045, 'triangle', 0.055, 0, 740);
  }

  public playStart(): void {
    this.unlock();
    this.playTone(261.63, 0.09, 'triangle', 0.08, 0);
    this.playTone(329.63, 0.09, 'triangle', 0.08, 0.07);
    this.playTone(392.0, 0.09, 'triangle', 0.08, 0.14);
    this.playTone(523.25, 0.18, 'sine', 0.1, 0.21);
    this.vibrate(25);
  }

  public playPause(): void {
    this.unlock();
    this.playTone(440, 0.07, 'sine', 0.06, 0, 330);
  }

  public playEat(): void {
    this.unlock();
    this.playTone(520, 0.07, 'triangle', 0.085, 0, 780);
    this.playTone(880, 0.06, 'sine', 0.055, 0.05, 1020);
    this.vibrate(14);
  }

  public playBonusEat(): void {
    this.unlock();
    this.playTone(587.33, 0.08, 'triangle', 0.09, 0);
    this.playTone(783.99, 0.08, 'triangle', 0.09, 0.06);
    this.playTone(1046.5, 0.16, 'sine', 0.1, 0.12);
    this.vibrate([18, 25, 28]);
  }

  public playGrow(): void {
    if (!this.ctx || !this.sfxEnabled) return;
    this.playTone(240, 0.04, 'sine', 0.025, 0.04, 300);
  }

  public playGameOver(): void {
    this.unlock();
    this.playTone(360, 0.14, 'sawtooth', 0.06, 0, 260);
    this.playTone(260, 0.16, 'sawtooth', 0.055, 0.12, 180);
    this.playTone(180, 0.3, 'triangle', 0.075, 0.24, 92);
    this.vibrate([60, 40, 90]);
  }

  public playNewHighScore(): void {
    this.unlock();
    this.playTone(523.25, 0.11, 'triangle', 0.095, 0);
    this.playTone(659.25, 0.11, 'triangle', 0.095, 0.09);
    this.playTone(783.99, 0.11, 'triangle', 0.095, 0.18);
    this.playTone(1046.5, 0.28, 'sine', 0.11, 0.27);
    this.vibrate([30, 30, 60]);
  }

  public playAchievement(): void {
    this.unlock();
    this.playTone(659.25, 0.09, 'sine', 0.075, 0);
    this.playTone(880, 0.09, 'sine', 0.075, 0.07);
    this.playTone(1174.66, 0.2, 'triangle', 0.085, 0.14);
  }

  public startMusicLoop(): void {
    if (!this.musicEnabled || this.musicTimer !== null || !this.ctx) return;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicEnabled || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const bassFreq = this.bassLine[this.musicStep % this.bassLine.length];
      const leadFreq = this.leadLine[this.musicStep % this.leadLine.length];

      // Subtle low-pass bass pulse
      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      const bFilter = this.ctx.createBiquadFilter();
      bFilter.type = 'lowpass';
      bFilter.frequency.value = 340;
      bOsc.type = 'sawtooth';
      bOsc.frequency.setValueAtTime(bassFreq, now);
      bGain.gain.setValueAtTime(0.0001, now);
      bGain.gain.linearRampToValueAtTime(0.022, now + 0.02);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
      bOsc.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(this.ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.23);

      if (leadFreq > 0) {
        const lOsc = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        lOsc.type = 'triangle';
        lOsc.frequency.setValueAtTime(leadFreq, now);
        lGain.gain.setValueAtTime(0.0001, now);
        lGain.gain.linearRampToValueAtTime(0.012, now + 0.015);
        lGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        lOsc.connect(lGain);
        lGain.connect(this.ctx.destination);
        lOsc.start(now);
        lOsc.stop(now + 0.18);
      }

      this.musicStep += 1;
    }, 260);
  }

  public stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
