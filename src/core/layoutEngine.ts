import { applyColourMapToSvgInnerContent } from './colourEditor';
import { computeWholeTilesUniformSize } from './motifGuard';
import { resolvePaperSizeMm, roundMm } from './paper';
import {
  ColourMap,
  CopiesConfig,
  LayoutModel,
  LayoutSection,
  PatternConfig,
  RectMm,
  TilePlacement,
  TileSource,
} from './types';

function isPrime(n: number): boolean {
  if (n < 2) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  const limit = Math.floor(Math.sqrt(n));
  for (let i = 3; i <= limit; i += 2) {
    if (n % i === 0) return false;
  }
  return true;
}

export function resolveSectionGrid(
  printableWidthMm: number,
  printableHeightMm: number,
  copies: CopiesConfig,
): {
  cols: number;
  rows: number;
  primeWarning: string | null;
  error: string | null;
} {
  const count = Math.max(1, Math.floor(copies.count));

  if (copies.gridMode === 'manual') {
    const mc = Math.max(1, Math.floor(copies.manualCols));
    const mr = Math.max(1, Math.floor(copies.manualRows));
    if (mc * mr !== count) {
      return {
        cols: 1,
        rows: 1,
        primeWarning: null,
        error: `Manual grid (${mc} × ${mr} = ${mc * mr}) does not equal ${count} copies.`,
      };
    }
    return {
      cols: mc,
      rows: mr,
      primeWarning: null,
      error: null,
    };
  }

  if (count === 1) {
    return { cols: 1, rows: 1, primeWarning: null, error: null };
  }

  // Prime N >= 3 forces 1 × N with a warning flag (N = 2 yields 1 × 2 on portrait cleanly)
  if (count >= 3 && isPrime(count)) {
    return {
      cols: 1,
      rows: count,
      primeWarning: `Prime count (${count}) creates unusual section shapes (1 × ${count}). Consider ${count + 1} for balanced cells.`,
      error: null,
    };
  }

  const isSquare = Math.abs(printableWidthMm - printableHeightMm) < 0.01;
  let bestCols = 1;
  let bestRows = count;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let c = 1; c <= count; c += 1) {
    if (count % c !== 0) continue;
    const r = count / c;
    const secW = printableWidthMm / c;
    const secH = printableHeightMm / r;
    const score = Math.abs(Math.log(secW / secH));
    const betterScore = score < bestScore - 1e-9;
    const squarePreferLandscape =
      isSquare &&
      Math.abs(score - bestScore) <= 1e-9 &&
      c >= r &&
      bestCols < bestRows;
    if (betterScore || squarePreferLandscape) {
      bestScore = score;
      bestCols = c;
      bestRows = r;
    }
  }

  return {
    cols: bestCols,
    rows: bestRows,
    primeWarning: null,
    error: null,
  };
}

export function isSectionGridUsable(
  printableWidthMm: number,
  printableHeightMm: number,
  copies: CopiesConfig,
  minSectionSideMm = 20,
): { usable: boolean; secWidthMm: number; secHeightMm: number } {
  const grid = resolveSectionGrid(printableWidthMm, printableHeightMm, copies);
  const secWidthMm = roundMm(printableWidthMm / grid.cols);
  const secHeightMm = roundMm(printableHeightMm / grid.rows);
  return {
    usable:
      secWidthMm >= minSectionSideMm - 1e-4 &&
      secHeightMm >= minSectionSideMm - 1e-4,
    secWidthMm,
    secHeightMm,
  };
}

export function validateCustomCopiesInput(raw: string): {
  valid: boolean;
  value: number | null;
  error: string | null;
} {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return {
      valid: false,
      value: null,
      error: 'Enter a whole number from 1 to 100',
    };
  }
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < 1 || num > 100) {
    return {
      valid: false,
      value: null,
      error: 'Enter a whole number from 1 to 100',
    };
  }
  return { valid: true, value: num, error: null };
}

function rectsOverlap(a: RectMm, b: RectMm): boolean {
  const eps = 1e-4;
  return (
    a.x + a.width > b.x + eps &&
    a.x < b.x + b.width - eps &&
    a.y + a.height > b.y + eps &&
    a.y < b.y + b.height - eps
  );
}

export const MAX_TOTAL_PLACEMENTS = 20000;

function generateCoveringAutoPlacements(
  sectionRect: RectMm,
  config: PatternConfig,
  srcW: number,
  srcH: number,
  candidateWidthMm: number,
): {
  exactCols: number;
  exactRows: number;
  tileWidthMm: number;
  tileHeightMm: number;
  uniformScale: number;
  placements: TilePlacement[];
} {
  const tileWidthMm = roundMm(Math.max(1, candidateWidthMm));
  const uniformScale = tileWidthMm / srcW;
  const tileHeightMm = roundMm(srcH * uniformScale);
  const stepX = Math.max(0.5, tileWidthMm + config.tile.spacingXMm);
  const stepY = Math.max(0.5, tileHeightMm + config.tile.spacingYMm);

  const exactCols = sectionRect.width / stepX;
  const exactRows = sectionRect.height / stepY;

  const rot = config.tile.rotationDeg;
  const repeatMode = config.tile.repeatMode;
  const stagger = config.tile.stagger;

  const offsetXManual = config.tile.originOffsetXMm ?? 0;
  const offsetYManual = config.tile.originOffsetYMm ?? 0;
  const originX =
    config.tile.originMode === 'center'
      ? sectionRect.x + (sectionRect.width - tileWidthMm) / 2 + offsetXManual
      : sectionRect.x + offsetXManual;
  const originY =
    config.tile.originMode === 'center'
      ? sectionRect.y + (sectionRect.height - tileHeightMm) / 2 + offsetYManual
      : sectionRect.y + offsetYManual;

  const rad = (rot * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);
  const rotW = Math.abs(tileWidthMm * cosR) + Math.abs(tileHeightMm * sinR);
  const rotH = Math.abs(tileWidthMm * sinR) + Math.abs(tileHeightMm * cosR);

  // Transform all 4 corners of clip/sectionRect into pattern-grid space around origin
  const corners: Array<[number, number]> = [
    [sectionRect.x, sectionRect.y],
    [sectionRect.x + sectionRect.width, sectionRect.y],
    [sectionRect.x, sectionRect.y + sectionRect.height],
    [sectionRect.x + sectionRect.width, sectionRect.y + sectionRect.height],
  ];
  let minU = Number.POSITIVE_INFINITY;
  let maxU = Number.NEGATIVE_INFINITY;
  let minV = Number.POSITIVE_INFINITY;
  let maxV = Number.NEGATIVE_INFINITY;

  for (const [cx, cy] of corners) {
    const dx = cx - originX;
    const dy = cy - originY;
    const u = dx * cosR + dy * sinR;
    const v = -dx * sinR + dy * cosR;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const hasStaggerOrRot =
    repeatMode === 'half-drop' ||
    repeatMode === 'brick' ||
    Math.abs(rot % 360) > 1e-6;
  const extraPad = hasStaggerOrRot ? 1 : 0;

  const startCol = Math.floor(minU / stepX) - extraPad;
  const endCol = Math.ceil(maxU / stepX) + extraPad;
  const startRow = Math.floor(minV / stepY) - extraPad;
  const endRow = Math.ceil(maxV / stepY) + extraPad;

  const placements: TilePlacement[] = [];
  let idx = 0;

  for (let r = startRow; r <= endRow; r += 1) {
    const rowOdd = ((r % 2) + 2) % 2 === 1;
    const offsetX = repeatMode === 'brick' && rowOdd ? stagger * stepX : 0;

    for (let c = startCol; c <= endCol; c += 1) {
      const colOdd = ((c % 2) + 2) % 2 === 1;
      const offsetY = repeatMode === 'half-drop' && colOdd ? stagger * stepY : 0;

      const uc = c * stepX + offsetX + tileWidthMm / 2;
      const vc = r * stepY + offsetY + tileHeightMm / 2;

      const px = originX + uc * cosR - vc * sinR;
      const py = originY + uc * sinR + vc * cosR;

      const xMm = roundMm(px - tileWidthMm / 2);
      const yMm = roundMm(py - tileHeightMm / 2);

      const tileBounds: RectMm = {
        x: px - rotW / 2,
        y: py - rotH / 2,
        width: rotW,
        height: rotH,
      };

      if (!rectsOverlap(tileBounds, sectionRect)) {
        continue;
      }

      placements.push({
        index: idx++,
        row: r,
        col: c,
        xMm,
        yMm,
        widthMm: tileWidthMm,
        heightMm: tileHeightMm,
        scale: uniformScale,
        rotationDeg: rot,
        flipX: repeatMode === 'mirror' && colOdd,
        flipY: repeatMode === 'mirror' && rowOdd,
      });
    }
  }

  return {
    exactCols,
    exactRows,
    tileWidthMm,
    tileHeightMm,
    uniformScale,
    placements,
  };
}

function computeSectionPlacements(
  sectionRect: RectMm,
  config: PatternConfig,
  source: TileSource | null,
  sectionBudget: number,
): {
  exactCols: number;
  exactRows: number;
  tileWidthMm: number;
  tileHeightMm: number;
  uniformScale: number;
  wholeTileAdjustedFromMm: number | null;
  wholeTileCols?: number;
  wholeTileRows?: number;
  placements: TilePlacement[];
  hitLimit: boolean;
} {
  const vb = source?.viewBox ?? { minX: 0, minY: 0, width: 100, height: 100 };
  const srcW = Math.max(1e-3, vb.width);
  const srcH = Math.max(1e-3, vb.height);
  const srcAspect = srcW / srcH;

  if (config.sectionContent.mode === 'single') {
    const rot = config.sectionContent.singleRotationDeg;
    const rad = (rot * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));

    let uniformScale: number;
    if (config.sectionContent.singleFit === 'fit') {
      const effW = srcW * cos + srcH * sin;
      const effH = srcW * sin + srcH * cos;
      uniformScale = Math.min(sectionRect.width / effW, sectionRect.height / effH);
    } else {
      // 'fill' (cover uniformly and clip to sectionRect)
      uniformScale = Math.max(
        (sectionRect.width * cos + sectionRect.height * sin) / srcW,
        (sectionRect.width * sin + sectionRect.height * cos) / srcH,
      );
    }

    const tileWidthMm = roundMm(srcW * uniformScale);
    const tileHeightMm = roundMm(srcH * uniformScale);
    const xMm = roundMm(sectionRect.x + (sectionRect.width - tileWidthMm) / 2);
    const yMm = roundMm(sectionRect.y + (sectionRect.height - tileHeightMm) / 2);

    return {
      exactCols: 1,
      exactRows: 1,
      tileWidthMm,
      tileHeightMm,
      uniformScale,
      wholeTileAdjustedFromMm: null,
      hitLimit: false,
      placements: [
        {
          index: 0,
          row: 0,
          col: 0,
          xMm,
          yMm,
          widthMm: tileWidthMm,
          heightMm: tileHeightMm,
          scale: uniformScale,
          rotationDeg: rot,
          flipX: false,
          flipY: false,
        },
      ],
    };
  }

  // Repeat mode: strictly uniform scale derived from tile widthMm and source aspect ratio
  const requestedWidthMm = roundMm(Math.max(1, config.tile.widthMm));
  const requestedScale = requestedWidthMm / srcW;
  const requestedHeightMm = roundMm(srcH * requestedScale);
  const reqStepX = Math.max(0.5, requestedWidthMm + config.tile.spacingXMm);
  const reqStepY = Math.max(0.5, requestedHeightMm + config.tile.spacingYMm);
  const exactCols = sectionRect.width / reqStepX;
  const exactRows = sectionRect.height / reqStepY;

  const rot = config.tile.rotationDeg;
  const repeatMode = config.tile.repeatMode;
  const stagger = config.tile.stagger;

  // Whole tiles only (optional toggle in auto mode) — uniform size adjustment + clean grid centering
  if (config.tile.countMode === 'auto' && config.tile.wholeTilesOnly) {
    const extraX = repeatMode === 'brick' ? stagger : 0;
    const extraY = repeatMode === 'half-drop' ? stagger : 0;
    let whole = computeWholeTilesUniformSize(
      sectionRect.width,
      sectionRect.height,
      requestedWidthMm,
      srcAspect,
      config.tile.spacingXMm,
      config.tile.spacingYMm,
      extraX,
      extraY,
    );
    let hitLimit = false;
    if (whole.cols * whole.rows > sectionBudget) {
      hitLimit = true;
      const minAreaPerTile =
        (sectionRect.width * sectionRect.height) / Math.max(1, sectionBudget);
      const minW = Math.max(
        whole.tileWidthMm,
        Math.sqrt(minAreaPerTile * srcAspect) * 1.04,
      );
      whole = computeWholeTilesUniformSize(
        sectionRect.width,
        sectionRect.height,
        minW,
        srcAspect,
        config.tile.spacingXMm,
        config.tile.spacingYMm,
        extraX,
        extraY,
      );
    }

    const tileWidthMm = whole.tileWidthMm;
    const uniformScale = tileWidthMm / srcW;
    const tileHeightMm = roundMm(srcH * uniformScale);
    const stepX = Math.max(0.5, tileWidthMm + config.tile.spacingXMm);
    const stepY = Math.max(0.5, tileHeightMm + config.tile.spacingYMm);

    const cols = whole.cols;
    const rows = whole.rows;
    const totalW =
      (cols - 1 + (rows > 1 ? extraX : 0)) * stepX + tileWidthMm;
    const totalH =
      (rows - 1 + (cols > 1 ? extraY : 0)) * stepY + tileHeightMm;
    const startX = sectionRect.x + Math.max(0, (sectionRect.width - totalW) / 2);
    const startY = sectionRect.y + Math.max(0, (sectionRect.height - totalH) / 2);

    const placements: TilePlacement[] = [];
    let idx = 0;
    for (let r = 0; r < rows; r += 1) {
      const offsetX = repeatMode === 'brick' && r % 2 === 1 ? stagger * stepX : 0;
      for (let c = 0; c < cols; c += 1) {
        const offsetY = repeatMode === 'half-drop' && c % 2 === 1 ? stagger * stepY : 0;
        placements.push({
          index: idx++,
          row: r,
          col: c,
          xMm: roundMm(startX + c * stepX + offsetX),
          yMm: roundMm(startY + r * stepY + offsetY),
          widthMm: tileWidthMm,
          heightMm: tileHeightMm,
          scale: uniformScale,
          rotationDeg: rot,
          flipX: repeatMode === 'mirror' && c % 2 === 1,
          flipY: repeatMode === 'mirror' && r % 2 === 1,
        });
      }
    }

    return {
      exactCols,
      exactRows,
      tileWidthMm,
      tileHeightMm,
      uniformScale,
      wholeTileAdjustedFromMm: whole.adjusted ? requestedWidthMm : null,
      wholeTileCols: cols,
      wholeTileRows: rows,
      placements,
      hitLimit,
    };
  }

  if (config.tile.countMode === 'manual') {
    let tileWidthMm = requestedWidthMm;
    let uniformScale = requestedScale;
    let tileHeightMm = requestedHeightMm;
    let stepX = reqStepX;
    let stepY = reqStepY;

    let cols = Math.max(1, Math.min(200, Math.floor(config.tile.manualCols)));
    let rows = Math.max(1, Math.min(200, Math.floor(config.tile.manualRows)));
    let hitLimit = false;
    if (cols * rows > sectionBudget) {
      hitLimit = true;
      const scaleFactor = Math.sqrt((cols * rows) / Math.max(1, sectionBudget));
      cols = Math.max(1, Math.floor(cols / scaleFactor));
      rows = Math.max(1, Math.floor(sectionBudget / cols));
      tileWidthMm = roundMm(tileWidthMm * scaleFactor);
      uniformScale = tileWidthMm / srcW;
      tileHeightMm = roundMm(srcH * uniformScale);
      stepX = Math.max(0.5, tileWidthMm + config.tile.spacingXMm);
      stepY = Math.max(0.5, tileHeightMm + config.tile.spacingYMm);
    }

    const totalW = (cols - 1) * stepX + tileWidthMm;
    const totalH = (rows - 1) * stepY + tileHeightMm;
    const startX = sectionRect.x + (sectionRect.width - totalW) / 2;
    const startY = sectionRect.y + (sectionRect.height - totalH) / 2;

    const placements: TilePlacement[] = [];
    let idx = 0;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const offsetX = repeatMode === 'brick' && r % 2 === 1 ? stagger * stepX : 0;
        const offsetY = repeatMode === 'half-drop' && c % 2 === 1 ? stagger * stepY : 0;
        placements.push({
          index: idx++,
          row: r,
          col: c,
          xMm: roundMm(startX + c * stepX + offsetX),
          yMm: roundMm(startY + r * stepY + offsetY),
          widthMm: tileWidthMm,
          heightMm: tileHeightMm,
          scale: uniformScale,
          rotationDeg: rot,
          flipX: repeatMode === 'mirror' && c % 2 === 1,
          flipY: repeatMode === 'mirror' && r % 2 === 1,
        });
      }
    }

    return {
      exactCols: cols,
      exactRows: rows,
      tileWidthMm,
      tileHeightMm,
      uniformScale,
      wholeTileAdjustedFromMm: null,
      placements,
      hitLimit,
    };
  }

  // Auto repeat count covering 100% of sectionRect (clipRect), increasing tile size automatically if cap hit
  let candidateW = requestedWidthMm;
  let hitLimit = false;

  // Quick analytical lower bound if initial tile grid would exceed 2x sectionBudget
  const estCount = Math.ceil(exactCols + 2) * Math.ceil(exactRows + 2);
  if (estCount > sectionBudget * 1.5) {
    hitLimit = true;
    const minPitchArea =
      (sectionRect.width * sectionRect.height) / Math.max(1, sectionBudget * 0.92);
    const minTileW = Math.sqrt(minPitchArea * srcAspect);
    if (minTileW > candidateW) {
      candidateW = roundMm(minTileW);
    }
  }

  let result = generateCoveringAutoPlacements(
    sectionRect,
    config,
    srcW,
    srcH,
    candidateW,
  );

  let guardIter = 0;
  while (result.placements.length > sectionBudget && guardIter < 16) {
    hitLimit = true;
    const ratio = result.placements.length / Math.max(1, sectionBudget);
    const factor = Math.max(1.015, Math.sqrt(ratio) * 1.015);
    candidateW = roundMm(Math.max(candidateW + 0.1, candidateW * factor));
    result = generateCoveringAutoPlacements(
      sectionRect,
      config,
      srcW,
      srcH,
      candidateW,
    );
    guardIter += 1;
  }

  return {
    exactCols: result.exactCols,
    exactRows: result.exactRows,
    tileWidthMm: result.tileWidthMm,
    tileHeightMm: result.tileHeightMm,
    uniformScale: result.uniformScale,
    wholeTileAdjustedFromMm: null,
    placements: result.placements,
    hitLimit,
  };
}

export function buildLayout(
  config: PatternConfig,
  source: TileSource | null,
): LayoutModel {
  const { widthMm: pageWidthMm, heightMm: pageHeightMm, effectiveMarginMm } =
    resolvePaperSizeMm(config.paper);

  const printableRect: RectMm = {
    x: effectiveMarginMm,
    y: effectiveMarginMm,
    width: roundMm(Math.max(1, pageWidthMm - effectiveMarginMm * 2)),
    height: roundMm(Math.max(1, pageHeightMm - effectiveMarginMm * 2)),
  };

  const grid = resolveSectionGrid(
    printableRect.width,
    printableRect.height,
    config.copies,
  );

  const sectionW = roundMm(printableRect.width / grid.cols);
  const sectionH = roundMm(printableRect.height / grid.rows);
  const sections: LayoutSection[] = [];

  const totalSections = Math.max(1, grid.cols * grid.rows);
  const sectionBudget = Math.max(1, Math.floor(MAX_TOTAL_PLACEMENTS / totalSections));

  let sectionIdx = 0;
  let anyHitLimit = false;
  let adjustedTileW = 0;
  let adjustedTileH = 0;

  for (let r = 0; r < grid.rows; r += 1) {
    for (let c = 0; c < grid.cols; c += 1) {
      const rect: RectMm = {
        x: roundMm(printableRect.x + c * sectionW),
        y: roundMm(printableRect.y + r * sectionH),
        width: sectionW,
        height: sectionH,
      };
      const content = computeSectionPlacements(rect, config, source, sectionBudget);
      if (content.hitLimit) {
        anyHitLimit = true;
        adjustedTileW = content.tileWidthMm;
        adjustedTileH = content.tileHeightMm;
      }
      sections.push({
        index: sectionIdx,
        row: r,
        col: c,
        rect,
        clipRect: { ...rect },
        clipId: `pp-section-clip-${sectionIdx}`,
        exactCols: content.exactCols,
        exactRows: content.exactRows,
        tileWidthMm: content.tileWidthMm,
        tileHeightMm: content.tileHeightMm,
        uniformScale: content.uniformScale,
        wholeTileAdjustedFromMm: content.wholeTileAdjustedFromMm,
        wholeTileCols: content.wholeTileCols,
        wholeTileRows: content.wholeTileRows,
        placements: content.placements,
      });
      sectionIdx += 1;
    }
  }

  return {
    pageWidthMm,
    pageHeightMm,
    effectiveMarginMm,
    printableRect,
    backgroundColor: config.paper.backgroundColor || '#FFFFFF',
    cols: grid.cols,
    rows: grid.rows,
    primeWarning: grid.primeWarning,
    placementLimitWarning: anyHitLimit
      ? `Placement cap reached (20,000 tiles maximum). Suggested minimum tile width: ${fmt(adjustedTileW)} mm — tile size automatically scaled to ${fmt(adjustedTileW)} × ${fmt(adjustedTileH)} mm to cover the full sheet without dropping edges.`
      : null,
    error: grid.error,
    sections,
  };
}

function fmt(n: number): string {
  const r = Math.round(n * 10000) / 10000;
  return Number.isInteger(r) ? `${r}` : `${r}`;
}

function fmtScale(n: number): string {
  const r = Math.round(n * 1000000) / 1000000;
  return Number.isInteger(r) ? `${r}` : `${r}`;
}

export interface BuildSvgOptions {
  includeGuides?: boolean;
  showRepeatBoundaries?: boolean;
}

export function buildLayoutSVG(
  layoutModel: LayoutModel,
  source: TileSource | null,
  colourMap: ColourMap = {},
  options: BuildSvgOptions = {},
): string {
  const { pageWidthMm, pageHeightMm, backgroundColor, sections, printableRect } =
    layoutModel;
  const includeGuides = options.includeGuides !== false;
  const showRepeatBoundaries = options.showRepeatBoundaries === true;

  const vb = source?.viewBox ?? { minX: 0, minY: 0, width: 100, height: 100 };
  const tileCx = vb.minX + vb.width / 2;
  const tileCy = vb.minY + vb.height / 2;

  let tileInner = '';
  if (source) {
    tileInner =
      source.kind === 'svg'
        ? applyColourMapToSvgInnerContent(source.innerMarkup, colourMap)
        : source.innerMarkup;
  }

  const clipDefs = sections
    .map(
      (sec) =>
        `    <clipPath id="${sec.clipId}"><rect x="${fmt(sec.clipRect.x)}" y="${fmt(sec.clipRect.y)}" width="${fmt(sec.clipRect.width)}" height="${fmt(sec.clipRect.height)}" /></clipPath>`,
    )
    .join('\n');

  const sectionGroups = sections
    .map((sec) => {
      if (!source) {
        return `  <g id="section-${sec.index}" clip-path="url(#${sec.clipId})" />`;
      }
      const uses = sec.placements
        .map((p) => {
          const px = p.xMm + p.widthMm / 2;
          const py = p.yMm + p.heightMm / 2;
          const sx = p.flipX ? -p.scale : p.scale;
          const sy = p.flipY ? -p.scale : p.scale;
          return `    <use href="#pp-tile-source" transform="translate(${fmt(px)}, ${fmt(py)}) rotate(${fmt(p.rotationDeg)}) scale(${fmtScale(sx)}, ${fmtScale(sy)}) translate(${fmt(-tileCx)}, ${fmt(-tileCy)})" />`;
        })
        .join('\n');
      return `  <g id="section-${sec.index}" clip-path="url(#${sec.clipId})">\n${uses}\n  </g>`;
    })
    .join('\n');

  let guidesGroup = '';
  if (includeGuides && (sections.length > 1 || layoutModel.effectiveMarginMm > 0)) {
    const lines: string[] = [];
    if (layoutModel.effectiveMarginMm > 0) {
      lines.push(
        `    <rect x="${fmt(printableRect.x)}" y="${fmt(printableRect.y)}" width="${fmt(printableRect.width)}" height="${fmt(printableRect.height)}" fill="none" stroke="#8771BC" stroke-width="0.25" stroke-dasharray="2 1.5" opacity="0.7" />`,
      );
    }
    const secW = printableRect.width / layoutModel.cols;
    const secH = printableRect.height / layoutModel.rows;
    for (let c = 1; c < layoutModel.cols; c += 1) {
      const x = printableRect.x + c * secW;
      lines.push(
        `    <line x1="${fmt(x)}" y1="${fmt(printableRect.y)}" x2="${fmt(x)}" y2="${fmt(printableRect.y + printableRect.height)}" stroke="#8771BC" stroke-width="0.3" stroke-dasharray="2.5 2" opacity="0.8" />`,
      );
    }
    for (let r = 1; r < layoutModel.rows; r += 1) {
      const y = printableRect.y + r * secH;
      lines.push(
        `    <line x1="${fmt(printableRect.x)}" y1="${fmt(y)}" x2="${fmt(printableRect.x + printableRect.width)}" y2="${fmt(y)}" stroke="#8771BC" stroke-width="0.3" stroke-dasharray="2.5 2" opacity="0.8" />`,
      );
    }
    guidesGroup = `\n  <g id="guides">\n${lines.join('\n')}\n  </g>`;
  }

  let repeatBoundsGroup = '';
  if (showRepeatBoundaries && source) {
    const boxes = sections
      .map((sec) => {
        const rects = sec.placements
          .map((p) => {
            const cx = p.xMm + p.widthMm / 2;
            const cy = p.yMm + p.heightMm / 2;
            const rotAttr =
              p.rotationDeg !== 0
                ? ` transform="rotate(${fmt(p.rotationDeg)}, ${fmt(cx)}, ${fmt(cy)})"`
                : '';
            return `      <rect x="${fmt(p.xMm)}" y="${fmt(p.yMm)}" width="${fmt(p.widthMm)}" height="${fmt(p.heightMm)}"${rotAttr} fill="none" stroke="#C87992" stroke-width="0.25" stroke-dasharray="1.4 1.2" opacity="0.85" />`;
          })
          .join('\n');
        return `    <g clip-path="url(#${sec.clipId})">\n${rects}\n    </g>`;
      })
      .join('\n');
    repeatBoundsGroup = `\n  <g id="preview-repeat-boundaries">\n${boxes}\n  </g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(pageWidthMm)}mm" height="${fmt(pageHeightMm)}mm" viewBox="0 0 ${fmt(pageWidthMm)} ${fmt(pageHeightMm)}">
  <defs>
    <clipPath id="pp-tile-vb-clip"><rect x="${fmt(vb.minX)}" y="${fmt(vb.minY)}" width="${fmt(vb.width)}" height="${fmt(vb.height)}" /></clipPath>
    <g id="pp-tile-source" clip-path="url(#pp-tile-vb-clip)">${tileInner}</g>
${clipDefs}
  </defs>
  <rect x="0" y="0" width="${fmt(pageWidthMm)}" height="${fmt(pageHeightMm)}" fill="${backgroundColor}" />
${sectionGroups}${guidesGroup}${repeatBoundsGroup}
</svg>`;
}
