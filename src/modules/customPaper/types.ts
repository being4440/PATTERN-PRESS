import {
  DisplayUnit,
  PageSpec,
  PaperOrientation,
  PaperSizeId,
} from '../../lib/paperSizes';

export type { DisplayUnit, PageSpec, PaperOrientation, PaperSizeId };

export type PatternCategory =
  | 'none'
  | 'celestial'
  | 'fruitsFood'
  | 'cuteAnimals'
  | 'stationeryLove'
  | 'geometricDecorative'
  | 'lines'
  | 'checks'
  | 'bows'
  | 'butterflies'
  | 'geometric'
  | 'flowers';

export type MotifPackCategory =
  | 'celestial'
  | 'fruitsFood'
  | 'cuteAnimals'
  | 'stationeryLove'
  | 'geometricDecorative';

export interface PaperSheetConfig {
  selection: PaperSizeId;
  orientation: PaperOrientation;
  customWidthMm: number;
  customHeightMm: number;
  displayUnit: DisplayUnit;
  lockSquare: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface NoneSettings {}

export type MotifLayoutMode = 'grid' | 'half-drop' | 'brick';

export type CelestialMotifId =
  | 'crescent-moon'
  | 'sun'
  | 'four-point-star'
  | 'sparkles'
  | 'clouds'
  | 'planets';

export interface CelestialSettings {
  motif: CelestialMotifId;
  colour: string;
  sizeMm: number;
  gapXMm: number;
  gapYMm: number;
  rotationDeg: number;
  layoutMode: MotifLayoutMode;
  safeMarginMm: number;
  fillEvenly: boolean;
}

export type FruitsFoodMotifId =
  | 'cherries'
  | 'strawberries'
  | 'lemons'
  | 'peaches'
  | 'watermelons'
  | 'cupcakes';

export interface FruitsFoodSettings {
  motif: FruitsFoodMotifId;
  colour: string;
  sizeMm: number;
  gapXMm: number;
  gapYMm: number;
  rotationDeg: number;
  layoutMode: MotifLayoutMode;
  safeMarginMm: number;
  fillEvenly: boolean;
}

export type CuteAnimalsMotifId =
  | 'bunny'
  | 'cat'
  | 'bear'
  | 'duck'
  | 'bee'
  | 'butterfly';

export interface CuteAnimalsSettings {
  motif: CuteAnimalsMotifId;
  colour: string;
  sizeMm: number;
  gapXMm: number;
  gapYMm: number;
  rotationDeg: number;
  layoutMode: MotifLayoutMode;
  safeMarginMm: number;
  fillEvenly: boolean;
}

export type StationeryLoveMotifId =
  | 'envelope'
  | 'letter'
  | 'heart'
  | 'paper-plane'
  | 'pencil'
  | 'gift-box';

export interface StationeryLoveSettings {
  motif: StationeryLoveMotifId;
  colour: string;
  sizeMm: number;
  gapXMm: number;
  gapYMm: number;
  rotationDeg: number;
  layoutMode: MotifLayoutMode;
  safeMarginMm: number;
  fillEvenly: boolean;
}

export type GeometricDecorativeMotifId =
  | 'diamond'
  | 'scallop'
  | 'arch'
  | 'dots'
  | 'wavy-shapes'
  | 'abstract-squiggles';

export interface GeometricDecorativeSettings {
  motif: GeometricDecorativeMotifId;
  colour: string;
  sizeMm: number;
  gapXMm: number;
  gapYMm: number;
  rotationDeg: number;
  layoutMode: MotifLayoutMode;
  safeMarginMm: number;
  fillEvenly: boolean;
}

export type LinesStyle = 'vertical' | 'horizontal' | 'diagonal' | 'custom';

export interface LinesSettings {
  style: LinesStyle;
  colour: string;
  thicknessMm: number;
  spacingMm: number;
  angleDeg: number;
}

export type ChecksStyle = 'checkerboard' | 'gingham';

export interface ChecksSettings {
  style: ChecksStyle;
  primaryColour: string;
  secondaryColour: string;
  sizeMm: number;
  colourBalancePct: number;
}

export type GeometricShape = 'triangle' | 'circle';

export interface GeometricSettings {
  shape: GeometricShape;
  colour: string;
  sizeMm: number;
  gapXMm: number;
  gapYMm: number;
  rotationDeg: number;
  layoutMode: MotifLayoutMode;
  safeMarginMm: number;
  fillEvenly: boolean;
}

export type FlowerStyle = 'five-petal' | 'daisy' | 'simple-floral';

export interface FlowersSettings {
  style: FlowerStyle;
  colour: string;
  sizeMm: number;
  gapXMm: number;
  gapYMm: number;
  rotationDeg: number;
  layoutMode: MotifLayoutMode;
  safeMarginMm: number;
  fillEvenly: boolean;
}

export interface BowsSettings {
  colour: string;
  sizeMm: number;
  gapXMm: number;
  gapYMm: number;
  rotationDeg: number;
  layoutMode: MotifLayoutMode;
  safeMarginMm: number;
  fillEvenly: boolean;
}

export interface ButterfliesSettings {
  colour: string;
  sizeMm: number;
  gapXMm: number;
  gapYMm: number;
  rotationDeg: number;
  layoutMode: MotifLayoutMode;
  safeMarginMm: number;
  fillEvenly: boolean;
}

export interface CategorySettingsMap {
  none: NoneSettings;
  celestial: CelestialSettings;
  fruitsFood: FruitsFoodSettings;
  cuteAnimals: CuteAnimalsSettings;
  stationeryLove: StationeryLoveSettings;
  geometricDecorative: GeometricDecorativeSettings;
  lines: LinesSettings;
  checks: ChecksSettings;
  bows: BowsSettings;
  butterflies: ButterfliesSettings;
  geometric: GeometricSettings;
  flowers: FlowersSettings;
}

export type StyleByCategoryMap = Record<PatternCategory, string>;

export interface PaperConfig {
  paper?: PaperSheetConfig;
  background: string;
  category: PatternCategory;
  styleByCategory: StyleByCategoryMap;
  settingsByCategory: CategorySettingsMap;
}

export interface SVGFragment {
  defs?: string;
  elements: string;
}

export type ControlType = 'segmented' | 'colour' | 'slider' | 'angle' | 'toggle';

export interface ControlOption {
  value: string;
  label: string;
}

export interface ControlSchemaItem<TSettings = Record<string, unknown>> {
  id: keyof TSettings & string;
  type: ControlType;
  label: string;
  options?: ControlOption[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  presets?: string[];
  disabledWhen?: (settings: TSettings) => boolean;
  hiddenWhen?: (settings: TSettings) => boolean;
}

export interface PatternGenerator<TSettings = Record<string, unknown>> {
  id: PatternCategory;
  label: string;
  defaultSettings: TSettings;
  controlsSchema: ControlSchemaItem<TSettings>[];
  generate: (
    settings: TSettings,
    page: PageSpec,
    background: string,
  ) => SVGFragment;
}

export interface CustomPaperSelfTestResult {
  id: string;
  phase: string;
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
}

export interface CustomPaperSelfTestCase {
  id: string;
  phase: string;
  name: string;
  run: () => CustomPaperSelfTestResult | Promise<CustomPaperSelfTestResult>;
}
