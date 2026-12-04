import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ImagePlus, Printer, RotateCcw, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import { PrintGuideViewer } from './PrintGuideViewer';
import { ZoomablePlate } from './ZoomablePlate';
import { loadImage } from '../utils/iconCompositor';
import { ScrollFontFamily } from '../utils/scrollRenderer';
import {
  BLANK_WALL_1500x1600,
  BleedStyle,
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
  BlankArtworkFit,
  BlankCanvasOptions,
  BlankSurfacePreset,
  DEFAULT_BLANK_CANVAS_OPTIONS,
  DecalogueScrollCaseStyle,
  DecalogueScrollInkStyle,
  FULLPAGE_BLANK_SCROLL_SRC,
  getBlankSurfaceHex,
  renderBlankCanvasToCanvas,
} from '../utils/blankCanvasRenderer';

type BlankViewMode = 'print' | 'inspect';
type BlankRailTab = 'canvas' | 'print';

interface BlankCanvasStudioProps {
  externalExportTriggerRef?: React.MutableRefObject<(() => void) | null>;
}

const BYZANTINE_FONTS: ScrollFontFamily[] = ['Agion Oros X', 'KS Byzantine', 'GFS Gazis'];

export const BlankCanvasStudio: React.FC<BlankCanvasStudioProps> = ({
  externalExportTriggerRef,
}) => {
  const [viewMode, setViewMode] = useState<BlankViewMode>('print');
  const [railTab, setRailTab] = useState<BlankRailTab>('canvas');
  const [zoom, setZoom] = useState<number>(1);
  const [options, setOptions] = useState<BlankCanvasOptions>(DEFAULT_BLANK_CANVAS_OPTIONS);

  const [printConfig, setPrintConfig] = useState<PrintPrepConfig>({
    ...DEFAULT_PRINT_CONFIG,
    dpi: 300,
    panelCount: 1,
    format: 'jpeg',
  });

  const [scrollImg, setScrollImg] = useState<HTMLImageElement | null>(null);
  const [artworkImg, setArtworkImg] = useState<HTMLImageElement | null>(null);
  const [artworkLabel, setArtworkLabel] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(FULLPAGE_BLANK_SCROLL_SRC);
  const [isExporting, setIsExporting] = useState(false);
  const [printStatus, setPrintStatus] = useState<string | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeWall = BLANK_WALL_1500x1600;
  const bleedFillColor = getBlankSurfaceHex(options);

  useEffect(() => {
    let active = true;
    loadImage(FULLPAGE_BLANK_SCROLL_SRC)
      .then((img) => {
        if (active) setScrollImg(img);
      })
      .catch(() => {
        // Fallback already set
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (options.surfacePreset === 'full-scroll' && !scrollImg) return;
    let cancelled = false;
    if (!previewCanvasRef.current) {
      previewCanvasRef.current = document.createElement('canvas');
    }
    renderBlankCanvasToCanvas(
      previewCanvasRef.current,
      options,
      artworkImg,
      scrollImg,
      1600
    ).then(() => {
      if (!cancelled && previewCanvasRef.current) {
        setPreviewUrl(previewCanvasRef.current.toDataURL('image/png'));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [options, artworkImg, scrollImg]);

  const printDims = useMemo(
    () => getPrintDimensions(printConfig, activeWall),
    [printConfig, activeWall]
  );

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

  const handleUploadArtwork = async (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await loadImage(objectUrl);
      setArtworkImg(img);
      setArtworkLabel(`${file.name} (${img.naturalWidth} × ${img.naturalHeight} px)`);
      setPrintError(null);
    } catch {
      setPrintError('Could not load the selected image file.');
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const handleClearArtwork = () => {
    setArtworkImg(null);
    setArtworkLabel(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePrintExport = async (singlePanelIndex?: number) => {
    if (isExporting) return;
    setIsExporting(true);
    setPrintError(null);
    try {
      const sImg =
        options.surfacePreset === 'full-scroll'
          ? scrollImg || (await loadImage(FULLPAGE_BLANK_SCROLL_SRC))
          : scrollImg;
      setPrintStatus('Preparing 1500 × 1600 mm full-page scroll master...');
      await new Promise((r) => setTimeout(r, 20));

      const masterCanvas = document.createElement('canvas');
      await renderBlankCanvasToCanvas(masterCanvas, options, artworkImg, sImg, 4800);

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
      const sImg =
        options.surfacePreset === 'full-scroll'
          ? scrollImg || (await loadImage(FULLPAGE_BLANK_SCROLL_SRC))
          : scrollImg;
      const masterCanvas = document.createElement('canvas');
      await renderBlankCanvasToCanvas(masterCanvas, options, artworkImg, sImg, 4800);
      const blob = await new Promise<Blob>((resolve, reject) =>
        masterCanvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('PNG export failed'))),
          'image/png'
        )
      );
      triggerBlobDownload(blob, 'full-scroll-ten-commandments-1500x1600mm-proof.png');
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

  const isDefaultState =
    JSON.stringify(options) === JSON.stringify(DEFAULT_BLANK_CANVAS_OPTIONS) && !artworkImg;

  return (
    <>
      {/* Editorial Title Header */}
      <section className="mb-8 border-b border-[#E5DEC9] pb-7">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C] mb-3">
          <span>Full-Page Illuminated Scroll</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">1500 × 1600 mm (150 × 160 cm)</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {printDims.totalWidthPx.toLocaleString()} × {printDims.totalHeightPx.toLocaleString()} px at{' '}
            {printConfig.dpi} DPI
          </span>
          <span aria-hidden="true">·</span>
          <span>15:16 Exact Aspect</span>
        </div>

        <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-medium tracking-tight text-[#1C1917] max-w-3xl text-balance">
          {options.includeCommandments
            ? 'Full-Page Ten Commandments Scroll (1500 × 1600 mm)'
            : 'Blank Full-Page Scroll (1500 × 1600 mm)'}
        </h1>
      </section>

      {/* Primary Workspace */}
      <section className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8 items-start">
        {/* Left / Center Stage */}
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Full-page scroll view modes"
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
                Canvas Print (1500 × 1600 mm)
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
                Inspect Scroll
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

          <figure
            className="border border-[#D6CEBE] bg-[#EFECE4] p-4 sm:p-6"
            onDragOver={(e) => {
              e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file && file.type.startsWith('image/')) {
                void handleUploadArtwork(file);
              }
            }}
          >
            {previewUrl ? (
              viewMode === 'print' ? (
                <PrintGuideViewer
                  src={previewUrl}
                  config={printConfig}
                  wall={activeWall}
                  bleedFillColor={bleedFillColor}
                />
              ) : (
                <div className="mx-auto max-w-[640px]">
                  <ZoomablePlate
                    src={previewUrl}
                    alt="Full-page 1500 × 1600 mm Byzantine scroll with Ten Commandments"
                    zoom={zoom}
                    aspectClass="aspect-[15/16]"
                  />
                </div>
              )
            ) : (
              <div className="mx-auto max-w-[640px] aspect-[15/16] bg-[#EFE5D3] border border-[#DFD8CA]" />
            )}

            <figcaption className="mt-3 text-xs font-serif italic text-[#57534E]">
              {viewMode === 'print'
                ? `Fig. 1 — Full-scale 1500 × 1600 mm (150 × 160 cm) illuminated parchment scroll print layout. Dashed perimeter marks the stretcher wrap fold line (${printDims.effectiveBleed} mm wrap margin).`
                : `Fig. 1 — Full-page 1500 × 1600 mm illuminated vellum scroll with ΟΙ ΔΕΚΑ ΕΝΤΟΛΕΣ (1 aligned horizontally with 5) in ${options.fontFamily}.`}
              {viewMode === 'inspect' && zoom > 1 ? ' Drag plate to pan.' : ''}
            </figcaption>
          </figure>
        </div>

        {/* Right Rail */}
        <aside className="border border-[#DFD8CA] bg-[#F7F4EE] p-6 space-y-6">
          <div className="grid grid-cols-2 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
            <button
              type="button"
              onClick={() => setRailTab('canvas')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                railTab === 'canvas'
                  ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Scroll &amp; Text
            </button>
            <button
              type="button"
              onClick={() => setRailTab('print')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                railTab === 'print'
                  ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              1500×1600 Print Prep
            </button>
          </div>

          {railTab === 'canvas' ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#E5DEC9] pb-2.5">
                <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
                  Scroll &amp; Decalogue
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setOptions(DEFAULT_BLANK_CANVAS_OPTIONS);
                    handleClearArtwork();
                  }}
                  disabled={isDefaultState}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#78350F] hover:text-[#5C280B] disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Surface Mode */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#44403C]">
                  Canvas Surface
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setOptions((o) => ({ ...o, surfacePreset: 'full-scroll' }))
                    }
                    className={`col-span-2 inline-flex items-center gap-2 rounded border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      options.surfacePreset === 'full-scroll'
                        ? 'border-[#78350F] bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                        : 'border-[#DFD8CA] bg-[#EFECE4]/60 text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-xs border border-[#B07D2B] shrink-0"
                      style={{
                        background: 'linear-gradient(135deg, #EFE2C6 0%, #C6A979 100%)',
                      }}
                      aria-hidden="true"
                    />
                    <span>Full-Page Illuminated Vellum Scroll</span>
                  </button>

                  {(
                    [
                      ['gallery-white', 'Gallery White', '#FFFFFF'],
                      ['archival-ivory', 'Archival Ivory', '#FBF8F1'],
                      ['cotton-rag', 'Cotton Rag', '#F3ECE0'],
                      ['bronze-umber', 'Deep Umber', '#241309'],
                    ] as [BlankSurfacePreset, string, string][]
                  ).map(([preset, label, swatch]) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setOptions((o) => ({ ...o, surfacePreset: preset }))
                      }
                      className={`inline-flex items-center gap-2 rounded border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                        options.surfacePreset === preset
                          ? 'border-[#78350F] bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                          : 'border-[#DFD8CA] bg-[#EFECE4]/60 text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-xs border border-[#D6CEBE] shrink-0"
                        style={{ backgroundColor: swatch }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Ten Commandments Typography */}
              <div className="space-y-3 border-t border-[#E5DEC9] pt-4">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-xs font-medium text-[#1C1917]">
                    Inscribe 10 Commandments (1–10)
                  </span>
                  <input
                    type="checkbox"
                    checked={options.includeCommandments}
                    onChange={(e) =>
                      setOptions((o) => ({ ...o, includeCommandments: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#78350F] cursor-pointer"
                  />
                </label>

                {options.includeCommandments && (
                  <div className="space-y-3 pt-1">
                    {/* Byzantine Font Selection */}
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-[#44403C]">
                        Byzantine Font
                      </span>
                      <div className="grid grid-cols-3 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
                        {BYZANTINE_FONTS.map((font) => (
                          <button
                            key={font}
                            type="button"
                            onClick={() => setOptions((o) => ({ ...o, fontFamily: font }))}
                            className={`rounded px-1.5 py-1.5 text-[11px] font-medium transition-colors truncate cursor-pointer ${
                              options.fontFamily === font
                                ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                                : 'text-[#57534E] hover:text-[#1C1917]'
                            }`}
                          >
                            {font}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Ink & Case */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <span className="block text-[11px] font-medium text-[#57534E]">
                          Ink Style
                        </span>
                        <div className="grid grid-cols-2 gap-1 rounded border border-[#DFD8CA] bg-[#EFECE4] p-0.5">
                          {(
                            [
                              ['rubric', 'Rubric'],
                              ['umber', 'Umber'],
                            ] as [DecalogueScrollInkStyle, string][]
                          ).map(([style, label]) => (
                            <button
                              key={style}
                              type="button"
                              onClick={() => setOptions((o) => ({ ...o, inkStyle: style }))}
                              className={`rounded py-1 text-[11px] font-medium cursor-pointer ${
                                options.inkStyle === style
                                  ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                                  : 'text-[#57534E]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="block text-[11px] font-medium text-[#57534E]">
                          Script Case
                        </span>
                        <div className="grid grid-cols-2 gap-1 rounded border border-[#DFD8CA] bg-[#EFECE4] p-0.5">
                          {(
                            [
                              ['polytonic', 'Polytonic'],
                              ['uncial', 'Uncial'],
                            ] as [DecalogueScrollCaseStyle, string][]
                          ).map(([style, label]) => (
                            <button
                              key={style}
                              type="button"
                              onClick={() => setOptions((o) => ({ ...o, caseStyle: style }))}
                              className={`rounded py-1 text-[11px] font-medium cursor-pointer ${
                                options.caseStyle === style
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

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="full-scroll-font-scale" className="font-medium text-[#44403C]">
                          Text Size Scale
                        </label>
                        <span className="font-mono tabular-nums text-[#57534E]">
                          {options.fontSizeScalePct}%
                        </span>
                      </div>
                      <input
                        id="full-scroll-font-scale"
                        type="range"
                        min={80}
                        max={115}
                        step={1}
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

                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <span className="text-xs text-[#1C1917]">Byzantine Cross Header</span>
                      <input
                        type="checkbox"
                        checked={options.showCrossHeader}
                        onChange={(e) =>
                          setOptions((o) => ({ ...o, showCrossHeader: e.target.checked }))
                        }
                        className="h-4 w-4 accent-[#78350F] cursor-pointer"
                      />
                    </label>
                  </div>
                )}

                <label className="flex items-center justify-between gap-3 cursor-pointer">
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
              </div>

              {/* Optional Artwork Placement */}
              <div className="space-y-2.5 border-t border-[#E5DEC9] pt-4">
                <span className="block text-xs font-medium text-[#44403C]">
                  Layer Custom Image (Optional)
                </span>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      void handleUploadArtwork(file);
                    }
                  }}
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-md border border-[#DFD8CA] bg-[#FBF9F5] px-3 py-2 text-xs font-medium text-[#1C1917] hover:border-[#78350F] transition-colors cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-[#78350F]" aria-hidden="true" />
                    <span>{artworkImg ? 'Replace Image' : 'Upload Image'}</span>
                  </button>

                  {artworkImg && (
                    <button
                      type="button"
                      onClick={handleClearArtwork}
                      aria-label="Remove uploaded artwork"
                      className="inline-flex items-center justify-center rounded-md border border-[#DFD8CA] bg-[#FBF9F5] px-2.5 py-2 text-xs text-[#9A3412] hover:border-[#9A3412] transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {artworkLabel && (
                  <p className="text-[11px] font-mono text-[#57534E] truncate" title={artworkLabel}>
                    {artworkLabel}
                  </p>
                )}

                {artworkImg && (
                  <div className="grid grid-cols-3 gap-1 rounded-md border border-[#DFD8CA] bg-[#EFECE4] p-1">
                    {(
                      [
                        ['contain', 'Fit'],
                        ['stretch', 'Stretch'],
                        ['cover', 'Fill'],
                      ] as [BlankArtworkFit, string][]
                    ).map(([fit, label]) => (
                      <button
                        key={fit}
                        type="button"
                        onClick={() => setOptions((o) => ({ ...o, artworkFit: fit }))}
                        className={`rounded px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          options.artworkFit === fit
                            ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick Export */}
              <div className="space-y-2 border-t border-[#E5DEC9] pt-4">
                <button
                  type="button"
                  onClick={() => handlePrintExport()}
                  disabled={isExporting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#78350F] px-4 py-2.5 text-sm font-semibold text-[#FBF9F5] transition-colors hover:bg-[#5C280B] disabled:opacity-60 cursor-pointer"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isExporting
                      ? 'Generating Print File...'
                      : `Export 1500 × 1600 mm (${printConfig.format.toUpperCase()})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleQuickDownload}
                  disabled={isExporting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-[#DFD8CA] bg-[#FBF9F5] px-4 py-2 text-xs font-medium text-[#44403C] hover:border-[#78350F] hover:text-[#1C1917] disabled:opacity-60 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save Quick Proof PNG (4500 × 4800 px)</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Print Resolution (DPI) */}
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
                    ? `Master 300 DPI density (${printDims.totalWidthPx.toLocaleString()} × ${printDims.totalHeightPx.toLocaleString()} px). Exports 1-sheet JPEG or 6 lossless PNG/JPEG panels.`
                    : `Full 1500 × 1600 mm target (${printDims.totalWidthPx.toLocaleString()} × ${printDims.totalHeightPx.toLocaleString()} px).`}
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
                        : `Download 150 × 160 cm (${printConfig.format.toUpperCase()})`}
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
                  <span>Save Quick Proof PNG (4500 × 4800 px)</span>
                </button>

                {printStatus && (
                  <p className="text-xs text-[#44403C] leading-snug">{printStatus}</p>
                )}
                {printError && (
                  <p className="text-xs text-[#9A3412] leading-snug">{printError}</p>
                )}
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
              Full-Page Scroll Print Specifications
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              Prepared strictly to 1500 × 1600 mm (150 × 160 cm) with edge-to-edge illuminated
              vellum scroll texture, Byzantine calligraphic Ten Commandments, and embedded physical
              DPI headers.
            </p>
          </div>

          <dl className="divide-y divide-[#E5DEC9] border-t border-b border-[#E5DEC9] text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-2 py-3.5">
              <dt className="font-medium text-[#57534E]">Finished Wall Face</dt>
              <dd className="font-mono tabular-nums text-[#1C1917]">
                1500 × 1600 mm (150 × 160 cm / 59.06 × 62.99 in)
              </dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-2 py-3.5">
              <dt className="font-medium text-[#57534E]">300 DPI Print Sheet</dt>
              <dd className="font-mono tabular-nums text-[#1C1917]">
                1580 × 1680 mm · 18,661 × 19,843 px with 40 mm wrap (or 17,717 × 18,898 px at 0 mm)
              </dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-2 py-3.5">
              <dt className="font-medium text-[#57534E]">Calligraphy &amp; Scroll</dt>
              <dd className="font-mono tabular-nums text-[#1C1917]">
                {options.fontFamily} · ΟΙ ΔΕΚΑ ΕΝΤΟΛΕΣ (1 aligned to 5) · {options.surfacePreset === 'full-scroll' ? 'Full-Page Vellum Scroll' : bleedFillColor.toUpperCase()}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </>
  );
};
