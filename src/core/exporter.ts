import { jsPDF } from 'jspdf';
import 'svg2pdf.js';
import {
  PDF_CROP_MARGIN_MM,
  PrintLayoutMode,
  addCropMarksToSvg,
  buildMultiUpA4SVG,
  computeMultiUpA4Plan,
  computeSafePngExportPlan,
  round4Mm,
} from '../lib/paperSizes';
import { buildLayoutSVG } from './layoutEngine';
import { formatMm, mmToPt, resolveActivePaperSpec } from './paper';
import { LayoutModel, PatternConfig, TileSource } from './types';

export const EXPORTS_ENABLED = true;

export type PngDpi = 150 | 300 | 600;

export interface PatternExportOptions {
  cropMarks?: boolean;
  printLayoutMode?: PrintLayoutMode;
  date?: Date;
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  warnings: string[];
  meta?: {
    widthPx?: number;
    heightPx?: number;
    pageWidthPt?: number;
    pageHeightPt?: number;
    effectiveDpi?: PngDpi;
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

export function formatPatternDateStamp(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function buildPatternExportFilename(
  paperId: string,
  ext: 'svg' | 'pdf' | 'png',
  options?: { dpi?: PngDpi; suffix?: string; date?: Date },
): string {
  const cleanPaper = paperId.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const stamp = formatPatternDateStamp(options?.date);
  const suffix = options?.suffix ? `-${options.suffix}` : '';
  const dpiPart = options?.dpi ? `-${options.dpi}dpi` : '';
  return `pattern-${cleanPaper}${suffix}-${stamp}${dpiPart}.${ext}`;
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

function resolvePatternExportDoc(
  layoutModel: LayoutModel,
  source: TileSource | null,
  config: PatternConfig,
  options: PatternExportOptions = {},
) {
  const baseSpec = resolveActivePaperSpec(config.paper);
  const singleSvg = buildExportSVGString(layoutModel, source, config);
  const multiUp =
    options.printLayoutMode === 'multi-up-a4'
      ? computeMultiUpA4Plan(baseSpec)
      : null;

  if (multiUp?.eligible) {
    return {
      baseSpec,
      exportSpec: {
        ...baseSpec,
        id: 'a4' as const,
        label: `A4 (${multiUp.summaryText})`,
        widthMm: 210,
        heightMm: 297,
        orientation: 'portrait' as const,
        isSquare: false,
      },
      svgString: buildMultiUpA4SVG(singleSvg, baseSpec, multiUp),
      isMultiUp: true,
      addCrop: false,
      singleSvg,
    };
  }

  if (options.cropMarks) {
    const totalW = round4Mm(layoutModel.pageWidthMm + PDF_CROP_MARGIN_MM * 2);
    const totalH = round4Mm(layoutModel.pageHeightMm + PDF_CROP_MARGIN_MM * 2);
    return {
      baseSpec,
      exportSpec: {
        ...baseSpec,
        widthMm: totalW,
        heightMm: totalH,
        orientation: totalW > totalH ? ('landscape' as const) : ('portrait' as const),
      },
      svgString: addCropMarksToSvg(
        singleSvg,
        layoutModel.pageWidthMm,
        layoutModel.pageHeightMm,
        PDF_CROP_MARGIN_MM,
      ),
      isMultiUp: false,
      addCrop: true,
      singleSvg,
    };
  }

  return {
    baseSpec,
    exportSpec: baseSpec,
    svgString: singleSvg,
    isMultiUp: false,
    addCrop: false,
    singleSvg,
  };
}

export function exportLayoutToSVG(
  layoutModel: LayoutModel,
  source: TileSource | null,
  config: PatternConfig,
  options: PatternExportOptions = {},
): ExportResult {
  const doc = resolvePatternExportDoc(layoutModel, source, config, options);
  const warnings: string[] = [];
  const lowDpi = getLowDpiWarning(layoutModel, source);
  if (lowDpi) warnings.push(lowDpi);

  return {
    blob: new Blob([doc.svgString], { type: 'image/svg+xml;charset=utf-8' }),
    filename: buildPatternExportFilename(doc.baseSpec.id, 'svg', {
      date: options.date,
      suffix: doc.isMultiUp ? 'a4-multiup' : undefined,
    }),
    warnings,
    meta: {
      pageWidthPt: Number(mmToPt(doc.exportSpec.widthMm).toFixed(2)),
      pageHeightPt: Number(mmToPt(doc.exportSpec.heightMm).toFixed(2)),
    },
  };
}

export async function exportLayoutToPDF(
  layoutModel: LayoutModel,
  source: TileSource | null,
  config: PatternConfig,
  options: PatternExportOptions = {},
): Promise<ExportResult> {
  const docSpec = resolvePatternExportDoc(layoutModel, source, config, options);
  const warnings: string[] = [];

  const svgForPdf = docSpec.isMultiUp ? docSpec.svgString : docSpec.singleSvg;
  const unvectorisable = scanUnvectorisableFeatures(svgForPdf);
  if (unvectorisable.length > 0) {
    warnings.push(
      `PDF vector export warning — these SVG features may not vectorise cleanly: ${unvectorisable.join(', ')}.`,
    );
  }
  const lowDpi = getLowDpiWarning(layoutModel, source);
  if (lowDpi) warnings.push(lowDpi);

  const cropPad = docSpec.addCrop ? PDF_CROP_MARGIN_MM : 0;
  const targetW = docSpec.isMultiUp ? 210 : layoutModel.pageWidthMm;
  const targetH = docSpec.isMultiUp ? 297 : layoutModel.pageHeightMm;
  const pdfW = round4Mm(targetW + cropPad * 2);
  const pdfH = round4Mm(targetH + cropPad * 2);

  const pdf = new jsPDF({
    orientation: pdfW > pdfH ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [pdfW, pdfH],
    compress: true,
  });

  const parser = new DOMParser();
  const doc = parser.parseFromString(svgForPdf, 'image/svg+xml');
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
      x: cropPad,
      y: cropPad,
      width: targetW,
      height: targetH,
    });
  } finally {
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }

  if (docSpec.addCrop) {
    const x1 = cropPad;
    const y1 = cropPad;
    const x2 = round4Mm(cropPad + targetW);
    const y2 = round4Mm(cropPad + targetH);
    const gap = 1.5;
    const len = cropPad - 2.5;
    pdf.setDrawColor(38, 32, 39);
    pdf.setLineWidth(0.25);
    pdf.line(x1 - gap - len, y1, x1 - gap, y1);
    pdf.line(x1, y1 - gap - len, x1, y1 - gap);
    pdf.line(x2 + gap, y1, x2 + gap + len, y1);
    pdf.line(x2, y1 - gap - len, x2, y1 - gap);
    pdf.line(x1 - gap - len, y2, x1 - gap, y2);
    pdf.line(x1, y2 + gap, x1, y2 + gap + len);
    pdf.line(x2 + gap, y2, x2 + gap + len, y2);
    pdf.line(x2, y2 + gap, x2, y2 + gap + len);
  }

  return {
    blob: pdf.output('blob'),
    filename: buildPatternExportFilename(docSpec.baseSpec.id, 'pdf', {
      date: options.date,
      suffix: docSpec.isMultiUp ? 'a4-multiup' : undefined,
    }),
    warnings,
    meta: {
      pageWidthPt: Number(mmToPt(pdfW).toFixed(2)),
      pageHeightPt: Number(mmToPt(pdfH).toFixed(2)),
    },
  };
}

export async function exportLayoutToPNG(
  layoutModel: LayoutModel,
  source: TileSource | null,
  config: PatternConfig,
  dpi: PngDpi = 300,
  options: PatternExportOptions = {},
): Promise<ExportResult> {
  const docSpec = resolvePatternExportDoc(layoutModel, source, config, options);
  const warnings: string[] = [];

  const lowDpi = getLowDpiWarning(layoutModel, source);
  if (lowDpi) warnings.push(lowDpi);

  const plan = computeSafePngExportPlan(docSpec.exportSpec, dpi);
  if (plan.notice) warnings.push(plan.notice);

  const widthPx = plan.widthPx;
  const heightPx = plan.heightPx;

  const svgBlob = new Blob([docSpec.svgString], {
    type: 'image/svg+xml;charset=utf-8',
  });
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

    ctx.fillStyle = docSpec.isMultiUp || docSpec.addCrop
      ? '#FFFFFF'
      : layoutModel.backgroundColor || '#FFFFFF';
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
      filename: buildPatternExportFilename(docSpec.baseSpec.id, 'png', {
        dpi: plan.effectiveDpi,
        date: options.date,
        suffix: docSpec.isMultiUp ? 'a4-multiup' : undefined,
      }),
      warnings,
      meta: { widthPx, heightPx, effectiveDpi: plan.effectiveDpi },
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
