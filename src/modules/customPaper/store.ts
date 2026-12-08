import { create } from 'zustand';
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
import {
  CategorySettingsMap,
  LinesSettings,
  LinesStyle,
  MotifPackCategory,
  PaperConfig,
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
    background: '#FAF7F2',
    category: 'lines',
    styleByCategory: createDefaultStyleByCategory(),
    settingsByCategory: createDefaultSettingsByCategory(),
  };
}

interface CustomPaperStore extends PaperConfig {
  setBackground: (background: string) => void;
  setCategory: (category: PatternCategory) => void;
  selectMotif: (category: MotifPackCategory, motifId: string) => void;
  setStyleForCategory: (category: PatternCategory, style: string) => void;
  updateCategorySettings: <K extends PatternCategory>(
    category: K,
    patch: Partial<CategorySettingsMap[K]>,
  ) => void;
  resetAll: () => void;
}

export const useCustomPaperStore = create<CustomPaperStore>((set) => ({
  ...createDefaultPaperConfig(),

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

  resetAll: () => set(createDefaultPaperConfig()),
}));
