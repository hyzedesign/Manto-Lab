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
    <section className="bg-white border border-[#E4E4E0] rounded-2xl p-4 sm:p-6 flex flex-col gap-4 sm:gap-5">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B6B72]">
            <span>{isTodayClub ? `Sorteio de hoje (${dateLabel})` : 'Clube selecionado'}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedClub.division}</span>
            <span aria-hidden="true">·</span>
            <span>
              {selectedClub.city}, {selectedClub.state}
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="tabular-nums hidden sm:inline">Fundado em {selectedClub.founded}</span>
          </div>

          <div className="flex items-center gap-3 mt-2">
            {/* Minimalist geometric club color mark */}
            <div
              className="w-9 h-9 rounded-lg border border-black/15 shrink-0 overflow-hidden grid grid-cols-2"
              aria-hidden="true"
            >
              <div style={{ backgroundColor: selectedClub.colors.primary }} />
              <div style={{ backgroundColor: selectedClub.colors.secondary }} />
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#111113] text-balance truncate">
              {selectedClub.name}
            </h1>
          </div>

          <p className="text-xs sm:text-sm text-[#52525B] mt-1.5">
            {selectedClub.nickname} · Mascote: {selectedClub.mascot}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={onDrawRandom}
            disabled={isDrawing || isGeneratingConcept}
            className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 min-h-[44px] sm:min-h-0 py-2.5 text-xs font-semibold text-white bg-[#111113] hover:bg-[#27272A] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Dices className={`w-4 h-4 shrink-0 ${isDrawing ? 'animate-spin' : ''}`} />
            {isDrawing ? 'Sorteando...' : 'Novo Sorteio'}
          </button>

          <button
            type="button"
            onClick={onGenerateAiConcept}
            disabled={isGeneratingConcept || isDrawing}
            className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 min-h-[44px] sm:min-h-0 py-2.5 text-xs font-semibold text-[#2563EB] bg-[#2563EB]/10 hover:bg-[#2563EB]/15 active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isGeneratingConcept ? 'animate-spin' : ''}`} />
            {isGeneratingConcept ? 'Criando...' : 'Recriar IA'}
          </button>
        </div>
      </div>

      {/* Division Filter & Direct Club Selector */}
      <div className="pt-4 border-t border-[#ECECE7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-1 p-1 bg-[#F4F4F0] rounded-xl sm:rounded-lg w-full sm:w-fit">
          {(['all', 'Série A', 'Série B', 'Série C'] as const).map((tab) => {
            const active = divisionFilter === tab;
            const count =
              tab === 'all' ? clubs.length : clubs.filter((c) => c.division === tab).length;
            const shortLabel = tab === 'all' ? 'Todos' : tab.replace('Série ', 'Sér. ');
            const fullLabel = tab === 'all' ? `Todos (${count})` : `${tab} (${count})`;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => onDivisionFilterChange(tab)}
                className={`px-2 sm:px-3 min-h-[38px] sm:min-h-0 py-1.5 text-xs font-medium rounded-lg sm:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#111113] shadow-xs'
                    : 'text-[#52525B] hover:text-[#111113]'
                }`}
              >
                <span className="sm:hidden">{shortLabel}</span>
                <span className="hidden sm:inline">{fullLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0 w-full sm:w-auto">
          <label
            htmlFor="club-picker"
            className="text-xs text-[#6B6B72] whitespace-nowrap hidden sm:inline"
          >
            Trocar clube:
          </label>
          <div className="flex items-center gap-2 w-full sm:w-auto min-w-0">
            <select
              id="club-picker"
              value={selectedClub.id}
              onChange={(e) => {
                const found = clubs.find((c) => c.id === e.target.value);
                if (found) onSelectClub(found);
              }}
              aria-label="Selecionar clube brasileiro"
              className="flex-1 sm:flex-initial w-full sm:w-auto sm:min-w-[210px] min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#111113] bg-[#F8F8F6] border border-[#E4E4E0] rounded-xl sm:rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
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
                className="min-h-[44px] sm:min-h-0 px-2.5 sm:px-0 text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Hoje
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
