import {
  DisplayUnit,
  PageSpec,
  PaperOrientation,
  PaperSizeId,
} from '../lib/paperSizes';

export type SourceKind = 'svg' | 'raster';

export interface ViewBox {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

export interface ColourToken {
  original: string;
  count: number;
}

export interface RectMm {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SecuritySanitizeReport {
  removedElements: number;
  removedAttributes: number;
  strippedExternalRefs: number;
}

export interface TileSource {
  readonly kind: SourceKind;
  readonly width: number;
  readonly height: number;
  readonly aspect: number;
  readonly viewBox: ViewBox;
  readonly svgMarkup: string;
  readonly innerMarkup: string;
  readonly rasterDataUrl?: string;
  readonly filename: string;
  readonly fileSizeBytes: number;
  readonly colours?: readonly ColourToken[];
  readonly securityReport?: SecuritySanitizeReport;
}

export type PaperPresetId = PaperSizeId;
export type { DisplayUnit, PageSpec, PaperOrientation };

export interface PaperPreset {
  id: PaperPresetId;
  name: string;
  subtitle: string;
  widthMm: number;
  heightMm: number;
  allowOrientation: boolean;
  isSquare: boolean;
}

export interface PaperConfig {
  preset: PaperPresetId;
  orientation: PaperOrientation;
  widthMm: number;
  heightMm: number;
  marginMm: number;
  fullBleed: boolean;
  backgroundColor: string;
  displayUnit?: DisplayUnit;
  lockSquare?: boolean;
}

export type TileSizePreset =
  | 'xs10'
  | 'tiny'
  | 'small'
  | 'medium'
  | 'large'
  | 'xl80'
  | '75'
  | '100'
  | '125'
  | '150'
  | '200'
  | '250'
  | '300'
  | '350'
  | 'custom';
export type RepeatMode = 'grid' | 'half-drop' | 'brick' | 'mirror';
export type TileOriginMode = 'top-left' | 'center' | 'manual';

export interface TileConfig {
  sizePreset: TileSizePreset;
  widthMm: number;
  heightMm: number;
  spacingXMm: number;
  spacingYMm: number;
  stagger: number;
  rotationDeg: number;
  repeatMode: RepeatMode;
  countMode: 'auto' | 'manual';
  manualCols: number;
  manualRows: number;
  wholeTilesOnly: boolean;
  originMode?: TileOriginMode;
  originOffsetXMm?: number;
  originOffsetYMm?: number;
}

export interface CopiesConfig {
  count: number;
  gridMode: 'auto' | 'manual';
  manualCols: number;
  manualRows: number;
}

export type SectionContentMode = 'repeat' | 'single';
export type SinglePlacementFit = 'fit' | 'fill';

export interface SectionContentConfig {
  mode: SectionContentMode;
  singleFit: SinglePlacementFit;
  singleRotationDeg: number;
}

export type PatternSourceMode = 'single' | 'extract';

export interface PatternSourceConfig {
  mode: PatternSourceMode;
  cropRegion: ViewBox | null;
}

export interface MotifFixConfig {
  enabled: boolean;
  clearancePct: number;
  autoFixOnUpload: boolean;
}

export type ColourMap = Record<string, string>;

export interface PatternConfig {
  paper: PaperConfig;
  tile: TileConfig;
  copies: CopiesConfig;
  sectionContent: SectionContentConfig;
  patternSource: PatternSourceConfig;
  motifFix: MotifFixConfig;
  includeGuidesInExport: boolean;
  colourMap: ColourMap;
}

export interface TilePlacement {
  index: number;
  row: number;
  col: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  scale: number;
  rotationDeg: number;
  flipX: boolean;
  flipY: boolean;
}

export interface LayoutSection {
  index: number;
  row: number;
  col: number;
  rect: RectMm;
  clipRect: RectMm;
  clipId: string;
  exactCols: number;
  exactRows: number;
  tileWidthMm: number;
  tileHeightMm: number;
  uniformScale: number;
  wholeTileAdjustedFromMm?: number | null;
  wholeTileCols?: number;
  wholeTileRows?: number;
  placements: TilePlacement[];
}

export interface LayoutModel {
  pageWidthMm: number;
  pageHeightMm: number;
  effectiveMarginMm: number;
  printableRect: RectMm;
  backgroundColor: string;
  cols: number;
  rows: number;
  primeWarning: string | null;
  placementLimitWarning: string | null;
  error: string | null;
  sections: LayoutSection[];
}

export interface AppState {
  source: TileSource | null;
  config: PatternConfig;
  history: PatternConfig[];
  showRepeatBoundaries: boolean;
  showCuttingGuides: boolean;
}

export type ExportFormat = 'svg' | 'pdf' | 'png';

export interface SelfTestCase {
  id: string;
  phase: string;
  name: string;
  run: () => SelfTestResult | Promise<SelfTestResult>;
}

export interface SelfTestResult {
  id: string;
  phase: string;
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
}
