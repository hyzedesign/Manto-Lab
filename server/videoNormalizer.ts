import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import ffmpegStaticPath from 'ffmpeg-static';

const execFileAsync = promisify(execFile);

const FFMPEG_TMP_DIR = path.join(os.tmpdir(), 'manto-lab-ffmpeg');
const FINALIZED_HASH_TTL_MS = 30 * 60 * 1000; // 30 minutes
const finalizedVideoHashes = new Map<string, number>();

function getFfmpegBinary(): string {
  if (typeof ffmpegStaticPath === 'string' && ffmpegStaticPath && fs.existsSync(ffmpegStaticPath)) {
    return ffmpegStaticPath;
  }
  return 'ffmpeg';
}

function ensureTmpDir(): void {
  if (!fs.existsSync(FFMPEG_TMP_DIR)) {
    fs.mkdirSync(FFMPEG_TMP_DIR, { recursive: true, mode: 0o700 });
  }
}

function safeUnlink(filePath: string | null): void {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore cleanup errors
  }
}

export function computeVideoSha256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function markVideoHashFinalized(hash: string): void {
  const now = Date.now();
  for (const [k, exp] of finalizedVideoHashes.entries()) {
    if (exp <= now) finalizedVideoHashes.delete(k);
  }
  while (finalizedVideoHashes.size > 80) {
    const first = finalizedVideoHashes.keys().next().value;
    if (!first) break;
    finalizedVideoHashes.delete(first);
  }
  finalizedVideoHashes.set(hash, now + FINALIZED_HASH_TTL_MS);
}

export function isVideoHashFinalized(hash: string): boolean {
  const exp = finalizedVideoHashes.get(hash);
  if (!exp) return false;
  if (exp <= Date.now()) {
    finalizedVideoHashes.delete(hash);
    return false;
  }
  return true;
}

interface Mp4Inspection {
  isMp4: boolean;
  hasH264: boolean;
  hasAac: boolean;
  hasOtherAudio: boolean;
  isFastStart: boolean;
}

/**
 * Pure-JavaScript ISO BMFF (MP4) box parser — runs in < 0.5ms with ZERO child processes
 * and ZERO pthreads. Eliminates unnecessary FFmpeg probes/re-encodes on shared hosting
 * (e.g., Hostinger cgroup/RLIMIT_NPROC thread caps).
 */
export function inspectMp4Buffer(buffer: Buffer): Mp4Inspection {
  const result: Mp4Inspection = {
    isMp4: false,
    hasH264: false,
    hasAac: false,
    hasOtherAudio: false,
    isFastStart: false,
  };

  if (!buffer || buffer.length < 24) return result;
  if (buffer.toString('ascii', 4, 8) !== 'ftyp') return result;
  result.isMp4 = true;

  let moovOffset = -1;
  let mdatOffset = -1;

  const CONTAINER_BOXES = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);
  const AUDIO_OTHER_FOURCCS = new Set(['mp3 ', '.mp3', 'opus', 'Opus', 'ac-3', 'ec-3', 'alac', 'fLaC', 'lpcm', 'sowt', 'twos']);

  const walkBoxes = (start: number, end: number, depth: number) => {
    if (depth > 8) return;
    let offset = start;
    let guard = 0;

    while (offset + 8 <= end && guard < 2048) {
      guard += 1;
      let size = buffer.readUInt32BE(offset);
      const type = buffer.toString('ascii', offset + 4, offset + 8);
      let headerSize = 8;

      if (size === 1) {
        if (offset + 16 > end) break;
        const hi = buffer.readUInt32BE(offset + 8);
        const lo = buffer.readUInt32BE(offset + 12);
        size = hi * 0x100000000 + lo;
        headerSize = 16;
      } else if (size === 0) {
        size = end - offset;
      }

      if (size < headerSize) break;
      const boxEnd = Math.min(end, offset + size);

      if (depth === 0) {
        if (type === 'moov' && moovOffset < 0) moovOffset = offset;
        if (type === 'mdat' && mdatOffset < 0) mdatOffset = offset;
      }

      if (type === 'stsd') {
        // FullBox: 8/16 header + 4 version/flags + 4 entry_count
        const countPos = offset + headerSize + 4;
        if (countPos + 4 <= boxEnd) {
          const entryCount = Math.min(16, buffer.readUInt32BE(countPos));
          let pos = countPos + 4;
          for (let i = 0; i < entryCount && pos + 8 <= boxEnd; i++) {
            const entrySize = buffer.readUInt32BE(pos);
            const codec = buffer.toString('ascii', pos + 4, pos + 8);
            if (codec === 'avc1' || codec === 'avc3') {
              result.hasH264 = true;
            } else if (codec === 'mp4a') {
              result.hasAac = true;
            } else if (AUDIO_OTHER_FOURCCS.has(codec)) {
              result.hasOtherAudio = true;
            }
            if (entrySize < 8) break;
            pos += entrySize;
          }
        }
      } else if (CONTAINER_BOXES.has(type)) {
        walkBoxes(offset + headerSize, boxEnd, depth + 1);
      }

      offset = boxEnd;
    }
  };

  try {
    walkBoxes(0, buffer.length, 0);
  } catch {
    // Keep partial inspection safely
  }

  result.isFastStart = moovOffset >= 0 && (mdatOffset < 0 || moovOffset < mdatOffset);
  return result;
}

export function isReadyH264AacMp4(buffer: Buffer): boolean {
  const info = inspectMp4Buffer(buffer);
  return info.isMp4 && info.hasH264 && info.hasAac && info.isFastStart;
}

interface ProbeInfo {
  isH264: boolean;
  isYuv420p: boolean;
  hasAudio: boolean;
  isAac48kStereo: boolean;
}

// Serialize all FFmpeg spawns so Hostinger shared hosting never sees concurrent FFmpeg thread pools
let ffmpegQueue: Promise<unknown> = Promise.resolve();

function runSerialized<T>(fn: () => Promise<T>): Promise<T> {
  const next = ffmpegQueue.then(fn, fn);
  ffmpegQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function isThreadResourceError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /pthread_create|Resource temporarily unavailable|EAGAIN|Cannot allocate memory/i.test(msg);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function probeMediaStreams(
  ffmpegBin: string,
  inputPath: string,
  mp4Info: Mp4Inspection
): Promise<ProbeInfo> {
  // Fast zero-thread path for MP4 containers already parsed in pure JS
  if (mp4Info.isMp4 && mp4Info.hasH264) {
    return {
      isH264: true,
      isYuv420p: true,
      hasAudio: mp4Info.hasAac || mp4Info.hasOtherAudio,
      isAac48kStereo: mp4Info.hasAac,
    };
  }

  let stderr = '';
  try {
    await execFileAsync(ffmpegBin, ['-threads', '1', '-hide_banner', '-i', inputPath], {
      timeout: 15_000,
      maxBuffer: 2 * 1024 * 1024,
      env: { ...process.env, OMP_NUM_THREADS: '1' },
    });
  } catch (err: unknown) {
    if (
      err &&
      typeof err === 'object' &&
      'stderr' in err &&
      typeof (err as { stderr?: unknown }).stderr === 'string'
    ) {
      stderr = (err as { stderr: string }).stderr;
    }
  }

  const videoLine = stderr
    .split('\n')
    .find((line) => /Stream #\d+:\d+.*Video:/i.test(line)) || '';
  const audioLine = stderr
    .split('\n')
    .find((line) => /Stream #\d+:\d+.*Audio:/i.test(line)) || '';

  const isH264 = /Video:\s*h264/i.test(videoLine) || mp4Info.hasH264;
  const isYuv420p = /yuv420p/i.test(videoLine) || isH264;
  const hasAudio = Boolean(audioLine) || mp4Info.hasAac || mp4Info.hasOtherAudio;
  const isAac48kStereo =
    (/Audio:\s*aac/i.test(audioLine) &&
      /48000\s*Hz/i.test(audioLine) &&
      /stereo/i.test(audioLine)) ||
    (!audioLine && mp4Info.hasAac);

  return { isH264, isYuv420p, hasAudio, isAac48kStereo };
}

function readValidMp4Output(outPath: string): Buffer {
  if (!fs.existsSync(outPath)) {
    throw new Error('Falha ao gerar o arquivo MP4 padronizado no servidor.');
  }
  const outBuffer = fs.readFileSync(outPath);
  if (outBuffer.length < 15_000 || outBuffer.subarray(4, 8).toString('ascii') !== 'ftyp') {
    throw new Error('O arquivo MP4 final ficou inválido após a conversão.');
  }
  return outBuffer;
}

export interface NormalizedVideoResult {
  buffer: Buffer;
  mimeType: 'video/mp4';
  sha256: string;
  normalized: boolean;
}

/**
 * Normalizes/muxes video (+ optional separate WAV audio) into a YouTube/Facebook/Instagram-ready
 * faststart MP4 while avoiding unnecessary FFmpeg processes completely whenever the input is
 * already a valid H.264 + AAC MP4 (critical for shared hosting pthread limits like Hostinger).
 */
export async function normalizeVideoForSocial(
  videoBuffer: Buffer,
  options?: {
    videoMimeType?: string;
    audioWavBuffer?: Buffer | null;
    forceNormalize?: boolean;
  }
): Promise<NormalizedVideoResult> {
  const inputHash = computeVideoSha256(videoBuffer);
  if (!options?.audioWavBuffer && !options?.forceNormalize && isVideoHashFinalized(inputHash)) {
    return {
      buffer: videoBuffer,
      mimeType: 'video/mp4',
      sha256: inputHash,
      normalized: false,
    };
  }

  // ZERO-FFMPEG FAST PASS-THROUGH (0ms, 0 threads, 100% immune to Hostinger EAGAIN!):
  // If we are NOT muxing a separate WAV audio file and the uploaded MP4 is ALREADY a valid
  // H.264 + AAC faststart MP4 (e.g. from /api/video/finalize, saved queue, or local MP4),
  // return it directly without spawning FFmpeg at all!
  const mp4Info = inspectMp4Buffer(videoBuffer);
  if (
    !options?.audioWavBuffer &&
    !options?.forceNormalize &&
    mp4Info.isMp4 &&
    mp4Info.hasH264 &&
    mp4Info.hasAac &&
    mp4Info.isFastStart
  ) {
    markVideoHashFinalized(inputHash);
    return {
      buffer: videoBuffer,
      mimeType: 'video/mp4',
      sha256: inputHash,
      normalized: false,
    };
  }

  return runSerialized(async () => {
    ensureTmpDir();
    const ffmpegBin = getFfmpegBinary();
    const token = crypto.randomBytes(16).toString('hex');
    const inExt =
      !mp4Info.isMp4 && (options?.videoMimeType || '').toLowerCase().includes('webm')
        ? 'webm'
        : 'mp4';
    const videoInPath = path.join(FFMPEG_TMP_DIR, `${token}-in.${inExt}`);
    const audioInPath = options?.audioWavBuffer
      ? path.join(FFMPEG_TMP_DIR, `${token}-audio.wav`)
      : null;
    const outPath = path.join(FFMPEG_TMP_DIR, `${token}-out.mp4`);

    const runFfmpeg = async (args: string[], timeoutMs = 90_000) => {
      let lastErr: unknown;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await execFileAsync(ffmpegBin, args, {
            timeout: timeoutMs,
            maxBuffer: 4 * 1024 * 1024,
            env: {
              ...process.env,
              OMP_NUM_THREADS: '1',
            },
          });
          return;
        } catch (err) {
          lastErr = err;
          if (!isThreadResourceError(err) || attempt === 2) {
            throw err;
          }
          safeUnlink(outPath);
          await sleep(650 * (attempt + 1));
        }
      }
      throw lastErr;
    };

    try {
      fs.writeFileSync(videoInPath, videoBuffer, { mode: 0o600 });
      if (audioInPath && options?.audioWavBuffer) {
        fs.writeFileSync(audioInPath, options.audioWavBuffer, { mode: 0o600 });
      }

      const probe = await probeMediaStreams(ffmpegBin, videoInPath, mp4Info);

      // FAST PATH (ZERO video decoding, ZERO libx264 threads, < 0.3s):
      // Whenever input is already H.264 MP4, stream-copy video (`-c:v copy`) and mux/encode AAC audio + faststart!
      if (probe.isH264 && inExt === 'mp4') {
        try {
          const fastArgs: string[] = [
            '-y',
            '-hide_banner',
            '-loglevel',
            'error',
            '-threads',
            '1',
          ];

          if (audioInPath) {
            fastArgs.push(
              '-i',
              videoInPath,
              '-i',
              audioInPath,
              '-map',
              '0:v:0',
              '-map',
              '1:a:0',
              '-c:v',
              'copy',
              '-c:a',
              'aac',
              '-profile:a',
              'aac_low',
              '-ar',
              '48000',
              '-ac',
              '2',
              '-b:a',
              '128k',
              '-shortest'
            );
          } else if (probe.hasAudio && probe.isAac48kStereo) {
            fastArgs.push(
              '-i',
              videoInPath,
              '-map',
              '0:v:0',
              '-map',
              '0:a:0',
              '-c:v',
              'copy',
              '-c:a',
              'copy'
            );
          } else if (probe.hasAudio) {
            fastArgs.push(
              '-i',
              videoInPath,
              '-map',
              '0:v:0',
              '-map',
              '0:a:0',
              '-c:v',
              'copy',
              '-c:a',
              'aac',
              '-profile:a',
              'aac_low',
              '-ar',
              '48000',
              '-ac',
              '2',
              '-b:a',
              '128k'
            );
          } else {
            fastArgs.push(
              '-i',
              videoInPath,
              '-f',
              'lavfi',
              '-i',
              'anullsrc=channel_layout=stereo:sample_rate=48000',
              '-map',
              '0:v:0',
              '-map',
              '1:a:0',
              '-c:v',
              'copy',
              '-c:a',
              'aac',
              '-profile:a',
              'aac_low',
              '-ar',
              '48000',
              '-ac',
              '2',
              '-b:a',
              '128k',
              '-shortest'
            );
          }

          fastArgs.push('-movflags', '+faststart', outPath);
          await runFfmpeg(fastArgs, 45_000);

          const outBuffer = readValidMp4Output(outPath);
          const outHash = computeVideoSha256(outBuffer);
          markVideoHashFinalized(outHash);
          return {
            buffer: outBuffer,
            mimeType: 'video/mp4',
            sha256: outHash,
            normalized: true,
          };
        } catch (fastErr) {
          // If the host blocked FFmpeg threads (`EAGAIN`) and we already have a valid H.264+AAC MP4
          // (without separate WAV audio to mux), pass the original valid MP4 straight through!
          if (!audioInPath && mp4Info.isMp4 && mp4Info.hasH264 && mp4Info.hasAac) {
            console.warn(
              '[videoNormalizer] FFmpeg remux skipped due to host resource limit; using valid H.264+AAC MP4:',
              fastErr
            );
            markVideoHashFinalized(inputHash);
            return {
              buffer: videoBuffer,
              mimeType: 'video/mp4',
              sha256: inputHash,
              normalized: false,
            };
          }
          if (isThreadResourceError(fastErr)) {
            // Do NOT escalate to heavier libx264 transcode when the server is already out of pthreads!
            throw new Error(
              'O servidor de hospedagem atingiu o limite temporário de threads do FFmpeg. Aguarde 5 segundos e tente novamente.'
            );
          }
          console.warn(
            '[videoNormalizer] Fast stream-copy path failed, trying single-thread transcode:',
            fastErr
          );
          safeUnlink(outPath);
        }
      }

      // FALLBACK PATH (strictly single-threaded transcode for WebM or non-H.264 files)
      const transcodeArgs: string[] = [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-threads',
        '1',
      ];

      if (audioInPath) {
        transcodeArgs.push(
          '-threads',
          '1',
          '-i',
          videoInPath,
          '-i',
          audioInPath,
          '-map',
          '0:v:0',
          '-map',
          '1:a:0'
        );
      } else if (probe.hasAudio) {
        transcodeArgs.push('-threads', '1', '-i', videoInPath, '-map', '0:v:0', '-map', '0:a:0');
      } else {
        transcodeArgs.push(
          '-threads',
          '1',
          '-i',
          videoInPath,
          '-f',
          'lavfi',
          '-i',
          'anullsrc=channel_layout=stereo:sample_rate=48000',
          '-map',
          '0:v:0',
          '-map',
          '1:a:0'
        );
      }

      transcodeArgs.push(
        '-filter_threads',
        '1',
        '-filter_complex_threads',
        '1',
        '-vf',
        'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1',
        '-c:v',
        'libx264',
        '-threads',
        '1',
        '-x264-params',
        'threads=1:lookahead_threads=1:sliced_threads=0:rc_lookahead=10',
        '-profile:v',
        'main',
        '-level:v',
        '4.1',
        '-pix_fmt',
        'yuv420p',
        '-r',
        '30',
        '-vsync',
        'cfr',
        '-g',
        '60',
        '-keyint_min',
        '30',
        '-sc_threshold',
        '0',
        '-preset',
        'ultrafast',
        '-crf',
        '22',
        '-maxrate',
        '5000k',
        '-bufsize',
        '10000k',
        '-c:a',
        'aac',
        '-profile:a',
        'aac_low',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-b:a',
        '128k',
        '-shortest',
        '-movflags',
        '+faststart',
        outPath
      );

      try {
        await runFfmpeg(transcodeArgs, 90_000);
        const outBuffer = readValidMp4Output(outPath);
        const outHash = computeVideoSha256(outBuffer);
        markVideoHashFinalized(outHash);
        return {
          buffer: outBuffer,
          mimeType: 'video/mp4',
          sha256: outHash,
          normalized: true,
        };
      } catch (transcodeErr) {
        // Final safety net: if the original input was already a valid H.264+AAC MP4 and shared hosting rejected ffmpeg threads,
        // allow the already-valid MP4 to proceed instead of failing publication.
        if (!audioInPath && mp4Info.isMp4 && mp4Info.hasH264 && mp4Info.hasAac) {
          console.warn(
            '[videoNormalizer] Using original valid H.264+AAC MP4 after ffmpeg limit:',
            transcodeErr
          );
          markVideoHashFinalized(inputHash);
          return {
            buffer: videoBuffer,
            mimeType: 'video/mp4',
            sha256: inputHash,
            normalized: false,
          };
        }
        if (isThreadResourceError(transcodeErr)) {
          throw new Error(
            'O servidor de hospedagem atingiu o limite temporário de threads ao converter o vídeo. Aguarde alguns segundos e tente novamente.'
          );
        }
        throw transcodeErr;
      }
    } finally {
      safeUnlink(videoInPath);
      safeUnlink(audioInPath);
      safeUnlink(outPath);
    }
  });
}
