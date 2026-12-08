import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  FileText,
  Grid3x3,
  Image as ImageIcon,
  Loader2,
  Undo2,
  X,
} from 'lucide-react';
import { useMemo } from 'react';
import { CollapsibleSection } from '../../../components/CollapsibleSection';
import { PaperSizeControl } from '../../../components/PaperSizeControl';
import {
  DisplayUnit,
  PaperOrientation,
  PaperSizeId,
  PrintLayoutMode,
  computeMultiUpA4Plan,
  computeSafePngExportPlan,
  formatDimensions,
  formatSize,
  getMaxAllowedSafeMarginMm,
  getMaxMotifOrTileSizeMm,
  getShorterSideMm,
} from '../../../lib/paperSizes';
import { hasLowContrast } from '../colourUtils';
import { CustomPaperExportFormat, CustomPaperPngDpi } from '../exporter';
import {
  MOTIF_DEFS_BY_CATEGORY,
  getMotifPlacementForConfig,
  getPatternGenerator,
} from '../generators';
import { getMotifDef } from '../generators/motifEngine';
import { DEFAULT_PAPER_SHEET_CONFIG, resolveCustomPaperPage } from '../paperSvg';
import {
  CategorySettingsMap,
  MotifPackCategory,
  PaperConfig,
  PaperSheetConfig,
  PatternCategory,
} from '../types';
import { PatternGallery } from './PatternGallery';
import { AngleField } from './controls/AngleField';
import { BackgroundColourSection } from './controls/BackgroundColourSection';
import { ColourField } from './controls/ColourField';
import { SegmentedField } from './controls/SegmentedField';
import { SliderField } from './controls/SliderField';
import { ToggleField } from './controls/ToggleField';

interface CustomPaperControlsProps {
  config: PaperConfig;
  paperSheet: PaperSheetConfig;
  cropMarks: boolean;
  printLayoutMode: PrintLayoutMode;
  sizeNotice: string | null;
  canUndoPaper: boolean;
  drawerOpen: boolean;
  exportingFormat: CustomPaperExportFormat | null;
  pngDpi: CustomPaperPngDpi;
  exportError: string | null;
  exportWarnings: string[];
  onCloseDrawer: () => void;
  onChangeBackground: (hex: string) => void;
  onSelectPaper: (id: PaperSizeId) => void;
  onChangeOrientation: (orientation: PaperOrientation) => void;
  onChangeCustomSize: (widthMm: number, heightMm: number) => void;
  onChangeDisplayUnit: (unit: DisplayUnit) => void;
  onToggleLockSquare: (locked: boolean) => void;
  onDismissSizeNotice: () => void;
  onUndoPaper: () => void;
  onSelectCategory: (category: PatternCategory) => void;
  onSelectMotif: (category: MotifPackCategory, motifId: string) => void;
  onUpdateCategorySettings: <K extends PatternCategory>(
    category: K,
    patch: Partial<CategorySettingsMap[K]>,
  ) => void;
  onChangeCropMarks: (enabled: boolean) => void;
  onChangePrintLayoutMode: (mode: PrintLayoutMode) => void;
  onOpenCheckRepeat: () => void;
  onChangePngDpi: (dpi: CustomPaperPngDpi) => void;
  onExport: (format: CustomPaperExportFormat) => void;
}

function getPrimaryFgColourForCategory(config: PaperConfig): string | null {
  switch (config.category) {
    case 'none':
      return null;
    case 'celestial':
      return config.settingsByCategory.celestial.colour;
    case 'fruitsFood':
      return config.settingsByCategory.fruitsFood.colour;
    case 'cuteAnimals':
      return config.settingsByCategory.cuteAnimals.colour;
    case 'stationeryLove':
      return config.settingsByCategory.stationeryLove.colour;
    case 'geometricDecorative':
      return config.settingsByCategory.geometricDecorative.colour;
    case 'lines':
      return config.settingsByCategory.lines.colour;
    case 'checks':
      return config.settingsByCategory.checks.primaryColour;
    case 'geometric':
      return config.settingsByCategory.geometric.colour;
    case 'flowers':
      return config.settingsByCategory.flowers.colour;
    case 'bows':
      return config.settingsByCategory.bows.colour;
    case 'butterflies':
      return config.settingsByCategory.butterflies.colour;
    default:
      return null;
  }
}

function getActiveSelectionSubtitle(config: PaperConfig): string {
  const gen = getPatternGenerator(config.category);
  if (
    config.category === 'celestial' ||
    config.category === 'fruitsFood' ||
    config.category === 'cuteAnimals' ||
    config.category === 'stationeryLove' ||
    config.category === 'geometricDecorative'
  ) {
    const defs = MOTIF_DEFS_BY_CATEGORY[config.category];
    const activeMotifId = config.settingsByCategory[config.category].motif;
    const def = getMotifDef(defs, activeMotifId);
    return `${gen.label} · ${def.label}`;
  }
  return gen.label;
}

export function CustomPaperControls({
  config,
  paperSheet = DEFAULT_PAPER_SHEET_CONFIG,
  cropMarks,
  printLayoutMode,
  sizeNotice,
  canUndoPaper,
  drawerOpen,
  exportingFormat,
  pngDpi,
  exportError,
  exportWarnings,
  onCloseDrawer,
  onChangeBackground,
  onSelectPaper,
  onChangeOrientation,
  onChangeCustomSize,
  onChangeDisplayUnit,
  onToggleLockSquare,
  onDismissSizeNotice,
  onUndoPaper,
  onSelectCategory,
  onSelectMotif,
  onUpdateCategorySettings,
  onChangeCropMarks,
  onChangePrintLayoutMode,
  onOpenCheckRepeat,
  onChangePngDpi,
  onExport,
}: CustomPaperControlsProps) {
  const activeGenerator = getPatternGenerator(config.category);
  const activeSettings =
    config.settingsByCategory[config.category] ?? activeGenerator.defaultSettings;
  const activeSubtitle = getActiveSelectionSubtitle(config);
  const isNoneMode = config.category === 'none';

  const resolvedPage = useMemo(() => resolveCustomPaperPage(config), [config]);
  const sheetDimsText = formatDimensions(
    resolvedPage.widthMm,
    resolvedPage.heightMm,
    paperSheet.displayUnit,
  );
  const maxMotifCapMm = getMaxMotifOrTileSizeMm(resolvedPage);
  const maxSafeMarginCapMm = getMaxAllowedSafeMarginMm(resolvedPage);
  const maxLineThicknessMm = Math.max(
    0.5,
    Math.min(10, Math.round(getShorterSideMm(resolvedPage) * 0.2 * 10) / 10),
  );

  const placementInfo = useMemo(
    () => getMotifPlacementForConfig(config, resolvedPage),
    [config, resolvedPage],
  );

  const multiUpPlan = useMemo(
    () => computeMultiUpA4Plan(resolvedPage),
    [resolvedPage],
  );

  const effectiveExportPage =
    printLayoutMode === 'multi-up-a4' && multiUpPlan.eligible
      ? { label: 'A4 (multi-up)', widthMm: 210, heightMm: 297 }
      : resolvedPage;

  const pngPlan = useMemo(
    () => computeSafePngExportPlan(effectiveExportPage, pngDpi),
    [effectiveExportPage, pngDpi],
  );

  const primaryFg = getPrimaryFgColourForCategory(config);
  const lowContrast =
    primaryFg !== null && hasLowContrast(primaryFg, config.background);

  const isBusy = exportingFormat !== null;

  const visibleControls = activeGenerator.controlsSchema.filter(
    (ctrl) => !ctrl.hiddenWhen || !ctrl.hiddenWhen(activeSettings),
  );

  const cardBody = (
    <div className="space-y-3 p-3.5">
      {/* 1. Background colour */}
      <div className="rounded-2xl border border-border-soft bg-paper shadow-xs overflow-hidden">
        <CollapsibleSection
          title="Background colour"
          subtitle={config.background}
          defaultOpen={true}
        >
          <BackgroundColourSection
            value={config.background}
            onChange={onChangeBackground}
          />
        </CollapsibleSection>
      </div>

      {/* 2. Paper size */}
      <div className="rounded-2xl border border-border-soft bg-paper shadow-xs overflow-hidden">
        <CollapsibleSection
          title="Paper"
          subtitle={formatSize(resolvedPage, paperSheet.displayUnit, false)}
          defaultOpen={true}
        >
          <div className="space-y-2.5">
            <PaperSizeControl
              selection={paperSheet.selection}
              orientation={paperSheet.orientation}
              customWidthMm={paperSheet.customWidthMm}
              customHeightMm={paperSheet.customHeightMm}
              displayUnit={paperSheet.displayUnit}
              resolvedPage={resolvedPage}
              lockSquare={paperSheet.lockSquare}
              sizeNotice={sizeNotice}
              onDismissNotice={onDismissSizeNotice}
              onSelectPaper={onSelectPaper}
              onChangeOrientation={onChangeOrientation}
              onChangeCustomSize={onChangeCustomSize}
              onChangeDisplayUnit={onChangeDisplayUnit}
              onToggleLockSquare={onToggleLockSquare}
            />
            {canUndoPaper && (
              <button
                type="button"
                onClick={onUndoPaper}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-border-soft bg-cream/70 hover:bg-lavender-soft text-ink hover:text-lavender-deep transition-colors"
              >
                <Undo2 className="w-3 h-3" />
                Undo paper size change
              </button>
            )}
          </div>
        </CollapsibleSection>
      </div>

      {/* 3. Pattern Gallery (None first, then 5 motif packs + Classic) */}
      <div className="rounded-2xl border border-border-soft bg-paper shadow-xs overflow-hidden">
        <CollapsibleSection
          title="Pattern"
          subtitle={activeSubtitle}
          defaultOpen={true}
        >
          <PatternGallery
            config={config}
            onSelectCategory={onSelectCategory}
            onSelectMotif={onSelectMotif}
          />
        </CollapsibleSection>
      </div>

      {/* 4. Customise (hidden completely when None — Solid Colour is active) */}
      {!isNoneMode && (
        <div className="rounded-2xl border border-border-soft bg-paper shadow-xs overflow-hidden">
          <CollapsibleSection
            title="Customise"
            subtitle={activeSubtitle}
            defaultOpen={true}
          >
            <div className="space-y-3.5">
              {visibleControls.map((ctrl) => {
                const val = (
                  activeSettings as unknown as Record<string, unknown>
                )[ctrl.id];
                const isDisabled = ctrl.disabledWhen
                  ? ctrl.disabledWhen(activeSettings)
                  : false;

                if (ctrl.type === 'segmented' && ctrl.options) {
                  return (
                    <SegmentedField
                      key={`${config.category}-${ctrl.id}`}
                      label={ctrl.label}
                      value={String(val ?? '')}
                      options={ctrl.options}
                      onChange={(nextVal) =>
                        onUpdateCategorySettings(config.category, {
                          [ctrl.id]: nextVal,
                        } as Partial<
                          CategorySettingsMap[typeof config.category]
                        >)
                      }
                    />
                  );
                }

                if (ctrl.type === 'colour') {
                  return (
                    <ColourField
                      key={`${config.category}-${ctrl.id}`}
                      id={`ctrl-${config.category}-${ctrl.id}`}
                      label={ctrl.label}
                      value={String(val ?? '#8771BC')}
                      onChange={(nextHex) =>
                        onUpdateCategorySettings(config.category, {
                          [ctrl.id]: nextHex,
                        } as Partial<
                          CategorySettingsMap[typeof config.category]
                        >)
                      }
                    />
                  );
                }

                if (ctrl.type === 'angle') {
                  return (
                    <AngleField
                      key={`${config.category}-${ctrl.id}`}
                      id={`ctrl-${config.category}-${ctrl.id}`}
                      label={ctrl.label}
                      value={Number(val ?? 0)}
                      min={ctrl.min ?? 0}
                      max={ctrl.max ?? 180}
                      step={ctrl.step ?? 1}
                      disabled={isDisabled}
                      onChange={(nextAngle) =>
                        onUpdateCategorySettings(config.category, {
                          [ctrl.id]: nextAngle,
                        } as Partial<
                          CategorySettingsMap[typeof config.category]
                        >)
                      }
                    />
                  );
                }

                if (ctrl.type === 'toggle') {
                  return (
                    <ToggleField
                      key={`${config.category}-${ctrl.id}`}
                      id={`ctrl-${config.category}-${ctrl.id}`}
                      label={ctrl.label}
                      checked={Boolean(val)}
                      onChange={(nextBool) =>
                        onUpdateCategorySettings(config.category, {
                          [ctrl.id]: nextBool,
                        } as Partial<
                          CategorySettingsMap[typeof config.category]
                        >)
                      }
                    />
                  );
                }

                let sliderMax = ctrl.max ?? 100;
                if (
                  ctrl.id === 'sizeMm' ||
                  ctrl.id === 'spacingMm' ||
                  ctrl.id === 'gapXMm' ||
                  ctrl.id === 'gapYMm'
                ) {
                  sliderMax = Math.max(ctrl.min ?? 1, maxMotifCapMm);
                } else if (ctrl.id === 'safeMarginMm') {
                  sliderMax = maxSafeMarginCapMm;
                } else if (ctrl.id === 'thicknessMm') {
                  sliderMax = maxLineThicknessMm;
                }

                return (
                  <SliderField
                    key={`${config.category}-${ctrl.id}`}
                    id={`ctrl-${config.category}-${ctrl.id}`}
                    label={ctrl.label}
                    value={Math.min(sliderMax, Number(val ?? ctrl.min ?? 0))}
                    min={ctrl.min ?? 0}
                    max={sliderMax}
                    step={ctrl.step ?? 1}
                    unit={ctrl.unit}
                    disabled={isDisabled}
                    onChange={(nextNum) =>
                      onUpdateCategorySettings(config.category, {
                        [ctrl.id]: nextNum,
                      } as Partial<CategorySettingsMap[typeof config.category]>)
                    }
                  />
                );
              })}

              {lowContrast && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-2.5 py-2 flex items-center gap-2 text-[11px] text-amber-900">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Low contrast with background</span>
                </div>
              )}

              {placementInfo?.placement.spacingAdjustedNote && (
                <p className="text-[11px] font-mono tabular-nums text-lavender-deep bg-lavender-soft/60 border border-lavender/30 rounded-lg px-2.5 py-1.5">
                  {placementInfo.placement.spacingAdjustedNote}
                </p>
              )}

              {placementInfo?.placement.warnings.map((w, idx) => (
                <p
                  key={`warn-${idx}`}
                  className="text-[11px] text-amber-900 bg-amber-50/80 border border-amber-200 rounded-lg px-2.5 py-1.5"
                >
                  {w}
                </p>
              ))}

              <button
                type="button"
                onClick={onOpenCheckRepeat}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-border-soft bg-cream/70 hover:bg-lavender-soft text-ink hover:text-lavender-deep transition-colors"
              >
                <Grid3x3 className="w-3.5 h-3.5 text-lavender-deep" />
                Check repeat (3 × 3)
              </button>
            </div>
          </CollapsibleSection>
        </div>
      )}

      {/* 5. Export */}
      <div className="rounded-2xl border border-border-soft bg-paper shadow-xs overflow-hidden">
        <CollapsibleSection title="Export" defaultOpen={true}>
          <div className="space-y-3">
            {/* Pre-export repeat status */}
            <div className="rounded-xl border border-border-soft bg-cream/50 p-2.5 flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0">
                {isNoneMode ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span className="text-ink-muted truncate">
                      Solid colour {sheetDimsText} ready
                    </span>
                  </>
                ) : placementInfo ? (
                  placementInfo.validation.allPassed ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span className="text-emerald-800 font-medium truncate">
                        Repeat checks passed ({placementInfo.placement.cols} ×{' '}
                        {placementInfo.placement.rows})
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span className="text-amber-900 font-medium truncate">
                        Repeat check warnings
                      </span>
                    </>
                  )
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span className="text-ink-muted truncate">
                      Full-bleed {sheetDimsText} ready
                    </span>
                  </>
                )}
              </div>

              {!isNoneMode && (
                <button
                  type="button"
                  onClick={onOpenCheckRepeat}
                  className="text-lavender-deep font-semibold hover:underline shrink-0"
                >
                  Inspect
                </button>
              )}
            </div>

            {/* Multi-up A4 printing option for smaller sheets */}
            {multiUpPlan.eligible && (
              <div className="rounded-xl border border-border-soft bg-cream/50 p-2.5 space-y-2">
                <span className="block text-[11px] font-medium text-ink">
                  Print sheet layout
                </span>
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-paper border border-border-soft">
                  <button
                    type="button"
                    onClick={() => onChangePrintLayoutMode('exact')}
                    className={`py-1 px-2 rounded-md text-[11px] font-medium transition-colors ${
                      printLayoutMode === 'exact'
                        ? 'bg-lavender-soft text-lavender-deep'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Exact size only
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangePrintLayoutMode('multi-up-a4')}
                    className={`py-1 px-2 rounded-md text-[11px] font-medium transition-colors ${
                      printLayoutMode === 'multi-up-a4'
                        ? 'bg-lavender-soft text-lavender-deep'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Tile onto A4
                  </button>
                </div>
                {printLayoutMode === 'multi-up-a4' && (
                  <p className="text-[11px] font-mono text-lavender-deep">
                    {multiUpPlan.summaryText} (5 mm gap + trim marks)
                  </p>
                )}
              </div>
            )}

            {/* Add crop marks checkbox */}
            {!(multiUpPlan.eligible && printLayoutMode === 'multi-up-a4') && (
              <label className="flex items-center justify-between gap-2 text-xs text-ink cursor-pointer">
                <span>Add crop marks (+8 mm trim border)</span>
                <input
                  type="checkbox"
                  checked={cropMarks}
                  onChange={(e) => onChangeCropMarks(e.target.checked)}
                  className="rounded border-border-soft accent-lavender"
                />
              </label>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={() => onExport('svg')}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-border-soft bg-paper hover:bg-lavender-soft text-ink hover:text-lavender-deep disabled:opacity-50 transition-colors"
            >
              {exportingFormat === 'svg' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileCode2 className="w-3.5 h-3.5 text-lavender-deep" />
              )}
              {exportingFormat === 'svg' ? 'Exporting SVG…' : 'Download SVG'}
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => onExport('pdf')}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-rose text-white hover:bg-rose-deep disabled:opacity-50 transition-colors"
            >
              {exportingFormat === 'pdf' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileText className="w-3.5 h-3.5" />
              )}
              {exportingFormat === 'pdf'
                ? 'Rendering Print-Ready PDF…'
                : 'Download Print-Ready PDF'}
            </button>

            <div className="space-y-1.5">
              <div className="flex items-center rounded-xl border border-border-soft bg-paper overflow-hidden">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onExport('png')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium hover:bg-lavender-soft text-ink hover:text-lavender-deep disabled:opacity-50 transition-colors"
                >
                  {exportingFormat === 'png' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ImageIcon className="w-3.5 h-3.5 text-lavender-deep" />
                  )}
                  {exportingFormat === 'png' ? 'Rendering PNG…' : 'Download PNG'}
                </button>
                <select
                  aria-label="PNG export DPI"
                  value={pngDpi}
                  disabled={isBusy}
                  onChange={(e) =>
                    onChangePngDpi(Number(e.target.value) as CustomPaperPngDpi)
                  }
                  className="h-full px-2 py-2 text-[11px] font-mono tabular-nums bg-cream/70 border-l border-border-soft text-ink focus:outline-none focus:bg-lavender-soft"
                >
                  <option value={150}>150 DPI</option>
                  <option value={300}>300 DPI</option>
                  <option value={600}>600 DPI</option>
                </select>
              </div>
              <p className="text-[11px] font-mono tabular-nums text-ink-muted">
                {effectiveExportPage.label} at {pngPlan.effectiveDpi} DPI ={' '}
                {pngPlan.widthPx} × {pngPlan.heightPx} px
              </p>
              {pngPlan.notice && (
                <p className="text-[11px] text-amber-900 bg-amber-50/80 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  {pngPlan.notice}
                </p>
              )}
            </div>

            {/* Print instructions */}
            <div className="rounded-xl border border-border-soft bg-cream/50 px-2.5 py-2 text-[11px] text-ink-muted space-y-1 leading-snug">
              <p className="font-medium text-ink">
                Print at 100% / Actual size. Do not use &apos;Fit to page&apos;.
              </p>
              {resolvedPage.isSquare && (
                <p>
                  Print on A4 or A3 paper and cut along the sheet border.
                </p>
              )}
            </div>

            {exportError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 bg-rose-soft p-2.5 flex items-start gap-1.5 text-[11px] text-rose-deep"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{exportError}</span>
              </div>
            )}

            {exportWarnings.length > 0 && (
              <div
                role="status"
                className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 flex items-start gap-1.5 text-[11px] text-amber-900"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>{exportWarnings.join(' · ')}</span>
              </div>
            )}
          </div>
        </CollapsibleSection>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed left panel */}
      <aside
        aria-label="Custom Colour Paper Controls"
        className="hidden lg:block w-80 xl:w-[340px] shrink-0 h-full overflow-y-auto border-r border-border-soft bg-cream/75 pp-scroll"
      >
        {cardBody}
      </aside>

      {/* Tablet / Mobile collapsible drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex bg-ink/25 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Custom Colour Paper Controls Drawer"
        >
          <aside className="w-80 max-w-[88vw] h-full bg-cream border-r border-border-soft shadow-2xl flex flex-col">
            <div className="px-4 py-3 border-b border-border-soft bg-paper flex items-center justify-between gap-2 shrink-0">
              <span className="font-display text-sm font-bold text-ink">
                Paper Controls
              </span>
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label="Close controls drawer"
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-cream transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pp-scroll">{cardBody}</div>
          </aside>
          <div
            className="flex-1"
            onClick={onCloseDrawer}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
}
