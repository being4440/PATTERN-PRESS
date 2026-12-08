import { FlaskConical, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CheckRepeatModal } from './components/CheckRepeatModal';
import { CustomPaperControls } from './components/CustomPaperControls';
import { CustomPaperPreview } from './components/CustomPaperPreview';
import { CustomPaperSelfTestDrawer } from './components/CustomPaperSelfTestDrawer';
import {
  CustomPaperExportFormat,
  CustomPaperPngDpi,
  exportPaperToPDF,
  exportPaperToPNG,
  exportPaperToSVG,
  triggerCustomPaperDownload,
} from './exporter';
import { getMotifPlacementForConfig } from './generators';
import { A4_PORTRAIT_PAGE } from './paperSvg';
import { useCustomPaperStore } from './store';
import { PaperConfig } from './types';

export function CustomColourPaperWorkspace() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selfTestOpen, setSelfTestOpen] = useState(false);
  const [checkRepeatOpen, setCheckRepeatOpen] = useState(false);
  const [pendingExportFormat, setPendingExportFormat] =
    useState<CustomPaperExportFormat | null>(null);
  const [pngDpi, setPngDpi] = useState<CustomPaperPngDpi>(300);
  const [exportingFormat, setExportingFormat] =
    useState<CustomPaperExportFormat | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{
    error: string | null;
    warnings: string[];
  }>({ error: null, warnings: [] });

  const background = useCustomPaperStore((s) => s.background);
  const category = useCustomPaperStore((s) => s.category);
  const styleByCategory = useCustomPaperStore((s) => s.styleByCategory);
  const settingsByCategory = useCustomPaperStore((s) => s.settingsByCategory);

  const setBackground = useCustomPaperStore((s) => s.setBackground);
  const setCategory = useCustomPaperStore((s) => s.setCategory);
  const selectMotif = useCustomPaperStore((s) => s.selectMotif);
  const updateCategorySettings = useCustomPaperStore(
    (s) => s.updateCategorySettings,
  );
  const resetAll = useCustomPaperStore((s) => s.resetAll);

  const config: PaperConfig = useMemo(
    () => ({
      background,
      category,
      styleByCategory,
      settingsByCategory,
    }),
    [background, category, styleByCategory, settingsByCategory],
  );

  const runExportDirect = async (format: CustomPaperExportFormat) => {
    setExportingFormat(format);
    setExportFeedback({ error: null, warnings: [] });
    try {
      if (format === 'svg') {
        const res = exportPaperToSVG(config);
        triggerCustomPaperDownload(res.blob, res.filename);
        if (res.warnings.length > 0) {
          setExportFeedback({ error: null, warnings: res.warnings });
        }
      } else if (format === 'pdf') {
        const res = await exportPaperToPDF(config);
        triggerCustomPaperDownload(res.blob, res.filename);
        if (res.warnings.length > 0) {
          setExportFeedback({ error: null, warnings: res.warnings });
        }
      } else {
        const res = await exportPaperToPNG(config, pngDpi);
        triggerCustomPaperDownload(res.blob, res.filename);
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

  const handleRequestExport = (format: CustomPaperExportFormat) => {
    const info = getMotifPlacementForConfig(config, A4_PORTRAIT_PAGE);
    if (info && !info.validation.allPassed) {
      setPendingExportFormat(format);
      setCheckRepeatOpen(true);
      return;
    }
    void runExportDirect(format);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-cream text-ink">
      {/* Sub-bar for tablet controls trigger, Reset, and Self-Test */}
      <div className="h-12 shrink-0 bg-paper border-b border-border-soft px-3 lg:px-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border-soft bg-cream/70 hover:bg-lavender-soft text-ink hover:text-lavender-deep transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-lavender-deep" />
            Controls
          </button>
          <span className="font-display text-sm font-semibold text-ink truncate">
            Custom Colour Paper
          </span>
          <span className="hidden sm:inline-block text-xs text-ink-muted">
            Vector printable paper studio
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border-soft bg-paper text-ink hover:bg-cream transition-colors whitespace-nowrap"
            title="Reset custom colour paper settings"
          >
            <RotateCcw className="w-3.5 h-3.5 text-rose-deep" />
            Reset
          </button>

          <button
            type="button"
            onClick={() => setSelfTestOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-lavender-soft text-lavender-deep hover:bg-lavender hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-lavender"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Self-Test
          </button>
        </div>
      </div>

      {/* Two-panel workspace: left controls, right A4 preview */}
      <div className="flex-1 min-h-0 flex flex-row">
        <CustomPaperControls
          config={config}
          drawerOpen={drawerOpen}
          exportingFormat={exportingFormat}
          pngDpi={pngDpi}
          exportError={exportFeedback.error}
          exportWarnings={exportFeedback.warnings}
          onCloseDrawer={() => setDrawerOpen(false)}
          onChangeBackground={setBackground}
          onSelectCategory={setCategory}
          onSelectMotif={selectMotif}
          onUpdateCategorySettings={updateCategorySettings}
          onOpenCheckRepeat={() => {
            setPendingExportFormat(null);
            setCheckRepeatOpen(true);
          }}
          onChangePngDpi={setPngDpi}
          onExport={handleRequestExport}
        />
        <CustomPaperPreview config={config} />
      </div>

      <CheckRepeatModal
        open={checkRepeatOpen}
        config={config}
        pendingExportFormat={pendingExportFormat}
        onExportAnyway={(fmt) => {
          setCheckRepeatOpen(false);
          setPendingExportFormat(null);
          void runExportDirect(fmt);
        }}
        onClose={() => {
          setCheckRepeatOpen(false);
          setPendingExportFormat(null);
        }}
      />

      <CustomPaperSelfTestDrawer
        open={selfTestOpen}
        onClose={() => setSelfTestOpen(false)}
      />
    </div>
  );
}
