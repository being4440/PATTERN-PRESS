import { shadeHex, tintHex } from '../colourUtils';
import {
  PageSpec,
  PatternGenerator,
  StationeryLoveMotifId,
  StationeryLoveSettings,
} from '../types';
import {
  MotifSymbolDef,
  buildMotifPackControlsSchema,
  computeMotifPackPlacement,
  generateMotifPackFragment,
} from './motifEngine';

export const STATIONERY_LOVE_MOTIFS: readonly MotifSymbolDef<StationeryLoveMotifId>[] =
  [
    {
      id: 'envelope',
      label: 'Envelope',
      viewBox: { minX: 0, minY: 0, width: 100, height: 76 },
      rotatable: false,
      buildInner: (colour) => {
        const line = shadeHex(colour, 0.34);
        const flapTint = tintHex(colour, 0.25);
        return [
          `      <rect x="8" y="10" width="84" height="56" rx="7" fill="${colour}" />`,
          `      <path d="M 10 13 L 50 43 L 90 13" fill="${flapTint}" stroke="${line}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" />`,
          `      <line x1="11" y1="63" x2="36" y2="39" stroke="${line}" stroke-width="2.6" stroke-linecap="round" opacity="0.6" />`,
          `      <line x1="89" y1="63" x2="64" y2="39" stroke="${line}" stroke-width="2.6" stroke-linecap="round" opacity="0.6" />`,
        ].join('\n');
      },
    },
    {
      id: 'letter',
      label: 'Letter',
      viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
      rotatable: false,
      buildInner: (colour) => {
        const corner = shadeHex(colour, 0.28);
        const inkLine = tintHex(colour, 0.56);
        return [
          `      <path d="M 20 10 L 62 10 L 82 30 L 82 85 C 82 88, 80 90, 77 90 L 20 90 C 17 90, 15 88, 15 85 L 15 15 C 15 12, 17 10, 20 10 Z" fill="${colour}" />`,
          `      <path d="M 62 10 L 82 30 L 66 30 C 64 30, 62 28, 62 26 Z" fill="${corner}" />`,
          `      <line x1="28" y1="42" x2="68" y2="42" stroke="${inkLine}" stroke-width="4" stroke-linecap="round" />`,
          `      <line x1="28" y1="56" x2="68" y2="56" stroke="${inkLine}" stroke-width="4" stroke-linecap="round" />`,
          `      <line x1="28" y1="70" x2="54" y2="70" stroke="${inkLine}" stroke-width="4" stroke-linecap="round" />`,
        ].join('\n');
      },
    },
    {
      id: 'heart',
      label: 'Heart',
      viewBox: { minX: 0, minY: 0, width: 100, height: 92 },
      rotatable: true,
      buildInner: (colour) => {
        const shine = tintHex(colour, 0.52);
        return [
          `      <path d="M 50 85 C 46 82, 10 58, 10 32 C 10 17, 22 8, 34 8 C 42 8, 47 13, 50 19 C 53 13, 58 8, 66 8 C 78 8, 90 17, 90 32 C 90 58, 54 82, 50 85 Z" fill="${colour}" />`,
          `      <path d="M 23 26 C 24 20, 29 17, 35 17" fill="none" stroke="${shine}" stroke-width="4" stroke-linecap="round" opacity="0.65" />`,
        ].join('\n');
      },
    },
    {
      id: 'paper-plane',
      label: 'Paper Plane',
      viewBox: { minX: 0, minY: 0, width: 100, height: 92 },
      rotatable: true,
      buildInner: (colour) => {
        const fold = shadeHex(colour, 0.28);
        const wing = tintHex(colour, 0.34);
        return [
          `      <polygon points="8,44 90,10 38,56" fill="${colour}" />`,
          `      <polygon points="38,56 90,10 56,82" fill="${wing}" />`,
          `      <polygon points="38,56 90,10 44,77" fill="${fold}" opacity="0.85" />`,
        ].join('\n');
      },
    },
    {
      id: 'pencil',
      label: 'Pencil',
      viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
      rotatable: true,
      buildInner: (colour) => {
        const wood = tintHex(colour, 0.52);
        const dark = shadeHex(colour, 0.36);
        const eraser = tintHex(colour, 0.34);
        return [
          `      <rect x="37" y="8" width="26" height="14" rx="6" fill="${eraser}" />`,
          `      <rect x="37" y="19" width="26" height="8" fill="${dark}" />`,
          `      <rect x="37" y="27" width="26" height="44" fill="${colour}" />`,
          `      <line x1="45" y1="27" x2="45" y2="71" stroke="${dark}" stroke-width="2" opacity="0.35" />`,
          `      <line x1="55" y1="27" x2="55" y2="71" stroke="${dark}" stroke-width="2" opacity="0.35" />`,
          `      <polygon points="37,71 63,71 50,92" fill="${wood}" />`,
          `      <polygon points="45,84 55,84 50,92" fill="${dark}" />`,
        ].join('\n');
      },
    },
    {
      id: 'gift-box',
      label: 'Gift Box',
      viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
      rotatable: false,
      buildInner: (colour) => {
        const ribbon = shadeHex(colour, 0.32);
        const lid = tintHex(colour, 0.24);
        return [
          `      <path d="M 48 28 C 36 28, 25 22, 26 15 C 27 9, 41 12, 48 25 Z" fill="${ribbon}" />`,
          `      <path d="M 52 28 C 64 28, 75 22, 74 15 C 73 9, 59 12, 52 25 Z" fill="${ribbon}" />`,
          `      <rect x="16" y="42" width="68" height="48" rx="6" fill="${colour}" />`,
          `      <rect x="11" y="28" width="78" height="17" rx="5" fill="${lid}" />`,
          `      <rect x="44" y="28" width="12" height="62" fill="${ribbon}" />`,
          `      <rect x="16" y="61" width="68" height="10" fill="${ribbon}" opacity="0.88" />`,
        ].join('\n');
      },
    },
  ];

export const stationeryLoveDefaultSettings: StationeryLoveSettings = {
  motif: 'envelope',
  colour: '#D85F78',
  sizeMm: 18,
  gapXMm: 10,
  gapYMm: 10,
  rotationDeg: 0,
  layoutMode: 'grid',
  safeMarginMm: 6,
  fillEvenly: true,
};

export const stationeryLoveControlsSchema =
  buildMotifPackControlsSchema<StationeryLoveSettings>(
    STATIONERY_LOVE_MOTIFS,
    'Motif colour',
  );

export function computeStationeryLovePlacement(
  settings: StationeryLoveSettings,
  page: PageSpec,
) {
  return computeMotifPackPlacement(settings, STATIONERY_LOVE_MOTIFS, page)
    .result;
}

export const stationeryLoveGenerator: PatternGenerator<StationeryLoveSettings> =
  {
    id: 'stationeryLove',
    label: 'Stationery & Love',
    defaultSettings: stationeryLoveDefaultSettings,
    controlsSchema: stationeryLoveControlsSchema,
    generate(settings, page, background) {
      return generateMotifPackFragment(
        'stationery',
        settings,
        STATIONERY_LOVE_MOTIFS,
        page,
        background,
      );
    },
  };
