import { FileCode2, FileText, Image as ImageIcon, Loader2 } from 'lucide-react';
import { CustomPaperExportFormat, CustomPaperPngDpi } from '../exporter';

interface CustomPaperMobileExportBarProps {
  exportingFormat: CustomPaperExportFormat | null;
  pngDpi: CustomPaperPngDpi;
  onChangePngDpi: (dpi: CustomPaperPngDpi) => void;
  onExport: (format: CustomPaperExportFormat) => void;
}

export function CustomPaperMobileExportBar({
  exportingFormat,
  pngDpi,
  onChangePngDpi,
  onExport,
}: CustomPaperMobileExportBarProps) {
  const isBusy = exportingFormat !== null;

  return (
    <div
      role="region"
      aria-label="Download and print actions"
      className="lg:hidden shrink-0 bg-paper/95 backdrop-blur-md border-t border-border-soft px-2.5 sm:px-4 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-1.5 sm:gap-2"
    >
      <button
        type="button"
        onClick={() => onExport('pdf')}
        disabled={isBusy}
        aria-label="Download Print-Ready PDF"
        className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 rounded-xl text-xs font-semibold bg-rose text-white hover:bg-rose-deep active:scale-[0.98] disabled:opacity-50 transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-lavender"
      >
        {exportingFormat === 'pdf' ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          <FileText className="w-4 h-4 shrink-0" />
        )}
        <span className="sm:hidden">
          {exportingFormat === 'pdf' ? 'PDF…' : 'Print PDF'}
        </span>
        <span className="hidden sm:inline">
          {exportingFormat === 'pdf'
            ? 'Rendering PDF…'
            : 'Download Print-Ready PDF'}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onExport('svg')}
        disabled={isBusy}
        aria-label="Download SVG"
        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 rounded-xl text-xs font-medium border border-border-soft bg-paper hover:bg-lavender-soft text-ink hover:text-lavender-deep active:scale-[0.98] disabled:opacity-50 transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-lavender"
      >
        {exportingFormat === 'svg' ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          <FileCode2 className="w-4 h-4 text-lavender-deep shrink-0" />
        )}
        <span className="sm:hidden">SVG</span>
        <span className="hidden sm:inline">Download SVG</span>
      </button>

      <div className="min-h-[44px] inline-flex items-stretch rounded-xl border border-border-soft bg-paper overflow-hidden shrink-0">
        <button
          type="button"
          onClick={() => onExport('png')}
          disabled={isBusy}
          aria-label="Download PNG"
          className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 text-xs font-medium hover:bg-lavender-soft text-ink hover:text-lavender-deep disabled:opacity-50 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-lavender"
        >
          {exportingFormat === 'png' ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <ImageIcon className="w-4 h-4 text-lavender-deep shrink-0" />
          )}
          <span className="sm:hidden">PNG</span>
          <span className="hidden sm:inline">Download PNG</span>
        </button>
        <select
          aria-label="PNG export DPI"
          value={pngDpi}
          onChange={(e) =>
            onChangePngDpi(Number(e.target.value) as CustomPaperPngDpi)
          }
          disabled={isBusy}
          className="px-1.5 sm:px-2 text-[11px] font-mono tabular-nums bg-cream/80 border-l border-border-soft text-ink focus:outline-none focus:bg-lavender-soft"
        >
          <option value={150}>150 DPI</option>
          <option value={300}>300 DPI</option>
          <option value={600}>600 DPI</option>
        </select>
      </div>
    </div>
  );
}
