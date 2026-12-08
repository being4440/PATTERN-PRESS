import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { formatDimensions } from '../../../lib/paperSizes';
import { getMotifPlacementForConfig } from '../generators';
import { buildPaperSVG, resolveCustomPaperPage } from '../paperSvg';
import { PaperConfig } from '../types';

interface CheckRepeatModalProps {
  open: boolean;
  config: PaperConfig;
  pendingExportFormat?: 'svg' | 'pdf' | 'png' | null;
  onExportAnyway?: (format: 'svg' | 'pdf' | 'png') => void;
  onClose: () => void;
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

export function CheckRepeatModal({
  open,
  config,
  pendingExportFormat = null,
  onExportAnyway,
  onClose,
}: CheckRepeatModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const page = useMemo(() => resolveCustomPaperPage(config), [config]);
  const displayUnit = config.paper?.displayUnit ?? 'mm';

  const sheetSvg = useMemo(
    () => buildPaperSVG(config, page),
    [config, page],
  );

  const placementInfo = useMemo(
    () => getMotifPlacementForConfig(config, page),
    [config, page],
  );

  if (!open) return null;

  const w = page.widthMm;
  const h = page.heightMm;

  // Build 3x3 tiled mosaic SVG (3w x 3h mm viewBox) from the same sheet output
  const innerMatch = sheetSvg.match(/<svg[^>]*>([\s\S]*)<\/svg>/);
  const rawInner = innerMatch ? innerMatch[1] : '';
  const defsMatch = rawInner.match(/<defs>([\s\S]*?)<\/defs>/);
  const sharedDefs = defsMatch ? `<defs>${defsMatch[1]}</defs>` : '';
  const innerBody = rawInner.replace(/<defs>[\s\S]*?<\/defs>/, '');

  const mosaicCells: string[] = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const tx = c * w;
      const ty = r * h;
      mosaicCells.push(`<g transform="translate(${tx} ${ty})">${innerBody}</g>`);
    }
  }
  const strokeW = Math.max(0.5, Math.min(w, h) * 0.009);
  const dash = `${strokeW * 4} ${strokeW * 3}`;
  const mosaicSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w * 3} ${h * 3}" style="width:100%;height:100%;display:block;">
    ${sharedDefs}
    ${mosaicCells.join('\n')}
    <g stroke="#8771BC" stroke-width="${strokeW}" stroke-dasharray="${dash}" fill="none" opacity="0.65">
      <line x1="${w}" y1="0" x2="${w}" y2="${h * 3}" />
      <line x1="${w * 2}" y1="0" x2="${w * 2}" y2="${h * 3}" />
      <line x1="0" y1="${h}" x2="${w * 3}" y2="${h}" />
      <line x1="0" y1="${h * 2}" x2="${w * 3}" y2="${h * 2}" />
    </g>
  </svg>`;

  const report = placementInfo?.validation ?? null;
  const placement = placementInfo?.placement ?? null;
  const sheetDims = formatDimensions(w, h, displayUnit);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Check Repeat 3x3 Validation"
    >
      <div className="w-full max-w-3xl max-h-[90vh] bg-paper rounded-2xl border border-border-soft shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border-soft flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="font-display text-base font-bold text-ink">
              Check Repeat — 3 × 3 Sheet Mosaic
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Inspect margins, spacing uniformity, and motif completeness across tiled {page.label} sheets
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close check repeat dialog"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-cream transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-5 pp-scroll">
          {/* 3x3 Zoomed Mini Mosaic */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-ink">
              3 × 3 Page Preview Mosaic
            </div>
            <div
              style={{ aspectRatio: `${w} / ${h}` }}
              className="w-full max-h-[340px] mx-auto rounded-xl border border-border-soft bg-cream/60 overflow-hidden shadow-inner"
              dangerouslySetInnerHTML={{ __html: mosaicSvg }}
            />
            <p className="text-[11px] text-ink-muted">
              Dashed lavender lines show {page.label} sheet boundaries ({sheetDims} each).
            </p>
          </div>

          {/* Summary & Automated Checks */}
          <div className="space-y-4">
            {placement ? (
              <div className="rounded-xl border border-border-soft bg-cream/50 p-3.5 space-y-2 text-xs">
                <div className="font-semibold text-ink">Layout Summary</div>
                <div className="grid grid-cols-2 gap-2 font-mono tabular-nums text-[11px]">
                  <div>
                    <span className="text-ink-muted">Grid:</span>{' '}
                    <span className="text-ink font-semibold">
                      {placement.cols} × {placement.rows}
                    </span>{' '}
                    ({placement.placements.length} motifs)
                  </div>
                  <div>
                    <span className="text-ink-muted">Motif:</span>{' '}
                    <span className="text-ink">
                      {fmt(placement.motifWidthMm)} × {fmt(placement.motifHeightMm)} mm
                    </span>
                  </div>
                  <div>
                    <span className="text-ink-muted">L / R margin:</span>{' '}
                    <span className="text-ink">
                      {fmt(placement.margins.leftMm)} / {fmt(placement.margins.rightMm)} mm
                    </span>
                  </div>
                  <div>
                    <span className="text-ink-muted">T / B margin:</span>{' '}
                    <span className="text-ink">
                      {fmt(placement.margins.topMm)} / {fmt(placement.margins.bottomMm)} mm
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-ink-muted">Actual gaps:</span>{' '}
                    <span className="text-ink">
                      H {fmt(placement.actualGapXMm)} mm · V {fmt(placement.actualGapYMm)} mm
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-border-soft bg-cream/50 p-3.5 text-xs text-ink-muted">
                Full-bleed continuous pattern (Lines / Checks) fills the entire {sheetDims} sheet edge-to-edge.
              </div>
            )}

            {report && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-ink">
                  Automated Placement Checks
                </div>
                <div className="space-y-1.5">
                  {report.checks.map((c) => (
                    <div
                      key={c.id}
                      className={`p-2.5 rounded-xl border text-xs ${
                        c.passed
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-rose-300 bg-rose-soft'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-ink">{c.label}</span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold shrink-0 ${
                            c.passed ? 'text-emerald-700' : 'text-rose-deep'
                          }`}
                        >
                          {c.passed ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Pass
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5" />
                              Fail
                            </>
                          )}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-ink-muted mt-0.5">
                        {c.detail}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {pendingExportFormat && report && !report.allPassed && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2">
                <div className="flex items-start gap-2 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    One or more placement checks reported warnings. You can adjust margins/spacing or export {pendingExportFormat.toUpperCase()} anyway.
                  </span>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium border border-border-soft bg-paper text-ink hover:bg-cream"
                  >
                    Adjust settings
                  </button>
                  {onExportAnyway && (
                    <button
                      type="button"
                      onClick={() => onExportAnyway(pendingExportFormat)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-rose text-white hover:bg-rose-deep"
                    >
                      Export anyway
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
