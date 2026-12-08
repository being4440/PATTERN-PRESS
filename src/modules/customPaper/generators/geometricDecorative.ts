import { shadeHex, tintHex } from '../colourUtils';
import {
  GeometricDecorativeMotifId,
  GeometricDecorativeSettings,
  PageSpec,
  PatternGenerator,
} from '../types';
import {
  MotifSymbolDef,
  buildMotifPackControlsSchema,
  computeMotifPackPlacement,
  generateMotifPackFragment,
} from './motifEngine';

export const GEOMETRIC_DECORATIVE_MOTIFS: readonly MotifSymbolDef<GeometricDecorativeMotifId>[] =
  [
    {
      id: 'diamond',
      label: 'Diamond',
      viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
      rotatable: true,
      buildInner: (colour) => {
        const hl = tintHex(colour, 0.44);
        const shade = shadeHex(colour, 0.24);
        return [
          `      <polygon points="50,6 88,50 50,94 12,50" fill="${colour}" />`,
          `      <polygon points="50,6 50,50 12,50" fill="${hl}" opacity="0.45" />`,
          `      <polygon points="50,27 70,50 50,73 30,50" fill="${shade}" opacity="0.28" />`,
        ].join('\n');
      },
    },
    {
      id: 'scallop',
      label: 'Scallop',
      viewBox: { minX: 0, minY: 0, width: 100, height: 74 },
      rotatable: false,
      buildInner: (colour) => {
        const rib = tintHex(colour, 0.48);
        return [
          `      <path d="M 8 64 C 8 24, 92 24, 92 64 C 81 69, 68 69, 62 63 C 56 69, 44 69, 38 63 C 32 69, 19 69, 8 64 Z" fill="${colour}" />`,
          `      <path d="M 22 61 C 22 36, 78 36, 78 61" fill="none" stroke="${rib}" stroke-width="3.6" stroke-linecap="round" opacity="0.65" />`,
          `      <path d="M 35 60 C 35 46, 65 46, 65 60" fill="none" stroke="${rib}" stroke-width="3.4" stroke-linecap="round" opacity="0.65" />`,
        ].join('\n');
      },
    },
    {
      id: 'arch',
      label: 'Arch',
      viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
      rotatable: false,
      buildInner: (colour) => {
        const inner = tintHex(colour, 0.48);
        const base = shadeHex(colour, 0.28);
        return [
          `      <path d="M 16 90 L 16 46 C 16 14, 84 14, 84 46 L 84 90 Z" fill="${colour}" />`,
          `      <path d="M 30 90 L 30 50 C 30 28, 70 28, 70 50 L 70 90 Z" fill="${inner}" opacity="0.58" />`,
          `      <path d="M 41 90 L 41 58 C 41 46, 59 46, 59 58 L 59 90 Z" fill="${base}" opacity="0.72" />`,
        ].join('\n');
      },
    },
    {
      id: 'dots',
      label: 'Dots',
      viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
      rotatable: false,
      buildInner: (colour) => {
        const soft = tintHex(colour, 0.3);
        return [
          `      <circle cx="28" cy="28" r="11.5" fill="${colour}" />`,
          `      <circle cx="72" cy="28" r="11.5" fill="${soft}" />`,
          `      <circle cx="50" cy="50" r="11.5" fill="${colour}" />`,
          `      <circle cx="28" cy="72" r="11.5" fill="${soft}" />`,
          `      <circle cx="72" cy="72" r="11.5" fill="${colour}" />`,
        ].join('\n');
      },
    },
    {
      id: 'wavy-shapes',
      label: 'Wavy Shapes',
      viewBox: { minX: 0, minY: 0, width: 100, height: 74 },
      rotatable: true,
      buildInner: (colour) => {
        const accent = tintHex(colour, 0.35);
        return [
          `      <path d="M 12 24 C 24 10, 38 10, 50 24 C 62 38, 76 38, 88 24" fill="none" stroke="${colour}" stroke-width="10" stroke-linecap="round" />`,
          `      <path d="M 12 50 C 24 36, 38 36, 50 50 C 62 64, 76 64, 88 50" fill="none" stroke="${accent}" stroke-width="10" stroke-linecap="round" />`,
        ].join('\n');
      },
    },
    {
      id: 'abstract-squiggles',
      label: 'Abstract Squiggles',
      viewBox: { minX: 0, minY: 0, width: 100, height: 84 },
      rotatable: true,
      buildInner: (colour) => {
        const accent = tintHex(colour, 0.38);
        return [
          `      <path d="M 14 54 C 16 24, 34 18, 42 40 C 48 58, 60 64, 68 38 C 74 18, 86 24, 86 48" fill="none" stroke="${colour}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" />`,
          `      <circle cx="24" cy="20" r="5" fill="${accent}" />`,
          `      <circle cx="78" cy="68" r="5" fill="${accent}" />`,
        ].join('\n');
      },
    },
  ];

export const geometricDecorativeDefaultSettings: GeometricDecorativeSettings =
  {
    motif: 'diamond',
    colour: '#8771BC',
    sizeMm: 18,
    gapXMm: 10,
    gapYMm: 10,
    rotationDeg: 0,
    layoutMode: 'grid',
    safeMarginMm: 6,
    fillEvenly: true,
  };

export const geometricDecorativeControlsSchema =
  buildMotifPackControlsSchema<GeometricDecorativeSettings>(
    GEOMETRIC_DECORATIVE_MOTIFS,
    'Motif colour',
  );

export function computeGeometricDecorativePlacement(
  settings: GeometricDecorativeSettings,
  page: PageSpec,
) {
  return computeMotifPackPlacement(settings, GEOMETRIC_DECORATIVE_MOTIFS, page)
    .result;
}

export const geometricDecorativeGenerator: PatternGenerator<GeometricDecorativeSettings> =
  {
    id: 'geometricDecorative',
    label: 'Geometric & Decorative',
    defaultSettings: geometricDecorativeDefaultSettings,
    controlsSchema: geometricDecorativeControlsSchema,
    generate(settings, page, background) {
      return generateMotifPackFragment(
        'geodecor',
        settings,
        GEOMETRIC_DECORATIVE_MOTIFS,
        page,
        background,
      );
    },
  };
