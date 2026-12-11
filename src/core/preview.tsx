import { Maximize2, Minus, Plus, Ruler } from 'lucide-react';
import {
  MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { TRUE_SIZE_PX_PER_MM, formatSize } from '../lib/paperSizes';
import { buildLayoutSVG } from './layoutEngine';
import { formatMm, resolveActivePaperSpec } from './paper';
import { LayoutModel, PatternConfig, TileSource } from './types';

interface PreviewCanvasProps {
  layoutModel: LayoutModel;
  source: TileSource | null;
  config: PatternConfig;
  showRepeatBoundaries: boolean;
  showCuttingGuides: boolean;
}

const MIN_PHYSICAL_ZOOM = 0.08;
const MAX_PHYSICAL_ZOOM = 8;

function clampZoom(z: number): number {
  return Math.min(
    MAX_PHYSICAL_ZOOM,
    Math.max(MIN_PHYSICAL_ZOOM, Math.round(z * 1000) / 1000),
  );
}

export function PreviewCanvas({
  layoutModel,
  source,
  config,
  showRepeatBoundaries,
  showCuttingGuides,
}: PreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 800, height: 640 });
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
  const [manualScale, setManualScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(
    null,
  );

  // Measure available canvas container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Single source of truth: ONLY render buildLayoutSVG() output
  const svgString = useMemo(
    () =>
      buildLayoutSVG(layoutModel, source, config.colourMap, {
        includeGuides: showCuttingGuides,
        showRepeatBoundaries,
      }),
    [layoutModel, source, config.colourMap, showCuttingGuides, showRepeatBoundaries],
  );

  // Convert SVG string to safe Blob URL for crisp vector rendering in <img>
  const [svgBlobUrl, setSvgBlobUrl] = useState<string>('');
  useEffect(() => {
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setSvgBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [svgString]);

  // Base fit-to-screen pixel dimensions preserving exact page aspect ratio
  const fitSheetDims = useMemo(() => {
    const padX = 72;
    const padY = 96;
    const availW = Math.max(200, viewportSize.width - padX);
    const availH = Math.max(200, viewportSize.height - padY);
    const pageAspect = layoutModel.pageWidthMm / layoutModel.pageHeightMm;

    let width = availW;
    let height = width / pageAspect;
    if (height > availH) {
      height = availH;
      width = height * pageAspect;
    }
    return { width, height };
  }, [viewportSize.width, viewportSize.height, layoutModel.pageWidthMm, layoutModel.pageHeightMm]);

  const trueWidthPx = layoutModel.pageWidthMm * TRUE_SIZE_PX_PER_MM;
  const trueHeightPx = layoutModel.pageHeightMm * TRUE_SIZE_PX_PER_MM;
  const fitScale = trueWidthPx > 0 ? fitSheetDims.width / trueWidthPx : 1;
  const effectiveScale = zoomMode === 'fit' ? fitScale : manualScale;

  const renderedWidth =
    zoomMode === 'fit' ? fitSheetDims.width : trueWidthPx * effectiveScale;
  const renderedHeight =
    zoomMode === 'fit' ? fitSheetDims.height : trueHeightPx * effectiveScale;
  const zoomPct = Math.round(effectiveScale * 100);
  const isTrueSize = zoomMode === 'manual' && Math.abs(effectiveScale - 1) < 0.005;

  const handleFitToScreen = useCallback(() => {
    setZoomMode('fit');
    setPan({ x: 0, y: 0 });
  }, []);

  const handleTrueSize = useCallback(() => {
    setZoomMode('manual');
    setManualScale(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const adjustZoomBy = useCallback(
    (factor: number) => {
      setZoomMode('manual');
      setManualScale((prev) => {
        const base = zoomMode === 'fit' ? fitScale : prev;
        return clampZoom(base * factor);
      });
    },
    [zoomMode, fitScale],
  );

  // Ctrl + scroll zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        adjustZoomBy(factor);
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [adjustZoomBy]);

  const handleMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setIsPanning(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  useEffect(() => {
    if (!isPanning) return;
    const onMove = (e: MouseEvent) => {
      if (!dragStartRef.current) return;
      setPan({
        x: dragStartRef.current.panX + (e.clientX - dragStartRef.current.x),
        y: dragStartRef.current.panY + (e.clientY - dragStartRef.current.y),
      });
    };
    const onUp = () => {
      setIsPanning(false);
      dragStartRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isPanning]);

  const pageSpec = useMemo(() => resolveActivePaperSpec(config.paper), [config.paper]);
  const displayUnit = config.paper.displayUnit ?? 'mm';
  const persistentPageLabel = formatSize(pageSpec, displayUnit, true);
  const shortDimensionsLabel = formatSize(pageSpec, displayUnit, false);

  return (
    <div className="relative flex-1 flex flex-col min-w-0 min-h-0 bg-linen">
      {/* Interactive Pan/Zoom Surface */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        className={`relative flex-1 overflow-hidden flex items-center justify-center select-none ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Scaled Sheet Container */}
        <div
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0)`,
            width: `${renderedWidth}px`,
            height: `${renderedHeight}px`,
          }}
          className="relative shrink-0 transition-[box-shadow] duration-150"
        >
          {/* Crisp Paper Sheet with Boundary & Drop Shadow */}
          <div className="w-full h-full bg-white border border-ink/15 shadow-[0_14px_40px_rgba(38,32,39,0.12),0_2px_8px_rgba(38,32,39,0.06)] overflow-hidden relative">
            {svgBlobUrl && (
              <img
                src={svgBlobUrl}
                alt={`Pattern sheet preview (${persistentPageLabel})`}
                draggable={false}
                className="block w-full h-full pointer-events-none select-none"
              />
            )}

            {/* Empty Prompt Overlay when no artwork is uploaded */}
            {!source && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none">
                <div className="max-w-xs space-y-1.5">
                  <p className="font-display text-sm font-semibold text-ink/75">
                    Ready for artwork
                  </p>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Upload an SVG, PNG, JPEG, or WebP file in the left panel to populate this{' '}
                    <span className="font-mono tabular-nums">{shortDimensionsLabel}</span> sheet.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Exact Dimensions, Paper Name & Orientation Label directly beneath the paper */}
          <div className="mt-2.5 flex items-center justify-center gap-2 text-xs text-ink-muted pointer-events-none whitespace-nowrap">
            <span className="font-mono tabular-nums font-medium text-ink">
              {persistentPageLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {layoutModel.cols}×{layoutModel.rows} grid
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Canvas Zoom & Fit Controls */}
      <div className="shrink-0 h-10 sm:h-11 px-2.5 sm:px-4 bg-paper/90 border-t border-border-soft flex items-center justify-between gap-2 sm:gap-4 text-xs">
        <div className="flex items-center gap-1.5 sm:gap-2 text-ink-muted min-w-0 truncate">
          <span className="font-mono tabular-nums text-[11px] sm:text-xs text-ink font-medium truncate">
            {persistentPageLabel}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="hidden sm:inline shrink-0">
            {layoutModel.effectiveMarginMm === 0
              ? 'Full bleed'
              : `${formatMm(layoutModel.effectiveMarginMm)} mm margin`}
          </span>
          {source && layoutModel.sections[0] && (
            <>
              <span aria-hidden="true" className="hidden md:inline">
                ·
              </span>
              <span className="hidden md:inline font-mono tabular-nums shrink-0">
                {config.sectionContent.mode === 'repeat'
                  ? `Tile ${formatMm(layoutModel.sections[0].tileWidthMm)} × ${formatMm(layoutModel.sections[0].tileHeightMm)} mm`
                  : `Single (${config.sectionContent.singleFit})`}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <span className="text-ink-muted mr-2 hidden lg:inline">
            Drag to pan · Ctrl+scroll to zoom
          </span>
          <button
            type="button"
            onClick={() => adjustZoomBy(1 / 1.2)}
            aria-label="Zoom out"
            className="p-1.5 rounded-lg border border-border-soft bg-paper hover:bg-cream text-ink transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="w-10 sm:w-12 text-center font-mono tabular-nums text-[11px] sm:text-xs text-ink font-medium">
            {zoomPct}%
          </span>
          <button
            type="button"
            onClick={() => adjustZoomBy(1.2)}
            aria-label="Zoom in"
            className="p-1.5 rounded-lg border border-border-soft bg-paper hover:bg-cream text-ink transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleTrueSize}
            className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg border text-[11px] sm:text-xs font-medium transition-colors ml-0.5 sm:ml-1 whitespace-nowrap ${
              isTrueSize
                ? 'bg-lavender-soft border-lavender text-lavender-deep'
                : 'border-border-soft bg-paper hover:bg-lavender-soft text-ink hover:text-lavender-deep'
            }`}
            title="100% physical scale (1 mm = 96 / 25.4 CSS px)"
          >
            <Ruler className="w-3 h-3" />
            <span>True size</span>
          </button>
          <button
            type="button"
            onClick={handleFitToScreen}
            className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg border text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
              zoomMode === 'fit'
                ? 'bg-lavender-soft border-lavender text-lavender-deep'
                : 'border-border-soft bg-paper hover:bg-lavender-soft text-ink hover:text-lavender-deep'
            }`}
          >
            <Maximize2 className="w-3 h-3" />
            <span>Fit</span>
          </button>
        </div>
      </div>
    </div>
  );
}
