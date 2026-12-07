import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Crop,
  Grid,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { ChangeEvent, DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  PRESET_PALETTES,
  buildLuminanceRankedColourMap,
  extractColoursFromSvgMarkup,
  normalizeColourToHex,
} from '../core/colourEditor';
import { getLowDpiWarning } from '../core/exporter';
import {
  buildLayout,
  buildLayoutSVG,
  resolveSectionGrid,
  validateCustomCopiesInput,
} from '../core/layoutEngine';
import {
  MotifAnalysisResult,
  MotifFixResult,
  SeamlessValidationReport,
  buildSeamless3x3Config,
} from '../core/motifGuard';
import { PAPER_PRESETS, formatMm, getPaperPreset } from '../core/paper';
import {
  computeUniformTileDimensions,
  computeUniformTileDimensionsFromHeight,
} from '../core/tileExtractor';
import {
  LayoutModel,
  PaperPresetId,
  PatternConfig,
  RepeatMode,
  TileSizePreset,
  TileSource,
} from '../core/types';
import { processUploadedFile } from '../core/upload';
import { CollapsibleSection } from './CollapsibleSection';

interface SidebarProps {
  collapsed: boolean;
  originalSource: TileSource | null;
  baseTileSource: TileSource | null;
  activeTileSource: TileSource | null;
  motifAnalysis: MotifAnalysisResult | null;
  motifBeforeAnalysis: MotifAnalysisResult | null;
  motifFixResult: MotifFixResult | null;
  seamlessReport: SeamlessValidationReport | null;
  config: PatternConfig;
  layoutModel: LayoutModel;
  showRepeatBoundaries: boolean;
  showCuttingGuides: boolean;
  onSetSource: (source: TileSource | null) => void;
  onUpdatePaper: (patch: Partial<PatternConfig['paper']>) => void;
  onUpdateTile: (patch: Partial<PatternConfig['tile']>) => void;
  onUpdateCopies: (patch: Partial<PatternConfig['copies']>) => void;
  onUpdateSectionContent: (patch: Partial<PatternConfig['sectionContent']>) => void;
  onUpdatePatternSource: (patch: Partial<PatternConfig['patternSource']>) => void;
  onResetPatternSource: () => void;
  onOpenTileExtractor: () => void;
  onUpdateMotifFix: (patch: Partial<PatternConfig['motifFix']>) => void;
  onApplyMotifFix: () => void;
  onUndoMotifFix: () => void;
  onOpenSeamlessCheck: () => void;
  onSetColourMap: (colourMap: Record<string, string>) => void;
  onUpdateColourEntry: (originalHex: string, nextHex: string) => void;
  onResetColourMap: () => void;
  onSetIncludeGuidesInExport: (include: boolean) => void;
  onSetShowRepeatBoundaries: (show: boolean) => void;
  onSetShowCuttingGuides: (show: boolean) => void;
}

const TILE_PRESETS: Array<{ id: TileSizePreset; label: string; mm?: number }> = [
  { id: 'tiny', label: 'Tiny 20', mm: 20 },
  { id: 'small', label: 'Small 25', mm: 25 },
  { id: 'medium', label: 'Medium 35', mm: 35 },
  { id: 'large', label: 'Large 50', mm: 50 },
  { id: 'custom', label: 'Custom' },
];

const REPEAT_MODES: Array<{ id: RepeatMode; label: string }> = [
  { id: 'grid', label: 'Grid' },
  { id: 'half-drop', label: 'Half-drop' },
  { id: 'brick', label: 'Brick' },
  { id: 'mirror', label: 'Mirror' },
];

const COPY_CARD_PRESETS: Array<{ count: number; label: string }> = [
  { count: 1, label: '1 (full sheet)' },
  { count: 2, label: '1/2 — 2 copies' },
  { count: 4, label: '1/4 — 4 copies' },
  { count: 6, label: '1/6 — 6 copies' },
  { count: 8, label: '1/8 — 8 copies' },
  { count: 9, label: '1/9 — 9 copies' },
  { count: 10, label: '1/10 — 10 copies' },
  { count: 12, label: '1/12 — 12 copies' },
  { count: 16, label: '1/16 — 16 copies' },
];

const PRESET_COUNTS = new Set(COPY_CARD_PRESETS.map((c) => c.count));
const PAPER_SWATCHES = ['#FFFFFF', '#FAF7F2', '#F3EFFA', '#FAF0F3'];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getPaperLabelForQuestion(preset: PaperPresetId): string {
  switch (preset) {
    case 'a4':
      return 'A4';
    case 'a5':
      return 'A5';
    case 'letter':
      return 'Letter';
    case 'custom':
    default:
      return 'Custom';
  }
}

function MiniPaperThumbnail({
  pageWidthMm,
  pageHeightMm,
  cols,
  rows,
  active,
}: {
  pageWidthMm: number;
  pageHeightMm: number;
  cols: number;
  rows: number;
  active: boolean;
}) {
  const aspect = pageWidthMm / pageHeightMm;
  const thumbH = aspect >= 1 ? 24 : 32;
  const thumbW = Math.round(thumbH * aspect);

  return (
    <div
      style={{
        width: `${thumbW}px`,
        height: `${thumbH}px`,
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
      }}
      className={`grid gap-[1.5px] p-[2px] rounded-[4px] border shrink-0 transition-colors ${
        active
          ? 'bg-lavender/15 border-lavender'
          : 'bg-paper border-ink/20'
      }`}
      aria-hidden="true"
    >
      {Array.from({ length: cols * rows }).map((_, i) => (
        <span
          key={i}
          className={`rounded-[1px] ${active ? 'bg-lavender/55' : 'bg-ink/15'}`}
        />
      ))}
    </div>
  );
}

export function Sidebar({
  collapsed,
  originalSource,
  baseTileSource,
  activeTileSource,
  motifAnalysis,
  motifBeforeAnalysis,
  motifFixResult,
  seamlessReport,
  config,
  layoutModel,
  showRepeatBoundaries,
  showCuttingGuides,
  onSetSource,
  onUpdatePaper,
  onUpdateTile,
  onUpdateCopies,
  onUpdateSectionContent,
  onUpdatePatternSource,
  onResetPatternSource,
  onOpenTileExtractor,
  onUpdateMotifFix,
  onApplyMotifFix,
  onUndoMotifFix,
  onOpenSeamlessCheck,
  onSetColourMap,
  onUpdateColourEntry,
  onResetColourMap,
  onSetIncludeGuidesInExport,
  onSetShowRepeatBoundaries,
  onSetShowCuttingGuides,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const customCopiesInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [customCopiesSelected, setCustomCopiesSelected] = useState(false);
  const [lastCustomCopies, setLastCustomCopies] = useState<number>(5);
  const [customCopiesText, setCustomCopiesText] = useState<string>('5');
  const [customCopiesError, setCustomCopiesError] = useState<string | null>(null);
  const [hexDrafts, setHexDrafts] = useState<Record<string, string>>({});

  // Sync hex drafts whenever colourMap resets or changes externally
  useEffect(() => {
    setHexDrafts({});
  }, [config.colourMap, originalSource]);

  // Blob URL for original uploaded artwork thumbnail
  const [thumbUrl, setThumbUrl] = useState<string>('');
  useEffect(() => {
    if (!originalSource) {
      setThumbUrl('');
      return;
    }
    const blob = new Blob([originalSource.svgMarkup], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    setThumbUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [originalSource]);

  // Blob URL for live mini preview of extracted tile
  const [extractedThumbUrl, setExtractedThumbUrl] = useState<string>('');
  useEffect(() => {
    if (
      !activeTileSource ||
      config.patternSource.mode !== 'extract' ||
      !config.patternSource.cropRegion
    ) {
      setExtractedThumbUrl('');
      return;
    }
    const blob = new Blob([activeTileSource.svgMarkup], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    setExtractedThumbUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [
    activeTileSource,
    config.patternSource.mode,
    config.patternSource.cropRegion,
  ]);

  // Before/After tile + 3×3 mosaic mini thumbnails when fixable or fix active
  const showBeforeAfter = Boolean(
    baseTileSource &&
      motifFixResult &&
      motifFixResult.kind !== 'unchanged' &&
      (config.motifFix.enabled || motifBeforeAnalysis?.needsFix),
  );

  const [beforeAfterUrls, setBeforeAfterUrls] = useState<{
    beforeTile: string;
    afterTile: string;
    beforeMosaic: string;
    afterMosaic: string;
  } | null>(null);

  useEffect(() => {
    if (!showBeforeAfter || !baseTileSource || !motifFixResult) {
      setBeforeAfterUrls(null);
      return;
    }
    const makeUrl = (svg: string) =>
      URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));

    const cfgBefore = buildSeamless3x3Config(config, baseTileSource);
    const svgBeforeMosaic = buildLayoutSVG(
      buildLayout(cfgBefore, baseTileSource),
      baseTileSource,
      config.colourMap,
      { includeGuides: false },
    );

    const afterSrc = motifFixResult.fixedSource;
    const cfgAfter = buildSeamless3x3Config(config, afterSrc);
    const svgAfterMosaic = buildLayoutSVG(
      buildLayout(cfgAfter, afterSrc),
      afterSrc,
      config.colourMap,
      { includeGuides: false },
    );

    const urls = {
      beforeTile: makeUrl(baseTileSource.svgMarkup),
      afterTile: makeUrl(afterSrc.svgMarkup),
      beforeMosaic: makeUrl(svgBeforeMosaic),
      afterMosaic: makeUrl(svgAfterMosaic),
    };
    setBeforeAfterUrls(urls);

    return () => {
      URL.revokeObjectURL(urls.beforeTile);
      URL.revokeObjectURL(urls.afterTile);
      URL.revokeObjectURL(urls.beforeMosaic);
      URL.revokeObjectURL(urls.afterMosaic);
    };
  }, [showBeforeAfter, baseTileSource, motifFixResult, config]);

  const extractedColours = useMemo(() => {
    if (!originalSource || originalSource.kind !== 'svg') return [];
    if (originalSource.colours) return originalSource.colours;
    return extractColoursFromSvgMarkup(originalSource.svgMarkup);
  }, [originalSource]);

  const lowDpiWarning = useMemo(
    () => getLowDpiWarning(layoutModel, activeTileSource),
    [layoutModel, activeTileSource],
  );

  if (collapsed) {
    return null;
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setIsLoadingFile(true);
    try {
      const parsed = await processUploadedFile(file);
      onSetSource(parsed);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setIsLoadingFile(false);
    }
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handleFile(file);
    e.target.value = '';
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const activePaperPreset = getPaperPreset(config.paper.preset);
  const firstSec = layoutModel.sections[0];
  const paperQuestionName = getPaperLabelForQuestion(config.paper.preset);
  const isCustomCopies =
    customCopiesSelected || !PRESET_COUNTS.has(config.copies.count);

  const manualProduct = config.copies.manualCols * config.copies.manualRows;
  const manualGridInvalid =
    config.copies.gridMode === 'manual' &&
    manualProduct !== config.copies.count;

  const hasColourChanges = Object.keys(config.colourMap).length > 0;

  return (
    <aside className="w-full md:w-80 lg:w-[356px] shrink-0 bg-paper border-b md:border-b-0 md:border-r border-border-soft flex flex-col min-h-0 max-h-[48vh] md:max-h-none">
      <div className="flex-1 overflow-y-auto pp-scroll">
        {/* Global placement / low-DPI warnings if active */}
        {(layoutModel.placementLimitWarning || lowDpiWarning) && (
          <div className="p-3 border-b border-border-soft space-y-2 bg-amber-50/50">
            {layoutModel.placementLimitWarning && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 flex items-start gap-2 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>{layoutModel.placementLimitWarning}</span>
              </div>
            )}
            {lowDpiWarning && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 flex items-start gap-2 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>{lowDpiWarning}</span>
              </div>
            )}
          </div>
        )}

        {/* 1. Upload */}
        <CollapsibleSection
          title="Upload"
          subtitle={originalSource ? originalSource.filename : 'SVG, PNG, JPEG, or WebP'}
          helpText="Drop or select an SVG, PNG, JPEG, or WebP file (max 10 MB). Uploaded SVGs are sanitized automatically and never mutated."
          defaultOpen
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".svg,.png,.jpg,.jpeg,.webp,image/svg+xml,image/png,image/jpeg,image/webp"
            onChange={onFileChange}
            className="hidden"
          />

          {!originalSource ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-lavender ${
                isDragging
                  ? 'border-lavender bg-lavender-soft/60'
                  : 'border-border-soft bg-cream/60 hover:border-lavender/70 hover:bg-lavender-soft/30'
              }`}
            >
              <UploadCloud className="w-7 h-7 mx-auto text-lavender-deep mb-2" />
              <p className="text-xs font-semibold text-ink">
                {isLoadingFile
                  ? 'Reading & checking artwork…'
                  : 'Drop artwork here or click to browse'}
              </p>
              <p className="text-[11px] text-ink-muted mt-1">
                SVG, PNG, JPEG, WebP · Max 10 MB
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-border-soft overflow-hidden pp-checkerboard p-3 flex items-center justify-center h-28">
                {thumbUrl && (
                  <img
                    src={thumbUrl}
                    alt={originalSource.filename}
                    className="max-w-full max-h-full object-contain"
                  />
                )}
              </div>

              <div className="text-xs space-y-1">
                <div
                  className="font-medium text-ink truncate"
                  title={originalSource.filename}
                >
                  {originalSource.filename}
                </div>
                <div className="text-ink-muted font-mono tabular-nums flex items-center gap-1.5 flex-wrap">
                  <span>
                    {originalSource.width} × {originalSource.height} px
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{originalSource.kind === 'svg' ? 'SVG' : 'Raster'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatBytes(originalSource.fileSizeBytes)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border-soft bg-cream hover:bg-lavender-soft text-ink hover:text-lavender-deep transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Replace file
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUploadError(null);
                    onSetSource(null);
                  }}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-border-soft bg-paper hover:bg-rose-soft text-ink-muted hover:text-rose-deep transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </div>
          )}

          {uploadError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 bg-rose-soft p-3 flex items-start gap-2 text-xs text-rose-deep"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
          )}
        </CollapsibleSection>

        {/* 2. Pattern Source */}
        <CollapsibleSection
          title="Pattern source"
          subtitle={
            config.patternSource.mode === 'extract' && config.patternSource.cropRegion
              ? `Extracted ${config.patternSource.cropRegion.width} × ${config.patternSource.cropRegion.height}`
              : 'Single motif / tile'
          }
          helpText="Use the full uploaded artwork as a single tile, or crop a repeating sub-region from a larger pattern sheet via SVG viewBox."
          defaultOpen
        >
          <div className="space-y-2">
            <label
              className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                config.patternSource.mode === 'single'
                  ? 'bg-lavender-soft/60 border-lavender'
                  : 'bg-cream/50 border-border-soft hover:bg-cream'
              }`}
            >
              <input
                type="radio"
                name="pattern-source-mode"
                checked={config.patternSource.mode === 'single'}
                onChange={() => onUpdatePatternSource({ mode: 'single' })}
                className="mt-0.5 accent-lavender"
              />
              <div className="text-xs">
                <div className="font-semibold text-ink">Single motif / tile</div>
                <div className="text-[11px] text-ink-muted mt-0.5">
                  Use the entire uploaded artwork as one tile.
                </div>
              </div>
            </label>

            <label
              className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                config.patternSource.mode === 'extract'
                  ? 'bg-lavender-soft/60 border-lavender'
                  : 'bg-cream/50 border-border-soft hover:bg-cream'
              }`}
            >
              <input
                type="radio"
                name="pattern-source-mode"
                checked={config.patternSource.mode === 'extract'}
                onChange={() => {
                  onUpdatePatternSource({ mode: 'extract' });
                  if (originalSource && !config.patternSource.cropRegion) {
                    onOpenTileExtractor();
                  }
                }}
                className="mt-0.5 accent-lavender"
              />
              <div className="text-xs">
                <div className="font-semibold text-ink">
                  Extract from a pattern sheet
                </div>
                <div className="text-[11px] text-ink-muted mt-0.5">
                  Select a tile region via SVG viewBox crop.
                </div>
              </div>
            </label>
          </div>

          {config.patternSource.mode === 'extract' && (
            <div className="space-y-2.5 pt-1">
              {!originalSource ? (
                <p className="text-xs text-ink-muted">
                  Upload an artwork file first to extract a region.
                </p>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onOpenTileExtractor}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-lavender text-white hover:bg-lavender-deep transition-colors"
                  >
                    <Crop className="w-3.5 h-3.5" />
                    {config.patternSource.cropRegion
                      ? 'Adjust extracted region'
                      : 'Select region to extract'}
                  </button>

                  {config.patternSource.cropRegion && activeTileSource && (
                    <div className="rounded-xl border border-border-soft bg-cream/50 p-2.5 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-ink-muted">
                        <span className="font-medium text-ink">Extracted tile</span>
                        <span className="font-mono tabular-nums">
                          {activeTileSource.width} × {activeTileSource.height}
                        </span>
                      </div>
                      <div className="h-20 rounded-lg border border-border-soft pp-checkerboard flex items-center justify-center p-2 overflow-hidden">
                        {extractedThumbUrl && (
                          <img
                            src={extractedThumbUrl}
                            alt="Extracted tile mini preview"
                            className="max-w-full max-h-full object-contain"
                          />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={onResetPatternSource}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-border-soft bg-paper hover:bg-rose-soft text-ink hover:text-rose-deep transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset to full file
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Seamless Motif Guard Controls (Part D) */}
          {baseTileSource && (
            <div className="pt-2.5 mt-1 border-t border-border-soft space-y-2.5">
              {/* Status Badge */}
              {motifAnalysis && (
                <div
                  className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2 text-xs ${
                    motifAnalysis.status === 'complete' && !motifAnalysis.needsFix
                      ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                      : motifAnalysis.status === 'complete'
                        ? 'bg-cream border-border-soft text-ink'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    {motifAnalysis.status === 'complete' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    )}
                    <span>{motifAnalysis.statusLabel}</span>
                  </span>
                  {seamlessReport && (
                    <span className="text-[11px] font-mono text-ink-muted">
                      {seamlessReport.checks.filter((c) => c.passed).length}/
                      {seamlessReport.checks.length}
                    </span>
                  )}
                </div>
              )}

              {/* Primary Fix Motifs + Undo + Check Seamless Actions */}
              <div className="flex items-center gap-1.5">
                {!config.motifFix.enabled ? (
                  <button
                    type="button"
                    disabled={!motifBeforeAnalysis?.needsFix}
                    onClick={onApplyMotifFix}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose text-white hover:bg-rose-deep disabled:opacity-45 disabled:hover:bg-rose transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Fix motifs
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onUndoMotifFix}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border-soft bg-cream hover:bg-rose-soft text-ink hover:text-rose-deep transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Undo fix
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenSeamlessCheck}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border-soft bg-paper hover:bg-lavender-soft text-ink hover:text-lavender-deep transition-colors whitespace-nowrap"
                >
                  <Grid className="w-3.5 h-3.5" />
                  Check seamless
                </button>
              </div>

              {/* Auto-fix on upload toggle */}
              <label className="flex items-center justify-between gap-3 text-xs text-ink cursor-pointer">
                <span>Auto-fix on upload</span>
                <input
                  type="checkbox"
                  checked={config.motifFix.autoFixOnUpload}
                  onChange={(e) =>
                    onUpdateMotifFix({ autoFixOnUpload: e.target.checked })
                  }
                  className="rounded border-border-soft accent-lavender"
                />
              </label>

              {/* Before / After Tile + 3×3 Mosaic Thumbnails */}
              {beforeAfterUrls && motifFixResult && (
                <div className="rounded-xl border border-border-soft bg-cream/55 p-2.5 space-y-2">
                  <div className="text-[11px] font-medium text-ink-muted">
                    {config.motifFix.enabled
                      ? 'Before → After repair'
                      : 'Before → Fix preview'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <div className="text-[10px] font-medium text-ink-muted">
                        Before (tile · 3×3)
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        <div className="h-11 rounded-md border border-border-soft pp-checkerboard flex items-center justify-center p-1 overflow-hidden">
                          <img
                            src={beforeAfterUrls.beforeTile}
                            alt="Tile before motif fix"
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                        <div className="h-11 rounded-md border border-border-soft pp-checkerboard flex items-center justify-center p-0.5 overflow-hidden">
                          <img
                            src={beforeAfterUrls.beforeMosaic}
                            alt="3x3 mosaic before motif fix"
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[10px] font-medium text-lavender-deep">
                        After (tile · 3×3)
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        <div className="h-11 rounded-md border border-lavender/50 pp-checkerboard flex items-center justify-center p-1 overflow-hidden">
                          <img
                            src={beforeAfterUrls.afterTile}
                            alt="Tile after motif fix"
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                        <div className="h-11 rounded-md border border-lavender/50 pp-checkerboard flex items-center justify-center p-0.5 overflow-hidden">
                          <img
                            src={beforeAfterUrls.afterMosaic}
                            alt="3x3 mosaic after motif fix"
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Collapsed Advanced Motif Options (Clearance Slider 0–10%) */}
              <details className="group rounded-xl border border-border-soft bg-cream/40 px-2.5 py-2">
                <summary className="flex items-center justify-between text-[11px] font-medium text-ink-muted cursor-pointer list-none select-none">
                  <span>Advanced motif options</span>
                  <ChevronRight className="w-3.5 h-3.5 transition-transform group-open:rotate-90" />
                </summary>
                <div className="pt-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label
                      htmlFor="motif-clearance-slider"
                      className="text-ink-muted font-medium"
                    >
                      Edge clearance
                    </label>
                    <span className="font-mono tabular-nums text-ink">
                      {config.motifFix.clearancePct}%
                    </span>
                  </div>
                  <input
                    id="motif-clearance-slider"
                    type="range"
                    min={0}
                    max={10}
                    step={0.5}
                    value={config.motifFix.clearancePct}
                    onChange={(e) =>
                      onUpdateMotifFix({ clearancePct: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
              </details>
            </div>
          )}
        </CollapsibleSection>

        {/* 3. Repeat */}
        <CollapsibleSection
          title="Repeat"
          subtitle={
            config.sectionContent.mode === 'repeat'
              ? `${formatMm(config.tile.widthMm)} × ${formatMm(config.tile.heightMm)} mm · ${config.tile.repeatMode}`
              : `Single copy · ${config.sectionContent.singleFit}`
          }
          helpText="Control physical tile size in millimetres (uniform scale locked), spacing, stagger, rotation, and repeat pattern style."
          defaultOpen
        >
          {config.sectionContent.mode === 'single' ? (
            <div className="space-y-3">
              <p className="text-xs text-ink-muted">
                Section content is set to{' '}
                <span className="font-medium text-ink">Single design</span>. Switch back to
                Repeat pattern in Copies Per Sheet to tile.
              </p>
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label htmlFor="single-rot" className="font-medium text-ink-muted">
                    Design rotation
                  </label>
                  <span className="font-mono tabular-nums text-ink">
                    {config.sectionContent.singleRotationDeg}°
                  </span>
                </div>
                <input
                  id="single-rot"
                  type="range"
                  min={0}
                  max={360}
                  step={15}
                  value={config.sectionContent.singleRotationDeg}
                  onChange={(e) =>
                    onUpdateSectionContent({
                      singleRotationDeg: Number(e.target.value),
                    })
                  }
                  className="w-full"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Tile Size Presets */}
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1.5">
                  Tile size preset
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {TILE_PRESETS.map((preset) => {
                    const active = config.tile.sizePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          if (preset.mm) {
                            const dims = computeUniformTileDimensions(
                              preset.mm,
                              activeTileSource,
                            );
                            onUpdateTile({
                              sizePreset: preset.id,
                              widthMm: dims.widthMm,
                              heightMm: dims.heightMm,
                            });
                          } else {
                            onUpdateTile({ sizePreset: 'custom' });
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-lavender-soft border-lavender text-lavender-deep'
                            : 'bg-cream/70 border-border-soft text-ink-muted hover:text-ink'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tile Width / Height mm (Uniform Scale) */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="tile-w"
                    className="block text-xs font-medium text-ink-muted mb-1"
                  >
                    Width (mm)
                  </label>
                  <input
                    id="tile-w"
                    type="number"
                    min={1}
                    max={400}
                    step={0.5}
                    value={config.tile.widthMm}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val) || val < 1) return;
                      const dims = computeUniformTileDimensions(
                        val,
                        activeTileSource,
                      );
                      onUpdateTile({
                        sizePreset: 'custom',
                        widthMm: dims.widthMm,
                        heightMm: dims.heightMm,
                      });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-lavender"
                  />
                </div>
                <div>
                  <label
                    htmlFor="tile-h"
                    className="block text-xs font-medium text-ink-muted mb-1"
                  >
                    Height (mm)
                  </label>
                  <input
                    id="tile-h"
                    type="number"
                    min={1}
                    max={400}
                    step={0.5}
                    value={config.tile.heightMm}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val) || val < 1) return;
                      const dims = computeUniformTileDimensionsFromHeight(
                        val,
                        activeTileSource,
                      );
                      onUpdateTile({
                        sizePreset: 'custom',
                        widthMm: dims.widthMm,
                        heightMm: dims.heightMm,
                      });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-lavender"
                  />
                </div>
              </div>

              {/* Fix 5: Whole tiles only toggle + adjustment note */}
              <div className="space-y-1.5">
                <label className="flex items-center justify-between gap-3 text-xs text-ink cursor-pointer">
                  <span>Whole tiles only</span>
                  <input
                    type="checkbox"
                    checked={config.tile.wholeTilesOnly}
                    onChange={(e) =>
                      onUpdateTile({ wholeTilesOnly: e.target.checked })
                    }
                    className="rounded border-border-soft accent-lavender"
                  />
                </label>
                {firstSec?.wholeTileAdjustedFromMm && (
                  <p className="text-[11px] font-mono tabular-nums text-lavender-deep bg-lavender-soft/60 border border-lavender/30 rounded-lg px-2.5 py-1">
                    Tile adjusted from {formatMm(firstSec.wholeTileAdjustedFromMm)} →{' '}
                    {formatMm(firstSec.tileWidthMm)} mm ({firstSec.wholeTileCols} ×{' '}
                    {firstSec.wholeTileRows} whole tiles)
                  </p>
                )}
              </div>

              {/* Repeat Pattern Mode */}
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1.5">
                  Repeat mode
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {REPEAT_MODES.map((m) => {
                    const active = config.tile.repeatMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdateTile({ repeatMode: m.id })}
                        className={`py-1.5 px-2.5 rounded-lg text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-lavender-soft border-lavender text-lavender-deep'
                            : 'bg-cream/60 border-border-soft text-ink-muted hover:text-ink'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* H / V Spacing */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="gap-x"
                    className="block text-xs font-medium text-ink-muted mb-1"
                  >
                    H spacing (mm)
                  </label>
                  <input
                    id="gap-x"
                    type="number"
                    min={0}
                    max={150}
                    step={0.5}
                    value={config.tile.spacingXMm}
                    onChange={(e) => {
                      const v = Math.max(0, Number(e.target.value) || 0);
                      onUpdateTile({ spacingXMm: v });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-lavender"
                  />
                </div>
                <div>
                  <label
                    htmlFor="gap-y"
                    className="block text-xs font-medium text-ink-muted mb-1"
                  >
                    V spacing (mm)
                  </label>
                  <input
                    id="gap-y"
                    type="number"
                    min={0}
                    max={150}
                    step={0.5}
                    value={config.tile.spacingYMm}
                    onChange={(e) => {
                      const v = Math.max(0, Number(e.target.value) || 0);
                      onUpdateTile({ spacingYMm: v });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-lavender"
                  />
                </div>
              </div>

              {/* Stagger */}
              {(config.tile.repeatMode === 'half-drop' ||
                config.tile.repeatMode === 'brick') && (
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label
                      htmlFor="stagger-range"
                      className="font-medium text-ink-muted"
                    >
                      Stagger offset
                    </label>
                    <span className="font-mono tabular-nums text-ink">
                      {Math.round(config.tile.stagger * 100)}%
                    </span>
                  </div>
                  <input
                    id="stagger-range"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={config.tile.stagger}
                    onChange={(e) =>
                      onUpdateTile({ stagger: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
              )}

              {/* Rotation */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label htmlFor="tile-rot" className="font-medium text-ink-muted">
                    Tile rotation
                  </label>
                  <span className="font-mono tabular-nums text-ink">
                    {config.tile.rotationDeg}°
                  </span>
                </div>
                <input
                  id="tile-rot"
                  type="range"
                  min={0}
                  max={360}
                  step={5}
                  value={config.tile.rotationDeg}
                  onChange={(e) =>
                    onUpdateTile({ rotationDeg: Number(e.target.value) })
                  }
                  className="w-full"
                />
                <div className="flex gap-1 mt-1.5">
                  {[0, 90, 180, 270].map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => onUpdateTile({ rotationDeg: deg })}
                      className={`flex-1 py-1 rounded-md text-[11px] font-mono border transition-colors ${
                        config.tile.rotationDeg === deg
                          ? 'bg-lavender-soft border-lavender text-lavender-deep'
                          : 'bg-cream/50 border-border-soft text-ink-muted hover:text-ink'
                      }`}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>

              {/* Auto vs Manual Counts */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-ink-muted">
                    Repeat count
                  </span>
                  {firstSec && (
                    <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                      {firstSec.exactCols.toFixed(2).replace(/\.00$/, '')} ×{' '}
                      {(Math.floor(firstSec.exactRows * 100) / 100).toString()}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-cream border border-border-soft">
                  <button
                    type="button"
                    onClick={() => onUpdateTile({ countMode: 'auto' })}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors ${
                      config.tile.countMode === 'auto'
                        ? 'bg-paper text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Auto fill
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateTile({ countMode: 'manual' })}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors ${
                      config.tile.countMode === 'manual'
                        ? 'bg-paper text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Manual
                  </button>
                </div>

                {config.tile.countMode === 'manual' && (
                  <div className="grid grid-cols-2 gap-2.5 mt-2">
                    <div>
                      <label
                        htmlFor="manual-tile-cols"
                        className="block text-[11px] text-ink-muted mb-1"
                      >
                        Columns
                      </label>
                      <input
                        id="manual-tile-cols"
                        type="number"
                        min={1}
                        max={200}
                        value={config.tile.manualCols}
                        onChange={(e) =>
                          onUpdateTile({
                            manualCols: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-lavender"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="manual-tile-rows"
                        className="block text-[11px] text-ink-muted mb-1"
                      >
                        Rows
                      </label>
                      <input
                        id="manual-tile-rows"
                        type="number"
                        min={1}
                        max={200}
                        value={config.tile.manualRows}
                        onChange={(e) =>
                          onUpdateTile({
                            manualRows: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-lavender"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </CollapsibleSection>

        {/* 4. Paper */}
        <CollapsibleSection
          title="Paper"
          subtitle={`${formatMm(layoutModel.pageWidthMm)} × ${formatMm(layoutModel.pageHeightMm)} mm`}
          helpText="Choose physical sheet size (A4, A5, US Letter, or custom mm), orientation, print margin, full-bleed mode, and sheet background colour."
        >
          <div className="grid grid-cols-2 gap-1.5">
            {PAPER_PRESETS.map((p) => {
              const active = config.paper.preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    const patch: Partial<PatternConfig['paper']> = {
                      preset: p.id as PaperPresetId,
                    };
                    if (p.id !== 'custom') {
                      patch.widthMm = p.widthMm;
                      patch.heightMm = p.heightMm;
                    }
                    onUpdatePaper(patch);
                  }}
                  className={`px-2.5 py-2 rounded-lg text-left border transition-colors ${
                    active
                      ? 'bg-lavender-soft border-lavender text-lavender-deep'
                      : 'bg-cream/60 border-border-soft text-ink hover:bg-cream'
                  }`}
                >
                  <div className="text-xs font-semibold">{p.name}</div>
                  <div className="text-[11px] opacity-75 font-mono tabular-nums">
                    {p.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          {activePaperPreset.allowOrientation && (
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1.5">
                Orientation
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-cream border border-border-soft">
                <button
                  type="button"
                  onClick={() => onUpdatePaper({ orientation: 'portrait' })}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors ${
                    config.paper.orientation === 'portrait'
                      ? 'bg-paper text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Portrait
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePaper({ orientation: 'landscape' })}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors ${
                    config.paper.orientation === 'landscape'
                      ? 'bg-paper text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Landscape
                </button>
              </div>
            </div>
          )}

          {config.paper.preset === 'custom' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="custom-w"
                  className="block text-xs font-medium text-ink-muted mb-1"
                >
                  Width (mm)
                </label>
                <input
                  id="custom-w"
                  type="number"
                  min={20}
                  max={1500}
                  value={config.paper.widthMm}
                  onChange={(e) =>
                    onUpdatePaper({
                      widthMm: Math.max(20, Number(e.target.value) || 20),
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-lavender"
                />
              </div>
              <div>
                <label
                  htmlFor="custom-h"
                  className="block text-xs font-medium text-ink-muted mb-1"
                >
                  Height (mm)
                </label>
                <input
                  id="custom-h"
                  type="number"
                  min={20}
                  max={1500}
                  value={config.paper.heightMm}
                  onChange={(e) =>
                    onUpdatePaper({
                      heightMm: Math.max(20, Number(e.target.value) || 20),
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-lavender"
                />
              </div>
            </div>
          )}

          {/* Margins & Full-Bleed */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="paper-margin"
                className="text-xs font-medium text-ink-muted"
              >
                Margins (mm)
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.paper.fullBleed}
                  onChange={(e) =>
                    onUpdatePaper({
                      fullBleed: e.target.checked,
                      marginMm: e.target.checked
                        ? 0
                        : config.paper.marginMm > 0
                          ? config.paper.marginMm
                          : 5,
                    })
                  }
                  className="rounded border-border-soft accent-lavender"
                />
                Full-bleed (0 mm)
              </label>
            </div>
            <input
              id="paper-margin"
              type="number"
              min={0}
              max={60}
              step={0.5}
              disabled={config.paper.fullBleed}
              value={config.paper.fullBleed ? 0 : config.paper.marginMm}
              onChange={(e) => {
                const m = Math.max(0, Number(e.target.value) || 0);
                onUpdatePaper({ marginMm: m, fullBleed: m === 0 });
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink disabled:opacity-50 focus:outline-none focus:border-lavender"
            />
          </div>

          {/* Background Colour */}
          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1.5">
              Sheet background
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Sheet background colour"
                value={config.paper.backgroundColor}
                onChange={(e) =>
                  onUpdatePaper({ backgroundColor: e.target.value.toUpperCase() })
                }
                className="w-8 h-8 rounded-lg border border-border-soft cursor-pointer bg-transparent p-0.5"
              />
              <input
                type="text"
                aria-label="Sheet background hex"
                value={config.paper.backgroundColor}
                onChange={(e) =>
                  onUpdatePaper({ backgroundColor: e.target.value })
                }
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono uppercase text-ink focus:outline-none focus:border-lavender"
              />
              <div className="flex items-center gap-1">
                {PAPER_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    title={hex}
                    onClick={() => onUpdatePaper({ backgroundColor: hex })}
                    style={{ backgroundColor: hex }}
                    className={`w-5 h-5 rounded-full border transition-transform ${
                      config.paper.backgroundColor.toUpperCase() === hex
                        ? 'border-lavender scale-110 ring-2 ring-lavender/30'
                        : 'border-border-soft hover:scale-105'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </CollapsibleSection>

        {/* 5. Copies Per Sheet */}
        <CollapsibleSection
          title="Copies Per Sheet"
          subtitle={`${config.copies.count} ${
            config.copies.count === 1 ? 'copy' : 'copies'
          } · ${layoutModel.cols} × ${layoutModel.rows} grid`}
          helpText="Subdivide one sheet into multiple independent pattern cards (for example, 1/4 or 1/8 note cards) with optional dashed cutting guides."
          defaultOpen
        >
          <p className="text-xs font-semibold text-ink">
            How many designs do you want on one {paperQuestionName} sheet?
          </p>

          <div className="grid grid-cols-2 gap-2">
            {COPY_CARD_PRESETS.map((opt) => {
              const previewGrid = resolveSectionGrid(
                layoutModel.printableRect.width,
                layoutModel.printableRect.height,
                {
                  count: opt.count,
                  gridMode: 'auto',
                  manualCols: 1,
                  manualRows: 1,
                },
              );
              const selected = !isCustomCopies && config.copies.count === opt.count;

              return (
                <button
                  key={opt.count}
                  type="button"
                  onClick={() => {
                    setCustomCopiesSelected(false);
                    onUpdateCopies({
                      count: opt.count,
                      gridMode: 'auto',
                    });
                  }}
                  className={`p-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                    selected
                      ? 'bg-lavender-soft border-lavender text-lavender-deep shadow-xs'
                      : 'bg-cream/55 border-border-soft text-ink hover:bg-cream'
                  }`}
                >
                  <MiniPaperThumbnail
                    pageWidthMm={layoutModel.pageWidthMm}
                    pageHeightMm={layoutModel.pageHeightMm}
                    cols={previewGrid.cols}
                    rows={previewGrid.rows}
                    active={selected}
                  />
                  <span className="text-[11px] font-medium leading-tight">
                    {opt.label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setCustomCopiesSelected(true);
                setCustomCopiesText(String(lastCustomCopies));
                setCustomCopiesError(null);
                onUpdateCopies({ count: lastCustomCopies, gridMode: 'auto' });
                requestAnimationFrame(() => {
                  customCopiesInputRef.current?.focus();
                  customCopiesInputRef.current?.select();
                });
              }}
              className={`p-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                isCustomCopies
                  ? 'bg-lavender-soft border-lavender text-lavender-deep shadow-xs'
                  : 'bg-cream/55 border-border-soft text-ink hover:bg-cream'
              }`}
            >
              <MiniPaperThumbnail
                pageWidthMm={layoutModel.pageWidthMm}
                pageHeightMm={layoutModel.pageHeightMm}
                cols={isCustomCopies ? layoutModel.cols : 2}
                rows={isCustomCopies ? layoutModel.rows : 3}
                active={isCustomCopies}
              />
              <span className="text-[11px] font-medium leading-tight">
                Custom
              </span>
            </button>
          </div>

          {isCustomCopies && (
            <div className="space-y-1.5">
              <label
                htmlFor="custom-copies-input"
                className="block text-[11px] font-medium text-ink-muted"
              >
                Enter number of copies
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Decrease custom copies"
                  onClick={() => {
                    const base = validateCustomCopiesInput(customCopiesText).value ?? lastCustomCopies;
                    const next = Math.max(1, base - 1);
                    setCustomCopiesText(String(next));
                    setLastCustomCopies(next);
                    setCustomCopiesError(null);
                    onUpdateCopies({ count: next });
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/60 hover:bg-cream text-ink transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={customCopiesInputRef}
                  id="custom-copies-input"
                  type="text"
                  inputMode="numeric"
                  aria-label="Enter number of copies"
                  value={customCopiesText}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setCustomCopiesText(raw);
                    const res = validateCustomCopiesInput(raw);
                    if (res.valid && res.value !== null) {
                      setCustomCopiesError(null);
                      setLastCustomCopies(res.value);
                      onUpdateCopies({ count: res.value });
                    } else {
                      setCustomCopiesError(res.error);
                    }
                  }}
                  onBlur={() => {
                    const res = validateCustomCopiesInput(customCopiesText);
                    if (res.valid && res.value !== null) {
                      setCustomCopiesError(null);
                      setLastCustomCopies(res.value);
                      onUpdateCopies({ count: res.value });
                    } else {
                      setCustomCopiesError(res.error);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const res = validateCustomCopiesInput(customCopiesText);
                      if (res.valid && res.value !== null) {
                        setCustomCopiesError(null);
                        setLastCustomCopies(res.value);
                        onUpdateCopies({ count: res.value });
                      } else {
                        setCustomCopiesError(res.error);
                      }
                    }
                  }}
                  className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border bg-cream/40 text-xs font-mono tabular-nums text-ink text-center focus:outline-none ${
                    customCopiesError
                      ? 'border-rose-400 focus:border-rose-deep'
                      : 'border-border-soft focus:border-lavender'
                  }`}
                />
                <button
                  type="button"
                  aria-label="Increase custom copies"
                  onClick={() => {
                    const base = validateCustomCopiesInput(customCopiesText).value ?? lastCustomCopies;
                    const next = Math.min(100, base + 1);
                    setCustomCopiesText(String(next));
                    setLastCustomCopies(next);
                    setCustomCopiesError(null);
                    onUpdateCopies({ count: next });
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/60 hover:bg-cream text-ink transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              {customCopiesError && (
                <p role="alert" className="text-[11px] text-rose-deep">
                  {customCopiesError}
                </p>
              )}
            </div>
          )}

          {firstSec && (
            <div className="rounded-xl border border-border-soft bg-cream/50 px-3 py-2 text-xs font-mono tabular-nums text-ink flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-semibold">
                {config.copies.count}{' '}
                {config.copies.count === 1 ? 'copy' : 'copies'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {layoutModel.cols} × {layoutModel.rows} grid
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-lavender-deep font-semibold">
                {formatMm(firstSec.rect.width)} × {formatMm(firstSec.rect.height)} mm each
              </span>
            </div>
          )}

          {layoutModel.primeWarning && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 flex items-start gap-2 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{layoutModel.primeWarning}</span>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink-muted">Grid layout</span>
              <div className="inline-flex rounded-lg bg-cream p-0.5 border border-border-soft">
                <button
                  type="button"
                  onClick={() => onUpdateCopies({ gridMode: 'auto' })}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                    config.copies.gridMode === 'auto'
                      ? 'bg-paper text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Auto
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCopies({
                      gridMode: 'manual',
                      manualCols: layoutModel.cols,
                      manualRows: layoutModel.rows,
                    })
                  }
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                    config.copies.gridMode === 'manual'
                      ? 'bg-paper text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Manual
                </button>
              </div>
            </div>

            {config.copies.gridMode === 'manual' && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-ink-muted mb-1">
                    Columns
                  </label>
                  <div className="flex items-center border border-border-soft rounded-lg bg-cream/40 overflow-hidden">
                    <button
                      type="button"
                      aria-label="Decrease columns"
                      onClick={() =>
                        onUpdateCopies({
                          manualCols: Math.max(1, config.copies.manualCols - 1),
                        })
                      }
                      className="px-2 py-1.5 hover:bg-cream text-ink"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      aria-label="Manual grid columns"
                      value={config.copies.manualCols}
                      onChange={(e) =>
                        onUpdateCopies({
                          manualCols: Math.max(
                            1,
                            Math.min(100, Math.floor(Number(e.target.value) || 1)),
                          ),
                        })
                      }
                      className="w-full text-center bg-transparent text-xs font-mono tabular-nums text-ink focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Increase columns"
                      onClick={() =>
                        onUpdateCopies({
                          manualCols: Math.min(100, config.copies.manualCols + 1),
                        })
                      }
                      className="px-2 py-1.5 hover:bg-cream text-ink"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-ink-muted mb-1">
                    Rows
                  </label>
                  <div className="flex items-center border border-border-soft rounded-lg bg-cream/40 overflow-hidden">
                    <button
                      type="button"
                      aria-label="Decrease rows"
                      onClick={() =>
                        onUpdateCopies({
                          manualRows: Math.max(1, config.copies.manualRows - 1),
                        })
                      }
                      className="px-2 py-1.5 hover:bg-cream text-ink"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      aria-label="Manual grid rows"
                      value={config.copies.manualRows}
                      onChange={(e) =>
                        onUpdateCopies({
                          manualRows: Math.max(
                            1,
                            Math.min(100, Math.floor(Number(e.target.value) || 1)),
                          ),
                        })
                      }
                      className="w-full text-center bg-transparent text-xs font-mono tabular-nums text-ink focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Increase rows"
                      onClick={() =>
                        onUpdateCopies({
                          manualRows: Math.min(100, config.copies.manualRows + 1),
                        })
                      }
                      className="px-2 py-1.5 hover:bg-cream text-ink"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {(layoutModel.error || manualGridInvalid) && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 bg-rose-soft p-2.5 flex items-start gap-2 text-xs text-rose-deep"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {layoutModel.error ??
                    `Rows × columns (${manualProduct}) must equal ${config.copies.count}.`}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2 pt-1 border-t border-border-soft">
            <label className="block text-xs font-medium text-ink-muted">
              Content per section
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-cream border border-border-soft">
              <button
                type="button"
                onClick={() => onUpdateSectionContent({ mode: 'repeat' })}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors ${
                  config.sectionContent.mode === 'repeat'
                    ? 'bg-paper text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Repeat pattern
              </button>
              <button
                type="button"
                onClick={() => onUpdateSectionContent({ mode: 'single' })}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors ${
                  config.sectionContent.mode === 'single'
                    ? 'bg-paper text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Single design
              </button>
            </div>

            {config.sectionContent.mode === 'single' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-cream border border-border-soft">
                  <button
                    type="button"
                    onClick={() => onUpdateSectionContent({ singleFit: 'fit' })}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors ${
                      config.sectionContent.singleFit === 'fit'
                        ? 'bg-paper text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Fit
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSectionContent({ singleFit: 'fill' })}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors ${
                      config.sectionContent.singleFit === 'fill'
                        ? 'bg-paper text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Fill
                  </button>
                </div>
                <p className="text-[11px] text-ink-muted leading-snug">
                  {config.sectionContent.singleFit === 'fit'
                    ? 'Fit: whole design visible inside each section.'
                    : 'Fill: covers the section; edges may be cropped.'}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-border-soft">
            <label className="flex items-center justify-between gap-3 text-xs text-ink cursor-pointer">
              <span>Cutting guides (preview only)</span>
              <input
                type="checkbox"
                checked={showCuttingGuides}
                onChange={(e) => onSetShowCuttingGuides(e.target.checked)}
                className="rounded border-border-soft accent-lavender"
              />
            </label>

            <label className="flex items-center justify-between gap-3 text-xs text-ink-muted cursor-pointer">
              <span>Include guides in export</span>
              <input
                type="checkbox"
                checked={config.includeGuidesInExport}
                onChange={(e) => onSetIncludeGuidesInExport(e.target.checked)}
                className="rounded border-border-soft accent-lavender"
              />
            </label>
          </div>
        </CollapsibleSection>

        {/* 6. Colours (Phase 5) */}
        <CollapsibleSection
          title="Colours"
          subtitle={
            originalSource?.kind === 'raster'
              ? 'SVG files only'
              : extractedColours.length > 0
                ? `${extractedColours.length} SVG ${
                    extractedColours.length === 1 ? 'colour' : 'colours'
                  }`
                : 'SVG palette remapping'
          }
          helpText="Swap extracted SVG colours individually or apply a curated palette mapped darkest-to-lightest without modifying the original file."
          defaultOpen
        >
          {originalSource?.kind === 'raster' ? (
            <p className="text-xs text-ink-muted leading-relaxed">
              Colour editing is available for SVG files only.
            </p>
          ) : !originalSource ? (
            <p className="text-xs text-ink-muted leading-relaxed">
              Upload an SVG file to extract and customise its colours.
            </p>
          ) : (
            <div className="space-y-4">
              {/* Extracted SVG Colours */}
              {extractedColours.length === 0 ? (
                <p className="text-xs text-ink-muted">
                  No replaceable fill or stroke colours were found in this SVG.
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-ink-muted">
                      Artwork colours
                    </span>
                    <button
                      type="button"
                      disabled={!hasColourChanges}
                      onClick={onResetColourMap}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-deep hover:underline disabled:opacity-40 disabled:no-underline"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset original colours
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {extractedColours.map((tok) => {
                      const currentHex =
                        config.colourMap[tok.original] ?? tok.original;
                      const draftVal = hexDrafts[tok.original] ?? currentHex;

                      return (
                        <div
                          key={tok.original}
                          className="flex items-center gap-2 p-1.5 rounded-xl border border-border-soft bg-cream/50"
                        >
                          <span
                            title={`Original: ${tok.original}`}
                            style={{ backgroundColor: tok.original }}
                            className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                          />
                          <input
                            type="color"
                            aria-label={`Replace ${tok.original}`}
                            value={currentHex}
                            onChange={(e) => {
                              const next = e.target.value.toUpperCase();
                              onUpdateColourEntry(tok.original, next);
                            }}
                            className="w-7 h-7 rounded-md border border-border-soft cursor-pointer bg-transparent p-0.5 shrink-0"
                          />
                          <input
                            type="text"
                            aria-label={`Hex code for ${tok.original}`}
                            value={draftVal}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setHexDrafts((d) => ({
                                ...d,
                                [tok.original]: raw,
                              }));
                              const norm = normalizeColourToHex(raw);
                              if (norm) {
                                onUpdateColourEntry(tok.original, norm);
                              }
                            }}
                            onBlur={() => {
                              setHexDrafts((d) => {
                                const copy = { ...d };
                                delete copy[tok.original];
                                return copy;
                              });
                            }}
                            className="flex-1 min-w-0 px-2 py-1 rounded-md border border-border-soft bg-paper text-xs font-mono uppercase text-ink focus:outline-none focus:border-lavender"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Background colour quick control */}
              <div className="pt-2 border-t border-border-soft">
                <label className="block text-xs font-medium text-ink-muted mb-1.5">
                  Background colour
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="Pattern background colour"
                    value={config.paper.backgroundColor}
                    onChange={(e) =>
                      onUpdatePaper({
                        backgroundColor: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-7 h-7 rounded-md border border-border-soft cursor-pointer bg-transparent p-0.5 shrink-0"
                  />
                  <input
                    type="text"
                    aria-label="Pattern background hex"
                    value={config.paper.backgroundColor}
                    onChange={(e) =>
                      onUpdatePaper({ backgroundColor: e.target.value })
                    }
                    className="flex-1 px-2 py-1 rounded-md border border-border-soft bg-cream/40 text-xs font-mono uppercase text-ink focus:outline-none focus:border-lavender"
                  />
                </div>
              </div>

              {/* Preset Palettes (Luminance Ranked) */}
              {extractedColours.length > 0 && (
                <div className="pt-2 border-t border-border-soft space-y-2">
                  <div className="text-xs font-medium text-ink-muted">
                    Preset palettes (mapped by luminance)
                  </div>
                  <div className="space-y-1.5">
                    {PRESET_PALETTES.map((palette) => (
                      <div
                        key={palette.id}
                        className="p-2 rounded-xl border border-border-soft bg-cream/45 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-[11px] font-semibold text-ink truncate">
                            {palette.name}
                          </div>
                          <div className="flex items-center gap-1">
                            {palette.swatches.map((sw) => (
                              <span
                                key={sw}
                                style={{ backgroundColor: sw }}
                                title={sw}
                                className="w-4 h-4 rounded-full border border-black/10"
                              />
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const mapped = buildLuminanceRankedColourMap(
                              extractedColours.map((c) => c.original),
                              palette.swatches,
                            );
                            onSetColourMap(mapped);
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-lavender-soft text-lavender-deep hover:bg-lavender hover:text-white transition-colors whitespace-nowrap shrink-0"
                        >
                          Apply palette
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CollapsibleSection>

        {/* 7. Advanced */}
        <CollapsibleSection
          title="Advanced"
          subtitle="Preview overlays"
          helpText="Toggle preview-only repeat boundary boxes. Preview overlays are never included in SVG, PDF, or PNG exports."
        >
          <label className="flex items-center justify-between gap-3 text-xs text-ink cursor-pointer">
            <span>Show repeat boundaries (preview only)</span>
            <input
              type="checkbox"
              checked={showRepeatBoundaries}
              onChange={(e) => onSetShowRepeatBoundaries(e.target.checked)}
              className="rounded border-border-soft accent-lavender"
            />
          </label>
        </CollapsibleSection>
      </div>
    </aside>
  );
}
