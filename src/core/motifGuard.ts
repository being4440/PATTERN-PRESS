import { roundMm } from './paper';
import {
  PatternConfig,
  TileSource,
  ViewBox,
} from './types';

export interface MotifBBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export type MotifStatus = 'complete' | 'clipped' | 'wrapped';

export interface MotifMargins {
  left: number;
  right: number;
  top: number;
  bottom: number;
  symmetric: boolean;
}

export interface MotifAnalysisResult {
  status: MotifStatus;
  statusLabel: string;
  clippedCount: number;
  lowClearanceCount: number;
  motifs: MotifBBox[];
  unionBBox: MotifBBox | null;
  margins: MotifMargins;
  needsFix: boolean;
}

export type MotifFixKind = 'unchanged' | 'reanchored' | 'padded-centered';

export interface MotifFixResult {
  kind: MotifFixKind;
  fixedSource: TileSource;
  beforeAnalysis: MotifAnalysisResult;
  afterAnalysis: MotifAnalysisResult;
  description: string;
}

export interface SeamlessCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface SeamlessValidationReport {
  allPassed: boolean;
  checks: SeamlessCheckItem[];
}

const NON_GRAPHICAL_TAGS = new Set([
  'defs',
  'style',
  'clippath',
  'mask',
  'title',
  'desc',
  'metadata',
  'lineargradient',
  'radialgradient',
  'pattern',
  'filter',
  'script',
]);

function makeBBox(minX: number, minY: number, maxX: number, maxY: number): MotifBBox {
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
  };
}

function bboxesOverlapOrTouch(a: MotifBBox, b: MotifBBox, gapTol: number): boolean {
  return (
    a.minX <= b.maxX + gapTol &&
    a.maxX >= b.minX - gapTol &&
    a.minY <= b.maxY + gapTol &&
    a.maxY >= b.minY - gapTol
  );
}

function mergeBBoxes(a: MotifBBox, b: MotifBBox): MotifBBox {
  return makeBBox(
    Math.min(a.minX, b.minX),
    Math.min(a.minY, b.minY),
    Math.max(a.maxX, b.maxX),
    Math.max(a.maxY, b.maxY),
  );
}

function clusterBBoxes(boxes: MotifBBox[], gapTol: number): MotifBBox[] {
  if (boxes.length <= 1) return boxes;
  const remaining = [...boxes];
  const clusters: MotifBBox[] = [];

  while (remaining.length > 0) {
    let current = remaining.shift()!;
    let merged = true;
    while (merged) {
      merged = false;
      for (let i = remaining.length - 1; i >= 0; i -= 1) {
        if (bboxesOverlapOrTouch(current, remaining[i], gapTol)) {
          current = mergeBBoxes(current, remaining[i]);
          remaining.splice(i, 1);
          merged = true;
        }
      }
    }
    clusters.push(current);
  }

  return clusters;
}

function isFullTileBackgroundRect(box: MotifBBox, vb: ViewBox): boolean {
  const tolW = vb.width * 0.02;
  const tolH = vb.height * 0.02;
  return (
    box.minX <= vb.minX + tolW &&
    box.minY <= vb.minY + tolH &&
    box.maxX >= vb.minX + vb.width - tolW &&
    box.maxY >= vb.minY + vb.height - tolH
  );
}

interface MeasuredElementEntry {
  element: Element;
  ancestors: Element[];
  bbox: MotifBBox;
}

function measureSvgElementsAndBBoxes(source: TileSource): MeasuredElementEntry[] {
  if (typeof document === 'undefined' || !document.body) return [];
  const vb = source.viewBox;

  const host = document.createElement('div');
  host.style.cssText =
    'position:fixed;left:-99999px;top:-99999px;width:500px;height:500px;visibility:hidden;pointer-events:none;overflow:visible;';

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `${vb.minX} ${vb.minY} ${vb.width} ${vb.height}`);
  svg.setAttribute('width', String(vb.width));
  svg.setAttribute('height', String(vb.height));

  const rootGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  rootGroup.setAttribute('id', 'pp-motif-measure-root');
  // Parse source.innerMarkup safely via DOMParser
  const parsed = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg">${source.innerMarkup}</svg>`,
    'image/svg+xml',
  );
  if (parsed.documentElement) {
    for (const child of Array.from(parsed.documentElement.childNodes)) {
      rootGroup.appendChild(document.importNode(child, true));
    }
  }
  svg.appendChild(rootGroup);
  host.appendChild(svg);
  document.body.appendChild(host);

  try {
    const collectGraphical = (
      parent: Element,
      ancestors: Element[],
    ): Array<{ element: Element; ancestors: Element[] }> => {
      const children = Array.from(parent.children).filter(
        (el) => !NON_GRAPHICAL_TAGS.has(el.tagName.toLowerCase()),
      );
      if (children.length === 1 && children[0].tagName.toLowerCase() === 'g') {
        const inner = Array.from(children[0].children).filter(
          (el) => !NON_GRAPHICAL_TAGS.has(el.tagName.toLowerCase()),
        );
        if (inner.length >= 2) {
          return collectGraphical(children[0], [...ancestors, children[0]]);
        }
      }
      return children.map((el) => ({ element: el, ancestors }));
    };

    const candidates = collectGraphical(rootGroup, []);
    const rootCtm = rootGroup.getCTM();
    const entries: MeasuredElementEntry[] = [];

    for (const { element: el, ancestors } of candidates) {
      const gEl = el as unknown as SVGGraphicsElement;
      if (typeof gEl.getBBox !== 'function') continue;
      let rawBox: DOMRect;
      try {
        rawBox = gEl.getBBox();
      } catch {
        continue;
      }
      if (
        !Number.isFinite(rawBox.width) ||
        !Number.isFinite(rawBox.height) ||
        (rawBox.width <= 0 && rawBox.height <= 0)
      ) {
        continue;
      }

      let mappedBox = makeBBox(
        rawBox.x,
        rawBox.y,
        rawBox.x + rawBox.width,
        rawBox.y + rawBox.height,
      );

      const elCtm = gEl.getCTM();
      if (rootCtm && elCtm) {
        const rel = rootCtm.inverse().multiply(elCtm);
        const pts = [
          new DOMPoint(rawBox.x, rawBox.y).matrixTransform(rel),
          new DOMPoint(rawBox.x + rawBox.width, rawBox.y).matrixTransform(rel),
          new DOMPoint(rawBox.x, rawBox.y + rawBox.height).matrixTransform(rel),
          new DOMPoint(rawBox.x + rawBox.width, rawBox.y + rawBox.height).matrixTransform(
            rel,
          ),
        ];
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        mappedBox = makeBBox(
          Math.min(...xs),
          Math.min(...ys),
          Math.max(...xs),
          Math.max(...ys),
        );
      }

      if (!isFullTileBackgroundRect(mappedBox, vb)) {
        entries.push({ element: el, ancestors, bbox: mappedBox });
      }
    }

    return entries;
  } finally {
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}

/**
 * Low-resolution (<= 256px) offscreen raster occupancy analysis ONLY for raster uploads.
 * Never used in any export.
 */
async function measureRasterMotifBBoxes(source: TileSource): Promise<MotifBBox[]> {
  if (typeof document === 'undefined' || !source.rasterDataUrl) {
    return [];
  }

  const maxSide = 128;
  const vb = source.viewBox;
  const scale = maxSide / Math.max(vb.width, vb.height);
  const w = Math.max(8, Math.round(vb.width * scale));
  const h = Math.max(8, Math.round(vb.height * scale));

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Raster analysis load failed'));
    im.src = source.rasterDataUrl!;
  });

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const imgW = img.naturalWidth || vb.width;
  const imgH = img.naturalHeight || vb.height;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(
    img,
    ((0 - vb.minX) / vb.width) * w,
    ((0 - vb.minY) / vb.height) * h,
    (imgW / vb.width) * w,
    (imgH / vb.height) * h,
  );
  const data = ctx.getImageData(0, 0, w, h).data;

  // Estimate background colour from top-left pixel if opaque
  const bgA = data[3];
  const bgR = data[0];
  const bgG = data[1];
  const bgB = data[2];

  const isForeground = (idx: number): boolean => {
    const a = data[idx + 3];
    if (a < 20) return false;
    if (bgA < 20) return true;
    const dr = Math.abs(data[idx] - bgR);
    const dg = Math.abs(data[idx + 1] - bgG);
    const db = Math.abs(data[idx + 2] - bgB);
    return dr + dg + db > 36;
  };

  // Connected-component labeling in 4-neighborhood
  const visited = new Uint8Array(w * h);
  const boxes: MotifBBox[] = [];
  const queue = new Int32Array(w * h);

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      if (visited[p] || !isForeground(p * 4)) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = p;
      visited[p] = 1;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors = [
          cx > 0 ? cur - 1 : -1,
          cx + 1 < w ? cur + 1 : -1,
          cy > 0 ? cur - w : -1,
          cy + 1 < h ? cur + w : -1,
        ];
        for (const n of neighbors) {
          if (n >= 0 && !visited[n] && isForeground(n * 4)) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }

      boxes.push(
        makeBBox(
          vb.minX + (minX / w) * vb.width,
          vb.minY + (minY / h) * vb.height,
          vb.minX + ((maxX + 1) / w) * vb.width,
          vb.minY + ((maxY + 1) / h) * vb.height,
        ),
      );
    }
  }

  return boxes;
}

export function analyzeTileMotifsSync(
  source: TileSource,
  clearancePct = 4,
): MotifAnalysisResult {
  const vb = source.viewBox;
  const entries =
    source.kind === 'svg' ? measureSvgElementsAndBBoxes(source) : [];
  const gapTol = Math.min(vb.width, vb.height) * 0.004;
  const motifs = clusterBBoxes(
    entries.map((e) => e.bbox),
    gapTol,
  );
  return evaluateMotifList(motifs, vb, clearancePct);
}

export async function analyzeTileMotifs(
  source: TileSource,
  clearancePct = 4,
): Promise<MotifAnalysisResult> {
  if (source.kind === 'svg') {
    return analyzeTileMotifsSync(source, clearancePct);
  }
  const boxes = await measureRasterMotifBBoxes(source);
  const gapTol = Math.min(source.viewBox.width, source.viewBox.height) * 0.004;
  const motifs = clusterBBoxes(boxes, gapTol);
  return evaluateMotifList(motifs, source.viewBox, clearancePct);
}

function evaluateMotifList(
  motifs: MotifBBox[],
  vb: ViewBox,
  clearancePct: number,
): MotifAnalysisResult {
  if (motifs.length === 0) {
    return {
      status: 'complete',
      statusLabel: 'All motifs complete',
      clippedCount: 0,
      lowClearanceCount: 0,
      motifs: [],
      unionBBox: null,
      margins: { left: 0, right: 0, top: 0, bottom: 0, symmetric: true },
      needsFix: false,
    };
  }

  const tolX = vb.width * 0.005;
  const tolY = vb.height * 0.005;
  const padX = vb.width * (clearancePct / 100);
  const padY = vb.height * (clearancePct / 100);

  const vbRight = vb.minX + vb.width;
  const vbBottom = vb.minY + vb.height;

  let clippedCount = 0;
  let lowClearanceCount = 0;

  const leftEdgeBoxes: MotifBBox[] = [];
  const rightEdgeBoxes: MotifBBox[] = [];
  const topEdgeBoxes: MotifBBox[] = [];
  const bottomEdgeBoxes: MotifBBox[] = [];

  for (const m of motifs) {
    const touchLeft = m.minX <= vb.minX + tolX;
    const touchRight = m.maxX >= vbRight - tolX;
    const touchTop = m.minY <= vb.minY + tolY;
    const touchBottom = m.maxY >= vbBottom - tolY;

    if (touchLeft) leftEdgeBoxes.push(m);
    if (touchRight) rightEdgeBoxes.push(m);
    if (touchTop) topEdgeBoxes.push(m);
    if (touchBottom) bottomEdgeBoxes.push(m);

    if (touchLeft || touchRight || touchTop || touchBottom) {
      clippedCount += 1;
    } else if (
      m.minX < vb.minX + padX ||
      m.maxX > vbRight - padX ||
      m.minY < vb.minY + padY ||
      m.maxY > vbBottom - padY
    ) {
      lowClearanceCount += 1;
    }
  }

  // Wrap-around check: matching continuation on opposite edges
  const spansOverlap = (a1: number, a2: number, b1: number, b2: number) =>
    Math.min(a2, b2) > Math.max(a1, b1) - Math.max(tolX, tolY);

  let isWrapped = false;
  for (const t of topEdgeBoxes) {
    for (const b of bottomEdgeBoxes) {
      if (t !== b && spansOverlap(t.minX, t.maxX, b.minX, b.maxX)) {
        isWrapped = true;
      }
    }
  }
  for (const l of leftEdgeBoxes) {
    for (const r of rightEdgeBoxes) {
      if (l !== r && spansOverlap(l.minY, l.maxY, r.minY, r.maxY)) {
        isWrapped = true;
      }
    }
  }

  let unionBBox = motifs[0];
  for (let i = 1; i < motifs.length; i += 1) {
    unionBBox = mergeBBoxes(unionBBox, motifs[i]);
  }

  const left = unionBBox.minX - vb.minX;
  const right = vbRight - unionBBox.maxX;
  const top = unionBBox.minY - vb.minY;
  const bottom = vbBottom - unionBBox.maxY;
  const symmetric =
    Math.abs(left - right) <= vb.width * 0.01 &&
    Math.abs(top - bottom) <= vb.height * 0.01;

  let status: MotifStatus = 'complete';
  let statusLabel = 'All motifs complete';
  if (isWrapped) {
    status = 'wrapped';
    statusLabel = 'Wrapped tile detected';
  } else if (clippedCount > 0) {
    status = 'clipped';
    statusLabel = `${clippedCount} ${clippedCount === 1 ? 'motif' : 'motifs'} clipped at edges`;
  }

  const needsFix =
    status !== 'complete' || lowClearanceCount > 0 || !symmetric;

  return {
    status,
    statusLabel,
    clippedCount,
    lowClearanceCount,
    motifs,
    unionBBox,
    margins: { left, right, top, bottom, symmetric },
    needsFix,
  };
}

/**
 * Finds the midpoint of the widest empty gap on a periodic circle [0, period)
 * given covered intervals [start, end].
 */
function findWidestPeriodicGapCenter(
  intervals: Array<[number, number]>,
  period: number,
  bins = 360,
): { found: boolean; center: number; gapWidth: number } {
  if (intervals.length === 0 || period <= 0) {
    return { found: false, center: 0, gapWidth: period };
  }

  const occupied = new Uint8Array(bins);
  for (const [rawA, rawB] of intervals) {
    const len = rawB - rawA;
    if (len >= period) {
      occupied.fill(1);
      break;
    }
    const startBin = Math.floor((((rawA % period) + period) % period) / period * bins);
    const spanBins = Math.max(1, Math.ceil((len / period) * bins));
    for (let k = 0; k <= spanBins; k += 1) {
      occupied[(startBin + k) % bins] = 1;
    }
  }

  // Find longest contiguous run of 0s on the circular array
  let bestLen = 0;
  let bestStart = 0;

  let curLen = 0;
  let curStart = 0;
  for (let i = 0; i < bins * 2; i += 1) {
    if (occupied[i % bins] === 0) {
      if (curLen === 0) curStart = i;
      curLen += 1;
      if (curLen > bestLen && curLen <= bins) {
        bestLen = curLen;
        bestStart = curStart;
      }
    } else {
      curLen = 0;
    }
  }

  if (bestLen === 0) {
    return { found: false, center: 0, gapWidth: 0 };
  }

  const centerBin = (bestStart + bestLen / 2) % bins;
  const center = (centerBin / bins) * period;
  return {
    found: true,
    center: Math.round(center * 100) / 100,
    gapWidth: (bestLen / bins) * period,
  };
}

/**
 * Splits SVG innerMarkup into preserved <defs>/<style> blocks and graphical elements.
 */
function splitSvgDefsAndGraphics(innerMarkup: string): {
  defsXml: string;
  graphicXmls: string[];
} {
  const parsed = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg">${innerMarkup}</svg>`,
    'image/svg+xml',
  );
  const serializer = new XMLSerializer();
  const defsParts: string[] = [];
  const graphicParts: string[] = [];

  if (parsed.documentElement) {
    for (const child of Array.from(parsed.documentElement.children)) {
      const tag = child.tagName.toLowerCase();
      if (NON_GRAPHICAL_TAGS.has(tag)) {
        defsParts.push(serializer.serializeToString(child));
      } else {
        graphicParts.push(serializer.serializeToString(child));
      }
    }
  }

  return {
    defsXml: defsParts.join(''),
    graphicXmls: graphicParts,
  };
}

function roundCoord(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function serializeEntryWithAncestors(
  entry: MeasuredElementEntry,
  serializer: XMLSerializer,
): string {
  let xml = serializer.serializeToString(entry.element);
  for (let i = entry.ancestors.length - 1; i >= 0; i -= 1) {
    const anc = entry.ancestors[i];
    const attrs = Array.from(anc.attributes)
      .map((a) => `${a.name}="${escapeXmlAttr(a.value)}"`)
      .join(' ');
    xml = `<g${attrs ? ` ${attrs}` : ''}>${xml}</g>`;
  }
  return xml;
}

/**
 * Fix 1 + Fix 2 + Fix 3: Re-anchor wrapped tiles via 3×3 mosaic gap projection,
 * or pad and centre clipped/low-clearance/asymmetric tiles. Keeps uniform scale & vector output.
 */
export function fixTileMotifsWithAnalysis(
  originalSource: TileSource,
  before: MotifAnalysisResult,
  clearancePct = 4,
): MotifFixResult {
  if (!before.needsFix) {
    return {
      kind: 'unchanged',
      fixedSource: originalSource,
      beforeAnalysis: before,
      afterAnalysis: before,
      description: 'Tile already has complete motifs and balanced margins.',
    };
  }

  const vb = originalSource.viewBox;

  // Fix 1: Re-anchor wrapped tiles using 3×3 periodic mosaic projection
  if (before.status === 'wrapped' && originalSource.kind === 'svg') {
    const xIntervals: Array<[number, number]> = before.motifs.map((m) => [
      m.minX - vb.minX,
      m.maxX - vb.minX,
    ]);
    const yIntervals: Array<[number, number]> = before.motifs.map((m) => [
      m.minY - vb.minY,
      m.maxY - vb.minY,
    ]);

    const gapX = findWidestPeriodicGapCenter(xIntervals, vb.width);
    const gapY = findWidestPeriodicGapCenter(yIntervals, vb.height);

    const cutX = gapX.found ? gapX.center : 0;
    const cutY = gapY.found ? gapY.center : 0;

    const newVb: ViewBox = {
      minX: roundCoord(vb.minX + cutX),
      minY: roundCoord(vb.minY + cutY),
      width: vb.width,
      height: vb.height,
    };

    const entries = measureSvgElementsAndBBoxes(originalSource);
    const { defsXml } = splitSvgDefsAndGraphics(originalSource.innerMarkup);
    const serializer = new XMLSerializer();

    const mosaicElements: string[] = [];
    const newRight = newVb.minX + newVb.width;
    const newBottom = newVb.minY + newVb.height;
    const eps = 1e-3;

    // 3×3 mosaic copies (-1, 0, +1) keeping only elements inside newVb
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const tx = dx * vb.width;
        const ty = dy * vb.height;
        const placedInCell: string[] = [];

        for (const entry of entries) {
          const sx1 = entry.bbox.minX + tx;
          const sx2 = entry.bbox.maxX + tx;
          const sy1 = entry.bbox.minY + ty;
          const sy2 = entry.bbox.maxY + ty;

          if (
            sx2 > newVb.minX + eps &&
            sx1 < newRight - eps &&
            sy2 > newVb.minY + eps &&
            sy1 < newBottom - eps
          ) {
            placedInCell.push(serializeEntryWithAncestors(entry, serializer));
          }
        }

        if (placedInCell.length > 0) {
          mosaicElements.push(
            `<g transform="translate(${roundCoord(tx)}, ${roundCoord(ty)})">${placedInCell.join('')}</g>`,
          );
        }
      }
    }

    const innerMarkup = `${defsXml}${mosaicElements.join('')}`;
    const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${newVb.minX} ${newVb.minY} ${newVb.width} ${newVb.height}" width="${newVb.width}" height="${newVb.height}">${innerMarkup}</svg>`;

    const reanchored: TileSource = {
      ...originalSource,
      width: newVb.width,
      height: newVb.height,
      aspect: newVb.width / newVb.height,
      viewBox: newVb,
      innerMarkup,
      svgMarkup,
    };

    // Fix 3: Balanced margins check & fine adjustment if needed
    const afterReanchor = analyzeTileMotifsSync(reanchored, clearancePct);
    if (
      afterReanchor.status === 'complete' &&
      afterReanchor.unionBBox &&
      !afterReanchor.margins.symmetric
    ) {
      const u = afterReanchor.unionBBox;
      const padX = Math.max(
        vb.width * (clearancePct / 100),
        (vb.width - u.width) / 2,
      );
      const padY = Math.max(
        vb.height * (clearancePct / 100),
        (vb.height - u.height) / 2,
      );
      const balancedVb: ViewBox = {
        minX: roundCoord(u.minX - padX),
        minY: roundCoord(u.minY - padY),
        width: roundCoord(u.width + padX * 2),
        height: roundCoord(u.height + padY * 2),
      };
      const balancedSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${balancedVb.minX} ${balancedVb.minY} ${balancedVb.width} ${balancedVb.height}" width="${balancedVb.width}" height="${balancedVb.height}">${innerMarkup}</svg>`;
      const balancedSource: TileSource = {
        ...reanchored,
        width: balancedVb.width,
        height: balancedVb.height,
        aspect: balancedVb.width / balancedVb.height,
        viewBox: balancedVb,
        svgMarkup: balancedSvg,
      };
      const afterBalanced = analyzeTileMotifsSync(balancedSource, clearancePct);
      return {
        kind: 'reanchored',
        fixedSource: balancedSource,
        beforeAnalysis: before,
        afterAnalysis: afterBalanced,
        description: `Re-anchored wrapped tile origin by (${roundCoord(cutX)}, ${roundCoord(cutY)}) and balanced margins.`,
      };
    }

    return {
      kind: 'reanchored',
      fixedSource: reanchored,
      beforeAnalysis: before,
      afterAnalysis: afterReanchor,
      description: `Re-anchored wrapped tile origin to gap centre (${roundCoord(cutX)}, ${roundCoord(cutY)}).`,
    };
  }

  // Fix 2 & Fix 3: Pad and centre union bbox so motifs are complete & margins symmetric
  if (before.unionBBox) {
    const u = before.unionBBox;
    const baseSide = Math.max(u.width, u.height);
    const minPad = baseSide * (clearancePct / 100);
    const padX = Math.max(minPad, (vb.width - u.width) / 2);
    const padY = Math.max(minPad, (vb.height - u.height) / 2);

    const paddedVb: ViewBox = {
      minX: roundCoord(u.minX - padX),
      minY: roundCoord(u.minY - padY),
      width: roundCoord(u.width + padX * 2),
      height: roundCoord(u.height + padY * 2),
    };

    const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${paddedVb.minX} ${paddedVb.minY} ${paddedVb.width} ${paddedVb.height}" width="${paddedVb.width}" height="${paddedVb.height}">${originalSource.innerMarkup}</svg>`;

    const fixedSource: TileSource = {
      ...originalSource,
      width: paddedVb.width,
      height: paddedVb.height,
      aspect: paddedVb.width / paddedVb.height,
      viewBox: paddedVb,
      svgMarkup,
    };

    const after =
      fixedSource.kind === 'svg'
        ? analyzeTileMotifsSync(fixedSource, clearancePct)
        : evaluateMotifList(before.motifs, paddedVb, clearancePct);
    return {
      kind: 'padded-centered',
      fixedSource,
      beforeAnalysis: before,
      afterAnalysis: after,
      description: `Expanded tile viewBox to union bounds with ${clearancePct}% clearance and balanced margins.`,
    };
  }

  return {
    kind: 'unchanged',
    fixedSource: originalSource,
    beforeAnalysis: before,
    afterAnalysis: before,
    description: 'No motif adjustments needed.',
  };
}

export function fixTileMotifsSync(
  originalSource: TileSource,
  clearancePct = 4,
): MotifFixResult {
  const before = analyzeTileMotifsSync(originalSource, clearancePct);
  return fixTileMotifsWithAnalysis(originalSource, before, clearancePct);
}

export async function fixTileMotifs(
  originalSource: TileSource,
  clearancePct = 4,
): Promise<MotifFixResult> {
  const before = await analyzeTileMotifs(originalSource, clearancePct);
  return fixTileMotifsWithAnalysis(originalSource, before, clearancePct);
}

/**
 * Fix 4: Computes clean gap cut lines for Mode B (Extract from a pattern sheet)
 * so selection rectangles snap cleanly between motifs.
 */
export function computeSheetCutLines(source: TileSource): {
  xCuts: number[];
  yCuts: number[];
} {
  const vb = source.viewBox;
  const analysis = analyzeTileMotifsSync(source, 0);
  if (analysis.motifs.length === 0) {
    return { xCuts: [vb.minX, vb.minX + vb.width], yCuts: [vb.minY, vb.minY + vb.height] };
  }

  const findAxisGaps = (
    intervals: Array<[number, number]>,
    start: number,
    end: number,
  ): number[] => {
    const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
    const merged: Array<[number, number]> = [];
    for (const [a, b] of sorted) {
      if (merged.length === 0 || a > merged[merged.length - 1][1]) {
        merged.push([a, b]);
      } else {
        merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], b);
      }
    }
    const cuts: number[] = [];
    if (merged[0][0] > start) {
      cuts.push(roundCoord((start + merged[0][0]) / 2));
    } else {
      cuts.push(start);
    }
    for (let i = 0; i < merged.length - 1; i += 1) {
      cuts.push(roundCoord((merged[i][1] + merged[i + 1][0]) / 2));
    }
    const lastEnd = merged[merged.length - 1][1];
    if (lastEnd < end) {
      cuts.push(roundCoord((lastEnd + end) / 2));
    } else {
      cuts.push(end);
    }
    return cuts;
  };

  return {
    xCuts: findAxisGaps(
      analysis.motifs.map((m) => [m.minX, m.maxX]),
      vb.minX,
      vb.minX + vb.width,
    ),
    yCuts: findAxisGaps(
      analysis.motifs.map((m) => [m.minY, m.maxY]),
      vb.minY,
      vb.minY + vb.height,
    ),
  };
}

export function snapCropToCleanCutLines(
  crop: ViewBox,
  cuts: { xCuts: number[]; yCuts: number[] },
): ViewBox {
  const nearest = (val: number, arr: number[]): number => {
    let best = val;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const c of arr) {
      const d = Math.abs(c - val);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  };

  const x1 = nearest(crop.minX, cuts.xCuts);
  const x2 = nearest(crop.minX + crop.width, cuts.xCuts);
  const y1 = nearest(crop.minY, cuts.yCuts);
  const y2 = nearest(crop.minY + crop.height, cuts.yCuts);

  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);

  if (maxX - minX < 2 || maxY - minY < 2) {
    return crop;
  }

  return {
    minX: roundCoord(minX),
    minY: roundCoord(minY),
    width: roundCoord(maxX - minX),
    height: roundCoord(maxY - minY),
  };
}

/**
 * Fix 5: Whole-tiles-only uniform scale adjustment.
 * Chooses whole integer (cols, rows) and adjusts tile width/height UNIFORMLY
 * so whole tiles fit cleanly inside sectionW × sectionH without partial edge clipping.
 */
export function computeWholeTilesUniformSize(
  sectionWidthMm: number,
  sectionHeightMm: number,
  targetTileWidthMm: number,
  sourceAspect: number,
  gapXMm: number,
  gapYMm: number,
  extraColFraction = 0,
  extraRowFraction = 0,
): {
  cols: number;
  rows: number;
  tileWidthMm: number;
  tileHeightMm: number;
  adjusted: boolean;
} {
  const safeTargetW = Math.max(1, targetTileWidthMm);
  const safeAspect = sourceAspect > 0 ? sourceAspect : 1;
  const safeTargetH = safeTargetW / safeAspect;

  const estC = Math.max(1, Math.round(sectionWidthMm / Math.max(1, safeTargetW + gapXMm)));
  const estR = Math.max(1, Math.round(sectionHeightMm / Math.max(1, safeTargetH + gapYMm)));

  let bestCols = estC;
  let bestRows = estR;
  let bestW = safeTargetW;
  let bestScore = Number.POSITIVE_INFINITY;

  const minC = Math.max(1, estC - 3);
  const maxC = estC + 3;
  const minR = Math.max(1, estR - 3);
  const maxR = estR + 3;

  for (let c = minC; c <= maxC; c += 1) {
    const effC = c + (c > 1 ? extraColFraction : 0);
    const availW = sectionWidthMm - Math.max(0, effC - 1) * gapXMm;
    if (availW <= effC) continue;
    const maxWByCols = availW / effC;

    for (let r = minR; r <= maxR; r += 1) {
      const effR = r + (r > 1 ? extraRowFraction : 0);
      const availH = sectionHeightMm - Math.max(0, effR - 1) * gapYMm;
      if (availH <= effR) continue;
      const maxWByRows = (availH / effR) * safeAspect;

      const fitW = Math.min(maxWByCols, maxWByRows);
      if (fitW < 1) continue;
      const fitH = fitW / safeAspect;

      const totalW =
        (effC - 1) * gapXMm + effC * fitW;
      const totalH =
        (effR - 1) * gapYMm + effR * fitH;
      const coverage = Math.min(
        1,
        (totalW * totalH) / Math.max(1, sectionWidthMm * sectionHeightMm),
      );
      const sizeDiff = Math.abs(fitW - safeTargetW) / safeTargetW;
      const score = sizeDiff + (1 - coverage) * 2;
      if (score < bestScore - 1e-6) {
        bestScore = score;
        bestCols = c;
        bestRows = r;
        bestW = fitW;
      }
    }
  }

  const tileWidthMm = roundMm(bestW);
  const tileHeightMm = roundMm(tileWidthMm / safeAspect);
  const adjusted = Math.abs(tileWidthMm - roundMm(safeTargetW)) >= 0.05;

  return {
    cols: bestCols,
    rows: bestRows,
    tileWidthMm,
    tileHeightMm,
    adjusted,
  };
}

/**
 * Part C: 3×3 Seamless Validation Preview checks.
 * Runs all 6 checks on the current tile repeated in a 3×3 mosaic.
 */
export function validateSeamless3x3(
  tileSource: TileSource | null,
  config: PatternConfig,
  clearancePct = 4,
  precomputedAnalysis?: MotifAnalysisResult | null,
): SeamlessValidationReport {
  if (!tileSource) {
    return {
      allPassed: false,
      checks: [
        {
          id: 'complete',
          label: 'Every motif complete',
          passed: false,
          detail: 'Upload artwork to run seamless checks.',
        },
      ],
    };
  }

  const analysis =
    precomputedAnalysis ?? analyzeTileMotifsSync(tileSource, clearancePct);
  const vb = tileSource.viewBox;
  const tileW = Math.max(1, config.tile.widthMm);
  const tileH = tileW / (vb.width / vb.height);
  const scaleX = tileW / vb.width;
  const scaleY = tileH / vb.height;
  const gapX = config.tile.spacingXMm;
  const gapY = config.tile.spacingYMm;
  const stepX = tileW + gapX;
  const stepY = tileH + gapY;

  // Build 3×3 motif boxes in mm
  const mosaicBoxes: MotifBBox[] = [];
  for (let r = 0; r < 3; r += 1) {
    const offsetX =
      config.tile.repeatMode === 'brick' && r % 2 === 1
        ? config.tile.stagger * stepX
        : 0;
    for (let c = 0; c < 3; c += 1) {
      const offsetY =
        config.tile.repeatMode === 'half-drop' && c % 2 === 1
          ? config.tile.stagger * stepY
          : 0;
      const flipX = config.tile.repeatMode === 'mirror' && c % 2 === 1;
      const flipY = config.tile.repeatMode === 'mirror' && r % 2 === 1;
      const ox = c * stepX + offsetX;
      const oy = r * stepY + offsetY;

      for (const m of analysis.motifs) {
        const relX1 = (m.minX - vb.minX) * scaleX;
        const relX2 = (m.maxX - vb.minX) * scaleX;
        const relY1 = (m.minY - vb.minY) * scaleY;
        const relY2 = (m.maxY - vb.minY) * scaleY;

        const x1 = flipX ? tileW - relX2 : relX1;
        const x2 = flipX ? tileW - relX1 : relX2;
        const y1 = flipY ? tileH - relY2 : relY1;
        const y2 = flipY ? tileH - relY1 : relY2;
        mosaicBoxes.push(makeBBox(ox + x1, oy + y1, ox + x2, oy + y2));
      }
    }
  }

  // 1. Every motif complete
  const check1Passed =
    analysis.status === 'complete' && analysis.clippedCount === 0;

  // 2. Horizontal gap consistent across tile boundaries (±1%)
  const leftMm = analysis.margins.left * scaleX;
  const rightMm = analysis.margins.right * scaleX;
  const boundaryGapX = leftMm + rightMm + gapX;
  let horizGapOk = boundaryGapX > 0;
  let horizDetail = `Boundary gap ${boundaryGapX.toFixed(2)} mm`;

  if (analysis.motifs.length >= 2) {
    const sortedX = [...analysis.motifs].sort((a, b) => a.minX - b.minX);
    const innerGapsX: number[] = [];
    for (let i = 0; i < sortedX.length - 1; i += 1) {
      const g = (sortedX[i + 1].minX - sortedX[i].maxX) * scaleX;
      if (g > tileW * 0.01) innerGapsX.push(g);
    }
    if (innerGapsX.length > 0) {
      const avgInnerX =
        innerGapsX.reduce((a, b) => a + b, 0) / innerGapsX.length;
      const diffPct = Math.abs(boundaryGapX - avgInnerX) / tileW;
      horizGapOk = diffPct <= 0.01;
      horizDetail = `Boundary ${boundaryGapX.toFixed(2)} mm vs inner ${avgInnerX.toFixed(2)} mm`;
    }
  } else {
    // Single motif: check symmetry across left/right boundaries
    horizGapOk = Math.abs(leftMm - rightMm) <= tileW * 0.01 && boundaryGapX > 0;
  }

  // 3. Vertical gap consistent across tile boundaries (±1%)
  const topMm = analysis.margins.top * scaleY;
  const bottomMm = analysis.margins.bottom * scaleY;
  const boundaryGapY = topMm + bottomMm + gapY;
  let vertGapOk = boundaryGapY > 0;
  let vertDetail = `Boundary gap ${boundaryGapY.toFixed(2)} mm`;

  if (analysis.motifs.length >= 2) {
    const sortedY = [...analysis.motifs].sort((a, b) => a.minY - b.minY);
    const innerGapsY: number[] = [];
    for (let i = 0; i < sortedY.length - 1; i += 1) {
      const g = (sortedY[i + 1].minY - sortedY[i].maxY) * scaleY;
      if (g > tileH * 0.01) innerGapsY.push(g);
    }
    if (innerGapsY.length > 0) {
      const avgInnerY =
        innerGapsY.reduce((a, b) => a + b, 0) / innerGapsY.length;
      const diffPct = Math.abs(boundaryGapY - avgInnerY) / tileH;
      vertGapOk = diffPct <= 0.01;
      vertDetail = `Boundary ${boundaryGapY.toFixed(2)} mm vs inner ${avgInnerY.toFixed(2)} mm`;
    }
  } else {
    vertGapOk = Math.abs(topMm - bottomMm) <= tileH * 0.01 && boundaryGapY > 0;
  }

  // 4. Corner joins: no overlap and no clipping at the 4 corners of centre tile
  const cornerPts: Array<[number, number]> = [
    [stepX, stepY],
    [stepX + tileW, stepY],
    [stepX, stepY + tileH],
    [stepX + tileW, stepY + tileH],
  ];
  const cornerTol = Math.min(tileW, tileH) * 0.005;
  let cornerClip = false;
  for (const [cx, cy] of cornerPts) {
    for (const mb of mosaicBoxes) {
      if (
        cx >= mb.minX - cornerTol &&
        cx <= mb.maxX + cornerTol &&
        cy >= mb.minY - cornerTol &&
        cy <= mb.maxY + cornerTol
      ) {
        cornerClip = true;
      }
    }
  }
  const cornersOk = !cornerClip && check1Passed;

  // 5. Margins symmetric (left=right, top=bottom, ±1%)
  const marginsOk = analysis.margins.symmetric;

  // 6. No overlapping motifs in 3×3 mosaic
  let hasOverlap = false;
  const overlapEps = Math.min(tileW, tileH) * 0.002;
  for (let i = 0; i < mosaicBoxes.length; i += 1) {
    for (let j = i + 1; j < mosaicBoxes.length; j += 1) {
      const a = mosaicBoxes[i];
      const b = mosaicBoxes[j];
      if (
        a.minX < b.maxX - overlapEps &&
        a.maxX > b.minX + overlapEps &&
        a.minY < b.maxY - overlapEps &&
        a.maxY > b.minY + overlapEps
      ) {
        hasOverlap = true;
        break;
      }
    }
    if (hasOverlap) break;
  }

  const checks: SeamlessCheckItem[] = [
    {
      id: 'complete',
      label: 'Every motif complete',
      passed: check1Passed,
      detail: check1Passed
        ? `${analysis.motifs.length} motif(s) clear of tile edges`
        : analysis.statusLabel,
    },
    {
      id: 'horiz-gap',
      label: 'Horizontal gap consistent (±1%)',
      passed: horizGapOk,
      detail: horizDetail,
    },
    {
      id: 'vert-gap',
      label: 'Vertical gap consistent (±1%)',
      passed: vertGapOk,
      detail: vertDetail,
    },
    {
      id: 'corners',
      label: 'Corner joins clean (no overlap or clipping)',
      passed: cornersOk,
      detail: cornersOk
        ? 'All 4 centre-tile corners sit in clear margin'
        : 'Motif touches or clips at a tile corner',
    },
    {
      id: 'margins',
      label: 'Margins symmetric (L=R, T=B, ±1%)',
      passed: marginsOk,
      detail: `L=${analysis.margins.left.toFixed(1)}, R=${analysis.margins.right.toFixed(1)}, T=${analysis.margins.top.toFixed(1)}, B=${analysis.margins.bottom.toFixed(1)}`,
    },
    {
      id: 'no-overlap',
      label: 'No overlapping motifs',
      passed: !hasOverlap,
      detail: hasOverlap
        ? 'Adjacent tiles overlap in 3×3 repeat'
        : 'All repeated motifs cleanly separated',
    },
  ];

  return {
    allPassed: checks.every((c) => c.passed),
    checks,
  };
}

/**
 * Helper used to build a 3×3 validation LayoutModel using the same layout engine.
 */
export function buildSeamless3x3Config(
  config: PatternConfig,
  tileSource: TileSource,
): PatternConfig {
  const tileW = Math.max(5, config.tile.widthMm);
  const tileH = tileW / tileSource.aspect;
  const stepX = tileW + config.tile.spacingXMm;
  const stepY = tileH + config.tile.spacingYMm;
  const sheetW = roundMm(stepX * 2 + tileW);
  const sheetH = roundMm(stepY * 2 + tileH);

  return {
    ...config,
    paper: {
      ...config.paper,
      preset: 'custom',
      widthMm: sheetW,
      heightMm: sheetH,
      marginMm: 0,
      fullBleed: true,
    },
    copies: {
      count: 1,
      gridMode: 'auto',
      manualCols: 1,
      manualRows: 1,
    },
    sectionContent: {
      mode: 'repeat',
      singleFit: 'fit',
      singleRotationDeg: 0,
    },
    tile: {
      ...config.tile,
      wholeTilesOnly: false,
      countMode: 'manual',
      manualCols: 3,
      manualRows: 3,
      rotationDeg: 0,
    },
  };
}
