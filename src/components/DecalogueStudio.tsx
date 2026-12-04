import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Printer, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { PrintGuideViewer } from './PrintGuideViewer';
import { ZoomablePlate } from './ZoomablePlate';
import { loadImage } from '../utils/iconCompositor';
import {
  BleedStyle,
  DECALOGUE_WALL_1500x1600,
  DECALOGUE_WALL_1600,
  DECALOGUE_WALL_FIT_PAGE,
  DECALOGUE_WALL_LANDSCAPE,
  DECALOGUE_WALL_PORTRAIT,
  DEFAULT_PRINT_CONFIG,
  PanelCount,
  PrintDpi,
  PrintPrepConfig,
  WallDimensions,
  exportPrintSheet,
  getPanelGrid,
  getPrintDimensions,
  mmToPx,
  triggerBlobDownload,
} from '../utils/printExport';
import {
  ALTERNATE_DECALOGUE_SRC,
  DECALOGUE_SRC,
  DEFAULT_DECALOGUE_1500x1600_OPTIONS,
  DEFAULT_DECALOGUE_1600_OPTIONS,
  DEFAULT_DECALOGUE_FIT_PAGE_OPTIONS,
  DEFAULT_DECALOGUE_OPTIONS,
  DecalogueCanvasOptions,
  DecalogueFramingMode,
  DecalogueScrollVariant,
  DecalogueSizePreset,
  renderDecalogueBannerToCanvas,
} from '../utils/decalogueRenderer';

type DecalogueViewMode = 'print' | 'inspect';
type DecalogueRailTab = 'print' | 'framing';

interface DecalogueStudioProps {
  externalExportTriggerRef?: React.MutableRefObject<(() => void) | null>;
  initialSizePreset?: DecalogueSizePreset;
}

export const DecalogueStudio: React.FC<DecalogueStudioProps> = ({
  externalExportTriggerRef,
  initialSizePreset = '2500x1500',
}) => {
  const defaultOptionsForTab: DecalogueCanvasOptions =
    initialSizePreset === 'fit-page'
      ? DEFAULT_DECALOGUE_FIT_PAGE_OPTIONS
      : initialSizePreset === '1500x1600'
        ? DEFAULT_DECALOGUE_1500x1600_OPTIONS
        : initialSizePreset === '1600x1500'
          ? DEFAULT_DECALOGUE_1600_OPTIONS
          : {
              ...DEFAULT_DECALOGUE_OPTIONS,
              sizePreset: initialSizePreset,
              plateScalePct: 100,
            };

  const [viewMode, setViewMode] = useState<DecalogueViewMode>('print');
  const [railTab, setRailTab] = useState<DecalogueRailTab>('print');
  const [zoom, setZoom] = useState<number>(1);
  const [options, setOptions] = useState<DecalogueCanvasOptions>(defaultOptionsForTab);

  const [printConfig, setPrintConfig] = useState<PrintPrepConfig>({
    ...DEFAULT_PRINT_CONFIG,
    dpi: 300,
    panelCount: 1,
    format: 'jpeg',
  });

  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(DECALOGUE_SRC);
  const [isExporting, setIsExporting] = useState(false);
  const [printStatus, setPrintStatus] = useState<string | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeWall =
    options.sizePreset === 'fit-page'
      ? DECALOGUE_WALL_FIT_PAGE
      : options.sizePreset === '1500x1600'
        ? DECALOGUE_WALL_1500x1600
        : options.sizePreset === '1600x1500'
          ? DECALOGUE_WALL_1600
          : options.sizePreset === '2500x1500'
            ? DECALOGUE_WALL_LANDSCAPE
            : DECALOGUE_WALL_PORTRAIT;

  const activeSrc =
    options.scrollVariant === 'wooden-roller' ? ALTERNATE_DECALOGUE_SRC : DECALOGUE_SRC;

  useEffect(() => {
    let active = true;
    loadImage(activeSrc)
      .then((img) => {
        if (active) setSourceImg(img);
      })
      .catch(() => {
        // Fallback already set
      });
    return () => {
      active = false;
    };
  }, [activeSrc]);

  useEffect(() => {
    if (!sourceImg) return;
    let cancelled = false;
    if (!previewCanvasRef.current) {
      previewCanvasRef.current = document.createElement('canvas');
    }
    renderDecalogueBannerToCanvas(previewCanvasRef.current, sourceImg, options, 1600).then(
      () => {
        if (!cancelled && previewCanvasRef.current) {
          setPreviewUrl(previewCanvasRef.current.toDataURL('image/png'));
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [sourceImg, options]);

  const printDims = useMemo(
    () => getPrintDimensions(printConfig, activeWall),
    [printConfig, activeWall]
  );

  const bleedFillColor =
    options.scrollVariant === 'wooden-roller'
      ? options.framingMode === 'bronze-matte'
        ? '#1A0E07'
        : options.framingMode === 'ambient-crisp'
          ? '#2B180D'
          : options.framingMode === 'full-image'
            ? '#F7F4ED'
            : '#EAE0CE'
      : options.framingMode === 'bronze-matte'
        ? '#1A0E07'
        : '#25140B';

  const exceedsPngLimit = (cfg: PrintPrepConfig, wall: WallDimensions) => {
    const effBleed = cfg.bleedStyle === 'none' ? 0 : cfg.bleedMm;
    const { cols, rows } = getPanelGrid(cfg.panelCount, wall);
    const maxWmm = wall.widthMm / cols + effBleed + (cols > 1 ? cfg.overlapMm : 0);
    const maxHmm = wall.heightMm / rows + effBleed + (rows > 1 ? cfg.overlapMm : 0);
    const sheetWmm = cols === 1 ? wall.widthMm + effBleed * 2 : maxWmm;
    const sheetHmm = rows === 1 ? wall.heightMm + effBleed * 2 : maxHmm;
    return mmToPx(sheetWmm, cfg.dpi) > 16384 || mmToPx(sheetHmm, cfg.dpi) > 16384;
  };

  const handleDpiChange = (dpi: PrintDpi) => {
    setPrintError(null);
    setPrintStatus(null);
    setPrintConfig((c) => {
      const next = { ...c, dpi };
      if (next.format === 'png' && exceedsPngLimit(next, activeWall)) {
        return { ...next, panelCount: 6 };
      }
      return next;
    });
  };

  const handleSizePresetChange = (sizePreset: DecalogueSizePreset) => {
    const nextWall =
      sizePreset === 'fit-page'
        ? DECALOGUE_WALL_FIT_PAGE
        : sizePreset === '1500x1600'
          ? DECALOGUE_WALL_1500x1600
          : sizePreset === '1600x1500'
            ? DECALOGUE_WALL_1600
            : sizePreset === '2500x1500'
              ? DECALOGUE_WALL_LANDSCAPE
              : DECALOGUE_WALL_PORTRAIT;
    setOptions((o) => ({
      ...o,
      sizePreset,
      stretchToFill: false,
      plateScalePct:
        o.framingMode === 'cropped-fit' || sizePreset === 'fit-page' || sizePreset === '1500x2500'
          ? 100
          : 92,
    }));
    setPrintConfig((c) =>
      c.format === 'png' && exceedsPngLimit(c, nextWall) ? { ...c, format: 'jpeg' } : c
    );
  };

  const handlePrintExport = async (singlePanelIndex?: number) => {
    if (isExporting) return;
    setIsExporting(true);
    setPrintError(null);
    try {
      const img = sourceImg || (await loadImage(activeSrc));
      setPrintStatus('Preparing full-resolution Decalogue print master...');
      await new Promise((r) => setTimeout(r, 20));

      // Render 7500 × 4500 px (or 4500 × 7500 px) high-fidelity master canvas
      const masterCanvas = document.createElement('canvas');
      await renderDecalogueBannerToCanvas(masterCanvas, img, options, 7500);

      const totalPanels = printConfig.panelCount;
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
          activeWall,
          bleedFillColor
        );
        triggerBlobDownload(res.blob, res.filename);
      }

      setPrintStatus(
        `Exported ${indices.length} print file${indices.length > 1 ? 's' : ''} (${printConfig.dpi} DPI embedded).`
      );
    } catch (err) {
      setPrintError(err instanceof Error ? err.message : 'Unable to export print canvas.');
      setPrintStatus(null);
    } finally {
      setIsExporting(false);
    }
  };

  const handleQuickDownload = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const img = sourceImg || (await loadImage(activeSrc));
      const masterCanvas = document.createElement('canvas');
      const proofLongEdge =
        options.sizePreset === '1500x1600' || options.sizePreset === '1600x1500' ? 4800 : 5000;
      await renderDecalogueBannerToCanvas(masterCanvas, img, options, proofLongEdge);
      const blob = await new Promise<Blob>((resolve, reject) =>
        masterCanvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('PNG export failed'))),
          'image/png'
        )
      );
      const dimsLabel =
        options.sizePreset === 'fit-page'
          ? 'fit-page'
          : options.sizePreset === '1500x1600'
            ? '1500x1600mm'
            : options.sizePreset === '1600x1500'
              ? '1600x1500mm'
              : options.sizePreset === '2500x1500'
                ? '2.5x1.5m'
                : '1.5x2.5m';
      triggerBlobDownload(blob, `ten-commandments-${dimsLabel}-proof.png`);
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

  const metersLabel =
    options.sizePreset === 'fit-page'
      ? '150 × 237.8 cm'
      : options.sizePreset === '1500x1600'
        ? '150 × 160 cm'
        : options.sizePreset === '1600x1500'
          ? '160 × 150 cm'
          : options.sizePreset === '2500x1500'
            ? '2.5 × 1.5 m'
            : '1.5 × 2.5 m';
  const shortDimLabel =
    options.sizePreset === 'fit-page'
      ? 'Fit Page'
      : options.sizePreset === '1500x1600'
        ? '1500×1600'
        : options.sizePreset === '1600x1500'
          ? '1600×1500'
          : options.sizePreset === '2500x1500'
            ? '2.5×1.5m'
            : '1.5×2.5m';
  const mmLabel = `${activeWall.widthMm} × ${activeWall.heightMm} mm`;

  return (
    <>
      {/* Editorial Title Header */}
      <section className="mb-8 border-b border-[#E5DEC9] pb-7">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C] mb-3">
          <span>Wall Canvas</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {mmLabel} ({metersLabel})
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {printDims.totalWidthPx.toLocaleString()} × {printDims.totalHeightPx.toLocaleString()} px at{' '}
            {printConfig.dpi} DPI
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {options.scrollVariant === 'wooden-roller'
              ? 'Source Scroll 1295 × 1214 px'
              : 'Source Plate 3200 × 5312 px'}
          </span>
        </div>

        <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-medium tracking-tight text-[#1C1917] max-w-3xl text-balance">
          The Ten Commandments (
          {options.sizePreset === '1500x1600' || options.sizePreset === '1600x1500'
            ? mmLabel
            : metersLabel}
          )
        </h1>
      </section>

      {/* Primary Workspace */}
      <section className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8 items-start">
        {/* Left / Center Stage */}
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Decalogue canvas view modes"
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
                Canvas Print ({mmLabel})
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
                Inspect Plate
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
                wall={activeWall}
                bleedFillColor={bleedFillColor}
              />
            ) : (
              <div
                className={
                  options.sizePreset === 'fit-page' || options.sizePreset === '1500x2500'
                    ? 'mx-auto max-w-[440px]'
                    : options.sizePreset === '1500x1600'
                      ? 'mx-auto max-w-[640px]'
                      : options.sizePreset === '1600x1500'
                        ? 'mx-auto max-w-[680px]'
                        : 'w-full'
                }
              >
                <ZoomablePlate
                  src={previewUrl}
                  alt={`Ten Commandments (ΟΙ ΔΕΚΑ ΕΝΤΟΛΕΣ) prepared on ${mmLabel} (${metersLabel}) canvas`}
                  zoom={zoom}
                  aspectClass={
                    options.sizePreset === 'fit-page'
                      ? 'aspect-[1500/2378]'
                      : options.sizePreset === '1500x1600'
                        ? 'aspect-[15/16]'
                        : options.sizePreset === '1600x1500'
                          ? 'aspect-[16/15]'
                          : options.sizePreset === '2500x1500'
                            ? 'aspect-[5/3]'
                            : 'aspect-[3/5]'
                  }
                />
              </div>
            )}

            <figcaption className="mt-3 text-xs font-serif italic text-[#57534E]">
              {viewMode === 'print'
                ? `Fig. 1 — Full-scale ${mmLabel} (${metersLabel}) canvas print layout. Dashed perimeter shows the stretcher wrap fold line (${printDims.effectiveBleed} mm wrap margin).`
                : `Fig. 1 — ΟΙ ΔΕΚΑ ΕΝΤΟΛΕΣ illuminated Ten Commandments scroll composed on a ${metersLabel} gallery canvas.`}
              {viewMode === 'inspect' && zoom > 1 ? ' Drag plate to pan.' : ''}
            </figcaption>
          </figure>
        </div>

        {/* Right Rail: Print Setup / Framing & Orientation */}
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
                {shortDimLabel} Print Prep
              </button>
              <button
                type="button"
                onClick={() => setRailTab('framing')}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  railTab === 'framing'
                    ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Framing &amp; Layout
              </button>
            </div>

          {railTab === 'print' ? (
            <div className="space-y-5">
              {/* Size Preset Quick Switch inside Print Prep */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#44403C]">
                  Canvas Dimensions
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
                  <button
                    type="button"
                    onClick={() => handleSizePresetChange('1500x1600')}
                    className={`rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      options.sizePreset === '1500x1600'
                        ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    1500 × 1600 mm
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSizePresetChange('1600x1500')}
                    className={`rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      options.sizePreset === '1600x1500'
                        ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    1600 × 1500 mm
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSizePresetChange('2500x1500')}
                    className={`rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      options.sizePreset === '2500x1500'
                        ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    2.5 × 1.5 m
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSizePresetChange('1500x2500')}
                    className={`rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      options.sizePreset === '1500x2500'
                        ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    1.5 × 2.5 m
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSizePresetChange('fit-page')}
                    className={`col-span-2 rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      options.sizePreset === 'fit-page'
                        ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    Fit Page (Trim Ratio · 150 × 237.8 cm)
                  </button>
                </div>
              </div>

              {/* Print Resolution (DPI) */}
              <div className="space-y-2 border-t border-[#E5DEC9] pt-4">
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
                    ? `Master 300 DPI density (${printDims.totalWidthPx.toLocaleString()} × ${printDims.totalHeightPx.toLocaleString()} px). Exports 1-sheet JPEG or 6 lossless PNG/JPEG panels.`
                    : `Full ${mmLabel} target (${printDims.totalWidthPx.toLocaleString()} × ${printDims.totalHeightPx.toLocaleString()} px).`}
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

              {/* Sheet Layout */}
              <div className="space-y-2.5 border-t border-[#E5DEC9] pt-4">
                <span className="block text-xs font-medium text-[#44403C]">
                  Sheet Output Layout
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
                  {(
                    [
                      [1, '1 Sheet'],
                      [2, '2 Halves'],
                      [6, '6 Panels'],
                    ] as [PanelCount, string][]
                  ).map(([count, label]) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() =>
                        setPrintConfig((c) => {
                          const next = { ...c, panelCount: count };
                          if (next.format === 'png' && exceedsPngLimit(next, activeWall)) {
                            return { ...next, format: 'jpeg' };
                          }
                          return next;
                        })
                      }
                      className={`rounded px-1.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        printConfig.panelCount === count
                          ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {printConfig.panelCount > 1 && (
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

              {/* Corner marks & Format */}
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
                      const pngBlocked = fmt === 'png' && exceedsPngLimit(printConfig, activeWall);
                      return (
                        <button
                          key={fmt}
                          type="button"
                          disabled={pngBlocked}
                          title={
                            pngBlocked
                              ? 'Select 6 Panels for lossless PNG at this DPI, or use JPEG for 1-sheet export.'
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

              {/* Export CTA */}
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
                      : printConfig.panelCount > 1
                        ? `Download All ${printConfig.panelCount} Panels`
                        : `Download ${metersLabel} (${printConfig.format.toUpperCase()})`}
                  </span>
                </button>

                {printConfig.panelCount > 1 && (
                  <div className="grid grid-cols-3 gap-1">
                    {Array.from({ length: printConfig.panelCount }, (_, i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={isExporting}
                        onClick={() => handlePrintExport(i)}
                        className="rounded border border-[#DFD8CA] bg-[#FBF9F5] py-1 text-[11px] font-mono text-[#44403C] hover:border-[#78350F] hover:text-[#1C1917] disabled:opacity-50 cursor-pointer"
                      >
                        P{i + 1}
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
                  <span>
                    Save Quick Proof PNG (
                    {options.sizePreset === 'fit-page'
                      ? '3154 × 5000 px'
                      : options.sizePreset === '1500x1600'
                        ? '4500 × 4800 px'
                        : options.sizePreset === '1600x1500'
                          ? '4800 × 4500 px'
                          : options.sizePreset === '2500x1500'
                            ? '5000 × 3000 px'
                            : '3000 × 5000 px'}
                    )
                  </span>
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
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#E5DEC9] pb-2.5">
                <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
                  Artwork Framing
                </h2>
                <button
                  type="button"
                  onClick={() => setOptions(defaultOptionsForTab)}
                  disabled={JSON.stringify(options) === JSON.stringify(defaultOptionsForTab)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#78350F] hover:text-[#5C280B] disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Canvas Dimensions */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#44403C]">
                  Canvas Dimensions
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
                  <button
                    type="button"
                    onClick={() => handleSizePresetChange('1500x1600')}
                    className={`rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      options.sizePreset === '1500x1600'
                        ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    1500 × 1600 mm
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSizePresetChange('1600x1500')}
                    className={`rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      options.sizePreset === '1600x1500'
                        ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    1600 × 1500 mm
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSizePresetChange('2500x1500')}
                    className={`rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      options.sizePreset === '2500x1500'
                        ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    2.5 × 1.5 m
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSizePresetChange('1500x2500')}
                    className={`rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      options.sizePreset === '1500x2500'
                        ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    1.5 × 2.5 m
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSizePresetChange('fit-page')}
                    className={`col-span-2 rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      options.sizePreset === 'fit-page'
                        ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    Fit Page (Trim Ratio · 150 × 237.8 cm)
                  </button>
                </div>
              </div>

              {/* Scroll Artwork Variant */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#44403C]">
                  Scroll Artwork
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
                  {(
                    [
                      ['original', 'Original (Hands)'],
                      ['wooden-roller', 'Wooden-Roller'],
                    ] as [DecalogueScrollVariant, string][]
                  ).map(([variant, label]) => (
                    <button
                      key={variant}
                      type="button"
                      onClick={() =>
                        setOptions((o) => ({
                          ...o,
                          scrollVariant: variant,
                        }))
                      }
                      className={`rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        options.scrollVariant === variant
                          ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Composition / Framing Mode */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#44403C]">
                  Background &amp; Plate Fit
                </span>
                <div className="grid grid-cols-1 gap-1.5">
                  {(
                    [
                      ['cropped-fit', 'Cropped Trim & Hands · Fit to Page'],
                      ['ambient-crisp', 'Crisp Plate + Ambient Warm Aura'],
                      ['full-image', 'Full Attached Image + Extended Edges'],
                      ['bronze-matte', 'Crisp Plate on Deep Bronze Matte'],
                    ] as [DecalogueFramingMode, string][]
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        setOptions((o) => ({
                          ...o,
                          framingMode: mode,
                          plateScalePct: mode === 'cropped-fit' ? 100 : o.plateScalePct,
                          showGoldFrame: mode === 'cropped-fit' ? false : o.showGoldFrame,
                        }))
                      }
                      className={`rounded border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                        options.framingMode === mode
                          ? 'border-[#78350F] bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                          : 'border-[#DFD8CA] bg-[#EFECE4]/60 text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Stretch to fill canvas edges toggle */}
              <label className="flex items-center justify-between gap-3 cursor-pointer border-t border-[#E5DEC9] pt-4">
                <span className="text-xs text-[#1C1917]">Stretch Scroll to Fill Canvas Edges</span>
                <input
                  type="checkbox"
                  checked={options.stretchToFill}
                  onChange={(e) =>
                    setOptions((o) => ({
                      ...o,
                      stretchToFill: e.target.checked,
                      plateScalePct: e.target.checked ? 100 : o.plateScalePct,
                    }))
                  }
                  className="h-4 w-4 accent-[#78350F] cursor-pointer"
                />
              </label>

              {/* Gold frame toggle */}
              <label className="flex items-center justify-between gap-3 cursor-pointer border-t border-[#E5DEC9] pt-4">
                <span className="text-xs text-[#1C1917]">Outer Antique Gold Frame Lines</span>
                <input
                  type="checkbox"
                  checked={options.showGoldFrame}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, showGoldFrame: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#78350F] cursor-pointer"
                />
              </label>

              {/* Plate scale slider */}
              <div className="space-y-1.5 border-t border-[#E5DEC9] pt-4">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="decalogue-scale" className="font-medium text-[#44403C]">
                    Plate Size on Canvas
                  </label>
                  <span className="font-mono tabular-nums text-[#57534E]">
                    {options.plateScalePct}%
                  </span>
                </div>
                <input
                  id="decalogue-scale"
                  type="range"
                  min={76}
                  max={100}
                  step={1}
                  value={options.plateScalePct}
                  onChange={(e) =>
                    setOptions((o) => ({
                      ...o,
                      plateScalePct: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#78350F] cursor-pointer"
                />
              </div>
            </div>
          )}
        </aside>
      </section>

      {/* Canvas Specifications */}
      <section className="mt-14 border-t border-[#E5DEC9] pt-10 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8">
          <div>
            <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
              Decalogue Print Specifications
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              Prepared strictly to {metersLabel} ({mmLabel}) with high-resolution preservation of the{' '}
              {options.scrollVariant === 'wooden-roller' ? '1295 × 1214 px' : '3200 × 5312 px'} Greek
              Ten Commandments artwork and embedded physical DPI print headers.
            </p>
          </div>

          <dl className="divide-y divide-[#E5DEC9] border-t border-b border-[#E5DEC9] text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-2 py-3.5">
              <dt className="font-medium text-[#57534E]">Finished Wall Face</dt>
              <dd className="font-mono tabular-nums text-[#1C1917]">
                {mmLabel} ({activeWall.widthMm / 10} × {activeWall.heightMm / 10} cm /{' '}
                {(activeWall.widthMm / 25.4).toFixed(2)} × {(activeWall.heightMm / 25.4).toFixed(2)} in)
              </dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-2 py-3.5">
              <dt className="font-medium text-[#57534E]">300 DPI Print Sheet</dt>
              <dd className="font-mono tabular-nums text-[#1C1917]">
                {options.sizePreset === 'fit-page'
                  ? '1580 × 2458 mm · 18,661 × 29,031 px with 40 mm wrap (or 17,717 × 28,087 px at 0 mm)'
                  : options.sizePreset === '1500x1600'
                    ? '1580 × 1680 mm · 18,661 × 19,843 px with 40 mm wrap (or 17,717 × 18,898 px at 0 mm)'
                    : options.sizePreset === '1600x1500'
                      ? '1680 × 1580 mm · 19,843 × 18,661 px with 40 mm wrap (or 18,898 × 17,717 px at 0 mm)'
                      : options.sizePreset === '2500x1500'
                        ? '2580 × 1580 mm · 30,472 × 18,661 px with 40 mm wrap (or 29,528 × 17,717 px at 0 mm)'
                        : '1580 × 2580 mm · 18,661 × 30,472 px with 40 mm wrap (or 17,717 × 29,528 px at 0 mm)'}
              </dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-2 py-3.5">
              <dt className="font-medium text-[#57534E]">Attached Plate</dt>
              <dd className="font-mono tabular-nums text-[#1C1917]">
                {options.scrollVariant === 'wooden-roller'
                  ? '1295 × 1214 px RGB · ΟΙ ΔΕΚΑ ΕΝΤΟΛΕΣ (Illuminated Scroll)'
                  : '3200 × 5312 px RGBA · ΟΙ ΔΕΚΑ ΕΝΤΟΛΕΣ (Ἔξοδος 20:1–17)'}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </>
  );
};
