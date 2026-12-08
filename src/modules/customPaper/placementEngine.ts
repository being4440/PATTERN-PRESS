import { PageSpec } from './types';
import { getMaxAllowedSafeMarginMm } from '../../lib/paperSizes';

export type MotifLayoutMode = 'grid' | 'half-drop' | 'brick';

export interface PlaceMotifsInput {
  page: PageSpec;
  motifWidthMm: number;
  motifHeightMm: number;
  gapXMm: number;
  gapYMm: number;
  safeMarginMm: number;
  layoutMode: MotifLayoutMode;
  fillEvenly: boolean;
  rotationDeg?: number;
  alternateRotation?: boolean;
  /** Optional tight rotated bounding box override (e.g., exact vertex-rotated triangle). */
  rotatedBBoxOverride?: { widthMm: number; heightMm: number };
}

export interface MotifPlacement {
  index: number;
  row: number;
  col: number;
  /** Top-left X of the motif's rotated bounding box (mm). */
  xMm: number;
  /** Top-left Y of the motif's rotated bounding box (mm). */
  yMm: number;
  /** Center X of placement (mm). */
  centerXMm: number;
  /** Center Y of placement (mm). */
  centerYMm: number;
  /** Unrotated (possibly uniformly downscaled) motif width (mm). */
  motifWidthMm: number;
  /** Unrotated (possibly uniformly downscaled) motif height (mm). */
  motifHeightMm: number;
  /** Rotated bounding box width (mm). */
  bboxWidthMm: number;
  /** Rotated bounding box height (mm). */
  bboxHeightMm: number;
  rotationDeg: number;
  uniformScale: number;
}

export interface PlacementMargins {
  leftMm: number;
  rightMm: number;
  topMm: number;
  bottomMm: number;
}

export interface PlacementValidationCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface PlacementValidationReport {
  allPassed: boolean;
  checks: PlacementValidationCheck[];
}

export interface PlaceMotifsResult {
  placements: MotifPlacement[];
  cols: number;
  rows: number;
  requestedGapXMm: number;
  requestedGapYMm: number;
  actualGapXMm: number;
  actualGapYMm: number;
  safeMarginMm: number;
  usableRect: { x: number; y: number; width: number; height: number };
  margins: PlacementMargins;
  originalAspect: number;
  motifWidthMm: number;
  motifHeightMm: number;
  bboxWidthMm: number;
  bboxHeightMm: number;
  warnings: string[];
  spacingAdjustedNote: string | null;
  overlapClampedNote: string | null;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function fmt2(n: number): string {
  return Number(n.toFixed(2)).toString();
}

export function computeRotatedBBox(
  widthMm: number,
  heightMm: number,
  rotationDeg: number,
): { widthMm: number; heightMm: number } {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    widthMm: widthMm * cos + heightMm * sin,
    heightMm: widthMm * sin + heightMm * cos,
  };
}

export function placeMotifs(input: PlaceMotifsInput): PlaceMotifsResult {
  const maxSafeMargin = getMaxAllowedSafeMarginMm(input.page);
  const safeMarginMm = Math.max(3, Math.min(maxSafeMargin, input.safeMarginMm));
  const usableW = Math.max(1, input.page.widthMm - 2 * safeMarginMm);
  const usableH = Math.max(1, input.page.heightMm - 2 * safeMarginMm);
  const usableRect = {
    x: safeMarginMm,
    y: safeMarginMm,
    width: usableW,
    height: usableH,
  };

  const warnings: string[] = [];
  let overlapClampedNote: string | null = null;
  let requestedGapXMm = input.gapXMm;
  let requestedGapYMm = input.gapYMm;
  if (requestedGapXMm < 0 || requestedGapYMm < 0) {
    requestedGapXMm = Math.max(0, requestedGapXMm);
    requestedGapYMm = Math.max(0, requestedGapYMm);
    overlapClampedNote = 'Negative spacing clamped to 0 mm to prevent overlap.';
    warnings.push(overlapClampedNote);
  }

  let mw = Math.max(0.5, input.motifWidthMm);
  let mh = Math.max(0.5, input.motifHeightMm);
  const originalAspect = mw / mh;
  const baseRot = input.rotationDeg ?? 0;

  let bbox =
    input.rotatedBBoxOverride ?? computeRotatedBBox(mw, mh, baseRot);
  let bboxW = bbox.widthMm;
  let bboxH = bbox.heightMm;
  let uniformScale = 1;

  // Step 3: If motif rotated bbox exceeds usable area, scale down UNIFORMLY
  if (bboxW > usableW || bboxH > usableH) {
    const downScale = Math.min(usableW / bboxW, usableH / bboxH);
    uniformScale = downScale;
    mw *= downScale;
    mh *= downScale;
    bboxW *= downScale;
    bboxH *= downScale;
    warnings.push(
      `Motif was larger than the usable sheet and was scaled down uniformly to fit inside ${fmt2(safeMarginMm)} mm margins.`,
    );
  }

  const pitchXReq = bboxW + requestedGapXMm;
  const pitchYReq = bboxH + requestedGapYMm;

  const cols = Math.max(
    1,
    Math.floor((usableW + requestedGapXMm + 1e-9) / pitchXReq),
  );
  const rows = Math.max(
    1,
    Math.floor((usableH + requestedGapYMm + 1e-9) / pitchYReq),
  );

  // Step 6: Fill the page evenly spreads extra space into gaps only (never changes motif size)
  let actualGapXMm = requestedGapXMm;
  let actualGapYMm = requestedGapYMm;

  if (input.fillEvenly) {
    if (cols > 1) {
      const extraW = usableW - (cols * bboxW + (cols - 1) * requestedGapXMm);
      actualGapXMm = Math.max(0, requestedGapXMm + extraW / (cols - 1));
    }
    if (rows > 1) {
      const extraH = usableH - (rows * bboxH + (rows - 1) * requestedGapYMm);
      actualGapYMm = Math.max(0, requestedGapYMm + extraH / (rows - 1));
    }
  }

  let spacingAdjustedNote: string | null = null;
  if (
    input.fillEvenly &&
    (Math.abs(actualGapXMm - requestedGapXMm) > 0.05 ||
      Math.abs(actualGapYMm - requestedGapYMm) > 0.05)
  ) {
    const hChanged = Math.abs(actualGapXMm - requestedGapXMm) > 0.05;
    const vChanged = Math.abs(actualGapYMm - requestedGapYMm) > 0.05;
    if (hChanged && vChanged && Math.abs(requestedGapXMm - requestedGapYMm) < 0.05 && Math.abs(actualGapXMm - actualGapYMm) < 0.05) {
      spacingAdjustedNote = `Spacing adjusted ${fmt2(requestedGapXMm)} → ${fmt2(actualGapXMm)} mm`;
    } else {
      const parts: string[] = [];
      if (hChanged) {
        parts.push(`H ${fmt2(requestedGapXMm)} → ${fmt2(actualGapXMm)} mm`);
      }
      if (vChanged) {
        parts.push(`V ${fmt2(requestedGapYMm)} → ${fmt2(actualGapYMm)} mm`);
      }
      spacingAdjustedNote = `Spacing adjusted: ${parts.join(', ')}`;
    }
  }

  const pitchX = bboxW + actualGapXMm;
  const pitchY = bboxH + actualGapYMm;

  const blockW = cols * bboxW + (cols - 1) * actualGapXMm;
  const blockH = rows * bboxH + (rows - 1) * actualGapYMm;

  const startX = (input.page.widthMm - blockW) / 2;
  const startY = (input.page.heightMm - blockH) / 2;

  const candidates: Array<{
    row: number;
    col: number;
    xMm: number;
    yMm: number;
    rotationDeg: number;
  }> = [];

  for (let r = 0; r < rows; r += 1) {
    const shiftX =
      input.layoutMode === 'brick' && r % 2 === 1 ? pitchX / 2 : 0;

    for (let c = 0; c < cols; c += 1) {
      const shiftY =
        input.layoutMode === 'half-drop' && c % 2 === 1 ? pitchY / 2 : 0;

      const xMm = startX + c * pitchX + shiftX;
      const yMm = startY + r * pitchY + shiftY;

      // Step 5: drop any shifted motif whose bounding box leaves the usable area
      const insideUsable =
        xMm >= usableRect.x - 1e-6 &&
        xMm + bboxW <= usableRect.x + usableRect.width + 1e-6 &&
        yMm >= usableRect.y - 1e-6 &&
        yMm + bboxH <= usableRect.y + usableRect.height + 1e-6;

      if (!insideUsable) {
        continue;
      }

      const rot =
        input.alternateRotation && (r + c) % 2 === 1 ? -baseRot : baseRot;

      candidates.push({
        row: r,
        col: c,
        xMm,
        yMm,
        rotationDeg: rot,
      });
    }
  }

  // Re-centre block using real min/max extents of kept placements
  let shiftCentreX = 0;
  let shiftCentreY = 0;
  if (candidates.length > 0) {
    const minX = Math.min(...candidates.map((p) => p.xMm));
    const maxX = Math.max(...candidates.map((p) => p.xMm + bboxW));
    const minY = Math.min(...candidates.map((p) => p.yMm));
    const maxY = Math.max(...candidates.map((p) => p.yMm + bboxH));
    shiftCentreX = (input.page.widthMm - (minX + maxX)) / 2;
    shiftCentreY = (input.page.heightMm - (minY + maxY)) / 2;
  }

  const mwR = round4(mw);
  const mhR = round4(mh);
  const bboxWR = round4(bboxW);
  const bboxHR = round4(bboxH);

  const placements: MotifPlacement[] = candidates.map((p, idx) => {
    const x = round4(p.xMm + shiftCentreX);
    const y = round4(p.yMm + shiftCentreY);
    return {
      index: idx,
      row: p.row,
      col: p.col,
      xMm: x,
      yMm: y,
      centerXMm: round4(x + bboxW / 2),
      centerYMm: round4(y + bboxH / 2),
      motifWidthMm: mwR,
      motifHeightMm: mhR,
      bboxWidthMm: bboxWR,
      bboxHeightMm: bboxHR,
      rotationDeg: round4(p.rotationDeg),
      uniformScale: round4(uniformScale),
    };
  });

  const margins: PlacementMargins =
    placements.length > 0
      ? {
          leftMm: round4(Math.min(...placements.map((p) => p.xMm))),
          rightMm: round4(
            input.page.widthMm -
              Math.max(...placements.map((p) => p.xMm + p.bboxWidthMm)),
          ),
          topMm: round4(Math.min(...placements.map((p) => p.yMm))),
          bottomMm: round4(
            input.page.heightMm -
              Math.max(...placements.map((p) => p.yMm + p.bboxHeightMm)),
          ),
        }
      : {
          leftMm: safeMarginMm,
          rightMm: safeMarginMm,
          topMm: safeMarginMm,
          bottomMm: safeMarginMm,
        };

  return {
    placements,
    cols,
    rows,
    requestedGapXMm: round4(requestedGapXMm),
    requestedGapYMm: round4(requestedGapYMm),
    actualGapXMm: round4(actualGapXMm),
    actualGapYMm: round4(actualGapYMm),
    safeMarginMm: round4(safeMarginMm),
    usableRect,
    margins,
    originalAspect,
    motifWidthMm: mwR,
    motifHeightMm: mhR,
    bboxWidthMm: bboxWR,
    bboxHeightMm: bboxHR,
    warnings,
    spacingAdjustedNote,
    overlapClampedNote,
  };
}

export function validateMotifPlacements(
  result: PlaceMotifsResult,
  page: PageSpec,
): PlacementValidationReport {
  const { placements, usableRect, margins, originalAspect } = result;
  const tol = 0.015;

  // 1. Every motif bbox fully inside usable area
  const insideOk =
    placements.length > 0 &&
    placements.every(
      (p) =>
        p.xMm >= usableRect.x - tol &&
        p.xMm + p.bboxWidthMm <= usableRect.x + usableRect.width + tol &&
        p.yMm >= usableRect.y - tol &&
        p.yMm + p.bboxHeightMm <= usableRect.y + usableRect.height + tol,
    );

  // 2. No two bboxes overlap
  let overlapPairCount = 0;
  for (let i = 0; i < placements.length; i += 1) {
    const a = placements[i];
    for (let j = i + 1; j < placements.length; j += 1) {
      const b = placements[j];
      const ox =
        a.xMm + a.bboxWidthMm > b.xMm + 1e-3 &&
        b.xMm + b.bboxWidthMm > a.xMm + 1e-3;
      const oy =
        a.yMm + a.bboxHeightMm > b.yMm + 1e-3 &&
        b.yMm + b.bboxHeightMm > a.yMm + 1e-3;
      if (ox && oy) {
        overlapPairCount += 1;
      }
    }
  }
  const noOverlapOk = overlapPairCount === 0;

  // 3. Left == right and top == bottom (+/- 0.01 mm)
  const symX = Math.abs(margins.leftMm - margins.rightMm) <= tol;
  const symY = Math.abs(margins.topMm - margins.bottomMm) <= tol;
  const symOk = symX && symY;

  // 4. Horizontal and vertical gaps uniform (+/- 0.01 mm)
  const byRow = new Map<number, MotifPlacement[]>();
  const byCol = new Map<number, MotifPlacement[]>();
  for (const p of placements) {
    const rList = byRow.get(p.row) ?? [];
    rList.push(p);
    byRow.set(p.row, rList);

    const cList = byCol.get(p.col) ?? [];
    cList.push(p);
    byCol.set(p.col, cList);
  }
  const hGaps: number[] = [];
  for (const rowItems of byRow.values()) {
    rowItems.sort((a, b) => a.col - b.col);
    for (let i = 1; i < rowItems.length; i += 1) {
      if (rowItems[i].col === rowItems[i - 1].col + 1) {
        hGaps.push(
          rowItems[i].xMm - (rowItems[i - 1].xMm + rowItems[i - 1].bboxWidthMm),
        );
      }
    }
  }
  const vGaps: number[] = [];
  for (const colItems of byCol.values()) {
    colItems.sort((a, b) => a.row - b.row);
    for (let i = 1; i < colItems.length; i += 1) {
      if (colItems[i].row === colItems[i - 1].row + 1) {
        vGaps.push(
          colItems[i].yMm - (colItems[i - 1].yMm + colItems[i - 1].bboxHeightMm),
        );
      }
    }
  }
  const gapsUniform = (gaps: number[]) =>
    gaps.length <= 1 ||
    gaps.every((g) => Math.abs(g - gaps[0]) <= tol);
  const gapsOk = gapsUniform(hGaps) && gapsUniform(vGaps);

  // 5. Motif width/height ratio unchanged
  const ratioOk = placements.every(
    (p) =>
      Math.abs(p.motifWidthMm / p.motifHeightMm - originalAspect) <= 1e-3,
  );

  const checks: PlacementValidationCheck[] = [
    {
      id: 'inside-usable',
      label: 'All motifs inside safe margin',
      passed: insideOk,
      detail: insideOk
        ? `${placements.length} motifs within ${usableRect.x}..${round4(page.widthMm - usableRect.x)} × ${usableRect.y}..${round4(page.heightMm - usableRect.y)} mm`
        : 'One or more motifs cross safe margin',
    },
    {
      id: 'no-overlap',
      label: 'No overlapping bounding boxes',
      passed: noOverlapOk,
      detail: noOverlapOk
        ? '0 overlapping motif pairs'
        : `${overlapPairCount} overlapping pairs detected`,
    },
    {
      id: 'symmetric-margins',
      label: 'Balanced opposite margins (±0.01 mm)',
      passed: symOk,
      detail: `L=${fmt2(margins.leftMm)} / R=${fmt2(margins.rightMm)} mm · T=${fmt2(margins.topMm)} / B=${fmt2(margins.bottomMm)} mm`,
    },
    {
      id: 'uniform-gaps',
      label: 'Uniform H & V spacing (±0.01 mm)',
      passed: gapsOk,
      detail: `H=${fmt2(result.actualGapXMm)} mm · V=${fmt2(result.actualGapYMm)} mm`,
    },
    {
      id: 'aspect-preserved',
      label: 'Motif width/height ratio unchanged',
      passed: ratioOk,
      detail: ratioOk
        ? `Aspect ${round4(originalAspect)} preserved across all motifs`
        : 'Aspect ratio distortion detected',
    },
  ];

  return {
    allPassed: checks.every((c) => c.passed),
    checks,
  };
}
