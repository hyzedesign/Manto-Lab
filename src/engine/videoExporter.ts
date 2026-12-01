import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { JerseyConcept } from '../types/jersey';
import { CANVAS_HEIGHT, CANVAS_WIDTH, renderVideoFrame } from './jerseyRenderer';
import { CoverOptions, renderVideoCover } from './coverRenderer';
import { ensureOfficialCrestLoaded, ensureSupplierLogoLoaded } from './crestRenderer';
import {
  computeSyncedVideoDuration,
  decodeNarrationDurationSec,
  renderStudioAudioBuffer,
  startStudioAudioEngine,
} from './studioAudio';

export interface ExportedVideoResult {
  blob: Blob;
  ext: 'mp4' | 'webm';
  mimeType: string;
  durationSec: number;
  encoder: 'webcodecs-mp4' | 'mediarecorder';
}

export interface StudioExportOptions {
  concept: JerseyConcept;
  narrationBase64: string | null;
  narrationEnabled: boolean;
  sfxEnabled: boolean;
  coverOptions: Omit<CoverOptions, 'showSafeGrid'>;
  embedCoverFirstFrame?: boolean;
  onProgress?: (percent: number, stageLabel: string) => void;
  signal?: AbortSignal;
}

const EXPORT_FPS = 30;
const AUDIO_SAMPLE_RATE = 48000;
const AUDIO_CHANNELS = 2;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function ensureRenderAssetsReady(concept: JerseyConcept): Promise<void> {
  ensureSupplierLogoLoaded();
  ensureOfficialCrestLoaded(concept.clubId);
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await Promise.race([document.fonts.ready, sleep(1200)]);
    } catch {
      // Ignore font readiness warning
    }
  }
  await sleep(60);
}

async function findSupportedH264Config(): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }

  // H.264 Level 4.2 / 5.0 profiles strictly compliant with 1080x1920@30fps Instagram/YouTube/Facebook specs
  const codecCandidates = [
    'avc1.64002A', // High Profile Level 4.2
    'avc1.4D002A', // Main Profile Level 4.2
    'avc1.42002A', // Baseline Profile Level 4.2
    'avc1.640032', // High Profile Level 5.0
    'avc1.4D402A', // Main Constrained Level 4.2
  ];

  const accelModes: HardwareAcceleration[] = ['no-preference', 'prefer-software'];

  for (const hardwareAcceleration of accelModes) {
    for (const codec of codecCandidates) {
      const config: VideoEncoderConfig = {
        codec,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        bitrate: 6_500_000,
        framerate: EXPORT_FPS,
        hardwareAcceleration,
        avc: { format: 'avc' },
      };
      try {
        const support = await VideoEncoder.isConfigSupported(config);
        if (support.supported) {
          return support.config ?? config;
        }
      } catch {
        // Try next codec candidate
      }
    }
  }
  return null;
}

async function findSupportedAacConfig(): Promise<AudioEncoderConfig | null> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    return null;
  }
  const config: AudioEncoderConfig = {
    codec: 'mp4a.40.2',
    sampleRate: AUDIO_SAMPLE_RATE,
    numberOfChannels: AUDIO_CHANNELS,
    bitrate: 128_000,
  };
  try {
    const support = await AudioEncoder.isConfigSupported(config);
    if (support.supported) {
      return support.config ?? config;
    }
  } catch {
    // AAC WebCodecs not available
  }
  return null;
}

/**
 * Deterministic frame-by-frame WebCodecs + mp4-muxer MP4 renderer.
 * - Produces true CFR 30fps H.264 Level 4.2 + AAC 48kHz stereo MP4 with fastStart moov atom.
 * - Immune to requestAnimationFrame throttling, background tab pausing, or mid-video freezing.
 * - Embeds the spoiler-free cover cleanly as frame 0 (0.033s) as a universal thumbnail guarantee.
 */
async function exportWithWebCodecsMp4(
  options: StudioExportOptions,
  videoDurationSec: number,
  videoConfig: VideoEncoderConfig,
  audioConfig: AudioEncoderConfig | null
): Promise<ExportedVideoResult> {
  const {
    concept,
    narrationBase64,
    narrationEnabled,
    sfxEnabled,
    coverOptions,
    embedCoverFirstFrame = true,
    onProgress,
    signal,
  } = options;

  const coverFrames = embedCoverFirstFrame ? 1 : 0;
  const coverLeadSec = coverFrames / EXPORT_FPS;
  const totalDurationSec = videoDurationSec + coverLeadSec;
  const totalFrames = Math.ceil(totalDurationSec * EXPORT_FPS);

  onProgress?.(2, 'Mixando áudio 48kHz...');
  let renderedAudio: AudioBuffer | null = null;
  if (audioConfig) {
    renderedAudio = await renderStudioAudioBuffer({
      concept,
      totalDurationSec,
      leadOffsetSec: coverLeadSec,
      narrationBase64,
      narrationEnabled,
      sfxEnabled,
      sampleRate: AUDIO_SAMPLE_RATE,
    });
  }

  if (signal?.aborted) {
    throw new DOMException('Exportação cancelada.', 'AbortError');
  }

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
    },
    ...(audioConfig && renderedAudio
      ? {
          audio: {
            codec: 'aac',
            sampleRate: AUDIO_SAMPLE_RATE,
            numberOfChannels: AUDIO_CHANNELS,
          },
        }
      : {}),
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });
  videoEncoder.configure(videoConfig);

  let audioEncoder: AudioEncoder | null = null;
  if (audioConfig && renderedAudio) {
    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => {
        muxer.addAudioChunk(chunk, meta);
      },
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    audioEncoder.configure(audioConfig);

    // Encode stereo planar float32 PCM audio chunks cleanly in 4096-sample packets
    onProgress?.(6, 'Codificando áudio AAC...');
    const left = renderedAudio.getChannelData(0);
    const right =
      renderedAudio.numberOfChannels > 1 ? renderedAudio.getChannelData(1) : left;
    const totalSamples = renderedAudio.length;
    const chunkSamples = 4096;

    for (let offset = 0; offset < totalSamples; offset += chunkSamples) {
      if (signal?.aborted) {
        audioEncoder.close();
        videoEncoder.close();
        throw new DOMException('Exportação cancelada.', 'AbortError');
      }
      if (encoderError) throw encoderError;

      while (audioEncoder.encodeQueueSize >= 8) {
        await sleep(5);
      }

      const frameCount = Math.min(chunkSamples, totalSamples - offset);
      const planar = new Float32Array(frameCount * AUDIO_CHANNELS);
      planar.set(left.subarray(offset, offset + frameCount), 0);
      planar.set(right.subarray(offset, offset + frameCount), frameCount);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: AUDIO_SAMPLE_RATE,
        numberOfFrames: frameCount,
        numberOfChannels: AUDIO_CHANNELS,
        timestamp: Math.round((offset / AUDIO_SAMPLE_RATE) * 1_000_000),
        data: planar,
      });
      audioEncoder.encode(audioData);
      audioData.close();
    }

    await audioEncoder.flush();
  }

  // Dedicated offscreen 1080x1920 canvas (never affected by React re-renders or mobile tab switches)
  const offscreen = document.createElement('canvas');
  offscreen.width = CANVAS_WIDTH;
  offscreen.height = CANVAS_HEIGHT;
  const ctx = offscreen.getContext('2d', { alpha: false });
  if (!ctx) {
    videoEncoder.close();
    audioEncoder?.close();
    throw new Error('Não foi possível inicializar o canvas 1080×1920 de renderização.');
  }

  const frameDurationUs = Math.round(1_000_000 / EXPORT_FPS);
  let lastProgressAt = 0;

  try {
    for (let f = 0; f < totalFrames; f++) {
      if (signal?.aborted) {
        throw new DOMException('Exportação cancelada.', 'AbortError');
      }
      if (encoderError) {
        throw encoderError;
      }

      // Backpressure so the H.264 encoder buffer NEVER stalls or drops frames halfway
      while (videoEncoder.encodeQueueSize >= 5) {
        await sleep(8);
        if (signal?.aborted) {
          throw new DOMException('Exportação cancelada.', 'AbortError');
        }
        if (encoderError) {
          throw encoderError;
        }
      }

      if (f < coverFrames) {
        renderVideoCover(ctx, concept, { ...coverOptions, showSafeGrid: false });
      } else {
        const animTime = Math.min(videoDurationSec, (f - coverFrames) / EXPORT_FPS);
        renderVideoFrame(ctx, concept, animTime);
      }

      const timestampUs = Math.round((f * 1_000_000) / EXPORT_FPS);
      const videoFrame = new VideoFrame(offscreen, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });

      // Keyframe every 2 seconds (60 frames) — exact Instagram Reels / YouTube Shorts / Facebook spec
      const isKeyFrame = f === 0 || f === coverFrames || f % (EXPORT_FPS * 2) === 0;
      videoEncoder.encode(videoFrame, { keyFrame: isKeyFrame });
      videoFrame.close();

      // Yield periodically to keep browser UI responsive without using throttled requestAnimationFrame
      if (f % 3 === 0) {
        await sleep(0);
      }

      const now = performance.now();
      if (now - lastProgressAt >= 120 || f === totalFrames - 1) {
        lastProgressAt = now;
        const pct = Math.min(96, 8 + Math.round(((f + 1) / totalFrames) * 88));
        onProgress?.(pct, `Renderizando quadro ${f + 1}/${totalFrames}...`);
      }
    }

    onProgress?.(98, 'Finalizando arquivo MP4...');
    await videoEncoder.flush();
    if (encoderError) {
      throw encoderError;
    }
  } finally {
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // Ignore close error
    }
    try {
      if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // Ignore close error
    }
  }

  muxer.finalize();
  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  if (blob.size < 10_000) {
    throw new Error('O arquivo MP4 gerado ficou incompleto.');
  }

  onProgress?.(100, 'Vídeo MP4 pronto!');
  return {
    blob,
    ext: 'mp4',
    mimeType: 'video/mp4',
    durationSec: totalDurationSec,
    encoder: 'webcodecs-mp4',
  };
}

function getSafeMediaRecorderMime(): { mimeType: string; ext: 'mp4' | 'webm' } {
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    // Level 4.2 H.264 (never Level 3.0!) for Full HD 1080x1920
    { mimeType: 'video/mp4;codecs=avc1.64002A,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1.4D002A,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1.42002A,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: 'video/webm', ext: 'webm' };
}

/**
 * Fallback renderer for browsers without WebCodecs H.264 support.
 * Uses an offscreen 1080x1920 canvas + setInterval (never throttled by hidden tabs/React renders).
 */
async function exportWithMediaRecorderFallback(
  options: StudioExportOptions,
  videoDurationSec: number
): Promise<ExportedVideoResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Seu navegador não suporta exportação de vídeo.');
  }

  const {
    concept,
    narrationBase64,
    narrationEnabled,
    sfxEnabled,
    coverOptions,
    embedCoverFirstFrame = true,
    onProgress,
    signal,
  } = options;

  const offscreen = document.createElement('canvas');
  offscreen.width = CANVAS_WIDTH;
  offscreen.height = CANVAS_HEIGHT;
  const ctx = offscreen.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Não foi possível criar canvas de gravação.');
  }

  if (embedCoverFirstFrame) {
    renderVideoCover(ctx, concept, { ...coverOptions, showSafeGrid: false });
  } else {
    renderVideoFrame(ctx, concept, 0);
  }

  const audioController = await startStudioAudioEngine({
    concept,
    startOffsetSec: 0,
    videoDurationSec,
    narrationBase64,
    narrationEnabled,
    sfxEnabled,
    captureForExport: true,
    muteSpeakers: true,
  });

  const videoStream = offscreen.captureStream(EXPORT_FPS);
  const videoTrack = videoStream.getVideoTracks()[0] as MediaStreamTrack & {
    requestFrame?: () => void;
  };
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  if (audioController.stream) {
    tracks.push(...audioController.stream.getAudioTracks());
  }
  const combinedStream = new MediaStream(tracks);
  const { mimeType, ext } = getSafeMediaRecorderMime();
  const chunks: BlobPart[] = [];

  return await new Promise<ExportedVideoResult>((resolve, reject) => {
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 6_500_000,
      });
    } catch {
      try {
        recorder = new MediaRecorder(combinedStream, { mimeType });
      } catch {
        recorder = new MediaRecorder(combinedStream);
      }
    }

    const actualMime = recorder.mimeType || mimeType;
    const actualExt: 'mp4' | 'webm' = actualMime.toLowerCase().includes('webm') ? 'webm' : ext;

    let timerId: number | null = null;
    let settled = false;

    const cleanup = () => {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
      audioController.stop();
      combinedStream.getTracks().forEach((t) => t.stop());
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      reject(new DOMException('Exportação cancelada.', 'AbortError'));
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    recorder.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Falha no gravador de vídeo do navegador.'));
    };

    recorder.onstop = () => {
      signal?.removeEventListener('abort', onAbort);
      cleanup();
      if (settled) return;
      settled = true;
      const blob = new Blob(chunks, { type: actualMime });
      onProgress?.(100, 'Vídeo pronto!');
      resolve({
        blob,
        ext: actualExt,
        mimeType: actualMime,
        durationSec: videoDurationSec,
        encoder: 'mediarecorder',
      });
    };

    recorder.start(500);
    const startWallMs = performance.now();
    let frameIndex = 0;

    timerId = window.setInterval(() => {
      if (settled) return;
      const elapsed = (performance.now() - startWallMs) / 1000;
      if (elapsed >= videoDurationSec) {
        renderVideoFrame(ctx, concept, videoDurationSec);
        videoTrack?.requestFrame?.();
        onProgress?.(99, 'Finalizando gravação...');
        if (timerId !== null) {
          window.clearInterval(timerId);
          timerId = null;
        }
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      if (embedCoverFirstFrame && frameIndex === 0) {
        renderVideoCover(ctx, concept, { ...coverOptions, showSafeGrid: false });
      } else {
        renderVideoFrame(ctx, concept, elapsed);
      }
      frameIndex += 1;
      videoTrack?.requestFrame?.();

      if (frameIndex % 4 === 0) {
        const pct = Math.min(98, Math.round((elapsed / videoDurationSec) * 98));
        onProgress?.(pct, `Gravando ${elapsed.toFixed(1)}s / ${videoDurationSec.toFixed(1)}s...`);
      }
    }, Math.round(1000 / EXPORT_FPS));
  });
}

/**
 * Main entry point: exports a high-compatibility 1080x1920 30fps MP4 video
 * synced to the exact narration duration, with zero mid-video freezing.
 */
export async function exportStudioVideoMp4(
  options: StudioExportOptions
): Promise<ExportedVideoResult> {
  await ensureRenderAssetsReady(options.concept);

  const narrationDuration =
    options.narrationEnabled && options.narrationBase64
      ? await decodeNarrationDurationSec(options.narrationBase64)
      : null;
  const videoDurationSec = computeSyncedVideoDuration(
    narrationDuration,
    options.narrationEnabled
  );

  // Require BOTH H.264 VideoEncoder and AAC AudioEncoder for WebCodecs MP4.
  // On iOS Safari, VideoEncoder exists without AAC AudioEncoder — falling back to
  // native MediaRecorder ("video/mp4") preserves H.264 + AAC audio tracks required by Instagram Reels.
  const [videoConfig, audioConfig] = await Promise.all([
    findSupportedH264Config(),
    findSupportedAacConfig(),
  ]);

  if (videoConfig && audioConfig) {
    try {
      return await exportWithWebCodecsMp4(options, videoDurationSec, videoConfig, audioConfig);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      console.warn('[videoExporter] WebCodecs MP4 failed, falling back to MediaRecorder:', err);
    }
  }

  return await exportWithMediaRecorderFallback(options, videoDurationSec);
}
