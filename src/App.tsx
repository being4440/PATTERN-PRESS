import { AlertCircle, AlertTriangle, Grid2x2, Palette, Sparkles, X } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MobileExportBar } from './components/MobileExportBar';
import { SeamlessCheckModal } from './components/SeamlessCheckModal';
import { SelfTestDrawer } from './components/SelfTestDrawer';
import { Sidebar } from './components/Sidebar';
import { TileExtractorModal } from './components/TileExtractorModal';
import { TopBar } from './components/TopBar';
import { CustomColourPaperWorkspace } from './modules/customPaper/CustomColourPaperWorkspace';
import {
  PngDpi,
  exportLayoutToPDF,
  exportLayoutToPNG,
  exportLayoutToSVG,
  triggerBlobDownload,
} from './core/exporter';
import { buildLayout } from './core/layoutEngine';
import {
  MotifAnalysisResult,
  MotifFixResult,
  analyzeTileMotifs,
  analyzeTileMotifsSync,
  fixTileMotifs,
  fixTileMotifsSync,
  validateSeamless3x3,
} from './core/motifGuard';
import { PreviewCanvas } from './core/preview';
import { resolveActiveTileSource } from './core/tileExtractor';
import { ExportFormat } from './core/types';
import { createDefaultConfig, usePatternStore } from './store/usePatternStore';

function PatternPressWorkspace() {
  const [selfTestOpen, setSelfTestOpen] = useState(false);
  const [extractorOpen, setExtractorOpen] = useState(false);
  const [seamlessOpen, setSeamlessOpen] = useState(false);
  const [pendingExportFormat, setPendingExportFormat] =
    useState<ExportFormat | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pngDpi, setPngDpi] = useState<PngDpi>(300);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{
    error: string | null;
    warnings: string[];
  } | null>(null);

  const source = usePatternStore((s) => s.source);
  const config = usePatternStore((s) => s.config);
  const history = usePatternStore((s) => s.history);
  const showRepeatBoundaries = usePatternStore((s) => s.showRepeatBoundaries);
  const showCuttingGuides = usePatternStore((s) => s.showCuttingGuides);
  const sizeNotice = usePatternStore((s) => s.sizeNotice);
  const cropMarks = usePatternStore((s) => s.cropMarks);
  const printLayoutMode = usePatternStore((s) => s.printLayoutMode);

  const setSource = usePatternStore((s) => s.setSource);
  const updatePaper = usePatternStore((s) => s.updatePaper);
  const updateTile = usePatternStore((s) => s.updateTile);
  const updateCopies = usePatternStore((s) => s.updateCopies);
  const updateSectionContent = usePatternStore((s) => s.updateSectionContent);
  const updatePatternSource = usePatternStore((s) => s.updatePatternSource);
  const resetPatternSource = usePatternStore((s) => s.resetPatternSource);
  const updateMotifFix = usePatternStore((s) => s.updateMotifFix);
  const applyMotifFix = usePatternStore((s) => s.applyMotifFix);
  const undoMotifFix = usePatternStore((s) => s.undoMotifFix);
  const setColourMap = usePatternStore((s) => s.setColourMap);
  const updateColourEntry = usePatternStore((s) => s.updateColourEntry);
  const resetColourMap = usePatternStore((s) => s.resetColourMap);
  const setIncludeGuidesInExport = usePatternStore((s) => s.setIncludeGuidesInExport);
  const setShowRepeatBoundaries = usePatternStore((s) => s.setShowRepeatBoundaries);
  const setShowCuttingGuides = usePatternStore((s) => s.setShowCuttingGuides);
  const setCropMarks = usePatternStore((s) => s.setCropMarks);
  const setPrintLayoutMode = usePatternStore((s) => s.setPrintLayoutMode);
  const dismissSizeNotice = usePatternStore((s) => s.dismissSizeNotice);
  const undo = usePatternStore((s) => s.undo);
  const resetAll = usePatternStore((s) => s.resetAll);

  const baseTileSource = useMemo(
    () => resolveActiveTileSource(source, config.patternSource),
    [source, config.patternSource],
  );

  // Sync motif analysis & fix for SVG; async canvas analysis & fix for raster
  const syncFixResult = useMemo(() => {
    if (!baseTileSource || baseTileSource.kind !== 'svg') return null;
    return fixTileMotifsSync(baseTileSource, config.motifFix.clearancePct);
  }, [baseTileSource, config.motifFix.clearancePct]);

  const [rasterFixResult, setRasterFixResult] = useState<MotifFixResult | null>(
    null,
  );
  useEffect(() => {
    let cancelled = false;
    if (!baseTileSource || baseTileSource.kind !== 'raster') {
      setRasterFixResult(null);
      return;
    }
    void fixTileMotifs(baseTileSource, config.motifFix.clearancePct).then(
      (res) => {
        if (!cancelled) {
          setRasterFixResult(res);
          if (config.motifFix.autoFixOnUpload && res.beforeAnalysis.needsFix) {
            applyMotifFix();
          }
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [
    baseTileSource,
    config.motifFix.clearancePct,
    config.motifFix.autoFixOnUpload,
    applyMotifFix,
  ]);

  const motifFixResult =
    baseTileSource?.kind === 'raster' ? rasterFixResult : syncFixResult;

  const activeTileSource = useMemo(() => {
    if (!baseTileSource) return null;
    if (config.motifFix.enabled && motifFixResult) {
      return motifFixResult.fixedSource;
    }
    return baseTileSource;
  }, [baseTileSource, config.motifFix.enabled, motifFixResult]);

  const [rasterActiveAnalysis, setRasterActiveAnalysis] =
    useState<MotifAnalysisResult | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!activeTileSource || activeTileSource.kind !== 'raster') {
      setRasterActiveAnalysis(null);
      return;
    }
    void analyzeTileMotifs(
      activeTileSource,
      config.motifFix.clearancePct,
    ).then((res) => {
      if (!cancelled) setRasterActiveAnalysis(res);
    });
    return () => {
      cancelled = true;
    };
  }, [activeTileSource, config.motifFix.clearancePct]);

  const motifBeforeAnalysis = motifFixResult?.beforeAnalysis ?? null;
  const motifAnalysis: MotifAnalysisResult | null = useMemo(() => {
    if (!activeTileSource) return null;
    if (activeTileSource.kind === 'raster') {
      return config.motifFix.enabled && motifFixResult
        ? motifFixResult.afterAnalysis
        : rasterActiveAnalysis;
    }
    return config.motifFix.enabled && motifFixResult
      ? motifFixResult.afterAnalysis
      : analyzeTileMotifsSync(activeTileSource, config.motifFix.clearancePct);
  }, [
    activeTileSource,
    config.motifFix.enabled,
    config.motifFix.clearancePct,
    motifFixResult,
    rasterActiveAnalysis,
  ]);

  const seamlessReport = useMemo(() => {
    if (!activeTileSource) return null;
    return validateSeamless3x3(
      activeTileSource,
      config,
      config.motifFix.clearancePct,
      motifAnalysis,
    );
  }, [activeTileSource, config, motifAnalysis]);

  // Exact synchronous layoutModel for exports & sidebar metrics
  const layoutModel = useMemo(
    () => buildLayout(config, activeTileSource),
    [config, activeTileSource],
  );

  // Deferred layout/config for smooth slider scrubbing on large pattern sheets
  const deferredConfig = useDeferredValue(config);
  const deferredLayoutModel = useMemo(
    () => buildLayout(deferredConfig, activeTileSource),
    [deferredConfig, activeTileSource],
  );

  const canUndo = history.length > 0;
  const canReset = useMemo(() => {
    const def = createDefaultConfig(source);
    return (
      history.length > 0 ||
      JSON.stringify(config) !== JSON.stringify(def) ||
      showRepeatBoundaries ||
      !showCuttingGuides
    );
  }, [config, source, history.length, showRepeatBoundaries, showCuttingGuides]);

  const runExportDirect = async (format: ExportFormat) => {
    setExportingFormat(format);
    setExportFeedback(null);
    const exportOptions = { cropMarks, printLayoutMode };
    try {
      if (format === 'svg') {
        const res = exportLayoutToSVG(
          layoutModel,
          activeTileSource,
          config,
          exportOptions,
        );
        triggerBlobDownload(res.blob, res.filename);
        if (res.warnings.length > 0) {
          setExportFeedback({ error: null, warnings: res.warnings });
        }
      } else if (format === 'pdf') {
        const res = await exportLayoutToPDF(
          layoutModel,
          activeTileSource,
          config,
          exportOptions,
        );
        triggerBlobDownload(res.blob, res.filename);
        if (res.warnings.length > 0) {
          setExportFeedback({ error: null, warnings: res.warnings });
        }
      } else {
        const res = await exportLayoutToPNG(
          layoutModel,
          activeTileSource,
          config,
          pngDpi,
          exportOptions,
        );
        triggerBlobDownload(res.blob, res.filename);
        if (res.warnings.length > 0) {
          setExportFeedback({ error: null, warnings: res.warnings });
        }
      }
    } catch (err) {
      setExportFeedback({
        error:
          err instanceof Error
            ? err.message
            : `${format.toUpperCase()} export failed.`,
        warnings: [],
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const requestExport = (format: ExportFormat) => {
    if (
      activeTileSource &&
      activeTileSource.kind === 'svg' &&
      config.sectionContent.mode === 'repeat' &&
      seamlessReport &&
      !seamlessReport.allPassed
    ) {
      setPendingExportFormat(format);
      return;
    }
    void runExportDirect(format);
  };

  return (
    <div className="flex-1 min-h-0 w-full overflow-hidden flex flex-col bg-cream text-ink">
      <TopBar
        canUndo={canUndo}
        canReset={canReset}
        sidebarCollapsed={sidebarCollapsed}
        exportingFormat={exportingFormat}
        pngDpi={pngDpi}
        onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
        onChangePngDpi={setPngDpi}
        onUndo={undo}
        onReset={resetAll}
        onExportSVG={() => requestExport('svg')}
        onExportPDF={() => requestExport('pdf')}
        onExportPNG={() => requestExport('png')}
        onOpenSelfTest={() => setSelfTestOpen(true)}
      />

      {exportFeedback && (exportFeedback.error || exportFeedback.warnings.length > 0) && (
        <div
          role={exportFeedback.error ? 'alert' : 'status'}
          className={`px-4 py-2 border-b text-xs flex items-center justify-between gap-3 ${
            exportFeedback.error
              ? 'bg-rose-soft border-rose-300 text-rose-deep'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {exportFeedback.error ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            )}
            <span className="truncate">
              {exportFeedback.error ?? exportFeedback.warnings.join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setExportFeedback(null)}
            aria-label="Dismiss export message"
            className="p-1 rounded hover:bg-black/5 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <main className="flex-1 min-h-0 flex flex-col md:flex-row">
        <Sidebar
          collapsed={sidebarCollapsed}
          originalSource={source}
          baseTileSource={baseTileSource}
          activeTileSource={activeTileSource}
          motifAnalysis={motifAnalysis}
          motifBeforeAnalysis={motifBeforeAnalysis}
          motifFixResult={motifFixResult}
          seamlessReport={seamlessReport}
          config={config}
          layoutModel={layoutModel}
          pngDpi={pngDpi}
          sizeNotice={sizeNotice}
          cropMarks={cropMarks}
          printLayoutMode={printLayoutMode}
          showRepeatBoundaries={showRepeatBoundaries}
          showCuttingGuides={showCuttingGuides}
          onSetSource={setSource}
          onUpdatePaper={updatePaper}
          onUpdateTile={updateTile}
          onUpdateCopies={updateCopies}
          onUpdateSectionContent={updateSectionContent}
          onUpdatePatternSource={updatePatternSource}
          onResetPatternSource={resetPatternSource}
          onOpenTileExtractor={() => setExtractorOpen(true)}
          onUpdateMotifFix={updateMotifFix}
          onApplyMotifFix={applyMotifFix}
          onUndoMotifFix={undoMotifFix}
          onOpenSeamlessCheck={() => setSeamlessOpen(true)}
          onSetColourMap={setColourMap}
          onUpdateColourEntry={updateColourEntry}
          onResetColourMap={resetColourMap}
          onSetIncludeGuidesInExport={setIncludeGuidesInExport}
          onSetShowRepeatBoundaries={setShowRepeatBoundaries}
          onSetShowCuttingGuides={setShowCuttingGuides}
          onDismissSizeNotice={dismissSizeNotice}
          onChangeCropMarks={setCropMarks}
          onChangePrintLayoutMode={setPrintLayoutMode}
          exportingFormat={exportingFormat}
          onChangePngDpi={setPngDpi}
          onExportSVG={() => requestExport('svg')}
          onExportPDF={() => requestExport('pdf')}
          onExportPNG={() => requestExport('png')}
        />

        <PreviewCanvas
          layoutModel={deferredLayoutModel}
          source={activeTileSource}
          config={deferredConfig}
          showRepeatBoundaries={showRepeatBoundaries}
          showCuttingGuides={showCuttingGuides}
        />
      </main>

      <MobileExportBar
        exportingFormat={exportingFormat}
        pngDpi={pngDpi}
        onChangePngDpi={setPngDpi}
        onExportSVG={() => requestExport('svg')}
        onExportPDF={() => requestExport('pdf')}
        onExportPNG={() => requestExport('png')}
      />

      <SelfTestDrawer
        open={selfTestOpen}
        onClose={() => setSelfTestOpen(false)}
      />

      {source && (
        <TileExtractorModal
          open={extractorOpen}
          source={source}
          initialCrop={config.patternSource.cropRegion}
          onApply={(crop) => {
            updatePatternSource({ mode: 'extract', cropRegion: crop });
            setExtractorOpen(false);
          }}
          onResetToFull={resetPatternSource}
          onClose={() => setExtractorOpen(false)}
        />
      )}

      {seamlessReport && (
        <SeamlessCheckModal
          open={seamlessOpen}
          tileSource={activeTileSource}
          config={config}
          report={seamlessReport}
          fixEnabled={config.motifFix.enabled}
          needsFix={Boolean(motifBeforeAnalysis?.needsFix)}
          onApplyFix={applyMotifFix}
          onUndoFix={undoMotifFix}
          onClose={() => setSeamlessOpen(false)}
        />
      )}

      {/* Non-blocking export warning when seamless checks fail */}
      {pendingExportFormat && seamlessReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Seamless Check Warning Before Export"
        >
          <div className="w-full max-w-md bg-paper rounded-2xl border border-border-soft shadow-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-sm font-bold text-ink">
                    Seamless repeat check noticed edge issues
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    You can fix the tile motifs now or export {pendingExportFormat.toUpperCase()} anyway.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingExportFormat(null)}
                aria-label="Cancel export warning"
                className="p-1 rounded-lg text-ink-muted hover:text-ink hover:bg-cream"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ul className="space-y-1.5 text-xs bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-amber-900">
              {seamlessReport.checks
                .filter((c) => !c.passed)
                .map((c) => (
                  <li key={c.id}>
                    <span className="font-semibold">{c.label}:</span> {c.detail}
                  </li>
                ))}
            </ul>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const fmt = pendingExportFormat;
                  setPendingExportFormat(null);
                  void runExportDirect(fmt);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-medium border border-border-soft bg-cream hover:bg-lavender-soft text-ink transition-colors"
              >
                Export anyway
              </button>
              <button
                type="button"
                onClick={() => {
                  applyMotifFix();
                  setPendingExportFormat(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose text-white hover:bg-rose-deep transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Fix motifs
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type AppModuleTab = 'repeater' | 'custom-paper';

const TAB_STORAGE_KEY = 'patternpress.activeTab';

function readInitialTab(): AppModuleTab {
  try {
    const saved = window.sessionStorage.getItem(TAB_STORAGE_KEY);
    if (saved === 'custom-paper' || saved === 'repeater') {
      return saved;
    }
  } catch {
    // sessionStorage unavailable
  }
  return 'repeater';
}

function AppShell() {
  const [activeTab, setActiveTab] = useState<AppModuleTab>(readInitialTab);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(TAB_STORAGE_KEY, activeTab);
    } catch {
      // sessionStorage unavailable
    }
  }, [activeTab]);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-cream text-ink">
      <nav
        aria-label="PatternPress Modules"
        className="h-10 sm:h-11 shrink-0 bg-linen/80 border-b border-border-soft px-2.5 sm:px-3 lg:px-5 flex items-center justify-between gap-2 sm:gap-3"
      >
        <div
          role="tablist"
          aria-label="Workspace mode"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-paper/80 border border-border-soft shadow-2xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'repeater'}
            onClick={() => setActiveTab('repeater')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-lavender ${
              activeTab === 'repeater'
                ? 'bg-lavender-soft text-lavender-deep shadow-2xs'
                : 'text-ink-muted hover:text-ink hover:bg-cream/80'
            }`}
          >
            <Grid2x2 className="w-3.5 h-3.5" />
            Pattern Repeater
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'custom-paper'}
            onClick={() => setActiveTab('custom-paper')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-lavender ${
              activeTab === 'custom-paper'
                ? 'bg-rose-soft text-rose-deep shadow-2xs'
                : 'text-ink-muted hover:text-ink hover:bg-cream/80'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            Custom Colour Paper
          </button>
        </div>
      </nav>

      <div
        role="tabpanel"
        aria-hidden={activeTab !== 'repeater'}
        className={activeTab === 'repeater' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}
      >
        <PatternPressWorkspace />
      </div>

      <div
        role="tabpanel"
        aria-hidden={activeTab !== 'custom-paper'}
        className={activeTab === 'custom-paper' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}
      >
        <CustomColourPaperWorkspace />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
