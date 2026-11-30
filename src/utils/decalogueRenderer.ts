export const DECALOGUE_SRC = '/assets/decalogue-rebalanced.png';

// Measured pixel bounds of the crisp inner framed tablet inside the 3200 × 5312 PNG
const INNER_CROP = {
  x: 207,
  y: 395,
  w: 2787,
  h: 4566,
};

export type DecalogueSizePreset = '2500x1500' | '1500x2500' | '1600x1500';
export type DecalogueFramingMode = 'ambient-crisp' | 'full-image' | 'bronze-matte';

export interface DecalogueCanvasOptions {
  sizePreset: DecalogueSizePreset;
  framingMode: DecalogueFramingMode;
  plateScalePct: number; // 76 to 100
  showGoldFrame: boolean;
}

export const DEFAULT_DECALOGUE_OPTIONS: DecalogueCanvasOptions = {
  sizePreset: '2500x1500',
  framingMode: 'ambient-crisp',
  plateScalePct: 92,
  showGoldFrame: true,
};

export const DEFAULT_DECALOGUE_1600_OPTIONS: DecalogueCanvasOptions = {
  sizePreset: '1600x1500',
  framingMode: 'ambient-crisp',
  plateScalePct: 92,
  showGoldFrame: true,
};

function drawTwinGoldFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  insetScale: number
) {
  const shortSide = Math.min(W, H);
  const outerInset = shortSide * 0.022 * insetScale;
  const innerInset = outerInset + shortSide * 0.008;

  ctx.save();
  ctx.strokeStyle = 'rgba(203, 160, 82, 0.72)';
  ctx.lineWidth = Math.max(1.5, shortSide * 0.0022);
  ctx.strokeRect(
    outerInset,
    outerInset,
    W - outerInset * 2,
    H - outerInset * 2
  );

  ctx.strokeStyle = 'rgba(203, 160, 82, 0.38)';
  ctx.lineWidth = Math.max(1, shortSide * 0.0011);
  ctx.strokeRect(
    innerInset,
    innerInset,
    W - innerInset * 2,
    H - innerInset * 2
  );
  ctx.restore();
}

/**
 * Renders the "ΟΙ ΔΕΚΑ ΕΝΤΟΛΕΣ" artwork onto 2500 × 1500 mm, 1500 × 2500 mm,
 * or 1600 × 1500 mm print master canvases.
 */
export async function renderDecalogueBannerToCanvas(
  targetCanvas: HTMLCanvasElement,
  sourceImg: HTMLImageElement,
  options: DecalogueCanvasOptions,
  targetLongEdgePx = 1800
): Promise<void> {
  const isLandscape = options.sizePreset !== '1500x2500';
  const ratio =
    options.sizePreset === '1600x1500'
      ? 1600 / 1500
      : options.sizePreset === '2500x1500'
        ? 2500 / 1500
        : 1500 / 2500;
  const W = isLandscape ? targetLongEdgePx : Math.round(targetLongEdgePx * ratio);
  const H = isLandscape ? Math.round(targetLongEdgePx / ratio) : targetLongEdgePx;

  if (targetCanvas.width !== W) targetCanvas.width = W;
  if (targetCanvas.height !== H) targetCanvas.height = H;

  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const natW = sourceImg.naturalWidth || 3200;
  const natH = sourceImg.naturalHeight || 5312;

  const useCrispCrop = options.framingMode !== 'full-image';
  const sx = useCrispCrop ? Math.round((INNER_CROP.x / 3200) * natW) : 0;
  const sy = useCrispCrop ? Math.round((INNER_CROP.y / 5312) * natH) : 0;
  const sw = useCrispCrop ? Math.round((INNER_CROP.w / 3200) * natW) : natW;
  const sh = useCrispCrop ? Math.round((INNER_CROP.h / 5312) * natH) : natH;

  // 1. Background fill
  if (options.framingMode === 'bronze-matte') {
    const bgGrad = ctx.createRadialGradient(
      W * 0.5,
      H * 0.46,
      Math.min(W, H) * 0.1,
      W * 0.5,
      H * 0.5,
      Math.max(W, H) * 0.72
    );
    bgGrad.addColorStop(0, '#3D2413');
    bgGrad.addColorStop(0.55, '#25140B');
    bgGrad.addColorStop(1, '#140A05');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);
  } else {
    // Rich warm atmospheric backdrop sampled & diffused from the attachment's own light aura
    ctx.fillStyle = '#2B180D';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.filter = `blur(${Math.max(12, Math.round(Math.min(W, H) * 0.032))}px)`;
    // Stretch original blurry backdrop cover-style so left/right aura matches exact scroll lighting
    const coverScale = Math.max(W / natW, H / natH) * 1.12;
    const cw = natW * coverScale;
    const ch = natH * coverScale;
    ctx.drawImage(sourceImg, (W - cw) / 2, (H - ch) / 2, cw, ch);
    ctx.restore();

    // Soft dark-umber architectural vignette along far left/right and corners
    const sideVig = ctx.createRadialGradient(
      W * 0.5,
      H * 0.5,
      Math.min(W, H) * 0.25,
      W * 0.5,
      H * 0.5,
      Math.max(W, H) * 0.68
    );
    sideVig.addColorStop(0, 'rgba(32, 17, 9, 0.08)');
    sideVig.addColorStop(0.65, 'rgba(28, 15, 8, 0.34)');
    sideVig.addColorStop(1, 'rgba(16, 8, 4, 0.62)');
    ctx.fillStyle = sideVig;
    ctx.fillRect(0, 0, W, H);
  }

  // Optional outer twin antique-gold border lines
  if (options.showGoldFrame && (isLandscape || options.plateScalePct < 99)) {
    drawTwinGoldFrame(ctx, W, H, 1);
  }

  // 2. Centered Artwork Placement
  const srcRatio = sw / sh;
  const scaleFactor = options.plateScalePct / 100;

  // On portrait at >=98% with ambient/full-image, snap cleanly full-bleed
  const isFullBleedPortrait = !isLandscape && options.plateScalePct >= 99 && options.framingMode !== 'bronze-matte';

  let drawW: number;
  let drawH: number;

  if (isFullBleedPortrait) {
    const coverScale = Math.max(W / sw, H / sh);
    drawW = sw * coverScale;
    drawH = sh * coverScale;
  } else {
    const maxW = W * scaleFactor;
    const maxH = H * scaleFactor;
    if (maxW / maxH > srcRatio) {
      drawH = maxH;
      drawW = drawH * srcRatio;
    } else {
      drawW = maxW;
      drawH = drawW / srcRatio;
    }
  }

  const drawX = (W - drawW) / 2;
  const drawY = (H - drawH) / 2;

  if (!isFullBleedPortrait) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = Math.max(12, Math.round(Math.min(W, H) * 0.028));
    ctx.shadowOffsetY = Math.max(4, Math.round(Math.min(W, H) * 0.008));
    ctx.fillStyle = '#140B06';
    ctx.fillRect(drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  ctx.drawImage(sourceImg, sx, sy, sw, sh, drawX, drawY, drawW, drawH);

  // Crisp inner brass/gold bevel around mounted plate when margins are visible
  if (!isFullBleedPortrait && useCrispCrop) {
    ctx.save();
    ctx.strokeStyle = 'rgba(212, 169, 92, 0.48)';
    ctx.lineWidth = Math.max(1.5, Math.min(W, H) * 0.0018);
    ctx.strokeRect(drawX, drawY, drawW, drawH);
    ctx.restore();
  }
}
