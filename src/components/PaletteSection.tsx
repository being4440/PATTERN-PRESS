import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  CustomPalette,
  PALETTE_MAX_COLOURS,
  PALETTE_MAX_NAME_LENGTH,
  PALETTE_MIN_COLOURS,
  PRESET_PALETTES,
  PresetPalette,
  buildLuminanceRankedColourMap,
  copyTextWithFallback,
  createCustomPalette,
  duplicateCustomPalette,
  exportPalettesToJson,
  formatPaletteCopyAll,
  importPalettesFromJson,
  loadCustomPalettes,
  nextDefaultPaletteName,
  normalizeHexInput,
  saveCustomPalettes,
  validatePaletteDraft,
} from '../core/colourEditor';
import { triggerBlobDownload } from '../core/exporter';
import { ColourMap, ColourToken, TileSource } from '../core/types';

interface PaletteSectionProps {
  originalSource: TileSource | null;
  extractedColours: readonly ColourToken[];
  colourMap: ColourMap;
  backgroundColor: string;
  onUpdatePaperBackground: (hex: string) => void;
  onSetColourMap: (colourMap: ColourMap) => void;
  onUpdateColourEntry: (originalHex: string, nextHex: string) => void;
  onResetColourMap: () => void;
}

export function PaletteSection({
  originalSource,
  extractedColours,
  colourMap,
  backgroundColor,
  onUpdatePaperBackground,
  onSetColourMap,
  onUpdateColourEntry,
  onResetColourMap,
}: PaletteSectionProps) {
  const [hexDrafts, setHexDrafts] = useState<Record<string, string>>({});
  const [expandedPaletteId, setExpandedPaletteId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [appliedNote, setAppliedNote] = useState<string | null>(null);

  // My palettes + localStorage persistence
  const [customPalettes, setCustomPalettes] = useState<CustomPalette[]>(() => {
    return loadCustomPalettes().palettes;
  });
  const [storageBlocked, setStorageBlocked] = useState<boolean>(() => {
    const initial = loadCustomPalettes();
    return initial.storageBlocked;
  });
  const [storageWarningDismissed, setStorageWarningDismissed] = useState(false);

  // Inline Create / Edit Palette Editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftSwatches, setDraftSwatches] = useState<string[]>([
    '#8771BC',
    '#C87992',
    '#FAF7F2',
  ]);
  const [showEditorErrors, setShowEditorErrors] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setHexDrafts({});
    if (Object.keys(colourMap).length === 0) {
      setAppliedNote(null);
    }
  }, [colourMap, originalSource]);

  useEffect(() => {
    setAppliedNote(null);
  }, [originalSource]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const persistPalettes = (next: CustomPalette[]) => {
    setCustomPalettes(next);
    const saved = saveCustomPalettes(next);
    if (saved.storageBlocked) {
      setStorageBlocked(true);
    }
  };

  const triggerCopy = async (text: string, key: string, toastLabel?: string) => {
    await copyTextWithFallback(text);
    setCopiedKey(key);
    setToastMsg(toastLabel ?? `${text} copied`);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey((cur) => (cur === key ? null : cur));
    }, 1500);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 1800);
  };

  const handleApplyPalette = (
    swatches: readonly string[],
  ) => {
    const mapped = buildLuminanceRankedColourMap(
      extractedColours.map((c) => c.original),
      swatches,
    );
    onSetColourMap(mapped);
    const dCount = extractedColours.length;
    const pCount = swatches.length;
    setAppliedNote(
      `Mapped ${dCount} design ${dCount === 1 ? 'colour' : 'colours'} to ${pCount} palette ${pCount === 1 ? 'colour' : 'colours'}.`,
    );
  };

  const getActiveDesignSwatches = (): string[] => {
    const unique: string[] = [];
    for (const tok of extractedColours) {
      const hex = (colourMap[tok.original] ?? tok.original).toUpperCase();
      if (!unique.includes(hex)) {
        unique.push(hex);
      }
      if (unique.length >= PALETTE_MAX_COLOURS) break;
    }
    return unique;
  };

  const openCreateEditor = (prefillFromDesign = false) => {
    setEditingId(null);
    setDraftName(nextDefaultPaletteName(customPalettes));
    if (prefillFromDesign && extractedColours.length > 0) {
      const designCols = getActiveDesignSwatches();
      setDraftSwatches(designCols.length >= 1 ? designCols : ['#8771BC', '#C87992']);
    } else {
      setDraftSwatches(['#8771BC', '#C87992', '#F3EFFA']);
    }
    setShowEditorErrors(false);
    setEditorOpen(true);
  };

  const openEditEditor = (palette: CustomPalette) => {
    setEditingId(palette.id);
    setDraftName(palette.name);
    setDraftSwatches([...palette.swatches]);
    setShowEditorErrors(false);
    setEditorOpen(true);
  };

  const validation = validatePaletteDraft(draftName, draftSwatches);

  const handleSaveEditor = () => {
    setShowEditorErrors(true);
    if (!validation.valid) return;

    if (editingId) {
      const next = customPalettes.map((p) =>
        p.id === editingId
          ? {
              ...p,
              name: validation.normalizedName,
              swatches: validation.normalizedSwatches,
            }
          : p,
      );
      persistPalettes(next);
      setExpandedPaletteId(editingId);
    } else {
      const created = createCustomPalette(
        validation.normalizedName,
        validation.normalizedSwatches,
      );
      persistPalettes([...customPalettes, created]);
      setExpandedPaletteId(created.id);
    }
    setEditorOpen(false);
    setEditingId(null);
    setShowEditorErrors(false);
  };

  const handleExportJson = () => {
    const json = exportPalettesToJson(customPalettes);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    triggerBlobDownload(blob, 'patternpress-palettes.json');
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const res = importPalettesFromJson(text, customPalettes);
      if (res.error) {
        setImportError(res.error);
        return;
      }
      persistPalettes(res.merged);
      setToastMsg(
        `Imported ${res.imported.length} ${res.imported.length === 1 ? 'palette' : 'palettes'}`,
      );
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2000);
    } catch {
      setImportError('Could not read the selected file.');
    }
  };

  if (originalSource?.kind === 'raster') {
    return (
      <p className="text-xs text-ink-muted leading-relaxed">
        Colour editing is available for SVG files only.
      </p>
    );
  }

  if (!originalSource) {
    return (
      <p className="text-xs text-ink-muted leading-relaxed">
        Upload an SVG file to extract and customise its colours.
      </p>
    );
  }

  const hasColourChanges = Object.keys(colourMap).length > 0;

  const renderExpandableCard = (
    palette: PresetPalette | CustomPalette,
    isCustom: boolean,
  ) => {
    const isExpanded = expandedPaletteId === palette.id;
    const copyAllKey = `all-${palette.id}`;

    return (
      <div
        key={palette.id}
        className={`rounded-xl border transition-colors ${
          isExpanded
            ? 'border-lavender/70 bg-paper shadow-xs'
            : 'border-border-soft bg-cream/45'
        }`}
      >
        {/* Card Header */}
        <div
          role="button"
          tabIndex={0}
          aria-expanded={isExpanded}
          onClick={() =>
            setExpandedPaletteId((cur) => (cur === palette.id ? null : palette.id))
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpandedPaletteId((cur) =>
                cur === palette.id ? null : palette.id,
              );
            }
          }}
          className="p-2 flex items-center justify-between gap-2 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-lavender rounded-xl"
        >
          <div className="min-w-0 flex items-center gap-1.5 flex-1">
            {isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-ink-muted shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
            )}
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-semibold text-ink truncate">
                {palette.name}
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                {palette.swatches.map((sw, idx) => (
                  <span
                    key={`${palette.id}-sw-${idx}`}
                    style={{ backgroundColor: sw }}
                    title={sw}
                    className="w-4 h-4 rounded-full border border-black/15"
                  />
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={extractedColours.length === 0}
            onClick={(e) => {
              e.stopPropagation();
              handleApplyPalette(palette.swatches);
            }}
            className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-lavender-soft text-lavender-deep hover:bg-lavender hover:text-white disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            Apply palette
          </button>
        </div>

        {/* Expanded Colour List & Actions */}
        {isExpanded && (
          <div className="px-2.5 pb-2.5 pt-2 border-t border-border-soft space-y-2">
            <div className="space-y-1">
              {palette.swatches.map((hex, idx) => {
                const rowKey = `${palette.id}-${idx}-${hex}`;
                const isCopied = copiedKey === rowKey;
                return (
                  <div
                    key={rowKey}
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-cream/60 border border-border-soft/70"
                  >
                    <button
                      type="button"
                      onClick={() => void triggerCopy(hex, rowKey, `${hex} copied`)}
                      title={`Copy ${hex}`}
                      className="flex items-center gap-2 min-w-0 text-left hover:text-lavender-deep transition-colors"
                    >
                      <span
                        style={{ backgroundColor: hex }}
                        title={hex}
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                      />
                      <span className="text-[11px] font-mono uppercase text-ink">
                        {hex}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void triggerCopy(hex, rowKey, `${hex} copied`)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border transition-colors shrink-0 ${
                        isCopied
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-paper border-border-soft text-ink-muted hover:text-ink hover:bg-cream'
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3 h-3" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  const allHex = formatPaletteCopyAll(palette.swatches);
                  void triggerCopy(allHex, copyAllKey, `${palette.name} HEX list copied`);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  copiedKey === copyAllKey
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-cream border-border-soft text-ink hover:bg-lavender-soft hover:text-lavender-deep'
                }`}
              >
                {copiedKey === copyAllKey ? (
                  <>
                    <Check className="w-3 h-3" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copy all
                  </>
                )}
              </button>

              {isCustom && (
                <>
                  <button
                    type="button"
                    onClick={() => openEditEditor(palette as CustomPalette)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-border-soft bg-paper hover:bg-cream text-ink transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const dup = duplicateCustomPalette(
                        palette as CustomPalette,
                        customPalettes,
                      );
                      persistPalettes([...customPalettes, dup]);
                      setExpandedPaletteId(dup.id);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-border-soft bg-paper hover:bg-cream text-ink transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    Duplicate
                  </button>

                  {confirmDeleteId === palette.id ? (
                    <div className="inline-flex items-center gap-1 ml-auto">
                      <button
                        type="button"
                        onClick={() => {
                          persistPalettes(
                            customPalettes.filter((p) => p.id !== palette.id),
                          );
                          setConfirmDeleteId(null);
                          if (expandedPaletteId === palette.id) {
                            setExpandedPaletteId(null);
                          }
                        }}
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-rose text-white hover:bg-rose-deep transition-colors"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded-lg text-[11px] font-medium border border-border-soft bg-paper text-ink-muted hover:text-ink"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(palette.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-border-soft bg-paper hover:bg-rose-soft text-ink-muted hover:text-rose-deep transition-colors ml-auto"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="rounded-xl border border-lavender/50 bg-lavender-soft/90 px-2.5 py-1.5 flex items-center gap-1.5 text-[11px] font-medium text-lavender-deep"
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{toastMsg}</span>
        </div>
      )}

      {/* Extracted SVG Colours */}
      {extractedColours.length === 0 ? (
        <p className="text-xs text-ink-muted">
          No replaceable fill or stroke colours were found in this SVG.
        </p>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">
              Artwork colours
            </span>
            <button
              type="button"
              disabled={!hasColourChanges}
              onClick={() => {
                setAppliedNote(null);
                onResetColourMap();
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-deep hover:underline disabled:opacity-40 disabled:no-underline"
            >
              <RotateCcw className="w-3 h-3" />
              Reset original colours
            </button>
          </div>

          <div className="space-y-1.5">
            {extractedColours.map((tok) => {
              const currentHex = (colourMap[tok.original] ?? tok.original).toUpperCase();
              const draftVal = hexDrafts[tok.original] ?? currentHex;

              return (
                <div
                  key={tok.original}
                  className="flex items-center gap-2 p-1.5 rounded-xl border border-border-soft bg-cream/50"
                >
                  <button
                    type="button"
                    title={`${currentHex} — click to copy`}
                    aria-label={`Copy colour ${currentHex}`}
                    onClick={() =>
                      void triggerCopy(
                        currentHex,
                        `design-${tok.original}`,
                        `${currentHex} copied`,
                      )
                    }
                    style={{ backgroundColor: currentHex }}
                    className="w-4 h-4 rounded-full border border-black/15 shrink-0 cursor-pointer hover:scale-110 transition-transform"
                  />
                  <input
                    type="color"
                    aria-label={`Replace ${tok.original}`}
                    value={currentHex}
                    onChange={(e) => {
                      const next = e.target.value.toUpperCase();
                      onUpdateColourEntry(tok.original, next);
                    }}
                    className="w-7 h-7 rounded-md border border-border-soft cursor-pointer bg-transparent p-0.5 shrink-0"
                  />
                  <input
                    type="text"
                    aria-label={`Hex code for ${tok.original}`}
                    value={draftVal}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setHexDrafts((d) => ({
                        ...d,
                        [tok.original]: raw,
                      }));
                      const norm = normalizeHexInput(raw);
                      if (norm) {
                        onUpdateColourEntry(tok.original, norm);
                      }
                    }}
                    onBlur={() => {
                      setHexDrafts((d) => {
                        const copy = { ...d };
                        delete copy[tok.original];
                        return copy;
                      });
                    }}
                    className="flex-1 min-w-0 px-2 py-1 rounded-md border border-border-soft bg-paper text-xs font-mono uppercase text-ink focus:outline-none focus:border-lavender"
                  />
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => openCreateEditor(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-border-soft bg-cream/70 hover:bg-lavender-soft text-ink hover:text-lavender-deep transition-colors"
          >
            <Save className="w-3 h-3" />
            Save current colours as palette
          </button>
        </div>
      )}

      {/* Background colour quick control */}
      <div className="pt-2 border-t border-border-soft">
        <label className="block text-xs font-medium text-ink-muted mb-1.5">
          Background colour
        </label>
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label="Pattern background colour"
            value={backgroundColor}
            onChange={(e) =>
              onUpdatePaperBackground(e.target.value.toUpperCase())
            }
            className="w-7 h-7 rounded-md border border-border-soft cursor-pointer bg-transparent p-0.5 shrink-0"
          />
          <input
            type="text"
            aria-label="Pattern background hex"
            value={backgroundColor}
            onChange={(e) => onUpdatePaperBackground(e.target.value)}
            className="flex-1 px-2 py-1 rounded-md border border-border-soft bg-cream/40 text-xs font-mono uppercase text-ink focus:outline-none focus:border-lavender"
          />
        </div>
      </div>

      {/* Applied Palette Mapping Summary */}
      {appliedNote && (
        <p className="text-[11px] font-medium text-lavender-deep bg-lavender-soft/60 border border-lavender/30 rounded-lg px-2.5 py-1.5">
          {appliedNote}
        </p>
      )}

      {/* My Palettes Section */}
      <div className="pt-2 border-t border-border-soft space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink">My palettes</span>
          <button
            type="button"
            onClick={() => openCreateEditor(false)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-rose text-white hover:bg-rose-deep transition-colors"
          >
            <Plus className="w-3 h-3" />
            Create palette
          </button>
        </div>

        {storageBlocked && !storageWarningDismissed && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-2 flex items-start justify-between gap-2 text-[11px] text-amber-900">
            <span>Palettes won't be saved after you close this tab.</span>
            <button
              type="button"
              onClick={() => setStorageWarningDismissed(true)}
              aria-label="Dismiss storage notice"
              className="p-0.5 rounded hover:bg-black/5 shrink-0"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Export / Import */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={customPalettes.length === 0}
            onClick={handleExportJson}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-border-soft bg-cream/60 hover:bg-cream text-ink disabled:opacity-40 transition-colors"
          >
            <Download className="w-3 h-3" />
            Export palettes
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-border-soft bg-cream/60 hover:bg-cream text-ink transition-colors"
          >
            <Upload className="w-3 h-3" />
            Import
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportJson(e)}
            className="hidden"
          />
        </div>

        {importError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-soft p-2 flex items-start gap-1.5 text-[11px] text-rose-deep"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{importError}</span>
          </div>
        )}

        {/* Inline Custom Palette Editor */}
        {editorOpen && (
          <div className="rounded-xl border border-lavender bg-cream/60 p-2.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">
                {editingId ? 'Edit palette' : 'Create custom palette'}
              </span>
              <button
                type="button"
                aria-label="Close palette editor"
                onClick={() => {
                  setEditorOpen(false);
                  setEditingId(null);
                }}
                className="p-0.5 rounded text-ink-muted hover:text-ink"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Name */}
            <div>
              <label
                htmlFor="custom-palette-name"
                className="block text-[11px] font-medium text-ink-muted mb-1"
              >
                Palette name (max 30 chars)
              </label>
              <input
                id="custom-palette-name"
                type="text"
                maxLength={PALETTE_MAX_NAME_LENGTH}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="My palette 1"
                className="w-full px-2.5 py-1.5 rounded-lg border border-border-soft bg-paper text-xs text-ink focus:outline-none focus:border-lavender"
              />
              {showEditorErrors && validation.nameError && (
                <p className="text-[11px] text-rose-deep mt-1">
                  {validation.nameError}
                </p>
              )}
            </div>

            {/* Use a preset as base + Import from current design */}
            <div className="space-y-1.5">
              <select
                aria-label="Use a preset as base"
                value=""
                onChange={(e) => {
                  const found = PRESET_PALETTES.find((p) => p.id === e.target.value);
                  if (found) {
                    setDraftSwatches([...found.swatches]);
                  }
                }}
                className="w-full px-2 py-1.5 rounded-lg border border-border-soft bg-paper text-[11px] text-ink focus:outline-none focus:border-lavender"
              >
                <option value="">Use a preset as base…</option>
                {PRESET_PALETTES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={extractedColours.length === 0}
                onClick={() => {
                  const designCols = getActiveDesignSwatches();
                  if (designCols.length > 0) {
                    setDraftSwatches(designCols);
                  }
                }}
                className="w-full px-2 py-1 rounded-lg border border-border-soft bg-paper hover:bg-lavender-soft text-[11px] font-medium text-ink hover:text-lavender-deep disabled:opacity-40 transition-colors"
              >
                Import from current design
              </button>
            </div>

            {/* Live Preview Strip */}
            <div className="h-5 rounded-lg border border-border-soft overflow-hidden flex">
              {draftSwatches.map((raw, idx) => {
                const norm = normalizeHexInput(raw);
                return (
                  <div
                    key={`strip-${idx}`}
                    style={{ backgroundColor: norm ?? '#E8E3DC' }}
                    title={norm ?? 'Invalid HEX'}
                    className="flex-1 h-full"
                  />
                );
              })}
            </div>

            {/* 2..8 Colour Slots */}
            <div className="space-y-1.5">
              {draftSwatches.map((raw, idx) => {
                const norm = normalizeHexInput(raw);
                const slotErr =
                  showEditorErrors || (raw.trim().length > 0 && !norm && raw !== '#')
                    ? validation.slotErrors[idx]
                    : undefined;
                return (
                  <div key={`slot-${idx}`} className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        aria-label={`Slot ${idx + 1} picker`}
                        value={norm ?? '#8771BC'}
                        onChange={(e) => {
                          const nextVal = e.target.value.toUpperCase();
                          setDraftSwatches((prev) =>
                            prev.map((v, i) => (i === idx ? nextVal : v)),
                          );
                        }}
                        className="w-7 h-7 rounded-md border border-border-soft cursor-pointer bg-transparent p-0.5 shrink-0"
                      />
                      <input
                        type="text"
                        aria-label={`Slot ${idx + 1} HEX`}
                        value={raw}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftSwatches((prev) =>
                            prev.map((v, i) => (i === idx ? val : v)),
                          );
                        }}
                        onBlur={() => {
                          const normalized = normalizeHexInput(raw);
                          if (normalized) {
                            setDraftSwatches((prev) =>
                              prev.map((v, i) => (i === idx ? normalized : v)),
                            );
                          }
                        }}
                        placeholder="#D85F78"
                        className="flex-1 min-w-0 px-2 py-1 rounded-md border border-border-soft bg-paper text-xs font-mono uppercase text-ink focus:outline-none focus:border-lavender"
                      />
                      <button
                        type="button"
                        aria-label={`Remove colour ${idx + 1}`}
                        disabled={draftSwatches.length <= PALETTE_MIN_COLOURS}
                        onClick={() =>
                          setDraftSwatches((prev) =>
                            prev.filter((_, i) => i !== idx),
                          )
                        }
                        className="p-1 rounded-md border border-border-soft bg-paper hover:bg-rose-soft text-ink-muted hover:text-rose-deep disabled:opacity-35 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {slotErr && (
                      <p className="text-[10px] text-rose-deep pl-8">{slotErr}</p>
                    )}
                  </div>
                );
              })}

              {showEditorErrors && validation.countError && (
                <p className="text-[11px] text-rose-deep">
                  {validation.countError}
                </p>
              )}

              <button
                type="button"
                disabled={draftSwatches.length >= PALETTE_MAX_COLOURS}
                onClick={() =>
                  setDraftSwatches((prev) =>
                    prev.length < PALETTE_MAX_COLOURS
                      ? [...prev, '#8771BC']
                      : prev,
                  )
                }
                className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-dashed border-border-soft bg-paper hover:bg-lavender-soft text-ink disabled:opacity-40 transition-colors"
              >
                <Plus className="w-3 h-3" />
                Add colour ({draftSwatches.length}/{PALETTE_MAX_COLOURS})
              </button>
            </div>

            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={handleSaveEditor}
                className="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-lavender text-white hover:bg-lavender-deep transition-colors"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditorOpen(false);
                  setEditingId(null);
                }}
                className="flex-1 py-1.5 rounded-lg text-xs font-medium border border-border-soft bg-paper hover:bg-cream text-ink transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Saved Custom Palettes List */}
        {customPalettes.length === 0 ? (
          <p className="text-[11px] text-ink-muted">
            No custom palettes yet. Click + Create palette or save your design's colours.
          </p>
        ) : (
          <div className="space-y-1.5">
            {customPalettes.map((palette) => renderExpandableCard(palette, true))}
          </div>
        )}
      </div>

      {/* Expandable Preset Palettes */}
      <div className="pt-2 border-t border-border-soft space-y-2">
        <div className="text-xs font-medium text-ink-muted">
          Preset palettes (mapped by luminance)
        </div>
        <div className="space-y-1.5">
          {PRESET_PALETTES.map((palette) => renderExpandableCard(palette, false))}
        </div>
      </div>
    </div>
  );
}
