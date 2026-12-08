import { getMaxMotifOrTileSizeMm } from '../../../lib/paperSizes';
import { normalizeHexStrict } from '../colourUtils';
import { PlaceMotifsResult, placeMotifs } from '../placementEngine';
import {
  ControlSchemaItem,
  GeometricSettings,
  PageSpec,
  PatternGenerator,
  SVGFragment,
} from '../types';

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

const SQRT3_OVER_2 = Math.sqrt(3) / 2;

export function computeEquilateralTriangleBounds(
  widthMm: number,
  rotationDeg: number,
): {
  unrotatedWidthMm: number;
  unrotatedHeightMm: number;
  bboxWidthMm: number;
  bboxHeightMm: number;
  pivotOffsetXMm: number;
  pivotOffsetYMm: number;
} {
  const w = Math.max(1, widthMm);
  const h = w * SQRT3_OVER_2;
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Equilateral triangle vertices centred around unrotated bbox centre (0, 0)
  const verts: Array<[number, number]> = [
    [0, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ];

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const [vx, vy] of verts) {
    const rx = vx * cos - vy * sin;
    const ry = vx * sin + vy * cos;
    if (rx < minX) minX = rx;
    if (rx > maxX) maxX = rx;
    if (ry < minY) minY = ry;
    if (ry > maxY) maxY = ry;
  }

  return {
    unrotatedWidthMm: w,
    unrotatedHeightMm: h,
    bboxWidthMm: maxX - minX,
    bboxHeightMm: maxY - minY,
    pivotOffsetXMm: (minX + maxX) / 2,
    pivotOffsetYMm: (minY + maxY) / 2,
  };
}

export function computeGeometricPlacement(
  settings: GeometricSettings,
  page: PageSpec,
): {
  result: PlaceMotifsResult;
  pivotOffsetXMm: number;
  pivotOffsetYMm: number;
} {
  const maxSize = Math.max(3, getMaxMotifOrTileSizeMm(page));
  const size = Math.max(3, Math.min(maxSize, settings.sizeMm));
  const rot = settings.rotationDeg ?? 0;

  if (settings.shape === 'circle') {
    const result = placeMotifs({
      page,
      motifWidthMm: size,
      motifHeightMm: size,
      gapXMm: settings.gapXMm,
      gapYMm: settings.gapYMm,
      safeMarginMm: settings.safeMarginMm,
      layoutMode: settings.layoutMode,
      fillEvenly: settings.fillEvenly,
      rotationDeg: rot,
      rotatedBBoxOverride: { widthMm: size, heightMm: size },
    });
    return { result, pivotOffsetXMm: 0, pivotOffsetYMm: 0 };
  }

  const tri = computeEquilateralTriangleBounds(size, rot);
  const result = placeMotifs({
    page,
    motifWidthMm: tri.unrotatedWidthMm,
    motifHeightMm: tri.unrotatedHeightMm,
    gapXMm: settings.gapXMm,
    gapYMm: settings.gapYMm,
    safeMarginMm: settings.safeMarginMm,
    layoutMode: settings.layoutMode,
    fillEvenly: settings.fillEvenly,
    rotationDeg: rot,
    rotatedBBoxOverride: {
      widthMm: tri.bboxWidthMm,
      heightMm: tri.bboxHeightMm,
    },
  });

  const scale = result.placements[0]?.uniformScale ?? 1;
  return {
    result,
    pivotOffsetXMm: tri.pivotOffsetXMm * scale,
    pivotOffsetYMm: tri.pivotOffsetYMm * scale,
  };
}

export const geometricDefaultSettings: GeometricSettings = {
  shape: 'triangle',
  colour: '#8771BC',
  sizeMm: 18,
  gapXMm: 10,
  gapYMm: 10,
  rotationDeg: 0,
  layoutMode: 'grid',
  safeMarginMm: 6,
  fillEvenly: true,
};

export const geometricControlsSchema: ControlSchemaItem<GeometricSettings>[] = [
  {
    id: 'shape',
    type: 'segmented',
    label: 'Shape',
    options: [
      { value: 'triangle', label: 'Triangle' },
      { value: 'circle', label: 'Circle' },
    ],
  },
  { id: 'colour', type: 'colour', label: 'Shape colour' },
  {
    id: 'sizeMm',
    type: 'slider',
    label: 'Size',
    min: 3,
    max: 60,
    step: 0.5,
    unit: 'mm',
  },
  {
    id: 'gapXMm',
    type: 'slider',
    label: 'Horizontal spacing',
    min: 0,
    max: 50,
    step: 0.5,
    unit: 'mm',
  },
  {
    id: 'gapYMm',
    type: 'slider',
    label: 'Vertical spacing',
    min: 0,
    max: 50,
    step: 0.5,
    unit: 'mm',
  },
  {
    id: 'rotationDeg',
    type: 'angle',
    label: 'Rotation',
    min: 0,
    max: 360,
    step: 1,
    unit: '°',
  },
  {
    id: 'layoutMode',
    type: 'segmented',
    label: 'Layout',
    options: [
      { value: 'grid', label: 'Grid' },
      { value: 'half-drop', label: 'Half-drop' },
      { value: 'brick', label: 'Brick' },
    ],
  },
  {
    id: 'safeMarginMm',
    type: 'slider',
    label: 'Edge safe margin',
    min: 3,
    max: 20,
    step: 0.5,
    unit: 'mm',
  },
  {
    id: 'fillEvenly',
    type: 'toggle',
    label: 'Fill the page evenly',
  },
];

export const geometricGenerator: PatternGenerator<GeometricSettings> = {
  id: 'geometric',
  label: 'Geometric Shapes',
  defaultSettings: geometricDefaultSettings,
  controlsSchema: geometricControlsSchema,
  generate(settings: GeometricSettings, page: PageSpec): SVGFragment {
    const colour = normalizeHexStrict(settings.colour) ?? '#8771BC';
    const { result, pivotOffsetXMm, pivotOffsetYMm } =
      computeGeometricPlacement(settings, page);
    const symId = `cp-geo-sym-${settings.shape}-${page.widthMm}x${page.heightMm}`;

    let symbolMarkup: string;
    if (settings.shape === 'circle') {
      symbolMarkup = [
        `    <symbol id="${symId}" viewBox="0 0 100 100">`,
        `      <circle cx="50" cy="50" r="50" fill="${colour}" />`,
        `    </symbol>`,
      ].join('\n');
    } else {
      const vbH = round4(100 * SQRT3_OVER_2);
      symbolMarkup = [
        `    <symbol id="${symId}" viewBox="0 0 100 ${vbH}">`,
        `      <polygon points="50,0 100,${vbH} 0,${vbH}" fill="${colour}" />`,
        `    </symbol>`,
      ].join('\n');
    }

    const uses = result.placements.map((p) => {
      const mw = p.motifWidthMm;
      const mh = p.motifHeightMm;
      const px = round4(p.centerXMm - pivotOffsetXMm);
      const py = round4(p.centerYMm - pivotOffsetYMm);
      if (settings.shape === 'circle' || Math.abs(p.rotationDeg) < 1e-4) {
        const x = round4(px - mw / 2);
        const y = round4(py - mh / 2);
        return `    <use href="#${symId}" x="${x}" y="${y}" width="${mw}" height="${mh}" />`;
      }
      const x = round4(-mw / 2);
      const y = round4(-mh / 2);
      return `    <use href="#${symId}" x="${x}" y="${y}" width="${mw}" height="${mh}" transform="translate(${px} ${py}) rotate(${p.rotationDeg})" />`;
    });

    return {
      defs: symbolMarkup,
      elements: uses.join('\n'),
    };
  },
};
