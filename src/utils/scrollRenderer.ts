export const BLANK_SCROLL_SRC = '/src/assets/images/blank_byzantine_scroll_1795855288103.jpg';

export const DEFAULT_CHRYSOSTOM_TEXT =
  'Ἡ τοῦ στόματός σου καθάπερ πυρσός ἐκλάμψασα χάρις, τὴν οἰκουμένην ἐφώτισεν, ἀφιλαργυρίας τῷ κόσμῳ θησαυροὺς ἐναπέθετο, τὸ ὕψος ἡμῖν τῆς ταπεινοφροσύνης ὑπέδειξεν. Ἀλλὰ σοῖς λόγοις παιδεύων, Πάτερ, Ἰωάννη Χρυσόστομε, πρέσβευε τῷ Λόγῳ Χριστῷ τῷ Θεῷ, σωθῆναι τὰς ψυχὰς ἡμῶν.';

export type ScrollFontFamily = 'Agion Oros X' | 'KS Byzantine' | 'GFS Gazis';
export type ScrollBorderStyle = 'byzantine-frame' | 'royal-blue';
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
  borderStyle: 'byzantine-frame',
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
 * Renders the 47 × 150 cm (470 × 1500 mm, exact 47:150 aspect ratio) St. John Chrysostom scroll banner
 * onto `targetCanvas` at configurable width (e.g. 940×3000 for live preview, or 3760×12000 for 300 DPI master).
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
  const H = Math.round((W * 1500) / 470); // exact 47:150 ratio (940x3000 or 3760x12000)
  if (targetCanvas.width !== W) targetCanvas.width = W;
  if (targetCanvas.height !== H) targetCanvas.height = H;

  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Uniform liturgical deep royal-blue backdrop matching scroll artwork edge (4, 58, 111)
  ctx.fillStyle = '#043A6F';
  ctx.fillRect(0, 0, W, H);

  // 2. Seamless 7-slice vertical scroll elongation keeping top/bottom curls & side notches strictly 1:1
  // Source image is 768 x 1376; scroll bbox is x=114..653 (539px wide), y=76..1299
  const srcW = blankScrollImg.naturalWidth || 768;
  const srcCropX = Math.round(srcW * (104 / 768));
  const srcCropW = Math.round(srcW * (560 / 768)); // includes ~10px blue feather margin each side
  const scrollBoxSrcW = 539 * (srcW / 768);

  const desiredScrollWidth = W * (options.borderStyle === 'byzantine-frame' ? 0.79 : 0.82);
  const drawScale = desiredScrollWidth / scrollBoxSrcW;
  const drawW = srcCropW * drawScale;
  const drawX = (W - drawW) / 2;

  const topSrcY = 68;
  const midSrcY1 = 540;
  const midSrcY2 = 880;
  const botSrcY = 1308;

  const topH = (midSrcY1 - topSrcY) * drawScale;
  const botH = (botSrcY - midSrcY2) * drawScale;
  const midBandSrcH = midSrcY2 - midSrcY1;
  const midBandDrawH = midBandSrcH * drawScale;

  const topMargin = H * 0.056;
  const bottomMargin = H * 0.056;
  const totalScrollH = H - topMargin - bottomMargin;
  const midGapH = Math.max(0, totalScrollH - topH - botH);

  // Middle notch-free mirrored bands (C0 continuous transitions at 540 and 880)
  if (midGapH > 0) {
    let oddSegCount = Math.max(1, Math.round(midGapH / midBandDrawH));
    if (oddSegCount % 2 === 0) oddSegCount += 1;
    const exactSegH = midGapH / oddSegCount;

    for (let i = 0; i < oddSegCount; i++) {
      const yPos = topMargin + topH + i * exactSegH;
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

  // Draw top curl band (y=68..540)
  ctx.drawImage(
    blankScrollImg,
    srcCropX,
    topSrcY,
    srcCropW,
    midSrcY1 - topSrcY,
    drawX,
    topMargin,
    drawW,
    topH
  );

  // Draw bottom curl band (y=880..1308)
  ctx.drawImage(
    blankScrollImg,
    srcCropX,
    midSrcY2,
    srcCropW,
    botSrcY - midSrcY2,
    drawX,
    topMargin + topH + midGapH,
    drawW,
    botH
  );

  // 3. Optional outer Byzantine Vermilion & Gold frame border matching the diptych plate
  if (options.borderStyle === 'byzantine-frame') {
    const pxPerMm = W / 470;
    const outerBurnt = 9.5 * pxPerMm;
    const gold1 = 2.2 * pxPerMm;
    const vermilion = 5.5 * pxPerMm;
    const gold2 = 1.8 * pxPerMm;

    // Outer dark burgundy-crimson margin
    ctx.strokeStyle = '#4B0D03';
    ctx.lineWidth = outerBurnt;
    ctx.strokeRect(outerBurnt / 2, outerBurnt / 2, W - outerBurnt, H - outerBurnt);

    // Outer gold hairline
    const g1Off = outerBurnt + gold1 / 2;
    ctx.strokeStyle = '#D4A143';
    ctx.lineWidth = gold1;
    ctx.strokeRect(g1Off, g1Off, W - g1Off * 2, H - g1Off * 2);

    // Inner vermilion red band
    const vOff = outerBurnt + gold1 + vermilion / 2;
    ctx.strokeStyle = '#7A180B';
    ctx.lineWidth = vermilion;
    ctx.strokeRect(vOff, vOff, W - vOff * 2, H - vOff * 2);

    // Inner gold hairline
    const g2Off = outerBurnt + gold1 + vermilion + gold2 / 2;
    ctx.strokeStyle = '#D4A143';
    ctx.lineWidth = gold2;
    ctx.strokeRect(g2Off, g2Off, W - g2Off * 2, H - g2Off * 2);
  }

  // 4. Crisp polytonic Greek calligraphy layout inside inner writable parchment face
  // Inner parchment flat zone spans y from ~(topMargin + 150*drawScale) to ~(topMargin + totalScrollH - 148*drawScale)
  const faceTop = topMargin + 168 * drawScale;
  const faceBottom = topMargin + totalScrollH - 165 * drawScale;
  const faceH = faceBottom - faceTop;
  // Center X of parchment face inside blank scroll (in 768px image, face inner is 164..604 -> center ~384)
  const centerX = W / 2;
  const safeTextWidth = scrollBoxSrcW * drawScale * 0.68; // keeps clean parchment margins inside curled edges

  const displayText =
    options.caseStyle === 'uncial'
      ? options.text.toLocaleUpperCase('el-GR')
      : options.text;

  // Auto-fit base font size cleanly inside faceH so ALL lines fit effortlessly with room to spare
  const baseFontPx = Math.round(W * 0.056 * (options.fontSizeScalePct / 100));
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
