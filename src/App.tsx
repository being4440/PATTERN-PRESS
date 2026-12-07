import { AlertCircle, AlertTriangle, X } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SelfTestDrawer } from './components/SelfTestDrawer';
import { Sidebar } from './components/Sidebar';
import { TileExtractorModal } from './components/TileExtractorModal';
import { TopBar } from './components/TopBar';
import {
  PngDpi,
  exportLayoutToPDF,
  exportLayoutToPNG,
  exportLayoutToSVG,
  triggerBlobDownload,
} from './core/exporter';
import { buildLayout } from './core/layoutEngine';
import { PreviewCanvas } from './core/preview';
import { resolveActiveTileSource } from './core/tileExtractor';
import { ExportFormat } from './core/types';
import { createDefaultConfig, usePatternStore } from './store/usePatternStore';

function PatternPressWorkspace() {
  const [selfTestOpen, setSelfTestOpen] = useState(false);
  const [extractorOpen, setExtractorOpen] = useState(false);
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

  const setSource = usePatternStore((s) => s.setSource);
  const updatePaper = usePatternStore((s) => s.updatePaper);
  const updateTile = usePatternStore((s) => s.updateTile);
  const updateCopies = usePatternStore((s) => s.updateCopies);
  const updateSectionContent = usePatternStore((s) => s.updateSectionContent);
  const updatePatternSource = usePatternStore((s) => s.updatePatternSource);
  const resetPatternSource = usePatternStore((s) => s.resetPatternSource);
  const setColourMap = usePatternStore((s) => s.setColourMap);
  const updateColourEntry = usePatternStore((s) => s.updateColourEntry);
  const resetColourMap = usePatternStore((s) => s.resetColourMap);
  const setIncludeGuidesInExport = usePatternStore((s) => s.setIncludeGuidesInExport);
  const setShowRepeatBoundaries = usePatternStore((s) => s.setShowRepeatBoundaries);
  const setShowCuttingGuides = usePatternStore((s) => s.setShowCuttingGuides);
  const undo = usePatternStore((s) => s.undo);
  const resetAll = usePatternStore((s) => s.resetAll);

  const activeTileSource = useMemo(
    () => resolveActiveTileSource(source, config.patternSource),
    [source, config.patternSource],
  );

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

  const handleExportSVG = () => {
    setExportingFormat('svg');
    setExportFeedback(null);
    try {
      const res = exportLayoutToSVG(layoutModel, activeTileSource, config);
      triggerBlobDownload(res.blob, res.filename);
      if (res.warnings.length > 0) {
        setExportFeedback({ error: null, warnings: res.warnings });
      }
    } catch (err) {
      setExportFeedback({
        error: err instanceof Error ? err.message : 'SVG export failed.',
        warnings: [],
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportPDF = async () => {
    setExportingFormat('pdf');
    setExportFeedback(null);
    try {
      const res = await exportLayoutToPDF(layoutModel, activeTileSource, config);
      triggerBlobDownload(res.blob, res.filename);
      if (res.warnings.length > 0) {
        setExportFeedback({ error: null, warnings: res.warnings });
      }
    } catch (err) {
      setExportFeedback({
        error: err instanceof Error ? err.message : 'PDF export failed.',
        warnings: [],
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportPNG = async () => {
    setExportingFormat('png');
    setExportFeedback(null);
    try {
      const res = await exportLayoutToPNG(
        layoutModel,
        activeTileSource,
        config,
        pngDpi,
      );
      triggerBlobDownload(res.blob, res.filename);
      if (res.warnings.length > 0) {
        setExportFeedback({ error: null, warnings: res.warnings });
      }
    } catch (err) {
      setExportFeedback({
        error: err instanceof Error ? err.message : 'PNG export failed.',
        warnings: [],
      });
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-cream text-ink">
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
        onExportSVG={handleExportSVG}
        onExportPDF={handleExportPDF}
        onExportPNG={handleExportPNG}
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
          activeTileSource={activeTileSource}
          config={config}
          layoutModel={layoutModel}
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
          onSetColourMap={setColourMap}
          onUpdateColourEntry={updateColourEntry}
          onResetColourMap={resetColourMap}
          onSetIncludeGuidesInExport={setIncludeGuidesInExport}
          onSetShowRepeatBoundaries={setShowRepeatBoundaries}
          onSetShowCuttingGuides={setShowCuttingGuides}
        />

        <PreviewCanvas
          layoutModel={deferredLayoutModel}
          source={activeTileSource}
          config={deferredConfig}
          showRepeatBoundaries={showRepeatBoundaries}
          showCuttingGuides={showCuttingGuides}
        />
      </main>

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
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PatternPressWorkspace />
    </ErrorBoundary>
  );
}
