import { ScrollFontFamily } from './scrollRenderer';

export const FULLPAGE_BLANK_SCROLL_SRC = '/assets/fullpage-blank-scroll.jpg';

export type BlankSurfacePreset =
  | 'full-scroll'
  | 'gallery-white'
  | 'archival-ivory'
  | 'cotton-rag'
  | 'museum-linen'
  | 'bronze-umber'
  | 'custom';

export type BlankArtworkFit = 'contain' | 'stretch' | 'cover';
export type DecalogueScrollInkStyle = 'rubric' | 'umber';
export type DecalogueScrollCaseStyle = 'polytonic' | 'uncial';

export interface CommandmentEntry {
  num: string;
  text: string;
}

export const LEFT_COLUMN_COMMANDMENTS: CommandmentEntry[] = [
  {
    num: '1.',
    text: 'Ἐγώ εἰμι Κύριος ὁ Θεός σου· οὐκ ἔσονταί σοι θεοὶ ἕτεροι πλὴν ἐμοῦ.',
  },
  {
    num: '2.',
    text: 'Οὐ ποιήσεις σεαυτῷ εἴδωλον, οὐδὲ παντὸς ὁμοίωμα.',
  },
  {
    num: '3.',
    text: 'Οὐ λήψῃ τὸ ὄνομα Κυρίου τοῦ Θεοῦ σου ἐπὶ ματαίῳ.',
  },
  {
    num: '4.',
    text: 'Μνήσθητι τὴν ἡμέραν τῶν σαββάτων ἁγιάζειν αὐτήν.',
  },
];

export const RIGHT_COLUMN_COMMANDMENTS: CommandmentEntry[] = [
  {
    num: '5.',
    text: 'Τίμα τὸν πατέρα σου καὶ τὴν μητέρα σου, ἵνα πᾶν εὖ σοι γένηται, καὶ μακροημερεύσῃς ἐπὶ τῆς ἀγαθῆς γῆς,',
  },
  {
    num: '6.',
    text: 'Οὐ φονεύσεις.',
  },
  {
    num: '7.',
    text: 'Οὐ μοιχεύσεις.',
  },
  {
    num: '8.',
    text: 'Οὐ κλέψεις.',
  },
  {
    num: '9.',
    text: 'Οὐ ψευδομαρτυρήσεις κατὰ τοῦ πλησίον σου μαρτυρίαν ψευδῆ.',
  },
  {
    num: '10.',
    text: 'Οὐκ ἐπιθυμήσεις ὅσα τῷ πλησίον σού ἐστιν.',
  },
];

export interface BlankCanvasOptions {
  surfacePreset: BlankSurfacePreset;
  customColor: string;
  canvasWeave: boolean;
  showGoldFrame: boolean;
  includeCommandments: boolean;
  titleText: string;
  subtitleText: string;
  fontFamily: ScrollFontFamily;
  fontSizeScalePct: number; // 80 to 115
  inkStyle: DecalogueScrollInkStyle;
  caseStyle: DecalogueScrollCaseStyle;
  showCrossHeader: boolean;
  artworkFit: BlankArtworkFit;
  artworkScalePct: number; // 50 to 100
}

export const DEFAULT_BLANK_CANVAS_OPTIONS: BlankCanvasOptions = {
  surfacePreset: 'full-scroll',
  customColor: '#FBF8F1',
  canvasWeave: false,
  showGoldFrame: false,
  includeCommandments: true,
  titleText: 'ΟΙ ΔΕΚΑ ΕΝΤΟΛΕΣ',
  subtitleText: 'Ἔξοδος 20:1–17',
  fontFamily: 'Agion Oros X',
  fontSizeScalePct: 100,
  inkStyle: 'rubric',
  caseStyle: 'polytonic',
  showCrossHeader: true,
  artworkFit: 'contain',
  artworkScalePct: 96,
};

export function getBlankSurfaceHex(options: BlankCanvasOptions): string {
  switch (options.surfacePreset) {
    case 'full-scroll':
      return '#D8C29D';
    case 'gallery-white':
      return '#FFFFFF';
    case 'archival-ivory':
      return '#FBF8F1';
    case 'cotton-rag':
      return '#F3ECE0';
    case 'museum-linen':
      return '#EAE0CE';
    case 'bronze-umber':
      return '#241309';
    case 'custom':
      return options.customColor || '#FFFFFF';
  }
}

function drawTwinGoldFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  isDarkSurface: boolean
) {
  const shortSide = Math.min(W, H);
  const outerInset = shortSide * 0.022;
  const innerInset = outerInset + shortSide * 0.008;

  ctx.save();
  ctx.strokeStyle = isDarkSurface
    ? 'rgba(212, 169, 92, 0.72)'
    : 'rgba(166, 124, 48, 0.78)';
  ctx.lineWidth = Math.max(1.5, shortSide * 0.0022);
  ctx.strokeRect(outerInset, outerInset, W - outerInset * 2, H - outerInset * 2);

  ctx.strokeStyle = isDarkSurface
    ? 'rgba(212, 169, 92, 0.36)'
    : 'rgba(166, 124, 48, 0.42)';
  ctx.lineWidth = Math.max(1, shortSide * 0.0011);
  ctx.strokeRect(innerInset, innerInset, W - innerInset * 2, H - innerInset * 2);
  ctx.restore();
}

function drawSubtleWeave(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  isDarkSurface: boolean
) {
  const step = Math.max(4, Math.round(Math.min(W, H) * 0.0032));
  ctx.save();
  ctx.strokeStyle = isDarkSurface
    ? 'rgba(255, 245, 225, 0.028)'
    : 'rgba(60, 42, 24, 0.025)';
  ctx.lineWidth = Math.max(1, step * 0.24);
  ctx.beginPath();
  for (let x = 0; x < W; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 0; y < H; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawByzantineCross(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  strokeColor: string,
  fillColor: string
) {
  ctx.save();
  ctx.translate(cx, cy);

  const arm = size * 0.5;
  const thick = size * 0.135;
  const flare = size * 0.19;

  ctx.beginPath();
  ctx.moveTo(-flare, -arm);
  ctx.lineTo(flare, -arm);
  ctx.lineTo(thick, -thick);
  ctx.lineTo(arm, -flare);
  ctx.lineTo(arm, flare);
  ctx.lineTo(thick, thick);
  ctx.lineTo(flare, arm);
  ctx.lineTo(-flare, arm);
  ctx.lineTo(-thick, thick);
  ctx.lineTo(-arm, flare);
  ctx.lineTo(-arm, -flare);
  ctx.lineTo(-thick, -thick);
  ctx.closePath();

  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, size * 0.04);
  ctx.strokeStyle = strokeColor;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -arm * 0.72);
  ctx.lineTo(0, arm * 0.72);
  ctx.moveTo(-arm * 0.72, 0);
  ctx.lineTo(arm * 0.72, 0);
  ctx.lineWidth = Math.max(1, size * 0.032);
  ctx.strokeStyle = strokeColor;
  ctx.stroke();

  ctx.restore();
}

function wrapTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

interface MeasuredCommandment {
  num: string;
  lines: string[];
}

function measureColumnBlock(
  ctx: CanvasRenderingContext2D,
  items: CommandmentEntry[],
  caseStyle: DecalogueScrollCaseStyle,
  numColW: number,
  colTextW: number
): { measured: MeasuredCommandment[]; totalLines: number } {
  const measured: MeasuredCommandment[] = [];
  let totalLines = 0;
  for (const item of items) {
    const display =
      caseStyle === 'uncial' ? item.text.toLocaleUpperCase('el-GR') : item.text;
    const lines = wrapTextToWidth(ctx, display, colTextW - numColW);
    measured.push({ num: item.num, lines });
    totalLines += Math.max(1, lines.length);
  }
  return { measured, totalLines };
}

export async function renderBlankCanvasToCanvas(
  targetCanvas: HTMLCanvasElement,
  options: BlankCanvasOptions,
  artworkImg: HTMLImageElement | null = null,
  scrollImg: HTMLImageElement | null = null,
  targetLongEdgePx = 1600
): Promise<void> {
  if (options.includeCommandments && typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
    await document.fonts.load(`400 48px "${options.fontFamily}"`).catch(() => {});
  }

  // Exact 1500 × 1600 mm portrait aspect (15:16)
  const W = Math.round((targetLongEdgePx * 1500) / 1600);
  const H = targetLongEdgePx;

  if (targetCanvas.width !== W) targetCanvas.width = W;
  if (targetCanvas.height !== H) targetCanvas.height = H;

  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const baseHex = getBlankSurfaceHex(options);
  const isDarkSurface = options.surfacePreset === 'bronze-umber';

  // 1. Base Ground / Full-Page Scroll Fill
  if (options.surfacePreset === 'full-scroll' && scrollImg) {
    ctx.fillStyle = '#D8C29D';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(
      scrollImg,
      0,
      0,
      scrollImg.naturalWidth || 897,
      scrollImg.naturalHeight || 958,
      0,
      0,
      W,
      H
    );
  } else {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, W, H);

    if (options.canvasWeave) {
      drawSubtleWeave(ctx, W, H, isDarkSurface);
    }
  }

  // 2. Optional user-placed artwork on top of canvas
  if (artworkImg) {
    const natW = artworkImg.naturalWidth || 1000;
    const natH = artworkImg.naturalHeight || 1000;
    const srcRatio = natW / natH;
    const scaleFactor = options.artworkScalePct / 100;
    const maxW = W * scaleFactor;
    const maxH = H * scaleFactor;

    let drawW: number;
    let drawH: number;

    if (options.artworkFit === 'stretch') {
      drawW = maxW;
      drawH = maxH;
    } else if (options.artworkFit === 'cover') {
      const coverScale = Math.max(maxW / natW, maxH / natH);
      drawW = natW * coverScale;
      drawH = natH * coverScale;
    } else {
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
    ctx.drawImage(artworkImg, 0, 0, natW, natH, drawX, drawY, drawW, drawH);
  }

  // 3. Optional 10 Commandments Calligraphic Layout in Byzantine Fonts
  if (options.includeCommandments) {
    const isScrollSurface = options.surfacePreset === 'full-scroll';
    const bodyColor = isDarkSurface ? '#F7EFE0' : '#1E1008';
    const rubricColor =
      options.inkStyle === 'rubric'
        ? isDarkSurface
          ? '#E59A54'
          : '#8B1C14'
        : bodyColor;
    const subtitleColor = isDarkSurface ? '#DFCBB2' : '#52341D';
    const goldColor = isDarkSurface ? 'rgba(218, 178, 98, 0.55)' : 'rgba(154, 114, 42, 0.55)';

    // Safe inner writing coordinates inside the full-page illuminated borders & curls
    const topClearY = isScrollSurface ? H * 0.168 : H * 0.085;
    const botClearY = isScrollSurface ? H * 0.858 : H * 0.915;
    const leftX = isScrollSurface ? W * 0.118 : W * 0.085;
    const rightX = isScrollSurface ? W * 0.882 : W * 0.915;
    const innerW = rightX - leftX;
    const centerX = W / 2;

    const setFont = (px: number) => {
      ctx.font = `400 ${px}px "${options.fontFamily}", "Agion Oros X", "KS Byzantine", Georgia, serif`;
    };

    // Subtle warm ink aura
    ctx.save();
    ctx.shadowColor = isDarkSurface ? 'rgba(0, 0, 0, 0.45)' : 'rgba(42, 20, 8, 0.14)';
    ctx.shadowBlur = Math.max(1, W * 0.0018);
    ctx.shadowOffsetY = Math.max(1, W * 0.0012);

    // Header: Cross + ΟΙ ΔΕΚΑ ΕΝΤΟΛΕΣ + Subtitle + Golden Rule
    let headerCursorY = topClearY;
    if (options.showCrossHeader) {
      drawByzantineCross(
        ctx,
        centerX,
        headerCursorY + H * 0.018,
        W * 0.036,
        '#B07D2B',
        '#7E190E'
      );
      headerCursorY += H * 0.044;
    } else {
      headerCursorY += H * 0.008;
    }

    const titleFontPx = Math.round(W * 0.046);
    setFont(titleFontPx);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rubricColor;
    const displayTitle =
      options.caseStyle === 'uncial'
        ? options.titleText.toLocaleUpperCase('el-GR')
        : options.titleText;
    ctx.fillText(displayTitle, centerX, headerCursorY + titleFontPx * 0.45);
    headerCursorY += titleFontPx * 1.05;

    const subFontPx = Math.round(W * 0.022);
    setFont(subFontPx);
    ctx.fillStyle = subtitleColor;
    ctx.fillText(options.subtitleText, centerX, headerCursorY + subFontPx * 0.35);
    headerCursorY += subFontPx * 1.1;

    // Horizontal hairline divider under header
    const ruleY = headerCursorY + H * 0.008;
    ctx.strokeStyle = goldColor;
    ctx.lineWidth = Math.max(1, W * 0.0014);
    ctx.beginPath();
    ctx.moveTo(leftX + innerW * 0.06, ruleY);
    ctx.lineTo(rightX - innerW * 0.06, ruleY);
    ctx.stroke();

    // Two Columns starting cleanly at exact aligned row1Y (#1 aligns with #5)
    const colTopY = ruleY + H * 0.026;
    const availColH = botClearY - colTopY;
    const colGap = innerW * 0.068;
    const colW = (innerW - colGap) / 2;
    const leftColX = leftX;
    const rightColX = leftX + colW + colGap;

    // Fine vertical divider rule between columns
    ctx.strokeStyle = goldColor;
    ctx.lineWidth = Math.max(1, W * 0.0012);
    ctx.beginPath();
    ctx.moveTo(centerX, colTopY - H * 0.006);
    ctx.lineTo(centerX, botClearY - H * 0.008);
    ctx.stroke();

    // Auto-fit font size so both columns (especially 6-item right column 5..10) fit cleanly inside availColH
    const lineHeightFactor = 1.32;
    let bodyFontPx = Math.round(W * 0.0255 * (options.fontSizeScalePct / 100));
    let leftMeasured: MeasuredCommandment[] = [];
    let rightMeasured: MeasuredCommandment[] = [];
    let leftNeededH = 0;
    let rightNeededH = 0;
    let itemGapPx = 0;

    while (bodyFontPx >= W * 0.013) {
      setFont(bodyFontPx);
      const numColW = ctx.measureText('10. ').width * 1.12;
      itemGapPx = bodyFontPx * 0.82;
      const lineStep = bodyFontPx * lineHeightFactor;

      const leftRes = measureColumnBlock(
        ctx,
        LEFT_COLUMN_COMMANDMENTS,
        options.caseStyle,
        numColW,
        colW
      );
      const rightRes = measureColumnBlock(
        ctx,
        RIGHT_COLUMN_COMMANDMENTS,
        options.caseStyle,
        numColW,
        colW
      );

      leftNeededH =
        leftRes.totalLines * lineStep +
        (LEFT_COLUMN_COMMANDMENTS.length - 1) * itemGapPx;
      rightNeededH =
        rightRes.totalLines * lineStep +
        (RIGHT_COLUMN_COMMANDMENTS.length - 1) * itemGapPx;

      leftMeasured = leftRes.measured;
      rightMeasured = rightRes.measured;

      if (Math.max(leftNeededH, rightNeededH) <= availColH) {
        break;
      }
      bodyFontPx = Math.round(bodyFontPx * 0.94);
    }

    setFont(bodyFontPx);
    const numColW = ctx.measureText('10. ').width * 1.12;
    const lineStep = bodyFontPx * lineHeightFactor;

    // Keep #1 and #5 on the exact same top baseline, and balance left/right vertical spread nicely
    const leftExtraSpread =
      LEFT_COLUMN_COMMANDMENTS.length > 1
        ? Math.min(itemGapPx * 0.85, Math.max(0, (rightNeededH - leftNeededH) / (LEFT_COLUMN_COMMANDMENTS.length - 1)))
        : 0;

    const drawColumn = (
      items: MeasuredCommandment[],
      startX: number,
      gapBetweenItems: number
    ) => {
      let curY = colTopY + bodyFontPx * 0.5;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';

      for (const item of items) {
        // Numeral prefix (rubricated)
        ctx.fillStyle = rubricColor;
        ctx.fillText(item.num, startX, curY);

        // Body lines aligned cleanly past numColW
        ctx.fillStyle = bodyColor;
        for (let li = 0; li < item.lines.length; li++) {
          ctx.fillText(item.lines[li], startX + numColW, curY + li * lineStep);
        }

        curY += item.lines.length * lineStep + gapBetweenItems;
      }
    };

    drawColumn(leftMeasured, leftColX, itemGapPx + leftExtraSpread);
    drawColumn(rightMeasured, rightColX, itemGapPx);

    ctx.restore();
  }

  // 4. Optional gold frame lines
  if (options.showGoldFrame) {
    drawTwinGoldFrame(ctx, W, H, isDarkSurface);
  }
}
