import { jsPDF } from 'jspdf';
import 'svg2pdf.js';
import { buildLayoutSVG } from './layoutEngine';
import { formatMm, mmToPt, mmToPx } from './paper';
import { LayoutModel, PatternConfig, TileSource } from './types';

export const EXPORTS_ENABLED = true;

export type PngDpi = 150 | 300 | 600;

const MAX_CANVAS_DIM = 8192;
const MAX_CANVAS_PIXELS = 48_000_000;

export interface ExportResult {
  blob: Blob;
  filename: string;
  warnings: string[];
  meta?: {
    widthPx?: number;
    heightPx?: number;
    pageWidthPt?: number;
    pageHeightPt?: number;
  };
}

export function scanUnvectorisableFeatures(svgString: string): string[] {
  const detected: string[] = [];
  if (/<filter[\s>]/i.test(svgString) || /\bfilter\s*[:=]/i.test(svgString)) {
    detected.push('SVG filters (<filter> / filter attribute)');
  }
  if (/<mask[\s>]/i.test(svgString) || /\bmask\s*[:=]/i.test(svgString)) {
    detected.push('SVG masks (<mask> / mask attribute)');
  }
  if (/mix-blend-mode\s*:/i.test(svgString) || /isolation\s*:\s*isolate/i.test(svgString)) {
    detected.push('CSS blend modes (mix-blend-mode)');
  }
  return detected;
}

export function computeEffectiveRasterDpi(
  layoutModel: LayoutModel,
  source: TileSource | null,
): number | null {
  if (!source || source.kind !== 'raster') return null;
  const firstSection = layoutModel.sections[0];
  if (!firstSection || firstSection.tileWidthMm <= 0) return null;
  const tileInches = firstSection.tileWidthMm / 25.4;
  return source.width / tileInches;
}

export function getLowDpiWarning(
  layoutModel: LayoutModel,
  source: TileSource | null,
): string | null {
  const dpi = computeEffectiveRasterDpi(layoutModel, source);
  if (dpi === null || dpi >= 150) return null;
  const tileW = layoutModel.sections[0]?.tileWidthMm ?? 35;
  return `Low resolution warning: raster source is ~${Math.round(dpi)} DPI at ${formatMm(tileW)} mm tile width (150+ DPI recommended for print).`;
}

function buildExportFilename(
  source: TileSource | null,
  ext: 'svg' | 'pdf' | 'png',
  dpi?: PngDpi,
): string {
  const base = source?.filename
    ? source.filename.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-')
    : 'patternpress-sheet';
  return dpi ? `${base}-${dpi}dpi.${ext}` : `${base}-sheet.${ext}`;
}

export function buildExportSVGString(
  layoutModel: LayoutModel,
  source: TileSource | null,
  config: PatternConfig,
): string {
  return buildLayoutSVG(layoutModel, source, config.colourMap, {
    includeGuides: config.includeGuidesInExport,
    showRepeatBoundaries: false,
  });
}

export function exportLayoutToSVG(
  layoutModel: LayoutModel,
  source: TileSource | null,
  config: PatternConfig,
): ExportResult {
  const svgString = buildExportSVGString(layoutModel, source, config);
  const warnings: string[] = [];
  const lowDpi = getLowDpiWarning(layoutModel, source);
  if (lowDpi) warnings.push(lowDpi);

  return {
    blob: new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' }),
    filename: buildExportFilename(source, 'svg'),
    warnings,
  };
}

export async function exportLayoutToPDF(
  layoutModel: LayoutModel,
  source: TileSource | null,
  config: PatternConfig,
): Promise<ExportResult> {
  const svgString = buildExportSVGString(layoutModel, source, config);
  const warnings: string[] = [];

  const unvectorisable = scanUnvectorisableFeatures(svgString);
  if (unvectorisable.length > 0) {
    warnings.push(
      `PDF vector export warning — these SVG features may not vectorise cleanly: ${unvectorisable.join(', ')}.`,
    );
  }
  const lowDpi = getLowDpiWarning(layoutModel, source);
  if (lowDpi) warnings.push(lowDpi);

  const ptW = Number(mmToPt(layoutModel.pageWidthMm).toFixed(2));
  const ptH = Number(mmToPt(layoutModel.pageHeightMm).toFixed(2));

  const pdf = new jsPDF({
    orientation: ptW > ptH ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [ptW, ptH],
    compress: true,
  });

  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const svgEl = doc.documentElement as unknown as SVGSVGElement;
  if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
    throw new Error('Failed to parse generated layout SVG for PDF export.');
  }

  // Mount temporarily off-screen so CSS rules inside <style> resolve cleanly
  const host = document.createElement('div');
  host.style.cssText =
    'position:fixed;left:-99999px;top:-99999px;visibility:hidden;pointer-events:none;';
  host.appendChild(svgEl);
  document.body.appendChild(host);

  try {
    await pdf.svg(svgEl, {
      x: 0,
      y: 0,
      width: ptW,
      height: ptH,
    });
  } finally {
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }

  return {
    blob: pdf.output('blob'),
    filename: buildExportFilename(source, 'pdf'),
    warnings,
    meta: {
      pageWidthPt: Number(pdf.internal.pageSize.getWidth().toFixed(2)),
      pageHeightPt: Number(pdf.internal.pageSize.getHeight().toFixed(2)),
    },
  };
}

export async function exportLayoutToPNG(
  layoutModel: LayoutModel,
  source: TileSource | null,
  config: PatternConfig,
  dpi: PngDpi = 300,
): Promise<ExportResult> {
  const svgString = buildExportSVGString(layoutModel, source, config);
  const warnings: string[] = [];

  const lowDpi = getLowDpiWarning(layoutModel, source);
  if (lowDpi) warnings.push(lowDpi);

  const rawW = Math.max(1, Math.round(mmToPx(layoutModel.pageWidthMm, dpi)));
  const rawH = Math.max(1, Math.round(mmToPx(layoutModel.pageHeightMm, dpi)));

  const scaleDim = Math.min(1, MAX_CANVAS_DIM / rawW, MAX_CANVAS_DIM / rawH);
  const scaleArea = Math.min(1, Math.sqrt(MAX_CANVAS_PIXELS / (rawW * rawH)));
  const capScale = Math.min(scaleDim, scaleArea);

  const widthPx = Math.max(1, Math.round(rawW * capScale));
  const heightPx = Math.max(1, Math.round(rawH * capScale));

  if (capScale < 1) {
    warnings.push(
      `Canvas size capped to ${widthPx} × ${heightPx} px (from ${rawW} × ${rawH} px) to stay within browser memory limits.`,
    );
  }

  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error('Could not rasterize SVG layout for PNG export.'));
      image.src = url;
    });

    if (typeof img.decode === 'function') {
      try {
        await img.decode();
      } catch {
        // Ignore decode rejection if already loaded
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not allocate 2D canvas context for PNG export.');
    }

    ctx.fillStyle = layoutModel.backgroundColor || '#FFFFFF';
    ctx.fillRect(0, 0, widthPx, heightPx);
    ctx.drawImage(img, 0, 0, widthPx, heightPx);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('PNG encoding failed.'))),
        'image/png',
      );
    });

    return {
      blob: pngBlob,
      filename: buildExportFilename(source, 'png', dpi),
      warnings,
      meta: { widthPx, heightPx },
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
