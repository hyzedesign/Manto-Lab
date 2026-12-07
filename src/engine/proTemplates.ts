import { CrestPosition, JerseyConcept, JerseyTemplateId } from '../types/jersey';

export type ProTemplateId = Exclude<JerseyTemplateId, 'custom'>;

export interface ProTemplateMeta {
  id: ProTemplateId;
  brand: 'Nike' | 'Adidas' | 'Puma';
  name: string;
  shortName: string;
  collarNote: string;
  imagePath: string;
  defaultCrestPosition: CrestPosition;
  isPoloCollar: boolean;
}

export const PRO_JERSEY_TEMPLATES: ProTemplateMeta[] = [
  {
    id: 'nike-2002',
    brand: 'Nike',
    name: 'Nike 2002 Wave',
    shortName: 'Nike 2002',
    collarNote: 'Gola V arredondada com ponta central e punho bipartido',
    imagePath: '/assets/aistudio/image_3f3c598c.png',
    defaultCrestPosition: 'center',
    isPoloCollar: false,
  },
  {
    id: 'adidas-polo-retro',
    brand: 'Adidas',
    name: 'Adidas Polo Retrô',
    shortName: 'Adidas Polo',
    collarNote: 'Gola polo aberta em V com lapelas dobradas e friso no ombro',
    imagePath: '/assets/aistudio/image_facd0314.png',
    defaultCrestPosition: 'left',
    isPoloCollar: true,
  },
  {
    id: 'adidas-2024',
    brand: 'Adidas',
    name: 'Adidas 2024 Tiro',
    shortName: 'Adidas 24',
    collarNote: 'Gola careca com vivo contínuo, 3 listras e barra traseira',
    imagePath: '/assets/aistudio/image_9eda318c.png',
    defaultCrestPosition: 'left',
    isPoloCollar: false,
  },
  {
    id: 'nike-t90',
    brand: 'Nike',
    name: 'Nike Total 90',
    shortName: 'Total 90',
    collarNote: 'Gola escudo T90 com abas laterais, recorte em V e pala nas costas',
    imagePath: '/assets/aistudio/image_8a5d97da.png',
    defaultCrestPosition: 'center',
    isPoloCollar: false,
  },
  {
    id: 'adidas-teamgeist-06',
    brand: 'Adidas',
    name: 'Adidas Teamgeist 06',
    shortName: 'Teamgeist 06',
    collarNote: 'Gola careca listrada lateral, mangas 3 blocos e arco traseiro U',
    imagePath: '/assets/aistudio/image_8e6d08a3.png',
    defaultCrestPosition: 'left',
    isPoloCollar: false,
  },
  {
    id: 'adidas-originals-90s',
    brand: 'Adidas',
    name: 'Adidas Originals 90s',
    shortName: 'Originals 90s',
    collarNote: 'Gola polo retrô 3 frisos com V listrado e faixa reta lateral',
    imagePath: '/assets/aistudio/image_304080e8.png',
    defaultCrestPosition: 'left',
    isPoloCollar: true,
  },
  {
    id: 'puma-2024',
    brand: 'Puma',
    name: 'Puma 2024 Ultraweave',
    shortName: 'Puma 2024',
    collarNote: 'Gola careca bicolor dividida, faixa diagonal e arco nas costas',
    imagePath: '/assets/aistudio/image_21909201.png',
    defaultCrestPosition: 'left',
    isPoloCollar: false,
  },
  {
    id: 'adidas-spain-retro',
    brand: 'Adidas',
    name: 'Adidas Retrô 94 Polo',
    shortName: 'Adidas 94',
    collarNote: 'Gola polo com triângulo em V, 3 listras longas e faixa lateral reta',
    imagePath: '/assets/aistudio/image_0ab3f19b.png',
    defaultCrestPosition: 'left',
    isPoloCollar: true,
  },
  {
    id: 'adidas-2026-v',
    brand: 'Adidas',
    name: 'Adidas 2026 Clássico',
    shortName: 'Adidas 26',
    collarNote: 'Gola V bipartida com friso duplo, 3 listras longas e recorte lateral fino',
    imagePath: '/assets/aistudio/image_74467226.png',
    defaultCrestPosition: 'left',
    isPoloCollar: false,
  },
  {
    id: 'adidas-japan-98',
    brand: 'Adidas',
    name: 'Adidas 98 Raglan V',
    shortName: 'Adidas 98',
    collarNote: 'Gola V reta com friso contrastante, ombro escuro e chama lateral curva',
    imagePath: '/assets/aistudio/image_a367517e.png',
    defaultCrestPosition: 'left',
    isPoloCollar: false,
  },
  {
    id: 'nike-retro-polo-00s',
    brand: 'Nike',
    name: 'Nike Polo 2000s',
    shortName: 'Nike Polo 00',
    collarNote: 'Gola polo com vista de botão, bloco na manga e lâmina lateral contrastante',
    imagePath: '/assets/aistudio/image_a2ea3796.png',
    defaultCrestPosition: 'left',
    isPoloCollar: true,
  },
  {
    id: 'nike-2024-pro',
    brand: 'Nike',
    name: 'Nike 2024 Vapor',
    shortName: 'Nike Vapor 24',
    collarNote: 'Gola careca transpassada, vivo no ombro, punho bicolor e faixa lateral',
    imagePath: '/assets/aistudio/image_83618b28.png',
    defaultCrestPosition: 'left',
    isPoloCollar: false,
  },
  {
    id: 'adidas-raglan-block-crew',
    brand: 'Adidas',
    name: 'Adidas Raglan Bicolor',
    shortName: 'Raglan Bicolor',
    collarNote: 'Gola careca listrada 3 frisos, manga raglan 2 blocos e punho listrado',
    imagePath: '/assets/aistudio/image_54bd5195.png',
    defaultCrestPosition: 'left',
    isPoloCollar: false,
  },
  {
    id: 'adidas-raglan-center',
    brand: 'Adidas',
    name: 'Adidas Raglan Central',
    shortName: 'Raglan Central',
    collarNote: 'Gola careca larga transpassada, manga raglan 2 blocos e escudo central',
    imagePath: '/assets/aistudio/image_35354abb.png',
    defaultCrestPosition: 'center',
    isPoloCollar: false,
  },
];

export function isProTemplate(templateId?: JerseyTemplateId): templateId is ProTemplateId {
  return Boolean(templateId && templateId !== 'custom');
}

export function getProTemplateMeta(templateId?: JerseyTemplateId): ProTemplateMeta | undefined {
  if (!isProTemplate(templateId)) return undefined;
  return PRO_JERSEY_TEMPLATES.find((t) => t.id === templateId);
}

// Athletic flat-sketch waypoints matching the authentic pro reference sheets
// Natural ~26deg sleeve angle, tailored waist width (±134), curved droptail hem (200..222)
export const PRO_TEMPLATE_WAYPOINTS: Array<[number, number]> = [
  [-56, -204],
  [0, -195],
  [56, -204],
  [132, -174],
  [248, -118],
  [222, -20],
  [134, -22],
  [134, 200],
  [74, 218],
  [0, 222],
  [-74, 218],
  [-134, 200],
  [-134, -22],
  [-222, -20],
  [-248, -118],
  [-132, -174],
  [-56, -204],
];

export function traceProTemplateSilhouette(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(-56, -204);
  ctx.quadraticCurveTo(0, -193, 56, -204);
  ctx.lineTo(132, -174);
  ctx.lineTo(248, -118);
  ctx.lineTo(222, -20);
  ctx.lineTo(134, -22);
  ctx.lineTo(134, 200);
  ctx.bezierCurveTo(108, 217, 50, 222, 0, 222);
  ctx.bezierCurveTo(-50, 222, -108, 217, -134, 200);
  ctx.lineTo(-134, -22);
  ctx.lineTo(-222, -20);
  ctx.lineTo(-248, -118);
  ctx.lineTo(-132, -174);
  ctx.closePath();
}

export function traceProTemplateTorsoClip(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(-134, 200);
  ctx.lineTo(-134, -22);
  ctx.quadraticCurveTo(-124, -126, -64, -198);
  ctx.lineTo(64, -198);
  ctx.quadraticCurveTo(124, -126, 134, -22);
  ctx.lineTo(134, 200);
  ctx.bezierCurveTo(108, 217, 50, 222, 0, 222);
  ctx.bezierCurveTo(-50, 222, -108, 217, -134, 200);
  ctx.closePath();
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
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

function shadeHex(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const nr = clamp(r + amount);
  const ng = clamp(g + amount);
  const nb = clamp(b + amount);
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
}

interface ResolvedProColors {
  body: string;
  darkBlock: string; // Collar / cuffs / structural dark contrast
  panelContrast: string; // Secondary structural panels (yoke, side frames)
  lightAccent: string; // Bright cream/trim wings, stripes, belts, piping
  piping: string; // Fine accent piping line
  innerLining: string;
  ink: string;
  seamInk: string;
}

function pickDistinct(candidates: string[], avoid: string[], minDist = 48): string {
  for (const c of candidates) {
    if (avoid.every((a) => colorDistance(c, a) >= minDist)) {
      return c;
    }
  }
  return candidates[0];
}

function resolveProColors(concept: JerseyConcept): ResolvedProColors {
  const { palette, kitEdition } = concept;
  const body = palette.primary;
  const bodyLum = hexLuminance(body);

  if (kitEdition === 'all-black') {
    return {
      body,
      darkBlock: '#0D0D10',
      panelContrast: '#232329',
      lightAccent: '#52525B',
      piping: '#71717A',
      innerLining: '#09090B',
      ink: '#08080A',
      seamInk: 'rgba(255, 255, 255, 0.22)',
    };
  }

  if (kitEdition === 'all-white') {
    return {
      body,
      darkBlock: '#D8D6CE',
      panelContrast: '#E4E2DA',
      lightAccent: '#FFFFFF',
      piping: '#B8B5AA',
      innerLining: '#DCDAD2',
      ink: '#242428',
      seamInk: 'rgba(24, 24, 28, 0.34)',
    };
  }

  const darkFallback = bodyLum > 0.35 ? '#1B1D20' : shadeHex(body, -28);
  const lightFallback = bodyLum > 0.65 ? '#23252A' : '#EDEAE0';

  const darkBlock = pickDistinct([palette.collar, palette.secondary, darkFallback], [body], 42);

  const panelContrast = pickDistinct(
    [palette.secondary, palette.collar, palette.accent, darkFallback],
    [body],
    42
  );

  const lightAccent = pickDistinct(
    [palette.trim, palette.accent, palette.secondary, lightFallback],
    [body, darkBlock],
    44
  );

  const piping = pickDistinct(
    [palette.accent, palette.trim, palette.secondary, lightFallback],
    [body, darkBlock],
    40
  );

  const innerLining = bodyLum < 0.14 ? shadeHex(body, 14) : shadeHex(body, -28);

  return {
    body,
    darkBlock,
    panelContrast,
    lightAccent,
    piping,
    innerLining,
    ink: '#17171B',
    seamInk: bodyLum < 0.035 ? 'rgba(255, 255, 255, 0.20)' : 'rgba(18, 18, 22, 0.50)',
  };
}

/**
 * Exact sleeve-opening point at parameter t ∈ [0..1] (0 = top outer tip, 1 = bottom cuff tip),
 * with inward perpendicular offset `offsetInward` (in px).
 * When tStart <= 0 or tEnd >= 1, we extend slightly beyond the silhouette clip so the
 * outer jersey silhouette clips the cuff band 100% FLUSH against both the top sleeve seam
 * and bottom underarm seam — eliminating any triangular corner notch!
 */
function sleeveCuffPoint(dir: -1 | 1, t: number, offsetInward: number): [number, number] {
  // Sleeve edge vector from (248, -118) to (222, -20) has length 101.39
  // Inward perpendicular unit vector pointing into sleeve body: (-0.9666 * dir, -0.2564)
  const nx = -0.9666 * dir;
  const ny = -0.2564;
  const bx = dir * (248 + (222 - 248) * t);
  const by = -118 + (-20 - -118) * t;
  return [bx + nx * offsetInward, by + ny * offsetInward];
}

function fillSleeveCuffBand(
  ctx: CanvasRenderingContext2D,
  dir: -1 | 1,
  tStart: number,
  tEnd: number,
  depth: number,
  fill: string,
  innerSeamColor?: string
) {
  // Extend outer ends past the clip boundary so the silhouette slices them razor-flush!
  const ts = tStart <= 0.001 ? -0.16 : tStart;
  const te = tEnd >= 0.999 ? 1.16 : tEnd;

  // Also overshoot outward (-4px) so there is never an anti-alias hairline gap at the cuff edge
  const [ox0, oy0] = sleeveCuffPoint(dir, ts, -4);
  const [ox1, oy1] = sleeveCuffPoint(dir, te, -4);
  const [ix1, iy1] = sleeveCuffPoint(dir, te, depth);
  const [ix0, iy0] = sleeveCuffPoint(dir, ts, depth);

  ctx.beginPath();
  ctx.moveTo(ox0, oy0);
  ctx.lineTo(ox1, oy1);
  ctx.lineTo(ix1, iy1);
  ctx.lineTo(ix0, iy0);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  if (innerSeamColor) {
    // Stroke ONLY the inner cuff seam (and any internal split boundary if tStart > 0 or tEnd < 1)
    ctx.strokeStyle = innerSeamColor;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(ix0, iy0);
    ctx.lineTo(ix1, iy1);
    if (tStart > 0.001) {
      const [sx0, sy0] = sleeveCuffPoint(dir, tStart, -2);
      const [sxi, syi] = sleeveCuffPoint(dir, tStart, depth);
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(sxi, syi);
    }
    if (tEnd < 0.999) {
      const [ex0, ey0] = sleeveCuffPoint(dir, tEnd, -2);
      const [exi, eyi] = sleeveCuffPoint(dir, tEnd, depth);
      ctx.moveTo(ex0, ey0);
      ctx.lineTo(exi, eyi);
    }
    ctx.stroke();
  }
}

function strokeSleeveCuffLine(
  ctx: CanvasRenderingContext2D,
  dir: -1 | 1,
  tStart: number,
  tEnd: number,
  offsetInward: number,
  color: string,
  lineWidth: number,
  flushToEdges = true
) {
  const ts = flushToEdges && tStart <= 0.001 ? -0.14 : tStart;
  const te = flushToEdges && tEnd >= 0.999 ? 1.14 : tEnd;
  const [x0, y0] = sleeveCuffPoint(dir, ts, offsetInward);
  const [x1, y1] = sleeveCuffPoint(dir, te, offsetInward);

  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

/**
 * Helper to draw Adidas 3 parallel stripes along the shoulder slope (±56,-204)->(±132,-174)->(±248,-118).
 * Starting at startXAbs <= 50 tucks the stripes cleanly UNDER the collar (drawn later) with ZERO gap!
 */
function drawShoulderThreeStripes(
  ctx: CanvasRenderingContext2D,
  dir: -1 | 1,
  startXAbs: number,
  endXAbs: number,
  stripeColor: string,
  stripeWidth: number,
  stripeGap: number,
  outlineColor?: string
) {
  const topEdgeY = (xAbs: number) =>
    xAbs <= 132
      ? -204 + ((xAbs - 56) / 76) * 30
      : -174 + ((xAbs - 132) / 116) * 56;

  const step = stripeWidth + stripeGap;
  for (let i = 0; i < 3; i++) {
    const dy = 7 + i * step;
    const xA = dir * startXAbs;
    const yA = topEdgeY(startXAbs) + dy;
    const xB = dir * endXAbs;
    const yB = topEdgeY(endXAbs) + dy;

    ctx.beginPath();
    if (startXAbs < 132 && endXAbs > 132) {
      const xMid = dir * 132;
      const yMid = topEdgeY(132) + dy;
      ctx.moveTo(xA, yA);
      ctx.lineTo(xMid, yMid);
      ctx.lineTo(xB, yB);
      ctx.lineTo(xB - dir * 1.4, yB + stripeWidth);
      ctx.lineTo(xMid - dir * 1.0, yMid + stripeWidth);
      ctx.lineTo(xA - dir * 1.4, yA + stripeWidth);
    } else {
      ctx.moveTo(xA, yA);
      ctx.lineTo(xB, yB);
      ctx.lineTo(xB - dir * 1.4, yB + stripeWidth);
      ctx.lineTo(xA - dir * 1.4, yA + stripeWidth);
    }
    ctx.closePath();
    ctx.fillStyle = stripeColor;
    ctx.fill();
    if (outlineColor) {
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
  }
}

/**
 * Shared exact curve helper for Adidas 2024 front sweeping piping & panel boundary
 * so dark underarm wedge, cream upper side wing, dark lower hip wedge, and gold/cream piping
 * all lock to the EXACT SAME mathematical path with ZERO gaps or overlaps!
 */
function traceAdidas2024FrontCurvePoints(dir: -1 | 1) {
  // Single smooth continuous S-curve from collar corner (±49, -172) down to hem corner (±134, 198):
  // Seg 1 (Upper Chest -> Armpit level): (±49,-172) -> C1(±94,-152), C2(±114,-96) -> (±111,-22)
  // Seg 2 (Upper Side Wing):             (±111,-22) -> C1(±107,32),   C2(±104,78)  -> (±107,114)
  // Seg 3 (Lower Hip Corner):            (±107,114) -> Q(±113,164)                -> (±134,198)
  return {
    start: [dir * 49, -172] as const,
    c1a: [dir * 94, -152] as const,
    c1b: [dir * 114, -96] as const,
    armpitPt: [dir * 111, -22] as const,
    c2a: [dir * 107, 32] as const,
    c2b: [dir * 104, 78] as const,
    midPt: [dir * 107, 114] as const,
    q3: [dir * 113, 164] as const,
    end: [dir * 134, 198] as const,
  };
}

/**
 * Renders the subtle shaded back-hem crescent visible peeking underneath the curved front hem
 * (present on all 7 official pro flat-sketch reference sheets!)
 * Uses translucent depth shading so colored side panels show through naturally onto the back hem lip!
 */
export function drawProTemplateFrontBackHemLip(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  view: 'front' | 'back',
  baseFillProgress: number
) {
  if (view !== 'front' || baseFillProgress <= 0.05) return;
  const c = resolveProColors(concept);

  ctx.save();
  traceProTemplateSilhouette(ctx);
  ctx.clip();
  ctx.globalAlpha = easeOutCubic(baseFillProgress);

  ctx.beginPath();
  ctx.moveTo(-136, 199);
  ctx.bezierCurveTo(-104, 212, -46, 215, 0, 215);
  ctx.bezierCurveTo(46, 215, 104, 212, 136, 199);
  ctx.lineTo(136, 226);
  ctx.lineTo(-136, 226);
  ctx.closePath();
  ctx.fillStyle =
    hexLuminance(c.body) < 0.14 ? 'rgba(0, 0, 0, 0.34)' : 'rgba(18, 18, 22, 0.16)';
  ctx.fill();

  // Crisp front hem edge contour
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(-136, 199);
  ctx.bezierCurveTo(-104, 212, -46, 215, 0, 215);
  ctx.bezierCurveTo(46, 215, 104, 212, 136, 199);
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders the exact unaltered brand panel cuts, sleeve blocks, cuffs, piping & back architecture
 * for each of the 7 official pro templates with zero seam drift, gaps, or overshoots.
 */
export function drawProTemplatePanelsAndSeams(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  templateId: ProTemplateId,
  view: 'front' | 'back',
  panelFillProgress: number,
  lateralDrawProgress: number
) {
  const fillP = easeOutCubic(panelFillProgress);
  const seamP = easeOutCubic(Math.max(lateralDrawProgress, panelFillProgress));
  if (fillP <= 0.01 && seamP <= 0.01) return;

  const c = resolveProColors(concept);

  ctx.save();
  traceProTemplateSilhouette(ctx);
  ctx.clip();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (templateId === 'nike-2002') {
    // ═══════════════════════════════════════════════════════════════════
    // 1. NIKE 2002 WAVE (image_3f3c598c.png)
    // ═══════════════════════════════════════════════════════════════════
    for (const dir of [-1, 1] as const) {
      const [gussetOuterX, gussetOuterY] = sleeveCuffPoint(dir, 0.74, 0);

      if (fillP > 0.01) {
        ctx.save();
        ctx.globalAlpha = fillP;

        // Split sleeve cuff: TOP 74% dark contrast (flush to top edge!), BOTTOM 26% stays body color
        fillSleeveCuffBand(ctx, dir, 0, 0.74, 15, c.darkBlock, c.ink);

        if (view === 'front') {
          // Curved boomerang dark side panel — exact shared inner curve with accent piping
          ctx.beginPath();
          ctx.moveTo(dir * 134, 14);
          ctx.quadraticCurveTo(dir * 108, 68, dir * 107, 104);
          ctx.quadraticCurveTo(dir * 106, 148, dir * 134, 200);
          ctx.quadraticCurveTo(dir * 119, 146, dir * 121, 104);
          ctx.quadraticCurveTo(dir * 123, 72, dir * 134, 48);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
        } else {
          // Back rear-armhole curved boomerang wedge — exact shared inner curve with back piping!
          ctx.beginPath();
          ctx.moveTo(dir * 102, -112);
          ctx.quadraticCurveTo(dir * 105, -58, dir * 136, -20);
          ctx.lineTo(dir * 136, 18);
          ctx.quadraticCurveTo(dir * 112, -8, dir * 100, -54);
          ctx.quadraticCurveTo(dir * 97, -86, dir * 102, -112);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
        }
        ctx.restore();
      }

      if (seamP > 0.01) {
        ctx.save();
        ctx.globalAlpha = seamP;

        // Underarm horizontal-curved sleeve gusset seam — clipped cleanly to sleeve outside armhole seam
        // so it connects 100% flush to the curved armhole seam with ZERO floating gap!
        ctx.save();
        ctx.beginPath();
        if (view === 'front') {
          ctx.moveTo(dir * 134, -22);
          ctx.bezierCurveTo(dir * 106, -42, dir * 112, -116, dir * 92, -148);
          ctx.lineTo(dir * 112, -184);
        } else {
          ctx.moveTo(dir * 134, -22);
          ctx.quadraticCurveTo(dir * 104, -118, dir * 98, -190);
        }
        ctx.lineTo(dir * 260, -130);
        ctx.lineTo(dir * 240, 0);
        ctx.closePath();
        ctx.clip();

        ctx.strokeStyle = c.seamInk;
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(dir * 102, -46); // Overshoots into clip boundary so it hits armhole seam 100% flush!
        ctx.quadraticCurveTo(dir * 168, -53, gussetOuterX + dir * 2, gussetOuterY);
        ctx.stroke();
        ctx.restore();

        // Lower 26% cuff hem seam flush from split point to bottom underarm edge
        strokeSleeveCuffLine(ctx, dir, 0.74, 1.0, 15, c.seamInk, 1.3, true);

        if (view === 'front') {
          // Curved armhole seam
          ctx.strokeStyle = c.seamInk;
          ctx.lineWidth = 1.45;
          ctx.beginPath();
          ctx.moveTo(dir * 134, -22);
          ctx.bezierCurveTo(dir * 106, -42, dir * 112, -116, dir * 92, -148);
          ctx.stroke();

          // Diagonal shoulder accent piping extending cleanly to shoulder silhouette edge
          ctx.strokeStyle = c.piping;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(dir * 114, -184);
          ctx.lineTo(dir * 92, -148);
          ctx.stroke();

          // Thin accent inner piping hugging the EXACT inner curve of the front boomerang
          ctx.strokeStyle = c.piping;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(dir * 134, 14);
          ctx.quadraticCurveTo(dir * 108, 68, dir * 107, 104);
          ctx.quadraticCurveTo(dir * 106, 148, dir * 134, 200);
          ctx.stroke();
        } else {
          // Back curved armhole seam extending cleanly to shoulder silhouette
          ctx.strokeStyle = c.seamInk;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.moveTo(dir * 98, -190);
          ctx.quadraticCurveTo(dir * 104, -118, dir * 134, -22);
          ctx.stroke();

          // Back accent piping following the EXACT inner edge of the dark rear-armhole wedge!
          ctx.strokeStyle = c.piping;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(dir * 98, -190);
          ctx.quadraticCurveTo(dir * 98, -138, dir * 102, -112);
          ctx.quadraticCurveTo(dir * 97, -86, dir * 100, -54);
          ctx.quadraticCurveTo(dir * 112, -8, dir * 136, 18);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  } else if (templateId === 'adidas-polo-retro') {
    // ═══════════════════════════════════════════════════════════════════
    // 2. ADIDAS POLO RETRÔ (image_facd0314.png)
    // Pure clean torso (NO side cutouts!), set-in sleeves, short shoulder stripes
    // clipped RAZOR-FLUSH against the curved armhole seam!
    // ═══════════════════════════════════════════════════════════════════
    for (const dir of [-1, 1] as const) {
      if (fillP > 0.01) {
        ctx.save();
        ctx.globalAlpha = fillP;

        // Flush ribbed sleeve cuffs with edge-to-edge parallel stripe
        fillSleeveCuffBand(ctx, dir, 0, 1, 13, c.darkBlock, c.ink);
        strokeSleeveCuffLine(ctx, dir, 0, 1, 6.5, c.lightAccent, 2.6, true);

        // Front-only short shoulder stripes clipped strictly INSIDE the torso armhole seam!
        if (view === 'front') {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(0, -220);
          ctx.lineTo(dir * 116, -210);
          ctx.lineTo(dir * 116, -181);
          ctx.quadraticCurveTo(dir * 106, -102, dir * 134, -22);
          ctx.lineTo(0, -22);
          ctx.closePath();
          ctx.clip();

          // Start at x = 44 (tucked cleanly under polo lapel) and end at x = 122 (sliced flush by armhole clip!)
          drawShoulderThreeStripes(ctx, dir, 44, 122, c.lightAccent, 3.6, 2.8, c.seamInk);
          ctx.restore();
        }
        ctx.restore();
      }

      if (seamP > 0.01) {
        ctx.save();
        ctx.globalAlpha = seamP;
        // Clean set-in armhole curve (both front and back) drawn ON TOP of stripe ends for crisp finish
        ctx.strokeStyle = c.seamInk;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(dir * 116, -183);
        ctx.quadraticCurveTo(dir * 106, -102, dir * 134, -22);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else if (templateId === 'adidas-2024') {
    // ═══════════════════════════════════════════════════════════════════
    // 3. ADIDAS 2024 TIRO / EURO 24 (image_9eda318c.png)
    // Shared exact S-curve boundary so underarm wedge, cream side wing,
    // dark hip wedge, and continuous bright piping lock together with ZERO gaps!
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      // Back: full-width dark contrast lower-back hem band
      if (view === 'back') {
        ctx.beginPath();
        ctx.moveTo(-138, 126);
        ctx.quadraticCurveTo(0, 134, 138, 126);
        ctx.lineTo(138, 226);
        ctx.lineTo(-138, 226);
        ctx.closePath();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      for (const dir of [-1, 1] as const) {
        const pt = traceAdidas2024FrontCurvePoints(dir);
        const [wedgeOuterX, wedgeOuterY] = sleeveCuffPoint(dir, 0.64, 0);

        if (view === 'front') {
          // 1. 3 Adidas shoulder stripes tucked seamlessly UNDER the collar edge (x=48..188)!
          drawShoulderThreeStripes(ctx, dir, 48, 188, c.lightAccent, 5.2, 4.0);

          // Clip all 3 side/underarm blocks strictly to the EXACT mathematical exterior of the S-curve!
          // This guarantees 0.00px gap or overlap between the dark wedge, side wing, hip wedge & piping!
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(pt.start[0], pt.start[1]);
          ctx.bezierCurveTo(
            pt.c1a[0],
            pt.c1a[1],
            pt.c1b[0],
            pt.c1b[1],
            pt.armpitPt[0],
            pt.armpitPt[1]
          );
          ctx.bezierCurveTo(
            pt.c2a[0],
            pt.c2a[1],
            pt.c2b[0],
            pt.c2b[1],
            pt.midPt[0],
            pt.midPt[1]
          );
          ctx.quadraticCurveTo(pt.q3[0], pt.q3[1], pt.end[0], pt.end[1]);
          ctx.lineTo(dir * 260, 226);
          ctx.lineTo(dir * 260, -220);
          ctx.closePath();
          ctx.clip();

          // 2. Dark underarm sleeve wedge — overshoots inward to x=96 so S-curve slices it razor-flush!
          ctx.beginPath();
          ctx.moveTo(dir * 96, -74);
          ctx.lineTo(wedgeOuterX + dir * 4, wedgeOuterY);
          ctx.lineTo(dir * 230, -16);
          ctx.lineTo(dir * 96, -22);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // 3. Upper sweeping cream side wing — meets underarm wedge seamlessly at y = -22!
          ctx.beginPath();
          ctx.moveTo(dir * 96, -22);
          ctx.lineTo(dir * 138, -22);
          ctx.lineTo(dir * 138, 22);
          ctx.quadraticCurveTo(dir * 116, 60, pt.midPt[0], pt.midPt[1]);
          ctx.lineTo(dir * 96, 114);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();

          // 4. Dark lower hip corner wedge — meets upper wing seamlessly at pt.midPt!
          ctx.beginPath();
          ctx.moveTo(dir * 96, 114);
          ctx.lineTo(pt.midPt[0], pt.midPt[1]);
          ctx.quadraticCurveTo(dir * 124, 110, dir * 138, 102);
          ctx.lineTo(dir * 138, 226);
          ctx.lineTo(dir * 96, 226);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();

          ctx.restore();
        } else {
          // Clip back dark underarm sleeve wedge strictly to the EXACT exterior of the back raglan seam!
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(dir * 52, -204);
          ctx.bezierCurveTo(dir * 96, -174, dir * 114, -108, dir * 118, -22);
          ctx.lineTo(dir * 118, 226);
          ctx.lineTo(dir * 260, 226);
          ctx.lineTo(dir * 260, -220);
          ctx.closePath();
          ctx.clip();

          // Back dark underarm sleeve wedge — overshoots inward to x=96 so raglan curve slices it 100% flush!
          ctx.beginPath();
          ctx.moveTo(dir * 96, -74);
          ctx.lineTo(wedgeOuterX + dir * 4, wedgeOuterY);
          ctx.lineTo(dir * 230, -16);
          ctx.lineTo(dir * 96, -22);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // Back: slender cream upper-side peek below armpit
          ctx.beginPath();
          ctx.moveTo(dir * 118, -22);
          ctx.lineTo(dir * 138, -22);
          ctx.lineTo(dir * 138, 66);
          ctx.quadraticCurveTo(dir * 124, 26, dir * 118, -22);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();

          ctx.restore();
        }

        // Flush bright lower cuff tab on outer tip of dark sleeve wedge
        fillSleeveCuffBand(ctx, dir, 0.64, 1.0, 13, c.lightAccent, c.ink);
        // Clean upper sleeve hem seam line flush to top edge
        strokeSleeveCuffLine(ctx, dir, 0, 0.64, 13, c.seamInk, 1.25, true);
      }
      ctx.restore();
    }

    if (seamP > 0.01) {
      ctx.save();
      ctx.globalAlpha = seamP;
      for (const dir of [-1, 1] as const) {
        if (view === 'front') {
          const pt = traceAdidas2024FrontCurvePoints(dir);
          // Signature continuous bright piping drawn along the EXACT shared S-curve!
          ctx.strokeStyle = c.lightAccent;
          ctx.lineWidth = 2.9;
          ctx.beginPath();
          ctx.moveTo(pt.start[0], pt.start[1]);
          ctx.bezierCurveTo(
            pt.c1a[0],
            pt.c1a[1],
            pt.c1b[0],
            pt.c1b[1],
            pt.armpitPt[0],
            pt.armpitPt[1]
          );
          ctx.bezierCurveTo(
            pt.c2a[0],
            pt.c2a[1],
            pt.c2b[0],
            pt.c2b[1],
            pt.midPt[0],
            pt.midPt[1]
          );
          ctx.quadraticCurveTo(pt.q3[0], pt.q3[1], pt.end[0], pt.end[1]);
          ctx.stroke();
        } else {
          // Back raglan seams curving cleanly from neck to armpit
          ctx.strokeStyle = c.seamInk;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(dir * 52, -204);
          ctx.bezierCurveTo(dir * 96, -174, dir * 114, -108, dir * 118, -22);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  } else if (templateId === 'nike-t90') {
    // ═══════════════════════════════════════════════════════════════════
    // 4. NIKE TOTAL 90 (image_8a5d97da.png)
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      if (view === 'front') {
        // Signature asymmetric Total 90 diagonal contrast wedge on wearer's LEFT sleeve (dir = +1)
        const [cuffBotX, cuffBotY] = sleeveCuffPoint(1, 0.34, -4);
        ctx.beginPath();
        ctx.moveTo(170, -76);
        ctx.lineTo(256, -122); // Overshoot past outer corner so silhouette clips 100% flush!
        ctx.lineTo(cuffBotX, cuffBotY);
        ctx.closePath();
        ctx.fillStyle = c.panelContrast;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Flush thin contrast accent trim along both sleeve openings
        fillSleeveCuffBand(ctx, -1, 0, 1, 5.5, c.panelContrast);
        fillSleeveCuffBand(ctx, 1, 0, 1, 5.5, c.panelContrast);
      } else {
        // Iconic Total 90 massive solid arched upper-back shoulder yoke dome!
        ctx.beginPath();
        ctx.moveTo(-58, -214);
        ctx.lineTo(58, -214);
        ctx.quadraticCurveTo(64, -176, 102, -148);
        ctx.quadraticCurveTo(106, -120, 96, -86);
        ctx.quadraticCurveTo(0, -138, -96, -86);
        ctx.quadraticCurveTo(-106, -120, -102, -148);
        ctx.quadraticCurveTo(-64, -176, -58, -214);
        ctx.closePath();
        ctx.fillStyle = c.panelContrast;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Back left sleeve (canvas LEFT, dir = -1) solid upper cuff contrast band
        fillSleeveCuffBand(ctx, -1, 0, 0.78, 14, c.panelContrast, c.ink);
      }
      ctx.restore();
    }

    if (seamP > 0.01) {
      ctx.save();
      ctx.globalAlpha = seamP;

      // Central T90 Pentagon / Shield piping (tucked cleanly under collar tabs!)
      ctx.strokeStyle = c.panelContrast;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      if (view === 'front') {
        ctx.moveTo(-62, -176);
        ctx.quadraticCurveTo(-106, -146, -98, -98);
        ctx.lineTo(-93, 126);
        ctx.lineTo(0, 154);
        ctx.lineTo(93, 126);
        ctx.lineTo(98, -98);
        ctx.quadraticCurveTo(106, -146, 62, -176);
      } else {
        ctx.moveTo(-96, -86);
        ctx.lineTo(-92, 114);
        ctx.lineTo(0, 142);
        ctx.lineTo(92, 114);
        ctx.lineTo(96, -86);
      }
      ctx.stroke();

      // Structural tailoring seams extending 100% flush to hem & underarm edges
      ctx.strokeStyle = c.seamInk;
      ctx.lineWidth = 1.3;
      for (const dir of [-1, 1] as const) {
        const lowerStartY = view === 'front' ? 126 : 114;
        ctx.beginPath();
        ctx.moveTo(dir * 93, lowerStartY);
        ctx.lineTo(dir * 100, 224); // Flush to curved hem edge!
        ctx.stroke();

        // Horizontal sleeve gusset seam meeting underarm edge cleanly
        ctx.beginPath();
        ctx.moveTo(dir * 96, -86);
        ctx.lineTo(dir * 170, -76);
        ctx.lineTo(dir * 154, -18); // Flush to underarm border!
        ctx.stroke();

        // Upper-outer sleeve diagonal dart seam
        ctx.beginPath();
        ctx.moveTo(dir * 170, -76);
        ctx.lineTo(dir * 252, -120);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (templateId === 'adidas-teamgeist-06') {
    // ═══════════════════════════════════════════════════════════════════
    // 5. ADIDAS TEAMGEIST 06 (image_8e6d08a3.png)
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      if (view === 'front') {
        for (const dir of [-1, 1] as const) {
          const [midCuffX, midCuffY] = sleeveCuffPoint(dir, 0.56, -4);

          // 1. Wide sweeping side panel + upper raglan shoulder block (panelContrast)
          ctx.beginPath();
          ctx.moveTo(dir * 48, -214);
          ctx.lineTo(dir * 132, -174);
          ctx.lineTo(dir * 184, -149);
          ctx.lineTo(dir * 166, -86);
          ctx.quadraticCurveTo(dir * 134, -84, dir * 136, -22);
          ctx.lineTo(dir * 136, 226);
          ctx.lineTo(dir * 100, 226);
          ctx.quadraticCurveTo(dir * 106, 134, dir * 96, 62);
          ctx.quadraticCurveTo(dir * 90, -34, dir * 102, -96);
          ctx.quadraticCurveTo(dir * 96, -158, dir * 48, -184);
          ctx.closePath();
          ctx.fillStyle = c.panelContrast;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // 2. Three Adidas shoulder stripes clipped strictly inside the upper shoulder block!
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(dir * 44, -214);
          ctx.lineTo(dir * 132, -174);
          ctx.lineTo(dir * 184, -149);
          ctx.lineTo(dir * 166, -86);
          ctx.lineTo(dir * 44, -150);
          ctx.closePath();
          ctx.clip();
          drawShoulderThreeStripes(ctx, dir, 46, 186, c.lightAccent, 5.0, 3.8);
          ctx.restore();

          // 3. Outer mid-to-cuff cream sleeve block (lightAccent)
          ctx.beginPath();
          ctx.moveTo(dir * 184, -149);
          ctx.lineTo(dir * 254, -120);
          ctx.lineTo(midCuffX, midCuffY);
          ctx.quadraticCurveTo(dir * 198, -72, dir * 166, -86);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // 4. Dark underarm sleeve block (body color)
          ctx.beginPath();
          ctx.moveTo(dir * 134, -20);
          ctx.quadraticCurveTo(dir * 124, -64, dir * 166, -86);
          ctx.quadraticCurveTo(dir * 198, -72, midCuffX, midCuffY);
          ctx.lineTo(dir * 224, -18);
          ctx.closePath();
          ctx.fillStyle = c.body;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // 5. Curved cream lower-side boomerang slash extending flush to bottom hem!
          ctx.beginPath();
          ctx.moveTo(dir * 96, 62);
          ctx.quadraticCurveTo(dir * 102, 134, dir * 136, 198);
          ctx.lineTo(dir * 136, 226);
          ctx.lineTo(dir * 100, 226);
          ctx.quadraticCurveTo(dir * 108, 146, dir * 96, 62);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();

          // 6. Double-stripe Teamgeist sleeve cuff flush edge-to-edge!
          fillSleeveCuffBand(ctx, dir, 0, 1, 11, c.lightAccent, c.ink);
          strokeSleeveCuffLine(ctx, dir, 0, 1, 3.2, c.body, 2.2, true);
          strokeSleeveCuffLine(ctx, dir, 0, 1, 8.2, c.body, 2.2, true);
        }
      } else {
        // BACK: Iconic Teamgeist 2006 massive sweeping U-Arch outer frame around central dark oval!
        ctx.fillStyle = c.panelContrast;
        ctx.fillRect(-142, -160, 284, 390);

        for (const dir of [-1, 1] as const) {
          const [midCuffX, midCuffY] = sleeveCuffPoint(dir, 0.56, -4);

          // Back upper-outer cream sleeve sweeping smoothly from shoulder edge to cuff
          ctx.beginPath();
          ctx.moveTo(dir * 48, -214);
          ctx.lineTo(dir * 132, -174);
          ctx.lineTo(dir * 254, -120);
          ctx.lineTo(midCuffX, midCuffY);
          ctx.quadraticCurveTo(dir * 188, -74, dir * 144, -84);
          ctx.quadraticCurveTo(dir * 112, -148, dir * 48, -214);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // Mid-sleeve seam line inside back cream block
          ctx.strokeStyle = c.seamInk;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(dir * 182, -149);
          ctx.lineTo(dir * 166, -84);
          ctx.stroke();

          // Back dark underarm sleeve block
          ctx.beginPath();
          ctx.moveTo(dir * 134, -20);
          ctx.quadraticCurveTo(dir * 124, -64, dir * 166, -84);
          ctx.quadraticCurveTo(dir * 198, -72, midCuffX, midCuffY);
          ctx.lineTo(dir * 224, -18);
          ctx.closePath();
          ctx.fillStyle = c.body;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // Slender cream crescent peek on upper back side (drawn BEFORE dark oval so oval slices cleanly!)
          ctx.beginPath();
          ctx.moveTo(dir * 106, -24);
          ctx.lineTo(dir * 136, -24);
          ctx.lineTo(dir * 136, 48);
          ctx.quadraticCurveTo(dir * 114, 14, dir * 106, -24);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Striped cuffs matching front
          fillSleeveCuffBand(ctx, dir, 0, 1, 11, c.lightAccent, c.ink);
          strokeSleeveCuffLine(ctx, dir, 0, 1, 3.2, c.body, 2.2, true);
          strokeSleeveCuffLine(ctx, dir, 0, 1, 8.2, c.body, 2.2, true);
        }

        // Massive smooth dark central Teamgeist oval on back!
        ctx.beginPath();
        ctx.moveTo(-48, -214);
        ctx.lineTo(48, -214);
        ctx.bezierCurveTo(106, -184, 114, -104, 112, 16);
        ctx.bezierCurveTo(110, 116, 68, 174, 0, 174);
        ctx.bezierCurveTo(-68, 174, -110, 116, -112, 16);
        ctx.bezierCurveTo(-114, -104, -106, -184, -48, -214);
        ctx.closePath();
        ctx.fillStyle = c.body;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Crisp center-bottom vertical seam line in the lower U-arch frame
        ctx.strokeStyle = c.seamInk;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, 174);
        ctx.lineTo(0, 224);
        ctx.stroke();
      }

      ctx.restore();
    }
  } else if (templateId === 'adidas-originals-90s') {
    // ═══════════════════════════════════════════════════════════════════
    // 6. ADIDAS ORIGINALS 90s POLO (image_304080e8.png)
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      for (const dir of [-1, 1] as const) {
        const [bandOuterX, bandOuterY] = sleeveCuffPoint(dir, 0.72, -4);

        // 1. Straight full-length vertical cream side panel (drawn FIRST so armhole sits cleanly on top!)
        ctx.beginPath();
        ctx.moveTo(dir * 108, -46);
        ctx.lineTo(dir * 136, -46);
        ctx.lineTo(dir * 136, 226);
        ctx.lineTo(dir * 108, 226);
        ctx.closePath();
        ctx.fillStyle = c.lightAccent;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.45;
        ctx.stroke();

        // 2. Full dark contrast set-in sleeve (upper ~72%)
        ctx.beginPath();
        ctx.moveTo(dir * 106, -192);
        ctx.lineTo(dir * 132, -174);
        ctx.lineTo(dir * 254, -120);
        ctx.lineTo(dir * 224, -18);
        ctx.lineTo(dir * 134, -22);
        ctx.quadraticCurveTo(dir * 116, -54, dir * 112, -108);
        ctx.quadraticCurveTo(dir * 110, -152, dir * 106, -192);
        ctx.closePath();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // 3. Bold cream horizontal underarm sleeve band flowing cleanly into the side panel!
        ctx.beginPath();
        ctx.moveTo(dir * 134, -20);
        ctx.lineTo(dir * 124, -44);
        ctx.quadraticCurveTo(dir * 178, -56, bandOuterX, bandOuterY);
        ctx.lineTo(dir * 224, -18);
        ctx.closePath();
        ctx.fillStyle = c.lightAccent;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 4. Flush thin striped sleeve cuff tipping (dark + bright)
        fillSleeveCuffBand(ctx, dir, 0, 1, 10, c.darkBlock, c.ink);
        strokeSleeveCuffLine(ctx, dir, 0, 1, 4.5, c.lightAccent, 2.4, true);
      }
      ctx.restore();
    }
  } else if (templateId === 'puma-2024') {
    // ═══════════════════════════════════════════════════════════════════
    // 7. PUMA 2024 ULTRAWEAVE (image_21909201.png)
    // Mathematically clipped strictly OUTSIDE the exact curved tailoring seam
    // and strictly at y >= -22 (flush with armpit) so ZERO double-lines or overhangs exist!
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      for (const dir of [-1, 1] as const) {
        // Flush solid dark ribbed sleeve cuffs
        fillSleeveCuffBand(ctx, dir, 0, 1, 14, c.darkBlock, c.ink);

        if (view === 'front') {
          // Clip side gusset & diagonal waist stripe strictly to the EXACT exterior of the tailoring seam
          // and strictly below the armpit line (y >= -22)!
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(dir * 118, -22);
          ctx.bezierCurveTo(dir * 112, 48, dir * 105, 134, dir * 82, 224);
          ctx.lineTo(dir * 138, 224);
          ctx.lineTo(dir * 138, -22);
          ctx.closePath();
          ctx.clip();

          // Upper dark side gusset from armpit (y=-22) down to diagonal waist slash
          ctx.beginPath();
          ctx.moveTo(dir * 92, -22);
          ctx.lineTo(dir * 138, -22);
          ctx.lineTo(dir * 138, 102);
          ctx.lineTo(dir * 92, 64);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();

          // Bold diagonal bright cream waist slash angling downward-outward
          ctx.beginPath();
          ctx.moveTo(dir * 92, 64);
          ctx.lineTo(dir * 138, 102);
          ctx.lineTo(dir * 138, 128);
          ctx.lineTo(dir * 92, 90);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();

          // Crisp diagonal separator lines ONLY (never re-stroking outer or inner clip edges!)
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.45;
          ctx.beginPath();
          ctx.moveTo(dir * 92, 64);
          ctx.lineTo(dir * 138, 102);
          ctx.moveTo(dir * 92, 90);
          ctx.lineTo(dir * 138, 128);
          ctx.stroke();

          ctx.restore();
        } else {
          // Back dark upper side gussets flush at y = -22 meeting the continuous curved cream belt!
          ctx.beginPath();
          ctx.moveTo(dir * 122, -22);
          ctx.lineTo(dir * 138, -22);
          ctx.lineTo(dir * 138, 74);
          ctx.lineTo(dir * 116, 82);
          ctx.quadraticCurveTo(dir * 119, 26, dir * 122, -22);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.35;
          ctx.stroke();
        }
      }

      // Back: iconic continuous curved horizontal cream belt sweeping smoothly across lower-mid back!
      if (view === 'back') {
        ctx.beginPath();
        ctx.moveTo(-138, 70);
        ctx.quadraticCurveTo(0, 114, 138, 70);
        ctx.lineTo(138, 94);
        ctx.quadraticCurveTo(0, 138, -138, 94);
        ctx.closePath();
        ctx.fillStyle = c.lightAccent;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    if (seamP > 0.01) {
      ctx.save();
      ctx.globalAlpha = seamP;
      ctx.strokeStyle = c.seamInk;
      ctx.lineWidth = 1.45;
      for (const dir of [-1, 1] as const) {
        // Set-in sleeve armhole seam flush to shoulder edge
        ctx.beginPath();
        ctx.moveTo(dir * 112, -184);
        ctx.quadraticCurveTo(dir * 102, -98, dir * 134, -22);
        ctx.stroke();

        if (view === 'front') {
          // Subtle upper-shoulder horizontal yoke seam tucked under collar edge -> exact armhole top!
          ctx.beginPath();
          ctx.moveTo(dir * 48, -190);
          ctx.quadraticCurveTo(dir * 82, -190, dir * 112, -182);
          ctx.stroke();

          // Single unified curved vertical tailoring seam matching the EXACT clip boundary of the side panel!
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.45;
          ctx.beginPath();
          ctx.moveTo(dir * 118, -22);
          ctx.bezierCurveTo(dir * 112, 48, dir * 105, 134, dir * 82, 224);
          ctx.stroke();
          ctx.strokeStyle = c.seamInk;
        }
      }
      ctx.restore();
    }
  } else if (templateId === 'adidas-spain-retro') {
    // ═══════════════════════════════════════════════════════════════════
    // 8. ADIDAS RETRÔ 94 POLO (image_0ab3f19b.png)
    // Flowing dark lower-sleeve + continuous vertical side panel, full-length
    // 3 shoulder stripes, arched back yoke dome & gold back-flank crescent
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      for (const dir of [-1, 1] as const) {
        const [splitCuffX, splitCuffY] = sleeveCuffPoint(dir, 0.48, -4);

        if (view === 'front') {
          // 1. Continuous dark lower-sleeve + vertical full-length torso side panel
          ctx.beginPath();
          ctx.moveTo(dir * 64, -186);
          ctx.quadraticCurveTo(dir * 138, -142, splitCuffX, splitCuffY);
          ctx.lineTo(dir * 224, -18);
          ctx.lineTo(dir * 136, -22);
          ctx.lineTo(dir * 136, 226);
          ctx.lineTo(dir * 107, 226);
          ctx.lineTo(dir * 107, -22);
          ctx.bezierCurveTo(dir * 105, -96, dir * 94, -152, dir * 56, -188);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.45;
          ctx.stroke();

          // 2. Full-length 3 Adidas shoulder stripes along upper body-colored sleeve strip!
          drawShoulderThreeStripes(ctx, dir, 48, 250, c.lightAccent, 5.2, 3.6);
        } else {
          // Back: golden-accent crescent peek on upper torso flank (drawn beneath dark arch!)
          ctx.beginPath();
          ctx.moveTo(dir * 106, -28);
          ctx.lineTo(dir * 136, -24);
          ctx.lineTo(dir * 136, 62);
          ctx.quadraticCurveTo(dir * 116, 18, dir * 106, -28);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();

          // Back: continuous dark lower-sleeve + sweeping upper-shoulder arch + straight side panel
          ctx.beginPath();
          ctx.moveTo(dir * 52, -198);
          ctx.bezierCurveTo(dir * 102, -162, dir * 138, -118, splitCuffX, splitCuffY);
          ctx.lineTo(dir * 224, -18);
          ctx.lineTo(dir * 136, -22);
          ctx.lineTo(dir * 136, 226);
          ctx.lineTo(dir * 107, 226);
          ctx.lineTo(dir * 107, -18);
          ctx.bezierCurveTo(dir * 104, -118, dir * 84, -172, dir * 52, -198);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.45;
          ctx.stroke();
        }

        // 3. Double-band tipping cuff (body inner + lightAccent outer edge)
        fillSleeveCuffBand(ctx, dir, 0, 1, 13, c.body, c.ink);
        fillSleeveCuffBand(ctx, dir, 0, 1, 6.2, c.lightAccent);
        strokeSleeveCuffLine(ctx, dir, 0, 1, 6.2, c.ink, 1.15, true);
      }

      ctx.restore();
    }

    if (seamP > 0.01 && view === 'back') {
      ctx.save();
      ctx.globalAlpha = seamP;
      // Signature arched upper-back dome seam curving across shoulder blades
      ctx.strokeStyle = c.seamInk;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(-104, -46);
      ctx.bezierCurveTo(-96, -158, -54, -192, 0, -192);
      ctx.bezierCurveTo(54, -192, 96, -158, 104, -46);
      ctx.stroke();
      ctx.restore();
    }
  } else if (templateId === 'adidas-2026-v') {
    // ═══════════════════════════════════════════════════════════════════
    // 9. ADIDAS 2026 CLÁSSICO (image_74467226.png)
    // Full-length 3 dark shoulder stripes, clean set-in sleeves, sleek tapered
    // upper-flank dark wedges & double-trimmed cuffs
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      for (const dir of [-1, 1] as const) {
        if (view === 'front') {
          // 1. Full-length 3 bold Adidas shoulder stripes from collar to cuff
          drawShoulderThreeStripes(ctx, dir, 46, 250, c.darkBlock, 5.2, 3.8);

          // 2. Tapered dark upper-flank side gusset curving from armpit to mid-waist
          ctx.beginPath();
          ctx.moveTo(dir * 136, -22);
          ctx.lineTo(dir * 114, -22);
          ctx.bezierCurveTo(dir * 116, 36, dir * 124, 88, dir * 136, 134);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.35;
          ctx.stroke();
        } else {
          // Back: bold curved dark upper-flank side wedge
          ctx.beginPath();
          ctx.moveTo(dir * 136, -22);
          ctx.lineTo(dir * 108, -22);
          ctx.quadraticCurveTo(dir * 114, 46, dir * 136, 118);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.35;
          ctx.stroke();
        }

        // 3. Double-trimmed cuffs (darkBlock outer + crisp lightAccent inner stripe)
        fillSleeveCuffBand(ctx, dir, 0, 1, 11.5, c.darkBlock, c.ink);
        strokeSleeveCuffLine(ctx, dir, 0, 1, 6.2, c.lightAccent, 2.8, true);
      }

      ctx.restore();
    }

    if (seamP > 0.01) {
      ctx.save();
      ctx.globalAlpha = seamP;
      ctx.strokeStyle = c.seamInk;
      ctx.lineWidth = 1.45;
      for (const dir of [-1, 1] as const) {
        // Set-in sleeve armhole seam
        ctx.beginPath();
        ctx.moveTo(dir * 116, -182);
        ctx.quadraticCurveTo(dir * 106, -98, dir * 134, -22);
        ctx.stroke();

        // Subtle curved lower side tailoring seam continuing to hem
        ctx.beginPath();
        ctx.moveTo(dir * 114, -22);
        ctx.bezierCurveTo(dir * 116, 56, dir * 122, 132, dir * 132, 200);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (templateId === 'adidas-japan-98') {
    // ═══════════════════════════════════════════════════════════════════
    // 10. ADIDAS 98 RAGLAN V (image_a367517e.png)
    // Dark upper raglan shoulder strip with 3 bright full-length stripes,
    // fiery curved accent side flares & 2-tone contrast cuffs
    // ═══════════════════════════════════════════════════════════════════
    const stripeFill = hexLuminance(c.panelContrast) < 0.35 ? '#F5F4EE' : c.darkBlock;
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      for (const dir of [-1, 1] as const) {
        const [capCuffX, capCuffY] = sleeveCuffPoint(dir, 0.36, -4);

        // 1. Upper dark shoulder raglan cap (front & back)
        ctx.beginPath();
        ctx.moveTo(dir * 48, -214);
        ctx.lineTo(dir * 132, -174);
        ctx.lineTo(dir * 254, -120);
        ctx.lineTo(capCuffX, capCuffY);
        ctx.quadraticCurveTo(dir * 158, -124, dir * 104, -138);
        ctx.quadraticCurveTo(dir * 78, -162, dir * 48, -184);
        ctx.closePath();
        ctx.fillStyle = c.panelContrast;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 2. Front: 3 crisp bright Adidas stripes running full length along dark shoulder cap
        if (view === 'front') {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(dir * 46, -214);
          ctx.lineTo(dir * 132, -174);
          ctx.lineTo(dir * 254, -120);
          ctx.lineTo(capCuffX, capCuffY);
          ctx.quadraticCurveTo(dir * 158, -124, dir * 104, -138);
          ctx.lineTo(dir * 46, -184);
          ctx.closePath();
          ctx.clip();
          drawShoulderThreeStripes(ctx, dir, 48, 252, stripeFill, 4.8, 3.4);
          ctx.restore();
        }

        // 3. Bold curved contrast side flare panel sweeping from armpit down waist
        ctx.beginPath();
        ctx.moveTo(dir * 136, -22);
        ctx.lineTo(dir * 112, -22);
        ctx.bezierCurveTo(dir * 98, 28, dir * 114, 102, dir * 136, 162);
        ctx.closePath();
        ctx.fillStyle = c.piping;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.45;
        ctx.stroke();

        // 4. 2-band contrast cuff (panelContrast inner + bright piping outer edge)
        fillSleeveCuffBand(ctx, dir, 0, 1, 11.5, c.panelContrast, c.ink);
        fillSleeveCuffBand(ctx, dir, 0, 1, 5.2, c.piping);
        strokeSleeveCuffLine(ctx, dir, 0, 1, 5.2, c.ink, 1.1, true);
      }

      ctx.restore();
    }

    if (seamP > 0.01) {
      ctx.save();
      ctx.globalAlpha = seamP;
      ctx.strokeStyle = c.seamInk;
      ctx.lineWidth = 1.45;
      if (view === 'front') {
        for (const dir of [-1, 1] as const) {
          // Curved raglan front seam
          ctx.beginPath();
          ctx.moveTo(dir * 52, -180);
          ctx.bezierCurveTo(dir * 96, -148, dir * 110, -84, dir * 112, -22);
          ctx.stroke();
        }
      } else {
        // Arched raglan back dome seam
        ctx.beginPath();
        ctx.moveTo(-112, -22);
        ctx.bezierCurveTo(-104, -138, -56, -188, 0, -188);
        ctx.bezierCurveTo(56, -188, 104, -138, 112, -22);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (templateId === 'nike-retro-polo-00s') {
    // ═══════════════════════════════════════════════════════════════════
    // 11. NIKE POLO 2000s (image_a2ea3796.png)
    // Raglan seams, mid-sleeve architectural contrast inset block, sharp
    // tapered bright boomerang side blades & micro-checkered narrow cuffs
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      for (const dir of [-1, 1] as const) {
        // 1. Mid-sleeve rectangular/curved architectural contrast inset block
        ctx.beginPath();
        ctx.moveTo(dir * 122, -88);
        ctx.lineTo(dir * 184, -68);
        ctx.lineTo(dir * 172, -18);
        ctx.lineTo(dir * 134, -22);
        ctx.quadraticCurveTo(dir * 124, -52, dir * 122, -88);
        ctx.closePath();
        ctx.fillStyle = c.panelContrast;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.35;
        ctx.stroke();

        // 2. Sharp tapered boomerang blade side panel (matching front & back!)
        ctx.beginPath();
        ctx.moveTo(dir * 136, -22);
        ctx.lineTo(dir * 106, -22);
        ctx.lineTo(dir * 108, 42);
        ctx.lineTo(dir * 136, 156);
        ctx.closePath();
        ctx.fillStyle = c.lightAccent;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 3. Narrow cuff with distinctive micro-checkered/dashed accent trim
        fillSleeveCuffBand(ctx, dir, 0, 1, 10.5, c.darkBlock, c.ink);
        ctx.save();
        ctx.setLineDash([3.2, 2.8]);
        strokeSleeveCuffLine(ctx, dir, 0, 1, 3.6, c.lightAccent, 2.2, true);
        ctx.lineDashOffset = 3.0;
        strokeSleeveCuffLine(ctx, dir, 0, 1, 6.8, c.lightAccent, 2.2, true);
        ctx.restore();
      }

      ctx.restore();
    }

    if (seamP > 0.01) {
      ctx.save();
      ctx.globalAlpha = seamP;
      ctx.strokeStyle = c.seamInk;
      ctx.lineWidth = 1.4;
      if (view === 'front') {
        for (const dir of [-1, 1] as const) {
          // Graceful raglan curve flowing into vertical princess tailoring seam
          ctx.beginPath();
          ctx.moveTo(dir * 52, -186);
          ctx.bezierCurveTo(dir * 98, -148, dir * 106, -84, dir * 106, -22);
          ctx.lineTo(dir * 104, 214);
          ctx.stroke();
        }
      } else {
        // Arched upper-back dome seam + vertical lower side seams
        ctx.beginPath();
        ctx.moveTo(-104, 214);
        ctx.lineTo(-106, -22);
        ctx.bezierCurveTo(-102, -138, -56, -188, 0, -188);
        ctx.bezierCurveTo(56, -188, 102, -138, 106, -22);
        ctx.lineTo(104, 214);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (templateId === 'nike-2024-pro') {
    // ═══════════════════════════════════════════════════════════════════
    // 12. NIKE 2024 VAPOR (image_83618b28.png)
    // Diagonal shoulder piping dart, underarm contrast band, split 2-tone
    // cuffs (upper accent / lower panelContrast), sleek full-length side panels
    // & sharp upper-flank flash insert
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      for (const dir of [-1, 1] as const) {
        const [bandCuffX, bandCuffY] = sleeveCuffPoint(dir, 0.68, -4);

        // 1. Full-length sleek tapered side panel (panelContrast)
        ctx.beginPath();
        ctx.moveTo(dir * 136, -22);
        ctx.lineTo(dir * 112, -22);
        ctx.bezierCurveTo(dir * 104, 48, dir * 106, 134, dir * 110, 224);
        ctx.lineTo(dir * 136, 224);
        ctx.closePath();
        ctx.fillStyle = c.panelContrast;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 2. Sharp upper-flank contrast flash insert right below armpit
        if (view === 'back') {
          ctx.beginPath();
          ctx.moveTo(dir * 136, -22);
          ctx.lineTo(dir * 110, -22);
          ctx.lineTo(dir * 116, 72);
          ctx.quadraticCurveTo(dir * 124, 26, dir * 136, -22);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();

          // Inner bright white/piping highlight sliver inside back flank flash
          ctx.beginPath();
          ctx.moveTo(dir * 134, -22);
          ctx.lineTo(dir * 122, -22);
          ctx.lineTo(dir * 118, 44);
          ctx.closePath();
          ctx.fillStyle = c.piping;
          ctx.fill();
        } else {
          // Subtle front armpit flash peek
          ctx.beginPath();
          ctx.moveTo(dir * 136, -22);
          ctx.lineTo(dir * 127, -22);
          ctx.lineTo(dir * 136, 26);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
        }

        // 3. Lower-sleeve horizontal contrast underarm panel
        ctx.beginPath();
        ctx.moveTo(dir * 134, -22);
        ctx.lineTo(dir * 126, -46);
        ctx.quadraticCurveTo(dir * 176, -54, bandCuffX, bandCuffY);
        ctx.lineTo(dir * 224, -18);
        ctx.closePath();
        ctx.fillStyle = c.panelContrast;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.35;
        ctx.stroke();

        // 4. Split 2-tone sleeve cuff: upper 68% bright lightAccent, lower 32% panelContrast
        fillSleeveCuffBand(ctx, dir, 0, 0.68, 12.5, c.lightAccent, c.ink);
        fillSleeveCuffBand(ctx, dir, 0.68, 1.0, 12.5, c.panelContrast, c.ink);
      }

      ctx.restore();
    }

    if (seamP > 0.01) {
      ctx.save();
      ctx.globalAlpha = seamP;
      for (const dir of [-1, 1] as const) {
        // Set-in armhole seam
        ctx.strokeStyle = c.seamInk;
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(dir * 112, -184);
        ctx.quadraticCurveTo(dir * 104, -100, dir * 134, -22);
        ctx.stroke();

        // Iconic Nike Vapor angled shoulder contrast piping dart (front & back!)
        ctx.strokeStyle = c.lightAccent;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(dir * 52, -198);
        ctx.quadraticCurveTo(dir * 86, -188, dir * 112, -158);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (templateId === 'adidas-raglan-block-crew') {
    // ═══════════════════════════════════════════════════════════════════
    // 13. ADIDAS RAGLAN BICOLOR (image_54bd5195.png)
    // Clean solid torso, 2-piece split raglan sleeves (dark upper shoulder cap
    // + bright outer sleeve block), 3 stripes inside shoulder cap & 3-stripe cuffs
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      for (const dir of [-1, 1] as const) {
        // 1. Dark upper raglan shoulder cap
        ctx.beginPath();
        ctx.moveTo(dir * 48, -214);
        ctx.lineTo(dir * 132, -174);
        ctx.lineTo(dir * 176, -152);
        ctx.lineTo(dir * 156, -20);
        ctx.lineTo(dir * 134, -22);
        ctx.bezierCurveTo(dir * 114, -92, dir * 98, -154, dir * 48, -188);
        ctx.closePath();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.45;
        ctx.stroke();

        // 2. Front: 3 Adidas stripes clipped cleanly inside the dark upper raglan cap!
        if (view === 'front') {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(dir * 46, -214);
          ctx.lineTo(dir * 132, -174);
          ctx.lineTo(dir * 176, -152);
          ctx.lineTo(dir * 156, -20);
          ctx.lineTo(dir * 46, -160);
          ctx.closePath();
          ctx.clip();
          drawShoulderThreeStripes(ctx, dir, 48, 178, c.lightAccent, 5.2, 3.6);
          ctx.restore();
        }

        // 3. Bright contrast outer sleeve block (from mid-sleeve seam to cuff)
        ctx.beginPath();
        ctx.moveTo(dir * 176, -152);
        ctx.lineTo(dir * 254, -120);
        ctx.lineTo(dir * 224, -18);
        ctx.lineTo(dir * 156, -20);
        ctx.closePath();
        ctx.fillStyle = c.lightAccent;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.45;
        ctx.stroke();

        // 4. 3-stripe ribbed cuff (dark - light - dark) flush edge-to-edge!
        fillSleeveCuffBand(ctx, dir, 0, 1, 12.5, c.darkBlock, c.ink);
        strokeSleeveCuffLine(ctx, dir, 0, 1, 6.2, c.lightAccent, 3.4, true);
      }

      ctx.restore();
    }
  } else if (templateId === 'adidas-raglan-center') {
    // ═══════════════════════════════════════════════════════════════════
    // 14. ADIDAS RAGLAN CENTRAL (image_35354abb.png)
    // Clean solid torso, centered crest, 2-piece split raglan sleeves (dark
    // upper shoulder cap + bright outer sleeve), back top shoulder trim &
    // solid body-colored cuffs
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      for (const dir of [-1, 1] as const) {
        // 1. Dark upper raglan shoulder cap
        ctx.beginPath();
        ctx.moveTo(dir * 48, -214);
        ctx.lineTo(dir * 132, -174);
        ctx.lineTo(dir * 176, -152);
        ctx.lineTo(dir * 156, -20);
        ctx.lineTo(dir * 134, -22);
        ctx.bezierCurveTo(dir * 116, -92, dir * 100, -154, dir * 48, -188);
        ctx.closePath();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.45;
        ctx.stroke();

        // 2. Front: 3 wide Adidas stripes inside dark shoulder cap; Back: crisp top shoulder trim
        if (view === 'front') {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(dir * 46, -214);
          ctx.lineTo(dir * 132, -174);
          ctx.lineTo(dir * 176, -152);
          ctx.lineTo(dir * 156, -20);
          ctx.lineTo(dir * 46, -160);
          ctx.closePath();
          ctx.clip();
          drawShoulderThreeStripes(ctx, dir, 48, 178, c.lightAccent, 5.4, 3.8);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.moveTo(dir * 48, -214);
          ctx.lineTo(dir * 132, -174);
          ctx.lineTo(dir * 176, -152);
          ctx.lineTo(dir * 172, -142);
          ctx.lineTo(dir * 130, -164);
          ctx.lineTo(dir * 48, -202);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }

        // 3. Bright contrast outer sleeve block
        ctx.beginPath();
        ctx.moveTo(dir * 176, -152);
        ctx.lineTo(dir * 254, -120);
        ctx.lineTo(dir * 224, -18);
        ctx.lineTo(dir * 156, -20);
        ctx.closePath();
        ctx.fillStyle = c.lightAccent;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.45;
        ctx.stroke();

        // 4. Solid body-colored sleeve cuff contrasting cleanly against light outer sleeve!
        fillSleeveCuffBand(ctx, dir, 0, 1, 12.5, c.body, c.ink);
      }

      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Renders the EXACT bespoke collar (FRONT and BACK!) for each of the 7 official pro templates.
 * Drawn AFTER the silhouette outline so collar geometry is razor-sharp and never sliced by the neck line.
 */
export function drawProTemplateCollar(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  templateId: ProTemplateId,
  view: 'front' | 'back',
  progress: number
) {
  if (progress <= 0.01) return;
  const p = easeOutCubic(progress);
  const c = resolveProColors(concept);

  ctx.save();
  ctx.globalAlpha = p;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (templateId === 'nike-2002') {
    // ═══════════════════════════════════════════════════════════════════
    // 1. NIKE 2002 WAVE COLLAR (image_3f3c598c.png)
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      ctx.beginPath();
      ctx.moveTo(-56, -204);
      ctx.lineTo(-46, -214);
      ctx.quadraticCurveTo(0, -204, 46, -214);
      ctx.lineTo(56, -204);
      ctx.quadraticCurveTo(0, -190, -56, -204);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -198, 46, -205);
      ctx.bezierCurveTo(44, -172, 24, -145, 0, -141);
      ctx.bezierCurveTo(-24, -145, -44, -172, -46, -205);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-48, -206);
      ctx.quadraticCurveTo(0, -198, 48, -206);
      ctx.lineTo(44, -191);
      ctx.quadraticCurveTo(0, -186, -44, -191);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-56, -204);
      ctx.lineTo(-44, -206);
      ctx.bezierCurveTo(-40, -170, -22, -145, 0, -141);
      ctx.bezierCurveTo(22, -145, 40, -170, 44, -206);
      ctx.lineTo(56, -204);
      ctx.bezierCurveTo(53, -166, 30, -142, 12, -138);
      ctx.lineTo(0, -131);
      ctx.lineTo(-12, -138);
      ctx.bezierCurveTo(-30, -142, -53, -166, -56, -204);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  } else if (templateId === 'adidas-polo-retro') {
    // ═══════════════════════════════════════════════════════════════════
    // 2. ADIDAS POLO RETRÔ COLLAR (image_facd0314.png)
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      const traceBackPolo = () => {
        ctx.beginPath();
        ctx.moveTo(-48, -222);
        ctx.quadraticCurveTo(0, -217, 48, -222);
        ctx.lineTo(64, -198);
        ctx.quadraticCurveTo(0, -187, -64, -198);
        ctx.closePath();
      };
      traceBackPolo();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();

      ctx.save();
      traceBackPolo();
      ctx.clip();
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-66, -202);
      ctx.quadraticCurveTo(0, -191, 66, -202);
      ctx.stroke();
      ctx.restore();

      traceBackPolo();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-48, -212);
      ctx.quadraticCurveTo(0, -204, 48, -212);
      ctx.lineTo(28, -162);
      ctx.lineTo(0, -142);
      ctx.lineTo(-28, -162);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      ctx.strokeStyle = c.seamInk;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-42, -194);
      ctx.quadraticCurveTo(0, -190, 42, -194);
      ctx.stroke();
      ctx.fillStyle = shadeHex(c.innerLining, -16);
      ctx.strokeStyle = c.seamInk;
      ctx.lineWidth = 1.0;
      ctx.fillRect(-10, -190, 20, 11);
      ctx.strokeRect(-10, -190, 20, 11);

      // Open V-cut ribbed frame clipped strictly to polygon!
      const traceVRib = () => {
        ctx.beginPath();
        ctx.moveTo(-34, -168);
        ctx.lineTo(-22, -168);
        ctx.lineTo(0, -144);
        ctx.lineTo(22, -168);
        ctx.lineTo(34, -168);
        ctx.lineTo(9, -134);
        ctx.lineTo(-9, -134);
        ctx.closePath();
      };
      traceVRib();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.save();
      traceVRib();
      ctx.clip();
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-30, -168);
      ctx.lineTo(0, -138);
      ctx.lineTo(30, -168);
      ctx.stroke();
      ctx.restore();
      traceVRib();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Back top collar roll
      ctx.beginPath();
      ctx.moveTo(-50, -216);
      ctx.quadraticCurveTo(0, -207, 50, -216);
      ctx.lineTo(44, -200);
      ctx.quadraticCurveTo(0, -193, -44, -200);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Pointed folded polo lapels drawn ON TOP of V-rib with clipped inner tipping
      for (const dir of [-1, 1] as const) {
        const traceLapel = () => {
          ctx.beginPath();
          ctx.moveTo(dir * 50, -216);
          ctx.lineTo(dir * 69, -192);
          ctx.lineTo(dir * 56, -157);
          ctx.lineTo(dir * 16, -162);
          ctx.lineTo(dir * 42, -202);
          ctx.closePath();
        };
        traceLapel();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();

        ctx.save();
        traceLapel();
        ctx.clip();
        ctx.strokeStyle = c.lightAccent;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(dir * 66, -196);
        ctx.lineTo(dir * 53, -162);
        ctx.lineTo(dir * 14, -167);
        ctx.stroke();
        ctx.restore();

        traceLapel();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }
    }
  } else if (templateId === 'adidas-2024') {
    // ═══════════════════════════════════════════════════════════════════
    // 3. ADIDAS 2024 TIRO / EURO 24 COLLAR (image_9eda318c.png)
    // Seamless collar-to-piping bridge with zero kink or black overlap!
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      const traceBackBand = () => {
        ctx.beginPath();
        ctx.moveTo(-56, -204);
        ctx.lineTo(-46, -212);
        ctx.quadraticCurveTo(0, -202, 46, -212);
        ctx.lineTo(56, -204);
        ctx.quadraticCurveTo(0, -191, -56, -204);
        ctx.closePath();
      };
      traceBackBand();
      ctx.fillStyle = c.body;
      ctx.fill();
      ctx.save();
      traceBackBand();
      ctx.clip();
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-50, -210);
      ctx.quadraticCurveTo(0, -200, 50, -210);
      ctx.stroke();
      ctx.restore();
      traceBackBand();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();
    } else {
      // Shaded interior back-neck opening
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -199, 46, -205);
      ctx.bezierCurveTo(44, -166, 24, -152, 0, -152);
      ctx.bezierCurveTo(-24, -152, -44, -166, -46, -205);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Back collar inner rib strip (only lower seam stroked — top is framed cleanly by the piping bridge!)
      ctx.beginPath();
      ctx.moveTo(-48, -205);
      ctx.quadraticCurveTo(0, -199, 48, -205);
      ctx.lineTo(46, -192);
      ctx.quadraticCurveTo(0, -188, -46, -192);
      ctx.closePath();
      ctx.fillStyle = c.body;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-46, -192);
      ctx.quadraticCurveTo(0, -188, 46, -192);
      ctx.stroke();

      // Lower curved crew rib band (body color)
      ctx.beginPath();
      ctx.moveTo(-55, -204);
      ctx.lineTo(-44, -204);
      ctx.bezierCurveTo(-42, -168, -22, -153, 0, -153);
      ctx.bezierCurveTo(22, -153, 42, -168, 44, -204);
      ctx.lineTo(55, -204);
      ctx.bezierCurveTo(53, -160, 28, -141, 0, -141);
      ctx.bezierCurveTo(-28, -141, -53, -160, -55, -204);
      ctx.closePath();
      ctx.fillStyle = c.body;
      ctx.fill();

      // Stroke inner U-edge and lower outer U-edge cleanly (leaving outer collar sides clean for bright piping!)
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-44, -204);
      ctx.bezierCurveTo(-42, -168, -22, -153, 0, -153);
      ctx.bezierCurveTo(22, -153, 42, -168, 44, -204);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-49, -172);
      ctx.bezierCurveTo(-42, -152, -22, -141, 0, -141);
      ctx.bezierCurveTo(22, -141, 42, -152, 49, -172);
      ctx.stroke();

      // Unbroken continuous bright piping along back-neck top & exact outer collar sides,
      // meeting the front sweeping S-curve piping at (±49, -172) with ZERO kink or extra floating lines!
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(-49, -172);
      ctx.lineTo(-54, -204);
      ctx.quadraticCurveTo(0, -198, 54, -204);
      ctx.lineTo(49, -172);
      ctx.stroke();

      // Single crisp thin dark outer hairline hugging the top back-neck edge of the bright piping
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-55.5, -205.2);
      ctx.quadraticCurveTo(0, -199.4, 55.5, -205.2);
      ctx.stroke();
    }
  } else if (templateId === 'nike-t90') {
    // ═══════════════════════════════════════════════════════════════════
    // 4. NIKE TOTAL 90 COLLAR (image_8a5d97da.png)
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      ctx.beginPath();
      ctx.moveTo(-58, -204);
      ctx.lineTo(-48, -213);
      ctx.quadraticCurveTo(0, -204, 48, -213);
      ctx.lineTo(58, -204);
      ctx.quadraticCurveTo(0, -191, -58, -204);
      ctx.closePath();
      ctx.fillStyle = c.panelContrast;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -198, 46, -205);
      ctx.bezierCurveTo(44, -168, 22, -148, 0, -143);
      ctx.bezierCurveTo(-22, -148, -44, -168, -46, -205);
      ctx.closePath();
      ctx.fillStyle = shadeHex(c.panelContrast, -22);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-48, -206);
      ctx.quadraticCurveTo(0, -199, 48, -206);
      ctx.lineTo(45, -192);
      ctx.quadraticCurveTo(0, -187, -45, -192);
      ctx.closePath();
      ctx.fillStyle = c.panelContrast;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = 'rgba(220, 220, 226, 0.45)';
      ctx.fillRect(-10, -189, 20, 10);

      const traceT90Collar = () => {
        ctx.beginPath();
        ctx.moveTo(-58, -204);
        ctx.lineTo(-44, -205);
        ctx.bezierCurveTo(-40, -169, -20, -150, 0, -143);
        ctx.bezierCurveTo(20, -150, 40, -169, 44, -205);
        ctx.lineTo(58, -204);
        ctx.lineTo(68, -172);
        ctx.quadraticCurveTo(36, -154, 0, -134);
        ctx.quadraticCurveTo(-36, -154, -68, -172);
        ctx.closePath();
      };

      traceT90Collar();
      ctx.fillStyle = c.panelContrast;
      ctx.fill();

      // Clipped crisp bright inner-V accent trim at center bottom
      ctx.save();
      traceT90Collar();
      ctx.clip();
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-25, -158);
      ctx.quadraticCurveTo(-10, -147, 0, -142);
      ctx.quadraticCurveTo(10, -147, 25, -158);
      ctx.stroke();
      ctx.restore();

      traceT90Collar();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  } else if (templateId === 'adidas-teamgeist-06') {
    // ═══════════════════════════════════════════════════════════════════
    // 5. ADIDAS TEAMGEIST 06 COLLAR (image_8e6d08a3.png)
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      const traceBackBand = () => {
        ctx.beginPath();
        ctx.moveTo(-56, -204);
        ctx.lineTo(-46, -213);
        ctx.quadraticCurveTo(0, -203, 46, -213);
        ctx.lineTo(56, -204);
        ctx.quadraticCurveTo(0, -191, -56, -204);
        ctx.closePath();
      };
      traceBackBand();
      ctx.fillStyle = c.body;
      ctx.fill();

      ctx.save();
      traceBackBand();
      ctx.clip();
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-58, -208);
      ctx.quadraticCurveTo(0, -197, 58, -208);
      ctx.stroke();
      ctx.restore();

      traceBackBand();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -199, 46, -205);
      ctx.bezierCurveTo(44, -166, 24, -152, 0, -152);
      ctx.bezierCurveTo(-24, -152, -44, -166, -46, -205);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Inner back-neck tape with crisp top & bottom ink outlines + center bright piping stripe
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -199, 46, -205);
      ctx.lineTo(44, -193);
      ctx.quadraticCurveTo(0, -188, -44, -193);
      ctx.closePath();
      ctx.fillStyle = c.body;
      ctx.fill();
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-45, -199);
      ctx.quadraticCurveTo(0, -194, 45, -199);
      ctx.stroke();

      // Crisp dark top & bottom borders framing the back-neck collar cleanly against off-white bg!
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -199, 46, -205);
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-44, -193);
      ctx.quadraticCurveTo(0, -188, 44, -193);
      ctx.stroke();

      const traceTeamgeistCollar = () => {
        ctx.beginPath();
        ctx.moveTo(-56, -204);
        ctx.lineTo(-43, -205);
        ctx.bezierCurveTo(-41, -168, -22, -153, 0, -153);
        ctx.bezierCurveTo(22, -153, 41, -168, 43, -205);
        ctx.lineTo(56, -204);
        ctx.bezierCurveTo(54, -158, 28, -140, 0, -140);
        ctx.bezierCurveTo(-28, -140, -54, -158, -56, -204);
        ctx.closePath();
      };

      traceTeamgeistCollar();
      ctx.fillStyle = c.body;
      ctx.fill();

      // Clipped Teamgeist vertical 3-band striped side collar insert tabs with anatomical angled split!
      ctx.save();
      traceTeamgeistCollar();
      ctx.clip();
      for (const dir of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(dir * 36, -212);
        ctx.lineTo(dir * 62, -212);
        ctx.lineTo(dir * 58, -176);
        ctx.lineTo(dir * 36, -172);
        ctx.closePath();
        ctx.fillStyle = c.lightAccent;
        ctx.fill();

        ctx.strokeStyle = c.body;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(dir * 49.5, -208);
        ctx.lineTo(dir * 45.5, -171);
        ctx.stroke();

        // Clean anatomical angled split seam strictly inside clip!
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(dir * 36, -172);
        ctx.lineTo(dir * 58, -176);
        ctx.stroke();
      }
      ctx.restore();

      traceTeamgeistCollar();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  } else if (templateId === 'adidas-originals-90s') {
    // ═══════════════════════════════════════════════════════════════════
    // 6. ADIDAS ORIGINALS 90s POLO COLLAR (image_304080e8.png)
    // Clipped 3-band lapel tipping & clipped V-rib so ZERO stripe corners ever poke out!
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      const traceBack90s = () => {
        ctx.beginPath();
        ctx.moveTo(-48, -226);
        ctx.quadraticCurveTo(0, -220, 48, -226);
        ctx.lineTo(66, -196);
        ctx.quadraticCurveTo(0, -184, -66, -196);
        ctx.closePath();
      };
      traceBack90s();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();

      ctx.save();
      traceBack90s();
      ctx.clip();
      ctx.strokeStyle = c.body;
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(-70, -203);
      ctx.quadraticCurveTo(0, -191, 70, -203);
      ctx.stroke();

      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.moveTo(-70, -197);
      ctx.quadraticCurveTo(0, -185, 70, -197);
      ctx.stroke();
      ctx.restore();

      traceBack90s();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else {
      // Interior back collar opening + neck tag
      ctx.beginPath();
      ctx.moveTo(-48, -214);
      ctx.quadraticCurveTo(0, -207, 48, -214);
      ctx.lineTo(26, -158);
      ctx.lineTo(10, -132);
      ctx.lineTo(-10, -132);
      ctx.lineTo(-26, -158);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-50, -218);
      ctx.quadraticCurveTo(0, -210, 50, -218);
      ctx.lineTo(44, -194);
      ctx.quadraticCurveTo(0, -188, -44, -194);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.strokeStyle = c.seamInk;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-9, -189, 18, 10);

      // Flat-bottomed striped V-neck rib insert clipped strictly inside V-polygon!
      const trace90sV = () => {
        ctx.beginPath();
        ctx.moveTo(-38, -166);
        ctx.lineTo(-14, -124);
        ctx.lineTo(14, -124);
        ctx.lineTo(38, -166);
        ctx.lineTo(16, -166);
        ctx.lineTo(6, -142);
        ctx.lineTo(-6, -142);
        ctx.lineTo(-16, -166);
        ctx.closePath();
      };

      // Dark center-bottom V triangle fill behind V-rib
      ctx.beginPath();
      ctx.moveTo(-20, -166);
      ctx.lineTo(-5, -139);
      ctx.lineTo(5, -139);
      ctx.lineTo(20, -166);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();

      trace90sV();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();

      ctx.save();
      trace90sV();
      ctx.clip();
      ctx.strokeStyle = c.body;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-33, -168);
      ctx.lineTo(-10, -129);
      ctx.lineTo(10, -129);
      ctx.lineTo(33, -168);
      ctx.stroke();

      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(-27, -168);
      ctx.lineTo(-7, -134);
      ctx.lineTo(7, -134);
      ctx.lineTo(27, -168);
      ctx.stroke();
      ctx.restore();

      trace90sV();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.85;
      ctx.stroke();

      // Wide structured 90s fold-down polo lapels drawn ON TOP of V-rib,
      // with 3-band outer tipping strictly CLIPPED inside each lapel polygon!
      for (const dir of [-1, 1] as const) {
        const traceLapel90s = () => {
          ctx.beginPath();
          ctx.moveTo(dir * 50, -218);
          ctx.lineTo(dir * 73, -184);
          ctx.lineTo(dir * 61, -149);
          ctx.lineTo(dir * 20, -156);
          ctx.lineTo(dir * 42, -200);
          ctx.closePath();
        };

        traceLapel90s();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();

        ctx.save();
        traceLapel90s();
        ctx.clip();
        ctx.strokeStyle = c.body;
        ctx.lineWidth = 4.0;
        ctx.beginPath();
        ctx.moveTo(dir * 65, -196);
        ctx.lineTo(dir * 51, -145);
        ctx.stroke();

        ctx.strokeStyle = c.lightAccent;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(dir * 71, -192);
        ctx.lineTo(dir * 57, -145);
        ctx.stroke();
        ctx.restore();

        traceLapel90s();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }
    }
  } else if (templateId === 'puma-2024') {
    // ═══════════════════════════════════════════════════════════════════
    // 7. PUMA 2024 ULTRAWEAVE COLLAR (image_21909201.png)
    // Two-tone split crew collar with split seam strictly CLIPPED inside
    // the collar band AND full crisp black outline around the entire U-band!
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      ctx.beginPath();
      ctx.moveTo(-56, -204);
      ctx.lineTo(-46, -213);
      ctx.quadraticCurveTo(0, -203, 46, -213);
      ctx.lineTo(56, -204);
      ctx.quadraticCurveTo(0, -191, -56, -204);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else {
      // Shaded interior back fabric
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -199, 46, -205);
      ctx.bezierCurveTo(44, -166, 24, -153, 0, -153);
      ctx.bezierCurveTo(-24, -153, -44, -166, -46, -205);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Solid dark back-neck collar rib strip inside opening
      ctx.beginPath();
      ctx.moveTo(-48, -206);
      ctx.quadraticCurveTo(0, -200, 48, -206);
      ctx.lineTo(45, -191);
      ctx.quadraticCurveTo(0, -187, -45, -191);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const tracePumaCollarBand = () => {
        ctx.beginPath();
        ctx.moveTo(-56, -204);
        ctx.lineTo(-44, -205);
        ctx.bezierCurveTo(-41, -169, -22, -154, 0, -154);
        ctx.bezierCurveTo(22, -154, 41, -169, 44, -205);
        ctx.lineTo(56, -204);
        ctx.bezierCurveTo(53, -159, 28, -141, 0, -141);
        ctx.bezierCurveTo(-28, -141, -53, -159, -56, -204);
        ctx.closePath();
      };

      // 1. Fill bright front U-band
      tracePumaCollarBand();
      ctx.fillStyle = c.lightAccent;
      ctx.fill();

      // 2. Clip strictly INSIDE the collar band for dark upper tabs + split joint seams!
      ctx.save();
      tracePumaCollarBand();
      ctx.clip();
      ctx.fillStyle = c.darkBlock;
      ctx.fillRect(-62, -214, 124, 34); // Cleanly covers y <= -180 inside the band!

      // Crisp split joint seams mathematically guaranteed NEVER to protrude outside collar!
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-60, -180);
      ctx.lineTo(-38, -180);
      ctx.moveTo(38, -180);
      ctx.lineTo(60, -180);
      ctx.stroke();
      ctx.restore();

      // 3. Crisp continuous outer + inner black outline around the ENTIRE two-tone collar!
      tracePumaCollarBand();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  } else if (templateId === 'adidas-spain-retro') {
    // ═══════════════════════════════════════════════════════════════════
    // 8. ADIDAS RETRÔ 94 POLO COLLAR (image_0ab3f19b.png)
    // Structured fold-down polo with dark V-triangle notch & 2-band outer tipping
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      const traceBack94 = () => {
        ctx.beginPath();
        ctx.moveTo(-48, -225);
        ctx.quadraticCurveTo(0, -219, 48, -225);
        ctx.lineTo(66, -196);
        ctx.quadraticCurveTo(0, -184, -66, -196);
        ctx.closePath();
      };
      traceBack94();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();

      ctx.save();
      traceBack94();
      ctx.clip();
      ctx.strokeStyle = c.body;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(-70, -202);
      ctx.quadraticCurveTo(0, -190, 70, -202);
      ctx.stroke();

      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.moveTo(-70, -196);
      ctx.quadraticCurveTo(0, -184, 70, -196);
      ctx.stroke();
      ctx.restore();

      traceBack94();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else {
      // Interior back collar opening
      ctx.beginPath();
      ctx.moveTo(-48, -212);
      ctx.quadraticCurveTo(0, -206, 48, -212);
      ctx.lineTo(28, -162);
      ctx.lineTo(-28, -162);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Inner back collar horizontal gold piping tape
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-42, -194);
      ctx.quadraticCurveTo(0, -191, 42, -194);
      ctx.stroke();

      // Back top roll
      ctx.beginPath();
      ctx.moveTo(-50, -218);
      ctx.quadraticCurveTo(0, -210, 50, -218);
      ctx.lineTo(44, -198);
      ctx.quadraticCurveTo(0, -192, -44, -198);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Signature dark V-triangle chest cutout below lapels
      ctx.beginPath();
      ctx.moveTo(-22, -164);
      ctx.lineTo(22, -164);
      ctx.lineTo(0, -132);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Structured fold-down polo lapels with clipped 2-band outer tipping (body + gold)
      for (const dir of [-1, 1] as const) {
        const traceLapel94 = () => {
          ctx.beginPath();
          ctx.moveTo(dir * 50, -218);
          ctx.lineTo(dir * 71, -186);
          ctx.lineTo(dir * 58, -153);
          ctx.lineTo(dir * 16, -160);
          ctx.lineTo(dir * 42, -200);
          ctx.closePath();
        };

        traceLapel94();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();

        ctx.save();
        traceLapel94();
        ctx.clip();
        ctx.strokeStyle = c.body;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(dir * 63, -196);
        ctx.lineTo(dir * 50, -148);
        ctx.stroke();

        ctx.strokeStyle = c.lightAccent;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(dir * 69, -192);
        ctx.lineTo(dir * 56, -148);
        ctx.stroke();
        ctx.restore();

        traceLapel94();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }
    }
  } else if (templateId === 'adidas-2026-v') {
    // ═══════════════════════════════════════════════════════════════════
    // 9. ADIDAS 2026 CLÁSSICO COLLAR (image_74467226.png)
    // Iconic notched-tip V-collar with crisp outer light trim & dark V-rib
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      // Dark curved back-neck yoke patch underneath collar
      ctx.beginPath();
      ctx.moveTo(-54, -204);
      ctx.quadraticCurveTo(0, -180, 54, -204);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const traceBack26 = () => {
        ctx.beginPath();
        ctx.moveTo(-56, -204);
        ctx.lineTo(-46, -214);
        ctx.quadraticCurveTo(0, -204, 46, -214);
        ctx.lineTo(56, -204);
        ctx.quadraticCurveTo(0, -191, -56, -204);
        ctx.closePath();
      };
      traceBack26();
      ctx.fillStyle = c.lightAccent;
      ctx.fill();

      ctx.save();
      traceBack26();
      ctx.clip();
      ctx.strokeStyle = c.darkBlock;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-56, -210);
      ctx.quadraticCurveTo(0, -200, 56, -210);
      ctx.stroke();
      ctx.restore();

      traceBack26();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();
    } else {
      // Inner lining
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -198, 46, -205);
      ctx.bezierCurveTo(42, -168, 22, -148, 0, -140);
      ctx.bezierCurveTo(-22, -148, -42, -168, -46, -205);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Inner back-neck rib band
      ctx.beginPath();
      ctx.moveTo(-48, -206);
      ctx.quadraticCurveTo(0, -199, 48, -206);
      ctx.lineTo(44, -192);
      ctx.quadraticCurveTo(0, -187, -44, -192);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Outer notched-tip V-collar band (lightAccent outer frame + darkBlock inner rib)
      const traceV26 = () => {
        ctx.beginPath();
        ctx.moveTo(-56, -204);
        ctx.lineTo(-43, -205);
        ctx.bezierCurveTo(-40, -170, -22, -150, 0, -141);
        ctx.bezierCurveTo(22, -150, 40, -170, 43, -205);
        ctx.lineTo(56, -204);
        ctx.bezierCurveTo(52, -162, 30, -139, 9, -130);
        ctx.lineTo(0, -137);
        ctx.lineTo(-9, -130);
        ctx.bezierCurveTo(-30, -139, -52, -162, -56, -204);
        ctx.closePath();
      };

      traceV26();
      ctx.fillStyle = c.lightAccent;
      ctx.fill();

      ctx.save();
      traceV26();
      ctx.clip();
      ctx.strokeStyle = c.darkBlock;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(-48, -206);
      ctx.bezierCurveTo(-44, -168, -24, -146, 0, -137);
      ctx.bezierCurveTo(24, -146, 44, -168, 48, -206);
      ctx.stroke();
      ctx.restore();

      traceV26();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  } else if (templateId === 'adidas-japan-98') {
    // ═══════════════════════════════════════════════════════════════════
    // 10. ADIDAS 98 RAGLAN V COLLAR (image_a367517e.png)
    // Flat-bottomed V-neck rib with bold bright contrast outer trim
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      const traceBack98 = () => {
        ctx.beginPath();
        ctx.moveTo(-56, -204);
        ctx.lineTo(-46, -214);
        ctx.quadraticCurveTo(0, -204, 46, -214);
        ctx.lineTo(56, -204);
        ctx.quadraticCurveTo(0, -191, -56, -204);
        ctx.closePath();
      };
      traceBack98();
      ctx.fillStyle = c.panelContrast;
      ctx.fill();

      ctx.save();
      traceBack98();
      ctx.clip();
      ctx.strokeStyle = c.piping;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-54, -212);
      ctx.quadraticCurveTo(0, -202, 54, -212);
      ctx.stroke();
      ctx.restore();

      traceBack98();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else {
      // Interior lining
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -198, 46, -205);
      ctx.lineTo(14, -140);
      ctx.lineTo(-14, -140);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Inner back-neck rib + bright top accent piping
      ctx.beginPath();
      ctx.moveTo(-48, -206);
      ctx.quadraticCurveTo(0, -199, 48, -206);
      ctx.lineTo(44, -193);
      ctx.quadraticCurveTo(0, -188, -44, -193);
      ctx.closePath();
      ctx.fillStyle = c.panelContrast;
      ctx.fill();
      ctx.strokeStyle = c.piping;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(-47, -204);
      ctx.quadraticCurveTo(0, -197, 47, -204);
      ctx.stroke();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-44, -193);
      ctx.quadraticCurveTo(0, -188, 44, -193);
      ctx.stroke();

      // Flat-bottomed dark triangle V-insert at center bottom
      ctx.beginPath();
      ctx.moveTo(-16, -152);
      ctx.lineTo(16, -152);
      ctx.lineTo(10, -137);
      ctx.lineTo(-10, -137);
      ctx.closePath();
      ctx.fillStyle = c.panelContrast;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Left & right angled V-neck rib wings with crisp bright inner piping
      const traceV98 = () => {
        ctx.beginPath();
        ctx.moveTo(-56, -204);
        ctx.lineTo(-43, -205);
        ctx.lineTo(-12, -140);
        ctx.lineTo(12, -140);
        ctx.lineTo(43, -205);
        ctx.lineTo(56, -204);
        ctx.lineTo(16, -134);
        ctx.lineTo(-16, -134);
        ctx.closePath();
      };

      traceV98();
      ctx.fillStyle = c.panelContrast;
      ctx.fill();

      ctx.save();
      traceV98();
      ctx.clip();
      ctx.strokeStyle = c.piping;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-46, -206);
      ctx.lineTo(-13, -138);
      ctx.moveTo(46, -206);
      ctx.lineTo(13, -138);
      ctx.stroke();
      ctx.restore();

      traceV98();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  } else if (templateId === 'nike-retro-polo-00s') {
    // ═══════════════════════════════════════════════════════════════════
    // 11. NIKE POLO 2000s COLLAR (image_a2ea3796.png)
    // Classic 1-button placket fold-down polo with thin accent edge piping
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      const traceBackNikePolo = () => {
        ctx.beginPath();
        ctx.moveTo(-46, -224);
        ctx.quadraticCurveTo(0, -218, 46, -224);
        ctx.lineTo(62, -197);
        ctx.quadraticCurveTo(0, -186, -62, -197);
        ctx.closePath();
      };
      traceBackNikePolo();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();

      ctx.save();
      traceBackNikePolo();
      ctx.clip();
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-64, -200);
      ctx.quadraticCurveTo(0, -189, 64, -200);
      ctx.stroke();
      ctx.restore();

      traceBackNikePolo();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else {
      // Interior back opening
      ctx.beginPath();
      ctx.moveTo(-46, -212);
      ctx.quadraticCurveTo(0, -206, 46, -212);
      ctx.lineTo(24, -160);
      ctx.lineTo(-24, -160);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Back collar roll
      ctx.beginPath();
      ctx.moveTo(-48, -217);
      ctx.quadraticCurveTo(0, -210, 48, -217);
      ctx.lineTo(42, -198);
      ctx.quadraticCurveTo(0, -193, -42, -198);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Classic centered 1-button placket box
      ctx.beginPath();
      ctx.rect(-10, -164, 20, 32);
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Accent button circle inside placket
      ctx.beginPath();
      ctx.arc(0, -148, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = c.lightAccent;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // Pointed fold-down polo lapels with fine outer lightAccent piping
      for (const dir of [-1, 1] as const) {
        const traceLapel00 = () => {
          ctx.beginPath();
          ctx.moveTo(dir * 48, -217);
          ctx.lineTo(dir * 66, -190);
          ctx.lineTo(dir * 52, -155);
          ctx.lineTo(dir * 11, -163);
          ctx.lineTo(dir * 40, -200);
          ctx.closePath();
        };
        traceLapel00();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();

        ctx.save();
        traceLapel00();
        ctx.clip();
        ctx.strokeStyle = c.lightAccent;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(dir * 63, -192);
        ctx.lineTo(dir * 49, -159);
        ctx.lineTo(dir * 10, -167);
        ctx.stroke();
        ctx.restore();

        traceLapel00();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }
    }
  } else if (templateId === 'nike-2024-pro') {
    // ═══════════════════════════════════════════════════════════════════
    // 12. NIKE 2024 VAPOR COLLAR (image_83618b28.png)
    // Signature asymmetric overlapping crew neck rib band
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      ctx.beginPath();
      ctx.moveTo(-56, -204);
      ctx.lineTo(-46, -213);
      ctx.quadraticCurveTo(0, -203, 46, -213);
      ctx.lineTo(56, -204);
      ctx.quadraticCurveTo(0, -191, -56, -204);
      ctx.closePath();
      ctx.fillStyle = c.panelContrast;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -199, 46, -205);
      ctx.bezierCurveTo(44, -166, 24, -153, 0, -153);
      ctx.bezierCurveTo(-24, -153, -44, -166, -46, -205);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Inner back-neck collar rib
      ctx.beginPath();
      ctx.moveTo(-48, -206);
      ctx.quadraticCurveTo(0, -200, 48, -206);
      ctx.lineTo(45, -191);
      ctx.quadraticCurveTo(0, -187, -45, -191);
      ctx.closePath();
      ctx.fillStyle = c.panelContrast;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const traceVaporCollar = () => {
        ctx.beginPath();
        ctx.moveTo(-56, -204);
        ctx.lineTo(-44, -205);
        ctx.bezierCurveTo(-41, -169, -22, -154, 0, -154);
        ctx.bezierCurveTo(22, -154, 41, -169, 44, -205);
        ctx.lineTo(56, -204);
        ctx.bezierCurveTo(53, -158, 28, -140, 0, -140);
        ctx.bezierCurveTo(-28, -140, -53, -158, -56, -204);
        ctx.closePath();
      };

      traceVaporCollar();
      ctx.fillStyle = c.panelContrast;
      ctx.fill();

      // Asymmetric Nike 2024 overlapping crossover tuck seam strictly clipped inside band!
      ctx.save();
      traceVaporCollar();
      ctx.clip();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(-28, -144);
      ctx.quadraticCurveTo(-8, -153, 10, -155);
      ctx.stroke();
      ctx.restore();

      traceVaporCollar();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  } else if (templateId === 'adidas-raglan-block-crew') {
    // ═══════════════════════════════════════════════════════════════════
    // 13. ADIDAS RAGLAN BICOLOR COLLAR (image_54bd5195.png)
    // Classic 3-stripe ribbed crew collar (dark - light - dark)
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      const traceBackRaglanCrew = () => {
        ctx.beginPath();
        ctx.moveTo(-56, -204);
        ctx.lineTo(-46, -214);
        ctx.quadraticCurveTo(0, -204, 46, -214);
        ctx.lineTo(56, -204);
        ctx.quadraticCurveTo(0, -191, -56, -204);
        ctx.closePath();
      };
      traceBackRaglanCrew();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();

      ctx.save();
      traceBackRaglanCrew();
      ctx.clip();
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-58, -207);
      ctx.quadraticCurveTo(0, -196, 58, -207);
      ctx.stroke();
      ctx.restore();

      traceBackRaglanCrew();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -199, 46, -205);
      ctx.bezierCurveTo(44, -166, 24, -153, 0, -153);
      ctx.bezierCurveTo(-24, -153, -44, -166, -46, -205);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Inner back-neck 3-stripe rib strip
      ctx.beginPath();
      ctx.moveTo(-48, -206);
      ctx.quadraticCurveTo(0, -200, 48, -206);
      ctx.lineTo(45, -192);
      ctx.quadraticCurveTo(0, -187, -45, -192);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(-46, -199);
      ctx.quadraticCurveTo(0, -193, 46, -199);
      ctx.stroke();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-48, -206);
      ctx.quadraticCurveTo(0, -200, 48, -206);
      ctx.moveTo(-45, -192);
      ctx.quadraticCurveTo(0, -187, 45, -192);
      ctx.stroke();

      const traceRaglanCrewBand = () => {
        ctx.beginPath();
        ctx.moveTo(-56, -204);
        ctx.lineTo(-43, -205);
        ctx.bezierCurveTo(-40, -169, -22, -154, 0, -154);
        ctx.bezierCurveTo(22, -154, 40, -169, 43, -205);
        ctx.lineTo(56, -204);
        ctx.bezierCurveTo(53, -157, 28, -139, 0, -139);
        ctx.bezierCurveTo(-28, -139, -53, -157, -56, -204);
        ctx.closePath();
      };

      traceRaglanCrewBand();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();

      ctx.save();
      traceRaglanCrewBand();
      ctx.clip();
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(-50, -206);
      ctx.bezierCurveTo(-47, -163, -25, -146.5, 0, -146.5);
      ctx.bezierCurveTo(25, -146.5, 47, -163, 50, -206);
      ctx.stroke();
      ctx.restore();

      traceRaglanCrewBand();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  } else if (templateId === 'adidas-raglan-center') {
    // ═══════════════════════════════════════════════════════════════════
    // 14. ADIDAS RAGLAN CENTRAL COLLAR (image_35354abb.png)
    // Wide solid bright overlapping wrap-over crew collar
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      ctx.beginPath();
      ctx.moveTo(-56, -204);
      ctx.lineTo(-46, -214);
      ctx.quadraticCurveTo(0, -204, 46, -214);
      ctx.lineTo(56, -204);
      ctx.quadraticCurveTo(0, -191, -56, -204);
      ctx.closePath();
      ctx.fillStyle = c.lightAccent;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -199, 46, -205);
      ctx.bezierCurveTo(44, -166, 24, -153, 0, -153);
      ctx.bezierCurveTo(-24, -153, -44, -166, -46, -205);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Solid bright back-neck inner rib strip
      ctx.beginPath();
      ctx.moveTo(-48, -206);
      ctx.quadraticCurveTo(0, -200, 48, -206);
      ctx.lineTo(45, -191);
      ctx.quadraticCurveTo(0, -187, -45, -191);
      ctx.closePath();
      ctx.fillStyle = c.lightAccent;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const traceWrapCrew = () => {
        ctx.beginPath();
        ctx.moveTo(-57, -204);
        ctx.lineTo(-43, -205);
        ctx.bezierCurveTo(-40, -169, -22, -154, 0, -154);
        ctx.bezierCurveTo(22, -154, 40, -169, 43, -205);
        ctx.lineTo(57, -204);
        ctx.bezierCurveTo(54, -155, 29, -137, 0, -137);
        ctx.bezierCurveTo(-29, -137, -54, -155, -57, -204);
        ctx.closePath();
      };

      traceWrapCrew();
      ctx.fillStyle = c.lightAccent;
      ctx.fill();

      // Signature diagonal wrap-over crossover seam clipped inside wide crew band!
      ctx.save();
      traceWrapCrew();
      ctx.clip();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(-26, -141);
      ctx.quadraticCurveTo(-6, -152, 14, -155);
      ctx.stroke();
      ctx.restore();

      traceWrapCrew();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Tailored double-needle stitching along curved bottom hem & angled sleeve cuffs
 * matching the exact cuff depth of each official template so stitches never collide with seams.
 */
export function drawProTemplateStitching(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  templateId: ProTemplateId,
  view: 'front' | 'back',
  outlineProgress: number,
  baseFillProgress: number
) {
  if (outlineProgress <= 0.85) return;
  const c = resolveProColors(concept);

  ctx.save();
  traceProTemplateSilhouette(ctx);
  ctx.clip();

  const stitchColor =
    hexLuminance(c.body) < 0.14
      ? 'rgba(255, 255, 255, 0.24)'
      : 'rgba(20, 20, 24, 0.40)';

  ctx.strokeStyle = stitchColor;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3.6, 2.8]);

  // Curved bottom hem twin-needle stitch following droptail curve cleanly edge-to-edge
  const hemYOffset = view === 'front' ? -10 : -7;
  for (const dy of [0, 3.6]) {
    ctx.beginPath();
    ctx.moveTo(-134, 200 + hemYOffset + dy);
    ctx.bezierCurveTo(
      -102,
      212 + hemYOffset + dy,
      -46,
      216 + hemYOffset + dy,
      0,
      216 + hemYOffset + dy
    );
    ctx.bezierCurveTo(
      46,
      216 + hemYOffset + dy,
      102,
      212 + hemYOffset + dy,
      134,
      200 + hemYOffset + dy
    );
    ctx.stroke();
  }

  // Sleeve cuff topstitch placed cleanly inward from each template's specific cuff width!
  // On nike-2002 & nike-t90, split cuffs already have crisp hem seams, so skip redundant dashed stitch
  const cuffStitchOffset: Record<ProTemplateId, number | null> = {
    'nike-2002': null,
    'adidas-polo-retro': 16.5,
    'adidas-2024': 16.5,
    'nike-t90': null,
    'adidas-teamgeist-06': 14.5,
    'adidas-originals-90s': 13.5,
    'puma-2024': 17.5,
    'adidas-spain-retro': 16.5,
    'adidas-2026-v': 15.0,
    'adidas-japan-98': 15.0,
    'nike-retro-polo-00s': 14.0,
    'nike-2024-pro': null,
    'adidas-raglan-block-crew': 16.0,
    'adidas-raglan-center': 16.0,
  };
  const stitchOffset = cuffStitchOffset[templateId];
  if (stitchOffset !== null) {
    for (const dir of [-1, 1] as const) {
      strokeSleeveCuffLine(ctx, dir, 0, 1, stitchOffset, stitchColor, 1.1, true);
    }
  }
  ctx.setLineDash([]);

  // Subtle authentic woven hem jock-tag on lower front hem
  if (view === 'front' && baseFillProgress > 0.7) {
    const tagX = 92;
    const tagY = 179;
    const tagW = 24;
    const tagH = 11;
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
    ctx.globalAlpha = clamp01((baseFillProgress - 0.7) / 0.3) * 0.88;
    ctx.fillStyle = tagBg;
    ctx.beginPath();
    ctx.roundRect(tagX, tagY, tagW, tagH, 2);
    ctx.fill();
    ctx.strokeStyle = tagBorder;
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.fillStyle = tagBorder;
    ctx.fillRect(tagX + 3.5, tagY + 3.5, 4.5, 4);
    ctx.fillRect(tagX + 10, tagY + 4, 10, 1.2);
    ctx.fillRect(tagX + 10, tagY + 6.4, 7, 1.1);
  }

  ctx.restore();
}
