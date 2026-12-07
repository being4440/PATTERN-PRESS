import {
  FileCode2,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import { PngDpi } from '../core/exporter';
import { ExportFormat } from '../core/types';

interface TopBarProps {
  canUndo: boolean;
  canReset: boolean;
  sidebarCollapsed: boolean;
  exportingFormat: ExportFormat | null;
  pngDpi: PngDpi;
  onToggleSidebar: () => void;
  onChangePngDpi: (dpi: PngDpi) => void;
  onUndo: () => void;
  onReset: () => void;
  onExportSVG: () => void;
  onExportPDF: () => void;
  onExportPNG: () => void;
  onOpenSelfTest: () => void;
}

export function TopBar({
  canUndo,
  canReset,
  sidebarCollapsed,
  exportingFormat,
  pngDpi,
  onToggleSidebar,
  onChangePngDpi,
  onUndo,
  onReset,
  onExportSVG,
  onExportPDF,
  onExportPNG,
  onOpenSelfTest,
}: TopBarProps) {
  const isBusy = exportingFormat !== null;

  return (
    <header className="h-14 shrink-0 bg-paper border-b border-border-soft px-3 lg:px-5 flex items-center justify-between gap-3">
      {/* Zone 1: Sidebar toggle + Brand wordmark */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? 'Show controls sidebar' : 'Hide controls sidebar'}
          title={sidebarCollapsed ? 'Show controls sidebar' : 'Hide controls sidebar'}
          className="p-1.5 rounded-lg border border-border-soft bg-paper hover:bg-cream text-ink-muted hover:text-ink transition-colors focus-visible:outline-2 focus-visible:outline-lavender"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
        <span className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap">
          PatternPress
        </span>
      </div>

      {/* Zone 2: Edit & Print Export Actions */}
      <div className="flex items-center gap-2 overflow-x-auto py-1">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border-soft bg-paper text-ink hover:bg-cream disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-lavender"
          title="Undo last configuration change"
        >
          <Undo2 className="w-3.5 h-3.5 text-lavender-deep" />
          Undo
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={!canReset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border-soft bg-paper text-ink hover:bg-cream disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-lavender"
          title="Reset all layout and colour edits"
        >
          <RotateCcw className="w-3.5 h-3.5 text-rose-deep" />
          Reset
        </button>

        <div className="h-5 w-px bg-border-soft mx-1 hidden sm:block" aria-hidden="true" />

        <button
          type="button"
          onClick={onExportSVG}
          disabled={isBusy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border-soft bg-paper hover:bg-lavender-soft text-ink hover:text-lavender-deep disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-lavender"
        >
          {exportingFormat === 'svg' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <FileCode2 className="w-3.5 h-3.5 text-lavender-deep" />
          )}
          Download SVG
        </button>

        <button
          type="button"
          onClick={onExportPDF}
          disabled={isBusy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose text-white hover:bg-rose-deep disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-lavender"
        >
          {exportingFormat === 'pdf' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <FileText className="w-3.5 h-3.5" />
          )}
          Download PDF
        </button>

        <div className="inline-flex items-center rounded-lg border border-border-soft bg-paper overflow-hidden shrink-0">
          <button
            type="button"
            onClick={onExportPNG}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium hover:bg-lavender-soft text-ink hover:text-lavender-deep disabled:opacity-50 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-lavender"
          >
            {exportingFormat === 'png' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ImageIcon className="w-3.5 h-3.5 text-lavender-deep" />
            )}
            Download PNG
          </button>
          <select
            aria-label="PNG export DPI"
            value={pngDpi}
            onChange={(e) => onChangePngDpi(Number(e.target.value) as PngDpi)}
            disabled={isBusy}
            className="h-full px-1.5 py-1.5 text-[11px] font-mono tabular-nums bg-cream/70 border-l border-border-soft text-ink focus:outline-none focus:bg-lavender-soft"
          >
            <option value={150}>150 DPI</option>
            <option value={300}>300 DPI</option>
            <option value={600}>600 DPI</option>
          </select>
        </div>
      </div>

      {/* Zone 3: Self-Test Trigger */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenSelfTest}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-lavender-soft text-lavender-deep hover:bg-lavender hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-lavender"
        >
          <FlaskConical className="w-3.5 h-3.5" />
          Self-Test
        </button>
      </div>
    </header>
  );
}
