import { JerseyConcept } from '../types/jersey';

export const VIDEO_DURATION_SEC = 22.0;
export const MIN_SYNCED_DURATION_SEC = 20.0;
export const MAX_SYNCED_DURATION_SEC = 26.5;

// Exact piecewise mapping between 22.0s display/narration timeline and 19.0s internal choreography
// Stage 1: 0.0-3.5s (Catchphrase) | Stage 2: 3.5-7.8s (Silhouette) | Stage 3: 7.8-12.6s (Colors)
// Stage 4: 12.6-17.2s (Crest & Typing) | Stage 5: 17.2-22.0s+ (Final Reveal & CTA)
const DISPLAY_KNOTS = [0, 3.5, 7.8, 12.6, 17.2, 22.0] as const;
const ANIM_KNOTS = [0, 2.5, 6.0, 10.2, 14.4, 19.0] as const;

export function mapDisplayTimeToAnimTime(displaySec: number): number {
  const t = Math.max(0, displaySec);
  for (let i = 0; i < DISPLAY_KNOTS.length - 1; i++) {
    const d0 = DISPLAY_KNOTS[i];
    const d1 = DISPLAY_KNOTS[i + 1];
    if (t <= d1) {
      const a0 = ANIM_KNOTS[i];
      const a1 = ANIM_KNOTS[i + 1];
      return a0 + ((t - d0) / (d1 - d0)) * (a1 - a0);
    }
  }
  return ANIM_KNOTS[ANIM_KNOTS.length - 1] + (t - DISPLAY_KNOTS[DISPLAY_KNOTS.length - 1]);
}

export function mapAnimTimeToDisplayTime(animSec: number): number {
  const t = Math.max(0, animSec);
  for (let i = 0; i < ANIM_KNOTS.length - 1; i++) {
    const a0 = ANIM_KNOTS[i];
    const a1 = ANIM_KNOTS[i + 1];
    if (t <= a1) {
      const d0 = DISPLAY_KNOTS[i];
      const d1 = DISPLAY_KNOTS[i + 1];
      return d0 + ((t - a0) / (a1 - a0)) * (d1 - d0);
    }
  }
  return DISPLAY_KNOTS[DISPLAY_KNOTS.length - 1] + (t - ANIM_KNOTS[ANIM_KNOTS.length - 1]);
}

export function computeSyncedVideoDuration(
  narrationDurationSec: number | null,
  narrationEnabled: boolean
): number {
  if (!narrationEnabled || !narrationDurationSec || !Number.isFinite(narrationDurationSec) || narrationDurationSec <= 0) {
    return VIDEO_DURATION_SEC;
  }
  // 0.12s intro breath + exact 1.0x narration duration + 0.55s clean closing beat
  const target = Math.ceil((narrationDurationSec + 0.67) * 10) / 10;
  return Math.max(MIN_SYNCED_DURATION_SEC, Math.min(MAX_SYNCED_DURATION_SEC, target));
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.includes(',') ? base64.slice(base64.indexOf(',') + 1) : base64;
  const binaryString = atob(clean);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

interface ParsedWavPcm {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  dataOffset: number;
  dataSize: number;
}

function parseWavPcmHeader(bytes: Uint8Array): ParsedWavPcm | null {
  if (bytes.length < 44) return null;
  if (
    bytes[0] !== 0x52 || // R
    bytes[1] !== 0x49 || // I
    bytes[2] !== 0x46 || // F
    bytes[3] !== 0x46 || // F
    bytes[8] !== 0x57 || // W
    bytes[9] !== 0x41 || // A
    bytes[10] !== 0x56 || // V
    bytes[11] !== 0x45 // E
  ) {
    return null;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let audioFormat = 1;
  let numChannels = 1;
  let sampleRate = 24000;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const chunkId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
    const chunkSize = view.getUint32(offset + 4, true);
    const bodyStart = offset + 8;

    if (chunkId === 'fmt ' && bodyStart + 16 <= bytes.length) {
      audioFormat = view.getUint16(bodyStart, true);
      numChannels = Math.max(1, view.getUint16(bodyStart + 2, true));
      sampleRate = view.getUint32(bodyStart + 4, true) || 24000;
      bitsPerSample = view.getUint16(bodyStart + 14, true) || 16;
    } else if (chunkId === 'data') {
      dataOffset = bodyStart;
      dataSize = Math.min(chunkSize, bytes.length - bodyStart);
      break;
    }

    // Chunks are word-aligned (even byte boundary)
    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (audioFormat !== 1 || bitsPerSample !== 16 || dataOffset < 0 || dataSize < 2) {
    return null;
  }
  return { sampleRate, numChannels, bitsPerSample, dataOffset, dataSize };
}

/**
 * Deterministically decodes narration audio (WAV PCM, raw L16 PCM, or compressed audio)
 * into an AudioBuffer that works reliably inside BOTH AudioContext and OfflineAudioContext
 * across Opera GX, Chrome, Edge, and Safari (including 24kHz Gemini TTS output).
 */
async function decodeNarrationToAudioBuffer(
  ctx: BaseAudioContext,
  base64: string
): Promise<AudioBuffer> {
  const bytes = base64ToUint8Array(base64);

  // Fast, 100% deterministic PCM WAV decode (immune to OfflineAudioContext 24kHz decodeAudioData bugs!)
  const wav = parseWavPcmHeader(bytes);
  if (wav) {
    const bytesPerFrame = wav.numChannels * 2;
    const numFrames = Math.floor(wav.dataSize / bytesPerFrame);
    if (numFrames > 0) {
      const audioBuf = ctx.createBuffer(wav.numChannels, numFrames, wav.sampleRate);
      const view = new DataView(bytes.buffer, bytes.byteOffset + wav.dataOffset, numFrames * bytesPerFrame);
      for (let ch = 0; ch < wav.numChannels; ch++) {
        const channelData = audioBuf.getChannelData(ch);
        for (let i = 0; i < numFrames; i++) {
          const sample = view.getInt16((i * wav.numChannels + ch) * 2, true);
          channelData[i] = sample / 32768;
        }
      }
      return audioBuf;
    }
  }

  // Standard Web Audio decode for MP3/OGG/AAC/non-16-bit WAV
  try {
    const ab = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(ab).set(bytes);
    return await ctx.decodeAudioData(ab);
  } catch {
    // Raw 24kHz 16-bit LE mono PCM fallback (if Gemini returned headerless L16 PCM)
    const numFrames = Math.floor(bytes.length / 2);
    if (numFrames < 100) {
      throw new Error('Áudio de narração vazio ou corrompido.');
    }
    const audioBuf = ctx.createBuffer(1, numFrames, 24000);
    const channelData = audioBuf.getChannelData(0);
    const view = new DataView(bytes.buffer, bytes.byteOffset, numFrames * 2);
    for (let i = 0; i < numFrames; i++) {
      channelData[i] = view.getInt16(i * 2, true) / 32768;
    }
    return audioBuf;
  }
}

export async function decodeNarrationDurationSec(base64: string): Promise<number | null> {
  try {
    const bytes = base64ToUint8Array(base64);
    const wav = parseWavPcmHeader(bytes);
    if (wav) {
      const byteRate = wav.sampleRate * wav.numChannels * (wav.bitsPerSample / 8);
      if (byteRate > 0 && wav.dataSize > 0) {
        return wav.dataSize / byteRate;
      }
    }

    // Fallback via Web Audio API decodeAudioData
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const decoded = await decodeNarrationToAudioBuffer(ctx, base64);
      return decoded.duration;
    } finally {
      ctx.close().catch(() => undefined);
    }
  } catch {
    return null;
  }
}

export type StudioSfxType = 'mouse-down' | 'mouse-up' | 'key-tap';

export interface StudioAudioEvent {
  timeSec: number;
  type: StudioSfxType;
  pitchJitter?: number;
}

export interface AudioPlaybackController {
  stop: () => void;
  audioContext: AudioContext;
  stream?: MediaStream;
}

/**
 * Generates exact, contextual foley timestamps strictly aligned with
 * the CorelDRAW cursor clicks, swatch drags, and per-character keyboard typing
 * in `jerseyRenderer.ts`. Zero background music; zero arbitrary sounds.
 */
export function computeStudioAudioEvents(concept: JerseyConcept): StudioAudioEvent[] {
  const events: StudioAudioEvent[] = [];

  // Stage 2 (2.50s - 6.00s): Pen tool Bezier anchor clicks while tracing silhouette & lateral seams
  const penClicks = [2.56, 3.05, 3.55, 4.05, 4.42, 4.95, 5.42, 5.82];
  penClicks.forEach((t, i) => {
    events.push({ timeSec: t, type: 'mouse-down', pitchJitter: (i % 3) * 0.04 });
  });

  // Stage 3a (6.00s - 7.35s): Pick Primary Swatch (down) -> Drag to torso -> Drop (up)
  events.push({ timeSec: 6.22, type: 'mouse-down', pitchJitter: 0 });
  events.push({ timeSec: 7.05, type: 'mouse-up', pitchJitter: 0.05 });

  // Stage 3b (7.35s - 8.75s): Pick Secondary Swatch (down) -> Drag to side panels & collar -> Drop (up)
  events.push({ timeSec: 7.58, type: 'mouse-down', pitchJitter: -0.02 });
  events.push({ timeSec: 8.42, type: 'mouse-up', pitchJitter: 0.04 });

  // Stage 3c (8.75s - 10.20s): Drag Pattern / Draw Lateral Details
  events.push({ timeSec: 8.95, type: 'mouse-down', pitchJitter: 0.02 });
  events.push({ timeSec: 9.85, type: 'mouse-up', pitchJitter: -0.03 });

  // Stage 4a (10.20s - 11.45s): Drag Official Club Crest from dock -> Drop onto chest
  events.push({ timeSec: 10.4, type: 'mouse-down', pitchJitter: 0.01 });
  events.push({ timeSec: 11.18, type: 'mouse-up', pitchJitter: 0.06 });

  // Stage 4b (11.45s - 12.95s): Click chest text box -> Type chestWordmark letter-by-letter
  events.push({ timeSec: 11.58, type: 'mouse-down', pitchJitter: 0 });
  const frontChars = (concept.chestWordmark || 'CLUBE').trim().slice(0, 24).length;
  const frontTypeStart = 11.72;
  const frontTypeDur = 1.05;
  for (let i = 0; i < frontChars; i++) {
    const frac = frontChars <= 1 ? 0 : i / Math.max(1, frontChars - 1);
    events.push({
      timeSec: frontTypeStart + frac * frontTypeDur,
      type: 'key-tap',
      pitchJitter: ((i * 7) % 5 - 2) * 0.045,
    });
  }

  // Stage 4c (12.95s - 14.40s): Click back text box -> Type backName + backNumber letter-by-letter
  events.push({ timeSec: 13.08, type: 'mouse-down', pitchJitter: -0.02 });
  const backChars = (concept.backName || concept.clubName).trim().slice(0, 24).length;
  const backTypeStart = 13.2;
  const backTypeDur = 0.72;
  for (let i = 0; i < backChars; i++) {
    const frac = backChars <= 1 ? 0 : i / Math.max(1, backChars - 1);
    events.push({
      timeSec: backTypeStart + frac * backTypeDur,
      type: 'key-tap',
      pitchJitter: ((i * 5) % 5 - 2) * 0.05,
    });
  }

  // Final stamp of back number (2 quick keystrokes)
  const numChars = (concept.backNumber || '10').slice(0, 2).length;
  for (let i = 0; i < numChars; i++) {
    events.push({
      timeSec: 14.04 + i * 0.12,
      type: 'key-tap',
      pitchJitter: 0.06 * i,
    });
  }

  return events
    .map((ev) => ({
      ...ev,
      timeSec: mapAnimTimeToDisplayTime(ev.timeSec),
    }))
    .sort((a, b) => a.timeSec - b.timeSec);
}

function createShortNoiseBuffer(ctx: BaseAudioContext, durationSec = 0.05): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    // Rapid exponential micro-transient envelope for crisp switch / keycap impulse
    const env = Math.exp((-i / len) * 9);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  return buffer;
}

function scheduleMouseClick(
  ctx: BaseAudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  time: number,
  isUp: boolean,
  jitter = 0
) {
  // High-frequency plastic micro-switch transient
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime((isUp ? 3400 : 2750) * (1 + jitter), time);
  bp.Q.setValueAtTime(2.6, time);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(isUp ? 0.22 : 0.32, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + (isUp ? 0.022 : 0.028));

  src.connect(bp);
  bp.connect(gain);
  gain.connect(dest);
  src.start(time);
  src.stop(time + 0.035);

  // Subtle low-mid switch body thump
  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime((isUp ? 920 : 680) * (1 + jitter), time);
  osc.frequency.exponentialRampToValueAtTime(220, time + 0.018);

  oscGain.gain.setValueAtTime(isUp ? 0.08 : 0.13, time);
  oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.022);

  osc.connect(oscGain);
  oscGain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.026);
}

function scheduleKeyTap(
  ctx: BaseAudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  time: number,
  jitter = 0
) {
  // Tactile mechanical keycap clack (bandpass noise burst + short woody resonance)
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(2150 * (1 + jitter), time);
  bp.Q.setValueAtTime(1.8, time);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.28, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.032);

  src.connect(bp);
  bp.connect(gain);
  gain.connect(dest);
  src.start(time);
  src.stop(time + 0.038);

  const body = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  body.type = 'sine';
  body.frequency.setValueAtTime(420 * (1 + jitter), time);
  body.frequency.exponentialRampToValueAtTime(145, time + 0.024);

  bodyGain.gain.setValueAtTime(0.11, time);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.028);

  body.connect(bodyGain);
  bodyGain.connect(dest);
  body.start(time);
  body.stop(time + 0.032);
}

/**
 * Renders the full stereo 48kHz audio track offline (faster than real time,
 * zero audio glitches) for deterministic WebCodecs MP4 encoding.
 */
export async function renderStudioAudioBuffer(options: {
  concept: JerseyConcept;
  totalDurationSec: number;
  leadOffsetSec?: number;
  narrationBase64?: string | null;
  narrationEnabled?: boolean;
  sfxEnabled?: boolean;
  sampleRate?: number;
}): Promise<AudioBuffer> {
  const {
    concept,
    totalDurationSec,
    leadOffsetSec = 0,
    narrationBase64,
    narrationEnabled = true,
    sfxEnabled = true,
    sampleRate = 48000,
  } = options;

  const totalFrames = Math.max(sampleRate, Math.ceil(totalDurationSec * sampleRate));
  const offline = new OfflineAudioContext(2, totalFrames, sampleRate);

  const masterGain = offline.createGain();
  masterGain.gain.value = 0.92;
  masterGain.connect(offline.destination);

  const sfxBus = offline.createGain();
  sfxBus.gain.value = 0.85;
  sfxBus.connect(masterGain);

  const noiseBuffer = createShortNoiseBuffer(offline, 0.045);

  if (sfxEnabled) {
    const events = computeStudioAudioEvents(concept);
    for (const ev of events) {
      const t = leadOffsetSec + ev.timeSec;
      if (t < 0 || t >= totalDurationSec - 0.05) continue;
      if (ev.type === 'mouse-down') {
        scheduleMouseClick(offline, sfxBus, noiseBuffer, t, false, ev.pitchJitter ?? 0);
      } else if (ev.type === 'mouse-up') {
        scheduleMouseClick(offline, sfxBus, noiseBuffer, t, true, ev.pitchJitter ?? 0);
      } else {
        scheduleKeyTap(offline, sfxBus, noiseBuffer, t, ev.pitchJitter ?? 0);
      }
    }
  }

  if (narrationEnabled && narrationBase64) {
    const decoded = await decodeNarrationToAudioBuffer(offline, narrationBase64);
    const narrationSource = offline.createBufferSource();
    narrationSource.buffer = decoded;
    narrationSource.playbackRate.value = 1.0;

    const highPass = offline.createBiquadFilter();
    highPass.type = 'highpass';
    highPass.frequency.value = 78;

    const presenceEq = offline.createBiquadFilter();
    presenceEq.type = 'peaking';
    presenceEq.frequency.value = 3300;
    presenceEq.Q.value = 1.1;
    presenceEq.gain.value = 2.2;

    const compressor = offline.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 12;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.14;

    const voiceGain = offline.createGain();
    voiceGain.gain.value = 1.08;

    narrationSource.connect(highPass);
    highPass.connect(presenceEq);
    presenceEq.connect(compressor);
    compressor.connect(voiceGain);
    voiceGain.connect(masterGain);

    narrationSource.start(leadOffsetSec + 0.12);
  }

  const rendered = await offline.startRendering();

  // Safety verification: when narration was requested, verify the rendered buffer is NOT silent!
  if (narrationEnabled && narrationBase64) {
    const ch0 = rendered.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < ch0.length; i += 64) {
      const v = Math.abs(ch0[i]);
      if (v > peak) peak = v;
    }
    if (peak < 0.001) {
      throw new Error('A faixa de narração ficou silenciosa durante a mixagem. Regere a voz e tente novamente.');
    }
  }

  return rendered;
}

export async function startStudioAudioEngine(options: {
  concept: JerseyConcept;
  startOffsetSec?: number;
  videoDurationSec?: number;
  narrationBase64?: string | null;
  narrationEnabled?: boolean;
  sfxEnabled?: boolean;
  captureForExport?: boolean;
  muteSpeakers?: boolean;
}): Promise<AudioPlaybackController> {
  const {
    concept,
    startOffsetSec = 0,
    videoDurationSec = VIDEO_DURATION_SEC,
    narrationBase64,
    narrationEnabled = true,
    sfxEnabled = true,
    captureForExport = false,
    muteSpeakers = false,
  } = options;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.92;

  const sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.85;
  sfxBus.connect(masterGain);

  let streamDestination: MediaStreamAudioDestinationNode | undefined;
  if (captureForExport) {
    streamDestination = ctx.createMediaStreamDestination();
    masterGain.connect(streamDestination);
  }
  if (!muteSpeakers) {
    masterGain.connect(ctx.destination);
  }

  const now = ctx.currentTime + 0.04;
  const noiseBuffer = createShortNoiseBuffer(ctx, 0.045);

  // Schedule strictly contextual mouse clicks & keyboard typing foley
  if (sfxEnabled) {
    const events = computeStudioAudioEvents(concept);
    for (const ev of events) {
      if (ev.timeSec < startOffsetSec || ev.timeSec >= videoDurationSec) continue;
      const t = now + (ev.timeSec - startOffsetSec);
      if (ev.type === 'mouse-down') {
        scheduleMouseClick(ctx, sfxBus, noiseBuffer, t, false, ev.pitchJitter ?? 0);
      } else if (ev.type === 'mouse-up') {
        scheduleMouseClick(ctx, sfxBus, noiseBuffer, t, true, ev.pitchJitter ?? 0);
      } else {
        scheduleKeyTap(ctx, sfxBus, noiseBuffer, t, ev.pitchJitter ?? 0);
      }
    }
  }

  // Mix optional Gemini TTS WAV voiceover narration at pure 1.0x natural speed
  let narrationSource: AudioBufferSourceNode | null = null;
  if (narrationEnabled && narrationBase64) {
    try {
      const decoded = await decodeNarrationToAudioBuffer(ctx, narrationBase64);
      narrationSource = ctx.createBufferSource();
      narrationSource.buffer = decoded;
      // Strict 1.0x playbackRate: never speed up or slow down the voice; video timeline syncs to it!
      narrationSource.playbackRate.value = 1.0;

      // Studio microphone polish chain: clean low-end rumble, boost vocal clarity, smooth dynamics
      const highPass = ctx.createBiquadFilter();
      highPass.type = 'highpass';
      highPass.frequency.value = 78;

      const presenceEq = ctx.createBiquadFilter();
      presenceEq.type = 'peaking';
      presenceEq.frequency.value = 3300;
      presenceEq.Q.value = 1.1;
      presenceEq.gain.value = 2.2;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 12;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.008;
      compressor.release.value = 0.14;

      const voiceGain = ctx.createGain();
      voiceGain.gain.value = 1.08;

      narrationSource.connect(highPass);
      highPass.connect(presenceEq);
      presenceEq.connect(compressor);
      compressor.connect(voiceGain);
      voiceGain.connect(masterGain);

      const voiceStartOffset = Math.max(0, startOffsetSec - 0.12);
      const voiceDelay = startOffsetSec < 0.12 ? 0.12 - startOffsetSec : 0;
      if (voiceStartOffset < decoded.duration) {
        narrationSource.start(now + voiceDelay, voiceStartOffset);
      }
    } catch (err) {
      console.warn('Could not decode TTS narration audio:', err);
    }
  }

  return {
    audioContext: ctx,
    stream: streamDestination?.stream,
    stop: () => {
      try {
        if (narrationSource) {
          narrationSource.stop();
        }
      } catch {
        // Ignore already stopped source
      }
      ctx.close().catch(() => undefined);
    },
  };
}
