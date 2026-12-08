import { shadeHex, tintHex } from '../colourUtils';
import {
  CuteAnimalsMotifId,
  CuteAnimalsSettings,
  PageSpec,
  PatternGenerator,
} from '../types';
import {
  MotifSymbolDef,
  buildMotifPackControlsSchema,
  computeMotifPackPlacement,
  generateMotifPackFragment,
} from './motifEngine';

export const CUTE_ANIMALS_MOTIFS: readonly MotifSymbolDef<CuteAnimalsMotifId>[] =
  [
    {
      id: 'bunny',
      label: 'Bunny',
      viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
      rotatable: false,
      buildInner: (colour) => {
        const inner = tintHex(colour, 0.56);
        const detail = shadeHex(colour, 0.42);
        return [
          `      <ellipse cx="36" cy="29" rx="9.5" ry="22" transform="rotate(-8 36 29)" fill="${colour}" />`,
          `      <ellipse cx="64" cy="29" rx="9.5" ry="22" transform="rotate(8 64 29)" fill="${colour}" />`,
          `      <ellipse cx="36" cy="30" rx="4.8" ry="14" transform="rotate(-8 36 30)" fill="${inner}" />`,
          `      <ellipse cx="64" cy="30" rx="4.8" ry="14" transform="rotate(8 64 30)" fill="${inner}" />`,
          `      <ellipse cx="50" cy="65" rx="30" ry="24" fill="${colour}" />`,
          `      <circle cx="38" cy="62" r="3.4" fill="${detail}" />`,
          `      <circle cx="62" cy="62" r="3.4" fill="${detail}" />`,
          `      <ellipse cx="32" cy="69" rx="5.2" ry="3.2" fill="${inner}" opacity="0.72" />`,
          `      <ellipse cx="68" cy="69" rx="5.2" ry="3.2" fill="${inner}" opacity="0.72" />`,
          `      <ellipse cx="50" cy="68" rx="4" ry="2.8" fill="${detail}" />`,
          `      <path d="M 45 74 Q 47.5 77 50 74 Q 52.5 77 55 74" fill="none" stroke="${detail}" stroke-width="2.2" stroke-linecap="round" />`,
        ].join('\n');
      },
    },
    {
      id: 'cat',
      label: 'Cat',
      viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
      rotatable: false,
      buildInner: (colour) => {
        const inner = tintHex(colour, 0.56);
        const detail = shadeHex(colour, 0.42);
        return [
          `      <path d="M 22 48 L 22 18 Q 22 14 26 17 L 44 33 Z" fill="${colour}" />`,
          `      <path d="M 78 48 L 78 18 Q 78 14 74 17 L 56 33 Z" fill="${colour}" />`,
          `      <path d="M 26 43 L 26 24 L 39 35 Z" fill="${inner}" />`,
          `      <path d="M 74 43 L 74 24 L 61 35 Z" fill="${inner}" />`,
          `      <ellipse cx="50" cy="61" rx="32" ry="27" fill="${colour}" />`,
          `      <circle cx="37" cy="57" r="3.6" fill="${detail}" />`,
          `      <circle cx="63" cy="57" r="3.6" fill="${detail}" />`,
          `      <polygon points="46,63 54,63 50,68" fill="${detail}" />`,
          `      <path d="M 44 71 Q 47 75 50 71 Q 53 75 56 71" fill="none" stroke="${detail}" stroke-width="2.2" stroke-linecap="round" />`,
          `      <line x1="12" y1="60" x2="25" y2="62" stroke="${detail}" stroke-width="2.2" stroke-linecap="round" />`,
          `      <line x1="12" y1="68" x2="25" y2="67" stroke="${detail}" stroke-width="2.2" stroke-linecap="round" />`,
          `      <line x1="88" y1="60" x2="75" y2="62" stroke="${detail}" stroke-width="2.2" stroke-linecap="round" />`,
          `      <line x1="88" y1="68" x2="75" y2="67" stroke="${detail}" stroke-width="2.2" stroke-linecap="round" />`,
        ].join('\n');
      },
    },
    {
      id: 'bear',
      label: 'Bear',
      viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
      rotatable: false,
      buildInner: (colour) => {
        const inner = tintHex(colour, 0.56);
        const detail = shadeHex(colour, 0.42);
        return [
          `      <circle cx="24" cy="27" r="13" fill="${colour}" />`,
          `      <circle cx="76" cy="27" r="13" fill="${colour}" />`,
          `      <circle cx="24" cy="27" r="7" fill="${inner}" />`,
          `      <circle cx="76" cy="27" r="7" fill="${inner}" />`,
          `      <ellipse cx="50" cy="59" rx="34" ry="30" fill="${colour}" />`,
          `      <ellipse cx="50" cy="67" rx="14" ry="11" fill="${inner}" />`,
          `      <circle cx="36" cy="52" r="3.6" fill="${detail}" />`,
          `      <circle cx="64" cy="52" r="3.6" fill="${detail}" />`,
          `      <ellipse cx="50" cy="63" rx="5" ry="3.5" fill="${detail}" />`,
          `      <path d="M 45 70 Q 50 75 55 70" fill="none" stroke="${detail}" stroke-width="2.4" stroke-linecap="round" />`,
        ].join('\n');
      },
    },
    {
      id: 'duck',
      label: 'Duck',
      viewBox: { minX: 0, minY: 0, width: 100, height: 92 },
      rotatable: false,
      buildInner: (colour) => {
        const beak = shadeHex(colour, 0.28);
        const wing = tintHex(colour, 0.44);
        const eye = shadeHex(colour, 0.52);
        return [
          `      <path d="M 18 35 C 12 35, 7 38, 8 42 C 9 46, 17 47, 24 46 Z" fill="${beak}" />`,
          `      <path d="M 21 36 C 21 20, 34 12, 46 15 C 55 18, 57 29, 54 38 C 66 39, 80 43, 88 37 C 90 48, 84 62, 74 71 C 62 81, 37 82, 26 70 C 17 61, 19 46, 21 36 Z" fill="${colour}" />`,
          `      <path d="M 44 50 C 56 46, 70 50, 72 58 C 68 67, 50 69, 43 60 C 40 56, 41 51, 44 50 Z" fill="${wing}" opacity="0.72" />`,
          `      <circle cx="34" cy="30" r="3.3" fill="${eye}" />`,
        ].join('\n');
      },
    },
    {
      id: 'bee',
      label: 'Bee',
      viewBox: { minX: 0, minY: 0, width: 100, height: 92 },
      rotatable: true,
      buildInner: (colour) => {
        const wing = tintHex(colour, 0.58);
        const stripe = shadeHex(colour, 0.42);
        return [
          `      <ellipse cx="44" cy="27" rx="12" ry="17" transform="rotate(-20 44 27)" fill="${wing}" />`,
          `      <ellipse cx="62" cy="29" rx="11" ry="15" transform="rotate(18 62 29)" fill="${wing}" opacity="0.88" />`,
          `      <path d="M 80 58 L 91 58 L 80 53 Z" fill="${stripe}" />`,
          `      <ellipse cx="52" cy="58" rx="30" ry="22" fill="${colour}" />`,
          `      <rect x="44" y="38" width="7" height="40" rx="3.5" fill="${stripe}" />`,
          `      <rect x="59" y="40" width="7" height="36" rx="3.5" fill="${stripe}" />`,
          `      <path d="M 29 41 Q 22 28 16 25" fill="none" stroke="${stripe}" stroke-width="2.8" stroke-linecap="round" />`,
          `      <circle cx="15" cy="25" r="2.6" fill="${stripe}" />`,
          `      <circle cx="31" cy="54" r="3.3" fill="${stripe}" />`,
        ].join('\n');
      },
    },
    {
      id: 'butterfly',
      label: 'Butterfly',
      viewBox: { minX: -50, minY: -44, width: 100, height: 86 },
      rotatable: true,
      buildInner: (colour) => {
        const wingTint = tintHex(colour, 0.44);
        const bodyShade = shadeHex(colour, 0.36);
        const half = [
          `        <path d="M 3 -8 C 12 -32, 30 -38, 42 -34 C 48 -32, 50 -22, 50 -12 C 50 2, 34 10, 4 6 Z" fill="${colour}" />`,
          `        <path d="M 3 5 C 24 8, 36 18, 32 32 C 28 40, 18 42, 12 42 C 5 42, 3 28, 3 16 Z" fill="${colour}" />`,
          `        <ellipse cx="29" cy="-14" rx="8.5" ry="6" transform="rotate(-18 29 -14)" fill="${wingTint}" opacity="0.86" />`,
          `        <circle cx="17.5" cy="24" r="4.8" fill="${wingTint}" opacity="0.8" />`,
          `        <path d="M 2 -18 Q 8 -34 16 -43" stroke="${bodyShade}" stroke-width="2.2" stroke-linecap="round" fill="none" />`,
          `        <circle cx="16" cy="-42.5" r="1.7" fill="${bodyShade}" />`,
        ].join('\n');
        return [
          `      <g>${half}</g>`,
          `      <g transform="scale(-1 1)">${half}</g>`,
          `      <rect x="-3.5" y="-20" width="7" height="50" rx="3.5" fill="${bodyShade}" />`,
          `      <circle cx="0" cy="-21" r="4" fill="${bodyShade}" />`,
        ].join('\n');
      },
    },
  ];

export const cuteAnimalsDefaultSettings: CuteAnimalsSettings = {
  motif: 'bunny',
  colour: '#C87992',
  sizeMm: 20,
  gapXMm: 10,
  gapYMm: 10,
  rotationDeg: 0,
  layoutMode: 'grid',
  safeMarginMm: 6,
  fillEvenly: true,
};

export const cuteAnimalsControlsSchema =
  buildMotifPackControlsSchema<CuteAnimalsSettings>(
    CUTE_ANIMALS_MOTIFS,
    'Motif colour',
  );

export function computeCuteAnimalsPlacement(
  settings: CuteAnimalsSettings,
  page: PageSpec,
) {
  return computeMotifPackPlacement(settings, CUTE_ANIMALS_MOTIFS, page).result;
}

export const cuteAnimalsGenerator: PatternGenerator<CuteAnimalsSettings> = {
  id: 'cuteAnimals',
  label: 'Cute Animals',
  defaultSettings: cuteAnimalsDefaultSettings,
  controlsSchema: cuteAnimalsControlsSchema,
  generate(settings, page, background) {
    return generateMotifPackFragment(
      'animals',
      settings,
      CUTE_ANIMALS_MOTIFS,
      page,
      background,
    );
  },
};
