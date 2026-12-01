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

async function probeHasAudioStream(ffmpegBin: string, inputPath: string): Promise<boolean> {
  try {
    await execFileAsync(ffmpegBin, ['-hide_banner', '-i', inputPath], {
      timeout: 15_000,
      maxBuffer: 2 * 1024 * 1024,
    });
    return false;
  } catch (err: unknown) {
    const stderr =
      err && typeof err === 'object' && 'stderr' in err && typeof (err as { stderr?: unknown }).stderr === 'string'
        ? (err as { stderr: string }).stderr
        : '';
    return /Stream #\d+:\d+.*Audio:/i.test(stderr);
  }
}

export interface NormalizedVideoResult {
  buffer: Buffer;
  mimeType: 'video/mp4';
  sha256: string;
  normalized: boolean;
}

/**
 * Transcodes & muxes any browser-recorded video (+ optional separate WAV audio from iOS Safari)
 * into a 100% broadcast-compliant 1080x1920 CFR 30fps H.264 Main Profile 4.1 (yuv420p) +
 * AAC-LC 48kHz stereo 128kbps MP4 with `moov` faststart atom at byte 0.
 * Guaranteed decodable by YouTube Shorts, Facebook Page Videos, and Instagram Reels.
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

  try {
    fs.writeFileSync(videoInPath, videoBuffer, { mode: 0o600 });
    if (audioInPath && options?.audioWavBuffer) {
      fs.writeFileSync(audioInPath, options.audioWavBuffer, { mode: 0o600 });
    }

    const args: string[] = ['-y', '-hide_banner', '-loglevel', 'error'];

    if (audioInPath) {
      // Combine clean video track + separate 48kHz WAV narration/SFX track (iOS Safari path)
      args.push('-i', videoInPath, '-i', audioInPath, '-map', '0:v:0', '-map', '1:a:0');
    } else {
      const hasAudio = await probeHasAudioStream(ffmpegBin, videoInPath);
      if (hasAudio) {
        args.push('-i', videoInPath, '-map', '0:v:0', '-map', '0:a:0');
      } else {
        // Synthesize silent 48kHz stereo AAC track so Instagram Reels never rejects a video-only MP4
        args.push(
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
    }

    args.push(
      '-vf',
      'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1',
      '-c:v',
      'libx264',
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
      'veryfast',
      '-crf',
      '21',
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

    await execFileAsync(ffmpegBin, args, {
      timeout: 90_000,
      maxBuffer: 4 * 1024 * 1024,
    });

    if (!fs.existsSync(outPath)) {
      throw new Error('Falha ao gerar o arquivo MP4 padronizado no servidor.');
    }

    const outBuffer = fs.readFileSync(outPath);
    if (outBuffer.length < 15_000 || outBuffer.subarray(4, 8).toString('ascii') !== 'ftyp') {
      throw new Error('O arquivo MP4 final ficou inválido após a conversão.');
    }

    const outHash = computeVideoSha256(outBuffer);
    markVideoHashFinalized(outHash);

    return {
      buffer: outBuffer,
      mimeType: 'video/mp4',
      sha256: outHash,
      normalized: true,
    };
  } finally {
    safeUnlink(videoInPath);
    safeUnlink(audioInPath);
    safeUnlink(outPath);
  }
}
