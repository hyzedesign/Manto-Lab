export type Division = 'Série A' | 'Série B' | 'Série C' | 'Europa' | 'América Latina';

export type CollarStyle =
  | 'polo-striped'
  | 'crew-rib-modern'
  | 'polo-placket'
  | 'mandarin-notch'
  | 'crew-striped-piping';

export type PanelStyle =
  | 'clean-none'
  | 'lateral-stripe'
  | 'tapered-pro-sides'
  | 'piping-frame-pro'
  | 'aura-hourglass'
  | 'raglan-classic'
  | 'raglan-arch';

export type PatternStyle =
  | 'solid-clean'
  | 'santa-cruz-coral-hoops'
  | 'sao-paulo-tricolor-band'
  | 'boca-chest-band'
  | 'ajax-center-pillar'
  | 'psg-hechter-stripe'
  | 'river-sash-bold'
  | 'sampdoria-quad-band'
  | 'celtic-thick-hoops'
  | 'checkered-croatia'
  | 'chevron-v-chest'
  | 'quarters-harlequin'
  | 'argyle-retro-90s'
  | 'sunburst-rays'
  | 'chest-horizontal-band'
  | 'vertical-pinstripes'
  | 'bold-vertical-stripes'
  | 'double-pinstripe-pro'
  | 'horizontal-hoops'
  | 'diagonal-sash'
  | 'diagonal-sash-reverse'
  | 'gradient-fade'
  | 'halftone-band'
  | 'half-and-half'
  | 'jacquard-weave'
  | 'honeycomb-hoops'
  | 'azulejo-mosaic'
  | 'zigzag-pinstripes'
  | 'broken-brush-stripes'
  | 'halftone-fade-stripes'
  | 'brush-fur-stripes'
  | 'custom-upload';

export type DetailStyle =
  | 'none'
  | 'shoulder-tri-stripes'
  | 'side-chevrons'
  | 'ornamental-side-tape'
  | 'cuff-jacquard-band'
  | 'hem-gussets';

export type FontStyle =
  | 'greek-freak'
  | 'lt-glockenspiel'
  | 'mexican-fiesta'
  | 'kelvinized'
  | 'retro-arch-serif'
  | 'street-blackletter'
  | 'vintage-slab-arch'
  | 'street-script'
  | 'y2k-street-wide'
  | 'classic-serif'
  | 'pro-grotesque';

export type NumberFontStyle = 'auto' | 'athletic-condensed' | FontStyle;

export type NarrationVoice = 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr';

export type NarrativeStyleId =
  | 'historia-tradicao'
  | 'street-drop'
  | 'arquibancada'
  | 'bastidores-design'
  | 'desafio-nota'
  | 'classico-futuro'
  | 'orgulho-cidade'
  | 'edicao-colecionador';

export type NarrativeStylePreference = 'auto' | NarrativeStyleId;

export type CrestPosition = 'left' | 'center';

export type CrestColorMode = 'official' | 'monochrome' | 'all-black' | 'all-white' | 'gold';

export type KitEdition = 'tradicional' | 'all-black' | 'all-white' | 'retro' | 'futurista';

export type JerseyTemplateId =
  | 'custom'
  | 'nike-2002'
  | 'adidas-polo-retro'
  | 'adidas-2024'
  | 'nike-t90'
  | 'adidas-teamgeist-06'
  | 'adidas-originals-90s'
  | 'puma-2024'
  | 'adidas-spain-retro'
  | 'adidas-2026-v'
  | 'adidas-japan-98'
  | 'nike-retro-polo-00s'
  | 'nike-2024-pro'
  | 'adidas-raglan-block-crew'
  | 'adidas-raglan-center';

export interface ClubPalette {
  primary: string;
  secondary: string;
  accent: string;
  trim: string;
  collar: string;
  boardTint: string;
}

export type HeraldicShape =
  | 'spfc-triangle'
  | 'circle-emblem'
  | 'classic-shield'
  | 'swiss-shield'
  | 'diamond-crest';

export type HeraldicLayout =
  | 'vertical-stripes'
  | 'horizontal-hoops'
  | 'diagonal-sash'
  | 'tricolor-band'
  | 'lone-star'
  | 'cruzeiro-stars'
  | 'monogram-solid';

export interface ClubHeraldry {
  shape: HeraldicShape;
  layout: HeraldicLayout;
  monogram: string;
  bg: string;
  fg: string;
  stripe: string;
  stars?: number;
}

export interface BrazilianClub {
  id: string;
  name: string;
  shortName: string;
  chestWordmark: string;
  defaultBackName: string;
  division: Division;
  city: string;
  state: string;
  founded: number;
  nickname: string;
  mascot: string;
  iconicNumber: string;
  colors: ClubPalette;
  heraldry: ClubHeraldry;
  defaultPanel: PanelStyle;
  defaultPattern: PatternStyle;
  defaultDetail: DetailStyle;
  defaultCollar: CollarStyle;
  defaultCrestPosition: CrestPosition;
}

export interface FusionNotes {
  classico: string;
  atual: string;
  futurista: string;
}

export interface StageCaption {
  id: string;
  startSec: number;
  endSec: number;
  label: string;
  headline: string;
  detail: string;
}

export interface JerseyConcept {
  id: string;
  clubId: string;
  clubName: string;
  division: Division;
  kitEdition: KitEdition;
  templateId?: JerseyTemplateId;
  narrativeStyle?: NarrativeStyleId;
  conceptTitle: string;
  editionSubtitle: string;
  creativePitch: string;
  palette: ClubPalette;
  collarStyle: CollarStyle;
  panelStyle: PanelStyle;
  patternStyle: PatternStyle;
  customPatternMode?: 'cover' | 'tile';
  customPatternScale?: number;
  customPatternOpacity?: number;
  customPatternBlend?: 'normal' | 'multiply' | 'overlay';
  detailStyle: DetailStyle;
  fontStyle?: FontStyle;
  numberFontStyle?: NumberFontStyle;
  crestPosition: CrestPosition;
  crestColorMode: CrestColorMode;
  backNumber: string;
  chestWordmark: string;
  backName: string;
  fusion: FusionNotes;
  narrationScript: string;
  stageCaptions: StageCaption[];
  socialCaption: string;
  hashtags: string[];
  referenceId?: string;
  createdAt: string;
  source: 'ai' | 'atelier';
}

export interface ReferenceTemplate {
  id: string;
  title: string;
  subtitle: string;
  imagePath: string;
  collarStyle: CollarStyle;
  panelStyle: PanelStyle;
  patternStyle: PatternStyle;
  detailStyle: DetailStyle;
  fontStyle?: FontStyle;
  crestPosition: CrestPosition;
  sampleNumber: string;
}

export interface SavedConceptEntry {
  id: string;
  dateKey: string;
  concept: JerseyConcept;
  previewDataUrl?: string;
}
