import { Injectable, inject } from '@angular/core';
import { Progress } from './progress';

/** Short tones made in the browser, so there are no sound files to load. */
@Injectable({ providedIn: 'root' })
export class Sound {
  private readonly progress = inject(Progress);
  private audio?: AudioContext;

  tick() {
    this.tone(520, 0, 0.05, 'triangle', 0.06);
  }
  good() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.08, 0.35));
  }
  bad() {
    this.tone(196, 0, 0.22, 'triangle');
    this.tone(165, 0.12, 0.3, 'triangle');
  }
  ring(n: number) {
    this.tone(587 * Math.pow(1.19, n), 0, 0.5);
  }
  fill() {
    this.tone(392, 0, 0.2, 'triangle');
  }

  private tone(pitch: number, at = 0, length = 0.18, type: OscillatorType = 'sine', volume = 0.12) {
    if (!this.progress.save().sound) return;
    try {
      const audio = (this.audio ??= new AudioContext());
      if (audio.state === 'suspended') void audio.resume();
      const o = audio.createOscillator();
      const g = audio.createGain();
      const t = audio.currentTime + at;
      o.type = type;
      o.frequency.value = pitch;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(volume, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, t + length);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + length + 0.02);
    } catch {
      // No audio device: play on in silence.
    }
  }
}
