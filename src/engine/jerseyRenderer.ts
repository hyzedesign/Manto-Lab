import { BrazilianClub, FontStyle, JerseyConcept, NumberFontStyle } from '../types/jersey';
import { BRAZILIAN_CLUBS } from '../data/clubs';
import { drawClubCrest, drawSupplierLogo } from './crestRenderer';
import { getCustomPatternImage } from './customPatternStore';
import { mapDisplayTimeToAnimTime, VIDEO_DURATION_SEC } from './studioAudio';
import {
  PRO_TEMPLATE_WAYPOINTS,
  drawProTemplateCollar,
  drawProTemplateFrontBackHemLip,
  drawProTemplatePanelsAndSeams,
  drawProTemplateStitching,
  getProTemplateMeta,
  isProTemplate,
  traceProTemplateSilhouette,
  traceProTemplateTorsoClip,
} from './proTemplates';

export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1920;

interface DrawJerseyOptions {
  view: 'front' | 'back';
  cx: number;
  cy: number;
  scale: number;
  outlineProgress: number; // 0..1
  collarProgress: number; // 0..1
  baseFillProgress: number; // 0..1
  panelFillProgress: number; // 0..1
  lateralDrawProgress: number; // 0..1
  patternProgress: number; // 0..1
  detailProgress: number; // 0..1
  crestProgress: number; // 0..1
  frontTypeProgress: number; // 0..1
  backNameProgress: number; // 0..1
  backNumberProgress: number; // 0..1
  showFrontCaret: boolean;
  showBackCaret: boolean;
  showNodes: boolean;
  showGuides: boolean;
}

interface CursorState {
  x: number;
  y: number;
  tool: 'pen' | 'select' | 'fill' | 'type';
  pressing: boolean;
  ripple: number; // 0..1
  draggedSwatchColor?: string;
  draggedPatternLabel?: string;
  draggedCrest?: boolean;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#000000').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return [r, g, b];
}

function hexLuminance(hex: string): number {
  const [r8, g8, b8] = hexToRgb(hex);
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r8) + 0.7152 * toLinear(g8) + 0.0722 * toLinear(b8);
}

function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = hexLuminance(hexA);
  const l2 = hexLuminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function shadeHex(hex: string, amount: number): string {
  const [r0, g0, b0] = hexToRgb(hex);
  const r = Math.max(0, Math.min(255, Math.round(r0 + amount)));
  const g = Math.max(0, Math.min(255, Math.round(g0 + amount)));
  const b = Math.max(0, Math.min(255, Math.round(b0 + amount)));
  return `rgb(${r}, ${g}, ${b})`;
}



function getEffectiveStripeColor(palette: JerseyConcept['palette']): string {
  // Always honor the user's RGB choice for secondary; only fall back to tonal shade if literally identical to primary
  return palette.secondary.toLowerCase() !== palette.primary.toLowerCase()
    ? palette.secondary
    : shadeHex(palette.primary, hexLuminance(palette.primary) > 0.45 ? -26 : 28);
}

function getEffectiveSashColor(palette: JerseyConcept['palette']): string {
  // Honor user RGB choice for secondary directly, falling back to trim/accent only if identical to primary
  if (palette.secondary.toLowerCase() !== palette.primary.toLowerCase()) return palette.secondary;
  if (palette.trim.toLowerCase() !== palette.primary.toLowerCase()) return palette.trim;
  return palette.accent;
}

/**
 * Guarantees that chest sponsor text and back name/number NEVER share the same color
 * as the jersey's base OR active stripe/sash/hoop pattern!
 */
function resolveTextColors(concept: JerseyConcept): {
  fill: string;
  outline: string;
  inlineAccent: string;
} {
  const { palette, patternStyle, kitEdition } = concept;

  // Keep tonal stealth text on All-Black/All-White ONLY while the palette remains strictly monochrome;
  // as soon as the user customizes any RGB color, obey their customized palette!
  const isDefaultAllBlack =
    kitEdition === 'all-black' &&
    hexLuminance(palette.primary) < 0.08 &&
    hexLuminance(palette.accent) < 0.25 &&
    hexLuminance(palette.trim) < 0.25;
  if (isDefaultAllBlack) {
    return {
      fill: '#787882',
      outline: '#0A0A0C',
      inlineAccent: '#18181B',
    };
  }
  const isDefaultAllWhite =
    kitEdition === 'all-white' &&
    hexLuminance(palette.primary) > 0.82 &&
    hexLuminance(palette.accent) > 0.55 &&
    hexLuminance(palette.trim) > 0.55;
  if (isDefaultAllWhite) {
    return {
      fill: '#8E8A80',
      outline: '#FFFFFF',
      inlineAccent: '#F7F6F2',
    };
  }

  const twoTonePatterns = new Set<JerseyConcept['patternStyle']>([
    'santa-cruz-coral-hoops',
    'sao-paulo-tricolor-band',
    'boca-chest-band',
    'ajax-center-pillar',
    'psg-hechter-stripe',
    'sampdoria-quad-band',
    'celtic-thick-hoops',
    'checkered-croatia',
    'chevron-v-chest',
    'quarters-harlequin',
    'argyle-retro-90s',
    'sunburst-rays',
    'chest-horizontal-band',
    'bold-vertical-stripes',
    'double-pinstripe-pro',
    'horizontal-hoops',
    'gradient-fade',
    'halftone-band',
    'half-and-half',
    'broken-brush-stripes',
    'halftone-fade-stripes',
    'brush-fur-stripes',
  ]);
  const sashPatterns = new Set<JerseyConcept['patternStyle']>([
    'diagonal-sash',
    'diagonal-sash-reverse',
    'river-sash-bold',
  ]);

  const bgColors: string[] = [palette.primary];
  if (twoTonePatterns.has(patternStyle) && colorDistance(palette.primary, palette.secondary) > 55) {
    bgColors.push(palette.secondary);
  } else if (sashPatterns.has(patternStyle)) {
    bgColors.push(getEffectiveSashColor(palette));
  }

  // Deduplicated candidate pool prioritizing club trim/accent, then pure white, gold, and charcoal
  const rawCandidates =
    bgColors.length > 1
      ? [palette.trim, palette.accent, '#FFFFFF', '#E6B926', '#141416']
      : [palette.accent, palette.trim, palette.secondary, '#FFFFFF', '#141416', '#E6B926'];

  const candidates = rawCandidates.filter((c) => c && c.startsWith('#'));

  let bestFill = '#FFFFFF';
  let bestScore = -1;

  for (const cand of candidates) {
    const minDist = Math.min(...bgColors.map((bg) => colorDistance(cand, bg)));
    const minContrast = Math.min(...bgColors.map((bg) => contrastRatio(cand, bg)));
    const avgContrast =
      bgColors.reduce((acc, bg) => acc + contrastRatio(cand, bg), 0) / bgColors.length;

    // Strictly disqualify any color that looks similar to ANY background stripe/sash color!
    if (minDist < 95) continue;

    const score = minContrast * 2.2 + avgContrast * 0.8 + (minDist > 160 ? 1.2 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestFill = cand;
    }
  }

  // Ultimate fallback if a wild custom palette has both pure white & black stripes: use crisp metallic gold!
  if (bestScore < 0) {
    const fallbackPool = ['#E6B926', '#FFFFFF', '#141416'];
    bestFill =
      fallbackPool.sort((a, b) => {
        const da = Math.min(...bgColors.map((bg) => colorDistance(a, bg)));
        const db = Math.min(...bgColors.map((bg) => colorDistance(b, bg)));
        return db - da;
      })[0] || '#E6B926';
  }

  const fillLum = hexLuminance(bestFill);
  const outline = fillLum > 0.32 ? '#111113' : '#FFFFFF';
  const inlineAccent = fillLum > 0.32 ? '#151518' : '#F4F4F0';

  return { fill: bestFill, outline, inlineAccent };
}

function getClubById(clubId: string): BrazilianClub {
  return BRAZILIAN_CLUBS.find((c) => c.id === clubId) ?? BRAZILIAN_CLUBS[0];
}

// Canonical silhouette waypoints for BOTH rendering and causal Pen Tool tracing!
const SILHOUETTE_WAYPOINTS: Array<[number, number]> = [
  [-62, -204],
  [62, -204],
  [140, -172],
  [254, -90],
  [208, 12],
  [146, -18],
  [144, 214],
  [-144, 214],
  [-146, -18],
  [-208, 12],
  [-254, -90],
  [-140, -172],
  [-62, -204],
];

function samplePolylinePoint(
  pts: Array<[number, number]>,
  progress: number
): { x: number; y: number } {
  const p = clamp01(progress);
  const segCount = pts.length - 1;
  const scaled = p * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  return {
    x: lerp(pts[idx][0], pts[idx + 1][0], localT),
    y: lerp(pts[idx][1], pts[idx + 1][1], localT),
  };
}

/**
 * Refined pro football flat-sketch silhouette matching the 8 pro jersey references.
 */
function traceJerseySilhouette(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(-62, -204);
  ctx.quadraticCurveTo(0, -184, 62, -204);
  ctx.lineTo(140, -172);
  ctx.lineTo(254, -90);
  ctx.lineTo(208, 12);
  ctx.lineTo(146, -18);
  ctx.lineTo(144, 214);
  ctx.lineTo(-144, 214);
  ctx.lineTo(-146, -18);
  ctx.lineTo(-208, 12);
  ctx.lineTo(-254, -90);
  ctx.lineTo(-140, -172);
  ctx.closePath();
}

function traceTorsoClip(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(-144, 214);
  ctx.lineTo(-146, -18);
  ctx.quadraticCurveTo(-132, -134, -70, -198);
  ctx.lineTo(70, -198);
  ctx.quadraticCurveTo(132, -134, 146, -18);
  ctx.lineTo(144, 214);
  ctx.closePath();
}

function drawSleeveCuffStripes(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  progress: number
) {
  if (progress <= 0.01) return;
  const { palette, collarStyle } = concept;
  const p = easeOutCubic(progress);

  ctx.save();
  traceJerseySilhouette(ctx);
  ctx.clip();
  ctx.globalAlpha = p;

  const cuffColor = palette.collar;
  const trimColor =
    palette.trim.toLowerCase() !== cuffColor.toLowerCase() ? palette.trim : palette.accent;

  for (const dir of [-1, 1] as const) {
    // Cuff angled line parallel to sleeve opening (254,-90) -> (208,12)
    ctx.strokeStyle = cuffColor;
    ctx.lineWidth = collarStyle === 'crew-rib-modern' ? 14 : 18;
    ctx.beginPath();
    ctx.moveTo(dir * 250, -90);
    ctx.lineTo(dir * 204, 12);
    ctx.stroke();

    if (
      collarStyle === 'polo-striped' ||
      collarStyle === 'mandarin-notch' ||
      collarStyle === 'crew-striped-piping'
    ) {
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = collarStyle === 'crew-striped-piping' ? 2.6 : 3.2;
      ctx.beginPath();
      ctx.moveTo(dir * 246, -90);
      ctx.lineTo(dir * 200, 12);
      ctx.stroke();

      if (collarStyle === 'crew-striped-piping') {
        ctx.beginPath();
        ctx.moveTo(dir * 239, -90);
        ctx.lineTo(dir * 193, 12);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawPatternLayer(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  progress: number,
  useProSilhouette = false
) {
  if (progress <= 0.01 || concept.patternStyle === 'solid-clean') return;
  const { patternStyle, palette } = concept;
  const p = easeOutCubic(progress);

  ctx.save();
  if (useProSilhouette) {
    traceProTemplateTorsoClip(ctx);
  } else {
    traceTorsoClip(ctx);
  }
  ctx.clip();

  // Smooth horizontal sweep reveal directly synced with cursor drag across torso
  ctx.beginPath();
  ctx.rect(-170, -210, 340 * p, 440);
  ctx.clip();

  const stripeColor = getEffectiveStripeColor(palette);
  const sashColor = getEffectiveSashColor(palette);
  const tonal = shadeHex(palette.primary, hexLuminance(palette.primary) > 0.48 ? -16 : 18);

  const isSantaCruz = concept.clubId === 'santa-cruz';

  if (patternStyle === 'santa-cruz-coral-hoops') {
    // Iconic Santa Cruz (Cobra Coral) horizontal tricolor hoops:
    // RED (secondary) and BLACK (accent) NEVER touch — ALWAYS separated by crisp WHITE (primary) stripes!
    // Upper shoulder zone (y < -128) stays primary white so a black collar never touches red.
    const redBand = stripeColor;
    const blackBand =
      palette.accent.toLowerCase() !== redBand.toLowerCase() &&
      palette.accent.toLowerCase() !== palette.primary.toLowerCase()
        ? palette.accent
        : '#141417';
    const separatorWhite = palette.primary;
    const bandH = 26;
    const gapH = 15;
    const cycleH = (bandH + gapH) * 2; // Red -> White -> Black -> White

    for (let y = -124; y <= 220; y += cycleH) {
      // Red hoop
      ctx.fillStyle = redBand;
      ctx.fillRect(-170, y, 340, bandH);
      // Mandatory white separator between red and black
      ctx.fillStyle = separatorWhite;
      ctx.fillRect(-170, y + bandH, 340, gapH);
      // Black hoop
      ctx.fillStyle = blackBand;
      ctx.fillRect(-170, y + bandH + gapH, 340, bandH);
      // Mandatory white separator before next red hoop
      ctx.fillStyle = separatorWhite;
      ctx.fillRect(-170, y + bandH * 2 + gapH, 340, gapH);
    }
  } else if (patternStyle === 'sao-paulo-tricolor-band') {
    // Iconic São Paulo FC tricolor horizontal chest band: top bar (secondary / red), crisp base gap (primary / white), bottom bar (accent / black)
    const topBarColor = stripeColor;
    const bottomBarColor =
      palette.accent.toLowerCase() !== topBarColor.toLowerCase() &&
      palette.accent.toLowerCase() !== palette.primary.toLowerCase()
        ? palette.accent
        : palette.collar.toLowerCase() !== topBarColor.toLowerCase()
          ? palette.collar
          : '#151517';
    // Top red band
    ctx.fillStyle = topBarColor;
    ctx.fillRect(-170, -114, 340, 27);
    // Clean central white/primary stripe divider
    ctx.fillStyle = palette.primary;
    ctx.fillRect(-170, -87, 340, 14);
    // Bottom black band
    ctx.fillStyle = bottomBarColor;
    ctx.fillRect(-170, -73, 340, 27);
    // Crisp tailored top & bottom hairlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.fillRect(-170, -114, 340, 1.5);
    ctx.fillRect(-170, -47.5, 340, 1.5);
  } else if (patternStyle === 'boca-chest-band') {
    // Iconic Boca Juniors wide central horizontal band across chest & belly
    ctx.fillStyle = stripeColor;
    ctx.fillRect(-170, -98, 340, 114);
    if (palette.trim.toLowerCase() !== stripeColor.toLowerCase()) {
      ctx.fillStyle = palette.trim;
      ctx.fillRect(-170, -101, 340, 3);
      ctx.fillRect(-170, 16, 340, 3);
    }
  } else if (patternStyle === 'ajax-center-pillar') {
    // Iconic Ajax Amsterdam wide central vertical column
    ctx.fillStyle = stripeColor;
    ctx.fillRect(-62, -214, 124, 440);
    if (
      palette.trim.toLowerCase() !== stripeColor.toLowerCase() &&
      palette.trim.toLowerCase() !== palette.primary.toLowerCase()
    ) {
      ctx.fillStyle = palette.trim;
      ctx.fillRect(-66, -214, 4, 440);
      ctx.fillRect(62, -214, 4, 440);
    }
  } else if (patternStyle === 'psg-hechter-stripe') {
    // Classic PSG Daniel Hechter central vertical stripe framed by dual crisp borders
    ctx.fillStyle = stripeColor;
    ctx.fillRect(-40, -214, 80, 440);
    ctx.fillStyle = isSantaCruz ? '#F7F7F5' : palette.trim;
    ctx.fillRect(-52, -214, 12, 440);
    ctx.fillRect(40, -214, 12, 440);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-57, -214, 3, 440);
    ctx.fillRect(54, -214, 3, 440);
  } else if (patternStyle === 'river-sash-bold') {
    // Classic broad River Plate / Vasco diagonal sash (Left Shoulder -> Right Hip) with sharp twin trims
    ctx.fillStyle = sashColor;
    ctx.beginPath();
    ctx.moveTo(-174, -206);
    ctx.lineTo(-92, -216);
    ctx.lineTo(174, 148);
    ctx.lineTo(174, 228);
    ctx.lineTo(106, 228);
    ctx.lineTo(-174, -134);
    ctx.closePath();
    ctx.fill();

    if (isSantaCruz) {
      // Santa Cruz rule: white buffer separates red sash from outer black edge lines
      ctx.strokeStyle = '#F7F7F5';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-92, -216);
      ctx.lineTo(174, 148);
      ctx.moveTo(-174, -134);
      ctx.lineTo(106, 228);
      ctx.stroke();

      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-84, -220);
      ctx.lineTo(182, 144);
      ctx.moveTo(-182, -130);
      ctx.lineTo(98, 232);
      ctx.stroke();
    } else {
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-92, -216);
      ctx.lineTo(174, 148);
      ctx.moveTo(-174, -134);
      ctx.lineTo(106, 228);
      ctx.stroke();
    }
  } else if (patternStyle === 'sampdoria-quad-band') {
    // Classic Sampdoria 4-layer chest band (on Santa Cruz, inserts crisp white divider between red & black)
    ctx.fillStyle = palette.trim;
    ctx.fillRect(-170, -110, 340, 12);
    ctx.fillStyle = stripeColor;
    ctx.fillRect(-170, -98, 340, 20);
    if (isSantaCruz) {
      ctx.fillStyle = '#F7F7F5';
      ctx.fillRect(-170, -78, 340, 8);
      ctx.fillStyle = palette.accent;
      ctx.fillRect(-170, -70, 340, 20);
      ctx.fillStyle = palette.trim;
      ctx.fillRect(-170, -50, 340, 12);
    } else {
      ctx.fillStyle = palette.accent;
      ctx.fillRect(-170, -78, 340, 22);
      ctx.fillStyle = palette.trim;
      ctx.fillRect(-170, -56, 340, 12);
    }
  } else if (patternStyle === 'celtic-thick-hoops') {
    // Authentic wide Celtic / Flamengo alternating horizontal hoops
    ctx.fillStyle = stripeColor;
    for (let y = -168; y <= 216; y += 92) {
      ctx.fillRect(-170, y, 340, 46);
    }
    if (palette.trim.toLowerCase() !== stripeColor.toLowerCase()) {
      ctx.fillStyle = palette.trim;
      ctx.globalAlpha = 0.55;
      for (let y = -168; y <= 216; y += 92) {
        ctx.fillRect(-170, y - 1.5, 340, 2);
        ctx.fillRect(-170, y + 45.5, 340, 2);
      }
      ctx.globalAlpha = 1;
    }
  } else if (patternStyle === 'checkered-croatia') {
    // Classic symmetrical athletic checkerboard squares (Croatia / Boavista)
    const size = 44;
    ctx.fillStyle = stripeColor;
    for (let row = -5; row <= 6; row++) {
      for (let col = -4; col <= 4; col++) {
        if ((row + col) % 2 === 0) {
          ctx.fillRect(col * size - size / 2, row * size - 16, size, size);
        }
      }
    }
  } else if (patternStyle === 'chevron-v-chest') {
    // Iconic V-chevron across the upper chest (Vélez / Bordeaux / Brescia)
    ctx.fillStyle = stripeColor;
    ctx.beginPath();
    ctx.moveTo(-174, -148);
    ctx.lineTo(-174, -92);
    ctx.lineTo(0, 14);
    ctx.lineTo(174, -92);
    ctx.lineTo(174, -148);
    ctx.lineTo(0, -42);
    ctx.closePath();
    ctx.fill();

    // Lower crisp accent V-echo
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 6.5;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(-174, -76);
    ctx.lineTo(0, 30);
    ctx.lineTo(174, -76);
    ctx.stroke();
  } else if (patternStyle === 'quarters-harlequin') {
    // Classic 4-quarter harlequin split torso
    ctx.fillStyle = stripeColor;
    ctx.fillRect(0, -214, 174, 214);
    ctx.fillRect(-174, 0, 174, 228);

    ctx.strokeStyle = palette.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -214);
    ctx.lineTo(0, 228);
    ctx.moveTo(-174, 0);
    ctx.lineTo(174, 0);
    ctx.stroke();
  } else if (patternStyle === 'argyle-retro-90s') {
    // 90s retro football argyle diamonds band across the torso
    const dx = 46;
    const dy = 56;
    ctx.fillStyle = stripeColor;
    for (let row = -3; row <= 4; row++) {
      for (let col = -4; col <= 4; col++) {
        const cx = col * dx + (row % 2 === 0 ? 0 : dx * 0.5);
        const cy = row * dy;
        ctx.beginPath();
        ctx.moveTo(cx, cy - dy * 0.46);
        ctx.lineTo(cx + dx * 0.46, cy);
        ctx.lineTo(cx, cy + dy * 0.46);
        ctx.lineTo(cx - dx * 0.46, cy);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(i * dx - 220, -220);
      ctx.lineTo(i * dx + 220, 240);
      ctx.moveTo(i * dx + 220, -220);
      ctx.lineTo(i * dx - 220, 240);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  } else if (patternStyle === 'sunburst-rays') {
    // Dynamic athletic sunburst rays radiating from the chest center
    const originX = 0;
    const originY = -66;
    const rayCount = 18;
    const radius = 380;
    for (let i = 0; i < rayCount; i++) {
      const a0 = (i / rayCount) * Math.PI * 2;
      const a1 = ((i + 0.46) / rayCount) * Math.PI * 2;
      ctx.fillStyle = i % 3 === 0 ? palette.accent : stripeColor;
      ctx.globalAlpha = i % 3 === 0 ? 0.55 : 0.85;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(originX + Math.cos(a0) * radius, originY + Math.sin(a0) * radius);
      ctx.lineTo(originX + Math.cos(a1) * radius, originY + Math.sin(a1) * radius);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (patternStyle === 'bold-vertical-stripes') {
    ctx.fillStyle = stripeColor;
    for (let x = -138; x <= 145; x += 52) {
      ctx.fillRect(x, -210, 26, 430);
    }
    ctx.strokeStyle = palette.trim;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1.6;
    for (let x = -125; x <= 145; x += 52) {
      ctx.beginPath();
      ctx.moveTo(x, -210);
      ctx.lineTo(x, 220);
      ctx.stroke();
    }
  } else if (patternStyle === 'double-pinstripe-pro') {
    // Alternating bold stripe + crisp accent pinstripe
    ctx.fillStyle = stripeColor;
    for (let x = -140; x <= 145; x += 48) {
      ctx.fillRect(x, -210, 20, 430);
    }
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2.6;
    for (let x = -106; x <= 145; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, -210);
      ctx.lineTo(x, 220);
      ctx.stroke();
    }
  } else if (patternStyle === 'vertical-pinstripes') {
    ctx.strokeStyle = stripeColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2.4;
    for (let x = -136; x <= 136; x += 17) {
      ctx.beginPath();
      ctx.moveTo(x, -210);
      ctx.lineTo(x, 220);
      ctx.stroke();
    }
  } else if (patternStyle === 'horizontal-hoops') {
    ctx.fillStyle = stripeColor;
    for (let y = -115; y <= 200; y += 64) {
      ctx.fillRect(-170, y, 340, 32);
    }
  } else if (patternStyle === 'diagonal-sash') {
    // Classic Left-Shoulder -> Right-Hip sash
    ctx.fillStyle = sashColor;
    ctx.beginPath();
    ctx.moveTo(-170, -198);
    ctx.lineTo(-104, -214);
    ctx.lineTo(170, 162);
    ctx.lineTo(170, 224);
    ctx.lineTo(116, 224);
    ctx.lineTo(-170, -142);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  } else if (patternStyle === 'diagonal-sash-reverse') {
    // Reversed Right-Shoulder -> Left-Hip sash (Venezia-inspired dual-edge sash)
    ctx.fillStyle = sashColor;
    ctx.beginPath();
    ctx.moveTo(170, -198);
    ctx.lineTo(104, -214);
    ctx.lineTo(-170, 162);
    ctx.lineTo(-170, 224);
    ctx.lineTo(-116, 224);
    ctx.lineTo(170, -142);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 5.0;
    ctx.beginPath();
    ctx.moveTo(96, -216);
    ctx.lineTo(-174, 154);
    ctx.moveTo(174, -134);
    ctx.lineTo(-106, 226);
    ctx.stroke();
  } else if (patternStyle === 'chest-horizontal-band') {
    // Classic single horizontal chest band crossing cleanly behind the club crest
    const bandColor = stripeColor;
    ctx.fillStyle = bandColor;
    ctx.fillRect(-170, -126, 340, 62);

    const trimLine =
      palette.trim.toLowerCase() !== bandColor.toLowerCase()
        ? palette.trim
        : palette.accent.toLowerCase() !== bandColor.toLowerCase()
          ? palette.accent
          : null;
    if (trimLine) {
      ctx.fillStyle = trimLine;
      ctx.fillRect(-170, -130, 340, 4);
      ctx.fillRect(-170, -64, 340, 4);
    }
  } else if (patternStyle === 'gradient-fade') {
    // Pure, ultra-smooth vertical gradient across the torso (NO horizontal lines!)
    const grad = ctx.createLinearGradient(0, -175, 0, 215);
    grad.addColorStop(0, palette.primary);
    grad.addColorStop(0.28, palette.primary);
    grad.addColorStop(1, stripeColor);
    ctx.fillStyle = grad;
    ctx.fillRect(-170, -210, 340, 435);
  } else if (patternStyle === 'halftone-band') {
    // Geometric dot-matrix halftone gradient chest band
    const dotCol = stripeColor;
    ctx.fillStyle = dotCol;
    const stepX = 11;
    const stepY = 11;
    for (let y = -126; y <= 110; y += stepY) {
      const dist = Math.abs(y + 8) / 118;
      const radius = Math.max(0, (1 - dist) * 5.2);
      if (radius < 0.7) continue;
      const rowOffset = Math.round((y + 126) / stepY) % 2 === 0 ? 0 : stepX * 0.5;
      for (let x = -156 + rowOffset; x <= 156; x += stepX) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (patternStyle === 'half-and-half') {
    // Classic 50/50 vertical split torso
    ctx.fillStyle = stripeColor;
    ctx.fillRect(0, -210, 170, 435);
    ctx.strokeStyle = palette.trim;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(0, -210);
    ctx.lineTo(0, 220);
    ctx.stroke();
  } else if (patternStyle === 'jacquard-weave') {
    ctx.fillStyle = tonal;
    ctx.globalAlpha = 0.55;
    const step = 28;
    for (let y = -200; y <= 220; y += step) {
      for (let x = -150; x <= 150; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, y - 9);
        ctx.lineTo(x + 9, y);
        ctx.lineTo(x, y + 9);
        ctx.lineTo(x - 9, y);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (patternStyle === 'honeycomb-hoops') {
    // Lazio-inspired alternating horizontal tonal bands with interlocking hexagons
    const r = 9;
    const dx = r * 1.75;
    const dy = r * 1.5;
    ctx.strokeStyle = tonal;
    ctx.fillStyle = tonal;
    for (let row = 0; row < 32; row++) {
      const y = -205 + row * dy;
      const bandIdx = Math.floor((y + 205) / 56);
      const isFilledBand = bandIdx % 2 === 0;
      ctx.globalAlpha = isFilledBand ? 0.52 : 0.16;
      const xShift = row % 2 === 0 ? 0 : dx * 0.5;
      for (let x = -158 + xShift; x <= 158; x += dx) {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k - Math.PI / 6;
          const px = x + Math.cos(ang) * (r - 1.2);
          const py = y + Math.sin(ang) * (r - 1.2);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        if (isFilledBand) ctx.fill();
        else {
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }
    }
  } else if (patternStyle === 'azulejo-mosaic') {
    // Vasco/Persis/Venezia inspired architectural geometric tile jacquard
    ctx.strokeStyle = tonal;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.58;
    const cell = 34;
    for (let y = -204; y <= 216; y += cell) {
      for (let x = -154; x <= 154; x += cell) {
        ctx.strokeRect(x, y, cell, cell);
        const cx = x + cell / 2;
        const cy = y + cell / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.34, 0, Math.PI * 2);
        ctx.moveTo(cx, cy - 10);
        ctx.lineTo(cx + 10, cy);
        ctx.lineTo(cx, cy + 10);
        ctx.lineTo(cx - 10, cy);
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (patternStyle === 'zigzag-pinstripes') {
    // Crisp vertical serrated diamond-tooth zigzag columns across the torso
    const zigCol =
      palette.accent.toLowerCase() !== palette.primary.toLowerCase() ? palette.accent : stripeColor;
    ctx.fillStyle = zigCol;
    const cols = [-114, -38, 38, 114];
    const pitch = 9.5;
    const outerHalf = 6.5;
    const innerHalf = 1.7;
    const yStart = -214;
    const yEnd = 228;
    const steps = Math.ceil((yEnd - yStart) / pitch);

    for (const cx of cols) {
      ctx.beginPath();
      // Right serrated edge going down
      for (let i = 0; i <= steps; i++) {
        const y0 = yStart + i * pitch;
        const yMid = y0 + pitch * 0.5;
        if (i === 0) ctx.moveTo(cx + outerHalf, y0);
        else ctx.lineTo(cx + outerHalf, y0);
        if (i < steps) ctx.lineTo(cx + innerHalf, yMid);
      }
      // Left serrated edge going back up
      for (let i = steps; i >= 0; i--) {
        const y0 = yStart + i * pitch;
        const yMid = y0 + pitch * 0.5;
        if (i < steps) ctx.lineTo(cx - innerHalf, yMid);
        ctx.lineTo(cx - outerHalf, y0);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (patternStyle === 'broken-brush-stripes') {
    // 3-tier dynamic fractured brushstroke stripes with diagonal top cut and ragged comb bristles
    ctx.fillStyle = stripeColor;

    const yTopSeam = (x: number) => -112 - x * 0.21;
    const yMidCut = 40;
    const drawBristleStripe = (
      xTop: number,
      yTop: number,
      xBot: number,
      yBot: number,
      halfW: number,
      seed: number,
      jaggedTop: boolean,
      jaggedBot: boolean
    ) => {
      const dx = xBot - xTop;
      const dy = Math.max(1, yBot - yTop);
      const slope = dx / dy;
      const bristles = 6;

      ctx.beginPath();
      // Top edge (left -> right)
      if (jaggedTop) {
        for (let b = 0; b <= bristles; b++) {
          const frac = b / bristles;
          const bx = xTop - halfW + frac * (halfW * 2);
          const notch =
            b === 0 || b === bristles
              ? 0
              : ((Math.sin(seed * 7.3 + b * 3.1) * 0.5 + 0.5) * 18 - 6) *
                (b % 2 === 0 ? 1 : -0.65);
          const py = yTop + notch;
          const px = bx + slope * notch;
          if (b === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      } else {
        ctx.moveTo(xTop - halfW, yTop);
        ctx.lineTo(xTop + halfW, yTop);
      }

      // Right edge with subtle organic dry-brush indents
      const sideSteps = 5;
      for (let s = 1; s < sideSteps; s++) {
        const t = s / sideSteps;
        const py = yTop + dy * t;
        const indent = Math.sin(seed * 5.1 + s * 4.7) > 0.35 ? -3.2 : 0.8;
        ctx.lineTo(xTop + dx * t + halfW + indent, py);
      }

      // Bottom edge (right -> left)
      if (jaggedBot) {
        for (let b = bristles; b >= 0; b--) {
          const frac = b / bristles;
          const bx = xBot - halfW + frac * (halfW * 2);
          const notch =
            b === 0 || b === bristles
              ? 0
              : ((Math.cos(seed * 6.1 + b * 2.7) * 0.5 + 0.5) * 20 - 5) *
                (b % 2 === 0 ? -1 : 0.75);
          const py = yBot + notch;
          const px = bx + slope * notch;
          ctx.lineTo(px, py);
        }
      } else {
        ctx.lineTo(xBot + halfW, yBot);
        ctx.lineTo(xBot - halfW, yBot);
      }

      // Left edge back up with subtle organic dry-brush indents
      for (let s = sideSteps - 1; s >= 1; s--) {
        const t = s / sideSteps;
        const py = yTop + dy * t;
        const indent = Math.cos(seed * 4.3 + s * 3.9) > 0.35 ? 3.2 : -0.8;
        ctx.lineTo(xTop + dx * t - halfW + indent, py);
      }

      ctx.closePath();
      ctx.fill();
    };

    // Tier 1: Upper shoulders/chest (angled slightly down-right, fractured along diagonal seam)
    for (let i = -4; i <= 4; i++) {
      const xTop = i * 44 - 8;
      const seamY = yTopSeam(xTop);
      drawBristleStripe(xTop, -218, xTop + 10, seamY + 4, 12.2, i + 11, false, true);
    }

    // Tier 2: Central chest/midsection (bold straight vertical stripes offset against Tier 1)
    for (let i = -4; i <= 4; i++) {
      const xMid = i * 44 + 13;
      const seamY = yTopSeam(xMid);
      drawBristleStripe(xMid, seamY - 6, xMid, yMidCut, 12.6, i + 31, true, false);
    }

    // Tier 3: Lower torso (angled downward-left with dramatic brush flare toward the hem)
    for (let i = -4; i <= 5; i++) {
      const xStart = i * 44 + 2;
      drawBristleStripe(xStart, yMidCut + 2, xStart - 24, 224, 12.4, i + 57, false, true);
    }
  } else if (patternStyle === 'halftone-fade-stripes') {
    // Structured 4-column athletic stripes with diagonal upper hatching, diamond halftone fade & spear needles
    const innerCol = stripeColor;
    const outerCol =
      palette.accent.toLowerCase() !== palette.primary.toLowerCase()
        ? palette.accent
        : palette.trim.toLowerCase() !== palette.primary.toLowerCase()
          ? palette.trim
          : shadeHex(innerCol, hexLuminance(innerCol) > 0.5 ? -36 : 42);

    const bands: Array<{ x1: number; x2: number; col: string; dir: -1 | 1 }> = [
      { x1: -140, x2: -100, col: outerCol, dir: -1 },
      { x1: -58, x2: -15, col: innerCol, dir: -1 },
      { x1: 15, x2: 58, col: innerCol, dir: 1 },
      { x1: 100, x2: 140, col: outerCol, dir: 1 },
    ];

    const ySolidEnd = 18;
    const yFadeEnd = 166;
    const dotStep = 6.4;

    for (const band of bands) {
      const bw = band.x2 - band.x1;
      // 1. Solid upper stripe body
      ctx.fillStyle = band.col;
      ctx.fillRect(band.x1, -214, bw, ySolidEnd - -214);

      // 2. Diagonal tonal hatching across the upper zone (mirrored symmetrically)
      ctx.save();
      ctx.beginPath();
      ctx.rect(band.x1, -214, bw, ySolidEnd - -214);
      ctx.clip();
      ctx.strokeStyle = shadeHex(band.col, hexLuminance(band.col) > 0.5 ? -22 : 24);
      ctx.globalAlpha = 0.34;
      ctx.lineWidth = 2.3;
      const hatchSpacing = 8.5;
      for (let hy = -250; hy <= ySolidEnd + 55; hy += hatchSpacing) {
        ctx.beginPath();
        if (band.dir === -1) {
          ctx.moveTo(band.x1 - 6, hy);
          ctx.lineTo(band.x2 + 6, hy + 22);
        } else {
          ctx.moveTo(band.x1 - 6, hy + 22);
          ctx.lineTo(band.x2 + 6, hy);
        }
        ctx.stroke();
      }
      ctx.restore();

      // 3. Lower rotated diamond halftone fade transitioning seamlessly into base
      ctx.fillStyle = band.col;
      const bandCenter = (band.x1 + band.x2) * 0.5;
      for (let row = 0; ; row++) {
        const gy = ySolidEnd + row * (dotStep * 0.88);
        if (gy > yFadeEnd) break;
        const xOff = row % 2 === 0 ? 0 : dotStep * 0.5;
        for (let gx = band.x1 + 2.2 + xOff; gx <= band.x2 - 2.2; gx += dotStep) {
          // Subtle chevron bevel along the bottom edge
          const edgeBias = Math.abs(gx - bandCenter) / (bw * 0.5);
          const localEnd = yFadeEnd - edgeBias * 14;
          const progressFade = (gy - ySolidEnd) / Math.max(1, localEnd - ySolidEnd);
          if (progressFade >= 1) continue;
          const r = (1 - Math.pow(progressFade, 1.05)) * (dotStep * 0.56);
          if (r < 0.48) continue;
          ctx.beginPath();
          ctx.moveTo(gx, gy - r);
          ctx.lineTo(gx + r, gy);
          ctx.lineTo(gx, gy + r);
          ctx.lineTo(gx - r, gy);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // 4. Tapering vertical needle spears from top (innerCol) & bottom (outerCol)
    const spearXs = [-79, 0, 79];
    ctx.fillStyle = innerCol;
    for (const sx of spearXs) {
      ctx.beginPath();
      ctx.moveTo(sx - 3.0, -214);
      ctx.lineTo(sx + 3.0, -214);
      ctx.lineTo(sx, -16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = outerCol;
    for (const sx of spearXs) {
      ctx.beginPath();
      ctx.moveTo(sx - 2.7, 228);
      ctx.lineTo(sx + 2.7, 228);
      ctx.lineTo(sx, 112);
      ctx.closePath();
      ctx.fill();
    }
  } else if (patternStyle === 'brush-fur-stripes') {
    // Expressive dry-brush / fur-edged alternating vertical stripes
    ctx.fillStyle = stripeColor;
    const centers = [-140, -84, -28, 28, 84, 140];
    const yStart = -216;
    const yEnd = 228;
    const stepY = 2.6;
    const count = Math.ceil((yEnd - yStart) / stepY);

    for (let cIdx = 0; cIdx < centers.length; cIdx++) {
      const cx = centers[cIdx];
      const seed = (cIdx + 1) * 1.93;

      ctx.beginPath();
      // Right jagged bristle edge going down
      for (let i = 0; i <= count; i++) {
        const y = yStart + i * stepY;
        const h1 = Math.sin(y * 0.24 + seed * 3.7);
        const h2 = Math.cos(y * 0.67 - seed * 2.1);
        const spike = Math.sin(y * 0.43 + seed * 5.3) > 0.58 ? 4.8 : 0;
        const isTip = i % 2 === 0;
        if (isTip) {
          const len = 3.2 + Math.abs(h1 * 0.65 + h2 * 0.35) * 7.8 + spike;
          const px = cx + 11.2 + len;
          const py = y + len * 0.46;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        } else {
          const valley = 9.4 + Math.abs(h2) * 2.4;
          const px = cx + valley;
          if (i === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }
      }

      // Left jagged bristle edge going back up
      for (let i = count; i >= 0; i--) {
        const y = yStart + i * stepY;
        const h1 = Math.cos(y * 0.26 + seed * 4.1);
        const h2 = Math.sin(y * 0.71 + seed * 1.7);
        const spike = Math.cos(y * 0.39 - seed * 4.9) > 0.58 ? 4.8 : 0;
        const isTip = i % 2 === 0;
        if (isTip) {
          const len = 3.2 + Math.abs(h1 * 0.65 + h2 * 0.35) * 7.8 + spike;
          ctx.lineTo(cx - 11.2 - len, y - len * 0.46);
        } else {
          const valley = 9.4 + Math.abs(h2) * 2.4;
          ctx.lineTo(cx - valley, y);
        }
      }

      ctx.closePath();
      ctx.fill();

      // Subtle stray dry-ink bristles just outside the feathered edges
      ctx.save();
      ctx.strokeStyle = stripeColor;
      ctx.globalAlpha = 0.52;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      for (let y = yStart; y <= yEnd; y += 14) {
        const flick = Math.sin(y * 0.31 + seed * 6.2);
        if (flick > 0.32) {
          const reach = 15 + flick * 7;
          ctx.moveTo(cx + 12, y);
          ctx.lineTo(cx + reach, y + 6.5);
        } else if (flick < -0.32) {
          const reach = 15 + Math.abs(flick) * 7;
          ctx.moveTo(cx - 12, y);
          ctx.lineTo(cx - reach, y - 6.5);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  } else if (patternStyle === 'custom-upload') {
    const customImg = getCustomPatternImage();
    if (customImg && customImg.naturalWidth > 0 && customImg.naturalHeight > 0) {
      const boxX = -170;
      const boxY = -212;
      const boxW = 340;
      const boxH = 442;
      const scale = Math.max(0.25, Math.min(3, concept.customPatternScale ?? 1));
      const opacity = Math.max(0.1, Math.min(1, concept.customPatternOpacity ?? 0.95));
      const mode = concept.customPatternMode ?? 'cover';
      const blend = concept.customPatternBlend ?? 'normal';

      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.globalCompositeOperation =
        blend === 'multiply' ? 'multiply' : blend === 'overlay' ? 'overlay' : 'source-over';
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (mode === 'tile') {
        const aspect = customImg.naturalWidth / customImg.naturalHeight;
        const tileW = Math.max(24, 150 * scale);
        const tileH = Math.max(24, tileW / Math.max(0.1, aspect));
        const cols = Math.ceil(boxW / tileW) + 2;
        const rows = Math.ceil(boxH / tileH) + 2;
        const startX = -Math.ceil(cols / 2) * tileW;
        const startY = 8 - Math.ceil(rows / 2) * tileH;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            ctx.drawImage(customImg, startX + c * tileW, startY + r * tileH, tileW + 0.6, tileH + 0.6);
          }
        }
      } else {
        const imgAspect = customImg.naturalWidth / customImg.naturalHeight;
        const boxAspect = boxW / boxH;
        let drawW = boxW;
        let drawH = boxH;
        if (imgAspect > boxAspect) {
          drawH = boxH * scale;
          drawW = drawH * imgAspect;
        } else {
          drawW = boxW * scale;
          drawH = drawW / imgAspect;
        }
        const drawX = boxX + (boxW - drawW) / 2;
        const drawY = boxY + (boxH - drawH) / 2;
        ctx.drawImage(customImg, drawX, drawY, drawW, drawH);
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawPanelCutLayer(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  view: 'front' | 'back',
  fillProgress: number,
  lateralStrokeProgress: number
) {
  if (fillProgress <= 0.01 && lateralStrokeProgress <= 0.01) return;
  const fp = easeOutCubic(fillProgress);
  const sp = easeOutCubic(lateralStrokeProgress);
  const { panelStyle, detailStyle, palette } = concept;
  const ink = '#17171A';
  const hasShoulderDetail = detailStyle === 'shoulder-tri-stripes';

  ctx.save();
  traceJerseySilhouette(ctx);
  ctx.clip();

  if (panelStyle === 'clean-none') {
    // Minimalist clean jersey — NO side panels or lateral color blocks, only subtle armhole tailoring seam
    if (sp > 0.2) {
      ctx.strokeStyle = 'rgba(20, 20, 24, 0.18)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-144, -18);
      ctx.quadraticCurveTo(-132, -110, -138, -172);
      ctx.moveTo(144, -18);
      ctx.quadraticCurveTo(132, -110, 138, -172);
      ctx.stroke();
    }
  } else if (panelStyle === 'lateral-stripe') {
    // Clean, bold vertical stripe running down both sides of the jersey torso
    const stripeFill = palette.secondary;
    const innerTrim =
      palette.accent.toLowerCase() !== stripeFill.toLowerCase() ? palette.accent : palette.trim;

    for (const dir of [-1, 1] as const) {
      if (fp > 0.01) {
        ctx.save();
        ctx.globalAlpha = fp;
        ctx.fillStyle = stripeFill;
        ctx.beginPath();
        ctx.moveTo(dir * 147, -18);
        ctx.lineTo(dir * 124, -18);
        ctx.lineTo(dir * 122, 218);
        ctx.lineTo(dir * 147, 218);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (sp > 0.01) {
        ctx.save();
        const dashLen = 300;
        ctx.setLineDash([dashLen * sp, dashLen]);
        ctx.strokeStyle = innerTrim;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(dir * 122, -16);
        ctx.lineTo(dir * 120, 216);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.strokeStyle = 'rgba(20, 20, 24, 0.2)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-144, -18);
    ctx.quadraticCurveTo(-132, -110, -138, -172);
    ctx.moveTo(144, -18);
    ctx.quadraticCurveTo(132, -110, 138, -172);
    ctx.stroke();
  } else if (panelStyle === 'tapered-pro-sides') {
    for (const dir of [-1, 1] as const) {
      if (fp > 0.01) {
        ctx.save();
        ctx.globalAlpha = fp;
        ctx.fillStyle = palette.secondary;
        ctx.beginPath();
        ctx.moveTo(dir * 148, -18);
        ctx.quadraticCurveTo(dir * 102, 54, dir * 124, 218);
        ctx.lineTo(dir * 150, 218);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (sp > 0.01) {
        ctx.save();
        const dashLen = 600;
        ctx.setLineDash([dashLen * sp, dashLen]);
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 4.0;
        ctx.beginPath();
        ctx.moveTo(dir * 142, -16);
        ctx.quadraticCurveTo(dir * 96, 54, dir * 118, 216);
        ctx.stroke();

        // Never cross over shoulder stripes!
        if (!hasShoulderDetail) {
          ctx.strokeStyle = palette.accent;
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.moveTo(dir * 116, -180);
          ctx.quadraticCurveTo(dir * 136, -124, dir * 194, -84);
          ctx.quadraticCurveTo(dir * 218, -52, dir * 214, 14);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    ctx.strokeStyle = 'rgba(20, 20, 24, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-144, -18);
    ctx.quadraticCurveTo(-116, -124, -64, -196);
    ctx.moveTo(144, -18);
    ctx.quadraticCurveTo(116, -124, 64, -196);
    ctx.stroke();
  } else if (panelStyle === 'aura-hourglass') {
    for (const dir of [-1, 1] as const) {
      if (fp > 0.01) {
        ctx.save();
        ctx.globalAlpha = fp;
        ctx.fillStyle = palette.secondary;
        ctx.beginPath();
        ctx.moveTo(dir * 42, -196);
        ctx.quadraticCurveTo(dir * 98, -142, dir * 138, -112);
        ctx.lineTo(dir * 138, -70);
        ctx.quadraticCurveTo(dir * 94, -52, dir * 88, 30);
        ctx.quadraticCurveTo(dir * 84, 128, dir * 118, 218);
        ctx.lineTo(dir * 66, 218);
        ctx.quadraticCurveTo(dir * 48, 120, dir * 64, 24);
        ctx.quadraticCurveTo(dir * 88, -74, dir * 32, -184);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (sp > 0.01) {
        ctx.save();
        const dashLen = 450;
        ctx.setLineDash([dashLen * sp, dashLen]);
        ctx.strokeStyle = palette.trim;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(dir * 136, 12);
        ctx.quadraticCurveTo(dir * 92, 92, dir * 136, 216);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else if (panelStyle === 'raglan-classic') {
    for (const dir of [-1, 1] as const) {
      if (fp > 0.01) {
        ctx.save();
        ctx.globalAlpha = fp;
        ctx.fillStyle = palette.secondary;
        ctx.beginPath();
        ctx.moveTo(dir * 62, -204);
        ctx.lineTo(dir * 142, -172);
        ctx.lineTo(dir * 256, -90);
        ctx.lineTo(dir * 210, 14);
        ctx.lineTo(dir * 146, -18);
        ctx.quadraticCurveTo(dir * 124, -124, dir * 62, -186);
        ctx.closePath();
        ctx.fill();

        if (detailStyle !== 'side-chevrons') {
          ctx.beginPath();
          ctx.moveTo(dir * 146, -18);
          ctx.quadraticCurveTo(dir * 124, 52, dir * 128, 218);
          ctx.lineTo(dir * 148, 218);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      if (sp > 0.01) {
        ctx.save();
        const dashLen = 480;
        ctx.setLineDash([dashLen * sp, dashLen]);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(dir * 146, -18);
        ctx.quadraticCurveTo(dir * 124, -124, dir * 62, -186);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else if (panelStyle === 'raglan-arch') {
    if (fp > 0.01) {
      ctx.save();
      ctx.globalAlpha = fp;
      ctx.fillStyle = palette.trim;
      ctx.beginPath();
      ctx.moveTo(-258, -92);
      ctx.lineTo(-140, -174);
      ctx.lineTo(0, -204);
      ctx.lineTo(140, -174);
      ctx.lineTo(258, -92);
      ctx.lineTo(208, 14);
      ctx.lineTo(146, -18);
      ctx.lineTo(146, 218);
      ctx.lineTo(-146, 218);
      ctx.lineTo(-146, -18);
      ctx.lineTo(-208, 14);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = palette.primary;
      ctx.beginPath();
      ctx.moveTo(-124, 218);
      ctx.lineTo(-124, -10);
      ctx.bezierCurveTo(-124, -132, 124, -132, 124, -10);
      ctx.lineTo(124, 218);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.clip();
      drawPatternLayer(ctx, concept, 1);
      ctx.restore();

      ctx.fillStyle = palette.secondary;
      for (const dir of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(dir * 96, -192);
        ctx.lineTo(dir * 256, -90);
        ctx.lineTo(dir * 232, -44);
        ctx.quadraticCurveTo(dir * 156, -102, dir * 96, -158);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    if (sp > 0.01) {
      ctx.save();
      const dashLen = 820;
      ctx.setLineDash([dashLen * sp, dashLen]);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-124, 216);
      ctx.lineTo(-124, -10);
      ctx.bezierCurveTo(-124, -132, 124, -132, 124, -10);
      ctx.lineTo(124, 216);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // 'piping-frame-pro' — sculpted lower flank panels + continuous architectural piping frame
    for (const dir of [-1, 1] as const) {
      if (fp > 0.01) {
        ctx.save();
        ctx.globalAlpha = fp;
        ctx.fillStyle = palette.secondary;
        ctx.beginPath();
        ctx.moveTo(dir * 146, 86);
        ctx.quadraticCurveTo(dir * 106, 98, dir * 96, 218);
        ctx.lineTo(dir * 148, 218);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = shadeHex(palette.secondary, hexLuminance(palette.secondary) > 0.5 ? -18 : 14);
        ctx.beginPath();
        ctx.moveTo(dir * 146, -18);
        ctx.quadraticCurveTo(dir * 116, 18, dir * 108, 92);
        ctx.lineTo(dir * 148, 86);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (sp > 0.01) {
        ctx.save();
        const dashLen = 680;
        ctx.setLineDash([dashLen * sp, dashLen]);
        ctx.strokeStyle =
          palette.accent.toLowerCase() !== palette.primary.toLowerCase()
            ? palette.accent
            : palette.trim;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(dir * 60, -196);
        ctx.bezierCurveTo(dir * 134, -132, dir * 134, -44, dir * 114, 24);
        ctx.quadraticCurveTo(dir * 96, 110, dir * 96, 216);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  if (view === 'back' && sp > 0.3) {
    ctx.strokeStyle = 'rgba(20, 20, 24, 0.25)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-144, -18);
    ctx.quadraticCurveTo(-114, -116, -64, -132);
    ctx.lineTo(64, -132);
    ctx.quadraticCurveTo(114, -116, 144, -18);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Football-authentic geometric structural details — guaranteed ZERO overlapping stripes!
 */
function drawDetailLayer(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  _view: 'front' | 'back',
  progress: number
) {
  if (progress <= 0.01 || concept.detailStyle === 'none') return;
  const p = easeOutCubic(progress);
  const { detailStyle, panelStyle, palette } = concept;

  ctx.save();
  traceJerseySilhouette(ctx);
  ctx.clip();
  ctx.globalAlpha = p;

  // Faithfully obey user RGB edits for structural details instead of silently swapping to black/white
  const detailColor =
    palette.secondary.toLowerCase() !== palette.primary.toLowerCase()
      ? palette.secondary
      : palette.accent;

  if (detailStyle === 'side-chevrons') {
    ctx.fillStyle = detailColor;
    for (const dir of [-1, 1] as const) {
      for (let i = 0; i < 3; i++) {
        const y0 = 14 + i * 54;
        ctx.beginPath();
        ctx.moveTo(dir * 146, y0);
        ctx.lineTo(dir * 104, y0 + 34);
        ctx.lineTo(dir * 104, y0 + 62);
        ctx.lineTo(dir * 146, y0 + 28);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (detailStyle === 'shoulder-tri-stripes') {
    const shoulderBg = panelStyle === 'raglan-classic' ? palette.secondary : palette.primary;
    const stripeCol =
      palette.accent.toLowerCase() !== shoulderBg.toLowerCase()
        ? palette.accent
        : palette.trim;
    for (const dir of [-1, 1] as const) {
      for (let i = 0; i < 3; i++) {
        const perp = i * 9.5;
        ctx.strokeStyle = stripeCol;
        ctx.lineWidth = 4.4;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(dir * (66 + perp * 0.25), -194 + perp);
        ctx.lineTo(dir * (140 - perp * 0.22), -162 + perp);
        ctx.lineTo(dir * (244 - perp * 0.6), -84 + perp);
        ctx.stroke();
      }
    }
  } else if (detailStyle === 'ornamental-side-tape') {
    const tapeBg = palette.secondary;
    const tapeMotif =
      palette.accent.toLowerCase() !== tapeBg.toLowerCase() ? palette.accent : palette.trim;
    for (const dir of [-1, 1] as const) {
      const tx = dir === -1 ? -144 : 130;
      ctx.fillStyle = tapeBg;
      ctx.fillRect(tx, -16, 14, 232);
      ctx.strokeStyle = tapeMotif;
      ctx.lineWidth = 1.8;
      for (let y = -4; y <= 204; y += 16) {
        const cx = tx + 7;
        ctx.beginPath();
        ctx.moveTo(cx, y - 5);
        ctx.lineTo(cx + 4.5, y);
        ctx.lineTo(cx, y + 5);
        ctx.lineTo(cx - 4.5, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (detailStyle === 'cuff-jacquard-band') {
    const cuffCol = palette.collar;
    const gemCol =
      palette.accent.toLowerCase() !== cuffCol.toLowerCase() ? palette.accent : palette.trim;
    ctx.fillStyle = gemCol;
    for (const dir of [-1, 1] as const) {
      for (let i = 0; i < 6; i++) {
        const f = (i + 0.5) / 6;
        const px = dir * lerp(245, 200, f);
        const py = lerp(-87, 9, f);
        ctx.beginPath();
        ctx.moveTo(px, py - 4.2);
        ctx.lineTo(px + 4.2, py);
        ctx.lineTo(px, py + 4.2);
        ctx.lineTo(px - 4.2, py);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (detailStyle === 'hem-gussets') {
    ctx.fillStyle = detailColor;
    for (const dir of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(dir * 146, 166);
      ctx.lineTo(dir * 102, 216);
      ctx.lineTo(dir * 146, 216);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Tactile 2D flat-lay athletic fabric folds, cylindrical volume & draping shadows
 * (inspired by pro Adidas/Nike Inter Miami studio vector mockups so the jersey never looks flat!).
 */
function drawFabricFoldsAndShading(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  view: 'front' | 'back',
  progress: number,
  useProSilhouette = false
) {
  if (progress <= 0.05) return;
  const p = easeOutCubic(progress);
  const lum = hexLuminance(concept.palette.primary);
  const shadowStrength = lum > 0.55 ? 0.95 : lum > 0.2 ? 0.8 : 0.6;
  const highlightStrength = lum > 0.65 ? 0.45 : lum > 0.2 ? 0.8 : 1.05;

  ctx.save();
  if (useProSilhouette) {
    traceProTemplateSilhouette(ctx);
  } else {
    traceJerseySilhouette(ctx);
  }
  ctx.clip();
  ctx.globalAlpha = useProSilhouette ? p * 0.48 : p;

  // 1. Signature Inter Miami style soft diagonal armpit tension folds (Left & Right) — ZERO rectangles!
  for (const dir of [-1, 1] as const) {
    // Primary underarm diagonal drape shadow
    const pitGrad1 = ctx.createLinearGradient(dir * 146, -18, dir * 84, 44);
    pitGrad1.addColorStop(0, `rgba(10, 12, 18, ${0.20 * shadowStrength})`);
    pitGrad1.addColorStop(0.55, `rgba(10, 12, 18, ${0.07 * shadowStrength})`);
    pitGrad1.addColorStop(1, 'rgba(10, 12, 18, 0)');
    ctx.fillStyle = pitGrad1;
    ctx.beginPath();
    ctx.moveTo(dir * 146, -20);
    ctx.quadraticCurveTo(dir * 116, 4, dir * 84, 38);
    ctx.quadraticCurveTo(dir * 114, 24, dir * 146, 8);
    ctx.closePath();
    ctx.fill();

    // Secondary softer ribcage drape crease below the primary fold
    const pitGrad2 = ctx.createLinearGradient(dir * 145, 16, dir * 94, 78);
    pitGrad2.addColorStop(0, `rgba(10, 12, 18, ${0.13 * shadowStrength})`);
    pitGrad2.addColorStop(0.6, `rgba(10, 12, 18, ${0.04 * shadowStrength})`);
    pitGrad2.addColorStop(1, 'rgba(10, 12, 18, 0)');
    ctx.fillStyle = pitGrad2;
    ctx.beginPath();
    ctx.moveTo(dir * 145, 12);
    ctx.quadraticCurveTo(dir * 118, 38, dir * 92, 74);
    ctx.quadraticCurveTo(dir * 122, 54, dir * 145, 36);
    ctx.closePath();
    ctx.fill();

    // Crisp soft companion highlight ridge hugging the armpit crease
    const ridgeGrad = ctx.createLinearGradient(dir * 136, -6, dir * 86, 48);
    ridgeGrad.addColorStop(0, `rgba(255, 255, 255, ${0.11 * highlightStrength})`);
    ridgeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = ridgeGrad;
    ctx.beginPath();
    ctx.moveTo(dir * 140, -10);
    ctx.quadraticCurveTo(dir * 112, 14, dir * 86, 46);
    ctx.quadraticCurveTo(dir * 108, 10, dir * 134, -18);
    ctx.closePath();
    ctx.fill();

    // 2. Lower-torso natural cloth drape waves near bottom hem (Inter Miami reference)
    const hemFoldGrad = ctx.createLinearGradient(dir * 118, 214, dir * 74, 118);
    hemFoldGrad.addColorStop(0, `rgba(10, 12, 18, ${0.16 * shadowStrength})`);
    hemFoldGrad.addColorStop(0.5, `rgba(10, 12, 18, ${0.06 * shadowStrength})`);
    hemFoldGrad.addColorStop(1, 'rgba(10, 12, 18, 0)');
    ctx.fillStyle = hemFoldGrad;
    ctx.beginPath();
    ctx.moveTo(dir * 124, 216);
    ctx.quadraticCurveTo(dir * 96, 168, dir * 76, 116);
    ctx.quadraticCurveTo(dir * 108, 158, dir * 138, 216);
    ctx.closePath();
    ctx.fill();

    const hemRidgeGrad = ctx.createLinearGradient(dir * 100, 214, dir * 72, 134);
    hemRidgeGrad.addColorStop(0, `rgba(255, 255, 255, ${0.09 * highlightStrength})`);
    hemRidgeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = hemRidgeGrad;
    ctx.beginPath();
    ctx.moveTo(dir * 108, 216);
    ctx.quadraticCurveTo(dir * 86, 174, dir * 70, 132);
    ctx.quadraticCurveTo(dir * 94, 174, dir * 120, 216);
    ctx.closePath();
    ctx.fill();

    // 3. Sleeve under-shadow & soft shoulder-sleeve fold crease
    const sleeveUnder = ctx.createLinearGradient(dir * 176, 4, dir * 194, -76);
    sleeveUnder.addColorStop(0, `rgba(10, 12, 18, ${0.18 * shadowStrength})`);
    sleeveUnder.addColorStop(0.52, `rgba(10, 12, 18, ${0.05 * shadowStrength})`);
    sleeveUnder.addColorStop(1, 'rgba(10, 12, 18, 0)');
    ctx.fillStyle = sleeveUnder;
    ctx.beginPath();
    ctx.moveTo(dir * 144, -18);
    ctx.lineTo(dir * 208, 14);
    ctx.lineTo(dir * 234, -42);
    ctx.quadraticCurveTo(dir * 184, -46, dir * 144, -56);
    ctx.closePath();
    ctx.fill();

    const sleeveCrease = ctx.createLinearGradient(dir * 144, -22, dir * 192, -96);
    sleeveCrease.addColorStop(0, `rgba(10, 12, 18, ${0.14 * shadowStrength})`);
    sleeveCrease.addColorStop(1, 'rgba(10, 12, 18, 0)');
    ctx.fillStyle = sleeveCrease;
    ctx.beginPath();
    ctx.moveTo(dir * 144, -22);
    ctx.quadraticCurveTo(dir * 166, -64, dir * 196, -98);
    ctx.quadraticCurveTo(dir * 174, -54, dir * 158, -14);
    ctx.closePath();
    ctx.fill();

    // Soft upper shoulder highlight sheen
    const shoulderLight = ctx.createLinearGradient(dir * 130, -178, dir * 170, -110);
    shoulderLight.addColorStop(0, `rgba(255, 255, 255, ${0.12 * highlightStrength})`);
    shoulderLight.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = shoulderLight;
    ctx.beginPath();
    ctx.moveTo(dir * 66, -202);
    ctx.lineTo(dir * 142, -172);
    ctx.lineTo(dir * 246, -96);
    ctx.lineTo(dir * 228, -68);
    ctx.quadraticCurveTo(dir * 152, -124, dir * 66, -170);
    ctx.closePath();
    ctx.fill();
  }

  // 4. Subtle center-lower fabric drape wave for organic realism (front & back slightly offset)
  const midWaveX = view === 'front' ? -18 : 14;
  const midWaveGrad = ctx.createLinearGradient(midWaveX, 216, midWaveX + 18, 130);
  midWaveGrad.addColorStop(0, `rgba(10, 12, 18, ${0.10 * shadowStrength})`);
  midWaveGrad.addColorStop(1, 'rgba(10, 12, 18, 0)');
  ctx.fillStyle = midWaveGrad;
  ctx.beginPath();
  ctx.moveTo(midWaveX - 18, 216);
  ctx.quadraticCurveTo(midWaveX + 4, 168, midWaveX + 16, 130);
  ctx.quadraticCurveTo(midWaveX + 20, 174, midWaveX + 10, 216);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Anatomically exact pro football collars — ALL 8 collar styles draw their OWN
 * seamless inner neck opening with shared corner vertices (ZERO stray shapes or lines!).
 */
function drawProCollar(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  view: 'front' | 'back',
  progress: number
) {
  if (progress <= 0.01) return;
  const p = easeOutCubic(progress);
  const { collarStyle, palette } = concept;
  const ink = '#151518';
  const collarFill = palette.collar;
  const collarTrim =
    palette.trim.toLowerCase() !== collarFill.toLowerCase() ? palette.trim : palette.accent;
  const innerLining = '#D8D6CF';

  ctx.save();
  ctx.globalAlpha = p;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (view === 'back') {
    // Seamless curved back collar band matching shoulder line (-62,-204)..(62,-204)
    ctx.fillStyle = collarFill;
    ctx.beginPath();
    ctx.moveTo(-64, -203);
    ctx.lineTo(-50, -221);
    ctx.quadraticCurveTo(0, -206, 50, -221);
    ctx.lineTo(64, -203);
    ctx.quadraticCurveTo(0, -184, -64, -203);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    if (collarStyle === 'crew-striped-piping') {
      ctx.strokeStyle = collarTrim;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-57, -210);
      ctx.quadraticCurveTo(0, -195, 57, -210);
      ctx.moveTo(-57, -203);
      ctx.quadraticCurveTo(0, -188, 57, -203);
      ctx.stroke();
    } else if (collarStyle !== 'crew-rib-modern') {
      ctx.strokeStyle = collarTrim;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(-56, -207);
      ctx.quadraticCurveTo(0, -191, 56, -207);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (collarStyle === 'crew-rib-modern') {
    ctx.fillStyle = innerLining;
    ctx.beginPath();
    ctx.moveTo(-52, -210);
    ctx.quadraticCurveTo(0, -196, 52, -210);
    ctx.bezierCurveTo(45, -158, -45, -158, -52, -210);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = collarFill;
    ctx.beginPath();
    ctx.moveTo(-52, -210);
    ctx.quadraticCurveTo(0, -196, 52, -210);
    ctx.lineTo(48, -196);
    ctx.quadraticCurveTo(0, -184, -48, -196);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-13, -187, 26, 11);
    ctx.strokeStyle = 'rgba(20,20,24,0.32)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-13, -187, 26, 11);

    ctx.fillStyle = collarFill;
    ctx.beginPath();
    ctx.moveTo(-62, -204);
    ctx.bezierCurveTo(-54, -142, 54, -142, 62, -204);
    ctx.lineTo(52, -210);
    ctx.bezierCurveTo(45, -160, -45, -160, -52, -210);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(-58, -202);
    ctx.bezierCurveTo(-50, -148, 50, -148, 58, -202);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (collarStyle === 'crew-striped-piping') {
    // NEW MODEL 6: Thick classic ribbed crew neck with twin concentric contrast rings (Lazio/Vasco/Boca)
    ctx.fillStyle = innerLining;
    ctx.beginPath();
    ctx.moveTo(-52, -210);
    ctx.quadraticCurveTo(0, -196, 52, -210);
    ctx.bezierCurveTo(44, -156, -44, -156, -52, -210);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = collarFill;
    ctx.beginPath();
    ctx.moveTo(-52, -210);
    ctx.quadraticCurveTo(0, -196, 52, -210);
    ctx.lineTo(48, -195);
    ctx.quadraticCurveTo(0, -183, -48, -195);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner back trim stripe
    ctx.strokeStyle = collarTrim;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-48, -202);
    ctx.quadraticCurveTo(0, -190, 48, -202);
    ctx.stroke();

    // Outer sculptural ribbed ring
    ctx.fillStyle = collarFill;
    ctx.beginPath();
    ctx.moveTo(-64, -204);
    ctx.bezierCurveTo(-56, -138, 56, -138, 64, -204);
    ctx.lineTo(52, -210);
    ctx.bezierCurveTo(44, -158, -44, -158, -52, -210);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Twin concentric contrast rings along the crew band
    ctx.strokeStyle = collarTrim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-60, -205);
    ctx.bezierCurveTo(-52, -145, 52, -145, 60, -205);
    ctx.stroke();

    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-55, -208);
    ctx.bezierCurveTo(-48, -152, 48, -152, 55, -208);
    ctx.stroke();
  } else if (collarStyle === 'mandarin-notch') {
    // NEW MODEL 7: Venezia-inspired sleek upright Mandarin collar with sharp central V-notch
    ctx.fillStyle = innerLining;
    ctx.beginPath();
    ctx.moveTo(-50, -212);
    ctx.quadraticCurveTo(0, -198, 50, -212);
    ctx.bezierCurveTo(44, -162, -44, -162, -50, -212);
    ctx.closePath();
    ctx.fill();

    // Back inner mandarin stand
    ctx.fillStyle = collarFill;
    ctx.beginPath();
    ctx.moveTo(-50, -212);
    ctx.quadraticCurveTo(0, -199, 50, -212);
    ctx.lineTo(46, -196);
    ctx.quadraticCurveTo(0, -184, -46, -196);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Sleek raised mandarin collar wrapping forward to a crisp center V-notch
    ctx.fillStyle = collarFill;
    ctx.beginPath();
    ctx.moveTo(-61, -204);
    ctx.bezierCurveTo(-54, -158, -22, -152, -9, -153);
    ctx.lineTo(0, -140);
    ctx.lineTo(9, -153);
    ctx.bezierCurveTo(22, -152, 54, -158, 61, -204);
    ctx.lineTo(50, -212);
    ctx.bezierCurveTo(44, -172, 18, -166, 8, -166);
    ctx.lineTo(0, -155);
    ctx.lineTo(-8, -166);
    ctx.bezierCurveTo(-18, -166, -44, -172, -50, -212);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Metallic top-edge mandarin trim piping
    ctx.strokeStyle = collarTrim;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-55, -208);
    ctx.bezierCurveTo(-48, -165, -18, -160, -8, -160);
    ctx.lineTo(0, -148);
    ctx.lineTo(8, -160);
    ctx.bezierCurveTo(18, -160, 48, -165, 55, -208);
    ctx.stroke();
  } else if (collarStyle === 'polo-striped') {
    ctx.fillStyle = innerLining;
    ctx.beginPath();
    ctx.moveTo(-50, -212);
    ctx.quadraticCurveTo(0, -198, 50, -212);
    ctx.lineTo(22, -158);
    ctx.lineTo(0, -134);
    ctx.lineTo(-22, -158);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = collarFill;
    ctx.beginPath();
    ctx.moveTo(-54, -220);
    ctx.quadraticCurveTo(0, -205, 54, -220);
    ctx.lineTo(48, -196);
    ctx.quadraticCurveTo(0, -184, -48, -196);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.moveTo(-22, -158);
    ctx.lineTo(22, -158);
    ctx.lineTo(0, -130);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    ctx.strokeStyle = collarTrim;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-18, -154);
    ctx.lineTo(0, -135);
    ctx.lineTo(18, -154);
    ctx.stroke();

    for (const dir of [-1, 1] as const) {
      ctx.fillStyle = collarFill;
      ctx.beginPath();
      ctx.moveTo(dir * 54, -220);
      ctx.lineTo(dir * 66, -203);
      ctx.lineTo(dir * 54, -152);
      ctx.lineTo(dir * 20, -158);
      ctx.lineTo(dir * 42, -196);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.strokeStyle = collarTrim;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(dir * 60, -200);
      ctx.lineTo(dir * 50, -158);
      ctx.lineTo(dir * 24, -162);
      ctx.stroke();
    }
  } else {
    // 'polo-placket'
    ctx.fillStyle = innerLining;
    ctx.beginPath();
    ctx.moveTo(-48, -210);
    ctx.quadraticCurveTo(0, -198, 48, -210);
    ctx.lineTo(0, -152);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = collarFill;
    ctx.fillRect(-12, -158, 24, 46);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(-12, -158, 24, 46);

    ctx.fillStyle = collarTrim;
    ctx.beginPath();
    ctx.arc(0, -142, 3.0, 0, Math.PI * 2);
    ctx.arc(0, -126, 3.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = collarFill;
    ctx.beginPath();
    ctx.moveTo(-54, -218);
    ctx.quadraticCurveTo(0, -203, 54, -218);
    ctx.lineTo(48, -194);
    ctx.quadraticCurveTo(0, -183, -48, -194);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    for (const dir of [-1, 1] as const) {
      ctx.fillStyle = collarFill;
      ctx.beginPath();
      ctx.moveTo(dir * 54, -218);
      ctx.lineTo(dir * 66, -202);
      ctx.lineTo(dir * 56, -154);
      ctx.lineTo(dir * 12, -156);
      ctx.lineTo(dir * 42, -194);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }

  ctx.restore();
}

interface FontSpec {
  family: string;
  weight: string;
  style: string;
  numberFamily: string;
  numberWeight: string;
  numberStyle: string;
  frontScale: number;
  backNameScale: number;
  numberSize: number;
  numberScaleX: number;
  numberScaleY: number;
  chestArchRadius?: number;
  backArchRadius?: number;
  titleCase?: boolean;
  tiltRad?: number;
  chestScaleX?: number;
  letterSpacing?: number;
  dropShadow?: boolean;
  underlineAccent?: boolean;
}

function toStreetTitleCase(raw: string): string {
  return raw
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      if (['de', 'do', 'da', 'dos', 'das', 'e'].includes(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function getFontSpec(fontStyle: FontStyle = 'retro-arch-serif'): FontSpec {
  switch (fontStyle) {
    case 'greek-freak':
      return {
        family: '"Greek-Freak", "Oswald", system-ui, sans-serif',
        weight: '400',
        style: 'normal',
        numberFamily: '"Greek-Freak", "Oswald", system-ui, sans-serif',
        numberWeight: '400',
        numberStyle: 'normal',
        frontScale: 1.06,
        backNameScale: 1.0,
        numberSize: 132,
        numberScaleX: 0.96,
        numberScaleY: 1.06,
        chestArchRadius: 430,
        backArchRadius: 500,
        letterSpacing: 1.2,
        dropShadow: true,
      };
    case 'lt-glockenspiel':
      return {
        family: '"LT Glockenspiel Black", Georgia, serif',
        weight: '400',
        style: 'normal',
        numberFamily: '"LT Glockenspiel Black", Georgia, serif',
        numberWeight: '400',
        numberStyle: 'normal',
        frontScale: 1.08,
        backNameScale: 1.02,
        numberSize: 130,
        numberScaleX: 0.96,
        numberScaleY: 1.04,
        chestArchRadius: 440,
        backArchRadius: 510,
        letterSpacing: 0.9,
        dropShadow: true,
      };
    case 'mexican-fiesta':
      return {
        family: '"Mexican Fiesta Bold", Georgia, serif',
        weight: '400',
        style: 'normal',
        numberFamily: '"Mexican Fiesta Bold", Georgia, serif',
        numberWeight: '400',
        numberStyle: 'normal',
        frontScale: 1.08,
        backNameScale: 1.02,
        numberSize: 132,
        numberScaleX: 0.95,
        numberScaleY: 1.06,
        chestArchRadius: 410,
        backArchRadius: 490,
        letterSpacing: 1.1,
        dropShadow: true,
      };
    case 'kelvinized':
      return {
        family: '"Kelvinized", "Syne", system-ui, sans-serif',
        weight: '400',
        style: 'normal',
        numberFamily: '"Kelvinized", "Syne", system-ui, sans-serif',
        numberWeight: '400',
        numberStyle: 'normal',
        frontScale: 0.9,
        backNameScale: 0.88,
        numberSize: 122,
        numberScaleX: 1.0,
        numberScaleY: 1.04,
        letterSpacing: 1.4,
        dropShadow: true,
      };
    case 'retro-arch-serif':
      return {
        family: '"Playfair Display", Georgia, serif',
        weight: '800',
        style: 'italic',
        numberFamily: '"Playfair Display", Georgia, serif',
        numberWeight: '800',
        numberStyle: 'italic',
        frontScale: 1.06,
        backNameScale: 1.0,
        numberSize: 132,
        numberScaleX: 0.94,
        numberScaleY: 1.05,
        chestArchRadius: 420,
        backArchRadius: 490,
        letterSpacing: 1.2,
        dropShadow: true,
      };
    case 'street-blackletter':
      return {
        family: '"Pirata One", Georgia, serif',
        weight: '400',
        style: 'normal',
        numberFamily: '"Oswald", system-ui, sans-serif',
        numberWeight: '700',
        numberStyle: 'normal',
        frontScale: 1.28,
        backNameScale: 1.18,
        numberSize: 134,
        numberScaleX: 0.94,
        numberScaleY: 1.06,
        chestArchRadius: 460,
        backArchRadius: 520,
        titleCase: true,
        letterSpacing: 0.8,
        dropShadow: true,
        underlineAccent: true,
      };
    case 'vintage-slab-arch':
      return {
        family: '"Graduate", Georgia, serif',
        weight: '700',
        style: 'normal',
        numberFamily: '"Graduate", Georgia, serif',
        numberWeight: '700',
        numberStyle: 'normal',
        frontScale: 1.02,
        backNameScale: 0.96,
        numberSize: 126,
        numberScaleX: 0.96,
        numberScaleY: 1.08,
        chestArchRadius: 400,
        backArchRadius: 480,
        letterSpacing: 1.0,
        dropShadow: true,
      };
    case 'street-script':
      return {
        family: '"Lobster", Georgia, cursive',
        weight: '400',
        style: 'normal',
        numberFamily: '"Playfair Display", Georgia, serif',
        numberWeight: '800',
        numberStyle: 'italic',
        frontScale: 1.24,
        backNameScale: 1.12,
        numberSize: 132,
        numberScaleX: 0.94,
        numberScaleY: 1.04,
        titleCase: true,
        tiltRad: -0.058,
        dropShadow: true,
      };
    case 'y2k-street-wide':
      return {
        family: '"Syne", system-ui, sans-serif',
        weight: '800',
        style: 'normal',
        numberFamily: '"Syne", system-ui, sans-serif',
        numberWeight: '800',
        numberStyle: 'normal',
        frontScale: 0.92,
        backNameScale: 0.9,
        numberSize: 124,
        numberScaleX: 1.04,
        numberScaleY: 1.02,
        chestScaleX: 1.12,
        letterSpacing: 1.6,
        dropShadow: true,
      };
    case 'classic-serif':
      return {
        family: '"Cinzel", Georgia, serif',
        weight: '800',
        style: 'normal',
        numberFamily: '"Cinzel", Georgia, serif',
        numberWeight: '800',
        numberStyle: 'normal',
        frontScale: 0.96,
        backNameScale: 0.94,
        numberSize: 128,
        numberScaleX: 0.95,
        numberScaleY: 1.04,
      };
    default:
      return {
        family: '"Bricolage Grotesque", system-ui, sans-serif',
        weight: '700',
        style: 'normal',
        numberFamily: '"Bricolage Grotesque", system-ui, sans-serif',
        numberWeight: '700',
        numberStyle: 'normal',
        frontScale: 1,
        backNameScale: 1,
        numberSize: 132,
        numberScaleX: 0.92,
        numberScaleY: 1.08,
      };
  }
}

interface NumberFontSpec {
  family: string;
  weight: string;
  style: string;
  size: number;
  scaleX: number;
  scaleY: number;
  dropShadow: boolean;
}

function getNumberFontSpec(
  numberFontStyle: NumberFontStyle | undefined,
  fallbackFontStyle: FontStyle
): NumberFontSpec {
  if (!numberFontStyle || numberFontStyle === 'auto') {
    const base = getFontSpec(fallbackFontStyle);
    return {
      family: base.numberFamily,
      weight: base.numberWeight,
      style: base.numberStyle,
      size: base.numberSize,
      scaleX: base.numberScaleX,
      scaleY: base.numberScaleY,
      dropShadow: Boolean(base.dropShadow),
    };
  }
  if (numberFontStyle === 'athletic-condensed') {
    return {
      family: '"Oswald", system-ui, sans-serif',
      weight: '700',
      style: 'normal',
      size: 138,
      scaleX: 0.92,
      scaleY: 1.08,
      dropShadow: true,
    };
  }
  const custom = getFontSpec(numberFontStyle);
  return {
    family: custom.family,
    weight: custom.weight,
    style: custom.style,
    size: custom.numberSize,
    scaleX: custom.numberScaleX,
    scaleY: custom.numberScaleY,
    dropShadow: Boolean(custom.dropShadow),
  };
}

function measureTrackedWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacing = 0
): number {
  if (!text) return 0;
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    total += ctx.measureText(text[i]).width;
    if (i < text.length - 1) total += letterSpacing;
  }
  return total;
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  baseSize: number,
  minSize: number,
  maxWidth: number,
  spec: FontSpec
): number {
  let size = baseSize;
  const scaleX = spec.chestScaleX ?? 1;
  const spacing = spec.letterSpacing ?? 0;
  ctx.font = `${spec.style} ${spec.weight} ${size}px ${spec.family}`;
  const measured = measureTrackedWidth(ctx, text, spacing) * scaleX;
  if (measured > maxWidth && measured > 0) {
    size = Math.max(minSize, Math.floor((baseSize * maxWidth) / measured));
  }
  return size;
}

/**
 * Splits long multi-word names into 2 balanced centered lines so chest/back text
 * stays bold and commanding instead of shrinking to microscopic width!
 */
function splitKitLines(text: string, threshold = 13): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (text.length <= threshold || words.length < 2) {
    return [text];
  }
  let bestSplit = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const diff = Math.abs(l1.length - l2.length);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestSplit = i;
    }
  }
  return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
}

function renderStyledKitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fontStyle: FontStyle,
  fill: string,
  outline: string,
  _inlineAccent: string,
  baseOutlineWidth: number
) {
  const spec = getFontSpec(fontStyle);
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  if (spec.dropShadow) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 15, 18, 0.34)';
    ctx.fillText(text, x + 2.2, y + 2.6);
    ctx.restore();
  }

  ctx.lineWidth = baseOutlineWidth;
  ctx.strokeStyle = outline;
  ctx.strokeText(text, x, y);

  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

/**
 * Renders arched retro / street-football chest & back lettering character-by-character
 * along a clean upward circular arc (matching the iconic V1 Athletico & Carloborg/Sponsor references).
 */
function renderArchedKitLine(
  ctx: CanvasRenderingContext2D,
  fullLine: string,
  shownCount: number,
  cx: number,
  cy: number,
  radius: number,
  fontStyle: FontStyle,
  colors: { fill: string; outline: string; inlineAccent: string },
  outlineWidth: number
): { caretX: number; caretY: number } {
  const spec = getFontSpec(fontStyle);
  const spacing = spec.letterSpacing ?? 0.8;
  const charWidths: number[] = [];
  let totalW = 0;
  for (let i = 0; i < fullLine.length; i++) {
    const w = ctx.measureText(fullLine[i]).width;
    charWidths.push(w);
    totalW += w + (i < fullLine.length - 1 ? spacing : 0);
  }

  const totalAngle = totalW / radius;
  let currentAngle = -totalAngle / 2;
  let lastAngle = currentAngle;

  for (let i = 0; i < fullLine.length; i++) {
    const cw = charWidths[i];
    const halfStep = cw / (2 * radius);
    const charAngle = currentAngle + halfStep;

    if (i < shownCount) {
      ctx.save();
      ctx.translate(cx, cy + radius);
      ctx.rotate(charAngle);
      renderStyledKitText(
        ctx,
        fullLine[i],
        0,
        -radius,
        fontStyle,
        colors.fill,
        colors.outline,
        colors.inlineAccent,
        outlineWidth
      );
      ctx.restore();
      lastAngle = charAngle + halfStep + spacing / radius;
    }

    currentAngle += (cw + spacing) / radius;
  }

  const caretX = cx + Math.sin(lastAngle) * radius;
  const caretY = cy + radius - Math.cos(lastAngle) * radius;
  return { caretX, caretY };
}

function drawChestSponsorText(
  ctx: CanvasRenderingContext2D,
  text: string,
  colors: { fill: string; outline: string; inlineAccent: string },
  fontStyle: FontStyle,
  yPos: number,
  progress: number,
  showCaret: boolean
) {
  if (progress <= 0.01 && !showCaret) return;
  const spec = getFontSpec(fontStyle);
  const rawClean = (text || 'CLUBE').trim().slice(0, 24);
  const formatted = spec.titleCase ? toStreetTitleCase(rawClean) : rawClean.toUpperCase();
  const fullLines = splitKitLines(formatted, 13);
  const totalChars = formatted.length;
  const visibleLen =
    progress >= 0.985 ? totalChars : Math.min(totalChars, Math.floor(progress * totalChars));

  ctx.save();
  const maxWidth = 216;
  const longestLine = fullLines.reduce((a, b) => (a.length >= b.length ? a : b), '');
  const baseSize = Math.round((fullLines.length > 1 ? 28 : 36) * spec.frontScale);
  const fontSize = fitFontSize(ctx, longestLine, baseSize, 19, maxWidth, spec);
  ctx.font = `${spec.style} ${spec.weight} ${fontSize}px ${spec.family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lineHeight = fontSize * 1.1;
  const startY = fullLines.length > 1 ? yPos - lineHeight * 0.45 : yPos;
  const outlineW = fontSize < 24 ? 4.0 : 5.0;
  let remaining = visibleLen;
  let caretX = 0;
  let caretY = startY;

  if (spec.tiltRad) {
    ctx.translate(0, yPos);
    ctx.rotate(spec.tiltRad);
    ctx.translate(0, -yPos);
  }

  fullLines.forEach((line, idx) => {
    const ly = startY + idx * lineHeight;
    const shownCount = Math.min(line.length, Math.max(0, remaining));
    const shown = shownCount > 0 ? line.slice(0, shownCount) : '';
    remaining = Math.max(0, remaining - line.length - 1);

    if (shownCount > 0) {
      if (spec.chestArchRadius) {
        const radius = spec.chestArchRadius + idx * 50;
        const pos = renderArchedKitLine(
          ctx,
          line,
          shownCount,
          0,
          ly,
          radius,
          fontStyle,
          colors,
          outlineW
        );
        caretX = pos.caretX + 3;
        caretY = pos.caretY;
      } else if (spec.chestScaleX && spec.chestScaleX !== 1) {
        ctx.save();
        ctx.translate(0, ly);
        ctx.transform(spec.chestScaleX, 0, -0.1, 1, 0, 0);
        renderStyledKitText(
          ctx,
          shown,
          0,
          0,
          fontStyle,
          colors.fill,
          colors.outline,
          colors.inlineAccent,
          outlineW
        );
        ctx.restore();
        caretX = (ctx.measureText(shown).width * spec.chestScaleX) / 2 + 4;
        caretY = ly;
      } else {
        renderStyledKitText(
          ctx,
          shown,
          0,
          ly,
          fontStyle,
          colors.fill,
          colors.outline,
          colors.inlineAccent,
          outlineW
        );
        caretX = ctx.measureText(shown).width / 2 + 4;
        caretY = ly;
      }
    }
  });

  // Subtle blokecore underline bar under gothic streetwear wordmarks (like Carloborg reference)
  if (spec.underlineAccent && progress > 0.72) {
    const underlineP = clamp01((progress - 0.72) / 0.28);
    const ruleY = startY + (fullLines.length - 1) * lineHeight + fontSize * 0.56;
    const ruleHalfW = 46 * easeOutCubic(underlineP);
    ctx.save();
    ctx.strokeStyle = colors.outline;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-ruleHalfW, ruleY);
    ctx.lineTo(ruleHalfW, ruleY);
    ctx.stroke();

    ctx.strokeStyle = colors.fill;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-ruleHalfW, ruleY);
    ctx.lineTo(ruleHalfW, ruleY);
    ctx.stroke();
    ctx.restore();
  }

  if (showCaret) {
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(caretX, caretY - fontSize * 0.46, 3.0, fontSize * 0.92);
  }
  ctx.restore();
}

function drawBackNameAndNumber(
  ctx: CanvasRenderingContext2D,
  backName: string,
  backNumber: string,
  colors: { fill: string; outline: string; inlineAccent: string },
  fontStyle: FontStyle,
  numberFontStyle: NumberFontStyle,
  nameProgress: number,
  numProgress: number,
  showCaret: boolean
) {
  const spec = getFontSpec(fontStyle);
  const numSpec = getNumberFontSpec(numberFontStyle, fontStyle);
  const rawName = (backName || 'CLUBE').trim().slice(0, 24);
  const cleanName = spec.titleCase ? toStreetTitleCase(rawName) : rawName.toUpperCase();
  const cleanNum = (backNumber || '10').slice(0, 2);

  if (nameProgress > 0.01 || showCaret) {
    const fullLines = splitKitLines(cleanName, 14);
    const totalChars = cleanName.length;
    const visibleLen =
      nameProgress >= 0.985
        ? totalChars
        : Math.min(totalChars, Math.floor(nameProgress * totalChars));

    ctx.save();
    const maxWidth = 212;
    const longestLine = fullLines.reduce((a, b) => (a.length >= b.length ? a : b), '');
    const baseSize = Math.round((fullLines.length > 1 ? 22 : 27) * spec.backNameScale);
    const nameSize = fitFontSize(ctx, longestLine, baseSize, 16, maxWidth, spec);
    ctx.font = `${spec.style} ${spec.weight} ${nameSize}px ${spec.family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const lineHeight = nameSize * 1.1;
    const startY = fullLines.length > 1 ? -126 : -118;
    const outlineW = nameSize < 20 ? 3.6 : 4.6;
    let remaining = visibleLen;
    let caretX = 0;
    let caretY = startY;

    fullLines.forEach((line, idx) => {
      const ly = startY + idx * lineHeight;
      const shownCount = Math.min(line.length, Math.max(0, remaining));
      const shown = shownCount > 0 ? line.slice(0, shownCount) : '';
      remaining = Math.max(0, remaining - line.length - 1);

      if (shownCount > 0) {
        if (spec.backArchRadius) {
          const pos = renderArchedKitLine(
            ctx,
            line,
            shownCount,
            0,
            ly,
            spec.backArchRadius + idx * 50,
            fontStyle,
            colors,
            outlineW
          );
          caretX = pos.caretX + 3;
          caretY = pos.caretY;
        } else {
          renderStyledKitText(
            ctx,
            shown,
            0,
            ly,
            fontStyle,
            colors.fill,
            colors.outline,
            colors.inlineAccent,
            outlineW
          );
          caretX = ctx.measureText(shown).width / 2 + 4;
          caretY = ly;
        }
      }
    });

    if (showCaret) {
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(caretX, caretY - nameSize * 0.46, 2.8, nameSize * 0.92);
    }
    ctx.restore();
  }

  if (numProgress > 0.01) {
    const scaleBounce = 0.8 + 0.2 * easeOutBack(numProgress);
    ctx.save();
    ctx.translate(0, 8);
    ctx.scale(scaleBounce * numSpec.scaleX, scaleBounce * numSpec.scaleY);
    ctx.globalAlpha = clamp01(numProgress * 1.5);
    ctx.font = `${numSpec.style} ${numSpec.weight} ${numSpec.size}px ${numSpec.family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    if (numSpec.dropShadow) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 15, 18, 0.32)';
      ctx.fillText(cleanNum, 2.4, 2.8);
      ctx.restore();
    }

    ctx.lineWidth = 6.8;
    ctx.strokeStyle = colors.outline;
    ctx.strokeText(cleanNum, 0, 0);

    ctx.fillStyle = colors.fill;
    ctx.fillText(cleanNum, 0, 0);
    ctx.restore();
  }
}

function drawVectorNodes(
  ctx: CanvasRenderingContext2D,
  progress: number,
  waypoints: Array<[number, number]> = SILHOUETTE_WAYPOINTS
) {
  const count = Math.ceil((waypoints.length - 1) * clamp01(progress));
  ctx.save();
  for (let i = 0; i < count; i++) {
    const [x, y] = waypoints[i];
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 2;
    ctx.fillRect(x - 4.5, y - 4.5, 9, 9);
    ctx.strokeRect(x - 4.5, y - 4.5, 9, 9);
  }
  ctx.restore();
}

export function drawJerseyFlatSketch(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  opts: DrawJerseyOptions
) {
  const {
    view,
    cx,
    cy,
    scale,
    outlineProgress,
    collarProgress,
    baseFillProgress,
    panelFillProgress,
    lateralDrawProgress,
    patternProgress,
    detailProgress,
    crestProgress,
    frontTypeProgress,
    backNameProgress,
    backNumberProgress,
    showFrontCaret,
    showBackCaret,
    showNodes,
    showGuides,
  } = opts;

  const club = getClubById(concept.clubId);
  const proTemplateId = isProTemplate(concept.templateId) ? concept.templateId : null;
  const proMeta = getProTemplateMeta(concept.templateId);
  const traceActiveSilhouette = (c: CanvasRenderingContext2D) => {
    if (proTemplateId) {
      traceProTemplateSilhouette(c);
    } else {
      traceJerseySilhouette(c);
    }
  };

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  if (showGuides) {
    ctx.save();
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.28)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(0, -242);
    ctx.lineTo(0, 242);
    ctx.moveTo(-266, -18);
    ctx.lineTo(266, -18);
    ctx.stroke();
    ctx.restore();
  }

  // Realistic 3-layer studio flat-lay drop shadow (soft ambient + directional cast + crisp table contact)
  // Makes the jersey look physically laid out on the off-white studio surface
  if (baseFillProgress > 0.25) {
    const shadowAlpha = easeOutCubic(clamp01((baseFillProgress - 0.25) / 0.75));

    // Layer 1: Broad soft ambient studio shadow
    ctx.save();
    ctx.shadowColor = 'rgba(18, 18, 22, 0.16)';
    ctx.shadowBlur = 42;
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 22;
    traceActiveSilhouette(ctx);
    ctx.fillStyle = concept.palette.primary;
    ctx.globalAlpha = shadowAlpha;
    ctx.fill();
    ctx.restore();

    // Layer 2: Mid-range directional flat-lay depth shadow
    ctx.save();
    ctx.shadowColor = 'rgba(16, 16, 20, 0.14)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 10;
    traceActiveSilhouette(ctx);
    ctx.fillStyle = concept.palette.primary;
    ctx.globalAlpha = shadowAlpha;
    ctx.fill();
    ctx.restore();

    // Layer 3: Subtle crisp fabric-to-paper contact shadow
    ctx.save();
    ctx.shadowColor = 'rgba(12, 12, 16, 0.12)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 3;
    traceActiveSilhouette(ctx);
    ctx.fillStyle = concept.palette.primary;
    ctx.globalAlpha = shadowAlpha;
    ctx.fill();
    ctx.restore();
  }

  // Base torso/garment fill (radial bloom from drop point!)
  if (baseFillProgress > 0.01) {
    ctx.save();
    traceActiveSilhouette(ctx);
    ctx.clip();
    const r = 420 * easeOutCubic(baseFillProgress);
    ctx.fillStyle = concept.palette.primary;
    ctx.beginPath();
    ctx.arc(0, 10, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (proTemplateId) {
    // Official pro template pipeline: unaltered brand panels, sleeves, cuffs, back hem lip & stitching
    drawPatternLayer(ctx, concept, patternProgress, true);
    drawProTemplatePanelsAndSeams(
      ctx,
      concept,
      proTemplateId,
      view,
      panelFillProgress,
      lateralDrawProgress
    );
    drawProTemplateFrontBackHemLip(ctx, concept, view, baseFillProgress);
    drawFabricFoldsAndShading(ctx, concept, view, baseFillProgress, true);
    drawProTemplateStitching(ctx, concept, proTemplateId, view, outlineProgress, baseFillProgress);
  } else {
    // Custom atelier pipeline
    if (concept.panelStyle !== 'raglan-arch' || concept.patternStyle === 'custom-upload') {
      drawPatternLayer(ctx, concept, patternProgress, false);
    }

    drawPanelCutLayer(ctx, concept, view, panelFillProgress, lateralDrawProgress);
    drawDetailLayer(ctx, concept, view, detailProgress);
    drawSleeveCuffStripes(ctx, concept, Math.max(panelFillProgress, collarProgress * 0.6));
    drawFabricFoldsAndShading(ctx, concept, view, baseFillProgress, false);

    // Tailored double-needle stitching on bottom hem AND sleeve cuffs + authentic woven hem jock-tag
    if (outlineProgress > 0.85) {
      ctx.save();
      traceJerseySilhouette(ctx);
      ctx.clip();

      const stitchColor =
        hexLuminance(concept.palette.primary) < 0.12
          ? 'rgba(255, 255, 255, 0.24)'
          : 'rgba(20, 20, 24, 0.52)';
      ctx.strokeStyle = stitchColor;
      ctx.lineWidth = 1.35;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(-142, 203.5);
      ctx.lineTo(142, 203.5);
      ctx.moveTo(-142, 208);
      ctx.lineTo(142, 208);
      ctx.stroke();

      ctx.strokeStyle =
        hexLuminance(concept.palette.collar) < 0.14
          ? 'rgba(255, 255, 255, 0.22)'
          : 'rgba(20, 20, 24, 0.38)';
      ctx.lineWidth = 1.15;
      ctx.setLineDash([3.5, 2.8]);
      for (const dir of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(dir * 238, -96);
        ctx.lineTo(dir * 194, 4);
        ctx.moveTo(dir * 234, -98);
        ctx.lineTo(dir * 190, 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      if (view === 'front' && baseFillProgress > 0.7) {
        const tagX = 100;
        const tagY = 183;
        const tagW = 28;
        const tagH = 12;
        const tagBg =
          concept.kitEdition === 'all-black'
            ? '#1F1F24'
            : concept.kitEdition === 'all-white'
              ? '#ECEBE5'
              : '#161619';
        const tagBorder =
          concept.kitEdition === 'all-black'
            ? '#4A4A54'
            : concept.kitEdition === 'all-white'
              ? '#B5B2A8'
              : '#D6A83A';
        ctx.globalAlpha = clamp01((baseFillProgress - 0.7) / 0.3) * 0.92;
        ctx.fillStyle = tagBg;
        ctx.beginPath();
        ctx.roundRect(tagX, tagY, tagW, tagH, 2.2);
        ctx.fill();
        ctx.strokeStyle = tagBorder;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.fillStyle = tagBorder;
        ctx.fillRect(tagX + 4, tagY + 4, 5, 4);
        ctx.fillRect(tagX + 11.5, tagY + 4.4, 12, 1.3);
        ctx.fillRect(tagX + 11.5, tagY + 7.1, 8.5, 1.2);
      }

      ctx.restore();
    }
  }

  // Crisp 2D Technical Vector Silhouette Outline drawn BEFORE collar so the neck curve never slices through the collar!
  if (outlineProgress > 0.005) {
    ctx.save();
    traceActiveSilhouette(ctx);
    const perimeter = 2120;
    const drawn = perimeter * clamp01(outlineProgress);
    ctx.strokeStyle = '#151518';
    ctx.lineWidth = proTemplateId ? 2.4 : 2.6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (outlineProgress < 0.995) {
      ctx.setLineDash([drawn, perimeter]);
    }
    ctx.stroke();
    ctx.restore();
  }

  // High-craft pro collar sits cleanly ON TOP of the neck opening with exact bespoke cutout
  if (proTemplateId) {
    drawProTemplateCollar(ctx, concept, proTemplateId, view, collarProgress);
  } else {
    drawProCollar(ctx, concept, view, collarProgress);
  }

  const isCenterCrest = concept.crestPosition === 'center';
  const isDeepCenterCollar =
    isCenterCrest &&
    (proTemplateId
      ? Boolean(proMeta?.isPoloCollar || proTemplateId === 'nike-t90')
      : concept.collarStyle === 'polo-placket');
  const crestY = isCenterCrest ? (isDeepCenterCollar ? -50 : -68) : -94;
  const crestBaseSize = isCenterCrest ? (isDeepCenterCollar ? 46 : 48) : proTemplateId ? 50 : 54;
  const frontTextY = isCenterCrest ? (isDeepCenterCollar ? 22 : 10) : -6;
  const chestSideX = proTemplateId ? 54 : 62;

  // Multi-background contrast resolver: NEVER lets text or supplier logo share stripe/sash colors!
  const textColors = resolveTextColors(concept);

  // Official Club Crest + Manto Lab Supplier Logo on Front
  if (view === 'front' && crestProgress > 0.01) {
    const crestX = isCenterCrest ? 0 : chestSideX;
    const pop = 0.72 + 0.28 * easeOutBack(crestProgress);

    const supplierFill =
      concept.kitEdition === 'all-black'
        ? '#71717A'
        : concept.kitEdition === 'all-white'
          ? '#8E8C84'
          : concept.crestColorMode === 'gold'
            ? '#E6B926'
            : textColors.fill;
    const supplierOutline =
      concept.kitEdition === 'all-black'
        ? '#09090B'
        : concept.kitEdition === 'all-white'
          ? '#FFFFFF'
          : textColors.outline;

    ctx.save();
    ctx.globalAlpha = clamp01(crestProgress * 1.6);

    // Manto Lab Supplier Mark:
    // - Club crest on left chest (+chestSideX) -> Supplier on right chest (-chestSideX) symmetrically
    // - Club crest centered (0) -> Supplier centered cleanly ABOVE the club crest
    if (isCenterCrest) {
      const supplierY = isDeepCenterCollar ? -92 : -112;
      const supplierMaxW = (isDeepCenterCollar ? 40 : 44) * pop;
      const supplierMaxH = (isDeepCenterCollar ? 20 : 22) * pop;
      drawSupplierLogo(ctx, 0, supplierY, supplierMaxW, supplierMaxH, supplierFill, supplierOutline);
    } else {
      drawSupplierLogo(ctx, -chestSideX, crestY, 48 * pop, 26 * pop, supplierFill, supplierOutline);
    }

    drawClubCrest(
      ctx,
      club,
      crestX,
      crestY,
      crestBaseSize * pop,
      concept.crestColorMode,
      concept.palette.accent
    );
    ctx.restore();
  }

  const fontStyle = concept.fontStyle ?? 'retro-arch-serif';
  const numberFontStyle: NumberFontStyle = concept.numberFontStyle ?? 'auto';

  if (view === 'front') {
    drawChestSponsorText(
      ctx,
      concept.chestWordmark,
      textColors,
      fontStyle,
      frontTextY,
      frontTypeProgress,
      showFrontCaret
    );
  } else {
    drawBackNameAndNumber(
      ctx,
      concept.backName,
      concept.backNumber,
      textColors,
      fontStyle,
      numberFontStyle,
      backNameProgress,
      backNumberProgress,
      showBackCaret
    );
  }

  if (showNodes) {
    drawVectorNodes(
      ctx,
      outlineProgress,
      proTemplateId ? PRO_TEMPLATE_WAYPOINTS : SILHOUETTE_WAYPOINTS
    );
  }

  ctx.restore();
}

// CorelDRAW UI layout constants (shared between chrome drawing and causal cursor math!)
const SWATCH_DOCK_X = CANVAS_WIDTH - 48;
const SWATCH_DOCK_Y0 = 266;
const SWATCH_STEP_Y = 62;
const ASSET_DOCK_X = 76;
const PATTERN_TILE_Y = 588;
const CREST_TILE_Y = 668;

function drawCorelChrome(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  cursor: CursorState,
  chromeAlpha: number,
  timeSec: number
) {
  if (chromeAlpha <= 0.01) return;
  const club = getClubById(concept.clubId);

  ctx.save();
  ctx.globalAlpha = chromeAlpha;

  // Top software title bar
  ctx.fillStyle = '#18181B';
  ctx.fillRect(0, 0, CANVAS_WIDTH, 114);
  ctx.fillStyle = '#27272A';
  ctx.fillRect(0, 114, CANVAS_WIDTH, 2);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`MOLDE_2D_${concept.clubName.toUpperCase().replace(/\s+/g, '_')}.CDR`, 38, 44);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText(
    `1080 × 1920 px   ·   X: ${Math.round(cursor.x)}   Y: ${Math.round(cursor.y)}   ·   ${timeSec.toFixed(1)}s`,
    38,
    82
  );

  // Top Ruler
  ctx.fillStyle = '#ECEAE4';
  ctx.fillRect(0, 116, CANVAS_WIDTH, 32);
  ctx.strokeStyle = '#9E9B92';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 148);
  ctx.lineTo(CANVAS_WIDTH, 148);
  ctx.stroke();

  ctx.fillStyle = '#57554E';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  for (let x = 60; x < CANVAS_WIDTH; x += 30) {
    const major = x % 120 === 0;
    ctx.beginPath();
    ctx.moveTo(x, 148);
    ctx.lineTo(x, major ? 126 : 138);
    ctx.stroke();
    if (major) ctx.fillText(String(x), x + 4, 130);
  }

  // Left Ruler
  ctx.fillStyle = '#ECEAE4';
  ctx.fillRect(0, 148, 32, CANVAS_HEIGHT - 148);
  ctx.beginPath();
  ctx.moveTo(32, 148);
  ctx.lineTo(32, CANVAS_HEIGHT);
  ctx.stroke();
  for (let y = 180; y < CANVAS_HEIGHT; y += 30) {
    const major = y % 120 === 0;
    ctx.beginPath();
    ctx.moveTo(32, y);
    ctx.lineTo(major ? 10 : 22, y);
    ctx.stroke();
  }

  // Left CorelDRAW Tool Rail
  const railX = 44;
  const railY = 232;
  ctx.fillStyle = 'rgba(24, 24, 27, 0.94)';
  ctx.beginPath();
  ctx.roundRect(railX, railY, 64, 296, 14);
  ctx.fill();

  const tools: Array<{ id: CursorState['tool'] }> = [
    { id: 'select' },
    { id: 'pen' },
    { id: 'fill' },
    { id: 'type' },
  ];

  tools.forEach((tool, idx) => {
    const ty = railY + 18 + idx * 68;
    const isActive = tool.id === cursor.tool;
    if (isActive) {
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.roundRect(railX + 9, ty, 46, 48, 10);
      ctx.fill();
    }
    ctx.strokeStyle = isActive ? '#FFFFFF' : '#A1A1AA';
    ctx.fillStyle = isActive ? '#FFFFFF' : '#A1A1AA';
    ctx.lineWidth = 2.4;

    const icx = railX + 32;
    const icy = ty + 24;
    if (tool.id === 'select') {
      ctx.beginPath();
      ctx.moveTo(icx - 7, icy - 12);
      ctx.lineTo(icx - 7, icy + 10);
      ctx.lineTo(icx, icy + 4);
      ctx.lineTo(icx + 8, icy + 12);
      ctx.lineTo(icx + 11, icy + 9);
      ctx.lineTo(icx + 3, icy + 1);
      ctx.lineTo(icx + 10, icy + 1);
      ctx.closePath();
      ctx.stroke();
    } else if (tool.id === 'pen') {
      ctx.beginPath();
      ctx.moveTo(icx, icy - 13);
      ctx.lineTo(icx + 10, icy + 4);
      ctx.lineTo(icx, icy + 13);
      ctx.lineTo(icx - 10, icy + 4);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(icx, icy + 1, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool.id === 'fill') {
      ctx.beginPath();
      ctx.moveTo(icx, icy - 13);
      ctx.quadraticCurveTo(icx + 12, icy + 3, icx, icy + 13);
      ctx.quadraticCurveTo(icx - 12, icy + 3, icx, icy - 13);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.font = '700 24px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('A', icx, icy + 1);
    }
  });

  // Left Asset Dock (Pattern Swatch Tile + Official Club Crest Tile that the cursor actually drags from!)
  ctx.fillStyle = 'rgba(24, 24, 27, 0.94)';
  ctx.beginPath();
  ctx.roundRect(railX, 550, 64, 162, 14);
  ctx.fill();

  // Pattern Library Tile
  ctx.fillStyle = '#27272A';
  ctx.beginPath();
  ctx.roundRect(railX + 9, PATTERN_TILE_Y - 24, 46, 48, 9);
  ctx.fill();
  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 2.4;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(ASSET_DOCK_X + i * 9, PATTERN_TILE_Y - 14);
    ctx.lineTo(ASSET_DOCK_X + i * 9, PATTERN_TILE_Y + 14);
    ctx.stroke();
  }

  // Official Crest Tile
  ctx.fillStyle = '#27272A';
  ctx.beginPath();
  ctx.roundRect(railX + 9, CREST_TILE_Y - 24, 46, 48, 9);
  ctx.fill();
  drawClubCrest(
    ctx,
    club,
    ASSET_DOCK_X,
    CREST_TILE_Y,
    34,
    concept.crestColorMode,
    concept.palette.accent
  );

  // Right CorelDRAW Color Swatch Dock
  const swatches = [
    concept.palette.primary,
    concept.palette.secondary,
    concept.palette.accent,
    concept.palette.trim,
    concept.palette.collar,
    '#151518',
  ];
  ctx.fillStyle = 'rgba(24, 24, 27, 0.94)';
  ctx.beginPath();
  ctx.roundRect(SWATCH_DOCK_X - 32, SWATCH_DOCK_Y0 - 34, 64, swatches.length * SWATCH_STEP_Y + 24, 14);
  ctx.fill();

  swatches.forEach((hex, idx) => {
    const sy = SWATCH_DOCK_Y0 + idx * SWATCH_STEP_Y;
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.roundRect(SWATCH_DOCK_X - 21, sy - 21, 42, 42, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Dragged visual element attached to cursor (Swatch Chip, Pattern Card, or Official Club Crest!)
  if (cursor.draggedSwatchColor) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = cursor.draggedSwatchColor;
    ctx.beginPath();
    ctx.roundRect(cursor.x + 18, cursor.y + 16, 48, 48, 10);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  } else if (cursor.draggedPatternLabel) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(24,24,27,0.92)';
    ctx.beginPath();
    ctx.roundRect(cursor.x + 18, cursor.y + 14, 152, 44, 10);
    ctx.fill();
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cursor.draggedPatternLabel, cursor.x + 32, cursor.y + 36);
    ctx.restore();
  } else if (cursor.draggedCrest) {
    ctx.save();
    ctx.globalAlpha = 0.92;
    drawClubCrest(
      ctx,
      club,
      cursor.x + 28,
      cursor.y + 28,
      54,
      concept.crestColorMode,
      concept.palette.accent
    );
    ctx.restore();
  }

  // Click / Drop Ripple ONLY when a real click happens
  if (cursor.ripple > 0.01) {
    ctx.save();
    ctx.strokeStyle = `rgba(37, 99, 235, ${1 - cursor.ripple})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cursor.x, cursor.y, 10 + cursor.ripple * 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp Tool-Aware Mouse Cursor
  ctx.save();
  ctx.translate(cursor.x, cursor.y);
  const pressScale = cursor.pressing ? 0.9 : 1;
  ctx.scale(pressScale, pressScale);

  if (cursor.tool === 'pen') {
    // Precision Pen Nib Cursor
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#111113';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14, 22);
    ctx.lineTo(6, 36);
    ctx.lineTo(-6, 36);
    ctx.lineTo(-14, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2563EB';
    ctx.beginPath();
    ctx.arc(0, 18, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (cursor.tool === 'type') {
    // I-Beam Text Cursor
    ctx.strokeStyle = '#111113';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-10, -16);
    ctx.lineTo(10, -16);
    ctx.moveTo(0, -16);
    ctx.lineTo(0, 16);
    ctx.moveTo(-10, 16);
    ctx.lineTo(10, 16);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else {
    // Crisp Arrow Pointer
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#111113';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 34);
    ctx.lineTo(9, 25);
    ctx.lineTo(18, 38);
    ctx.lineTo(24, 34);
    ctx.lineTo(15, 22);
    ctx.lineTo(26, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  lines.forEach((line, idx) => {
    ctx.fillText(line, x, y + idx * lineHeight);
  });
}

function drawStageSubtitleOverlay(
  ctx: CanvasRenderingContext2D,
  stepIndex: string,
  title: string,
  detail: string,
  alpha: number,
  slideY: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(0, slideY);

  const cardX = 64;
  const cardY = 1490;
  const cardW = CANVAS_WIDTH - 128;
  const cardH = 210;

  ctx.fillStyle = 'rgba(17, 17, 19, 0.92)';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 22);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#93C5FD';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(stepIndex, cardX + 34, cardY + 26);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 36px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillText(title, cardX + 34, cardY + 64, cardW - 68);

  ctx.fillStyle = '#D4D4D8';
  ctx.font = '400 25px "Plus Jakarta Sans", system-ui, sans-serif';
  drawWrappedText(ctx, detail, cardX + 34, cardY + 118, cardW - 68, 33);

  ctx.restore();
}

function computeClickRipple(t: number, clickTimes: number[]): number {
  for (const ct of clickTimes) {
    const dt = t - ct;
    if (dt >= 0 && dt < 0.28) {
      return dt / 0.28;
    }
  }
  return 0;
}

/**
 * Renders any frame t ∈ [0, 19.0] of the 1080×1920 9:16 vertical creation video
 * with 100% causal mouse choreography (color swatch drag-and-drop, lateral path drawing,
 * crest drag-and-drop, and live character-by-character typing front & back).
 */
const STUDIO_OFFWHITE_BG = '#ECEBE6';
const STUDIO_OFFWHITE_ALLWHITE_BG = '#E5E3DC';

function getStudioBoardBackground(concept: JerseyConcept): string {
  return concept.kitEdition === 'all-white' ? STUDIO_OFFWHITE_ALLWHITE_BG : STUDIO_OFFWHITE_BG;
}

export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  timeSec: number
) {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const t = mapDisplayTimeToAnimTime(Math.max(0, timeSec));
  const club = getClubById(concept.clubId);

  const boardBg = getStudioBoardBackground(concept);
  ctx.fillStyle = boardBg;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Subtle architectural drafting grid (fades away cleanly on Final Reveal)
  const gridAlpha = t < 14.4 ? 0.22 : Math.max(0, 0.22 * (1 - (t - 14.4) / 0.7));
  if (gridAlpha > 0.005) {
    ctx.save();
    ctx.strokeStyle = `rgba(20, 20, 24, ${gridAlpha * 0.35})`;
    ctx.lineWidth = 1;
    for (let x = 60; x < CANVAS_WIDTH; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 148);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = 180; y < CANVAS_HEIGHT; y += 60) {
      ctx.beginPath();
      ctx.moveTo(32, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ===================== STAGE 1 (0.0s - 2.5s): NARRATIVE HOOK & CLUB REVEAL =====================
  if (t < 2.5) {
    const exitProgress = t > 2.05 ? easeInOutCubic((t - 2.05) / 0.45) : 0;

    ctx.save();
    ctx.translate(0, -exitProgress * CANVAS_HEIGHT);

    ctx.fillStyle = '#111113';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle club color architectural edge bands
    const bandColors = [concept.palette.primary, concept.palette.secondary, concept.palette.accent];
    bandColors.forEach((col, i) => {
      const barP = easeOutCubic(clamp01((t - i * 0.08) / 0.45));
      ctx.fillStyle = col;
      ctx.fillRect(CANVAS_WIDTH - 46 + i * 16, 0, 16, CANVAS_HEIGHT * barP);
    });

    // Kicker
    ctx.save();
    ctx.globalAlpha = easeOutCubic(clamp01(t / 0.3));
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 25px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `SORTEIO DO DIA  ·  ${concept.division.toUpperCase()}  ·  MOLDE 2D`,
      CANVAS_WIDTH / 2,
      430
    );
    ctx.restore();

    // Exact narrative hook
    const hookP = easeOutCubic(clamp01((t - 0.1) / 0.5));
    ctx.save();
    ctx.globalAlpha = hookP;
    ctx.translate(0, (1 - hookP) * 40);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 70px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    drawWrappedText(
      ctx,
      'Como seriam as camisas dos times se fossem feitas por mim?',
      CANVAS_WIDTH / 2,
      510,
      900,
      86
    );
    ctx.restore();

    // Club Reveal + Official Crest
    if (t >= 0.95) {
      const clubP = easeOutBack(clamp01((t - 0.95) / 0.42));
      ctx.save();
      ctx.translate(CANVAS_WIDTH / 2, 1140);
      ctx.scale(0.86 + 0.14 * clubP, 0.86 + 0.14 * clubP);
      ctx.globalAlpha = clamp01((t - 0.95) / 0.25);

      drawClubCrest(ctx, club, 0, -175, 130, concept.crestColorMode, concept.palette.accent);

      ctx.fillStyle = concept.palette.primary;
      ctx.fillRect(-320, -82, 640, 10);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 88px "Bricolage Grotesque", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(concept.clubName.toUpperCase(), 0, -4, 860);

      ctx.fillStyle = '#D4D4D8';
      ctx.font = '500 32px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(concept.conceptTitle, 0, 74, 840);
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  // ===================== STAGES 2, 3, 4 & 5: CAUSAL CORELDRAW WORKFLOW + FINAL REVEAL =====================
  const isStage2 = t >= 2.5 && t < 6.0; // Silhouette, Collar & Lateral Seam Blueprint
  const isStage3 = t >= 6.0 && t < 10.2; // Swatch Drag -> Fill, Secondary Drag -> Panels, Pattern Drag
  const isStage4 = t >= 10.2 && t < 14.4; // Crest Drag & Drop, Front Typing, Back Name & Number Typing
  const isStage5 = t >= 14.4; // Clean Final Reveal Showcase

  // Exact workspace coordinates of Front & Back jerseys during CorelDRAW stages
  const revealBlend = isStage5 ? easeInOutCubic(clamp01((t - 14.4) / 0.85)) : 0;

  const frontX = lerp(540, 392, revealBlend);
  const frontY = lerp(540, 680, revealBlend);
  const frontScale = lerp(1.18, 1.24, revealBlend);

  const backX = lerp(540, 688, revealBlend);
  const backY = lerp(1110, 1215, revealBlend);
  const backScale = lerp(1.18, 1.24, revealBlend);

  // Causal progression curves strictly tied to when the mouse performs each action!
  const frontOutlineProgress = clamp01((t - 2.55) / 1.7); // 2.55 -> 4.25
  const backOutlineProgress = clamp01((t - 4.32) / 0.95); // 4.32 -> 5.27
  const collarProgress = clamp01((t - 4.55) / 0.75); // 4.55 -> 5.30
  const lateralDrawProgress = clamp01((t - 5.35) / 0.6); // 5.35 -> 5.95

  // Base fill ONLY triggers AFTER cursor drops Primary Swatch at t = 7.05s!
  const baseFillProgress = clamp01((t - 7.04) / 0.34);

  // Secondary panel & sleeve fill ONLY triggers AFTER cursor drops Secondary Swatch at t = 8.42s!
  const panelFillProgress = clamp01((t - 8.41) / 0.36);

  // Pattern & structural detail ONLY trigger as cursor sweeps/drops at t = 9.05s..9.95s!
  const patternProgress = clamp01((t - 9.05) / 0.85);
  const detailProgress = clamp01((t - 9.35) / 0.65);

  // Official Club Crest ONLY appears when cursor drops it onto the chest at t = 11.18s!
  const crestProgress = clamp01((t - 11.16) / 0.28);

  // Front Sponsor Wordmark types letter-by-letter from t = 11.72s -> 12.78s!
  const frontTypeProgress = clamp01((t - 11.72) / 1.06);
  const showFrontCaret = t >= 11.58 && t <= 12.88;

  // Back Player/Club Name types letter-by-letter from t = 13.20s -> 13.92s!
  const backNameProgress = clamp01((t - 13.2) / 0.72);
  const showBackCaret = t >= 13.08 && t <= 14.0;

  // Back Number stamps at t = 14.04s -> 14.32s!
  const backNumberProgress = clamp01((t - 14.04) / 0.28);

  // Compute exact causal mouse cursor position, active tool, and dragged object!
  const clickTimes = [2.56, 3.05, 3.55, 4.05, 4.42, 4.95, 5.42, 5.82, 6.22, 7.05, 7.58, 8.42, 8.95, 9.85, 10.4, 11.18, 11.58, 13.08];
  const cursor: CursorState = {
    x: 540,
    y: 540,
    tool: 'pen',
    pressing: false,
    ripple: computeClickRipple(t, clickTimes),
  };

  const activeWaypoints = isProTemplate(concept.templateId)
    ? PRO_TEMPLATE_WAYPOINTS
    : SILHOUETTE_WAYPOINTS;

  if (t < 4.28) {
    // Pen Tool physically traces the Front silhouette path!
    cursor.tool = 'pen';
    const pt = samplePolylinePoint(activeWaypoints, frontOutlineProgress);
    cursor.x = frontX + pt.x * frontScale;
    cursor.y = frontY + pt.y * frontScale;
  } else if (t < 5.32) {
    // Pen Tool traces the Back silhouette path!
    cursor.tool = 'pen';
    const pt = samplePolylinePoint(activeWaypoints, backOutlineProgress);
    cursor.x = backX + pt.x * backScale;
    cursor.y = backY + pt.y * backScale;
  } else if (t < 6.0) {
    // Pen Tool draws the lateral curved side-seam details on Front!
    cursor.tool = 'pen';
    const lp = clamp01((t - 5.35) / 0.6);
    if (lp < 0.5) {
      const f = lp * 2;
      cursor.x = frontX - lerp(142, 116, Math.sin(f * Math.PI)) * frontScale;
      cursor.y = frontY + lerp(-18, 210, f) * frontScale;
    } else {
      const f = (lp - 0.5) * 2;
      cursor.x = frontX + lerp(142, 116, Math.sin(f * Math.PI)) * frontScale;
      cursor.y = frontY + lerp(-18, 210, f) * frontScale;
    }
  } else if (t < 7.35) {
    // Color Picker Drag #1: Move to Primary Swatch -> Press -> Drag Swatch Chip -> Drop onto Torso!
    cursor.tool = 'fill';
    const sx = SWATCH_DOCK_X;
    const sy = SWATCH_DOCK_Y0;
    const tx = frontX;
    const ty = frontY + 20;
    if (t < 6.22) {
      const p = easeInOutCubic((t - 6.0) / 0.22);
      cursor.x = lerp(frontX + 135, sx, p);
      cursor.y = lerp(frontY + 210, sy, p);
    } else if (t < 7.05) {
      const p = easeInOutCubic((t - 6.22) / 0.83);
      cursor.x = lerp(sx, tx, p);
      cursor.y = lerp(sy, ty, p);
      cursor.pressing = true;
      cursor.draggedSwatchColor = concept.palette.primary;
    } else {
      cursor.x = tx;
      cursor.y = ty;
    }
  } else if (t < 8.75) {
    // Color Picker Drag #2: Move to Secondary Swatch -> Press -> Drag Swatch Chip -> Drop onto Sleeves/Sides!
    cursor.tool = 'fill';
    const sx = SWATCH_DOCK_X;
    const sy = SWATCH_DOCK_Y0 + SWATCH_STEP_Y;
    const tx = frontX + 152;
    const ty = frontY - 45;
    if (t < 7.58) {
      const p = easeInOutCubic((t - 7.35) / 0.23);
      cursor.x = lerp(frontX, sx, p);
      cursor.y = lerp(frontY + 20, sy, p);
    } else if (t < 8.42) {
      const p = easeInOutCubic((t - 7.58) / 0.84);
      cursor.x = lerp(sx, tx, p);
      cursor.y = lerp(sy, ty, p);
      cursor.pressing = true;
      cursor.draggedSwatchColor = concept.palette.secondary;
    } else {
      cursor.x = tx;
      cursor.y = ty;
    }
  } else if (t < 10.2) {
    // Drag Stripes / Jacquard Pattern from Left Library Dock and sweep across torso!
    cursor.tool = 'select';
    const sx = ASSET_DOCK_X;
    const sy = PATTERN_TILE_Y;
    if (t < 8.95) {
      const p = easeInOutCubic((t - 8.75) / 0.2);
      cursor.x = lerp(frontX + 152, sx, p);
      cursor.y = lerp(frontY - 45, sy, p);
    } else if (t < 9.85) {
      const p = easeInOutCubic((t - 8.95) / 0.9);
      cursor.x = lerp(sx, frontX + 140, p);
      cursor.y = lerp(sy, frontY + 40, p);
      cursor.pressing = true;
      const patternDragLabels: Record<JerseyConcept['patternStyle'], string> = {
        'solid-clean': 'Recorte Lateral',
        'santa-cruz-coral-hoops': 'Faixas Cobra Coral',
        'sao-paulo-tricolor-band': 'Faixa Tricolor SP',
        'boca-chest-band': 'Faixa Central Boca',
        'ajax-center-pillar': 'Faixa Central Ajax',
        'psg-hechter-stripe': 'Faixa Hechter PSG',
        'river-sash-bold': 'Faixa Diagonal',
        'sampdoria-quad-band': 'Faixa Quádrupla',
        'celtic-thick-hoops': 'Faixas Largas',
        'checkered-croatia': 'Xadrez Clássico',
        'chevron-v-chest': 'V no Peito',
        'quarters-harlequin': 'Esquartelada 4x',
        'argyle-retro-90s': 'Losangos 90s',
        'sunburst-rays': 'Raios Radiais',
        'chest-horizontal-band': 'Faixa Horizontal',
        'vertical-pinstripes': 'Risca de Giz',
        'bold-vertical-stripes': 'Listras 2D',
        'double-pinstripe-pro': 'Listras Duplas',
        'horizontal-hoops': 'Faixas 2D',
        'diagonal-sash': 'Faixa Diagonal',
        'diagonal-sash-reverse': 'Faixa Invertida',
        'gradient-fade': 'Degradê Pro',
        'halftone-band': 'Halftone Pro',
        'half-and-half': 'Bipartida 50/50',
        'jacquard-weave': 'Trama Jacquard',
        'honeycomb-hoops': 'Colmeia Hex',
        'azulejo-mosaic': 'Mosaico Tonal',
        'zigzag-pinstripes': 'Listras Zigue-Zague',
        'broken-brush-stripes': 'Pinceladas Quebradas',
        'halftone-fade-stripes': 'Listras Halftone',
        'brush-fur-stripes': 'Pincelada Feroz',
        'custom-upload': 'Padronagem Externa',
      };
      cursor.draggedPatternLabel = patternDragLabels[concept.patternStyle] ?? 'Padronagem 2D';
    } else {
      cursor.x = frontX + 140;
      cursor.y = frontY + 40;
    }
  } else if (t < 11.45) {
    // Drag Official Club Crest from Left Asset Dock directly onto Left or Center Chest!
    cursor.tool = 'select';
    const sx = ASSET_DOCK_X;
    const sy = CREST_TILE_Y;
    const isCenterCrest = concept.crestPosition === 'center';
    const proMeta = getProTemplateMeta(concept.templateId);
    const isPro = isProTemplate(concept.templateId);
    const isDeepCenterCollar =
      isCenterCrest &&
      (isPro
        ? Boolean(proMeta?.isPoloCollar || concept.templateId === 'nike-t90')
        : concept.collarStyle === 'polo-placket');
    const crestOffsetY = isCenterCrest ? (isDeepCenterCollar ? -50 : -68) : -94;
    const targetChestX = frontX + (isCenterCrest ? 0 : isPro ? 54 : 62) * frontScale;
    const targetChestY = frontY + crestOffsetY * frontScale;
    if (t < 10.4) {
      const p = easeInOutCubic((t - 10.2) / 0.2);
      cursor.x = lerp(frontX + 140, sx, p);
      cursor.y = lerp(frontY + 40, sy, p);
    } else if (t < 11.18) {
      const p = easeInOutCubic((t - 10.4) / 0.78);
      cursor.x = lerp(sx, targetChestX, p);
      cursor.y = lerp(sy, targetChestY, p);
      cursor.pressing = true;
      cursor.draggedCrest = true;
    } else {
      cursor.x = targetChestX;
      cursor.y = targetChestY;
    }
  } else if (t < 12.95) {
    // Type Tool on Front Belly Sponsor Wordmark!
    cursor.tool = 'type';
    const isCenterCrest = concept.crestPosition === 'center';
    const proMeta = getProTemplateMeta(concept.templateId);
    const isPro = isProTemplate(concept.templateId);
    const isDeepCenterCollar =
      isCenterCrest &&
      (isPro
        ? Boolean(proMeta?.isPoloCollar || concept.templateId === 'nike-t90')
        : concept.collarStyle === 'polo-placket');
    const frontTextOffsetY = isCenterCrest ? (isDeepCenterCollar ? 22 : 10) : -6;
    const crestOffsetY = isCenterCrest ? (isDeepCenterCollar ? -50 : -68) : -94;
    const targetX = frontX + 120;
    const targetY = frontY + frontTextOffsetY * frontScale;
    if (t < 11.58) {
      const p = easeInOutCubic((t - 11.45) / 0.13);
      const startX = frontX + (isCenterCrest ? 0 : 62) * frontScale;
      const startY = frontY + crestOffsetY * frontScale;
      cursor.x = lerp(startX, frontX, p);
      cursor.y = lerp(startY, targetY, p);
    } else {
      cursor.x = lerp(frontX - 70, targetX, frontTypeProgress);
      cursor.y = targetY;
    }
  } else {
    // Type Tool on Back Name & Athletic Number!
    cursor.tool = 'type';
    const isCenterCrest = concept.crestPosition === 'center';
    const isCenterPlacket = isCenterCrest && concept.collarStyle === 'polo-placket';
    const frontTextOffsetY = isCenterCrest ? (isCenterPlacket ? 22 : 10) : -8;
    const backNameY = backY - 118 * backScale;
    if (t < 13.08) {
      const p = easeInOutCubic((t - 12.95) / 0.13);
      cursor.x = lerp(frontX + 120, backX, p);
      cursor.y = lerp(frontY + frontTextOffsetY * frontScale, backNameY, p);
    } else if (t < 14.0) {
      cursor.x = lerp(backX - 75, backX + 95, backNameProgress);
      cursor.y = backNameY;
    } else {
      cursor.x = backX + 64;
      cursor.y = backY + 8 * backScale;
    }
  }

  // Draw Front & Back Jerseys cleanly in artboard coordinates (no camera offset skewing cursor alignment!)
  if (revealBlend > 0.35) {
    ctx.save();
    ctx.globalAlpha = (revealBlend - 0.35) / 0.65;
    ctx.fillStyle = 'rgba(20, 20, 24, 0.56)';
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('FRENTE · 2D', 100, 404);
    ctx.textAlign = 'right';
    ctx.fillText('COSTAS · 2D', CANVAS_WIDTH - 100, 1510);
    ctx.restore();
  }

  drawJerseyFlatSketch(ctx, concept, {
    view: 'front',
    cx: frontX,
    cy: frontY,
    scale: frontScale,
    outlineProgress: frontOutlineProgress,
    collarProgress,
    baseFillProgress,
    panelFillProgress,
    lateralDrawProgress,
    patternProgress,
    detailProgress,
    crestProgress,
    frontTypeProgress,
    backNameProgress: 0,
    backNumberProgress: 0,
    showFrontCaret,
    showBackCaret: false,
    showNodes: isStage2,
    showGuides: isStage2,
  });

  drawJerseyFlatSketch(ctx, concept, {
    view: 'back',
    cx: backX,
    cy: backY,
    scale: backScale,
    outlineProgress: backOutlineProgress,
    collarProgress,
    baseFillProgress,
    panelFillProgress,
    lateralDrawProgress,
    patternProgress,
    detailProgress,
    crestProgress: 0,
    frontTypeProgress: 0,
    backNameProgress,
    backNumberProgress,
    showFrontCaret: false,
    showBackCaret,
    showNodes: isStage2 && t > 4.32,
    showGuides: isStage2 && t > 4.32,
  });

  // CorelDRAW Software Chrome + Causal Cursor
  const chromeAlpha = isStage5
    ? Math.max(0, 1 - easeOutCubic((t - 14.4) / 0.55))
    : easeOutCubic(clamp01((t - 2.5) / 0.3));

  drawCorelChrome(ctx, concept, cursor, chromeAlpha, t);

  // Contextual Editorial Stage Subtitles
  if (isStage2) {
    const subA = easeOutCubic(clamp01((t - 2.65) / 0.35));
    const cap = concept.stageCaptions[1];
    drawStageSubtitleOverlay(
      ctx,
      '01 · TRAÇADO VETORIAL 2D',
      cap?.headline ?? 'Molde técnico, gola e recortes laterais',
      cap?.detail ?? 'Contorno de precisão frente e costas com gola estruturada.',
      subA,
      (1 - subA) * 24
    );
  } else if (isStage3) {
    const subA = easeOutCubic(clamp01((t - 6.15) / 0.35));
    const cap = concept.stageCaptions[2];
    drawStageSubtitleOverlay(
      ctx,
      '02 · PALETA, RECORTES & PADRONAGEM',
      cap?.headline ?? concept.conceptTitle,
      `${concept.fusion.classico}. ${concept.fusion.atual}.`,
      subA,
      (1 - subA) * 24
    );
  } else if (isStage4) {
    const subA = easeOutCubic(clamp01((t - 10.35) / 0.35));
    const cap = concept.stageCaptions[3];
    drawStageSubtitleOverlay(
      ctx,
      '03 · ESCUDO OFICIAL & TIPOGRAFIA',
      cap?.headline ?? 'Escudo do clube, frente e costas',
      concept.fusion.futurista,
      subA,
      (1 - subA) * 24
    );
  }

  // ===================== STAGE 5 (14.4s - 19.0s): CLEAN FINAL SHOWCASE =====================
  if (isStage5) {
    const p = easeOutCubic(clamp01((t - 14.55) / 0.7));

    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(0, (1 - p) * -24);

    ctx.fillStyle = '#141416';
    ctx.font = '500 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${concept.division.toUpperCase()}  ·  ${concept.kitEdition.toUpperCase()}  ·  MOLDE 2D`,
      76,
      146
    );

    ctx.font = '700 66px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.fillText(concept.clubName.toUpperCase(), 76, 218, 920);

    ctx.fillStyle = '#3F3F46';
    ctx.font = '500 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(concept.conceptTitle, 76, 270, 920);

    const swatchList = [
      concept.palette.primary,
      concept.palette.secondary,
      concept.palette.accent,
      concept.palette.trim,
    ];
    swatchList.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(76 + i * 64, 298, 52, 14);
      ctx.strokeStyle = 'rgba(20,20,24,0.28)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(76 + i * 64, 298, 52, 14);
    });
    ctx.restore();

    // Subtle sheen light sweep
    if (t > 15.2 && t < 16.7) {
      const sp = (t - 15.2) / 1.5;
      const sx = lerp(-300, CANVAS_WIDTH + 300, sp);
      const grad = ctx.createLinearGradient(sx - 160, 0, sx + 160, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 350, CANVAS_WIDTH, 1180);
    }

    // End CTA Card
    const ctaP = easeOutCubic(clamp01((t - 14.9) / 0.65));
    ctx.save();
    ctx.globalAlpha = ctaP;
    ctx.translate(0, (1 - ctaP) * 26);

    ctx.fillStyle = '#141416';
    ctx.beginPath();
    ctx.roundRect(68, 1560, CANVAS_WIDTH - 136, 218, 24);
    ctx.fill();

    ctx.fillStyle = '#93C5FD';
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CLÁSSICO  ·  ATUAL  ·  FUTURISTA', 104, 1608);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 40px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.fillText('Qual camisa você quer ver agora?', 104, 1664, 870);

    ctx.fillStyle = '#D4D4D8';
    ctx.font = '400 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      concept.stageCaptions[4]?.detail || 'Comente qual time merece o próximo desenho.',
      104,
      1720,
      870
    );
    ctx.restore();
  }
}

export function renderStaticFlatSketchPlate(
  canvas: HTMLCanvasElement,
  concept: JerseyConcept
) {
  // 2x Ultra-HD print-quality flat sketch plate (3200 x 2400 px)
  canvas.width = 3200;
  canvas.height = 2400;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = getStudioBoardBackground(concept);
  ctx.fillRect(0, 0, 1600, 1200);

  ctx.fillStyle = 'rgba(20,20,24,0.58)';
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    `MANTO LAB  ·  ${concept.clubName.toUpperCase()} (${concept.division.toUpperCase()})  ·  ${concept.conceptTitle.toUpperCase()}`,
    64,
    68
  );

  drawJerseyFlatSketch(ctx, concept, {
    view: 'front',
    cx: 455,
    cy: 615,
    scale: 1.54,
    outlineProgress: 1,
    collarProgress: 1,
    baseFillProgress: 1,
    panelFillProgress: 1,
    lateralDrawProgress: 1,
    patternProgress: 1,
    detailProgress: 1,
    crestProgress: 1,
    frontTypeProgress: 1,
    backNameProgress: 0,
    backNumberProgress: 0,
    showFrontCaret: false,
    showBackCaret: false,
    showNodes: false,
    showGuides: false,
  });

  drawJerseyFlatSketch(ctx, concept, {
    view: 'back',
    cx: 1145,
    cy: 615,
    scale: 1.54,
    outlineProgress: 1,
    collarProgress: 1,
    baseFillProgress: 1,
    panelFillProgress: 1,
    lateralDrawProgress: 1,
    patternProgress: 1,
    detailProgress: 1,
    crestProgress: 0,
    frontTypeProgress: 0,
    backNameProgress: 1,
    backNumberProgress: 1,
    showFrontCaret: false,
    showBackCaret: false,
    showNodes: false,
    showGuides: false,
  });
}
