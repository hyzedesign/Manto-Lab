import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Layers,
  Mic,
  PlaySquare,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import {
  applyKitEditionPalette,
  BRAZILIAN_CLUBS,
  buildDefaultStageCaptions,
  buildLocalConcept,
  getDailyClub,
  getDateKey,
} from './data/clubs';
import {
  BrazilianClub,
  Division,
  JerseyConcept,
  KitEdition,
  NarrationVoice,
  NumberFontStyle,
  ReferenceTemplate,
  SavedConceptEntry,
} from './types/jersey';
import { ClubDrawPanel } from './components/ClubDrawPanel';
import { ConceptControls } from './components/ConceptControls';
import { VideoStage } from './components/VideoStage';
import { ReferencesAndArchive } from './components/ReferencesAndArchive';
import {
  RecordedVideoAsset,
  SocialPublishPanel,
} from './components/SocialPublishPanel';
import { MetricsDashboard } from './components/MetricsDashboard';
import { renderStaticFlatSketchPlate } from './engine/jerseyRenderer';
import { CoverTheme } from './engine/coverRenderer';
import { exportStudioVideoMp4 } from './engine/videoExporter';
import { VIDEO_DURATION_SEC } from './engine/studioAudio';
import {
  clearCustomClubCrest,
  ensureOfficialCrestLoaded,
  hasCustomClubCrest,
  setCustomClubCrest,
} from './engine/crestRenderer';

const ARCHIVE_STORAGE_KEY = 'manto-lab-archive-v2';

interface GeminiConceptResponse {
  concept?: {
    conceptTitle: string;
    editionSubtitle: string;
    creativePitch: string;
    kitEdition: KitEdition;
    palette: JerseyConcept['palette'];
    collarStyle: JerseyConcept['collarStyle'];
    panelStyle: JerseyConcept['panelStyle'];
    patternStyle: JerseyConcept['patternStyle'];
    detailStyle: JerseyConcept['detailStyle'];
    fontStyle?: JerseyConcept['fontStyle'];
    crestPosition: JerseyConcept['crestPosition'];
    crestColorMode: JerseyConcept['crestColorMode'];
    backNumber: string;
    chestWordmark: string;
    backName: string;
    fusion: JerseyConcept['fusion'];
    narrationScript: string;
    stageHighlights: {
      blueprintNote: string;
      blocksNote: string;
      futuristicNote: string;
      ctaNote: string;
    };
    socialCaption: string;
    hashtags: string[];
  };
  error?: string;
}

function sanitizeKitWordmark(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? '')
    .trim()
    .replace(
      /^(ASSOCIAÇÃO|ASSOCIACAO|CLUBE DE REGATAS DO|CLUBE DE REGATAS|SPORT CLUB|ESPORTE CLUBE|FUTEBOL CLUBE|SOCIEDADE ESPORTIVA|GRÊMIO ESPORTIVO|GREMIO ESPORTIVO|GRÊMIO FOOT-BALL|GREMIO FOOT-BALL|ATLÉTICO CLUBE|ATLETICO CLUBE)\s+/i,
      ''
    )
    .replace(/\s+(DE FUTEBOL E REGATAS|DE FUTEBOL|FOOT-BALL PORTO ALEGRENSE|PORTO ALEGRENSE|FUTEBOL CLUBE|ESPORTE CLUBE|SPORT CLUB)$/i, '')
    .trim();

  if (!cleaned || cleaned.length > 16) {
    return fallback;
  }
  return cleaned.toUpperCase();
}

function migrateLegacyConcept(raw: JerseyConcept): JerseyConcept {
  const c = raw as unknown as Record<string, string | undefined>;
  const validCollars = new Set([
    'polo-striped',
    'crew-rib-modern',
    'polo-placket',
    'mandarin-notch',
    'crew-striped-piping',
  ]);
  const validPanels = new Set([
    'clean-none',
    'lateral-stripe',
    'tapered-pro-sides',
    'piping-frame-pro',
    'aura-hourglass',
    'raglan-classic',
    'raglan-arch',
  ]);
  const validPatterns = new Set([
    'solid-clean',
    'chest-horizontal-band',
    'vertical-pinstripes',
    'bold-vertical-stripes',
    'double-pinstripe-pro',
    'horizontal-hoops',
    'diagonal-sash',
    'diagonal-sash-reverse',
    'gradient-fade',
    'halftone-band',
    'half-and-half',
    'jacquard-weave',
    'honeycomb-hoops',
    'azulejo-mosaic',
  ]);
  const validDetails = new Set([
    'none',
    'shoulder-tri-stripes',
    'side-chevrons',
    'ornamental-side-tape',
    'cuff-jacquard-band',
    'hem-gussets',
  ]);
  const validFonts = new Set([
    'greek-freak',
    'lt-glockenspiel',
    'mexican-fiesta',
    'kelvinized',
    'retro-arch-serif',
    'street-blackletter',
    'vintage-slab-arch',
    'street-script',
    'y2k-street-wide',
    'classic-serif',
    'pro-grotesque',
  ]);
  const validNumberFonts = new Set(['auto', 'athletic-condensed', ...validFonts]);

  return {
    ...raw,
    palette: {
      ...raw.palette,
      boardTint: raw.kitEdition === 'all-white' ? '#E5E3DC' : '#ECEBE6',
    },
    collarStyle: validCollars.has(c.collarStyle ?? '')
      ? raw.collarStyle
      : 'crew-striped-piping',
    panelStyle: validPanels.has(c.panelStyle ?? '')
      ? raw.panelStyle
      : 'lateral-stripe',
    patternStyle: validPatterns.has(c.patternStyle ?? '')
      ? raw.patternStyle
      : 'chest-horizontal-band',
    detailStyle: validDetails.has(c.detailStyle ?? '')
      ? raw.detailStyle
      : 'none',
    fontStyle: validFonts.has(c.fontStyle ?? '')
      ? raw.fontStyle
      : 'retro-arch-serif',
    numberFontStyle: validNumberFonts.has(c.numberFontStyle ?? '')
      ? (raw.numberFontStyle as NumberFontStyle)
      : 'auto',
  };
}

function loadSavedArchive(): SavedConceptEntry[] {
  try {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function createCompactPreviewDataUrl(concept: JerseyConcept): string | undefined {
  try {
    const full = document.createElement('canvas');
    renderStaticFlatSketchPlate(full, concept);
    const thumb = document.createElement('canvas');
    thumb.width = 640;
    thumb.height = 480;
    const ctx = thumb.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(full, 0, 0, 640, 480);
    return thumb.toDataURL('image/jpeg', 0.82);
  } catch {
    return undefined;
  }
}

export default function App() {
  const dailyClub = useMemo(() => getDailyClub(new Date()), []);
  const dateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: 'short',
      }).format(new Date()),
    []
  );

  const [divisionFilter, setDivisionFilter] = useState<'all' | Division>('all');
  const [selectedClub, setSelectedClub] = useState<BrazilianClub>(dailyClub);
  const [concept, setConcept] = useState<JerseyConcept>(() => buildLocalConcept(dailyClub));
  const [currentTime, setCurrentTime] = useState<number>(VIDEO_DURATION_SEC);
  const [crestVersion, setCrestVersion] = useState<number>(0);

  const [isDrawing, setIsDrawing] = useState(false);
  const [isGeneratingConcept, setIsGeneratingConcept] = useState(false);
  const [conceptError, setConceptError] = useState<string | null>(null);

  const [narrationVoice, setNarrationVoice] = useState<NarrationVoice>('Charon');
  const [narrationBase64, setNarrationBase64] = useState<string | null>(null);
  const [narrationEnabled, setNarrationEnabled] = useState<boolean>(true);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [isGeneratingNarration, setIsGeneratingNarration] = useState(false);
  const [narrationError, setNarrationError] = useState<string | null>(null);

  // Shared Cover State (Default: Mistério Total for video cover + automatic Story)
  const [coverTheme, setCoverTheme] = useState<CoverTheme>('studio-offwhite');
  const [coverRevealClub, setCoverRevealClub] = useState<boolean>(false);
  const [coverHeadline, setCoverHeadline] = useState<string>('');

  const [archive, setArchive] = useState<SavedConceptEntry[]>(() => loadSavedArchive());
  const [savedJustNow, setSavedJustNow] = useState(false);
  const [recordedVideo, setRecordedVideo] = useState<RecordedVideoAsset | null>(null);
  const [isRenderingVideo, setIsRenderingVideo] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderStageLabel, setRenderStageLabel] = useState('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const renderAbortRef = useRef<AbortController | null>(null);

  const [mobilePage, setMobilePage] = useState<
    'preview' | 'editor' | 'roteiro' | 'publicar' | 'metricas' | 'acervo'
  >('preview');

  const drawTimerRef = useRef<number | null>(null);

  const handleSelectMobilePage = useCallback(
    (page: 'preview' | 'editor' | 'roteiro' | 'publicar' | 'metricas' | 'acervo') => {
      setMobilePage(page);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const goToPublishSection = useCallback(() => {
    if (window.innerWidth < 1024) {
      handleSelectMobilePage('publicar');
    } else {
      document.getElementById('publicar')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [handleSelectMobilePage]);

  useEffect(() => {
    ensureOfficialCrestLoaded(selectedClub.id);
  }, [selectedClub.id]);

  useEffect(() => {
    return () => {
      if (drawTimerRef.current !== null) {
        window.clearInterval(drawTimerRef.current);
      }
      renderAbortRef.current?.abort();
    };
  }, []);

  const persistArchive = useCallback((next: SavedConceptEntry[]) => {
    setArchive(next);
    try {
      localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(next.slice(0, 18)));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const generateConceptWithGemini = useCallback(
    async (club: BrazilianClub, reference?: ReferenceTemplate, edition?: KitEdition) => {
      setIsGeneratingConcept(true);
      setConceptError(null);
      setNarrationBase64(null);
      setNarrationError(null);
      setRecordedVideo(null);
      setRenderError(null);

      try {
        const res = await fetch('/api/concept', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            club,
            kitEdition: edition ?? 'tradicional',
            referenceHint: reference
              ? `${reference.title}: ${reference.subtitle} (gola=${reference.collarStyle}, recorte=${reference.panelStyle}, escudo=${reference.crestPosition})`
              : undefined,
          }),
        });

        const data = (await res.json()) as GeminiConceptResponse;
        if (!res.ok || !data.concept) {
          throw new Error(data.error || 'Falha ao gerar conceito com IA.');
        }

        const ai = data.concept;
        const stageCaptions = buildDefaultStageCaptions(club, ai.conceptTitle, ai.fusion);
        if (ai.stageHighlights) {
          stageCaptions[1].detail = ai.stageHighlights.blueprintNote;
          stageCaptions[2].detail = ai.stageHighlights.blocksNote;
          stageCaptions[3].detail = ai.stageHighlights.futuristicNote;
          stageCaptions[4].detail = ai.stageHighlights.ctaNote;
        }

        setConcept({
          id: `${club.id}-${Date.now()}`,
          clubId: club.id,
          clubName: club.name,
          division: club.division,
          kitEdition: edition ?? ai.kitEdition ?? 'tradicional',
          conceptTitle: ai.conceptTitle,
          editionSubtitle: ai.editionSubtitle,
          creativePitch: ai.creativePitch,
          palette: {
            ...ai.palette,
            boardTint: (edition ?? ai.kitEdition) === 'all-white' ? '#E5E3DC' : '#ECEBE6',
          },
          collarStyle: reference ? reference.collarStyle : ai.collarStyle,
          panelStyle: reference ? reference.panelStyle : ai.panelStyle,
          patternStyle: ai.patternStyle,
          detailStyle: ai.detailStyle,
          fontStyle: reference?.fontStyle ?? ai.fontStyle ?? 'pro-grotesque',
          crestPosition: reference ? reference.crestPosition : ai.crestPosition,
          crestColorMode: ai.crestColorMode,
          backNumber: ai.backNumber || club.iconicNumber,
          chestWordmark: sanitizeKitWordmark(ai.chestWordmark, club.chestWordmark),
          backName: sanitizeKitWordmark(ai.backName, club.defaultBackName),
          fusion: ai.fusion,
          narrationScript: ai.narrationScript,
          stageCaptions,
          socialCaption: ai.socialCaption,
          hashtags: ai.hashtags?.length ? ai.hashtags : ['#CamisaDeTime', '#FutebolBrasileiro'],
          referenceId: reference?.id,
          createdAt: new Date().toISOString(),
          source: 'ai',
        });
        setCoverHeadline('');
        setCurrentTime(VIDEO_DURATION_SEC);
      } catch (err) {
        setConceptError(
          err instanceof Error
            ? err.message
            : 'Erro ao conectar com o servidor para criar o conceito.'
        );
      } finally {
        setIsGeneratingConcept(false);
      }
    },
    []
  );

  const handleSelectClub = useCallback((club: BrazilianClub) => {
    setSelectedClub(club);
    setConcept(buildLocalConcept(club));
    setNarrationBase64(null);
    setRecordedVideo(null);
    setRenderError(null);
    setConceptError(null);
    setNarrationError(null);
    setCoverHeadline('');
    setCurrentTime(VIDEO_DURATION_SEC);
  }, []);

  const handleDrawRandom = useCallback(() => {
    if (isDrawing) return;
    const pool =
      divisionFilter === 'all'
        ? BRAZILIAN_CLUBS
        : BRAZILIAN_CLUBS.filter((c) => c.division === divisionFilter);

    const eligible = pool.filter((c) => c.id !== selectedClub.id);
    const list = eligible.length > 0 ? eligible : pool;
    const winner = list[Math.floor(Math.random() * list.length)];

    setIsDrawing(true);
    setConceptError(null);
    setRecordedVideo(null);
    setRenderError(null);
    setCoverHeadline('');
    let ticks = 0;
    const maxTicks = 12;

    if (drawTimerRef.current !== null) {
      window.clearInterval(drawTimerRef.current);
    }

    drawTimerRef.current = window.setInterval(() => {
      ticks += 1;
      if (ticks < maxTicks) {
        const previewClub = list[Math.floor(Math.random() * list.length)];
        setSelectedClub(previewClub);
        setConcept(buildLocalConcept(previewClub));
      } else {
        if (drawTimerRef.current !== null) {
          window.clearInterval(drawTimerRef.current);
          drawTimerRef.current = null;
        }
        setSelectedClub(winner);
        setConcept(buildLocalConcept(winner));
        setIsDrawing(false);
        setCurrentTime(VIDEO_DURATION_SEC);
        void generateConceptWithGemini(winner);
      }
    }, 85);
  }, [divisionFilter, generateConceptWithGemini, isDrawing, selectedClub.id]);

  const handleGenerateNarration = useCallback(async (): Promise<string | null> => {
    setIsGeneratingNarration(true);
    setNarrationError(null);
    try {
      const res = await fetch('/api/narrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: concept.narrationScript,
          voiceName: narrationVoice,
        }),
      });
      const data = (await res.json()) as { audioBase64?: string; error?: string };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'Falha ao gerar narração em áudio.');
      }
      setNarrationBase64(data.audioBase64);
      setNarrationEnabled(true);
      setRecordedVideo(null);
      return data.audioBase64;
    } catch (err) {
      setNarrationError(
        err instanceof Error ? err.message : 'Não foi possível sintetizar a narração.'
      );
      return null;
    } finally {
      setIsGeneratingNarration(false);
    }
  }, [concept.narrationScript, narrationVoice]);

  const handleCancelRender = useCallback(() => {
    renderAbortRef.current?.abort();
    renderAbortRef.current = null;
    setIsRenderingVideo(false);
    setRenderProgress(0);
    setRenderStageLabel('');
  }, []);

  const handleRenderVideo = useCallback(
    async (opts?: {
      autoDownload?: boolean;
      narrationOverride?: string | null;
    }): Promise<RecordedVideoAsset | null> => {
      if (isRenderingVideo) return null;

      renderAbortRef.current?.abort();
      const abortController = new AbortController();
      renderAbortRef.current = abortController;

      setIsRenderingVideo(true);
      setRenderProgress(1);
      setRenderStageLabel('Preparando estúdio 1080×1920...');
      setRenderError(null);

      try {
        const activeAudio =
          opts?.narrationOverride !== undefined ? opts.narrationOverride : narrationBase64;
        const shouldIncludeNarration = Boolean(
          activeAudio && (opts?.narrationOverride ? true : narrationEnabled)
        );

        const exported = await exportStudioVideoMp4({
          concept,
          narrationBase64: activeAudio,
          narrationEnabled: shouldIncludeNarration,
          sfxEnabled,
          coverOptions: {
            theme: coverTheme,
            revealClub: coverRevealClub,
            customHeadline: coverHeadline,
          },
          embedCoverFirstFrame: true,
          onProgress: (pct, label) => {
            setRenderProgress(pct);
            setRenderStageLabel(label);
          },
          signal: abortController.signal,
        });

        const asset: RecordedVideoAsset = {
          blob: exported.blob,
          ext: exported.ext,
          mimeType: exported.mimeType,
          clubId: concept.clubId,
          clubName: concept.clubName,
          createdAt: Date.now(),
          hasNarration: exported.hasNarration,
        };
        setRecordedVideo(asset);

        if (opts?.autoDownload) {
          const url = URL.createObjectURL(exported.blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `manto-lab-${concept.clubId}-1080x1920.${exported.ext}`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 10_000);
        }

        return asset;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return null;
        }
        setRenderError(
          err instanceof Error ? err.message : 'Falha ao renderizar o vídeo 1080×1920.'
        );
        return null;
      } finally {
        if (renderAbortRef.current === abortController) {
          renderAbortRef.current = null;
        }
        setIsRenderingVideo(false);
      }
    },
    [
      concept,
      coverHeadline,
      coverRevealClub,
      coverTheme,
      isRenderingVideo,
      narrationBase64,
      narrationEnabled,
      sfxEnabled,
    ]
  );

  const handleUpdateConcept = useCallback((patch: Partial<JerseyConcept>) => {
    setConcept((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdatePalette = useCallback(
    (key: keyof JerseyConcept['palette'], value: string) => {
      setConcept((prev) => ({
        ...prev,
        palette: { ...prev.palette, [key]: value },
      }));
    },
    []
  );

  const handleApplyKitEdition = useCallback(
    (edition: KitEdition) => {
      const { palette, crestColorMode } = applyKitEditionPalette(selectedClub, edition);
      setConcept((prev) => ({
        ...prev,
        kitEdition: edition,
        palette,
        crestColorMode,
        conceptTitle:
          edition === 'all-black'
            ? `${selectedClub.name} All-Black`
            : edition === 'all-white'
              ? `${selectedClub.name} All-White`
              : edition === 'retro'
                ? `${selectedClub.name} Herança ${selectedClub.founded}`
                : edition === 'futurista'
                  ? `${selectedClub.name} Próxima Era`
                  : `Manto ${selectedClub.nickname}`,
      }));
    },
    [selectedClub]
  );

  const handleUploadCustomCrest = useCallback(
    async (dataUrl: string) => {
      try {
        await setCustomClubCrest(selectedClub.id, dataUrl);
        setCrestVersion((v) => v + 1);
      } catch (err) {
        setConceptError(
          err instanceof Error ? err.message : 'Erro ao carregar imagem do escudo.'
        );
      }
    },
    [selectedClub.id]
  );

  const handleResetCustomCrest = useCallback(() => {
    clearCustomClubCrest(selectedClub.id);
    setCrestVersion((v) => v + 1);
  }, [selectedClub.id]);

  const handleSaveToArchive = useCallback(() => {
    const previewDataUrl = createCompactPreviewDataUrl(concept);
    const entry: SavedConceptEntry = {
      id: `${concept.clubId}-${Date.now()}`,
      dateKey: getDateKey(new Date()),
      concept,
      previewDataUrl,
    };
    const next = [entry, ...archive.filter((a) => a.id !== entry.id)];
    persistArchive(next);
    setSavedJustNow(true);
    setTimeout(() => setSavedJustNow(false), 2000);
  }, [archive, concept, persistArchive]);

  const handleLoadArchiveEntry = useCallback((entry: SavedConceptEntry) => {
    const club = BRAZILIAN_CLUBS.find((c) => c.id === entry.concept.clubId);
    if (club) {
      setSelectedClub(club);
    }
    const migratedConcept = migrateLegacyConcept(entry.concept);
    setConcept(migratedConcept);
    setNarrationBase64(null);
    setRecordedVideo(null);
    setCoverHeadline('');
    setCurrentTime(VIDEO_DURATION_SEC);
    setMobilePage('preview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleDeleteArchiveEntry = useCallback(
    (id: string) => {
      persistArchive(archive.filter((e) => e.id !== id));
    },
    [archive, persistArchive]
  );

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#111113] overflow-x-hidden">
      {/* Strictly 3-zone Top Bar Contract (56px mobile, 64px desktop) */}
      <header className="sticky top-0 z-30 bg-[#F8F8F6]/92 backdrop-blur-md border-b border-[#E4E4E0]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-14 lg:h-16 flex items-center justify-between gap-4 lg:gap-8">
          <a
            href="#estudio"
            onClick={(e) => {
              if (window.innerWidth < 1024) {
                e.preventDefault();
                handleSelectMobilePage('preview');
              }
            }}
            className="font-display text-lg font-bold tracking-tight text-[#111113] whitespace-nowrap shrink-0"
          >
            Manto Lab
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#52525B]">
            <a
              href="#estudio"
              className="hover:text-[#111113] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Estúdio
            </a>
            <a
              href="#roteiro"
              className="hover:text-[#111113] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Roteiro
            </a>
            <a
              href="#publicar"
              className="hover:text-[#111113] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Publicar
            </a>
            <a
              href="#metricas"
              className="hover:text-[#111113] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Métricas
            </a>
            <a
              href="#acervo"
              className="hover:text-[#111113] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Acervo
            </a>
          </nav>

          <button
            type="button"
            onClick={handleDrawRandom}
            disabled={isDrawing || isGeneratingConcept}
            className="min-h-[40px] lg:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-[#111113] hover:bg-[#27272A] active:scale-[0.98] rounded-xl lg:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {isDrawing ? 'Sorteando...' : 'Sortear Time'}
          </button>
        </div>
      </header>

      {/* Main Studio Workspace (focused mobile pages < lg, full 12-col studio >= lg) */}
      <main
        id="estudio"
        className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-24 lg:py-8 lg:pb-16"
      >
        {/* Mobile Quick Club Bar on Preview Page so user sees club info & jumps to Editor in 1 tap */}
        {mobilePage === 'preview' && (
          <div className="lg:hidden mb-3.5 bg-white border border-[#E4E4E0] rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-lg border border-black/15 shrink-0 overflow-hidden grid grid-cols-2"
                aria-hidden="true"
              >
                <div style={{ backgroundColor: selectedClub.colors.primary }} />
                <div style={{ backgroundColor: selectedClub.colors.secondary }} />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#111113] truncate">
                  {selectedClub.name}
                </p>
                <p className="text-[11px] text-[#6B6B72] truncate">
                  {selectedClub.division} · {concept.conceptTitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleSelectMobilePage('editor')}
              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-[#111113] bg-[#F4F4F0] active:bg-[#E4E4E0] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Editar
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
          {/* Desktop Left Column / Mobile Dedicated Pages (Estúdio, Voz, Publicar) */}
          <div
            className={`${
              mobilePage === 'editor' || mobilePage === 'roteiro' || mobilePage === 'publicar'
                ? 'flex'
                : 'hidden'
            } lg:flex lg:col-span-7 xl:col-span-8 flex-col gap-5 lg:gap-6`}
          >
            {/* Club Draw Panel: visible on mobile 'editor' & always on desktop */}
            <div className={mobilePage === 'editor' ? 'block' : 'hidden lg:block'}>
              <ClubDrawPanel
                selectedClub={selectedClub}
                dailyClub={dailyClub}
                dateLabel={dateLabel}
                divisionFilter={divisionFilter}
                onDivisionFilterChange={setDivisionFilter}
                clubs={BRAZILIAN_CLUBS}
                onSelectClub={handleSelectClub}
                onDrawRandom={handleDrawRandom}
                isDrawing={isDrawing}
                onGenerateAiConcept={() =>
                  void generateConceptWithGemini(selectedClub, undefined, concept.kitEdition)
                }
                isGeneratingConcept={isGeneratingConcept}
              />
            </div>

            {/* Design Controls: visible on mobile 'editor' & always on desktop */}
            <div className={mobilePage === 'editor' ? 'block' : 'hidden lg:block'}>
              <ConceptControls
                concept={concept}
                onUpdateConcept={handleUpdateConcept}
                onUpdatePalette={handleUpdatePalette}
                onApplyKitEdition={handleApplyKitEdition}
                onUploadCustomCrest={(url) => void handleUploadCustomCrest(url)}
                onResetCustomCrest={handleResetCustomCrest}
                hasCustomCrest={hasCustomClubCrest(selectedClub.id)}
                narrationVoice={narrationVoice}
                onNarrationVoiceChange={setNarrationVoice}
                onGenerateNarration={() => void handleGenerateNarration()}
                isGeneratingNarration={isGeneratingNarration}
                narrationReady={Boolean(narrationBase64)}
                narrationError={narrationError}
                conceptError={conceptError}
                onSaveToArchive={handleSaveToArchive}
                savedJustNow={savedJustNow}
                viewSection="design"
              />
            </div>

            {/* Narration & Script Page: visible on mobile 'roteiro' & always on desktop */}
            <div className={mobilePage === 'roteiro' ? 'block' : 'hidden lg:block'}>
              <ConceptControls
                concept={concept}
                onUpdateConcept={handleUpdateConcept}
                onUpdatePalette={handleUpdatePalette}
                onApplyKitEdition={handleApplyKitEdition}
                onUploadCustomCrest={(url) => void handleUploadCustomCrest(url)}
                onResetCustomCrest={handleResetCustomCrest}
                hasCustomCrest={hasCustomClubCrest(selectedClub.id)}
                narrationVoice={narrationVoice}
                onNarrationVoiceChange={setNarrationVoice}
                onGenerateNarration={() => void handleGenerateNarration()}
                isGeneratingNarration={isGeneratingNarration}
                narrationReady={Boolean(narrationBase64)}
                narrationError={narrationError}
                conceptError={conceptError}
                onSaveToArchive={handleSaveToArchive}
                savedJustNow={savedJustNow}
                viewSection="script"
              />
            </div>

            {/* Direct Social Publish Page: visible on mobile 'publicar' & always on desktop */}
            <div className={mobilePage === 'publicar' ? 'block' : 'hidden lg:block'}>
              <SocialPublishPanel
                concept={concept}
                recordedVideo={recordedVideo}
                onSelectLocalVideo={setRecordedVideo}
                narrationReady={Boolean(narrationBase64)}
                isGeneratingNarration={isGeneratingNarration}
                narrationError={narrationError}
                onGenerateNarration={handleGenerateNarration}
                isRenderingVideo={isRenderingVideo}
                renderProgress={renderProgress}
                renderStageLabel={renderStageLabel}
                renderError={renderError}
                onRenderVideo={handleRenderVideo}
                onCancelRender={handleCancelRender}
                coverTheme={coverTheme}
                onCoverThemeChange={setCoverTheme}
                coverRevealClub={coverRevealClub}
                coverHeadline={coverHeadline}
              />
            </div>
          </div>

          {/* 9:16 VideoStage — Always mounted */}
          <aside
            className={`${
              mobilePage === 'preview' ? 'block' : 'hidden'
            } lg:block lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24`}
          >
            <VideoStage
              concept={concept}
              currentTime={currentTime}
              onTimeChange={setCurrentTime}
              narrationBase64={narrationBase64}
              narrationEnabled={narrationEnabled}
              onToggleNarration={() => setNarrationEnabled((v) => !v)}
              sfxEnabled={sfxEnabled}
              onToggleSfx={() => setSfxEnabled((v) => !v)}
              crestVersion={crestVersion}
              coverTheme={coverTheme}
              onCoverThemeChange={setCoverTheme}
              coverRevealClub={coverRevealClub}
              onCoverRevealClubChange={setCoverRevealClub}
              coverHeadline={coverHeadline}
              onCoverHeadlineChange={setCoverHeadline}
              recordedVideo={recordedVideo}
              isRenderingVideo={isRenderingVideo}
              renderProgress={renderProgress}
              renderStageLabel={renderStageLabel}
              renderError={renderError}
              onRenderVideo={handleRenderVideo}
              onCancelRender={handleCancelRender}
              onGoToPublish={goToPublishSection}
            />
          </aside>
        </div>

        {/* Metrics Page (3 Instagram-mobile-profile-style cards): visible on mobile 'metricas' & always on desktop */}
        <div className={mobilePage === 'metricas' ? 'block' : 'hidden lg:block'}>
          <MetricsDashboard onGoToPublish={goToPublishSection} />
        </div>

        {/* Archive Page (Referências de Modelagem hidden as requested): visible on mobile 'acervo' & always on desktop */}
        <div className={mobilePage === 'acervo' ? 'block' : 'hidden lg:block'}>
          <ReferencesAndArchive
            archive={archive}
            onLoadArchiveEntry={handleLoadArchiveEntry}
            onDeleteArchiveEntry={handleDeleteArchiveEntry}
          />
        </div>
      </main>

      <footer className="hidden lg:block border-t border-[#E4E4E0] py-8 mt-8">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#6B6B72]">
          <span>
            Manto Lab · Estúdio de Conceitos 2D para Clubes Brasileiros (Série A, Série B e Série C)
          </span>
          <span className="tabular-nums">Exportação vertical 1080 × 1920 (9:16)</span>
        </div>
      </footer>

      {/* Fixed Mobile Bottom Navigation Bar (Thumb-Zone Ergonomics, <= 15% total sticky height) */}
      <nav
        aria-label="Navegação principal mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E4E4E0] pb-safe"
      >
        <div className="grid grid-cols-6 items-center h-[60px] px-0.5">
          {(
            [
              { id: 'preview', label: 'Prévia', icon: PlaySquare },
              { id: 'editor', label: 'Estúdio', icon: SlidersHorizontal },
              { id: 'roteiro', label: 'Voz', icon: Mic },
              { id: 'publicar', label: 'Publicar', icon: Send },
              { id: 'metricas', label: 'Métricas', icon: BarChart3 },
              { id: 'acervo', label: 'Acervo', icon: Layers },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = mobilePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectMobilePage(id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
                  active ? 'text-[#2563EB]' : 'text-[#6B6B72] hover:text-[#111113]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.4 : 1.9} />
                <span
                  className={`text-[9.5px] leading-none tracking-tight whitespace-nowrap ${
                    active ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
