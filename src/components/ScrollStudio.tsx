import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Printer, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { PrintGuideViewer } from './PrintGuideViewer';
import { ZoomablePlate } from './ZoomablePlate';
import { loadImage } from '../utils/iconCompositor';
import {
  BleedStyle,
  DEFAULT_PRINT_CONFIG,
  PanelCount,
  PrintDpi,
  PrintPrepConfig,
  SCROLL_WALL,
  exportPrintSheet,
  getPrintDimensions,
  triggerBlobDownload,
} from '../utils/printExport';
import {
  BLANK_SCROLL_SRC,
  DEFAULT_SCROLL_OPTIONS,
  ScrollBorderStyle,
  ScrollCaseStyle,
  ScrollFontFamily,
  ScrollInkStyle,
  ScrollCanvasOptions,
  renderScrollBannerToCanvas,
} from '../utils/scrollRenderer';

type ScrollViewMode = 'print' | 'inspect';
type ScrollRailTab = 'print' | 'typography';

interface ScrollStudioProps {
  externalExportTriggerRef?: React.MutableRefObject<(() => void) | null>;
}

export const ScrollStudio: React.FC<ScrollStudioProps> = ({ externalExportTriggerRef }) => {
  const [viewMode, setViewMode] = useState<ScrollViewMode>('print');
  const [railTab, setRailTab] = useState<ScrollRailTab>('print');
  const [zoom, setZoom] = useState<number>(1);
  const [options, setOptions] = useState<ScrollCanvasOptions>(DEFAULT_SCROLL_OPTIONS);

  const [printConfig, setPrintConfig] = useState<PrintPrepConfig>({
    ...DEFAULT_PRINT_CONFIG,
    dpi: 300,
    panelCount: 1,
    format: 'jpeg',
  });

  const [blankImg, setBlankImg] = useState<HTMLImageElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(BLANK_SCROLL_SRC);
  const [isExporting, setIsExporting] = useState(false);
  const [printStatus, setPrintStatus] = useState<string | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    loadImage(BLANK_SCROLL_SRC)
      .then((img) => {
        if (active) setBlankImg(img);
      })
      .catch(() => {
        // Fallback already set
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!blankImg) return;
    let cancelled = false;
    if (!previewCanvasRef.current) {
      previewCanvasRef.current = document.createElement('canvas');
    }
    renderScrollBannerToCanvas(previewCanvasRef.current, blankImg, options, 940).then(() => {
      if (!cancelled && previewCanvasRef.current) {
        setPreviewUrl(previewCanvasRef.current.toDataURL('image/png'));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [blankImg, options]);

  const printDims = useMemo(() => getPrintDimensions(printConfig, SCROLL_WALL), [printConfig]);

  const bleedFillColor = options.borderStyle === 'byzantine-frame' ? '#4B0D03' : '#043A6F';

  const handleDpiChange = (dpi: PrintDpi) => {
    setPrintError(null);
    setPrintStatus(null);
    setPrintConfig((c) => {
      if (dpi === 300 && c.format === 'png' && c.panelCount === 1) {
        return { ...c, dpi, panelCount: 2 };
      }
      return { ...c, dpi };
    });
  };

  const handlePrintExport = async (singlePanelIndex?: number) => {
    if (isExporting) return;
    setIsExporting(true);
    setPrintError(null);
    try {
      const img = blankImg || (await loadImage(BLANK_SCROLL_SRC));
      setPrintStatus('Rendering high-resolution calligraphic master...');
      await new Promise((r) => setTimeout(r, 20));

      // Render vector Greek calligraphy crisp at 2820 × 9000 px (47:150 × 60 px/cm)
      const masterCanvas = document.createElement('canvas');
      await renderScrollBannerToCanvas(masterCanvas, img, options, 2820);

      const totalPanels = printConfig.panelCount === 2 ? 2 : 1;
      const indices =
        typeof singlePanelIndex === 'number'
          ? [singlePanelIndex]
          : Array.from({ length: totalPanels }, (_, i) => i);

      for (const idx of indices) {
        const prefix =
          totalPanels > 1
            ? `Rendering panel ${idx + 1} of ${totalPanels}`
            : `Rendering ${printDims.totalWidthPx.toLocaleString()} × ${printDims.totalHeightPx.toLocaleString()} px (${printConfig.dpi} DPI)`;
        setPrintStatus(`${prefix}...`);
        await new Promise((r) => setTimeout(r, 25));

        const res = await exportPrintSheet(
          masterCanvas,
          printConfig,
          idx,
          null,
          (pct) => {
            if (pct < 100) {
              setPrintStatus(`${prefix}: ${pct}%`);
            }
          },
          SCROLL_WALL,
          bleedFillColor
        );
        triggerBlobDownload(res.blob, res.filename);
      }

      setPrintStatus(
        `Exported ${indices.length} print file${indices.length > 1 ? 's' : ''} (${printConfig.dpi} DPI embedded).`
      );
    } catch (err) {
      setPrintError(err instanceof Error ? err.message : 'Unable to export scroll print.');
      setPrintStatus(null);
    } finally {
      setIsExporting(false);
    }
  };

  const handleQuickDownload = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const img = blankImg || (await loadImage(BLANK_SCROLL_SRC));
      const masterCanvas = document.createElement('canvas');
      await renderScrollBannerToCanvas(masterCanvas, img, options, 1880);
      const blob = await new Promise<Blob>((resolve, reject) =>
        masterCanvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('PNG export failed'))),
          'image/png'
        )
      );
      triggerBlobDownload(blob, 'chrysostom-scroll-47x150cm.png');
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    if (!externalExportTriggerRef) return;
    externalExportTriggerRef.current = () => {
      void handlePrintExport();
    };
    return () => {
      externalExportTriggerRef.current = null;
    };
  });

  const handleZoomIn = () => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))));
  const handleZoomOut = () => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))));

  const isDefaultText = options.text === DEFAULT_SCROLL_OPTIONS.text;

  return (
    <>
      {/* Editorial Title Header */}
      <section className="mb-8 border-b border-[#E5DEC9] pb-7">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C] mb-3">
          <span>New Vertical Canvas</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">47 × 150 cm (470 × 1500 mm)</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {printDims.totalWidthPx.toLocaleString()} × {printDims.totalHeightPx.toLocaleString()} px at{' '}
            {printConfig.dpi} DPI
          </span>
          <span aria-hidden="true">·</span>
          <span>Apolytikion of St. John Chrysostom</span>
        </div>

        <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-medium tracking-tight text-[#1C1917] max-w-3xl text-balance">
          Vertical Liturgical Scroll (47 × 150 cm)
        </h1>
      </section>

      {/* Primary Workspace */}
      <section className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8 items-start">
        {/* Left / Center Stage */}
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Scroll canvas view modes"
              className="inline-flex flex-wrap items-center gap-1 rounded-md border border-[#DFD8CA] bg-[#F3EFE6] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'print'}
                onClick={() => setViewMode('print')}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'print'
                    ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Canvas Print (470 × 1500 mm)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'inspect'}
                onClick={() => setViewMode('inspect')}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'inspect'
                    ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Inspect Calligraphy
              </button>
            </div>

            {viewMode === 'inspect' && (
              <div className="inline-flex items-center gap-1 rounded-md border border-[#DFD8CA] bg-[#F3EFE6] p-1">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 1}
                  aria-label="Zoom out"
                  className="flex h-7 w-7 items-center justify-center rounded text-[#44403C] hover:bg-[#FBF9F5] disabled:opacity-40 cursor-pointer"
                >
                  <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="px-2 font-mono text-xs tabular-nums text-[#1C1917] whitespace-nowrap">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= 3}
                  aria-label="Zoom in"
                  className="flex h-7 w-7 items-center justify-center rounded text-[#44403C] hover:bg-[#FBF9F5] disabled:opacity-40 cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                {zoom > 1 && (
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    className="ml-1 rounded px-2 py-1 text-xs font-medium text-[#78350F] hover:bg-[#FBF9F5] whitespace-nowrap cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            )}
          </div>

          <figure className="border border-[#D6CEBE] bg-[#EFECE4] p-4 sm:p-6">
            {viewMode === 'print' ? (
              <PrintGuideViewer
                src={previewUrl}
                config={printConfig}
                wall={SCROLL_WALL}
                bleedFillColor={bleedFillColor}
              />
            ) : (
              <div className="mx-auto max-w-[360px]">
                <ZoomablePlate
                  src={previewUrl}
                  alt="47 × 150 cm Byzantine scroll featuring the Apolytikion of St. John Chrysostom"
                  zoom={zoom}
                  aspectClass="aspect-[47/150]"
                />
              </div>
            )}

            <figcaption className="mt-3 text-xs font-serif italic text-[#57534E]">
              {viewMode === 'print'
                ? `Fig. 1 — Full-scale 470 × 1500 mm (47 × 150 cm) vertical scroll print sheet. Dashed perimeter indicates the stretcher fold edge (${printDims.effectiveBleed} mm wrap margin).`
                : 'Fig. 1 — Apolytikion of St. John Chrysostom rendered in polytonic Greek across an elongated Byzantine parchment scroll.'}
              {viewMode === 'inspect' && zoom > 1 ? ' Drag plate to pan.' : ''}
            </figcaption>
          </figure>
        </div>

        {/* Right Rail: Print Setup / Scroll & Typography */}
        <aside className="border border-[#DFD8CA] bg-[#F7F4EE] p-6 space-y-6">
          <div className="grid grid-cols-2 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
            <button
              type="button"
              onClick={() => setRailTab('print')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                railTab === 'print'
                  ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              47×150 Print Prep
            </button>
            <button
              type="button"
              onClick={() => setRailTab('typography')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                railTab === 'typography'
                  ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Scroll &amp; Text
            </button>
          </div>

          {railTab === 'print' ? (
            <div className="space-y-5">
              {/* DPI */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#44403C]">Print Resolution</span>
                  <span className="font-mono tabular-nums text-[#78716C]">
                    {printConfig.dpi} DPI
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
                  {([72, 100, 150, 300] as PrintDpi[]).map((dpi) => (
                    <button
                      key={dpi}
                      type="button"
                      onClick={() => handleDpiChange(dpi)}
                      className={`rounded px-1.5 py-1.5 text-xs font-mono tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                        printConfig.dpi === dpi
                          ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs font-medium'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {dpi} DPI
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[#78716C] leading-relaxed">
                  {printConfig.dpi === 300
                    ? 'Master print density (5,551 × 17,717 px front face). Exports 1-sheet JPEG or 2 vertical PNG/JPEG halves.'
                    : printConfig.dpi === 150
                      ? 'High-detail canvas target (2,776 × 8,858 px front face).'
                      : printConfig.dpi === 100
                        ? 'Standard banner target (1,850 × 5,906 px front face).'
                        : 'Fast proof target (1,332 × 4,252 px front face).'}
                </p>
              </div>

              {/* Bleed */}
              <div className="space-y-2.5 border-t border-[#E5DEC9] pt-4">
                <span className="block text-xs font-medium text-[#44403C]">
                  Canvas Stretcher Wrap Bleed
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
                  {(
                    [
                      ['none', '0 mm'],
                      ['mirror', 'Mirror'],
                      ['solid', 'Solid'],
                    ] as [BleedStyle, string][]
                  ).map(([style, label]) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setPrintConfig((c) => ({ ...c, bleedStyle: style }))}
                      className={`rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        printConfig.bleedStyle === style
                          ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {printConfig.bleedStyle !== 'none' && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#57534E]">Frame Depth / Wrap</span>
                      <span className="font-mono tabular-nums text-[#1C1917]">
                        +{printConfig.bleedMm} mm/side
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {[30, 40, 50].map((mm) => (
                        <button
                          key={mm}
                          type="button"
                          onClick={() => setPrintConfig((c) => ({ ...c, bleedMm: mm }))}
                          className={`rounded border py-1 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                            printConfig.bleedMm === mm
                              ? 'border-[#78350F] bg-[#78350F]/10 text-[#1C1917] font-medium'
                              : 'border-[#DFD8CA] bg-[#FBF9F5] text-[#57534E] hover:text-[#1C1917]'
                          }`}
                        >
                          {mm} mm
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Roll Tiling */}
              <div className="space-y-2.5 border-t border-[#E5DEC9] pt-4">
                <span className="block text-xs font-medium text-[#44403C]">
                  Sheet Output Layout
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
                  {(
                    [
                      [1, '1 Seamless Sheet'],
                      [2, '2 Halves (1×2)'],
                    ] as [PanelCount, string][]
                  ).map(([count, label]) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() =>
                        setPrintConfig((c) => {
                          if (c.dpi === 300 && c.format === 'png' && count === 1) {
                            return { ...c, panelCount: count, format: 'jpeg' };
                          }
                          return { ...c, panelCount: count };
                        })
                      }
                      className={`rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        printConfig.panelCount === count
                          ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {printConfig.panelCount === 2 && (
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-[#57534E]">Seam Overlap</span>
                    <div className="inline-flex gap-1">
                      {[0, 15].map((ov) => (
                        <button
                          key={ov}
                          type="button"
                          onClick={() => setPrintConfig((c) => ({ ...c, overlapMm: ov }))}
                          className={`rounded border px-2 py-0.5 font-mono text-[11px] tabular-nums cursor-pointer ${
                            printConfig.overlapMm === ov
                              ? 'border-[#78350F] bg-[#78350F]/10 text-[#1C1917]'
                              : 'border-[#DFD8CA] bg-[#FBF9F5] text-[#57534E]'
                          }`}
                        >
                          {ov} mm
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Fold marks & format */}
              <div className="space-y-3 border-t border-[#E5DEC9] pt-4">
                {printConfig.bleedStyle !== 'none' && (
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-xs text-[#1C1917]">Include Fold Corner Marks</span>
                    <input
                      type="checkbox"
                      checked={printConfig.includeCornerMarks}
                      onChange={(e) =>
                        setPrintConfig((c) => ({
                          ...c,
                          includeCornerMarks: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#78350F] cursor-pointer"
                    />
                  </label>
                )}

                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#44403C]">File Format</span>
                  <div className="inline-flex items-center gap-1 rounded border border-[#DFD8CA] bg-[#EFECE4] p-0.5">
                    {(['jpeg', 'png'] as const).map((fmt) => {
                      const pngBlocked =
                        fmt === 'png' && printConfig.dpi === 300 && printConfig.panelCount === 1;
                      return (
                        <button
                          key={fmt}
                          type="button"
                          disabled={pngBlocked}
                          title={
                            pngBlocked
                              ? 'Select 2 Halves (1×2) for lossless PNG at 300 DPI, or use JPEG for 1-sheet export.'
                              : undefined
                          }
                          onClick={() => setPrintConfig((c) => ({ ...c, format: fmt }))}
                          className={`rounded px-2.5 py-1 text-[11px] font-mono uppercase transition-colors disabled:opacity-40 cursor-pointer ${
                            printConfig.format === fmt
                              ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                              : 'text-[#57534E] hover:text-[#1C1917]'
                          }`}
                        >
                          {fmt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Print CTA */}
              <div className="space-y-2.5 border-t border-[#E5DEC9] pt-4">
                <button
                  type="button"
                  onClick={() => handlePrintExport()}
                  disabled={isExporting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#78350F] px-4 py-2.5 text-sm font-semibold text-[#FBF9F5] transition-colors hover:bg-[#5C280B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#78350F] disabled:opacity-60 cursor-pointer"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isExporting
                      ? 'Generating Print File...'
                      : printConfig.panelCount === 2
                        ? 'Download 2 Scroll Panels'
                        : `Download 47×150 cm (${printConfig.format.toUpperCase()})`}
                  </span>
                </button>

                {printConfig.panelCount === 2 && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {[0, 1].map((i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={isExporting}
                        onClick={() => handlePrintExport(i)}
                        className="rounded border border-[#DFD8CA] bg-[#FBF9F5] py-1 text-[11px] font-mono text-[#44403C] hover:border-[#78350F] hover:text-[#1C1917] disabled:opacity-50 cursor-pointer"
                      >
                        {i === 0 ? 'Top Half (P1)' : 'Bottom Half (P2)'}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleQuickDownload}
                  disabled={isExporting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-[#DFD8CA] bg-[#FBF9F5] px-4 py-2 text-xs font-medium text-[#44403C] hover:border-[#78350F] hover:text-[#1C1917] disabled:opacity-60 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save Quick Proof PNG (1880 × 6000 px)</span>
                </button>

                {printStatus && (
                  <p className="text-xs text-[#44403C] leading-snug">{printStatus}</p>
                )}
                {printError && (
                  <p className="text-xs text-[#9A3412] leading-snug">{printError}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E5DEC9] pb-2.5">
                <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
                  Calligraphy &amp; Framing
                </h2>
                <button
                  type="button"
                  onClick={() => setOptions(DEFAULT_SCROLL_OPTIONS)}
                  disabled={JSON.stringify(options) === JSON.stringify(DEFAULT_SCROLL_OPTIONS)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#78350F] hover:text-[#5C280B] disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Scroll Text */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="scroll-hymn-text" className="font-medium text-[#44403C]">
                    Polytonic Greek Inscription
                  </label>
                  {!isDefaultText && (
                    <button
                      type="button"
                      onClick={() =>
                        setOptions((o) => ({ ...o, text: DEFAULT_SCROLL_OPTIONS.text }))
                      }
                      className="text-[11px] text-[#78350F] hover:underline cursor-pointer"
                    >
                      Restore hymn
                    </button>
                  )}
                </div>
                <textarea
                  id="scroll-hymn-text"
                  rows={6}
                  value={options.text}
                  onChange={(e) => setOptions((o) => ({ ...o, text: e.target.value }))}
                  className="w-full rounded border border-[#DFD8CA] bg-[#FBF9F5] p-2.5 font-serif text-sm leading-relaxed text-[#1C1917] focus:border-[#78350F] focus:outline-none"
                />
              </div>

              {/* Font Family */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#44403C]">Byzantine Typeface</span>
                <div className="grid grid-cols-3 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
                  {(
                    [
                      ['Agion Oros X', 'Agion Oros'],
                      ['KS Byzantine', 'KS Byzantine'],
                      ['GFS Gazis', 'GFS Gazis'],
                    ] as [ScrollFontFamily, string][]
                  ).map(([font, label]) => (
                    <button
                      key={font}
                      type="button"
                      onClick={() => setOptions((o) => ({ ...o, fontFamily: font }))}
                      className={`rounded px-1.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        options.fontFamily === font
                          ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Letter Case & Ink Rubric */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#44403C]">Script Case</span>
                  <div className="grid grid-cols-2 gap-1 rounded border border-[#DFD8CA] bg-[#EFECE4] p-0.5">
                    {(
                      [
                        ['polytonic', 'Exact'],
                        ['uncial', 'Caps'],
                      ] as [ScrollCaseStyle, string][]
                    ).map(([cs, label]) => (
                      <button
                        key={cs}
                        type="button"
                        onClick={() => setOptions((o) => ({ ...o, caseStyle: cs }))}
                        className={`rounded py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          options.caseStyle === cs
                            ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                            : 'text-[#57534E]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#44403C]">Initial Ink</span>
                  <div className="grid grid-cols-2 gap-1 rounded border border-[#DFD8CA] bg-[#EFECE4] p-0.5">
                    {(
                      [
                        ['rubric', 'Rubric'],
                        ['umber', 'Umber'],
                      ] as [ScrollInkStyle, string][]
                    ).map(([ink, label]) => (
                      <button
                        key={ink}
                        type="button"
                        onClick={() => setOptions((o) => ({ ...o, inkStyle: ink }))}
                        className={`rounded py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          options.inkStyle === ink
                            ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                            : 'text-[#57534E]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Border Style */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#44403C]">Canvas Border</span>
                <div className="grid grid-cols-2 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
                  {(
                    [
                      ['byzantine-frame', 'Byzantine Frame'],
                      ['royal-blue', 'Clean Royal Blue'],
                    ] as [ScrollBorderStyle, string][]
                  ).map(([bs, label]) => (
                    <button
                      key={bs}
                      type="button"
                      onClick={() => setOptions((o) => ({ ...o, borderStyle: bs }))}
                      className={`rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        options.borderStyle === bs
                          ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 cursor-pointer pt-1">
                <span className="text-xs text-[#1C1917]">Include Byzantine Cross Header</span>
                <input
                  type="checkbox"
                  checked={options.showCrossHeader}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, showCrossHeader: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#78350F] cursor-pointer"
                />
              </label>

              {/* Size & Line Spacing */}
              <div className="space-y-3 border-t border-[#E5DEC9] pt-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="scroll-font-scale" className="font-medium text-[#44403C]">
                      Text Size Scale
                    </label>
                    <span className="font-mono tabular-nums text-[#57534E]">
                      {options.fontSizeScalePct}%
                    </span>
                  </div>
                  <input
                    id="scroll-font-scale"
                    type="range"
                    min={80}
                    max={120}
                    step={2}
                    value={options.fontSizeScalePct}
                    onChange={(e) =>
                      setOptions((o) => ({
                        ...o,
                        fontSizeScalePct: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#78350F] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="scroll-line-height" className="font-medium text-[#44403C]">
                      Line Leading
                    </label>
                    <span className="font-mono tabular-nums text-[#57534E]">
                      {options.lineHeightRatio.toFixed(2)}×
                    </span>
                  </div>
                  <input
                    id="scroll-line-height"
                    type="range"
                    min={1.35}
                    max={1.85}
                    step={0.03}
                    value={options.lineHeightRatio}
                    onChange={(e) =>
                      setOptions((o) => ({
                        ...o,
                        lineHeightRatio: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#78350F] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}
        </aside>
      </section>

      {/* Scroll Print Specification Grid */}
      <section className="mt-14 border-t border-[#E5DEC9] pt-10 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8">
          <div>
            <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
              Scroll Canvas Specifications
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              Formatted strictly to 47 × 150 cm (470 × 1500 mm) with vector-rendered polytonic
              Greek typography and embedded physical DPI print headers.
            </p>
          </div>

          <dl className="divide-y divide-[#E5DEC9] border-t border-b border-[#E5DEC9] text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-2 py-3.5">
              <dt className="font-medium text-[#57534E]">Finished Wall Face</dt>
              <dd className="font-mono tabular-nums text-[#1C1917]">
                470 × 1500 mm (47.0 × 150.0 cm / 18.50 × 59.06 in)
              </dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-2 py-3.5">
              <dt className="font-medium text-[#57534E]">300 DPI Print Sheet</dt>
              <dd className="font-mono tabular-nums text-[#1C1917]">
                550 × 1580 mm · 6,496 × 18,661 px with 40 mm wrap (or 5,551 × 17,717 px at 0 mm)
              </dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-2 py-3.5">
              <dt className="font-medium text-[#57534E]">Liturgical Text</dt>
              <dd
                className="text-[#1C1917] leading-relaxed"
                style={{ fontFamily: `"${options.fontFamily}", "Agion Oros X", serif` }}
              >
                {options.text}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </>
  );
};
