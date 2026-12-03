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
    <div className="bg-white border border-[#E4E4E0] rounded-2xl p-4 sm:p-5 lg:p-4 flex flex-col gap-3.5 sm:gap-4 lg:gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-base sm:text-lg font-semibold tracking-tight text-[#111113] truncate">
            {stageMode === 'cover' ? 'Capa 9:16 (Sem Spoiler)' : 'Prévia Vertical 9:16'}
          </h2>
          <p className="text-[11px] sm:text-xs text-[#6B6B72] mt-0.5 tabular-nums truncate">
            {stageMode === 'cover'
              ? '1080 × 1920 px · Capa do Vídeo & Story Automático'
              : `1080 × 1920 px · ${effectiveDurationSec.toFixed(1)}s · MP4 30fps CFR`}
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

      {/* Mode Switcher: Video vs Spoiler-Free Cover */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F4F0] rounded-xl border border-[#E4E4E0]">
        <button
          type="button"
          disabled={isRenderingVideo}
          onClick={() => setStageMode('video')}
          className={`min-h-[38px] sm:min-h-0 py-1.5 px-2.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
            stageMode === 'video'
              ? 'bg-[#111113] text-white shadow-xs'
              : 'text-[#52525B] hover:text-[#111113]'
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
              ? 'bg-[#111113] text-white shadow-xs'
              : 'text-[#52525B] hover:text-[#111113]'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          Capa Sem Spoiler
        </button>
      </div>

      {/* 2x Retina preview (2160x3840) */}
      <div className="relative mx-auto w-full max-w-[282px] sm:max-w-[332px] lg:max-w-[260px] xl:max-w-[286px] aspect-[9/16] bg-[#111113] rounded-2xl sm:rounded-xl overflow-hidden border border-[#27272A]">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH * 2}
          height={CANVAS_HEIGHT * 2}
          className="w-full h-full object-contain block"
        />

        {isRenderingVideo && (
          <div className="absolute inset-x-3 bottom-3 bg-[#111113]/92 backdrop-blur-sm border border-white/15 rounded-xl p-3 text-white">
            <div className="flex items-center justify-between text-xs mb-2 gap-2">
              <span className="font-medium truncate">
                {renderStageLabel || 'Renderizando MP4 1080×1920...'}
              </span>
              <span className="font-mono tabular-nums shrink-0">{renderProgress}%</span>
            </div>
            <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2563EB] transition-[width] duration-150"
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
                  onClick={() => onCoverThemeChange(themeId)}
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
              onClick={() => onCoverRevealClubChange(false)}
              className={`min-h-[42px] sm:min-h-0 py-2 px-2.5 text-xs font-medium rounded-xl sm:rounded-lg border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                !coverRevealClub
                  ? 'bg-[#111113] text-white border-[#111113]'
                  : 'bg-[#F8F8F6] text-[#52525B] border-[#E4E4E0] hover:text-[#111113]'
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
                  ? 'bg-[#111113] text-white border-[#111113]'
                  : 'bg-[#F8F8F6] text-[#52525B] border-[#E4E4E0] hover:text-[#111113]'
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              Mostrar Clube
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
              disabled={isRenderingVideo}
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
                    disabled={isRenderingVideo}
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
                disabled={isRenderingVideo}
                onClick={handlePlayPause}
                className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] sm:min-h-0 py-2 text-xs font-semibold text-white bg-[#111113] hover:bg-[#27272A] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Pausar' : 'Reproduzir'}
              </button>

              <button
                type="button"
                disabled={isRenderingVideo}
                onClick={handleRestart}
                className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 p-2 inline-flex items-center justify-center text-[#52525B] hover:text-[#111113] hover:bg-[#F4F4F0] rounded-xl sm:rounded-lg transition-colors cursor-pointer disabled:opacity-50"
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

          {/* Primary Deterministic MP4 Render & Direct Publish / Queue Actions */}
          <div className="pt-1 flex flex-col gap-2">
            {isRenderingVideo ? (
              <button
                type="button"
                onClick={onCancelRender}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-xl transition-colors cursor-pointer"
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
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] rounded-xl transition-all cursor-pointer disabled:opacity-50"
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
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#111113] bg-[#F4F4F0] hover:bg-[#EAEAE4] border border-[#DFDFD8] active:scale-[0.99] rounded-xl transition-all cursor-pointer disabled:opacity-60"
                  >
                    {isSavingToQueue ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                        {queueSaveStage || 'Preparando e salvando na fila...'}
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-3.5 h-3.5 text-[#2563EB]" />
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
              <div className="flex flex-col gap-2 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-3">
                <p className="text-xs font-medium text-[#1D4ED8] flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{savedQueueNotice}</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {onDrawNextClub && (
                    <button
                      type="button"
                      onClick={onDrawNextClub}
                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#111113] hover:bg-[#27272A] rounded-lg transition-colors cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      Próximo Time
                    </button>
                  )}
                  {onGoToQueue && (
                    <button
                      type="button"
                      onClick={onGoToQueue}
                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#111113] bg-white border border-[#BFDBFE] hover:bg-[#F8FAFC] rounded-lg transition-colors cursor-pointer tabular-nums"
                    >
                      Ver Fila ({readyQueueCount})
                    </button>
                  )}
                </div>
              </div>
            )}

            {videoMatchesCurrentClub && recordedVideo && !isRenderingVideo && !savedQueueNotice && (
              <div className="flex flex-col gap-2 bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl p-3">
                <p className="text-xs font-medium text-[#15803D]">
                  MP4 pronto ({(recordedVideo.blob.size / (1024 * 1024)).toFixed(1)} MB) e anexado ao painel de publicação.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadRenderedVideo}
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#111113] bg-white border border-[#D4D4D8] hover:bg-[#F8F8F6] rounded-lg transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar MP4
                  </button>
                  {onGoToPublish && (
                    <button
                      type="button"
                      onClick={onGoToPublish}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#111113] hover:bg-[#27272A] rounded-lg transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Postar Agora
                    </button>
                  )}
                </div>
              </div>
            )}

            {(renderError || queueSaveError) && (
              <p className="text-xs text-[#B91C1C]">{queueSaveError || renderError}</p>
            )}
          </div>
        </>
      )}
    </div>
  );
};
