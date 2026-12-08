import DOMPurify from 'dompurify';
import { jsPDF } from 'jspdf';
import 'svg2pdf.js';
import {
  PDF_CROP_MARGIN_MM,
  PageSpec,
  PrintLayoutMode,
  addCropMarksToSvg,
  buildMultiUpA4SVG,
  computeMultiUpA4Plan,
  computeSafePngExportPlan,
  mmToPt,
  round4Mm,
} from '../../lib/paperSizes';
import {
  A4_PORTRAIT_PAGE,
  buildPaperSVG,
  resolveCustomPaperPage,
} from './paperSvg';
import { PaperConfig, PatternCategory } from './types';

export type CustomPaperExportFormat = 'svg' | 'pdf' | 'png';
export type CustomPaperPngDpi = 150 | 300 | 600;

export interface CustomPaperExportOptions {
  cropMarks?: boolean;
  printLayoutMode?: PrintLayoutMode;
}

export interface CustomPaperExportResult {
  blob: Blob;
  filename: string;
  warnings: string[];
  meta: {
    widthMm: number;
    heightMm: number;
    widthPt: number;
    heightPt: number;
    widthPx?: number;
    heightPx?: number;
    effectiveDpi?: CustomPaperPngDpi;
  };
}

export function formatCustomPaperDateStamp(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function buildCustomPaperFilename(
  category: PatternCategory,
  paperId: string,
  ext: CustomPaperExportFormat,
  date: Date = new Date(),
  suffix?: string,
): string {
  const cleanPaper = paperId.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const extra = suffix ? `-${suffix}` : '';
  return `custom-paper-${category}-${cleanPaper}${extra}-${formatCustomPaperDateStamp(date)}.${ext}`;
}

export function assertAndSanitisePaperSVG(rawSvg: string): string {
  // Strip any unexpected dangerous patterns while keeping valid generated SVG byte-identical
  let cleaned = rawSvg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');

  // Strip external http(s) references if any appeared (preserving standard SVG XML namespaces)
  cleaned = cleaned.replace(/https?:\/\/[^\s"'<>)]+/gi, (match) =>
    match === 'http://www.w3.org/2000/svg' ||
    match === 'http://www.w3.org/1999/xlink'
      ? match
      : '',
  );

  if (typeof window !== 'undefined' && typeof DOMPurify?.sanitize === 'function') {
    const check = DOMPurify.sanitize(cleaned, {
      USE_PROFILES: { svg: true, svgFilters: true },
      ADD_TAGS: ['symbol', 'use', 'clipPath'],
      ADD_ATTR: ['href', 'viewBox', 'clip-path', 'fill-opacity'],
    });
    if (DOMPurify.removed && DOMPurify.removed.length > 0) {
      return check;
    }
  }
  return cleaned;
}

/**
 * Exporter-only flattening of <symbol> + <use> into plain vector <g> + shapes
 * so jsPDF + svg2pdf.js outputs every motif reliably as crisp vector operators.
 */
function flattenSymbolsForPdf(svgRoot: SVGSVGElement): void {
  const doc = svgRoot.ownerDocument;
  const symbols = new Map<string, SVGSymbolElement>();
  svgRoot.querySelectorAll('symbol').forEach((sym) => {
    const id = sym.getAttribute('id');
    if (id) symbols.set(id, sym);
  });

  if (symbols.size === 0) return;

  // Iterate until nested <use> (e.g. multi-up referencing nested motif symbols) are all flattened
  for (let pass = 0; pass < 4; pass += 1) {
    const uses = Array.from(svgRoot.querySelectorAll('use'));
    let replacedAny = false;
    for (const useEl of uses) {
      const href =
        useEl.getAttribute('href') ?? useEl.getAttribute('xlink:href') ?? '';
      if (!href.startsWith('#')) continue;
      const sym = symbols.get(href.slice(1));
      if (!sym) continue;

      const vbParts = (sym.getAttribute('viewBox') ?? '0 0 100 100')
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      const [vbX, vbY, vbW, vbH] =
        vbParts.length === 4 && vbParts.every(Number.isFinite)
          ? vbParts
          : [0, 0, 100, 100];

      const uX = Number(useEl.getAttribute('x') ?? 0);
      const uY = Number(useEl.getAttribute('y') ?? 0);
      const uW = Number(useEl.getAttribute('width') ?? vbW);
      const uH = Number(useEl.getAttribute('height') ?? vbH);
      const sx = vbW > 0 ? uW / vbW : 1;
      const sy = vbH > 0 ? uH / vbH : 1;

      const existingTransform = useEl.getAttribute('transform');
      const localTransform = `translate(${uX} ${uY}) scale(${sx} ${sy}) translate(${-vbX} ${-vbY})`;
      const fullTransform = existingTransform
        ? `${existingTransform} ${localTransform}`
        : localTransform;

      const g = doc.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('transform', fullTransform);
      Array.from(sym.childNodes).forEach((child) => {
        g.appendChild(child.cloneNode(true));
      });

      useEl.parentNode?.replaceChild(g, useEl);
      replacedAny = true;
    }
    if (!replacedAny) break;
  }

  symbols.forEach((sym) => sym.parentNode?.removeChild(sym));
}

export function getPaperPointsSize(page: PageSpec): {
  widthPt: number;
  heightPt: number;
} {
  return {
    widthPt: Number(mmToPt(page.widthMm).toFixed(2)),
    heightPt: Number(mmToPt(page.heightMm).toFixed(2)),
  };
}

export function getA4PointsSize(): { widthPt: number; heightPt: number } {
  return getPaperPointsSize(A4_PORTRAIT_PAGE);
}

export function getPaperPngPixelDimensions(
  page: PageSpec,
  dpi: CustomPaperPngDpi,
): {
  widthPx: number;
  heightPx: number;
  effectiveDpi: CustomPaperPngDpi;
  warnings: string[];
} {
  const plan = computeSafePngExportPlan(page, dpi);
  return {
    widthPx: plan.widthPx,
    heightPx: plan.heightPx,
    effectiveDpi: plan.effectiveDpi,
    warnings: plan.notice ? [plan.notice] : [],
  };
}

export function getPngPixelDimensions(dpi: CustomPaperPngDpi): {
  widthPx: number;
  heightPx: number;
  warnings: string[];
} {
  const res = getPaperPngPixelDimensions(A4_PORTRAIT_PAGE, dpi);
  return {
    widthPx: res.widthPx,
    heightPx: res.heightPx,
    warnings: res.warnings,
  };
}

function resolveExportDocument(
  config: PaperConfig,
  options: CustomPaperExportOptions = {},
): {
  basePage: PageSpec;
  exportPage: PageSpec;
  rawSvg: string;
  isMultiUp: boolean;
  hasCropMargin: boolean;
} {
  const basePage = resolveCustomPaperPage(config);
  const singleSvg = buildPaperSVG(config, basePage);
  const multiUp =
    options.printLayoutMode === 'multi-up-a4'
      ? computeMultiUpA4Plan(basePage)
      : null;

  if (multiUp?.eligible) {
    return {
      basePage,
      exportPage: {
        ...A4_PORTRAIT_PAGE,
        label: `A4 Multi-up (${multiUp.summaryText})`,
      },
      rawSvg: buildMultiUpA4SVG(singleSvg, basePage, multiUp),
      isMultiUp: true,
      hasCropMargin: false,
    };
  }

  if (options.cropMarks) {
    const totalW = round4Mm(basePage.widthMm + PDF_CROP_MARGIN_MM * 2);
    const totalH = round4Mm(basePage.heightMm + PDF_CROP_MARGIN_MM * 2);
    return {
      basePage,
      exportPage: {
        ...basePage,
        widthMm: totalW,
        heightMm: totalH,
        orientation: totalW > totalH ? 'landscape' : 'portrait',
      },
      rawSvg: addCropMarksToSvg(
        singleSvg,
        basePage.widthMm,
        basePage.heightMm,
        PDF_CROP_MARGIN_MM,
      ),
      isMultiUp: false,
      hasCropMargin: true,
    };
  }

  return {
    basePage,
    exportPage: basePage,
    rawSvg: singleSvg,
    isMultiUp: false,
    hasCropMargin: false,
  };
}

export function exportPaperToSVG(
  config: PaperConfig,
  date: Date = new Date(),
  options: CustomPaperExportOptions = {},
): CustomPaperExportResult {
  const docSpec = resolveExportDocument(config, options);
  const safeSvg = assertAndSanitisePaperSVG(docSpec.rawSvg);
  const { widthPt, heightPt } = getPaperPointsSize(docSpec.exportPage);

  return {
    blob: new Blob([safeSvg], { type: 'image/svg+xml;charset=utf-8' }),
    filename: buildCustomPaperFilename(
      config.category,
      docSpec.basePage.id,
      'svg',
      date,
      docSpec.isMultiUp ? 'a4-multiup' : undefined,
    ),
    warnings: [],
    meta: {
      widthMm: docSpec.exportPage.widthMm,
      heightMm: docSpec.exportPage.heightMm,
      widthPt,
      heightPt,
    },
  };
}

export async function exportPaperToPDF(
  config: PaperConfig,
  date: Date = new Date(),
  options: CustomPaperExportOptions = {},
): Promise<CustomPaperExportResult> {
  const basePage = resolveCustomPaperPage(config);
  const multiUp =
    options.printLayoutMode === 'multi-up-a4'
      ? computeMultiUpA4Plan(basePage)
      : null;

  const singleSvg = buildPaperSVG(config, basePage);
  const isMultiUp = Boolean(multiUp?.eligible);
  const addCrop = !isMultiUp && Boolean(options.cropMarks);
  const cropPad = addCrop ? PDF_CROP_MARGIN_MM : 0;

  const targetPage: PageSpec = isMultiUp
    ? A4_PORTRAIT_PAGE
    : basePage;
  const pdfW = round4Mm(targetPage.widthMm + cropPad * 2);
  const pdfH = round4Mm(targetPage.heightMm + cropPad * 2);

  const rawSvg = isMultiUp && multiUp
    ? buildMultiUpA4SVG(singleSvg, basePage, multiUp)
    : singleSvg;
  const safeSvg = assertAndSanitisePaperSVG(rawSvg);

  const parser = new DOMParser();
  const doc = parser.parseFromString(safeSvg, 'image/svg+xml');
  const svgEl = doc.documentElement as unknown as SVGSVGElement;
  if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
    throw new Error('Could not parse generated paper SVG for PDF export.');
  }

  flattenSymbolsForPdf(svgEl);

  const pdf = new jsPDF({
    orientation: pdfW > pdfH ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [pdfW, pdfH],
    compress: false,
  });

  await pdf.svg(svgEl, {
    x: cropPad,
    y: cropPad,
    width: targetPage.widthMm,
    height: targetPage.heightMm,
  });

  if (addCrop) {
    const x1 = cropPad;
    const y1 = cropPad;
    const x2 = round4Mm(cropPad + targetPage.widthMm);
    const y2 = round4Mm(cropPad + targetPage.heightMm);
    const gap = 1.5;
    const len = cropPad - 2.5;
    pdf.setDrawColor(38, 32, 39);
    pdf.setLineWidth(0.25);
    // Top-left
    pdf.line(x1 - gap - len, y1, x1 - gap, y1);
    pdf.line(x1, y1 - gap - len, x1, y1 - gap);
    // Top-right
    pdf.line(x2 + gap, y1, x2 + gap + len, y1);
    pdf.line(x2, y1 - gap - len, x2, y1 - gap);
    // Bottom-left
    pdf.line(x1 - gap - len, y2, x1 - gap, y2);
    pdf.line(x1, y2 + gap, x1, y2 + gap + len);
    // Bottom-right
    pdf.line(x2 + gap, y2, x2 + gap + len, y2);
    pdf.line(x2, y2 + gap, x2, y2 + gap + len);
  }

  const widthPt = Number(mmToPt(pdfW).toFixed(2));
  const heightPt = Number(mmToPt(pdfH).toFixed(2));

  const blob = pdf.output('blob');
  return {
    blob,
    filename: buildCustomPaperFilename(
      config.category,
      basePage.id,
      'pdf',
      date,
      isMultiUp ? 'a4-multiup' : undefined,
    ),
    warnings: [],
    meta: {
      widthMm: pdfW,
      heightMm: pdfH,
      widthPt,
      heightPt,
    },
  };
}

export async function exportPaperToPNG(
  config: PaperConfig,
  dpi: CustomPaperPngDpi = 300,
  date: Date = new Date(),
  options: CustomPaperExportOptions = {},
): Promise<CustomPaperExportResult> {
  const docSpec = resolveExportDocument(config, options);
  const safeSvg = assertAndSanitisePaperSVG(docSpec.rawSvg);
  const { widthPt, heightPt } = getPaperPointsSize(docSpec.exportPage);
  const { widthPx, heightPx, effectiveDpi, warnings } =
    getPaperPngPixelDimensions(docSpec.exportPage, dpi);

  const svgForRaster = safeSvg.replace(/<svg([^>]*)>/, (_full, attrs: string) => {
    const updated = attrs
      .replace(/\swidth="[^"]*"/i, ` width="${widthPx}"`)
      .replace(/\sheight="[^"]*"/i, ` height="${heightPx}"`);
    return `<svg${updated}>`;
  });

  const svgBlob = new Blob([svgForRaster], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error('Failed to render SVG into PNG image.'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, widthPx, heightPx);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('PNG encoding failed.'))),
        'image/png',
      );
    });

    return {
      blob: pngBlob,
      filename: buildCustomPaperFilename(
        config.category,
        docSpec.basePage.id,
        'png',
        date,
        docSpec.isMultiUp ? 'a4-multiup' : undefined,
      ),
      warnings,
      meta: {
        widthMm: docSpec.exportPage.widthMm,
        heightMm: docSpec.exportPage.heightMm,
        widthPt,
        heightPt,
        widthPx,
        heightPx,
        effectiveDpi,
      },
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function triggerCustomPaperDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
