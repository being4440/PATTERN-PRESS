import { getMaxMotifOrTileSizeMm } from '../../../lib/paperSizes';
import { normalizeHexStrict, shadeHex, tintHex } from '../colourUtils';
import { PlaceMotifsResult, placeMotifs } from '../placementEngine';
import {
  ControlSchemaItem,
  FlowerStyle,
  FlowersSettings,
  PageSpec,
  PatternGenerator,
  SVGFragment,
} from '../types';

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function buildFlowerSymbolInner(
  style: FlowerStyle,
  colour: string,
  background: string,
): string {
  const main = normalizeHexStrict(colour) ?? '#C87992';
  const bg = normalizeHexStrict(background) ?? '#FAF7F2';
  const lightTint = tintHex(main, 0.55);
  const softShade = shadeHex(main, 0.22);

  if (style === 'daisy') {
    const petalCount = 14;
    const petals: string[] = [];
    for (let i = 0; i < petalCount; i += 1) {
      const angle = round4((i * 360) / petalCount);
      petals.push(
        `      <ellipse cx="50" cy="24" rx="6.2" ry="23" fill="${main}" transform="rotate(${angle} 50 50)" />`,
      );
    }
    return [
      ...petals,
      `      <circle cx="50" cy="50" r="14" fill="${lightTint}" />`,
      `      <circle cx="50" cy="50" r="8" fill="${softShade}" opacity="0.55" />`,
    ].join('\n');
  }

  if (style === 'simple-floral') {
    const petals: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      const angle = i * 90;
      petals.push(
        `      <ellipse cx="50" cy="26" rx="14.5" ry="22" fill="${main}" transform="rotate(${angle} 50 50)" />`,
      );
    }
    return [
      ...petals,
      `      <circle cx="50" cy="50" r="10.5" fill="${lightTint}" />`,
    ].join('\n');
  }

  // Default: five-petal flower (72-degree steps)
  const petals: string[] = [];
  for (let i = 0; i < 5; i += 1) {
    const angle = i * 72;
    petals.push(
      `      <ellipse cx="50" cy="26.5" rx="15.5" ry="23.5" fill="${main}" transform="rotate(${angle} 50 50)" />`,
    );
  }
  const centreFill = main === bg ? lightTint : lightTint;
  return [
    ...petals,
    `      <circle cx="50" cy="50" r="11" fill="${centreFill}" />`,
  ].join('\n');
}

export function computeFlowersPlacement(
  settings: FlowersSettings,
  page: PageSpec,
): PlaceMotifsResult {
  const maxSize = Math.max(6, getMaxMotifOrTileSizeMm(page));
  const size = Math.max(6, Math.min(maxSize, settings.sizeMm));
  return placeMotifs({
    page,
    motifWidthMm: size,
    motifHeightMm: size,
    gapXMm: settings.gapXMm,
    gapYMm: settings.gapYMm,
    safeMarginMm: settings.safeMarginMm,
    layoutMode: settings.layoutMode,
    fillEvenly: settings.fillEvenly,
    rotationDeg: settings.rotationDeg ?? 0,
  });
}

export const flowersDefaultSettings: FlowersSettings = {
  style: 'five-petal',
  colour: '#C87992',
  sizeMm: 18,
  gapXMm: 10,
  gapYMm: 10,
  rotationDeg: 0,
  layoutMode: 'grid',
  safeMarginMm: 6,
  fillEvenly: true,
};

export const flowersControlsSchema: ControlSchemaItem<FlowersSettings>[] = [
  {
    id: 'style',
    type: 'segmented',
    label: 'Flower style',
    options: [
      { value: 'five-petal', label: 'Five-petal' },
      { value: 'daisy', label: 'Daisy' },
      { value: 'simple-floral', label: 'Simple floral' },
    ],
  },
  { id: 'colour', type: 'colour', label: 'Flower colour' },
  {
    id: 'sizeMm',
    type: 'slider',
    label: 'Size',
    min: 6,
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

export const flowersGenerator: PatternGenerator<FlowersSettings> = {
  id: 'flowers',
  label: 'Flowers',
  defaultSettings: flowersDefaultSettings,
  controlsSchema: flowersControlsSchema,
  generate(
    settings: FlowersSettings,
    page: PageSpec,
    background: string,
  ): SVGFragment {
    const result = computeFlowersPlacement(settings, page);
    const symId = `cp-flower-sym-${settings.style}-${page.widthMm}x${page.heightMm}`;
    const symbolInner = buildFlowerSymbolInner(
      settings.style,
      settings.colour,
      background,
    );
    const defs = [
      `    <symbol id="${symId}" viewBox="0 0 100 100">`,
      symbolInner,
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
