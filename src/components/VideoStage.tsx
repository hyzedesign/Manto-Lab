import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  LayoutGrid,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { JerseyConcept } from '../types/jersey';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  renderStaticFlatSketchPlate,
  renderVideoFrame,
} from '../engine/jerseyRenderer';
import {
  CoverTheme,
  downloadVideoCoverPng,
  getDefaultCoverHeadline,
  renderVideoCover,
} from '../engine/coverRenderer';
import {
  AudioPlaybackController,
  computeSyncedVideoDuration,
  decodeNarrationDurationSec,
  startStudioAudioEngine,
  VIDEO_DURATION_SEC,
} from '../engine/studioAudio';
import { ensureSupplierLogoLoaded, subscribeCrestLoaded } from '../engine/crestRenderer';
import type { RecordedVideoAsset } from './SocialPublishPanel';

interface VideoStageProps {
  concept: JerseyConcept;
  currentTime: number;
  onTimeChange: (timeSec: number) => void;
  narrationBase64: string | null;
  narrationEnabled: boolean;
  onToggleNarration: () => void;
  crestVersion: number;
  onVideoExported?: (asset: RecordedVideoAsset) => void;
  exportRequestNonce?: number;
  onExportStateChange?: (exporting: boolean) => void;
}

function formatClock(sec: number, maxSec: number = VIDEO_DURATION_SEC): string {
  const clamped = Math.max(0, Math.min(maxSec, sec));
  const whole = Math.floor(clamped);
  const tenths = Math.floor((clamped - whole) * 10);
  return `${String(whole).padStart(2, '0')}.${tenths}s`;
}

function getPreferredVideoMime(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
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

export const VideoStage: React.FC<VideoStageProps> = ({
  concept,
  currentTime,
  onTimeChange,
  narrationBase64,
  narrationEnabled,
  onToggleNarration,
  crestVersion,
  onVideoExported,
  exportRequestNonce = 0,
  onExportStateChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioRef = useRef<AudioPlaybackController | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const exportCancelledRef = useRef<boolean>(false);

  const [stageMode, setStageMode] = useState<'video' | 'cover'>('video');
  const [coverTheme, setCoverTheme] = useState<CoverTheme>('studio-offwhite');
  const [coverRevealClub, setCoverRevealClub] = useState<boolean>(true);
  const [coverHeadline, setCoverHeadline] = useState<string>('');
  const [showCoverSafeGrid, setShowCoverSafeGrid] = useState<boolean>(false);
  const [coverExportMessage, setCoverExportMessage] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [loadedTick, setLoadedTick] = useState(0);
  const [narrationDurationSec, setNarrationDurationSec] = useState<number | null>(null);
  const lastExportNonceRef = useRef(exportRequestNonce);
  const isExportingRef = useRef(false);

  const effectiveDurationSec = computeSyncedVideoDuration(narrationDurationSec, narrationEnabled);

  useEffect(() => {
    ensureSupplierLogoLoaded();
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!narrationBase64) {
      setNarrationDurationSec(null);
      return;
    }
    decodeNarrationDurationSec(narrationBase64).then((dur) => {
      if (!cancelled) {
        setNarrationDurationSec(dur);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [narrationBase64]);

  const configureCanvasResolution = useCallback(
    (canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, scale: 1 | 2) => {
      const targetW = CANVAS_WIDTH * scale;
      const targetH = CANVAS_HEIGHT * scale;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
    },
    []
  );

  useEffect(() => {
    isExportingRef.current = isExporting;
    onExportStateChange?.(isExporting);
  }, [isExporting, onExportStateChange]);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.stop();
      audioRef.current = null;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    stopAudio();
    setIsPlaying(false);
  }, [stopAudio]);

  // Repaint automatically when an official crest image or webfont finishes loading
  useEffect(() => {
    const unsubCrest = subscribeCrestLoaded(() => {
      setLoadedTick((n) => n + 1);
    });
    let cancelled = false;
    const onFontsDone = () => {
      if (!cancelled) setLoadedTick((n) => n + 1);
    };
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(onFontsDone).catch(() => {});
      document.fonts.addEventListener?.('loadingdone', onFontsDone);
    }
    return () => {
      cancelled = true;
      unsubCrest();
      if (typeof document !== 'undefined' && 'fonts' in document) {
        document.fonts.removeEventListener?.('loadingdone', onFontsDone);
      }
    };
  }, []);

  // Proactively load custom WOFF/Google fonts whenever selected typography changes
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    let cancelled = false;
    const families = [
      '400 36px "Greek-Freak"',
      '400 36px "LT Glockenspiel Black"',
      '400 36px "Mexican Fiesta Bold"',
      '400 36px "Kelvinized"',
      '700 36px "Oswald"',
    ];
    Promise.allSettled(families.map((f) => document.fonts.load(f)))
      .then(() => {
        if (!cancelled) setLoadedTick((n) => n + 1);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [concept.fontStyle, concept.numberFontStyle]);

  // Paint frame or spoiler-free cover at 2x Retina sharpness during preview
  useEffect(() => {
    if (isExportingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    configureCanvasResolution(canvas, ctx, 2);
    if (stageMode === 'cover') {
      renderVideoCover(ctx, concept, {
        theme: coverTheme,
        revealClub: coverRevealClub,
        customHeadline: coverHeadline,
        showSafeGrid: showCoverSafeGrid,
      });
    } else {
      renderVideoFrame(ctx, concept, currentTime);
    }
  }, [
    concept,
    currentTime,
    loadedTick,
    crestVersion,
    configureCanvasResolution,
    stageMode,
    coverTheme,
    coverRevealClub,
    coverHeadline,
    showCoverSafeGrid,
  ]);

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [stopPlayback]);

  const conceptIdRef = useRef(concept.id);
  const lastClubIdRef = useRef(concept.clubId);
  useEffect(() => {
    if (conceptIdRef.current !== concept.id) {
      conceptIdRef.current = concept.id;
      if (isPlaying && !isExporting) {
        stopPlayback();
      }
    }
    if (lastClubIdRef.current !== concept.clubId) {
      lastClubIdRef.current = concept.clubId;
      setCoverHeadline('');
      setCoverExportMessage(null);
    }
  }, [concept.id, concept.clubId, isPlaying, isExporting, stopPlayback]);

  const handlePlayPause = async () => {
    if (isExporting) return;

    if (isPlaying) {
      stopPlayback();
      return;
    }

    const targetDuration = effectiveDurationSec;
    const isAtEnd =
      currentTime >= targetDuration - 0.15 ||
      (currentTime >= VIDEO_DURATION_SEC - 0.15 && currentTime <= VIDEO_DURATION_SEC + 0.15);
    const startOffset = isAtEnd ? 0 : currentTime;
    onTimeChange(startOffset);
    setIsPlaying(true);

    if (sfxEnabled || (narrationEnabled && narrationBase64)) {
      try {
        audioRef.current = await startStudioAudioEngine({
          concept,
          startOffsetSec: startOffset,
          videoDurationSec: targetDuration,
          narrationBase64,
          narrationEnabled,
          sfxEnabled,
          captureForExport: false,
          muteSpeakers: false,
        });
      } catch (err) {
        console.warn('Audio playback skipped:', err);
      }
    }

    const startWallMs = performance.now();
    const tick = (nowMs: number) => {
      const elapsed = startOffset + (nowMs - startWallMs) / 1000;
      if (elapsed >= targetDuration) {
        onTimeChange(targetDuration);
        stopPlayback();
        return;
      }
      onTimeChange(elapsed);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const handleRestart = () => {
    if (isExporting) return;
    stopPlayback();
    onTimeChange(0);
  };

  const handleToggleSfx = () => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    if (!next && isPlaying) {
      stopAudio();
    }
  };

  const handleDownloadStaticPng = () => {
    const offscreen = document.createElement('canvas');
    renderStaticFlatSketchPlate(offscreen, concept);
    const url = offscreen.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `molde-2d-${concept.clubId}.png`;
    a.click();
  };

  const restorePreviewCanvas = useCallback(
    (timeToPaint: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      configureCanvasResolution(canvas, ctx, 2);
      renderVideoFrame(ctx, concept, timeToPaint);
    },
    [concept, configureCanvasResolution]
  );

  const handleCancelExport = () => {
    exportCancelledRef.current = true;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    stopPlayback();
    isExportingRef.current = false;
    setIsExporting(false);
    setExportProgress(0);
    setExportMessage(null);
    restorePreviewCanvas(currentTime);
  };

  const handleDownloadCoverPng = () => {
    downloadVideoCoverPng(concept, {
      theme: coverTheme,
      revealClub: coverRevealClub,
      customHeadline: coverHeadline,
    });
    setCoverExportMessage(
      'Capa 1080×1920 sem spoiler baixada (pronta para Shorts, Reels e Facebook).'
    );
  };

  const handleExportVideo = async () => {
    if (isExporting) return;
    setStageMode('video');
    stopPlayback();
    setExportError(null);
    setExportMessage(null);

    if (typeof MediaRecorder === 'undefined') {
      setExportError('Seu navegador não suporta exportação direta via MediaRecorder.');
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    exportCancelledRef.current = false;
    isExportingRef.current = true;
    setIsExporting(true);
    setExportProgress(0);

    try {
      // Switch canvas to exact 1080x1920 Full HD for Reels/TikTok/Shorts compliance
      configureCanvasResolution(canvas, ctx, 1);
      renderVideoFrame(ctx, concept, 0);
      onTimeChange(0);

      const targetDuration = effectiveDurationSec;
      const audioController = await startStudioAudioEngine({
        concept,
        startOffsetSec: 0,
        videoDurationSec: targetDuration,
        narrationBase64,
        narrationEnabled,
        sfxEnabled,
        captureForExport: true,
        muteSpeakers: !sfxEnabled && !(narrationEnabled && narrationBase64),
      });
      audioRef.current = audioController;

      const videoStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
      if (audioController.stream) {
        tracks.push(...audioController.stream.getAudioTracks());
      }
      const combinedStream = new MediaStream(tracks);

      const { mimeType, ext } = getPreferredVideoMime();
      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 14_000_000,
      });
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stopAudio();
        if (!exportCancelledRef.current && chunks.length > 0) {
          const blob = new Blob(chunks, { type: mimeType });
          onVideoExported?.({
            blob,
            ext,
            mimeType,
            clubId: concept.clubId,
            clubName: concept.clubName,
            createdAt: Date.now(),
          });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `manto-lab-${concept.clubId}-1080x1920.${ext}`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 10_000);
          setExportMessage(
            `Vídeo 1080×1920 HD (${targetDuration.toFixed(1)}s, .${ext}) exportado e anexado ao painel de publicação.`
          );
        }
        isExportingRef.current = false;
        setIsExporting(false);
        setExportProgress(0);
        restorePreviewCanvas(targetDuration);
      };

      recorder.start(250);
      const startWallMs = performance.now();

      const recordTick = (nowMs: number) => {
        if (exportCancelledRef.current) return;
        const elapsed = (nowMs - startWallMs) / 1000;
        if (elapsed >= targetDuration) {
          renderVideoFrame(ctx, concept, targetDuration);
          onTimeChange(targetDuration);
          setExportProgress(100);
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
          return;
        }
        renderVideoFrame(ctx, concept, elapsed);
        onTimeChange(elapsed);
        setExportProgress(Math.min(99, Math.round((elapsed / targetDuration) * 100)));
        rafRef.current = requestAnimationFrame(recordTick);
      };
      rafRef.current = requestAnimationFrame(recordTick);
    } catch (err) {
      stopPlayback();
      isExportingRef.current = false;
      setIsExporting(false);
      restorePreviewCanvas(currentTime);
      setExportError(
        err instanceof Error ? err.message : 'Falha ao gravar o vídeo 1080×1920.'
      );
    }
  };

  useEffect(() => {
    if (exportRequestNonce > lastExportNonceRef.current) {
      lastExportNonceRef.current = exportRequestNonce;
      void handleExportVideo();
    }
  });

  return (
    <div className="bg-white border border-[#E4E4E0] rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 sm:gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-base sm:text-lg font-semibold tracking-tight text-[#111113] truncate">
            {stageMode === 'cover' ? 'Capa 9:16 (Sem Spoiler)' : 'Prévia Vertical 9:16'}
          </h2>
          <p className="text-[11px] sm:text-xs text-[#6B6B72] mt-0.5 tabular-nums truncate">
            {stageMode === 'cover'
              ? '1080 × 1920 px · YouTube Shorts, Reels e Facebook'
              : `1080 × 1920 px · ${effectiveDurationSec.toFixed(1)}s · Reels, TikTok e Shorts`}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadStaticPng}
          className="inline-flex items-center gap-1.5 px-3 min-h-[40px] sm:min-h-0 py-2 text-xs font-medium text-[#111113] bg-[#F4F4F0] hover:bg-[#EAEAE4] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
          title="Baixar prancha estática 2D Ultra-HD (3200×2400)"
        >
          <ImageIcon className="w-3.5 h-3.5" />
          Molde PNG 4K
        </button>
      </div>

      {/* Mode Switcher: Video 19s vs Spoiler-Free Cover */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F4F0] rounded-xl border border-[#E4E4E0]">
        <button
          type="button"
          disabled={isExporting}
          onClick={() => setStageMode('video')}
          className={`min-h-[38px] sm:min-h-0 py-1.5 px-2.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
            stageMode === 'video'
              ? 'bg-[#111113] text-white shadow-xs'
              : 'text-[#52525B] hover:text-[#111113]'
          }`}
        >
          <Film className="w-3.5 h-3.5" />
          Vídeo 19s
        </button>
        <button
          type="button"
          disabled={isExporting}
          onClick={() => {
            if (isPlaying) stopPlayback();
            setStageMode('cover');
          }}
          className={`min-h-[38px] sm:min-h-0 py-1.5 px-2.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
            stageMode === 'cover'
              ? 'bg-[#111113] text-white shadow-xs'
              : 'text-[#52525B] hover:text-[#111113]'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          Capa Sem Spoiler
        </button>
      </div>

      {/* 2x Retina preview (2160x3840) -> exact 1080x1920 14Mbps export */}
      <div className="relative mx-auto w-full max-w-[282px] sm:max-w-[332px] aspect-[9/16] bg-[#111113] rounded-2xl sm:rounded-xl overflow-hidden border border-[#27272A]">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH * 2}
          height={CANVAS_HEIGHT * 2}
          className="w-full h-full object-contain block"
        />

        {isExporting && (
          <div className="absolute inset-x-3 bottom-3 bg-[#111113]/92 backdrop-blur-sm border border-white/15 rounded-xl p-3 text-white">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium">Renderizando 1080×1920...</span>
              <span className="font-mono tabular-nums">{exportProgress}%</span>
            </div>
            <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2563EB] transition-[width] duration-150"
                style={{ width: `${exportProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {stageMode === 'cover' ? (
        <div className="flex flex-col gap-3 pt-1">
          {/* Cover Theme Selector */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-[#52525B]">Estilo da Capa</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['studio-offwhite', 'Off-White'],
                  ['dark-hype', 'Dark Estúdio'],
                  ['blueprint-pro', 'Molde 2D'],
                ] as Array<[CoverTheme, string]>
              ).map(([themeId, label]) => (
                <button
                  key={themeId}
                  type="button"
                  onClick={() => setCoverTheme(themeId)}
                  className={`min-h-[40px] sm:min-h-0 py-1.5 px-2 text-xs font-medium rounded-xl sm:rounded-lg border transition-colors cursor-pointer ${
                    coverTheme === themeId
                      ? 'bg-[#111113] text-white border-[#111113]'
                      : 'bg-[#F8F8F6] text-[#52525B] border-[#E4E4E0] hover:text-[#111113]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Mystery Level Selector */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setCoverRevealClub(true)}
              className={`min-h-[42px] sm:min-h-0 py-2 px-2.5 text-xs font-medium rounded-xl sm:rounded-lg border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                coverRevealClub
                  ? 'bg-[#111113] text-white border-[#111113]'
                  : 'bg-[#F8F8F6] text-[#52525B] border-[#E4E4E0] hover:text-[#111113]'
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              Mostrar Clube
            </button>
            <button
              type="button"
              onClick={() => setCoverRevealClub(false)}
              className={`min-h-[42px] sm:min-h-0 py-2 px-2.5 text-xs font-medium rounded-xl sm:rounded-lg border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                !coverRevealClub
                  ? 'bg-[#111113] text-white border-[#111113]'
                  : 'bg-[#F8F8F6] text-[#52525B] border-[#E4E4E0] hover:text-[#111113]'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
              Mistério Total
            </button>
          </div>

          {/* Editable Headline + 4:5 Safe Grid Toggle */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#52525B]">
                Chamada na Capa (Opcional)
              </span>
              <button
                type="button"
                onClick={() => setShowCoverSafeGrid((v) => !v)}
                className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                  showCoverSafeGrid
                    ? 'bg-[#2563EB]/12 text-[#2563EB]'
                    : 'bg-[#F4F4F0] text-[#52525B] hover:text-[#111113]'
                }`}
                title="Mostra o recorte 4:5 da grade do Instagram e Facebook (não sai no PNG baixado)"
              >
                <LayoutGrid className="w-3 h-3" />
                Guia 4:5
              </button>
            </div>
            <input
              type="text"
              maxLength={46}
              value={coverHeadline}
              onChange={(e) => setCoverHeadline(e.target.value)}
              placeholder={getDefaultCoverHeadline(concept, coverRevealClub)}
              className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#111113] bg-[#F8F8F6] border border-[#E4E4E0] rounded-xl sm:rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
            />
          </div>

          <button
            type="button"
            onClick={handleDownloadCoverPng}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] rounded-xl transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Baixar Capa PNG (1080×1920)
          </button>

          {coverExportMessage && (
            <p className="text-xs text-[#15803D] flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{coverExportMessage}</span>
            </p>
          )}
        </div>
      ) : (
        <>
          {/* Timeline Scrubber */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-mono text-[#52525B] tabular-nums">
              <span>{formatClock(currentTime, effectiveDurationSec)}</span>
              <span>{effectiveDurationSec.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={effectiveDurationSec}
              step={0.05}
              value={Math.min(currentTime, effectiveDurationSec)}
              disabled={isExporting}
              onChange={(e) => {
                if (isPlaying) stopPlayback();
                onTimeChange(Number(e.target.value));
              }}
              aria-label="Linha do tempo da animação do vídeo"
              className="w-full accent-[#2563EB] cursor-pointer h-2 sm:h-1.5 bg-[#E4E4E0] rounded-lg"
            />

            {/* Quick 5-Stage Scrub Tabs */}
            <div className="grid grid-cols-5 gap-1 pt-1">
              {concept.stageCaptions.map((stage, idx) => {
                const active =
                  currentTime >= stage.startSec &&
                  (idx === concept.stageCaptions.length - 1
                    ? currentTime <= effectiveDurationSec
                    : currentTime < stage.endSec);
                return (
                  <button
                    key={stage.id}
                    type="button"
                    disabled={isExporting}
                    onClick={() => {
                      if (isPlaying) stopPlayback();
                      onTimeChange(stage.startSec + 0.35);
                    }}
                    className={`px-1 sm:px-1.5 min-h-[38px] sm:min-h-0 py-1.5 text-[10px] sm:text-[11px] font-medium rounded-lg sm:rounded-md transition-colors truncate cursor-pointer ${
                      active
                        ? 'bg-[#111113] text-white'
                        : 'bg-[#F4F4F0] text-[#52525B] hover:text-[#111113]'
                    }`}
                  >
                    {stage.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transport & Contextual Audio Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECECE7]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isExporting}
                onClick={handlePlayPause}
                className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] sm:min-h-0 py-2 text-xs font-semibold text-white bg-[#111113] hover:bg-[#27272A] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Pausar' : 'Reproduzir'}
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={handleRestart}
                className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 p-2 inline-flex items-center justify-center text-[#52525B] hover:text-[#111113] hover:bg-[#F4F4F0] rounded-xl sm:rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                aria-label="Reiniciar vídeo"
                title="Reiniciar do início"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleToggleSfx}
                className={`inline-flex items-center justify-center gap-1 px-2.5 min-h-[44px] sm:min-h-0 py-1.5 text-xs font-medium rounded-xl sm:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sfxEnabled
                    ? 'bg-[#F4F4F0] text-[#111113]'
                    : 'bg-[#F4F4F0] text-[#A1A1AA]'
                }`}
                title="Cliques de mouse e digitação sincronizados"
              >
                {sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                Cliques
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleNarration}
              className={`px-3 min-h-[44px] sm:min-h-0 py-1.5 text-xs font-medium rounded-xl sm:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                narrationEnabled && narrationBase64
                  ? 'bg-[#2563EB]/10 text-[#2563EB]'
                  : 'bg-[#F4F4F0] text-[#52525B] hover:text-[#111113]'
              }`}
            >
              {narrationBase64
                ? narrationEnabled
                  ? 'Voz IA ativa'
                  : 'Voz IA pausada'
                : 'Sem voz IA'}
            </button>
          </div>

          {/* Primary Video Export Action */}
          <div className="pt-1 flex flex-col gap-2">
            {isExporting ? (
              <button
                type="button"
                onClick={handleCancelExport}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-xl transition-colors cursor-pointer"
              >
                <Square className="w-4 h-4" />
                Cancelar gravação ({exportProgress}%)
              </button>
            ) : (
              <button
                type="button"
                onClick={handleExportVideo}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] rounded-xl transition-all cursor-pointer"
              >
                <Film className="w-4 h-4" />
                Exportar Vídeo 1080×1920 ({effectiveDurationSec.toFixed(1)}s)
              </button>
            )}

            {exportMessage && (
              <p className="text-xs text-[#15803D] flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{exportMessage}</span>
              </p>
            )}
            {exportError && <p className="text-xs text-[#B91C1C]">{exportError}</p>}
          </div>
        </>
      )}
    </div>
  );
};
