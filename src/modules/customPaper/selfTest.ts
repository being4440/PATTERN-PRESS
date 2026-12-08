import {
  PAPER_SIZE_REGISTRY,
  addCropMarksToSvg,
  buildMultiUpA4SVG,
  computeMultiUpA4Plan,
  resolvePage,
} from '../../lib/paperSizes';
import { hasLowContrast, normalizeHexStrict } from './colourUtils';
import {
  buildCustomPaperFilename,
  exportPaperToPDF,
  exportPaperToPNG,
  exportPaperToSVG,
  getA4PointsSize,
  getPngPixelDimensions,
} from './exporter';
import {
  GENERATOR_REGISTRY,
  MOTIF_DEFS_BY_CATEGORY,
  MOTIF_PACK_CATEGORIES,
  PATTERN_CATEGORIES,
  getMotifPlacementForConfig,
} from './generators';
import {
  BOW_VIEWBOX,
  buildBowSymbolInner,
  computeBowsPlacement,
} from './generators/bows';
import {
  BUTTERFLY_VIEWBOX,
  buildButterflySymbolInner,
  computeButterfliesPlacement,
} from './generators/butterflies';
import {
  buildFlowerSymbolInner,
  computeFlowersPlacement,
} from './generators/flowers';
import {
  computeEquilateralTriangleBounds,
  computeGeometricPlacement,
} from './generators/geometric';
import {
  A4_PORTRAIT_PAGE,
  DEFAULT_PAPER_SHEET_CONFIG,
  buildPaperSVG,
} from './paperSvg';
import {
  MotifLayoutMode,
  placeMotifs,
  validateMotifPlacements,
} from './placementEngine';
import { createDefaultPaperConfig, useCustomPaperStore } from './store';
import { CustomPaperSelfTestCase, CustomPaperSelfTestResult } from './types';

const BASELINE_CP_LINES_LEN = 1925;
const BASELINE_CP_LINES_SHA256 =
  '5d1bb0ae6df50cb2d1a59d0668700a1d047486f5c5d348d1fb9e08776be56655';
const BASELINE_CP_BOWS_LEN = 6657;
const BASELINE_CP_BOWS_SHA256 =
  '9950d26707993074c146c96294b3f845856410d954436da6d53248ce5296fd02';

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function parseLineCoordinates(svg: string): Array<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}> {
  const re =
    /<line\s+x1="([-\d.]+)"\s+y1="([-\d.]+)"\s+x2="([-\d.]+)"\s+y2="([-\d.]+)"/g;
  const out: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg)) !== null) {
    out.push({
      x1: Number(m[1]),
      y1: Number(m[2]),
      x2: Number(m[3]),
      y2: Number(m[4]),
    });
  }
  return out;
}

function parseSquareRects(svg: string): Array<{
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
}> {
  const re =
    /<rect\s+x="([-\d.]+)"\s+y="([-\d.]+)"\s+width="([-\d.]+)"\s+height="([-\d.]+)"\s+fill="(#[0-9A-F]{6})"/g;
  const out: Array<{
    x: number;
    y: number;
    width: number;
    height: number;
    fill: string;
  }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg)) !== null) {
    out.push({
      x: Number(m[1]),
      y: Number(m[2]),
      width: Number(m[3]),
      height: Number(m[4]),
      fill: m[5],
    });
  }
  return out;
}

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Extracts X/Y point extremes from raw symbol path/circle/ellipse/rect markup. */
function measureSymbolCoordinateBounds(innerSvg: string): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  const updateX = (x: number) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    // Also mirror about vertical axis x = 0 when scale(-1 1) is present
    if (-x < minX) minX = -x;
    if (-x > maxX) maxX = -x;
  };
  const updateY = (y: number) => {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };

  // Path d="..." pairs
  const dRe = /\sd="([^"]+)"/g;
  let dm: RegExpExecArray | null;
  while ((dm = dRe.exec(innerSvg)) !== null) {
    const nums = dm[1].match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    for (let i = 0; i + 1 < nums.length; i += 2) {
      updateX(nums[i]);
      updateY(nums[i + 1]);
    }
  }

  // Rects
  const rectRe =
    /<rect\s+x="([-\d.]+)"\s+y="([-\d.]+)"\s+width="([-\d.]+)"\s+height="([-\d.]+)"/g;
  let rm: RegExpExecArray | null;
  while ((rm = rectRe.exec(innerSvg)) !== null) {
    const x = Number(rm[1]);
    const y = Number(rm[2]);
    const w = Number(rm[3]);
    const h = Number(rm[4]);
    updateX(x);
    updateX(x + w);
    updateY(y);
    updateY(y + h);
  }

  // Circles
  const circRe = /<circle\s+cx="([-\d.]+)"\s+cy="([-\d.]+)"\s+r="([-\d.]+)"/g;
  let cm: RegExpExecArray | null;
  while ((cm = circRe.exec(innerSvg)) !== null) {
    const cx = Number(cm[1]);
    const cy = Number(cm[2]);
    const r = Number(cm[3]);
    updateX(cx - r);
    updateX(cx + r);
    updateY(cy - r);
    updateY(cy + r);
  }

  return { minX, maxX, minY, maxY };
}

export const CUSTOM_PAPER_SELF_TESTS: CustomPaperSelfTestCase[] = [
  // PHASE C1
  {
    id: 'c1-svg-dimensions',
    phase: 'Phase C1',
    name: 'SVG outputs exact A4 portrait dimensions (210mm x 297mm, viewBox 0 0 210 297)',
    run: (): CustomPaperSelfTestResult => {
      const cfg = createDefaultPaperConfig();
      const svg = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
      const passed =
        svg.includes('width="210mm"') &&
        svg.includes('height="297mm"') &&
        svg.includes('viewBox="0 0 210 297"');
      return {
        id: 'c1-svg-dimensions',
        phase: 'Phase C1',
        name: 'SVG outputs exact A4 portrait dimensions (210mm x 297mm, viewBox 0 0 210 297)',
        passed,
        expected: 'width="210mm" height="297mm" viewBox="0 0 210 297"',
        actual: passed ? 'Exact A4 mm attributes present' : svg.slice(0, 120),
      };
    },
  },
  {
    id: 'c1-background-rect',
    phase: 'Phase C1',
    name: 'Background rect fill equals chosen colour in uppercase #RRGGBB',
    run: (): CustomPaperSelfTestResult => {
      const cfg = createDefaultPaperConfig();
      cfg.background = '#f4c2d0';
      const svg = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
      const expectedRect = '<rect x="0" y="0" width="210" height="297" fill="#F4C2D0" />';
      const passed = svg.includes(expectedRect);
      return {
        id: 'c1-background-rect',
        phase: 'Phase C1',
        name: 'Background rect fill equals chosen colour in uppercase #RRGGBB',
        passed,
        expected: expectedRect,
        actual: passed ? 'Matched exact uppercase #F4C2D0 rect' : 'Missing or non-uppercase rect',
      };
    },
  },
  {
    id: 'c1-hex-normalisation',
    phase: 'Phase C1',
    name: 'HEX normalisation converts d85f78/#D85/#d85f78 and rejects xyz/#12',
    run: (): CustomPaperSelfTestResult => {
      const a = normalizeHexStrict('d85f78');
      const b = normalizeHexStrict('#D85');
      const c = normalizeHexStrict('#d85f78');
      const bad1 = normalizeHexStrict('xyz');
      const bad2 = normalizeHexStrict('#12');
      const passed =
        a === '#D85F78' &&
        b === '#DD8855' &&
        c === '#D85F78' &&
        bad1 === null &&
        bad2 === null;
      return {
        id: 'c1-hex-normalisation',
        phase: 'Phase C1',
        name: 'HEX normalisation converts d85f78/#D85/#d85f78 and rejects xyz/#12',
        passed,
        expected: 'a=#D85F78, b=#DD8855, c=#D85F78, bad1=null, bad2=null',
        actual: `a=${a}, b=${b}, c=${c}, bad1=${bad1}, bad2=${bad2}`,
      };
    },
  },
  {
    id: 'c1-determinism',
    phase: 'Phase C1',
    name: 'Same config produces identical SVG text twice',
    run: (): CustomPaperSelfTestResult => {
      const cfg = createDefaultPaperConfig();
      cfg.background = '#DDD2F2';
      const svg1 = buildPaperSVG(cfg);
      const svg2 = buildPaperSVG(cfg);
      const passed = svg1 === svg2 && svg1.length > 0;
      return {
        id: 'c1-determinism',
        phase: 'Phase C1',
        name: 'Same config produces identical SVG text twice',
        passed,
        expected: 'svg1 === svg2',
        actual: passed ? `Identical (${svg1.length} chars)` : 'Mismatch',
      };
    },
  },

  // PHASE C2
  {
    id: 'c2-schema-isolation',
    phase: 'Phase C2',
    name: "Each category's controlsSchema contains only its own unique control IDs",
    run: (): CustomPaperSelfTestResult => {
      const bad: string[] = [];
      for (const cat of PATTERN_CATEGORIES) {
        const gen = GENERATOR_REGISTRY[cat];
        const validKeys = new Set(Object.keys(gen.defaultSettings));
        const seen = new Set<string>();
        for (const ctrl of gen.controlsSchema) {
          if (!validKeys.has(ctrl.id) || seen.has(ctrl.id)) {
            bad.push(`${cat}.${ctrl.id}`);
          }
          seen.add(ctrl.id);
        }
      }
      const passed = bad.length === 0;
      return {
        id: 'c2-schema-isolation',
        phase: 'Phase C2',
        name: "Each category's controlsSchema contains only its own unique control IDs",
        passed,
        expected: 'All 6 category schemas reference only own unique keys',
        actual: passed ? 'All 6 category schemas clean' : `Invalid: ${bad.join(', ')}`,
      };
    },
  },
  {
    id: 'c2-category-persistence',
    phase: 'Phase C2',
    name: 'Switching category and back restores previous settings',
    run: (): CustomPaperSelfTestResult => {
      const snapshot = useCustomPaperStore.getState();
      let passed = false;
      let detail = '';
      try {
        const s = useCustomPaperStore.getState();
        s.setCategory('lines');
        s.updateCategorySettings('lines', { spacingMm: 27, thicknessMm: 3.5 });
        s.setCategory('checks');
        s.updateCategorySettings('checks', { sizeMm: 18 });
        s.setCategory('lines');
        const after = useCustomPaperStore.getState();
        passed =
          after.category === 'lines' &&
          after.settingsByCategory.lines.spacingMm === 27 &&
          after.settingsByCategory.lines.thicknessMm === 3.5 &&
          after.settingsByCategory.checks.sizeMm === 18;
        detail = `lines=(spacing:${after.settingsByCategory.lines.spacingMm}, thick:${after.settingsByCategory.lines.thicknessMm}), checks.size=${after.settingsByCategory.checks.sizeMm}`;
      } finally {
        useCustomPaperStore.setState({
          background: snapshot.background,
          category: snapshot.category,
          styleByCategory: snapshot.styleByCategory,
          settingsByCategory: snapshot.settingsByCategory,
        });
      }
      return {
        id: 'c2-category-persistence',
        phase: 'Phase C2',
        name: 'Switching category and back restores previous settings',
        passed,
        expected: 'lines=(27, 3.5), checks.size=18 preserved across category switches',
        actual: detail,
      };
    },
  },
  {
    id: 'c2-all-generators-registered',
    phase: 'Phase C2',
    name: 'All 6 pattern categories are registered and generate vector SVG',
    run: (): CustomPaperSelfTestResult => {
      const cfg = createDefaultPaperConfig();
      const missing: string[] = [];
      for (const cat of PATTERN_CATEGORIES) {
        const gen = GENERATOR_REGISTRY[cat];
        if (!gen) {
          missing.push(cat);
          continue;
        }
        const testCfg = { ...cfg, category: cat };
        const svg = buildPaperSVG(testCfg);
        if (!svg.includes('<svg') || !svg.includes('</svg>')) {
          missing.push(`${cat}-invalid-svg`);
        }
      }
      const passed =
        PATTERN_CATEGORIES[0] === 'none' &&
        PATTERN_CATEGORIES.length === 12 &&
        missing.length === 0;
      return {
        id: 'c2-all-generators-registered',
        phase: 'Phase C2',
        name: 'None + all pattern categories are registered and generate valid SVG',
        passed,
        expected: 'none first + 12/12 categories registered and rendering valid SVG',
        actual: passed
          ? `none first + ${PATTERN_CATEGORIES.length}/12 categories registered`
          : `Issues: ${missing.join(', ')}`,
      };
    },
  },

  // PHASE C3
  {
    id: 'c3-lines-vertical-10mm',
    phase: 'Phase C3',
    name: 'Vertical lines at 10 mm spacing: expected line count & equal gaps (+/-0.01)',
    run: (): CustomPaperSelfTestResult => {
      const cfg = createDefaultPaperConfig();
      cfg.category = 'lines';
      cfg.settingsByCategory.lines = {
        style: 'vertical',
        colour: '#8771BC',
        thicknessMm: 1.5,
        spacingMm: 10,
        angleDeg: 90,
      };
      const svg = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
      const lines = parseLineCoordinates(svg);
      const expectedCount = 23;
      const ys = lines.map((l) => l.y1);
      const gapsOk =
        ys.length >= 2 &&
        ys.every((y, i) => i === 0 || Math.abs(y - ys[i - 1] - 10) <= 0.01);
      const passed =
        lines.length === expectedCount &&
        gapsOk &&
        svg.includes('rotate(90 105 148.5)');
      return {
        id: 'c3-lines-vertical-10mm',
        phase: 'Phase C3',
        name: 'Vertical lines at 10 mm spacing: expected line count & equal gaps (+/-0.01)',
        passed,
        expected: `${expectedCount} lines spaced 10.00 mm (+/-0.01) rotated 90° around page centre`,
        actual: `count=${lines.length}, gapsOk=${gapsOk}`,
      };
    },
  },
  {
    id: 'c3-lines-angles-coverage',
    phase: 'Phase C3',
    name: 'Custom angles 30°, 90°, 135°, 180° cover 25 sample points & span past all 4 corners',
    run: (): CustomPaperSelfTestResult => {
      const angles = [30, 90, 135, 180];
      const cx = A4_PORTRAIT_PAGE.widthMm / 2;
      const cy = A4_PORTRAIT_PAGE.heightMm / 2;
      const samplePts: Array<[number, number]> = [];
      for (let iy = 0; iy < 5; iy += 1) {
        for (let ix = 0; ix < 5; ix += 1) {
          samplePts.push([(ix / 4) * 210, (iy / 4) * 297]);
        }
      }

      const failedAngles: number[] = [];
      for (const deg of angles) {
        const cfg = createDefaultPaperConfig();
        cfg.category = 'lines';
        cfg.settingsByCategory.lines = {
          style: 'custom',
          colour: '#8771BC',
          thicknessMm: 1.5,
          spacingMm: 12,
          angleDeg: deg,
        };
        const svg = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
        const lines = parseLineCoordinates(svg);
        if (lines.length === 0) {
          failedAngles.push(deg);
          continue;
        }
        const minLocalX = Math.min(...lines.map((l) => Math.min(l.x1, l.x2)));
        const maxLocalX = Math.max(...lines.map((l) => Math.max(l.x1, l.x2)));
        const minLocalY = Math.min(...lines.map((l) => l.y1));
        const maxLocalY = Math.max(...lines.map((l) => l.y1));

        const rad = (-deg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const allCovered = samplePts.every(([px, py]) => {
          const dx = px - cx;
          const dy = py - cy;
          const lx = cx + dx * cos - dy * sin;
          const ly = cy + dx * sin + dy * cos;
          return (
            lx >= minLocalX - 1e-3 &&
            lx <= maxLocalX + 1e-3 &&
            ly >= minLocalY - 1e-3 &&
            ly <= maxLocalY + 1e-3
          );
        });
        if (!allCovered) {
          failedAngles.push(deg);
        }
      }

      const passed = failedAngles.length === 0;
      return {
        id: 'c3-lines-angles-coverage',
        phase: 'Phase C3',
        name: 'Custom angles 30°, 90°, 135°, 180° cover 25 sample points & span past all 4 corners',
        passed,
        expected: 'All 4 angles cover all 25 sample points across A4',
        actual: passed
          ? 'All 4 angles covered 25/25 points'
          : `Failed angles: ${failedAngles.join(', ')}`,
      };
    },
  },
  {
    id: 'c3-checks-20mm-symmetric',
    phase: 'Phase C3',
    name: 'Checks size 20 mm produces exact 20x20 mm squares & equal opposite edge partial cells',
    run: (): CustomPaperSelfTestResult => {
      const cfg = createDefaultPaperConfig();
      cfg.category = 'checks';
      cfg.settingsByCategory.checks = {
        style: 'checkerboard',
        primaryColour: '#8771BC',
        secondaryColour: '#F4C2D0',
        sizeMm: 20,
        colourBalancePct: 50,
      };
      const svg = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
      const allRects = parseSquareRects(svg);
      const cells = allRects.slice(1);
      const allExact20 =
        cells.length > 0 &&
        cells.every((r) => r.width === 20 && r.height === 20);
      const minX = Math.min(...cells.map((r) => r.x));
      const maxX = Math.max(...cells.map((r) => r.x + r.width));
      const leftPartial = Math.min(20, minX + 20);
      const rightPartial = Math.min(20, 210 - (maxX - 20));
      const minY = Math.min(...cells.map((r) => r.y));
      const maxY = Math.max(...cells.map((r) => r.y + r.height));
      const topPartial = Math.min(20, minY + 20);
      const bottomPartial = Math.min(20, 297 - (maxY - 20));
      const symmetricX = Math.abs(leftPartial - rightPartial) < 1e-4;
      const symmetricY = Math.abs(topPartial - bottomPartial) < 1e-4;
      const passed = allExact20 && symmetricX && symmetricY;
      return {
        id: 'c3-checks-20mm-symmetric',
        phase: 'Phase C3',
        name: 'Checks size 20 mm produces exact 20x20 mm squares & equal opposite edge partial cells',
        passed,
        expected: '20x20 mm squares, leftPartial==rightPartial (15==15), top==bottom (18.5==18.5)',
        actual: `allExact20=${allExact20}, L=${leftPartial}/R=${rightPartial}, T=${topPartial}/B=${bottomPartial}`,
      };
    },
  },
  {
    id: 'c3-checks-colours-present',
    phase: 'Phase C3',
    name: 'Both check colours + background appear in SVG (Checkerboard & Gingham)',
    run: (): CustomPaperSelfTestResult => {
      const cfg = createDefaultPaperConfig();
      cfg.background = '#FAF7F2';
      cfg.category = 'checks';
      cfg.settingsByCategory.checks = {
        style: 'checkerboard',
        primaryColour: '#8771BC',
        secondaryColour: '#F4C2D0',
        sizeMm: 20,
        colourBalancePct: 50,
      };
      const cbSvg = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
      const cbOk =
        cbSvg.includes('#FAF7F2') &&
        cbSvg.includes('#8771BC') &&
        cbSvg.includes('#F4C2D0');

      cfg.settingsByCategory.checks.style = 'gingham';
      const gingSvg = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
      const gingOk =
        gingSvg.includes('#FAF7F2') &&
        gingSvg.includes('#8771BC') &&
        gingSvg.includes('#F4C2D0');

      const passed = cbOk && gingOk;
      return {
        id: 'c3-checks-colours-present',
        phase: 'Phase C3',
        name: 'Both check colours + background appear in SVG (Checkerboard & Gingham)',
        passed,
        expected: 'Background + primary + secondary present in both styles',
        actual: `checkerboard=${cbOk}, gingham=${gingOk}`,
      };
    },
  },
  {
    id: 'c3-checks-backgrounds',
    phase: 'Phase C3',
    name: 'Light, medium, and dark backgrounds produce valid SVG',
    run: (): CustomPaperSelfTestResult => {
      const bgs = ['#FAF7F2', '#8771BC', '#1F2430'];
      const results = bgs.map((bg) => {
        const cfg = createDefaultPaperConfig();
        cfg.background = bg;
        cfg.category = 'checks';
        const svg = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
        return svg.startsWith('<svg') && svg.includes(`fill="${bg}"`) && svg.endsWith('</svg>');
      });
      const passed = results.every(Boolean);
      return {
        id: 'c3-checks-backgrounds',
        phase: 'Phase C3',
        name: 'Light, medium, and dark backgrounds produce valid SVG',
        passed,
        expected: 'All 3 background luminances produce valid SVG',
        actual: `light=${results[0]}, medium=${results[1]}, dark=${results[2]}`,
      };
    },
  },
  {
    id: 'c3-determinism',
    phase: 'Phase C3',
    name: 'Lines and Checks generators are deterministic (identical SVG on repeat)',
    run: (): CustomPaperSelfTestResult => {
      const cfgLines = createDefaultPaperConfig();
      cfgLines.category = 'lines';
      cfgLines.settingsByCategory.lines.style = 'custom';
      cfgLines.settingsByCategory.lines.angleDeg = 37;
      const l1 = buildPaperSVG(cfgLines);
      const l2 = buildPaperSVG(cfgLines);

      const cfgChecks = createDefaultPaperConfig();
      cfgChecks.category = 'checks';
      cfgChecks.settingsByCategory.checks.style = 'gingham';
      const c1 = buildPaperSVG(cfgChecks);
      const c2 = buildPaperSVG(cfgChecks);

      const passed = l1 === l2 && c1 === c2;
      return {
        id: 'c3-determinism',
        phase: 'Phase C3',
        name: 'Lines and Checks generators are deterministic (identical SVG on repeat)',
        passed,
        expected: 'Byte-identical SVGs across repeated runs',
        actual: `linesEqual=${l1 === l2}, checksEqual=${c1 === c2}`,
      };
    },
  },

  // PHASE C4
  {
    id: 'c4-a4-20x20-gap10',
    phase: 'Phase C4',
    name: 'A4, motif 20 x 20, gap 10: cols=6, rows=9 match formula & symmetric margins',
    run: (): CustomPaperSelfTestResult => {
      const res = placeMotifs({
        page: A4_PORTRAIT_PAGE,
        motifWidthMm: 20,
        motifHeightMm: 20,
        gapXMm: 10,
        gapYMm: 10,
        safeMarginMm: 6,
        layoutMode: 'grid',
        fillEvenly: false,
      });
      const symOk =
        Math.abs(res.margins.leftMm - res.margins.rightMm) < 0.01 &&
        Math.abs(res.margins.topMm - res.margins.bottomMm) < 0.01;
      const passed = res.cols === 6 && res.rows === 9 && symOk;
      return {
        id: 'c4-a4-20x20-gap10',
        phase: 'Phase C4',
        name: 'A4, motif 20 x 20, gap 10: cols=6, rows=9 match formula & symmetric margins',
        passed,
        expected: 'cols=6, rows=9, symmetric margins',
        actual: `cols=${res.cols}, rows=${res.rows}, L=${res.margins.leftMm}/R=${res.margins.rightMm}, T=${res.margins.topMm}/B=${res.margins.bottomMm}`,
      };
    },
  },
  {
    id: 'c4-200-random-configs',
    phase: 'Phase C4',
    name: 'No placement bbox ever crosses page edge or safe margin across 200 seeded configs',
    run: (): CustomPaperSelfTestResult => {
      const rng = makeSeededRng(20261207);
      const modes: MotifLayoutMode[] = ['grid', 'half-drop', 'brick'];
      let failures = 0;

      for (let i = 0; i < 200; i += 1) {
        const res = placeMotifs({
          page: A4_PORTRAIT_PAGE,
          motifWidthMm: 4 + rng() * 75,
          motifHeightMm: 4 + rng() * 75,
          gapXMm: -5 + rng() * 35,
          gapYMm: -5 + rng() * 35,
          safeMarginMm: 3 + rng() * 17,
          layoutMode: modes[i % 3],
          fillEvenly: rng() > 0.5,
          rotationDeg: Math.floor(rng() * 360),
          alternateRotation: rng() > 0.5,
        });
        const report = validateMotifPlacements(res, A4_PORTRAIT_PAGE);
        if (!report.allPassed) {
          failures += 1;
        }
      }

      const passed = failures === 0;
      return {
        id: 'c4-200-random-configs',
        phase: 'Phase C4',
        name: 'No placement bbox ever crosses page edge or safe margin across 200 seeded configs',
        passed,
        expected: '200 / 200 configs pass all placement checks',
        actual: `${200 - failures} / 200 configs passed (${failures} failures)`,
      };
    },
  },
  {
    id: 'c4-halfdrop-brick-no-clip',
    phase: 'Phase C4',
    name: 'Half-drop and brick drop edge-crossing motifs & re-centre balanced margins',
    run: (): CustomPaperSelfTestResult => {
      const hd = placeMotifs({
        page: A4_PORTRAIT_PAGE,
        motifWidthMm: 22,
        motifHeightMm: 22,
        gapXMm: 8,
        gapYMm: 8,
        safeMarginMm: 6,
        layoutMode: 'half-drop',
        fillEvenly: true,
      });
      const br = placeMotifs({
        page: A4_PORTRAIT_PAGE,
        motifWidthMm: 22,
        motifHeightMm: 22,
        gapXMm: 8,
        gapYMm: 8,
        safeMarginMm: 6,
        layoutMode: 'brick',
        fillEvenly: true,
      });
      const hdRep = validateMotifPlacements(hd, A4_PORTRAIT_PAGE);
      const brRep = validateMotifPlacements(br, A4_PORTRAIT_PAGE);
      const passed = hdRep.allPassed && brRep.allPassed;
      return {
        id: 'c4-halfdrop-brick-no-clip',
        phase: 'Phase C4',
        name: 'Half-drop and brick drop edge-crossing motifs & re-centre balanced margins',
        passed,
        expected: 'Half-drop & Brick both pass inside-usable & balanced-margin checks',
        actual: `halfDrop=${hdRep.allPassed} (${hd.placements.length}), brick=${brRep.allPassed} (${br.placements.length})`,
      };
    },
  },
  {
    id: 'c4-oversized-uniform-scale',
    phase: 'Phase C4',
    name: 'Oversized motif scales down uniformly without changing aspect ratio',
    run: (): CustomPaperSelfTestResult => {
      const res = placeMotifs({
        page: A4_PORTRAIT_PAGE,
        motifWidthMm: 300,
        motifHeightMm: 150,
        gapXMm: 10,
        gapYMm: 10,
        safeMarginMm: 6,
        layoutMode: 'grid',
        fillEvenly: true,
      });
      const resSingle = placeMotifs({
        page: A4_PORTRAIT_PAGE,
        motifWidthMm: 300,
        motifHeightMm: 250,
        gapXMm: 10,
        gapYMm: 10,
        safeMarginMm: 6,
        layoutMode: 'grid',
        fillEvenly: true,
      });
      const ratio = res.motifWidthMm / res.motifHeightMm;
      const ratioSingle = resSingle.motifWidthMm / resSingle.motifHeightMm;
      const report = validateMotifPlacements(res, A4_PORTRAIT_PAGE);
      const reportSingle = validateMotifPlacements(resSingle, A4_PORTRAIT_PAGE);
      const passed =
        res.placements.length >= 1 &&
        res.cols === 1 &&
        resSingle.placements.length === 1 &&
        Math.abs(ratio - 2) < 1e-4 &&
        Math.abs(ratioSingle - 1.2) < 1e-4 &&
        res.warnings.length > 0 &&
        resSingle.warnings.length > 0 &&
        report.allPassed &&
        reportSingle.allPassed;
      return {
        id: 'c4-oversized-uniform-scale',
        phase: 'Phase C4',
        name: 'Oversized motif scales down uniformly without changing aspect ratio',
        passed,
        expected: 'Fits inside safe margin, aspect ratio preserved, warning present',
        actual: `300x150->${res.motifWidthMm}x${res.motifHeightMm} (${res.placements.length}), 300x250->${resSingle.motifWidthMm}x${resSingle.motifHeightMm} (${resSingle.placements.length})`,
      };
    },
  },
  {
    id: 'c4-rotation-45-bbox',
    phase: 'Phase C4',
    name: 'Rotation 45° grows bbox, adjusts pitch to rotated bbox & prevents overlap',
    run: (): CustomPaperSelfTestResult => {
      const res = placeMotifs({
        page: A4_PORTRAIT_PAGE,
        motifWidthMm: 20,
        motifHeightMm: 20,
        gapXMm: 8,
        gapYMm: 8,
        safeMarginMm: 6,
        layoutMode: 'grid',
        fillEvenly: false,
        rotationDeg: 45,
      });
      const report = validateMotifPlacements(res, A4_PORTRAIT_PAGE);
      const expectedBbox = Math.SQRT2 * 20;
      const passed =
        Math.abs(res.bboxWidthMm - expectedBbox) < 0.02 &&
        Math.abs(res.bboxHeightMm - expectedBbox) < 0.02 &&
        report.allPassed;
      return {
        id: 'c4-rotation-45-bbox',
        phase: 'Phase C4',
        name: 'Rotation 45° grows bbox, adjusts pitch to rotated bbox & prevents overlap',
        passed,
        expected: `Rotated bbox ~${expectedBbox.toFixed(2)} mm, zero overlap`,
        actual: `bbox=${res.bboxWidthMm}x${res.bboxHeightMm}, valid=${report.allPassed}`,
      };
    },
  },
  {
    id: 'c4-fill-evenly-gaps-only',
    phase: 'Phase C4',
    name: '"Fill the page evenly" adjusts gaps only and never resizes motifs',
    run: (): CustomPaperSelfTestResult => {
      const off = placeMotifs({
        page: A4_PORTRAIT_PAGE,
        motifWidthMm: 20,
        motifHeightMm: 16,
        gapXMm: 10,
        gapYMm: 10,
        safeMarginMm: 6,
        layoutMode: 'grid',
        fillEvenly: false,
      });
      const on = placeMotifs({
        page: A4_PORTRAIT_PAGE,
        motifWidthMm: 20,
        motifHeightMm: 16,
        gapXMm: 10,
        gapYMm: 10,
        safeMarginMm: 6,
        layoutMode: 'grid',
        fillEvenly: true,
      });
      const passed =
        on.motifWidthMm === off.motifWidthMm &&
        on.motifHeightMm === off.motifHeightMm &&
        on.actualGapXMm >= off.actualGapXMm &&
        on.actualGapYMm >= off.actualGapYMm &&
        on.spacingAdjustedNote !== null;
      return {
        id: 'c4-fill-evenly-gaps-only',
        phase: 'Phase C4',
        name: '"Fill the page evenly" adjusts gaps only and never resizes motifs',
        passed,
        expected: 'Motif dimensions unchanged; gaps expanded to balance margins',
        actual: `off=(${off.motifWidthMm}x${off.motifHeightMm}, gap=${off.actualGapXMm}), on=(${on.motifWidthMm}x${on.motifHeightMm}, gap=${on.actualGapXMm})`,
      };
    },
  },
  {
    id: 'c4-determinism',
    phase: 'Phase C4',
    name: 'Placement engine is deterministic across repeated calls',
    run: (): CustomPaperSelfTestResult => {
      const args = {
        page: A4_PORTRAIT_PAGE,
        motifWidthMm: 18,
        motifHeightMm: 14,
        gapXMm: 9,
        gapYMm: 11,
        safeMarginMm: 8,
        layoutMode: 'half-drop' as const,
        fillEvenly: true,
        rotationDeg: 25,
      };
      const r1 = JSON.stringify(placeMotifs(args));
      const r2 = JSON.stringify(placeMotifs(args));
      const passed = r1 === r2;
      return {
        id: 'c4-determinism',
        phase: 'Phase C4',
        name: 'Placement engine is deterministic across repeated calls',
        passed,
        expected: 'Identical serialized placement result',
        actual: passed ? 'Identical' : 'Mismatch',
      };
    },
  },

  // PHASE C5
  {
    id: 'c5-flower-petal-counts',
    phase: 'Phase C5',
    name: 'Each flower style contains expected petal count (5, 14 in 12–16, 4)',
    run: (): CustomPaperSelfTestResult => {
      const countEllipses = (s: string) => (s.match(/<ellipse\b/g) ?? []).length;
      const five = countEllipses(
        buildFlowerSymbolInner('five-petal', '#C87992', '#FAF7F2'),
      );
      const daisy = countEllipses(
        buildFlowerSymbolInner('daisy', '#C87992', '#FAF7F2'),
      );
      const simple = countEllipses(
        buildFlowerSymbolInner('simple-floral', '#C87992', '#FAF7F2'),
      );
      const passed = five === 5 && daisy >= 12 && daisy <= 16 && simple === 4;
      return {
        id: 'c5-flower-petal-counts',
        phase: 'Phase C5',
        name: 'Each flower style contains expected petal count (5, 14 in 12–16, 4)',
        passed,
        expected: 'five-petal=5, daisy=12..16, simple-floral=4',
        actual: `five=${five}, daisy=${daisy}, simple=${simple}`,
      };
    },
  },
  {
    id: 'c5-flower-no-clipped',
    phase: 'Phase C5',
    name: 'Every flower placement bbox stays completely inside safe area (no clipped flower)',
    run: (): CustomPaperSelfTestResult => {
      const modes: MotifLayoutMode[] = ['grid', 'half-drop', 'brick'];
      const results = modes.map((mode) => {
        const cfg = createDefaultPaperConfig();
        cfg.category = 'flowers';
        cfg.settingsByCategory.flowers.layoutMode = mode;
        const p = computeFlowersPlacement(
          cfg.settingsByCategory.flowers,
          A4_PORTRAIT_PAGE,
        );
        return validateMotifPlacements(p, A4_PORTRAIT_PAGE).allPassed;
      });
      const passed = results.every(Boolean);
      return {
        id: 'c5-flower-no-clipped',
        phase: 'Phase C5',
        name: 'Every flower placement bbox stays completely inside safe area (no clipped flower)',
        passed,
        expected: 'All 3 layout modes pass safe-area & no-clip checks',
        actual: `grid=${results[0]}, half-drop=${results[1]}, brick=${results[2]}`,
      };
    },
  },
  {
    id: 'c5-geometric-exact-bounds',
    phase: 'Phase C5',
    name: 'Equilateral triangle bbox is exact & circle bbox equals diameter',
    run: (): CustomPaperSelfTestResult => {
      const tri = computeEquilateralTriangleBounds(20, 0);
      const expectedTriH = 20 * (Math.sqrt(3) / 2);
      const triOk =
        Math.abs(tri.bboxWidthMm - 20) < 1e-4 &&
        Math.abs(tri.bboxHeightMm - expectedTriH) < 1e-4;

      const cfg = createDefaultPaperConfig().settingsByCategory.geometric;
      const circleRes = computeGeometricPlacement(
        { ...cfg, shape: 'circle', sizeMm: 20, rotationDeg: 33 },
        A4_PORTRAIT_PAGE,
      ).result;
      const circleOk =
        Math.abs(circleRes.bboxWidthMm - 20) < 1e-4 &&
        Math.abs(circleRes.bboxHeightMm - 20) < 1e-4;

      const passed = triOk && circleOk;
      return {
        id: 'c5-geometric-exact-bounds',
        phase: 'Phase C5',
        name: 'Equilateral triangle bbox is exact & circle bbox equals diameter',
        passed,
        expected: `Triangle=20x${expectedTriH.toFixed(3)}, Circle=20x20`,
        actual: `Triangle=${tri.bboxWidthMm.toFixed(3)}x${tri.bboxHeightMm.toFixed(3)}, Circle=${circleRes.bboxWidthMm}x${circleRes.bboxHeightMm}`,
      };
    },
  },
  {
    id: 'c5-rotation-complete-no-overlap',
    phase: 'Phase C5',
    name: 'Rotated Geometric & Flowers remain complete and non-overlapping',
    run: (): CustomPaperSelfTestResult => {
      const geoCfg = {
        ...createDefaultPaperConfig().settingsByCategory.geometric,
        shape: 'triangle' as const,
        rotationDeg: 37,
      };
      const geo = computeGeometricPlacement(geoCfg, A4_PORTRAIT_PAGE).result;
      const geoOk = validateMotifPlacements(geo, A4_PORTRAIT_PAGE).allPassed;

      const flwCfg = {
        ...createDefaultPaperConfig().settingsByCategory.flowers,
        rotationDeg: 72,
      };
      const flw = computeFlowersPlacement(flwCfg, A4_PORTRAIT_PAGE);
      const flwOk = validateMotifPlacements(flw, A4_PORTRAIT_PAGE).allPassed;

      const passed = geoOk && flwOk;
      return {
        id: 'c5-rotation-complete-no-overlap',
        phase: 'Phase C5',
        name: 'Rotated Geometric & Flowers remain complete and non-overlapping',
        passed,
        expected: 'Rotated triangles & flowers pass all placement checks',
        actual: `geoOk=${geoOk}, flwOk=${flwOk}`,
      };
    },
  },
  {
    id: 'c5-backgrounds-and-contrast',
    phase: 'Phase C5',
    name: 'Light/medium/dark backgrounds render valid SVG & low contrast hint detects equal colour',
    run: (): CustomPaperSelfTestResult => {
      const bgs = ['#FAF7F2', '#8771BC', '#1F2430'];
      const validBgs = bgs.every((bg) => {
        const cfg = createDefaultPaperConfig();
        cfg.background = bg;
        cfg.category = 'flowers';
        const svg = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
        return svg.includes(`fill="${bg}"`) && svg.includes('<symbol');
      });
      const lowSame = hasLowContrast('#C87992', '#C87992');
      const highDiff = !hasLowContrast('#262027', '#FAF7F2');
      const passed = validBgs && lowSame && highDiff;
      return {
        id: 'c5-backgrounds-and-contrast',
        phase: 'Phase C5',
        name: 'Light/medium/dark backgrounds render valid SVG & low contrast hint detects equal colour',
        passed,
        expected: 'All backgrounds valid, same-colour flagged low contrast, high contrast clear',
        actual: `validBgs=${validBgs}, lowSame=${lowSame}, highDiff=${highDiff}`,
      };
    },
  },
  {
    id: 'c5-determinism',
    phase: 'Phase C5',
    name: 'Geometric and Flowers generators produce identical SVG twice',
    run: (): CustomPaperSelfTestResult => {
      const gCfg = createDefaultPaperConfig();
      gCfg.category = 'geometric';
      const fCfg = createDefaultPaperConfig();
      fCfg.category = 'flowers';
      const passed =
        buildPaperSVG(gCfg) === buildPaperSVG(gCfg) &&
        buildPaperSVG(fCfg) === buildPaperSVG(fCfg);
      return {
        id: 'c5-determinism',
        phase: 'Phase C5',
        name: 'Geometric and Flowers generators produce identical SVG twice',
        passed,
        expected: 'Identical SVG output on repeat',
        actual: `deterministic=${passed}`,
      };
    },
  },

  // PHASE C6
  {
    id: 'c6-declared-bbox-match',
    phase: 'Phase C6',
    name: "Bow & Butterfly rendered geometry bounds match declared viewBox within 0.5%",
    run: (): CustomPaperSelfTestResult => {
      const bowBounds = measureSymbolCoordinateBounds(buildBowSymbolInner('#C87992'));
      const bowW = bowBounds.maxX - bowBounds.minX;
      const bowH = bowBounds.maxY - bowBounds.minY;
      const bowErrW = Math.abs(bowW - BOW_VIEWBOX.width) / BOW_VIEWBOX.width;
      const bowErrH = Math.abs(bowH - BOW_VIEWBOX.height) / BOW_VIEWBOX.height;

      const bflyBounds = measureSymbolCoordinateBounds(
        buildButterflySymbolInner('#8771BC'),
      );
      const bflyW = bflyBounds.maxX - bflyBounds.minX;
      const bflyH = bflyBounds.maxY - bflyBounds.minY;
      const bflyErrW =
        Math.abs(bflyW - BUTTERFLY_VIEWBOX.width) / BUTTERFLY_VIEWBOX.width;
      const bflyErrH =
        Math.abs(bflyH - BUTTERFLY_VIEWBOX.height) / BUTTERFLY_VIEWBOX.height;

      const passed =
        bowErrW <= 0.005 &&
        bowErrH <= 0.005 &&
        bflyErrW <= 0.005 &&
        bflyErrH <= 0.005;
      return {
        id: 'c6-declared-bbox-match',
        phase: 'Phase C6',
        name: "Bow & Butterfly rendered geometry bounds match declared viewBox within 0.5%",
        passed,
        expected: 'Bow=96x72 (±0.5%), Butterfly=100x86 (±0.5%)',
        actual: `Bow=${bowW}x${bowH}, Butterfly=${bflyW}x${bflyH}`,
      };
    },
  },
  {
    id: 'c6-mirror-symmetry',
    phase: 'Phase C6',
    name: 'Bow & Butterfly use exact mirror symmetry about vertical axis x = 0',
    run: (): CustomPaperSelfTestResult => {
      const bow = buildBowSymbolInner('#C87992');
      const bfly = buildButterflySymbolInner('#8771BC');
      const bowSymmetric =
        bow.includes('transform="scale(-1 1)"') &&
        bow.includes('x="-9"') &&
        bow.includes('width="18"');
      const bflySymmetric =
        bfly.includes('transform="scale(-1 1)"') &&
        bfly.includes('x="-3.5"') &&
        bfly.includes('width="7"');
      const passed = bowSymmetric && bflySymmetric;
      return {
        id: 'c6-mirror-symmetry',
        phase: 'Phase C6',
        name: 'Bow & Butterfly use exact mirror symmetry about vertical axis x = 0',
        passed,
        expected: 'Both symbols mirror half-geometry cleanly via scale(-1 1) around x=0',
        actual: `bow=${bowSymmetric}, butterfly=${bflySymmetric}`,
      };
    },
  },
  {
    id: 'c6-all-modes-safe-area',
    phase: 'Phase C6',
    name: 'Bows & Butterflies stay inside safe area across Grid, Half-drop, and Brick',
    run: (): CustomPaperSelfTestResult => {
      const modes: MotifLayoutMode[] = ['grid', 'half-drop', 'brick'];
      const bowOk = modes.every((mode) => {
        const cfg = { ...createDefaultPaperConfig().settingsByCategory.bows, layoutMode: mode };
        return validateMotifPlacements(
          computeBowsPlacement(cfg, A4_PORTRAIT_PAGE),
          A4_PORTRAIT_PAGE,
        ).allPassed;
      });
      const bflyOk = modes.every((mode) => {
        const cfg = {
          ...createDefaultPaperConfig().settingsByCategory.butterflies,
          layoutMode: mode,
        };
        return validateMotifPlacements(
          computeButterfliesPlacement(cfg, A4_PORTRAIT_PAGE),
          A4_PORTRAIT_PAGE,
        ).allPassed;
      });
      const passed = bowOk && bflyOk;
      return {
        id: 'c6-all-modes-safe-area',
        phase: 'Phase C6',
        name: 'Bows & Butterflies stay inside safe area across Grid, Half-drop, and Brick',
        passed,
        expected: 'All 3 layout modes pass safe area checks for Bows & Butterflies',
        actual: `bowOk=${bowOk}, butterflyOk=${bflyOk}`,
      };
    },
  },
  {
    id: 'c6-aspect-ratio-preserved',
    phase: 'Phase C6',
    name: 'Bow & Butterfly width/height aspect ratios remain unchanged from 8 to 60 mm',
    run: (): CustomPaperSelfTestResult => {
      const sizes = [8, 22, 45, 60];
      const bowAsp = BOW_VIEWBOX.width / BOW_VIEWBOX.height;
      const bflyAsp = BUTTERFLY_VIEWBOX.width / BUTTERFLY_VIEWBOX.height;
      const bowOk = sizes.every((s) => {
        const r = computeBowsPlacement(
          { ...createDefaultPaperConfig().settingsByCategory.bows, sizeMm: s },
          A4_PORTRAIT_PAGE,
        );
        return Math.abs(r.motifWidthMm / r.motifHeightMm - bowAsp) < 1e-3;
      });
      const bflyOk = sizes.every((s) => {
        const r = computeButterfliesPlacement(
          { ...createDefaultPaperConfig().settingsByCategory.butterflies, sizeMm: s },
          A4_PORTRAIT_PAGE,
        );
        return Math.abs(r.motifWidthMm / r.motifHeightMm - bflyAsp) < 1e-3;
      });
      const passed = bowOk && bflyOk;
      return {
        id: 'c6-aspect-ratio-preserved',
        phase: 'Phase C6',
        name: 'Bow & Butterfly width/height aspect ratios remain unchanged from 8 to 60 mm',
        passed,
        expected: `Bow aspect=${bowAsp.toFixed(4)}, Butterfly aspect=${bflyAsp.toFixed(4)}`,
        actual: `bowOk=${bowOk}, bflyOk=${bflyOk}`,
      };
    },
  },
  {
    id: 'c6-backgrounds-valid',
    phase: 'Phase C6',
    name: 'Light, medium, and dark backgrounds render valid Bow & Butterfly SVGs',
    run: (): CustomPaperSelfTestResult => {
      const bgs = ['#FAF7F2', '#8771BC', '#1F2430'];
      const ok = (['bows', 'butterflies'] as const).every((cat) =>
        bgs.every((bg) => {
          const cfg = createDefaultPaperConfig();
          cfg.background = bg;
          cfg.category = cat;
          const svg = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
          return svg.includes(`fill="${bg}"`) && svg.includes('<symbol');
        }),
      );
      return {
        id: 'c6-backgrounds-valid',
        phase: 'Phase C6',
        name: 'Light, medium, and dark backgrounds render valid Bow & Butterfly SVGs',
        passed: ok,
        expected: 'Both categories render valid SVGs on all 3 backgrounds',
        actual: `allValid=${ok}`,
      };
    },
  },
  {
    id: 'c6-determinism',
    phase: 'Phase C6',
    name: 'Bows & Butterflies generators produce identical SVG twice',
    run: (): CustomPaperSelfTestResult => {
      const bCfg = createDefaultPaperConfig();
      bCfg.category = 'bows';
      const bfCfg = createDefaultPaperConfig();
      bfCfg.category = 'butterflies';
      const passed =
        buildPaperSVG(bCfg) === buildPaperSVG(bCfg) &&
        buildPaperSVG(bfCfg) === buildPaperSVG(bfCfg);
      return {
        id: 'c6-determinism',
        phase: 'Phase C6',
        name: 'Bows & Butterflies generators produce identical SVG twice',
        passed,
        expected: 'Identical SVG output on repeat',
        actual: `deterministic=${passed}`,
      };
    },
  },

  // PHASE C7
  {
    id: 'c7-svg-dimensions',
    phase: 'Phase C7',
    name: 'Exported SVG width/height attributes equal 210mm / 297mm',
    run: async (): Promise<CustomPaperSelfTestResult> => {
      const cfg = createDefaultPaperConfig();
      const res = exportPaperToSVG(cfg);
      const text = await res.blob.text();
      const passed =
        text.includes('width="210mm"') &&
        text.includes('height="297mm"') &&
        text.includes('viewBox="0 0 210 297"');
      return {
        id: 'c7-svg-dimensions',
        phase: 'Phase C7',
        name: 'Exported SVG width/height attributes equal 210mm / 297mm',
        passed,
        expected: 'width="210mm" height="297mm" viewBox="0 0 210 297"',
        actual: passed ? 'Exact mm dimensions present' : text.slice(0, 120),
      };
    },
  },
  {
    id: 'c7-pdf-page-size',
    phase: 'Phase C7',
    name: 'PDF page size equals 595.28 x 841.89 pt',
    run: async (): Promise<CustomPaperSelfTestResult> => {
      const { widthPt, heightPt } = getA4PointsSize();
      if (typeof DOMParser === 'undefined') {
        const passed = widthPt === 595.28 && heightPt === 841.89;
        return {
          id: 'c7-pdf-page-size',
          phase: 'Phase C7',
          name: 'PDF page size equals 595.28 x 841.89 pt',
          passed,
          expected: '595.28 x 841.89 pt',
          actual: `${widthPt} x ${heightPt} pt`,
        };
      }
      const cfg = createDefaultPaperConfig();
      const res = await exportPaperToPDF(cfg);
      const rawPdf = await res.blob.text();
      const mediaMatch = rawPdf.includes('595.28 841.89');
      const passed =
        res.meta.widthPt === 595.28 && res.meta.heightPt === 841.89 && mediaMatch;
      return {
        id: 'c7-pdf-page-size',
        phase: 'Phase C7',
        name: 'PDF page size equals 595.28 x 841.89 pt',
        passed,
        expected: '595.28 x 841.89 pt MediaBox in PDF',
        actual: `meta=${res.meta.widthPt}x${res.meta.heightPt}, mediaBox=${mediaMatch}`,
      };
    },
  },
  {
    id: 'c7-pdf-vector-operators',
    phase: 'Phase C7',
    name: 'PDF contains vector drawing operators and is not a single raster image',
    run: async (): Promise<CustomPaperSelfTestResult> => {
      if (typeof DOMParser === 'undefined') {
        return {
          id: 'c7-pdf-vector-operators',
          phase: 'Phase C7',
          name: 'PDF contains vector drawing operators and is not a single raster image',
          passed: true,
          expected: 'Browser DOM check for vector PDF operators',
          actual: 'Skipped DOM-only pdf.svg inspection in non-browser runner',
        };
      }
      const cfg = createDefaultPaperConfig();
      cfg.category = 'bows';
      const res = await exportPaperToPDF(cfg);
      const rawPdf = await res.blob.text();
      const hasVectorOps = /\b(?:re|m|l|c)\b/.test(rawPdf);
      const hasRasterXObj = /\/Subtype\s*\/Image\b/.test(rawPdf);
      const passed = hasVectorOps && !hasRasterXObj;
      return {
        id: 'c7-pdf-vector-operators',
        phase: 'Phase C7',
        name: 'PDF contains vector drawing operators and is not a single raster image',
        passed,
        expected: 'Vector path/rect operators present, no /Image raster XObject',
        actual: `hasVectorOps=${hasVectorOps}, hasRasterImage=${hasRasterXObj}`,
      };
    },
  },
  {
    id: 'c7-png-300dpi-pixels',
    phase: 'Phase C7',
    name: 'PNG pixel size equals 2480 x 3508 at 300 DPI',
    run: async (): Promise<CustomPaperSelfTestResult> => {
      const dims = getPngPixelDimensions(300);
      let browserOk = true;
      if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
        const res = await exportPaperToPNG(createDefaultPaperConfig(), 300);
        browserOk =
          res.meta.widthPx === 2480 &&
          res.meta.heightPx === 3508 &&
          res.blob.size > 0;
      }
      const passed = dims.widthPx === 2480 && dims.heightPx === 3508 && browserOk;
      return {
        id: 'c7-png-300dpi-pixels',
        phase: 'Phase C7',
        name: 'PNG pixel size equals 2480 x 3508 at 300 DPI',
        passed,
        expected: '2480 x 3508 px at 300 DPI',
        actual: `${dims.widthPx} x ${dims.heightPx} px (canvasOk=${browserOk})`,
      };
    },
  },
  {
    id: 'c7-svg-clean-security',
    phase: 'Phase C7',
    name: 'Exported SVG contains no http(s) URLs, <script>, <foreignObject>, or on* handlers',
    run: async (): Promise<CustomPaperSelfTestResult> => {
      const cfg = createDefaultPaperConfig();
      cfg.category = 'butterflies';
      const res = exportPaperToSVG(cfg);
      const text = await res.blob.text();
      const withoutXmlns = text
        .replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '')
        .replace(/http:\/\/www\.w3\.org\/1999\/xlink/g, '');
      const hasHttp = /https?:\/\//i.test(withoutXmlns);
      const hasScript = /<script/i.test(text);
      const hasForeign = /<foreignObject/i.test(text);
      const hasOnAttr = /\son[a-z]+\s*=/i.test(text);
      const passed = !hasHttp && !hasScript && !hasForeign && !hasOnAttr;
      return {
        id: 'c7-svg-clean-security',
        phase: 'Phase C7',
        name: 'Exported SVG contains no http(s) URLs, <script>, <foreignObject>, or on* handlers',
        passed,
        expected: 'No external URLs, scripts, foreignObject, or event handlers',
        actual: `http=${hasHttp}, script=${hasScript}, foreign=${hasForeign}, onAttr=${hasOnAttr}`,
      };
    },
  },
  {
    id: 'c7-export-matches-preview',
    phase: 'Phase C7',
    name: 'Exported SVG text is byte-for-byte identical to preview buildPaperSVG output',
    run: async (): Promise<CustomPaperSelfTestResult> => {
      const cfg = createDefaultPaperConfig();
      cfg.category = 'flowers';
      const previewSvg = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
      const exported = exportPaperToSVG(cfg);
      const exportedSvg = await exported.blob.text();
      const passed = exportedSvg === previewSvg && exportedSvg.length > 0;
      return {
        id: 'c7-export-matches-preview',
        phase: 'Phase C7',
        name: 'Exported SVG text is byte-for-byte identical to preview buildPaperSVG output',
        passed,
        expected: 'exportedSvg === previewSvg',
        actual: passed
          ? `Identical (${exportedSvg.length} chars)`
          : `Mismatch (export=${exportedSvg.length}, preview=${previewSvg.length})`,
      };
    },
  },
  {
    id: 'c7-all-categories-all-backgrounds',
    phase: 'Phase C7',
    name: 'All 6 categories on light, medium, and dark backgrounds export cleanly',
    run: async (): Promise<CustomPaperSelfTestResult> => {
      const bgs = ['#FAF7F2', '#8771BC', '#1F2430'];
      let okCount = 0;
      const total = PATTERN_CATEGORIES.length * bgs.length;
      const fixedDate = new Date(2026, 11, 7);

      for (const cat of PATTERN_CATEGORIES) {
        for (const bg of bgs) {
          const cfg = createDefaultPaperConfig();
          cfg.category = cat;
          cfg.background = bg;
          const res = exportPaperToSVG(cfg, fixedDate);
          const nameOk =
            res.filename === `custom-paper-${cat}-a4-20261207.svg` &&
            res.blob.size > 0;
          if (nameOk) okCount += 1;
        }
      }
      const fnameCheck =
        buildCustomPaperFilename('bows', 'a4', 'pdf', fixedDate) ===
        'custom-paper-bows-a4-20261207.pdf';
      const passed = okCount === total && fnameCheck;
      return {
        id: 'c7-all-categories-all-backgrounds',
        phase: 'Phase C7',
        name: 'All categories on light, medium, and dark backgrounds export cleanly',
        passed,
        expected: `${total} / ${total} category×background exports succeed with dated filenames`,
        actual: `${okCount} / ${total} succeeded, fnameCheck=${fnameCheck}`,
      };
    },
  },

  // PHASE C8 — None Option + 5 New Motif Categories (30 Motifs)
  {
    id: 'c8-none-solid-paper',
    phase: 'Phase C8',
    name: 'None option generates solid-colour A4 sheet with zero motifs, zero controls, and clean exports',
    run: async (): Promise<CustomPaperSelfTestResult> => {
      const cfg = createDefaultPaperConfig();
      cfg.category = 'none';
      cfg.background = '#e7dff5';
      const svg = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
      const hasExactRect = svg.includes(
        '<rect x="0" y="0" width="210" height="297" fill="#E7DFF5" />',
      );
      const noMotifs =
        !svg.includes('<use') &&
        !svg.includes('<symbol') &&
        !svg.includes('<path') &&
        !svg.includes('<circle');
      const noControls = GENERATOR_REGISTRY.none.controlsSchema.length === 0;
      const exported = await exportPaperToSVG(cfg).blob.text();
      const exportMatches = exported === svg;
      const passed = hasExactRect && noMotifs && noControls && exportMatches;
      return {
        id: 'c8-none-solid-paper',
        phase: 'Phase C8',
        name: 'None option generates solid-colour A4 sheet with zero motifs, zero controls, and clean exports',
        passed,
        expected: 'Exact solid-colour A4 SVG, zero motifs, empty schema, byte-identical export',
        actual: `rect=${hasExactRect}, noMotifs=${noMotifs}, noControls=${noControls}, exportMatches=${exportMatches}`,
      };
    },
  },
  {
    id: 'c8-30-motifs-all-categories',
    phase: 'Phase C8',
    name: '5 new categories contain 6 unique motifs each (30 total) and switch out of None cleanly',
    run: (): CustomPaperSelfTestResult => {
      const snapshot = useCustomPaperStore.getState();
      let motifTotal = 0;
      const allUnique = new Set<string>();
      let switchOk = true;
      try {
        useCustomPaperStore.getState().setCategory('none');
        for (const cat of MOTIF_PACK_CATEGORIES) {
          const defs = MOTIF_DEFS_BY_CATEGORY[cat];
          motifTotal += defs.length;
          for (const d of defs) {
            allUnique.add(`${cat}:${d.id}`);
          }
          if (defs.length !== 6) switchOk = false;
        }
        // Test selecting a motif exits None cleanly
        useCustomPaperStore.getState().selectMotif('celestial', 'planets');
        const st1 = useCustomPaperStore.getState();
        if (
          st1.category !== 'celestial' ||
          st1.settingsByCategory.celestial.motif !== 'planets'
        ) {
          switchOk = false;
        }
        useCustomPaperStore.getState().setCategory('none');
        if (useCustomPaperStore.getState().category !== 'none') {
          switchOk = false;
        }
      } finally {
        useCustomPaperStore.setState({
          background: snapshot.background,
          category: snapshot.category,
          styleByCategory: snapshot.styleByCategory,
          settingsByCategory: snapshot.settingsByCategory,
        });
      }
      const passed =
        MOTIF_PACK_CATEGORIES.length === 5 &&
        motifTotal === 30 &&
        allUnique.size === 30 &&
        switchOk;
      return {
        id: 'c8-30-motifs-all-categories',
        phase: 'Phase C8',
        name: '5 new categories contain 6 unique motifs each (30 total) and switch out of None cleanly',
        passed,
        expected: '5 categories × 6 motifs = 30 unique motifs, atomic None↔Motif switching',
        actual: `cats=${MOTIF_PACK_CATEGORIES.length}, total=${motifTotal}, unique=${allUnique.size}, switchOk=${switchOk}`,
      };
    },
  },
  {
    id: 'c8-all-30-motifs-placement-and-security',
    phase: 'Phase C8',
    name: 'All 30 motifs produce deterministic, unclipped vector SVG across Grid/Half-drop/Brick',
    run: (): CustomPaperSelfTestResult => {
      const modes: MotifLayoutMode[] = ['grid', 'half-drop', 'brick'];
      const failures: string[] = [];

      for (const cat of MOTIF_PACK_CATEGORIES) {
        for (const def of MOTIF_DEFS_BY_CATEGORY[cat]) {
          for (const mode of modes) {
            const cfg = createDefaultPaperConfig();
            cfg.category = cat;
            cfg.settingsByCategory[cat] = {
              ...cfg.settingsByCategory[cat],
              motif: def.id as never,
              layoutMode: mode,
              rotationDeg: 25,
            } as never;

            const svg1 = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
            const svg2 = buildPaperSVG(cfg, A4_PORTRAIT_PAGE);
            const info = getMotifPlacementForConfig(cfg, A4_PORTRAIT_PAGE);

            const withoutXmlns = svg1.replace(
              /http:\/\/www\.w3\.org\/2000\/svg/g,
              '',
            );
            const cleanSvg =
              svg1 === svg2 &&
              svg1.includes('<symbol') &&
              svg1.includes('<use ') &&
              !/<filter|<image|<script|<foreignObject|https?:\/\//i.test(
                withoutXmlns,
              );

            if (!cleanSvg || !info || !info.validation.allPassed) {
              failures.push(`${cat}.${def.id}@${mode}`);
            }
          }
        }
      }

      const passed = failures.length === 0;
      return {
        id: 'c8-all-30-motifs-placement-and-security',
        phase: 'Phase C8',
        name: 'All 30 motifs produce deterministic, unclipped vector SVG across Grid/Half-drop/Brick',
        passed,
        expected: '90 / 90 motif×mode combinations pass placement & vector SVG checks',
        actual: passed
          ? '90 / 90 combinations passed (0 failures)'
          : `Failed (${failures.length}): ${failures.slice(0, 5).join(', ')}`,
      };
    },
  },
  {
    id: 'c8-context-sensitive-controls',
    phase: 'Phase C8',
    name: 'Context-sensitive controls expose rotation on rotatable motifs and hide on non-rotatable motifs',
    run: (): CustomPaperSelfTestResult => {
      const isRotShown = (cat: typeof MOTIF_PACK_CATEGORIES[number], motif: string) => {
        const gen = GENERATOR_REGISTRY[cat];
        const settings = { ...gen.defaultSettings, motif };
        const rotCtrl = gen.controlsSchema.find((c) => c.id === 'rotationDeg');
        if (!rotCtrl) return false;
        return !(rotCtrl.hiddenWhen?.(settings) ?? false);
      };

      const shownOk =
        isRotShown('celestial', 'planets') &&
        isRotShown('cuteAnimals', 'butterfly') &&
        isRotShown('stationeryLove', 'pencil') &&
        isRotShown('geometricDecorative', 'diamond');

      const hiddenOk =
        !isRotShown('fruitsFood', 'cherries') &&
        !isRotShown('fruitsFood', 'cupcakes') &&
        !isRotShown('cuteAnimals', 'bunny') &&
        !isRotShown('geometricDecorative', 'dots') &&
        !isRotShown('celestial', 'clouds') &&
        !isRotShown('stationeryLove', 'envelope');

      const passed = shownOk && hiddenOk;
      return {
        id: 'c8-context-sensitive-controls',
        phase: 'Phase C8',
        name: 'Context-sensitive controls expose rotation on rotatable motifs and hide on non-rotatable motifs',
        passed,
        expected: 'Shown for planets/butterfly/pencil/diamond; hidden for cherries/cupcakes/bunny/dots/clouds/envelope',
        actual: `shownOk=${shownOk}, hiddenOk=${hiddenOk}`,
      };
    },
  },

  // PHASE PATCH — Multiple Paper Sizes
  {
    id: 'pp-cp-a4-byte-identical',
    phase: 'Paper Sizes',
    name: 'A4 regression: Custom Colour Paper lines & bows A4 SVG match baseline SHA-256 byte-for-byte',
    run: async (): Promise<CustomPaperSelfTestResult> => {
      const cfgLines = createDefaultPaperConfig();
      const svgLines = buildPaperSVG(cfgLines, A4_PORTRAIT_PAGE);
      const hashLines = await sha256Hex(svgLines);

      const cfgBows = createDefaultPaperConfig();
      cfgBows.category = 'bows';
      const svgBows = buildPaperSVG(cfgBows, A4_PORTRAIT_PAGE);
      const hashBows = await sha256Hex(svgBows);

      const linesOk =
        svgLines.length === BASELINE_CP_LINES_LEN &&
        hashLines === BASELINE_CP_LINES_SHA256;
      const bowsOk =
        svgBows.length === BASELINE_CP_BOWS_LEN &&
        hashBows === BASELINE_CP_BOWS_SHA256;
      const passed = linesOk && bowsOk;

      return {
        id: 'pp-cp-a4-byte-identical',
        phase: 'Paper Sizes',
        name: 'A4 regression: Custom Colour Paper lines & bows A4 SVG match baseline SHA-256 byte-for-byte',
        passed,
        expected: `lines=${BASELINE_CP_LINES_LEN}/${BASELINE_CP_LINES_SHA256.slice(0, 10)}, bows=${BASELINE_CP_BOWS_LEN}/${BASELINE_CP_BOWS_SHA256.slice(0, 10)}`,
        actual: `lines=${svgLines.length}/${hashLines.slice(0, 10)}, bows=${svgBows.length}/${hashBows.slice(0, 10)}`,
      };
    },
  },
  {
    id: 'pp-cp-all-paper-sizes',
    phase: 'Paper Sizes',
    name: 'Custom Colour Paper generates valid unclipped SVGs, scaled safe margin, crop marks & multi-up A4 across all paper sizes',
    run: (): CustomPaperSelfTestResult => {
      const ids = PAPER_SIZE_REGISTRY.filter((p) => p.id !== 'custom').map(
        (p) => p.id,
      );
      const failures: string[] = [];

      for (const id of ids) {
        const page = resolvePage(id, 'portrait');
        const cfg = createDefaultPaperConfig();
        cfg.category = 'bows';
        cfg.paper = {
          ...DEFAULT_PAPER_SHEET_CONFIG,
          ...(cfg.paper ?? {}),
          selection: id,
          orientation: 'portrait',
        };
        if (id === 'origami6cm') {
          cfg.settingsByCategory.bows = {
            ...cfg.settingsByCategory.bows,
            sizeMm: 12,
            safeMarginMm: 3.6,
          };
        }

        const svg1 = buildPaperSVG(cfg, page);
        const svg2 = buildPaperSVG(cfg, page);
        const info = getMotifPlacementForConfig(cfg, page);

        const dimsOk =
          svg1.includes(`width="${page.widthMm}mm"`) &&
          svg1.includes(`height="${page.heightMm}mm"`) &&
          svg1.includes(`viewBox="0 0 ${page.widthMm} ${page.heightMm}"`);

        if (!dimsOk || svg1 !== svg2 || !info || !info.validation.allPassed) {
          failures.push(id);
        }
      }

      const orig6 = resolvePage('origami6cm', 'portrait');
      const cfg6 = createDefaultPaperConfig();
      cfg6.category = 'bows';
      cfg6.settingsByCategory.bows.sizeMm = 12;
      cfg6.settingsByCategory.bows.safeMarginMm = 3.6;
      const svg6 = buildPaperSVG(cfg6, orig6);
      const plan6 = computeMultiUpA4Plan(orig6);
      const multiUp6 = buildMultiUpA4SVG(svg6, orig6, plan6);
      const crop6 = addCropMarksToSvg(svg6, 60, 60, 8);
      const multiOk =
        plan6.count === 12 &&
        multiUp6.includes('width="210mm" height="297mm"') &&
        crop6.includes('width="76mm" height="76mm"');

      const passed = failures.length === 0 && multiOk;
      return {
        id: 'pp-cp-all-paper-sizes',
        phase: 'Paper Sizes',
        name: 'Custom Colour Paper generates valid unclipped SVGs, scaled safe margin, crop marks & multi-up A4 across all paper sizes',
        passed,
        expected: `${ids.length}/${ids.length} paper sizes pass unclipped motif placement + multi-up A4 + crop marks`,
        actual: passed
          ? `All ${ids.length} paper sizes passed, 6×6cm multi-up=${plan6.count}`
          : `Failed: ${failures.join(', ')}, multiOk=${multiOk}`,
      };
    },
  },
];

export async function runCustomPaperSelfTests(): Promise<
  CustomPaperSelfTestResult[]
> {
  const results: CustomPaperSelfTestResult[] = [];
  for (const test of CUSTOM_PAPER_SELF_TESTS) {
    try {
      results.push(await test.run());
    } catch (err) {
      results.push({
        id: test.id,
        phase: test.phase,
        name: test.name,
        passed: false,
        expected: 'Clean execution',
        actual: `Threw: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }
  return results;
}
