import { AlertTriangle, Lock, Unlock, X } from 'lucide-react';
import {
  CUSTOM_PAPER_MAX_MM,
  CUSTOM_PAPER_MIN_MM,
  DisplayUnit,
  PAPER_SIZE_GROUPS,
  PAPER_SIZE_REGISTRY,
  PageSpec,
  PaperOrientation,
  PaperSizeId,
  formatDimensions,
  formatEntryDualOptionLabel,
  formatLengthInUnit,
  mmToDisplayUnit,
  unitSuffix,
  validateCustomDimensionInput,
} from '../lib/paperSizes';
import { NumberField } from './NumberField';

interface PaperSizeControlProps {
  selection: PaperSizeId;
  orientation: PaperOrientation;
  customWidthMm: number;
  customHeightMm: number;
  displayUnit: DisplayUnit;
  resolvedPage: PageSpec;
  lockSquare?: boolean;
  sizeNotice?: string | null;
  onDismissNotice?: () => void;
  onSelectPaper: (id: PaperSizeId) => void;
  onChangeOrientation: (orientation: PaperOrientation) => void;
  onChangeCustomSize: (widthMm: number, heightMm: number) => void;
  onChangeDisplayUnit: (unit: DisplayUnit) => void;
  onToggleLockSquare?: (locked: boolean) => void;
}

const DISPLAY_UNITS: Array<{ id: DisplayUnit; label: string }> = [
  { id: 'mm', label: 'mm' },
  { id: 'cm', label: 'cm' },
  { id: 'inch', label: 'inch' },
];

function ScaleSheetThumb({
  widthMm,
  heightMm,
  active,
}: {
  widthMm: number;
  heightMm: number;
  active: boolean;
}) {
  const aspect = Math.max(0.25, Math.min(4, widthMm / Math.max(1, heightMm)));
  const maxBox = 18;
  let w: number;
  let h: number;
  if (aspect >= 1) {
    w = maxBox;
    h = Math.max(6, Math.round(maxBox / aspect));
  } else {
    h = maxBox;
    w = Math.max(6, Math.round(maxBox * aspect));
  }

  return (
    <span
      className="w-5 h-5 shrink-0 inline-flex items-center justify-center"
      aria-hidden="true"
    >
      <span
        style={{ width: `${w}px`, height: `${h}px` }}
        className={`block rounded-[2px] border transition-colors ${
          active
            ? 'bg-lavender/20 border-lavender'
            : 'bg-paper border-ink/25'
        }`}
      />
    </span>
  );
}

export function PaperSizeControl({
  selection,
  orientation,
  customWidthMm,
  customHeightMm,
  displayUnit,
  resolvedPage,
  lockSquare = false,
  sizeNotice = null,
  onDismissNotice,
  onSelectPaper,
  onChangeOrientation,
  onChangeCustomSize,
  onChangeDisplayUnit,
  onToggleLockSquare,
}: PaperSizeControlProps) {
  const activeDimsFormatted = formatDimensions(
    resolvedPage.widthMm,
    resolvedPage.heightMm,
    displayUnit,
  );
  const unitLbl = unitSuffix(displayUnit);
  const unitMin = Number(formatLengthInUnit(CUSTOM_PAPER_MIN_MM, displayUnit));
  const unitMax = Number(formatLengthInUnit(CUSTOM_PAPER_MAX_MM, displayUnit));
  const unitStep = displayUnit === 'mm' ? 0.5 : 0.1;

  const isLockedSquare =
    lockSquare || (selection === 'custom' && Math.abs(customWidthMm - customHeightMm) < 0.01 && lockSquare);

  return (
    <div className="space-y-3">
      {/* Unit toggle (display & custom input only; internal mm never altered) */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink-muted">
          Sheet size ({activeDimsFormatted})
        </span>
        <div
          role="group"
          aria-label="Paper display unit"
          className="inline-flex rounded-lg bg-cream p-0.5 border border-border-soft"
        >
          {DISPLAY_UNITS.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => onChangeDisplayUnit(u.id)}
              className={`px-2 py-0.5 rounded-md text-[11px] font-mono transition-colors ${
                displayUnit === u.id
                  ? 'bg-paper text-ink font-semibold shadow-2xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {u.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Paper Size Selector */}
      <div className="space-y-2.5">
        {PAPER_SIZE_GROUPS.map((group) => {
          const entries = PAPER_SIZE_REGISTRY.filter((e) => e.group === group);
          return (
            <div key={group} className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                {group}
              </div>
              <div
                className={
                  group === 'Origami (square)' || group === 'Custom'
                    ? 'grid grid-cols-1 gap-1.5'
                    : 'grid grid-cols-2 gap-1.5'
                }
              >
                {entries.map((entry) => {
                  const active = selection === entry.id;
                  const thumbW =
                    !entry.isSquare &&
                    entry.id !== 'custom' &&
                    orientation === 'landscape'
                      ? entry.heightMm
                      : entry.id === 'custom'
                        ? customWidthMm
                        : entry.widthMm;
                  const thumbH =
                    !entry.isSquare &&
                    entry.id !== 'custom' &&
                    orientation === 'landscape'
                      ? entry.widthMm
                      : entry.id === 'custom'
                        ? customHeightMm
                        : entry.heightMm;

                  const subText =
                    entry.id === 'custom'
                      ? `${formatDimensions(customWidthMm, customHeightMm, displayUnit)}`
                      : entry.group === 'Origami (square)'
                        ? formatEntryDualOptionLabel(entry)
                        : formatDimensions(thumbW, thumbH, displayUnit);

                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => onSelectPaper(entry.id)}
                      className={`px-2 py-1.5 rounded-lg border text-left flex items-center gap-2 transition-colors ${
                        active
                          ? 'bg-lavender-soft border-lavender text-lavender-deep'
                          : 'bg-cream/60 border-border-soft text-ink hover:bg-cream'
                      }`}
                    >
                      <ScaleSheetThumb
                        widthMm={thumbW}
                        heightMm={thumbH}
                        active={active}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold leading-tight truncate">
                          {entry.label}
                        </div>
                        <div className="text-[10px] opacity-80 font-mono tabular-nums truncate mt-0.5">
                          {subText}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Custom W x H inputs with Lock to square & 30-1500 mm hint */}
      {selection === 'custom' && (
        <div className="rounded-xl border border-border-soft bg-cream/55 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-ink">
              Custom dimensions
            </span>
            <span className="text-[10px] font-mono text-ink-muted">
              30 to 1500 mm
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="paper-custom-width"
                className="block text-[11px] text-ink-muted mb-1"
              >
                Width
              </label>
              <NumberField
                id="paper-custom-width"
                ariaLabel="Custom paper width"
                value={mmToDisplayUnit(customWidthMm, displayUnit)}
                min={unitMin}
                max={unitMax}
                step={unitStep}
                unit={unitLbl}
                validateRaw={(raw) => {
                  const res = validateCustomDimensionInput(raw, displayUnit);
                  return {
                    valid: res.valid,
                    value: res.valueMm,
                    error: res.error,
                  };
                }}
                onChange={(nextWidthMm) => {
                  onChangeCustomSize(
                    nextWidthMm,
                    isLockedSquare ? nextWidthMm : customHeightMm,
                  );
                }}
                inputClassName="flex-1 w-full"
              />
            </div>

            <div>
              <label
                htmlFor="paper-custom-height"
                className="block text-[11px] text-ink-muted mb-1"
              >
                Height
              </label>
              <NumberField
                id="paper-custom-height"
                ariaLabel="Custom paper height"
                value={mmToDisplayUnit(
                  isLockedSquare ? customWidthMm : customHeightMm,
                  displayUnit,
                )}
                min={unitMin}
                max={unitMax}
                step={unitStep}
                unit={unitLbl}
                disabled={isLockedSquare}
                validateRaw={(raw) => {
                  const res = validateCustomDimensionInput(raw, displayUnit);
                  return {
                    valid: res.valid,
                    value: res.valueMm,
                    error: res.error,
                  };
                }}
                onChange={(nextHeightMm) => {
                  onChangeCustomSize(customWidthMm, nextHeightMm);
                }}
                inputClassName="flex-1 w-full"
              />
            </div>
          </div>

          {onToggleLockSquare && (
            <button
              type="button"
              onClick={() => {
                const nextLocked = !isLockedSquare;
                onToggleLockSquare(nextLocked);
                if (nextLocked) {
                  onChangeCustomSize(customWidthMm, customWidthMm);
                }
              }}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                isLockedSquare
                  ? 'bg-lavender-soft border-lavender text-lavender-deep'
                  : 'bg-paper border-border-soft text-ink-muted hover:text-ink'
              }`}
            >
              {isLockedSquare ? (
                <Lock className="w-3 h-3" />
              ) : (
                <Unlock className="w-3 h-3" />
              )}
              Lock to square
            </button>
          )}
        </div>
      )}

      {/* Orientation Toggle (only for non-square sheets; square shows Square sheet) */}
      {resolvedPage.isSquare ? (
        <div className="rounded-lg border border-border-soft bg-cream/60 px-2.5 py-1.5 flex items-center justify-between text-xs">
          <span className="text-ink-muted font-medium">Orientation</span>
          <span className="font-semibold text-ink">Square sheet</span>
        </div>
      ) : (
        <div>
          <label className="block text-xs font-medium text-ink-muted mb-1.5">
            Orientation
          </label>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-cream border border-border-soft">
            <button
              type="button"
              onClick={() => {
                if (selection === 'custom' && customWidthMm > customHeightMm) {
                  onChangeCustomSize(customHeightMm, customWidthMm);
                }
                onChangeOrientation('portrait');
              }}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors ${
                resolvedPage.orientation === 'portrait'
                  ? 'bg-paper text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Portrait
            </button>
            <button
              type="button"
              onClick={() => {
                if (selection === 'custom' && customWidthMm < customHeightMm) {
                  onChangeCustomSize(customHeightMm, customWidthMm);
                }
                onChangeOrientation('landscape');
              }}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors ${
                resolvedPage.orientation === 'landscape'
                  ? 'bg-paper text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Landscape
            </button>
          </div>
        </div>
      )}

      {/* Dismissible size clamp notice */}
      {sizeNotice && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 flex items-start justify-between gap-2 text-[11px] text-amber-900"
        >
          <div className="flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
            <span>{sizeNotice}</span>
          </div>
          {onDismissNotice && (
            <button
              type="button"
              onClick={onDismissNotice}
              aria-label="Dismiss size adjustment notice"
              className="p-0.5 rounded hover:bg-black/5 shrink-0"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
