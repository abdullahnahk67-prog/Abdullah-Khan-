import { ThemePreset } from '../types/reel';

const PRESET_CHORDS: Record<ThemePreset, number[]> = {
  amber: [220, 277.18, 329.63, 440],
  emerald: [196, 246.94, 293.66, 392],
  stone: [174.61, 220, 261.63, 349.23],
  slate: [246.94, 293.66, 369.99, 493.88],
  rose: [261.63, 329.63, 392, 523.25],
  indigo: [164.81, 207.65, 246.94, 329.63],
};

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private activeKey = '';

  public start(preset: ThemePreset, bpm = 96) {
    const key = `${preset}_${bpm}`;
    if (this.activeKey === key && this.timer !== null) return;
    this.stop();
    this.activeKey = key;

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      const notes = PRESET_CHORDS[preset] || PRESET_CHORDS.amber;
      let step = 0;
      const intervalMs = Math.max(280, Math.round((60 / bpm) * 1000));

      const playNote = () => {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const freq = notes[step % notes.length];
        step += 1;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.035, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.48);
      };

      playNote();
      this.timer = window.setInterval(playNote, intervalMs);
    } catch {
      // Audio playback blocked or unavailable in browser context
    }
  }

  public stop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.activeKey = '';
  }
}

export const soundEngine = new AmbientSoundEngine();
