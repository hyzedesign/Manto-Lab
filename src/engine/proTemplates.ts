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

  const darkBlock = pickDistinct(
    [palette.collar, palette.secondary, darkFallback],
    [body],
    42
  );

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

  const innerLining =
    bodyLum < 0.14 ? shadeHex(body, 14) : shadeHex(body, -28);

  return {
    body,
    darkBlock,
    panelContrast,
    lightAccent,
    piping,
    innerLining,
    ink: '#17171B',
    seamInk: bodyLum < 0.12 ? 'rgba(255, 255, 255, 0.26)' : 'rgba(20, 20, 24, 0.56)',
  };
}

/**
 * Helper to draw a cuff band along the angled sleeve opening (±248,-118) -> (±222,-20)
 * tStart and tEnd in [0..1] along top->bottom of cuff opening, depth = inward width in px
 */
function fillSleeveCuffBand(
  ctx: CanvasRenderingContext2D,
  dir: -1 | 1,
  tStart: number,
  tEnd: number,
  depth: number,
  fill: string,
  stroke?: string
) {
  // Sleeve edge vector from top (248, -118) to bottom (222, -20)
  // Inward perpendicular unit vector pointing into sleeve body:
  // edge = (-26, 98), length = 101.39 -> inward normal ≈ (-0.9666, -0.2564)
  const nx = -0.9666 * dir;
  const ny = -0.2564;

  const x0 = dir * (248 + (222 - 248) * tStart);
  const y0 = -118 + (-20 - -118) * tStart;
  const x1 = dir * (248 + (222 - 248) * tEnd);
  const y1 = -118 + (-20 - -118) * tEnd;

  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x1 + nx * depth, y1 + ny * depth);
  ctx.lineTo(x0 + nx * depth, y0 + ny * depth);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

/**
 * Helper to stroke a crisp line parallel to the angled sleeve cuff at `offsetInward` px inside the opening
 */
function strokeSleeveCuffLine(
  ctx: CanvasRenderingContext2D,
  dir: -1 | 1,
  tStart: number,
  tEnd: number,
  offsetInward: number,
  color: string,
  lineWidth: number
) {
  const nx = -0.9666 * dir;
  const ny = -0.2564;

  const x0 = dir * (248 + (222 - 248) * tStart) + nx * offsetInward;
  const y0 = -118 + (-20 - -118) * tStart + ny * offsetInward;
  const x1 = dir * (248 + (222 - 248) * tEnd) + nx * offsetInward;
  const y1 = -118 + (-20 - -118) * tEnd + ny * offsetInward;

  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

/**
 * Helper to draw Adidas 3 parallel stripes along the shoulder slope (±56,-204)->(±132,-174)->(±248,-118)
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
  // Piecewise slope across shoulder/sleeve:
  // x in [56..132]: y = -204 + (x - 56) * (30 / 76)
  // x in [132..248]: y = -174 + (x - 132) * (56 / 116)
  const topEdgeY = (xAbs: number) =>
    xAbs <= 132
      ? -204 + ((xAbs - 56) / 76) * 30
      : -174 + ((xAbs - 132) / 116) * 56;

  // Normal pointing downward-inward from shoulder slope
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
      ctx.lineTo(xB - dir * 1.6, yB + stripeWidth);
      ctx.lineTo(xMid - dir * 1.0, yMid + stripeWidth);
      ctx.lineTo(xA - dir * 1.4, yA + stripeWidth);
    } else {
      ctx.moveTo(xA, yA);
      ctx.lineTo(xB, yB);
      ctx.lineTo(xB - dir * 1.5, yB + stripeWidth);
      ctx.lineTo(xA - dir * 1.5, yA + stripeWidth);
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
 * Renders the subtle shaded back-hem crescent visible peeking underneath the curved front hem
 * (present on all 7 official pro flat-sketch reference sheets!)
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

  // Shaded inner back-hem lip peeking beneath the slightly higher front hem curve
  ctx.beginPath();
  ctx.moveTo(-134, 200);
  ctx.bezierCurveTo(-104, 212, -46, 215, 0, 215);
  ctx.bezierCurveTo(46, 215, 104, 212, 134, 200);
  ctx.bezierCurveTo(108, 218, 50, 223, 0, 223);
  ctx.bezierCurveTo(-50, 223, -108, 218, -134, 200);
  ctx.closePath();
  ctx.fillStyle = shadeHex(c.body, hexLuminance(c.body) < 0.14 ? -12 : -36);
  ctx.fill();

  // Crisp front hem edge contour
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(-134, 200);
  ctx.bezierCurveTo(-104, 212, -46, 215, 0, 215);
  ctx.bezierCurveTo(46, 215, 104, 212, 134, 200);
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders the exact unaltered brand panel cuts, sleeve blocks, cuffs, piping & back architecture
 * for each of the 7 official pro templates.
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

  if (templateId === 'nike-2002') {
    // ═══════════════════════════════════════════════════════════════════
    // 1. NIKE 2002 WAVE (image_3f3c598c.png)
    // ═══════════════════════════════════════════════════════════════════
    for (const dir of [-1, 1] as const) {
      if (fillP > 0.01) {
        ctx.save();
        ctx.globalAlpha = fillP;

        // Split sleeve cuff: TOP 74% dark contrast, BOTTOM 26% remains body color!
        fillSleeveCuffBand(ctx, dir, 0, 0.74, 15, c.darkBlock, c.ink);

        if (view === 'front') {
          // Curved boomerang dark side panel tapering cleanly to bottom hem corner
          ctx.beginPath();
          ctx.moveTo(dir * 134, 14);
          ctx.quadraticCurveTo(dir * 110, 68, dir * 107, 102);
          ctx.quadraticCurveTo(dir * 106, 144, dir * 134, 200);
          ctx.quadraticCurveTo(dir * 119, 144, dir * 121, 104);
          ctx.quadraticCurveTo(dir * 124, 72, dir * 134, 48);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
        } else {
          // Back rear-armhole curved boomerang wedge sweeping from upper armhole to side edge
          ctx.beginPath();
          ctx.moveTo(dir * 102, -112);
          ctx.quadraticCurveTo(dir * 104, -56, dir * 134, -22);
          ctx.lineTo(dir * 134, 18);
          ctx.quadraticCurveTo(dir * 114, -4, dir * 100, -48);
          ctx.quadraticCurveTo(dir * 96, -84, dir * 102, -112);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
        }
        ctx.restore();
      }

      if (seamP > 0.01) {
        ctx.save();
        ctx.globalAlpha = seamP;

        // Underarm horizontal-curved sleeve gusset seam meeting the split cuff cleanly at t = 0.74
        const gussetOuterX = dir * (248 + (222 - 248) * 0.74);
        const gussetOuterY = -118 + (-20 - -118) * 0.74;
        ctx.strokeStyle = c.seamInk;
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(dir * 134, -44);
        ctx.quadraticCurveTo(dir * 182, -52, gussetOuterX, gussetOuterY);
        ctx.stroke();

        // Lower 26% cuff hem line
        strokeSleeveCuffLine(ctx, dir, 0.74, 1.0, 14, c.seamInk, 1.25);

        if (view === 'front') {
          // Curved armhole seam transitioning into crisp diagonal shoulder accent piping
          ctx.strokeStyle = c.seamInk;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(dir * 134, -22);
          ctx.bezierCurveTo(dir * 106, -42, dir * 112, -116, dir * 92, -148);
          ctx.stroke();

          // Diagonal shoulder piping in accent color
          ctx.strokeStyle = c.piping;
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(dir * 112, -182);
          ctx.lineTo(dir * 92, -148);
          ctx.stroke();

          // Thin accent inner piping hugging the entire curved boomerang side panel
          ctx.strokeStyle = c.piping;
          ctx.lineWidth = 2.3;
          ctx.beginPath();
          ctx.moveTo(dir * 134, 14);
          ctx.quadraticCurveTo(dir * 109, 68, dir * 106, 102);
          ctx.quadraticCurveTo(dir * 105, 144, dir * 134, 200);
          ctx.stroke();
        } else {
          // Back curved raglan/armhole piping in accent color
          ctx.strokeStyle = c.piping;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(dir * 96, -188);
          ctx.quadraticCurveTo(dir * 98, -124, dir * 102, -96);
          ctx.quadraticCurveTo(dir * 106, -54, dir * 134, -10);
          ctx.stroke();

          ctx.strokeStyle = c.seamInk;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(dir * 100, -187);
          ctx.quadraticCurveTo(dir * 104, -122, dir * 134, -22);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  } else if (templateId === 'adidas-polo-retro') {
    // ═══════════════════════════════════════════════════════════════════
    // 2. ADIDAS POLO RETRÔ (image_facd0314.png)
    // Pure clean torso (NO side cutouts!), set-in sleeves, short shoulder stripes, striped ribbed cuffs
    // ═══════════════════════════════════════════════════════════════════
    for (const dir of [-1, 1] as const) {
      if (fillP > 0.01) {
        ctx.save();
        ctx.globalAlpha = fillP;

        // Subtle ribbed sleeve cuffs with parallel stripe
        fillSleeveCuffBand(ctx, dir, 0, 1, 13, c.darkBlock, c.ink);
        strokeSleeveCuffLine(ctx, dir, 0, 1, 6.5, c.lightAccent, 2.6);

        // Front-only short shoulder stripes stopping cleanly at the set-in armhole seam!
        if (view === 'front') {
          drawShoulderThreeStripes(
            ctx,
            dir,
            64,
            116,
            c.lightAccent,
            3.6,
            2.8,
            c.seamInk
          );
        }
        ctx.restore();
      }

      if (seamP > 0.01) {
        ctx.save();
        ctx.globalAlpha = seamP;
        // Clean set-in armhole curve (both front and back)
        ctx.strokeStyle = c.seamInk;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(dir * 116, -181);
        ctx.quadraticCurveTo(dir * 106, -102, dir * 134, -22);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else if (templateId === 'adidas-2024') {
    // ═══════════════════════════════════════════════════════════════════
    // 3. ADIDAS 2024 TIRO / EURO 24 (image_9eda318c.png)
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      // Back: full-width dark contrast lower-back hem band
      if (view === 'back') {
        ctx.beginPath();
        ctx.moveTo(-136, 126);
        ctx.quadraticCurveTo(0, 134, 136, 126);
        ctx.lineTo(136, 226);
        ctx.lineTo(-136, 226);
        ctx.closePath();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      for (const dir of [-1, 1] as const) {
        // Dark underarm sleeve wedge (both front & back)
        const wedgeOuterX = dir * (248 + (222 - 248) * 0.64);
        const wedgeOuterY = -118 + (-20 - -118) * 0.64;
        ctx.beginPath();
        ctx.moveTo(dir * 134, -22);
        ctx.quadraticCurveTo(dir * 114, -52, dir * 114, -76);
        ctx.lineTo(wedgeOuterX, wedgeOuterY);
        ctx.lineTo(dir * 222, -20);
        ctx.closePath();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Bright lower cuff tab on the outer tip of the dark sleeve wedge
        fillSleeveCuffBand(ctx, dir, 0.64, 1.0, 13, c.lightAccent, c.ink);
        // Clean upper sleeve hem stitch line
        strokeSleeveCuffLine(ctx, dir, 0, 0.64, 13, c.seamInk, 1.25);

        if (view === 'front') {
          // 3 Adidas shoulder stripes stopping mid-sleeve!
          drawShoulderThreeStripes(ctx, dir, 62, 188, c.lightAccent, 5.2, 4.0);

          // Upper sweeping cream side wing (wide at armpit, curving gracefully to point at y=112)
          ctx.beginPath();
          ctx.moveTo(dir * 112, -26);
          ctx.lineTo(dir * 134, -22);
          ctx.lineTo(dir * 134, 24);
          ctx.quadraticCurveTo(dir * 114, 62, dir * 107, 114);
          ctx.quadraticCurveTo(dir * 102, 52, dir * 112, -26);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();

          // Dark lower hip corner wedge outside the lower sweeping curve
          ctx.beginPath();
          ctx.moveTo(dir * 107, 114);
          ctx.quadraticCurveTo(dir * 124, 110, dir * 134, 102);
          ctx.lineTo(dir * 134, 198);
          ctx.quadraticCurveTo(dir * 112, 168, dir * 107, 114);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();
        } else {
          // Back: slender cream upper-side peek below armpit
          ctx.beginPath();
          ctx.moveTo(dir * 134, -22);
          ctx.lineTo(dir * 134, 66);
          ctx.quadraticCurveTo(dir * 124, 26, dir * 118, -22);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (seamP > 0.01) {
      ctx.save();
      ctx.globalAlpha = seamP;
      for (const dir of [-1, 1] as const) {
        if (view === 'front') {
          // Signature continuous bright piping from collar corner down chest/side to hem!
          ctx.strokeStyle = c.lightAccent;
          ctx.lineWidth = 2.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(dir * 48, -172);
          ctx.bezierCurveTo(dir * 96, -152, dir * 116, -98, dir * 110, -18);
          ctx.bezierCurveTo(dir * 103, 56, dir * 104, 118, dir * 112, 154);
          ctx.quadraticCurveTo(dir * 118, 178, dir * 134, 198);
          ctx.stroke();
        } else {
          // Back raglan seams curving cleanly from neck to armpit
          ctx.strokeStyle = c.seamInk;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(dir * 52, -200);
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
        const cuffBotX = 248 + (222 - 248) * 0.34;
        const cuffBotY = -118 + (-20 - -118) * 0.34;
        ctx.beginPath();
        ctx.moveTo(174, -84);
        ctx.lineTo(248, -118);
        ctx.lineTo(cuffBotX, cuffBotY);
        ctx.closePath();
        ctx.fillStyle = c.panelContrast;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Thin contrast accent trim along both sleeve openings
        fillSleeveCuffBand(ctx, -1, 0, 1, 5, c.panelContrast);
        fillSleeveCuffBand(ctx, 1, 0, 1, 5, c.panelContrast);
      } else {
        // Iconic Total 90 massive solid arched upper-back shoulder yoke dome!
        ctx.beginPath();
        ctx.moveTo(-56, -206);
        ctx.lineTo(56, -206);
        ctx.quadraticCurveTo(64, -176, 102, -148);
        ctx.quadraticCurveTo(106, -120, 96, -86);
        ctx.quadraticCurveTo(0, -138, -96, -86);
        ctx.quadraticCurveTo(-106, -120, -102, -148);
        ctx.quadraticCurveTo(-64, -176, -56, -206);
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

      // Central T90 Pentagon / Shield piping (ending in crisp downward V chevron across lower torso!)
      ctx.strokeStyle = c.panelContrast;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (view === 'front') {
        ctx.moveTo(-66, -172);
        ctx.quadraticCurveTo(-106, -144, -98, -98);
        ctx.lineTo(-93, 126);
        ctx.lineTo(0, 154);
        ctx.lineTo(93, 126);
        ctx.lineTo(98, -98);
        ctx.quadraticCurveTo(106, -144, 66, -172);
      } else {
        ctx.moveTo(-96, -86);
        ctx.lineTo(-92, 114);
        ctx.lineTo(0, 142);
        ctx.lineTo(92, 114);
        ctx.lineTo(96, -86);
      }
      ctx.stroke();

      // Subtle dark structural tailoring seams continuing down to hem & across underarm sleeves
      ctx.strokeStyle = c.seamInk;
      ctx.lineWidth = 1.3;
      for (const dir of [-1, 1] as const) {
        const lowerStartY = view === 'front' ? 126 : 114;
        ctx.beginPath();
        ctx.moveTo(dir * 93, lowerStartY);
        ctx.lineTo(dir * 99, 212);
        ctx.stroke();

        // Horizontal sleeve gusset seam line
        ctx.beginPath();
        ctx.moveTo(dir * 97, -86);
        ctx.lineTo(dir * 168, -74);
        ctx.lineTo(dir * 154, -21);
        ctx.stroke();

        // Upper-outer sleeve diagonal dart seam
        ctx.beginPath();
        ctx.moveTo(dir * 168, -74);
        ctx.lineTo(dir * 248, -118);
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
          // 1. Wide sweeping side panel + upper raglan shoulder block (panelContrast)
          ctx.beginPath();
          ctx.moveTo(dir * 54, -206);
          ctx.lineTo(dir * 132, -174);
          ctx.lineTo(dir * 184, -149);
          ctx.lineTo(dir * 166, -86);
          ctx.quadraticCurveTo(dir * 134, -84, dir * 134, -22);
          ctx.lineTo(dir * 134, 206);
          ctx.lineTo(dir * 102, 216);
          ctx.quadraticCurveTo(dir * 106, 134, dir * 96, 62);
          ctx.quadraticCurveTo(dir * 90, -34, dir * 102, -96);
          ctx.quadraticCurveTo(dir * 96, -158, dir * 54, -184);
          ctx.closePath();
          ctx.fillStyle = c.panelContrast;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // 2. Outer mid-to-cuff cream sleeve block (lightAccent)
          const midCuffX = dir * (248 + (222 - 248) * 0.56);
          const midCuffY = -118 + (-20 - -118) * 0.56;
          ctx.beginPath();
          ctx.moveTo(dir * 184, -149);
          ctx.lineTo(dir * 248, -118);
          ctx.lineTo(midCuffX, midCuffY);
          ctx.quadraticCurveTo(dir * 198, -72, dir * 166, -86);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // 3. Dark underarm sleeve block (body color)
          ctx.beginPath();
          ctx.moveTo(dir * 134, -22);
          ctx.quadraticCurveTo(dir * 124, -64, dir * 166, -86);
          ctx.quadraticCurveTo(dir * 198, -72, midCuffX, midCuffY);
          ctx.lineTo(dir * 222, -20);
          ctx.closePath();
          ctx.fillStyle = c.body;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // 4. Curved cream lower-side boomerang slash down to front hem!
          ctx.beginPath();
          ctx.moveTo(dir * 97, 62);
          ctx.quadraticCurveTo(dir * 102, 132, dir * 134, 198);
          ctx.lineTo(dir * 116, 212);
          ctx.lineTo(dir * 100, 214);
          ctx.quadraticCurveTo(dir * 108, 146, dir * 97, 62);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();

          // 5. Three Adidas shoulder stripes stopping cleanly at the cream sleeve block seam!
          drawShoulderThreeStripes(ctx, dir, 60, 180, c.lightAccent, 5.0, 3.8);

          // 6. Double-stripe Teamgeist sleeve cuff
          fillSleeveCuffBand(ctx, dir, 0, 1, 11, c.lightAccent, c.ink);
          strokeSleeveCuffLine(ctx, dir, 0, 1, 3.2, c.body, 2.2);
          strokeSleeveCuffLine(ctx, dir, 0, 1, 8.2, c.body, 2.2);
        }
      } else {
        // BACK: Iconic Teamgeist 2006 massive sweeping U-Arch outer frame around central dark oval!
        // Fill entire lower/outer frame in panelContrast first, then carve central dark oval & sleeves
        ctx.fillStyle = c.panelContrast;
        ctx.fillRect(-140, -140, 280, 370);

        for (const dir of [-1, 1] as const) {
          // Back upper-outer cream sleeve sweeping smoothly from shoulder edge to cuff
          const midCuffX = dir * (248 + (222 - 248) * 0.56);
          const midCuffY = -118 + (-20 - -118) * 0.56;
          ctx.beginPath();
          ctx.moveTo(dir * 52, -206);
          ctx.lineTo(dir * 132, -174);
          ctx.lineTo(dir * 248, -118);
          ctx.lineTo(midCuffX, midCuffY);
          ctx.quadraticCurveTo(dir * 188, -74, dir * 144, -84);
          ctx.quadraticCurveTo(dir * 112, -148, dir * 52, -206);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // Mid-sleeve vertical seam line inside back cream block
          ctx.strokeStyle = c.seamInk;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(dir * 182, -148);
          ctx.lineTo(dir * 166, -84);
          ctx.stroke();

          // Back dark underarm sleeve block
          ctx.beginPath();
          ctx.moveTo(dir * 134, -22);
          ctx.quadraticCurveTo(dir * 124, -64, dir * 166, -84);
          ctx.quadraticCurveTo(dir * 198, -72, midCuffX, midCuffY);
          ctx.lineTo(dir * 222, -20);
          ctx.closePath();
          ctx.fillStyle = c.body;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // Slender cream crescent peek on upper back side just below armpit
          ctx.beginPath();
          ctx.moveTo(dir * 134, -22);
          ctx.lineTo(dir * 134, 48);
          ctx.quadraticCurveTo(dir * 116, 12, dir * 114, -22);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Striped cuffs matching front
          fillSleeveCuffBand(ctx, dir, 0, 1, 11, c.lightAccent, c.ink);
          strokeSleeveCuffLine(ctx, dir, 0, 1, 3.2, c.body, 2.2);
          strokeSleeveCuffLine(ctx, dir, 0, 1, 8.2, c.body, 2.2);
        }

        // Massive smooth dark central Teamgeist oval on back!
        ctx.beginPath();
        ctx.moveTo(-48, -206);
        ctx.lineTo(48, -206);
        ctx.bezierCurveTo(106, -184, 114, -104, 112, 16);
        ctx.bezierCurveTo(110, 116, 68, 174, 0, 174);
        ctx.bezierCurveTo(-68, 174, -110, 116, -112, 16);
        ctx.bezierCurveTo(-114, -104, -106, -184, -48, -206);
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
    // Full dark contrast set-in sleeves + bold cream horizontal underarm band
    // + straight full-length vertical cream side panels (front & back!)
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      for (const dir of [-1, 1] as const) {
        // 1. Full dark contrast set-in sleeve (upper ~72%)
        ctx.beginPath();
        ctx.moveTo(dir * 106, -188);
        ctx.lineTo(dir * 132, -174);
        ctx.lineTo(dir * 248, -118);
        ctx.lineTo(dir * 222, -20);
        ctx.lineTo(dir * 134, -22);
        ctx.quadraticCurveTo(dir * 116, -54, dir * 112, -108);
        ctx.quadraticCurveTo(dir * 110, -152, dir * 106, -188);
        ctx.closePath();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // 2. Bold cream horizontal underarm sleeve band (bottom ~28% of sleeve)
        const bandOuterX = dir * (248 + (222 - 248) * 0.72);
        const bandOuterY = -118 + (-20 - -118) * 0.72;
        ctx.beginPath();
        ctx.moveTo(dir * 134, -22);
        ctx.lineTo(dir * 124, -44);
        ctx.quadraticCurveTo(dir * 178, -56, bandOuterX, bandOuterY);
        ctx.lineTo(dir * 222, -20);
        ctx.closePath();
        ctx.fillStyle = c.lightAccent;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 3. Thin striped sleeve cuff tipping (dark + bright)
        fillSleeveCuffBand(ctx, dir, 0, 1, 10, c.darkBlock, c.ink);
        strokeSleeveCuffLine(ctx, dir, 0, 1, 4.5, c.lightAccent, 2.4);

        // 4. Straight full-length vertical cream side panels (BOTH front & back!)
        ctx.beginPath();
        ctx.moveTo(dir * 108, -24);
        ctx.lineTo(dir * 134, -22);
        ctx.lineTo(dir * 134, 214);
        ctx.lineTo(dir * 108, 214);
        ctx.closePath();
        ctx.fillStyle = c.lightAccent;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.45;
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (templateId === 'puma-2024') {
    // ═══════════════════════════════════════════════════════════════════
    // 7. PUMA 2024 ULTRAWEAVE (image_21909201.png)
    // Solid dark cuffs, curved vertical front tailoring seams,
    // dark upper side gussets + diagonal cream waist stripe (front) / continuous curved cream back belt!
    // ═══════════════════════════════════════════════════════════════════
    if (fillP > 0.01) {
      ctx.save();
      ctx.globalAlpha = fillP;

      for (const dir of [-1, 1] as const) {
        // Solid dark ribbed sleeve cuffs
        fillSleeveCuffBand(ctx, dir, 0, 1, 14, c.darkBlock, c.ink);

        if (view === 'front') {
          // Dark upper side gusset (armpit down to waist diagonal slash)
          ctx.beginPath();
          ctx.moveTo(dir * 120, -22);
          ctx.lineTo(dir * 134, -22);
          ctx.lineTo(dir * 134, 98);
          ctx.lineTo(dir * 112, 74);
          ctx.quadraticCurveTo(dir * 116, 26, dir * 120, -22);
          ctx.closePath();
          ctx.fillStyle = c.darkBlock;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.35;
          ctx.stroke();

          // Bold diagonal bright cream waist slash angling downward-outward
          ctx.beginPath();
          ctx.moveTo(dir * 112, 74);
          ctx.lineTo(dir * 134, 98);
          ctx.lineTo(dir * 134, 124);
          ctx.lineTo(dir * 110, 100);
          ctx.closePath();
          ctx.fillStyle = c.lightAccent;
          ctx.fill();
          ctx.strokeStyle = c.ink;
          ctx.lineWidth = 1.35;
          ctx.stroke();
        } else {
          // Back dark upper side gussets meeting the continuous curved cream belt!
          ctx.beginPath();
          ctx.moveTo(dir * 122, -22);
          ctx.lineTo(dir * 134, -22);
          ctx.lineTo(dir * 134, 70);
          ctx.lineTo(dir * 116, 78);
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
        ctx.moveTo(-136, 70);
        ctx.quadraticCurveTo(0, 114, 136, 70);
        ctx.lineTo(136, 94);
        ctx.quadraticCurveTo(0, 138, -136, 94);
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
        // Set-in sleeve armhole seam
        ctx.beginPath();
        ctx.moveTo(dir * 112, -182);
        ctx.quadraticCurveTo(dir * 102, -98, dir * 134, -22);
        ctx.stroke();

        if (view === 'front') {
          // Subtle upper-shoulder horizontal yoke seam from collar split to armhole
          ctx.beginPath();
          ctx.moveTo(dir * 52, -190);
          ctx.quadraticCurveTo(dir * 82, -190, dir * 112, -182);
          ctx.stroke();

          // Signature curved front vertical tailoring seam sweeping cleanly into the bottom hem
          ctx.beginPath();
          ctx.moveTo(dir * 120, -22);
          ctx.bezierCurveTo(dir * 112, 48, dir * 106, 134, dir * 82, 214);
          ctx.stroke();
        }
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
    // Rounded-V dark rib collar with iconic sharp small V-tip notch at center bottom!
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
      // Interior back fabric visible inside neck opening
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -198, 46, -205);
      ctx.bezierCurveTo(44, -172, 24, -145, 0, -141);
      ctx.bezierCurveTo(-24, -145, -44, -172, -46, -205);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Interior dark back-neck collar rib band across top of opening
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

      // Outer rounded-V rib collar with sharp small pointed V-tip at (0, -131)!
      ctx.beginPath();
      ctx.moveTo(-56, -204);
      ctx.lineTo(-44, -206);
      ctx.bezierCurveTo(-40, -170, -22, -145, 0, -141);
      ctx.bezierCurveTo(22, -145, 40, -170, 44, -206);
      ctx.lineTo(56, -204);
      ctx.bezierCurveTo(53, -166, 30, -142, 12, -138);
      ctx.lineTo(0, -131); // Iconic crisp Nike 2002 small V-tip notch!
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
    // Open-V ribbed inset + crisp folded pointed lapels + edge stripe
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      // Folded back polo collar sitting neatly above neck
      ctx.beginPath();
      ctx.moveTo(-48, -222);
      ctx.quadraticCurveTo(0, -217, 48, -222);
      ctx.lineTo(64, -198);
      ctx.quadraticCurveTo(0, -187, -64, -198);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Subtle parallel edge stripe along lower edge of folded back collar
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-60, -202);
      ctx.quadraticCurveTo(0, -192, 60, -202);
      ctx.stroke();
    } else {
      // Interior back collar stand & open neck lining
      ctx.beginPath();
      ctx.moveTo(-48, -212);
      ctx.quadraticCurveTo(0, -204, 48, -212);
      ctx.lineTo(28, -162);
      ctx.lineTo(0, -142);
      ctx.lineTo(-28, -162);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Horizontal inner neck back seam + subtle woven neck tag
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

      // Open V-cut ribbed frame below lapels converging at (0, -135)
      ctx.beginPath();
      ctx.moveTo(-34, -166);
      ctx.lineTo(-23, -166);
      ctx.lineTo(0, -144);
      ctx.lineTo(23, -166);
      ctx.lineTo(34, -166);
      ctx.lineTo(9, -134);
      ctx.lineTo(-9, -134);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Subtle twin border line inside V-rib
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-29, -166);
      ctx.lineTo(0, -138);
      ctx.lineTo(29, -166);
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

      // Pointed folded polo lapels (left & right) leaving open V in center!
      for (const dir of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(dir * 50, -216);
        ctx.lineTo(dir * 69, -192);
        ctx.lineTo(dir * 56, -157);
        ctx.lineTo(dir * 16, -162);
        ctx.lineTo(dir * 42, -202);
        ctx.closePath();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // Crisp subtle edge stripe hugging outer & bottom edges of each lapel
        ctx.strokeStyle = c.lightAccent;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(dir * 64, -192);
        ctx.lineTo(dir * 53, -162);
        ctx.lineTo(dir * 20, -166);
        ctx.stroke();
      }
    }
  } else if (templateId === 'adidas-2024') {
    // ═══════════════════════════════════════════════════════════════════
    // 3. ADIDAS 2024 TIRO / EURO 24 COLLAR (image_9eda318c.png)
    // Round crew collar with bright back-neck piping stepping vertically down
    // left & right collar edges to join the sweeping torso piping seamlessly!
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      ctx.beginPath();
      ctx.moveTo(-56, -204);
      ctx.lineTo(-46, -212);
      ctx.quadraticCurveTo(0, -202, 46, -212);
      ctx.lineTo(56, -204);
      ctx.quadraticCurveTo(0, -191, -56, -204);
      ctx.closePath();
      ctx.fillStyle = c.body;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Bright top-edge piping stripe across back collar
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(-47, -210);
      ctx.quadraticCurveTo(0, -200, 47, -210);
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

      // Back collar top rib strip inside opening
      ctx.beginPath();
      ctx.moveTo(-49, -206);
      ctx.quadraticCurveTo(0, -200, 49, -206);
      ctx.lineTo(46, -193);
      ctx.quadraticCurveTo(0, -189, -46, -193);
      ctx.closePath();
      ctx.fillStyle = c.body;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Bright top-edge piping along back-neck strip
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-49, -205);
      ctx.quadraticCurveTo(0, -199, 49, -205);
      ctx.stroke();

      // Lower curved crew rib band (body color)
      ctx.beginPath();
      ctx.moveTo(-56, -204);
      ctx.lineTo(-44, -204);
      ctx.bezierCurveTo(-42, -168, -22, -153, 0, -153);
      ctx.bezierCurveTo(22, -153, 42, -168, 44, -204);
      ctx.lineTo(56, -204);
      ctx.bezierCurveTo(54, -160, 28, -141, 0, -141);
      ctx.bezierCurveTo(-28, -141, -54, -160, -56, -204);
      ctx.closePath();
      ctx.fillStyle = c.body;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Iconic Euro 2024 vertical collar-side bright piping stepping out at (±48,-172)!
      for (const dir of [-1, 1] as const) {
        ctx.strokeStyle = c.lightAccent;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(dir * 52, -204);
        ctx.lineTo(dir * 48, -172);
        ctx.stroke();

        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(dir * 56, -204);
        ctx.lineTo(dir * 51, -172);
        ctx.stroke();
      }
    }
  } else if (templateId === 'nike-t90') {
    // ═══════════════════════════════════════════════════════════════════
    // 4. NIKE TOTAL 90 COLLAR (image_8a5d97da.png)
    // Wide contrast rounded-V shield collar with outward-angled trapezoid tabs
    // and crisp thin bright inner-V accent tip at center bottom!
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
      // Shaded interior back fabric + neck tag
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -198, 46, -205);
      ctx.bezierCurveTo(44, -168, 22, -148, 0, -143);
      ctx.bezierCurveTo(-22, -148, -44, -168, -46, -205);
      ctx.closePath();
      ctx.fillStyle = shadeHex(c.panelContrast, -22);
      ctx.fill();

      // Back neck rib strip inside opening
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

      // Small rectangular neck size label
      ctx.fillStyle = 'rgba(220, 220, 226, 0.45)';
      ctx.fillRect(-10, -189, 20, 10);

      // Iconic Total 90 wide color-blocked collar with outward trapezoid tabs!
      ctx.beginPath();
      ctx.moveTo(-58, -204);
      ctx.lineTo(-44, -205);
      ctx.bezierCurveTo(-40, -169, -20, -150, 0, -143);
      ctx.bezierCurveTo(20, -150, 40, -169, 44, -205);
      ctx.lineTo(58, -204);
      ctx.lineTo(68, -172); // Outward-angled T90 trapezoid tab!
      ctx.quadraticCurveTo(36, -154, 0, -134); // Rounded-V shield bottom
      ctx.quadraticCurveTo(-36, -154, -68, -172);
      ctx.closePath();
      ctx.fillStyle = c.panelContrast;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Crisp bright inner-V accent trim at bottom center of T90 collar!
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(-25, -157);
      ctx.quadraticCurveTo(-10, -147, 0, -142);
      ctx.quadraticCurveTo(10, -147, 25, -157);
      ctx.stroke();
    }
  } else if (templateId === 'adidas-teamgeist-06') {
    // ═══════════════════════════════════════════════════════════════════
    // 5. ADIDAS TEAMGEIST 06 COLLAR (image_8e6d08a3.png)
    // Round crew collar with vertical 3-band striped side collar tabs (front)
    // and continuous 3-stripe horizontal tipping across back collar!
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      ctx.beginPath();
      ctx.moveTo(-56, -204);
      ctx.lineTo(-46, -213);
      ctx.quadraticCurveTo(0, -203, 46, -213);
      ctx.lineTo(56, -204);
      ctx.quadraticCurveTo(0, -191, -56, -204);
      ctx.closePath();
      ctx.fillStyle = c.body;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Continuous bright center stripe across back collar
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-50, -208);
      ctx.quadraticCurveTo(0, -197, 50, -208);
      ctx.stroke();
    } else {
      // Shaded interior back opening
      ctx.beginPath();
      ctx.moveTo(-46, -205);
      ctx.quadraticCurveTo(0, -199, 46, -205);
      ctx.bezierCurveTo(44, -166, 24, -152, 0, -152);
      ctx.bezierCurveTo(-24, -152, -44, -166, -46, -205);
      ctx.closePath();
      ctx.fillStyle = c.innerLining;
      ctx.fill();

      // Inner back-neck tape with subtle bright piping stripe
      ctx.beginPath();
      ctx.moveTo(-48, -206);
      ctx.quadraticCurveTo(0, -200, 48, -206);
      ctx.lineTo(46, -194);
      ctx.quadraticCurveTo(0, -190, -46, -194);
      ctx.closePath();
      ctx.fillStyle = c.body;
      ctx.fill();
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-46, -199);
      ctx.quadraticCurveTo(0, -195, 46, -199);
      ctx.stroke();

      // Main sculpted dark round crew collar rib
      ctx.beginPath();
      ctx.moveTo(-56, -204);
      ctx.lineTo(-43, -205);
      ctx.bezierCurveTo(-41, -168, -22, -153, 0, -153);
      ctx.bezierCurveTo(22, -153, 41, -168, 43, -205);
      ctx.lineTo(56, -204);
      ctx.bezierCurveTo(54, -158, 28, -140, 0, -140);
      ctx.bezierCurveTo(-28, -140, -54, -158, -56, -204);
      ctx.closePath();
      ctx.fillStyle = c.body;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Iconic Teamgeist vertical 3-band striped side collar insert tabs!
      for (const dir of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(dir * 55, -204);
        ctx.lineTo(dir * 44, -205);
        ctx.lineTo(dir * 40, -172);
        ctx.lineTo(dir * 50, -170);
        ctx.closePath();
        ctx.fillStyle = c.lightAccent;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Center dark stripe splitting each side collar tab into crisp 3-band rib
        ctx.strokeStyle = c.body;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(dir * 49.5, -204.5);
        ctx.lineTo(dir * 45, -171);
        ctx.stroke();
      }
    }
  } else if (templateId === 'adidas-originals-90s') {
    // ═══════════════════════════════════════════════════════════════════
    // 6. ADIDAS ORIGINALS 90s POLO COLLAR (image_304080e8.png)
    // Wide structured dark fold-down polo collar with 3-band ribbed tipping
    // (dark + body + cream) + matching flat-bottomed striped V-neck rib insert!
    // ═══════════════════════════════════════════════════════════════════
    if (view === 'back') {
      // Structured tall dark folded back polo collar
      ctx.beginPath();
      ctx.moveTo(-48, -226);
      ctx.quadraticCurveTo(0, -220, 48, -226);
      ctx.lineTo(66, -196);
      ctx.quadraticCurveTo(0, -184, -66, -196);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // 3-band horizontal tipping across bottom of back polo collar (body + cream!)
      ctx.strokeStyle = c.body;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-63, -202);
      ctx.quadraticCurveTo(0, -190, 63, -202);
      ctx.stroke();

      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-65, -197);
      ctx.quadraticCurveTo(0, -185, 65, -197);
      ctx.stroke();

      // Crisp bottom outline
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-66, -195);
      ctx.quadraticCurveTo(0, -183, 66, -195);
      ctx.stroke();
    } else {
      // Interior back collar opening + small square neck tag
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

      // Inner top dark back-collar stand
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

      // Inner neck tag
      ctx.strokeStyle = c.seamInk;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-9, -189, 18, 10);

      // Flat-bottomed striped V-neck rib insert directly between/below lapels!
      // Outer dark V frame
      ctx.beginPath();
      ctx.moveTo(-36, -162);
      ctx.lineTo(-14, -124);
      ctx.lineTo(14, -124);
      ctx.lineTo(36, -162);
      ctx.lineTo(18, -162);
      ctx.lineTo(6, -140);
      ctx.lineTo(-6, -140);
      ctx.lineTo(-18, -162);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Middle body-color V stripe
      ctx.strokeStyle = c.body;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-30, -162);
      ctx.lineTo(-10, -129);
      ctx.lineTo(10, -129);
      ctx.lineTo(30, -162);
      ctx.stroke();

      // Inner bright cream V stripe
      ctx.strokeStyle = c.lightAccent;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-24, -162);
      ctx.lineTo(-7, -134);
      ctx.lineTo(7, -134);
      ctx.lineTo(24, -162);
      ctx.stroke();

      // Dark center-bottom V triangle fill inside the bright V
      ctx.beginPath();
      ctx.moveTo(-18, -162);
      ctx.lineTo(-5, -139);
      ctx.lineTo(5, -139);
      ctx.lineTo(18, -162);
      ctx.closePath();
      ctx.fillStyle = c.darkBlock;
      ctx.fill();

      // Wide structured 90s fold-down polo lapels (left & right) with 3-band outer tipping!
      for (const dir of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(dir * 50, -218);
        ctx.lineTo(dir * 73, -184);
        ctx.lineTo(dir * 61, -149);
        ctx.lineTo(dir * 22, -156);
        ctx.lineTo(dir * 42, -200);
        ctx.closePath();
        ctx.fillStyle = c.darkBlock;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // 3-band ribbed tipping along outer lapel edge (body + bright cream)
        ctx.strokeStyle = c.body;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(dir * 64, -190);
        ctx.lineTo(dir * 53, -152);
        ctx.stroke();

        ctx.strokeStyle = c.lightAccent;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(dir * 69, -185);
        ctx.lineTo(dir * 58, -150);
        ctx.stroke();

        // Re-stroke lapel outer edge cleanly
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(dir * 50, -218);
        ctx.lineTo(dir * 73, -184);
        ctx.lineTo(dir * 61, -149);
        ctx.lineTo(dir * 22, -156);
        ctx.stroke();
      }
    }
  } else if (templateId === 'puma-2024') {
    // ═══════════════════════════════════════════════════════════════════
    // 7. PUMA 2024 ULTRAWEAVE COLLAR (image_21909201.png)
    // Two-tone split crew collar: dark rib on back/upper shoulders joining
    // at crisp seam joints into a bright cream curved U-band across front 65%!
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

      // Full U crew collar shape clipped cleanly for crisp two-tone split!
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-56, -204);
      ctx.lineTo(-44, -205);
      ctx.bezierCurveTo(-41, -169, -22, -154, 0, -154);
      ctx.bezierCurveTo(22, -154, 41, -169, 44, -205);
      ctx.lineTo(56, -204);
      ctx.bezierCurveTo(53, -159, 28, -141, 0, -141);
      ctx.bezierCurveTo(-28, -141, -53, -159, -56, -204);
      ctx.closePath();
      ctx.fillStyle = c.lightAccent; // Bright cream front 65% U-band!
      ctx.fill();

      // Dark upper shoulder/neck segments above crisp split seams at y = -180!
      ctx.save();
      ctx.clip();
      ctx.fillStyle = c.darkBlock;
      ctx.fillRect(-60, -212, 120, 32); // Upper collar split cleanly at y = -180
      ctx.restore();

      // Crisp split joint seams separating dark upper tabs from bright front U-band
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-55, -180);
      ctx.lineTo(-41, -180);
      ctx.moveTo(41, -180);
      ctx.lineTo(55, -180);
      ctx.stroke();

      // Crisp full collar outline
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Tailored double-needle stitching along curved bottom hem & angled sleeve cuffs
 * matching the athletic proportions of all 7 pro templates.
 */
export function drawProTemplateStitching(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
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
      : 'rgba(20, 20, 24, 0.42)';

  ctx.strokeStyle = stitchColor;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([3.8, 2.8]);

  // Curved bottom hem twin-needle stitch following droptail curve cleanly
  const hemYOffset = view === 'front' ? -10 : -7;
  for (const dy of [0, 3.8]) {
    ctx.beginPath();
    ctx.moveTo(-132, 200 + hemYOffset + dy);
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
      132,
      200 + hemYOffset + dy
    );
    ctx.stroke();
  }

  // Angled sleeve cuff topstitch parallel to (±248,-118) -> (±222,-20)
  for (const dir of [-1, 1] as const) {
    strokeSleeveCuffLine(ctx, dir, 0.03, 0.97, 15.5, stitchColor, 1.1);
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
