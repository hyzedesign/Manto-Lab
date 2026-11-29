import React from 'react';
import { Dices, RefreshCw } from 'lucide-react';
import { BrazilianClub, Division } from '../types/jersey';

interface ClubDrawPanelProps {
  selectedClub: BrazilianClub;
  dailyClub: BrazilianClub;
  dateLabel: string;
  divisionFilter: 'all' | Division;
  onDivisionFilterChange: (filter: 'all' | Division) => void;
  clubs: BrazilianClub[];
  onSelectClub: (club: BrazilianClub) => void;
  onDrawRandom: () => void;
  isDrawing: boolean;
  onGenerateAiConcept: () => void;
  isGeneratingConcept: boolean;
}

export const ClubDrawPanel: React.FC<ClubDrawPanelProps> = ({
  selectedClub,
  dailyClub,
  dateLabel,
  divisionFilter,
  onDivisionFilterChange,
  clubs,
  onSelectClub,
  onDrawRandom,
  isDrawing,
  onGenerateAiConcept,
  isGeneratingConcept,
}) => {
  const isTodayClub = selectedClub.id === dailyClub.id;
  const filteredClubs =
    divisionFilter === 'all'
      ? clubs
      : clubs.filter((c) => c.division === divisionFilter);

  return (
    <section className="bg-white border border-[#E4E4E0] rounded-2xl p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B6B72]">
            <span>{isTodayClub ? `Sorteio de hoje (${dateLabel})` : 'Clube selecionado'}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedClub.division}</span>
            <span aria-hidden="true">·</span>
            <span>
              {selectedClub.city}, {selectedClub.state}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Fundado em {selectedClub.founded}</span>
          </div>

          <div className="flex items-center gap-3.5 mt-2">
            {/* Minimalist geometric club color mark */}
            <div
              className="w-9 h-9 rounded-lg border border-black/15 shrink-0 overflow-hidden grid grid-cols-2"
              aria-hidden="true"
            >
              <div style={{ backgroundColor: selectedClub.colors.primary }} />
              <div style={{ backgroundColor: selectedClub.colors.secondary }} />
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111113] text-balance">
              {selectedClub.name}
            </h1>
          </div>

          <p className="text-sm text-[#52525B] mt-1.5">
            {selectedClub.nickname} · Mascote: {selectedClub.mascot}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onDrawRandom}
            disabled={isDrawing || isGeneratingConcept}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#111113] hover:bg-[#27272A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Dices className={`w-4 h-4 ${isDrawing ? 'animate-spin' : ''}`} />
            {isDrawing ? 'Sorteando...' : 'Novo Sorteio'}
          </button>

          <button
            type="button"
            onClick={onGenerateAiConcept}
            disabled={isGeneratingConcept || isDrawing}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#2563EB] bg-[#2563EB]/10 hover:bg-[#2563EB]/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingConcept ? 'animate-spin' : ''}`} />
            {isGeneratingConcept ? 'Criando conceito...' : 'Recriar Conceito IA'}
          </button>
        </div>
      </div>

      {/* Division Filter & Direct Club Selector */}
      <div className="pt-4 border-t border-[#ECECE7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F4F0] rounded-lg w-fit">
          {(['all', 'Série A', 'Série B', 'Série C'] as const).map((tab) => {
            const active = divisionFilter === tab;
            const count =
              tab === 'all' ? clubs.length : clubs.filter((c) => c.division === tab).length;
            const label = tab === 'all' ? `Todos (${count})` : `${tab} (${count})`;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => onDivisionFilterChange(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#111113] shadow-xs'
                    : 'text-[#52525B] hover:text-[#111113]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <label htmlFor="club-picker" className="text-xs text-[#6B6B72] whitespace-nowrap">
            Trocar clube:
          </label>
          <select
            id="club-picker"
            value={selectedClub.id}
            onChange={(e) => {
              const found = clubs.find((c) => c.id === e.target.value);
              if (found) onSelectClub(found);
            }}
            className="text-xs font-medium text-[#111113] bg-[#F8F8F6] border border-[#E4E4E0] rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 min-w-[200px]"
          >
            {filteredClubs.map((club) => (
              <option key={club.id} value={club.id}>
                {club.name} ({club.division} · {club.state})
              </option>
            ))}
          </select>

          {!isTodayClub && (
            <button
              type="button"
              onClick={() => onSelectClub(dailyClub)}
              className="text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Voltar ao de hoje
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
