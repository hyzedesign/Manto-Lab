import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkCheck,
  Download,
  ExternalLink,
  Film,
  History,
  Layers,
  Loader2,
  Mic,
  Play,
  Send,
  SlidersHorizontal,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { SavedConceptEntry } from '../types/jersey';
import {
  getHistoryVideoBlob,
  PublishedHistoryEntry,
  PublishedPlatformKey,
} from '../engine/publishHistoryStore';

export type ArchiveTabId = 'ready' | 'published' | 'saved';

interface ReferencesAndArchiveProps {
  publishHistory: PublishedHistoryEntry[];
  onRepostHistoryEntry: (entry: PublishedHistoryEntry) => void;
  onEditHistoryEntry: (entry: PublishedHistoryEntry) => void;
  onDeleteHistoryEntry: (id: string) => void;
  archive: SavedConceptEntry[];
  onLoadArchiveEntry: (entry: SavedConceptEntry) => void;
  onDeleteArchiveEntry: (id: string) => void;
  initialTab?: ArchiveTabId;
  onGoToStudio?: () => void;
}

const PLATFORM_LABELS: Record<PublishedPlatformKey, string> = {
  youtube: 'YouTube',
  instagram: 'Instagram',
  facebook: 'Facebook',
  instagramStory: 'Story IG',
  facebookStory: 'Story FB',
};

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const ReferencesAndArchive: React.FC<ReferencesAndArchiveProps> = ({
  publishHistory,
  onRepostHistoryEntry,
  onEditHistoryEntry,
  onDeleteHistoryEntry,
  archive,
  onLoadArchiveEntry,
  onDeleteArchiveEntry,
  initialTab,
  onGoToStudio,
}) => {
  const readyEntries = useMemo(
    () => publishHistory.filter((item) => item.status === 'ready'),
    [publishHistory]
  );
  const publishedEntries = useMemo(
    () => publishHistory.filter((item) => item.status !== 'ready'),
    [publishHistory]
  );

  const [activeTab, setActiveTab] = useState<ArchiveTabId>(() => {
    if (initialTab) return initialTab;
    return readyEntries.length > 0 ? 'ready' : 'published';
  });
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [watchingVideo, setWatchingVideo] = useState<{ id: string; url: string } | null>(null);
  const [loadingVideoId, setLoadingVideoId] = useState<string | null>(null);
  const [downloadingVideoId, setDownloadingVideoId] = useState<string | null>(null);
  const [videoNoticeError, setVideoNoticeError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const watchingUrlRef = useRef<string | null>(null);
  const didAutoSelectReadyRef = useRef(false);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      didAutoSelectReadyRef.current = true;
    }
  }, [initialTab]);

  // If IndexedDB finishes loading async and we have queued videos, auto-focus "Prontos p/ Postar" once
  useEffect(() => {
    if (!initialTab && !didAutoSelectReadyRef.current && readyEntries.length > 0) {
      didAutoSelectReadyRef.current = true;
      setActiveTab('ready');
    }
  }, [initialTab, readyEntries.length]);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setPlayingId(null);
  }, []);

  const closeWatchingVideo = useCallback(() => {
    if (watchingUrlRef.current) {
      URL.revokeObjectURL(watchingUrlRef.current);
      watchingUrlRef.current = null;
    }
    setWatchingVideo(null);
  }, []);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (watchingUrlRef.current) {
        URL.revokeObjectURL(watchingUrlRef.current);
        watchingUrlRef.current = null;
      }
    };
  }, []);

  const handleTabSwitch = (next: ArchiveTabId) => {
    stopAudio();
    closeWatchingVideo();
    setVideoNoticeError(null);
    setActiveTab(next);
  };

  const handleTogglePlayNarration = (entry: PublishedHistoryEntry) => {
    if (!entry.narrationBase64) return;
    if (playingId === entry.id) {
      stopAudio();
      return;
    }
    stopAudio();
    closeWatchingVideo();
    const audio = new Audio(`data:audio/wav;base64,${entry.narrationBase64}`);
    audio.onended = () => {
      setPlayingId(null);
      audioRef.current = null;
    };
    audio.onerror = () => {
      setPlayingId(null);
      audioRef.current = null;
    };
    audioRef.current = audio;
    setPlayingId(entry.id);
    void audio.play().catch(() => {
      setPlayingId(null);
      audioRef.current = null;
    });
  };

  const handleToggleWatchVideo = async (entry: PublishedHistoryEntry) => {
    setVideoNoticeError(null);
    if (watchingVideo?.id === entry.id) {
      closeWatchingVideo();
      return;
    }
    stopAudio();
    closeWatchingVideo();
    setLoadingVideoId(entry.id);
    try {
      const blob = await getHistoryVideoBlob(entry.id);
      if (!blob) {
        setVideoNoticeError(
          'Arquivo MP4 não encontrado no armazenamento local. Clique em "Postar Agora" para renderizar novamente.'
        );
        return;
      }
      const url = URL.createObjectURL(blob);
      watchingUrlRef.current = url;
      setWatchingVideo({ id: entry.id, url });
    } catch {
      setVideoNoticeError('Não foi possível carregar o vídeo salvo.');
    } finally {
      setLoadingVideoId(null);
    }
  };

  const handleDownloadSavedVideo = async (entry: PublishedHistoryEntry) => {
    setVideoNoticeError(null);
    setDownloadingVideoId(entry.id);
    try {
      const blob = await getHistoryVideoBlob(entry.id);
      if (!blob) {
        setVideoNoticeError(
          'Arquivo MP4 não encontrado no armazenamento local. Abra no painel Publicar para renderizar novamente.'
        );
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `manto-lab-${entry.clubId}-1080x1920.${entry.videoExt || 'mp4'}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setVideoNoticeError('Não foi possível baixar o MP4 salvo.');
    } finally {
      setDownloadingVideoId(null);
    }
  };

  const renderHistoryCard = (entry: PublishedHistoryEntry, isQueueItem: boolean) => {
    const successfulPlatforms = entry.platforms.filter((p) => p.ok);
    const isPlayingAudio = playingId === entry.id;
    const isWatching = watchingVideo?.id === entry.id;
    const isLoadingVideo = loadingVideoId === entry.id;
    const isDownloading = downloadingVideoId === entry.id;
    const sizeText = formatFileSize(entry.videoSizeBytes);

    return (
      <article
        key={entry.id}
        className="bg-white border border-[#E4E4E0] rounded-2xl overflow-hidden flex flex-col"
      >
        {/* Preview Image OR Inline MP4 Video Player */}
        {isWatching && watchingVideo ? (
          <div className="relative aspect-[4/3] w-full bg-[#111113] flex items-center justify-center overflow-hidden">
            <video
              src={watchingVideo.url}
              controls
              playsInline
              autoPlay
              className="w-full h-full object-contain"
            />
            <button
              type="button"
              onClick={closeWatchingVideo}
              aria-label="Fechar prévia do vídeo"
              className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-black/70 hover:bg-black text-white inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              stopAudio();
              closeWatchingVideo();
              onRepostHistoryEntry(entry);
            }}
            className="aspect-[4/3] w-full bg-[#C8C5BA] overflow-hidden cursor-pointer block"
            title={
              isQueueItem
                ? 'Carregar vídeo pronto no painel Publicar'
                : 'Carregar para postar novamente'
            }
          >
            {entry.previewDataUrl ? (
              <img
                src={entry.previewDataUrl}
                alt={entry.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-sm font-display font-semibold text-[#111113] bg-[#ECEBE6]">
                {entry.clubName}
              </div>
            )}
          </button>
        )}

        {/* Details */}
        <div className="p-4 flex-1 flex flex-col gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-[#6B6B72] tabular-nums">
              {isQueueItem ? 'Salvo em ' : ''}
              {entry.dateLabel} · {entry.division}
            </p>
            <h2 className="font-display text-sm sm:text-base font-semibold text-[#111113] line-clamp-1 mt-0.5">
              {entry.clubName} — {entry.concept.conceptTitle}
            </h2>
            <p className="text-xs text-[#52525B] line-clamp-1 mt-0.5">{entry.title}</p>
          </div>

          {/* Published Platforms (for already-published cards) */}
          {!isQueueItem && successfulPlatforms.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#52525B]">
              {successfulPlatforms.map((p, idx) => (
                <React.Fragment key={`${entry.id}-${p.platform}`}>
                  {idx > 0 && <span className="text-[#D4D4D8]">·</span>}
                  {p.url ? (
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#15803D] hover:underline"
                    >
                      {PLATFORM_LABELS[p.platform]}
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  ) : (
                    <span className="font-medium text-[#15803D]">
                      {PLATFORM_LABELS[p.platform]}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Rendered MP4 Ready Row */}
          {entry.hasRenderedVideo && (
            <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Film className="w-3.5 h-3.5 shrink-0 text-[#15803D]" />
                <span className="text-[11px] font-medium text-[#166534] truncate tabular-nums">
                  MP4 pronto{sizeText ? ` · ${sizeText}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isLoadingVideo}
                  onClick={() => void handleToggleWatchVideo(entry)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isWatching
                      ? 'bg-[#111113] text-white'
                      : 'bg-white border border-[#BBF7D0] text-[#111113] hover:bg-[#DCFCE7]'
                  }`}
                >
                  {isLoadingVideo ? (
                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                  ) : isWatching ? (
                    <Square className="w-2.5 h-2.5 fill-current" />
                  ) : (
                    <Play className="w-2.5 h-2.5 fill-current" />
                  )}
                  {isWatching ? 'Fechar' : 'Assistir'}
                </button>
                <button
                  type="button"
                  disabled={isDownloading}
                  onClick={() => void handleDownloadSavedVideo(entry)}
                  title="Baixar MP4 salvo"
                  aria-label={`Baixar MP4 ${entry.clubName}`}
                  className="inline-flex items-center justify-center p-1.5 bg-white border border-[#BBF7D0] text-[#111113] hover:bg-[#DCFCE7] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isDownloading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Download className="w-3 h-3" />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Saved Narration Audio Playback Row */}
          <div className="bg-[#F8F8F6] border border-[#E4E4E0] rounded-xl px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Mic
                className={`w-3.5 h-3.5 shrink-0 ${
                  entry.narrationBase64 ? 'text-[#2563EB]' : 'text-[#A1A1AA]'
                }`}
              />
              <span className="text-[11px] text-[#52525B] truncate">
                {entry.narrationBase64
                  ? `Narração salva · ${entry.narrationVoice}`
                  : 'Sem narração salva'}
              </span>
            </div>
            {entry.narrationBase64 && (
              <button
                type="button"
                onClick={() => handleTogglePlayNarration(entry)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isPlayingAudio
                    ? 'bg-[#111113] text-white'
                    : 'bg-white border border-[#E4E4E0] text-[#111113] hover:bg-[#F4F4F0]'
                }`}
              >
                {isPlayingAudio ? (
                  <>
                    <Square className="w-2.5 h-2.5 fill-current" />
                    Parar
                  </>
                ) : (
                  <>
                    <Play className="w-2.5 h-2.5 fill-current" />
                    Ouvir
                  </>
                )}
              </button>
            )}
          </div>

          {/* Actions: Post Now / Repost, Edit, Delete */}
          <div className="pt-2 mt-auto border-t border-[#ECECE7] flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                stopAudio();
                closeWatchingVideo();
                onRepostHistoryEntry(entry);
              }}
              className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.98] rounded-lg transition-all whitespace-nowrap cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {isQueueItem ? 'Postar Agora' : 'Postar Novamente'}
            </button>
            <button
              type="button"
              onClick={() => {
                stopAudio();
                closeWatchingVideo();
                onEditHistoryEntry(entry);
              }}
              title="Abrir no Estúdio com narração e vídeo"
              className="min-h-[38px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#111113] bg-[#F4F4F0] hover:bg-[#EAEAE4] rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Editar
            </button>
            <button
              type="button"
              onClick={() => {
                if (playingId === entry.id) stopAudio();
                if (watchingVideo?.id === entry.id) closeWatchingVideo();
                onDeleteHistoryEntry(entry.id);
              }}
              aria-label={`Remover ${entry.clubName}`}
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center p-1.5 text-[#71717A] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <section id="historico" className="flex flex-col gap-5">
      {/* Header & Interactive Tab Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4E4E0] pb-4">
        <div>
          <p className="text-xs text-[#6B6B72]">
            Vídeos MP4 renderizados na fila, publicações realizadas e conceitos arquivados
          </p>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#111113] mt-1">
            Histórico &amp; Fila de Vídeos
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Filtrar fila e histórico"
          className="inline-flex flex-wrap items-center bg-[#ECECE7] p-1 rounded-xl self-start md:self-auto gap-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ready'}
            onClick={() => handleTabSwitch('ready')}
            className={`min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
              activeTab === 'ready'
                ? 'bg-white text-[#111113] shadow-xs'
                : 'text-[#52525B] hover:text-[#111113]'
            }`}
          >
            <BookmarkCheck className="w-3.5 h-3.5 text-[#2563EB]" />
            Prontos p/ Postar ({readyEntries.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'published'}
            onClick={() => handleTabSwitch('published')}
            className={`min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
              activeTab === 'published'
                ? 'bg-white text-[#111113] shadow-xs'
                : 'text-[#52525B] hover:text-[#111113]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Publicações ({publishedEntries.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'saved'}
            onClick={() => handleTabSwitch('saved')}
            className={`min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
              activeTab === 'saved'
                ? 'bg-white text-[#111113] shadow-xs'
                : 'text-[#52525B] hover:text-[#111113]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Conceitos ({archive.length})
          </button>
        </div>
      </div>

      {videoNoticeError && (
        <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3">
          {videoNoticeError}
        </div>
      )}

      {/* Tab 1: Ready-to-Post Queue (Rendered MP4 + Narration) */}
      {activeTab === 'ready' && (
        <>
          {readyEntries.length === 0 ? (
            <div className="bg-white border border-[#E4E4E0] rounded-2xl p-8 text-center flex flex-col items-center gap-2.5">
              <BookmarkCheck className="w-6 h-6 text-[#2563EB]" />
              <p className="text-sm font-semibold text-[#111113]">
                Nenhum vídeo pronto na fila ainda
              </p>
              <p className="text-xs text-[#6B6B72] max-w-md leading-relaxed">
                Crie vários conceitos em sequência no Estúdio e clique em &ldquo;Gerar Voz, Renderizar e Salvar p/ Depois&rdquo; na prévia lateral. Cada vídeo MP4 renderizado com narração fica salvo aqui pronto para postar com 1 clique, sem precisar renderizar de novo.
              </p>
              {onGoToStudio && (
                <button
                  type="button"
                  onClick={onGoToStudio}
                  className="mt-1 px-4 py-2 text-xs font-semibold text-white bg-[#111113] hover:bg-[#27272A] rounded-lg transition-colors cursor-pointer"
                >
                  Criar Vídeos no Estúdio
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {readyEntries.map((entry) => renderHistoryCard(entry, true))}
            </div>
          )}
        </>
      )}

      {/* Tab 2: Publication History WITH Saved Narration & Video */}
      {activeTab === 'published' && (
        <>
          {publishedEntries.length === 0 ? (
            <div className="bg-white border border-[#E4E4E0] rounded-2xl p-8 text-center flex flex-col items-center gap-2">
              <History className="w-6 h-6 text-[#A1A1AA]" />
              <p className="text-sm font-semibold text-[#111113]">
                Nenhuma publicação registrada ainda
              </p>
              <p className="text-xs text-[#6B6B72] max-w-md leading-relaxed">
                Sempre que você publicar um vídeo pelo painel Publicar, o manto, a capa, a legenda, a narração e o MP4 ficam salvos aqui automaticamente para você ouvir, baixar ou postar novamente quando quiser.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {publishedEntries.map((entry) => renderHistoryCard(entry, false))}
            </div>
          )}
        </>
      )}

      {/* Tab 3: Saved Draft Concepts */}
      {activeTab === 'saved' && (
        <>
          {archive.length === 0 ? (
            <div className="bg-white border border-[#E4E4E0] rounded-2xl p-8 text-center">
              <p className="text-sm font-semibold text-[#111113]">
                Nenhum conceito salvo no acervo ainda
              </p>
              <p className="text-xs text-[#6B6B72] mt-1">
                Use o botão &ldquo;Salvar no acervo&rdquo; na página Estúdio para arquivar rascunhos leves dos mantos criados.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {archive.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-white border border-[#E4E4E0] rounded-2xl overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => onLoadArchiveEntry(entry)}
                    className="aspect-[4/3] w-full bg-[#C8C5BA] overflow-hidden cursor-pointer block"
                  >
                    {entry.previewDataUrl ? (
                      <img
                        src={entry.previewDataUrl}
                        alt={`Conceito ${entry.concept.clubName}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center text-sm font-display font-semibold text-[#111113]"
                        style={{
                          backgroundColor:
                            entry.concept.kitEdition === 'all-white' ? '#E5E3DC' : '#ECEBE6',
                        }}
                      >
                        {entry.concept.clubName}
                      </div>
                    )}
                  </button>
                  <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onLoadArchiveEntry(entry)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p className="text-[11px] text-[#6B6B72] tabular-nums">
                        {entry.concept.division} · {entry.dateKey}
                      </p>
                      <h3 className="font-display text-sm sm:text-base font-semibold text-[#111113] truncate mt-0.5">
                        {entry.concept.clubName} — {entry.concept.conceptTitle}
                      </h3>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteArchiveEntry(entry.id)}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-1.5 text-[#71717A] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors cursor-pointer shrink-0"
                      aria-label={`Remover conceito ${entry.concept.clubName}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
};
