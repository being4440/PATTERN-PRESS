import DOMPurify from 'dompurify';
import { extractColoursFromSvgElement } from './colourEditor';
import { SecuritySanitizeReport, TileSource, ViewBox } from './types';

const DANGEROUS_ELEMENTS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'applet',
  'meta',
  'link',
  'base',
  'audio',
  'video',
  'canvas',
  'html',
  'body',
]);

const URL_ATTRS = new Set(['href', 'xlink:href', 'src', 'action', 'formaction']);

function isSafeSvgHref(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  // Allow internal #fragment references
  if (/^#[a-zA-Z_][\w:.-]*$/.test(trimmed)) return true;
  // Allow safe raster data: images (never data:image/svg+xml or data:text/html)
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=\s]+$/i.test(trimmed)) {
    return true;
  }
  return false;
}

function sanitizeCssUrlReferences(
  cssText: string,
  report: SecuritySanitizeReport,
): string {
  let cleaned = cssText.replace(/expression\s*\([^)]*\)/gi, '');
  cleaned = cleaned.replace(/javascript\s*:/gi, '');
  cleaned = cleaned.replace(/vbscript\s*:/gi, '');
  cleaned = cleaned.replace(/@import[^;]*;/gi, () => {
    report.strippedExternalRefs += 1;
    return '';
  });
  cleaned = cleaned.replace(
    /url\s*\(\s*(['"]?)([^)'"]*)\1\s*\)/gi,
    (_m, _quote, target: string) => {
      if (isSafeSvgHref(target)) {
        return `url(${target.trim()})`;
      }
      report.strippedExternalRefs += 1;
      return 'none';
    },
  );
  return cleaned;
}

/**
 * Converts SVG length attribute to px (at 96 DPI) or returns null if missing/percentage/invalid.
 * Handles px, mm, cm, in, pt, pc, and unitless numbers.
 */
export function parseSvgLengthToPx(raw: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.endsWith('%')) return null;

  const match = trimmed.match(/^([+-]?\d*\.?\d+(?:e[+-]?\d+)?)\s*(px|mm|cm|in|pt|pc)?$/i);
  if (!match) return null;

  const num = parseFloat(match[1]);
  if (!Number.isFinite(num) || num <= 0) return null;

  const unit = (match[2] ?? 'px').toLowerCase();
  switch (unit) {
    case 'mm':
      return (num * 96) / 25.4;
    case 'cm':
      return (num * 96) / 2.54;
    case 'in':
      return num * 96;
    case 'pt':
      return (num * 96) / 72;
    case 'pc':
      return (num * 12 * 96) / 72;
    case 'px':
    default:
      return num;
  }
}

function parseViewBoxAttr(raw: string | null): ViewBox | null {
  if (!raw) return null;
  const parts = raw
    .trim()
    .split(/[\s,]+/)
    .map((p) => Number(p));
  if (
    parts.length === 4 &&
    parts.every((n) => Number.isFinite(n)) &&
    parts[2] > 0 &&
    parts[3] > 0
  ) {
    return {
      minX: parts[0],
      minY: parts[1],
      width: parts[2],
      height: parts[3],
    };
  }
  return null;
}

function measureSvgBoundingBox(svgRoot: SVGSVGElement): ViewBox | null {
  if (typeof document === 'undefined' || !document.body) return null;
  const host = document.createElement('div');
  host.style.cssText =
    'position:fixed;left:-99999px;top:-99999px;width:1000px;height:1000px;visibility:hidden;pointer-events:none;overflow:hidden;';

  try {
    const clone = svgRoot.cloneNode(true) as SVGSVGElement;
    clone.removeAttribute('width');
    clone.removeAttribute('height');
    host.appendChild(clone);
    document.body.appendChild(host);
    if (typeof clone.getBBox === 'function') {
      const bbox = clone.getBBox();
      if (
        Number.isFinite(bbox.width) &&
        Number.isFinite(bbox.height) &&
        bbox.width > 0 &&
        bbox.height > 0
      ) {
        return {
          minX: bbox.x,
          minY: bbox.y,
          width: bbox.width,
          height: bbox.height,
        };
      }
    }
  } catch {
    return null;
  } finally {
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
  return null;
}

function scopeSvgIds(svgEl: SVGSVGElement, prefix: string): void {
  const idMap = new Map<string, string>();
  svgEl.querySelectorAll('[id]').forEach((el) => {
    const oldId = el.getAttribute('id');
    if (oldId && !oldId.startsWith(prefix)) {
      const nextId = `${prefix}${oldId}`;
      idMap.set(oldId, nextId);
      el.setAttribute('id', nextId);
    }
  });

  if (idMap.size === 0) return;

  const replaceUrlRefs = (val: string): string =>
    val.replace(/url\(\s*#([^)\s]+)\s*\)/g, (full, id) => {
      const mapped = idMap.get(id);
      return mapped ? `url(#${mapped})` : full;
    });

  const allElements = [svgEl, ...Array.from(svgEl.querySelectorAll('*'))];
  for (const el of allElements) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name === 'href' || name === 'xlink:href') {
        const trimmed = attr.value.trim();
        if (trimmed.startsWith('#')) {
          const mapped = idMap.get(trimmed.slice(1));
          if (mapped) el.setAttribute(attr.name, `#${mapped}`);
        }
      } else if (attr.value.includes('url(#')) {
        el.setAttribute(attr.name, replaceUrlRefs(attr.value));
      }
    }
    if (el.tagName.toLowerCase() === 'style' && el.textContent) {
      el.textContent = replaceUrlRefs(el.textContent);
    }
  }
}

export function parseAndSanitizeSVG(
  rawSvgText: string,
  filename: string,
  fileSizeBytes: number,
): TileSource {
  const report: SecuritySanitizeReport = {
    removedElements: 0,
    removedAttributes: 0,
    strippedExternalRefs: 0,
  };

  // First validate raw XML structure using DOMParser so malformed SVGs are strictly rejected
  const xmlParser = new DOMParser();
  const initialDoc = xmlParser.parseFromString(rawSvgText, 'image/svg+xml');
  if (
    initialDoc.querySelector('parsererror') ||
    !initialDoc.documentElement ||
    initialDoc.documentElement.tagName.toLowerCase() !== 'svg'
  ) {
    throw new Error('Malformed SVG file: could not parse XML structure.');
  }

  // Count any dangerous nodes/attrs removed during sanitization
  const purified = DOMPurify.sanitize(rawSvgText, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: [
      'script',
      'foreignObject',
      'iframe',
      'object',
      'embed',
      'applet',
      'meta',
      'link',
      'base',
      'audio',
      'video',
    ],
    FORBID_ATTR: [
      'onload',
      'onerror',
      'onclick',
      'onmouseover',
      'onmouseenter',
      'onmouseleave',
      'onfocus',
      'onblur',
      'onchange',
      'oninput',
      'onsubmit',
    ],
    ALLOW_UNKNOWN_PROTOCOLS: false,
    ADD_DATA_URI_TAGS: ['image'],
  });

  // Track if DOMPurify stripped anything compared to initial parse
  const preScripts = initialDoc.querySelectorAll('script, foreignObject').length;
  report.removedElements += preScripts;

  const cleanDoc = xmlParser.parseFromString(purified, 'image/svg+xml');
  const root = cleanDoc.documentElement;
  if (
    cleanDoc.querySelector('parsererror') ||
    !root ||
    root.tagName.toLowerCase() !== 'svg'
  ) {
    throw new Error('Malformed SVG file: sanitized output is not valid SVG.');
  }

  // Pass 2: Strict explicit tree walk to guarantee zero scripts, foreignObject, on*, javascript:, external hrefs
  const walkAndClean = (node: Element) => {
    for (const child of Array.from(node.children)) {
      const tag = child.tagName.toLowerCase();
      if (DANGEROUS_ELEMENTS.has(tag)) {
        child.remove();
        report.removedElements += 1;
        continue;
      }
      walkAndClean(child);
    }

    for (const attr of Array.from(node.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value;

      if (name.startsWith('on')) {
        node.removeAttribute(attr.name);
        report.removedAttributes += 1;
        continue;
      }

      if (URL_ATTRS.has(name)) {
        if (!isSafeSvgHref(val)) {
          node.removeAttribute(attr.name);
          report.strippedExternalRefs += 1;
        }
        continue;
      }

      if (name === 'style') {
        node.setAttribute('style', sanitizeCssUrlReferences(val, report));
        continue;
      }

      if (/javascript\s*:|vbscript\s*:/i.test(val)) {
        node.removeAttribute(attr.name);
        report.removedAttributes += 1;
        continue;
      }

      if (/url\s*\(/i.test(val)) {
        node.setAttribute(attr.name, sanitizeCssUrlReferences(val, report));
      }
    }

    if (node.tagName.toLowerCase() === 'style' && node.textContent) {
      node.textContent = sanitizeCssUrlReferences(node.textContent, report);
    }
  };

  walkAndClean(root);

  const svgEl = root as unknown as SVGSVGElement;
  const parsedWidthPx = parseSvgLengthToPx(svgEl.getAttribute('width'));
  const parsedHeightPx = parseSvgLengthToPx(svgEl.getAttribute('height'));
  let viewBox = parseViewBoxAttr(svgEl.getAttribute('viewBox'));

  if (!viewBox) {
    if (parsedWidthPx && parsedHeightPx) {
      viewBox = { minX: 0, minY: 0, width: parsedWidthPx, height: parsedHeightPx };
    } else {
      const bbox = measureSvgBoundingBox(svgEl);
      if (bbox) {
        viewBox = bbox;
      } else {
        viewBox = {
          minX: 0,
          minY: 0,
          width: parsedWidthPx ?? 100,
          height: parsedHeightPx ?? 100,
        };
      }
    }
  }

  const width = parsedWidthPx ?? viewBox.width;
  const height = parsedHeightPx ?? viewBox.height;
  const aspect = width > 0 && height > 0 ? width / height : viewBox.width / viewBox.height;

  // Scope IDs deterministically using filename hash
  const scopeHash = Array.from(filename).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7);
  scopeSvgIds(svgEl, `pp_s${Math.abs(scopeHash).toString(36)}_`);

  const colours = extractColoursFromSvgElement(svgEl);

  const serializer = new XMLSerializer();
  const innerMarkup = Array.from(svgEl.childNodes)
    .map((n) => serializer.serializeToString(n))
    .join('');

  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}" width="${width}" height="${height}">${innerMarkup}</svg>`;

  return {
    kind: 'svg',
    width: Math.round(width * 100) / 100,
    height: Math.round(height * 100) / 100,
    aspect: Number.isFinite(aspect) && aspect > 0 ? aspect : 1,
    viewBox,
    svgMarkup,
    innerMarkup,
    filename,
    fileSizeBytes,
    colours,
    securityReport: report,
  };
}

export function wrapRasterAsTileSource(args: {
  dataUrl: string;
  pixelWidth: number;
  pixelHeight: number;
  filename: string;
  fileSizeBytes: number;
}): TileSource {
  const width = Math.max(1, Math.round(args.pixelWidth));
  const height = Math.max(1, Math.round(args.pixelHeight));
  const viewBox: ViewBox = { minX: 0, minY: 0, width, height };
  const innerMarkup = `<image href="${args.dataUrl}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet" />`;
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${innerMarkup}</svg>`;

  return {
    kind: 'raster',
    width,
    height,
    aspect: width / height,
    viewBox,
    svgMarkup,
    innerMarkup,
    rasterDataUrl: args.dataUrl,
    filename: args.filename,
    fileSizeBytes: args.fileSizeBytes,
  };
}
