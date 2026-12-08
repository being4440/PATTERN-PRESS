import DOMPurify from 'dompurify';
import { jsPDF } from 'jspdf';
import 'svg2pdf.js';
import { A4_PORTRAIT_PAGE, buildPaperSVG } from './paperSvg';
import { PaperConfig, PatternCategory } from './types';

export type CustomPaperExportFormat = 'svg' | 'pdf' | 'png';
export type CustomPaperPngDpi = 150 | 300 | 600;

const MM_PER_INCH = 25.4;
const PT_PER_INCH = 72;
const MAX_CANVAS_DIM = 8192;
const MAX_CANVAS_PIXELS = 48_000_000;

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
  ext: CustomPaperExportFormat,
  date: Date = new Date(),
): string {
  return `custom-paper-${category}-${formatCustomPaperDateStamp(date)}.${ext}`;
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

  const uses = Array.from(svgRoot.querySelectorAll('use'));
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
  }

  symbols.forEach((sym) => sym.parentNode?.removeChild(sym));
}

export function getA4PointsSize(): { widthPt: number; heightPt: number } {
  return {
    widthPt: Number(
      ((A4_PORTRAIT_PAGE.widthMm / MM_PER_INCH) * PT_PER_INCH).toFixed(2),
    ),
    heightPt: Number(
      ((A4_PORTRAIT_PAGE.heightMm / MM_PER_INCH) * PT_PER_INCH).toFixed(2),
    ),
  };
}

export function getPngPixelDimensions(dpi: CustomPaperPngDpi): {
  widthPx: number;
  heightPx: number;
  warnings: string[];
} {
  let widthPx = Math.round((A4_PORTRAIT_PAGE.widthMm / MM_PER_INCH) * dpi);
  let heightPx = Math.round((A4_PORTRAIT_PAGE.heightMm / MM_PER_INCH) * dpi);
  const warnings: string[] = [];

  const maxDimScale = Math.min(
    1,
    MAX_CANVAS_DIM / widthPx,
    MAX_CANVAS_DIM / heightPx,
  );
  const maxAreaScale = Math.sqrt(
    Math.min(1, MAX_CANVAS_PIXELS / (widthPx * heightPx)),
  );
  const scale = Math.min(maxDimScale, maxAreaScale);

  if (scale < 1) {
    widthPx = Math.max(1, Math.floor(widthPx * scale));
    heightPx = Math.max(1, Math.floor(heightPx * scale));
    warnings.push(
      `PNG canvas clamped safely to ${widthPx} × ${heightPx} px to stay within browser memory limits.`,
    );
  }

  return { widthPx, heightPx, warnings };
}

export function exportPaperToSVG(
  config: PaperConfig,
  date: Date = new Date(),
): CustomPaperExportResult {
  const rawSvg = buildPaperSVG(config, A4_PORTRAIT_PAGE);
  const safeSvg = assertAndSanitisePaperSVG(rawSvg);
  const { widthPt, heightPt } = getA4PointsSize();

  return {
    blob: new Blob([safeSvg], { type: 'image/svg+xml;charset=utf-8' }),
    filename: buildCustomPaperFilename(config.category, 'svg', date),
    warnings: [],
    meta: {
      widthMm: A4_PORTRAIT_PAGE.widthMm,
      heightMm: A4_PORTRAIT_PAGE.heightMm,
      widthPt,
      heightPt,
    },
  };
}

export async function exportPaperToPDF(
  config: PaperConfig,
  date: Date = new Date(),
): Promise<CustomPaperExportResult> {
  const rawSvg = buildPaperSVG(config, A4_PORTRAIT_PAGE);
  const safeSvg = assertAndSanitisePaperSVG(rawSvg);
  const { widthPt, heightPt } = getA4PointsSize();

  const parser = new DOMParser();
  const doc = parser.parseFromString(safeSvg, 'image/svg+xml');
  const svgEl = doc.documentElement as unknown as SVGSVGElement;
  if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
    throw new Error('Could not parse generated paper SVG for PDF export.');
  }

  flattenSymbolsForPdf(svgEl);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: [widthPt, heightPt],
    compress: false,
  });

  await pdf.svg(svgEl, {
    x: 0,
    y: 0,
    width: widthPt,
    height: heightPt,
  });

  const blob = pdf.output('blob');
  return {
    blob,
    filename: buildCustomPaperFilename(config.category, 'pdf', date),
    warnings: [],
    meta: {
      widthMm: A4_PORTRAIT_PAGE.widthMm,
      heightMm: A4_PORTRAIT_PAGE.heightMm,
      widthPt,
      heightPt,
    },
  };
}

export async function exportPaperToPNG(
  config: PaperConfig,
  dpi: CustomPaperPngDpi = 300,
  date: Date = new Date(),
): Promise<CustomPaperExportResult> {
  const rawSvg = buildPaperSVG(config, A4_PORTRAIT_PAGE);
  const safeSvg = assertAndSanitisePaperSVG(rawSvg);
  const { widthPt, heightPt } = getA4PointsSize();
  const { widthPx, heightPx, warnings } = getPngPixelDimensions(dpi);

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
      filename: buildCustomPaperFilename(config.category, 'png', date),
      warnings,
      meta: {
        widthMm: A4_PORTRAIT_PAGE.widthMm,
        heightMm: A4_PORTRAIT_PAGE.heightMm,
        widthPt,
        heightPt,
        widthPx,
        heightPx,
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
