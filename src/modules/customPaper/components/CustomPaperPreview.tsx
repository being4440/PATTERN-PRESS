import { Maximize2, Ruler, ZoomIn, ZoomOut } from 'lucide-react';
import {
  PointerEvent,
  WheelEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  TRUE_SIZE_PX_PER_MM,
  formatSize,
} from '../../../lib/paperSizes';
import { buildPaperSVG, resolveCustomPaperPage } from '../paperSvg';
import { PaperConfig } from '../types';

interface CustomPaperPreviewProps {
  config: PaperConfig;
}

const MIN_PHYSICAL_ZOOM = 0.08;
const MAX_PHYSICAL_ZOOM = 8;

function clampZoom(z: number): number {
  return Math.min(
    MAX_PHYSICAL_ZOOM,
    Math.max(MIN_PHYSICAL_ZOOM, Math.round(z * 1000) / 1000),
  );
}

export function CustomPaperPreview({ config }: CustomPaperPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState({ width: 420, height: 594 });
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
  const [manualScale, setManualScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  const page = useMemo(() => resolveCustomPaperPage(config), [config]);
  const displayUnit = config.paper?.displayUnit ?? 'mm';
  const pageLabel = formatSize(page, displayUnit, true);

  // requestAnimationFrame-throttled SVG generation for smooth live picker/slider dragging
  const [renderedSvg, setRenderedSvg] = useState(() =>
    buildPaperSVG(config, page),
  );
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      setRenderedSvg(buildPaperSVG(config, page));
    });
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [config, page]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      setBoxSize({
        width: Math.max(160, rect.width - 56),
        height: Math.max(200, rect.height - 96),
      });
    };

    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const aspect = page.widthMm / page.heightMm;
  let fitWidthPx = boxSize.width;
  let fitHeightPx = fitWidthPx / aspect;
  if (fitHeightPx > boxSize.height) {
    fitHeightPx = boxSize.height;
    fitWidthPx = fitHeightPx * aspect;
  }

  const trueWidthPx = page.widthMm * TRUE_SIZE_PX_PER_MM;
  const trueHeightPx = page.heightMm * TRUE_SIZE_PX_PER_MM;
  const fitScale = trueWidthPx > 0 ? fitWidthPx / trueWidthPx : 1;
  const effectiveScale = zoomMode === 'fit' ? fitScale : manualScale;

  const sheetWidthPx =
    zoomMode === 'fit' ? fitWidthPx : trueWidthPx * effectiveScale;
  const sheetHeightPx =
    zoomMode === 'fit' ? fitHeightPx : trueHeightPx * effectiveScale;
  const zoomPct = Math.round(effectiveScale * 100);
  const isTrueSize = zoomMode === 'manual' && Math.abs(effectiveScale - 1) < 0.005;

  const responsiveSvg = useMemo(
    () =>
      renderedSvg.replace(
        /<svg([^>]*)>/,
        '<svg$1 style="width:100%;height:100%;display:block;">',
      ),
    [renderedSvg],
  );

  const handleFit = () => {
    setZoomMode('fit');
    setPan({ x: 0, y: 0 });
  };

  const handleTrueSize = () => {
    setZoomMode('manual');
    setManualScale(1);
    setPan({ x: 0, y: 0 });
  };

  const adjustZoomBy = (factor: number) => {
    setZoomMode('manual');
    setManualScale((prev) => {
      const base = zoomMode === 'fit' ? fitScale : prev;
      return clampZoom(base * factor);
    });
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      adjustZoomBy(factor);
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !drag.active) return;
    setPan({
      x: drag.origPanX + (e.clientX - drag.startX),
      y: drag.origPanY + (e.clientY - drag.startY),
    });
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.active) {
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  return (
    <div className="flex-1 min-w-0 h-full flex flex-col bg-linen/50 overflow-hidden relative">
      {/* Zoom Toolbar */}
      <div className="h-10 shrink-0 px-2.5 sm:px-4 border-b border-border-soft bg-paper/70 flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono tabular-nums text-ink-muted truncate">
          {pageLabel}
        </span>

        <div className="inline-flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => adjustZoomBy(1 / 1.2)}
            aria-label="Zoom out"
            title="Zoom out"
            className="p-1.5 rounded-lg border border-border-soft bg-paper hover:bg-cream text-ink-muted hover:text-ink transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="min-w-[2.6rem] sm:min-w-[3.2rem] text-center text-[11px] font-mono tabular-nums text-ink">
            {zoomPct}%
          </span>
          <button
            type="button"
            onClick={() => adjustZoomBy(1.2)}
            aria-label="Zoom in"
            title="Zoom in"
            className="p-1.5 rounded-lg border border-border-soft bg-paper hover:bg-cream text-ink-muted hover:text-ink transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleTrueSize}
            className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ml-0.5 sm:ml-1 whitespace-nowrap ${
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
            onClick={handleFit}
            className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap ${
              zoomMode === 'fit'
                ? 'bg-lavender-soft border-lavender text-lavender-deep'
                : 'border-border-soft bg-paper hover:bg-lavender-soft text-ink hover:text-lavender-deep'
            }`}
            title={`Fit ${page.label} sheet and reset pan`}
          >
            <Maximize2 className="w-3 h-3" />
            <span>Fit</span>
          </button>
        </div>
      </div>

      {/* Interactive Paper Canvas */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="flex-1 min-h-0 overflow-hidden flex items-center justify-center p-6 select-none cursor-grab active:cursor-grabbing"
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px)`,
          }}
          className="flex flex-col items-center gap-3"
        >
          <div
            style={{
              width: `${Math.round(sheetWidthPx)}px`,
              height: `${Math.round(sheetHeightPx)}px`,
            }}
            className="bg-paper rounded-[2px] shadow-[0_14px_38px_-10px_rgba(38,32,39,0.22)] ring-1 ring-ink/15 overflow-hidden shrink-0"
            dangerouslySetInnerHTML={{ __html: responsiveSvg }}
          />

          <div className="px-3 py-1 rounded-full bg-paper/90 border border-border-soft text-[11px] font-mono tabular-nums text-ink-muted shadow-xs">
            {pageLabel}
          </div>
        </div>
      </div>
    </div>
  );
}
