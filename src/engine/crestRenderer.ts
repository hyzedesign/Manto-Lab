import { BrazilianClub, CrestColorMode } from '../types/jersey';

const crestImageCache = new Map<string, HTMLImageElement | 'failed' | 'loading'>();
const customCrestCache = new Map<string, HTMLImageElement>();
const processedCrestCache = new Map<string, HTMLCanvasElement>();
const listeners = new Set<() => void>();

export function subscribeCrestLoaded(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notifyCrestLoaded() {
  listeners.forEach((cb) => cb());
}

export function setCustomClubCrest(clubId: string, dataUrl: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      customCrestCache.set(clubId, img);
      // Clear cached monochrome variants for this club
      for (const k of Array.from(processedCrestCache.keys())) {
        if (k.startsWith(`${clubId}:`)) processedCrestCache.delete(k);
      }
      notifyCrestLoaded();
      resolve();
    };
    img.onerror = () => reject(new Error('Não foi possível carregar a imagem do escudo.'));
    img.src = dataUrl;
  });
}

export function clearCustomClubCrest(clubId: string) {
  customCrestCache.delete(clubId);
  for (const k of Array.from(processedCrestCache.keys())) {
    if (k.startsWith(`${clubId}:`)) processedCrestCache.delete(k);
  }
  notifyCrestLoaded();
}

export function hasCustomClubCrest(clubId: string): boolean {
  return customCrestCache.has(clubId);
}

export function ensureOfficialCrestLoaded(clubId: string): HTMLImageElement | null {
  const custom = customCrestCache.get(clubId);
  if (custom) return custom;

  const cached = crestImageCache.get(clubId);
  if (cached instanceof HTMLImageElement) return cached;
  if (cached === 'loading' || cached === 'failed') return null;

  crestImageCache.set(clubId, 'loading');
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (img.naturalWidth > 10 && img.naturalHeight > 10) {
      crestImageCache.set(clubId, img);
      notifyCrestLoaded();
    } else {
      crestImageCache.set(clubId, 'failed');
    }
  };
  img.onerror = () => {
    crestImageCache.set(clubId, 'failed');
  };
  img.src = `/api/crest/${encodeURIComponent(clubId)}`;
  return null;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

/**
 * Converts an official PNG club crest into a crisp luminance-preserving
 * embossed monochrome patch (All-Black, All-White, Gold, or Accent Monochrome)
 * so internal monograms, stars, and stripes NEVER turn into a blank disc!
 */
function getProcessedCrestCanvas(
  clubId: string,
  img: HTMLImageElement,
  mode: CrestColorMode,
  accentHex: string
): HTMLCanvasElement {
  const cacheKey = `${clubId}:${mode}:${accentHex}:${img.src.slice(0, 48)}`;
  const existing = processedCrestCache.get(cacheKey);
  if (existing) return existing;

  const px = 384;
  const off = document.createElement('canvas');
  off.width = px;
  off.height = px;
  const tctx = off.getContext('2d');
  if (!tctx) return off;

  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';

  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const pad = 18;
  const box = px - pad * 2;
  const tw = aspect >= 1 ? box : box * aspect;
  const th = aspect >= 1 ? box / aspect : box;

  tctx.clearRect(0, 0, px, px);
  tctx.drawImage(img, (px - tw) / 2, (px - th) / 2, tw, th);

  if (mode !== 'official') {
    const imgData = tctx.getImageData(0, 0, px, px);
    const d = imgData.data;
    const [ar, ag, ab] = parseHexRgb(accentHex);

    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a < 10) continue;

      // Perceptual luminance 0..1 with gentle contrast stretch so crest details pop
      const rawLum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      const lum = Math.max(0, Math.min(1, (rawLum - 0.12) / 0.78));

      if (mode === 'all-black') {
        // Stealth matte black-on-charcoal embossed tones (rgb 18..108)
        const v = Math.round(18 + lum * 90);
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = Math.min(255, v + 5);
      } else if (mode === 'all-white') {
        // Architectural embossed alabaster/silver tones (rgb 152..250)
        const v = Math.round(152 + lum * 98);
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = Math.max(0, v - 3);
      } else if (mode === 'gold') {
        // Metallic bronze-to-champagne gold
        d[i] = Math.round(88 + lum * 158);
        d[i + 1] = Math.round(62 + lum * 142);
        d[i + 2] = Math.round(16 + lum * 76);
      } else if (mode === 'monochrome') {
        // Deep-to-bright tonal ramp of the club's accent hue
        const darkFactor = 0.22 + lum * 0.78;
        const lift = lum > 0.72 ? (lum - 0.72) * 180 : 0;
        d[i] = Math.min(255, Math.round(ar * darkFactor + lift));
        d[i + 1] = Math.min(255, Math.round(ag * darkFactor + lift));
        d[i + 2] = Math.min(255, Math.round(ab * darkFactor + lift));
      }
    }
    tctx.putImageData(imgData, 0, 0);
  }

  processedCrestCache.set(cacheKey, off);
  return off;
}

function traceHeraldicPath(
  ctx: CanvasRenderingContext2D,
  shape: BrazilianClub['heraldry']['shape'],
  r: number
) {
  ctx.beginPath();
  if (shape === 'circle-emblem') {
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else if (shape === 'spfc-triangle') {
    ctx.moveTo(-r * 0.96, -r * 0.85);
    ctx.lineTo(r * 0.96, -r * 0.85);
    ctx.lineTo(r * 0.96, -r * 0.12);
    ctx.lineTo(0, r * 1.05);
    ctx.lineTo(-r * 0.96, -r * 0.12);
    ctx.closePath();
  } else if (shape === 'diamond-crest') {
    ctx.moveTo(0, -r * 1.04);
    ctx.lineTo(r * 0.88, 0);
    ctx.lineTo(0, r * 1.04);
    ctx.lineTo(-r * 0.88, 0);
    ctx.closePath();
  } else if (shape === 'swiss-shield') {
    ctx.moveTo(-r * 0.85, -r * 0.9);
    ctx.lineTo(r * 0.85, -r * 0.9);
    ctx.lineTo(r * 0.85, r * 0.15);
    ctx.quadraticCurveTo(r * 0.85, r * 0.85, 0, r * 1.05);
    ctx.quadraticCurveTo(-r * 0.85, r * 0.85, -r * 0.85, r * 0.15);
    ctx.closePath();
  } else {
    ctx.moveTo(-r * 0.86, -r * 0.92);
    ctx.quadraticCurveTo(0, -r * 1.02, r * 0.86, -r * 0.92);
    ctx.lineTo(r * 0.82, r * 0.12);
    ctx.quadraticCurveTo(r * 0.72, r * 0.78, 0, r * 1.06);
    ctx.quadraticCurveTo(-r * 0.72, r * 0.78, -r * 0.82, r * 0.12);
    ctx.closePath();
  }
}

function drawMiniStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.44;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawClubCrest(
  ctx: CanvasRenderingContext2D,
  club: BrazilianClub,
  cx: number,
  cy: number,
  size: number,
  mode: CrestColorMode,
  accentHex: string
) {
  const officialImg = ensureOfficialCrestLoaded(club.id);

  if (officialImg) {
    const processed = getProcessedCrestCanvas(club.id, officialImg, mode, accentHex);
    ctx.save();
    if (mode === 'all-black') {
      ctx.shadowColor = 'rgba(255,255,255,0.22)';
      ctx.shadowBlur = 2.5;
    } else if (mode === 'all-white') {
      ctx.shadowColor = 'rgba(20,20,24,0.25)';
      ctx.shadowBlur = 2.5;
    }
    ctx.drawImage(processed, cx - size / 2, cy - size / 2, size, size);
    ctx.restore();
    return;
  }

  // Authentic club-specific heraldic vector crest fallback
  const h = club.heraldry;
  const r = size * 0.46;

  let bg = h.bg;
  let fg = h.fg;
  let stripe = h.stripe;
  let border = '#151517';

  if (mode === 'all-black') {
    bg = '#1A1A1E';
    fg = '#767680';
    stripe = '#2F2F36';
    border = '#52525B';
  } else if (mode === 'all-white') {
    bg = '#F6F5F0';
    fg = '#9E9A90';
    stripe = '#E0DDD5';
    border = '#B2AEA4';
  } else if (mode === 'gold') {
    bg = '#1A1A1D';
    fg = '#E2B43C';
    stripe = '#B58922';
    border = '#E2B43C';
  } else if (mode === 'monochrome') {
    bg = accentHex;
    fg = '#FFFFFF';
    stripe = 'rgba(255,255,255,0.28)';
    border = '#FFFFFF';
  }

  ctx.save();
  ctx.translate(cx, cy);

  if (h.stars && h.stars > 0) {
    const starColor = mode === 'all-black' ? '#52525B' : mode === 'all-white' ? '#B2AEA4' : '#D8A93A';
    const count = Math.min(h.stars, 5);
    const spread = (count - 1) * 8;
    for (let i = 0; i < count; i++) {
      drawMiniStar(ctx, -spread / 2 + i * 8, -r - 7, 3.4, starColor);
    }
  }

  ctx.save();
  traceHeraldicPath(ctx, h.shape, r);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.clip();

  if (h.layout === 'vertical-stripes') {
    ctx.fillStyle = stripe;
    for (let x = -r; x <= r; x += r * 0.46) {
      ctx.fillRect(x, -r * 1.1, r * 0.22, r * 2.2);
    }
  } else if (h.layout === 'horizontal-hoops') {
    ctx.fillStyle = stripe;
    for (let y = -r * 0.5; y <= r; y += r * 0.46) {
      ctx.fillRect(-r * 1.1, y, r * 2.2, r * 0.22);
    }
  } else if (h.layout === 'diagonal-sash') {
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(-r * 1.1, -r * 0.8);
    ctx.lineTo(-r * 0.45, -r * 1.1);
    ctx.lineTo(r * 1.1, r * 0.75);
    ctx.lineTo(r * 0.45, r * 1.1);
    ctx.closePath();
    ctx.fill();
  } else if (h.layout === 'tricolor-band') {
    ctx.fillStyle = stripe;
    ctx.fillRect(-r, -r * 0.9, r * 2, r * 0.62);
    ctx.fillStyle = mode === 'all-black' ? '#2B2B30' : mode === 'all-white' ? '#ECEAE2' : '#151517';
    ctx.fillRect(-r, r * 0.08, r * 2, r * 0.3);
  } else if (h.layout === 'lone-star') {
    drawMiniStar(ctx, 0, 2, r * 0.48, fg);
  } else if (h.layout === 'cruzeiro-stars') {
    drawMiniStar(ctx, 0, -r * 0.45, 3.6, fg);
    drawMiniStar(ctx, 0, r * 0.52, 3.6, fg);
    drawMiniStar(ctx, -r * 0.4, -r * 0.05, 3.2, fg);
    drawMiniStar(ctx, r * 0.4, -r * 0.05, 3.2, fg);
    drawMiniStar(ctx, r * 0.16, r * 0.18, 2.6, fg);
  }

  if (h.layout !== 'lone-star' && h.layout !== 'cruzeiro-stars') {
    ctx.fillStyle = fg;
    ctx.font = `700 ${Math.round(r * 0.54)}px "Bricolage Grotesque", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(15,15,18,0.65)';
    ctx.strokeText(h.monogram, 0, 2);
    ctx.fillText(h.monogram, 0, 2);
  }

  ctx.restore();

  traceHeraldicPath(ctx, h.shape, r);
  ctx.strokeStyle = border;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  traceHeraldicPath(ctx, h.shape, r * 0.88);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}

const SUPPLIER_LOGO_SRC = '/assets/aistudio/manto_lab_logo_c41fc41f.png';
let supplierLogoState: HTMLImageElement | 'loading' | 'failed' | null = null;
const supplierLogoTintCache = new Map<string, HTMLCanvasElement>();

export function ensureSupplierLogoLoaded(): HTMLImageElement | null {
  if (supplierLogoState instanceof HTMLImageElement) return supplierLogoState;
  if (supplierLogoState === 'loading' || supplierLogoState === 'failed') return null;

  supplierLogoState = 'loading';
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (img.naturalWidth > 10 && img.naturalHeight > 10) {
      supplierLogoState = img;
      supplierLogoTintCache.clear();
      notifyCrestLoaded();
    } else {
      supplierLogoState = 'failed';
    }
  };
  img.onerror = () => {
    supplierLogoState = 'failed';
  };
  img.src = SUPPLIER_LOGO_SRC;
  return null;
}

function getTintedSupplierLogo(
  img: HTMLImageElement,
  fillColor: string,
  outlineColor: string
): HTMLCanvasElement {
  const key = `${fillColor}|${outlineColor}`;
  const cached = supplierLogoTintCache.get(key);
  if (cached) return cached;

  const pad = 16;
  const targetW = 480;
  const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
  const targetH = Math.max(1, Math.round(targetW * aspect));

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = targetW;
  maskCanvas.height = targetH;
  const mctx = maskCanvas.getContext('2d');
  if (mctx) {
    mctx.imageSmoothingEnabled = true;
    mctx.imageSmoothingQuality = 'high';
    mctx.drawImage(img, 0, 0, targetW, targetH);
    mctx.globalCompositeOperation = 'source-in';
    mctx.fillStyle = fillColor;
    mctx.fillRect(0, 0, targetW, targetH);
  }

  const outMask = document.createElement('canvas');
  outMask.width = targetW;
  outMask.height = targetH;
  const octx = outMask.getContext('2d');
  if (octx) {
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(img, 0, 0, targetW, targetH);
    octx.globalCompositeOperation = 'source-in';
    octx.fillStyle = outlineColor;
    octx.fillRect(0, 0, targetW, targetH);
  }

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = targetW + pad * 2;
  finalCanvas.height = targetH + pad * 2;
  const fctx = finalCanvas.getContext('2d');
  if (fctx) {
    fctx.imageSmoothingEnabled = true;
    fctx.imageSmoothingQuality = 'high';
    // Crisp 8-way micro-outline so logo pops cleanly even across stripes or sashes
    const d = 4;
    const offsets: Array<[number, number]> = [
      [-d, 0],
      [d, 0],
      [0, -d],
      [0, d],
      [-d * 0.72, -d * 0.72],
      [d * 0.72, -d * 0.72],
      [-d * 0.72, d * 0.72],
      [d * 0.72, d * 0.72],
    ];
    fctx.globalAlpha = 0.78;
    for (const [ox, oy] of offsets) {
      fctx.drawImage(outMask, pad + ox, pad + oy);
    }
    fctx.globalAlpha = 1;
    fctx.drawImage(maskCanvas, pad, pad);
  }

  if (supplierLogoTintCache.size > 32) {
    supplierLogoTintCache.clear();
  }
  supplierLogoTintCache.set(key, finalCanvas);
  return finalCanvas;
}

/**
 * Draws the Manto Lab sports supplier wordmark crisply on the jersey chest
 * with automatic high-contrast tinting and subtle outline.
 */
export function drawSupplierLogo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  maxWidth: number,
  maxHeight: number,
  fillColor: string,
  outlineColor: string
) {
  const img = ensureSupplierLogoLoaded();
  if (!img) return;

  const tinted = getTintedSupplierLogo(img, fillColor, outlineColor);
  const scale = Math.min(maxWidth / tinted.width, maxHeight / tinted.height);
  const drawW = tinted.width * scale;
  const drawH = tinted.height * scale;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(tinted, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  ctx.restore();
}

