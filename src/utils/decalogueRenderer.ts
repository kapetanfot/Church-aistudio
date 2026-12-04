export const DECALOGUE_SRC = '/assets/decalogue-rebalanced.png';
export const ALTERNATE_DECALOGUE_SRC = '/assets/aistudio/Byzantine_Greek_Ten_Commandments_Scroll_21b4bbbc.png';

// Original scroll (3200 × 5312): tightly cropped to outer gold trim and both hands/sleeves
const ORIGINAL_CROP = {
  x: 207,
  y: 472,
  w: 2787,
  h: 4418,
};

// Alternate wooden-roller scroll (1295 × 1214)
const WOODEN_CROP = {
  x: 4,
  y: 9,
  w: 1288,
  h: 1196,
};

export type DecalogueScrollVariant = 'original' | 'wooden-roller';
export type DecalogueSizePreset = 'fit-page' | '1500x1600' | '1600x1500' | '2500x1500' | '1500x2500';
export type DecalogueFramingMode = 'cropped-fit' | 'ambient-crisp' | 'full-image' | 'bronze-matte';

export interface DecalogueCanvasOptions {
  scrollVariant: DecalogueScrollVariant;
  sizePreset: DecalogueSizePreset;
  framingMode: DecalogueFramingMode;
  plateScalePct: number; // 76 to 100
  showGoldFrame: boolean;
  stretchToFill: boolean;
}

export const DEFAULT_DECALOGUE_OPTIONS: DecalogueCanvasOptions = {
  scrollVariant: 'original',
  sizePreset: '2500x1500',
  framingMode: 'cropped-fit',
  plateScalePct: 100,
  showGoldFrame: false,
  stretchToFill: false,
};

export const DEFAULT_DECALOGUE_1600_OPTIONS: DecalogueCanvasOptions = {
  scrollVariant: 'original',
  sizePreset: '1600x1500',
  framingMode: 'cropped-fit',
  plateScalePct: 100,
  showGoldFrame: false,
  stretchToFill: false,
};

export const DEFAULT_DECALOGUE_1500x1600_OPTIONS: DecalogueCanvasOptions = {
  scrollVariant: 'original',
  sizePreset: '1500x1600',
  framingMode: 'cropped-fit',
  plateScalePct: 100,
  showGoldFrame: false,
  stretchToFill: false,
};

export const DEFAULT_DECALOGUE_FIT_PAGE_OPTIONS: DecalogueCanvasOptions = {
  scrollVariant: 'original',
  sizePreset: 'fit-page',
  framingMode: 'cropped-fit',
  plateScalePct: 100,
  showGoldFrame: false,
  stretchToFill: false,
};

const isolatedScrollCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function getIsolatedWoodenScrollCanvas(sourceImg: HTMLImageElement): HTMLCanvasElement {
  const cached = isolatedScrollCache.get(sourceImg);
  if (cached) return cached;

  const w = sourceImg.naturalWidth || 1295;
  const h = sourceImg.naturalHeight || 1214;

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return off;

  octx.drawImage(sourceImg, 0, 0, w, h);
  const imgData = octx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgPixel = (idx: number) => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    return r >= 228 && g >= 228 && b >= 228 && mx - mn <= 22;
  };

  const push = (x: number, y: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = y * w + x;
    if (visited[idx]) return;
    if (isBgPixel(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx / w) | 0;
    if (x > 0) push(x - 1, y);
    if (x + 1 < w) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y + 1 < h) push(x, y + 1);
  }

  for (let i = 0; i < total; i++) {
    if (visited[i]) data[i * 4 + 3] = 0;
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (visited[idx]) continue;
      const hasBgNeighbor =
        visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w];
      if (hasBgNeighbor) {
        const p = idx * 4;
        const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
        if (lum > 185) {
          const factor = Math.max(0.18, Math.min(1, (245 - lum) / 60));
          data[p + 3] = Math.round(255 * factor);
          data[p] = Math.round(data[p] * 0.88);
          data[p + 1] = Math.round(data[p + 1] * 0.82);
          data[p + 2] = Math.round(data[p + 2] * 0.72);
        }
      }
    }
  }

  octx.putImageData(imgData, 0, 0);
  isolatedScrollCache.set(sourceImg, off);
  return off;
}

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
 * Renders the Decalogue "ΟΙ ΔΕΚΑ ΕΝΤΟΛΕΣ" scroll (defaulting to the original scroll with hands & gold trim)
 * onto fit-page (1500 × 2378 mm), 1500 × 1600 mm, 1600 × 1500 mm, 2500 × 1500 mm, or 1500 × 2500 mm print master canvases.
 */
export async function renderDecalogueBannerToCanvas(
  targetCanvas: HTMLCanvasElement,
  sourceImg: HTMLImageElement,
  options: DecalogueCanvasOptions,
  targetLongEdgePx = 1800
): Promise<void> {
  const isLandscape = options.sizePreset === '1600x1500' || options.sizePreset === '2500x1500';
  const ratio =
    options.sizePreset === 'fit-page'
      ? 1500 / 2378
      : options.sizePreset === '1500x1600'
        ? 1500 / 1600
        : options.sizePreset === '1600x1500'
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

  const isWooden = options.scrollVariant === 'wooden-roller';
  const baseW = isWooden ? 1295 : 3200;
  const baseH = isWooden ? 1214 : 5312;
  const crop = isWooden ? WOODEN_CROP : ORIGINAL_CROP;

  const natW = sourceImg.naturalWidth || baseW;
  const natH = sourceImg.naturalHeight || baseH;

  const useCrispCrop = options.framingMode !== 'full-image';
  const sx = useCrispCrop ? Math.round((crop.x / baseW) * natW) : 0;
  const sy = useCrispCrop ? Math.round((crop.y / baseH) * natH) : 0;
  const sw = useCrispCrop ? Math.round((crop.w / baseW) * natW) : natW;
  const sh = useCrispCrop ? Math.round((crop.h / baseH) * natH) : natH;

  // 1. Background fill
  if (isWooden && (options.framingMode === 'cropped-fit' || options.framingMode === 'full-image')) {
    if (options.framingMode === 'full-image') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);
    } else {
      const ivoryGrad = ctx.createRadialGradient(
        W * 0.5,
        H * 0.48,
        Math.min(W, H) * 0.18,
        W * 0.5,
        H * 0.5,
        Math.max(W, H) * 0.75
      );
      ivoryGrad.addColorStop(0, '#FBF8F1');
      ivoryGrad.addColorStop(0.62, '#F4ECE0');
      ivoryGrad.addColorStop(1, '#E8DCC9');
      ctx.fillStyle = ivoryGrad;
      ctx.fillRect(0, 0, W, H);
    }
  } else if (options.framingMode === 'bronze-matte') {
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
  } else if (options.framingMode === 'cropped-fit') {
    // Deep architectural umber base + diffused aura sampled from the cropped plate itself
    ctx.fillStyle = '#241309';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.filter = `blur(${Math.max(14, Math.round(Math.min(W, H) * 0.036))}px)`;
    const coverScale = Math.max(W / sw, H / sh) * 1.12;
    const cw = sw * coverScale;
    const ch = sh * coverScale;
    ctx.drawImage(sourceImg, sx, sy, sw, sh, (W - cw) / 2, (H - ch) / 2, cw, ch);
    ctx.restore();

    const sideDark = ctx.createLinearGradient(0, 0, W, 0);
    sideDark.addColorStop(0, 'rgba(20, 10, 5, 0.52)');
    sideDark.addColorStop(0.24, 'rgba(20, 10, 5, 0.18)');
    sideDark.addColorStop(0.5, 'rgba(20, 10, 5, 0.0)');
    sideDark.addColorStop(0.76, 'rgba(20, 10, 5, 0.18)');
    sideDark.addColorStop(1, 'rgba(20, 10, 5, 0.52)');
    ctx.fillStyle = sideDark;
    ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = '#2B180D';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.filter = `blur(${Math.max(12, Math.round(Math.min(W, H) * 0.032))}px)`;
    const coverScale = Math.max(W / natW, H / natH) * 1.12;
    const cw = natW * coverScale;
    const ch = natH * coverScale;
    ctx.drawImage(sourceImg, (W - cw) / 2, (H - ch) / 2, cw, ch);
    ctx.restore();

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

  // On exact trim-fit or full-bleed portrait at >=99% (when not stretching), fill edge-to-edge on all 4 sides cleanly
  const isFullBleedFit =
    !isWooden &&
    (options.sizePreset === 'fit-page' || options.sizePreset === '1500x2500') &&
    options.plateScalePct >= 99 &&
    options.framingMode !== 'bronze-matte';

  if (options.showGoldFrame && !isFullBleedFit) {
    drawTwinGoldFrame(ctx, W, H, 1);
  }

  // 2. Centered Artwork Placement
  const srcRatio = sw / sh;
  const scaleFactor = options.plateScalePct / 100;

  let drawW: number;
  let drawH: number;

  if (options.stretchToFill) {
    drawW = W * scaleFactor;
    drawH = H * scaleFactor;
  } else if (isFullBleedFit) {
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

  const drawable =
    isWooden && useCrispCrop ? getIsolatedWoodenScrollCanvas(sourceImg) : sourceImg;

  if (isWooden && useCrispCrop) {
    ctx.save();
    if (options.framingMode === 'bronze-matte' || options.framingMode === 'ambient-crisp') {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = Math.max(12, Math.round(Math.min(W, H) * 0.028));
      ctx.shadowOffsetY = Math.max(4, Math.round(Math.min(W, H) * 0.008));
    } else {
      ctx.shadowColor = 'rgba(66, 38, 14, 0.24)';
      ctx.shadowBlur = Math.max(10, Math.round(Math.min(W, H) * 0.02));
      ctx.shadowOffsetY = Math.max(4, Math.round(Math.min(W, H) * 0.007));
    }
    ctx.drawImage(drawable, sx, sy, sw, sh, drawX, drawY, drawW, drawH);
    ctx.restore();
  } else {
    if (!isFullBleedFit && options.framingMode !== 'cropped-fit' && !options.stretchToFill) {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
      ctx.shadowBlur = Math.max(12, Math.round(Math.min(W, H) * 0.028));
      ctx.shadowOffsetY = Math.max(4, Math.round(Math.min(W, H) * 0.008));
      ctx.fillStyle = '#140B06';
      ctx.fillRect(drawX, drawY, drawW, drawH);
      ctx.restore();
    }

    ctx.drawImage(drawable, sx, sy, sw, sh, drawX, drawY, drawW, drawH);

    // Soft seamless feather along left/right edges when cropped-fit sits on wider sheets
    if (!isFullBleedFit && !options.stretchToFill && options.framingMode === 'cropped-fit' && drawX > 2) {
      const featherW = Math.min(drawW * 0.018, Math.max(8, drawX * 0.14));
      const leftGrad = ctx.createLinearGradient(drawX, 0, drawX + featherW, 0);
      leftGrad.addColorStop(0, 'rgba(30, 16, 8, 0.78)');
      leftGrad.addColorStop(1, 'rgba(30, 16, 8, 0)');
      ctx.fillStyle = leftGrad;
      ctx.fillRect(drawX, drawY, featherW, drawH);

      const rightGrad = ctx.createLinearGradient(drawX + drawW - featherW, 0, drawX + drawW, 0);
      rightGrad.addColorStop(0, 'rgba(30, 16, 8, 0)');
      rightGrad.addColorStop(1, 'rgba(30, 16, 8, 0.78)');
      ctx.fillStyle = rightGrad;
      ctx.fillRect(drawX + drawW - featherW, drawY, featherW, drawH);
    }

    if (!isFullBleedFit && useCrispCrop && options.framingMode !== 'cropped-fit' && !options.stretchToFill) {
      ctx.save();
      ctx.strokeStyle = 'rgba(212, 169, 92, 0.48)';
      ctx.lineWidth = Math.max(1.5, Math.min(W, H) * 0.0018);
      ctx.strokeRect(drawX, drawY, drawW, drawH);
      ctx.restore();
    }
  }
}
