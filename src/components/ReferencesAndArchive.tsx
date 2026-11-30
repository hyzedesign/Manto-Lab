import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ReferenceTemplate, SavedConceptEntry } from '../types/jersey';

interface ReferencesAndArchiveProps {
  references: ReferenceTemplate[];
  activeReferenceId?: string;
  onApplyReference: (ref: ReferenceTemplate) => void;
  archive: SavedConceptEntry[];
  onLoadArchiveEntry: (entry: SavedConceptEntry) => void;
  onDeleteArchiveEntry: (id: string) => void;
}

export const ReferencesAndArchive: React.FC<ReferencesAndArchiveProps> = ({
  references,
  activeReferenceId,
  onApplyReference,
  archive,
  onLoadArchiveEntry,
  onDeleteArchiveEntry,
}) => {
  const [mobileSubTab, setMobileSubTab] = useState<'references' | 'archive'>('references');

  return (
    <div className="flex flex-col gap-6 lg:gap-12 lg:mt-12">
      {/* Mobile-only clean segmented switch between Referências and Acervo */}
      <div className="lg:hidden grid grid-cols-2 gap-1 p-1 bg-[#ECECE7] rounded-xl">
        <button
          type="button"
          onClick={() => setMobileSubTab('references')}
          className={`min-h-[42px] px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            mobileSubTab === 'references'
              ? 'bg-white text-[#111113] shadow-xs'
              : 'text-[#52525B]'
          }`}
        >
          Referências ({references.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileSubTab('archive')}
          className={`min-h-[42px] px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            mobileSubTab === 'archive'
              ? 'bg-white text-[#111113] shadow-xs'
              : 'text-[#52525B]'
          }`}
        >
          Acervo Salvo ({archive.length})
        </button>
      </div>

      {/* 2D Reference Board using user's exact attached images */}
      <section
        id="referencias"
        className={`${
          mobileSubTab === 'references' ? 'flex' : 'hidden'
        } lg:flex flex-col gap-4 sm:gap-5`}
      >
        <div className="flex flex-wrap items-end justify-between gap-2 sm:gap-4 border-b border-[#E4E4E0] pb-3.5 sm:pb-4">
          <div>
            <p className="text-xs text-[#6B6B72]">Base visual de moldes 2D frente e costas</p>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#111113] mt-1">
              Referências de Modelagem
            </h2>
          </div>
          <p className="text-xs text-[#52525B]">
            Toque em uma referência para aplicar a construção de recortes ao time sorteado
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {references.map((ref) => {
            const isSelected = activeReferenceId === ref.id;
            return (
              <button
                key={ref.id}
                type="button"
                onClick={() => onApplyReference(ref)}
                className={`group text-left bg-white rounded-2xl overflow-hidden border transition-all active:scale-[0.98] cursor-pointer flex flex-col ${
                  isSelected
                    ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20'
                    : 'border-[#E4E4E0] hover:border-[#A1A1AA]'
                }`}
              >
                <div className="aspect-[4/3] w-full bg-[#F4F4F0] p-2 overflow-hidden flex items-center justify-center">
                  <img
                    src={ref.imagePath}
                    alt={ref.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </div>
                <div className="p-3 sm:p-4 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <h3 className="font-display text-xs sm:text-sm font-semibold text-[#111113] truncate">
                      {ref.title}
                    </h3>
                    {isSelected && (
                      <span className="text-[11px] font-medium text-[#2563EB] whitespace-nowrap shrink-0">
                        Ativo
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] sm:text-xs text-[#52525B] leading-snug sm:leading-relaxed line-clamp-2">
                    {ref.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Saved Daily Concepts Archive */}
      <section
        id="acervo"
        className={`${
          mobileSubTab === 'archive' ? 'flex' : 'hidden'
        } lg:flex flex-col gap-4 sm:gap-5`}
      >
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
