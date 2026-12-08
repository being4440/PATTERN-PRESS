import { CheckCircle2, Play, X, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  GENERATOR_REGISTRY,
  MOTIF_DEFS_BY_CATEGORY,
  MOTIF_PACK_CATEGORIES,
} from '../generators';
import {
  BOW_VIEWBOX,
  buildBowSymbolInner,
} from '../generators/bows';
import {
  BUTTERFLY_VIEWBOX,
  buildButterflySymbolInner,
} from '../generators/butterflies';
import {
  CUSTOM_PAPER_SELF_TESTS,
  runCustomPaperSelfTests,
} from '../selfTest';
import { CustomPaperSelfTestResult } from '../types';

interface CustomPaperSelfTestDrawerProps {
  open: boolean;
  onClose: () => void;
}

type DrawerTab = 'tests' | 'gallery';

const GALLERY_BACKGROUNDS: Array<{ label: string; bg: string; colour: string; stroke: string }> = [
  { label: 'Light (#FAF7F2)', bg: '#FAF7F2', colour: '#C87992', stroke: '#8771BC' },
  { label: 'Medium (#8771BC)', bg: '#8771BC', colour: '#F4C2D0', stroke: '#FFFFFF' },
  { label: 'Dark (#1F2430)', bg: '#1F2430', colour: '#DDD2F2', stroke: '#F4C2D0' },
];

export function CustomPaperSelfTestDrawer({
  open,
  onClose,
}: CustomPaperSelfTestDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>('tests');
  const [results, setResults] = useState<CustomPaperSelfTestResult[] | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const hasTests = CUSTOM_PAPER_SELF_TESTS.length > 0;

  const handleRun = async () => {
    if (!hasTests) return;
    setRunning(true);
    try {
      setResults(await runCustomPaperSelfTests());
    } finally {
      setRunning(false);
    }
  };

  const passedCount = results ? results.filter((r) => r.passed).length : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/25 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Colour Paper Self-Tests"
    >
      <div className="w-full max-w-lg bg-paper h-full shadow-2xl border-l border-border-soft flex flex-col">
        <div className="px-5 py-4 border-b border-border-soft flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-ink">
              Custom Colour Paper Self-Tests
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {hasTests
                ? `${CUSTOM_PAPER_SELF_TESTS.length} tests registered · Motif Debug Gallery`
                : 'No tests yet'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close self-test drawer"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-cream transition-colors focus-visible:outline-2 focus-visible:outline-lavender"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Tabs: Self-Tests | Motif Gallery */}
        <div className="px-5 pt-3 pb-2 border-b border-border-soft bg-paper">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-cream border border-border-soft">
            <button
              type="button"
              onClick={() => setActiveTab('tests')}
              className={`py-1.5 px-3 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'tests'
                  ? 'bg-paper text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Self-Tests ({CUSTOM_PAPER_SELF_TESTS.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gallery')}
              className={`py-1.5 px-3 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'gallery'
                  ? 'bg-paper text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Motif Gallery (30+)
            </button>
          </div>
        </div>

        {activeTab === 'tests' ? (
          <>
            <div className="px-5 py-3 bg-cream/60 border-b border-border-soft flex items-center justify-between gap-3">
              <div className="text-xs font-mono tabular-nums">
                {!hasTests ? (
                  <span className="text-ink-muted">No tests yet</span>
                ) : results ? (
                  <span
                    className={
                      passedCount === results.length
                        ? 'text-emerald-700 font-semibold'
                        : 'text-rose-deep font-semibold'
                    }
                  >
                    {passedCount} / {results.length} passed
                  </span>
                ) : (
                  <span className="text-ink-muted">
                    Click Run to verify all Custom Colour Paper checks
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleRun}
                disabled={!hasTests || running}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-lavender text-white hover:bg-lavender-deep disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                {running ? 'Running…' : 'Run Tests'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3 pp-scroll">
              {!hasTests ? (
                <div className="rounded-xl border border-dashed border-border-soft bg-cream/40 p-6 text-center">
                  <p className="text-sm font-medium text-ink">No tests yet</p>
                </div>
              ) : !results ? (
                <div className="space-y-2">
                  {CUSTOM_PAPER_SELF_TESTS.map((t) => (
                    <div
                      key={t.id}
                      className="p-3 rounded-xl border border-border-soft bg-cream/40 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-lavender-deep">
                          {t.phase}
                        </div>
                        <div className="text-sm text-ink mt-0.5">{t.name}</div>
                      </div>
                      <span className="text-xs text-ink-muted shrink-0">
                        Pending
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                results.map((r) => (
                  <div
                    key={r.id}
                    className={`p-3.5 rounded-xl border ${
                      r.passed
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-rose-300 bg-rose-soft'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-ink-muted">
                          {r.phase}
                        </div>
                        <div className="text-sm font-medium text-ink mt-0.5">
                          {r.name}
                        </div>
                      </div>
                      <div
                        className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                          r.passed ? 'text-emerald-700' : 'text-rose-deep'
                        }`}
                      >
                        {r.passed ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            PASS
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" />
                            FAIL
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 pt-2 border-t border-black/5 space-y-1 text-xs font-mono tabular-nums">
                      <div className="text-ink-muted">
                        <span className="font-semibold text-ink">Expected:</span>{' '}
                        {r.expected}
                      </div>
                      <div className="text-ink-muted break-words">
                        <span className="font-semibold text-ink">Actual:</span>{' '}
                        {r.actual}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 space-y-5 pp-scroll">
            <p className="text-xs text-ink-muted leading-relaxed">
              Visual symmetry &amp; bounding-box verification across all <strong>30 new motifs</strong> plus <strong>Bows</strong> and <strong>Butterflies</strong>. Dashed outlines mark each motif&apos;s declared bounding box.
            </p>

            {/* 5 New Motif Pack Categories (30 motifs total) */}
            {MOTIF_PACK_CATEGORIES.map((cat) => {
              const gen = GENERATOR_REGISTRY[cat];
              const defs = MOTIF_DEFS_BY_CATEGORY[cat];
              return (
                <div key={cat} className="space-y-2">
                  <div className="text-xs font-semibold text-ink">
                    {gen.label} ({defs.length} motifs)
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {defs.map((def) => {
                      const vb = def.viewBox;
                      const pad = 8;
                      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.minX - pad} ${vb.minY - pad} ${vb.width + pad * 2} ${vb.height + pad * 2}" style="width:100%;height:100%;display:block;">
                        <rect x="${vb.minX - pad}" y="${vb.minY - pad}" width="${vb.width + pad * 2}" height="${vb.height + pad * 2}" fill="#FAF7F2" />
                        ${def.buildInner('#8771BC', '#FAF7F2')}
                        <rect x="${vb.minX}" y="${vb.minY}" width="${vb.width}" height="${vb.height}" fill="none" stroke="#C87992" stroke-width="1.2" stroke-dasharray="3 2" />
                      </svg>`;
                      return (
                        <div key={`${cat}-${def.id}`} className="space-y-1">
                          <div
                            className="aspect-square rounded-xl border border-border-soft overflow-hidden"
                            dangerouslySetInnerHTML={{ __html: svg }}
                          />
                          <div className="text-[10px] font-medium text-ink text-center truncate">
                            {def.label}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Bow Gallery */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-ink">
                Bow Motif (viewBox {BOW_VIEWBOX.minX} {BOW_VIEWBOX.minY} {BOW_VIEWBOX.width} {BOW_VIEWBOX.height})
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {GALLERY_BACKGROUNDS.map((swatch) => {
                  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOW_VIEWBOX.minX - 8} ${BOW_VIEWBOX.minY - 8} ${BOW_VIEWBOX.width + 16} ${BOW_VIEWBOX.height + 16}" style="width:100%;height:100%;display:block;">
                    <rect x="${BOW_VIEWBOX.minX - 8}" y="${BOW_VIEWBOX.minY - 8}" width="${BOW_VIEWBOX.width + 16}" height="${BOW_VIEWBOX.height + 16}" fill="${swatch.bg}" />
                    ${buildBowSymbolInner(swatch.colour)}
                    <rect x="${BOW_VIEWBOX.minX}" y="${BOW_VIEWBOX.minY}" width="${BOW_VIEWBOX.width}" height="${BOW_VIEWBOX.height}" fill="none" stroke="${swatch.stroke}" stroke-width="1.2" stroke-dasharray="3 2" />
                  </svg>`;
                  return (
                    <div key={`bow-${swatch.label}`} className="space-y-1">
                      <div
                        className="aspect-square rounded-xl border border-border-soft overflow-hidden"
                        dangerouslySetInnerHTML={{ __html: svg }}
                      />
                      <div className="text-[10px] font-mono text-ink-muted text-center">
                        {swatch.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Butterfly Gallery */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-ink">
                Butterfly Motif (viewBox {BUTTERFLY_VIEWBOX.minX} {BUTTERFLY_VIEWBOX.minY} {BUTTERFLY_VIEWBOX.width} {BUTTERFLY_VIEWBOX.height})
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {GALLERY_BACKGROUNDS.map((swatch) => {
                  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BUTTERFLY_VIEWBOX.minX - 8} ${BUTTERFLY_VIEWBOX.minY - 8} ${BUTTERFLY_VIEWBOX.width + 16} ${BUTTERFLY_VIEWBOX.height + 16}" style="width:100%;height:100%;display:block;">
                    <rect x="${BUTTERFLY_VIEWBOX.minX - 8}" y="${BUTTERFLY_VIEWBOX.minY - 8}" width="${BUTTERFLY_VIEWBOX.width + 16}" height="${BUTTERFLY_VIEWBOX.height + 16}" fill="${swatch.bg}" />
                    ${buildButterflySymbolInner(swatch.colour)}
                    <rect x="${BUTTERFLY_VIEWBOX.minX}" y="${BUTTERFLY_VIEWBOX.minY}" width="${BUTTERFLY_VIEWBOX.width}" height="${BUTTERFLY_VIEWBOX.height}" fill="none" stroke="${swatch.stroke}" stroke-width="1.2" stroke-dasharray="3 2" />
                  </svg>`;
                  return (
                    <div key={`bfly-${swatch.label}`} className="space-y-1">
                      <div
                        className="aspect-square rounded-xl border border-border-soft overflow-hidden"
                        dangerouslySetInnerHTML={{ __html: svg }}
                      />
                      <div className="text-[10px] font-mono text-ink-muted text-center">
                        {swatch.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
