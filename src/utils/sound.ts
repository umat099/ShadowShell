// Synthesized Web Audio API tactile sound feedback

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.04, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
      gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + duration);
    } catch {
      // Ignore audio errors on restricted environments
    }
  }

  keyClick() {
    this.playTone(620, 0.025, 'triangle', 0.015);
  }

  commandSubmit() {
    this.playTone(440, 0.05, 'sine', 0.03);
    this.playTone(660, 0.06, 'sine', 0.025, 0.035);
  }

  scanBlip() {
    this.playTone(780, 0.06, 'sine', 0.03);
    this.playTone(980, 0.08, 'sine', 0.025, 0.06);
  }

  success() {
    this.playTone(523.25, 0.09, 'sine', 0.04);
    this.playTone(659.25, 0.09, 'sine', 0.04, 0.08);
    this.playTone(783.99, 0.16, 'sine', 0.045, 0.16);
  }

  error() {
    this.playTone(210, 0.12, 'sawtooth', 0.03);
    this.playTone(165, 0.16, 'sawtooth', 0.03, 0.1);
  }

  warningBeep() {
    this.playTone(880, 0.07, 'square', 0.022);
  }

  missionComplete() {
    this.playTone(523.25, 0.1, 'triangle', 0.045);
    this.playTone(659.25, 0.1, 'triangle', 0.045, 0.09);
    this.playTone(783.99, 0.12, 'triangle', 0.045, 0.18);
    this.playTone(1046.5, 0.25, 'triangle', 0.05, 0.28);
  }
}

export const soundEngine = new SoundEngine();
