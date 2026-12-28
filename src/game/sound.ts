let audioCtx: AudioContext | null = null;
let pinkNoiseBuffer: AudioBuffer | null = null;
let softAirBuffer: AudioBuffer | null = null;

const CRACK_SAMPLE_COUNT = 5;
const WRONG_SAMPLE_INDEX = 5;

const SAMPLE_URLS = [
  '/assets/sounds/crack-1.wav',
  '/assets/sounds/crack-2.wav',
  '/assets/sounds/crack-3.wav',
  '/assets/sounds/crack-4.wav',
  '/assets/sounds/crack-5.wav',
  '/assets/sounds/wrong-tok.wav',
];

const sampleRawPromises: Array<Promise<ArrayBuffer | null> | null> = SAMPLE_URLS.map(() => null);
const sampleDecodedBuffers: Array<AudioBuffer | null> = SAMPLE_URLS.map(() => null);
const sampleDecodePromises: Array<Promise<AudioBuffer | null> | null> = SAMPLE_URLS.map(() => null);

function fetchSampleRaw(index: number): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return Promise.resolve(null);
  }
  if (!sampleRawPromises[index]) {
    sampleRawPromises[index] = fetch(SAMPLE_URLS[index])
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null);
  }
  return sampleRawPromises[index] as Promise<ArrayBuffer | null>;
}

function decodeSampleBuffer(ctx: AudioContext, index: number): Promise<AudioBuffer | null> {
  if (sampleDecodedBuffers[index]) {
    return Promise.resolve(sampleDecodedBuffers[index]);
  }
  if (!sampleDecodePromises[index]) {
    sampleDecodePromises[index] = fetchSampleRaw(index).then(async (raw) => {
      if (!raw) return null;
      try {
        const decoded = await ctx.decodeAudioData(raw.slice(0));
        sampleDecodedBuffers[index] = decoded;
        return decoded;
      } catch {
        return null;
      }
    });
  }
  return sampleDecodePromises[index] as Promise<AudioBuffer | null>;
}

if (typeof window !== 'undefined') {
  for (let i = 0; i < SAMPLE_URLS.length; i++) {
    void fetchSampleRaw(i);
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
    for (let i = 0; i < SAMPLE_URLS.length; i++) {
      void decodeSampleBuffer(audioCtx, i);
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (pinkNoiseBuffer && pinkNoiseBuffer.sampleRate === ctx.sampleRate) {
    return pinkNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  pinkNoiseBuffer = buffer;
  return buffer;
}

function getSoftAirBuffer(ctx: AudioContext): AudioBuffer {
  if (softAirBuffer && softAirBuffer.sampleRate === ctx.sampleRate) {
    return softAirBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.35);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.03 * white) / 1.03;
    data[i] = last * 2.2;
  }
  softAirBuffer = buffer;
  return buffer;
}

function playAsmrGrain(
  duration: number,
  freqStart: number,
  freqEnd: number,
  q: number,
  gainPeak: number,
  delay = 0,
  filterType: BiquadFilterType = 'bandpass',
  pan = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;

  const source = ctx.createBufferSource();
  source.buffer = getPinkNoiseBuffer(ctx);
  const offset = Math.random() * 0.35;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.setValueAtTime(q, start);
  filter.frequency.setValueAtTime(freqStart, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), start + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + Math.min(0.004, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  source.connect(filter);
  filter.connect(gain);

  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.6, Math.min(0.6, pan)), start);
    gain.connect(panner);
    panner.connect(ctx.destination);
  } else {
    gain.connect(ctx.destination);
  }

  source.start(start, offset, duration + 0.02);
}

function playDampedThud(
  freqStart: number,
  freqEnd: number,
  duration: number,
  gainPeak: number,
  delay = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freqStart, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.01);
}

/**
 * Plays a warm, squishy, low-passed jelly bloop with a rounded attack and gentle pitch wobble.
 */
function playJellyBloop(
  fStart: number,
  fPeak: number,
  fEnd: number,
  duration: number,
  gainPeak: number,
  delay = 0,
  pan = 0,
  cutoff = 620
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(fStart, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(45, fPeak), start + duration * 0.36);
  osc.frequency.exponentialRampToValueAtTime(Math.max(45, fEnd), start + duration);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + Math.min(0.015, duration * 0.22));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(filter);
  filter.connect(gain);

  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.5, Math.min(0.5, pan)), start);
    gain.connect(panner);
    panner.connect(ctx.destination);
  } else {
    gain.connect(ctx.destination);
  }

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/**
 * Ultra-soft muffled cushion air puff underneath jelly/sand releases.
 */
function playSoftCushionPuff(duration: number, cutoff: number, gainPeak: number, delay = 0, pan = 0): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;

  const source = ctx.createBufferSource();
  source.buffer = getSoftAirBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + Math.min(0.014, duration * 0.3));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  source.connect(filter);
  filter.connect(gain);

  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.4, Math.min(0.4, pan)), start);
    gain.connect(panner);
    panner.connect(ctx.destination);
  } else {
    gain.connect(ctx.destination);
  }

  source.start(start, Math.random() * 0.15, duration + 0.02);
}

let lastFillVariant = -1;
let lastClueVariant = -1;

function pickNextVariant(count: number, last: number): number {
  if (count <= 1) return 0;
  let next = Math.floor(Math.random() * count);
  if (next === last) {
    next = (next + 1 + Math.floor(Math.random() * (count - 1))) % count;
  }
  return next;
}

function playFallbackSnap(pan: number): void {
  const v = 0.94 + Math.random() * 0.12;
  playDampedThud(145 * v, 68, 0.026, 0.145, 0);
  playAsmrGrain(0.018, 1850 * v, 980, 1.9, 0.15, 0, 'bandpass', pan);
}

function scheduleAudioBuffer(
  ctx: AudioContext,
  buffer: AudioBuffer,
  gainPeak: number,
  playbackRate: number,
  delay: number,
  pan: number,
  lowpassHz: number
): void {
  const start = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.setValueAtTime(playbackRate, start);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(lowpassHz, start);
  filter.Q.setValueAtTime(0.55, start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.004);

  source.connect(filter);
  filter.connect(gain);

  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.5, Math.min(0.5, pan)), start);
    gain.connect(panner);
    panner.connect(ctx.destination);
  } else {
    gain.connect(ctx.destination);
  }

  source.start(start);
}

function playCrackSample(
  variant: number,
  gainPeak: number,
  playbackRate: number,
  delay: number,
  pan: number,
  lowpassHz: number
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const buffer = sampleDecodedBuffers[variant];
  if (buffer) {
    scheduleAudioBuffer(ctx, buffer, gainPeak, playbackRate, delay, pan, lowpassHz);
    return;
  }

  void decodeSampleBuffer(ctx, variant).then((decoded) => {
    if (decoded) {
      scheduleAudioBuffer(ctx, decoded, gainPeak, playbackRate, delay, pan, lowpassHz);
    } else {
      playFallbackSnap(pan);
    }
  });
}

/**
 * Chocolate block placement: plays one of the 5 trimmed real snap recordings softly.
 */
export function playFillSound(muted: boolean): void {
  if (muted) return;
  const variant = pickNextVariant(CRACK_SAMPLE_COUNT, lastFillVariant);
  lastFillVariant = variant;

  const rate = 0.96 + Math.random() * 0.07;
  const pan = (Math.random() - 0.5) * 0.24;
  playCrackSample(variant, 0.21, rate, 0, pan, 3600);
}

/**
 * Soft ASMR wooden/paper brush tap for flagging.
 */
export function playFlagSound(muted: boolean): void {
  if (muted) return;
  const v = 0.94 + Math.random() * 0.12;
  playAsmrGrain(0.026, 860 * v, 480, 1.2, 0.095, 0, 'bandpass', (Math.random() - 0.5) * 0.2);
}

/**
 * Soft wooden/pillowy "tok" recording on clicking a wrong block.
 */
export function playWrongSound(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const buffer = sampleDecodedBuffers[WRONG_SAMPLE_INDEX];
  if (buffer) {
    scheduleAudioBuffer(ctx, buffer, 0.26, 1.0, 0, 0, 5200);
    return;
  }

  void decodeSampleBuffer(ctx, WRONG_SAMPLE_INDEX).then((decoded) => {
    if (decoded) {
      scheduleAudioBuffer(ctx, decoded, 0.26, 1.0, 0, 0, 5200);
    } else {
      playJellyBloop(118, 96, 74, 0.125, 0.17, 0, 0, 340);
      playSoftCushionPuff(0.09, 260, 0.095, 0, 0);
    }
  });
}

/**
 * Organic descending defeat sound using the real recorded wrong-tok.wav sample
 * at stepping-down playback rates (no synthetic oscillator buzz).
 */
export function playGameOverSound(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const playHits = (buffer: AudioBuffer) => {
    scheduleAudioBuffer(ctx, buffer, 0.25, 0.90, 0.0, -0.08, 2200);
    scheduleAudioBuffer(ctx, buffer, 0.27, 0.72, 0.17, 0.04, 1450);
    scheduleAudioBuffer(ctx, buffer, 0.30, 0.56, 0.36, 0.0, 920);
  };

  const buffer = sampleDecodedBuffers[WRONG_SAMPLE_INDEX];
  if (buffer) {
    playHits(buffer);
    return;
  }

  void decodeSampleBuffer(ctx, WRONG_SAMPLE_INDEX).then((decoded) => {
    if (decoded) {
      playHits(decoded);
    } else {
      playSoftCushionPuff(0.14, 240, 0.12, 0, 0);
      playSoftCushionPuff(0.18, 170, 0.14, 0.18, 0);
    }
  });
}

/**
 * Relaxing cascading warm jelly bubbles when completing a board.
 */
export function playWinSound(muted: boolean): void {
  if (muted) return;
  const bubbleFreqs = [175, 205, 190, 235, 220, 265, 250, 295];
  bubbleFreqs.forEach((base, idx) => {
    const delay = 0.02 + idx * 0.058;
    const pan = (idx % 2 === 0 ? -1 : 1) * (0.12 + (idx / bubbleFreqs.length) * 0.2);
    const peak = 0.11 * (1 - idx / 12);
    playJellyBloop(base * 0.85, base * 1.28, base, 0.115, peak, delay, pan, 600);
  });
}

/**
 * Candy cracking completion: plays one of the 5 trimmed real crack recordings
 * slightly fuller & lower-pitched so the candy shatter stands out cleanly.
 */
export function playClueDoneSound(muted: boolean): void {
  if (muted) return;
  let variant = pickNextVariant(CRACK_SAMPLE_COUNT, lastClueVariant);
  if (variant === lastFillVariant) {
    variant = (variant + 1) % CRACK_SAMPLE_COUNT;
  }
  lastClueVariant = variant;

  const rate = 0.89 + Math.random() * 0.07;
  const pan = (Math.random() - 0.5) * 0.22;
  playCrackSample(variant, 0.26, rate, 0.14, pan, 3000);
}

/**
 * Soft, gentle wooden/jelly cascade synced to the top-right diagonal block entrance wave.
 */
export function playCascadeSound(muted: boolean, boardSize: number, stepMs = 52): void {
  if (muted) return;
  const diagonals = Math.max(1, boardSize * 2 - 1);
  // Soft pentatonic marimba/jelly frequencies sweeping smoothly upward
  const notes = [196, 220, 247, 262, 294, 330, 349, 392, 440, 494];
  const stepSec = stepMs / 1000;

  for (let d = 0; d < diagonals; d++) {
    const progress = diagonals > 1 ? d / (diagonals - 1) : 0.5;
    // Slight anticipation delay so each soft tap lands as blocks settle into place
    const delay = 0.09 + d * stepSec;
    const baseFreq = notes[Math.min(notes.length - 1, Math.floor(progress * notes.length))];
    // Pan gently from right (+0.32) to left (-0.32) matching top-right -> bottom-left wave
    const pan = 0.32 - progress * 0.64;
    const peak = 0.026 + Math.sin(progress * Math.PI) * 0.014;
    const cutoff = 460 + progress * 180;

    playJellyBloop(baseFreq * 0.92, baseFreq * 1.06, baseFreq * 0.98, 0.11, peak, delay, pan, cutoff);
    if (d % 2 === 0) {
      playSoftCushionPuff(0.065, 320, 0.018, delay, pan);
    }
  }
}
