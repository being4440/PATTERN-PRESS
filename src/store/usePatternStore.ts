import { create } from 'zustand';
import { analyzeTileMotifsSync } from '../core/motifGuard';
import {
  computeUniformTileDimensions,
  resolveActiveTileSource,
} from '../core/tileExtractor';
import {
  AppState,
  CopiesConfig,
  MotifFixConfig,
  PaperConfig,
  PatternConfig,
  PatternSourceConfig,
  SectionContentConfig,
  TileConfig,
  TileSource,
} from '../core/types';

export function createDefaultConfig(source: TileSource | null = null): PatternConfig {
  const { widthMm, heightMm } = computeUniformTileDimensions(35, source);
  return {
    paper: {
      preset: 'a4',
      orientation: 'portrait',
      widthMm: 210,
      heightMm: 297,
      marginMm: 0,
      fullBleed: true,
      backgroundColor: '#FFFFFF',
    },
    tile: {
      sizePreset: 'medium',
      widthMm,
      heightMm,
      spacingXMm: 0,
      spacingYMm: 0,
      stagger: 0.5,
      rotationDeg: 0,
      repeatMode: 'grid',
      countMode: 'auto',
      manualCols: 4,
      manualRows: 6,
      wholeTilesOnly: false,
      originMode: 'top-left',
      originOffsetXMm: 0,
      originOffsetYMm: 0,
    },
    copies: {
      count: 1,
      gridMode: 'auto',
      manualCols: 1,
      manualRows: 1,
    },
    sectionContent: {
      mode: 'repeat',
      singleFit: 'fit',
      singleRotationDeg: 0,
    },
    patternSource: {
      mode: 'single',
      cropRegion: null,
    },
    motifFix: {
      enabled: false,
      clearancePct: 4,
      autoFixOnUpload: false,
    },
    includeGuidesInExport: false,
    colourMap: {},
  };
}

function cloneConfig(cfg: PatternConfig): PatternConfig {
  return {
    paper: { ...cfg.paper },
    tile: { ...cfg.tile },
    copies: { ...cfg.copies },
    sectionContent: { ...cfg.sectionContent },
    patternSource: {
      mode: cfg.patternSource.mode,
      cropRegion: cfg.patternSource.cropRegion
        ? { ...cfg.patternSource.cropRegion }
        : null,
    },
    motifFix: { ...cfg.motifFix },
    includeGuidesInExport: cfg.includeGuidesInExport,
    colourMap: { ...cfg.colourMap },
  };
}

const MAX_HISTORY = 50;

interface PatternStoreActions {
  setSource: (source: TileSource | null) => void;
  updatePaper: (patch: Partial<PaperConfig>, recordHistory?: boolean) => void;
  updateTile: (patch: Partial<TileConfig>, recordHistory?: boolean) => void;
  updateCopies: (patch: Partial<CopiesConfig>, recordHistory?: boolean) => void;
  updateSectionContent: (
    patch: Partial<SectionContentConfig>,
    recordHistory?: boolean,
  ) => void;
  updatePatternSource: (
    patch: Partial<PatternSourceConfig>,
    recordHistory?: boolean,
  ) => void;
  resetPatternSource: () => void;
  updateMotifFix: (patch: Partial<MotifFixConfig>, recordHistory?: boolean) => void;
  applyMotifFix: () => void;
  undoMotifFix: () => void;
  setColourMap: (colourMap: Record<string, string>) => void;
  updateColourEntry: (originalHex: string, nextHex: string, recordHistory?: boolean) => void;
  resetColourMap: () => void;
  setIncludeGuidesInExport: (include: boolean) => void;
  setShowRepeatBoundaries: (show: boolean) => void;
  setShowCuttingGuides: (show: boolean) => void;
  undo: () => void;
  resetAll: () => void;
}

export type PatternStore = AppState & PatternStoreActions;

export const usePatternStore = create<PatternStore>((set, get) => ({
  source: null,
  config: createDefaultConfig(null),
  history: [],
  showRepeatBoundaries: false,
  showCuttingGuides: true,

  setSource: (source) => {
    const current = get().config;
    const { widthMm, heightMm } = computeUniformTileDimensions(
      current.tile.widthMm,
      source,
    );
    const shouldAutoFix =
      Boolean(source) &&
      current.motifFix.autoFixOnUpload &&
      source!.kind === 'svg' &&
      analyzeTileMotifsSync(source!, current.motifFix.clearancePct).needsFix;
    set({
      source,
      config: {
        ...cloneConfig(current),
        tile: {
          ...current.tile,
          widthMm,
          heightMm,
        },
        patternSource: {
          mode: 'single',
          cropRegion: null,
        },
        motifFix: {
          ...current.motifFix,
          enabled: shouldAutoFix,
        },
        colourMap: {},
      },
      history: [],
    });
  },

  updatePaper: (patch, recordHistory = true) => {
    const { config, history } = get();
    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      paper: { ...config.paper, ...patch },
    };
    set({
      config: nextConfig,
      history: recordHistory
        ? [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)]
        : history,
    });
  },

  updateTile: (patch, recordHistory = true) => {
    const { config, history } = get();
    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      tile: { ...config.tile, ...patch },
    };
    set({
      config: nextConfig,
      history: recordHistory
        ? [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)]
        : history,
    });
  },

  updateCopies: (patch, recordHistory = true) => {
    const { config, history } = get();
    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      copies: { ...config.copies, ...patch },
    };
    set({
      config: nextConfig,
      history: recordHistory
        ? [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)]
        : history,
    });
  },

  updateSectionContent: (patch, recordHistory = true) => {
    const { config, history } = get();
    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      sectionContent: { ...config.sectionContent, ...patch },
    };
    set({
      config: nextConfig,
      history: recordHistory
        ? [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)]
        : history,
    });
  },

  updatePatternSource: (patch, recordHistory = true) => {
    const { source, config, history } = get();
    const nextPatternSource: PatternSourceConfig = {
      mode: patch.mode ?? config.patternSource.mode,
      cropRegion:
        patch.cropRegion !== undefined
          ? patch.cropRegion
            ? { ...patch.cropRegion }
            : null
          : config.patternSource.cropRegion
            ? { ...config.patternSource.cropRegion }
            : null,
    };

    const nextActive = resolveActiveTileSource(source, nextPatternSource);
    const { widthMm, heightMm } = computeUniformTileDimensions(
      config.tile.widthMm,
      nextActive,
    );

    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      patternSource: nextPatternSource,
      tile: {
        ...config.tile,
        widthMm,
        heightMm,
      },
    };

    set({
      config: nextConfig,
      history: recordHistory
        ? [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)]
        : history,
    });
  },

  resetPatternSource: () => {
    const { source, config, history } = get();
    const { widthMm, heightMm } = computeUniformTileDimensions(
      config.tile.widthMm,
      source,
    );
    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      patternSource: {
        mode: 'single',
        cropRegion: null,
      },
      tile: {
        ...config.tile,
        widthMm,
        heightMm,
      },
    };
    set({
      config: nextConfig,
      history: [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)],
    });
  },

  updateMotifFix: (patch, recordHistory = true) => {
    const { config, history } = get();
    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      motifFix: { ...config.motifFix, ...patch },
    };
    set({
      config: nextConfig,
      history: recordHistory
        ? [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)]
        : history,
    });
  },

  applyMotifFix: () => {
    const { config, history } = get();
    if (config.motifFix.enabled) return;
    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      motifFix: { ...config.motifFix, enabled: true },
    };
    set({
      config: nextConfig,
      history: [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)],
    });
  },

  undoMotifFix: () => {
    const { config, history } = get();
    if (!config.motifFix.enabled) return;
    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      motifFix: { ...config.motifFix, enabled: false },
    };
    set({
      config: nextConfig,
      history: [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)],
    });
  },

  setColourMap: (colourMap) => {
    const { config, history } = get();
    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      colourMap: { ...colourMap },
    };
    set({
      config: nextConfig,
      history: [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)],
    });
  },

  updateColourEntry: (originalHex, nextHex, recordHistory = true) => {
    const { config, history } = get();
    const nextMap = { ...config.colourMap };
    const key = originalHex.toUpperCase();
    const val = nextHex.toUpperCase();
    if (key === val) {
      delete nextMap[key];
    } else {
      nextMap[key] = val;
    }
    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      colourMap: nextMap,
    };
    set({
      config: nextConfig,
      history: recordHistory
        ? [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)]
        : history,
    });
  },

  resetColourMap: () => {
    const { config, history } = get();
    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      colourMap: {},
    };
    set({
      config: nextConfig,
      history: [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)],
    });
  },

  setIncludeGuidesInExport: (include) => {
    const { config, history } = get();
    const nextConfig: PatternConfig = {
      ...cloneConfig(config),
      includeGuidesInExport: include,
    };
    set({
      config: nextConfig,
      history: [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)],
    });
  },

  setShowRepeatBoundaries: (show) => set({ showRepeatBoundaries: show }),
  setShowCuttingGuides: (show) => set({ showCuttingGuides: show }),

  undo: () => {
    const { history } = get();
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    set({
      config: cloneConfig(previous),
      history: history.slice(0, -1),
    });
  },

  resetAll: () => {
    const { source, config, history } = get();
    const defaults = createDefaultConfig(source);
    set({
      config: defaults,
      history: [...history.slice(-(MAX_HISTORY - 1)), cloneConfig(config)],
      showRepeatBoundaries: false,
      showCuttingGuides: true,
    });
  },
}));
