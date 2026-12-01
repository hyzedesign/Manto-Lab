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

interface ProbeInfo {
  isH264: boolean;
  isYuv420p: boolean;
  hasAudio: boolean;
  isAac48kStereo: boolean;
}

async function probeMediaStreams(ffmpegBin: string, inputPath: string): Promise<ProbeInfo> {
  let stderr = '';
  try {
    await execFileAsync(ffmpegBin, ['-threads', '1', '-hide_banner', '-i', inputPath], {
      timeout: 15_000,
      maxBuffer: 2 * 1024 * 1024,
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

  const isH264 = /Video:\s*h264/i.test(videoLine);
  const isYuv420p = /yuv420p/i.test(videoLine) || isH264;
  const hasAudio = Boolean(audioLine);
  const isAac48kStereo =
    /Audio:\s*aac/i.test(audioLine) &&
    /48000\s*Hz/i.test(audioLine) &&
    /stereo/i.test(audioLine);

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
 * faststart MP4 while staying strictly single-threaded (`-threads 1` + `-c:v copy` fast-path) so
 * shared hosting thread/PID caps (e.g. Hostinger `Resource temporarily unavailable`) are NEVER hit.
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

  ensureTmpDir();
  const ffmpegBin = getFfmpegBinary();
  const token = crypto.randomBytes(16).toString('hex');
  const inExt = (options?.videoMimeType || '').toLowerCase().includes('webm') ? 'webm' : 'mp4';
  const videoInPath = path.join(FFMPEG_TMP_DIR, `${token}-in.${inExt}`);
  const audioInPath = options?.audioWavBuffer
    ? path.join(FFMPEG_TMP_DIR, `${token}-audio.wav`)
    : null;
  const outPath = path.join(FFMPEG_TMP_DIR, `${token}-out.mp4`);

  const runFfmpeg = async (args: string[], timeoutMs = 90_000) => {
    await execFileAsync(ffmpegBin, args, {
      timeout: timeoutMs,
      maxBuffer: 4 * 1024 * 1024,
      env: {
        ...process.env,
        // Cap OpenMP / pthread pools strictly to 1 thread for Hostinger shared hosting PID limits
        OMP_NUM_THREADS: '1',
      },
    });
  };

  try {
    fs.writeFileSync(videoInPath, videoBuffer, { mode: 0o600 });
    if (audioInPath && options?.audioWavBuffer) {
      fs.writeFileSync(audioInPath, options.audioWavBuffer, { mode: 0o600 });
    }

    const probe = await probeMediaStreams(ffmpegBin, videoInPath);

    // FAST PATH (ZERO video decoding, ZERO libx264 threads, < 0.3s, immune to Hostinger EAGAIN!):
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
          // Mux H.264 video stream + separate 48kHz WAV audio into AAC-LC stereo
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
          // Pure remux with faststart (zero audio or video re-encoding!)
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
          // Video stream-copy + standardize audio to AAC-LC 48kHz stereo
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
          // Video stream-copy + silent 48kHz stereo AAC track so Instagram Reels never rejects silent MP4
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
        console.warn('[videoNormalizer] Fast stream-copy path failed, trying single-thread transcode:', fastErr);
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
      // Safety net: if the original input was already a valid H.264+AAC MP4 and shared hosting rejected ffmpeg threads,
      // allow the already-valid MP4 to proceed instead of failing publication.
      if (probe.isH264 && probe.hasAudio && inExt === 'mp4' && videoBuffer.subarray(4, 8).toString('ascii') === 'ftyp') {
        console.warn('[videoNormalizer] Using original valid H.264+AAC MP4 after ffmpeg limit:', transcodeErr);
        return {
          buffer: videoBuffer,
          mimeType: 'video/mp4',
          sha256: inputHash,
          normalized: false,
        };
      }
      throw transcodeErr;
    }
  } finally {
    safeUnlink(videoInPath);
    safeUnlink(audioInPath);
    safeUnlink(outPath);
  }
}
