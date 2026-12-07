import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Send,
  Shuffle,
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
import { subscribeCustomPatternLoaded } from '../engine/customPatternStore';
import type { RecordedVideoAsset } from './SocialPublishPanel';

interface VideoStageProps {
  concept: JerseyConcept;
  currentTime: number;
  onTimeChange: (timeSec: number) => void;
  narrationBase64: string | null;
  narrationEnabled: boolean;
  onToggleNarration: () => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  crestVersion: number;
  customPatternVersion?: number;
  coverTheme: CoverTheme;
  onCoverThemeChange: (theme: CoverTheme) => void;
  coverRevealClub: boolean;
  onCoverRevealClubChange: (reveal: boolean) => void;
  coverHeadline: string;
  onCoverHeadlineChange: (headline: string) => void;
  recordedVideo: RecordedVideoAsset | null;
  isRenderingVideo: boolean;
  renderProgress: number;
  renderStageLabel: string;
  renderError: string | null;
  onRenderVideo: (opts?: { autoDownload?: boolean }) => Promise<RecordedVideoAsset | null>;
  onCancelRender: () => void;
  onGoToPublish?: () => void;
  onSaveRenderedToQueue?: () => Promise<boolean>;
  isSavingToQueue?: boolean;
  queueSaveStage?: string | null;
  queueSaveError?: string | null;
  savedQueueNotice?: string | null;
  readyQueueCount?: number;
  onGoToQueue?: () => void;
  onDrawNextClub?: () => void;
}

function formatClock(sec: number, maxSec: number = VIDEO_DURATION_SEC): string {
  const clamped = Math.max(0, Math.min(maxSec, sec));
  const whole = Math.floor(clamped);
  const tenths = Math.floor((clamped - whole) * 10);
  return `${String(whole).padStart(2, '0')}.${tenths}s`;
}

export const VideoStage: React.FC<VideoStageProps> = ({
  concept,
  currentTime,
  onTimeChange,
  narrationBase64,
  narrationEnabled,
  onToggleNarration,
  sfxEnabled,
  onToggleSfx,
  crestVersion,
  customPatternVersion = 0,
  coverTheme,
  onCoverThemeChange,
  coverRevealClub,
  onCoverRevealClubChange,
  coverHeadline,
  onCoverHeadlineChange,
  recordedVideo,
  isRenderingVideo,
  renderProgress,
  renderStageLabel,
  renderError,
  onRenderVideo,
  onCancelRender,
  onGoToPublish,
  onSaveRenderedToQueue,
  isSavingToQueue = false,
  queueSaveStage = null,
  queueSaveError = null,
  savedQueueNotice = null,
  readyQueueCount = 0,
  onGoToQueue,
  onDrawNextClub,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioRef = useRef<AudioPlaybackController | null>(null);

  const [stageMode, setStageMode] = useState<'video' | 'cover'>('video');
  const [showCoverSafeGrid, setShowCoverSafeGrid] = useState<boolean>(false);
  const [coverExportMessage, setCoverExportMessage] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [loadedTick, setLoadedTick] = useState(0);
  const [narrationDurationSec, setNarrationDurationSec] = useState<number | null>(null);

  const effectiveDurationSec = computeSyncedVideoDuration(narrationDurationSec, narrationEnabled);
  const videoMatchesCurrentClub = Boolean(
    recordedVideo && recordedVideo.clubId === concept.clubId
  );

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

  // Repaint automatically when an official crest, external pattern or webfont finishes loading
  useEffect(() => {
    const unsubCrest = subscribeCrestLoaded(() => {
      setLoadedTick((n) => n + 1);
    });
    const unsubPattern = subscribeCustomPatternLoaded(() => {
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
      unsubPattern();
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
    customPatternVersion,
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
      if (isPlaying) {
        stopPlayback();
      }
    }
    if (lastClubIdRef.current !== concept.clubId) {
      lastClubIdRef.current = concept.clubId;
      setCoverExportMessage(null);
    }
  }, [concept.id, concept.clubId, isPlaying, stopPlayback]);

  const handlePlayPause = async () => {
    if (isRenderingVideo) return;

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
    if (isRenderingVideo) return;
    stopPlayback();
    onTimeChange(0);
  };

  const handleToggleSfxClick = () => {
    if (sfxEnabled && isPlaying) {
      stopAudio();
    }
    onToggleSfx();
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

  const handleDownloadCoverPng = () => {
    downloadVideoCoverPng(concept, {
      theme: coverTheme,
      revealClub: coverRevealClub,
      customHeadline: coverHeadline,
    });
    setCoverExportMessage(
      'Capa 1080×1920 sem spoiler baixada (também enviada automaticamente ao publicar).'
    );
  };

  const handleDownloadRenderedVideo = () => {
    if (!recordedVideo) return;
    const url = URL.createObjectURL(recordedVideo.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manto-lab-${recordedVideo.clubId}-1080x1920.${recordedVideo.ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const handleRenderClick = async () => {
    if (isRenderingVideo) return;
    if (isPlaying) stopPlayback();
    setStageMode('video');
    await onRenderVideo({ autoDownload: false });
  };

  return (
    <div className="bg-[#14161B] border border-[#262A33] rounded-2xl p-4 sm:p-5 lg:p-4 flex flex-col gap-3.5 sm:gap-4 lg:gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-base sm:text-lg font-semibold tracking-tight text-[#F4F5F7] truncate">
            {stageMode === 'cover' ? 'Capa 9:16 (Sem Spoiler)' : 'Prévia Vertical 9:16'}
          </h2>
          <p className="text-[11px] sm:text-xs text-[#8E95A3] mt-0.5 tabular-nums truncate">
            {stageMode === 'cover'
              ? '1080 × 1920 px · Capa do Vídeo & Story Automático'
              : `1080 × 1920 px · ${effectiveDurationSec.toFixed(1)}s · MP4 30fps CFR`}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadStaticPng}
          className="inline-flex items-center gap-1.5 px-3 min-h-[40px] sm:min-h-0 py-2 text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
          title="Baixar prancha estática 2D Ultra-HD (3200×2400)"
        >
          <ImageIcon className="w-3.5 h-3.5" />
          Molde PNG 4K
        </button>
      </div>

      {/* Mode Switcher: Video vs Spoiler-Free Cover */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[#101217] rounded-xl border border-[#222630]">
        <button
          type="button"
          disabled={isRenderingVideo}
          onClick={() => setStageMode('video')}
          className={`min-h-[38px] sm:min-h-0 py-1.5 px-2.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
            stageMode === 'video'
              ? 'bg-[#232732] text-[#F4F5F7]'
              : 'text-[#8E95A3] hover:text-[#F4F5F7]'
          }`}
        >
          <Film className="w-3.5 h-3.5" />
          Vídeo {effectiveDurationSec.toFixed(0)}s
        </button>
        <button
          type="button"
          disabled={isRenderingVideo}
          onClick={() => {
            if (isPlaying) stopPlayback();
            setStageMode('cover');
          }}
          className={`min-h-[38px] sm:min-h-0 py-1.5 px-2.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
            stageMode === 'cover'
              ? 'bg-[#232732] text-[#F4F5F7]'
              : 'text-[#8E95A3] hover:text-[#F4F5F7]'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          Capa Sem Spoiler
        </button>
      </div>

      {/* 2x Retina preview (2160x3840) */}
      <div className="relative mx-auto w-full max-w-[282px] sm:max-w-[332px] lg:max-w-[260px] xl:max-w-[286px] aspect-[9/16] bg-[#090A0D] rounded-2xl sm:rounded-xl overflow-hidden border border-[#2D323E]">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH * 2}
          height={CANVAS_HEIGHT * 2}
          className="w-full h-full object-contain block"
        />

        {isRenderingVideo && (
          <div className="absolute inset-x-3 bottom-3 bg-[#0B0C0F]/92 backdrop-blur-sm border border-white/15 rounded-xl p-3 text-white">
            <div className="flex items-center justify-between text-xs mb-2 gap-2">
              <span className="font-medium truncate">
                {renderStageLabel || 'Renderizando MP4 1080×1920...'}
              </span>
              <span className="font-mono tabular-nums shrink-0">{renderProgress}%</span>
            </div>
            <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#3B82F6] transition-[width] duration-150"
                style={{ width: `${renderProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {stageMode === 'cover' ? (
        <div className="flex flex-col gap-3 pt-1">
          {/* Cover Theme Selector */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-[#A1A7B4]">Estilo da Capa</span>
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
                  onClick={() => onCoverThemeChange(themeId)}
                  className={`min-h-[40px] sm:min-h-0 py-1.5 px-2 text-xs font-medium rounded-xl sm:rounded-lg border transition-colors cursor-pointer ${
                    coverTheme === themeId
                      ? 'bg-[#F4F5F7] text-[#0B0C0F] border-[#F4F5F7]'
                      : 'bg-[#1C1F26] text-[#A1A7B4] border-[#2C313C] hover:text-[#F4F5F7]'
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
              onClick={() => onCoverRevealClubChange(false)}
              className={`min-h-[42px] sm:min-h-0 py-2 px-2.5 text-xs font-medium rounded-xl sm:rounded-lg border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                !coverRevealClub
                  ? 'bg-[#F4F5F7] text-[#0B0C0F] border-[#F4F5F7]'
                  : 'bg-[#1C1F26] text-[#A1A7B4] border-[#2C313C] hover:text-[#F4F5F7]'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
              Mistério Total
            </button>
            <button
              type="button"
              onClick={() => onCoverRevealClubChange(true)}
              className={`min-h-[42px] sm:min-h-0 py-2 px-2.5 text-xs font-medium rounded-xl sm:rounded-lg border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                coverRevealClub
                  ? 'bg-[#F4F5F7] text-[#0B0C0F] border-[#F4F5F7]'
                  : 'bg-[#1C1F26] text-[#A1A7B4] border-[#2C313C] hover:text-[#F4F5F7]'
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              Mostrar Clube
            </button>
          </div>

          {/* Editable Headline + 4:5 Safe Grid Toggle */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#A1A7B4]">
                Chamada na Capa (Opcional)
              </span>
              <button
                type="button"
                onClick={() => setShowCoverSafeGrid((v) => !v)}
                className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                  showCoverSafeGrid
                    ? 'bg-[#2563EB]/20 text-[#60A5FA]'
                    : 'bg-[#1C1F26] text-[#A1A7B4] hover:text-[#F4F5F7]'
                }`}
                title="Mostra o recorte 4:5 da grade do Instagram e Facebook (não sai no arquivo)"
              >
                <LayoutGrid className="w-3 h-3" />
                Guia 4:5
              </button>
            </div>
            <input
              type="text"
              maxLength={46}
              value={coverHeadline}
              onChange={(e) => onCoverHeadlineChange(e.target.value)}
              placeholder={getDefaultCoverHeadline(concept, coverRevealClub)}
              className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] placeholder:text-[#6B7280] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
            />
          </div>

          <button
            type="button"
            onClick={handleDownloadCoverPng}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] active:scale-[0.99] rounded-xl transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Baixar Capa PNG (1080×1920)
          </button>

          {coverExportMessage && (
            <p className="text-xs text-[#4ADE80] flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{coverExportMessage}</span>
            </p>
          )}
        </div>
      ) : (
        <>
          {/* Timeline Scrubber */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-mono text-[#A1A7B4] tabular-nums">
              <span>{formatClock(currentTime, effectiveDurationSec)}</span>
              <span>{effectiveDurationSec.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={effectiveDurationSec}
              step={0.05}
              value={Math.min(currentTime, effectiveDurationSec)}
              disabled={isRenderingVideo}
              onChange={(e) => {
                if (isPlaying) stopPlayback();
                onTimeChange(Number(e.target.value));
              }}
              aria-label="Linha do tempo da animação do vídeo"
              className="w-full accent-[#3B82F6] cursor-pointer h-2 sm:h-1.5 bg-[#262A33] rounded-lg"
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
                    disabled={isRenderingVideo}
                    onClick={() => {
                      if (isPlaying) stopPlayback();
                      onTimeChange(stage.startSec + 0.35);
                    }}
                    className={`px-1 sm:px-1.5 min-h-[38px] sm:min-h-0 py-1.5 text-[10px] sm:text-[11px] font-medium rounded-lg sm:rounded-md transition-colors truncate cursor-pointer ${
                      active
                        ? 'bg-[#F4F5F7] text-[#0B0C0F]'
                        : 'bg-[#1C1F26] text-[#949BA8] hover:text-[#F4F5F7]'
                    }`}
                  >
                    {stage.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transport & Contextual Audio Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1F232B]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isRenderingVideo}
                onClick={handlePlayPause}
                className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] sm:min-h-0 py-2 text-xs font-semibold text-[#0B0C0F] bg-[#F4F5F7] hover:bg-white active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Pausar' : 'Reproduzir'}
              </button>

              <button
                type="button"
                disabled={isRenderingVideo}
                onClick={handleRestart}
                className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 p-2 inline-flex items-center justify-center text-[#A1A7B4] hover:text-[#F4F5F7] hover:bg-[#1C1F26] rounded-xl sm:rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                aria-label="Reiniciar vídeo"
                title="Reiniciar do início"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleToggleSfxClick}
                className={`inline-flex items-center justify-center gap-1 px-2.5 min-h-[44px] sm:min-h-0 py-1.5 text-xs font-medium rounded-xl sm:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sfxEnabled
                    ? 'bg-[#1C1F26] text-[#F4F5F7]'
                    : 'bg-[#1C1F26] text-[#6B7280]'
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
                  ? 'bg-[#2563EB]/20 text-[#60A5FA]'
                  : 'bg-[#1C1F26] text-[#949BA8] hover:text-[#F4F5F7]'
              }`}
            >
              {narrationBase64
                ? narrationEnabled
                  ? 'Voz IA ativa'
                  : 'Voz IA pausada'
                : 'Sem voz IA'}
            </button>
          </div>

          {/* Primary Deterministic MP4 Render & Direct Publish / Queue Actions */}
          <div className="pt-1 flex flex-col gap-2">
            {isRenderingVideo ? (
              <button
                type="button"
                onClick={onCancelRender}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#FCA5A5] bg-[#450A0A]/50 hover:bg-[#450A0A]/80 border border-[#991B1B]/60 rounded-xl transition-colors cursor-pointer"
              >
                <Square className="w-4 h-4" />
                Cancelar renderização ({renderProgress}%)
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isSavingToQueue}
                  onClick={() => void handleRenderClick()}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] active:scale-[0.99] rounded-xl transition-all cursor-pointer disabled:opacity-50"
                >
                  <Film className="w-4 h-4" />
                  {videoMatchesCurrentClub
                    ? `Renderizar MP4 Novamente (${effectiveDurationSec.toFixed(1)}s)`
                    : `Renderizar Vídeo MP4 (${effectiveDurationSec.toFixed(1)}s)`}
                </button>

                {onSaveRenderedToQueue && (
                  <button
                    type="button"
                    disabled={isSavingToQueue}
                    onClick={() => {
                      if (isPlaying) stopPlayback();
                      setStageMode('video');
                      void onSaveRenderedToQueue();
                    }}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] active:scale-[0.99] rounded-xl transition-all cursor-pointer disabled:opacity-60"
                  >
                    {isSavingToQueue ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#60A5FA]" />
                        {queueSaveStage || 'Preparando e salvando na fila...'}
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-3.5 h-3.5 text-[#60A5FA]" />
                        {videoMatchesCurrentClub
                          ? 'Salvar Vídeo Pronto p/ Postar Depois'
                          : 'Gerar Voz, Renderizar e Salvar p/ Depois'}
                      </>
                    )}
                  </button>
                )}
              </>
            )}

            {savedQueueNotice && !isRenderingVideo && !isSavingToQueue && (
              <div className="flex flex-col gap-2 bg-[#172554]/45 border border-[#1E40AF]/60 rounded-xl p-3">
                <p className="text-xs font-medium text-[#93C5FD] flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{savedQueueNotice}</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {onDrawNextClub && (
                    <button
                      type="button"
                      onClick={onDrawNextClub}
                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B0C0F] bg-[#F4F5F7] hover:bg-white rounded-lg transition-colors cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      Próximo Time
                    </button>
                  )}
                  {onGoToQueue && (
                    <button
                      type="button"
                      onClick={onGoToQueue}
                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] hover:bg-[#252A34] rounded-lg transition-colors cursor-pointer tabular-nums"
                    >
                      Ver Fila ({readyQueueCount})
                    </button>
                  )}
                </div>
              </div>
            )}

            {videoMatchesCurrentClub && recordedVideo && !isRenderingVideo && !savedQueueNotice && (
              <div className="flex flex-col gap-2 bg-[#052E16]/45 border border-[#166534]/60 rounded-xl p-3">
                <p className="text-xs font-medium text-[#4ADE80]">
                  MP4 pronto ({(recordedVideo.blob.size / (1024 * 1024)).toFixed(1)} MB) e anexado ao painel de publicação.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadRenderedVideo}
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] hover:bg-[#252A34] rounded-lg transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar MP4
                  </button>
                  {onGoToPublish && (
                    <button
                      type="button"
                      onClick={onGoToPublish}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B0C0F] bg-[#F4F5F7] hover:bg-white rounded-lg transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Postar Agora
                    </button>
                  )}
                </div>
              </div>
            )}

            {(renderError || queueSaveError) && (
              <p className="text-xs text-[#FCA5A5]">{queueSaveError || renderError}</p>
            )}
          </div>
        </>
      )}
    </div>
  );
};
