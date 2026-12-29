/**
 * VoiceSynth — Animal-Crossing-style voice blips per speaker plus per-floor ambient beds.
 * Fully procedural Web Audio: no audio files shipped.
 */
import type { FloorNumber } from '../types/game';

interface VoiceProfile {
  wave: OscillatorType;
  base: number;
  spread: number;
  rate: number; // blips per second
  gain: number;
  formant?: number;
}

const VOICES: Record<string, VoiceProfile> = {
  SYSTEM: { wave: 'square', base: 220, spread: 0.05, rate: 16, gain: 0.04, formant: 1800 },
  DONUT: { wave: 'triangle', base: 620, spread: 0.35, rate: 18, gain: 0.06, formant: 2600 },
  CARL: { wave: 'sawtooth', base: 150, spread: 0.18, rate: 12, gain: 0.04, formant: 900 },
  MORDECAI: { wave: 'sawtooth', base: 118, spread: 0.12, rate: 10, gain: 0.045, formant: 700 },
  ZEV: { wave: 'sine', base: 420, spread: 0.45, rate: 20, gain: 0.06, formant: 1400 },
  ODETTE: { wave: 'triangle', base: 300, spread: 0.25, rate: 13, gain: 0.05, formant: 1500 },
  KATIA: { wave: 'triangle', base: 330, spread: 0.15, rate: 12, gain: 0.05, formant: 1300 },
  DEFAULT: { wave: 'triangle', base: 260, spread: 0.2, rate: 14, gain: 0.045, formant: 1200 },
};

export function voiceKeyForSpeaker(speaker: string): string {
  const s = speaker.toUpperCase();
  if (s.includes('SYSTEM')) return 'SYSTEM';
  if (s.includes('DONUT')) return 'DONUT';
  if (s.includes('MORDECAI')) return 'MORDECAI';
  if (s.includes('ZEV')) return 'ZEV';
  if (s.includes('ODETTE')) return 'ODETTE';
  if (s.includes('KATIA')) return 'KATIA';
  if (s.includes('CARL')) return 'CARL';
  return 'DEFAULT';
}

class VoiceSynth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambient: { nodes: AudioNode[]; stoppers: (() => void)[]; floor: FloorNumber } | null = null;
  private activeTalk: number | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (m) {
      this.stopAmbient();
      this.stopTalking();
    }
  }

  /** Speak a line as a stream of pitched blips; vowels pitch up, punctuation pauses. */
  public speak(speaker: string, text: string, maxChars = 90): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    this.stopTalking();
    const v = VOICES[voiceKeyForSpeaker(speaker)];
    const chars = text.slice(0, maxChars);
    let i = 0;
    const tick = () => {
      if (i >= chars.length) {
        this.activeTalk = null;
        return;
      }
      const ch = chars[i++];
      let delay = 1000 / v.rate;
      if (/[.!?]/.test(ch)) delay *= 4;
      else if (/[,;:—-]/.test(ch)) delay *= 2;
      else if (/[a-z0-9]/i.test(ch) && i % 2 === 0) this.blip(v, ch);
      this.activeTalk = window.setTimeout(tick, delay);
    };
    tick();
  }

  public stopTalking(): void {
    if (this.activeTalk !== null) {
      clearTimeout(this.activeTalk);
      this.activeTalk = null;
    }
  }

  private blip(v: VoiceProfile, ch: string): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const vowel = /[aeiou]/i.test(ch);
    const code = ch.toLowerCase().charCodeAt(0);
    const f = v.base * (1 + (((code * 7) % 13) / 13 - 0.5) * v.spread) * (vowel ? 1.15 : 1);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    osc.type = v.wave;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.9, now + 0.06);
    bp.type = 'bandpass';
    bp.frequency.value = v.formant ?? 1200;
    bp.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(v.gain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.master!);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** Per-floor ambient bed. Idempotent: calling with the same floor is a no-op. */
  public playAmbient(floor: FloorNumber): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    if (this.ambient?.floor === floor) return;
    this.stopAmbient();

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, ctx.currentTime);
    out.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 2);
    out.connect(this.master);
    const nodes: AudioNode[] = [out];
    const stoppers: (() => void)[] = [];

    const drone = (freq: number, type: OscillatorType, gain: number, lfoRate = 0.1, lfoDepth = 0) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.value = gain;
      if (lfoDepth > 0) {
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.value = lfoRate;
        lg.gain.value = lfoDepth;
        lfo.connect(lg);
        lg.connect(g.gain);
        lfo.start();
        stoppers.push(() => lfo.stop());
      }
      o.connect(g);
      g.connect(out);
      o.start();
      stoppers.push(() => o.stop());
      nodes.push(o, g);
    };

    const noise = (filterType: BiquadFilterType, freq: number, gain: number, q = 0.7) => {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // brown-ish noise
        d[i] = last * 3.5;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(f);
      f.connect(g);
      g.connect(out);
      src.start();
      stoppers.push(() => src.stop());
      nodes.push(src, f, g);
    };

    switch (floor) {
      case 1:
        // Fluorescent hum (60 Hz + harmonic) and a damp dungeon rumble
        drone(60, 'sine', 0.05);
        drone(120, 'sine', 0.025, 0.3, 0.01);
        noise('lowpass', 180, 0.12);
        break;
      case 2:
        // Borough: distant traffic-like wash + uneasy minor drone
        noise('bandpass', 420, 0.08, 0.5);
        drone(73.4, 'triangle', 0.035, 0.07, 0.015);
        drone(87.3, 'triangle', 0.025, 0.05, 0.01);
        break;
      case 3:
        // Open sky: airy wind + shimmering fifth
        noise('highpass', 900, 0.05, 0.3);
        drone(110, 'sine', 0.03, 0.12, 0.015);
        drone(164.8, 'sine', 0.02, 0.17, 0.012);
        break;
      case 4: {
        // Subway: rail clatter rhythm + low motor
        drone(48, 'sawtooth', 0.02);
        noise('lowpass', 260, 0.1);
        const clack = window.setInterval(() => {
          if (!this.ctx || this.muted) return;
          const now = this.ctx.currentTime;
          for (const offs of [0, 0.14]) {
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'square';
            o.frequency.setValueAtTime(90, now + offs);
            o.frequency.exponentialRampToValueAtTime(40, now + offs + 0.05);
            g.gain.setValueAtTime(0.05, now + offs);
            g.gain.exponentialRampToValueAtTime(0.0001, now + offs + 0.06);
            o.connect(g);
            g.connect(out);
            o.start(now + offs);
            o.stop(now + offs + 0.07);
          }
        }, 900);
        stoppers.push(() => clearInterval(clack));
        break;
      }
    }

    this.ambient = { nodes, stoppers, floor };
  }

  public stopAmbient(): void {
    if (!this.ambient) return;
    for (const s of this.ambient.stoppers) {
      try {
        s();
      } catch {
        /* already stopped */
      }
    }
    for (const n of this.ambient.nodes) n.disconnect();
    this.ambient = null;
  }
}

export const voiceSynth = new VoiceSynth();
