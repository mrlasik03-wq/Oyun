/**
 * Peaceful, sparse felt-piano & warm analog-pad ambient background music engine
 * inspired by classic sandbox ambient soundtracks (e.g. C418).
 * Pure Web Audio API synthesis with a stereo hall convolver and warm tape delay.
 */

interface NoteEvent {
  /** Beat offset from section start */
  beat: number;
  /** MIDI note number */
  midi: number;
  /** Duration in seconds */
  duration: number;
  /** Soft velocity 0..1 */
  velocity: number;
  /** Stereo pan -0.5..0.5 */
  pan?: number;
}

interface PadEvent {
  beat: number;
  midis: number[];
  duration: number;
  gain: number;
}

interface Section {
  beatSeconds: number;
  totalBeats: number;
  pads: PadEvent[];
  notes: NoteEvent[];
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Peaceful F major / D minor atmospheric movements (with breathing space between phrases)
const SECTIONS: Section[] = [
  // Section 1: Slow rising intervals & warm Fmaj9 / Dm9 voicings
  {
    beatSeconds: 0.92,
    totalBeats: 28,
    pads: [
      { beat: 0, midis: [41, 48, 55, 57], duration: 7.4, gain: 0.042 }, // Fmaj9
      { beat: 8, midis: [38, 45, 52, 57], duration: 6.4, gain: 0.038 }, // Dm9
      { beat: 15, midis: [46, 53, 57, 60], duration: 6.4, gain: 0.04 }, // Bbmaj9
      { beat: 22, midis: [48, 55, 57, 62], duration: 5.5, gain: 0.036 }, // C6/9
    ],
    notes: [
      { beat: 0.5, midi: 57, duration: 3.4, velocity: 0.68, pan: -0.14 }, // A3
      { beat: 2.0, midi: 64, duration: 3.2, velocity: 0.62, pan: 0.12 },  // E4
      { beat: 3.5, midi: 65, duration: 3.8, velocity: 0.72, pan: 0.05 },  // F4
      { beat: 5.5, midi: 72, duration: 4.2, velocity: 0.58, pan: 0.2 },   // C5

      { beat: 8.5, midi: 69, duration: 3.2, velocity: 0.65, pan: -0.1 },  // A4
      { beat: 10.0, midi: 67, duration: 3.0, velocity: 0.56, pan: 0.15 }, // G4
      { beat: 11.5, midi: 64, duration: 3.6, velocity: 0.6, pan: -0.05 }, // E4
      { beat: 13.0, midi: 62, duration: 3.8, velocity: 0.64, pan: -0.18 },// D4

      { beat: 15.5, midi: 58, duration: 3.5, velocity: 0.62, pan: -0.2 }, // Bb3
      { beat: 17.0, midi: 65, duration: 3.2, velocity: 0.66, pan: 0.08 }, // F4
      { beat: 18.5, midi: 69, duration: 3.5, velocity: 0.68, pan: 0.16 }, // A4
      { beat: 20.0, midi: 67, duration: 3.4, velocity: 0.54, pan: 0.02 }, // G4

      { beat: 22.5, midi: 60, duration: 3.8, velocity: 0.6, pan: -0.12 }, // C4
      { beat: 24.0, midi: 67, duration: 3.8, velocity: 0.58, pan: 0.14 }, // G4
      { beat: 25.5, midi: 65, duration: 4.2, velocity: 0.54, pan: 0.04 }, // F4
    ],
  },

  // Section 2: Gentle rocking arpeggio motifs with quiet breathing gaps
  {
    beatSeconds: 0.86,
    totalBeats: 28,
    pads: [
      { beat: 0, midis: [38, 50, 57, 60], duration: 7.0, gain: 0.036 },  // Dm7
      { beat: 8, midis: [46, 53, 60, 62], duration: 6.2, gain: 0.038 },  // Bb6/9
      { beat: 15, midis: [41, 48, 57, 64], duration: 6.2, gain: 0.04 },  // Fmaj7
      { beat: 22, midis: [45, 52, 57, 60], duration: 5.8, gain: 0.034 }, // Am7
    ],
    notes: [
      { beat: 0.5, midi: 62, duration: 2.8, velocity: 0.64, pan: -0.12 }, // D4
      { beat: 1.5, midi: 69, duration: 2.8, velocity: 0.58, pan: 0.12 },  // A4
      { beat: 2.5, midi: 76, duration: 3.4, velocity: 0.52, pan: 0.24 },  // E5
      { beat: 3.75, midi: 74, duration: 3.0, velocity: 0.5, pan: 0.16 },  // D5
      { beat: 5.0, midi: 69, duration: 3.6, velocity: 0.6, pan: 0.02 },   // A4

      { beat: 8.5, midi: 58, duration: 3.0, velocity: 0.62, pan: -0.18 }, // Bb3
      { beat: 9.5, midi: 65, duration: 2.8, velocity: 0.6, pan: -0.04 },  // F4
      { beat: 10.5, midi: 72, duration: 3.4, velocity: 0.56, pan: 0.18 }, // C5
      { beat: 11.75, midi: 69, duration: 3.4, velocity: 0.54, pan: 0.08 },// A4

      { beat: 15.5, midi: 60, duration: 3.2, velocity: 0.6, pan: -0.14 }, // C4
      { beat: 16.5, midi: 65, duration: 3.0, velocity: 0.66, pan: 0.04 }, // F4
      { beat: 17.5, midi: 69, duration: 3.2, velocity: 0.62, pan: 0.14 }, // A4
      { beat: 18.75, midi: 72, duration: 3.8, velocity: 0.58, pan: 0.2 }, // C5
      { beat: 20.25, midi: 76, duration: 3.8, velocity: 0.48, pan: 0.26 },// E5

      { beat: 22.5, midi: 64, duration: 3.6, velocity: 0.58, pan: -0.08 },// E4
      { beat: 24.0, midi: 69, duration: 4.0, velocity: 0.54, pan: 0.1 },  // A4
      { beat: 25.5, midi: 67, duration: 4.2, velocity: 0.5, pan: 0.0 },   // G4
    ],
  },

  // Section 3: Sparse dreamy high droplets & warm deep bass
  {
    beatSeconds: 0.96,
    totalBeats: 24,
    pads: [
      { beat: 0, midis: [46, 53, 57], duration: 7.2, gain: 0.04 },       // Bbmaj7
      { beat: 8, midis: [48, 55, 62], duration: 7.2, gain: 0.038 },      // Csus2
      { beat: 16, midis: [41, 48, 57, 60], duration: 7.8, gain: 0.042 }, // Fmaj7
    ],
    notes: [
      { beat: 0.25, midi: 46, duration: 4.2, velocity: 0.66, pan: -0.22 }, // Bb2
      { beat: 1.5, midi: 77, duration: 3.2, velocity: 0.46, pan: 0.22 },   // F5
      { beat: 3.0, midi: 76, duration: 3.4, velocity: 0.48, pan: 0.18 },   // E5
      { beat: 5.0, midi: 72, duration: 3.8, velocity: 0.54, pan: 0.1 },    // C5

      { beat: 8.25, midi: 48, duration: 4.2, velocity: 0.64, pan: -0.18 }, // C3
      { beat: 9.75, midi: 74, duration: 3.2, velocity: 0.5, pan: 0.16 },   // D5
      { beat: 11.25, midi: 72, duration: 3.4, velocity: 0.52, pan: 0.08 }, // C5
      { beat: 13.0, midi: 67, duration: 3.8, velocity: 0.56, pan: -0.05 }, // G4

      { beat: 16.25, midi: 41, duration: 4.6, velocity: 0.68, pan: -0.2 }, // F2
      { beat: 17.5, midi: 65, duration: 3.6, velocity: 0.6, pan: 0.04 },   // F4
      { beat: 19.0, midi: 69, duration: 3.8, velocity: 0.58, pan: 0.14 },  // A4
      { beat: 21.0, midi: 72, duration: 4.4, velocity: 0.52, pan: 0.2 },   // C5
    ],
  },

  // Section 4: Gentle resolving chords with wide serene pauses
  {
    beatSeconds: 0.94,
    totalBeats: 24,
    pads: [
      { beat: 0, midis: [43, 50, 57, 62], duration: 6.4, gain: 0.036 },  // Gm9
      { beat: 7, midis: [48, 55, 60, 64], duration: 6.4, gain: 0.036 },  // Cmaj7
      { beat: 14, midis: [41, 48, 57, 64], duration: 9.0, gain: 0.042 }, // Fmaj7 home
    ],
    notes: [
      { beat: 0.5, midi: 62, duration: 3.2, velocity: 0.62, pan: -0.1 },  // D4
      { beat: 0.55, midi: 69, duration: 3.4, velocity: 0.56, pan: 0.1 },  // A4
      { beat: 2.5, midi: 70, duration: 3.6, velocity: 0.54, pan: 0.16 },  // Bb4
      { beat: 4.5, midi: 69, duration: 3.8, velocity: 0.58, pan: 0.08 },  // A4

      { beat: 7.5, midi: 60, duration: 3.4, velocity: 0.6, pan: -0.14 },  // C4
      { beat: 7.55, midi: 67, duration: 3.4, velocity: 0.55, pan: 0.12 }, // G4
      { beat: 9.5, midi: 64, duration: 3.8, velocity: 0.56, pan: 0.02 },  // E4
      { beat: 11.5, midi: 67, duration: 3.6, velocity: 0.52, pan: 0.14 }, // G4

      { beat: 14.5, midi: 53, duration: 4.8, velocity: 0.64, pan: -0.16 },// F3
      { beat: 15.25, midi: 60, duration: 4.5, velocity: 0.58, pan: -0.04 },// C4
      { beat: 16.0, midi: 69, duration: 4.8, velocity: 0.62, pan: 0.12 }, // A4
      { beat: 18.5, midi: 65, duration: 5.2, velocity: 0.56, pan: 0.02 }, // F4
    ],
  },
];

const MASTER_MUSIC_GAIN = 0.27;
const SCHEDULER_INTERVAL_MS = 220;
const SCHEDULE_AHEAD_SECONDS = 0.85;

class AmbientMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private softHammerBuffer: AudioBuffer | null = null;

  private shouldPlay = false;
  private isUnlocked = false;
  private timerId: number | null = null;

  private currentSectionIdx = 0;
  private sectionStartTime = 0;
  private nextPadIndex = 0;
  private nextNoteIndex = 0;
  private transposeSemitones = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.isUnlocked = true;
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        if (this.shouldPlay) {
          this.ensureStarted();
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });

      document.addEventListener('visibilitychange', () => {
        if (!this.ctx || !this.masterGain) return;
        const now = this.ctx.currentTime;
        if (document.visibilityState === 'hidden') {
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setTargetAtTime(0.0001, now, 0.35);
        } else if (this.shouldPlay) {
          void this.ctx.resume().catch(() => {});
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setTargetAtTime(MASTER_MUSIC_GAIN, now, 0.9);
          // Resync timeline if backgrounded long enough to drift
          if (now > this.sectionStartTime + 35) {
            this.sectionStartTime = now + 0.15;
            this.nextPadIndex = 0;
            this.nextNoteIndex = 0;
          }
        }
      });
    }
  }

  public setEnabled(enabled: boolean): void {
    this.shouldPlay = enabled;

    if (!enabled) {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
      }
      this.stopScheduler();
      return;
    }

    if (this.isUnlocked) {
      this.ensureStarted();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;

    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;

    const ctx = new AudioContextCtor();
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-18, ctx.currentTime);
    compressor.knee.setValueAtTime(16, ctx.currentTime);
    compressor.ratio.setValueAtTime(2.5, ctx.currentTime);
    compressor.attack.setValueAtTime(0.04, ctx.currentTime);
    compressor.release.setValueAtTime(0.3, ctx.currentTime);

    const dryBus = ctx.createGain();
    dryBus.gain.setValueAtTime(0.62, ctx.currentTime);

    const wetBus = ctx.createGain();
    wetBus.gain.setValueAtTime(0.58, ctx.currentTime);

    const reverb = ctx.createConvolver();
    reverb.buffer = this.createWarmHallImpulse(ctx, 2.2);

    // Gentle stereo echo feeding the reverb for deep dreamy space
    const delayLeft = ctx.createDelay(1.0);
    delayLeft.delayTime.setValueAtTime(0.39, ctx.currentTime);
    const delayRight = ctx.createDelay(1.0);
    delayRight.delayTime.setValueAtTime(0.56, ctx.currentTime);

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(980, ctx.currentTime);

    const delayReturn = ctx.createGain();
    delayReturn.gain.setValueAtTime(0.2, ctx.currentTime);

    dryBus.connect(compressor);
    wetBus.connect(reverb);
    wetBus.connect(delayLeft);
    delayLeft.connect(delayRight);
    delayRight.connect(delayFilter);
    delayFilter.connect(delayReturn);
    delayReturn.connect(reverb);

    reverb.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.dryBus = dryBus;
    this.wetBus = wetBus;
    this.reverbNode = reverb;
    this.softHammerBuffer = this.createHammerNoiseBuffer(ctx);
    return ctx;
  }

  private createWarmHallImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      let lp2 = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        // Smooth fade-in of early reflections + silky exponential decay
        const envelope = Math.min(1, i / (ctx.sampleRate * 0.035)) * Math.pow(1 - t, 2.75);
        const white = Math.random() * 2 - 1;
        // Two-pole lowpass smoothing to keep reverb lush and free of metallic harshness
        lp = lp + 0.14 * (white - lp);
        lp2 = lp2 + 0.18 * (lp - lp2);
        data[i] = lp2 * envelope * 1.45;
      }
    }
    return buffer;
  }

  private createHammerNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.04);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, 2.2);
      const white = Math.random() * 2 - 1;
      smooth = smooth + 0.16 * (white - smooth);
      data[i] = smooth * env;
    }
    return buffer;
  }

  private ensureStarted(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(MASTER_MUSIC_GAIN, now, 1.15);

    if (this.timerId === null) {
      if (this.sectionStartTime === 0 || now - this.sectionStartTime > 32) {
        this.sectionStartTime = now + 0.15;
        this.nextPadIndex = 0;
        this.nextNoteIndex = 0;
      }
      this.tickScheduler();
      this.timerId = window.setInterval(() => {
        this.tickScheduler();
      }, SCHEDULER_INTERVAL_MS);
    }
  }

  private stopScheduler(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private tickScheduler(): void {
    if (!this.shouldPlay || !this.ctx) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

    const now = this.ctx.currentTime;
    const horizon = now + SCHEDULE_AHEAD_SECONDS;

    // Catch up cleanly if the tab was paused for a while
    const currentSection = SECTIONS[this.currentSectionIdx];
    const currentSectionEnd =
      this.sectionStartTime + currentSection.totalBeats * currentSection.beatSeconds;
    if (now > currentSectionEnd + 2.0) {
      this.advanceSection(now + 0.15);
    }

    // Schedule upcoming pads and notes within lookahead window
    for (let guard = 0; guard < 2; guard++) {
      const section = SECTIONS[this.currentSectionIdx];
      const sectionEnd = this.sectionStartTime + section.totalBeats * section.beatSeconds;

      while (this.nextPadIndex < section.pads.length) {
        const pad = section.pads[this.nextPadIndex];
        const eventTime = this.sectionStartTime + pad.beat * section.beatSeconds;
        if (eventTime > horizon) break;
        if (eventTime >= now - 0.05) {
          this.triggerWarmPad(
            pad.midis.map((m) => m + this.transposeSemitones),
            Math.max(eventTime, now),
            pad.duration,
            pad.gain
          );
        }
        this.nextPadIndex++;
      }

      while (this.nextNoteIndex < section.notes.length) {
        const note = section.notes[this.nextNoteIndex];
        const eventTime = this.sectionStartTime + note.beat * section.beatSeconds;
        if (eventTime > horizon) break;
        if (eventTime >= now - 0.05) {
          const microTiming = (Math.random() - 0.5) * 0.022;
          const velJitter = note.velocity * (0.92 + Math.random() * 0.14);
          this.triggerFeltPianoNote(
            note.midi + this.transposeSemitones,
            Math.max(now, eventTime + microTiming),
            note.duration,
            velJitter,
            note.pan ?? 0
          );
        }
        this.nextNoteIndex++;
      }

      if (sectionEnd <= horizon) {
        this.advanceSection(sectionEnd);
      } else {
        break;
      }
    }
  }

  private advanceSection(nextStartTime: number): void {
    this.currentSectionIdx = (this.currentSectionIdx + 1) % SECTIONS.length;
    // Gently alternate between F major (0) and G major (+2) on full cycles for freshness
    if (this.currentSectionIdx === 0) {
      this.transposeSemitones = this.transposeSemitones === 0 ? 2 : 0;
    }
    this.sectionStartTime = nextStartTime;
    this.nextPadIndex = 0;
    this.nextNoteIndex = 0;
  }

  private triggerFeltPianoNote(
    midi: number,
    startTime: number,
    duration: number,
    velocity: number,
    pan: number
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.wetBus) return;

    const freq = midiToFreq(midi);
    const detuneCents = (Math.random() - 0.5) * 4.5;

    // Warm body voice: fundamental sine + soft triangle + gentle 2nd harmonic
    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(freq, startTime);
    bodyOsc.detune.setValueAtTime(detuneCents, startTime);

    const pureOsc = ctx.createOscillator();
    pureOsc.type = 'sine';
    pureOsc.frequency.setValueAtTime(freq, startTime);
    pureOsc.detune.setValueAtTime(-detuneCents * 0.5, startTime);

    const overtoneOsc = ctx.createOscillator();
    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(freq * 2, startTime);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.45, startTime);

    const pureGain = ctx.createGain();
    pureGain.gain.setValueAtTime(0.65, startTime);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.14 * velocity, startTime);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, startTime + Math.min(0.85, duration * 0.35));

    // Dynamic lowpass simulates felt hammer brightening slightly on strike, then warming
    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    const peakCutoff = Math.min(2100, Math.max(580, freq * (2.6 + velocity * 1.4)));
    const settleCutoff = Math.min(720, Math.max(280, freq * 1.45));
    toneFilter.frequency.setValueAtTime(peakCutoff, startTime);
    toneFilter.frequency.exponentialRampToValueAtTime(settleCutoff, startTime + 0.42);
    toneFilter.Q.setValueAtTime(0.6, startTime);

    const ampGain = ctx.createGain();
    const peakAmp = 0.24 * velocity;
    ampGain.gain.setValueAtTime(0.0001, startTime);
    ampGain.gain.linearRampToValueAtTime(peakAmp, startTime + 0.016);
    ampGain.gain.exponentialRampToValueAtTime(peakAmp * 0.32, startTime + duration * 0.36);
    ampGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    bodyOsc.connect(bodyGain);
    pureOsc.connect(pureGain);
    overtoneOsc.connect(overtoneGain);

    bodyGain.connect(toneFilter);
    pureGain.connect(toneFilter);
    overtoneGain.connect(toneFilter);

    // Subtle felt hammer puff for tactile warmth
    if (this.softHammerBuffer) {
      const hammer = ctx.createBufferSource();
      hammer.buffer = this.softHammerBuffer;
      const hammerFilter = ctx.createBiquadFilter();
      hammerFilter.type = 'bandpass';
      hammerFilter.frequency.setValueAtTime(Math.min(950, Math.max(260, freq * 1.3)), startTime);
      hammerFilter.Q.setValueAtTime(1.1, startTime);
      const hammerGain = ctx.createGain();
      hammerGain.gain.setValueAtTime(0.028 * velocity, startTime);
      hammer.connect(hammerFilter);
      hammerFilter.connect(hammerGain);
      hammerGain.connect(ampGain);
      hammer.start(startTime);
    }

    toneFilter.connect(ampGain);

    const drySend = ctx.createGain();
    drySend.gain.setValueAtTime(0.76, startTime);
    const wetSend = ctx.createGain();
    wetSend.gain.setValueAtTime(0.68, startTime);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.5, Math.min(0.5, pan)), startTime);
      ampGain.connect(panner);
      panner.connect(drySend);
      panner.connect(wetSend);
    } else {
      ampGain.connect(drySend);
      ampGain.connect(wetSend);
    }

    drySend.connect(this.dryBus);
    wetSend.connect(this.wetBus);

    const stopAt = startTime + duration + 0.05;
    bodyOsc.start(startTime);
    pureOsc.start(startTime);
    overtoneOsc.start(startTime);
    bodyOsc.stop(stopAt);
    pureOsc.stop(stopAt);
    overtoneOsc.stop(stopAt);
  }

  private triggerWarmPad(
    midis: number[],
    startTime: number,
    duration: number,
    peakGain: number
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.wetBus) return;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, startTime);
    filter.frequency.linearRampToValueAtTime(520, startTime + duration * 0.45);
    filter.frequency.linearRampToValueAtTime(290, startTime + duration);
    filter.Q.setValueAtTime(0.5, startTime);

    const padAmp = ctx.createGain();
    padAmp.gain.setValueAtTime(0.0001, startTime);
    padAmp.gain.linearRampToValueAtTime(peakGain, startTime + duration * 0.34);
    padAmp.gain.linearRampToValueAtTime(peakGain * 0.8, startTime + duration * 0.65);
    padAmp.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    filter.connect(padAmp);

    const drySend = ctx.createGain();
    drySend.gain.setValueAtTime(0.35, startTime);
    const wetSend = ctx.createGain();
    wetSend.gain.setValueAtTime(0.85, startTime);
    padAmp.connect(drySend);
    padAmp.connect(wetSend);
    drySend.connect(this.dryBus);
    wetSend.connect(this.wetBus);

    const stopAt = startTime + duration + 0.08;
    for (let i = 0; i < midis.length; i++) {
      const freq = midiToFreq(midis[i]);
      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.setValueAtTime(freq, startTime);
      oscA.detune.setValueAtTime(-4.5, startTime);

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(freq, startTime);
      oscB.detune.setValueAtTime(4.5, startTime);

      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(1 / Math.max(2, midis.length), startTime);

      oscA.connect(voiceGain);
      oscB.connect(voiceGain);
      voiceGain.connect(filter);

      oscA.start(startTime);
      oscB.start(startTime);
      oscA.stop(stopAt);
      oscB.stop(stopAt);
    }
  }
}

let engineInstance: AmbientMusicEngine | null = null;

function getEngine(): AmbientMusicEngine {
  if (!engineInstance) {
    engineInstance = new AmbientMusicEngine();
  }
  return engineInstance;
}

export function syncAmbientMusic(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  getEngine().setEnabled(enabled);
}
