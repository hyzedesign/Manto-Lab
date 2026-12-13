import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Image as ImageIcon,
  Lock,
  Mic,
  RefreshCw,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  CollarStyle,
  CrestColorMode,
  CrestPosition,
  DetailStyle,
  FontStyle,
  JerseyConcept,
  KitEdition,
  NarrationVoice,
  NarrativeStylePreference,
  NumberFontStyle,
  PanelStyle,
  PatternStyle,
} from '../types/jersey';
import { NARRATIVE_STYLE_OPTIONS } from '../data/clubs';
import {
  PRO_JERSEY_TEMPLATES,
  getProTemplateMeta,
  isProTemplate,
} from '../engine/proTemplates';

interface ConceptControlsProps {
  concept: JerseyConcept;
  onUpdateConcept: (patch: Partial<JerseyConcept>) => void;
  onUpdatePalette: (key: keyof JerseyConcept['palette'], value: string) => void;
  onApplyKitEdition: (edition: KitEdition) => void;
  onUploadCustomCrest: (dataUrl: string) => void;
  onResetCustomCrest: () => void;
  hasCustomCrest: boolean;
  onUploadCustomPattern: (dataUrl: string, fileName: string) => void;
  onResetCustomPattern: () => void;
  hasCustomPattern: boolean;
  customPatternPreviewUrl: string | null;
  customPatternFileName: string | null;
  narrativeStyle: NarrativeStylePreference;
  onNarrativeStyleChange: (style: NarrativeStylePreference) => void;
  onRegenerateScript: () => void;
  isGeneratingScript: boolean;
  scriptError: string | null;
  narrationVoice: NarrationVoice;
  onNarrationVoiceChange: (voice: NarrationVoice) => void;
  onGenerateNarration: () => void;
  isGeneratingNarration: boolean;
  narrationReady: boolean;
  narrationError: string | null;
  conceptError: string | null;
  onRetryConcept?: () => void;
  isGeneratingConcept?: boolean;
  onSaveToArchive: () => void;
  savedJustNow: boolean;
  viewSection?: 'all' | 'design' | 'script';
}

const EDITION_OPTIONS: Array<{ value: KitEdition; label: string }> = [
  { value: 'tradicional', label: 'Tradicional' },
  { value: 'all-black', label: 'All-Black' },
  { value: 'all-white', label: 'All-White' },
  { value: 'retro', label: 'Retrô' },
  { value: 'futurista', label: 'Futurista' },
];

const COLLAR_OPTIONS: Array<{ value: CollarStyle; label: string }> = [
  { value: 'polo-striped', label: 'Polo Listrada Clássica' },
  { value: 'crew-rib-modern', label: 'Gola Redonda Canelada' },
  { value: 'polo-placket', label: 'Polo com Vista Retrô' },
  { value: 'mandarin-notch', label: 'Gola Padre Recorte V' },
  { value: 'crew-striped-piping', label: 'Gola Redonda Friso Duplo' },
];

const PANEL_OPTIONS: Array<{ value: PanelStyle; label: string }> = [
  { value: 'clean-none', label: 'Limpo (Sem Recorte e Laterais)' },
  { value: 'lateral-stripe', label: 'Faixa Lateral' },
  { value: 'tapered-pro-sides', label: 'Laterais Curvas Pro' },
  { value: 'piping-frame-pro', label: 'Moldura com Vivo Lateral' },
  { value: 'aura-hourglass', label: 'Ampulheta Futurista' },
  { value: 'raglan-classic', label: 'Raglan Clássica' },
  { value: 'raglan-arch', label: 'Arco Raglan Retrô' },
];

const PATTERN_OPTIONS: Array<{ value: PatternStyle; label: string }> = [
  { value: 'solid-clean', label: 'Lisa Profissional' },
  { value: 'santa-cruz-coral-hoops', label: 'Faixas Tricolores Coral (Santa Cruz)' },
  { value: 'sao-paulo-tricolor-band', label: 'Faixa Tricolor (São Paulo)' },
  { value: 'boca-chest-band', label: 'Faixa Central Larga (Boca Jr)' },
  { value: 'ajax-center-pillar', label: 'Faixa Vertical Central (Ajax)' },
  { value: 'psg-hechter-stripe', label: 'Faixa Hechter Central (PSG)' },
  { value: 'river-sash-bold', label: 'Faixa Diagonal Clássica (River / Vasco)' },
  { value: 'sampdoria-quad-band', label: 'Faixa Quádrupla no Peito (Sampdoria)' },
  { value: 'celtic-thick-hoops', label: 'Faixas Horizontais Largas (Celtic / Fla)' },
  { value: 'checkered-croatia', label: 'Xadrez Clássico (Croácia)' },
  { value: 'chevron-v-chest', label: 'V no Peito (Vélez / Bordeaux)' },
  { value: 'quarters-harlequin', label: 'Esquartelada (4 Quadrantes)' },
  { value: 'argyle-retro-90s', label: 'Losangos Retrô 90s (Argyle)' },
  { value: 'sunburst-rays', label: 'Raios Radiais (Sol / Escudo)' },
  { value: 'chest-horizontal-band', label: 'Uma Faixa (Horizontal no Escudo)' },
  { value: 'vertical-pinstripes', label: 'Risca de Giz Fina' },
  { value: 'bold-vertical-stripes', label: 'Listras Verticais Clássicas' },
  { value: 'double-pinstripe-pro', label: 'Listras Duplas com Filete' },
  { value: 'horizontal-hoops', label: 'Faixas Horizontais' },
  { value: 'diagonal-sash', label: 'Faixa Transversal (Esq → Dir)' },
  { value: 'diagonal-sash-reverse', label: 'Faixa Transversal Invertida (Dir → Esq)' },
  { value: 'gradient-fade', label: 'Degradê Vertical Pro' },
  { value: 'halftone-band', label: 'Degradê Reticulado (Halftone)' },
  { value: 'half-and-half', label: 'Bipartida (Meio a Meio)' },
  { value: 'jacquard-weave', label: 'Trama Jacquard Losangos' },
  { value: 'honeycomb-hoops', label: 'Colmeia Hexagonal Tonal' },
  { value: 'azulejo-mosaic', label: 'Mosaico Geométrico Tonal' },
  { value: 'zigzag-pinstripes', label: 'Listras Zigue-Zague Serrilhadas' },
  { value: 'broken-brush-stripes', label: 'Listras Pinceladas Quebradas' },
  { value: 'halftone-fade-stripes', label: 'Listras Geométricas Halftone' },
  { value: 'brush-fur-stripes', label: 'Listras Pincelada Feroz' },
];

function hexToRgbTriplet(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 0, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbTripletToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g)
    .toString(16)
    .padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`.toUpperCase();
}

function parseColorInput(raw: string): string | null {
  const trimmed = raw.trim();
  const hexMatch = trimmed.match(/^#?([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/);
  if (hexMatch) {
    const h = hexMatch[1];
    const full =
      h.length === 3
        ? h
            .split('')
            .map((c) => c + c)
            .join('')
        : h;
    return `#${full.toUpperCase()}`;
  }
  const rgbMatch = trimmed.match(
    /^(?:rgb\s*\(\s*)?(\d{1,3})\s*[,;\s]\s*(\d{1,3})\s*[,;\s]\s*(\d{1,3})\s*\)?$/i
  );
  if (rgbMatch) {
    return rgbTripletToHex(
      Number(rgbMatch[1]),
      Number(rgbMatch[2]),
      Number(rgbMatch[3])
    );
  }
  return null;
}

const DETAIL_OPTIONS: Array<{ value: DetailStyle; label: string }> = [
  { value: 'none', label: 'Limpo (Sem Adorno Extra)' },
  { value: 'shoulder-tri-stripes', label: 'Três Listras nos Ombros' },
  { value: 'side-chevrons', label: 'Chevrons Laterais 90s' },
  { value: 'ornamental-side-tape', label: 'Fita Geométrica Lateral' },
  { value: 'cuff-jacquard-band', label: 'Punhos Trabalhados Premium' },
  { value: 'hem-gussets', label: 'Recorte Triangular na Barra' },
];

const FONT_OPTIONS: Array<{ value: FontStyle; label: string }> = [
  { value: 'greek-freak', label: 'Greek-Freak (Esportiva Street)' },
  { value: 'lt-glockenspiel', label: 'LT Glockenspiel Black (Gótica Bold)' },
  { value: 'mexican-fiesta', label: 'Mexican Fiesta Bold (Retrô Display)' },
  { value: 'kelvinized', label: 'Kelvinized (Futurista Wide)' },
  { value: 'retro-arch-serif', label: 'Arco Retrô Itálico (V1 Street)' },
  { value: 'street-blackletter', label: 'Gótica Streetwear (Blokecore)' },
  { value: 'vintage-slab-arch', label: 'Arco Vintage Clube (Serifada)' },
  { value: 'street-script', label: 'Script Retrô Street (90s)' },
  { value: 'y2k-street-wide', label: 'Streetwear Y2K Wide' },
  { value: 'classic-serif', label: 'Editorial Serifada (Clássica)' },
  { value: 'pro-grotesque', label: 'Pro Moderna (Esportiva)' },
];

const NUMBER_FONT_OPTIONS: Array<{ value: NumberFontStyle; label: string }> = [
  { value: 'auto', label: 'Mesma dos Nomes (Automático)' },
  { value: 'athletic-condensed', label: 'Atlética Condensada Pro' },
  ...FONT_OPTIONS,
];

const VOICE_OPTIONS: Array<{ value: NarrationVoice; label: string }> = [
  { value: 'Charon', label: 'Charon — Grave & Profissional' },
  { value: 'Fenrir', label: 'Fenrir — Intensa & Esportiva' },
  { value: 'Puck', label: 'Puck — Jovem & Dinâmica' },
  { value: 'Kore', label: 'Kore — Feminina Firme & Clara' },
  { value: 'Zephyr', label: 'Zephyr — Feminina Leve & Fluida' },
];

const CREST_COLOR_OPTIONS: Array<{ value: CrestColorMode; label: string }> = [
  { value: 'official', label: 'Cores Oficiais' },
  { value: 'all-black', label: 'All-Black (Preto Tonal)' },
  { value: 'all-white', label: 'All-White (Branco Tonal)' },
  { value: 'gold', label: 'Dourado Especial' },
  { value: 'monochrome', label: 'Monocromático (Cor Destaque)' },
];

export const ConceptControls: React.FC<ConceptControlsProps> = ({
  concept,
  onUpdateConcept,
  onUpdatePalette,
  onApplyKitEdition,
  onUploadCustomCrest,
  onResetCustomCrest,
  hasCustomCrest,
  onUploadCustomPattern,
  onResetCustomPattern,
  hasCustomPattern,
  customPatternPreviewUrl,
  customPatternFileName,
  narrativeStyle,
  onNarrativeStyleChange,
  onRegenerateScript,
  isGeneratingScript,
  scriptError,
  narrationVoice,
  onNarrationVoiceChange,
  onGenerateNarration,
  isGeneratingNarration,
  narrationReady,
  narrationError,
  conceptError,
  onRetryConcept,
  isGeneratingConcept = false,
  onSaveToArchive,
  savedJustNow,
  viewSection = 'all',
}) => {
  const [copiedSocial, setCopiedSocial] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const patternFileInputRef = useRef<HTMLInputElement | null>(null);
  const showDesign = viewSection === 'all' || viewSection === 'design';
  const showScript = viewSection === 'all' || viewSection === 'script';
  const activeProTemplate = getProTemplateMeta(concept.templateId);
  const usingProTemplate = isProTemplate(concept.templateId);
  const patternSelectOptions =
    hasCustomPattern || concept.patternStyle === 'custom-upload'
      ? [
          ...PATTERN_OPTIONS,
          { value: 'custom-upload' as PatternStyle, label: 'Padronagem Externa (Enviada)' },
        ]
      : PATTERN_OPTIONS;

  const scriptWords = concept.narrationScript
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const estNarrationSec = Math.max(1, Math.round(scriptWords / 2.1));
  const isIdealSync = scriptWords >= 38 && scriptWords <= 52;
  const activeNarrativeLabel =
    NARRATIVE_STYLE_OPTIONS.find((opt) => opt.value === concept.narrativeStyle)?.label ?? null;

  const handleCopyCaption = async () => {
    const fullText = `${concept.socialCaption}\n\n${concept.hashtags.join(' ')}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedSocial(true);
      setTimeout(() => setCopiedSocial(false), 2200);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadCustomCrest(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePatternFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadCustomPattern(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* Concept Overview & 3-Era Fusion */}
      {showDesign && (
      <section className="bg-[#14161B] border border-[#262A33] rounded-2xl p-4 sm:p-6 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start justify-between gap-3.5 sm:gap-4">
          <div className="max-w-xl min-w-0">
            <p className="text-xs text-[#8E95A3]">
              {concept.editionSubtitle} ·{' '}
              {concept.source === 'ai' ? 'Conceito gerado por IA' : 'Base editorial do ateliê'}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#F4F5F7] mt-1 text-balance">
              {concept.conceptTitle}
            </h2>
            <p className="text-sm text-[#A1A7B4] leading-relaxed mt-2">
              {concept.creativePitch}
            </p>
          </div>

          <button
            type="button"
            onClick={onSaveToArchive}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            {savedJustNow ? (
              <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            {savedJustNow ? 'Salvo no acervo' : 'Salvar no acervo'}
          </button>
        </div>

        {conceptError && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-[#FDE68A] bg-[#451A03]/45 border border-[#92400E]/60 rounded-lg px-3.5 py-2.5">
            <span className="leading-relaxed">{conceptError}</span>
            {onRetryConcept && (
              <button
                type="button"
                onClick={onRetryConcept}
                disabled={isGeneratingConcept}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] rounded-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isGeneratingConcept ? 'animate-spin' : ''}`} />
                {isGeneratingConcept ? 'Tentando...' : 'Tentar IA novamente'}
              </button>
            )}
          </div>
        )}

        {/* 3-Era Fusion Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y divide-[#1F232B] md:divide-y-0 md:gap-5 pt-3 sm:pt-4 border-t border-[#1F232B]">
          <div className="pb-3 md:pb-0">
            <h3 className="text-xs font-semibold text-[#F4F5F7]">01. Clássico</h3>
            <p className="text-xs text-[#A1A7B4] leading-relaxed mt-1.5">
              {concept.fusion.classico}
            </p>
          </div>
          <div className="py-3 md:py-0 md:border-l md:border-[#1F232B] md:pl-5">
            <h3 className="text-xs font-semibold text-[#F4F5F7]">02. Atual</h3>
            <p className="text-xs text-[#A1A7B4] leading-relaxed mt-1.5">
              {concept.fusion.atual}
            </p>
          </div>
          <div className="pt-3 md:pt-0 md:border-l md:border-[#1F232B] md:pl-5">
            <h3 className="text-xs font-semibold text-[#F4F5F7]">03. Futurista</h3>
            <p className="text-xs text-[#A1A7B4] leading-relaxed mt-1.5">
              {concept.fusion.futurista}
            </p>
          </div>
        </div>

        {/* Kit Edition Presets (Tradicional, All-Black, All-White, Retrô, Futurista) */}
        <div className="pt-5 border-t border-[#1F232B] flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
            <h3 className="font-display text-base font-semibold text-[#F4F5F7]">
              Edição, Molde 2D & Escudo Oficial
            </h3>
            <div className="flex items-center gap-1 p-1 bg-[#101217] border border-[#222630] rounded-xl sm:rounded-lg overflow-x-auto no-scrollbar max-w-full">
              {EDITION_OPTIONS.map((ed) => {
                const active = concept.kitEdition === ed.value;
                return (
                  <button
                    key={ed.value}
                    type="button"
                    onClick={() => onApplyKitEdition(ed.value)}
                    className={`px-3 sm:px-2.5 min-h-[38px] sm:min-h-0 py-1.5 sm:py-1 text-xs font-medium rounded-lg sm:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#232732] text-[#F4F5F7]'
                        : 'text-[#8E95A3] hover:text-[#F4F5F7]'
                    }`}
                  >
                    {ed.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Authentic Pro Brand Templates (Adidas · Nike · Puma) */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-[#F4F5F7]">
                  Templates Oficiais (Adidas · Nike · Puma)
                </span>
                <span className="text-[11px] text-[#8E95A3]">
                  Recortes, proporções e golas fiéis aos moldes originais sem distorção
                </span>
              </div>
              {usingProTemplate && (
                <button
                  type="button"
                  onClick={() => onUpdateConcept({ templateId: 'custom' })}
                  className="text-[11px] font-medium text-[#60A5FA] hover:underline cursor-pointer"
                >
                  Desbloquear cortes (Livre)
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              <button
                type="button"
                onClick={() => onUpdateConcept({ templateId: 'custom' })}
                className={`group flex flex-col justify-between text-left rounded-xl border p-2.5 transition-all cursor-pointer ${
                  !usingProTemplate
                    ? 'border-[#F4F5F7] bg-[#1C1F26] ring-1 ring-[#F4F5F7]/70'
                    : 'border-[#262A33] bg-[#101217] hover:border-[#3D4454]'
                }`}
              >
                <div className="w-full aspect-[4/3] rounded-lg bg-[#1A1D24] border border-[#262A33] flex flex-col items-center justify-center gap-1.5 text-[#A1A7B4]">
                  <Sliders className="w-5 h-5" />
                  <span className="text-[10px] font-medium">Cortes Livres</span>
                </div>
                <div className="mt-2">
                  <div className="text-xs font-semibold text-[#F4F5F7] leading-tight">
                    Molde Livre
                  </div>
                  <div className="text-[10px] text-[#8E95A3] leading-tight mt-0.5">
                    Personalizar gola e laterais
                  </div>
                </div>
              </button>

              {PRO_JERSEY_TEMPLATES.map((tpl) => {
                const active = concept.templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      onUpdateConcept({
                        templateId: tpl.id,
                        crestPosition: tpl.defaultCrestPosition,
                      })
                    }
                    className={`group flex flex-col justify-between text-left rounded-xl border p-2 transition-all cursor-pointer ${
                      active
                        ? 'border-[#F4F5F7] bg-[#1C1F26] ring-1 ring-[#F4F5F7]/70'
                        : 'border-[#262A33] bg-[#101217] hover:border-[#3D4454]'
                    }`}
                  >
                    <div className="w-full aspect-[4/3] rounded-lg bg-[#EAECEF] border border-[#2C313C] overflow-hidden flex items-center justify-center p-1">
                      <img
                        src={tpl.imagePath}
                        alt={tpl.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform"
                      />
                    </div>
                    <div className="mt-2 px-0.5">
                      <div className="text-xs font-semibold text-[#F4F5F7] leading-tight truncate">
                        {tpl.name}
                      </div>
                      <div className="text-[10px] text-[#8E95A3] leading-tight mt-0.5 line-clamp-1">
                        {tpl.brand} · Molde travado
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Structural Molde Controls (locked faithfully when an official pro template is active) */}
          {usingProTemplate && activeProTemplate ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
              <div className="sm:col-span-2 flex items-start gap-2.5 rounded-xl bg-[#101217] border border-[#262A33] px-3.5 py-2.5">
                <Lock className="w-4 h-4 text-[#F4F5F7] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F4F5F7]">
                    Recortes e gola travados — {activeProTemplate.name}
                  </p>
                  <p className="text-[11px] text-[#A1A7B4] leading-snug mt-0.5">
                    {activeProTemplate.collarNote}. Altere cores, padronagem, escudo, patrocinador e numeração livremente abaixo.
                  </p>
                </div>
              </div>

              <label className="flex flex-col gap-1.5 sm:gap-1 justify-center">
                <span className="text-xs text-[#A1A7B4]">Padronagem (Opcional)</span>
                <select
                  value={concept.patternStyle}
                  onChange={(e) =>
                    onUpdateConcept({ patternStyle: e.target.value as PatternStyle })
                  }
                  className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
                >
                  {patternSelectOptions.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#14161B] text-[#F4F5F7]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="flex flex-col gap-1.5 sm:gap-1">
                <span className="text-xs text-[#A1A7B4]">Gola Estruturada</span>
                <select
                  value={concept.collarStyle}
                  onChange={(e) =>
                    onUpdateConcept({ collarStyle: e.target.value as CollarStyle })
                  }
                  className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
                >
                  {COLLAR_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#14161B] text-[#F4F5F7]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5 sm:gap-1">
                <span className="text-xs text-[#A1A7B4]">Recorte & Laterais</span>
                <select
                  value={concept.panelStyle}
                  onChange={(e) =>
                    onUpdateConcept({ panelStyle: e.target.value as PanelStyle })
                  }
                  className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
                >
                  {PANEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#14161B] text-[#F4F5F7]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5 sm:gap-1">
                <span className="text-xs text-[#A1A7B4]">Padronagem</span>
                <select
                  value={concept.patternStyle}
                  onChange={(e) =>
                    onUpdateConcept({ patternStyle: e.target.value as PatternStyle })
                  }
                  className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
                >
                  {patternSelectOptions.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#14161B] text-[#F4F5F7]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5 sm:gap-1">
                <span className="text-xs text-[#A1A7B4]">Detalhe Esportivo</span>
                <select
                  value={concept.detailStyle}
                  onChange={(e) =>
                    onUpdateConcept({ detailStyle: e.target.value as DetailStyle })
                  }
                  className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
                >
                  {DETAIL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#14161B] text-[#F4F5F7]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {/* External Custom Pattern Upload (works on Pro Templates & Molde Livre) */}
          <div className="rounded-xl bg-[#101217] border border-[#262A33] p-3.5 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-[#1A1D24] border border-[#2C313C] overflow-hidden flex items-center justify-center shrink-0">
                  {customPatternPreviewUrl ? (
                    <img
                      src={customPatternPreviewUrl}
                      alt="Prévia da padronagem externa"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-4 h-4 text-[#8E95A3]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F4F5F7]">
                    Padronagem Externa (Subir Arte)
                  </p>
                  <p className="text-[11px] text-[#8E95A3] truncate">
                    {hasCustomPattern && customPatternFileName
                      ? customPatternFileName
                      : 'Envie PNG, JPG, WEBP ou SVG para estampar uma padronagem própria na camisa'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  ref={patternFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handlePatternFileChange}
                  className="hidden"
                />
                {hasCustomPattern && concept.patternStyle !== 'custom-upload' && (
                  <button
                    type="button"
                    onClick={() => onUpdateConcept({ patternStyle: 'custom-upload' })}
                    className="min-h-[38px] sm:min-h-0 inline-flex items-center justify-center px-3 py-1.5 text-xs font-medium text-[#60A5FA] bg-[#2563EB]/15 hover:bg-[#2563EB]/25 border border-[#3B82F6]/30 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Aplicar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => patternFileInputRef.current?.click()}
                  className="min-h-[38px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {hasCustomPattern ? 'Trocar Padronagem' : 'Subir Padronagem'}
                </button>
                {hasCustomPattern && (
                  <button
                    type="button"
                    onClick={onResetCustomPattern}
                    className="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-2 text-[#A1A7B4] hover:text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-lg cursor-pointer"
                    title="Remover padronagem externa"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {hasCustomPattern && concept.patternStyle === 'custom-upload' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2.5 border-t border-[#1F232B]">
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-[#A1A7B4]">Encaixe</span>
                  <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#14161B] border border-[#222630] rounded-lg">
                    {(
                      [
                        ['cover', 'Preencher'],
                        ['tile', 'Repetir'],
                      ] as const
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onUpdateConcept({ customPatternMode: mode })}
                        className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                          (concept.customPatternMode ?? 'cover') === mode
                            ? 'bg-[#232732] text-[#F4F5F7]'
                            : 'text-[#8E95A3] hover:text-[#F4F5F7]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-[#A1A7B4]">Mesclagem</span>
                  <select
                    value={concept.customPatternBlend ?? 'normal'}
                    onChange={(e) =>
                      onUpdateConcept({
                        customPatternBlend: e.target.value as 'normal' | 'multiply' | 'overlay',
                      })
                    }
                    className="text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
                  >
                    <option value="normal" className="bg-[#14161B] text-[#F4F5F7]">
                      Normal (Cores originais)
                    </option>
                    <option value="multiply" className="bg-[#14161B] text-[#F4F5F7]">
                      Multiplicar (Fundir na cor base)
                    </option>
                    <option value="overlay" className="bg-[#14161B] text-[#F4F5F7]">
                      Sobrepor (Textura tonal)
                    </option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#A1A7B4]">Escala</span>
                    <span className="font-mono text-[#D1D5DB] tabular-nums">
                      {Math.round((concept.customPatternScale ?? 1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.3}
                    max={2.2}
                    step={0.05}
                    value={concept.customPatternScale ?? 1}
                    onChange={(e) =>
                      onUpdateConcept({ customPatternScale: Number(e.target.value) })
                    }
                    className="w-full accent-[#60A5FA] cursor-pointer mt-1"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#A1A7B4]">Opacidade</span>
                    <span className="font-mono text-[#D1D5DB] tabular-nums">
                      {Math.round((concept.customPatternOpacity ?? 0.95) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={concept.customPatternOpacity ?? 0.95}
                    onChange={(e) =>
                      onUpdateConcept({ customPatternOpacity: Number(e.target.value) })
                    }
                    className="w-full accent-[#60A5FA] cursor-pointer mt-1"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Official Crest Position, Color Mode & Custom Crest Upload */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5 sm:gap-1">
              <span className="text-xs text-[#A1A7B4]">Posição do Escudo</span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#101217] border border-[#222630] rounded-xl sm:rounded-lg">
                {(
                  [
                    ['left', 'Peito Esquerdo'],
                    ['center', 'Centralizado'],
                  ] as Array<[CrestPosition, string]>
                ).map(([pos, label]) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => onUpdateConcept({ crestPosition: pos })}
                    className={`px-2 min-h-[38px] sm:min-h-0 py-1.5 text-xs font-medium rounded-lg sm:rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      concept.crestPosition === pos
                        ? 'bg-[#232732] text-[#F4F5F7]'
                        : 'text-[#8E95A3] hover:text-[#F4F5F7]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1.5 sm:gap-1">
              <span className="text-xs text-[#A1A7B4]">Cor do Escudo</span>
              <select
                value={concept.crestColorMode}
                onChange={(e) =>
                  onUpdateConcept({ crestColorMode: e.target.value as CrestColorMode })
                }
                className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
              >
                {CREST_COLOR_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#14161B] text-[#F4F5F7]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-1.5 sm:gap-1">
              <span className="text-xs text-[#A1A7B4]">Escudo Personalizado (Opcional)</span>
              <div className="flex items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/svg+xml,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] rounded-xl sm:rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {hasCustomCrest ? 'Trocar PNG' : 'Enviar PNG'}
                </button>
                {hasCustomCrest && (
                  <button
                    type="button"
                    onClick={onResetCustomCrest}
                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-2 text-[#A1A7B4] hover:text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg cursor-pointer"
                    title="Voltar ao escudo oficial"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Front Sponsor Text, Back Name (Player/Club) & Back Number */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1.5 sm:gap-1">
              <span className="text-xs text-[#A1A7B4]">Nome na Frente (Patrocinador)</span>
              <input
                type="text"
                maxLength={24}
                value={concept.chestWordmark}
                onChange={(e) => onUpdateConcept({ chestWordmark: e.target.value })}
                className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
              />
            </label>

            <label className="flex flex-col gap-1.5 sm:gap-1">
              <span className="text-xs text-[#A1A7B4]">Nome nas Costas (Jogador/Clube)</span>
              <input
                type="text"
                maxLength={24}
                value={concept.backName}
                onChange={(e) => onUpdateConcept({ backName: e.target.value })}
                className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
              />
            </label>

            <label className="flex flex-col gap-1.5 sm:gap-1">
              <span className="text-xs text-[#A1A7B4]">Número nas Costas</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={concept.backNumber}
                onChange={(e) =>
                  onUpdateConcept({ backNumber: e.target.value.replace(/[^0-9]/g, '') })
                }
                className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-mono font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 py-2 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
              />
            </label>
          </div>

          {/* Shared Front/Back Name Font + Separate Back Number Font */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 sm:gap-1">
              <span className="text-xs text-[#A1A7B4]">Fonte dos Nomes (Frente & Costas)</span>
              <select
                value={concept.fontStyle ?? 'retro-arch-serif'}
                onChange={(e) =>
                  onUpdateConcept({ fontStyle: e.target.value as FontStyle })
                }
                className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
              >
                {FONT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#14161B] text-[#F4F5F7]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 sm:gap-1">
              <span className="text-xs text-[#A1A7B4]">Fonte do Número (Costas)</span>
              <select
                value={concept.numberFontStyle ?? 'auto'}
                onChange={(e) =>
                  onUpdateConcept({ numberFontStyle: e.target.value as NumberFontStyle })
                }
                className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
              >
                {NUMBER_FONT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#14161B] text-[#F4F5F7]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Interactive Color Swatches with Direct RGB + HEX Editing */}
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#A1A7B4]">
                Paleta de Cores (Seletor, HEX ou RGB)
              </span>
              <span className="text-[11px] text-[#788090]">
                Altere via seletor ou digite #HEX / R,G,B
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {(
                [
                  ['primary', 'Base'],
                  ['secondary', 'Recorte'],
                  ['accent', 'Destaque'],
                  ['trim', 'Vivo/Friso'],
                  ['collar', 'Gola'],
                ] as Array<[keyof JerseyConcept['palette'], string]>
              ).map(([key, label]) => {
                const hexVal = concept.palette[key];
                const [r, g, b] = hexToRgbTriplet(hexVal);
                return (
                  <div
                    key={key}
                    className="flex flex-col gap-2 p-2.5 bg-[#1C1F26] border border-[#2C313C] rounded-xl"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        aria-label={`Cor ${label}`}
                        value={hexVal}
                        onChange={(e) => onUpdatePalette(key, e.target.value.toUpperCase())}
                        className="w-8 h-8 rounded-lg border border-white/20 cursor-pointer bg-transparent p-0 shrink-0"
                      />
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="text-xs font-semibold text-[#F4F5F7] leading-tight">
                          {label}
                        </span>
                        <input
                          key={`${key}-${hexVal}`}
                          type="text"
                          defaultValue={hexVal.toUpperCase()}
                          aria-label={`HEX ou RGB de ${label}`}
                          title="Digite #HEX ou R, G, B e pressione Enter"
                          onBlur={(e) => {
                            const parsed = parseColorInput(e.target.value);
                            if (parsed) {
                              onUpdatePalette(key, parsed);
                            } else {
                              e.target.value = hexVal.toUpperCase();
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const parsed = parseColorInput(e.currentTarget.value);
                              if (parsed) {
                                onUpdatePalette(key, parsed);
                                e.currentTarget.blur();
                              }
                            }
                          }}
                          className="w-full mt-0.5 px-1.5 py-0.5 text-[11px] font-mono text-[#D1D5DB] bg-[#14161B] border border-[#2C313C] rounded focus:outline-none focus:border-[#3B82F6] uppercase"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          ['R', r, (v: number) => rgbTripletToHex(v, g, b)],
                          ['G', g, (v: number) => rgbTripletToHex(r, v, b)],
                          ['B', b, (v: number) => rgbTripletToHex(r, g, v)],
                        ] as Array<[string, number, (v: number) => string]>
                      ).map(([ch, val, toHex]) => (
                        <label
                          key={ch}
                          className="flex items-center gap-1 px-1.5 py-1 bg-[#14161B] border border-[#262A33] rounded-md"
                        >
                          <span className="text-[10px] font-mono font-semibold text-[#788090]">
                            {ch}
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={255}
                            value={val}
                            onChange={(e) => {
                              const next = Number.parseInt(e.target.value, 10);
                              if (!Number.isNaN(next)) {
                                onUpdatePalette(key, toHex(next));
                              }
                            }}
                            className="w-full min-w-0 bg-transparent text-[11px] font-mono text-[#F4F5F7] tabular-nums focus:outline-none"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Narration Script & Social Post Copy */}
      {showScript && (
      <section
        id="roteiro"
        className="bg-[#14161B] border border-[#262A33] rounded-2xl p-4 sm:p-6 flex flex-col gap-5"
      >
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F4F5F7]">
              Narrativa & Voz em Sincronia
            </h2>
            <p className="text-xs text-[#8E95A3] mt-0.5">
              Roteiro único para cada camisa, sincronizado com os 5 atos do vídeo (abertura, molde, cores, escudo e reveal)
            </p>
          </div>
        </div>

        {/* Row 1: Narrative Style Selector + New AI Narrative */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#A1A7B4]">Estilo da Narrativa</span>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={narrativeStyle}
                onChange={(e) =>
                  onNarrativeStyleChange(e.target.value as NarrativeStylePreference)
                }
                aria-label="Selecionar estilo da narrativa"
                className="flex-1 min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
              >
                <option value="auto" className="bg-[#14161B] text-[#F4F5F7]">Automático (Sempre diferente)</option>
                {NARRATIVE_STYLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#14161B] text-[#F4F5F7]">
                    {opt.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={onRegenerateScript}
                disabled={isGeneratingScript || isGeneratingNarration}
                className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className={`w-3.5 h-3.5 text-[#60A5FA] ${isGeneratingScript ? 'animate-spin' : ''}`} />
                {isGeneratingScript ? 'Criando roteiro...' : 'Nova Narrativa IA'}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#A1A7B4]">Voz de Estúdio</span>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={narrationVoice}
                onChange={(e) => onNarrationVoiceChange(e.target.value as NarrationVoice)}
                aria-label="Selecionar voz da narração"
                className="flex-1 min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
              >
                {VOICE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#14161B] text-[#F4F5F7]">
                    {opt.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={onGenerateNarration}
                disabled={isGeneratingNarration || isGeneratingScript}
                className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B0C0F] bg-[#F4F5F7] hover:bg-white active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Mic className={`w-3.5 h-3.5 ${isGeneratingNarration ? 'animate-pulse' : ''}`} />
                {isGeneratingNarration
                  ? 'Sintetizando voz...'
                  : narrationReady
                    ? 'Regerar Voz'
                    : 'Gerar Voz'}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <textarea
            rows={4}
            value={concept.narrationScript}
            onChange={(e) => onUpdateConcept({ narrationScript: e.target.value })}
            aria-label="Roteiro da narração do vídeo"
            className="w-full text-[15px] sm:text-sm text-[#F4F5F7] leading-relaxed bg-[#1C1F26] border border-[#2C313C] rounded-xl p-3.5 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8E95A3]">
            <span>
              {activeNarrativeLabel ? `Abordagem atual: ${activeNarrativeLabel}` : 'Roteiro personalizado'}
            </span>
            <span className={isIdealSync ? 'text-[#A1A7B4] tabular-nums' : 'text-[#FCD34D] font-medium tabular-nums'}>
              {scriptWords} palavras · ~{estNarrationSec}s{' '}
              {isIdealSync
                ? '(ideal p/ vídeo de 20–25s)'
                : scriptWords < 38
                  ? '(curto — ideal 40 a 48 palavras)'
                  : '(longo — tente manter até 48 palavras p/ 20–25s)'}
            </span>
          </div>
        </div>

        {scriptError && <p className="text-xs text-[#FCA5A5]">{scriptError}</p>}
        {narrationError && <p className="text-xs text-[#FCA5A5]">{narrationError}</p>}

        {/* Social Media Caption Ready to Post */}
        <div className="pt-4 border-t border-[#1F232B] flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F4F5F7]">
              Legenda pronta para Instagram, TikTok, Shorts e Facebook
            </span>
            <button
              type="button"
              onClick={handleCopyCaption}
              className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 px-2.5 sm:px-0 text-xs font-medium text-[#60A5FA] bg-[#2563EB]/15 sm:bg-transparent rounded-lg sm:rounded-none hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedSocial ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedSocial ? 'Copiado' : 'Copiar legenda'}
            </button>
          </div>
          <p className="text-xs text-[#A1A7B4] leading-relaxed">
            {concept.socialCaption}{' '}
            <span className="text-[#60A5FA] font-medium">{concept.hashtags.join(' ')}</span>
          </p>
        </div>
      </section>
      )}
    </div>
  );
};
