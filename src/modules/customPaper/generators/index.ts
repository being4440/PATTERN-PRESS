import {
  PlaceMotifsResult,
  PlacementValidationReport,
  validateMotifPlacements,
} from '../placementEngine';
import {
  MotifPackCategory,
  PageSpec,
  PaperConfig,
  PatternCategory,
  PatternGenerator,
  SVGFragment,
} from '../types';
import { bowsGenerator, computeBowsPlacement } from './bows';
import { butterfliesGenerator, computeButterfliesPlacement } from './butterflies';
import {
  CELESTIAL_MOTIFS,
  celestialGenerator,
  computeCelestialPlacement,
} from './celestial';
import { checksGenerator } from './checks';
import {
  CUTE_ANIMALS_MOTIFS,
  computeCuteAnimalsPlacement,
  cuteAnimalsGenerator,
} from './cuteAnimals';
import { computeFlowersPlacement, flowersGenerator } from './flowers';
import {
  FRUITS_FOOD_MOTIFS,
  computeFruitsFoodPlacement,
  fruitsFoodGenerator,
} from './fruitsFood';
import { computeGeometricPlacement, geometricGenerator } from './geometric';
import {
  GEOMETRIC_DECORATIVE_MOTIFS,
  computeGeometricDecorativePlacement,
  geometricDecorativeGenerator,
} from './geometricDecorative';
import { linesGenerator } from './lines';
import { MotifSymbolDef } from './motifEngine';
import { noneGenerator } from './none';
import {
  STATIONERY_LOVE_MOTIFS,
  computeStationeryLovePlacement,
  stationeryLoveGenerator,
} from './stationeryLove';

export const MOTIF_PACK_CATEGORIES: readonly MotifPackCategory[] = [
  'celestial',
  'fruitsFood',
  'cuteAnimals',
  'stationeryLove',
  'geometricDecorative',
];

export const CLASSIC_PATTERN_CATEGORIES: readonly PatternCategory[] = [
  'lines',
  'checks',
  'bows',
  'butterflies',
  'geometric',
  'flowers',
];

export const PATTERN_CATEGORIES: readonly PatternCategory[] = [
  'none',
  ...MOTIF_PACK_CATEGORIES,
  ...CLASSIC_PATTERN_CATEGORIES,
];

export const MOTIF_DEFS_BY_CATEGORY: Record<
  MotifPackCategory,
  readonly MotifSymbolDef[]
> = {
  celestial: CELESTIAL_MOTIFS,
  fruitsFood: FRUITS_FOOD_MOTIFS,
  cuteAnimals: CUTE_ANIMALS_MOTIFS,
  stationeryLove: STATIONERY_LOVE_MOTIFS,
  geometricDecorative: GEOMETRIC_DECORATIVE_MOTIFS,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GENERATOR_REGISTRY: Record<PatternCategory, PatternGenerator<any>> =
  {
    none: noneGenerator,
    celestial: celestialGenerator,
    fruitsFood: fruitsFoodGenerator,
    cuteAnimals: cuteAnimalsGenerator,
    stationeryLove: stationeryLoveGenerator,
    geometricDecorative: geometricDecorativeGenerator,
    lines: linesGenerator,
    checks: checksGenerator,
    bows: bowsGenerator,
    butterflies: butterfliesGenerator,
    geometric: geometricGenerator,
    flowers: flowersGenerator,
  };

export function getPatternGenerator(
  category: PatternCategory,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): PatternGenerator<any> {
  return GENERATOR_REGISTRY[category] ?? noneGenerator;
}

export function generatePatternFragment(
  config: PaperConfig,
  page: PageSpec,
): SVGFragment {
  const gen = getPatternGenerator(config.category);
  const settings =
    config.settingsByCategory[config.category] ?? gen.defaultSettings;
  return gen.generate(settings, page, config.background);
}

export function getMotifPlacementForConfig(
  config: PaperConfig,
  page: PageSpec,
): {
  placement: PlaceMotifsResult;
  validation: PlacementValidationReport;
} | null {
  let placement: PlaceMotifsResult | null = null;
  switch (config.category) {
    case 'celestial':
      placement = computeCelestialPlacement(
        config.settingsByCategory.celestial,
        page,
      );
      break;
    case 'fruitsFood':
      placement = computeFruitsFoodPlacement(
        config.settingsByCategory.fruitsFood,
        page,
      );
      break;
    case 'cuteAnimals':
      placement = computeCuteAnimalsPlacement(
        config.settingsByCategory.cuteAnimals,
        page,
      );
      break;
    case 'stationeryLove':
      placement = computeStationeryLovePlacement(
        config.settingsByCategory.stationeryLove,
        page,
      );
      break;
    case 'geometricDecorative':
      placement = computeGeometricDecorativePlacement(
        config.settingsByCategory.geometricDecorative,
        page,
      );
      break;
    case 'geometric':
      placement = computeGeometricPlacement(
        config.settingsByCategory.geometric,
        page,
      ).result;
      break;
    case 'flowers':
      placement = computeFlowersPlacement(
        config.settingsByCategory.flowers,
        page,
      );
      break;
    case 'bows':
      placement = computeBowsPlacement(config.settingsByCategory.bows, page);
      break;
    case 'butterflies':
      placement = computeButterfliesPlacement(
        config.settingsByCategory.butterflies,
        page,
      );
      break;
    default:
      placement = null;
  }

  if (!placement) return null;
  return {
    placement,
    validation: validateMotifPlacements(placement, page),
  };
}
