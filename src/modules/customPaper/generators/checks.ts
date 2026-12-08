import { getMaxMotifOrTileSizeMm } from '../../../lib/paperSizes';
import { normalizeHexStrict } from '../colourUtils';
import {
  ChecksSettings,
  ControlSchemaItem,
  PageSpec,
  PatternGenerator,
  SVGFragment,
} from '../types';

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export const checksDefaultSettings: ChecksSettings = {
  style: 'checkerboard',
  primaryColour: '#8771BC',
  secondaryColour: '#F4C2D0',
  sizeMm: 20,
  colourBalancePct: 50,
};

export const checksControlsSchema: ControlSchemaItem<ChecksSettings>[] = [
  {
    id: 'style',
    type: 'segmented',
    label: 'Pattern style',
    options: [
      { value: 'checkerboard', label: 'Checkerboard' },
      { value: 'gingham', label: 'Gingham' },
    ],
  },
  {
    id: 'primaryColour',
    type: 'colour',
    label: 'Primary colour',
  },
  {
    id: 'secondaryColour',
    type: 'colour',
    label: 'Secondary colour',
  },
  {
    id: 'sizeMm',
    type: 'slider',
    label: 'Check size',
    min: 2,
    max: 60,
    step: 0.5,
    unit: 'mm',
  },
  {
    id: 'colourBalancePct',
    type: 'slider',
    label: 'Colour balance',
    min: 10,
    max: 90,
    step: 1,
    unit: '%',
  },
];

export const checksGenerator: PatternGenerator<ChecksSettings> = {
  id: 'checks',
  label: 'Checks and Gingham',
  defaultSettings: checksDefaultSettings,
  controlsSchema: checksControlsSchema,
  generate(settings: ChecksSettings, page: PageSpec): SVGFragment {
    const primary = normalizeHexStrict(settings.primaryColour) ?? '#8771BC';
    const secondary = normalizeHexStrict(settings.secondaryColour) ?? '#F4C2D0';
    const maxCheckSize = Math.max(2, getMaxMotifOrTileSizeMm(page));
    const size = round4(Math.max(2, Math.min(maxCheckSize, settings.sizeMm)));
    const balance = Math.max(10, Math.min(90, settings.colourBalancePct));

    // Anchor cell (0,0) centred at page centre so left/right and top/bottom partial edges are equal
    const originX = page.widthMm / 2 - size / 2;
    const originY = page.heightMm / 2 - size / 2;

    const minCol = Math.floor((0 - originX) / size);
    const maxCol = Math.ceil((page.widthMm - originX) / size) - 1;
    const minRow = Math.floor((0 - originY) / size);
    const maxRow = Math.ceil((page.heightMm - originY) / size) - 1;

    const clipId = `cp-checks-clip-${page.widthMm}x${page.heightMm}`;
    const defs = `    <clipPath id="${clipId}"><rect x="0" y="0" width="${page.widthMm}" height="${page.heightMm}" /></clipPath>`;

    if (settings.style === 'gingham') {
      const stripeOpacity = round4(0.12 + (balance / 100) * 0.68);
      const overlapOpacity = round4(Math.min(0.95, stripeOpacity + 0.25));
      const nodes: string[] = [];

      // Horizontal stripes on even rows
      for (let r = minRow; r <= maxRow; r += 1) {
        if (((r % 2) + 2) % 2 !== 0) continue;
        const y = round4(originY + r * size);
        nodes.push(
          `    <rect x="0" y="${y}" width="${page.widthMm}" height="${size}" fill="${primary}" fill-opacity="${stripeOpacity}" />`,
        );
      }

      // Vertical stripes on even columns
      for (let c = minCol; c <= maxCol; c += 1) {
        if (((c % 2) + 2) % 2 !== 0) continue;
        const x = round4(originX + c * size);
        nodes.push(
          `    <rect x="${x}" y="0" width="${size}" height="${page.heightMm}" fill="${primary}" fill-opacity="${stripeOpacity}" />`,
        );
      }

      // Square overlap tiles in secondary colour
      for (let r = minRow; r <= maxRow; r += 1) {
        if (((r % 2) + 2) % 2 !== 0) continue;
        const y = round4(originY + r * size);
        for (let c = minCol; c <= maxCol; c += 1) {
          if (((c % 2) + 2) % 2 !== 0) continue;
          const x = round4(originX + c * size);
          nodes.push(
            `    <rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${secondary}" fill-opacity="${overlapOpacity}" />`,
          );
        }
      }

      return {
        defs,
        elements: `  <g clip-path="url(#${clipId})">\n${nodes.join('\n')}\n  </g>`,
      };
    }

    // Checkerboard: alternating uniform squares centred on the page
    const primarySize =
      balance >= 50 ? size : round4(size * (balance / 50));
    const secondarySize =
      balance <= 50 ? size : round4(size * ((100 - balance) / 50));

    const nodes: string[] = [];
    for (let r = minRow; r <= maxRow; r += 1) {
      const cellY = originY + r * size;
      for (let c = minCol; c <= maxCol; c += 1) {
        const cellX = originX + c * size;
        const isPrimary = ((r + c) % 2 + 2) % 2 === 0;
        const fill = isPrimary ? primary : secondary;
        const sqSize = isPrimary ? primarySize : secondarySize;
        const inset = (size - sqSize) / 2;
        const x = round4(cellX + inset);
        const y = round4(cellY + inset);
        nodes.push(
          `    <rect x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" fill="${fill}" />`,
        );
      }
    }

    return {
      defs,
      elements: `  <g clip-path="url(#${clipId})">\n${nodes.join('\n')}\n  </g>`,
    };
  },
};
