import { getMaxMotifOrTileSizeMm } from '../../../lib/paperSizes';
import { normalizeHexStrict, shadeHex, tintHex } from '../colourUtils';
import { PlaceMotifsResult, placeMotifs } from '../placementEngine';
import {
  BowsSettings,
  ControlSchemaItem,
  PageSpec,
  PatternGenerator,
  SVGFragment,
} from '../types';

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export const BOW_VIEWBOX = {
  minX: -48,
  minY: -34,
  width: 96,
  height: 72,
};

export function buildBowSymbolInner(colour: string): string {
  const main = normalizeHexStrict(colour) ?? '#C87992';
  const knotShade = shadeHex(main, 0.24);
  const innerTint = tintHex(main, 0.36);

  // Drawn on left half (x <= 0), mirrored exactly about vertical axis x = 0
  const halfGeometry = [
    `        <path d="M -4 4 L -14 38 L -26 28 L -38 38 L -18 4 Z" fill="${main}" />`,
    `        <path d="M -4 -5 C -14 -24, -22 -34, -34 -34 C -44 -34, -48 -20, -48 -6 C -48 10, -34 18, -22 14 C -14 11, -8 8, -4 5 Z" fill="${main}" />`,
    `        <path d="M -9 -2 C -17 -16, -29 -19, -35 -6 C -37 3, -25 8, -9 3 Z" fill="${innerTint}" opacity="0.72" />`,
  ].join('\n');

  return [
    `      <g id="bow-left">`,
    halfGeometry,
    `      </g>`,
    `      <g transform="scale(-1 1)">`,
    halfGeometry,
    `      </g>`,
    `      <rect x="-9" y="-9" width="18" height="18" rx="4.5" fill="${knotShade}" />`,
    `      <rect x="-5" y="-5" width="10" height="10" rx="2.5" fill="${innerTint}" opacity="0.35" />`,
  ].join('\n');
}

export function computeBowsPlacement(
  settings: BowsSettings,
  page: PageSpec,
): PlaceMotifsResult {
  const maxSize = Math.max(8, getMaxMotifOrTileSizeMm(page));
  const mw = Math.max(8, Math.min(maxSize, settings.sizeMm));
  const mh = mw * (BOW_VIEWBOX.height / BOW_VIEWBOX.width);
  return placeMotifs({
    page,
    motifWidthMm: mw,
    motifHeightMm: mh,
    gapXMm: settings.gapXMm,
    gapYMm: settings.gapYMm,
    safeMarginMm: settings.safeMarginMm,
    layoutMode: settings.layoutMode,
    fillEvenly: settings.fillEvenly,
    rotationDeg: settings.rotationDeg ?? 0,
  });
}

export const bowsDefaultSettings: BowsSettings = {
  colour: '#C87992',
  sizeMm: 22,
  gapXMm: 10,
  gapYMm: 10,
  rotationDeg: 0,
  layoutMode: 'grid',
  safeMarginMm: 6,
  fillEvenly: true,
};

export const bowsControlsSchema: ControlSchemaItem<BowsSettings>[] = [
  { id: 'colour', type: 'colour', label: 'Bow colour' },
  {
    id: 'sizeMm',
    type: 'slider',
    label: 'Size',
    min: 8,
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

export const bowsGenerator: PatternGenerator<BowsSettings> = {
  id: 'bows',
  label: 'Bows',
  defaultSettings: bowsDefaultSettings,
  controlsSchema: bowsControlsSchema,
  generate(settings: BowsSettings, page: PageSpec): SVGFragment {
    const result = computeBowsPlacement(settings, page);
    const symId = `cp-bow-sym-${page.widthMm}x${page.heightMm}`;
    const vb = `${BOW_VIEWBOX.minX} ${BOW_VIEWBOX.minY} ${BOW_VIEWBOX.width} ${BOW_VIEWBOX.height}`;
    const defs = [
      `    <symbol id="${symId}" viewBox="${vb}">`,
      buildBowSymbolInner(settings.colour),
      `    </symbol>`,
    ].join('\n');

    const uses = result.placements.map((p) => {
      const mw = p.motifWidthMm;
      const mh = p.motifHeightMm;
      if (Math.abs(p.rotationDeg) < 1e-4) {
        const x = round4(p.centerXMm - mw / 2);
        const y = round4(p.centerYMm - mh / 2);
        return `    <use href="#${symId}" x="${x}" y="${y}" width="${mw}" height="${mh}" />`;
      }
      const x = round4(-mw / 2);
      const y = round4(-mh / 2);
      return `    <use href="#${symId}" x="${x}" y="${y}" width="${mw}" height="${mh}" transform="translate(${p.centerXMm} ${p.centerYMm}) rotate(${p.rotationDeg})" />`;
    });

    return {
      defs,
      elements: uses.join('\n'),
    };
  },
};
