import { BRAZILIAN_CLUBS } from '../data/clubs';
import { BrazilianClub, JerseyConcept } from '../types/jersey';
import { drawClubCrest } from './crestRenderer';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './jerseyRenderer';

export type CoverTheme = 'studio-offwhite' | 'dark-hype' | 'blueprint-pro';

export interface CoverOptions {
  theme: CoverTheme;
  revealClub: boolean;
  customHeadline?: string;
  showSafeGrid?: boolean;
}

const BLANK_JERSEY_WAYPOINTS: Array<[number, number]> = [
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
];

function getClubById(clubId: string): BrazilianClub {
  return BRAZILIAN_CLUBS.find((c) => c.id === clubId) ?? BRAZILIAN_CLUBS[0];
}

export function getDefaultCoverHeadline(concept: JerseyConcept, revealClub: boolean): string {
  if (!revealClub) {
    return 'QUAL TIME FOI SORTEADO HOJE?';
  }
  const club = getClubById(concept.clubId);
  const label = (club.name || concept.clubName).toUpperCase();
  return `RECRIEI A CAMISA DO ${label}!`;
}

function traceBlankJerseyContour(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(-62, -204);
  ctx.quadraticCurveTo(0, -182, 62, -204);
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

function wrapHeadlineLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().replace(/\s+/g, ' ').split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x + size, y);
  ctx.moveTo(x, y - size);
  ctx.lineTo(x, y + size);
  ctx.stroke();
  ctx.restore();
}

function drawMysteryShield(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  isDark: boolean,
  accentColor: string
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Classic football shield silhouette
  ctx.beginPath();
  ctx.moveTo(0, -radius * 0.96);
  ctx.lineTo(radius * 0.84, -radius * 0.72);
  ctx.lineTo(radius * 0.78, radius * 0.16);
  ctx.quadraticCurveTo(radius * 0.62, radius * 0.72, 0, radius * 1.0);
  ctx.quadraticCurveTo(-radius * 0.62, radius * 0.72, -radius * 0.78, radius * 0.16);
  ctx.lineTo(-radius * 0.84, -radius * 0.72);
  ctx.closePath();

  ctx.fillStyle = isDark ? '#181A20' : '#141416';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  // Inner technical dashed ring
  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -2, radius * 0.56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Center question mark
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${Math.round(radius * 1.02)}px "Bricolage Grotesque", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 5);

  ctx.restore();
}

function drawDraftingRulers(ctx: CanvasRenderingContext2D) {
  ctx.save();
  // Top ruler bar
  ctx.fillStyle = '#E2E0D8';
  ctx.fillRect(0, 0, CANVAS_WIDTH, 42);
  ctx.fillRect(0, 0, 42, CANVAS_HEIGHT);

  ctx.strokeStyle = 'rgba(20,20,24,0.26)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 42);
  ctx.lineTo(CANVAS_WIDTH, 42);
  ctx.moveTo(42, 0);
  ctx.lineTo(42, CANVAS_HEIGHT);
  ctx.stroke();

  ctx.fillStyle = 'rgba(20,20,24,0.52)';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  for (let x = 60; x < CANVAS_WIDTH; x += 20) {
    const major = x % 100 === 0;
    ctx.beginPath();
    ctx.moveTo(x, 42);
    ctx.lineTo(x, major ? 24 : 33);
    ctx.stroke();
    if (major) {
      ctx.fillText(String(x), x, 7);
    }
  }

  for (let y = 60; y < CANVAS_HEIGHT; y += 20) {
    const major = y % 100 === 0;
    ctx.beginPath();
    ctx.moveTo(42, y);
    ctx.lineTo(major ? 24 : 33, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCalloutTag(
  ctx: CanvasRenderingContext2D,
  label: string,
  tagX: number,
  tagY: number,
  anchorX: number,
  anchorY: number,
  align: 'left' | 'right',
  isDark: boolean,
  accentColor: string
) {
  ctx.save();
  const boxW = 204;
  const boxH = 54;
  const bx = align === 'left' ? tagX : tagX - boxW;
  const by = tagY - boxH / 2;

  // Pointer connector line
  const lineStartX = align === 'left' ? bx + boxW : bx;
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.42)' : 'rgba(20,20,24,0.42)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(lineStartX, tagY);
  ctx.lineTo(anchorX, anchorY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Anchor dot on silhouette
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(anchorX, anchorY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isDark ? '#0D0E12' : '#ECEBE6';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Sharp architectural label box
  ctx.fillStyle = isDark ? 'rgba(24,26,32,0.94)' : '#FFFFFF';
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(20,20,24,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isDark ? '#F4F4F5' : '#111113';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, bx + boxW / 2, tagY + 1);
  ctx.restore();
}

/**
 * Renders a 1080x1920 spoiler-free cover image engineered for YouTube Shorts,
 * Instagram Reels, and Facebook Reels. All key elements stay strictly inside
 * the central 4:5 (y: 285..1635) feed-grid safe zone so nothing clips on profile grids.
 */
export function renderVideoCover(
  ctx: CanvasRenderingContext2D,
  concept: JerseyConcept,
  options: CoverOptions
) {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const club = getClubById(concept.clubId);
  const { theme, revealClub, showSafeGrid = false } = options;
  const isDark = theme === 'dark-hype';
  const isBlueprint = theme === 'blueprint-pro';

  // Neutral studio canvas background (never spoils jersey palette)
  const bgColor = isDark ? '#0E1015' : '#ECEBE6';
  const inkPrimary = isDark ? '#FFFFFF' : '#111113';
  const inkMuted = isDark ? '#A1A1AA' : '#52525B';
  const accentColor = isDark ? '#FBBF24' : '#2563EB';

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Architectural studio grid
  ctx.save();
  ctx.strokeStyle = isDark
    ? 'rgba(255,255,255,0.055)'
    : isBlueprint
      ? 'rgba(37,99,235,0.095)'
      : 'rgba(20,20,24,0.065)';
  ctx.lineWidth = 1;
  for (let x = 60; x < CANVAS_WIDTH; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CANVAS_HEIGHT);
    ctx.stroke();
  }
  for (let y = 60; y < CANVAS_HEIGHT; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_WIDTH, y);
    ctx.stroke();
  }
  ctx.restore();

  if (isDark) {
    // Subtle neutral studio spotlight behind the unrevealed silhouette
    const glow = ctx.createRadialGradient(540, 1030, 80, 540, 1030, 540);
    glow.addColorStop(0, 'rgba(251,191,36,0.12)');
    glow.addColorStop(0.55, 'rgba(37,99,235,0.08)');
    glow.addColorStop(1, 'rgba(14,16,21,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 420, CANVAS_WIDTH, 1180);
  }

  if (isBlueprint) {
    drawDraftingRulers(ctx);
  }

  // Subtle architectural corner crosshairs in outer margins
  const crossColor = isDark ? 'rgba(255,255,255,0.28)' : 'rgba(20,20,24,0.28)';
  drawCrosshair(ctx, 84, 112, 14, crossColor);
  drawCrosshair(ctx, CANVAS_WIDTH - 84, 112, 14, crossColor);
  drawCrosshair(ctx, 84, CANVAS_HEIGHT - 112, 14, crossColor);
  drawCrosshair(ctx, CANVAS_WIDTH - 84, CANVAS_HEIGHT - 112, 14, crossColor);

  // Outer top editorial header (visible in 9:16 Shorts / Reels player)
  ctx.save();
  ctx.fillStyle = inkMuted;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MANTO LAB  ·  DESIGN DE CAMISAS 2D', CANVAS_WIDTH / 2, 112);

  // Thin top architectural rule
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(20,20,24,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(116, 152);
  ctx.lineTo(CANVAS_WIDTH - 116, 152);
  ctx.stroke();
  ctx.restore();

  // ==================== SAFE CORE 4:5 (y: 295 .. 1625) ====================

  // 1. Kicker Tag (high legibility, sharp studio badge)
  const kickerText = revealClub
    ? `SORTEIO DO DIA  ·  ${concept.division.toUpperCase()}  ·  SEM SPOILER`
    : 'DESAFIO DO DIA  ·  BRASILEIRÃO  ·  SEM SPOILER';

  ctx.save();
  ctx.font = '700 22px "JetBrains Mono", monospace';
  const kickerWidth = Math.min(860, ctx.measureText(kickerText).width + 52);
  const kickerX = (CANVAS_WIDTH - kickerWidth) / 2;
  const kickerY = 312;

  ctx.fillStyle = isDark ? 'rgba(251,191,36,0.14)' : '#111113';
  ctx.strokeStyle = isDark ? 'rgba(251,191,36,0.55)' : '#111113';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(kickerX, kickerY, kickerWidth, 50, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isDark ? '#FDE68A' : '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kickerText, CANVAS_WIDTH / 2, kickerY + 26, kickerWidth - 28);
  ctx.restore();

  // 2. Scroll-Stopping Bold Headline (auto-fitted for long or short club names)
  const rawHeadline = (
    options.customHeadline?.trim() || getDefaultCoverHeadline(concept, revealClub)
  ).toUpperCase();

  ctx.save();
  let headlineFontSize = 76;
  ctx.font = `800 ${headlineFontSize}px "Bricolage Grotesque", system-ui, sans-serif`;
  let lines = wrapHeadlineLines(ctx, rawHeadline, 900);
  if (lines.length > 2) {
    headlineFontSize = 64;
    ctx.font = `800 ${headlineFontSize}px "Bricolage Grotesque", system-ui, sans-serif`;
    lines = wrapHeadlineLines(ctx, rawHeadline, 920);
  }
  if (lines.length > 3) {
    headlineFontSize = 54;
    ctx.font = `800 ${headlineFontSize}px "Bricolage Grotesque", system-ui, sans-serif`;
    lines = wrapHeadlineLines(ctx, rawHeadline, 930).slice(0, 3);
  }

  const lineHeight = Math.round(headlineFontSize * 1.09);
  const headlineBlockH = lines.length * lineHeight;
  const headlineStartY = 396 + Math.max(0, (176 - headlineBlockH) / 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  lines.forEach((line, idx) => {
    const isLastLine = idx === lines.length - 1 && lines.length >= 2;
    ctx.fillStyle = isLastLine ? accentColor : inkPrimary;
    ctx.fillText(line, CANVAS_WIDTH / 2, headlineStartY + idx * lineHeight, 930);
  });
  ctx.restore();

  // 3. Centerpiece: Unrevealed Mystery Jersey Silhouette (100% ZERO SPOILER!)
  const jerseyCx = CANVAS_WIDTH / 2;
  const jerseyCy = 1058;
  const jerseyScale = 1.38;

  // Blueprint construction circles behind silhouette
  if (isBlueprint || !isDark) {
    ctx.save();
    ctx.strokeStyle = isBlueprint ? 'rgba(37,99,235,0.22)' : 'rgba(20,20,24,0.08)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.arc(jerseyCx, jerseyCy - 10, 325, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(jerseyCx, jerseyCy - 355);
    ctx.lineTo(jerseyCx, jerseyCy + 355);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(jerseyCx, jerseyCy);
  ctx.scale(jerseyScale, jerseyScale);

  // Neutral soft shadow
  ctx.save();
  ctx.shadowColor = isDark ? 'rgba(0,0,0,0.58)' : 'rgba(17,17,19,0.20)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 16;
  traceBlankJerseyContour(ctx);
  ctx.fillStyle = isDark ? '#171A22' : '#18181C';
  ctx.fill();
  ctx.restore();

  // Internal neutral redacted blueprint fill (diagonal hatch + grid — ZERO shirt colors/patterns)
  ctx.save();
  traceBlankJerseyContour(ctx);
  ctx.clip();

  const innerGrad = ctx.createLinearGradient(0, -210, 0, 220);
  if (isDark) {
    innerGrad.addColorStop(0, '#222632');
    innerGrad.addColorStop(1, '#12151C');
  } else {
    innerGrad.addColorStop(0, '#232429');
    innerGrad.addColorStop(1, '#131316');
  }
  ctx.fillStyle = innerGrad;
  ctx.fillRect(-270, -220, 540, 460);

  // Diagonal architectural redacted hatch lines
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.055)';
  ctx.lineWidth = 2;
  for (let d = -520; d < 520; d += 22) {
    ctx.beginPath();
    ctx.moveTo(d, -230);
    ctx.lineTo(d + 260, 240);
    ctx.stroke();
  }

  // Subtle vertical & horizontal wireframe axes inside silhouette
  ctx.strokeStyle = isBlueprint ? 'rgba(96,165,250,0.22)' : 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(0, -220);
  ctx.lineTo(0, 230);
  ctx.moveTo(-260, -20);
  ctx.lineTo(260, -20);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle redacted frosted band across chest
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(-260, -90, 520, 175);
  ctx.restore();

  // Crisp dashed outer wireframe border (signals "unrevealed blueprint")
  ctx.save();
  traceBlankJerseyContour(ctx);
  ctx.strokeStyle = isDark ? '#F4F4F5' : '#111113';
  ctx.lineWidth = 4.2;
  ctx.stroke();

  traceBlankJerseyContour(ctx);
  ctx.strokeStyle = isDark ? 'rgba(251,191,36,0.92)' : 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([12, 9]);
  ctx.stroke();
  ctx.restore();

  // Vector anchor nodes on key vertices (authentic CorelDRAW flat-sketch look)
  BLANK_JERSEY_WAYPOINTS.forEach(([wx, wy]) => {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.fillRect(wx - 4.2, wy - 4.2, 8.4, 8.4);
    ctx.strokeRect(wx - 4.2, wy - 4.2, 8.4, 8.4);
    ctx.restore();
  });

  // Giant sculptural Mystery "?" centered on torso (100% spoiler-free focal icon)
  ctx.save();
  // Subtle halo ring behind "?"
  ctx.strokeStyle = isDark ? 'rgba(251,191,36,0.34)' : 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.arc(0, 18, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = isDark ? '#FBBF24' : '#FFFFFF';
  ctx.font = '800 170px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 26);

  // Small technical "OCULTO" label under the question mark
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.78)';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('MANTO OCULTO', 0, 146);
  ctx.restore();

  ctx.restore(); // End jersey transform

  // 4. Official Club Crest Medallion (centered ABOVE silhouette so crest position/style is NOT spoiled!)
  const badgeCx = CANVAS_WIDTH / 2;
  const badgeCy = 682;
  const badgeR = 82;

  ctx.save();
  ctx.shadowColor = isDark ? 'rgba(0,0,0,0.65)' : 'rgba(17,17,19,0.18)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(badgeCx, badgeCy, badgeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = isDark ? accentColor : '#111113';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(badgeCx, badgeCy, badgeR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (revealClub) {
    // Draw crisp official club crest in its official colors (zero jersey design spoiler)
    drawClubCrest(ctx, club, badgeCx, badgeCy, 114, 'official', club.colors.accent);
  } else {
    drawMysteryShield(ctx, badgeCx, badgeCy, 54, isDark, accentColor);
  }

  // 5. Minimal Redacted Designer Callouts flanking the unrevealed jersey
  drawCalloutTag(
    ctx,
    'GOLA: ???',
    62,
    845,
    jerseyCx - 165,
    jerseyCy - 180,
    'left',
    isDark,
    accentColor
  );
  drawCalloutTag(
    ctx,
    'PADRÃO: ???',
    CANVAS_WIDTH - 62,
    1255,
    jerseyCx + 190,
    jerseyCy + 115,
    'right',
    isDark,
    accentColor
  );

  // 6. High-Contrast Action / Curiosity Strip (inside 4:5 safe zone, y: 1445..1600)
  ctx.save();
  const ctaX = 88;
  const ctaY = 1446;
  const ctaW = CANVAS_WIDTH - 176;
  const ctaH = 148;

  ctx.fillStyle = isDark ? '#FFFFFF' : '#111113';
  ctx.beginPath();
  ctx.roundRect(ctaX, ctaY, ctaW, ctaH, 20);
  ctx.fill();

  // Accent left stripe on CTA card
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.roundRect(ctaX, ctaY, 14, ctaH, [20, 0, 0, 20]);
  ctx.fill();

  // Play badge on right side
  const playCx = ctaX + ctaW - 64;
  const playCy = ctaY + ctaH / 2;
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(playCx, playCy, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isDark ? '#111113' : '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(playCx - 10, playCy - 14);
  ctx.lineTo(playCx + 16, playCy);
  ctx.lineTo(playCx - 10, playCy + 14);
  ctx.closePath();
  ctx.fill();

  // CTA Copy
  ctx.fillStyle = isDark ? '#52525B' : '#A1A1AA';
  ctx.font = '700 21px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CLÁSSICO  ·  ATUAL  ·  FUTURISTA', ctaX + 42, ctaY + 46);

  ctx.fillStyle = isDark ? '#111113' : '#FFFFFF';
  ctx.font = '800 38px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillText('RESULTADO NO FINAL — QUAL SUA NOTA?', ctaX + 42, ctaY + 100, ctaW - 156);
  ctx.restore();

  // ==================== OUTER BOTTOM ZONE (9:16 only) ====================
  ctx.save();
  ctx.fillStyle = inkMuted;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    revealClub
      ? `${club.name.toUpperCase()}  ·  MOLDE 2D DO ZERO`
      : 'SORTEIO AO VIVO  ·  MOLDE 2D DO ZERO',
    CANVAS_WIDTH / 2,
    1748
  );
  ctx.restore();

  // Optional 4:5 Instagram/Facebook Feed Grid Safe-Zone Guide (Preview ONLY, never exported!)
  if (showSafeGrid) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, 285);
    ctx.fillRect(0, 1635, CANVAS_WIDTH, CANVAS_HEIGHT - 1635);

    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(0, 285);
    ctx.lineTo(CANVAS_WIDTH, 285);
    ctx.moveTo(0, 1635);
    ctx.lineTo(CANVAS_WIDTH, 1635);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#2563EB';
    ctx.beginPath();
    ctx.roundRect(CANVAS_WIDTH / 2 - 220, 265, 440, 38, 8);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ÁREA SEGURA 4:5 · REELS / FEED', CANVAS_WIDTH / 2, 284);
    ctx.restore();
  }
}

/**
 * Renders a crisp 1080x1920 spoiler-free cover into a Blob (JPEG or PNG)
 * for direct upload as video thumbnail, Instagram/Facebook Story, or download.
 */
export function renderCoverToBlob(
  concept: JerseyConcept,
  options: Omit<CoverOptions, 'showSafeGrid'>,
  mimeType: 'image/jpeg' | 'image/png' = 'image/jpeg',
  quality = 0.92
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const offscreen = document.createElement('canvas');
    offscreen.width = CANVAS_WIDTH;
    offscreen.height = CANVAS_HEIGHT;
    const ctx = offscreen.getContext('2d');
    if (!ctx) {
      reject(new Error('Não foi possível criar o canvas da capa.'));
      return;
    }

    renderVideoCover(ctx, concept, {
      ...options,
      showSafeGrid: false,
    });

    offscreen.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Falha ao gerar imagem da capa.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      mimeType === 'image/jpeg' ? quality : undefined
    );
  });
}

/**
 * Renders an official YouTube 1280x720 (16:9 HD, < 400 KB JPEG) thumbnail
 * centered around the 4:5 spoiler-free cover safe core, framed with matching
 * studio drafting aesthetics so YouTube thumbnails.set accepts it reliably
 * and both desktop 16:9 feeds and 9:16 Shorts center-crops look razor-sharp.
 */
export function renderYouTubeThumbnailToBlob(
  concept: JerseyConcept,
  options: Omit<CoverOptions, 'showSafeGrid'>,
  quality = 0.9
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const verticalCanvas = document.createElement('canvas');
    verticalCanvas.width = CANVAS_WIDTH;
    verticalCanvas.height = CANVAS_HEIGHT;
    const vctx = verticalCanvas.getContext('2d');
    if (!vctx) {
      reject(new Error('Não foi possível criar o canvas vertical da capa.'));
      return;
    }

    renderVideoCover(vctx, concept, {
      ...options,
      showSafeGrid: false,
    });

    const ytWidth = 1280;
    const ytHeight = 720;
    const ytCanvas = document.createElement('canvas');
    ytCanvas.width = ytWidth;
    ytCanvas.height = ytHeight;
    const ctx = ytCanvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Não foi possível criar o canvas 16:9 do YouTube.'));
      return;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const isDark = options.theme === 'dark-hype';
    const isBlueprint = options.theme === 'blueprint-pro';
    const bgColor = isDark ? '#0E1015' : '#ECEBE6';
    const inkPrimary = isDark ? '#FFFFFF' : '#111113';
    const inkMuted = isDark ? '#A1A1AA' : '#52525B';
    const accentColor = isDark ? '#FBBF24' : '#2563EB';

    // Matching studio backdrop
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, ytWidth, ytHeight);

    // Subtle studio architectural grid
    ctx.save();
    ctx.strokeStyle = isDark
      ? 'rgba(255,255,255,0.055)'
      : isBlueprint
        ? 'rgba(37,99,235,0.095)'
        : 'rgba(20,20,24,0.065)';
    ctx.lineWidth = 1;
    for (let x = 40; x < ytWidth; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ytHeight);
      ctx.stroke();
    }
    for (let y = 40; y < ytHeight; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(ytWidth, y);
      ctx.stroke();
    }
    ctx.restore();

    // Crop the 4:5 spoiler-free safe core (y: 285..1635 -> 1080x1350) and center it at full 720px height (576x720)
    const srcY = 285;
    const srcH = 1350;
    const dstH = ytHeight;
    const dstW = Math.round((CANVAS_WIDTH / srcH) * dstH); // 576px
    const dstX = Math.round((ytWidth - dstW) / 2); // 352px

    // Subtle elevation shadow behind the central 4:5 editorial cover plate
    ctx.save();
    ctx.shadowColor = isDark ? 'rgba(0,0,0,0.65)' : 'rgba(17,17,19,0.16)';
    ctx.shadowBlur = 30;
    ctx.fillStyle = bgColor;
    ctx.fillRect(dstX, 0, dstW, dstH);
    ctx.restore();

    ctx.drawImage(verticalCanvas, 0, srcY, CANVAS_WIDTH, srcH, dstX, 0, dstW, dstH);

    // Thin vertical framing dividers flanking the central cover
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(17,17,19,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dstX, 0);
    ctx.lineTo(dstX, ytHeight);
    ctx.moveTo(dstX + dstW, 0);
    ctx.lineTo(dstX + dstW, ytHeight);
    ctx.stroke();
    ctx.restore();

    // Left editorial wing (clean studio typography, zero spoilers)
    const leftCenterX = dstX / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accentColor;
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText('MANTO LAB', leftCenterX, 270);
    ctx.fillStyle = inkPrimary;
    ctx.font = '800 32px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.fillText('MOLDE 2D', leftCenterX, 322);
    ctx.fillText('DO ZERO', leftCenterX, 362);
    ctx.fillStyle = inkMuted;
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText('SEM SPOILER', leftCenterX, 420);
    ctx.restore();

    // Right editorial wing
    const rightCenterX = dstX + dstW + (ytWidth - (dstX + dstW)) / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accentColor;
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText('BRASILEIRÃO', rightCenterX, 270);
    ctx.fillStyle = inkPrimary;
    ctx.font = '800 32px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.fillText('QUAL SUA', rightCenterX, 322);
    ctx.fillText('NOTA?', rightCenterX, 362);
    ctx.fillStyle = inkMuted;
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText('RESULTADO NO FINAL', rightCenterX, 420);
    ctx.restore();

    // Corner crosshairs
    const crossColor = isDark ? 'rgba(255,255,255,0.28)' : 'rgba(20,20,24,0.28)';
    drawCrosshair(ctx, 48, 48, 12, crossColor);
    drawCrosshair(ctx, ytWidth - 48, 48, 12, crossColor);
    drawCrosshair(ctx, 48, ytHeight - 48, 12, crossColor);
    drawCrosshair(ctx, ytWidth - 48, ytHeight - 48, 12, crossColor);

    ytCanvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Falha ao gerar miniatura 16:9 do YouTube.'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Renders a compact data URL preview of the cover for UI thumbnails.
 */
export function renderCoverPreviewDataUrl(
  concept: JerseyConcept,
  options: Omit<CoverOptions, 'showSafeGrid'>,
  previewWidth = 270
): string | null {
  try {
    const full = document.createElement('canvas');
    full.width = CANVAS_WIDTH;
    full.height = CANVAS_HEIGHT;
    const fctx = full.getContext('2d');
    if (!fctx) return null;
    renderVideoCover(fctx, concept, { ...options, showSafeGrid: false });

    const previewHeight = Math.round((previewWidth * CANVAS_HEIGHT) / CANVAS_WIDTH);
    const thumb = document.createElement('canvas');
    thumb.width = previewWidth;
    thumb.height = previewHeight;
    const tctx = thumb.getContext('2d');
    if (!tctx) return null;
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(full, 0, 0, previewWidth, previewHeight);
    return thumb.toDataURL('image/jpeg', 0.86);
  } catch {
    return null;
  }
}

/**
 * Exports a crisp 1080x1920 PNG cover (never draws the safe-zone guide).
 */
export function downloadVideoCoverPng(
  concept: JerseyConcept,
  options: Omit<CoverOptions, 'showSafeGrid'>
) {
  const offscreen = document.createElement('canvas');
  offscreen.width = CANVAS_WIDTH;
  offscreen.height = CANVAS_HEIGHT;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return;

  renderVideoCover(ctx, concept, {
    ...options,
    showSafeGrid: false,
  });

  const url = offscreen.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  const modeSlug = options.revealClub ? concept.clubId : 'misterio-total';
  a.download = `capa-sem-spoiler-${modeSlug}-${options.theme}.png`;
  a.click();
}
