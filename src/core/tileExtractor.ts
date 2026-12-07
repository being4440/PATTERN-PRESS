import { roundMm } from './paper';
import { PatternSourceConfig, TileSource, ViewBox } from './types';

/**
 * Computes uniform-scale tile dimensions (widthMm, heightMm) given a target width
 * and an active TileSource, guaranteeing aspect ratio preservation.
 */
export function computeUniformTileDimensions(
  targetWidthMm: number,
  source: TileSource | null,
): { widthMm: number; heightMm: number } {
  const aspect = source?.aspect && source.aspect > 0 ? source.aspect : 1;
  const widthMm = roundMm(Math.max(1, targetWidthMm));
  const heightMm = roundMm(widthMm / aspect);
  return { widthMm, heightMm };
}

/**
 * Computes uniform-scale tile dimensions given a target height.
 */
export function computeUniformTileDimensionsFromHeight(
  targetHeightMm: number,
  source: TileSource | null,
): { widthMm: number; heightMm: number } {
  const aspect = source?.aspect && source.aspect > 0 ? source.aspect : 1;
  const heightMm = roundMm(Math.max(1, targetHeightMm));
  const widthMm = roundMm(heightMm * aspect);
  return { widthMm, heightMm };
}

function roundCoord(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Clamps a selection crop rectangle inside the original source's viewBox bounds.
 * Enforces minimum size >= 1 unit and optional 1:1 square lock.
 */
export function clampCropRegion(
  crop: ViewBox,
  bounds: ViewBox,
  lockSquare = false,
): ViewBox {
  const minSize = Math.min(2, Math.min(bounds.width, bounds.height) * 0.1) || 1;
  let width = Number.isFinite(crop.width) ? Math.max(minSize, crop.width) : bounds.width;
  let height = Number.isFinite(crop.height) ? Math.max(minSize, crop.height) : bounds.height;

  width = Math.min(width, bounds.width);
  height = Math.min(height, bounds.height);

  if (lockSquare) {
    const side = Math.min(width, height, bounds.width, bounds.height);
    width = Math.max(minSize, side);
    height = Math.max(minSize, side);
  }

  let minX = Number.isFinite(crop.minX) ? crop.minX : bounds.minX;
  let minY = Number.isFinite(crop.minY) ? crop.minY : bounds.minY;

  minX = Math.max(bounds.minX, Math.min(minX, bounds.minX + bounds.width - width));
  minY = Math.max(bounds.minY, Math.min(minY, bounds.minY + bounds.height - height));

  return {
    minX: roundCoord(minX),
    minY: roundCoord(minY),
    width: roundCoord(width),
    height: roundCoord(height),
  };
}

/**
 * Extracts a tile region purely by cropping the viewBox of the original markup.
 * Never rasterises and never mutates originalSource.
 * For raster uploads, originalSource.innerMarkup is <image .../>, so viewBox cropping
 * crops cleanly through the enclosing <svg viewBox>.
 */
export function extractTileSource(
  originalSource: TileSource,
  cropRegion: ViewBox,
): TileSource {
  const clamped = clampCropRegion(cropRegion, originalSource.viewBox, false);
  const width = Math.max(1, clamped.width);
  const height = Math.max(1, clamped.height);
  const aspect = width / height;

  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${clamped.minX} ${clamped.minY} ${clamped.width} ${clamped.height}" width="${width}" height="${height}">${originalSource.innerMarkup}</svg>`;

  return {
    ...originalSource,
    width: roundCoord(width),
    height: roundCoord(height),
    aspect: Number.isFinite(aspect) && aspect > 0 ? aspect : 1,
    viewBox: clamped,
    svgMarkup,
    innerMarkup: originalSource.innerMarkup,
  };
}

export function resolveActiveTileSource(
  originalSource: TileSource | null,
  patternSource: PatternSourceConfig,
): TileSource | null {
  if (!originalSource) return null;
  if (patternSource.mode === 'extract' && patternSource.cropRegion) {
    return extractTileSource(originalSource, patternSource.cropRegion);
  }
  return originalSource;
}
