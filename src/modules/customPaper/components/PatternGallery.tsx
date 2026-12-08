import { ChevronDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CLASSIC_PATTERN_CATEGORIES,
  MOTIF_DEFS_BY_CATEGORY,
  MOTIF_PACK_CATEGORIES,
  getPatternGenerator,
} from '../generators';
import { buildPaperSVG } from '../paperSvg';
import {
  MotifPackCategory,
  PageSpec,
  PaperConfig,
  PatternCategory,
} from '../types';

interface PatternGalleryProps {
  config: PaperConfig;
  onSelectCategory: (category: PatternCategory) => void;
  onSelectMotif: (category: MotifPackCategory, motifId: string) => void;
}

const THUMB_PAGE: PageSpec = {
  id: 'custom',
  widthMm: 96,
  heightMm: 68,
  orientation: 'portrait',
  isSquare: false,
  label: 'thumb',
};

function buildNineIconThumbnailSvg(
  symId: string,
  viewBox: { minX: number; minY: number; width: number; height: number },
  innerMarkup: string,
  background: string,
): string {
  // 3x3 arrangement of complete icons inside 90 x 90 viewBox (margins 7, gap 7, cell 20)
  const cellW = 20;
  const maxH = cellW * (viewBox.height / viewBox.width);
  const w = maxH <= cellW ? cellW : cellW * (viewBox.width / viewBox.height);
  const h = maxH <= cellW ? maxH : cellW;
  const vb = `${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`;

  const uses: string[] = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const cx = 7 + 10 + c * 27;
      const cy = 7 + 10 + r * 27;
      const x = Number((cx - w / 2).toFixed(2));
      const y = Number((cy - h / 2).toFixed(2));
      uses.push(
        `<use href="#${symId}" x="${x}" y="${y}" width="${Number(w.toFixed(2))}" height="${Number(h.toFixed(2))}" />`,
      );
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 90" style="width:100%;height:100%;display:block;">`,
    `  <defs><symbol id="${symId}" viewBox="${vb}">${innerMarkup}</symbol></defs>`,
    `  <rect x="0" y="0" width="90" height="90" fill="${background}" />`,
    `  ${uses.join('')}`,
    `</svg>`,
  ].join('');
}

export function PatternGallery({
  config,
  onSelectCategory,
  onSelectMotif,
}: PatternGalleryProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    celestial: true,
    fruitsFood: true,
    cuteAnimals: true,
    stationeryLove: true,
    geometricDecorative: true,
    classic: true,
  });

  const toggleGroup = (key: string) =>
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  // 3x3 repeating thumbnails for all 30 new motif pack items
  const motifThumbnails = useMemo(() => {
    const out: Record<string, string> = {};
    for (const cat of MOTIF_PACK_CATEGORIES) {
      const defs = MOTIF_DEFS_BY_CATEGORY[cat];
      const catColour = config.settingsByCategory[cat].colour;
      for (const def of defs) {
        const key = `${cat}:${def.id}`;
        const symId = `pp-gal-${cat}-${def.id}`;
        out[key] = buildNineIconThumbnailSvg(
          symId,
          def.viewBox,
          def.buildInner(catColour, config.background),
          config.background,
        );
      }
    }
    return out;
  }, [config.background, config.settingsByCategory]);

  // Thumbnails for classic categories (Lines, Checks, Bows, Butterflies, Geometric Shapes, Flowers)
  const classicThumbnails = useMemo(() => {
    const out: Record<string, string> = {};
    for (const cat of CLASSIC_PATTERN_CATEGORIES) {
      const thumbCfg: PaperConfig = { ...config, category: cat };
      const rawSvg = buildPaperSVG(thumbCfg, THUMB_PAGE);
      out[cat] = rawSvg
        .replace(/96x68/g, `thumb-${cat}`)
        .replace(
          /<svg([^>]*)>/,
          '<svg$1 style="width:100%;height:100%;display:block;">',
        );
    }
    return out;
  }, [config]);

  const isNoneSelected = config.category === 'none';

  return (
    <div className="space-y-3">
      {/* 1. None — Solid Colour (always first) */}
      <button
        type="button"
        aria-pressed={isNoneSelected}
        onClick={() => onSelectCategory('none')}
        className={`w-full rounded-xl border p-2 flex items-center gap-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-lavender ${
          isNoneSelected
            ? 'border-lavender bg-lavender-soft/60 ring-1 ring-lavender/50 shadow-xs'
            : 'border-border-soft bg-cream/40 hover:bg-cream hover:border-lavender/40'
        }`}
      >
        <span
          aria-hidden="true"
          className="w-10 h-10 rounded-lg border border-black/15 shrink-0 shadow-inner"
          style={{ backgroundColor: config.background }}
        />
        <div className="min-w-0 flex-1">
          <div
            className={`text-xs font-medium truncate ${
              isNoneSelected ? 'text-lavender-deep font-semibold' : 'text-ink'
            }`}
          >
            None — Solid Colour
          </div>
          <div className="text-[10px] text-ink-muted truncate">
            Plain printable sheet ({config.background})
          </div>
        </div>
      </button>

      {/* 2. Five New Motif Categories (30 motifs total, 6 per category) */}
      {MOTIF_PACK_CATEGORIES.map((cat) => {
        const gen = getPatternGenerator(cat);
        const defs = MOTIF_DEFS_BY_CATEGORY[cat];
        const isCatActive = config.category === cat;
        const activeMotifId = isCatActive
          ? config.settingsByCategory[cat].motif
          : null;
        const isOpen = openGroups[cat] ?? true;

        return (
          <div
            key={cat}
            className="rounded-xl border border-border-soft bg-cream/35 overflow-hidden"
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleGroup(cat)}
              className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-cream/80 transition-colors"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`text-xs font-semibold truncate ${
                    isCatActive ? 'text-lavender-deep' : 'text-ink'
                  }`}
                >
                  {gen.label}
                </span>
                <span className="text-[10px] font-mono tabular-nums text-ink-muted">
                  ({defs.length})
                </span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-ink-muted shrink-0 transition-transform ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isOpen && (
              <div className="px-2 pb-2 pt-0.5 grid grid-cols-3 gap-1.5">
                {defs.map((def) => {
                  const selected = isCatActive && activeMotifId === def.id;
                  const svgHtml = motifThumbnails[`${cat}:${def.id}`];
                  return (
                    <button
                      key={def.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onSelectMotif(cat, def.id)}
                      title={`${gen.label} — ${def.label}`}
                      className={`group rounded-lg border p-1 text-left transition-all focus-visible:outline-2 focus-visible:outline-lavender ${
                        selected
                          ? 'border-lavender bg-lavender-soft/65 ring-1 ring-lavender/50 shadow-xs'
                          : 'border-border-soft bg-paper hover:bg-cream hover:border-lavender/40'
                      }`}
                    >
                      <div
                        className="w-full aspect-square rounded-md overflow-hidden border border-black/10"
                        dangerouslySetInnerHTML={{ __html: svgHtml }}
                      />
                      <div
                        className={`mt-1 text-[10px] leading-tight font-medium truncate text-center ${
                          selected
                            ? 'text-lavender-deep font-semibold'
                            : 'text-ink'
                        }`}
                      >
                        {def.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      {/* 3. Classic Patterns (existing categories preserved) */}
      <div className="rounded-xl border border-border-soft bg-cream/35 overflow-hidden">
        <button
          type="button"
          aria-expanded={openGroups.classic}
          onClick={() => toggleGroup('classic')}
          className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-cream/80 transition-colors"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-ink truncate">
              Classic Patterns
            </span>
            <span className="text-[10px] font-mono tabular-nums text-ink-muted">
              ({CLASSIC_PATTERN_CATEGORIES.length})
            </span>
          </div>
          <ChevronDown
            className={`w-3.5 h-3.5 text-ink-muted shrink-0 transition-transform ${
              openGroups.classic ? 'rotate-180' : ''
            }`}
          />
        </button>

        {openGroups.classic && (
          <div className="px-2 pb-2 pt-0.5 grid grid-cols-2 gap-1.5">
            {CLASSIC_PATTERN_CATEGORIES.map((cat) => {
              const gen = getPatternGenerator(cat);
              const selected = config.category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectCategory(cat)}
                  className={`group rounded-lg border p-1.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-lavender ${
                    selected
                      ? 'border-lavender bg-lavender-soft/60 ring-1 ring-lavender/50 shadow-xs'
                      : 'border-border-soft bg-paper hover:bg-cream hover:border-lavender/40'
                  }`}
                >
                  <div
                    className="w-full aspect-[96/68] rounded-md overflow-hidden border border-black/10 bg-paper"
                    dangerouslySetInnerHTML={{ __html: classicThumbnails[cat] }}
                  />
                  <div
                    className={`mt-1 text-[11px] font-medium truncate px-0.5 ${
                      selected ? 'text-lavender-deep font-semibold' : 'text-ink'
                    }`}
                  >
                    {gen.label}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
