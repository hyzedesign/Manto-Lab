import React from 'react';
import { Trash2 } from 'lucide-react';
import { SavedConceptEntry } from '../types/jersey';

interface ReferencesAndArchiveProps {
  archive: SavedConceptEntry[];
  onLoadArchiveEntry: (entry: SavedConceptEntry) => void;
  onDeleteArchiveEntry: (id: string) => void;
}

export const ReferencesAndArchive: React.FC<ReferencesAndArchiveProps> = ({
  archive,
  onLoadArchiveEntry,
  onDeleteArchiveEntry,
}) => {
  return (
    <div className="flex flex-col gap-6 lg:gap-10 lg:mt-12">
      {/* Saved Daily Concepts Archive */}
      <section id="acervo" className="flex flex-col gap-4 sm:gap-5">
        <div className="flex flex-wrap items-end justify-between gap-2 sm:gap-4 border-b border-[#E4E4E0] pb-3.5 sm:pb-4">
          <div>
            <p className="text-xs text-[#6B6B72]">Histórico de criações salvas</p>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#111113] mt-1">
              Acervo de Conceitos
            </h2>
          </div>
          <p className="text-xs text-[#52525B] tabular-nums">
            {archive.length} {archive.length === 1 ? 'conceito salvo' : 'conceitos salvos'}
          </p>
        </div>

        {archive.length === 0 ? (
          <div className="bg-white border border-[#E4E4E0] rounded-2xl p-6 sm:p-8 text-center">
            <p className="text-sm font-medium text-[#111113]">
              Nenhum conceito salvo no acervo ainda
            </p>
            <p className="text-xs text-[#6B6B72] mt-1">
              Use o botão &ldquo;Salvar no acervo&rdquo; na aba Estúdio para arquivar os mantos criados e reexportar vídeos depois.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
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
                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-1.5 text-[#71717A] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-xl sm:rounded-md transition-colors cursor-pointer shrink-0"
                    aria-label={`Remover conceito ${entry.concept.clubName}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
