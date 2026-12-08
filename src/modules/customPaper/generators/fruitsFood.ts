import { shadeHex, tintHex } from '../colourUtils';
import {
  FruitsFoodMotifId,
  FruitsFoodSettings,
  PageSpec,
  PatternGenerator,
} from '../types';
import {
  MotifSymbolDef,
  buildMotifPackControlsSchema,
  computeMotifPackPlacement,
  generateMotifPackFragment,
} from './motifEngine';

export const FRUITS_FOOD_MOTIFS: readonly MotifSymbolDef<FruitsFoodMotifId>[] = [
  {
    id: 'cherries',
    label: 'Cherries',
    viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
    rotatable: false,
    buildInner: (colour) => {
      const stem = shadeHex(colour, 0.34);
      const leaf = tintHex(colour, 0.28);
      const shine = tintHex(colour, 0.65);
      return [
        `      <path d="M 32 58 Q 39 34 52 14" fill="none" stroke="${stem}" stroke-width="4.5" stroke-linecap="round" />`,
        `      <path d="M 68 58 Q 62 34 52 14" fill="none" stroke="${stem}" stroke-width="4.5" stroke-linecap="round" />`,
        `      <path d="M 52 14 C 60 8, 76 9, 80 18 C 72 24, 59 22, 52 14 Z" fill="${leaf}" />`,
        `      <circle cx="32" cy="71" r="17" fill="${colour}" />`,
        `      <circle cx="68" cy="71" r="17" fill="${colour}" />`,
        `      <ellipse cx="26" cy="64" rx="4.5" ry="2.8" transform="rotate(-32 26 64)" fill="${shine}" opacity="0.72" />`,
        `      <ellipse cx="62" cy="64" rx="4.5" ry="2.8" transform="rotate(-32 62 64)" fill="${shine}" opacity="0.72" />`,
      ].join('\n');
    },
  },
  {
    id: 'strawberries',
    label: 'Strawberries',
    viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
    rotatable: false,
    buildInner: (colour) => {
      const crown = shadeHex(colour, 0.32);
      const seed = tintHex(colour, 0.65);
      return [
        `      <path d="M 50 28 C 28 28, 17 42, 22 61 C 27 77, 41 90, 50 90 C 59 90, 73 77, 78 61 C 83 42, 72 28, 50 28 Z" fill="${colour}" />`,
        `      <path d="M 50 11 L 50 26" stroke="${crown}" stroke-width="4.5" stroke-linecap="round" />`,
        `      <path d="M 30 31 C 34 21, 44 21, 50 28 C 56 21, 66 21, 70 31 C 63 34, 56 32, 50 36 C 44 32, 37 34, 30 31 Z" fill="${crown}" />`,
        `      <circle cx="38" cy="48" r="2.2" fill="${seed}" />`,
        `      <circle cx="50" cy="45" r="2.2" fill="${seed}" />`,
        `      <circle cx="62" cy="48" r="2.2" fill="${seed}" />`,
        `      <circle cx="42" cy="61" r="2.2" fill="${seed}" />`,
        `      <circle cx="58" cy="61" r="2.2" fill="${seed}" />`,
        `      <circle cx="50" cy="74" r="2.2" fill="${seed}" />`,
      ].join('\n');
    },
  },
  {
    id: 'lemons',
    label: 'Lemons',
    viewBox: { minX: 0, minY: 0, width: 100, height: 84 },
    rotatable: true,
    buildInner: (colour) => {
      const leaf = shadeHex(colour, 0.28);
      const shine = tintHex(colour, 0.56);
      return [
        `      <path d="M 10 47 C 13 40, 19 36, 25 32 C 38 22, 62 22, 75 32 C 81 36, 87 40, 90 47 C 87 54, 81 58, 75 62 C 62 72, 38 72, 25 62 C 19 58, 13 54, 10 47 Z" fill="${colour}" />`,
        `      <path d="M 52 24 C 55 12, 69 9, 76 16 C 68 23, 59 25, 52 24 Z" fill="${leaf}" />`,
        `      <path d="M 33 35 C 43 30, 57 30, 67 35" fill="none" stroke="${shine}" stroke-width="4" stroke-linecap="round" opacity="0.65" />`,
      ].join('\n');
    },
  },
  {
    id: 'peaches',
    label: 'Peaches',
    viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
    rotatable: false,
    buildInner: (colour) => {
      const leaf = shadeHex(colour, 0.3);
      const blush = tintHex(colour, 0.45);
      return [
        `      <path d="M 50 28 C 39 20, 17 26, 16 49 C 15 70, 34 86, 50 90 C 66 86, 85 70, 84 49 C 83 26, 61 20, 50 28 Z" fill="${colour}" />`,
        `      <path d="M 50 28 C 46 39, 46 53, 50 63" fill="none" stroke="${leaf}" stroke-width="3.2" stroke-linecap="round" opacity="0.55" />`,
        `      <ellipse cx="33" cy="52" rx="7" ry="11" transform="rotate(-14 33 52)" fill="${blush}" opacity="0.55" />`,
        `      <path d="M 50 27 L 50 14" stroke="${leaf}" stroke-width="4" stroke-linecap="round" />`,
        `      <path d="M 51 19 C 59 10, 74 11, 78 20 C 69 26, 58 25, 51 19 Z" fill="${leaf}" />`,
      ].join('\n');
    },
  },
  {
    id: 'watermelons',
    label: 'Watermelons',
    viewBox: { minX: 0, minY: 0, width: 100, height: 86 },
    rotatable: true,
    buildInner: (colour) => {
      const rindOuter = shadeHex(colour, 0.35);
      const rindInner = tintHex(colour, 0.65);
      const seed = shadeHex(colour, 0.5);
      return [
        `      <path d="M 10 28 C 20 68, 80 68, 90 28 L 50 14 Z" fill="${rindOuter}" />`,
        `      <path d="M 15 29 C 24 61, 76 61, 85 29 L 50 16 Z" fill="${rindInner}" />`,
        `      <path d="M 20 30 C 28 54, 72 54, 80 30 L 50 18 Z" fill="${colour}" />`,
        `      <circle cx="38" cy="34" r="2.2" fill="${seed}" />`,
        `      <circle cx="50" cy="38" r="2.2" fill="${seed}" />`,
        `      <circle cx="62" cy="34" r="2.2" fill="${seed}" />`,
        `      <circle cx="45" cy="29" r="2" fill="${seed}" />`,
        `      <circle cx="55" cy="29" r="2" fill="${seed}" />`,
      ].join('\n');
    },
  },
  {
    id: 'cupcakes',
    label: 'Cupcakes',
    viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
    rotatable: false,
    buildInner: (colour) => {
      const wrapper = shadeHex(colour, 0.25);
      const pleat = tintHex(colour, 0.35);
      const frosting = tintHex(colour, 0.52);
      return [
        `      <path d="M 23 55 L 77 55 L 69 90 L 31 90 Z" fill="${wrapper}" />`,
        `      <line x1="37" y1="58" x2="40" y2="87" stroke="${pleat}" stroke-width="2.5" stroke-linecap="round" opacity="0.55" />`,
        `      <line x1="50" y1="58" x2="50" y2="87" stroke="${pleat}" stroke-width="2.5" stroke-linecap="round" opacity="0.55" />`,
        `      <line x1="63" y1="58" x2="60" y2="87" stroke="${pleat}" stroke-width="2.5" stroke-linecap="round" opacity="0.55" />`,
        `      <path d="M 20 53 C 16 42, 26 33, 35 35 C 38 24, 62 24, 65 35 C 74 33, 84 42, 80 53 C 76 58, 24 58, 20 53 Z" fill="${frosting}" />`,
        `      <path d="M 27 45 C 33 38, 67 38, 73 45" fill="none" stroke="${colour}" stroke-width="3.2" stroke-linecap="round" opacity="0.5" />`,
        `      <circle cx="50" cy="20" r="8" fill="${colour}" />`,
        `      <path d="M 52 13 Q 58 7 63 10" fill="none" stroke="${wrapper}" stroke-width="2.6" stroke-linecap="round" />`,
      ].join('\n');
    },
  },
];

export const fruitsFoodDefaultSettings: FruitsFoodSettings = {
  motif: 'cherries',
  colour: '#D85F78',
  sizeMm: 18,
  gapXMm: 10,
  gapYMm: 10,
  rotationDeg: 0,
  layoutMode: 'grid',
  safeMarginMm: 6,
  fillEvenly: true,
};

export const fruitsFoodControlsSchema =
  buildMotifPackControlsSchema<FruitsFoodSettings>(
    FRUITS_FOOD_MOTIFS,
    'Motif colour',
  );

export function computeFruitsFoodPlacement(
  settings: FruitsFoodSettings,
  page: PageSpec,
) {
  return computeMotifPackPlacement(settings, FRUITS_FOOD_MOTIFS, page).result;
}

export const fruitsFoodGenerator: PatternGenerator<FruitsFoodSettings> = {
  id: 'fruitsFood',
  label: 'Fruits & Food',
  defaultSettings: fruitsFoodDefaultSettings,
  controlsSchema: fruitsFoodControlsSchema,
  generate(settings, page, background) {
    return generateMotifPackFragment(
      'fruits',
      settings,
      FRUITS_FOOD_MOTIFS,
      page,
      background,
    );
  },
};
