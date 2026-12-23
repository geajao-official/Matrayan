export type MusicTrackId = 'calm-piano' | 'lofi-study' | 'soft-rain' | 'zen-chimes';

export interface MusicTrackMeta {
  id: MusicTrackId;
  label: string;
  description: string;
}

export const MUSIC_TRACKS: MusicTrackMeta[] = [
  { id: 'calm-piano', label: 'Soft Pad', description: 'Warm slow ambient chords' },
  { id: 'lofi-study', label: 'Study Hum', description: 'Mellow low-pass drone' },
  { id: 'soft-rain', label: 'Light Rain', description: 'Gentle classroom rain noise' },
  { id: 'zen-chimes', label: 'Zen Chimes', description: 'Calm spaced pentatonic tones' },
];

const STORAGE_KEY_MUSIC = 'matrayan_board_bg_music_v1';

export interface MusicSettings {
  enabled: boolean;
  track: MusicTrackId;
  volume: number; // 0..1
}

class ClassroomMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private stopFns: Array<() => void> = [];
  private timerId: number | null = null;
  private isPlaying = false;
  private settings: MusicSettings = {
    enabled: false,
    track: 'calm-piano',
    volume: 0.35,
  };

  constructor() {
    this.settings = this.loadSettings();
  }

  private loadSettings(): MusicSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_MUSIC);
      if (raw) {
        const parsed = JSON.parse(raw);
        const track: MusicTrackId =
          parsed?.track === 'calm-piano' ||
          parsed?.track === 'lofi-study' ||
          parsed?.track === 'soft-rain' ||
          parsed?.track === 'zen-chimes'
            ? parsed.track
            : 'calm-piano';
        const volume = Math.max(0, Math.min(1, Number(parsed?.volume ?? 0.35)));
        return { enabled: Boolean(parsed?.enabled), track, volume };
      }
    } catch {
      // ignore
    }
    return { enabled: false, track: 'calm-piano', volume: 0.35 };
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY_MUSIC, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
  }

  getSettings(): MusicSettings {
    return { ...this.settings };
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private clearActiveNodes() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    while (this.stopFns.length > 0) {
      const fn = this.stopFns.pop();
      try {
        fn?.();
      } catch {
        // ignore
      }
    }
  }

  private startTrack(track: MusicTrackId) {
    this.clearActiveNodes();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.settings.volume * 0.28, now, 0.45);

    if (track === 'soft-rain') {
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.08) * 0.55;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 950;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.08;
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      src.connect(filter);
      filter.connect(this.masterGain);
      src.start();

      this.stopFns.push(() => {
        src.stop();
        src.disconnect();
        lfo.stop();
        lfo.disconnect();
        filter.disconnect();
      });
      return;
    }

    if (track === 'lofi-study') {
      const freqs = [110, 164.81, 220, 261.63]; // Am7 calm drone
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.connect(this.masterGain);

      const oscs = freqs.map((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.value = f;
        osc.detune.value = (i - 1.5) * 4;
        g.gain.value = 0.16 / freqs.length * 2.5;
        osc.connect(g);
        g.connect(filter);
        osc.start();
        return { osc, g };
      });

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.11;
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      this.stopFns.push(() => {
        oscs.forEach(({ osc, g }) => {
          osc.stop();
          osc.disconnect();
          g.disconnect();
        });
        lfo.stop();
        lfo.disconnect();
        filter.disconnect();
      });
      return;
    }

    if (track === 'zen-chimes') {
      const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
      const playNote = () => {
        if (!this.ctx || !this.masterGain) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = scale[Math.floor(Math.random() * scale.length)];
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.32, t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 3.8);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 4.0);
      };
      playNote();
      this.timerId = window.setInterval(playNote, 2900);
      return;
    }

    // calm-piano: warm cycling triad pads
    const chords = [
      [261.63, 329.63, 392.0], // C
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
      [196.0, 246.94, 293.66], // G
    ];
    let chordIdx = 0;
    const playChord = () => {
      if (!this.ctx || !this.masterGain) return;
      const t = this.ctx.currentTime;
      const chord = chords[chordIdx % chords.length];
      chordIdx++;
      chord.forEach((f) => {
        const osc = this.ctx!.createOscillator();
        const filter = this.ctx!.createBiquadFilter();
        const g = this.ctx!.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f;
        filter.type = 'lowpass';
        filter.frequency.value = 620;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 1.2);
        g.gain.linearRampToValueAtTime(0.0001, t + 5.2);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 5.4);
      });
    };
    playChord();
    this.timerId = window.setInterval(playChord, 5000);
  }

  setEnabled(enabled: boolean): MusicSettings {
    this.settings.enabled = enabled;
    this.persist();
    if (enabled) {
      this.isPlaying = true;
      this.startTrack(this.settings.track);
    } else {
      this.isPlaying = false;
      if (this.ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      }
      window.setTimeout(() => {
        if (!this.isPlaying) this.clearActiveNodes();
      }, 320);
    }
    return this.getSettings();
  }

  setTrack(track: MusicTrackId): MusicSettings {
    this.settings.track = track;
    this.persist();
    if (this.settings.enabled) {
      this.isPlaying = true;
      this.startTrack(track);
    }
    return this.getSettings();
  }

  setVolume(volume: number): MusicSettings {
    this.settings.volume = Math.max(0, Math.min(1, volume));
    this.persist();
    if (this.ctx && this.masterGain && this.settings.enabled) {
      this.masterGain.gain.setTargetAtTime(this.settings.volume * 0.28, this.ctx.currentTime, 0.12);
    }
    return this.getSettings();
  }
}

export const classroomMusic = new ClassroomMusicEngine();
