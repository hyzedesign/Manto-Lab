import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  History,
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
  buildVariedLocalNarration,
  getDailyClub,
  getDateKey,
} from './data/clubs';
import {
  BrazilianClub,
  Division,
  JerseyConcept,
  JerseyTemplateId,
  KitEdition,
  NarrationVoice,
  NarrativeStyleId,
  NarrativeStylePreference,
  NumberFontStyle,
  ReferenceTemplate,
  SavedConceptEntry,
} from './types/jersey';
import { getProTemplateMeta, isProTemplate } from './engine/proTemplates';
import { ClubDrawPanel } from './components/ClubDrawPanel';
import { ConceptControls } from './components/ConceptControls';
import { VideoStage } from './components/VideoStage';
import { ArchiveTabId, ReferencesAndArchive } from './components/ReferencesAndArchive';
import {
  PublishCompletedPayload,
  RecordedVideoAsset,
  SocialPublishPanel,
} from './components/SocialPublishPanel';
import { MetricsDashboard } from './components/MetricsDashboard';
import { renderStaticFlatSketchPlate } from './engine/jerseyRenderer';
import { CoverTheme } from './engine/coverRenderer';
import { exportStudioVideoMp4 } from './engine/videoExporter';
import { VIDEO_DURATION_SEC } from './engine/studioAudio';
import {
  deletePublishHistoryEntry,
  getHistoryVideoBlob,
  listPublishHistory,
  PublishedHistoryEntry,
  savePublishHistoryEntry,
} from './engine/publishHistoryStore';
import {
  clearCustomClubCrest,
  ensureOfficialCrestLoaded,
  hasCustomClubCrest,
  setCustomClubCrest,
} from './engine/crestRenderer';
import {
  clearCustomPatternImage,
  getCustomPatternMeta,
  hasCustomPatternImage,
  setCustomPatternImage,
} from './engine/customPatternStore';

type AppPage = 'estudio' | 'roteiro' | 'publicar' | 'metricas' | 'historico';

function parseHashToPage(hash: string): AppPage {
  const clean = hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (clean === 'roteiro' || clean === 'voz') return 'roteiro';
  if (clean === 'publicar') return 'publicar';
  if (clean === 'metricas') return 'metricas';
  if (clean === 'historico' || clean === 'acervo') return 'historico';
  return 'estudio';
}

const ARCHIVE_STORAGE_KEY = 'manto-lab-archive-v2';

interface GeminiConceptResponse {
  concept?: {
    conceptTitle: string;
    editionSubtitle: string;
    creativePitch: string;
    kitEdition: KitEdition;
    templateId?: JerseyTemplateId;
    narrativeStyle?: NarrativeStyleId;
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
      hookHeadline?: string;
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

interface GeminiScriptResponse {
  narrativeStyle?: NarrativeStyleId;
  narrativeStyleLabel?: string;
  narrationScript?: string;
  socialCaption?: string;
  stageHighlights?: {
    hookHeadline?: string;
    blueprintNote: string;
    blocksNote: string;
    futuristicNote: string;
    ctaNote: string;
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
    'santa-cruz-coral-hoops',
    'sao-paulo-tricolor-band',
    'boca-chest-band',
    'ajax-center-pillar',
    'psg-hechter-stripe',
    'river-sash-bold',
    'sampdoria-quad-band',
    'celtic-thick-hoops',
    'checkered-croatia',
    'chevron-v-chest',
    'quarters-harlequin',
    'argyle-retro-90s',
    'sunburst-rays',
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
    'zigzag-pinstripes',
    'broken-brush-stripes',
    'halftone-fade-stripes',
    'brush-fur-stripes',
    'custom-upload',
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
  const validTemplates = new Set<JerseyTemplateId>([
    'custom',
    'nike-2002',
    'adidas-polo-retro',
    'adidas-2024',
    'nike-t90',
    'adidas-teamgeist-06',
    'adidas-originals-90s',
    'puma-2024',
    'adidas-spain-retro',
    'adidas-2026-v',
    'adidas-japan-98',
    'nike-retro-polo-00s',
    'nike-2024-pro',
    'adidas-raglan-block-crew',
    'adidas-raglan-center',
  ]);

  return {
    ...raw,
    templateId: validTemplates.has((c.templateId ?? '') as JerseyTemplateId)
      ? (raw.templateId as JerseyTemplateId)
      : 'custom',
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
    patternStyle:
      c.patternStyle === 'custom-upload' && !hasCustomPatternImage()
        ? 'solid-clean'
        : validPatterns.has(c.patternStyle ?? '')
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
  const [customPatternVersion, setCustomPatternVersion] = useState<number>(0);

  const [isDrawing, setIsDrawing] = useState(false);
  const [isGeneratingConcept, setIsGeneratingConcept] = useState(false);
  const [conceptError, setConceptError] = useState<string | null>(null);
  const conceptAbortRef = useRef<AbortController | null>(null);

  const [narrativeStyle, setNarrativeStyle] = useState<NarrativeStylePreference>('auto');
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const recentNarrativeStylesRef = useRef<NarrativeStyleId[]>([]);
  const recentScriptsRef = useRef<string[]>([]);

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
  const [publishHistory, setPublishHistory] = useState<PublishedHistoryEntry[]>([]);
  const [repostDraft, setRepostDraft] = useState<{
    id: string;
    title: string;
    caption: string;
  } | null>(null);
  const [activeQueuedEntryId, setActiveQueuedEntryId] = useState<string | null>(null);
  const [isSavingToQueue, setIsSavingToQueue] = useState(false);
  const [queueSaveStage, setQueueSaveStage] = useState<string | null>(null);
  const [queueSaveError, setQueueSaveError] = useState<string | null>(null);
  const [savedQueueNotice, setSavedQueueNotice] = useState<string | null>(null);
  const [historyPreferredTab, setHistoryPreferredTab] = useState<ArchiveTabId | undefined>(
    undefined
  );
  const [savedJustNow, setSavedJustNow] = useState(false);
  const [recordedVideo, setRecordedVideo] = useState<RecordedVideoAsset | null>(null);
  const [isRenderingVideo, setIsRenderingVideo] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderStageLabel, setRenderStageLabel] = useState('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const renderAbortRef = useRef<AbortController | null>(null);
  const restoreTokenRef = useRef<number>(0);

  const [activePage, setActivePage] = useState<AppPage>(() =>
    typeof window !== 'undefined' ? parseHashToPage(window.location.hash) : 'estudio'
  );
  const [mobileShowPreview, setMobileShowPreview] = useState<boolean>(false);

  const drawTimerRef = useRef<number | null>(null);

  const readyQueueCount = useMemo(
    () => publishHistory.filter((item) => item.status === 'ready').length,
    [publishHistory]
  );

  const navigateToPage = useCallback((page: AppPage, opts?: { mobilePreview?: boolean }) => {
    setActivePage(page);
    setMobileShowPreview(Boolean(opts?.mobilePreview));
    if (typeof window !== 'undefined') {
      const targetHash = `#/${page}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setActivePage(parseHashToPage(window.location.hash));
      setMobileShowPreview(false);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    void listPublishHistory().then((items) => {
      setPublishHistory(items);
    });
  }, []);

  const goToPublishSection = useCallback(() => {
    navigateToPage('publicar');
  }, [navigateToPage]);

  useEffect(() => {
    ensureOfficialCrestLoaded(selectedClub.id);
  }, [selectedClub.id]);

  useEffect(() => {
    return () => {
      if (drawTimerRef.current !== null) {
        window.clearInterval(drawTimerRef.current);
      }
      renderAbortRef.current?.abort();
      conceptAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const localArchive = loadSavedArchive();
    void fetch('/api/history/archive/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ entries: localArchive }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { entries?: SavedConceptEntry[] } | null) => {
        if (!active || !data || !Array.isArray(data.entries)) return;
        const migrated = data.entries.map((entry) => ({
          ...entry,
          concept: migrateLegacyConcept(entry.concept),
        }));
        setArchive(migrated);
        try {
          localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(migrated.slice(0, 30)));
        } catch {
          // ignore
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const persistArchive = useCallback((next: SavedConceptEntry[]) => {
    const capped = next.slice(0, 60);
    setArchive(capped);
    try {
      localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(capped.slice(0, 30)));
    } catch {
      // Ignore storage quota errors
    }
    void fetch('/api/history/archive', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ entries: capped }),
    }).catch(() => {});
  }, []);

  const recordUsedNarrativeStyle = useCallback((style?: NarrativeStyleId, script?: string) => {
    if (style) {
      recentNarrativeStylesRef.current = [
        style,
        ...recentNarrativeStylesRef.current.filter((s) => s !== style),
      ].slice(0, 4);
    }
    if (script && script.trim()) {
      const trimmed = script.trim();
      recentScriptsRef.current = [
        trimmed,
        ...recentScriptsRef.current.filter((s) => s !== trimmed),
      ].slice(0, 4);
    }
  }, []);

  const generateConceptWithGemini = useCallback(
    async (club: BrazilianClub, reference?: ReferenceTemplate, edition?: KitEdition) => {
      conceptAbortRef.current?.abort();
      const abortController = new AbortController();
      conceptAbortRef.current = abortController;

      setIsGeneratingConcept(true);
      setConceptError(null);
      setScriptError(null);
      setNarrationBase64(null);
      setNarrationError(null);
      setRecordedVideo(null);
      setRenderError(null);
      setActiveQueuedEntryId(null);
      setSavedQueueNotice(null);
      setQueueSaveError(null);

      try {
        const lockedTemplateId = !reference && isProTemplate(concept.templateId)
          ? concept.templateId
          : undefined;
        const lockedTemplateMeta = getProTemplateMeta(lockedTemplateId);

        const requestPayload = JSON.stringify({
          club,
          kitEdition: edition ?? 'tradicional',
          activeTemplateId: lockedTemplateId,
          narrativeStyle,
          avoidStyles: recentNarrativeStylesRef.current,
          recentScripts: recentScriptsRef.current,
          referenceHint: reference
            ? `${reference.title}: ${reference.subtitle} (gola=${reference.collarStyle}, recorte=${reference.panelStyle}, escudo=${reference.crestPosition})`
            : lockedTemplateMeta
              ? `Molde oficial travado: ${lockedTemplateMeta.name} (${lockedTemplateMeta.collarNote})`
              : undefined,
        });

        let res: Response | null = null;
        let data: GeminiConceptResponse = {};
        for (let attempt = 0; attempt < 2; attempt++) {
          res = await fetch('/api/concept', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: requestPayload,
            signal: abortController.signal,
          });
          data = (await res.json()) as GeminiConceptResponse;
          if (res.ok && data.concept) break;
          if (res.status === 503 && attempt === 0) {
            await new Promise((r) => setTimeout(r, 2200));
            if (abortController.signal.aborted) return;
            continue;
          }
          break;
        }

        if (!res || !res.ok || !data.concept) {
          throw new Error(data.error || 'Falha ao gerar conceito com IA.');
        }

        const ai = data.concept;
        recordUsedNarrativeStyle(ai.narrativeStyle, ai.narrationScript);

        const stageCaptions = buildDefaultStageCaptions(
          club,
          ai.conceptTitle,
          ai.fusion,
          ai.stageHighlights?.hookHeadline
        );
        if (ai.stageHighlights) {
          stageCaptions[1].detail = ai.stageHighlights.blueprintNote;
          stageCaptions[2].detail = ai.stageHighlights.blocksNote;
          stageCaptions[3].detail = ai.stageHighlights.futuristicNote;
          stageCaptions[4].detail = ai.stageHighlights.ctaNote;
        }

        const resolvedTemplateId: JerseyTemplateId = reference
          ? 'custom'
          : lockedTemplateId ?? ai.templateId ?? 'custom';

        setConcept({
          id: `${club.id}-${Date.now()}`,
          clubId: club.id,
          clubName: club.name,
          division: club.division,
          kitEdition: edition ?? ai.kitEdition ?? 'tradicional',
          templateId: resolvedTemplateId,
          narrativeStyle: ai.narrativeStyle,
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
          crestPosition: reference
            ? reference.crestPosition
            : lockedTemplateMeta
              ? lockedTemplateMeta.defaultCrestPosition
              : ai.crestPosition,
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
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setConceptError(
          err instanceof Error
            ? err.message
            : 'Erro ao conectar com o servidor para criar o conceito.'
        );
      } finally {
        if (conceptAbortRef.current === abortController) {
          conceptAbortRef.current = null;
          setIsGeneratingConcept(false);
        }
      }
    },
    [concept.templateId, narrativeStyle, recordUsedNarrativeStyle]
  );

  const handleSelectClub = useCallback(
    (club: BrazilianClub) => {
      conceptAbortRef.current?.abort();
      conceptAbortRef.current = null;
      setIsGeneratingConcept(false);
      setSelectedClub(club);
      setConcept((prev) => {
        const activeTemplate = isProTemplate(prev.templateId) ? prev.templateId : undefined;
        const base = buildLocalConcept(club, undefined, 'tradicional', {
          templateId: activeTemplate,
          narrativeStyle: narrativeStyle === 'auto' ? undefined : narrativeStyle,
          avoidStyles: recentNarrativeStylesRef.current,
        });
        recordUsedNarrativeStyle(base.narrativeStyle, base.narrationScript);
        if (activeTemplate) {
          const meta = getProTemplateMeta(activeTemplate);
          return {
            ...base,
            templateId: activeTemplate,
            crestPosition: meta?.defaultCrestPosition ?? base.crestPosition,
          };
        }
        return base;
      });
      setNarrationBase64(null);
      setRecordedVideo(null);
      setRenderError(null);
      setConceptError(null);
      setScriptError(null);
      setNarrationError(null);
      setActiveQueuedEntryId(null);
      setSavedQueueNotice(null);
      setQueueSaveError(null);
      setRepostDraft(null);
      setCoverHeadline('');
      setCurrentTime(VIDEO_DURATION_SEC);
    },
    [narrativeStyle, recordUsedNarrativeStyle]
  );

  const handleDrawRandom = useCallback(() => {
    if (isDrawing) return;
    if (activePage === 'metricas' || activePage === 'historico') {
      navigateToPage('estudio');
    }
    const pool =
      divisionFilter === 'all'
        ? BRAZILIAN_CLUBS
        : BRAZILIAN_CLUBS.filter((c) => c.division === divisionFilter);

    const eligible = pool.filter((c) => c.id !== selectedClub.id);
    const list = eligible.length > 0 ? eligible : pool;
    const winner = list[Math.floor(Math.random() * list.length)];

    setIsDrawing(true);
    setConceptError(null);
    setScriptError(null);
    setRecordedVideo(null);
    setRenderError(null);
    setActiveQueuedEntryId(null);
    setSavedQueueNotice(null);
    setQueueSaveError(null);
    setCoverHeadline('');
    setRepostDraft(null);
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
        setConcept(
          buildLocalConcept(previewClub, undefined, 'tradicional', {
            avoidStyles: recentNarrativeStylesRef.current,
          })
        );
      } else {
        if (drawTimerRef.current !== null) {
          window.clearInterval(drawTimerRef.current);
          drawTimerRef.current = null;
        }
        setSelectedClub(winner);
        const winnerLocal = buildLocalConcept(winner, undefined, 'tradicional', {
          narrativeStyle: narrativeStyle === 'auto' ? undefined : narrativeStyle,
          avoidStyles: recentNarrativeStylesRef.current,
        });
        recordUsedNarrativeStyle(winnerLocal.narrativeStyle, winnerLocal.narrationScript);
        setConcept(winnerLocal);
        setIsDrawing(false);
        setCurrentTime(VIDEO_DURATION_SEC);
        void generateConceptWithGemini(winner);
      }
    }, 85);
  }, [
    activePage,
    divisionFilter,
    generateConceptWithGemini,
    isDrawing,
    narrativeStyle,
    navigateToPage,
    recordUsedNarrativeStyle,
    selectedClub.id,
  ]);

  const handleRegenerateScript = useCallback(async () => {
    setIsGeneratingScript(true);
    setScriptError(null);
    try {
      const avoidList =
        narrativeStyle === 'auto'
          ? Array.from(
              new Set([
                ...(concept.narrativeStyle ? [concept.narrativeStyle] : []),
                ...recentNarrativeStylesRef.current,
              ])
            )
          : [];

      const payload = JSON.stringify({
        club: selectedClub,
        concept: {
          conceptTitle: concept.conceptTitle,
          kitEdition: concept.kitEdition,
          templateId: concept.templateId,
          collarStyle: concept.collarStyle,
          panelStyle: concept.panelStyle,
          patternStyle: concept.patternStyle,
          detailStyle: concept.detailStyle,
          crestPosition: concept.crestPosition,
          crestColorMode: concept.crestColorMode,
          chestWordmark: concept.chestWordmark,
          backName: concept.backName,
          backNumber: concept.backNumber,
        },
        narrativeStyle,
        avoidStyles: avoidList,
        previousScript: concept.narrationScript,
        recentScripts: recentScriptsRef.current,
      });

      let res: Response | null = null;
      let data: GeminiScriptResponse = {};
      for (let attempt = 0; attempt < 2; attempt++) {
        res = await fetch('/api/script', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
        });
        data = (await res.json()) as GeminiScriptResponse;
        if (res.ok && data.narrationScript) break;
        if (res.status === 503 && attempt === 0) {
          await new Promise((r) => setTimeout(r, 2200));
          continue;
        }
        break;
      }

      if (!res || !res.ok || !data.narrationScript) {
        throw new Error(data.error || 'Falha ao gerar nova narrativa com IA.');
      }

      recordUsedNarrativeStyle(data.narrativeStyle, data.narrationScript);
      setConcept((prev) => {
        const nextCaptions = prev.stageCaptions.map((cap) => ({ ...cap }));
        if (data.stageHighlights) {
          if (nextCaptions[1] && data.stageHighlights.blueprintNote) {
            nextCaptions[1].detail = data.stageHighlights.blueprintNote;
          }
          if (nextCaptions[2] && data.stageHighlights.blocksNote) {
            nextCaptions[2].detail = data.stageHighlights.blocksNote;
          }
          if (nextCaptions[3] && data.stageHighlights.futuristicNote) {
            nextCaptions[3].detail = data.stageHighlights.futuristicNote;
          }
          if (nextCaptions[4] && data.stageHighlights.ctaNote) {
            nextCaptions[4].detail = data.stageHighlights.ctaNote;
          }
        }
        return {
          ...prev,
          narrativeStyle: data.narrativeStyle ?? prev.narrativeStyle,
          narrationScript: data.narrationScript ?? prev.narrationScript,
          socialCaption: data.socialCaption || prev.socialCaption,
          stageCaptions: nextCaptions,
        };
      });
      setNarrationBase64(null);
      setRecordedVideo(null);
      setSavedQueueNotice(null);
    } catch (err) {
      setScriptError(
        err instanceof Error ? err.message : 'Não foi possível criar uma nova narrativa.'
      );
    } finally {
      setIsGeneratingScript(false);
    }
  }, [concept, narrativeStyle, recordUsedNarrativeStyle, selectedClub]);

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
      setSavedQueueNotice(null);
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
    if (patch.narrationScript !== undefined) {
      setNarrationBase64(null);
    }
    const affectsVideo = Object.keys(patch).some(
      (k) => k !== 'socialCaption' && k !== 'hashtags'
    );
    if (affectsVideo) {
      setRecordedVideo(null);
    }
    setSavedQueueNotice(null);
    setQueueSaveError(null);
  }, []);

  const handleUpdatePalette = useCallback(
    (key: keyof JerseyConcept['palette'], value: string) => {
      setConcept((prev) => ({
        ...prev,
        palette: { ...prev.palette, [key]: value },
      }));
      setRecordedVideo(null);
      setSavedQueueNotice(null);
      setQueueSaveError(null);
    },
    []
  );

  const handleApplyKitEdition = useCallback(
    (edition: KitEdition) => {
      const { palette, crestColorMode } = applyKitEditionPalette(selectedClub, edition);
      setConcept((prev) => {
        const nextTitle =
          edition === 'all-black'
            ? `${selectedClub.name} All-Black`
            : edition === 'all-white'
              ? `${selectedClub.name} All-White`
              : edition === 'retro'
                ? `${selectedClub.name} Herança ${selectedClub.founded}`
                : edition === 'futurista'
                  ? `${selectedClub.name} Próxima Era`
                  : `Manto ${selectedClub.nickname}`;
        const refreshed = buildVariedLocalNarration({
          club: selectedClub,
          conceptTitle: nextTitle,
          kitEdition: edition,
          templateId: prev.templateId,
          collarStyle: prev.collarStyle,
          panelStyle: prev.panelStyle,
          patternStyle: prev.patternStyle,
          detailStyle: prev.detailStyle,
          crestPosition: prev.crestPosition,
          crestColorMode,
          backNumber: prev.backNumber,
          style: narrativeStyle === 'auto' ? undefined : narrativeStyle,
          avoidStyles: recentNarrativeStylesRef.current,
        });
        recordUsedNarrativeStyle(refreshed.narrativeStyle);
        return {
          ...prev,
          kitEdition: edition,
          palette,
          crestColorMode,
          conceptTitle: nextTitle,
          narrativeStyle: refreshed.narrativeStyle,
          narrationScript: refreshed.narrationScript,
          socialCaption: refreshed.socialCaption,
          stageCaptions: buildDefaultStageCaptions(
            selectedClub,
            nextTitle,
            prev.fusion,
            refreshed.hookHeadline
          ),
        };
      });
      setNarrationBase64(null);
      setRecordedVideo(null);
      setSavedQueueNotice(null);
      setQueueSaveError(null);
    },
    [narrativeStyle, recordUsedNarrativeStyle, selectedClub]
  );

  const handleUploadCustomCrest = useCallback(
    async (dataUrl: string) => {
      try {
        await setCustomClubCrest(selectedClub.id, dataUrl);
        setCrestVersion((v) => v + 1);
        setRecordedVideo(null);
        setSavedQueueNotice(null);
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
    setRecordedVideo(null);
    setSavedQueueNotice(null);
  }, [selectedClub.id]);

  const handleUploadCustomPattern = useCallback(async (dataUrl: string, fileName: string) => {
    try {
      await setCustomPatternImage(dataUrl, fileName);
      setCustomPatternVersion((v) => v + 1);
      setConcept((prev) => ({
        ...prev,
        patternStyle: 'custom-upload',
        customPatternMode: prev.customPatternMode ?? 'cover',
        customPatternScale: prev.customPatternScale ?? 1,
        customPatternOpacity: prev.customPatternOpacity ?? 0.95,
        customPatternBlend: prev.customPatternBlend ?? 'normal',
      }));
      setRecordedVideo(null);
      setSavedQueueNotice(null);
      setQueueSaveError(null);
    } catch (err) {
      setConceptError(
        err instanceof Error ? err.message : 'Erro ao carregar a imagem da padronagem.'
      );
    }
  }, []);

  const handleResetCustomPattern = useCallback(() => {
    clearCustomPatternImage();
    setCustomPatternVersion((v) => v + 1);
    setConcept((prev) => ({
      ...prev,
      patternStyle: prev.patternStyle === 'custom-upload' ? 'solid-clean' : prev.patternStyle,
    }));
    setRecordedVideo(null);
    setSavedQueueNotice(null);
  }, []);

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

  const handleLoadArchiveEntry = useCallback(
    (entry: SavedConceptEntry) => {
      const club = BRAZILIAN_CLUBS.find((c) => c.id === entry.concept.clubId);
      if (club) {
        setSelectedClub(club);
      }
      const migratedConcept = migrateLegacyConcept(entry.concept);
      setConcept(migratedConcept);
      setNarrationBase64(null);
      setRecordedVideo(null);
      setActiveQueuedEntryId(null);
      setSavedQueueNotice(null);
      setQueueSaveError(null);
      setCoverHeadline('');
      setRepostDraft(null);
      setCurrentTime(VIDEO_DURATION_SEC);
      navigateToPage('estudio');
    },
    [navigateToPage]
  );

  const handleDeleteArchiveEntry = useCallback(
    (id: string) => {
      persistArchive(archive.filter((e) => e.id !== id));
    },
    [archive, persistArchive]
  );

  const handleSaveRenderedToQueue = useCallback(
    async (draft?: { title?: string; caption?: string }): Promise<boolean> => {
      if (isSavingToQueue || isRenderingVideo) return false;
      setIsSavingToQueue(true);
      setQueueSaveError(null);
      setSavedQueueNotice(null);

      try {
        let freshAudio: string | null | undefined = undefined;
        let finalNarration = narrationBase64;

        if (narrationEnabled && !narrationBase64) {
          setQueueSaveStage('Gerando narração IA...');
          freshAudio = await handleGenerateNarration();
          if (!freshAudio) {
            setQueueSaveError(
              'Não foi possível gerar a narração antes de salvar na fila. Verifique a voz e tente novamente.'
            );
            return false;
          }
          finalNarration = freshAudio;
        }

        const hasFreshMatchingVideo = Boolean(
          !freshAudio &&
            recordedVideo &&
            recordedVideo.clubId === concept.clubId &&
            (!narrationEnabled || recordedVideo.hasNarration !== false)
        );

        let videoAsset: RecordedVideoAsset | null = hasFreshMatchingVideo ? recordedVideo : null;

        if (!videoAsset) {
          setQueueSaveStage('Renderizando vídeo MP4 1080×1920...');
          videoAsset = await handleRenderVideo({
            autoDownload: false,
            narrationOverride: freshAudio,
          });
          if (!videoAsset) {
            return false;
          }
        }

        setQueueSaveStage('Salvando vídeo MP4 e narração na fila...');
        const now = Date.now();
        const formattedDate = new Intl.DateTimeFormat('pt-BR', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(now));

        const resolvedTitle =
          draft?.title?.trim() ||
          `${concept.clubName} — ${concept.conceptTitle} #Shorts`.slice(0, 100);
        const resolvedCaption =
          draft?.caption?.trim() || `${concept.socialCaption}\n\n${concept.hashtags.join(' ')}`;

        const entryId = activeQueuedEntryId || `ready-${concept.clubId}-${now}`;
        const entry: PublishedHistoryEntry = {
          id: entryId,
          status: 'ready',
          publishedAt: now,
          queuedAt: now,
          dateLabel: formattedDate,
          clubId: concept.clubId,
          clubName: concept.clubName,
          division: concept.division,
          concept,
          previewDataUrl: createCompactPreviewDataUrl(concept),
          coverTheme,
          coverRevealClub,
          coverHeadline,
          title: resolvedTitle,
          caption: resolvedCaption,
          narrationVoice,
          narrationBase64: finalNarration || null,
          platforms: [],
          hasRenderedVideo: true,
          videoExt: videoAsset.ext,
          videoMimeType: videoAsset.mimeType,
          videoSizeBytes: videoAsset.blob.size,
          videoHasNarration: Boolean(videoAsset.hasNarration ?? finalNarration),
        };

        const updated = await savePublishHistoryEntry(entry, videoAsset.blob);
        setPublishHistory(updated);
        setActiveQueuedEntryId(entry.id);

        const nextReadyCount = updated.filter((item) => item.status === 'ready').length;
        const sizeMb = (videoAsset.blob.size / (1024 * 1024)).toFixed(1);
        setSavedQueueNotice(
          `${concept.clubName} salvo na fila (MP4 ${sizeMb} MB${finalNarration ? ' + narração' : ''}) · ${nextReadyCount} pronto${nextReadyCount === 1 ? '' : 's'} p/ postar.`
        );
        return true;
      } catch (err) {
        setQueueSaveError(
          err instanceof Error
            ? err.message
            : 'Não foi possível salvar o vídeo renderizado na fila.'
        );
        return false;
      } finally {
        setIsSavingToQueue(false);
        setQueueSaveStage(null);
      }
    },
    [
      activeQueuedEntryId,
      concept,
      coverHeadline,
      coverRevealClub,
      coverTheme,
      handleGenerateNarration,
      handleRenderVideo,
      isRenderingVideo,
      isSavingToQueue,
      narrationBase64,
      narrationEnabled,
      narrationVoice,
      recordedVideo,
    ]
  );

  const handlePublishCompleted = useCallback(
    (payload: PublishCompletedPayload) => {
      const now = Date.now();
      const formattedDate = new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(now));

      const finalNarration =
        payload.narrationOverride !== undefined ? payload.narrationOverride : narrationBase64;
      const finalVideo = payload.videoAsset ?? recordedVideo;

      const entryId = activeQueuedEntryId || payload.jobId || `pub-${concept.clubId}-${now}`;
      const entry: PublishedHistoryEntry = {
        id: entryId,
        status: 'published',
        publishedAt: now,
        dateLabel: formattedDate,
        clubId: concept.clubId,
        clubName: concept.clubName,
        division: concept.division,
        concept,
        previewDataUrl: createCompactPreviewDataUrl(concept),
        coverTheme,
        coverRevealClub,
        coverHeadline,
        title: payload.title,
        caption: payload.caption,
        narrationVoice,
        narrationBase64: finalNarration || null,
        platforms: payload.platforms,
        hasRenderedVideo: Boolean(finalVideo?.blob),
        videoExt: finalVideo?.ext,
        videoMimeType: finalVideo?.mimeType,
        videoSizeBytes: finalVideo?.blob?.size,
        videoHasNarration: Boolean(finalVideo?.hasNarration ?? finalNarration),
      };

      void savePublishHistoryEntry(entry, finalVideo?.blob ?? null)
        .then((updated) => {
          setPublishHistory(updated);
          if (activeQueuedEntryId) {
            setActiveQueuedEntryId(null);
          }
          setSavedQueueNotice(null);
        })
        .catch(() => {
          // Fallback: save metadata without video blob if browser quota is tight
          void savePublishHistoryEntry({ ...entry, hasRenderedVideo: false }).then((updated) => {
            setPublishHistory(updated);
            if (activeQueuedEntryId) {
              setActiveQueuedEntryId(null);
            }
          });
        });
    },
    [
      activeQueuedEntryId,
      concept,
      coverHeadline,
      coverRevealClub,
      coverTheme,
      narrationBase64,
      narrationVoice,
      recordedVideo,
    ]
  );

  const handleRestorePublishedEntry = useCallback(
    async (entry: PublishedHistoryEntry, destination: 'publicar' | 'estudio') => {
      const token = ++restoreTokenRef.current;
      const club = BRAZILIAN_CLUBS.find((c) => c.id === entry.clubId);
      if (club) {
        setSelectedClub(club);
      }
      const migrated = migrateLegacyConcept(entry.concept);
      setConcept(migrated);
      setNarrationVoice(entry.narrationVoice || 'Charon');
      setNarrationBase64(entry.narrationBase64 || null);
      setNarrationEnabled(Boolean(entry.narrationBase64));
      setNarrationError(null);
      setCoverTheme(entry.coverTheme || 'studio-offwhite');
      setCoverRevealClub(Boolean(entry.coverRevealClub));
      setCoverHeadline(entry.coverHeadline || '');
      setRecordedVideo(null);
      setRenderError(null);
      setSavedQueueNotice(null);
      setQueueSaveError(null);
      setActiveQueuedEntryId(entry.status === 'ready' ? entry.id : null);
      setCurrentTime(VIDEO_DURATION_SEC);
      setRepostDraft({
        id: `${entry.id}-${Date.now()}`,
        title: entry.title,
        caption: entry.caption,
      });
      navigateToPage(destination);

      if (entry.hasRenderedVideo) {
        const savedBlob = await getHistoryVideoBlob(entry.id);
        if (savedBlob && restoreTokenRef.current === token) {
          setRecordedVideo({
            blob: savedBlob,
            ext: entry.videoExt || 'mp4',
            mimeType: entry.videoMimeType || savedBlob.type || 'video/mp4',
            clubId: entry.clubId,
            clubName: entry.clubName,
            createdAt: entry.publishedAt,
            hasNarration: entry.videoHasNarration ?? Boolean(entry.narrationBase64),
          });
        }
      }
    },
    [navigateToPage]
  );

  const handleDeleteHistoryEntry = useCallback(
    (id: string) => {
      if (activeQueuedEntryId === id) {
        setActiveQueuedEntryId(null);
      }
      void deletePublishHistoryEntry(id).then((updated) => {
        setPublishHistory(updated);
      });
    },
    [activeQueuedEntryId]
  );

  const openHistoryTab = useCallback(
    (tab?: ArchiveTabId) => {
      setHistoryPreferredTab(tab);
      navigateToPage('historico');
    },
    [navigateToPage]
  );

  const isWorkspacePage =
    activePage === 'estudio' || activePage === 'roteiro' || activePage === 'publicar';

  const navItems: Array<{ id: AppPage; label: string }> = [
    { id: 'estudio', label: 'Estúdio' },
    { id: 'roteiro', label: 'Roteiro' },
    { id: 'publicar', label: 'Publicar' },
    { id: 'metricas', label: 'Métricas' },
    {
      id: 'historico',
      label: readyQueueCount > 0 ? `Histórico (${readyQueueCount})` : 'Histórico',
    },
  ];

  return (
    <div className="min-h-screen bg-[#0B0C0F] text-[#F4F5F7] overflow-x-clip flex flex-col">
      {/* Strictly 3-zone Top Bar Contract (56px mobile, 64px desktop) */}
      <header className="sticky top-0 z-30 bg-[#0B0C0F]/92 backdrop-blur-md border-b border-[#222630]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-14 lg:h-16 flex items-center justify-between gap-4 lg:gap-8">
          <a
            href="#/estudio"
            onClick={(e) => {
              e.preventDefault();
              navigateToPage('estudio');
            }}
            className="font-display text-lg font-bold tracking-tight text-[#F4F5F7] whitespace-nowrap shrink-0"
          >
            Manto Lab
          </a>

          <nav
            aria-label="Navegação principal"
            className="hidden lg:flex items-center gap-7 h-full text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activePage === item.id;
              return (
                <a
                  key={item.id}
                  href={`#/${item.id}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToPage(item.id);
                  }}
                  className={`h-full inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-[#F4F5F7] font-semibold border-[#F4F5F7]'
                      : 'text-[#949BA8] border-transparent hover:text-[#F4F5F7]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleDrawRandom}
            disabled={isDrawing || isGeneratingConcept}
            className="min-h-[40px] lg:min-h-0 px-4 py-2 text-xs font-semibold text-[#0B0C0F] bg-[#F4F5F7] hover:bg-white active:scale-[0.98] rounded-xl lg:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {isDrawing ? 'Sorteando...' : 'Sortear Time'}
          </button>
        </div>
      </header>

      {/* Main Content — Dedicated Page Per Menu Item */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-24 lg:py-8 lg:pb-16">
        {/* Mobile Quick Club Bar when viewing 9:16 Video Preview */}
        {mobileShowPreview && isWorkspacePage && (
          <div className="lg:hidden mb-3.5 bg-[#14161B] border border-[#262A33] rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-8 h-8 rounded-lg border border-white/15 shrink-0 overflow-hidden grid grid-cols-2"
                aria-hidden="true"
              >
                <div style={{ backgroundColor: selectedClub.colors.primary }} />
                <div style={{ backgroundColor: selectedClub.colors.secondary }} />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#F4F5F7] truncate">
                  {selectedClub.name}
                </p>
                <p className="text-[11px] text-[#8E95A3] truncate">
                  {selectedClub.division} · {concept.conceptTitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigateToPage('estudio', { mobilePreview: false })}
              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-[#F4F5F7] bg-[#1C1F26] active:bg-[#262B35] border border-[#2C313C] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Editar
            </button>
          </div>
        )}

        {/* Workspace Pages (Estúdio, Roteiro, Publicar) paired with sticky 9:16 VideoStage.
            Kept mounted in DOM when hidden so active publish jobs & status polling NEVER abort on tab switch! */}
        <div
          className={
            isWorkspacePage
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start'
              : 'hidden'
          }
        >
          <div
            className={`${
              mobileShowPreview ? 'hidden lg:flex' : 'flex'
            } lg:col-span-7 xl:col-span-8 flex-col gap-5 lg:gap-6`}
          >
            {/* PAGE 1: ESTÚDIO */}
            {activePage === 'estudio' && (
              <>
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

                <ConceptControls
                  concept={concept}
                  onUpdateConcept={handleUpdateConcept}
                  onUpdatePalette={handleUpdatePalette}
                  onApplyKitEdition={handleApplyKitEdition}
                  onUploadCustomCrest={(url) => void handleUploadCustomCrest(url)}
                  onResetCustomCrest={handleResetCustomCrest}
                  hasCustomCrest={hasCustomClubCrest(selectedClub.id)}
                  onUploadCustomPattern={(url, name) => void handleUploadCustomPattern(url, name)}
                  onResetCustomPattern={handleResetCustomPattern}
                  hasCustomPattern={hasCustomPatternImage()}
                  customPatternPreviewUrl={getCustomPatternMeta()?.dataUrl ?? null}
                  customPatternFileName={getCustomPatternMeta()?.fileName ?? null}
                  narrativeStyle={narrativeStyle}
                  onNarrativeStyleChange={setNarrativeStyle}
                  onRegenerateScript={() => void handleRegenerateScript()}
                  isGeneratingScript={isGeneratingScript}
                  scriptError={scriptError}
                  narrationVoice={narrationVoice}
                  onNarrationVoiceChange={setNarrationVoice}
                  onGenerateNarration={() => void handleGenerateNarration()}
                  isGeneratingNarration={isGeneratingNarration}
                  narrationReady={Boolean(narrationBase64)}
                  narrationError={narrationError}
                  conceptError={conceptError}
                  onRetryConcept={() =>
                    void generateConceptWithGemini(selectedClub, undefined, concept.kitEdition)
                  }
                  isGeneratingConcept={isGeneratingConcept}
                  onSaveToArchive={handleSaveToArchive}
                  savedJustNow={savedJustNow}
                  viewSection="design"
                />
              </>
            )}

            {/* PAGE 2: ROTEIRO & NARRAÇÃO */}
            {activePage === 'roteiro' && (
              <ConceptControls
                concept={concept}
                onUpdateConcept={handleUpdateConcept}
                onUpdatePalette={handleUpdatePalette}
                onApplyKitEdition={handleApplyKitEdition}
                onUploadCustomCrest={(url) => void handleUploadCustomCrest(url)}
                onResetCustomCrest={handleResetCustomCrest}
                hasCustomCrest={hasCustomClubCrest(selectedClub.id)}
                onUploadCustomPattern={(url, name) => void handleUploadCustomPattern(url, name)}
                onResetCustomPattern={handleResetCustomPattern}
                hasCustomPattern={hasCustomPatternImage()}
                customPatternPreviewUrl={getCustomPatternMeta()?.dataUrl ?? null}
                customPatternFileName={getCustomPatternMeta()?.fileName ?? null}
                narrativeStyle={narrativeStyle}
                onNarrativeStyleChange={setNarrativeStyle}
                onRegenerateScript={() => void handleRegenerateScript()}
                isGeneratingScript={isGeneratingScript}
                scriptError={scriptError}
                narrationVoice={narrationVoice}
                onNarrationVoiceChange={setNarrationVoice}
                onGenerateNarration={() => void handleGenerateNarration()}
                isGeneratingNarration={isGeneratingNarration}
                narrationReady={Boolean(narrationBase64)}
                narrationError={narrationError}
                conceptError={conceptError}
                onRetryConcept={() =>
                  void generateConceptWithGemini(selectedClub, undefined, concept.kitEdition)
                }
                isGeneratingConcept={isGeneratingConcept}
                onSaveToArchive={handleSaveToArchive}
                savedJustNow={savedJustNow}
                viewSection="script"
              />
            )}

            {/* PAGE 3: PUBLICAR (kept mounted to preserve in-flight background publish polling) */}
            <div className={activePage === 'publicar' ? 'block' : 'hidden'}>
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
                externalDraft={repostDraft}
                onPublishCompleted={handlePublishCompleted}
                onGoToHistory={() => openHistoryTab(readyQueueCount > 0 ? 'ready' : 'published')}
                onSaveRenderedToQueue={handleSaveRenderedToQueue}
                isSavingToQueue={isSavingToQueue}
                queueSaveStage={queueSaveStage}
                savedQueueNotice={savedQueueNotice}
              />
            </div>
          </div>

          {/* 9:16 VideoStage — Sticky preview alongside Estúdio, Roteiro & Publicar */}
          <aside
            className={`${
              mobileShowPreview ? 'block' : 'hidden'
            } lg:block lg:col-span-5 xl:col-span-4 lg:sticky lg:top-[76px] lg:self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto`}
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
              customPatternVersion={customPatternVersion}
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
              onSaveRenderedToQueue={() => handleSaveRenderedToQueue()}
              isSavingToQueue={isSavingToQueue}
              queueSaveStage={queueSaveStage}
              queueSaveError={queueSaveError}
              savedQueueNotice={savedQueueNotice}
              readyQueueCount={readyQueueCount}
              onGoToQueue={() => openHistoryTab('ready')}
              onDrawNextClub={handleDrawRandom}
            />
          </aside>
        </div>

        {/* PAGE 4: MÉTRICAS (Full-width dedicated page) */}
        {activePage === 'metricas' && (
          <MetricsDashboard onGoToPublish={goToPublishSection} />
        )}

        {/* PAGE 5: HISTÓRICO & ACERVO (Full-width dedicated page) */}
        {activePage === 'historico' && (
          <ReferencesAndArchive
            publishHistory={publishHistory}
            onRepostHistoryEntry={(entry) => void handleRestorePublishedEntry(entry, 'publicar')}
            onEditHistoryEntry={(entry) => void handleRestorePublishedEntry(entry, 'estudio')}
            onDeleteHistoryEntry={handleDeleteHistoryEntry}
            archive={archive}
            onLoadArchiveEntry={handleLoadArchiveEntry}
            onDeleteArchiveEntry={handleDeleteArchiveEntry}
            initialTab={historyPreferredTab}
            onGoToStudio={() => navigateToPage('estudio')}
          />
        )}
      </main>

      <footer className="hidden lg:block border-t border-[#222630] py-8 mt-auto">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#868D9C]">
          <span>
            Manto Lab · Estúdio de Conceitos 2D — Brasil (Séries A, B e C), Europa e América Latina
          </span>
          <span className="tabular-nums">Exportação vertical 1080 × 1920 (9:16)</span>
        </div>
      </footer>

      {/* Fixed Mobile Bottom Navigation Bar (Thumb-Zone Ergonomics) */}
      <nav
        aria-label="Navegação principal mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#111318]/95 backdrop-blur-md border-t border-[#222630] pb-safe"
      >
        <div className="grid grid-cols-6 items-center h-[60px] px-0.5">
          {(
            [
              { id: 'preview', label: 'Prévia', icon: PlaySquare },
              { id: 'estudio', label: 'Estúdio', icon: SlidersHorizontal },
              { id: 'roteiro', label: 'Voz', icon: Mic },
              { id: 'publicar', label: 'Publicar', icon: Send },
              { id: 'metricas', label: 'Métricas', icon: BarChart3 },
              { id: 'historico', label: 'Histórico', icon: History },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active =
              id === 'preview'
                ? mobileShowPreview && isWorkspacePage
                : !mobileShowPreview && activePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'preview') {
                    navigateToPage(isWorkspacePage ? activePage : 'estudio', {
                      mobilePreview: true,
                    });
                  } else {
                    navigateToPage(id, { mobilePreview: false });
                  }
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer ${
                  active ? 'text-[#60A5FA]' : 'text-[#868D9C] hover:text-[#F4F5F7]'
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
