export const BLANK_SCROLL_SRC = '/assets/vertical-scroll-clean.jpg';

export const DEFAULT_CHRYSOSTOM_TEXT =
  'Ἡ τοῦ στόματός σου καθάπερ πυρσός ἐκλάμψασα χάρις, τὴν οἰκουμένην ἐφώτισεν, ἀφιλαργυρίας τῷ κόσμῳ θησαυροὺς ἐναπέθετο, τὸ ὕψος ἡμῖν τῆς ταπεινοφροσύνης ὑπέδειξεν. Ἀλλὰ σοῖς λόγοις παιδεύων, Πάτερ, Ἰωάννη Χρυσόστομε, πρέσβευε τῷ Λόγῳ Χριστῷ τῷ Θεῷ, σωθῆναι τὰς ψυχὰς ἡμῶν.';

export type ScrollFontFamily = 'Agion Oros X' | 'KS Byzantine' | 'GFS Gazis';
export type ScrollBorderStyle = 'cropped' | 'byzantine-frame';
export type ScrollInkStyle = 'rubric' | 'umber';
export type ScrollCaseStyle = 'polytonic' | 'uncial';

export interface ScrollCanvasOptions {
  text: string;
  fontFamily: ScrollFontFamily;
  fontSizeScalePct: number; // 80 to 120
  lineHeightRatio: number;  // 1.35 to 1.85
  borderStyle: ScrollBorderStyle;
  inkStyle: ScrollInkStyle;
  caseStyle: ScrollCaseStyle;
  showCrossHeader: boolean;
}

export const DEFAULT_SCROLL_OPTIONS: ScrollCanvasOptions = {
  text: DEFAULT_CHRYSOSTOM_TEXT,
  fontFamily: 'Agion Oros X',
  fontSizeScalePct: 100,
  lineHeightRatio: 1.62,
  borderStyle: 'cropped',
  inkStyle: 'rubric',
  caseStyle: 'polytonic',
  showCrossHeader: true,
};

function wrapParagraph(
  ctx: CanvasRenderingContext2D,
  paragraph: string,
  maxWidth: number
): string[] {
  const words = paragraph.trim().split(/\s+/).filter(Boolean);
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

function balanceWrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\n+/);
  const allLines: string[] = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    allLines.push(...wrapParagraph(ctx, trimmed, maxWidth));
  }
  return allLines;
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
  // Flared patonce/Byzantine cross silhouette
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
  ctx.lineWidth = Math.max(1.5, size * 0.04);
  ctx.strokeStyle = strokeColor;
  ctx.stroke();

  // Inner gold rule accent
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

/**
 * Renders the vertical, tightly cropped 47 × 150 cm (470 × 1500 mm) St. John Chrysostom
 * Byzantine scroll banner onto `targetCanvas`.
 */
export async function renderScrollBannerToCanvas(
  targetCanvas: HTMLCanvasElement,
  blankScrollImg: HTMLImageElement,
  options: ScrollCanvasOptions,
  targetWidthPx = 940
): Promise<void> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
    await document.fonts.load(`400 48px "${options.fontFamily}"`).catch(() => {});
  }

  const W = targetWidthPx;
  const H = Math.round((W * 1500) / 470); // exact 47:150 ratio (940x3000 or 2820x9000)
  if (targetCanvas.width !== W) targetCanvas.width = W;
  if (targetCanvas.height !== H) targetCanvas.height = H;

  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = '#C7B08A';
  ctx.fillRect(0, 0, W, H);

  // Seamless edge-to-edge vertical 7-slice scroll elongation keeping top/bottom curls 1:1
  // Source image (768 × 1376) fills horizontally from edge to edge with Byzantine borders at x=28..106 & 662..740
  const srcW = blankScrollImg.naturalWidth || 768;
  const srcH = blankScrollImg.naturalHeight || 1376;

  // Tightly crop 2px inside outer source edges so no edge antialiasing artifacts appear
  const srcCropX = Math.round(srcW * (2 / 768));
  const srcCropW = srcW - srcCropX * 2;

  const frameInset = options.borderStyle === 'byzantine-frame' ? W * (18 / 470) : 0;
  const drawW = W - frameInset * 2;
  const drawHBase = H - frameInset * 2;
  const drawX = frameInset;
  const topY = frameInset;
  const drawScale = drawW / srcCropW;

  // Symmetry-aligned split lines in 768x1376 source straddling rosette center y=688
  const midSrcY1 = Math.round(srcH * (392 / 1376));
  const midSrcY2 = Math.round(srcH * (984 / 1376));

  const topH = midSrcY1 * drawScale;
  const botH = (srcH - midSrcY2) * drawScale;
  const midBandSrcH = midSrcY2 - midSrcY1;
  const midBandDrawH = midBandSrcH * drawScale;
  const midGapH = Math.max(0, drawHBase - topH - botH);

  // Middle alternating mirrored bands (C0 continuous transitions at 392 and 984)
  if (midGapH > 0) {
    let oddSegCount = Math.max(1, Math.round(midGapH / midBandDrawH));
    if (oddSegCount % 2 === 0) oddSegCount += 1;
    const exactSegH = midGapH / oddSegCount;

    for (let i = 0; i < oddSegCount; i++) {
      const yPos = topY + topH + i * exactSegH;
      const isFlipped = i % 2 === 1;
      ctx.save();
      if (isFlipped) {
        ctx.translate(drawX, yPos + exactSegH + 1);
        ctx.scale(1, -1);
        ctx.drawImage(
          blankScrollImg,
          srcCropX,
          midSrcY1,
          srcCropW,
          midBandSrcH,
          0,
          0,
          drawW,
          exactSegH + 2
        );
      } else {
        ctx.drawImage(
          blankScrollImg,
          srcCropX,
          midSrcY1,
          srcCropW,
          midBandSrcH,
          drawX,
          yPos - 1,
          drawW,
          exactSegH + 2
        );
      }
      ctx.restore();
    }
  }

  // Draw top curl band (y=0..midSrcY1)
  ctx.drawImage(
    blankScrollImg,
    srcCropX,
    0,
    srcCropW,
    midSrcY1,
    drawX,
    topY,
    drawW,
    topH
  );

  // Draw bottom curl band (y=midSrcY2..srcH)
  ctx.drawImage(
    blankScrollImg,
    srcCropX,
    midSrcY2,
    srcCropW,
    srcH - midSrcY2,
    drawX,
    topY + topH + midGapH,
    drawW,
    botH
  );

  // Optional outer Byzantine Vermilion & Gold frame border
  if (options.borderStyle === 'byzantine-frame') {
    const pxPerMm = W / 470;
    const outerBurnt = 9.5 * pxPerMm;
    const gold1 = 2.2 * pxPerMm;
    const vermilion = 5.5 * pxPerMm;
    const gold2 = 1.8 * pxPerMm;

    ctx.strokeStyle = '#4B0D03';
    ctx.lineWidth = outerBurnt;
    ctx.strokeRect(outerBurnt / 2, outerBurnt / 2, W - outerBurnt, H - outerBurnt);

    const g1Off = outerBurnt + gold1 / 2;
    ctx.strokeStyle = '#D4A143';
    ctx.lineWidth = gold1;
    ctx.strokeRect(g1Off, g1Off, W - g1Off * 2, H - g1Off * 2);

    const vOff = outerBurnt + gold1 + vermilion / 2;
    ctx.strokeStyle = '#7A180B';
    ctx.lineWidth = vermilion;
    ctx.strokeRect(vOff, vOff, W - vOff * 2, H - vOff * 2);

    const g2Off = outerBurnt + gold1 + vermilion + gold2 / 2;
    ctx.strokeStyle = '#D4A143';
    ctx.lineWidth = gold2;
    ctx.strokeRect(g2Off, g2Off, W - g2Off * 2, H - g2Off * 2);
  }

  // Crisp polytonic Greek calligraphy layout inside the central vellum well (between left/right gold borders)
  // Top shadow finishes cleanly around y=245 in 1376px source; bottom shadow begins around y=1115 in 1376px source.
  const topShadowClearPx = Math.round(srcH * (252 / 1376)) * drawScale;
  const botShadowClearPx = (srcH - Math.round(srcH * (1108 / 1376))) * drawScale;
  const faceTop = topY + topShadowClearPx;
  const faceBottom = topY + drawHBase - botShadowClearPx;
  const faceH = faceBottom - faceTop;
  const centerX = W / 2;
  // Inner gold borders span x=106..662 (72.4% of width); use 57% of drawW so lines never crowd the illuminated bands
  const safeTextWidth = drawW * 0.57;

  const displayText =
    options.caseStyle === 'uncial'
      ? options.text.toLocaleUpperCase('el-GR')
      : options.text;

  // Auto-fit base font size cleanly inside faceH so ALL lines fit effortlessly with room to spare
  const baseFontPx = Math.round(drawW * 0.060 * (options.fontSizeScalePct / 100));
  let fontPx = baseFontPx;
  let lines: string[] = [];

  const crossReserveH = options.showCrossHeader ? W * 0.095 : 0;
  const availTextH = faceH - crossReserveH - W * 0.06;

  const setFont = (px: number, weight = 400) => {
    ctx.font = `${weight} ${px}px "${options.fontFamily}", "Agion Oros X", "KS Byzantine", Georgia, serif`;
  };

  while (fontPx >= W * 0.025) {
    setFont(fontPx, 400);
    lines = balanceWrappedLines(ctx, displayText, safeTextWidth);
    const totalNeededH = lines.length * fontPx * options.lineHeightRatio;
    const widestLine = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);
    if (totalNeededH <= availTextH && widestLine <= safeTextWidth * 1.01) {
      break;
    }
    fontPx = Math.round(fontPx * 0.94);
  }

  const lineStep = fontPx * options.lineHeightRatio;
  const totalTextBlockH = lines.length * lineStep;
  const fullContentH = crossReserveH + totalTextBlockH;
  const startContentY = faceTop + Math.max(0, (faceH - fullContentH) / 2);

  if (options.showCrossHeader) {
    drawByzantineCross(
      ctx,
      centerX,
      startContentY + crossReserveH * 0.36,
      W * 0.068,
      '#B07D2B',
      '#7E190E'
    );
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const bodyColor = '#1E1008';
  const rubricColor = options.inkStyle === 'rubric' ? '#8B1E13' : bodyColor;

  // Subtle parchment ink bleed warmth via shadow
  ctx.shadowColor = 'rgba(42, 20, 8, 0.14)';
  ctx.shadowBlur = Math.max(1, W * 0.0018);
  ctx.shadowOffsetY = Math.max(1, W * 0.0012);

  const textStartY = startContentY + crossReserveH + lineStep * 0.5;

  setFont(fontPx, 400);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineY = textStartY + i * lineStep;
    const totalW = ctx.measureText(line).width;
    let cursorX = centerX - totalW / 2;

    // Rubricated Byzantine initials on opening 'Ἡ' (line 0) and 'Ἀ' after sentence period ('Ἀλλὰ')
    const startsWithInitial =
      options.inkStyle === 'rubric' &&
      (i === 0 || (i > 0 && lines[i - 1].trim().endsWith('.')));

    if (startsWithInitial && line.length > 0) {
      const firstChar = Array.from(line)[0];
      const rest = line.slice(firstChar.length);
      ctx.fillStyle = rubricColor;
      ctx.fillText(firstChar, cursorX, lineY);
      cursorX += ctx.measureText(firstChar).width;
      ctx.fillStyle = bodyColor;
      ctx.fillText(rest, cursorX, lineY);
    } else {
      // Also highlight inline '. Ἀλλὰ' rubric if sentence break happened mid-line
      const splitIdx = options.inkStyle === 'rubric' ? line.indexOf('. Ἀ') : -1;
      if (splitIdx !== -1) {
        const before = line.slice(0, splitIdx + 2);
        const capA = line.slice(splitIdx + 2, splitIdx + 3);
        const after = line.slice(splitIdx + 3);
        ctx.fillStyle = bodyColor;
        ctx.fillText(before, cursorX, lineY);
        cursorX += ctx.measureText(before).width;
        ctx.fillStyle = rubricColor;
        ctx.fillText(capA, cursorX, lineY);
        cursorX += ctx.measureText(capA).width;
        ctx.fillStyle = bodyColor;
        ctx.fillText(after, cursorX, lineY);
      } else {
        ctx.fillStyle = bodyColor;
        ctx.fillText(line, cursorX, lineY);
      }
    }
  }

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}
