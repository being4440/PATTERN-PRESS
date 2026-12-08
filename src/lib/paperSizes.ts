export type PaperSizeGroup =
  | 'ISO A-series'
  | 'US'
  | 'Origami (square)'
  | 'Custom';

export type PaperSizeId =
  | 'a0'
  | 'a1'
  | 'a2'
  | 'a3'
  | 'a4'
  | 'a5'
  | 'a6'
  | 'letter'
  | 'legal'
  | 'tabloid'
  | 'origami6cm'
  | 'origami15cm'
  | 'origami21cm'
  | 'custom';

export type PaperOrientation = 'portrait' | 'landscape';
export type DisplayUnit = 'mm' | 'cm' | 'inch';
export type PrintLayoutMode = 'exact' | 'multi-up-a4';

export interface PaperRegistryEntry {
  id: PaperSizeId;
  label: string;
  group: PaperSizeGroup;
  widthMm: number;
  heightMm: number;
  isSquare: boolean;
  note?: string;
}

export interface PageSpec {
  id: PaperSizeId;
  label: string;
  widthMm: number;
  heightMm: number;
  orientation: PaperOrientation;
  isSquare: boolean;
}

export const CUSTOM_PAPER_MIN_MM = 30;
export const CUSTOM_PAPER_MAX_MM = 1500;
export const PDF_CROP_MARGIN_MM = 8;
export const MM_PER_INCH = 25.4;
export const PT_PER_INCH = 72;
export const TRUE_SIZE_PX_PER_MM = 96 / MM_PER_INCH;

export const PAPER_SIZE_GROUPS: readonly PaperSizeGroup[] = [
  'ISO A-series',
  'US',
  'Origami (square)',
  'Custom',
];

export const PAPER_SIZE_REGISTRY: readonly PaperRegistryEntry[] = [
  // ISO A-series
  {
    id: 'a0',
    label: 'A0',
    group: 'ISO A-series',
    widthMm: 841,
    heightMm: 1189,
    isSquare: false,
  },
  {
    id: 'a1',
    label: 'A1',
    group: 'ISO A-series',
    widthMm: 594,
    heightMm: 841,
    isSquare: false,
  },
  {
    id: 'a2',
    label: 'A2',
    group: 'ISO A-series',
    widthMm: 420,
    heightMm: 594,
    isSquare: false,
  },
  {
    id: 'a3',
    label: 'A3',
    group: 'ISO A-series',
    widthMm: 297,
    heightMm: 420,
    isSquare: false,
  },
  {
    id: 'a4',
    label: 'A4',
    group: 'ISO A-series',
    widthMm: 210,
    heightMm: 297,
    isSquare: false,
    note: 'Default',
  },
  {
    id: 'a5',
    label: 'A5',
    group: 'ISO A-series',
    widthMm: 148,
    heightMm: 210,
    isSquare: false,
  },
  {
    id: 'a6',
    label: 'A6',
    group: 'ISO A-series',
    widthMm: 105,
    heightMm: 148,
    isSquare: false,
  },
  // US
  {
    id: 'letter',
    label: 'Letter',
    group: 'US',
    widthMm: 215.9,
    heightMm: 279.4,
    isSquare: false,
  },
  {
    id: 'legal',
    label: 'Legal',
    group: 'US',
    widthMm: 215.9,
    heightMm: 355.6,
    isSquare: false,
  },
  {
    id: 'tabloid',
    label: 'Tabloid',
    group: 'US',
    widthMm: 279.4,
    heightMm: 431.8,
    isSquare: false,
  },
  // Origami (square)
  {
    id: 'origami6cm',
    label: 'Origami 6 × 6 cm',
    group: 'Origami (square)',
    widthMm: 60,
    heightMm: 60,
    isSquare: true,
    note: 'Miniature square',
  },
  {
    id: 'origami15cm',
    label: 'Origami 15 × 15 cm',
    group: 'Origami (square)',
    widthMm: 150,
    heightMm: 150,
    isSquare: true,
    note: 'Standard kami size',
  },
  {
    id: 'origami21cm',
    label: 'Origami 21 × 21 cm',
    group: 'Origami (square)',
    widthMm: 210,
    heightMm: 210,
    isSquare: true,
    note: 'Large square',
  },
  // Custom
  {
    id: 'custom',
    label: 'Custom',
    group: 'Custom',
    widthMm: 210,
    heightMm: 297,
    isSquare: false,
    note: '30 to 1500 mm',
  },
];

export function getPaperEntry(id: PaperSizeId): PaperRegistryEntry {
  return (
    PAPER_SIZE_REGISTRY.find((entry) => entry.id === id) ??
    PAPER_SIZE_REGISTRY.find((entry) => entry.id === 'a4')!
  );
}

export function round4Mm(val: number): number {
  return Math.round(val * 10000) / 10000;
}

export function clampCustomPaperMm(val: number): number {
  if (!Number.isFinite(val)) return CUSTOM_PAPER_MIN_MM;
  return round4Mm(
    Math.min(CUSTOM_PAPER_MAX_MM, Math.max(CUSTOM_PAPER_MIN_MM, val)),
  );
}

export function mmToPt(mm: number): number {
  return (mm * PT_PER_INCH) / MM_PER_INCH;
}

export function mmToPx(mm: number, dpi: number): number {
  return Math.round((mm / MM_PER_INCH) * dpi);
}

export function mmToDisplayUnit(mm: number, unit: DisplayUnit): number {
  switch (unit) {
    case 'cm':
      return mm / 10;
    case 'inch':
      return mm / MM_PER_INCH;
    case 'mm':
    default:
      return mm;
  }
}

export function displayUnitToMm(value: number, unit: DisplayUnit): number {
  switch (unit) {
    case 'cm':
      return value * 10;
    case 'inch':
      return value * MM_PER_INCH;
    case 'mm':
    default:
      return value;
  }
}

export function unitSuffix(unit: DisplayUnit): string {
  return unit === 'inch' ? 'in' : unit;
}

export function formatLengthInUnit(mm: number, unit: DisplayUnit): string {
  const val = mmToDisplayUnit(mm, unit);
  const decimals = unit === 'mm' ? 2 : 2;
  const rounded = Math.round(val * 10 ** decimals) / 10 ** decimals;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function formatDimensions(
  widthMm: number,
  heightMm: number,
  unit: DisplayUnit = 'mm',
): string {
  return `${formatLengthInUnit(widthMm, unit)} × ${formatLengthInUnit(heightMm, unit)} ${unitSuffix(unit)}`;
}

export function formatSize(
  spec: Pick<PageSpec, 'widthMm' | 'heightMm' | 'label' | 'orientation' | 'isSquare'>,
  unit: DisplayUnit = 'mm',
  includeMeta = false,
): string {
  const dims = formatDimensions(spec.widthMm, spec.heightMm, unit);
  if (!includeMeta) return dims;
  if (spec.isSquare) {
    return `${dims} · ${spec.label} · Square sheet`;
  }
  const orient = spec.orientation === 'landscape' ? 'Landscape' : 'Portrait';
  return `${dims} · ${spec.label} · ${orient}`;
}

export function formatEntryDualOptionLabel(entry: PaperRegistryEntry): string {
  if (entry.id === 'custom') {
    return `Custom (${entry.note ?? '30 to 1500 mm'})`;
  }
  if (entry.group === 'Origami (square)') {
    const cmW = formatLengthInUnit(entry.widthMm, 'cm');
    const cmH = formatLengthInUnit(entry.heightMm, 'cm');
    return `${cmW} × ${cmH} cm (${entry.widthMm} × ${entry.heightMm} mm)`;
  }
  return `${entry.label} · ${entry.widthMm} × ${entry.heightMm} mm`;
}

export function resolvePage(
  selection: PaperSizeId,
  orientation: PaperOrientation = 'portrait',
  custom?: { widthMm: number; heightMm: number },
): PageSpec {
  const entry = getPaperEntry(selection);

  if (selection === 'custom') {
    const rawW = clampCustomPaperMm(custom?.widthMm ?? 210);
    const rawH = clampCustomPaperMm(custom?.heightMm ?? 297);
    const isSquare = Math.abs(rawW - rawH) < 0.01;
    const effectiveOrientation: PaperOrientation = isSquare
      ? 'portrait'
      : rawW > rawH
        ? 'landscape'
        : 'portrait';

    return {
      id: 'custom',
      label: entry.label,
      widthMm: rawW,
      heightMm: rawH,
      orientation: effectiveOrientation,
      isSquare,
    };
  }

  if (entry.isSquare) {
    return {
      id: entry.id,
      label: entry.label,
      widthMm: entry.widthMm,
      heightMm: entry.heightMm,
      orientation: 'portrait',
      isSquare: true,
    };
  }

  const widthMm =
    orientation === 'landscape' ? entry.heightMm : entry.widthMm;
  const heightMm =
    orientation === 'landscape' ? entry.widthMm : entry.heightMm;

  return {
    id: entry.id,
    label: entry.label,
    widthMm,
    heightMm,
    orientation,
    isSquare: false,
  };
}

export function validateCustomDimensionInput(
  raw: string,
  unit: DisplayUnit = 'mm',
): {
  valid: boolean;
  valueMm: number | null;
  error: string | null;
} {
  const trimmed = raw.trim();
  const minInUnit = formatLengthInUnit(CUSTOM_PAPER_MIN_MM, unit);
  const maxInUnit = formatLengthInUnit(CUSTOM_PAPER_MAX_MM, unit);
  const suffix = unitSuffix(unit);
  const rangeMsg = `Enter ${minInUnit} to ${maxInUnit} ${suffix} (30 to 1500 mm)`;

  if (!trimmed || !/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return { valid: false, valueMm: null, error: rangeMsg };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) {
    return { valid: false, valueMm: null, error: rangeMsg };
  }
  const mm = round4Mm(displayUnitToMm(num, unit));
  if (mm < CUSTOM_PAPER_MIN_MM - 1e-4 || mm > CUSTOM_PAPER_MAX_MM + 1e-4) {
    return { valid: false, valueMm: null, error: rangeMsg };
  }
  return {
    valid: true,
    valueMm: clampCustomPaperMm(mm),
    error: null,
  };
}

export function getShorterSideMm(
  page: Pick<PageSpec, 'widthMm' | 'heightMm'>,
): number {
  return Math.min(page.widthMm, page.heightMm);
}

export function getMaxMotifOrTileSizeMm(
  page: Pick<PageSpec, 'widthMm' | 'heightMm'>,
): number {
  const maxAllowed = getShorterSideMm(page) * 0.5;
  return Math.max(1, Math.floor(maxAllowed * 100) / 100);
}

export function clampSizeToPaperLimit(
  requestedMm: number,
  page: Pick<PageSpec, 'widthMm' | 'heightMm'>,
): {
  valueMm: number;
  clamped: boolean;
  maxAllowedMm: number;
} {
  const maxAllowedMm = getMaxMotifOrTileSizeMm(page);
  if (requestedMm <= maxAllowedMm + 1e-6) {
    return {
      valueMm: requestedMm,
      clamped: false,
      maxAllowedMm,
    };
  }
  return {
    valueMm: maxAllowedMm,
    clamped: true,
    maxAllowedMm,
  };
}

/**
 * Scales edge safe margin proportionally with sheet size (floor 3 mm, cap 20 mm).
 * Returns exact 6 mm on A4 portrait so existing A4 output remains byte-identical.
 */
export function computeRecommendedSafeMarginMm(page: PageSpec): number {
  if (page.id === 'a4') return 6;
  const shorter = getShorterSideMm(page);
  const scaled = Math.min(20, Math.max(3, 0.06 * shorter));
  return Math.round(scaled * 10) / 10;
}

export function getMaxAllowedSafeMarginMm(
  page: Pick<PageSpec, 'widthMm' | 'heightMm'>,
): number {
  const quarter = getShorterSideMm(page) * 0.249;
  return Math.max(3, Math.min(20, Math.floor(quarter * 10) / 10));
}

export const MAX_PNG_PIXELS = 100_000_000;
export const MAX_PNG_SIDE_PX = 16_000;

export interface SafePngExportPlan {
  requestedDpi: 150 | 300 | 600;
  effectiveDpi: 150 | 300 | 600;
  widthPx: number;
  heightPx: number;
  wasLowered: boolean;
  notice: string | null;
  recommendVector: boolean;
}

export function computeSafePngExportPlan(
  page: Pick<PageSpec, 'label' | 'widthMm' | 'heightMm'>,
  requestedDpi: 150 | 300 | 600,
): SafePngExportPlan {
  const candidates: Array<150 | 300 | 600> =
    requestedDpi === 600
      ? [600, 300, 150]
      : requestedDpi === 300
        ? [300, 150]
        : [150];

  const isWithinCap = (w: number, h: number) =>
    w <= MAX_PNG_SIDE_PX && h <= MAX_PNG_SIDE_PX && w * h <= MAX_PNG_PIXELS;

  for (const dpi of candidates) {
    const w = Math.max(1, mmToPx(page.widthMm, dpi));
    const h = Math.max(1, mmToPx(page.heightMm, dpi));
    if (isWithinCap(w, h)) {
      const wasLowered = dpi !== requestedDpi;
      const recommendVector =
        wasLowered ||
        Math.max(page.widthMm, page.heightMm) >= 590;
      return {
        requestedDpi,
        effectiveDpi: dpi,
        widthPx: w,
        heightPx: h,
        wasLowered,
        recommendVector,
        notice: wasLowered
          ? `${page.label} at ${requestedDpi} DPI (${mmToPx(page.widthMm, requestedDpi)} × ${mmToPx(page.heightMm, requestedDpi)} px) exceeds browser canvas limits; exporting at ${dpi} DPI instead. Vector PDF or SVG is recommended for poster sizes.`
          : null,
      };
    }
  }

  // Fallback if even 150 DPI on custom 1500mm sheet exceeds 16k px
  const rawW = Math.max(1, mmToPx(page.widthMm, 150));
  const rawH = Math.max(1, mmToPx(page.heightMm, 150));
  const scale = Math.min(
    MAX_PNG_SIDE_PX / rawW,
    MAX_PNG_SIDE_PX / rawH,
    Math.sqrt(MAX_PNG_PIXELS / (rawW * rawH)),
  );
  const widthPx = Math.max(1, Math.floor(rawW * scale));
  const heightPx = Math.max(1, Math.floor(rawH * scale));
  return {
    requestedDpi,
    effectiveDpi: 150,
    widthPx,
    heightPx,
    wasLowered: true,
    recommendVector: true,
    notice: `${page.label} at ${requestedDpi} DPI is too large for the browser; raster scaled safely to ${widthPx} × ${heightPx} px. Vector PDF or SVG is recommended for poster sizes.`,
  };
}

export interface MultiUpA4Plan {
  eligible: boolean;
  cols: number;
  rows: number;
  count: number;
  rotatedOnA4: boolean;
  cellWidthMm: number;
  cellHeightMm: number;
  gapMm: number;
  startXMm: number;
  startYMm: number;
  a4WidthMm: number;
  a4HeightMm: number;
  summaryText: string;
}

export function computeMultiUpA4Plan(
  page: Pick<PageSpec, 'id' | 'label' | 'widthMm' | 'heightMm' | 'isSquare'>,
  gapMm = 5,
  outerMarginMm = 5,
): MultiUpA4Plan {
  const a4W = 210;
  const a4H = 297;
  const usableW = a4W - 2 * outerMarginMm;
  const usableH = a4H - 2 * outerMarginMm;

  const isSmallerThanA4 =
    page.id !== 'a4' &&
    Math.min(page.widthMm, page.heightMm) <= a4W - 1 &&
    Math.max(page.widthMm, page.heightMm) <= a4H - 1 &&
    page.widthMm * page.heightMm < a4W * a4H - 10;

  if (!isSmallerThanA4) {
    return {
      eligible: false,
      cols: 1,
      rows: 1,
      count: 1,
      rotatedOnA4: false,
      cellWidthMm: page.widthMm,
      cellHeightMm: page.heightMm,
      gapMm,
      startXMm: 0,
      startYMm: 0,
      a4WidthMm: a4W,
      a4HeightMm: a4H,
      summaryText: '',
    };
  }

  const fitCols = (w: number, avail: number) =>
    w <= avail ? Math.max(1, Math.floor((avail + gapMm + 1e-6) / (w + gapMm))) : 0;

  const normCols = fitCols(page.widthMm, usableW);
  const normRows = fitCols(page.heightMm, usableH);
  const normCount = normCols * normRows;

  const rotCols = page.isSquare ? normCols : fitCols(page.heightMm, usableW);
  const rotRows = page.isSquare ? normRows : fitCols(page.widthMm, usableH);
  const rotCount = rotCols * rotRows;

  const useRotated = !page.isSquare && rotCount > normCount;
  const cols = useRotated ? rotCols : normCols;
  const rows = useRotated ? rotRows : normRows;
  const count = cols * rows;
  const cellW = useRotated ? page.heightMm : page.widthMm;
  const cellH = useRotated ? page.widthMm : page.heightMm;

  if (count < 1) {
    return {
      eligible: false,
      cols: 1,
      rows: 1,
      count: 1,
      rotatedOnA4: false,
      cellWidthMm: page.widthMm,
      cellHeightMm: page.heightMm,
      gapMm,
      startXMm: 0,
      startYMm: 0,
      a4WidthMm: a4W,
      a4HeightMm: a4H,
      summaryText: '',
    };
  }

  const blockW = cols * cellW + (cols - 1) * gapMm;
  const blockH = rows * cellH + (rows - 1) * gapMm;
  const startXMm = round4Mm((a4W - blockW) / 2);
  const startYMm = round4Mm((a4H - blockH) / 2);

  const shortName = page.isSquare
    ? page.label.replace(/^Origami\s+/i, '')
    : page.label;
  const summaryText = `${count} ${count === 1 ? 'sheet' : 'sheets'} of ${shortName} per A4 page (${cols} × ${rows})`;

  return {
    eligible: true,
    cols,
    rows,
    count,
    rotatedOnA4: useRotated,
    cellWidthMm: cellW,
    cellHeightMm: cellH,
    gapMm,
    startXMm,
    startYMm,
    a4WidthMm: a4W,
    a4HeightMm: a4H,
    summaryText,
  };
}

function buildCornerCropMarkLines(
  x: number,
  y: number,
  w: number,
  h: number,
  offset = 1.5,
  len = 4.5,
): string[] {
  const x2 = round4Mm(x + w);
  const y2 = round4Mm(y + h);
  const xr = round4Mm(x - offset);
  const xrl = round4Mm(x - offset - len);
  const x2r = round4Mm(x2 + offset);
  const x2rl = round4Mm(x2 + offset + len);
  const yt = round4Mm(y - offset);
  const ytl = round4Mm(y - offset - len);
  const yb = round4Mm(y2 + offset);
  const ybl = round4Mm(y2 + offset + len);

  return [
    // Top-left
    `<line x1="${xrl}" y1="${y}" x2="${xr}" y2="${y}" />`,
    `<line x1="${x}" y1="${ytl}" x2="${x}" y2="${yt}" />`,
    // Top-right
    `<line x1="${x2r}" y1="${y}" x2="${x2rl}" y2="${y}" />`,
    `<line x1="${x2}" y1="${ytl}" x2="${x2}" y2="${yt}" />`,
    // Bottom-left
    `<line x1="${xrl}" y1="${y2}" x2="${xr}" y2="${y2}" />`,
    `<line x1="${x}" y1="${yb}" x2="${x}" y2="${ybl}" />`,
    // Bottom-right
    `<line x1="${x2r}" y1="${y2}" x2="${x2rl}" y2="${y2}" />`,
    `<line x1="${x2}" y1="${yb}" x2="${x2}" y2="${ybl}" />`,
  ];
}

export function extractSvgParts(svgString: string): {
  defs: string;
  innerBody: string;
} {
  const innerMatch = svgString.match(/<svg[^>]*>([\s\S]*)<\/svg>/);
  const rawInner = innerMatch ? innerMatch[1] : '';
  const defsMatch = rawInner.match(/<defs>([\s\S]*?)<\/defs>/);
  const defs = defsMatch ? defsMatch[1] : '';
  const innerBody = rawInner.replace(/<defs>[\s\S]*?<\/defs>/, '').trim();
  return { defs, innerBody };
}

/**
 * Wraps an existing single-sheet SVG in an expanded sheet (+8 mm each side)
 * with crisp corner crop marks outside the artwork for printing/trimming.
 */
export function addCropMarksToSvg(
  singleSheetSvg: string,
  widthMm: number,
  heightMm: number,
  marginMm = PDF_CROP_MARGIN_MM,
): string {
  const { defs, innerBody } = extractSvgParts(singleSheetSvg);
  const totalW = round4Mm(widthMm + marginMm * 2);
  const totalH = round4Mm(heightMm + marginMm * 2);
  const cropLines = buildCornerCropMarkLines(
    marginMm,
    marginMm,
    widthMm,
    heightMm,
    1.5,
    marginMm - 2.5,
  );

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}mm" height="${totalH}mm" viewBox="0 0 ${totalW} ${totalH}">`,
    `  <defs>\n${defs}\n    <clipPath id="pp-crop-sheet-clip"><rect x="0" y="0" width="${widthMm}" height="${heightMm}" /></clipPath>\n  </defs>`,
    `  <rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#FFFFFF" />`,
    `  <g transform="translate(${marginMm} ${marginMm})" clip-path="url(#pp-crop-sheet-clip)">`,
    innerBody,
    `  </g>`,
    `  <g id="crop-marks" stroke="#262027" stroke-width="0.25" fill="none">\n    ${cropLines.join('\n    ')}\n  </g>`,
    `</svg>`,
  ].join('\n');
}

/**
 * Tiles a single-sheet SVG onto a printable A4 (210 x 297 mm) page with 5 mm gaps
 * and thin trim crop marks, reusing the sheet via <symbol> + <use>.
 */
export function buildMultiUpA4SVG(
  singleSheetSvg: string,
  page: PageSpec,
  plan: MultiUpA4Plan,
): string {
  const { defs, innerBody } = extractSvgParts(singleSheetSvg);
  const w = page.widthMm;
  const h = page.heightMm;

  const uses: string[] = [];
  const marks: string[] = [];

  for (let r = 0; r < plan.rows; r += 1) {
    for (let c = 0; c < plan.cols; c += 1) {
      const x = round4Mm(plan.startXMm + c * (plan.cellWidthMm + plan.gapMm));
      const y = round4Mm(plan.startYMm + r * (plan.cellHeightMm + plan.gapMm));

      if (plan.rotatedOnA4) {
        const cx = round4Mm(x + plan.cellWidthMm / 2);
        const cy = round4Mm(y + plan.cellHeightMm / 2);
        uses.push(
          `    <use href="#pp-multiup-sheet" x="${round4Mm(-w / 2)}" y="${round4Mm(-h / 2)}" width="${w}" height="${h}" transform="translate(${cx} ${cy}) rotate(90)" />`,
        );
      } else {
        uses.push(
          `    <use href="#pp-multiup-sheet" x="${x}" y="${y}" width="${w}" height="${h}" />`,
        );
      }

      marks.push(
        ...buildCornerCropMarkLines(x, y, plan.cellWidthMm, plan.cellHeightMm, 0.8, 2.5),
      );
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">`,
    `  <defs>`,
    defs,
    `    <symbol id="pp-multiup-sheet" viewBox="0 0 ${w} ${h}">`,
    innerBody,
    `    </symbol>`,
    `  </defs>`,
    `  <rect x="0" y="0" width="210" height="297" fill="#FFFFFF" />`,
    `  <g id="multiup-sheets">\n${uses.join('\n')}\n  </g>`,
    `  <g id="multiup-crop-marks" stroke="#262027" stroke-width="0.2" opacity="0.75" fill="none">\n    ${marks.join('\n    ')}\n  </g>`,
    `</svg>`,
  ].join('\n');
}
