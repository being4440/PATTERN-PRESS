import { getMaxMotifOrTileSizeMm } from '../../../lib/paperSizes';
import { normalizeHexStrict, shadeHex, tintHex } from '../colourUtils';
import { PlaceMotifsResult, placeMotifs } from '../placementEngine';
import {
  ButterfliesSettings,
  ControlSchemaItem,
  PageSpec,
  PatternGenerator,
  SVGFragment,
} from '../types';

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export const BUTTERFLY_VIEWBOX = {
  minX: -50,
  minY: -44,
  width: 100,
  height: 86,
};

export function buildButterflySymbolInner(colour: string): string {
  const main = normalizeHexStrict(colour) ?? '#8771BC';
  const wingTint = tintHex(main, 0.42);
  const bodyShade = shadeHex(main, 0.34);

  // Drawn once on right half (x >= 0) and mirrored exactly about vertical axis x = 0
  const halfGeometry = [
    `        <path d="M 3 -8 C 12 -32, 30 -38, 42 -34 C 48 -32, 50 -22, 50 -12 C 50 2, 34 10, 4 6 Z" fill="${main}" />`,
    `        <path d="M 3 5 C 24 8, 36 18, 32 32 C 28 40, 18 42, 12 42 C 5 42, 3 28, 3 16 Z" fill="${main}" />`,
    `        <ellipse cx="29" cy="-14" rx="8.5" ry="6" transform="rotate(-18 29 -14)" fill="${wingTint}" opacity="0.88" />`,
    `        <circle cx="17.5" cy="24" r="4.8" fill="${wingTint}" opacity="0.82" />`,
    `        <path d="M 2 -18 Q 8 -34 16 -43" stroke="${bodyShade}" stroke-width="2" stroke-linecap="round" fill="none" />`,
    `        <circle cx="16" cy="-42.5" r="1.5" fill="${bodyShade}" />`,
  ].join('\n');

  return [
    `      <g id="butterfly-right">`,
    halfGeometry,
    `      </g>`,
    `      <g transform="scale(-1 1)">`,
    halfGeometry,
    `      </g>`,
    `      <rect x="-3.5" y="-20" width="7" height="50" rx="3.5" fill="${bodyShade}" />`,
    `      <circle cx="0" cy="-21" r="4" fill="${bodyShade}" />`,
  ].join('\n');
}

export function computeButterfliesPlacement(
  settings: ButterfliesSettings,
  page: PageSpec,
): PlaceMotifsResult {
  const maxSize = Math.max(8, getMaxMotifOrTileSizeMm(page));
  const mw = Math.max(8, Math.min(maxSize, settings.sizeMm));
  const mh = mw * (BUTTERFLY_VIEWBOX.height / BUTTERFLY_VIEWBOX.width);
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

export const butterfliesDefaultSettings: ButterfliesSettings = {
  colour: '#8771BC',
  sizeMm: 22,
  gapXMm: 10,
  gapYMm: 10,
  rotationDeg: 0,
  layoutMode: 'grid',
  safeMarginMm: 6,
  fillEvenly: true,
};

export const butterfliesControlsSchema: ControlSchemaItem<ButterfliesSettings>[] =
  [
    { id: 'colour', type: 'colour', label: 'Butterfly colour' },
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

export const butterfliesGenerator: PatternGenerator<ButterfliesSettings> = {
  id: 'butterflies',
  label: 'Butterflies',
  defaultSettings: butterfliesDefaultSettings,
  controlsSchema: butterfliesControlsSchema,
  generate(settings: ButterfliesSettings, page: PageSpec): SVGFragment {
    const result = computeButterfliesPlacement(settings, page);
    const symId = `cp-butterfly-sym-${page.widthMm}x${page.heightMm}`;
    const vb = `${BUTTERFLY_VIEWBOX.minX} ${BUTTERFLY_VIEWBOX.minY} ${BUTTERFLY_VIEWBOX.width} ${BUTTERFLY_VIEWBOX.height}`;
    const defs = [
      `    <symbol id="${symId}" viewBox="${vb}">`,
      buildButterflySymbolInner(settings.colour),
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
