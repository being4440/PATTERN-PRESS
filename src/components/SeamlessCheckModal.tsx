import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { buildLayout, buildLayoutSVG } from '../core/layoutEngine';
import {
  SeamlessValidationReport,
  buildSeamless3x3Config,
} from '../core/motifGuard';
import { PatternConfig, TileSource } from '../core/types';

interface SeamlessCheckModalProps {
  open: boolean;
  tileSource: TileSource | null;
  config: PatternConfig;
  report: SeamlessValidationReport;
  fixEnabled: boolean;
  needsFix: boolean;
  onApplyFix: () => void;
  onUndoFix: () => void;
  onClose: () => void;
}

export function SeamlessCheckModal({
  open,
  tileSource,
  config,
  report,
  fixEnabled,
  needsFix,
  onApplyFix,
  onUndoFix,
  onClose,
}: SeamlessCheckModalProps) {
  const [showOverlay, setShowOverlay] = useState(true);

  const mosaic = useMemo(() => {
    if (!open || !tileSource) return null;
    const cfg3x3 = buildSeamless3x3Config(config, tileSource);
    const layout = buildLayout(cfg3x3, tileSource);
    const svg = buildLayoutSVG(layout, tileSource, config.colourMap, {
      includeGuides: false,
      showRepeatBoundaries: false,
    });
    const sec = layout.sections[0];
    const centerPlacement =
      sec?.placements.find((p) => p.row === 1 && p.col === 1) ?? null;

    return {
      svg,
      pageWidthMm: layout.pageWidthMm,
      pageHeightMm: layout.pageHeightMm,
      centerPlacement,
    };
  }, [open, tileSource, config]);

  const [mosaicUrl, setMosaicUrl] = useState('');
  useEffect(() => {
    if (!open || !mosaic) {
      setMosaicUrl('');
      return;
    }
    const blob = new Blob([mosaic.svg], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    setMosaicUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [open, mosaic]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const failedChecks = report.checks.filter((c) => !c.passed);

  // Percentage rect of the centre tile in the 3×3 sheet
  const overlayRect =
    mosaic?.centerPlacement && mosaic.pageWidthMm > 0 && mosaic.pageHeightMm > 0
      ? {
          leftPct: (mosaic.centerPlacement.xMm / mosaic.pageWidthMm) * 100,
          topPct: (mosaic.centerPlacement.yMm / mosaic.pageHeightMm) * 100,
          widthPct: (mosaic.centerPlacement.widthMm / mosaic.pageWidthMm) * 100,
          heightPct: (mosaic.centerPlacement.heightMm / mosaic.pageHeightMm) * 100,
        }
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Seamless 3×3 Validation Preview"
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-paper rounded-2xl border border-border-soft shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-border-soft flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-ink">
              Seamless 3×3 Repeat Check
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Generated directly from the pattern layout engine to verify edges, spacing, and corner joins.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowOverlay((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                showOverlay
                  ? 'bg-lavender-soft border-lavender text-lavender-deep'
                  : 'bg-cream border-border-soft text-ink-muted hover:text-ink'
              }`}
            >
              {showOverlay ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
              {showOverlay ? 'Hide tile guides' : 'Show tile guides'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close seamless check"
              className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-cream transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* 3×3 Preview Stage */}
          <div className="flex-1 bg-linen p-5 flex items-center justify-center overflow-auto min-h-[260px]">
            {mosaic && mosaicUrl ? (
              <div
                style={{
                  aspectRatio: `${mosaic.pageWidthMm} / ${mosaic.pageHeightMm}`,
                }}
                className="relative w-full max-w-[440px] max-h-[58vh] pp-checkerboard border border-ink/20 shadow-md overflow-hidden"
              >
                <img
                  src={mosaicUrl}
                  alt="3×3 seamless pattern validation preview"
                  className="block w-full h-full object-contain select-none"
                />

                {showOverlay && overlayRect && (
                  <>
                    {/* Centre tile outline + 4 edges */}
                    <div
                      style={{
                        left: `${overlayRect.leftPct}%`,
                        top: `${overlayRect.topPct}%`,
                        width: `${overlayRect.widthPct}%`,
                        height: `${overlayRect.heightPct}%`,
                      }}
                      className="absolute border-2 border-lavender pointer-events-none shadow-[inset_0_0_0_1px_rgba(255,255,255,0.65)]"
                    >
                      {/* 4 Corner join markers */}
                      <span className="absolute -top-1.5 -left-1.5 w-3 h-3 rounded-full bg-rose border-2 border-white shadow-xs" />
                      <span className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-rose border-2 border-white shadow-xs" />
                      <span className="absolute -bottom-1.5 -left-1.5 w-3 h-3 rounded-full bg-rose border-2 border-white shadow-xs" />
                      <span className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-full bg-rose border-2 border-white shadow-xs" />
                      <span className="absolute top-1 left-1.5 px-1.5 py-0.5 rounded bg-paper/90 text-[10px] font-mono font-semibold text-lavender-deep border border-lavender/40">
                        Centre tile
                      </span>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <p className="text-xs text-ink-muted">
                Upload artwork to inspect the 3×3 seamless repeat.
              </p>
            )}
          </div>

          {/* Right Inspection Panel */}
          <div className="w-full md:w-80 shrink-0 border-t md:border-t-0 md:border-l border-border-soft bg-paper p-4 flex flex-col justify-between gap-4 overflow-y-auto pp-scroll">
            <div className="space-y-3">
              {/* Overall Banner */}
              {report.allPassed ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex items-start gap-2.5 text-xs text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Seamless repeat looks clean</div>
                    <p className="text-[11px] text-emerald-800 mt-0.5">
                      Every motif is intact and joins cleanly across all 4 edges and corners.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 flex items-start gap-2.5 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">
                      {failedChecks.length}{' '}
                      {failedChecks.length === 1 ? 'issue' : 'issues'} detected
                    </div>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      Motifs sit too close to edges or have uneven spacing across tile seams. Click Fix motifs to repair automatically.
                    </p>
                  </div>
                </div>
              )}

              {/* 6 Check Rows */}
              <div className="space-y-1.5">
                {report.checks.map((check) => (
                  <div
                    key={check.id}
                    className={`rounded-xl border p-2.5 flex items-start gap-2 text-xs ${
                      check.passed
                        ? 'bg-cream/50 border-border-soft'
                        : 'bg-rose-soft/50 border-rose-200'
                    }`}
                  >
                    {check.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-deep shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-ink">{check.label}</div>
                      <div className="text-[11px] text-ink-muted mt-0.5">
                        {check.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer actions */}
            <div className="space-y-2 pt-3 border-t border-border-soft">
              {!fixEnabled && (needsFix || !report.allPassed) && (
                <button
                  type="button"
                  onClick={onApplyFix}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose text-white hover:bg-rose-deep transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Fix motifs
                </button>
              )}
              {fixEnabled && (
                <button
                  type="button"
                  onClick={onUndoFix}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-border-soft bg-cream hover:bg-lavender-soft text-ink transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Undo motif fix
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-medium border border-border-soft bg-paper hover:bg-cream text-ink transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
