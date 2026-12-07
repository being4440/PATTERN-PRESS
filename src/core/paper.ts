import { PaperConfig, PaperOrientation, PaperPreset, PaperPresetId } from './types';

export const MM_PER_INCH = 25.4;
export const PT_PER_INCH = 72;
export const MM_TO_PT = PT_PER_INCH / MM_PER_INCH;

export const PAPER_PRESETS: readonly PaperPreset[] = [
  {
    id: 'a4',
    name: 'A4',
    subtitle: '210 × 297 mm',
    widthMm: 210,
    heightMm: 297,
    allowOrientation: true,
  },
  {
    id: 'a5',
    name: 'A5',
    subtitle: '148 × 210 mm',
    widthMm: 148,
    heightMm: 210,
    allowOrientation: true,
  },
  {
    id: 'letter',
    name: 'US Letter',
    subtitle: '215.9 × 279.4 mm',
    widthMm: 215.9,
    heightMm: 279.4,
    allowOrientation: true,
  },
  {
    id: 'custom',
    name: 'Custom',
    subtitle: 'Custom mm',
    widthMm: 210,
    heightMm: 297,
    allowOrientation: false,
  },
];

export function getPaperPreset(id: PaperPresetId): PaperPreset {
  return PAPER_PRESETS.find((p) => p.id === id) ?? PAPER_PRESETS[0];
}

export function clampMm(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function resolvePaperSizeMm(paper: PaperConfig): {
  widthMm: number;
  heightMm: number;
  effectiveMarginMm: number;
} {
  let widthMm: number;
  let heightMm: number;

  if (paper.preset === 'custom') {
    widthMm = clampMm(paper.widthMm, 20, 1500);
    heightMm = clampMm(paper.heightMm, 20, 1500);
  } else {
    const preset = getPaperPreset(paper.preset);
    if (!preset.allowOrientation || paper.orientation === 'portrait') {
      widthMm = preset.widthMm;
      heightMm = preset.heightMm;
    } else {
      widthMm = preset.heightMm;
      heightMm = preset.widthMm;
    }
  }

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
  const preset = getPaperPreset(presetId);
  if (!preset.allowOrientation || orientation === 'portrait') {
    return { widthMm: preset.widthMm, heightMm: preset.heightMm };
  }
  return { widthMm: preset.heightMm, heightMm: preset.widthMm };
}

export function roundMm(val: number): number {
  return Math.round(val * 10000) / 10000;
}

export function formatMm(mm: number): string {
  const rounded = Math.round(mm * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}` : `${rounded}`;
}

export function mmToPx(mm: number, dpi = 96): number {
  return (mm * dpi) / MM_PER_INCH;
}

export function mmToPt(mm: number): number {
  return mm * MM_TO_PT;
}
