import { getMaxMotifOrTileSizeMm, getShorterSideMm } from '../../../lib/paperSizes';
import { normalizeHexStrict } from '../colourUtils';
import {
  ControlSchemaItem,
  LinesSettings,
  LinesStyle,
  PageSpec,
  PatternGenerator,
  SVGFragment,
} from '../types';

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function resolveEffectiveLinesAngle(settings: LinesSettings): number {
  switch (settings.style) {
    case 'vertical':
      return 90;
    case 'horizontal':
      return 0;
    case 'diagonal':
      return 45;
    case 'custom':
    default:
      return Math.max(0, Math.min(180, settings.angleDeg));
  }
}

export function getLinesAngleForStyle(
  style: LinesStyle,
  currentAngle: number,
): number {
  switch (style) {
    case 'vertical':
      return 90;
    case 'horizontal':
      return 0;
    case 'diagonal':
      return 45;
    case 'custom':
    default:
      return currentAngle;
  }
}

export const linesDefaultSettings: LinesSettings = {
  style: 'vertical',
  colour: '#8771BC',
  thicknessMm: 1.5,
  spacingMm: 10,
  angleDeg: 90,
};

export const linesControlsSchema: ControlSchemaItem<LinesSettings>[] = [
  {
    id: 'style',
    type: 'segmented',
    label: 'Line direction',
    options: [
      { value: 'vertical', label: 'Vertical' },
      { value: 'horizontal', label: 'Horizontal' },
      { value: 'diagonal', label: 'Diagonal 45°' },
      { value: 'custom', label: 'Custom angle' },
    ],
  },
  {
    id: 'colour',
    type: 'colour',
    label: 'Line colour',
  },
  {
    id: 'thicknessMm',
    type: 'slider',
    label: 'Thickness',
    min: 0.1,
    max: 10,
    step: 0.1,
    unit: 'mm',
  },
  {
    id: 'spacingMm',
    type: 'slider',
    label: 'Spacing',
    min: 1,
    max: 60,
    step: 0.5,
    unit: 'mm',
  },
  {
    id: 'angleDeg',
    type: 'angle',
    label: 'Angle',
    min: 0,
    max: 180,
    step: 1,
    unit: '°',
    disabledWhen: (s) => s.style !== 'custom',
  },
];

export const linesGenerator: PatternGenerator<LinesSettings> = {
  id: 'lines',
  label: 'Lines',
  defaultSettings: linesDefaultSettings,
  controlsSchema: linesControlsSchema,
  generate(settings: LinesSettings, page: PageSpec): SVGFragment {
    const colour = normalizeHexStrict(settings.colour) ?? '#8771BC';
    const maxThickness = Math.max(0.5, Math.min(10, getShorterSideMm(page) * 0.2));
    const maxSpacing = Math.max(1, getMaxMotifOrTileSizeMm(page));
    const thickness = round4(Math.max(0.1, Math.min(maxThickness, settings.thicknessMm)));
    const spacing = round4(Math.max(1, Math.min(maxSpacing, settings.spacingMm)));
    const angleDeg = round4(resolveEffectiveLinesAngle(settings));

    const cx = round4(page.widthMm / 2);
    const cy = round4(page.heightMm / 2);
    const rad = (angleDeg * Math.PI) / 180;
    const absSin = Math.abs(Math.sin(rad));
    const absCos = Math.abs(Math.cos(rad));

    // Perpendicular half-span needed to cover all 4 page corners at angleDeg
    const maxPerp = (page.widthMm / 2) * absSin + (page.heightMm / 2) * absCos;
    // Circumscribed half-diagonal of page so every line spans past all 4 corners
    const halfLen = round4(Math.hypot(page.widthMm, page.heightMm) / 2 + thickness);

    const kMax = Math.min(4000, Math.ceil(maxPerp / spacing));
    const lineNodes: string[] = [];

    for (let k = -kMax; k <= kMax; k += 1) {
      const yOffset = round4(cy + k * spacing);
      const x1 = round4(cx - halfLen);
      const x2 = round4(cx + halfLen);
      lineNodes.push(
        `    <line x1="${x1}" y1="${yOffset}" x2="${x2}" y2="${yOffset}" />`,
      );
    }

    const clipId = `cp-lines-clip-${page.widthMm}x${page.heightMm}`;
    const defs = `    <clipPath id="${clipId}"><rect x="0" y="0" width="${page.widthMm}" height="${page.heightMm}" /></clipPath>`;
    const elements = [
      `  <g clip-path="url(#${clipId})">`,
      `    <g transform="rotate(${angleDeg} ${cx} ${cy})" stroke="${colour}" stroke-width="${thickness}" stroke-linecap="butt" fill="none">`,
      ...lineNodes,
      `    </g>`,
      `  </g>`,
    ].join('\n');

    return { defs, elements };
  },
};
