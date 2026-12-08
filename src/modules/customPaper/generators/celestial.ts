import { shadeHex, tintHex } from '../colourUtils';
import {
  CelestialMotifId,
  CelestialSettings,
  PageSpec,
  PatternGenerator,
} from '../types';
import {
  MotifSymbolDef,
  buildMotifPackControlsSchema,
  computeMotifPackPlacement,
  generateMotifPackFragment,
} from './motifEngine';

export const CELESTIAL_MOTIFS: readonly MotifSymbolDef<CelestialMotifId>[] = [
  {
    id: 'crescent-moon',
    label: 'Crescent Moon',
    viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
    rotatable: true,
    buildInner: (colour) => {
      const hl = tintHex(colour, 0.42);
      return [
        `      <path d="M 67 11 C 34 11, 16 32, 16 50 C 16 68, 34 89, 67 89 C 72 89, 75 84, 70 81 C 49 77, 42 64, 42 50 C 42 36, 49 23, 70 19 C 75 16, 72 11, 67 11 Z" fill="${colour}" />`,
        `      <path d="M 55 21 C 36 27, 29 40, 29 50 C 29 60, 36 73, 55 79 C 43 70, 38 60, 38 50 C 38 40, 43 30, 55 21 Z" fill="${hl}" opacity="0.48" />`,
      ].join('\n');
    },
  },
  {
    id: 'sun',
    label: 'Sun',
    viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
    rotatable: false,
    buildInner: (colour) => {
      const hl = tintHex(colour, 0.45);
      const rays: string[] = [];
      for (let i = 0; i < 12; i += 1) {
        const angle = i * 30;
        const isLong = i % 2 === 0;
        const yTop = isLong ? 7 : 12;
        const h = isLong ? 14 : 10;
        const w = isLong ? 6 : 4.5;
        rays.push(
          `      <rect x="${50 - w / 2}" y="${yTop}" width="${w}" height="${h}" rx="${w / 2}" fill="${colour}" transform="rotate(${angle} 50 50)" />`,
        );
      }
      return [
        ...rays,
        `      <circle cx="50" cy="50" r="22" fill="${colour}" />`,
        `      <circle cx="50" cy="50" r="14.5" fill="${hl}" opacity="0.45" />`,
      ].join('\n');
    },
  },
  {
    id: 'four-point-star',
    label: 'Four-Point Star',
    viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
    rotatable: true,
    buildInner: (colour) => {
      const hl = tintHex(colour, 0.46);
      return [
        `      <path d="M 50 6 Q 55 45 94 50 Q 55 55 50 94 Q 45 55 6 50 Q 45 45 50 6 Z" fill="${colour}" />`,
        `      <path d="M 50 28 Q 52.5 47.5 72 50 Q 52.5 52.5 50 72 Q 47.5 52.5 28 50 Q 47.5 47.5 50 28 Z" fill="${hl}" opacity="0.52" />`,
      ].join('\n');
    },
  },
  {
    id: 'sparkles',
    label: 'Sparkles',
    viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
    rotatable: true,
    buildInner: (colour) => {
      const accent = tintHex(colour, 0.25);
      return [
        `      <path d="M 59 12 Q 62 41 90 44 Q 62 47 59 76 Q 56 47 28 44 Q 56 41 59 12 Z" fill="${colour}" />`,
        `      <path d="M 27 54 Q 29 69 44 71 Q 29 73 27 88 Q 25 73 10 71 Q 25 69 27 54 Z" fill="${colour}" />`,
        `      <path d="M 25 14 Q 26.5 23.5 36 25 Q 26.5 26.5 25 36 Q 23.5 26.5 14 25 Q 23.5 23.5 25 14 Z" fill="${accent}" />`,
        `      <circle cx="80" cy="78" r="4.5" fill="${accent}" />`,
      ].join('\n');
    },
  },
  {
    id: 'clouds',
    label: 'Clouds',
    viewBox: { minX: 0, minY: 0, width: 100, height: 74 },
    rotatable: false,
    buildInner: (colour) => {
      const hl = tintHex(colour, 0.45);
      return [
        `      <path d="M 24 63 C 13 63, 7 55, 7 45 C 7 36, 14 29, 23 29 C 26 16, 38 9, 51 11 C 62 12, 70 19, 73 28 C 84 28, 93 36, 93 46 C 93 56, 85 63, 75 63 Z" fill="${colour}" />`,
        `      <path d="M 27 55 C 20 55, 16 50, 16 44 C 16 39, 20 35, 26 35 C 29 25, 39 19, 49 21 C 57 22, 63 27, 65 34 C 73 34, 79 39, 79 45 C 79 51, 74 55, 67 55 Z" fill="${hl}" opacity="0.38" />`,
      ].join('\n');
    },
  },
  {
    id: 'planets',
    label: 'Planets',
    viewBox: { minX: 0, minY: 0, width: 100, height: 82 },
    rotatable: true,
    buildInner: (colour) => {
      const ring = shadeHex(colour, 0.25);
      const band = tintHex(colour, 0.42);
      return [
        `      <g transform="rotate(-18 50 41)">`,
        `        <path d="M 10 41 C 10 29, 90 29, 90 41" fill="none" stroke="${ring}" stroke-width="5.5" stroke-linecap="round" />`,
        `        <circle cx="50" cy="41" r="22" fill="${colour}" />`,
        `        <path d="M 31 33 Q 50 38 69 33" fill="none" stroke="${band}" stroke-width="4" stroke-linecap="round" opacity="0.65" />`,
        `        <path d="M 10 41 C 10 53, 90 53, 90 41" fill="none" stroke="${ring}" stroke-width="6" stroke-linecap="round" />`,
        `      </g>`,
      ].join('\n');
    },
  },
];

export const celestialDefaultSettings: CelestialSettings = {
  motif: 'crescent-moon',
  colour: '#8771BC',
  sizeMm: 18,
  gapXMm: 10,
  gapYMm: 10,
  rotationDeg: 0,
  layoutMode: 'grid',
  safeMarginMm: 6,
  fillEvenly: true,
};

export const celestialControlsSchema =
  buildMotifPackControlsSchema<CelestialSettings>(
    CELESTIAL_MOTIFS,
    'Motif colour',
  );

export function computeCelestialPlacement(
  settings: CelestialSettings,
  page: PageSpec,
) {
  return computeMotifPackPlacement(settings, CELESTIAL_MOTIFS, page).result;
}

export const celestialGenerator: PatternGenerator<CelestialSettings> = {
  id: 'celestial',
  label: 'Celestial',
  defaultSettings: celestialDefaultSettings,
  controlsSchema: celestialControlsSchema,
  generate(settings, page, background) {
    return generateMotifPackFragment(
      'celestial',
      settings,
      CELESTIAL_MOTIFS,
      page,
      background,
    );
  },
};
