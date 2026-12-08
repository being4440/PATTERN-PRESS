import { create } from 'zustand';
import {
  DisplayUnit,
  PaperOrientation,
  PaperSizeId,
  PrintLayoutMode,
  clampSizeToPaperLimit,
  computeMultiUpA4Plan,
  computeRecommendedSafeMarginMm,
  getMaxMotifOrTileSizeMm,
  getShorterSideMm,
  resolvePage,
} from '../../lib/paperSizes';
import { bowsDefaultSettings } from './generators/bows';
import { butterfliesDefaultSettings } from './generators/butterflies';
import { celestialDefaultSettings } from './generators/celestial';
import { checksDefaultSettings } from './generators/checks';
import { cuteAnimalsDefaultSettings } from './generators/cuteAnimals';
import { flowersDefaultSettings } from './generators/flowers';
import { fruitsFoodDefaultSettings } from './generators/fruitsFood';
import { geometricDefaultSettings } from './generators/geometric';
import { geometricDecorativeDefaultSettings } from './generators/geometricDecorative';
import { getLinesAngleForStyle, linesDefaultSettings } from './generators/lines';
import { noneDefaultSettings } from './generators/none';
import { stationeryLoveDefaultSettings } from './generators/stationeryLove';
import { DEFAULT_PAPER_SHEET_CONFIG } from './paperSvg';
import {
  CategorySettingsMap,
  LinesSettings,
  LinesStyle,
  MotifPackCategory,
  PaperConfig,
  PaperSheetConfig,
  PatternCategory,
  StyleByCategoryMap,
} from './types';

export function createDefaultStyleByCategory(): StyleByCategoryMap {
  return {
    none: 'solid',
    celestial: celestialDefaultSettings.motif,
    fruitsFood: fruitsFoodDefaultSettings.motif,
    cuteAnimals: cuteAnimalsDefaultSettings.motif,
    stationeryLove: stationeryLoveDefaultSettings.motif,
    geometricDecorative: geometricDecorativeDefaultSettings.motif,
    lines: linesDefaultSettings.style,
    checks: checksDefaultSettings.style,
    bows: 'classic',
    butterflies: 'symmetric',
    geometric: geometricDefaultSettings.shape,
    flowers: flowersDefaultSettings.style,
  };
}

export function createDefaultSettingsByCategory(): CategorySettingsMap {
  return {
    none: { ...noneDefaultSettings },
    celestial: { ...celestialDefaultSettings },
    fruitsFood: { ...fruitsFoodDefaultSettings },
    cuteAnimals: { ...cuteAnimalsDefaultSettings },
    stationeryLove: { ...stationeryLoveDefaultSettings },
    geometricDecorative: { ...geometricDecorativeDefaultSettings },
    lines: { ...linesDefaultSettings },
    checks: { ...checksDefaultSettings },
    bows: { ...bowsDefaultSettings },
    butterflies: { ...butterfliesDefaultSettings },
    geometric: { ...geometricDefaultSettings },
    flowers: { ...flowersDefaultSettings },
  };
}

export function createDefaultPaperConfig(): PaperConfig {
  return {
    paper: { ...DEFAULT_PAPER_SHEET_CONFIG },
    background: '#FAF7F2',
    category: 'lines',
    styleByCategory: createDefaultStyleByCategory(),
    settingsByCategory: createDefaultSettingsByCategory(),
  };
}

interface CustomPaperSnapshot {
  paper: PaperSheetConfig;
  settingsByCategory: CategorySettingsMap;
}

interface CustomPaperStore extends PaperConfig {
  paper: PaperSheetConfig;
  cropMarks: boolean;
  printLayoutMode: PrintLayoutMode;
  sizeNotice: string | null;
  previousPaperSnapshot: CustomPaperSnapshot | null;
  setBackground: (background: string) => void;
  setCategory: (category: PatternCategory) => void;
  selectMotif: (category: MotifPackCategory, motifId: string) => void;
  setStyleForCategory: (category: PatternCategory, style: string) => void;
  updateCategorySettings: <K extends PatternCategory>(
    category: K,
    patch: Partial<CategorySettingsMap[K]>,
  ) => void;
  setPaperSelection: (selection: PaperSizeId) => void;
  setPaperOrientation: (orientation: PaperOrientation) => void;
  setCustomPaperSize: (widthMm: number, heightMm: number) => void;
  setDisplayUnit: (unit: DisplayUnit) => void;
  setLockSquare: (locked: boolean) => void;
  setCropMarks: (enabled: boolean) => void;
  setPrintLayoutMode: (mode: PrintLayoutMode) => void;
  dismissSizeNotice: () => void;
  undoPaperChange: () => void;
  resetAll: () => void;
}

function adaptSettingsForPaperChange(
  state: CustomPaperStore,
  nextPaper: PaperSheetConfig,
): {
  settingsByCategory: CategorySettingsMap;
  sizeNotice: string | null;
  printLayoutMode: PrintLayoutMode;
} {
  const prevPage = resolvePage(state.paper.selection, state.paper.orientation, {
    widthMm: state.paper.customWidthMm,
    heightMm: state.paper.customHeightMm,
  });
  const nextPage = resolvePage(nextPaper.selection, nextPaper.orientation, {
    widthMm: nextPaper.customWidthMm,
    heightMm: nextPaper.customHeightMm,
  });

  const prevShorter = getShorterSideMm(prevPage);
  const nextShorter = getShorterSideMm(nextPage);
  const shorterChanged = Math.abs(prevShorter - nextShorter) > 0.05;
  const maxAllowed = getMaxMotifOrTileSizeMm(nextPage);
  const recSafeMargin = computeRecommendedSafeMarginMm(nextPage);

  const nextSettings = { ...state.settingsByCategory };
  let activeNotice: string | null = null;

  const motifCats: Array<
    | 'celestial'
    | 'fruitsFood'
    | 'cuteAnimals'
    | 'stationeryLove'
    | 'geometricDecorative'
    | 'geometric'
    | 'flowers'
    | 'bows'
    | 'butterflies'
  > = [
    'celestial',
    'fruitsFood',
    'cuteAnimals',
    'stationeryLove',
    'geometricDecorative',
    'geometric',
    'flowers',
    'bows',
    'butterflies',
  ];

  for (const cat of motifCats) {
    const cur = nextSettings[cat];
    const sizeCheck = clampSizeToPaperLimit(cur.sizeMm, nextPage);
    const gapX = Math.min(maxAllowed, cur.gapXMm);
    const gapY = Math.min(maxAllowed, cur.gapYMm);
    const safeMarginMm = shorterChanged ? recSafeMargin : cur.safeMarginMm;

    if (
      sizeCheck.clamped &&
      cat === state.category &&
      !activeNotice
    ) {
      activeNotice = `Motif reduced ${cur.sizeMm} → ${sizeCheck.valueMm} mm to fit a ${nextShorter} mm sheet`;
    }

    nextSettings[cat] = {
      ...cur,
      sizeMm: sizeCheck.valueMm,
      gapXMm: gapX,
      gapYMm: gapY,
      safeMarginMm,
    } as never;
  }

  // Checks
  const checksCheck = clampSizeToPaperLimit(nextSettings.checks.sizeMm, nextPage);
  if (checksCheck.clamped && state.category === 'checks' && !activeNotice) {
    activeNotice = `Check size reduced ${nextSettings.checks.sizeMm} → ${checksCheck.valueMm} mm to fit a ${nextShorter} mm sheet`;
  }
  nextSettings.checks = {
    ...nextSettings.checks,
    sizeMm: checksCheck.valueMm,
  };

  // Lines
  const linesSpacingCheck = clampSizeToPaperLimit(
    nextSettings.lines.spacingMm,
    nextPage,
  );
  if (linesSpacingCheck.clamped && state.category === 'lines' && !activeNotice) {
    activeNotice = `Line spacing reduced ${nextSettings.lines.spacingMm} → ${linesSpacingCheck.valueMm} mm to fit a ${nextShorter} mm sheet`;
  }
  nextSettings.lines = {
    ...nextSettings.lines,
    spacingMm: linesSpacingCheck.valueMm,
  };

  const multiUp = computeMultiUpA4Plan(nextPage);
  const printLayoutMode = multiUp.eligible ? state.printLayoutMode : 'exact';

  return {
    settingsByCategory: nextSettings,
    sizeNotice: activeNotice,
    printLayoutMode,
  };
}

export const useCustomPaperStore = create<CustomPaperStore>((set) => ({
  ...createDefaultPaperConfig(),
  paper: { ...DEFAULT_PAPER_SHEET_CONFIG },
  cropMarks: false,
  printLayoutMode: 'exact',
  sizeNotice: null,
  previousPaperSnapshot: null,

  setBackground: (background) => set({ background }),

  setCategory: (category) => set({ category }),

  selectMotif: (category, motifId) =>
    set((state) => {
      const prev = state.settingsByCategory[category];
      const next = {
        ...prev,
        motif: motifId,
      } as CategorySettingsMap[typeof category];
      return {
        category,
        styleByCategory: {
          ...state.styleByCategory,
          [category]: motifId,
        },
        settingsByCategory: {
          ...state.settingsByCategory,
          [category]: next,
        },
      };
    }),

  setStyleForCategory: (category, style) =>
    set((state) => {
      const currentSettings = state.settingsByCategory[category];
      let nextCatSettings = { ...currentSettings, style };
      if (category === 'lines') {
        const lineSettings = currentSettings as LinesSettings;
        nextCatSettings = {
          ...lineSettings,
          style: style as LinesStyle,
          angleDeg: getLinesAngleForStyle(
            style as LinesStyle,
            lineSettings.angleDeg,
          ),
        };
      }
      return {
        styleByCategory: {
          ...state.styleByCategory,
          [category]: style,
        },
        settingsByCategory: {
          ...state.settingsByCategory,
          [category]: nextCatSettings,
        },
      };
    }),

  updateCategorySettings: (category, patch) =>
    set((state) => {
      const prev = state.settingsByCategory[category];
      let next = { ...prev, ...patch } as CategorySettingsMap[typeof category];
      if (category === 'lines' && 'style' in patch && patch.style) {
        const lineNext = next as LinesSettings;
        next = {
          ...lineNext,
          angleDeg: getLinesAngleForStyle(
            patch.style as LinesStyle,
            lineNext.angleDeg,
          ),
        } as CategorySettingsMap[typeof category];
      }
      const nextStyle =
        'motif' in next && typeof next.motif === 'string'
          ? next.motif
          : 'style' in next && typeof next.style === 'string'
            ? next.style
            : 'shape' in next && typeof next.shape === 'string'
              ? next.shape
              : state.styleByCategory[category];

      return {
        styleByCategory: {
          ...state.styleByCategory,
          [category]: nextStyle,
        },
        settingsByCategory: {
          ...state.settingsByCategory,
          [category]: next,
        },
      };
    }),

  setPaperSelection: (selection) =>
    set((state) => {
      const snapshot: CustomPaperSnapshot = {
        paper: { ...state.paper },
        settingsByCategory: { ...state.settingsByCategory },
      };
      const nextPaper: PaperSheetConfig = {
        ...state.paper,
        selection,
      };
      const adapted = adaptSettingsForPaperChange(state, nextPaper);
      return {
        paper: nextPaper,
        previousPaperSnapshot: snapshot,
        ...adapted,
      };
    }),

  setPaperOrientation: (orientation) =>
    set((state) => {
      const snapshot: CustomPaperSnapshot = {
        paper: { ...state.paper },
        settingsByCategory: { ...state.settingsByCategory },
      };
      const nextPaper: PaperSheetConfig = {
        ...state.paper,
        orientation,
      };
      const adapted = adaptSettingsForPaperChange(state, nextPaper);
      return {
        paper: nextPaper,
        previousPaperSnapshot: snapshot,
        ...adapted,
      };
    }),

  setCustomPaperSize: (widthMm, heightMm) =>
    set((state) => {
      const snapshot: CustomPaperSnapshot = {
        paper: { ...state.paper },
        settingsByCategory: { ...state.settingsByCategory },
      };
      const nextPaper: PaperSheetConfig = {
        ...state.paper,
        selection: 'custom',
        customWidthMm: widthMm,
        customHeightMm: heightMm,
      };
      const adapted = adaptSettingsForPaperChange(state, nextPaper);
      return {
        paper: nextPaper,
        previousPaperSnapshot: snapshot,
        ...adapted,
      };
    }),

  setDisplayUnit: (displayUnit) =>
    set((state) => ({
      paper: { ...state.paper, displayUnit },
    })),

  setLockSquare: (lockSquare) =>
    set((state) => ({
      paper: { ...state.paper, lockSquare },
    })),

  setCropMarks: (cropMarks) => set({ cropMarks }),

  setPrintLayoutMode: (printLayoutMode) => set({ printLayoutMode }),

  dismissSizeNotice: () => set({ sizeNotice: null }),

  undoPaperChange: () =>
    set((state) => {
      if (!state.previousPaperSnapshot) return state;
      return {
        paper: state.previousPaperSnapshot.paper,
        settingsByCategory: state.previousPaperSnapshot.settingsByCategory,
        previousPaperSnapshot: null,
        sizeNotice: null,
      };
    }),

  resetAll: () =>
    set({
      ...createDefaultPaperConfig(),
      paper: { ...DEFAULT_PAPER_SHEET_CONFIG },
      cropMarks: false,
      printLayoutMode: 'exact',
      sizeNotice: null,
      previousPaperSnapshot: null,
    }),
}));
