import {
  MM_PER_INCH,
  PAPER_SIZE_REGISTRY,
  PT_PER_INCH,
  PageSpec,
  formatDimensions,
  getPaperEntry,
  mmToPt,
  mmToPx as sharedMmToPx,
  resolvePage,
} from '../lib/paperSizes';
import {
  PaperConfig,
  PaperOrientation,
  PaperPreset,
  PaperPresetId,
} from './types';

export { MM_PER_INCH, PT_PER_INCH, mmToPt };
export const MM_TO_PT = PT_PER_INCH / MM_PER_INCH;

export const PAPER_PRESETS: readonly PaperPreset[] = PAPER_SIZE_REGISTRY.map(
  (entry) => ({
    id: entry.id,
    name: entry.label,
    subtitle:
      entry.id === 'custom'
        ? entry.note ?? '30 to 1500 mm'
        : formatDimensions(entry.widthMm, entry.heightMm, 'mm'),
    widthMm: entry.widthMm,
    heightMm: entry.heightMm,
    allowOrientation: !entry.isSquare && entry.id !== 'custom',
    isSquare: entry.isSquare,
  }),
);

export function getPaperPreset(id: PaperPresetId): PaperPreset {
  const found = PAPER_PRESETS.find((p) => p.id === id);
  if (found) return found;
  const entry = getPaperEntry(id);
  return {
    id: entry.id,
    name: entry.label,
    subtitle: formatDimensions(entry.widthMm, entry.heightMm, 'mm'),
    widthMm: entry.widthMm,
    heightMm: entry.heightMm,
    allowOrientation: !entry.isSquare && entry.id !== 'custom',
    isSquare: entry.isSquare,
  };
}

export function clampMm(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function resolveActivePaperSpec(paper: PaperConfig): PageSpec {
  return resolvePage(paper.preset, paper.orientation, {
    widthMm: paper.widthMm,
    heightMm: paper.heightMm,
  });
}

export function resolvePaperSizeMm(paper: PaperConfig): {
  widthMm: number;
  heightMm: number;
  effectiveMarginMm: number;
} {
  const spec = resolveActivePaperSpec(paper);
  const widthMm = spec.widthMm;
  const heightMm = spec.heightMm;

  const maxMargin = Math.max(0, Math.min(widthMm, heightMm) / 2 - 5);
  const effectiveMarginMm = paper.fullBleed
    ? 0
    : clampMm(paper.marginMm, 0, maxMargin);

  return {
    widthMm: roundMm(widthMm),
    heightMm: roundMm(heightMm),
    effectiveMarginMm: roundMm(effectiveMarginMm),
  };
}

export function getPresetDimensions(
  presetId: PaperPresetId,
  orientation: PaperOrientation,
): { widthMm: number; heightMm: number } {
  const spec = resolvePage(presetId, orientation);
  return { widthMm: spec.widthMm, heightMm: spec.heightMm };
}

export function roundMm(val: number): number {
  return Math.round(val * 10000) / 10000;
}

export function formatMm(mm: number): string {
  const rounded = Math.round(mm * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}` : `${rounded}`;
}

export function mmToPx(mm: number, dpi = 96): number {
  return sharedMmToPx(mm, dpi);
}
