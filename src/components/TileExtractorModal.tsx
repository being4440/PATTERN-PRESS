import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Lock,
  Magnet,
  RotateCcw,
  Unlock,
  X,
} from 'lucide-react';
import { PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeSheetCutLines,
  snapCropToCleanCutLines,
} from '../core/motifGuard';
import { clampCropRegion, extractTileSource } from '../core/tileExtractor';
import { TileSource, ViewBox } from '../core/types';

interface TileExtractorModalProps {
  open: boolean;
  source: TileSource;
  initialCrop: ViewBox | null;
  onApply: (crop: ViewBox) => void;
  onResetToFull: () => void;
  onClose: () => void;
}

type DragHandle =
  | 'new'
  | 'move'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w';

interface DragSession {
  handle: DragHandle;
  startX: number;
  startY: number;
  startCrop: ViewBox;
  stageRect: DOMRect;
}

function defaultCropFromBounds(vb: ViewBox): ViewBox {
  const side = Math.min(vb.width, vb.height) * 0.5;
  return clampCropRegion(
    {
      minX: vb.minX + (vb.width - side) / 2,
      minY: vb.minY + (vb.height - side) / 2,
      width: side,
      height: side,
    },
    vb,
    true,
  );
}

export function TileExtractorModal({
  open,
  source,
  initialCrop,
  onApply,
  onResetToFull,
  onClose,
}: TileExtractorModalProps) {
  const vb = source.viewBox;
  const [lockSquare, setLockSquare] = useState<boolean>(true);
  const [draftCrop, setDraftCrop] = useState<ViewBox>(() =>
    initialCrop
      ? clampCropRegion(initialCrop, vb, false)
      : defaultCropFromBounds(vb),
  );

  // Sync draft when modal opens
  useEffect(() => {
    if (open) {
      const next = initialCrop
        ? clampCropRegion(initialCrop, source.viewBox, false)
        : defaultCropFromBounds(source.viewBox);
      setDraftCrop(next);
      setLockSquare(Math.abs(next.width - next.height) < 0.05);
    }
  }, [open, initialCrop, source.viewBox]);

  // Blob URL for full original source image
  const [sourceUrl, setSourceUrl] = useState('');
  useEffect(() => {
    if (!open) return;
    const blob = new Blob([source.svgMarkup], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    setSourceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [open, source.svgMarkup]);

  // Clean gap cut lines for Mode B snapping (Fix 4)
  const sheetCutLines = useMemo(
    () => (open && source.kind === 'svg' ? computeSheetCutLines(source) : null),
    [open, source],
  );
  const [snapToGaps, setSnapToGaps] = useState(true);

  // Live preview of extracted tile via viewBox cropping (zero rasterisation, source untouched)
  const extractedPreview = useMemo(
    () => extractTileSource(source, draftCrop),
    [source, draftCrop],
  );
  const [previewUrl, setPreviewUrl] = useState('');
  useEffect(() => {
    if (!open) return;
    const blob = new Blob([extractedPreview.svgMarkup], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [open, extractedPreview.svgMarkup]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);

  const clientToViewBox = (
    clientX: number,
    clientY: number,
    rect: DOMRect,
  ): { vx: number; vy: number } => {
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return {
      vx: vb.minX + nx * vb.width,
      vy: vb.minY + ny * vb.height,
    };
  };

  const startDrag = (handle: DragHandle, e: ReactPointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    let startCrop = draftCrop;
    if (handle === 'new') {
      const { vx, vy } = clientToViewBox(e.clientX, e.clientY, rect);
      startCrop = { minX: vx, minY: vy, width: 1, height: 1 };
    }
    dragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startCrop,
      stageRect: rect,
    };
  };

  useEffect(() => {
    if (!open) return;

    const onPointerMove = (e: PointerEvent) => {
      const session = dragRef.current;
      if (!session) return;
      const { handle, startX, startY, startCrop, stageRect } = session;

      const dx = ((e.clientX - startX) / stageRect.width) * vb.width;
      const dy = ((e.clientY - startY) / stageRect.height) * vb.height;
      const minSize = Math.max(1, Math.min(vb.width, vb.height) * 0.02);

      if (handle === 'move') {
        setDraftCrop(
          clampCropRegion(
            {
              ...startCrop,
              minX: startCrop.minX + dx,
              minY: startCrop.minY + dy,
            },
            vb,
            false,
          ),
        );
        return;
      }

      if (handle === 'new') {
        const cur = clientToViewBox(e.clientX, e.clientY, stageRect);
        const anchorX = startCrop.minX;
        const anchorY = startCrop.minY;
        let w = Math.abs(cur.vx - anchorX);
        let h = Math.abs(cur.vy - anchorY);
        if (lockSquare) {
          const side = Math.max(w, h, minSize);
          w = side;
          h = side;
        } else {
          w = Math.max(w, minSize);
          h = Math.max(h, minSize);
        }
        const x = cur.vx >= anchorX ? anchorX : anchorX - w;
        const y = cur.vy >= anchorY ? anchorY : anchorY - h;
        setDraftCrop(clampCropRegion({ minX: x, minY: y, width: w, height: h }, vb, lockSquare));
        return;
      }

      // Edge / corner resize handles
      let left = startCrop.minX;
      let top = startCrop.minY;
      let right = startCrop.minX + startCrop.width;
      let bottom = startCrop.minY + startCrop.height;

      if (handle.includes('w')) left = Math.min(right - minSize, startCrop.minX + dx);
      if (handle.includes('e')) right = Math.max(left + minSize, right + dx);
      if (handle.includes('n')) top = Math.min(bottom - minSize, startCrop.minY + dy);
      if (handle.includes('s')) bottom = Math.max(top + minSize, bottom + dy);

      let width = right - left;
      let height = bottom - top;

      if (lockSquare) {
        const side = Math.max(width, height);
        if (handle.includes('w')) left = right - side;
        if (handle.includes('n')) top = bottom - side;
        width = side;
        height = side;
      }

      setDraftCrop(
        clampCropRegion({ minX: left, minY: top, width, height }, vb, lockSquare),
      );
    };

    const onPointerUp = () => {
      if (dragRef.current && snapToGaps && sheetCutLines) {
        setDraftCrop((prev) =>
          clampCropRegion(
            snapCropToCleanCutLines(prev, sheetCutLines),
            vb,
            lockSquare,
          ),
        );
      }
      dragRef.current = null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, vb, lockSquare, snapToGaps, sheetCutLines, onClose]);

  if (!open) return null;

  // Percentage coordinates for overlay box inside stage
  const pctLeft = ((draftCrop.minX - vb.minX) / vb.width) * 100;
  const pctTop = ((draftCrop.minY - vb.minY) / vb.height) * 100;
  const pctWidth = (draftCrop.width / vb.width) * 100;
  const pctHeight = (draftCrop.height / vb.height) * 100;

  const updateNumericField = (field: keyof ViewBox, raw: number) => {
    if (!Number.isFinite(raw)) return;
    const next = { ...draftCrop, [field]: raw };
    if (lockSquare && field === 'width') {
      next.height = raw;
    } else if (lockSquare && field === 'height') {
      next.width = raw;
    }
    setDraftCrop(clampCropRegion(next, vb, lockSquare));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Extract Tile from Pattern Sheet"
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-paper rounded-2xl border border-border-soft shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-border-soft flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-ink">
              Extract Tile from Pattern Sheet
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Drag to select a repeating motif region. Cropping uses exact SVG viewBox bounds without mutating your original file.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tile extractor"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-cream transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Interactive stage + Right numeric/preview panel */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Interactive Crop Stage */}
          <div className="flex-1 bg-linen p-5 flex items-center justify-center overflow-auto min-h-[280px]">
            <div
              ref={stageRef}
              onPointerDown={(e) => startDrag('new', e)}
              style={{
                aspectRatio: `${vb.width} / ${vb.height}`,
              }}
              className="relative w-full max-w-[520px] max-h-[60vh] pp-checkerboard border border-ink/20 shadow-md select-none touch-none cursor-crosshair overflow-hidden"
            >
              {sourceUrl && (
                <img
                  src={sourceUrl}
                  alt={source.filename}
                  draggable={false}
                  className="block w-full h-full pointer-events-none select-none"
                />
              )}

              {/* Dimmed backdrop via box-shadow on selection frame */}
              <div
                onPointerDown={(e) => startDrag('move', e)}
                style={{
                  left: `${pctLeft}%`,
                  top: `${pctTop}%`,
                  width: `${pctWidth}%`,
                  height: `${pctHeight}%`,
                  boxShadow: '0 0 0 9999px rgba(38, 32, 39, 0.42)',
                }}
                className="absolute border-2 border-lavender bg-transparent cursor-move"
              >
                {/* Rule-of-thirds subtle crosshair guides inside selection */}
                <div className="absolute inset-0 pointer-events-none border border-white/60" />

                {/* 8 Resize Handles */}
                {(
                  [
                    { h: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
                    { h: 'n', cls: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                    { h: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
                    { h: 'e', cls: 'top-1/2 -translate-y-1/2 -right-1.5 cursor-ew-resize' },
                    { h: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
                    { h: 's', cls: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                    { h: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
                    { h: 'w', cls: 'top-1/2 -translate-y-1/2 -left-1.5 cursor-ew-resize' },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.h}
                    onPointerDown={(e) => startDrag(item.h, e)}
                    className={`absolute w-3 h-3 rounded-xs bg-white border-2 border-lavender shadow-xs ${item.cls}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Right Controls & Live Extracted Tile Preview */}
          <div className="w-full md:w-72 shrink-0 border-t md:border-t-0 md:border-l border-border-soft bg-paper p-4 flex flex-col justify-between gap-4 overflow-y-auto pp-scroll">
            <div className="space-y-4">
              {/* Live Mini Preview */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-ink">Extracted tile preview</span>
                  <span className="font-mono tabular-nums text-[11px] text-ink-muted">
                    {extractedPreview.width} × {extractedPreview.height}
                  </span>
                </div>
                <div className="h-32 rounded-xl border border-border-soft pp-checkerboard flex items-center justify-center p-2.5 overflow-hidden">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt="Extracted tile preview"
                      className="max-w-full max-h-full object-contain shadow-xs"
                    />
                  )}
                </div>
              </div>

              {/* Lock Square Toggle */}
              <button
                type="button"
                onClick={() => {
                  const nextLock = !lockSquare;
                  setLockSquare(nextLock);
                  if (nextLock) {
                    setDraftCrop(clampCropRegion(draftCrop, vb, true));
                  }
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
                  lockSquare
                    ? 'bg-lavender-soft border-lavender text-lavender-deep'
                    : 'bg-cream/60 border-border-soft text-ink'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {lockSquare ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  Lock square (1:1)
                </span>
                <span>{lockSquare ? 'On' : 'Off'}</span>
              </button>

              {/* Numeric Inputs: x, y, w, h */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="crop-x"
                    className="block text-[11px] font-medium text-ink-muted mb-1"
                  >
                    X (minX)
                  </label>
                  <input
                    id="crop-x"
                    type="number"
                    step={1}
                    value={draftCrop.minX}
                    onChange={(e) => updateNumericField('minX', Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-lavender"
                  />
                </div>
                <div>
                  <label
                    htmlFor="crop-y"
                    className="block text-[11px] font-medium text-ink-muted mb-1"
                  >
                    Y (minY)
                  </label>
                  <input
                    id="crop-y"
                    type="number"
                    step={1}
                    value={draftCrop.minY}
                    onChange={(e) => updateNumericField('minY', Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-lavender"
                  />
                </div>
                <div>
                  <label
                    htmlFor="crop-w"
                    className="block text-[11px] font-medium text-ink-muted mb-1"
                  >
                    W (width)
                  </label>
                  <input
                    id="crop-w"
                    type="number"
                    min={1}
                    step={1}
                    value={draftCrop.width}
                    onChange={(e) => updateNumericField('width', Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-lavender"
                  />
                </div>
                <div>
                  <label
                    htmlFor="crop-h"
                    className="block text-[11px] font-medium text-ink-muted mb-1"
                  >
                    H (height)
                  </label>
                  <input
                    id="crop-h"
                    type="number"
                    min={1}
                    step={1}
                    value={draftCrop.height}
                    onChange={(e) => updateNumericField('height', Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream/40 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-lavender"
                  />
                </div>
              </div>

              {/* Snap to clean motif gaps + Nudge controls (Fix 4) */}
              <div className="space-y-2 pt-2 border-t border-border-soft">
                {sheetCutLines && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSnapToGaps((v) => !v)}
                      className={`flex-1 flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                        snapToGaps
                          ? 'bg-lavender-soft border-lavender text-lavender-deep'
                          : 'bg-cream/60 border-border-soft text-ink-muted'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        <Magnet className="w-3 h-3" />
                        Snap to gaps
                      </span>
                      <span>{snapToGaps ? 'On' : 'Off'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!sheetCutLines) return;
                        setDraftCrop((prev) =>
                          clampCropRegion(
                            snapCropToCleanCutLines(prev, sheetCutLines),
                            vb,
                            lockSquare,
                          ),
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-border-soft bg-cream hover:bg-lavender-soft text-[11px] font-medium text-ink transition-colors"
                    >
                      Snap now
                    </button>
                  </div>
                )}

                <div>
                  <span className="block text-[11px] font-medium text-ink-muted mb-1">
                    Nudge selection
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { label: 'Left', dx: -1, dy: 0, icon: ArrowLeft },
                        { label: 'Up', dx: 0, dy: -1, icon: ArrowUp },
                        { label: 'Down', dx: 0, dy: 1, icon: ArrowDown },
                        { label: 'Right', dx: 1, dy: 0, icon: ArrowRight },
                      ] as const
                    ).map((btn) => {
                      const Icon = btn.icon;
                      const step = Math.max(
                        1,
                        Math.round(Math.min(vb.width, vb.height) * 0.01),
                      );
                      return (
                        <button
                          key={btn.label}
                          type="button"
                          aria-label={`Nudge ${btn.label.toLowerCase()}`}
                          onClick={() =>
                            setDraftCrop((prev) =>
                              clampCropRegion(
                                {
                                  ...prev,
                                  minX: prev.minX + btn.dx * step,
                                  minY: prev.minY + btn.dy * step,
                                },
                                vb,
                                lockSquare,
                              ),
                            )
                          }
                          className="py-1.5 rounded-lg border border-border-soft bg-cream/60 hover:bg-lavender-soft text-ink flex items-center justify-center transition-colors"
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="space-y-2 pt-3 border-t border-border-soft">
              <button
                type="button"
                onClick={() => onApply(draftCrop)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose text-white hover:bg-rose-deep transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                Apply extracted tile
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetToFull();
                  onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-border-soft bg-cream hover:bg-lavender-soft text-ink transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset to full file
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
