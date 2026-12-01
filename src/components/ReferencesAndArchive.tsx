import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  History,
  Layers,
  Mic,
  Play,
  Send,
  SlidersHorizontal,
  Square,
  Trash2,
} from 'lucide-react';
import { SavedConceptEntry } from '../types/jersey';
import {
  PublishedHistoryEntry,
  PublishedPlatformKey,
} from '../engine/publishHistoryStore';

interface ReferencesAndArchiveProps {
  publishHistory: PublishedHistoryEntry[];
  onRepostHistoryEntry: (entry: PublishedHistoryEntry) => void;
  onEditHistoryEntry: (entry: PublishedHistoryEntry) => void;
  onDeleteHistoryEntry: (id: string) => void;
  archive: SavedConceptEntry[];
  onLoadArchiveEntry: (entry: SavedConceptEntry) => void;
  onDeleteArchiveEntry: (id: string) => void;
}

const PLATFORM_LABELS: Record<PublishedPlatformKey, string> = {
  youtube: 'YouTube',
  instagram: 'Instagram',
  facebook: 'Facebook',
  instagramStory: 'Story IG',
  facebookStory: 'Story FB',
};

export const ReferencesAndArchive: React.FC<ReferencesAndArchiveProps> = ({
  publishHistory,
  onRepostHistoryEntry,
  onEditHistoryEntry,
  onDeleteHistoryEntry,
  archive,
  onLoadArchiveEntry,
  onDeleteArchiveEntry,
}) => {
  const [activeTab, setActiveTab] = useState<'published' | 'saved'>('published');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setPlayingId(null);
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handleTogglePlayNarration = (entry: PublishedHistoryEntry) => {
    if (!entry.narrationBase64) return;
    if (playingId === entry.id) {
      stopAudio();
      return;
    }
    stopAudio();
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

  return (
    <section id="historico" className="flex flex-col gap-5">
      {/* Header & Interactive Tab Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4E4E0] pb-4">
        <div>
          <p className="text-xs text-[#6B6B72]">
            Publicações com narração salva e conceitos arquivados
          </p>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#111113] mt-1">
            Histórico &amp; Acervo
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Filtrar histórico e acervo"
          className="inline-flex items-center bg-[#ECECE7] p-1 rounded-xl self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'published'}
            onClick={() => setActiveTab('published')}
            className={`min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
              activeTab === 'published'
                ? 'bg-white text-[#111113] shadow-xs'
                : 'text-[#52525B] hover:text-[#111113]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Publicações ({publishHistory.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'saved'}
            onClick={() => setActiveTab('saved')}
            className={`min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
              activeTab === 'saved'
                ? 'bg-white text-[#111113] shadow-xs'
                : 'text-[#52525B] hover:text-[#111113]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Conceitos Salvos ({archive.length})
          </button>
        </div>
      </div>

      {/* Tab 1: Publication History WITH Saved Narration */}
      {activeTab === 'published' && (
        <>
          {publishHistory.length === 0 ? (
            <div className="bg-white border border-[#E4E4E0] rounded-2xl p-8 text-center flex flex-col items-center gap-2">
              <History className="w-6 h-6 text-[#A1A1AA]" />
              <p className="text-sm font-semibold text-[#111113]">
                Nenhuma publicação registrada ainda
              </p>
              <p className="text-xs text-[#6B6B72] max-w-md leading-relaxed">
                Sempre que você publicar um vídeo pelo painel Publicar, o manto, a capa, a legenda e a narração ficam salvos aqui automaticamente para você ouvir e postar novamente quando quiser.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {publishHistory.map((entry) => {
                const successfulPlatforms = entry.platforms.filter((p) => p.ok);
                const isPlaying = playingId === entry.id;

                return (
                  <article
                    key={entry.id}
                    className="bg-white border border-[#E4E4E0] rounded-2xl overflow-hidden flex flex-col"
                  >
                    {/* Preview Image */}
                    <button
                      type="button"
                      onClick={() => onRepostHistoryEntry(entry)}
                      className="aspect-[4/3] w-full bg-[#C8C5BA] overflow-hidden cursor-pointer block"
                      title="Carregar para postar novamente"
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

                    {/* Details */}
                    <div className="p-4 flex-1 flex flex-col gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] text-[#6B6B72] tabular-nums">
                          {entry.dateLabel} · {entry.division}
                        </p>
                        <h2 className="font-display text-sm sm:text-base font-semibold text-[#111113] line-clamp-1 mt-0.5">
                          {entry.clubName} — {entry.concept.conceptTitle}
                        </h2>
                        <p className="text-xs text-[#52525B] line-clamp-1 mt-0.5">
                          {entry.title}
                        </p>
                      </div>

                      {/* Published Platforms (clean text links separated by middle dot, zero static pills) */}
                      {successfulPlatforms.length > 0 && (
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
                              isPlaying
                                ? 'bg-[#111113] text-white'
                                : 'bg-white border border-[#E4E4E0] text-[#111113] hover:bg-[#F4F4F0]'
                            }`}
                          >
                            {isPlaying ? (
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

                      {/* Actions: Repost, Edit, Delete */}
                      <div className="pt-2 mt-auto border-t border-[#ECECE7] flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            stopAudio();
                            onRepostHistoryEntry(entry);
                          }}
                          className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.98] rounded-lg transition-all whitespace-nowrap cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Postar Novamente
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            stopAudio();
                            onEditHistoryEntry(entry);
                          }}
                          title="Abrir no Estúdio com narração"
                          className="min-h-[38px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#111113] bg-[#F4F4F0] hover:bg-[#EAEAE4] rounded-lg transition-colors cursor-pointer shrink-0"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (playingId === entry.id) stopAudio();
                            onDeleteHistoryEntry(entry.id);
                          }}
                          aria-label={`Remover publicação ${entry.clubName}`}
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center p-1.5 text-[#71717A] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Tab 2: Saved Draft Concepts */}
      {activeTab === 'saved' && (
        <>
          {archive.length === 0 ? (
            <div className="bg-white border border-[#E4E4E0] rounded-2xl p-8 text-center">
              <p className="text-sm font-semibold text-[#111113]">
                Nenhum conceito salvo no acervo ainda
              </p>
              <p className="text-xs text-[#6B6B72] mt-1">
                Use o botão &ldquo;Salvar no acervo&rdquo; na página Estúdio para arquivar os mantos criados e reexportar vídeos depois.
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
