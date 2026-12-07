import { CheckCircle2, Play, X, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  ACCEPTANCE_TESTS,
  SELF_TESTS,
  runAcceptanceTests,
  runAllSelfTests,
} from '../core/selfTest';
import { SelfTestResult } from '../core/types';

interface SelfTestDrawerProps {
  open: boolean;
  onClose: () => void;
}

type DrawerTab = 'phase' | 'acceptance';

export function SelfTestDrawer({ open, onClose }: SelfTestDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>('phase');
  const [phaseResults, setPhaseResults] = useState<SelfTestResult[] | null>(null);
  const [acceptanceResults, setAcceptanceResults] = useState<SelfTestResult[] | null>(
    null,
  );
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

  const activeCases = activeTab === 'phase' ? SELF_TESTS : ACCEPTANCE_TESTS;
  const activeResults = activeTab === 'phase' ? phaseResults : acceptanceResults;

  const handleRun = async () => {
    setRunning(true);
    try {
      if (activeTab === 'phase') {
        setPhaseResults(await runAllSelfTests());
      } else {
        setAcceptanceResults(await runAcceptanceTests());
      }
    } finally {
      setRunning(false);
    }
  };

  const passedCount = activeResults
    ? activeResults.filter((r) => r.passed).length
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/25 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Engine Self-Tests"
    >
      <div className="w-full max-w-lg bg-paper h-full shadow-2xl border-l border-border-soft flex flex-col">
        <div className="px-5 py-4 border-b border-border-soft flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-ink">
              Engine Self-Tests
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {SELF_TESTS.length} phase checks · {ACCEPTANCE_TESTS.length} acceptance tests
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

        {/* Tabs: Phase Tests vs Acceptance */}
        <div className="px-5 pt-3 pb-2 border-b border-border-soft bg-paper">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-cream border border-border-soft">
            <button
              type="button"
              onClick={() => setActiveTab('phase')}
              className={`py-1.5 px-3 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'phase'
                  ? 'bg-paper text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Phase Tests ({SELF_TESTS.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('acceptance')}
              className={`py-1.5 px-3 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'acceptance'
                  ? 'bg-paper text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Acceptance ({ACCEPTANCE_TESTS.length})
            </button>
          </div>
        </div>

        <div className="px-5 py-3 bg-cream/60 border-b border-border-soft flex items-center justify-between gap-3">
          <div className="text-xs font-mono tabular-nums">
            {activeResults ? (
              <span
                className={
                  passedCount === activeResults.length
                    ? 'text-emerald-700 font-semibold'
                    : 'text-rose-deep font-semibold'
                }
              >
                {passedCount} / {activeResults.length} passed
              </span>
            ) : (
              <span className="text-ink-muted">
                Click Run to verify {activeTab === 'phase' ? 'all phase checks' : 'Spec 1–7 & Copies suite'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-lavender text-white hover:bg-lavender-deep disabled:opacity-60 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-lavender"
          >
            <Play className="w-3.5 h-3.5" />
            {running
              ? 'Running…'
              : activeTab === 'phase'
                ? 'Run All Tests'
                : 'Run Acceptance'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 pp-scroll">
          {!activeResults && (
            <div className="space-y-2">
              {activeCases.map((t) => (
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
                  <span className="text-xs text-ink-muted shrink-0">Pending</span>
                </div>
              ))}
            </div>
          )}

          {activeResults &&
            activeResults.map((r) => (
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
                    <span className="font-semibold text-ink">Actual:</span> {r.actual}
                  </div>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
